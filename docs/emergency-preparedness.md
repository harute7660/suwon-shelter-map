# 행동요령 · 비상가방 시험 구현

- 브랜치: `feat/emergency-guide-bag`. 기존 지도와 시설 선택 UI 유지. 3D 지형 실험은 포함하지 않음.
- 지도 오른쪽 2D/3D 아래 두 버튼 → 네이티브 모달. ESC / 닫기 / 지도로 돌아가기, 키보드 초점 복원.
- 행동요령: 대피, 생존, 재난상황별 지침, 경보·연락, 부상·위생의 5개 항목.
- 비상가방: 12개 물품. 체크박스와 사용법 열기 버튼을 분리. 이름 클릭 → 사용 장면·사용법·직접 해보기·주의사항 카드.
- 체크 상태는 `shelter-map.emergency-bag.v1` 키로 현재 브라우저 localStorage에 저장. 서버 전송/개인정보 입력 없음. 저장 차단·용량 초과 시 현재 창에서만 유지된다고 알림. 브라우저 데이터 삭제나 다른 기기에는 이어지지 않음.
- 가정 비축품과 휴대 가방을 구분. 사용자별 수량, 약, 영유아·장애·반려동물 용품은 추가 조정 필요. 체크 완료는 안전 보장이나 실제 보유 검증을 뜻하지 않음.
- 이미지 12개는 built-in image_gen으로 생성한 설명용 예시. 원본을 변경하지 않고 웹 전송용 JPEG로 변환. 카드 열기 전에는 이미지 요청 없음. 생성 프롬프트: `docs/emergency-image-prompts.json`.
- 지도·경보·의료 현황을 실시간으로 판단하는 기능 및 오프라인 설치 기능은 이번 범위에 없음.

## 내용 근거 (2026-11-26 확인)

- [국민안전24 비상사태 행동요령](https://www.safekorea.go.kr/safekorea-kor/acts/nacts/action-guide.do?category=stateOfEmergency&menuSn=4)
- [국민안전24 비상대비 물자](https://safekorea.go.kr/safekorea-kor/acts/nacts/action-guide.do?category=preparationEmcSuply&menuSn=4)
- [도봉구 민방공 경보 행동요령](https://www.dobong.go.kr/Contents.asp?code=10010087&tab=3)
- [미시간주 비상용품 체크리스트](https://www.michigan.gov/miready/plan-ahead/emergency-preparedness-kit-checklist)
- [CDC 개인별 비상 준비물](https://www.cdc.gov/prepare-your-health/take-action/personal-needs.html)
- [미 기상청 비상용품 안내](https://www.weather.gov/media/ohx/PDF/SupplyListBrochure.pdf)

공식 자료를 한국의 휴대용 가방에 맞춰 요약하고 일상적인 장비 확인 과제를 덧붙임. 이미지는 공식 삽화나 의료 시범이 아님. 실제 상황에서는 당국·현장 지시가 우선. 화학사고와 공습의 대피 방향을 동일하게 안내하지 않음. 마스크를 가스 방호 수단으로 설명하지 않음.
