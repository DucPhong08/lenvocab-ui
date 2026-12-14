import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ApiError } from '@/api/client/ApiError';
import type { FlashcardPage } from '@/api/contracts';
import {
  listFlashcards,
  type FlashcardFilter,
} from '@/api/endpoints/listFlashcards';
import { cardWord } from '@/api/mappers/cardWord';
import { useI18n } from '@/i18n';
import type { ScreenProps } from '@/types/screen';
import { errorMessage } from '@/utils/errorMessage';

const EMPTY: FlashcardPage = { items: [], total: 0, next_offset: null };

export function useSavedCards(
  props: ScreenProps,
  query: string,
  filter: FlashcardFilter,
) {
  const { cards, token, offline, onUnauthorized } = props;
  const { saved } = useI18n().strings;
  const q = query.trim();
  const searching = !!q || filter !== 'all';
  const auth = searching && !offline ? token : null;
  const [page, setPage] = useState(EMPTY);
  const [busy, setBusy] = useState(!!auth);
  const [error, setError] = useState<string | null>(null);
  const request = useRef<symbol | null>(null);

  const load = useCallback(
    async (offset: number) => {
      if (!auth || request.current) return;
      const id = Symbol();
      request.current = id;
      setBusy(true);
      setError(null);
      try {
        const result = await listFlashcards(auth, offset, { q, filter });
        if (id !== request.current) return;
        setPage(previous => ({
          ...result,
          items: offset ? [...previous.items, ...result.items] : result.items,
        }));
      } catch (cause) {
        if (id !== request.current) return;
        if (cause instanceof ApiError && cause.status === 401) {
          onUnauthorized?.().catch(() => {});
        }
        setError(errorMessage(cause, saved.loadErrorTitle));
      } finally {
        if (id === request.current) {
          request.current = null;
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
      request.current = null;
    };
  }, [auth, q, load]);

  const words = useMemo(() => {
    if (!searching) return cards.map(cardWord);
    if (auth) {
      const local = new Map(cards.map(card => [card.user_flashcard_id, card]));
      const matches = new Map(
        page.items.map(card => [card.user_flashcard_id, card]),
      );
      return Array.from(matches, ([id, card]) =>
        cardWord(local.get(id) ?? card),
      );
    }
    const term = q.toLocaleLowerCase();
    return cards
      .filter(card => {
        if (filter === 'new' && card.repetitions !== 0) return false;
        if (filter === 'reviewed' && card.repetitions <= 0) return false;
        return `${card.keyword} ${card.meaning_vi}`
          .toLocaleLowerCase()
          .includes(term);
      })
      .map(cardWord);
  }, [cards, searching, auth, page, q, filter]);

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
