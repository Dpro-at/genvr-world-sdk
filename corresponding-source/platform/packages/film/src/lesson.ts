import { z } from 'zod';

/**
 * E-Learning films (boards EL1–EL3): a lesson made by a teacher. The film keeps what the lesson is for (subject, school
 * type, grade, topic, curriculum goals) and its parts in order. Each part is one scene of the film. A part made or
 * changed by AI counts as not checked until the teacher marks it checked; only the teacher can do that (the command is
 * owner-only, so an agent never marks its own work). A quiz shows a question, pauses and shows the answer: it collects
 * no answers and gives no marks.
 */

/** Austrian school types with the school grades (Schulstufen) they teach. */
export const SCHOOL_TYPES = [
  { id: 'vs', de: 'Volksschule', en: 'Primary school', grades: [1, 2, 3, 4] },
  { id: 'ms', de: 'Mittelschule (MS)', en: 'Middle school (MS)', grades: [5, 6, 7, 8] },
  { id: 'ahs-u', de: 'AHS-Unterstufe', en: 'AHS lower level', grades: [5, 6, 7, 8] },
  { id: 'ahs-o', de: 'AHS-Oberstufe', en: 'AHS upper level', grades: [9, 10, 11, 12] },
  { id: 'pts', de: 'Polytechnische Schule', en: 'Pre-vocational school', grades: [9] },
  { id: 'bs', de: 'Berufsschule', en: 'Vocational school', grades: [10, 11, 12, 13] },
  { id: 'bhs', de: 'BHS (HTL, HAK, HLW …)', en: 'BHS (higher vocational)', grades: [9, 10, 11, 12, 13] },
] as const;
export type SchoolType = (typeof SCHOOL_TYPES)[number]['id'];
export const SchoolTypeId = z.enum(SCHOOL_TYPES.map((s) => s.id) as [SchoolType, ...SchoolType[]]);

/**
 * Common subjects. The teacher can also type another subject. The curriculum goals are written or pasted by the
 * teacher for now; loading them from the published curricula is a later step.
 */
export const SUBJECTS = [
  { id: 'mathematik', de: 'Mathematik', en: 'Mathematics' },
  { id: 'deutsch', de: 'Deutsch', en: 'German' },
  { id: 'englisch', de: 'Englisch', en: 'English' },
  { id: 'sachunterricht', de: 'Sachunterricht', en: 'General studies' },
  { id: 'biologie', de: 'Biologie und Umweltbildung', en: 'Biology and environment' },
  { id: 'physik', de: 'Physik', en: 'Physics' },
  { id: 'chemie', de: 'Chemie', en: 'Chemistry' },
  { id: 'geschichte', de: 'Geschichte und Politische Bildung', en: 'History and civics' },
  { id: 'geographie', de: 'Geographie und wirtschaftliche Bildung', en: 'Geography and economics' },
  { id: 'digitale-grundbildung', de: 'Digitale Grundbildung', en: 'Digital basics' },
  { id: 'informatik', de: 'Informatik', en: 'Computer science' },
  { id: 'musik', de: 'Musik', en: 'Music' },
  { id: 'kunst', de: 'Kunst und Gestaltung', en: 'Art and design' },
  { id: 'sport', de: 'Bewegung und Sport', en: 'Physical education' },
  { id: 'other', de: 'Anderes Fach', en: 'Other subject' },
] as const;
export type SubjectId = (typeof SUBJECTS)[number]['id'];
export const SubjectIdSchema = z.enum(SUBJECTS.map((s) => s.id) as [SubjectId, ...SubjectId[]]);

export const LESSON_PART_KINDS = ['intro', 'explain', 'terms', 'example', 'quiz', 'word', 'step', 'task', 'recap'] as const;
export type LessonPartKind = (typeof LESSON_PART_KINDS)[number];
/** Part names as the teacher sees them. */
export const PART_NAMES: Record<LessonPartKind, { de: string; en: string }> = {
  intro: { de: 'Einstieg', en: 'Intro' }, explain: { de: 'Erklärung', en: 'Explanation' }, terms: { de: 'Begriffe', en: 'Key terms' },
  example: { de: 'Beispiel', en: 'Example' }, quiz: { de: 'Quiz', en: 'Quiz' }, word: { de: 'Wort', en: 'Word' },
  step: { de: 'Schritt', en: 'Step' }, task: { de: 'Aufgabe', en: 'Task' }, recap: { de: 'Zusammenfassung', en: 'Recap' },
};

/** The parts each E-Learning look starts with (EL3). */
export const LOOK_PARTS: Record<string, LessonPartKind[]> = {
  'learn-lesson': ['intro', 'explain', 'terms', 'example', 'recap'],
  'learn-whiteboard': ['intro', 'explain', 'example', 'recap'],
  'learn-course-episode': ['intro', 'explain', 'terms', 'quiz', 'recap'],
  'learn-short-clip': ['explain', 'recap'],
  'learn-quiz': ['intro', 'quiz', 'quiz', 'quiz', 'recap'],
  'learn-language': ['intro', 'word', 'word', 'word', 'quiz', 'recap'],
  'learn-step-by-step': ['intro', 'step', 'step', 'step', 'recap'],
};
export const DEFAULT_LESSON_PARTS: LessonPartKind[] = ['intro', 'explain', 'recap'];

export const LESSON_LIMITS = { parts: 30, goals: 8, terms: 12, sources: 8 } as const;

export const LessonQuiz = z.object({
  question: z.string().max(300), answer: z.string().max(300),
  /** Seconds the video waits between question and answer. */
  pause: z.number().int().min(1).max(30),
}).strict();
export type LessonQuiz = z.infer<typeof LessonQuiz>;

export const LessonPart = z.object({
  id: z.string().min(1).max(120), kind: z.enum(LESSON_PART_KINDS),
  title: z.string().min(1).max(60), text: z.string().max(1000),
  /** The film scene this part is (made with the part). */
  scene: z.string().min(1).max(120).optional(),
  /** Marked checked by the teacher; any change to the part makes it unchecked again. */
  checked: z.boolean(),
  quiz: LessonQuiz.optional(),
  /** Key terms shown on screen (missing in films saved before; read as none) while this part plays (EL3 "Shown terms"). */
  terms: z.array(z.string().trim().min(1).max(60)).max(LESSON_LIMITS.terms).optional(),
  /** Where the content comes from: a book, a page, a curriculum line (EL3 "Sources"). */
  sources: z.array(z.string().trim().min(1).max(300)).max(LESSON_LIMITS.sources).optional(),
  /**
   * "Revise with AI": what the teacher asked the AI to change in this part. The connected AI reads it (project.inspect)
   * and answers with lesson.part.set and `answered: true`; the part then waits for the teacher's check again.
   */
  ask: z.string().trim().min(1).max(300).optional(),
}).strict();
export type LessonPart = z.infer<typeof LessonPart>;

/** How the teacher shares the finished lesson: an open licence for schools (OER), or only for their own class. */
export const LessonLicence = z.enum(['cc-by', 'cc-by-sa', 'class']);
export type LessonLicence = z.infer<typeof LessonLicence>;
export const LICENCE_NAMES: Record<LessonLicence, { de: string; en: string }> = {
  'cc-by': { de: 'CC BY 4.0', en: 'CC BY 4.0' }, 'cc-by-sa': { de: 'CC BY-SA 4.0', en: 'CC BY-SA 4.0' },
  class: { de: 'Nur für meine Klasse', en: 'Only for my class' },
};

export const Lesson = z.object({
  subject: SubjectIdSchema,
  /** The subject's name as shown; for 'other', the teacher's own name for it. */
  subjectName: z.string().min(1).max(80),
  school: SchoolTypeId,
  grade: z.number().int().min(1).max(13),
  topic: z.string().min(1).max(120),
  /** Curriculum goals the lesson covers; AI plans only to these. */
  goals: z.array(z.string().min(1).max(300)).max(LESSON_LIMITS.goals),
  minutes: z.number().int().min(1).max(30),
  /** The course (a series) this lesson belongs to, by name. */
  course: z.string().max(80).optional(),
  licence: LessonLicence,
  /** Shown as the author for an open licence. */
  author: z.string().max(80),
  parts: z.array(LessonPart).max(LESSON_LIMITS.parts),
}).strict().superRefine((l, ctx) => {
  const type = SCHOOL_TYPES.find((s) => s.id === l.school)!;
  if (!(type.grades as readonly number[]).includes(l.grade)) ctx.addIssue({ code: 'custom', path: ['grade'], message: `${type.de} teaches grades ${type.grades.join(', ')}.` });
});
export type Lesson = z.infer<typeof Lesson>;

export const gradeName = (grade: number, lang: 'de' | 'en' = 'de') => lang === 'de' ? `${grade}. Schulstufe` : `Grade ${grade}`;
export const schoolName = (id: SchoolType, lang: 'de' | 'en' = 'de') => SCHOOL_TYPES.find((s) => s.id === id)![lang];
export const subjectName = (id: SubjectId, lang: 'de' | 'en' = 'de') => SUBJECTS.find((s) => s.id === id)![lang];

/** How many parts the teacher has checked. */
export const lessonChecked = (lesson: Lesson) => ({ checked: lesson.parts.filter((p) => p.checked).length, total: lesson.parts.length });
