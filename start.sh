#!/bin/bash
set -e

echo "[start.sh] Starting Docker daemon..."
dockerd &

echo "[start.sh] Waiting for Docker daemon to be ready..."
timeout 30 sh -c 'until docker info > /dev/null 2>&1; do sleep 1; done' \
  && echo "[start.sh] Docker daemon ready." \
  || echo "[start.sh] Warning: Docker daemon did not start in time. Container management will be unavailable."

echo "[start.sh] Starting Node.js server..."
exec node server.js
