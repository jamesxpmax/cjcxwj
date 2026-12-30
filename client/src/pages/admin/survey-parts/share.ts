import dayjs from 'dayjs';
import { resolveAppUrl } from '@lark-apaas/client-toolkit/utils/resolveAppUrl';
import type { AnswerValue } from '@shared/api.interface';

export type SurveyStatusKey = 'collecting' | 'expired' | 'closed';

export interface SurveyStatusSource {
  isOpen: boolean;
  deadline: string | null;
}

export const SURVEY_STATUS_LABELS: Record<SurveyStatusKey, string> = {
  collecting: '收集中',
  expired: '已截止',
  closed: '已关闭',
};

export function getSurveyStatus(survey: SurveyStatusSource): SurveyStatusKey {
  if (!survey.isOpen) return 'closed';
  if (survey.deadline && dayjs(survey.deadline).isBefore(dayjs())) return 'expired';
  return 'collecting';
}

export function buildSurveyLink(code: string): string {
  return resolveAppUrl(`/survey/${code}`);
}

export function formatDateTime(value: string | null): string {
  if (!value) return '';
  const parsed = dayjs(value);
  return parsed.isValid() ? parsed.format('YYYY年M月D日 HH:mm') : '';
}

export function formatRespondent(name: string | null, no: string | null): string {
  const trimmedName = (name ?? '').trim();
  const trimmedNo = (no ?? '').trim();
  if (trimmedName && trimmedNo) return `${trimmedName}（${trimmedNo}）`;
  return trimmedName || trimmedNo || '未填写';
}

export function formatPercent(count: number, total: number): string {
  if (total <= 0) return '0%';
  const value = Math.round((count / total) * 1000) / 10;
  return Number.isInteger(value) ? `${value}%` : `${value.toFixed(1)}%`;
}

export function sanitizeFileName(name: string): string {
  const cleaned = name.replace(/[\\/:*?"<>|]/g, '_').trim().slice(0, 60);
  return cleaned || '问卷';
}

export function getErrorStatus(error: unknown): number | undefined {
  if (typeof error !== 'object' || error === null) return undefined;
  return (error as { response?: { status?: number } }).response?.status;
}

export function getMultipleValues(value: AnswerValue | undefined): string[] {
  if (value === undefined || value === null) return [];
  const rawList: AnswerValue[] = Array.isArray(value) ? value : [value];
  return rawList
    .map((item: AnswerValue) => String(item).trim())
    .filter((item: string) => item.length > 0);
}

export function getRatingValue(value: AnswerValue | undefined): number | null {
  if (value === undefined || value === null) return null;
  const raw: AnswerValue = Array.isArray(value) ? value[0] : value;
  if (raw === undefined || raw === null) return null;
  if (typeof raw === 'number') return Number.isFinite(raw) ? raw : null;
  const text = String(raw).trim();
  if (!text) return null;
  const parsed = Number(text);
  return Number.isFinite(parsed) ? parsed : null;
}

export function getTextValue(value: AnswerValue | undefined): string {
  if (value === undefined || value === null) return '';
  if (Array.isArray(value)) return value.join('、');
  if (typeof value === 'number') return String(value);
  return value;
}

export async function copyText(text: string): Promise<boolean> {
  try {
    if (typeof navigator !== 'undefined' && navigator.clipboard) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // 浏览器不允许时走下面的兜底方案
  }
  try {
    const textarea = document.createElement('textarea');
    textarea.value = text;
    textarea.setAttribute('readonly', '');
    textarea.style.position = 'fixed';
    textarea.style.top = '0';
    textarea.style.left = '-9999px';
    textarea.style.opacity = '0';
    document.body.appendChild(textarea);
    textarea.focus();
    textarea.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(textarea);
    return ok;
  } catch {
    return false;
  }
}
