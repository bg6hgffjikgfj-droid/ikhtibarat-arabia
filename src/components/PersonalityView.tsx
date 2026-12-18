import React, { useRef, useState } from 'react';
import { ACHIEVEMENTS, DAILY_MISSIONS } from '../data/achievements';
import { PERSONALITY_QUIZZES } from '../data/personality';
import { calculateLevelInfo } from '../data/sections';
import { PersonalityQuiz, PersonalityResult, UserProgressData } from '../types/quiz';
import { shuffleArray } from '../utils/deterministic';
import { markUserAudioInteraction, playFeedbackSound, triggerHapticFeedback } from '../utils/sound';
import { CompletionRewardSummary } from '../utils/storage';
import { AdPlacementCard } from './AdPlacementCard';
import { ResultActionsPanel } from './ResultActionsPanel';
import { PersonalityEmblemSvg, SectionIconSvg } from './SvgIcons';

interface PersonalityViewProps {
  initialQuizId?: string;
  userData: UserProgressData;
  onTriggerConfetti?: () => void;
  onComplete: (input: {
    quizId: string;
    quizTitle: string;
    resultId: string;
    resultTitle: string;
    durationSeconds: number;
  }) => CompletionRewardSummary;
  onGoHome: () => void;
}

export const PersonalityView: React.FC<PersonalityViewProps> = ({
  initialQuizId,
  userData,
  onTriggerConfetti,
  onComplete,
  onGoHome,
}) => {
  const [introQuiz, setIntroQuiz] = useState<PersonalityQuiz | null>(() =>
    initialQuizId ? PERSONALITY_QUIZZES.find((q) => q.id === initialQuizId) ?? null : null
  );
  const [activeQuiz, setActiveQuiz] = useState<PersonalityQuiz | null>(null);
  const [questionIndex, setQuestionIndex] = useState(0);
  const [scores, setScores] = useState<Record<string, number>>({});
  const [finalResult, setFinalResult] = useState<PersonalityResult | null>(null);
  const [rewards, setRewards] = useState<CompletionRewardSummary | null>(null);
  const startTimeRef = useRef<number>(Date.now());

  const [shuffledChoicesMap, setShuffledChoicesMap] = useState<Record<string, number[]>>({});

  const openQuizIntro = (quiz: PersonalityQuiz) => {
    markUserAudioInteraction();
    setIntroQuiz(quiz);
    setActiveQuiz(null);
    setFinalResult(null);
    setRewards(null);
  };

  const startQuiz = (quiz: PersonalityQuiz) => {
    markUserAudioInteraction();
    playFeedbackSound('click', userData.settings.soundEnabled, true, userData.settings.vibrationEnabled);
    const map: Record<string, number[]> = {};
    for (const q of quiz.questions) {
      map[q.id] = shuffleArray([0, 1, 2, 3]);
    }
    setShuffledChoicesMap(map);
    setIntroQuiz(null);
    setActiveQuiz(quiz);
    setQuestionIndex(0);
    setScores({});
    setFinalResult(null);
    setRewards(null);
    startTimeRef.current = Date.now();
  };

  const handleSelectChoice = (weights: Record<string, number>) => {
    if (!activeQuiz) return;

    markUserAudioInteraction();
    playFeedbackSound('click', userData.settings.soundEnabled, true, userData.settings.vibrationEnabled);
    triggerHapticFeedback(15, userData.settings.vibrationEnabled);

    const nextScores: Record<string, number> = { ...scores };
    for (const [resId, pts] of Object.entries(weights)) {
      nextScores[resId] = (nextScores[resId] ?? 0) + pts;
    }
    setScores(nextScores);

    if (questionIndex + 1 < activeQuiz.questions.length) {
      setQuestionIndex((i) => i + 1);
      return;
    }

    // Calculate highest-scoring personality result
    let topResult = activeQuiz.results[0];
    let topScore = -1;
    for (const res of activeQuiz.results) {
      const val = nextScores[res.id] ?? 0;
      if (val > topScore) {
        topScore = val;
        topResult = res;
      }
    }

    const durationSeconds = Math.max(1, Math.round((Date.now() - startTimeRef.current) / 1000));
    const summary = onComplete({
      quizId: activeQuiz.id,
      quizTitle: activeQuiz.title,
      resultId: topResult.id,
      resultTitle: topResult.title,
      durationSeconds,
    });

    if (summary.levelUp) {
      playFeedbackSound('levelUp', userData.settings.soundEnabled, true, userData.settings.vibrationEnabled);
    } else {
      playFeedbackSound('finish', userData.settings.soundEnabled, true, userData.settings.vibrationEnabled);
    }

    if (summary.levelUp || summary.newlyUnlockedBadgeIds.length > 0) {
      onTriggerConfetti?.();
    }

    setRewards(summary);
    setFinalResult(topResult);
  };

  // ================= 1. RESULT SCREEN =================
  if (activeQuiz && finalResult) {
    const levelInfo = calculateLevelInfo(userData.xp);
    const unlockedBadgeNames = (rewards?.newlyUnlockedBadgeIds ?? [])
      .map((id) => ACHIEVEMENTS.find((b) => b.id === id)?.title)
      .filter(Boolean);
    const completedMissionNames = (rewards?.newlyCompletedMissionIds ?? [])
      .map((id) => DAILY_MISSIONS.find((m) => m.id === id)?.title)
      .filter(Boolean);
    const shareText = `نتيجتي في اختبار «${activeQuiz.title}» على تطبيق اختبارات عربية هي:\n${finalResult.title} — ${finalResult.subtitle}\nجرّب الاختبار واكتشف شخصيتك!`;

    const totalCompletedQuizzes = Object.values(userData.sectionStats).reduce(
      (sum, s) => sum + s.quizzesPlayed,
      0
    );

    return (
      <div className="max-w-3xl mx-auto animate-pop-in space-y-6">
        <div className="rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 overflow-hidden shadow-sm">
          <div className={`bg-gradient-to-l ${activeQuiz.gradientClass} p-6 sm:p-8 text-white`}>
            <p className="text-xs sm:text-sm font-medium text-white/85">
              نتيجة اختبار: {activeQuiz.title}
            </p>
            <h1 className="text-2xl sm:text-3xl font-bold mt-1">{finalResult.title}</h1>
            <p className="text-white/90 text-sm sm:text-base mt-1">{finalResult.subtitle}</p>
          </div>

          <div className="p-6 sm:p-8">
            <div className="flex flex-col sm:flex-row items-start gap-6 mb-6">
              <div className="shrink-0">
                <PersonalityEmblemSvg
                  type={finalResult.emblemType}
                  color={finalResult.accentColor}
                  className="w-20 h-20"
                />
              </div>
              <div className="space-y-4">
                <p className="text-base sm:text-lg leading-relaxed text-slate-800 dark:text-slate-200">
                  {finalResult.description}
                </p>
                <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm font-semibold text-slate-700 dark:text-slate-300">
                  <span className="text-slate-500 dark:text-slate-400 font-normal">أبرز سماتك:</span>
                  {finalResult.traits.map((trait, idx) => (
                    <React.Fragment key={trait}>
                      {idx > 0 && <span aria-hidden="true" className="text-slate-400">·</span>}
                      <span>{trait}</span>
                    </React.Fragment>
                  ))}
                </div>
              </div>
            </div>

            <div className="mb-5 p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700/70 flex flex-wrap items-center justify-between gap-2 text-sm">
              <span className="text-slate-600 dark:text-slate-300">
                مكافأة إتمام اختبار الشخصية (لقبك: {levelInfo.title}):
              </span>
              <span className="font-bold tabular-nums text-emerald-600 dark:text-emerald-400">
                +30 XP
              </span>
            </div>

            {rewards?.levelUp && (
              <div className="mb-4 p-4 rounded-2xl bg-amber-50 dark:bg-amber-950/35 border border-amber-300 dark:border-amber-800 text-amber-900 dark:text-amber-200 text-sm font-bold">
                تهانينا! تمت ترقيتك إلى المستوى {rewards.levelUp.toLevel} ({rewards.levelUp.toTitle}).
              </div>
            )}

            {(unlockedBadgeNames.length > 0 || completedMissionNames.length > 0) && (
              <div className="mb-5 p-4 rounded-2xl bg-indigo-50 dark:bg-indigo-950/30 border border-indigo-200 dark:border-indigo-900/60 text-sm text-indigo-900 dark:text-indigo-200 space-y-1">
                {unlockedBadgeNames.length > 0 && (
                  <div className="font-semibold">
                    شارة جديدة مكتسبة: {unlockedBadgeNames.join(' · ')}
                  </div>
                )}
                {completedMissionNames.length > 0 && (
                  <div className="font-semibold">
                    تحدٍ يومي مكتمل: {completedMissionNames.join(' · ')}
                  </div>
                )}
              </div>
            )}

            <ResultActionsPanel
              shareCardOptions={{
                quizTitle: activeQuiz.title,
                resultHeadline: finalResult.title,
                scoreDetail: finalResult.subtitle,
                userTitle: levelInfo.title,
                totalPoints: userData.totalPoints,
                gradientColors: ['#6d28d9', '#4f46e5'],
              }}
              shareTextFallback={shareText}
              challengePayload={null}
              completedQuizzesCount={totalCompletedQuizzes}
            />

            <div className="flex flex-col sm:flex-row flex-wrap items-stretch sm:items-center gap-3 pt-5 mt-5 border-t border-slate-200 dark:border-slate-800">
              <button
                type="button"
                onClick={() => startQuiz(activeQuiz)}
                className="min-h-[48px] px-6 py-3 rounded-2xl bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 font-semibold text-sm sm:text-base hover:opacity-90 transition-opacity cursor-pointer whitespace-nowrap"
              >
                إعادة الاختبار
              </button>
              <button
                type="button"
                onClick={() => {
                  setActiveQuiz(null);
                  setIntroQuiz(null);
                  setFinalResult(null);
                }}
                className="min-h-[48px] px-6 py-3 rounded-2xl border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 font-semibold text-sm sm:text-base hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer whitespace-nowrap"
              >
                اختبار شخصية آخر
              </button>
              <button
                type="button"
                onClick={onGoHome}
                className="min-h-[48px] px-6 py-3 rounded-2xl border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 font-semibold text-sm sm:text-base hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer whitespace-nowrap"
              >
                العودة للرئيسية
              </button>
            </div>
          </div>
        </div>

        <AdPlacementCard placementId="resultSpace" variant="card" />
      </div>
    );
  }

  // ================= 2. QUIZ INTRO SCREEN =================
  if (introQuiz && !activeQuiz) {
    const prevResult = userData.personalityLastResults[introQuiz.id];
    return (
      <div className="max-w-2xl mx-auto animate-pop-in">
        <div className="rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 overflow-hidden shadow-sm">
          <div className={`bg-gradient-to-l ${introQuiz.gradientClass} p-6 sm:p-8 text-white`}>
            <p className="text-xs sm:text-sm font-medium text-white/85">اختبارات الشخصية</p>
            <h1 className="text-2xl sm:text-3xl font-bold mt-1">{introQuiz.title}</h1>
            <p className="text-sm sm:text-base text-white/90 mt-2 leading-relaxed">
              {introQuiz.shortDesc}
            </p>
          </div>

          <div className="p-6 sm:p-8 space-y-6">
            <div className="grid grid-cols-3 gap-3 text-center">
              <div className="rounded-2xl bg-slate-50 dark:bg-slate-800/70 p-3.5 border border-slate-200/70 dark:border-slate-700/60">
                <div className="text-xs text-slate-500 dark:text-slate-400">عدد الأسئلة</div>
                <div className="text-lg font-bold tabular-nums text-slate-900 dark:text-white mt-0.5">
                  {introQuiz.questions.length} أسئلة
                </div>
              </div>
              <div className="rounded-2xl bg-slate-50 dark:bg-slate-800/70 p-3.5 border border-slate-200/70 dark:border-slate-700/60">
                <div className="text-xs text-slate-500 dark:text-slate-400">المؤقت</div>
                <div className="text-lg font-bold text-slate-900 dark:text-white mt-0.5">
                  مفتوح
                </div>
              </div>
              <div className="rounded-2xl bg-slate-50 dark:bg-slate-800/70 p-3.5 border border-slate-200/70 dark:border-slate-700/60">
                <div className="text-xs text-slate-500 dark:text-slate-400">النتائج</div>
                <div className="text-lg font-bold tabular-nums text-slate-900 dark:text-white mt-0.5">
                  {introQuiz.results.length} أنماط
                </div>
              </div>
            </div>

            <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
              اختر الإجابة الأقرب لشخصيتك وتصرفاتك اليومية؛ لا توجد إجابات صحيحة أو خاطئة، ولا تدخل اختبارات الشخصية ضمن حساب الصواب والخطأ، وتمنحك +30 XP عند الإكمال.
            </p>

            {prevResult && (
              <div className="p-3.5 rounded-2xl bg-violet-50 dark:bg-violet-950/30 border border-violet-200 dark:border-violet-900/60 text-sm text-violet-900 dark:text-violet-200">
                نتيجتك السابقة في هذا الاختبار: <span className="font-bold">{prevResult.title}</span>
              </div>
            )}

            <div className="flex flex-col sm:flex-row gap-3 pt-2">
              <button
                type="button"
                onClick={() => startQuiz(introQuiz)}
                className={`flex-1 min-h-[52px] px-6 py-3 rounded-2xl bg-gradient-to-l ${introQuiz.gradientClass} text-white font-bold text-base shadow-sm hover:opacity-95 transition-opacity cursor-pointer`}
              >
                ابدأ الاختبار
              </button>
              <button
                type="button"
                onClick={() => setIntroQuiz(null)}
                className="min-h-[52px] px-6 py-3 rounded-2xl border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 font-semibold text-sm hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer whitespace-nowrap"
              >
                قائمة الاختبارات
              </button>
              <button
                type="button"
                onClick={onGoHome}
                className="min-h-[52px] px-6 py-3 rounded-2xl border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 font-semibold text-sm hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer whitespace-nowrap"
              >
                العودة للرئيسية
              </button>
            </div>

            <AdPlacementCard placementId="sectionIntro" variant="compact" className="pt-2" />
          </div>
        </div>
      </div>
    );
  }

  // ================= 3. ACTIVE PERSONALITY QUESTION =================
  if (activeQuiz) {
    const q = activeQuiz.questions[questionIndex];
    const order = shuffledChoicesMap[q.id] ?? [0, 1, 2, 3];
    const progressPercent = Math.round(((questionIndex + 1) / activeQuiz.questions.length) * 100);

    return (
      <div className="max-w-3xl mx-auto animate-pop-in">
        <div className="rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 sm:p-8 shadow-sm">
          <div className="flex items-center justify-between gap-4 mb-4">
            <div className="flex items-center gap-2 text-xs sm:text-sm text-slate-600 dark:text-slate-400">
              <span className="font-semibold text-slate-900 dark:text-white">{activeQuiz.title}</span>
              <span aria-hidden="true">·</span>
              <span className="tabular-nums">
                السؤال {questionIndex + 1} من {activeQuiz.questions.length}
              </span>
            </div>
            <button
              type="button"
              onClick={() => setActiveQuiz(null)}
              className="text-xs font-semibold text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white cursor-pointer whitespace-nowrap"
            >
              إنهاء والعودة للقائمة
            </button>
          </div>

          <div className="h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden mb-6">
            <div
              className={`h-full rounded-full bg-gradient-to-l ${activeQuiz.gradientClass} transition-all duration-300`}
              style={{ width: `${progressPercent}%` }}
            />
          </div>

          <h2 className="text-xl sm:text-2xl font-bold text-slate-900 dark:text-white leading-snug mb-6">
            {q.question}
          </h2>

          <div className="grid grid-cols-1 gap-3">
            {order.map((choiceIdx, displayIdx) => {
              const choice = q.choices[choiceIdx];
              const letters = ['أ', 'ب', 'ج', 'د'];
              return (
                <button
                  key={`${q.id}_c_${choiceIdx}`}
                  type="button"
                  onClick={() => handleSelectChoice(choice.weights)}
                  className="w-full min-h-[58px] px-4 py-3.5 rounded-2xl border-2 border-slate-200 dark:border-slate-700 bg-slate-50 hover:bg-violet-50 hover:border-violet-400 dark:bg-slate-800/70 dark:hover:bg-violet-950/30 dark:hover:border-violet-500 text-right flex items-center gap-3 text-slate-900 dark:text-slate-100 transition-all duration-150 cursor-pointer active:scale-[0.99]"
                >
                  <span className="w-8 h-8 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 flex items-center justify-center text-sm font-bold shrink-0 text-slate-700 dark:text-slate-200">
                    {letters[displayIdx]}
                  </span>
                  <span className="text-base font-semibold leading-snug">{choice.text}</span>
                </button>
              );
            })}
          </div>

          <p className="mt-5 text-xs text-slate-500 dark:text-slate-400 text-center">
            اختر الإجابة الأقرب إلى طبيعتك — لا توجد إجابة صحيحة أو خاطئة في اختبارات الشخصية.
          </p>
        </div>
      </div>
    );
  }

  // ================= 4. PERSONALITY HUB (ALL 8 QUIZZES) =================
  return (
    <div className="space-y-6 animate-pop-in">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <div className="flex items-center gap-3 mb-2">
            <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-violet-600 to-indigo-600 text-white flex items-center justify-center">
              <SectionIconSvg sectionId="personality" className="w-6 h-6" />
            </div>
            <h1 className="text-2xl sm:text-3xl font-bold text-slate-900 dark:text-white">
              اختبارات الشخصية
            </h1>
          </div>
          <p className="text-slate-600 dark:text-slate-300 text-sm sm:text-base max-w-2xl">
            ثمانية اختبارات ممتعة من 10 أسئلة لكل اختبار، تحلل اختياراتك لتكشف عن نمط تفكيرك وميولك دون أي تقييم صواب أو خطأ.
          </p>
        </div>
        <button
          type="button"
          onClick={onGoHome}
          className="self-start sm:self-auto min-h-[44px] px-5 py-2 rounded-xl border border-slate-300 dark:border-slate-700 text-sm font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer whitespace-nowrap"
        >
          العودة للرئيسية
        </button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        {PERSONALITY_QUIZZES.map((quiz, index) => {
          const prevResult = userData.personalityLastResults[quiz.id];
          return (
            <div
              key={quiz.id}
              className="rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 flex flex-col justify-between shadow-sm hover:shadow-md transition-shadow"
            >
              <div>
                <div className="flex items-center justify-between gap-2 mb-4">
                  <div
                    className={`w-11 h-11 rounded-2xl bg-gradient-to-br ${quiz.gradientClass} text-white flex items-center justify-center font-bold text-base tabular-nums`}
                  >
                    {index + 1}
                  </div>
                  <span className="text-xs text-slate-500 dark:text-slate-400">
                    10 أسئلة · 4 نتائج
                  </span>
                </div>
                <h2 className="text-lg font-bold text-slate-900 dark:text-white mb-2">
                  {quiz.title}
                </h2>
                <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed mb-4">
                  {quiz.shortDesc}
                </p>
                {prevResult && (
                  <p className="text-xs font-medium text-violet-700 dark:text-violet-300 mb-4">
                    نتيجتك السابقة: {prevResult.title}
                  </p>
                )}
              </div>

              <button
                type="button"
                onClick={() => openQuizIntro(quiz)}
                className={`w-full min-h-[46px] px-4 py-2.5 rounded-2xl bg-gradient-to-l ${quiz.gradientClass} text-white font-bold text-sm hover:opacity-95 transition-opacity cursor-pointer whitespace-nowrap`}
              >
                {prevResult ? 'أعد الاختبار' : 'ابدأ الاختبار'}
              </button>
            </div>
          );
        })}
      </div>

      <AdPlacementCard placementId="sectionIntro" variant="compact" />
    </div>
  );
};
