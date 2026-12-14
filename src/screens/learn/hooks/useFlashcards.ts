import { useEffect, useRef, useState } from 'react';
import { Alert } from 'react-native';
import type { ReviewCard } from '@/api/contracts';
import { cardWord } from '@/api/mappers/cardWord';
import { useI18n } from '@/i18n';
import { SESSION_SIZE } from '@/data/study';
import { allWords } from '@/data/scenes';
import type { ScreenProps } from '@/types/screen';
import { createId } from '@/utils/createId';
import { errorMessage } from '@/utils/errorMessage';

export function useFlashcards({
  due,
  loadingData,
  dataError,
  submitReview,
  user,
}: Pick<
  ScreenProps,
  'due' | 'loadingData' | 'dataError' | 'submitReview' | 'user'
>) {
  const { flashcards } = useI18n().strings;
  const [queue, setQueue] = useState<ReviewCard[] | null>(null);
  const [index, setIndex] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [retryQuality, setRetryQuality] = useState<number | null>(null);
  const submittingRef = useRef(false);
  const reviewAttempt = useRef<{ reviewId: string; quality: number } | null>(
    null,
  );

  useEffect(() => {
    if (user && !loadingData && !dataError && queue === null)
      setQueue(due.slice(0, SESSION_SIZE));
  }, [user, loadingData, dataError, due, queue]);

  const words = user
    ? (queue ?? []).map(cardWord)
    : allWords.slice(0, SESSION_SIZE);
  const word = words[index];

  const flip = () => setFlipped(value => !value);
  const next = () => {
    setIndex(value => value + 1);
    setFlipped(false);
  };
  const restart = () => {
    if (submittingRef.current) return;
    setQueue(user ? due.slice(0, SESSION_SIZE) : null);
    setIndex(0);
    setFlipped(false);
    reviewAttempt.current = null;
    setRetryQuality(null);
  };
  const grade = async (quality: number) => {
    if (!user || !queue?.[index] || submittingRef.current) return;
    submittingRef.current = true;
    setSubmitting(true);
    try {
      reviewAttempt.current ??= {
        reviewId: createId(),
        quality,
      };
      await submitReview(
        queue[index].user_flashcard_id,
        reviewAttempt.current.quality,
        reviewAttempt.current.reviewId,
      );
      reviewAttempt.current = null;
      setRetryQuality(null);
      next();
    } catch (error) {
      setRetryQuality(reviewAttempt.current?.quality ?? null);
      Alert.alert(flashcards.gradeError, errorMessage(error));
    } finally {
      submittingRef.current = false;
      setSubmitting(false);
    }
  };

  return {
    flip,
    flipped,
    grade,
    index,
    next,
    queue,
    restart,
    retryQuality,
    submitting,
    word,
    words,
  };
}
