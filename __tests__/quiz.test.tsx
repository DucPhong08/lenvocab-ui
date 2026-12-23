import { act, create, type ReactTestRenderer } from 'react-test-renderer';
import { vi } from '@/i18n';
import { useQuiz } from '@/screens/learn/hooks/useQuiz';
import { ReviewScreen } from '@/screens/learn/ReviewScreen';
import type { ScreenProps } from '@/types/screen';
import { card, cards, renderHook, user } from './helpers';

/** Props của người có 8 thẻ, trong đó 5 thẻ đến hạn. */
const props = (over: Partial<ScreenProps> = {}) =>
  ({
    user,
    cards: cards(8),
    due: cards(5),
    totalSaved: 8,
    loadingData: false,
    dataError: null,
    navigate: jest.fn(),
    scrollToEnd: jest.fn(),
    scrollToTop: jest.fn(),
    ...over,
  }) as unknown as ScreenProps;
const startQuiz = (over?: Partial<ScreenProps>) => renderHook(() => useQuiz(props(over)));

test('màn Ôn tập ghi đúng số câu của bài quiz sắp mở', async () => {
  let view!: ReactTestRenderer;
  await act(async () => {
    view = create(<ReviewScreen {...props()} />);
  });
  const quiz = await startQuiz();
  expect(quiz.result.current.questions).toHaveLength(5);
  expect(JSON.stringify(view.toJSON())).toContain(vi.review.quizHint(5));
  act(() => view.unmount());
  quiz.unmount();
});

test('mỗi câu có 4 đáp án khác nghĩa và có đáp án đúng', async () => {
  // c2 trùng nghĩa với c1, nên không được làm đáp án nhiễu cho nhau.
  const due = [card(1), card(2, { meaning_vi: 'nghĩa 1' }), ...cards(5).slice(2)];
  const quiz = await startQuiz({ due, cards: due });
  const { options, word } = quiz.result.current;
  expect(options).toHaveLength(4);
  expect(options.map(o => o.id)).toContain(word!.id);
  expect(new Set(options.map(o => o.meaning)).size).toBe(4);
  quiz.unmount();
});

test('làm sai một câu thì điểm và danh sách từ cần xem lại đúng', async () => {
  const quiz = await startQuiz();
  const wrongId = quiz.result.current.word!.id;
  const { total } = quiz.result.current;
  expect(total).toBe(6); // 5 câu chọn nghĩa và 1 câu điền từ

  for (let i = 0; i < total; i++) {
    await act(async () => {
      const q = quiz.result.current;
      if (q.isContext) q.answerContext(`  ${q.word!.term.toUpperCase()} `);
      else if (i === 0) q.selectOption(q.options.find(o => o.id !== q.word!.id)!.id);
      else q.selectOption(q.word!.id);
      // Bấm thêm lần nữa không được tính điểm hai lần.
      q.selectOption(q.word!.id);
    });
    await act(async () => quiz.result.current.nextQuestion());
  }
  expect(quiz.result.current).toMatchObject({ done: true, score: 5 });
  expect(quiz.result.current.missed.map(w => w.id)).toEqual([wrongId]);

  // Ôn lại chỉ gồm từ vừa sai.
  await act(async () => quiz.result.current.retryMissed());
  expect(quiz.result.current.questions.map(w => w.id)).toEqual([wrongId]);
  quiz.unmount();
});

test('hết từ đến hạn thì lấy từ trong kho', async () => {
  const quiz = await startQuiz({ due: [] });
  expect(quiz.result.current.questions).toHaveLength(8);
  quiz.unmount();
});

test('mỗi lượt quiz trộn thứ tự câu, lấy từ khắp kho và đổi từ của câu điền', async () => {
  const library = cards(25).map(c => ({ ...c, example_1: `I see ${c.keyword} here.` }));
  const orders = new Set<string>();
  const asked = new Set<string>();
  const fillIns = new Set<string>();
  for (let i = 0; i < 12; i++) {
    const quiz = await startQuiz({ due: [], cards: library });
    const { questions, context } = quiz.result.current;
    expect(new Set(questions.map(w => w.id)).size).toBe(10);
    orders.add(questions.map(w => w.id).join());
    questions.forEach(w => asked.add(w.id));
    fillIns.add(context!.word.id);
    quiz.unmount();
  }
  expect(orders.size).toBeGreaterThan(1);
  expect(asked.size).toBeGreaterThan(10);
  expect(fillIns.size).toBeGreaterThan(1);
});

test('có thẻ đến hạn thì vẫn hỏi 10 thẻ đứng đầu, chỉ đổi thứ tự', async () => {
  const quiz = await startQuiz({ due: cards(15), cards: cards(25) });
  const ids = quiz.result.current.questions.map(w => w.id).sort();
  expect(ids).toEqual(cards(10).map(c => c.user_flashcard_id).sort());
  quiz.unmount();
});
