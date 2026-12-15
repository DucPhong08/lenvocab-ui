import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import { StyleSheet, type ImageSourcePropType } from 'react-native';

export const sceneImages: Record<string, ImageSourcePropType> = {
  desk: require('../../assets/scenes/desk.png'),
  kitchen: require('../../assets/scenes/kitchen.png'),
  street: require('../../assets/scenes/street.png'),
  library: require('../../assets/scenes/library.png'),
  cafe: require('../../assets/scenes/cafe.jpg'),
  supermarket: require('../../assets/scenes/supermarket.jpg'),
  park: require('../../assets/scenes/park.jpg'),
  office: require('../../assets/scenes/office.jpg'),
  gym: require('../../assets/scenes/gym.jpg'),
  airport: require('../../assets/scenes/airport.jpg'),
};
export const sceneImage = (key: string) => sceneImages[key] ?? sceneImages.desk;

const baseColors = {
  background: '#FBFAF8',
  surface: '#FFFFFF',
  surfaceMuted: '#EFEEEB',
  text: '#282733',
  muted: '#5B5961',
  line: '#D9D6DD',
  primary: '#584D80',
  primaryEdge: '#453A69',
  onPrimary: '#FFFFFF',
  primaryText: '#514670',
  primaryTint: '#EDEBF2',
  highlight: '#D9D1EC',
  stickerTint: '#F1F0EB',
  accent: '#BAAEA6',
  accentTint: '#F1EEEC',
  accentText: '#514B50',
  overlay: '#282733E8',
  onOverlay: '#FFFFFF',
  selectionFill: '#D9D1EC33',
  success: '#2D754F',
  successTint: '#E7F5E8',
  error: '#BB4C3B',
  errorTint: '#FFF1ED',
  warning: '#946132',
  warningTint: '#FDF3E7',
};

const rgb = (hex: string) => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16));
const luminance = (hex: string) =>
  rgb(hex).reduce((sum, val, i) => {
    const ch = val / 255;
    return sum + [0.2126, 0.7152, 0.0722][i] * (ch <= 0.04045 ? ch / 12.92 : ((ch + 0.055) / 1.055) ** 2.4);
  }, 0);
const contrast = (a: string, b: string) => {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
};
const mix = (a: string, b: string, amount: number) => {
  const dst = rgb(b);
  return (
    '#' +
    rgb(a)
      .map((v, i) => Math.round(v + (dst[i] - v) * amount).toString(16).padStart(2, '0'))
      .join('')
      .toUpperCase()
  );
};

export function createColors(value = baseColors.primary) {
  if (!/^#(?:[\da-f]{3}|[\da-f]{6})$/i.test(value)) return { ...baseColors };
  const primary = (
    value.length === 4 ? '#' + [...value.slice(1)].map(c => c + c).join('') : value
  ).toUpperCase();
  if (primary === baseColors.primary) return { ...baseColors };
  const primaryTint = mix(primary, '#FFFFFF', 0.9);
  const highlight = mix(primary, '#FFFFFF', 0.7);
  const surfaces = [primaryTint, highlight, baseColors.surfaceMuted, baseColors.background];
  let primaryText = primary;
  for (let step = 1; step <= 10 && surfaces.some(c => contrast(primaryText, c) < 4.5); step++) {
    primaryText = mix(primary, '#000000', step / 10);
  }
  return {
    ...baseColors,
    primary,
    primaryEdge: mix(primary, '#000000', 0.25),
    primaryText,
    primaryTint,
    highlight,
    selectionFill: highlight + '33',
    onPrimary: contrast(primary, '#FFFFFF') >= contrast(primary, '#000000') ? '#FFFFFF' : '#000000',
  };
}

const baseSize = {
  badge: 11, caption: 12, small: 13, body: 14, label: 15, subtitle: 16,
  reading: 17, avatar: 18, emptyTitle: 19, brand: 21, section: 22, profileAvatar: 23,
  meaning: 26, heading: 28, question: 30, onboarding: 31, screen: 32, auth: 33,
  flashcard: 35, word: 36, initial: 44,
};
const baseLine = {
  caption: 18, hint: 19, small: 20, body: 21, subtitle: 23, description: 24,
  example: 25, reading: 26, section: 28, onboarding: 38, screen: 39, auth: 41, flashcard: 43,
};
const scaleMap = <T extends Record<string, number>>(obj: T, f: number) =>
  Object.fromEntries(Object.entries(obj).map(([k, v]) => [k, v * f])) as { [K in keyof T]: number };

export function createTypography(value = 1) {
  const factor = Number.isFinite(value) && value > 0 ? value : 1;
  const size = scaleMap(baseSize, factor);
  const line = scaleMap(baseLine, factor);
  const weight = { bold: '700', heavy: '800' } as const;
  const display = { fontFamily: 'Quicksand', fontWeight: weight.bold };
  return {
    size,
    line,
    weight,
    display,
    badge: { fontSize: size.badge, fontWeight: weight.heavy },
    action: { fontSize: size.small, fontWeight: weight.bold },
    label: { fontSize: size.label, fontWeight: weight.heavy },
    title: { fontSize: size.subtitle, fontWeight: weight.heavy },
    sectionTitle: { ...display, fontSize: size.section, lineHeight: line.section },
    studyWord: { ...display, fontSize: size.word, lineHeight: line.flashcard },
    reading: { fontSize: size.reading, lineHeight: line.reading },
    heading: { fontSize: size.heading, ...display },
    body: { fontSize: size.body, lineHeight: line.body },
    note: { fontSize: size.caption, lineHeight: line.caption },
    description: { fontSize: size.small, lineHeight: line.small },
    captionStrong: { fontSize: size.caption, fontWeight: weight.bold },
    bodyStrong: { fontSize: size.body, fontWeight: weight.bold },
    captionHeavy: { fontSize: size.caption, fontWeight: weight.heavy },
  };
}

const space = { xs: 4, sm: 8, md: 12, lg: 16, xl: 20 } as const;
const radius = { sm: 10, control: 14, card: 20, lg: 24, pill: 999 } as const;

export type ThemeOptions = { primary?: string; fontScale?: number };

export function createTheme({ primary, fontScale }: ThemeOptions = {}) {
  const colors = createColors(primary);
  return {
    colors,
    font: createTypography(fontScale),
    space,
    radius,
    surfaceCard: {
      backgroundColor: colors.surface,
      borderWidth: 1,
      borderColor: colors.line,
      borderRadius: radius.card,
      shadowColor: colors.text,
      shadowOpacity: 0.03,
      shadowRadius: 8,
      shadowOffset: { width: 0, height: 2 },
      elevation: 1,
    },
  };
}

export const defaultTheme = createTheme();
export type Theme = ReturnType<typeof createTheme>;

export const layout = {
  page: {
    width: '100%',
    maxWidth: 600,
    alignSelf: 'center',
    paddingHorizontal: space.xl,
    paddingTop: 12,
    paddingBottom: 32,
  },
} as const;

type ThemeValue = Theme & {
  setTheme: (options: ThemeOptions) => void;
  resetTheme: () => void;
};
const missingProvider = () => {
  throw new Error('ThemeProvider is required to update the theme.');
};
const ThemeContext = createContext<ThemeValue>({
  ...defaultTheme,
  setTheme: missingProvider,
  resetTheme: missingProvider,
});

export function ThemeProvider({
  children,
  initialOptions = {},
}: {
  children: ReactNode;
  initialOptions?: ThemeOptions;
}) {
  const [options, setOptions] = useState(initialOptions);
  const setTheme = useCallback(
    (next: ThemeOptions) => setOptions(prev => ({ ...prev, ...next })),
    [],
  );
  const resetTheme = useCallback(() => setOptions({}), []);
  const value = useMemo(
    () => ({ ...createTheme(options), setTheme, resetTheme }),
    [options, setTheme, resetTheme],
  );
  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export const useTheme = () => useContext(ThemeContext);

type Styles = Parameters<typeof StyleSheet.create>[0];
export function createStyles<const T extends Styles>(create: (theme: Theme) => T) {
  const cache = new WeakMap<Theme, Theme & { styles: Readonly<T> }>();
  return function useStyles() {
    const theme = useTheme();
    let entry = cache.get(theme);
    if (!entry) {
      entry = { ...theme, styles: StyleSheet.create(create(theme)) };
      cache.set(theme, entry);
    }
    return entry;
  };
}
