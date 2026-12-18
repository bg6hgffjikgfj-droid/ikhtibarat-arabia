import { ObjectiveQuestion, ShuffledObjectiveQuestion } from '../types/quiz';

/**
 * Returns the unified UTC calendar date string in YYYY-MM-DD format.
 */
export function getUtcDateString(date: Date = new Date()): string {
  const year = date.getUTCFullYear();
  const month = String(date.getUTCMonth() + 1).padStart(2, '0');
  const day = String(date.getUTCDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

/**
 * Returns the previous UTC calendar date string in YYYY-MM-DD format.
 */
export function getPreviousUtcDateString(utcDateStr: string): string {
  const [y, m, d] = utcDateStr.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  dt.setUTCDate(dt.getUTCDate() - 1);
  return getUtcDateString(dt);
}

/**
 * Returns milliseconds remaining until the next UTC midnight (00:00:00 UTC).
 */
export function getMsUntilNextUtcMidnight(now: Date = new Date()): number {
  const nextMidnight = Date.UTC(
    now.getUTCFullYear(),
    now.getUTCMonth(),
    now.getUTCDate() + 1,
    0,
    0,
    0,
    0
  );
  return Math.max(0, nextMidnight - now.getTime());
}

/**
 * Formats milliseconds as HH:MM:SS.
 */
export function formatCountdown(ms: number): string {
  const totalSeconds = Math.max(0, Math.floor(ms / 1000));
  const hours = String(Math.floor(totalSeconds / 3600)).padStart(2, '0');
  const minutes = String(Math.floor((totalSeconds % 3600) / 60)).padStart(2, '0');
  const seconds = String(totalSeconds % 60).padStart(2, '0');
  return `${hours}:${minutes}:${seconds}`;
}

/**
 * FNV-1a 32-bit string hash for deterministic seeding.
 */
export function hashStringToSeed(input: string): number {
  let hash = 2166136261;
  for (let i = 0; i < input.length; i++) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

/**
 * Mulberry32 deterministic PRNG from a 32-bit integer seed.
 */
export function createSeededRng(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Fisher-Yates shuffle using either a seeded PRNG or Math.random.
 */
export function shuffleArray<T>(items: readonly T[], rng: () => number = Math.random): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

/**
 * Shuffles the 4 options of an objective question while accurately tracking the new correctIndex.
 */
export function shuffleQuestionOptions(
  question: ObjectiveQuestion,
  rng: () => number = Math.random
): ShuffledObjectiveQuestion {
  const indexed = question.options.map((text, idx) => ({
    text,
    isCorrect: idx === question.correctIndex,
  }));
  const shuffled = shuffleArray(indexed, rng);
  const newCorrectIdx = shuffled.findIndex((item) => item.isCorrect) as 0 | 1 | 2 | 3;

  return {
    ...question,
    shuffledOptions: [
      shuffled[0].text,
      shuffled[1].text,
      shuffled[2].text,
      shuffled[3].text,
    ],
    shuffledCorrectIndex: newCorrectIdx,
  };
}

/**
 * Deterministically selects the 10 Daily Quiz questions for a given UTC date.
 * All users on the same UTC date receive the exact same 10 questions in the same order
 * and with identical option shuffling.
 */
export function getDeterministicDailyQuestions(
  allObjectiveQuestions: readonly ObjectiveQuestion[],
  utcDateStr: string = getUtcDateString()
): ShuffledObjectiveQuestion[] {
  const seed = hashStringToSeed(`arabic-quizzes-daily-${utcDateStr}`);
  const rng = createSeededRng(seed);

  // Group by category so every daily quiz has a balanced mix across the 4 banks
  const dialects = shuffleArray(
    allObjectiveQuestions.filter((q) => q.category === 'dialects'),
    rng
  );
  const general = shuffleArray(
    allObjectiveQuestions.filter((q) => q.category === 'general'),
    rng
  );
  const football = shuffleArray(
    allObjectiveQuestions.filter((q) => q.category === 'football'),
    rng
  );
  const speed = shuffleArray(
    allObjectiveQuestions.filter((q) => q.category === 'speed'),
    rng
  );

  // 3 general, 3 football, 2 dialects, 2 speed = 10 balanced questions
  const picked: ObjectiveQuestion[] = [
    ...general.slice(0, 3),
    ...football.slice(0, 3),
    ...dialects.slice(0, 2),
    ...speed.slice(0, 2),
  ];

  // Fallback if any slice was short
  const seenIds = new Set(picked.map((q) => q.id));
  if (picked.length < 10) {
    const rest = shuffleArray(allObjectiveQuestions, rng);
    for (const q of rest) {
      if (!seenIds.has(q.id)) {
        picked.push(q);
        seenIds.add(q.id);
        if (picked.length === 10) break;
      }
    }
  }

  const ordered = shuffleArray(picked, rng);
  return ordered.map((q) => shuffleQuestionOptions(q, rng));
}
