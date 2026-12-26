import { Platform } from 'react-native';
import { getLocale } from '@/i18n';

// OAuth client IDs are public configuration, never put a client secret here.
// The backend GOOGLE_WEB_CLIENT_ID must match this web client ID.
export const GOOGLE_AUTH_CONFIG = {
  webClientId: '501763924557-7urbitjif7lbs63evnutcqbcilo98qhr.apps.googleusercontent.com',
  iosClientId: '501763924557-0ojof8tl6tmpesok7kdr225c4rm4o24h.apps.googleusercontent.com',
};

/**
 * Mở hộp chọn tài khoản Google và trả về ID token.
 * Trả null nếu người dùng hủy, ném lỗi đã dịch nếu chưa cấu hình hoặc thất bại.
 */
export async function googleIdToken(): Promise<string | null> {
  const en = getLocale() === 'en';
  if (
    !GOOGLE_AUTH_CONFIG.webClientId ||
    (Platform.OS === 'ios' && !GOOGLE_AUTH_CONFIG.iosClientId)
  ) {
    throw new Error(
      en
        ? 'Google Sign-In is not configured yet. You can sign in with username and password.'
        : 'Đăng nhập Google chưa được thiết lập. Bạn có thể dùng username và mật khẩu.',
    );
  }
  // Load the native SDK only when the configured Google action is requested.
  const {
    GoogleSignin,
    isSuccessResponse,
    isErrorWithCode,
    statusCodes,
  }: typeof import('@react-native-google-signin/google-signin') = require('@react-native-google-signin/google-signin');
  GoogleSignin.configure({
    webClientId: GOOGLE_AUTH_CONFIG.webClientId,
    ...(GOOGLE_AUTH_CONFIG.iosClientId ? { iosClientId: GOOGLE_AUTH_CONFIG.iosClientId } : {}),
    offlineAccess: false,
  });
  try {
    await GoogleSignin.hasPlayServices({ showPlayServicesUpdateDialog: true });
    const result = await GoogleSignin.signIn();
    if (!isSuccessResponse(result)) return null;
    if (!result.data.idToken) {
      throw new Error(
        en
          ? 'Google did not return sign-in credentials. Please try again.'
          : 'Google không trả về thông tin đăng nhập. Vui lòng thử lại.',
      );
    }
    return result.data.idToken;
  } catch (error) {
    if (isErrorWithCode(error)) {
      if (error.code === statusCodes.SIGN_IN_CANCELLED) return null;
      if (error.code === statusCodes.PLAY_SERVICES_NOT_AVAILABLE) {
        throw new Error(
          en
            ? 'Google Play Services is required for Google Sign-In on this device.'
            : 'Thiết bị cần Google Play Services để đăng nhập Google.',
        );
      }
      throw new Error(
        en
          ? 'Unable to sign in with Google. Please try again or use your username.'
          : 'Chưa thể đăng nhập Google. Vui lòng thử lại hoặc dùng username.',
      );
    }
    throw error;
  } finally {
    // The app persists only its own session. Show the account picker on the next attempt.
    await GoogleSignin.signOut().catch(() => {});
  }
}
