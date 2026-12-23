import { AppState, type AppStateStatus } from 'react-native';
import { act } from 'react-test-renderer';
import { ApiError } from '@/api/client';
import { getMe, listFlashcards, reviewToday } from '@/api/endpoints';
import { useLearningData } from '@/app/hooks/useLearningData';
import { createId } from '@/utils/common';
import { cards, renderHook, settle, user } from './helpers';

jest.mock('@/api/endpoints');
const due = jest.mocked(reviewToday);
const profile = jest.mocked(getMe);
const page = jest.mocked(listFlashcards);
const noNetwork = new ApiError('mất mạng', 0);

const listeners = new Set<(state: AppStateStatus) => void>();
/** Giả lập hệ thống báo app chuyển trạng thái. */
const setAppState = async (state: AppStateStatus) => {
  AppState.currentState = state;
  await act(async () => listeners.forEach(fn => fn(state)));
  await settle();
};
/** Rời app `ms` mili giây rồi mở lại. */
const leaveFor = async (ms: number) => {
  await setAppState('background');
  jest.setSystemTime(Date.now() + ms);
  await setAppState('active');
};
/** Cho cả ba API tải thành công. */
const online = () => {
  profile.mockResolvedValue(user);
  page.mockResolvedValue({ items: cards(8), total: 8, next_offset: null });
  due.mockResolvedValue(cards(5));
};
/** Cho cả ba API lỗi mạng. */
const goOffline = () => {
  for (const api of [profile, page, due]) api.mockRejectedValue(noNetwork);
};
/** Mở app bằng một tài khoản mới, để không dùng lại bộ nhớ đệm của SWR. */
const openApp = () => {
  const token = createId();
  return renderHook(() => useLearningData(token, onUnauthorized));
};

let app: Awaited<ReturnType<typeof renderHook<ReturnType<typeof useLearningData>>>>;
let onUnauthorized: jest.Mock;

beforeEach(async () => {
  // Giữ nguyên hàng đợi của Promise, chỉ điều khiển đồng hồ và bộ đếm giờ.
  jest.useFakeTimers({ doNotFake: ['nextTick', 'queueMicrotask', 'setImmediate'] });
  listeners.clear();
  AppState.currentState = 'active';
  jest.spyOn(AppState, 'addEventListener').mockImplementation((_type, fn) => {
    const listener = fn as (state: AppStateStatus) => void;
    listeners.add(listener);
    return { remove: () => listeners.delete(listener) } as never;
  });
  online();
  onUnauthorized = jest.fn(async () => {});
  app = await openApp();
});
afterEach(() => {
  app.unmount();
  jest.useRealTimers();
});

test('mở app thì có đủ thẻ và từ đến hạn', () => {
  expect(app.result.current.cards).toHaveLength(8);
  expect(app.result.current.due).toHaveLength(5);
  expect(app.result.current.dataError).toBeNull();
});

test('mở lại app sau một ngày thì cập nhật từ đến hạn', async () => {
  due.mockResolvedValue(cards(7));
  await leaveFor(24 * 3600_000);
  expect(app.result.current.due).toHaveLength(7);
});

test('chỉ rời app vài giây, như khi mở máy ảnh, thì không tải lại', async () => {
  await leaveFor(5_000);
  expect(due).toHaveBeenCalledTimes(1);
});

test('tải lại bị lỗi thì vẫn giữ thẻ đang có và báo ở kho từ', async () => {
  goOffline();
  await leaveFor(3600_000);
  expect(app.result.current.due).toHaveLength(5);
  expect(app.result.current.dataError).toBeNull();
  expect(app.result.current.cardsError).toBe('mất mạng');

  online();
  await act(async () => app.result.current.reloadData());
  expect(app.result.current.cardsError).toBeNull();
});

test('mở app khi mất mạng thì báo lỗi, tải lại được thì hiện thẻ', async () => {
  app.unmount();
  goOffline();
  app = await openApp();
  expect(app.result.current).toMatchObject({ dataError: 'mất mạng', loadingData: false, cards: [] });

  online();
  await act(async () => app.result.current.reloadData());
  expect(app.result.current.dataError).toBeNull();
  expect(app.result.current.cards).toHaveLength(8);
});

test('phiên hết hạn trong lúc rời app thì báo để đăng nhập lại', async () => {
  due.mockRejectedValue(new ApiError('hết phiên', 401));
  await leaveFor(24 * 3600_000);
  expect(onUnauthorized).toHaveBeenCalled();
});

test('chấm xong thì bỏ thẻ khỏi danh sách đến hạn và cập nhật lịch ôn', async () => {
  await act(async () =>
    app.result.current.applyReview({
      user_flashcard_id: 'c1',
      interval_after: 6,
      repetitions_after: 2,
      efactor_after: 2.5,
      next_review_date: '2026-12-28T00:00:00Z',
      message: 'ok',
    }),
  );
  expect(app.result.current.due.map(c => c.user_flashcard_id)).toEqual(['c2', 'c3', 'c4', 'c5']);
  expect(app.result.current.cards[0].interval).toBe(6);
  expect(due).toHaveBeenCalledTimes(1);
});
