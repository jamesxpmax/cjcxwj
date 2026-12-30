import type { FC } from 'react';
import { AlertTriangle, RefreshCw } from 'lucide-react';
import { Alert, AlertDescription, AlertTitle } from '@client/src/components/ui/alert';
import { Button } from '@client/src/components/ui/button';

export interface ErrorStateProps {
  message: string;
  onRetry?: () => void;
  retrying?: boolean;
}

export const ErrorState: FC<ErrorStateProps> = ({ message, onRetry, retrying = false }) => {
  return (
    <Alert variant="destructive">
      <AlertTriangle />
      <AlertTitle>加载失败</AlertTitle>
      <AlertDescription className="flex flex-col items-start gap-2">
        <span className="break-words">{message}</span>
        {onRetry ? (
          <Button type="button" variant="outline" size="sm" onClick={onRetry} disabled={retrying}>
            <RefreshCw className={retrying ? 'animate-spin' : undefined} />
            重试
          </Button>
        ) : null}
      </AlertDescription>
    </Alert>
  );
};
