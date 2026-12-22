import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import { StyleSheet, type ImageSourcePropType } from 'react-native';

// Metro chỉ đóng gói được ảnh khi require có đường dẫn cố định, nên phải liệt kê từng file.
const sceneImages: Record<string, ImageSourcePropType> = {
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
/** Ảnh của chủ đề mẫu. Key lạ thì dùng ảnh 'desk'. */
export const sceneImage = (key: string) => sceneImages[key] ?? sceneImages.desk;

// Bảng màu gốc của app, muốn đổi màu cả app thì sửa ở đây.
// Đuôi Text là màu chữ, Tint là nền nhạt cùng tông, on là màu chữ đặt trên nền đó.
const baseColors = {
  // Nền, chữ và đường kẻ.
  background: '#FBF7F0',
  surface: '#FFFFFF',
  surfaceMuted: '#F2EBE0',
  text: '#26201A',
  muted: '#5C5248',
  line: '#D8CCBD',
  // Màu chính và các màu sinh ra từ nó.
  primary: '#136B69',
  primaryEdge: '#0E504F',
  onPrimary: '#FFFFFF',
  primaryText: '#105A58',
  primaryTint: '#E7F1F0',
  highlight: '#C3DEDB',
  // Nền của sticker và màu nhấn phụ.
  stickerTint: '#F6EFE4',
  accent: '#DE9552',
  accentTint: '#FDF0E2',
  accentText: '#7A4314',
  // Lớp phủ trên ảnh. Hai ký tự cuối là độ trong suốt.
  overlay: '#26201AE8',
  onOverlay: '#FFFFFF',
  selectionFill: '#C3DEDB33',
  // Màu trạng thái: đúng, sai, cảnh báo.
  success: '#1F6E43',
  successTint: '#E6F4EC',
  error: '#B8332A',
  errorTint: '#FDECE9',
  warning: '#8A5212',
  warningTint: '#FEF2DC',
};

/** Tách '#RRGGBB' thành [r, g, b]. */
const rgb = (hex: string) => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16));
/** Độ sáng tương đối của màu theo công thức WCAG. */
const luminance = (hex: string) =>
  rgb(hex).reduce((sum, val, i) => {
    const ch = val / 255;
    return sum + [0.2126, 0.7152, 0.0722][i] * (ch <= 0.04045 ? ch / 12.92 : ((ch + 0.055) / 1.055) ** 2.4);
  }, 0);
/** Độ tương phản WCAG giữa hai màu, từ 1 đến 21. */
const contrast = (a: string, b: string) => {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
};
/** Pha màu `a` về phía `b` theo `amount` (0 đến 1). */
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

/** Sinh bảng màu từ một màu chính. Mã màu sai định dạng thì trả bảng màu gốc. */
function createColors(value = baseColors.primary) {
  if (!/^#(?:[\da-f]{3}|[\da-f]{6})$/i.test(value)) return { ...baseColors };
  const primary = (
    value.length === 4 ? '#' + [...value.slice(1)].map(c => c + c).join('') : value
  ).toUpperCase();
  if (primary === baseColors.primary) return { ...baseColors };
  const primaryTint = mix(primary, '#FFFFFF', 0.9);
  const highlight = mix(primary, '#FFFFFF', 0.7);
  const surfaces = [primaryTint, highlight, baseColors.surfaceMuted, baseColors.background];
  let primaryText = primary;
  // Làm tối dần màu chữ tới khi đạt tương phản 4.5:1 (WCAG AA) trên các nền sáng.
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

// Cỡ chữ gốc, đặt tên theo nơi dùng.
const baseSize = {
  badge: 11, caption: 12, small: 13, body: 14, label: 15, subtitle: 16,
  reading: 17, avatar: 18, emptyTitle: 19, brand: 21, section: 22, profileAvatar: 23,
  meaning: 26, heading: 28, question: 30, onboarding: 31, screen: 32, word: 36,
};
// Chiều cao dòng gốc.
const baseLine = {
  caption: 18, hint: 19, small: 20, body: 21, subtitle: 23,
  example: 25, reading: 26, section: 28, onboarding: 38, screen: 39, flashcard: 43,
};
/** Nhân mọi giá trị trong object với `f`. */
const scaleMap = <T extends Record<string, number>>(obj: T, f: number) =>
  Object.fromEntries(Object.entries(obj).map(([k, v]) => [k, v * f])) as { [K in keyof T]: number };

/** Tạo cỡ chữ và kiểu chữ. `value` là hệ số phóng to, giá trị sai thì dùng 1. */
function createTypography(value = 1) {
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
    // Kiểu chữ dựng sẵn, dùng bằng cách trải ra: { ...font.body, color: colors.text }.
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

// Khoảng cách và độ bo góc dùng chung, để các màn đều nhau.
const space = { xs: 4, sm: 8, md: 12, lg: 16, xl: 20 } as const;
const radius = { sm: 10, control: 14, card: 20, lg: 24, pill: 999 } as const;

/** Những gì đổi được: màu chính và hệ số phóng chữ. */
type ThemeOptions = { primary?: string; fontScale?: number };

/** Gộp màu, chữ, khoảng cách và bo góc thành một theme. */
function createTheme({ primary, fontScale }: ThemeOptions = {}) {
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
    },
  };
}

const defaultTheme = createTheme(); // theme khi không có ThemeProvider
/** Kiểu của theme, suy ra từ createTheme nên thêm trường mới thì không phải khai báo lại. */
type Theme = ReturnType<typeof createTheme>;

/** Khung nội dung chung của mọi màn hình. */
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

/** Những gì useTheme trả về: theme và hai hàm đổi theme. */
type ThemeValue = Theme & {
  setTheme: (options: ThemeOptions) => void;
  resetTheme: () => void;
};
/** Báo lỗi rõ ràng khi đổi theme mà quên bọc ThemeProvider. */
const missingProvider = () => {
  throw new Error('ThemeProvider is required to update the theme.');
};
// Đọc theme không cần Provider, nhưng đổi theme thì bắt buộc phải có.
const ThemeContext = createContext<ThemeValue>({
  ...defaultTheme,
  setTheme: missingProvider,
  resetTheme: missingProvider,
});

/** Cung cấp theme cho toàn app. setTheme gộp thêm tùy chọn, resetTheme trở về mặc định. */
export function ThemeProvider({
  children,
  initialOptions = {},
}: {
  children: ReactNode;
  initialOptions?: ThemeOptions;
}) {
  const [options, setOptions] = useState(initialOptions); // các tùy chọn đang áp dụng
  /** Đổi một phần theme, ví dụ setTheme({ fontScale: 1.2 }). */
  const setTheme = useCallback(
    (next: ThemeOptions) => setOptions(prev => ({ ...prev, ...next })),
    [],
  );
  /** Trở về theme mặc định. */
  const resetTheme = useCallback(() => setOptions({}), []);
  // Chỉ tính lại bảng màu và cỡ chữ khi tùy chọn đổi.
  const value = useMemo(
    () => ({ ...createTheme(options), setTheme, resetTheme }),
    [options, setTheme, resetTheme],
  );
  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

/** Hook lấy màu, chữ và khoảng cách. Nếu cần viết style thì dùng createStyles. */
export const useTheme = () => useContext(ThemeContext);

/** Kiểu đầu vào mà StyleSheet.create chấp nhận. */
type Styles = Parameters<typeof StyleSheet.create>[0];
/**
 * Tạo hook style theo theme. Gọi một lần ở ngoài component, rồi dùng hook ở bên trong:
 * const useStyles = createStyles(({ colors }) => ({ box: { backgroundColor: colors.surface } }));
 * const { styles, colors } = useStyles();
 */
export function createStyles<const T extends Styles>(create: (theme: Theme) => T) {
  // Mọi component gọi cùng hook dùng chung một StyleSheet, chỉ tạo lại khi theme đổi.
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
