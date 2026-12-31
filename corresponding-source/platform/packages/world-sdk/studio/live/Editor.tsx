import {Looks,type Template} from './Looks';
import { Pick, languages, type Pickable } from './Pick';
import { Platforms } from './Platforms';
import type { Names } from '../../src/live-platforms';
import type { LiveOperation } from '../../src/live-actions.js';
import { useEffect, useRef, useState } from 'react';
import {
  Send as SendIcon,
  UserPlus,
  MessageCircleQuestion,
  ChartColumn,
  Gift,
  Heart,
  X,
  Sparkles,
  Check,
  Bookmark,
  MessageSquarePlus,
  ArrowLeft,
  Undo2,
  Redo2,
  Monitor,
  Camera,
  Image,
  Type,
  Layers,
  ChevronDown,
  Box,
  Settings2,
  Radio,
  Play,
  Users,
  Coffee,
  Flag,
  Shield,
  Pause,
  RefreshCw,
  Clapperboard,
  FileVideo,
  MessagesSquare,
  Clock,
  Target,
  Eye,
  PanelRight,
  SlidersHorizontal,
  UserRound,
  Keyboard,
  Palette,
  Smartphone,
  Circle,
  RectangleHorizontal,
  RectangleVertical,
  TextAlignCenter,
  TextAlignEnd,
  TextAlignStart,
  List,
  Quote,
} from 'lucide-react';
import { Stage, asData, asset, type Card, type Format, type Manifest, type Send } from './Stage';

const scenes = { Starting: Play, Live: Radio, Guest: Users, Break: Coffee, Ending: Flag, Privacy: Shield };
const parts = {
  backdrop: Image,
  screen: Monitor,
  game: Monitor,
  field: Monitor,
  camera: Camera,
  guest: Users,
  title: Type,
  chat: MessagesSquare,
  clock: Clock,
  goal: Target,
};
const layouts: Pickable[] = [
  { value: 'wide', name: 'Wide · 16:9', icon: <Monitor /> },
  { value: 'tall', name: 'Tall · 9:16', icon: <Smartphone /> },
];
const shapes: Pickable[] = [
  { value: 'Auto', name: 'Auto', icon: <Sparkles /> },
  { value: 'Round', name: 'Round', icon: <Circle /> },
  { value: 'Portrait', name: 'Portrait', icon: <RectangleVertical /> },
  { value: 'Wide', name: 'Wide', icon: <RectangleHorizontal /> },
];
const alignments: Pickable[] = [
  { value: 'center', name: 'Centre', icon: <TextAlignCenter /> },
  { value: 'start', name: 'Start', icon: <TextAlignStart /> },
  { value: 'end', name: 'End', icon: <TextAlignEnd /> },
];
const wordings = {
  ...scenes,
  ...parts,
  live: Radio,
  host: UserRound,
  Follow: UserPlus,
  Subscribe: Heart,
  Tip: Gift,
  Question: MessageCircleQuestion,
  pollTitle: ChartColumn,
  quote: Quote,
};
function wordingIcon(key: string) {
  const Icon = wordings[key.replace(/Note$/, '') as keyof typeof wordings] ?? (/\d$/.test(key) ? List : Type);
  return <Icon />;
}
export type Design = Format & {
  template?: boolean;
  lookId?: string;
  platforms?: Names | undefined;
  scene: string;
  shape: string;
  hidden: string[];
  hideCamera: boolean;
  hideTicker: boolean;
  sources: Record<string, string>;
  typeSize: number;
  alignment: string;
  ink: string;
  texts: Record<'en' | 'ar', Record<string, string>>;
  camera: string;
  program: string;
  guest: string;
  backdrop: string;
};
export function initial(format: Format): Design {
  return {
    ...format,
    sources: {},
    typeSize: 0,
    alignment: 'center',
    ink: '',
    scene: 'Live',
    shape: 'Auto',
    hidden: [],
    hideCamera: false,
    hideTicker: false,
    texts: { ar: {}, en: {} },
    camera: '',
    guest: '',
    backdrop: '',
    program: '',
  };
}
const worlds = ['blocky', 'anime', 'voxel', 'realistic'],
  avatars = ['robot', 'classic', 'anime-boy'];
const labels: Record<string, string> = {
  screen: 'Program',
  game: 'Game',
  field: 'Program',
  slot: 'Chat & alerts',
  clock: 'Timer',
  list: 'List',
  keys: 'Keyboard',
  metric: 'Counter',
  live: 'Live badge',
};
const pretty = (s: string) => labels[s] || s.replace(/([a-z])([A-Z0-9])/g, '$1 $2').replace(/^./, (x) => x.toUpperCase());
type Props = {
  beforeClose?: { current: () => Promise<boolean> } | undefined;
  hosted: boolean;
  obsControl?: boolean;

  canSave: boolean;
  run: React.RefObject<((op: LiveOperation) => unknown) | null>;
  activity: string[];
  connected: boolean;
  kit: Card;
  catalog: Card[];
  ui:Format["lang"];
  looks:Template[];
  loadTemplate:(id:string)=>Promise<{kit:string;design:Design}>;
  saveLook:(name:string,kit:string,design:Design)=>Promise<unknown>;
  start: Design;
  name: string;
  onSave: (d: Design) => Promise<boolean>;
  back: () => void;
};
/** The avatar pictures are whole bodies with room around them. A camera shows a person: head and shoulders. */
function bust(img: HTMLImageElement) {
  const whole = document.createElement('canvas'),
    w = (whole.width = img.naturalWidth),
    h = (whole.height = img.naturalHeight),
    from = whole.getContext('2d', { willReadFrequently: true })!;
  from.drawImage(img, 0, 0);
  const seen = from.getImageData(0, 0, w, h).data;
  const row = (y: number) => {
    let first = -1, last = -1;
    for (let x = 0; x < w; x++) if (seen[(y * w + x) * 4 + 3]! > 128) { if (first < 0) first = x; last = x; }
    return first < 0 ? null : (first + last) / 2;
  };
  let top = 0, bottom = h - 1;
  while (top < h - 1 && row(top) === null) top++;
  while (bottom > top && row(bottom) === null) bottom--;
  const tall = bottom - top + 1,
    side = Math.round(tall / 2),
    centre = row(Math.min(bottom, top + Math.round(tall / 10))) ?? w / 2,
    out = document.createElement('canvas');
  out.width = out.height = Math.max(480, side);
  out.getContext('2d')!.drawImage(img, centre - side / 2, top - side / 10, side, side, 0, 0, out.width, out.height);
  return out.toDataURL('image/webp', 0.9);
}

export function Editor({
  hosted, obsControl,

  canSave,
  beforeClose,
  kit: original, catalog,ui,looks,loadTemplate,saveLook,
  start,
  back,
  name,
  onSave,
  run,
  activity,
  connected,
}: Props) {
  const [status, setStatus] = useState(''),
    [event, setEvent] = useState(''),
    [chat, setChat] = useState('');
  const [history, setHistory] = useState({ steps: [start], at: 0 });
  const design = history.steps[history.at]!;
  const kit=catalog.find(c=>c.id===design.lookId) || original;
  const [changing,change]=useState(false);
  async function changeLook(next?:string,id?:string){
    const t=id?await loadTemplate(id):undefined;
    const lookId=t?.kit||next;
    if(!lookId||!catalog.some(c=>c.id===lookId))throw Error('Unknown look');
    const style=t?.design;
    edit(style?{lookId,ink:style.ink,typeSize:style.typeSize,alignment:style.alignment,hideTicker:style.hideTicker,hideCamera:style.hideCamera,hidden:style.hidden,shape:style.shape,...(!design.backdrop&&style.backdrop?{backdrop:style.backdrop,sources:{...design.sources,backdrop:style.sources.backdrop||'Picture'}}:{})}:{lookId});
    return {kit:lookId};
  }
  const [ink,setInk]=useState('#ffffff');
  const [part, pick] = useState('scene'),
    [tools, setTools] = useState<[string, string][]>([]),
    [visible, setVisible] = useState<string[]>([]),
    [manifest, setManifest] = useState<Manifest>();
  const [error, setError] = useState(''),
    [note, setNote] = useState(''),
    [retry, setRetry] = useState(0),
    [paused, setPaused] = useState(false),
    [preview, setPreview] = useState(false);
  const last = useRef(start),
    pending = useRef(Promise.resolve(true));
  function flush(force = false) {
    if (!canSave) return Promise.resolve(true);
    pending.current = pending.current.then(async () => {
      if (last.current === design && !force) {
        setStatus('');
        return true;
      }
      setStatus('Saving…');
      try {
        if (!(await onSave(design))) throw Error();
        last.current = design;
        setStatus('Saved locally');
        return true;
      } catch (error) {
        const reason =
          error instanceof Error && error.message === 'live_capacity' ? '200 active works. Remove one before creating another.' : error instanceof Error && error.message === 'live_conflict' ? 'Changed elsewhere. Reopen this Live.' : error instanceof Error && error.message === 'Live kit exceeds 16 MB.'
            ? 'Kit exceeds 16 MB. Use smaller pictures.'
            : error instanceof Error && error.name === 'QuotaExceededError'
              ? 'Storage is full.'
              : 'Your changes did not reach local storage.';
        setStatus('Could not save. ' + reason + ' Your work is still open here.');
        return false;
      }
    });
    return pending.current;
  }
  if (beforeClose) beforeClose.current = () => flush();
  useEffect(() => {
    if (!canSave) return;
    const timer = setTimeout(() => void flush(), 550);
    function exit(e: BeforeUnloadEvent) {
      if (last.current !== design) {
        void flush();
        e.preventDefault();
        e.returnValue = true;
      }
    }
    window.addEventListener('beforeunload', exit);
    return () => {
      clearTimeout(timer);
      window.removeEventListener('beforeunload', exit);
    };
  }, [design, canSave]);
  const leave = () =>
    void flush().then((ok) => {
      if (ok) back();
    });
  const [field, setField] = useState('title');
  const inspections=useRef(new Map<string,(result:unknown)=>void>());
  const channel = useRef<Send | undefined>(undefined),
    stage = useRef<HTMLDivElement>(null);
  const merge = useRef({ key: '', time: 0 });
  const [clips, setClips] = useState<Record<string, File>>({});
  function edit(changes: Partial<Design>, key = '') {
    const now = Date.now(),
      join = key !== '' && merge.current.key === key && now - merge.current.time < 1000;
    merge.current = { key, time: now };
    setStatus('');
    setHistory((h) => {
      const steps = [...h.steps.slice(0, join && h.at > 0 ? h.at : h.at + 1), { ...h.steps[h.at]!, ...changes }].slice(-30);
      return { steps, at: steps.length - 1 };
    });
  }
  function move(delta: number) {
    merge.current.key = '';
    setStatus('');
    setHistory((h) => ({ ...h, at: Math.max(0, Math.min(h.steps.length - 1, h.at + delta)) }));
  }
  const send = (value: string) => channel.current?.({ type: 'cmd', value });
  const sync = () => channel.current?.({ type: 'design', value: design });
  useEffect(() => {
    sync();
  }, [design]);
  useEffect(() => {
    channel.current?.({ type: 'highlight', value: preview ? '' : part });
  }, [part, preview]);
  useEffect(() => {
    function key(e: KeyboardEvent) {
      if (e.key === 'Escape') setPreview(false);
      if ((e.metaKey || e.ctrlKey) && e.key === 'z' && !(e.target instanceof HTMLInputElement)) {
        e.preventDefault();
        move(e.shiftKey ? 1 : -1);
      }
    }
    window.addEventListener('keydown', key);
    return () => window.removeEventListener('keydown', key);
  }, []);
  const { mode, lang, scene } = design;
  const source = part === 'camera' || part === 'guest' || part === 'backdrop' ? part : 'program';
  const slot = source === 'camera' ? 1 : source === 'guest' ? 2 : 0;
  const activeSource = design.sources[source] || (clips[source] ? 'Clip' : 'Sample');
  function sample() {
    channel.current?.({ type: 'clearSource', slot });
    setClips((prev) => Object.fromEntries(Object.entries(prev).filter(([k]) => k !== source)));
    edit({ [source]: '', sources: { ...design.sources, [source]: '' } });
    setNote('');
  }
  const picture = async (blob: Blob, kind = 'Picture', target = source) => {
    if (!['image/webp', 'image/jpeg', 'image/png'].includes(blob.type) || blob.size > 5000000)
      throw Error('Choose a JPG, WebP or PNG up to 5 MB.');
    const data = await asData(blob);
    const img = new window.Image();
    img.src = data;
    try {
      await img.decode();
    } catch {
      throw Error('Unreadable image. Try another JPG, WebP or PNG.');
    }
    edit({ [target]: kind === 'Avatar' && target !== 'backdrop' && target !== 'program' ? bust(img) : data, sources: { ...design.sources, [target]: kind } });
    setNote('');
  };
  function choose(name: string, world: boolean) {
    void asset(world ? '/create/style-' + name + '.webp' : '/bodies/' + name + '.webp', new AbortController().signal)
      .then((r) => r.blob())
      .then((blob) => picture(blob, world ? 'World' : 'Avatar'))
      .catch(() => setNote('Picture unavailable. Try another.'));
  }
  function select(key: string) {
    setNote('');
    if (manifest?.texts[key]) setField(key);
    pick(key);
  }
  function text(value: string) {
    edit({ texts: { ...design.texts, [lang]: { ...design.texts[lang], [field]: value } } }, 'text-' + lang + field);
  }
  const format = (
    <>
      <label>
        Layout
        <Pick label="Layout" value={mode} options={layouts} onPick={(v) => edit({ mode: v as Format['mode'] })} />
      </label>
      <label>
        Language
        <Pick label="Language" value={lang} options={languages} onPick={(v) => edit({ lang: v as Format['lang'] })} />
      </label>
    </>
  );
  const photos = (world: boolean) => (
    <details>
      <summary>
        {world ? <Box /> : <UserRound />}
        {world ? 'GenVR world' : 'GenVR avatar'}
      </summary>
      <div className="ld-photos">
        {(world ? worlds : avatars).map((name) => (
          <button key={name} onClick={() => choose(name, world)}>
            <img alt="" src={world ? '/create/style-' + name + '.webp' : '/bodies/' + name + '.webp'} />
            {name}
          </button>
        ))}
      </div>
    </details>
  );
  const photoPanel = (
    <>
      {design[source] && <img className="ld-current" src={design[source]} alt="Selected picture" />}
      <div className="ld-line">
        <Check />
        {source === 'backdrop' && activeSource === 'Sample' ? 'Kit artwork' : activeSource}
      </div>
      <button onClick={sample}>
        <RefreshCw />
        {source === 'backdrop' ? 'Kit artwork' : 'Sample'}
      </button>
      {(source === 'backdrop'||source==='program') && photos(true)}
      {photos(false)}
      <label className="ld-file">
        <Image />
        Local picture
        <input
          type="file"
          accept="image/png,image/webp,image/jpeg"
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (file) void picture(file).catch((err) => setNote(err.message));
            e.target.value = '';
          }}
        />
      </label>
      {source !== 'backdrop' && (
        <>
          <label className="ld-file">
            <FileVideo />
            Choose local clip
            <input
              type="file"
              accept="video/*"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) {
                  if (!file.type.startsWith('video/')) {
                    setNote('Choose a local video file.');
                    return;
                  }
                  setNote('Clips are for this session only.');
                  setClips((prev) => ({ ...prev, [source]: file }));
                  edit({
                    [source]: '',
                    sources: { ...design.sources, [source]: '' },
                    scene: source === 'guest' ? 'Guest' : 'Live',
                  });
                  channel.current?.({ type: 'clip', file, slot: source === 'camera' ? 1 : source === 'guest' ? 2 : 0 });
                }
                e.target.value = '';
              }}
            />
          </label>
          <button
            onClick={() => {
              setClips({});
              send('clear');
            }}
          >
            Clear clips
          </button>
          {!hosted&&<button disabled>Devices · Later</button>}
          {!hosted&&<button disabled>OBS · Later</button>}
        </>
      )}
      {source === 'camera' && (
        <>
          <label>
            Shape
            <Pick label="Shape" value={design.shape} options={shapes} onPick={(v) => edit({ shape: v })} />
          </label>
          <button onClick={() => edit({ hideCamera: !design.hideCamera })}>
            <Eye />
            {design.hideCamera ? 'Show' : 'Hide'} camera
          </button>
        </>
      )}
    </>
  );
  const textPanel = manifest && (
    <>
      {field==='title'&&!visible.includes('title')&&<p>{ui==='ar'?'يظهر العنوان في الشريط المتحرك لهذا الستايل.':'This look shows the title in the ticker.'}</p>}
      <label>
        Text
        <Pick
          label="Text"
          value={field}
          options={Object.keys(manifest.texts).map((k) => ({ value: k, name: pretty(k), icon: wordingIcon(k) }))}
          onPick={setField}
        />
      </label>
      <input
        className="ld-edit"
        aria-label="Visible text"
        dir="auto"
        maxLength={field === 'Question' ? 42 : field === 'title' ? 40 : field === 'live' ? 10 : 22}
        value={design.texts[lang][field] ?? manifest.texts[field]?.[lang === 'ar' ? 1 : 0] ?? ''}
        onChange={(e) => text(e.target.value)}
      />
      {field === 'title' && (
        <>
          <label>
            Title size
            <input
              type="range"
              min="0"
              max="60"
              step="2"
              value={design.typeSize}
              onChange={(e) => edit({ typeSize: Number(e.target.value) }, 'size')}
            />
          </label>
          <label>
            Alignment
            <Pick label="Alignment" value={design.alignment} options={alignments} onPick={(v) => edit({ alignment: v })} />
          </label>
          <label>
            Title colour
            <input type="color" value={design.ink || ink} onChange={(e) => edit({ ink: e.target.value }, 'ink')} />
          </label>
          <button onClick={() => edit({ ink: '', typeSize: 0, alignment: 'center' })}>Kit typography</button>
        </>
      )}
      <button onClick={() => text(manifest.texts[field]?.[lang === 'ar' ? 1 : 0] || '')}>
        <RefreshCw />
        Restore kit text
      </button>
    </>
  );
  function fire(cmd: string) {
    setEvent(cmd);
    pick('events');
    if (!['Live', 'Guest', 'Game', 'Host'].includes(scene)) {
      edit({ scene: 'Live' });
      send('Live');
    }
    send(cmd);
  }
  // The desktop frame blocks form submission, so Enter and the button send directly.
  function say() {
    if (!chat.trim()) return;
    channel.current?.({ type: 'chat', value: chat });
    setChat('');
  }
  const events = (
    <>
      {['Follow', 'Question', 'Vote A', 'Vote B', 'Goal +10', 'Subscribe', 'Tip', 'Clear'].map((cmd, i) => {
        const Icon = [UserPlus, MessageCircleQuestion, ChartColumn, ChartColumn, Target, Heart, Gift, X][i]!;
        return (
          <button key={cmd} aria-pressed={cmd === event} onClick={() => fire(cmd)}>
            <Icon />
            {({ Follow: 'Follower', 'Vote A': 'Poll · Vote A', 'Vote B': 'Poll · Vote B' } as Record<string, string>)[cmd] ||
              cmd}
          </button>
        );
      })}
      <div className="ld-form">
        <input
          className="ld-edit"
          placeholder="Local chat"
          maxLength={70}
          value={chat}
          onChange={(e) => setChat(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && !e.nativeEvent.isComposing) say();
          }}
        />
        <button onClick={say}>
          <SendIcon />
          Send
        </button>
      </div>
    </>
  );
  useEffect(() => {
    if (!manifest || error) return;
    run.current = async (op) => {
      if(op.kind==='live_look'){
        return changeLook(op.kit,op.id);
      } else if (op.kind === 'live_chat') {
        if (!channel.current) throw Error('Wait for the local preview.');
        channel.current({type:'chat',value:op.text});
      } else if (op.kind === 'live_source') {
        const target = op.slot;
        if (op.picture === 'sample') edit({ [target]: '', sources: { ...design.sources, [target]: '' } });
        else {
          const path = worlds.includes(op.picture) ? '/create/style-' : '/bodies/';
          await picture(
            await (await asset(path + op.picture + '.webp', new AbortController().signal)).blob(),
            path === '/bodies/' ? 'Avatar' : 'World',
            target,
          );
        }
        if (target !== 'backdrop')
          channel.current?.({ type: 'clearSource', slot: target === 'camera' ? 1 : target === 'guest' ? 2 : 0 });
      } else if (op.kind === 'live_platforms') edit({ platforms: op.platforms as Names });
      else if (op.kind === 'live_style') {
        const { tool, divider, hostTime, ...rest } = op.changes;
        if (
          (tool && !tools.some((t) => t[0] === tool)) ||
          (divider !== undefined && !['lab', 'game-dev'].includes(kit.id)) ||
          (hostTime && kit.id !== 'ramadan')
        )
          throw Error('Control unavailable.');
        if (tool) send(tool);
        if (divider !== undefined) channel.current?.({ type: 'option', key: 'divider', value: String(divider) });
        if (hostTime) channel.current?.({ type: 'option', key: 'hostTime', value: hostTime });
        if (Object.keys(rest).length) edit(rest);
      } else if (op.kind === 'live_undo') {
        if (op.redo ? history.at === history.steps.length - 1 : !history.at) throw Error('No more history.');
        move(op.redo ? 1 : -1);
      } else if (op.kind === 'live_film') {
        if (op.action === 'replay') send('replay');
        else if (paused !== (op.action === 'pause')) {
          send('pause');
          setPaused(!paused);
        }
      } else if (op.kind === 'live_check' || op.kind === 'live_view') {
        if(Object.values(clips).length||Object.values(design.sources).includes('Picture'))throw Error('Use sample media before inspecting.');
        return new Promise((resolve,reject)=>{
          const request=crypto.randomUUID();
          const timer=setTimeout(()=>{inspections.current.delete(request);reject(Error('Frame unavailable'))},5000);
          inspections.current.set(request,r=>{clearTimeout(timer);inspections.current.delete(request);resolve(r)});
          channel.current?.({type:'inspect',request,picture:op.kind==='live_view'});
        });
      } else if (op.kind === 'live_text') {
        if (
          !Object.hasOwn(manifest.texts, op.field) ||
          op.text.length > (op.field === 'Question' ? 42 : op.field === 'title' ? 40 : op.field === 'live' ? 10 : 22)
        )
          throw Error('Unknown field or text too long.');
        edit({
          lang: op.language,
          texts: { ...design.texts, [op.language]: { ...design.texts[op.language], [op.field]: op.text } },
        });
        setField(op.field);
      } else if (op.kind === 'live_scene') {
        if (!manifest.scenes.includes(op.scene)) throw Error('Unknown scene.');
        edit({ scene: op.scene });
      } else if (op.kind === 'live_event') {
        if (!['Host', 'Live', 'Guest', 'Game'].includes(scene)) throw Error('Choose a program scene first.');
        send(op.event === 'clear' ? 'Clear' : manifest.events[op.event]!);
      } else throw Error('Unknown editor action.');
      if (!hosted) pick('assistant');
      return { kit: kit.id, action: op.kind, applied: op };
    };
    return () => {
      run.current = null;
    };
  }, [manifest, design, error, run, history, tools, paused, clips]);
  const assistant = (
    <>
      <p>{connected ? 'Connected to local Studio' : 'No agent connected'}</p>
      {activity.map((line, i) => (
        <p key={i} className="ld-line">
          <Check />
          {line}
        </p>
      ))}
      <p>Preview only. Nothing leaves this computer.</p>
    </>
  );
  const names = [...new Set(['backdrop', ...visible, 'title', 'camera'])];
  const cueTools = tools.filter(([key]) => /^(cue\d|extra|chapter|key\d|input|auto)$/.test(key));
  const selectScene = (scene: string) => {
    edit({ scene });
    pick('scene');
  };
  return (
    <div
      onBlur={() => {
        merge.current.key = '';
      }}
      className={'liveDesk ld-editor' + (preview ? ' is-preview' : '')}
    >
      {changing&&<Looks ui={ui} current={kit.id} mode={mode} lang={lang} catalog={catalog} looks={looks} close={()=>change(false)} submit={async(v,a)=>{
        if(a==='save')await saveLook(v.name,kit.id,design);else await changeLook(v.kit,v.template)
      }}/>}
      <header className={hosted&&obsControl?'ld-obs-slot':undefined}>
        <button onClick={leave}>
          <ArrowLeft />
          {hosted ? (ui==='ar'?'أعمالي':'My work') : 'Kits'}
        </button>
        <b dir="auto" title={name}>{name}</b>
        <button onClick={() => move(-1)} disabled={!history.at} aria-label="Undo">
          <Undo2 />
        </button>
        <button aria-label="Redo" onClick={() => move(1)} disabled={history.at === history.steps.length - 1}>
          <Redo2 />
        </button>
        <button onClick={() => setPreview(!preview)}>
          <Play />
          {preview ? 'Close preview' : 'Preview'}
        </button>
        {hosted&&<button onClick={()=>change(true)}><Palette/>{ui==='ar'?'تغيير الستايل':'Change look'}</button>}
        <small role="status">{canSave ? status : 'This host does not provide saved kit storage.'}</small>
        {status.startsWith('Could not save.') && <> <button onClick={()=>void flush(true)}>Try again</button><button onClick={back}>Leave without saving</button></>}
        <button
          hidden={hosted}
          className="primary"
          disabled={!canSave || status === 'Saving…'}
          onClick={() => void flush(true)}
        >
          <Bookmark />
          Save kit
        </button>
      </header>
      <div className="ld-work">
        <aside>
          <button aria-pressed={part === 'scene'} onClick={() => pick('scene')}>
            <Layers />
            Scene
          </button>
          {hosted && (
            <button aria-pressed={part === 'platforms'} onClick={() => pick('platforms')}>
              <Radio />
              Platforms
            </button>
          )}
          {names
            .filter((k) => k !== 'platforms')
            .map((key) => {
              const Icon = parts[key as keyof typeof parts] || SlidersHorizontal;
              return (
                <button key={key} aria-pressed={key === part} onClick={() => select(key)}>
                  <Icon />
                  {pretty(key)}
                </button>
              );
            })}
          <button aria-pressed={part === 'events'} onClick={() => pick('events')}>
            <MessageSquarePlus />
            Events
          </button>
          <details>
            <summary>
              <Settings2 />
              Kit tools
              <ChevronDown />
            </summary>
            {cueTools.map(([key, name]) => (
              <button key={key} onClick={() => send(key)}>
                {name}
              </button>
            ))}
            {['game-dev', 'lab'].includes(kit.id) && (
              <input
                aria-label="Divider"
                type="range"
                min="5"
                max="95"
                onChange={(e) => channel.current?.({ type: 'option', key: 'divider', value: e.target.value })}
              />
            )}
            {kit.id === 'ramadan' && (
              <input
                type="time"
                onChange={(e) => channel.current?.({ type: 'option', key: 'hostTime', value: e.target.value })}
              />
            )}
          </details>
        </aside>
        <section className="ld-canvas">
          {note && (
            <p className="ld-note" role="alert">
              {note}
            </p>
          )}
          <div className="ld-line">
            <b>{scene}</b>
            <span>{mode === 'wide' ? '16:9' : '9:16'}</span>
            <small>Local preview · Muted</small>
          </div>
          <div className="ld-fit">
            <div ref={stage} className={'ld-stage ' + mode}>
              {!error && (
                <Stage
                  key={kit.id+retry}
                  id={kit.id}
                  mode={mode}
                  lang={lang}
                  scene={scene}
                  onReady={(m, send) => {
                    channel.current = send;
                    setManifest(m);
                    for (const [k, file] of Object.entries(clips))
                      send({ type: 'clip', file, slot: k === 'camera' ? 1 : k === 'guest' ? 2 : 0 });
                    sync();
                    if (paused) send({ type: 'cmd', value: 'pause' });
                  }}
                  onMessage={(m) => {
                    if(m.type==='ink'&&/^#[a-f0-9]{6}$/i.test(String(m.value)))setInk(String(m.value));
                    if(m.type==='report')inspections.current.get(String(m.request))?.(m.result);
                    if (m.type === 'badVideo') setNote('Cannot play this clip. Try an MP4 or WebM file.');
                    if (m.type === 'pick') select(String(m.part));
                    if (m.type === 'layout') {
                      setVisible(m.parts as string[]);
                      setTools(m.tools as [string, string][]);
                      if (scene === 'Starting' && m.scene === 'Live') edit({ scene: 'Live' });
                    }
                  }}
                  onError={() => setError('The kit could not open.')}
                />
              )}
              {(!manifest || error) && (
                <div className="ld-wait">
                  {error || 'Opening kit…'}
                  {error && (
                    <button
                      onClick={() => {
                        setError('');
                        setRetry((x) => x + 1);
                      }}
                    >
                      Try again
                    </button>
                  )}
                  <button onClick={leave}>Cancel</button>
                </div>
              )}
            </div>
          </div>
          <div className="ld-line">
            <button
              onClick={() => {
                send('pause');
                setPaused(!paused);
              }}
            >
              {paused ? <Play /> : <Pause />}
              {paused ? 'Resume' : 'Pause feed'}
            </button>
            <button onClick={() => send('replay')}>
              <RefreshCw />
              Replay
            </button>
          </div>
          <div className="ld-scenes">
            {Object.entries(scenes).map(([name, Icon]) => (
              <button key={name} onClick={() => selectScene(name)} aria-pressed={scene === name}>
                <span
                  style={{ backgroundImage: `url(/live/${kit.id}/${mode}.webp)`, backgroundSize: 'cover' }}
                  className={'ld-thumb ' + mode}
                >
                  <Stage id={kit.id} lang={lang} mode={mode} scene={name} thumb />
                </span>
                <span className="ld-line">
                  <Icon />
                  {name}
                </span>
              </button>
            ))}
          </div>
        </section>
        <aside className="ld-right">
          <div className="ld-line">
            <button onClick={() => pick('scene')}>
              <PanelRight />
              Properties
            </button>
            <button hidden={hosted} onClick={() => pick('assistant')}>
              <Sparkles />
              Assistant
            </button>
          </div>
          <h3>{pretty(part)}</h3>
          {part === 'platforms' ? (
            <Platforms names value={design.platforms || {}} change={(platforms) => edit({ platforms }, 'platforms')} />
          ) : part === 'assistant' ? (
            assistant
          ) : part === 'events' ? (
            events
          ) : part === 'scene' ? (
            <>
              {format}
              <button onClick={() => pick('backdrop')}>
                <Image />
                Backdrop
              </button>
              <button onClick={() => selectScene('Host')}>
                <UserRound />
                Host scene
              </button>
              <button onClick={() => selectScene('Game')}>
                <Clapperboard />
                Game scene
              </button>
              <button onClick={() => edit({ hideTicker: !design.hideTicker })}>
                <Eye />
                {design.hideTicker ? 'Show' : 'Hide'} ticker
              </button>
              {['chat', 'goal'].map((k) => (
                <button
                  key={k}
                  onClick={() =>
                    edit({
                      hidden: design.hidden.includes(k) ? design.hidden.filter((x) => x !== k) : [...design.hidden, k],
                    })
                  }
                >
                  <Eye />
                  {design.hidden.includes(k) ? 'Show' : 'Hide'} {k}
                </button>
              ))}
            </>
          ) : ['camera', 'guest', 'backdrop', 'screen', 'game', 'field'].includes(part) ? (
            photoPanel
          ) : (
            textPanel
          )}
        </aside>
      </div>
    </div>
  );
}
