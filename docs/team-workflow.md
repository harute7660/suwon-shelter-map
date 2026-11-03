# 팀 협업 방법

한 저장소를 공유하고 각자 Codespace 또는 로컬 개발 환경을 사용합니다.
각 환경에는 별도 DB가 생깁니다. 다른 팀원의 작업 환경이나 위치정보를 공유하지 않습니다.

## 처음 한 번

1. 저장소 소유자가 팀원을 `Settings → Collaborators`에서 초대합니다.
2. 이메일 대신 GitHub 계정명으로 확인하면 대상이 더 명확합니다. 초대받은 사람이 수락해야 합니다.
3. README의 본인 개인 브랜치를 선택해 각자 Codespace를 생성합니다.
4. 가능하면 main/develop에 직접 push 제한, PR 검토 1명과 CI 통과 규칙을 설정합니다.
   비공개 저장소의 보호 규칙 지원은 계정 플랜에 따라 다를 수 있습니다.

## 개인 작업 브랜치

| GitHub 계정 | 브랜치 | PR 대상 |
|---|---|---|
| harute7660 | personal/harute7660 | develop |
| Leeyewon2179 | personal/leeyewon2179 | develop |
| SiRang2327 | personal/sirang2327 | develop |

초대에 사용한 이메일은 저장소에 기록하지 않습니다. 브랜치는 계정 소유의 별도 저장소가 아니라
팀 저장소 안의 작업 공간입니다. 각자 본인 브랜치에서 작업하기로 약속하세요.

## 매 작업

본인 브랜치로 만든 Codespace에서는 이미 해당 브랜치가 선택되어 있습니다.
아래 `personal/leeyewon2179`는 예시이며 다른 팀원은 `personal/sirang2327`로 바꿉니다.
이전에 하던 작업은 먼저 commit한 뒤 develop의 최신 내용을 합치세요.

```bash
git switch personal/leeyewon2179
git pull --ff-only
git fetch origin
git merge origin/develop
# 기능 구현, 실행, 테스트
git add 수정한파일경로
git commit -m "feat: 대피소별 도보 경로 비교"
git push
```

GitHub에서 **base: develop**, **compare: personal/본인계정**으로 PR을 엽니다.
README의 계정별 PR 링크를 누르면 이 방향으로 비교 화면이 열립니다.
처음에는 변경사항이 없으므로 PR을 만들 수 없습니다. 실제 작업을 commit/push한 뒤 만드세요.
기능을 확인할 수 있는 작은 단위로 나누고, 한 명이 검토한 뒤 합칩니다.
팀 시연이 가능한 상태에서 develop → main PR로 반영합니다.

개인 브랜치를 계속 사용할 때는 PR을 **Create a merge commit**으로 합치고 브랜치를 삭제하지 않습니다.
합친 뒤 본인 브랜치에서 `git fetch origin`과 `git merge origin/develop`을 실행해 다음 작업을 시작합니다.
충돌이 나면 해당 파일을 담당자와 확인해 수정한 뒤 commit합니다. 강제 push로 덮어쓰지 마세요.
PR 대상과 검토는 팀 규칙이며, 자동 강제되는 브랜치 보호 규칙을 설정한 것은 아닙니다.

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
