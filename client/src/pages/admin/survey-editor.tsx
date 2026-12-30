import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type ChangeEvent,
  type FC,
  type FormEvent,
} from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  AlertCircle,
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  CalendarDays,
  Loader2,
  Plus,
  Trash2,
} from 'lucide-react';
import dayjs from 'dayjs';
import { toast } from 'sonner';
import { Alert, AlertDescription } from '@client/src/components/ui/alert';
import { Button } from '@client/src/components/ui/button';
import { Calendar } from '@client/src/components/ui/calendar';
import { Card } from '@client/src/components/ui/card';
import { Input } from '@client/src/components/ui/input';
import { Label } from '@client/src/components/ui/label';
import { Popover, PopoverContent, PopoverTrigger } from '@client/src/components/ui/popover';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@client/src/components/ui/select';
import { Skeleton } from '@client/src/components/ui/skeleton';
import { Switch } from '@client/src/components/ui/switch';
import { Textarea } from '@client/src/components/ui/textarea';
import { adminApi, handleAdminUnauthorized } from '@client/src/api/classroom';
import { getApiErrorMessage } from '@client/src/lib/api-error';
import { cn } from '@/lib/utils';
import {
  QUESTION_TYPE_LABELS,
  QUESTION_TYPES,
  isQuestionType,
  type QuestionType,
  type SurveyQuestion,
  type SurveyQuestionInput,
  type SurveyUpsertRequest,
} from '@shared/api.interface';
import { ErrorState } from '@client/src/pages/admin/components/error-state';

interface EditorQuestion {
  key: string;
  id?: string;
  title: string;
  type: QuestionType;
  required: boolean;
  options: string[];
  ratingMax: number | null;
}

interface SurveyFormValidationInput {
  title: string;
  deadlineEnabled: boolean;
  deadlineDate: Date | undefined;
  questions: EditorQuestion[];
}

const HOUR_OPTIONS: string[] = Array.from(
  { length: 24 },
  (_value: unknown, index: number) => String(index).padStart(2, '0'),
);

const MINUTE_OPTIONS: string[] = [
  '00',
  '05',
  '10',
  '15',
  '20',
  '25',
  '30',
  '35',
  '40',
  '45',
  '50',
  '55',
  '59',
];

let questionKeySeed = 0;

const nextQuestionKey = (): string => {
  questionKeySeed += 1;
  return `editor-question-${questionKeySeed}`;
};

const createEditorQuestion = (type: QuestionType): EditorQuestion => ({
  key: nextQuestionKey(),
  title: '',
  type,
  required: true,
  options: type === 'single' || type === 'multiple' ? ['', ''] : [],
  ratingMax: type === 'rating' ? 5 : null,
});

const normalizeOptions = (options: string[]): string[] => {
  const seen = new Set<string>();
  const result: string[] = [];
  options.forEach((option: string) => {
    const trimmed = option.trim();
    if (!trimmed || seen.has(trimmed)) return;
    seen.add(trimmed);
    result.push(trimmed);
  });
  return result;
};

const validateSurveyForm = (input: SurveyFormValidationInput): string => {
  if (!input.title.trim()) return '请输入问卷标题';
  if (input.questions.length === 0) return '至少需要 1 道题目';
  for (let index = 0; index < input.questions.length; index += 1) {
    const question = input.questions[index];
    const questionNumber = index + 1;
    if (!question.title.trim()) return `第 ${questionNumber} 题还没有填写题目`;
    if (question.type === 'single' || question.type === 'multiple') {
      if (normalizeOptions(question.options).length < 2) {
        return `第 ${questionNumber} 题至少需要 2 个选项`;
      }
    }
    if (question.type === 'rating') {
      if (question.ratingMax !== 5 && question.ratingMax !== 10) {
        return `第 ${questionNumber} 题的满分需为 5 分或 10 分`;
      }
    }
  }
  if (input.deadlineEnabled && !input.deadlineDate) return '请选择截止日期';
  return '';
};

const QuestionHint: FC<{ children: string }> = ({ children }) => (
  <p className="rounded-lg border border-dashed border-border bg-secondary/40 px-3 py-2 text-sm text-muted-foreground">
    {children}
  </p>
);

const EditorSkeleton: FC = () => (
  <div className="mx-auto max-w-3xl space-y-5">
    <div className="space-y-3">
      <Skeleton className="h-4 w-24" />
      <Skeleton className="h-8 w-40" />
    </div>
    <Skeleton className="h-72 w-full rounded-xl" />
    <Skeleton className="h-36 w-full rounded-xl" />
    <Skeleton className="h-56 w-full rounded-xl" />
    <Skeleton className="h-11 w-full rounded-md" />
  </div>
);

const AdminSurveyEditorPage: FC = () => {
  const params = useParams<{ id: string }>();
  const id = params.id;
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [isAnonymous, setIsAnonymous] = useState(true);
  const [isOpen, setIsOpen] = useState(true);
  const [deadlineEnabled, setDeadlineEnabled] = useState(false);
  const [deadlineDate, setDeadlineDate] = useState<Date | undefined>(undefined);
  const [deadlineHour, setDeadlineHour] = useState('23');
  const [deadlineMinute, setDeadlineMinute] = useState('59');
  const [questions, setQuestions] = useState<EditorQuestion[]>(() => [createEditorQuestion('single')]);
  const [formError, setFormError] = useState('');
  const [submitError, setSubmitError] = useState('');
  const [datePickerOpen, setDatePickerOpen] = useState(false);

  const initializedRef = useRef<string | null>(null);
  const listEndRef = useRef<HTMLDivElement | null>(null);
  const shouldScrollRef = useRef(false);

  const detailQuery = useQuery({
    queryKey: ['admin-survey', id],
    queryFn: () => adminApi.getSurveyDetail(id ?? ''),
    enabled: Boolean(id),
    retry: false,
  });

  useEffect(() => {
    if (!id) {
      if (initializedRef.current !== 'new') {
        initializedRef.current = 'new';
        setTitle('');
        setDescription('');
        setIsAnonymous(true);
        setIsOpen(true);
        setDeadlineEnabled(false);
        setDeadlineDate(undefined);
        setDeadlineHour('23');
        setDeadlineMinute('59');
        setQuestions([createEditorQuestion('single')]);
        setFormError('');
        setSubmitError('');
      }
      return;
    }
    const detail = detailQuery.data;
    if (!detail) return;
    if (initializedRef.current === id) return;
    initializedRef.current = id;
    setTitle(detail.title);
    setDescription(detail.description);
    setIsAnonymous(detail.isAnonymous);
    setIsOpen(detail.isOpen);
    const parsedDeadline = detail.deadline ? dayjs(detail.deadline) : null;
    if (parsedDeadline && parsedDeadline.isValid()) {
      setDeadlineEnabled(true);
      setDeadlineDate(parsedDeadline.toDate());
      setDeadlineHour(parsedDeadline.format('HH'));
      setDeadlineMinute(parsedDeadline.format('mm'));
    } else {
      setDeadlineEnabled(false);
      setDeadlineDate(undefined);
      setDeadlineHour('23');
      setDeadlineMinute('59');
    }
    setQuestions(
      detail.questions.map((question: SurveyQuestion) => ({
        key: nextQuestionKey(),
        id: question.id,
        title: question.title,
        type: question.type,
        required: question.required,
        options: question.options ?? [],
        ratingMax: question.ratingMax,
      })),
    );
  }, [id, detailQuery.data]);

  useEffect(() => {
    if (!shouldScrollRef.current) return;
    shouldScrollRef.current = false;
    listEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }, [questions.length]);

  const saveMutation = useMutation({
    mutationFn: (body: SurveyUpsertRequest) =>
      id ? adminApi.updateSurvey(id, body) : adminApi.createSurvey(body),
    retry: false,
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['admin-surveys'] });
      void queryClient.invalidateQueries({ queryKey: ['admin-overview'] });
      if (id) void queryClient.invalidateQueries({ queryKey: ['admin-survey', id] });
      toast.success('问卷已保存');
      navigate('/admin/surveys');
    },
    onError: (error: unknown) => {
      setSubmitError(getApiErrorMessage(error, '保存失败，请稍后重试'));
      window.scrollTo({ top: 0, behavior: 'smooth' });
    },
  });

  useEffect(() => {
    const unauthorized =
      handleAdminUnauthorized(detailQuery.error) || handleAdminUnauthorized(saveMutation.error);
    if (unauthorized) navigate('/admin/login', { replace: true });
  }, [detailQuery.error, saveMutation.error, navigate]);

  const minuteOptions = useMemo<string[]>(() => {
    if (MINUTE_OPTIONS.includes(deadlineMinute)) return MINUTE_OPTIONS;
    return [...MINUTE_OPTIONS, deadlineMinute].sort();
  }, [deadlineMinute]);

  const handleTitleChange = (event: ChangeEvent<HTMLInputElement>): void => {
    setTitle(event.target.value);
    if (formError) setFormError('');
  };

  const handleDescriptionChange = (event: ChangeEvent<HTMLTextAreaElement>): void => {
    setDescription(event.target.value);
  };

  const handleDeadlineToggle = (checked: boolean): void => {
    setDeadlineEnabled(checked);
    if (formError) setFormError('');
  };

  const handleDeadlineDateSelect = (date: Date | undefined): void => {
    setDeadlineDate(date);
    setDatePickerOpen(false);
    if (formError) setFormError('');
  };

  const updateQuestion = (
    key: string,
    updater: (question: EditorQuestion) => EditorQuestion,
  ): void => {
    setQuestions((prev: EditorQuestion[]) =>
      prev.map((question: EditorQuestion) => (question.key === key ? updater(question) : question)),
    );
  };

  const handleQuestionTitleChange = (key: string, value: string): void => {
    updateQuestion(key, (question: EditorQuestion) => ({ ...question, title: value }));
    if (formError) setFormError('');
  };

  const handleQuestionTypeChange = (key: string, value: string): void => {
    if (!isQuestionType(value)) return;
    const nextType: QuestionType = value;
    updateQuestion(key, (question: EditorQuestion) => {
      const needsOptions = nextType === 'single' || nextType === 'multiple';
      const nextOptions = needsOptions
        ? question.options.length >= 2
          ? question.options
          : ['', '']
        : [];
      return {
        ...question,
        type: nextType,
        options: nextOptions,
        ratingMax: nextType === 'rating' ? (question.ratingMax === 10 ? 10 : 5) : null,
      };
    });
  };

  const handleQuestionRequiredChange = (key: string, checked: boolean): void => {
    updateQuestion(key, (question: EditorQuestion) => ({ ...question, required: checked }));
  };

  const handleOptionChange = (key: string, optionIndex: number, value: string): void => {
    updateQuestion(key, (question: EditorQuestion) => ({
      ...question,
      options: question.options.map((option: string, index: number) =>
        index === optionIndex ? value : option,
      ),
    }));
    if (formError) setFormError('');
  };

  const addOption = (key: string): void => {
    updateQuestion(key, (question: EditorQuestion) => ({
      ...question,
      options: [...question.options, ''],
    }));
  };

  const removeOption = (key: string, optionIndex: number): void => {
    updateQuestion(key, (question: EditorQuestion) => {
      if (question.options.length <= 2) return question;
      return {
        ...question,
        options: question.options.filter((_option: string, index: number) => index !== optionIndex),
      };
    });
  };

  const handleRatingMaxChange = (key: string, value: string): void => {
    const nextRatingMax: number = Number(value) === 10 ? 10 : 5;
    updateQuestion(key, (question: EditorQuestion) => ({ ...question, ratingMax: nextRatingMax }));
  };

  const addQuestion = (type: QuestionType): void => {
    shouldScrollRef.current = true;
    setQuestions((prev: EditorQuestion[]) => [...prev, createEditorQuestion(type)]);
  };

  const removeQuestion = (key: string): void => {
    setQuestions((prev: EditorQuestion[]) => {
      if (prev.length <= 1) return prev;
      return prev.filter((question: EditorQuestion) => question.key !== key);
    });
  };

  const moveQuestion = (index: number, direction: number): void => {
    setQuestions((prev: EditorQuestion[]) => {
      const target = index + direction;
      if (target < 0 || target >= prev.length) return prev;
      const next = [...prev];
      const [moved] = next.splice(index, 1);
      next.splice(target, 0, moved);
      return next;
    });
  };

  const buildPayload = (): SurveyUpsertRequest => {
    const deadlineIso: string | null =
      deadlineEnabled && deadlineDate
        ? new Date(
            deadlineDate.getFullYear(),
            deadlineDate.getMonth(),
            deadlineDate.getDate(),
            Number(deadlineHour),
            Number(deadlineMinute),
            0,
            0,
          ).toISOString()
        : null;
    const payloadQuestions: SurveyQuestionInput[] = questions.map(
      (question: EditorQuestion, index: number) => {
        const isChoice = question.type === 'single' || question.type === 'multiple';
        return {
          id: question.id,
          title: question.title.trim(),
          type: question.type,
          required: question.required,
          options: isChoice ? normalizeOptions(question.options) : [],
          ratingMax: question.type === 'rating' ? (question.ratingMax === 10 ? 10 : 5) : null,
          sortOrder: index,
        };
      },
    );
    return {
      title: title.trim(),
      description: description.trim(),
      isAnonymous,
      deadline: deadlineIso,
      isOpen,
      questions: payloadQuestions,
    };
  };

  const handleSubmit = (event: FormEvent<HTMLFormElement>): void => {
    event.preventDefault();
    const errorMessage = validateSurveyForm({ title, deadlineEnabled, deadlineDate, questions });
    if (errorMessage) {
      setSubmitError('');
      setFormError(errorMessage);
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }
    setFormError('');
    setSubmitError('');
    saveMutation.mutate(buildPayload());
  };

  if (id && detailQuery.isLoading) {
    return <EditorSkeleton />;
  }

  if (id && detailQuery.isError) {
    return (
      <div className="mx-auto max-w-3xl space-y-5">
        <Link
          to="/admin/surveys"
          className="inline-flex items-center gap-1.5 text-sm text-muted-foreground transition hover:text-primary"
        >
          <ArrowLeft className="size-4" />
          问卷管理
        </Link>
        <h1 className="font-display text-2xl font-bold">编辑问卷</h1>
        <ErrorState
          message={getApiErrorMessage(detailQuery.error, '问卷加载失败，请稍后重试')}
          onRetry={() => void detailQuery.refetch()}
          retrying={detailQuery.isFetching}
        />
        <Button asChild variant="outline">
          <Link to="/admin/surveys">返回问卷管理</Link>
        </Button>
      </div>
    );
  }

  const topError = formError || submitError;

  return (
    <div className="mx-auto max-w-3xl space-y-5">
      <div className="space-y-3">
        <Link
          to="/admin/surveys"
          className="inline-flex items-center gap-1.5 text-sm text-muted-foreground transition hover:text-primary"
        >
          <ArrowLeft className="size-4" />
          问卷管理
        </Link>
        <h1 className="font-display text-2xl font-bold">{id ? '编辑问卷' : '创建问卷'}</h1>
      </div>

      {topError ? (
        <Alert variant="destructive">
          <AlertCircle />
          <AlertDescription>{topError}</AlertDescription>
        </Alert>
      ) : null}

      <form onSubmit={handleSubmit} noValidate className="space-y-5">
        <Card className="space-y-4 p-5 sm:p-6">
          <h2 className="font-display text-base font-semibold">基本信息</h2>
          <div className="space-y-2">
            <Label htmlFor="survey-title">问卷标题</Label>
            <Input
              id="survey-title"
              value={title}
              onChange={handleTitleChange}
              placeholder="例如：本学期学习情况调查"
              maxLength={200}
              className="h-11"
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="survey-description">问卷说明（可选）</Label>
            <Textarea
              id="survey-description"
              value={description}
              onChange={handleDescriptionChange}
              placeholder="向同学说明这份问卷的用途"
              rows={3}
              maxLength={500}
            />
          </div>
          <div className="flex items-start justify-between gap-3 rounded-lg bg-secondary/50 px-3 py-3">
            <div className="space-y-1">
              <Label htmlFor="survey-anonymous" className="cursor-pointer">
                匿名填写
              </Label>
              <p className="text-xs text-muted-foreground">
                {isAnonymous ? '填写人无需留下姓名和学号' : '填写时需要填写姓名和学号'}
              </p>
            </div>
            <Switch
              id="survey-anonymous"
              checked={isAnonymous}
              onCheckedChange={(checked: boolean) => setIsAnonymous(checked)}
              aria-label="匿名填写"
            />
          </div>
          <div className="flex items-start justify-between gap-3 rounded-lg bg-secondary/50 px-3 py-3">
            <div className="space-y-1">
              <Label htmlFor="survey-open" className="cursor-pointer">
                开放填写
              </Label>
              <p className="text-xs text-muted-foreground">关闭后同学将无法提交</p>
            </div>
            <Switch
              id="survey-open"
              checked={isOpen}
              onCheckedChange={(checked: boolean) => setIsOpen(checked)}
              aria-label="开放填写"
            />
          </div>
        </Card>

        <Card className="space-y-4 p-5 sm:p-6">
          <div className="flex items-start justify-between gap-3">
            <div className="space-y-1">
              <Label htmlFor="survey-deadline-enabled" className="cursor-pointer text-base font-semibold">
                设置截止时间
              </Label>
              <p className="text-xs text-muted-foreground">超过截止时间后问卷会自动停止收集</p>
            </div>
            <Switch
              id="survey-deadline-enabled"
              checked={deadlineEnabled}
              onCheckedChange={handleDeadlineToggle}
              aria-label="设置截止时间"
            />
          </div>
          {deadlineEnabled ? (
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
              <Popover open={datePickerOpen} onOpenChange={setDatePickerOpen}>
                <PopoverTrigger asChild>
                  <Button
                    type="button"
                    variant="outline"
                    className={cn(
                      'h-11 min-w-0 flex-1 justify-start font-normal',
                      !deadlineDate && 'text-muted-foreground',
                    )}
                  >
                    <CalendarDays />
                    <span className="truncate">
                      {deadlineDate ? dayjs(deadlineDate).format('YYYY年M月D日') : '选择截止日期'}
                    </span>
                  </Button>
                </PopoverTrigger>
                <PopoverContent className="w-auto p-0" align="start">
                  <Calendar
                    mode="single"
                    selected={deadlineDate}
                    defaultMonth={deadlineDate}
                    onSelect={handleDeadlineDateSelect}
                  />
                </PopoverContent>
              </Popover>
              <div className="flex items-center gap-2">
                <Select
                  value={deadlineHour}
                  onValueChange={(value: string) => setDeadlineHour(value)}
                >
                  <SelectTrigger className="h-11 w-20" aria-label="截止小时">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {HOUR_OPTIONS.map((hour: string) => (
                      <SelectItem key={hour} value={hour}>
                        {hour} 时
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <span className="text-sm text-muted-foreground">:</span>
                <Select
                  value={deadlineMinute}
                  onValueChange={(value: string) => setDeadlineMinute(value)}
                >
                  <SelectTrigger className="h-11 w-20" aria-label="截止分钟">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {minuteOptions.map((minute: string) => (
                      <SelectItem key={minute} value={minute}>
                        {minute} 分
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>
          ) : null}
        </Card>

        <section className="space-y-4">
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-display text-base font-semibold">题目</h2>
            <span className="text-xs text-muted-foreground">
              共 <span className="tnum font-semibold text-foreground">{questions.length}</span> 道
            </span>
          </div>

          {questions.map((question: EditorQuestion, index: number) => {
            const isChoice = question.type === 'single' || question.type === 'multiple';
            return (
              <Card key={question.key} className="space-y-4 p-5 sm:p-6">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-display text-sm font-semibold">第 {index + 1} 题</span>
                    <Select
                      value={question.type}
                      onValueChange={(value: string) =>
                        handleQuestionTypeChange(question.key, value)
                      }
                    >
                      <SelectTrigger className="h-9 w-[8.5rem]" aria-label={`第 ${index + 1} 题题型`}>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {QUESTION_TYPES.map((type: QuestionType) => (
                          <SelectItem key={type} value={type}>
                            {QUESTION_TYPE_LABELS[type]}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="flex items-center gap-1">
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      aria-label={`上移第 ${index + 1} 题`}
                      disabled={index === 0}
                      onClick={() => moveQuestion(index, -1)}
                    >
                      <ArrowUp />
                    </Button>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      aria-label={`下移第 ${index + 1} 题`}
                      disabled={index === questions.length - 1}
                      onClick={() => moveQuestion(index, 1)}
                    >
                      <ArrowDown />
                    </Button>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      aria-label={`删除第 ${index + 1} 题`}
                      className="text-destructive hover:text-destructive"
                      disabled={questions.length <= 1}
                      onClick={() => removeQuestion(question.key)}
                    >
                      <Trash2 />
                    </Button>
                  </div>
                </div>

                <div className="space-y-2">
                  <Label htmlFor={`question-title-${question.key}`}>题目</Label>
                  <Input
                    id={`question-title-${question.key}`}
                    value={question.title}
                    onChange={(event: ChangeEvent<HTMLInputElement>) =>
                      handleQuestionTitleChange(question.key, event.target.value)
                    }
                    placeholder="请输入题目内容"
                    maxLength={200}
                    className="h-11"
                  />
                </div>

                {isChoice ? (
                  <div className="space-y-2">
                    <Label>选项</Label>
                    <div className="space-y-2">
                      {question.options.map((option: string, optionIndex: number) => (
                        <div key={optionIndex} className="flex items-center gap-2">
                          <Input
                            value={option}
                            onChange={(event: ChangeEvent<HTMLInputElement>) =>
                              handleOptionChange(question.key, optionIndex, event.target.value)
                            }
                            placeholder={`选项 ${optionIndex + 1}`}
                            maxLength={200}
                            className="h-11 min-w-0 flex-1"
                            aria-label={`第 ${index + 1} 题选项 ${optionIndex + 1}`}
                          />
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            aria-label="删除选项"
                            disabled={question.options.length <= 2}
                            onClick={() => removeOption(question.key, optionIndex)}
                          >
                            <Trash2 />
                          </Button>
                        </div>
                      ))}
                    </div>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => addOption(question.key)}
                    >
                      <Plus />
                      添加选项
                    </Button>
                  </div>
                ) : null}

                {question.type === 'rating' ? (
                  <div className="space-y-2">
                    <Label htmlFor={`question-rating-${question.key}`}>满分</Label>
                    <Select
                      value={String(question.ratingMax ?? 5)}
                      onValueChange={(value: string) =>
                        handleRatingMaxChange(question.key, value)
                      }
                    >
                      <SelectTrigger
                        id={`question-rating-${question.key}`}
                        className="h-11 w-full sm:w-40"
                        aria-label={`第 ${index + 1} 题满分`}
                      >
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="5">5 分</SelectItem>
                        <SelectItem value="10">10 分</SelectItem>
                      </SelectContent>
                    </Select>
                    <p className="text-xs text-muted-foreground">同学将用星级打分</p>
                  </div>
                ) : null}

                {question.type === 'text' ? (
                  <QuestionHint>同学可输入多行文字回答</QuestionHint>
                ) : null}

                <div className="flex items-center justify-between gap-3 rounded-lg bg-secondary/50 px-3 py-2.5">
                  <Label
                    htmlFor={`question-required-${question.key}`}
                    className="cursor-pointer"
                  >
                    必答
                  </Label>
                  <Switch
                    id={`question-required-${question.key}`}
                    checked={question.required}
                    onCheckedChange={(checked: boolean) =>
                      handleQuestionRequiredChange(question.key, checked)
                    }
                    aria-label={`第 ${index + 1} 题必答`}
                  />
                </div>
              </Card>
            );
          })}

          <div
            ref={listEndRef}
            className="rounded-xl border border-dashed border-border bg-card/60 p-4"
          >
            <p className="mb-3 text-sm text-muted-foreground">继续添加题目</p>
            <div className="flex flex-wrap gap-2">
              <Button type="button" variant="outline" onClick={() => addQuestion('single')}>
                <Plus />
                添加单选题
              </Button>
              <Button type="button" variant="outline" onClick={() => addQuestion('multiple')}>
                <Plus />
                添加多选题
              </Button>
              <Button type="button" variant="outline" onClick={() => addQuestion('text')}>
                <Plus />
                添加填空题
              </Button>
              <Button type="button" variant="outline" onClick={() => addQuestion('rating')}>
                <Plus />
                添加打分题
              </Button>
            </div>
          </div>
        </section>

        <div className="flex flex-col-reverse gap-2 sm:flex-row sm:items-center sm:justify-end">
          <Button asChild variant="outline">
            <Link to="/admin/surveys">取消</Link>
          </Button>
          <Button type="submit" disabled={saveMutation.isPending}>
            {saveMutation.isPending ? <Loader2 className="animate-spin" /> : null}
            {saveMutation.isPending ? '正在保存…' : '保存问卷'}
          </Button>
        </div>
      </form>
    </div>
  );
};

export default AdminSurveyEditorPage;
