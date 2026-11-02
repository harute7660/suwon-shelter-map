# 팀 협업 방법

한 저장소를 공유하고 각자 Codespace 또는 로컬 개발 환경을 사용합니다.
각 환경에는 별도 DB가 생깁니다. 다른 팀원의 작업 환경이나 위치정보를 공유하지 않습니다.

## 처음 한 번

1. 저장소 소유자가 팀원을 `Settings → Collaborators`에서 초대합니다.
2. 이메일 대신 GitHub 계정명으로 확인하면 대상이 더 명확합니다. 초대받은 사람이 수락해야 합니다.
3. 저장소에서 develop을 선택해 각자 Codespace를 생성합니다. 터미널에서 feature 브랜치를 만든 뒤 작업합니다.
4. 가능하면 main/develop에 직접 push 제한, PR 검토 1명과 CI 통과 규칙을 설정합니다.
   비공개 저장소의 보호 규칙 지원은 계정 플랜에 따라 다를 수 있습니다.

## 매 작업

```bash
git switch develop
git pull --ff-only
git switch -c feature/walking-routes
# 기능 구현, 실행, 테스트
git add 수정한파일경로
git commit -m "feat: 대피소별 도보 경로 비교"
git push -u origin feature/walking-routes
```

GitHub에서 **base: develop**, **compare: feature/walking-routes**로 PR을 엽니다.
기능을 확인할 수 있는 작은 단위로 나누고, 한 명이 검토한 뒤 합칩니다.
팀 시연이 가능한 상태에서 develop → main PR로 반영합니다.

## 충돌을 줄이는 규칙

- 역할 A: 공통 대피소 데이터와 도보 경로, B: 도로 통제, C: 급수·의료시설처럼 나눌 수 있습니다.
- 각자 자기 기능 폴더를 중심으로 수정합니다. 첫 역할 배정은 팀에서 정하세요.
- `map/MapView.tsx`, `app/App.tsx`, API 공통 형식은 변경 전 이슈로 알립니다.
- 지도 점과 선은 데이터로 전달합니다. 기능별로 별도 지도를 생성하지 않습니다.
- API 미연동 상태로도 패널·거리 계산·오류 처리를 개발할 수 있습니다.
- 테스트 자료를 사용한다면 `tests` 또는 테스트 파일에만 두고 실제 데이터로 표시하지 않습니다.
- 각자 저장만 하면 공유되지 않습니다. commit → push → PR이 필요합니다.

## 권장 첫 이슈

1. 경기도 대피시설 API 인증·응답 조사 및 수원 자료 정규화
2. TMAP 서버 어댑터와 경로 비교 패널 연결
3. UTIC 수집 어댑터 및 갱신 시각 표시
4. 급수·의료기관 어댑터와 시설 종류별 비교
5. 공통 지도에서 후보 선택·경로 색상·모바일 화면 개선

5개 Actions workflow는 UI 빌드, 공간 계산 테스트, 서버 테스트, API 형식 동기화,
Compose 통합 실행을 각각 검증합니다. 원격 저장소에 올려야 GitHub에서 실행됩니다.
