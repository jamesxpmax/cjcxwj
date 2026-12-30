import { useState } from 'react';
import { Award, CalendarDays, GraduationCap } from 'lucide-react';
import { Card } from '@client/src/components/ui/card';
import { Skeleton } from '@client/src/components/ui/skeleton';
import { cn } from '@client/src/lib/utils';
import type {
  StudentExamResult,
  StudentQueryResult,
  SubjectScore,
} from '@shared/api.interface';

interface ScoreResultProps {
  result: StudentQueryResult;
}

const GRADE_STYLES: Record<string, string> = {
  A: 'border-success/20 bg-success/10 text-success',
  B: 'border-info/20 bg-info/10 text-info',
  C: 'border-warning/20 bg-warning/10 text-warning',
  D: 'border-orange-500/20 bg-orange-500/10 text-orange-600',
  E: 'border-destructive/20 bg-destructive/10 text-destructive',
};

function gradeStyle(grade: string): string {
  const key = grade.trim().charAt(0).toUpperCase();
  return GRADE_STYLES[key] ?? 'border-border bg-muted text-muted-foreground';
}

function formatExamDate(value: string | null): string {
  if (!value) return '';
  const matched = /^(\d{4})-(\d{1,2})-(\d{1,2})/.exec(value);
  if (matched) {
    return `${matched[1]}年${Number(matched[2])}月${Number(matched[3])}日`;
  }
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  return `${date.getFullYear()}年${date.getMonth() + 1}月${date.getDate()}日`;
}

function formatScore(value: number): string {
  return Number.isInteger(value) ? String(value) : value.toFixed(1);
}

interface SubjectScoreCardProps {
  item: SubjectScore;
}

const SubjectScoreCard = ({ item }: SubjectScoreCardProps) => {
  const grade = (item.grade ?? '').trim();
  return (
    <Card className="flex items-center justify-between gap-3 p-4 transition-colors hover:border-primary/40 hover:bg-accent/40">
      <span className="min-w-0 flex-1 truncate text-base font-medium" title={item.subject}>
        {item.subject}
      </span>
      <span className="tnum w-16 shrink-0 text-right text-2xl font-bold">
        {formatScore(item.score)}
      </span>
      {grade ? (
        <span
          className={cn(
            'inline-flex w-10 shrink-0 items-center justify-center rounded-md border px-1.5 py-1 text-sm font-bold',
            gradeStyle(grade),
          )}
        >
          {grade}
        </span>
      ) : (
        <span className="inline-flex w-10 shrink-0 items-center justify-center text-base text-muted-foreground">
          —
        </span>
      )}
    </Card>
  );
};

interface ExamSwitcherProps {
  exams: StudentExamResult[];
  selectedExamId: string;
  onSelect: (examId: string) => void;
}

const ExamSwitcher = ({ exams, selectedExamId, onSelect }: ExamSwitcherProps) => {
  if (exams.length <= 1) return null;
  return (
    <div className="space-y-2">
      <p className="text-sm text-muted-foreground sm:text-base">
        共有 {exams.length} 场考试，点击切换查看各场成绩：
      </p>
      <div className="flex gap-2 overflow-x-auto pb-1">
        {exams.map((exam: StudentExamResult) => {
          const active = exam.examId === selectedExamId;
          const dateText = formatExamDate(exam.examDate);
          return (
            <button
              key={exam.examId}
              type="button"
              aria-pressed={active}
              onClick={() => onSelect(exam.examId)}
              className={cn(
                'flex min-h-12 shrink-0 flex-col items-start justify-center rounded-xl border px-4 py-2 text-left transition-colors',
                active
                  ? 'border-primary bg-primary text-primary-foreground shadow-sm'
                  : 'border-border bg-card text-foreground hover:border-primary/50 hover:bg-accent',
              )}
            >
              <span className="text-base font-semibold">{exam.examName}</span>
              {dateText ? (
                <span
                  className={cn(
                    'text-xs',
                    active ? 'text-primary-foreground/80' : 'text-muted-foreground',
                  )}
                >
                  {dateText}
                </span>
              ) : null}
            </button>
          );
        })}
      </div>
    </div>
  );
};

const ScoreResult = ({ result }: ScoreResultProps) => {
  const [selectedExamId, setSelectedExamId] = useState<string | null>(null);
  const exams = result.exams;
  const selectedExam =
    exams.find((exam: StudentExamResult) => exam.examId === selectedExamId) ?? exams[0];

  if (!selectedExam) return null;

  const examDateText = formatExamDate(selectedExam.examDate);

  return (
    <section className="space-y-4 sm:space-y-5">
      <div>
        <h2 className="font-display text-xl font-bold sm:text-2xl">
          {result.studentName} 同学的成绩
        </h2>
        <p className="tnum mt-1 text-sm text-muted-foreground">学号 {result.studentNo}</p>
      </div>

      <ExamSwitcher
        exams={exams}
        selectedExamId={selectedExam.examId}
        onSelect={(examId: string) => setSelectedExamId(examId)}
      />

      <div className="score-slip rise rounded-xl p-5 pl-9 sm:p-7 sm:pl-12">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
          <span className="flex items-center gap-1.5 text-base font-semibold sm:text-lg">
            <GraduationCap className="size-5" />
            {selectedExam.examName}
          </span>
          {examDateText ? (
            <span className="flex items-center gap-1 text-sm text-white/75">
              <CalendarDays className="size-4" />
              {examDateText}
            </span>
          ) : null}
        </div>

        <div className="mt-5 flex flex-col gap-5 sm:mt-6 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="tnum text-5xl font-extrabold leading-none sm:text-6xl">
              {formatScore(selectedExam.total)}
            </p>
            <p className="mt-2 text-sm text-white/75">总分</p>
          </div>
          <div className="grid grid-cols-2 gap-4 sm:gap-8">
            <div>
              <p className="text-sm text-white/75">平均分</p>
              <p className="tnum mt-1 text-xl font-bold sm:text-2xl">
                {selectedExam.average.toFixed(1)}
              </p>
            </div>
            <div>
              <p className="text-sm text-white/75">班级排名</p>
              <p className="mt-1 inline-flex items-center gap-1.5 rounded-lg bg-white/10 px-2.5 py-1">
                <Award className="size-4 text-score-gold" />
                <span className="tnum text-xl font-bold text-score-gold sm:text-2xl">
                  第 {selectedExam.rank} 名
                </span>
              </p>
              <p className="mt-1 text-xs text-white/70">共 {selectedExam.totalStudents} 人</p>
            </div>
          </div>
        </div>

        <div className="mt-5 flex items-center gap-2 border-t border-white/15 pt-3 text-sm text-white/80 sm:mt-6">
          <span>{result.studentName}</span>
          <span>·</span>
          <span className="tnum">{result.studentNo}</span>
        </div>
      </div>

      <div className="space-y-3">
        <h3 className="font-display text-lg font-bold">各科成绩</h3>
        <div className="grid gap-3 sm:grid-cols-2">
          {selectedExam.subjects.map((item: SubjectScore) => (
            <SubjectScoreCard key={item.subject} item={item} />
          ))}
        </div>
      </div>
    </section>
  );
};

export const ScoreResultSkeleton = () => (
  <section className="space-y-4 sm:space-y-5" aria-hidden="true">
    <div className="space-y-2">
      <Skeleton className="h-7 w-48" />
      <Skeleton className="h-4 w-28" />
    </div>
    <Skeleton className="h-64 w-full rounded-xl" />
    <div className="space-y-3">
      <Skeleton className="h-6 w-24" />
      <div className="grid gap-3 sm:grid-cols-2">
        {[0, 1, 2, 3].map((item: number) => (
          <Skeleton key={item} className="h-20 w-full rounded-xl" />
        ))}
      </div>
    </div>
  </section>
);

export default ScoreResult;
