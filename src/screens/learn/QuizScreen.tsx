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
  const { navigate, practiceWords, wordSet, loadingData, dataError, reloadData } = props;
  const { styles, colors } = useStyles();
  const { quiz, review, wordSets } = useI18n().strings;
  // Câu hỏi, đáp án, điểm và các hàm trả lời đều lấy từ hook này.
  const q = useQuiz(props);
  const { word, done, selected, missed } = q;
  const exit = useStudyExit({ navigate, active: !!word && !done, to: wordSet && 'word-set' });
  const { play, isPlaying } = useAudio();
  const playSfx = useSoundEffects();
  const prevDoneRef = useRef(done); // `done` của lần render trước

  useEffect(() => {
    // Chỉ phát âm thanh đúng lúc vừa làm xong, không phát lại ở các lần render sau.
    if (done && !prevDoneRef.current) playSfx('levelUp');
    prevDoneRef.current = done;
  }, [done, playSfx]);

  // Tiêu đề là tên bộ từ, hoặc khác nhau giữa từ mẫu và ôn kho từ.
  const title = wordSet?.name ?? (practiceWords ? quiz.sampleTitle : review.quiz);
  // Dòng cảnh báo khi không đọc hoặc ghi được tiến độ trên máy, dùng lại ở nhiều chỗ bên dưới.
  const warning = q.progressError && (
    <Text style={styles.finishDescription}>{quiz.sampleProgressUnavailable}</Text>
  );

  // Dạng 1: đã học hết bộ từ mẫu, cho học lại từ đầu.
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

  // Dạng 2: chưa có câu hỏi vì đang tải, bị lỗi hoặc chưa có từ.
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

  // Dạng 3: kết quả sau khi làm xong.
  if (done) {
    return (
      <>
        <TopBar title={quiz.topBarResult} onBack={exit} />
        <View style={styles.finish}>
          {warning}
          <LottieAnimation
            source={celebration}
            // Đổi màu các lớp trong file hoạt ảnh cho hợp với màu của app.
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
          {/* Các từ trả lời sai và nút làm lại riêng những từ đó. */}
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
          {/* Còn từ chưa học thì cho làm tiếp, hết rồi và đúng hết thì cho làm lại. */}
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
            label={wordSet ? wordSets.backToSet : quiz.backToReview}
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
      {/* Dạng 4: đang làm bài. Trên cùng là tiến độ, dưới là câu hỏi. */}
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
      {/* Hai loại câu hỏi: điền từ vào câu (câu cuối cùng) và chọn nghĩa đúng. */}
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
          {/* Từ cần đoán nghĩa, kèm nút nghe và phiên âm. */}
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
          {/* Các đáp án A, B, C, D. Trả lời rồi thì khóa hết và tô màu đúng sai. */}
          <View style={styles.answerList}>
            {q.options.map((opt, i) => {
              const correct = opt.id === word.id;
              const chosen = selected === opt.id;
              const letter = String.fromCharCode(65 + i);
              // Thêm "đúng" hoặc "sai" để trình đọc màn hình đọc được kết quả.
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
      {/* Trả lời xong mới hiện nhận xét và nút sang câu kế tiếp. */}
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
