export type ThemeMode = 'light' | 'dark';

export type SectionId =
  | 'daily'
  | 'dialects'
  | 'personality'
  | 'general'
  | 'football'
  | 'speed';

export type QuestionBankCategory = 'dialects' | 'general' | 'football' | 'speed';

export type ArabDialectCountry =
  | 'السودان'
  | 'مصر'
  | 'السعودية'
  | 'الإمارات'
  | 'الكويت'
  | 'العراق'
  | 'الشام'
  | 'المغرب'
  | 'الجزائر'
  | 'اليمن'
  | 'ليبيا'
  | 'تونس';

export type GeneralSubCategory =
  | 'العواصم العربية'
  | 'الأنهار'
  | 'الجبال'
  | 'العملات'
  | 'الأعلام'
  | 'التاريخ'
  | 'الأدب'
  | 'المعالم الجغرافية والثقافية';

export type FootballSubCategory =
  | 'الأندية العربية'
  | 'الأندية العالمية'
  | 'البطولات'
  | 'اللاعبون'
  | 'المنتخبات'
  | 'كؤوس العالم'
  | 'تاريخ كرة القدم';

export interface ObjectiveQuestion {
  id: string;
  category: QuestionBankCategory;
  subCategory: string;
  question: string;
  options: [string, string, string, string];
  correctIndex: 0 | 1 | 2 | 3;
  explanation: string;
  word?: string;
  context?: string;
  country?: ArabDialectCountry;
}

export interface ShuffledObjectiveQuestion extends ObjectiveQuestion {
  shuffledOptions: [string, string, string, string];
  shuffledCorrectIndex: 0 | 1 | 2 | 3;
}

export interface PersonalityResult {
  id: string;
  title: string;
  subtitle: string;
  description: string;
  traits: [string, string, string];
  accentColor: string;
  emblemType: 'compass' | 'crown' | 'spark' | 'shield' | 'feather' | 'star' | 'sun' | 'wave';
}

export interface PersonalityChoice {
  text: string;
  weights: Record<string, number>;
}

export interface PersonalityQuestion {
  id: string;
  question: string;
  choices: [PersonalityChoice, PersonalityChoice, PersonalityChoice, PersonalityChoice];
}

export interface PersonalityQuiz {
  id: string;
  title: string;
  shortDesc: string;
  gradientClass: string;
  iconKey: string;
  results: PersonalityResult[];
  questions: PersonalityQuestion[];
}

export interface QuizSectionMeta {
  id: SectionId;
  title: string;
  description: string;
  ctaLabel: string;
  gradient: string;
  accentText: string;
  surfaceTint: string;
  questionCountLabel: string;
}

export interface LifelineState {
  fiftyFiftyUsed: boolean;
  skipUsed: boolean;
  addTimeUsed: boolean;
}

export interface ActiveRoundAnswer {
  questionId: string;
  selectedIndex: number; // -1 for timeout, -2 for skipped
  isCorrect: boolean;
  timedOut: boolean;
  skipped: boolean;
  pointsEarned: number;
  basePoints: number;
  speedBonus: number;
  multiplier: number;
  responseTimeMs: number;
}

export interface ActiveRoundState {
  roundId: string;
  section: Exclude<SectionId, 'personality'>;
  subFilter: string;
  utcDate: string;
  startedAt: number;
  questions: ShuffledObjectiveQuestion[];
  currentIndex: number;
  answers: ActiveRoundAnswer[];
  scorePoints: number;
  combo: number;
  maxRoundCombo: number;
  correctCount: number;
  wrongCount: number;
  lifelines: LifelineState;
  eliminatedIndices: number[];
  questionRemainingSec: number;
  questionDeadlineTs: number | null;
  speedRemainingSec: number;
  speedBonusSecEarned: number;
  speedDeadlineTs: number | null;
  isCurrentResolved: boolean;
}

export interface QuizHistoryEntry {
  id: string;
  sectionId: SectionId;
  title: string;
  score: number;
  total: number;
  pointsEarned: number;
  xpEarned: number;
  bestCombo?: number;
  utcDate: string;
  timestamp: number;
  durationSeconds: number;
  topDialectCountry?: ArabDialectCountry;
  personalityResultTitle?: string;
}

export interface DailyQuizRecord {
  utcDate: string;
  score: number;
  total: number;
  pointsEarned: number;
  xpEarned: number;
  completedAt: number;
  questionIds: string[];
  answers: number[];
}

export interface SectionStats {
  quizzesPlayed: number;
  questionsAnswered: number;
  correctAnswers: number;
  wrongAnswers: number;
  bestScorePercent: number;
  bestPoints: number;
  bestSpeedCorrect: number;
}

export interface DailyChallengeProgress {
  utcDate: string;
  completedIds: string[];
  claimedIds: string[];
  todayQuestionsAnswered: number;
  todayBestCombo: number;
  todaySectionsPlayed: SectionId[];
  todayQuizzesCount: number;
  todayDailyCompleted: boolean;
}

export interface AppSettings {
  theme: ThemeMode;
  soundEnabled: boolean;
  vibrationEnabled: boolean;
  autoAdvance: boolean;
}

export interface FriendChallengePayload {
  v: 1;
  id: Exclude<SectionId, 'personality'>;
  sf: string;
  qt: string;
  fn: string;
  sc: number;
  tot: number;
  pts: number;
  pct: number;
  rs: number;
  qIds: string[];
}

export interface ChallengeComparisonRecord {
  id: string;
  timestamp: number;
  sectionId: Exclude<SectionId, 'personality'>;
  quizTitle: string;
  friendName: string;
  friendCorrect: number;
  friendTotal: number;
  friendPoints: number;
  friendPercent: number;
  myCorrect: number;
  myTotal: number;
  myPoints: number;
  myPercent: number;
  winner: 'me' | 'friend' | 'tie';
}

export interface UserProfile {
  displayName: string;
  avatarId: number;
  createdAt: number;
}

export interface UserProgressData {
  version: number;
  profile: UserProfile;
  xp: number;
  totalPoints: number;
  bestCombo: number;
  streak: {
    current: number;
    longest: number;
    lastPlayedUtcDate: string | null;
  };
  dailyQuiz: DailyQuizRecord | null;
  dailyHistoryDates: string[];
  dailyChallenges: DailyChallengeProgress;
  sectionStats: Record<SectionId, SectionStats>;
  dialectDiscoveries: Partial<Record<ArabDialectCountry, number>>;
  completedPersonalityIds: string[];
  personalityLastResults: Record<string, { resultId: string; title: string; date: number }>;
  unlockedBadges: Record<string, number>;
  history: QuizHistoryEntry[];
  challengeHistory: ChallengeComparisonRecord[];
  activeRounds: Partial<Record<Exclude<SectionId, 'personality'>, ActiveRoundState>>;
  settings: AppSettings;
}

export interface AchievementDef {
  id: string;
  title: string;
  description: string;
  conditionLabel: string;
  xpReward: number;
  category: 'general' | 'daily' | 'dialects' | 'football' | 'speed' | 'personality';
  iconKey: 'flag' | 'book' | 'bolt' | 'flame' | 'globe' | 'trophy' | 'sun' | 'compass' | 'star' | 'crown';
  check: (data: UserProgressData) => { unlocked: boolean; progressText: string };
}

export interface DailyMissionDef {
  id: string;
  title: string;
  description: string;
  xpReward: number;
  target: number;
  currentValue: (progress: DailyChallengeProgress) => number;
  isComplete: (progress: DailyChallengeProgress) => boolean;
  progressLabel: (progress: DailyChallengeProgress) => string;
}

export type AppView =
  | { name: 'home' }
  | { name: 'quiz'; section: Exclude<SectionId, 'personality'>; subFilter?: string }
  | { name: 'personality'; quizId?: string }
  | { name: 'stats' }
  | { name: 'achievements' }
  | { name: 'challenges' }
  | { name: 'settings' };
