import { BadRequestException } from '@nestjs/common';
import type { ImportPreview, ImportRow, ImportRowError } from '@shared/api.interface';
import { computeGrade } from './classroom.util';

export interface ParsedImport {
  preview: ImportPreview;
  valid: ImportRow[];
}

type HeaderField = 'studentNo' | 'studentName' | 'subject' | 'score' | 'grade';

const HEADER_ALIASES: Record<HeaderField, string[]> = {
  studentNo: ['学号', 'studentno', 'student_no', '学籍号', '考号'],
  studentName: ['姓名', '名字', 'studentname', 'student_name'],
  subject: ['科目', '学科', 'subject'],
  score: ['分数', '成绩', '得分', 'score'],
  grade: ['等级', '级别', 'grade'],
};

const WIDE_EXCLUDED_HEADERS: string[] = [
  '总分',
  '平均分',
  '排名',
  '班级',
  '备注',
  '等级',
  '级别',
  'grade',
  '序号',
];

const ALL_ALIASES: string[] = [
  ...HEADER_ALIASES.studentNo,
  ...HEADER_ALIASES.studentName,
  ...HEADER_ALIASES.subject,
  ...HEADER_ALIASES.score,
  ...HEADER_ALIASES.grade,
];

const NO_SCORE_COLUMN_MESSAGE = '未识别到成绩列，请检查表头是否包含学号、姓名、科目、分数';

interface DataRow {
  row: string[];
  rowNumber: number;
}

interface WideSubjectColumn {
  index: number;
  name: string;
}

function normalizeHeader(cell: unknown): string {
  return String(cell ?? '')
    .replace(/^\uFEFF/, '')
    .replace(/\s+/g, '')
    .toLowerCase();
}

function rawHeaderText(cell: unknown): string {
  return String(cell ?? '')
    .replace(/^\uFEFF/, '')
    .trim();
}

function findColumn(headers: string[], field: HeaderField): number {
  const aliases = HEADER_ALIASES[field];
  return headers.findIndex((header: string) => aliases.includes(header));
}

function toCell(row: string[], col: number): string {
  if (col < 0 || col >= row.length) return '';
  return String(row[col] ?? '').trim();
}

function parseScoreText(text: string): number | null {
  if (text === '') return null;
  const value = Number(text);
  if (!Number.isFinite(value) || value < 0 || value > 100) return null;
  return value;
}

export function parseScoreRows(inputRows: unknown): ParsedImport {
  const rows: string[][] = Array.isArray(inputRows)
    ? inputRows.map((row: unknown) =>
        Array.isArray(row) ? row.map((cell: unknown) => String(cell ?? '')) : [],
      )
    : [];
  if (rows.length < 2) {
    throw new BadRequestException('文件中没有可导入的成绩数据');
  }

  const headerRow: string[] = rows[0];
  const headers: string[] = headerRow.map((cell: string) => normalizeHeader(cell));

  const studentNoCol = findColumn(headers, 'studentNo');
  const studentNameCol = findColumn(headers, 'studentName');
  const subjectCol = findColumn(headers, 'subject');
  const scoreCol = findColumn(headers, 'score');
  const gradeCol = findColumn(headers, 'grade');

  const hasLong = studentNoCol >= 0 && studentNameCol >= 0 && subjectCol >= 0 && scoreCol >= 0;
  const hasWideBase =
    studentNoCol >= 0 && studentNameCol >= 0 && !(subjectCol >= 0 && scoreCol >= 0);

  if (!hasLong && !hasWideBase) {
    throw new BadRequestException(NO_SCORE_COLUMN_MESSAGE);
  }

  const dataRows: DataRow[] = rows
    .slice(1)
    .map((row: string[], index: number) => ({ row, rowNumber: index + 2 }))
    .filter((item: DataRow) =>
      item.row.some((cell: string) => String(cell ?? '').trim() !== ''),
    );

  const valid: ImportRow[] = [];
  const errors: ImportRowError[] = [];

  if (hasLong) {
    for (const item of dataRows) {
      const { row, rowNumber } = item;
      const studentNo = toCell(row, studentNoCol);
      const studentName = toCell(row, studentNameCol);
      const subject = toCell(row, subjectCol);
      if (!studentNo || !studentName || !subject) {
        errors.push({ row: rowNumber, message: `第 ${rowNumber} 行：学号、姓名、科目不能为空` });
        continue;
      }
      const score = parseScoreText(toCell(row, scoreCol));
      if (score === null) {
        errors.push({ row: rowNumber, message: `第 ${rowNumber} 行：分数需为 0-100 的数字` });
        continue;
      }
      const gradeText = toCell(row, gradeCol);
      const grade = gradeText ? gradeText.slice(0, 20) : computeGrade(score);
      valid.push({ studentNo, studentName, subject, score, grade });
    }
  } else {
    const wideSubjectCols: WideSubjectColumn[] = [];
    headers.forEach((header: string, index: number) => {
      if (index === studentNoCol || index === studentNameCol) return;
      if (!header) return;
      if (WIDE_EXCLUDED_HEADERS.includes(header)) return;
      if (ALL_ALIASES.includes(header)) return;
      const name = rawHeaderText(headerRow[index]);
      if (!name) return;
      wideSubjectCols.push({ index, name });
    });
    if (wideSubjectCols.length === 0) {
      throw new BadRequestException(NO_SCORE_COLUMN_MESSAGE);
    }

    for (const item of dataRows) {
      const { row, rowNumber } = item;
      const studentNo = toCell(row, studentNoCol);
      const studentName = toCell(row, studentNameCol);
      if (!studentNo || !studentName) {
        errors.push({ row: rowNumber, message: `第 ${rowNumber} 行：学号、姓名不能为空` });
        continue;
      }
      const gradeText = toCell(row, gradeCol);
      const rowErrors: string[] = [];
      const rowRecords: ImportRow[] = [];
      for (const column of wideSubjectCols) {
        const raw = toCell(row, column.index);
        if (raw === '') continue;
        const score = parseScoreText(raw);
        if (score === null) {
          rowErrors.push(`${column.name}分数需为 0-100 的数字`);
          continue;
        }
        const grade = gradeText ? gradeText.slice(0, 20) : computeGrade(score);
        rowRecords.push({ studentNo, studentName, subject: column.name, score, grade });
      }
      if (rowErrors.length > 0) {
        errors.push({ row: rowNumber, message: `第 ${rowNumber} 行：${rowErrors.join('；')}` });
        continue;
      }
      if (rowRecords.length === 0) {
        errors.push({ row: rowNumber, message: `第 ${rowNumber} 行：未填写任何科目成绩` });
        continue;
      }
      valid.push(...rowRecords);
    }
  }

  const preview: ImportPreview = {
    format: hasLong ? 'long' : 'wide',
    totalRows: dataRows.length,
    validCount: valid.length,
    invalidCount: errors.length,
    errors,
    preview: valid.slice(0, 10),
  };
  return { preview, valid };
}
