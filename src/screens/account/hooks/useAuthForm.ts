import { useState } from 'react';
import { useI18n } from '@/i18n';
import type { ScreenProps } from '@/types/screen';
import { errorMessage } from '@/utils/common';

const utf8Bytes = (text: string) =>
  Array.from(text).reduce((n, ch) => {
    const cp = ch.codePointAt(0)!;
    return n + (cp <= 0x7f ? 1 : cp <= 0x7ff ? 2 : cp <= 0xffff ? 3 : 4);
  }, 0);

export function useAuthForm(onAuth: ScreenProps['onAuth']) {
  const { auth } = useI18n().strings;
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [username, setUsername] = useState('');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');

  const submit = async () => {
    if (!username.trim() || !password) {
      setError(auth.required);
      return;
    }
    if (mode === 'register') {
      if (!/^[a-z0-9][a-z0-9_.]{2,29}$/i.test(username.trim())) {
        setError(auth.invalidUsername);
        return;
      }
      if (password.length < 6 || utf8Bytes(password) > 72) {
        setError(auth.invalidPassword);
        return;
      }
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
