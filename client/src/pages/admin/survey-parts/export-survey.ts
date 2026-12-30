import dayjs from 'dayjs';
import * as XLSX from 'xlsx';
import type {
  AnswerValue,
  SurveyQuestion,
  SurveyResponseItem,
  SurveyResults,
} from '@shared/api.interface';
import {
  formatRespondent,
  getMultipleValues,
  getRatingValue,
  getTextValue,
  sanitizeFileName,
} from './share';

export type ExportFormat = 'csv' | 'xlsx';

function formatAnswerCell(question: SurveyQuestion, value: AnswerValue | undefined): string {
  if (question.type === 'multiple') {
    return getMultipleValues(value).join('、');
  }
  if (question.type === 'rating') {
    const rating = getRatingValue(value);
    return rating === null ? '' : `${rating} 分`;
  }
  return getTextValue(value);
}

function formatRespondentCell(
  response: SurveyResponseItem,
  isAnonymous: boolean,
): string {
  if (isAnonymous) return '匿名';
  return formatRespondent(response.respondentName, response.respondentNo);
}

export function exportSurveyResults(results: SurveyResults, format: ExportFormat): void {
  const { survey, questions, responses } = results;
  const header: string[] = [
    '序号',
    '提交时间',
    '填写人',
    ...questions.map((question: SurveyQuestion) => question.title),
  ];
  const rows: string[][] = responses.map(
    (response: SurveyResponseItem, index: number) => {
      const answers: Record<string, AnswerValue | undefined> = response.answers ?? {};
      return [
        String(index + 1),
        dayjs(response.createdAt).format('YYYY年M月D日 HH:mm'),
        formatRespondentCell(response, survey.isAnonymous),
        ...questions.map((question: SurveyQuestion) =>
          formatAnswerCell(question, answers[question.id]),
        ),
      ];
    },
  );
  const sheetRows: string[][] = [header, ...rows];
  const safeTitle = sanitizeFileName(survey.title);

  if (format === 'csv') {
    const sheet = XLSX.utils.aoa_to_sheet(sheetRows);
    const csv = XLSX.utils.sheet_to_csv(sheet);
    const blob = new Blob([`\uFEFF${csv}`], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `问卷结果_${safeTitle}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    return;
  }

  const sheet = XLSX.utils.aoa_to_sheet(sheetRows);
  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, sheet, '问卷结果');
  XLSX.writeFile(workbook, `问卷结果_${safeTitle}.xlsx`);
}
