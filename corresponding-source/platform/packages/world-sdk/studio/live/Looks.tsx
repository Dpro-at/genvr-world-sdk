import { useEffect, useRef, useState } from 'react';
import { LayoutGrid, Check, Palette, Bookmark, Image as ImageIcon, Globe, Gamepad2, Search, MessageCircle, Grid3x3, Sparkles, Mountain, Box } from 'lucide-react';
import { Pick, type Pickable } from './Pick';
import { art, asData, type Card, type Format } from './Stage';

const worlds: Pickable[] = [
  { value: 'voxel', name: 'Voxel', icon: <Grid3x3 /> },
  { value: 'anime', name: 'Anime', icon: <Sparkles /> },
  { value: 'realistic', name: 'Realistic', icon: <Mountain /> },
  { value: 'blocky', name: 'Blocky', icon: <Box /> },
];

const arabic: Record<string, string> = {
  'Change look': 'تغيير الستايل',
  'Make a look for a game': 'تصميم ستايل للعبة',
  'Your texts, names, platforms and pictures stay. Undo brings the old look back.':
    'تبقى النصوص والأسماء والمنصات والصور. تقدر ترجع الستايل السابق بزر التراجع.',
  'Girru keeps it under My looks. Use it for every stream of this game.':
    'ينحفظ ضمن ستايلاتي حتى تستخدمه بكل بث للعبة.',
  'Look name': 'اسم الستايل',
  Game: 'اللعبة',
  Gaming: 'ألعاب',
  'My looks': 'ستايلاتي',
  'All 65': 'الكل ٦٥',
  'Search looks': 'ابحث عن ستايل',
  'Start from': 'ابدأ من',
  'No saved looks yet.': 'ما عندك ستايلات محفوظة بعد.',
  Background: 'الخلفية',
  'From the look': 'من الستايل',
  'My picture': 'صورتي',
  'GenVR world': 'عالم GenVR',
  Colours: 'الألوان',
  'Own colour': 'لون خاص',
  'Save as my look': 'احفظ ضمن ستايلاتي',
  'Ask Girru to make it': 'اطلب من Girru تصميمه',
  Cancel: 'إلغاء',
  'Use this look': 'استخدم هذا الستايل',
  'Make look': 'إنشاء الستايل',
};
export type Template = { id: string; kit: string; name: string };
export type Choice = { kit: string; name: string; template?: string; ink: string; world: string; picture: string };
type Props = Format & {
  ui: Format['lang'];
  catalog: Card[];
  looks: Template[];
  current?: string;
  close: () => void;
  submit: (v: Choice, action: 'make' | 'ask' | 'save' | 'change') => Promise<void>;
};
export function Looks({ ui, current, catalog, looks, mode, lang, close, submit }: Props) {
  const t = (key: string) => (ui === 'ar' ? arabic[key] || key : key);
  const ref = useRef<HTMLDialogElement>(null),
    file = useRef<HTMLInputElement>(null);
  useEffect(() => {
    ref.current?.showModal();
  }, []);
  const [tab, setTab] = useState('Gaming'),
    [query, search] = useState(''),
    [name, title] = useState(''),
    [key, choose] = useState(current || 'voxel');
  const [world, setWorld] = useState(''),
    [picture, setPicture] = useState(''),
    [ink, color] = useState('#b1eb62');
  const [busy, wait] = useState(false),
    [error, note] = useState(''),
    [saving, save] = useState(false);
  const own = looks.find((t) => t.id === key);
  const cards = current
    ? tab === 'My looks'
      ? looks
      : catalog
          .filter((c) => tab === 'All 65' || c.group === tab)
          .map((c) => ({ id: c.id, kit: c.id, name: c.names[lang] }))
    : ['voxel', 'pixel', 'fantasy', 'esports'].map((id) => ({
        id,
        kit: id,
        name: catalog.find((c) => c.id === id)?.names[lang] || id,
      }));
  async function go(action: Parameters<Props['submit']>[1]) {
    if (busy) return;
    wait(true);
    note('');
    try {
      await submit(
        { kit: own?.kit || key, name: name.trim(), ...(own ? { template: own.id } : {}), ink, world, picture },
        action,
      );
      close();
    } catch {
      note('Could not finish. Your work is still here. Try again.');
      wait(false);
    }
  }
  async function upload(f?: File) {
    if (!f) return;
    try {
      if (f.size > 5000000 || !/^image\/(webp|jpeg|png)$/.test(f.type)) throw Error();
      const data = await asData(f),
        image = new Image();
      image.src = data;
      await image.decode();
      setPicture(data);
      setWorld('');
      note('');
    } catch {
      note('Choose a JPG, WebP or PNG up to 5 MB.');
    }
  }
  return (
    <dialog
      dir={ui === 'ar' ? 'rtl' : 'ltr'}
      className="ld-looks"
      ref={ref}
      onCancel={close}
      aria-label={current ? t('Change look') : t('Make a look for a game')}
    >
      <h2>
        {current ? <Palette /> : <Gamepad2 />}
        {current ? t('Change look') : t('Make a look for a game')}
      </h2>
      <p>
        {current
          ? t('Your texts, names, platforms and pictures stay. Undo brings the old look back.')
          : t('Girru keeps it under My looks. Use it for every stream of this game.')}
      </p>
      {(!current || saving) && (
        <label>
          {saving ? t('Look name') : t('Game')}
          <input autoFocus maxLength={80} value={name} onChange={(e) => title(e.target.value)} />
        </label>
      )}
      {current ? (
        <div className="ld-actions">
          {['Gaming', 'My looks', 'All 65'].map((tabName) => (
            <button key={tabName} aria-pressed={tab === tabName} onClick={() => setTab(tabName)}>
              {tabName==='Gaming'?<Gamepad2/>:tabName==='My looks'?<Bookmark/>:<LayoutGrid/>}{t(tabName)}
            </button>
          ))}
          <label>
            <Search />
            <input placeholder={t('Search looks')} value={query} onChange={(e) => search(e.target.value)} />
          </label>
        </div>
      ) : (
        <h4>{t('Start from')}</h4>
      )}
      <div className="ld-choices">
        {cards
          .filter((c) => c.name.toLowerCase().includes(query.trim().toLowerCase()))
          .map((c) => (
            <button key={c.id} aria-pressed={c.id === key} onClick={() => choose(c.id)}>
              <img alt="" src={art(c.kit, mode)} />
              {c.name}
            </button>
          ))}
      </div>
      {current && tab === 'My looks' && !looks.length && <p>{t('No saved looks yet.')}</p>}
      {!current && (
        <>
          <h4>{t('Background')}</h4>
          <div className="ld-actions">
            <button
              aria-pressed={!picture && !world}
              onClick={() => {
                setPicture('');
                setWorld('');
              }}
            >
              <Check />
              {t('From the look')}
            </button>
            <button aria-pressed={!!picture} onClick={() => file.current?.click()}>
              <ImageIcon />
              {t('My picture')}
            </button>
            <input
              hidden
              type="file"
              accept="image/png,image/webp,image/jpeg"
              ref={file}
              onChange={(e) => void upload(e.target.files?.[0])}
            />
            <button
              aria-pressed={!!world}
              onClick={() => {
                setPicture('');
                setWorld('voxel');
              }}
            >
              <Globe />
              {t('GenVR world')}
            </button>
            {world && (
              <Pick label="World" value={world} options={worlds} onPick={setWorld} />
            )}
          </div>
          <h4>{t('Colours')}</h4>
          <div className="ld-actions">
            {['#b1eb62', '#ffb541', '#53caff', '#ff6761', '#bf8eff'].map((c) => (
              <button
                className="ld-color"
                aria-label={c}
                key={c}
                style={{ background: c }}
                aria-pressed={ink === c}
                onClick={() => color(c)}
              />
            ))}
            <label>
              {t('Own colour')}
              <input type="color" value={ink} onChange={(e) => color(e.target.value)} />
            </label>
          </div>
        </>
      )}
      {error && <p role="alert">{error}</p>}
      <div className="ld-actions ld-bottom">
        {current ? (
          <button disabled={busy || (saving && !name.trim())} onClick={() => (saving ? void go('save') : save(true))}>
            <Bookmark />
            {t('Save as my look')}
          </button>
        ) : (
          <button disabled={busy || !name.trim()} onClick={() => void go('ask')}>
            <MessageCircle />
            {t('Ask Girru to make it')}
          </button>
        )}
        <button disabled={busy} onClick={close}>
          {t('Cancel')}
        </button>
        <button
          className="primary"
          disabled={busy || (!current && !name.trim())}
          onClick={() => void go(current ? 'change' : 'make')}
        >
          <Check />
          {current ? t('Use this look') : t('Make look')}
        </button>
      </div>
    </dialog>
  );
}
