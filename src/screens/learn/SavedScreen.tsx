import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import { Search, X } from 'lucide-react-native';
import { ApiError } from '@/api/client/ApiError';
import type { Flashcard } from '@/api/contracts';
import {
  listFlashcards,
  type FlashcardFilter,
} from '@/api/endpoints/listFlashcards';
import { cardWord } from '@/api/mappers/cardWord';
import { EmptyState } from '@/components/EmptyState';
import { PrimaryButton } from '@/components/PrimaryButton';
import { ScreenTitle } from '@/components/ScreenTitle';
import { WordGrid } from '@/components/WordGrid';
import { useI18n } from '@/i18n';
import type { ScreenProps } from '@/types/screen';
import { errorMessage } from '@/utils/errorMessage';
import { useStyles } from './styles/styles';

type SearchState = {
  items: Flashcard[];
  total: number;
  nextOffset: number | null;
  loading: boolean;
  loadingMore: boolean;
  error: string | null;
};

const EMPTY_SEARCH: SearchState = {
  items: [],
  total: 0,
  nextOffset: null,
  loading: false,
  loadingMore: false,
  error: null,
};

export function SavedScreen({
  navigate,
  token,
  offline,
  totalSaved,
  hasMoreCards,
  loadingMoreCards,
  loadMoreCards,
  cards,
  user,
  loadingData,
  openWord,
  dataError,
  reloadData,
  onUnauthorized,
}: ScreenProps) {
  const { styles, colors } = useStyles();
  const { strings } = useI18n();
  const [searchOpen, setSearchOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [debouncedQuery, setDebouncedQuery] = useState('');
  const [filter, setFilter] = useState<FlashcardFilter>('all');
  const [searchState, setSearchState] = useState<SearchState>(EMPTY_SEARCH);
  const requestIdRef = useRef(0);
  const unauthorizedRef = useRef(onUnauthorized);
  unauthorizedRef.current = onUnauthorized;

  const trimmedQuery = query.trim();
  const searching = !!trimmedQuery || filter !== 'all';
  const serverSearchEnabled = !offline && !!token;
  const activeServerSearch = serverSearchEnabled && searching;
  const isDebouncing = activeServerSearch && trimmedQuery !== debouncedQuery;

  const filters = [
    { id: 'all' as const, label: strings.saved.filterAll },
    { id: 'new' as const, label: strings.saved.filterNew },
    { id: 'reviewed' as const, label: strings.saved.filterReviewed },
  ];

  useEffect(() => {
    if (!trimmedQuery || !serverSearchEnabled) {
      setDebouncedQuery(trimmedQuery);
      return;
    }
    const timer = setTimeout(() => {
      setDebouncedQuery(trimmedQuery);
    }, 250);
    return () => clearTimeout(timer);
  }, [trimmedQuery, serverSearchEnabled]);

  const fetchServerSearch = useCallback(
    async (authToken: string, q: string, activeFilter: FlashcardFilter) => {
      const requestId = ++requestIdRef.current;
      setSearchState({
        items: [],
        total: 0,
        nextOffset: null,
        loading: true,
        loadingMore: false,
        error: null,
      });
      try {
        const page = await listFlashcards(authToken, 0, {
          q,
          filter: activeFilter,
        });
        if (requestId !== requestIdRef.current) return;
        setSearchState({
          items: page.items,
          total: page.total,
          nextOffset: page.next_offset,
          loading: false,
          loadingMore: false,
          error: null,
        });
      } catch (cause) {
        if (requestId !== requestIdRef.current) return;
        if (cause instanceof ApiError && cause.status === 401) {
          unauthorizedRef.current?.().catch(() => {});
        }
        setSearchState({
          items: [],
          total: 0,
          nextOffset: null,
          loading: false,
          loadingMore: false,
          error: errorMessage(cause, strings.saved.loadErrorTitle),
        });
      }
    },
    [strings.saved.loadErrorTitle],
  );

  useEffect(() => {
    if (!serverSearchEnabled || (!debouncedQuery && filter === 'all')) {
      requestIdRef.current += 1;
      setSearchState(EMPTY_SEARCH);
      return;
    }
    fetchServerSearch(token!, debouncedQuery, filter);
    return () => {
      requestIdRef.current += 1;
    };
  }, [serverSearchEnabled, token, debouncedQuery, filter, fetchServerSearch]);

  const loadMoreSearch = async () => {
    if (
      !activeServerSearch ||
      !token ||
      searchState.nextOffset === null ||
      searchState.loading ||
      searchState.loadingMore
    )
      return;
    const requestId = requestIdRef.current;
    setSearchState(current => ({ ...current, loadingMore: true, error: null }));
    try {
      const page = await listFlashcards(token, searchState.nextOffset, {
        q: debouncedQuery,
        filter,
      });
      if (requestId !== requestIdRef.current) return;
      setSearchState(current => {
        const merged = [
          ...new Map(
            [...current.items, ...page.items].map(card => [
              card.user_flashcard_id,
              card,
            ]),
          ).values(),
        ];
        return {
          items: merged,
          total: page.total,
          nextOffset: page.next_offset,
          loading: false,
          loadingMore: false,
          error: null,
        };
      });
    } catch (cause) {
      if (requestId !== requestIdRef.current) return;
      if (cause instanceof ApiError && cause.status === 401) {
        unauthorizedRef.current?.().catch(() => {});
      }
      setSearchState(current => ({
        ...current,
        loadingMore: false,
        error: errorMessage(cause, strings.saved.loadErrorTitle),
      }));
    }
  };

  const cardsById = useMemo(
    () => new Map(cards.map(card => [card.user_flashcard_id, card])),
    [cards],
  );

  const normalizedQuery = trimmedQuery.toLocaleLowerCase();
  const words = useMemo(() => {
    if (activeServerSearch) {
      if (isDebouncing) return [];
      return searchState.items
        .map(item => cardsById.get(item.user_flashcard_id) ?? item)
        .map(cardWord);
    }
    return cards
      .filter(card => {
        if (
          !`${card.keyword} ${card.meaning_vi}`
            .toLocaleLowerCase()
            .includes(normalizedQuery)
        )
          return false;
        if (filter === 'new') return card.repetitions === 0;
        if (filter === 'reviewed') return card.repetitions > 0;
        return true;
      })
      .map(cardWord);
  }, [
    activeServerSearch,
    isDebouncing,
    searchState.items,
    cardsById,
    cards,
    normalizedQuery,
    filter,
  ]);

  const resetFilters = () => {
    setQuery('');
    setDebouncedQuery('');
    setFilter('all');
  };

  const searchingBusy =
    activeServerSearch && (isDebouncing || searchState.loading);
  const effectiveError = activeServerSearch ? searchState.error : dataError;
  const effectiveHasMore = activeServerSearch
    ? !isDebouncing && searchState.nextOffset !== null
    : hasMoreCards;
  const effectiveLoadingMore = activeServerSearch
    ? searchState.loadingMore
    : loadingMoreCards;
  const handleLoadMore = () =>
    activeServerSearch ? loadMoreSearch() : loadMoreCards();
  const handleRetry = () =>
    activeServerSearch && token
      ? fetchServerSearch(token, debouncedQuery, filter)
      : reloadData().catch(() => {});

  return (
    <>
      <ScreenTitle
        title={strings.saved.screenTitle}
        subtitle={
          user
            ? strings.saved.userSubtitle
            : strings.saved.guestSubtitle
        }
      />
      {!user ? (
        <EmptyState
          title={strings.saved.emptyGuestTitle}
          description={strings.saved.emptyGuestDescription}
          action={strings.saved.loginAction}
          onPress={() => navigate('auth')}
        />
      ) : (
        <>
          <View style={styles.libraryTop}>
            <Text style={styles.countText}>{strings.saved.countText(totalSaved)}</Text>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={
                searchOpen ? strings.saved.closeSearch : strings.saved.openSearch
              }
              accessibilityState={{ expanded: searchOpen }}
              style={styles.clearSearch}
              onPress={() => {
                resetFilters();
                setSearchOpen(!searchOpen);
              }}
            >
              {searchOpen ? (
                <X size={22} color={colors.primaryText} />
              ) : (
                <Search size={22} color={colors.primaryText} />
              )}
            </Pressable>
          </View>
          {searchOpen && (
            <>
              <View style={styles.search}>
                <Search size={20} color={colors.muted} />
                <TextInput
                  accessibilityLabel={strings.saved.searchAccessibility}
                  placeholder={strings.saved.searchPlaceholder}
                  placeholderTextColor={colors.muted}
                  value={query}
                  onChangeText={setQuery}
                  maxLength={100}
                  returnKeyType="search"
                  style={styles.searchInput}
                  autoCapitalize="none"
                  autoCorrect={false}
                />
                {!!query && (
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={strings.saved.clearSearch}
                    onPress={() => {
                      setQuery('');
                      setDebouncedQuery('');
                    }}
                    style={styles.clearSearch}
                  >
                    <X size={18} color={colors.muted} />
                  </Pressable>
                )}
              </View>
              {(cards.length > 0 || totalSaved > 0 || filter !== 'all') && (
                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  contentContainerStyle={styles.filters}
                >
                  {filters.map(item => (
                    <Pressable
                      key={item.id}
                      accessibilityRole="button"
                      accessibilityState={{ selected: filter === item.id }}
                      onPress={() => setFilter(item.id)}
                      style={[
                        styles.filter,
                        filter === item.id && styles.filterActive,
                      ]}
                    >
                      <Text
                        style={[
                          styles.filterText,
                          filter === item.id && styles.filterTextActive,
                        ]}
                      >
                        {item.label}
                      </Text>
                    </Pressable>
                  ))}
                </ScrollView>
              )}
            </>
          )}
          {effectiveError && words.length > 0 && (
            <View>
              <Text style={styles.hint}>
                {strings.saved.syncWarning}
              </Text>
              <PrimaryButton
                label={strings.saved.reloadLibrary}
                variant="secondary"
                onPress={() => {
                  handleRetry();
                }}
              />
            </View>
          )}
          {((!activeServerSearch && loadingData && cards.length > 0) ||
            searchingBusy) && (
            <Text accessibilityLiveRegion="polite" style={styles.hint}>
              {searchingBusy
                ? strings.saved.findingMore
                : strings.saved.syncingLibrary}
            </Text>
          )}
          {effectiveError && words.length === 0 ? (
            <EmptyState
              title={strings.saved.loadErrorTitle}
              description={effectiveError}
              onPress={() => {
                handleRetry();
              }}
              action={strings.saved.retryAction}
            />
          ) : !activeServerSearch && loadingData && cards.length === 0 ? (
            <Text style={styles.hint}>{strings.saved.loadingLibrary}</Text>
          ) : words.length ? (
            <>
              <Text style={styles.listCaption}>
                {searching
                  ? effectiveHasMore
                    ? strings.saved.matchingLoaded(words.length)
                    : strings.saved.matchingCount(
                        activeServerSearch
                          ? Math.max(searchState.total, words.length)
                          : words.length,
                      )
                  : strings.saved.loadedProgress(
                      cards.length,
                      Math.max(totalSaved, cards.length),
                    )}
              </Text>
              <WordGrid words={words} token={token} onOpen={openWord} />
            </>
          ) : searchingBusy ? null : (
            <EmptyState
              title={
                searching ? strings.saved.noMatchTitle : strings.saved.noCardsTitle
              }
              description={
                searching
                  ? strings.saved.noMatchDescription
                  : strings.saved.noCardsDescription
              }
              onPress={searching ? resetFilters : () => navigate('camera')}
              action={searching ? strings.saved.clearSearchAndFilters : strings.saved.startScanAction}
            />
          )}
          {effectiveHasMore && (
            <PrimaryButton
              label={
                effectiveLoadingMore
                  ? strings.saved.loadingMore
                  : strings.saved.viewMore
              }
              disabled={effectiveLoadingMore}
              variant="secondary"
              onPress={() => {
                handleLoadMore().catch(() => {});
              }}
              style={styles.actionTop20}
            />
          )}
          {cards.length > 0 && (
            <PrimaryButton
              label={strings.saved.practiceLibrary}
              onPress={() => navigate('review')}
              style={styles.actionTop20}
            />
          )}
        </>
      )}
    </>
  );
}
