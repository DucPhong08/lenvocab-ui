import { useCallback, useEffect, useRef, useState } from 'react';
import RNFS from 'react-native-fs';
import * as Keychain from 'react-native-keychain';
import { authenticate, authenticateGoogle } from '@/api/endpoints';
import { clearCachedCardAudio } from '@/hooks/useAudio';
import { googleIdToken } from '@/services/auth/googleSignIn';
import { cancelDailyStudyReminder } from '@/services/notifications';

const SESSION_SERVICE = 'lenvocab.session'; // tên mục lưu trong Keychain
// Keychain bắt buộc có username, app chỉ dùng phần mật khẩu để giữ token.
const SESSION_USER = 'lenvocab';

/** Xóa kho từ mà các bản app trước đã lưu trên máy. Bản hiện tại không còn dùng thư mục này. */
async function removeOldLearningFiles() {
  const dir = `${RNFS.DocumentDirectoryPath}/lenvocab-offline`;
  if (await RNFS.exists(dir)) await RNFS.unlink(dir);
}

/**
 * Hook phiên đăng nhập: khôi phục, đăng nhập, hết hạn và đăng xuất. Token lưu trong Keychain.
 * Dùng một lần trong AppContent: const { token, signIn, signOut } = useSession();
 */
export function useSession() {
  const [token, setToken] = useState<string | null>(null); // null là chưa đăng nhập
  const [restoringSession, setRestoringSession] = useState(true); // đang đọc phiên đã lưu lúc mở app
  const [authBusy, setAuthBusy] = useState(false);

  useEffect(() => {
    // Chạy một lần khi mở app: đọc phiên trong Keychain để khỏi phải đăng nhập lại.
    let active = true;
    (async () => {
      try {
        const val = await Keychain.getGenericPassword({ service: SESSION_SERVICE });
        if (active && val) setToken(val.password);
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
  /** Chạy `op` để đăng nhập rồi lưu phiên. `op` trả null nghĩa là người dùng hủy. */
  const authenticateSession = useCallback(
    async (op: () => Promise<{ access_token: string } | null>) => {
      if (authInFlight.current) return;
      authInFlight.current = true;
      setAuthBusy(true);
      try {
        const res = await op();
        if (!res) return;
        // Lưu được vào Keychain rồi mới coi là đã đăng nhập.
        await Keychain.setGenericPassword(SESSION_USER, res.access_token, {
          service: SESSION_SERVICE,
        });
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

  /** Bỏ token và âm thanh đã tải, dùng khi máy chủ báo 401. */
  const expireSession = useCallback(async () => {
    await clearCachedCardAudio();
    await Keychain.resetGenericPassword({ service: SESSION_SERVICE }).catch(() => {});
    setToken(null);
  }, []);

  /**
   * Đăng xuất: xóa âm thanh đã tải, phiên trong Keychain và lịch nhắc học.
   * Xóa thất bại thì ném lỗi và vẫn còn đăng nhập.
   */
  const signOut = useCallback(async () => {
    await removeOldLearningFiles();
    await clearCachedCardAudio();
    await Keychain.resetGenericPassword({ service: SESSION_SERVICE });
    // Phiên đã xóa xong, nên không chờ và không báo lỗi khi hủy lịch nhắc.
    cancelDailyStudyReminder().catch(() => {});
    setToken(null);
  }, []);

  return {
    authBusy,
    restoringSession,
    signIn,
    signInGoogle,
    expireSession,
    signOut,
    token,
  };
}
