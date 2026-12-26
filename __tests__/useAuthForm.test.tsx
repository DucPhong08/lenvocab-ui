import { act } from 'react-test-renderer';
import { confirmPasswordReset, requestPasswordReset } from '@/api/endpoints';
import { vi } from '@/i18n';
import { useAuthForm } from '@/screens/account/hooks/useAuthForm';
import { renderHook } from './helpers';

jest.mock('@/api/endpoints', () => ({
  requestPasswordReset: jest.fn(),
  confirmPasswordReset: jest.fn(),
}));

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

/** Mở form quên mật khẩu và trả về hook để gõ tiếp. */
async function openForgot(typed = '') {
  const form = await renderHook(() => useAuthForm(jest.fn(async () => {})));
  await act(async () => form.result.current.setUsername(typed));
  await act(async () => form.result.current.openForgot());
  return form;
}

test('quên mật khẩu: email trống hoặc sai thì báo lỗi và không gọi máy chủ', async () => {
  const form = await openForgot();
  await act(async () => form.result.current.updateResetEmail('khong-phai-email'));
  await act(async () => form.result.current.sendOtp());
  expect(form.result.current.error).toBe(vi.auth.emailRequired);
  expect(requestPasswordReset).not.toHaveBeenCalled();
  form.unmount();
});

test('quên mật khẩu: tự điền email đã gõ ở ô đăng nhập', async () => {
  const form = await openForgot('cu@example.com');
  expect(form.result.current.mode).toBe('forgot');
  expect(form.result.current.resetEmail).toBe('cu@example.com');
  form.unmount();
});

test('quên mật khẩu: gửi OTP, đặt mật khẩu mới rồi về đăng nhập với email đã điền', async () => {
  (requestPasswordReset as jest.Mock).mockResolvedValue({ message: 'ok', expires_in: 600, demo_otp: '123456' });
  (confirmPasswordReset as jest.Mock).mockResolvedValue({ message: 'PASSWORD_RESET_SUCCESS' });
  const form = await openForgot();
  await act(async () => form.result.current.updateResetEmail('Minh@Example.com'));
  await act(async () => form.result.current.sendOtp());
  expect(requestPasswordReset).toHaveBeenCalledWith('Minh@Example.com');
  expect(form.result.current.otpSent).toBe(true);
  expect(form.result.current.demoOtp).toBe('123456');

  // Mã sai dạng và mật khẩu ngắn bị chặn trước khi gọi máy chủ.
  await act(async () => form.result.current.setOtp('12ab'));
  await act(async () => form.result.current.confirmReset());
  expect(form.result.current.error).toBe(vi.auth.invalidOtp);
  await act(async () => form.result.current.setOtp('123456'));
  await act(async () => form.result.current.setNewPassword('12345'));
  await act(async () => form.result.current.confirmReset());
  expect(form.result.current.error).toBe(vi.auth.invalidPassword);
  expect(confirmPasswordReset).not.toHaveBeenCalled();

  await act(async () => form.result.current.setNewPassword('matkhau-moi'));
  await act(async () => form.result.current.confirmReset());
  expect(confirmPasswordReset).toHaveBeenCalledWith('Minh@Example.com', '123456', 'matkhau-moi');
  expect(form.result.current.mode).toBe('login');
  expect(form.result.current.username).toBe('minh@example.com');
  expect(form.result.current.notice).toBe(vi.auth.resetSuccess);
  form.unmount();
});

test('quên mật khẩu: đổi email sau khi gửi thì phải xin lại mã', async () => {
  (requestPasswordReset as jest.Mock).mockResolvedValue({ message: 'ok', expires_in: 600 });
  const form = await openForgot();
  await act(async () => form.result.current.updateResetEmail('a@example.com'));
  await act(async () => form.result.current.sendOtp());
  expect(form.result.current.otpSent).toBe(true);
  await act(async () => form.result.current.updateResetEmail('b@example.com'));
  expect(form.result.current.otpSent).toBe(false);
  form.unmount();
});

test('quên mật khẩu: máy chủ từ chối OTP thì hiện lý do và ở lại form', async () => {
  (requestPasswordReset as jest.Mock).mockResolvedValue({ message: 'ok', expires_in: 600 });
  (confirmPasswordReset as jest.Mock).mockRejectedValue(new Error('Mã OTP không đúng hoặc đã hết hạn.'));
  const form = await openForgot();
  await act(async () => form.result.current.updateResetEmail('a@example.com'));
  await act(async () => form.result.current.sendOtp());
  await act(async () => form.result.current.setOtp('654321'));
  await act(async () => form.result.current.setNewPassword('matkhau-moi'));
  await act(async () => form.result.current.confirmReset());
  expect(form.result.current.error).toBe('Mã OTP không đúng hoặc đã hết hạn.');
  expect(form.result.current.mode).toBe('forgot');
  form.unmount();
});
