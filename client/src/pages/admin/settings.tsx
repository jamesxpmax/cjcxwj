import { useState, type ChangeEvent, type FC, type FormEvent } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { CheckCircle2, KeyRound, Loader2, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { Alert, AlertDescription } from '@client/src/components/ui/alert';
import { Button } from '@client/src/components/ui/button';
import { Card } from '@client/src/components/ui/card';
import { Input } from '@client/src/components/ui/input';
import { Label } from '@client/src/components/ui/label';
import { Skeleton } from '@client/src/components/ui/skeleton';
import { adminApi } from '@client/src/api/classroom';
import { getApiErrorMessage } from '@client/src/lib/api-error';
import type { ChangePasswordRequest, Overview } from '@shared/api.interface';
import { ConfirmDialog } from '@client/src/pages/admin/components/confirm-dialog';
import { ErrorState } from '@client/src/pages/admin/components/error-state';
import { useAdminUnauthorized } from '@client/src/pages/admin/components/use-admin-unauthorized';

interface PasswordFieldErrors {
  current?: string;
  next?: string;
  confirm?: string;
}

const AdminSettingsPage: FC = () => {
  const queryClient = useQueryClient();
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [fieldErrors, setFieldErrors] = useState<PasswordFieldErrors>({});
  const [submitError, setSubmitError] = useState('');
  const [successMessage, setSuccessMessage] = useState('');
  const [clearOpen, setClearOpen] = useState(false);

  const overviewQuery = useQuery({
    queryKey: ['admin-overview'],
    queryFn: adminApi.getOverview,
    retry: false,
  });

  const invalidateDemoQueries = () => {
    void queryClient.invalidateQueries({ queryKey: ['admin-overview'] });
    void queryClient.invalidateQueries({ queryKey: ['admin-exams'] });
    void queryClient.invalidateQueries({ queryKey: ['admin-surveys'] });
    void queryClient.invalidateQueries({ queryKey: ['public-status'] });
  };

  const changeMutation = useMutation({
    mutationFn: (body: ChangePasswordRequest) => adminApi.changePassword(body),
    retry: false,
    onSuccess: () => {
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      setFieldErrors({});
      setSubmitError('');
      setSuccessMessage('密码已修改，下次登录请使用新密码');
      toast.success('密码已修改');
    },
    onError: (error: unknown) => {
      setSuccessMessage('');
      setSubmitError(getApiErrorMessage(error, '修改失败，请稍后重试'));
    },
  });

  const clearMutation = useMutation({
    mutationFn: () => adminApi.clearDemo(),
    retry: false,
    onSuccess: () => {
      setClearOpen(false);
      invalidateDemoQueries();
      toast.success('示例数据已清空');
    },
    onError: (error: unknown) => {
      setClearOpen(false);
      toast.error(getApiErrorMessage(error, '清空失败，请稍后重试'));
    },
  });

  useAdminUnauthorized(overviewQuery.error, changeMutation.error, clearMutation.error);

  const updateField = (
    setter: (value: string) => void,
    event: ChangeEvent<HTMLInputElement>,
  ) => {
    setter(event.target.value);
    setFieldErrors({});
    setSubmitError('');
    setSuccessMessage('');
  };

  const handlePasswordSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const nextErrors: PasswordFieldErrors = {};
    if (!currentPassword.trim()) nextErrors.current = '请输入当前密码';
    if (newPassword.length < 6) nextErrors.next = '新密码至少 6 位';
    if (confirmPassword !== newPassword) nextErrors.confirm = '两次输入的新密码不一致';
    setFieldErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) return;
    setSubmitError('');
    setSuccessMessage('');
    changeMutation.mutate({ currentPassword, newPassword });
  };

  const overview: Overview | undefined = overviewQuery.data;
  const hasDemoData = overview ? overview.demoExamCount > 0 || overview.demoSurveyCount > 0 : false;

  return (
    <div className="space-y-6">
      <header className="space-y-1">
        <h1 className="font-display text-2xl font-bold">设置</h1>
        <p className="text-sm text-muted-foreground">修改登录密码，管理体验用的示例数据</p>
      </header>

      <Card className="p-5 sm:p-6">
        <div className="space-y-1">
          <h2 className="font-display flex items-center gap-2 text-lg font-semibold">
            <KeyRound className="size-4 shrink-0 text-primary" />
            修改登录密码
          </h2>
          <p className="text-sm text-muted-foreground">修改后下次登录请使用新密码，当前登录状态不受影响</p>
        </div>

        <form onSubmit={handlePasswordSubmit} className="mt-5 space-y-4">
          <div className="space-y-2">
            <Label htmlFor="current-password">当前密码</Label>
            <Input
              id="current-password"
              type="password"
              autoComplete="current-password"
              value={currentPassword}
              onChange={(event: ChangeEvent<HTMLInputElement>) => updateField(setCurrentPassword, event)}
              placeholder="请输入当前密码"
              className="h-11"
              aria-invalid={Boolean(fieldErrors.current)}
            />
            {fieldErrors.current ? (
              <p className="text-xs text-destructive">{fieldErrors.current}</p>
            ) : null}
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="new-password">新密码</Label>
              <Input
                id="new-password"
                type="password"
                autoComplete="new-password"
                value={newPassword}
                onChange={(event: ChangeEvent<HTMLInputElement>) => updateField(setNewPassword, event)}
                placeholder="至少 6 位"
                className="h-11"
                aria-invalid={Boolean(fieldErrors.next)}
              />
              {fieldErrors.next ? (
                <p className="text-xs text-destructive">{fieldErrors.next}</p>
              ) : null}
            </div>

            <div className="space-y-2">
              <Label htmlFor="confirm-password">确认新密码</Label>
              <Input
                id="confirm-password"
                type="password"
                autoComplete="new-password"
                value={confirmPassword}
                onChange={(event: ChangeEvent<HTMLInputElement>) =>
                  updateField(setConfirmPassword, event)
                }
                placeholder="再输入一次新密码"
                className="h-11"
                aria-invalid={Boolean(fieldErrors.confirm)}
              />
              {fieldErrors.confirm ? (
                <p className="text-xs text-destructive">{fieldErrors.confirm}</p>
              ) : null}
            </div>
          </div>

          {submitError ? (
            <Alert variant="destructive">
              <AlertDescription>{submitError}</AlertDescription>
            </Alert>
          ) : null}

          {successMessage ? (
            <Alert variant="success">
              <CheckCircle2 />
              <AlertDescription>{successMessage}</AlertDescription>
            </Alert>
          ) : null}

          <div className="flex justify-end">
            <Button type="submit" disabled={changeMutation.isPending} className="w-full sm:w-auto">
              {changeMutation.isPending ? <Loader2 className="animate-spin" /> : null}
              保存新密码
            </Button>
          </div>
        </form>
      </Card>

      <Card className="p-5 sm:p-6">
        <div className="space-y-1">
          <h2 className="font-display flex items-center gap-2 text-lg font-semibold">
            <Trash2 className="size-4 shrink-0 text-primary" />
            示例数据
          </h2>
          <p className="text-sm text-muted-foreground">
            示例数据用于快速体验，清空时只会删除示例考试、示例问卷及其成绩和答卷
          </p>
        </div>

        <div className="mt-5 space-y-4">
          {overviewQuery.isError ? (
            <ErrorState
              message={getApiErrorMessage(overviewQuery.error, '示例数据加载失败，请稍后重试')}
              onRetry={() => void overviewQuery.refetch()}
              retrying={overviewQuery.isFetching}
            />
          ) : overviewQuery.isLoading ? (
            <div className="space-y-2">
              <Skeleton className="h-5 w-64 max-w-full" />
              <Skeleton className="h-9 w-36" />
            </div>
          ) : overview ? (
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div className="space-y-1">
                <p className="tnum text-sm text-muted-foreground">
                  示例考试 {overview.demoExamCount} 个 · 示例问卷 {overview.demoSurveyCount} 份 · 示例答卷{' '}
                  {overview.demoResponseCount} 份
                </p>
                {!hasDemoData ? (
                  <p className="text-sm text-muted-foreground">当前没有示例数据</p>
                ) : null}
              </div>
              <Button
                type="button"
                variant="outline"
                className="shrink-0 border-destructive/40 text-destructive hover:bg-destructive/10 hover:text-destructive"
                onClick={() => setClearOpen(true)}
                disabled={!hasDemoData || clearMutation.isPending}
              >
                {clearMutation.isPending ? <Loader2 className="animate-spin" /> : <Trash2 />}
                清空示例数据
              </Button>
            </div>
          ) : null}
        </div>
      </Card>

      <ConfirmDialog
        open={clearOpen}
        onOpenChange={setClearOpen}
        title="清空示例数据"
        description="将删除示例考试、示例问卷及其成绩和答卷，你自己创建的数据不会受影响。"
        confirmLabel="确认清空"
        loading={clearMutation.isPending}
        onConfirm={() => clearMutation.mutate()}
      />
    </div>
  );
};

export default AdminSettingsPage;
