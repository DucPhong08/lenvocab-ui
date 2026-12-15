import { Text, View } from 'react-native';
import { EmptyState, Eyebrow, ScreenTitle, StudyCard } from '@/components/Chrome';
import { PrimaryButton } from '@/components/PrimaryButton';
import { SESSION_SIZE } from '@/data/vocabulary';
import { useI18n } from '@/i18n';
import type { ScreenProps } from '@/types/screen';
import { useStyles } from './styles/styles';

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

export function ReviewScreen({
  navigate,
  totalSaved,
  cards,
  due,
  user,
  loadingData,
  dataError,
  reloadData,
}: ScreenProps) {
  const { styles } = useStyles();
  const { review, flashcards, quiz } = useI18n().strings;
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
  const done = !!user && !due.length;
  const count = user ? Math.min(SESSION_SIZE, due.length) : SESSION_SIZE;
  const quizCount = user
    ? Math.min(SESSION_SIZE, Math.max(due.length, cards.length, totalSaved))
    : SESSION_SIZE;

  return (
    <>
      <ScreenTitle title={review.title} subtitle={done ? undefined : review.subtitle} />
      <View style={styles.studyStack}>
        <Eyebrow>{review.modesTitle}</Eyebrow>
        <StudyCard
          label={done ? review.quiz : flashcards.topBarTitle}
          title={done ? review.notDueYet : review.roundCount(count)}
          description={
            user
              ? done
                ? review.quizPracticeHint
                : review.waitingDueHint(due.length)
              : review.sampleCardHint
          }
        >
          <PrimaryButton
            label={done ? review.quiz : review.start(count)}
            onPress={() => navigate(done ? 'quiz' : 'flashcards')}
          />
        </StudyCard>
        {!done && (
          <View style={styles.modeCard}>
            <View style={styles.modeHeader}>
              <Text style={styles.modeTitle}>{review.quiz}</Text>
              <View style={styles.modeBadge}>
                <Text style={styles.modeBadgeText}>{quiz.chooseSubtitle(quizCount)}</Text>
              </View>
            </View>
            <Text style={styles.modeDescription}>{review.quizPracticeHint}</Text>
            <PrimaryButton
              label={review.quiz}
              variant="secondary"
              onPress={() => navigate('quiz')}
            />
          </View>
        )}
        <Text style={styles.hint}>{review.hint(SESSION_SIZE)}</Text>
      </View>
    </>
  );
}
