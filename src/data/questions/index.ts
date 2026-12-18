import { DIALECT_QUESTIONS } from './dialects';
import { FOOTBALL_QUESTIONS } from './football';
import { GENERAL_QUESTIONS } from './general';
import { SPEED_QUESTIONS } from './speed';
import { ObjectiveQuestion } from '../../types/quiz';

export { DIALECT_QUESTIONS, FOOTBALL_QUESTIONS, GENERAL_QUESTIONS, SPEED_QUESTIONS };

export const ALL_OBJECTIVE_QUESTIONS: ObjectiveQuestion[] = [
  ...DIALECT_QUESTIONS,
  ...GENERAL_QUESTIONS,
  ...FOOTBALL_QUESTIONS,
  ...SPEED_QUESTIONS,
];
