import { getAppLocale, t } from '@/locales';

// client/src/utils/user.ts

import type { I18nText, User, UserInput } from '../types/user';

/**
 * 获取国际化文本的显示值
 * @param text 国际化文本或普通字符串
 * @param locale 名称字段（如 en_us），默认跟随应用的地区语言
 */
export function getI18nText(
  text: I18nText | string | undefined,
  locale?: string,
): string {
  if (!text) return '';
  if (typeof text === 'string') return text;
  const appLocale = getAppLocale();
  const key = locale ?? appLocale.toLowerCase().replace(/-/g, '_');
  const names: Record<string, string | undefined> = text;
  if (appLocale === 'zh-CN') {
    return names[key] || text.zh_cn || text.en_us || text.ja_jp || '';
  }
  return names[key] || text.en_us || text.zh_cn || text.ja_jp || '';
}

/**
 * 将任意格式的用户数据转换为标准 User 类型（下划线命名）
 */
export function normalizeUser(input: UserInput): User {
  const data = input as any;

  // 提取 user_id（兼容驼峰和下划线）
  const user_id = data.user_id || data.userId || '';

  // 提取其他字段
  const larkUserId = data.larkUserId;  // larkUserId 保持驼峰
  const name = data.name;
  const avatar = data.avatar;
  const email = data.email;

  // 提取 user_type（兼容驼峰和下划线）
  const user_type = data.user_type || data.userType;

  const department = data.department;

  return {
    user_id,
    larkUserId,
    name,
    avatar,
    email,
    user_type,
    department,
  };
}

/**
 * 验证 user_id 是否有效
 */
export function isValidUserId(user_id: string | undefined): boolean {
  if (!user_id) return false;
  const trimmed = user_id.trim();
  if (!trimmed) return false;
  if (trimmed === '""') return false; // 过滤 AI 可能生成的 ""
  return true;
}

/**
 * 获取用户显示名称
 * 自动处理 I18nText 类型
 */
export function getUserDisplayName(
  user: User | undefined,
  locale?: string,
): string {
  if (!user) return '';
  return getI18nText(user.name, locale) || t('invalidUser');
}
