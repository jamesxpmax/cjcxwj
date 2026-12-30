import { Badge } from '@client/src/components/ui/badge';
import { cn } from '@client/src/lib/utils';
import type { SurveySummary } from '@shared/api.interface';
import {
  getSurveyStatus,
  SURVEY_STATUS_LABELS,
  type SurveyStatusKey,
} from './share';

const STATUS_CLASS_NAMES: Record<SurveyStatusKey, string> = {
  collecting: 'bg-success text-success-foreground',
  expired: 'bg-warning text-warning-foreground',
  closed: 'bg-muted text-muted-foreground',
};

interface SurveyStatusBadgeProps {
  survey: Pick<SurveySummary, 'isOpen' | 'deadline'>;
  className?: string;
}

const SurveyStatusBadge = ({ survey, className }: SurveyStatusBadgeProps) => {
  const status = getSurveyStatus(survey);
  return (
    <Badge className={cn(STATUS_CLASS_NAMES[status], className)}>
      {SURVEY_STATUS_LABELS[status]}
    </Badge>
  );
};

export default SurveyStatusBadge;
