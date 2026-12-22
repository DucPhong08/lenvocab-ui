import { useEffect, useRef } from 'react';
import { Pressable, Text, View } from 'react-native';
import { CheckCircle2, Sparkles, X } from 'lucide-react-native';
import celebration from '../../../assets/animations/celebration-confetti.json';
import {
  AudioButton,
  EmptyState,
  Eyebrow,
  SectionHeader,
  StudyProgress,
  TopBar,
} from '@/components/Chrome';
import { LottieAnimation } from '@/components/LottieAnimation';
import { PrimaryButton } from '@/components/PrimaryButton';
import { SESSION_SIZE } from '@/data/vocabulary';
import { useAudio } from '@/hooks/useAudio';
import { useSoundEffects } from '@/hooks/useEffects';
import { useI18n } from '@/i18n';
import type { ScreenProps } from '@/types/screen';
import { ContextExercise } from './components/ContextExercise';
import { normalize, useQuiz } from './hooks/useQuiz';
import { useStudyExit } from './hooks/useStudyExit';
import { StudyUnavailable } from './ReviewScreen';
import { useStyles } from './styles/styles';

/** Màn quiz: chọn nghĩa, điền từ và kết quả. Logic nằm trong useQuiz. */
export function QuizScreen(props: ScreenProps) {
  const { navigate, practiceWords, loadingData, dataError, reloadData } = props;
  const { styles, colors } = useStyles();
  const { quiz, review } = useI18n().strings;
  const q = useQuiz(props);
  const { word, done, selected, missed } = q;
  const exit = useStudyExit({ navigate, active: !!word && !done });
  const { play, isPlaying } = useAudio();
  const playSfx = useSoundEffects();
  const prevDoneRef = useRef(done);

  useEffect(() => {
    // Chỉ phát âm thanh đúng lúc vừa làm xong, không phát lại ở các lần render sau.
    if (done && !prevDoneRef.current) playSfx('levelUp');
    prevDoneRef.current = done;
  }, [done, playSfx]);

  const title = practiceWords ? quiz.sampleTitle : review.quiz;
  const warning = q.progressError && (
    <Text style={styles.finishDescription}>{quiz.sampleProgressUnavailable}</Text>
  );

  if (q.sampleComplete) {
    return (
      <>
        <TopBar title={title} onBack={exit} />
        <EmptyState
          title={quiz.samplePoolCompleteTitle}
          description={quiz.samplePoolCompleteDescription}
          action={quiz.sampleRestart}
          onPress={q.restart}
        />
        {warning}
      </>
    );
  }

  if (!word) {
    return (
      <>
        <TopBar title={title} onBack={exit} />
        <StudyUnavailable
          loadingTitle={
            q.loadingProgress
              ? quiz.sampleProgressLoading
              : loadingData
              ? quiz.preparing
              : undefined
          }
          dataError={dataError}
          reloadData={reloadData}
          navigate={navigate}
        />
      </>
    );
  }

  if (done) {
    return (
      <>
        <TopBar title={quiz.topBarResult} onBack={exit} />
        <View style={styles.finish}>
          {warning}
          <LottieAnimation
            source={celebration}
            colorFilters={[
              { keypath: 'Primary', color: colors.primary },
              { keypath: 'Accent', color: colors.accent },
              { keypath: 'Highlight', color: colors.highlight },
              { keypath: 'Badge', color: colors.primaryTint },
              { keypath: 'Star', color: colors.primary },
            ]}
            fallback={
              <View style={styles.finishIcon}>
                <Sparkles size={32} color={colors.accentText} />
              </View>
            }
          />
          <Text style={styles.finishTitle}>
            {missed.length ? quiz.tryAgainTitle : quiz.wellDoneTitle}
          </Text>
          <Text style={styles.finishDescription}>
            {missed.length ? quiz.missedDescription(missed.length) : quiz.perfectDescription}
          </Text>
          <View style={styles.score}>
            <Text style={styles.scoreValue}>
              {q.score}/{q.total}
            </Text>
            <Text style={styles.scoreCaption}>{quiz.correctCountCaption}</Text>
          </View>
          {!!missed.length && (
            <>
              <View style={styles.missedList}>
                <Eyebrow>{quiz.missedKicker}</Eyebrow>
                {missed.map(item => (
                  <View key={item.id} style={styles.missedCard}>
                    <Text style={styles.missedWord}>{item.term}</Text>
                    <Text style={styles.missedMeaning}>{item.meaning}</Text>
                  </View>
                ))}
              </View>
              <PrimaryButton
                label={quiz.retryMissed}
                onPress={q.retryMissed}
                style={styles.stretch}
              />
            </>
          )}
          {q.remaining > 0 ? (
            <PrimaryButton
              label={quiz.practiceMore(Math.min(SESSION_SIZE, q.remaining))}
              onPress={q.more}
              variant={missed.length ? 'secondary' : 'primary'}
              style={styles.stretch}
            />
          ) : (
            !missed.length && (
              <PrimaryButton label={quiz.retrySet} onPress={q.restart} style={styles.stretch} />
            )
          )}
          <PrimaryButton
            label={quiz.backToReview}
            variant="secondary"
            onPress={exit}
            style={styles.stretch}
          />
        </View>
      </>
    );
  }

  return (
    <>
      <StudyProgress title={title} onBack={exit} current={q.index + 1} total={q.total} />
      {warning}
      <SectionHeader
        title={q.isContext ? quiz.contextTitle : quiz.chooseTitle}
        kicker={
          q.isContext
            ? quiz.contextSubtitle
            : quiz.chooseSubtitle(q.questions.length) + (q.context ? quiz.plusContext : '')
        }
      />
      {q.isContext && q.context ? (
        <ContextExercise
          word={word}
          sentence={q.context.sentence}
          answered={!!selected}
          correct={selected === word.id}
          onAnswer={val => {
            if (selected) return;
            playSfx(normalize(val) === normalize(word.term) ? 'correct' : 'wrong');
            q.answerContext(val);
          }}
        />
      ) : (
        <>
          <View style={styles.question}>
            <View style={styles.questionWordRow}>
              <Text adjustsFontSizeToFit numberOfLines={2} style={styles.questionWord}>
                {word.term}
              </Text>
              {(word.audio || word.userFlashcardId) && (
                <AudioButton
                  label={quiz.listenWordAudio}
                  playing={isPlaying}
                  onPress={() => play(word.audio, word.userFlashcardId)}
                />
              )}
            </View>
            {!!word.ipa && <Text style={styles.questionIpa}>{word.ipa}</Text>}
          </View>
          <View style={styles.answerList}>
            {q.options.map((opt, i) => {
              const correct = opt.id === word.id;
              const chosen = selected === opt.id;
              const letter = String.fromCharCode(65 + i);
              const suffix =
                selected && correct
                  ? quiz.correctOption
                  : selected && chosen
                  ? quiz.wrongOption
                  : '';
              return (
                <Pressable
                  key={opt.id}
                  accessibilityRole="button"
                  accessibilityState={{ disabled: !!selected, selected: chosen }}
                  accessibilityLabel={`${letter}. ${opt.meaning}${suffix}`}
                  disabled={!!selected}
                  onPress={() => {
                    if (selected) return;
                    playSfx(correct ? 'correct' : 'wrong');
                    q.selectOption(opt.id);
                  }}
                  style={[
                    styles.answer,
                    selected && correct && styles.answerCorrect,
                    selected && chosen && !correct && styles.answerWrong,
                  ]}
                >
                  <View style={styles.answerLetter}>
                    <Text style={styles.answerLetterText}>{letter}</Text>
                  </View>
                  <Text style={styles.answerText}>{opt.meaning}</Text>
                  {selected && correct && <CheckCircle2 size={21} color={colors.success} />}
                  {selected && chosen && !correct && <X size={21} color={colors.error} />}
                </Pressable>
              );
            })}
          </View>
        </>
      )}
      {selected && (
        <>
          <View
            accessibilityLiveRegion="polite"
            style={[styles.feedback, selected === word.id && styles.feedbackCorrect]}
          >
            <Text style={styles.feedbackText}>
              {selected === word.id ? quiz.correct : quiz.correction(word.term, word.meaning)}
            </Text>
            {q.isContext && <Text style={styles.feedbackText}>{q.context?.example}</Text>}
          </View>
          <PrimaryButton
            label={q.index === q.total - 1 ? quiz.results : quiz.next}
            onPress={q.nextQuestion}
            style={styles.actionTop}
          />
        </>
      )}
    </>
  );
}
