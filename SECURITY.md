# Hometube security model

Hometube is private: **one account, password-protected, with no sign-up and no
guest mode**. By default the server listens on `127.0.0.1` only, and your own
devices reach it from anywhere through **Tailscale**, an encrypted private
network (WireGuard). Nothing is opened to the internet and no router ports are
forwarded.

```
phone (Tailscale app) ──WireGuard──▶ server: tailscale serve (HTTPS) ──▶ 127.0.0.1:8080 Hometube
                                                                           └─ sign-in required
```

That gives two independent locks: a device must be signed in to *your*
Tailscale account to reach the server at all, and then needs the Hometube
password.

Installation and both ways of running it (Tailscale, or plain HTTP on your
home network) are in the [README](README.md).

> **Never** run `tailscale funnel` for Hometube. It publishes the site to the
> whole internet. `tailscale serve` keeps it inside your tailnet. If you share
> your tailnet with other people, add a Tailscale ACL that lets only your own
> devices reach this machine.

### Home-network mode (`LAN_HTTP=1`)

This mode exists for convenience on a network you trust. It is weaker than the
Tailscale setup, and you should know how:

- Traffic is **plain HTTP**. Anyone who can watch your Wi-Fi traffic could see
  your password when you sign in, and your session cookie after that.
- Browsers drop `Secure` cookies on HTTP, so the session cookie loses its
  `Secure` flag and `__Host-` prefix. It stays HttpOnly and SameSite=Strict.
- Every device on the network can reach the sign-in page. Sign-in throttling
  and the Argon2id hash still apply.

Use Tailscale if you can. It works at home too, and it is encrypted.

---

## Day-to-day

| Task | Command |
|---|---|
| Change password | Settings → Password (signs out every other device), or `python3 server.py set-password <username>` |
| Lost a device | Settings → *Sign out everywhere*, or `python3 server.py logout-all` |
| Check account / sessions | `python3 server.py status` |
| Locked out by too many attempts | Wait it out (max 1 h), or restart the server |
| Turn off remote access | `sudo tailscale serve reset` |

---

## What is enforced, and where (`server.py`)

**Access control**
- *Default deny.* `_dispatch()` requires a valid session for every `/api/`
  route and every `/media/` file before any handler runs. The only public
  calls are `POST /api/login`, `POST /api/logout` and `GET /api/me`
  (`PUBLIC_API`). The HTML/JS/CSS shell is public so the sign-in form can
  load; it contains no data.
- *No bypass.* There is no sign-up. There are no bearer tokens, query-string
  tokens, guest mode, debug or seed routes, or admin backdoor. The cookie is
  the only credential, and only the CLI on the server can create or reset the
  account.
- *Ownership.* Per-user data (likes, history, playlists, comments) is queried
  with `user_id = <session user>`. Editing or deleting a video or comment
  checks the owner.
- *Mass assignment.* Request fields are picked and type-checked one by one,
  and `update_video()` only accepts known column names.

**Authentication and sessions**
- Passwords are hashed with **Argon2id** (argon2-cffi, RFC 9106 parameters)
  and must be at least 12 characters. A wrong username costs the same as a
  wrong password, so timing doesn't reveal usernames.
- Session tokens are 256-bit (`secrets.token_urlsafe(32)`) and the database
  stores only their SHA-256.
- The cookie is `__Host-ht_session` with `HttpOnly; Secure; SameSite=Strict`
  (in home-network mode: `ht_session` with `HttpOnly; SameSite=Strict`).
  Sessions expire after 30 days, or 7 days idle. Logout deletes the session on
  the server, and a password change revokes all other sessions.
- Brute force: per client, 5 free attempts, then a lock-out that doubles each
  time (30 s up to 1 h). For all clients together: at most 20 failures per
  15 minutes. Failed attempts are logged with the client IP.
- CSRF: `SameSite=Strict`, plus every non-GET request must have
  `Sec-Fetch-Site: same-origin` or an allowed `Origin`.

**Secrets:** none in source. The only secret is the password hash, in
`data/hometube.db`. The service runs with `UMask=0077`, so files it creates
are readable by its own user only. Keep `data/` out of backups you share and
out of git (`.gitignore` already excludes it).

**Injection and code execution**
- SQL: every value is a `?` parameter.
- Subprocesses (ffmpeg, ffprobe) use argument lists with no shell, and file
  names are server-generated random ids.
- XSS: the front-end escapes all data (`esc()`). The CSP is
  `script-src 'self'`, with no inline scripts or handlers and no `eval`, so
  even a missed escape can't run code. Tested with a stored
  `<img onerror=…>` comment: it renders as text.
- SSRF: downloads accept **only YouTube video links**, reduced to
  `https://www.youtube.com/watch?v=<id>`. yt-dlp is limited to its YouTube
  extractor (`allowed_extractors`), so its generic "fetch any URL" extractor
  can never run. Spotify import fetches only `open.spotify.com/embed/…` with
  a validated id.
- Lyrics: the server (never the browser) queries only the fixed host
  `lrclib.net` with the song title and artist as query parameters. If that
  finds nothing, it asks yt-dlp (YouTube extractor only) for the video's
  captions and fetches them only from a `youtube.com` address. Results are
  cached in the `lyrics` table and shown as plain text. Lookups need a
  session and are rate-limited.

**Data handling:** clients get generic error messages. Stack traces go to the
journal only, never to the browser. Server and Python versions are not
advertised.

**API and infrastructure**
- No CORS headers, so only same-origin use is possible. A `Host` allowlist
  blocks DNS rebinding.
- Security headers: CSP, `X-Frame-Options: DENY`, `nosniff`,
  `Referrer-Policy: no-referrer`, COOP/CORP, `Permissions-Policy`, HSTS.
- Rate limits on YouTube search, downloads, uploads, Spotify imports and
  lyrics lookups.
  JSON bodies are capped at 1 MB, URLs at 8 KB, and stalled connections time
  out after 60 s.
- Uploads: extension allowlist, magic-byte check, ffprobe must find a video
  stream, 8 GB cap, and a disk-space check. Files get random names and are
  served privately (`Cache-Control: private`), only to the signed-in user.
- Process: runs as an ordinary user, never root (the server refuses to
  start as root), inside a systemd sandbox (`ProtectSystem=strict`,
  `NoNewPrivileges`, no capabilities, home hidden). Binds `127.0.0.1` unless
  you choose home-network mode.

**Dependencies:** Python standard library, `yt-dlp` and `argon2-cffi`, plus
`ffmpeg`. No JavaScript libraries or CDNs: the front end and its font are
served from the server itself. Keep yt-dlp current; YouTube changes often.

### Known limits
- Anyone signed in to your Tailscale account can reach the sign-in page.
  Keep that account protected with 2FA.
- If `tailscale serve` doesn't pass the client address, all remote clients
  share one throttle bucket. That is stricter, not weaker.

## Reporting a security problem

Please don't open a public issue for a vulnerability. Use GitHub's
**Report a vulnerability** button on this repository's *Security* tab, so it
can be fixed before details are public.
