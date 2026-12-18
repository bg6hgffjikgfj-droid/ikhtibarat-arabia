import { ArabDialectCountry, QuizSectionMeta } from '../types/quiz';

export const ARAB_DIALECT_COUNTRIES: ArabDialectCountry[] = [
  'السودان',
  'مصر',
  'السعودية',
  'الإمارات',
  'الكويت',
  'العراق',
  'الشام',
  'المغرب',
  'الجزائر',
  'اليمن',
  'ليبيا',
  'تونس',
];

export const QUIZ_SECTIONS: QuizSectionMeta[] = [
  {
    id: 'daily',
    title: 'اختبار اليوم',
    description: 'عشرة أسئلة يومية موحّدة لجميع اللاعبين تتجدد عند منتصف الليل بتوقيت UTC.',
    ctaLabel: 'ابدأ اختبار اليوم',
    gradient: 'from-amber-500 to-orange-600',
    accentText: 'text-amber-700 dark:text-amber-300',
    surfaceTint: 'bg-amber-50/90 dark:bg-amber-950/30',
    questionCountLabel: '10 أسئلة يومية',
  },
  {
    id: 'dialects',
    title: 'لهجتك من وين؟',
    description: 'كلمات عامية وسياقات حقيقية من 12 بلداً عربياً لاكتشاف اللهجة الأقرب إلى إجاباتك.',
    ctaLabel: 'اكتشف لهجتك',
    gradient: 'from-emerald-500 to-teal-600',
    accentText: 'text-emerald-700 dark:text-emerald-300',
    surfaceTint: 'bg-emerald-50/90 dark:bg-emerald-950/30',
    questionCountLabel: 'أكثر من 100 سؤال',
  },
  {
    id: 'personality',
    title: 'اختبارات الشخصية',
    description: 'ثمانية اختبارات ممتعة تحلل أسلوب تفكيرك ومدينتك العربية ومهنتك المثالية.',
    ctaLabel: 'اختر اختباراً',
    gradient: 'from-violet-600 to-indigo-600',
    accentText: 'text-violet-700 dark:text-violet-300',
    surfaceTint: 'bg-violet-50/90 dark:bg-violet-950/30',
    questionCountLabel: '8 اختبارات شاملة',
  },
  {
    id: 'general',
    title: 'معلومات عامة عربية',
    description: 'رحلة معرفية في العواصم والأنهار والجبال والعملات والأعلام والتاريخ والأدب العربي.',
    ctaLabel: 'اختبر ثقافتك',
    gradient: 'from-sky-500 to-blue-600',
    accentText: 'text-sky-700 dark:text-sky-300',
    surfaceTint: 'bg-sky-50/90 dark:bg-sky-950/30',
    questionCountLabel: 'أكثر من 150 سؤالاً',
  },
  {
    id: 'football',
    title: 'كرة القدم العربية والعالمية',
    description: 'تحديات موثقة عن الأندية والمنتخبات وكؤوس العالم وأساطير المستطيل الأخضر.',
    ctaLabel: 'ادخل الملعب',
    gradient: 'from-rose-500 to-red-600',
    accentText: 'text-rose-700 dark:text-rose-300',
    surfaceTint: 'bg-rose-50/90 dark:bg-rose-950/30',
    questionCountLabel: 'أكثر من 150 سؤالاً',
  },
  {
    id: 'speed',
    title: 'تحدي السرعة',
    description: 'سباق مع الزمن لمدة 60 ثانية؛ كل إجابة صحيحة تضيف ثانيتين وتضاعف نقاطك.',
    ctaLabel: 'انطلق بسرعة',
    gradient: 'from-fuchsia-600 to-pink-600',
    accentText: 'text-fuchsia-700 dark:text-fuchsia-300',
    surfaceTint: 'bg-fuchsia-50/90 dark:bg-fuchsia-950/30',
    questionCountLabel: 'أكثر من 100 سؤال',
  },
];

export interface LevelThreshold {
  level: number;
  minXp: number;
  title: string;
}

export const LEVEL_THRESHOLDS: LevelThreshold[] = [
  { level: 1, minXp: 0, title: 'مبتدئ' },
  { level: 2, minXp: 150, title: 'فضولي' },
  { level: 3, minXp: 400, title: 'مثقف' },
  { level: 4, minXp: 800, title: 'خبير' },
  { level: 5, minXp: 1400, title: 'موسوعة' },
  { level: 6, minXp: 2200, title: 'أسطورة العرب' },
];

export function calculateLevelInfo(xp: number) {
  let current = LEVEL_THRESHOLDS[0];
  let next: LevelThreshold | null = LEVEL_THRESHOLDS[1];

  for (let i = 0; i < LEVEL_THRESHOLDS.length; i++) {
    if (xp >= LEVEL_THRESHOLDS[i].minXp) {
      current = LEVEL_THRESHOLDS[i];
      next = LEVEL_THRESHOLDS[i + 1] ?? null;
    }
  }

  const progressPercent = next
    ? Math.min(100, Math.round(((xp - current.minXp) / (next.minXp - current.minXp)) * 100))
    : 100;

  return {
    level: current.level,
    title: current.title,
    currentMinXp: current.minXp,
    nextMinXp: next ? next.minXp : null,
    xpToNext: next ? Math.max(0, next.minXp - xp) : 0,
    progressPercent,
  };
}
