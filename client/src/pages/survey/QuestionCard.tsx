import { Check, Star } from 'lucide-react';
import { Card } from '@client/src/components/ui/card';
import { Textarea } from '@client/src/components/ui/textarea';
import { cn } from '@client/src/lib/utils';
import {
  QUESTION_TYPE_LABELS,
  type AnswerValue,
  type SurveyQuestion,
} from '@shared/api.interface';

interface QuestionCardProps {
  question: SurveyQuestion;
  index: number;
  value: AnswerValue | undefined;
  onChange: (questionId: string, value: AnswerValue | undefined) => void;
}

const OPTION_BASE =
  'flex min-h-12 w-full items-center gap-3 rounded-lg border px-4 py-3 text-left text-base transition-colors';
const OPTION_SELECTED = 'border-primary bg-primary/5 text-foreground shadow-sm';
const OPTION_IDLE = 'border-input bg-card hover:border-primary/50 hover:bg-accent/60';

export function isQuestionAnswered(
  question: SurveyQuestion,
  value: AnswerValue | undefined,
): boolean {
  if (value === undefined) return false;
  if (question.type === 'single') return typeof value === 'string' && value.length > 0;
  if (question.type === 'multiple') return Array.isArray(value) && value.length > 0;
  if (question.type === 'text') return typeof value === 'string' && value.trim().length > 0;
  return typeof value === 'number';
}

function typeHint(question: SurveyQuestion): string {
  const label = QUESTION_TYPE_LABELS[question.type];
  if (question.type === 'rating') {
    return `${label}（1-${question.ratingMax ?? 5} 分）`;
  }
  if (question.type === 'multiple') return `${label}（可多选）`;
  if (question.type === 'single') return `${label}（单选）`;
  return `${label}（可多行填写）`;
}

const QuestionCard = ({ question, index, value, onChange }: QuestionCardProps) => {
  const renderSingle = () => {
    const selected = typeof value === 'string' ? value : '';
    return (
      <div className="flex flex-col gap-2" role="radiogroup" aria-label={question.title}>
        {question.options.map((option: string) => {
          const active = selected === option;
          return (
            <button
              key={option}
              type="button"
              role="radio"
              aria-checked={active}
              onClick={() => onChange(question.id, option)}
              className={cn(OPTION_BASE, active ? OPTION_SELECTED : OPTION_IDLE)}
            >
              <span
                className={cn(
                  'flex size-5 shrink-0 items-center justify-center rounded-full border-2',
                  active ? 'border-primary' : 'border-muted-foreground/40',
                )}
              >
                {active ? <span className="size-2.5 rounded-full bg-primary" /> : null}
              </span>
              <span className="min-w-0 flex-1 break-words">{option}</span>
            </button>
          );
        })}
      </div>
    );
  };

  const renderMultiple = () => {
    const selectedList: string[] = Array.isArray(value) ? value : [];
    const toggle = (option: string) => {
      const nextSet = new Set<string>(selectedList);
      if (nextSet.has(option)) nextSet.delete(option);
      else nextSet.add(option);
      const nextList: string[] = question.options.filter((item: string) => nextSet.has(item));
      onChange(question.id, nextList.length > 0 ? nextList : undefined);
    };
    return (
      <div className="flex flex-col gap-2" role="group" aria-label={question.title}>
        {question.options.map((option: string) => {
          const active = selectedList.includes(option);
          return (
            <button
              key={option}
              type="button"
              role="checkbox"
              aria-checked={active}
              onClick={() => toggle(option)}
              className={cn(OPTION_BASE, active ? OPTION_SELECTED : OPTION_IDLE)}
            >
              <span
                className={cn(
                  'flex size-5 shrink-0 items-center justify-center rounded-md border-2',
                  active
                    ? 'border-primary bg-primary text-primary-foreground'
                    : 'border-muted-foreground/40',
                )}
              >
                {active ? <Check className="size-3.5" /> : null}
              </span>
              <span className="min-w-0 flex-1 break-words">{option}</span>
            </button>
          );
        })}
      </div>
    );
  };

  const renderText = () => {
    const textValue = typeof value === 'string' ? value : '';
    return (
      <Textarea
        value={textValue}
        onChange={(event) => {
          const next = event.target.value;
          onChange(question.id, next === '' ? undefined : next);
        }}
        placeholder="请输入你的回答"
        className="min-h-28 text-base md:text-base"
        aria-label={question.title}
      />
    );
  };

  const renderRating = () => {
    const max = question.ratingMax ?? 5;
    const current = typeof value === 'number' ? value : 0;
    const scores: number[] = Array.from({ length: max }, (_, i: number) => i + 1);
    return (
      <div className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-sm text-muted-foreground">点击星星选择分数</span>
          <span
            className={cn(
              'tnum text-base font-semibold',
              current > 0 ? 'text-score-ink' : 'text-muted-foreground',
            )}
          >
            {current > 0 ? `已选 ${current} 分` : '尚未选择'}
          </span>
        </div>
        <div
          className="grid grid-cols-5 gap-2 sm:flex sm:flex-wrap"
          role="radiogroup"
          aria-label={question.title}
        >
          {scores.map((score: number) => {
            const active = score <= current;
            return (
              <button
                key={score}
                type="button"
                role="radio"
                aria-checked={current === score}
                aria-label={`${score} 分`}
                onClick={() => onChange(question.id, score)}
                className={cn(
                  'flex size-12 items-center justify-center rounded-lg border transition-colors',
                  active
                    ? 'border-score-gold/40 bg-score-gold/10'
                    : 'border-input bg-card hover:border-score-gold/50 hover:bg-accent/60',
                )}
              >
                <Star
                  className={cn(
                    'size-7',
                    active ? 'fill-score-gold text-score-gold' : 'text-muted-foreground/40',
                  )}
                />
              </button>
            );
          })}
        </div>
      </div>
    );
  };

  const renderBody = () => {
    if (question.type === 'single') return renderSingle();
    if (question.type === 'multiple') return renderMultiple();
    if (question.type === 'text') return renderText();
    return renderRating();
  };

  return (
    <Card id={`question-${question.id}`} className="scroll-mt-24 p-5 sm:p-6">
      <div className="flex items-start gap-3">
        <span className="tnum flex size-7 shrink-0 items-center justify-center rounded-full bg-primary/10 text-sm font-bold text-primary">
          {index + 1}
        </span>
        <div className="min-w-0 flex-1 space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="text-base font-semibold sm:text-lg">{question.title}</h3>
            {question.required ? (
              <span className="rounded-md bg-destructive/10 px-1.5 py-0.5 text-xs font-medium text-destructive">
                必答
              </span>
            ) : null}
          </div>
          <p className="text-xs text-muted-foreground sm:text-sm">{typeHint(question)}</p>
        </div>
      </div>
      <div className="mt-4">{renderBody()}</div>
    </Card>
  );
};

export default QuestionCard;
