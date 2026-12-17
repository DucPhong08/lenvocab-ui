import { useCallback, useEffect, useRef, useState, type ComponentType } from 'react';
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
import { deleteAccount, gradeReview, linkGoogle, updatePreferences } from '@/api/endpoints';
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
import { useScreenMotion, useScreenNavigation } from './hooks/useScreenNavigation';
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

function useBusyLock(): [boolean, BusyLock] {
  const [busy, setBusy] = useState(false);
  const ref = useRef(false);
  return [busy, { ref, setBusy }];
}

export function AppContent() {
  const { styles, colors } = useAppStyles();
  const { strings } = useI18n();
  const stringsRef = useRef(strings);
  stringsRef.current = strings;

  const nav = useScreenNavigation();
  const { screen, navigate, goBack, resetToAuth } = nav;
  const [sceneId, setSceneId] = useState('desk');
  const [deletingAccount, deletingAccountLock] = useBusyLock();
  const [preferencesBusy, preferencesLock] = useBusyLock();
  const [googleLinkBusy, googleLinkLock] = useBusyLock();
  const [feedback, setFeedback] = useState('');

  const expiringSession = useRef(false);
  const sessionExpiredRef = useRef(false);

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
    requestSignIn: nav.requestSignIn,
  });

  const animationsEnabled = learning.user?.preferences?.animations_enabled ?? true;
  const { fade, scrollToEnd } = useScreenMotion(
    screen,
    nav.scrollRef,
    animationsEnabled && !reduceMotion,
  );

  const previousToken = useRef(token);
  useEffect(() => {
    if (previousToken.current && previousToken.current !== token) {
      scanFlow.resetScan();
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
    if (!token || screen !== 'auth') return;
    const id = nav.pendingSave.current;
    navigate(id ? 'results' : 'home');
    if (id) vocab.toggleSaved(id);
  }, [nav.pendingSave, navigate, screen, token, vocab]);

  useEffect(() => {
    if (token) scheduleDailyStudyReminder().catch(() => {});
  }, [token]);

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
      deletingAccountLock,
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
      preferencesLock,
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
      googleLinkLock,
    );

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
    practiceWords: nav.practiceWords,
    startPractice: nav.startPractice,
    sceneId,
    setSceneId,
    imageUri: scanFlow.imageUri,
    scan: scanFlow.scan,
    wordId: nav.wordId,
    wordBack: nav.wordBack,
    savedSearch: nav.savedSearch,
    openWord: nav.openWord,
    saved: vocab.saved,
    totalSaved: learning.totalSaved,
    hasMoreCards: learning.hasMoreCards,
    loadingMoreCards: learning.loadingMoreCards,
    loadMoreCards: learning.loadMoreCards,
    onPreferencesChange,
    preferencesBusy,
    toggleSaved: vocab.toggleSaved,
    removeCard: vocab.removeCard,
    history: scanFlow.history,
    openHistory: scanFlow.openHistory,
    scrollToEnd,
    scrollToTop: nav.scrollToTop,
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
    authBack: nav.authBack.current,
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

  let pendingReviews = 0;
  let failedReviews = 0;
  for (const q of learning.reviewQueue) {
    if (q.error) failedReviews += 1;
    else pendingReviews += 1;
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
            <Animated.View style={[styles.container, { opacity: fade }]}>
              <ScrollView
                ref={nav.scrollRef}
                keyboardShouldPersistTaps="handled"
                keyboardDismissMode="on-drag"
                showsVerticalScrollIndicator={false}
                contentContainerStyle={styles.scrollContent}
                key={screen}
              >
                {!!token && screen !== 'sync' && (
                  <SyncNotice
                    cached={learning.usingCache}
                    pending={pendingReviews}
                    failed={failedReviews}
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
            {showTabs && <AppTabs screen={screen} wordBack={nav.wordBack} navigate={navigate} />}
          </KeyboardAvoidingView>
        </SafeAreaView>
      </AudioContext.Provider>
    </EffectsContext.Provider>
  );
}
