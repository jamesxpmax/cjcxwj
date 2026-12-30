import { createHmac, randomBytes, scryptSync, timingSafeEqual } from 'node:crypto';
import { BadRequestException, Inject, Injectable, UnauthorizedException } from '@nestjs/common';
import { PG_DATABASE, type PostgresJsDatabase } from '@lark-apaas/fullstack-nestjs-core';
import { eq } from 'drizzle-orm';
import { appSettingTable } from '@server/database/schema';
import type { AdminLoginResponse } from '@shared/api.interface';

const PASSWORD_KEY = 'admin_password_hash';
const SECRET_KEY = 'admin_session_secret';
const DEFAULT_PASSWORD = 'admin123';
const TOKEN_TTL_MS = 7 * 24 * 60 * 60 * 1000;

@Injectable()
export class AdminAuthService {
  constructor(@Inject(PG_DATABASE) private readonly db: PostgresJsDatabase) {}

  private async readSetting(key: string): Promise<string | null> {
    const rows: Array<{ value: string }> = await this.db
      .select({ value: appSettingTable.value })
      .from(appSettingTable)
      .where(eq(appSettingTable.key, key))
      .limit(1);
    return rows.length > 0 ? rows[0].value : null;
  }

  private async ensureSetting(key: string, createValue: () => string): Promise<string> {
    const existing = await this.readSetting(key);
    if (existing) return existing;
    const created = createValue();
    await this.db.insert(appSettingTable).values({ key, value: created }).onConflictDoNothing();
    const stored = await this.readSetting(key);
    return stored ?? created;
  }

  private hashPassword(password: string): string {
    const salt = randomBytes(16).toString('hex');
    const hash = scryptSync(password, salt, 64).toString('hex');
    return `${salt}:${hash}`;
  }

  private verifyPassword(password: string, stored: string): boolean {
    const [salt, hash] = stored.split(':');
    if (!salt || !hash) return false;
    const computed = scryptSync(password, salt, 64);
    const expected = Buffer.from(hash, 'hex');
    if (computed.length !== expected.length) return false;
    return timingSafeEqual(computed, expected);
  }

  private async ensurePasswordHash(): Promise<string> {
    return this.ensureSetting(PASSWORD_KEY, () => this.hashPassword(DEFAULT_PASSWORD));
  }

  private async ensureSecret(): Promise<string> {
    return this.ensureSetting(SECRET_KEY, () => randomBytes(32).toString('hex'));
  }

  private sign(payload: string, secret: string): string {
    return createHmac('sha256', secret).update(payload).digest('base64url');
  }

  async login(password: string): Promise<AdminLoginResponse> {
    const storedHash = await this.ensurePasswordHash();
    if (typeof password !== 'string' || !this.verifyPassword(password, storedHash)) {
      throw new UnauthorizedException('密码不正确');
    }
    const secret = await this.ensureSecret();
    const expiresAt = Date.now() + TOKEN_TTL_MS;
    const payload = Buffer.from(JSON.stringify({ exp: expiresAt }), 'utf8').toString('base64url');
    const signature = this.sign(payload, secret);
    return { token: `${payload}.${signature}`, expiresAt };
  }

  async verifyToken(token: string): Promise<boolean> {
    const parts = token.split('.');
    if (parts.length !== 2 || !parts[0] || !parts[1]) return false;
    const [payload, signature] = parts;
    const secret = await this.ensureSecret();
    const expected = this.sign(payload, secret);
    const signatureBuffer = Buffer.from(signature, 'utf8');
    const expectedBuffer = Buffer.from(expected, 'utf8');
    if (signatureBuffer.length !== expectedBuffer.length) return false;
    if (!timingSafeEqual(signatureBuffer, expectedBuffer)) return false;
    try {
      const decoded = Buffer.from(payload, 'base64url').toString('utf8');
      const parsed: unknown = JSON.parse(decoded);
      if (typeof parsed !== 'object' || parsed === null) return false;
      const { exp } = parsed as { exp?: unknown };
      return typeof exp === 'number' && Number.isFinite(exp) && exp > Date.now();
    } catch {
      return false;
    }
  }

  async changePassword(currentPassword: string, newPassword: string): Promise<void> {
    const storedHash = await this.ensurePasswordHash();
    if (typeof currentPassword !== 'string' || !this.verifyPassword(currentPassword, storedHash)) {
      throw new BadRequestException('当前密码不正确');
    }
    if (typeof newPassword !== 'string' || newPassword.length < 6) {
      throw new BadRequestException('新密码至少 6 位');
    }
    const nextHash = this.hashPassword(newPassword);
    const updated = await this.db
      .update(appSettingTable)
      .set({ value: nextHash, updatedAt: new Date() })
      .where(eq(appSettingTable.key, PASSWORD_KEY))
      .returning({ key: appSettingTable.key });
    if (updated.length === 0) {
      await this.db
        .insert(appSettingTable)
        .values({ key: PASSWORD_KEY, value: nextHash })
        .onConflictDoNothing();
    }
  }
}
