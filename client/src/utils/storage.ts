export interface StudentQueryHistoryItem {
  studentNo: string;
  studentName: string;
  queriedAt: string;
}

const LAST_STUDENT_KEY = 'classroom_last_student';
const QUERY_HISTORY_KEY = 'classroom_query_history';
const CLIENT_ID_KEY = 'classroom_client_id';

export function getLastStudent(): { studentNo: string; studentName: string } | null {
  try {
    const raw = localStorage.getItem(LAST_STUDENT_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as { studentNo?: unknown; studentName?: unknown };
    if (typeof parsed.studentNo === 'string' && typeof parsed.studentName === 'string') {
      return { studentNo: parsed.studentNo, studentName: parsed.studentName };
    }
    return null;
  } catch {
    return null;
  }
}

export function saveLastStudent(studentNo: string, studentName: string): void {
  localStorage.setItem(LAST_STUDENT_KEY, JSON.stringify({ studentNo, studentName }));
}

export function getQueryHistory(): StudentQueryHistoryItem[] {
  try {
    const raw = localStorage.getItem(QUERY_HISTORY_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item): item is StudentQueryHistoryItem =>
        typeof item === 'object' &&
        item !== null &&
        typeof (item as StudentQueryHistoryItem).studentNo === 'string' &&
        typeof (item as StudentQueryHistoryItem).studentName === 'string',
    );
  } catch {
    return [];
  }
}

export function addQueryHistory(studentNo: string, studentName: string): StudentQueryHistoryItem[] {
  const current = getQueryHistory().filter(
    (item) => !(item.studentNo === studentNo && item.studentName === studentName),
  );
  const next: StudentQueryHistoryItem[] = [
    { studentNo, studentName, queriedAt: new Date().toISOString() },
    ...current,
  ].slice(0, 6);
  localStorage.setItem(QUERY_HISTORY_KEY, JSON.stringify(next));
  return next;
}

export function getClientId(): string {
  const existing = localStorage.getItem(CLIENT_ID_KEY);
  if (existing) return existing;
  const generated =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID()
      : `c_${Date.now()}_${Math.random().toString(36).slice(2, 12)}`;
  localStorage.setItem(CLIENT_ID_KEY, generated);
  return generated;
}

export function hasSubmittedSurvey(code: string): boolean {
  return localStorage.getItem(`survey_submitted_${code.toUpperCase()}`) === '1';
}

export function markSurveySubmitted(code: string): void {
  localStorage.setItem(`survey_submitted_${code.toUpperCase()}`, '1');
}
