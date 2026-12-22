import { Alert, Text, View } from 'react-native';
import { EmptyState, TopBar } from '@/components/Chrome';
import { PrimaryButton } from '@/components/PrimaryButton';
import { useI18n } from '@/i18n';
import { createStyles } from '@/theme';
import type { ScreenProps } from '@/types/screen';
import { errorMessage } from '@/utils/common';

/** Màn học offline: số thẻ lưu trên máy và các lượt ôn chưa gửi, có thể gửi lại hoặc bỏ từng lượt. */
export function SyncScreen({
  navigate,
  goBack,
  user,
  cachedCount,
  savedAt,
  reviewQueue,
  syncingReviews,
  syncError,
  storageError,
  syncReviews,
  discardReview,
}: ScreenProps) {
  const { styles } = useStyles();
  const { strings, locale } = useI18n();
  const { offline } = strings;
  /** Đổi thời gian ISO sang dạng ngắn theo ngôn ngữ đang dùng. */
  const formatTime = (iso: string) =>
    new Date(iso).toLocaleString(locale === 'vi' ? 'vi-VN' : 'en-US', {
      dateStyle: 'short',
      timeStyle: 'short',
    });
  // Khách không có dữ liệu để đồng bộ.
  if (!user) {
    return (
      <EmptyState
        title={offline.guestTitle}
        description={offline.guestDescription}
        action={offline.backHome}
        onPress={() => navigate('home')}
      />
    );
  }
  // Câu trạng thái: còn lượt chờ, đang có lỗi hoặc đang gửi (không hiện), hay đã lưu hết.
  const status = reviewQueue.length
    ? offline.pending(reviewQueue.length)
    : syncError || storageError || syncingReviews
    ? null
    : offline.saved;

  return (
    <>
      <TopBar title={offline.title} onBack={goBack ?? (() => navigate('profile'))} />
      {/* Tóm tắt: số thẻ trên máy và lần lưu gần nhất. */}
      <View style={styles.summary}>
        <Text style={styles.title}>{offline.cached(cachedCount)}</Text>
        <Text style={styles.body}>
          {savedAt
            ? offline.savedAtLabel(formatTime(savedAt))
            : offline.empty}
        </Text>
        <Text style={styles.body}>{offline.scope}</Text>
      </View>
      {/* Các câu báo lỗi, chỉ hiện khi có lỗi. */}
      {!!storageError && <Text style={styles.error}>{storageError}</Text>}
      {!!syncError && (
        <Text accessibilityLiveRegion="polite" style={styles.error}>
          {syncError}
        </Text>
      )}
      {status && (
        <Text accessibilityLiveRegion="polite" style={styles.title}>
          {status}
        </Text>
      )}
      {/* Nút đồng bộ. Nhãn đổi theo việc cần làm: đang gửi, thử lại hoặc tải mới. */}
      <PrimaryButton
        label={
          syncingReviews
            ? offline.syncing
            : reviewQueue.length || syncError || storageError
            ? offline.retry
            : offline.refresh
        }
        disabled={syncingReviews}
        onPress={() =>
          syncReviews().catch(c => Alert.alert(offline.syncErrorTitle, errorMessage(c)))
        }
      />
      {!!reviewQueue.length && <Text style={styles.note}>{offline.schedule}</Text>}
      {/* Từng lượt ôn chưa gửi: tên từ, thời gian, mức nhớ, lỗi nếu có và nút bỏ. */}
      {reviewQueue.map(item => (
        <View key={item.reviewId} style={styles.attempt}>
          <Text style={styles.word}>{item.term ?? offline.reviewedWordFallback}</Text>
          <Text style={styles.body}>
            {formatTime(item.createdAt)} · 
            {offline.memoryRating(item.quality)}
          </Text>
          {!!item.error && <Text style={styles.error}>{item.error}</Text>}
          <PrimaryButton
            label={offline.discard}
            variant="secondary"
            disabled={syncingReviews}
            onPress={() =>
              Alert.alert(offline.discardTitle, offline.discardMessage, [
                { text: strings.common.cancel, style: 'cancel' },
                {
                  text: offline.discard,
                  style: 'destructive',
                  onPress: () => {
                    discardReview(item.reviewId).catch(c =>
                      Alert.alert(offline.discardErrorTitle, errorMessage(c)),
                    );
                  },
                },
              ])
            }
          />
        </View>
      ))}
    </>
  );
}

// Style riêng của màn này.
const useStyles = createStyles(({ colors, font, radius, space }) => ({
  summary: {
    backgroundColor: colors.primaryTint,
    borderWidth: 1,
    borderColor: colors.highlight,
    borderRadius: radius.card,
    padding: space.lg,
    gap: space.md,
    marginBottom: space.lg,
  },
  title: { ...font.title, color: colors.text, marginBottom: space.sm },
  body: { ...font.body, color: colors.text },
  note: { ...font.note, color: colors.muted, marginVertical: space.lg },
  word: { ...font.label, color: colors.text },
  error: { ...font.description, color: colors.error, marginVertical: space.sm },
  attempt: {
    backgroundColor: colors.surfaceMuted,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: radius.control,
    padding: space.lg,
    gap: space.sm,
    marginTop: space.md,
  },
}));
