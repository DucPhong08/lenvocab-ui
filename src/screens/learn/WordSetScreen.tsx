import { useCallback, useState } from 'react';
import { Text, View } from 'react-native';
import { Layers3, ListChecks, Pencil } from 'lucide-react-native';
import { EmptyState, IconButton, List, TopBar } from '@/components/Chrome';
import { PrimaryButton } from '@/components/PrimaryButton';
import { WordRow } from '@/components/WordRow';
import { getReadySetWords } from '@/data/vocabulary';
import { useI18n } from '@/i18n';
import type { ScreenProps } from '@/types/screen';
import { showAlert } from '@/utils/appAlert';
import { errorMessage } from '@/utils/common';
import { WordSetForm } from './components/WordSetForm';
import { useWordSets, useWordSetWords } from './hooks/useWordSets';
import { useStyles } from './styles/styles';

/**
 * Một bộ từ: học bằng flashcard hoặc quiz, xem từ, sửa và xóa bộ. Chưa có bộ thì hiện form tạo.
 * Bộ tạo sẵn thì chỉ học và xem, không sửa hay xóa được.
 */
export function WordSetScreen(props: ScreenProps) {
  const { wordSet, openWordSet, openWord, goBack, startPractice, cards, token } = props;
  const { styles, colors } = useStyles();
  const { wordSets, common, review } = useI18n().strings;
  const { save, remove } = useWordSets(props);
  const readyWords = getReadySetWords(wordSet?.id);
  const own = useWordSetWords(props, readyWords ? undefined : wordSet);
  const { loading, error, reload } = own;
  const words = readyWords ?? own.words;
  const [editing, setEditing] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const stopEditing = useCallback(() => setEditing(false), []);

  if (!wordSet || editing) {
    return (
      <WordSetForm
        screen={props}
        initial={wordSet && { name: wordSet.name, words }}
        onCancel={wordSet ? stopEditing : goBack}
        onSave={async input => {
          openWordSet(await save(input, wordSet?.id));
          setEditing(false);
        }}
      />
    );
  }

  /** Hỏi xác nhận rồi xóa bộ. Các thẻ vẫn còn trong kho. */
  const confirmDelete = () =>
    showAlert(wordSets.deleteTitle, wordSets.deleteMessage, [
      { text: common.cancel, style: 'cancel' },
      {
        text: wordSets.delete,
        style: 'destructive',
        onPress: async () => {
          setDeleting(true);
          try {
            await remove(wordSet.id);
            goBack();
          } catch (err) {
            setDeleting(false);
            showAlert(wordSets.deleteErrorTitle, errorMessage(err));
          }
        },
      },
    ]);

  return (
    <>
      <TopBar
        title={wordSet.name}
        onBack={goBack}
        // Chưa có đủ từ thì chưa cho sửa, nếu không lưu lại sẽ làm mất các từ chưa tải.
        action={
          !readyWords &&
          !loading &&
          !error && (
            <IconButton
              label={wordSets.edit}
              onPress={() => setEditing(true)}
              icon={<Pencil size={20} color={colors.text} />}
            />
          )
        }
      />
      {error ? (
        <EmptyState
          title={wordSets.loadErrorTitle}
          description={errorMessage(error)}
          action={common.retry}
          onPress={reload}
        />
      ) : loading ? (
        <EmptyState loading title={wordSets.loading} description="" />
      ) : words.length ? (
        <>
          <View style={styles.setActions}>
            <PrimaryButton
              label={wordSets.flashcards}
              icon={Layers3}
              iconPosition="left"
              onPress={() => startPractice(words, 'flashcards')}
              style={styles.fill}
            />
            <PrimaryButton
              label={review.quiz}
              icon={ListChecks}
              iconPosition="left"
              variant="secondary"
              onPress={() => startPractice(words)}
              style={styles.fill}
            />
          </View>
          <Text style={[styles.listCaption, styles.pickCaption]}>
            {wordSets.wordCount(words.length)}
          </Text>
          <List>
            {words.map(word => (
              <WordRow
                key={word.id}
                word={word}
                token={token}
                saved
                // Thẻ kho chưa tải tới thì gửi kèm nội dung để màn chi tiết có dữ liệu.
                onOpen={() =>
                  openWord(
                    word.id,
                    readyWords || cards.some(c => c.user_flashcard_id === word.id)
                      ? undefined
                      : { query: '', filter: 'all', word },
                  )
                }
              />
            ))}
          </List>
        </>
      ) : (
        <EmptyState
          title={wordSets.noWordsTitle}
          description={wordSets.noWordsDescription}
          action={wordSets.pickWords}
          onPress={() => setEditing(true)}
        />
      )}
      {!readyWords && (
        <PrimaryButton
          label={wordSets.delete}
          icon={null}
          variant="secondary"
          disabled={deleting}
          onPress={confirmDelete}
          style={styles.actionTop}
          textStyle={styles.gradeTextForgot}
        />
      )}
    </>
  );
}
