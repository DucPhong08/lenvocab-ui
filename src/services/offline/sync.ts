import { ApiError } from '@/api/client';
import { gradeReview } from '@/api/endpoints';
import type { Flashcard, SubmitReviewResponse } from '@/api/contracts';
import { errorMessage } from '@/utils/common';
import { loadLearning, updateLearning, type OfflineData } from './storage';

// Mỗi phiên chỉ có một lượt đồng bộ. Gọi thêm thì nhận lại lượt đang chạy.
const requests = new Map<string, Promise<void>>();

/** Cập nhật lịch ôn của thẻ vừa chấm theo kết quả máy chủ, trả về mảng mới. */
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

/**
 * Gửi lần lượt các lượt ôn đang chờ lên máy chủ.
 * `isCurrent` trả false khi đã đổi phiên, lúc đó dừng giữa chừng.
 * `onReview` nhận kết quả từng lượt, `onChange` nhận dữ liệu sau mỗi lần ghi.
 * Mất mạng, 429 hoặc 5xx thì ném lỗi và giữ nguyên hàng đợi để thử lại.
 */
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
  /** Lặp: lấy lượt chờ đầu tiên chưa bị lỗi, gửi lên, xóa khỏi hàng đợi, tới khi hết. */
  const run = async () => {
    while (isCurrent()) {
      const item = (await loadLearning(sessionKey))?.queue.find(attempt => !attempt.error);
      if (!item || !isCurrent()) return;
      try {
        const res = await gradeReview(token, item.cardId, item.quality, item.reviewId);
        if (!isCurrent()) return;
        await onReview(res);
        if (!isCurrent()) return;
        // Cập nhật lịch và bỏ lượt chờ trong cùng một lần ghi, để không bị dở dang nếu app tắt.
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
          // Lỗi tạm thời thì dừng lại, lượt ôn vẫn nằm trong hàng đợi.
          !(cause instanceof ApiError) ||
          cause.status < 400 ||
          cause.status === 429 ||
          cause.status >= 500
        )
          throw cause;
        // Máy chủ từ chối lượt này: đánh dấu lỗi để người dùng quyết định, rồi gửi tiếp các lượt khác.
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
  // Chạy xong thì bỏ khỏi `requests` để lần sau đồng bộ lại được.
  const job = run().finally(() => {
    if (requests.get(sessionKey) === job) requests.delete(sessionKey);
  });
  requests.set(sessionKey, job);
  return job;
}
