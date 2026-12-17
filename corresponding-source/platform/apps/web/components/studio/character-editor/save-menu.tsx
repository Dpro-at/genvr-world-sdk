import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Archive, Box, Check, ChevronDown, Copy, Download, FileArchive, FolderOpen, History, Image as ImageIcon, Pencil, Plus, Save, Search, Upload, type LucideIcon } from 'lucide-react';
import { EXPORT_DETAILS, MAX_EXPORT_BYTES, type ExportDetail, type ExportOptions } from '@genvr/runtime/character';
import { CHARACTER_VIEWS, type CharacterEditor, type CharacterVersion, type CoverOptions, type SavedRecipe } from './use-character-editor';

/** The sheets Save ▾ and the saved list open (board A25b). */
export type SaveSheet = { kind: 'versions'; id: string; name: string } | { kind: 'cover' } | { kind: 'saveAs' } | { kind: 'export' } | null;

const isMac = typeof navigator !== 'undefined' && /Mac|iPhone|iPad/.test(navigator.userAgent);
const keyName = (key: string, shift = false) => (isMac ? `${shift ? '⇧' : ''}⌘${key}` : `Ctrl+${shift ? 'Shift+' : ''}${key}`);

/** "2 min ago", "yesterday", "12 Dec". */
export function savedWhen(at: number): string {
  const minutes = Math.round((Date.now() - at) / 60000);
  if (minutes < 1) return 'just now';
  if (minutes < 60) return `${minutes} min ago`;
  const date = new Date(at), today = new Date();
  if (date.toDateString() === today.toDateString()) return `today ${date.toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' })}`;
  if (new Date(today.getTime() - 86400000).toDateString() === date.toDateString()) return 'yesterday';
  return date.toLocaleDateString(undefined, { day: 'numeric', month: 'short' });
}

/** Export recipe: the character as a small JSON file. */
export function downloadRecipe(editor: CharacterEditor) {
  const blob = new Blob([editor.exportJson()], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `${editor.recipe.name.replace(/[^a-z0-9-]+/gi, '-').toLowerCase() || 'character'}.character.json`;
  link.click();
  URL.revokeObjectURL(url);
}

/** Import recipe: a hidden file input; `pick()` opens it. */
function useRecipeFile(editor: CharacterEditor, onMessage: (text: string) => void) {
  const file = useRef<HTMLInputElement>(null);
  const input = <input ref={file} type="file" accept="application/json,.json" className="hidden" onChange={async (event) => {
    const chosen = event.target.files?.[0];
    event.target.value = '';
    if (!chosen) return;
    const error = chosen.size > 8192 ? 'Recipe is larger than 8 KB' : editor.importText(await chosen.text());
    onMessage(error ?? `Loaded "${chosen.name}".`);
  }} />;
  return { input, pick: () => file.current?.click() };
}

const errorText = (error: unknown, fallback: string) => (error instanceof Error ? error.message : fallback);

/** A small menu that closes on a click outside or Esc. */
function Menu({ label, onClose, children, className = '', at }: { label: string; onClose: () => void; children: ReactNode; className?: string; at?: { x: number; y: number } }) {
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const away = (event: MouseEvent) => { if (!box.current?.contains(event.target as Node)) onClose(); };
    const key = (event: KeyboardEvent) => { if (event.key === 'Escape') onClose(); };
    window.addEventListener('mousedown', away); window.addEventListener('keydown', key);
    return () => { window.removeEventListener('mousedown', away); window.removeEventListener('keydown', key); };
  }, [onClose]);
  return <div ref={box} role="menu" aria-label={label} style={at ? { right: 0, top: at.y } : undefined} className={`absolute z-30 min-w-52 rounded-lg border border-ink/10 bg-paper p-1 text-xs shadow-lg ${className}`}>{children}</div>;
}

function MenuItem({ icon: Icon, label, keys, disabled, why, onClick }: { icon: LucideIcon; label: string; keys?: string; disabled?: boolean; why?: string; onClick: () => void }) {
  return <button type="button" role="menuitem" disabled={disabled} title={disabled ? why : undefined} onClick={onClick}
    className="flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left font-semibold text-ink hover:bg-ink/5 disabled:opacity-40 disabled:hover:bg-transparent">
    <Icon className="size-3.5 text-ink/60" aria-hidden /><span className="flex-1">{label}</span>{keys ? <span className="text-[10.5px] text-ink/45">{keys}</span> : null}
  </button>;
}

/** "3.2 MB", "820 KB". */
export const sizeText = (bytes: number) => (bytes >= 1048576 ? `${(bytes / 1048576).toFixed(1)} MB` : `${Math.max(1, Math.round(bytes / 1024))} KB`);

/**
 * Board A25 Save ▾: Save · Save as… · Versions… · Take cover picture… · Export character… · Export project (ZIP) ·
 * Export recipe · Import recipe · Show in folder. ⌘S / Ctrl+S saves and ⌘E / Ctrl+E exports while the Avatar tab is open.
 */
export function SaveMenu({ editor, isSaved, openSheet, onMessage }: { editor: CharacterEditor; isSaved: boolean; openSheet: (sheet: SaveSheet) => void; onMessage: (text: string, undo?: () => void) => void }) {
  const [open, setOpen] = useState(false);
  const { input, pick } = useRecipeFile(editor, (text) => onMessage(text));
  const current = editor.saved.find((entry) => entry.recipe.name === editor.recipe.name);
  const inFolder = Boolean(editor.folder?.folder);
  const save = () => {
    editor.save().then((result) => {
      if (!result) return;
      onMessage(editor.savedIn ? `Saved "${result.name}".` : `Saved "${result.name}" in this browser.`,
        editor.savedIn ? () => { editor.undoSave().then((done) => onMessage(done ? 'Save undone.' : 'Nothing to undo.')).catch((e: unknown) => onMessage(errorText(e, 'Undo failed.'))); } : undefined);
    }).catch((error: unknown) => onMessage(errorText(error, 'Saving failed.')));
  };
  const latest = useRef({ save, openSheet });
  latest.current = { save, openSheet };
  useEffect(() => {
    // Capture phase: inside the Avatar tab ⌘S saves the character, not the whole place.
    const key = (event: KeyboardEvent) => {
      if (!(event.ctrlKey || event.metaKey) || event.altKey) return;
      const key = event.key.toLowerCase();
      if (key === 'e' && !event.shiftKey) { event.preventDefault(); event.stopImmediatePropagation(); latest.current.openSheet({ kind: 'export' }); return; }
      if (key !== 's') return;
      event.preventDefault(); event.stopImmediatePropagation();
      if (event.shiftKey) latest.current.openSheet({ kind: 'saveAs' }); else latest.current.save();
    };
    window.addEventListener('keydown', key, true);
    return () => window.removeEventListener('keydown', key, true);
  }, []);
  const run = (work: () => void) => () => { setOpen(false); work(); };
  return <div className="relative flex items-center">
    <button type="button" onClick={save} title={`${editor.savedIn ?? 'Save in this browser'} (${keyName('S')})`}
      className="inline-flex items-center gap-1 rounded-l-md bg-ink py-1.5 pr-2 pl-2.5 text-xs font-bold text-paper">
      {isSaved ? <Check className="size-3.5" /> : <Save className="size-3.5" />}{isSaved ? 'Saved' : 'Save'}</button>
    <button type="button" aria-label="Save options" title="Save as, versions, cover picture, export" aria-haspopup="menu" aria-expanded={open} onClick={() => setOpen((v) => !v)}
      className="inline-flex items-center self-stretch rounded-r-md border-l border-paper/20 bg-ink px-1 text-paper"><ChevronDown className="size-3.5" /></button>
    {open ? <Menu label="Save options" onClose={() => setOpen(false)} className="top-full right-0 mt-1">
      <MenuItem icon={Save} label="Save" keys={keyName('S')} onClick={run(save)} />
      <MenuItem icon={Copy} label="Save as…" keys={keyName('S', true)} onClick={run(() => openSheet({ kind: 'saveAs' }))} />
      <div className="my-1 border-t border-ink/10" />
      <MenuItem icon={History} label="Versions…" disabled={!current || !inFolder} why="Save the character in the Characters folder first" onClick={run(() => current && openSheet({ kind: 'versions', id: current.id, name: current.recipe.name }))} />
      <MenuItem icon={ImageIcon} label="Take cover picture…" disabled={!current || !inFolder} why="Save the character in the Characters folder first" onClick={run(() => openSheet({ kind: 'cover' }))} />
      <div className="my-1 border-t border-ink/10" />
      <MenuItem icon={Box} label="Export character…" keys={keyName('E')} disabled={!current || !inFolder} why="Save the character in the Characters folder first" onClick={run(() => openSheet({ kind: 'export' }))} />
      <MenuItem icon={FileArchive} label="Export project (ZIP)" disabled={!current || !inFolder} why="Save the character in the Characters folder first"
        onClick={run(() => { editor.packProject().then((made) => onMessage(`Project ZIP kept in the character's folder (${sizeText(made.bytes)}, ${made.files.length} files).`)).catch((e: unknown) => onMessage(errorText(e, 'The ZIP could not be made.'))); })} />
      <div className="my-1 border-t border-ink/10" />
      <MenuItem icon={Download} label="Export recipe" onClick={run(() => downloadRecipe(editor))} />
      <MenuItem icon={Upload} label="Import recipe" onClick={run(pick)} />
      <MenuItem icon={FolderOpen} label="Show in folder" disabled={!editor.reveal || !inFolder} why="Characters are not kept in a folder here" onClick={run(() => { editor.reveal?.(current?.id).catch((e: unknown) => onMessage(errorText(e, 'The folder could not be shown.'))); })} />
    </Menu> : null}
    {input}
  </div>;
}

function Sheet({ title, note, children, footer }: { title: string; note?: string; children: ReactNode; footer: ReactNode }) {
  return <div role="dialog" aria-label={title} className="mb-3 flex flex-col gap-2 rounded-xl bg-ink/5 p-3">
    <p className="text-xs font-bold text-ink">{title}</p>
    {note ? <p className="text-[11px] text-ink/55">{note}</p> : null}
    {children}
    <div className="flex justify-end gap-1.5">{footer}</div>
  </div>;
}
const quiet = 'rounded-lg px-2.5 py-1.5 text-xs font-bold text-ink/70 hover:bg-ink/5 disabled:opacity-40';
const main = 'rounded-lg bg-ink px-2.5 py-1.5 text-xs font-bold text-paper disabled:opacity-40';

/** Board A25b Versions of …: a click shows a version on the stage; nothing changes until it is opened. */
export function VersionsSheet({ editor, id, name, close, onMessage }: { editor: CharacterEditor; id: string; name: string; close: () => void; onMessage: (text: string) => void }) {
  const [rows, setRows] = useState<CharacterVersion[] | null>(null);
  const [shown, setShown] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    let live = true;
    editor.versions(id).then((list) => { if (live) setRows(list); }).catch((e: unknown) => { if (live) { setRows([]); setError(errorText(e, 'Versions could not load.')); } });
    return () => { live = false; };
  }, [editor.versions, id]);
  const latestEnd = useRef(editor.endPreview);
  latestEnd.current = editor.endPreview;
  // Closing the sheet any other way goes back to what was open.
  useEffect(() => () => latestEnd.current(null), []);
  const finish = (keep: 'open' | 'copy' | null) => {
    editor.endPreview(keep);
    if (keep === 'open') onMessage(`Opened an older version of "${name}". Undo goes back.`);
    if (keep === 'copy') onMessage(`Opened a copy of "${name}". Save keeps it as a new character.`);
    close();
  };
  const show = (version: string) => {
    setShown(version); setError(null);
    editor.previewVersion(id, version).catch((e: unknown) => setError(errorText(e, 'The version could not be shown.')));
  };
  const when = (at: number) => {
    const d = new Date(at), today = new Date(), time = d.toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' });
    if (d.toDateString() === today.toDateString()) return `Today ${time}`;
    if (new Date(today.getTime() - 86400000).toDateString() === d.toDateString()) return `Yesterday ${time}`;
    return d.toLocaleDateString(undefined, { day: 'numeric', month: 'short' });
  };
  const chosen = rows?.find((row) => row.version === shown);
  return <Sheet title={`Versions of ${name}`} note="Click a version to see it on the stage. Nothing changes until you open it."
    footer={<><button type="button" className={quiet} onClick={() => finish(null)}>Cancel</button>
      <button type="button" className={quiet} disabled={!shown} onClick={() => finish('copy')}>Open as copy</button>
      <button type="button" className={main} disabled={!shown || chosen?.current} onClick={() => finish('open')}>Open this version</button></>}>
    <ul aria-label={`Versions of ${name}`} className="flex max-h-64 flex-col gap-0.5 overflow-y-auto">
      {rows === null ? <li className="text-[11px] text-ink/50">Loading versions</li> : null}
      {rows?.map((row, index) => <li key={row.version}>
        <button type="button" aria-pressed={shown === row.version} onClick={() => show(row.version)}
          className={`flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left text-[11px] ${shown === row.version ? 'bg-paper font-bold text-ink shadow-sm' : 'font-semibold text-ink/70 hover:bg-paper/60'}`}>
          <span className="min-w-0 flex-1 truncate">{when(row.savedAt)} · {index === rows.length - 1 ? 'First save' : row.kind === 'autosave' ? 'Autosave' : 'Saved'}</span>
          {row.current ? <span className="text-[10px] text-ink/50">Now</span> : null}
        </button></li>)}
    </ul>
    {error ? <p role="alert" className="text-[11px] font-semibold text-ink">{error}</p> : null}
  </Sheet>;
}

function Choice<T extends string>({ label, value, options, onChange }: { label: string; value: T; options: ReadonlyArray<[T, string]>; onChange: (value: T) => void }) {
  return <div className="flex flex-col gap-1"><span className="text-[10px] font-semibold uppercase tracking-wide text-ink/50">{label}</span>
    <div role="radiogroup" aria-label={label} className="flex gap-0.5 rounded-lg border border-ink/10 bg-paper/60 p-0.5">
      {options.map(([id, text]) => <button key={id} type="button" role="radio" aria-checked={value === id} onClick={() => onChange(id)}
        className={`flex-1 rounded-md py-1 text-[11px] ${value === id ? 'bg-ink font-bold text-paper' : 'font-semibold text-ink/65 hover:text-ink'}`}>{text}</button>)}
    </div></div>;
}

/** Board A25b Cover picture: fixed cameras; the picture is used in My characters and when an agent shows the character. */
export function CoverSheet({ editor, close, onMessage }: { editor: CharacterEditor; close: () => void; onMessage: (text: string) => void }) {
  const [options, setOptions] = useState<CoverOptions>({ framing: 'full', background: 'studio', pose: 'current' });
  const [views, setViews] = useState<'cover' | 'views'>('cover');
  const [busy, setBusy] = useState(false), [error, setError] = useState<string | null>(null);
  const set = <K extends keyof CoverOptions>(key: K) => (value: CoverOptions[K]) => setOptions((o) => ({ ...o, [key]: value }));
  const take = () => {
    setBusy(true); setError(null);
    editor.takeCover(options)
      .then(() => (views === 'views' ? editor.takeViews({ ...options, views: CHARACTER_VIEWS }) : []))
      .then((kept) => { onMessage(kept.length ? `New cover picture and ${kept.length} views for "${editor.recipe.name}", in its folder.` : `New cover picture for "${editor.recipe.name}".`); close(); })
      .catch((e: unknown) => setError(errorText(e, 'The picture could not be taken.'))).finally(() => setBusy(false));
  };
  return <Sheet title="Cover picture" note="Used as the picture in My characters and when an agent shows this character."
    footer={<><button type="button" className={quiet} onClick={close}>Cancel</button><button type="button" className={main} disabled={busy} onClick={take}>{busy ? 'Taking…' : views === 'views' ? 'Take pictures' : 'Take picture'}</button></>}>
    <Choice label="Camera" value={options.framing} options={[['full', 'Full body'], ['bust', 'Half body'], ['face', 'Head']]} onChange={set('framing')} />
    <Choice label="Background" value={options.background} options={[['studio', 'Studio'], ['clear', 'Clear']]} onChange={set('background')} />
    <Choice label="Look" value={options.pose} options={[['current', 'Current pose'], ['relaxed', 'Relaxed']]} onChange={set('pose')} />
    <Choice label="Pictures" value={views} options={[['cover', 'Cover only'], ['views', 'Cover + 4 views']]} onChange={setViews} />
    {views === 'views' ? <p className="text-[11px] text-ink/55">Front, three-quarter, side and back at this camera, kept as pictures in the character's folder.</p> : null}
    {error ? <p role="alert" className="text-[11px] font-semibold text-ink">{error}</p> : null}
  </Sheet>;
}

/**
 * Board A25 Export character: one GLB in the character's folder on this computer. Detail Full/Medium/Light, and what
 * goes in: face shapes, clothes, the idle move. The size is checked against what one Studio message carries.
 */
export function ExportSheet({ editor, close, onMessage }: { editor: CharacterEditor; close: () => void; onMessage: (text: string) => void }) {
  const [options, setOptions] = useState<ExportOptions>({ detail: 'full', face: true, clothes: true, idle: true });
  const [busy, setBusy] = useState(false), [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<string | null>(null);
  const saved = editor.saved.some((entry) => entry.recipe.name === editor.recipe.name);
  const info = editor.info;
  const go = () => {
    setBusy(true); setError(null); setDone(null);
    editor.exportModel(options).then((made) => {
      const line = `${made.count.bones} bones · ${Math.round(made.count.triangles / 100) / 10}k triangles${made.count.faceShapes ? ` · ${made.count.faceShapes} face shapes` : ''}${made.count.move ? ` · ${made.count.move}` : ''} · ${sizeText(made.bytes)}`;
      setDone(line);
      onMessage(`Exported "${editor.recipe.name}" into its folder: ${line}.`);
    }).catch((e: unknown) => setError(errorText(e, 'The model could not be exported.'))).finally(() => setBusy(false));
  };
  const include = (key: 'face' | 'clothes' | 'idle', label: string, why?: string) => (
    <label className={`flex items-center gap-2 text-[11px] font-semibold ${why ? 'text-ink/40' : 'text-ink/75'}`} title={why}>
      <input type="checkbox" checked={options[key] && !why} disabled={Boolean(why)} onChange={(e) => setOptions((o) => ({ ...o, [key]: e.target.checked }))} className="accent-current" />{label}
    </label>);
  return <Sheet title={`Export ${editor.recipe.name}`} note="One model file (GLB) in the character's folder on this computer. Show in folder finds it."
    footer={<><button type="button" className={quiet} onClick={close}>{done ? 'Close' : 'Cancel'}</button>
      <button type="button" className={main} disabled={busy || !saved} title={saved ? undefined : 'Save the character first'} onClick={go}>{busy ? 'Exporting…' : 'Export'}</button></>}>
    <Choice<ExportDetail> label="Detail" value={options.detail} options={EXPORT_DETAILS.map((d) => [d, d === 'full' ? 'Full' : d === 'medium' ? 'Medium' : 'Light'] as [ExportDetail, string])} onChange={(detail) => setOptions((o) => ({ ...o, detail }))} />
    <div className="flex flex-col gap-1"><span className="text-[10px] font-semibold uppercase tracking-wide text-ink/50">Includes</span>
      {include('face', 'Face shapes', info && !info.expressionSupported ? 'This body has no face shapes' : undefined)}
      {include('clothes', 'Clothes')}
      {include('idle', 'Idle move')}
    </div>
    <p className="text-[11px] text-ink/55">{info ? `${info.bones} bones · about ${Math.round((info.faces * (options.detail === 'full' ? 1 : options.detail === 'medium' ? 0.5 : 0.25)) / 100) / 10}k triangles` : 'Counting…'} · at most {MAX_EXPORT_BYTES / 1048576} MB</p>
    {editor.importedBody ? <p className="text-[11px] font-semibold text-ink/70">Made from a model imported on this computer: the file stays on this computer.</p> : null}
    {done ? <p role="status" className="text-[11px] font-semibold text-ink">Exported: {done}</p> : null}
    {error ? <p role="alert" className="text-[11px] font-semibold text-ink">{error}</p> : null}
  </Sheet>;
}

/** Save as…: the character under a new name, as a new character (the old one stays as it was). */
export function SaveAsSheet({ editor, close, onMessage }: { editor: CharacterEditor; close: () => void; onMessage: (text: string) => void }) {
  const [name, setName] = useState(() => editor.saved.some((entry) => entry.recipe.name === editor.recipe.name) ? `${editor.recipe.name} 2` : editor.recipe.name);
  const [error, setError] = useState<string | null>(null);
  const go = () => {
    setError(null);
    editor.save(name).then((result) => { if (result) { onMessage(`Saved as "${result.name}".`); close(); } })
      .catch((e: unknown) => setError(errorText(e, 'Saving failed.')));
  };
  return <Sheet title="Save as" note="A new character; the one you started from stays as it was."
    footer={<><button type="button" className={quiet} onClick={close}>Cancel</button><button type="button" className={main} onClick={go}>Save</button></>}>
    <input aria-label="New character name" autoFocus value={name} maxLength={60} onChange={(e) => setName(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') go(); if (e.key === 'Escape') close(); }}
      className="rounded-lg bg-paper px-2 py-1.5 text-xs font-semibold text-ink ring-1 ring-ink/10 outline-none focus:ring-ink/40" />
    {error ? <p role="alert" className="text-[11px] font-semibold text-ink">{error}</p> : null}
  </Sheet>;
}

/**
 * Board A30 Look › Saved: my characters with their pictures and versions. Click opens; right-click: Open, Versions…,
 * Rename, Duplicate, Show in folder, Forget (kept on disk, with Undo).
 */
export function SavedCharacters({ editor, openSheet, onMessage }: { editor: CharacterEditor; openSheet: (sheet: SaveSheet) => void; onMessage: (text: string, undo?: () => void) => void }) {
  const [query, setQuery] = useState('');
  const [menu, setMenu] = useState<{ id: string; x: number; y: number } | null>(null);
  const [renaming, setRenaming] = useState<string | null>(null);
  const { input, pick } = useRecipeFile(editor, (text) => onMessage(text));
  const box = useRef<HTMLDivElement>(null);
  const shown = editor.saved.filter((entry) => entry.recipe.name.toLowerCase().includes(query.trim().toLowerCase()));
  const inFolder = Boolean(editor.folder?.folder);
  const forget = (entry: SavedRecipe) => {
    editor.forget(entry.id).then((kept) => onMessage(`Forgot "${entry.recipe.name}".`, kept ? () => { editor.restore(kept).then(() => onMessage(`"${entry.recipe.name}" is back.`)).catch((e: unknown) => onMessage(errorText(e, 'Undo failed.'))); } : undefined))
      .catch((e: unknown) => onMessage(errorText(e, 'Forgetting failed.')));
  };
  const open = (entry: SavedRecipe) => { editor.load(entry.recipe); };
  const menuEntry = menu ? editor.saved.find((entry) => entry.id === menu.id) : undefined;
  const act = (work: () => void) => () => { setMenu(null); work(); };
  return <div ref={box} className="relative flex flex-col gap-2">
    <label className="flex min-w-0 items-center gap-1.5 rounded-md border border-ink/10 bg-paper px-2"><Search className="size-3.5 text-ink/45" />
      <input type="search" aria-label="Find a character" placeholder="Find a character" value={query} onChange={(e) => setQuery(e.target.value)} className="min-w-0 flex-1 bg-transparent py-1.5 text-xs outline-none" /></label>
    {editor.saved.length === 0 ? <div className="flex flex-col items-center gap-2 py-4 text-center text-xs text-ink/60">
      <p>No characters yet.</p>
      <button type="button" className={main} onClick={editor.newCharacter}>New character</button>
    </div> : null}
    {editor.saved.length > 0 && shown.length === 0 ? <p className="text-xs text-ink/60">No character matches.</p> : null}
    <ul aria-label="My characters" className="flex flex-col gap-0.5">
      {shown.map((entry) => <li key={entry.id}>
        {renaming === entry.id ? <input aria-label={`New name for ${entry.recipe.name}`} autoFocus defaultValue={entry.recipe.name} maxLength={60} onFocus={(e) => e.target.select()}
          onBlur={(e) => { setRenaming(null); editor.rename(entry.id, e.target.value).catch((err: unknown) => onMessage(errorText(err, 'Renaming failed.'))); }}
          onKeyDown={(e) => { if (e.key === 'Enter') (e.target as HTMLInputElement).blur(); if (e.key === 'Escape') setRenaming(null); }}
          className="w-full rounded-md bg-paper px-2 py-1.5 text-xs font-bold text-ink ring-1 ring-ink/30 outline-none" />
          : <button type="button" onClick={() => open(entry)} onContextMenu={(e) => { e.preventDefault(); const r = box.current?.getBoundingClientRect(); setMenu({ id: entry.id, x: e.clientX - (r?.left ?? 0), y: e.clientY - (r?.top ?? 0) }); }}
            title="Open · right-click for more"
            className={`flex w-full items-center gap-2 rounded-md px-1.5 py-1 text-left text-xs ${entry.recipe.name === editor.recipe.name ? 'bg-ink/10' : 'hover:bg-ink/5'}`}>
            {entry.cover ? <img src={entry.cover} alt="" className="size-9 shrink-0 rounded-md bg-ink/5 object-cover" /> : <span className="size-9 shrink-0 rounded-md bg-ink/5" />}
            <span className="min-w-0 flex-1"><b className="block truncate">{entry.recipe.name}</b>
              <span className="block truncate text-[10.5px] text-ink/55">Saved {savedWhen(entry.savedAt)}{entry.versions && entry.versions > 1 ? ` · ${entry.versions} versions` : ''}</span></span>
          </button>}
      </li>)}
    </ul>
    {menu && menuEntry ? <Menu label={`${menuEntry.recipe.name} actions`} onClose={() => setMenu(null)} at={menu}>
      <MenuItem icon={Check} label="Open" onClick={act(() => open(menuEntry))} />
      <MenuItem icon={History} label="Versions…" disabled={!inFolder} why="Versions need the Characters folder" onClick={act(() => openSheet({ kind: 'versions', id: menuEntry.id, name: menuEntry.recipe.name }))} />
      <MenuItem icon={Pencil} label="Rename" onClick={act(() => setRenaming(menuEntry.id))} />
      <MenuItem icon={Copy} label="Duplicate" onClick={act(() => { editor.load({ ...menuEntry.recipe, name: `${menuEntry.recipe.name} copy`.slice(0, 60) }); onMessage(`Opened a copy of "${menuEntry.recipe.name}". Save keeps it as a new character.`); })} />
      <MenuItem icon={FolderOpen} label="Show in folder" disabled={!editor.reveal || !inFolder} why="Characters are not kept in a folder here" onClick={act(() => { editor.reveal?.(menuEntry.id).catch((e: unknown) => onMessage(errorText(e, 'The folder could not be shown.'))); })} />
      <div className="my-1 border-t border-ink/10" />
      <MenuItem icon={Archive} label="Forget" onClick={act(() => forget(menuEntry))} />
    </Menu> : null}
    <div className="grid grid-cols-2 gap-1.5">
      <button type="button" className="inline-flex items-center justify-center gap-1.5 rounded-md border border-ink/10 bg-paper px-2.5 py-1.5 text-xs font-semibold hover:bg-ink/10" onClick={pick}><Upload className="size-3.5" />Import</button>
      <button type="button" className="inline-flex items-center justify-center gap-1.5 rounded-md border border-ink/10 bg-paper px-2.5 py-1.5 text-xs font-semibold hover:bg-ink/10" onClick={editor.newCharacter}><Plus className="size-3.5" />New</button>
    </div>
    {inFolder ? <p className="text-[11px] text-ink/50">Saved in your Characters folder on this computer. Older versions: right-click › Versions.</p> : null}
    {input}
  </div>;
}
