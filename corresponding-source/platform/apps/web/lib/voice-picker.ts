// Board A16/A16c/A16d: the Voice tab's list as a picker of a host's voice library, with a real language filter.
import type { StudioVoice } from './studio-host';

/** A voice's base language: region does not matter (ar-EG counts as Arabic). */
export const baseLanguage = (code?: string) => (code ?? '').trim().toLowerCase().split(/[-_]/)[0] ?? '';
export const languageName = (code: string) => { try { return new Intl.DisplayNames(['en'], { type: 'language' }).of(code) ?? code; } catch { return code; } };
/** A16d: the three tabs, the same words as Girru › Settings › Voice. */
export const VOICE_TABS = ['mine', 'ready', 'examples'] as const;
export type VoiceTab = typeof VOICE_TABS[number];
export const voiceTab = (v: StudioVoice): VoiceTab => v.kind === 'example' ? 'examples' : v.kind === 'ready' ? 'ready' : v.kind === 'mine' ? 'mine' : v.ready ? 'ready' : 'mine';
/** Voices shown for a language choice ('all' or a base language) and a search text, per tab. */
export function voiceTabs(voices: readonly StudioVoice[], lang: string, query: string): Record<VoiceTab, StudioVoice[]> {
  const q = query.trim().toLowerCase();
  const shown = voices.filter((v) => (lang === 'all' || baseLanguage(v.language) === lang) && (!q || `${v.name} ${v.language ? languageName(baseLanguage(v.language)) : ''}`.toLowerCase().includes(q)));
  return { mine: shown.filter((v) => voiceTab(v) === 'mine'), ready: shown.filter((v) => voiceTab(v) === 'ready'), examples: shown.filter((v) => voiceTab(v) === 'examples') };
}
/** The languages that have voices, with their counts, for the language filter. */
export function voiceLanguages(voices: readonly StudioVoice[]) {
  const counts = new Map<string, number>(); for (const v of voices) { const b = baseLanguage(v.language); if (b) counts.set(b, (counts.get(b) ?? 0) + 1); }
  return [...counts].sort((a, b) => languageName(a[0]).localeCompare(languageName(b[0])));
}

