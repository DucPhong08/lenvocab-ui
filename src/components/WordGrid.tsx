import { Pressable, Text, View } from 'react-native';
import type { Word } from '@/data/vocabulary';
import { useI18n } from '@/i18n';
import { createStyles } from '@/theme';
import { CardImage } from './CardImage';

export function WordGrid({
  words,
  token,
  onOpen,
}: {
  words: Word[];
  token?: string | null;
  onOpen: (word: Word) => void;
}) {
  const { styles } = useStyles();
  const { strings } = useI18n();
  return (
    <View style={styles.grid}>
      {words.map(word => (
        <Pressable
          key={word.id}
          accessibilityRole="button"
          accessibilityLabel={strings.word.openLabel(word.term, word.meaning)}
          onPress={() => onOpen(word)}
          style={({ pressed }) => [styles.card, pressed && styles.pressed]}
        >
          <View style={styles.image}>
            {word.imageUrl || word.hasImage ? (
              <CardImage
                imageUrl={word.imageUrl}
                isSticker={word.imageStyle === 'sticker'}
                cardId={word.userFlashcardId}
                token={token}
                label={strings.word.photoLabel(word.term)}
                variant="tile"
              />
            ) : (
              <Text style={styles.initial}>{(word.term.trim()[0] ?? '?').toUpperCase()}</Text>
            )}
          </View>
          <View style={styles.copy}>
            <Text style={styles.term} numberOfLines={1}>
              {word.term}
            </Text>
            <Text style={styles.meaning} numberOfLines={2}>
              {word.meaning}
            </Text>
          </View>
        </Pressable>
      ))}
    </View>
  );
}

const useStyles = createStyles(({ colors, font, radius, space, surfaceCard }) => ({
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    rowGap: space.md,
  },
  card: { ...surfaceCard, width: '48.2%', padding: space.sm, borderRadius: radius.card },
  pressed: { opacity: 0.78, transform: [{ scale: 0.985 }] },
  image: {
    height: 96,
    borderRadius: radius.control,
    overflow: 'hidden',
    backgroundColor: colors.stickerTint,
    alignItems: 'center',
    justifyContent: 'center',
    padding: space.xs,
  },
  initial: {
    color: colors.primaryText,
    fontWeight: font.weight.heavy,
    fontSize: font.size.initial,
  },
  copy: { paddingTop: space.sm, paddingHorizontal: space.xs, gap: 2 },
  term: { color: colors.text, ...font.label },
  meaning: { ...font.description, color: colors.muted },
}));
