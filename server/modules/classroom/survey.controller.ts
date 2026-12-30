import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  Put,
  UseGuards,
} from '@nestjs/common';
import type {
  SurveyDetail,
  SurveyResults,
  SurveySummary,
  SurveyUpsertRequest,
} from '@shared/api.interface';
import { AdminAuthGuard } from './admin-auth.guard';
import type { SurveyStatusRequest } from './dto/classroom.dto';
import { SurveyService } from './survey.service';

@Controller('api/admin/surveys')
@UseGuards(AdminAuthGuard)
export class SurveyController {
  constructor(private readonly surveyService: SurveyService) {}

  @Get()
  async listSurveys(): Promise<SurveySummary[]> {
    return this.surveyService.listSurveys();
  }

  @Post()
  async createSurvey(@Body() body: SurveyUpsertRequest): Promise<SurveyDetail> {
    return this.surveyService.createSurvey(body);
  }

  @Get(':id')
  async getSurveyDetail(@Param('id') id: string): Promise<SurveyDetail> {
    return this.surveyService.getSurveyDetail(id);
  }

  @Put(':id')
  async updateSurvey(
    @Param('id') id: string,
    @Body() body: SurveyUpsertRequest,
  ): Promise<SurveyDetail> {
    return this.surveyService.updateSurvey(id, body);
  }

  @Patch(':id/status')
  async setSurveyStatus(
    @Param('id') id: string,
    @Body() body: SurveyStatusRequest,
  ): Promise<SurveySummary> {
    return this.surveyService.setSurveyStatus(id, body);
  }

  @Delete(':id')
  async deleteSurvey(@Param('id') id: string): Promise<{ success: boolean }> {
    return this.surveyService.deleteSurvey(id);
  }

  @Get(':id/results')
  async getSurveyResults(@Param('id') id: string): Promise<SurveyResults> {
    return this.surveyService.getSurveyResults(id);
  }
}
