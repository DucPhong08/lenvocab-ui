import { Pressable, Text, View } from 'react-native';
import useSWR from 'swr';
import { getReviewSummary } from '@/api/endpoints';
import { cardWord } from '@/api/wordMappers';
import { Eyebrow, List } from '@/components/Chrome';
import { useI18n } from '@/i18n';
import type { ScreenProps } from '@/types/screen';
import { swrConfig } from '@/utils/swrConfig';
import { useStyles } from '../styles/styles';
import { WordSummary } from './WordSummary';

const DAY_MS = 86_400_000;
/** Số ngày từ hôm nay tới ngày ôn. Lịch ôn của máy chủ tính theo ngày UTC. */
const daysUntil = (date: string) =>
  Math.round((Date.parse(date.slice(0, 10)) - Math.floor(Date.now() / DAY_MS) * DAY_MS) / DAY_MS);

/**
 * Phần dưới của tab Ôn tập: lịch ôn 7 ngày tới, các từ sắp đến lượt và mức độ ghi nhớ của cả kho.
 * Chưa tải xong hoặc tải lỗi thì không hiện gì, các nút học ở trên vẫn dùng bình thường.
 */
export function ReviewSummary({
  token,
  onUnauthorized,
  openWord,
}: Pick<ScreenProps, 'token' | 'onUnauthorized' | 'openWord'>) {
  const { styles } = useStyles();
  const { strings, locale } = useI18n();
  const { reviewSummary, word: wordStrings } = strings;
  const { data } = useSWR(
    token ? ['review-summary', token] : null,
    ([, t]) => getReviewSummary(t),
    swrConfig(onUnauthorized),
  );
  if (!data) return null;
  const levels = [
    { label: reviewSummary.new, count: data.memory.new, color: styles.memoryNew },
    { label: reviewSummary.learning, count: data.memory.learning, color: styles.memoryLearning },
    { label: reviewSummary.mastered, count: data.memory.mastered, color: styles.memoryMastered },
  ];
  const total = levels.reduce((sum, level) => sum + level.count, 0);

  return (
    <>
      {!!data.upcoming.length && (
        <View style={styles.setList}>
          <Eyebrow>{reviewSummary.upcoming}</Eyebrow>
          <List>
            {/* Mỗi ô là một ngày, ngày có từ cần ôn thì ô sáng lên. */}
            <View style={styles.weekRow}>
              {data.schedule.map(({ date, count }) => {
                const day = reviewSummary.weekdays[new Date(date).getUTCDay()];
                return (
                  <View
                    key={date}
                    accessible
                    accessibilityLabel={reviewSummary.dayLabel(day, count)}
                    style={[styles.weekDay, count > 0 && styles.weekDayActive]}
                  >
                    <Text style={[styles.weekDayText, count > 0 && styles.weekTextActive]}>{day}</Text>
                    <Text style={[styles.weekCount, count > 0 && styles.weekTextActive]}>{count}</Text>
                  </View>
                );
              })}
            </View>
            {data.upcoming.map(card => {
              const word = cardWord(card, locale);
              const days = daysUntil(card.next_review_date);
              const when = days <= 1 ? reviewSummary.tomorrow : reviewSummary.inDays(days);
              return (
                <Pressable
                  key={word.id}
                  accessibilityRole="button"
                  accessibilityLabel={wordStrings.openLabel(word.term, word.meaning)}
                  accessibilityHint={when}
                  // Thẻ có thể chưa nằm trong trang đã tải nên phải gửi kèm nội dung từ.
                  onPress={() => openWord(word.id, { query: '', filter: 'all', word })}
                  style={({ pressed }) => [styles.pickRow, pressed && styles.pressed]}
                >
                  <WordSummary word={word} token={token} />
                  <Text style={styles.whenTag}>{when}</Text>
                </Pressable>
              );
            })}
          </List>
        </View>
      )}
      {total > 0 && (
        <View style={styles.setList}>
          <Eyebrow>{reviewSummary.memory}</Eyebrow>
          <View style={styles.memoryCard}>
            {/* Mỗi đoạn dài theo số từ của mức đó. Phần chữ bên dưới đã có số liệu nên ẩn thanh với trình đọc màn hình. */}
            <View style={styles.memoryBar} accessible={false}>
              {levels.map(
                ({ label, count, color }) =>
                  count > 0 && <View key={label} style={[styles.memoryPart, color, { flex: count }]} />,
              )}
            </View>
            <View style={styles.memoryLegend}>
              {levels.map(({ label, count, color }) => (
                <View key={label} style={styles.memoryItem}>
                  <View style={[styles.memoryDot, color]} />
                  <Text style={styles.listCaption}>
                    {label} <Text style={styles.memoryCount}>{count}</Text>
                  </Text>
                </View>
              ))}
            </View>
          </View>
        </View>
      )}
    </>
  );
}
