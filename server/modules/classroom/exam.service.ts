import {
  BadRequestException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PG_DATABASE, type PostgresJsDatabase } from '@lark-apaas/fullstack-nestjs-core';
import { and, asc, count, countDistinct, desc, eq, ilike, or, sql, type SQL } from 'drizzle-orm';
import { examBatchTable, scoreRecordTable } from '@server/database/schema';
import type {
  ExamBatch,
  ExamDetail,
  ExamInput,
  ImportCommitResult,
  ImportPreview,
  ImportRow,
  ScoreInput,
  ScoreListResult,
  ScoreRecord,
} from '@shared/api.interface';
import {
  computeGrade,
  escapeLike,
  mapExamBatch,
  mapScoreRecord,
  type ExamRow,
  type ScoreRow,
} from './classroom.util';
import type { ExamPatchInput, ScorePatchInput } from './dto/classroom.dto';
import { parseScoreRows } from './import-parser';

const MAX_IMPORT_ROWS = 2000;

@Injectable()
export class ExamService {
  constructor(@Inject(PG_DATABASE) private readonly db: PostgresJsDatabase) {}

  private async findExamRow(examId: string): Promise<ExamRow> {
    const rows: ExamRow[] = await this.db
      .select()
      .from(examBatchTable)
      .where(eq(examBatchTable.id, examId))
      .limit(1);
    if (rows.length === 0) {
      throw new NotFoundException('考试批次不存在');
    }
    return rows[0];
  }

  private async getExamStats(examId: string): Promise<{ scoreCount: number; studentCount: number }> {
    const rows = await this.db
      .select({
        scoreCount: count(),
        studentCount: countDistinct(scoreRecordTable.studentNo),
      })
      .from(scoreRecordTable)
      .where(eq(scoreRecordTable.examId, examId));
    const first = rows[0];
    return { scoreCount: first?.scoreCount ?? 0, studentCount: first?.studentCount ?? 0 };
  }

  private normalizeExamDate(value: unknown): string | null {
    if (value === undefined || value === null) return null;
    if (typeof value !== 'string') {
      throw new BadRequestException('考试日期格式不正确');
    }
    const trimmed = value.trim();
    if (!trimmed) return null;
    if (!/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) {
      throw new BadRequestException('考试日期格式不正确');
    }
    const parsed = new Date(`${trimmed}T00:00:00Z`);
    if (Number.isNaN(parsed.getTime()) || parsed.toISOString().slice(0, 10) !== trimmed) {
      throw new BadRequestException('考试日期格式不正确');
    }
    return trimmed;
  }

  private normalizeExamName(value: unknown): string {
    const name = typeof value === 'string' ? value.trim() : '';
    if (!name) {
      throw new BadRequestException('请输入考试名称');
    }
    if (name.length > 200) {
      throw new BadRequestException('考试名称最多 200 个字符');
    }
    return name;
  }

  private normalizeRequiredText(value: unknown, message: string, maxLength: number): string {
    const text = typeof value === 'string' ? value.trim() : '';
    if (!text) {
      throw new BadRequestException(message);
    }
    if (text.length > maxLength) {
      throw new BadRequestException(`${message.replace('请输入', '')}最多 ${maxLength} 个字符`);
    }
    return text;
  }

  private normalizeScore(value: unknown): number {
    const numeric =
      typeof value === 'number'
        ? value
        : typeof value === 'string' && value.trim() !== ''
          ? Number(value)
          : NaN;
    if (!Number.isFinite(numeric) || numeric < 0 || numeric > 100) {
      throw new BadRequestException('分数需在 0 到 100 之间');
    }
    return numeric;
  }

  private normalizeGrade(value: unknown, score: number): string {
    const text = typeof value === 'string' ? value.trim() : '';
    if (!text) return computeGrade(score);
    if (text.length > 20) {
      throw new BadRequestException('等级最多 20 个字符');
    }
    return text;
  }

  private parsePositiveInt(raw: string | undefined, fallback: number, max: number): number {
    if (raw === undefined || raw === null) return fallback;
    const numeric = Number.parseInt(String(raw), 10);
    if (!Number.isFinite(numeric) || numeric < 1) return fallback;
    return Math.min(numeric, max);
  }

  async listExams(): Promise<ExamBatch[]> {
    const examRows: ExamRow[] = await this.db
      .select()
      .from(examBatchTable)
      .orderBy(sql`${examBatchTable.examDate} desc nulls last`, desc(examBatchTable.createdAt));
    if (examRows.length === 0) return [];
    const statRows = await this.db
      .select({
        examId: scoreRecordTable.examId,
        scoreCount: count(),
        studentCount: countDistinct(scoreRecordTable.studentNo),
      })
      .from(scoreRecordTable)
      .groupBy(scoreRecordTable.examId);
    const stats = new Map<string, { scoreCount: number; studentCount: number }>();
    for (const row of statRows) {
      stats.set(row.examId, { scoreCount: row.scoreCount, studentCount: row.studentCount });
    }
    return examRows.map((row: ExamRow) => {
      const stat = stats.get(row.id);
      return mapExamBatch(row, stat?.scoreCount ?? 0, stat?.studentCount ?? 0);
    });
  }

  async createExam(input: ExamInput): Promise<ExamBatch> {
    const name = this.normalizeExamName(input?.name);
    const examDate = this.normalizeExamDate(input?.examDate);
    const rows: ExamRow[] = await this.db
      .insert(examBatchTable)
      .values({ name, examDate, isDemo: false })
      .returning();
    return mapExamBatch(rows[0], 0, 0);
  }

  async updateExam(examId: string, input: ExamPatchInput): Promise<ExamBatch> {
    const existing = await this.findExamRow(examId);
    const patch: Partial<typeof examBatchTable.$inferInsert> = {};
    if (input?.name !== undefined) {
      patch.name = this.normalizeExamName(input.name);
    }
    if (input?.examDate !== undefined) {
      patch.examDate = this.normalizeExamDate(input.examDate);
    }
    if (Object.keys(patch).length === 0) {
      const stats = await this.getExamStats(existing.id);
      return mapExamBatch(existing, stats.scoreCount, stats.studentCount);
    }
    patch.updatedAt = new Date();
    const rows: ExamRow[] = await this.db
      .update(examBatchTable)
      .set(patch)
      .where(eq(examBatchTable.id, existing.id))
      .returning();
    if (rows.length === 0) {
      throw new NotFoundException('考试批次不存在');
    }
    const stats = await this.getExamStats(existing.id);
    return mapExamBatch(rows[0], stats.scoreCount, stats.studentCount);
  }

  async deleteExam(examId: string): Promise<{ success: boolean }> {
    const rows = await this.db
      .delete(examBatchTable)
      .where(eq(examBatchTable.id, examId))
      .returning({ id: examBatchTable.id });
    if (rows.length === 0) {
      throw new NotFoundException('考试批次不存在');
    }
    return { success: true };
  }

  async getExamDetail(examId: string): Promise<ExamDetail> {
    const examRow = await this.findExamRow(examId);
    const [stats, scoreRows] = await Promise.all([
      this.getExamStats(examRow.id),
      this.db
        .select()
        .from(scoreRecordTable)
        .where(eq(scoreRecordTable.examId, examRow.id))
        .orderBy(asc(scoreRecordTable.studentNo), asc(scoreRecordTable.subject)),
    ]);
    return {
      exam: mapExamBatch(examRow, stats.scoreCount, stats.studentCount),
      scores: (scoreRows as ScoreRow[]).map((row: ScoreRow) => mapScoreRecord(row)),
    };
  }

  async listScores(
    examId: string,
    pageRaw: string | undefined,
    pageSizeRaw: string | undefined,
    keywordRaw: string | undefined,
  ): Promise<ScoreListResult> {
    const examRow = await this.findExamRow(examId);
    const page = this.parsePositiveInt(pageRaw, 1, 100000);
    const pageSize = this.parsePositiveInt(pageSizeRaw, 20, 100);
    const keyword = (keywordRaw ?? '').trim();

    const conditions: SQL[] = [eq(scoreRecordTable.examId, examRow.id)];
    if (keyword) {
      const pattern = `%${escapeLike(keyword)}%`;
      const keywordCondition = or(
        ilike(scoreRecordTable.studentNo, pattern),
        ilike(scoreRecordTable.studentName, pattern),
        ilike(scoreRecordTable.subject, pattern),
      );
      if (keywordCondition) conditions.push(keywordCondition);
    }
    const where = and(...conditions);

    const totalRows = await this.db
      .select({ total: count() })
      .from(scoreRecordTable)
      .where(where);
    const total = totalRows[0]?.total ?? 0;
    let items: ScoreRow[] = [];
    if (total > 0) {
      items = await this.db
        .select()
        .from(scoreRecordTable)
        .where(where)
        .orderBy(
          asc(scoreRecordTable.studentNo),
          asc(scoreRecordTable.subject),
          asc(scoreRecordTable.createdAt),
        )
        .limit(pageSize)
        .offset((page - 1) * pageSize);
    }
    return {
      items: items.map((row: ScoreRow) => mapScoreRecord(row)),
      total,
      page,
      pageSize,
    };
  }

  async exportScores(examId: string): Promise<ScoreRecord[]> {
    const examRow = await this.findExamRow(examId);
    const rows: ScoreRow[] = await this.db
      .select()
      .from(scoreRecordTable)
      .where(eq(scoreRecordTable.examId, examRow.id))
      .orderBy(asc(scoreRecordTable.studentNo), asc(scoreRecordTable.subject));
    return rows.map((row: ScoreRow) => mapScoreRecord(row));
  }

  async createScore(examId: string, input: ScoreInput): Promise<ScoreRecord> {
    const examRow = await this.findExamRow(examId);
    const studentNo = this.normalizeRequiredText(input?.studentNo, '请输入学号', 64);
    const studentName = this.normalizeRequiredText(input?.studentName, '请输入姓名', 100);
    const subject = this.normalizeRequiredText(input?.subject, '请输入科目', 100);
    const score = this.normalizeScore(input?.score);
    const grade = this.normalizeGrade(input?.grade, score);
    const rows: ScoreRow[] = await this.db
      .insert(scoreRecordTable)
      .values({
        examId: examRow.id,
        studentNo,
        studentName,
        subject,
        score: String(score),
        grade,
        isDemo: false,
      })
      .returning();
    return mapScoreRecord(rows[0]);
  }

  async updateScore(scoreId: string, input: ScorePatchInput): Promise<ScoreRecord> {
    const existingRows: ScoreRow[] = await this.db
      .select()
      .from(scoreRecordTable)
      .where(eq(scoreRecordTable.id, scoreId))
      .limit(1);
    if (existingRows.length === 0) {
      throw new NotFoundException('成绩记录不存在');
    }
    const existing = existingRows[0];
    const patch: Partial<typeof scoreRecordTable.$inferInsert> = {};
    if (input?.studentNo !== undefined) {
      patch.studentNo = this.normalizeRequiredText(input.studentNo, '请输入学号', 64);
    }
    if (input?.studentName !== undefined) {
      patch.studentName = this.normalizeRequiredText(input.studentName, '请输入姓名', 100);
    }
    if (input?.subject !== undefined) {
      patch.subject = this.normalizeRequiredText(input.subject, '请输入科目', 100);
    }
    let nextScore = Number(existing.score);
    if (input?.score !== undefined) {
      nextScore = this.normalizeScore(input.score);
      patch.score = String(nextScore);
    }
    if (input?.grade !== undefined) {
      const text = typeof input.grade === 'string' ? input.grade.trim() : '';
      if (text) {
        if (text.length > 20) {
          throw new BadRequestException('等级最多 20 个字符');
        }
        patch.grade = text;
      } else {
        patch.grade = computeGrade(nextScore);
      }
    }
    if (Object.keys(patch).length === 0) {
      return mapScoreRecord(existing);
    }
    patch.updatedAt = new Date();
    const rows: ScoreRow[] = await this.db
      .update(scoreRecordTable)
      .set(patch)
      .where(eq(scoreRecordTable.id, existing.id))
      .returning();
    if (rows.length === 0) {
      throw new NotFoundException('成绩记录不存在');
    }
    return mapScoreRecord(rows[0]);
  }

  async deleteScore(scoreId: string): Promise<{ success: boolean }> {
    const rows = await this.db
      .delete(scoreRecordTable)
      .where(eq(scoreRecordTable.id, scoreId))
      .returning({ id: scoreRecordTable.id });
    if (rows.length === 0) {
      throw new NotFoundException('成绩记录不存在');
    }
    return { success: true };
  }

  previewImport(rows: unknown): ImportPreview {
    return parseScoreRows(rows).preview;
  }

  async commitImport(examId: string, rowsInput: unknown): Promise<ImportCommitResult> {
    const examRow = await this.findExamRow(examId);
    const rawRows: unknown[] = Array.isArray(rowsInput) ? rowsInput : [];
    if (Math.max(rawRows.length - 1, 0) > MAX_IMPORT_ROWS) {
      throw new BadRequestException('一次最多导入 2000 条成绩');
    }
    const parsed = parseScoreRows(rawRows);
    const errors = parsed.preview.errors;
    const skipped = parsed.preview.invalidCount;
    if (parsed.valid.length === 0) {
      return { inserted: 0, updated: 0, skipped, errors };
    }

    const dedupMap = new Map<string, ImportRow>();
    for (const row of parsed.valid) {
      dedupMap.set(`${row.studentNo}\u0000${row.subject}`, row);
    }
    const rowsToCommit: ImportRow[] = Array.from(dedupMap.values());

    const result = await this.db.transaction(async (tx) => {
      const existingScores = await tx
        .select({
          id: scoreRecordTable.id,
          studentNo: scoreRecordTable.studentNo,
          subject: scoreRecordTable.subject,
        })
        .from(scoreRecordTable)
        .where(eq(scoreRecordTable.examId, examRow.id));
      const existingMap = new Map<string, string>();
      for (const row of existingScores) {
        existingMap.set(`${row.studentNo}\u0000${row.subject}`, row.id);
      }
      let inserted = 0;
      let updated = 0;
      const now = new Date();
      for (const row of rowsToCommit) {
        const key = `${row.studentNo}\u0000${row.subject}`;
        const existingId = existingMap.get(key);
        if (existingId) {
          await tx
            .update(scoreRecordTable)
            .set({ score: String(row.score), grade: row.grade, updatedAt: now })
            .where(eq(scoreRecordTable.id, existingId));
          updated += 1;
        } else {
          const created = await tx
            .insert(scoreRecordTable)
            .values({
              examId: examRow.id,
              studentNo: row.studentNo,
              studentName: row.studentName,
              subject: row.subject,
              score: String(row.score),
              grade: row.grade,
              isDemo: false,
            })
            .returning({ id: scoreRecordTable.id });
          existingMap.set(key, created[0].id);
          inserted += 1;
        }
      }
      return { inserted, updated };
    });

    return { inserted: result.inserted, updated: result.updated, skipped, errors };
  }
}
