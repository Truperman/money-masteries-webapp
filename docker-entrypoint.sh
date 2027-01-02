#!/bin/sh
# Starts the live voice session server (127.0.0.1:8081, proxied by nginx), then nginx in the foreground.
set -e
node /app/server/grok-voice/server.js &
exec nginx -g "daemon off;"
