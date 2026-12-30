import { useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { AlertCircle, ClipboardList, Hash, History, Search, Sparkles, UserRound } from 'lucide-react';
import { toast } from 'sonner';
import { publicApi } from '@client/src/api/classroom';
import { getApiErrorMessage } from '@client/src/lib/api-error';
import { Alert, AlertDescription } from '@client/src/components/ui/alert';
import { Button } from '@client/src/components/ui/button';
import { Card } from '@client/src/components/ui/card';
import { Input } from '@client/src/components/ui/input';
import { Label } from '@client/src/components/ui/label';
import { Skeleton } from '@client/src/components/ui/skeleton';
import {
  addQueryHistory,
  getLastStudent,
  getQueryHistory,
  saveLastStudent,
  type StudentQueryHistoryItem,
} from '@client/src/utils/storage';
import type { StudentQueryResult } from '@shared/api.interface';
import ScoreResult, { ScoreResultSkeleton } from './ScoreResult';

interface QueryVariables {
  studentNo: string;
  studentName: string;
}

const HomePage = () => {
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const [studentNo, setStudentNo] = useState<string>(() => getLastStudent()?.studentNo ?? '');
  const [studentName, setStudentName] = useState<string>(() => getLastStudent()?.studentName ?? '');
  const [history, setHistory] = useState<StudentQueryHistoryItem[]>(() => getQueryHistory());
  const [queryError, setQueryError] = useState<string | null>(null);
  const [result, setResult] = useState<StudentQueryResult | null>(null);
  const [surveyCode, setSurveyCode] = useState<string>('');
  const [surveyCodeError, setSurveyCodeError] = useState<string | null>(null);

  const statusQuery = useQuery({
    queryKey: ['public-status'],
    queryFn: () => publicApi.getStatus(),
  });

  const seedMutation = useMutation({
    mutationFn: () => publicApi.seedDemo(),
    retry: false,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['public-status'] });
      toast.success('示例数据已载入，可以开始体验了');
    },
    onError: (error: unknown) => {
      toast.error(getApiErrorMessage(error, '载入示例数据失败，请稍后重试'));
    },
  });

  const queryMutation = useMutation({
    mutationFn: (variables: QueryVariables) =>
      publicApi.queryScores(variables.studentNo, variables.studentName),
    retry: false,
    onMutate: () => {
      setResult(null);
      setQueryError(null);
    },
    onSuccess: (data: StudentQueryResult, variables: QueryVariables) => {
      setResult(data);
      saveLastStudent(variables.studentNo, variables.studentName);
      setHistory(addQueryHistory(variables.studentNo, variables.studentName));
    },
    onError: (error: unknown) => {
      setQueryError(getApiErrorMessage(error, '查询失败，请稍后重试'));
    },
  });

  const handleQuerySubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const no = studentNo.trim();
    const name = studentName.trim();
    if (!no || !name) {
      setQueryError('请输入学号和姓名');
      return;
    }
    setQueryError(null);
    queryMutation.mutate({ studentNo: no, studentName: name });
  };

  const handleSurveySubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const code = surveyCode.trim();
    if (!code) {
      setSurveyCodeError('请输入问卷码');
      return;
    }
    setSurveyCodeError(null);
    navigate(`/survey/${code.toUpperCase()}`);
  };

  const handleHistorySelect = (item: StudentQueryHistoryItem) => {
    setStudentNo(item.studentNo);
    setStudentName(item.studentName);
    setQueryError(null);
  };

  const status = statusQuery.data;
  const isEmpty =
    status !== undefined && !status.hasAnyData && !status.hasExams && !status.hasSurveys;

  return (
    <div className="space-y-6">
      <section className="space-y-2">
        <h1 className="font-display text-3xl font-black sm:text-4xl">成绩查询</h1>
        <p className="text-base text-muted-foreground sm:text-lg">
          输入学号和姓名，查看各科成绩与班级排名
        </p>
      </section>

      {statusQuery.isPending ? (
        <Card className="p-5 sm:p-6">
          <Skeleton className="h-6 w-1/3" />
          <Skeleton className="mt-3 h-4 w-2/3" />
          <Skeleton className="mt-4 h-12 w-44" />
        </Card>
      ) : isEmpty ? (
        <Card className="rise border-primary/30 bg-primary/5 p-5 sm:p-6">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-start gap-3">
              <span className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
                <Sparkles className="size-6" />
              </span>
              <div className="space-y-1">
                <h2 className="font-display text-xl font-bold">还没有成绩和问卷</h2>
                <p className="text-base text-muted-foreground">
                  载入一份示例考试和示例问卷，马上体验查分与填写问卷。
                </p>
              </div>
            </div>
            <Button
              type="button"
              className="h-12 w-full shrink-0 text-base font-semibold sm:w-auto sm:px-6"
              onClick={() => seedMutation.mutate()}
              disabled={seedMutation.isPending}
            >
              {seedMutation.isPending ? '正在载入…' : '一键载入示例数据'}
            </Button>
          </div>
        </Card>
      ) : null}

      <div className="grid items-start gap-4 sm:gap-5 lg:grid-cols-3">
        <Card className="p-5 sm:p-6 lg:col-span-2">
          <form onSubmit={handleQuerySubmit} className="space-y-4" noValidate>
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="student-no" className="text-base font-medium">
                  学号
                </Label>
                <div className="relative">
                  <Hash className="pointer-events-none absolute left-3 top-1/2 size-5 -translate-y-1/2 text-muted-foreground" />
                  <Input
                    id="student-no"
                    value={studentNo}
                    onChange={(event) => setStudentNo(event.target.value)}
                    inputMode="numeric"
                    placeholder="如 20250101"
                    autoComplete="off"
                    className="h-12 pl-10 text-base md:text-base"
                  />
                </div>
              </div>
              <div className="space-y-2">
                <Label htmlFor="student-name" className="text-base font-medium">
                  姓名
                </Label>
                <div className="relative">
                  <UserRound className="pointer-events-none absolute left-3 top-1/2 size-5 -translate-y-1/2 text-muted-foreground" />
                  <Input
                    id="student-name"
                    value={studentName}
                    onChange={(event) => setStudentName(event.target.value)}
                    placeholder="请输入姓名"
                    autoComplete="name"
                    className="h-12 pl-10 text-base md:text-base"
                  />
                </div>
              </div>
            </div>

            <Button
              type="submit"
              className="h-12 w-full text-base font-semibold sm:w-auto sm:px-8"
              disabled={queryMutation.isPending}
            >
              <Search className="size-5" />
              {queryMutation.isPending ? '正在查询…' : '查询成绩'}
            </Button>

            {queryError ? (
              <Alert variant="destructive">
                <AlertCircle />
                <AlertDescription className="text-sm font-medium text-destructive">
                  {queryError}
                </AlertDescription>
              </Alert>
            ) : null}
          </form>

          {history.length > 0 ? (
            <div className="mt-5 border-t border-border pt-4">
              <div className="mb-2 flex items-center gap-1.5 text-sm text-muted-foreground">
                <History className="size-4" />
                最近查询
              </div>
              <div className="flex flex-wrap gap-2">
                {history.map((item: StudentQueryHistoryItem) => (
                  <button
                    key={`${item.studentNo}-${item.studentName}`}
                    type="button"
                    onClick={() => handleHistorySelect(item)}
                    className="flex min-h-12 items-center gap-2 rounded-lg border border-border bg-card px-3.5 text-left text-base transition-colors hover:border-primary/50 hover:bg-accent"
                  >
                    <span className="font-medium">{item.studentName}</span>
                    <span className="tnum text-sm text-muted-foreground">{item.studentNo}</span>
                  </button>
                ))}
              </div>
            </div>
          ) : null}
        </Card>

        <Card className="flex flex-col p-5 sm:p-6">
          <div className="flex items-center gap-2.5">
            <span className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
              <ClipboardList className="size-5" />
            </span>
            <h2 className="font-display text-xl font-bold">填写问卷</h2>
          </div>
          <p className="mt-2 text-base text-muted-foreground">
            输入老师给的问卷码，或直接打开老师发的链接。
          </p>
          <form onSubmit={handleSurveySubmit} className="mt-4 flex flex-col gap-2" noValidate>
            <Label htmlFor="survey-code" className="text-base font-medium">
              问卷码
            </Label>
            <Input
              id="survey-code"
              value={surveyCode}
              onChange={(event) => setSurveyCode(event.target.value)}
              placeholder="请输入问卷码"
              autoComplete="off"
              className="h-12 text-base md:text-base"
            />
            {surveyCodeError ? (
              <p className="text-sm font-medium text-destructive">{surveyCodeError}</p>
            ) : null}
            <Button type="submit" className="h-12 w-full text-base font-semibold">
              去填写
            </Button>
          </form>
          <p className="mt-3 text-xs text-muted-foreground sm:text-sm">
            问卷无需登录，同一份问卷每人只能提交一次。
          </p>
        </Card>
      </div>

      {queryMutation.isPending ? (
        <ScoreResultSkeleton />
      ) : result ? (
        <ScoreResult result={result} />
      ) : null}
    </div>
  );
};

export default HomePage;
