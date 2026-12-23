import { useCallback, useEffect, useRef, useState, type RefObject } from 'react';
import { Animated, BackHandler, type ScrollViewInstance } from 'react-native';
import type { WordSet } from '@/api/contracts';
import type { Word } from '@/data/vocabulary';
import type { SavedSearch, Screen } from '@/types/screen';

/**
 * Hook điều hướng tự viết: màn đang mở, lịch sử quay lại và dữ liệu đi kèm khi chuyển màn.
 * Dùng một lần trong AppContent, màn hình gọi navigate và goBack qua props.
 * Cách dùng: const nav = useScreenNavigation(); nav.navigate('saved');
 */
export function useScreenNavigation() {
  const [screen, setScreen] = useState<Screen>('home');
  const [practiceWords, setPracticeWords] = useState<Word[]>(); // danh sách từ chọn sẵn để học
  const [wordSet, setWordSet] = useState<WordSet>(); // bộ từ đang mở
  const [wordId, setWordId] = useState('notebook');
  const [savedSearch, setSavedSearch] = useState<SavedSearch>(); // nội dung đang tìm ở kho từ
  const [wordBack, setWordBack] = useState<Screen>('results'); // màn đã mở chi tiết từ

  // Id của từ đang lưu dở khi bị yêu cầu đăng nhập, để lưu tiếp sau đó.
  const pendingSave = useRef<string | null>(null);
  // Bản sao của `screen` để callback đọc được giá trị mới nhất ngay lập tức.
  const currentScreen = useRef<Screen>('home');
  const screenHistory = useRef<Screen[]>([]); // các màn đã qua, để quay lại
  const scrollRef = useRef<ScrollViewInstance>(null); // ScrollView chung nằm trong AppContent

  /** Chuyển màn, xóa dữ liệu của màn cũ và cuộn lên đầu. `recordHistory` là false khi quay lại. */
  const applyScreen = useCallback((next: Screen, recordHistory: boolean) => {
    // Rời màn nào thì xóa dữ liệu chỉ màn đó cần.
    if (next !== 'auth') pendingSave.current = null;
    if (!['quiz', 'flashcards'].includes(next)) setPracticeWords(undefined);
    if (!['word-set', 'word', 'quiz', 'flashcards'].includes(next)) setWordSet(undefined);
    if (next !== 'word' && next !== 'saved') setSavedSearch(undefined);
    // Về trang chủ thì bắt đầu lịch sử mới.
    if (next === 'home') {
      screenHistory.current = [];
    } else if (
      recordHistory &&
      currentScreen.current !== next &&
      // Không cho quay lại màn đăng nhập hoặc giữa bài học.
      !['auth', 'quiz', 'flashcards'].includes(currentScreen.current)
    ) {
      // Giữ tối đa 32 màn gần nhất.
      screenHistory.current = [...screenHistory.current.slice(-31), currentScreen.current];
    }
    currentScreen.current = next;
    setScreen(next);
    scrollRef.current?.scrollTo({ y: 0, animated: false });
  }, []);

  /** Mở một màn hình và ghi vào lịch sử. */
  const navigate = useCallback((next: Screen) => applyScreen(next, true), [applyScreen]);

  /** Về màn đăng nhập và xóa lịch sử, dùng khi phiên hết hạn. */
  const resetToAuth = useCallback(() => {
    screenHistory.current = [];
    applyScreen('auth', false);
  }, [applyScreen]);

  /** Quay lại màn trước. Trả false khi đang ở trang chủ, để nút Back của Android thoát app. */
  const goBack = useCallback(() => {
    if (currentScreen.current === 'home') return false;
    // Lấy màn gần nhất khác màn hiện tại, hết lịch sử thì về trang chủ.
    let prev = screenHistory.current.pop();
    while (prev && prev === currentScreen.current) prev = screenHistory.current.pop();
    applyScreen(prev ?? 'home', false);
    return true;
  }, [applyScreen]);

  useEffect(() => {
    // Hai màn học tự xử lý nút Back trong useStudyExit để hỏi trước khi thoát.
    if (screen === 'quiz' || screen === 'flashcards') return;
    const sub = BackHandler.addEventListener('hardwareBackPress', goBack);
    return () => sub.remove();
  }, [goBack, screen]);

  /** Cuộn lên đầu trang. */
  const scrollToTop = useCallback(() => scrollRef.current?.scrollTo({ y: 0, animated: false }), []);

  /** Mở chi tiết một từ. `search` là nội dung đang tìm, giữ lại để quay về kho từ. */
  const openWord = useCallback(
    (id: string, search?: SavedSearch) => {
      setSavedSearch(search);
      setWordBack(currentScreen.current);
      setWordId(id);
      navigate('word');
    },
    [navigate],
  );

  /** Mở một bộ từ, cũng dùng để cập nhật bộ đang mở sau khi sửa. */
  const openWordSet = useCallback(
    (set: WordSet) => {
      setWordSet(set);
      navigate('word-set');
    },
    [navigate],
  );

  /** Học danh sách từ cho trước, mặc định bằng quiz. */
  const startPractice = useCallback(
    (words: Word[], mode: 'quiz' | 'flashcards' = 'quiz') => {
      setPracticeWords([...words]);
      navigate(mode);
    },
    [navigate],
  );

  /** Mở màn đăng nhập. `id` là từ cần lưu tiếp sau khi đăng nhập, không có thì truyền null. */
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
 * Hook tạo hiệu ứng mờ dần khi chuyển màn và hàm cuộn xuống cuối.
 * Gán `fade` vào opacity của Animated.View. `animate` là false thì hiện ngay.
 */
export function useScreenMotion(
  screen: Screen,
  scrollRef: RefObject<ScrollViewInstance | null>,
  animate: boolean,
) {
  // Độ mờ của nội dung, 0 là trong suốt và 1 là hiện rõ. Giữ trong ref để không tạo lại khi render.
  const fade = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    // Mỗi lần đổi màn: đặt độ mờ về 0 rồi tăng lên 1 trong 160 ms.
    if (!animate) {
      fade.setValue(1);
      return;
    }
    fade.setValue(0);
    const anim = Animated.timing(fade, { toValue: 1, duration: 160, useNativeDriver: true });
    anim.start();
    return () => anim.stop();
  }, [screen, fade, animate]);

  /** Cuộn xuống cuối trang. */
  const scrollToEnd = useCallback(
    () => scrollRef.current?.scrollToEnd({ animated: animate }),
    [scrollRef, animate],
  );

  return { fade, scrollToEnd };
}
