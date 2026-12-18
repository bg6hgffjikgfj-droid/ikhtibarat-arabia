import { SectionId } from '../types/quiz';

export function getComboMultiplier(combo: number): number {
  if (combo >= 10) return 3;
  if (combo >= 8) return 2.5;
  if (combo >= 5) return 2;
  if (combo >= 3) return 1.5;
  if (combo === 2) return 1.2;
  return 1;
}

export interface QuestionPointBreakdown {
  basePoints: number;
  speedBonus: number;
  multiplier: number;
  totalPoints: number;
}

export function calculateQuestionPoints(
  isCorrect: boolean,
  remainingSeconds: number,
  maxSeconds: number,
  newCombo: number
): QuestionPointBreakdown {
  if (!isCorrect) {
    return {
      basePoints: 0,
      speedBonus: 0,
      multiplier: 1,
      totalPoints: 0,
    };
  }

  const basePoints = 10;
  const clampedRatio =
    maxSeconds > 0 ? Math.max(0, Math.min(1, remainingSeconds / maxSeconds)) : 0;
  const speedBonus = Math.round(clampedRatio * 10);
  const multiplier = getComboMultiplier(newCombo);
  const totalPoints = Math.round((basePoints + speedBonus) * multiplier);

  return {
    basePoints,
    speedBonus,
    multiplier,
    totalPoints,
  };
}

export interface XpBreakdown {
  completionXp: number;
  correctXp: number;
  comboXp: number;
  accuracyXp: number;
  dailyXp: number;
  totalXp: number;
}

export function calculateObjectiveXp(params: {
  section: Exclude<SectionId, 'personality'>;
  correctCount: number;
  totalQuestions: number;
  maxRoundCombo: number;
}): XpBreakdown {
  const completionXp = 20;
  const correctXp = params.correctCount * 5;
  const comboXp = params.maxRoundCombo >= 10 ? 25 : params.maxRoundCombo >= 5 ? 12 : 0;

  const percent =
    params.totalQuestions > 0
      ? Math.round((params.correctCount / params.totalQuestions) * 100)
      : 0;
  const accuracyXp = percent === 100 ? 30 : percent >= 80 ? 15 : 0;
  const dailyXp = params.section === 'daily' ? 20 : 0;

  return {
    completionXp,
    correctXp,
    comboXp,
    accuracyXp,
    dailyXp,
    totalXp: completionXp + correctXp + comboXp + accuracyXp + dailyXp,
  };
}
