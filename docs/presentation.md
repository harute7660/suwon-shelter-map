# 발표용 이미지 실행

기본 `compose.yaml`은 개발용 Vite·소스 마운트 구성을 유지합니다. 발표할 때만
`compose.demo.yaml`을 함께 지정하면 미리 빌드한 정적 파일을 Nginx가 제공합니다.
웹 이미지 빌드 단계에서만 `npm ci`와 `npm run build`를 실행하며, 컨테이너 시작 시
Node.js·npm·Vite·호스트의 `node_modules`를 사용하지 않습니다. API도 이미지에 복사된
코드를 실행하며 소스 마운트와 `--reload`를 사용하지 않습니다.

## 발표 전 빌드

저장소 루트에서 실행합니다. Docker Compose 2.24.4 이상이 필요합니다.
빌드만으로 실행 중인 컨테이너가 바뀌지는 않습니다.

```sh
docker compose -f compose.yaml -f compose.demo.yaml config --quiet
docker compose -f compose.yaml -f compose.demo.yaml build web api
```

이 단계에는 베이스 이미지·의존성을 받는 인터넷 연결이 필요할 수 있습니다.
소스나 `frontend/public/data`를 바꿨다면 다시 빌드해야 반영됩니다.
발표용 이미지 태그는 개발용 이미지와 별도로 관리합니다.

## 발표용 시작과 확인

```sh
docker compose -f compose.yaml -f compose.demo.yaml up -d --no-build --pull never --wait --wait-timeout 180
docker compose -f compose.yaml -f compose.demo.yaml ps
python scripts/smoke.py
python scripts/smoke_demo.py
```

브라우저에서 <http://localhost:8080>을 엽니다. API 문서는
<http://localhost:8000/docs>입니다. 기존 `.env`에 포트를 지정했다면 그 포트를 사용하며,
검증 스크립트의 `SMOKE_BASE_URL`도 같은 웹 주소로 지정합니다.
`--no-build --pull never`는 시작 과정에서 이미지 빌드나 이미지 다운로드를 하지 않게 합니다.
해당 PC에 발표용 웹·API 이미지와 DB 이미지가 이미 있어야 합니다.

개발용과 발표용은 같은 Compose 프로젝트 이름과 포트를 사용하므로 전환 시 웹·API
컨테이너가 교체됩니다. 별도 `-p` 옵션을 붙이지 마세요. 기존 `.env`의 API 키와
DB 설정, `postgres_data` 볼륨을 그대로 사용하며 데이터를 초기화하거나 다시 가져오는
명령은 필요하지 않습니다. `down -v`, 볼륨 삭제, `.env` 덮어쓰기는 하지 마세요.

`smoke.py`는 웹 → API → DB 연결과 기본 데이터 응답을 확인합니다.
`smoke_demo.py`는 빌드된 JS/CSS, SPA 새로고침, 정적 JSON, 누락 파일의 실제 404,
API 쿼리·POST 본문 전달을 확인합니다. 두 스크립트 모두 읽기와 요청 검증 오류만
사용하므로 TMAP 경로 조회 할당량을 소비하지 않습니다.

발표 전에 브라우저에서도 위치 권한, 검색, 대피소 선택과 팝업, 도보 경로,
지역별 분포·급수시설 주변 대피소 화면을 확인합니다. 정적 실행으로 바뀌어도
지도 타일·지명 검색·TMAP 등 외부 서비스에는 인터넷 연결이 필요합니다.

2026-11-17 로컬 발표 모드에서 확인한 비율 지도와 대피소 팝업입니다.

![발표 모드의 고정 비율 범례와 대피소 정보](images/presentation-mode-preview.jpg)

## 개발 모드로 복귀

```sh
docker compose up -d --build --wait --wait-timeout 180
```

기본 파일만 지정하면 Vite와 소스 마운트를 사용하는 개발용 웹·API로 돌아갑니다.
DB 볼륨과 `.env`는 그대로입니다. Codespaces의 기존 시작 스크립트도 기본 개발
구성을 사용하므로 변경할 필요가 없습니다.

## 프록시·캐시 동작

- 브라우저의 `/api` 요청은 같은 출처의 Nginx를 거쳐 API로 전달됩니다. 경로와
  쿼리 문자열, JSON 본문과 일반 요청 헤더를 유지합니다. API 오류 상태·JSON도
  그대로 전달합니다.
- 경로 비교는 최대 세 번의 15초 외부 요청을 순서대로 실행하므로 Nginx의 읽기
  제한은 90초로 둡니다. 이는 요청 사이의 읽기 제한이며 전체 실행 시간 보장은 아닙니다.
- `/assets/`의 파일은 Vite 콘텐츠 해시가 포함되어 장기 캐시합니다. HTML과 `/data/`는
  재검증하며, 없는 파일은 404를 반환합니다. 확장자가 없는 화면 주소에는 SPA
  진입 HTML을 반환합니다.
- 웹 healthcheck는 Nginx가 진입 HTML을 제공하는지 확인하고, API healthcheck는
  기존 DB readiness 검사를 유지합니다. 외부 지도·경로 서비스의 정상 여부까지
  healthcheck가 보장하지는 않습니다.

설정 근거: [Compose 병합과 `!reset`·`!override`](https://docs.docker.com/reference/compose-file/merge/),
[Nginx 프록시](https://nginx.org/en/docs/http/ngx_http_proxy_module.html),
[Nginx `try_files`](https://nginx.org/en/docs/http/ngx_http_core_module.html#try_files),
[공식 Nginx 이미지 태그](https://github.com/docker-library/official-images/blob/master/library/nginx).
