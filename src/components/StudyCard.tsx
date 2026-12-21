import { createStyles } from '@/theme/styles';
import type { ReactNode } from 'react';
import { Text, View } from 'react-native';

export function StudyCard({
  title,
  description,
  label,
  illustration,
  children,
}: {
  title: string;
  description?: string;
  label?: string;
  illustration?: ReactNode;
  children: ReactNode;
}) {
  const { styles } = useStyles();
  return (
    <View style={styles.card}>
      <View style={styles.row}>
        <View style={styles.copy}>
          {label && <Text style={styles.label}>{label}</Text>}
          <Text style={styles.title}>{title}</Text>
          {description && <Text style={styles.description}>{description}</Text>}
        </View>
        {illustration}
      </View>
      {children}
    </View>
  );
}
const useStyles = createStyles(({ colors, font, space, radius }) => ({
  card: {
    backgroundColor: colors.primaryTint,
    borderRadius: radius.card,
    padding: space.lg,
    gap: space.md,
  },
  label: { ...font.captionStrong, color: colors.primaryText },
  row: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  copy: { flex: 1, gap: space.xs },
  title: { ...font.sectionTitle, color: colors.text },
  description: { ...font.description, color: colors.muted },
}));
