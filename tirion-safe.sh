#!/usr/bin/env bash
export TIRION_HOME="${TIRION_HOME:-/workspaces/.tirion-home}"
mkdir -p "$TIRION_HOME" && chmod 700 "$TIRION_HOME"
chmod go-w /workspaces 2>/dev/null || true
chmod g-w ~/.local ~/.local/share ~/.cache 2>/dev/null || true
exec tirion "$@"