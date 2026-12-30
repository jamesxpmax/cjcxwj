import {
  CanActivate,
  ExecutionContext,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import type { Request } from 'express';
import { AdminAuthService } from './admin-auth.service';

@Injectable()
export class AdminAuthGuard implements CanActivate {
  constructor(private readonly adminAuthService: AdminAuthService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<Request>();
    const header = request.headers['x-admin-token'];
    const raw: unknown = Array.isArray(header) ? header[0] : header;
    const token = typeof raw === 'string' ? raw.trim() : '';
    if (!token) {
      throw new UnauthorizedException('请先登录');
    }
    const valid = await this.adminAuthService.verifyToken(token);
    if (!valid) {
      throw new UnauthorizedException('请先登录');
    }
    return true;
  }
}
