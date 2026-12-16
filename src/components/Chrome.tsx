import { Children, Fragment, type ReactNode } from 'react';
import {
  ActivityIndicator,
  Pressable,
  Text,
  View,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import Svg, { Circle, Ellipse, Path, Rect } from 'react-native-svg';
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Camera,
  ChevronRight,
  CloudDownload,
  Volume2,
} from 'lucide-react-native';
import { useI18n } from '@/i18n';
import { createStyles, useTheme } from '@/theme';
import { PrimaryButton } from './PrimaryButton';

export function Brand() {
  const { styles, colors } = useChromeStyles();
  return (
    <View style={styles.brand}>
      <View style={styles.brandMark}>
        <Camera size={20} color={colors.primaryText} strokeWidth={2.5} />
      </View>
      <Text style={styles.brandText}>
        lenvocab<Text style={{ color: colors.primaryText }}>.</Text>
      </Text>
    </View>
  );
}

export function Eyebrow({ children, light = false }: { children: ReactNode; light?: boolean }) {
  const { styles, colors } = useChromeStyles();
  return (
    <Text style={[styles.eyebrow, light && { color: colors.onOverlay }]}>{children}</Text>
  );
}

export function ScreenTitle({
  kicker,
  title,
  subtitle,
}: {
  kicker?: string;
  title: string;
  subtitle?: string;
}) {
  const { styles } = useChromeStyles();
  return (
    <View style={styles.titleBlock}>
      {kicker && <Eyebrow>{kicker}</Eyebrow>}
      <Text accessibilityRole="header" style={styles.screenTitle}>
        {title}
      </Text>
      {subtitle && <Text style={styles.subtitle}>{subtitle}</Text>}
    </View>
  );
}

export function SectionHeader({
  kicker,
  title,
  action,
  onAction,
}: {
  kicker?: string;
  title: string;
  action?: string;
  onAction?: () => void;
}) {
  const { styles, colors } = useChromeStyles();
  return (
    <View style={styles.sectionHeader}>
      <View style={styles.sectionFill}>
        {kicker && <Eyebrow>{kicker}</Eyebrow>}
        <Text style={styles.sectionTitle}>{title}</Text>
      </View>
      {action && onAction && (
        <Pressable
          accessibilityRole="button"
          onPress={onAction}
          style={({ pressed }) => [styles.sectionAction, pressed && styles.pressed]}
        >
          <Text style={styles.sectionActionText}>{action}</Text>
          <ArrowRight size={15} color={colors.primaryText} />
        </Pressable>
      )}
    </View>
  );
}

// Một khối viền chung, các hàng ngăn bằng đường kẻ mảnh thay vì mỗi hàng một thẻ riêng.
export function List({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  const { styles } = useChromeStyles();
  return (
    <View style={[styles.list, style]}>
      {Children.toArray(children).map((child, idx) => (
        <Fragment key={idx}>
          {idx > 0 && <View style={styles.listDivider} />}
          {child}
        </Fragment>
      ))}
    </View>
  );
}

export function IconButton({
  label,
  onPress,
  icon,
}: {
  label: string;
  onPress: () => void;
  icon: ReactNode;
}) {
  const { styles } = useChromeStyles();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      style={({ pressed }) => [styles.iconButton, pressed && styles.pressed]}
    >
      {icon}
    </Pressable>
  );
}

export function TopBar({
  title,
  onBack,
  action,
}: {
  title: string;
  onBack: () => void;
  action?: ReactNode;
}) {
  const { styles, colors } = useChromeStyles();
  const { strings } = useI18n();
  return (
    <View style={styles.topBar}>
      <IconButton
        label={strings.common.back}
        onPress={onBack}
        icon={<ArrowLeft size={21} color={colors.text} />}
      />
      <Text style={styles.topBarTitle}>{title}</Text>
      <View style={styles.topBarEnd}>{action}</View>
    </View>
  );
}

export function EmptyState({
  title,
  description,
  onPress,
  action,
  loading = false,
}: {
  title: string;
  description: string;
  onPress?: () => void;
  action?: string;
  loading?: boolean;
}) {
  const { styles, colors } = useChromeStyles();
  return (
    <View accessibilityState={{ busy: loading }} style={styles.empty}>
      <View style={styles.emptyIcon}>
        {loading ? (
          <ActivityIndicator color={colors.primaryText} />
        ) : (
          <BookOpen size={28} color={colors.primaryText} />
        )}
      </View>
      <Text style={styles.emptyTitle}>{title}</Text>
      <Text style={styles.emptyDescription}>{description}</Text>
      {action && onPress && (
        <PrimaryButton
          label={action}
          onPress={onPress}
          variant="secondary"
          style={styles.emptyAction}
        />
      )}
    </View>
  );
}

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
  const { styles } = useChromeStyles();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={description}
      accessibilityState={{ selected, disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.chip,
        selected && styles.chipSelected,
        (pressed || disabled) && styles.dimmed,
      ]}
    >
      <Text style={[styles.chipLabel, selected && styles.chipSelectedLabel]}>{label}</Text>
    </Pressable>
  );
}

export function AudioButton({
  label,
  onPress,
  playing = false,
  disabled = false,
}: {
  label: string;
  onPress: () => void;
  playing?: boolean;
  disabled?: boolean;
}) {
  const { styles, colors } = useChromeStyles();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ busy: playing, disabled }}
      disabled={disabled}
      onPress={event => {
        event.stopPropagation?.();
        onPress();
      }}
      style={({ pressed }) => [
        styles.audioBtn,
        (pressed || playing || disabled) && styles.dimmed,
      ]}
    >
      <Volume2 size={20} color={colors.primaryText} />
    </Pressable>
  );
}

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
  const { styles } = useChromeStyles();
  return (
    <View style={styles.studyCard}>
      <View style={styles.studyRow}>
        <View style={styles.studyCopy}>
          {label && <Text style={styles.studyLabel}>{label}</Text>}
          <Text style={styles.studyCardTitle}>{title}</Text>
          {description && <Text style={styles.studyDesc}>{description}</Text>}
        </View>
        {illustration}
      </View>
      {children}
    </View>
  );
}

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
  const { styles } = useChromeStyles();
  const { study } = useI18n().strings;
  return (
    <>
      <TopBar
        title={title}
        onBack={onBack}
        action={<Text style={styles.progressCounter}>{current}/{total}</Text>}
      />
      <View
        accessibilityRole="progressbar"
        accessibilityLabel={study.progress}
        accessibilityValue={{ min: 0, max: total, now: current }}
        style={styles.progressTrack}
      >
        <View
          style={[styles.progressFill, { width: `${total ? (current / total) * 100 : 0}%` }]}
        />
      </View>
    </>
  );
}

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
  const { styles, colors } = useChromeStyles();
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
    <View style={styles.syncWrap}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${label}. ${offline.viewSync}`}
        onPress={onPress}
        style={({ pressed }) => [styles.syncNotice, pressed && styles.pressed]}
      >
        <CloudDownload size={18} color={colors.primaryText} />
        <Text accessibilityLiveRegion="polite" style={styles.syncText}>
          {label}
        </Text>
        <ChevronRight size={16} color={colors.primaryText} />
      </Pressable>
    </View>
  );
}

export function LenCamera({ size = 116 }: { size?: number }) {
  const { colors } = useTheme();
  return (
    <Svg width={size} height={size} viewBox="0 0 180 170" accessible={false}>
      <Path
        d="M40 122l-8 21m97-21l13 19"
        stroke={colors.primaryEdge}
        strokeWidth={10}
        strokeLinecap="round"
      />
      <Path
        d="M21 80L7 70m142 2l21-12"
        stroke={colors.primary}
        strokeWidth={11}
        strokeLinecap="round"
      />
      <Rect x={58} y={13} width={47} height={24} rx={9} fill={colors.primary} />
      <Rect x={32} y={28} width={116} height={102} rx={29} fill={colors.accent} />
      <Rect x={27} y={24} width={116} height={99} rx={27} fill={colors.highlight} />
      <Rect x={111} y={38} width={18} height={9} rx={4.5} fill={colors.surface} />
      <Circle cx={78} cy={77} r={34} fill={colors.surface} />
      <Circle cx={78} cy={77} r={27} fill={colors.primary} />
      <Ellipse cx={68} cy={74} rx={3.5} ry={5} fill={colors.onPrimary} />
      <Ellipse cx={88} cy={74} rx={3.5} ry={5} fill={colors.onPrimary} />
      <Path
        d="M69 86q9 10 18 0"
        stroke={colors.onPrimary}
        strokeWidth={4}
        fill="none"
        strokeLinecap="round"
      />
    </Svg>
  );
}

export const useChromeStyles = createStyles(({ colors, font, radius, space, surfaceCard }) => ({
  brand: { flexDirection: 'row', alignItems: 'center', gap: 9 },
  brandMark: {
    width: 34,
    height: 34,
    borderRadius: radius.sm,
    backgroundColor: colors.primaryTint,
    borderWidth: 1,
    borderColor: colors.highlight,
    transform: [{ rotate: '-7deg' }],
    alignItems: 'center',
    justifyContent: 'center',
  },
  brandText: { fontSize: font.size.brand, ...font.display, color: colors.primaryText, letterSpacing: -1 },
  eyebrow: {
    fontSize: font.size.caption,
    fontWeight: font.weight.heavy,
    letterSpacing: 0.3,
    color: colors.muted,
    lineHeight: font.line.caption,
  },
  primaryButton: {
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
  secondaryButton: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.line,
  },
  primaryButtonText: { flexShrink: 1, textAlign: 'center', ...font.label, color: colors.onPrimary },
  secondaryButtonText: { color: colors.primaryText },
  disabled: { opacity: 0.45 },
  pressed: { opacity: 0.78 },
  dimmed: { opacity: 0.65 },
  iconButton: {
    width: 44,
    height: 44,
    borderRadius: radius.control,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.line,
    justifyContent: 'center',
    alignItems: 'center',
  },
  fill: { flex: 1 },
  sectionFill: { flexGrow: 1, flexBasis: 140 },
  titleBlock: { gap: space.sm, marginBottom: 22 },
  screenTitle: {
    fontSize: font.size.screen,
    lineHeight: font.line.screen,
    ...font.display,
    letterSpacing: -1.2,
    color: colors.text,
  },
  subtitle: { fontSize: font.size.label, lineHeight: font.line.subtitle, color: colors.muted },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: space.sm,
    marginBottom: space.xl,
  },
  topBarTitle: { flex: 1, ...font.title, color: colors.text },
  topBarEnd: { minWidth: 44, alignItems: 'flex-end' },
  sectionHeader: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    gap: 10,
    marginBottom: 14,
  },
  sectionTitle: { ...font.sectionTitle, color: colors.text, letterSpacing: -0.6, marginTop: 5 },
  sectionAction: { minHeight: 44, flexDirection: 'row', gap: 5, alignItems: 'center' },
  sectionActionText: { flexShrink: 1, ...font.action, color: colors.primaryText },
  list: { ...surfaceCard, overflow: 'hidden' },
  listDivider: { height: 1, backgroundColor: colors.line, marginLeft: space.lg },
  wordRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingRight: space.sm,
    backgroundColor: colors.surface,
  },
  wordMain: {
    flex: 1,
    minHeight: 64,
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    paddingVertical: space.md,
    paddingLeft: space.lg,
  },
  wordTitleRow: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  wordTerm: { ...font.title, color: colors.text, flexShrink: 1 },
  wordTag: {
    ...font.badge,
    color: colors.primaryText,
    backgroundColor: colors.primaryTint,
    borderRadius: radius.sm,
    paddingHorizontal: 6,
    paddingVertical: 1,
    overflow: 'hidden',
  },
  wordTagDue: { color: colors.warning, backgroundColor: colors.warningTint },
  wordMeaning: { ...font.description, color: colors.muted, marginTop: 2 },
  bookmark: { width: 44, height: 48, alignItems: 'center', justifyContent: 'center' },
  empty: {
    ...surfaceCard,
    borderRadius: radius.lg,
    padding: 26,
    alignItems: 'center',
    gap: 10,
  },
  emptyIcon: {
    width: 60,
    height: 60,
    borderRadius: radius.card,
    backgroundColor: colors.surfaceMuted,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 6,
  },
  emptyTitle: {
    color: colors.text,
    fontSize: font.size.emptyTitle,
    fontWeight: font.weight.heavy,
    textAlign: 'center',
  },
  emptyDescription: { ...font.body, textAlign: 'center', color: colors.muted },
  emptyAction: { alignSelf: 'stretch', marginTop: space.sm },
  chip: {
    flexGrow: 1,
    minWidth: 48,
    minHeight: 48,
    paddingHorizontal: space.md,
    paddingVertical: space.sm,
    borderRadius: radius.control,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.line,
    alignItems: 'center',
    justifyContent: 'center',
  },
  chipSelected: { backgroundColor: colors.primary, borderColor: colors.primary },
  chipLabel: { ...font.action, color: colors.text, textAlign: 'center' },
  chipSelectedLabel: { color: colors.onPrimary },
  audioBtn: {
    width: 44,
    height: 44,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.primaryTint,
  },
  studyCard: {
    backgroundColor: colors.primaryTint,
    borderWidth: 1,
    borderColor: colors.highlight,
    borderRadius: radius.card,
    padding: space.lg,
    gap: space.md,
  },
  studyLabel: { ...font.captionStrong, color: colors.primaryText },
  studyRow: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  studyCopy: { flex: 1, gap: space.xs },
  studyCardTitle: { ...font.sectionTitle, color: colors.text },
  studyDesc: { ...font.description, color: colors.muted },
  progressCounter: { ...font.captionHeavy, color: colors.primaryText },
  progressTrack: {
    height: 6,
    borderRadius: radius.pill,
    backgroundColor: colors.line,
    overflow: 'hidden',
    marginBottom: space.lg,
  },
  progressFill: { height: '100%', backgroundColor: colors.primary, borderRadius: radius.pill },
  syncWrap: { alignSelf: 'center', width: '100%', maxWidth: 600, marginTop: space.sm },
  syncNotice: {
    marginHorizontal: space.xl,
    flexDirection: 'row',
    gap: 10,
    alignItems: 'center',
    paddingHorizontal: space.md,
    paddingVertical: space.md,
    minHeight: 48,
    borderRadius: radius.card,
    borderWidth: 1,
    borderColor: colors.highlight,
    backgroundColor: colors.primaryTint,
  },
  syncText: { ...font.note, color: colors.primaryText, flex: 1 },
}));
