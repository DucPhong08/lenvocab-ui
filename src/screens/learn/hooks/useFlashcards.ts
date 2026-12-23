import { useEffect, useRef, useState } from 'react';
import { ApiError } from '@/api/client';
import type { ReviewCard } from '@/api/contracts';
import { cardWord } from '@/api/wordMappers';
import { allWords, SESSION_SIZE } from '@/data/vocabulary';
import { useI18n } from '@/i18n';
import type { ScreenProps } from '@/types/screen';
import { showAlert } from '@/utils/appAlert';
import { createId, errorMessage } from '@/utils/common';

/**
 * Hook cho một lượt học flashcard: thẻ hiện tại, lật thẻ và chấm điểm. Khách học bằng từ mẫu.
 * Có `practiceWords` thì học hết các từ đó, từ nào đến hạn mới chấm điểm để không làm lệch lịch ôn.
 * Cách dùng: const fc = useFlashcards({ due, loadingData, dataError, submitReview, user });
 * fc.flip(); fc.grade(4);
 */
export function useFlashcards({
  due,
  loadingData,
  dataError,
  submitReview,
  user,
  practiceWords,
}: Pick<
  ScreenProps,
  'due' | 'loadingData' | 'dataError' | 'submitReview' | 'user' | 'practiceWords'
>) {
  const {
    strings: { flashcards },
    locale,
  } = useI18n();
  const [queue, setQueue] = useState<ReviewCard[] | null>(null); // thẻ của lượt này, null là chưa chốt
  // Các thẻ đến hạn lúc bắt đầu lượt, vì `due` ngắn lại sau mỗi lần chấm.
  const [dueIds, setDueIds] = useState(() => due.map(c => c.user_flashcard_id));
  const [index, setIndex] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [retryQuality, setRetryQuality] = useState<number | null>(null); // mức cần gửi lại sau khi lỗi
  const submittingRef = useRef(false); // khóa chống chấm hai lần
  // Giữ mã lượt ôn khi gửi lỗi, để gửi lại đúng mã và điểm cũ, máy chủ không tính hai lần.
  const attemptRef = useRef<{ reviewId: string; quality: number } | null>(null);

  useEffect(() => {
    // Chốt danh sách một lần lúc bắt đầu, vì `due` ngắn lại sau mỗi lần chấm.
    if (user && !loadingData && !dataError && queue === null) {
      setQueue(due.slice(0, SESSION_SIZE));
    }
  }, [user, loadingData, dataError, due, queue]);

  // Người dùng học thẻ trong `queue`, khách học các từ mẫu đầu tiên.
  const words =
    practiceWords ??
    (user ? (queue ?? []).map(c => cardWord(c, locale)) : allWords.slice(0, SESSION_SIZE));
  const word = words[index];
  const gradable = !!user && !!word && (!practiceWords || dueIds.includes(word.id));
  /** Sang thẻ kế tiếp, mặt trước hướng lên. */
  const next = () => {
    setIndex(v => v + 1);
    setFlipped(false);
  };

  return {
    flip: () => setFlipped(v => !v),
    flipped,
    gradable, // thẻ này có chấm điểm không
    index,
    next,
    queue,
    // Bắt đầu lượt mới với các thẻ còn đến hạn.
    restart: () => {
      if (submittingRef.current) return;
      setQueue(user ? due.slice(0, SESSION_SIZE) : null);
      setDueIds(due.map(c => c.user_flashcard_id));
      setIndex(0);
      setFlipped(false);
      attemptRef.current = null;
      setRetryQuality(null);
    },
    retryQuality,
    submitting,
    word,
    words,
    // Chấm điểm rồi sang thẻ kế tiếp. Lỗi thì giữ nguyên thẻ và đặt `retryQuality` để thử lại.
    grade: async (quality: number) => {
      if (!gradable || submittingRef.current) return;
      submittingRef.current = true;
      setSubmitting(true);
      try {
        attemptRef.current ??= { reviewId: createId(), quality };
        await submitReview(
          word.id,
          attemptRef.current.quality,
          attemptRef.current.reviewId,
        );
        attemptRef.current = null;
        setRetryQuality(null);
        next();
      } catch (err) {
        setRetryQuality(attemptRef.current?.quality ?? null);
        // 401 đã được xử lý trong AppContent, không báo thêm lần nữa.
        if (!(err instanceof ApiError && err.status === 401)) {
          showAlert(flashcards.gradeError, errorMessage(err));
        }
      } finally {
        submittingRef.current = false;
        setSubmitting(false);
      }
    },
  };
}
