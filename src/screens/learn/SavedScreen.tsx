import { useState, type ReactNode } from 'react';
import { Pressable, Text, TextInput, View } from 'react-native';
import { FolderOpen, Search, X } from 'lucide-react-native';
import { ChoiceChip, EmptyState, List, ScreenTitle } from '@/components/Chrome';
import { PrimaryButton } from '@/components/PrimaryButton';
import { WordRow } from '@/components/WordRow';
import { useI18n } from '@/i18n';
import type { SavedSearch, ScreenProps } from '@/types/screen';
import { ModeRow } from './components/ModeRow';
import { useSavedCards } from './hooks/useSavedCards';
import { useStyles } from './styles/styles';

/** Nội dung ô tìm và bộ lọc. `autoFocus` để mở bàn phím ngay khi vừa bấm tìm. */
type SearchOptions = Pick<SavedSearch, 'query' | 'filter'> & { autoFocus?: boolean };
/** Không tìm gì và hiện tất cả. */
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
  const { saved, wordSets } = useI18n().strings;
  const { token, navigate, openWord } = props;
  // undefined là chưa mở ô tìm. Quay lại từ màn chi tiết thì lấy lại nội dung đang tìm.
  const [search, setSearch] = useState<SearchOptions | undefined>(props.savedSearch);
  const { query, filter } = search ?? ALL;
  // Danh sách từ, trạng thái tải và các hàm tải thêm.
  const lib = useSavedCards(props, query, filter);

  // Khối báo lỗi, null khi không có lỗi. Dùng ở hai chỗ bên dưới.
  const failure = lib.error ? (
    <EmptyState
      title={saved.loadErrorTitle}
      description={lib.error}
      action={saved.retryAction}
      onPress={lib.retry}
    />
  ) : null;

  // Kho trống (không phải do tìm không thấy): đang tải, bị lỗi hoặc chưa có thẻ.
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

  // Dòng đếm số từ, câu chữ tùy đang tìm hay không và đã tải hết chưa.
  const caption = lib.searching
    ? lib.hasMore
      ? saved.matchingLoaded(lib.words.length)
      : saved.matchingCount(lib.total)
    : lib.words.length < lib.total
    ? saved.loadedProgress(lib.words.length, lib.total)
    : saved.countText(lib.total);

  return (
    <>
      {!search && (
        <View style={styles.setsEntry}>
          <ModeRow
            icon={FolderOpen}
            title={wordSets.title}
            description={wordSets.entryHint}
            onPress={() => navigate('word-sets')}
          />
        </View>
      )}
      <SearchControls search={search} onChange={setSearch} />
      {/* Dòng đếm số từ và lối tắt sang tab Ôn tập. */}
      {(lib.words.length > 0 || lib.loading) && (
        <View style={styles.libraryTop}>
          <Text accessibilityLiveRegion="polite" style={styles.listCaption}>
            {lib.loading ? (lib.searching ? saved.findingMore : saved.loadingLibrary) : caption}
          </Text>
          {!search && lib.words.length > 0 && (
            <LibraryAction label={saved.practiceLibrary} onPress={() => navigate('review')} />
          )}
        </View>
      )}
      {/* Danh sách từ. Đang tìm thì gửi kèm nội dung tìm để quay lại đúng chỗ. */}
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
      {/* Tìm không thấy từ nào. Có lỗi thì hiện lỗi thay cho khối báo trống. */}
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
      {/* Đã có từ để xem nhưng lần tải mới nhất bị lỗi. */}
      {!!lib.error && lib.words.length > 0 && (
        <View style={styles.actionTop}>
          <Text style={styles.hint}>{lib.searching ? saved.moreError : saved.reloadWarning}</Text>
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
  // Chưa mở tìm kiếm thì chỉ hiện một nút.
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
  // Các bộ lọc: [mã gửi lên API, nhãn hiển thị].
  const filters = [
    ['all', saved.filterAll],
    ['new', saved.filterNew],
    ['reviewed', saved.filterReviewed],
  ] as const;

  return (
    <View style={styles.searchGroup}>
      {/* Ô nhập, nút xóa chữ và nút đóng tìm kiếm. */}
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
      {/* Hàng nút lọc: tất cả, từ mới, từ đã ôn. */}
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
