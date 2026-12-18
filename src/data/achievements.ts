import { AchievementDef, DailyMissionDef, SectionId, UserProgressData } from '../types/quiz';

const ALL_SIX_SECTIONS: SectionId[] = [
  'daily',
  'dialects',
  'personality',
  'general',
  'football',
  'speed',
];

function totalQuizzesPlayed(data: UserProgressData): number {
  return Object.values(data.sectionStats).reduce((sum, s) => sum + s.quizzesPlayed, 0);
}

function totalObjectiveCorrect(data: UserProgressData): number {
  return (
    data.sectionStats.daily.correctAnswers +
    data.sectionStats.dialects.correctAnswers +
    data.sectionStats.general.correctAnswers +
    data.sectionStats.football.correctAnswers +
    data.sectionStats.speed.correctAnswers
  );
}

function completedSectionsCount(data: UserProgressData): number {
  return ALL_SIX_SECTIONS.filter((id) => data.sectionStats[id].quizzesPlayed > 0).length;
}

export const ACHIEVEMENTS: AchievementDef[] = [
  // Core 6 Phase 2 Badges
  {
    id: 'first_quiz',
    title: 'أول اختبار',
    description: 'أكملت أول اختبار لك في التطبيق بنجاح وبدأت رحلة المعرفة.',
    conditionLabel: 'إكمال اختبار واحد في أي قسم',
    xpReward: 40,
    category: 'general',
    iconKey: 'flag',
    check: (d) => {
      const count = totalQuizzesPlayed(d);
      return { unlocked: count >= 1, progressText: `${Math.min(count, 1)} / 1` };
    },
  },
  {
    id: 'correct_100',
    title: '100 إجابة صحيحة',
    description: 'أجبت عن 100 سؤال موضوعي بشكل صحيح عبر أقسام المعرفة المختلفة.',
    conditionLabel: 'الوصول إلى 100 إجابة صحيحة',
    xpReward: 120,
    category: 'general',
    iconKey: 'book',
    check: (d) => {
      const total = totalObjectiveCorrect(d);
      return { unlocked: total >= 100, progressText: `${Math.min(total, 100)} / 100` };
    },
  },
  {
    id: 'combo_10',
    title: 'سلسلة 10 إجابات صحيحة',
    description: 'حققت سلسلة متتالية من 10 إجابات صحيحة دون خطأ واحد.',
    conditionLabel: 'تحقيق Combo من 10 إجابات متتالية',
    xpReward: 110,
    category: 'speed',
    iconKey: 'bolt',
    check: (d) => {
      const best = d.bestCombo ?? 0;
      return { unlocked: best >= 10, progressText: `${Math.min(best, 10)} / 10` };
    },
  },
  {
    id: 'streak_7',
    title: '7 أيام متتالية',
    description: 'حافظت على نشاطك اليومي لمدة أسبوع كامل دون انقطاع بتوقيت UTC.',
    conditionLabel: 'اللعب لمدة 7 أيام متتالية',
    xpReward: 140,
    category: 'daily',
    iconKey: 'flame',
    check: (d) => ({
      unlocked: d.streak.longest >= 7,
      progressText: `${Math.min(d.streak.longest, 7)} / 7 أيام`,
    }),
  },
  {
    id: 'all_sections',
    title: 'إنهاء جميع الأقسام',
    description: 'خضت التجربة الكاملة وأنهيت اختباراً واحداً على الأقل في كل قسم من الأقسام الستة.',
    conditionLabel: 'إكمال اختبار في جميع الأقسام الستة',
    xpReward: 150,
    category: 'general',
    iconKey: 'globe',
    check: (d) => {
      const count = completedSectionsCount(d);
      return { unlocked: count >= 6, progressText: `${count} / 6 أقسام` };
    },
  },
  {
    id: 'perfect_score',
    title: 'الحصول على نتيجة كاملة',
    description: 'حققت الدرجة الكاملة 100% في أحد الاختبارات الموضوعية.',
    conditionLabel: 'تحقيق 100% في جولة موضوعية',
    xpReward: 100,
    category: 'general',
    iconKey: 'trophy',
    check: (d) => {
      const has100 = ALL_SIX_SECTIONS.some(
        (id) => id !== 'personality' && d.sectionStats[id].bestScorePercent === 100
      );
      return { unlocked: has100, progressText: has100 ? '100%' : '0 / 1' };
    },
  },

  // Additional Milestone Badges
  {
    id: 'daily_hero',
    title: 'بطل اليوم',
    description: 'أكملت اختبار اليوم الموحّد وحققت 7 إجابات صحيحة على الأقل.',
    conditionLabel: 'تحقيق 7/10 في اختبار اليوم',
    xpReward: 60,
    category: 'daily',
    iconKey: 'sun',
    check: (d) => {
      const passed = d.dailyQuiz !== null && d.dailyQuiz.score >= 7;
      return {
        unlocked: passed || d.dailyHistoryDates.length >= 2,
        progressText: passed ? 'مكتمل' : `${d.dailyQuiz?.score ?? 0} / 7`,
      };
    },
  },
  {
    id: 'streak_3',
    title: 'مثابرة ثلاثة أيام',
    description: 'واصلت التحدي لمدة 3 أيام متتالية بتوقيت UTC.',
    conditionLabel: 'اللعب لمدة 3 أيام متتالية',
    xpReward: 60,
    category: 'daily',
    iconKey: 'flame',
    check: (d) => ({
      unlocked: d.streak.longest >= 3,
      progressText: `${Math.min(d.streak.longest, 3)} / 3 أيام`,
    }),
  },
  {
    id: 'dialect_explorer',
    title: 'ابن البلد',
    description: 'أكملت اختبار «لهجتك من وين؟» مرتين لاستكشاف اللهجات العربية.',
    conditionLabel: 'لعب قسم اللهجات مرتين',
    xpReward: 55,
    category: 'dialects',
    iconKey: 'compass',
    check: (d) => {
      const count = d.sectionStats.dialects.quizzesPlayed;
      return { unlocked: count >= 2, progressText: `${Math.min(count, 2)} / 2` };
    },
  },
  {
    id: 'football_pundit',
    title: 'محلل الملاعب',
    description: 'أجبت عن 50 سؤالاً صحيحاً في قسم كرة القدم العربية والعالمية.',
    conditionLabel: '50 إجابة صحيحة في كرة القدم',
    xpReward: 90,
    category: 'football',
    iconKey: 'trophy',
    check: (d) => {
      const correct = d.sectionStats.football.correctAnswers;
      return { unlocked: correct >= 50, progressText: `${Math.min(correct, 50)} / 50` };
    },
  },
  {
    id: 'speed_lightning',
    title: 'سريع البديهة',
    description: 'حققت 12 إجابة صحيحة أو أكثر في جولة واحدة من تحدي السرعة.',
    conditionLabel: '12 إجابة صحيحة في جولة سرعة',
    xpReward: 85,
    category: 'speed',
    iconKey: 'bolt',
    check: (d) => {
      const best = d.sectionStats.speed.bestSpeedCorrect;
      return { unlocked: best >= 12, progressText: `${Math.min(best, 12)} / 12` };
    },
  },
  {
    id: 'personality_all',
    title: 'محلل الشخصيات',
    description: 'أكملت جميع اختبارات الشخصية الثمانية بنجاح.',
    conditionLabel: 'إكمال 8 اختبارات شخصية',
    xpReward: 150,
    category: 'personality',
    iconKey: 'star',
    check: (d) => {
      const count = d.completedPersonalityIds.length;
      return { unlocked: count >= 8, progressText: `${Math.min(count, 8)} / 8` };
    },
  },
];

export const DAILY_MISSIONS: DailyMissionDef[] = [
  {
    id: 'daily_20_questions',
    title: 'أجب عن 20 سؤالاً',
    description: 'أجب عن 20 سؤالاً في الاختبارات الموضوعية اليوم بتوقيت UTC.',
    xpReward: 50,
    target: 20,
    currentValue: (p) => Math.min(p.todayQuestionsAnswered, 20),
    isComplete: (p) => p.todayQuestionsAnswered >= 20,
    progressLabel: (p) => `${Math.min(p.todayQuestionsAnswered, 20)} / 20 سؤالاً`,
  },
  {
    id: 'daily_combo_5',
    title: 'حقق سلسلة 5 إجابات صحيحة',
    description: 'وصل إلى سلسلة متتالية من 5 إجابات صحيحة في جولة واحدة اليوم.',
    xpReward: 45,
    target: 5,
    currentValue: (p) => Math.min(p.todayBestCombo, 5),
    isComplete: (p) => p.todayBestCombo >= 5,
    progressLabel: (p) => `${Math.min(p.todayBestCombo, 5)} / 5 متتالية`,
  },
  {
    id: 'daily_2_sections',
    title: 'العب قسمين مختلفين',
    description: 'أكمل اختباراً واحداً على الأقل في قسمين مختلفين من أقسام التطبيق اليوم.',
    xpReward: 40,
    target: 2,
    currentValue: (p) => Math.min(p.todaySectionsPlayed.length, 2),
    isComplete: (p) => p.todaySectionsPlayed.length >= 2,
    progressLabel: (p) => `${Math.min(p.todaySectionsPlayed.length, 2)} / 2 أقسام`,
  },
];
