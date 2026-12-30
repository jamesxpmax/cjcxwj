import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import type {
  ExamBatch,
  ExamDetail,
  ExamInput,
  ImportCommitResult,
  ImportPreview,
  ScoreInput,
  ScoreListResult,
  ScoreRecord,
} from '@shared/api.interface';
import { AdminAuthGuard } from './admin-auth.guard';
import type { ExamPatchInput, ImportRequest, ScorePatchInput } from './dto/classroom.dto';
import { ExamService } from './exam.service';

@Controller('api/admin')
@UseGuards(AdminAuthGuard)
export class ExamController {
  constructor(private readonly examService: ExamService) {}

  @Get('exams')
  async listExams(): Promise<ExamBatch[]> {
    return this.examService.listExams();
  }

  @Post('exams')
  async createExam(@Body() body: ExamInput): Promise<ExamBatch> {
    return this.examService.createExam(body);
  }

  @Patch('exams/:id')
  async updateExam(
    @Param('id') id: string,
    @Body() body: ExamPatchInput,
  ): Promise<ExamBatch> {
    return this.examService.updateExam(id, body);
  }

  @Delete('exams/:id')
  async deleteExam(@Param('id') id: string): Promise<{ success: boolean }> {
    return this.examService.deleteExam(id);
  }

  @Get('exams/:id')
  async getExamDetail(@Param('id') id: string): Promise<ExamDetail> {
    return this.examService.getExamDetail(id);
  }

  @Get('exams/:id/scores')
  async listScores(
    @Param('id') id: string,
    @Query('page') page?: string,
    @Query('pageSize') pageSize?: string,
    @Query('keyword') keyword?: string,
  ): Promise<ScoreListResult> {
    return this.examService.listScores(id, page, pageSize, keyword);
  }

  @Get('exams/:id/export')
  async exportScores(@Param('id') id: string): Promise<ScoreRecord[]> {
    return this.examService.exportScores(id);
  }

  @Post('exams/:id/scores')
  async createScore(
    @Param('id') id: string,
    @Body() body: ScoreInput,
  ): Promise<ScoreRecord> {
    return this.examService.createScore(id, body);
  }

  @Patch('scores/:id')
  async updateScore(
    @Param('id') id: string,
    @Body() body: ScorePatchInput,
  ): Promise<ScoreRecord> {
    return this.examService.updateScore(id, body);
  }

  @Delete('scores/:id')
  async deleteScore(@Param('id') id: string): Promise<{ success: boolean }> {
    return this.examService.deleteScore(id);
  }

  @Post('import/preview')
  async previewImport(@Body() body: ImportRequest): Promise<ImportPreview> {
    return this.examService.previewImport(body?.rows);
  }

  @Post('exams/:id/import')
  async commitImport(
    @Param('id') id: string,
    @Body() body: ImportRequest,
  ): Promise<ImportCommitResult> {
    return this.examService.commitImport(id, body?.rows);
  }
}
