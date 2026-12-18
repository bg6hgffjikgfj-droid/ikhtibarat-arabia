import React, { useEffect, useState } from 'react';
import { DAILY_MISSIONS } from '../data/achievements';
import { AppView, UserProgressData } from '../types/quiz';
import { formatCountdown, getMsUntilNextUtcMidnight, getUtcDateString } from '../utils/deterministic';
import { AdPlacementCard } from './AdPlacementCard';

interface ChallengesViewProps {
  userData: UserProgressData;
  onNavigate: (view: AppView) => void;
}

export const ChallengesView: React.FC<ChallengesViewProps> = ({
  userData,
  onNavigate,
}) => {
  const [countdownMs, setCountdownMs] = useState(() => getMsUntilNextUtcMidnight());
  const todayUtc = getUtcDateString();
  const progress = userData.dailyChallenges;

  useEffect(() => {
    const timer = window.setInterval(() => {
      setCountdownMs(getMsUntilNextUtcMidnight());
    }, 1000);
    return () => window.clearInterval(timer);
  }, []);

  const completedCount = DAILY_MISSIONS.filter((m) => m.isComplete(progress)).length;

  const getMissionTargetView = (missionId: string): AppView => {
    if (missionId === 'daily_combo_5') return { name: 'quiz', section: 'speed' };
    if (missionId === 'daily_2_sections') {
      return progress.todaySectionsPlayed.includes('general')
        ? { name: 'quiz', section: 'football' }
        : { name: 'quiz', section: 'general' };
    }
    return userData.dailyQuiz?.utcDate === todayUtc
      ? { name: 'quiz', section: 'general' }
      : { name: 'quiz', section: 'daily' };
  };

  return (
    <div className="space-y-6 animate-pop-in">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-slate-900 dark:text-white">
            التحديات اليومية
          </h1>
          <p className="text-sm sm:text-base text-slate-600 dark:text-slate-300 mt-1">
            تحديات متجددة تلقائياً كل يوم بتوقيت UTC تمنحك نقاط XP إضافية لمرة واحدة يومياً لكل تحدٍ.
          </p>
        </div>
        <div className="flex items-center gap-3">
          <div className="px-4 py-2 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-center">
            <div className="text-[11px] text-slate-500 dark:text-slate-400">
              التجديد ({todayUtc} UTC)
            </div>
            <div className="text-base font-bold tabular-nums text-indigo-600 dark:text-indigo-400" dir="ltr">
              {formatCountdown(countdownMs)}
            </div>
          </div>
          <button
            type="button"
            onClick={() => onNavigate({ name: 'home' })}
            className="min-h-[44px] px-5 py-2 rounded-xl border border-slate-300 dark:border-slate-700 text-sm font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer whitespace-nowrap"
          >
            الرئيسية
          </button>
        </div>
      </div>

      {/* Progress Banner */}
      <div className="rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6">
        <div className="flex items-center justify-between text-sm font-semibold mb-2">
          <span className="text-slate-900 dark:text-white">إنجاز تحديات اليوم</span>
          <span className="tabular-nums text-indigo-600 dark:text-indigo-400">
            {completedCount} من {DAILY_MISSIONS.length}
          </span>
        </div>
        <div className="h-3 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
          <div
            className="h-full rounded-full bg-gradient-to-l from-indigo-600 to-emerald-500 transition-all duration-500"
            style={{
              width: `${Math.round((completedCount / DAILY_MISSIONS.length) * 100)}%`,
            }}
          />
        </div>
      </div>

      {/* 3 Daily Missions List with Individual Progress Bars */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {DAILY_MISSIONS.map((mission) => {
          const done = mission.isComplete(progress);
          const current = mission.currentValue(progress);
          const pct = Math.min(100, Math.round((current / mission.target) * 100));

          return (
            <div
              key={mission.id}
              className={`rounded-3xl border p-6 flex flex-col justify-between gap-5 ${
                done
                  ? 'bg-emerald-50/70 dark:bg-emerald-950/25 border-emerald-300 dark:border-emerald-800'
                  : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800'
              }`}
            >
              <div className="space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <span
                    className={`text-xs font-bold ${
                      done
                        ? 'text-emerald-700 dark:text-emerald-400'
                        : 'text-slate-500 dark:text-slate-400'
                    }`}
                  >
                    {done ? 'تحدٍ مكتمل ✓' : 'قيد التنفيذ'}
                  </span>
                  <span className="text-sm font-bold tabular-nums text-amber-600 dark:text-amber-400">
                    +{mission.xpReward} XP
                  </span>
                </div>

                <h2 className="text-lg font-bold text-slate-900 dark:text-white">
                  {mission.title}
                </h2>
                <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                  {mission.description}
                </p>

                <div className="pt-1 space-y-1.5">
                  <div className="flex items-center justify-between text-xs font-semibold tabular-nums">
                    <span className="text-slate-600 dark:text-slate-300">
                      {mission.progressLabel(progress)}
                    </span>
                    <span className="text-indigo-600 dark:text-indigo-400">{pct}%</span>
                  </div>
                  <div className="h-2.5 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-all duration-500 ${
                        done
                          ? 'bg-emerald-500'
                          : 'bg-gradient-to-l from-indigo-600 to-sky-500'
                      }`}
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>
              </div>

              {done ? (
                <div className="w-full min-h-[44px] px-4 py-2 rounded-2xl bg-emerald-100 dark:bg-emerald-950/50 text-emerald-800 dark:text-emerald-300 font-bold text-xs sm:text-sm flex items-center justify-center">
                  تم استلام مكافأة اليوم
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => onNavigate(getMissionTargetView(mission.id))}
                  className="w-full min-h-[46px] px-5 py-2.5 rounded-2xl bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 font-bold text-sm hover:opacity-90 transition-opacity cursor-pointer"
                >
                  ابدأ الآن لإتمام التحدي
                </button>
              )}
            </div>
          );
        })}
      </div>

      <AdPlacementCard placementId="dailyReturnPage" variant="card" />
    </div>
  );
};
