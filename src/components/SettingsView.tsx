import React, { useState } from 'react';
import { PERSONALITY_QUIZZES } from '../data/personality';
import { ALL_OBJECTIVE_QUESTIONS } from '../data/questions';
import { AppSettings, ThemeMode, UserProgressData } from '../types/quiz';
import { ConnectionStatusPanel, PWAInstallButton } from './PWAControls';
import { UserAvatarSvg } from './SvgIcons';

interface SettingsViewProps {
  userData: UserProgressData;
  onUpdateProfile: (displayName: string, avatarId: number) => void;
  onUpdateSettings: (partial: Partial<AppSettings>) => void;
  onResetAllData: () => void;
  onGoHome: () => void;
}

type InfoModalType = 'about' | 'privacy' | 'guide' | null;

export const SettingsView: React.FC<SettingsViewProps> = ({
  userData,
  onUpdateProfile,
  onUpdateSettings,
  onResetAllData,
  onGoHome,
}) => {
  const [nameInput, setNameInput] = useState(userData.profile.displayName);
  const [selectedAvatar, setSelectedAvatar] = useState(userData.profile.avatarId);
  const [savedNotice, setSavedNotice] = useState<string | null>(null);
  const [confirmResetOpen, setConfirmResetOpen] = useState(false);
  const [activeModal, setActiveModal] = useState<InfoModalType>(null);

  const totalPersonalityQuestions = PERSONALITY_QUIZZES.reduce(
    (sum, q) => sum + q.questions.length,
    0
  );

  const handleSaveProfile = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = nameInput.trim() || 'مشارك عربي';
    onUpdateProfile(cleaned, selectedAvatar);
    setNameInput(cleaned);
    setSavedNotice('تم حفظ بيانات الملف الشخصي محلياً على جهازك.');
    window.setTimeout(() => setSavedNotice(null), 3000);
  };

  const handleThemeSelect = (theme: ThemeMode) => {
    onUpdateSettings({ theme });
  };

  return (
    <div className="max-w-3xl mx-auto space-y-6 animate-pop-in">
      <div className="flex items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-slate-900 dark:text-white">
            الملف الشخصي والإعدادات
          </h1>
          <p className="text-sm sm:text-base text-slate-600 dark:text-slate-300 mt-1">
            تحفظ جميع تفضيلاتك ونتائجك محلياً في المتصفح دون الحاجة لحساب خارجي.
          </p>
        </div>
        <button
          type="button"
          onClick={onGoHome}
          className="min-h-[44px] px-5 py-2 rounded-xl border border-slate-300 dark:border-slate-700 text-sm font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer whitespace-nowrap"
        >
          الرئيسية
        </button>
      </div>

      {/* Profile Form */}
      <form
        onSubmit={handleSaveProfile}
        className="rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 space-y-5"
      >
        <h2 className="text-lg font-bold text-slate-900 dark:text-white">
          هوية اللاعب الشخصية
        </h2>

        <div>
          <label
            htmlFor="display-name-input"
            className="block text-sm font-semibold text-slate-700 dark:text-slate-300 mb-2"
          >
            الاسم المعروض
          </label>
          <input
            id="display-name-input"
            type="text"
            maxLength={32}
            value={nameInput}
            onChange={(e) => setNameInput(e.target.value)}
            placeholder="أدخل اسمك أو لقبك"
            className="w-full min-h-[48px] px-4 py-2.5 rounded-2xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white text-base focus:outline-none focus:ring-2 focus:ring-indigo-500"
          />
        </div>

        <div>
          <div className="text-sm font-semibold text-slate-700 dark:text-slate-300 mb-3">
            اختر الصورة الرمزية
          </div>
          <div className="grid grid-cols-3 sm:grid-cols-6 gap-3">
            {[1, 2, 3, 4, 5, 6].map((avatarId) => {
              const active = selectedAvatar === avatarId;
              return (
                <button
                  key={avatarId}
                  type="button"
                  onClick={() => setSelectedAvatar(avatarId)}
                  aria-label={`اختيار الصورة الرمزية رقم ${avatarId}`}
                  className={`p-2 rounded-2xl border-2 flex items-center justify-center transition-all cursor-pointer ${
                    active
                      ? 'border-indigo-600 bg-indigo-50 dark:bg-indigo-950/40 scale-[1.03]'
                      : 'border-slate-200 dark:border-slate-700 hover:border-slate-300 dark:hover:border-slate-600'
                  }`}
                >
                  <UserAvatarSvg avatarId={avatarId} className="w-12 h-12" />
                </button>
              );
            })}
          </div>
        </div>

        {savedNotice && (
          <div className="p-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 text-emerald-800 dark:text-emerald-200 text-sm font-medium">
            {savedNotice}
          </div>
        )}

        <button
          type="submit"
          className="min-h-[48px] px-6 py-2.5 rounded-2xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-sm sm:text-base transition-colors cursor-pointer"
        >
          حفظ الملف الشخصي
        </button>
      </form>

      {/* Preferences: Theme, Sound, Vibration, Auto-advance */}
      <div className="rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 space-y-5">
        <h2 className="text-lg font-bold text-slate-900 dark:text-white">
          تفضيلات المظهر واللعب
        </h2>

        {/* Theme Switcher */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-slate-200 dark:border-slate-800">
          <div>
            <div className="font-semibold text-slate-900 dark:text-white text-sm sm:text-base">
              مظهر التطبيق
            </div>
            <div className="text-xs sm:text-sm text-slate-500 dark:text-slate-400">
              اختر بين الوضع النهاري المشرق أو الوضع الليلي المريح للعين.
            </div>
          </div>
          <div className="inline-flex p-1 rounded-2xl bg-slate-100 dark:bg-slate-800 shrink-0 self-start sm:self-auto">
            <button
              type="button"
              onClick={() => handleThemeSelect('light')}
              className={`min-h-[40px] px-4 py-1.5 rounded-xl text-sm font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                userData.settings.theme === 'light'
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 dark:text-slate-300'
              }`}
            >
              الوضع النهاري
            </button>
            <button
              type="button"
              onClick={() => handleThemeSelect('dark')}
              className={`min-h-[40px] px-4 py-1.5 rounded-xl text-sm font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                userData.settings.theme === 'dark'
                  ? 'bg-slate-900 text-white shadow-sm'
                  : 'text-slate-600 dark:text-slate-300'
              }`}
            >
              الوضع الليلي
            </button>
          </div>
        </div>

        {/* Sound Effects Toggle */}
        <div className="flex items-center justify-between gap-4 pb-4 border-b border-slate-200 dark:border-slate-800">
          <div>
            <div className="font-semibold text-slate-900 dark:text-white text-sm sm:text-base">
              المؤثرات الصوتية
            </div>
            <div className="text-xs sm:text-sm text-slate-500 dark:text-slate-400">
              تشغيل نغمات خفيفة عند الإجابة الصحيحة أو الخاطئة أو إنهاء الاختبار.
            </div>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={userData.settings.soundEnabled}
            onClick={() =>
              onUpdateSettings({ soundEnabled: !userData.settings.soundEnabled })
            }
            className={`min-h-[44px] min-w-[78px] px-4 rounded-2xl text-sm font-bold transition-colors cursor-pointer whitespace-nowrap ${
              userData.settings.soundEnabled
                ? 'bg-emerald-600 text-white'
                : 'bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-300'
            }`}
          >
            {userData.settings.soundEnabled ? 'مفعّل' : 'مكتوم'}
          </button>
        </div>

        {/* Vibration / Haptics Toggle */}
        <div className="flex items-center justify-between gap-4 pb-4 border-b border-slate-200 dark:border-slate-800">
          <div>
            <div className="font-semibold text-slate-900 dark:text-white text-sm sm:text-base">
              الاهتزاز التفاعلي
            </div>
            <div className="text-xs sm:text-sm text-slate-500 dark:text-slate-400">
              تفعيل اهتزاز خفيف على الهواتف الداعمة عند اختيار الإجابات والترقية.
            </div>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={userData.settings.vibrationEnabled}
            onClick={() =>
              onUpdateSettings({ vibrationEnabled: !userData.settings.vibrationEnabled })
            }
            className={`min-h-[44px] min-w-[78px] px-4 rounded-2xl text-sm font-bold transition-colors cursor-pointer whitespace-nowrap ${
              userData.settings.vibrationEnabled
                ? 'bg-emerald-600 text-white'
                : 'bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-300'
            }`}
          >
            {userData.settings.vibrationEnabled ? 'مفعّل' : 'متوقف'}
          </button>
        </div>

        {/* Auto-advance Toggle */}
        <div className="flex items-center justify-between gap-4">
          <div>
            <div className="font-semibold text-slate-900 dark:text-white text-sm sm:text-base">
              الانتقال التلقائي للسؤال التالي
            </div>
            <div className="text-xs sm:text-sm text-slate-500 dark:text-slate-400">
              الانتقال تلقائياً بعد 1.5 ثانية من عرض المعلومة التوضيحية.
            </div>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={userData.settings.autoAdvance}
            onClick={() =>
              onUpdateSettings({ autoAdvance: !userData.settings.autoAdvance })
            }
            className={`min-h-[44px] min-w-[78px] px-4 rounded-2xl text-sm font-bold transition-colors cursor-pointer whitespace-nowrap ${
              userData.settings.autoAdvance
                ? 'bg-indigo-600 text-white'
                : 'bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-300'
            }`}
          >
            {userData.settings.autoAdvance ? 'مفعّل' : 'يدوي'}
          </button>
        </div>
      </div>

      {/* Connectivity & Offline-First Status Screen */}
      <ConnectionStatusPanel />

      {/* App Info, Privacy Policy, How-to-Use & PWA Install */}
      <div className="rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-bold text-slate-900 dark:text-white">
              حول التطبيق والخصوصية
            </h2>
            <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-0.5">
              تعرّف على طريقة اللعب، ومعلومات التطبيق، وسياسة الخصوصية المحلية.
            </p>
          </div>
          <PWAInstallButton />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <button
            type="button"
            onClick={() => setActiveModal('guide')}
            className="min-h-[48px] px-4 py-3 rounded-2xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white font-semibold text-sm hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
          >
            طريقة الاستخدام
          </button>
          <button
            type="button"
            onClick={() => setActiveModal('privacy')}
            className="min-h-[48px] px-4 py-3 rounded-2xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white font-semibold text-sm hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
          >
            سياسة الخصوصية
          </button>
          <button
            type="button"
            onClick={() => setActiveModal('about')}
            className="min-h-[48px] px-4 py-3 rounded-2xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white font-semibold text-sm hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
          >
            معلومات التطبيق
          </button>
        </div>
      </div>

      {/* Data Reset Section (Strict 2-step confirmation) */}
      <div className="rounded-3xl bg-white dark:bg-slate-900 border border-rose-200 dark:border-rose-900/50 p-6">
        <h2 className="text-lg font-bold text-slate-900 dark:text-white mb-1">
          إدارة البيانات المحلية
        </h2>
        <p className="text-sm text-slate-600 dark:text-slate-400 mb-4">
          إصدار بنية البيانات الحالي: v{userData.version}. يتم حفظ تقدمك في متصفحك فقط، ولا تُرفع أي بيانات لخوادم خارجية.
        </p>

        {!confirmResetOpen ? (
          <button
            type="button"
            onClick={() => setConfirmResetOpen(true)}
            className="min-h-[44px] px-5 py-2.5 rounded-2xl border border-rose-300 dark:border-rose-800 text-rose-700 dark:text-rose-300 font-semibold text-sm hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-colors cursor-pointer"
          >
            إعادة ضبط بيانات المستخدم
          </button>
        ) : (
          <div className="p-4 rounded-2xl bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-900 space-y-3">
            <p className="text-sm font-semibold text-rose-900 dark:text-rose-200 leading-relaxed">
              تأكيد إعادة الضبط: سيتم حذف نتائجك ونقاط الخبرة (XP) والإحصائيات والشارات وسجل التحديات المحفوظ محلياً على هذا الجهاز، بينما تبقى ملفات التطبيق وبنك الأسئلة كاملة دون تغيير. هل تريد المتابعة؟
            </p>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => {
                  onResetAllData();
                  setConfirmResetOpen(false);
                }}
                className="min-h-[42px] px-4 py-2 rounded-xl bg-rose-600 text-white font-bold text-sm hover:bg-rose-700 cursor-pointer"
              >
                نعم، احذف التقدم المحلي
              </button>
              <button
                type="button"
                onClick={() => setConfirmResetOpen(false)}
                className="min-h-[42px] px-4 py-2 rounded-xl border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 font-semibold text-sm cursor-pointer"
              >
                إلغاء
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Modals: Privacy Policy, App Info, How-to-Use */}
      {activeModal && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4"
        >
          <div className="w-full max-w-lg max-h-[85vh] overflow-y-auto rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 sm:p-7 shadow-xl space-y-4 animate-pop-in">
            <div className="flex items-center justify-between gap-3 pb-3 border-b border-slate-200 dark:border-slate-800">
              <h3 className="text-xl font-bold text-slate-900 dark:text-white">
                {activeModal === 'privacy'
                  ? 'سياسة الخصوصية'
                  : activeModal === 'about'
                  ? 'معلومات التطبيق'
                  : 'طريقة الاستخدام'}
              </h3>
              <button
                type="button"
                onClick={() => setActiveModal(null)}
                className="px-3 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 text-xs font-bold cursor-pointer"
              >
                إغلاق
              </button>
            </div>

            {activeModal === 'privacy' && (
              <div className="space-y-3 text-sm text-slate-700 dark:text-slate-300 leading-relaxed">
                <p>
                  نحترم خصوصيتك بالكامل في تطبيق <strong>اختبارات عربية</strong>. إليك آلية التعامل مع بياناتك:
                </p>
                <ul className="list-disc list-inside space-y-2">
                  <li>يعمل التطبيق محلياً بالكامل داخل متصفحك دون اشتراط إنشاء حساب أو تسجيل دخول.</li>
                  <li>لا يستخدم التطبيق Firebase أو أي قاعدة بيانات سحابية، ولا يرسل نتائج اختباراتك إلى أي خادم.</li>
                  <li>يُحفظ تقدمك، ونقاط الخبرة، والشارات، والإعدادات على جهازك عبر التخزين المحلي (localStorage).</li>
                  <li>عند استخدام ميزة «تحدَّ صديقاً»، تُضمّن بيانات النتيجة التي تختار مشاركتها داخل رابط التحدي نفسه (بعد علامة #).</li>
                  <li>قد يؤدي مسح بيانات المتصفح أو ذاكرة المواقع إلى فقدان التقدم المحفوظ محلياً.</li>
                  <li>قد يعرض التطبيق أزراراً إعلانية اختيارية (HilltopAds Direct Link) لا تفتح تلقائياً ولا تقاطع الأسئلة، وتفتح فقط عند نقرك لتوجيهك في تبويب خارجي، مع حفظ عداد الزيارات اليومية (حد أقصى 4) وفترة الانتظار (5 دقائق) محلياً على جهازك.</li>
                </ul>
              </div>
            )}

            {activeModal === 'about' && (
              <div className="space-y-3 text-sm text-slate-700 dark:text-slate-300 leading-relaxed">
                <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/70 space-y-1.5">
                  <div>
                    <strong>الاسم:</strong> اختبارات عربية
                  </div>
                  <div>
                    <strong>الشعار:</strong> اختبر معلوماتك، اكتشف شخصيتك، وتحدَّ أصدقاءك!
                  </div>
                  <div>
                    <strong>إصدار البنية:</strong> 3.0 (تطبيق ويب تقدمي قابل للتثبيت PWA)
                  </div>
                  <div>
                    <strong>محتوى الأسئلة:</strong> {ALL_OBJECTIVE_QUESTIONS.length} سؤالاً موضوعياً و{PERSONALITY_QUIZZES.length} اختبارات شخصية ({totalPersonalityQuestions} سؤال شخصية).
                  </div>
                </div>
                <p>
                  مصمم ليعمل بسرعة وخفة على الهواتف والأجهزة اللوحية وأجهزة الكمبيوتر، مع دعم كامل للغة العربية (RTL) والوضعين النهاري والليلي والعمل دون إنترنت بعد التحميل الأول.
                </p>
              </div>
            )}

            {activeModal === 'guide' && (
              <div className="space-y-3 text-sm text-slate-700 dark:text-slate-300 leading-relaxed">
                <ul className="list-disc list-inside space-y-2">
                  <li><strong>الأقسام الستة:</strong> اختبار اليوم (10 أسئلة متجددة يومياً بتوقيت UTC)، لهجتك من وين، اختبارات الشخصية الثمانية، المعلومات العامة العربية، كرة القدم، وتحدي السرعة.</li>
                  <li><strong>المؤقت والنقاط:</strong> في الاختبارات العادية لديك 15 ثانية لكل سؤال، وتمنحك الإجابة الصحيحة 10 نقاط + نقاط سرعة + مضاعف Combo للإجابات المتتالية.</li>
                  <li><strong>وسائل المساعدة:</strong> في كل جولة عادية يمكنك استخدام حذف إجابتين، أو تخطي السؤال، أو إضافة 10 ثوانٍ مرة واحدة لكل وسيلة.</li>
                  <li><strong>تحدي السرعة:</strong> 60 ثانية سريعة؛ كل إجابة صحيحة تضيف +2 ثانية لوقتك.</li>
                  <li><strong>المشاركة والتحدي:</strong> بعد إنهاء أي جولة يمكنك توليد بطاقة صورة PNG ومشاركتها، أو إنشاء رابط «تحدَّ صديقاً» ليلعب صديقك نفس الأسئلة وتقارنا النتائج.</li>
                </ul>
              </div>
            )}

            <button
              type="button"
              onClick={() => setActiveModal(null)}
              className="w-full min-h-[46px] rounded-2xl bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 font-bold text-sm cursor-pointer"
            >
              إغلاق النافذة
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
