import { useCallback, useEffect, useRef, useState } from 'react';
import * as Keychain from 'react-native-keychain';
import { authenticate, authenticateGoogle } from '@/api/endpoints';
import { clearCachedCardAudio } from '@/hooks/useAudio';
import { googleIdToken } from '@/services/auth/googleSignIn';
import { cancelDailyStudyReminder } from '@/services/notifications';
import { clearLearning, loadLearning } from '@/services/offline/storage';
import { createId, decodeJwtSub } from '@/utils/common';

const SESSION_SERVICE = 'lenvocab.session'; // tên mục lưu trong Keychain
// Đánh dấu phiên hết hạn: mất token nhưng còn mã phiên, để đăng nhập lại vẫn giữ lượt ôn chưa gửi.
const EXPIRED_SESSION_PASSWORD = '__expired__';

/**
 * Hook phiên đăng nhập: khôi phục, đăng nhập, hết hạn và đăng xuất. Token lưu trong Keychain.
 * `cacheKey` là mã ngẫu nhiên để đặt tên cho dữ liệu offline của phiên.
 * Dùng một lần trong AppContent: const { token, signIn, signOut } = useSession();
 */
export function useSession() {
  const [cacheKey, setCacheKey] = useState<string | null>(null); // mã đặt tên cho dữ liệu offline
  const cacheKeyRef = useRef(cacheKey); // bản mới nhất, cho hàm bất đồng bộ đọc
  cacheKeyRef.current = cacheKey;
  const [token, setToken] = useState<string | null>(null); // null là chưa đăng nhập
  const [restoringSession, setRestoringSession] = useState(true); // đang đọc phiên đã lưu lúc mở app
  const [authBusy, setAuthBusy] = useState(false); // đang đăng nhập

  useEffect(() => {
    // Chạy một lần khi mở app: đọc phiên trong Keychain để khỏi phải đăng nhập lại.
    let active = true;
    (async () => {
      try {
        const val = await Keychain.getGenericPassword({ service: SESSION_SERVICE });
        if (!active || !val) return;
        // Username trong Keychain có dạng offline:<uuid>, không phải tên tài khoản.
        let key = /^offline:[0-9a-f-]{36}$/i.test(val.username) ? val.username.slice(8) : null;
        const stored =
          val.password && val.password !== EXPIRED_SESSION_PASSWORD ? val.password : null;
        // Phiên lưu trước đây chưa có mã offline thì tạo bổ sung.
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

  const authInFlight = useRef(false); // chặn gửi đăng nhập hai lần
  /**
   * Chạy `op` để đăng nhập rồi lưu phiên. `op` trả null nghĩa là người dùng hủy.
   * Cùng chủ tài khoản thì dùng tiếp dữ liệu offline, khác chủ thì xóa.
   */
  const authenticateSession = useCallback(
    async (op: () => Promise<{ access_token: string } | null>) => {
      if (authInFlight.current) return;
      authInFlight.current = true;
      setAuthBusy(true);
      try {
        const res = await op();
        if (!res) return;
        // `sub` là id người dùng trong token, dùng để so với chủ của dữ liệu offline trên máy.
        const sub = decodeJwtSub(res.access_token);
        const prevKey = cacheKeyRef.current;
        let key: string | null = null;
        if (prevKey) {
          const existing = await loadLearning(prevKey).catch(() => null);
          const ownerId = existing?.snapshot?.user.id ?? existing?.userId;
          if (existing && (existing.snapshot || existing.queue.length > 0)) {
            // Không biết dữ liệu cũ của ai thì vẫn giữ, tránh mất lượt ôn chưa gửi.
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
        // Không có dữ liệu cũ dùng tiếp được thì tạo mã phiên mới.
        key ??= createId();
        // Lưu được vào Keychain rồi mới coi là đã đăng nhập.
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

  /** Đăng nhập hoặc đăng ký bằng username. Ném lỗi để form hiển thị. */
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
  /** Đăng nhập bằng Google. Người dùng hủy thì không làm gì. */
  const signInGoogle = useCallback(
    () =>
      authenticateSession(async () => {
        const idToken = await googleIdToken();
        return idToken ? authenticateGoogle(idToken) : null;
      }),
    [authenticateSession],
  );

  /** Bỏ token nhưng giữ dữ liệu offline, dùng khi máy chủ báo 401. */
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

  /**
   * Đăng xuất: xóa dữ liệu offline, âm thanh, phiên trong Keychain và lịch nhắc học.
   * Xóa thất bại thì ném lỗi và vẫn còn đăng nhập.
   */
  const signOut = useCallback(async () => {
    if (cacheKeyRef.current) await clearLearning(cacheKeyRef.current);
    await clearCachedCardAudio();
    await Keychain.resetGenericPassword({ service: SESSION_SERVICE });
    // Phiên đã xóa xong, nên không hủy được lịch nhắc thì vẫn đăng xuất.
    await cancelDailyStudyReminder().catch(() => {});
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
