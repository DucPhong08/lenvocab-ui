import { useEffect, useRef, useState } from 'react';
import { Linking, Switch, Text, View } from 'react-native';
import { ChoiceChip } from '@/components/Chrome';
import { useI18n } from '@/i18n';
import {
  applyStudyReminder,
  loadStudyReminder,
  REMINDER_HOURS,
  type StudyReminder,
} from '@/services/notifications';
import { showAlert } from '@/utils/appAlert';
import { errorMessage } from '@/utils/common';
import { useStyles } from '../styles/styles';

/** Bật tắt và chọn giờ nhắc học mỗi ngày. Lưu trên máy nên không cần mạng. */
export function StudyReminderSetting() {
  const { styles, colors } = useStyles();
  const { notifications, common } = useI18n().strings;
  const [reminder, setReminder] = useState<StudyReminder>(); // undefined là đang đọc
  const latest = useRef(0); // lần đổi mới nhất, để lỗi của lần cũ không ghi đè

  useEffect(() => {
    let active = true;
    loadStudyReminder().then(val => active && setReminder(val));
    return () => {
      active = false;
    };
  }, []);

  /** Đổi giao diện ngay, không đặt được lịch thì trả về như cũ và báo lý do. */
  const change = async (next: StudyReminder) => {
    const version = ++latest.current;
    const prev = reminder;
    setReminder(next);
    try {
      if (await applyStudyReminder(next)) return;
      showAlert(notifications.blockedTitle, notifications.blockedMessage, [
        { text: common.cancel, style: 'cancel' },
        {
          text: notifications.openSettings,
          isPreferred: true,
          onPress: () => Linking.openSettings().catch(() => {}),
        },
      ]);
    } catch (err) {
      showAlert(notifications.errorTitle, errorMessage(err));
    }
    if (version === latest.current) setReminder(prev);
  };

  return (
    <View style={styles.menuItem}>
      <View style={styles.fill}>
        <View style={styles.reminderRow}>
          <Text style={[styles.menuText, styles.fill]}>{notifications.settingLabel}</Text>
          <Switch
            accessibilityLabel={notifications.settingLabel}
            value={reminder?.enabled ?? false}
            disabled={!reminder}
            trackColor={{ false: colors.line, true: colors.primary }}
            thumbColor={colors.onPrimary}
            onValueChange={enabled => reminder && change({ ...reminder, enabled })}
          />
        </View>
        <Text style={styles.menuHint}>{notifications.settingHint}</Text>
        {reminder?.enabled && (
          <View style={styles.speedOptions}>
            {REMINDER_HOURS.map(hour => (
              <ChoiceChip
                key={hour}
                label={`${hour}:00`}
                description={`${notifications.settingLabel}: ${hour}:00`}
                selected={reminder.hour === hour}
                onPress={() => reminder.hour !== hour && change({ ...reminder, hour })}
              />
            ))}
          </View>
        )}
      </View>
    </View>
  );
}
