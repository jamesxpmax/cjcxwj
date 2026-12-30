import { useState, type FC } from 'react';
import { Link } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  ArrowRight,
  ClipboardList,
  FileSpreadsheet,
  Inbox,
  ListChecks,
  Loader2,
  Sparkles,
  Trash2,
  type LucideIcon,
} from 'lucide-react';
import { toast } from 'sonner';
import { Badge } from '@client/src/components/ui/badge';
import { Button } from '@client/src/components/ui/button';
import { Card } from '@client/src/components/ui/card';
import { Skeleton } from '@client/src/components/ui/skeleton';
import { adminApi, publicApi } from '@client/src/api/classroom';
import { getApiErrorMessage } from '@client/src/lib/api-error';
import { ConfirmDialog } from '@client/src/pages/admin/components/confirm-dialog';
import { ErrorState } from '@client/src/pages/admin/components/error-state';
import { useAdminUnauthorized } from '@client/src/pages/admin/components/use-admin-unauthorized';

interface StatCardItem {
  key: string;
  label: string;
  value: number;
  icon: LucideIcon;
  to: string;
}

interface QuickEntryItem {
  key: string;
  title: string;
  description: string;
  to: string;
  icon: LucideIcon;
}

const QUICK_ENTRIES: QuickEntryItem[] = [
  {
    key: 'create-exam',
    title: '新建考试批次',
    description: '创建一次考试并录入成绩',
    to: '/admin/exams',
    icon: FileSpreadsheet,
  },
  {
    key: 'create-survey',
    title: '创建问卷',
    description: '选择题目类型，快速发起问卷',
    to: '/admin/surveys/new',
    icon: ClipboardList,
  },
  {
    key: 'manage-scores',
    title: '管理成绩',
    description: '批量导入、编辑与导出成绩',
    to: '/admin/exams',
    icon: ListChecks,
  },
];

const DashboardStatCard: FC<{ item: StatCardItem }> = ({ item }) => {
  const Icon = item.icon;
  return (
    <Link
      to={item.to}
      className="stat-strip block rounded-xl border border-card-border bg-card p-5 shadow-sm transition-all hover:-translate-y-0.5 hover:border-primary hover:shadow-md sm:p-6"
    >
      <div className="flex items-center justify-between gap-2">
        <span className="text-sm text-muted-foreground">{item.label}</span>
        <Icon className="size-4 shrink-0 text-primary" />
      </div>
      <div className="tnum mt-3 text-3xl font-extrabold sm:text-4xl">{item.value}</div>
    </Link>
  );
};

const StatCardsSkeleton: FC = () => (
  <div data-ai-section-type="card-stat" className="grid grid-cols-2 gap-4 lg:grid-cols-4">
    {[0, 1, 2, 3].map((item: number) => (
      <Skeleton key={item} className="h-28 w-full rounded-xl" />
    ))}
  </div>
);

const ListSkeleton: FC = () => (
  <div className="space-y-3">
    {[0, 1, 2].map((item: number) => (
      <Skeleton key={item} className="h-14 w-full rounded-lg" />
    ))}
  </div>
);

const AdminDashboardPage: FC = () => {
  const queryClient = useQueryClient();
  const [clearOpen, setClearOpen] = useState(false);

  const overviewQuery = useQuery({
    queryKey: ['admin-overview'],
    queryFn: adminApi.getOverview,
    retry: false,
  });
  const examsQuery = useQuery({
    queryKey: ['admin-exams'],
    queryFn: adminApi.listExams,
    retry: false,
  });
  const surveysQuery = useQuery({
    queryKey: ['admin-surveys'],
    queryFn: adminApi.listSurveys,
    retry: false,
  });

  const invalidateAll = () => {
    void queryClient.invalidateQueries({ queryKey: ['admin-overview'] });
    void queryClient.invalidateQueries({ queryKey: ['admin-exams'] });
    void queryClient.invalidateQueries({ queryKey: ['admin-surveys'] });
    void queryClient.invalidateQueries({ queryKey: ['public-status'] });
  };

  const seedMutation = useMutation({
    mutationFn: () => publicApi.seedDemo(),
    retry: false,
    onSuccess: () => {
      invalidateAll();
      toast.success('示例数据已载入');
    },
    onError: (error: unknown) => {
      toast.error(getApiErrorMessage(error, '载入失败，请稍后重试'));
    },
  });

  const clearMutation = useMutation({
    mutationFn: () => adminApi.clearDemo(),
    retry: false,
    onSuccess: () => {
      setClearOpen(false);
      invalidateAll();
      toast.success('示例数据已清空');
    },
    onError: (error: unknown) => {
      setClearOpen(false);
      toast.error(getApiErrorMessage(error, '清空失败，请稍后重试'));
    },
  });

  useAdminUnauthorized(
    overviewQuery.error,
    examsQuery.error,
    surveysQuery.error,
    seedMutation.error,
    clearMutation.error,
  );

  const overview = overviewQuery.data;
  const exams = examsQuery.data ?? [];
  const surveys = surveysQuery.data ?? [];
  const recentExams = exams.slice(0, 3);
  const recentSurveys = surveys.slice(0, 3);

  const loadError = overviewQuery.error ?? examsQuery.error ?? surveysQuery.error;
  const retrying = overviewQuery.isFetching || examsQuery.isFetching || surveysQuery.isFetching;
  const handleRetry = () => {
    void overviewQuery.refetch();
    void examsQuery.refetch();
    void surveysQuery.refetch();
  };

  const statCards: StatCardItem[] = overview
    ? [
        { key: 'exams', label: '考试批次数', value: overview.examCount, icon: FileSpreadsheet, to: '/admin/exams' },
        { key: 'scores', label: '成绩条数', value: overview.scoreCount, icon: ListChecks, to: '/admin/exams' },
        { key: 'surveys', label: '问卷数', value: overview.surveyCount, icon: ClipboardList, to: '/admin/surveys' },
        { key: 'responses', label: '累计回收份数', value: overview.responseCount, icon: Inbox, to: '/admin/surveys' },
      ]
    : [];

  const hasDemoData = overview ? overview.demoExamCount > 0 || overview.demoSurveyCount > 0 : false;
  const isEmpty = overview ? overview.hasAnyData === false : false;

  return (
    <div className="space-y-6">
      <header className="space-y-1">
        <h1 className="font-display text-2xl font-bold">管理首页</h1>
        <p className="text-sm text-muted-foreground">这里可以查看班级成绩与问卷的总体情况</p>
      </header>

      {loadError ? (
        <ErrorState
          message={getApiErrorMessage(loadError, '数据加载失败，请稍后重试')}
          onRetry={handleRetry}
          retrying={retrying}
        />
      ) : null}

      {overviewQuery.isLoading ? (
        <StatCardsSkeleton />
      ) : statCards.length > 0 ? (
        <div data-ai-section-type="card-stat" className="grid grid-cols-2 gap-4 lg:grid-cols-4">
          {statCards.map((item: StatCardItem) => (
            <DashboardStatCard key={item.key} item={item} />
          ))}
        </div>
      ) : null}

      {isEmpty ? (
        <Card className="p-5 sm:p-6">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="space-y-1">
              <h2 className="font-display flex items-center gap-2 text-lg font-semibold">
                <Sparkles className="size-4 shrink-0 text-primary" />
                还没有成绩和问卷数据
              </h2>
              <p className="text-sm text-muted-foreground">
                可以先载入一份示例考试和示例问卷，马上体验完整流程
              </p>
            </div>
            <Button
              type="button"
              className="shrink-0"
              onClick={() => seedMutation.mutate()}
              disabled={seedMutation.isPending}
            >
              {seedMutation.isPending ? <Loader2 className="animate-spin" /> : null}
              一键载入示例数据
            </Button>
          </div>
        </Card>
      ) : null}

      <section className="space-y-3">
        <h2 className="font-display text-base font-semibold">快捷入口</h2>
        <div className="grid gap-4 sm:grid-cols-3">
          {QUICK_ENTRIES.map((entry: QuickEntryItem) => {
            const Icon = entry.icon;
            return (
              <Link
                key={entry.key}
                to={entry.to}
                className="group flex items-center justify-between gap-3 rounded-xl border border-card-border bg-card p-5 shadow-sm transition-all hover:-translate-y-0.5 hover:border-primary hover:shadow-md"
              >
                <div className="min-w-0 space-y-1">
                  <div className="flex items-center gap-2 text-sm font-medium">
                    <Icon className="size-4 shrink-0 text-primary" />
                    <span className="truncate">{entry.title}</span>
                  </div>
                  <p className="text-xs text-muted-foreground">{entry.description}</p>
                </div>
                <ArrowRight className="size-4 shrink-0 text-muted-foreground transition-colors group-hover:text-primary" />
              </Link>
            );
          })}
        </div>
      </section>

      <section className="grid gap-4 md:grid-cols-2">
        <Card className="p-5 sm:p-6">
          <div className="flex items-center justify-between gap-3">
            <h2 className="font-display flex items-center gap-2 text-base font-semibold">
              <FileSpreadsheet className="size-4 shrink-0 text-primary" />
              最近的考试批次
            </h2>
            <Link
              to="/admin/exams"
              className="inline-flex items-center gap-1 text-xs text-muted-foreground transition-colors hover:text-primary"
            >
              全部
              <ArrowRight className="size-3" />
            </Link>
          </div>
          <div className="mt-4">
            {examsQuery.isLoading ? (
              <ListSkeleton />
            ) : recentExams.length === 0 ? (
              <p className="py-6 text-center text-sm text-muted-foreground">还没有考试批次</p>
            ) : (
              <ul className="space-y-2">
                {recentExams.map((exam) => (
                  <li key={exam.id}>
                    <Link
                      to={`/admin/exams/${exam.id}`}
                      className="flex items-center justify-between gap-3 rounded-lg px-3 py-2.5 transition-colors hover:bg-accent"
                    >
                      <span className="flex min-w-0 items-center gap-2">
                        <span className="truncate text-sm font-medium">{exam.name}</span>
                        {exam.isDemo ? <Badge variant="secondary">示例</Badge> : null}
                      </span>
                      <span className="tnum shrink-0 text-xs text-muted-foreground">
                        {exam.studentCount} 名学生 · {exam.scoreCount} 条成绩
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </Card>

        <Card className="p-5 sm:p-6">
          <div className="flex items-center justify-between gap-3">
            <h2 className="font-display flex items-center gap-2 text-base font-semibold">
              <ClipboardList className="size-4 shrink-0 text-primary" />
              最近的问卷
            </h2>
            <Link
              to="/admin/surveys"
              className="inline-flex items-center gap-1 text-xs text-muted-foreground transition-colors hover:text-primary"
            >
              全部
              <ArrowRight className="size-3" />
            </Link>
          </div>
          <div className="mt-4">
            {surveysQuery.isLoading ? (
              <ListSkeleton />
            ) : recentSurveys.length === 0 ? (
              <p className="py-6 text-center text-sm text-muted-foreground">还没有问卷</p>
            ) : (
              <ul className="space-y-2">
                {recentSurveys.map((survey) => (
                  <li key={survey.id}>
                    <Link
                      to={`/admin/surveys/${survey.id}/results`}
                      className="flex items-center justify-between gap-3 rounded-lg px-3 py-2.5 transition-colors hover:bg-accent"
                    >
                      <span className="flex min-w-0 items-center gap-2">
                        <span className="truncate text-sm font-medium">{survey.title}</span>
                        {survey.isDemo ? <Badge variant="secondary">示例</Badge> : null}
                      </span>
                      <span className="tnum shrink-0 text-xs text-muted-foreground">
                        回收 {survey.responseCount} 份
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </Card>
      </section>

      {hasDemoData && overview ? (
        <Card className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between sm:p-5">
          <p className="tnum text-sm text-muted-foreground">
            当前包含示例数据：示例考试 {overview.demoExamCount} 个 · 示例问卷 {overview.demoSurveyCount} 份
          </p>
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="shrink-0"
            onClick={() => setClearOpen(true)}
            disabled={clearMutation.isPending}
          >
            <Trash2 />
            清空示例数据
          </Button>
        </Card>
      ) : null}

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

export default AdminDashboardPage;
