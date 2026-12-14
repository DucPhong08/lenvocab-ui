import { createStyles } from '@/theme/styles';
import { Text, View } from 'react-native';
import { TopBar } from './TopBar';
import { useI18n } from '@/i18n';

export function StudyProgress({
  title,
  onBack,
  current,
  total,
}: {
  title: string;
  onBack: () => void;
  current: number;
  total: number;
}) {
  const { styles } = useStyles();
  const { study } = useI18n().strings;
  return (
    <>
      <TopBar
        title={title}
        onBack={onBack}
        action={
          <Text style={styles.counter}>
            {current}/{total}
          </Text>
        }
      />
      <View
        accessibilityRole="progressbar"
        accessibilityLabel={study.progress}
        accessibilityValue={{ min: 0, max: total, now: current }}
        style={styles.track}
      >
        <View
          style={[
            styles.fill,
            { width: `${total ? (current / total) * 100 : 0}%` },
          ]}
        />
      </View>
    </>
  );
}

const useStyles = createStyles(({ colors, font }) => ({
  counter: { ...font.captionHeavy, color: colors.primaryText },
  track: {
    height: 5,
    borderRadius: 6,
    backgroundColor: colors.line,
    overflow: 'hidden',
    marginBottom: 16,
  },
  fill: { height: '100%', backgroundColor: colors.primary, borderRadius: 6 },
}));
