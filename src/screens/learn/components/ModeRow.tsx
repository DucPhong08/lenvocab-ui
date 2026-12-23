import { Pressable, Text, View } from 'react-native';
import { ChevronRight, type LucideIcon } from 'lucide-react-native';
import { useStyles } from '../styles/styles';

/** Dòng có biểu tượng, tiêu đề và mô tả, bấm để mở một cách học hoặc một bộ từ. */
export function ModeRow({
  icon: Icon,
  title,
  description,
  onPress,
}: {
  icon: LucideIcon;
  title: string;
  description: string;
  onPress: () => void;
}) {
  const { styles, colors } = useStyles();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={title}
      accessibilityHint={description}
      onPress={onPress}
      style={({ pressed }) => [styles.modeRow, pressed && styles.pressed]}
    >
      <View style={styles.modeIcon}>
        <Icon size={20} color={colors.primaryText} />
      </View>
      <View style={styles.fill}>
        <Text style={styles.modeTitle}>{title}</Text>
        <Text style={styles.modeDescription}>{description}</Text>
      </View>
      <ChevronRight size={18} color={colors.muted} />
    </Pressable>
  );
}
