import notifee, {
  AndroidImportance,
  AuthorizationStatus,
  RepeatFrequency,
  TriggerType,
} from '@notifee/react-native';
import { getLocale, type Language, t } from '@/i18n';

/** Mã kênh thông báo nhắc học. Đổi mã này thì Android coi là một kênh mới. */
export const DAILY_REMINDER_CHANNEL_ID = 'lenvocab_daily_reminder';
/** Id cố định của thông báo nhắc học, để đặt lại hoặc hủy đúng lịch đó. */
const DAILY_REMINDER_ID = 'daily_study_reminder';

/** Xin quyền gửi thông báo, trả true nếu được phép. Có thể hiện hộp thoại của hệ thống. */
export async function requestNotificationPermission() {
  const settings = await notifee.requestPermission();
  return settings.authorizationStatus >= AuthorizationStatus.AUTHORIZED;
}

/** Tạo kênh thông báo mà Android bắt buộc phải có. Gọi lại nhiều lần cũng không tạo trùng. */
export function setupNotificationChannel(locale: Language = getLocale()) {
  return notifee.createChannel({
    id: DAILY_REMINDER_CHANNEL_ID,
    name: t('notifications.channelName', undefined, locale),
    importance: AndroidImportance.HIGH,
    sound: 'default',
  });
}

/**
 * Đặt lịch nhắc học mỗi ngày, mặc định 20:00 giờ trên máy. Trả false nếu không có quyền.
 * Id thông báo cố định nên gọi lại sẽ thay lịch cũ.
 */
export async function scheduleDailyStudyReminder(
  hour = 20,
  minute = 0,
  locale: Language = getLocale(),
) {
  if (!(await requestNotificationPermission())) {
    return false;
  }

  await setupNotificationChannel(locale);

  const scheduledTime = new Date();
  scheduledTime.setHours(hour, minute, 0, 0);
  // Giờ hôm nay đã qua thì bắt đầu từ ngày mai.
  if (scheduledTime.getTime() <= Date.now()) {
    scheduledTime.setDate(scheduledTime.getDate() + 1);
  }

  await notifee.createTriggerNotification(
    {
      id: DAILY_REMINDER_ID,
      title: t('notifications.reminderTitle', undefined, locale),
      body: t('notifications.reminderBody', undefined, locale),
      android: {
        channelId: DAILY_REMINDER_CHANNEL_ID,
        pressAction: { id: 'default' },
      },
    },
    {
      type: TriggerType.TIMESTAMP,
      timestamp: scheduledTime.getTime(),
      repeatFrequency: RepeatFrequency.DAILY,
    },
  );

  return true;
}

/** Hủy lịch nhắc học và gỡ thông báo nhắc học đang hiện, dùng khi đăng xuất. */
export const cancelDailyStudyReminder = () => notifee.cancelNotification(DAILY_REMINDER_ID);
