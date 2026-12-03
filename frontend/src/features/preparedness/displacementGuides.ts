import type { Guide } from './civilianGuides';

export const DISPLACEMENT_SOURCES = {
  temporaryShelters: {
    label: '행정안전부 · 주민 대피와 임시주거시설 안내',
    url: 'https://www.mois.go.kr/frt/bbs/type001/commonSelectBoardArticle.do?bbsId=BBSMSTR_000000000009&nttId=94014',
  },
  shelterArrival: {
    label: '미국 적십자 · 대피시설 도착 후 필요한 도움 요청',
    url: 'https://www.redcross.org/get-help/disaster-relief-and-recovery-services/find-an-open-shelter.html',
  },
  missingChild: {
    label: '국민안전24 · 어린이 실종 신고와 예방',
    url: 'https://www.safekorea.go.kr/safekorea-kor/acts/nacts/action-guide.do?actsHeaderTitle=%EC%8B%A4%EC%A2%85%EC%9C%A0%EA%B4%B4%EC%98%88%EB%B0%A9&category=prvtMissPersons&menuSn=4',
  },
  childReport: {
    label: '중앙육아종합지원센터 · 실종아동 신고 시 전할 내용',
    url: 'https://central.childcare.go.kr/ccef/community/common/DownloadBoardFile.jsp?ATCHMNFLSEQ=1&BBSGB=42&BID=400069#page=39',
  },
  medicalPower: {
    label: '미국 식품의약국 · 정전 때 의료기기 관리',
    url: 'https://www.fda.gov/medical-devices/emergency-situations-medical-devices/fda-offers-tips-about-medical-devices-and-natural-disasters',
  },
  undergroundFlood: {
    label: '국민안전24 · 지하공간 침수 시 대피요령',
    url: 'https://www.safekorea.go.kr/safekorea-kor/acts/nacts/action-guide.do?category=inundation&menuSn=4',
  },
  subwayEmergency: {
    label: '국민안전24 · 철도·지하철 사고',
    url: 'https://www.safekorea.go.kr/safekorea-kor/acts/nacts/action-guide.do?category=railwayandSubwayAccident&menuSn=4',
  },
  subwayIntercom: {
    label: '인천교통공사 · 객실 비상인터폰과 역사 대피',
    url: 'https://www.ictr.or.kr/main/safety/subway/emergency.jsp',
  },
} as const;

export const DISPLACEMENT_GUIDES: Guide[] = [
  {
    id: 'underground-flood',
    examples: [
      { caption: '물이 들어오면 주변 사람에게 알려요', alt: '지하주차장 입구에 차오르는 물을 보고 손을 들어 알리는 사람', width: 560, height: 418 },
      { caption: '마른 계단의 난간을 잡고 올라가요', alt: '도움을 받으며 마른 계단 난간을 잡고 올라가는 어르신', width: 560, height: 418 },
    ],
    category: '피란·돌봄',
    title: '지하 대피소에 물이 들어올 때',
    subtitle: '계단으로 물이 흐르거나 바닥 배수구에서 물이 역류하면 즉시 지하에서 나오세요.',
    steps: [
      { title: '물이 얕을 때 바로 알리기', text: '지하상가나 주차장에 있다면 곁에 있는 사람에게 물이 들어온다고 알리세요. 어린이와 이동이 어려운 사람이 있으면 주변 사람이나 직원에게 도움을 요청하세요.' },
      { title: '침수되지 않은 계단으로 올라가기', text: '가까운 비상통로에서 난간을 잡고 물이 닿지 않는 높은 층으로 가세요. 승강기는 정전으로 멈출 수 있습니다. 물살이 센 계단은 피하고 다른 출구가 있는지 살피세요.' },
      { title: '출구가 모두 막혔다면', text: '급류에 들어가지 말고 가능한 높은 곳에서 119에 건물명, 지하 몇 층인지, 어느 출구가 막혔는지 전하세요. 지하에 있는 사람 수와 이동에 도움이 필요한 사람도 함께 알리세요.' },
    ],
    caution: '지하주차장에 차를 두고 왔어도 가지러 내려가지 마세요. 호우 중에는 지도상 가까운 곳이라도 침수된 지하 시설을 목적지로 삼지 마세요.',
    sources: ['undergroundFlood', 'civil'],
  },
  {
    id: 'subway-interruption',
    examples: [
      { caption: '객실 비상통화장치로 상황을 알려요', alt: '전동차 벽면의 비상통화 버튼을 누르는 승객', width: 560, height: 419 },
      { caption: '직원의 안내를 따라 출구로 이동해요', alt: '승강장에서 직원이 가리키는 출구를 확인하는 승객들', width: 560, height: 419 },
    ],
    category: '피란·돌봄',
    title: '지하철이 터널에 멈추거나 연기가 날 때',
    subtitle: '열차가 역 사이에 멈추면 안내방송을 듣고, 연기나 부상자를 발견하면 객실 비상통화장치로 알리세요.',
    steps: [
      { title: '기관사에게 어느 칸인지 알리기', text: '객실 끝 벽에서 승객용 비상통화장치 표지를 찾아 버튼을 누르세요. “뒤쪽 칸에서 연기가 나요. 혼자 이동하기 어려운 승객 한 명이 있어요”처럼 보이는 상황을 설명하세요. 화재·부상은 119에도 신고하세요.' },
      { title: '열차 밖으로 나가라는 안내가 있는지 듣기', text: '단순 정차나 정전만으로 선로에 내려가지 마세요. 감전이나 다른 열차가 진입할 위험이 있습니다. 화재가 난 객실에서 안전한 인접 칸으로 이동할 수 있으면 화염과 연기에서 멀어지세요.' },
      { title: '승강장에서 대피할 때', text: '직원과 소방관의 안내를 듣고 피난유도등을 따라 이동하세요. 휠체어나 보행 보조기를 쓰는 일행이 계단을 이용할 수 없으면 어느 승강장, 어느 출구 부근인지 직원에게 전하세요.' },
    ],
    caution: '열차 문이 열려도 반대편 선로로 건너지 마세요. 터널 대피가 필요하면 직원이 안전을 확인한 방향과 통로를 따르세요.',
    sources: ['subwayEmergency', 'subwayIntercom', 'ambulance'],
  },
  {
    id: 'relocation',
    examples: [
      { caption: '재난문자에서 집결 장소와 시각을 확인해요', alt: '비상가방 옆에서 휴대전화의 지도 안내를 함께 보는 가족', width: 537, height: 477 },
      { caption: '접수처에서 필요한 이동 지원을 요청해요', alt: '휠체어 이용자와 보호자가 대피소 접수 담당자에게 문의하는 모습', width: 538, height: 477 },
    ],
    category: '피란·돌봄',
    title: '대피 명령·임시거처 이동',
    subtitle: '최신 재난문자나 현장 방송에서 누가 어디로 모여야 하는지 확인하세요.',
    steps: [
      { title: '집결지와 최종 목적지 구분하기', text: '안내에 나온 동네, 시설 이름과 모이는 시각을 확인하세요. 집결지와 머물 시설이 따로 적혀 있으면 일단 안내받은 집결지로 가세요.' },
      { title: '이동이 어려우면 출발 전에 알리기', text: '예를 들어 “휠체어를 쓰는데 입구에 계단이 있어요”처럼 위치와 필요한 도움을 현장 요원에게 말하세요. 이용할 수 있는 출입구나 이동 지원을 확인하세요.' },
      { title: '도착하면 접수·안내처 찾기', text: '함께 온 사람이 모두 도착했는지 확인하세요. 식품 알레르기, 보조기기 충전 등 바로 필요한 도움은 담당자에게 직접 알리세요.' },
    ],
    caution: '지도에서 가장 가까운 민방위 대피소가 숙박·급식까지 제공하는 곳이라고 단정하지 마세요. 그날 운영하는 임시주거시설은 지자체 안내에서 확인하세요.',
    sources: ['temporaryShelters', 'shelterArrival'],
  },
  {
    id: 'child-separation',
    examples: [
      { caption: '경찰에게 아이의 사진과 옷차림을 알려요', alt: '경찰에게 휴대전화 속 아이 사진을 보여 주는 보호자', width: 537, height: 478 },
      { caption: '발견한 아이 곁에서 담당자에게 연락해요', alt: '안내 인력이 벤치에 앉은 아이와 눈높이를 맞추고 통화하는 모습', width: 538, height: 478 },
    ],
    category: '피란·돌봄',
    title: '대피 중 아이와 떨어졌을 때',
    subtitle: '아이가 보이지 않으면 즉시 112에 신고하고 대피시설 안내처에도 알리세요.',
    steps: [
      { title: '마지막으로 본 장소부터 말하기', text: '시설 이름에 층과 출입구를 덧붙이세요. 예를 들어 “체육관 1층 접수대 옆에서 5분 전에 봤어요”라고 하면 찾을 곳이 좁혀집니다.' },
      { title: '오늘 입은 옷과 신발 설명하기', text: '아이의 이름·나이·옷 색깔과 연락받을 번호를 경찰에 알려주세요. 최근 사진이 있으면 보여주되 사진을 찾느라 신고를 미루지 마세요.' },
      { title: '혼자 있는 아이를 발견했다면', text: '그 자리가 안전하면 아이 곁에서 112나 현장 담당자에게 연락하세요. 발견한 장소를 알리고 경찰이나 담당자가 도착할 때까지 함께 있어 주세요.' },
    ],
    caution: '아이의 신상과 보호자 연락처는 신고를 접수한 경찰과 현장 담당자에게 직접 전달하세요. 누구나 보는 게시판에는 개인정보가 남을 수 있습니다.',
    sources: ['missingChild', 'childReport'],
  },
  {
    id: 'medical-device-power',
    examples: [
      { caption: '호흡 보조기 전원이 끊길 위험이 있으면 119에 알려요', alt: '기기의 경고등이 켜진 환자 곁에서 전화하는 보호자', width: 537, height: 478 },
      { caption: '설명서에서 사용할 수 있는 예비 전원을 확인해요', alt: '의료기기와 예비 전원을 앞에 두고 설명서를 보는 사람', width: 538, height: 478 },
    ],
    category: '피란·돌봄',
    title: '의료기기 전원이 끊길 때',
    subtitle: '호흡을 돕는 기기가 멈췄거나 곧 멈출 위험이 있으면 즉시 119에 알리세요.',
    steps: [
      { title: '사용 중인 기기와 남은 시간 알리기', text: '“가정용 인공호흡기를 사용 중이고 예비 전지가 얼마 남지 않았어요”처럼 설명하세요. 시설 이름과 층, 환자의 호흡 상태를 함께 말하세요.' },
      { title: '정해 둔 예비 전원 확인하기', text: '제품 설명서에서 허용한 예비 전원을 사용하세요. 어떤 전원을 연결할 수 있는지 모르면 의료진이나 공급업체에 확인하세요.' },
      { title: '전기가 돌아와도 작동 상태 점검하기', text: '일부 기기는 전원이 끊기면 설정이 초기화됩니다. 경고 표시가 있거나 평소 설정과 다르면 의료진이나 공급업체의 안내를 받으세요.' },
    ],
    caution: '물이 묻은 기기나 젖은 전원선을 콘센트에 꽂지 마세요. 호흡이 곤란하면 충전할 곳을 찾는 동안 구조 요청을 늦추지 마세요.',
    sources: ['medicalPower', 'ambulance'],
  },
];
