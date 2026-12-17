import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState } from 'react-native';
import type { SubmitReviewResponse } from '@/api/contracts';
import { pickText, useI18n } from '@/i18n';
import {
  loadLearning,
  MAX_PENDING_REVIEWS,
  updateLearning,
  type LearningSnapshot,
  type OfflineData,
} from '@/services/offline/storage';
import { syncLearning } from '@/services/offline/sync';
import { decodeJwtSub, errorMessage } from '@/utils/common';

export function useOfflineLearning({
  sessionKey,
  token,
  onReview,
  onUnauthorized,
}: {
  sessionKey: string | null;
  token: string | null;
  onReview: (result: SubmitReviewResponse) => Promise<void>;
  onUnauthorized: () => Promise<unknown>;
}) {
  const { locale } = useI18n();
  const latest = useRef({ sessionKey, token, onReview, onUnauthorized });
  latest.current = { sessionKey, token, onReview, onUnauthorized };
  const [stored, setStored] = useState<{ key: string | null; data: OfflineData | null }>({
    key: null,
    data: null,
  });
  const [loadedKey, setLoadedKey] = useState<string | null>(null);
  const [syncing, setSyncing] = useState(false);
  const [syncError, setSyncError] = useState<string | null>(null);
  const [storageFault, setStorageFault] = useState<'read' | 'write' | null>(null);
  const mounted = useRef(true);
  const data = stored.key === sessionKey ? stored.data : null;

  const isCurrentSession = useCallback(
    () =>
      mounted.current &&
      latest.current.sessionKey === sessionKey &&
      latest.current.token === token,
    [sessionKey, token],
  );

  const accept = useCallback(
    (val: OfflineData | null) => {
      if (!isCurrentSession()) return;
      setStored(cur =>
        cur.key === sessionKey && (cur.data?.revision ?? -1) > (val?.revision ?? -1)
          ? cur
          : { key: sessionKey, data: val },
      );
    },
    [sessionKey, isCurrentSession],
  );

  useEffect(() => {
    let active = true;
    mounted.current = true;
    setStored({ key: sessionKey, data: null });
    setSyncError(null);
    setSyncing(false);
    setStorageFault(null);
    if (!sessionKey || !token) {
      setLoadedKey(null);
      return;
    }
    (async () => {
      try {
        const val = await loadLearning(sessionKey);
        if (active) accept(val);
      } catch {
        if (active) setStorageFault('read');
      } finally {
        if (active) setLoadedKey(sessionKey);
      }
    })();
    return () => {
      active = false;
      mounted.current = false;
    };
  }, [sessionKey, token, accept]);

  const persist = useCallback(
    async (change: (cur: OfflineData) => OfflineData) => {
      if (!sessionKey || !token || !isCurrentSession()) {
        throw new Error(
          pickText('Please sign in again to save your review.', 'Cần đăng nhập lại để lưu lượt ôn.'),
        );
      }
      const res = await updateLearning(sessionKey, change);
      accept(res);
      if (isCurrentSession()) setStorageFault(null);
      return res;
    },
    [sessionKey, token, isCurrentSession, accept],
  );

  const flush = useCallback(async () => {
    if (!sessionKey || !token) return;
    setSyncing(true);
    setSyncError(null);
    try {
      await syncLearning({
        sessionKey,
        token,
        isCurrent: isCurrentSession,
        onReview: res => latest.current.onReview(res),
        onUnauthorized: () => latest.current.onUnauthorized(),
        onChange: val => isCurrentSession() && accept(val),
      });
    } catch (cause) {
      if (isCurrentSession()) {
        setSyncError(
          errorMessage(
            cause,
            pickText(
              'Reviews remain saved on this device. Try syncing again when online.',
              'Lượt ôn vẫn được giữ trên máy. Thử đồng bộ lại khi có mạng.',
            ),
          ),
        );
      }
    } finally {
      if (isCurrentSession()) setSyncing(false);
    }
  }, [sessionKey, token, isCurrentSession, accept]);

  const enqueue = useCallback(
    async (cardId: string, quality: number, reviewId: string) => {
      if (!Number.isInteger(quality) || quality < 0 || quality > 5) {
        throw new Error(pickText('Invalid memory rating.', 'Mức nhớ không hợp lệ.'));
      }
      await persist(cur => {
        const hit = cur.queue.find(q => q.reviewId === reviewId || q.cardId === cardId);
        if (hit) {
          if (hit.reviewId !== reviewId || hit.cardId !== cardId || hit.quality !== quality) {
            throw new Error(
              pickText(
                'This word already has a pending review score waiting to sync.',
                'Từ này đã có điểm ôn đang chờ đồng bộ.',
              ),
            );
          }
          return cur;
        }
        if (cur.queue.length >= MAX_PENDING_REVIEWS) {
          throw new Error(
            pickText(
              'Offline review queue is full. Please sync before continuing.',
              'Bản lưu lượt ôn đã đầy. Đồng bộ trước khi học tiếp.',
            ),
          );
        }
        const term = [...(cur.snapshot?.cards ?? []), ...(cur.snapshot?.due ?? [])].find(
          c => c.user_flashcard_id === cardId,
        )?.keyword;
        const ownerId =
          cur.userId ?? cur.snapshot?.user.id ?? decodeJwtSub(latest.current.token) ?? undefined;
        return {
          ...cur,
          ...(ownerId ? { userId: ownerId } : {}),
          queue: [
            ...cur.queue,
            { cardId, quality, reviewId, term, createdAt: new Date().toISOString() },
          ],
        };
      });
      flush();
    },
    [persist, flush],
  );

  const saveSnapshot = useCallback(
    async (snapshot: LearningSnapshot) => {
      try {
        await persist(cur => ({ ...cur, snapshot }));
      } catch {
        if (mounted.current && latest.current.sessionKey === sessionKey) {
          setStorageFault('write');
        }
      }
    },
    [persist, sessionKey],
  );

  const retry = useCallback(async () => {
    if (!sessionKey || !token) return;
    await persist(cur => ({ ...cur, queue: cur.queue.map(q => ({ ...q, error: undefined })) }));
    await flush();
  }, [sessionKey, token, persist, flush]);

  const discard = useCallback(
    async (reviewId: string) => {
      await persist(cur => ({ ...cur, queue: cur.queue.filter(q => q.reviewId !== reviewId) }));
    },
    [persist],
  );

  const removeCard = useCallback(
    async (cardId: string) => {
      if (!sessionKey || !token) return;
      await persist(cur => ({
        ...cur,
        queue: cur.queue.filter(q => q.cardId !== cardId),
        snapshot: cur.snapshot && {
          ...cur.snapshot,
          total: Math.max(0, cur.snapshot.total - 1),
          cards: cur.snapshot.cards.filter(c => c.user_flashcard_id !== cardId),
          due: cur.snapshot.due.filter(c => c.user_flashcard_id !== cardId),
        },
      })).catch(() => {});
    },
    [persist, sessionKey, token],
  );

  const pendingCount = data?.queue.filter(q => !q.error).length ?? 0;
  useEffect(() => {
    if (!pendingCount) return;
    let timer: ReturnType<typeof setInterval> | undefined;
    const resume = (state: string) => {
      clearInterval(timer);
      if (state !== 'active') return;
      flush();
      timer = setInterval(flush, 30_000);
    };
    const init =
      typeof AppState.currentState === 'string' && AppState.currentState !== 'unknown'
        ? AppState.currentState
        : 'active';
    resume(init);
    const sub = AppState.addEventListener('change', resume);
    return () => {
      clearInterval(timer);
      sub.remove();
    };
  }, [pendingCount, flush]);

  const storageError =
    storageFault === 'read'
      ? pickText(
          'Could not read offline data on this device. Connect to the internet to reload.',
          'Chưa đọc được bản lưu trên máy. Kết nối mạng để tải lại.',
          locale,
        )
      : storageFault === 'write'
      ? pickText(
          'Could not save vocabulary on this device. New cards require internet to reopen.',
          'Chưa lưu được kho từ trên máy. Các thẻ mới cần mạng để mở lại.',
          locale,
        )
      : null;

  return {
    snapshot: data?.snapshot ?? null,
    queue: data?.queue ?? [],
    // Phiên hết hạn vẫn giữ sessionKey nhưng không nạp bản lưu, nên không được chờ.
    ready: !sessionKey || !token || loadedKey === sessionKey,
    syncing,
    syncError,
    storageError,
    enqueue,
    saveSnapshot,
    retry,
    discard,
    removeCard,
  };
}
