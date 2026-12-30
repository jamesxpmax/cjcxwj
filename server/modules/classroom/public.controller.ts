import { Body, Controller, Get, Param, Post, Query } from '@nestjs/common';
import type {
  DemoSeedResult,
  PublicStatus,
  PublicSurveyResult,
  StudentQueryResult,
  SurveySubmitRequest,
  SurveySubmitResponse,
} from '@shared/api.interface';
import { PublicService } from './public.service';

@Controller('api/public')
export class PublicController {
  constructor(private readonly publicService: PublicService) {}

  @Get('status')
  async getStatus(): Promise<PublicStatus> {
    return this.publicService.getStatus();
  }

  @Post('demo/seed')
  async seedDemo(): Promise<DemoSeedResult> {
    return this.publicService.seedDemo();
  }

  @Get('scores')
  async queryScores(
    @Query('studentNo') studentNo?: string,
    @Query('studentName') studentName?: string,
  ): Promise<StudentQueryResult> {
    return this.publicService.queryStudentScores(studentNo ?? '', studentName ?? '');
  }

  @Get('surveys/:code')
  async getSurvey(
    @Param('code') code: string,
    @Query('clientId') clientId?: string,
  ): Promise<PublicSurveyResult> {
    return this.publicService.getPublicSurvey(code, clientId ?? '');
  }

  @Post('surveys/:code/submit')
  async submitSurvey(
    @Param('code') code: string,
    @Body() body: SurveySubmitRequest,
  ): Promise<SurveySubmitResponse> {
    return this.publicService.submitSurvey(code, body);
  }
}
