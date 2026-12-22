import { useCallback, useEffect, useRef, useState } from 'react';
import useSWR from 'swr';
import useSWRInfinite from 'swr/infinite';
import { ApiError } from '@/api/client';
import type { Flashcard, FlashcardPage, SubmitReviewResponse } from '@/api/contracts';
import { deleteFlashcard, getMe, listFlashcards, reviewToday } from '@/api/endpoints';
import { clearCachedCardAudio } from '@/hooks/useAudio';
import { pickText, useI18n } from '@/i18n';
import { applyReviewToCards } from '@/services/offline/sync';
import { errorMessage } from '@/utils/common';
import { useOfflineLearning } from './useOfflineLearning';

/** Bỏ thẻ trùng id, vì hai trang có thể lặp thẻ khi kho thay đổi giữa hai lần tải. */
const dedupeCards = (list: Flashcard[]) => [
  ...new Map(list.map(c => [c.user_flashcard_id, c])).values(),
];

/**
 * Hook dữ liệu học chính: hồ sơ, kho thẻ, thẻ đến hạn và hàng đợi điểm ôn.
 * Nhận token, hàm xử lý 401 và `cacheKey` (mã phiên lưu trên máy, null thì không lưu).
 * Ưu tiên dữ liệu máy chủ, chưa có hoặc lỗi thì dùng bản lưu trên máy (`usingCache`).
 * Chỉ gọi một lần trong AppContent, màn hình lấy dữ liệu qua props.
 */
export function useLearningData(
  token: string | null,
  onUnauthorized: () => Promise<unknown>,
  cacheKey: string | null = null,
) {
  const { locale } = useI18n();
  // Thẻ vừa lưu khi kho chưa tải xong, hiện tạm cho tới khi máy chủ trả về.
  const [pending, setPending] = useState<{ token: string; cards: Flashcard[] } | null>(null);
  const tokenRef = useRef(token);
  tokenRef.current = token;
  useEffect(() => setPending(null), [token]);

  const onError = useCallback(
    (err: unknown) => {
      if (err instanceof ApiError && err.status === 401) onUnauthorized().catch(() => {});
    },
    [onUnauthorized],
  );
  // useOfflineLearning cần applyReview ngay ở đây, nhưng hàm đó được tạo ở phía dưới, nên nối qua ref.
  const reviewHandler = useRef<(res: SubmitReviewResponse) => Promise<void>>(async () => {});
  const offline = useOfflineLearning({
    sessionKey: cacheKey,
    token,
    onUnauthorized,
    onReview: res => reviewHandler.current(res),
  });
  const { saveSnapshot, removeCard: removeOfflineCard } = offline;

  const cfg = { shouldRetryOnError: false, loadingTimeout: 0, onError };
  const userQuery = useSWR(token ? ['me', token] : null, ([, t]) => getMe(t), cfg);
  const cardsQuery = useSWRInfinite<FlashcardPage>(
    (idx, prev) =>
      !token || (prev && prev.next_offset === null)
        ? null
        : (['cards', token, idx === 0 ? 0 : prev!.next_offset!] as const),
    ([, t, offset]: readonly [string, string, number]) => listFlashcards(t, offset),
    { ...cfg, revalidateFirstPage: false },
  );
  const dueQuery = useSWR(token ? ['due', token] : null, ([, t]) => reviewToday(t), cfg);

  const err = userQuery.error ?? cardsQuery.error ?? dueQuery.error;
  // Lỗi xác thực thì không dùng bản lưu để che đi.
  const authErr = err instanceof ApiError && (err.status === 401 || err.status === 403);
  const snap = token && !authErr ? offline.snapshot : null;
  const usingCache = !!snap && (!!err || !userQuery.data || !cardsQuery.data || !dueQuery.data);
  const pages =
    cardsQuery.data ?? (snap ? [{ items: snap.cards, total: snap.total, next_offset: null }] : []);
  const serverCards = dedupeCards(pages.flatMap(p => p.items));
  const serverIds = new Set(serverCards.map(c => c.user_flashcard_id));
  const localCards = pending?.token === token ? pending.cards : [];
  const cards = [
    ...localCards.filter(c => !serverIds.has(c.user_flashcard_id)),
    ...serverCards,
  ];

  useEffect(() => {
    // Thẻ đã có trong danh sách của máy chủ thì bỏ khỏi danh sách tạm.
    const ids = new Set(cardsQuery.data?.flatMap(p => p.items.map(c => c.user_flashcard_id)));
    setPending(cur => {
      if (!cur || cur.token !== token) return null;
      const rest = cur.cards.filter(c => !ids.has(c.user_flashcard_id));
      return rest.length === cur.cards.length ? cur : { ...cur, cards: rest };
    });
  }, [cardsQuery.data, token]);

  useEffect(() => {
    // Chỉ lưu khi có đủ cả ba phần, để bản offline không bị thiếu.
    if (!cacheKey || !token || !userQuery.data || !cardsQuery.data || !dueQuery.data) return;
    saveSnapshot({
      user: userQuery.data,
      cards: dedupeCards([
        ...cardsQuery.data.flatMap(p => p.items),
        ...(pending?.token === token ? pending.cards : []),
      ]),
      due: dueQuery.data,
      total: cardsQuery.data[0]?.total ?? 0,
      savedAt: new Date().toISOString(),
    });
  }, [cacheKey, token, userQuery.data, cardsQuery.data, dueQuery.data, pending, saveSnapshot]);

  const hasMoreCards = !usingCache && pages.at(-1)?.next_offset != null;
  /** Tải trang thẻ kế tiếp. Lần tải trước lỗi thì tải lại. */
  const loadMoreCards = async () => {
    if (!hasMoreCards || cardsQuery.isValidating) return;
    await (cardsQuery.error ? cardsQuery.mutate() : cardsQuery.setSize(cardsQuery.size + 1));
  };
  /** Tải lại hồ sơ, kho thẻ và thẻ đến hạn. */
  const reloadData = async () => {
    await Promise.all([userQuery.mutate(), cardsQuery.mutate(), dueQuery.mutate()]);
  };

  /** Đưa thẻ vừa lưu vào danh sách ngay, không gọi lại API. */
  const applyCard = async (card: Flashcard) => {
    if (!token || tokenRef.current !== token) return;
    if (!cardsQuery.data?.length) {
      setPending(cur => ({
        token,
        cards: [
          card,
          ...(cur?.token === token ? cur.cards : []).filter(
            c => c.user_flashcard_id !== card.user_flashcard_id,
          ),
        ],
      }));
    }
    await Promise.all([
      cardsQuery.mutate(
        data => {
          if (!data?.length) return data;
          const exists = data.some(p =>
            p.items.some(c => c.user_flashcard_id === card.user_flashcard_id),
          );
          return data.map((p, i) => ({
            ...p,
            items:
              !exists && i === 0
                ? [card, ...p.items]
                : p.items.map(c => (c.user_flashcard_id === card.user_flashcard_id ? card : c)),
          }));
        },
        { revalidate: false },
      ),
      dueQuery.mutate(
        data =>
          data?.map(c => (c.user_flashcard_id === card.user_flashcard_id ? { ...c, ...card } : c)),
        { revalidate: false },
      ),
    ]);
  };

  /** Cập nhật lịch ôn theo kết quả chấm và bỏ thẻ khỏi danh sách đến hạn, không gọi lại API. */
  const applyReview = async (res: SubmitReviewResponse) => {
    setPending(cur =>
      cur?.token === token ? { ...cur, cards: applyReviewToCards(cur.cards, res) } : cur,
    );
    await Promise.all([
      cardsQuery.mutate(
        data => data?.map(p => ({ ...p, items: applyReviewToCards(p.items, res) })),
        { revalidate: false },
      ),
      dueQuery.mutate(
        data => data?.filter(c => c.user_flashcard_id !== res.user_flashcard_id),
        { revalidate: false },
      ),
    ]);
  };
  reviewHandler.current = applyReview;

  /**
   * Xóa thẻ trên máy chủ, sau đó xóa khỏi danh sách, bản lưu và âm thanh trên máy.
   * Máy chủ không xóa được thì ném lỗi và giữ nguyên dữ liệu.
   */
  const removeCard = useCallback(
    async (cardId: string) => {
      if (!token) return;
      const reqToken = token;
      try {
        await deleteFlashcard(token, cardId);
      } catch (cause) {
        if (tokenRef.current === reqToken && cause instanceof ApiError && cause.status === 401) {
          await onUnauthorized();
        }
        throw cause;
      }
      if (tokenRef.current !== reqToken) return;
      setPending(cur =>
        cur?.token === reqToken
          ? { ...cur, cards: cur.cards.filter(c => c.user_flashcard_id !== cardId) }
          : cur,
      );
      await Promise.all([
        cardsQuery.mutate(
          data =>
            data?.map(p => ({
              ...p,
              total: Math.max(0, p.total - 1),
              items: p.items.filter(c => c.user_flashcard_id !== cardId),
            })),
          { revalidate: false },
        ),
        dueQuery.mutate(
          data => data?.filter(c => c.user_flashcard_id !== cardId),
          { revalidate: false },
        ),
        removeOfflineCard(cardId),
        clearCachedCardAudio(cardId),
      ]);
    },
    [token, onUnauthorized, cardsQuery, dueQuery, removeOfflineCard],
  );

  // Thẻ đã chấm nhưng chưa gửi thì không hiện lại trong danh sách đến hạn.
  const queuedIds = new Set(offline.queue.map(q => q.cardId));
  return {
    usingCache,
    savedAt: snap?.savedAt ?? null,
    cachedCount: snap?.cards.length ?? 0,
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
    loadingMoreCards: cardsQuery.isValidating,
    loadMoreCards,
    applyReview,
    applyCard,
    removeCard,
    dataError:
      err && (!snap || authErr)
        ? errorMessage(
            err,
            pickText('Unable to load learning data.', 'Không thể tải dữ liệu học tập.', locale),
          )
        : null,
    due: (dueQuery.data ?? snap?.due ?? []).filter(c => !queuedIds.has(c.user_flashcard_id)),
    loadingData:
      !snap &&
      (userQuery.isLoading ||
        cardsQuery.isLoading ||
        dueQuery.isLoading ||
        (!!cacheKey && !offline.ready)),
    reloadCards: cardsQuery.mutate,
    reloadData,
    reloadDue: dueQuery.mutate,
    reloadUser: userQuery.mutate,
    user: token ? userQuery.data ?? snap?.user ?? null : null,
  };
}
