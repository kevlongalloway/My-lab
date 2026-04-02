#!/bin/bash
set -e

echo "[start.sh] Starting Docker daemon..."
# --iptables=false: required on Render and other restricted container environments
# where the kernel denies iptables/nf_tables manipulation.
# Containers will run with --network=host; port bindings still work via host networking.
dockerd --iptables=false --ip-masq=false &

echo "[start.sh] Waiting for Docker daemon to be ready..."
timeout 30 sh -c 'until docker info > /dev/null 2>&1; do sleep 1; done' \
  && echo "[start.sh] Docker daemon ready." \
  || echo "[start.sh] Warning: Docker daemon did not start in time. Container management will be unavailable."

echo "[start.sh] Starting Node.js server..."
exec node server.js
