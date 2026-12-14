import {
  Pressable,
  Text,
  type StyleProp,
  type ViewStyle,
  type TextStyle,
} from 'react-native';
import { ArrowRight, type LucideIcon } from 'lucide-react-native';
import { useStyles } from './styles/buttons.styles';

export function PrimaryButton({
  label,
  accessibilityLabel = label,
  onPress,
  variant = 'primary',
  icon: Icon = ArrowRight,
  filled = false,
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
  const color = variant === 'primary' ? colors.onPrimary : colors.primaryText;
  const icon = <Icon size={19} color={color} fill={filled ? color : 'none'} />;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.primaryButton,
        variant === 'secondary' && styles.secondaryButton,
        disabled && styles.disabled,
        pressed && !disabled && styles.pressed,
        style,
      ]}
    >
      {iconPosition === 'left' && icon}
      <Text
        style={[
          styles.primaryButtonText,
          variant === 'secondary' && styles.secondaryButtonText,
          textStyle,
        ]}
      >
        {label}
      </Text>
      {iconPosition === 'right' && icon}
    </Pressable>
  );
}
