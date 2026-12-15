import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ApiError } from '@/api/client';
import type { FlashcardPage } from '@/api/contracts';
import { listFlashcards, type FlashcardFilter } from '@/api/endpoints';
import { cardWord } from '@/api/wordMappers';
import { useI18n } from '@/i18n';
import type { ScreenProps } from '@/types/screen';
import { errorMessage } from '@/utils/common';

const EMPTY: FlashcardPage = { items: [], total: 0, next_offset: null };

export function useSavedCards(props: ScreenProps, query: string, filter: FlashcardFilter) {
  const { cards, token, offline, onUnauthorized } = props;
  const {
    strings: { saved },
    locale,
  } = useI18n();
  const q = query.trim();
  const searching = !!q || filter !== 'all';
  const auth = searching && !offline ? token : null;
  const [page, setPage] = useState(EMPTY);
  const [busy, setBusy] = useState(!!auth);
  const [error, setError] = useState<string | null>(null);
  const reqRef = useRef<symbol | null>(null);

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
    setPage(EMPTY);
    setError(null);
    setBusy(!!auth);
    if (!auth) return;
    const timer = q ? setTimeout(() => load(0), 250) : undefined;
    if (!q) load(0);
    return () => {
      clearTimeout(timer);
      reqRef.current = null;
    };
  }, [auth, q, load]);

  const words = useMemo(() => {
    if (!searching) return cards.map(c => cardWord(c, locale));
    if (auth) {
      const local = new Map(cards.map(c => [c.user_flashcard_id, c]));
      const matches = new Map(page.items.map(c => [c.user_flashcard_id, c]));
      return Array.from(matches, ([id, c]) => cardWord(local.get(id) ?? c, locale));
    }
    const term = q.toLocaleLowerCase();
    return cards
      .filter(c => {
        if (filter === 'new' && c.repetitions !== 0) return false;
        if (filter === 'reviewed' && c.repetitions <= 0) return false;
        return `${c.keyword} ${c.meaning_vi}`.toLocaleLowerCase().includes(term);
      })
      .map(c => cardWord(c, locale));
  }, [cards, searching, auth, page, q, filter, locale]);

  const loadPage = () => load(page.next_offset ?? 0);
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
