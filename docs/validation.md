# 기본 골격 확인 기록

확인일: 2026-11-02

로컬 검사 환경: Windows, Node.js 24.15.0, Python 3.13.14.
Codespaces/컨테이너 목표 환경은 Node.js 22, Python 3.12이며 아래의 실행 미검증 범위를 참고하세요.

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

## 아직 실행 검증하지 못한 항목

- 이 PC의 Docker Desktop이 Inference manager 소켓 초기화 오류로 시작에 실패했습니다.
  프로젝트 컨테이너가 시작되기 전의 호스트 환경 오류입니다.
- 이 PC의 Docker 실행 문제는 별도로 남아 있습니다. 위 통합 검증은 GitHub의 Linux 환경에서 수행했습니다.
- Codespaces 실제 생성과 postCreate/postStart 전체 실행은 아직 검증하지 않았습니다.
- 공공 API·TMAP 인증 및 실제 응답 연동은 구현 전입니다.

브라우저 검증은 로컬 Vite와 FastAPI 프로세스로 수행했습니다. DB가 없는 이 실행에서는
시설 데이터 오류 안내를 보여주며 실제 지도는 정상 표시됩니다.

## 남은 주의점

현재 빌드는 지도 라이브러리로 인해 500 kB보다 큰 JS 묶음 경고가 있습니다.
실제 배포 단계에서 지연 로딩과 번들 분리를 검토하세요.
테스트 도구에서 httpx 관련 폐기 예정 경고가 있지만 테스트는 통과했습니다.
