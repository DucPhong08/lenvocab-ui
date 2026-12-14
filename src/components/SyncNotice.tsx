import { Pressable, Text } from 'react-native';
import { CloudDownload } from 'lucide-react-native';
import { useI18n } from '@/i18n';
import { createStyles } from '@/theme/styles';

export function SyncNotice({
  cached,
  pending,
  failed,
  syncing,
  storageError,
  onPress,
}: {
  cached: boolean;
  pending: number;
  failed: number;
  syncing: boolean;
  storageError: string | null;
  onPress: () => void;
}) {
  const { styles, colors } = useStyles();
  const { offline } = useI18n().strings;
  if (!cached && !pending && !failed && !storageError) return null;
  const label = storageError
    ? offline.storageError
    : failed
    ? offline.rejected(failed)
    : syncing && pending
    ? offline.syncing
    : pending
    ? offline.pending(pending)
    : offline.usingCache;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${label}. ${offline.viewSync}`}
      onPress={onPress}
      style={styles.notice}
    >
      <CloudDownload size={18} color={colors.primaryText} />
      <Text accessibilityLiveRegion="polite" style={styles.text}>
        {label}
      </Text>
    </Pressable>
  );
}
const useStyles = createStyles(({ colors, font }) => ({
  notice: {
    alignSelf: 'center',
    width: '100%',
    maxWidth: 600,
    flexDirection: 'row',
    gap: 10,
    alignItems: 'center',
    padding: 12,
    minHeight: 48,
    backgroundColor: colors.primaryTint,
  },
  text: { ...font.note, color: colors.primaryText, flex: 1 },
}));
