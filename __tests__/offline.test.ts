import { ApiError } from '@/api/client';
import { gradeReview } from '@/api/endpoints';
import { clearLearning, loadLearning, updateLearning } from '@/services/offline/storage';
import { syncLearning } from '@/services/offline/sync';
import { createId } from '@/utils/common';
import { cards, user } from './helpers';

jest.mock('@/api/endpoints');
const grade = jest.mocked(gradeReview);
// Ổ đĩa giả trong __mocks__/react-native-fs.js.
const { files }: { files: Map<string, string> } = require('react-native-fs');

const attempt = (n: number) => ({
  cardId: `c${n}`,
  reviewId: `r${n}`,
  quality: 4,
  createdAt: '2026-12-22T00:00:00Z',
});
const accepted = async (_token: string, id: string) => ({
  user_flashcard_id: id,
  interval_after: 6,
  repetitions_after: 2,
  efactor_after: 2.5,
  next_review_date: '2026-12-28T00:00:00Z',
  message: 'ok',
});

let key: string;
/** Lưu 3 thẻ đến hạn và các lượt ôn đang chờ gửi. */
const seed = (...pending: number[]) =>
  updateLearning(key, cur => ({
    ...cur,
    queue: pending.map(attempt),
    snapshot: { user, cards: cards(3), due: cards(3), total: 3, savedAt: '2026-12-22T00:00:00Z' },
  }));
const sync = (over: Partial<Parameters<typeof syncLearning>[0]> = {}) =>
  syncLearning({
    sessionKey: key,
    token: 't',
    isCurrent: () => true,
    onReview: async () => {},
    onChange: () => {},
    onUnauthorized: async () => {},
    ...over,
  });
const pendingIds = async () => (await loadLearning(key))!.queue.map(q => q.reviewId);

beforeEach(() => {
  grade.mockReset();
  files.clear();
  key = createId();
});

describe('bản lưu trên máy', () => {
  test('file mới nhất bị hỏng thì vẫn đọc được bản trước đó', async () => {
    await seed(1);
    const last = await seed(1, 2);
    const newest = [...files.keys()].find(f => f.endsWith(`.${last.revision % 2}.json`))!;
    files.set(newest, '{"version":1,"queue":[');
    expect(await pendingIds()).toEqual(['r1']);
  });

  test('không ghi email xuống máy', async () => {
    await updateLearning(key, cur => ({
      ...cur,
      snapshot: {
        user: { ...user, email: 'a@example.com' },
        cards: [],
        due: [],
        total: 0,
        savedAt: '2026-12-22T00:00:00Z',
      },
    }));
    const saved = [...files.values()].join();
    expect(saved).toContain('minhanh_01');
    expect(saved).not.toContain('a@example.com');
  });

  test('đăng xuất thì xóa hết và phản hồi đến muộn không ghi lại được', async () => {
    await seed(1);
    expect(files.size).toBe(1);
    await clearLearning(key);
    expect(files.size).toBe(0);
    await expect(seed(1)).rejects.toThrow();
    expect(files.size).toBe(0);
  });
});

describe('gửi các lượt ôn đang chờ', () => {
  test('gửi được thì bỏ khỏi hàng đợi và cập nhật lịch của thẻ', async () => {
    grade.mockImplementation(accepted);
    await seed(1, 2);
    await sync();
    const data = (await loadLearning(key))!;
    expect(data.queue).toEqual([]);
    expect(data.snapshot!.due.map(c => c.user_flashcard_id)).toEqual(['c3']);
    expect(data.snapshot!.cards[0].interval).toBe(6);
  });

  test('mất mạng thì giữ nguyên hàng đợi', async () => {
    grade.mockRejectedValue(new ApiError('mất mạng', 0));
    await seed(1, 2);
    await expect(sync()).rejects.toThrow('mất mạng');
    expect(await pendingIds()).toEqual(['r1', 'r2']);
  });

  test('gửi lại sau khi mất mạng thì dùng đúng mã lượt ôn cũ', async () => {
    grade.mockRejectedValueOnce(new ApiError('mất mạng', 0)).mockImplementation(accepted);
    await seed(1);
    await sync().catch(() => {});
    await sync();
    expect(grade.mock.calls.map(call => call[3])).toEqual(['r1', 'r1']);
  });

  test('máy chủ từ chối một lượt thì đánh dấu lỗi và vẫn gửi lượt sau', async () => {
    grade
      .mockRejectedValueOnce(new ApiError('Không tìm thấy thẻ', 404))
      .mockImplementation(accepted);
    await seed(1, 2);
    await sync();
    expect((await loadLearning(key))!.queue).toEqual([
      expect.objectContaining({ reviewId: 'r1', error: 'Không tìm thấy thẻ' }),
    ]);
  });

  test('hết phiên thì báo ra ngoài và không mất lượt ôn', async () => {
    grade.mockRejectedValue(new ApiError('hết phiên', 401));
    const onUnauthorized = jest.fn(async () => {});
    await seed(1);
    await sync({ onUnauthorized });
    expect(onUnauthorized).toHaveBeenCalledTimes(1);
    expect(await pendingIds()).toEqual(['r1']);
  });

  test('gọi đồng bộ hai lần cùng lúc thì mỗi lượt chỉ gửi một lần', async () => {
    grade.mockImplementation(accepted);
    await seed(1, 2);
    await Promise.all([sync(), sync()]);
    expect(grade).toHaveBeenCalledTimes(2);
  });
});
