# 상황별 행동요령과 비상가방

- 지도 오른쪽 2D/3D 아래 두 버튼 → 네이티브 모달. ESC / 닫기 / 지도로 돌아가기, 키보드 초점 복원.
- 행동요령 19종을 ‘공격·긴급 구조’, ‘피란·돌봄’, ‘장기 생활·귀가’로 나눴다. 아파트 화재, 지하 대피소 침수, 지하철 운행 중단, 핵 경보·방사선 비상에는 각각 별도 카드가 있다. 현장 지시와 경보 종류에 따라 대피 장소가 달라질 수 있어 카드별로 공식 출처를 연결한다.
- 성인 1인 실내 대피를 가정해 가까운 대피소에 들고 갈 소형(15~20 L)과 2~3일 생활을 준비하는 확장형(30~40 L)을 제시한다. 용량은 포장 예시로, 계절·의료 보조기기·부피·운반 능력에 따라 조정한다. 출발용 식수와 집에 비축하거나 보급받을 물의 양을 구분한다. 두 구성은 실제 보유 물품의 체크 기록을 공유하고 진행률은 선택한 구성으로 계산한다.
- 비상가방은 물품 이름을 누르면 장비 픽셀툰과 준비 방법, 사용법, 주의사항이 열린다. ‘보호·수리 도구’에는 접이식 멀티툴, 작업용 장갑, 천 보수테이프가 있다.
- 생존 수칙에서 나침반의 진행 화살표를 돌려 보고, 종이지도와 대조하는 법, 지역별 AM/FM 수신, 식수 확보·처리, 119에 위치 전달, 젖은 뒤 보온 방법을 확인할 수 있다. 지역 대피 지시와 집결지의 통행 안내를 우선한다.
- 행동요령의 세 분류는 글자·아이콘·선택 표시로 구분한다. 공습, 드론, 포격, 정전·단수, 부상자 구조 카드에서 ‘러시아·우크라이나 전쟁 사례 보기’를 누르면 유엔 보고서의 해당 시점과 국내에서 주의할 점을 확인할 수 있다. 공습과 드론 카드에는 민간인 행동을 설명하는 두 컷 픽셀툰이 있다.
- 체크 상태는 `shelter-map.emergency-bag.v1` 키로 현재 브라우저 localStorage에 저장. 서버 전송/개인정보 입력 없음. 저장 차단·용량 초과 시 현재 창에서만 유지된다고 알림. 브라우저 데이터 삭제나 다른 기기에는 이어지지 않음.
- 가정 비축품과 휴대 가방을 구분. 사용자별 수량, 약, 영유아·장애·반려동물 용품은 추가 조정 필요. 체크 완료는 안전 보장이나 실제 보유 검증을 뜻하지 않음.
- 목록은 작은 WebP(144×96)를 필요할 때 읽고 상세 화면은 480×320 WebP를 쓴다. 원본과 프롬프트는 저장소에 둔다. 쿠팡 상품 링크는 별도 창에서 열고, 오프라인 상태에서는 안내 문구를 표시한다. 복용약과 서류에는 각각 빈 파우치 예시를 연결한다.
- 지도·경보·의료 현황을 실시간으로 판단하는 기능 및 오프라인 설치 기능은 이번 범위에 없음.

## 카드 추가와 수정

- **행동요령**은 `civilianGuides.ts`, `displacementGuides.ts`, `householdGuides.ts`의 해당 분류에 추가한다. **생존 수칙**은 `survivalSkillContent.ts`에 주제와 출처를 추가하면 메뉴와 본문에 함께 표시된다. 이 파일들은 모두 `frontend/src/features/preparedness/`에 있다.
- **비상가방**은 같은 폴더의 `evacuationBag.ts`에 물품과 소형 구성 포함 여부를, `bagProducts.ts`에 해당 품목의 쿠팡 상품번호와 표시 이름을 넣는다. `frontend/public/images/emergency/<id>.jpg`에 그림을 넣고 `python scripts/build_bag_images.py`로 WebP 두 크기를 생성한다. 프롬프트는 `docs/emergency-image-prompts.json`에 기록한다. 이름이나 설명을 수정할 때 기존 `id`를 유지하면 사용자의 체크 기록이 이어진다.

## 내용 근거

비상가방의 ‘상황별 추가 준비물’은 두 가방에서 공통으로 쓰며 별도로 체크한다. [센서스튜디오 영상](https://youtu.be/ehQEvkWKAIE)의 한국어 자막에서 가족사진·보호자 연락카드(3분대), 나침반(6분대), 세면용품·수건과 침낭·단열매트(7분대)를 확인했다. [리투아니아 재난대비 포털 LT72](https://lt72.lt/isvykimo-krepsys/?lang=en)와 [보건부 비상건강상황센터의 72시간 가방 안내](https://essc.lrv.lt/lt/naujienos/ka-svarbu-tureti-72-valandu-isvykimo-krepsyje-rekomendacijos-gyventojams/)를 대조해 해당하는 이용자가 고를 수 있게 구성했다. 여분 안경과 아이가 익숙한 장난감·책은 LT72 목록에서 추가했다.

- [국민안전24 비상사태 행동요령](https://www.safekorea.go.kr/safekorea-kor/acts/nacts/action-guide.do?category=stateOfEmergency&menuSn=4)
- [유엔 인권감시단 2026년 10월 우크라이나 민간인 보호 보고서](https://ukraine.ohchr.org/en/Protection-of-Civilians-in-Armed-Conflict-October-2026)
- [KBS 전국 라디오 주파수](https://radio.kbs.co.kr/frequency.html)
- [CDC 비상 식수 지침](https://www.cdc.gov/water-emergency/about/index.html)
- [국민안전24 비상대비 물자](https://safekorea.go.kr/safekorea-kor/acts/nacts/action-guide.do?category=preparationEmcSuply&menuSn=4)
- [국제적십자위원회 포격 시 민간인 보호 안내](https://www.icrc.org/en/where-we-work/europe-central-asia/ukraine/help-useful-information-affected-people)
- [폴란드 경찰 드론 잔해 발견 시 행동요령](https://mazowiecka.policja.gov.pl/ra/aktualnosci/aktualnosci/121298,Komunikat.html)
- [리투아니아 국방부 민간인 위기 대응 안내 17쪽](https://kam.lt/wp-content/uploads/2025/04/Jeikrizearbakaraskaipelgtisanglukalba.pdf#page=17)
- [도봉구 민방공 경보 행동요령](https://www.dobong.go.kr/Contents.asp?code=10010087&tab=3)
- [미시간주 비상용품 체크리스트](https://www.michigan.gov/miready/plan-ahead/emergency-preparedness-kit-checklist)
- [CDC 개인별 비상 준비물](https://www.cdc.gov/prepare-your-health/take-action/personal-needs.html)
- [미 기상청 비상용품 안내](https://www.weather.gov/media/ohx/PDF/SupplyListBrochure.pdf)

공식 자료를 한국의 휴대용 가방에 맞춰 요약하고 일상적인 장비 확인 과제를 덧붙임. 이미지는 공식 삽화나 의료 시범이 아님. 실제 상황에서는 당국·현장 지시가 우선. 화학사고와 공습의 대피 방향을 동일하게 안내하지 않음. 마스크를 가스 방호 수단으로 설명하지 않음.
