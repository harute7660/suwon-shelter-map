# 지역별 분포 3D 시험 화면

브랜치: `style/region-3d-contrast-preview`

- 시험 화면: http://127.0.0.1:8081/
- 기존 main 화면: http://127.0.0.1:8080/
- 위치 설정 화면에서 **위치 설정 없이 지역별 분포 보기 → 경기도 → 수원 검색 → 3D** 순서로 확인합니다.
- 기존 높이에 동일하게 3배를 적용했습니다. 수치 간 비율은 유지하며, 실제 지형·건물 높이가 아닙니다.
- 파랑 → 청록 → 옥색 → 연한 올리브 → 금색을 수치 순서로 보간합니다. 범례와 목록도 같은 척도를 사용합니다.
- 흰색 이름표와 경계선을 입체 면의 높이에 표시합니다. 좁은 화면에서는 겹치는 이름표를 생략하며 전체 값은 목록에서 확인합니다.
- 지역 선택, 동별 비교, 급수시설과 직선 500m 이내 대피소 조회는 기존 동작을 유지합니다.

## 독립 실행

기존 로컬 API·DB와 `suwon-shelter-map_default` 네트워크가 실행 중이어야 합니다.
이 프런트엔드 컨테이너는 기존 API와 DB를 재사용합니다. 이번 지도 시험 과정에서는 DB 초기화나 실제 TMAP 경로 호출을 하지 않았습니다.

저장소 루트에서 최초 실행:

```powershell
docker build -f frontend/Dockerfile.demo -t suwon-shelter-map-region-preview:local frontend
docker run -d --name suwon-shelter-map-region-preview --network suwon-shelter-map_default -p 127.0.0.1:8081:80 suwon-shelter-map-region-preview:local
```

이미 컨테이너가 있다면 `docker start suwon-shelter-map-region-preview`로 다시 켭니다.
코드를 수정한 뒤에는 이미지를 다시 빌드하고 시험 컨테이너만 교체해야 합니다.

시험 화면만 종료:

```powershell
docker stop suwon-shelter-map-region-preview
```

별도 포트에서 스타일을 비교하기 위한 실행 방법입니다. 8080의 main 화면과 기존 데이터는 유지합니다.

## 확인한 내용 (2026-11-17)

- 프런트엔드 29개 테스트 파일, 160개 테스트 통과. TypeScript·Vite 및 Docker 이미지 빌드 성공.
- `scripts/smoke.py`, `scripts/smoke_demo.py`로 시험 서버의 정적 파일·API·DB 연결 확인.
- 1280×850 PC, 390×844 모바일 화면에서 지역별 분포 확인. 2D/3D 전환과 수원 검색 확인.
- 급수시설 접근성에서 팔달구 선택 시 63곳 중 48곳, 실제 대피소 목록과 2D 지도 전환 확인.
- 입체 경계 데이터는 3D가 필요할 때만 생성하며, 같은 데이터의 화면 전환에서는 재사용합니다.
- 대구 중구처럼 작은 지역의 급수 비율을 3D로 볼 때 상단이 잘리던 문제를 수정했습니다. 실제 표시 높이를 바꾸지 않고, 영역 높이와 화면 여백에 따라 자동 확대 한도를 조정합니다. 비교 기준·시설 종류 변경 시에도 화면을 다시 맞춥니다.
- 기존 번들 크기 경고는 남아 있습니다. 실제 TMAP 호출과 야간 화면의 시각 검수는 이번 변경의 검증 범위에 포함하지 않았습니다.

![PC 시험 화면](images/region-3d-preview-desktop.jpg)

[모바일 시험 화면](images/region-3d-preview-mobile.jpg)

[작은 지역의 3D 상단 잘림 수정 확인](images/region-3d-small-region-fit.jpg)
