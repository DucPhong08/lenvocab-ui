// Thư viện thông báo giả, chỉ ghi lại lịch nào đang được đặt.
const scheduled = new Set();

module.exports = {
  __esModule: true,
  scheduled,
  default: {
    requestPermission: async () => ({ authorizationStatus: 1 }),
    createChannel: async () => 'channel',
    createTriggerNotification: async ({ id }, trigger) => {
      scheduled.add(id);
      scheduled.lastTrigger = trigger;
    },
    cancelNotification: async id => {
      scheduled.delete(id);
    },
    onForegroundEvent: () => () => {},
    onBackgroundEvent: () => {},
    getInitialNotification: async () => null,
  },
  AlarmType: { SET_AND_ALLOW_WHILE_IDLE: 1 },
  AndroidImportance: { HIGH: 4 },
  AuthorizationStatus: { AUTHORIZED: 1 },
  EventType: { PRESS: 1 },
  RepeatFrequency: { DAILY: 1 },
  TriggerType: { TIMESTAMP: 0 },
};
