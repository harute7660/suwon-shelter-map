# TMAP 대피소 도보 길찾기 API

출발 좌표는 브라우저 기기 위치 또는 사용자가 지도에서 선택한 위치입니다. 서버가 GPS를 직접 조회하지는 않습니다.

## 선택한 대피소 한 곳

`POST /api/routes/directions`

```json
{
  "origin": { "longitude": 127.0286, "latitude": 37.2636 },
  "destination_type": "shelter",
  "destination_id": "실제 대피소 ID"
}
```

서버가 `shelters` 수집본에서 ID를 찾고 그 좌표까지 TMAP 보행자 경로를 조회합니다. 클라이언트가 목적지 좌표를 덮어쓸 수 없습니다.
응답은 `destination_id`, `destination_name`, `destination_category`, `distance_m`, `duration_s`, `path`입니다.
가까운 3곳 중 하나를 선택한 대피소 대신 반환하지 않습니다.

기존 팀원 구현의 `destination_type: facility`도 유지합니다. 이는 `facilities` 수집본의 `water`, `emergency_medical` 대상이며,
상가정보의 병원·약국·편의점 등과는 별개입니다. 현재 프런트엔드는 대피소만 연결합니다.

## 주변 대피소 최대 3곳 비교

`POST /api/routes/compare`

```json
{
  "origin": { "longitude": 127.0286, "latitude": 37.2636 }
}
```

서버가 DB의 실제 대피소에서 직선거리로 가까운 최대 3곳을 고르고 각 경로를 조회합니다.
배열 순서는 직선거리순(동률이면 ID순)이며, 도보 거리 기준 최단 3곳이라는 의미는 아닙니다.
검색 반경 필터와 별도로 조회합니다. 등록 자료가 빈 배열이면 `[]`를 반환합니다.
각 항목은 `shelter_id`, `distance_m`, `duration_s`, `path`입니다. `shelter_ids` 등 임의 추가 필드는 422입니다.

## 공통 설정과 오류

- 거리 단위는 미터, 시간은 초, 경로 점은 `{longitude, latitude}`입니다. 도보 거리·시간은 TMAP 응답을 사용합니다.
- `.env`의 `TMAP_API_KEY` 설정 후 `docker compose up -d --force-recreate api`로 적용합니다. DB 볼륨은 유지됩니다.
- 키는 백엔드 환경변수에만 둡니다. `VITE_` 변수, Git, 브라우저 저장소에 넣지 않습니다. 코드만 받아도 시설은 보이지만 실시간 경로 조회에는 실행 중인 API 서버의 키가 필요합니다.
- 데이터 미수집·키 미설정: 503. 없는 목적지 ID: 404. 잘못된 좌표·타입·추가 필드: 422. TMAP 호출·응답 오류: 502.
- 단일 조회는 외부 호출 1회, 비교는 최대 3회 순차 호출합니다. 각 호출 타임아웃은 15초입니다. 비교 중 하나가 실패하면 전체 실패로 처리합니다.
- 일반 보행 경로이며 재난 시 통제·현장 통행 가능 여부를 보장하지 않습니다.

## 검증

후보 선정, 선택 목적지 검증, 정상 공급자 응답 변환, 오류와 잘못된 응답은 자동 테스트에서 모의 응답으로 확인합니다.
실제 지도는 기존 길찾기 창에서 두 API를 사용합니다. [UI 안내](walking-route-ui.md)를 참고하세요.
키가 없는 로컬에서 실제 API의 503 안내를 확인하며, 실제 키를 사용하는 TMAP 성공 응답과 지도 경로는 별도로 확인해야 합니다.
smoke 검사는 유효하지 않은 좌표로 요청 검증만 하므로 TMAP 호출 한도를 소비하지 않습니다.
