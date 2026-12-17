'use client';

import { useEffect, useState, type ReactNode } from 'react';
import { ChevronDown, Pipette } from 'lucide-react';
import {
  EYE_COLOURS,
  MAKEUP_COLOURS,
  MAKEUP_LABEL,
  MAKEUP_PARTS,
  SKIN_FINISHES,
  SKIN_FINISH_LABEL,
  SKIN_TONE_STEPS,
  SKIN_UNDERTONES,
  skinToneColor,
  skinToneOf,
  type CharacterRecipe,
  type MakeupPart,
  type SkinUndertone,
} from '@genvr/contracts';
import type { CharacterEditor } from './use-character-editor';
import { NumberControl } from './body-measure';
import { SkinMaterialSection } from './character-controls';
import { FANTASY_SKINS, LOOK_PALETTES } from '../../../lib/character-palettes';

/**
 * Face › Skin (board A21): the skin tone (ten steps in three undertones, or any colour), the finish, the eye colour,
 * and lips, blush and eye shadow. A mesh body keeps its own texture until a tone is picked ("As made" goes back);
 * our generated body takes the skin and eye colour; a block body takes the skin colour.
 */

type Kind = 'texture' | 'generated' | 'blocks' | 'none';

/** The other skin palettes (owner, CHAR-02: anime, cartoon and fantasy skins next to the realistic tones). */
const MORE_SKINS: { name: string; colors: string[] }[] = [
  { name: 'Anime', colors: LOOK_PALETTES.anime.skin },
  { name: 'Cartoon', colors: LOOK_PALETTES.cartoon.skin },
  { name: 'Fantasy', colors: FANTASY_SKINS.map((skin) => skin.base) },
];

const UNDERTONE_LABEL: Record<SkinUndertone, string> = { warm: 'Warm', neutral: 'Neutral', cool: 'Cool' };

export function Swatch({ color, on, label, onClick, size = 'size-7' }: { color: string; on: boolean; label: string; onClick: () => void; size?: string }) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      aria-pressed={on}
      onClick={onClick}
      className={`${size} shrink-0 rounded-full ring-1 ring-ink/15 transition active:scale-90 ${on ? 'ring-2 ring-ink ring-offset-2 ring-offset-surface' : ''}`}
      style={{ backgroundColor: color }}
    />
  );
}

export function AnyColour({ value, label, onChange }: { value: string; label: string; onChange: (color: string) => void }) {
  return (
    <label title={label} className="relative flex size-7 shrink-0 cursor-pointer items-center justify-center rounded-full bg-paper text-ink/70 ring-1 ring-ink/15 hover:text-ink">
      <Pipette className="size-3.5" aria-hidden />
      <span className="sr-only">{label}</span>
      <input type="color" value={value || '#000000'} onChange={(event) => onChange(event.target.value)} className="absolute inset-0 cursor-pointer opacity-0" />
    </label>
  );
}

export function Chip({ on, children, onClick, title }: { on: boolean; children: ReactNode; onClick: () => void; title?: string }) {
  return (
    <button type="button" aria-pressed={on} title={title} onClick={onClick}
      className={`rounded-md px-2 py-0.5 text-[11px] font-semibold ${on ? 'bg-ink text-paper' : 'bg-ink/5 text-ink/70 hover:text-ink'}`}>
      {children}
    </button>
  );
}

export function Heading({ children, extra }: { children: ReactNode; extra?: ReactNode }) {
  return (
    <div className="flex items-center justify-between">
      <p className="text-[11px] font-bold text-ink/50">{children}</p>
      {extra}
    </div>
  );
}

/** Puts a tone on the skin: a mesh body repaints its own texture, a fantasy skin gives way to the plain colour. */
export const withSkinTone = (recipe: CharacterRecipe, color: string): CharacterRecipe => ({
  ...recipe,
  colors: { ...recipe.colors, skin: color.toLowerCase(), skinMaterial: '', retoneSkin: true },
});

export const withMakeup = (recipe: CharacterRecipe, part: MakeupPart, layer: { color: string; amount: number } | null): CharacterRecipe => {
  const makeup = { ...recipe.makeup };
  if (layer) makeup[part] = { color: layer.color.toLowerCase(), amount: Math.min(1, Math.max(0, layer.amount)) };
  else delete makeup[part];
  return { ...recipe, makeup };
};

function MakeupRow({ editor, part }: { editor: CharacterEditor; part: MakeupPart }) {
  const layer = editor.recipe.makeup[part];
  const set = (next: { color: string; amount: number } | null) => editor.change((r) => withMakeup(r, part, next));
  const amount = Math.round((layer?.amount ?? 0) * 100);
  return (
    <div className="flex flex-col gap-1.5">
      <Heading extra={<Chip on={!layer} onClick={() => set(null)} title={`No ${MAKEUP_LABEL[part].toLowerCase()}`}>None</Chip>}>
        {MAKEUP_LABEL[part]}
      </Heading>
      <div className="flex flex-wrap items-center gap-2">
        {MAKEUP_COLOURS[part].map((color) => (
          <Swatch key={color} color={color} label={`${MAKEUP_LABEL[part]} ${color}`} on={layer?.color === color}
            onClick={() => set({ color, amount: layer?.amount ?? 0.6 })} />
        ))}
        <AnyColour value={layer?.color ?? MAKEUP_COLOURS[part][0]!} label={`Any ${MAKEUP_LABEL[part].toLowerCase()} colour`}
          onChange={(color) => set({ color, amount: layer?.amount ?? 0.6 })} />
      </div>
      {layer ? (
        <NumberControl label="Amount" hint={`How strong the ${MAKEUP_LABEL[part].toLowerCase()} is`} value={amount} unit="%" min={0} max={100} step={1}
          onChange={(value) => set({ color: layer.color, amount: value / 100 })}
          onType={(text) => {
            const value = parseFloat(text);
            if (!Number.isFinite(value)) return false;
            set({ color: layer.color, amount: value / 100 });
            return value < 0 || value > 100 ? 'end' : true;
          }}
          onReset={() => set({ color: layer.color, amount: 0.6 })} />
      ) : null}
    </div>
  );
}

export function SkinView({ editor }: { editor: CharacterEditor }) {
  const { recipe } = editor;
  const [paint, setPaint] = useState<{ kind: Kind; painted: boolean | null }>({ kind: 'none', painted: null });
  useEffect(() => {
    setPaint(editor.stage.current?.skinPaint() ?? { kind: 'none', painted: null });
  }, [editor.info, editor.stage, recipe]);
  const texture = paint.kind === 'texture';
  const tone = skinToneOf(recipe.colors.skin);
  const [undertone, setUndertone] = useState<SkinUndertone>(tone?.undertone ?? 'neutral');
  // A tone set elsewhere (MCP, undo) shows its own undertone.
  useEffect(() => { if (tone) setUndertone(tone.undertone); }, [tone?.undertone]);
  const asMade = texture && !recipe.colors.retoneSkin;
  const setTone = (color: string) => editor.change((r) => withSkinTone(r, color));
  const setEyes = (color: string) => editor.change((r) => ({ ...r, colors: { ...r.colors, eyes: color.toLowerCase() } }));
  if (paint.kind === 'none') return <p className="text-xs text-ink/60">Loading the body…</p>;
  return (
    <div className="flex flex-col gap-3">
      {texture && paint.painted === false ? (
        <p className="text-xs text-ink/60">No face was found on this body's picture, so its skin and makeup can't be painted.</p>
      ) : null}
      <div className="flex flex-col gap-2">
        <Heading extra={texture ? (
          <Chip on={asMade} title="The body's own skin" onClick={() => editor.change((r) => ({ ...r, colors: { ...r.colors, retoneSkin: false } }))}>As made</Chip>
        ) : null}>Skin tone</Heading>
        <div role="radiogroup" aria-label="Undertone" className="flex gap-0.5 rounded-lg border border-ink/10 bg-ink/5 p-0.5 text-xs">
          {SKIN_UNDERTONES.map((id) => (
            <button key={id} type="button" role="radio" aria-checked={undertone === id} onClick={() => {
              setUndertone(id);
              // Keep the step, change the undertone of the tone shown.
              if (tone && !asMade) setTone(skinToneColor(tone.step, id));
            }}
              className={`flex-1 rounded-md py-1 ${undertone === id ? 'bg-paper font-semibold text-ink shadow-sm' : 'text-ink/60 hover:text-ink'}`}>{UNDERTONE_LABEL[id]}</button>
          ))}
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          {Array.from({ length: SKIN_TONE_STEPS }, (_, i) => {
            const color = skinToneColor(i + 1, undertone);
            return <Swatch key={color} size="size-6" color={color} label={`Tone ${i + 1}, ${UNDERTONE_LABEL[undertone].toLowerCase()}`}
              on={!asMade && recipe.colors.skin.toLowerCase() === color} onClick={() => setTone(color)} />;
          })}
          <AnyColour value={recipe.colors.skin} label="Any skin colour" onChange={setTone} />
        </div>
        <details className="group">
          <summary className="flex cursor-pointer list-none items-center gap-1 text-[11px] font-semibold text-ink/60 hover:text-ink">
            <ChevronDown className="size-3.5 transition group-open:rotate-180" aria-hidden />
            Anime, cartoon and fantasy colours
          </summary>
          <div className="mt-2 flex flex-col gap-2">
            {MORE_SKINS.map((group) => (
              <div key={group.name} className="flex flex-col gap-1.5">
                <p className="text-[11px] font-bold text-ink/50">{group.name}</p>
                <div className="flex flex-wrap gap-1.5">
                  {group.colors.map((color) => (
                    <Swatch key={color} size="size-6" color={color} label={`${group.name} skin ${color}`}
                      on={!asMade && recipe.colors.skin.toLowerCase() === color.toLowerCase()} onClick={() => setTone(color)} />
                  ))}
                </div>
              </div>
            ))}
          </div>
        </details>
      </div>
      {texture ? (
        <div className="flex flex-col gap-1.5">
          <Heading>Finish</Heading>
          <div role="radiogroup" aria-label="Skin finish" className="flex gap-0.5 rounded-lg border border-ink/10 bg-ink/5 p-0.5 text-xs">
            {SKIN_FINISHES.map((id) => (
              <button key={id} type="button" role="radio" aria-checked={recipe.makeup.finish === id}
                onClick={() => editor.change((r) => ({ ...r, makeup: { ...r.makeup, finish: id } }))}
                className={`flex-1 rounded-md py-1 ${recipe.makeup.finish === id ? 'bg-paper font-semibold text-ink shadow-sm' : 'text-ink/60 hover:text-ink'}`}>{SKIN_FINISH_LABEL[id]}</button>
            ))}
          </div>
        </div>
      ) : null}
      {paint.kind === 'generated' ? <SkinMaterialSection editor={editor} /> : null}
      {texture || paint.kind === 'generated' ? (
        <div className="flex flex-col gap-2">
          <Heading extra={<Chip on={!recipe.colors.eyes} title="The body's own eyes" onClick={() => editor.change((r) => ({ ...r, colors: { ...r.colors, eyes: '' } }))}>As made</Chip>}>
            Eyes
          </Heading>
          <div className="flex flex-wrap items-center gap-2">
            {EYE_COLOURS.map((eye) => (
              <Swatch key={eye.id} color={eye.color} label={`${eye.label} eyes`} on={recipe.colors.eyes === eye.color} onClick={() => setEyes(eye.color)} />
            ))}
            <AnyColour value={recipe.colors.eyes} label="Any eye colour" onChange={setEyes} />
          </div>
        </div>
      ) : null}
      {texture ? MAKEUP_PARTS.map((part) => <MakeupRow key={part} editor={editor} part={part} />) : null}
      {paint.kind === 'blocks' ? <p className="text-xs text-ink/60">This body's face is a picture: the skin colour is all it takes.</p> : null}
    </div>
  );
}
