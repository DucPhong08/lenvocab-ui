import { useEffect, useRef, useState } from 'react';
import { Alert } from 'react-native';
import type { ReviewCard } from '@/api/contracts';
import { cardWord } from '@/api/wordMappers';
import { allWords, SESSION_SIZE } from '@/data/vocabulary';
import { useI18n } from '@/i18n';
import type { ScreenProps } from '@/types/screen';
import { createId, errorMessage } from '@/utils/common';

export function useFlashcards({
  due,
  loadingData,
  dataError,
  submitReview,
  user,
}: Pick<ScreenProps, 'due' | 'loadingData' | 'dataError' | 'submitReview' | 'user'>) {
  const {
    strings: { flashcards },
    locale,
  } = useI18n();
  const [queue, setQueue] = useState<ReviewCard[] | null>(null);
  const [index, setIndex] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [retryQuality, setRetryQuality] = useState<number | null>(null);
  const submittingRef = useRef(false);
  const attemptRef = useRef<{ reviewId: string; quality: number } | null>(null);

  useEffect(() => {
    if (user && !loadingData && !dataError && queue === null) {
      setQueue(due.slice(0, SESSION_SIZE));
    }
  }, [user, loadingData, dataError, due, queue]);

  const words = user ? (queue ?? []).map(c => cardWord(c, locale)) : allWords.slice(0, SESSION_SIZE);
  const next = () => {
    setIndex(v => v + 1);
    setFlipped(false);
  };

  return {
    flip: () => setFlipped(v => !v),
    flipped,
    index,
    next,
    queue,
    restart: () => {
      if (submittingRef.current) return;
      setQueue(user ? due.slice(0, SESSION_SIZE) : null);
      setIndex(0);
      setFlipped(false);
      attemptRef.current = null;
      setRetryQuality(null);
    },
    retryQuality,
    submitting,
    word: words[index],
    words,
    grade: async (quality: number) => {
      if (!user || !queue?.[index] || submittingRef.current) return;
      submittingRef.current = true;
      setSubmitting(true);
      try {
        attemptRef.current ??= { reviewId: createId(), quality };
        await submitReview(
          queue[index].user_flashcard_id,
          attemptRef.current.quality,
          attemptRef.current.reviewId,
        );
        attemptRef.current = null;
        setRetryQuality(null);
        next();
      } catch (err) {
        setRetryQuality(attemptRef.current?.quality ?? null);
        Alert.alert(flashcards.gradeError, errorMessage(err));
      } finally {
        submittingRef.current = false;
        setSubmitting(false);
      }
    },
  };
}
