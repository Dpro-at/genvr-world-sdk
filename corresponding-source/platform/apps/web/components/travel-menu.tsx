'use client';

import type { TravelIcon } from '@genvr/contracts';
import type { GenvrRuntime, TravelPlace, TravelStation } from '@genvr/runtime';
import { Bell, BookOpen, ChartColumn, Clapperboard, Code, Coins, Crown, Database, FlaskConical, HeartPulse, Headset, MapPin, Megaphone, Palette, Scale, Server, Settings, Shield, Table2, Users, Utensils, X, type LucideIcon } from 'lucide-react';
import { useEffect, useRef, useState, type RefObject } from 'react';
import { PAD } from '../lib/controls';
import { useGamepadButtons } from '../lib/gamepad';

export const TRAVEL_PICTURES: Record<TravelIcon, LucideIcon> = {
  pin: MapPin, code: Code, megaphone: Megaphone, chart: ChartColumn, headset: Headset, coins: Coins, shield: Shield, gear: Settings, people: Users, flask: FlaskConical, palette: Palette,
  scale: Scale, server: Server, database: Database, book: BookOpen, film: Clapperboard, heart: HeartPulse, food: Utensils, crown: Crown, table: Table2, bell: Bell,
};

/** Standing at a board or slide while playing: E (or Y) opens the list of places, a choice takes the player there. */
export function TravelMenu({ runtime }: { runtime: RefObject<GenvrRuntime | null> }) {
  const [station, setStation] = useState<TravelStation | null>(null);
  const [places, setPlaces] = useState<TravelPlace[] | null>(null);
  const first = useRef<HTMLButtonElement>(null), open = places !== null;
  useEffect(() => {
    if (open) return;
    const timer = setInterval(() => {
      const next = runtime.current?.travelStation?.() ?? null;
      setStation((now) => (now?.id === next?.id ? now : next));
    }, 150);
    return () => clearInterval(timer);
  }, [open, runtime]);
  const show = () => { const rows = station ? runtime.current?.travelPlaces() : null; if (rows?.length) setPlaces(rows); };
  const go = (place: TravelPlace) => { setPlaces(null); setStation(null); runtime.current?.travelTo(place.id); };
  useEffect(() => {
    const world = runtime.current;
    if (!open || !world) return;
    world.setControlsEnabled(false);
    first.current?.focus();
    return () => world.setControlsEnabled(true);
  }, [open, runtime]);
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.target instanceof HTMLInputElement || event.target instanceof HTMLTextAreaElement || event.metaKey || event.ctrlKey || event.altKey) return;
      if (event.code === 'Escape' && open) { event.preventDefault(); event.stopPropagation(); setPlaces(null); }
      else if (event.code === 'KeyE' && !event.repeat) { if (open) setPlaces(null); else show(); }
      else if (open && event.code.startsWith('Arrow')) {
        const all = [...document.querySelectorAll<HTMLButtonElement>('[data-travel-place]')], at = all.indexOf(document.activeElement as HTMLButtonElement);
        // The list's own column count, so up and down follow what is on screen.
        const wide = Math.max(1, all.filter((b) => b.offsetTop === all[0]?.offsetTop).length);
        const next = at + ({ ArrowRight: 1, ArrowLeft: -1, ArrowDown: wide, ArrowUp: -wide }[event.code] ?? 0);
        event.preventDefault();
        all[Math.min(all.length - 1, Math.max(0, next))]?.focus();
      }
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  });
  // The Y button, the same one that gets on and off a ride.
  useGamepadButtons((button) => { if (button === PAD.respawn && !open) show(); });
  if (!station) return null;
  if (!open)
    return (
      <button type="button" onClick={show} className="pointer-events-auto absolute bottom-20 left-1/2 z-20 flex min-h-11 -translate-x-1/2 items-center gap-2 rounded-lg bg-surface/95 px-4 font-bold shadow-lg ring-1 ring-ink/15">
        <kbd className="rounded bg-ink px-2 py-0.5 text-xs text-on-brand">E</kbd>{station.use === 'slide' ? 'Slide to…' : 'Go to…'}
      </button>
    );
  return (
    <div className="pointer-events-auto absolute inset-0 z-40 grid place-items-center p-4" onClick={() => setPlaces(null)}>
      <section role="dialog" aria-label="Where do you want to go?" onClick={(event) => event.stopPropagation()} className="flex max-h-full w-full max-w-3xl flex-col rounded-2xl bg-surface p-4 shadow-2xl ring-1 ring-ink/15">
        <header className="mb-3 flex items-center justify-between"><h2 className="text-lg font-black">Where do you want to go?</h2>
          <button type="button" aria-label="Close" title="Close (Esc)" onClick={() => setPlaces(null)} className="grid size-9 place-items-center rounded-lg hover:bg-ink/10"><X className="size-4" aria-hidden /></button></header>
        <div className="grid min-h-0 grid-cols-[repeat(auto-fill,minmax(8.5rem,1fr))] gap-2 overflow-y-auto p-1">
          {places.map((place, i) => {
            const Picture = TRAVEL_PICTURES[place.icon];
            return (
              <button key={place.id} ref={i ? undefined : first} data-travel-place type="button" onClick={() => go(place)} className="flex min-h-20 flex-col items-center justify-center gap-1 rounded-xl bg-paper p-2 text-center text-sm font-bold hover:bg-ink/10 focus:outline-none focus-visible:ring-2 focus-visible:ring-ink">
                <Picture className="size-6" aria-hidden />{place.name}{place.note ? <span className="text-xs font-medium text-ink/60">{place.note}</span> : null}
              </button>
            );
          })}
        </div>
      </section>
    </div>
  );
}
