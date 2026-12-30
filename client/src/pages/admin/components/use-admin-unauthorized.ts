import { useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { clearAdminToken } from '@client/src/utils/admin-auth';

function isUnauthorizedError(error: unknown): boolean {
  if (typeof error !== 'object' || error === null) return false;
  const status = (error as { response?: { status?: number } }).response?.status;
  return status === 401;
}

/**
 * 监听后台查询/请求错误，命中 401 时清理令牌并回到登录页。
 */
export function useAdminUnauthorized(...errors: unknown[]): void {
  const navigate = useNavigate();
  const unauthorized = errors.some((error: unknown) => isUnauthorizedError(error));

  useEffect(() => {
    if (!unauthorized) return;
    clearAdminToken();
    navigate('/admin/login', { replace: true });
  }, [unauthorized, navigate]);
}
