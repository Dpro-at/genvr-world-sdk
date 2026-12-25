'use client';

import { useEffect, useState, type ReactNode } from 'react';
import { DEFAULT_CHARACTER_RECIPE, readCharacterRecipe } from '@genvr/contracts';
import type { CastMember } from '@genvr/film';
import type { StudioFilming } from '../../../lib/use-studio-filming';
import { filmCast, useFilmCast, useFilmPeople, useGroupSelection, type LibraryPerson } from '../../../lib/video-studio/film-cast';
import { CastVoices } from '../film/cast-panel';
import { useCastSelection } from '../film/cast-selection';
import { GroupCard } from '../film/group-card';
import { PeopleList, chooseLook } from '../film/people-list';
import { Portrait } from '../film/portrait';
import { LoaderCircle, Repeat, BookOpen, Bookmark, Check, ChevronRight, Globe2, Info, Mic, Palette, PersonStanding, Play, Plus, Radio, Ruler, Save, Search, Smile, User, type LucideIcon } from 'lucide-react';
import { EXPRESSIONS } from '@genvr/assistant';
import { useStudioHost, type StudioVoice, type StudioVoicePicker } from '../../../lib/studio-host';
import { VOICE_TABS, baseLanguage, languageName, voiceLanguages, voiceTabs, type VoiceTab } from '../../../lib/voice-picker';

// A16d: the same three tabs and words as Girru › Settings › Voice.
const TAB_WORDS: Record<VoiceTab, { label: string; hint: string; icon: LucideIcon }> = {
  mine: { label: 'Mine', hint: 'My voices: made or copied by you', icon: User },
  ready: { label: 'Ready', hint: 'Ready voices of the voice engines', icon: BookOpen },
  examples: { label: 'Examples', hint: 'Language examples', icon: Globe2 },
};
const VOICE_TAB_KEY = 'genvr.voicePicker.tab';
import type { CharacterEditor } from './use-character-editor';
import { BodySection, ColorSection, FaceSection, RecipeSection, ShapeSection } from './character-controls';

type Tab = 'look' | 'shape' | 'face' | 'colours' | 'voice' | 'saved';
const TABS: ReadonlyArray<{ id: Tab; label: string; icon: LucideIcon }> = [
  { id: 'look', label: 'Look', icon: PersonStanding }, { id: 'shape', label: 'Shape', icon: Ruler }, { id: 'face', label: 'Face', icon: Smile },
  { id: 'colours', label: 'Colours', icon: Palette }, { id: 'voice', label: 'Voice', icon: Mic }, { id: 'saved', label: 'Saved', icon: Bookmark },
];
const button = 'inline-flex items-center justify-center gap-1.5 rounded-md border border-ink/10 bg-paper px-2.5 py-1.5 text-xs font-semibold hover:bg-ink/10 disabled:opacity-35';
const Help = ({ text }: { text: string }) => <span title={text} aria-label={text} className="inline-flex text-ink/45"><Info className="size-3.5" /></span>;
/** The tab other parts of the studio ask for (a right-click on the avatar, the header). */
let wanted: Tab | null = null; const listeners = new Set<(t: Tab) => void>();
export const openAvatarTab = (tab: Tab) => { wanted = tab; listeners.forEach((l) => l(tab)); };

/** Board A16: the Voice tab inside a host with its own voice settings (Girru). Making, copying and engines stay there. */
function VoicePickerTab({ picker, avatarLive }: { picker: StudioVoicePicker; avatarLive?: () => void }) {
  const target = 'self';
  const [voices, setVoices] = useState<StudioVoice[]>([]), [current, setCurrent] = useState(''), [loaded, setLoaded] = useState(false);
  const [lang, setLang] = useState('all'), [query, setQuery] = useState(''), [busy, setBusy] = useState(false);
  const [tab, setTabState] = useState<VoiceTab>(() => { try { const t = localStorage.getItem(VOICE_TAB_KEY); return (VOICE_TABS as readonly string[]).includes(t ?? '') ? t as VoiceTab : 'mine'; } catch { return 'mine'; } });
  const setTab = (t: VoiceTab) => { setTabState(t); try { localStorage.setItem(VOICE_TAB_KEY, t); } catch { /* storage off */ } };
  const [notice, setNotice] = useState<{ text: string; undo?: string } | null>(null), [error, setError] = useState('');
  const [line, setLine] = useState('Welcome to our new island.'), [lineLang, setLineLang] = useState('');
  const refresh = async () => { const r = await picker.list(target); setVoices(r.voices); setCurrent(r.current); setLoaded(true); };
  useEffect(() => { void refresh().catch((e: unknown) => { setError(e instanceof Error ? e.message : 'Voices could not load.'); setLoaded(true); }); }, [picker]);
  const run = async (work: () => Promise<void>) => { setBusy(true); setError(''); try { await work(); } catch (e) { setError(e instanceof Error ? e.message : 'Voice operation failed.'); } finally { setBusy(false); } };
  const use = (v: StudioVoice, undoTo = current) => void run(async () => {
    await picker.use(target, v.id); setCurrent(v.id); if (v.language) setLineLang(baseLanguage(v.language));
    setNotice(undoTo && undoTo !== v.id ? { text: `${v.name} is this avatar's voice.`, undo: undoTo } : { text: `${v.name} is this avatar's voice.` });
  });
  const undo = (id: string) => { const was = voices.find((v) => v.id === id); if (was) void run(async () => { await picker.use(target, was.id); setCurrent(was.id); setNotice({ text: `Back to ${was.name}.` }); }); };
  const lists = voiceTabs(voices, lang, query), shown = lists[tab], otherTab = VOICE_TABS.find((t) => t !== tab && lists[t].length), languages = voiceLanguages(voices), chosen = voices.find((v) => v.id === current);
  const speakLang = lineLang || baseLanguage(chosen?.language) || 'en';
  const row = (v: StudioVoice) => <div key={v.id} className={`flex items-center gap-2 rounded-md px-1.5 py-1 ${current === v.id ? 'bg-ink/10' : 'hover:bg-ink/5'}`}>
    <button type="button" role="radio" aria-checked={current === v.id} disabled={busy} onClick={() => current !== v.id && use(v)} className="flex min-w-0 flex-1 items-center gap-2 text-left" title="Use this voice for the avatar">
      <span className="inline-flex size-6 shrink-0 items-center justify-center rounded-md bg-ink/10"><Mic className="size-3" /></span>
      <span className="min-w-0 flex-1"><b className="block truncate">{v.name}</b><span className="text-[10.5px] text-ink/55">{v.language ? languageName(baseLanguage(v.language)) : 'Language unspecified'}{v.voiceType ? ` · ${v.voiceType}` : ''}</span></span>
    </button>
    <button type="button" aria-label={`Play ${v.name}`} title="Play a sample" disabled={busy} onClick={() => void run(() => picker.preview(target, v.id))} className="inline-flex size-7 items-center justify-center rounded-md hover:bg-ink/10 disabled:opacity-35"><Play className="size-3.5" /></button>
    {current === v.id ? <Check className="size-3.5 text-emerald-500" aria-label="In use" /> : null}
  </div>;
  return <div className="space-y-2 text-xs">
    <p className="text-[10px] font-semibold uppercase tracking-wide text-ink/50">Voice of this avatar</p>
    <div className="space-y-1.5">
      <label className="flex min-w-0 items-center gap-1.5 rounded-md border border-ink/10 bg-paper px-2"><Search className="size-3.5 text-ink/45" /><input type="search" aria-label="Search voices" placeholder="Search voices" value={query} onChange={(e) => setQuery(e.target.value)} className="min-w-0 flex-1 bg-transparent py-1.5 outline-none" /></label>
      <label className={`flex items-center gap-1.5 rounded-md border border-ink/10 px-2 ${lang !== 'all' ? 'bg-ink/10' : 'bg-paper'}`} title="Show only voices in one language"><Globe2 className="size-3.5 text-ink/55" />
        <select aria-label="Show only voices in one language" value={lang} onChange={(e) => setLang(e.target.value)} className="min-w-0 flex-1 bg-transparent py-1.5 font-semibold outline-none">
          <option value="all">All languages · {voices.length}</option>{languages.map(([code, n]) => <option key={code} value={code}>{languageName(code)} · {n}</option>)}</select></label>
    </div>
    {voices.length ? <div role="tablist" aria-label="Kinds of voices" className="flex gap-0.5 rounded-lg border border-ink/10 bg-ink/5 p-0.5">{VOICE_TABS.map((t) => { const w = TAB_WORDS[t], Icon = w.icon; return <button key={t} type="button" role="tab" aria-selected={tab === t} title={`${w.hint} · ${lists[t].length}`} onClick={() => setTab(t)} className={`flex flex-1 items-center justify-center gap-1 rounded-md py-1 ${tab === t ? 'bg-paper font-semibold text-ink shadow-sm' : 'text-ink/60 hover:text-ink'}`}><Icon className="size-3.5" />{w.label}</button>; })}</div> : null}
    <div role="radiogroup" aria-label="Voices" className="space-y-0.5">
      {shown.map(row)}
      {loaded && !voices.length ? <p className="text-ink/60">No voices yet. Make one in Settings.</p> : null}
      {loaded && voices.length > 0 && !shown.length && otherTab ? <p className="text-ink/60">Nothing here in {TAB_WORDS[tab].label}. <button type="button" className="font-semibold underline" onClick={() => setTab(otherTab)}>{lists[otherTab].length} in {TAB_WORDS[otherTab].label} →</button></p> : null}
      {loaded && voices.length > 0 && !shown.length && !otherTab ? <p className="text-ink/60">{lang !== 'all' && !query.trim() ? `No voice in ${languageName(lang)} yet. ` : 'No voice matches. '}<button type="button" className="font-semibold underline" onClick={() => { setLang('all'); setQuery(''); }}>Show all voices</button></p> : null}
    </div>
    {notice ? <p role="status" className="flex items-center gap-2 rounded-md bg-ink/5 px-2 py-1.5"><span className="flex-1">{notice.text}</span>{notice.undo ? <button type="button" className="font-semibold underline" onClick={() => { const id = notice.undo!; setNotice(null); undo(id); }}>Undo</button> : null}</p> : null}
    {error ? <p role="alert" className="text-red-600">{error}</p> : null}
    <button type="button" className={button + ' w-full'} onClick={() => picker.openSettings()} title="Opens Settings › Voice: make or copy a voice, engines, files"><Plus className="size-3.5" />Make or copy a voice in Settings</button>
    <div className="space-y-1.5 border-t border-ink/10 pt-2">
      <p className="text-[10px] font-semibold uppercase tracking-wide text-ink/50">Try it</p>
      <textarea aria-label="Line to say" dir="auto" rows={2} maxLength={600} value={line} onChange={(e) => setLine(e.target.value)} className="w-full resize-none rounded-md border border-ink/10 bg-paper px-2 py-1.5 outline-none focus:ring-1 focus:ring-ink/30" />
      <div className="flex gap-1.5">
        <button type="button" className={button + ' flex-1 bg-ink text-paper hover:bg-ink/90'} disabled={busy || !chosen || !line.trim()} onClick={() => chosen && void run(() => picker.speak(target, chosen, line, speakLang))}><Play className="size-3.5" />Speak</button>
        <select aria-label="Speech language" value={speakLang} onChange={(e) => setLineLang(e.target.value)} className="rounded-md border border-ink/10 bg-paper px-1.5 font-semibold outline-none">
          {[...new Set([speakLang, ...languages.map(([c]) => c)])].map((c) => <option key={c} value={c}>{c.toUpperCase()}</option>)}</select>
      </div>
      {!chosen && loaded ? <p className="text-ink/50">Choose a voice first.</p> : null}
    </div>
    <div className="flex items-center gap-2 border-t border-ink/10 pt-2"><span className="flex-1"><b className="block">Avatar Live</b><span className="text-ink/55">Talk to your avatar; the same settings as in Girru chat.</span></span>
      <button type="button" className={button} disabled={!avatarLive} onClick={() => avatarLive?.()}><Radio className="size-3.5" />Open</button></div>
  </div>;
}

/** A closed row that shows its value and opens its tab (design rule 10, board A1). */
function Summary({ icon: Icon, title, value, open }: { icon: LucideIcon; title: string; value: string; open: () => void }) {
  return <button type="button" onClick={open} className="flex w-full items-center gap-2 border-b border-ink/10 py-2 text-left text-xs hover:bg-ink/5">
    <ChevronRight className="size-3.5 text-ink/45" /><Icon className="size-3.5" /><b>{title}</b><span className="ml-auto truncate text-ink/55">{value}</span></button>;
}

/** A main character's look: its picture, the set it comes from, and the window with all characters. */
function LookCard({ filming, member, people }: { filming: StudioFilming; member: CastMember; people: LibraryPerson[] }) {
  const [busy, setBusy] = useState(false), body = member.look?.body, person = body ? people.find((p) => p.body === body) : undefined, picker = filmCast.get()?.choose;
  const change = async () => { setBusy(true); try { await chooseLook(filming, member); } finally { setBusy(false); } };
  return <div className="space-y-2 text-xs"><div className="flex items-center gap-2 rounded-lg border border-ink/10 p-2" aria-label="Look of this character">
    <Portrait people={people} body={body} size={48} /><div className="min-w-0 flex-1"><b className="block truncate">{person?.name ?? (body ? body.startsWith('user.') ? member.name : body[0]!.toUpperCase() + body.slice(1) : member.name)}</b><span className="block truncate text-ink/55">{person?.set?.name ?? (body ? 'In this film' : 'No look yet')}</span></div>
    {picker ? <button type="button" disabled={busy || filming.busy} onClick={() => void change()} title="Choose from your characters" className="inline-flex shrink-0 items-center gap-1.5 rounded-md bg-ink px-2.5 py-2 font-bold text-paper disabled:opacity-40">{busy ? <LoaderCircle className="size-3.5 animate-spin" /> : body ? <Repeat className="size-3.5" /> : <Plus className="size-3.5" />}{body ? 'Change…' : 'Choose…'}</button> : null}</div>
    {picker ? null : <div className="grid grid-cols-4 gap-1">{people.map((p) => <button key={p.id} type="button" title={p.name} aria-pressed={p.body === body} className="flex flex-col items-center rounded-lg p-1 hover:bg-ink/5 aria-pressed:bg-ink/15"
      onClick={() => { const look = readCharacterRecipe({ ...(member.look ?? DEFAULT_CHARACTER_RECIPE), name: member.name, body: p.body }), result = filming.studio.run('cast.set', { cast: member.id, look, actor: member.id }); if (!result.ok) filming.studio.setMessage(result.reason); }}><Portrait people={people} body={p.body} size={44} /><span className="w-full truncate text-center text-[10px]">{p.name}</span></button>)}</div>}
  </div>;
}

/**
 * The left dock of the Avatar tab (design A1–A9): Look · Shape · Face · Colours · Voice · Saved. Every control of the
 * old single column is kept, each in its tab; agents change the same character with the avatar_studio MCP tool.
 */
export function CharacterTabs({ editor, filming }: { editor: CharacterEditor; /** With a film open: everybody of it above the tools (board G25). */ filming?: StudioFilming }) {
  const host = useStudioHost(), film = useFilmCast(), people = useFilmPeople() ?? [], chosen = useCastSelection(), chosenGroup = useGroupSelection();
  const project = film && filming ? filming.studio.project : null, member = project?.cast?.find((c) => c.id === chosen && c.actor === c.id), group = member ? undefined : project?.groups?.find((g) => g.id === chosenGroup);
  const shownBody = member?.look?.body ?? group?.looks[0], shownLook = JSON.stringify(member?.look ?? null);
  // The tools below change the chosen character; its look is kept in the film. A group shows one of its people.
  useEffect(() => {
    if (!film || !filming || !shownBody) { editor.openFor(null); return; }
    let on = true; const id = member?.id ?? group!.id;
    void film.load(shownBody).then(() => { if (on) editor.openFor({ id, recipe: readCharacterRecipe(member?.look ?? { ...DEFAULT_CHARACTER_RECIPE, name: group!.name, body: shownBody }),
      save: (look) => { if (!member) return; const result = filming.studio.run('cast.set', { cast: id, look }); if (!result.ok) filming.studio.setMessage(result.reason); } }); },
      (e: unknown) => { if (on) filming.studio.setMessage(e instanceof Error ? e.message : 'This character could not be opened.'); });
    return () => { on = false; };
  }, [film, member?.id, group?.id, shownBody, shownLook]);
  useEffect(() => () => editor.openFor(null), []);
  const [tab, setTab] = useState<Tab>(wanted ?? 'look');
  useEffect(() => { const l = (t: Tab) => setTab(t); listeners.add(l); return () => { listeners.delete(l); }; }, []);
  const { recipe } = editor, shape = recipe.shape;
  const face = editor.info?.expressionSupported ? `${editor.info.expression}` : 'no face on this body';
  const body = <div className="space-y-3">
    {member && filming ? <LookCard filming={filming} member={member} people={people} /> : host.userAvatarControls ? <div>{host.userAvatarControls('characters', '', (b) => editor.change((r) => ({ ...r, body: b })))}</div> : null}
    {host.hostPicker || member ? null : <BodySection editor={editor} />}
    <div>
      <Summary icon={Ruler} title="Shape" value={`${Math.round(shape.height * 100)}% · ${editor.info?.height ? `${editor.info.height.toFixed(2)} m` : ''} · muscle ${shape.muscle >= 0 ? '+' : ''}${shape.muscle.toFixed(1)}`} open={() => setTab('shape')} />
      <Summary icon={Smile} title="Face" value={face} open={() => setTab('face')} />
      <Summary icon={Palette} title="Colours" value={recipe.colors.top} open={() => setTab('colours')} />
      <Summary icon={Mic} title="Voice" value={host.voicePicker ? 'choose' : 'choose or clone'} open={() => setTab('voice')} />
    </div>
    <p className="text-[11px] text-ink/55">Right-click the avatar for colours, shape and the face close-up.</p>
  </div>;
  const faceTab = <div className="space-y-3">
    <div className="flex items-center gap-2"><span className="flex-1 text-[10px] font-semibold uppercase tracking-wide text-ink/50">Expression · try it on the face</span>
      <button type="button" className="inline-flex size-7 items-center justify-center rounded-md hover:bg-ink/10" aria-label="Face close-up" title="Face close-up" onClick={() => editor.stage.current?.focusFace()}><Smile className="size-4" /></button></div>
    {editor.info?.expressionSupported === false ? <p className="text-xs text-ink/60">This body has no face controls. Bodies marked “face” (for example Starter) have them.</p>
      : <div role="radiogroup" aria-label="Expression" className="grid grid-cols-3 gap-1">{EXPRESSIONS.map((e) => <button key={e} type="button" role="radio" aria-checked={editor.info?.expression === e}
        onClick={() => { if (host.presentAvatar && !member) host.presentAvatar({ kind: 'expression', target: 'self', expression: e, duration: 60000 }); else editor.stage.current?.presentExpression(e); }}
        className="rounded-lg border border-ink/10 py-2 text-xs font-semibold capitalize hover:bg-ink/5 aria-checked:border-ink aria-checked:bg-ink aria-checked:text-paper">{e}</button>)}</div>}
    <div className="border-t border-ink/10 pt-2"><FaceSection editor={editor} /></div>
  </div>;
  const voiceTab = member && filming ? <CastVoices filming={filming} member={member} /> : host.voicePicker ? <VoicePickerTab picker={host.voicePicker} avatarLive={host.avatarLive} /> : <div className="space-y-3 text-xs">
    <p className="text-[10px] font-semibold uppercase tracking-wide text-ink/50">Voice of this avatar</p>
    <p className="text-ink/60">The voice window has the voice library, Clone my voice, models and a bar to try a line in any language.</p>
    <div className="grid grid-cols-2 gap-1.5">
      <button type="button" className={button} disabled={!host.openVoice} onClick={() => host.openVoice?.()}><Mic className="size-3.5" />Choose voice…</button>
      <button type="button" className={button} disabled={!host.openVoice} onClick={() => host.openVoice?.()}><Mic className="size-3.5" />Clone a voice</button>
    </div>
    <div className="flex items-center gap-2 border-t border-ink/10 pt-3"><span className="flex-1"><b className="block">Avatar Live</b><span className="text-ink/55">Talk to your avatar; the same settings as in Dpro chat.</span></span>
      <button type="button" className={button} disabled={!host.avatarLive} onClick={() => host.avatarLive?.()}><Radio className="size-3.5" />Open</button></div>
    {!host.openVoice ? <p className="text-ink/50">Voices need the local voice service (a live Studio).</p> : null}
  </div>;
  const content: Record<Tab, ReactNode> = {
    look: body, shape: <ShapeSection editor={editor} />, face: faceTab, colours: <ColorSection editor={editor} />, voice: voiceTab,
    saved: <div className="space-y-2"><div className="flex items-center gap-1.5"><span className="flex-1 text-[10px] font-semibold uppercase tracking-wide text-ink/50">Name, save, export, import · my characters</span><Help text="Private on this device. Agents save with avatar_studio save." /></div><RecipeSection editor={editor} /></div>,
  };
  const isSaved = editor.saved.some((s) => JSON.stringify(s.recipe) === JSON.stringify(recipe));
  const list = film && filming ? <div className="max-h-[48%] shrink-0 overflow-y-auto [scrollbar-width:none]"><PeopleList filming={filming} me={{ name: 'My avatar', body: editor.myBody }} /></div> : null;
  if (group && filming) return <div className="flex min-h-0 flex-1 flex-col">{list}<GroupCard filming={filming} group={group} people={people} className="min-h-0 flex-1 overflow-y-auto px-3 py-3 [scrollbar-width:none]" /></div>;
  if (member && !member.look && filming) return <div className="flex min-h-0 flex-1 flex-col">{list}<div className="px-3 py-3"><LookCard filming={filming} member={member} people={people} /></div></div>;
  return <div className="flex min-h-0 flex-1 flex-col">{list}
    <div className="flex items-center gap-1.5 border-b border-ink/10 px-2 py-1.5">
      {member && filming ? <input key={member.id + member.name} aria-label="Character name" defaultValue={member.name} maxLength={60} title="Click to rename" onKeyDown={(e) => { e.stopPropagation(); if (e.key === 'Enter') e.currentTarget.blur(); }}
        onBlur={(e) => { const name = e.target.value.trim(); if (!name || name === member.name) return; const result = filming.studio.run('cast.set', { cast: member.id, name }); if (!result.ok) { filming.studio.setMessage(result.reason); e.target.value = member.name; } }}
        className="min-w-0 flex-1 rounded-md bg-transparent px-1.5 py-1 text-sm font-bold text-ink outline-none hover:bg-ink/5 focus:bg-paper focus:ring-1 focus:ring-ink/30" /> : <input aria-label="Character name" value={recipe.name} maxLength={60} onChange={(e) => { const name = e.target.value; editor.change((r) => ({ ...r, name: name.trim() ? name : r.name })); }}
        className="min-w-0 flex-1 rounded-md bg-transparent px-1.5 py-1 text-sm font-bold text-ink outline-none hover:bg-ink/5 focus:bg-paper focus:ring-1 focus:ring-ink/30" />}
      <button type="button" onClick={() => { editor.save(); }} title="Save in this browser" className="inline-flex items-center gap-1 rounded-md bg-ink px-2.5 py-1.5 text-xs font-bold text-paper">
        {isSaved ? <Check className="size-3.5" /> : <Save className="size-3.5" />}{isSaved ? 'Saved' : 'Save'}</button>
      <button type="button" aria-label="More: export, import, my characters" title="Export, import, my characters" onClick={() => setTab('saved')} className="inline-flex size-7 items-center justify-center rounded-md hover:bg-ink/10"><Bookmark className="size-4" /></button>
    </div>
    <div role="tablist" aria-label="Avatar tools" className="flex gap-0.5 border-b border-ink/10 bg-surface p-1">
      {TABS.map(({ id, label, icon: Icon }) => <button key={id} type="button" role="tab" aria-selected={tab === id} aria-label={label} title={label} onClick={() => setTab(id)}
        className={`flex h-8 items-center justify-center gap-1.5 rounded-md px-2 text-xs font-bold ${tab === id ? 'flex-1 bg-ink text-paper' : 'min-w-8 text-ink/60 hover:bg-ink/5 hover:text-ink'}`}><Icon className="size-4" />{tab === id ? label : null}</button>)}
    </div>
    <div role="tabpanel" aria-label={TABS.find((t) => t.id === tab)!.label} className="min-h-0 flex-1 overflow-x-hidden overflow-y-auto px-3 py-3 [scrollbar-width:none]">{content[tab]}</div>
  </div>;
}

