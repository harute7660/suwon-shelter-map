type BagProduct = { productId: string; label: string };

// Direct, non-affiliate examples. Keep medicines and personal documents local.
export const BAG_PRODUCTS: Readonly<Record<string, BagProduct>> = {
  'water': { productId: '7674687852', label: '500mL 생수' },
  'food': { productId: '7673161101', label: '개별 포장 에너지바' },
  'light': { productId: '8423434999', label: '건전지식 LED 헤드랜턴' },
  'radio': { productId: '1085232082', label: '휴대용 AM/FM 라디오' },
  'power': { productId: '7869821820', label: '보조배터리와 C타입 케이블' },
  'first-aid': { productId: '6701223671', label: '멸균 거즈' },
  'medicine': { productId: '9632041044', label: '복용약을 담는 빈 파우치' },
  'warmth': { productId: '9531677569', label: '은박 보온 담요' },
  'mask': { productId: '6135951711', label: '개별 포장 KF94 마스크' },
  'hygiene': { productId: '9294049422', label: '휴대용 종이비누' },
  'whistle': { productId: '8502653017', label: '휴대용 호루라기' },
  'documents': { productId: '7981991720', label: '연락처를 담는 지퍼 파우치' },
  'multitool': { productId: '9066397144', label: '배터리 덮개용 소형 드라이버 세트' },
  'work-gloves': { productId: '182188910', label: '미끄럼 방지 작업 장갑' },
  'repair-tape': { productId: '9433061269', label: '천 보수테이프' },
  'collapsible-bottle': { productId: '7078590760', label: '접이식 식수통 · 2L 옵션' },
  'rain-poncho': { productId: '9000939063', label: '휴대용 판초 우의' },
  'paper-map': { productId: '4863157066', label: '동네 약도에 표시할 연필' },
};
