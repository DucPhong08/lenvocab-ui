import { createTheme, defaultTheme } from '@/theme';

test('default theme uses the calm palette and shared text sizes', () => {
  const { colors, font } = createTheme();
  expect(colors).toMatchObject({
    background: '#FBF7F0',
    primary: '#136B69',
    primaryTint: '#E7F1F0',
    highlight: '#C3DEDB',
    onPrimary: '#FFFFFF',
  });
  expect(font.size.body).toBe(14);
  expect(font.line.body).toBe(21);
});

test.each([
  ['#FFFFFF', '#000000'],
  ['#000000', '#FFFFFF'],
  ['#123456', '#FFFFFF'],
  ['#FFF59D', '#000000'],
  ['#777777', '#000000'],
])('chooses readable button text for %s', (primary, onPrimary) => {
  const { colors } = createTheme({ primary });
  expect(colors.primary).toBe(primary);
  expect(colors.onPrimary).toBe(onPrimary);
  expect(colors.onOverlay).toBe('#FFFFFF');
  expect(colors.success).toBe('#1F6E43');
});

test('light accents still have readable labels on light surfaces', () => {
  const { colors } = createTheme({ primary: '#FFFFFF' });
  expect(colors.primaryText).not.toBe(colors.primary);
  expect(colors.primaryTint).toBe('#FFFFFF');
});

test('supports short hex and falls back safely for invalid colors', () => {
  expect(createTheme({ primary: '#abc' }).colors.primary).toBe('#AABBCC');
  expect(createTheme({ primary: 'red' }).colors.primary).toBe('#136B69');
  expect(createTheme({ primary: '#12345' }).colors.primary).toBe('#136B69');
});

test('scales sizes and line spacing together without scaling font weight', () => {
  const { font } = createTheme({ fontScale: 1.2 });
  expect(font.size.body).toBeCloseTo(16.8);
  expect(font.line.body).toBeCloseTo(25.2);
  expect(font.weight.heavy).toBe('800');
  expect(createTheme({ fontScale: 0 }).font.size.body).toBe(14);
  expect(createTheme({ fontScale: NaN }).font.size.body).toBe(14);
});

const parseHexRgba = (hex: string): [number, number, number, number] => {
  const clean = hex.replace('#', '');
  const channels = [0, 2, 4].map(i => parseInt(clean.slice(i, i + 2), 16) / 255);
  const alpha = clean.length === 8 ? parseInt(clean.slice(6, 8), 16) / 255 : 1;
  return [channels[0], channels[1], channels[2], alpha];
};

const compositeOver = (fgHex: string, bgHex = '#FFFFFF'): [number, number, number] => {
  const [fgR, fgG, fgB, alpha] = parseHexRgba(fgHex);
  const [bgR, bgG, bgB] = parseHexRgba(bgHex);
  return [
    fgR * alpha + bgR * (1 - alpha),
    fgG * alpha + bgG * (1 - alpha),
    fgB * alpha + bgB * (1 - alpha),
  ];
};

const srgbLuminance = (hex: string, backdrop = '#FFFFFF') =>
  compositeOver(hex, backdrop).reduce((sum, ch, i) => {
    const linear = ch <= 0.04045 ? ch / 12.92 : ((ch + 0.055) / 1.055) ** 2.4;
    return sum + [0.2126, 0.7152, 0.0722][i] * linear;
  }, 0);

const wcagContrast = (fg: string, bg: string) => {
  const bgLum = srgbLuminance(bg);
  // Composite semi-transparent foreground over resolved opaque backdrop if needed
  const fgLum = srgbLuminance(fg, bg.length === 9 ? '#FFFFFF' : bg);
  const [hi, lo] = [fgLum, bgLum].sort((a, b) => b - a);
  return (hi + 0.05) / (lo + 0.05);
};

test('defaultTheme colors satisfy WCAG AA contrast and contain no legacy purple/indigo hex', () => {
  const { colors } = defaultTheme;

  const aaPairs: Array<[keyof typeof colors, keyof typeof colors]> = [
    ['text', 'surface'],
    ['text', 'background'],
    ['text', 'surfaceMuted'],
    ['text', 'primaryTint'],
    ['text', 'highlight'],
    ['text', 'stickerTint'],
    ['text', 'accent'],
    ['text', 'accentTint'],
    ['text', 'successTint'],
    ['text', 'errorTint'],
    ['text', 'warningTint'],
    ['muted', 'surface'],
    ['muted', 'background'],
    ['muted', 'surfaceMuted'],
    ['muted', 'primaryTint'],
    ['muted', 'accentTint'],
    ['primaryText', 'surface'],
    ['primaryText', 'background'],
    ['primaryText', 'surfaceMuted'],
    ['primaryText', 'primaryTint'],
    ['primaryText', 'highlight'],
    ['accentText', 'surface'],
    ['accentText', 'background'],
    ['accentText', 'accentTint'],
    ['onPrimary', 'primary'],
    ['onOverlay', 'overlay'],
    ['onOverlay', 'text'],
    ['success', 'surface'],
    ['success', 'background'],
    ['success', 'successTint'],
    ['error', 'surface'],
    ['error', 'background'],
    ['error', 'errorTint'],
    ['warning', 'surface'],
    ['warning', 'background'],
    ['warning', 'warningTint'],
  ];

  for (const [fg, bg] of aaPairs) {
    expect(wcagContrast(colors[fg], colors[bg])).toBeGreaterThanOrEqual(4.5);
  }

  expect(wcagContrast(colors.primary, colors.line)).toBeGreaterThanOrEqual(3.0);

  const paletteValues = Object.values(colors).map(v => v.toUpperCase());
  const legacyColdHexes = [
    '#53477a',
    '#584d80',
    '#51' + '4670',
    '#453a69',
    '#d9d1ec',
    '#edebf2',
    '#4f46e5',
  ];
  for (const hex of legacyColdHexes) {
    expect(paletteValues).not.toContain(hex.toUpperCase());
  }
});
