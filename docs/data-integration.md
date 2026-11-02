# 실제 데이터 연결 순서

| 순서 | 작업 | 완료 확인 |
|---|---|---|
| 1 | 경기도 민방위 대피시설 수집 후 수원 데이터 정규화 | 출처·수집 시각과 함께 지도 점 표시 |
| 2 | TMAP 보행자 경로를 서버에서 호출 | 선택한 출발점부터 후보별 경로·초 단위 시간 |
| 3 | UTIC 사고·공사·도로 통제 정규화 | 경로 주변 정보 및 공급자가 제공한 갱신 시각 |
| 4 | 비상급수시설·응급의료기관 정규화 | 대피소별 시설 위치·직선거리 |

발급한 키는 루트 `.env` 또는 Codespaces secrets에 저장합니다. `.env`는 Git에서 제외됩니다.
`VITE_` 접두사의 환경변수는 브라우저에 공개되므로 API 비밀키를 넣지 마세요.
신청 승인, 이용조건, 호출 한도 및 실제 응답 필드는 공급자 문서를 확인한 뒤 구현합니다.

## 지금 구현된 저장 경로

`dataset_snapshots` 테이블은 데이터 종류별 정규화 JSON, 출처, 수집 시각을 저장합니다.
공공 API 수집기는 다음 작업입니다. 변환된 실제 자료가 있으면 먼저 아래 importer로 확인할 수 있습니다.
자료 형태는 `contracts/openapi.json`의 Shelter/Incident/Facility 모델을 따릅니다.

```bash
# Bash / Codespaces. 파일은 실제 자료를 정규화한 JSON 배열이어야 합니다.
docker compose exec -T api python import_dataset.py shelters \
  --source-url '실제 공공데이터 출처 URL' \
  --fetched-at '실제 수집 시각(예: 2026-11-01T12:00:00+09:00)' \
  < data/local/shelters.json
```

PowerShell에서는 `Get-Content -Raw data/local/shelters.json | docker compose exec -T api python ...` 형태로 전달합니다.
예시의 출처 URL·시각은 실제 값으로 교체해야 합니다. importer는 중복 ID·잘못된 좌표를 거부하며,
해당 종류의 이전 스냅샷을 교체합니다. 새 자료를 검증한 뒤 실행하세요.

데이터는 `postgres_data` 볼륨에 남습니다. `docker compose down`으로 중지해도 보존되며,
`down -v`는 데이터를 지우므로 개발 데이터 초기화가 필요할 때만 사용합니다.

## 서비스가 단정하면 안 되는 것

- 가까운 도로 통제는 보행로가 막혔다는 증거가 아닙니다.
- 기록이 없다는 사실은 안전하다는 뜻이 아닙니다.
- 등록 수용인원은 잔여 수용인원이 아닙니다.
- 시설 좌표는 현재 개방·진료 가능 여부를 보장하지 않습니다.
- API 연동 후에도 전쟁 중 경로의 안전성을 계산하는 기능은 제공하지 않습니다.
