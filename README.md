# Hometube

A private, self-hosted video and music server for one person. Download videos
from YouTube, upload your own, and watch or listen from any of your devices:
your laptop, phone and tablet, at home or away.

- **One account, password-protected.** No sign-up, no guest mode, no bypass.
  Every page, API call and media file needs sign-in.
- **Private by default.** The server listens on `127.0.0.1` only. You reach it
  from your other devices through [Tailscale](https://tailscale.com) (encrypted,
  nothing exposed to the internet), or, if you prefer, over plain HTTP on your
  home network.
- **No build step and few dependencies.** It's one Python file using the standard
  library, plus `yt-dlp`, `argon2-cffi` and `ffmpeg`. The front end is plain
  JavaScript with no frameworks, CDNs or trackers.

See [SECURITY.md](SECURITY.md) for the full security model.

## Features

**Video**
- Search your library and YouTube together. One-click **Download** on any
  YouTube result, or paste a YouTube link (only YouTube links are accepted).
- Uploads from any device, channels, subscriptions, likes, comments, watch
  history with resume, watch later, related videos and autoplay.
- Custom player with keyboard shortcuts (k/space, j/l, ←/→, f, m, t, 0–9,
  Shift+N, < >), theater mode, dark and light themes, mobile layout.

**Music** (sidebar → You → Music)
- A full music player for your downloads: songs, artists, recently added,
  *Find Music* (search YouTube and tap **Get**), playlists with drag-to-reorder,
  and a queue with shuffle and repeat.
- A full-screen Now Playing view whose background takes its colours from the
  artwork. Changing song animates a record being swapped out of its sleeve.
- **Lyrics** button: synced lyrics from [LRCLIB](https://lrclib.net) that
  follow the song (tap a line to jump to it). When LRCLIB has nothing, it uses
  the video's YouTube captions instead.
- **Hold the record**: tap the artwork and the record comes out as a 3D object
  (WebGL). Drag to turn it, pinch to zoom, double-tap to flip it. It spins at
  33⅓ rpm while the song plays.
- Made for iPhone and iPad: turn the device on its side and the record moves
  left with the controls on the right. *Add to Home Screen* gives a
  full-screen app.
- Music keeps playing while you browse and pauses when a video starts.

## Requirements

- Linux with systemd for the service setup below (tested on Arch Linux). Any
  OS can run it in the foreground with `./start.sh`.
- Python 3.10 or newer
- [`yt-dlp`](https://github.com/yt-dlp/yt-dlp): keep it up to date. YouTube
  changes often, and old versions stop working. yt-dlp also recommends a
  JavaScript runtime such as [`deno`](https://deno.com) for YouTube.
- [`argon2-cffi`](https://pypi.org/project/argon2-cffi/) (password hashing)
- `ffmpeg` (includes `ffprobe`)

```bash
# Arch Linux
sudo pacman -S --needed python python-argon2-cffi yt-dlp ffmpeg deno

# Debian / Ubuntu (the distro's yt-dlp is often too old, so use pipx for it)
sudo apt install python3 python3-argon2 ffmpeg pipx
pipx install yt-dlp        # update later with: pipx upgrade yt-dlp
```

If you install `yt-dlp` or `argon2-cffi` with pip or pipx instead of system
packages, make sure the `python3` that runs `server.py` can import them.

## Install

The systemd sandbox hides `/home`, so put Hometube **outside your home
folder**. These steps use `/srv/hometube`.

```bash
sudo mkdir -p /srv/hometube && sudo chown "$USER:" /srv/hometube
git clone https://github.com/<you>/hometube.git /srv/hometube
cd /srv/hometube

# Create the one account (at least 12 characters). Run it again any time to reset the password.
python3 server.py set-password <username>
```

The server will not start until the account exists. Videos, thumbnails, audio
and the database are created next to `server.py`, in `videos/`, `thumbs/`,
`audio/` and `data/`. Those folders are git-ignored.

### Try it on this machine first

```bash
./start.sh
```

Open <http://localhost:8080> in Chrome or Firefox on the same machine and
sign in. Press Ctrl+C to stop. Then pick how your other devices will reach it:

| | Option A: Tailscale (recommended) | Option B: home network only |
|---|---|---|
| Works away from home | ✅ | ❌ |
| Encrypted (HTTPS) | ✅ | ❌ plain HTTP |
| Devices need an app | Tailscale app | nothing |
| Reachable by | only devices signed in to your Tailscale account | every device on your Wi-Fi |

## Option A: Tailscale (recommended)

Hometube stays on `127.0.0.1`. `tailscale serve` puts HTTPS in front of it,
reachable only by your own devices, at home or on mobile data.

**1. Run Hometube as a service.** The unit file runs it as your user (never
root), sandboxed and restarted on failure. This command fills in your user name
and folder:

```bash
cd /srv/hometube
sed -e "s|YOUR_USER|$USER|g" -e "s|/srv/hometube|$PWD|g" hometube.service \
  | sudo tee /etc/systemd/system/hometube.service >/dev/null
sudo systemctl daemon-reload
sudo systemctl enable --now hometube
systemctl status hometube            # logs: journalctl -u hometube -f
```

**2. Install Tailscale and share the server inside your tailnet.**

```bash
# Arch: sudo pacman -S tailscale   Others: https://tailscale.com/download
sudo systemctl enable --now tailscaled
sudo tailscale up                    # sign in with the link it prints
sudo tailscale serve --bg 8080       # first time: open the link it prints to enable HTTPS, then run it again
tailscale serve status               # shows your address: https://<machine>.<tailnet>.ts.net
```

**3. On your phone, tablet or laptop,** install the Tailscale app, sign in with
the same account, and open `https://<machine>.<tailnet>.ts.net`.

> ⚠️ Use `tailscale serve`, **never `tailscale funnel`**. Funnel publishes
> the site to the whole internet.

To turn remote access off: `sudo tailscale serve reset`.

## Option B: home network only (plain HTTP)

Every device on your Wi-Fi can reach the sign-in page, and nothing needs
installing on them. The trade-off is that the connection is **not encrypted**:
someone able to watch your network traffic could read your password. Use this
only on a network you trust. Details are in [SECURITY.md](SECURITY.md#home-network-mode-lan_http1).

**1. Find this machine's local IP address**, for example `192.168.1.50`:

```bash
ip -4 addr show | grep inet          # or: hostname -I
```

It's best to give the machine a fixed IP (a "DHCP reservation") in your
router's settings, so the address doesn't change.

**2. Try it:**

```bash
cd /srv/hometube
LAN_HTTP=1 HOST=0.0.0.0 ALLOWED_HOSTS=localhost,127.0.0.1,192.168.1.50 ./start.sh
```

`LAN_HTTP=1` switches to a cookie that works over plain HTTP. `HOST=0.0.0.0`
listens on the network. `ALLOWED_HOSTS` lists the addresses you will type in
the browser; anything else is refused. You can add a host name too, such as
`myserver.local`.

**3. Open the firewall port** (only if you run a firewall), for your local
network only:

```bash
sudo ufw allow from 192.168.0.0/16 to any port 8080 proto tcp   # ufw
# firewalld: sudo firewall-cmd --permanent --add-rich-rule='rule family=ipv4 source address=192.168.0.0/16 port port=8080 protocol=tcp accept' && sudo firewall-cmd --reload
```

**4. Run it as a service.** Install the unit as in Option A step 1, then add
the home-network settings to it:

```bash
sudo systemctl edit hometube
```

Paste this into the editor, with your own IP, then save:

```ini
[Service]
Environment=LAN_HTTP=1 HOST=0.0.0.0
Environment=ALLOWED_HOSTS=localhost,127.0.0.1,192.168.1.50
```

```bash
sudo systemctl restart hometube
```

**5. On any device on your Wi-Fi,** open `http://192.168.1.50:8080`.

Don't forward port 8080 on your router. That would put a plain-HTTP sign-in
page on the internet. For access away from home, use Option A.

## Using it on iPhone and iPad

Open your Hometube address in Safari, tap **Share**, then **Add to Home Screen**.
Opened from the icon, Hometube runs full screen without Safari's bars, and the
player draws behind the status bar. Home Screen apps keep their own sign-in, so
sign in once more there.

## Updating

```bash
cd /srv/hometube
git pull
sudo systemctl restart hometube
```

Then reload the page on your devices. Your library, account and settings live
in the git-ignored folders and are not affected.

If you'd rather edit a separate checkout and only copy the code to the running
folder when it's ready, use `deploy.sh`. It checks the code, shows what changed
and asks first. It backs up the files it replaces, restarts the service and
confirms the server answers. Nothing in `data/` or the media folders is
touched.

```bash
HOMETUBE_LIVE=/srv/hometube ./deploy.sh              # from your working copy
HOMETUBE_LIVE=/srv/hometube ./deploy.sh --rollback   # undo the last deploy
```

## Configuration

Set these as environment variables: in front of `./start.sh`, or with
`sudo systemctl edit hometube` for the service.

| Variable | Default | What it does |
|---|---|---|
| `PORT` | `8080` | Port to listen on |
| `HOST` | `127.0.0.1` | Address to listen on (`0.0.0.0` for home-network mode) |
| `ALLOWED_HOSTS` | `localhost,127.0.0.1,.ts.net` | Host names / IPs the server answers to. A leading `.` matches subdomains |
| `LAN_HTTP` | off | `1` for home-network mode over plain HTTP (see Option B) |
| `MAX_HEIGHT` | `1080` | Highest video resolution to download |
| `MUSIC_MAX_HEIGHT` | `480` | Resolution for songs added from Music |
| `DOWNLOAD_WORKERS` | `2` | Downloads that run at the same time |
| `MAX_UPLOAD_GB` | `8` | Largest upload |
| `SESSION_DAYS` | `30` | Sign-in lasts at most this long |
| `SESSION_IDLE_DAYS` | `7` | …or until unused for this long |

## Commands

| Task | Command |
|---|---|
| Create the account or reset its password | `python3 server.py set-password <username>` (or Settings → Password) |
| Sign out every device | `python3 server.py logout-all` (or Settings → Sign out everywhere) |
| Show the account and active sessions | `python3 server.py status` |
| Logs | `journalctl -u hometube -f` |

## Files

```
server.py         the server
static/           web front end (HTML, CSS, JS, the Noto Sans font)
start.sh          run in the foreground
hometube.service  systemd unit (fill in user and folder, see Option A)
deploy.sh         copy a working copy to the live folder (optional)
SECURITY.md       security model

created at runtime, git-ignored:
videos/  thumbs/  audio/  data/  (data/hometube.db holds the account and library)
```

## Credits

- [yt-dlp](https://github.com/yt-dlp/yt-dlp) for downloads and captions
- [LRCLIB](https://lrclib.net) for synced lyrics
- [Noto Sans](https://fonts.google.com/noto/specimen/Noto+Sans), included
  under the SIL Open Font License (`static/fonts/OFL.txt`)

## Disclaimer

Hometube is for your own personal library. Only download content you have the
right to download, and respect the terms of the sites you use.
