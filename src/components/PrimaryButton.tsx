import { Pressable, Text, type StyleProp, type TextStyle, type ViewStyle } from 'react-native';
import { ArrowRight, type LucideIcon } from 'lucide-react-native';
import { createStyles } from '@/theme';

/**
 * Nút chính dùng khắp app. Hành động phụ thì dùng variant="secondary".
 * Cách dùng: <PrimaryButton label="Lưu" onPress={save} disabled={busy} />
 */
export function PrimaryButton({
  label,
  accessibilityLabel = label, // câu cho trình đọc màn hình, mặc định giống nhãn
  onPress,
  variant = 'primary',
  icon: Icon = ArrowRight, // đổi tên thành Icon để dùng như component
  filled = false, // tô đặc biểu tượng
  iconPosition = 'right',
  disabled = false,
  style,
  textStyle,
}: {
  label: string;
  accessibilityLabel?: string;
  onPress: () => void;
  variant?: 'primary' | 'secondary';
  icon?: LucideIcon;
  filled?: boolean;
  iconPosition?: 'left' | 'right';
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
  textStyle?: StyleProp<TextStyle>;
}) {
  const { styles, colors } = useStyles();
  // Chữ và biểu tượng cùng màu, tùy nút chính hay nút phụ.
  const color = variant === 'primary' ? colors.onPrimary : colors.primaryText;
  const icon = <Icon size={19} color={color} fill={filled ? color : 'none'} />;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      // Ghép nhiều style: phần sau ghi đè phần trước, giá trị false bị bỏ qua.
      // `style` truyền từ ngoài đặt cuối nên luôn được ưu tiên.
      style={({ pressed }) => [
        styles.button,
        variant === 'secondary' && styles.secondary,
        disabled && styles.disabled,
        pressed && !disabled && styles.pressed,
        style,
      ]}
    >
      {iconPosition === 'left' && icon}
      <Text style={[styles.text, variant === 'secondary' && styles.secondaryText, textStyle]}>
        {label}
      </Text>
      {iconPosition === 'right' && icon}
    </Pressable>
  );
}

// Style riêng của nút.
const useStyles = createStyles(({ colors, font, radius, space }) => ({
  button: {
    minHeight: 50,
    paddingHorizontal: space.lg,
    paddingVertical: space.md,
    borderRadius: radius.control,
    backgroundColor: colors.primary,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: space.sm,
  },
  secondary: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.line,
  },
  text: { flexShrink: 1, textAlign: 'center', ...font.label, color: colors.onPrimary },
  secondaryText: { color: colors.primaryText },
  disabled: { opacity: 0.45 },
  pressed: { opacity: 0.78 },
}));
