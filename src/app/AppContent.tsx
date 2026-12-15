import { useCallback, useEffect, useRef, useState, type ComponentType } from 'react';
import {
  AccessibilityInfo,
  ActivityIndicator,
  Alert,
  Animated,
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
import { Bookmark } from 'lucide-react-native';
import { ApiError } from '@/api/client';
import type { UserPreferences } from '@/api/contracts';
import { deleteAccount, gradeReview, linkGoogle, updatePreferences } from '@/api/endpoints';
import { SyncNotice } from '@/components/Chrome';
import type { Word } from '@/data/vocabulary';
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
import type { SavedSearch, Screen, ScreenProps } from '@/types/screen';
import { errorMessage } from '@/utils/common';
import { AppTabs, useAppStyles } from './AppTabs';
import { useLearningData } from './hooks/useLearningData';
import { useScanFlow } from './hooks/useScanFlow';
import { useSession } from './hooks/useSession';
import { useVocabularyLibrary } from './hooks/useVocabularyLibrary';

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

type BusyLock = { ref: { current: boolean }; setBusy: (busy: boolean) => void };

export function AppContent() {
  const { styles, colors } = useAppStyles();
  const { strings } = useI18n();
  const stringsRef = useRef(strings);
  stringsRef.current = strings;

  const [screen, setScreen] = useState<Screen>('home');
  const [practiceWords, setPracticeWords] = useState<Word[]>();
  const [sceneId, setSceneId] = useState('desk');
  const [wordId, setWordId] = useState('notebook');
  const [savedSearch, setSavedSearch] = useState<SavedSearch>();
  const [wordBack, setWordBack] = useState<Screen>('results');
  const [deletingAccount, setDeletingAccount] = useState(false);
  const [preferencesBusy, setPreferencesBusy] = useState(false);
  const [googleLinkBusy, setGoogleLinkBusy] = useState(false);
  const [feedback, setFeedback] = useState('');

  const pendingSave = useRef<string | null>(null);
  const currentScreen = useRef<Screen>('home');
  const screenHistory = useRef<Screen[]>([]);
  const authBack = useRef<Screen>('profile');
  const scrollRef = useRef<ScrollViewInstance>(null);
  const fade = useRef(new Animated.Value(1)).current;
  const expiringSession = useRef(false);
  const sessionExpiredRef = useRef(false);
  const deletingAccountRef = useRef(false);
  const preferencesPending = useRef(false);
  const googleLinkPending = useRef(false);

  const showFeedback = useCallback((msg: string) => {
    setFeedback(msg);
    AccessibilityInfo.announceForAccessibility(msg);
  }, []);
  useEffect(() => {
    if (!feedback) return;
    const timer = setTimeout(() => setFeedback(''), 2600);
    return () => clearTimeout(timer);
  }, [feedback]);

  const reduceMotion = useReduceMotion();
  const session = useSession();
  const { token, cacheKey, signOut, expireSession } = session;
  const currentToken = useRef(token);
  currentToken.current = token;

  const applyScreen = useCallback((next: Screen, recordHistory: boolean) => {
    if (next === 'auth' && currentScreen.current !== 'auth') authBack.current = currentScreen.current;
    if (next !== 'auth') pendingSave.current = null;
    if (next !== 'quiz') setPracticeWords(undefined);
    if (next !== 'word' && next !== 'saved') setSavedSearch(undefined);
    if (next === 'home') {
      screenHistory.current = [];
    } else if (
      recordHistory &&
      currentScreen.current !== next &&
      !['auth', 'quiz', 'flashcards'].includes(currentScreen.current)
    ) {
      screenHistory.current = [...screenHistory.current.slice(-31), currentScreen.current];
    }
    currentScreen.current = next;
    setScreen(next);
    scrollRef.current?.scrollTo({ y: 0, animated: false });
  }, []);

  const navigate = useCallback((next: Screen) => applyScreen(next, true), [applyScreen]);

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

  const learning = useLearningData(token, handleUnauthorized, cacheKey);
  const scanFlow = useScanFlow({
    navigate,
    onUnauthorized: handleUnauthorized,
    reloadUser: learning.reloadUser,
    sceneId,
    setSceneId,
    token,
  });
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
    requestSignIn: id => {
      pendingSave.current = id;
      navigate('auth');
    },
  });

  const animationsEnabled = learning.user?.preferences?.animations_enabled ?? true;
  const animate = animationsEnabled && !reduceMotion;

  const previousToken = useRef(token);
  useEffect(() => {
    if (previousToken.current && previousToken.current !== token) {
      scanFlow.resetScan();
      if (sessionExpiredRef.current) {
        sessionExpiredRef.current = false;
        screenHistory.current = [];
        applyScreen('auth', false);
      } else {
        navigate('home');
      }
    }
    previousToken.current = token;
  }, [applyScreen, navigate, scanFlow, token]);

  useEffect(() => {
    if (!token || screen !== 'auth') return;
    const id = pendingSave.current;
    navigate(id ? 'results' : 'home');
    if (id) vocab.toggleSaved(id);
  }, [navigate, screen, token, vocab]);

  useEffect(() => {
    if (token) scheduleDailyStudyReminder().catch(() => {});
  }, [token]);

  const goBack = useCallback(() => {
    if (currentScreen.current === 'home') return false;
    let prev = screenHistory.current.pop();
    while (prev && prev === currentScreen.current) prev = screenHistory.current.pop();
    applyScreen(prev ?? 'home', false);
    return true;
  }, [applyScreen]);

  useEffect(() => {
    if (screen === 'quiz' || screen === 'flashcards') return;
    const sub = BackHandler.addEventListener('hardwareBackPress', goBack);
    return () => sub.remove();
  }, [goBack, screen]);

  useEffect(() => {
    if (!animate) {
      fade.setValue(1);
      return;
    }
    fade.setValue(0);
    const anim = Animated.timing(fade, { toValue: 1, duration: 220, useNativeDriver: true });
    anim.start();
    return () => anim.stop();
  }, [screen, fade, animate]);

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

  const logoutNow = useCallback(async () => {
    try {
      await signOut();
    } catch {
      const p = stringsRef.current.profile;
      Alert.alert(p.logoutErrorTitle, p.logoutErrorMessage);
      return;
    }
    scanFlow.resetScan();
    navigate('home');
  }, [navigate, scanFlow, signOut]);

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
          learning.syncReviews().catch(c =>
            Alert.alert(strings.offline.syncErrorTitle, errorMessage(c)),
          ),
      },
      { text: strings.offline.logout, style: 'destructive', onPress: () => logoutNow() },
    ]);
  };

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
      { ref: deletingAccountRef, setBusy: setDeletingAccount },
    );

  const submitReview = async (id: string, quality: number, reviewId: string) => {
    if (!token) return;
    if (cacheKey) {
      await learning.queueReview(id, quality, reviewId);
      return;
    }
    await runAuthed(async authToken => {
      const res = await gradeReview(authToken, id, quality, reviewId);
      if (currentToken.current !== authToken) return;
      await learning.applyReview(res);
      if (learning.due.length <= 1) learning.reloadData().catch(() => {});
    });
  };

  const onPreferencesChange = (prefs: Partial<UserPreferences>) =>
    runAuthed(
      async authToken => {
        await updatePreferences(authToken, prefs);
        if (currentToken.current === authToken) await learning.reloadUser();
      },
      stringsRef.current.profile.preferencesErrorTitle,
      { ref: preferencesPending, setBusy: setPreferencesBusy },
    );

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
      { ref: googleLinkPending, setBusy: setGoogleLinkBusy },
    );

  const scrollToEnd = useCallback(
    () => scrollRef.current?.scrollToEnd({ animated: animate }),
    [animate],
  );
  const scrollToTop = useCallback(() => scrollRef.current?.scrollTo({ y: 0, animated: false }), []);
  const openWord: ScreenProps['openWord'] = (id, search) => {
    setSavedSearch(search);
    setWordBack(screen);
    setWordId(id);
    navigate('word');
  };

  const props: ScreenProps = {
    token,
    navigate,
    goBack,
    offline: learning.usingCache,
    cachedCount: learning.cachedCount,
    savedAt: learning.savedAt,
    reviewQueue: learning.reviewQueue,
    syncReviews: async () => {
      await learning.syncReviews();
      await learning.reloadData();
    },
    discardReview: learning.discardReview,
    syncingReviews: learning.syncingReviews,
    syncError: learning.syncError,
    storageError: learning.storageError,
    practiceWords,
    startPractice: words => {
      setPracticeWords([...words]);
      navigate('quiz');
    },
    sceneId,
    setSceneId,
    imageUri: scanFlow.imageUri,
    scan: scanFlow.scan,
    wordId,
    wordBack,
    savedSearch,
    openWord,
    saved: vocab.saved,
    totalSaved: learning.totalSaved,
    hasMoreCards: learning.hasMoreCards,
    loadingMoreCards: learning.loadingMoreCards,
    loadMoreCards: learning.loadMoreCards,
    onVoiceSpeedChange: speed => onPreferencesChange({ voice_speed: speed }),
    onPreferencesChange,
    preferencesBusy,
    toggleSaved: vocab.toggleSaved,
    removeCard: vocab.removeCard,
    history: scanFlow.history,
    openHistory: scanFlow.openHistory,
    scrollToEnd,
    scrollToTop,
    selectImage: scanFlow.selectImage,
    selectObject: scanFlow.selectObject,
    selectingObject: scanFlow.selectingObject,
    scanResult: scanFlow.scanResult,
    scanning: scanFlow.scanning,
    saving: vocab.saving,
    currentScanSaved: vocab.currentScanSaved,
    user: learning.user,
    cards: learning.cards,
    due: learning.due,
    loadingData: learning.loadingData,
    dataError: learning.dataError,
    reloadData: learning.reloadData,
    wordForId: vocab.wordForId,
    submitReview,
    onAuth: session.signIn,
    onGoogleAuth: session.signInGoogle,
    onGoogleLink,
    googleLinkBusy,
    onLogout: logout,
    onUnauthorized: handleUnauthorized,
    onDeleteAccount,
    deletingAccount,
    authBusy: session.authBusy,
    authBack: authBack.current,
  };

  const showTabs = !['onboarding', 'auth', 'quiz', 'flashcards'].includes(screen);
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
  return (
    <EffectsContext.Provider
      value={{
        animationsEnabled,
        soundEnabled: learning.user?.preferences?.sound_effects_enabled ?? true,
      }}
    >
      <AudioContext.Provider
        value={{
          token,
          offline: learning.usingCache,
          speed: learning.user?.preferences?.voice_speed ?? 1,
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
                    { translateY: fade.interpolate({ inputRange: [0, 1], outputRange: [7, 0] }) },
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
                {!!token && screen !== 'sync' && (
                  <SyncNotice
                    cached={learning.usingCache}
                    pending={learning.reviewQueue.filter(q => !q.error).length}
                    failed={learning.reviewQueue.filter(q => !!q.error).length}
                    syncing={learning.syncingReviews}
                    storageError={learning.storageError}
                    onPress={() => navigate('sync')}
                  />
                )}
                <View style={layout.page}>
                  <ActiveScreen {...props} />
                </View>
              </ScrollView>
            </Animated.View>
            {!!feedback && (
              <View
                style={[styles.toast, showTabs ? styles.toastWithTabs : styles.toastWithoutTabs]}
                accessibilityLiveRegion="polite"
              >
                <Bookmark size={16} color={colors.onOverlay} />
                <Text style={styles.toastText}>{feedback}</Text>
              </View>
            )}
            {showTabs && <AppTabs screen={screen} wordBack={wordBack} navigate={navigate} />}
          </KeyboardAvoidingView>
        </SafeAreaView>
      </AudioContext.Provider>
    </EffectsContext.Provider>
  );
}
