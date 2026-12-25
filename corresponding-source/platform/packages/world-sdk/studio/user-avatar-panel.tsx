import { Check, Ellipsis, FileUp, FolderOpen, LoaderCircle, LockKeyhole, PersonStanding, Play, Repeat, Search, Trash2, Upload, X } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { FALLBACK_BODY_NAME, type DeleteAnswer, type DeleteRequest } from './user-avatar-delete';
import type { UserAvatarMetadata, UserAvatarStorage } from '../src/user-avatar-library';
import { userAvatarThumbnail } from './user-avatar-thumbnail';
import { importUserAvatar } from './user-avatar-import';
import { droppedFiles, IMPORT_FILE } from './dropped-files';
import { AvatarSketch } from '../../../apps/web/components/avatar-sketch';
import { DEFAULT_AVATAR_LOOK, type BodyId } from '@genvr/contracts';

/** Built-in bodies a target can use (`builtin:<body>`), by their shown name. */
const BUILTIN_NAMES: Record<string, string> = { robot: FALLBACK_BODY_NAME, human: 'Human', classic: 'Classic', simple: 'Simple', starter: 'Starter' };

export function UserAvatarPanel({ storage, section, search = '', agents, assign, play, remove, deleted: lastDeleted, target: sharedTarget, current }: {
  storage: UserAvatarStorage; section: 'characters' | 'motions'; search?: string;
  /** One "Plays on" chosen by the caller (ITEMS-I4); the panel's own "Use for" otherwise. */
  target?: string | undefined;
  agents: Array<{ id: string; name: string }>;
  assign(target: string, id: string | null): Promise<void>;
  play(target: string, id: string): Promise<void>;
  /** Board A14: asks the owner in the Studio's confirm; built-in bodies never reach this panel. */
  remove?(id: string): Promise<{ result: 'deleted' | 'cancelled'; name: string }>;
  /** The last delete, from this card menu or from an agent; shown as a short status. */
  deleted?: { name: string; kind: UserAvatarMetadata['kind']; at: number } | undefined;
  /** The character a target uses now: a library id, `builtin:<body>`, or null for the default body. */
  current?(target: string): Promise<string | null>;
}) {
  const [rows, setRows] = useState<UserAvatarMetadata[]>([]), [ownTarget, setTarget] = useState('self');
  const target = sharedTarget ?? ownTarget;
  const [filter, setFilter] = useState(''), [importOpen, setImportOpen] = useState(false), [selected, setSelected] = useState<string | null>(null), [progress, setProgress] = useState({ current: 0, total: 0 });
  const filesInput = useRef<HTMLInputElement>(null), folderInput = useRef<HTMLInputElement>(null);
  const [status, setStatus] = useState(''), [error, setError] = useState(''), [busy, setBusy] = useState(false), [report, setReport] = useState<string[]>([]);
  const thumbnailWork = useRef(false), thumbnailAttempts = useRef(new Set<string>()), thumbnailQueue = useRef<UserAvatarMetadata[]>([]), cardGrid = useRef<HTMLDivElement>(null);
  const alive = useRef(true), serial = useRef(0);
  const [dragItems, setDragItems] = useState(0), dragDepth = useRef(0);
  const [menu, setMenu] = useState<string | null>(null), [deleted, setDeleted] = useState('');
  // AV19: in a host library (Girru) Remove is Forget with Undo, 2D avatars show as face cards, and 3D files added
  // elsewhere are converted here once, by themselves (files without a skeleton stay as they are: they stand still).
  const [faces, setFaces] = useState<Array<{ id: string; name: string; picture?: string }>>([]), [forgot, setForgot] = useState<{ id: string; name: string } | null>(null);
  const forgets = !!storage.restore;
  useEffect(() => { if (section !== 'characters' || !storage.faces) return; let on = true; void storage.faces().then(rows => { if (on) setFaces(rows.slice(0, 300)); }).catch(() => {}); return () => { on = false; }; }, [storage, section]);
  const converting = useRef(false);
  useEffect(() => {
    if (section !== 'characters' || !storage.waiting || !storage.waitingFile || converting.current) return;
    converting.current = true;
    void (async () => {
      try {
        for (const row of (await storage.waiting!()).slice(0, 50)) {
          if (!alive.current) break;
          try {
            const data = await storage.waitingFile!(row.avatar);
            const file = new File([data], `${row.name.replace(/[\\/]/g, ' ').slice(0, 140)}.${row.format === 'VRM' ? 'vrm' : 'glb'}`);
            for (const asset of await importUserAvatar(file, 'character', [], false, row.avatar)) await storage.put(asset);
          } catch { /* no skeleton or not convertible: it stays in the host library and stands still */ }
        }
        if (alive.current) setRows(await storage.list());
      } catch { /* the host could not list them now */ }
    })();
  }, [storage, section]);
  useEffect(() => { if (lastDeleted && lastDeleted.kind === (section === 'characters' ? 'character' : 'motion')) { setDeleted(lastDeleted.name); setStatus(''); } }, [lastDeleted?.at]);
  useEffect(() => { if (!menu) return; const close = (event: Event) => { if (!(event.target as Element | null)?.closest?.('[data-card-menu]')) setMenu(null); }; const key = (event: KeyboardEvent) => { if (event.key === 'Escape') setMenu(null); }; document.addEventListener('pointerdown', close); document.addEventListener('keydown', key); return () => { document.removeEventListener('pointerdown', close); document.removeEventListener('keydown', key); }; }, [menu]);
  // A host picker (Girru): only the character in use is shown, with one Change button that opens the host's picker.
  const chooses = section === 'characters' && !!storage.choose;
  const [inUse, setInUse] = useState<string | null | undefined>(undefined);
  /** The character in use before the last Change, for Undo (AV19b). */
  const [undo, setUndo] = useState<{ id: string | null; name: string } | null>(null);
  // The character in use gets its portrait once, so the side panel shows its picture.
  const portraitTried = useRef(new Set<string>());
  useEffect(() => {
    if (!chooses || !inUse || inUse.startsWith('builtin:') || portraitTried.current.has(inUse)) return;
    const row = rows.find(item => item.id === inUse); if (!row || row.thumbnail) return;
    portraitTried.current.add(inUse);
    void (async () => { try { const asset = await storage.get(inUse); if (asset && !asset.metadata.thumbnail) { await storage.put({ ...asset, metadata: { ...asset.metadata, thumbnail: await userAvatarThumbnail(asset.data) } }); if (alive.current) setRows(await storage.list()); } } catch { /* the icon stays */ } })();
  }, [chooses, inUse, rows]);
  useEffect(() => { if (!chooses || !current) return; let on = true; void current(target).then(id => { if (on) setInUse(id); }, () => { if (on) setInUse(null); }); return () => { on = false; }; }, [chooses, target, rows]);
  useEffect(() => { alive.current = true; const refresh = () => { void storage.list().then(rows => { if (alive.current) setRows(rows); }).catch(error => { if (alive.current) setError(String(error)); }); }; refresh(); const stop = storage.subscribe?.(refresh); return () => { alive.current = false; serial.current++; stop?.(); }; }, [storage]);
  useEffect(() => {
    const grid = cardGrid.current;
    if (busy || section !== 'characters' || !grid) return;
    const drain = async () => {
      if (thumbnailWork.current) return;
      thumbnailWork.current = true;
      try {
        while (thumbnailQueue.current.length && alive.current) {
          const row = thumbnailQueue.current.shift()!;
          try { const asset = await storage.get(row.id); if (asset && !asset.metadata.thumbnail) { const thumbnail = await userAvatarThumbnail(asset.data); await storage.put({ ...asset, metadata: { ...asset.metadata, thumbnail } }); } } catch { /* A portrait failure does not prevent character selection. */ }
          await new Promise(resolve => requestAnimationFrame(resolve));
        }
      } finally { thumbnailWork.current = false; }
    };
    const observer = new IntersectionObserver(entries => {
      for (const entry of entries) if (entry.isIntersecting) {
        const id = (entry.target as HTMLElement).dataset.avatarId, row = rows.find(row => row.id === id);
        if (row && !row.thumbnail && !thumbnailAttempts.current.has(row.id)) { thumbnailAttempts.current.add(row.id); thumbnailQueue.current.push(row); }
        observer.unobserve(entry.target);
      }
      void drain();
    }, { root: grid, rootMargin: '60px' });
    grid.querySelectorAll('[data-avatar-id]').forEach(element => observer.observe(element));
    void drain();
    return () => observer.disconnect();
  }, [rows, busy, storage, section, filter, search]);
  useEffect(() => { if (target !== 'self' && !agents.some(row => row.id === target)) setTarget('self'); }, [agents, target]);
  const run = async (action: () => Promise<void>) => {
    if (busy) return; setBusy(true); setError('');
    try { await action(); } catch (error) { if (alive.current) setError(error instanceof Error ? error.message : String(error)); }
    finally { if (alive.current) setBusy(false); }
  };
  const ingest = async (files: File[]) => {
    const version = ++serial.current, all = files.filter(file => /\.(fbx|glb|vrm)$/i.test(file.name));
    if (!all.length) throw new Error('Select FBX, GLB or VRM files. Extract ZIP archives first.');
    const existing = await storage.list(), known = new Set(existing.map(row => row.id)), messages: string[] = [];
    const importedCharacters = new Set(existing.filter(row => row.kind === 'character').map(row => row.originalFile));
    let added = 0, duplicates = 0;
    for (let i = 0; i < all.length; i++) {
      if (!alive.current || serial.current !== version) break;
      const file = all[i]!; setProgress({ current: i + 1, total: all.length }); setStatus(`Importing ${i + 1}/${all.length}: ${file.name}`);
      const folder = file.webkitRelativePath.split('/').slice(0, -1).join('/');
      const companions = files.filter(other => !/\.(fbx|glb|vrm)$/i.test(other.name) && (!folder || other.webkitRelativePath.startsWith(folder + '/')));
      try {
        if (section === 'characters' && importedCharacters.has(file.name)) { duplicates++; continue; }
        const assets = await importUserAvatar(file, section === 'characters' ? 'character' : 'motion', companions, section !== 'characters');
        for (const asset of assets) {
          if (known.has(asset.metadata.id)) { duplicates++; continue; }
          if (!alive.current || serial.current !== version) break;
          await storage.put(asset); known.add(asset.metadata.id); added++;
        }
      } catch (error) { messages.push(`${file.name}: ${error instanceof Error ? error.message : String(error)}`); if (alive.current) setReport([...messages]); }
      await new Promise(resolve => setTimeout(resolve, 0));
    }
    if (alive.current) { setRows(await storage.list()); setStatus(`${added} added · ${duplicates} duplicates · ${messages.length} files failed`); setReport(messages); }
  };
  const kind = section === 'characters' ? 'character' : 'motion';
  const visible = rows.filter(row => row.kind === kind && row.name.toLowerCase().includes(search.toLowerCase()) && row.name.toLowerCase().includes(filter.toLowerCase()));
  const libraryCount = new Set(rows.filter(row => row.kind === kind).map(row => `${row.originalFile}:${row.name}`)).size;
  const unique = visible.filter((row, index) => visible.findIndex(other => other.kind === row.kind && other.originalFile === row.originalFile && other.name === row.name) === index);
  const Icon = kind === 'character' ? PersonStanding : Play;
  // Drop files or a folder anywhere on the panel (board A13): the same import as the buttons; other files are listed as skipped.
  const dropFiles = (data: DataTransfer) => void run(async () => {
    const files = await droppedFiles(data), skipped = files.filter(file => !IMPORT_FILE.test(file.name));
    try { await ingest(files.filter(file => IMPORT_FILE.test(file.name))); }
    finally { if (skipped.length && alive.current) setReport(lines => [...lines, ...skipped.map(file => `${file.name}: skipped (not an FBX, GLB, VRM or texture file).`)]); }
  });
  const dragging = dragItems > 0;
  if (chooses) {
    const row = inUse && !inUse.startsWith('builtin:') ? rows.find(item => item.id === inUse) : undefined;
    const name = row ? row.name.split('__')[0]!.replace(/_/g, ' ') : inUse?.startsWith('builtin:') ? BUILTIN_NAMES[inUse.slice(8)] ?? FALLBACK_BODY_NAME : FALLBACK_BODY_NAME;
    const change = () => void run(async () => {
      setStatus(''); setUndo(null);
      const before = { id: inUse ?? null, name };
      const who = target === 'self' ? 'My avatar' : agents.find(agent => agent.id === target)?.name ?? 'My avatar';
      const picked = await storage.choose!({ target, name: who, ...(inUse ? { current: inUse } : {}) });
      if (!picked || !alive.current) return;
      // One of GenVR's own bodies, picked in the host's window.
      if (picked.startsWith('builtin:')) {
        if (!BUILTIN_NAMES[picked.slice(8)]) throw new Error('This body is not offered in the Studio. Choose another one.');
        await assign(target, picked);
        if (alive.current) { setInUse(picked); setStatus(`Using ${BUILTIN_NAMES[picked.slice(8)]}`); if (picked !== before.id) setUndo(before); }
        return;
      }
      let list = await storage.list();
      let found = list.find(item => item.kind === 'character' && (item.id === picked || item.avatar === picked));
      // A 3D file added in the host but not converted yet: GenVR converts it once now (as the waiting list does).
      if (!found && storage.waiting && storage.waitingFile) {
        const wait = (await storage.waiting()).find(item => item.avatar === picked);
        if (wait) {
          setStatus(`Preparing ${wait.name}…`);
          const file = new File([await storage.waitingFile(wait.avatar)], `${wait.name.replace(/[\\/]/g, ' ').slice(0, 140)}.${wait.format === 'VRM' ? 'vrm' : 'glb'}`);
          for (const asset of await importUserAvatar(file, 'character', [], false, wait.avatar)) await storage.put(asset);
          list = await storage.list(); found = list.find(item => item.kind === 'character' && item.avatar === picked);
        }
      }
      if (!found) throw new Error('This avatar cannot move in GenVR yet. Choose another one.');
      await assign(target, found.id);
      if (alive.current) { setRows(list); setInUse(found.id); setStatus(`Using ${found.name.split('__')[0]!.replace(/_/g, ' ')}`); if (found.id !== before.id) setUndo(before); }
    });
    const undoChange = () => void run(async () => {
      if (!undo) return;
      await assign(target, undo.id);
      if (alive.current) { setInUse(undo.id); setStatus(`Back to ${undo.name}`); setUndo(null); }
    });
    return <section aria-label="User characters library" className="space-y-3 rounded-lg border-t border-ink/10 pt-3 text-ink">
      <div><h3 className="flex items-center gap-1.5 text-xs font-bold"><PersonStanding size={15} />My character</h3>
      <p className="mt-1 flex items-center gap-1 text-[10px] text-ink/50"><LockKeyhole size={11} />{storage.source ?? 'Private on this device'}</p></div>
      {sharedTarget === undefined && agents.length ? <label className="block text-[11px] text-ink/60">Use for<select aria-label="User characters target" className="mt-1 w-full rounded-lg border border-ink/10 bg-paper p-2 text-xs text-ink" value={target} disabled={busy} onChange={event => setTarget(event.target.value)}><option value="self">My avatar</option>{agents.map(agent => <option key={agent.id} value={agent.id}>{agent.name}</option>)}</select></label> : null}
      <div className="flex items-center gap-3 rounded-lg border border-ink/10 p-2" aria-label="Character in use">
        <div className="flex size-16 shrink-0 items-center justify-center overflow-hidden rounded-md bg-ink/5">{row?.thumbnail ? <img src={row.thumbnail} alt={name} className="h-full w-full object-contain" /> : inUse !== undefined && !row ? <AvatarSketch look={{ ...DEFAULT_AVATAR_LOOK, body: (inUse?.startsWith('builtin:') ? inUse.slice(8) : 'robot') as BodyId }} className="h-full w-full" /> : <PersonStanding size={30} strokeWidth={1.25} className="text-ink/50" />}</div>
        <div className="min-w-0 flex-1"><span className="block truncate text-xs font-bold" title={name}>{inUse === undefined ? '…' : name}</span><span className="mt-0.5 block text-[10px] text-ink/50">In use</span></div>
        <button type="button" aria-label="Change avatar" title="Choose another avatar: the same window as Settings › Avatar" disabled={busy} onClick={change} className="flex shrink-0 items-center gap-1.5 rounded-lg bg-ink px-2.5 py-2 text-xs font-bold text-paper disabled:opacity-40">{busy ? <LoaderCircle size={13} className="animate-spin" /> : <Repeat size={13} />}Change avatar…</button>
      </div>
      {status ? <p role="status" className="break-words text-[11px] leading-relaxed text-ink/60">{status}{undo ? <> · <button type="button" disabled={busy} onClick={undoChange} className="font-bold text-ink underline disabled:opacity-40">Undo</button></> : null}</p> : null}{error ? <p role="alert" className="text-xs text-red-600">{error}</p> : null}
    </section>;
  }
  return <section aria-label={`User ${section} library`} className={`space-y-3 rounded-lg border-t border-ink/10 pt-3 text-ink ${dragging ? 'ring-2 ring-sky-400' : ''}`}
    onDragEnter={event => { if (!busy && event.dataTransfer.types.includes('Files')) { event.preventDefault(); dragDepth.current++; setDragItems(event.dataTransfer.items.length || 1); } }}
    onDragOver={event => { if (!busy && event.dataTransfer.types.includes('Files')) { event.preventDefault(); event.dataTransfer.dropEffect = 'copy'; } }}
    onDragLeave={() => { dragDepth.current = Math.max(0, dragDepth.current - 1); if (!dragDepth.current) setDragItems(0); }}
    onDrop={event => { event.preventDefault(); dragDepth.current = 0; setDragItems(0); if (!busy && event.dataTransfer.types.includes('Files')) dropFiles(event.dataTransfer); }}>
    <div className="flex items-center justify-between gap-2">
      <div><h3 className="flex items-center gap-1.5 text-xs font-bold"><Icon size={15} />My {section}<span className="text-ink/50">{libraryCount}</span></h3>
      <p className="mt-1 flex items-center gap-1 text-[10px] text-ink/50"><LockKeyhole size={11} />{storage.source ?? 'Private on this device'}</p></div>
      <button type="button" aria-label={`Import ${section}`} aria-expanded={importOpen} onClick={() => setImportOpen(open => !open)} className="flex items-center gap-1.5 rounded-lg bg-ink px-2.5 py-2 text-xs font-bold text-paper"><Upload size={13} />Import</button>
    </div>
    {importOpen || busy ? <div className="space-y-2 rounded-lg border border-ink/15 bg-paper/50 p-3" aria-label={`Import ${section} options`}>
      <div className="flex items-center justify-between"><span className="text-xs font-bold">Add {section}</span><button type="button" aria-label="Close import options" onClick={() => setImportOpen(false)}><X size={14} /></button></div>
      <p className="text-[11px] leading-relaxed text-ink/60">Choose FBX, GLB or VRM files, or a folder with textures. Extract ZIP files first.</p>
      <div className="grid grid-cols-2 gap-2">
        <button type="button" disabled={busy} onClick={() => filesInput.current?.click()} className="flex items-center justify-center gap-1.5 rounded-lg border border-ink/15 px-2 py-2 text-xs hover:bg-ink/5 disabled:opacity-40"><FileUp size={14} />Choose files</button>
        <button type="button" disabled={busy} onClick={() => folderInput.current?.click()} className="flex items-center justify-center gap-1.5 rounded-lg border border-ink/15 px-2 py-2 text-xs hover:bg-ink/5 disabled:opacity-40"><FolderOpen size={14} />Choose folder</button>
      </div>
      <input ref={filesInput} aria-label={`Import user ${section}`} className="hidden" type="file" accept=".fbx,.glb,.vrm,.png,.jpg,.jpeg,.webp,.tga" multiple disabled={busy} onChange={event => { const files = Array.from(event.target.files ?? []); event.target.value = ''; if (files.length) void run(() => ingest(files)); }} />
      <input ref={folderInput} aria-label={`Import user ${section} folder`} {...{ webkitdirectory: '' }} className="hidden" type="file" multiple disabled={busy} onChange={event => { const files = Array.from(event.target.files ?? []); event.target.value = ''; if (files.length) void run(() => ingest(files)); }} />
      {busy ? <div className="space-y-1.5"><div className="flex items-center gap-1.5 text-[11px]"><LoaderCircle size={12} className="animate-spin" />Importing {progress.current} of {progress.total}</div><progress aria-label="Import progress" className="h-1.5 w-full accent-current" value={progress.current} max={progress.total || 1} /></div> : null}
    </div> : null}
    {rows.some(row => row.kind === kind) ? <>
      <label className="flex items-center gap-2 rounded-lg border border-ink/10 px-2.5 py-2"><Search size={13} className="shrink-0 text-ink/50" /><input aria-label={`Search my ${section}`} placeholder={`Search ${section}`} value={filter} onChange={event => setFilter(event.target.value)} className="min-w-0 w-full bg-transparent text-xs outline-none" /></label>
      {sharedTarget === undefined ? <label className="block text-[11px] text-ink/60">Use for<select aria-label={`User ${section} target`} className="mt-1 w-full rounded-lg border border-ink/10 bg-paper p-2 text-xs text-ink" value={target} disabled={busy} onChange={event => setTarget(event.target.value)}><option value="self">My avatar</option>{agents.map(agent => <option key={agent.id} value={agent.id}>{agent.name}</option>)}</select></label> : null}
      <div ref={cardGrid} className="grid max-h-80 grid-cols-2 gap-2 overflow-y-auto pr-1" aria-label={`Private ${section}`}>
        {unique.map(row => { const active = selected === row.id; const name = row.name.split('__')[0]!.replace(/_/g, ' ');
          const use = () => void run(async () => { if (kind === 'character') await assign(target, row.id); else await play(target, row.id); if (alive.current) { setSelected(row.id); setStatus(`${kind === 'character' ? 'Using' : 'Playing'} ${name}`); setDeleted(''); } });
          const open = menu === row.id;
          return <div key={row.id} data-card-menu={open ? '' : undefined} className="group relative">
          <button type="button" data-avatar-id={row.id} disabled={busy} aria-label={`${kind === 'character' ? 'Use' : 'Play'} ${row.name}`} aria-pressed={active} className={`relative w-full overflow-hidden rounded-lg border text-left transition-colors disabled:opacity-40 ${active ? 'border-ink bg-ink/10' : 'border-ink/10 hover:border-ink/40'} ${open ? 'ring-2 ring-sky-400' : ''}`} title={row.name} onClick={use}>
          <div className="flex h-20 items-center justify-center bg-ink/5">{row.thumbnail ? <img src={row.thumbnail} alt={name} className="h-full w-full object-contain" /> : <Icon size={kind === 'character' ? 38 : 24} strokeWidth={1.25} className="text-ink/50" />}</div>
          {active ? <span className="absolute left-1.5 top-1.5 rounded-full bg-ink p-1 text-paper"><Check size={10} /></span> : null}
          <div className="px-2 py-2"><span className="block truncate text-[11px] font-bold">{kind === 'character' ? name : row.name}</span><span className="mt-0.5 block text-[10px] text-ink/50">{kind === 'character' ? 'Use character' : `${row.duration?.toFixed(1) ?? '—'} seconds`}</span></div>
          </button>
          {remove || forgets ? <div data-card-menu className={`absolute right-1.5 top-1.5 ${open ? '' : 'opacity-0 focus-within:opacity-100 group-hover:opacity-100'}`}>
            <button type="button" aria-label={`More for ${name}`} aria-haspopup="menu" aria-expanded={open} disabled={busy} onClick={() => setMenu(open ? null : row.id)} className={`flex size-6 items-center justify-center rounded-md border bg-paper text-ink ${open ? 'border-sky-400' : 'border-ink/20'}`}><Ellipsis size={13} /></button>
          </div> : null}
          {(remove || forgets) && open ? <div role="menu" aria-label={`${name} actions`} className="absolute inset-x-1.5 top-9 z-10 rounded-lg border border-ink/15 bg-paper p-1 text-xs shadow-lg">
            <button type="button" role="menuitem" autoFocus className="block w-full rounded-md px-2 py-1.5 text-left hover:bg-ink/5" onClick={() => { setMenu(null); use(); }}>{kind === 'character' ? 'Use character' : 'Play motion'}</button>
            <button type="button" role="menuitem" className="flex w-full items-center gap-1.5 rounded-md px-2 py-1.5 text-left text-red-600 hover:bg-red-500/10" onClick={() => { setMenu(null); setError('');
              // A host library forgets at once (kept by the host) with Undo; elsewhere Delete asks first (board A14).
              if (forgets) { void run(async () => { await storage.remove(row.id); if (alive.current) { if (selected === row.id) setSelected(null); setDeleted(''); setForgot({ id: row.id, name }); setRows(await storage.list()); } }); return; }
              if (!remove) return;
              void remove(row.id).then(answer => { if (alive.current && answer.result === 'deleted' && selected === row.id) setSelected(null); }, error => { if (alive.current) setError(error instanceof Error ? error.message : String(error)); }); }}><Trash2 size={12} />{forgets ? 'Forget' : 'Delete…'}</button>
          </div> : null}
        </div>; })}
      </div>
      {!unique.length ? <p className="py-3 text-center text-xs text-ink/50">No matches. Try another name.</p> : null}
    </> : null}
    {dragging || !rows.some(row => row.kind === kind) ? <div className={`rounded-lg border border-dashed p-5 text-center ${dragging ? 'border-2 border-sky-400 bg-sky-400/10' : 'border-ink/20'}`}><Icon size={30} strokeWidth={1.2} className="mx-auto mb-2 text-ink/40" />
      {dragging ? <><p className="text-xs font-bold">Drop to import</p><p className="mt-1 text-[11px] leading-relaxed text-ink/60">{dragItems} {dragItems === 1 ? 'item' : 'items'} · FBX, GLB, VRM, their textures or a folder</p></>
        : <><p className="text-xs font-bold">Your {section}, ready to use</p><p className="mt-1 text-[11px] leading-relaxed text-ink/50">Drop FBX, GLB or VRM files or a folder here, or choose them with Import.</p></>}</div> : null}
    {forgot ? <p role="status" className="flex items-center gap-2 rounded-lg border border-ink/10 px-2.5 py-2 text-[11px]"><span className="min-w-0 truncate">Forgot {forgot.name}</span>
      <button type="button" className="ml-auto shrink-0 font-bold underline" disabled={busy} onClick={() => void run(async () => { await storage.restore!(forgot.id); if (alive.current) { setForgot(null); setRows(await storage.list()); } })}>Undo</button></p> : null}
    {section === 'characters' && faces.length ? <div className="space-y-1.5 border-t border-ink/10 pt-2" aria-label="2D avatars">
      <p className="text-[11px] font-bold">2D avatars <span className="font-normal text-ink/50">· shown in chat, not in 3D worlds</span></p>
      <div className="grid max-h-40 grid-cols-4 gap-1.5 overflow-y-auto pr-1">{faces.filter(face => face.name.toLowerCase().includes((filter || search).toLowerCase())).map(face =>
        <div key={face.id} title={`${face.name} · a 2D avatar: it shows in chat, not in 3D worlds`} className="overflow-hidden rounded-lg border border-ink/10">
          <div className="flex aspect-square items-center justify-center bg-ink/5">{face.picture ? <img src={face.picture} alt="" className="h-full w-full object-cover" /> : <PersonStanding size={22} strokeWidth={1.25} className="text-ink/40" />}</div>
          <span className="block truncate px-1 py-0.5 text-[10px]">{face.name}</span></div>)}</div>
    </div> : null}
    {deleted ? <p role="status" className="flex items-center gap-2 rounded-lg border border-ink/10 px-2.5 py-2 text-[11px]"><span className="min-w-0 truncate">Deleted {deleted}</span><span className="ml-auto shrink-0 text-ink/50">My {section} · {libraryCount}</span></p> : null}
    {status ? <p role="status" className="break-words text-[11px] leading-relaxed text-ink/60">{status}</p> : null}{error ? <p role="alert" className="text-xs text-red-600">{error}</p> : null}
    <details className="border-t border-ink/10 pt-2"><summary className="cursor-pointer text-[11px] text-ink/50">Library details{report.length ? ` (${report.length} import issues)` : ''}</summary>
      <p className="mt-2 text-[11px] leading-relaxed text-ink/50">{storage.source ? 'Files stay in your avatar library on this computer.' : 'Files stay in this browser profile.'} They are excluded from public packages and world exports.</p>
      {section === 'characters' ? <button type="button" disabled={busy} className="mt-2 text-[11px] underline" onClick={() => void run(async () => { await assign(target, null); setSelected(null); setStatus('Default character restored.'); })}>Restore default character</button> : null}
      {report.length ? <ul className="mt-2 max-h-40 space-y-2 overflow-y-auto text-[11px] text-red-600">{report.map((row, i) => <li key={i}>{row}</li>)}</ul> : null}
    </details>
  </section>;
}

/** Board A14: the one confirm for a delete, from the card's menu or from an agent (MCP). Only these buttons answer it. */
export function DeleteConfirm({ request, answer }: { request: DeleteRequest; answer(answer: DeleteAnswer): void }) {
  const [alsoMotions, setAlsoMotions] = useState(false);
  return <div className="fixed inset-0 z-[200] flex items-center justify-center bg-black/40 p-4" onKeyDown={event => { if (event.key === 'Escape') answer({ deleted: false, alsoMotions: false }); }}>
    <section role="alertdialog" aria-modal="true" aria-labelledby="delete-user-avatar-title" className="w-full max-w-sm rounded-xl border border-red-500/40 bg-surface p-4 text-ink shadow-xl">
      <h2 id="delete-user-avatar-title" className="text-sm font-bold">Delete {request.name}?</h2>
      <p className="mt-1 text-xs text-ink/60">It is removed from this device. This cannot be undone.</p>
      {request.by === 'agent' ? <p className="mt-2 text-[11px] text-ink/60">An agent asked to delete this. Nothing is deleted unless you press Delete.</p> : null}
      {request.usedBy.length ? <p className="mt-2 rounded-lg bg-amber-400/15 p-2 text-[11px] text-amber-700 dark:text-amber-300">In use as <b>{request.usedBy.join(', ')}</b> in this project. After deleting, the project uses the {FALLBACK_BODY_NAME}.</p> : null}
      {request.motionIds.length ? <label className="mt-2 flex items-center gap-2 text-[11px]"><input type="checkbox" checked={alsoMotions} onChange={event => setAlsoMotions(event.target.checked)} />Also delete its motions ({request.motionIds.length})</label> : null}
      <div className="mt-3 flex justify-end gap-2">
        <button type="button" autoFocus onClick={() => answer({ deleted: false, alsoMotions: false })} className="rounded-lg border border-ink/15 px-3 py-1.5 text-xs font-bold hover:bg-ink/5">Cancel</button>
        <button type="button" onClick={() => answer({ deleted: true, alsoMotions })} className="rounded-lg bg-red-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-red-700">Delete</button>
      </div>
    </section>
  </div>;
}
