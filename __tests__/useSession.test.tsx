import { act } from 'react-test-renderer';
import { authenticate } from '@/api/endpoints';
import { useSession } from '@/app/hooks/useSession';
import { scheduleDailyStudyReminder } from '@/services/notifications';
import { loadLearning, updateLearning } from '@/services/offline/storage';
import { renderHook } from './helpers';

jest.mock('@/api/endpoints');
// Ổ đĩa, Keychain và lịch thông báo giả trong thư mục __mocks__.
const { files } = require('react-native-fs');
const { store } = require('react-native-keychain');
const { scheduled } = require('@notifee/react-native');

type Session = Awaited<ReturnType<typeof renderHook<ReturnType<typeof useSession>>>>;
let session: Session;
const signIn = () =>
  act(async () => session.result.current.signIn('login', 'minhanh_01', 'matkhau', ''));

beforeEach(async () => {
  for (const mock of [files, store, scheduled]) mock.clear();
  jest.mocked(authenticate).mockResolvedValue({ access_token: 'token-1' });
  session = await renderHook(() => useSession());
});
afterEach(() => session.unmount());

test('đăng nhập rồi mở lại app thì vẫn còn phiên', async () => {
  await signIn();
  const { token, cacheKey } = session.result.current;
  session.unmount();
  session = await renderHook(() => useSession());
  expect(session.result.current).toMatchObject({ token, cacheKey, restoringSession: false });
  expect(token).toBe('token-1');
});

test('đăng xuất thì xóa phiên, dữ liệu học và lịch nhắc', async () => {
  await signIn();
  const key = session.result.current.cacheKey!;
  await updateLearning(key, cur => cur);
  await scheduleDailyStudyReminder();
  expect([files.size, store.size, scheduled.size]).toEqual([1, 1, 1]);

  await act(async () => session.result.current.signOut());
  expect([files.size, store.size, scheduled.size]).toEqual([0, 0, 0]);
  expect(session.result.current.token).toBeNull();
});

test('phiên hết hạn thì giữ lượt ôn chưa gửi để đăng nhập lại dùng tiếp', async () => {
  await signIn();
  const key = session.result.current.cacheKey!;
  const attempt = { cardId: 'c1', reviewId: 'r1', quality: 4, createdAt: '2026-12-22T00:00:00Z' };
  await updateLearning(key, cur => ({ ...cur, queue: [attempt] }));

  await act(async () => session.result.current.expireSession());
  expect(session.result.current.token).toBeNull();

  jest.mocked(authenticate).mockResolvedValue({ access_token: 'token-2' });
  await signIn();
  expect(session.result.current).toMatchObject({ token: 'token-2', cacheKey: key });
  expect((await loadLearning(key))!.queue).toEqual([attempt]);
});
