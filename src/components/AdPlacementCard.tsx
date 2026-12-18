import React, { useEffect, useState } from 'react';
import {
  AD_EVENT_NAME,
  AD_PLACEMENTS,
  AdAvailability,
  AdPlacementId,
  attemptRecordAdOpen,
  getAdAvailability,
  getValidatedAdUrl,
} from '../config/ads';
import { CONNECTIVITY_EVENT_NAME, useOnlineStatus } from '../utils/pwa';

interface AdPlacementCardProps {
  placementId: AdPlacementId;
  variant?: 'card' | 'compact';
  customHeadline?: string;
  customDescription?: string;
  className?: string;
}

export const AdPlacementCard: React.FC<AdPlacementCardProps> = ({
  placementId,
  variant = 'card',
  customHeadline,
  customDescription,
  className = '',
}) => {
  const config = AD_PLACEMENTS[placementId];
  const validUrl = getValidatedAdUrl();
  const isOnline = useOnlineStatus();

  const [availability, setAvailability] = useState<AdAvailability>(() =>
    getAdAvailability(placementId)
  );
  const [feedback, setFeedback] = useState<string | null>(null);

  useEffect(() => {
    const sync = () => setAvailability(getAdAvailability(placementId));
    sync();

    window.addEventListener(AD_EVENT_NAME, sync);
    window.addEventListener(CONNECTIVITY_EVENT_NAME, sync);
    window.addEventListener('storage', sync);
    window.addEventListener('online', sync);
    window.addEventListener('offline', sync);

    return () => {
      window.removeEventListener(AD_EVENT_NAME, sync);
      window.removeEventListener(CONNECTIVITY_EVENT_NAME, sync);
      window.removeEventListener('storage', sync);
      window.removeEventListener('online', sync);
      window.removeEventListener('offline', sync);
    };
  }, [placementId, isOnline]);

  // Recheck right after 5-minute cooldown expires without running idle background loops
  useEffect(() => {
    if (availability.reason !== 'cooldown' || availability.cooldownRemainingMs <= 0) return;
    const timer = window.setTimeout(() => {
      setAvailability(getAdAvailability(placementId));
    }, availability.cooldownRemainingMs + 250);
    return () => window.clearTimeout(timer);
  }, [availability.reason, availability.cooldownRemainingMs, placementId]);

  useEffect(() => {
    if (!feedback) return;
    const timer = window.setTimeout(() => setFeedback(null), 5000);
    return () => window.clearTimeout(timer);
  }, [feedback]);

  if (!config || !config.enabled || !validUrl) {
    return null;
  }

  // Requirement 6: Do not show HilltopAds or attempt opening them when offline
  if (!isOnline || availability.reason === 'offline') {
    return null;
  }

  // Hide card cleanly when daily limit (4/day) or 5-min cooldown is active,
  // unless we are displaying a short post-click confirmation message.
  if (
    (availability.reason === 'daily_limit' || availability.reason === 'cooldown') &&
    !feedback
  ) {
    return null;
  }

  const headline = customHeadline ?? config.headline;
  const description = customDescription ?? config.description;

  const handleAdClick = (e: React.MouseEvent<HTMLAnchorElement>) => {
    try {
      const result = attemptRecordAdOpen(placementId);
      setAvailability(result.availability);

      if (!result.ok || !result.url) {
        e.preventDefault();
        setFeedback(result.errorMessage ?? 'تعذّر فتح الرابط الإعلاني حالياً.');
        return;
      }

      setFeedback('تم فتح العرض في تبويب خارجي؛ شكراً لدعمك الاختياري للتطبيق.');
    } catch {
      e.preventDefault();
      setFeedback('تعذّر فتح الرابط حالياً، يرجى المحاولة لاحقاً.');
    }
  };

  if (variant === 'compact') {
    return (
      <div className={`space-y-2 ${className}`}>
        {availability.allowed && (
          <div className="rounded-2xl border border-dashed border-slate-300 dark:border-slate-700 bg-slate-50/90 dark:bg-slate-800/40 px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="text-right space-y-0.5">
              <div className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                إعلان خارجي اختياري
              </div>
              <div className="text-xs sm:text-sm font-bold text-slate-800 dark:text-slate-200">
                {headline}
              </div>
              <p className="text-[11px] text-slate-600 dark:text-slate-400">{description}</p>
            </div>
            <a
              href={validUrl}
              target="_blank"
              rel="noopener noreferrer"
              onClick={handleAdClick}
              className="min-h-[42px] px-4 py-2 rounded-xl border border-indigo-300 dark:border-indigo-700 bg-white dark:bg-slate-900 text-indigo-700 dark:text-indigo-300 text-xs sm:text-sm font-bold hover:bg-indigo-50 dark:hover:bg-indigo-950/40 transition-colors inline-flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0"
            >
              <span>{config.ctaLabel}</span>
              <span aria-hidden="true" className="text-xs">↗</span>
            </a>
          </div>
        )}
        {feedback && (
          <p className="text-xs text-center font-medium text-slate-600 dark:text-slate-300">
            {feedback}
          </p>
        )}
      </div>
    );
  }

  return (
    <aside
      aria-label="مساحة إعلانية اختيارية"
      className={`rounded-3xl border border-dashed border-slate-300 dark:border-slate-700 bg-slate-50/95 dark:bg-slate-900/70 p-4 sm:p-5 space-y-3 ${className}`}
    >
      {availability.allowed && (
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1 text-right">
            <div className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
              مساحة إعلانية اختيارية · تبويب خارجي
            </div>
            <h3 className="text-sm sm:text-base font-bold text-slate-900 dark:text-white">
              {headline}
            </h3>
            <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
              {description}
            </p>
          </div>
          <a
            href={validUrl}
            target="_blank"
            rel="noopener noreferrer"
            onClick={handleAdClick}
            className="min-h-[44px] px-5 py-2.5 rounded-xl bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 text-xs sm:text-sm font-bold hover:opacity-90 transition-opacity inline-flex items-center justify-center gap-2 whitespace-nowrap shrink-0"
          >
            <span>{config.ctaLabel}</span>
            <span aria-hidden="true">↗</span>
          </a>
        </div>
      )}

      {feedback && (
        <div className="rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 px-3.5 py-2.5 text-xs font-medium text-slate-700 dark:text-slate-200 text-center">
          {feedback}
        </div>
      )}
    </aside>
  );
};
