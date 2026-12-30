import type { FC } from 'react';
import { Badge } from '@client/src/components/ui/badge';
import { cn } from '@/lib/utils';

const GRADE_CLASSES: Record<string, string> = {
  A: 'border-success/30 bg-success/10 text-success',
  B: 'border-primary/30 bg-primary/10 text-primary',
  C: 'border-warning/30 bg-warning/10 text-warning',
  D: 'border-destructive/30 bg-destructive/10 text-destructive',
  E: 'border-destructive/40 bg-destructive/15 text-destructive',
};

export interface GradeBadgeProps {
  grade: string;
}

export const GradeBadge: FC<GradeBadgeProps> = ({ grade }) => {
  const normalized = grade.trim();
  const gradeClass = GRADE_CLASSES[normalized.toUpperCase()] ?? '';
  return (
    <Badge variant="secondary" className={cn('min-w-8 justify-center px-2', gradeClass)}>
      {normalized || '—'}
    </Badge>
  );
};
