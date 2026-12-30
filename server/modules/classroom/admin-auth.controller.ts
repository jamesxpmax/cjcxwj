import { Body, Controller, Get, Post, UseGuards } from '@nestjs/common';
import type { AdminLoginResponse, ChangePasswordRequest } from '@shared/api.interface';
import { AdminAuthService } from './admin-auth.service';
import { AdminAuthGuard } from './admin-auth.guard';
import type { AdminLoginRequest } from './dto/classroom.dto';

@Controller('api/admin')
export class AdminAuthController {
  constructor(private readonly adminAuthService: AdminAuthService) {}

  @Post('login')
  async login(@Body() body: AdminLoginRequest): Promise<AdminLoginResponse> {
    return this.adminAuthService.login(body?.password ?? '');
  }

  @UseGuards(AdminAuthGuard)
  @Get('session')
  session(): { ok: boolean } {
    return { ok: true };
  }

  @UseGuards(AdminAuthGuard)
  @Post('password')
  async changePassword(@Body() body: ChangePasswordRequest): Promise<{ success: boolean }> {
    await this.adminAuthService.changePassword(body?.currentPassword, body?.newPassword);
    return { success: true };
  }
}
