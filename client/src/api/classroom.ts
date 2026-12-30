import { axiosForBackend } from '@lark-apaas/client-toolkit/utils/getAxiosForBackend';
import type { AxiosRequestConfig, AxiosResponse } from 'axios';
import type {
  AdminLoginResponse,
  ChangePasswordRequest,
  DemoClearResult,
  DemoSeedResult,
  ExamBatch,
  ExamDetail,
  ExamInput,
  ImportCommitResult,
  ImportPreview,
  Overview,
  PublicStatus,
  PublicSurveyResult,
  ScoreInput,
  ScoreListResult,
  ScoreRecord,
  StudentQueryResult,
  SurveyDetail,
  SurveyResults,
  SurveySubmitRequest,
  SurveySubmitResponse,
  SurveySummary,
  SurveyUpsertRequest,
} from '@shared/api.interface';
import { clearAdminToken, getAdminToken } from '@client/src/utils/admin-auth';

async function request<T>(config: AxiosRequestConfig, withAdmin = false): Promise<T> {
  const headers: Record<string, string> = { ...(config.headers as Record<string, string> | undefined) };
  if (withAdmin) {
    const token = getAdminToken();
    if (token) headers['x-admin-token'] = token;
  }
  const response: AxiosResponse<T> = await axiosForBackend({ ...config, headers });
  if (response.status === 403) {
    const error = new Error('forbidden') as Error & { response?: AxiosResponse };
    error.response = response;
    throw error;
  }
  return response.data;
}

export const publicApi = {
  getStatus: () => request<PublicStatus>({ url: '/api/public/status', method: 'GET' }),
  seedDemo: () => request<DemoSeedResult>({ url: '/api/public/demo/seed', method: 'POST' }),
  queryScores: (studentNo: string, studentName: string) =>
    request<StudentQueryResult>({
      url: '/api/public/scores',
      method: 'GET',
      params: { studentNo, studentName },
    }),
  getSurvey: (code: string, clientId: string) =>
    request<PublicSurveyResult>({
      url: `/api/public/surveys/${encodeURIComponent(code)}`,
      method: 'GET',
      params: { clientId },
    }),
  submitSurvey: (code: string, body: SurveySubmitRequest) =>
    request<SurveySubmitResponse>({
      url: `/api/public/surveys/${encodeURIComponent(code)}/submit`,
      method: 'POST',
      data: body,
    }),
};

export const adminApi = {
  login: (password: string) =>
    request<AdminLoginResponse>({ url: '/api/admin/login', method: 'POST', data: { password } }),
  checkSession: () => request<{ ok: boolean }>({ url: '/api/admin/session', method: 'GET' }, true),
  changePassword: (body: ChangePasswordRequest) =>
    request<{ success: boolean }>({ url: '/api/admin/password', method: 'POST', data: body }, true),
  getOverview: () => request<Overview>({ url: '/api/admin/overview', method: 'GET' }, true),
  clearDemo: () =>
    request<DemoClearResult>({ url: '/api/admin/demo/clear', method: 'POST' }, true),

  listExams: () => request<ExamBatch[]>({ url: '/api/admin/exams', method: 'GET' }, true),
  createExam: (body: ExamInput) =>
    request<ExamBatch>({ url: '/api/admin/exams', method: 'POST', data: body }, true),
  updateExam: (id: string, body: ExamInput) =>
    request<ExamBatch>({ url: `/api/admin/exams/${id}`, method: 'PATCH', data: body }, true),
  deleteExam: (id: string) =>
    request<{ success: boolean }>({ url: `/api/admin/exams/${id}`, method: 'DELETE' }, true),
  getExamDetail: (id: string) =>
    request<ExamDetail>({ url: `/api/admin/exams/${id}`, method: 'GET' }, true),
  listScores: (examId: string, params: { page: number; pageSize: number; keyword?: string }) =>
    request<ScoreListResult>({
      url: `/api/admin/exams/${examId}/scores`,
      method: 'GET',
      params,
    }, true),
  exportScores: (examId: string) =>
    request<ScoreRecord[]>({ url: `/api/admin/exams/${examId}/export`, method: 'GET' }, true),
  createScore: (examId: string, body: ScoreInput) =>
    request<ScoreRecord>({
      url: `/api/admin/exams/${examId}/scores`,
      method: 'POST',
      data: body,
    }, true),
  updateScore: (id: string, body: Partial<ScoreInput>) =>
    request<ScoreRecord>({ url: `/api/admin/scores/${id}`, method: 'PATCH', data: body }, true),
  deleteScore: (id: string) =>
    request<{ success: boolean }>({ url: `/api/admin/scores/${id}`, method: 'DELETE' }, true),
  previewImport: (rows: string[][]) =>
    request<ImportPreview>({ url: '/api/admin/import/preview', method: 'POST', data: { rows } }, true),
  commitImport: (examId: string, rows: string[][]) =>
    request<ImportCommitResult>({
      url: `/api/admin/exams/${examId}/import`,
      method: 'POST',
      data: { rows },
    }, true),

  listSurveys: () => request<SurveySummary[]>({ url: '/api/admin/surveys', method: 'GET' }, true),
  getSurveyDetail: (id: string) =>
    request<SurveyDetail>({ url: `/api/admin/surveys/${id}`, method: 'GET' }, true),
  createSurvey: (body: SurveyUpsertRequest) =>
    request<SurveyDetail>({ url: '/api/admin/surveys', method: 'POST', data: body }, true),
  updateSurvey: (id: string, body: SurveyUpsertRequest) =>
    request<SurveyDetail>({ url: `/api/admin/surveys/${id}`, method: 'PUT', data: body }, true),
  setSurveyStatus: (id: string, isOpen: boolean) =>
    request<SurveySummary>({
      url: `/api/admin/surveys/${id}/status`,
      method: 'PATCH',
      data: { isOpen },
    }, true),
  deleteSurvey: (id: string) =>
    request<{ success: boolean }>({ url: `/api/admin/surveys/${id}`, method: 'DELETE' }, true),
  getSurveyResults: (id: string) =>
    request<SurveyResults>({ url: `/api/admin/surveys/${id}/results`, method: 'GET' }, true),
};

export function handleAdminUnauthorized(error: unknown): boolean {
  if (typeof error !== 'object' || error === null) return false;
  const status = (error as { response?: { status?: number } }).response?.status;
  if (status === 401) {
    clearAdminToken();
    return true;
  }
  return false;
}
