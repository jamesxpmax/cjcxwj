import { Module } from '@nestjs/common';
import { AdminAuthController } from './admin-auth.controller';
import { AdminAuthGuard } from './admin-auth.guard';
import { AdminAuthService } from './admin-auth.service';
import { AdminController } from './admin.controller';
import { AdminService } from './admin.service';
import { ExamController } from './exam.controller';
import { ExamService } from './exam.service';
import { PublicController } from './public.controller';
import { PublicService } from './public.service';
import { SurveyController } from './survey.controller';
import { SurveyService } from './survey.service';

@Module({
  controllers: [
    PublicController,
    AdminAuthController,
    AdminController,
    ExamController,
    SurveyController,
  ],
  providers: [
    PublicService,
    AdminAuthService,
    AdminAuthGuard,
    AdminService,
    ExamService,
    SurveyService,
  ],
})
export class ClassroomModule {}
