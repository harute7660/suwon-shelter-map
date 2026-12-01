import { useState } from 'react';
import { SURVIVAL_SKILLS } from './survivalSkillContent';
import './survivalSkills.css';

const CARDINAL_DIRECTIONS = [
  { name: '북', degrees: 0 }, { name: '동', degrees: 90 },
  { name: '남', degrees: 180 }, { name: '서', degrees: 270 },
];

function CompassPractice() {
  const [degrees, setDegrees] = useState(180);
  return <section className="skill-compass" aria-label="나침반 눈금 연습">
    <svg className="skill-compass-face" viewBox="0 0 100 100" aria-hidden="true">
      <circle cx="50" cy="50" r="34" fill="none" stroke="currentColor" />
      <g textAnchor="middle" dominantBaseline="central">
        <text x="50" y="7">N</text><text x="94" y="50">E</text><text x="50" y="93">S</text><text x="6" y="50">W</text>
      </g>
      <g transform={`rotate(${degrees} 50 50)`} fill="#2d6155">
        <path d="M50 22 58 45 52.5 41 52.5 67 47.5 67 47.5 41 42 45Z" />
        <circle cx="50" cy="50" r="4" />
      </g>
    </svg>
    <div>
      <strong>진행 화살표 돌려 보기</strong>
      <p>자북을 위에 고정한 연습 그림이에요. 북쪽 0°에서 시계 방향으로 각도가 커지고, 360°에서 다시 북쪽이 돼요.</p>
      <div className="skill-compass-choices" role="group" aria-label="연습할 방향">
        {CARDINAL_DIRECTIONS.map(direction => <button key={direction.degrees} type="button"
          aria-pressed={degrees === direction.degrees} onClick={() => setDegrees(direction.degrees)}>
          {direction.name} {direction.degrees}°
        </button>)}
      </div>
    </div>
  </section>;
}

export function SurvivalSkills() {
  const [selected, setSelected] = useState(SURVIVAL_SKILLS[0]);

  return <div className="survival-skills">
    <nav className="survival-skill-picker" aria-label="생존 수칙 주제">
      {SURVIVAL_SKILLS.map(skill => <button key={skill.name} type="button"
        aria-pressed={skill === selected} onClick={() => setSelected(skill)}>{skill.name}</button>)}
    </nav>
    <article className="survival-skill-content" aria-label={selected.name} key={selected.name}>
      <h3>{selected.title}</h3>
      <p className="prep-first-action">{selected.summary}</p>
      {selected.compassPractice && <CompassPractice />}
      {selected.references && <dl className="survival-skill-reference">
        {selected.references.map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}
      </dl>}
      <ol className="prep-steps">{selected.steps.map(([label, instruction]) =>
        <li key={label}><strong>{label}</strong><p>{instruction}</p></li>)}</ol>
      <p className="prep-caution"><strong>주의할 점</strong>{selected.caution}</p>
      <div className="survival-practice">
        {selected.practice.map(([title, text]) => <details key={title}><summary>{title}</summary><p>{text}</p></details>)}
      </div>
      <div className="prep-sources"><span>참고 안내</span>
        {selected.sources.map(([label, url]) => <a key={url} href={url} target="_blank" rel="noopener noreferrer">{label} ↗</a>)}
      </div>
    </article>
  </div>;
}
