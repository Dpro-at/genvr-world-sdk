// Board A16/A16c: the Voice tab's list as a picker of a host's voice library, with a real language filter.
import type { StudioVoice } from './studio-host';

/** A voice's base language: region does not matter (ar-EG counts as Arabic). */
export const baseLanguage = (code?: string) => (code ?? '').trim().toLowerCase().split(/[-_]/)[0] ?? '';
export const languageName = (code: string) => { try { return new Intl.DisplayNames(['en'], { type: 'language' }).of(code) ?? code; } catch { return code; } };
/** Voices shown for a language choice ('all' or a base language) and a search text, in My voices / Ready voices. */
export function voiceGroups(voices: readonly StudioVoice[], lang: string, query: string) {
  const q = query.trim().toLowerCase();
  const shown = voices.filter((v) => (lang === 'all' || baseLanguage(v.language) === lang) && (!q || `${v.name} ${v.language ? languageName(baseLanguage(v.language)) : ''}`.toLowerCase().includes(q)));
  return { mine: shown.filter((v) => !v.ready), ready: shown.filter((v) => v.ready) };
}
/** The languages that have voices, with their counts, for the language filter. */
export function voiceLanguages(voices: readonly StudioVoice[]) {
  const counts = new Map<string, number>(); for (const v of voices) { const b = baseLanguage(v.language); if (b) counts.set(b, (counts.get(b) ?? 0) + 1); }
  return [...counts].sort((a, b) => languageName(a[0]).localeCompare(languageName(b[0])));
}

