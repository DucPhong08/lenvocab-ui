import { Pressable, Text } from 'react-native';
import { createStyles } from '@/theme/styles';

export function ChoiceChip({
  label,
  description = label,
  selected,
  disabled = false,
  onPress,
}: {
  label: string;
  description?: string;
  selected: boolean;
  disabled?: boolean;
  onPress: () => void;
}) {
  const { styles } = useStyles();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={description}
      accessibilityState={{ selected, disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.chip,
        selected && styles.selected,
        (pressed || disabled) && styles.dimmed,
      ]}
    >
      <Text style={[styles.label, selected && styles.selectedLabel]}>
        {label}
      </Text>
    </Pressable>
  );
}

const useStyles = createStyles(({ colors, font, space, radius }) => ({
  chip: {
    flexGrow: 1,
    minWidth: 48,
    minHeight: 48,
    paddingHorizontal: space.md,
    paddingVertical: space.sm,
    borderRadius: radius.control,
    backgroundColor: colors.surfaceMuted,
    alignItems: 'center',
    justifyContent: 'center',
  },
  selected: { backgroundColor: colors.primary },
  label: { ...font.action, color: colors.text, textAlign: 'center' },
  selectedLabel: { color: colors.onPrimary },
  dimmed: { opacity: 0.65 },
}));
