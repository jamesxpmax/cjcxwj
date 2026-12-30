import { Controller, Get, Post, UseGuards } from '@nestjs/common';
import type { DemoClearResult, Overview } from '@shared/api.interface';
import { AdminAuthGuard } from './admin-auth.guard';
import { AdminService } from './admin.service';

@Controller('api/admin')
@UseGuards(AdminAuthGuard)
export class AdminController {
  constructor(private readonly adminService: AdminService) {}

  @Get('overview')
  async getOverview(): Promise<Overview> {
    return this.adminService.getOverview();
  }

  @Post('demo/clear')
  async clearDemo(): Promise<DemoClearResult> {
    return this.adminService.clearDemoData();
  }
}
