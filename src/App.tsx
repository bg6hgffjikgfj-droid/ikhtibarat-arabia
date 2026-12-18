import { useEffect, useState } from 'react';
import { AchievementsView } from './components/AchievementsView';
import { ChallengesView } from './components/ChallengesView';
import { ConfettiCanvas } from './components/ConfettiCanvas';
import { HomeView } from './components/HomeView';
import { ObjectiveQuizView } from './components/ObjectiveQuizView';
import { PersonalityView } from './components/PersonalityView';
import { OfflineStatusBanner } from './components/PWAControls';
import { SettingsView } from './components/SettingsView';
import { StatsView } from './components/StatsView';
import { AppBrandLogo } from './components/SvgIcons';
import { ACHIEVEMENTS, DAILY_MISSIONS } from './data/achievements';
import {
  ActiveRoundState,
  AppSettings,
  AppView,
  ChallengeComparisonRecord,
  FriendChallengePayload,
  SectionId,
  ThemeMode,
  UserProgressData,
} from './types/quiz';
import { parseChallengeFragment } from './utils/challenge';
import { getUtcDateString } from './utils/deterministic';
import { markUserAudioInteraction } from './utils/sound';
import {
  applyThemeToDom,
  CompletionRewardSummary,
  createDefaultUserData,
  loadUserData,
  recordChallengeComparison,
  recordObjectiveQuizCompletion,
  recordPersonalityQuizCompletion,
  RecordObjectiveQuizInput,
  saveActiveRoundForSection,
  saveUserData,
} from './utils/storage';

const ACTIVE_VIEW_STORAGE_KEY = 'arabic_quizzes_active_view_v2';

function loadInitialViewState(userData: UserProgressData): {
  view: AppView;
  autoResume: boolean;
  incomingChallenge: FriendChallengePayload | null;
  challengeError: string | null;
} {
  if (typeof window !== 'undefined') {
    const hashParsed = parseChallengeFragment(window.location.hash);
    if (hashParsed.status === 'valid') {
      return {
        view: { name: 'quiz', section: hashParsed.payload.id },
        autoResume: false,
        incomingChallenge: hashParsed.payload,
        challengeError: null,
      };
    }
    if (hashParsed.status === 'error') {
      return {
        view: { name: 'home' },
        autoResume: false,
        incomingChallenge: null,
        challengeError: hashParsed.reason,
      };
    }
  }

  try {
    const raw = localStorage.getItem(ACTIVE_VIEW_STORAGE_KEY);
    if (!raw) {
      return {
        view: { name: 'home' },
        autoResume: false,
        incomingChallenge: null,
        challengeError: null,
      };
    }
    const parsed = JSON.parse(raw) as AppView;
    if (!parsed || typeof parsed !== 'object' || typeof parsed.name !== 'string') {
      return {
        view: { name: 'home' },
        autoResume: false,
        incomingChallenge: null,
        challengeError: null,
      };
    }
    if (parsed.name === 'quiz') {
      const hasSaved = Boolean(userData.activeRounds[parsed.section]);
      return {
        view: parsed,
        autoResume: hasSaved,
        incomingChallenge: null,
        challengeError: null,
      };
    }
    if (
      parsed.name === 'home' ||
      parsed.name === 'personality' ||
      parsed.name === 'stats' ||
      parsed.name === 'achievements' ||
      parsed.name === 'challenges' ||
      parsed.name === 'settings'
    ) {
      return {
        view: parsed,
        autoResume: false,
        incomingChallenge: null,
        challengeError: null,
      };
    }
  } catch {
    // Fallback safely to home
  }
  return {
    view: { name: 'home' },
    autoResume: false,
    incomingChallenge: null,
    challengeError: null,
  };
}

interface RewardToastData {
  id: number;
  levelUp: CompletionRewardSummary['levelUp'];
  badges: string[];
  missions: string[];
}

export default function App() {
  const [userData, setUserData] = useState<UserProgressData>(() => loadUserData());
  const [initialRoute] = useState(() => loadInitialViewState(userData));
  const [view, setView] = useState<AppView>(initialRoute.view);
  const [autoResumeQuiz, setAutoResumeQuiz] = useState<boolean>(initialRoute.autoResume);
  const [incomingChallenge, setIncomingChallenge] = useState<FriendChallengePayload | null>(
    initialRoute.incomingChallenge
  );
  const [challengeError, setChallengeError] = useState<string | null>(initialRoute.challengeError);
  const [rewardToast, setRewardToast] = useState<RewardToastData | null>(null);
  const [confettiKey, setConfettiKey] = useState(0);

  useEffect(() => {
    applyThemeToDom(userData.settings.theme);
  }, [userData.settings.theme]);

  useEffect(() => {
    try {
      localStorage.setItem(ACTIVE_VIEW_STORAGE_KEY, JSON.stringify(view));
    } catch {
      // Ignore storage write errors
    }
  }, [view]);

  useEffect(() => {
    const onHashChange = () => {
      const parsed = parseChallengeFragment(window.location.hash);
      if (parsed.status === 'valid') {
        setChallengeError(null);
        setAutoResumeQuiz(false);
        setIncomingChallenge(parsed.payload);
        setView({ name: 'quiz', section: parsed.payload.id });
      } else if (parsed.status === 'error') {
        setIncomingChallenge(null);
        setChallengeError(parsed.reason);
        setView({ name: 'home' });
      }
    };
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  useEffect(() => {
    const onFirstInteraction = () => {
      markUserAudioInteraction();
    };
    window.addEventListener('pointerdown', onFirstInteraction, { passive: true, once: true });
    window.addEventListener('keydown', onFirstInteraction, { passive: true, once: true });
    return () => {
      window.removeEventListener('pointerdown', onFirstInteraction);
      window.removeEventListener('keydown', onFirstInteraction);
    };
  }, []);

  useEffect(() => {
    if (!rewardToast) return;
    const timer = window.setTimeout(() => {
      setRewardToast(null);
    }, 7000);
    return () => window.clearTimeout(timer);
  }, [rewardToast]);

  const clearChallengeState = () => {
    setIncomingChallenge(null);
    setChallengeError(null);
    if (typeof window !== 'undefined' && window.location.hash.startsWith('#ch=')) {
      window.history.replaceState(
        null,
        '',
        `${window.location.pathname}${window.location.search}`
      );
    }
  };

  const triggerConfetti = () => {
    setConfettiKey((k) => k + 1);
  };

  const showRewardsIfAny = (summary: CompletionRewardSummary) => {
    const badgeTitles = summary.newlyUnlockedBadgeIds
      .map((id) => ACHIEVEMENTS.find((b) => b.id === id)?.title)
      .filter((t): t is string => Boolean(t));
    const missionTitles = summary.newlyCompletedMissionIds
      .map((id) => DAILY_MISSIONS.find((m) => m.id === id)?.title)
      .filter((t): t is string => Boolean(t));

    if (summary.levelUp || badgeTitles.length > 0 || missionTitles.length > 0) {
      setRewardToast({
        id: Date.now(),
        levelUp: summary.levelUp,
        badges: badgeTitles,
        missions: missionTitles,
      });
    }
  };

  const navigate = (nextView: AppView) => {
    markUserAudioInteraction();
    if (nextView.name !== 'quiz') {
      clearChallengeState();
    } else if (incomingChallenge && nextView.section !== incomingChallenge.id) {
      clearChallengeState();
    }
    setAutoResumeQuiz(false);
    setView(nextView);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleToggleTheme = (nextTheme: ThemeMode) => {
    markUserAudioInteraction();
    setUserData((prev) => {
      const updated: UserProgressData = {
        ...prev,
        settings: { ...prev.settings, theme: nextTheme },
      };
      saveUserData(updated);
      return updated;
    });
  };

  const handleToggleSound = () => {
    markUserAudioInteraction();
    setUserData((prev) => {
      const updated: UserProgressData = {
        ...prev,
        settings: { ...prev.settings, soundEnabled: !prev.settings.soundEnabled },
      };
      saveUserData(updated);
      return updated;
    });
  };

  const handleUpdateProfile = (displayName: string, avatarId: number) => {
    setUserData((prev) => {
      const updated: UserProgressData = {
        ...prev,
        profile: { ...prev.profile, displayName, avatarId },
      };
      saveUserData(updated);
      return updated;
    });
  };

  const handleUpdateSettings = (partial: Partial<AppSettings>) => {
    setUserData((prev) => {
      const updated: UserProgressData = {
        ...prev,
        settings: { ...prev.settings, ...partial },
      };
      saveUserData(updated);
      return updated;
    });
  };

  const handleResetAllData = () => {
    setRewardToast(null);
    setUserData((prev) => {
      const todayUtc = getUtcDateString();
      const fresh = createDefaultUserData(prev.settings.theme);
      // Preserve today's UTC daily quiz lock so daily quiz cannot be retaken on the same device
      if (prev.dailyQuiz && prev.dailyQuiz.utcDate === todayUtc) {
        fresh.dailyQuiz = prev.dailyQuiz;
      }
      saveUserData(fresh);
      return fresh;
    });
  };

  const handleSaveActiveRound = (
    section: Exclude<SectionId, 'personality'>,
    round: ActiveRoundState | null
  ) => {
    setUserData((prev) => saveActiveRoundForSection(prev, section, round));
  };

  const handleRecordChallengeComparison = (record: ChallengeComparisonRecord) => {
    setUserData((prev) => recordChallengeComparison(prev, record));
  };

  const handleObjectiveComplete = (input: RecordObjectiveQuizInput): CompletionRewardSummary => {
    const result = recordObjectiveQuizCompletion(userData, input);
    setUserData(result.data);
    showRewardsIfAny(result);
    return result;
  };

  const handlePersonalityComplete = (input: {
    quizId: string;
    quizTitle: string;
    resultId: string;
    resultTitle: string;
    durationSeconds: number;
  }): CompletionRewardSummary => {
    const result = recordPersonalityQuizCompletion(userData, input);
    setUserData(result.data);
    showRewardsIfAny(result);
    return result;
  };

  const navItems: Array<{ id: AppView['name']; label: string }> = [
    { id: 'home', label: 'الرئيسية' },
    { id: 'challenges', label: 'التحديات' },
    { id: 'stats', label: 'الإحصائيات' },
    { id: 'achievements', label: 'الإنجازات' },
    { id: 'settings', label: 'الإعدادات' },
  ];

  const isNavActive = (id: AppView['name']) => view.name === id;

  return (
    <div dir="rtl" className="min-h-screen flex flex-col bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100">
      <ConfettiCanvas triggerKey={confettiKey} />
      <OfflineStatusBanner />

      {/* Top Bar (3-zone contract: Brand — 5 Nav Links — 1 Primary Theme Action) */}
      <header className="md:sticky md:top-0 z-30 bg-white/90 dark:bg-slate-900/90 backdrop-blur-md border-b border-slate-200 dark:border-slate-800">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-8">
          {/* Zone 1: Brand wordmark */}
          <button
            type="button"
            onClick={() => navigate({ name: 'home' })}
            className="flex items-center gap-2.5 text-lg sm:text-xl font-bold tracking-tight text-slate-900 dark:text-white whitespace-nowrap shrink-0 cursor-pointer"
          >
            <AppBrandLogo className="w-9 h-9" />
            <span>اختبارات عربية</span>
          </button>

          {/* Zone 2: Desktop Single-Line Text Navigation Links */}
          <nav aria-label="التنقل الرئيسي" className="hidden md:flex items-center gap-6">
            {navItems.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => navigate({ name: item.id } as AppView)}
                className={`py-1 text-sm font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer border-b-2 ${
                  isNavActive(item.id)
                    ? 'text-indigo-600 dark:text-indigo-400 border-indigo-600 dark:border-indigo-400'
                    : 'text-slate-600 dark:text-slate-300 border-transparent hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                {item.label}
              </button>
            ))}
          </nav>

          {/* Zone 3: Primary Theme Toggle Action */}
          <div className="shrink-0">
            <button
              type="button"
              onClick={() =>
                handleToggleTheme(userData.settings.theme === 'dark' ? 'light' : 'dark')
              }
              aria-label={
                userData.settings.theme === 'dark'
                  ? 'التبديل إلى الوضع النهاري'
                  : 'التبديل إلى الوضع الليلي'
              }
              className="min-h-[42px] px-3.5 py-2 rounded-xl bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 text-xs sm:text-sm font-semibold hover:opacity-90 transition-opacity cursor-pointer whitespace-nowrap shrink-0 flex items-center gap-2"
            >
              {userData.settings.theme === 'dark' ? (
                <>
                  <svg viewBox="0 0 24 24" fill="none" className="w-4 h-4" aria-hidden="true">
                    <circle cx="12" cy="12" r="4" stroke="currentColor" strokeWidth="2.2" />
                    <path d="M12 2V4M12 20V22M4.93 4.93L6.34 6.34M17.66 17.66L19.07 19.07M2 12H4M20 12H22M4.93 19.07L6.34 17.66M17.66 6.34L19.07 4.93" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" />
                  </svg>
                  <span>نهاري</span>
                </>
              ) : (
                <>
                  <svg viewBox="0 0 24 24" fill="none" className="w-4 h-4" aria-hidden="true">
                    <path d="M21 12.79A9 9 0 1 1 11.21 3A7 7 0 0 0 21 12.79Z" stroke="currentColor" strokeWidth="2.2" strokeLinejoin="round" />
                  </svg>
                  <span>ليلي</span>
                </>
              )}
            </button>
          </div>
        </div>
      </header>

      {/* Corrupted / Invalid Challenge Link Error Alert */}
      {challengeError && (
        <div className="max-w-6xl w-full mx-auto px-4 sm:px-6 pt-4">
          <div
            role="alert"
            className="rounded-2xl bg-rose-50 dark:bg-rose-950/40 border border-rose-300 dark:border-rose-800 p-4 flex items-center justify-between gap-4 text-sm text-rose-900 dark:text-rose-200"
          >
            <div>
              <strong className="font-bold">تنبيه حول رابط التحدي: </strong>
              <span>{challengeError}</span>
            </div>
            <button
              type="button"
              onClick={clearChallengeState}
              className="px-3 py-1 rounded-xl bg-rose-100 dark:bg-rose-900/60 font-bold text-xs cursor-pointer shrink-0"
            >
              إغلاق
            </button>
          </div>
        </div>
      )}

      {/* Global Level-Up / Badge / Daily Challenge Notification Toast */}
      {rewardToast && (
        <div className="fixed bottom-16 md:bottom-6 left-4 right-4 md:left-6 md:right-auto md:max-w-md z-40 animate-pop-in">
          <div className="rounded-2xl bg-slate-900 dark:bg-slate-800 text-white border border-slate-700 shadow-lg p-4 flex items-start justify-between gap-3">
            <div className="space-y-1 text-xs sm:text-sm">
              {rewardToast.levelUp && (
                <div className="font-bold text-amber-300">
                  تهانينا! ارتقيت إلى المستوى {rewardToast.levelUp.toLevel}: {rewardToast.levelUp.toTitle}
                </div>
              )}
              {rewardToast.missions.length > 0 && (
                <div className="font-semibold text-emerald-300">
                  إنجاز تحدٍ يومي: {rewardToast.missions.join(' · ')}
                </div>
              )}
              {rewardToast.badges.length > 0 && (
                <div className="font-semibold text-sky-300">
                  شارة جديدة مكتسبة: {rewardToast.badges.join(' · ')}
                </div>
              )}
            </div>
            <button
              type="button"
              onClick={() => setRewardToast(null)}
              aria-label="إغلاق الإشعار"
              className="text-xs font-bold text-slate-300 hover:text-white px-2 py-1 rounded-lg hover:bg-slate-700 cursor-pointer shrink-0"
            >
              إغلاق
            </button>
          </div>
        </div>
      )}

      {/* Main Content Area */}
      <main className="flex-1 max-w-6xl w-full mx-auto px-4 sm:px-6 py-6 sm:py-8 pb-24 md:pb-12">
        {view.name === 'home' && (
          <HomeView
            userData={userData}
            onNavigate={navigate}
            onToggleTheme={handleToggleTheme}
          />
        )}

        {view.name === 'quiz' && (
          <ObjectiveQuizView
            key={incomingChallenge ? `chl_${incomingChallenge.id}_${incomingChallenge.rs}` : view.section}
            section={view.section}
            userData={userData}
            autoResume={autoResumeQuiz}
            incomingChallenge={incomingChallenge}
            onClearChallenge={clearChallengeState}
            onRecordChallengeComparison={handleRecordChallengeComparison}
            onTriggerConfetti={triggerConfetti}
            onSaveActiveRound={handleSaveActiveRound}
            onComplete={handleObjectiveComplete}
            onToggleSound={handleToggleSound}
            onGoHome={() => navigate({ name: 'home' })}
          />
        )}

        {view.name === 'personality' && (
          <PersonalityView
            initialQuizId={view.quizId}
            userData={userData}
            onTriggerConfetti={triggerConfetti}
            onComplete={handlePersonalityComplete}
            onGoHome={() => navigate({ name: 'home' })}
          />
        )}

        {view.name === 'stats' && (
          <StatsView userData={userData} onGoHome={() => navigate({ name: 'home' })} />
        )}

        {view.name === 'achievements' && (
          <AchievementsView userData={userData} onGoHome={() => navigate({ name: 'home' })} />
        )}

        {view.name === 'challenges' && (
          <ChallengesView userData={userData} onNavigate={navigate} />
        )}

        {view.name === 'settings' && (
          <SettingsView
            userData={userData}
            onUpdateProfile={handleUpdateProfile}
            onUpdateSettings={handleUpdateSettings}
            onResetAllData={handleResetAllData}
            onGoHome={() => navigate({ name: 'home' })}
          />
        )}
      </main>

      {/* Desktop Footer */}
      <footer className="hidden md:block border-t border-slate-200 dark:border-slate-800 py-6 text-center text-xs text-slate-500 dark:text-slate-400">
        <div className="max-w-6xl mx-auto px-6 flex items-center justify-between">
          <span>اختبارات عربية — اختبر معلوماتك، اكتشف شخصيتك، وتحدَّ أصدقاءك!</span>
          <span>تحفظ جميع نتائجك محلياً على جهازك</span>
        </div>
      </footer>

      {/* Mobile Bottom Tab Bar (56px fixed height, strictly under 15% mobile viewport cap) */}
      <nav
        aria-label="التنقل السفلي"
        className="md:hidden fixed bottom-0 left-0 right-0 z-30 h-14 bg-white/95 dark:bg-slate-900/95 backdrop-blur-md border-t border-slate-200 dark:border-slate-800 grid grid-cols-5 items-center"
      >
        {navItems.map((item) => {
          const active = isNavActive(item.id);
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => navigate({ name: item.id } as AppView)}
              className={`h-full flex flex-col items-center justify-center gap-0.5 text-[11px] font-semibold transition-colors cursor-pointer ${
                active
                  ? 'text-indigo-600 dark:text-indigo-400'
                  : 'text-slate-500 dark:text-slate-400'
              }`}
            >
              <MobileTabIcon id={item.id} active={active} />
              <span className="whitespace-nowrap">{item.label}</span>
            </button>
          );
        })}
      </nav>
    </div>
  );
}

function MobileTabIcon({ id, active }: { id: AppView['name']; active: boolean }) {
  const stroke = active ? 2.4 : 1.9;
  switch (id) {
    case 'home':
      return (
        <svg viewBox="0 0 24 24" fill="none" className="w-5 h-5" aria-hidden="true">
          <path d="M3 10.5L12 3L21 10.5V20C21 20.55 20.55 21 20 21H4C3.45 21 3 20.55 3 20V10.5Z" stroke="currentColor" strokeWidth={stroke} strokeLinejoin="round" />
        </svg>
      );
    case 'challenges':
      return (
        <svg viewBox="0 0 24 24" fill="none" className="w-5 h-5" aria-hidden="true">
          <circle cx="12" cy="12" r="8.5" stroke="currentColor" strokeWidth={stroke} />
          <path d="M9 12L11 14L15.5 9.5" stroke="currentColor" strokeWidth={stroke} strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      );
    case 'stats':
      return (
        <svg viewBox="0 0 24 24" fill="none" className="w-5 h-5" aria-hidden="true">
          <path d="M5 20V13M12 20V6M19 20V10" stroke="currentColor" strokeWidth={stroke} strokeLinecap="round" />
        </svg>
      );
    case 'achievements':
      return (
        <svg viewBox="0 0 24 24" fill="none" className="w-5 h-5" aria-hidden="true">
          <path d="M12 3L14.7 8.5L20.8 9.4L16.4 13.7L17.4 19.7L12 16.9L6.6 19.7L7.6 13.7L3.2 9.4L9.3 8.5L12 3Z" stroke="currentColor" strokeWidth={stroke} strokeLinejoin="round" />
        </svg>
      );
    default:
      return (
        <svg viewBox="0 0 24 24" fill="none" className="w-5 h-5" aria-hidden="true">
          <circle cx="12" cy="8" r="3.5" stroke="currentColor" strokeWidth={stroke} />
          <path d="M5 20C5 16.69 8.13 14.5 12 14.5C15.87 14.5 19 16.69 19 20" stroke="currentColor" strokeWidth={stroke} strokeLinecap="round" />
        </svg>
      );
  }
}
