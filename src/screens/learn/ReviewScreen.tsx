import { Text, View } from 'react-native';
import { useI18n } from '@/i18n';
import { ScreenTitle } from '@/components/ScreenTitle';
import { StudyCard } from '@/components/StudyCard';
import { PrimaryButton } from '@/components/PrimaryButton';
import { SESSION_SIZE } from '@/data/study';
import type { ScreenProps } from '@/types/screen';
import { StudyUnavailable } from './components/StudyUnavailable';
import { useStyles } from './styles/styles';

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
  const { review } = useI18n().strings;
  if (
    loadingData ||
    dataError ||
    (user && !totalSaved && !cards.length && !due.length)
  )
    return (
      <StudyUnavailable
        loadingTitle={loadingData ? review.loadingTitle : undefined}
        dataError={dataError}
        reloadData={reloadData}
        navigate={navigate}
      />
    );
  const done = !!user && !due.length;
  const count = user ? Math.min(SESSION_SIZE, due.length) : SESSION_SIZE;
  return (
    <>
      <ScreenTitle
        title={review.title}
        subtitle={done ? undefined : review.subtitle}
      />
      <View style={styles.studyStack}>
        <StudyCard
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
          <PrimaryButton
            label={review.quiz}
            variant="secondary"
            onPress={() => navigate('quiz')}
          />
        )}
        <Text style={styles.hint}>{review.hint(SESSION_SIZE)}</Text>
      </View>
    </>
  );
}
