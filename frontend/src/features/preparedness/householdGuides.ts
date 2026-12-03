import type { Guide } from './civilianGuides';

export const HOUSEHOLD_SOURCES = {
  carbonMonoxide: {
    label: '경기도 소방관 인터뷰 · 밀폐 공간의 일산화탄소 중독',
    url: 'https://www.gg.go.kr/myggd/vol201/3_3.php',
  },
  powerOutage: {
    label: '미국 질병통제예방센터 · 정전 중 발전기와 난방 안전',
    url: 'https://www.cdc.gov/natural-disasters/response/what-to-do-protect-yourself-during-a-power-outage.html',
  },
  coAlarm: {
    label: '미국 소비자제품안전위원회 · 일산화탄소 경보 시 대피',
    url: 'https://www.cpsc.gov/safety-education/safety-guides/carbon-monoxide/carbon-monoxide-fact-sheet',
  },
  returnHome: {
    label: '미국 적십자 · 귀가 전 건물 안전 확인',
    url: 'https://www.redcross.org/get-help/disaster-relief-and-recovery-services/home-structural-elements.html',
  },
} as const;

export const HOUSEHOLD_GUIDES: Guide[] = [
  {
    id: 'carbon-monoxide',
    examples: [
      { caption: '겹옷과 담요로 체온을 지켜요', alt: '어르신의 어깨에 담요를 덮어 주는 가족', width: 656, height: 435 },
      { caption: '경보가 울리면 밖으로 나와 119에 신고해요', alt: '아파트 밖으로 나온 가족 곁에서 전화로 신고하는 사람', width: 656, height: 435 },
    ],
    category: '장기 생활·귀가',
    title: '난방 중단·일산화탄소',
    subtitle: '일산화탄소 경보가 울리거나 중독이 의심되면 모두 신선한 공기가 있는 곳으로 나와 119에 신고하세요.',
    steps: [
      { title: '실내에서 숯불이나 발전기 쓰지 않기', text: '창문을 열어도 지하실·차고·대피소 안에서 휴대용 연료 발전기를 돌리거나 숯불을 피우면 위험합니다. 가스레인지로 방을 데우지 마세요.' },
      { title: '대체 난방 장소 확인하기', text: '마른 옷을 겹쳐 입고 담요를 사용하세요. 실내가 계속 추우면 대피소 담당자에게 난방이 되는 공간과 안전하게 이동할 수 있는지 물어보세요.' },
      { title: '경보나 두통·어지럼증에 대응하기', text: '연료를 쓰는 곳에서 증상이 생기면 원인을 찾느라 머물지 마세요. 밖에서 119에 건물명과 층, 함께 있던 사람 수와 증상을 알려주세요.' },
    ],
    caution: '일산화탄소는 색과 냄새가 없습니다. 냄새가 나지 않아도 위험하며, 구조대가 들어가도 된다고 안내할 때까지 밖에서 기다리세요.',
    sources: ['carbonMonoxide', 'powerOutage', 'coAlarm', 'ambulance'],
  },
  {
    id: 'outage-food',
    examples: [
      { caption: '냉장고 문을 닫고 정전 시각을 적어요', alt: '닫힌 냉장고 옆에서 시계를 보고 메모하는 사람', width: 656, height: 435 },
      { caption: '상온 보관 식품을 먼저 꺼내요', alt: '선반에서 통조림과 크래커를 고르는 사람', width: 656, height: 435 },
    ],
    category: '장기 생활·귀가',
    title: '장시간 정전·냉장식품',
    subtitle: '전기가 끊긴 시각을 적고 냉장고와 냉동실 문을 닫아 두세요.',
    steps: [
      { title: '냉장실은 최대 4시간', text: '평소 정상 냉장 상태였고 문을 계속 닫아 둔 경우의 기준입니다. 정전이 길어질 때는 상온 보관이 가능한 간편식부터 꺼내 쓰세요.' },
      { title: '상하기 쉬운 음식부터 구분하기', text: '정전 후 4시간이 지났고 얼음 등으로 차갑게 유지하지 못했다면 냉장실에 있던 우유·생고기·생선·남은 반찬은 버리세요.' },
      { title: '냉동실은 채워진 정도 확인하기', text: '문을 닫아 둔 냉동실은 가득 찼을 때 약 48시간, 반쯤 찼을 때 약 24시간 냉기를 유지합니다. 전기가 돌아오면 식품에 얼음 결정이 남아 있는지 확인하세요. 결정이 남은 식품은 다시 냉동할 수 있습니다.' },
    ],
    caution: '언제부터 냉장이 끊겼는지 모르고 보관 온도도 확인할 수 없다면 상하기 쉬운 음식은 버리세요. 한입 맛보거나 냄새를 맡는 것으로 안전 여부를 판단할 수 없습니다.',
    sources: ['foodSafety'],
  },
  {
    id: 'return-home',
    examples: [
      { caption: '통제선 밖에서 출입 가능 여부를 물어요', alt: '아파트 앞 안전 펜스 밖에서 현장 담당자의 안내를 듣는 주민', width: 656, height: 435 },
      { caption: '건물에 큰 균열이 보이면 안전한 곳에서 알려요', alt: '길 건너에서 건물에 난 균열을 보며 전화하는 주민', width: 656, height: 435 },
    ],
    category: '장기 생활·귀가',
    title: '대피 후 집으로 돌아갈 때',
    subtitle: '거주 지역에 복귀해도 된다는 안내를 확인한 뒤, 건물에 들어가기 전에 바깥에서 위험 징후를 살피세요.',
    steps: [
      { title: '지역 복귀와 건물 출입 확인하기', text: '귀가 안내가 나와도 내 건물 입구에 출입 통제선이나 점검 표지가 있으면 밖에서 기다리세요. 출입 가능 여부를 현장 담당자에게 확인하세요.' },
      { title: '무너질 위험과 끊어진 전선 살피기', text: '기둥이 기울었거나 외벽에 큰 균열이 보이면 들어가지 마세요. 늘어진 전선과 전선이 닿은 물체에서 떨어져 담당자에게 위치를 알려주세요.' },
      { title: '가스 냄새나 새는 소리가 나면', text: '불을 켜거나 전기 스위치를 만지지 말고 건물에서 멀어지세요. 안전한 곳에서 119에 주소와 이상을 발견한 위치를 알려주세요.' },
    ],
    caution: '짐을 찾으려고 통제선을 넘거나 걸린 문을 억지로 열지 마세요. 손상된 건물은 전문가가 안전을 확인할 때까지 들어가지 마세요.',
    sources: ['returnHome', 'gasLeak', 'powerOutage'],
  },
];
