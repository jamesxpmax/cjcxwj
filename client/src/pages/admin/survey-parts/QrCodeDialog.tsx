import { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import { AlertCircle } from 'lucide-react';
import { Alert, AlertDescription } from '@client/src/components/ui/alert';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@client/src/components/ui/dialog';
import { Image } from '@client/src/components/ui/image';
import { Skeleton } from '@client/src/components/ui/skeleton';
import CopyLinkButton from './CopyLinkButton';
import { buildSurveyLink } from './share';

interface QrCodeDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  code: string;
}

const QrCodeDialog = ({ open, onOpenChange, title, code }: QrCodeDialogProps) => {
  const [dataUrl, setDataUrl] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);
  const link = buildSurveyLink(code);

  useEffect(() => {
    if (!open || !code) return;
    let cancelled = false;
    setDataUrl(null);
    setFailed(false);
    QRCode.toDataURL(link, {
      width: 360,
      margin: 1,
      color: { dark: '#1e3a8a', light: '#ffffff' },
    })
      .then((url: string) => {
        if (!cancelled) setDataUrl(url);
      })
      .catch(() => {
        if (!cancelled) setFailed(true);
      });
    return () => {
      cancelled = true;
    };
  }, [open, code, link]);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] w-[calc(100vw-2rem)] max-w-lg overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="font-display">问卷二维码</DialogTitle>
          <DialogDescription>同学用手机扫码即可打开问卷填写</DialogDescription>
        </DialogHeader>
        <div className="space-y-4">
          <div className="space-y-1 text-center">
            <p className="font-display text-base font-semibold break-words">{title}</p>
            <p className="text-xs text-muted-foreground">
              问卷码{' '}
              <span className="font-mono text-sm font-bold tracking-wider text-primary">{code}</span>
            </p>
          </div>
          <div className="flex justify-center">
            {failed ? (
              <Alert variant="destructive" className="w-full">
                <AlertCircle className="h-4 w-4" />
                <AlertDescription>二维码生成失败，可以复制下方链接发给同学</AlertDescription>
              </Alert>
            ) : dataUrl ? (
              <Image
                src={dataUrl}
                alt={`${title} 的问卷二维码`}
                width={240}
                height={240}
                loading="eager"
                className="h-60 w-60 rounded-lg border border-border"
              />
            ) : (
              <Skeleton className="h-60 w-60 rounded-lg" />
            )}
          </div>
          <div className="rounded-lg border border-border bg-secondary/50 p-3">
            <p className="break-all text-xs leading-relaxed text-muted-foreground">{link}</p>
          </div>
          <CopyLinkButton url={link} className="w-full" />
        </div>
      </DialogContent>
    </Dialog>
  );
};

export default QrCodeDialog;
