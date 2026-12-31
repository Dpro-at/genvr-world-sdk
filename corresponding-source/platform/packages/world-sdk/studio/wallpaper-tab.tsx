import type { ReactNode } from 'react';
import { Activity, Ban, Box, Check, Cloud, CloudRain, Eye, Frame, Hand, House, Image as ImageIcon, MapPin, Moon, MousePointer2, Orbit, Pin, Snowflake, Sofa, Sparkles, Sun, Sunset, Trash2, User, Users } from 'lucide-react';
import type { StudioWallpaperState, WallpaperChange, WallpaperMovement } from './wallpaper-view';

/** A thing in the world that moves by itself: a sheet of drawings, with the names of its movements. */
export interface MovingThing { id: string; name: string; plays: string[] }
type SavedAsset = { id: string; files: readonly { path: string; data: string }[] };
const readPlays = new WeakMap<object, string[] | null>();
/** The movements inside a picture file (glTF, the first part of a .glb); null when it stands still. */
export function pictureMovements(asset: SavedAsset): string[] | null {
  const known = readPlays.get(asset); if (known !== undefined) return known;
  let plays: string[] | null = null;
  try {
    const data = asset.id.startsWith('local.picture.') ? asset.files.find(f => f.path.endsWith('.glb'))?.data : undefined;
    if (data) {
      const head = atob(data.slice(0, 28)), size = [12, 13, 14, 15].reduce((n, at, i) => n + head.charCodeAt(at) * 256 ** i, 0);
      if (size > 0 && size < 1_000_000) {
        const bytes = Uint8Array.from(atob(data.slice(0, Math.ceil((20 + size) / 3) * 4)), c => c.charCodeAt(0));
        const model = JSON.parse(new TextDecoder().decode(bytes.subarray(20, 20 + size))) as { materials?: { extras?: { genvrDrawings?: { rest?: unknown[]; plays?: { name?: unknown }[] } } }[] };
        const sheet = model.materials?.find(m => m.extras?.genvrDrawings)?.extras?.genvrDrawings;
        if (sheet) plays = (sheet.plays ?? []).flatMap(p => typeof p.name === 'string' ? [p.name] : []);
      }
    }
  } catch { /* not a picture of ours */ }
  readPlays.set(asset, plays); return plays;
}
export function movingThings(world: { instances: readonly { instanceId: string; itemId: string; name?: string }[] }, assets: readonly SavedAsset[]): MovingThing[] {
  const sheets = new Map(assets.flatMap(a => { const plays = pictureMovements(a); return plays ? [[a.id, plays] as const] : []; }));
  return world.instances.flatMap(i => sheets.has(i.itemId) ? [{ id: i.instanceId, name: i.name ?? 'Moving picture', plays: sheets.get(i.itemId)! }] : []);
}

type Pick<T extends string> = { id: T; label: string; Icon: typeof Check };
const VIEWS: Pick<WallpaperMovement>[] = [{ id: 'still', label: 'Still', Icon: ImageIcon }, { id: 'turns', label: 'Turns', Icon: Orbit }, { id: 'follows', label: 'Follows me', Icon: User }];
const DEPTHS: Pick<'off' | 'pointer'>[] = [{ id: 'off', label: 'Off', Icon: Ban }, { id: 'pointer', label: 'Pointer', Icon: MousePointer2 }];
const TIMES: Pick<'day' | 'sunset' | 'night' | 'built'>[] = [{ id: 'day', label: 'Day', Icon: Sun }, { id: 'sunset', label: 'Sunset', Icon: Sunset }, { id: 'night', label: 'Night', Icon: Moon }, { id: 'built', label: 'As built', Icon: Pin }];
const SKIES: Pick<'clear' | 'rain' | 'snow'>[] = [{ id: 'clear', label: 'Clear', Icon: Sparkles }, { id: 'rain', label: 'Rain', Icon: CloudRain }, { id: 'snow', label: 'Snow', Icon: Snowflake }];
const PLACES: Pick<string>[] = [{ id: 'sit', label: 'Sits here', Icon: Sofa }, { id: 'look', label: 'Looks out', Icon: Eye }, { id: 'home', label: 'Small home', Icon: House }, { id: 'throw', label: 'Throws paper notes', Icon: Hand }, { id: 'bin', label: 'Waste basket', Icon: Trash2 }];

function Part({ title, children }: { title: string; children: ReactNode }) {
  return <section className="flex flex-col gap-1.5"><h3 className="text-[11px] font-black tracking-wide text-ink/50 uppercase">{title}</h3>{children}</section>;
}
function Choice<T extends string>({ label, value, options, onChange }: { label: string; value: T; options: Pick<T>[]; onChange: (id: T) => void }) {
  return <div role="radiogroup" aria-label={label} className="grid grid-cols-2 gap-1">{options.map(({ id, label: name, Icon }) => <button key={id} type="button" role="radio" aria-checked={value === id} onClick={() => { if (value !== id) onChange(id); }}
    className={`inline-flex min-w-0 items-center gap-1.5 rounded-lg px-2 py-1.5 text-left text-xs font-bold ${value === id ? 'bg-ink text-on-brand' : 'bg-paper hover:bg-ink/10'}`}><Icon aria-hidden className="size-4 shrink-0" /><span className="truncate">{name}</span></button>)}</div>;
}
function Switch({ label, note, Icon, on, onChange }: { label: string; note?: string; Icon: typeof Check; on: boolean; onChange: (on: boolean) => void }) {
  return <button type="button" role="switch" aria-checked={on} aria-label={label} onClick={() => onChange(!on)} className="flex w-full items-center gap-2 rounded-lg px-1 py-1.5 text-left text-xs hover:bg-ink/5">
    <Icon aria-hidden className="size-4 shrink-0" /><span className="min-w-0 flex-1"><b className="block">{label}</b>{note ? <span className="block text-ink/55">{note}</span> : null}</span>
    <span aria-hidden className={`relative h-5 w-9 shrink-0 rounded-full ${on ? 'bg-ink' : 'bg-ink/25'}`}><span className={`absolute top-0.5 size-4 rounded-full bg-surface ${on ? 'right-0.5' : 'left-0.5'}`} /></span></button>;
}

/** The tab Live wallpaper: what the desktop shows of this world. Every choice is saved by the host at once; Use it stays in the top bar. */
export function WallpaperTab({ state, busy, moving, selected, onSet, onMake, onPick }: { state: StudioWallpaperState; busy: boolean; moving: MovingThing[]; selected?: string; onSet: (change: WallpaperChange) => void; onMake?: () => void; onPick: (id: string) => void }) {
  if (state.made === false) return <div className="flex flex-col items-start gap-3 p-3 text-xs">
    <ImageIcon aria-hidden className="size-8 text-ink/50" />
    <p>Show this world on your desktop, behind your windows. Nothing in it changes; it moves from Games to Live wallpapers.</p>
    {onMake ? <button type="button" disabled={busy} onClick={onMake} className="inline-flex items-center gap-1.5 rounded-lg border border-ink/20 px-3 py-2 font-bold hover:bg-ink/10 disabled:opacity-50"><ImageIcon aria-hidden className="size-4" />Make it a live wallpaper</button> : null}
  </div>;
  const s = state.settings, view = state.movement ?? 'still'; if (!s) return null;
  const places = PLACES.flatMap(p => { const n = state.places?.filter(k => k === p.id).length ?? 0; return n ? [{ ...p, n }] : []; });
  return <div className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto p-3">
    <Part title="View">
      <Choice label="Movement of the picture" value={view} options={VIEWS} onChange={id => onSet({ view: id })} />
      {view === 'still' && state.depth !== undefined && state.frame !== undefined ? <>
        <p className="mt-1 flex items-center gap-2 px-1 text-xs"><Box aria-hidden className="size-4 shrink-0" /><span><b className="block">Depth</b><span className="text-ink/55">The room shifts with your pointer</span></span></p>
        <Choice label="Depth" value={state.depth} options={DEPTHS} onChange={depth => onSet({ depth })} />
        <Switch label="Frame" note="Agents may step over it" Icon={Frame} on={state.frame} onChange={frame => onSet({ frame })} />
      </> : null}
    </Part>
    <Part title="Weather and time">
      <Switch label="Real time and weather" Icon={Cloud} on={s.real} onChange={real => onSet({ real })} />
      {s.real ? <>
        <label className="flex items-center gap-2 px-1 text-xs"><MapPin aria-hidden className="size-4 shrink-0" /><b className="flex-1">City</b>
          <select value={s.city ?? ''} onChange={e => onSet({ city: e.target.value || null })} className="min-w-0 max-w-36 rounded-lg border border-ink/15 bg-paper px-2 py-1.5">
            <option value="">{state.here ? `Here (${state.here})` : 'Here'}</option>{state.cities?.map(c => <option key={c}>{c}</option>)}</select></label>
        <p className="px-1 text-[11px] text-ink/50">Weather from MET Norway</p>
      </> : <><Choice label="Time of day" value={s.time} options={TIMES} onChange={time => onSet({ time })} />
        {s.time !== 'built' ? <Choice label="Weather" value={s.weather} options={SKIES} onChange={weather => onSet({ weather })} /> : null}</>}
    </Part>
    <Part title="Who lives here">
      <Switch label="My agents" Icon={Users} on={s.agents} onChange={agents => onSet({ agents })} />
      <Switch label="My figure" Icon={User} on={s.me} onChange={me => onSet({ me })} />
      {s.agents ? places.length ? <ul aria-label="Places for agents" className="flex flex-col gap-0.5">{places.map(({ id, label, Icon, n }) => <li key={id} className="flex items-center gap-2 px-1 py-1 text-xs"><Icon aria-hidden className="size-4 shrink-0 text-ink/60" />{label}{n > 1 ? ` (${n} places)` : ''}</li>)}</ul>
        : <p className="px-1 text-xs text-ink/55">No places for them yet. Say in the chat where they may sit.</p> : null}
    </Part>
    <Part title="What moves">
      {moving.length ? <ul className="flex flex-col gap-0.5">{moving.map(m => <li key={m.id}><button type="button" aria-pressed={selected === m.id} title={`Show ${m.name} in the world`} onClick={() => onPick(m.id)} className={`flex w-full items-center gap-2 rounded-lg px-1 py-1.5 text-left text-xs ${selected === m.id ? 'bg-ink/10' : 'hover:bg-ink/5'}`}>
        <Activity aria-hidden className="size-4 shrink-0" /><span className="min-w-0"><b className="block truncate">{m.name}</b>{m.plays.length ? <span className="block truncate text-ink/55">{m.plays.join(', ')}</span> : null}</span></button></li>)}</ul>
        : <p className="px-1 text-xs text-ink/55">Nothing moves by itself yet. Say in the chat what should move.</p>}
    </Part>
  </div>;
}
