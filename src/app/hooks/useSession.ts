import { useCallback, useEffect, useRef, useState } from 'react';
import * as Keychain from 'react-native-keychain';
import { authenticate, authenticateGoogle } from '@/api/endpoints';
import { clearCachedCardAudio } from '@/hooks/useAudio';
import { googleIdToken } from '@/services/auth/googleSignIn';
import { clearLearning, loadLearning } from '@/services/offline/storage';
import { createId, decodeJwtSub } from '@/utils/common';

const SESSION_SERVICE = 'lenvocab.session';
const EXPIRED_SESSION_PASSWORD = '__expired__';

export function useSession() {
  const [cacheKey, setCacheKey] = useState<string | null>(null);
  const cacheKeyRef = useRef(cacheKey);
  cacheKeyRef.current = cacheKey;
  const [token, setToken] = useState<string | null>(null);
  const [restoringSession, setRestoringSession] = useState(true);
  const [authBusy, setAuthBusy] = useState(false);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const val = await Keychain.getGenericPassword({ service: SESSION_SERVICE });
        if (!active || !val) return;
        let key = /^offline:[0-9a-f-]{36}$/i.test(val.username) ? val.username.slice(8) : null;
        const stored =
          val.password && val.password !== EXPIRED_SESSION_PASSWORD ? val.password : null;
        if (!key && stored) {
          const migrated = createId();
          try {
            await Keychain.setGenericPassword(`offline:${migrated}`, stored, {
              service: SESSION_SERVICE,
            });
            key = migrated;
          } catch {}
        }
        if (active) {
          setCacheKey(key);
          setToken(stored);
        }
      } catch {
      } finally {
        if (active) setRestoringSession(false);
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  const authInFlight = useRef(false);
  const authenticateSession = useCallback(
    async (op: () => Promise<{ access_token: string } | null>) => {
      if (authInFlight.current) return;
      authInFlight.current = true;
      setAuthBusy(true);
      try {
        const res = await op();
        if (!res) return;
        const sub = decodeJwtSub(res.access_token);
        const prevKey = cacheKeyRef.current;
        let key: string | null = null;
        if (prevKey) {
          const existing = await loadLearning(prevKey).catch(() => null);
          const ownerId = existing?.snapshot?.user.id ?? existing?.userId;
          if (existing && (existing.snapshot || existing.queue.length > 0)) {
            const same = !ownerId
              ? true
              : sub
              ? ownerId === sub
              : !res.access_token.includes('.');
            if (same) key = prevKey;
            else {
              await clearLearning(prevKey).catch(() => {});
              await clearCachedCardAudio();
            }
          }
        }
        key ??= createId();
        await Keychain.setGenericPassword(`offline:${key}`, res.access_token, {
          service: SESSION_SERVICE,
        });
        cacheKeyRef.current = key;
        setCacheKey(key);
        setToken(res.access_token);
      } finally {
        authInFlight.current = false;
        setAuthBusy(false);
      }
    },
    [],
  );

  const signIn = useCallback(
    (
      mode: 'login' | 'register',
      username: string,
      password: string,
      name: string,
      email?: string,
    ) => authenticateSession(() => authenticate(mode, username, password, name, email)),
    [authenticateSession],
  );
  const signInGoogle = useCallback(
    () =>
      authenticateSession(async () => {
        const idToken = await googleIdToken();
        return idToken ? authenticateGoogle(idToken) : null;
      }),
    [authenticateSession],
  );

  const expireSession = useCallback(async () => {
    const key = cacheKeyRef.current;
    if (key) {
      await Keychain.setGenericPassword(`offline:${key}`, EXPIRED_SESSION_PASSWORD, {
        service: SESSION_SERVICE,
      }).catch(() => {});
    } else {
      await Keychain.resetGenericPassword({ service: SESSION_SERVICE }).catch(() => {});
    }
    setToken(null);
  }, []);

  const signOut = useCallback(async () => {
    if (cacheKeyRef.current) await clearLearning(cacheKeyRef.current);
    await clearCachedCardAudio();
    await Keychain.resetGenericPassword({ service: SESSION_SERVICE });
    cacheKeyRef.current = null;
    setToken(null);
    setCacheKey(null);
  }, []);

  return {
    authBusy,
    restoringSession,
    signIn,
    signInGoogle,
    expireSession,
    signOut,
    token,
    cacheKey,
  };
}
