// The key and the roof layer share their exact colours. Walls use a darker shade
// from the same family so roof edges and neighbouring buildings stay legible.
export const BUILDING_USES = [
  { id: 'residential', label: '주거·생활', examples: '아파트, 단독·연립주택', day: '#edb872', night: '#e4af73', dayWall: '#d69658', nightWall: '#a57549' },
  { id: 'civic', label: '공공·안전', examples: '소방서, 경찰서, 관공서', day: '#5c9ee7', night: '#84bafa', dayWall: '#407ab7', nightWall: '#426e9e' },
  { id: 'transit', label: '교통', examples: '철도·지하철 역사, 터미널', day: '#47bba9', night: '#78d5c3', dayWall: '#359185', nightWall: '#3d877f' },
  { id: 'commercial', label: '상업·업무', examples: '상업용 건물, 사무실', day: '#df8f89', night: '#eaa69b', dayWall: '#b66f69', nightWall: '#a16f6c' },
  { id: 'industrial', label: '산업', examples: '공장, 창고', day: '#616b77', night: '#9ba7b7', dayWall: '#434b58', nightWall: '#505c6b' },
  { id: 'education', label: '교육', examples: '학교, 대학 건물', day: '#ab93d2', night: '#c4ade6', dayWall: '#8874b0', nightWall: '#8976aa' },
  { id: 'unknown', label: '용도 미확인', examples: '분류할 정보가 부족한 건물', day: '#c1c8c5', night: '#929d9e', dayWall: '#a5afac', nightWall: '#626f72' },
] as const;

export type BuildingUseId = typeof BUILDING_USES[number]['id'];
