import { createStyles } from '@/theme/styles';
import { Pressable, Text, View } from 'react-native';
import type { Word } from '@/data/scenes';
import { useI18n } from '@/i18n';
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
              <Text style={styles.initial}>
                {word.term.charAt(0).toUpperCase()}
              </Text>
            )}
          </View>
          <View style={styles.copy}>
            <Text style={styles.term}>{word.term}</Text>
            <Text style={styles.meaning}>{word.meaning}</Text>
          </View>
        </Pressable>
      ))}
    </View>
  );
}

const useStyles = createStyles(({ colors, font, radius, space }) => ({
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    rowGap: space.md,
  },
  card: {
    width: '48%',
  },
  pressed: { opacity: 0.75 },
  image: {
    height: 96,
    borderRadius: radius.control,
    overflow: 'hidden',
    backgroundColor: colors.stickerTint,
    alignItems: 'center',
    justifyContent: 'center',
    padding: space.sm,
  },
  initial: {
    color: colors.primaryText,
    fontWeight: font.weight.heavy,
    fontSize: font.size.initial,
  },
  copy: { paddingVertical: space.sm, gap: space.xs },
  term: {
    color: colors.text,
    ...font.label,
  },
  meaning: { ...font.description, color: colors.muted },
}));
