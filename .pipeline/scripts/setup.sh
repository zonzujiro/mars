#!/usr/bin/env bash
set -euo pipefail
cd "$(git rev-parse --show-toplevel)"
# Linked worktrees inherit hooks from the checkout. Never replace them here.
fnm exec --using=24 npm ci --prefer-offline
fnm exec --using=24 npm --prefix apps/website ci --prefer-offline
fnm exec --using=24 node node_modules/playwright/cli.js install chromium
fnm exec --using=24 npm run doctor
