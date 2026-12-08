# 수원 대피소 비교 지도

현재 위치 주변의 **대피소·급수·생활·의료시설**, 선택한 대피소·급수시설·병원·약국까지의 **도보 경로**, **지역별 급수시설 접근성**을 비교하는 팀 프로젝트입니다.

## 처음 실행하기 · `main`에서 지도 열기

Git을 설치하고 Docker Desktop을 켠 뒤, 터미널을 엽니다. 첫 설치와 웹 배경지도를 불러올 때는 인터넷 연결이 필요합니다. 대피소·급수시설은 저장소에 동봉한 자료를 사용하므로 **API 키나 `.env` 파일 없이** 확인할 수 있습니다.

### 1. 저장소 받기

```bash
git clone --branch main https://github.com/harute7660/suwon-shelter-map.git
cd suwon-shelter-map
```

### 2. 지도 서비스 실행하기

```bash
docker compose up --build -d --wait --wait-timeout 180
docker compose ps
```

`web`, `api`, `db` 세 서비스가 모두 `healthy`로 표시되면 준비가 끝납니다.

### 3. 브라우저에서 경기대 주변 시설 확인하기

1. 브라우저에서 **[http://localhost:8080](http://localhost:8080)**을 엽니다.
2. **위치 설정**에서 `경기대학교`를 검색하고 **경기대학교 텔레컨벤션센터 지하1층**(광교산로 154-42)을 선택합니다.
3. 반경을 **2km**로 두고 **대피소**와 **급수시설**을 켭니다. 목록에서 **광교주차장(화장실)**을 누르면 지도에 핀과 주소가 표시됩니다. 동봉 자료 기준으로 대피소에서 이 급수시설까지의 **직선거리는 173m**입니다.

시설이 보이지 않으면 위치와 시설 선택을 확인한 뒤 `docker compose logs --tail 100 api`로 초기 적재 기록을 볼 수 있습니다. API 문서는 [http://localhost:8000/docs](http://localhost:8000/docs)에서 열립니다. 실제 도보 경로와 예상 시간도 확인하려면 [TMAP 도보 길찾기](#tmap-도보-길찾기)의 키 설정을 적용하세요.

**확인을 마치면** 같은 터미널에서 `docker compose down`을 실행합니다. DB 자료는 다음 실행에도 유지됩니다.

## 지도와 데이터

첫 화면의 위치 설정 창을 닫으면 지도를 둘러보거나 비상 준비 메뉴를 볼 수 있습니다.
가까운 시설을 찾으려면 ‘현재 위치로 찾기’를 누르거나 건물·장소명 또는 도로명 주소를 입력하세요.
시·도와 시·군·구는 선택사항입니다. 지도에서 직접 위치를 고르는 방법도 제공합니다.
2026-11-03 실제 API에서
18,845건을 수집하고 표시 조건을 만족하는 17,233건을 PostgreSQL에 저장했습니다.
선택 위치 반경 500m·1km·2km·5km 내 대피소·급수시설을 합쳐 가까운 최대 50곳을 지도에 표시합니다.
시설을 누르면 이름·주소·직선거리를 확인할 수 있습니다.
시설 표시용 초기 수집본을 포함합니다. 기존 도보 길찾기 창에서 선택한 대피소 경로 또는 주변 3곳을 비교할 수 있으며,
실제 경로 조회에는 서버의 TMAP 키 설정이 필요합니다. 외부 시설 API 갱신은 별도 작업입니다.
가짜 시설이나 예상시간을 표시하지 않습니다.

### 안드로이드 오프라인 앱

전국 지도 타일을 내장한 APK는 설치 후 인터넷을 끄고 처음 열어도 도로·3D 건물과 행정동별 시설 분포를 표시합니다.
저장된 시설명·주소로 검색하거나 기기 위치를 선택하면 주변 시설의 이름·주소·직선거리를 보여줍니다. 행동요령, 생존 수칙, 비상가방 그림과 체크 기록도 기기에서 열립니다.
인터넷에 연결하면 품목별 쿠팡 링크와 카카오맵 도보 길찾기를 열 수 있습니다. [APK 빌드·설치 안내](android/README.md)

### 첫 실행 시 제공하는 시설 자료

빈 DB에는 동봉된 **대피소 17,233곳(11월 3일 수집)·급수시설 3,290곳(11월 7일 수집)**이 자동으로 들어갑니다.
편의점·마트·주유소·약국·병원은 **2026-09-30 기준 전국 상가정보**를 별도 테이블에 자동 적재합니다.
추가 API 키 없이 선택 위치 주변만 조회하며, 이름·주소·직선거리와 자료 기준일을 표시합니다.
기존 상가정보 DB도 같은 원본의 출처·수집일·기준일이면 아직 적재하지 않은 약국·병원을 자동 추가합니다.
의료 카테고리에서 병원과 약국을 켜고 끌 수 있습니다. 병원은 종합·일반병원과 일반의원 위치이며 응급실 지정 정보는 아닙니다.
이미 실행 중이라면 최신 코드를 받은 뒤 `docker compose restart api`로 초기 적재를 다시 실행할 수 있습니다.
[상가정보 정리 기준과 재생성 방법](docs/public-pois.md)을 참고하세요.
기존 DB는 덮어쓰지 않습니다. 임의 시설로 테스트했던 팀원은 [초기 데이터 안내](docs/data-bootstrap.md)의 명시적 복원 방법을 참고하세요.

### 지역별 분포

상단 **지역별 분포**에서 시·군·구를 선택하면 읍·면·동별 시설 수를 비교할 수 있습니다.
지역명에 `수원`을 입력하면 수원 4개 구만 표시합니다. **시설 수**와 **급수시설 가까운 대피소**를 전환할 수 있습니다.
급수시설 비교는 지역 내 전체 대피소 중 전국 등록 급수시설이 직선 500m 이내에 있는 대피소 비율입니다. 지역을 선택하면 조건에 맞는 대피소만 평면 지도에 표시하고, 대피소를 누르면 가장 가까운 급수시설과 직선거리를 보여줍니다.
비율 색상과 범례는 0~100%로 고정해, 지역이나 필터를 바꿔도 같은 비율은 같은 색으로 표시합니다. 대피소가 없어 계산할 수 없는 지역은 0%와 구분합니다.
시설 수 모드에서는 시설 종류와 2D·3D를 전환할 수 있습니다. 지도나 목록에서 동을 누르면 **내 주변**으로 이동해 해당 동의 중심점 반경 2km에 있는 시설을 표시합니다. 파란 점 위에는 **광교1동 중심**처럼 검색 기준 위치가 표시됩니다.
2026-10-01 기준 공개 경계를 사용한 정적 집계본이며 추가 API 키는 필요 없습니다.
로컬 DB를 수정하면 집계가 자동으로 바뀌지는 않습니다. [출처·집계 범위와 재생성 방법](docs/regional-distribution-data.md)을 참고하세요.

### TMAP 도보 길찾기

수업 시연과 평가를 각자의 PC에서 재현할 수 있도록 로컬 Docker로 구성했습니다. 상시 서버의 운영·관리 부담을 줄이기 위해 공용 서버는 운영하지 않습니다.
TMAP 보행자 API 연동 코드는 저장소에 포함했습니다. 키 노출과 무단 사용을 막기 위해 API 키는 공개하지 않습니다.

실제 도보 경로와 예상 시간을 확인하려면 실행할 PC의 저장소 루트 `.env`에 `TMAP_API_KEY`를 설정하고 `docker compose up -d --force-recreate api`를 실행하세요. 키 없이도 주변 시설과 직선거리는 확인할 수 있습니다.
기존 **도보 길찾기** 버튼 또는 대피소·급수시설·병원·약국 핀의 팝업에서 출발지를 기기 위치·지도 클릭으로 설정하고,
선택한 시설의 경로·거리·예상시간을 조회합니다. **주변 대피소 3곳 비교**는 서버가 직선거리로 가까운 후보를 고릅니다.
각 후보의 실제 도보 거리와 예상 시간은 TMAP 응답을 사용합니다.
2026-11-13 실제 TMAP 키로 단일 대피소 조회와 주변 3곳 비교, PC·모바일 지도 경로 표시를 확인했습니다.
[API 계약과 설정](docs/walking-routes.md), [현재 UI 연결과 검증 순서](docs/walking-route-ui.md)를 참고하세요.

### 전국 대피소 최신 자료 수집 (갱신 담당자만 선택 실행)

1. [행정안전부 민방위대피시설 조회서비스](https://www.data.go.kr/data/15155067/openapi.do)에 활용신청합니다.
2. `.env.example`을 `.env`로 복사하고 **일반 인증키(Decoding)**를 `DATA_GO_KR_SERVICE_KEY`에 넣습니다.
   Codespaces에서는 같은 이름의 Codespaces secret으로 설정할 수도 있습니다. 키를 코드나 PR에 넣지 마세요.
   Windows 메모장을 사용하면 `.env.txt`로 저장되지 않았는지 파일 확장명을 확인하세요.
3. 아래 명령으로 실행하고 전국 자료를 수집합니다. 수집 완료 후 브라우저를 새로고침하세요.

```bash
docker compose up --build -d --wait --wait-timeout 180
docker compose exec -T api python sync_shelters.py
```

인증키를 변경한 뒤에는 `docker compose up -d api`로 컨테이너 환경을 반영하세요.
100건씩 전체 페이지를 받아 검증한 뒤 DB 스냅샷을 한 번에 교체합니다.
수집 중 오류가 나면 기존 자료를 유지합니다. 자동 주기 수집은 아직 없으며 갱신할 때 같은 명령을 실행합니다.
API 원천은 일간 갱신·2일 전 기준입니다. 앱의 수집 시각은 원천의 갱신 시각과 다릅니다.
운영상태가 ‘사용중’이고 해제일자가 없으며 이름·주소·정상 위경도가 있는 시설만 표시합니다.
제외 건수와 사유는 수집 결과에 출력됩니다. 등록 상태는 현재 개방 여부를 뜻하지 않습니다.
자세한 필드 대응과 확인 범위는 [데이터 연결](docs/data-integration.md)을 참고하세요.

## 실행 환경별 안내

### 로컬 설정과 문제 해결

실행 중인 서비스의 로그는 `docker compose logs -f`로 확인할 수 있습니다. 코드 저장 시 화면/API가 갱신됩니다.
DB 비밀번호 기본값과 개발 서버를 쓰는 **개발 전용 구성**으로, 그대로 인터넷에 배포하지 마세요.
8080/8000이 사용 중이면 `.env.example`을 `.env`로 복사해 WEB_PORT/API_PORT를 바꾸세요.
DB는 호스트에 포트를 공개하지 않습니다.
Windows에서 Docker 자체가 시작되지 않았던 문제의 복구 과정은 [Docker 복구 기록](docs/windows-docker.md)에 남겼습니다.

### 발표용: 미리 빌드한 화면 실행

발표 전에 한 번 빌드한 뒤, 발표 당일에는 패키지를 다시 설치하지 않고 시작할 수 있습니다.
기존 DB와 `.env`를 그대로 사용하며, 개발 모드와 같은 주소에서 열립니다.

```bash
# 발표 전 준비 (소스가 바뀌면 다시 빌드)
docker compose -f compose.yaml -f compose.demo.yaml build web api
# 준비된 이미지로 시작
docker compose -f compose.yaml -f compose.demo.yaml up -d --no-build --pull never --wait --wait-timeout 180
```

Nginx가 빌드 결과를 제공하고 API는 자동 재시작 없이 실행합니다. 지도 타일·장소 검색·TMAP에는 인터넷이 필요합니다.
개발 모드 복귀와 확인 명령은 [발표용 실행 안내](docs/presentation.md)를 참고하세요. AWS 운영 배포와는 별도 구성입니다.

### 팀원 개발용 Codespaces

1. GitHub에 로그인하고 [팀 저장소](https://github.com/harute7660/suwon-shelter-map)를 엽니다.
2. 아래 표에서 **본인 작업 브랜치**를 열고 `Code → Codespaces → Create codespace on ...`을 선택합니다.
3. 처음에는 Node/Python/Docker와 의존성을 설치한 뒤 web·api·db를 자동 실행합니다.
4. `Ports` 탭에서 **8080**을 엽니다. 8000은 API 문서용이며 URL 뒤에 `/docs`를 붙입니다.
5. 작업 후 Codespace를 **Stop**합니다. 삭제 전에 commit/push 여부를 확인하세요.

첫 생성은 이미지 다운로드와 빌드 때문에 몇 분 걸릴 수 있으며, 편집기가 먼저 열려도 서버는 준비 중일 수 있습니다.
터미널에서 `docker compose ps`로 세 서비스가 healthy인지 확인하세요.
자동 실행에 실패하면 `bash scripts/start.sh`를 다시 실행하고 로그를 확인하세요. 다른 시작 작업이 진행 중이면 완료를 기다립니다.
포트는 팀 개발 중 **Private**를 유지하세요. 다른 팀원은 같은 저장소로 각자의 Codespace를 만듭니다.
이미 만든 개인 브랜치에서 개발하고, 변경사항을 push한 뒤 아래 **PR 보내기** 링크를 사용하세요.
Codespaces에서 지도 표시와 web/API/DB 연결을 확인했습니다. 자세한 범위는 아래 검증 기록을 확인하세요. AWS 배포는 별도 작업입니다.

| GitHub 계정 | 개인 작업 브랜치 | develop으로 PR |
|---|---|---|
| harute7660 | [personal/harute7660](https://github.com/harute7660/suwon-shelter-map/tree/personal/harute7660) | [PR 보내기](https://github.com/harute7660/suwon-shelter-map/compare/develop...personal%2Fharute7660?expand=1) |
| Leeyewon2179 | [personal/leeyewon2179](https://github.com/harute7660/suwon-shelter-map/tree/personal/leeyewon2179) | [PR 보내기](https://github.com/harute7660/suwon-shelter-map/compare/develop...personal%2Fleeyewon2179?expand=1) |
| SiRang2327 | [personal/sirang2327](https://github.com/harute7660/suwon-shelter-map/tree/personal/sirang2327) | [PR 보내기](https://github.com/harute7660/suwon-shelter-map/compare/develop...personal%2Fsirang2327?expand=1) |

처음에는 develop과 내용이 같아 PR을 만들 수 없습니다. 작업을 commit/push하면 비교할 변경사항이 생깁니다.
개인 브랜치 이름은 담당자를 구분하는 용도이며, 다른 팀원의 수정을 막는 권한 설정은 아닙니다.

## 지금 동작하는 것

- OpenFreeMap + MapLibre 지도, 주변 대피소·급수시설과 편의점·마트·주유소·병원·약국 선택 및 이름·주소 팝업
- 지도 이동 범위를 서남쪽은 상하이 부근, 동쪽은 독도 너머의 작은 여백까지 제한해 중국·일본 표시 범위 축소
- 첫 위치 설정 건너뛰기, GPS 요청 또는 지도에서 직접 위치 선택·확정, 2D/3D 전환
- 지역을 고르지 않아도 건물·장소·도로명 주소 검색, 필요할 때만 지역 필터 사용
- 행정안전부 전국 민방위 대피시설 수집·검증·DB 저장 및 자료 출처 링크
- Turf.js로 선택 지점과 시설의 직선거리·반경 계산, 가까운 순 정렬
- TMAP 키 설정 시 선택 대피소·급수시설·병원·약국 도보 경로·거리·예상시간과 주변 대피소 최대 3곳 비교
- 구·동별 시설 수와 급수시설이 직선 500m 안에 있는 대피소 비율 비교, 조건에 맞는 대피소 표시
- SunCalc로 선택 위치·현재 시각의 낮밤 지도와 일몰까지 남은 시간 표시
- 지도 중심으로 다시 검색, 모바일 지도·목록 전환
- PostgreSQL 연결 상태 확인, 정규화한 실제 데이터의 저장·조회 경로
- 미수집·조회 오류·실제 빈 자료 구분, 조회 실패 시 다시 시도, 재조회 실패 시 기존 자료 유지
- 5개 GitHub Actions workflow와 PR/이슈 양식

시설 표시와 지역별 분포는 동봉한 수집본을 사용하므로 공공 API 키 없이 동작합니다. 지도 타일·외부 장소 검색·TMAP 호출에는 인터넷이 필요합니다.
‘현재 위치로 찾기’를 누를 때 기기 위치 권한을 요청하며 위치를 자동 저장하지 않습니다.
대피소·급수시설은 전국 스냅샷을 한 번 내려받아 브라우저에서 반경을 계산합니다.
편의점·마트·주유소·약국·병원은 `/api/pois`가 DB에서 검색 반경 안의 시설만 반환합니다.
지도 이동·확대만으로 추가 조회하지 않으며, 위치를 확정하거나 검색 반경을 바꿀 때 조회합니다.

### 건물·장소 검색

등록 대피시설의 건물·주소와 Photon(OpenStreetMap) 장소 검색을 함께 사용합니다.
검색 버튼을 누를 때만 외부 서비스를 호출하며 새 API 키는 필요하지 않습니다.
지역 선택은 필수가 아니며, 검색한 주소·이름을 보고 원하는 장소를 선택하세요.
Photon 공개 데모는 검색 누락·일시 장애가 있을 수 있습니다. 검색이 안 되면 지도에서 위치를 선택할 수 있습니다.
`.env`의 `PLACE_SEARCH_URL`로 호환 검색 서버를 바꾸거나 빈 값으로 외부 검색을 끌 수 있습니다.
공개 운영 전에는 사용량과 공급 서비스 조건을 검토하세요.
[장소 검색 구성과 검증 범위](docs/location-first.md)

## 팀원 개발 안내

### `develop`에서 작업 브랜치 만들기

기능을 수정하는 팀원은 저장소 폴더에서 아래 명령을 실행합니다. 마지막 줄의 `feature/작업명`은 만들 브랜치 이름으로 바꿉니다. 작업을 마치면 `develop`을 대상으로 PR을 보냅니다.

```bash
git switch develop
git pull --ff-only origin develop
git switch -c feature/작업명
```

기존 개인 브랜치를 사용하는 팀원은 [팀원 개발용 Codespaces](#팀원-개발용-codespaces)의 브랜치 표를 참고하세요.
개인정보, API 키, `.env`, `node_modules`, 원본 수집자료는 커밋하지 않습니다.

### 기능별 작업 위치

**공통 지도 하나에 기능별 결과를 모읍니다.** 팀원들이 같은 지도 파일을 계속 함께 고치지 않도록
각 기능의 화면·계산·서버를 분리했습니다.

| 작업 | 프런트엔드 | 백엔드 |
|---|---|---|
| 도보 경로 비교 | `frontend/src/features/routes/` | `backend/app/features/routes.py` |
| 도로 통제 정보 (미연동) | `frontend/src/features/incidents/` | `backend/app/features/incidents.py` |
| 주변 급수시설 | `frontend/src/features/facilities/` | `backend/app/features/facilities.py` |
| 생활시설·병원·약국 | `frontend/src/features/facilities/` | `backend/app/features/pois.py` |
| 공통 지도·대피소 | `frontend/src/map/` | `backend/app/features/shelters.py` |
| 위치 설정·장소 검색 | `frontend/src/features/location/` | `backend/app/features/places.py` |

공통 지도와 API 형식 수정은 다른 담당자와 먼저 맞추세요.
[상세 협업 방법](docs/team-workflow.md) · [데이터 연결](docs/data-integration.md)

## 폴더

```text
frontend/            React + TypeScript + MapLibre + Turf.js + SunCalc
backend/             FastAPI, 기능별 API, 데이터 importer, 테스트
contracts/           서버 모델에서 생성한 공통 OpenAPI
.devcontainer/       팀 공통 Codespaces 환경
.github/             CI 5개, PR·이슈 양식
docs/                설계·협업·데이터 연동·발표자료
scripts/             설치·실행·통합 확인
compose.yaml         web / api / db 컨테이너와 볼륨
compose.demo.yaml    발표용 정적 웹·API 실행 설정 (기본 파일에 함께 적용)
```

## 검사와 API 형식 갱신

Codespaces 터미널:

```bash
npm --prefix frontend run build
npm --prefix frontend test
.venv/bin/python -m ruff check backend
.venv/bin/python -m pytest backend/tests -q
.venv/bin/python backend/export_openapi.py
npm --prefix frontend run generate:types
python scripts/smoke.py
```

Windows에서는 `.venv/bin/python`을 `.venv/Scripts/python.exe`로 바꿉니다.
직접 Python 환경을 만들려면 `python -m venv .venv` 후
`.venv/Scripts/python.exe -m pip install -r backend/requirements-dev.txt`를 실행하세요.
API 형식을 바꾼 PR에는 `contracts/openapi.json`과 `frontend/src/shared/api.generated.ts`도 포함합니다.
의존성은 package-lock.json과 Python constraints.txt로 고정합니다.

## 개발 범위

실제 비상상황의 안전 경로 판정, 시설 개방, 잔여 수용인원은 제공하지 않습니다.

| 구분 | 범위 |
|---|---|
| 키 없이 사용 가능 | 수집본 기반 시설 표시·직선거리, 지역별 분포·급수 접근성, 낮밤·일몰 표시 |
| 키 설정 필요 | 서버의 `TMAP_API_KEY`로 대피소·급수시설·병원·약국 도보 경로 조회. 최신 시설 자료를 다시 수집할 때는 해당 공급자의 키 필요 |
| 아직 미연동 | 도로 통제 정보, 응급실 지정·실시간 의료 정보, 웹에서 생활 상점까지의 TMAP 도보 경로 |
| 별도 운영 준비 | AWS 배포, HTTPS·비밀값·백업 관리, 전체 화면의 접근성 검증 |

TMAP의 일반 도보 경로는 재난 상황의 통행 안전성을 판정하지 않습니다. 상가정보의 병원 위치도 응급실 운영 여부를 뜻하지 않습니다.
[구조와 AWS 확장 방향](docs/architecture.md) · [오픈소스와 출처](THIRD_PARTY.md)

실행해 확인한 항목과 환경상 미확인 항목은 [검증 기록](docs/validation.md)에 구분했습니다.
