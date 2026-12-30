#!/usr/bin/env bash
set -euo pipefail
base="${1:-http://localhost:3000}"
failed=()
echo "Probing $base ..."
for path in / /health /widgets /about /privacy /terms /api/cron/prewarm /calendar/2025/10/20 ; do
  echo "--- GET $path"
  if curl -fsS "$base$path" >/dev/null; then echo "OK $path"; else echo "FAILED $path"; failed+=("$path"); fi
done
if [ "${#failed[@]}" -gt 0 ]; then
  echo "${#failed[@]} failed: ${failed[*]}"
  exit 1
fi
echo "All probes OK"
