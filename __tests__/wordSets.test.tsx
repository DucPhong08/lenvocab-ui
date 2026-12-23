import { act, create, type ReactTestInstance } from 'react-test-renderer';
import { SWRConfig } from 'swr';
import { deleteWordSet, listFlashcards, listWordSets, saveWordSet } from '@/api/endpoints';
import { cardWord } from '@/api/wordMappers';
import { getReadySets } from '@/data/vocabulary';
import { vi } from '@/i18n';
import { WordSetScreen } from '@/screens/learn/WordSetScreen';
import { WordSetsScreen } from '@/screens/learn/WordSetsScreen';
import { useFlashcards } from '@/screens/learn/hooks/useFlashcards';
import type { ScreenProps } from '@/types/screen';
import { closeAlert, currentAlert } from '@/utils/appAlert';
import { card, cards, renderHook, settle, user } from './helpers';

jest.mock('@/api/endpoints', () => ({
  MAX_WORD_SET_CARDS: 100,
  deleteWordSet: jest.fn(),
  listFlashcards: jest.fn(),
  listWordSets: jest.fn(),
  saveWordSet: jest.fn(),
}));

const screenProps = (over: Partial<ScreenProps>) =>
  ({
    token: 't',
    user,
    cards: cards(3),
    totalSaved: 3,
    openWordSet: jest.fn(),
    goBack: jest.fn(),
    startPractice: jest.fn(),
    onUnauthorized: jest.fn(async () => {}),
    ...over,
  } as unknown as ScreenProps);

/** Vẽ màn bộ từ với bộ nhớ SWR riêng cho mỗi bài. */
async function show(props: ScreenProps, Screen = WordSetScreen) {
  let view!: ReturnType<typeof create>;
  await act(async () => {
    view = create(
      <SWRConfig value={{ provider: () => new Map() }}>
        <Screen {...props} />
      </SWRConfig>,
    );
  });
  await settle();
  const press = (label: string) =>
    act(async () => {
      view.root
        .findAll((n: ReactTestInstance) => n.props.accessibilityLabel === label && n.props.onPress)[0]
        .props.onPress();
    });
  return { view, press };
}

beforeEach(() => {
  jest.clearAllMocks();
  (listWordSets as jest.Mock).mockResolvedValue([]);
});

test('tạo bộ: gửi tên và các từ đã chọn, bỏ chọn thì không gửi', async () => {
  const saved = { id: 's1', name: 'Nhà bếp', card_ids: ['c1'] };
  (saveWordSet as jest.Mock).mockResolvedValue(saved);
  const props = screenProps({});
  const { view, press } = await show(props);
  const name = view.root.findAll(
    n => n.props.accessibilityLabel === vi.wordSets.nameLabel && n.props.onChangeText,
  )[0];
  act(() => name.props.onChangeText('  Nhà bếp '));
  await press('word1, nghĩa 1');
  await press('word2, nghĩa 2');
  await press('word2, nghĩa 2');
  await press(vi.wordSets.save(1));
  expect(saveWordSet).toHaveBeenCalledWith('t', { name: 'Nhà bếp', card_ids: ['c1'] }, undefined);
  expect(props.openWordSet).toHaveBeenCalledWith(saved);
  act(() => view.unmount());
});

test('mở bộ: kho thiếu thẻ thì hỏi máy chủ, rồi học đúng các từ của bộ', async () => {
  (listFlashcards as jest.Mock).mockResolvedValue({ items: [card(1), card(9)] });
  const props = screenProps({ wordSet: { id: 's1', name: 'Bếp', card_ids: ['c1', 'c9'] } });
  const { view, press } = await show(props);
  expect(listFlashcards).toHaveBeenCalledWith('t', 0, { wordSetId: 's1', limit: 100 });
  await press(vi.wordSets.flashcards);
  const [words, mode] = (props.startPractice as jest.Mock).mock.calls[0];
  expect(words.map((w: { id: string }) => w.id)).toEqual(['c1', 'c9']);
  expect(mode).toBe('flashcards');
  act(() => view.unmount());
});

test('mở bộ: kho đã đủ thẻ thì không gọi máy chủ', async () => {
  const { view } = await show(
    screenProps({ wordSet: { id: 's1', name: 'Bếp', card_ids: ['c1', 'c2'] } }),
  );
  expect(listFlashcards).not.toHaveBeenCalled();
  act(() => view.unmount());
});

test('sửa bộ giữ các từ đang có, xóa bộ phải xác nhận trước', async () => {
  const wordSet = { id: 's1', name: 'Bếp', card_ids: ['c1', 'c2'] };
  (saveWordSet as jest.Mock).mockResolvedValue(wordSet);
  const props = screenProps({ wordSet });
  const { view, press } = await show(props);
  await press(vi.wordSets.edit);
  await press('word2, nghĩa 2');
  await press('word3, nghĩa 3');
  await press(vi.wordSets.save(2));
  expect(saveWordSet).toHaveBeenCalledWith('t', { name: 'Bếp', card_ids: ['c1', 'c3'] }, 's1');

  await press(vi.wordSets.delete);
  expect(deleteWordSet).not.toHaveBeenCalled();
  const alert = currentAlert();
  await act(async () => closeAlert(alert.id, alert.buttons.find(b => b.style === 'destructive')));
  await settle();
  expect(deleteWordSet).toHaveBeenCalledWith('t', 's1');
  expect(props.goBack).toHaveBeenCalled();
  act(() => view.unmount());
});

test('bộ tạo sẵn: Free bị khóa, Plus mở được và học đủ 20 từ', async () => {
  const [first] = getReadySets('vi');
  const free = screenProps({ navigate: jest.fn() });
  const locked = await show(free, WordSetsScreen);
  await locked.press(first.name);
  expect(free.openWordSet).not.toHaveBeenCalled();
  const alert = currentAlert();
  expect(alert.title).toBe(vi.wordSets.plusOnlyTitle);
  act(() => closeAlert(alert.id));
  act(() => locked.view.unmount());

  const plus = screenProps({ user: { ...user, account_tier: 'PREMIUM' } });
  const open = await show(plus, WordSetsScreen);
  await open.press(first.name);
  expect(plus.openWordSet).toHaveBeenCalledWith(first);
  act(() => open.view.unmount());

  const study = screenProps({ wordSet: first });
  const { view, press } = await show(study);
  expect(listFlashcards).not.toHaveBeenCalled();
  expect(view.root.findAll(n => n.props.label === vi.wordSets.delete)).toHaveLength(0);
  await press(vi.wordSets.flashcards);
  expect((study.startPractice as jest.Mock).mock.calls[0][0]).toHaveLength(20);
  act(() => view.unmount());
});

test('học theo bộ: chỉ chấm điểm thẻ đến hạn', async () => {
  const submitReview = jest.fn(async () => {});
  const practiceWords = cards(2).map(c => cardWord(c));
  const due = [card(2)];
  const { result, unmount } = await renderHook(() =>
    useFlashcards({
      due,
      loadingData: false,
      dataError: null,
      submitReview,
      user,
      practiceWords,
    }),
  );
  expect(result.current.gradable).toBe(false);
  await act(() => result.current.grade(4));
  expect(submitReview).not.toHaveBeenCalled();
  act(() => result.current.next());
  expect(result.current.gradable).toBe(true);
  await act(() => result.current.grade(4));
  expect(submitReview).toHaveBeenCalledWith('c2', 4, expect.any(String));
  expect(result.current.word).toBeUndefined();
  unmount();
});
