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

export type Language = 'vi' | 'en';

export const fmt = (
  tpl: string,
  params: Record<string, string | number> | number | string,
) =>
  typeof params === 'object'
    ? Object.entries(params).reduce(
        (msg, [k, v]) => msg.replace(new RegExp(`\\{${k}\\}`, 'g'), String(v)),
        tpl,
      )
    : tpl.replace(/\{[a-zA-Z0-9_]+\}/, String(params));

export const pickText = (
  enText: string,
  viText: string,
  locale: Language = currentLanguage,
): string => (locale === 'en' ? enText : viText);

const countFn = (tpl: string) => (count: number) => fmt(tpl, count);
const strFn = (tpl: string) => (val: string) => fmt(tpl, val);

function buildTranslations(d: typeof viJson) {
  return {
    ...d,
    library: { ...d.library, samples: countFn(d.library.samples) },
    onboarding: {
      ...d.onboarding,
      page: (number: number, label: string) => fmt(d.onboarding.page, { number, label }),
    },
    review: {
      ...d.review,
      start: countFn(d.review.start),
      sampleRound: countFn(d.review.sampleRound),
      quizHint: countFn(d.review.quizHint),
    },
    offline: {
      ...d.offline,
      cached: countFn(d.offline.cached),
      pending: countFn(d.offline.pending),
      rejected: countFn(d.offline.rejected),
      savedAtLabel: strFn(d.offline.savedAtLabel),
      memoryRating: countFn(d.offline.memoryRating),
    },
    profile: {
      ...d.profile,
      scanQuotaDescription: (count: number, tier: string) =>
        fmt(d.profile.scanQuotaDescription, { count, tier }),
    },
    camera: { ...d.camera, selectScene: strFn(d.camera.selectScene) },
    home: {
      ...d.home,
      dueTitle: countFn(d.home.dueTitle),
      startDue: countFn(d.home.startDue),
      greeting: strFn(d.home.greeting),
      summary: (saved: number, quota: number) => fmt(d.home.summary, { saved, quota }),
    },
    flashcards: {
      ...d.flashcards,
      reviewedCount: countFn(d.flashcards.reviewedCount),
      remainingDue: countFn(d.flashcards.remainingDue),
      reviewMore: countFn(d.flashcards.reviewMore),
      nextInDays: countFn(d.flashcards.nextInDays),
    },
    quiz: {
      ...d.quiz,
      correction: (term: string, meaning: string) => fmt(d.quiz.correction, { term, meaning }),
      missedDescription: countFn(d.quiz.missedDescription),
      practiceMore: countFn(d.quiz.practiceMore),
      chooseSubtitle: countFn(d.quiz.chooseSubtitle),
      contextHint: strFn(d.quiz.contextHint),
    },
    history: {
      ...d.history,
      countText: countFn(d.history.countText),
      openResult: (title: string, time: string) => fmt(d.history.openResult, { title, time }),
      sampleCategory: (count: number, category: string) =>
        fmt(d.history.sampleCategory, { count, category }),
    },
    saved: {
      ...d.saved,
      countText: countFn(d.saved.countText),
      matchingLoaded: countFn(d.saved.matchingLoaded),
      matchingCount: countFn(d.saved.matchingCount),
      loadedProgress: (loaded: number, total: number) =>
        fmt(d.saved.loadedProgress, { loaded, total }),
    },
    results: {
      ...d.results,
      detectedCount: countFn(d.results.detectedCount),
      savedStickerLabel: strFn(d.results.savedStickerLabel),
      sampleCount: countFn(d.results.sampleCount),
      filterLevel: strFn(d.results.filterLevel),
      extraSceneWordsAtLevel: strFn(d.results.extraSceneWordsAtLevel),
      practiceAllWords: countFn(d.results.practiceAllWords),
      practiceLevelWords: (count: number, level: string) =>
        fmt(d.results.practiceLevelWords, { count, level }),
      selectBoxLabel: (term: string, index: number) =>
        fmt(d.results.selectBoxLabel, { term, index }),
      selectChipLabel: (term: string, index: number) =>
        fmt(d.results.selectChipLabel, { term, index }),
    },
    word: {
      ...d.word,
      openLabel: (term: string, meaning: string) => fmt(d.word.openLabel, { term, meaning }),
      photoLabel: strFn(d.word.photoLabel),
      listenLabel: strFn(d.word.listenLabel),
      savedLabel: strFn(d.word.savedLabel),
      saveLabel: strFn(d.word.saveLabel),
      openSceneLabel: strFn(d.word.openSceneLabel),
    },
    scan: { ...d.scan, partialImageMessage: strFn(d.scan.partialImageMessage) },
  };
}

export const vi = buildTranslations(viJson);
export const en = buildTranslations(enJson);
export type Translations = typeof vi;
const dictionaries: Record<Language, Translations> = { vi, en };

const localePath = `${RNFS.DocumentDirectoryPath}/lenvocab-locale.txt`;
let localeWrites = Promise.resolve();
let currentLanguage: Language = 'vi';

export const getLocale = (): Language => currentLanguage;
export const setLocale = (lang: Language) => {
  currentLanguage = lang;
};

export function t(
  path: string,
  params?: Record<string, string | number>,
  locale: Language = currentLanguage,
): string {
  let curr: unknown = dictionaries[locale] ?? dictionaries.vi;
  for (const part of path.split('.')) {
    curr = typeof curr === 'object' && curr !== null ? (curr as Record<string, unknown>)[part] : undefined;
  }
  if (typeof curr === 'function') return curr(params?.count ?? 0);
  if (typeof curr === 'string') return params ? fmt(curr, params) : curr;
  return path;
}

export type I18nContextType = {
  locale: Language;
  setLocale: (lang: Language) => void;
  strings: Translations;
  t: (path: string, params?: Record<string, string | number>) => string;
};

const I18nContext = createContext<I18nContextType>({
  locale: 'vi',
  setLocale: () => {},
  strings: vi,
  t: (path, params) => t(path, params, 'vi'),
});

export function I18nProvider({
  children,
  initialLocale,
}: {
  children: ReactNode;
  initialLocale?: Language;
}) {
  const prevLocale = useRef(currentLanguage);
  const [locale, setLocaleState] = useState<Language>(() => {
    const start = initialLocale ?? 'vi';
    setLocale(start);
    return start;
  });
  const changes = useRef(0);

  useEffect(() => {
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
    localeWrites
      .then(() => RNFS.readFile(localePath, 'utf8'))
      .then(val => {
        if (active && changes.current === version && (val === 'vi' || val === 'en')) {
          setLocaleState(val);
          setLocale(val);
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [initialLocale]);

  const changeLocale = useCallback((next: Language) => {
    changes.current += 1;
    setLocaleState(next);
    setLocale(next);
    localeWrites = localeWrites
      .then(() => RNFS.writeFile(localePath, next, 'utf8'))
      .catch(() => {});
  }, []);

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

export const useI18n = () => useContext(I18nContext);
