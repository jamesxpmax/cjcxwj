import type { ReactNode } from 'react';
import { Badge } from '@client/src/components/ui/badge';
import { Card } from '@client/src/components/ui/card';
import type {
  AnswerValue,
  SurveyQuestion,
  SurveyResponseItem,
} from '@shared/api.interface';
import {
  formatDateTime,
  formatRespondent,
  getMultipleValues,
  getRatingValue,
  getTextValue,
} from './share';

interface ResponseCardProps {
  index: number;
  response: SurveyResponseItem;
  questions: SurveyQuestion[];
  isAnonymous: boolean;
}

const NotAnswered = () => <p className="text-sm text-muted-foreground">未作答</p>;

function renderAnswer(question: SurveyQuestion, value: AnswerValue | undefined): ReactNode {
  if (question.type === 'multiple') {
    const values = getMultipleValues(value);
    if (values.length === 0) return <NotAnswered />;
    return (
      <div className="flex flex-wrap gap-1.5">
        {values.map((item: string) => (
          <Badge key={item} variant="secondary">
            {item}
          </Badge>
        ))}
      </div>
    );
  }
  if (question.type === 'rating') {
    const rating = getRatingValue(value);
    if (rating === null) return <NotAnswered />;
    return <p className="tnum text-sm font-semibold">{rating} 分</p>;
  }
  const text = getTextValue(value);
  if (!text.trim()) return <NotAnswered />;
  return <p className="whitespace-pre-wrap break-words text-sm leading-relaxed">{text}</p>;
}

const ResponseCard = ({ index, response, questions, isAnonymous }: ResponseCardProps) => {
  const answers: Record<string, AnswerValue | undefined> = response.answers ?? {};
  const respondentLabel = isAnonymous
    ? '匿名填写'
    : formatRespondent(response.respondentName, response.respondentNo);

  return (
    <Card className="space-y-4 p-5 sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <h3 className="font-display text-base font-semibold">第 {index + 1} 份</h3>
          <Badge variant="secondary">{respondentLabel}</Badge>
        </div>
        <span className="text-xs text-muted-foreground">
          {formatDateTime(response.createdAt)}
        </span>
      </div>
      <ol className="space-y-3">
        {questions.map((question: SurveyQuestion, questionIndex: number) => (
          <li key={question.id} className="space-y-1">
            <p className="text-xs text-muted-foreground">
              {questionIndex + 1}. {question.title}
            </p>
            {renderAnswer(question, answers[question.id])}
          </li>
        ))}
      </ol>
    </Card>
  );
};

export default ResponseCard;
