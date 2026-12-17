import { useCallback, useEffect, useRef, useState } from 'react';
import useSWR from 'swr';
import useSWRInfinite from 'swr/infinite';
import { ApiError } from '@/api/client/ApiError';
import { deleteFlashcard } from '@/api/endpoints/deleteFlashcard';
import { getMe } from '@/api/endpoints/getMe';
import { listFlashcards } from '@/api/endpoints/listFlashcards';
import { reviewToday } from '@/api/endpoints/reviewToday';
import { clearCachedCardAudio } from '@/services/audio/cardAudioCache';
import type {
  Flashcard,
  FlashcardPage,
  SubmitReviewResponse,
} from '@/api/contracts';
import { applyReviewToCards } from '@/services/learning/applyReviewToCards';
import { useOfflineLearning } from './useOfflineLearning';
import { errorMessage } from '@/utils/errorMessage';

export function useLearningData(
  token: string | null,
  onUnauthorized: () => Promise<unknown>,
  cacheKey: string | null = null,
) {
  const [pending, setPending] = useState<{
    token: string;
    cards: Flashcard[];
  } | null>(null);
  const currentToken = useRef(token);
  currentToken.current = token;
  useEffect(() => {
    setPending(null);
  }, [token]);
  const handleError = useCallback(
    (error: unknown) => {
      if (error instanceof ApiError && error.status === 401)
        onUnauthorized().catch(() => {});
    },
    [onUnauthorized],
  );
  const reviewHandler = useRef<(result: SubmitReviewResponse) => Promise<void>>(
    async () => {},
  );
  const offline = useOfflineLearning({
    sessionKey: cacheKey,
    token,
    onUnauthorized,
    onReview: result => reviewHandler.current(result),
  });
  const { saveSnapshot, removeCard: removeOfflineCard } = offline;
  const config = {
    shouldRetryOnError: false,
    loadingTimeout: 0,
    onError: handleError,
  };
  const userQuery = useSWR(
    token ? ['me', token] : null,
    ([, authToken]) => getMe(authToken),
    config,
  );
  const cardsQuery = useSWRInfinite<FlashcardPage>(
    (index, previous: FlashcardPage | null) => {
      if (!token || (previous && previous.next_offset === null)) return null;
      return [
        'cards',
        token,
        index === 0 ? 0 : previous!.next_offset!,
      ] as const;
    },
    ([, authToken, offset]: readonly [string, string, number]) =>
      listFlashcards(authToken, offset),
    { ...config, revalidateFirstPage: false },
  );
  const dueQuery = useSWR(
    token ? ['due', token] : null,
    ([, authToken]) => reviewToday(authToken),
    config,
  );
  const error = userQuery.error ?? cardsQuery.error ?? dueQuery.error;
  const authError =
    error instanceof ApiError && (error.status === 401 || error.status === 403);
  const snapshot = token && !authError ? offline.snapshot : null;
  const usingCache =
    !!snapshot &&
    (!!error || !userQuery.data || !cardsQuery.data || !dueQuery.data);
  const pages =
    cardsQuery.data ??
    (snapshot
      ? [{ items: snapshot.cards, total: snapshot.total, next_offset: null }]
      : []);
  const serverCards = [
    ...new Map(
      pages
        .flatMap(page => page.items)
        .map(card => [card.user_flashcard_id, card]),
    ).values(),
  ];
  const pendingCards = pending?.token === token ? pending.cards : [];
  const serverIds = new Set(serverCards.map(card => card.user_flashcard_id));
  const cards = [
    ...pendingCards.filter(card => !serverIds.has(card.user_flashcard_id)),
    ...serverCards,
  ];
  useEffect(() => {
    const ids = new Set(
      cardsQuery.data?.flatMap(page =>
        page.items.map(card => card.user_flashcard_id),
      ),
    );
    setPending(current => {
      if (!current || current.token !== token) return null;
      const remaining = current.cards.filter(
        card => !ids.has(card.user_flashcard_id),
      );
      return remaining.length === current.cards.length
        ? current
        : { ...current, cards: remaining };
    });
  }, [cardsQuery.data, token]);
  const hasMoreCards =
    !usingCache &&
    pages.length > 0 &&
    pages[pages.length - 1].next_offset !== null;
  const loadingMoreCards = cardsQuery.isValidating;
  const loadMoreCards = async () => {
    if (!hasMoreCards || cardsQuery.isValidating) return;
    if (cardsQuery.error) {
      await cardsQuery.mutate();
      return;
    }
    await cardsQuery.setSize(cardsQuery.size + 1);
  };
  const reloadData = async () => {
    await Promise.all([
      userQuery.mutate(),
      cardsQuery.mutate(),
      dueQuery.mutate(),
    ]);
  };
  useEffect(() => {
    if (
      !cacheKey ||
      !token ||
      !userQuery.data ||
      !cardsQuery.data ||
      !dueQuery.data
    )
      return;
    const downloaded = cardsQuery.data.flatMap(page => page.items);
    const local = pending?.token === token ? pending.cards : [];
    const cachedCards = [
      ...new Map(
        [...downloaded, ...local].map(card => [card.user_flashcard_id, card]),
      ).values(),
    ];
    saveSnapshot({
      user: userQuery.data,
      cards: cachedCards,
      due: dueQuery.data,
      total: cardsQuery.data[0]?.total ?? 0,
      savedAt: new Date().toISOString(),
    });
  }, [
    cacheKey,
    token,
    userQuery.data,
    cardsQuery.data,
    dueQuery.data,
    pending,
    saveSnapshot,
  ]);
  const applyCard = async (card: Flashcard) => {
    if (!token || currentToken.current !== token) return;
    // Keep an overlay when there is no server page yet. Never fabricate totals/cursors.
    if (!cardsQuery.data?.length)
      setPending(current => ({
        token,
        cards: [
          card,
          ...(current?.token === token ? current.cards : []).filter(
            item => item.user_flashcard_id !== card.user_flashcard_id,
          ),
        ],
      }));
    // Mutate the server-backed caches immediately; keep server totals/cursors
    // until revalidation, since this card may already exist on an unloaded page.
    await Promise.all([
      cardsQuery.mutate(
        data => {
          if (!data?.length) return data;
          const exists = data.some(page =>
            page.items.some(
              item => item.user_flashcard_id === card.user_flashcard_id,
            ),
          );
          return data.map((page, index) => ({
            ...page,
            items:
              !exists && index === 0
                ? [card, ...page.items]
                : page.items.map(item =>
                    item.user_flashcard_id === card.user_flashcard_id
                      ? card
                      : item,
                  ),
          }));
        },
        { revalidate: false },
      ),
      dueQuery.mutate(
        data =>
          data?.map(item =>
            item.user_flashcard_id === card.user_flashcard_id
              ? { ...item, ...card }
              : item,
          ),
        { revalidate: false },
      ),
    ]);
  };
  const applyReview = async (result: SubmitReviewResponse) => {
    setPending(current =>
      current?.token === token
        ? { ...current, cards: applyReviewToCards(current.cards, result) }
        : current,
    );
    await Promise.all([
      cardsQuery.mutate(
        data =>
          data?.map(page => ({
            ...page,
            items: applyReviewToCards(page.items, result),
          })),
        { revalidate: false },
      ),
      dueQuery.mutate(
        data =>
          data?.filter(
            card => card.user_flashcard_id !== result.user_flashcard_id,
          ),
        { revalidate: false },
      ),
    ]);
  };
  const removeCard = useCallback(
    async (cardId: string) => {
      if (!token) return;
      const requestToken = token;
      try {
        await deleteFlashcard(token, cardId);
      } catch (cause) {
        if (
          currentToken.current === requestToken &&
          cause instanceof ApiError &&
          cause.status === 401
        ) {
          await onUnauthorized();
        }
        throw cause;
      }
      if (currentToken.current !== requestToken) return;
      setPending(current =>
        current?.token === requestToken
          ? {
              ...current,
              cards: current.cards.filter(
                item => item.user_flashcard_id !== cardId,
              ),
            }
          : current,
      );
      await Promise.all([
        cardsQuery.mutate(
          data =>
            data?.map(page => ({
              ...page,
              total: Math.max(0, page.total - 1),
              items: page.items.filter(
                item => item.user_flashcard_id !== cardId,
              ),
            })),
          { revalidate: false },
        ),
        dueQuery.mutate(
          data =>
            data?.filter(item => item.user_flashcard_id !== cardId),
          { revalidate: false },
        ),
        removeOfflineCard(cardId),
        clearCachedCardAudio(cardId),
      ]);
    },
    [token, onUnauthorized, cardsQuery, dueQuery, removeOfflineCard],
  );
  reviewHandler.current = applyReview;
  const pendingIds = new Set(offline.queue.map(item => item.cardId));
  return {
    usingCache,
    savedAt: snapshot?.savedAt ?? null,
    cachedCount: snapshot?.cards.length ?? 0,
    reviewQueue: offline.queue,
    queueReview: offline.enqueue,
    syncReviews: offline.retry,
    discardReview: offline.discard,
    syncingReviews: offline.syncing,
    syncError: offline.syncError,
    storageError: offline.storageError,
    cards,
    totalSaved: pages[0]?.total ?? 0,
    hasMoreCards,
    loadingMoreCards,
    loadMoreCards,
    applyReview,
    applyCard,
    removeCard,
    dataError:
      error && (!snapshot || authError)
        ? errorMessage(error, 'Không thể tải dữ liệu học tập.')
        : null,
    due: (dueQuery.data ?? snapshot?.due ?? []).filter(
      card => !pendingIds.has(card.user_flashcard_id),
    ),
    loadingData:
      !snapshot &&
      (userQuery.isLoading ||
        cardsQuery.isLoading ||
        dueQuery.isLoading ||
        (!!cacheKey && !offline.ready)),
    reloadCards: cardsQuery.mutate,
    reloadData,
    reloadDue: dueQuery.mutate,
    reloadUser: userQuery.mutate,
    user: token ? userQuery.data ?? snapshot?.user ?? null : null,
  };
}
