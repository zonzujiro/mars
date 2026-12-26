#!/usr/bin/env bash
set -euo pipefail
case "${1:-}" in
  check:affected|check:all) exec fnm exec --using=24 npm run "$1" ;;
  *) exit 2 ;;
esac
