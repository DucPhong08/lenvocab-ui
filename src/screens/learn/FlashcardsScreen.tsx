import { Pressable, Text, View } from 'react-native';
import { CardImage } from '@/components/CardImage';
import { AudioButton } from '@/components/AudioButton';
import { StudyProgress } from '@/components/StudyProgress';
import { EmptyState } from '@/components/EmptyState';
import { PrimaryButton } from '@/components/PrimaryButton';
import { TopBar } from '@/components/TopBar';
import { useAudio } from '@/hooks/useAudio';
import { useI18n } from '@/i18n';
import { useSoundEffects } from '@/hooks/useSoundEffects';
import { memoryLevels, SESSION_SIZE } from '@/data/study';
import type { ScreenProps } from '@/types/screen';
import { useStudyExit } from './hooks/useStudyExit';
import { useFlashcards } from './hooks/useFlashcards';
import { useStyles } from './styles/styles';

export function FlashcardsScreen({
  navigate,
  token,
  user,
  due,
  loadingData,
  submitReview,
  dataError,
  reloadData,
}: ScreenProps) {
  const { styles } = useStyles();
  const { flashcards, common, word: wordLabels, review } = useI18n().strings;
  const {
    flip,
    flipped,
    grade,
    index,
    next,
    queue,
    restart,
    retryQuality,
    submitting,
    word,
    words,
  } = useFlashcards({ due, loadingData, dataError, submitReview, user });
  const { play, isPlaying } = useAudio();
  const playSfx = useSoundEffects();
  const loading = loadingData && queue === null;
  const finished = index > 0 && !word;
  const retry = memoryLevels.find(level => level.quality === retryQuality);
  const exit = useStudyExit({ navigate, active: !!word, busy: submitting });

  const onFlip = () => {
    playSfx('flip');
    flip();
  };
  if (!word) {
    const remaining =
      user && due.length ? flashcards.remainingDue(due.length) : '';
    return (
      <>
        <TopBar title={flashcards.topBarTitle} onBack={exit} />
        <EmptyState
          loading={loading}
          title={
            loading
              ? flashcards.loadingTitle
              : dataError
              ? flashcards.loadErrorTitle
              : finished
              ? flashcards.finishedRound
              : flashcards.noWordsDue
          }
          description={
            loading
              ? review.loadingDescription
              : dataError ||
                (finished
                  ? flashcards.reviewedCount(words.length) + remaining
                  : flashcards.comeBackLater)
          }
          action={
            loading
              ? undefined
              : dataError
              ? common.retry
              : flashcards.backToReview
          }
          onPress={dataError ? () => reloadData().catch(() => {}) : exit}
        />
        {finished && !dataError && (!user || due.length > 0) && (
          <PrimaryButton
            label={
              user
                ? flashcards.reviewMore(Math.min(SESSION_SIZE, due.length))
                : flashcards.retrySample
            }
            onPress={restart}
            style={styles.actionTop20}
          />
        )}
      </>
    );
  }
  return (
    <>
      <StudyProgress
        title={flashcards.topBarTitle}
        onBack={exit}
        current={index + 1}
        total={words.length}
      />
      <View style={styles.studyStack}>
        <Text style={styles.studyPrompt}>
          {retry
            ? flashcards.gradeError
            : flipped
            ? flashcards.hintAnswer
            : flashcards.hintQuestion}
        </Text>
        <View style={[styles.studyFace, flipped && styles.studyAnswer]}>
          {(word.audio || word.userFlashcardId) && (
            <View style={styles.studyAudio}>
              <AudioButton
                label={flashcards.listenAudio}
                onPress={() => play(word.audio, word.userFlashcardId)}
                playing={isPlaying}
              />
            </View>
          )}
          {!flipped && (word.imageUrl || word.hasImage) && (
            <CardImage
              imageUrl={word.imageUrl}
              isSticker={word.imageStyle === 'sticker'}
              cardId={word.userFlashcardId}
              token={token}
              label={wordLabels.photoLabel(word.term)}
              variant="flashcard"
            />
          )}
          <Text style={styles.flashcardWord}>{word.term}</Text>
          {!!word.ipa && (
            <Text style={styles.flashcardExample}>{word.ipa}</Text>
          )}
          {flipped && (
            <>
              <Text style={styles.answerMeaning}>{word.meaning}</Text>
              {!!word.example && (
                <Text style={styles.answerExample}>{word.example}</Text>
              )}
            </>
          )}
        </View>
        {!flipped ? (
          <PrimaryButton label={flashcards.viewMeaning} onPress={onFlip} />
        ) : retry ? (
          <PrimaryButton
            label={common.retry + ' · ' + flashcards[retry.label]}
            disabled={submitting}
            onPress={() => grade(retry.quality)}
          />
        ) : user ? (
          <View style={styles.grades}>
            {memoryLevels.map(({ label, quality }) => (
              <Pressable
                key={quality}
                accessibilityRole="button"
                accessibilityLabel={flashcards[label]}
                accessibilityState={{ disabled: submitting, busy: submitting }}
                disabled={submitting}
                onPress={() => grade(quality)}
                style={[styles.grade, submitting && styles.gradeDisabled]}
              >
                <Text style={styles.gradeText}>{flashcards[label]}</Text>
              </Pressable>
            ))}
          </View>
        ) : (
          <PrimaryButton label={common.continue} onPress={next} />
        )}
      </View>
    </>
  );
}
