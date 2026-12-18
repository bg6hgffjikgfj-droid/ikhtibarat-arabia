import { getVerifiedOnlineSnapshot } from '../utils/pwa';

export type AdPlacementId =
  | 'resultButton'
  | 'afterThreeQuizzes'
  | 'sectionIntro'
  | 'resultSpace'
  | 'achievementsPage'
  | 'dailyReturnPage';

export interface AdPlacementConfig {
  id: AdPlacementId;
  enabled: boolean;
  ctaLabel: string;
  headline: string;
  description: string;
}

export const AD_DIRECT_LINK = 'https://motionless-bus.com/etyDCx';

export const AD_STORAGE_KEY = 'arabic_quizzes_ads_state_v1';
export const AD_EVENT_NAME = 'arabic-quizzes-ads-updated';

export const AD_RULES = {
  maxDailyOpens: 4,
  cooldownMs: 5 * 60 * 1000, // 5 minutes minimum between ad opens
  milestoneQuizInterval: 3, // Show milestone invitation every 3 completed quizzes
} as const;

export const AD_PLACEMENTS: Record<AdPlacementId, AdPlacementConfig> = {
  resultButton: {
    id: 'resultButton',
    enabled: true,
    ctaLabel: 'زيارة الإعلان',
    headline: 'دعم التطبيق مجاناً',
    description: 'زيارة اختيارية خارجية لا تؤثر على نتيجتك أو تقدمك.',
  },
  afterThreeQuizzes: {
    id: 'afterThreeQuizzes',
    enabled: true,
    ctaLabel: 'شاهد العرض',
    headline: 'أنجزت 3 اختبارات جديدة!',
    description: 'شكراً لتفاعلك المستمر — يمكنك تصفح هذا العرض الاختياري في تبويب جديد.',
  },
  sectionIntro: {
    id: 'sectionIntro',
    enabled: true,
    ctaLabel: 'اكتشف محتوى جديد',
    headline: 'استكشاف اختياري قبل البدء',
    description: 'فرصة خارجية اختيارية؛ يمكنك بدء الاختبار مباشرة في أي وقت.',
  },
  resultSpace: {
    id: 'resultSpace',
    enabled: true,
    ctaLabel: 'اكتشف المزيد',
    headline: 'مساحة إعلانية اختيارية',
    description: 'محتوى مُقترح يدعم استمرار «اختبارات عربية» مجاناً بالكامل.',
  },
  achievementsPage: {
    id: 'achievementsPage',
    enabled: true,
    ctaLabel: 'اكتشف المزيد',
    headline: 'مكافأة استكشافية اختيارية',
    description: 'احتفل بإنجازاتك وتصفح محتوى إضافياً في نافذة خارجية عند رغبتك.',
  },
  dailyReturnPage: {
    id: 'dailyReturnPage',
    enabled: true,
    ctaLabel: 'شاهد العرض',
    headline: 'دعوة العودة اليومية الاختيارية',
    description: 'زيارة اختيارية تدعم تحديث التحديات اليومية مجاناً.',
  },
};

export interface AdTrackingState {
  dateKey: string;
  opensToday: number;
  lastOpenedAt: number | null;
  lastPlacementId: AdPlacementId | null;
}

export interface AdAvailability {
  allowed: boolean;
  reason: 'ok' | 'invalid_url' | 'disabled' | 'cooldown' | 'daily_limit' | 'offline';
  opensToday: number;
  remainingToday: number;
  cooldownRemainingMs: number;
  cooldownRemainingSec: number;
  lastOpenedAt: number | null;
}

export function getRawAdDirectLink(): string {
  return AD_DIRECT_LINK;
}

/**
 * Validates any configured ad URL: must be non-empty, valid syntax, and strictly HTTPS.
 * Returns null if empty or invalid so no unsafe link renders.
 */
export function getValidatedAdUrl(rawLink: string = AD_DIRECT_LINK): string | null {
  const trimmed = rawLink.trim();
  if (!trimmed) return null;

  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'https:') return null;
    if (!parsed.hostname || parsed.hostname.length < 3) return null;
    return parsed.toString();
  } catch {
    return null;
  }
}

export function getLocalCalendarDateKey(now: Date = new Date()): string {
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function createEmptyAdState(dateKey: string): AdTrackingState {
  return {
    dateKey,
    opensToday: 0,
    lastOpenedAt: null,
    lastPlacementId: null,
  };
}

export function loadAdTrackingState(now: number = Date.now()): AdTrackingState {
  const todayKey = getLocalCalendarDateKey(new Date(now));
  try {
    if (typeof localStorage === 'undefined') {
      return createEmptyAdState(todayKey);
    }
    const raw = localStorage.getItem(AD_STORAGE_KEY);
    if (!raw) {
      return createEmptyAdState(todayKey);
    }
    const parsed = JSON.parse(raw) as Partial<AdTrackingState>;
    if (!parsed || typeof parsed !== 'object') {
      return createEmptyAdState(todayKey);
    }

    const lastOpenedAt =
      typeof parsed.lastOpenedAt === 'number' &&
      Number.isFinite(parsed.lastOpenedAt) &&
      parsed.lastOpenedAt > 0
        ? parsed.lastOpenedAt
        : null;

    if (parsed.dateKey !== todayKey) {
      // Preserve lastOpenedAt across midnight so 5-minute cooldown still holds cleanly
      return {
        dateKey: todayKey,
        opensToday: 0,
        lastOpenedAt,
        lastPlacementId: null,
      };
    }

    const opensToday =
      typeof parsed.opensToday === 'number' &&
      Number.isFinite(parsed.opensToday) &&
      parsed.opensToday >= 0
        ? Math.floor(parsed.opensToday)
        : 0;

    return {
      dateKey: todayKey,
      opensToday,
      lastOpenedAt,
      lastPlacementId: parsed.lastPlacementId ?? null,
    };
  } catch {
    return createEmptyAdState(todayKey);
  }
}

export function saveAdTrackingState(state: AdTrackingState): void {
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(AD_STORAGE_KEY, JSON.stringify(state));
    }
  } catch {
    // Ignore storage quota or private-mode errors
  }

  if (typeof window !== 'undefined') {
    try {
      window.dispatchEvent(new CustomEvent(AD_EVENT_NAME));
    } catch {
      // Ignore event dispatch failure
    }
  }
}

export function getAdAvailability(
  placementId?: AdPlacementId,
  now: number = Date.now(),
  rawLink: string = AD_DIRECT_LINK
): AdAvailability {
  const state = loadAdTrackingState(now);
  const validUrl = getValidatedAdUrl(rawLink);
  const remainingToday = Math.max(0, AD_RULES.maxDailyOpens - state.opensToday);

  if (placementId && !AD_PLACEMENTS[placementId]?.enabled) {
    return {
      allowed: false,
      reason: 'disabled',
      opensToday: state.opensToday,
      remainingToday,
      cooldownRemainingMs: 0,
      cooldownRemainingSec: 0,
      lastOpenedAt: state.lastOpenedAt,
    };
  }

  if (!validUrl) {
    return {
      allowed: false,
      reason: 'invalid_url',
      opensToday: state.opensToday,
      remainingToday,
      cooldownRemainingMs: 0,
      cooldownRemainingSec: 0,
      lastOpenedAt: state.lastOpenedAt,
    };
  }

  if (!getVerifiedOnlineSnapshot()) {
    return {
      allowed: false,
      reason: 'offline',
      opensToday: state.opensToday,
      remainingToday: 0,
      cooldownRemainingMs: 0,
      cooldownRemainingSec: 0,
      lastOpenedAt: state.lastOpenedAt,
    };
  }

  if (state.opensToday >= AD_RULES.maxDailyOpens) {
    return {
      allowed: false,
      reason: 'daily_limit',
      opensToday: state.opensToday,
      remainingToday: 0,
      cooldownRemainingMs: 0,
      cooldownRemainingSec: 0,
      lastOpenedAt: state.lastOpenedAt,
    };
  }

  const elapsed = state.lastOpenedAt !== null ? Math.max(0, now - state.lastOpenedAt) : Infinity;
  if (state.lastOpenedAt !== null && elapsed < AD_RULES.cooldownMs) {
    const cooldownRemainingMs = AD_RULES.cooldownMs - elapsed;
    return {
      allowed: false,
      reason: 'cooldown',
      opensToday: state.opensToday,
      remainingToday,
      cooldownRemainingMs,
      cooldownRemainingSec: Math.ceil(cooldownRemainingMs / 1000),
      lastOpenedAt: state.lastOpenedAt,
    };
  }

  return {
    allowed: true,
    reason: 'ok',
    opensToday: state.opensToday,
    remainingToday,
    cooldownRemainingMs: 0,
    cooldownRemainingSec: 0,
    lastOpenedAt: state.lastOpenedAt,
  };
}

let activeOpenInProgress = false;

export function attemptRecordAdOpen(
  placementId: AdPlacementId,
  now: number = Date.now(),
  rawLink: string = AD_DIRECT_LINK
): { ok: boolean; url: string | null; availability: AdAvailability; errorMessage?: string } {
  if (activeOpenInProgress) {
    return {
      ok: false,
      url: null,
      availability: getAdAvailability(placementId, now, rawLink),
      errorMessage: 'يتم فتح عرض إعلاني حالياً؛ يُرجى الانتظار قليلاً.',
    };
  }

  const availability = getAdAvailability(placementId, now, rawLink);
  const url = getValidatedAdUrl(rawLink);

  if (!availability.allowed || !url) {
    let errorMessage = 'تعذّر فتح الرابط الإعلاني حالياً.';
    if (availability.reason === 'offline') {
      errorMessage = 'تعذّر فتح الرابط لعدم توفر اتصال بالإنترنت حالياً.';
    } else if (availability.reason === 'daily_limit') {
      errorMessage = 'تم الوصول إلى الحد اليومي المريح لزيارة العروض (4 مرات يومياً).';
    } else if (availability.reason === 'cooldown') {
      const mins = Math.floor(availability.cooldownRemainingSec / 60);
      const secs = availability.cooldownRemainingSec % 60;
      errorMessage =
        mins > 0
          ? `يرجى الانتظار ${mins} د و${secs} ث قبل زيارة إعلان آخر.`
          : `يرجى الانتظار ${secs} ثانية قبل زيارة إعلان آخر.`;
    }
    return { ok: false, url: null, availability, errorMessage };
  }

  activeOpenInProgress = true;
  try {
    const prev = loadAdTrackingState(now);
    const next: AdTrackingState = {
      dateKey: getLocalCalendarDateKey(new Date(now)),
      opensToday: prev.opensToday + 1,
      lastOpenedAt: now,
      lastPlacementId: placementId,
    };
    saveAdTrackingState(next);
    return {
      ok: true,
      url,
      availability: getAdAvailability(placementId, now, rawLink),
    };
  } finally {
    if (typeof window !== 'undefined') {
      window.setTimeout(() => {
        activeOpenInProgress = false;
      }, 1000);
    } else {
      activeOpenInProgress = false;
    }
  }
}
