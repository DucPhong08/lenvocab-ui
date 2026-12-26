import { useCallback, useEffect, useRef, useState, type RefObject } from 'react';
import { Animated, BackHandler, type ScrollViewInstance } from 'react-native';
import type { WordSet } from '@/api/contracts';
import type { Word } from '@/data/vocabulary';
import type { SavedSearch, Screen } from '@/types/screen';

/**
 * Điều hướng tự viết: màn đang mở, lịch sử Back và dữ liệu đi kèm khi chuyển màn.
 * Chỉ gọi một lần trong AppContent; màn hình nhận navigate/goBack qua props.
 */
export function useScreenNavigation() {
  const [screen, setScreen] = useState<Screen>('home');
  const [practiceWords, setPracticeWords] = useState<Word[]>(); // danh sách từ chọn sẵn để học
  const [wordSet, setWordSet] = useState<WordSet>();
  const [wordId, setWordId] = useState('notebook');
  const [savedSearch, setSavedSearch] = useState<SavedSearch>(); // để quay về kho từ đúng chỗ cũ
  const [wordBack, setWordBack] = useState<Screen>('results'); // màn đã mở chi tiết từ, để tô sáng tab

  // Từ đang lưu dở khi bị mời đăng nhập, sẽ lưu tiếp sau khi đăng nhập.
  const pendingSave = useRef<string | null>(null);
  // Callback cần màn mới nhất ngay, còn state chỉ đổi ở lần render sau.
  const currentScreen = useRef<Screen>('home');
  const screenHistory = useRef<Screen[]>([]);
  const scrollRef = useRef<ScrollViewInstance>(null); // ScrollView chung trong AppContent

  /** `recordHistory` là false khi quay lại, để không ghi màn vừa rời vào lịch sử. */
  const applyScreen = useCallback((next: Screen, recordHistory: boolean) => {
    // Xóa dữ liệu chỉ màn cũ cần.
    if (next !== 'auth') pendingSave.current = null;
    if (!['quiz', 'flashcards'].includes(next)) setPracticeWords(undefined);
    if (!['word-set', 'word', 'quiz', 'flashcards'].includes(next)) setWordSet(undefined);
    if (next !== 'word' && next !== 'saved') setSavedSearch(undefined);
    // Trang chủ là gốc nên xóa lịch sử.
    if (next === 'home') {
      screenHistory.current = [];
    } else if (
      recordHistory &&
      currentScreen.current !== next &&
      // Không cho quay lại màn đăng nhập hoặc giữa bài học.
      !['auth', 'quiz', 'flashcards'].includes(currentScreen.current)
    ) {
      // Giới hạn 32 màn.
      screenHistory.current = [...screenHistory.current.slice(-31), currentScreen.current];
    }
    currentScreen.current = next;
    setScreen(next);
    scrollRef.current?.scrollTo({ y: 0, animated: false });
  }, []);

  const navigate = useCallback((next: Screen) => applyScreen(next, true), [applyScreen]);

  /** Dùng khi phiên hết hạn: xóa lịch sử để Back không về màn cần đăng nhập. */
  const resetToAuth = useCallback(() => {
    screenHistory.current = [];
    applyScreen('auth', false);
  }, [applyScreen]);

  /** Trả false ở trang chủ để nút Back của Android thoát app. */
  const goBack = useCallback(() => {
    if (currentScreen.current === 'home') return false;
    // Bỏ các mục trùng màn hiện tại; hết lịch sử thì về trang chủ.
    let prev = screenHistory.current.pop();
    while (prev && prev === currentScreen.current) prev = screenHistory.current.pop();
    applyScreen(prev ?? 'home', false);
    return true;
  }, [applyScreen]);

  useEffect(() => {
    // Hai màn học tự bắt nút Back (useStudyExit) để hỏi trước khi thoát.
    if (screen === 'quiz' || screen === 'flashcards') return;
    const sub = BackHandler.addEventListener('hardwareBackPress', goBack);
    return () => sub.remove();
  }, [goBack, screen]);

  const scrollToTop = useCallback(() => scrollRef.current?.scrollTo({ y: 0, animated: false }), []);

  /** `search` giữ nội dung đang tìm để quay về kho từ đúng chỗ cũ. */
  const openWord = useCallback(
    (id: string, search?: SavedSearch) => {
      setSavedSearch(search);
      setWordBack(currentScreen.current);
      setWordId(id);
      navigate('word');
    },
    [navigate],
  );

  /** Cũng gọi sau khi sửa bộ từ để cập nhật bộ đang mở. */
  const openWordSet = useCallback(
    (set: WordSet) => {
      setWordSet(set);
      navigate('word-set');
    },
    [navigate],
  );

  const startPractice = useCallback(
    (words: Word[], mode: 'quiz' | 'flashcards' = 'quiz') => {
      setPracticeWords([...words]);
      navigate(mode);
    },
    [navigate],
  );

  /** `id` là từ sẽ lưu tiếp sau khi đăng nhập, null nếu không có. */
  const requestSignIn = useCallback(
    (id: string | null) => {
      pendingSave.current = id;
      navigate('auth');
    },
    [navigate],
  );

  return {
    screen,
    currentScreen,
    practiceWords,
    wordSet,
    wordId,
    wordBack,
    savedSearch,
    pendingSave,
    scrollRef,
    navigate,
    goBack,
    resetToAuth,
    scrollToTop,
    openWord,
    openWordSet,
    startPractice,
    requestSignIn,
  };
}

/**
 * Hiệu ứng mờ dần khi đổi màn (gán `fade` vào opacity của Animated.View) và hàm cuộn xuống cuối.
 * `animate` là false thì hiện ngay.
 */
export function useScreenMotion(
  screen: Screen,
  scrollRef: RefObject<ScrollViewInstance | null>,
  animate: boolean,
) {
  // Giữ trong ref để không tạo Animated.Value mới mỗi lần render.
  const fade = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    if (!animate) {
      fade.setValue(1);
      return;
    }
    fade.setValue(0);
    const anim = Animated.timing(fade, { toValue: 1, duration: 160, useNativeDriver: true });
    anim.start();
    return () => anim.stop();
  }, [screen, fade, animate]);

  const scrollToEnd = useCallback(
    () => scrollRef.current?.scrollToEnd({ animated: animate }),
    [scrollRef, animate],
  );

  return { fade, scrollToEnd };
}
