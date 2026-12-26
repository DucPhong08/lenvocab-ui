import { useRef, useState } from 'react';
import { confirmPasswordReset, requestPasswordReset } from '@/api/endpoints';
import { useI18n } from '@/i18n';
import type { ScreenProps } from '@/types/screen';
import { errorMessage } from '@/utils/common';

/** Dạng email hợp lệ, cùng quy tắc với backend. Dùng chung cho form đăng ký, quên mật khẩu và sửa hồ sơ. */
export const EMAIL_REGEX = /^[a-zA-Z0-9_.+-]+@[a-zA-Z0-9-]+\.[a-zA-Z0-9-.]+$/;

/** Đếm số byte UTF-8, vì giới hạn 72 của mật khẩu tính theo byte chứ không theo ký tự. */
const utf8Bytes = (text: string) =>
  Array.from(text).reduce((n, ch) => {
    // Mã ký tự càng lớn thì UTF-8 càng tốn byte, từ 1 đến 4. Chữ tiếng Việt có dấu tốn 2 hoặc 3 byte.
    const cp = ch.codePointAt(0)!;
    return n + (cp <= 0x7f ? 1 : cp <= 0x7ff ? 2 : cp <= 0xffff ? 3 : 4);
  }, 0);

/**
 * Hook giữ dữ liệu và kiểm tra form đăng nhập, đăng ký và quên mật khẩu. Nhận `onAuth` để gọi API.
 * Cách dùng: const form = useAuthForm(onAuth); form.setUsername(text); form.submit();
 */
export function useAuthForm(onAuth: ScreenProps['onAuth']) {
  const { auth } = useI18n().strings;
  const [mode, setModeState] = useState<'login' | 'register' | 'forgot'>('login');
  const [username, setUsername] = useState(''); // khi đăng nhập có thể là email
  const [name, setName] = useState(''); // tên hiển thị, không bắt buộc
  const [email, setEmail] = useState(''); // không bắt buộc
  const [password, setPassword] = useState(''); // chỉ giữ trong bộ nhớ, không lưu xuống máy
  const [error, setError] = useState(''); // câu báo lỗi, rỗng là không có lỗi
  const [notice, setNotice] = useState(''); // thông báo tích cực, ví dụ vừa đổi mật khẩu xong

  // Phần quên mật khẩu.
  const [resetEmail, setResetEmail] = useState('');
  const [otp, setOtp] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [otpSent, setOtpSent] = useState(false);
  const [demoOtp, setDemoOtp] = useState<string | null>(null); // chỉ có khi máy chủ chạy chế độ demo
  const [resetBusy, setResetBusy] = useState(false);
  const resetBusyRef = useRef(false); // chặn bấm hai lần, state chỉ đổi ở lần render sau

  /** Đổi chế độ và xóa thông báo cũ. */
  const setMode = (next: 'login' | 'register' | 'forgot') => {
    setError('');
    setNotice('');
    setModeState(next);
  };

  /** Mở form quên mật khẩu, tự điền email nếu người dùng đã gõ email ở ô đăng nhập. */
  const openForgot = () => {
    setOtp('');
    setNewPassword('');
    setOtpSent(false);
    setDemoOtp(null);
    if (username.includes('@')) setResetEmail(username.trim());
    setMode('forgot');
  };

  /** Đổi email thì mã OTP đã gửi không còn khớp, nên bắt xin lại. */
  const updateResetEmail = (text: string) => {
    setResetEmail(text);
    if (otpSent) {
      setOtpSent(false);
      setDemoOtp(null);
      setOtp('');
    }
  };

  /** Chạy một bước của luồng quên mật khẩu, khóa nút trong lúc chờ máy chủ. */
  const runReset = async (step: () => Promise<void>) => {
    if (resetBusyRef.current) return;
    resetBusyRef.current = true;
    setResetBusy(true);
    try {
      await step();
    } catch (cause) {
      setError(errorMessage(cause, auth.submitError));
    } finally {
      resetBusyRef.current = false;
      setResetBusy(false);
    }
  };

  /** Xin mã OTP gửi về email. */
  const sendOtp = () =>
    runReset(async () => {
      if (!EMAIL_REGEX.test(resetEmail.trim())) {
        setError(auth.emailRequired);
        return;
      }
      const res = await requestPasswordReset(resetEmail);
      setError('');
      setOtpSent(true);
      setDemoOtp(res.demo_otp ?? null);
    });

  /** Đặt mật khẩu mới bằng mã OTP, xong thì về form đăng nhập với email đã điền sẵn. */
  const confirmReset = () =>
    runReset(async () => {
      if (!EMAIL_REGEX.test(resetEmail.trim())) {
        setError(auth.emailRequired);
        return;
      }
      if (!/^\d{6}$/.test(otp.trim())) {
        setError(auth.invalidOtp);
        return;
      }
      if (newPassword.length < 6 || utf8Bytes(newPassword) > 72) {
        setError(auth.invalidPassword);
        return;
      }
      await confirmPasswordReset(resetEmail, otp, newPassword);
      setUsername(resetEmail.trim().toLowerCase());
      setPassword('');
      setOtp('');
      setNewPassword('');
      setOtpSent(false);
      setDemoOtp(null);
      setError('');
      setNotice(auth.resetSuccess);
      setModeState('login');
    });

  /** Kiểm tra rồi gửi form. Lỗi được đưa vào `error`, không ném ra ngoài. */
  const submit = async () => {
    setNotice('');
    // Hai ô bắt buộc ở cả hai chế độ.
    if (!username.trim() || !password) {
      setError(auth.required);
      return;
    }
    // Chỉ kiểm tra định dạng khi đăng ký, vì tài khoản cũ có thể đăng nhập bằng email.
    if (mode === 'register') {
      // Username: 3 đến 30 ký tự, bắt đầu bằng chữ hoặc số, phần sau được thêm _ và dấu chấm.
      if (!/^[a-z0-9][a-z0-9_.]{2,29}$/i.test(username.trim())) {
        setError(auth.invalidUsername);
        return;
      }
      // Mật khẩu: ít nhất 6 ký tự và không quá 72 byte, giống giới hạn của backend.
      if (password.length < 6 || utf8Bytes(password) > 72) {
        setError(auth.invalidPassword);
        return;
      }
      // Email được bỏ trống, có nhập thì phải đúng dạng.
      if (email.trim() && !EMAIL_REGEX.test(email.trim())) {
        setError(auth.invalidEmail);
        return;
      }
    }
    setError('');
    try {
      await onAuth(mode === 'register' ? 'register' : 'login', username, password, name, email);
    } catch (cause) {
      setError(errorMessage(cause, auth.submitError));
    }
  };

  // Trả về giá trị để hiển thị và các hàm set để cập nhật khi người dùng gõ.
  return {
    username,
    email,
    error,
    mode,
    name,
    password,
    notice,
    resetEmail,
    otp,
    newPassword,
    otpSent,
    demoOtp,
    resetBusy,
    setUsername,
    setEmail,
    setError,
    setMode,
    setName,
    setPassword,
    setOtp,
    setNewPassword,
    updateResetEmail,
    openForgot,
    sendOtp,
    confirmReset,
    submit,
  };
}
