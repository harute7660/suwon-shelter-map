# 실제 데이터 연결 순서

| 순서 | 작업 | 완료 확인 |
|---|---|---|
| 1 | 행정안전부 전국 민방위 대피시설 수집·정규화 | 출처·수집 시각과 함께 지도 점 표시, 이름·주소 팝업 |
| 2 | 선택한 대피소 또는 서버가 고른 주변 최대 3곳의 TMAP 보행자 경로 조회 | [기존 길찾기 UI 연결](walking-routes.md), 2026-11-13 실제 TMAP 호출 및 지도 표시 확인 |
| 3 | UTIC 사고·공사·도로 통제 정규화 | 경로 주변 정보 및 공급자가 제공한 갱신 시각 |
| 4 | 비상급수시설·응급의료기관 정규화 | 대피소별 시설 위치·직선거리 |

발급한 키는 루트 `.env` 또는 Codespaces secrets에 저장합니다. `.env`는 Git에서 제외됩니다.
`VITE_` 접두사의 환경변수는 브라우저에 공개되므로 API 비밀키를 넣지 마세요.
신청 승인, 이용조건, 호출 한도 및 실제 응답 필드는 공급자 문서를 확인한 뒤 구현합니다.

## 지금 구현된 저장 경로

`dataset_snapshots` 테이블은 데이터 종류별 정규화 JSON, 출처, 수집 시각을 저장합니다.
전국 대피소 수집기는 `backend/sync_shelters.py`입니다. 다른 데이터의 수집기는 다음 작업입니다.
변환된 실제 자료가 있으면 아래 importer도 사용할 수 있습니다.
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

## 전국 대피소 API 연결

- 신청·공식 명세: https://www.data.go.kr/data/15155067/openapi.do
- 호출: `https://apis.data.go.kr/1741000/civil_defense_shelter_info/info`
- 파라미터: `serviceKey`, `pageNo`, `numOfRows=100`, `returnType=json`. 지역 필터 없이 전국 조회.
- 인증키: 공공데이터포털 로그인 → 활용신청 → 마이페이지의 활용신청 현황에서 일반 인증키(Decoding) 확인.
- `.env` 또는 Codespaces secret의 `DATA_GO_KR_SERVICE_KEY`로 설정. 서버만 사용합니다.
- 공식 안내: 무료, 개발·운영 자동승인, 일간 갱신이며 2일 전 기준. 실제 이용 조건과 할당량은 신청 화면에서 확인하세요.

| 공식 응답 필드 | 저장·표시 |
|---|---|
| `OPN_ATMY_GRP_CD` + `MNG_NO` | 안정적인 시설 ID |
| `FCLT_NM` | 이름 |
| `ROAD_NM_WHOL_ADDR`, 없으면 `LCTN_WHOL_ADDR` | 주소 |
| `LAT_EPSG4326`, `LOT_EPST4326` | 위도·경도. `EPST`는 공식 명세의 실제 필드명 |
| `MAX_ACTC_PERNE` | 등록 최대수용인원, 미상은 null. 잔여 수용인원 아님 |
| `OPER_STTS`, `RMV_YMD` | 사용중·해제일자 없음 조건으로 선별 |

투영 좌표(EPSG5179/5174)를 위경도로 취급하지 않습니다. 유효한 EPSG4326 위경도가 없는 행은
제외하고 개수를 보고합니다. 좌표·주소·상태가 부족한 자료가 있으므로 화면 건수가 원천 전체 건수와 다를 수 있습니다.
현재 UI는 위치를 정한 뒤 선택 반경 내 가까운 최대 50곳만 표시합니다.
가까이 겹친 시설은 묶음으로 표시하고 확대하면 개별 핀을 볼 수 있습니다.
지도용 자료는 전체 목록이며 기존의 가까운 후보 3곳 목록과 분리했습니다.
시설 이름과 주소는 HTML로 삽입하지 않고 텍스트로 표시합니다.

```bash
# API 응답 검증만 하고 DB를 바꾸지 않기
docker compose exec -T api python sync_shelters.py --check-only
# 검증된 전체 결과를 DB에 저장. 이후 화면 새로고침
docker compose exec -T api python sync_shelters.py
```

2026-11-03 18:31 KST에 인증키를 사용해 전체 189페이지, 18,845건을 수집했습니다.
사용중·해제일자 없음 조건에 맞지 않는 1,604건과 좌표 오류 8건을 제외해
17,233건을 정규화했습니다. 이 중 수원 주소는 282건입니다. 건수는 수집 당시 값입니다.
실제 운영상태 값과 JSON 응답 형식은 수집기와 일치했습니다.
로컬 Docker 시작 오류를 복구한 뒤, 받아둔 자료를 원래 출처·수집 시각과 함께 DB에 저장했습니다.
웹 프록시를 통한 `/api/shelters` 응답 17,233건이 저장 파일과 모두 일치하며,
브라우저에서 전국 묶음 표시·확대와 경기대학교 대피소의 이름·주소 팝업을 확인했습니다.
인증키와 로컬 수집 파일은 Git에서 제외합니다. 자세한 확인 범위는 [검증 기록](validation.md)을 참고하세요.
이 기록은 전국 데이터 연결 당시의 검증입니다. 이후 위치 설정·장소 검색·주변 표시 기능은
[현재 위치 중심 지도](location-first.md)에 정리했습니다. 수원 주변 생활시설은 아직 연결하지 않았습니다.
