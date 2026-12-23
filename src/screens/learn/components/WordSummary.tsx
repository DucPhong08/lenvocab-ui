import { memo } from 'react';
import { Text, View } from 'react-native';
import { CardImage } from '@/components/CardImage';
import type { Word } from '@/data/vocabulary';
import { useI18n } from '@/i18n';
import { useStyles } from '../styles/styles';

/**
 * Ảnh nhỏ, từ và nghĩa, dùng làm phần bên trái của một dòng trong danh sách.
 * Có memo để danh sách dài không phải vẽ lại ảnh mỗi khi gõ chữ hay tích chọn.
 */
export const WordSummary = memo(({
  word,
  token,
}: {
  word: Word;
  token: string | null;
}) => {
  const { styles } = useStyles();
  const { strings } = useI18n();
  return (
    <>
      <CardImage
        imageUrl={word.imageUrl}
        isSticker={word.imageStyle === 'sticker'}
        cardId={word.userFlashcardId}
        token={token}
        label={strings.word.photoLabel(word.term)}
        variant="thumbnail"
        fallback={(word.term.trim()[0] ?? '?').toUpperCase()}
      />
      <View style={styles.fill}>
        <Text style={styles.modeTitle} numberOfLines={1}>{word.term}</Text>
        <Text style={styles.modeDescription} numberOfLines={1}>{word.meaning}</Text>
      </View>
    </>
  );
});
