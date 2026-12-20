import { z } from 'zod';

/** A look id: lower-case words joined by dashes; '' means no look chosen. */
export const LookId = z.string().max(40).regex(/^(?:[a-z0-9]+(?:-[a-z0-9]+)*)?$/, 'A look id is lower-case words joined by dashes.');
export type LookId = z.infer<typeof LookId>;

export const LOOK_GROUPS = ['film', 'motion', 'cartoon', 'anime', 'screen', 'elearning'] as const;
export type LookGroup = (typeof LOOK_GROUPS)[number];
export interface FilmLook { id: string; group: LookGroup; name: string; }

/**
 * The looks a film can start from, grouped as in New film: film (explainers), motion (product and brand),
 * cartoon and anime (drawn stories), screen (from a screen recording), elearning (lessons made by teachers, EL1). All are our own: none imitates a studio, series, channel or artist.
 */
export const FILM_LOOKS: readonly FilmLook[] = [
  { id: 'clean-explainer', group: 'film', name: 'Clean explainer' },
  { id: 'line-sketch', group: 'film', name: 'Line sketch' },
  { id: 'paper-cut', group: 'film', name: 'Paper cut' },
  { id: 'flat-science', group: 'film', name: 'Flat science' },
  { id: 'halftone-map', group: 'film', name: 'Halftone map' },
  { id: 'desktop-stick', group: 'film', name: 'Desktop stick figure' },
  { id: '3d-math', group: 'film', name: '3D math' },
  { id: '3d-globe', group: 'film', name: '3D globe' },
  { id: 'dark-dossier', group: 'film', name: 'Dark dossier' },
  { id: '3d-isometric', group: 'film', name: '3D isometric' },
  { id: '3d-cutaway', group: 'film', name: '3D cutaway' },
  { id: '3d-scale', group: 'film', name: '3D scale' },
  { id: 'cinematic-hero', group: 'motion', name: 'Cinematic hero' },
  { id: 'liquid-glass', group: 'motion', name: 'Liquid glass' },
  { id: 'dark-precision', group: 'motion', name: 'Dark precision' },
  { id: 'glass-object', group: 'motion', name: 'Glass object' },
  { id: 'floating-island', group: 'motion', name: 'Floating island' },
  { id: 'pastel-splash', group: 'motion', name: 'Pastel splash' },
  { id: 'mono-editorial', group: 'motion', name: 'Mono editorial' },
  { id: 'depth-walk', group: 'motion', name: 'Depth walk' },
  { id: 'screen-dive', group: 'motion', name: 'Screen dive' },
  { id: 'particle-logo', group: 'motion', name: 'Particle logo' },
  { id: 'tactile-shelf', group: 'motion', name: 'Tactile shelf' },
  { id: 'fog-light', group: 'motion', name: 'Fog light' },
  { id: 'air-stack', group: 'motion', name: 'Air stack' },
  { id: 'summit-cloak', group: 'motion', name: 'Summit cloak' },
  { id: 'roman-light', group: 'motion', name: 'Roman light' },
  { id: 'orbital-flight', group: 'motion', name: 'Orbital flight' },
  { id: 'exploded-phone', group: 'motion', name: 'Exploded phone' },
  { id: 'chibi', group: 'cartoon', name: 'Chibi' },
  { id: 'rubber-hose', group: 'cartoon', name: 'Rubber hose' },
  { id: 'flat-tv', group: 'cartoon', name: 'Flat TV cartoon' },
  { id: 'toy-3d', group: 'cartoon', name: 'Toy 3D' },
  { id: 'clay', group: 'cartoon', name: 'Clay' },
  { id: 'paper-puppet', group: 'cartoon', name: 'Paper puppet' },
  { id: 'storybook', group: 'cartoon', name: 'Storybook' },
  { id: 'manga-panels', group: 'cartoon', name: 'Manga panels' },
  { id: 'shadow-theatre', group: 'cartoon', name: 'Shadow theatre' },
  { id: 'doodle', group: 'cartoon', name: 'Doodle' },
  { id: 'pixel-cartoon', group: 'cartoon', name: 'Pixel cartoon' },
  { id: 'anime-cel', group: 'cartoon', name: 'Anime cel' },
  { id: 'anime-adventure', group: 'anime', name: 'Adventure anime' },
  { id: 'anime-battle', group: 'anime', name: 'Battle anime' },
  { id: 'anime-fantasy', group: 'anime', name: 'Fantasy anime' },
  { id: 'anime-mecha', group: 'anime', name: 'Mecha anime' },
  { id: 'anime-sports', group: 'anime', name: 'Sports anime' },
  { id: 'anime-slice-of-life', group: 'anime', name: 'Slice of life' },
  { id: 'anime-romance', group: 'anime', name: 'Romance anime' },
  { id: 'anime-thriller', group: 'anime', name: 'Dark thriller anime' },
  // Screen films (FL7): made from a page recorded in Girru; the size follows the recording.
  { id: 'screen-app-tutorial', group: 'screen', name: 'App tutorial' },
  { id: 'screen-website-tour', group: 'screen', name: 'Website tour' },
  { id: 'screen-short-post', group: 'screen', name: 'Short post' },
  { id: 'learn-lesson', group: 'elearning', name: 'Lesson explainer' },
  { id: 'learn-whiteboard', group: 'elearning', name: 'Whiteboard explainer' },
  { id: 'learn-course-episode', group: 'elearning', name: 'Course episode' },
  { id: 'learn-short-clip', group: 'elearning', name: 'Short learning clip' },
  { id: 'learn-quiz', group: 'elearning', name: 'Quiz video' },
  { id: 'learn-language', group: 'elearning', name: 'Language lesson' },
  { id: 'learn-step-by-step', group: 'elearning', name: 'Step by step' },
];

/** The look with this id, or undefined for none or an unknown id. */
export const filmLook = (id: string | undefined): FilmLook | undefined => (id ? FILM_LOOKS.find((look) => look.id === id) : undefined);
