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
import type { Asset } from 'react-native-image-picker';
import { ApiError } from '@/api/client';
import { activatePlusTrial } from '@/api/endpoints/activatePlusTrial';
import type { UserPreferences } from '@/api/contracts';
import {
  deleteAccount,
  deleteAvatar,
  gradeReview,
  linkGoogle,
  updatePreferences,
  updateProfile,
  uploadAvatar,
} from '@/api/endpoints';
import { AppAlertHost } from '@/components/AppAlert';
import { AudioContext } from '@/hooks/useAudio';
import { EffectsContext, useReduceMotion } from '@/hooks/useEffects';
import { useI18n } from '@/i18n';
import { AdminScreen } from '@/screens/account/AdminScreen';
import { AuthScreen } from '@/screens/account/AuthScreen';
import { EditProfileScreen } from '@/screens/account/EditProfileScreen';
import { OnboardingScreen } from '@/screens/account/OnboardingScreen';
import { ProfileScreen } from '@/screens/account/ProfileScreen';
import { CameraScreen } from '@/screens/discover/CameraScreen';
import { HomeScreen } from '@/screens/discover/HomeScreen';
import { ResultsScreen } from '@/screens/discover/ResultsScreen';
import { WordScreen } from '@/screens/discover/WordScreen';
import { FlashcardsScreen } from '@/screens/learn/FlashcardsScreen';
import { HistoryScreen } from '@/screens/learn/HistoryScreen';
import { QuizScreen } from '@/screens/learn/QuizScreen';
import { ReviewScreen } from '@/screens/learn/ReviewScreen';
import { SavedScreen } from '@/screens/learn/SavedScreen';
import { WordSetScreen } from '@/screens/learn/WordSetScreen';
import { WordSetsScreen } from '@/screens/learn/WordSetsScreen';
import { googleIdToken } from '@/services/auth/googleSignIn';
import { applyStudyReminder, watchReminderPress } from '@/services/notifications';
import { layout } from '@/theme';
import type { Screen, ScreenProps } from '@/types/screen';
import { showAlert } from '@/utils/appAlert';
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
  results: ResultsScreen,
  word: WordScreen,
  saved: SavedScreen,
  'word-sets': WordSetsScreen,
  'word-set': WordSetScreen,
  review: ReviewScreen,
  flashcards: FlashcardsScreen,
  quiz: QuizScreen,
  history: HistoryScreen,
  profile: ProfileScreen,
  admin: AdminScreen,
  'edit-profile': EditProfileScreen,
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
  const { strings, locale } = useI18n();
  // Callback đọc chuỗi qua ref để luôn đúng ngôn ngữ mà không phải tạo lại khi đổi ngôn ngữ.
  const stringsRef = useRef(strings);
  stringsRef.current = strings;

  const nav = useScreenNavigation();
  const { screen, currentScreen, navigate, goBack, resetToAuth } = nav;
  const [sceneId, setSceneId] = useState('desk'); // chủ đề mẫu đang chọn
  const [deletingAccount, deletingAccountLock] = useBusyLock();
  const [preferencesBusy, preferencesLock] = useBusyLock();
  const [avatarBusy, avatarLock] = useBusyLock();
  const [googleLinkBusy, googleLinkLock] = useBusyLock();
  const [plusTrialBusy, plusTrialLock] = useBusyLock();
  const [profileBusy, profileLock] = useBusyLock();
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

  const reduceMotion = useReduceMotion();
  const session = useSession();
  const { token, signOut, expireSession } = session;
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
      showFeedback(stringsRef.current.auth.sessionExpired);
      resetToAuth();
    } finally {
      expiringSession.current = false;
    }
  }, [expireSession, resetToAuth, showFeedback]);

  // Hồ sơ, kho thẻ và thẻ đến hạn.
  const learning = useLearningData(token, handleUnauthorized);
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
  const animate = animationsEnabled && !reduceMotion;
  const { fade, scrollToEnd } = useScreenMotion(screen, nav.scrollRef, animate);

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
    // Đăng nhập xong hoặc đổi ngôn ngữ thì đặt lại lịch nhắc học. Không đặt được thì bỏ qua.
    if (token) applyStudyReminder(undefined, locale).catch(() => {});
  }, [token, locale]);

  useEffect(() => {
    // Chạm vào thông báo nhắc học thì mở màn Ôn tập, trừ khi đang học dở.
    if (!token) return;
    return watchReminderPress(() => {
      if (!['quiz', 'flashcards'].includes(currentScreen.current)) navigate('review');
    });
  }, [currentScreen, token, navigate]);

  /**
   * Chạy một việc cần đăng nhập: chặn bấm trùng bằng `lock`, xử lý 401, bỏ qua lỗi của phiên cũ.
   * Có `fallbackTitle` thì lỗi hiện bằng bảng thông báo, không có thì ném lỗi cho nơi gọi.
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
      showAlert(fallbackTitle, errorMessage(err));
    } finally {
      if (lock) {
        lock.ref.current = false;
        lock.setBusy(false);
      }
    }
  };

  /** Đăng xuất và xóa dữ liệu trên máy. */
  const logout = async () => {
    try {
      await signOut();
    } catch {
      // Chưa xóa được dữ liệu trên máy thì báo lỗi và vẫn giữ đăng nhập.
      const p = stringsRef.current.profile;
      showAlert(p.logoutErrorTitle, p.logoutErrorMessage);
      return;
    }
    scanFlow.resetScan();
    navigate('home');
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

  /** Gửi điểm của một thẻ rồi cập nhật lịch ôn. Lỗi thì ném ra để màn học giữ thẻ và cho gửi lại. */
  const submitReview = (id: string, quality: number, reviewId: string) =>
    runAuthed(async authToken => {
      const res = await gradeReview(authToken, id, quality, reviewId);
      if (currentToken.current !== authToken) return;
      await learning.applyReview(res);
      // Vừa chấm thẻ đến hạn cuối cùng thì tải lại dữ liệu.
      if (learning.due.length <= 1) learning.reloadData().catch(() => {});
    });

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

  /** Đổi hoặc gỡ ảnh đại diện, rồi sửa hồ sơ đang giữ mà không tải lại. */
  const onAvatarChange = (photo: Asset | null) =>
    runAuthed(
      async authToken => {
        const res = await (photo ? uploadAvatar(authToken, photo) : deleteAvatar(authToken));
        if (currentToken.current !== authToken) return;
        await learning.reloadUser(u => u && { ...u, avatar_url: res.avatar_url }, {
          revalidate: false,
        });
      },
      stringsRef.current.avatar.errorTitle,
      avatarLock,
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
        showAlert(p.googleLinkedTitle, p.googleLinkedMessage, [], 'success');
      },
      stringsRef.current.profile.googleLinkErrorTitle,
      googleLinkLock,
    );

  /** Lưu tên hiển thị và email khôi phục. Lỗi ném ra để màn Chỉnh sửa hồ sơ hiện ngay tại form. */
  const onUpdateProfile = (payload: { display_name: string | null; email: string | null }) =>
    runAuthed(
      async authToken => {
        const updated = await updateProfile(authToken, payload);
        if (currentToken.current !== authToken) return;
        await learning.reloadUser(u => (u ? { ...u, ...updated } : updated), {
          revalidate: false,
        });
        showFeedback(stringsRef.current.profile.profileSaved);
      },
      undefined,
      profileLock,
    );

  /**
   * Props chung cho màn hình đang mở. Ý nghĩa từng prop ghi ở ScreenProps (src/types/screen.ts).
   * Muốn sửa cách hoạt động thì vào hook tạo ra nó: useSession, useLearningData,
   * useVocabularyLibrary, useScanFlow hoặc useScreenNavigation.
   */
  const onActivatePlusTrial = async () => {
    await runAuthed(async authToken => {
      const activatedUser = await activatePlusTrial(authToken);
      if (currentToken.current !== authToken) return;
      await learning.reloadUser(activatedUser, false);
      await learning.reloadData();
    }, undefined, plusTrialLock);
  };

  const props: ScreenProps = {
    // Phiên đăng nhập và chuyển màn (hầu hết màn hình dùng)
    token,
    navigate,
    goBack,

    // Luyện tập với danh sách từ chọn sẵn
    practiceWords: nav.practiceWords,
    startPractice: nav.startPractice,
    wordSet: nav.wordSet,
    openWordSet: nav.openWordSet,

    // Quét ảnh: chủ đề mẫu và ảnh đang chọn
    sceneId,
    setSceneId,
    imageUri: scanFlow.imageUri,
    scan: scanFlow.scan,

    // Xem chi tiết một từ (WordScreen)
    wordId: nav.wordId,
    savedSearch: nav.savedSearch,
    openWord: nav.openWord,

    // Kho từ đã lưu
    saved: vocab.saved,
    totalSaved: learning.totalSaved,
    hasMoreCards: learning.hasMoreCards,
    loadingMoreCards: learning.loadingMoreCards,
    loadMoreCards: learning.loadMoreCards,

    // Cài đặt học (ProfileScreen)
    onPreferencesChange,
    preferencesBusy,

    // Lưu và xóa thẻ
    toggleSaved: vocab.toggleSaved,
    removeCard: vocab.removeCard,

    // Lịch sử quét, chỉ giữ trong bộ nhớ nên tắt app là mất
    history: scanFlow.history,
    openHistory: scanFlow.openHistory,

    // Cuộn trang: màn hình nằm trong ScrollView của file này nên phải nhờ qua props
    scrollToEnd,
    scrollToTop: nav.scrollToTop,

    // Quét ảnh: kết quả và chọn vật trong ảnh
    selectImage: scanFlow.selectImage,
    selectObject: scanFlow.selectObject,
    selectingObject: scanFlow.selectingObject,
    scanResult: scanFlow.scanResult,
    scanning: scanFlow.scanning,
    saving: vocab.saving,
    currentScanSaved: vocab.currentScanSaved,

    // Dữ liệu học, dùng ở nhiều màn hình
    user: learning.user,
    cards: learning.cards,
    due: learning.due,
    loadingData: learning.loadingData,
    dataError: learning.dataError,
    cardsError: learning.cardsError,
    reloadData: learning.reloadData,
    wordForId: vocab.wordForId,
    submitReview,

    // Tài khoản: AuthScreen và ProfileScreen
    onAuth: session.signIn,
    onGoogleAuth: session.signInGoogle,
    onAvatarChange,
    avatarBusy,
    onGoogleLink,
    googleLinkBusy,
    onUpdateProfile,
    profileBusy,
    onActivatePlusTrial,
    plusTrialBusy,
    onLogout: logout,
    onUnauthorized: handleUnauthorized,
    onDeleteAccount,
    deletingAccount,
    authBusy: session.authBusy,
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

  const ActiveScreen = SCREENS[screen];
  const preferences = learning.user?.preferences;
  // Giọng đầu danh sách là giọng mặc định, máy chủ đã lưu sẵn âm thanh.
  const defaultVoice = learning.user?.preference_limits?.allowed_voices[0];
  return (
    // Hai Provider chia sẻ cài đặt hiệu ứng và âm thanh cho mọi component mà không phải truyền props.
    <EffectsContext.Provider
      value={{
        animationsEnabled,
        soundEnabled: preferences?.sound_effects_enabled ?? true,
      }}
    >
      <AudioContext.Provider
        value={{
          token,
          speed: preferences?.voice_speed ?? 1,
          voice:
            defaultVoice && preferences?.preferred_voice_id !== defaultVoice
              ? preferences?.preferred_voice_id
              : undefined,
          onUnauthorized: handleUnauthorized,
        }}
      >
        <SafeAreaView edges={['top', 'bottom']} style={styles.container}>
          <StatusBar barStyle="dark-content" />
          {/* Tránh bàn phím che ô nhập.
              iOS cần 'padding', Android đã có adjustResize trong AndroidManifest.xml. */}
          <KeyboardAvoidingView
            style={styles.container}
            behavior={Platform.OS === 'ios' ? 'padding' : undefined}
          >
            <Animated.View style={[styles.container, { opacity: fade }]}>
              {/* Vùng cuộn dọc chung cho mọi màn hình, nên từng màn không cần tự bọc ScrollView. */}
              <ScrollView
                ref={nav.scrollRef} // để scrollToTop và scrollToEnd điều khiển được
                keyboardShouldPersistTaps="handled" // đang mở bàn phím vẫn bấm được nút ngay lần đầu
                keyboardDismissMode="on-drag"
                showsVerticalScrollIndicator={false}
                contentContainerStyle={styles.scrollContent} // nội dung ngắn vẫn cao bằng màn hình
                key={screen} // đổi màn thì tạo vùng cuộn mới, không giữ vị trí cũ
              >
                <View style={layout.page}>
                  <ActiveScreen {...props} />
                </View>
              </ScrollView>
            </Animated.View>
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
            {showTabs && (
              <AppTabs
                screen={screen}
                wordBack={nav.wordBack} // màn chi tiết từ thì sáng tab đã mở nó
                navigate={navigate}
              />
            )}
          </KeyboardAvoidingView>
          <AppAlertHost animate={animate} />
        </SafeAreaView>
      </AudioContext.Provider>
    </EffectsContext.Provider>
  );
}
