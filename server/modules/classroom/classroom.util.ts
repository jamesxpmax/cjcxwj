import type {
  AnswerValue,
  ExamBatch,
  ScoreRecord,
  SurveyQuestion,
  SurveySummary,
} from '@shared/api.interface';
import { isQuestionType } from '@shared/api.interface';
import type {
  examBatchTable,
  scoreRecordTable,
  surveyQuestionTable,
  surveyTable,
} from '@server/database/schema';

export type ExamRow = typeof examBatchTable.$inferSelect;
export type ScoreRow = typeof scoreRecordTable.$inferSelect;
export type SurveyRow = typeof surveyTable.$inferSelect;
export type SurveyQuestionRow = typeof surveyQuestionTable.$inferSelect;

export function computeGrade(score: number): string {
  if (score >= 90) return 'A';
  if (score >= 80) return 'B';
  if (score >= 70) return 'C';
  if (score >= 60) return 'D';
  return 'E';
}

export function round1(value: number): number {
  return Math.round(value * 10) / 10;
}

export function extractPostgresErrorCode(error: unknown): string | undefined {
  let current: unknown = error;
  for (let depth = 0; depth < 4 && current && typeof current === 'object'; depth += 1) {
    const { code, cause } = current as { code?: unknown; cause?: unknown };
    if (typeof code === 'string') return code;
    current = cause;
  }
  return undefined;
}

export function parseStringArray(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return value.filter((item: unknown): item is string => typeof item === 'string');
}

export function parseAnswers(value: unknown): Record<string, AnswerValue> {
  const result: Record<string, AnswerValue> = {};
  if (typeof value !== 'object' || value === null || Array.isArray(value)) return result;
  const entries: Array<[string, unknown]> = Object.entries(value as Record<string, unknown>);
  for (const [key, item] of entries) {
    if (typeof item === 'string' || typeof item === 'number') {
      result[key] = item;
    } else if (Array.isArray(item)) {
      result[key] = item.filter((entry: unknown): entry is string => typeof entry === 'string');
    }
  }
  return result;
}

export function formatDateOnly(date: Date): string {
  return date.toISOString().slice(0, 10);
}

export function escapeLike(value: string): string {
  return value.replace(/[\\%_]/g, (match: string) => `\\${match}`);
}

export function mapExamBatch(row: ExamRow, scoreCount: number, studentCount: number): ExamBatch {
  return {
    id: row.id,
    name: row.name,
    examDate: row.examDate ?? null,
    isDemo: row.isDemo,
    createdAt: row.createdAt.toISOString(),
    scoreCount,
    studentCount,
  };
}

export function mapScoreRecord(row: ScoreRow): ScoreRecord {
  return {
    id: row.id,
    examId: row.examId,
    studentNo: row.studentNo,
    studentName: row.studentName,
    subject: row.subject,
    score: Number(row.score),
    grade: row.grade,
    isDemo: row.isDemo,
  };
}

export function mapSurveyQuestion(row: SurveyQuestionRow): SurveyQuestion {
  const type = isQuestionType(row.type) ? row.type : 'text';
  return {
    id: row.id,
    title: row.title,
    type,
    required: row.required,
    options: parseStringArray(row.options),
    ratingMax: row.ratingMax ?? null,
    sortOrder: row.sortOrder,
  };
}

export function mapSurveySummary(
  row: SurveyRow,
  responseCount: number,
  questionCount: number,
): SurveySummary {
  return {
    id: row.id,
    title: row.title,
    description: row.description,
    code: row.code,
    isAnonymous: row.isAnonymous,
    deadline: row.deadline ? row.deadline.toISOString() : null,
    isOpen: row.isOpen,
    isDemo: row.isDemo,
    createdAt: row.createdAt.toISOString(),
    responseCount,
    questionCount,
  };
}
