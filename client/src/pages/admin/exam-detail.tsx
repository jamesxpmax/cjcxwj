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
  AlertTriangle,
  ArrowLeft,
  CalendarDays,
  Download,
  FileSpreadsheet,
  Loader2,
  Pencil,
  Plus,
  Search,
  Trash2,
  Upload,
} from 'lucide-react';
import dayjs from 'dayjs';
import * as XLSX from 'xlsx';
import { toast } from 'sonner';
import { Table, type TableColumnsType } from '@lark-apaas/client-toolkit/antd-table';
import { Alert, AlertDescription, AlertTitle } from '@client/src/components/ui/alert';
import { Badge } from '@client/src/components/ui/badge';
import { Button } from '@client/src/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@client/src/components/ui/dialog';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@client/src/components/ui/dropdown-menu';
import { Input } from '@client/src/components/ui/input';
import { Label } from '@client/src/components/ui/label';
import { Skeleton } from '@client/src/components/ui/skeleton';
import { adminApi, handleAdminUnauthorized } from '@client/src/api/classroom';
import { getApiErrorMessage } from '@client/src/lib/api-error';
import type {
  ImportCommitResult,
  ImportRow,
  ImportRowError,
  ScoreInput,
  ScoreRecord,
} from '@shared/api.interface';
import { ConfirmDialog } from '@client/src/pages/admin/components/confirm-dialog';
import { ErrorState } from '@client/src/pages/admin/components/error-state';
import { GradeBadge } from '@client/src/pages/admin/components/grade-badge';
import { useAdminUnauthorized } from '@client/src/pages/admin/components/use-admin-unauthorized';

const PAGE_SIZE = 20;

interface ScoreFormState {
  studentNo: string;
  studentName: string;
  subject: string;
  score: string;
  grade: string;
}

interface ScoreFieldErrors {
  studentNo?: string;
  studentName?: string;
  subject?: string;
  score?: string;
}

interface PreviewRow extends ImportRow {
  key: string;
}

interface SaveScorePayload {
  id: string | null;
  body: ScoreInput;
}

const EMPTY_FORM: ScoreFormState = {
  studentNo: '',
  studentName: '',
  subject: '',
  score: '',
  grade: '',
};

const IMPORT_PREVIEW_COLUMNS: TableColumnsType<PreviewRow> = [
  { title: '学号', dataIndex: 'studentNo', key: 'studentNo', width: 110 },
  { title: '姓名', dataIndex: 'studentName', key: 'studentName', width: 90 },
  { title: '科目', dataIndex: 'subject', key: 'subject', width: 90 },
  { title: '分数', dataIndex: 'score', key: 'score', width: 70 },
  { title: '等级', dataIndex: 'grade', key: 'grade', width: 70 },
];

const ExamHeaderSkeleton: FC = () => (
  <div className="space-y-2">
    <Skeleton className="h-8 w-56 max-w-full" />
    <Skeleton className="h-4 w-40" />
  </div>
);

const AdminExamDetailPage: FC = () => {
  const params = useParams<{ id: string }>();
  const examId = params.id ?? '';
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const [page, setPage] = useState(1);
  const [keywordInput, setKeywordInput] = useState('');
  const [keyword, setKeyword] = useState('');

  const [scoreDialogOpen, setScoreDialogOpen] = useState(false);
  const [editingScore, setEditingScore] = useState<ScoreRecord | null>(null);
  const [form, setForm] = useState<ScoreFormState>(EMPTY_FORM);
  const [fieldErrors, setFieldErrors] = useState<ScoreFieldErrors>({});
  const [scoreSubmitError, setScoreSubmitError] = useState('');
  const [deleteScoreTarget, setDeleteScoreTarget] = useState<ScoreRecord | null>(null);

  const [importOpen, setImportOpen] = useState(false);
  const [importRows, setImportRows] = useState<string[][] | null>(null);
  const [importFileName, setImportFileName] = useState('');
  const [parseError, setParseError] = useState('');
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [exporting, setExporting] = useState<'csv' | 'xlsx' | null>(null);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setKeyword(keywordInput.trim());
      setPage(1);
    }, 300);
    return () => window.clearTimeout(timer);
  }, [keywordInput]);

  const examQuery = useQuery({
    queryKey: ['admin-exam', examId],
    queryFn: () => adminApi.getExamDetail(examId),
    enabled: Boolean(examId),
    retry: false,
  });

  const scoresQuery = useQuery({
    queryKey: ['admin-scores', examId, page, PAGE_SIZE, keyword],
    queryFn: () => adminApi.listScores(examId, { page, pageSize: PAGE_SIZE, keyword }),
    enabled: Boolean(examId),
    retry: false,
  });

  const invalidateScores = () => {
    void queryClient.invalidateQueries({ queryKey: ['admin-scores', examId] });
    void queryClient.invalidateQueries({ queryKey: ['admin-exam', examId] });
    void queryClient.invalidateQueries({ queryKey: ['admin-exams'] });
  };

  const saveScoreMutation = useMutation({
    mutationFn: (payload: SaveScorePayload) => {
      if (payload.id) return adminApi.updateScore(payload.id, payload.body);
      return adminApi.createScore(examId, payload.body);
    },
    retry: false,
    onSuccess: () => {
      invalidateScores();
      setScoreDialogOpen(false);
      toast.success('成绩已保存');
    },
    onError: (error: unknown) => {
      setScoreSubmitError(getApiErrorMessage(error, '保存失败，请稍后重试'));
    },
  });

  const deleteScoreMutation = useMutation({
    mutationFn: (id: string) => adminApi.deleteScore(id),
    retry: false,
    onSuccess: () => {
      invalidateScores();
      setDeleteScoreTarget(null);
      toast.success('已删除');
    },
    onError: (error: unknown) => {
      setDeleteScoreTarget(null);
      toast.error(getApiErrorMessage(error, '删除失败，请稍后重试'));
    },
  });

  const previewMutation = useMutation({
    mutationFn: (rows: string[][]) => adminApi.previewImport(rows),
    retry: false,
    onError: (error: unknown) => {
      setParseError(getApiErrorMessage(error, '解析失败，请确认文件内容格式'));
    },
  });

  const resetImportState = () => {
    setImportRows(null);
    setImportFileName('');
    setParseError('');
    previewMutation.reset();
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const commitMutation = useMutation({
    mutationFn: (rows: string[][]) => adminApi.commitImport(examId, rows),
    retry: false,
    onSuccess: (result: ImportCommitResult) => {
      invalidateScores();
      setImportOpen(false);
      resetImportState();
      const skipPart = result.skipped > 0 ? `，跳过 ${result.skipped} 行` : '';
      toast.success(`导入完成：新增 ${result.inserted} 条，更新 ${result.updated} 条${skipPart}`);
    },
    onError: (error: unknown) => {
      toast.error(getApiErrorMessage(error, '导入失败，请稍后重试'));
    },
  });

  useAdminUnauthorized(
    examQuery.error,
    scoresQuery.error,
    saveScoreMutation.error,
    deleteScoreMutation.error,
    previewMutation.error,
    commitMutation.error,
  );

  const exam = examQuery.data?.exam ?? null;
  const scores: ScoreRecord[] = scoresQuery.data?.items ?? [];
  const total = scoresQuery.data?.total ?? 0;
  const preview = previewMutation.data ?? null;

  const previewRows = useMemo<PreviewRow[]>(() => {
    if (!preview) return [];
    return preview.preview
      .slice(0, 10)
      .map((row: ImportRow, index: number) => ({ ...row, key: `preview-${index}` }));
  }, [preview]);

  const openCreateScore = () => {
    setEditingScore(null);
    setForm(EMPTY_FORM);
    setFieldErrors({});
    setScoreSubmitError('');
    setScoreDialogOpen(true);
  };

  const openEditScore = (record: ScoreRecord) => {
    setEditingScore(record);
    setForm({
      studentNo: record.studentNo,
      studentName: record.studentName,
      subject: record.subject,
      score: String(record.score),
      grade: record.grade ?? '',
    });
    setFieldErrors({});
    setScoreSubmitError('');
    setScoreDialogOpen(true);
  };

  const handleScoreDialogOpenChange = (open: boolean) => {
    setScoreDialogOpen(open);
    if (!open) {
      setFieldErrors({});
      setScoreSubmitError('');
    }
  };

  const updateForm = (key: keyof ScoreFormState, value: string) => {
    setForm((prev: ScoreFormState) => ({ ...prev, [key]: value }));
    setFieldErrors({});
  };

  const handleScoreSave = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const nextErrors: ScoreFieldErrors = {};
    if (!form.studentNo.trim()) nextErrors.studentNo = '请输入学号';
    if (!form.studentName.trim()) nextErrors.studentName = '请输入姓名';
    if (!form.subject.trim()) nextErrors.subject = '请输入科目';
    const scoreValue = Number(form.score);
    if (form.score.trim() === '' || Number.isNaN(scoreValue) || scoreValue < 0 || scoreValue > 100) {
      nextErrors.score = '分数需在 0 到 100 之间';
    }
    setFieldErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) return;
    setScoreSubmitError('');
    saveScoreMutation.mutate({
      id: editingScore ? editingScore.id : null,
      body: {
        studentNo: form.studentNo.trim(),
        studentName: form.studentName.trim(),
        subject: form.subject.trim(),
        score: scoreValue,
        grade: form.grade.trim(),
      },
    });
  };

  const handleImportOpenChange = (open: boolean) => {
    setImportOpen(open);
    if (!open) resetImportState();
  };

  const handleFileChange = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    setParseError('');
    previewMutation.reset();
    setImportFileName(file.name);
    try {
      const buffer = await file.arrayBuffer();
      const workbook = XLSX.read(buffer, { type: 'array' });
      const sheetName = workbook.SheetNames[0];
      const sheet = sheetName ? workbook.Sheets[sheetName] : undefined;
      if (!sheet) {
        setImportRows(null);
        setParseError('文件中没有可导入的成绩数据');
        return;
      }
      const raw = XLSX.utils.sheet_to_json<unknown[]>(sheet, { header: 1, defval: '', raw: false });
      const rows: string[][] = raw
        .map((row: unknown) =>
          Array.isArray(row) ? row.map((cell: unknown) => String(cell ?? '').trim()) : [],
        )
        .filter((row: string[], index: number) => index === 0 || row.some((cell: string) => cell !== ''));
      if (rows.length < 2) {
        setImportRows(null);
        setParseError('文件中没有可导入的成绩数据');
        return;
      }
      setImportRows(rows);
      previewMutation.mutate(rows);
    } catch {
      setImportRows(null);
      setParseError('文件读取失败，请确认是 CSV 或 Excel 文件');
    }
  };

  const handleCommitImport = () => {
    if (!importRows || commitMutation.isPending) return;
    commitMutation.mutate(importRows);
  };

  const handleExport = async (format: 'csv' | 'xlsx') => {
    if (!examId || exporting) return;
    setExporting(format);
    try {
      const records: ScoreRecord[] = await adminApi.exportScores(examId);
      const header: string[] = ['学号', '姓名', '科目', '分数', '等级'];
      const rows: (string | number)[][] = records.map((record: ScoreRecord) => [
        record.studentNo,
        record.studentName,
        record.subject,
        record.score,
        record.grade,
      ]);
      const sheet = XLSX.utils.aoa_to_sheet([header, ...rows]);
      const safeName = (exam ? exam.name : '成绩').replace(/[\\/:*?"<>|]/g, '_');
      if (format === 'csv') {
        const csv = `\uFEFF${XLSX.utils.sheet_to_csv(sheet)}`;
        const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.download = `成绩_${safeName}.csv`;
        document.body.appendChild(link);
        link.click();
        link.remove();
        URL.revokeObjectURL(url);
      } else {
        const workbook = XLSX.utils.book_new();
        XLSX.utils.book_append_sheet(workbook, sheet, '成绩');
        XLSX.writeFile(workbook, `成绩_${safeName}.xlsx`);
      }
      toast.success(format === 'csv' ? 'CSV 已导出' : 'Excel 已导出');
    } catch (error: unknown) {
      if (handleAdminUnauthorized(error)) {
        navigate('/admin/login', { replace: true });
        return;
      }
      toast.error(getApiErrorMessage(error, '导出失败，请稍后重试'));
    } finally {
      setExporting(null);
    }
  };

  const scoreColumns: TableColumnsType<ScoreRecord> = [
    { title: '学号', dataIndex: 'studentNo', key: 'studentNo', fixed: 'left', width: 120 },
    { title: '姓名', dataIndex: 'studentName', key: 'studentName', width: 110 },
    { title: '科目', dataIndex: 'subject', key: 'subject', width: 110 },
    {
      title: '分数',
      dataIndex: 'score',
      key: 'score',
      width: 90,
      align: 'right',
      render: (value: number) => <span className="tnum font-semibold">{value}</span>,
    },
    {
      title: '等级',
      dataIndex: 'grade',
      key: 'grade',
      width: 80,
      render: (value: string) => <GradeBadge grade={value} />,
    },
    {
      title: '标记',
      key: 'isDemo',
      width: 90,
      render: (_value: unknown, record: ScoreRecord) =>
        record.isDemo ? <Badge variant="secondary">示例</Badge> : null,
    },
    {
      title: '操作',
      key: 'action',
      fixed: 'right',
      width: 130,
      render: (_value: unknown, record: ScoreRecord) => (
        <div className="flex items-center gap-1">
          <Button
            type="button"
            variant="ghost"
            size="icon"
            aria-label="编辑成绩"
            onClick={() => openEditScore(record)}
          >
            <Pencil />
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            aria-label="删除成绩"
            className="text-destructive hover:text-destructive"
            onClick={() => setDeleteScoreTarget(record)}
          >
            <Trash2 />
          </Button>
        </div>
      ),
    },
  ];

  const emptyText = keyword ? '没有找到匹配的成绩，换个关键词试试' : '还没有成绩，点击右上角导入或新增';

  return (
    <div className="space-y-6">
      <div className="space-y-4">
        <Link
          to="/admin/exams"
          className="inline-flex items-center gap-1 text-sm text-muted-foreground transition-colors hover:text-primary"
        >
          <ArrowLeft className="size-4" />
          成绩管理
        </Link>

        {examQuery.isError ? (
          <ErrorState
            message={getApiErrorMessage(examQuery.error, '考试信息加载失败，请稍后重试')}
            onRetry={() => void examQuery.refetch()}
            retrying={examQuery.isFetching}
          />
        ) : examQuery.isLoading ? (
          <ExamHeaderSkeleton />
        ) : exam ? (
          <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
            <div className="min-w-0 space-y-1.5">
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="font-display text-2xl font-bold break-words">{exam.name}</h1>
                {exam.isDemo ? <Badge variant="secondary">示例</Badge> : null}
              </div>
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-muted-foreground">
                {exam.examDate ? (
                  <span className="inline-flex items-center gap-1.5">
                    <CalendarDays className="size-4 shrink-0" />
                    {dayjs(exam.examDate).format('YYYY年M月D日')}
                  </span>
                ) : null}
                <span className="tnum">
                  {exam.studentCount} 名学生 · {exam.scoreCount} 条成绩
                </span>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <Button type="button" className="shrink-0" onClick={() => setImportOpen(true)}>
                <Upload />
                导入成绩
              </Button>
              <Button type="button" variant="outline" className="shrink-0" onClick={openCreateScore}>
                <Plus />
                新增成绩
              </Button>

              <div className="hidden items-center gap-2 sm:flex">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => void handleExport('csv')}
                  disabled={exporting !== null}
                >
                  {exporting === 'csv' ? <Loader2 className="animate-spin" /> : <Download />}
                  导出 CSV
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => void handleExport('xlsx')}
                  disabled={exporting !== null}
                >
                  {exporting === 'xlsx' ? <Loader2 className="animate-spin" /> : <Download />}
                  导出 Excel
                </Button>
              </div>

              <div className="sm:hidden">
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button
                      type="button"
                      variant="outline"
                      size="icon"
                      aria-label="导出成绩"
                      disabled={exporting !== null}
                    >
                      {exporting !== null ? <Loader2 className="animate-spin" /> : <Download />}
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end">
                    <DropdownMenuItem onSelect={() => void handleExport('csv')}>导出 CSV</DropdownMenuItem>
                    <DropdownMenuItem onSelect={() => void handleExport('xlsx')}>导出 Excel</DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
              </div>
            </div>
          </div>
        ) : null}
      </div>

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative w-full sm:max-w-xs">
          <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={keywordInput}
            onChange={(event: ChangeEvent<HTMLInputElement>) => setKeywordInput(event.target.value)}
            placeholder="搜索学号、姓名或科目"
            aria-label="搜索成绩"
            className="h-10 pl-9"
          />
        </div>
        <p className="tnum text-sm text-muted-foreground">共 {total} 条成绩</p>
      </div>

      {scoresQuery.isError ? (
        <ErrorState
          message={getApiErrorMessage(scoresQuery.error, '成绩加载失败，请稍后重试')}
          onRetry={() => void scoresQuery.refetch()}
          retrying={scoresQuery.isFetching}
        />
      ) : (
        <div className="overflow-hidden rounded-xl border border-card-border bg-card shadow-sm">
          <Table<ScoreRecord>
            columns={scoreColumns}
            dataSource={scores}
            rowKey="id"
            loading={scoresQuery.isLoading}
            scroll={{ x: 760, y: 500 }}
            locale={{
              emptyText: <div className="py-8 text-sm text-muted-foreground">{emptyText}</div>,
            }}
            pagination={{
              current: page,
              pageSize: PAGE_SIZE,
              total,
              onChange: (nextPage: number) => setPage(nextPage),
              showSizeChanger: false,
              showTotal: (count: number) => `共 ${count} 条`,
            }}
          />
        </div>
      )}

      <Dialog open={scoreDialogOpen} onOpenChange={handleScoreDialogOpenChange}>
        <DialogContent className="max-h-[90vh] w-[calc(100vw-2rem)] max-w-lg overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{editingScore ? '编辑成绩' : '新增成绩'}</DialogTitle>
            <DialogDescription>填写学生的学号、姓名、科目与分数</DialogDescription>
          </DialogHeader>
          <form onSubmit={handleScoreSave} className="space-y-4">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="score-student-no">学号</Label>
                <Input
                  id="score-student-no"
                  value={form.studentNo}
                  onChange={(event: ChangeEvent<HTMLInputElement>) =>
                    updateForm('studentNo', event.target.value)
                  }
                  placeholder="例如：20240101"
                  className="h-11"
                  aria-invalid={Boolean(fieldErrors.studentNo)}
                />
                {fieldErrors.studentNo ? (
                  <p className="text-xs text-destructive">{fieldErrors.studentNo}</p>
                ) : null}
              </div>

              <div className="space-y-2">
                <Label htmlFor="score-student-name">姓名</Label>
                <Input
                  id="score-student-name"
                  value={form.studentName}
                  onChange={(event: ChangeEvent<HTMLInputElement>) =>
                    updateForm('studentName', event.target.value)
                  }
                  placeholder="例如：张三"
                  className="h-11"
                  aria-invalid={Boolean(fieldErrors.studentName)}
                />
                {fieldErrors.studentName ? (
                  <p className="text-xs text-destructive">{fieldErrors.studentName}</p>
                ) : null}
              </div>

              <div className="space-y-2">
                <Label htmlFor="score-subject">科目</Label>
                <Input
                  id="score-subject"
                  value={form.subject}
                  onChange={(event: ChangeEvent<HTMLInputElement>) =>
                    updateForm('subject', event.target.value)
                  }
                  placeholder="例如：语文"
                  className="h-11"
                  aria-invalid={Boolean(fieldErrors.subject)}
                />
                {fieldErrors.subject ? (
                  <p className="text-xs text-destructive">{fieldErrors.subject}</p>
                ) : null}
              </div>

              <div className="space-y-2">
                <Label htmlFor="score-value">分数</Label>
                <Input
                  id="score-value"
                  type="number"
                  inputMode="decimal"
                  min={0}
                  max={100}
                  step="0.5"
                  value={form.score}
                  onChange={(event: ChangeEvent<HTMLInputElement>) =>
                    updateForm('score', event.target.value)
                  }
                  placeholder="0 - 100"
                  className="tnum h-11"
                  aria-invalid={Boolean(fieldErrors.score)}
                />
                {fieldErrors.score ? (
                  <p className="text-xs text-destructive">{fieldErrors.score}</p>
                ) : null}
              </div>

              <div className="space-y-2 sm:col-span-2">
                <Label htmlFor="score-grade">等级（可选）</Label>
                <Input
                  id="score-grade"
                  value={form.grade}
                  onChange={(event: ChangeEvent<HTMLInputElement>) =>
                    updateForm('grade', event.target.value)
                  }
                  placeholder="留空将按分数自动评定"
                  className="h-11"
                  maxLength={4}
                />
              </div>
            </div>

            {scoreSubmitError ? (
              <Alert variant="destructive">
                <AlertDescription>{scoreSubmitError}</AlertDescription>
              </Alert>
            ) : null}

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => handleScoreDialogOpenChange(false)}
                disabled={saveScoreMutation.isPending}
              >
                取消
              </Button>
              <Button type="submit" disabled={saveScoreMutation.isPending}>
                {saveScoreMutation.isPending ? <Loader2 className="animate-spin" /> : null}
                保存
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={deleteScoreTarget !== null}
        onOpenChange={(open: boolean) => {
          if (!open) setDeleteScoreTarget(null);
        }}
        title="删除这条成绩"
        description={
          deleteScoreTarget
            ? `将删除 ${deleteScoreTarget.studentName} 的${deleteScoreTarget.subject}成绩（${deleteScoreTarget.score} 分），删除后无法恢复。`
            : ''
        }
        confirmLabel="删除"
        loading={deleteScoreMutation.isPending}
        onConfirm={() => {
          if (deleteScoreTarget) deleteScoreMutation.mutate(deleteScoreTarget.id);
        }}
      />

      <Dialog open={importOpen} onOpenChange={handleImportOpenChange}>
        <DialogContent className="max-h-[90vh] w-[calc(100vw-2rem)] max-w-2xl overflow-y-auto">
          <DialogHeader>
            <DialogTitle>导入成绩</DialogTitle>
            <DialogDescription>上传 CSV 或 Excel 文件，确认预览后即可导入本批次</DialogDescription>
          </DialogHeader>

          <input
            ref={fileInputRef}
            type="file"
            accept=".csv,.xlsx,.xls"
            className="hidden"
            onChange={(event: ChangeEvent<HTMLInputElement>) => {
              void handleFileChange(event);
            }}
          />

          {previewMutation.isPending ? (
            <div className="space-y-3">
              <Skeleton className="h-6 w-48" />
              <div className="grid grid-cols-3 gap-3">
                <Skeleton className="h-16 rounded-lg" />
                <Skeleton className="h-16 rounded-lg" />
                <Skeleton className="h-16 rounded-lg" />
              </div>
              <Skeleton className="h-44 w-full rounded-lg" />
            </div>
          ) : preview ? (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center gap-2">
                <Badge variant="secondary">
                  {preview.format === 'wide' ? '宽表格式' : '长表格式'}
                </Badge>
                <Badge variant="secondary">有效记录 {preview.validCount} 条</Badge>
                {preview.invalidCount > 0 ? (
                  <Badge variant="destructive">问题行 {preview.invalidCount} 行</Badge>
                ) : null}
                {importFileName ? (
                  <span className="max-w-full truncate text-xs text-muted-foreground">
                    已选择：{importFileName}
                  </span>
                ) : null}
              </div>

              {preview.errors.length > 0 ? (
                <Alert variant="destructive">
                  <AlertTriangle />
                  <AlertTitle>有 {preview.invalidCount} 行无法识别</AlertTitle>
                  <AlertDescription>
                    <div className="max-h-40 w-full space-y-1 overflow-y-auto">
                      {preview.errors.map((item: ImportRowError, index: number) => (
                        <p key={`${item.row}-${index}`} className="text-xs break-words">
                          第 {item.row} 行：{item.message}
                        </p>
                      ))}
                    </div>
                  </AlertDescription>
                </Alert>
              ) : null}

              {preview.validCount === 0 ? (
                <Alert variant="warning">
                  <AlertTriangle />
                  <AlertDescription>没有可导入的有效记录，请修改文件后重新选择。</AlertDescription>
                </Alert>
              ) : null}

              {previewRows.length > 0 ? (
                <div className="space-y-2">
                  <div className="overflow-hidden rounded-lg border border-border">
                    <Table<PreviewRow>
                      columns={IMPORT_PREVIEW_COLUMNS}
                      dataSource={previewRows}
                      pagination={false}
                      size="small"
                      scroll={{ x: 420 }}
                    />
                  </div>
                  <p className="tnum text-xs text-muted-foreground">
                    以上为前 {previewRows.length} 条有效记录预览
                    {preview.validCount > previewRows.length
                      ? `，共 ${preview.validCount} 条待导入`
                      : ''}
                  </p>
                </div>
              ) : null}

              <DialogFooter>
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => fileInputRef.current?.click()}
                  disabled={commitMutation.isPending}
                >
                  <FileSpreadsheet />
                  重新选择文件
                </Button>
                <Button
                  type="button"
                  onClick={handleCommitImport}
                  disabled={preview.validCount === 0 || commitMutation.isPending}
                >
                  {commitMutation.isPending ? <Loader2 className="animate-spin" /> : null}
                  确认导入 {preview.validCount} 条
                </Button>
              </DialogFooter>
            </div>
          ) : (
            <div className="space-y-4">
              <div className="rounded-lg border border-dashed border-border bg-muted/40 p-5 text-center">
                <Upload className="mx-auto size-6 text-primary" />
                <p className="mt-2 text-sm font-medium">选择要导入的成绩文件</p>
                <p className="mt-1 text-xs text-muted-foreground">支持 CSV、Excel（.xlsx / .xls）</p>
                <Button
                  type="button"
                  variant="outline"
                  className="mt-4"
                  onClick={() => fileInputRef.current?.click()}
                >
                  <FileSpreadsheet />
                  选择文件
                </Button>
              </div>

              <div className="space-y-1.5 rounded-lg border border-border bg-card p-4 text-sm text-muted-foreground">
                <p className="font-medium text-foreground">支持两种表格格式</p>
                <p>· 长表：学号、姓名、科目、分数、等级（可选）</p>
                <p>· 宽表：学号、姓名 + 每个科目一列</p>
              </div>

              {parseError ? (
                <Alert variant="destructive">
                  <AlertDescription>{parseError}</AlertDescription>
                </Alert>
              ) : null}
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default AdminExamDetailPage;
