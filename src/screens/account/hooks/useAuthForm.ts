import { useState } from 'react';
import { useI18n } from '@/i18n';
import type { ScreenProps } from '@/types/screen';
import { errorMessage } from '@/utils/common';

/** Đếm số byte UTF-8, vì giới hạn 72 của mật khẩu tính theo byte chứ không theo ký tự. */
const utf8Bytes = (text: string) =>
  Array.from(text).reduce((n, ch) => {
    // Mã ký tự càng lớn thì UTF-8 càng tốn byte, từ 1 đến 4. Chữ tiếng Việt có dấu tốn 2 hoặc 3 byte.
    const cp = ch.codePointAt(0)!;
    return n + (cp <= 0x7f ? 1 : cp <= 0x7ff ? 2 : cp <= 0xffff ? 3 : 4);
  }, 0);

/**
 * Hook giữ dữ liệu và kiểm tra form đăng nhập/đăng ký. Nhận `onAuth` để gọi API.
 * Cách dùng: const form = useAuthForm(onAuth); form.setUsername(text); form.submit();
 */
export function useAuthForm(onAuth: ScreenProps['onAuth']) {
  const { auth } = useI18n().strings;
  const [mode, setMode] = useState<'login' | 'register'>('login'); // đang đăng nhập hay đăng ký
  const [username, setUsername] = useState(''); // khi đăng nhập có thể là email
  const [name, setName] = useState(''); // tên hiển thị, không bắt buộc
  const [email, setEmail] = useState(''); // không bắt buộc
  const [password, setPassword] = useState(''); // chỉ giữ trong bộ nhớ, không lưu xuống máy
  const [error, setError] = useState(''); // câu báo lỗi, rỗng là không có lỗi

  /** Kiểm tra rồi gửi form. Lỗi được đưa vào `error`, không ném ra ngoài. */
  const submit = async () => {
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
      if (email.trim() && !/^[a-zA-Z0-9_.+-]+@[a-zA-Z0-9-]+\.[a-zA-Z0-9-.]+$/.test(email.trim())) {
        setError(auth.invalidEmail);
        return;
      }
    }
    setError('');
    try {
      await onAuth(mode, username, password, name, email);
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
    setUsername,
    setEmail,
    setError,
    setMode,
    setName,
    setPassword,
    submit,
  };
}
