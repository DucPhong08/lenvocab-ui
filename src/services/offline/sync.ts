import { ApiError } from '@/api/client';
import { gradeReview } from '@/api/endpoints';
import type { Flashcard, SubmitReviewResponse } from '@/api/contracts';
import { errorMessage } from '@/utils/common';
import { loadLearning, updateLearning, type OfflineData } from './storage';

const requests = new Map<string, Promise<void>>();

export const applyReviewToCards = (cards: Flashcard[], res: SubmitReviewResponse): Flashcard[] =>
  cards.map(card =>
    card.user_flashcard_id === res.user_flashcard_id
      ? {
          ...card,
          interval: res.interval_after,
          repetitions: res.repetitions_after,
          efactor: res.efactor_after,
          next_review_date: res.next_review_date,
        }
      : card,
  );

export function syncLearning({
  sessionKey,
  token,
  isCurrent,
  onReview,
  onChange,
  onUnauthorized,
}: {
  sessionKey: string;
  token: string;
  isCurrent: () => boolean;
  onReview: (result: SubmitReviewResponse) => Promise<void>;
  onChange: (data: OfflineData) => void;
  onUnauthorized: () => Promise<unknown>;
}) {
  const active = requests.get(sessionKey);
  if (active) return active;
  const run = async () => {
    while (isCurrent()) {
      const item = (await loadLearning(sessionKey))?.queue.find(attempt => !attempt.error);
      if (!item || !isCurrent()) return;
      try {
        const res = await gradeReview(token, item.cardId, item.quality, item.reviewId);
        if (!isCurrent()) return;
        await onReview(res);
        if (!isCurrent()) return;
        const next = await updateLearning(sessionKey, cur => ({
          ...cur,
          queue: cur.queue.filter(a => a.reviewId !== item.reviewId),
          snapshot: cur.snapshot && {
            ...cur.snapshot,
            cards: applyReviewToCards(cur.snapshot.cards, res),
            due: cur.snapshot.due.filter(c => c.user_flashcard_id !== res.user_flashcard_id),
          },
        }));
        if (isCurrent()) onChange(next);
      } catch (cause) {
        if (!isCurrent()) return;
        if (cause instanceof ApiError && cause.status === 401) {
          await onUnauthorized();
          return;
        }
        if (
          !(cause instanceof ApiError) ||
          cause.status < 400 ||
          cause.status === 429 ||
          cause.status >= 500
        )
          throw cause;
        const next = await updateLearning(sessionKey, cur => ({
          ...cur,
          queue: cur.queue.map(a =>
            a.reviewId === item.reviewId ? { ...a, error: errorMessage(cause) } : a,
          ),
        }));
        if (isCurrent()) onChange(next);
      }
    }
  };
  const job = run().finally(() => {
    if (requests.get(sessionKey) === job) requests.delete(sessionKey);
  });
  requests.set(sessionKey, job);
  return job;
}
