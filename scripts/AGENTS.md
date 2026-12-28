# Scripts

Docker must be running, and `.env` must be in the project root. It is passed to the container at run time and never copied into the image. The scripts work from any directory.

- `start.sh` / `stop.sh`: Mac and Linux
- `start.ps1` / `stop.ps1`: Windows PowerShell

Start builds the `pm` image, replaces any running `pm` container, and serves the app at http://localhost:8000. Stop stops the container and removes it. The database is on the `pm-data` Docker volume, which stays.

With `KEEP_RUNNING=1` in `.env`, `start.sh` uses the restart policy `unless-stopped` in place of `--rm`, so the app comes back after a restart of the computer or of Docker. The Windows scripts do not read this setting. Keep `127.0.0.1` in the port: without it, other devices on the network can open the app.
