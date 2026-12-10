#!/usr/bin/env bash
# Pull-based continuous deployment, run every 5 minutes by hicaptain-deploy.timer.
# Deploys origin/main only after every GitHub check on that commit has passed, rebuilds only
# when server code changed, and rolls back to the previous commit if the API is not healthy.
set -euo pipefail
REPO=${REPO:-$HOME/HiCaptain}
SLUG=Om-Thanage/HiCaptain
FAILED=$REPO/.deploy-failed

exec 9>/tmp/hicaptain-deploy.lock
flock -n 9 || exit 0
cd "$REPO"

git fetch -q origin main
old=$(git rev-parse HEAD)
new=$(git rev-parse origin/main)
[ "$old" = "$new" ] && exit 0
[ "$(cat "$FAILED" 2>/dev/null)" = "$new" ] && exit 0

# Public repo: the unauthenticated GitHub API allows 60 requests an hour, enough for a 5-minute poll.
checks=$(curl -fsS -m 20 "https://api.github.com/repos/$SLUG/commits/$new/check-runs?per_page=100")
if ! python3 -c '
import json, sys
runs = json.load(sys.stdin)["check_runs"]
ok = runs and all(r["status"] == "completed" and r["conclusion"] in ("success", "skipped", "neutral") for r in runs)
sys.exit(0 if ok else 1)' <<<"$checks"; then
  echo "waiting: CI has not passed for ${new:0:7}"
  exit 0
fi

if git diff --quiet "$old" "$new" -- backend agent-worker deploy; then
  git reset -q --hard "$new"
  echo "moved to ${new:0:7}; no server changes to deploy"
  exit 0
fi

deploy() { git reset -q --hard "$1" && (cd deploy && docker compose up -d --build --remove-orphans); }
healthy() {
  for _ in $(seq 1 30); do
    (cd deploy && docker compose exec -T backend curl -fs http://localhost:8080/ >/dev/null 2>&1) && return 0
    sleep 10
  done
  return 1
}

echo "deploying ${new:0:7} (was ${old:0:7})"
if deploy "$new" && healthy; then
  rm -f "$FAILED"
  docker image prune -f >/dev/null
  echo "deployed ${new:0:7}"
  exit 0
fi

echo "${new:0:7} failed its health check; rolling back to ${old:0:7}"
echo "$new" >"$FAILED"
deploy "$old" && healthy && echo "rolled back to ${old:0:7}"
exit 1
