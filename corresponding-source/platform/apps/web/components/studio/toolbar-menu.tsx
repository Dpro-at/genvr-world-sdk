'use client';

import { ChevronDown, Ellipsis, type LucideIcon } from 'lucide-react';
import { useEffect, useRef, type ReactNode } from 'react';

/** Native disclosure with outside-click/Escape dismissal and keyboard focus restoration. */
export function ToolbarMenu({
  label,
  children,
  compact = false,
  icon: Icon,
  closeOnAction = false,
  up = false,
  tight = false,
}: {
  label: string;
  icon?: LucideIcon;
  children: ReactNode;
  compact?: boolean;
  closeOnAction?: boolean;
  /** Opens above the button (for bars at the bottom of the screen, like the timeline). */
  up?: boolean;
  /** Shows only its picture when the top bar is narrow. */
  tight?: boolean;
}) {
  const ref = useRef<HTMLDetailsElement>(null), panel = useRef<HTMLDivElement>(null);
  // A menu leaves its bar: the bar scrolls and would cut the menu off. Downwards it opens above the whole page (a popover),
  // because the top bar is a size container, which also holds fixed boxes inside itself.
  const place = () => {
    const at = ref.current?.getBoundingClientRect(), box = panel.current;
    if (!at || !box) return;
    if (!up) {
      if (!ref.current?.open) { if (box.matches(':popover-open')) box.hidePopover(); return; }
      if (!box.matches(':popover-open')) box.showPopover();
      box.style.top = `${at.bottom + 8}px`;
      box.style.maxHeight = `${Math.max(120, innerHeight - at.bottom - 16)}px`;
      box.style.left = `${Math.max(8, Math.min(at.right - box.offsetWidth, innerWidth - box.offsetWidth - 8))}px`;
      return;
    }
    if (!ref.current?.open) return;
    box.style.bottom = `${innerHeight - at.top + 8}px`;
    box.style.maxHeight = `${Math.max(120, at.top - 16)}px`;
    box.style.left = `${Math.max(8, Math.min(at.right - box.offsetWidth, innerWidth - box.offsetWidth - 8))}px`;
  };
  useEffect(() => {
    const outside = (event: PointerEvent) => {
      if (!ref.current?.contains(event.target as Node)) ref.current?.removeAttribute('open');
    };
    const escape = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && ref.current?.open) {
        ref.current.removeAttribute('open');
        ref.current.querySelector('summary')?.focus();
      }
    };
    const resized = () => { if (!up) ref.current?.removeAttribute('open'); };
    document.addEventListener('pointerdown', outside);
    document.addEventListener('keydown', escape);
    window.addEventListener('resize', resized);
    return () => {
      document.removeEventListener('pointerdown', outside);
      document.removeEventListener('keydown', escape);
      window.removeEventListener('resize', resized);
    };
  }, [up]);
  return (
    <details ref={ref} onToggle={place} className="relative shrink-0">
      <summary
        aria-label={label}
        title={label}
        className="flex cursor-pointer list-none items-center gap-1 rounded-lg px-2 py-1.5 text-xs font-bold hover:bg-ink/10 [&::-webkit-details-marker]:hidden"
      >
        {compact ? (
          <Ellipsis aria-hidden className="size-4" />
        ) : (
          <>
            {Icon ? <Icon aria-hidden className={`size-4 ${tight ? '@min-[68rem]/top:hidden' : ''}`} /> : null}{tight ? <span className="@max-[68rem]/top:hidden">{label}</span> : label}
            <ChevronDown aria-hidden className="size-3" />
          </>
        )}
      </summary>
      <div
        ref={panel}
        popover={up ? undefined : 'manual'}
        onClick={(event) => {
          if (closeOnAction && (event.target as Element).closest('button')) {
            ref.current?.removeAttribute('open');
            ref.current?.querySelector('summary')?.focus();
          }
        }}
        className={`${up ? 'fixed flex' : 'fixed inset-auto m-0 [&:popover-open]:flex'} z-50 max-h-[70dvh] ${compact ? 'w-48' : 'w-72'} flex-col gap-2 overflow-y-auto rounded-xl border border-ink/10 bg-surface p-3 text-sm text-ink shadow-xl`}
      >
        {children}
      </div>
    </details>
  );
}
