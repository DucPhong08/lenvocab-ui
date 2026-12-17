import { useCallback, useEffect, useRef, useState } from 'react';
import * as Keychain from 'react-native-keychain';
import { clearLearning, loadLearning } from '@/services/offline/storage';
import { clearCachedCardAudio } from '@/services/audio/cardAudioCache';
import { createId } from '@/utils/createId';
import { decodeJwtSub } from '@/utils/jwt';
import { authenticate } from '@/api/endpoints/authenticate';
import { authenticateGoogle } from '@/api/endpoints/googleAuth';
import { googleIdToken } from '@/services/auth/googleSignIn';

const SESSION_SERVICE = 'lenvocab.session';
export const EXPIRED_SESSION_PASSWORD = '__expired__';

export function useSession() {
  const [cacheKey, setCacheKey] = useState<string | null>(null);
  const cacheKeyRef = useRef(cacheKey);
  cacheKeyRef.current = cacheKey;
  const [token, setToken] = useState<string | null>(null);
  const [restoringSession, setRestoringSession] = useState(true);
  const [authBusy, setAuthBusy] = useState(false);

  useEffect(() => {
    let active = true;

    Keychain.getGenericPassword({ service: SESSION_SERVICE })
      .then(async value => {
        if (!active || !value) return;
        let key: string | null = /^offline:[0-9a-f-]{36}$/i.test(value.username)
          ? value.username.slice(8)
          : null;
        const storedToken =
          value.password && value.password !== EXPIRED_SESSION_PASSWORD
            ? value.password
            : null;
        if (!key && storedToken) {
          const migratedKey = createId();
          try {
            await Keychain.setGenericPassword(
              `offline:${migratedKey}`,
              storedToken,
              { service: SESSION_SERVICE },
            );
            key = migratedKey;
          } catch {
            /* Keep the existing online session if local metadata cannot be upgraded. */
          }
        }
        if (active) {
          setCacheKey(key);
          setToken(storedToken);
        }
      })
      .catch(() => {})
      .finally(() => {
        if (active) setRestoringSession(false);
      });

    return () => {
      active = false;
    };
  }, []);

  const authInFlight = useRef(false);
  const authenticateSession = useCallback(
    async (operation: () => Promise<{ access_token: string } | null>) => {
      if (authInFlight.current) return;
      authInFlight.current = true;
      setAuthBusy(true);
      try {
        const result = await operation();
        if (!result) return;
        const sub = decodeJwtSub(result.access_token);
        const prevKey = cacheKeyRef.current;
        let key: string | null = null;
        if (prevKey) {
          const existing = await loadLearning(prevKey).catch(() => null);
          const ownerId = existing?.snapshot?.user.id ?? existing?.userId;
          if (existing && (existing.snapshot || existing.queue.length > 0)) {
            const sameUser = !ownerId
              ? true
              : sub
              ? ownerId === sub
              : !result.access_token.includes('.');
            if (sameUser) {
              key = prevKey;
            } else {
              await clearLearning(prevKey).catch(() => {});
              await clearCachedCardAudio();
            }
          }
        }
        if (!key) key = createId();
        await Keychain.setGenericPassword(
          `offline:${key}`,
          result.access_token,
          {
            service: SESSION_SERVICE,
          },
        );
        cacheKeyRef.current = key;
        setCacheKey(key);
        setToken(result.access_token);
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
    ) =>
      authenticateSession(() =>
        authenticate(mode, username, password, name, email),
      ),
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
      await Keychain.setGenericPassword(
        `offline:${key}`,
        EXPIRED_SESSION_PASSWORD,
        {
          service: SESSION_SERVICE,
        },
      ).catch(() => {});
    } else {
      await Keychain.resetGenericPassword({ service: SESSION_SERVICE }).catch(
        () => {},
      );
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
