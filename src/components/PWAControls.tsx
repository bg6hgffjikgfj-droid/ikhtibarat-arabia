import React, { useState } from 'react';
import {
  useConnectivityMonitor,
  usePWAInstall,
  useServiceWorkerCacheStatus,
} from '../utils/pwa';

export const PWAInstallButton: React.FC<{ variant?: 'compact' | 'full' }> = ({
  variant = 'compact',
}) => {
  const { isInstallable, isInstalled, isIOS, isAndroid, isInAppBrowser, install } =
    usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);

  if (isInstalled) {
    return null;
  }

  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={install}
        className={`${
          variant === 'full' ? 'w-full min-h-[48px] px-5 py-2.5' : 'min-h-[40px] px-3.5 py-1.5'
        } rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs sm:text-sm font-bold transition-colors cursor-pointer whitespace-nowrap inline-flex items-center justify-center gap-2`}
      >
        <svg viewBox="0 0 24 24" fill="none" className="w-4 h-4 shrink-0" aria-hidden="true">
          <path
            d="M12 3V15M12 15L7 10M12 15L17 10M4 17V19C4 20.1 4.9 21 6 21H18C19.1 21 20 20.1 20 19V17"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
        <span>تثبيت التطبيق على الهاتف</span>
      </button>
    );
  }

  if (isIOS || isAndroid || isInAppBrowser || variant === 'full') {
    const buttonLabel = isIOS
      ? 'تثبيت على iOS'
      : isAndroid
      ? 'تثبيت على Android'
      : 'طريقة التثبيت';

    return (
      <>
        <button
          type="button"
          onClick={() => setShowGuide(true)}
          className={`${
            variant === 'full' ? 'w-full min-h-[48px] px-5 py-2.5' : 'min-h-[40px] px-3.5 py-1.5'
          } rounded-xl border border-indigo-300 dark:border-indigo-700 text-indigo-700 dark:text-indigo-300 text-xs sm:text-sm font-bold hover:bg-indigo-50 dark:hover:bg-indigo-950/40 transition-colors cursor-pointer whitespace-nowrap`}
        >
          {buttonLabel}
        </button>

        {showGuide && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4">
            <div className="w-full max-w-sm rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 shadow-xl space-y-4 animate-pop-in">
              <h3 className="text-lg font-bold text-slate-900 dark:text-white">
                {isIOS
                  ? 'تثبيت «اختبارات عربية» على iPhone وiPad'
                  : 'تثبيت «اختبارات عربية» على هاتف Android'}
              </h3>

              {isInAppBrowser && (
                <div className="p-3 rounded-2xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 text-xs text-amber-900 dark:text-amber-200 leading-relaxed">
                  يبدو أنك تفتح التطبيق داخل متصفح فيسبوك أو تطبيق مراسلة. افتح الرابط أولاً في متصفح {isIOS ? 'Safari' : 'Chrome'} من قائمة النقاط (⋮) لتفعيل التثبيت الفوري والعمل دون إنترنت.
                </div>
              )}

              {isIOS ? (
                <ol className="space-y-2 text-sm text-slate-600 dark:text-slate-300 list-decimal list-inside leading-relaxed">
                  <li>اضغط على زر المشاركة (Share) في شريط متصفح Safari.</li>
                  <li>اختر «إضافة إلى الشاشة الرئيسية» (Add to Home Screen).</li>
                  <li>اضغط «إضافة» لتثبيت التطبيق واللعب لاحقاً دون إنترنت.</li>
                </ol>
              ) : (
                <ol className="space-y-2 text-sm text-slate-600 dark:text-slate-300 list-decimal list-inside leading-relaxed">
                  <li>افتح قائمة المتصفح (⋮) في أعلى متصفح Google Chrome.</li>
                  <li>اختر «تثبيت التطبيق» (Install app) أو «الإضافة إلى الشاشة الرئيسية».</li>
                  <li>سيظهر التطبيق بأيقونته الخاصة على هاتفك ويعمل حتى دون اتصال بالإنترنت.</li>
                </ol>
              )}

              <button
                type="button"
                onClick={() => setShowGuide(false)}
                className="w-full min-h-[46px] rounded-2xl bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 font-bold text-sm cursor-pointer"
              >
                فهمت
              </button>
            </div>
          </div>
        )}
      </>
    );
  }

  return null;
};

export const ConnectionStatusPanel: React.FC = () => {
  const { isOnline, isChecking, lastCheckedAt, checkNow } = useConnectivityMonitor();
  const { swSupported, isCachedReady, cachedFileCount } = useServiceWorkerCacheStatus();

  const lastCheckedText = lastCheckedAt
    ? new Date(lastCheckedAt).toLocaleTimeString('ar-EG', {
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
      })
    : 'الآن';

  return (
    <div className="rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 sm:p-6 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <span
            className={`w-3.5 h-3.5 rounded-full shrink-0 ${
              isChecking
                ? 'bg-sky-500 animate-pulse'
                : isOnline
                ? 'bg-emerald-500'
                : 'bg-amber-500'
            }`}
            aria-hidden="true"
          />
          <div>
            <h2 className="text-base sm:text-lg font-bold text-slate-900 dark:text-white">
              حالة الاتصال بالإنترنت والعمل دون اتصال
            </h2>
            <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400">
              {isChecking
                ? 'جارٍ التحقق من توفر الاتصال بالإنترنت دون تعطيل التطبيق...'
                : isOnline
                ? 'متصل بالإنترنت — جميع الميزات والروابط الاختيارية متاحة.'
                : 'وضع عدم الاتصال (Offline-First) — الاختبارات والنتائج والتقدم تعمل بالكامل محلياً.'}
            </p>
          </div>
        </div>

        <button
          type="button"
          disabled={isChecking}
          onClick={() => void checkNow()}
          className="min-h-[42px] px-4 py-2 rounded-xl border border-slate-300 dark:border-slate-700 text-xs sm:text-sm font-bold text-slate-800 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-60 transition-colors cursor-pointer whitespace-nowrap"
        >
          {isChecking ? 'جارٍ الفحص...' : 'تحقق من الاتصال'}
        </button>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs sm:text-sm">
        <div className="rounded-2xl bg-slate-50 dark:bg-slate-800/70 p-3.5 border border-slate-200/70 dark:border-slate-700/60">
          <div className="text-slate-500 dark:text-slate-400">الشبكة الحالية</div>
          <div
            className={`font-bold mt-1 ${
              isOnline
                ? 'text-emerald-700 dark:text-emerald-400'
                : 'text-amber-700 dark:text-amber-400'
            }`}
          >
            {isOnline ? 'متصل (أونلاين)' : 'غير متصل (أوفلاين)'}
          </div>
        </div>

        <div className="rounded-2xl bg-slate-50 dark:bg-slate-800/70 p-3.5 border border-slate-200/70 dark:border-slate-700/60">
          <div className="text-slate-500 dark:text-slate-400">ذاكرة التطبيق (Cache API)</div>
          <div className="font-bold mt-1 text-slate-900 dark:text-white tabular-nums">
            {!swSupported
              ? 'غير مدعوم في هذا الوضع'
              : isCachedReady
              ? cachedFileCount > 0
                ? `جاهز (${cachedFileCount} ملف مخزن)`
                : 'جاهز للعمل دون إنترنت'
              : 'يتم التجهيز...'}
          </div>
        </div>

        <div className="rounded-2xl bg-slate-50 dark:bg-slate-800/70 p-3.5 border border-slate-200/70 dark:border-slate-700/60">
          <div className="text-slate-500 dark:text-slate-400">آخر فحص للاتصال</div>
          <div className="font-bold mt-1 text-slate-900 dark:text-white tabular-nums" dir="ltr">
            {lastCheckedText}
          </div>
        </div>
      </div>
    </div>
  );
};

export const OfflineStatusBanner: React.FC = () => {
  const { isOnline, isChecking, justReconnected, checkNow } = useConnectivityMonitor();
  const { isCachedReady, updateAvailable, applyUpdate } = useServiceWorkerCacheStatus();
  const [showStatusModal, setShowStatusModal] = useState(false);

  return (
    <>
      {updateAvailable && (
        <div className="bg-indigo-600 text-white text-xs sm:text-sm py-2 px-4 flex flex-wrap items-center justify-center gap-3">
          <span>يتوفر تحديث جديد لتطبيق «اختبارات عربية» (بياناتك محفوظة).</span>
          <button
            type="button"
            onClick={applyUpdate}
            className="px-3 py-1 rounded-lg bg-white text-indigo-700 font-bold text-xs cursor-pointer"
          >
            تحديث الآن
          </button>
        </div>
      )}

      {!isOnline && (
        <div
          role="status"
          className="bg-amber-600 text-white text-xs sm:text-sm py-2 px-4 flex flex-wrap items-center justify-center gap-3 font-medium"
        >
          <span>
            {isCachedReady
              ? 'أنت تعمل الآن دون اتصال بالإنترنت — جميع الاختبارات والنتائج تعمل من الذاكرة المحلية.'
              : 'أنت غير متصل بالإنترنت؛ افتح التطبيق مرة واحدة متصلاً ليتم حفظ الملفات بالكامل.'}
          </span>
          <button
            type="button"
            onClick={() => setShowStatusModal(true)}
            className="px-3 py-1 rounded-lg bg-white/95 text-amber-900 font-bold text-xs cursor-pointer hover:bg-white"
          >
            حالة الاتصال
          </button>
        </div>
      )}

      {isOnline && justReconnected && (
        <div
          role="status"
          className="bg-emerald-600 text-white text-xs sm:text-sm py-2 px-4 flex flex-wrap items-center justify-center gap-3 font-medium animate-pop-in"
        >
          <span>تم التحقق من عودة الاتصال بالإنترنت بنجاح — جميع الميزات متصلّة الآن.</span>
          <button
            type="button"
            onClick={() => setShowStatusModal(true)}
            className="px-3 py-1 rounded-lg bg-white/95 text-emerald-900 font-bold text-xs cursor-pointer hover:bg-white"
          >
            التفاصيل
          </button>
        </div>
      )}

      {showStatusModal && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4"
        >
          <div className="w-full max-w-md rounded-3xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 p-4 sm:p-5 shadow-xl space-y-4 animate-pop-in">
            <ConnectionStatusPanel />
            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                disabled={isChecking}
                onClick={() => void checkNow()}
                className="min-h-[42px] px-4 py-2 rounded-xl bg-indigo-600 text-white text-xs sm:text-sm font-bold cursor-pointer disabled:opacity-60"
              >
                {isChecking ? 'جارٍ التحقق...' : 'إعادة الفحص'}
              </button>
              <button
                type="button"
                onClick={() => setShowStatusModal(false)}
                className="min-h-[42px] px-4 py-2 rounded-xl bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 text-xs sm:text-sm font-bold cursor-pointer"
              >
                إغلاق
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
