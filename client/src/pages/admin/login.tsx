import { useEffect, useState, type ChangeEvent, type FC, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, GraduationCap, Loader2, Lock } from 'lucide-react';
import { Alert, AlertDescription } from '@client/src/components/ui/alert';
import { Button } from '@client/src/components/ui/button';
import { Card } from '@client/src/components/ui/card';
import { Input } from '@client/src/components/ui/input';
import { Label } from '@client/src/components/ui/label';
import { adminApi } from '@client/src/api/classroom';
import { getApiErrorMessage } from '@client/src/lib/api-error';
import { clearAdminToken, getAdminToken, setAdminToken } from '@client/src/utils/admin-auth';

const AdminLoginPage: FC = () => {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [password, setPassword] = useState('');
  const [hasToken, setHasToken] = useState<boolean>(() => Boolean(getAdminToken()));

  const sessionQuery = useQuery({
    queryKey: ['admin-session'],
    queryFn: adminApi.checkSession,
    retry: false,
    enabled: hasToken,
  });

  useEffect(() => {
    if (sessionQuery.isSuccess && getAdminToken()) {
      navigate('/admin/dashboard', { replace: true });
      return;
    }
    if (sessionQuery.isError) {
      clearAdminToken();
      setHasToken(false);
    }
  }, [sessionQuery.isSuccess, sessionQuery.isError, navigate]);

  const loginMutation = useMutation({
    mutationFn: (pwd: string) => adminApi.login(pwd),
    retry: false,
    onSuccess: (data) => {
      setAdminToken(data.token);
      queryClient.setQueryData(['admin-session'], { ok: true });
      navigate('/admin/dashboard', { replace: true });
    },
  });

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!password.trim() || loginMutation.isPending) return;
    loginMutation.mutate(password);
  };

  const errorMessage = loginMutation.isError
    ? getApiErrorMessage(loginMutation.error, '登录失败，请稍后重试')
    : '';

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-background px-4 py-10">
      <Card className="rise w-full max-w-md p-6 shadow-md sm:p-8">
        <div className="flex flex-col items-center text-center">
          <div className="flex size-14 items-center justify-center rounded-2xl bg-primary text-primary-foreground">
            <GraduationCap className="size-7" />
          </div>
          <h1 className="font-display mt-4 text-2xl font-bold">老师登录</h1>
          <p className="mt-2 text-sm text-muted-foreground">登录后可管理成绩与问卷</p>
        </div>

        <form onSubmit={handleSubmit} className="mt-6 space-y-4">
          <div className="space-y-2">
            <Label htmlFor="admin-password">登录密码</Label>
            <div className="relative">
              <Lock className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                id="admin-password"
                type="password"
                autoComplete="current-password"
                autoFocus
                value={password}
                onChange={(event: ChangeEvent<HTMLInputElement>) => setPassword(event.target.value)}
                placeholder="请输入登录密码"
                className="h-12 pl-10 text-base"
              />
            </div>
          </div>

          {errorMessage ? (
            <Alert variant="destructive">
              <AlertDescription>{errorMessage}</AlertDescription>
            </Alert>
          ) : null}

          <Button
            type="submit"
            className="h-12 w-full text-base"
            disabled={loginMutation.isPending || !password.trim()}
          >
            {loginMutation.isPending ? <Loader2 className="animate-spin" /> : null}
            {loginMutation.isPending ? '登录中…' : '登录'}
          </Button>
        </form>

        <p className="mt-4 text-center text-xs text-muted-foreground">初始密码：admin123</p>

        <div className="mt-6 flex justify-center">
          <Link
            to="/"
            className="inline-flex items-center gap-1 text-sm text-muted-foreground transition-colors hover:text-primary"
          >
            <ArrowLeft className="size-4" />
            返回学生查分页
          </Link>
        </div>
      </Card>
    </div>
  );
};

export default AdminLoginPage;
