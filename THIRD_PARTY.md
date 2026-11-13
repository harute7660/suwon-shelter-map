# 오픈소스와 데이터 출처

| 이름 | 이 프로젝트의 용도 | 출처 / 라이선스 |
|---|---|---|
| MapLibre GL JS | 지도·경로·시설 시각화 | https://github.com/maplibre/maplibre-gl-js / BSD-3-Clause |
| Turf.js | 직선거리, 경로 주변 거리, 후보·시설 정렬 | https://github.com/Turfjs/turf / MIT |
| React | 기능별 화면 | https://github.com/facebook/react / MIT |
| SunCalc | 선택 위치·한국 시각 기준 일출·일몰, 지도 낮밤 및 태양 방향 계산 | https://github.com/mourner/suncalc / BSD-2-Clause |
| LINE Seed KR | 화면 글꼴 (Regular, Bold / 자체 호스팅) | https://seed.line.me/index_kr.html / SIL Open Font License 1.1, [라이선스](frontend/public/fonts/line-seed-kr/OFL.txt) |
| FastAPI | 공통 API와 OpenAPI 형식 | https://github.com/fastapi/fastapi / MIT |
| PostgreSQL | 데이터 스냅샷 영속 저장 | https://www.postgresql.org/about/licence/ |
| OpenFreeMap | 배경 지도 타일·스타일 | https://openfreemap.org/quick_start/ |
| OpenStreetMap 기여자 | 지도 원천 데이터 | https://www.openstreetmap.org/copyright |
| Photon | 건물·장소·도로명 검색 API | https://github.com/komoot/photon / Apache-2.0 |

MapLibre의 지도 저작자 표시를 유지합니다. OpenFreeMap은 지도 공급 서비스이며
대피소, 통제정보, 도보시간을 제공하는 API가 아닙니다.
지도 타일의 건물 높이는 실제 실측 높이나 대피소 지정 정보가 아닙니다.

프로젝트 자체의 공개 라이선스는 아직 선택하지 않았습니다. 팀 합의 후 LICENSE를 추가하세요.
외부 API 자료의 재배포 조건은 코드의 오픈소스 라이선스와 별개입니다.

대피소 원천: [행정안전부 민방위대피시설 조회서비스](https://www.data.go.kr/data/15155067/openapi.do).
2026-11-03 공식 페이지에서 무료·이용허락범위 제한 없음·일간 갱신을 확인했습니다.
공식 안내상 2일 전 기준 자료이며 현재 개방·잔여 수용인원을 보장하지 않습니다.
지도에 표시할 자료는 서버에서 수집하며 출처를 화면에 표시합니다. 수집 시각은 API 메타데이터로 제공합니다.

장소 검색은 Photon 공개 데모(`photon.komoot.io`)에 사용자가 제출한 검색어와 공개 지역 범위를 전송합니다.
현재 위치 좌표를 Photon에 보내거나 역지오코딩하지 않습니다. 지도 타일은 화면에 보이는 지역을 요청합니다.
검색 버튼 제출 방식, 서버 캐시·호출 간격 제한을 적용합니다. 공개 데모는 가용성을 보장하지 않으며
운영 트래픽이 커지면 공급자 약관 검토와 별도 검색 서버가 필요합니다.

환경 참고: https://docs.github.com/en/codespaces/setting-up-your-project-for-codespaces/adding-a-dev-container-configuration/introduction-to-dev-containers

개발 서버 설정: https://vite.dev/config/server-options

## 동봉 공공데이터

편의점·마트·주유소·약국·병원: [소상공인시장진흥공단 상가(상권)정보](https://www.data.go.kr/data/15083033/fileData.do),
2026-09-30 기준 전국 CSV, 2026-11-11 다운로드. 무료·이용허락범위 제한 없음.
필요 업종 추출·중복 정리·좌표 검증 후 `backend/public_data/pois.json.gz`로 배포하며,
출처·원본 SHA-256·처리 건수는 `pois-manifest.json`과 [정리 기준](docs/public-pois.md)에 기록합니다.
실제 점포 출입구·현재 영업·재고를 보장하지 않습니다. 카카오 등 상용 장소 API 자료는 포함하지 않습니다.

행정안전부 민방위대피시설(2026-11-03 수집)과 비상급수시설(2026-11-07 수집) 정규화 자료를 팀 초기 실행에 사용합니다. 데이터는 코드와 별도 이용 조건을 따릅니다. 시설 등록 정보이며 현재 이용 가능 여부를 보장하지 않습니다. 출처·건수·공공누리 조건은 [공공데이터 안내](backend/public_data/README.md)와 manifest를 참고하세요.
