#!/usr/bin/env bash
# Compatibility entry point for existing Linux jobs.
set -euo pipefail
exec bun "$(dirname "$0")/index.ts" sweep "$@"
