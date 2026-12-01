import { SOURCES, type SourceId } from './content';

export function SourceLinks({ ids }: { ids: SourceId[] }) {
  return <div className="prep-sources">
    <span>참고 안내</span>
    {ids.map(id => <a key={id} href={SOURCES[id].url} target="_blank" rel="noopener noreferrer">{SOURCES[id].label} ↗</a>)}
  </div>;
}
