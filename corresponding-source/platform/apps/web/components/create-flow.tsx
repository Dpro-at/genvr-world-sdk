'use client';

import { supportsWorldStarter, defaultPlaySettings, type PlaySettings } from '@genvr/contracts';
import type { FilmLook } from '@genvr/film';
import { ArrowLeft, Clapperboard, Gamepad2, Radio, Sprout } from 'lucide-react';
import { useState } from 'react';
import { FilmLookPicker } from './film-look-picker';
import { NewLessonDialog, type LessonSetup } from './new-lesson-dialog';
import { PlaySettingsPicker } from './play-settings';
import { Badge, ErrorNote, Page } from './ui-content';
import { STYLE_CARDS, styleName, type StyleId } from '../lib/styles';
import { WORLD_KIND_CARDS, type WorldKind } from '../lib/world-kinds';

/**
 * Development mode: creating a place asks for the style (docs/CREATOR-FLOW.md) and, with sensible
 * defaults already chosen, how it is played (P9-15). A Realistic place then asks which kind of
 * starter world it begins as. Every ready style offers a small library garden or no placed items;
 * Realistic also keeps its existing generated world kinds.
 */
export interface CreationOptions { style: StyleId; worldKind: WorldKind | 'small'; play: PlaySettings }

export function CreateFlow({ onCreate, onCreateFilm, onImport, onLive, startInFilms = false }: {
  onLive?: () => void; startInFilms?: boolean;
  onCreate: (options: CreationOptions) => Promise<void>;
  /** Board FL3: with it the page has a Games | Films switch; Films opens the picked look's example film (empty when none is installed). */
  onCreateFilm?: (look: FilmLook, lesson?: LessonSetup) => Promise<void>;
  onImport: () => void;
}) {
  const [making, setMaking] = useState<'games' | 'films'>(startInFilms ? 'films' : 'games');
  const [busyLook, setBusyLook] = useState<string | null>(null);
  /** Board EL2: an E-Learning look first asks what the lesson is for. */
  const [lessonLook, setLessonLook] = useState<FilmLook | null>(null);
  const [busy, setBusy] = useState<StyleId | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [play, setPlay] = useState<PlaySettings>(() => defaultPlaySettings());
  const [choosingStyle, setChoosingStyle] = useState<StyleId | null>(null);
  const [busyKind, setBusyKind] = useState<WorldKind | 'small' | null>(null);

  const create = async (style: StyleId, worldKind: WorldKind | 'small') => {
    setBusy(style);
    setBusyKind(worldKind ?? null);
    setError(null);
    try {
      await onCreate({ style, worldKind, play });
    } catch (error) {
      setError(error instanceof Error ? error.message : 'Could not create this place.');
    } finally {
      setBusy(null);
      setBusyKind(null);
    }
  };

  /** E-Learning: "Plan" makes a fresh lesson from the teacher's setup; "Open the example" opens the look's example as it is. */
  const createFilm = async (look: FilmLook, lesson?: LessonSetup, openExample = false) => {
    if (!onCreateFilm) return;
    if (look.group === 'elearning' && !lesson && !openExample) { setError(null); setLessonLook(look); return; }
    setBusyLook(look.id);
    setError(null);
    try {
      await onCreateFilm(look, lesson);
      setLessonLook(null);
    } catch (error) {
      setError(error instanceof Error ? error.message : 'Could not start this film.');
    } finally {
      setBusyLook(null);
    }
  };
  const switcher = onCreateFilm ? (
    <div role="tablist" aria-label="What are you making" className="mb-6 inline-flex gap-1 rounded-full bg-surface p-1 ring-1 ring-ink/10">
      {([['games', 'Games', Gamepad2], ['films', 'Films', Clapperboard]] as const).map(([id, name, Icon]) => (
        <button
          key={id}
          type="button"
          role="tab"
          aria-selected={making === id}
          disabled={busy !== null || busyLook !== null}
          onClick={() => { setError(null); setMaking(id); }}
          className={`inline-flex items-center gap-1.5 rounded-full px-4 py-1.5 text-sm font-bold transition disabled:opacity-50 ${making === id ? 'bg-ink text-paper' : 'text-ink/70 hover:text-ink'}`}
        >
          <Icon className="size-4" aria-hidden />
          {name}
        </button>
      ))}
      {onLive && <button type="button" role="tab" aria-selected={false} disabled={busy !== null || busyLook !== null} onClick={onLive} className="inline-flex items-center gap-1.5 rounded-full px-4 py-1.5 text-sm font-bold text-ink/70 hover:text-ink"><Radio className="size-4" />Live</button>}
    </div>
  ) : null;

  if (onCreateFilm && making === 'films')
    return (
      <Page title="Pick a style">
        <p className="-mt-4 mb-6 text-ink/60">
          Your new film opens with this look's example, ready to edit, and stays private (it starts empty if the example is not installed). Its look is saved in Film settings, and you can change it later.
        </p>
        {switcher}
        <FilmLookPicker busy={busyLook} onPick={(look) => void createFilm(look)} />
        {lessonLook ? <NewLessonDialog look={lessonLook} busy={busyLook !== null} onCancel={() => setLessonLook(null)} onPlan={(setup) => void createFilm(lessonLook, setup)} onExample={() => void createFilm(lessonLook, undefined, true)} error={error} /> : null}
        <div className="mt-6">
          <ErrorNote message={error} />
        </div>
      </Page>
    );

  if (choosingStyle)
    return (
      <Page title={`${styleName(choosingStyle)} world`}>
        <p className="-mt-4 mb-8 text-ink/60">
          Start with a small garden made from our library in your chosen style, or build from scratch. Your
          place stays private. You can move, change, or remove every item later.
        </p>
        <div className="grid gap-4 sm:grid-cols-2">
          {[
            {
              id: 'small' as const,
              name: 'Small starter',
              description:
                'A small open garden with trees, rocks, benches, and flowers. Room for your own ideas.',
              Icon: Sprout,
            },
            ...WORLD_KIND_CARDS.filter((card) => supportsWorldStarter(choosingStyle, card.id)).map(
              (card) =>
                card.id === 'empty'
                  ? {
                      ...card,
                      description:
                        choosingStyle === 'voxel'
                          ? 'Generated cube terrain with no placed items. Build everything yourself.'
                          : 'Flat ground with no placed items. Build everything yourself.',
                    }
                  : card,
            ),
          ].map((card) => (
            <button
              key={card.id}
              type="button"
              disabled={busy !== null}
              onClick={() => void create(choosingStyle, card.id)}
              className="group overflow-hidden rounded-[var(--radius-card)] bg-surface text-left shadow-sm ring-1 ring-ink/5 transition hover:-translate-y-1 hover:shadow-lg disabled:pointer-events-none disabled:opacity-50"
            >
              <div className="flex aspect-[16/7] w-full items-center justify-center bg-ink/5 text-ink/70">
                <card.Icon className="size-16" aria-hidden strokeWidth={1.5} />
              </div>
              <div className="flex items-start justify-between gap-3 p-5">
                <div>
                  <h2 className="text-xl font-extrabold">{card.name}</h2>
                  <p className="text-sm text-ink/60">{card.description}</p>
                </div>
                {busyKind === card.id ? <Badge tone="good">Creating…</Badge> : null}
              </div>
            </button>
          ))}
        </div>
        <button
          type="button"
          disabled={busy !== null}
          onClick={() => {
            setError(null);
            setChoosingStyle(null);
          }}
          className="mt-6 inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-sm font-bold text-ink/70 hover:bg-ink/5 hover:text-ink disabled:opacity-50"
        >
          <ArrowLeft className="size-4" aria-hidden />
          Back to styles
        </button>
        <div className="mt-6">
          <ErrorNote message={error} />
        </div>
      </Page>
    );

  return (
    <Page title="Pick a style">
      <p className="-mt-4 mb-8 text-ink/60">
        Your new place starts private. You can name it and invite friends later.
      </p>
      {switcher}
      <section className="mb-8 rounded-[var(--radius-card)] bg-surface p-5 ring-1 ring-ink/5">
        <h2 className="mb-1 text-lg font-extrabold">How it is played</h2>
        <p className="mb-4 text-sm text-ink/60">
          Choose first, then pick a style. You can change this later in the place settings.
        </p>
        <PlaySettingsPicker value={play} onChange={setPlay} disabled={busy !== null} />
      </section>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {[
          ...STYLE_CARDS.filter(card => card.ready).map((card) => ({
            ...card,
            pick: () => {
              setError(null);
              setChoosingStyle(card.id);
            },
          })),
        ].map((card) => (
          <button
            key={card.id}
            type="button"
            disabled={!card.ready || busy !== null}
            onClick={card.pick}
            className="group overflow-hidden rounded-[var(--radius-card)] bg-surface text-left shadow-sm ring-1 ring-ink/5 transition hover:-translate-y-1 hover:shadow-lg disabled:pointer-events-none disabled:opacity-50"
          >
            {/* The same lake scene in every look, so the cards differ only in style (P9-17). */}
            <img
              src={card.image}
              alt=""
              width={512}
              height={512}
              sizes="(max-width: 639px) 100vw, (max-width: 1023px) 50vw, 33vw"
              className="aspect-[4/3] w-full object-cover"
            />
            <div className="flex items-start justify-between gap-3 p-5">
              <div>
                <h2 className="text-xl font-extrabold">{card.name}</h2>
                <p className="text-sm text-ink/60">{card.description}</p>
              </div>
              {card.ready ? (
                busy === card.id ? (
                  <Badge tone="good">Creating…</Badge>
                ) : null
              ) : (
                <Badge>Soon</Badge>
              )}
            </div>
          </button>
        ))}
      </div>
      <div className="mt-6">
        <ErrorNote message={error} />
        <button type="button" onClick={onImport} className="mt-4 rounded-lg border border-ink/20 px-4 py-2 font-bold">Import a saved world</button>
      </div>
    </Page>
  );
}
