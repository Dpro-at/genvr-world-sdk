import { platforms, type Names, type Platform } from '../../src/live-platforms';
import { Check } from 'lucide-react';
export function Platforms({
  value,
  change,
  names = false,
}: {
  value: Names;
  change: (v: Names, added?: Platform) => void;
  names?: boolean;
}) {
  return (
    <div className="ld-platforms">
      <strong>Where will you stream?</strong>
      <div>
        {(Object.keys(platforms) as Platform[]).map((id) => {
          const on = Object.hasOwn(value, id);
          return (
            <div key={id}>
              <button
                aria-pressed={on}
                onClick={() => {
                  const next = { ...value };
                  if (on) delete next[id];
                  else next[id] = '';
                  change(next, on ? undefined : id);
                }}
              >
                <img style={{backgroundColor:{youtube:'#00ffff',twitch:'#6eb900',kick:'#00bfdd',instagram:'#1ecf93',facebook:'#e7880d',tiktok:'#ffffff'}[id]}} src={'/live/' + id + '.svg'} alt="" />
                {platforms[id]}
                {on && <Check />}
              </button>
              {names && on && (
                <input
                  dir="auto"
                  aria-label={platforms[id] + ' name'}
                  placeholder="@name"
                  value={value[id]}
                  maxLength={40}
                  onChange={(e) => change({ ...value, [id]: e.target.value })}
                />
              )}
            </div>
          );
        })}
      </div>
      <small>Labels only. No account connects and no stream starts.</small>
    </div>
  );
}
