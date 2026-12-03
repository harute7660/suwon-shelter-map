# 경기대 3D 지형 시험

2026-11-24, 로컬 브랜치 `experiment/kyonggi-3d-terrain`. 정식 반영 전 시각 검토용.

- 기존 UI와 3D 버튼을 유지한다. 내 주변 모드의 3D에서 지형과 건물을 함께 표시하며, 2D로 돌아가면 지형과 음영을 끈다.
- Mapzen Terrain Tiles의 Terrarium DEM을 MapLibre `raster-dem` / `setTerrain`으로 연결했다. 지형 높이는 1배이며 카메라 기울기는 60도다.
- DEM은 3D를 켤 때 처음 추가한다. 별도 키나 패키지 추가는 없다. 인터넷 연결은 필요하다.
- 건물은 기존 OpenFreeMap `render_height`를 그대로 사용한다. 실제 건물 높이 누락이나 계단/옹벽 같은 작은 지형의 정확도는 보장하지 않는다.
- 지역별 분포의 통계용 높이에는 지형을 적용하지 않는다. 내 주변으로 돌아오면 기존 3D 상태를 복원한다.
- 이 PR은 기존 3D 버튼의 지형 전환만 포함한다. 로컬에만 남아 있던 발표용 경로 시연 변경은 포함하지 않는다.

## 확인

- TypeScript 검사와 Vite 빌드 통과. 기존 번들 크기 경고는 유지된다.
- PR에 포함할 코드만 별도로 내보내 TypeScript/Vite 빌드와 테스트 30개 파일 / 163개 통과. 로컬 발표용 추가 작업을 포함한 165개 결과와 구분한다.
- Chrome에서 경기대 등록시설 검색 → 3D 지형과 건물 표시 → 2D 복귀 → 3D 재진입 → 지역별 분포 → 내 주변 복귀 확인.
- 경기대 DEM 타일 HTTP 200 및 브라우저 Origin에 대한 CORS 응답 확인.
- Docker Compose web/api/db healthy. 기존 DB 볼륨을 유지했다.

## 미해결: 경사면에서 건물이 묻혀 보이는 현상

사용자가 경기대 주변에서 지형을 켜면 일부 건물이 지면에 묻혀 보인다고 보고했다. 건물별 재현과 보정은 아직 완료하지 않았다. 병합 전 확인이 필요한 초안이다.

설치된 MapLibre 6.16.0의 fill_extrusion.vertex.glsl은 건물 중심 좌표의 지형 고도를 지붕 높이에 더한다. 따라서 건물이 모두 해발 0m에 고정되는 구조는 아니다. 중심보다 높은 지면이 건물 가장자리에 있거나 원본 건물 높이가 낮게 제공되면 일부가 가려질 가능성이 있다. DEM 해상도와 건물 원본 높이, 투명도 영향을 실제 문제 지점에서 대조해야 원인을 확정할 수 있다. 임의의 공통 높이를 더하는 보정은 하지 않았다.

## 취소 시

이번 작업 전부터 README, 일몰 문서, MapView 및 경로 시연 파일 등에 미커밋 작업이 있었다. `git reset --hard`나 일괄 정리는 하지 않는다.
이번 지형 코드만 제거하려면 `terrain.ts`와 이 문서를 제거하고 MapView의 `setGroundTerrain` import/호출을 제거, 일반 3D 기울기 60을 기존 45로 되돌린다.
작업 시작 직전 MapView 원본은 로컬 `.git/terrain-preview-backup/MapView.tsx`에 보관했다. 이후 다른 수정이 없다면 이 파일로 복원할 수 있다.

## 자료

- https://maplibre.org/maplibre-gl-js/docs/examples/3d-terrain/
- https://registry.opendata.aws/terrain-tiles/
- https://github.com/tilezen/joerd/blob/master/docs/attribution.md
