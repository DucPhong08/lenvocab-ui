import { useEffect, useRef, useState } from 'react';
import { BackHandler, Pressable, Text, TextInput, View } from 'react-native';
import { CheckCircle2, Circle, Search } from 'lucide-react-native';
import { MAX_WORD_SET_CARDS, type WordSetInput } from '@/api/endpoints';
import { List, TopBar } from '@/components/Chrome';
import { PrimaryButton } from '@/components/PrimaryButton';
import type { Word } from '@/data/vocabulary';
import { useI18n } from '@/i18n';
import type { ScreenProps } from '@/types/screen';
import { showAlert } from '@/utils/appAlert';
import { errorMessage } from '@/utils/common';
import { useSavedCards } from '../hooks/useSavedCards';
import { useStyles } from '../styles/styles';
import { WordSummary } from './WordSummary';

/**
 * Form tạo hoặc sửa bộ từ: đặt tên và tích chọn từ trong kho.
 * `initial` là bộ đang sửa, không có nghĩa là tạo mới. `onSave` ném lỗi thì form giữ nguyên.
 */
export function WordSetForm({
  screen,
  initial,
  onSave,
  onCancel,
}: {
  screen: ScreenProps;
  initial?: { name: string; words: Word[] };
  onSave: (input: WordSetInput) => Promise<void>;
  onCancel: () => unknown;
}) {
  const { styles, colors } = useStyles();
  const { wordSets, saved } = useI18n().strings;
  const [name, setName] = useState(initial?.name ?? '');
  const [query, setQuery] = useState('');
  const [picked, setPicked] = useState(() => new Set(initial?.words.map(w => w.id)));
  const [busy, setBusy] = useState(false);
  const busyRef = useRef(false); // khóa chống bấm lưu hai lần
  const lib = useSavedCards(screen, query, 'all');

  useEffect(() => {
    // Nút Back của Android thoát form, không rời màn hình.
    const listener = BackHandler.addEventListener('hardwareBackPress', () => {
      onCancel();
      return true;
    });
    return () => listener.remove();
  }, [onCancel]);

  // Từ đã nằm trong bộ nhưng kho chưa tải tới thì hiện lên đầu, để vẫn bỏ chọn được.
  const loaded = new Set(lib.words.map(w => w.id));
  const words = lib.searching
    ? lib.words
    : [...(initial?.words ?? []).filter(w => !loaded.has(w.id)), ...lib.words];
  const full = picked.size >= MAX_WORD_SET_CARDS;

  /** Chọn hoặc bỏ chọn một từ. */
  const toggle = (id: string) =>
    setPicked(prev => {
      const next = new Set(prev);
      if (!next.delete(id)) next.add(id);
      return next;
    });

  const save = async () => {
    if (busyRef.current) return;
    busyRef.current = true;
    setBusy(true);
    try {
      await onSave({ name: name.trim(), card_ids: [...picked] });
    } catch (err) {
      showAlert(wordSets.saveErrorTitle, errorMessage(err));
    } finally {
      busyRef.current = false;
      setBusy(false);
    }
  };

  return (
    <>
      <TopBar title={initial ? wordSets.edit : wordSets.create} onBack={onCancel} />
      <View style={styles.searchGroup}>
        <View style={styles.search}>
          <TextInput
            accessibilityLabel={wordSets.nameLabel}
            placeholder={wordSets.namePlaceholder}
            placeholderTextColor={colors.muted}
            value={name}
            onChangeText={setName}
            maxLength={40}
            style={styles.searchInput}
          />
        </View>
        {/* Nút lưu đặt trên danh sách để kho dài vẫn thấy ngay. */}
        <PrimaryButton
          label={busy ? wordSets.saving : wordSets.save(picked.size)}
          icon={null}
          disabled={busy || !name.trim()}
          onPress={save}
        />
        <View style={styles.search}>
          <Search size={20} color={colors.muted} />
          <TextInput
            accessibilityLabel={saved.searchAccessibility}
            placeholder={saved.searchPlaceholder}
            placeholderTextColor={colors.muted}
            value={query}
            onChangeText={setQuery}
            maxLength={100}
            autoCapitalize="none"
            autoCorrect={false}
            style={styles.searchInput}
          />
        </View>
      </View>
      <Text accessibilityLiveRegion="polite" style={[styles.listCaption, styles.pickCaption]}>
        {full ? wordSets.full(MAX_WORD_SET_CARDS) : wordSets.pickHint}
      </Text>
      {words.length > 0 && (
        <List>
          {words.map(word => {
            const checked = picked.has(word.id);
            const Icon = checked ? CheckCircle2 : Circle;
            return (
              <Pressable
                key={word.id}
                accessibilityRole="checkbox"
                accessibilityLabel={`${word.term}, ${word.meaning}`}
                accessibilityState={{ checked, disabled: full && !checked }}
                disabled={full && !checked}
                onPress={() => toggle(word.id)}
                style={({ pressed }) => [styles.pickRow, pressed && styles.pressed]}
              >
                <WordSummary word={word} token={screen.token} />
                <Icon size={24} color={checked ? colors.primaryText : colors.muted} />
              </Pressable>
            );
          })}
        </List>
      )}
      {/* Không có từ nào để chọn: đang tải, bị lỗi hoặc không tìm thấy. */}
      {!words.length && (
        <Text style={styles.hint}>
          {lib.loading ? saved.findingMore : lib.error ?? saved.noMatchTitle}
        </Text>
      )}
      {lib.hasMore && (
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
