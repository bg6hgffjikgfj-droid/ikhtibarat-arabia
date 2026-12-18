import React from 'react';
import { ACHIEVEMENTS } from '../data/achievements';
import { calculateLevelInfo, QUIZ_SECTIONS } from '../data/sections';
import { ArabDialectCountry, SectionId, UserProgressData } from '../types/quiz';
import { SectionIconSvg } from './SvgIcons';

interface StatsViewProps {
  userData: UserProgressData;
  onGoHome: () => void;
}

const OBJECTIVE_SECTIONS: Array<Exclude<SectionId, 'personality'>> = [
  'daily',
  'dialects',
  'general',
  'football',
  'speed',
];

export const StatsView: React.FC<StatsViewProps> = ({ userData, onGoHome }) => {
  const levelInfo = calculateLevelInfo(userData.xp);

  const totalQuizzes = Object.values(userData.sectionStats).reduce(
    (sum, s) => sum + s.quizzesPlayed,
    0
  );

  // Strict separation: only objective sections count toward correct/wrong/answered accuracy stats
  const objectiveAnswered = OBJECTIVE_SECTIONS.reduce(
    (sum, id) => sum + userData.sectionStats[id].questionsAnswered,
    0
  );
  const totalObjectiveCorrect = OBJECTIVE_SECTIONS.reduce(
    (sum, id) => sum + userData.sectionStats[id].correctAnswers,
    0
  );
  const totalObjectiveWrong = OBJECTIVE_SECTIONS.reduce(
    (sum, id) => sum + userData.sectionStats[id].wrongAnswers,
    0
  );
  const accuracy =
    objectiveAnswered > 0 ? Math.round((totalObjectiveCorrect / objectiveAnswered) * 100) : 0;

  const unlockedBadgesCount = Object.keys(userData.unlockedBadges).length;

  const dialectEntries = Object.entries(userData.dialectDiscoveries) as Array<
    [ArabDialectCountry, number]
  >;
  dialectEntries.sort((a, b) => b[1] - a[1]);

  // SVG Donut ring calculations
  const radius = 52;
  const circumference = 2 * Math.PI * radius;
  const correctRatio =
    objectiveAnswered > 0 ? totalObjectiveCorrect / objectiveAnswered : 0;
  const correctStrokeDash = circumference * correctRatio;

  return (
    <div className="space-y-6 animate-pop-in">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-slate-900 dark:text-white">
            الإحصائيات وسجل اللعب
          </h1>
          <p className="text-sm sm:text-base text-slate-600 dark:text-slate-300 mt-1">
            تحليل شامل لأدائك عبر جميع أقسام «اختبارات عربية» مع فصل إحصائيات الشخصية عن الصواب والخطأ.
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

      {/* 12 Core KPI Cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3 sm:gap-4">
        <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4">
          <div className="text-xs text-slate-500 dark:text-slate-400">مجموع الأسئلة المجاب عنها</div>
          <div className="text-2xl font-bold tabular-nums text-slate-900 dark:text-white mt-1">
            {objectiveAnswered}
          </div>
          <div className="text-xs text-slate-500 dark:text-slate-400 mt-1">أسئلة موضوعية</div>
        </div>

        <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4">
          <div className="text-xs text-slate-500 dark:text-slate-400">الإجابات الصحيحة</div>
          <div className="text-2xl font-bold tabular-nums text-emerald-600 dark:text-emerald-400 mt-1">
            {totalObjectiveCorrect}
          </div>
          <div className="text-xs text-emerald-700 dark:text-emerald-400 mt-1">
            نسبة الدقة: {accuracy}%
          </div>
        </div>

        <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4">
          <div className="text-xs text-slate-500 dark:text-slate-400">الإجابات الخاطئة</div>
          <div className="text-2xl font-bold tabular-nums text-rose-600 dark:text-rose-400 mt-1">
            {totalObjectiveWrong}
          </div>
          <div className="text-xs text-slate-500 dark:text-slate-400 mt-1">شاملة التخطي والوقت</div>
        </div>

        <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4">
          <div className="text-xs text-slate-500 dark:text-slate-400">أفضل سلسلة إجابات</div>
          <div className="text-2xl font-bold tabular-nums text-amber-600 dark:text-amber-400 mt-1">
            {userData.bestCombo}
          </div>
          <div className="text-xs text-slate-500 dark:text-slate-400 mt-1">أعلى تتابع صحيح (Combo)</div>
        </div>

        <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4">
          <div className="text-xs text-slate-500 dark:text-slate-400">مجموع النقاط</div>
          <div className="text-2xl font-bold tabular-nums text-indigo-600 dark:text-indigo-400 mt-1">
            {userData.totalPoints}
          </div>
          <div className="text-xs text-slate-500 dark:text-slate-400 mt-1">نقاط الجولات</div>
        </div>

        <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4">
          <div className="text-xs text-slate-500 dark:text-slate-400">مجموع نقاط الخبرة</div>
          <div className="text-2xl font-bold tabular-nums text-emerald-600 dark:text-emerald-400 mt-1">
            {userData.xp} XP
          </div>
          <div className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            المستوى {levelInfo.level} · {levelInfo.title}
          </div>
        </div>

        <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4">
          <div className="text-xs text-slate-500 dark:text-slate-400">الاختبارات والأيام المتتالية</div>
          <div className="text-2xl font-bold tabular-nums text-slate-900 dark:text-white mt-1">
            {totalQuizzes} اختبار
          </div>
          <div className="text-xs text-amber-600 dark:text-amber-400 mt-1 tabular-nums">
            السلسلة: {userData.streak.current} يوم (الأطول {userData.streak.longest})
          </div>
        </div>

        <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4">
          <div className="text-xs text-slate-500 dark:text-slate-400">الشارات المفتوحة</div>
          <div className="text-2xl font-bold tabular-nums text-amber-600 dark:text-amber-400 mt-1">
            {unlockedBadgesCount} / {ACHIEVEMENTS.length}
          </div>
          <div className="text-xs text-slate-500 dark:text-slate-400 mt-1">إنجازات محققة</div>
        </div>
      </div>

      {/* Lightweight Visual Charts (Pure SVG + HTML/CSS, Zero External Libraries) */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Donut Chart: Correct vs Wrong */}
        <div className="rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 flex flex-col items-center justify-between">
          <div className="w-full text-right mb-3">
            <h2 className="text-lg font-bold text-slate-900 dark:text-white">
              مؤشر الدقة الموضوعية
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              نسبة الإجابات الصحيحة مقابل الخاطئة
            </p>
          </div>

          <div className="relative w-36 h-36 flex items-center justify-center my-2">
            <svg viewBox="0 0 132 132" className="w-full h-full -rotate-90" aria-hidden="true">
              <circle
                cx="66"
                cy="66"
                r={radius}
                fill="none"
                strokeWidth="14"
                className="stroke-rose-200 dark:stroke-rose-950/60"
              />
              {objectiveAnswered > 0 && (
                <circle
                  cx="66"
                  cy="66"
                  r={radius}
                  fill="none"
                  strokeWidth="14"
                  strokeLinecap="round"
                  strokeDasharray={`${correctStrokeDash} ${circumference}`}
                  className="stroke-emerald-500 transition-all duration-500"
                />
              )}
            </svg>
            <div className="absolute inset-0 flex flex-col items-center justify-center">
              <span className="text-2xl font-bold tabular-nums text-slate-900 dark:text-white">
                {accuracy}%
              </span>
              <span className="text-[11px] text-slate-500 dark:text-slate-400">صحيح</span>
            </div>
          </div>

          <div className="w-full grid grid-cols-2 gap-2 pt-3 border-t border-slate-200 dark:border-slate-800 text-xs">
            <div className="flex items-center gap-2">
              <span className="w-2.5 h-2.5 rounded-sm bg-emerald-500 shrink-0" />
              <span className="text-slate-600 dark:text-slate-300 tabular-nums">
                صحيحة: {totalObjectiveCorrect}
              </span>
            </div>
            <div className="flex items-center gap-2">
              <span className="w-2.5 h-2.5 rounded-sm bg-rose-300 dark:bg-rose-800 shrink-0" />
              <span className="text-slate-600 dark:text-slate-300 tabular-nums">
                خاطئة: {totalObjectiveWrong}
              </span>
            </div>
          </div>
        </div>

        {/* Horizontal Bar Chart: Best Score per Objective Section */}
        <div className="lg:col-span-2 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6">
          <div className="mb-4">
            <h2 className="text-lg font-bold text-slate-900 dark:text-white">
              أفضل نتيجة في كل قسم معرفي
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              مقارنة بين أعلى نسبة مئوية وأعلى مجموع نقاط حققتها في الأقسام الخمسة
            </p>
          </div>

          <div className="space-y-4">
            {OBJECTIVE_SECTIONS.map((secId) => {
              const sec = QUIZ_SECTIONS.find((s) => s.id === secId)!;
              const st = userData.sectionStats[secId];
              return (
                <div key={secId} className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs sm:text-sm">
                    <span className="font-semibold text-slate-800 dark:text-slate-200">
                      {sec.title}
                    </span>
                    <span className="tabular-nums text-slate-600 dark:text-slate-400 font-semibold">
                      {st.bestScorePercent}% · أفضل نقاط: {st.bestPoints}
                    </span>
                  </div>
                  <div className="h-3 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                    <div
                      className={`h-full rounded-full bg-gradient-to-l ${sec.gradient} transition-all duration-500`}
                      style={{ width: `${Math.max(st.quizzesPlayed > 0 ? 4 : 0, st.bestScorePercent)}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Section Detailed Breakdown */}
      <div className="rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6">
        <h2 className="text-lg font-bold text-slate-900 dark:text-white mb-4">
          تفصيل الأداء حسب القسم
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {QUIZ_SECTIONS.map((sec) => {
            const st = userData.sectionStats[sec.id];
            const isPersonality = sec.id === 'personality';
            const secAcc =
              !isPersonality && st.questionsAnswered > 0
                ? Math.round((st.correctAnswers / st.questionsAnswered) * 100)
                : 0;

            return (
              <div
                key={sec.id}
                className="rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-700/60 p-4"
              >
                <div className="flex items-center gap-3 mb-3">
                  <div
                    className={`w-10 h-10 rounded-xl bg-gradient-to-br ${sec.gradient} text-white flex items-center justify-center shrink-0`}
                  >
                    <SectionIconSvg sectionId={sec.id} className="w-5 h-5" />
                  </div>
                  <div className="font-bold text-slate-900 dark:text-white text-sm">
                    {sec.title}
                  </div>
                </div>

                {isPersonality ? (
                  <div className="grid grid-cols-2 gap-2 text-xs">
                    <div>
                      <span className="text-slate-500 dark:text-slate-400">الجولات: </span>
                      <span className="font-bold tabular-nums text-slate-900 dark:text-white">
                        {st.quizzesPlayed}
                      </span>
                    </div>
                    <div>
                      <span className="text-slate-500 dark:text-slate-400">المكتشفة: </span>
                      <span className="font-bold tabular-nums text-violet-600 dark:text-violet-400">
                        {userData.completedPersonalityIds.length}/8
                      </span>
                    </div>
                    <div className="col-span-2 text-slate-500 dark:text-slate-400">
                      لا تُحسب إجابات الشخصية في الصواب والخطأ
                    </div>
                  </div>
                ) : (
                  <div className="grid grid-cols-2 gap-2 text-xs">
                    <div>
                      <span className="text-slate-500 dark:text-slate-400">الجولات: </span>
                      <span className="font-bold tabular-nums text-slate-900 dark:text-white">
                        {st.quizzesPlayed}
                      </span>
                    </div>
                    <div>
                      <span className="text-slate-500 dark:text-slate-400">الدقة: </span>
                      <span className="font-bold tabular-nums text-emerald-600 dark:text-emerald-400">
                        {secAcc}%
                      </span>
                    </div>
                    <div>
                      <span className="text-slate-500 dark:text-slate-400">أفضل نتيجة: </span>
                      <span className="font-bold tabular-nums text-slate-900 dark:text-white">
                        {st.bestScorePercent}%
                      </span>
                    </div>
                    <div>
                      <span className="text-slate-500 dark:text-slate-400">أفضل نقاط: </span>
                      <span className="font-bold tabular-nums text-indigo-600 dark:text-indigo-400">
                        {st.bestPoints}
                      </span>
                    </div>
                    {sec.id === 'speed' && (
                      <div className="col-span-2">
                        <span className="text-slate-500 dark:text-slate-400">أعلى إجابات صحيحة في 60ث: </span>
                        <span className="font-bold tabular-nums text-fuchsia-600 dark:text-fuchsia-400">
                          {st.bestSpeedCorrect}
                        </span>
                      </div>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* Dialect Discoveries & Recent History */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6">
          <h2 className="text-lg font-bold text-slate-900 dark:text-white mb-3">
            أقرب اللهجات المكتشفة
          </h2>
          {dialectEntries.length === 0 ? (
            <p className="text-sm text-slate-500 dark:text-slate-400 leading-relaxed">
              لم تكمل أي جولة في قسم «لهجتك من وين؟» بعد. جرّب الاختبار لتظهر هنا اللهجات الأقرب لإجاباتك.
            </p>
          ) : (
            <div className="space-y-3">
              {dialectEntries.map(([country, count]) => (
                <div
                  key={country}
                  className="flex items-center justify-between py-2 border-b border-slate-100 dark:border-slate-800 last:border-0 text-sm"
                >
                  <span className="font-semibold text-slate-800 dark:text-slate-200">{country}</span>
                  <span className="tabular-nums text-slate-600 dark:text-slate-400">
                    {count} {count === 1 ? 'مرة' : 'مرات'}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="lg:col-span-2 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6">
          <h2 className="text-lg font-bold text-slate-900 dark:text-white mb-3">
            أحدث الجولات المكتملة
          </h2>
          {userData.history.length === 0 ? (
            <p className="text-sm text-slate-500 dark:text-slate-400 leading-relaxed">
              لا توجد جولات مسجلة حتى الآن. ابدأ أي اختبار من الصفحة الرئيسية وسيُحفظ سجل نتائجك تلقائياً هنا.
            </p>
          ) : (
            <div className="divide-y divide-slate-200 dark:divide-slate-800">
              {userData.history.slice(0, 10).map((item) => (
                <div
                  key={item.id}
                  className="py-3 first:pt-0 last:pb-0 flex flex-col sm:flex-row sm:items-center justify-between gap-1.5"
                >
                  <div>
                    <div className="font-semibold text-sm text-slate-900 dark:text-white">
                      {item.title}
                      {item.personalityResultTitle ? ` — ${item.personalityResultTitle}` : ''}
                      {item.topDialectCountry ? ` — الأقرب: ${item.topDialectCountry}` : ''}
                    </div>
                    <div className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                      {item.utcDate} · المدة: {item.durationSeconds} ثانية
                      {item.bestCombo ? ` · أعلى سلسلة: ${item.bestCombo}` : ''}
                    </div>
                  </div>
                  <div className="flex items-center gap-4 text-xs sm:text-sm font-bold tabular-nums shrink-0">
                    {item.sectionId !== 'personality' && (
                      <>
                        <span className="text-slate-700 dark:text-slate-200">
                          {item.score}/{item.total}
                        </span>
                        <span className="text-indigo-600 dark:text-indigo-400">
                          {item.pointsEarned} نقطة
                        </span>
                      </>
                    )}
                    <span className="text-emerald-600 dark:text-emerald-400">
                      +{item.xpEarned} XP
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
