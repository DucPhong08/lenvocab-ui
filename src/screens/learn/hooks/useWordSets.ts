import useSWR from 'swr';
import type { WordSet } from '@/api/contracts';
import {
  deleteWordSet,
  listFlashcards,
  listWordSets,
  MAX_WORD_SET_CARDS,
  saveWordSet,
  type WordSetInput,
} from '@/api/endpoints';
import { cardWord } from '@/api/wordMappers';
import { useI18n } from '@/i18n';
import type { ScreenProps } from '@/types/screen';
import { swrConfig } from '@/utils/swrConfig';

/**
 * Hook danh sách bộ từ. `save` và `remove` sửa luôn danh sách đang giữ, lỗi thì ném cho nơi gọi.
 * Cách dùng: const { sets, save } = useWordSets(props); await save({ name, card_ids });
 */
export function useWordSets({
  token,
  onUnauthorized,
}: Pick<ScreenProps, 'token' | 'onUnauthorized'>) {
  const { data, error, mutate } = useSWR(
    token ? ['word-sets', token] : null,
    ([, t]) => listWordSets(t),
    swrConfig(onUnauthorized),
  );
  return {
    sets: data,
    error,
    reload: () => mutate().catch(() => {}),
    /** Tạo bộ mới, hoặc sửa bộ có sẵn khi truyền `id`. */
    save: async (input: WordSetInput, id?: string) => {
      const saved = await saveWordSet(token!, input, id);
      await mutate(
        list => list && (id ? list.map(s => (s.id === id ? saved : s)) : [...list, saved]),
        { revalidate: false },
      );
      return saved;
    },
    remove: async (id: string) => {
      await deleteWordSet(token!, id);
      await mutate(list => list?.filter(s => s.id !== id), { revalidate: false });
    },
  };
}

/** Hook lấy các từ của một bộ. Kho trên máy đã đủ từ thì dùng luôn, thiếu mới hỏi máy chủ. */
export function useWordSetWords(
  { token, cards, onUnauthorized }: Pick<ScreenProps, 'token' | 'cards' | 'onUnauthorized'>,
  wordSet?: WordSet,
) {
  const { locale } = useI18n();
  const ids = new Set(wordSet?.card_ids);
  const local = cards.filter(c => ids.has(c.user_flashcard_id));
  const complete = local.length === ids.size;
  const { data, error, mutate } = useSWR(
    token && wordSet && !complete ? ['word-set-cards', token, wordSet.id, wordSet.card_ids] : null,
    async ([, t, id]) =>
      (await listFlashcards(t, 0, { wordSetId: id, limit: MAX_WORD_SET_CARDS })).items,
    swrConfig(onUnauthorized),
  );
  return {
    words: (complete ? local : data ?? local).map(c => cardWord(c, locale)),
    loading: !complete && !data && !error,
    error: complete ? undefined : error,
    reload: () => mutate().catch(() => {}),
  };
}
