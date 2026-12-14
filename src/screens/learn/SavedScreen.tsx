import { useState, type ReactNode } from 'react';
import { Pressable, Text, TextInput, View } from 'react-native';
import { Search, X } from 'lucide-react-native';
import { ChoiceChip } from '@/components/ChoiceChip';
import { EmptyState } from '@/components/EmptyState';
import { PrimaryButton } from '@/components/PrimaryButton';
import { ScreenTitle } from '@/components/ScreenTitle';
import { WordGrid } from '@/components/WordGrid';
import { useI18n } from '@/i18n';
import type { SavedSearch, ScreenProps } from '@/types/screen';
import { useSavedCards } from './hooks/useSavedCards';
import { useStyles } from './styles/styles';

type SearchOptions = Pick<SavedSearch, 'query' | 'filter'> & {
  autoFocus?: boolean;
};
const ALL: SearchOptions = { query: '', filter: 'all' };

export function SavedScreen(props: ScreenProps) {
  const { saved } = useI18n().strings;
  return (
    <>
      <ScreenTitle title={saved.screenTitle} />
      {props.user || props.token ? (
        <Library {...props} />
      ) : (
        <EmptyState
          title={saved.emptyGuestTitle}
          description={saved.emptyGuestDescription}
          action={saved.loginAction}
          onPress={() => props.navigate('auth')}
        />
      )}
    </>
  );
}

function Library(props: ScreenProps) {
  const { styles } = useStyles();
  const { saved } = useI18n().strings;
  const { token, navigate, openWord } = props;
  const [search, setSearch] = useState<SearchOptions | undefined>(
    props.savedSearch,
  );
  const { query, filter } = search ?? ALL;
  const {
    words,
    searching,
    total,
    error,
    loading,
    hasMore,
    loadingMore,
    retry,
    loadMore,
  } = useSavedCards(props, query, filter);

  const failure = error ? (
    <EmptyState
      title={saved.loadErrorTitle}
      description={error}
      action={saved.retryAction}
      onPress={retry}
    />
  ) : null;
  if (!props.user || (!searching && !words.length && !hasMore)) {
    if (loading) return <Text style={styles.hint}>{saved.loadingLibrary}</Text>;
    if (failure) return failure;
    return (
      <EmptyState
        title={saved.noCardsTitle}
        description={saved.noCardsDescription}
        action={saved.startScanAction}
        onPress={() => navigate('camera')}
      />
    );
  }

  const caption = searching
    ? hasMore
      ? saved.matchingLoaded(words.length)
      : saved.matchingCount(total)
    : words.length < total
    ? saved.loadedProgress(words.length, total)
    : saved.countText(total);

  return (
    <>
      <SearchControls search={search} onChange={setSearch} />
      {(words.length > 0 || loading) && (
        <View style={styles.libraryTop}>
          <Text accessibilityLiveRegion="polite" style={styles.listCaption}>
            {loading
              ? searching
                ? saved.findingMore
                : saved.syncingLibrary
              : caption}
          </Text>
          {!search && words.length > 0 && (
            <LibraryAction
              label={saved.practiceLibrary}
              onPress={() => navigate('review')}
            />
          )}
        </View>
      )}
      {words.length > 0 && (
        <WordGrid
          words={words}
          token={token}
          onOpen={word => openWord(word.id, search && { query, filter, word })}
        />
      )}
      {!words.length &&
        !loading &&
        !hasMore &&
        (failure ?? (
          <EmptyState
            title={saved.noMatchTitle}
            description={saved.noMatchDescription}
            action={saved.clearSearchAndFilters}
            onPress={() => setSearch(ALL)}
          />
        ))}
      {!!error && words.length > 0 && (
        <View style={styles.actionTop20}>
          <Text style={styles.hint}>
            {searching ? saved.moreError : saved.syncWarning}
          </Text>
          <PrimaryButton
            label={searching ? saved.retryAction : saved.reloadLibrary}
            variant="secondary"
            onPress={retry}
          />
        </View>
      )}
      {!error && hasMore && (
        <PrimaryButton
          label={loadingMore ? saved.loadingMore : saved.viewMore}
          disabled={loadingMore}
          variant="secondary"
          onPress={loadMore}
          style={styles.actionTop20}
        />
      )}
    </>
  );
}

function SearchControls({
  search,
  onChange,
}: {
  search?: SearchOptions;
  onChange: (value?: SearchOptions) => void;
}) {
  const { styles, colors } = useStyles();
  const { saved, common } = useI18n().strings;
  if (!search)
    return (
      <PrimaryButton
        label={saved.openSearch}
        icon={Search}
        iconPosition="left"
        variant="secondary"
        onPress={() => onChange({ ...ALL, autoFocus: true })}
      />
    );
  const { query, filter } = search;
  const filters = [
    ['all', saved.filterAll],
    ['new', saved.filterNew],
    ['reviewed', saved.filterReviewed],
  ] as const;

  return (
    <>
      <View style={styles.searchRow}>
        <View style={styles.search}>
          <Search size={20} color={colors.muted} />
          <TextInput
            accessibilityLabel={saved.searchAccessibility}
            placeholder={saved.searchPlaceholder}
            placeholderTextColor={colors.muted}
            value={query}
            onChangeText={value => onChange({ ...search, query: value })}
            autoFocus={search.autoFocus}
            maxLength={100}
            returnKeyType="search"
            style={styles.searchInput}
            autoCapitalize="none"
            autoCorrect={false}
          />
          {!!query && (
            <LibraryAction
              label={saved.clearSearch}
              onPress={() => onChange({ ...search, query: '' })}
              icon={<X size={19} color={colors.primaryText} />}
            />
          )}
        </View>
        <LibraryAction
          label={saved.closeSearch}
          onPress={() => onChange(undefined)}
          text={common.close}
        />
      </View>
      <View style={styles.filters}>
        {filters.map(([id, label]) => (
          <ChoiceChip
            key={id}
            label={label}
            selected={filter === id}
            onPress={() => onChange({ ...search, filter: id })}
          />
        ))}
      </View>
    </>
  );
}

function LibraryAction({
  label,
  text = label,
  icon,
  onPress,
}: {
  label: string;
  text?: string;
  icon?: ReactNode;
  onPress: () => void;
}) {
  const { styles } = useStyles();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      style={({ pressed }) => [styles.searchAction, pressed && styles.pressed]}
    >
      {icon ?? <Text style={styles.searchActionText}>{text}</Text>}
    </Pressable>
  );
}
