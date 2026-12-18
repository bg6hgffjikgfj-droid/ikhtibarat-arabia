import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

// Minimal localStorage & window shims for headless Node verification
const memStore = new Map<string, string>();
const mockLocalStorage = {
  getItem: (key: string) => memStore.get(key) ?? null,
  setItem: (key: string, val: string) => {
    memStore.set(key, String(val));
  },
  removeItem: (key: string) => {
    memStore.delete(key);
  },
  clear: () => {
    memStore.clear();
  },
  key: (index: number) => Array.from(memStore.keys())[index] ?? null,
  get length() {
    return memStore.size;
  },
};

(globalThis as unknown as { localStorage: Storage }).localStorage = mockLocalStorage as Storage;

import {
  AD_PLACEMENTS,
  AD_RULES,
  AD_STORAGE_KEY,
  attemptRecordAdOpen,
  getAdAvailability,
  getRawAdDirectLink,
  getValidatedAdUrl,
} from '../src/config/ads';
import { PERSONALITY_QUIZZES } from '../src/data/personality';
import {
  ALL_OBJECTIVE_QUESTIONS,
  DIALECT_QUESTIONS,
  FOOTBALL_QUESTIONS,
  GENERAL_QUESTIONS,
  SPEED_QUESTIONS,
} from '../src/data/questions';
import { calculateLevelInfo, QUIZ_SECTIONS } from '../src/data/sections';
import {
  buildChallengeQuestions,
  encodeChallengePayload,
  parseChallengeFragment,
} from '../src/utils/challenge';
import {
  createSeededRng,
  getDeterministicDailyQuestions,
  getUtcDateString,
  shuffleQuestionOptions,
} from '../src/utils/deterministic';
import {
  calculateObjectiveXp,
  calculateQuestionPoints,
  getComboMultiplier,
} from '../src/utils/scoring';
import {
  createDefaultUserData,
  loadUserData,
  migrateUserData,
  recordObjectiveQuizCompletion,
  recordPersonalityQuizCompletion,
  STORAGE_KEY,
} from '../src/utils/storage';

let passedChecks = 0;

function check(label: string, fn: () => void): void {
  fn();
  passedChecks += 1;
  console.log(`✓ ${label}`);
}

function readPngDimensions(filePath: string): { width: number; height: number } {
  const buf = fs.readFileSync(filePath);
  const sig = buf.subarray(0, 8);
  const expectedSig = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  assert.ok(sig.equals(expectedSig), `Invalid PNG signature in ${filePath}`);
  assert.equal(buf.subarray(12, 16).toString('ascii'), 'IHDR', `Missing IHDR in ${filePath}`);
  return {
    width: buf.readUInt32BE(16),
    height: buf.readUInt32BE(20),
  };
}

console.log('=== Arabic Quizzes Phase 3 Verification Suite ===\n');

// 1. Sections & Question Bank Integrity
check('All 6 quiz sections exist with Arabic titles', () => {
  assert.equal(QUIZ_SECTIONS.length, 6);
  const ids = QUIZ_SECTIONS.map((s) => s.id);
  assert.deepEqual(ids, ['daily', 'dialects', 'personality', 'general', 'football', 'speed']);
});

check('Objective question bank >= 500 unique valid questions', () => {
  assert.ok(
    ALL_OBJECTIVE_QUESTIONS.length >= 500,
    `Expected >= 500 objective questions, got ${ALL_OBJECTIVE_QUESTIONS.length}`
  );
  assert.ok(DIALECT_QUESTIONS.length >= 100, 'Dialects bank < 100');
  assert.ok(GENERAL_QUESTIONS.length >= 150, 'General bank < 150');
  assert.ok(FOOTBALL_QUESTIONS.length >= 150, 'Football bank < 150');
  assert.ok(SPEED_QUESTIONS.length >= 100, 'Speed bank < 100');

  const seenIds = new Set<string>();
  const seenPrompts = new Set<string>();
  for (const q of ALL_OBJECTIVE_QUESTIONS) {
    assert.ok(q.id && q.id.trim().length > 0, 'Empty question ID');
    assert.ok(!seenIds.has(q.id), `Duplicate objective question ID: ${q.id}`);
    seenIds.add(q.id);

    const normalizedPrompt = q.question.trim();
    assert.ok(normalizedPrompt.length > 5, `Question prompt too short: ${q.id}`);
    assert.ok(!seenPrompts.has(`${q.category}:${normalizedPrompt}`), `Duplicate prompt in ${q.category}: ${q.id}`);
    seenPrompts.add(`${q.category}:${normalizedPrompt}`);

    assert.equal(q.options.length, 4, `Question ${q.id} does not have 4 options`);
    const optionSet = new Set(q.options.map((o) => o.trim()));
    assert.equal(optionSet.size, 4, `Question ${q.id} has duplicate or blank options`);
    for (const opt of q.options) {
      assert.ok(opt.trim().length > 0, `Question ${q.id} has empty option`);
    }
    assert.ok(
      Number.isInteger(q.correctIndex) && q.correctIndex >= 0 && q.correctIndex <= 3,
      `Question ${q.id} has invalid correctIndex: ${q.correctIndex}`
    );
    assert.ok(q.explanation.trim().length > 3, `Question ${q.id} has empty explanation`);
  }
});

check('Personality bank has >= 8 quizzes with 10 questions & 4 results each', () => {
  assert.ok(PERSONALITY_QUIZZES.length >= 8, `Expected >= 8 personality quizzes`);
  const quizIds = new Set<string>();
  let totalPersonalityQuestions = 0;

  for (const pq of PERSONALITY_QUIZZES) {
    assert.ok(!quizIds.has(pq.id), `Duplicate personality quiz ID: ${pq.id}`);
    quizIds.add(pq.id);
    assert.equal(pq.questions.length, 10, `Quiz ${pq.id} must have 10 questions`);
    assert.equal(pq.results.length, 4, `Quiz ${pq.id} must have 4 results`);

    const validResultIds = new Set(pq.results.map((r) => r.id));
    assert.equal(validResultIds.size, 4, `Duplicate result IDs in ${pq.id}`);

    const qIds = new Set<string>();
    for (const q of pq.questions) {
      totalPersonalityQuestions += 1;
      assert.ok(!qIds.has(q.id), `Duplicate personality question ID ${q.id}`);
      qIds.add(q.id);
      assert.equal(q.choices.length, 4, `Personality Q ${q.id} must have 4 choices`);
      for (const choice of q.choices) {
        assert.ok(choice.text.trim().length > 0, `Empty choice text in ${q.id}`);
        const weightEntries = Object.entries(choice.weights);
        assert.ok(weightEntries.length > 0, `Choice in ${q.id} must map to at least one result`);
        for (const [targetId, weightVal] of weightEntries) {
          assert.ok(validResultIds.has(targetId), `Invalid target resultId "${targetId}" in ${q.id}`);
          assert.ok(typeof weightVal === 'number' && weightVal > 0, `Invalid weight in ${q.id}`);
        }
      }
    }
  }
  assert.equal(totalPersonalityQuestions, PERSONALITY_QUIZZES.length * 10);
});

// 2. Shuffle & Deterministic Daily Quiz
check('Option shuffle preserves exact correct answer across 200 seeded runs', () => {
  for (let i = 0; i < 200; i++) {
    const q = ALL_OBJECTIVE_QUESTIONS[i % ALL_OBJECTIVE_QUESTIONS.length];
    const rng = createSeededRng(i + 999);
    const shuffled = shuffleQuestionOptions(q, rng);
    const originalCorrect = q.options[q.correctIndex];
    const shuffledCorrect = shuffled.shuffledOptions[shuffled.shuffledCorrectIndex];
    assert.equal(shuffledCorrect, originalCorrect);
    assert.deepEqual([...shuffled.shuffledOptions].sort(), [...q.options].sort());
  }
});

check('Daily quiz generation is deterministic for same UTC date', () => {
  const d1 = getDeterministicDailyQuestions(ALL_OBJECTIVE_QUESTIONS, '2026-12-18');
  const d2 = getDeterministicDailyQuestions(ALL_OBJECTIVE_QUESTIONS, '2026-12-18');
  assert.equal(d1.length, 10);
  assert.deepEqual(
    d1.map((q) => ({ id: q.id, opts: q.shuffledOptions, ans: q.shuffledCorrectIndex })),
    d2.map((q) => ({ id: q.id, opts: q.shuffledOptions, ans: q.shuffledCorrectIndex }))
  );
});

// 3. Scoring, Multipliers, XP & Levels
check('Combo multipliers, question points, XP, and 6 levels calculate accurately', () => {
  assert.equal(getComboMultiplier(1), 1);
  assert.equal(getComboMultiplier(2), 1.2);
  assert.equal(getComboMultiplier(3), 1.5);
  assert.equal(getComboMultiplier(5), 2);
  assert.equal(getComboMultiplier(8), 2.5);
  assert.equal(getComboMultiplier(10), 3);

  const wrongPts = calculateQuestionPoints(false, 10, 15, 5);
  assert.equal(wrongPts.totalPoints, 0);

  const fastComboPts = calculateQuestionPoints(true, 15, 15, 5);
  assert.equal(fastComboPts.basePoints, 10);
  assert.equal(fastComboPts.speedBonus, 10);
  assert.equal(fastComboPts.multiplier, 2);
  assert.equal(fastComboPts.totalPoints, 40);

  const xpDailyPerfect = calculateObjectiveXp({
    section: 'daily',
    correctCount: 10,
    totalQuestions: 10,
    maxRoundCombo: 10,
  });
  // completion(20) + correct(50) + combo(25) + accuracy(30) + daily(20) = 145
  assert.equal(xpDailyPerfect.totalXp, 145);

  assert.equal(calculateLevelInfo(0).level, 1);
  assert.equal(calculateLevelInfo(150).level, 2);
  assert.equal(calculateLevelInfo(400).level, 3);
  assert.equal(calculateLevelInfo(800).level, 4);
  assert.equal(calculateLevelInfo(1400).level, 5);
  assert.equal(calculateLevelInfo(2200).level, 6);
  assert.equal(calculateLevelInfo(5000).title, 'أسطورة العرب');
});

// 4. LocalStorage Persistence, Migration & Anti-Duplicate Guards
check('Storage migration upgrades v1 data and recovers safely from corruption', () => {
  memStore.clear();
  memStore.set(STORAGE_KEY, '{corrupted_json');
  const recovered = loadUserData();
  assert.equal(recovered.version, 2);
  assert.equal(recovered.settings.vibrationEnabled, true);

  const v1Migrated = migrateUserData({
    version: 1,
    xp: 350,
    totalPoints: 1200,
    unlockedBadges: { first_step: 1700000000000 },
    sectionStats: {
      personality: { quizzesPlayed: 2, questionsAnswered: 20, correctAnswers: 15, wrongAnswers: 5 },
    },
  });
  assert.equal(v1Migrated.version, 2);
  assert.ok(v1Migrated.unlockedBadges['first_quiz']);
  assert.equal(v1Migrated.unlockedBadges['first_step'], undefined);
  assert.equal(v1Migrated.sectionStats.personality.correctAnswers, 0);
  assert.equal(v1Migrated.sectionStats.personality.wrongAnswers, 0);
  assert.deepEqual(v1Migrated.challengeHistory, []);
});

check('Daily quiz prevents double XP/points on same UTC date & personality ignores accuracy', () => {
  memStore.clear();
  const initial = createDefaultUserData('light');
  const todayUtc = getUtcDateString();
  const qIds = ALL_OBJECTIVE_QUESTIONS.slice(0, 10).map((q) => q.id);

  const firstRun = recordObjectiveQuizCompletion(initial, {
    sectionId: 'daily',
    title: 'اختبار اليوم',
    correctCount: 9,
    wrongCount: 1,
    totalQuestions: 10,
    durationSeconds: 45,
    pointsEarned: 220,
    xpEarned: 95,
    maxRoundCombo: 6,
    dailyPayload: { questionIds: qIds, answers: new Array(10).fill(0) },
  });
  assert.equal(firstRun.data.dailyQuiz?.utcDate, todayUtc);
  const xpAfterFirst = firstRun.data.xp;
  const ptsAfterFirst = firstRun.data.totalPoints;

  const duplicateRun = recordObjectiveQuizCompletion(firstRun.data, {
    sectionId: 'daily',
    title: 'اختبار اليوم',
    correctCount: 10,
    wrongCount: 0,
    totalQuestions: 10,
    durationSeconds: 30,
    pointsEarned: 300,
    xpEarned: 145,
    maxRoundCombo: 10,
    dailyPayload: { questionIds: qIds, answers: new Array(10).fill(0) },
  });
  assert.equal(duplicateRun.data.xp, xpAfterFirst);
  assert.equal(duplicateRun.data.totalPoints, ptsAfterFirst);

  const persRun = recordPersonalityQuizCompletion(duplicateRun.data, {
    quizId: PERSONALITY_QUIZZES[0].id,
    quizTitle: PERSONALITY_QUIZZES[0].title,
    resultId: PERSONALITY_QUIZZES[0].results[0].id,
    resultTitle: PERSONALITY_QUIZZES[0].results[0].title,
    durationSeconds: 60,
  });
  assert.equal(persRun.data.sectionStats.personality.correctAnswers, 0);
  assert.equal(persRun.data.sectionStats.personality.wrongAnswers, 0);
});

// 5. Friends Challenge Link Encoding/Decoding/Tamper Guards
check('Friends challenge URL fragment encodes, decodes, rebuilds identical shuffled round, and blocks tampering', () => {
  const sampleQIds = GENERAL_QUESTIONS.slice(0, 15).map((q) => q.id);
  const payload = {
    v: 1 as const,
    id: 'general' as const,
    sf: 'الكل',
    qt: 'معلومات عامة عربية',
    fn: 'أحمد <script>',
    sc: 12,
    tot: 15,
    pts: 245,
    pct: 80,
    rs: 987654321,
    qIds: sampleQIds,
  };

  const fragment = encodeChallengePayload(payload);
  assert.ok(fragment.startsWith('ch='), 'Fragment must start with ch=');
  const parsed = parseChallengeFragment(`#${fragment}`);
  assert.equal(parsed.status, 'valid');
  if (parsed.status === 'valid') {
    assert.equal(parsed.payload.sc, 12);
    assert.equal(parsed.payload.tot, 15);
    assert.equal(parsed.payload.fn, 'أحمد script'); // <> stripped
    assert.deepEqual(parsed.payload.qIds, sampleQIds);

    const rebuiltA = buildChallengeQuestions(parsed.payload);
    const rebuiltB = buildChallengeQuestions(parsed.payload);
    assert.equal(rebuiltA.length, 15);
    assert.deepEqual(
      rebuiltA.map((q) => ({ id: q.id, opts: q.shuffledOptions, ans: q.shuffledCorrectIndex })),
      rebuiltB.map((q) => ({ id: q.id, opts: q.shuffledOptions, ans: q.shuffledCorrectIndex }))
    );
  }

  // Oversized link rejected
  const oversized = `#ch=${'a'.repeat(4200)}`;
  assert.equal(parseChallengeFragment(oversized).status, 'error');

  // Corrupted token rejected
  assert.equal(parseChallengeFragment('#ch=not_valid!').status, 'error');

  // Tampered out-of-range score rejected
  const badScoreB64 = Buffer.from(
    JSON.stringify({ ...payload, sc: 99, tot: 15 }),
    'utf8'
  ).toString('base64url');
  assert.equal(parseChallengeFragment(`#ch=${badScoreB64}`).status, 'error');
});

// 6. HilltopAds Direct Link & Frequency Cap Verification
check('HilltopAds Direct Link validates HTTPS, defines 6 placements, enforces 5m cooldown & 4/day limit', () => {
  assert.equal(getRawAdDirectLink(), 'https://motionless-bus.com/etyDCx');
  assert.equal(getValidatedAdUrl(), 'https://motionless-bus.com/etyDCx');
  assert.equal(getValidatedAdUrl(''), null);
  assert.equal(getValidatedAdUrl('javascript:alert(1)'), null);
  assert.equal(getValidatedAdUrl('http://insecure.example.com'), null);
  assert.equal(getValidatedAdUrl('data:text/html,hi'), null);

  const placementIds = Object.keys(AD_PLACEMENTS);
  assert.deepEqual(placementIds, [
    'resultButton',
    'afterThreeQuizzes',
    'sectionIntro',
    'resultSpace',
    'achievementsPage',
    'dailyReturnPage',
  ]);
  assert.equal(AD_RULES.maxDailyOpens, 4);
  assert.equal(AD_RULES.cooldownMs, 5 * 60 * 1000);

  memStore.delete(AD_STORAGE_KEY);
  const baseTs = new Date(2026, 11, 18, 10, 0, 0).getTime();

  // Open #1 succeeds
  const open1 = attemptRecordAdOpen('resultButton', baseTs);
  assert.equal(open1.ok, true);
  assert.equal(open1.availability.opensToday, 1);

  // Immediate click within 5 minutes is blocked
  const blockedCooldown = attemptRecordAdOpen('resultSpace', baseTs + 60 * 1000);
  assert.equal(blockedCooldown.ok, false);
  assert.equal(blockedCooldown.availability.reason, 'cooldown');

  // Opens #2, #3, #4 succeed when spaced >= 5 minutes apart
  const open2 = attemptRecordAdOpen('sectionIntro', baseTs + 6 * 60 * 1000);
  const open3 = attemptRecordAdOpen('achievementsPage', baseTs + 12 * 60 * 1000);
  const open4 = attemptRecordAdOpen('dailyReturnPage', baseTs + 18 * 60 * 1000);
  assert.equal(open2.ok, true);
  assert.equal(open3.ok, true);
  assert.equal(open4.ok, true);
  assert.equal(open4.availability.opensToday, 4);
  assert.equal(open4.availability.remainingToday, 0);

  // Open #5 on the same day is blocked by 4/day cap even after > 5 minutes
  const blockedDaily = attemptRecordAdOpen('afterThreeQuizzes', baseTs + 30 * 60 * 1000);
  assert.equal(blockedDaily.ok, false);
  assert.equal(blockedDaily.availability.reason, 'daily_limit');

  // Next day allows opens again
  const nextDayAvail = getAdAvailability('resultButton', baseTs + 24 * 60 * 60 * 1000);
  assert.equal(nextDayAvail.allowed, true);
  assert.equal(nextDayAvail.opensToday, 0);

  // Offline state strictly blocks ad display & opening
  const origNavDescriptor = Object.getOwnPropertyDescriptor(globalThis, 'navigator');
  Object.defineProperty(globalThis, 'navigator', {
    value: { onLine: false },
    configurable: true,
  });
  try {
    const offlineAvail = getAdAvailability('resultButton', baseTs + 24 * 60 * 60 * 1000);
    assert.equal(offlineAvail.allowed, false);
    assert.equal(offlineAvail.reason, 'offline');
    const offlineOpen = attemptRecordAdOpen('resultButton', baseTs + 24 * 60 * 60 * 1000);
    assert.equal(offlineOpen.ok, false);
  } finally {
    if (origNavDescriptor) {
      Object.defineProperty(globalThis, 'navigator', origNavDescriptor);
    } else {
      delete (globalThis as Record<string, unknown>).navigator;
    }
  }
});

// 7. PWA, Offline-First SW, Facebook OpenGraph & Netlify Assets
check('PWA manifest, Offline-First SW, PNG icons, 1200x630 Facebook OG card, and Netlify config are valid', () => {
  const manifestPath = path.resolve('public/manifest.webmanifest');
  const swPath = path.resolve('public/service-worker.js');
  const svgPath = path.resolve('public/icon.svg');
  const ogPath = path.resolve('public/og-image.png');
  const indexHtmlPath = path.resolve('index.html');
  const netlifyPath = path.resolve('netlify.toml');

  assert.ok(fs.existsSync(manifestPath), 'Missing public/manifest.webmanifest');
  assert.ok(fs.existsSync(swPath), 'Missing public/service-worker.js');
  assert.ok(fs.existsSync(svgPath), 'Missing public/icon.svg');
  assert.ok(fs.existsSync(ogPath), 'Missing public/og-image.png');
  assert.ok(fs.existsSync(indexHtmlPath), 'Missing index.html');
  assert.ok(fs.existsSync(netlifyPath), 'Missing netlify.toml');

  const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
  assert.equal(manifest.name, 'اختبارات عربية');
  assert.ok(manifest.short_name.length <= 12, 'short_name exceeds 12 chars');
  assert.equal(manifest.dir, 'rtl');
  assert.equal(manifest.lang, 'ar');
  assert.equal(manifest.display, 'standalone');
  assert.equal(manifest.start_url, '/');
  assert.ok(Array.isArray(manifest.icons) && manifest.icons.length >= 3);

  assert.deepEqual(readPngDimensions(path.resolve('public/pwa-192x192.png')), {
    width: 192,
    height: 192,
  });
  assert.deepEqual(readPngDimensions(path.resolve('public/pwa-512x512.png')), {
    width: 512,
    height: 512,
  });
  assert.deepEqual(readPngDimensions(path.resolve('public/pwa-maskable-512x512.png')), {
    width: 512,
    height: 512,
  });
  assert.deepEqual(readPngDimensions(path.resolve('public/apple-touch-icon.png')), {
    width: 180,
    height: 180,
  });
  assert.deepEqual(readPngDimensions(ogPath), {
    width: 1200,
    height: 630,
  });

  const swText = fs.readFileSync(swPath, 'utf8');
  assert.ok(swText.includes('cachedShell'), 'SW missing Offline-First shell cache fallback');
  assert.ok(swText.includes("searchParams.has('ping')"), 'SW missing connectivity probe bypass');
  assert.ok(swText.includes('GET_CACHE_STATUS'), 'SW missing cache status reporter');

  const htmlText = fs.readFileSync(indexHtmlPath, 'utf8');
  assert.ok(htmlText.includes('og:image'), 'Missing og:image for Facebook sharing');
  assert.ok(htmlText.includes('og:locale'), 'Missing og:locale');
  assert.ok(htmlText.includes('application/ld+json'), 'Missing JSON-LD structured data');

  const netlifyText = fs.readFileSync(netlifyPath, 'utf8');
  assert.ok(netlifyText.includes('/service-worker.js'), 'Missing SW cache-control header in netlify.toml');
  assert.ok(netlifyText.includes('/manifest.webmanifest'), 'Missing manifest MIME header in netlify.toml');
});

console.log(`\nALL ${passedChecks} PHASE 3 VERIFICATION CHECKS PASSED!`);
console.log(
  `Summary: ${ALL_OBJECTIVE_QUESTIONS.length} objective questions | ${PERSONALITY_QUIZZES.length} personality quizzes (${PERSONALITY_QUIZZES.length * 10} questions)`
);
