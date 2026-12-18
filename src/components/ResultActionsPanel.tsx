import React, { useEffect, useState } from 'react';
import { AD_RULES } from '../config/ads';
import { FriendChallengePayload } from '../types/quiz';
import { buildChallengeUrl } from '../utils/challenge';
import {
  generateResultShareCardBlob,
  ShareCardOptions,
  triggerPngDownload,
} from '../utils/shareCard';
import { AdPlacementCard } from './AdPlacementCard';

interface ResultActionsPanelProps {
  shareCardOptions: ShareCardOptions;
  shareTextFallback: string;
  challengePayload?: FriendChallengePayload | null;
  completedQuizzesCount?: number;
}

export const ResultActionsPanel: React.FC<ResultActionsPanelProps> = ({
  shareCardOptions,
  shareTextFallback,
  challengePayload,
  completedQuizzesCount = 0,
}) => {
  const [imageBlob, setImageBlob] = useState<Blob | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [canvasError, setCanvasError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [challengeUrl, setChallengeUrl] = useState<string | null>(null);

  const isThreeQuizMilestone =
    completedQuizzesCount > 0 &&
    completedQuizzesCount % AD_RULES.milestoneQuizInterval === 0;

  useEffect(() => {
    let active = true;
    let createdUrl: string | null = null;

    generateResultShareCardBlob(shareCardOptions)
      .then((blob) => {
        if (!active) return;
        setImageBlob(blob);
        createdUrl = URL.createObjectURL(blob);
        setPreviewUrl(createdUrl);
        setCanvasError(null);
      })
      .catch(() => {
        if (!active) return;
        setCanvasError('تعذّر توليد بطاقة الصورة على هذا المتصفح، يمكنك استخدام النسخ النصي.');
      });

    return () => {
      active = false;
      if (createdUrl) {
        URL.revokeObjectURL(createdUrl);
      }
    };
  }, [
    shareCardOptions.quizTitle,
    shareCardOptions.resultHeadline,
    shareCardOptions.scoreDetail,
    shareCardOptions.accuracyPercent,
    shareCardOptions.userTitle,
    shareCardOptions.totalPoints,
  ]);

  const showTempFeedback = (msg: string) => {
    setFeedback(msg);
    window.setTimeout(() => setFeedback(null), 4000);
  };

  const handleShareImage = async () => {
    let blob = imageBlob;
    if (!blob) {
      try {
        blob = await generateResultShareCardBlob(shareCardOptions);
        setImageBlob(blob);
      } catch {
        showTempFeedback('تعذّر إنشاء صورة البطاقة؛ جرّب نسخ النتيجة النصية.');
        return;
      }
    }

    try {
      const file = new File([blob], 'arabic-quiz-result.png', { type: 'image/png' });
      const navWithShare = navigator as Navigator & {
        canShare?: (data?: ShareData) => boolean;
      };
      if (
        typeof navigator !== 'undefined' &&
        typeof navigator.share === 'function' &&
        typeof navWithShare.canShare === 'function' &&
        navWithShare.canShare({ files: [file] })
      ) {
        await navigator.share({
          title: 'اختبارات عربية',
          text: shareTextFallback,
          files: [file],
        });
        showTempFeedback('تمت مشاركة بطاقة النتيجة بنجاح.');
        return;
      }
    } catch {
      // User cancelled or file share unsupported; fallback to download below
    }

    try {
      triggerPngDownload(blob, 'arabic-quiz-result.png');
      showTempFeedback('تم تنزيل بطاقة النتيجة كصورة PNG لعدم دعم مشاركة الملفات مباشرة.');
    } catch {
      showTempFeedback('تعذّر تنزيل الصورة؛ يمكنك نسخ النتيجة النصية.');
    }
  };

  const handleDownloadImage = async () => {
    try {
      const blob = imageBlob ?? (await generateResultShareCardBlob(shareCardOptions));
      triggerPngDownload(blob, 'arabic-quiz-result.png');
      showTempFeedback('تم تنزيل بطاقة النتيجة بصيغة PNG على جهازك.');
    } catch {
      showTempFeedback('تعذّر تنزيل الصورة على هذا المتصفح.');
    }
  };

  const handleCopyText = async () => {
    try {
      if (typeof navigator !== 'undefined' && navigator.share && !imageBlob) {
        await navigator.share({ title: 'اختبارات عربية', text: shareTextFallback });
        showTempFeedback('تمت مشاركة النتيجة النصية.');
        return;
      }
      if (typeof navigator !== 'undefined' && navigator.clipboard) {
        await navigator.clipboard.writeText(shareTextFallback);
        showTempFeedback('تم نسخ النتيجة النصية إلى الحافظة.');
        return;
      }
      showTempFeedback('النسخ التلقائي غير مدعوم؛ يمكنك تحديد النص ونسخه.');
    } catch {
      showTempFeedback('يمكنك نسخ النتيجة النصية ومشاركتها مع أصدقائك.');
    }
  };

  const handleCreateChallengeLink = async () => {
    if (!challengePayload) return;
    const url = buildChallengeUrl(challengePayload);
    setChallengeUrl(url);

    try {
      if (typeof navigator !== 'undefined' && navigator.share) {
        await navigator.share({
          title: `تحدي اختبارات عربية: ${challengePayload.qt}`,
          text: `حققت ${challengePayload.sc}/${challengePayload.tot} (${challengePayload.pct}%) في «${challengePayload.qt}». هل تستطيع التفوق علي؟`,
          url,
        });
        showTempFeedback('تم إنشاء رابط التحدي ومشاركته.');
        return;
      }
      if (typeof navigator !== 'undefined' && navigator.clipboard) {
        await navigator.clipboard.writeText(url);
        showTempFeedback('تم إنشاء رابط التحدي ونسخه إلى الحافظة.');
        return;
      }
      showTempFeedback('تم إنشاء رابط التحدي أسفله؛ انسخه وأرسله لصديقك.');
    } catch {
      showTempFeedback('تم إنشاء رابط التحدي أسفله؛ يمكنك نسخه وإرساله لصديقك.');
    }
  };

  const handleCopyChallengeUrl = async () => {
    if (!challengeUrl) return;
    try {
      if (typeof navigator !== 'undefined' && navigator.clipboard) {
        await navigator.clipboard.writeText(challengeUrl);
        showTempFeedback('تم نسخ رابط التحدي بنجاح.');
      }
    } catch {
      showTempFeedback('يرجى تحديد الرابط أعلاه ونسخه يدوياً.');
    }
  };

  return (
    <div className="space-y-5 pt-4 border-t border-slate-200 dark:border-slate-800">
      {/* Canvas Image Card Preview + Share / Download / Copy / Friend Challenge */}
      <div className="rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-700/70 p-4 sm:p-5 space-y-4">
        <div className="flex flex-col md:flex-row items-center gap-4">
          {previewUrl && (
            <img
              src={previewUrl}
              alt="معاينة بطاقة مشاركة النتيجة"
              className="w-32 sm:w-36 rounded-xl border border-slate-200 dark:border-slate-700 shadow-sm shrink-0"
            />
          )}
          <div className="flex-1 space-y-3 text-center md:text-right">
            <div>
              <h2 className="text-base font-bold text-slate-900 dark:text-white">
                مشاركة النتيجة وتحدي الأصدقاء
              </h2>
              <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 mt-0.5">
                صدّر بطاقة نتيجتك كصورة عالية الجودة أو أنشئ رابط تحدٍ مباشر بنفس الأسئلة دون الحاجة لخادم.
              </p>
              {canvasError && (
                <p className="text-xs text-rose-600 dark:text-rose-400 mt-1">{canvasError}</p>
              )}
            </div>

            <div className="flex flex-wrap items-center justify-center md:justify-start gap-2.5">
              <button
                type="button"
                onClick={handleShareImage}
                className="min-h-[44px] px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-xs sm:text-sm transition-colors cursor-pointer whitespace-nowrap"
              >
                مشاركة النتيجة كصورة
              </button>

              <button
                type="button"
                onClick={handleDownloadImage}
                className="min-h-[44px] px-4 py-2 rounded-xl bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 font-semibold text-xs sm:text-sm hover:opacity-90 transition-opacity cursor-pointer whitespace-nowrap"
              >
                تنزيل الصورة (PNG)
              </button>

              <button
                type="button"
                onClick={handleCopyText}
                className="min-h-[44px] px-4 py-2 rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 font-semibold text-xs sm:text-sm hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer whitespace-nowrap"
              >
                نسخ النتيجة النصية
              </button>

              {challengePayload && (
                <button
                  type="button"
                  onClick={handleCreateChallengeLink}
                  className="min-h-[44px] px-4 py-2 rounded-xl bg-gradient-to-l from-amber-500 to-orange-600 text-white font-bold text-xs sm:text-sm hover:opacity-95 transition-opacity cursor-pointer whitespace-nowrap"
                >
                  تحدَّ صديقاً
                </button>
              )}
            </div>
          </div>
        </div>

        {/* Generated Friend Challenge Link Box */}
        {challengeUrl && (
          <div className="p-3.5 rounded-xl bg-white dark:bg-slate-900 border border-amber-300 dark:border-amber-800/80 space-y-2 animate-pop-in">
            <div className="flex items-center justify-between gap-2 text-xs font-semibold text-amber-800 dark:text-amber-300">
              <span>رابط التحدي الخاص بك جاهز:</span>
              <button
                type="button"
                onClick={handleCopyChallengeUrl}
                className="px-3 py-1 rounded-lg bg-amber-100 dark:bg-amber-950/60 hover:bg-amber-200 dark:hover:bg-amber-900/60 text-amber-900 dark:text-amber-200 font-bold cursor-pointer"
              >
                نسخ الرابط
              </button>
            </div>
            <input
              type="text"
              readOnly
              dir="ltr"
              value={challengeUrl}
              onFocus={(e) => e.currentTarget.select()}
              aria-label="رابط تحدي الأصدقاء"
              className="w-full px-3 py-2 rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs text-slate-700 dark:text-slate-300 font-mono"
            />
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              تُضمّن بيانات التحدي داخل الرابط محلياً بعد علامة # دون إرسال أي معلومات شخصية إلى خادم.
            </p>
          </div>
        )}

        {feedback && (
          <div className="p-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 text-emerald-800 dark:text-emerald-200 text-xs sm:text-sm font-medium text-center">
            {feedback}
          </div>
        )}
      </div>

      {/* Optional HilltopAds Direct Link Placement (Button on test completion, or 3-quiz milestone invitation) */}
      {isThreeQuizMilestone ? (
        <AdPlacementCard
          placementId="afterThreeQuizzes"
          variant="card"
          customHeadline={`رائع! أتممت ${completedQuizzesCount} اختبارات بنجاح`}
        />
      ) : (
        <AdPlacementCard placementId="resultButton" variant="compact" />
      )}
    </div>
  );
};
