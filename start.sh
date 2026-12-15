#!/usr/bin/env bash
# Start Hometube in the foreground (normally it runs as hometube.service).
# Listens on 127.0.0.1 by default; remote devices reach it through `tailscale serve`.
# Override with e.g.  PORT=9000 MAX_HEIGHT=720 ./start.sh
# Home-network mode (plain HTTP, see README):
#   LAN_HTTP=1 HOST=0.0.0.0 ALLOWED_HOSTS=localhost,127.0.0.1,<this machine's LAN IP> ./start.sh
cd "$(dirname "$0")"
exec python3 server.py
