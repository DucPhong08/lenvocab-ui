import { Pressable, Text, View } from 'react-native';
import { Bookmark } from 'lucide-react-native';
import type { Word } from '@/data/vocabulary';
import { useAudio } from '@/hooks/useAudio';
import { useI18n } from '@/i18n';
import { createStyles } from '@/theme';
import { CardImage } from './CardImage';
import { AudioButton } from './Chrome';

// Từ mẫu có level A1 đến C2, thẻ của người dùng có level là nhãn chữ, nhờ vậy phân biệt được.
const CEFR = /^[ABC][12]$/;

/**
 * Một dòng từ vựng trong danh sách: ảnh, nghĩa, nút nghe và nút lưu.
 * Không truyền `onSave` thì không có nút lưu.
 */
export function WordRow({
  word,
  token,
  saved,
  onOpen,
  onSave,
  disabled = false,
}: {
  word: Word;
  token?: string | null;
  saved: boolean;
  onOpen: () => void;
  onSave?: () => void;
  disabled?: boolean;
}) {
  const { styles, colors } = useStyles();
  const { play } = useAudio();
  const { strings } = useI18n();
  const isSample = CEFR.test(word.level);
  // Lịch ôn của backend tính theo ngày UTC.
  const due = !!word.nextReviewDate && word.nextReviewDate <= new Date().toISOString().slice(0, 10);
  // Nhãn bên cạnh từ: trình độ với từ mẫu, "đến hạn" với thẻ cần ôn, còn lại không có.
  const tag = isSample ? word.level : due ? strings.word.dueTag : null;

  return (
    // Từ trái sang: vùng bấm để mở chi tiết (ảnh và chữ), nút loa, nút lưu.
    <View style={styles.row}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={strings.word.openLabel(word.term, word.meaning)}
        disabled={disabled}
        accessibilityState={{ disabled }}
        onPress={onOpen}
        style={({ pressed }) => [styles.main, (pressed || disabled) && styles.dimmed]}
      >
        {/* Ảnh nhỏ của thẻ, không có ảnh thì bỏ qua. */}
        {(word.imageUrl || word.hasImage) && (
          <CardImage
            imageUrl={word.imageUrl}
            isSticker={word.imageStyle === 'sticker'}
            cardId={word.userFlashcardId}
            token={token}
            label={strings.word.photoLabel(word.term)}
            variant="thumbnail"
            fallback={(word.term.trim()[0] ?? '?').toUpperCase()}
          />
        )}
        <View style={styles.fill}>
          {/* Từ và nhãn trên cùng một dòng, nghĩa ở dòng dưới. */}
          <View style={styles.titleRow}>
            <Text style={styles.term} numberOfLines={1}>
              {word.term}
            </Text>
            {!!tag && <Text style={[styles.tag, due && !isSample && styles.tagDue]}>{tag}</Text>}
          </View>
          <Text style={styles.meaning} numberOfLines={2}>
            {isSample ? `${word.type} · ${word.meaning}` : word.meaning}
          </Text>
        </View>
      </Pressable>

      {/* Nút loa, chỉ hiện khi có âm thanh sẵn hoặc có thẻ để tải âm thanh về. */}
      {(word.audio || word.userFlashcardId) && (
        <AudioButton
          disabled={disabled}
          label={strings.word.listenLabel(word.term)}
          onPress={() => play(word.audio, word.userFlashcardId)}
        />
      )}

      {/* Nút lưu, đã lưu thì tô màu và không bấm được nữa. */}
      {onSave && (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={
            saved ? strings.word.savedLabel(word.term) : strings.word.saveLabel(word.term)
          }
          accessibilityState={{ selected: saved, disabled: saved || disabled }}
          disabled={saved || disabled}
          onPress={onSave}
          style={({ pressed }) => [styles.bookmark, pressed && styles.pressed]}
        >
          <Bookmark
            size={20}
            color={saved ? colors.primaryText : colors.muted}
            fill={saved ? colors.highlight : 'none'}
          />
        </Pressable>
      )}
    </View>
  );
}

// Style riêng của dòng từ.
const useStyles = createStyles(({ colors, font, radius, space }) => ({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingRight: space.sm,
    backgroundColor: colors.surface,
  },
  main: {
    flex: 1,
    minHeight: 64,
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    paddingVertical: space.md,
    paddingLeft: space.lg,
  },
  fill: { flex: 1 },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  term: { ...font.title, color: colors.text, flexShrink: 1 },
  tag: {
    ...font.badge,
    color: colors.primaryText,
    backgroundColor: colors.primaryTint,
    borderRadius: radius.sm,
    paddingHorizontal: 6,
    paddingVertical: 1,
    overflow: 'hidden',
  },
  tagDue: { color: colors.warning, backgroundColor: colors.warningTint },
  meaning: { ...font.description, color: colors.muted, marginTop: 2 },
  bookmark: { width: 44, height: 48, alignItems: 'center', justifyContent: 'center' },
  pressed: { opacity: 0.78 },
  dimmed: { opacity: 0.65 },
}));
