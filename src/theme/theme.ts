import { createColors } from './palette';
import { createTypography } from './typography';

const space = { xs: 4, sm: 8, md: 12, lg: 16, xl: 20 } as const;
const radius = { control: 14, card: 20 } as const;

export type ThemeOptions = { primary?: string; fontScale?: number };

export function createTheme({ primary, fontScale }: ThemeOptions = {}) {
  return {
    colors: createColors(primary),
    font: createTypography(fontScale),
    space,
    radius,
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
