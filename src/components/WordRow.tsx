import { Pressable, Text, View } from 'react-native';
import { Bookmark, ChevronRight } from 'lucide-react-native';
import type { Word } from '@/data/vocabulary';
import { useAudio } from '@/hooks/useAudio';
import { useI18n } from '@/i18n';
import { CardImage } from './CardImage';
import { AudioButton, useChromeStyles } from './Chrome';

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
  const { styles, colors } = useChromeStyles();
  const { play } = useAudio();
  const { strings } = useI18n();
  const initial = (word.term.trim()[0] ?? '?').toUpperCase();

  return (
    <View style={styles.wordRow}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={strings.word.openLabel(word.term, word.meaning)}
        disabled={disabled}
        accessibilityState={{ disabled }}
        onPress={onOpen}
        style={({ pressed }) => [styles.wordMain, (pressed || disabled) && styles.pressedCard]}
      >
        {word.imageUrl || word.hasImage ? (
          <CardImage
            imageUrl={word.imageUrl}
            isSticker={word.imageStyle === 'sticker'}
            cardId={word.userFlashcardId}
            token={token}
            label={strings.word.photoLabel(word.term)}
            variant="thumbnail"
            fallback={initial}
          />
        ) : (
          <View style={styles.wordInitial}>
            <Text style={styles.wordInitialText}>{initial}</Text>
          </View>
        )}
        <View style={styles.fill}>
          <Text style={styles.wordTerm}>{word.term}</Text>
          <Text style={styles.wordMeaning} numberOfLines={2}>
            {word.type} · {word.meaning}
          </Text>
        </View>
        <ChevronRight size={16} color={colors.muted} />
      </Pressable>

      {(word.audio || word.userFlashcardId) && (
        <AudioButton
          disabled={disabled}
          label={strings.word.listenLabel(word.term)}
          onPress={() => play(word.audio, word.userFlashcardId)}
        />
      )}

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
