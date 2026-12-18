import { PERSONALITY_QUIZZES_PART1 } from './quizzesPart1';
import { PERSONALITY_QUIZZES_PART2 } from './quizzesPart2';
import { PersonalityQuiz } from '../../types/quiz';

export const PERSONALITY_QUIZZES: PersonalityQuiz[] = [
  ...PERSONALITY_QUIZZES_PART1,
  ...PERSONALITY_QUIZZES_PART2,
];
