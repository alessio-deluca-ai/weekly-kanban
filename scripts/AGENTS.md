# Scripts

Docker must be running, and `.env` must be in the project root. It is passed to the container at run time and never copied into the image. The scripts work from any directory.

- `start.sh` / `stop.sh`: Mac and Linux
- `start.ps1` / `stop.ps1`: Windows PowerShell

Start builds the `pm` image, replaces any running `pm` container, and serves the app at http://localhost:8000. Stop stops the container, which also removes it. The database is on the `pm-data` Docker volume, which stays.
