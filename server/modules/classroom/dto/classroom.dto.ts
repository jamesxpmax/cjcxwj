import type { ExamInput, ScoreInput } from '@shared/api.interface';

export interface AdminLoginRequest {
  password?: string;
}

export interface ImportRequest {
  rows?: string[][];
}

export interface SurveyStatusRequest {
  isOpen?: boolean;
}

export type ExamPatchInput = Partial<ExamInput>;

export type ScorePatchInput = Partial<ScoreInput>;
