#!/bin/sh
set -e
docker stop pm
# Without KEEP_RUNNING=1 the container has already removed itself
docker rm pm >/dev/null 2>&1 || true
