#!/usr/bin/env python3
"""
Hometube — a self-hosted, single-account video site.

Runs on this machine and downloads YouTube videos (via yt-dlp) into ./videos so
they can be watched offline. It listens on 127.0.0.1 only and is published to
your own devices through `tailscale serve` (HTTPS); see SECURITY.md.

Security model
  * Exactly one account. There is no sign-up endpoint; the account and its
    password are managed from the command line (`server.py set-password`).
  * Default deny: every /api/ route and every /media/ file needs a valid
    session, except the handful listed in PUBLIC_API.
  * Passwords: Argon2id. Sessions: random 256-bit tokens, stored only as
    SHA-256 hashes, in an HttpOnly + Secure + SameSite=Strict __Host- cookie,
    with idle and absolute expiry and server-side revocation.
  * Login is rate limited (per client and globally) with lock-outs.

Dependencies: Python standard library, yt-dlp and argon2-cffi.
"""
import hashlib
import ipaddress
import json
import mimetypes
import os
import queue
import re
import secrets
import shutil
import sqlite3
import subprocess
import sys
import threading
import time
import traceback
import urllib.parse
import urllib.request
import html as htmllib
from http.cookies import SimpleCookie
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

try:
    import yt_dlp
except ImportError:  # pragma: no cover
    yt_dlp = None

try:
    from argon2 import PasswordHasher
    from argon2.exceptions import InvalidHashError, VerificationError, VerifyMismatchError
except ImportError:  # pragma: no cover
    sys.exit("argon2-cffi is required:  sudo pacman -S python-argon2-cffi")

ROOT = Path(__file__).resolve().parent
STATIC = ROOT / "static"
DATA = ROOT / "data"
VIDEOS = ROOT / "videos"
THUMBS = ROOT / "thumbs"
AVATARS = DATA / "avatars"
AUDIO = ROOT / "audio"  # cached audio-only copies for the music player
DB_PATH = DATA / "hometube.db"

# Loopback by default: remote devices reach it through `tailscale serve`.
# For plain-HTTP access from your home network instead, see LAN_HTTP below.
HOST = os.environ.get("HOST", "127.0.0.1")
PORT = int(os.environ.get("PORT", "8080"))
WORKERS = int(os.environ.get("DOWNLOAD_WORKERS", "2"))
MAX_HEIGHT = int(os.environ.get("MAX_HEIGHT", "1080"))
# songs added from the Music section are mostly listened to, so keep their video small
MUSIC_MAX_HEIGHT = int(os.environ.get("MUSIC_MAX_HEIGHT", "480"))
MAX_UPLOAD_BYTES = int(float(os.environ.get("MAX_UPLOAD_GB", "8")) * 1024 ** 3)

# Sessions: absolute lifetime and idle timeout.
SESSION_MAX_AGE = int(float(os.environ.get("SESSION_DAYS", "30")) * 86400)
SESSION_IDLE = int(float(os.environ.get("SESSION_IDLE_DAYS", "7")) * 86400)
# LAN_HTTP=1: serve plain HTTP to your home network without Tailscale (see README).
# Browsers drop Secure cookies on plain HTTP, so this mode uses a normal cookie
# instead of the __Host-/Secure one. Off by default; prefer Tailscale (HTTPS).
LAN_HTTP = os.environ.get("LAN_HTTP", "").strip().lower() in ("1", "true", "yes")
# __Host-: Secure, Path=/, no Domain — cannot be set by a subdomain
COOKIE_NAME = "ht_session" if LAN_HTTP else "__Host-ht_session"
MIN_PASSWORD_LEN = 12

# Host headers we answer to (blocks DNS-rebinding). Entries starting with "." match any subdomain.
ALLOWED_HOSTS = [h.strip().lower() for h in
                 os.environ.get("ALLOWED_HOSTS", "localhost,127.0.0.1,.ts.net").split(",") if h.strip()]

# Only YouTube may be downloaded from: yt-dlp fetches the URL server-side, so an
# open URL would let anyone with the session make this machine fetch LAN hosts (SSRF).
DOWNLOAD_HOSTS = ("youtube.com", "www.youtube.com", "m.youtube.com", "music.youtube.com", "youtu.be")

PH = PasswordHasher()   # Argon2id with argon2-cffi's RFC 9106 "low memory" defaults (t=3, m=64 MiB, p=4)

os.umask(0o077)   # new files (DB, sessions, videos) readable by this user only
for d in (DATA, VIDEOS, THUMBS, AVATARS, AUDIO):
    d.mkdir(parents=True, exist_ok=True)

mimetypes.add_type("video/mp4", ".mp4")
mimetypes.add_type("video/webm", ".webm")
mimetypes.add_type("text/javascript", ".js")
mimetypes.add_type("text/css", ".css")
mimetypes.add_type("image/webp", ".webp")
mimetypes.add_type("image/svg+xml", ".svg")
mimetypes.add_type("audio/mp4", ".m4a")


# --------------------------------------------------------------------------- #
# Database
# --------------------------------------------------------------------------- #
SCHEMA = """
CREATE TABLE IF NOT EXISTS users(
  id INTEGER PRIMARY KEY,
  username TEXT UNIQUE COLLATE NOCASE NOT NULL,
  display_name TEXT NOT NULL,
  pw_hash TEXT NOT NULL,
  salt TEXT NOT NULL,
  bio TEXT DEFAULT '',
  created REAL NOT NULL
);
-- Sessions store only SHA-256(token): a leaked DB does not leak usable sessions.
CREATE TABLE IF NOT EXISTS auth_sessions(
  token_hash TEXT PRIMARY KEY,
  user_id INTEGER NOT NULL,
  created REAL NOT NULL,
  last_seen REAL NOT NULL
);
CREATE TABLE IF NOT EXISTS videos(
  id TEXT PRIMARY KEY,
  source TEXT NOT NULL,             -- 'youtube' | 'upload' | other extractor
  source_url TEXT,
  yt_id TEXT,
  title TEXT,
  description TEXT DEFAULT '',
  channel TEXT,
  channel_id TEXT,
  duration REAL,
  orig_views INTEGER,
  upload_date TEXT,
  views INTEGER DEFAULT 0,
  added_by INTEGER,
  added_at REAL,
  file TEXT,
  thumb TEXT,
  remote_thumb TEXT,
  width INTEGER,
  height INTEGER,
  filesize INTEGER,
  status TEXT NOT NULL,             -- queued | downloading | processing | ready | error
  progress REAL DEFAULT 0,
  stage TEXT,
  speed TEXT,
  eta TEXT,
  error TEXT,
  tags TEXT DEFAULT ''
);
CREATE INDEX IF NOT EXISTS idx_videos_status ON videos(status, added_at);
CREATE INDEX IF NOT EXISTS idx_videos_channel ON videos(channel_id);
CREATE INDEX IF NOT EXISTS idx_videos_yt ON videos(yt_id);
CREATE TABLE IF NOT EXISTS likes(
  user_id INTEGER, video_id TEXT, value INTEGER, created REAL,
  PRIMARY KEY(user_id, video_id)
);
CREATE TABLE IF NOT EXISTS comments(
  id INTEGER PRIMARY KEY,
  video_id TEXT NOT NULL,
  user_id INTEGER NOT NULL,
  text TEXT NOT NULL,
  created REAL NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_comments_video ON comments(video_id, created);
CREATE TABLE IF NOT EXISTS subs(
  user_id INTEGER, channel_id TEXT, channel TEXT, created REAL,
  PRIMARY KEY(user_id, channel_id)
);
CREATE TABLE IF NOT EXISTS history(
  user_id INTEGER, video_id TEXT, watched_at REAL, position REAL DEFAULT 0,
  PRIMARY KEY(user_id, video_id)
);
CREATE TABLE IF NOT EXISTS watch_later(
  user_id INTEGER, video_id TEXT, created REAL,
  PRIMARY KEY(user_id, video_id)
);
CREATE TABLE IF NOT EXISTS playlists(
  id INTEGER PRIMARY KEY,
  user_id INTEGER NOT NULL,
  name TEXT NOT NULL,
  description TEXT DEFAULT '',
  created REAL NOT NULL,
  updated REAL NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_playlists_user ON playlists(user_id, updated);
CREATE TABLE IF NOT EXISTS playlist_items(
  playlist_id INTEGER NOT NULL,
  video_id TEXT NOT NULL,
  pos REAL NOT NULL,
  added REAL NOT NULL,
  PRIMARY KEY(playlist_id, video_id)
);
-- cached lyrics lookups (JSON), so each song is looked up once
CREATE TABLE IF NOT EXISTS lyrics(
  video_id TEXT PRIMARY KEY,
  data TEXT NOT NULL,
  fetched REAL NOT NULL
);
"""


def db():
    conn = sqlite3.connect(DB_PATH, timeout=30)
    conn.row_factory = sqlite3.Row
    conn.execute("PRAGMA foreign_keys=ON")
    return conn


def init_db():
    with db() as c:
        c.execute("PRAGMA journal_mode=WAL")
        c.executescript(SCHEMA)
        cols = {r[1] for r in c.execute("PRAGMA table_info(videos)")}
        if "is_music" not in cols:
            c.execute("ALTER TABLE videos ADD COLUMN is_music INTEGER DEFAULT 0")
        # clean song / artist names for a playlist entry (e.g. taken from Spotify)
        pcols = {r[1] for r in c.execute("PRAGMA table_info(playlist_items)")}
        for col in ("song", "artist"):
            if col not in pcols:
                c.execute(f"ALTER TABLE playlist_items ADD COLUMN {col} TEXT")
        # The old table kept raw session tokens: drop it, which signs everyone out.
        c.execute("DROP TABLE IF EXISTS sessions")
    for p in DB_PATH.parent.glob(DB_PATH.name + "*"):
        try:
            p.chmod(0o600)
        except OSError:
            pass


def q(sql, *args):
    with db() as c:
        return [dict(r) for r in c.execute(sql, args).fetchall()]


def q1(sql, *args):
    with db() as c:
        r = c.execute(sql, args).fetchone()
        return dict(r) if r else None


def ex(sql, *args):
    with db() as c:
        cur = c.execute(sql, args)
        return cur.lastrowid


VIDEO_COLS = {"source", "source_url", "yt_id", "title", "description", "channel", "channel_id", "duration",
              "orig_views", "upload_date", "views", "file", "thumb", "remote_thumb", "width", "height",
              "filesize", "status", "progress", "stage", "speed", "eta", "error", "tags", "is_music"}


def update_video(vid, **fields):
    if not fields:
        return
    bad = set(fields) - VIDEO_COLS
    if bad:  # column names are interpolated below, so only known ones may pass
        raise ValueError(f"unknown video columns: {bad}")
    cols = ", ".join(f"{k}=?" for k in fields)
    ex(f"UPDATE videos SET {cols} WHERE id=?", *fields.values(), vid)


def new_id(n=11):
    alphabet = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_"
    return "".join(secrets.choice(alphabet) for _ in range(n))


# --------------------------------------------------------------------------- #
# Auth helpers
# --------------------------------------------------------------------------- #
def hash_pw(password):
    return PH.hash(password)


_DUMMY_HASH = PH.hash(secrets.token_urlsafe(24))
_verify_slots = threading.BoundedSemaphore(2)   # Argon2 uses 64 MiB per check: cap concurrency


def check_pw(password, pw_hash):
    """Argon2id only. A legacy (pre-hardening PBKDF2) hash never verifies; reset it with
    `server.py set-password`. A missing user still costs one full hash, so timing
    does not reveal whether a username exists."""
    if not isinstance(password, str) or len(password) > 1024:
        return False
    with _verify_slots:
        target = pw_hash if (pw_hash or "").startswith("$argon2id$") else None
        try:
            ok = PH.verify(target or _DUMMY_HASH, password)
        except (VerifyMismatchError, VerificationError, InvalidHashError):
            ok = False
        return bool(ok and target)


def password_problem(pw):
    if not isinstance(pw, str) or len(pw) < MIN_PASSWORD_LEN:
        return f"Use at least {MIN_PASSWORD_LEN} characters"
    if len(pw) > 1024:
        return "That password is too long"
    if len(set(pw)) < 5:
        return "That password is too repetitive"
    return None


def token_hash(tok):
    # Tokens are 256-bit random values, so a fast hash is enough to make the stored value useless.
    return hashlib.sha256(tok.encode()).hexdigest()


def create_session(uid):
    tok = secrets.token_urlsafe(32)
    now = time.time()
    ex("INSERT INTO auth_sessions(token_hash, user_id, created, last_seen) VALUES(?,?,?,?)",
       token_hash(tok), uid, now, now)
    return tok


def session_user(tok):
    if not tok or len(tok) > 128:
        return None
    th, now = token_hash(tok), time.time()
    row = q1("SELECT u.*, s.created AS s_created, s.last_seen AS s_seen FROM auth_sessions s "
             "JOIN users u ON u.id=s.user_id WHERE s.token_hash=?", th)
    if not row:
        return None
    if now - row["s_created"] > SESSION_MAX_AGE or now - row["s_seen"] > SESSION_IDLE:
        ex("DELETE FROM auth_sessions WHERE token_hash=?", th)
        return None
    if now - row["s_seen"] > 300:
        ex("UPDATE auth_sessions SET last_seen=? WHERE token_hash=?", now, th)
    return row


def prune_sessions():
    now = time.time()
    ex("DELETE FROM auth_sessions WHERE created<? OR last_seen<?", now - SESSION_MAX_AGE, now - SESSION_IDLE)


class LoginThrottle:
    """Failed sign-ins. Per client: 5 free attempts, then a lock-out that doubles on each
    further failure (30 s … 1 h). For all clients together: at most 20 failures per 15
    minutes, so spreading guesses over many addresses does not help either."""
    FREE, BASE, CAP = 5, 30, 3600
    GLOBAL_MAX, GLOBAL_WINDOW = 20, 900

    def __init__(self):
        self.lock = threading.Lock()
        self.clients = {}    # ip -> [failures, locked_until]
        self.recent = []     # timestamps of failures from anyone

    def wait(self, ip):
        now = time.time()
        with self.lock:
            self.recent = [t for t in self.recent if now - t < self.GLOBAL_WINDOW]
            if len(self.recent) >= self.GLOBAL_MAX:
                return int(self.recent[0] + self.GLOBAL_WINDOW - now) + 1
            c = self.clients.get(ip)
            return int(c[1] - now) + 1 if c and c[1] > now else 0

    def failed(self, ip):
        now = time.time()
        with self.lock:
            self.recent.append(now)
            c = self.clients.setdefault(ip, [0, 0.0])
            c[0] += 1
            if c[0] >= self.FREE:
                c[1] = now + min(self.CAP, self.BASE * 2 ** (c[0] - self.FREE))
            if len(self.clients) > 10_000:   # bound memory
                self.clients = {k: v for k, v in self.clients.items() if v[1] > now}

    def succeeded(self, ip):
        with self.lock:
            self.clients.pop(ip, None)


login_throttle = LoginThrottle()


class RateLimit:
    """Sliding-window limit for expensive endpoints (YouTube search, downloads, uploads, imports)."""

    def __init__(self, n, per):
        self.n, self.per, self.lock, self.hits = n, per, threading.Lock(), {}

    def check(self, key):
        now = time.time()
        with self.lock:
            hits = [t for t in self.hits.get(key, []) if now - t < self.per]
            if len(hits) >= self.n:
                self.hits[key] = hits
                raise HTTPError(429, "Too many requests — slow down and try again shortly")
            hits.append(now)
            self.hits[key] = hits


LIMITS = {
    "ytsearch": RateLimit(60, 60),
    "download": RateLimit(60, 60),
    "upload": RateLimit(10, 60),
    "import": RateLimit(5, 300),
    "lyrics": RateLimit(30, 60),
}


def public_user(u):
    if not u:
        return None
    return {
        "id": u["id"],
        "username": u["username"],
        "display_name": u["display_name"],
        "bio": u.get("bio") or "",
        "channel_id": f"user:{u['username'].lower()}",
        "created": u["created"],
    }


# --------------------------------------------------------------------------- #
# Video serialisation
# --------------------------------------------------------------------------- #
def video_json(r, brief=True):
    if not r:
        return None
    thumb = f"/media/thumbs/{r['thumb']}" if r.get("thumb") else r.get("remote_thumb")
    out = {
        "id": r["id"],
        "title": r.get("title") or "Untitled",
        "channel": r.get("channel") or "Unknown",
        "channel_id": r.get("channel_id") or "",
        "duration": r.get("duration") or 0,
        "views": r.get("views") or 0,
        "orig_views": r.get("orig_views"),
        "added_at": r.get("added_at"),
        "upload_date": r.get("upload_date"),
        "thumb": thumb,
        "status": r["status"],
        "source": r["source"],
        "is_music": bool(r.get("is_music")),
    }
    if r["status"] != "ready":
        out.update(progress=r.get("progress") or 0, stage=r.get("stage"),
                   speed=r.get("speed"), eta=r.get("eta"), error=r.get("error"))
    if not brief:
        out.update(
            description=r.get("description") or "",
            src=f"/media/videos/{r['file']}" if r.get("file") else None,
            width=r.get("width"), height=r.get("height"),
            filesize=r.get("filesize"), source_url=r.get("source_url"),
            yt_id=r.get("yt_id"), added_by=r.get("added_by"),
            tags=[t for t in (r.get("tags") or "").split(",") if t],
        )
    return out


# --------------------------------------------------------------------------- #
# Downloader
# --------------------------------------------------------------------------- #
YT_ID_RE = re.compile(
    r"(?:youtube\.com/(?:watch\?(?:.*&)?v=|shorts/|embed/|live/|v/)|youtu\.be/)([A-Za-z0-9_-]{11})"
)
jobs: "queue.Queue[str]" = queue.Queue()
cancelled: set = set()


def canonical_youtube_url(url):
    """Return https://www.youtube.com/watch?v=<id> for a YouTube video link or bare
    11-character id, else None. Anything else is refused: the server fetches the URL,
    so accepting arbitrary links would allow requests to private hosts (SSRF)."""
    url = (url or "").strip()
    if re.fullmatch(r"[A-Za-z0-9_-]{11}", url):
        return f"https://www.youtube.com/watch?v={url}"
    try:
        p = urllib.parse.urlsplit(url)
    except ValueError:
        return None
    if p.scheme not in ("http", "https") or (p.hostname or "").lower() not in DOWNLOAD_HOSTS:
        return None
    if p.username or p.password or p.port not in (None, 80, 443):
        return None
    m = YT_ID_RE.search(url)
    return f"https://www.youtube.com/watch?v={m.group(1)}" if m else None


class Cancelled(Exception):
    pass


def fmt_bytes(n):
    if not n:
        return ""
    for unit in ("B", "KB", "MB", "GB"):
        if n < 1024:
            return f"{n:.1f} {unit}"
        n /= 1024
    return f"{n:.1f} TB"


def fmt_eta(s):
    if s is None:
        return ""
    s = int(s)
    return f"{s // 60}:{s % 60:02d}"


def ffmpeg_thumb(video_path: Path, out: Path, at=None):
    try:
        if at is None:
            dur = probe_duration(video_path) or 0
            at = max(0.0, min(dur * 0.15, 30.0))
        subprocess.run(
            ["ffmpeg", "-y", "-loglevel", "error", "-ss", str(at), "-i", str(video_path),
             "-frames:v", "1", "-vf", "scale=1280:-2", "-q:v", "3", str(out)],
            check=True, timeout=120,
        )
        return out.exists()
    except Exception:
        return False


def probe_duration(path: Path):
    try:
        r = subprocess.run(
            ["ffprobe", "-v", "error", "-show_entries", "format=duration:stream=width,height",
             "-of", "json", str(path)], capture_output=True, text=True, timeout=60)
        j = json.loads(r.stdout or "{}")
        return float(j.get("format", {}).get("duration") or 0)
    except Exception:
        return None


def probe_dims(path: Path):
    try:
        r = subprocess.run(
            ["ffprobe", "-v", "error", "-select_streams", "v:0", "-show_entries",
             "stream=width,height", "-of", "json", str(path)],
            capture_output=True, text=True, timeout=60)
        s = json.loads(r.stdout or "{}").get("streams", [{}])[0]
        return s.get("width"), s.get("height")
    except Exception:
        return None, None


def do_download(vid):
    row = q1("SELECT * FROM videos WHERE id=?", vid)
    if not row or row["status"] not in ("queued",):
        return
    if yt_dlp is None:
        update_video(vid, status="error", error="yt-dlp is not installed on the server")
        return
    url = canonical_youtube_url(row["source_url"])
    if not url or url != row["source_url"]:   # e.g. a non-YouTube link queued before hardening
        update_video(vid, status="error", error="Only YouTube links can be downloaded", stage=None)
        return
    update_video(vid, status="downloading", progress=0, stage="Fetching info", error=None)

    last = [0.0]
    stream_idx = [0]
    seen_files = []

    def hook(d):
        if vid in cancelled:
            raise Cancelled()
        fn = d.get("filename")
        if fn and fn not in seen_files:
            seen_files.append(fn)
            stream_idx[0] = len(seen_files)
        if d["status"] == "downloading":
            now = time.time()
            if now - last[0] < 0.6:
                return
            last[0] = now
            total = d.get("total_bytes") or d.get("total_bytes_estimate") or 0
            done = d.get("downloaded_bytes") or 0
            pct = (done / total * 100) if total else 0
            stage = "Downloading video" if stream_idx[0] <= 1 else "Downloading audio"
            update_video(vid, progress=round(pct, 1), stage=stage,
                         speed=(fmt_bytes(d.get("speed")) + "/s") if d.get("speed") else "",
                         eta=fmt_eta(d.get("eta")))
        elif d["status"] == "finished":
            update_video(vid, progress=100, stage="Merging", eta="")

    def pp_hook(d):
        if d.get("status") == "started":
            update_video(vid, status="processing", stage=f"Processing ({d.get('postprocessor', '')})")

    h = MUSIC_MAX_HEIGHT if row.get("is_music") else MAX_HEIGHT
    opts = {
        # Prefer H.264 + AAC in MP4: plays natively on every browser/phone/TV.
        "format": (
            f"bv*[vcodec^=avc1][height<={h}]+ba[ext=m4a]/"
            f"b[ext=mp4][vcodec^=avc1][height<={h}]/"
            f"bv*[height<={h}]+ba/b[height<={h}]/bv*+ba/b"
        ),
        "merge_output_format": "mp4",
        "outtmpl": {
            "default": str(VIDEOS / f"{vid}.%(ext)s"),
            "thumbnail": str(THUMBS / f"{vid}.%(ext)s"),
        },
        "writethumbnail": True,
        "postprocessors": [
            {"key": "FFmpegThumbnailsConvertor", "format": "jpg", "when": "before_dl"},
        ],
        "noplaylist": True,
        "allowed_extractors": ["youtube"],   # never the generic (any-URL) extractor
        "quiet": True,
        "no_warnings": True,
        "noprogress": True,
        "progress_hooks": [hook],
        "postprocessor_hooks": [pp_hook],
        "retries": 5,
        "fragment_retries": 5,
        "concurrent_fragment_downloads": 4,
    }
    try:
        with yt_dlp.YoutubeDL(opts) as ydl:
            info = ydl.extract_info(url, download=False)
            if info.get("_type") == "playlist" and info.get("entries"):
                info = next(e for e in info["entries"] if e)
            yt_id = info.get("id") if info.get("extractor_key", "").lower().startswith("youtube") else None
            if yt_id:
                dup = q1("SELECT id FROM videos WHERE yt_id=? AND id<>? AND status<>'error'", yt_id, vid)
                if dup:
                    ex("DELETE FROM videos WHERE id=?", vid)
                    return
            update_video(
                vid,
                title=info.get("title"),
                description=info.get("description") or "",
                channel=info.get("channel") or info.get("uploader") or "Unknown",
                channel_id=info.get("channel_id") or info.get("uploader_id") or "",
                duration=info.get("duration"),
                orig_views=info.get("view_count"),
                upload_date=info.get("upload_date"),
                yt_id=yt_id,
                source=(info.get("extractor_key") or "web").lower(),
                remote_thumb=info.get("thumbnail"),
                tags=",".join((info.get("tags") or [])[:15]),
                stage="Starting download",
                is_music=1 if (row.get("is_music") or "Music" in (info.get("categories") or [])) else 0,
            )
            info = ydl.process_ie_result(info, download=True)

        fp = None
        for rd in info.get("requested_downloads") or []:
            if rd.get("filepath"):
                fp = Path(rd["filepath"])
        if not fp or not fp.exists():
            cands = sorted(VIDEOS.glob(f"{vid}.*"), key=lambda p: p.stat().st_size, reverse=True)
            cands = [c for c in cands if c.suffix not in (".part", ".ytdl")]
            fp = cands[0] if cands else None
        if not fp:
            raise RuntimeError("Download finished but no file was produced")

        thumb = THUMBS / f"{vid}.jpg"
        if not thumb.exists():
            others = [p for p in THUMBS.glob(f"{vid}.*")]
            if others:
                thumb = others[0]
            else:
                ffmpeg_thumb(fp, thumb)
        w, hgt = info.get("width"), info.get("height")
        if not w:
            w, hgt = probe_dims(fp)
        update_video(
            vid, status="ready", file=fp.name, thumb=thumb.name if thumb.exists() else None,
            width=w, height=hgt, filesize=fp.stat().st_size, progress=100, stage=None,
            speed=None, eta=None, error=None,
            duration=info.get("duration") or probe_duration(fp),
        )
    except Cancelled:
        cleanup_files(vid)
    except Exception as e:  # noqa: BLE001
        msg = str(e)
        msg = re.sub(r"\x1b\[[0-9;]*m", "", msg).replace("ERROR: ", "").replace(str(ROOT), "")
        update_video(vid, status="error", error=msg[:300], stage=None)
        traceback.print_exc()
    finally:
        cancelled.discard(vid)


def cleanup_files(vid):
    for folder in (VIDEOS, THUMBS, AUDIO):
        for p in folder.glob(f"{vid}.*"):
            try:
                p.unlink()
            except OSError:
                pass


def worker_loop():
    while True:
        vid = jobs.get()
        try:
            do_download(vid)
        except Exception:
            traceback.print_exc()
        finally:
            jobs.task_done()


def resume_jobs():
    for r in q("SELECT id FROM videos WHERE status IN ('queued','downloading','processing') ORDER BY added_at"):
        update_video(r["id"], status="queued", progress=0, stage="Queued")
        jobs.put(r["id"])


# --------------------------------------------------------------------------- #
# Audio extraction (music player streams audio only — far less data on phones)
# --------------------------------------------------------------------------- #
_audio_locks: dict = {}
_audio_locks_guard = threading.Lock()


def ensure_audio(vid, src: Path):
    """Return a cached .m4a of the video's audio track, creating it on first use."""
    out = AUDIO / f"{vid}.m4a"
    if out.exists():
        return out
    if not src.exists():
        return None
    with _audio_locks_guard:
        lock = _audio_locks.setdefault(vid, threading.Lock())
    with lock:
        if out.exists():
            return out
        tmp = AUDIO / f"{vid}.tmp.m4a"
        for codec in (["-c:a", "copy"], ["-c:a", "aac", "-b:a", "192k"]):
            try:
                r = subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-i", str(src), "-vn", "-map", "0:a:0",
                                    *codec, "-movflags", "+faststart", str(tmp)], timeout=900)
                if r.returncode == 0 and tmp.exists() and tmp.stat().st_size > 0:
                    tmp.replace(out)
                    return out
            except Exception:  # noqa: BLE001
                pass
            tmp.unlink(missing_ok=True)
    return None


# --------------------------------------------------------------------------- #
# YouTube search (no download)
# --------------------------------------------------------------------------- #
_search_cache = {}


def yt_search(query, n=24):
    key = (query.lower(), n)
    hit = _search_cache.get(key)
    if hit and time.time() - hit[0] < 600:
        return hit[1]
    if yt_dlp is None:
        raise RuntimeError("yt-dlp is not installed on the server")
    opts = {"quiet": True, "no_warnings": True, "extract_flat": "in_playlist", "skip_download": True}
    with yt_dlp.YoutubeDL(opts) as ydl:
        info = ydl.extract_info(f"ytsearch{n}:{query}", download=False)
    out = []
    for e in info.get("entries") or []:
        if not e or not e.get("id") or len(e["id"]) != 11:
            continue
        thumbs = e.get("thumbnails") or []
        out.append({
            "yt_id": e["id"],
            "title": e.get("title") or "",
            "channel": e.get("channel") or e.get("uploader") or "",
            "channel_id": e.get("channel_id") or "",
            "duration": e.get("duration") or 0,
            "orig_views": e.get("view_count"),
            "description": (e.get("description") or "")[:240],
            "thumb": f"https://i.ytimg.com/vi/{e['id']}/hqdefault.jpg" if not thumbs else thumbs[-1].get("url"),
            "live": e.get("live_status") == "is_live",
            "url": f"https://www.youtube.com/watch?v={e['id']}",
        })
    _search_cache[key] = (time.time(), out)
    return out


# --------------------------------------------------------------------------- #
# Spotify playlist import
#   Spotify's public embed page lists a playlist's / album's tracks (no API key
#   needed). Each track is matched to a YouTube upload, which is downloaded.
# --------------------------------------------------------------------------- #
SPOTIFY_RE = re.compile(
    r"(?:open\.spotify\.com/(?:intl-[a-z-]+/)?(?:embed/)?|spotify:)(playlist|album)[/:]([A-Za-z0-9]{10,40})")
imports: dict = {}          # job id -> progress
_import_lock = threading.Lock()
BAD_WORDS = ("live", "cover", "remix", "karaoke", "instrumental", "8d", "sped up", "slowed", "reverb",
             "reaction", "nightcore", "lyrics video", "1 hour", "10 hours", "loop", "tutorial", "piano")


def spotify_fetch(kind, sid):
    req = urllib.request.Request(
        f"https://open.spotify.com/embed/{kind}/{sid}",
        headers={"User-Agent": "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) "
                               "Chrome/130.0 Safari/537.36", "Accept-Language": "en"})
    with urllib.request.urlopen(req, timeout=25) as r:
        page = r.read().decode("utf-8", "replace")
    m = re.search(r'<script id="__NEXT_DATA__" type="application/json">(.*?)</script>', page, re.S)
    if not m:
        raise RuntimeError("Couldn't read that Spotify page (is the playlist public?)")
    try:
        ent = json.loads(m.group(1))["props"]["pageProps"]["state"]["data"]["entity"]
    except (KeyError, TypeError, json.JSONDecodeError):
        raise RuntimeError("Spotify didn't return a playlist — check the link and that it's public")
    tracks = []
    for t in ent.get("trackList") or []:
        if not t.get("title"):
            continue
        artists = [a.strip() for a in re.split(r",\u00a0", t.get("subtitle") or "") if a.strip()]
        tracks.append({"title": htmllib.unescape(t["title"]), "artists": artists,
                       "duration": (t.get("duration") or 0) / 1000})
    name = htmllib.unescape(ent.get("name") or ent.get("title") or "Spotify playlist")
    owner = ent.get("subtitle") or ""
    return {"name": name, "owner": owner, "kind": ent.get("type") or kind, "tracks": tracks}


def _norm(s):
    return re.sub(r"[^\w\s]", " ", (s or "").lower())


def match_youtube(t):
    """Pick the YouTube upload that best matches a Spotify track."""
    title = re.sub(r"\s*[(\[](?:feat|ft|with)\.?[^)\]]*[)\]]", "", t["title"], flags=re.I)
    title = re.sub(r"\s+-\s+(?:\d{4}\s+)?remaster(?:ed)?(?:\s+\d{4})?.*$", "", title, flags=re.I).strip()
    artist = t["artists"][0] if t["artists"] else ""
    cands = yt_search(f"{artist} - {title} audio", n=8)
    want_words = [w for w in _norm(title).split() if len(w) > 1]
    src = _norm(t["title"])
    best, best_s = None, -1e9
    for c in cands:
        if c.get("live") or not c.get("duration"):
            continue
        ct, ch = _norm(c["title"]), _norm(c["channel"])
        s = 0.0
        hits = sum(1 for w in want_words if w in ct)
        s += 12 * hits / max(1, len(want_words))
        if _norm(artist).strip() and (_norm(artist).strip() in ct or _norm(artist).strip() in ch):
            s += 6
        if c["channel"].endswith(" - Topic"):
            s += 6                      # official audio upload with album art
        if "official audio" in ct or "audio" in ct:
            s += 2
        if "vevo" in ch or "official" in ct:
            s += 1
        for w in BAD_WORDS:
            if w in ct and w not in src:
                s -= 8
        if t["duration"]:
            diff = abs(c["duration"] - t["duration"])
            s -= min(20, diff / 4)      # 4s off costs one point; way off is fatal
            if diff > 90:
                s -= 15
        if s > best_s:
            best, best_s = c, s
    return best if best and best_s > 0 else None


def run_import(jid):
    job = imports[jid]
    pid, uid = job["playlist_id"], job["user_id"]
    for i, t in enumerate(job["tracks"]):
        if job.get("cancel") or not q1("SELECT 1 FROM playlists WHERE id=?", pid):
            job["status"] = "cancelled"
            return
        label = f"{', '.join(t['artists'][:2])} — {t['title']}" if t["artists"] else t["title"]
        job["current"] = label
        try:
            hit = match_youtube(t)
            if not hit:
                job["missing"].append(label)
            else:
                row, _ = enqueue_download(hit["url"], uid, title=hit["title"], channel=hit["channel"],
                                          duration=hit["duration"], music=True)
                ex("INSERT OR IGNORE INTO playlist_items(playlist_id, video_id, pos, added, song, artist) "
                   "VALUES(?,?,?,?,?,?)", pid, row["id"], float(i), time.time(), t["title"], ", ".join(t["artists"]))
                ex("UPDATE playlists SET updated=? WHERE id=?", time.time(), pid)
                job["matched"] += 1
        except Exception as e:  # noqa: BLE001
            job["missing"].append(label)
            print(f"import: {label}: {e}", file=sys.stderr)
        job["done"] = i + 1
    job["status"] = "done"
    job["current"] = ""


def import_public(job):
    return {k: job[k] for k in ("id", "playlist_id", "name", "status", "total", "done", "matched", "missing", "current")}


# --------------------------------------------------------------------------- #
# HTTP
# --------------------------------------------------------------------------- #
class HTTPError(Exception):
    def __init__(self, status, msg):
        super().__init__(msg)
        self.status = status
        self.msg = msg


ROUTES = []


def route(method, pattern):
    rx = re.compile("^" + pattern + "$")

    def deco(fn):
        ROUTES.append((method, rx, fn))
        return fn
    return deco


# The ONLY API calls answered without a session. Everything else under /api/ and
# /media/ is refused with 401 before any handler runs (default deny).
PUBLIC_API = {
    ("POST", "/api/login"),
    ("POST", "/api/logout"),
    ("GET", "/api/me"),      # answers {"user": null} so the page knows to show the sign-in form
}

SECURITY_HEADERS = {
    "Content-Security-Policy": (
        "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; "
        "img-src 'self' https: data: blob:; media-src 'self' blob:; connect-src 'self'; "
        "font-src 'self'; object-src 'none'; base-uri 'none'; form-action 'self'; frame-ancestors 'none'"),
    "X-Content-Type-Options": "nosniff",
    "X-Frame-Options": "DENY",
    "Referrer-Policy": "no-referrer",
    "Cross-Origin-Opener-Policy": "same-origin",
    "Cross-Origin-Resource-Policy": "same-origin",
    "Permissions-Policy": "camera=(), microphone=(), geolocation=(), payment=(), usb=()",
    "Strict-Transport-Security": "max-age=31536000",
}


def host_allowed(host):
    host = (host or "").strip().lower()
    if host.startswith("["):                       # [v6]:port
        host = host[1:host.find("]")] if "]" in host else ""
    elif host.count(":") == 1:                     # name:port
        host = host.split(":", 1)[0]
    host = host.rstrip(".")
    if not host:
        return False
    return any(host.endswith(a) if a.startswith(".") else host == a for a in ALLOWED_HOSTS)


class Handler(BaseHTTPRequestHandler):
    protocol_version = "HTTP/1.1"
    server_version = "Hometube"
    sys_version = ""          # don't advertise the Python version
    timeout = 60              # drop idle / stalled connections (slow-loris)

    # ---- plumbing ---------------------------------------------------------
    def log_message(self, fmt, *args):
        if args and "/api/downloads" in str(args[0]):
            return
        sys.stderr.write("%s - %s\n" % (self.client_ip(), fmt % args))

    def handle_one_request(self):
        try:
            super().handle_one_request()
        except (BrokenPipeError, ConnectionResetError, TimeoutError):
            self.close_connection = True

    def end_headers(self):
        for k, v in SECURITY_HEADERS.items():
            self.send_header(k, v)
        super().end_headers()

    def do_GET(self): self.dispatch("GET")
    def do_HEAD(self): self.dispatch("HEAD")
    def do_POST(self): self.dispatch("POST")
    def do_PUT(self): self.dispatch("PUT")
    def do_DELETE(self): self.dispatch("DELETE")
    def do_PATCH(self): self.dispatch("PATCH")

    def client_ip(self):
        """The peer address; behind `tailscale serve` (a loopback peer) the forwarded client."""
        ip = self.client_address[0]
        try:
            if ipaddress.ip_address(ip).is_loopback:
                fwd = (self.headers.get("X-Forwarded-For") or "").split(",")[-1].strip()
                if fwd:
                    return str(ipaddress.ip_address(fwd))
        except (ValueError, AttributeError):
            pass
        return ip

    def same_origin(self):
        """CSRF guard for state-changing requests (on top of the SameSite=Strict cookie)."""
        sfs = self.headers.get("Sec-Fetch-Site")
        if sfs:
            return sfs == "same-origin"
        origin = self.headers.get("Origin")
        if origin:
            try:
                return host_allowed(urllib.parse.urlsplit(origin).netloc)
            except ValueError:
                return False
        return True   # not a browser (curl etc.): it still needs a valid session cookie

    def dispatch(self, method):
        self._user = ...
        self._body_consumed = False
        try:
            self._dispatch(method)
        finally:
            self.drain_body()

    def drain_body(self):
        """Discard a request body the handler didn't read (e.g. a 401): leftover bytes would
        otherwise be parsed as the next request on this keep-alive connection."""
        if self._body_consumed:
            return
        try:
            n = int(self.headers.get("Content-Length") or 0)
        except ValueError:
            n = -1
        if n == 0:
            return
        if n < 0 or n > 1_000_000 or self.headers.get("Transfer-Encoding"):
            self.close_connection = True
            return
        try:
            self.rfile.read(n)
        except OSError:
            self.close_connection = True

    def _dispatch(self, method):
        try:
            if len(self.path) > 8192:
                raise HTTPError(414, "URL too long")
            if self.headers.get("Transfer-Encoding"):
                self.close_connection = True
                raise HTTPError(501, "Chunked requests are not supported")
            if not host_allowed(self.headers.get("Host")):
                self.close_connection = True
                raise HTTPError(421, "Unknown host")
            parsed = urllib.parse.urlsplit(self.path)
            self.query = {k: v[-1] for k, v in urllib.parse.parse_qs(parsed.query).items()}
            path = urllib.parse.unquote(parsed.path)
            if "\x00" in path or "\\" in path:
                raise HTTPError(400, "Bad path")
            if method not in ("GET", "HEAD") and not self.same_origin():
                raise HTTPError(403, "Cross-site request refused")

            if path.startswith("/api/"):
                public = (method, path) in PUBLIC_API or (method == "HEAD" and ("GET", path) in PUBLIC_API)
                if not public:
                    self.require_user()            # default deny
                for m, rx, fn in ROUTES:
                    if m == method or (method == "HEAD" and m == "GET"):
                        mt = rx.match(path)
                        if mt:
                            res = fn(self, *mt.groups())
                            if res is not None:
                                self.send_json(res)
                            return
                raise HTTPError(404, "Not found")
            if path.startswith("/media/"):
                if method not in ("GET", "HEAD"):
                    raise HTTPError(405, "Method not allowed")
                self.require_user()                # all media is private
            if path.startswith("/media/videos/"):
                return self.send_file(VIDEOS, path[len("/media/videos/"):], cache=3600)
            if path.startswith("/media/audio/"):
                return self.send_audio(path[len("/media/audio/"):])
            if path.startswith("/media/thumbs/"):
                return self.send_file(THUMBS, path[len("/media/thumbs/"):], cache=86400)
            if path.startswith("/media/avatars/"):
                return self.send_file(AVATARS, path[len("/media/avatars/"):], cache=60)
            if path.startswith("/media/"):
                raise HTTPError(404, "Not found")
            # The app shell (HTML/JS/CSS) is public so the sign-in form can load; it holds no data.
            if path.startswith("/static/"):
                return self.send_file(STATIC, path[len("/static/"):], cache=0, public=True)
            if method in ("GET", "HEAD"):
                return self.send_file(STATIC, "index.html", cache=0, public=True)
            raise HTTPError(404, "Not found")
        except HTTPError as e:
            self.send_json({"error": e.msg}, e.status)
        except (BrokenPipeError, ConnectionResetError, TimeoutError):
            self.close_connection = True
        except (ValueError, TypeError, KeyError):
            # malformed input (e.g. a non-numeric ?limit=); details go to the log only
            traceback.print_exc()
            self._safe_error(400, "Bad request")
        except Exception:  # noqa: BLE001
            traceback.print_exc()
            self._safe_error(500, "Something went wrong on the server")

    def _safe_error(self, status, msg):
        self.close_connection = True
        try:
            self.send_json({"error": msg}, status)
        except Exception:  # noqa: BLE001 — headers may already be out
            pass

    def body_json(self):
        n = int(self.headers.get("Content-Length") or 0)
        if n < 0 or n > 1_000_000:
            self.close_connection = True
            raise HTTPError(413, "Request too large")
        self._body_consumed = True
        raw = self.rfile.read(n) if n else b""
        if not raw:
            return {}
        try:
            data = json.loads(raw)
        except (json.JSONDecodeError, UnicodeDecodeError):
            raise HTTPError(400, "Invalid JSON")
        if not isinstance(data, dict):
            raise HTTPError(400, "Expected a JSON object")
        return data

    def send_json(self, obj, status=200, headers=None):
        data = json.dumps(obj).encode()
        self.send_response(status)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(data)))
        self.send_header("Cache-Control", "no-store")
        for k, v in (headers or {}).items():
            self.send_header(k, v)
        self.end_headers()
        if self.command != "HEAD":
            self.wfile.write(data)

    def send_file(self, base: Path, rel: str, cache=0, public=False):
        target = (base / rel).resolve()
        if not str(target).startswith(str(base.resolve()) + os.sep) or not target.is_file():
            raise HTTPError(404, "Not found")
        size = target.stat().st_size
        ctype = mimetypes.guess_type(target.name)[0] or "application/octet-stream"
        if ctype.startswith("text/") or ctype.endswith("javascript"):
            ctype += "; charset=utf-8"
        start, end = 0, size - 1
        status = 200
        rng = self.headers.get("Range")
        if rng:
            m = re.match(r"bytes=(\d*)-(\d*)", rng)
            if m:
                a, b = m.groups()
                if a == "" and b:
                    start = max(0, size - int(b))
                else:
                    start = int(a or 0)
                    if b:
                        end = min(int(b), size - 1)
                if start >= size or start > end:
                    self.send_response(416)
                    self.send_header("Content-Range", f"bytes */{size}")
                    self.send_header("Content-Length", "0")
                    self.end_headers()
                    return
                status = 206
        length = end - start + 1
        self.send_response(status)
        self.send_header("Content-Type", ctype)
        self.send_header("Accept-Ranges", "bytes")
        self.send_header("Content-Length", str(length))
        if status == 206:
            self.send_header("Content-Range", f"bytes {start}-{end}/{size}")
        # private: signed-in content must never be kept by a shared cache
        self.send_header("Cache-Control", f"{'public' if public else 'private'}, max-age={cache}" if cache else "no-cache")
        self.end_headers()
        if self.command == "HEAD":
            return
        with open(target, "rb") as f:
            f.seek(start)
            remaining = length
            while remaining > 0:
                chunk = f.read(min(1024 * 256, remaining))
                if not chunk:
                    break
                self.wfile.write(chunk)
                remaining -= len(chunk)

    def send_audio(self, name):
        vid = name.rsplit(".", 1)[0]
        if not re.fullmatch(r"[A-Za-z0-9_-]+", vid):
            raise HTTPError(404, "Not found")
        r = q1("SELECT file FROM videos WHERE id=? AND status='ready'", vid)
        if not r or not r["file"]:
            raise HTTPError(404, "Not found")
        out = ensure_audio(vid, VIDEOS / r["file"])
        if out:
            return self.send_file(AUDIO, out.name, cache=86400)
        return self.send_file(VIDEOS, r["file"], cache=3600)  # fall back to the video itself

    # ---- auth -------------------------------------------------------------
    def session_token(self):
        """The session cookie only. No bearer tokens, query-string tokens or other ways in."""
        try:
            c = SimpleCookie(self.headers.get("Cookie") or "")
        except Exception:  # noqa: BLE001 — malformed cookie header
            return None
        m = c.get(COOKIE_NAME)
        return m.value if m else None

    @property
    def user(self):
        if self._user is ...:
            self._user = session_user(self.session_token())
        return self._user

    def require_user(self):
        if not self.user:
            raise HTTPError(401, "Sign in to continue")
        return self.user


def session_cookie(token, max_age):
    secure = "" if LAN_HTTP else " Secure;"
    return f"{COOKIE_NAME}={token}; Path=/; HttpOnly;{secure} SameSite=Strict; Max-Age={max_age}"


# ---- accounts --------------------------------------------------------------
# There is deliberately no sign-up endpoint: the single account is created and its
# password set with `python3 server.py set-password <username>` on the server itself.

@route("POST", "/api/login")
def api_login(h):
    ip = h.client_ip()
    wait = login_throttle.wait(ip)
    if wait:
        raise HTTPError(429, f"Too many attempts. Try again in {fmt_wait(wait)}.")
    b = h.body_json()
    username, password = b.get("username"), b.get("password")
    if not isinstance(username, str) or not isinstance(password, str):
        raise HTTPError(400, "Enter your username and password")
    u = q1("SELECT * FROM users WHERE username=?", username.strip()[:64])
    ok = check_pw(password, u["pw_hash"] if u else None)   # always hashes: no user-enumeration timing
    if not (u and ok):
        login_throttle.failed(ip)
        sys.stderr.write(f"{ip} - failed sign-in\n")
        raise HTTPError(401, "Wrong username or password")
    login_throttle.succeeded(ip)
    if PH.check_needs_rehash(u["pw_hash"]):
        ex("UPDATE users SET pw_hash=? WHERE id=?", hash_pw(password), u["id"])
    prune_sessions()
    tok = create_session(u["id"])
    h.send_json({"user": public_user(u)}, headers={"Set-Cookie": session_cookie(tok, SESSION_MAX_AGE)})


def fmt_wait(s):
    return f"{s} seconds" if s < 120 else f"{(s + 59) // 60} minutes"


@route("POST", "/api/logout")
def api_logout(h):
    tok = h.session_token()
    if tok:
        ex("DELETE FROM auth_sessions WHERE token_hash=?", token_hash(tok))
    h.send_json({"ok": True}, headers={"Set-Cookie": session_cookie("", 0)})


@route("POST", "/api/logout-all")
def api_logout_all(h):
    u = h.require_user()
    ex("DELETE FROM auth_sessions WHERE user_id=?", u["id"])
    h.send_json({"ok": True}, headers={"Set-Cookie": session_cookie("", 0)})


@route("GET", "/api/me")
def api_me(h):
    u = h.user
    if not u:
        return {"user": None}
    return {"user": public_user(u),
            "subs": q("SELECT channel_id, channel FROM subs WHERE user_id=? ORDER BY channel COLLATE NOCASE", u["id"])}


@route("PATCH", "/api/me")
def api_me_update(h):
    u = h.require_user()
    b = h.body_json()
    if b.get("new_password") is not None:
        # Password change: needs the current password (throttled like sign-in, since it is a
        # password oracle) and signs out every other session.
        ip = h.client_ip()
        wait = login_throttle.wait(ip)
        if wait:
            raise HTTPError(429, f"Too many attempts. Try again in {fmt_wait(wait)}.")
        if not check_pw(b.get("password") if isinstance(b.get("password"), str) else "", u["pw_hash"]):
            login_throttle.failed(ip)
            raise HTTPError(400, "Current password is incorrect")
        problem = password_problem(b["new_password"])
        if problem:
            raise HTTPError(400, problem)
        ex("UPDATE users SET pw_hash=?, salt='' WHERE id=?", hash_pw(b["new_password"]), u["id"])
        ex("DELETE FROM auth_sessions WHERE user_id=?", u["id"])
        tok = create_session(u["id"])
        h.send_json({"user": public_user(q1("SELECT * FROM users WHERE id=?", u["id"]))},
                    headers={"Set-Cookie": session_cookie(tok, SESSION_MAX_AGE)})
        return None
    display = b.get("display_name") if isinstance(b.get("display_name"), str) else u["display_name"]
    display = display.strip()[:50] or u["display_name"]
    bio = (b.get("bio") if isinstance(b.get("bio"), str) else u["bio"] or "")[:1000]
    ex("UPDATE users SET display_name=?, bio=? WHERE id=?", display, bio, u["id"])
    # keep uploaded-video channel names in sync
    ex("UPDATE videos SET channel=? WHERE channel_id=?", display, f"user:{u['username'].lower()}")
    return {"user": public_user(q1("SELECT * FROM users WHERE id=?", u["id"]))}


# ---- browsing ----------------------------------------------------------------
@route("GET", "/api/videos")
def api_videos(h):
    sort = h.query.get("sort", "recent")
    limit = min(int(h.query.get("limit", 48)), 200)
    offset = int(h.query.get("offset", 0))
    tag = h.query.get("tag")
    order = {"recent": "added_at DESC", "popular": "views DESC, added_at DESC",
             "oldest": "added_at ASC", "random": "RANDOM()"}.get(sort, "added_at DESC")
    args, where = [], "status='ready'"
    if tag:
        where += " AND (tags LIKE ? OR title LIKE ? OR channel LIKE ?)"
        args += [f"%{tag}%"] * 3
    rows = q(f"SELECT * FROM videos WHERE {where} ORDER BY {order} LIMIT ? OFFSET ?", *args, limit, offset)
    return {"videos": [video_json(r) for r in rows]}


@route("GET", "/api/tags")
def api_tags(h):
    counts = {}
    for r in q("SELECT tags, channel FROM videos WHERE status='ready'"):
        for t in (r["tags"] or "").split(","):
            t = t.strip().lower()
            if 2 < len(t) < 22:
                counts[t] = counts.get(t, 0) + 1
    top = sorted(counts.items(), key=lambda kv: -kv[1])
    return {"tags": [t for t, c in top if c > 1][:14]}


@route("GET", "/api/video/([A-Za-z0-9_-]+)")
def api_video(h, vid):
    r = q1("SELECT * FROM videos WHERE id=?", vid)
    if not r:
        raise HTTPError(404, "Video not found")
    v = video_json(r, brief=False)
    v["likes"] = q1("SELECT COUNT(*) n FROM likes WHERE video_id=? AND value=1", vid)["n"]
    v["dislikes"] = q1("SELECT COUNT(*) n FROM likes WHERE video_id=? AND value=-1", vid)["n"]
    v["comment_count"] = q1("SELECT COUNT(*) n FROM comments WHERE video_id=?", vid)["n"]
    v["sub_count"] = q1("SELECT COUNT(*) n FROM subs WHERE channel_id=?", r["channel_id"] or "")["n"]
    adder = q1("SELECT username, display_name FROM users WHERE id=?", r["added_by"]) if r["added_by"] else None
    v["added_by_name"] = adder["display_name"] if adder else None
    u = h.user
    if u:
        lk = q1("SELECT value FROM likes WHERE user_id=? AND video_id=?", u["id"], vid)
        v["my_like"] = lk["value"] if lk else 0
        v["subscribed"] = bool(q1("SELECT 1 FROM subs WHERE user_id=? AND channel_id=?", u["id"], r["channel_id"] or ""))
        v["watch_later"] = bool(q1("SELECT 1 FROM watch_later WHERE user_id=? AND video_id=?", u["id"], vid))
        hist = q1("SELECT position FROM history WHERE user_id=? AND video_id=?", u["id"], vid)
        v["resume_at"] = hist["position"] if hist else 0
        v["can_delete"] = r["added_by"] == u["id"]
    return v


@route("GET", "/api/related/([A-Za-z0-9_-]+)")
def api_related(h, vid):
    r = q1("SELECT * FROM videos WHERE id=?", vid)
    if not r:
        return {"videos": []}
    same = q("SELECT * FROM videos WHERE status='ready' AND id<>? AND channel_id=? ORDER BY RANDOM() LIMIT 8",
             vid, r["channel_id"] or "")
    seen = {v["id"] for v in same} | {vid}
    words = [w for w in re.findall(r"\w{4,}", (r["title"] or "").lower())][:6]
    scored = []
    if words:
        for c in q("SELECT * FROM videos WHERE status='ready' AND id<>?", vid):
            if c["id"] in seen:
                continue
            hay = f"{c['title']} {c['tags']}".lower()
            s = sum(1 for w in words if w in hay)
            if s:
                scored.append((s, c))
        scored.sort(key=lambda t: -t[0])
    rel = same + [c for _, c in scored[:12]]
    seen |= {v["id"] for v in rel}
    if len(rel) < 20:
        placeholders = ",".join("?" * len(seen))
        rel += q(f"SELECT * FROM videos WHERE status='ready' AND id NOT IN ({placeholders}) "
                 f"ORDER BY views DESC, RANDOM() LIMIT ?", *seen, 20 - len(rel))
    return {"videos": [video_json(x) for x in rel[:24]]}


@route("POST", "/api/video/([A-Za-z0-9_-]+)/view")
def api_view(h, vid):
    ex("UPDATE videos SET views=views+1 WHERE id=?", vid)
    if h.user:
        ex("INSERT INTO history(user_id, video_id, watched_at, position) VALUES(?,?,?,0) "
           "ON CONFLICT(user_id, video_id) DO UPDATE SET watched_at=excluded.watched_at",
           h.user["id"], vid, time.time())
    return {"ok": True}


@route("POST", "/api/video/([A-Za-z0-9_-]+)/progress")
def api_progress(h, vid):
    u = h.user
    if u:
        pos = float(h.body_json().get("position") or 0)
        ex("INSERT INTO history(user_id, video_id, watched_at, position) VALUES(?,?,?,?) "
           "ON CONFLICT(user_id, video_id) DO UPDATE SET position=excluded.position",
           u["id"], vid, time.time(), pos)
    return {"ok": True}


@route("PATCH", "/api/video/([A-Za-z0-9_-]+)")
def api_video_edit(h, vid):
    u = h.require_user()
    r = q1("SELECT * FROM videos WHERE id=?", vid)
    if not r:
        raise HTTPError(404, "Video not found")
    if r["added_by"] != u["id"]:
        raise HTTPError(403, "You can only edit videos you added")
    b = h.body_json()
    update_video(vid, title=(b.get("title") or r["title"])[:200],
                 description=(b.get("description") if b.get("description") is not None else r["description"])[:5000])
    return {"ok": True}


@route("DELETE", "/api/video/([A-Za-z0-9_-]+)")
def api_video_delete(h, vid):
    u = h.require_user()
    r = q1("SELECT * FROM videos WHERE id=?", vid)
    if not r:
        raise HTTPError(404, "Video not found")
    if r["added_by"] != u["id"]:
        raise HTTPError(403, "You can only remove videos you added")
    if r["status"] in ("downloading", "processing"):
        cancelled.add(vid)
    ex("DELETE FROM videos WHERE id=?", vid)
    for t in ("likes", "comments", "history", "watch_later", "playlist_items", "lyrics"):
        ex(f"DELETE FROM {t} WHERE video_id=?", vid)
    cleanup_files(vid)
    return {"ok": True}


# ---- likes / comments / subs ----------------------------------------------
@route("POST", "/api/video/([A-Za-z0-9_-]+)/like")
def api_like(h, vid):
    u = h.require_user()
    val = int(h.body_json().get("value") or 0)
    if val == 0:
        ex("DELETE FROM likes WHERE user_id=? AND video_id=?", u["id"], vid)
    else:
        ex("INSERT INTO likes VALUES(?,?,?,?) ON CONFLICT(user_id, video_id) DO UPDATE SET value=excluded.value, created=excluded.created",
           u["id"], vid, 1 if val > 0 else -1, time.time())
    return {
        "my_like": val,
        "likes": q1("SELECT COUNT(*) n FROM likes WHERE video_id=? AND value=1", vid)["n"],
        "dislikes": q1("SELECT COUNT(*) n FROM likes WHERE video_id=? AND value=-1", vid)["n"],
    }


@route("GET", "/api/video/([A-Za-z0-9_-]+)/comments")
def api_comments(h, vid):
    sort = "c.created DESC" if h.query.get("sort") != "oldest" else "c.created ASC"
    rows = q(f"SELECT c.id, c.text, c.created, u.id uid, u.username, u.display_name FROM comments c "
             f"JOIN users u ON u.id=c.user_id WHERE c.video_id=? ORDER BY {sort}", vid)
    me = h.user["id"] if h.user else None
    for r in rows:
        r["mine"] = r["uid"] == me
    return {"comments": rows}


@route("POST", "/api/video/([A-Za-z0-9_-]+)/comments")
def api_comment_add(h, vid):
    u = h.require_user()
    text = (h.body_json().get("text") or "").strip()
    if not text:
        raise HTTPError(400, "Comment can't be empty")
    cid = ex("INSERT INTO comments(video_id, user_id, text, created) VALUES(?,?,?,?)",
             vid, u["id"], text[:5000], time.time())
    r = q1("SELECT c.id, c.text, c.created, u.id uid, u.username, u.display_name FROM comments c "
           "JOIN users u ON u.id=c.user_id WHERE c.id=?", cid)
    r["mine"] = True
    return r


@route("DELETE", "/api/comment/([0-9]+)")
def api_comment_del(h, cid):
    u = h.require_user()
    c = q1("SELECT * FROM comments WHERE id=?", int(cid))
    if not c:
        raise HTTPError(404, "Comment not found")
    if c["user_id"] != u["id"]:
        raise HTTPError(403, "Not your comment")
    ex("DELETE FROM comments WHERE id=?", int(cid))
    return {"ok": True}


@route("POST", "/api/subscribe")
def api_subscribe(h):
    u = h.require_user()
    b = h.body_json()
    ch_id = b.get("channel_id") or ""
    if not ch_id:
        raise HTTPError(400, "Missing channel")
    if b.get("subscribe", True):
        name = b.get("channel") or (q1("SELECT channel FROM videos WHERE channel_id=? LIMIT 1", ch_id) or {}).get("channel") or ch_id
        ex("INSERT OR IGNORE INTO subs VALUES(?,?,?,?)", u["id"], ch_id, name, time.time())
    else:
        ex("DELETE FROM subs WHERE user_id=? AND channel_id=?", u["id"], ch_id)
    return {"subscribed": bool(b.get("subscribe", True)),
            "sub_count": q1("SELECT COUNT(*) n FROM subs WHERE channel_id=?", ch_id)["n"]}


@route("GET", "/api/feed/subscriptions")
def api_feed_subs(h):
    u = h.require_user()
    rows = q("SELECT v.* FROM videos v JOIN subs s ON s.channel_id=v.channel_id AND s.user_id=? "
             "WHERE v.status='ready' ORDER BY v.added_at DESC LIMIT 200", u["id"])
    return {"videos": [video_json(r) for r in rows],
            "channels": q("SELECT channel_id, channel FROM subs WHERE user_id=? ORDER BY channel COLLATE NOCASE", u["id"])}


@route("GET", "/api/channel/(.+)")
def api_channel(h, ch_id):
    rows = q("SELECT * FROM videos WHERE channel_id=? AND status='ready' ORDER BY added_at DESC", ch_id)
    name = rows[0]["channel"] if rows else None
    bio = ""
    if ch_id.startswith("user:"):
        uu = q1("SELECT * FROM users WHERE username=?", ch_id[5:])
        if uu:
            name, bio = uu["display_name"], uu["bio"] or ""
    if not name:
        s = q1("SELECT channel FROM subs WHERE channel_id=? LIMIT 1", ch_id)
        name = s["channel"] if s else None
    if not name:
        raise HTTPError(404, "Channel not found")
    out = {
        "channel_id": ch_id, "channel": name, "bio": bio,
        "videos": [video_json(r) for r in rows],
        "total_views": sum(r["views"] or 0 for r in rows),
        "sub_count": q1("SELECT COUNT(*) n FROM subs WHERE channel_id=?", ch_id)["n"],
        "subscribed": False,
        "is_youtube": not ch_id.startswith("user:"),
    }
    if h.user:
        out["subscribed"] = bool(q1("SELECT 1 FROM subs WHERE user_id=? AND channel_id=?", h.user["id"], ch_id))
    return out


# ---- library ---------------------------------------------------------------
@route("GET", "/api/history")
def api_history(h):
    u = h.require_user()
    rows = q("SELECT v.*, hi.watched_at, hi.position FROM history hi JOIN videos v ON v.id=hi.video_id "
             "WHERE hi.user_id=? ORDER BY hi.watched_at DESC LIMIT 300", u["id"])
    out = []
    for r in rows:
        j = video_json(r)
        j["watched_at"], j["position"] = r["watched_at"], r["position"]
        out.append(j)
    return {"videos": out}


@route("DELETE", "/api/history")
def api_history_clear(h):
    u = h.require_user()
    ex("DELETE FROM history WHERE user_id=?", u["id"])
    return {"ok": True}


@route("DELETE", "/api/history/([A-Za-z0-9_-]+)")
def api_history_del(h, vid):
    u = h.require_user()
    ex("DELETE FROM history WHERE user_id=? AND video_id=?", u["id"], vid)
    return {"ok": True}


@route("GET", "/api/liked")
def api_liked(h):
    u = h.require_user()
    rows = q("SELECT v.* FROM likes l JOIN videos v ON v.id=l.video_id WHERE l.user_id=? AND l.value=1 "
             "ORDER BY l.created DESC", u["id"])
    return {"videos": [video_json(r) for r in rows]}


@route("GET", "/api/watchlater")
def api_wl(h):
    u = h.require_user()
    rows = q("SELECT v.* FROM watch_later w JOIN videos v ON v.id=w.video_id WHERE w.user_id=? "
             "ORDER BY w.created DESC", u["id"])
    return {"videos": [video_json(r) for r in rows]}


@route("POST", "/api/watchlater/([A-Za-z0-9_-]+)")
def api_wl_toggle(h, vid):
    u = h.require_user()
    if q1("SELECT 1 FROM watch_later WHERE user_id=? AND video_id=?", u["id"], vid):
        ex("DELETE FROM watch_later WHERE user_id=? AND video_id=?", u["id"], vid)
        return {"watch_later": False}
    ex("INSERT INTO watch_later VALUES(?,?,?)", u["id"], vid, time.time())
    return {"watch_later": True}


# ---- search ----------------------------------------------------------------
@route("GET", "/api/search")
def api_search(h):
    query = (h.query.get("q") or "").strip()
    if not query:
        return {"videos": [], "channels": []}
    terms = [t for t in re.split(r"\s+", query.lower()) if t]
    rows = q("SELECT * FROM videos WHERE status='ready'")
    scored = []
    for r in rows:
        title = (r["title"] or "").lower()
        chan = (r["channel"] or "").lower()
        rest = f"{r['description'] or ''} {r['tags'] or ''}".lower()
        s = 0
        for t in terms:
            if t in title:
                s += 5
            if t in chan:
                s += 3
            if t in rest:
                s += 1
        if query.lower() in title:
            s += 10
        if s and all(t in f"{title} {chan} {rest}" for t in terms):
            scored.append((s, r["views"] or 0, r))
    scored.sort(key=lambda x: (-x[0], -x[1]))
    channels = {}
    for _, _, r in scored:
        if any(t in (r["channel"] or "").lower() for t in terms) and r["channel_id"] not in channels:
            channels[r["channel_id"]] = {"channel_id": r["channel_id"], "channel": r["channel"]}
    for ch in channels.values():
        ch["video_count"] = q1("SELECT COUNT(*) n FROM videos WHERE channel_id=? AND status='ready'", ch["channel_id"])["n"]
        ch["sub_count"] = q1("SELECT COUNT(*) n FROM subs WHERE channel_id=?", ch["channel_id"])["n"]
    out = [video_json(r) for _, _, r in scored[:100]]
    for v, (_, _, r) in zip(out, scored[:100]):
        v["description"] = (r["description"] or "")[:200]
    return {"videos": out, "channels": list(channels.values())[:3]}


@route("GET", "/api/suggest")
def api_suggest(h):
    query = (h.query.get("q") or "").strip().lower()
    if not query:
        return {"suggestions": []}
    rows = q("SELECT title FROM videos WHERE status='ready' AND title LIKE ? ORDER BY views DESC LIMIT 8", f"%{query}%")
    return {"suggestions": [r["title"] for r in rows]}


@route("GET", "/api/ytsearch")
def api_ytsearch(h):
    query = (h.query.get("q") or "").strip()[:200]
    if not query:
        return {"results": []}
    LIMITS["ytsearch"].check(h.client_ip())
    try:
        results = yt_search(query)
    except Exception:  # noqa: BLE001
        traceback.print_exc()
        raise HTTPError(502, "YouTube search failed")
    ids = [r["yt_id"] for r in results]
    local = {}
    if ids:
        ph = ",".join("?" * len(ids))
        for r in q(f"SELECT id, yt_id, status FROM videos WHERE yt_id IN ({ph})", *ids):
            local[r["yt_id"]] = r
    for r in results:
        lr = local.get(r["yt_id"])
        r["local_id"] = lr["id"] if lr else None
        r["local_status"] = lr["status"] if lr else None
    return {"results": results}


# ---- downloads -------------------------------------------------------------
@route("POST", "/api/download")
def api_download(h):
    u = h.require_user()
    LIMITS["download"].check(h.client_ip())
    b = h.body_json()
    url = b.get("url").strip() if isinstance(b.get("url"), str) else ""
    if not url:
        raise HTTPError(400, "Paste a YouTube link")
    if SPOTIFY_RE.search(url):
        raise HTTPError(400, "That's a Spotify link — use Music → Import from Spotify")
    if not canonical_youtube_url(url):
        raise HTTPError(400, "Only YouTube video links can be downloaded")
    title = b.get("title")[:200] if isinstance(b.get("title"), str) else None
    channel = b.get("channel")[:200] if isinstance(b.get("channel"), str) else None
    duration = b.get("duration") if isinstance(b.get("duration"), (int, float)) else None
    row, existing = enqueue_download(url, u["id"], title=title, channel=channel,
                                     duration=duration, music=bool(b.get("music")))
    out = {"video": video_json(row)}
    if existing:
        out["existing"] = True
    return out


def enqueue_download(url, user_id, title=None, channel=None, duration=None, music=False):
    """Queue a download (or reuse the library copy). Returns (video row, already_existed).
    Only YouTube videos: the URL is reduced to its canonical watch?v=<id> form."""
    url = canonical_youtube_url(url)
    if not url:
        raise HTTPError(400, "Only YouTube video links can be downloaded")
    yt_id = url.rsplit("=", 1)[1]
    existing = q1("SELECT * FROM videos WHERE yt_id=?", yt_id)
    if existing:
        if music:
            update_video(existing["id"], is_music=1)
        if existing["status"] == "error":
            update_video(existing["id"], status="queued", progress=0, stage="Queued", error=None)
            jobs.put(existing["id"])
        return q1("SELECT * FROM videos WHERE id=?", existing["id"]), True
    vid = new_id()
    ex("INSERT INTO videos(id, source, source_url, yt_id, title, channel, status, stage, added_by, added_at, remote_thumb, duration, is_music) "
       "VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?)",
       vid, "youtube", url, yt_id, title or url, channel or "",
       "queued", "Queued", user_id, time.time(),
       f"https://i.ytimg.com/vi/{yt_id}/hqdefault.jpg", duration,
       1 if music else 0)
    jobs.put(vid)
    return q1("SELECT * FROM videos WHERE id=?", vid), False


@route("GET", "/api/downloads")
def api_downloads(h):
    active = q("SELECT * FROM videos WHERE status<>'ready' ORDER BY added_at DESC")
    recent = q("SELECT * FROM videos WHERE status='ready' ORDER BY added_at DESC LIMIT 12")
    total = q1("SELECT COUNT(*) n, COALESCE(SUM(filesize),0) s FROM videos WHERE status='ready'")
    du = shutil.disk_usage(VIDEOS)
    return {"active": [video_json(r) for r in active], "recent": [video_json(r) for r in recent],
            "library_count": total["n"], "library_bytes": total["s"], "disk_free": du.free, "disk_total": du.total}


@route("POST", "/api/download/([A-Za-z0-9_-]+)/retry")
def api_retry(h, vid):
    h.require_user()
    r = q1("SELECT * FROM videos WHERE id=?", vid)
    if not r or r["status"] != "error":
        raise HTTPError(400, "Nothing to retry")
    update_video(vid, status="queued", progress=0, stage="Queued", error=None)
    jobs.put(vid)
    return {"ok": True}


# ---- uploads ---------------------------------------------------------------
def _is_isobmff(b):   # MP4 / M4V / MOV: a box size, then "ftyp" (or a "moov"/"mdat"/"wide" box for old MOVs)
    return len(b) >= 8 and b[4:8] in (b"ftyp", b"moov", b"mdat", b"wide", b"free", b"skip")


UPLOAD_MAGIC = {
    ".mp4": _is_isobmff, ".m4v": _is_isobmff, ".mov": _is_isobmff,
    ".webm": lambda b: b[:4] == b"\x1a\x45\xdf\xa3",   # EBML
    ".mkv": lambda b: b[:4] == b"\x1a\x45\xdf\xa3",
    ".ogv": lambda b: b[:4] == b"OggS",
}


def has_video_stream(path: Path):
    try:
        r = subprocess.run(["ffprobe", "-v", "error", "-select_streams", "v:0", "-show_entries",
                            "stream=codec_type", "-of", "json", str(path)],
                           capture_output=True, text=True, timeout=60)
        return any(s.get("codec_type") == "video" for s in json.loads(r.stdout or "{}").get("streams", []))
    except Exception:  # noqa: BLE001
        return False

@route("PUT", "/api/upload")
def api_upload(h):
    u = h.require_user()
    h.close_connection = True   # never reuse: an early error would leave body bytes unread
    LIMITS["upload"].check(h.client_ip())
    n = int(h.headers.get("Content-Length") or 0)
    if n <= 0:
        raise HTTPError(400, "Empty upload")
    if n > MAX_UPLOAD_BYTES:
        raise HTTPError(413, f"Uploads are limited to {fmt_bytes(MAX_UPLOAD_BYTES)}")
    name = h.query.get("filename") or "video.mp4"
    ext = Path(name).suffix.lower()
    if ext not in UPLOAD_MAGIC:
        raise HTTPError(400, "Upload an .mp4, .webm, .mov, .m4v or .mkv file")
    if shutil.disk_usage(VIDEOS).free < n + 200 * 1024 * 1024:
        raise HTTPError(507, "Not enough disk space on the server")
    h._body_consumed = True     # streamed below
    head = h.rfile.read(min(64, n))
    if not UPLOAD_MAGIC[ext](head):
        raise HTTPError(415, "That file isn't a video in the format its name says")
    vid = new_id()               # random name; the client's filename is never used on disk
    dest = VIDEOS / f"{vid}{ext}"
    remaining = n - len(head)
    try:
        with open(dest, "wb") as f:
            f.write(head)
            while remaining > 0:
                chunk = h.rfile.read(min(1024 * 1024, remaining))
                if not chunk:
                    break
                f.write(chunk)
                remaining -= len(chunk)
    except OSError:
        remaining = -1
    if remaining:
        dest.unlink(missing_ok=True)
        raise HTTPError(400, "Upload was interrupted")
    if not has_video_stream(dest):
        dest.unlink(missing_ok=True)
        raise HTTPError(415, "That file doesn't contain a playable video")
    title = (h.query.get("title") or Path(name).stem)[:200]
    ex("INSERT INTO videos(id, source, title, description, channel, channel_id, status, stage, added_by, added_at, file, filesize) "
       "VALUES(?,?,?,?,?,?,?,?,?,?,?,?)",
       vid, "upload", title, (h.query.get("description") or "")[:5000], u["display_name"],
       f"user:{u['username'].lower()}", "processing", "Generating thumbnail", u["id"], time.time(), dest.name, n)

    def finish():
        final = dest
        # MKV / MOV can be awkward in browsers: remux to mp4 (no re-encode) when possible
        if ext in (".mkv", ".mov"):
            out = VIDEOS / f"{vid}.mp4"
            r = subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-i", str(dest), "-c", "copy",
                                "-movflags", "+faststart", str(out)], timeout=3600)
            if r.returncode == 0 and out.exists():
                dest.unlink(missing_ok=True)
                final = out
            else:
                out.unlink(missing_ok=True)
        thumb = THUMBS / f"{vid}.jpg"
        ffmpeg_thumb(final, thumb)
        w, hh = probe_dims(final)
        update_video(vid, status="ready", stage=None, file=final.name, duration=probe_duration(final),
                     thumb=thumb.name if thumb.exists() else None, width=w, height=hh,
                     filesize=final.stat().st_size)
    threading.Thread(target=finish, daemon=True).start()
    return {"video": video_json(q1("SELECT * FROM videos WHERE id=?", vid))}


# ---- music -----------------------------------------------------------------
# ---- lyrics ------------------------------------------------------------------
# 1. LRCLIB (lrclib.net), an open lyrics database with time-synced lyrics. Only the
#    song title, artist and length are sent.
# 2. Otherwise the YouTube video's captions (uploaded ones first, then auto-generated).
# Both are fixed hosts reached with server-built URLs (no user-supplied URLs).
LRCLIB = "https://lrclib.net/api/search"
LYRICS_UA = "Hometube/1.0 (self-hosted music player)"
LYRICS_RETRY = 7 * 86400          # look again for songs that had no lyrics after a week
LRC_LINE = re.compile(r"\[(\d{1,3}):(\d{1,2}(?:[.:]\d{1,3})?)\]")
CAPTION_NOISE = re.compile(r"\[[^\]]*\]|\([^)]*(?:music|applause|instrumental)[^)]*\)|[♪♫♬]+|>>", re.I)
_lyrics_locks: dict = {}
_lyrics_guard = threading.Lock()


def parse_lrc(text):
    out = []
    for line in (text or "").splitlines():
        stamps = LRC_LINE.findall(line)
        if not stamps:
            continue
        words = LRC_LINE.sub("", line).strip()
        for m, sec in stamps:
            out.append([round(int(m) * 60 + float(sec.replace(":", ".")), 2), words])
    out.sort(key=lambda x: x[0])
    return out


def lrclib_lookup(title, artist, duration):
    def search(params):
        url = LRCLIB + "?" + urllib.parse.urlencode(params)
        req = urllib.request.Request(url, headers={"User-Agent": LYRICS_UA, "Accept": "application/json"})
        with urllib.request.urlopen(req, timeout=12) as r:
            data = json.loads(r.read(2_000_000).decode("utf-8", "replace"))
        return data if isinstance(data, list) else []

    results = search({"track_name": title, "artist_name": artist}) if artist else []
    if not results:
        results = search({"q": f"{artist} {title}".strip()})
    best, best_score = None, None
    for c in results[:20]:
        if not isinstance(c, dict) or not (c.get("syncedLyrics") or c.get("plainLyrics") or c.get("instrumental")):
            continue
        diff = abs((c.get("duration") or 0) - duration) if duration and c.get("duration") else 0
        if duration and c.get("duration") and diff > 12:
            continue                     # a different recording / edit
        score = diff - (5 if c.get("syncedLyrics") else 0)
        if best_score is None or score < best_score:
            best, best_score = c, score
    if not best:
        return None
    if best.get("instrumental") and not (best.get("syncedLyrics") or best.get("plainLyrics")):
        return {"found": True, "source": "lrclib", "instrumental": True, "synced": None, "plain": None}
    synced = parse_lrc(best.get("syncedLyrics"))
    return {"found": True, "source": "lrclib", "instrumental": False,
            "synced": synced or None, "plain": None if synced else (best.get("plainLyrics") or "").strip()}


def caption_lookup(yt_id):
    if yt_dlp is None or not yt_id:
        return None
    opts = {"quiet": True, "no_warnings": True, "skip_download": True, "noplaylist": True,
            "allowed_extractors": ["youtube"]}
    with yt_dlp.YoutubeDL(opts) as ydl:
        info = ydl.extract_info(f"https://www.youtube.com/watch?v={yt_id}", download=False)
        manual = {k: v for k, v in (info.get("subtitles") or {}).items() if k != "live_chat"}
        auto = info.get("automatic_captions") or {}
        lang = info.get("language") or ""
        pick, source = None, None
        for k in ([lang] if lang else []) + ["en", "en-US", "en-GB"] + sorted(manual):
            if k in manual:
                pick, source = manual[k], "youtube"
                break
        if not pick:
            orig = [k for k in auto if k.endswith("-orig")]
            for k in orig + ([lang] if lang else []) + ["en"]:
                if k in auto:
                    pick, source = auto[k], "youtube-auto"
                    break
        fmt = next((f for f in pick or [] if f.get("ext") == "json3" and f.get("url")), None)
        if not fmt:
            return None
        host = (urllib.parse.urlsplit(fmt["url"]).hostname or "").lower()
        if not (host == "youtube.com" or host.endswith(".youtube.com")):
            return None
        raw = json.loads(ydl.urlopen(fmt["url"]).read(5_000_000).decode("utf-8", "replace"))
    lines = []
    for ev in raw.get("events") or []:
        text = "".join(sg.get("utf8", "") for sg in ev.get("segs") or [])
        text = re.sub(r"\s+", " ", CAPTION_NOISE.sub(" ", text)).strip(" -")
        if text and "tStartMs" in ev:
            lines.append([round(ev["tStartMs"] / 1000, 2), text])
    if len(lines) < 4:                   # just "[Music]" etc.: no real lyrics
        return None
    return {"found": True, "source": source, "instrumental": False, "synced": lines, "plain": None}


@route("GET", "/api/lyrics/([A-Za-z0-9_-]+)")
def api_lyrics(h, vid):
    h.require_user()
    r = q1("SELECT id, yt_id, title, channel, duration FROM videos WHERE id=?", vid)
    if not r:
        raise HTTPError(404, "Song not found")
    with _lyrics_guard:
        lock = _lyrics_locks.setdefault(vid, threading.Lock())
    with lock:
        hit = q1("SELECT data, fetched FROM lyrics WHERE video_id=?", vid)
        if hit:
            data = json.loads(hit["data"])
            if data.get("found") or time.time() - hit["fetched"] < LYRICS_RETRY:
                return data
        LIMITS["lyrics"].check(h.client_ip())
        title = (h.query.get("title") or r["title"] or "").strip()[:200]
        artist = (h.query.get("artist") or r["channel"] or "").strip()[:200]
        data, failed = None, False
        try:
            data = lrclib_lookup(title, artist, r["duration"] or 0)
        except Exception:  # noqa: BLE001 — network trouble: try captions, don't cache a miss
            traceback.print_exc()
            failed = True
        if not data:
            try:
                data = caption_lookup(r["yt_id"])
            except Exception:  # noqa: BLE001
                traceback.print_exc()
                failed = True
        if not data:
            data = {"found": False}
            if failed:
                return data
        ex("INSERT OR REPLACE INTO lyrics(video_id, data, fetched) VALUES(?,?,?)", vid, json.dumps(data), time.time())
        return data


def track_json(r):
    j = video_json(r)
    j["audio"] = f"/media/audio/{r['id']}.m4a"
    return j


@route("GET", "/api/music")
def api_music(h):
    scope = h.query.get("scope", "music")
    where = "status='ready'" + (" AND is_music=1" if scope != "all" else "")
    rows = q(f"SELECT * FROM videos WHERE {where} ORDER BY added_at DESC")
    return {"tracks": [track_json(r) for r in rows]}


@route("POST", "/api/music/([A-Za-z0-9_-]+)")
def api_music_flag(h, vid):
    h.require_user()
    if not q1("SELECT 1 FROM videos WHERE id=?", vid):
        raise HTTPError(404, "Song not found")
    on = bool(h.body_json().get("music", True))
    update_video(vid, is_music=1 if on else 0)
    return {"is_music": on}


def own_playlist(h, pid):
    u = h.require_user()
    p = q1("SELECT * FROM playlists WHERE id=?", int(pid))
    if not p:
        raise HTTPError(404, "Playlist not found")
    if p["user_id"] != u["id"]:
        raise HTTPError(403, "That isn't your playlist")
    return p


def playlist_summary(p):
    stats = q1("SELECT COUNT(*) n, COALESCE(SUM(v.duration),0) d FROM playlist_items i JOIN videos v ON v.id=i.video_id "
               "WHERE i.playlist_id=? AND v.status='ready'", p["id"])
    covers = q("SELECT v.* FROM playlist_items i JOIN videos v ON v.id=i.video_id "
               "WHERE i.playlist_id=? AND v.status='ready' ORDER BY i.pos LIMIT 4", p["id"])
    return {"id": p["id"], "name": p["name"], "description": p["description"] or "",
            "created": p["created"], "updated": p["updated"], "count": stats["n"], "duration": stats["d"],
            "covers": [video_json(c)["thumb"] for c in covers]}


@route("GET", "/api/playlists")
def api_playlists(h):
    u = h.require_user()
    rows = q("SELECT * FROM playlists WHERE user_id=? ORDER BY updated DESC", u["id"])
    return {"playlists": [playlist_summary(p) for p in rows]}


@route("POST", "/api/playlists")
def api_playlist_create(h):
    u = h.require_user()
    b = h.body_json()
    name = (b.get("name") or "").strip()[:100] or "New Playlist"
    now = time.time()
    pid = ex("INSERT INTO playlists(user_id, name, description, created, updated) VALUES(?,?,?,?,?)",
             u["id"], name, (b.get("description") or "")[:1000], now, now)
    for i, vid in enumerate(b.get("items") or []):
        ex("INSERT OR IGNORE INTO playlist_items(playlist_id, video_id, pos, added) VALUES(?,?,?,?)", pid, str(vid), float(i), now)
    return {"playlist": playlist_summary(q1("SELECT * FROM playlists WHERE id=?", pid))}


@route("GET", "/api/playlist/([0-9]+)")
def api_playlist(h, pid):
    p = own_playlist(h, pid)
    rows = q("SELECT v.*, i.song pl_song, i.artist pl_artist FROM playlist_items i JOIN videos v ON v.id=i.video_id "
             "WHERE i.playlist_id=? AND v.status='ready' ORDER BY i.pos", p["id"])
    out = playlist_summary(p)
    out["tracks"] = []
    for r in rows:
        j = track_json(r)
        if r["pl_song"]:
            j["song"], j["artist"] = r["pl_song"], r["pl_artist"] or ""
        out["tracks"].append(j)
    pend = q("SELECT v.status, v.progress FROM playlist_items i JOIN videos v ON v.id=i.video_id "
             "WHERE i.playlist_id=? AND v.status<>'ready'", p["id"])
    out["pending"] = sum(1 for r in pend if r["status"] != "error")
    out["failed"] = sum(1 for r in pend if r["status"] == "error")
    job = next((j for j in imports.values() if j["playlist_id"] == p["id"]), None)
    out["import"] = import_public(job) if job else None
    return out


@route("PATCH", "/api/playlist/([0-9]+)")
def api_playlist_edit(h, pid):
    p = own_playlist(h, pid)
    b = h.body_json()
    name = (b.get("name") or p["name"]).strip()[:100] or p["name"]
    desc = (b.get("description") if b.get("description") is not None else p["description"] or "")[:1000]
    now = time.time()
    ex("UPDATE playlists SET name=?, description=?, updated=? WHERE id=?", name, desc, now, p["id"])
    if isinstance(b.get("order"), list):  # full reorder
        for i, vid in enumerate(b["order"]):
            ex("UPDATE playlist_items SET pos=? WHERE playlist_id=? AND video_id=?", float(i), p["id"], str(vid))
    return {"playlist": playlist_summary(q1("SELECT * FROM playlists WHERE id=?", p["id"]))}


@route("DELETE", "/api/playlist/([0-9]+)")
def api_playlist_delete(h, pid):
    p = own_playlist(h, pid)
    for j in imports.values():
        if j["playlist_id"] == p["id"]:
            j["cancel"] = True
    ex("DELETE FROM playlist_items WHERE playlist_id=?", p["id"])
    ex("DELETE FROM playlists WHERE id=?", p["id"])
    return {"ok": True}


@route("POST", "/api/playlist/([0-9]+)/items")
def api_playlist_add(h, pid):
    p = own_playlist(h, pid)
    b = h.body_json()
    ids = b.get("video_ids") or ([b["video_id"]] if b.get("video_id") else [])
    if not ids:
        raise HTTPError(400, "Nothing to add")
    top = q1("SELECT COALESCE(MAX(pos), -1) m FROM playlist_items WHERE playlist_id=?", p["id"])["m"]
    added, now = 0, time.time()
    for vid in ids:
        if not q1("SELECT 1 FROM videos WHERE id=?", str(vid)):
            continue
        if q1("SELECT 1 FROM playlist_items WHERE playlist_id=? AND video_id=?", p["id"], str(vid)):
            continue
        top += 1
        ex("INSERT INTO playlist_items(playlist_id, video_id, pos, added) VALUES(?,?,?,?)", p["id"], str(vid), float(top), now)
        added += 1
    ex("UPDATE playlists SET updated=? WHERE id=?", now, p["id"])
    return {"added": added, "playlist": playlist_summary(q1("SELECT * FROM playlists WHERE id=?", p["id"]))}


@route("DELETE", "/api/playlist/([0-9]+)/items/([A-Za-z0-9_-]+)")
def api_playlist_remove(h, pid, vid):
    p = own_playlist(h, pid)
    ex("DELETE FROM playlist_items WHERE playlist_id=? AND video_id=?", p["id"], vid)
    ex("UPDATE playlists SET updated=? WHERE id=?", time.time(), p["id"])
    return {"ok": True}


@route("POST", "/api/import/spotify")
def api_import_spotify(h):
    u = h.require_user()
    LIMITS["import"].check(h.client_ip())
    url = h.body_json().get("url")
    url = url.strip() if isinstance(url, str) else ""
    m = SPOTIFY_RE.search(url)
    if not m:
        raise HTTPError(400, "Paste a Spotify playlist or album link (open.spotify.com/playlist/…)")
    try:
        sp = spotify_fetch(m.group(1), m.group(2))
    except HTTPError:
        raise
    except RuntimeError as e:   # our own, user-facing messages
        raise HTTPError(502, str(e))
    except Exception:  # noqa: BLE001
        traceback.print_exc()
        raise HTTPError(502, "Couldn't load that from Spotify")
    if not sp["tracks"]:
        raise HTTPError(400, "That Spotify playlist looks empty (or private)")
    now = time.time()
    desc = f"Imported from Spotify{(' · ' + sp['owner']) if sp['owner'] else ''}"
    pid = ex("INSERT INTO playlists(user_id, name, description, created, updated) VALUES(?,?,?,?,?)",
             u["id"], sp["name"][:100], desc, now, now)
    jid = secrets.token_hex(6)
    with _import_lock:
        imports[jid] = {"id": jid, "playlist_id": pid, "user_id": u["id"], "name": sp["name"], "status": "running",
                        "total": len(sp["tracks"]), "done": 0, "matched": 0, "missing": [], "current": "",
                        "tracks": sp["tracks"]}
    threading.Thread(target=run_import, args=(jid,), daemon=True).start()
    return {"job": import_public(imports[jid]), "playlist": playlist_summary(q1("SELECT * FROM playlists WHERE id=?", pid))}


@route("GET", "/api/info")
def api_info(h):
    return {"name": "Hometube", "yt_dlp": bool(yt_dlp)}


# --------------------------------------------------------------------------- #
# Command line: account management (the only way to create or change the account)
# --------------------------------------------------------------------------- #
def account_problem():
    users = q("SELECT username, pw_hash FROM users")
    if not users:
        return "No account exists yet."
    if len(users) > 1:
        return f"Single-account mode, but {len(users)} accounts exist ({', '.join(u['username'] for u in users)})."
    if not (users[0]["pw_hash"] or "").startswith("$argon2id$"):
        return f"The password for '{users[0]['username']}' uses the old hash format and must be reset."
    return None


def cli_set_password(argv):
    import getpass
    if len(argv) < 1 or not re.fullmatch(r"[A-Za-z0-9_.]{3,24}", argv[0]):
        sys.exit("usage: server.py set-password <username> [--yes]\n"
                 "  username: 3-24 letters, numbers, dots or underscores")
    username, assume_yes = argv[0], "--yes" in argv[1:]
    init_db()
    me = q1("SELECT * FROM users WHERE username=?", username)
    others = q("SELECT id, username FROM users WHERE username<>?", username)
    if others:
        print("Single-account mode: these accounts will be DELETED, with their sessions, comments,")
        print(f"likes, history, subscriptions and playlists: {', '.join(o['username'] for o in others)}")
        print(f"Videos they added stay in the library and are given to '{username}'.")
        if not assume_yes and input("Type DELETE to continue: ").strip() != "DELETE":
            sys.exit("Nothing changed.")
    pw = getpass.getpass(f"New password for {username} (min {MIN_PASSWORD_LEN} chars): ")
    problem = password_problem(pw)
    if problem:
        sys.exit(problem)
    if getpass.getpass("Repeat it: ") != pw:
        sys.exit("The passwords don't match. Nothing changed.")
    pw_hash = hash_pw(pw)
    with db() as c:
        if me:
            uid = me["id"]
            c.execute("UPDATE users SET pw_hash=?, salt='' WHERE id=?", (pw_hash, uid))
        else:
            uid = c.execute("INSERT INTO users(username, display_name, pw_hash, salt, created) VALUES(?,?,?,?,?)",
                            (username, username, pw_hash, "", time.time())).lastrowid
        for o in others:
            for t in ("likes", "comments", "subs", "history", "watch_later", "auth_sessions"):
                c.execute(f"DELETE FROM {t} WHERE user_id=?", (o["id"],))
            c.execute("DELETE FROM playlist_items WHERE playlist_id IN (SELECT id FROM playlists WHERE user_id=?)", (o["id"],))
            c.execute("DELETE FROM playlists WHERE user_id=?", (o["id"],))
            c.execute("DELETE FROM users WHERE id=?", (o["id"],))
        c.execute("UPDATE videos SET added_by=?", (uid,))      # the one account owns the whole library
        c.execute("DELETE FROM auth_sessions")                  # sign out everywhere
    print(f"Done. '{username}' is the only account; all devices have been signed out.")


def cli_logout_all():
    init_db()
    ex("DELETE FROM auth_sessions")
    print("All sessions revoked.")


def cli_status():
    init_db()
    problem = account_problem()
    u = q1("SELECT username FROM users LIMIT 1")
    print(f"Account: {u['username'] if u else '-'}")
    print(f"Problem: {problem}" if problem else "Account OK (Argon2id).")
    print(f"Active sessions: {q1('SELECT COUNT(*) n FROM auth_sessions')['n']}")


def main():
    args = sys.argv[1:]
    if args and args[0] == "set-password":
        return cli_set_password(args[1:])
    if args and args[0] == "logout-all":
        return cli_logout_all()
    if args and args[0] == "status":
        return cli_status()
    if args:
        sys.exit("usage: server.py [set-password <username> | logout-all | status]")

    if hasattr(os, "geteuid") and os.geteuid() == 0:
        sys.exit("Refusing to run as root: it downloads and parses untrusted media. "
                 "Run it as a normal user (see hometube.service).")
    init_db()
    problem = account_problem()
    if problem:
        sys.exit(f"{problem}\nFix it with:  python3 {Path(__file__).name} set-password <username>")
    prune_sessions()
    for _ in range(max(1, WORKERS)):
        threading.Thread(target=worker_loop, daemon=True).start()
    resume_jobs()
    srv = ThreadingHTTPServer((HOST, PORT), Handler)
    srv.daemon_threads = True
    print("\n  Hometube is running (sign-in required).\n")
    print(f"  Listening on:  http://{HOST}:{PORT}")
    if LAN_HTTP:
        print("  LAN mode (plain HTTP): anyone on this network can reach the sign-in page,\n"
              "  and traffic is not encrypted. Use it only on a network you trust.")
        if HOST in ("127.0.0.1", "localhost", "::1"):
            print("  Note: HOST is loopback, so other devices can't connect. Set HOST=0.0.0.0.")
    elif HOST in ("127.0.0.1", "localhost", "::1"):
        print("  Local only. Remote access: `sudo tailscale serve --bg " f"{PORT}` (see README)")
    else:
        print("  Warning: listening beyond this machine over plain HTTP without LAN_HTTP=1;\n"
              "  browsers will not keep the sign-in cookie. See README.")
    print(f"\n  Videos are saved to: {VIDEOS}\n  Press Ctrl+C to stop.\n", flush=True)
    try:
        srv.serve_forever()
    except KeyboardInterrupt:
        print("\nStopping…")
        srv.shutdown()


if __name__ == "__main__":
    main()
