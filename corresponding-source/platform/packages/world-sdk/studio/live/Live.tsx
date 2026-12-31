import {Looks,type Template,type Choice} from './Looks';
import { Platforms } from './Platforms';
import { Pick, languages } from './Pick';
import type { Names } from '../../src/live-platforms';

import { connectLiveStudio, type LiveStudioOptions } from '../live-studio';
import { LiveRequest, type LiveOperation } from '../../src/live-actions.js';
import { browserLiveStorage, readLiveRecord, type LiveStorage } from '../../src/live-store.js';
import { Editor, initial, type Design } from './Editor';
import { useEffect, useRef, useState } from 'react';
import {
  Trash2,
  Undo2,
  Ellipsis,
  Copy,
  Pencil,
  FolderOpen,
  FlaskConical,
  PanelLeft,
  Settings,
  Radio,
  Gamepad2,
  Clapperboard,
  Search,
  Languages,
  LayoutGrid,
  Bookmark,
  Newspaper,
  Mic,
  PenTool,
  GraduationCap,
  Snowflake,
  Leaf,
  SquarePlus,
  ArrowUpRight,
  Monitor,
  Smartphone,
  LoaderCircle,
  RefreshCw,
  X,
  ArrowLeft,
} from 'lucide-react';
import { Stage, asset, asData, art, type Card, type Format } from './Stage';
import './live.css';

const groups = {
  Gaming: Gamepad2,
  News: Newspaper,
  Talk: Mic,
  Create: PenTool,
  Learn: GraduationCap,
  Seasons: Snowflake,
  Arabic: Languages,
  Calm: Leaf,
};
type Saved = { id: string; name: string; kit: string; design: Design };

type Props = {
  direct?: string | undefined;
  /** A new Live starts from this look. */
  look?: string | undefined;
  home?: (() => void) | undefined;
  integration?:
    | {
        change: (info: { id: string; name: string; kit: string; saved: boolean }) => void;
        locale?: "ar"|"en";
   askLook?:(v:{id:string;name:string;kit:string;world:string;ink:string})=>void;
        register?: (execute: ((operation: unknown) => Promise<unknown>) | null) => void;
        obsControl?: boolean;
        obs?: (action: `program:${'Starting'|'Live'|'Guest'|'Break'|'Ending'}` | `show:${string}` | 'status' | 'ask_apply' | 'ask_remove' | 'cover') => Promise<unknown>;
      }
    | undefined;
  beforeClose?: { current: () => Promise<boolean> };
  embedded?: boolean;
  host?: LiveStorage | undefined;
  bridge?: LiveStudioOptions | undefined;
  importProject: () => void;
  lab: () => void;
  leave: (target: 'games' | 'films') => void;
};
export function Live({ direct, look, home, integration, beforeClose, embedded, host, bridge, leave, importProject, lab }: Props) {
  const ui=integration?.locale||'en';
  const [platforms, updatePlatforms] = useState<Names>({});
  const manual = useRef(false);
  const [missing, setMissing] = useState(false);
  const [sidebar, toggle] = useState(true),
    [settings, panel] = useState(false);
  const [catalog, setCatalog] = useState<Card[]>([]),
    [problem, setProblem] = useState(false),
    [retry, setRetry] = useState(0);
  const [lang, setLang] = useState<Format['lang']>(integration?.locale||(navigator.language.startsWith('ar') ? 'ar' : 'en')),
    [mode, setMode] = useState<Format['mode']>('wide');
  const [group, setGroup] = useState('All kits'),
    [query, setQuery] = useState(''),
    [hover, setHover] = useState('');
  const [selected, setSelected] = useState<Card | null>(null);
  const [saved, setSaved] = useState<Saved[]>([]),
    [current, setCurrent] = useState<Saved | null>(null);
  const store = host ?? (embedded ? undefined : browserLiveStorage);
  const [making,make]=useState(false);
  const [templates,setTemplates]=useState<Template[]>([]);
  async function refreshLooks(){
    if(!store||!integration)return;
    const rows=await store.list();
    setTemplates(rows.filter(r=>r.template));
  }
  useEffect(()=>{void refreshLooks().catch(()=>warn('My looks unavailable.'))},[store,integration]);
  async function loadTemplate(id:string){
    if(!store)throw Error();
    const raw=await store.read(id) as Saved;
    const item=readLiveRecord({id:raw.id,name:raw.name,kit:raw.kit,design:raw.design});
    if(!item.design.template||item.id!==id)throw Error();
    return item;
  }
  async function saveLook(name:string,kit:string,design:Design){
    const id=crypto.randomUUID();
    if(!store)throw Error();
    const {lookId,...rest}=design;
    await store.write(readLiveRecord({id,name,kit,design:{...rest,template:true}}));
    await refreshLooks();
    return {id,name,kit};
  }
  async function gameLook(v:Choice,ask:boolean){
    const design=initial({lang,mode});
    design.platforms=platforms;
    design.ink=v.ink;
    design.texts[lang].title=v.name.slice(0,22);
    if(v.picture||v.world){
      design.backdrop=v.picture||await asData(await (await asset('/create/style-'+v.world+'.webp',new AbortController().signal)).blob());
      design.sources.backdrop=v.picture?'Picture':'World';
    }
    const t=await saveLook(v.name,v.kit,design);
    if(ask){
      const opened=await receive.current({kind:'live_template',action:'use',id:t.id}) as {id:string};
      integration?.askLook?.({id:opened.id,name:v.name,kit:v.kit,world:v.world,ink:v.ink});
    }else{setGroup('My looks');setQuery('')}
    return t;
  }
  const [menu, menuFor] = useState<Saved | null>(null),
    [rename, setRename] = useState(false),
    [warning, warn] = useState('');

  const renamed=useRef(false);
  const draft = useRef(crypto.randomUUID());
  const [removed, restore] = useState<Saved | null>(null);
  const [anchor, position] = useState({ top: 0, left: 0 });
  useEffect(() => {
    if (!store || integration) return;
    let active = true;
    void store
      .list()
      .then(async (rows) => {
        const loaded: Saved[] = [];
        for (const row of rows) {
          if (!active) return;
          try {
            if (!/^[a-f0-9-]{36}$/i.test(row.id)) throw Error();
            const item = readLiveRecord(await store.read(row.id));
            if (item.id !== row.id) throw Error();
            loaded.push(item);
          } catch {
            warn('A damaged saved kit was skipped.');
          }
        }
        if (active) setSaved((prev) => [...prev, ...loaded.filter((x) => !prev.some((y) => y.id === x.id))]);
      })
      .catch(() => warn('Saved kits unavailable'));
    return () => {
      active = false;
    };
  }, [store]);
  async function openRecord(id: string) {
    if (!store) throw Error('Storage unavailable');
    const raw=await store.read(id) as {renamed?:boolean};
    const {renamed:locked,...rest}=raw;renamed.current=!!locked;
    const item = readLiveRecord(rest);
    const card = catalog.find((c) => c.id === item.kit);
    if (!card || item.id !== id) throw Error('Live unavailable');
    setCurrent(item);
    setSelected(card);
    return { id, kit: item.kit };
  }
  useEffect(() => {
    if (!catalog.length || !direct) return;
    void openRecord(direct).catch(() => setMissing(true));
  }, [direct, catalog]);
  const [asked, answered] = useState(look);
  useEffect(() => {
    if (!catalog.length || !asked) return;
    const card = catalog.find((c) => c.id === asked);
    if (card) setSelected(card);
    answered(undefined);
  }, [asked, catalog]);
  useEffect(() => {
    if (selected)
      integration?.change({
        id: current?.id || draft.current,
        name: current?.name || selected.names[lang],
        kit: current?.kit||selected.id,
        saved: !!current,
      });
  }, [selected, current]);
  useEffect(() => {
    integration?.register?.((op) => receive.current(LiveRequest.parse({ operation: op }).operation));
    return () => integration?.register?.(null);
  }, [integration]);
  async function save(record: Saved, editing = false) {
    try {
      if (!store) return false;
      await store.write(readLiveRecord(record));
      setSaved((list) => [record, ...list.filter((k) => k.id !== record.id)]);
      warn('');
      return true;
    } catch (error) {
      if (editing) throw error;
      warn('Local save failed. Check storage space.');
      return false;
    }
  }
  const run = useRef<((op: LiveOperation) => unknown) | null>(null);
  const [activity, log] = useState<string[]>([]),
    [connected, status] = useState(false);
  const receive = useRef<(op: LiveOperation) => Promise<unknown>>(async () => {
    throw Error('Studio is loading');
  });
  receive.current = async (op) => {
    if (!catalog.length) throw Error('Wait for the kit catalog.');
    if (op.kind === 'live_list')
      return catalog
        .filter(
          (k) =>
            (!op.group || k.group === op.group) &&
            [k.id, k.names.en, k.names.ar]
              .join(' ')
              .toLowerCase()
              .includes((op.search || '').toLowerCase()),
        )
        .map(({ id, names, group }) => ({ id, names, group, shapes: op.shape ? [op.shape] : ['wide', 'tall'] }));
    if (op.kind === 'live_mine') return ((await store?.list()) || []).map(({ id, name, kit }) => ({ id, name, kit }));
    if (op.kind === 'live_manage') {
      if (!store?.manage || op.id === current?.id) throw Error('Use My work before managing this record.');
      return store.manage(op.id, op.action, op.name);
    }
    if (op.kind === 'live_scene' && op.program) {
      if (!integration?.obs || op.scene === 'Game' || op.scene === 'Host') throw Error('Unavailable program scene.');
      if (op.scene === 'Privacy') return integration.obs('cover');
      return integration.obs(`program:${op.scene}`);
    }
    if (op.kind === 'live_show') {
      if (!integration?.obs) throw Error('OBS host unavailable');
      return integration.obs(`show:${op.screens.join(',')}`);
    }
    if (op.kind === 'live_obs') {
      if (!integration?.obs) throw Error('OBS host unavailable');
      return integration.obs(op.action);
    }
    if(op.kind==='live_template'){
      if(!store||!integration)throw Error('Open Live in Girru.');
      if(op.action==='list')return (await store.list()).filter(r=>r.template);
      if(op.action==='make'){
        if(!op.name||!op.kit||!catalog.some(c=>c.id===op.kit))throw Error('Choose a game and look.');
        return gameLook({name:op.name,kit:op.kit,world:op.world||'',ink:op.ink||'',picture:''},false);
      }
      if(op.action==='save'){
        if(!op.name||!selected||!beforeClose||!await beforeClose.current())throw Error('Name and save this Live first.');
        const raw=await store.read(current?.id||draft.current) as Saved;
        return saveLook(op.name,raw.kit,raw.design);
      }
      if(!op.id)throw Error('Choose a template.');
      const raw=await store.read(op.id) as Saved;
      if(!raw?.design?.template)throw Error('Not a template.');
      if(op.action==='remove'){
        if(current?.id===op.id)throw Error('Close this template first.');
        await store.remove(op.id);await refreshLooks();return {removed:op.id};
      }
      if(selected)throw Error('Return to My work first.');
      const id=crypto.randomUUID();
      const name=op.name||raw.name;
      const design={...raw.design,template:false,texts:{...raw.design.texts,[raw.design.lang]:{...raw.design.texts[raw.design.lang],title:name.slice(0,22)}}};
      await store.write(readLiveRecord({id,name,kit:raw.kit,design}));
      return openRecord(id);
    }
    if (op.kind === 'live_create') {
      const card = catalog.find((k) => k.id === op.kit);
      if (!card || selected) throw Error('Choose a listed look from the gallery.');
      const item = {
        id: draft.current,
        name: op.name,
        kit: op.kit,
        design: { ...initial({ mode: op.shape, lang }), platforms: op.platforms || {} },
      };
      if (!(await save(item))) throw Error('Could not create.');
      setCurrent(item);
      setSelected(card);
      return { id: item.id, kit: item.kit };
    }
    if (op.kind === 'live_open') {
      if (op.id) {
        if (selected || op.kit) throw Error('Return to the gallery.');
        return openRecord(op.id);
      }
      const card = catalog.find((c) => c.id === op.kit);
      if (!card) throw Error('Unknown kit.');
      if (selected && selected.id !== card.id) throw Error('Return to Kits before opening a different kit.');
      if (!selected) {
        run.current = null;
        setCurrent(null);
        setHover('');
        setSelected(card);
      }
      return { kit: card.id };
    }
    if (!selected || !run.current) throw Error('Open a kit and wait for its preview.');
    return run.current(op);
  };
  useEffect(() => {
    if (!bridge) return;
    return connectLiveStudio(
      bridge,
      { id: 'live-kits', title: 'Live kits' },
      { liveKits: true },
      async (tool, args) => {
        if (tool !== 'studio_action') throw Error('This session only edits local kits.');
        const { operation } = LiveRequest.parse(args);
        const result = await receive.current(operation);
        const action =
          (
            {
              live_list: 'Listed kits',
              live_open: 'Opened kit',
              live_text: 'Changed text',
              live_scene: 'Changed scene',
              live_event: 'Previewed event',
            } as Record<string, string>
          )[operation.kind] || operation.kind;
        log((previous) => [...previous.slice(-7), action]);
        return result;
      },
      status,
    );
  }, [bridge]);
  const search = useRef<HTMLInputElement>(null);
  useEffect(() => {
    const controller = new AbortController();
    setProblem(false);
    void asset('/live/catalog.json', controller.signal)
      .then((r) => r.json())
      .then((data) => {
        if (!Array.isArray(data) || !data.length) throw Error('Missing catalog');
        setCatalog(data);
      })
      .catch(() => {
        if (!controller.signal.aborted) setProblem(true);
      });
    return () => controller.abort();
  }, [retry]);
  useEffect(() => {
    function key(e: KeyboardEvent) {
      if (!selected && (e.ctrlKey || e.metaKey) && e.key === 'f') {
        e.preventDefault();
        search.current?.focus();
      }
    }
    window.addEventListener('keydown', key);
    return () => window.removeEventListener('keydown', key);
  }, [selected]);
  const library = group === 'Saved kits'||group==='My looks';
  const results = library
    ? (integration?templates.map(t=>({...t,design:initial({mode,lang})})):saved).flatMap((doc) => {
        const card = catalog.find((k) => k.id === doc.kit);
        return card && doc.name.toLowerCase().includes(query.trim().toLowerCase()) ? [{ ...card, doc }] : [];
      })
    : catalog.filter(
        (k) =>
          (group === 'All kits' || group === k.group) &&
          [k.names.en, k.names.ar, k.id, k.group].join(' ').toLowerCase().includes(query.trim().toLowerCase()),
      );
  function peek(id: string) {
    if (!matchMedia('(prefers-reduced-motion: reduce)').matches) setHover(id);
  }
  function navigate(e: React.KeyboardEvent<HTMLElement>) {
    const target = e.target as HTMLElement;
    if (!['ArrowDown', 'ArrowUp'].includes(e.key) || !target.matches('button')) return;
    const container = target.closest('aside,.ld-grid');
    if (!container) return;
    const choices = Array.from(container.querySelectorAll<HTMLElement>('button:not(:disabled):not(.ld-mark)'));
    const columns = container.matches('aside') ? 1 : getComputedStyle(container).gridTemplateColumns.split(' ').length;
    e.preventDefault();
    choices[choices.indexOf(target) + (e.key === 'ArrowDown' ? columns : -columns)]?.focus();
  }
  if (!selected && beforeClose) beforeClose.current = async () => true;
  if ((direct || asked) && !selected)
    return (
      <div className="liveDesk">
        <div className="ld-center">
          {missing || problem ? 'This Live could not be opened.' : 'Opening Live…'}
          <button onClick={() => (home ? home() : leave('games'))}>
            <ArrowLeft />
            My work
          </button>
        </div>
      </div>
    );
  if (selected)
    return (
      <Editor
        ui={ui} looks={templates} loadTemplate={loadTemplate} saveLook={saveLook}
        hosted={!!integration} obsControl={integration?.obsControl}
        canSave={!!store}
        beforeClose={beforeClose}
        run={run}
        connected={connected}
        activity={activity}
        catalog={catalog} kit={selected}
        start={current?.design ?? { ...initial({ lang, mode }), platforms }}
        name={current?.name || selected.names[lang]}
        onSave={async ({lookId,...design}) => {
          const record = {
            id: current?.id || draft.current,
            kit: lookId||selected.id,
            name: (integration&&!renamed.current&&design.texts[design.lang].title?.trim()) || current?.name || design.texts[design.lang].title?.trim() || selected.names[lang],
            design,
          };
          if (await save(record, true)) {
            setCurrent(record);
            return true;
          }
          return false;
        }}
        back={() => {
          if (integration && home) {
            home();
            return;
          }
          draft.current = crypto.randomUUID();
          setSelected(null);
          setCurrent(null);
        }}
      />
    );
  // The desktop frame blocks form submission.
  function giveName() {
    if (!menu?.name.trim()) return;
    if (integration) {
      void store?.manage?.(menu.id, 'rename', menu.name.trim()).then(refreshLooks).then(() => menuFor(null)).catch(() => warn('Could not rename.'));
      return;
    }
    void save({ ...menu, name: menu.name.trim() }).then((ok) => {
      if (ok) menuFor(null);
    });
  }
  return (
    <div className="liveDesk" onKeyDown={navigate}>
      {making&&<Looks ui={ui} catalog={catalog} looks={templates} mode={mode} lang={lang} close={()=>make(false)} submit={async(v,a)=>{await gameLook(v,a==='ask')}}/>}
      <header>
        {integration ? (
          <div className="ld-line">
            <button onClick={home}><ArrowLeft />{ui==='ar'?'أعمالي':'My work'}</button>
            <b>{ui==='ar'?'بث جديد':'New Live'}</b>
          </div>
        ) : (
          <>
            <div className="ld-line">
              <b>Genvr Studio</b>
              <button aria-label="Import project" onClick={importProject}>
                <FolderOpen />
              </button>
              <button onClick={lab}>
                <FlaskConical />
                Motion lab
              </button>
            </div>
            <div className="ld-switch">
              <button onClick={() => leave('games')}>
                <Gamepad2 />
                Games
              </button>
              <button onClick={() => leave('films')}>
                <Clapperboard />
                Films
              </button>
              <button aria-pressed="true">
                <Radio />
                Live
              </button>
            </div>
          </>
        )}
        <div className="ld-line">
          <button aria-label="Panels" onClick={() => toggle(!sidebar)}>
            <PanelLeft />
          </button>
          <button aria-label="Settings" onClick={() => panel(!settings)}>
            <Settings />
          </button>
        </div>
      </header>
      {settings && (
        <div className="ld-settings">
          <button onClick={() => setLang(lang === 'en' ? 'ar' : 'en')}>
            <Languages /> {lang === 'en' ? 'العربية' : 'English'}
          </button>
          <button onClick={() => ((manual.current = true), setMode(mode === 'wide' ? 'tall' : 'wide'))}>
            <Monitor />
            Switch to {mode === 'wide' ? 'tall' : 'wide'}
          </button>
        </div>
      )}
      <div className="ld-work">
        <aside hidden={!sidebar}>
          {Object.entries({ 'All kits': LayoutGrid, ...(integration?{'My looks':Bookmark}:{'Saved kits': Bookmark}), ...groups })
            .filter(([name]) => !integration || name !== 'Saved kits')
            .map(([name, Icon]) => (
              <div key={name}>
                {name === 'Gaming' && <h3>Groups</h3>}
                <button
                  aria-pressed={group === name}
                  onClick={() => {
                    setGroup(name);
                    setQuery('');
                    setHover('');
                  }}
                >
                  <Icon />
                  {ui==='ar'&&name==='My looks'?'ستايلاتي':name}
                  {name==='My looks'&&<small>{templates.length}</small>}{name === 'All kits' && <small>{catalog.length}</small>}
                </button>
              </div>
            ))}
        </aside>
        <section>
          <div className="ld-bar">
            <h1>{group}</h1>
            <label>
              <Search />
              <input
                ref={search}
                type="search"
                value={query}
                placeholder="Search kits"
                aria-label="Search kits"
                onChange={(e) => setQuery(e.target.value)}
              />
            </label>
            <div className="ld-switch">
              <button aria-pressed={mode === 'wide'} onClick={() => ((manual.current = true), setMode('wide'))}>
                <Monitor />
                Wide
              </button>
              <button aria-pressed={mode === 'tall'} onClick={() => ((manual.current = true), setMode('tall'))}>
                <Smartphone />
                Tall
              </button>
            </div>
            <label>
              <Pick label="Language" value={lang} options={languages} onPick={(v) => setLang(v as Format['lang'])} />
            </label>
          </div>
          {integration && (
            <Platforms
              value={platforms}
              change={(v, id) => {
                updatePlatforms(v);
                if (id && !manual.current) setMode(['tiktok', 'instagram'].includes(id) ? 'tall' : 'wide');
              }}
            />
          )}
          {problem ? (
            <div className="ld-center">
              The kit library couldn't open.
              <button onClick={() => setRetry((r) => r + 1)}>
                <RefreshCw />
                Try again
              </button>
            </div>
          ) : !catalog.length ? (
            <div className="ld-center">
              <LoaderCircle />
              Loading kits…
            </div>
          ) : !results.length ? (
            <div className="ld-center">
              {group === 'Saved kits' && !query ? (
                <>
                  <Bookmark />
                  Save a kit in the studio to find it here.
                  <button className="primary" onClick={() => setGroup('All kits')}>
                    Browse kits
                  </button>
                </>
              ) : (
                <>
                  <Search />
                  No kits found
                  <button
                    className="primary"
                    onClick={() => {
                      setQuery('');
                      search.current?.focus();
                    }}
                  >
                    <X />
                    Clear search
                  </button>
                </>
              )}
            </div>
          ) : (
            <div className={'ld-grid ' + mode}>
              {group === 'All kits' && !query && (
                <button disabled={!integration} onClick={()=>make(true)} className="ld-new">
                  <SquarePlus />
                  {ui==='ar'?'اصنع ستايلك':'Create your own'}{!integration&&<small>Later</small>}
                </button>
              )}
              {results.map((k: Card & { doc?: Saved }) => {
                const key = k.doc?.id || k.id,
                  marked = saved.some((d) => d.kit === k.id);
                return (
                  <div className="ld-tile" key={key}>
                    <button
                      className="ld-card" onContextMenu={e=>{
                       if(!integration||!k.doc)return;e.preventDefault();position({left:Math.max(4,Math.min(innerWidth-300,e.clientX)),top:Math.max(4,Math.min(innerHeight-320,e.clientY))});menuFor(k.doc);setRename(false)
                      }}
                      onMouseEnter={() => peek(key)}
                      onMouseLeave={() => setHover('')}
                      onFocus={() => peek(key)}
                      onBlur={() => setHover('')}
                      onClick={() => {
                        setHover('');
                        if(integration&&k.doc){void receive.current({kind:'live_template',action:'use',id:k.doc.id}).catch(()=>warn('Could not open look.'));return}
                        renamed.current=false;setCurrent(k.doc ?? null);
                        setSelected(k);
                      }}
                    >
                      <span className="ld-pic">
                        <img loading="lazy" src={art(k.id, mode)} alt="" />
                        {hover === key && (
                          <Stage
                            id={k.id}
                            mode={mode}
                            lang={lang}
                            onReady={(_, send) => {
                              if (k.doc&&!integration) send({ type: 'design', value: { ...k.doc.design, mode, lang } });
                            }}
                          />
                        )}
                      </span>
                      <span className="ld-caption">
                        <b dir="auto">{k.doc?.name || k.names[lang]}</b>
                        <span className="ld-open">
                          <ArrowUpRight />
                          Open
                        </span>
                      </span>
                    </button>
                    <button
                      hidden={!!integration&&!library}
                      disabled={!store}
                      className="ld-mark"
                      aria-label={(library ? 'Manage ' : marked ? 'View saved ' : 'Save ') + (k.doc?.name || k.names[lang])}
                      onClick={(e) => {
                        if (k.doc) {
                          const r = e.currentTarget.getBoundingClientRect();
                          position({
                            left: Math.max(4, Math.min(innerWidth - 300, r.left - 190)),
                            top: Math.max(4, Math.min(innerHeight - 320, r.bottom)),
                          });
                          menuFor(k.doc);
                          setRename(false);
                        } else if (marked) {
                          setGroup('Saved kits');
                          setQuery('');
                        } else
                          void save({
                            id: crypto.randomUUID(),
                            kit: k.id,
                            name: k.names[lang],
                            design: initial({ lang, mode }),
                          });
                      }}
                    >
                      {library ? <Ellipsis /> : <Bookmark fill={marked ? 'currentColor' : 'none'} />}
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </div>
      {menu && (
        <dialog
          style={rename ? {} : { ...anchor, margin: 0 }}
          className="ld-dialog"
          ref={(el) => {
            if (el && !el.open) el.showModal();
          }}
          onCancel={() => menuFor(null)}
        >
          <button aria-label="Close" onClick={() => menuFor(null)}>
            <X />
          </button>
          {rename ? (
            <div className="ld-form">
              <h2>Rename kit</h2>
              <label>
                New name
                <input
                  autoFocus
                  maxLength={70}
                  value={menu.name}
                  onChange={(e) => menuFor({ ...menu, name: e.target.value })}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && !e.nativeEvent.isComposing) giveName();
                  }}
                />
              </label>
              <button type="button" onClick={() => setRename(false)}>
                Cancel
              </button>
              <button className="primary" disabled={!menu.name.trim()} onClick={giveName}>
                Rename
              </button>
            </div>
          ) : (
            <>
              <b>{menu.name}</b>
              <button onClick={() => setRename(true)}>
                <Pencil />
                Rename
              </button>
              <button
                onClick={() =>
                  integration?void store?.manage?.(menu.id,'duplicate').then(refreshLooks).then(()=>menuFor(null)).catch(()=>warn('Could not copy.')):void save({ ...menu, id: crypto.randomUUID(), name: menu.name + ' copy' }).then((ok) => {
                    if (ok) menuFor(null);
                  })
                }
              >
                <Copy />
                Duplicate
              </button>
              <button
                onClick={async () => {
                  try {
                    await store!.remove(menu.id);
                    if(integration)await refreshLooks();else restore(menu);
                    setSaved((list) => list.filter((x) => x.id !== menu.id));
                    menuFor(null);
                  } catch {
                    warn('Could not remove kit');
                  }
                }}
              >
                <Trash2 />
                Remove
              </button>
              <button hidden={!!integration} disabled>
                <Copy />
                Copy for OBS · Later
              </button>
            </>
          )}
          {warning}
        </dialog>
      )}
      {(!integration || warning || removed || !store) && <footer>
        {!store && 'This host does not provide saved kit storage.'}
        {warning}
        {removed && (
          <button
            onClick={() =>
              void save(removed).then((ok) => {
                if (ok) restore(null);
              })
            }
          >
            <Undo2 />
            Undo remove
          </button>
        )}
        {!integration && <><Monitor /> Local Studio · Private preview</>}
      </footer>}
    </div>
  );
}
