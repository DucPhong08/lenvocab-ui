import { act, create } from 'react-test-renderer';
import { Modal } from 'react-native';
import { AppAlertHost } from '@/components/AppAlert';
import { applyStudyReminder, cancelDailyStudyReminder, loadStudyReminder } from '@/services/notifications';
import { showAlert } from '@/utils/appAlert';

jest.mock('react-native-sound', () => ({ __esModule: true, default: class {} }));
const { scheduled } = require('@notifee/react-native');

test('bảng thông báo hiện lần lượt, chạy đúng nút và không chạy hai lần', async () => {
  const onDelete = jest.fn();
  let view!: ReturnType<typeof create>;
  await act(async () => {
    view = create(<AppAlertHost />);
  });
  const text = () => JSON.stringify(view.toJSON());
  const press = (label: string) =>
    view.root.findAll(n => n.props.accessibilityLabel === label && !!n.props.onPress)[0].props;

  await act(async () => {
    showAlert('Xóa từ này?', 'Không lấy lại được.', [
      { text: 'Hủy', style: 'cancel' },
      { text: 'Xóa', style: 'destructive', onPress: onDelete },
    ]);
    showAlert('Bảng thứ hai');
  });
  expect(text()).toContain('Xóa từ này?');
  expect(text()).not.toContain('Bảng thứ hai');

  // Nút Back của Android coi như Hủy, sau đó bảng đang chờ mới hiện.
  await act(async () => view.root.findByType(Modal).props.onRequestClose());
  expect(onDelete).not.toHaveBeenCalled();
  expect(text()).toContain('Bảng thứ hai');
  await act(async () => press('Đóng').onPress());
  expect(view.root.findByType(Modal).props.visible).toBe(false);

  await act(async () => showAlert('Xóa?', '', [{ text: 'Xóa', onPress: onDelete }]));
  const button = press('Xóa');
  await act(async () => {
    button.onPress();
    button.onPress();
  });
  expect(onDelete).toHaveBeenCalledTimes(1);
  act(() => view.unmount());
});

test('nhắc học: mặc định 20 giờ, đổi giờ, tắt và nhớ lựa chọn', async () => {
  expect(await loadStudyReminder()).toEqual({ enabled: true, hour: 20 });
  // Đổi liên tiếp thì lựa chọn cuối cùng có hiệu lực.
  await Promise.all([
    applyStudyReminder({ enabled: false, hour: 20 }),
    applyStudyReminder({ enabled: true, hour: 7 }),
  ]);
  expect(await loadStudyReminder()).toEqual({ enabled: true, hour: 7 });
  expect(scheduled.size).toBe(1);
  expect(new Date(scheduled.lastTrigger.timestamp).getHours()).toBe(7);
  expect(scheduled.lastTrigger.timestamp).toBeGreaterThan(Date.now());

  // Đăng xuất ngay khi đang đặt lịch thì không còn lịch nào sót lại.
  await Promise.all([applyStudyReminder(), cancelDailyStudyReminder()]);
  expect(scheduled.size).toBe(0);

  await applyStudyReminder({ enabled: false, hour: 7 });
  expect(scheduled.size).toBe(0);
  // Mở lại app khi đã tắt thì không tự đặt lịch lại.
  await applyStudyReminder();
  expect(scheduled.size).toBe(0);
});
