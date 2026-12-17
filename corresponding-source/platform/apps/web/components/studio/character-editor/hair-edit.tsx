'use client';

import { useEffect, useState } from 'react';
import { Brush, Search } from 'lucide-react';
import {
  BEARD_CARD_STYLES,
  BEARD_STYLE_LABEL,
  BROW_CARD_STYLES,
  BROW_STYLE_LABEL,
  HAIR_CARD_STYLES,
  HAIR_COLOURS,
  HAIR_STYLE_LABEL,
  HAIR_STYLE_SHAPES,
  hairTipColor,
  type CharacterRecipe,
  type HairCardStyle,
  type HairDo,
} from '@genvr/contracts';
import type { CharacterEditor } from './use-character-editor';
import { NumberControl } from './body-measure';
import { HairChoices } from './character-controls';
import { AnyColour, Chip, Heading, Swatch } from './skin-edit';

/**
 * Board A22: the Hair tab. A mesh body with a head wears hair, brows and a beard grown by us (cards), with length,
 * volume, curl, colour and lighter tips; our generated body keeps its fitted hair, brows and beards; a block body
 * takes the hair colour.
 */

export const withHairDo = (recipe: CharacterRecipe, change: Partial<HairDo>): CharacterRecipe => ({ ...recipe, hairdo: { ...recipe.hairdo, ...change } });
export const withHairColour = (recipe: CharacterRecipe, color: string): CharacterRecipe => ({ ...recipe, colors: { ...recipe.colors, hair: color.toLowerCase() } });

type Kind = 'cards' | 'generated' | 'colour' | 'none';
type HairKind = { kind: Kind; grown: boolean | null; ownHair: boolean; fromOwn?: boolean };

/**
 * Board A52: a body that came with its hair in one solid piece is offered "Make it ours": the same shape grown as our
 * hair (it moves, takes colour, length and curl, exports light). Undo brings the solid piece back.
 */
function MakeItOurs({ editor, kind }: { editor: CharacterEditor; kind: HairKind }) {
  const [kept, setKept] = useState(false);
  const style = editor.recipe.hairdo.style;
  if (style === 'from_own' && kind.fromOwn === false)
    return (
      <div role="status" className="flex flex-col gap-1.5 rounded-lg border border-ink/10 bg-ink/5 p-2.5 text-[11.5px]">
        <b>No hair found on this head.</b>
        <span className="text-ink/60">Its own hair stays. Pick a style to grow new hair.</span>
      </div>
    );
  if (style === 'from_own')
    return (
      <div role="status" className="flex items-center gap-2 rounded-md border border-ink/10 px-2 py-1 text-[11px]">
        <span className="flex-1">Made from its own hair</span>
        <button type="button" title="Bring its own hair back (⌘Z)" onClick={() => editor.undo()} className="font-semibold text-sky-500 hover:underline">
          Undo
        </button>
      </div>
    );
  if (style !== 'own' || !kind.ownHair || kept) return null;
  return (
    <div className="flex flex-col gap-2 rounded-lg border border-ink/10 bg-ink/5 p-2.5">
      <div className="flex items-start gap-2 text-[11.5px] leading-snug">
        <Brush className="mt-0.5 size-4 shrink-0 text-ink/60" aria-hidden />
        <div>
          <b>This body came with its hair in one piece.</b>
          <div className="text-ink/60">Make it ours: same shape, but it moves, takes any colour, length and curl, and exports light.</div>
        </div>
      </div>
      <div className="flex gap-1.5">
        <button type="button" onClick={() => editor.change((r) => withHairDo(r, { style: 'from_own' }))}
          title="Grow our hair in the shape of its own hair (Undo brings it back)"
          className="flex flex-1 items-center justify-center gap-1.5 rounded-md bg-ink py-1.5 text-xs font-semibold text-paper hover:bg-ink/85">
          <Brush className="size-3.5" aria-hidden />
          Make it ours
        </button>
        <button type="button" onClick={() => setKept(true)} title="Keep its own hair as it is"
          className="rounded-md border border-ink/15 px-2.5 py-1.5 text-xs font-semibold text-ink/75 hover:bg-ink/5">
          Keep as it is
        </button>
      </div>
    </div>
  );
}

/** A small picture of a style: a head and the hair's outline, drawn from the style's own numbers. */
function StylePicture({ style, color }: { style: HairCardStyle | 'own' | 'none'; color: string }) {
  const head = <circle cx="20" cy="21" r="9" fill="currentColor" opacity="0.35" />;
  if (style === 'own' || style === 'none')
    return (
      <svg viewBox="0 0 40 40" className="size-9" aria-hidden>
        {head}
        {style === 'own' ? <path d="M11 20a9 9 0 0 1 18 0" fill="none" stroke={color} strokeWidth="3" strokeDasharray="2 2" /> : null}
      </svg>
    );
  const s = HAIR_STYLE_SHAPES[style];
  const lift = 1 + s.lift * 40;
  const bottom = Math.min(38, 21 + s.length * 16 * s.fall + 2);
  const sides = s.sides > 0.5;
  const parts: React.ReactNode[] = [];
  // The cap over the scalp, higher at the front for a quiff.
  parts.push(<path key="cap" d={`M${11 - lift / 2} 21 a${9 + lift / 2} ${9 + lift / 2 + s.rise * 3} 0 0 1 ${18 + lift} 0`} fill={color} />);
  if (s.rise) parts.push(<path key="rise" d="M16 12 q4 -7 9 -1 z" fill={color} />);
  if (sides && s.fall > 0.4)
    parts.push(
      <path key="drape" d={`M${10 - lift / 2} 20 L${9 - lift / 2} ${bottom} L13 ${bottom} L13 22 Z M${30 + lift / 2} 20 L${31 + lift / 2} ${bottom} L27 ${bottom} L27 22 Z`} fill={color} />,
    );
  if (s.curl > 0.3)
    for (let k = 0; k < 7; k++) {
      const a = Math.PI + (k / 6) * Math.PI;
      parts.push(<circle key={`c${k}`} cx={20 + Math.cos(a) * (10 + lift / 2)} cy={21 + Math.sin(a) * (10 + lift / 2)} r={2 + s.curl} fill={color} />);
    }
  if (s.cords)
    for (const x of [10, 13, 27, 30]) parts.push(<path key={`b${x}`} d={`M${x} 20 V${bottom}`} stroke={color} strokeWidth="2.4" strokeDasharray="2.5 0.8" />);
  return (
    <svg viewBox="0 0 40 40" className="size-9" aria-hidden>
      {head}
      <g stroke="currentColor" strokeOpacity="0.55" strokeWidth="0.7">{parts}</g>
    </svg>
  );
}

function Percent({ label, hint, value, min, max, reset, set }: { label: string; hint: string; value: number; min: number; max: number; reset: number; set: (v: number) => void }) {
  return (
    <NumberControl
      label={label}
      hint={hint}
      value={Math.round(value * 100)}
      unit="%"
      min={min * 100}
      max={max * 100}
      step={1}
      onChange={(v) => set(v / 100)}
      onType={(text) => {
        const v = parseFloat(text);
        if (!Number.isFinite(v)) return false;
        set(Math.min(max, Math.max(min, v / 100)));
        return v < min * 100 || v > max * 100 ? 'end' : true;
      }}
      onReset={() => set(reset)}
    />
  );
}

function HairColour({ editor, tips }: { editor: CharacterEditor; tips: boolean }) {
  const { recipe } = editor;
  const color = recipe.colors.hair.toLowerCase();
  return (
    <div className="flex flex-col gap-1.5">
      <Heading>Colour</Heading>
      <div className="flex flex-wrap items-center gap-2">
        {HAIR_COLOURS.map((entry) => (
          <Swatch key={entry.id} color={entry.color} label={entry.label} on={color === entry.color} onClick={() => editor.change((r) => withHairColour(r, entry.color))} />
        ))}
        <AnyColour value={color} label="Any hair colour" onChange={(c) => editor.change((r) => withHairColour(r, c))} />
      </div>
      {tips ? (
        <>
          <Percent label="Lighter tips" hint="Lighter towards the ends of the hair" value={recipe.hairdo.tips} min={0} max={1} reset={0} set={(tips) => editor.change((r) => withHairDo(r, { tips }))} />
          {recipe.hairdo.tips > 0 ? (
            <div className="flex items-center gap-2 text-[11px] text-ink/50">
              <span className="h-2 flex-1 rounded-full" style={{ background: `linear-gradient(90deg, ${color}, ${hairTipColor(color, recipe.hairdo.tips)})` }} />
              root to tip
            </div>
          ) : null}
        </>
      ) : null}
    </div>
  );
}

function HairStyles({ editor, kind }: { editor: CharacterEditor; kind: HairKind }) {
  const ownHair = kind.ownHair;
  const { recipe } = editor;
  const [query, setQuery] = useState('');
  const hairdo = recipe.hairdo;
  const set = (change: Partial<HairDo>) => editor.change((r) => withHairDo(r, change));
  const styles = (['own', 'none', ...HAIR_CARD_STYLES] as const).filter((style) => HAIR_STYLE_LABEL[style].toLowerCase().includes(query.trim().toLowerCase()));
  const grown = hairdo.style !== 'own' && hairdo.style !== 'none';
  return (
    <div className="flex flex-col gap-3">
      <label className="flex min-w-0 items-center gap-1.5 rounded-md border border-ink/10 bg-paper px-2">
        <Search className="size-3.5 text-ink/45" />
        <input type="search" aria-label="Search hairstyles" placeholder="Search hairstyles" value={query} onChange={(e) => setQuery(e.target.value)} className="min-w-0 flex-1 bg-transparent py-1.5 text-xs outline-none" />
      </label>
      <div role="radiogroup" aria-label="Hairstyle" className="grid grid-cols-4 gap-1">
        {styles.map((style) => (
          <button
            key={style}
            type="button"
            role="radio"
            aria-checked={hairdo.style === style || (style === 'own' && hairdo.style === 'from_own')}
            title={style === 'own' ? (ownHair ? 'The hair this body came with' : 'This body came without hair') : style === 'none' ? 'Take the hair away' : `${HAIR_STYLE_LABEL[style]} hair`}
            onClick={() => set({ style })}
            className={`flex flex-col items-center gap-0.5 rounded-lg py-1.5 text-[10.5px] font-semibold ${hairdo.style === style || (style === 'own' && hairdo.style === 'from_own') ? 'bg-ink/10 text-ink ring-1 ring-ink/40' : 'text-ink/65 hover:bg-ink/5 hover:text-ink'}`}
          >
            <StylePicture style={style} color={recipe.colors.hair} />
            {HAIR_STYLE_LABEL[style]}
          </button>
        ))}
      </div>
      <MakeItOurs editor={editor} kind={kind} />
      {grown ? (
        <div className="flex flex-col gap-1">
          <Percent label="Length" hint="Shorter or longer than the style" value={hairdo.length} min={0.3} max={1.6} reset={1} set={(length) => set({ length })} />
          <Percent label="Volume" hint="More body off the scalp" value={hairdo.volume} min={0} max={1} reset={0} set={(volume) => set({ volume })} />
          <Percent label="Curl" hint="More curl" value={hairdo.curl} min={0} max={1} reset={0} set={(curl) => set({ curl })} />
        </div>
      ) : null}
      <HairColour editor={editor} tips={grown} />
    </div>
  );
}

function FaceHair({ editor, part }: { editor: CharacterEditor; part: 'brows' | 'beard' }) {
  const { recipe } = editor;
  const styles = part === 'brows' ? (['own', 'none', ...BROW_CARD_STYLES] as const) : (['own', 'none', ...BEARD_CARD_STYLES] as const);
  const labels: Record<string, string> = part === 'brows' ? BROW_STYLE_LABEL : BEARD_STYLE_LABEL;
  return (
    <div className="flex flex-col gap-3">
      <div role="radiogroup" aria-label={part === 'brows' ? 'Brows' : 'Beard'} className="flex flex-wrap gap-1.5">
        {styles.map((style) => (
          <Chip key={style} on={recipe.hairdo[part] === style} onClick={() => editor.change((r) => withHairDo(r, { [part]: style } as Partial<HairDo>))}>
            {labels[style]}
          </Chip>
        ))}
      </div>
      <p className="text-[11px] text-ink/50">
        {part === 'brows' ? 'Brows' : 'A beard'} painted on this body’s own picture stays; a grown one sits over it. The colour follows the hair.
      </p>
      <HairColour editor={editor} tips={false} />
    </div>
  );
}

export function HairTab({ editor }: { editor: CharacterEditor }) {
  const { recipe } = editor;
  const [view, setView] = useState<'hair' | 'brows' | 'beard'>('hair');
  const [kind, setKind] = useState<HairKind>({ kind: 'none', grown: null, ownHair: false });
  useEffect(() => {
    const read = () => setKind(editor.stage.current?.hairKind() ?? { kind: 'none', grown: null, ownHair: false });
    read();
    const t = window.setTimeout(read, 400);
    return () => window.clearTimeout(t);
  }, [editor.info, editor.stage, recipe]);
  if (kind.kind === 'generated')
    return (
      <div className="flex flex-col gap-3">
        <HairChoices editor={editor} />
        <HairColour editor={editor} tips={false} />
      </div>
    );
  if (kind.kind !== 'cards')
    return (
      <div className="flex flex-col gap-3">
        <p className="text-[11px] text-ink/55">Hairstyles need a body with a modelled head. This block body only takes a hair colour, shown where it has hair.</p>
        <HairColour editor={editor} tips={false} />
      </div>
    );
  return (
    <div className="space-y-2.5">
      <div role="tablist" aria-label="Hair views" className="flex gap-0.5 rounded-lg border border-ink/10 bg-ink/5 p-0.5 text-xs">
        {([['hair', 'Hair', 'Hairstyle, length, colour'], ['brows', 'Brows', 'Eyebrows'], ['beard', 'Beard', 'Beard and moustache']] as const).map(([id, label, hint]) => (
          <button key={id} type="button" role="tab" aria-selected={view === id} title={hint} onClick={() => setView(id)}
            className={`flex-1 rounded-md py-1 ${view === id ? 'bg-paper font-semibold text-ink shadow-sm' : 'text-ink/60 hover:text-ink'}`}>
            {label}
          </button>
        ))}
      </div>
      {kind.grown === false ? <p role="status" className="text-[11px] font-semibold text-amber-600">No head was found on this body for the hair.</p> : null}
      {view === 'hair' ? <HairStyles editor={editor} kind={kind} /> : <FaceHair editor={editor} part={view} />}
    </div>
  );
}
