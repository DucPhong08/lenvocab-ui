import { View } from 'react-native';
import { FolderOpen, ListChecks } from 'lucide-react-native';
import { EmptyState, ScreenTitle, StudyCard } from '@/components/Chrome';
import { PrimaryButton } from '@/components/PrimaryButton';
import { SESSION_SIZE } from '@/data/vocabulary';
import { useI18n } from '@/i18n';
import type { ScreenProps } from '@/types/screen';
import { ModeRow } from './components/ModeRow';
import { ReviewSummary } from './components/ReviewSummary';
import { useStyles } from './styles/styles';

/** Hiện thay cho bài học khi đang tải, bị lỗi hoặc chưa có từ nào. Dùng chung với QuizScreen. */
export function StudyUnavailable({
  navigate,
  reloadData,
  dataError,
  loadingTitle,
}: Pick<ScreenProps, 'navigate' | 'reloadData' | 'dataError'> & { loadingTitle?: string }) {
  const { review, common } = useI18n().strings;
  if (loadingTitle) {
    return <EmptyState loading title={loadingTitle} description={review.loadingDescription} />;
  }
  return (
    <EmptyState
      title={dataError ? review.loadErrorTitle : review.noWordsTitle}
      description={dataError || review.noWordsDescription}
      action={dataError ? common.retry : review.scanNewWord}
      onPress={dataError ? () => reloadData().catch(() => {}) : () => navigate('camera')}
    />
  );
}

/** Tab Ôn tập. Có thẻ đến hạn thì mời học flashcard, không có thì mời làm quiz. */
export function ReviewScreen({
  token,
  navigate,
  openWord,
  onUnauthorized,
  totalSaved,
  cards,
  due,
  user,
  loadingData,
  dataError,
  reloadData,
}: ScreenProps) {
  const { styles } = useStyles();
  const { review, flashcards, home, wordSets } = useI18n().strings;
  // Chưa thể học: đang tải, bị lỗi hoặc người dùng chưa có thẻ nào.
  if (loadingData || dataError || (user && !totalSaved && !cards.length && !due.length)) {
    return (
      <StudyUnavailable
        loadingTitle={loadingData ? review.loadingTitle : undefined}
        dataError={dataError}
        reloadData={reloadData}
        navigate={navigate}
      />
    );
  }
  const done = !!user && !due.length; // đã ôn hết thẻ đến hạn hôm nay
  const count = user ? Math.min(SESSION_SIZE, due.length) : SESSION_SIZE; // số thẻ của lượt sắp học, flashcard và quiz cùng lấy thẻ đến hạn

  return (
    <>
      <ScreenTitle title={review.title} subtitle={review.subtitle} />
      <View style={styles.studyStack}>
        {/* Thẻ chính: còn thẻ đến hạn thì mời học flashcard, hết rồi thì mời làm quiz. */}
        <StudyCard
          label={done ? review.quiz : flashcards.topBarTitle}
          title={
            done ? review.notDueYet : user ? home.dueTitle(due.length) : review.sampleRound(count)
          }
          description={
            done ? review.quizPracticeHint : user ? review.dueHint : review.sampleCardHint
          }
        >
          <PrimaryButton
            label={done ? review.quiz : review.start(count)}
            onPress={() => navigate(done ? 'quiz' : 'flashcards')}
          />
        </StudyCard>
        {/* Lối vào quiz. Đã ôn xong thì ẩn vì thẻ chính ở trên đã là quiz. */}
        {!done && (
          <ModeRow
            icon={ListChecks}
            title={review.quiz}
            description={review.quizHint(count)}
            onPress={() => navigate('quiz')}
          />
        )}
        {!!user && (
          <ModeRow
            icon={FolderOpen}
            title={wordSets.studyBySet}
            description={wordSets.studyBySetHint}
            onPress={() => navigate('word-sets')}
          />
        )}
        <ReviewSummary token={token} openWord={openWord} onUnauthorized={onUnauthorized} />
      </View>
    </>
  );
}
