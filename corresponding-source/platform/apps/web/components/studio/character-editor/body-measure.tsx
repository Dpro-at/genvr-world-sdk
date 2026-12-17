import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent as ReactPointerEvent, type ReactNode } from 'react';
import { ChevronRight, Pin, PinOff, Ruler } from 'lucide-react';
import {
  BODY_BUILDS,
  BODY_BUILD_NAMES,
  BODY_MEASURE_GROUPS,
  BODY_MEASURE_INFO,
  CHARACTER_SHAPE_LIMITS,
  parseSize,
  sizeIn,
  type BodySize,
} from '@genvr/contracts';
import type { CharacterEditor } from './use-character-editor';

/**
 * Board A51: one number control for the editor. The whole row is the bar (drag anywhere; Shift slow, Alt whole
 * numbers; Esc cancels), click the value to type, arrow keys step, double-click the name resets, a pin, and a
 * right-click menu. The value is in the shown unit; `onChange` gets it in the same unit.
 */
export function NumberControl({
  label,
  value,
  unit,
  min,
  max,
  step,
  hint,
  pinned,
  onChange,
  onType,
  onReset,
  onPin,
  onFocus,
}: {
  label: string;
  value: number | null;
  unit: string;
  min: number;
  max: number;
  step: number;
  hint?: string;
  pinned?: boolean;
  /** Returns true when the value stopped at the end of its range (the body cannot go further). */
  onChange: (value: number) => boolean | void;
  /** A typed text (84, 33in, +2, -10%, 84+2); false when it is not a value, 'end' when it stopped at a limit. */
  onType: (text: string) => boolean | 'end';
  onReset: () => void;
  onPin?: (on: boolean) => void;
  /** The control is touched (hover, drag, keys): show it on the body. */
  onFocus?: (on: boolean) => void;
}) {
  const [typing, setTyping] = useState<string | null>(null);
  const [menu, setMenu] = useState<{ x: number; y: number } | null>(null);
  const [atEnd, setAtEnd] = useState(false);
  const drag = useRef<{ x: number; start: number; width: number; moved: boolean } | null>(null);
  const row = useRef<HTMLDivElement>(null);
  const shown = value ?? 0;
  const fill = max > min ? Math.min(1, Math.max(0, (shown - min) / (max - min))) : 0;
  const send = (next: number) => {
    const kept = Math.min(max, Math.max(min, next));
    const stopped = onChange(Math.round(kept * 10) / 10);
    setAtEnd(kept !== next || stopped === true);
  };
  useEffect(() => {
    if (!atEnd) return;
    const timer = setTimeout(() => setAtEnd(false), 2500);
    return () => clearTimeout(timer);
  }, [atEnd, value]);
  useEffect(() => {
    if (!menu) return;
    const close = () => setMenu(null);
    window.addEventListener('pointerdown', close);
    return () => window.removeEventListener('pointerdown', close);
  }, [menu]);

  const down = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (event.button !== 0 || value === null) return;
    const target = event.target as HTMLElement;
    if (target.closest('button,input')) return;
    drag.current = { x: event.clientX, start: shown, width: row.current?.clientWidth ?? 200, moved: false };
    event.currentTarget.setPointerCapture(event.pointerId);
    onFocus?.(true);
  };
  const move = (event: ReactPointerEvent<HTMLDivElement>) => {
    const d = drag.current;
    if (!d) return;
    const dx = event.clientX - d.x;
    if (!d.moved && Math.abs(dx) < 3) return;
    d.moved = true;
    let next = d.start + (dx / d.width) * (max - min) * (event.shiftKey ? 0.1 : 1);
    if (event.altKey) next = Math.round(next);
    send(next);
  };
  const up = () => {
    drag.current = null;
  };
  const key = (event: KeyboardEvent<HTMLDivElement>) => {
    if (typing !== null || value === null) return;
    if (event.key === 'Escape' && drag.current) {
      send(drag.current.start);
      drag.current = null;
      return;
    }
    const by = event.shiftKey ? step * 10 : event.altKey ? step / 10 : step;
    if (event.key === 'ArrowUp' || event.key === 'ArrowRight') send(shown + by);
    else if (event.key === 'ArrowDown' || event.key === 'ArrowLeft') send(shown - by);
    else if (event.key === 'Enter') setTyping(String(shown));
    else return;
    event.preventDefault();
  };
  const commit = () => {
    if (typing !== null && typing.trim()) {
      const typed = onType(typing);
      if (!typed) return;
      setAtEnd(typed === 'end');
    }
    setTyping(null);
  };
  const action = (run: () => void) => () => {
    setMenu(null);
    run();
  };
  return (
    <div
      ref={row}
      role="slider"
      tabIndex={0}
      aria-label={label}
      aria-valuemin={min}
      aria-valuemax={max}
      aria-valuenow={value ?? undefined}
      aria-valuetext={value === null ? 'measuring' : `${shown} ${unit}`}
      title={hint ? `${hint} · drag, or click the value to type` : 'Drag, or click the value to type'}
      onPointerDown={down}
      onPointerMove={move}
      onPointerUp={up}
      onPointerCancel={up}
      onPointerEnter={() => onFocus?.(true)}
      onPointerLeave={() => !drag.current && onFocus?.(false)}
      onFocus={() => onFocus?.(true)}
      onBlur={() => onFocus?.(false)}
      onKeyDown={key}
      onContextMenu={(event) => {
        event.preventDefault();
        const box = row.current?.getBoundingClientRect();
        setMenu({ x: event.clientX - (box?.left ?? 0), y: event.clientY - (box?.top ?? 0) });
      }}
      className="relative flex h-8 cursor-ew-resize touch-none select-none items-center gap-2 overflow-visible rounded-md bg-ink/5 px-2 text-xs outline-none focus-visible:ring-1 focus-visible:ring-ink/40"
    >
      <span aria-hidden className="pointer-events-none absolute inset-y-0 left-0 rounded-md bg-ink/12" style={{ width: `${fill * 100}%` }} />
      <span
        className="relative min-w-0 flex-1 truncate font-semibold text-ink/80"
        onDoubleClick={() => onReset()}
        title="Double-click: back to the start value"
      >
        {label}
      </span>
      {typing !== null ? (
        <input
          autoFocus
          aria-label={`${label} value`}
          value={typing}
          onChange={(event) => setTyping(event.target.value)}
          onFocus={(event) => event.target.select()}
          onBlur={commit}
          onKeyDown={(event) => {
            if (event.key === 'Enter') commit();
            if (event.key === 'Escape') setTyping(null);
            event.stopPropagation();
          }}
          className="relative w-20 rounded bg-paper px-1 py-0.5 text-right tabular-nums outline-none ring-1 ring-ink/30"
        />
      ) : (
        <button
          type="button"
          onClick={() => value !== null && setTyping(String(shown))}
          className="relative cursor-text rounded px-1 py-0.5 text-right font-semibold tabular-nums text-ink hover:bg-paper"
          title="Type a value: 84 · 33in · +2 · -10% · 84+2"
        >
          {value === null ? '…' : `${shown} ${unit}`}
        </button>
      )}
      {onPin ? (
        <button
          type="button"
          aria-pressed={pinned}
          aria-label={pinned ? `Unpin ${label}` : `Pin ${label}`}
          title={pinned ? 'Pinned: stays while other values change. Click to let it go.' : 'Pin: keep this size while other values change'}
          onClick={() => onPin(!pinned)}
          className={`relative inline-flex size-6 items-center justify-center rounded ${pinned ? 'text-ink' : 'text-ink/35 hover:text-ink/70'}`}
        >
          {pinned ? <Pin className="size-3.5" fill="currentColor" /> : <Pin className="size-3.5" />}
        </button>
      ) : null}
      {atEnd ? (
        <span role="status" className="absolute -bottom-4 right-1 text-[10px] font-semibold text-ink/55">
          End of the range
        </span>
      ) : null}
      {menu ? (
        <div
          role="menu"
          onPointerDown={(event) => event.stopPropagation()}
          className="absolute z-30 w-44 rounded-lg border border-ink/10 bg-paper p-1 text-xs shadow-lg"
          style={{ left: Math.min(menu.x, 60), top: menu.y }}
        >
          <MenuItem onClick={action(onReset)}>Reset this control</MenuItem>
          {onPin ? (
            <MenuItem onClick={action(() => onPin(!pinned))}>
              {pinned ? <PinOff className="size-3.5" /> : <Pin className="size-3.5" />}
              {pinned ? 'Unpin' : 'Pin'}
            </MenuItem>
          ) : null}
          <MenuItem onClick={action(() => void navigator.clipboard?.writeText(`${shown}${unit}`).catch(() => {}))}>Copy value</MenuItem>
          <MenuItem
            onClick={action(() => {
              void navigator.clipboard?.readText().then((text) => onType(text)).catch(() => {});
            })}
          >
            Paste value
          </MenuItem>
          {onFocus ? <MenuItem onClick={action(() => onFocus(true))}>Show on the body</MenuItem> : null}
        </div>
      ) : null}
    </div>
  );
}

function MenuItem({ onClick, children }: { onClick: () => void; children: ReactNode }) {
  return (
    <button type="button" role="menuitem" onClick={onClick} className="flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left hover:bg-ink/10">
      {children}
    </button>
  );
}

const UNIT_KEY = 'genvr.editor.unit';
type Unit = 'cm' | 'in';

/** Board A31 Body › Measure: ready builds, every size in its group with a pin, tapes on the body. */
export function MeasureView({ editor }: { editor: CharacterEditor }) {
  const { recipe, sizes } = editor;
  const [unit, setUnitState] = useState<Unit>(() => {
    try {
      return localStorage.getItem(UNIT_KEY) === 'in' ? 'in' : 'cm';
    } catch {
      return 'cm';
    }
  });
  const setUnit = (next: Unit) => {
    setUnitState(next);
    try {
      localStorage.setItem(UNIT_KEY, next);
    } catch {
      /* storage off */
    }
  };
  const [open, setOpen] = useState<Record<string, boolean>>({ 'Whole body': true, 'Upper torso': true, 'Lower torso': true });
  const [tapes, setTapes] = useState(true);
  const [focus, setFocus] = useState<BodySize | null>(null);
  useEffect(() => {
    editor.stage.current?.setTapes(tapes, focus);
  }, [editor.stage, tapes, focus, editor.info]);
  useEffect(() => () => editor.stage.current?.setTapes(false), [editor.stage]);

  const pins = recipe.shape.pins;
  const pinCount = Object.keys(pins).length;
  const factor = (size: BodySize) => (size === 'height' ? recipe.shape.height : recipe.shape.measures[size] ?? 1);
  const limits = (size: BodySize) => (size === 'height' ? CHARACTER_SHAPE_LIMITS.height : BODY_MEASURE_INFO[size]);
  const label = (size: BodySize) => (size === 'height' ? 'Height' : BODY_MEASURE_INFO[size].label);
  const hint = (size: BodySize) => (size === 'height' ? 'Standing height, floor to the top of the head' : BODY_MEASURE_INFO[size].hint);
  const toMetres = (value: number) => (unit === 'cm' ? value / 100 : value * 0.0254);

  return (
    <div className="flex flex-col gap-2.5 text-xs">
      <div role="group" aria-label="Ready builds" className="grid grid-cols-4 gap-1">
        {BODY_BUILD_NAMES.map((build) => (
          <button
            key={build}
            type="button"
            onClick={() => editor.applyBuild(build)}
            title={`${BODY_BUILDS[build].label} build: width and girths; pinned sizes stay`}
            className="rounded-md border border-ink/10 bg-paper px-1.5 py-1.5 font-semibold hover:bg-ink/10"
          >
            {BODY_BUILDS[build].label}
          </button>
        ))}
      </div>
      <div className="flex items-center gap-2">
        <div role="radiogroup" aria-label="Unit" className="flex rounded-md border border-ink/10 bg-ink/5 p-0.5">
          {(['cm', 'in'] as const).map((one) => (
            <button
              key={one}
              type="button"
              role="radio"
              aria-checked={unit === one}
              onClick={() => setUnit(one)}
              className={`rounded px-2 py-0.5 ${unit === one ? 'bg-paper font-semibold shadow-sm' : 'text-ink/60'}`}
            >
              {one}
            </button>
          ))}
        </div>
        <span className="flex-1 text-ink/55">{pinCount ? `${pinCount} pinned` : 'Pin a size to keep it'}</span>
        {pinCount ? (
          <button type="button" onClick={editor.clearPins} className="font-semibold underline">
            Clear pins
          </button>
        ) : null}
        <button
          type="button"
          aria-pressed={tapes}
          aria-label="Show tapes"
          title="Show tapes on the body"
          onClick={() => setTapes(!tapes)}
          className={`inline-flex size-7 items-center justify-center rounded-md ${tapes ? 'bg-ink/10 text-ink' : 'text-ink/50 hover:bg-ink/10'}`}
        >
          <Ruler className="size-3.5" />
        </button>
      </div>
      {BODY_MEASURE_GROUPS.map((group) => {
        const isOpen = open[group.title] ?? false;
        return (
          <section key={group.title} className="flex flex-col gap-1.5">
            <button
              type="button"
              aria-expanded={isOpen}
              onClick={() => setOpen({ ...open, [group.title]: !isOpen })}
              className="flex items-center gap-1.5 text-left text-[11px] font-black uppercase tracking-wide text-ink/50 hover:text-ink/75"
            >
              <ChevronRight className={`size-3.5 transition-transform ${isOpen ? 'rotate-90' : ''}`} />
              <span className="flex-1">{group.title}</span>
              <span className="font-semibold normal-case tracking-normal">
                {group.sizes.length} {group.sizes.length === 1 ? 'measure' : 'measures'}
              </span>
            </button>
            {isOpen
              ? group.sizes.map((size) => {
                  const metres = sizes[size];
                  const shown = metres ? sizeIn(metres, unit) : null;
                  // The bar's range: the body as made at the factor limits.
                  const made = metres ? metres / factor(size) : 0;
                  const { min, max } = limits(size);
                  return (
                    <NumberControl
                      key={size}
                      label={label(size)}
                      hint={hint(size)}
                      value={shown}
                      unit={unit}
                      min={sizeIn(made * min, unit)}
                      max={sizeIn(made * max, unit)}
                      step={unit === 'cm' ? 0.5 : 0.25}
                      pinned={pins[size] !== undefined}
                      onChange={(value) => editor.setSize(size, toMetres(value)).length > 0}
                      onType={(text) => {
                        if (!metres) return false;
                        const next = parseSize(text, metres, unit);
                        if (next === null || !(next > 0)) return false;
                        return editor.setSize(size, next).length ? 'end' : true;
                      }}
                      onReset={() => editor.resetSize(size)}
                      onPin={(on) => editor.pinSize(size, on)}
                      onFocus={(on) => setFocus(on ? size : null)}
                    />
                  );
                })
              : null}
          </section>
        );
      })}
      {editor.info?.ready && !Object.keys(sizes).length ? (
        <p className="text-ink/60">This body has no standard joints, so it cannot be measured.</p>
      ) : null}
    </div>
  );
}
