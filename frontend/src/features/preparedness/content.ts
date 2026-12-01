export const SOURCES = {
  civil: { label: '국민안전24 · 비상사태 행동요령', url: 'https://www.safekorea.go.kr/safekorea-kor/acts/nacts/action-guide.do?category=stateOfEmergency&menuSn=4' },
  supplies: { label: '국민안전24 · 비상대비 물자', url: 'https://safekorea.go.kr/safekorea-kor/acts/nacts/action-guide.do?category=preparationEmcSuply&menuSn=4' },
  alarms: { label: '도봉구 · 민방공 경보 행동요령', url: 'https://www.dobong.go.kr/Contents.asp?code=10010087&tab=3' },
  kit: { label: '미시간주 · 비상용품 체크리스트', url: 'https://www.michigan.gov/miready/plan-ahead/emergency-preparedness-kit-checklist' },
  health: { label: 'CDC · 개인별 비상 준비물', url: 'https://www.cdc.gov/prepare-your-health/take-action/personal-needs.html' },
  power: { label: '미 기상청 · 비상용품 안내', url: 'https://www.weather.gov/media/ohx/PDF/SupplyListBrochure.pdf' },
} as const;
export type SourceId = keyof typeof SOURCES;
export type Guide = { id: string; title: string; subtitle: string; steps: { title: string; text: string }[]; caution: string; sources: SourceId[] };
export const GUIDES: Guide[] = [
  { id: 'evacuate', title: '대피요령', subtitle: '공습경보가 울렸을 때', steps: [
    { title: '가까운 대피 장소로 이동', text: '공습경보 시 가까운 민방위 대피소나 안전한 지하시설로 이동하세요. 먼 목적지까지 이동하려고 대피를 늦추지 마세요.' },
    { title: '계단으로, 질서 있게', text: '엘리베이터 대신 계단을 이용하고, 유리창에서 떨어지세요. 어린이와 이동이 어려운 사람을 함께 도와주세요.' },
    { title: '대피 후 안내 듣기', text: '조용해졌다는 이유만으로 밖으로 나가지 말고, 공식 방송과 현장 안내를 확인하세요.' },
  ], caution: '화학사고·화재·침수에는 대피 방법이 다릅니다. 지하 대피가 모든 상황에 맞는 것은 아닙니다.', sources: ['civil', 'alarms'] },
  { id: 'survive', title: '생존요령', subtitle: '대피한 뒤 물·체온·전력 챙기기', steps: [
    { title: '식수와 먹을 것 확인', text: '밀봉된 생수와 바로 먹을 수 있는 식품을 준비하세요. 급수시설 표시만으로 음용 가능 여부를 판단하지 마세요.' },
    { title: '체온과 위생 유지', text: '담요와 여벌 옷으로 몸을 따뜻하게 유지하고, 식사 전과 화장실 사용 후 손을 씻으세요.' },
    { title: '불 대신 조명, 통신은 간결하게', text: '정전에는 손전등을 사용하세요. 휴대전화 충전 상태를 확인하고 필요한 연락과 정보 확인에 우선 사용하세요.' },
  ], caution: '집에 비축할 물자와 직접 메고 이동할 비상가방은 구분하세요. 가방은 실제로 들어 보고 무게를 조정하세요.', sources: ['supplies', 'health', 'power'] },
  { id: 'hazards', title: '재난상황별 지침', subtitle: '위험 종류에 따라 다르게 행동하기', steps: [
    { title: '화재·붕괴 위험', text: '연기와 파손된 구조물에 접근하지 말고 안전한 곳에서 119에 알리세요. 통제된 구역이나 손상된 건물에 들어가지 마세요.' },
    { title: '화학물질·화생방 경보', text: '오염 지역에 접근하지 말고 당국의 실내 대피·이동 지시를 따르세요. 실내 대피 지시가 있으면 창문을 닫고 외부 공기 유입을 줄이세요.' },
    { title: '핵·방사선 관련 경보', text: '공식 경보에서 안내하는 건물 내부 또는 지하시설로 신속히 대피하세요. 이후 밖으로 나갈 시점은 당국의 안내를 따르세요.' },
  ], caution: '일반 마스크는 유독가스 방호 장비가 아닙니다. 냄새나 눈에 보이는 상태만으로 안전을 판단하지 마세요.', sources: ['civil', 'alarms'] },
  { id: 'contact', title: '경보 확인·가족 연락', subtitle: '확인된 정보와 짧은 연락', steps: [
    { title: '경보의 종류와 대상 지역 확인', text: '재난문자·공식 방송의 지역과 행동 지침을 먼저 읽으세요. 출처가 불분명한 게시물은 사실로 전달하지 마세요.' },
    { title: '연락할 내용 미리 정하기', text: '안전한 곳에서 현재 위치·상태·다음 연락 계획을 짧게 전하세요. 연락처와 만날 장소는 평소 종이에도 적어 두세요.' },
    { title: '통신이 어려우면 방송 확인', text: '휴대용 라디오와 현장 안내방송으로 공지사항을 확인하세요. 경보 해제 전에는 임의로 이동하지 마세요.' },
  ], caution: '이 화면은 행동요령 안내입니다. 실시간 경보나 공식 대피 명령을 발령하는 서비스는 아닙니다.', sources: ['alarms', 'kit'] },
  { id: 'health', title: '부상·위생 관리', subtitle: '도움을 요청하고 악화를 막기', steps: [
    { title: '현장 안전부터 확인', text: '위험한 장소에 무리하게 들어가지 마세요. 부상자가 있으면 119에 위치와 상태를 알리고 안내를 따르세요.' },
    { title: '개인 약과 기본 구급품', text: '평소 복용약·처방 정보와 거즈·밴드·일회용 장갑을 챙기세요. 약은 임의로 나눠 먹거나 복용량을 바꾸지 마세요.' },
    { title: '깨끗한 손과 개인용품', text: '가능하면 비누와 깨끗한 물로 손을 씻으세요. 개인 위생용품을 구분하고 오염된 음식이나 물은 피하세요.' },
  ], caution: '심한 출혈·호흡곤란·의식 저하는 즉시 구조 요청이 필요합니다. 이 안내는 전문 응급처치 교육을 대신하지 않습니다.', sources: ['civil', 'health'] },
];

export type BagItem = { id: string; name: string; group: string; pack: string; scene: string; steps: string[]; task: string; caution: string; sources: SourceId[] };
export const BAG_ITEMS: BagItem[] = [
  { id: 'water', name: '밀봉 생수', group: '물·식량', pack: '휴대 가능한 생수 · 가족 수에 맞게', scene: '대피 장소에서 밀봉 생수를 여는 모습', steps: ['병의 밀봉 상태와 소비기한을 확인하세요.', '마신 뒤에는 뚜껑을 닫고 오염되지 않게 보관하세요.', '가정 비축량은 별도로 준비하고, 가방 무게를 직접 확인하세요.'], task: '가방을 멘 상태로 물의 무게를 확인하기', caution: '급수시설의 생활용수는 식수와 다릅니다. 음용 가능 안내를 확인하세요.', sources: ['supplies', 'kit'] },
  { id: 'food', name: '바로 먹는 비상식량', group: '물·식량', pack: '에너지바 · 간편식 · 쉽게 여는 통조림', scene: '대피 장소에서 조리 없이 간편식을 먹는 모습', steps: ['가열하거나 물을 붓지 않아도 먹을 수 있는 식품을 고르세요.', '포장 손상·소비기한·알레르기 성분을 확인하세요.', '캔을 고르면 손으로 열 수 있는지, 도구가 필요한지 확인하세요.'], task: '내가 먹을 수 있는 식품인지 성분표 확인하기', caution: '영유아식·식이 제한이 있으면 별도 준비가 필요합니다.', sources: ['supplies', 'health'] },
  { id: 'light', name: '손전등·헤드램프', group: '조명·통신', pack: '조명 1개 · 맞는 규격의 여분 전지', scene: '헤드램프로 어두운 계단의 발밑을 밝히는 모습', steps: ['미리 켜 보고 전지나 충전 상태를 확인하세요.', '어두운 곳에서는 발밑과 진행 방향을 비추세요.', '헤드램프는 머리에 맞게 고정하고 다른 사람의 눈을 직접 비추지 마세요.'], task: '어두운 실내에서 전원을 켜 보고 전지 규격 확인하기', caution: '가스 누출 가능성이 있는 곳에서 촛불이나 성냥을 켜지 마세요.', sources: ['supplies', 'kit'] },
  { id: 'radio', name: '휴대용 라디오', group: '조명·통신', pack: 'AM/FM 수신기 · 여분 전지', scene: '휴대용 라디오의 주파수를 맞추는 모습', steps: ['평소 사용하는 지역 방송을 잡아 수신을 확인하세요.', '전원을 켜고 안테나와 주파수를 조절하세요.', '휴대전화 통신이 어려울 때 공식 안내방송을 확인하세요.'], task: '실제로 수신되는 방송 하나 찾아 두기', caution: '수신 상태는 장소에 따라 달라집니다. 수신을 위해 위험 구역으로 이동하지 마세요.', sources: ['alarms', 'supplies'] },
  { id: 'power', name: '보조배터리·케이블', group: '조명·통신', pack: '충전된 배터리 · 휴대전화에 맞는 케이블', scene: '케이블로 보조배터리와 휴대전화를 연결하는 모습', steps: ['휴대전화와 연결해 실제로 충전되는지 확인하세요.', '배터리 잔량을 주기적으로 확인하고 충전하세요.', '물기와 과열을 피하고 케이블과 함께 보관하세요.'], task: '내 휴대전화에 연결해 충전 표시 확인하기', caution: '부풀거나 파손된 배터리는 사용하지 마세요. 보조배터리가 통신망을 복구해 주지는 않습니다.', sources: ['power'] },
  { id: 'first-aid', name: '기본 구급품', group: '건강·보온', pack: '멸균 거즈 · 밴드 · 일회용 장갑', scene: '깨끗한 거즈와 밴드를 팔에 대 보는 연습 모습', steps: ['개별 포장과 사용기한을 확인하세요.', '손을 깨끗이 하고 제품 설명에 따라 사용하세요.', '심한 출혈이나 큰 상처는 119에 연락하고 안내를 따르세요.'], task: '가방에서 구급품 위치와 개봉 방법 확인하기', caution: '그림은 사용 예시입니다. 심한 부상은 카드만 보고 직접 치료하려 하지 마세요.', sources: ['health'] },
  { id: 'medicine', name: '개인 복용약·처방 정보', group: '건강·보온', pack: '평소 복용약 · 처방 정보 · 필요한 안경', scene: '원래 포장된 약과 처방 정보를 파우치에 넣는 모습', steps: ['자신에게 필요한 약과 분량을 의료진·약사와 확인하세요.', '약 이름을 확인할 수 있게 원래 포장과 처방 정보를 함께 보관하세요.', '보관 온도와 사용기한을 확인하세요.'], task: '나에게 필요한 약·의료용품이 있는지 확인하기', caution: '복용약이 없다면 해당 없음으로 체크해도 됩니다. 냉장 약은 별도 보관 계획이 필요합니다.', sources: ['health'] },
  { id: 'warmth', name: '보온 담요·여벌 옷', group: '건강·보온', pack: '가벼운 담요 · 양말 · 계절에 맞는 옷', scene: '대피 장소에서 몸에 보온 담요를 두르는 모습', steps: ['담요를 펼쳐 어깨와 몸통을 감싸세요.', '코와 입을 덮지 말고 얼굴은 드러내 두세요.', '젖은 옷을 갈아입을 수 있도록 마른 옷을 방수 포장하세요.'], task: '담요를 직접 펼치고 다시 접어 넣기', caution: '담요는 난방을 대신하지 않습니다. 불꽃이나 열원 가까이에 두지 마세요.', sources: ['supplies', 'kit'] },
  { id: 'mask', name: '먼지용 마스크', group: '위생·보호', pack: '얼굴에 맞는 보건용 마스크 · 여분', scene: '일반적인 먼지 환경에서 마스크 코 부분을 맞추는 모습', steps: ['제품 설명에 따라 코와 입을 모두 덮으세요.', '코 부분과 끈을 조절해 얼굴에 맞추세요.', '젖거나 오염되면 새것으로 교체하세요.'], task: '착용 방법과 내 얼굴에 맞는 크기 확인하기', caution: '일반·보건용 마스크는 유독가스나 화학무기 방호용이 아닙니다. 위험 지역에 들어가지 마세요.', sources: ['civil', 'supplies'] },
  { id: 'hygiene', name: '개인 위생용품', group: '위생·보호', pack: '비누 · 휴지 · 물티슈 · 생리용품 · 봉투', scene: '비누와 깨끗한 물로 손을 씻는 모습', steps: ['식사 전과 화장실 사용 후 손을 씻으세요.', '각자의 위생용품을 따로 보관하세요.', '사용한 물품은 봉투에 모아 현장 처리 안내를 따르세요.'], task: '개인적으로 필요한 위생용품까지 파우치에 담기', caution: '물티슈만으로 모든 오염이 제거되는 것은 아닙니다.', sources: ['health', 'kit'] },
  { id: 'whistle', name: '호루라기', group: '구조·연락', pack: '쉽게 꺼낼 수 있는 호루라기', scene: '안전한 장소에서 호루라기로 구조자에게 위치를 알리는 모습', steps: ['입으로 불어 소리가 나는지 평소 확인하세요.', '가방 바깥 주머니처럼 쉽게 꺼낼 곳에 보관하세요.', '도움이 필요할 때 소리로 자신의 위치를 알리세요.'], task: '가방을 멘 채 호루라기를 꺼내 보기', caution: '다른 사람의 귀 가까이에서 불지 마세요. 현장 구조대의 안내를 따르세요.', sources: ['kit'] },
  { id: 'documents', name: '연락처·신분증 사본·현금', group: '구조·연락', pack: '종이 연락처 · 필요한 사본 · 소액 현금', scene: '연락처와 신분증 사본을 방수 지퍼백에 넣는 모습', steps: ['가족 연락처와 만날 장소를 종이에 적으세요.', '필요한 신분증 사본과 소액 현금을 방수 파우치에 넣으세요.', '연락처가 바뀌면 종이도 함께 수정하세요.'], task: '휴대전화 없이 가족 연락처를 찾을 수 있는지 확인하기', caution: '실제 개인정보나 처방 정보를 이 사이트에 입력할 필요는 없습니다.', sources: ['kit', 'alarms'] },
];
export const BAG_GROUPS = [...new Set(BAG_ITEMS.map(item => item.group))];
