import { useEffect, useMemo, useState, type FC } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { ArrowLeft, ClipboardList, Download, Pencil, QrCode } from 'lucide-react';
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
import { Skeleton } from '@client/src/components/ui/skeleton';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@client/src/components/ui/tabs';
import { adminApi, handleAdminUnauthorized } from '@client/src/api/classroom';
import { getApiErrorMessage } from '@client/src/lib/api-error';
import type {
  QuestionStat,
  SurveyQuestion,
  SurveyResponseItem,
} from '@shared/api.interface';
import { ErrorState } from '@client/src/pages/admin/components/error-state';
import CopyLinkButton from '@client/src/pages/admin/survey-parts/CopyLinkButton';
import QrCodeDialog from '@client/src/pages/admin/survey-parts/QrCodeDialog';
import QuestionStatCard from '@client/src/pages/admin/survey-parts/QuestionStatCard';
import ResponseCard from '@client/src/pages/admin/survey-parts/ResponseCard';
import SurveyStatusBadge from '@client/src/pages/admin/survey-parts/SurveyStatusBadge';
import {
  exportSurveyResults,
  type ExportFormat,
} from '@client/src/pages/admin/survey-parts/export-survey';
import {
  buildSurveyLink,
  formatDateTime,
  getErrorStatus,
} from '@client/src/pages/admin/survey-parts/share';

const ResultsSkeleton: FC = () => (
  <div className="space-y-6">
    <div className="space-y-3">
      <Skeleton className="h-4 w-24" />
      <Skeleton className="h-8 w-2/3 max-w-md" />
      <Skeleton className="h-4 w-56" />
    </div>
    <Skeleton className="h-28 w-full rounded-xl" />
    <Skeleton className="h-10 w-64 rounded-lg" />
    <Skeleton className="h-72 w-full rounded-xl" />
    <Skeleton className="h-72 w-full rounded-xl" />
  </div>
);

const AdminSurveyResultsPage: FC = () => {
  const params = useParams<{ id: string }>();
  const surveyId = params.id ?? '';
  const navigate = useNavigate();
  const [qrOpen, setQrOpen] = useState(false);

  const resultsQuery = useQuery({
    queryKey: ['admin-survey-results', surveyId],
    queryFn: () => adminApi.getSurveyResults(surveyId),
    enabled: Boolean(surveyId),
    retry: false,
  });

  const results = resultsQuery.data;

  const questionMap = useMemo<Map<string, SurveyQuestion>>(() => {
    const map = new Map<string, SurveyQuestion>();
    (results?.questions ?? []).forEach((question: SurveyQuestion) => {
      map.set(question.id, question);
    });
    return map;
  }, [results]);

  useEffect(() => {
    if (handleAdminUnauthorized(resultsQuery.error)) {
      navigate('/admin/login', { replace: true });
    }
  }, [resultsQuery.error, navigate]);

  const handleExport = (format: ExportFormat): void => {
    if (!results) return;
    try {
      exportSurveyResults(results, format);
      toast.success('已导出');
    } catch (error: unknown) {
      toast.error(getApiErrorMessage(error, '导出失败，请稍后重试'));
    }
  };

  if (resultsQuery.isLoading) {
    return <ResultsSkeleton />;
  }

  if (resultsQuery.isError) {
    const status = getErrorStatus(resultsQuery.error);
    return (
      <div className="space-y-6">
        <Link
          to="/admin/surveys"
          className="inline-flex items-center gap-1.5 text-sm text-muted-foreground transition hover:text-primary"
        >
          <ArrowLeft className="size-4" />
          问卷管理
        </Link>
        {status === 404 ? (
          <Card className="p-5 sm:p-6">
            <Empty className="p-6 md:p-8">
              <EmptyHeader>
                <EmptyMedia variant="icon">
                  <ClipboardList className="size-6" />
                </EmptyMedia>
                <EmptyTitle>问卷不存在</EmptyTitle>
                <EmptyDescription>这份问卷可能已经被删除</EmptyDescription>
              </EmptyHeader>
              <EmptyContent>
                <Button asChild>
                  <Link to="/admin/surveys">返回问卷管理</Link>
                </Button>
              </EmptyContent>
            </Empty>
          </Card>
        ) : (
          <ErrorState
            message={getApiErrorMessage(resultsQuery.error, '问卷结果加载失败，请稍后重试')}
            onRetry={() => void resultsQuery.refetch()}
            retrying={resultsQuery.isFetching}
          />
        )}
      </div>
    );
  }

  if (!results) return null;

  const survey = results.survey;
  const link = buildSurveyLink(survey.code);

  return (
    <div className="space-y-6">
      <div className="space-y-4">
        <Link
          to="/admin/surveys"
          className="inline-flex items-center gap-1.5 text-sm text-muted-foreground transition hover:text-primary"
        >
          <ArrowLeft className="size-4" />
          问卷管理
        </Link>

        <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
          <div className="min-w-0 space-y-2">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="font-display text-2xl font-bold break-words">{survey.title}</h1>
              {survey.isDemo ? <Badge variant="secondary">示例</Badge> : null}
              <SurveyStatusBadge survey={survey} />
              <Badge variant="outline">{survey.isAnonymous ? '匿名填写' : '记名填写'}</Badge>
            </div>
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-muted-foreground">
              <span>
                问卷码{' '}
                <span className="font-mono text-base font-bold tracking-wider text-primary">
                  {survey.code}
                </span>
              </span>
              <span>{survey.deadline ? `截止 ${formatDateTime(survey.deadline)}` : '不限截止时间'}</span>
            </div>
            {survey.description ? (
              <p className="text-sm text-muted-foreground break-words">{survey.description}</p>
            ) : null}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Button asChild variant="outline" size="sm">
              <Link to={`/admin/surveys/${survey.id}/edit`}>
                <Pencil />
                编辑问卷
              </Link>
            </Button>
            <CopyLinkButton url={link} size="sm" />
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setQrOpen(true)}
            >
              <QrCode />
              二维码
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => handleExport('csv')}
            >
              <Download />
              导出 CSV
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => handleExport('xlsx')}
            >
              <Download />
              导出 Excel
            </Button>
          </div>
        </div>
      </div>

      <Card className="stat-strip p-5 sm:p-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-wrap items-end gap-x-4 gap-y-2">
            <div>
              <p className="text-sm text-muted-foreground">回收份数</p>
              <p className="tnum text-3xl font-extrabold">{results.responseCount}</p>
            </div>
            <p className="pb-1 text-sm text-muted-foreground">
              共 <span className="tnum font-semibold text-foreground">{results.questions.length}</span>{' '}
              道题 · {survey.isAnonymous ? '匿名填写' : '记名填写'}
            </p>
          </div>
          <div className="rounded-lg bg-secondary/60 px-3 py-2">
            <p className="text-xs text-muted-foreground">问卷码</p>
            <p className="font-mono text-base font-bold tracking-wider text-primary">
              {survey.code}
            </p>
          </div>
        </div>
      </Card>

      <Tabs defaultValue="stats" className="space-y-4">
        <TabsList className="h-10 w-full sm:w-auto">
          <TabsTrigger value="stats">题目统计</TabsTrigger>
          <TabsTrigger value="responses">逐份答卷</TabsTrigger>
        </TabsList>

        <TabsContent value="stats" className="space-y-4">
          {results.stats.length === 0 ? (
            <Card className="p-5 sm:p-6">
              <Empty className="p-6 md:p-8">
                <EmptyHeader>
                  <EmptyMedia variant="icon">
                    <ClipboardList className="size-6" />
                  </EmptyMedia>
                  <EmptyTitle>还没有题目统计</EmptyTitle>
                  <EmptyDescription>问卷里还没有可以统计的题目</EmptyDescription>
                </EmptyHeader>
              </Empty>
            </Card>
          ) : (
            results.stats.map((stat: QuestionStat, index: number) => (
              <QuestionStatCard
                key={stat.questionId}
                index={index}
                stat={stat}
                question={questionMap.get(stat.questionId)}
                isAnonymous={survey.isAnonymous}
              />
            ))
          )}
        </TabsContent>

        <TabsContent value="responses" className="space-y-4">
          {results.responses.length === 0 ? (
            <Card className="p-5 sm:p-6">
              <Empty className="p-6 md:p-8">
                <EmptyHeader>
                  <EmptyMedia variant="icon">
                    <ClipboardList className="size-6" />
                  </EmptyMedia>
                  <EmptyTitle>还没有收到答卷</EmptyTitle>
                  <EmptyDescription>把链接或问卷码发给同学吧</EmptyDescription>
                </EmptyHeader>
                <EmptyContent>
                  <CopyLinkButton url={link} />
                </EmptyContent>
              </Empty>
            </Card>
          ) : (
            results.responses.map((response: SurveyResponseItem, index: number) => (
              <ResponseCard
                key={response.id}
                index={index}
                response={response}
                questions={results.questions}
                isAnonymous={survey.isAnonymous}
              />
            ))
          )}
        </TabsContent>
      </Tabs>

      <QrCodeDialog
        open={qrOpen}
        onOpenChange={(open: boolean) => setQrOpen(open)}
        title={survey.title}
        code={survey.code}
      />
    </div>
  );
};

export default AdminSurveyResultsPage;
