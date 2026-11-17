# 구·동별 시설 분포 데이터

지역별 분포는 실제 행정동 경계와 저장된 전체 시설 좌표를 결합한 **정적 집계본**입니다.
현재 위치 반경 검색이나 가까운 50곳 목록을 지역 전체 통계로 사용하지 않습니다.
API 키를 추가하지 않고 최신 코드와 함께 실행할 수 있습니다.

## 경계 자료와 출처

- 경계 기준일: **2026-10-01**
- 원자료: 통계청 통계지리정보서비스(SGIS) 행정동 경계, 공공누리 제1유형
- 변경 이력·코드 보정 가공: [vuski/admdongkor](https://github.com/vuski/admdongkor)
- 고정 커밋: `d5d5a821c8de6cc337d47eeca604d7af76271c9b`
- [원본 GeoJSON](https://raw.githubusercontent.com/vuski/admdongkor/d5d5a821c8de6cc337d47eeca604d7af76271c9b/ver20261001/HangJeongDong_ver20261001.geojson)
- SHA-256: `843ece3a0b3429742cd4a1b699cc13987a88b5e5401f382e7fdaaa194ea5e605`
- [데이터 이용 조건](https://github.com/vuski/admdongkor/blob/d5d5a821c8de6cc337d47eeca604d7af76271c9b/LICENSE-DATA): 가공 데이터 CC BY 4.0, SGIS 출처표시 유지
- 위 이용 조건을 `frontend/public/data/regions/LICENSE-DATA.txt`에 보존했습니다.

경계 데이터와 소프트웨어의 라이선스는 별개입니다. 이 저장소는 SGIS에서 직접 발급받은
최신 원본이라는 뜻이 아니라, 위 공개 프로젝트가 기준일별로 가공한 경계를 사용합니다.
**법정동이 아닌 행정동** 기준이며 읍·면도 포함합니다.

## 집계 과정

1. 기존 `backend/public_data`의 대피소·급수시설·상가정보 압축본을 SHA-256 검증 후 읽습니다.
2. 원본 경계에 시설 좌표가 포함되는지를 Shapely 공간 인덱스로 판정합니다.
   같은 경계선의 여러 구역에 걸리면 코드가 가장 작은 구역에 한 번만 집계합니다.
3. 행정동 집계를 시·군·구별로 합산합니다. 시·군·구 경계는 같은 행정동 원본을 합쳐 만듭니다.
4. PyProj로 EPSG:5179에 변환해 참고용 면적을 계산합니다. 화면에서는 면적당 시설 수 대신 아래의 급수시설 접근 비율을 사용합니다.
5. **표시용 경계만** 시·군·구 80m, 행정동 25m 허용오차로 단순화한 뒤 WGS84로 저장합니다.
   집계와 면적은 단순화 전 원본 기준입니다. 지도용 경계를 측량·법적 경계 확인에 쓰면 안 됩니다.

전체 207,585개 시설 중 207,478개가 경계와 일치했습니다. 경계 밖 좌표 107개는
가장 가까운 지역으로 추정하지 않고 제외했습니다. 경계 밖은 좌표 오류나 경계 자료의 차이 등
여러 원인이 가능하며, 실제로 시설이 없다는 뜻이 아닙니다.

| 시설 | 입력 | 집계 | 경계 밖 제외 |
|---|---:|---:|---:|
| 민방위 대피소 | 17,233 | 17,229 | 4 |
| 비상급수시설 | 3,290 | 3,290 | 0 |
| 주유소 | 12,498 | 12,497 | 1 |
| 편의점 | 56,568 | 56,535 | 33 |
| 마트·슈퍼 | 64,757 | 64,693 | 64 |
| 약국 | 24,703 | 24,701 | 2 |
| 병원·의원 | 28,536 | 28,533 | 3 |

256개 시·군·구와 3,559개 읍·면·동을 담았습니다. 기준은 시설의 등록 위치이며
현재 개방 여부, 음용 가능 여부, 수용 여력, 실제 접근성, 안전도를 평가하는 수치가 아닙니다.
원본 급수시설 등록정보는 수정하지 않고 위치에 따른 시설 수만 별도로 집계했습니다.
각 시설 원천의 이용 조건은 기존 `backend/public_data/README.md`와 manifest를 따릅니다.

## 급수시설 500m 이내 대피소 비율

**해당 지역에 배정된 대피소 중, 등록 급수시설이 직선 500m 이내에 하나 이상 있는 대피소의 비율**입니다.
분모는 그 지역의 `counts.shelter`, 분자는 조건에 맞는 대피소 수입니다.
급수시설이 여러 곳 있어도 같은 대피소는 한 번만 셉니다.

- 전국 3,290개 급수시설을 모두 비교하므로 다른 구·동에 있는 급수시설도 포함합니다.
- 원본 위경도와 하버사인 거리(지구 반지름 6,371,008.8m, Turf 기준)를 사용합니다.
  반올림하지 않은 거리로 `500m 이하`를 판정하고 원래 정밀도의 거리를 저장합니다.
- 각 대피소의 최근접 급수시설 정보를 함께 저장합니다. 거리가 같으면 급수시설 ID순으로 고릅니다.
- 행정경계 밖 대피소 4곳은 기존 지역 집계와 동일하게 제외합니다. 제외된 원본 ID는 빌드 보고서에 남깁니다.
- 대피소가 없는 지역은 분자·분모를 모두 0으로 보존합니다. 비율을 0%로 단정하지 않고 대피소 없음으로 표시합니다.
- 이 수치는 등록 좌표 간 거리입니다. 음용수·생활용수 구분, 현재 개방·급수 여부, 실제 도보 경로는 반영하지 않습니다.

현재 원천 데이터 기준 전국 집계는 **5,283 / 17,229곳**입니다.

| 지역 | 500m 이내 급수시설이 있는 대피소 | 전체 대피소 |
|---|---:|---:|
| 수원시 장안구 | 44 | 59 |
| 수원시 권선구 | 47 | 78 |
| 수원시 팔달구 | 48 | 63 |
| 수원시 영통구 | 60 | 82 |
| 장안구 연무동 | 6 | 6 |

지역을 선택하면 이 조건에 맞는 대피소의 전체 목록을 구별 파일에서 가져옵니다.
현재 위치 반경 검색이나 조회 건수 제한을 이 목록에 적용하지 않습니다.

## 파일 구조

- `frontend/public/data/regions/index.json`: 전국 시·군·구 경계·집계
- `frontend/public/data/regions/dongs/{시군구코드}.json`: 선택한 시·군·구의 읍·면·동만 로드
- `frontend/public/data/regions/water-access/{시군구코드}.json`: 조건에 맞는 대피소 Point 목록, 0곳인 구도 빈 파일 생성
- `frontend/public/data/regions/build-report.json`: 검증 수치, 제외 샘플, 입력 해시
- 각 GeoJSON의 `meta`: 경계 기준일, 원천 수집일·출처, 전체 집계·제외 수
- 각 Feature의 `properties`: `code`, `name`, `parent_code`, `parent_name`, `province`,
  `area_km2`, `center`(경도·위도), `counts`, `children_count`, `water_access`
- `counts`는 `shelter`, `water`, `fuel`, `convenience`, `supermarket`, `pharmacy`, `hospital` 정수입니다.
- `water_access`는 `{nearby_shelters, total_shelters}`입니다. 같은 동의 분모는 `counts.shelter`와 같습니다.
- 대피소 Point의 `properties`: 원본 `id`, `name`, `address`, `dong_code`, `district_code`,
  `nearest_water_id`, `nearest_water_name`, `nearest_water_address`, `water_distance_m`.
  좌표는 원본 대피소 위경도를 그대로 사용합니다.
- Point 목록의 `meta`: `schema_version: 1`, `radius_m: 500`, `distance_method: "haversine"`,
  `earth_radius_m`, `district_code`, `total_shelters`, `nearby_shelters`, 생성 시각과 원천 출처.

이 집계는 저장소의 공공데이터 초기본을 기준으로 합니다. 사용자가 로컬 DB에 시설을 추가하거나
API로 갱신해도 정적 집계가 자동으로 바뀌지는 않습니다. 데이터 갱신 PR에서 원천 압축본과
이 집계본을 함께 갱신해야 합니다. 새 경계 버전은 원본 코드 체계·해시·라이선스부터 검토합니다.

## 재생성 및 검증

일반 실행에는 별도 의존성이 없습니다. 재생성 담당자만 별도의 Python 환경에
`scripts/requirements-regions.txt`를 설치합니다.

```powershell
python -m pip install -r scripts/requirements-regions.txt
python scripts/build_regions.py C:\path\to\HangJeongDong_ver20261001.geojson
python scripts/test_build_regions.py
```

원본 경계와 세 시설 압축본의 해시가 다르면 빌드는 중단됩니다. 임의로 해시 검증을 제거하지 마세요.
원본 경계 파일은 약 34.7MB라서 Git에 중복 저장하지 않으며 위 고정 URL에서 받을 수 있습니다.
빌드는 원천 수집일을 현재 시간으로 바꾸지 않습니다. `generated_at`만 집계 실행 시각입니다.

검증은 경계선 중복 집계 방지, 구멍·영역 밖 좌표 제외, 모든 시·군·구와 행정동의 개수 합계,
전체 입력 대비 집계·제외 수 합계, 유효 도형·좌표, 수원 4개 구와 연무동의 실제 데이터를 확인합니다.
급수시설 비교에는 500m 경계의 포함·초과 제외, 지역 밖 급수시설, 여러 급수시설의 중복 집계 방지,
빈 입력과 배치 경계도 검증합니다. 생성된 모든 대피소 좌표·거리와 원본을 대조하고,
전체 원천으로 다시 계산한 대피소 ID 집합이 지역별 분자와 Point 목록에 정확히 일치하는지 확인합니다.
