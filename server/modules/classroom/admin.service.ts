import { Inject, Injectable } from '@nestjs/common';
import { PG_DATABASE, type PostgresJsDatabase } from '@lark-apaas/fullstack-nestjs-core';
import { count, eq, inArray } from 'drizzle-orm';
import {
  examBatchTable,
  scoreRecordTable,
  surveyQuestionTable,
  surveyResponseTable,
  surveyTable,
} from '@server/database/schema';
import type { DemoClearResult, Overview } from '@shared/api.interface';

@Injectable()
export class AdminService {
  constructor(@Inject(PG_DATABASE) private readonly db: PostgresJsDatabase) {}

  async getOverview(): Promise<Overview> {
    const [
      examAgg,
      surveyAgg,
      scoreAgg,
      responseAgg,
      demoExamAgg,
      demoSurveyAgg,
      demoResponseAgg,
    ] = await Promise.all([
      this.db.select({ total: count() }).from(examBatchTable),
      this.db.select({ total: count() }).from(surveyTable),
      this.db.select({ total: count() }).from(scoreRecordTable),
      this.db.select({ total: count() }).from(surveyResponseTable),
      this.db
        .select({ total: count() })
        .from(examBatchTable)
        .where(eq(examBatchTable.isDemo, true)),
      this.db.select({ total: count() }).from(surveyTable).where(eq(surveyTable.isDemo, true)),
      this.db
        .select({ total: count() })
        .from(surveyResponseTable)
        .innerJoin(surveyTable, eq(surveyResponseTable.surveyId, surveyTable.id))
        .where(eq(surveyTable.isDemo, true)),
    ]);
    const examCount = examAgg[0]?.total ?? 0;
    const surveyCount = surveyAgg[0]?.total ?? 0;
    return {
      examCount,
      scoreCount: scoreAgg[0]?.total ?? 0,
      surveyCount,
      responseCount: responseAgg[0]?.total ?? 0,
      demoExamCount: demoExamAgg[0]?.total ?? 0,
      demoSurveyCount: demoSurveyAgg[0]?.total ?? 0,
      demoResponseCount: demoResponseAgg[0]?.total ?? 0,
      hasAnyData: examCount > 0 || surveyCount > 0,
    };
  }

  async clearDemoData(): Promise<DemoClearResult> {
    const demoExams = await this.db
      .select({ id: examBatchTable.id })
      .from(examBatchTable)
      .where(eq(examBatchTable.isDemo, true));
    const demoSurveys = await this.db
      .select({ id: surveyTable.id })
      .from(surveyTable)
      .where(eq(surveyTable.isDemo, true));
    const demoExamIds: string[] = demoExams.map((row) => row.id);
    const demoSurveyIds: string[] = demoSurveys.map((row) => row.id);

    let deletedScores = 0;
    let deletedResponses = 0;
    if (demoExamIds.length > 0) {
      const scoreRows = await this.db
        .select({ total: count() })
        .from(scoreRecordTable)
        .where(inArray(scoreRecordTable.examId, demoExamIds));
      deletedScores = scoreRows[0]?.total ?? 0;
    }
    if (demoSurveyIds.length > 0) {
      const responseRows = await this.db
        .select({ total: count() })
        .from(surveyResponseTable)
        .where(inArray(surveyResponseTable.surveyId, demoSurveyIds));
      deletedResponses = responseRows[0]?.total ?? 0;
    }

    await this.db.transaction(async (tx) => {
      if (demoExamIds.length > 0) {
        await tx.delete(scoreRecordTable).where(inArray(scoreRecordTable.examId, demoExamIds));
        await tx.delete(examBatchTable).where(inArray(examBatchTable.id, demoExamIds));
      }
      if (demoSurveyIds.length > 0) {
        await tx
          .delete(surveyResponseTable)
          .where(inArray(surveyResponseTable.surveyId, demoSurveyIds));
        await tx
          .delete(surveyQuestionTable)
          .where(inArray(surveyQuestionTable.surveyId, demoSurveyIds));
        await tx.delete(surveyTable).where(inArray(surveyTable.id, demoSurveyIds));
      }
    });

    return {
      success: true,
      deletedExams: demoExamIds.length,
      deletedSurveys: demoSurveyIds.length,
      deletedScores,
      deletedResponses,
    };
  }
}
