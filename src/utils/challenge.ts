import { ALL_OBJECTIVE_QUESTIONS } from '../data/questions';
import {
  FriendChallengePayload,
  ObjectiveQuestion,
  SectionId,
  ShuffledObjectiveQuestion,
} from '../types/quiz';
import { createSeededRng, shuffleArray, shuffleQuestionOptions } from './deterministic';

const MAX_CHALLENGE_FRAGMENT_LEN = 4096;
const VALID_SECTIONS: ReadonlyArray<Exclude<SectionId, 'personality'>> = [
  'daily',
  'dialects',
  'general',
  'football',
  'speed',
];

function utf8ToBase64Url(str: string): string {
  const bytes = new TextEncoder().encode(str);
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function base64UrlToUtf8(b64Url: string): string {
  const b64 = b64Url.replace(/-/g, '+').replace(/_/g, '/');
  const pad = b64.length % 4 === 0 ? '' : '='.repeat(4 - (b64.length % 4));
  const binary = atob(b64 + pad);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return new TextDecoder().decode(bytes);
}

function sanitizeText(input: unknown, maxLen: number, fallback: string): string {
  if (typeof input !== 'string') return fallback;
  const cleaned = input.replace(/[\u0000-\u001F\u007F<>]/g, '').trim();
  if (!cleaned) return fallback;
  return cleaned.slice(0, maxLen);
}

export function encodeChallengePayload(payload: FriendChallengePayload): string {
  const json = JSON.stringify(payload);
  return `ch=${utf8ToBase64Url(json)}`;
}

export function buildChallengeUrl(payload: FriendChallengePayload): string {
  const fragment = encodeChallengePayload(payload);
  if (typeof window === 'undefined') {
    return `#${fragment}`;
  }
  const base = `${window.location.origin}${window.location.pathname}${window.location.search}`;
  return `${base}#${fragment}`;
}

export type ChallengeParseResult =
  | { status: 'none' }
  | { status: 'valid'; payload: FriendChallengePayload }
  | { status: 'error'; reason: string };

export function parseChallengeFragment(hashString: string): ChallengeParseResult {
  if (!hashString || hashString === '#') {
    return { status: 'none' };
  }

  const rawHash = hashString.startsWith('#') ? hashString.slice(1) : hashString;
  if (!rawHash.startsWith('ch=')) {
    return { status: 'none' };
  }

  if (rawHash.length > MAX_CHALLENGE_FRAGMENT_LEN) {
    return {
      status: 'error',
      reason: 'رابط التحدي يتجاوز الحد المسموح للبيانات ولا يمكن تحميله.',
    };
  }

  const token = rawHash.slice(3);
  if (!token || !/^[A-Za-z0-9_-]+$/.test(token)) {
    return {
      status: 'error',
      reason: 'تنسيق رابط التحدي غير صالح أو تعرض للتلف أثناء النسخ.',
    };
  }

  try {
    const jsonStr = base64UrlToUtf8(token);
    const parsed = JSON.parse(jsonStr) as Partial<FriendChallengePayload>;

    if (!parsed || typeof parsed !== 'object' || parsed.v !== 1) {
      return {
        status: 'error',
        reason: 'إصدار بيانات التحدي غير مدعوم أو غير صالح.',
      };
    }

    if (
      typeof parsed.id !== 'string' ||
      !VALID_SECTIONS.includes(parsed.id as Exclude<SectionId, 'personality'>)
    ) {
      return {
        status: 'error',
        reason: 'قسم الاختبار داخل رابط التحدي غير معروف.',
      };
    }

    const tot = Number(parsed.tot);
    const sc = Number(parsed.sc);
    const pts = Number(parsed.pts);
    const pct = Number(parsed.pct);
    const rs = Number(parsed.rs);

    if (
      !Number.isFinite(tot) ||
      tot < 1 ||
      tot > 120 ||
      !Number.isFinite(sc) ||
      sc < 0 ||
      sc > tot ||
      !Number.isFinite(pts) ||
      pts < 0 ||
      pts > 100000 ||
      !Number.isFinite(pct) ||
      pct < 0 ||
      pct > 100 ||
      !Number.isFinite(rs)
    ) {
      return {
        status: 'error',
        reason: 'قيم النتيجة داخل رابط التحدي غير صالحة.',
      };
    }

    const questionBankMap = new Map(ALL_OBJECTIVE_QUESTIONS.map((q) => [q.id, q]));
    const validatedQIds: string[] = [];
    if (Array.isArray(parsed.qIds)) {
      for (const id of parsed.qIds.slice(0, 40)) {
        if (typeof id === 'string' && questionBankMap.has(id) && !validatedQIds.includes(id)) {
          validatedQIds.push(id);
        }
      }
    }

    return {
      status: 'valid',
      payload: {
        v: 1,
        id: parsed.id as Exclude<SectionId, 'personality'>,
        sf: sanitizeText(parsed.sf, 40, 'الكل'),
        qt: sanitizeText(parsed.qt, 70, 'اختبار تحدي'),
        fn: sanitizeText(parsed.fn, 24, 'صديقك'),
        sc: Math.round(sc),
        tot: Math.round(tot),
        pts: Math.round(pts),
        pct: Math.round(pct),
        rs: Math.abs(Math.floor(rs)) >>> 0,
        qIds: validatedQIds,
      },
    };
  } catch {
    return {
      status: 'error',
      reason: 'تعذّر قراءة بيانات التحدي من الرابط؛ تأكد من نسخ الرابط كاملاً.',
    };
  }
}

/**
 * Rebuilds the exact same ordered questions and deterministic option shuffles
 * from the FriendChallengePayload so both players compete on equal footing.
 */
export function buildChallengeQuestions(
  payload: FriendChallengePayload
): ShuffledObjectiveQuestion[] {
  const bankMap = new Map<string, ObjectiveQuestion>(
    ALL_OBJECTIVE_QUESTIONS.map((q) => [q.id, q])
  );
  const rng = createSeededRng(payload.rs || 12345);

  const picked: ObjectiveQuestion[] = [];
  for (const id of payload.qIds) {
    const q = bankMap.get(id);
    if (q) picked.push(q);
  }

  // Fallback / top-up if speed mode or truncated IDs
  if (picked.length === 0 || (payload.id === 'speed' && picked.length < 30)) {
    const seen = new Set(picked.map((q) => q.id));
    const categoryPool =
      payload.id === 'daily'
        ? ALL_OBJECTIVE_QUESTIONS
        : ALL_OBJECTIVE_QUESTIONS.filter((q) => q.category === payload.id);
    const shuffledFallback = shuffleArray(categoryPool, rng);
    const targetLen = payload.id === 'speed' ? 60 : Math.min(15, shuffledFallback.length);
    for (const q of shuffledFallback) {
      if (picked.length >= targetLen) break;
      if (!seen.has(q.id)) {
        picked.push(q);
        seen.add(q.id);
      }
    }
  }

  return picked.map((q) => shuffleQuestionOptions(q, rng));
}
