import { Animated, Pressable, Text, View } from 'react-native';
import { CardImage } from '@/components/CardImage';
import { AudioButton, EmptyState, StudyProgress, TopBar } from '@/components/Chrome';
import { PrimaryButton } from '@/components/PrimaryButton';
import { memoryLevels, nextInterval, SESSION_SIZE } from '@/data/vocabulary';
import { useAudio } from '@/hooks/useAudio';
import { useSoundEffects } from '@/hooks/useEffects';
import { useI18n } from '@/i18n';
import type { ScreenProps } from '@/types/screen';
import { useCardFlip } from './hooks/useCardFlip';
import { useFlashcards } from './hooks/useFlashcards';
import { useStudyExit } from './hooks/useStudyExit';
import { useStyles } from './styles/styles';

/** Màn học flashcard: xem từ, lật thẻ rồi chấm mức nhớ. Khách học từ mẫu và không chấm điểm. */
export function FlashcardsScreen({
  navigate,
  token,
  user,
  due,
  loadingData,
  submitReview,
  dataError: loadError,
  reloadData,
  practiceWords,
  wordSet,
}: ScreenProps) {
  const { styles } = useStyles();
  const { flashcards, common, word: wordLabels, review, wordSets } = useI18n().strings;
  // Học từ chọn sẵn thì không cần danh sách đến hạn, nên bỏ qua lỗi tải của nó.
  const dataError = practiceWords ? null : loadError;
  // Toàn bộ trạng thái của lượt học: thẻ hiện tại, đã lật chưa, hàm lật và hàm chấm điểm.
  const fc = useFlashcards({ due, loadingData, dataError, submitReview, user, practiceWords });
  const { word, words, flipped, submitting } = fc;
  const { play, isPlaying } = useAudio();
  const playSfx = useSoundEffects();
  const { turn, flipStyle } = useCardFlip({ cardIndex: fc.index, flipped, flip: fc.flip });
  const loading = !practiceWords && loadingData && fc.queue === null; // đang tải và chưa chốt được danh sách thẻ
  const finished = fc.index > 0 && !word;
  // Lần chấm trước gửi lỗi thì chỉ cho gửi lại đúng mức đã chọn.
  const retry = memoryLevels.find(l => l.quality === fc.retryQuality);
  const title = wordSet?.name ?? flashcards.topBarTitle;
  // Hàm thoát: đang học dở thì hỏi lại trước khi thoát.
  const exit = useStudyExit({ navigate, active: !!word, busy: submitting, to: wordSet && 'word-set' });

  // Màu của từng nút chấm: [style của nút, style của chữ].
  const gradeStyles = {
    forgot: [styles.gradeForgot, styles.gradeTextForgot],
    remembered: [styles.gradeRemembered, styles.gradeTextRemembered],
  } as const;

  /** Lật thẻ kèm âm thanh. Bấm khi thẻ đang xoay thì bỏ qua. */
  const onFlip = () => {
    if (turn()) playSfx('flip');
  };

  // Không có thẻ để hiện: đang tải, lỗi, vừa học xong hoặc không có thẻ đến hạn.
  if (!word) {
    const remaining = user && !practiceWords && due.length ? flashcards.remainingDue(due.length) : '';
    const backLabel = wordSet ? wordSets.backToSet : flashcards.backToReview;
    return (
      <>
        <TopBar title={title} onBack={exit} />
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
                (finished ? flashcards.reviewedCount(words.length) + remaining : flashcards.comeBackLater)
          }
          action={loading ? undefined : dataError ? common.retry : backLabel}
          onPress={dataError ? () => reloadData().catch(() => {}) : exit}
        />
        {/* Còn thẻ đến hạn thì cho học tiếp, bộ từ và từ mẫu thì cho học lại. */}
        {finished && !dataError && (!user || !!practiceWords || due.length > 0) && (
          <PrimaryButton
            label={
              practiceWords
                ? wordSets.studyAgain
                : user
                ? flashcards.reviewMore(Math.min(SESSION_SIZE, due.length))
                : flashcards.retrySample
            }
            onPress={fc.restart}
            style={styles.actionTop}
          />
        )}
      </>
    );
  }

  return (
    <>
      <StudyProgress
        title={title}
        onBack={exit}
        current={fc.index + 1}
        total={words.length}
      />
      <View style={styles.studyStack}>
        {/* Câu hướng dẫn, đổi theo bước đang làm. */}
        <Text style={styles.studyPrompt}>
          {retry
            ? flashcards.gradeError
            : !flipped
            ? flashcards.hintQuestion
            : fc.gradable
            ? flashcards.hintAnswer
            : flashcards.hintAnswerSample}
        </Text>
        {/* Tấm thẻ: nút nghe ở góc, bấm vào phần chữ để lật. */}
        <Animated.View style={[styles.studyFace, flipped && styles.studyAnswer, flipStyle]}>
          {(word.audio || word.userFlashcardId) && (
            <View style={styles.studyAudio}>
              <AudioButton
                label={flashcards.listenAudio}
                onPress={() => play(word.audio, word.userFlashcardId)}
                playing={isPlaying}
              />
            </View>
          )}
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={flipped ? word.term : flashcards.tapToFlipHint}
            onPress={onFlip}
            style={({ pressed }) => [
              styles.studyBody,
              !flipped && styles.fill,
              pressed && styles.studyFacePressed,
            ]}
          >
            {/* Mặt trước: ảnh, từ, phiên âm. Lật xong thì ẩn ảnh để nhường chỗ cho nghĩa. */}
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
            {!!word.ipa && <Text style={styles.flashcardExample}>{word.ipa}</Text>}
            {!flipped && <Text style={styles.tapHint}>{flashcards.tapToFlipHint}</Text>}
          </Pressable>
          {/* Mặt sau: nghĩa và câu ví dụ. */}
          {flipped && (
            <>
              <View style={styles.answerDivider} />
              <Text style={styles.answerMeaning}>{word.meaning}</Text>
              {!!word.example && <Text style={styles.answerExample}>{word.example}</Text>}
            </>
          )}
        </Animated.View>
        {/* Nút bên dưới, bốn trường hợp: xem nghĩa, gửi lại điểm bị lỗi,
            chấm mức nhớ (thẻ đến hạn) hoặc sang thẻ kế tiếp (từ mẫu, thẻ chưa đến hạn). */}
        {!flipped ? (
          <PrimaryButton label={flashcards.viewMeaning} onPress={onFlip} />
        ) : retry ? (
          <PrimaryButton
            label={`${common.retry} · ${flashcards[retry.label]}`}
            disabled={submitting}
            onPress={() => fc.grade(retry.quality)}
          />
        ) : fc.gradable ? (
          <View style={styles.grades}>
            {memoryLevels.map(({ label, quality }) => {
              const [btnStyle, txtStyle] = gradeStyles[label];
              // `days` là số ngày tới lần ôn sau nếu chọn mức này, hiện ngay trên nút.
              const days = nextInterval(word, quality);
              const when = days === 1 ? flashcards.nextTomorrow : flashcards.nextInDays(days);
              return (
                <Pressable
                  key={quality}
                  accessibilityRole="button"
                  accessibilityLabel={flashcards[label]}
                  accessibilityHint={when}
                  accessibilityState={{ disabled: submitting, busy: submitting }}
                  disabled={submitting}
                  onPress={() => fc.grade(quality)}
                  style={[styles.grade, btnStyle, submitting && styles.gradeDisabled]}
                >
                  <Text style={[styles.gradeText, txtStyle]}>{flashcards[label]}</Text>
                  <Text style={[styles.gradeHint, txtStyle]}>{when}</Text>
                </Pressable>
              );
            })}
          </View>
        ) : (
          <PrimaryButton label={common.continue} onPress={fc.next} />
        )}
      </View>
    </>
  );
}
