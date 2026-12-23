import RNFS from 'react-native-fs';
import notifee, {
  AlarmType,
  AndroidImportance,
  AuthorizationStatus,
  EventType,
  RepeatFrequency,
  TriggerType,
  type Event,
} from '@notifee/react-native';
import { getLocale, type Language, t } from '@/i18n';

/** Mã kênh thông báo nhắc học. Đổi mã này thì Android coi là một kênh mới. */
const DAILY_REMINDER_CHANNEL_ID = 'lenvocab_daily_reminder';
/** Id cố định của thông báo nhắc học, để đặt lại hoặc hủy đúng lịch đó. */
const DAILY_REMINDER_ID = 'daily_study_reminder';

/** Cài đặt nhắc học, lưu trên máy nên đổi được cả khi mất mạng. */
export type StudyReminder = { enabled: boolean; hour: number };
/** Các giờ nhắc để người dùng chọn, tính theo giờ trên máy. */
export const REMINDER_HOURS = [7, 12, 18, 20, 21];
const DEFAULT_REMINDER: StudyReminder = { enabled: true, hour: 20 };
const reminderPath = `${RNFS.DocumentDirectoryPath}/lenvocab-reminder.json`;

/** Đọc cài đặt nhắc học. Chưa có hoặc file hỏng thì nhắc lúc 20:00. */
export async function loadStudyReminder(): Promise<StudyReminder> {
  try {
    const val = JSON.parse(await RNFS.readFile(reminderPath, 'utf8'));
    if (typeof val.enabled === 'boolean' && REMINDER_HOURS.includes(val.hour)) {
      return { enabled: val.enabled, hour: val.hour };
    }
  } catch {}
  return DEFAULT_REMINDER;
}

/** Đặt lịch nhắc mỗi ngày. Id cố định nên gọi lại sẽ thay lịch cũ. Trả false nếu không có quyền. */
async function schedule(hour: number, locale: Language) {
  // Có thể hiện hộp thoại xin quyền của hệ thống.
  const { authorizationStatus } = await notifee.requestPermission();
  if (authorizationStatus < AuthorizationStatus.AUTHORIZED) return false;

  // Android bắt buộc có kênh. Gọi lại nhiều lần cũng không tạo trùng.
  await notifee.createChannel({
    id: DAILY_REMINDER_CHANNEL_ID,
    name: t('notifications.channelName', undefined, locale),
    importance: AndroidImportance.HIGH,
    sound: 'default',
  });

  const time = new Date();
  time.setHours(hour, 0, 0, 0);
  // Giờ hôm nay đã qua thì bắt đầu từ ngày mai.
  if (time.getTime() <= Date.now()) time.setDate(time.getDate() + 1);

  await notifee.createTriggerNotification(
    {
      id: DAILY_REMINDER_ID,
      title: t('notifications.reminderTitle', undefined, locale),
      body: t('notifications.reminderBody', undefined, locale),
      android: {
        channelId: DAILY_REMINDER_CHANNEL_ID,
        smallIcon: 'ic_notification',
        color: '#136B69',
        pressAction: { id: 'default' },
      },
    },
    {
      type: TriggerType.TIMESTAMP,
      timestamp: time.getTime(),
      repeatFrequency: RepeatFrequency.DAILY,
      // Hẹn giờ qua hệ thống để app đã tắt vẫn nhắc. Loại này không cần quyền báo thức chính xác.
      alarmManager: { type: AlarmType.SET_AND_ALLOW_WHILE_IDLE },
    },
  );
  return true;
}

// Các lần đặt lịch chạy nối tiếp nhau để lựa chọn cuối cùng luôn có hiệu lực.
let jobs: Promise<unknown> = Promise.resolve();
const enqueue = <T,>(work: () => Promise<T>) => {
  const job = jobs.then(work);
  jobs = job.catch(() => {});
  return job;
};

/** Hủy lịch nhắc học và gỡ thông báo nhắc học đang hiện, dùng khi đăng xuất. */
export const cancelDailyStudyReminder = () =>
  enqueue(() => notifee.cancelNotification(DAILY_REMINDER_ID));

/**
 * Đặt hoặc hủy lịch theo cài đặt. Có `next` thì lưu làm cài đặt mới, không thì dùng cài đặt đã lưu.
 * Trả false nếu muốn bật mà điện thoại không cho gửi thông báo, khi đó không lưu.
 */
export function applyStudyReminder(next?: StudyReminder, locale: Language = getLocale()) {
  return enqueue(async () => {
    const reminder = next ?? (await loadStudyReminder());
    if (reminder.enabled) {
      if (!(await schedule(reminder.hour, locale))) return false;
    } else {
      await notifee.cancelNotification(DAILY_REMINDER_ID);
    }
    if (next) await RNFS.writeFile(reminderPath, JSON.stringify(next), 'utf8');
    return true;
  });
}

let onReminderPress: (() => void) | undefined;
let initialChecked = false; // chỉ xét thông báo mở app một lần, để đăng nhập lại không bị chuyển màn
/** Người dùng chạm vào thông báo nhắc học thì mở màn Ôn tập. */
const handleEvent = async ({ type, detail }: Event) => {
  if (type === EventType.PRESS && detail.notification?.id === DAILY_REMINDER_ID) {
    onReminderPress?.();
  }
};
// Thư viện yêu cầu đăng ký ngay khi nạp file, dùng khi app đang chạy nền.
notifee.onBackgroundEvent(handleEvent);

/** Gọi `open` khi chạm vào thông báo nhắc học, kể cả khi app được mở lên từ thông báo. */
export function watchReminderPress(open: () => void) {
  onReminderPress = open;
  const unsubscribe = notifee.onForegroundEvent(handleEvent);
  if (!initialChecked) {
    initialChecked = true;
    notifee
      .getInitialNotification()
      .then(initial => {
        if (initial?.notification.id === DAILY_REMINDER_ID) onReminderPress?.();
      })
      .catch(() => {});
  }
  return () => {
    onReminderPress = undefined;
    unsubscribe();
  };
}
