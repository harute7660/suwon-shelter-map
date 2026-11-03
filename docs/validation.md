# 기본 골격 확인 기록

## 2026-11-03 전국 대피소 표시 PR 검증

- 범위: 공식 전국 대피소 수집기, 전체 목록 지도 표시·묶음 확대, 이름·주소 팝업.
- 위치 기능 개선, 경로·통제·주변 시설 연동은 이번 변경에 포함하지 않았습니다.
- 공식 API 15155067의 Swagger에서 URL·파라미터·응답 필드를 확인했습니다.
- 로컬 서버 테스트 27개, 프런트 공간 계산·지도 데이터 테스트 5개 통과.
- Ruff, TypeScript/Vite 빌드, OpenAPI 타입 동기화, Compose 설정 검증 통과.
- 로컬 브라우저에서 전국 배경 지도 로딩을 확인했습니다.
- **실제 API 확인:** 2026-11-03 18:31 KST에 일반 인증키로 189페이지, 총 18,845건 수집 완료.
  사용중·해제일자 없음 조건 불일치 1,604건, 좌표 오류 8건을 제외해 17,233건을 정규화했습니다.
  수원 주소는 282건입니다. 실제 응답 구조·운영상태 값·전체 페이지 검증은 통과했습니다.
- 수집 결과는 Git에서 제외한 `data/local/shelters-nationwide.json`에 출처·수집 시각과 함께 저장했습니다.
  인증키는 `.env`에만 있고 Git에서 제외됩니다. Windows에서 잘못 붙은 `.txt` 확장자를 바로잡았습니다.
- **미확인:** 이 PC의 Docker Desktop이 Inference manager 소켓 오류로 시작되지 않아
  이번 자료의 PostgreSQL 저장·실제 대피소 클러스터·이름/주소 팝업은 아직 검증하지 못했습니다.
  임시 소켓 폴더를 백업하고 재시작해도 오류가 재발했습니다. DB 볼륨 초기화는 하지 않았습니다.
  PR #2는 초안으로 유지하며 main/develop에는 병합하지 않았습니다.
- `e163da9`의 GitHub Actions 5종은 push/PR 실행 모두 통과했습니다.
  합성 응답은 테스트 파일에만 있고 서비스·DB에 넣지 않았습니다.

확인일: 2026-11-02

로컬 검사 환경: Windows, Node.js 24.15.0, Python 3.13.14.
Codespaces 설정은 Node.js 22, Python 3.12이며 실제 원격 실행 결과는 아래에 구분했습니다.

## 확인한 항목

- npm ci로 잠금 파일 기준 재설치
- TypeScript 검사와 Vite 프로덕션 빌드
- 공간 계산 4개 테스트: 좌표 순서·거리 단위, 가까운 후보 3개, 경로 중간 주변 통제, 시설 거리 정렬
- 서버 4개 테스트: 미수집/빈 자료 구분, 미구현 경로 501, 잘못된 좌표·후보 제한, 중복 ID 거부
- Ruff 코드 검사
- FastAPI OpenAPI 생성과 TypeScript 타입 생성
- npm audit: 확인 당시 알려진 취약점 0개 (향후 변경될 수 있음)
- docker compose config 설정 검증
- Actions YAML 5개와 devcontainer JSON 문법 확인
- 브라우저에서 실제 OpenFreeMap 지도 표시, 기능 탭 전환, 3D 전환,
  지도 클릭에 따른 출발점 변경과 캠퍼스 기준 직선거리 갱신

## GitHub에서 추가 확인한 항목

- 비공개 저장소 `harute7660/suwon-shelter-map`의 main/develop 업로드 완료.
- `7cf122c` 기준 develop의 Actions 5개 모두 성공: 프런트 빌드, 공간 계산,
  Python 3.12 서버 테스트, API 형식 동기화, Docker Compose 통합 실행.
- [Compose 실행 기록](https://github.com/harute7660/suwon-shelter-map/actions/runs/41390478879):
  Linux에서 web/api/db 이미지 준비, healthy 상태 및 `scripts/smoke.py` 통과.
- 브라우저에서 실제 지도 로딩과 2D/3D 전환을 다시 확인했습니다.

## 실제 Codespaces에서 확인한 항목

- `personal/harute7660` 브랜치의 `4492a64` 기준, 2코어 Codespace에서 확인했습니다.
- 초기 환경 준비 후 편집기에 접속하고 Docker Compose의 web/api/db 세 서비스가 모두 healthy임을 확인했습니다.
- `bash scripts/start.sh` 및 `python scripts/smoke.py` 실행: web → API → PostgreSQL 연결 PASS.
- Private 포트 8080의 HTTPS 주소에서 OpenFreeMap 지도 타일, 지도 클릭에 따른 출발점 좌표와 직선거리 갱신, 2D/3D 전환을 확인했습니다.
- 좁은 화면에서 지도가 처음부터 보이도록 배치를 수정하고 원격 화면에서 확인했습니다.
- 첫 자동 시작이 끝나기 전에 수동 재시작하면 컨테이너 생성이 충돌하는 문제가 있어 시작 스크립트에 잠금을 추가했습니다. 잠금을 잡은 상태에서 재시작한 뒤 정상 실행 및 smoke PASS를 확인했습니다.
- 첫 환경 준비에는 약 8분이 걸렸으며 일시적인 편집기 인증 초기화 오류도 표시되었습니다. 이 시간은 보장값이 아닙니다.
- 공공데이터는 아직 없으므로 화면에 ‘실제 데이터 연결 전’을 표시합니다. 지도 실행 성공이 대피소 비교 기능 완성을 뜻하지는 않습니다.

## 남아 있는 실행 제한과 미구현 항목

- 이 PC의 Docker Desktop이 Inference manager 소켓 초기화 오류로 시작에 실패했습니다.
  프로젝트 컨테이너가 시작되기 전의 호스트 환경 오류입니다.
- 이 PC의 Docker 실행 문제는 별도로 남아 있습니다. 위 통합 검증은 GitHub의 Linux 환경에서 수행했습니다.
- 공공 API·TMAP 인증 및 실제 응답 연동은 구현 전입니다.

초기 로컬 브라우저 검증은 Vite와 FastAPI 프로세스로 수행했습니다. DB가 없는 로컬 실행에서는
시설 데이터 오류 안내를 표시합니다. 위 Codespaces 검증에서는 DB 연결까지 확인했습니다.

## 남은 주의점

현재 빌드는 지도 라이브러리로 인해 500 kB보다 큰 JS 묶음 경고가 있습니다.
실제 배포 단계에서 지연 로딩과 번들 분리를 검토하세요.
테스트 도구에서 httpx 관련 폐기 예정 경고가 있지만 테스트는 통과했습니다.
