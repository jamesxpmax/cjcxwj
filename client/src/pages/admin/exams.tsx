import { useState, type ChangeEvent, type FC, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { CalendarDays, Loader2, Pencil, Plus, Trash2 } from 'lucide-react';
import dayjs from 'dayjs';
import { toast } from 'sonner';
import { Alert, AlertDescription } from '@client/src/components/ui/alert';
import { Badge } from '@client/src/components/ui/badge';
import { Button } from '@client/src/components/ui/button';
import { Card } from '@client/src/components/ui/card';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@client/src/components/ui/dialog';
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from '@client/src/components/ui/empty';
import { Input } from '@client/src/components/ui/input';
import { Label } from '@client/src/components/ui/label';
import { Skeleton } from '@client/src/components/ui/skeleton';
import { adminApi } from '@client/src/api/classroom';
import { getApiErrorMessage } from '@client/src/lib/api-error';
import type { ExamBatch, ExamInput } from '@shared/api.interface';
import { ConfirmDialog } from '@client/src/pages/admin/components/confirm-dialog';
import { ErrorState } from '@client/src/pages/admin/components/error-state';
import { ExamDateField } from '@client/src/pages/admin/components/exam-date-field';
import { useAdminUnauthorized } from '@client/src/pages/admin/components/use-admin-unauthorized';

interface SaveExamPayload {
  id: string | null;
  body: ExamInput;
}

const ExamsSkeleton: FC = () => (
  <div className="grid gap-4 md:grid-cols-2">
    {[0, 1, 2, 3].map((item: number) => (
      <Skeleton key={item} className="h-40 w-full rounded-xl" />
    ))}
  </div>
);

const AdminExamsPage: FC = () => {
  const queryClient = useQueryClient();
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingExam, setEditingExam] = useState<ExamBatch | null>(null);
  const [name, setName] = useState('');
  const [examDate, setExamDate] = useState<string | null>(null);
  const [nameError, setNameError] = useState('');
  const [submitError, setSubmitError] = useState('');
  const [deleteTarget, setDeleteTarget] = useState<ExamBatch | null>(null);

  const examsQuery = useQuery({
    queryKey: ['admin-exams'],
    queryFn: adminApi.listExams,
    retry: false,
  });

  const invalidateExams = () => {
    void queryClient.invalidateQueries({ queryKey: ['admin-exams'] });
    void queryClient.invalidateQueries({ queryKey: ['admin-overview'] });
  };

  const saveMutation = useMutation({
    mutationFn: (payload: SaveExamPayload) => {
      if (payload.id) return adminApi.updateExam(payload.id, payload.body);
      return adminApi.createExam(payload.body);
    },
    retry: false,
    onSuccess: () => {
      invalidateExams();
      setDialogOpen(false);
      toast.success('已保存');
    },
    onError: (error: unknown) => {
      setSubmitError(getApiErrorMessage(error, '保存失败，请稍后重试'));
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => adminApi.deleteExam(id),
    retry: false,
    onSuccess: () => {
      invalidateExams();
      setDeleteTarget(null);
      toast.success('已删除');
    },
    onError: (error: unknown) => {
      setDeleteTarget(null);
      toast.error(getApiErrorMessage(error, '删除失败，请稍后重试'));
    },
  });

  useAdminUnauthorized(examsQuery.error, saveMutation.error, deleteMutation.error);

  const openCreateDialog = () => {
    setEditingExam(null);
    setName('');
    setExamDate(null);
    setNameError('');
    setSubmitError('');
    setDialogOpen(true);
  };

  const openEditDialog = (exam: ExamBatch) => {
    setEditingExam(exam);
    setName(exam.name);
    setExamDate(exam.examDate ? dayjs(exam.examDate).format('YYYY-MM-DD') : null);
    setNameError('');
    setSubmitError('');
    setDialogOpen(true);
  };

  const handleDialogOpenChange = (open: boolean) => {
    setDialogOpen(open);
    if (!open) {
      setNameError('');
      setSubmitError('');
    }
  };

  const handleSave = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const trimmedName = name.trim();
    if (!trimmedName) {
      setNameError('请输入考试名称');
      return;
    }
    setNameError('');
    setSubmitError('');
    saveMutation.mutate({
      id: editingExam ? editingExam.id : null,
      body: { name: trimmedName, examDate: examDate ?? null },
    });
  };

  const handleNameChange = (event: ChangeEvent<HTMLInputElement>) => {
    setName(event.target.value);
    if (nameError) setNameError('');
  };

  const exams: ExamBatch[] = examsQuery.data ?? [];

  return (
    <div className="space-y-6">
      <header className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="space-y-1">
          <h1 className="font-display text-2xl font-bold">成绩管理</h1>
          <p className="text-sm text-muted-foreground">按考试批次管理学生成绩，可批量导入或导出</p>
        </div>
        <Button type="button" className="shrink-0" onClick={openCreateDialog}>
          <Plus />
          新建考试批次
        </Button>
      </header>

      {examsQuery.isError ? (
        <ErrorState
          message={getApiErrorMessage(examsQuery.error, '考试批次加载失败，请稍后重试')}
          onRetry={() => void examsQuery.refetch()}
          retrying={examsQuery.isFetching}
        />
      ) : examsQuery.isLoading ? (
        <ExamsSkeleton />
      ) : exams.length === 0 ? (
        <Card className="p-5 sm:p-6">
          <Empty className="p-6 md:p-8">
            <EmptyHeader>
              <EmptyMedia variant="icon">
                <CalendarDays className="size-6" />
              </EmptyMedia>
              <EmptyTitle>还没有考试批次</EmptyTitle>
              <EmptyDescription>新建一个考试批次后，就可以导入或录入学生成绩</EmptyDescription>
            </EmptyHeader>
            <EmptyContent>
              <Button type="button" onClick={openCreateDialog}>
                <Plus />
                新建考试批次
              </Button>
            </EmptyContent>
          </Empty>
        </Card>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {exams.map((exam: ExamBatch) => (
            <Card
              key={exam.id}
              className="flex flex-col gap-4 p-5 transition-all hover:-translate-y-0.5 hover:border-primary hover:shadow-md sm:p-6"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0 space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="font-display text-lg font-semibold break-words">{exam.name}</h2>
                    {exam.isDemo ? <Badge variant="secondary">示例</Badge> : null}
                  </div>
                  {exam.examDate ? (
                    <p className="flex items-center gap-1.5 text-sm text-muted-foreground">
                      <CalendarDays className="size-4 shrink-0" />
                      {dayjs(exam.examDate).format('YYYY年M月D日')}
                    </p>
                  ) : null}
                </div>
                <div className="flex shrink-0 items-center gap-1">
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    aria-label="编辑考试"
                    onClick={() => openEditDialog(exam)}
                  >
                    <Pencil />
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    aria-label="删除考试"
                    className="text-destructive hover:text-destructive"
                    onClick={() => setDeleteTarget(exam)}
                  >
                    <Trash2 />
                  </Button>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3">
                <p className="tnum text-sm text-muted-foreground">
                  {exam.studentCount} 名学生 · {exam.scoreCount} 条成绩
                </p>
                <Button asChild size="sm">
                  <Link to={`/admin/exams/${exam.id}`}>管理成绩</Link>
                </Button>
              </div>
            </Card>
          ))}
        </div>
      )}

      <Dialog open={dialogOpen} onOpenChange={handleDialogOpenChange}>
        <DialogContent className="max-h-[90vh] w-[calc(100vw-2rem)] max-w-lg overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{editingExam ? '编辑考试批次' : '新建考试批次'}</DialogTitle>
            <DialogDescription>填写考试名称，考试日期可以选择填写</DialogDescription>
          </DialogHeader>
          <form onSubmit={handleSave} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="exam-name">考试名称</Label>
              <Input
                id="exam-name"
                value={name}
                onChange={handleNameChange}
                placeholder="例如：期中考试"
                className="h-11"
                maxLength={60}
                aria-invalid={Boolean(nameError)}
              />
              {nameError ? <p className="text-xs text-destructive">{nameError}</p> : null}
            </div>

            <div className="space-y-2">
              <Label>考试日期（可选）</Label>
              <ExamDateField value={examDate} onChange={setExamDate} disabled={saveMutation.isPending} />
            </div>

            {submitError ? (
              <Alert variant="destructive">
                <AlertDescription>{submitError}</AlertDescription>
              </Alert>
            ) : null}

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => handleDialogOpenChange(false)}
                disabled={saveMutation.isPending}
              >
                取消
              </Button>
              <Button type="submit" disabled={saveMutation.isPending}>
                {saveMutation.isPending ? <Loader2 className="animate-spin" /> : null}
                保存
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={deleteTarget !== null}
        onOpenChange={(open: boolean) => {
          if (!open) setDeleteTarget(null);
        }}
        title="删除考试批次"
        description={
          deleteTarget
            ? `删除「${deleteTarget.name}」将同时删除该批次的全部成绩，删除后无法恢复。`
            : ''
        }
        confirmLabel="删除"
        loading={deleteMutation.isPending}
        onConfirm={() => {
          if (deleteTarget) deleteMutation.mutate(deleteTarget.id);
        }}
      />
    </div>
  );
};

export default AdminExamsPage;
