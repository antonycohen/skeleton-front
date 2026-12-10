import { useState } from 'react';
import { ThumbsDownIcon, ThumbsUpIcon, Trash2Icon } from 'lucide-react';
import { toast } from 'sonner';
import { ApiError, useDeleteLlmRunRating, useRateLlmRun } from '@skeleton/core-api';
import { LlmRating, ReadLlmRunRating } from '@skeleton/core-api-models';
import { TFunction, useTranslation } from '@skeleton/core-translations';
import { cn } from '@skeleton/core-utils';
import { Badge, Button, Card, CardDescription, CardTitle, Label, Textarea } from '@skeleton/web-components';
import { useLlmFormat } from '../../shared';

const COMMENT_MAX_LENGTH = 4000;

type LlmRunRatingCardProps = {
  runId: string;
  ratings: ReadLlmRunRating[];
  /** The connected operator: their own rating is the one the form edits. */
  operatorId: string | null | undefined;
};

const ratingError = (error: ApiError, t: TFunction) =>
  error.httpCode === 403 ? t('adminLlm.rating.forbidden') : (error.error ?? error.message);

const raterLabel = (raterType: string | null | undefined, t: TFunction) => {
  switch (raterType) {
    case 'operator':
      return t('adminLlm.rating.rater.operator');
    case 'user':
      return t('adminLlm.rating.rater.user');
    default:
      return raterType ?? t('adminLlm.rating.rater.unknown');
  }
};

/**
 * The operator's 👍 / 👎 on the run, with a comment, and every rating the run got. Saving replaces
 * the operator's previous rating; users rate their own runs elsewhere and only show up in the list.
 */
export function LlmRunRatingCard({ runId, ratings, operatorId }: LlmRunRatingCardProps) {
  const { t } = useTranslation();
  const { formatLlmDate } = useLlmFormat();
  const ownRating = ratings.find(
    (rating) => rating.raterType === 'operator' && !!operatorId && rating.raterId === operatorId,
  );
  const [rating, setRating] = useState<LlmRating | null>(ownRating?.rating ?? null);
  const [comment, setComment] = useState(ownRating?.comment ?? '');

  const rate = useRateLlmRun({
    onSuccess: () => toast.success(t('adminLlm.rating.saved')),
    onError: (error) => toast.error(t('adminLlm.rating.saveError'), { description: ratingError(error, t) }),
  });
  const remove = useDeleteLlmRunRating({
    onSuccess: () => {
      setRating(null);
      setComment('');
      toast.success(t('adminLlm.rating.removed'));
    },
    onError: (error) => toast.error(t('adminLlm.rating.removeError'), { description: ratingError(error, t) }),
  });

  const handleSave = () => {
    if (!rating) return;
    const trimmed = comment.trim();
    rate.mutate({ id: runId, data: { rating, ...(trimmed ? { comment: trimmed } : {}) } });
  };

  return (
    <Card className="gap-4 px-6">
      <div className="flex flex-col gap-1">
        <CardTitle>{t('adminLlm.runs.columns.rating')}</CardTitle>
        <CardDescription>{t('adminLlm.rating.description')}</CardDescription>
      </div>

      <div className="flex flex-col gap-3">
        <div className="flex items-center gap-2">
          <Button
            type="button"
            variant="outline"
            aria-pressed={rating === 'up'}
            className={cn(rating === 'up' && 'border-emerald-500 bg-emerald-50 text-emerald-700 hover:bg-emerald-50')}
            onClick={() => setRating('up')}
          >
            <ThumbsUpIcon className="size-4" />
            {t('adminLlm.rating.good')}
          </Button>
          <Button
            type="button"
            variant="outline"
            aria-pressed={rating === 'down'}
            className={cn(rating === 'down' && 'border-rose-500 bg-rose-50 text-rose-700 hover:bg-rose-50')}
            onClick={() => setRating('down')}
          >
            <ThumbsDownIcon className="size-4" />
            {t('adminLlm.rating.bad')}
          </Button>
        </div>
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="llm-run-rating-comment" className="label">
            {t('adminLlm.rating.comment')}
          </Label>
          <Textarea
            id="llm-run-rating-comment"
            value={comment}
            maxLength={COMMENT_MAX_LENGTH}
            placeholder={t('adminLlm.rating.commentPlaceholder')}
            onChange={(event) => setComment(event.target.value)}
          />
        </div>
        <div className="flex items-center justify-end gap-2">
          {ownRating && (
            <Button
              type="button"
              variant="ghost"
              className="text-destructive"
              isLoading={remove.isPending}
              onClick={() => remove.mutate({ id: runId })}
            >
              {!remove.isPending && <Trash2Icon className="size-4" />}
              {t('adminLlm.rating.remove')}
            </Button>
          )}
          <Button type="button" disabled={!rating} isLoading={rate.isPending} onClick={handleSave}>
            {t('adminLlm.rating.save')}
          </Button>
        </div>
      </div>

      {ratings.length > 0 && (
        <ul className="flex flex-col divide-y divide-border-subtle border-t border-border-subtle">
          {ratings.map((entry) => (
            <li key={entry.id ?? `${entry.raterType}-${entry.raterId}`} className="flex flex-col gap-1 py-3">
              <div className="flex items-center gap-2 body-sm">
                {entry.rating === 'up' ? (
                  <ThumbsUpIcon className="size-4 text-emerald-600" aria-label={t('adminLlm.rating.thumbsUp')} />
                ) : (
                  <ThumbsDownIcon className="size-4 text-rose-600" aria-label={t('adminLlm.rating.thumbsDown')} />
                )}
                <Badge variant="outline">{raterLabel(entry.raterType, t)}</Badge>
                {entry.raterId === operatorId && entry.raterType === 'operator' && (
                  <span className="text-muted-foreground">{t('adminLlm.rating.you')}</span>
                )}
                <span className="ml-auto text-muted-foreground">
                  {formatLlmDate(entry.updatedAt ?? entry.createdAt)}
                </span>
              </div>
              {entry.comment && <p className="whitespace-pre-wrap body text-foreground">{entry.comment}</p>}
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}
