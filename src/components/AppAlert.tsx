import { useRef, useSyncExternalStore } from 'react';
import { Modal, Pressable, ScrollView, Text, View } from 'react-native';
import { BookOpen, Camera, CircleAlert, CircleCheck, Trash2, type LucideIcon } from 'lucide-react-native';
import { PrimaryButton } from '@/components/PrimaryButton';
import { useI18n } from '@/i18n';
import { createStyles } from '@/theme';
import {
  closeAlert,
  currentAlert,
  subscribe,
  type AlertButton,
  type AlertTone,
} from '@/utils/appAlert';

/** Thứ tự nút từ trên xuống: nút nên chọn, nút thường, nút hủy. */
const rank = (b: AlertButton) => (b.isPreferred ? 0 : b.style === 'cancel' ? 2 : 1);

const ICONS: Record<AlertTone, LucideIcon> = {
  warning: CircleAlert,
  success: CircleCheck,
  danger: Trash2,
  study: BookOpen,
  photo: Camera,
};

/** Nơi vẽ bảng thông báo, chỉ đặt một lần trong AppContent. `animate` là false thì hiện ngay. */
export function AppAlertHost({ animate = true }: { animate?: boolean }) {
  const { styles, colors } = useStyles();
  const { common } = useI18n().strings;
  const current = useSyncExternalStore(subscribe, currentAlert);
  // Giữ nội dung vừa đóng để bảng không bị trống trong lúc mờ dần.
  const last = useRef(current);
  if (current) last.current = current;
  const item = last.current;
  if (!item) return null;

  const { id, title, message, tone } = item;
  const buttons: AlertButton[] = item.buttons.length
    ? [...item.buttons].sort((a, b) => rank(a) - rank(b))
    : [{ text: common.close, isPreferred: true }];
  const [tint, color] = {
    warning: [colors.accentTint, colors.accentText],
    success: [colors.successTint, colors.success],
    danger: [colors.errorTint, colors.error],
    study: [colors.primaryTint, colors.primaryText],
    photo: [colors.primaryTint, colors.primaryText],
  }[tone];
  const Icon = ICONS[tone];
  /** Nút Back hoặc bấm ra ngoài: coi như chọn nút hủy. Không có nút hủy thì chỉ đóng bảng một nút. */
  const dismiss = () => {
    const cancel = buttons.find(b => b.style === 'cancel');
    if (cancel || buttons.length === 1) closeAlert(id, cancel ?? buttons[0]);
  };

  return (
    <Modal
      visible={!!current}
      transparent
      statusBarTranslucent
      navigationBarTranslucent
      animationType={animate ? 'fade' : 'none'}
      onRequestClose={dismiss}
    >
      <View style={styles.backdrop}>
        {/* Vùng nền nằm dưới bảng, trình đọc màn hình bỏ qua vì đã có nút. */}
        <Pressable style={styles.outside} onPress={dismiss} accessible={false} />
        <View style={styles.card} accessibilityViewIsModal accessibilityRole="alert">
          <View style={[styles.icon, { backgroundColor: tint }]}>
            <Icon size={28} color={color} />
          </View>
          {/* Chữ dài hoặc cỡ chữ lớn thì cuộn, các nút luôn nhìn thấy. */}
          <ScrollView style={styles.body} contentContainerStyle={styles.bodyContent}>
            <Text style={styles.title}>{title}</Text>
            {!!message && <Text style={styles.message}>{message}</Text>}
          </ScrollView>
          <View style={styles.actions}>
            {buttons.map(button => (
              <PrimaryButton
                key={button.text}
                label={button.text}
                icon={null}
                variant={button.isPreferred ? 'primary' : 'secondary'}
                style={button.style === 'destructive' && styles.destructive}
                textStyle={button.style === 'destructive' && styles.destructiveText}
                onPress={() => closeAlert(id, button)}
              />
            ))}
          </View>
        </View>
      </View>
    </Modal>
  );
}

const useStyles = createStyles(({ colors, font, radius, space }) => ({
  backdrop: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: space.xl,
    backgroundColor: '#26201A80',
  },
  outside: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0 },
  card: {
    width: '100%',
    maxWidth: 360,
    maxHeight: '85%',
    alignItems: 'center',
    padding: space.xl,
    borderRadius: radius.lg,
    backgroundColor: colors.surface,
  },
  icon: {
    width: 60,
    height: 60,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: space.lg,
  },
  body: { alignSelf: 'stretch', flexGrow: 0, flexShrink: 1 },
  bodyContent: { gap: space.sm },
  title: { ...font.sectionTitle, color: colors.text, textAlign: 'center' },
  message: { ...font.body, color: colors.muted, textAlign: 'center' },
  actions: { alignSelf: 'stretch', gap: space.sm, marginTop: space.xl },
  destructive: { backgroundColor: colors.errorTint, borderColor: colors.errorTint },
  destructiveText: { color: colors.error },
}));
