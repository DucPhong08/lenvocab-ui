import { act, create } from 'react-test-renderer';
import { SWRConfig } from 'swr';
import { getReviewSummary } from '@/api/endpoints';
import { ApiError } from '@/api/client';
import { vi } from '@/i18n';
import { ReviewSummary } from '@/screens/learn/components/ReviewSummary';
import { card, settle } from './helpers';

jest.mock('@/api/endpoints', () => ({ getReviewSummary: jest.fn(), getCardImage: jest.fn() }));

const inDays = (n: number) => new Date(Date.now() + n * 86_400_000).toISOString().slice(0, 10);

async function show() {
  const props = { token: 't', openWord: jest.fn(), onUnauthorized: jest.fn(async () => {}) };
  let view!: ReturnType<typeof create>;
  await act(async () => {
    view = create(
      <SWRConfig value={{ provider: () => new Map() }}>
        <ReviewSummary {...props} />
      </SWRConfig>,
    );
  });
  await settle();
  return { view, props, text: JSON.stringify(view.toJSON()) };
}

test('hiện ngày ôn tới, số từ mỗi mức và mở đúng từ khi bấm', async () => {
  (getReviewSummary as jest.Mock).mockResolvedValue({
    schedule: [{ date: '2026-12-24', count: 2 }, { date: '2026-12-27', count: 0 }],
    upcoming: [card(1, { next_review_date: inDays(1) }), card(2, { next_review_date: inDays(6) })],
    memory: { new: 4, learning: 0, mastered: 3 },
  });
  const { view, props, text } = await show();
  expect(text).toContain(vi.reviewSummary.tomorrow);
  expect(text).toContain(vi.reviewSummary.inDays(6));
  // 24/12/2026 là thứ Năm, 27/12/2026 là Chủ nhật.
  for (const label of [vi.reviewSummary.dayLabel('T5', 2), vi.reviewSummary.dayLabel('CN', 0)]) {
    expect(text).toContain(label);
  }
  // Mức không có từ nào thì không vẽ đoạn màu.
  const parts = view.root.findAll(
    n => (n.type as unknown) === 'View' && [n.props.style].flat().some(s => s?.flex === 4 || s?.flex === 3),
  );
  expect(parts).toHaveLength(2);
  const row = view.root.findAll(
    n => n.props.accessibilityLabel === vi.word.openLabel('word2', 'nghĩa 2') && n.props.onPress,
  )[0];
  act(() => row.props.onPress());
  expect(props.openWord).toHaveBeenCalledWith(
    'c2',
    expect.objectContaining({ word: expect.objectContaining({ term: 'word2' }) }),
  );
  act(() => view.unmount());
});

test('tải lỗi thì ẩn cả phần tóm tắt, hết phiên thì báo cho app', async () => {
  (getReviewSummary as jest.Mock).mockRejectedValue(new ApiError('hết phiên', 401));
  const { view, props } = await show();
  expect(view.toJSON()).toBeNull();
  expect(props.onUnauthorized).toHaveBeenCalled();
  act(() => view.unmount());
});
