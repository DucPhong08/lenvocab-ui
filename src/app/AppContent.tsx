import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type ComponentType,
} from 'react';
import {
  AccessibilityInfo,
  ActivityIndicator,
  Alert,
  Animated,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StatusBar,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Bookmark } from 'lucide-react-native';
import { ApiError } from '@/api/client';
import type { UserPreferences } from '@/api/contracts';
import {
  deleteAccount,
  gradeReview,
  linkGoogle,
  updatePreferences,
} from '@/api/endpoints';
import { SyncNotice } from '@/components/Chrome';
import { AudioContext } from '@/hooks/useAudio';
import { EffectsContext, useReduceMotion } from '@/hooks/useEffects';
import { useI18n } from '@/i18n';
import { AuthScreen } from '@/screens/account/AuthScreen';
import { OnboardingScreen } from '@/screens/account/OnboardingScreen';
import { ProfileScreen } from '@/screens/account/ProfileScreen';
import { SyncScreen } from '@/screens/account/SyncScreen';
import { CameraScreen } from '@/screens/discover/CameraScreen';
import { HomeScreen } from '@/screens/discover/HomeScreen';
import { OfflineScanScreen } from '@/screens/discover/OfflineScanScreen';
import { ResultsScreen } from '@/screens/discover/ResultsScreen';
import { WordScreen } from '@/screens/discover/WordScreen';
import { FlashcardsScreen } from '@/screens/learn/FlashcardsScreen';
import { HistoryScreen } from '@/screens/learn/HistoryScreen';
import { QuizScreen } from '@/screens/learn/QuizScreen';
import { ReviewScreen } from '@/screens/learn/ReviewScreen';
import { SavedScreen } from '@/screens/learn/SavedScreen';
import { googleIdToken } from '@/services/auth/googleSignIn';
import { scheduleDailyStudyReminder } from '@/services/notifications';
import { layout } from '@/theme';
import type { Screen, ScreenProps } from '@/types/screen';
import { errorMessage } from '@/utils/common';
import { AppTabs, useAppStyles } from './AppTabs';
import { useLearningData } from './hooks/useLearningData';
import { useScanFlow } from './hooks/useScanFlow';
import {
  useScreenMotion,
  useScreenNavigation,
} from './hooks/useScreenNavigation';
import { useSession } from './hooks/useSession';
import { useVocabularyLibrary } from './hooks/useVocabularyLibrary';

/** Tên màn hình và component tương ứng. Thiếu màn nào trong kiểu Screen thì TypeScript báo lỗi. */
const SCREENS = {
  home: HomeScreen,
  camera: CameraScreen,
  'offline-scan': OfflineScanScreen,
  results: ResultsScreen,
  word: WordScreen,
  saved: SavedScreen,
  review: ReviewScreen,
  flashcards: FlashcardsScreen,
  quiz: QuizScreen,
  history: HistoryScreen,
  profile: ProfileScreen,
  sync: SyncScreen,
  onboarding: OnboardingScreen,
  auth: AuthScreen,
} satisfies Record<Screen, ComponentType<ScreenProps>>;

/** Khóa của một việc đang chạy: `ref` để chặn ngay, `setBusy` để giao diện vẽ lại. */
type BusyLock = { ref: { current: boolean }; setBusy: (busy: boolean) => void };

/**
 * Hook chống bấm hai lần, trả [busy, lock]. `busy` để vẽ giao diện, `lock` truyền cho runAuthed.
 * Cần thêm ref vì state chỉ đổi ở lần render sau, hai lần bấm sát nhau vẫn lọt qua.
 */
function useBusyLock(): [boolean, BusyLock] {
  const [busy, setBusy] = useState(false); // đang chạy, dùng để vẽ giao diện
  const ref = useRef(false); // khóa có hiệu lực ngay, không chờ lần render sau
  return [busy, { ref, setBusy }];
}

/**
 * Khung chính của app: ghép các hook dữ liệu, tạo props chung rồi hiện màn hình đang mở,
 * thanh tab và thông báo.
 */
export function AppContent() {
  const { styles, colors } = useAppStyles();
  const { strings } = useI18n();
  // Callback đọc chuỗi qua ref để luôn đúng ngôn ngữ mà không phải tạo lại khi đổi ngôn ngữ.
  const stringsRef = useRef(strings);
  stringsRef.current = strings;

  const nav = useScreenNavigation(); // màn đang mở và các hàm chuyển màn
  const { screen, navigate, goBack, resetToAuth } = nav;
  const [sceneId, setSceneId] = useState('desk'); // chủ đề mẫu đang chọn
  const [deletingAccount, deletingAccountLock] = useBusyLock(); // đang xóa tài khoản
  const [preferencesBusy, preferencesLock] = useBusyLock(); // đang lưu cài đặt
  const [googleLinkBusy, googleLinkLock] = useBusyLock(); // đang liên kết Google
  const [feedback, setFeedback] = useState(''); // thông báo ngắn đang hiện, chuỗi rỗng là không có

  const expiringSession = useRef(false); // đang xử lý hết phiên, chặn xử lý hai lần
  const sessionExpiredRef = useRef(false); // mất phiên do hết hạn, không phải tự đăng xuất

  /** Hiện thông báo ngắn ở cuối màn hình và đọc cho trình đọc màn hình. */
  const showFeedback = useCallback((msg: string) => {
    setFeedback(msg);
    AccessibilityInfo.announceForAccessibility(msg);
  }, []);
  useEffect(() => {
    // Tự ẩn thông báo sau 2,6 giây.
    if (!feedback) return;
    const timer = setTimeout(() => setFeedback(''), 2600);
    return () => clearTimeout(timer);
  }, [feedback]);

  const reduceMotion = useReduceMotion(); // hệ thống có bật giảm chuyển động không
  const session = useSession(); // token và các hàm đăng nhập, đăng xuất
  const { token, cacheKey, signOut, expireSession } = session;
  // Token mới nhất, để việc bất đồng bộ biết người dùng đã đổi tài khoản giữa chừng.
  const currentToken = useRef(token);
  currentToken.current = token;

  /**
   * Xử lý phiên hết hạn (401): bỏ token, báo người dùng và về màn đăng nhập.
   * Nhiều request cùng gặp 401 thì chỉ chạy một lần.
   */
  const handleUnauthorized = useCallback(async () => {
    if (!currentToken.current || expiringSession.current) return;
    expiringSession.current = true;
    sessionExpiredRef.current = true;
    try {
      await expireSession();
      showFeedback(stringsRef.current.offline.sessionExpired);
      resetToAuth();
    } finally {
      expiringSession.current = false;
    }
  }, [expireSession, resetToAuth, showFeedback]);

  // Hồ sơ, kho thẻ, thẻ đến hạn và hàng đợi điểm ôn.
  const learning = useLearningData(token, handleUnauthorized, cacheKey);
  // Chọn ảnh, quét bằng AI và lịch sử quét.
  const scanFlow = useScanFlow({
    navigate,
    onUnauthorized: handleUnauthorized,
    reloadUser: learning.reloadUser,
    sceneId,
    setSceneId,
    token,
  });
  // Lưu từ, xóa thẻ, tìm từ. Cần dữ liệu của learning và scanFlow nên phải gọi sau hai hook đó.
  const vocab = useVocabularyLibrary({
    cards: learning.cards,
    due: learning.due,
    applyCard: learning.applyCard,
    deleteCard: learning.removeCard,
    onUnauthorized: handleUnauthorized,
    reloadCards: learning.reloadCards,
    reloadDue: learning.reloadDue,
    scanResult: scanFlow.scanResult,
    imageUri: scanFlow.imageUri,
    showFeedback,
    token,
    requestSignIn: nav.requestSignIn,
  });

  // Chưa có hồ sơ thì coi như bật hoạt ảnh.
  const animationsEnabled =
    learning.user?.preferences?.animations_enabled ?? true;
  // Chỉ chạy hiệu ứng khi cả cài đặt trong app lẫn hệ thống đều cho phép.
  const { fade, scrollToEnd } = useScreenMotion(
    screen,
    nav.scrollRef,
    animationsEnabled && !reduceMotion,
  );

  // Khi token đổi hoặc mất: xóa kết quả quét của phiên cũ và rời màn hình đang mở.
  const previousToken = useRef(token);
  useEffect(() => {
    if (previousToken.current && previousToken.current !== token) {
      scanFlow.resetScan();
      // Hết hạn thì mời đăng nhập lại, còn lại thì về trang chủ.
      if (sessionExpiredRef.current) {
        sessionExpiredRef.current = false;
        resetToAuth();
      } else {
        navigate('home');
      }
    }
    previousToken.current = token;
  }, [navigate, resetToAuth, scanFlow, token]);

  useEffect(() => {
    // Đăng nhập xong thì lưu tiếp từ đang lưu dở, không có thì về trang chủ.
    if (!token || screen !== 'auth') return;
    const id = nav.pendingSave.current;
    navigate(id ? 'results' : 'home');
    if (id) vocab.toggleSaved(id);
  }, [nav.pendingSave, navigate, screen, token, vocab]);

  useEffect(() => {
    // Đăng nhập xong thì đặt lịch nhắc học mỗi ngày. Không đặt được thì bỏ qua.
    if (token) scheduleDailyStudyReminder().catch(() => {});
  }, [token]);

  /**
   * Chạy một việc cần đăng nhập: chặn bấm trùng bằng `lock`, xử lý 401, bỏ qua lỗi của phiên cũ.
   * Có `fallbackTitle` thì lỗi hiện bằng Alert, không có thì ném lỗi cho nơi gọi.
   */
  const runAuthed = async (
    action: (authToken: string) => Promise<void>,
    fallbackTitle?: string,
    lock?: BusyLock,
  ) => {
    if (!token || lock?.ref.current) return;
    if (lock) {
      lock.ref.current = true;
      lock.setBusy(true);
    }
    // Nhớ token lúc bắt đầu, để sau khi chờ mạng biết tài khoản có đổi không.
    const reqToken = token;
    try {
      await action(reqToken);
    } catch (err) {
      if (currentToken.current !== reqToken) return;
      if (err instanceof ApiError && err.status === 401) {
        await handleUnauthorized();
        if (!fallbackTitle) throw err;
        return;
      }
      if (!fallbackTitle) throw err;
      Alert.alert(fallbackTitle, errorMessage(err));
    } finally {
      if (lock) {
        lock.ref.current = false;
        lock.setBusy(false);
      }
    }
  };

  /** Đăng xuất ngay và xóa dữ liệu trên máy. */
  const logoutNow = useCallback(async () => {
    try {
      await signOut();
    } catch {
      // Chưa xóa được dữ liệu trên máy thì báo lỗi và vẫn giữ đăng nhập.
      const p = stringsRef.current.profile;
      Alert.alert(p.logoutErrorTitle, p.logoutErrorMessage);
      return;
    }
    scanFlow.resetScan();
    navigate('home');
  }, [navigate, scanFlow, signOut]);

  /** Đăng xuất. Còn lượt ôn chưa gửi thì hỏi trước, vì đăng xuất sẽ xóa chúng. */
  const logout = async () => {
    if (!learning.reviewQueue.length) {
      await logoutNow();
      return;
    }
    Alert.alert(strings.offline.logoutTitle, strings.offline.logoutMessage, [
      { text: strings.common.continue, style: 'cancel' },
      {
        text: strings.offline.retry,
        onPress: () =>
          learning
            .syncReviews()
            .catch(c =>
              Alert.alert(strings.offline.syncErrorTitle, errorMessage(c)),
            ),
      },
      {
        text: strings.offline.logout,
        style: 'destructive',
        onPress: () => logoutNow(),
      },
    ]);
  };

  /** Xóa tài khoản trên máy chủ rồi đăng xuất. */
  const onDeleteAccount = () =>
    runAuthed(
      async authToken => {
        await deleteAccount(authToken);
        if (currentToken.current !== authToken) return;
        await signOut();
        scanFlow.resetScan();
        navigate('home');
        showFeedback(stringsRef.current.profile.deleteAccountSuccess);
      },
      stringsRef.current.profile.deleteAccountErrorTitle,
      deletingAccountLock,
    );

  /** Chấm điểm một thẻ. Có chỗ lưu trên máy thì ghi vào hàng đợi rồi đồng bộ, không thì gửi thẳng. */
  const submitReview = async (
    id: string,
    quality: number,
    reviewId: string,
  ) => {
    if (!token) return;
    // Trường hợp thường gặp: ghi vào hàng đợi trên máy, mất mạng cũng không mất điểm.
    if (cacheKey) {
      await learning.queueReview(id, quality, reviewId);
      return;
    }
    // Không có mã phiên để lưu trên máy thì gửi thẳng lên máy chủ.
    await runAuthed(async authToken => {
      const res = await gradeReview(authToken, id, quality, reviewId);
      if (currentToken.current !== authToken) return;
      await learning.applyReview(res);
      // Vừa chấm thẻ đến hạn cuối cùng thì tải lại dữ liệu.
      if (learning.due.length <= 1) learning.reloadData().catch(() => {});
    });
  };

  /** Lưu cài đặt rồi tải lại hồ sơ để hiện đúng giá trị máy chủ đã nhận. */
  const onPreferencesChange = (prefs: Partial<UserPreferences>) =>
    runAuthed(
      async authToken => {
        await updatePreferences(authToken, prefs);
        if (currentToken.current === authToken) await learning.reloadUser();
      },
      stringsRef.current.profile.preferencesErrorTitle,
      preferencesLock,
    );

  /** Liên kết tài khoản Google. Người dùng hủy thì bỏ qua. */
  const onGoogleLink = () =>
    runAuthed(
      async authToken => {
        const idToken = await googleIdToken();
        if (!idToken || currentToken.current !== authToken) return;
        await linkGoogle(authToken, idToken);
        if (currentToken.current !== authToken) return;
        await learning.reloadUser();
        const p = stringsRef.current.profile;
        Alert.alert(p.googleLinkedTitle, p.googleLinkedMessage);
      },
      stringsRef.current.profile.googleLinkErrorTitle,
      googleLinkLock,
    );

  /**
   * Gom dữ liệu và hàm từ các hook vào một object, rồi truyền cho màn hình đang mở
   * bằng <ActiveScreen {...props} /> ở cuối file. Mỗi màn hình chỉ lấy ra những prop nó cần.
   *
   * Dữ liệu đến từ đâu (muốn sửa cách hoạt động thì sửa trong hook tương ứng):
   * - session  (useSession): đăng nhập, đăng xuất, token
   * - learning (useLearningData): hồ sơ, kho thẻ, thẻ đến hạn, điểm ôn chờ gửi
   * - vocab    (useVocabularyLibrary): lưu thẻ, xóa thẻ, tìm từ theo id
   * - scanFlow (useScanFlow): chọn ảnh, quét ảnh, lịch sử quét
   * - nav      (useScreenNavigation): chuyển màn và dữ liệu mang theo khi chuyển màn
   * Dòng viết gọn như `token,` nghĩa là `token: token`, lấy biến hoặc hàm khai báo ở phía trên.
   *
   * Thêm một prop mới:
   * 1. Khai báo kiểu trong ScreenProps (src/types/screen.ts).
   * 2. Thêm một dòng vào object này.
   * 3. Lấy nó ra ở tham số của màn hình cần dùng, ví dụ function HomeScreen({ propMoi }).
   */
  const props: ScreenProps = {
    // ===== Phiên đăng nhập và chuyển màn (hầu hết màn hình dùng) =====
    token, // mã đăng nhập gửi kèm API, null là khách hoặc phiên đã hết hạn
    navigate, // mở màn hình khác: navigate('saved')
    goBack, // về màn trước, trả false khi đang ở trang chủ

    // ===== Học offline và đồng bộ điểm ôn (SyncScreen) =====
    // true khi đang hiện bản lưu trên máy vì mất mạng hoặc máy chủ chưa trả về.
    // Các màn khác cũng dùng: Profile khóa cài đặt, Word ẩn nút xóa thẻ, Saved tìm trên máy.
    offline: learning.usingCache,
    cachedCount: learning.cachedCount, // số thẻ có trong bản lưu trên máy
    savedAt: learning.savedAt, // thời điểm lưu, null nếu chưa có bản lưu
    reviewQueue: learning.reviewQueue, // các lượt chấm điểm chưa gửi lên máy chủ
    // Phải gửi điểm trước rồi mới tải lại, để lịch ôn nhận về đã tính các điểm vừa gửi.
    syncReviews: async () => {
      await learning.syncReviews();
      await learning.reloadData();
    },
    discardReview: learning.discardReview, // bỏ một lượt chờ theo reviewId, điểm đó không được gửi
    syncingReviews: learning.syncingReviews, // đang gửi điểm, dùng để khóa nút
    syncError: learning.syncError, // lỗi khi gửi lên máy chủ, null là không lỗi
    storageError: learning.storageError, // lỗi đọc hoặc ghi bản lưu trên máy, null là không lỗi

    // ===== Luyện tập với danh sách từ chọn sẵn =====
    practiceWords: nav.practiceWords, // từ để làm quiz, undefined khi mở quiz bình thường (QuizScreen)
    startPractice: nav.startPractice, // nhận danh sách từ rồi mở màn quiz (ResultsScreen)

    // ===== Quét ảnh: chủ đề mẫu và ảnh đang chọn =====
    sceneId, // id chủ đề mẫu đang chọn, ví dụ 'desk' (CameraScreen, ResultsScreen)
    setSceneId, // đổi chủ đề mẫu (CameraScreen, HomeScreen, WordScreen)
    imageUri: scanFlow.imageUri, // đường dẫn ảnh đã chụp hoặc chọn, null là đang dùng ảnh mẫu
    scan: scanFlow.scan, // gửi ảnh cho AI, chưa có ảnh thì mở từ mẫu (CameraScreen)

    // ===== Xem chi tiết một từ (WordScreen) =====
    wordId: nav.wordId, // id từ đang xem, bắt đầu bằng 'scan:' nếu là từ vừa quét
    wordBack: nav.wordBack, // màn đã mở chi tiết từ, dự phòng khi không có goBack
    savedSearch: nav.savedSearch, // nội dung đang tìm ở kho từ, để quay lại đúng chỗ cũ
    openWord: nav.openWord, // mở chi tiết: openWord(id) (HomeScreen, ResultsScreen, SavedScreen)

    // ===== Kho từ đã lưu =====
    saved: vocab.saved, // danh sách id đã lưu, để biết một từ đã có trong kho chưa
    totalSaved: learning.totalSaved, // tổng số thẻ trong tài khoản, có thể nhiều hơn số đã tải về
    hasMoreCards: learning.hasMoreCards, // còn trang thẻ chưa tải (SavedScreen)
    loadingMoreCards: learning.loadingMoreCards, // đang tải thẻ, dùng để khóa nút "Xem thêm"
    loadMoreCards: learning.loadMoreCards, // tải trang thẻ kế tiếp

    // ===== Cài đặt học (ProfileScreen) =====
    onPreferencesChange, // lưu cài đặt, chỉ gửi trường cần đổi: onPreferencesChange({ voice_speed: 1 })
    preferencesBusy, // đang lưu cài đặt, dùng để khóa các lựa chọn

    // ===== Lưu và xóa thẻ =====
    toggleSaved: vocab.toggleSaved, // lưu từ vừa quét, không có chức năng bỏ lưu (ResultsScreen, WordScreen)
    removeCard: vocab.removeCard, // xóa thẻ khỏi tài khoản (WordScreen)

    // ===== Lịch sử quét, chỉ giữ trong bộ nhớ nên tắt app là mất =====
    history: scanFlow.history, // các lần đã quét, mới nhất ở đầu (HistoryScreen, ProfileScreen)
    openHistory: scanFlow.openHistory, // mở lại một lần quét (HistoryScreen)

    // ===== Cuộn trang: màn hình nằm trong ScrollView của file này nên phải nhờ qua props =====
    scrollToEnd, // xuống cuối, khi quiz hiện nhận xét đúng sai
    scrollToTop: nav.scrollToTop, // lên đầu, khi sang câu mới hoặc đổi đăng nhập/đăng ký

    // ===== Quét ảnh: kết quả và chọn vật trong ảnh =====
    selectImage: scanFlow.selectImage, // đổi ảnh cần quét, truyền null để bỏ ảnh
    selectObject: scanFlow.selectObject, // chuyển sang học vật khác trong cùng ảnh (ResultsScreen)
    selectingObject: scanFlow.selectingObject, // đang lấy từ vựng của vật vừa chọn
    scanResult: scanFlow.scanResult, // kết quả AI trả về, null là chưa quét (ResultsScreen, WordScreen)
    scanning: scanFlow.scanning, // đang chờ AI, dùng để khóa nút (CameraScreen)
    saving: vocab.saving, // đang lưu thẻ và tải ảnh lên
    currentScanSaved: vocab.currentScanSaved, // kết quả đang xem đã lưu đủ cả thẻ và ảnh

    // ===== Dữ liệu học, dùng ở nhiều màn hình =====
    user: learning.user, // hồ sơ người dùng, null là khách hoặc chưa tải xong
    cards: learning.cards, // các thẻ đã tải về, chưa chắc là toàn bộ kho
    due: learning.due, // thẻ đến hạn ôn hôm nay, đã bỏ các thẻ đang chờ gửi điểm
    loadingData: learning.loadingData, // đang tải và chưa có gì để hiện
    dataError: learning.dataError, // câu báo lỗi khi tải dữ liệu, null là không lỗi
    reloadData: learning.reloadData, // tải lại hồ sơ, kho thẻ và thẻ đến hạn
    wordForId: vocab.wordForId, // đổi id thành dữ liệu từ để hiển thị (ResultsScreen, WordScreen)
    submitReview, // chấm điểm một thẻ: submitReview(id, quality, reviewId) (FlashcardsScreen)

    // ===== Tài khoản: AuthScreen và ProfileScreen =====
    onAuth: session.signIn, // đăng nhập hoặc đăng ký bằng username (AuthScreen)
    onGoogleAuth: session.signInGoogle, // đăng nhập bằng Google (AuthScreen)
    onGoogleLink, // gắn Google vào tài khoản đang đăng nhập (ProfileScreen)
    googleLinkBusy, // đang liên kết Google, dùng để khóa nút
    onLogout: logout, // đăng xuất, còn điểm chưa gửi thì hỏi trước (ProfileScreen)
    onUnauthorized: handleUnauthorized, // gọi khi API trả 401: báo hết phiên và về màn đăng nhập
    onDeleteAccount, // xóa tài khoản trên máy chủ rồi đăng xuất (ProfileScreen)
    deletingAccount, // đang xóa tài khoản, dùng để khóa nút
    authBusy: session.authBusy, // đang đăng nhập, dùng để khóa ô nhập và nút (AuthScreen)
    authBack: nav.authBack.current, // màn trước khi đăng nhập, chỉ là dự phòng cho goBack
  };

  // Ẩn thanh tab ở các màn cần tập trung: giới thiệu, đăng nhập và hai màn học.
  const showTabs = !['onboarding', 'auth', 'quiz', 'flashcards'].includes(
    screen,
  );
  // Chờ đọc phiên đã lưu, tránh nháy giao diện khách rồi mới thành đã đăng nhập.
  if (session.restoringSession) {
    return (
      <SafeAreaView style={styles.loading}>
        <ActivityIndicator
          color={colors.primaryText}
          accessibilityLabel={strings.auth.loadingSession}
        />
      </SafeAreaView>
    );
  }

  // Đếm lượt ôn đang chờ gửi và lượt bị máy chủ từ chối, để hiện trong SyncNotice.
  let pendingReviews = 0;
  let failedReviews = 0;
  for (const q of learning.reviewQueue) {
    if (q.error) failedReviews += 1;
    else pendingReviews += 1;
  }

  // Lấy component của màn đang mở, ví dụ screen là 'home' thì ActiveScreen là HomeScreen.
  // Tên biến phải viết hoa chữ đầu để JSX hiểu đây là component.
  const ActiveScreen = SCREENS[screen];
  return (
    // Lồng từ ngoài vào trong:
    // EffectsContext > AudioContext > SafeAreaView > KeyboardAvoidingView > nội dung, thông báo, thanh tab.
    // Hai Provider không vẽ gì, chỉ chia sẻ `value` cho mọi component bên trong mà không cần truyền props.
    <EffectsContext.Provider
      value={{
        animationsEnabled, // có chạy hoạt ảnh không (LottieAnimation dùng)
        // Có phát âm hiệu ứng không (useSoundEffects dùng).
        // `?.` là chưa có hồ sơ thì không lỗi, `?? true` là chưa có giá trị thì mặc định bật.
        soundEnabled: learning.user?.preferences?.sound_effects_enabled ?? true,
      }}
    >
      {/* Dữ liệu cho hook useAudio, tức là mọi nút loa trong app. */}
      <AudioContext.Provider
        value={{
          token, // để tải âm thanh của thẻ từ máy chủ
          offline: learning.usingCache, // mất mạng thì chỉ phát được âm thanh có sẵn
          speed: learning.user?.preferences?.voice_speed ?? 1, // tốc độ đọc trong cài đặt, mặc định là 1
          onUnauthorized: handleUnauthorized, // gọi khi máy chủ trả 401 (hết phiên)
        }}
      >
        {/* Chừa chỗ cho tai thỏ ở trên và thanh điều hướng của máy ở dưới. */}
        <SafeAreaView edges={['top', 'bottom']} style={styles.container}>
          {/* Chữ và biểu tượng trên thanh trạng thái màu tối, vì nền app sáng. */}
          <StatusBar barStyle="dark-content" />
          {/* Tránh bàn phím che ô nhập.
              iOS cần 'padding', Android đã có adjustResize trong AndroidManifest.xml. */}
          <KeyboardAvoidingView
            style={styles.container}
            behavior={Platform.OS === 'ios' ? 'padding' : undefined}
          >
            {/* Mờ dần khi chuyển màn: `fade` tăng từ 0 đến 1 trong useScreenMotion. */}
            <Animated.View style={[styles.container, { opacity: fade }]}>
              {/* Vùng cuộn dọc chung cho mọi màn hình, nên từng màn không cần tự bọc ScrollView. */}
              <ScrollView
                ref={nav.scrollRef} // để scrollToTop và scrollToEnd điều khiển được
                keyboardShouldPersistTaps="handled" // đang mở bàn phím vẫn bấm được nút ngay lần đầu
                keyboardDismissMode="on-drag" // kéo trang thì ẩn bàn phím
                showsVerticalScrollIndicator={false} // ẩn thanh cuộn
                contentContainerStyle={styles.scrollContent} // nội dung ngắn vẫn cao bằng màn hình
                key={screen} // đổi màn thì tạo vùng cuộn mới, không giữ vị trí cũ
              >
                {/* Dải báo offline và đồng bộ, bấm vào để mở màn đồng bộ.
                    Khách không có gì để đồng bộ, còn màn sync đã tự hiện chi tiết nên không cần dải này. */}
                {!!token && screen !== 'sync' && (
                  <SyncNotice
                    cached={learning.usingCache} // đang dùng bản lưu trên máy
                    pending={pendingReviews} // số lượt ôn chờ gửi
                    failed={failedReviews} // số lượt bị máy chủ từ chối
                    syncing={learning.syncingReviews} // đang gửi
                    storageError={learning.storageError} // lỗi đọc hoặc ghi trên máy
                    onPress={() => navigate('sync')}
                  />
                )}
                {/* Khung trang chung: rộng tối đa 600, có lề hai bên. */}
                <View style={layout.page}>
                  {/* Màn hình đang mở. {...props} truyền tất cả props đã gom ở trên thay vì viết từng cái. */}
                  <ActiveScreen {...props} />
                </View>
              </ScrollView>
            </Animated.View>
            {/* Thông báo ngắn nổi ở cuối màn hình, ví dụ "Đã lưu". Chỉ hiện khi `feedback` có chữ.
                Cú pháp {điều kiện && <X />}: điều kiện đúng thì vẽ X, sai thì không vẽ gì. */}
            {!!feedback && (
              <View
                style={[
                  styles.toast,
                  // Có thanh tab thì đặt cao hơn để không bị che.
                  showTabs ? styles.toastWithTabs : styles.toastWithoutTabs,
                ]}
                accessibilityLiveRegion="polite" // trình đọc màn hình tự đọc khi nội dung đổi
              >
                <Bookmark size={16} color={colors.onOverlay} />
                <Text style={styles.toastText}>{feedback}</Text>
              </View>
            )}
            {/* Thanh tab dưới cùng. Nằm ngoài ScrollView nên luôn đứng yên khi cuộn. */}
            {showTabs && (
              <AppTabs
                screen={screen} // để tô sáng tab đang mở
                wordBack={nav.wordBack} // màn chi tiết từ thì sáng tab đã mở nó
                navigate={navigate} // bấm tab thì chuyển màn
              />
            )}
          </KeyboardAvoidingView>
        </SafeAreaView>
      </AudioContext.Provider>
    </EffectsContext.Provider>
  );
}
