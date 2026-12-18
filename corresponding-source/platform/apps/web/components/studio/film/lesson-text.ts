/**
 * Words of the E-Learning screens (EL1–EL3) in German and English. They follow the browser's language: a German
 * browser gets German. The rest of the studio is still English; translating all of it is separate work.
 */
export type LessonLang = 'de' | 'en';
export const lessonLang = (): LessonLang => (typeof navigator !== 'undefined' && /^de\b/i.test(navigator.language) ? 'de' : 'en');

const WORDS = {
  newLesson: { de: 'Neue Unterrichtseinheit', en: 'New lesson' },
  lookLine: { de: 'Look: {look} · alles später in den Film-Einstellungen änderbar', en: 'Look: {look} · you can change everything later in Film settings' },
  subject: { de: 'Fach', en: 'Subject' },
  otherSubject: { de: 'Name des Fachs', en: 'Subject name' },
  school: { de: 'Schulart', en: 'School type' },
  grade: { de: 'Schulstufe', en: 'Grade' },
  topic: { de: 'Thema', en: 'Topic' },
  topicHint: { de: 'z. B. Brüche im Alltag', en: 'e.g. Fractions in everyday life' },
  goals: { de: 'Lehrplanbezug', en: 'Curriculum goals' },
  goalsHint: { de: 'Ein Ziel pro Zeile, aus dem Lehrplan übernommen (höchstens 8). Die KI plant nur zu diesen Zielen.', en: 'One goal per line, taken from the curriculum (at most 8). The AI plans only to these goals.' },
  languages: { de: 'Sprachen (Untertitel)', en: 'Languages (captions)' },
  length: { de: 'Länge', en: 'Length' },
  minutes: { de: '{n} Min.', en: '{n} min' },
  course: { de: 'Teil eines Kurses', en: 'Part of a course' },
  courseHint: { de: 'Name des Kurses (leer lassen: keiner)', en: 'Course name (leave empty for none)' },
  protection: { de: 'Kinderschutz ist immer an.', en: 'Child protection is always on.' },
  protectionText: { de: 'Bilder, Stimmen und Texte werden für Kinder dieser Schulstufe geprüft. Keine Namen oder Fotos von Schülerinnen und Schülern verwenden.', en: 'Pictures, voices and text are checked for children of this grade. Do not use names or photos of pupils.' },
  aiCheck: { de: 'KI-Inhalte müssen von der Lehrkraft geprüft werden, bevor sie im Unterricht verwendet werden.', en: 'AI content must be checked by the teacher before it is used in class.' },
  cancel: { de: 'Abbrechen', en: 'Cancel' },
  plan: { de: 'Einheit planen', en: 'Plan the lesson' },
  example: { de: 'Beispiel öffnen', en: 'Open the example' },
  exampleHint: { de: 'Öffnet die fertige Beispiel-Einheit dieses Looks, ohne Ihre Angaben.', en: 'Opens this look\'s ready example lesson, without your details.' },
  needTopic: { de: 'Bitte ein Thema eingeben.', en: 'Please enter a topic.' },
  needSubject: { de: 'Bitte den Namen des Fachs eingeben.', en: 'Please enter the subject name.' },
  // Lesson panel (EL3)
  lessonPanel: { de: 'Unterrichtseinheit', en: 'Lesson' },
  noLesson: { de: 'Dieser Film hat noch keine Unterrichtseinheit. Beschreiben Sie sie, dann wird jeder Teil eine Szene.', en: 'This film has no lesson yet. Describe it, and each part becomes a scene.' },
  checkedOf: { de: '{c} von {t} Teilen geprüft.', en: '{c} of {t} parts checked.' },
  checkNote: { de: 'Bitte jeden Teil ansehen und als geprüft markieren, bevor Sie ihn im Unterricht zeigen.', en: 'Please look at each part and mark it checked before you show it in class.' },
  allChecked: { de: 'Alle Teile geprüft.', en: 'All parts checked.' },
  parts: { de: 'Ablauf der Einheit', en: 'Lesson parts' },
  checked: { de: 'Geprüft', en: 'Checked' },
  notChecked: { de: 'Noch nicht geprüft', en: 'Not checked yet' },
  markChecked: { de: 'Als geprüft markieren', en: 'Mark checked' },
  markUnchecked: { de: 'Nicht mehr geprüft', en: 'Mark not checked' },
  partText: { de: 'Inhalt', en: 'Content' },
  partTitle: { de: 'Titel', en: 'Title' },
  question: { de: 'Frage', en: 'Question' },
  answer: { de: 'Antwort', en: 'Answer' },
  pause: { de: 'Pause (Sekunden)', en: 'Pause (seconds)' },
  quizNote: { de: 'Das Video stellt die Frage, wartet und zeigt die Antwort. Es sammelt keine Antworten und vergibt keine Noten.', en: 'The video asks, waits and shows the answer. It collects no answers and gives no marks.' },
  moveUp: { de: 'Nach oben', en: 'Move up' },
  moveDown: { de: 'Nach unten', en: 'Move down' },
  remove: { de: 'Entfernen', en: 'Remove' },
  addPart: { de: 'Teil hinzufügen', en: 'Add a part' },
  share: { de: 'Export und Teilen', en: 'Export and sharing' },
  shareNote: { de: 'Offene Bildungsressource (OER): andere Lehrkräfte dürfen die Einheit für die Schule verwenden und weitergeben.', en: 'Open educational resource (OER): other teachers may use and pass on the lesson for school.' },
  classNote: { de: 'Nur für die eigene Klasse: nicht zum Weitergeben.', en: 'Only for your own class: not to be passed on.' },
  author: { de: 'Urheber (Name der Lehrkraft)', en: 'Author (teacher\'s name)' },
  terms: { de: 'Gezeigte Begriffe', en: 'Shown terms' },
  termsHint: { de: 'Begriff eingeben und Enter drücken', en: 'Type a term and press Enter' },
  sources: { de: 'Quellen', en: 'Sources' },
  sourcesHint: { de: 'Buch, Seite oder Lehrplanzeile, dann Enter', en: 'Book, page or curriculum line, then Enter' },
  removeItem: { de: '{x} entfernen', en: 'Remove {x}' },
  revise: { de: 'Mit KI überarbeiten', en: 'Revise with AI' },
  reviseHint: { de: 'Was soll sich ändern? z. B. einfacher erklären', en: 'What should change? e.g. explain it more simply' },
  reviseSend: { de: 'Anfrage senden', en: 'Send request' },
  reviseOpen: { de: 'Wartet auf die KI: „{x}“', en: 'Waiting for the AI: “{x}”' },
  reviseNote: { de: 'Die verbundene KI überarbeitet nur diesen Teil, zu den Lehrplanzielen. Danach prüfen Sie ihn wieder.', en: 'The connected AI reworks only this part, to the curriculum goals. Then you check it again.' },
  reviseCancel: { de: 'Anfrage zurücknehmen', en: 'Take back the request' },
  unchecked: { de: '{n} Teile sind noch nicht geprüft. Trotzdem exportieren?', en: '{n} parts are not checked yet. Export anyway?' },
} as const;

export type LessonWord = keyof typeof WORDS;
/** A word in the lesson language, with `{name}` filled in. */
export function lt(word: LessonWord, lang: LessonLang, fill: Record<string, string | number> = {}): string {
  return WORDS[word][lang].replace(/\{(\w+)\}/g, (_, k: string) => String(fill[k] ?? ''));
}
