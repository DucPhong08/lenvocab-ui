import { AppState, type AppStateStatus } from 'react-native';
import { act } from 'react-test-renderer';
import { ApiError } from '@/api/client';
import { getMe, gradeReview, listFlashcards, reviewToday } from '@/api/endpoints';
import { useLearningData } from '@/app/hooks/useLearningData';
import { createId } from '@/utils/common';
import { cards, renderHook, settle, user } from './helpers';

jest.mock('@/api/endpoints');
const due = jest.mocked(reviewToday);
const profile = jest.mocked(getMe);
const page = jest.mocked(listFlashcards);
const grade = jest.mocked(gradeReview);
const offline = new ApiError('mất mạng', 0);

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
/** Cho đồng hồ chạy tới. */
const wait = async (ms: number) => {
  await act(async () => {
    jest.advanceTimersByTime(ms);
  });
  await settle();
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
  profile.mockResolvedValue(user);
  page.mockResolvedValue({ items: cards(8), total: 8, next_offset: null });
  due.mockResolvedValue(cards(5));
  onUnauthorized = jest.fn(async () => {});
  const token = createId(); // mỗi bài một tài khoản, để không dùng lại bộ nhớ đệm của SWR
  const cacheKey = createId();
  app = await renderHook(() => useLearningData(token, onUnauthorized, cacheKey));
});
afterEach(() => {
  app.unmount();
  jest.useRealTimers();
});

test('mở app thì có đủ thẻ và từ đến hạn', () => {
  expect(app.result.current.cards).toHaveLength(8);
  expect(app.result.current.due).toHaveLength(5);
  expect(app.result.current.usingCache).toBe(false);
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

test('mở lại app khi mất mạng thì dùng bản lưu, có mạng thì tự cập nhật', async () => {
  for (const api of [profile, page, due]) api.mockRejectedValue(offline);
  await leaveFor(3600_000);
  expect(app.result.current.usingCache).toBe(true);
  expect(app.result.current.due).toHaveLength(5);
  expect(app.result.current.dataError).toBeNull();

  profile.mockResolvedValue(user);
  page.mockResolvedValue({ items: cards(8), total: 8, next_offset: null });
  due.mockResolvedValue(cards(7));
  await wait(30_000);
  expect(app.result.current.usingCache).toBe(false);
  expect(app.result.current.due).toHaveLength(7);

  // Đã có mạng lại thì thôi thử.
  const calls = due.mock.calls.length;
  await wait(120_000);
  expect(due).toHaveBeenCalledTimes(calls);
});

test('phiên hết hạn trong lúc rời app thì báo để đăng nhập lại', async () => {
  due.mockRejectedValue(new ApiError('hết phiên', 401));
  await leaveFor(24 * 3600_000);
  expect(onUnauthorized).toHaveBeenCalled();
});

test('gửi điểm đang chờ trước rồi mới tải từ đến hạn', async () => {
  grade.mockRejectedValue(offline);
  await act(async () => app.result.current.queueReview('c1', 4, 'r1'));
  await settle();
  expect(app.result.current.reviewQueue).toHaveLength(1);
  expect(app.result.current.due).toHaveLength(4); // thẻ vừa chấm được ẩn ngay

  const order: string[] = [];
  grade.mockImplementation(async (_token, id) => {
    order.push('gửi điểm');
    return {
      user_flashcard_id: id,
      interval_after: 1,
      repetitions_after: 1,
      efactor_after: 2.5,
      next_review_date: '2026-12-24T00:00:00Z',
      message: 'ok',
    };
  });
  due.mockImplementation(async () => {
    order.push('tải từ đến hạn');
    return cards(5).slice(1);
  });
  await leaveFor(3600_000);
  expect(order).toEqual(['gửi điểm', 'tải từ đến hạn']);
  expect(app.result.current.reviewQueue).toHaveLength(0);
  expect(app.result.current.due).toHaveLength(4);
});
