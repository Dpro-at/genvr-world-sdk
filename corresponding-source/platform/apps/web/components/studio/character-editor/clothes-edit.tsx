'use client';

import { useEffect, useState } from 'react';
import { CheckCircle2, Eye, EyeOff, Shirt, TriangleAlert, X } from 'lucide-react';
import {
  GARMENT_COLOURS,
  GARMENT_DEFAULT_COLOR,
  GARMENT_FITS,
  GARMENT_LABEL,
  GARMENT_STYLES,
  OUTFIT_SLOTS,
  READY_OUTFITS,
  SLOT_LABEL,
  type CharacterRecipe,
  type Garment,
  type OutfitSlot,
  type ReadyOutfit,
} from '@genvr/contracts';
import type { CharacterEditor } from './use-character-editor';
import { NumberControl } from './body-measure';
import { ColorSection } from './character-controls';
import { AnyColour, Chip, Heading, Swatch } from './skin-edit';

/**
 * Board A23: the Clothes tab. On a mesh body, garments are made from the body (they fit it and follow every move)
 * and the skin under them is hidden; a block body takes top, bottom and shoes colours.
 */

/** Puts on, changes or takes off the garment of a slot. */
export const withGarment = (recipe: CharacterRecipe, slot: OutfitSlot, change: Partial<Garment> | null): CharacterRecipe => {
  const outfit = { ...recipe.outfit };
  if (change === null) delete outfit[slot];
  else {
    const was = outfit[slot];
    const style = change.style ?? was?.style ?? GARMENT_STYLES[slot][0];
    outfit[slot] = {
      style,
      color: (change.color ?? was?.color ?? GARMENT_DEFAULT_COLOR[slot]).toLowerCase(),
      fit: change.fit ?? was?.fit ?? 'regular',
      length: change.length ?? was?.length ?? 1,
      hidden: change.hidden ?? was?.hidden ?? false,
    };
  }
  return { ...recipe, outfit };
};
export const withReadyOutfit = (recipe: CharacterRecipe, ready: ReadyOutfit | null): CharacterRecipe => ({
  ...recipe,
  outfit: ready ? structuredClone(READY_OUTFITS[ready].outfit) : {},
});

const FIT_LABEL = { tight: 'Tight', regular: 'Regular', loose: 'Loose' } as const;
type Kind = { kind: 'made' | 'colours' | 'generated' | 'none'; missing: Array<{ slot: OutfitSlot; reason: string }> };

function Wearing({ editor, slot, chosen, choose }: { editor: CharacterEditor; slot: OutfitSlot; chosen: boolean; choose: () => void }) {
  const garment = editor.recipe.outfit[slot];
  return (
    <div className={`flex items-center gap-2 rounded-md px-1.5 py-1 ${chosen ? 'bg-ink/10' : 'hover:bg-ink/5'}`}>
      <button type="button" onClick={choose} aria-pressed={chosen} className="flex min-w-0 flex-1 items-center gap-2 text-left" title={`${SLOT_LABEL[slot]}: choose or change`}>
        <span className="size-5 shrink-0 rounded-md ring-1 ring-ink/15" style={{ backgroundColor: garment?.color ?? 'transparent' }} />
        <span className="w-14 shrink-0 text-[11px] font-bold text-ink/55">{SLOT_LABEL[slot]}</span>
        <span className={`min-w-0 flex-1 truncate text-xs ${garment ? 'font-semibold text-ink' : 'text-ink/40'} ${garment?.hidden ? 'line-through opacity-60' : ''}`}>
          {garment ? GARMENT_LABEL[garment.style] : 'Empty'}
        </span>
      </button>
      {garment ? (
        <>
          <button type="button" aria-label={garment.hidden ? `Show the ${GARMENT_LABEL[garment.style]}` : `Hide the ${GARMENT_LABEL[garment.style]}`} title={garment.hidden ? 'Show' : 'Hide (stays in the outfit)'}
            onClick={() => editor.change((r) => withGarment(r, slot, { hidden: !garment.hidden }))} className="inline-flex size-6 items-center justify-center rounded-md text-ink/55 hover:bg-ink/10 hover:text-ink">
            {garment.hidden ? <EyeOff className="size-3.5" /> : <Eye className="size-3.5" />}
          </button>
          <button type="button" aria-label={`Take off the ${GARMENT_LABEL[garment.style]}`} title="Take off" onClick={() => editor.change((r) => withGarment(r, slot, null))}
            className="inline-flex size-6 items-center justify-center rounded-md text-ink/55 hover:bg-ink/10 hover:text-ink">
            <X className="size-3.5" />
          </button>
        </>
      ) : null}
    </div>
  );
}

function GarmentEditor({ editor, slot }: { editor: CharacterEditor; slot: OutfitSlot }) {
  const garment = editor.recipe.outfit[slot];
  const set = (change: Partial<Garment>) => editor.change((r) => withGarment(r, slot, change));
  return (
    <div className="flex flex-col gap-3 border-t border-ink/10 pt-3">
      <Heading>{SLOT_LABEL[slot]}</Heading>
      <div role="radiogroup" aria-label={`${SLOT_LABEL[slot]} style`} className="flex flex-wrap gap-1.5">
        {GARMENT_STYLES[slot].map((style) => (
          <Chip key={style} on={garment?.style === style} onClick={() => set({ style })}>{GARMENT_LABEL[style]}</Chip>
        ))}
        <Chip on={!garment} onClick={() => editor.change((r) => withGarment(r, slot, null))} title={`No ${SLOT_LABEL[slot].toLowerCase()}`}>None</Chip>
      </div>
      {garment ? (
        <>
          <div className="flex flex-col gap-1.5">
            <Heading>Colour</Heading>
            <div className="flex flex-wrap items-center gap-2">
              {GARMENT_COLOURS.map((color) => (
                <Swatch key={color} color={color} label={`${GARMENT_LABEL[garment.style]} ${color}`} on={garment.color === color} onClick={() => set({ color })} />
              ))}
              <AnyColour value={garment.color} label={`Any ${GARMENT_LABEL[garment.style].toLowerCase()} colour`} onChange={(color) => set({ color })} />
            </div>
          </div>
          <div className="flex flex-col gap-1.5">
            <Heading>Fit</Heading>
            <div role="radiogroup" aria-label="Fit" className="flex gap-0.5 rounded-lg border border-ink/10 bg-ink/5 p-0.5 text-xs">
              {GARMENT_FITS.map((fit) => (
                <button key={fit} type="button" role="radio" aria-checked={garment.fit === fit} onClick={() => set({ fit })}
                  className={`flex-1 rounded-md py-1 ${garment.fit === fit ? 'bg-paper font-semibold text-ink shadow-sm' : 'text-ink/60 hover:text-ink'}`}>
                  {FIT_LABEL[fit]}
                </button>
              ))}
            </div>
          </div>
          <NumberControl label="Length" hint="Shorter or longer sleeves, legs or hem" value={Math.round(garment.length * 100)} unit="%" min={60} max={130} step={1}
            onChange={(v) => set({ length: v / 100 })}
            onType={(text) => {
              const v = parseFloat(text);
              if (!Number.isFinite(v)) return false;
              set({ length: Math.min(1.3, Math.max(0.6, v / 100)) });
              return v < 60 || v > 130 ? 'end' : true;
            }}
            onReset={() => set({ length: 1 })} />
        </>
      ) : null}
    </div>
  );
}

function FitCheck({ editor }: { editor: CharacterEditor }) {
  const [result, setResult] = useState<Array<{ move: string; fits: boolean; spots: string[] }> | null>(null);
  useEffect(() => setResult(null), [editor.recipe.outfit, editor.recipe.shape]);
  const run = () => setResult(editor.stage.current?.checkFit() ?? null);
  const fits = result?.every((r) => r.fits);
  return (
    <div className="flex flex-col gap-1.5 border-t border-ink/10 pt-3">
      <div className="flex items-center justify-between">
        <p className="text-[11px] font-bold text-ink/50">Fit check</p>
        <button type="button" onClick={run} title="Plays Idle, Walk and Wave and looks for limbs going through the clothes"
          className="rounded-md bg-ink/5 px-2 py-0.5 text-[11px] font-semibold text-ink/70 hover:text-ink">Check in Idle, Walk, Wave</button>
      </div>
      {result ? (
        fits ? (
          <p role="status" className="flex items-center gap-1.5 text-[11px] font-semibold text-emerald-600"><CheckCircle2 className="size-3.5" />Fits in {result.map((r) => r.move).join(', ')}.</p>
        ) : (
          <ul role="status" className="flex flex-col gap-0.5 text-[11px] text-amber-600">
            {result.filter((r) => !r.fits).map((r) => (
              <li key={r.move} className="flex items-start gap-1.5"><TriangleAlert className="mt-0.5 size-3.5 shrink-0" /><span><b>{r.move}:</b> {r.spots.join(', ')}. Try Loose or a shorter length.</span></li>
            ))}
          </ul>
        )
      ) : null}
    </div>
  );
}

export function ClothesTab({ editor }: { editor: CharacterEditor }) {
  const { recipe } = editor;
  const [slot, setSlot] = useState<OutfitSlot>('top');
  const [kind, setKind] = useState<Kind>({ kind: 'none', missing: [] });
  useEffect(() => {
    const read = () => setKind(editor.stage.current?.clothesKind() ?? { kind: 'none', missing: [] });
    read();
    const t = window.setTimeout(read, 400);
    return () => window.clearTimeout(t);
  }, [editor.info, editor.stage, recipe]);
  const kept = Object.keys(recipe.outfit).length;
  if (kind.kind === 'colours')
    return (
      <div className="flex flex-col gap-3">
        <ColorSection editor={editor} place="clothes" />
        {kept ? (
          <div className="flex items-center justify-between gap-2 border-t border-ink/10 pt-3 text-[11px] text-ink/55">
            <span>Keeps {kept === 1 ? 'one garment' : `${kept} garments`} for modelled bodies.</span>
            <Chip on={false} onClick={() => editor.change((r) => withReadyOutfit(r, null))} title="Take everything off">Take all off</Chip>
          </div>
        ) : null}
      </div>
    );
  if (kind.kind === 'generated')
    return <p className="text-[11px] text-ink/55">Clothes for our own body come later; its base shorts stay. Mesh bodies wear clothes made from their shape.</p>;
  const current = kept;
  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-col gap-1.5">
        <Heading>Ready outfits</Heading>
        <div className="grid grid-cols-4 gap-1">
          {(Object.keys(READY_OUTFITS) as ReadyOutfit[]).map((id) => {
            const on = JSON.stringify(recipe.outfit) === JSON.stringify(READY_OUTFITS[id].outfit);
            return (
              <button key={id} type="button" aria-pressed={on} onClick={() => editor.change((r) => withReadyOutfit(r, id))}
                className={`flex flex-col items-center gap-1 rounded-lg py-1.5 text-[11px] font-semibold ${on ? 'bg-ink/10 text-ink ring-1 ring-ink/40' : 'text-ink/65 hover:bg-ink/5 hover:text-ink'}`}>
                <span className="flex gap-0.5">
                  {Object.values(READY_OUTFITS[id].outfit).slice(0, 3).map((g, i) => <span key={i} className="size-3 rounded-sm ring-1 ring-ink/15" style={{ backgroundColor: g!.color }} />)}
                </span>
                {READY_OUTFITS[id].label}
              </button>
            );
          })}
        </div>
      </div>
      <div className="flex flex-col gap-0.5">
        <Heading extra={current ? <Chip on={false} onClick={() => editor.change((r) => withReadyOutfit(r, null))} title="Take everything off">Take all off</Chip> : undefined}>Wearing</Heading>
        {OUTFIT_SLOTS.map((s) => <Wearing key={s} editor={editor} slot={s} chosen={slot === s} choose={() => setSlot(s)} />)}
      </div>
      {kind.missing.length ? (
        <ul className="flex flex-col gap-0.5 text-[11px] text-amber-600">
          {kind.missing.map((m) => <li key={m.slot}><b>{SLOT_LABEL[m.slot]}:</b> {m.reason}</li>)}
        </ul>
      ) : null}
      <GarmentEditor editor={editor} slot={slot} />
      {current ? <FitCheck editor={editor} /> : (
        <p className="flex items-center gap-1.5 text-[11px] text-ink/50"><Shirt className="size-3.5" />Pick a ready outfit or a garment; the skin under it hides by itself.</p>
      )}
    </div>
  );
}
