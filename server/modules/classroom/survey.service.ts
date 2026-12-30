import { randomInt } from 'node:crypto';
import {
  BadRequestException,
  ConflictException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PG_DATABASE, type PostgresJsDatabase } from '@lark-apaas/fullstack-nestjs-core';
import { and, asc, count, desc, eq, inArray } from 'drizzle-orm';
import {
  surveyQuestionTable,
  surveyResponseTable,
  surveyTable,
} from '@server/database/schema';
import type {
  AnswerValue,
  OptionStat,
  QuestionStat,
  QuestionType,
  RatingDistributionItem,
  SurveyDetail,
  SurveyQuestion,
  SurveyQuestionInput,
  SurveyResponseItem,
  SurveyResults,
  SurveySummary,
  SurveyUpsertRequest,
  TextAnswerItem,
} from '@shared/api.interface';
import { isQuestionType } from '@shared/api.interface';
import {
  extractPostgresErrorCode,
  mapSurveyQuestion,
  mapSurveySummary,
  parseAnswers,
  round1,
  type SurveyQuestionRow,
  type SurveyRow,
} from './classroom.util';
import type { SurveyStatusRequest } from './dto/classroom.dto';

type ResponseRow = typeof surveyResponseTable.$inferSelect;

interface NormalizedQuestion {
  id: string | null;
  title: string;
  type: QuestionType;
  required: boolean;
  options: string[];
  ratingMax: number | null;
}

interface NormalizedSurveyInput {
  title: string;
  description: string;
  isAnonymous: boolean;
  deadline: Date | null;
  isOpen: boolean;
  questions: NormalizedQuestion[];
}

interface ParsedResponse {
  row: ResponseRow;
  answers: Record<string, AnswerValue>;
}

const CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

function normalizeDeadline(value: unknown): Date | null {
  if (value === undefined || value === null) return null;
  if (typeof value !== 'string') {
    throw new BadRequestException('截止时间格式不正确');
  }
  const trimmed = value.trim();
  if (!trimmed) return null;
  const date = new Date(trimmed);
  if (Number.isNaN(date.getTime())) {
    throw new BadRequestException('截止时间格式不正确');
  }
  return date;
}

function normalizeQuestion(raw: unknown, index: number): NormalizedQuestion {
  const position = index + 1;
  const item: Partial<SurveyQuestionInput> =
    typeof raw === 'object' && raw !== null ? (raw as Partial<SurveyQuestionInput>) : {};
  const title = typeof item.title === 'string' ? item.title.trim() : '';
  if (!title) {
    throw new BadRequestException(`第 ${position} 题题目不能为空`);
  }
  const typeRaw = typeof item.type === 'string' ? item.type : '';
  if (!isQuestionType(typeRaw)) {
    throw new BadRequestException(`第 ${position} 题题型不正确`);
  }
  const type: QuestionType = typeRaw;
  const required = item.required === true;
  const id = typeof item.id === 'string' && item.id.trim() !== '' ? item.id.trim() : null;

  if (type === 'single' || type === 'multiple') {
    const options: string[] = [];
    const rawOptions: unknown = item.options;
    if (Array.isArray(rawOptions)) {
      for (const option of rawOptions) {
        const text = typeof option === 'string' ? option.trim() : '';
        if (text && !options.includes(text)) options.push(text);
      }
    }
    if (options.length < 2) {
      throw new BadRequestException(`第 ${position} 题至少需要 2 个选项`);
    }
    return { id, title, type, required, options, ratingMax: null };
  }

  if (type === 'rating') {
    const rawMax: unknown = item.ratingMax;
    let ratingMax = 5;
    if (rawMax !== undefined && rawMax !== null) {
      if (rawMax === 5) ratingMax = 5;
      else if (rawMax === 10) ratingMax = 10;
      else throw new BadRequestException(`第 ${position} 题打分范围只能是 5 或 10`);
    }
    return { id, title, type, required, options: [], ratingMax };
  }

  return { id, title, type, required, options: [], ratingMax: null };
}

function normalizeSurveyInput(body: SurveyUpsertRequest): NormalizedSurveyInput {
  const title = typeof body?.title === 'string' ? body.title.trim() : '';
  if (!title) {
    throw new BadRequestException('请输入问卷标题');
  }
  if (title.length > 200) {
    throw new BadRequestException('问卷标题最多 200 个字符');
  }
  const description = typeof body?.description === 'string' ? body.description.trim() : '';
  const isAnonymous = typeof body?.isAnonymous === 'boolean' ? body.isAnonymous : true;
  const isOpen = typeof body?.isOpen === 'boolean' ? body.isOpen : true;
  const deadline = normalizeDeadline(body?.deadline);
  const rawQuestions: unknown = body?.questions;
  if (!Array.isArray(rawQuestions) || rawQuestions.length === 0) {
    throw new BadRequestException('请至少添加一道题目');
  }
  const questions: NormalizedQuestion[] = rawQuestions.map((raw: unknown, index: number) =>
    normalizeQuestion(raw, index),
  );
  return { title, description, isAnonymous, deadline, isOpen, questions };
}

@Injectable()
export class SurveyService {
  constructor(@Inject(PG_DATABASE) private readonly db: PostgresJsDatabase) {}

  private async pickUniqueCode(): Promise<string> {
    for (let attempt = 0; attempt < 10; attempt += 1) {
      let code = '';
      for (let index = 0; index < 6; index += 1) {
        code += CODE_ALPHABET[randomInt(0, CODE_ALPHABET.length)];
      }
      const rows = await this.db
        .select({ id: surveyTable.id })
        .from(surveyTable)
        .where(eq(surveyTable.code, code))
        .limit(1);
      if (rows.length === 0) return code;
    }
    throw new ConflictException('问卷码生成失败，请稍后重试');
  }

  private async findSurveyRow(surveyId: string): Promise<SurveyRow> {
    const rows: SurveyRow[] = await this.db
      .select()
      .from(surveyTable)
      .where(eq(surveyTable.id, surveyId))
      .limit(1);
    if (rows.length === 0) {
      throw new NotFoundException('问卷不存在');
    }
    return rows[0];
  }

  private async getQuestionRows(surveyId: string): Promise<SurveyQuestionRow[]> {
    return this.db
      .select()
      .from(surveyQuestionTable)
      .where(eq(surveyQuestionTable.surveyId, surveyId))
      .orderBy(asc(surveyQuestionTable.sortOrder), asc(surveyQuestionTable.createdAt));
  }

  private async countResponses(surveyId: string): Promise<number> {
    const rows = await this.db
      .select({ total: count() })
      .from(surveyResponseTable)
      .where(eq(surveyResponseTable.surveyId, surveyId));
    return rows[0]?.total ?? 0;
  }

  private async buildSummary(surveyId: string): Promise<SurveySummary> {
    const surveyRow = await this.findSurveyRow(surveyId);
    const [responseCount, questionRows] = await Promise.all([
      this.countResponses(surveyId),
      this.getQuestionRows(surveyId),
    ]);
    return mapSurveySummary(surveyRow, responseCount, questionRows.length);
  }

  async listSurveys(): Promise<SurveySummary[]> {
    const surveyRows: SurveyRow[] = await this.db
      .select()
      .from(surveyTable)
      .orderBy(desc(surveyTable.createdAt));
    if (surveyRows.length === 0) return [];
    const [responseStats, questionStats] = await Promise.all([
      this.db
        .select({ surveyId: surveyResponseTable.surveyId, total: count() })
        .from(surveyResponseTable)
        .groupBy(surveyResponseTable.surveyId),
      this.db
        .select({ surveyId: surveyQuestionTable.surveyId, total: count() })
        .from(surveyQuestionTable)
        .groupBy(surveyQuestionTable.surveyId),
    ]);
    const responseMap = new Map<string, number>();
    for (const row of responseStats) {
      responseMap.set(row.surveyId, row.total);
    }
    const questionMap = new Map<string, number>();
    for (const row of questionStats) {
      questionMap.set(row.surveyId, row.total);
    }
    return surveyRows.map((row: SurveyRow) =>
      mapSurveySummary(row, responseMap.get(row.id) ?? 0, questionMap.get(row.id) ?? 0),
    );
  }

  async createSurvey(body: SurveyUpsertRequest): Promise<SurveyDetail> {
    const input = normalizeSurveyInput(body);
    const code = await this.pickUniqueCode();
    let surveyId = '';
    try {
      surveyId = await this.db.transaction(async (tx) => {
        const created = await tx
          .insert(surveyTable)
          .values({
            title: input.title,
            description: input.description,
            code,
            isAnonymous: input.isAnonymous,
            deadline: input.deadline,
            isOpen: input.isOpen,
            isDemo: false,
          })
          .returning({ id: surveyTable.id });
        const newSurveyId = created[0].id;
        await tx.insert(surveyQuestionTable).values(
          input.questions.map((question: NormalizedQuestion, index: number) => ({
            surveyId: newSurveyId,
            title: question.title,
            type: question.type,
            required: question.required,
            options: question.options,
            ratingMax: question.ratingMax,
            sortOrder: index,
          })),
        );
        return newSurveyId;
      });
    } catch (error: unknown) {
      if (extractPostgresErrorCode(error) === '23505') {
        throw new ConflictException('问卷码生成失败，请重试');
      }
      throw error;
    }
    return this.getSurveyDetail(surveyId);
  }

  async getSurveyDetail(surveyId: string): Promise<SurveyDetail> {
    const surveyRow = await this.findSurveyRow(surveyId);
    const [questionRows, responseCount] = await Promise.all([
      this.getQuestionRows(surveyId),
      this.countResponses(surveyId),
    ]);
    return {
      ...mapSurveySummary(surveyRow, responseCount, questionRows.length),
      questions: questionRows.map((row: SurveyQuestionRow) => mapSurveyQuestion(row)),
    };
  }

  async updateSurvey(surveyId: string, body: SurveyUpsertRequest): Promise<SurveyDetail> {
    const existing = await this.findSurveyRow(surveyId);
    const input = normalizeSurveyInput(body);
    await this.db.transaction(async (tx) => {
      const updated = await tx
        .update(surveyTable)
        .set({
          title: input.title,
          description: input.description,
          isAnonymous: input.isAnonymous,
          deadline: input.deadline,
          isOpen: input.isOpen,
          updatedAt: new Date(),
        })
        .where(eq(surveyTable.id, existing.id))
        .returning({ id: surveyTable.id });
      if (updated.length === 0) {
        throw new NotFoundException('问卷不存在');
      }

      const existingQuestions = await tx
        .select({ id: surveyQuestionTable.id })
        .from(surveyQuestionTable)
        .where(eq(surveyQuestionTable.surveyId, existing.id));
      const existingIds = new Set<string>(existingQuestions.map((row) => row.id));
      const keptIds = new Set<string>();

      for (let index = 0; index < input.questions.length; index += 1) {
        const question = input.questions[index];
        const questionId = question.id;
        const canUpdate =
          questionId !== null && existingIds.has(questionId) && !keptIds.has(questionId);
        if (questionId !== null && canUpdate) {
          keptIds.add(questionId);
          await tx
            .update(surveyQuestionTable)
            .set({
              title: question.title,
              type: question.type,
              required: question.required,
              options: question.options,
              ratingMax: question.ratingMax,
              sortOrder: index,
              updatedAt: new Date(),
            })
            .where(
              and(
                eq(surveyQuestionTable.id, questionId),
                eq(surveyQuestionTable.surveyId, existing.id),
              ),
            );
        } else {
          await tx.insert(surveyQuestionTable).values({
            surveyId: existing.id,
            title: question.title,
            type: question.type,
            required: question.required,
            options: question.options,
            ratingMax: question.ratingMax,
            sortOrder: index,
          });
        }
      }

      const toDelete: string[] = [];
      for (const id of existingIds) {
        if (!keptIds.has(id)) toDelete.push(id);
      }
      if (toDelete.length > 0) {
        await tx
          .delete(surveyQuestionTable)
          .where(
            and(
              eq(surveyQuestionTable.surveyId, existing.id),
              inArray(surveyQuestionTable.id, toDelete),
            ),
          );
      }
    });
    return this.getSurveyDetail(existing.id);
  }

  async setSurveyStatus(surveyId: string, body: SurveyStatusRequest): Promise<SurveySummary> {
    const isOpen = body?.isOpen;
    if (typeof isOpen !== 'boolean') {
      throw new BadRequestException('参数不正确');
    }
    const existing = await this.findSurveyRow(surveyId);
    const updated = await this.db
      .update(surveyTable)
      .set({ isOpen, updatedAt: new Date() })
      .where(eq(surveyTable.id, existing.id))
      .returning({ id: surveyTable.id });
    if (updated.length === 0) {
      throw new NotFoundException('问卷不存在');
    }
    return this.buildSummary(existing.id);
  }

  async deleteSurvey(surveyId: string): Promise<{ success: boolean }> {
    const rows = await this.db
      .delete(surveyTable)
      .where(eq(surveyTable.id, surveyId))
      .returning({ id: surveyTable.id });
    if (rows.length === 0) {
      throw new NotFoundException('问卷不存在');
    }
    return { success: true };
  }

  private buildQuestionStat(question: SurveyQuestion, parsed: ParsedResponse[]): QuestionStat {
    if (question.type === 'single') {
      let answeredCount = 0;
      const counts = new Map<string, number>();
      for (const item of parsed) {
        const value = item.answers[question.id];
        if (typeof value === 'string' && value.trim() !== '') {
          answeredCount += 1;
          if (question.options.includes(value)) {
            counts.set(value, (counts.get(value) ?? 0) + 1);
          }
        }
      }
      const options: OptionStat[] = question.options.map((label: string) => {
        const optionCount = counts.get(label) ?? 0;
        return {
          label,
          count: optionCount,
          percent: answeredCount > 0 ? round1((optionCount / answeredCount) * 100) : 0,
        };
      });
      return {
        questionId: question.id,
        title: question.title,
        type: question.type,
        answeredCount,
        options,
      };
    }

    if (question.type === 'multiple') {
      let answeredCount = 0;
      const counts = new Map<string, number>();
      for (const item of parsed) {
        const value = item.answers[question.id];
        if (Array.isArray(value) && value.length > 0) {
          answeredCount += 1;
          for (const option of question.options) {
            if (value.includes(option)) {
              counts.set(option, (counts.get(option) ?? 0) + 1);
            }
          }
        }
      }
      const options: OptionStat[] = question.options.map((label: string) => {
        const optionCount = counts.get(label) ?? 0;
        return {
          label,
          count: optionCount,
          percent: answeredCount > 0 ? round1((optionCount / answeredCount) * 100) : 0,
        };
      });
      return {
        questionId: question.id,
        title: question.title,
        type: question.type,
        answeredCount,
        options,
      };
    }

    if (question.type === 'rating') {
      const max = question.ratingMax ?? 5;
      let answeredCount = 0;
      let sum = 0;
      const scoreCounts = new Map<number, number>();
      for (const item of parsed) {
        const value = item.answers[question.id];
        if (typeof value === 'number' && Number.isInteger(value) && value >= 1 && value <= max) {
          answeredCount += 1;
          sum += value;
          scoreCounts.set(value, (scoreCounts.get(value) ?? 0) + 1);
        }
      }
      const distribution: RatingDistributionItem[] = [];
      for (let score = 1; score <= max; score += 1) {
        distribution.push({ score, count: scoreCounts.get(score) ?? 0 });
      }
      return {
        questionId: question.id,
        title: question.title,
        type: question.type,
        answeredCount,
        average: answeredCount > 0 ? round1(sum / answeredCount) : null,
        distribution,
      };
    }

    const textAnswers: TextAnswerItem[] = [];
    for (const item of parsed) {
      const value = item.answers[question.id];
      if (typeof value === 'string' && value.trim() !== '') {
        textAnswers.push({
          responseId: item.row.id,
          respondentName: item.row.respondentName ?? null,
          respondentNo: item.row.respondentNo ?? null,
          answer: value.trim(),
          createdAt: item.row.createdAt.toISOString(),
        });
      }
    }
    return {
      questionId: question.id,
      title: question.title,
      type: question.type,
      answeredCount: textAnswers.length,
      textAnswers,
    };
  }

  async getSurveyResults(surveyId: string): Promise<SurveyResults> {
    const surveyRow = await this.findSurveyRow(surveyId);
    const [questionRows, totalRows, responseRows] = await Promise.all([
      this.getQuestionRows(surveyId),
      this.db
        .select({ total: count() })
        .from(surveyResponseTable)
        .where(eq(surveyResponseTable.surveyId, surveyId)),
      this.db
        .select()
        .from(surveyResponseTable)
        .where(eq(surveyResponseTable.surveyId, surveyId))
        .orderBy(desc(surveyResponseTable.createdAt))
        .limit(2000),
    ]);
    const questions: SurveyQuestion[] = questionRows.map((row: SurveyQuestionRow) =>
      mapSurveyQuestion(row),
    );
    const responseCount = totalRows[0]?.total ?? 0;
    const isAnonymous = surveyRow.isAnonymous;
    const parsed: ParsedResponse[] = (responseRows as ResponseRow[]).map((row: ResponseRow) => ({
      row,
      answers: parseAnswers(row.answers),
    }));
    const stats: QuestionStat[] = questions.map((question: SurveyQuestion) =>
      this.buildQuestionStat(question, parsed),
    );
    const responses: SurveyResponseItem[] = parsed.map((item: ParsedResponse) => ({
      id: item.row.id,
      respondentName: isAnonymous ? null : (item.row.respondentName ?? null),
      respondentNo: isAnonymous ? null : (item.row.respondentNo ?? null),
      createdAt: item.row.createdAt.toISOString(),
      answers: item.answers,
    }));
    return {
      survey: mapSurveySummary(surveyRow, responseCount, questions.length),
      questions,
      responseCount,
      stats,
      responses,
    };
  }
}
