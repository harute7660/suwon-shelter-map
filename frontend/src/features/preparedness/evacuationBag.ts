import type { SourceId } from './content';

export const BAG_SOURCES = {
  sensorBag: { label: '센서스튜디오 · 72시간 생존가방 영상', url: 'https://youtu.be/ehQEvkWKAIE' },
  lt72Kit: { label: '리투아니아 재난대비 포털 LT72 · 대피가방 목록', url: 'https://lt72.lt/isvykimo-krepsys/?lang=en' },
  ltHealthKit: { label: '리투아니아 보건부 비상건강상황센터 · 72시간 가방', url: 'https://essc.lrv.lt/lt/naujienos/ka-svarbu-tureti-72-valandu-isvykimo-krepsyje-rekomendacijos-gyventojams/' },
  koreaGoBag: { label: '행정안전부 · 2026 비상시 국민행동요령, 생존배낭 꾸리기(7쪽)', url: 'https://www.mois.go.kr/ebook/EmergencyGuidelines/2026/catImage/3/Emergency_Guidelines_Book_2026.pdf#page=9' },
  waterStorage: { label: '미국 CDC · 식수 비축량과 보관 용기', url: 'https://www.cdc.gov/water-emergency/about/how-to-create-and-store-an-emergency-water-supply.html' },
  redCrossKit: { label: '미국 적십자 · 가정·대피용 준비물', url: 'https://www.redcross.org/get-help/how-to-prepare-for-emergencies/survival-kit-supplies.html' },
  drinkingWater: { label: 'CDC · 비상시 안전한 식수', url: 'https://www.cdc.gov/water-emergency/about/how-to-find-clean-water-in-an-emergency.html' },
  prescriptions: { label: 'CDC · 처방약과 정전 대비', url: 'https://www.cdc.gov/prepare-your-health/take-action/prescriptions.html' },
  handHygiene: { label: 'CDC · 단수 시 개인위생', url: 'https://www.cdc.gov/water-emergency/safety/guidelines-for-personal-hygiene-during-an-emergency.html' },
  maskFit: { label: '미국 산업안전보건연구원 · 입자용 마스크', url: 'https://www.cdc.gov/niosh/ppe/respirators/ffr.html' },
  batterySafety: { label: '미국 소방청 · 배터리 화재 예방', url: 'https://www.usfa.fema.gov/prevention/home-fires/prevent-fires/batteries/' },
  radioFrequency: { label: 'KBS · 지역별 라디오 주파수', url: 'https://radio.kbs.co.kr/frequency.html' },
  gasLeak: { label: '국민안전24 · 가스 누출과 폭발 사고', url: 'https://m.safekorea.go.kr/safekorea-kor/acts/nacts/action-guide.do?category=explosion' },
  firstAidKit: { label: '미국 적십자 · 구급함 점검', url: 'https://www.redcross.org/get-help/how-to-prepare-for-emergencies/anatomy-of-a-first-aid-kit.html' },
  foodSafety: { label: 'CDC · 재난 시 식품 안전', url: 'https://www.cdc.gov/food-safety/foods/keep-food-safe-after-emergency.html' },
} as const;

export type BagItem = {
  id: string;
  name: string;
  group: string;
  pack: string;
  scene: string;
  compact: boolean;
  steps: string[];
  task: string;
  caution: string;
  sources: SourceId[];
};

export type BagProfileId = 'compact' | 'full';
type BagProfile = {
  name: string;
  capacity: string;
  purpose: string;
  load: string;
  packing: string[];
  fit: string;
  sources: SourceId[];
};

export const BAG_PROFILES: Record<BagProfileId, BagProfile> = {
  compact: {
    name: '소형 대피 가방',
    capacity: '15~20 L',
    purpose: '집이나 학교에서 가까운 대피소로 갈 때 한 사람이 바로 메는 구성입니다. 양손을 쓸 수 있고 어깨끈을 내 몸에 맞출 수 있는 평소 배낭부터 살펴보세요.',
    load: '예시로 500 mL 생수 2병이면 물만 약 1 kg입니다. 가까운 곳으로 옮길 때의 출발분이라, 몇 시간 뒤에도 급수를 받기 어렵다면 물과 운반 도움을 더 확보하세요.',
    packing: [
      '등 가까운 곳에 생수 2병과 익숙한 무조리 식사 한 끼를 넣으세요. 작은 라디오 1대, 손전등 1개와 각 기기에 맞는 예비 전지를 꺼내기 쉬운 쪽에 두세요.',
      '복용약·처방 목록과 작은 구급 파우치, 호루라기를 챙기세요. 연락처 종이 뒷면에 대피소 약도를 그려 신분증 사본·소액권과 함께 넣으면 전원이 꺼져도 볼 수 있어요.',
      '가벼운 보온포 1장, 마른 양말 한 켤레와 개인 위생품 소포장을 넣으세요. 비 예보가 있으면 우의를, 먼지가 많으면 마스크를 덧붙이세요. 보청기 전지·영유아 식사처럼 본인에게 꼭 필요한 물품은 두 구성 모두에서 먼저 챙기세요.',
    ],
    fit: '15~20 L는 포장 예시이며 공식 규격이 아닙니다. 짐을 35×25×15 cm 안에 모으면 약 13 L예요. 병 모양과 칸막이 때문에 실제 용량은 달라지니, 지퍼를 닫고 걸어 본 뒤 크기를 정하세요.',
    sources: ['koreaGoBag', 'kit'],
  },
  full: {
    name: '확장형 대피 가방',
    capacity: '30~40 L',
    purpose: '공식 안내에 따라 대피해 실내에서 2~3일 머물 상황을 준비합니다. 어깨끈을 조여도 무게가 한쪽으로 쏠리지 않는지 보고, 허리벨트가 있다면 체형에 맞게 조절하세요.',
    load: '포장 예시는 생수 500 mL 4병과 빈 2 L 물통 1개입니다. 생수만 약 2 kg이고, 물통을 채우면 물 무게만 약 4 kg이에요. 처음 담은 2 L가 2~3일의 식수 전량은 아닙니다. 확인된 보급처가 없다면 추가 식수와 운반 방법부터 정하세요.',
    packing: [
      '등판 쪽에는 작은 생수병을 좌우로 나누고, 무조리 식사를 평소 한 끼 분량으로 6~9끼 묶으세요. 빈 물통은 접어서 지퍼 가까이 두고, 식수 보급을 실제 받을 수 있는지 확인하세요.',
      '바닥에는 마른 내의 한 벌, 여벌 양말 두 켤레와 담요를 방수 봉투에 넣으세요. 장마철에는 우의를 위에, 한겨울에는 보온 겉옷을 더하고 실제 가방에 맞는지 다시 재세요.',
      '소형 구성에 충전한 보조배터리·케이블, 마스크, 지역 지도·연필, 일정에 맞는 위생품과 전지를 더하세요. 작업 장갑·멀티툴·보수테이프는 동행인과 나누어 들 수 있어요.',
    ],
    fit: '30~40 L는 소형 침구·의류를 가정한 포장 예시입니다. 예를 들어 40×30×25 cm 상자에 맞는 짐은 약 30 L예요. 두꺼운 침낭·기저귀·의료 보조기기가 있으면 따로 재고, 무거우면 동행인과 나누거나 이동 지원을 정하세요.',
    sources: ['koreaGoBag', 'waterStorage', 'redCrossKit'],
  },
};

export const BAG_PLANNING: { title: string; text: string; sources: SourceId[] }[] = [
  {
    title: '한 사람씩 2~3일을 기준으로 준비하세요',
    text: '국민안전24는 대피 후 2~3일 동안 쓸 식수·간편식·생필품을 각자 들고 갈 수 있게 나눠 담도록 안내합니다. 복용약과 조명을 넣고 실제로 메어 보세요. 대용량 물과 장기 비축식은 집에 따로 두고, 경보가 울리면 가방을 가지러 되돌아가지 마세요.',
    sources: ['koreaGoBag', 'redCrossKit'],
  },
  {
    title: '정전 때도 손에 잡히게 두세요',
    text: '손전등과 호루라기는 바로 열 수 있는 주머니에, 종이 연락처와 약은 물에 젖지 않는 곳에 두세요. 가방은 출입을 막지 않는 자리에 두고 함께 사는 사람에게 위치를 알려 주세요.',
    sources: ['kit', 'prescriptions'],
  },
  {
    title: '함께 대피할 사람에게 맞추세요',
    text: '영유아가 있으면 평소 먹던 수유용품과 기저귀를, 보청기를 쓰면 맞는 전지를 더하세요. 이동 보조기기나 냉장 보관약이 있다면 누가 무엇을 가져갈지 정하고, 정전 시 보관법은 미리 약사와 확인하세요.',
    sources: ['health', 'prescriptions'],
  },
  {
    title: '다음 점검 날짜를 정하세요',
    text: '물·식품의 표시기한과 약의 사용기한 중 가장 빠른 날짜를 달력에 적어 두세요. 점검일에는 라디오를 켜고 보조배터리로 휴대전화를 충전해 보세요. 꺼내 쓴 물건은 그날 보충하고 계절이 바뀌면 옷도 바꾸세요.',
    sources: ['supplies', 'redCrossKit'],
  },
  {
    title: '가방에 든 물과 집에 비축할 물을 따로 계산하세요',
    text: '미국 CDC는 마시고 요리·양치하는 물 등을 합해 1인 하루 최소 약 3.8 L를 집에 비축하도록 안내합니다. 사흘이면 물만 약 11.4 kg이에요. 이동 가방에는 직접 들 수 있는 양을 담고 나머지 비축수·공식 급수 안내를 따로 준비하세요. 더운 날이나 개인 건강 상태에 따라 필요한 양은 늘어납니다.',
    sources: ['waterStorage', 'koreaGoBag'],
  },
  {
    title: '대피소 생활에 맞게 물건을 고르세요',
    text: '취사는 시설에서 허용하는 곳에서만 하세요. 불을 피울 필요 없는 식사를 담으면 실내에서 버너나 발열팩을 쓸 일이 줄어듭니다. 일반 우의는 옷이 젖는 것을 줄이고 입자용 마스크는 먼지를 거르지만 유독가스를 막지는 못합니다. 화생방 경보가 울리면 안내된 대피 장소와 행동을 확인하세요.',
    sources: ['koreaGoBag', 'maskFit', 'civil'],
  },
];

export const BAG_ITEMS: BagItem[] = [
  {
    id: 'water', name: '밀봉 생수', group: '물·식량', pack: '그대로 마실 수 있는 작은 생수병',
    scene: '밀봉 고리가 있는 파란 뚜껑의 생수 두 병',
    compact: true,
    steps: [
      '손에 잡히는 작은 병으로 나눠 담고 마개가 새거나 포장이 손상된 병은 교체하세요.',
      '단수되면 마실 때와 양치할 때 안전한 식수를 쓰세요. 병을 연 뒤에는 마개를 닫고 다른 용도로 쓰는 물과 구분하세요.',
      '물을 보충할 때는 급수시설 현장에서 현재 마셔도 되는지 안내를 확인하세요.',
    ],
    task: '작은 생수병을 넣은 가방을 메고 부담 없이 걸을 수 있는지 확인하기',
    caution: '생활용수는 마시면 안 됩니다. 연료나 화학물질이 섞인 물은 끓여도 식수로 쓸 수 없습니다.',
    sources: ['drinkingWater', 'supplies'],
  },
  {
    id: 'food', name: '바로 먹는 비상식량', group: '물·식량', pack: '상온 보관 간편식 · 손으로 여는 통조림',
    scene: '당겨 여는 통조림과 포장을 조금 벗긴 에너지바',
    compact: true,
    steps: [
      '정전·단수를 생각해 물을 붓거나 데우지 않고 평소에도 먹을 수 있는 식품을 고르세요.',
      '캔은 당김 고리가 있는지 확인하세요. 손 힘이 약한 가족이 있다면 평소에 같은 포장을 직접 열어 보세요.',
      '식품 알레르기나 삼킴에 어려움이 있는 사람은 본인에게 맞는 음식으로 따로 담으세요.',
    ],
    task: '불·물·도구 없이 한 끼를 준비할 수 있는지 실제 포장으로 확인하기',
    caution: '포장이 부풀거나 새는 식품은 맛을 보지 말고 버리세요.',
    sources: ['supplies', 'health', 'foodSafety'],
  },
  {
    id: 'light', name: '손전등·헤드램프', group: '조명·통신', pack: '손전등 또는 헤드램프 · 같은 규격의 예비 전지',
    scene: '앞을 비추는 손전등과 머리띠가 달린 헤드램프',
    compact: true,
    steps: [
      '방 조명이 꺼져도 바로 찾을 수 있게 가방의 같은 주머니에 두세요.',
      '어두운 계단에서는 다음 발을 디딜 곳을 비추세요. 난간을 잡거나 아이 손을 잡아야 한다면 헤드램프를 미리 맞춰 두세요.',
      '예비 전지는 기기와 규격이 맞는지 확인하고 원래 포장이나 전지함에 보관하세요.',
    ],
    task: '집의 밝은 곳에서 가방을 열고 손전등을 꺼내 한 손으로 켜 보기',
    caution: '가스 냄새가 나는 곳에서는 손전등을 포함한 전기 스위치를 조작하거나 불을 켜지 말고 안전한 곳으로 이동하세요.',
    sources: ['kit', 'gasLeak'],
  },
  {
    id: 'radio', name: '휴대용 라디오', group: '조명·통신', pack: '건전지식 AM/FM 라디오 · 예비 전지 · 주파수 메모',
    scene: '안테나를 펼친 휴대용 라디오와 여분 건전지 두 개',
    compact: true,
    steps: [
      'KBS 주파수 안내에서 내 지역의 1라디오 주파수를 찾아 종이에 적고 라디오와 함께 두세요.',
      '인터넷 연결 없이 건전지만으로 전원을 켜고 실제 방송이 들리는지 확인하세요.',
      '대피소에서는 안내의 대상 지역과 발표 시각을 들어 보세요. 라디오가 들리지 않으면 현장 안내방송을 확인하세요.',
    ],
    task: '종이 메모만 보고 집에서 수신되는 방송 맞추기',
    caution: '방송을 더 잘 듣기 위해 대피소 밖으로 나가지 마세요.',
    sources: ['radioFrequency', 'civil', 'supplies'],
  },
  {
    id: 'power', name: '보조배터리·케이블', group: '조명·통신', pack: '충전한 보조배터리 · 내 기기에 맞는 케이블',
    scene: '케이블로 연결한 보조배터리와 충전 표시가 뜬 휴대전화',
    compact: false,
    steps: [
      '배터리를 충전한 뒤 실제 휴대전화에 연결해 충전 표시가 뜨는지 보세요.',
      '케이블을 배터리와 같은 주머니에 두고, 물과 열을 피해 보관하세요.',
      '사용할 때마다 모양이 변했거나 새는 곳이 있는지 확인하세요. 충전 중에는 열이 빠질 수 있도록 덮개를 치우세요.',
    ],
    task: '가방에 넣어 둔 케이블만으로 휴대전화를 충전해 보기',
    caution: '부풀음, 이상한 냄새, 과도한 발열이 있으면 사용과 충전을 중단하세요.',
    sources: ['batterySafety', 'redCrossKit'],
  },
  {
    id: 'first-aid', name: '기본 구급품', group: '건강·보온', pack: '일회용 장갑 · 개별 포장 멸균 거즈 · 밴드 · 반창고',
    scene: '열린 구급 파우치 옆에 놓인 포장 거즈, 밴드와 일회용 장갑',
    compact: true,
    steps: [
      '거즈의 멸균 포장과 사용기한을 확인해 마른 파우치에 담으세요. 장갑은 먼저 꺼낼 수 있게 넣으세요.',
      '누군가 다치면 먼저 현장이 안전한지 확인하고, 상처를 돌볼 때는 장갑을 사용하세요.',
      '구급품을 쓰고 나면 사용한 것과 깨끗한 것을 분리하고 빠진 물품을 채우세요.',
    ],
    task: '멸균 거즈를 뜯지 않고도 장갑, 거즈, 반창고를 순서대로 꺼내 보기',
    caution: '심한 출혈이나 호흡곤란, 의식 저하가 있으면 즉시 119에 위치와 상태를 알리고 안내를 따르세요.',
    sources: ['supplies', 'firstAidKit'],
  },
  {
    id: 'medicine', name: '개인 복용약·처방 정보', group: '건강·보온', pack: '평소 복용약 · 약 이름·용량을 적은 목록 · 약국 연락처',
    scene: '안경, 포장된 알약과 접은 처방 정보를 담은 파우치',
    compact: true,
    steps: [
      '다니는 병원이나 약국에 비상시 준비할 분량을 물어보고 약봉투의 이름과 복용 지시가 보이게 챙기세요.',
      '약 이름, 복용량, 알레르기, 병원·약국 전화번호를 적어 방수 봉투에 넣으세요. 처방이 바뀌면 목록도 바꾸세요.',
      '냉장약은 정전 때 옮기는 방법과 온도가 달라졌을 때 쓸 수 있는 조건을 약사에게 미리 확인하세요.',
    ],
    task: '내 복용 목록과 약봉투의 이름·용량이 일치하는지 대조하기',
    caution: '약을 아끼려고 복용량을 바꾸거나 다른 사람의 처방약을 대신 먹지 마세요.',
    sources: ['prescriptions', 'supplies'],
  },
  {
    id: 'warmth', name: '보온 담요·여벌 옷', group: '건강·보온', pack: '가벼운 담요 · 마른 양말 · 계절에 맞는 겉옷',
    scene: '은색 보온 담요와 접은 여벌 옷, 돌돌 만 양말',
    compact: true,
    steps: [
      '계절과 가족의 체격에 맞는 옷과 양말을 한 사람씩 묶어 물이 스며들지 않게 포장하세요.',
      '비에 젖거나 옷이 축축하면 안전한 실내에서 마른 옷으로 갈아입고 담요로 몸을 감싸세요.',
      '가방 옆에는 안전하게 걸을 수 있는 잘 맞는 신발을 두세요.',
    ],
    task: '가족이 자신의 마른 옷과 양말을 가방에서 찾아 꺼내 보기',
    caution: '담요로 코와 입을 가리지 마세요. 얇은 보온포와 의류는 불꽃이나 난로에서 떨어뜨려 두세요.',
    sources: ['supplies', 'redCrossKit'],
  },
  {
    id: 'mask', name: '먼지용 마스크', group: '위생·보호', pack: '얼굴에 맞는 입자용 마스크 · 깨끗한 여분',
    scene: '코와 입을 덮는 흰색 먼지용 마스크와 포장된 여분 마스크',
    compact: false,
    steps: [
      '대피 중 먼지가 날릴 때 쓸 마스크를 원래 포장에 넣어 깨끗하고 마른 상태로 보관하세요.',
      '제품 설명에 따라 코와 턱까지 덮고 코 주변과 양옆으로 뜨는 곳을 조절하세요.',
      '끈이 끊어지거나 마스크가 젖고 오염되면 깨끗한 여분으로 교체하세요.',
    ],
    task: '내 얼굴에 맞는 제품으로 코와 턱까지 덮이는지 확인하기',
    caution: '입자용 마스크는 유독가스를 거르거나 산소를 공급하지 못합니다. 착용한 채 화재 연기나 화학물질이 있는 곳에 들어가지 마세요.',
    sources: ['maskFit'],
  },
  {
    id: 'hygiene', name: '개인 위생용품', group: '위생·보호', pack: '비누 · 손 소독제 · 휴지 · 생리용품 · 폐기물 봉투',
    scene: '휴대용 비누갑에 담긴 비누, 휴지와 물티슈',
    compact: true,
    steps: [
      '식사 전과 화장실을 다녀온 뒤에는 비누와 안전한 물로 손을 씻으세요.',
      '비누와 물을 쓸 수 없을 때를 위해 알코올 60% 이상의 손 소독제를 넣으세요.',
      '사용한 기저귀나 생리용품을 따로 담을 봉투를 챙기고, 깨끗한 위생용품과 분리하세요.',
    ],
    task: '기저귀·생리용품 등 가족이 실제 쓰는 규격과 여분을 확인하기',
    caution: '손에 흙이나 기름이 묻으면 소독제 효과가 떨어집니다. 씻을 수 있는 곳에서 비누와 물을 쓰세요.',
    sources: ['handHygiene', 'health'],
  },
  {
    id: 'whistle', name: '호루라기', group: '구조·연락', pack: '가방을 멘 채 한 손으로 꺼낼 수 있는 호루라기',
    scene: '입구와 소리 구멍이 보이는 주황색 호루라기와 손목 끈',
    compact: true,
    steps: [
      '입구가 막히거나 깨지지 않았는지 확인하고 가족 모두가 아는 주머니에 넣으세요.',
      '고립되어 도움이 필요할 때 목소리를 계속 높이기 어려우면 호루라기로 주변에 알리세요.',
      '구조대의 말이나 응답이 들리면 소리를 멈추고 안내를 들으세요.',
    ],
    task: '가방을 내려놓지 않고 손을 뻗어 호루라기를 찾아보기',
    caution: '평소 점검할 때는 사람의 귀 가까이에서 불지 마세요.',
    sources: ['kit', 'redCrossKit'],
  },
  {
    id: 'documents', name: '연락처·신분증 사본·현금', group: '구조·연락', pack: '종이 연락처 · 필요한 신분증 사본 · 소액 현금',
    scene: '종이 연락처, 신분증 사본과 지폐가 보이는 투명 방수 파우치',
    compact: true,
    steps: [
      '휴대전화가 꺼져도 연락할 수 있게 가족 전화번호와 떨어졌을 때 만날 장소를 종이에 적으세요.',
      '신원 확인에 쓸 사본과 소액권을 불투명한 방수 봉투에 담아 가방 안쪽에 두세요.',
      '연락처나 약속 장소가 바뀌면 함께 사는 사람의 종이 메모도 같은 내용으로 바꾸세요.',
    ],
    task: '휴대전화를 보지 않고 종이에서 가족 연락처와 만날 장소 찾기',
    caution: '연락처·신분증 사본은 분실하면 개인정보가 드러납니다. 가방 겉에 붙이거나 이 사이트에 입력하지 마세요.',
    sources: ['redCrossKit', 'kit'],
  },
  {
    id: 'multitool', name: '접이식 멀티툴 (맥가이버 도구)', group: '보호·수리 도구', pack: '자주 쓰는 드라이버와 펜치가 달린 소형 멀티툴',
    scene: '접이식 멀티툴의 드라이버와 휴대용 기기의 배터리 덮개 나사',
    compact: false,
    steps: [
      '가방에 넣을 라디오나 손전등을 꺼내세요. 전지 덮개에 나사가 있다면 멀티툴의 드라이버 끝이 맞는지 먼저 대 보세요.',
      '기기 전원을 끄고 평평한 곳에 놓으세요. 필요한 도구 하나만 완전히 펼친 뒤 나사에 수직으로 대고 천천히 돌리세요.',
      '교체한 전지가 흔들리지 않도록 덮개를 닫고, 손가락을 접히는 틈에서 뺀 뒤 도구를 접어 파우치에 보관하세요.',
    ],
    task: '라디오의 예비 전지와 맞는 드라이버를 같은 주머니에서 꺼내 보기',
    caution: '가정용 콘센트나 전선, 가스 설비에는 사용하지 마세요. 공구가 미끄러지면 힘을 더 주지 말고 규격을 다시 확인하세요.',
    sources: ['kit', 'redCrossKit'],
  },
  {
    id: 'work-gloves', name: '작업용 장갑', group: '보호·수리 도구', pack: '손에 맞고 손바닥이 쉽게 미끄러지지 않는 장갑 한 켤레',
    scene: '거친 나무 상자와 손바닥을 덧댄 작업용 장갑 한 켤레',
    compact: false,
    steps: [
      '손가락 끝이 많이 남지 않는 장갑을 고르세요. 생수병을 잡았다 놓으며 손 안에서 미끄러지지 않는지 확인하세요.',
      '보급 상자를 옮길 때는 손잡이와 바닥에 튀어나온 못이나 깨진 면이 있는지 먼저 살피고, 들 수 있는 무게만 옮기세요.',
      '사용 뒤 손바닥과 손끝이 닳거나 찢어졌는지 살피세요. 젖은 장갑은 꺼내 말린 뒤 한 쌍으로 넣어 두세요.',
    ],
    task: '장갑을 낀 채 가방 지퍼와 상자 손잡이를 잡아 보기',
    caution: '일반 작업 장갑으로 깨진 유리나 늘어진 전선을 잡지 마세요. 상처를 돌볼 때 쓸 일회용 장갑도 따로 챙기세요.',
    sources: ['redCrossKit'],
  },
  {
    id: 'repair-tape', name: '천 보수테이프', group: '보호·수리 도구', pack: '손으로 찢어 쓸 수 있는 작은 천 테이프 한 롤',
    scene: '찢어진 배낭 천에 붙인 보수테이프와 옆에 놓인 테이프 롤',
    compact: false,
    steps: [
      '배낭 옆면이 찢어지면 먼저 물건을 꺼내 천이 당겨지지 않게 하세요. 붙일 면의 물기와 먼지를 닦으세요.',
      '찢어진 가장자리를 맞추고 양쪽의 멀쩡한 천까지 넉넉히 덮도록 테이프를 붙이세요. 가운데부터 가장자리까지 눌러 주세요.',
      '가벼운 물건부터 넣어 다시 벌어지는지 보세요. 어깨끈이나 바닥 솔기가 끊어졌다면 짐을 다른 가방으로 옮기세요.',
    ],
    task: '헌 천 조각에 짧게 붙여 손으로 잘 찢어지고 들뜨지 않는지 확인하기',
    caution: '가방과 천을 임시로 보수하는 용도예요. 상처에는 구급용 거즈와 반창고를 쓰고, 사람이나 무거운 짐을 지탱하는 데 쓰지 마세요.',
    sources: ['redCrossKit', 'kit'],
  },
  {
    id: 'collapsible-bottle', name: '식수용 접이식 물통', group: '물·식량', compact: false,
    pack: '뚜껑이 잠기고 씻을 수 있는 식품용 2 L 물통',
    scene: '물 받는 입구와 뚜껑이 보이는 접이식 식수통',
    steps: [
      '처음 쓰기 전에 제조사의 세척 안내를 따르세요. 깨끗한 물을 조금 넣어 뚜껑과 이음새에서 새는지 보고, 비워서 말린 뒤 접어 두세요.',
      '급수차나 대피소에서 담당자가 마셔도 된다고 안내한 물을 받으세요. 받는 동안 입구 안쪽에 손이나 수도꼭지가 닿지 않게 하세요.',
      '뚜껑을 닫고 겉에 식수라고 적으세요. 필요한 양은 따라 쓰고, 씻거나 청소할 생활용수는 별도 용기에 담으세요.',
    ],
    task: '집에서 물을 채워 들어 보고 한 손으로 들 수 있는 양을 알아두기',
    caution: '2 L를 채우면 물만 약 2 kg이에요. 연료나 세제를 담았던 통은 씻어도 식수통으로 쓰지 마세요.',
    sources: ['waterStorage', 'drinkingWater'],
  },
  {
    id: 'rain-poncho', name: '휴대용 우의', group: '건강·보온', compact: false,
    pack: '양손을 쓸 수 있고 걸을 때 발에 걸리지 않는 우의 한 벌',
    scene: '후드가 달린 녹색 우의와 주황색 보관 주머니',
    steps: [
      '평소 겉옷 위에 입고 모자를 쓴 채 좌우를 돌아보세요. 얼굴을 가리거나 계단을 오를 때 밑단이 발에 걸리면 길이를 조절하세요.',
      '비가 올 때 바로 꺼낼 수 있는 주머니에 넣고, 마른 양말과 종이 연락처는 가방 안에서 별도로 포장하세요.',
      '대피소에 들어오면 젖은 우의를 벗고 마른 옷과 분리하세요. 말린 뒤 접어서 다시 넣으세요.',
    ],
    task: '배낭을 멘 상태에서 우의를 꺼내 입고 난간을 잡을 수 있는지 확인하기',
    caution: '우의는 비를 피하는 용도예요. 침수된 길에 들어가거나 오염된 구역을 통과할 수 있게 해 주지는 않습니다.',
    sources: ['koreaGoBag', 'redCrossKit'],
  },
  {
    id: 'paper-map', name: '동네 종이지도·연필', group: '구조·연락', compact: false,
    pack: '생활권 지도 인쇄본 한 장 · 짧은 연필 · 투명 지퍼백',
    scene: '접힌 지역 종이지도와 옆에 놓인 연필',
    steps: [
      '집과 학교 주변 지도를 종이에 뽑아 북쪽과 축척을 남기세요. 가까운 민방위 대피소 입구와 가족이 만나기로 한 장소를 표시하세요.',
      '큰 교차로·학교 정문처럼 이름이 확실한 지점 두 곳을 찾아 표시하세요. 지도 여백에 대피소 도로명주소와 안내를 확인한 날짜를 써 두세요.',
      '짧은 연필과 함께 지퍼백에 넣으세요. 통신이 끊기면 표지판의 도로명·건물번호를 종이 지도와 대조하고 현장 안내에 따라 이동하세요.',
    ],
    task: '평소 집 근처 표지판 두 곳을 종이 지도에서 찾아보기',
    caution: '인쇄된 지도에는 새 통제 구역이나 끊긴 도로가 반영되지 않습니다. 통제선을 만나면 현장 지시를 따르세요.',
    sources: ['koreaGoBag', 'kit'],
  },
];

export const BAG_GROUPS = [...new Set(BAG_ITEMS.map(item => item.group))];

export const BAG_EXTRAS = [
  { id: 'extra-family-card', name: '최근 가족사진·보호자 연락카드',
    tip: '아이와 이동한다면 사진 한 장과 종이 연락카드를 준비하세요. 떨어졌을 때 보호자를 찾도록 카드에 이름과 연락처를 적어 안쪽 주머니에 넣으세요.' },
  { id: 'extra-compass', name: '나침반',
    tip: '종이지도를 챙긴다면 나침반도 함께 두세요. 평소 집 앞에서 지도의 북쪽을 맞추고 눈앞의 도로가 지도에서 어느 쪽인지 확인해 보세요.' },
  { id: 'extra-wash', name: '칫솔·치약·속건 수건',
    tip: '대피소에서 밤을 보낼 때를 위해 개인 칫솔, 작은 치약과 말리기 쉬운 수건을 한 주머니에 담으세요.' },
  { id: 'extra-bedding', name: '침낭·단열매트',
    tip: '실내에서 숙박하고 침구를 받기 어려울 때 고려하세요. 매트는 몸과 찬 바닥 사이에 깔고, 침낭은 계절과 직접 옮길 수 있는 부피에 맞추세요.' },
  { id: 'extra-glasses', name: '여분 안경·단단한 안경집',
    tip: '안경이 있어야 표지판이나 약 봉투를 읽을 수 있다면, 지금 도수가 맞는 여분을 안경집에 넣어 손이 닿는 곳에 두세요.' },
  { id: 'extra-child-comfort', name: '아이가 익숙한 작은 장난감이나 책',
    tip: '아이와 오래 기다려야 할 때 꺼낼 수 있도록 아이가 평소 좋아하고 혼자 들 수 있는 것 하나를 함께 골라 두세요.' },
];
