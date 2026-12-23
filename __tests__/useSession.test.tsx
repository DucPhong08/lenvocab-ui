import { act } from 'react-test-renderer';
import { authenticate } from '@/api/endpoints';
import { useSession } from '@/app/hooks/useSession';
import { applyStudyReminder } from '@/services/notifications';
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
  session.unmount();
  session = await renderHook(() => useSession());
  expect(session.result.current).toMatchObject({ token: 'token-1', restoringSession: false });
});

test('đăng xuất thì xóa phiên, lịch nhắc và kho từ mà bản app cũ để lại trên máy', async () => {
  await signIn();
  files.set('/documents/lenvocab-offline/cu.0.json', '{}');
  await applyStudyReminder();
  expect([files.size, store.size, scheduled.size]).toEqual([1, 1, 1]);

  await act(async () => session.result.current.signOut());
  expect([files.size, store.size, scheduled.size]).toEqual([0, 0, 0]);
  expect(session.result.current.token).toBeNull();
});

test('phiên hết hạn thì phải đăng nhập lại', async () => {
  await signIn();
  await act(async () => session.result.current.expireSession());
  expect(session.result.current.token).toBeNull();
  expect(store.size).toBe(0);

  jest.mocked(authenticate).mockResolvedValue({ access_token: 'token-2' });
  await signIn();
  expect(session.result.current.token).toBe('token-2');
});
