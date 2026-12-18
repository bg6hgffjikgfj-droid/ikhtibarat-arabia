import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ACHIEVEMENTS, DAILY_MISSIONS } from '../data/achievements';
import {
  ALL_OBJECTIVE_QUESTIONS,
  DIALECT_QUESTIONS,
  FOOTBALL_QUESTIONS,
  GENERAL_QUESTIONS,
  SPEED_QUESTIONS,
} from '../data/questions';
import { ARAB_DIALECT_COUNTRIES, calculateLevelInfo, QUIZ_SECTIONS } from '../data/sections';
import {
  ActiveRoundAnswer,
  ActiveRoundState,
  ArabDialectCountry,
  ChallengeComparisonRecord,
  FriendChallengePayload,
  ObjectiveQuestion,
  SectionId,
  ShuffledObjectiveQuestion,
  UserProgressData,
} from '../types/quiz';
import { buildChallengeQuestions } from '../utils/challenge';
import {
  createSeededRng,
  formatCountdown,
  getDeterministicDailyQuestions,
  getMsUntilNextUtcMidnight,
  getUtcDateString,
  shuffleArray,
  shuffleQuestionOptions,
} from '../utils/deterministic';
import { calculateObjectiveXp, calculateQuestionPoints, getComboMultiplier } from '../utils/scoring';
import { markUserAudioInteraction, playFeedbackSound } from '../utils/sound';
import { CompletionRewardSummary, RecordObjectiveQuizInput } from '../utils/storage';
import { AdPlacementCard } from './AdPlacementCard';
import { ResultActionsPanel } from './ResultActionsPanel';
import { SectionIconSvg } from './SvgIcons';

const NORMAL_QUESTION_SECONDS = 15;
const SPEED_INITIAL_SECONDS = 60;
const SPEED_CORRECT_BONUS_SECONDS = 2;

interface ObjectiveQuizViewProps {
  section: Exclude<SectionId, 'personality'>;
  userData: UserProgressData;
  autoResume?: boolean;
  incomingChallenge?: FriendChallengePayload | null;
  onClearChallenge?: () => void;
  onRecordChallengeComparison?: (record: ChallengeComparisonRecord) => void;
  onTriggerConfetti?: () => void;
  onSaveActiveRound: (
    section: Exclude<SectionId, 'personality'>,
    round: ActiveRoundState | null
  ) => void;
  onComplete: (result: RecordObjectiveQuizInput) => CompletionRewardSummary;
  onToggleSound: () => void;
  onGoHome: () => void;
}

function buildRoundQuestions(
  section: Exclude<SectionId, 'personality'>,
  subFilter: string,
  seed: number
): ShuffledObjectiveQuestion[] {
  if (section === 'daily') {
    return getDeterministicDailyQuestions(ALL_OBJECTIVE_QUESTIONS, getUtcDateString());
  }

  const rng = createSeededRng(seed);

  if (section === 'dialects') {
    const picked: ObjectiveQuestion[] = [];
    const usedIds = new Set<string>();

    for (const country of shuffleArray(ARAB_DIALECT_COUNTRIES, rng)) {
      const pool = shuffleArray(
        DIALECT_QUESTIONS.filter((q) => q.country === country),
        rng
      );
      if (pool[0]) {
        picked.push(pool[0]);
        usedIds.add(pool[0].id);
      }
    }

    const remaining = shuffleArray(
      DIALECT_QUESTIONS.filter((q) => !usedIds.has(q.id)),
      rng
    );
    for (const q of remaining) {
      if (picked.length >= 15) break;
      picked.push(q);
      usedIds.add(q.id);
    }

    return shuffleArray(picked, rng).map((q) => shuffleQuestionOptions(q, rng));
  }

  if (section === 'general') {
    const pool =
      subFilter === 'الكل'
        ? GENERAL_QUESTIONS
        : GENERAL_QUESTIONS.filter((q) => q.subCategory === subFilter);
    return shuffleArray(pool, rng)
      .slice(0, Math.min(15, pool.length))
      .map((q) => shuffleQuestionOptions(q, rng));
  }

  if (section === 'football') {
    const pool =
      subFilter === 'الكل'
        ? FOOTBALL_QUESTIONS
        : FOOTBALL_QUESTIONS.filter((q) => q.subCategory === subFilter);
    return shuffleArray(pool, rng)
      .slice(0, Math.min(15, pool.length))
      .map((q) => shuffleQuestionOptions(q, rng));
  }

  return shuffleArray(SPEED_QUESTIONS, rng).map((q) => shuffleQuestionOptions(q, rng));
}

function createFreshActiveRound(
  section: Exclude<SectionId, 'personality'>,
  subFilter: string,
  challenge?: FriendChallengePayload | null
): ActiveRoundState {
  const now = Date.now();
  const seed = challenge ? challenge.rs : (now ^ Math.floor(Math.random() * 0xffffffff)) >>> 0;
  const questions = challenge
    ? buildChallengeQuestions(challenge)
    : buildRoundQuestions(section, subFilter, seed);
  const isSpeed = section === 'speed';

  return {
    roundId: `${section}_${seed}`,
    section,
    subFilter: challenge ? challenge.sf : subFilter,
    utcDate: getUtcDateString(),
    startedAt: now,
    questions,
    currentIndex: 0,
    answers: [],
    scorePoints: 0,
    combo: 0,
    maxRoundCombo: 0,
    correctCount: 0,
    wrongCount: 0,
    lifelines: {
      fiftyFiftyUsed: false,
      skipUsed: false,
      addTimeUsed: false,
    },
    eliminatedIndices: [],
    questionRemainingSec: NORMAL_QUESTION_SECONDS,
    questionDeadlineTs: isSpeed ? null : now + NORMAL_QUESTION_SECONDS * 1000,
    speedRemainingSec: SPEED_INITIAL_SECONDS,
    speedBonusSecEarned: 0,
    speedDeadlineTs: isSpeed ? now + SPEED_INITIAL_SECONDS * 1000 : null,
    isCurrentResolved: false,
  };
}

function getMotivationalResultFeedback(percent: number): {
  tierTitle: string;
  message: string;
  badgeColorClass: string;
} {
  if (percent >= 85) {
    return {
      tierTitle: 'نتيجة ممتازة',
      message:
        'أداء استثنائي! سرعة بديهتك ودقتك تضعتك في صدارة المتنافسين. واصل هذا التألق وتحدَّ أصدقاءك الآن!',
      badgeColorClass: 'text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/40 border-emerald-200 dark:border-emerald-800',
    };
  }
  if (percent >= 70) {
    return {
      tierTitle: 'نتيجة جيدة جداً',
      message:
        'مستوى معرفي قوي وحضور رائع! أنت قريب جداً من العلامة الكاملة — جولة إضافية سترفع رصيدك للقمة.',
      badgeColorClass: 'text-sky-700 dark:text-sky-300 bg-sky-50 dark:bg-sky-950/40 border-sky-200 dark:border-sky-800',
    };
  }
  if (percent >= 50) {
    return {
      tierTitle: 'نتيجة متوسطة',
      message:
        'بداية موفقة وإجابات واعدة! تصفّح مراجعة الأسئلة لترسيخ المعلومات وجرّب جولة جديدة لتتجاوز نتيجتك الحالية.',
      badgeColorClass: 'text-amber-800 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/40 border-amber-200 dark:border-amber-800',
    };
  }
  return {
    tierTitle: 'نتيجة تحتاج إلى تحسين',
    message:
      'كل جولة هي فرصة جديدة لاكتشاف معلومات لم تكن تعرفها من قبل. راجع الإجابات الصحيحة وابدأ المحاولة التالية بثقة!',
    badgeColorClass: 'text-rose-700 dark:text-rose-300 bg-rose-50 dark:bg-rose-950/40 border-rose-200 dark:border-rose-800',
  };
}

function computeDialectRanking(
  questions: ShuffledObjectiveQuestion[],
  answers: ActiveRoundAnswer[]
): {
  topCountry: ArabDialectCountry;
  rankings: Array<{ country: ArabDialectCountry; percent: number; score: number }>;
} {
  const scores: Record<string, number> = {};
  for (const country of ARAB_DIALECT_COUNTRIES) {
    scores[country] = 0;
  }

  const qMap = new Map(questions.map((q) => [q.id, q]));

  for (const ans of answers) {
    const q = qMap.get(ans.questionId);
    if (!q) continue;
    const targetCountry = q.country;
    if (ans.isCorrect && targetCountry) {
      const speedFactor = Math.max(0, (15000 - ans.responseTimeMs) / 15000);
      scores[targetCountry] = (scores[targetCountry] ?? 0) + 3 + speedFactor;
    } else if (!ans.isCorrect && ans.selectedIndex >= 0) {
      const chosenText = q.shuffledOptions[ans.selectedIndex];
      const matchedCountry = ARAB_DIALECT_COUNTRIES.find((c) => c === chosenText);
      if (matchedCountry) {
        scores[matchedCountry] = (scores[matchedCountry] ?? 0) + 0.6;
      }
    }
  }

  const sorted = ARAB_DIALECT_COUNTRIES.map((country) => ({
    country,
    score: scores[country] ?? 0,
  })).sort((a, b) => b.score - a.score);

  const maxScore = sorted[0]?.score ?? 0;
  const totalCorrect = answers.filter((a) => a.isCorrect).length;
  const denom = Math.max(1, answers.length);

  const rankings = sorted.map((entry, idx) => {
    if (maxScore <= 0) {
      return { country: entry.country, score: entry.score, percent: idx === 0 ? 35 : 20 };
    }
    const baseConfidence = Math.min(96, Math.max(58, Math.round(52 + (totalCorrect / denom) * 44)));
    const relative = Math.round((entry.score / maxScore) * baseConfidence);
    return {
      country: entry.country,
      score: entry.score,
      percent: Math.max(12, relative),
    };
  });

  return {
    topCountry: rankings[0].country,
    rankings: rankings.slice(0, 4),
  };
}

export const ObjectiveQuizView: React.FC<ObjectiveQuizViewProps> = ({
  section,
  userData,
  autoResume = false,
  incomingChallenge = null,
  onClearChallenge,
  onRecordChallengeComparison,
  onTriggerConfetti,
  onSaveActiveRound,
  onComplete,
  onToggleSound,
  onGoHome,
}) => {
  const sectionMeta = QUIZ_SECTIONS.find((s) => s.id === section)!;
  const todayUtc = getUtcDateString();
  const isDailyCompletedToday =
    section === 'daily' && userData.dailyQuiz?.utcDate === todayUtc;
  const isChallengeMode = Boolean(incomingChallenge && incomingChallenge.id === section);

  const savedRound = isChallengeMode ? null : userData.activeRounds[section] ?? null;

  const subCategories = useMemo(() => {
    if (section === 'general') {
      return ['الكل', ...Array.from(new Set(GENERAL_QUESTIONS.map((q) => q.subCategory)))];
    }
    if (section === 'football') {
      return ['الكل', ...Array.from(new Set(FOOTBALL_QUESTIONS.map((q) => q.subCategory)))];
    }
    return ['الكل'];
  }, [section]);

  const [subFilter, setSubFilter] = useState<string>(
    isChallengeMode && incomingChallenge ? incomingChallenge.sf : savedRound?.subFilter ?? 'الكل'
  );

  const [phase, setPhase] = useState<'intro' | 'playing' | 'summary'>(() => {
    if (isChallengeMode) return 'intro';
    if (isDailyCompletedToday) return 'summary';
    if (autoResume && savedRound && savedRound.answers.length < savedRound.questions.length) {
      return 'playing';
    }
    return 'intro';
  });

  const [round, setRound] = useState<ActiveRoundState | null>(() => {
    if (!isChallengeMode && autoResume && savedRound && !isDailyCompletedToday) {
      return savedRound;
    }
    return null;
  });

  const [normalSecLeft, setNormalSecLeft] = useState<number>(NORMAL_QUESTION_SECONDS);
  const [normalMaxSec, setNormalMaxSec] = useState<number>(NORMAL_QUESTION_SECONDS);
  const [speedSecLeft, setSpeedSecLeft] = useState<number>(SPEED_INITIAL_SECONDS);
  const [speedBonusFlash, setSpeedBonusFlash] = useState<boolean>(false);
  const [celebratePulse, setCelebratePulse] = useState<boolean>(false);
  const [countdownMs, setCountdownMs] = useState(() => getMsUntilNextUtcMidnight());
  const [showReview, setShowReview] = useState(false);

  const [completedSummary, setCompletedSummary] = useState<{
    round: ActiveRoundState;
    xpEarned: number;
    rewards: CompletionRewardSummary;
    challengeRecord: ChallengeComparisonRecord | null;
  } | null>(null);

  const timerIntervalRef = useRef<number | null>(null);
  const autoAdvanceTimerRef = useRef<number | null>(null);
  const roundRef = useRef<ActiveRoundState | null>(round);
  const finishingRef = useRef(false);

  useEffect(() => {
    roundRef.current = round;
  }, [round]);

  const clearTimers = useCallback(() => {
    if (timerIntervalRef.current !== null) {
      window.clearInterval(timerIntervalRef.current);
      timerIntervalRef.current = null;
    }
    if (autoAdvanceTimerRef.current !== null) {
      window.clearTimeout(autoAdvanceTimerRef.current);
      autoAdvanceTimerRef.current = null;
    }
  }, []);

  useEffect(() => {
    return () => {
      clearTimers();
    };
  }, [clearTimers]);

  // Live UTC countdown when Daily Quiz is completed
  useEffect(() => {
    if (section !== 'daily') return;
    const id = window.setInterval(() => {
      setCountdownMs(getMsUntilNextUtcMidnight());
    }, 1000);
    return () => window.clearInterval(id);
  }, [section]);

  const finalizeRound = useCallback(
    (finalRound: ActiveRoundState) => {
      if (finishingRef.current) return;
      finishingRef.current = true;
      clearTimers();

      const totalQuestions =
        finalRound.section === 'speed'
          ? finalRound.answers.length
          : finalRound.questions.length;
      const durationSeconds = Math.max(
        1,
        Math.round((Date.now() - finalRound.startedAt) / 1000)
      );

      const xpBreakdown = calculateObjectiveXp({
        section: finalRound.section,
        correctCount: finalRound.correctCount,
        totalQuestions,
        maxRoundCombo: finalRound.maxRoundCombo,
      });

      const dialectStats =
        finalRound.section === 'dialects'
          ? computeDialectRanking(finalRound.questions, finalRound.answers)
          : null;

      const rewards = onComplete({
        sectionId: finalRound.section,
        title:
          finalRound.subFilter !== 'الكل'
            ? `${sectionMeta.title}: ${finalRound.subFilter}`
            : sectionMeta.title,
        correctCount: finalRound.correctCount,
        wrongCount: finalRound.wrongCount,
        totalQuestions,
        durationSeconds,
        pointsEarned: finalRound.scorePoints,
        xpEarned: xpBreakdown.totalXp,
        maxRoundCombo: finalRound.maxRoundCombo,
        topDialectCountry: dialectStats?.topCountry,
        dailyPayload:
          finalRound.section === 'daily'
            ? {
                questionIds: finalRound.questions.map((q) => q.id),
                answers: finalRound.answers.map((a) => a.selectedIndex),
              }
            : undefined,
      });

      const percent =
        totalQuestions > 0 ? Math.round((finalRound.correctCount / totalQuestions) * 100) : 0;

      let challengeRecord: ChallengeComparisonRecord | null = null;
      if (isChallengeMode && incomingChallenge) {
        const myBetter =
          finalRound.scorePoints > incomingChallenge.pts ||
          (finalRound.scorePoints === incomingChallenge.pts && percent > incomingChallenge.pct);
        const friendBetter =
          finalRound.scorePoints < incomingChallenge.pts ||
          (finalRound.scorePoints === incomingChallenge.pts && percent < incomingChallenge.pct);
        const winner: ChallengeComparisonRecord['winner'] = myBetter
          ? 'me'
          : friendBetter
          ? 'friend'
          : 'tie';
        challengeRecord = {
          id: `chl_${Date.now()}`,
          timestamp: Date.now(),
          sectionId: finalRound.section,
          quizTitle: incomingChallenge.qt,
          friendName: incomingChallenge.fn,
          friendCorrect: incomingChallenge.sc,
          friendTotal: incomingChallenge.tot,
          friendPoints: incomingChallenge.pts,
          friendPercent: incomingChallenge.pct,
          myCorrect: finalRound.correctCount,
          myTotal: totalQuestions,
          myPoints: finalRound.scorePoints,
          myPercent: percent,
          winner,
        };
        onRecordChallengeComparison?.(challengeRecord);
      }

      playFeedbackSound(
        rewards.levelUp ? 'levelUp' : 'finish',
        userData.settings.soundEnabled,
        false,
        userData.settings.vibrationEnabled
      );

      const shouldCelebrate =
        percent >= 85 ||
        rewards.newlyUnlockedBadgeIds.length > 0 ||
        rewards.levelUp !== null ||
        finalRound.maxRoundCombo >= 8 ||
        challengeRecord?.winner === 'me';

      if (shouldCelebrate) {
        onTriggerConfetti?.();
      }

      setCompletedSummary({
        round: finalRound,
        xpEarned: xpBreakdown.totalXp,
        rewards,
        challengeRecord,
      });
      setPhase('summary');
    },
    [
      clearTimers,
      incomingChallenge,
      isChallengeMode,
      onComplete,
      onRecordChallengeComparison,
      onTriggerConfetti,
      sectionMeta.title,
      userData.settings.soundEnabled,
      userData.settings.vibrationEnabled,
    ]
  );

  // Resolve timeout for 15s normal mode
  const handleNormalTimeout = useCallback(() => {
    const active = roundRef.current;
    if (!active || active.isCurrentResolved) return;
    const currentQ = active.questions[active.currentIndex];
    if (!currentQ) return;
    if (active.answers.some((a) => a.questionId === currentQ.id)) return;

    clearTimers();
    playFeedbackSound(
      'wrong',
      userData.settings.soundEnabled,
      false,
      userData.settings.vibrationEnabled
    );

    const timeoutAnswer: ActiveRoundAnswer = {
      questionId: currentQ.id,
      selectedIndex: -1,
      isCorrect: false,
      timedOut: true,
      skipped: false,
      pointsEarned: 0,
      basePoints: 0,
      speedBonus: 0,
      multiplier: 1,
      responseTimeMs: NORMAL_QUESTION_SECONDS * 1000,
    };

    const nextRound: ActiveRoundState = {
      ...active,
      answers: [...active.answers, timeoutAnswer],
      combo: 0,
      wrongCount: active.wrongCount + 1,
      questionRemainingSec: 0,
      questionDeadlineTs: null,
      isCurrentResolved: true,
    };

    setNormalSecLeft(0);
    setRound(nextRound);
    if (!isChallengeMode) {
      onSaveActiveRound(section, nextRound);
    }
  }, [
    clearTimers,
    isChallengeMode,
    onSaveActiveRound,
    section,
    userData.settings.soundEnabled,
    userData.settings.vibrationEnabled,
  ]);

  // Single timer controller effect for active gameplay
  useEffect(() => {
    clearTimers();
    if (phase !== 'playing' || !round) return;

    if (section === 'speed') {
      const now = Date.now();
      let deadline = round.speedDeadlineTs;
      if (!deadline) {
        deadline = now + round.speedRemainingSec * 1000;
        const synced = { ...round, speedDeadlineTs: deadline };
        setRound(synced);
        onSaveActiveRound(section, synced);
      }

      const initialRem = Math.max(0, Math.ceil((deadline - now) / 1000));
      setSpeedSecLeft(initialRem);
      if (initialRem <= 0) {
        finalizeRound(round);
        return;
      }

      timerIntervalRef.current = window.setInterval(() => {
        const active = roundRef.current;
        if (!active || !active.speedDeadlineTs) return;
        const remMs = active.speedDeadlineTs - Date.now();
        const remSec = Math.max(0, Math.ceil(remMs / 1000));
        setSpeedSecLeft(remSec);
        if (remMs <= 0) {
          clearTimers();
          finalizeRound({ ...active, speedRemainingSec: 0, speedDeadlineTs: null });
        }
      }, 150);

      return () => clearTimers();
    }

    // Normal 15s per-question timer
    if (round.isCurrentResolved) {
      setNormalSecLeft(round.questionRemainingSec);
      return;
    }

    const now = Date.now();
    let deadline = round.questionDeadlineTs;
    if (!deadline) {
      const baseRem = round.questionRemainingSec > 0 ? round.questionRemainingSec : NORMAL_QUESTION_SECONDS;
      deadline = now + baseRem * 1000;
      const synced: ActiveRoundState = { ...round, questionDeadlineTs: deadline };
      setRound(synced);
      onSaveActiveRound(section, synced);
    }

    const remMsInit = deadline - now;
    const remSecInit = Math.max(0, remMsInit / 1000);
    setNormalMaxSec(Math.max(NORMAL_QUESTION_SECONDS, Math.ceil(remSecInit)));
    setNormalSecLeft(remSecInit);

    if (remMsInit <= 0) {
      handleNormalTimeout();
      return;
    }

    timerIntervalRef.current = window.setInterval(() => {
      const active = roundRef.current;
      if (!active || active.isCurrentResolved || !active.questionDeadlineTs) return;
      const remMs = active.questionDeadlineTs - Date.now();
      if (remMs <= 0) {
        setNormalSecLeft(0);
        handleNormalTimeout();
      } else {
        setNormalSecLeft(remMs / 1000);
      }
    }, 100);

    return () => clearTimers();
  }, [
    phase,
    round?.roundId,
    round?.currentIndex,
    round?.isCurrentResolved,
    round?.questionDeadlineTs,
    round?.speedDeadlineTs,
    section,
    clearTimers,
    finalizeRound,
    handleNormalTimeout,
    onSaveActiveRound,
  ]);

  const handleStartNewRound = () => {
    markUserAudioInteraction();
    clearTimers();
    finishingRef.current = false;
    setCompletedSummary(null);
    setShowReview(false);
    const fresh = createFreshActiveRound(
      section,
      subFilter,
      isChallengeMode ? incomingChallenge : null
    );
    setNormalMaxSec(NORMAL_QUESTION_SECONDS);
    setNormalSecLeft(NORMAL_QUESTION_SECONDS);
    setSpeedSecLeft(SPEED_INITIAL_SECONDS);
    setRound(fresh);
    if (!isChallengeMode) {
      onSaveActiveRound(section, fresh);
    }
    setPhase('playing');
  };

  const handleResumeSavedRound = () => {
    if (!savedRound) return;
    markUserAudioInteraction();
    clearTimers();
    finishingRef.current = false;
    const now = Date.now();
    const resumed: ActiveRoundState = {
      ...savedRound,
      questionDeadlineTs:
        savedRound.section !== 'speed' && !savedRound.isCurrentResolved
          ? now + Math.max(1, savedRound.questionRemainingSec) * 1000
          : savedRound.questionDeadlineTs,
      speedDeadlineTs:
        savedRound.section === 'speed'
          ? now + Math.max(1, savedRound.speedRemainingSec) * 1000
          : null,
    };
    setRound(resumed);
    onSaveActiveRound(section, resumed);
    setPhase('playing');
  };

  const handleExitRoundToHome = () => {
    clearTimers();
    const active = roundRef.current;
    if (active && phase === 'playing') {
      const paused: ActiveRoundState = {
        ...active,
        questionRemainingSec:
          active.section !== 'speed' && !active.isCurrentResolved
            ? Math.max(1, Math.ceil(normalSecLeft))
            : active.questionRemainingSec,
        questionDeadlineTs: null,
        speedRemainingSec:
          active.section === 'speed' ? Math.max(1, speedSecLeft) : active.speedRemainingSec,
        speedDeadlineTs: null,
      };
      onSaveActiveRound(section, paused);
    }
    onGoHome();
  };

  const advanceToNextQuestion = useCallback(
    (sourceRound: ActiveRoundState) => {
      clearTimers();
      if (sourceRound.currentIndex + 1 >= sourceRound.questions.length) {
        finalizeRound(sourceRound);
        return;
      }

      const now = Date.now();
      const nextRound: ActiveRoundState = {
        ...sourceRound,
        currentIndex: sourceRound.currentIndex + 1,
        eliminatedIndices: [],
        questionRemainingSec: NORMAL_QUESTION_SECONDS,
        questionDeadlineTs:
          sourceRound.section === 'speed' ? null : now + NORMAL_QUESTION_SECONDS * 1000,
        isCurrentResolved: false,
      };

      setNormalMaxSec(NORMAL_QUESTION_SECONDS);
      setNormalSecLeft(NORMAL_QUESTION_SECONDS);
      setRound(nextRound);
      onSaveActiveRound(section, nextRound);
    },
    [clearTimers, finalizeRound, onSaveActiveRound, section]
  );

  const handleSelectOption = (optionIdx: number) => {
    markUserAudioInteraction();
    const active = roundRef.current;
    if (!active || active.isCurrentResolved) return;
    const currentQ = active.questions[active.currentIndex];
    if (!currentQ) return;
    if (active.eliminatedIndices.includes(optionIdx)) return;
    if (active.answers.some((a) => a.questionId === currentQ.id)) return;

    const isSpeed = active.section === 'speed';
    if (!isSpeed) {
      clearTimers();
    }

    const isCorrect = optionIdx === currentQ.shuffledCorrectIndex;
    const nextCombo = isCorrect ? active.combo + 1 : 0;
    const nextMaxCombo = Math.max(active.maxRoundCombo, nextCombo);

    const remainingForPoints = isSpeed ? 10 : Math.max(0, normalSecLeft);
    const maxForPoints = isSpeed ? 15 : normalMaxSec;
    const pts = calculateQuestionPoints(isCorrect, remainingForPoints, maxForPoints, nextCombo);

    const responseTimeMs = isSpeed
      ? 2500
      : Math.max(200, Math.round((normalMaxSec - normalSecLeft) * 1000));

    playFeedbackSound(
      isCorrect ? 'correct' : 'wrong',
      userData.settings.soundEnabled,
      true,
      userData.settings.vibrationEnabled
    );

    if (isCorrect) {
      setCelebratePulse(true);
      window.setTimeout(() => setCelebratePulse(false), 550);
    }

    const answerRecord: ActiveRoundAnswer = {
      questionId: currentQ.id,
      selectedIndex: optionIdx,
      isCorrect,
      timedOut: false,
      skipped: false,
      pointsEarned: pts.totalPoints,
      basePoints: pts.basePoints,
      speedBonus: pts.speedBonus,
      multiplier: pts.multiplier,
      responseTimeMs,
    };

    let nextSpeedDeadline = active.speedDeadlineTs;
    let nextSpeedBonusSec = active.speedBonusSecEarned;
    if (isSpeed && isCorrect && nextSpeedDeadline) {
      nextSpeedDeadline += SPEED_CORRECT_BONUS_SECONDS * 1000;
      nextSpeedBonusSec += SPEED_CORRECT_BONUS_SECONDS;
      setSpeedBonusFlash(true);
      window.setTimeout(() => setSpeedBonusFlash(false), 700);
    }

    const nextRound: ActiveRoundState = {
      ...active,
      answers: [...active.answers, answerRecord],
      scorePoints: active.scorePoints + pts.totalPoints,
      combo: nextCombo,
      maxRoundCombo: nextMaxCombo,
      correctCount: active.correctCount + (isCorrect ? 1 : 0),
      wrongCount: active.wrongCount + (isCorrect ? 0 : 1),
      questionRemainingSec: isSpeed ? active.questionRemainingSec : Math.max(0, Math.ceil(normalSecLeft)),
      questionDeadlineTs: null,
      speedDeadlineTs: nextSpeedDeadline,
      speedBonusSecEarned: nextSpeedBonusSec,
      isCurrentResolved: true,
    };

    setRound(nextRound);
    onSaveActiveRound(section, nextRound);

    if (isSpeed) {
      autoAdvanceTimerRef.current = window.setTimeout(() => {
        const latest = roundRef.current;
        if (!latest) return;
        if (latest.speedDeadlineTs && latest.speedDeadlineTs <= Date.now()) {
          finalizeRound(latest);
        } else {
          advanceToNextQuestion(latest);
        }
      }, 450);
      return;
    }

    if (userData.settings.autoAdvance) {
      autoAdvanceTimerRef.current = window.setTimeout(() => {
        const latest = roundRef.current;
        if (latest) advanceToNextQuestion(latest);
      }, 1500);
    }
  };

  // Lifelines (50:50, Skip, +10s)
  const handleUseFiftyFifty = () => {
    markUserAudioInteraction();
    const active = roundRef.current;
    if (!active || active.isCurrentResolved || active.lifelines.fiftyFiftyUsed) return;
    const currentQ = active.questions[active.currentIndex];
    if (!currentQ) return;

    const wrongIndices = [0, 1, 2, 3].filter((i) => i !== currentQ.shuffledCorrectIndex);
    const toEliminate = shuffleArray(wrongIndices).slice(0, 2);

    playFeedbackSound(
      'lifeline',
      userData.settings.soundEnabled,
      true,
      userData.settings.vibrationEnabled
    );
    const nextRound: ActiveRoundState = {
      ...active,
      eliminatedIndices: toEliminate,
      lifelines: { ...active.lifelines, fiftyFiftyUsed: true },
    };
    setRound(nextRound);
    if (!isChallengeMode) onSaveActiveRound(section, nextRound);
  };

  const handleUseAddTenSeconds = () => {
    markUserAudioInteraction();
    const active = roundRef.current;
    if (!active || active.isCurrentResolved || active.lifelines.addTimeUsed || !active.questionDeadlineTs) {
      return;
    }

    playFeedbackSound(
      'lifeline',
      userData.settings.soundEnabled,
      true,
      userData.settings.vibrationEnabled
    );
    const addedMs = 10 * 1000;
    const nextDeadline = active.questionDeadlineTs + addedMs;
    const nextSec = Math.ceil((nextDeadline - Date.now()) / 1000);

    setNormalMaxSec((prev) => Math.max(prev, nextSec));
    setNormalSecLeft(nextSec);

    const nextRound: ActiveRoundState = {
      ...active,
      questionDeadlineTs: nextDeadline,
      questionRemainingSec: nextSec,
      lifelines: { ...active.lifelines, addTimeUsed: true },
    };
    setRound(nextRound);
    if (!isChallengeMode) onSaveActiveRound(section, nextRound);
  };

  const handleUseSkip = () => {
    markUserAudioInteraction();
    const active = roundRef.current;
    if (!active || active.isCurrentResolved || active.lifelines.skipUsed) return;
    const currentQ = active.questions[active.currentIndex];
    if (!currentQ) return;
    if (active.answers.some((a) => a.questionId === currentQ.id)) return;

    clearTimers();
    playFeedbackSound(
      'lifeline',
      userData.settings.soundEnabled,
      true,
      userData.settings.vibrationEnabled
    );

    const skippedAnswer: ActiveRoundAnswer = {
      questionId: currentQ.id,
      selectedIndex: -2,
      isCorrect: false,
      timedOut: false,
      skipped: true,
      pointsEarned: 0,
      basePoints: 0,
      speedBonus: 0,
      multiplier: 1,
      responseTimeMs: 0,
    };

    const updatedRound: ActiveRoundState = {
      ...active,
      answers: [...active.answers, skippedAnswer],
      lifelines: { ...active.lifelines, skipUsed: true },
      isCurrentResolved: true,
      questionDeadlineTs: null,
    };

    setRound(updatedRound);
    if (!isChallengeMode) onSaveActiveRound(section, updatedRound);
    advanceToNextQuestion(updatedRound);
  };

  // ================= 1. INTRO SCREEN (REQUIRED FOR ALL SECTIONS) =================
  if (phase === 'intro') {
    const hasResumableRound =
      savedRound !== null &&
      savedRound.answers.length < savedRound.questions.length &&
      (section !== 'daily' || savedRound.utcDate === todayUtc);

    const questionCountText =
      section === 'daily'
        ? '10 أسئلة'
        : section === 'speed'
        ? 'أسئلة متتالية من 104 سؤال'
        : '15 سؤالاً';
    const durationText =
      section === 'speed' ? '60 ثانية (+2 ث لكل إجابة صحيحة)' : '15 ثانية لكل سؤال';

    return (
      <div className="max-w-3xl mx-auto animate-pop-in">
        <div className="rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 sm:p-10 shadow-sm">
          {isChallengeMode && incomingChallenge ? (
            <div className="mb-7 p-5 sm:p-6 rounded-2xl bg-gradient-to-l from-amber-500/15 via-orange-500/10 to-indigo-500/10 border border-amber-300 dark:border-amber-700 text-center space-y-2.5">
              <div className="text-xs font-bold text-amber-800 dark:text-amber-300">
                دعوة تحدي صديق
              </div>
              <h2 className="text-xl sm:text-2xl font-bold text-slate-900 dark:text-white leading-snug">
                {incomingChallenge.fn} حقق نتيجة {incomingChallenge.sc} / {incomingChallenge.tot} ({incomingChallenge.pct}% · {incomingChallenge.pts} نقطة).
                <br />
                هل تستطيع التفوق عليه؟
              </h2>
              <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed max-w-xl mx-auto">
                ستخوض نفس الاختبار وبنفس مجموعة الأسئلة وترتيبها للمنافسة العادلة. ملاحظة: نتيجة الصديق مضمّنة في الرابط وهي قابلة للتعديل وليست موثقة من خادم.
              </p>
            </div>
          ) : (
            <div className="text-center">
              <div
                className={`w-20 h-20 mx-auto rounded-2xl bg-gradient-to-br ${sectionMeta.gradient} text-white flex items-center justify-center mb-5 shadow-md`}
              >
                <SectionIconSvg sectionId={section} className="w-10 h-10" />
              </div>
              <h1 className="text-2xl sm:text-3xl font-bold text-slate-900 dark:text-white mb-2">
                {sectionMeta.title}
              </h1>
              <p className="text-slate-600 dark:text-slate-300 text-sm sm:text-base leading-relaxed max-w-xl mx-auto mb-6">
                {sectionMeta.description}
              </p>
            </div>
          )}

          {/* Info Metrics */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 max-w-2xl mx-auto mb-6">
            <div className="rounded-2xl bg-slate-50 dark:bg-slate-800/70 p-4 text-center border border-slate-200/80 dark:border-slate-700/60">
              <div className="text-xs text-slate-500 dark:text-slate-400">عدد الأسئلة</div>
              <div className="text-base font-bold text-slate-900 dark:text-white mt-1">
                {isChallengeMode && incomingChallenge
                  ? `${incomingChallenge.qIds.length || incomingChallenge.tot} سؤالاً`
                  : questionCountText}
              </div>
            </div>
            <div className="rounded-2xl bg-slate-50 dark:bg-slate-800/70 p-4 text-center border border-slate-200/80 dark:border-slate-700/60">
              <div className="text-xs text-slate-500 dark:text-slate-400">المدة الزمنية</div>
              <div className="text-base font-bold text-slate-900 dark:text-white mt-1">
                {durationText}
              </div>
            </div>
            <div className="rounded-2xl bg-slate-50 dark:bg-slate-800/70 p-4 text-center border border-slate-200/80 dark:border-slate-700/60">
              <div className="text-xs text-slate-500 dark:text-slate-400">نظام النقاط</div>
              <div className="text-base font-bold text-slate-900 dark:text-white mt-1">
                10 + سرعة + Combo
              </div>
            </div>
          </div>

          {/* Optional Sub-Topic Selector for General / Football (Hidden during fixed friend challenge) */}
          {!isChallengeMode && (section === 'general' || section === 'football') && (
            <div className="mb-6 p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700/70">
              <div className="text-xs font-semibold text-slate-600 dark:text-slate-300 mb-2.5">
                تخصيص موضوع الأسئلة:
              </div>
              <div className="flex flex-wrap gap-1.5">
                {subCategories.map((topic) => (
                  <button
                    key={topic}
                    type="button"
                    onClick={() => setSubFilter(topic)}
                    className={`min-h-[38px] px-3 py-1.5 rounded-xl text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                      subFilter === topic
                        ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-900'
                        : 'bg-white text-slate-700 border border-slate-200 hover:bg-slate-100 dark:bg-slate-900 dark:text-slate-300 dark:border-slate-700'
                    }`}
                  >
                    {topic}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Rules Summary */}
          <div className="mb-7 text-xs sm:text-sm text-slate-600 dark:text-slate-400 text-center space-y-1">
            {section === 'speed' ? (
              <p>كل إجابة صحيحة تضيف +2 ثانية للوقت وتضاعف نقاط السلسلة المتتالية.</p>
            ) : (
              <p>تتوفر 3 وسائل مساعدة لمرة واحدة في الجولة: حذف إجابتين، تخطي السؤال، وإضافة 10 ثوانٍ.</p>
            )}
          </div>

          {/* Start / Resume / Back Actions */}
          <div className="flex flex-col sm:flex-row items-center justify-center gap-3">
            {isChallengeMode ? (
              <button
                type="button"
                onClick={handleStartNewRound}
                className="w-full sm:w-auto min-h-[52px] px-8 py-3 rounded-2xl bg-gradient-to-l from-amber-500 to-orange-600 text-white font-bold text-base shadow-md hover:opacity-95 active:scale-[0.99] transition-all cursor-pointer whitespace-nowrap"
              >
                ابدأ التحدي
              </button>
            ) : (
              <>
                {hasResumableRound && (
                  <button
                    type="button"
                    onClick={handleResumeSavedRound}
                    className={`w-full sm:w-auto min-h-[52px] px-7 py-3 rounded-2xl bg-gradient-to-l ${sectionMeta.gradient} text-white font-bold text-base shadow-md hover:opacity-95 transition-opacity cursor-pointer whitespace-nowrap`}
                  >
                    استكمال الجولة المحفوظة ({savedRound!.currentIndex + 1}/{savedRound!.questions.length})
                  </button>
                )}

                {(!hasResumableRound || section !== 'daily') && (
                  <button
                    type="button"
                    onClick={handleStartNewRound}
                    className={`w-full sm:w-auto min-h-[52px] px-8 py-3 rounded-2xl ${
                      hasResumableRound
                        ? 'bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900'
                        : `bg-gradient-to-l ${sectionMeta.gradient} text-white shadow-md`
                    } font-bold text-base hover:opacity-95 active:scale-[0.99] transition-all cursor-pointer whitespace-nowrap`}
                  >
                    {hasResumableRound ? 'بدء جولة جديدة' : 'ابدأ الاختبار'}
                  </button>
                )}
              </>
            )}

            <button
              type="button"
              onClick={() => {
                onClearChallenge?.();
                onGoHome();
              }}
              className="w-full sm:w-auto min-h-[52px] px-6 py-3 rounded-2xl border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 font-semibold text-base hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer whitespace-nowrap"
            >
              العودة للرئيسية
            </button>
          </div>

          <AdPlacementCard placementId="sectionIntro" variant="compact" className="mt-6" />
        </div>
      </div>
    );
  }

  // ================= 2. SUMMARY / LOCKED DAILY SCREEN =================
  if (phase === 'summary') {
    const activeSummaryRound = completedSummary?.round ?? null;
    const dailyRecord = isDailyCompletedToday ? userData.dailyQuiz : null;

    const finalCorrect = activeSummaryRound
      ? activeSummaryRound.correctCount
      : dailyRecord?.score ?? 0;
    const finalWrong = activeSummaryRound
      ? activeSummaryRound.wrongCount
      : Math.max(0, (dailyRecord?.total ?? 10) - (dailyRecord?.score ?? 0));
    const finalTotal = activeSummaryRound
      ? section === 'speed'
        ? activeSummaryRound.answers.length
        : activeSummaryRound.questions.length
      : dailyRecord?.total ?? 10;
    const finalPoints = activeSummaryRound
      ? activeSummaryRound.scorePoints
      : dailyRecord?.pointsEarned ?? 0;
    const finalXp = completedSummary?.xpEarned ?? dailyRecord?.xpEarned ?? 0;
    const finalMaxCombo = activeSummaryRound?.maxRoundCombo ?? 0;

    const percent = finalTotal > 0 ? Math.round((finalCorrect / finalTotal) * 100) : 0;

    const dialectSummary =
      section === 'dialects' && activeSummaryRound && activeSummaryRound.answers.length > 0
        ? computeDialectRanking(activeSummaryRound.questions, activeSummaryRound.answers)
        : null;

    const shareMessage =
      section === 'dialects' && dialectSummary
        ? `اختبرت لهجتي في تطبيق «اختبارات عربية» وكانت النتيجة الأقرب: ${dialectSummary.topCountry} بنسبة ${dialectSummary.rankings[0].percent}%!`
        : section === 'speed'
        ? `حققت ${finalCorrect} إجابة صحيحة و${finalPoints} نقطة في تحدي السرعة بتطبيق «اختبارات عربية»!`
        : `حققت ${finalCorrect} من ${finalTotal} (${percent}%) و${finalPoints} نقطة في قسم «${sectionMeta.title}» بتطبيق «اختبارات عربية»!`;

    // Review list: either from current finished round OR reconstructed from saved Daily Quiz
    const reviewQuestions =
      activeSummaryRound?.questions ??
      (section === 'daily' && dailyRecord
        ? getDeterministicDailyQuestions(ALL_OBJECTIVE_QUESTIONS, todayUtc)
        : []);
    const reviewAnswers =
      activeSummaryRound?.answers ??
      (dailyRecord
        ? dailyRecord.answers.map((sel, idx) => ({
            questionId: reviewQuestions[idx]?.id ?? `d_${idx}`,
            selectedIndex: sel,
            isCorrect: sel === reviewQuestions[idx]?.shuffledCorrectIndex,
            timedOut: sel === -1,
            skipped: sel === -2,
            pointsEarned: 0,
            basePoints: 0,
            speedBonus: 0,
            multiplier: 1,
            responseTimeMs: 0,
          }))
        : []);

    const levelUpInfo = completedSummary?.rewards.levelUp ?? null;
    const newBadges = completedSummary?.rewards.newlyUnlockedBadgeIds ?? [];
    const newMissions = completedSummary?.rewards.newlyCompletedMissionIds ?? [];
    const challengeRec = completedSummary?.challengeRecord ?? null;
    const levelInfo = calculateLevelInfo(userData.xp);
    const motivational = getMotivationalResultFeedback(percent);

    const quizDisplayTitle =
      activeSummaryRound && activeSummaryRound.subFilter !== 'الكل'
        ? `${sectionMeta.title}: ${activeSummaryRound.subFilter}`
        : sectionMeta.title;

    const roundSeedNumber = activeSummaryRound?.roundId
      ? Number(activeSummaryRound.roundId.split('_')[1]) || 12345
      : 12345;

    const challengePayload: FriendChallengePayload | null =
      finalTotal > 0 && reviewQuestions.length > 0
        ? {
            v: 1,
            id: section,
            sf: activeSummaryRound?.subFilter ?? 'الكل',
            qt: quizDisplayTitle,
            fn: userData.profile.displayName,
            sc: finalCorrect,
            tot: finalTotal,
            pts: finalPoints,
            pct: percent,
            rs: roundSeedNumber,
            qIds: reviewQuestions.slice(0, 35).map((q) => q.id),
          }
        : null;

    const cardColors: Record<Exclude<SectionId, 'personality'>, [string, string]> = {
      daily: ['#d97706', '#ea580c'],
      dialects: ['#059669', '#0d9488'],
      general: ['#0284c7', '#2563eb'],
      football: ['#e11d48', '#dc2626'],
      speed: ['#9333ea', '#db2777'],
    };

    const totalCompletedQuizzes = Object.values(userData.sectionStats).reduce(
      (sum, s) => sum + s.quizzesPlayed,
      0
    );

    return (
      <div className="max-w-3xl mx-auto space-y-6 animate-pop-in">
        <div className="rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 sm:p-8 shadow-sm">
          {/* Header: Quiz Name, User Rank & Points/XP */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 border-b border-slate-200 dark:border-slate-800">
            <div className="flex items-center gap-4">
              <div
                className={`w-14 h-14 rounded-2xl bg-gradient-to-br ${sectionMeta.gradient} text-white flex items-center justify-center shrink-0 shadow-sm`}
              >
                <SectionIconSvg sectionId={section} className="w-7 h-7" />
              </div>
              <div>
                <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                  {quizDisplayTitle} · لقبك: {levelInfo.title} (المستوى {levelInfo.level})
                </p>
                <h1 className="text-2xl font-bold text-slate-900 dark:text-white mt-0.5">
                  {section === 'daily'
                    ? 'نتيجة اختبار اليوم الموحّد'
                    : section === 'speed'
                    ? 'انتهى وقت تحدي السرعة!'
                    : section === 'dialects'
                    ? `الأقرب إلى إجاباتك: ${dialectSummary?.topCountry ?? 'تنوع عربي'}`
                    : 'ملخص نتيجة الاختبار'}
                </h1>
              </div>
            </div>

            <div className="flex items-center gap-5 text-right sm:text-left">
              <div>
                <div className="text-xs text-slate-500 dark:text-slate-400">مجموع النقاط</div>
                <div className="text-2xl font-bold tabular-nums text-indigo-600 dark:text-indigo-400">
                  {finalPoints}
                </div>
              </div>
              <div>
                <div className="text-xs text-slate-500 dark:text-slate-400">الخبرة المكتسبة</div>
                <div className="text-2xl font-bold tabular-nums text-emerald-600 dark:text-emerald-400">
                  +{finalXp} XP
                </div>
              </div>
            </div>
          </div>

          {/* 4-Tier Dynamic Motivational Message */}
          <div className={`mt-5 p-4 rounded-2xl border ${motivational.badgeColorClass}`}>
            <div className="font-bold text-sm sm:text-base">{motivational.tierTitle}</div>
            <p className="text-xs sm:text-sm mt-1 leading-relaxed opacity-95">
              {motivational.message}
            </p>
          </div>

          {/* Numeric Summary Cards */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 my-6">
            <div className="rounded-2xl bg-slate-50 dark:bg-slate-800/70 p-4 text-center border border-slate-200/70 dark:border-slate-700/60">
              <div className="text-2xl font-bold tabular-nums text-emerald-600 dark:text-emerald-400">
                {finalCorrect} / {finalTotal}
              </div>
              <div className="text-xs text-slate-600 dark:text-slate-400 mt-1">إجابات صحيحة</div>
            </div>
            <div className="rounded-2xl bg-slate-50 dark:bg-slate-800/70 p-4 text-center border border-slate-200/70 dark:border-slate-700/60">
              <div className="text-2xl font-bold tabular-nums text-rose-600 dark:text-rose-400">
                {finalWrong}
              </div>
              <div className="text-xs text-slate-600 dark:text-slate-400 mt-1">إجابات خاطئة</div>
            </div>
            <div className="rounded-2xl bg-slate-50 dark:bg-slate-800/70 p-4 text-center border border-slate-200/70 dark:border-slate-700/60">
              <div className="text-2xl font-bold tabular-nums text-indigo-600 dark:text-indigo-400">
                {percent}%
              </div>
              <div className="text-xs text-slate-600 dark:text-slate-400 mt-1">نسبة الإجابات الصحيحة</div>
            </div>
            <div className="rounded-2xl bg-slate-50 dark:bg-slate-800/70 p-4 text-center border border-slate-200/70 dark:border-slate-700/60">
              <div className="text-2xl font-bold tabular-nums text-amber-600 dark:text-amber-400">
                {finalMaxCombo} متتالية
              </div>
              <div className="text-xs text-slate-600 dark:text-slate-400 mt-1">
                {section === 'speed' && activeSummaryRound
                  ? `أفضل سلسلة (+${activeSummaryRound.speedBonusSecEarned}ث وقت)`
                  : 'أفضل سلسلة حققتها'}
              </div>
            </div>
          </div>

          {/* Friends Challenge Comparison Screen */}
          {challengeRec && (
            <div className="my-6 p-5 rounded-2xl bg-gradient-to-l from-amber-500/10 to-indigo-500/10 border border-amber-300 dark:border-amber-700 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-lg font-bold text-slate-900 dark:text-white">
                  مقارنة التحدي مع {challengeRec.friendName}
                </h2>
                <span className="text-sm font-bold text-indigo-700 dark:text-indigo-300">
                  {challengeRec.winner === 'me'
                    ? 'الفائز: أنت!'
                    : challengeRec.winner === 'tie'
                    ? 'النتيجة: تعادل!'
                    : `الفائز: ${challengeRec.friendName}`}
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-center">
                <div className="rounded-xl bg-white dark:bg-slate-900 p-3.5 border border-slate-200 dark:border-slate-800">
                  <div className="text-xs text-slate-500 dark:text-slate-400">
                    نتيجة {challengeRec.friendName}
                  </div>
                  <div className="text-lg font-bold tabular-nums text-slate-900 dark:text-white mt-1">
                    {challengeRec.friendCorrect}/{challengeRec.friendTotal} ({challengeRec.friendPercent}%)
                  </div>
                  <div className="text-xs text-slate-600 dark:text-slate-400 tabular-nums">
                    {challengeRec.friendPoints} نقطة
                  </div>
                </div>

                <div className="rounded-xl bg-white dark:bg-slate-900 p-3.5 border border-indigo-200 dark:border-indigo-800">
                  <div className="text-xs text-slate-500 dark:text-slate-400">نتيجتك أنت</div>
                  <div className="text-lg font-bold tabular-nums text-indigo-600 dark:text-indigo-400 mt-1">
                    {challengeRec.myCorrect}/{challengeRec.myTotal} ({challengeRec.myPercent}%)
                  </div>
                  <div className="text-xs text-slate-600 dark:text-slate-400 tabular-nums">
                    {challengeRec.myPoints} نقطة
                  </div>
                </div>

                <div className="rounded-xl bg-white dark:bg-slate-900 p-3.5 border border-slate-200 dark:border-slate-800">
                  <div className="text-xs text-slate-500 dark:text-slate-400">الفرق بين النتيجتين</div>
                  <div className="text-lg font-bold tabular-nums text-amber-600 dark:text-amber-400 mt-1">
                    {Math.abs(challengeRec.myPoints - challengeRec.friendPoints)} نقطة
                  </div>
                  <div className="text-xs text-slate-600 dark:text-slate-400 tabular-nums">
                    فارق الدقة: {Math.abs(challengeRec.myPercent - challengeRec.friendPercent)}%
                  </div>
                </div>
              </div>

              <p className="text-sm font-medium text-slate-800 dark:text-slate-200">
                {challengeRec.winner === 'me'
                  ? 'تفوقت في التحدي بجدارة! أنشئ رابط تحدٍ جديداً وأرسل له نتيجتك لتستمر المنافسة.'
                  : challengeRec.winner === 'tie'
                  ? 'أداء متقارب للغاية! أعد المحاولة لكسر التعادل وتحقيق الصدارة.'
                  : 'منافسة قريبة وممتعة! جرّب جولة جديدة أو تحدَّ صديقك في قسم آخر.'}
              </p>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                ملاحظة: بيانات نتيجة الصديق مضمّنة داخل رابط التحدي للمنافسة الودية وهي قابلة للتعديل وليست نتيجة موثقة من خادم.
              </p>
            </div>
          )}

          {/* Level Up Celebration */}
          {levelUpInfo && (
            <div className="my-5 p-5 rounded-2xl bg-gradient-to-l from-amber-500/15 via-indigo-500/15 to-emerald-500/15 border border-amber-300 dark:border-amber-700 text-slate-900 dark:text-white animate-pop-in">
              <div className="text-base font-bold">
                مبارك الترقية! وصلت إلى المستوى {levelUpInfo.toLevel}: {levelUpInfo.toTitle}
              </div>
              <p className="text-sm text-slate-700 dark:text-slate-300 mt-1">
                استمر في التحدي لجمع المزيد من نقاط الخبرة وفتح الشارات الجديدة.
              </p>
            </div>
          )}

          {/* Newly Unlocked Badges & Daily Missions */}
          {(newBadges.length > 0 || newMissions.length > 0) && (
            <div className="my-5 p-4 rounded-2xl bg-indigo-50 dark:bg-indigo-950/30 border border-indigo-200 dark:border-indigo-900/60 text-sm text-indigo-950 dark:text-indigo-100 space-y-1.5">
              {newBadges.map((id) => {
                const b = ACHIEVEMENTS.find((x) => x.id === id);
                return b ? (
                  <p key={id} className="font-semibold">
                    شارة جديدة مفتوحة: {b.title} (+{b.xpReward} XP)
                  </p>
                ) : null;
              })}
              {newMissions.map((id) => {
                const m = DAILY_MISSIONS.find((x) => x.id === id);
                return m ? (
                  <p key={id} className="font-semibold">
                    تحدٍ يومي مكتمل: {m.title} (+{m.xpReward} XP)
                  </p>
                ) : null;
              })}
            </div>
          )}

          {/* Dialect Match Breakdown */}
          {section === 'dialects' && dialectSummary && (
            <div className="my-6 p-5 rounded-2xl bg-emerald-50/70 dark:bg-emerald-950/25 border border-emerald-200 dark:border-emerald-900/60">
              <div className="flex flex-wrap items-baseline justify-between gap-2 mb-4">
                <h2 className="text-lg font-bold text-slate-900 dark:text-white">
                  أقرب اللهجات لإجاباتك: {dialectSummary.topCountry} ({dialectSummary.rankings[0].percent}%)
                </h2>
                <span className="text-xs text-slate-600 dark:text-slate-400">
                  تقدير مبني على سرعة ودقة تعرفك على المفردات
                </span>
              </div>
              <div className="space-y-3">
                {dialectSummary.rankings.map((item) => (
                  <div key={item.country}>
                    <div className="flex justify-between text-sm font-medium mb-1">
                      <span className="text-slate-800 dark:text-slate-200">{item.country}</span>
                      <span className="tabular-nums text-emerald-700 dark:text-emerald-300">
                        {item.percent}%
                      </span>
                    </div>
                    <div className="h-2.5 rounded-full bg-white dark:bg-slate-800 overflow-hidden">
                      <div
                        className="h-full rounded-full bg-gradient-to-l from-emerald-500 to-teal-600 transition-all duration-500"
                        style={{ width: `${item.percent}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>
              <p className="mt-4 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                تنبيه: هذه النتيجة تخمين ترفيهي للتسلية وإبراز ثراء اللهجات العربية، وليست تحديداً مؤكداً للجنسية.
              </p>
            </div>
          )}

          {/* Daily Quiz UTC Lock & Countdown */}
          {section === 'daily' && !isChallengeMode && (
            <div className="my-6 p-5 rounded-2xl bg-amber-50/80 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-900/60 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <h2 className="text-base font-bold text-slate-900 dark:text-white">
                  أكملت اختبار اليوم ({todayUtc} UTC)
                </h2>
                <p className="text-sm text-slate-600 dark:text-slate-300 mt-1">
                  تم حفظ إجاباتك ومكافآتك. لا يمكن إعادة اختبار اليوم على هذا الجهاز حتى الغد.
                </p>
              </div>
              <div className="text-center sm:text-left shrink-0 bg-white dark:bg-slate-900 px-4 py-3 rounded-xl border border-amber-200 dark:border-amber-800">
                <div className="text-xs text-slate-500 dark:text-slate-400">موعد اختبار الغد</div>
                <div className="text-xl font-bold tabular-nums text-amber-600 dark:text-amber-400 mt-0.5" dir="ltr">
                  {formatCountdown(countdownMs)}
                </div>
              </div>
            </div>
          )}

          {/* Canvas PNG Share Card + Download + Text Copy + Friend Challenge + Safe Ad Button */}
          <ResultActionsPanel
            shareCardOptions={{
              quizTitle: quizDisplayTitle,
              resultHeadline:
                section === 'dialects' && dialectSummary
                  ? `الأقرب: ${dialectSummary.topCountry}`
                  : `${finalCorrect} من ${finalTotal}`,
              scoreDetail:
                section === 'speed'
                  ? `${finalCorrect} إجابة صحيحة في تحدي السرعة`
                  : `صحيحة: ${finalCorrect} · خاطئة: ${finalWrong} · أعلى سلسلة: ${finalMaxCombo}`,
              accuracyPercent: percent,
              userTitle: levelInfo.title,
              totalPoints: finalPoints,
              gradientColors: cardColors[section],
            }}
            shareTextFallback={shareMessage}
            challengePayload={challengePayload}
            completedQuizzesCount={totalCompletedQuizzes}
          />

          {/* Primary Navigation & Review Buttons */}
          <div className="flex flex-col sm:flex-row flex-wrap items-stretch sm:items-center gap-3 pt-5 mt-5 border-t border-slate-200 dark:border-slate-800">
            {section !== 'daily' && (
              <button
                type="button"
                onClick={() => {
                  if (isChallengeMode) onClearChallenge?.();
                  handleStartNewRound();
                }}
                className={`min-h-[48px] px-6 py-3 rounded-2xl bg-gradient-to-l ${sectionMeta.gradient} text-white font-bold text-sm sm:text-base shadow-sm hover:opacity-95 transition-opacity cursor-pointer whitespace-nowrap`}
              >
                {isChallengeMode ? 'العب جولة جديدة مستقلة' : 'جولة جديدة بأسئلة متجددة'}
              </button>
            )}
            {reviewAnswers.length > 0 && (
              <button
                type="button"
                onClick={() => setShowReview((v) => !v)}
                className="min-h-[48px] px-5 py-3 rounded-2xl border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 font-semibold text-sm sm:text-base hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer whitespace-nowrap"
              >
                {showReview ? 'إخفاء مراجعة الإجابات' : 'مراجعة الإجابات'}
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                onClearChallenge?.();
                onGoHome();
              }}
              className="min-h-[48px] px-5 py-3 rounded-2xl border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 font-semibold text-sm sm:text-base hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer whitespace-nowrap"
            >
              العودة للرئيسية
            </button>
          </div>
        </div>

        {/* Dedicated Final Results Ad Space */}
        <AdPlacementCard placementId="resultSpace" variant="card" />

        {/* Read-only Answer Review Panel */}
        {showReview && reviewAnswers.length > 0 && (
          <div className="rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-lg font-bold text-slate-900 dark:text-white">
                مراجعة الإجابات ({reviewAnswers.length} سؤالاً)
              </h3>
              <span className="text-xs text-slate-500 dark:text-slate-400">
                للقراءة فقط — تم اعتماد نتيجة الجولة
              </span>
            </div>
            <div className="divide-y divide-slate-200 dark:divide-slate-800">
              {reviewAnswers.map((ans, idx) => {
                const q = reviewQuestions.find((item) => item.id === ans.questionId) ?? reviewQuestions[idx];
                if (!q) return null;
                const userChoiceText =
                  ans.selectedIndex >= 0 && ans.selectedIndex < q.shuffledOptions.length
                    ? q.shuffledOptions[ans.selectedIndex]
                    : ans.skipped
                    ? 'تم تخطي السؤال'
                    : 'انتهى الوقت دون اختيار';

                return (
                  <div key={`${q.id}_${idx}`} className="py-4 first:pt-0 last:pb-0 space-y-1.5">
                    <div className="flex items-start justify-between gap-3">
                      <p className="font-semibold text-slate-900 dark:text-slate-100 text-sm sm:text-base">
                        {idx + 1}. {q.question}
                      </p>
                      <span
                        className={`text-xs font-bold whitespace-nowrap shrink-0 ${
                          ans.isCorrect
                            ? 'text-emerald-700 dark:text-emerald-400'
                            : ans.skipped
                            ? 'text-slate-500 dark:text-slate-400'
                            : 'text-rose-700 dark:text-rose-400'
                        }`}
                      >
                        {ans.isCorrect
                          ? `✓ صحيحة (+${ans.pointsEarned})`
                          : ans.skipped
                          ? 'تم التخطي'
                          : ans.timedOut
                          ? '✗ انتهى الوقت'
                          : '✗ إجابة خاطئة'}
                      </span>
                    </div>

                    <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400">
                      إجابتك:{' '}
                      <span
                        className={`font-semibold ${
                          ans.isCorrect
                            ? 'text-emerald-700 dark:text-emerald-400'
                            : 'text-rose-700 dark:text-rose-400'
                        }`}
                      >
                        {userChoiceText}
                      </span>
                    </p>

                    <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400">
                      الإجابة الصحيحة:{' '}
                      <span className="font-semibold text-emerald-700 dark:text-emerald-300">
                        {q.shuffledOptions[q.shuffledCorrectIndex]}
                      </span>
                    </p>

                    <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 leading-relaxed pt-0.5">
                      {q.explanation}
                    </p>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>
    );
  }

  // ================= 3. ACTIVE GAMEPLAY SCREEN =================
  if (!round) return null;
  const currentQuestion = round.questions[round.currentIndex];
  if (!currentQuestion) return null;

  const isSpeed = section === 'speed';
  const totalQuestionsInRound = round.questions.length;
  const roundProgressPercent = isSpeed
    ? Math.min(100, Math.round((round.answers.length / Math.max(1, totalQuestionsInRound)) * 100))
    : Math.round(((round.currentIndex + (round.isCurrentResolved ? 1 : 0)) / totalQuestionsInRound) * 100);

  const lastAnswer = round.isCurrentResolved
    ? round.answers[round.answers.length - 1] ?? null
    : null;

  // Timer color transitions: Green (>8s) -> Yellow/Amber (4-8s) -> Red (<=4s)
  const timerPercent = isSpeed
    ? Math.min(100, Math.max(0, Math.round((speedSecLeft / SPEED_INITIAL_SECONDS) * 100)))
    : Math.min(100, Math.max(0, (normalSecLeft / Math.max(1, normalMaxSec)) * 100));

  const timerBarColor = isSpeed
    ? speedSecLeft <= 10
      ? 'bg-rose-500'
      : speedSecLeft <= 25
      ? 'bg-amber-500'
      : 'bg-emerald-500'
    : normalSecLeft <= 4
    ? 'bg-rose-500'
    : normalSecLeft <= 8
    ? 'bg-amber-500'
    : 'bg-emerald-500';

  const currentMultiplier = getComboMultiplier(round.combo);

  return (
    <div className="max-w-3xl mx-auto space-y-4 animate-pop-in">
      {/* Rich Progress & Scoring HUD */}
      <div className="rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 sm:p-5 shadow-sm space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2 text-xs sm:text-sm text-slate-600 dark:text-slate-300">
            <span className="font-bold text-slate-900 dark:text-white">{sectionMeta.title}</span>
            <span aria-hidden="true">·</span>
            {!isSpeed ? (
              <span className="tabular-nums font-semibold">
                السؤال {round.currentIndex + 1} من {totalQuestionsInRound} ({roundProgressPercent}%)
              </span>
            ) : (
              <span className="tabular-nums font-semibold">
                أجبت عن {round.answers.length} سؤالاً
              </span>
            )}
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                markUserAudioInteraction();
                onToggleSound();
              }}
              aria-label={userData.settings.soundEnabled ? 'كتم الصوت' : 'تفعيل الصوت'}
              className="min-h-[36px] px-3 py-1 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer whitespace-nowrap"
            >
              {userData.settings.soundEnabled ? 'الصوت: مفعّل' : 'الصوت: مكتوم'}
            </button>
            <button
              type="button"
              onClick={handleExitRoundToHome}
              className="min-h-[36px] px-3 py-1 rounded-xl text-xs font-semibold text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white cursor-pointer whitespace-nowrap"
            >
              حفظ وخروج
            </button>
          </div>
        </div>

        {/* Progress Bar */}
        {!isSpeed && (
          <div className="h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
            <div
              className={`h-full rounded-full bg-gradient-to-l ${sectionMeta.gradient} transition-all duration-300`}
              style={{ width: `${Math.max(4, roundProgressPercent)}%` }}
            />
          </div>
        )}

        {/* Live Stats Strip: Correct, Wrong, Points, Combo */}
        <div className="grid grid-cols-4 gap-2 pt-1 text-center">
          <div className="rounded-xl bg-emerald-50/80 dark:bg-emerald-950/30 py-1.5 px-2">
            <div className="text-[11px] text-emerald-700 dark:text-emerald-300">صحيحة</div>
            <div className="text-sm sm:text-base font-bold tabular-nums text-emerald-700 dark:text-emerald-300">
              {round.correctCount}
            </div>
          </div>
          <div className="rounded-xl bg-rose-50/80 dark:bg-rose-950/30 py-1.5 px-2">
            <div className="text-[11px] text-rose-700 dark:text-rose-300">خاطئة</div>
            <div className="text-sm sm:text-base font-bold tabular-nums text-rose-700 dark:text-rose-300">
              {round.wrongCount}
            </div>
          </div>
          <div className="rounded-xl bg-indigo-50/80 dark:bg-indigo-950/30 py-1.5 px-2">
            <div className="text-[11px] text-indigo-700 dark:text-indigo-300">النقاط</div>
            <div className="text-sm sm:text-base font-bold tabular-nums text-indigo-700 dark:text-indigo-300">
              {round.scorePoints}
            </div>
          </div>
          <div className="rounded-xl bg-amber-50/80 dark:bg-amber-950/30 py-1.5 px-2">
            <div className="text-[11px] text-amber-700 dark:text-amber-300">Combo</div>
            <div className="text-sm sm:text-base font-bold tabular-nums text-amber-700 dark:text-amber-300">
              {round.combo} {round.combo >= 2 ? `(×${currentMultiplier})` : ''}
            </div>
          </div>
        </div>
      </div>

      {/* Main Question Card */}
      <div
        className={`rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 sm:p-8 shadow-sm transition-transform duration-200 ${
          celebratePulse ? 'scale-[1.01]' : 'scale-100'
        }`}
      >
        {/* Countdown Timer Bar (15s Normal / 60s Speed) */}
        <div className="mb-5">
          <div className="flex items-center justify-between text-xs sm:text-sm font-bold mb-1.5">
            <span className="text-slate-600 dark:text-slate-300">
              {isSpeed ? 'الوقت المتبقي للتحدي' : 'مؤقت السؤال'}
            </span>
            <div className="flex items-center gap-2">
              {speedBonusFlash && (
                <span className="text-xs font-bold text-emerald-600 dark:text-emerald-400 animate-pop-in">
                  +2 ث!
                </span>
              )}
              <span
                className={`tabular-nums ${
                  (isSpeed ? speedSecLeft <= 10 : normalSecLeft <= 4)
                    ? 'text-rose-600 dark:text-rose-400'
                    : (isSpeed ? speedSecLeft <= 25 : normalSecLeft <= 8)
                    ? 'text-amber-600 dark:text-amber-400'
                    : 'text-emerald-600 dark:text-emerald-400'
                }`}
              >
                {isSpeed ? `${speedSecLeft} ثانية` : `${Math.ceil(normalSecLeft)} ث`}
              </span>
            </div>
          </div>
          <div className="h-2.5 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
            <div
              className={`h-full rounded-full transition-all duration-150 ${timerBarColor}`}
              style={{ width: `${timerPercent}%` }}
            />
          </div>
        </div>

        {/* 3 Independent Lifelines (Normal Modes) */}
        {!isSpeed && (
          <div className="grid grid-cols-3 gap-2 mb-5">
            <button
              type="button"
              disabled={round.lifelines.fiftyFiftyUsed || round.isCurrentResolved}
              onClick={handleUseFiftyFifty}
              className={`min-h-[42px] px-2 py-2 rounded-xl border text-xs font-bold transition-colors whitespace-nowrap ${
                round.lifelines.fiftyFiftyUsed || round.isCurrentResolved
                  ? 'border-slate-200 dark:border-slate-800 bg-slate-100 dark:bg-slate-800/40 text-slate-400 dark:text-slate-600 cursor-not-allowed'
                  : 'border-indigo-200 dark:border-indigo-800 bg-indigo-50/70 dark:bg-indigo-950/30 text-indigo-700 dark:text-indigo-300 hover:bg-indigo-100 dark:hover:bg-indigo-900/40 cursor-pointer'
              }`}
            >
              حذف إجابتين
            </button>
            <button
              type="button"
              disabled={round.lifelines.skipUsed || round.isCurrentResolved}
              onClick={handleUseSkip}
              className={`min-h-[42px] px-2 py-2 rounded-xl border text-xs font-bold transition-colors whitespace-nowrap ${
                round.lifelines.skipUsed || round.isCurrentResolved
                  ? 'border-slate-200 dark:border-slate-800 bg-slate-100 dark:bg-slate-800/40 text-slate-400 dark:text-slate-600 cursor-not-allowed'
                  : 'border-amber-200 dark:border-amber-800 bg-amber-50/70 dark:bg-amber-950/30 text-amber-800 dark:text-amber-300 hover:bg-amber-100 dark:hover:bg-amber-900/40 cursor-pointer'
              }`}
            >
              تخطي السؤال
            </button>
            <button
              type="button"
              disabled={round.lifelines.addTimeUsed || round.isCurrentResolved}
              onClick={handleUseAddTenSeconds}
              className={`min-h-[42px] px-2 py-2 rounded-xl border text-xs font-bold transition-colors whitespace-nowrap ${
                round.lifelines.addTimeUsed || round.isCurrentResolved
                  ? 'border-slate-200 dark:border-slate-800 bg-slate-100 dark:bg-slate-800/40 text-slate-400 dark:text-slate-600 cursor-not-allowed'
                  : 'border-emerald-200 dark:border-emerald-800 bg-emerald-50/70 dark:bg-emerald-950/30 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-100 dark:hover:bg-emerald-900/40 cursor-pointer'
              }`}
            >
              +10 ثوانٍ
            </button>
          </div>
        )}

        {/* Question Sub-topic */}
        <div className="text-xs font-medium text-slate-500 dark:text-slate-400 mb-2">
          {currentQuestion.subCategory}
        </div>

        {/* Dialect Word & Context Box */}
        {section === 'dialects' && currentQuestion.word && (
          <div className="mb-5 p-4 rounded-2xl bg-emerald-50/70 dark:bg-emerald-950/30 border border-emerald-200/80 dark:border-emerald-900/60">
            <div className="flex flex-wrap items-baseline gap-2 mb-1.5">
              <span className="text-xs font-semibold text-emerald-800 dark:text-emerald-300">
                الكلمة العامية:
              </span>
              <span className="text-xl font-bold text-slate-900 dark:text-white">
                «{currentQuestion.word}»
              </span>
            </div>
            {currentQuestion.context && (
              <p className="text-sm text-slate-700 dark:text-slate-300 leading-relaxed">
                {currentQuestion.context}
              </p>
            )}
          </div>
        )}

        {/* Question Text */}
        <h2 className="text-xl sm:text-2xl font-bold text-slate-900 dark:text-white leading-snug mb-6">
          {currentQuestion.question}
        </h2>

        {/* 4 Choice Buttons */}
        <div className="grid grid-cols-1 gap-3">
          {currentQuestion.shuffledOptions.map((optionText, idx) => {
            const isEliminated = round.eliminatedIndices.includes(idx);
            const isAnswered = round.isCurrentResolved;
            const isSelected = lastAnswer?.selectedIndex === idx;
            const isCorrectOpt = idx === currentQuestion.shuffledCorrectIndex;

            let btnClasses =
              'bg-slate-50 hover:bg-slate-100 border-slate-200 text-slate-900 dark:bg-slate-800/70 dark:hover:bg-slate-800 dark:border-slate-700 dark:text-slate-100';
            let statusLabel = '';

            if (isEliminated && !isAnswered) {
              btnClasses =
                'opacity-30 bg-slate-100 border-slate-200 text-slate-400 dark:bg-slate-900 dark:border-slate-800 dark:text-slate-600 line-through';
            } else if (isAnswered) {
              if (isCorrectOpt) {
                btnClasses =
                  'bg-emerald-50 border-emerald-500 text-emerald-950 dark:bg-emerald-950/50 dark:border-emerald-500 dark:text-emerald-100';
                statusLabel = '✓ الإجابة الصحيحة';
              } else if (isSelected) {
                btnClasses =
                  'bg-rose-50 border-rose-500 text-rose-950 dark:bg-rose-950/50 dark:border-rose-500 dark:text-rose-100';
                statusLabel = '✗ اختيارك';
              } else {
                btnClasses =
                  'bg-slate-50/50 border-slate-200/70 text-slate-400 dark:bg-slate-900/40 dark:border-slate-800 dark:text-slate-500';
              }
            }

            const letters = ['أ', 'ب', 'ج', 'د'];

            return (
              <button
                key={`${currentQuestion.id}_opt_${idx}`}
                type="button"
                disabled={isAnswered || isEliminated}
                onClick={() => handleSelectOption(idx)}
                className={`w-full min-h-[56px] px-4 py-3.5 rounded-2xl border-2 text-right flex items-center justify-between gap-3 transition-all duration-150 ${
                  !isAnswered && !isEliminated
                    ? 'cursor-pointer active:scale-[0.99]'
                    : 'cursor-default'
                } ${btnClasses}`}
              >
                <span className="flex items-center gap-3 text-base font-semibold leading-snug">
                  <span className="w-8 h-8 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 flex items-center justify-center text-sm font-bold shrink-0 text-slate-700 dark:text-slate-200">
                    {isAnswered && isCorrectOpt ? '✓' : letters[idx]}
                  </span>
                  <span>{optionText}</span>
                </span>
                {statusLabel && (
                  <span className="text-xs font-bold shrink-0 whitespace-nowrap">
                    {statusLabel}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        {/* Immediate Feedback, Scoring Breakdown & Explanation */}
        {round.isCurrentResolved && lastAnswer && (
          <div className="mt-6 pt-5 border-t border-slate-200 dark:border-slate-800 animate-pop-in">
            <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200/80 dark:border-slate-700/70 mb-4">
              <div className="flex flex-wrap items-center justify-between gap-2 mb-1.5">
                <span
                  className={`text-sm font-bold ${
                    lastAnswer.isCorrect
                      ? 'text-emerald-700 dark:text-emerald-400'
                      : 'text-rose-700 dark:text-rose-400'
                  }`}
                >
                  {lastAnswer.isCorrect
                    ? `✓ إجابة صحيحة! (+${lastAnswer.pointsEarned} نقطة)`
                    : lastAnswer.timedOut
                    ? 'انتهى الوقت! تُحسب إجابة غير صحيحة (0 نقاط)'
                    : '✗ إجابة غير صحيحة (0 نقاط)'}
                </span>

                {lastAnswer.isCorrect && (
                  <span className="text-xs font-semibold tabular-nums text-indigo-700 dark:text-indigo-300">
                    {lastAnswer.basePoints} أساسية + {lastAnswer.speedBonus} سرعة
                    {lastAnswer.multiplier > 1 ? ` × ${lastAnswer.multiplier} Combo` : ''}
                  </span>
                )}
              </div>

              <p className="text-sm text-slate-700 dark:text-slate-300 leading-relaxed">
                {currentQuestion.explanation}
              </p>
              {currentQuestion.country && (
                <p className="text-xs font-semibold text-slate-500 dark:text-slate-400 mt-1.5">
                  الدولة المرتبطة: {currentQuestion.country}
                </p>
              )}
            </div>

            {!isSpeed && (
              <button
                type="button"
                onClick={() => advanceToNextQuestion(round)}
                className={`w-full min-h-[52px] px-6 py-3 rounded-2xl bg-gradient-to-l ${sectionMeta.gradient} text-white font-bold text-base shadow-sm hover:opacity-95 transition-opacity cursor-pointer`}
              >
                {round.currentIndex + 1 < totalQuestionsInRound
                  ? 'السؤال التالي'
                  : 'عرض النتيجة النهائية'}
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
