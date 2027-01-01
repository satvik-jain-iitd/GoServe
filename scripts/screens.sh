#!/usr/bin/env bash
# Draws every screen in docs/screens.txt with the project's own browser tests: the PNGs go to app/screens-out (or $SCREENS_OUT). Nothing is compared here:
# what a screen must look like is held by the approved drawings (24 Dec 2026), app/tests/e2e/locked, run with: screens.sh --check
set -euo pipefail
cd "$(dirname "$0")/../app"
case "$#:${1:-}" in
  0:) ;;
  1:--check) exec npx playwright test -c playwright.locked.config.ts ;;   # the gate: its exit code is ours
  *) echo "usage: screens.sh [--check]" >&2; exit 2 ;;
esac
export SCREENS_OUT="${SCREENS_OUT:-$PWD/screens-out}"
mkdir -p "$SCREENS_OUT"
npx playwright test tests/e2e/screens.spec.ts --project=chromium
echo "renders: $SCREENS_OUT"
