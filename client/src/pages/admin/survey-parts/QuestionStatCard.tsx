import { useMemo, type ReactNode } from 'react';
import ReactECharts from 'echarts-for-react';
import type { EChartsOption } from 'echarts';
import type { CallbackDataParams } from 'echarts/types/dist/shared';
import { Badge } from '@client/src/components/ui/badge';
import { Card } from '@client/src/components/ui/card';
import {
  QUESTION_TYPE_LABELS,
  type OptionStat,
  type QuestionStat,
  type RatingDistributionItem,
  type SurveyQuestion,
  type TextAnswerItem,
} from '@shared/api.interface';
import { formatDateTime, formatPercent, formatRespondent } from './share';

const SINGLE_BAR_COLOR = '#2563eb';
const MULTIPLE_BAR_COLOR = '#38bdf8';
const RATING_BAR_COLOR = '#f59e0b';

interface QuestionStatCardProps {
  index: number;
  stat: QuestionStat;
  question?: SurveyQuestion;
  isAnonymous: boolean;
}

function buildHorizontalBarOption(
  labels: string[],
  counts: number[],
  color: string,
): EChartsOption {
  return {
    tooltip: {
      trigger: 'axis',
      axisPointer: { type: 'shadow' },
    },
    grid: { left: '3%', right: '10%', top: '3%', bottom: '3%', containLabel: true },
    xAxis: { type: 'value', minInterval: 1 },
    yAxis: {
      type: 'category',
      boundaryGap: true,
      inverse: true,
      data: labels,
      axisLabel: { interval: 0, width: 120, overflow: 'truncate' },
    },
    series: [
      {
        type: 'bar',
        name: '人数',
        data: counts,
        barMaxWidth: 24,
        itemStyle: { color, borderRadius: [0, 4, 4, 0] },
        label: {
          show: true,
          position: 'right',
          formatter: (params: CallbackDataParams) => String(params.value ?? ''),
        },
      },
    ],
  };
}

function buildRatingBarOption(labels: string[], counts: number[]): EChartsOption {
  return {
    tooltip: {
      trigger: 'axis',
      axisPointer: { type: 'shadow' },
    },
    grid: { left: '3%', right: '4%', top: '10%', bottom: '3%', containLabel: true },
    xAxis: { type: 'category', boundaryGap: true, data: labels, axisLabel: { interval: 0 } },
    yAxis: { type: 'value', minInterval: 1 },
    series: [
      {
        type: 'bar',
        name: '人数',
        data: counts,
        barMaxWidth: 36,
        itemStyle: { color: RATING_BAR_COLOR, borderRadius: [4, 4, 0, 0] },
        label: {
          show: true,
          position: 'top',
          formatter: (params: CallbackDataParams) => String(params.value ?? ''),
        },
      },
    ],
  };
}

function formatAverage(value: number): string {
  return Number.isInteger(value) ? String(value) : value.toFixed(1);
}

const EmptyHint = ({ text }: { text: string }) => (
  <div className="flex items-center justify-center rounded-lg border border-dashed border-border bg-secondary/30 px-4 py-10 text-sm text-muted-foreground">
    {text}
  </div>
);

const QuestionStatCard = ({ index, stat, question, isAnonymous }: QuestionStatCardProps) => {
  const questionNumber = index + 1;
  const optionList = useMemo<OptionStat[]>(() => stat.options ?? [], [stat.options]);
  const textAnswers = useMemo<TextAnswerItem[]>(
    () => stat.textAnswers ?? [],
    [stat.textAnswers],
  );

  const ratingMax = useMemo<number>(() => {
    if (stat.type !== 'rating') return 5;
    if (question && (question.ratingMax === 5 || question.ratingMax === 10)) {
      return question.ratingMax;
    }
    const distribution = stat.distribution ?? [];
    const maxScore = distribution.reduce(
      (max: number, item: RatingDistributionItem) => Math.max(max, item.score),
      0,
    );
    return maxScore > 5 ? 10 : 5;
  }, [stat.type, stat.distribution, question]);

  const distribution = useMemo<RatingDistributionItem[]>(() => {
    if (stat.type !== 'rating') return [];
    const counts = new Map<number, number>();
    (stat.distribution ?? []).forEach((item: RatingDistributionItem) => {
      counts.set(item.score, item.count);
    });
    const list: RatingDistributionItem[] = [];
    for (let score = 1; score <= ratingMax; score += 1) {
      list.push({ score, count: counts.get(score) ?? 0 });
    }
    return list;
  }, [stat.type, stat.distribution, ratingMax]);

  const choiceOption = useMemo<EChartsOption | null>(() => {
    if (stat.type !== 'single' && stat.type !== 'multiple') return null;
    if (optionList.length === 0) return null;
    return buildHorizontalBarOption(
      optionList.map((item: OptionStat) => item.label),
      optionList.map((item: OptionStat) => item.count),
      stat.type === 'multiple' ? MULTIPLE_BAR_COLOR : SINGLE_BAR_COLOR,
    );
  }, [stat.type, optionList]);

  const ratingOption = useMemo<EChartsOption | null>(() => {
    if (stat.type !== 'rating') return null;
    return buildRatingBarOption(
      distribution.map((item: RatingDistributionItem) => `${item.score} 分`),
      distribution.map((item: RatingDistributionItem) => item.count),
    );
  }, [stat.type, distribution]);

  const averageValue: number | null =
    typeof stat.average === 'number' && Number.isFinite(stat.average)
      ? stat.average
      : null;

  let body: ReactNode;
  if (stat.answeredCount === 0) {
    body = <EmptyHint text="还没有人回答这道题" />;
  } else if (stat.type === 'single' || stat.type === 'multiple') {
    body =
      optionList.length === 0 || !choiceOption ? (
        <EmptyHint text="还没有人回答这道题" />
      ) : (
        <div className="space-y-4">
          <ReactECharts option={choiceOption} theme="ud" className="h-[300px] w-full" />
          <ul className="space-y-2">
            {optionList.map((option: OptionStat) => (
              <li
                key={option.label}
                className="flex items-start justify-between gap-3 rounded-lg bg-secondary/60 px-3 py-2"
              >
                <span className="min-w-0 flex-1 break-words text-sm">{option.label}</span>
                <span className="shrink-0 text-xs text-muted-foreground">
                  <span className="tnum font-semibold text-foreground">{option.count}</span>
                  {stat.type === 'multiple' ? ' 次 · 选择比例 ' : ' 人 · 占比 '}
                  <span className="tnum font-semibold text-foreground">
                    {formatPercent(option.count, stat.answeredCount)}
                  </span>
                </span>
              </li>
            ))}
          </ul>
        </div>
      );
  } else if (stat.type === 'rating') {
    body = (
      <div className="space-y-4">
        <div className="flex flex-wrap items-end gap-x-4 gap-y-1">
          <p className="tnum text-4xl font-extrabold text-foreground">
            {averageValue === null ? '—' : formatAverage(averageValue)}
          </p>
          <p className="text-sm text-muted-foreground">
            {averageValue === null ? '暂无评分' : `平均分 / 满分 ${ratingMax} 分`}
            {' · '}已答 <span className="tnum font-semibold text-foreground">{stat.answeredCount}</span> 份
          </p>
        </div>
        {averageValue !== null && ratingOption && (
          <>
            <ReactECharts option={ratingOption} theme="ud" className="h-[300px] w-full" />
            <ul className="grid gap-2 sm:grid-cols-2">
              {distribution.map((item: RatingDistributionItem) => (
                <li
                  key={item.score}
                  className="flex items-center justify-between gap-3 rounded-lg bg-secondary/60 px-3 py-2 text-sm"
                >
                  <span>{item.score} 分</span>
                  <span className="text-xs text-muted-foreground">
                    <span className="tnum font-semibold text-foreground">{item.count}</span> 人 · 占比{' '}
                    <span className="tnum font-semibold text-foreground">
                      {formatPercent(item.count, stat.answeredCount)}
                    </span>
                  </span>
                </li>
              ))}
            </ul>
          </>
        )}
      </div>
    );
  } else {
    body =
      textAnswers.length === 0 ? (
        <EmptyHint text="还没有人回答这道题" />
      ) : (
        <div className="space-y-3">
          {textAnswers.map((item: TextAnswerItem) => (
            <div
              key={item.responseId}
              className="rounded-lg border border-border bg-secondary/40 p-3 sm:p-4"
            >
              <p className="whitespace-pre-wrap break-words text-sm leading-relaxed">
                {item.answer}
              </p>
              <p className="mt-2 text-xs text-muted-foreground">
                {isAnonymous ? '匿名填写' : formatRespondent(item.respondentName, item.respondentNo)}
                {item.createdAt ? ` · ${formatDateTime(item.createdAt)}` : ''}
              </p>
            </div>
          ))}
        </div>
      );
  }

  return (
    <Card className="space-y-4 p-5 sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0 space-y-1">
          <p className="text-xs font-medium text-muted-foreground">第 {questionNumber} 题</p>
          <h3 className="font-display text-base font-semibold break-words">{stat.title}</h3>
        </div>
        <div className="flex shrink-0 flex-wrap items-center gap-2">
          <Badge variant="secondary">{QUESTION_TYPE_LABELS[stat.type]}</Badge>
          <span className="text-xs text-muted-foreground">
            已答 <span className="tnum font-semibold text-foreground">{stat.answeredCount}</span> 份
          </span>
        </div>
      </div>
      {body}
    </Card>
  );
};

export default QuestionStatCard;
