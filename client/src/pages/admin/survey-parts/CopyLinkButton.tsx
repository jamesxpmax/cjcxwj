import { useEffect, useRef, useState, type ComponentProps } from 'react';
import { Check, Copy } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@client/src/components/ui/button';
import { copyText } from './share';

type CopyLinkButtonProps = Omit<
  ComponentProps<typeof Button>,
  'onClick' | 'children' | 'type'
> & {
  url: string;
};

const CopyLinkButton = ({ url, variant = 'outline', ...buttonProps }: CopyLinkButtonProps) => {
  const [copied, setCopied] = useState(false);
  const timerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (timerRef.current !== null) {
        window.clearTimeout(timerRef.current);
      }
    };
  }, []);

  const handleCopy = async (): Promise<void> => {
    const ok = await copyText(url);
    if (!ok) {
      toast.error('复制失败，请手动复制链接');
      return;
    }
    toast.success('链接已复制');
    setCopied(true);
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
    }
    timerRef.current = window.setTimeout(() => {
      setCopied(false);
    }, 2000);
  };

  return (
    <Button
      type="button"
      variant={variant}
      {...buttonProps}
      onClick={() => {
        void handleCopy();
      }}
    >
      {copied ? <Check /> : <Copy />}
      {copied ? '已复制' : '复制链接'}
    </Button>
  );
};

export default CopyLinkButton;
