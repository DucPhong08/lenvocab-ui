import { useState } from 'react';
import { Keyboard, Text, TextInput, View } from 'react-native';
import { PrimaryButton } from '@/components/PrimaryButton';
import { useI18n } from '@/i18n';
import type { Word } from '@/data/vocabulary';
import { useStyles } from '../styles/styles';

/**
 * Bài điền từ vào câu. `sentence` đã có sẵn chỗ trống.
 * `onAnswer` nhận chữ người dùng gõ, việc chấm đúng sai nằm trong useQuiz.
 */
export function ContextExercise({
  word,
  sentence,
  answered,
  correct,
  onAnswer,
}: {
  word: Word;
  sentence: string;
  answered: boolean;
  correct?: boolean;
  onAnswer: (value: string) => void;
}) {
  const { styles, colors } = useStyles();
  const { strings } = useI18n();
  const [value, setValue] = useState(''); // chữ người dùng đang gõ
  /** Gửi câu trả lời. Ô trống hoặc đã trả lời thì bỏ qua. */
  const check = () => {
    if (!value.trim() || answered) return;
    Keyboard.dismiss();
    onAnswer(value);
  };
  return (
    <>
      {/* Câu có chỗ trống và nghĩa của từ cần điền. */}
      <View style={styles.question}>
        <Text style={styles.answerExample}>{sentence}</Text>
        <Text style={styles.questionIpa}>
          {strings.quiz.contextHint(word.meaning)}
        </Text>
      </View>
      {/* Ô nhập, trả lời xong thì khóa và đổi màu theo đúng sai. */}
      <TextInput
        accessibilityLabel={strings.quiz.contextInputLabel}
        placeholder={strings.quiz.contextInputPlaceholder}
        placeholderTextColor={colors.muted}
        value={value}
        onChangeText={setValue}
        editable={!answered}
        autoCapitalize="none"
        autoCorrect={false}
        returnKeyType="done"
        onSubmitEditing={check}
        style={[
          styles.contextInput,
          answered &&
            (correct ? styles.contextInputCorrect : styles.contextInputWrong),
        ]}
      />
      {!answered && (
        <PrimaryButton
          label={strings.quiz.contextCheckBtn}
          disabled={!value.trim()}
          onPress={check}
        />
      )}
    </>
  );
}
