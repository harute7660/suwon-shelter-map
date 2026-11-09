# Windows Docker Desktop 시작 오류 복구 기록

2026-11-03, Docker Desktop 4.72.0 / WSL2 환경에서 확인했습니다.

## 원인과 복구 범위

Docker가 시작 중 기존 내부 소켓 파일에 접근하지 못해 엔진 실행을 중단했습니다.
로그에는 `The file cannot be accessed by the system` 오류가 다음 두 위치에 남았습니다.

- `%LOCALAPPDATA%\Docker\run\dockerInference`
- `%LOCALAPPDATA%\docker-secrets-engine\engine.sock`

첫 폴더만 재생성하면 두 번째 소켓에서 실패했습니다. Docker 공식 이슈 저장소의
[동일 증상 보고](https://github.com/docker/desktop-feedback/issues/460)도 참고했습니다.
Windows 내부에서 파일 접근이 막힌 근본 원인을 입증한 것은 아닙니다.

## 이 PC에서 성공한 절차

1. `docker desktop stop --timeout 45`로 종료를 시도했습니다.
2. 정상 종료가 실패해 `docker desktop stop --force --timeout 30`을 실행했습니다.
   해당 명령의 완료와 Docker Desktop/backend 프로세스 종료를 모두 확인했습니다.
3. 위 두 소켓의 **상위 폴더**인 `Docker\run`, `docker-secrets-engine`을 각각
   날짜가 붙은 백업 폴더로 이름 변경했습니다. 기존 파일은 삭제하지 않았습니다.
4. Docker Desktop을 다시 실행해 임시 폴더를 재생성했습니다.
5. `docker info`가 엔진 버전 `29.4.2`를 반환하는 것을 확인했습니다.

두 경로는 각 사용자의 `%LOCALAPPDATA%` 아래에서 확인해야 합니다.
Docker가 아직 종료 중일 때 재실행하거나 실행 중인 폴더를 바꾸지 마세요.
이 절차는 당시 시작 장애 복구이며, 이후 모든 재시작에서 재발하지 않는다는 보장은 아닙니다.

공장 초기화, Docker 재설치, WSL 배포판 삭제, 컨테이너·이미지·볼륨 삭제,
PC 재부팅은 수행하지 않았습니다. 오류 복구는 로컬 PC에만 해당하며 Git 변경으로 다른 PC에 적용되지 않습니다.

## 이미지 빌드 중 다운로드 중단

엔진 실행 후에는 이미지·Python 패키지 다운로드가 지연되거나 읽기 시간 초과로 끊겼습니다.
이미지 받기는 다시 시도해 완료했습니다. API Dockerfile에는 pip 26.3 고정, 60초 시간 제한,
재시도·중단된 다운로드 재개와 BuildKit 캐시를 적용했습니다. 앱의 의존성 버전은 바꾸지 않았습니다.

이 PC에서는 pip 자체를 받는 단계도 끊겨, 공식 PyPI에서 받은 pip 26.3 wheel의 SHA-256을
PyPI 메타데이터와 대조한 뒤 해당 공개 패키지의 HTTP 캐시만 로컬 BuildKit 캐시에 넣었습니다.
다음 빌드에서 pip 설치와 나머지 의존성 설치가 완료됐습니다. 이 임시 캐시·wheel은 Git에서 제외했습니다.
이는 이 PC의 다운로드 문제를 우회한 과정이며 팀원이 캐시를 받아야 실행되는 구성은 아닙니다.

최종적으로 web·api·db 세 서비스의 healthy 상태와 `scripts/smoke.py` 통과,
전국 대피소 17,233건 조회 및 이름·주소 팝업을 확인했습니다.
