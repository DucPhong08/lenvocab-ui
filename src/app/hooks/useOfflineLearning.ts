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

/**
 * Hook quản lý bản lưu trên máy và hàng đợi điểm ôn khi mất mạng.
 * Nhận `sessionKey` (null thì không lưu), token, `onReview` khi máy chủ nhận điểm, `onUnauthorized` khi 401.
 * Dùng bên trong useLearningData, màn hình không gọi trực tiếp.
 */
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
  // Giữ giá trị mới nhất cho việc bất đồng bộ, tránh dùng props của lần render cũ.
  const latest = useRef({ sessionKey, token, onReview, onUnauthorized });
  latest.current = { sessionKey, token, onReview, onUnauthorized };
  // Dữ liệu đọc từ máy, kèm mã phiên để không lẫn với phiên khác.
  const [stored, setStored] = useState<{ key: string | null; data: OfflineData | null }>({
    key: null,
    data: null,
  });
  const [loadedKey, setLoadedKey] = useState<string | null>(null); // phiên đã đọc xong bản lưu
  const [syncing, setSyncing] = useState(false); // đang gửi điểm ôn
  const [syncError, setSyncError] = useState<string | null>(null); // lỗi của lần gửi gần nhất
  const [storageFault, setStorageFault] = useState<'read' | 'write' | null>(null); // lỗi đọc hay ghi trên máy
  const mounted = useRef(true); // màn hình còn mở không
  const data = stored.key === sessionKey ? stored.data : null;

  /** Phiên lúc bắt đầu công việc có còn là phiên hiện tại không. */
  const isCurrentSession = useCallback(
    () =>
      mounted.current &&
      latest.current.sessionKey === sessionKey &&
      latest.current.token === token,
    [sessionKey, token],
  );

  /** Đưa dữ liệu mới vào state, bỏ qua bản có `revision` cũ hơn. */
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
    // Đổi phiên thì xóa trạng thái cũ rồi đọc bản lưu của phiên mới.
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

  /** Ghi thay đổi xuống máy rồi cập nhật state. Ném lỗi nếu chưa đăng nhập hoặc đã đổi phiên. */
  const persist = useCallback(
    async (change: (cur: OfflineData) => OfflineData) => {
      if (!sessionKey || !token || !isCurrentSession()) {
        throw new Error(
          pickText('Please sign in again to save your review.', 'Cần đăng nhập lại để lưu lượt ôn.'),
        );
      }
      // Đọc bản hiện tại, áp dụng `change` rồi ghi xuống máy.
      const res = await updateLearning(sessionKey, change);
      accept(res);
      if (isCurrentSession()) setStorageFault(null);
      return res;
    },
    [sessionKey, token, isCurrentSession, accept],
  );

  /** Gửi các lượt ôn đang chờ. Lỗi được đưa vào `syncError`, không ném ra ngoài. */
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

  /**
   * Ghi một lượt chấm điểm vào hàng đợi rồi đồng bộ.
   * Lưu được trên máy là xong, không chờ mạng. Lưu thất bại thì ném lỗi.
   */
  const enqueue = useCallback(
    async (cardId: string, quality: number, reviewId: string) => {
      if (!Number.isInteger(quality) || quality < 0 || quality > 5) {
        throw new Error(pickText('Invalid memory rating.', 'Mức nhớ không hợp lệ.'));
      }
      await persist(cur => {
        // Tìm lượt đang chờ có cùng mã lượt ôn hoặc cùng thẻ.
        const hit = cur.queue.find(q => q.reviewId === reviewId || q.cardId === cardId);
        // Gửi lại đúng lượt cũ thì bỏ qua. Thẻ đang có lượt chờ khác thì báo lỗi.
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
        // Giới hạn số lượt chờ để file trên máy không lớn mãi.
        if (cur.queue.length >= MAX_PENDING_REVIEWS) {
          throw new Error(
            pickText(
              'Offline review queue is full. Please sync before continuing.',
              'Bản lưu lượt ôn đã đầy. Đồng bộ trước khi học tiếp.',
            ),
          );
        }
        // Lưu kèm chữ của từ để màn đồng bộ hiện được tên.
        const term = [...(cur.snapshot?.cards ?? []), ...(cur.snapshot?.due ?? [])].find(
          c => c.user_flashcard_id === cardId,
        )?.keyword;
        // Ghi lại chủ của dữ liệu, để lần đăng nhập sau biết có cùng tài khoản không.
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
      // Không await để người học sang thẻ kế tiếp ngay.
      flush();
    },
    [persist, flush],
  );

  /** Lưu bản chụp dữ liệu học. Lỗi được đưa vào `storageError`. */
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

  /** Bỏ đánh dấu lỗi của mọi lượt chờ rồi gửi lại. */
  const retry = useCallback(async () => {
    if (!sessionKey || !token) return;
    await persist(cur => ({ ...cur, queue: cur.queue.map(q => ({ ...q, error: undefined })) }));
    await flush();
  }, [sessionKey, token, persist, flush]);

  /** Bỏ một lượt chờ, điểm đó sẽ không được gửi. */
  const discard = useCallback(
    async (reviewId: string) => {
      await persist(cur => ({ ...cur, queue: cur.queue.filter(q => q.reviewId !== reviewId) }));
    },
    [persist],
  );

  /** Xóa thẻ khỏi bản lưu, kèm lượt ôn đang chờ của thẻ đó. */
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
    // Còn lượt chờ thì gửi lại mỗi 30 giây, chỉ khi app đang mở.
    if (!pendingCount) return;
    let timer: ReturnType<typeof setInterval> | undefined;
    // Chạy mỗi khi app chuyển giữa đang mở và chạy nền.
    const resume = (state: string) => {
      clearInterval(timer);
      if (state !== 'active') return;
      flush();
      timer = setInterval(flush, 30_000);
    };
    // Lúc mới mở, hệ thống có thể chưa báo trạng thái, khi đó coi như app đang mở.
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

  // Đổi loại lỗi thành câu hiển thị theo ngôn ngữ hiện tại.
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
    flush,
    saveSnapshot,
    retry,
    discard,
    removeCard,
  };
}
