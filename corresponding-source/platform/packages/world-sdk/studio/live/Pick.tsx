import { useId, useRef, useState, type KeyboardEvent, type ReactNode } from 'react';
import { Check, ChevronDown } from 'lucide-react';

export type Pickable = { value: string; name: string; icon: ReactNode };
/** A language has no picture of its own: its first letter stands for it. */
export const languages: Pickable[] = [
  { value: 'en', name: 'English', icon: <i className="ld-letter" aria-hidden="true">A</i> },
  { value: 'ar', name: 'العربية', icon: <i className="ld-letter" aria-hidden="true">ع</i> },
];

/** A dropdown whose choices carry an icon, which a system menu cannot show. */
export function Pick({ label, value, options, onPick }: { label: string; value: string; options: Pickable[]; onPick: (value: string) => void }) {
  const id = useId();
  const button = useRef<HTMLButtonElement>(null);
  const list = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);
  const now = options.find((o) => o.value === value) ?? options[0];
  const rows = () => [...(list.current?.querySelectorAll<HTMLButtonElement>('button') ?? [])];
  function show() {
    const box = button.current!.getBoundingClientRect(), el = list.current!;
    el.showPopover();
    const height = el.offsetHeight, below = innerHeight - box.bottom - 12;
    el.style.minWidth = `${box.width}px`;
    el.style.left = `${Math.max(8, Math.min(box.right - el.offsetWidth, innerWidth - el.offsetWidth - 8))}px`;
    el.style.top = `${height <= below ? box.bottom + 4 : Math.max(8, box.top - height - 4)}px`;
    (el.querySelector<HTMLElement>('[aria-selected="true"]') ?? rows()[0])?.focus();
  }
  function keys(e: KeyboardEvent) {
    const all = rows(), at = all.indexOf(document.activeElement as HTMLButtonElement);
    let to = e.key === 'ArrowDown' ? at + 1 : e.key === 'ArrowUp' ? at - 1 : e.key === 'Home' ? 0 : e.key === 'End' ? all.length - 1 : -2;
    if (to === -2 && e.key.length === 1 && !e.metaKey && !e.ctrlKey && e.key !== ' ')
      to = options.findIndex((o) => o.name.toLowerCase().startsWith(e.key.toLowerCase()));
    if (e.key === 'Tab') list.current?.hidePopover();
    if (to < -1 || (to === -1 && e.key !== 'ArrowUp')) return;
    e.preventDefault();
    all[(to + all.length) % all.length]?.focus();
  }
  return (
    <span className="ld-pick">
      <button
        ref={button}
        type="button"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={id}
        aria-label={`${label}: ${now?.name ?? ''}`}
        onClick={() => (open ? list.current?.hidePopover() : show())}
        onKeyDown={(e) => {
          if (!open && (e.key === 'ArrowDown' || e.key === 'ArrowUp')) {
            e.preventDefault();
            show();
          }
        }}
      >
        {now?.icon}
        <span>{now?.name}</span>
        <ChevronDown />
      </button>
      <div ref={list} id={id} popover="auto" role="listbox" aria-label={label} onKeyDown={keys} onToggle={(e) => setOpen(e.newState === 'open')}>
        {options.map((o) => (
          <button
            key={o.value}
            type="button"
            role="option"
            aria-selected={o.value === value}
            tabIndex={-1}
            onClick={() => {
              onPick(o.value);
              list.current?.hidePopover();
              button.current?.focus();
            }}
          >
            {o.icon}
            <span>{o.name}</span>
            {o.value === value && <Check />}
          </button>
        ))}
      </div>
    </span>
  );
}
