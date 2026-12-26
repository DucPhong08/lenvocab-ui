import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import RNFS from 'react-native-fs';
import enJson from '../../assets/locales/en.json';
import viJson from '../../assets/locales/vi.json';

/** Các ngôn ngữ giao diện app hỗ trợ. */
export type Language = 'vi' | 'en';

/**
 * Điền tham số vào các chỗ trống dạng {ten} trong câu.
 * Mảng thì điền lần lượt, object thì điền theo tên, một giá trị thì chỉ điền chỗ đầu tiên.
 */
export const fmt = (
  tpl: string,
  params: Record<string, string | number> | ReadonlyArray<string | number> | number | string,
) => {
  if (Array.isArray(params)) {
    let idx = 0;
    return tpl.replace(/\{[a-zA-Z0-9_]+\}/g, () => String(params[idx++] ?? ''));
  }
  if (typeof params === 'object' && params !== null) {
    return Object.entries(params).reduce(
      // Truyền hàm thay vì chuỗi để ký tự $ trong giá trị không bị hiểu là mẫu thay thế.
      (msg, [k, v]) => msg.replace(new RegExp(`\\{${k}\\}`, 'g'), () => String(v)),
      tpl,
    );
  }
  return tpl.replace(/\{[a-zA-Z0-9_]+\}/, () => String(params));
};

/** Chọn câu theo ngôn ngữ hiện tại, dùng ở nơi không gọi được hook như API và service. */
export const pickText = (
  enText: string,
  viText: string,
  locale: Language = currentLanguage,
): string => (locale === 'en' ? enText : viText);

// fn1, fn2 biến một câu mẫu thành hàm nhận 1 hoặc 2 tham số.
const fn1 = <A extends string | number>(tpl: string) => (a: A) => fmt(tpl, a);
/** Biến câu mẫu có hai chỗ trống thành hàm nhận hai tham số. */
const fn2 =
  <A extends string | number, B extends string | number>(tpl: string) =>
  (a: A, b: B) =>
    fmt(tpl, [a, b]);

/**
 * Đổi các câu có chỗ trống trong JSON thành hàm, để TypeScript báo lỗi khi thiếu tham số.
 * Thêm câu có {ten} vào JSON thì khai báo thêm ở đây.
 */
function buildTranslations(d: typeof viJson) {
  return {
    ...d,
    library: { ...d.library, samples: fn1<number>(d.library.samples) },
    auth: { ...d.auth, demoOtpNotice: fn1<string>(d.auth.demoOtpNotice) },
    onboarding: { ...d.onboarding, page: fn2<number, string>(d.onboarding.page) },
    review: {
      ...d.review,
      start: fn1<number>(d.review.start),
      sampleRound: fn1<number>(d.review.sampleRound),
      quizHint: fn1<number>(d.review.quizHint),
    },
    profile: {
      ...d.profile,
      scanQuotaDescription: (count: number, tier: string) => fmt(d.profile.scanQuotaDescription, [count, tier === 'PREMIUM' ? 'Plus' : 'Free']),
    },
    camera: { ...d.camera, selectScene: fn1<string>(d.camera.selectScene) },
    home: {
      ...d.home,
      dueTitle: fn1<number>(d.home.dueTitle),
      startDue: fn1<number>(d.home.startDue),
      greeting: fn1<string>(d.home.greeting),
      summary: fn2<number, number>(d.home.summary),
    },
    flashcards: {
      ...d.flashcards,
      reviewedCount: fn1<number>(d.flashcards.reviewedCount),
      remainingDue: fn1<number>(d.flashcards.remainingDue),
      reviewMore: fn1<number>(d.flashcards.reviewMore),
      nextInDays: fn1<number>(d.flashcards.nextInDays),
    },
    quiz: {
      ...d.quiz,
      correction: fn2<string, string>(d.quiz.correction),
      missedDescription: fn1<number>(d.quiz.missedDescription),
      practiceMore: fn1<number>(d.quiz.practiceMore),
      chooseSubtitle: fn1<number>(d.quiz.chooseSubtitle),
      contextHint: fn1<string>(d.quiz.contextHint),
    },
    history: {
      ...d.history,
      countText: fn1<number>(d.history.countText),
      openResult: fn2<string, string>(d.history.openResult),
      sampleCategory: fn2<number, string>(d.history.sampleCategory),
    },
    reviewSummary: {
      ...d.reviewSummary,
      inDays: fn1<number>(d.reviewSummary.inDays),
      dayLabel: fn2<string, number>(d.reviewSummary.dayLabel),
    },
    admin: { ...d.admin, reviews: fn1<number>(d.admin.reviews) },
    wordSets: {
      ...d.wordSets,
      wordCount: fn1<number>(d.wordSets.wordCount),
      full: fn1<number>(d.wordSets.full),
      save: fn1<number>(d.wordSets.save),
    },
    saved: {
      ...d.saved,
      countText: fn1<number>(d.saved.countText),
      matchingLoaded: fn1<number>(d.saved.matchingLoaded),
      matchingCount: fn1<number>(d.saved.matchingCount),
      loadedProgress: fn2<number, number>(d.saved.loadedProgress),
    },
    results: {
      ...d.results,
      detectedCount: fn1<number>(d.results.detectedCount),
      savedStickerLabel: fn1<string>(d.results.savedStickerLabel),
      sampleCount: fn1<number>(d.results.sampleCount),
      filterLevel: fn1<string>(d.results.filterLevel),
      extraSceneWordsAtLevel: fn1<string>(d.results.extraSceneWordsAtLevel),
      practiceAllWords: fn1<number>(d.results.practiceAllWords),
      practiceLevelWords: fn2<number, string>(d.results.practiceLevelWords),
      selectBoxLabel: fn2<string, number>(d.results.selectBoxLabel),
      selectChipLabel: fn2<string, number>(d.results.selectChipLabel),
    },
    word: {
      ...d.word,
      openLabel: fn2<string, string>(d.word.openLabel),
      photoLabel: fn1<string>(d.word.photoLabel),
      listenLabel: fn1<string>(d.word.listenLabel),
      savedLabel: fn1<string>(d.word.savedLabel),
      saveLabel: fn1<string>(d.word.saveLabel),
      openSceneLabel: fn1<string>(d.word.openSceneLabel),
      pronounceSentence: fn1<string>(d.word.pronounceSentence),
    },
    scan: { ...d.scan, partialImageMessage: fn1<string>(d.scan.partialImageMessage) },
  };
}

/** Toàn bộ chuỗi tiếng Việt. */
export const vi = buildTranslations(viJson);
/** Toàn bộ chuỗi tiếng Anh. */
export const en = buildTranslations(enJson);
/** Kiểu của bộ chuỗi, suy ra từ bản tiếng Việt. Bản tiếng Anh thiếu câu thì TypeScript báo lỗi. */
export type Translations = typeof vi;
/** Chọn bộ chuỗi theo ngôn ngữ. */
const dictionaries: Record<Language, Translations> = { vi, en };

/** File lưu ngôn ngữ đã chọn. */
const localePath = `${RNFS.DocumentDirectoryPath}/lenvocab-locale.txt`;
// Ghi file ngôn ngữ nối tiếp nhau để lựa chọn cuối cùng luôn là bản được lưu.
let localeWrites = Promise.resolve();
// Bản sao ngôn ngữ nằm ngoài React, cho code không dùng được hook.
let currentLanguage: Language = 'vi';

/** Ngôn ngữ hiện tại, dùng ở nơi không gọi được hook. */
export const getLocale = (): Language => currentLanguage;
/** Đổi ngôn ngữ ngoài React, không vẽ lại giao diện. Trong component hãy dùng setLocale của useI18n. */
export const setLocale = (lang: Language) => {
  currentLanguage = lang;
};

/** Tra câu theo đường dẫn, ví dụ t('scan.errorTitle'). Không tìm thấy thì trả lại chính `path`. */
export function t(
  path: string,
  params?: Record<string, string | number>,
  locale: Language = currentLanguage,
): string {
  let curr: unknown = dictionaries[locale] ?? dictionaries.vi;
  for (const part of path.split('.')) {
    curr = typeof curr === 'object' && curr !== null ? (curr as Record<string, unknown>)[part] : undefined;
  }
  // Câu dạng hàm ở đây chỉ nhận được `count`. Câu nhiều tham số thì dùng useI18n().strings.
  if (typeof curr === 'function') return curr(params?.count ?? 0);
  if (typeof curr === 'string') return params ? fmt(curr, params) : curr;
  return path;
}

/** Những gì useI18n trả về. */
type I18nContextType = {
  locale: Language;
  setLocale: (lang: Language) => void;
  strings: Translations;
  t: (path: string, params?: Record<string, string | number>) => string;
};

// Giá trị mặc định là tiếng Việt, dùng khi component nằm ngoài I18nProvider.
const I18nContext = createContext<I18nContextType>({
  locale: 'vi',
  setLocale: () => {},
  strings: vi,
  t: (path, params) => t(path, params, 'vi'),
});

/**
 * Cung cấp ngôn ngữ cho toàn app, đọc và lưu lựa chọn vào file trên máy.
 * Có `initialLocale` thì dùng luôn giá trị đó, không đọc file.
 */
export function I18nProvider({
  children,
  initialLocale,
}: {
  children: ReactNode;
  initialLocale?: Language;
}) {
  const prevLocale = useRef(currentLanguage); // ngôn ngữ trước khi có Provider
  // Ngôn ngữ đang dùng. Đổi state này thì mọi component dùng useI18n vẽ lại.
  const [locale, setLocaleState] = useState<Language>(() => {
    const start = initialLocale ?? 'vi';
    setLocale(start);
    return start;
  });
  const changes = useRef(0); // số lần người dùng đổi ngôn ngữ

  useEffect(() => {
    // Mở app: đọc ngôn ngữ đã lưu trong file. Chưa có file thì giữ tiếng Việt.
    const start = initialLocale ?? 'vi';
    setLocale(start);
    if (initialLocale !== undefined) {
      setLocaleState(initialLocale);
      const prev = prevLocale.current;
      return () => {
        setLocale(prev);
      };
    }
    let active = true;
    const version = changes.current;
    (async () => {
      try {
        await localeWrites;
        const val = await RNFS.readFile(localePath, 'utf8');
        // Người dùng đổi ngôn ngữ trong lúc đang đọc file thì giữ lựa chọn của họ.
        if (active && changes.current === version && (val === 'vi' || val === 'en')) {
          setLocaleState(val);
          setLocale(val);
        }
      } catch {}
    })();
    return () => {
      active = false;
    };
  }, [initialLocale]);

  /** Đổi ngôn ngữ: cập nhật giao diện ngay, sau đó mới ghi xuống file. */
  const changeLocale = useCallback((next: Language) => {
    changes.current += 1;
    setLocaleState(next);
    setLocale(next);
    localeWrites = localeWrites
      .then(() => RNFS.writeFile(localePath, next, 'utf8'))
      .catch(() => {});
  }, []);

  // useMemo để các component không vẽ lại khi ngôn ngữ chưa đổi.
  const value = useMemo<I18nContextType>(
    () => ({
      locale,
      setLocale: changeLocale,
      strings: dictionaries[locale] ?? dictionaries.vi,
      t: (path, params) => t(path, params, locale),
    }),
    [locale, changeLocale],
  );

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

/**
 * Hook lấy chuỗi giao diện và ngôn ngữ hiện tại.
 * Cách dùng: const { strings, locale, setLocale } = useI18n();
 * <Text>{strings.auth.title}</Text>
 */
export const useI18n = () => useContext(I18nContext);
