import { useEffect, useState, type FC } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ClipboardList, Pencil, Plus, QrCode, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { Badge } from '@client/src/components/ui/badge';
import { Button } from '@client/src/components/ui/button';
import { Card } from '@client/src/components/ui/card';
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from '@client/src/components/ui/empty';
import { Label } from '@client/src/components/ui/label';
import { Skeleton } from '@client/src/components/ui/skeleton';
import { Switch } from '@client/src/components/ui/switch';
import { adminApi, handleAdminUnauthorized } from '@client/src/api/classroom';
import { getApiErrorMessage } from '@client/src/lib/api-error';
import type { SurveySummary } from '@shared/api.interface';
import { ConfirmDialog } from '@client/src/pages/admin/components/confirm-dialog';
import { ErrorState } from '@client/src/pages/admin/components/error-state';
import CopyLinkButton from '@client/src/pages/admin/survey-parts/CopyLinkButton';
import QrCodeDialog from '@client/src/pages/admin/survey-parts/QrCodeDialog';
import SurveyStatusBadge from '@client/src/pages/admin/survey-parts/SurveyStatusBadge';
import { buildSurveyLink, formatDateTime } from '@client/src/pages/admin/survey-parts/share';

interface StatusPayload {
  id: string;
  isOpen: boolean;
}

const SurveysSkeleton: FC = () => (
  <div className="grid gap-4 lg:grid-cols-2">
    {[0, 1, 2, 3].map((item: number) => (
      <Skeleton key={item} className="h-56 w-full rounded-xl" />
    ))}
  </div>
);

const AdminSurveysPage: FC = () => {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [deleteTarget, setDeleteTarget] = useState<SurveySummary | null>(null);
  const [qrTarget, setQrTarget] = useState<SurveySummary | null>(null);

  const surveysQuery = useQuery({
    queryKey: ['admin-surveys'],
    queryFn: adminApi.listSurveys,
    retry: false,
  });

  const statusMutation = useMutation({
    mutationFn: (payload: StatusPayload) => adminApi.setSurveyStatus(payload.id, payload.isOpen),
    retry: false,
    onSuccess: (_data: SurveySummary, payload: StatusPayload) => {
      void queryClient.invalidateQueries({ queryKey: ['admin-surveys'] });
      toast.success(payload.isOpen ? '已开启' : '已关闭');
    },
    onError: (error: unknown) => {
      if (handleAdminUnauthorized(error)) return;
      toast.error(getApiErrorMessage(error, '操作失败，请稍后重试'));
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => adminApi.deleteSurvey(id),
    retry: false,
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['admin-surveys'] });
      void queryClient.invalidateQueries({ queryKey: ['admin-overview'] });
      setDeleteTarget(null);
      toast.success('已删除');
    },
    onError: (error: unknown) => {
      setDeleteTarget(null);
      if (handleAdminUnauthorized(error)) return;
      toast.error(getApiErrorMessage(error, '删除失败，请稍后重试'));
    },
  });

  useEffect(() => {
    const errors: unknown[] = [surveysQuery.error, statusMutation.error, deleteMutation.error];
    const unauthorized = errors.some((error: unknown) => handleAdminUnauthorized(error));
    if (unauthorized) navigate('/admin/login', { replace: true });
  }, [surveysQuery.error, statusMutation.error, deleteMutation.error, navigate]);

  const surveys: SurveySummary[] = surveysQuery.data ?? [];

  return (
    <div className="space-y-6">
      <header className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="space-y-1">
          <h1 className="font-display text-2xl font-bold">问卷管理</h1>
          <p className="text-sm text-muted-foreground">创建问卷、分享给同学填写，并查看统计结果</p>
        </div>
        <Button type="button" className="shrink-0" onClick={() => navigate('/admin/surveys/new')}>
          <Plus />
          创建问卷
        </Button>
      </header>

      {surveysQuery.isError ? (
        <ErrorState
          message={getApiErrorMessage(surveysQuery.error, '问卷加载失败，请稍后重试')}
          onRetry={() => void surveysQuery.refetch()}
          retrying={surveysQuery.isFetching}
        />
      ) : surveysQuery.isLoading ? (
        <SurveysSkeleton />
      ) : surveys.length === 0 ? (
        <Card className="p-5 sm:p-6">
          <Empty className="p-6 md:p-8">
            <EmptyHeader>
              <EmptyMedia variant="icon">
                <ClipboardList className="size-6" />
              </EmptyMedia>
              <EmptyTitle>还没有问卷</EmptyTitle>
              <EmptyDescription>创建一份问卷，设置题目后分享给同学填写</EmptyDescription>
            </EmptyHeader>
            <EmptyContent>
              <Button type="button" onClick={() => navigate('/admin/surveys/new')}>
                <Plus />
                创建问卷
              </Button>
            </EmptyContent>
          </Empty>
        </Card>
      ) : (
        <div className="grid gap-4 lg:grid-cols-2">
          {surveys.map((survey: SurveySummary) => (
            <Card
              key={survey.id}
              className="space-y-4 p-5 transition hover:-translate-y-0.5 hover:border-primary hover:shadow-md sm:p-6"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0 flex-1 space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="font-display text-lg font-semibold break-words">{survey.title}</h2>
                    {survey.isDemo ? <Badge variant="secondary">示例</Badge> : null}
                    <SurveyStatusBadge survey={survey} />
                  </div>
                  {survey.description ? (
                    <p className="line-clamp-2 text-sm text-muted-foreground">{survey.description}</p>
                  ) : null}
                </div>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  aria-label="删除问卷"
                  className="shrink-0 text-destructive hover:text-destructive"
                  onClick={() => setDeleteTarget(survey)}
                >
                  <Trash2 />
                </Button>
              </div>

              <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-sm text-muted-foreground">
                <span>
                  题目 <span className="tnum font-semibold text-foreground">{survey.questionCount}</span> 道
                </span>
                <span>
                  回收 <span className="tnum font-semibold text-foreground">{survey.responseCount}</span> 份
                </span>
                <span>
                  问卷码{' '}
                  <span className="font-mono font-bold tracking-wider text-primary">{survey.code}</span>
                </span>
                <span>{survey.deadline ? `截止 ${formatDateTime(survey.deadline)}` : '不限截止时间'}</span>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <Button asChild size="sm">
                  <Link to={`/admin/surveys/${survey.id}/results`}>查看结果</Link>
                </Button>
                <Button asChild size="sm" variant="outline">
                  <Link to={`/admin/surveys/${survey.id}/edit`}>
                    <Pencil />
                    编辑
                  </Link>
                </Button>
                <CopyLinkButton url={buildSurveyLink(survey.code)} size="sm" />
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => setQrTarget(survey)}
                >
                  <QrCode />
                  二维码
                </Button>
              </div>

              <div className="flex items-center justify-between gap-3 border-t border-border pt-3">
                <div className="flex items-center gap-2">
                  <Switch
                    id={`survey-open-${survey.id}`}
                    checked={survey.isOpen}
                    disabled={statusMutation.isPending && statusMutation.variables?.id === survey.id}
                    onCheckedChange={(checked: boolean) =>
                      statusMutation.mutate({ id: survey.id, isOpen: checked })
                    }
                    aria-label={`${survey.isOpen ? '关闭' : '开启'}问卷 ${survey.title}`}
                  />
                  <Label
                    htmlFor={`survey-open-${survey.id}`}
                    className="cursor-pointer text-sm text-muted-foreground"
                  >
                    {survey.isOpen ? '开放填写中' : '已关闭填写'}
                  </Label>
                </div>
                <span className="text-xs text-muted-foreground">
                  {survey.isAnonymous ? '匿名填写' : '记名填写'}
                </span>
              </div>
            </Card>
          ))}
        </div>
      )}

      <ConfirmDialog
        open={deleteTarget !== null}
        onOpenChange={(open: boolean) => {
          if (!open) setDeleteTarget(null);
        }}
        title="删除问卷"
        description="删除后问卷题目和已回收答卷都会一起删除，且无法恢复。"
        confirmLabel="删除"
        loading={deleteMutation.isPending}
        onConfirm={() => {
          if (deleteTarget) deleteMutation.mutate(deleteTarget.id);
        }}
      />

      <QrCodeDialog
        open={qrTarget !== null}
        onOpenChange={(open: boolean) => {
          if (!open) setQrTarget(null);
        }}
        title={qrTarget?.title ?? ''}
        code={qrTarget?.code ?? ''}
      />
    </div>
  );
};

export default AdminSurveysPage;
