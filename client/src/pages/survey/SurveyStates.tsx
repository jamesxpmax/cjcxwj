import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { Button } from '@client/src/components/ui/button';
import { Card } from '@client/src/components/ui/card';
import { Skeleton } from '@client/src/components/ui/skeleton';
import { cn } from '@client/src/lib/utils';

type SurveyStateTone = 'success' | 'muted' | 'danger';

const TONE_STYLES: Record<SurveyStateTone, string> = {
  success: 'bg-success/10 text-success',
  muted: 'bg-muted text-muted-foreground',
  danger: 'bg-destructive/10 text-destructive',
};

interface SurveyStateCardProps {
  icon: ReactNode;
  tone?: SurveyStateTone;
  title: string;
  description: string;
  note?: string;
  rise?: boolean;
  children?: ReactNode;
}

export const SurveyStateCard = ({
  icon,
  tone = 'muted',
  title,
  description,
  note,
  rise = false,
  children,
}: SurveyStateCardProps) => (
  <Card className={cn('mx-auto w-full max-w-lg p-6 text-center sm:p-8', rise && 'rise')}>
    <span
      className={cn(
        'mx-auto flex size-20 items-center justify-center rounded-full',
        TONE_STYLES[tone],
      )}
    >
      {icon}
    </span>
    <h1 className="font-display mt-4 text-3xl font-bold">{title}</h1>
    <p className="mt-2 text-base text-muted-foreground">{description}</p>
    {note ? <p className="mt-2 text-sm text-muted-foreground">{note}</p> : null}
    {children ? (
      <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:justify-center">{children}</div>
    ) : null}
  </Card>
);

export const ReturnHomeButton = () => (
  <Button asChild className="h-12 w-full px-8 text-base font-semibold sm:w-auto">
    <Link to="/">返回首页</Link>
  </Button>
);

export const SurveyPageSkeleton = () => (
  <div className="mx-auto w-full max-w-2xl space-y-5" aria-hidden="true">
    <Card className="space-y-3 p-5 sm:p-6">
      <Skeleton className="h-8 w-2/3" />
      <Skeleton className="h-4 w-full" />
      <Skeleton className="h-4 w-1/2" />
      <div className="flex gap-2 pt-1">
        <Skeleton className="h-6 w-20 rounded-full" />
        <Skeleton className="h-6 w-32 rounded-full" />
      </div>
    </Card>
    {[0, 1, 2].map((item: number) => (
      <Card key={item} className="space-y-3 p-5 sm:p-6">
        <div className="flex items-start gap-3">
          <Skeleton className="size-7 shrink-0 rounded-full" />
          <div className="flex-1 space-y-2">
            <Skeleton className="h-5 w-3/4" />
            <Skeleton className="h-3 w-16" />
          </div>
        </div>
        <Skeleton className="h-12 w-full rounded-lg" />
        <Skeleton className="h-12 w-full rounded-lg" />
      </Card>
    ))}
  </div>
);
