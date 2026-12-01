const octoberReport = {
  period: '2026년 10월',
  label: '유엔 인권감시단 · 10월 보고서 (영문)',
  url: 'https://ukraine.ohchr.org/en/Protection-of-Civilians-in-Armed-Conflict-October-2026',
};

const octoberDetails = {
  period: '2026년 10월',
  label: '유엔 인권감시단 · 10월 상세 보고서 (영문 PDF)',
  url: 'https://ukraine.ohchr.org/sites/default/files/2026-11/Ukraine%20-%20protection%20of%20civilians%20in%20armed%20conflict%20%28October%29_ENG.pdf',
};

type CaseNote = {
  title: string;
  observation: string;
  action: string;
  source: typeof octoberReport;
  illustration?: { file: string; alt: string; caption: string };
};

const cases: Readonly<Record<string, CaseNote>> = {
  evacuate: {
    title: '공습으로 인한 정전과 단수',
    observation: '유엔은 러시아군의 미사일·드론 공격으로 우크라이나 여러 지역에서 전기가 끊기고 일부 도시에서는 수도 공급도 중단됐다고 기록했습니다. 같은 달 우크라이나군도 러시아가 점령한 우크라이나 지역의 전력시설을 공격했다고 보고했습니다.',
    action: '평소 대피소까지 가는 계단과 입구를 확인하고 손전등을 찾기 쉬운 곳에 두세요. 공습경보가 울리면 창가에서 벗어나 가까운 대피소로 이동하고, 휴대전화 통신이 끊기면 라디오나 현장 방송으로 다음 안내를 들으세요.',
    source: octoberReport,
    illustration: {
      file: 'air-alert.webp',
      alt: '두 사람이 창가에서 건물 안쪽으로 이동한 뒤 휴대용 라디오의 주파수를 맞추는 두 컷',
      caption: '민간인 대피 예시 · AI 생성 픽셀툰',
    },
  },
  drone: {
    title: '공원에서 발생한 드론 공격',
    observation: '10월 19일 우크라이나 하르키우주의 한 공원에서 드론 공격이 발생했습니다. 유엔은 이곳에 있던 어린이와 다른 주민들이 숨지거나 다친 사실을 확인했습니다.',
    action: '야외에서 공습경보를 들으면 기체를 찍으려고 머무르지 말고 가까운 대피 장소로 가세요. 길에서 잔해를 발견하면 손대지 말고 안전한 곳에서 112에 위치를 알리세요.',
    source: octoberDetails,
    illustration: {
      file: 'drone-debris.webp',
      alt: '어른이 아이 손을 잡고 길 위의 미확인 물체에서 멀어진 뒤, 실내에서 전화로 신고하는 두 컷',
      caption: '낙하물 발견 시 신고 예시 · AI 생성 픽셀툰',
    },
  },
  shelling: {
    title: '포성이 멎은 뒤에도 위험이 남아요',
    observation: '유엔이 우크라이나에서 확인한 10월 민간인 사상자 중 146명은 포격이나 다연장로켓 공격으로 숨지거나 다쳤습니다. 헤르손 지역에서는 일시 휴전 중에도 지뢰로 인한 민간인 피해가 확인됐습니다.',
    action: '폭발음이 멎어도 피해를 확인하러 밖으로 나가지 마세요. 이동 허가 후 길에서 낯선 금속 물체를 발견하면 만지지 말고, 주변 사람에게 알린 뒤 안전한 곳에서 신고하세요.',
    source: octoberDetails,
  },
  survive: {
    title: '전기가 끊기자 물을 받기도 어려워졌어요',
    observation: '우크라이나의 일부 도시는 전력·난방 시설이 피해를 입은 뒤 수도 공급까지 일시적으로 멈췄습니다. 당국은 전국에서 지역별로 시간을 나눠 전력 공급을 중단했습니다.',
    action: '정전이 길어질 때를 대비해 식수와 바로 먹을 음식을 따로 두세요. 물을 받으러 가기 전에는 현장 방송으로 급수 장소와 시간을 확인하고, 마실 수 있는 물인지 물어보세요.',
    source: octoberReport,
  },
  health: {
    title: '구호품을 받던 주민과 구조 인력의 피해',
    observation: '유엔은 11월 2일 우크라이나 남동부에서 구호품을 받기 위해 주민들이 모인 곳이 폭격을 받았다고 보고했습니다. 11월 17일 발표 당시 주민과 응급 대응 인력을 포함해 수십 명의 민간인 사망을 확인했고, 전체 피해를 계속 조사하고 있었습니다.',
    action: '폭발이 계속되거나 건물이 무너질 위험이 있으면 구조하러 들어가지 마세요. 안전한 곳에서 119에 현장 위치, 보이는 위험과 부상자 수를 아는 범위에서 알리세요.',
    source: {
      period: '2026년 11월',
      label: '유엔 인권감시단 · 11월 17일 발표 (영문)',
      url: 'https://ukraine.ohchr.org/en/In-Ukraine-Civilians-Die-at-Alarming-Rates-Amid-Intensifying-Attacks-UN-Human-Rights-Officials-Say',
    },
  },
};

export function hasConflictCase(guideId: string): boolean {
  return Object.hasOwn(cases, guideId);
}

export function ConflictCase({ guideId }: { guideId: string }) {
  if (!hasConflictCase(guideId)) return null;
  const note = cases[guideId];
  return (
    <section className="prep-conflict-case" id="prep-conflict-case" tabIndex={-1} aria-labelledby="prep-conflict-title">
      <p className="prep-conflict-date">러시아·우크라이나 전쟁 사례 · {note.source.period}</p>
      <h4 id="prep-conflict-title">{note.title}</h4>
      <p>{note.observation}</p>
      <p className="prep-conflict-note"><strong>우리 지역에서 대비할 점</strong> {note.action}</p>
      {note.illustration && (
        <figure className="prep-conflict-art">
          <img src={`/images/preparedness/${note.illustration.file}`} alt={note.illustration.alt} width="1200" height="600" loading="lazy" />
          <figcaption>{note.illustration.caption}</figcaption>
        </figure>
      )}
      <div className="prep-sources">
        <a href={note.source.url} target="_blank" rel="noopener noreferrer">{note.source.label} ↗</a>
      </div>
    </section>
  );
}
