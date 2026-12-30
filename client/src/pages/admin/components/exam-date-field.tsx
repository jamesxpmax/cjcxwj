import { useState, type FC } from 'react';
import dayjs from 'dayjs';
import { CalendarDays, X } from 'lucide-react';
import { Button } from '@client/src/components/ui/button';
import { Calendar } from '@client/src/components/ui/calendar';
import { Popover, PopoverContent, PopoverTrigger } from '@client/src/components/ui/popover';
import { cn } from '@/lib/utils';

export interface ExamDateFieldProps {
  value: string | null;
  onChange: (value: string | null) => void;
  disabled?: boolean;
}

/** 考试日期选择：Popover + Calendar，值为 YYYY-MM-DD 或 null */
export const ExamDateField: FC<ExamDateFieldProps> = ({ value, onChange, disabled = false }) => {
  const [open, setOpen] = useState(false);
  const selectedDate = value ? dayjs(value).toDate() : undefined;

  const handleSelect = (date: Date | undefined) => {
    onChange(date ? dayjs(date).format('YYYY-MM-DD') : null);
    setOpen(false);
  };

  return (
    <div className="flex items-center gap-2">
      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger asChild>
          <Button
            type="button"
            variant="outline"
            disabled={disabled}
            className={cn(
              'h-11 min-w-0 flex-1 justify-start font-normal',
              !value && 'text-muted-foreground',
            )}
          >
            <CalendarDays />
            <span className="truncate">{value ? dayjs(value).format('YYYY年M月D日') : '未设置'}</span>
          </Button>
        </PopoverTrigger>
        <PopoverContent className="w-auto p-0" align="start">
          <Calendar
            mode="single"
            selected={selectedDate}
            defaultMonth={selectedDate}
            onSelect={handleSelect}
          />
        </PopoverContent>
      </Popover>
      {value ? (
        <Button
          type="button"
          variant="ghost"
          size="icon"
          aria-label="清除考试日期"
          onClick={() => onChange(null)}
          disabled={disabled}
        >
          <X />
        </Button>
      ) : null}
    </div>
  );
};
