# 개발 구조

```mermaid
flowchart LR
  Browser[브라우저 / MapLibre + Turf.js] --> Web[web / React + Vite]
  Web -->|동일 출처 /api 프록시| API[api / FastAPI]
  API --> DB[(db / PostgreSQL)]
  Browser --> Tiles[OpenFreeMap 지도 타일]
  API --> TMAP[TMAP 보행자 경로]
  API -. 다음 작업 .-> Providers[UTIC / 국립중앙의료원]
```

현재 Compose는 개발용입니다. 소스 파일을 연결하므로 저장하면 화면과 API가 갱신됩니다.
지도 타일은 브라우저가 OpenFreeMap에서 직접 받으며 인터넷이 필요합니다.
전국 시설 수집본은 첫 실행 시 빈 DB에 자동 적재됩니다. TMAP 도보 길찾기는 서버 키 설정이 필요하며,
현재 지도 화면의 기존 길찾기 창에서 선택한 대피소 또는 주변 3곳의 경로를 조회합니다. [길찾기 API 안내](walking-routes.md)를 참고하세요.

## 작업 경계

| 영역 | 화면 | 서버 | 담당할 작업 |
|---|---|---|---|
| 공통 지도 | `src/map/MapView.tsx` | `features/shelters.py` | 지도·출발 위치·대피소 좌표 |
| 도보 비교 | `src/features/routes/` | `features/routes.py` | 대피소 후보·TMAP 경로와 시간 |
| 도로 통제 | `src/features/incidents/` | `features/incidents.py` | UTIC 데이터·경로 주변 거리 필터 |
| 주변 시설 | `src/features/facilities/` | `features/facilities.py` | 급수·의료기관·시설별 거리 |

표의 화면 경로는 `frontend/`, 서버 경로는 `backend/app/` 기준입니다.
기능 담당자는 가능하면 화면과 해당 API를 함께 맡습니다. 공통 지도, `App.tsx`,
공통 타입 변경은 PR에 알리고 다른 담당자의 검토를 받습니다.

## 지도는 하나, 기능은 분리

`MapView`만 MapLibre 인스턴스를 만듭니다. 기능 모듈은 데이터와 결과 패널을 제공합니다.
`App.tsx`가 세 기능의 결과를 모아 지도에 전달합니다. 각 팀원이 MapLibre 인스턴스를 새로 만들거나
같은 지도 파일에 모든 기능을 직접 붙이지 않습니다.

Turf.js는 선택 위치와 시설의 직선거리,
경로와 통제 지점의 거리, 시설 거리 정렬에 쓰입니다.
도보 비교 후보는 서버에서 출발 좌표와의 직선거리로 최대 3곳을 선정합니다.
도보 시간과 경로는 TMAP에서 조회합니다. 직선거리로 시간을 만들지 않습니다.

## 데이터 규칙

- 좌표 객체: `{longitude, latitude}`. GeoJSON/MapLibre 배열: `[경도, 위도]`.
- 거리: 미터, 시간: 초, 시각: 시간대가 있는 ISO 8601.
- `meta.status = not_loaded`: 미수집. `items: []`는 시설이 없다는 뜻이 아닙니다.
- `ready`: 출처 URL과 실제 수집 시각을 함께 반환합니다. 최신·개방·잔여 수용인원 보장은 아닙니다.
- 경로 조회는 대피소 미수집 시 503, 키 미설정 시 503, TMAP 호출 실패 시 502를 반환합니다. 가짜 경로를 성공 응답으로 보내지 않습니다.
- 테스트용 좌표는 테스트 파일 안에서만 사용합니다. 지도나 DB를 가짜 대피소로 채우지 않습니다.
- 공급자 API 장애는 사용자에게 오류/오래된 데이터 상태로 보여줘야 합니다.
- 운영 데이터가 많아지면 지역·지도 범위별 조회, 페이지 구분, 갱신 주기와 캐시를 추가합니다.

## API 형식 변경

FastAPI 모델이 원본입니다. `contracts/openapi.json`과 `api.generated.ts`를 직접 편집하지 마세요.

```bash
python backend/export_openapi.py
npm --prefix frontend run generate:types
```

두 생성 파일도 같은 PR에 포함합니다. `API contract sync`가 누락을 확인합니다.

## AWS 단계

지금은 로컬/Codespaces 개발 환경과 [발표용 실행 설정](presentation.md)을 제공합니다. AWS 생성·배포는 하지 않았습니다.
첫 배포는 작은 EC2에서 Compose를 운영하는 방식으로 검토하되,
발표용 설정의 정적 Nginx 제공과 Uvicorn reload 제거를 기반으로 운영 구성을 준비할 수 있습니다.
HTTPS, 운영 비밀값, DB 비밀번호, 백업·복구 및 로그 보관을 정한 뒤 운영 구성을 별도로 만드세요.
