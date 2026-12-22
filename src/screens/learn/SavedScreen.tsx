import { useState, type ReactNode } from 'react';
import { Pressable, Text, TextInput, View } from 'react-native';
import { Search, X } from 'lucide-react-native';
import { ChoiceChip, EmptyState, List, ScreenTitle } from '@/components/Chrome';
import { PrimaryButton } from '@/components/PrimaryButton';
import { WordRow } from '@/components/WordRow';
import { useI18n } from '@/i18n';
import type { SavedSearch, ScreenProps } from '@/types/screen';
import { useSavedCards } from './hooks/useSavedCards';
import { useStyles } from './styles/styles';

type SearchOptions = Pick<SavedSearch, 'query' | 'filter'> & { autoFocus?: boolean };
const ALL: SearchOptions = { query: '', filter: 'all' };

/** Tab Từ đã lưu. Khách thì được mời đăng nhập. */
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

/** Kho từ của người dùng, có tìm kiếm, lọc và tải thêm. */
function Library(props: ScreenProps) {
  const { styles } = useStyles();
  const { saved } = useI18n().strings;
  const { token, navigate, openWord } = props;
  const [search, setSearch] = useState<SearchOptions | undefined>(props.savedSearch);
  const { query, filter } = search ?? ALL;
  const lib = useSavedCards(props, query, filter);

  const failure = lib.error ? (
    <EmptyState
      title={saved.loadErrorTitle}
      description={lib.error}
      action={saved.retryAction}
      onPress={lib.retry}
    />
  ) : null;

  if (!props.user || (!lib.searching && !lib.words.length && !lib.hasMore)) {
    if (lib.loading) return <Text style={styles.hint}>{saved.loadingLibrary}</Text>;
    return (
      failure ?? (
        <EmptyState
          title={saved.noCardsTitle}
          description={saved.noCardsDescription}
          action={saved.startScanAction}
          onPress={() => navigate('camera')}
        />
      )
    );
  }

  const caption = lib.searching
    ? lib.hasMore
      ? saved.matchingLoaded(lib.words.length)
      : saved.matchingCount(lib.total)
    : lib.words.length < lib.total
    ? saved.loadedProgress(lib.words.length, lib.total)
    : saved.countText(lib.total);

  return (
    <>
      <SearchControls search={search} onChange={setSearch} />
      {(lib.words.length > 0 || lib.loading) && (
        <View style={styles.libraryTop}>
          <Text accessibilityLiveRegion="polite" style={styles.listCaption}>
            {lib.loading ? (lib.searching ? saved.findingMore : saved.syncingLibrary) : caption}
          </Text>
          {!search && lib.words.length > 0 && (
            <LibraryAction label={saved.practiceLibrary} onPress={() => navigate('review')} />
          )}
        </View>
      )}
      {lib.words.length > 0 && (
        <List>
          {lib.words.map(word => (
            <WordRow
              key={word.id}
              word={word}
              token={token}
              saved
              onOpen={() => openWord(word.id, search && { query, filter, word })}
            />
          ))}
        </List>
      )}
      {!lib.words.length &&
        !lib.loading &&
        !lib.hasMore &&
        (failure ?? (
          <EmptyState
            title={saved.noMatchTitle}
            description={saved.noMatchDescription}
            action={saved.clearSearchAndFilters}
            onPress={() => setSearch(ALL)}
          />
        ))}
      {!!lib.error && lib.words.length > 0 && (
        <View style={styles.actionTop}>
          <Text style={styles.hint}>{lib.searching ? saved.moreError : saved.syncWarning}</Text>
          <PrimaryButton
            label={lib.searching ? saved.retryAction : saved.reloadLibrary}
            variant="secondary"
            onPress={lib.retry}
          />
        </View>
      )}
      {!lib.error && lib.hasMore && (
        <PrimaryButton
          label={lib.loadingMore ? saved.loadingMore : saved.viewMore}
          disabled={lib.loadingMore}
          variant="secondary"
          onPress={lib.loadMore}
          style={styles.actionTop}
        />
      )}
    </>
  );
}

/** Nút mở tìm kiếm, hoặc ô nhập kèm bộ lọc khi `search` có giá trị. */
function SearchControls({
  search,
  onChange,
}: {
  search?: SearchOptions;
  onChange: (val?: SearchOptions) => void;
}) {
  const { styles, colors } = useStyles();
  const { saved, common } = useI18n().strings;
  if (!search) {
    return (
      <PrimaryButton
        label={saved.openSearch}
        icon={Search}
        iconPosition="left"
        variant="secondary"
        onPress={() => onChange({ ...ALL, autoFocus: true })}
      />
    );
  }
  const filters = [
    ['all', saved.filterAll],
    ['new', saved.filterNew],
    ['reviewed', saved.filterReviewed],
  ] as const;

  return (
    <View style={styles.searchGroup}>
      <View style={styles.searchRow}>
        <View style={styles.search}>
          <Search size={20} color={colors.muted} />
          <TextInput
            accessibilityLabel={saved.searchAccessibility}
            placeholder={saved.searchPlaceholder}
            placeholderTextColor={colors.muted}
            value={search.query}
            onChangeText={q => onChange({ ...search, query: q })}
            autoFocus={search.autoFocus}
            maxLength={100}
            returnKeyType="search"
            style={styles.searchInput}
            autoCapitalize="none"
            autoCorrect={false}
          />
          {!!search.query && (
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
            selected={search.filter === id}
            onPress={() => onChange({ ...search, filter: id })}
          />
        ))}
      </View>
    </View>
  );
}

/** Nút nhỏ dạng chữ hoặc biểu tượng trong kho từ. */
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
