import { createStyles } from '@/theme/styles';

export const useStyles = createStyles(({ colors, font, space, radius }) => ({
  primaryButton: {
    minHeight: 48,
    paddingHorizontal: space.lg,
    paddingVertical: space.md,
    borderRadius: radius.control,
    backgroundColor: colors.primary,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: space.sm,
  },
  secondaryButton: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.line,
  },
  primaryButtonText: {
    flexShrink: 1,
    textAlign: 'center',
    ...font.label,

    color: colors.onPrimary,
  },
  secondaryButtonText: { color: colors.primaryText },
  disabled: { opacity: 0.45 },
  pressed: { opacity: 0.78 },
  iconButton: {
    width: 44,
    height: 44,
    borderRadius: 15,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.line,
    justifyContent: 'center',
    alignItems: 'center',
  },
}));
