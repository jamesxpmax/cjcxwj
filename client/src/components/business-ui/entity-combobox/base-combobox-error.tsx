'use client';

import { t } from '@/locales';

import { cn } from '@/lib/utils';
import { Button } from '@client/src/components/ui/button';

export type BaseComboboxErrorProps = {
  onRetry?: () => void;
  className?: string;
};

export const BaseComboboxError = ({
  onRetry,
  className,
}: BaseComboboxErrorProps) => {
  return (
    <div
      className={cn(
        'flex gap-2 px-2 pt-4 text-sm leading-normal text-muted-foreground',
        className,
      )}
    >
      <div className="max-w-full truncate text-muted-foreground">
        {t('loadFailed')}
      </div>
      <Button
        variant="ghost"
        size="sm"
        onClick={onRetry}
        className="h-auto px-0 text-primary"
      >
        {t('refresh')}
      </Button>
    </div>
  );
};
