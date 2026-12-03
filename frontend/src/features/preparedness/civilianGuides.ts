import type { SourceId } from './content';

export const GUIDE_SOURCES = {
  collapse: {
    label: '국민안전24 · 건축물 붕괴 시 행동요령',
    url: 'https://www.safekorea.go.kr/safekorea-kor/acts/nacts/action-guide.do?category=buildingsBreakdown',
  },
  shelling: {
    label: '국제적십자위원회 · 포격 중 민간인 보호',
    url: 'https://www.icrc.org/en/where-we-work/europe-central-asia/ukraine/help-useful-information-affected-people',
  },
  droneDebris: {
    label: '폴란드 경찰 · 드론 잔해 발견 시 행동요령',
    url: 'https://mazowiecka.policja.gov.pl/ra/aktualnosci/aktualnosci/121298,Komunikat.html',
  },
  armedContact: {
    label: '리투아니아 국방부 · 무장 인원을 마주쳤을 때 (17쪽)',
    url: 'https://kam.lt/wp-content/uploads/2025/04/Jeikrizearbakaraskaipelgtisanglukalba.pdf#page=17',
  },
  civilReporting: {
    label: '국민안전24 · 비상시 신고요령',
    url: 'https://www.safekorea.go.kr/safekorea-kor/em/emergency/emergency_er4.html',
  },
  ambulance: {
    label: '소방청 · 119 구급신고 요령',
    url: 'https://www.nfa.go.kr/nfa/safetyinfo/emergencyservice/119emergencydeclaration/',
  },
  emergencyWater: {
    label: '도봉구 · 비상급수시설의 용도',
    url: 'https://www.dobong.go.kr/Contents.asp?code=10009539',
  },
  chemicalAlert: {
    label: '국민안전24 · 화학물질 누출 시 실내 대피와 이동',
    url: 'https://www.safekorea.go.kr/safekorea-kor/acts/nacts/action-guide.do?category=chemicalAccidentDisaster&menuSn=4',
  },
  radiationAlert: {
    label: '한국원자력안전기술원 · 방사선 비상 시 옥내 대피와 구호소 이동',
    url: 'https://nsinfo.go.kr/openInfo/dsstPrvtBasis.do',
  },
  thyroidProtection: {
    label: '양산시 · 갑상샘방호약품의 용도와 복용 지시',
    url: 'https://www.yangsan.go.kr/portal/contents.do?mid=0605050400',
  },
  apartmentFire: {
    label: '행정안전부 안전한TV · 아파트 화재 대피요령',
    url: 'https://www.safetv.go.kr/base/video/view?idx=2739&menuLevel=2&menuNo=2&playlistManagementIdx=&searchCategory=2',
  },
} as const;

export const GUIDE_CATEGORIES = ['공격·긴급 구조', '피란·돌봄', '장기 생활·귀가'] as const;

type Example = { caption: string; alt: string; width: number; height: number };

export type Guide = {
  id: string;
  category: typeof GUIDE_CATEGORIES[number];
  title: string;
  subtitle: string;
  examples: readonly [Example, Example];
  steps: { title: string; text: string }[];
  caution: string;
  sources: SourceId[];
};

export const CIVILIAN_GUIDES: Guide[] = [
  {
    id: 'evacuate',
    examples: [
      { caption: '창가에서 벗어나 가까운 대피소로 이동해요', alt: '두 사람이 창가를 지나 건물 안쪽으로 걸어가는 모습', width: 512, height: 512 },
      { caption: '대피한 곳에서 라디오로 안내를 들어요', alt: '휴대용 라디오의 주파수 조절 손잡이를 돌리는 손', width: 512, height: 512 },
    ],
    category: '공격·긴급 구조',
    title: '항공기 공습·공습경보',
    subtitle: '가장 가까운 민방위 대피소나 안전한 지하 공간으로 대피하세요.',
    steps: [
      { title: '지금 있는 곳에서 대피하기', text: '학교에 있다면 학교 근처에서, 집에 있다면 집 근처에서 대피하세요. 바로 손에 닿는 비상가방만 챙기고, 짐을 가지러 집으로 돌아가지 마세요.' },
      { title: '지하까지 갈 시간이 없다면', text: '콘크리트 건물 안에서 창문 없는 공간으로 이동하세요. 높은 층에서는 계단을 이용하고, 계단 이동이 어려우면 현장 안내자에게 도움을 요청하세요.' },
      { title: '대피한 곳에서 해제 안내 듣기', text: '라디오나 현장 방송으로 내 지역의 경보를 확인하세요. 평소 집과 학교에서 각각 가까운 대피소의 입구와 계단 위치를 알아두세요.' },
    ],
    caution: '집중호우가 예보된 저지대나 이미 물이 들어오고 있는 지하 공간, 불과 연기가 난 곳은 피하세요. 시설이 지도에 표시돼 있어도 현장 통제를 따르세요.',
    sources: ['civil'],
  },
  {
    id: 'shelling',
    examples: [
      { caption: '창문에서 떨어진 건물 안쪽으로 이동해요', alt: '가족이 창가에서 안쪽 복도로 이동하는 모습', width: 512, height: 512 },
      { caption: '몸을 낮추고 머리를 보호해요', alt: '복도 안쪽에 웅크려 양팔로 머리를 감싼 사람', width: 512, height: 512 },
    ],
    category: '공격·긴급 구조',
    title: '박격포·포격',
    subtitle: '가까이에서 폭발이 이어지면 즉시 몸을 낮추고 머리와 귀를 보호하세요.',
    steps: [
      { title: '실내라면 창가에서 벗어나기', text: '유리 파편이 닿기 쉬운 창문과 유리문에서 떨어지세요. 안전하게 닿을 수 있는 건물 안쪽이나 지하에서 낮은 자세를 취하세요.' },
      { title: '야외에서 바로 대피하기 어렵다면', text: '땅에 몸을 낮추고 팔로 머리와 귀를 감싸세요. 포격이 이어지는 동안 먼 대피소로 뛰어가거나 폭발 지점으로 다가가지 마세요.' },
      { title: '폭발이 멎은 뒤', text: '주변이 조용해져도 바로 밖으로 나오지 마세요. 현재 자리가 위험해 이동해야 한다면 깨진 유리와 손상된 구조물을 피하고 현장 안내를 따르세요.' },
    ],
    caution: '바닥에 남은 금속 조각이나 탄처럼 보이는 물체는 그대로 두세요. 다른 사람도 가까이 가지 않도록 알리고 안전한 곳에서 112에 신고하세요.',
    sources: ['shelling', 'civilReporting'],
  },
  {
    id: 'drone',
    examples: [
      { caption: '낙하물에 손대지 않고 멀어져요', alt: '보호자와 아이가 길에 떨어진 물체를 두고 건물로 향하는 모습', width: 512, height: 512 },
      { caption: '안전한 곳에서 112에 위치를 알려요', alt: '아이와 함께 실내로 들어온 보호자가 전화하는 모습', width: 512, height: 512 },
    ],
    category: '공격·긴급 구조',
    title: '드론 공격·낙하물',
    subtitle: '드론 공격 경보가 울리면 대피하고, 떨어진 기체나 파편에는 접근하지 마세요.',
    steps: [
      { title: '공격 경보를 받았다면', text: '기체를 보려고 창가나 옥상으로 나가지 마세요. 재난문자가 지정한 지역과 행동을 확인하고 곧바로 가까운 대피 장소로 이동하세요.' },
      { title: '잔해를 발견했다면', text: '불꽃이나 소리가 없어도 손대거나 옮기지 마세요. 아이와 주변 사람에게도 가까이 오지 않도록 알려주세요.' },
      { title: '물체에서 떨어진 뒤 신고하기', text: '안전한 곳에서 112에 가까운 건물명이나 도로명, 물체가 보인 위치를 알려주세요. 부상이나 화재가 있으면 119에 구조를 요청하세요.' },
    ],
    caution: '잔해가 맞는지 확인하거나 신고용 사진을 찍으려고 다시 다가가지 마세요. 아는 위치만 설명해도 됩니다.',
    sources: ['civil', 'droneDebris', 'civilReporting'],
  },
  {
    id: 'armed-contact',
    examples: [
      { caption: '상대가 말을 걸면 손을 보이며 차분히 답해요', alt: '주머니 밖으로 양손을 내놓고 손바닥을 보이며 말하는 사람', width: 512, height: 512 },
      { caption: '안전해진 뒤 도움을 요청해요', alt: '닫힌 현관문 안쪽에서 전화로 상황을 알리는 사람', width: 512, height: 512 },
    ],
    category: '공격·긴급 구조',
    title: '무장 인원과 마주쳤을 때',
    subtitle: '먼저 다가가지 말고, 바로 앞에서 마주치면 손을 보이게 두세요.',
    steps: [
      { title: '멀리 보일 때', text: '소속을 확인하거나 촬영하러 다가가지 마세요. 함께 있는 아이가 밖으로 나가거나 가까이 가지 않게 하세요.' },
      { title: '직접 말을 걸어오면', text: '손을 주머니 밖에 두고 차분하게 말하세요. 휴대전화를 꺼내려는 갑작스러운 동작이나 언쟁은 피하세요.' },
      { title: '안전해진 뒤 도움 요청하기', text: '위협을 받았다면 안전한 곳에서 112에 장소와 무슨 일이 있었는지 설명하세요. 다친 사람이 있으면 119에 위치와 상태를 알려주세요.' },
    ],
    caution: '상대의 소속을 알아내거나 뒤따라갈 필요는 없습니다. 본인과 동행인이 위험에서 벗어나는 일을 먼저 하세요.',
    sources: ['armedContact', 'civilReporting', 'ambulance'],
  },
  {
    id: 'survive',
    examples: [
      { caption: '마실 물은 생활용수와 따로 보관해요', alt: '청소용 물통과 떨어진 탁자에 생수병을 놓는 사람', width: 656, height: 435 },
      { caption: '밤에 쓸 물건은 머리맡에 둬요', alt: '잠자리 곁에 모아 둔 손전등과 건전지, 안경과 약', width: 656, height: 435 },
    ],
    category: '장기 생활·귀가',
    title: '정전·단수와 대피소 생활',
    subtitle: '마실 물을 먼저 확보하고 손전등과 라디오가 작동하는지 확인하세요.',
    steps: [
      { title: '음용수와 생활용수 구분하기', text: '밀봉된 생수를 먼저 사용하세요. 급수 안내에 생활용수로 적힌 물은 마시거나 음식을 만드는 데 쓰지 마세요. 음용 여부가 불분명하면 현장 담당자에게 물어보세요.' },
      { title: '밤에 꺼낼 물건을 한곳에 두기', text: '손전등과 맞는 전지, 안경과 복용약을 찾기 쉬운 곳에 두세요. 여벌 양말과 겉옷은 젖지 않게 따로 싸두세요.' },
      { title: '조리 없이 식사하기', text: '가열하거나 물을 부을 필요가 없는 식품을 준비하세요. 먹기 전과 화장실을 다녀온 뒤에는 비누와 깨끗한 물로 손을 씻으세요.' },
    ],
    caution: '급수시설 핀은 등록 위치를 알려줍니다. 현재 급수 여부와 마실 수 있는 물인지는 현장 안내를 확인하세요.',
    sources: ['supplies', 'emergencyWater', 'kit'],
  },
  {
    id: 'contact',
    examples: [
      { caption: '가족에게 위치와 안부를 문자로 보내요', alt: '아이를 안고 휴대전화로 문자를 쓰는 보호자', width: 560, height: 419 },
      { caption: '라디오로 다음 안내를 들어요', alt: '종이 지도 옆에 놓인 휴대용 라디오에 귀를 기울이는 사람', width: 560, height: 419 },
    ],
    category: '피란·돌봄',
    title: '통신 두절·가족 연락',
    subtitle: '대피한 곳에서 짧게 안부를 보내고, 연결이 끊기면 공식 방송을 들으세요.',
    steps: [
      { title: '한 번에 전할 내용 정하기', text: '예를 들어 “학교 대피소에 도착했어. 다친 곳 없어. 다음 안내가 나오면 연락할게”처럼 위치와 상태를 문자 한 통에 담으세요.' },
      { title: '통화가 끊기면 라디오 켜기', text: '휴대전화가 연결되지 않으면 대피소 안내방송이나 건전지 라디오로 다음 안내를 들으세요. 방송의 발표 시각과 대상 지역을 확인하세요.' },
      { title: '연락처와 만날 곳을 종이에 적어두기', text: '평소에 가족이 다시 만날 장소와 연락을 맡을 사람을 정해 각자 가방에 넣어두세요. 만남은 이동이 안전하다는 안내를 받은 뒤에 하세요.' },
    ],
    caution: '연락이 닿지 않아도 경보 중에 가족을 찾으러 대피소 밖으로 나가지 마세요.',
    sources: ['civil', 'supplies'],
  },
  {
    id: 'hazards',
    examples: [
      { caption: '실내 대피 지시가 오면 창문을 닫아요', alt: '실내에서 창문 손잡이를 닫는 사람', width: 512, height: 512 },
      { caption: '방송을 듣고 대상 지역을 확인해요', alt: '라디오를 들으며 종이 지도에서 위치를 확인하는 두 사람', width: 512, height: 512 },
    ],
    category: '공격·긴급 구조',
    title: '화학물질 누출·화학 및 생물학 경보',
    subtitle: '어떤 물질에 관한 안내인지, 실내에 머물지 또는 지정 장소로 이동할지 확인하세요.',
    steps: [
      { title: '주변 시설에서 누출됐다는 문자가 오면', text: '실내에 있고 대피소로 이동하라는 지시가 없다면 문과 창문을 닫고 외부 공기가 들어오는 환기 장치를 끄세요. 방송으로 내 동네에 추가 안내가 있는지 들으세요.' },
      { title: '공습 대피 중 화학공격이 확인되면', text: '지하에 계속 머물면 위험할 수 있습니다. 행정안전부는 오염되지 않은 지역이나 외부 공기를 차단할 수 있는 건물 높은 층의 실내로 대피하도록 안내합니다. 현장에서 이동 장소를 지정하면 그 안내를 따르세요.' },
      { title: '이동 지시가 내려오면', text: '문자에 적힌 대상 지역과 대피 장소를 확인하세요. 공습 때 이용한 지하주차장 대신 이번 사고에 지정된 장소로 가세요. 누출을 직접 발견했다면 현장에서 벗어나 119에 위치와 본 것을 알리세요.' },
      { title: '생물학 공격 경보라면', text: '지정받은 대피시설이나 집 등 안내된 실내 공간에 머무르세요. 다른 지역으로 임의로 이동하면 감염을 퍼뜨릴 수 있습니다. 보건당국 방송에서 내 지역의 검사·진료 안내를 확인하세요.' },
    ],
    caution: 'KF94 등 입자용 마스크는 유독가스를 걸러내지 못합니다. 냄새를 맡아 물질을 확인하거나 물건을 가지러 오염 구역으로 돌아가지 마세요.',
    sources: ['civil', 'chemicalAlert', 'maskFit'],
  },
  {
    id: 'radiation-sheltering',
    examples: [
      { caption: '실내 대피 지시가 오면 가까운 건물로 들어가요', alt: '주민이 문을 열고 콘크리트 건물 안으로 들어가는 모습', width: 512, height: 512 },
      { caption: '구호소 이동 지시를 받았다면 도착 후 등록해요', alt: '구호소 접수대에서 신분증을 건네는 주민', width: 512, height: 512 },
    ],
    category: '공격·긴급 구조',
    title: '핵 경보·방사선 비상',
    subtitle: '경보문에서 핵 공격 경보인지, 원전 사고로 인한 실내 대피 또는 구호소 이동 지시인지 읽으세요.',
    steps: [
      { title: '핵 공격 경보가 울리면', text: '가까운 민방위 대피소나 안전한 지하로 들어가세요. 시간이 부족하면 콘크리트 건물 안쪽의 창문 없는 공간으로 이동하세요. 낙진 위험이 있으므로 이후 이동 시점은 방송으로 확인하세요.' },
      { title: '원전 사고로 실내에 머물라는 통보를 받으면', text: '밖에 있다면 가까운 건물 안으로 들어가세요. 문과 창문을 닫고 외부 공기가 들어오는 장치를 끄세요. 밖에서 들어온 사람은 손발을 씻고 옷을 갈아입으세요.' },
      { title: '구호소로 이동하라는 통보가 오면', text: '집결지 이름과 이동수단을 확인하세요. 복용약과 신분증 등 바로 챙길 수 있는 물건을 들고 안내된 장소로 가세요. 구호소에서 등록하고 현장 안내에 따라 오염검사를 받으세요.' },
    ],
    caution: '갑상샘방호약품은 방사성 요오드로부터 갑상샘을 보호하는 약입니다. 배포받았더라도 당국의 복용 지시와 안내가 있을 때 복용하세요.',
    sources: ['civil', 'radiationAlert', 'thyroidProtection'],
  },
  {
    id: 'apartment-fire',
    examples: [
      { caption: '계단으로 안전하게 나갈 수 있으면 대피해요', alt: '연기가 없는 계단에서 난간을 짚고 내려가는 두 사람', width: 512, height: 512 },
      { caption: '연기로 출구가 막히면 문을 닫고 119에 위치를 알려요', alt: '닫힌 방문 옆에서 휴대전화로 위치를 설명하는 사람', width: 512, height: 512 },
    ],
    category: '공격·긴급 구조',
    title: '아파트 화재·복도 연기',
    subtitle: '우리 집에 불이나 연기가 들어오는지, 계단까지 안전하게 갈 수 있는지에 따라 행동이 달라요.',
    steps: [
      { title: '불이나 연기가 집 안에 있고 나갈 수 있다면', text: '함께 있는 사람에게 알리고 낮은 자세로 안전한 계단을 이용하세요. 마지막 사람이 나오면 현관문을 닫고 안전한 곳에서 119에 신고하세요.' },
      { title: '집 안이 위험한데 현관 쪽이 막혔다면', text: '연기 찬 복도를 뚫고 나가려고 하지 마세요. 세대 내 대피공간을 이용하거나 불과 연기에서 먼 방에서 문을 닫으세요. 119에 동·호수, 방의 위치, 함께 있는 사람 수를 알려주세요.' },
      { title: '다른 집에 불이 났고 우리 집엔 불과 연기가 없다면', text: '현관문과 창문을 닫은 채 집 안에서 관리방송을 듣고 상황을 살피세요. 연기가 들어오기 시작하거나 소방대가 이동을 지시하면 그때 상황에 맞게 대피하거나 구조를 요청하세요.' },
    ],
    caution: '화재 때는 엘리베이터를 타지 마세요. 가방이 다른 방에 있더라도 찾으러 돌아가지 마세요.',
    sources: ['apartmentFire', 'ambulance'],
  },
  {
    id: 'health',
    examples: [
      { caption: '119에 건물 입구와 층을 알려요', alt: '목격자가 전화로 설명하며 건물 입구를 가리키는 모습', width: 512, height: 512 },
      { caption: '알고 있는 복용약은 구급대원에게 알려요', alt: '구급대원에게 약이 든 파우치를 보여 주는 사람', width: 512, height: 512 },
    ],
    category: '공격·긴급 구조',
    title: '부상자 발견·구조 요청',
    subtitle: '접근해도 안전한지 살핀 뒤, 119에 위치와 환자의 상태를 알려주세요.',
    steps: [
      { title: '현장의 위험부터 알리기', text: '포격이나 화재가 계속되는 곳으로 들어가지 마세요. 접근이 어렵다면 안전한 곳에서 부상자가 있는 위치와 주변 위험을 119에 설명하세요.' },
      { title: '주소를 모르면 건물명과 층 말하기', text: '건물 입구와 층, 가까운 도로명 등 구조대가 찾을 단서를 말하세요. 환자가 몇 명인지, 의식과 호흡이 있는지, 심하게 피를 흘리는지 아는 범위에서 전하세요.' },
      { title: '통화를 유지하며 안내 따르기', text: '상담원의 질문에 답하고 전화로 안내하는 응급처치를 따르세요. 환자가 복용하는 약이나 알레르기를 알고 있다면 구급대원에게 전하세요.' },
    ],
    caution: '끊어야 할 사정이 있으면 다시 연락받을 번호를 알려주세요. 환자를 확인하려고 위험 구역에 다시 들어가지 마세요.',
    sources: ['ambulance', 'shelling'],
  },
  {
    id: 'trapped-under-debris',
    examples: [
      { caption: '먼지가 날리면 천으로 코와 입을 가려요', alt: '잔해 사이에서 천으로 코와 입을 덮은 사람', width: 512, height: 512 },
      { caption: '가까운 배관을 두드려 위치를 알려요', alt: '잔해 옆 금속 배관을 손으로 두드리는 모습', width: 512, height: 512 },
    ],
    category: '공격·긴급 구조',
    title: '건물이 무너져 갇혔을 때',
    subtitle: '잔해를 밀어내려 하지 말고, 먼지로부터 입과 코를 보호한 뒤 위치를 알리세요.',
    steps: [
      { title: '먼지가 날릴 때', text: '옷소매나 천으로 코와 입을 가리세요. 몸을 지탱하는 잔해는 건드리지 말고, 움직일 공간이 좁으면 무리해서 빠져나오려 하지 마세요.' },
      { title: '전화가 연결될 때', text: '119에 건물 이름, 마지막으로 있었던 층이나 방, 함께 갇힌 사람 수를 아는 만큼 전하세요.' },
      { title: '전화가 닿지 않을 때', text: '손이 닿는 벽이나 배관을 일정한 간격으로 두드리세요. 구조대 목소리가 들리면 대답하거나 호루라기로 위치를 알리세요.' },
    ],
    caution: '계속 소리치면 먼지를 들이마시고 힘을 소모할 수 있어요. 어두워도 라이터나 성냥을 켜지 마세요. 파손된 배관에서 가스가 샐 수 있습니다.',
    sources: ['collapse', 'ambulance'],
  },
];
