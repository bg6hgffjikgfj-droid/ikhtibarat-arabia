import React, { useEffect, useState } from 'react';
import { ACHIEVEMENTS, DAILY_MISSIONS } from '../data/achievements';
import { ALL_OBJECTIVE_QUESTIONS } from '../data/questions';
import { PERSONALITY_QUIZZES } from '../data/personality';
import { calculateLevelInfo, QUIZ_SECTIONS } from '../data/sections';
import { AppView, SectionId, ThemeMode, UserProgressData } from '../types/quiz';
import { formatCountdown, getMsUntilNextUtcMidnight, getUtcDateString } from '../utils/deterministic';
import { isStreakAtRisk } from '../utils/storage';
import { AdPlacementCard } from './AdPlacementCard';
import { PWAInstallButton } from './PWAControls';
import { AppBrandLogo, SectionIconSvg, UserAvatarSvg } from './SvgIcons';

interface HomeViewProps {
  userData: UserProgressData;
  onNavigate: (view: AppView) => void;
  onToggleTheme: (nextTheme: ThemeMode) => void;
}

export const HomeView: React.FC<HomeViewProps> = ({
  userData,
  onNavigate,
  onToggleTheme,
}) => {
  const levelInfo = calculateLevelInfo(userData.xp);
  const todayUtc = getUtcDateString();
  const isDailyDone = userData.dailyQuiz?.utcDate === todayUtc;
  const streakAtRisk = isStreakAtRisk(userData);
  const [countdownMs, setCountdownMs] = useState(() => getMsUntilNextUtcMidnight());

  useEffect(() => {
    if (!isDailyDone && !streakAtRisk) return;
    const timer = window.setInterval(() => {
      setCountdownMs(getMsUntilNextUtcMidnight());
    }, 1000);
    return () => window.clearInterval(timer);
  }, [isDailyDone, streakAtRisk]);

  const totalQuizzes = Object.values(userData.sectionStats).reduce(
    (sum, s) => sum + s.quizzesPlayed,
    0
  );
  const objectiveAnswered =
    userData.sectionStats.daily.questionsAnswered +
    userData.sectionStats.dialects.questionsAnswered +
    userData.sectionStats.general.questionsAnswered +
    userData.sectionStats.football.questionsAnswered +
    userData.sectionStats.speed.questionsAnswered;
  const totalObjectiveCorrect =
    userData.sectionStats.daily.correctAnswers +
    userData.sectionStats.dialects.correctAnswers +
    userData.sectionStats.general.correctAnswers +
    userData.sectionStats.football.correctAnswers +
    userData.sectionStats.speed.correctAnswers;

  const overallAccuracy =
    objectiveAnswered > 0 ? Math.round((totalObjectiveCorrect / objectiveAnswered) * 100) : 0;

  const unlockedBadgeCount = Object.keys(userData.unlockedBadges).length;
  const completedMissionsCount = DAILY_MISSIONS.filter((m) =>
    m.isComplete(userData.dailyChallenges)
  ).length;

  const handleOpenSection = (sectionId: SectionId) => {
    if (sectionId === 'personality') {
      onNavigate({ name: 'personality' });
    } else {
      onNavigate({ name: 'quiz', section: sectionId });
    }
  };

  return (
    <div className="space-y-8 animate-pop-in">
      {/* Streak-at-Risk Visual Warning Banner */}
      {streakAtRisk && (
        <section
          role="status"
          className="rounded-3xl bg-amber-50 dark:bg-amber-950/35 border border-amber-300 dark:border-amber-800/80 p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
        >
          <div className="flex items-start sm:items-center gap-3.5">
            <div className="w-11 h-11 rounded-2xl bg-amber-500 text-white flex items-center justify-center shrink-0">
              <svg viewBox="0 0 24 24" fill="none" className="w-6 h-6" aria-hidden="true">
                <path
                  d="M12 3C12 3 17 7.5 17 12.5C17 15.54 14.76 18 12 18C9.24 18 7 15.54 7 12.5C7 10.2 8.2 8.1 9.5 6.8C9.7 8.4 10.8 9.2 11.4 9.5C11.1 7.2 12 3 12 3Z"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinejoin="round"
                />
              </svg>
            </div>
            <div>
              <h2 className="text-sm sm:text-base font-bold text-amber-950 dark:text-amber-100">
                سلسلة أيامك المتتالية ({userData.streak.current} {userData.streak.current === 1 ? 'يوم' : 'أيام'}) مهددة بالانقطاع!
              </h2>
              <p className="text-xs sm:text-sm text-amber-900/90 dark:text-amber-200/90 mt-0.5">
                أكمل أي اختبار اليوم قبل انتهاء يوم UTC للحفاظ على سلسلتك. المتبقي:{' '}
                <span className="font-bold tabular-nums" dir="ltr">
                  {formatCountdown(countdownMs)}
                </span>
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => handleOpenSection(isDailyDone ? 'general' : 'daily')}
            className="min-h-[44px] px-5 py-2.5 rounded-2xl bg-amber-600 hover:bg-amber-700 text-white text-xs sm:text-sm font-bold transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            {isDailyDone ? 'العب الآن للحفاظ على السلسلة' : 'ابدأ اختبار اليوم الآن'}
          </button>
        </section>
      )}

      {/* Hero & Player Progress Card */}
      <section className="rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 sm:p-8 shadow-sm">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          {/* Welcome & Brand Identity */}
          <div className="flex items-start sm:items-center gap-4">
            <div className="relative shrink-0">
              <UserAvatarSvg avatarId={userData.profile.avatarId} className="w-16 h-16 sm:w-20 sm:h-20" />
            </div>
            <div className="space-y-1.5">
              <div className="flex flex-wrap items-center gap-2 text-xs font-semibold text-indigo-700 dark:text-indigo-300">
                <span>أهلاً بك، {userData.profile.displayName}</span>
                <span aria-hidden="true">·</span>
                <span>
                  المستوى {levelInfo.level}: {levelInfo.title}
                </span>
              </div>
              <h1 className="text-2xl sm:text-3xl font-bold text-slate-900 dark:text-white leading-tight">
                اختبر معلوماتك، اكتشف شخصيتك، وتحدَّ أصدقاءك!
              </h1>
              <p className="text-sm sm:text-base text-slate-600 dark:text-slate-300">
                منصة «اختبارات عربية» تضم أكثر من {ALL_OBJECTIVE_QUESTIONS.length} سؤالاً معرفياً و{PERSONALITY_QUIZZES.length} اختبارات شخصية متكاملة.
              </p>
            </div>
          </div>

          {/* Theme Switch & Daily Quick Action */}
          <div className="flex flex-wrap sm:flex-nowrap items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() =>
                onToggleTheme(userData.settings.theme === 'dark' ? 'light' : 'dark')
              }
              className="min-h-[46px] px-4 py-2.5 rounded-2xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-800 dark:text-slate-100 text-sm font-semibold hover:bg-slate-100 dark:hover:bg-slate-700 transition-colors cursor-pointer flex items-center gap-2 whitespace-nowrap"
            >
              {userData.settings.theme === 'dark' ? (
                <>
                  <svg viewBox="0 0 24 24" fill="none" className="w-5 h-5 text-amber-400" aria-hidden="true">
                    <circle cx="12" cy="12" r="4" stroke="currentColor" strokeWidth="2" />
                    <path d="M12 2V4M12 20V22M4.93 4.93L6.34 6.34M17.66 17.66L19.07 19.07M2 12H4M20 12H22M4.93 19.07L6.34 17.66M17.66 6.34L19.07 4.93" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
                  </svg>
                  <span>الوضع النهاري</span>
                </>
              ) : (
                <>
                  <svg viewBox="0 0 24 24" fill="none" className="w-5 h-5 text-indigo-600" aria-hidden="true">
                    <path d="M21 12.79A9 9 0 1 1 11.21 3A7 7 0 0 0 21 12.79Z" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" />
                  </svg>
                  <span>الوضع الليلي</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={() => handleOpenSection('daily')}
              className="min-h-[46px] px-5 py-2.5 rounded-2xl bg-gradient-to-l from-indigo-600 to-sky-600 text-white text-sm font-bold shadow-sm hover:opacity-95 transition-opacity cursor-pointer whitespace-nowrap"
            >
              {isDailyDone ? 'نتيجة اختبار اليوم' : 'ابدأ اختبار اليوم'}
            </button>
            <PWAInstallButton />
          </div>
        </div>

        {/* 4 Progress Summary Metrics + XP Bar */}
        <div className="mt-6 pt-6 border-t border-slate-200 dark:border-slate-800 space-y-4">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            <div className="rounded-2xl bg-slate-50 dark:bg-slate-800/70 p-4 border border-slate-200/70 dark:border-slate-700/60">
              <div className="text-xs text-slate-500 dark:text-slate-400">المستوى الحالي</div>
              <div className="text-xl sm:text-2xl font-bold tabular-nums text-slate-900 dark:text-white mt-1">
                المستوى {levelInfo.level}
              </div>
              <div className="text-xs text-indigo-700 dark:text-indigo-300 font-semibold mt-0.5">
                {levelInfo.title}
              </div>
            </div>

            <div className="rounded-2xl bg-slate-50 dark:bg-slate-800/70 p-4 border border-slate-200/70 dark:border-slate-700/60">
              <div className="text-xs text-slate-500 dark:text-slate-400">نقاط الخبرة (XP)</div>
              <div className="text-xl sm:text-2xl font-bold tabular-nums text-emerald-600 dark:text-emerald-400 mt-1">
                {userData.xp} XP
              </div>
              <div className="text-xs text-slate-600 dark:text-slate-400 mt-0.5 tabular-nums">
                {levelInfo.nextMinXp !== null
                  ? `متبقٍ ${levelInfo.xpToNext} XP للمستوى التالي`
                  : 'أعلى مستوى متاح'}
              </div>
            </div>

            <div className="rounded-2xl bg-slate-50 dark:bg-slate-800/70 p-4 border border-slate-200/70 dark:border-slate-700/60">
              <div className="text-xs text-slate-500 dark:text-slate-400">الأيام المتتالية</div>
              <div className="text-xl sm:text-2xl font-bold tabular-nums text-amber-600 dark:text-amber-400 mt-1">
                {userData.streak.current} {userData.streak.current === 1 ? 'يوم' : 'أيام'}
              </div>
              <div className="text-xs text-slate-600 dark:text-slate-400 mt-0.5 tabular-nums">
                أطول سلسلة: {userData.streak.longest} · أعلى تتابع: {userData.bestCombo}
              </div>
            </div>

            <div className="rounded-2xl bg-slate-50 dark:bg-slate-800/70 p-4 border border-slate-200/70 dark:border-slate-700/60">
              <div className="text-xs text-slate-500 dark:text-slate-400">النقاط والتقدم</div>
              <div className="text-xl sm:text-2xl font-bold tabular-nums text-slate-900 dark:text-white mt-1">
                {userData.totalPoints} نقطة
              </div>
              <div className="text-xs text-slate-600 dark:text-slate-400 mt-0.5 tabular-nums">
                {totalQuizzes} اختبار · دقة {overallAccuracy}%
              </div>
            </div>
          </div>

          <div>
            <div className="flex items-center justify-between text-xs text-slate-600 dark:text-slate-400 mb-1.5">
              <span>تقدم المستوى نحو الرتبة التالية</span>
              <span className="tabular-nums font-semibold">{levelInfo.progressPercent}%</span>
            </div>
            <div className="h-2.5 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
              <div
                className="h-full rounded-full bg-gradient-to-l from-indigo-600 via-sky-500 to-emerald-500 transition-all duration-500"
                style={{ width: `${levelInfo.progressPercent}%` }}
              />
            </div>
          </div>
        </div>
      </section>

      {/* 6 Main Quiz Section Cards */}
      <section aria-labelledby="sections-heading" className="space-y-4">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 id="sections-heading" className="text-xl sm:text-2xl font-bold text-slate-900 dark:text-white">
            الأقسام الرئيسية
          </h2>
          <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400">
            اختر قسماً وابدأ اللعب فوراً دون تسجيل دخول
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-5">
          {QUIZ_SECTIONS.map((sec) => {
            const secStats = userData.sectionStats[sec.id];
            const isDailyCard = sec.id === 'daily';
            const savedRound =
              sec.id !== 'personality' ? userData.activeRounds[sec.id] : undefined;

            return (
              <article
                key={sec.id}
                className="rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 sm:p-6 flex flex-col justify-between shadow-sm hover:shadow-md transition-shadow"
              >
                <div>
                  <div className="flex items-start justify-between gap-3 mb-4">
                    <div
                      className={`w-14 h-14 rounded-2xl bg-gradient-to-br ${sec.gradient} text-white flex items-center justify-center shadow-sm shrink-0`}
                    >
                      <SectionIconSvg sectionId={sec.id} className="w-7 h-7" />
                    </div>
                    <div className="text-left text-xs text-slate-500 dark:text-slate-400">
                      <div>{sec.questionCountLabel}</div>
                      {isDailyCard && isDailyDone ? (
                        <div className="font-bold text-amber-700 dark:text-amber-300 tabular-nums mt-0.5" dir="ltr">
                          {formatCountdown(countdownMs)}
                        </div>
                      ) : savedRound ? (
                        <div className="font-semibold text-indigo-600 dark:text-indigo-400 mt-0.5">
                          جولة محفوظة · السؤال {savedRound.currentIndex + 1}
                        </div>
                      ) : secStats.quizzesPlayed > 0 ? (
                        <div className="mt-0.5 tabular-nums">
                          لُعب {secStats.quizzesPlayed} مرة
                        </div>
                      ) : null}
                    </div>
                  </div>

                  <h3 className="text-xl font-bold text-slate-900 dark:text-white mb-2">
                    {sec.title}
                  </h3>
                  <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed mb-6">
                    {sec.description}
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => handleOpenSection(sec.id)}
                  className={`w-full min-h-[48px] px-5 py-3 rounded-2xl bg-gradient-to-l ${sec.gradient} text-white font-bold text-sm sm:text-base shadow-sm hover:opacity-95 active:scale-[0.99] transition-all cursor-pointer whitespace-nowrap`}
                >
                  {isDailyCard && isDailyDone
                    ? `عرض نتيجة اليوم (${userData.dailyQuiz?.score}/10)`
                    : savedRound
                    ? 'استئناف الجولة المحفوظة'
                    : sec.ctaLabel}
                </button>
              </article>
            );
          })}
        </div>
      </section>

      {/* Internal Quick Links Grid (Stats, Badges, Daily Challenges, Profile & Settings) */}
      <section aria-labelledby="hub-links-heading" className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 id="hub-links-heading" className="text-xl font-bold text-slate-900 dark:text-white">
            متابعة التقدم والملف الشخصي
          </h2>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <button
            type="button"
            onClick={() => onNavigate({ name: 'challenges' })}
            className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 text-right hover:border-indigo-400 dark:hover:border-indigo-500 transition-colors cursor-pointer group"
          >
            <div className="flex items-center justify-between mb-2">
              <span className="font-bold text-base text-slate-900 dark:text-white group-hover:text-indigo-600 dark:group-hover:text-indigo-400">
                التحديات اليومية
              </span>
              <span className="text-xs font-semibold tabular-nums text-indigo-600 dark:text-indigo-400">
                {completedMissionsCount}/{DAILY_MISSIONS.length}
              </span>
            </div>
            <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
              مهام متجددة يومياً تمنحك نقاط XP إضافية عند إتمامها.
            </p>
          </button>

          <button
            type="button"
            onClick={() => onNavigate({ name: 'stats' })}
            className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 text-right hover:border-sky-400 dark:hover:border-sky-500 transition-colors cursor-pointer group"
          >
            <div className="flex items-center justify-between mb-2">
              <span className="font-bold text-base text-slate-900 dark:text-white group-hover:text-sky-600 dark:group-hover:text-sky-400">
                الإحصائيات
              </span>
              <span className="text-xs font-semibold tabular-nums text-sky-600 dark:text-sky-400">
                دقة {overallAccuracy}%
              </span>
            </div>
            <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
              تحليل مفصل لأدائك في كل قسم وسجل الجولات الأخيرة.
            </p>
          </button>

          <button
            type="button"
            onClick={() => onNavigate({ name: 'achievements' })}
            className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 text-right hover:border-amber-400 dark:hover:border-amber-500 transition-colors cursor-pointer group"
          >
            <div className="flex items-center justify-between mb-2">
              <span className="font-bold text-base text-slate-900 dark:text-white group-hover:text-amber-600 dark:group-hover:text-amber-400">
                الإنجازات والشارات
              </span>
              <span className="text-xs font-semibold tabular-nums text-amber-600 dark:text-amber-400">
                {unlockedBadgeCount}/{ACHIEVEMENTS.length}
              </span>
            </div>
            <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
              استعرض الشارات المفتوحة وتواريخها والأهداف القادمة.
            </p>
          </button>

          <button
            type="button"
            onClick={() => onNavigate({ name: 'settings' })}
            className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 text-right hover:border-emerald-400 dark:hover:border-emerald-500 transition-colors cursor-pointer group"
          >
            <div className="flex items-center justify-between mb-2">
              <span className="font-bold text-base text-slate-900 dark:text-white group-hover:text-emerald-600 dark:group-hover:text-emerald-400">
                الملف الشخصي والإعدادات
              </span>
              <AppBrandLogo className="w-5 h-5" />
            </div>
            <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
              خصّص اسمك وصورتك الرمزية والمظهر والأصوات وبياناتك المحلية.
            </p>
          </button>
        </div>
      </section>

      {/* Optional Daily Return Discovery Card for Returning Players */}
      {totalQuizzes >= 1 && (
        <AdPlacementCard placementId="dailyReturnPage" variant="compact" />
      )}
    </div>
  );
};
