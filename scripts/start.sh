#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
# Codespaces auto-start and a manual retry must not create containers concurrently.
exec 9>"$(git rev-parse --git-path shelter-start.lock)"
if ! flock -n 9; then
  echo "다른 시작 작업이 진행 중입니다. 끝날 때까지 기다립니다."
  flock 9
fi
for attempt in $(seq 1 30); do
  if docker info >/dev/null 2>&1; then break; fi
  sleep 1
done
docker compose up --build -d --wait --wait-timeout 180
echo "Ports 탭에서 8080을 여세요. API 문서는 8000의 /docs 입니다."
