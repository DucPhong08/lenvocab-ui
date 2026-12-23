import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Animated,
  ActivityIndicator,
  Alert,
  BackHandler,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StatusBar,
  Text,
  View,
  type ScrollViewInstance,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useI18n } from '@/i18n';
import { SyncNotice } from '@/components/SyncNotice';
import { Bookmark } from 'lucide-react-native';
import { ApiError } from '@/api/client/ApiError';
import { deleteAccount } from '@/api/endpoints/deleteAccount';
import { updatePreferences } from '@/api/endpoints/updatePreferences';
import { EffectsContext } from '@/hooks/effectsContext';
import { AudioContext } from '@/hooks/audioContext';
import { linkGoogle } from '@/api/endpoints/googleAuth';
import { activatePlusTrial } from '@/api/endpoints/activatePlusTrial';
import { googleIdToken } from '@/services/auth/googleSignIn';
import { gradeReview } from '@/api/endpoints/gradeReview';
import { useFeedback } from '@/hooks/useFeedback';
import { useReduceMotion } from '@/hooks/useReduceMotion';
import { scheduleDailyStudyReminder } from '@/services/notifications/scheduleDailyStudyReminder';
import type { UserPreferences } from '@/api/contracts';
import type { Word } from '@/data/scenes';
import type { Screen, ScreenProps } from '@/types/screen';
import { AppTabs } from './AppTabs';
import { ScreenContent } from './ScreenContent';
import { useLearningData } from './hooks/useLearningData';
import { useScanFlow } from './hooks/useScanFlow';
import { useSession } from './hooks/useSession';
import { useVocabularyLibrary } from './hooks/useVocabularyLibrary';
import { errorMessage } from '@/utils/errorMessage';
import { useStyles } from './styles';

export function AppContent() {
  const { styles, colors } = useStyles();
  const { strings } = useI18n();
  const stringsRef = useRef(strings);
  stringsRef.current = strings;
  const [screen, setScreen] = useState<Screen>('home');
  const [practiceWords, setPracticeWords] = useState<Word[]>();
  const pendingSave = useRef<string | null>(null);
  const currentScreen = useRef<Screen>('home');
  const screenHistory = useRef<Screen[]>([]);
  const authBack = useRef<Screen>('profile');
  const [sceneId, setSceneId] = useState('desk');
  const [wordId, setWordId] = useState('notebook');
  const [wordBack, setWordBack] = useState<Screen>('results');
  const { feedback, showFeedback } = useFeedback();
  const scrollRef = useRef<ScrollViewInstance>(null);
  const fade = useRef(new Animated.Value(1)).current;
  const reduceMotion = useReduceMotion();
  const applyScreen = useCallback((next: Screen, recordHistory: boolean) => {
    if (next === 'auth' && currentScreen.current !== 'auth')
      authBack.current = currentScreen.current;
    if (next !== 'auth') pendingSave.current = null;
    if (next !== 'quiz') setPracticeWords(undefined);
    if (next === 'home') {
      screenHistory.current = [];
    } else if (recordHistory && currentScreen.current !== next) {
      screenHistory.current = [
        ...screenHistory.current.slice(-31),
        currentScreen.current,
      ];
    }
    currentScreen.current = next;
    setScreen(next);
    scrollRef.current?.scrollTo({ y: 0, animated: false });
  }, []);
  const navigate = useCallback(
    (next: Screen) => applyScreen(next, true),
    [applyScreen],
  );
  const {
    authBusy,
    restoringSession,
    signIn,
    signInGoogle,
    expireSession,
    signOut,
    token,
    cacheKey,
  } = useSession();
  const currentToken = useRef(token);
  currentToken.current = token;
  const expiringSession = useRef(false);
  const sessionExpiredRef = useRef(false);
  const logoutSession = useCallback(async () => {
    try {
      await signOut();
    } catch {
      Alert.alert(
        'Không thể đăng xuất',
        'Chưa thể xóa phiên bảo mật. Vui lòng thử lại.',
      );
      return false;
    }
    return true;
  }, [signOut]);
  const handleUnauthorized = useCallback(async () => {
    if (!currentToken.current || expiringSession.current) return;
    expiringSession.current = true;
    sessionExpiredRef.current = true;
    authBack.current = 'home';
    try {
      await expireSession();
      showFeedback(stringsRef.current.offline.sessionExpired);
      screenHistory.current = [];
      applyScreen('auth', false);
    } finally {
      expiringSession.current = false;
    }
  }, [applyScreen, expireSession, showFeedback]);
  const {
    applyReview,
    applyCard,
    removeCard: deleteStoredCard,
    usingCache,
    cachedCount,
    savedAt,
    reviewQueue,
    queueReview,
    syncReviews,
    discardReview,
    syncingReviews,
    syncError,
    storageError,
    cards,
    totalSaved,
    hasMoreCards,
    loadingMoreCards,
    loadMoreCards,
    dataError,
    due,
    loadingData,
    reloadCards,
    reloadData,
    reloadDue,
    reloadUser,
    user,
  } = useLearningData(token, handleUnauthorized, cacheKey);
  const {
    history,
    imageUri,
    openHistory,
    resetScan,
    scan,
    scanning,
    scanResult,
    selectImage,
    selectObject,
    selectingObject,
  } = useScanFlow({
    navigate,
    onUnauthorized: handleUnauthorized,
    reloadUser,
    sceneId,
    setSceneId,
    token,
  });
  const animationsEnabled = user?.preferences?.animations_enabled ?? true;
  const animate = animationsEnabled && !reduceMotion;
  const previousToken = useRef(token);
  useEffect(() => {
    if (previousToken.current && previousToken.current !== token) {
      resetScan();
      if (sessionExpiredRef.current) {
        sessionExpiredRef.current = false;
        screenHistory.current = [];
        applyScreen('auth', false);
      } else {
        navigate('home');
      }
    }
    previousToken.current = token;
  }, [applyScreen, navigate, resetScan, token]);
  const logoutNow = useCallback(async () => {
    if (!(await logoutSession())) return;
    resetScan();
    navigate('home');
  }, [logoutSession, navigate, resetScan]);
  const logout = async () => {
    if (!reviewQueue.length) {
      await logoutNow();
      return;
    }
    Alert.alert(strings.offline.logoutTitle, strings.offline.logoutMessage, [
      { text: strings.common.continue, style: 'cancel' },
      {
        text: strings.offline.retry,
        onPress: () => {
          syncReviews().catch(cause =>
            Alert.alert(strings.offline.syncErrorTitle, errorMessage(cause)),
          );
        },
      },
      {
        text: strings.offline.logout,
        style: 'destructive',
        onPress: () => {
          logoutNow();
        },
      },
    ]);
  };
  const [deletingAccount, setDeletingAccount] = useState(false);
  const deletingAccountRef = useRef(false);
  const onDeleteAccount = async () => {
    if (!token || deletingAccountRef.current) return;
    const requestToken = token;
    deletingAccountRef.current = true;
    setDeletingAccount(true);
    try {
      await deleteAccount(token);
      if (currentToken.current !== requestToken) return;
      await signOut();
      resetScan();
      navigate('home');
      showFeedback(stringsRef.current.profile.deleteAccountSuccess);
    } catch (error) {
      if (currentToken.current !== requestToken) return;
      if (error instanceof ApiError && error.status === 401)
        await handleUnauthorized();
      else
        Alert.alert(
          stringsRef.current.profile.deleteAccountErrorTitle,
          errorMessage(error),
        );
    } finally {
      deletingAccountRef.current = false;
      setDeletingAccount(false);
    }
  };
  const {
    saved,
    saving,
    toggleSaved,
    removeCard,
    wordForId,
    currentScanSaved,
  } = useVocabularyLibrary({
    cards,
    due,
    applyCard,
    deleteCard: deleteStoredCard,
    requestSignIn: id => {
      pendingSave.current = id;
      navigate('auth');
    },
    onUnauthorized: handleUnauthorized,
    reloadCards,
    reloadDue,
    scanResult,
    imageUri,
    showFeedback,
    token,
  });
  useEffect(() => {
    if (!token || screen !== 'auth') return;
    const id = pendingSave.current;
    navigate(id ? 'results' : 'home');
    if (id) toggleSaved(id);
  }, [navigate, screen, token, toggleSaved]);
  const scrollToEnd = useCallback(
    () => scrollRef.current?.scrollToEnd({ animated: animate }),
    [animate],
  );
  const scrollToTop = useCallback(
    () => scrollRef.current?.scrollTo({ y: 0, animated: false }),
    [],
  );
  useEffect(() => {
    if (token) scheduleDailyStudyReminder().catch(() => {});
  }, [token]);
  const openWord = (id: string) => {
    setWordBack(screen);
    setWordId(id);
    navigate('word');
  };
  const submitReview = async (
    id: string,
    quality: number,
    reviewId: string,
  ) => {
    if (!token) return;
    if (cacheKey) {
      await queueReview(id, quality, reviewId);
      return;
    }
    const requestToken = token;
    try {
      const result = await gradeReview(token, id, quality, reviewId);
      if (currentToken.current !== requestToken) return;
      await applyReview(result);
      if (due.length <= 1) reloadData().catch(() => {});
    } catch (error) {
      if (currentToken.current !== requestToken) return;
      if (error instanceof ApiError && error.status === 401) {
        await handleUnauthorized();
      }
      throw error;
    }
  };
  const goBack = useCallback(() => {
    if (currentScreen.current === 'home') return false;
    let prev = screenHistory.current.pop();
    while (prev && prev === currentScreen.current) {
      prev = screenHistory.current.pop();
    }
    applyScreen(prev ?? 'home', false);
    return true;
  }, [applyScreen]);

  useEffect(() => {
    if (screen === 'quiz' || screen === 'flashcards') return;
    const listener = BackHandler.addEventListener('hardwareBackPress', goBack);
    return () => listener.remove();
  }, [goBack, screen]);
  useEffect(() => {
    if (!animate) {
      fade.setValue(1);
      return;
    }
    fade.setValue(0);
    const transition = Animated.timing(fade, {
      toValue: 1,
      duration: 220,
      useNativeDriver: true,
    });
    transition.start();
    return () => transition.stop();
  }, [screen, fade, animate]);
  const [preferencesBusy, setPreferencesBusy] = useState(false);
  const preferencesPending = useRef(false);
  const onPreferencesChange = async (preferences: Partial<UserPreferences>) => {
    if (!token || preferencesPending.current) return;
    const requestToken = token;
    preferencesPending.current = true;
    setPreferencesBusy(true);
    try {
      await updatePreferences(token, preferences);
      if (currentToken.current === requestToken) await reloadUser();
    } catch (error) {
      if (currentToken.current !== requestToken) return;
      if (error instanceof ApiError && error.status === 401)
        await handleUnauthorized();
      else Alert.alert('Chưa đổi được cài đặt', errorMessage(error));
    } finally {
      preferencesPending.current = false;
      setPreferencesBusy(false);
    }
  };
  const [googleLinkBusy, setGoogleLinkBusy] = useState(false);
  const onGoogleLink = async () => {
    if (!token || googleLinkBusy) return;
    const requestToken = token;
    setGoogleLinkBusy(true);
    try {
      const idToken = await googleIdToken();
      if (!idToken || currentToken.current !== requestToken) return;
      await linkGoogle(requestToken, idToken);
      if (currentToken.current !== requestToken) return;
      await reloadUser();
      Alert.alert(
        'Đã liên kết Google',
        'Lần sau bạn có thể đăng nhập bằng tài khoản Google này.',
      );
    } catch (error) {
      if (currentToken.current !== requestToken) return;
      if (error instanceof ApiError && error.status === 401)
        await handleUnauthorized();
      else Alert.alert('Chưa liên kết được Google', errorMessage(error));
    } finally {
      setGoogleLinkBusy(false);
    }
  };
  const [plusTrialBusy, setPlusTrialBusy] = useState(false);
  const plusTrialPending = useRef(false);
  const onActivatePlusTrial = async () => {
    if (!token || usingCache || plusTrialPending.current) return;
    const requestToken = token;
    plusTrialPending.current = true;
    setPlusTrialBusy(true);
    try {
      const activatedUser = await activatePlusTrial(requestToken);
      if (currentToken.current !== requestToken) return;
      await reloadUser(activatedUser, false);
      await reloadData();
    } catch (error) {
      if (
        currentToken.current === requestToken &&
        error instanceof ApiError &&
        error.status === 401
      ) {
        await handleUnauthorized();
      }
      throw error;
    } finally {
      plusTrialPending.current = false;
      setPlusTrialBusy(false);
    }
  };
  const props: ScreenProps = {
    token,
    navigate,
    goBack,
    offline: usingCache,
    cachedCount,
    savedAt,
    reviewQueue,
    syncReviews: async () => {
      await syncReviews();
      await reloadData();
    },
    discardReview,
    syncingReviews,
    syncError,
    storageError,
    practiceWords,
    startPractice: words => {
      setPracticeWords([...words]);
      navigate('quiz');
    },
    sceneId,
    setSceneId,
    imageUri,
    scan,
    wordId,
    wordBack,
    openWord,
    saved,
    totalSaved,
    hasMoreCards,
    loadingMoreCards,
    loadMoreCards,
    onVoiceSpeedChange: speed => onPreferencesChange({ voice_speed: speed }),
    onPreferencesChange,
    preferencesBusy,
    toggleSaved,
    removeCard,
    history,
    openHistory,
    scrollToEnd,
    scrollToTop,
    selectImage,
    selectObject,
    selectingObject,
    scanResult,
    scanning,
    saving,
    currentScanSaved,
    user,
    cards,
    due,
    loadingData,
    dataError,
    reloadData,
    wordForId,
    submitReview,
    onAuth: signIn,
    onGoogleAuth: signInGoogle,
    onGoogleLink,
    onActivatePlusTrial,
    plusTrialBusy,
    googleLinkBusy,
    onLogout: logout,
    onUnauthorized: handleUnauthorized,
    onDeleteAccount,
    deletingAccount,
    authBusy,
    authBack: authBack.current,
  };
  const showTabs = !['onboarding', 'auth', 'quiz', 'flashcards'].includes(
    screen,
  );

  if (restoringSession)
    return (
      <SafeAreaView style={styles.loading}>
        <ActivityIndicator
          color={colors.primaryText}
          accessibilityLabel="Đang tải phiên đăng nhập"
        />
      </SafeAreaView>
    );

  return (
    <EffectsContext.Provider
      value={{
        animationsEnabled,
        soundEnabled: user?.preferences?.sound_effects_enabled ?? true,
      }}
    >
      <AudioContext.Provider
        value={{
          token,
          offline: usingCache,
          speed: user?.preferences?.voice_speed ?? 1,
          onUnauthorized: handleUnauthorized,
        }}
      >
        <SafeAreaView edges={['top', 'bottom']} style={styles.container}>
          <StatusBar barStyle="dark-content" />
          <KeyboardAvoidingView
            style={styles.container}
            behavior={Platform.OS === 'ios' ? 'padding' : undefined}
          >
            <Animated.View
              style={[
                styles.container,
                {
                  opacity: fade,
                  transform: [
                    {
                      translateY: fade.interpolate({
                        inputRange: [0, 1],
                        outputRange: [7, 0],
                      }),
                    },
                  ],
                },
              ]}
            >
              <ScrollView
                ref={scrollRef}
                keyboardShouldPersistTaps="handled"
                keyboardDismissMode="on-drag"
                showsVerticalScrollIndicator={false}
                contentContainerStyle={styles.scrollContent}
                key={screen}
              >
                {!!token && (
                  <SyncNotice
                    cached={usingCache}
                    pending={reviewQueue.filter(item => !item.error).length}
                    failed={reviewQueue.filter(item => !!item.error).length}
                    syncing={syncingReviews}
                    storageError={storageError}
                    onPress={() => navigate('sync')}
                  />
                )}
                <ScreenContent screen={screen} props={props} />
              </ScrollView>
            </Animated.View>
            {feedback && (
              <View
                style={[
                  styles.toast,
                  showTabs ? styles.toastWithTabs : styles.toastWithoutTabs,
                ]}
                accessibilityLiveRegion="polite"
              >
                <Bookmark size={16} color={colors.onOverlay} />
                <Text style={styles.toastText}>{feedback}</Text>
              </View>
            )}
            {showTabs && (
              <AppTabs
                screen={screen}
                wordBack={wordBack}
                navigate={navigate}
              />
            )}
          </KeyboardAvoidingView>
        </SafeAreaView>
      </AudioContext.Provider>
    </EffectsContext.Provider>
  );
}
