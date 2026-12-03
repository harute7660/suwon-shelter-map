# 대피소 찾기 · Android

Android 8.0(API 26) 이상에서 설치하는 오프라인 우선 앱입니다. APK 안에 모바일 화면, 지도와 시설 수집본, 행동요령, 체크리스트, 생존 수칙과 그림을 함께 넣습니다. 최신 Android System WebView를 권장합니다.

## 설치와 사용

1. 팀에서 빌드한 `suwon-shelter-offline.apk`를 테스트 단말에 복사하고 파일 앱에서 엽니다. 개발 장비에서는 `adb install -r 경로/suwon-shelter-offline.apk`로도 설치할 수 있습니다.
2. 통신을 끄고 앱을 열면 ‘오프라인 상태입니다!’ 안내가 나옵니다. ‘지도 보기’를 누르고 장소·주소·행정구역을 검색하거나 ‘기기 위치’를 선택하세요. 기기 위치를 사용할 때만 Android 위치 권한을 요청합니다. 실내에서 GPS가 잡히지 않으면 지도를 눌러 위치를 정할 수 있습니다.
3. 준비물 체크는 이 앱 안에 저장됩니다. 같은 서명으로 앱을 업데이트하면 유지되며 앱 데이터 삭제나 제거 시 초기화됩니다.
4. 인터넷 연결이 확인되면 링크를 누른 시점에 기기의 브라우저 또는 해당 서비스 앱을 엽니다. 쿠팡 상품, 공식 출처와 외부 지도는 연결이 필요합니다. 시설 수집일은 앱의 자료 안내를 확인하세요.

직접 선택한 행정구역과 검색 반경, 시설 필터는 다음 실행 때 복원됩니다. GPS나 지도에서 찍은 좌표는 해당 실행에서만 사용합니다. 지도 아래에는 검색 결과 중 몇 곳이 핀으로 표시됐는지 나옵니다. 목록에서 다른 시설을 선택하면 그 위치도 지도에서 볼 수 있습니다. 대피소에서 직선 500m 안에 등록된 급수시설이 있으면 가장 가까운 곳과의 직선거리를 점선으로 표시합니다.

전국 도로와 건물은 APK에 포함된 OpenStreetMap 벡터 타일에서 불러옵니다. 3D를 켜면 등록 높이나 층수로 건물을 세우고 용도에 따라 색을 칠합니다. 높이와 층수 모두 없으면 5m로 표시합니다. ‘지역별 분포’에서도 구·동별 시설 수와 급수시설 500m 이내 대피소 비율을 오프라인으로 비교할 수 있습니다. 장소 검색 범위는 내장 시설 자료의 명칭·주소, 수록된 지명과 행정구역입니다.

## 직접 빌드하기

JDK 17 이상, Python 3.10 이상, 프로젝트에서 사용하는 Node.js와 Android SDK Platform 35 이상 및 Build Tools 35 이상이 필요합니다. `ANDROID_HOME`이 SDK 위치를 가리키게 설정합니다. Android Studio 기본 SDK 폴더도 자동으로 찾습니다.

```sh
cd frontend
npm ci
cd ..
python scripts/offline_tiles/build.py south-korea.osm.pbf planetiler.jar south-korea.mbtiles
python scripts/build_android.py --basemap south-korea.mbtiles
```

결과는 `android/build/outputs/apk/debug/suwon-shelter-offline.apk`에 생성됩니다. 빌드는 저장소의 공개 시설 수집본 해시와 건수를 확인하고 모바일용 데이터를 구성한 뒤 Android SDK의 AAPT2, D8, zipalign, apksigner로 APK를 빌드하고 서명을 검증합니다. 이미 생성한 모바일 파일은 `--assets frontend/mobile/dist`로 재사용할 수 있습니다.

지도 생성에는 JDK 21 이상, Python 3.11 이상, [Geofabrik 대한민국 원본](https://download.geofabrik.de/asia/south-korea.html)과 [Planetiler 0.11.1](https://github.com/onthegomap/planetiler/releases/tag/v0.11.1)이 필요합니다. 생성기는 두 파일의 해시를 검사합니다. 새 날짜의 OSM 원본을 쓸 때는 확인한 SHA-256을 `--source-sha256`으로 전달하세요. 준비된 MBTiles가 있으면 지도 생성 단계는 건너뛸 수 있습니다. 웹 미리보기는 `python scripts/package_mobile_web.py --basemap south-korea.mbtiles` 뒤 `python scripts/serve_mobile.py`로 엽니다.

배포된 전체 지도 웹사이트는 APK 빌드 시 `--online-url`로 연결합니다. 시설 자료와 지도를 갱신하려면 APK를 다시 빌드합니다.

## 검증과 서명

오프라인 검증은 처음 설치한 테스트 단말에서 비행기 모드를 켜고 Wi-Fi도 끈 뒤 시작합니다. 지도에서 시설 거리와 주소, 장비 그림 및 체크 상태를 확인하고 앱을 완전히 종료한 다음 다시 열어 기록을 확인하세요. 네트워크를 복구한 뒤 체크리스트의 쿠팡 링크를 눌러 외부 앱으로 전환되는지 확인합니다.

스크립트가 생성한 개발용 키는 `android/build/debug.keystore`에 보관되며 Git 추적 대상에서 제외됩니다. 팀 테스트용 APK입니다. 스토어 배포 시에는 별도 배포 키와 스토어 정책에 맞는 빌드 절차가 필요합니다.
