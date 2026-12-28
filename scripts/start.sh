#!/bin/sh
set -e
cd "$(dirname "$0")/.."

# KEEP_RUNNING=1 brings the app back after a restart. Without it the container removes itself.
if grep -Eq '^KEEP_RUNNING=1[[:space:]]*$' .env; then
  mode="--restart=unless-stopped"
else
  mode="--rm"
fi

docker build -t pm .
docker rm -f pm >/dev/null 2>&1 || true
docker run -d "$mode" --name pm -p 127.0.0.1:8000:8000 -v pm-data:/data --env-file .env pm
echo "Running at http://localhost:8000"
