#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
for attempt in $(seq 1 30); do
  if docker info >/dev/null 2>&1; then break; fi
  sleep 1
done
docker compose up --build -d --wait --wait-timeout 180
echo "Ports 탭에서 8080을 여세요. API 문서는 8000의 /docs 입니다."
