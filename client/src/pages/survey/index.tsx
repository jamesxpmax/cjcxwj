import { useMemo, useState, type FormEvent } from 'react';
import { useParams } from 'react-router-dom';
import { useMutation, useQuery } from '@tanstack/react-query';
import {
  AlertCircle,
  CheckCircle2,
  ClipboardList,
  Clock,
  Lock,
  RotateCw,
  UserRound,
} from 'lucide-react';
import { publicApi } from '@client/src/api/classroom';
import { getApiErrorMessage } from '@client/src/lib/api-error';
import { Alert, AlertDescription } from '@client/src/components/ui/alert';
import { Badge } from '@client/src/components/ui/badge';
import { Button } from '@client/src/components/ui/button';
import { Card } from '@client/src/components/ui/card';
import { Input } from '@client/src/components/ui/input';
import { Label } from '@client/src/components/ui/label';
import {
  getClientId,
  hasSubmittedSurvey,
  markSurveySubmitted,
} from '@client/src/utils/storage';
import type {
  AnswerValue,
  PublicSurveyResult,
  SurveyQuestion,
  SurveySubmitRequest,
} from '@shared/api.interface';
import QuestionCard, { isQuestionAnswered } from './QuestionCard';
import {
  ReturnHomeButton,
  SurveyPageSkeleton,
  SurveyStateCard,
} from './SurveyStates';

function formatDeadline(value: string | null): string {
  if (!value) return '';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  const pad = (n: number): string => String(n).padStart(2, '0');
  const datePart = `${date.getFullYear()}年${date.getMonth() + 1}月${date.getDate()}日`;
  const timePart = `${pad(date.getHours())}:${pad(date.getMinutes())}`;
  return `${datePart} ${timePart}`;
}

function scrollToElement(id: string): void {
  const element = document.getElementById(id);
  if (element && typeof element.scrollIntoView === 'function') {
    element.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }
}

const SurveyPage = () => {
  const params = useParams<{ code: string }>();
  const code = (params.code ?? '').trim().toUpperCase();
  const clientId = useMemo(() => getClientId(), []);

  const [locallySubmitted, setLocallySubmitted] = useState<boolean>(() =>
    code ? hasSubmittedSurvey(code) : false,
  );
  const [success, setSuccess] = useState<boolean>(false);
  const [duplicateNotice, setDuplicateNotice] = useState<boolean>(false);
  const [respondentName, setRespondentName] = useState<string>('');
  const [respondentNo, setRespondentNo] = useState<string>('');
  const [answers, setAnswers] = useState<Record<string, AnswerValue>>({});
  const [submitError, setSubmitError] = useState<string | null>(null);

  const surveyQuery = useQuery({
    queryKey: ['public-survey', code, clientId],
    queryFn: async (): Promise<PublicSurveyResult> => {
      const data: PublicSurveyResult = await publicApi.getSurvey(code, clientId);
      if (data.alreadySubmitted) markSurveySubmitted(code);
      return data;
    },
    enabled: !locallySubmitted && code.length > 0,
    retry: false,
  });

  const submitMutation = useMutation({
    mutationFn: (body: SurveySubmitRequest) => publicApi.submitSurvey(code, body),
    retry: false,
    onSuccess: () => {
      markSurveySubmitted(code);
      setLocallySubmitted(true);
      setSuccess(true);
    },
    onError: (error: unknown) => {
      const message = getApiErrorMessage(error, '提交失败，请稍后重试');
      const status = (error as { response?: { status?: number } }).response?.status;
      if (status === 409 || message.includes('已提交过')) {
        markSurveySubmitted(code);
        setLocallySubmitted(true);
        setDuplicateNotice(true);
        setSubmitError(null);
        return;
      }
      setSubmitError(message);
    },
  });

  const handleAnswerChange = (questionId: string, value: AnswerValue | undefined) => {
    setAnswers((prev: Record<string, AnswerValue>) => {
      const next: Record<string, AnswerValue> = { ...prev };
      if (value === undefined) delete next[questionId];
      else next[questionId] = value;
      return next;
    });
    if (submitError) setSubmitError(null);
  };

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!surveyQuery.data || submitMutation.isPending) return;
    const surveyInfo = surveyQuery.data.survey;

    if (!surveyInfo.isAnonymous) {
      if (!respondentName.trim()) {
        setSubmitError('请填写你的姓名');
        scrollToElement('respondent-info');
        return;
      }
      if (!respondentNo.trim()) {
        setSubmitError('请填写你的学号');
        scrollToElement('respondent-info');
        return;
      }
    }

    const questions: SurveyQuestion[] = surveyQuery.data.questions;
    for (let i = 0; i < questions.length; i += 1) {
      const question = questions[i];
      if (!question.required) continue;
      if (!isQuestionAnswered(question, answers[question.id])) {
        setSubmitError(`请回答第 ${i + 1} 题：${question.title}`);
        scrollToElement(`question-${question.id}`);
        return;
      }
    }

    setSubmitError(null);
    submitMutation.mutate({
      clientId,
      respondentName: surveyInfo.isAnonymous ? undefined : respondentName.trim(),
      respondentNo: surveyInfo.isAnonymous ? undefined : respondentNo.trim(),
      answers,
    });
  };

  if (success) {
    return (
      <div className="mx-auto w-full max-w-2xl">
        <SurveyStateCard
          tone="success"
          rise
          icon={<CheckCircle2 className="size-16" />}
          title="提交成功"
          description="感谢你的参与，你的回答已记录"
        >
          <ReturnHomeButton />
        </SurveyStateCard>
      </div>
    );
  }

  const surveyData = surveyQuery.data;
  const alreadySubmitted = locallySubmitted || surveyData?.alreadySubmitted === true;

  if (alreadySubmitted) {
    return (
      <div className="mx-auto w-full max-w-2xl">
        <SurveyStateCard
          tone="success"
          rise
          icon={<CheckCircle2 className="size-16" />}
          title="您已提交过本问卷"
          description="感谢你的参与，同一份问卷每人只能提交一次"
          note={duplicateNotice ? '系统检测到你已经提交过这份问卷，无需重复提交。' : undefined}
        >
          <ReturnHomeButton />
        </SurveyStateCard>
      </div>
    );
  }

  if (!code) {
    return (
      <div className="mx-auto w-full max-w-2xl">
        <SurveyStateCard
          tone="danger"
          icon={<AlertCircle className="size-14" />}
          title="问卷不存在或已删除"
          description="问卷不存在或已删除"
        >
          <ReturnHomeButton />
        </SurveyStateCard>
      </div>
    );
  }

  if (surveyQuery.isPending) {
    return <SurveyPageSkeleton />;
  }

  if (surveyQuery.isError || !surveyData) {
    const message = surveyQuery.isError
      ? getApiErrorMessage(surveyQuery.error, '问卷不存在或已删除')
      : '问卷不存在或已删除';
    return (
      <div className="mx-auto w-full max-w-2xl">
        <SurveyStateCard
          tone="danger"
          icon={<AlertCircle className="size-14" />}
          title="问卷不存在或已删除"
          description={message}
        >
          <Button
            type="button"
            variant="outline"
            className="h-12 w-full text-base font-semibold sm:w-auto"
            onClick={() => surveyQuery.refetch()}
          >
            <RotateCw className="size-4" />
            重新加载
          </Button>
          <ReturnHomeButton />
        </SurveyStateCard>
      </div>
    );
  }

  const survey = surveyData.survey;
  const questions: SurveyQuestion[] = surveyData.questions;
  const deadlineText = formatDeadline(survey.deadline);

  if (!survey.accepting) {
    const closed = survey.closedReason === 'expired'
      ? { title: '问卷已截止', description: '这份问卷已超过截止时间' }
      : { title: '问卷已关闭', description: '这份问卷目前已停止收集' };
    return (
      <div className="mx-auto w-full max-w-2xl">
        <SurveyStateCard
          tone="muted"
          rise
          icon={survey.closedReason === 'expired'
            ? <Clock className="size-14" />
            : <Lock className="size-14" />}
          title={closed.title}
          description={closed.description}
        >
          <ReturnHomeButton />
        </SurveyStateCard>
      </div>
    );
  }

  return (
    <div className="mx-auto w-full max-w-2xl space-y-5 pb-8">
      <Card className="rise p-5 sm:p-6">
        <h1 className="font-display text-2xl font-bold sm:text-3xl">{survey.title}</h1>
        {survey.description ? (
          <p className="mt-2 whitespace-pre-line text-base text-muted-foreground">
            {survey.description}
          </p>
        ) : null}
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <Badge variant="secondary" className="gap-1.5 px-2.5 py-1 text-xs sm:text-sm">
            {survey.isAnonymous ? (
              <UserRound className="size-3.5" />
            ) : (
              <ClipboardList className="size-3.5" />
            )}
            {survey.isAnonymous ? '匿名填写' : '需要填写姓名和学号'}
          </Badge>
          {deadlineText ? (
            <Badge variant="secondary" className="gap-1.5 px-2.5 py-1 text-xs sm:text-sm">
              <Clock className="size-3.5" />
              截止：{deadlineText}
            </Badge>
          ) : null}
        </div>
      </Card>

      <form onSubmit={handleSubmit} className="space-y-5" noValidate>
        {!survey.isAnonymous ? (
          <Card id="respondent-info" className="scroll-mt-24 p-5 sm:p-6">
            <h2 className="font-display text-lg font-bold">你的信息</h2>
            <p className="mt-1 text-sm text-muted-foreground">
              这份问卷需要登记姓名和学号，请如实填写。
            </p>
            <div className="mt-4 grid gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="respondent-name" className="text-base font-medium">
                  姓名 <span className="text-destructive">*</span>
                </Label>
                <Input
                  id="respondent-name"
                  value={respondentName}
                  onChange={(event) => setRespondentName(event.target.value)}
                  placeholder="请输入姓名"
                  autoComplete="name"
                  className="h-12 text-base md:text-base"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="respondent-no" className="text-base font-medium">
                  学号 <span className="text-destructive">*</span>
                </Label>
                <Input
                  id="respondent-no"
                  value={respondentNo}
                  onChange={(event) => setRespondentNo(event.target.value)}
                  inputMode="numeric"
                  placeholder="如 20250101"
                  autoComplete="off"
                  className="h-12 text-base md:text-base"
                />
              </div>
            </div>
          </Card>
        ) : null}

        {questions.map((question: SurveyQuestion, index: number) => (
          <QuestionCard
            key={question.id}
            question={question}
            index={index}
            value={answers[question.id]}
            onChange={handleAnswerChange}
          />
        ))}

        <div className="space-y-3">
          {submitError ? (
            <Alert variant="destructive">
              <AlertCircle />
              <AlertDescription className="text-sm font-medium text-destructive">
                {submitError}
              </AlertDescription>
            </Alert>
          ) : null}
          <Button
            type="submit"
            className="h-14 w-full text-base font-semibold"
            disabled={submitMutation.isPending}
          >
            {submitMutation.isPending ? '正在提交…' : '提交问卷'}
          </Button>
          <p className="text-center text-xs text-muted-foreground">
            提交后不可修改，请确认作答无误
          </p>
        </div>
      </form>
    </div>
  );
};

export default SurveyPage;
