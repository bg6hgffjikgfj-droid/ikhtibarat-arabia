import { ACHIEVEMENTS, DAILY_MISSIONS } from '../data/achievements';
import { calculateLevelInfo } from '../data/sections';
import {
  ActiveRoundState,
  ArabDialectCountry,
  ChallengeComparisonRecord,
  DailyChallengeProgress,
  DailyQuizRecord,
  QuizHistoryEntry,
  SectionId,
  SectionStats,
  ThemeMode,
  UserProgressData,
} from '../types/quiz';
import { getPreviousUtcDateString, getUtcDateString } from './deterministic';

export const STORAGE_KEY = 'arabic_quizzes_app_data';
export const THEME_STORAGE_KEY = 'arabic_quizzes_theme_v1';
export const CURRENT_DATA_VERSION = 2;

function createEmptySectionStats(): SectionStats {
  return {
    quizzesPlayed: 0,
    questionsAnswered: 0,
    correctAnswers: 0,
    wrongAnswers: 0,
    bestScorePercent: 0,
    bestPoints: 0,
    bestSpeedCorrect: 0,
  };
}

function createEmptyDailyChallengeProgress(utcDate: string): DailyChallengeProgress {
  return {
    utcDate,
    completedIds: [],
    claimedIds: [],
    todayQuestionsAnswered: 0,
    todayBestCombo: 0,
    todaySectionsPlayed: [],
    todayQuizzesCount: 0,
    todayDailyCompleted: false,
  };
}

export function createDefaultUserData(initialTheme: ThemeMode = 'light'): UserProgressData {
  const todayUtc = getUtcDateString();
  return {
    version: CURRENT_DATA_VERSION,
    profile: {
      displayName: 'مشارك عربي',
      avatarId: 1,
      createdAt: Date.now(),
    },
    xp: 0,
    totalPoints: 0,
    bestCombo: 0,
    streak: {
      current: 0,
      longest: 0,
      lastPlayedUtcDate: null,
    },
    dailyQuiz: null,
    dailyHistoryDates: [],
    dailyChallenges: createEmptyDailyChallengeProgress(todayUtc),
    sectionStats: {
      daily: createEmptySectionStats(),
      dialects: createEmptySectionStats(),
      personality: createEmptySectionStats(),
      general: createEmptySectionStats(),
      football: createEmptySectionStats(),
      speed: createEmptySectionStats(),
    },
    dialectDiscoveries: {},
    completedPersonalityIds: [],
    personalityLastResults: {},
    unlockedBadges: {},
    history: [],
    challengeHistory: [],
    activeRounds: {},
    settings: {
      theme: initialTheme,
      soundEnabled: true,
      vibrationEnabled: true,
      autoAdvance: false,
    },
  };
}

function getInitialThemePreference(): ThemeMode {
  try {
    const saved = localStorage.getItem(THEME_STORAGE_KEY);
    if (saved === 'dark' || saved === 'light') return saved;
    if (window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches) {
      return 'dark';
    }
  } catch {
    // Ignore storage read errors
  }
  return 'light';
}

function sanitizeNumber(val: unknown, fallback = 0): number {
  return typeof val === 'number' && Number.isFinite(val) && val >= 0 ? val : fallback;
}

/**
 * Safely migrates v1 or partial/corrupted local data into CURRENT_DATA_VERSION (v2)
 * without losing user progress.
 */
export function migrateUserData(raw: unknown): UserProgressData {
  const fallbackTheme = getInitialThemePreference();
  const base = createDefaultUserData(fallbackTheme);

  if (!raw || typeof raw !== 'object') {
    return base;
  }

  const parsed = raw as Partial<UserProgressData>;
  const todayUtc = getUtcDateString();

  const migrateSectionStat = (s?: Partial<SectionStats>): SectionStats => {
    const answered = sanitizeNumber(s?.questionsAnswered);
    const correct = sanitizeNumber(s?.correctAnswers);
    const wrong =
      typeof s?.wrongAnswers === 'number' && Number.isFinite(s.wrongAnswers)
        ? Math.max(0, s.wrongAnswers)
        : Math.max(0, answered - correct);
    return {
      quizzesPlayed: sanitizeNumber(s?.quizzesPlayed),
      questionsAnswered: answered,
      correctAnswers: correct,
      wrongAnswers: wrong,
      bestScorePercent: Math.min(100, sanitizeNumber(s?.bestScorePercent)),
      bestPoints: sanitizeNumber(s?.bestPoints),
      bestSpeedCorrect: sanitizeNumber(s?.bestSpeedCorrect),
    };
  };

  const mergedSectionStats: Record<SectionId, SectionStats> = {
    daily: migrateSectionStat(parsed.sectionStats?.daily),
    dialects: migrateSectionStat(parsed.sectionStats?.dialects),
    personality: {
      ...migrateSectionStat(parsed.sectionStats?.personality),
      correctAnswers: 0,
      wrongAnswers: 0,
    },
    general: migrateSectionStat(parsed.sectionStats?.general),
    football: migrateSectionStat(parsed.sectionStats?.football),
    speed: migrateSectionStat(parsed.sectionStats?.speed),
  };

  // Migrate legacy v1 badge IDs safely to v2 badge IDs
  const rawBadges =
    parsed.unlockedBadges && typeof parsed.unlockedBadges === 'object'
      ? { ...parsed.unlockedBadges }
      : {};
  if (rawBadges['first_step'] && !rawBadges['first_quiz']) {
    rawBadges['first_quiz'] = rawBadges['first_step'];
  }
  if (rawBadges['perfectionist'] && !rawBadges['perfect_score']) {
    rawBadges['perfect_score'] = rawBadges['perfectionist'];
  }
  delete rawBadges['first_step'];
  delete rawBadges['perfectionist'];

  // Reset daily challenges when UTC day rolls over
  const rawChallenges = parsed.dailyChallenges as Partial<DailyChallengeProgress> | undefined;
  const dailyChallenges: DailyChallengeProgress =
    rawChallenges && rawChallenges.utcDate === todayUtc
      ? {
          ...createEmptyDailyChallengeProgress(todayUtc),
          utcDate: todayUtc,
          completedIds: Array.isArray(rawChallenges.completedIds)
            ? rawChallenges.completedIds
            : [],
          claimedIds: Array.isArray(rawChallenges.claimedIds) ? rawChallenges.claimedIds : [],
          todayQuestionsAnswered: sanitizeNumber(rawChallenges.todayQuestionsAnswered),
          todayBestCombo: sanitizeNumber(rawChallenges.todayBestCombo),
          todaySectionsPlayed: Array.isArray(rawChallenges.todaySectionsPlayed)
            ? rawChallenges.todaySectionsPlayed
            : [],
          todayQuizzesCount: sanitizeNumber(rawChallenges.todayQuizzesCount),
          todayDailyCompleted: Boolean(rawChallenges.todayDailyCompleted),
        }
      : createEmptyDailyChallengeProgress(todayUtc);

  // Keep dailyQuiz record only if it matches todayUtc
  const dailyQuiz: DailyQuizRecord | null =
    parsed.dailyQuiz && parsed.dailyQuiz.utcDate === todayUtc
      ? {
          ...parsed.dailyQuiz,
          pointsEarned: sanitizeNumber((parsed.dailyQuiz as Partial<DailyQuizRecord>).pointsEarned),
        }
      : null;

  // Validate streak continuity using UTC calendar dates
  const rawStreak = parsed.streak ?? base.streak;
  const yesterdayUtc = getPreviousUtcDateString(todayUtc);
  const streakActive =
    rawStreak.lastPlayedUtcDate === todayUtc || rawStreak.lastPlayedUtcDate === yesterdayUtc;

  // Validate persisted active rounds (expire daily round if from a past UTC date)
  const rawActiveRounds =
    parsed.activeRounds && typeof parsed.activeRounds === 'object' ? parsed.activeRounds : {};
  const cleanActiveRounds: UserProgressData['activeRounds'] = {};
  for (const [key, round] of Object.entries(rawActiveRounds)) {
    if (!round || typeof round !== 'object') continue;
    const r = round as ActiveRoundState;
    if (!Array.isArray(r.questions) || r.questions.length === 0) continue;
    if (key === 'daily' && r.utcDate !== todayUtc) continue;
    if (key === 'daily' && dailyQuiz?.utcDate === todayUtc) continue;
    cleanActiveRounds[key as Exclude<SectionId, 'personality'>] = r;
  }

  const migrated: UserProgressData = {
    version: CURRENT_DATA_VERSION,
    profile: {
      displayName:
        typeof parsed.profile?.displayName === 'string' && parsed.profile.displayName.trim()
          ? parsed.profile.displayName
          : base.profile.displayName,
      avatarId:
        typeof parsed.profile?.avatarId === 'number' && parsed.profile.avatarId >= 1
          ? parsed.profile.avatarId
          : base.profile.avatarId,
      createdAt: sanitizeNumber(parsed.profile?.createdAt, base.profile.createdAt),
    },
    xp: sanitizeNumber(parsed.xp),
    totalPoints: sanitizeNumber(parsed.totalPoints),
    bestCombo: sanitizeNumber(parsed.bestCombo),
    streak: {
      current: streakActive ? sanitizeNumber(rawStreak.current) : 0,
      longest: sanitizeNumber(rawStreak.longest),
      lastPlayedUtcDate: rawStreak.lastPlayedUtcDate ?? null,
    },
    dailyQuiz,
    dailyHistoryDates: Array.isArray(parsed.dailyHistoryDates) ? parsed.dailyHistoryDates : [],
    dailyChallenges,
    sectionStats: mergedSectionStats,
    dialectDiscoveries:
      parsed.dialectDiscoveries && typeof parsed.dialectDiscoveries === 'object'
        ? parsed.dialectDiscoveries
        : {},
    completedPersonalityIds: Array.isArray(parsed.completedPersonalityIds)
      ? parsed.completedPersonalityIds
      : [],
    personalityLastResults:
      parsed.personalityLastResults && typeof parsed.personalityLastResults === 'object'
        ? parsed.personalityLastResults
        : {},
    unlockedBadges: rawBadges,
    history: Array.isArray(parsed.history) ? parsed.history.slice(0, 40) : [],
    challengeHistory: Array.isArray(parsed.challengeHistory)
      ? parsed.challengeHistory.slice(0, 30)
      : [],
    activeRounds: cleanActiveRounds,
    settings: {
      theme:
        parsed.settings?.theme === 'dark' || parsed.settings?.theme === 'light'
          ? parsed.settings.theme
          : fallbackTheme,
      soundEnabled:
        typeof parsed.settings?.soundEnabled === 'boolean'
          ? parsed.settings.soundEnabled
          : true,
      vibrationEnabled:
        typeof parsed.settings?.vibrationEnabled === 'boolean'
          ? parsed.settings.vibrationEnabled
          : true,
      autoAdvance:
        typeof parsed.settings?.autoAdvance === 'boolean' ? parsed.settings.autoAdvance : false,
    },
  };

  return migrated;
}

export function loadUserData(): UserProgressData {
  try {
    const rawStr = localStorage.getItem(STORAGE_KEY);
    if (!rawStr) {
      const fresh = createDefaultUserData(getInitialThemePreference());
      saveUserData(fresh);
      return fresh;
    }
    const parsed = JSON.parse(rawStr);
    const migrated = migrateUserData(parsed);
    saveUserData(migrated);
    return migrated;
  } catch {
    // Corrupted JSON fallback without crashing; preserves theme preference
    return createDefaultUserData(getInitialThemePreference());
  }
}

export function saveUserData(data: UserProgressData): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
    localStorage.setItem(THEME_STORAGE_KEY, data.settings.theme);
  } catch {
    // Ignore storage quota errors
  }
}

export function applyThemeToDom(theme: ThemeMode): void {
  if (typeof document === 'undefined') return;
  if (theme === 'dark') {
    document.documentElement.classList.add('dark');
  } else {
    document.documentElement.classList.remove('dark');
  }
  try {
    localStorage.setItem(THEME_STORAGE_KEY, theme);
  } catch {
    // Ignore
  }
}

export function isStreakAtRisk(data: UserProgressData): boolean {
  if (data.streak.current <= 0) return false;
  const todayUtc = getUtcDateString();
  const yesterdayUtc = getPreviousUtcDateString(todayUtc);
  return data.streak.lastPlayedUtcDate === yesterdayUtc;
}

function updateStreak(data: UserProgressData, todayUtc: string): UserProgressData['streak'] {
  const prev = data.streak;
  if (prev.lastPlayedUtcDate === todayUtc) {
    return prev;
  }
  const yesterdayUtc = getPreviousUtcDateString(todayUtc);
  const nextCurrent = prev.lastPlayedUtcDate === yesterdayUtc ? prev.current + 1 : 1;
  return {
    current: nextCurrent,
    longest: Math.max(prev.longest, nextCurrent),
    lastPlayedUtcDate: todayUtc,
  };
}

export function saveActiveRoundForSection(
  prevData: UserProgressData,
  section: Exclude<SectionId, 'personality'>,
  round: ActiveRoundState | null
): UserProgressData {
  const nextActiveRounds = { ...prevData.activeRounds };
  if (round) {
    nextActiveRounds[section] = round;
  } else {
    delete nextActiveRounds[section];
  }
  const updated: UserProgressData = {
    ...prevData,
    activeRounds: nextActiveRounds,
  };
  saveUserData(updated);
  return updated;
}

export function recordChallengeComparison(
  prevData: UserProgressData,
  record: ChallengeComparisonRecord
): UserProgressData {
  const updated: UserProgressData = {
    ...prevData,
    challengeHistory: [record, ...prevData.challengeHistory].slice(0, 30),
  };
  saveUserData(updated);
  return updated;
}

function evaluateBadgesAndMissions(data: UserProgressData): {
  updated: UserProgressData;
  newlyUnlockedBadgeIds: string[];
  newlyCompletedMissionIds: string[];
} {
  let bonusXp = 0;
  const newlyUnlockedBadgeIds: string[] = [];
  const nextBadges = { ...data.unlockedBadges };

  for (const badge of ACHIEVEMENTS) {
    if (!nextBadges[badge.id]) {
      const res = badge.check(data);
      if (res.unlocked) {
        nextBadges[badge.id] = Date.now();
        bonusXp += badge.xpReward;
        newlyUnlockedBadgeIds.push(badge.id);
      }
    }
  }

  const newlyCompletedMissionIds: string[] = [];
  const nextChallenges: DailyChallengeProgress = {
    ...data.dailyChallenges,
    completedIds: [...data.dailyChallenges.completedIds],
    claimedIds: [...data.dailyChallenges.claimedIds],
    todaySectionsPlayed: [...data.dailyChallenges.todaySectionsPlayed],
  };

  for (const mission of DAILY_MISSIONS) {
    if (mission.isComplete(nextChallenges) && !nextChallenges.completedIds.includes(mission.id)) {
      nextChallenges.completedIds.push(mission.id);
      nextChallenges.claimedIds.push(mission.id);
      bonusXp += mission.xpReward;
      newlyCompletedMissionIds.push(mission.id);
    }
  }

  return {
    updated: {
      ...data,
      xp: data.xp + bonusXp,
      unlockedBadges: nextBadges,
      dailyChallenges: nextChallenges,
    },
    newlyUnlockedBadgeIds,
    newlyCompletedMissionIds,
  };
}

export interface CompletionRewardSummary {
  data: UserProgressData;
  newlyUnlockedBadgeIds: string[];
  newlyCompletedMissionIds: string[];
  levelUp: { fromLevel: number; toLevel: number; toTitle: string } | null;
}

export interface RecordObjectiveQuizInput {
  sectionId: Exclude<SectionId, 'personality'>;
  title: string;
  correctCount: number;
  wrongCount: number;
  totalQuestions: number;
  durationSeconds: number;
  pointsEarned: number;
  xpEarned: number;
  maxRoundCombo: number;
  topDialectCountry?: ArabDialectCountry;
  dailyPayload?: {
    questionIds: string[];
    answers: number[];
  };
}

export function recordObjectiveQuizCompletion(
  prevData: UserProgressData,
  input: RecordObjectiveQuizInput
): CompletionRewardSummary {
  const todayUtc = getUtcDateString();
  const baseData = migrateUserData(prevData);
  const prevLevel = calculateLevelInfo(baseData.xp).level;

  // Prevent duplicate Daily Quiz completion or rewards on the same UTC date
  if (input.sectionId === 'daily' && baseData.dailyQuiz?.utcDate === todayUtc) {
    return {
      data: baseData,
      newlyUnlockedBadgeIds: [],
      newlyCompletedMissionIds: [],
      levelUp: null,
    };
  }

  const percent =
    input.totalQuestions > 0 ? Math.round((input.correctCount / input.totalQuestions) * 100) : 0;

  const prevSec = baseData.sectionStats[input.sectionId];
  const nextSec: SectionStats = {
    quizzesPlayed: prevSec.quizzesPlayed + 1,
    questionsAnswered: prevSec.questionsAnswered + input.totalQuestions,
    correctAnswers: prevSec.correctAnswers + input.correctCount,
    wrongAnswers: prevSec.wrongAnswers + input.wrongCount,
    bestScorePercent: Math.max(prevSec.bestScorePercent, percent),
    bestPoints: Math.max(prevSec.bestPoints, input.pointsEarned),
    bestSpeedCorrect:
      input.sectionId === 'speed'
        ? Math.max(prevSec.bestSpeedCorrect, input.correctCount)
        : prevSec.bestSpeedCorrect,
  };

  const nextHistoryEntry: QuizHistoryEntry = {
    id: `${input.sectionId}_${Date.now()}`,
    sectionId: input.sectionId,
    title: input.title,
    score: input.correctCount,
    total: input.totalQuestions,
    pointsEarned: input.pointsEarned,
    xpEarned: input.xpEarned,
    bestCombo: input.maxRoundCombo,
    utcDate: todayUtc,
    timestamp: Date.now(),
    durationSeconds: input.durationSeconds,
    topDialectCountry: input.topDialectCountry,
  };

  const nextDialectDiscoveries = { ...baseData.dialectDiscoveries };
  if (input.topDialectCountry) {
    nextDialectDiscoveries[input.topDialectCountry] =
      (nextDialectDiscoveries[input.topDialectCountry] ?? 0) + 1;
  }

  const nextDailyQuiz: DailyQuizRecord | null =
    input.sectionId === 'daily' && input.dailyPayload
      ? {
          utcDate: todayUtc,
          score: input.correctCount,
          total: input.totalQuestions,
          pointsEarned: input.pointsEarned,
          xpEarned: input.xpEarned,
          completedAt: Date.now(),
          questionIds: input.dailyPayload.questionIds,
          answers: input.dailyPayload.answers,
        }
      : baseData.dailyQuiz;

  const nextDailyHistoryDates =
    input.sectionId === 'daily' && !baseData.dailyHistoryDates.includes(todayUtc)
      ? [...baseData.dailyHistoryDates, todayUtc]
      : baseData.dailyHistoryDates;

  const prevSectionsToday = baseData.dailyChallenges.todaySectionsPlayed;
  const nextSectionsToday = prevSectionsToday.includes(input.sectionId)
    ? prevSectionsToday
    : [...prevSectionsToday, input.sectionId];

  const nextChallenges: DailyChallengeProgress = {
    ...baseData.dailyChallenges,
    utcDate: todayUtc,
    todayQuestionsAnswered: baseData.dailyChallenges.todayQuestionsAnswered + input.totalQuestions,
    todayBestCombo: Math.max(baseData.dailyChallenges.todayBestCombo, input.maxRoundCombo),
    todaySectionsPlayed: nextSectionsToday,
    todayQuizzesCount: baseData.dailyChallenges.todayQuizzesCount + 1,
    todayDailyCompleted:
      baseData.dailyChallenges.todayDailyCompleted || input.sectionId === 'daily',
  };

  const nextActiveRounds = { ...baseData.activeRounds };
  delete nextActiveRounds[input.sectionId];

  const intermediate: UserProgressData = {
    ...baseData,
    xp: baseData.xp + input.xpEarned,
    totalPoints: baseData.totalPoints + input.pointsEarned,
    bestCombo: Math.max(baseData.bestCombo, input.maxRoundCombo),
    streak: updateStreak(baseData, todayUtc),
    dailyQuiz: nextDailyQuiz,
    dailyHistoryDates: nextDailyHistoryDates,
    dailyChallenges: nextChallenges,
    sectionStats: {
      ...baseData.sectionStats,
      [input.sectionId]: nextSec,
    },
    dialectDiscoveries: nextDialectDiscoveries,
    history: [nextHistoryEntry, ...baseData.history].slice(0, 40),
    activeRounds: nextActiveRounds,
  };

  const { updated, newlyUnlockedBadgeIds, newlyCompletedMissionIds } =
    evaluateBadgesAndMissions(intermediate);
  saveUserData(updated);

  const nextLevelInfo = calculateLevelInfo(updated.xp);
  const levelUp =
    nextLevelInfo.level > prevLevel
      ? { fromLevel: prevLevel, toLevel: nextLevelInfo.level, toTitle: nextLevelInfo.title }
      : null;

  return {
    data: updated,
    newlyUnlockedBadgeIds,
    newlyCompletedMissionIds,
    levelUp,
  };
}

export function recordPersonalityQuizCompletion(
  prevData: UserProgressData,
  input: {
    quizId: string;
    quizTitle: string;
    resultId: string;
    resultTitle: string;
    durationSeconds: number;
  }
): CompletionRewardSummary {
  const todayUtc = getUtcDateString();
  const baseData = migrateUserData(prevData);
  const prevLevel = calculateLevelInfo(baseData.xp).level;
  const xpEarned = 30;

  const prevSec = baseData.sectionStats.personality;
  // NOTE: Personality answers are NOT counted in objective correct/wrong stats!
  const nextSec: SectionStats = {
    ...prevSec,
    quizzesPlayed: prevSec.quizzesPlayed + 1,
    questionsAnswered: prevSec.questionsAnswered + 10,
    correctAnswers: 0,
    wrongAnswers: 0,
  };

  const completedIds = baseData.completedPersonalityIds.includes(input.quizId)
    ? baseData.completedPersonalityIds
    : [...baseData.completedPersonalityIds, input.quizId];

  const nextHistoryEntry: QuizHistoryEntry = {
    id: `pers_${Date.now()}`,
    sectionId: 'personality',
    title: input.quizTitle,
    score: 10,
    total: 10,
    pointsEarned: 0,
    xpEarned,
    utcDate: todayUtc,
    timestamp: Date.now(),
    durationSeconds: input.durationSeconds,
    personalityResultTitle: input.resultTitle,
  };

  const prevSectionsToday = baseData.dailyChallenges.todaySectionsPlayed;
  const nextSectionsToday = prevSectionsToday.includes('personality')
    ? prevSectionsToday
    : [...prevSectionsToday, 'personality' as SectionId];

  const nextChallenges: DailyChallengeProgress = {
    ...baseData.dailyChallenges,
    utcDate: todayUtc,
    todaySectionsPlayed: nextSectionsToday,
    todayQuizzesCount: baseData.dailyChallenges.todayQuizzesCount + 1,
  };

  const intermediate: UserProgressData = {
    ...baseData,
    xp: baseData.xp + xpEarned,
    streak: updateStreak(baseData, todayUtc),
    dailyChallenges: nextChallenges,
    sectionStats: {
      ...baseData.sectionStats,
      personality: nextSec,
    },
    completedPersonalityIds: completedIds,
    personalityLastResults: {
      ...baseData.personalityLastResults,
      [input.quizId]: {
        resultId: input.resultId,
        title: input.resultTitle,
        date: Date.now(),
      },
    },
    history: [nextHistoryEntry, ...baseData.history].slice(0, 40),
  };

  const { updated, newlyUnlockedBadgeIds, newlyCompletedMissionIds } =
    evaluateBadgesAndMissions(intermediate);
  saveUserData(updated);

  const nextLevelInfo = calculateLevelInfo(updated.xp);
  const levelUp =
    nextLevelInfo.level > prevLevel
      ? { fromLevel: prevLevel, toLevel: nextLevelInfo.level, toTitle: nextLevelInfo.title }
      : null;

  return {
    data: updated,
    newlyUnlockedBadgeIds,
    newlyCompletedMissionIds,
    levelUp,
  };
}
