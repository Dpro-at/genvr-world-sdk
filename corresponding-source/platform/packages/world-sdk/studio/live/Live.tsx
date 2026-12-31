import { Platforms } from './Platforms';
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
import { Stage, asset, art, type Card, type Format } from './Stage';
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
  home?: (() => void) | undefined;
  integration?:
    | {
        change: (info: { id: string; name: string; kit: string; saved: boolean }) => void;
        register?: (execute: ((operation: unknown) => Promise<unknown>) | null) => void;
        obs?: (action: 'status' | 'ask_apply' | 'ask_remove' | 'cover') => Promise<unknown>;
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
export function Live({ direct, home, integration, beforeClose, embedded, host, bridge, leave, importProject, lab }: Props) {
  const [platforms, updatePlatforms] = useState<Names>({});
  const manual = useRef(false);
  const [missing, setMissing] = useState(false);
  const [sidebar, toggle] = useState(true),
    [settings, panel] = useState(false);
  const [catalog, setCatalog] = useState<Card[]>([]),
    [problem, setProblem] = useState(false),
    [retry, setRetry] = useState(0);
  const [lang, setLang] = useState<Format['lang']>(navigator.language.startsWith('ar') ? 'ar' : 'en'),
    [mode, setMode] = useState<Format['mode']>('wide');
  const [group, setGroup] = useState('All kits'),
    [query, setQuery] = useState(''),
    [hover, setHover] = useState('');
  const [selected, setSelected] = useState<Card | null>(null);
  const [saved, setSaved] = useState<Saved[]>([]),
    [current, setCurrent] = useState<Saved | null>(null);
  const [menu, menuFor] = useState<Saved | null>(null),
    [rename, setRename] = useState(false),
    [warning, warn] = useState('');
  const store = host ?? (embedded ? undefined : browserLiveStorage);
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
  useEffect(() => {
    if (selected)
      integration?.change({
        id: current?.id || draft.current,
        name: current?.name || selected.names[lang],
        kit: selected.id,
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
    if (op.kind === 'live_obs') {
      if (!integration?.obs) throw Error('OBS host unavailable');
      return integration.obs(op.action);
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
  const library = group === 'Saved kits';
  const results = library
    ? saved.flatMap((doc) => {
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
  if (direct && !selected)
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
        hosted={!!integration}
        canSave={!!store}
        beforeClose={beforeClose}
        run={run}
        connected={connected}
        activity={activity}
        kit={selected}
        start={current?.design ?? { ...initial({ lang, mode }), platforms }}
        name={current?.name || selected.names[lang]}
        onSave={async (design) => {
          const record = {
            id: current?.id || draft.current,
            kit: selected.id,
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
  return (
    <div className="liveDesk" onKeyDown={navigate}>
      <header>
        {integration ? (
          <button onClick={home}>
            <ArrowLeft />
            My work
          </button>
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
          {Object.entries({ 'All kits': LayoutGrid, 'Saved kits': Bookmark, ...groups })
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
                  {name}
                  {name === 'All kits' && <small>{catalog.length}</small>}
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
              <Languages />
              <select value={lang} aria-label="Language" onChange={(e) => setLang(e.target.value as Format['lang'])}>
                <option value="en">English</option>
                <option value="ar">العربية</option>
              </select>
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
                <button disabled className="ld-new">
                  <SquarePlus />
                  Create your own<small>Later</small>
                </button>
              )}
              {results.map((k: Card & { doc?: Saved }) => {
                const key = k.doc?.id || k.id,
                  marked = saved.some((d) => d.kit === k.id);
                return (
                  <div className="ld-tile" key={key}>
                    <button
                      className="ld-card"
                      onMouseEnter={() => peek(key)}
                      onMouseLeave={() => setHover('')}
                      onFocus={() => peek(key)}
                      onBlur={() => setHover('')}
                      onClick={() => {
                        setHover('');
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
                              if (k.doc) send({ type: 'design', value: { ...k.doc.design, mode, lang } });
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
                      hidden={!!integration}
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
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (menu.name.trim())
                  void save({ ...menu, name: menu.name.trim() }).then((ok) => {
                    if (ok) menuFor(null);
                  });
              }}
            >
              <h2>Rename kit</h2>
              <label>
                New name
                <input
                  autoFocus
                  maxLength={70}
                  value={menu.name}
                  onChange={(e) => menuFor({ ...menu, name: e.target.value })}
                />
              </label>
              <button type="button" onClick={() => setRename(false)}>
                Cancel
              </button>
              <button className="primary" disabled={!menu.name.trim()}>
                Rename
              </button>
            </form>
          ) : (
            <>
              <b>{menu.name}</b>
              <button onClick={() => setRename(true)}>
                <Pencil />
                Rename
              </button>
              <button
                onClick={() =>
                  void save({ ...menu, id: crypto.randomUUID(), name: menu.name + ' copy' }).then((ok) => {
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
                    restore(menu);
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
              <button disabled>
                <Copy />
                Copy for OBS · Later
              </button>
            </>
          )}
          {warning}
        </dialog>
      )}
      <footer>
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
        <Monitor />
        Local Studio · Private preview
      </footer>
    </div>
  );
}
