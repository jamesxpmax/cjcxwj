export const QUESTION_TYPES = ['single', 'multiple', 'text', 'rating'] as const;
export type QuestionType = (typeof QUESTION_TYPES)[number];

export const isQuestionType = (v: string): v is QuestionType =>
  (QUESTION_TYPES as readonly string[]).includes(v);

export const QUESTION_TYPE_LABELS: Record<QuestionType, string> = {
  single: '单选题',
  multiple: '多选题',
  text: '填空题',
  rating: '打分题',
};

export interface ExamBatch {
  id: string;
  name: string;
  examDate: string | null;
  isDemo: boolean;
  createdAt: string;
  scoreCount: number;
  studentCount: number;
}

export interface ScoreRecord {
  id: string;
  examId: string;
  studentNo: string;
  studentName: string;
  subject: string;
  score: number;
  grade: string;
  isDemo: boolean;
}

export interface SubjectScore {
  subject: string;
  score: number;
  grade: string;
}

export interface StudentExamResult {
  examId: string;
  examName: string;
  examDate: string | null;
  subjects: SubjectScore[];
  total: number;
  average: number;
  rank: number;
  totalStudents: number;
}

export interface StudentQueryResult {
  studentNo: string;
  studentName: string;
  exams: StudentExamResult[];
}

export interface ExamDetail {
  exam: ExamBatch;
  scores: ScoreRecord[];
}

export interface ScoreListResult {
  items: ScoreRecord[];
  total: number;
  page: number;
  pageSize: number;
}

export interface ScoreInput {
  studentNo: string;
  studentName: string;
  subject: string;
  score: number;
  grade?: string;
}

export interface ExamInput {
  name: string;
  examDate?: string | null;
}

export interface ImportRow {
  studentNo: string;
  studentName: string;
  subject: string;
  score: number;
  grade: string;
}

export interface ImportRowError {
  row: number;
  message: string;
}

export interface ImportPreview {
  format: 'long' | 'wide';
  totalRows: number;
  validCount: number;
  invalidCount: number;
  errors: ImportRowError[];
  preview: ImportRow[];
}

export interface ImportCommitResult {
  inserted: number;
  updated: number;
  skipped: number;
  errors: ImportRowError[];
}

export interface SurveyQuestion {
  id: string;
  title: string;
  type: QuestionType;
  required: boolean;
  options: string[];
  ratingMax: number | null;
  sortOrder: number;
}

export interface SurveySummary {
  id: string;
  title: string;
  description: string;
  code: string;
  isAnonymous: boolean;
  deadline: string | null;
  isOpen: boolean;
  isDemo: boolean;
  createdAt: string;
  responseCount: number;
  questionCount: number;
}

export interface SurveyDetail extends SurveySummary {
  questions: SurveyQuestion[];
}

export interface SurveyQuestionInput {
  id?: string;
  title: string;
  type: QuestionType;
  required: boolean;
  options: string[];
  ratingMax: number | null;
  sortOrder?: number;
}

export interface SurveyUpsertRequest {
  title: string;
  description: string;
  isAnonymous: boolean;
  deadline: string | null;
  isOpen: boolean;
  questions: SurveyQuestionInput[];
}

export interface PublicSurveyInfo {
  code: string;
  title: string;
  description: string;
  isAnonymous: boolean;
  deadline: string | null;
  accepting: boolean;
  closedReason: 'closed' | 'expired' | null;
}

export interface PublicSurveyResult {
  survey: PublicSurveyInfo;
  questions: SurveyQuestion[];
  alreadySubmitted: boolean;
}

export type AnswerValue = string | string[] | number;

export interface SurveySubmitRequest {
  clientId: string;
  respondentName?: string;
  respondentNo?: string;
  answers: Record<string, AnswerValue>;
}

export interface SurveySubmitResponse {
  success: boolean;
}

export interface OptionStat {
  label: string;
  count: number;
  percent: number;
}

export interface RatingDistributionItem {
  score: number;
  count: number;
}

export interface TextAnswerItem {
  responseId: string;
  respondentName: string | null;
  respondentNo: string | null;
  answer: string;
  createdAt: string;
}

export interface QuestionStat {
  questionId: string;
  title: string;
  type: QuestionType;
  answeredCount: number;
  options?: OptionStat[];
  average?: number | null;
  distribution?: RatingDistributionItem[];
  textAnswers?: TextAnswerItem[];
}

export interface SurveyResponseItem {
  id: string;
  respondentName: string | null;
  respondentNo: string | null;
  createdAt: string;
  answers: Record<string, AnswerValue>;
}

export interface SurveyResults {
  survey: SurveySummary;
  questions: SurveyQuestion[];
  responseCount: number;
  stats: QuestionStat[];
  responses: SurveyResponseItem[];
}

export interface Overview {
  examCount: number;
  scoreCount: number;
  surveyCount: number;
  responseCount: number;
  demoExamCount: number;
  demoSurveyCount: number;
  demoResponseCount: number;
  hasAnyData: boolean;
}

export interface PublicStatus {
  hasAnyData: boolean;
  hasDemoData: boolean;
  hasExams: boolean;
  hasSurveys: boolean;
}

export interface AdminLoginResponse {
  token: string;
  expiresAt: number;
}

export interface ChangePasswordRequest {
  currentPassword: string;
  newPassword: string;
}

export interface DemoSeedResult {
  seeded: boolean;
}

export interface DemoClearResult {
  success: boolean;
  deletedExams: number;
  deletedSurveys: number;
  deletedScores: number;
  deletedResponses: number;
}
