#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
npm --prefix frontend ci
python -m venv .venv
.venv/bin/python -m pip install -r backend/requirements-dev.txt
echo "개발 도구 설치 완료. 컨테이너는 postStartCommand에서 실행합니다."
