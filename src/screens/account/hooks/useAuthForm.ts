import { useState } from 'react';
import { useI18n } from '@/i18n';
import type { ScreenProps } from '@/types/screen';
import { errorMessage } from '@/utils/errorMessage';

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
      if (
        password.length < 6 ||
        Array.from(password).reduce((size, char) => {
          const code = char.codePointAt(0)!;
          return (
            size +
            (code <= 0x7f ? 1 : code <= 0x7ff ? 2 : code <= 0xffff ? 3 : 4)
          );
        }, 0) > 72
      ) {
        setError(auth.invalidPassword);
        return;
      }
      if (
        email.trim() &&
        !/^[a-zA-Z0-9_.+-]+@[a-zA-Z0-9-]+\.[a-zA-Z0-9-.]+$/.test(email.trim())
      ) {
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
