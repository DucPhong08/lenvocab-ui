import { Pressable, Text, View } from 'react-native';
import { ChevronRight, type LucideIcon } from 'lucide-react-native';
import { useStyles } from '../styles/styles';

export function MenuItem({
  label,
  icon: Icon,
  count,
  description,
  onPress,
}: {
  label: string;
  icon: LucideIcon;
  count?: number;
  description?: string;
  onPress?: () => void;
}) {
  const { styles, colors } = useStyles();
  const content = (
    <>
      <View style={styles.menuIcon}>
        <Icon size={19} color={colors.primaryText} />
      </View>
      <View style={styles.fill}>
        <Text style={styles.menuText}>{label}</Text>
        {!!description && <Text style={styles.menuHint}>{description}</Text>}
      </View>
      {count !== undefined && <Text style={styles.menuCount}>{count}</Text>}
    </>
  );
  if (!onPress) return <View style={styles.menuItem}>{content}</View>;
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => [styles.menuItem, pressed && { opacity: 0.7 }]}
    >
      {content}
      <ChevronRight size={18} color={colors.muted} />
    </Pressable>
  );
}
