import { act } from 'react-test-renderer';
import { vi } from '@/i18n';
import { useAuthForm } from '@/screens/account/hooks/useAuthForm';
import { renderHook } from './helpers';

/** Điền form rồi bấm gửi, trả về câu báo lỗi. */
async function submit(
  mode: 'login' | 'register',
  username: string,
  password: string,
  email = '',
  onAuth: jest.Mock = jest.fn(async () => {}),
) {
  const form = await renderHook(() => useAuthForm(onAuth));
  await act(async () => {
    form.result.current.setMode(mode);
    form.result.current.setUsername(username);
    form.result.current.setPassword(password);
    form.result.current.setEmail(email);
  });
  await act(async () => form.result.current.submit());
  const { error } = form.result.current;
  form.unmount();
  return { error, onAuth };
}

test.each([
  ['bỏ trống mật khẩu', 'minhanh', '', '', vi.auth.required],
  ['tên chỉ có 2 ký tự', 'ab', '123456', '', vi.auth.invalidUsername],
  ['tên có dấu cách', 'minh anh', '123456', '', vi.auth.invalidUsername],
  ['mật khẩu 5 ký tự', 'minhanh', '12345', '', vi.auth.invalidPassword],
  ['mật khẩu dài hơn 72 byte dù chưa tới 72 ký tự', 'minhanh', 'ế'.repeat(25), '', vi.auth.invalidPassword],
  ['email sai dạng', 'minhanh', '123456', 'minhanh@', vi.auth.invalidEmail],
])('đăng ký, %s: báo lỗi và không gửi', async (_name, username, password, email, message) => {
  const { error, onAuth } = await submit('register', username, password, email);
  expect(error).toBe(message);
  expect(onAuth).not.toHaveBeenCalled();
});

test('đăng ký hợp lệ, bỏ trống email thì vẫn gửi', async () => {
  const { error, onAuth } = await submit('register', 'minhanh_01', '123456');
  expect(error).toBe('');
  expect(onAuth).toHaveBeenCalledWith('register', 'minhanh_01', '123456', '', '');
});

test('tài khoản cũ đăng nhập được bằng email', async () => {
  const { onAuth } = await submit('login', 'cu@example.com', '12345');
  expect(onAuth).toHaveBeenCalledTimes(1);
});

test('máy chủ từ chối thì hiện lý do', async () => {
  const onAuth = jest.fn(async () => {
    throw new Error(vi.auth.invalidUsername);
  });
  expect((await submit('login', 'minhanh', '123456', '', onAuth)).error).toBe(
    vi.auth.invalidUsername,
  );
});
