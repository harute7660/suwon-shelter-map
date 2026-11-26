# 비상급수시설 카테고리

- 대피소와 비상급수시설은 모두 기본 켜짐. 각 체크박스는 지도와 목록을 함께 필터링합니다.
- 파란 집 아이콘은 민방위 대피소, 청록 물방울은 급수시설입니다. 가까운 시설 최대 50곳을 표시합니다. 혼합 클러스터 숫자는 두 종류의 합계입니다.
- 실제 API로 수집한 급수시설 3,290건을 빈 DB에 자동 입력합니다. 수동 갱신은 아래 명령을 사용합니다. 가짜 시설은 DB에 넣지 않습니다. `not_loaded`, 조회 실패, 정상 조회 0건을 구분합니다.

## 저장 구조와 연동 계약

기존 PostgreSQL `dataset_snapshots`의 `kind='facilities'` 행을 그대로 사용합니다. `items JSONB`에 아래 구조를 저장하고 `source_url`, `fetched_at`으로 출처/수집 시각을 보존합니다. 테이블 변경이나 기존 대피소 스냅샷 덮어쓰기는 없습니다.

| 필드 | 내용 |
| --- | --- |
| id, name, kind, location | 고유 ID, 시설명, water, WGS84 경위도 |
| address | 주소, 기존 레코드 호환 기본값 빈 문자열 |
| phone | 연락처, 없으면 null |
| water_usage | drinking / domestic / unknown(기본값) |
| water_quality_checked_at | 실제 출처의 수질 확인 날짜, 없으면 null |
| operating_status | 출처의 운영 상태, 없으면 null |

`backend/import_dataset.py facilities`는 이 계약을 검증한 뒤 원자적으로 해당 스냅샷만 교체합니다. 기존 의료시설을 포함한 전체 facilities 스냅샷을 전달해야 합니다. 승인 후 좌표계/필드 의미를 확인하고 정규화한 데이터를 넣으면 `/api/facilities`를 통해 UI에 표시됩니다. 출처에 수질·용도 정보가 없으면 추정하지 않습니다. 등록상 음용수도 현재 안전한 식수로 보장하지 않습니다.

## 수동 갱신과 도보 길찾기

동봉된 급수시설은 기본 실행 시 바로 표시됩니다. 새 자료를 수집할 때는 재난안전데이터 공유플랫폼에서 발급한 비상급수시설 키를 `.env`의 `SAFETYDATA_WATER_KEY`에 설정하고 `docker compose up -d api`로 적용합니다.
`docker compose exec -T api python sync_facilities.py --check-only`는 원격 자료를 조회해 건수만 확인합니다. 저장하려면 같은 명령에서 `--check-only`를 뺍니다. 수집 실패, 더 최신인 스냅샷 또는 의료시설이 포함된 스냅샷은 기존 자료를 유지합니다.

내 주변 지도에서 급수시설 핀 → **이 급수시설로 길찾기** → 출발지와 경로 확인을 선택하면 기존 서버의 `TMAP_API_KEY`로 도보 경로·거리·예상시간을 조회합니다. 주변 3곳 비교 대상은 대피소입니다.

## 검증

- 프런트엔드: 두 카테고리 조합, 동일 원본 ID 충돌, 반경 밖, 위치 미설정 필터 테스트.
- 백엔드: 미연동과 정상 빈 데이터 구분, 급수시설 기본값/주소/용도/날짜 응답과 잘못된 용도 거절.
- 실제 수집본의 첫 실행 자동 입력은 `docs/data-bootstrap.md`를 참고하세요.
