import { randomInt } from 'node:crypto';
import {
  BadRequestException,
  ConflictException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PG_DATABASE, type PostgresJsDatabase } from '@lark-apaas/fullstack-nestjs-core';
import { and, asc, count, eq, inArray, sql } from 'drizzle-orm';
import {
  examBatchTable,
  scoreRecordTable,
  surveyQuestionTable,
  surveyResponseTable,
  surveyTable,
} from '@server/database/schema';
import type {
  AnswerValue,
  DemoSeedResult,
  PublicStatus,
  PublicSurveyInfo,
  PublicSurveyResult,
  QuestionType,
  StudentExamResult,
  StudentQueryResult,
  SubjectScore,
  SurveyQuestion,
  SurveySubmitRequest,
  SurveySubmitResponse,
} from '@shared/api.interface';
import {
  computeGrade,
  extractPostgresErrorCode,
  formatDateOnly,
  mapSurveyQuestion,
  round1,
} from './classroom.util';

const CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

const DEMO_SUBJECTS: string[] = ['语文', '数学', '英语', '科学'];

const DEMO_STUDENTS: Array<{ studentNo: string; studentName: string; scores: number[] }> = [
  { studentNo: '20250101', studentName: '张明', scores: [92.5, 88, 95.5, 90] },
  { studentNo: '20250102', studentName: '李思雨', scores: [86, 91.5, 89, 84] },
  { studentNo: '20250103', studentName: '王浩然', scores: [78.5, 82, 75, 80.5] },
  { studentNo: '20250104', studentName: '陈欣怡', scores: [94, 96, 92.5, 93] },
  { studentNo: '20250105', studentName: '刘子轩', scores: [68.5, 72, 65, 70] },
  { studentNo: '20250106', studentName: '赵梦琪', scores: [88.5, 85, 90, 87] },
  { studentNo: '20250107', studentName: '周天宇', scores: [74, 79.5, 71, 76.5] },
  { studentNo: '20250108', studentName: '吴佳宁', scores: [82, 77.5, 84, 86.5] },
];

interface DemoQuestionSeed {
  title: string;
  type: QuestionType;
  required: boolean;
  options: string[];
  ratingMax: number | null;
  sortOrder: number;
}

const DEMO_QUESTIONS: DemoQuestionSeed[] = [
  {
    title: '你对本学期的学习节奏满意吗？',
    type: 'single',
    required: true,
    options: ['很满意', '比较满意', '一般', '不太满意'],
    ratingMax: null,
    sortOrder: 0,
  },
  {
    title: '你希望班级增加哪些活动？',
    type: 'multiple',
    required: true,
    options: ['读书分享', '体育活动', '科学实验', '社会实践'],
    ratingMax: null,
    sortOrder: 1,
  },
  {
    title: '你对班级学习氛围打几分？',
    type: 'rating',
    required: true,
    options: [],
    ratingMax: 5,
    sortOrder: 2,
  },
  {
    title: '你还有什么想对老师说的？',
    type: 'text',
    required: false,
    options: [],
    ratingMax: null,
    sortOrder: 3,
  },
];

@Injectable()
export class PublicService {
  constructor(@Inject(PG_DATABASE) private readonly db: PostgresJsDatabase) {}

  async getStatus(): Promise<PublicStatus> {
    const [examAgg, surveyAgg, demoExam, demoSurvey, demoScore] = await Promise.all([
      this.db.select({ total: count() }).from(examBatchTable),
      this.db.select({ total: count() }).from(surveyTable),
      this.db
        .select({ id: examBatchTable.id })
        .from(examBatchTable)
        .where(eq(examBatchTable.isDemo, true))
        .limit(1),
      this.db
        .select({ id: surveyTable.id })
        .from(surveyTable)
        .where(eq(surveyTable.isDemo, true))
        .limit(1),
      this.db
        .select({ id: scoreRecordTable.id })
        .from(scoreRecordTable)
        .where(eq(scoreRecordTable.isDemo, true))
        .limit(1),
    ]);
    const hasExams = (examAgg[0]?.total ?? 0) > 0;
    const hasSurveys = (surveyAgg[0]?.total ?? 0) > 0;
    const hasDemoData = demoExam.length > 0 || demoSurvey.length > 0 || demoScore.length > 0;
    return { hasAnyData: hasExams || hasSurveys, hasDemoData, hasExams, hasSurveys };
  }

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

  async seedDemo(): Promise<DemoSeedResult> {
    const [demoExamRows, demoSurveyRows] = await Promise.all([
      this.db
        .select({ id: examBatchTable.id })
        .from(examBatchTable)
        .where(eq(examBatchTable.isDemo, true))
        .limit(1),
      this.db
        .select({ id: surveyTable.id })
        .from(surveyTable)
        .where(eq(surveyTable.isDemo, true))
        .limit(1),
    ]);
    if (demoExamRows.length > 0 || demoSurveyRows.length > 0) {
      return { seeded: false };
    }

    const examDate = formatDateOnly(new Date(Date.now() - 30 * 24 * 60 * 60 * 1000));
    const deadline = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000);

    let demoCode = 'DEMO26';
    const existingCode = await this.db
      .select({ id: surveyTable.id })
      .from(surveyTable)
      .where(eq(surveyTable.code, demoCode))
      .limit(1);
    if (existingCode.length > 0) {
      demoCode = await this.pickUniqueCode();
    }

    await this.db.transaction(async (tx) => {
      const [examRow] = await tx
        .insert(examBatchTable)
        .values({ name: '期中考试（示例）', examDate, isDemo: true })
        .returning({ id: examBatchTable.id });

      const scoreValues: Array<typeof scoreRecordTable.$inferInsert> = [];
      for (const student of DEMO_STUDENTS) {
        DEMO_SUBJECTS.forEach((subject: string, index: number) => {
          const score = student.scores[index];
          scoreValues.push({
            examId: examRow.id,
            studentNo: student.studentNo,
            studentName: student.studentName,
            subject,
            score: String(score),
            grade: computeGrade(score),
            isDemo: true,
          });
        });
      }
      await tx.insert(scoreRecordTable).values(scoreValues);

      const [surveyRow] = await tx
        .insert(surveyTable)
        .values({
          title: '本学期学习情况小调查（示例）',
          description: '花一两分钟说说这学期的感受，你的想法会帮老师把后面的课安排得更好。',
          code: demoCode,
          isAnonymous: true,
          isOpen: true,
          deadline,
          isDemo: true,
        })
        .returning({ id: surveyTable.id });

      const questionRows = await tx
        .insert(surveyQuestionTable)
        .values(
          DEMO_QUESTIONS.map((question: DemoQuestionSeed) => ({
            surveyId: surveyRow.id,
            title: question.title,
            type: question.type,
            required: question.required,
            options: question.options,
            ratingMax: question.ratingMax,
            sortOrder: question.sortOrder,
          })),
        )
        .returning({ id: surveyQuestionTable.id, sortOrder: surveyQuestionTable.sortOrder });

      const orderedQuestions = [...questionRows].sort(
        (a: { sortOrder: number }, b: { sortOrder: number }) => a.sortOrder - b.sortOrder,
      );
      const [q1, q2, q3, q4] = orderedQuestions;

      const responseValues: Array<typeof surveyResponseTable.$inferInsert> = [
        {
          surveyId: surveyRow.id,
          clientId: 'demo_client_1',
          respondentName: null,
          respondentNo: null,
          answers: {
            [q1.id]: '很满意',
            [q2.id]: ['读书分享', '科学实验'],
            [q3.id]: 5,
            [q4.id]: '谢谢老师，这学期学到了很多。',
          },
        },
        {
          surveyId: surveyRow.id,
          clientId: 'demo_client_2',
          respondentName: null,
          respondentNo: null,
          answers: {
            [q1.id]: '比较满意',
            [q2.id]: ['体育活动', '社会实践'],
            [q3.id]: 4,
            [q4.id]: '希望多一些动手实验的机会。',
          },
        },
        {
          surveyId: surveyRow.id,
          clientId: 'demo_client_3',
          respondentName: null,
          respondentNo: null,
          answers: {
            [q1.id]: '一般',
            [q2.id]: ['读书分享'],
            [q3.id]: 3,
          },
        },
      ];
      await tx.insert(surveyResponseTable).values(responseValues);
    });

    return { seeded: true };
  }

  async queryStudentScores(
    studentNoInput: string,
    studentNameInput: string,
  ): Promise<StudentQueryResult> {
    const studentNo = (studentNoInput ?? '').trim();
    const studentName = (studentNameInput ?? '').trim();
    if (!studentNo || !studentName) {
      throw new BadRequestException('请输入学号和姓名');
    }

    const rows = await this.db
      .select({
        id: scoreRecordTable.id,
        examId: scoreRecordTable.examId,
        studentNo: scoreRecordTable.studentNo,
        studentName: scoreRecordTable.studentName,
        subject: scoreRecordTable.subject,
        score: scoreRecordTable.score,
        grade: scoreRecordTable.grade,
        createdAt: scoreRecordTable.createdAt,
        examName: examBatchTable.name,
        examDate: examBatchTable.examDate,
        examCreatedAt: examBatchTable.createdAt,
      })
      .from(scoreRecordTable)
      .innerJoin(examBatchTable, eq(scoreRecordTable.examId, examBatchTable.id))
      .where(eq(scoreRecordTable.studentNo, studentNo));

    type ScoreQueryRow = (typeof rows)[number];
    const matched: ScoreQueryRow[] = rows.filter(
      (row: ScoreQueryRow) => row.studentName.trim() === studentName,
    );
    if (matched.length === 0) {
      throw new BadRequestException('学号与姓名不匹配，请核对后重试');
    }

    const examIds: string[] = Array.from(new Set<string>(matched.map((row: ScoreQueryRow) => row.examId)));
    const totalsRows = await this.db
      .select({
        examId: scoreRecordTable.examId,
        studentNo: scoreRecordTable.studentNo,
        total: sql<string>`sum(${scoreRecordTable.score})`,
      })
      .from(scoreRecordTable)
      .where(inArray(scoreRecordTable.examId, examIds))
      .groupBy(scoreRecordTable.examId, scoreRecordTable.studentNo);

    const totalsByExam = new Map<string, Map<string, number>>();
    for (const row of totalsRows) {
      let examTotals = totalsByExam.get(row.examId);
      if (!examTotals) {
        examTotals = new Map<string, number>();
        totalsByExam.set(row.examId, examTotals);
      }
      examTotals.set(row.studentNo, Number(row.total));
    }

    const grouped = new Map<string, ScoreQueryRow[]>();
    for (const row of matched) {
      const list = grouped.get(row.examId);
      if (list) list.push(row);
      else grouped.set(row.examId, [row]);
    }

    const exams: StudentExamResult[] = [];
    const examMeta = new Map<string, { examDate: string | null; createdAt: Date }>();
    for (const [examId, records] of grouped.entries()) {
      const sortedRecords = [...records].sort((a: ScoreQueryRow, b: ScoreQueryRow) => {
        const diff = a.createdAt.getTime() - b.createdAt.getTime();
        return diff !== 0 ? diff : a.subject.localeCompare(b.subject);
      });
      const first = sortedRecords[0];
      const subjects: SubjectScore[] = sortedRecords.map((row: ScoreQueryRow) => ({
        subject: row.subject,
        score: Number(row.score),
        grade: row.grade,
      }));
      const rawTotal = sortedRecords.reduce(
        (sum: number, row: ScoreQueryRow) => sum + Number(row.score),
        0,
      );
      const examTotals = totalsByExam.get(examId) ?? new Map<string, number>();
      let higherCount = 0;
      for (const [no, examTotal] of examTotals.entries()) {
        if (no !== studentNo && examTotal > rawTotal + 1e-6) higherCount += 1;
      }
      exams.push({
        examId,
        examName: first.examName,
        examDate: first.examDate ?? null,
        subjects,
        total: round1(rawTotal),
        average: round1(rawTotal / sortedRecords.length),
        rank: 1 + higherCount,
        totalStudents: examTotals.size > 0 ? examTotals.size : 1,
      });
      examMeta.set(examId, { examDate: first.examDate ?? null, createdAt: first.examCreatedAt });
    }

    exams.sort((a: StudentExamResult, b: StudentExamResult) => {
      const metaA = examMeta.get(a.examId);
      const metaB = examMeta.get(b.examId);
      const dateA = metaA?.examDate ?? null;
      const dateB = metaB?.examDate ?? null;
      if (dateA === dateB) {
        const timeA = metaA?.createdAt.getTime() ?? 0;
        const timeB = metaB?.createdAt.getTime() ?? 0;
        return timeB - timeA;
      }
      if (dateA === null) return 1;
      if (dateB === null) return -1;
      return dateB.localeCompare(dateA);
    });

    return { studentNo, studentName, exams };
  }

  async getPublicSurvey(codeInput: string, clientIdInput: string): Promise<PublicSurveyResult> {
    const code = (codeInput ?? '').trim().toUpperCase();
    const surveyRows = await this.db
      .select()
      .from(surveyTable)
      .where(eq(surveyTable.code, code))
      .limit(1);
    if (surveyRows.length === 0) {
      throw new NotFoundException('问卷不存在或已删除');
    }
    const surveyRow = surveyRows[0];

    const questionRows = await this.db
      .select()
      .from(surveyQuestionTable)
      .where(eq(surveyQuestionTable.surveyId, surveyRow.id))
      .orderBy(asc(surveyQuestionTable.sortOrder), asc(surveyQuestionTable.createdAt));

    const clientId = (clientIdInput ?? '').trim();
    let alreadySubmitted = false;
    if (clientId) {
      const responseRows = await this.db
        .select({ id: surveyResponseTable.id })
        .from(surveyResponseTable)
        .where(
          and(
            eq(surveyResponseTable.surveyId, surveyRow.id),
            eq(surveyResponseTable.clientId, clientId),
          ),
        )
        .limit(1);
      alreadySubmitted = responseRows.length > 0;
    }

    const deadline = surveyRow.deadline ?? null;
    let accepting = true;
    let closedReason: 'closed' | 'expired' | null = null;
    if (!surveyRow.isOpen) {
      accepting = false;
      closedReason = 'closed';
    } else if (deadline !== null && deadline.getTime() < Date.now()) {
      accepting = false;
      closedReason = 'expired';
    }

    const surveyInfo: PublicSurveyInfo = {
      code: surveyRow.code,
      title: surveyRow.title,
      description: surveyRow.description,
      isAnonymous: surveyRow.isAnonymous,
      deadline: deadline ? deadline.toISOString() : null,
      accepting,
      closedReason,
    };

    return {
      survey: surveyInfo,
      questions: questionRows.map((row: (typeof questionRows)[number]) => mapSurveyQuestion(row)),
      alreadySubmitted,
    };
  }

  async submitSurvey(codeInput: string, body: SurveySubmitRequest): Promise<SurveySubmitResponse> {
    const code = (codeInput ?? '').trim().toUpperCase();
    const surveyRows = await this.db
      .select()
      .from(surveyTable)
      .where(eq(surveyTable.code, code))
      .limit(1);
    if (surveyRows.length === 0) {
      throw new NotFoundException('问卷不存在或已删除');
    }
    const surveyRow = surveyRows[0];

    const clientId = typeof body?.clientId === 'string' ? body.clientId.trim() : '';
    if (!clientId) {
      throw new BadRequestException('提交信息不完整，请刷新后重试');
    }

    const existing = await this.db
      .select({ id: surveyResponseTable.id })
      .from(surveyResponseTable)
      .where(
        and(
          eq(surveyResponseTable.surveyId, surveyRow.id),
          eq(surveyResponseTable.clientId, clientId),
        ),
      )
      .limit(1);
    if (existing.length > 0) {
      throw new ConflictException('您已提交过本问卷');
    }

    if (!surveyRow.isOpen) {
      throw new BadRequestException('问卷已关闭，无法提交');
    }
    if (surveyRow.deadline && surveyRow.deadline.getTime() < Date.now()) {
      throw new BadRequestException('问卷已截止，无法提交');
    }

    let respondentName: string | null = null;
    let respondentNo: string | null = null;
    if (!surveyRow.isAnonymous) {
      const name = typeof body.respondentName === 'string' ? body.respondentName.trim() : '';
      const no = typeof body.respondentNo === 'string' ? body.respondentNo.trim() : '';
      if (!name || !no) {
        throw new BadRequestException('请填写姓名和学号');
      }
      respondentName = name;
      respondentNo = no;
    }

    const questionRows = await this.db
      .select()
      .from(surveyQuestionTable)
      .where(eq(surveyQuestionTable.surveyId, surveyRow.id))
      .orderBy(asc(surveyQuestionTable.sortOrder), asc(surveyQuestionTable.createdAt));
    const questions: SurveyQuestion[] = questionRows.map(
      (row: (typeof questionRows)[number]) => mapSurveyQuestion(row),
    );

    const rawAnswers: Record<string, unknown> =
      typeof body?.answers === 'object' && body.answers !== null && !Array.isArray(body.answers)
        ? (body.answers as Record<string, unknown>)
        : {};

    const cleaned: Record<string, AnswerValue> = {};
    questions.forEach((question: SurveyQuestion, index: number) => {
      const value = rawAnswers[question.id];
      const position = index + 1;
      if (question.type === 'single') {
        if (typeof value === 'string' && question.options.includes(value)) {
          cleaned[question.id] = value;
          return;
        }
        if (value === undefined || value === null || value === '') {
          if (question.required) throw new BadRequestException(`请回答第 ${position} 题`);
          return;
        }
        throw new BadRequestException(`第 ${position} 题答案无效`);
      }
      if (question.type === 'multiple') {
        if (value !== undefined && value !== null && !Array.isArray(value)) {
          throw new BadRequestException(`第 ${position} 题答案无效`);
        }
        const list: unknown[] = Array.isArray(value) ? value : [];
        const selected: string[] = [];
        for (const item of list) {
          if (typeof item === 'string' && question.options.includes(item) && !selected.includes(item)) {
            selected.push(item);
          }
        }
        if (selected.length === 0) {
          if (list.length > 0) throw new BadRequestException(`第 ${position} 题答案无效`);
          if (question.required) throw new BadRequestException(`请回答第 ${position} 题`);
          return;
        }
        cleaned[question.id] = selected;
        return;
      }
      if (question.type === 'rating') {
        const max = question.ratingMax ?? 5;
        if (value === undefined || value === null || value === '') {
          if (question.required) throw new BadRequestException(`请回答第 ${position} 题`);
          return;
        }
        const numeric =
          typeof value === 'number'
            ? value
            : typeof value === 'string' && value.trim() !== ''
              ? Number(value)
              : NaN;
        if (!Number.isInteger(numeric) || numeric < 1 || numeric > max) {
          throw new BadRequestException(`第 ${position} 题答案无效`);
        }
        cleaned[question.id] = numeric;
        return;
      }
      if (value === undefined || value === null) {
        if (question.required) throw new BadRequestException(`请回答第 ${position} 题`);
        return;
      }
      if (typeof value !== 'string') {
        throw new BadRequestException(`第 ${position} 题答案无效`);
      }
      const text = value.trim();
      if (!text) {
        if (question.required) throw new BadRequestException(`请回答第 ${position} 题`);
        return;
      }
      cleaned[question.id] = text;
    });

    try {
      await this.db.insert(surveyResponseTable).values({
        surveyId: surveyRow.id,
        clientId,
        respondentName,
        respondentNo,
        answers: cleaned,
      });
    } catch (error: unknown) {
      if (extractPostgresErrorCode(error) === '23505') {
        throw new ConflictException('您已提交过本问卷');
      }
      throw error;
    }
    return { success: true };
  }
}
