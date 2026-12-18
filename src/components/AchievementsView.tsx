import React, { useState } from 'react';
import { ACHIEVEMENTS } from '../data/achievements';
import { UserProgressData } from '../types/quiz';
import { AdPlacementCard } from './AdPlacementCard';

interface AchievementsViewProps {
  userData: UserProgressData;
  onGoHome: () => void;
}

function formatUnlockDate(timestamp: number): string {
  try {
    return new Date(timestamp).toLocaleDateString('ar-EG', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
    });
  } catch {
    return new Date(timestamp).toISOString().slice(0, 10);
  }
}

export const AchievementsView: React.FC<AchievementsViewProps> = ({
  userData,
  onGoHome,
}) => {
  const [filter, setFilter] = useState<'all' | 'unlocked' | 'locked'>('all');

  const items = ACHIEVEMENTS.map((badge) => {
    const status = badge.check(userData);
    const unlockedAt = userData.unlockedBadges[badge.id];
    const isUnlocked = Boolean(unlockedAt) || status.unlocked;
    return { badge, isUnlocked, unlockedAt, progressText: status.progressText };
  });

  const unlockedCount = items.filter((i) => i.isUnlocked).length;
  const filteredItems = items.filter((i) => {
    if (filter === 'unlocked') return i.isUnlocked;
    if (filter === 'locked') return !i.isUnlocked;
    return true;
  });

  return (
    <div className="space-y-6 animate-pop-in">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-slate-900 dark:text-white">
            الإنجازات والشارات
          </h1>
          <p className="text-sm sm:text-base text-slate-600 dark:text-slate-300 mt-1">
            فتحت {unlockedCount} من أصل {ACHIEVEMENTS.length} شارة متاحة — كل شارة تُفتح مرة واحدة وتمنحك نقاط XP إضافية.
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

      {/* Filter Segmented Control */}
      <div className="inline-flex items-center gap-1 p-1 rounded-2xl bg-slate-200/70 dark:bg-slate-800">
        {(
          [
            { id: 'all', label: `الكل (${ACHIEVEMENTS.length})` },
            { id: 'unlocked', label: `المفتوحة (${unlockedCount})` },
            { id: 'locked', label: `المتبقية (${ACHIEVEMENTS.length - unlockedCount})` },
          ] as const
        ).map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setFilter(tab.id)}
            className={`min-h-[40px] px-4 py-1.5 rounded-xl text-xs sm:text-sm font-semibold transition-colors cursor-pointer whitespace-nowrap ${
              filter === tab.id
                ? 'bg-white text-slate-900 shadow-sm dark:bg-slate-900 dark:text-white'
                : 'text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {filteredItems.length === 0 ? (
        <div className="rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-8 text-center text-slate-600 dark:text-slate-400">
          لا توجد شارات ضمن هذا التصنيف حالياً.
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {filteredItems.map(({ badge, isUnlocked, unlockedAt, progressText }) => (
            <article
              key={badge.id}
              className={`rounded-3xl border p-5 flex flex-col justify-between transition-all ${
                isUnlocked
                  ? 'bg-white dark:bg-slate-900 border-amber-300 dark:border-amber-700/70 shadow-sm'
                  : 'bg-slate-100/70 dark:bg-slate-900/50 border-slate-200 dark:border-slate-800 opacity-85'
              }`}
            >
              <div>
                <div className="flex items-start justify-between gap-3 mb-3">
                  <div
                    className={`w-12 h-12 rounded-2xl flex items-center justify-center shrink-0 ${
                      isUnlocked
                        ? 'bg-gradient-to-br from-amber-400 to-orange-500 text-white'
                        : 'bg-slate-200 dark:bg-slate-800 text-slate-500 dark:text-slate-400'
                    }`}
                  >
                    <svg viewBox="0 0 24 24" fill="none" className="w-6 h-6" aria-hidden="true">
                      <path
                        d="M12 3L14.7 8.5L20.8 9.4L16.4 13.7L17.4 19.7L12 16.9L6.6 19.7L7.6 13.7L3.2 9.4L9.3 8.5L12 3Z"
                        stroke="currentColor"
                        strokeWidth="2"
                        strokeLinejoin="round"
                        fill={isUnlocked ? 'currentColor' : 'none'}
                        fillOpacity="0.25"
                      />
                    </svg>
                  </div>

                  <div className="text-left text-xs font-semibold tabular-nums">
                    <div
                      className={
                        isUnlocked
                          ? 'text-emerald-700 dark:text-emerald-400'
                          : 'text-slate-500 dark:text-slate-400'
                      }
                    >
                      {isUnlocked ? 'شارة مكتسبة' : 'قيد التقدم'}
                    </div>
                    <div className="text-amber-600 dark:text-amber-400 mt-0.5">
                      +{badge.xpReward} XP
                    </div>
                  </div>
                </div>

                <h2 className="text-lg font-bold text-slate-900 dark:text-white mb-1.5">
                  {badge.title}
                </h2>
                <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed mb-2.5">
                  {badge.description}
                </p>
                <p className="text-xs font-medium text-indigo-700 dark:text-indigo-300 mb-3">
                  الشرط: {badge.conditionLabel}
                </p>
              </div>

              <div className="pt-3 border-t border-slate-200/80 dark:border-slate-800 flex items-center justify-between gap-2 text-xs font-semibold tabular-nums text-slate-500 dark:text-slate-400">
                <span>التقدم: {progressText}</span>
                {isUnlocked && unlockedAt && (
                  <span className="text-emerald-700 dark:text-emerald-400">
                    فُتحت في {formatUnlockDate(unlockedAt)}
                  </span>
                )}
              </div>
            </article>
          ))}
        </div>
      )}

      <AdPlacementCard placementId="achievementsPage" variant="card" />
    </div>
  );
};
