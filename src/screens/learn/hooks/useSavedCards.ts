import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ApiError } from '@/api/client';
import type { FlashcardPage } from '@/api/contracts';
import { listFlashcards, type FlashcardFilter } from '@/api/endpoints';
import { cardWord } from '@/api/wordMappers';
import { useI18n } from '@/i18n';
import type { ScreenProps } from '@/types/screen';
import { errorMessage } from '@/utils/common';

/** Trang rỗng, dùng khi bắt đầu một lần tìm mới. */
const EMPTY: FlashcardPage = { items: [], total: 0, next_offset: null };

/**
 * Hook dữ liệu cho kho từ đã lưu, có tìm kiếm và lọc.
 * Không tìm thì dùng thẻ trong props, tìm khi có mạng thì hỏi máy chủ, offline thì lọc thẻ trên máy.
 * Cách dùng: const lib = useSavedCards(props, query, filter); lib.words; lib.loadMore();
 */
export function useSavedCards(props: ScreenProps, query: string, filter: FlashcardFilter) {
  const { cards, token, offline, onUnauthorized } = props;
  const {
    strings: { saved },
    locale,
  } = useI18n();
  const q = query.trim();
  const searching = !!q || filter !== 'all'; // đang tìm theo chữ hoặc đang lọc
  // Khác null nghĩa là đang tìm trên máy chủ.
  const auth = searching && !offline ? token : null;
  const [page, setPage] = useState(EMPTY); // kết quả tìm từ máy chủ
  const [busy, setBusy] = useState(!!auth); // đang gọi API tìm kiếm
  const [error, setError] = useState<string | null>(null); // lỗi của lần tìm gần nhất
  // Yêu cầu đang chạy. Kết quả của yêu cầu đã bị thay thế sẽ bị bỏ.
  const reqRef = useRef<symbol | null>(null);

  /** Tải một trang kết quả tìm kiếm. `offset` bằng 0 là tìm mới, lớn hơn 0 là nối thêm. */
  const load = useCallback(
    async (offset: number) => {
      if (!auth || reqRef.current) return;
      const id = Symbol();
      reqRef.current = id;
      setBusy(true);
      setError(null);
      try {
        const res = await listFlashcards(auth, offset, { q, filter });
        if (id !== reqRef.current) return;
        setPage(prev => ({ ...res, items: offset ? [...prev.items, ...res.items] : res.items }));
      } catch (cause) {
        if (id !== reqRef.current) return;
        if (cause instanceof ApiError && cause.status === 401) onUnauthorized?.().catch(() => {});
        setError(errorMessage(cause, saved.loadErrorTitle));
      } finally {
        if (id === reqRef.current) {
          reqRef.current = null;
          setBusy(false);
        }
      }
    },
    [auth, q, filter, onUnauthorized, saved.loadErrorTitle],
  );

  useEffect(() => {
    // Đổi chữ tìm hoặc bộ lọc thì xóa kết quả cũ rồi tìm lại từ đầu.
    setPage(EMPTY);
    setError(null);
    setBusy(!!auth);
    if (!auth) return;
    // Ngừng gõ 250 ms mới tìm, để không gọi API theo từng chữ.
    const timer = q ? setTimeout(() => load(0), 250) : undefined;
    if (!q) load(0);
    return () => {
      clearTimeout(timer);
      reqRef.current = null;
    };
  }, [auth, q, load]);

  // Danh sách để hiển thị. useMemo giúp không tính lại khi không có gì đổi.
  const words = useMemo(() => {
    if (!searching) return cards.map(c => cardWord(c, locale));
    if (auth) {
      // Ưu tiên thẻ trên máy vì có thể mới hơn kết quả tìm kiếm, ví dụ vừa ôn hoặc vừa đổi ảnh.
      const local = new Map(cards.map(c => [c.user_flashcard_id, c]));
      const matches = new Map(page.items.map(c => [c.user_flashcard_id, c]));
      return Array.from(matches, ([id, c]) => cardWord(local.get(id) ?? c, locale));
    }
    // Đang offline: tự lọc các thẻ có trên máy theo từ hoặc nghĩa.
    const term = q.toLocaleLowerCase();
    return cards
      .filter(c => {
        if (filter === 'new' && c.repetitions !== 0) return false;
        if (filter === 'reviewed' && c.repetitions <= 0) return false;
        return `${c.keyword} ${c.meaning_vi}`.toLocaleLowerCase().includes(term);
      })
      .map(c => cardWord(c, locale));
  }, [cards, searching, auth, page, q, filter, locale]);

  // Tải trang kế tiếp, hoặc tìm lại từ đầu nếu chưa có trang nào.
  const loadPage = () => load(page.next_offset ?? 0);
  // Đang tìm trên máy chủ (`auth` có giá trị) thì dùng trạng thái của hook này, còn lại dùng của props.
  return {
    words,
    searching,
    total: Math.max(words.length, searching ? page.total : props.totalSaved),
    error: auth ? error : props.dataError,
    loading: auth ? busy && !words.length : props.loadingData,
    hasMore: auth ? page.next_offset !== null : props.hasMoreCards,
    loadingMore: auth ? busy && !!words.length : props.loadingMoreCards,
    retry: auth ? loadPage : () => props.reloadData().catch(() => {}),
    loadMore: auth ? loadPage : () => props.loadMoreCards().catch(() => {}),
  };
}
