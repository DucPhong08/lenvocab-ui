// Thư viện thông báo giả, chỉ ghi lại lịch nào đang được đặt.
const scheduled = new Set();

module.exports = {
  __esModule: true,
  scheduled,
  default: {
    requestPermission: async () => ({ authorizationStatus: 1 }),
    createChannel: async () => 'channel',
    createTriggerNotification: async ({ id }) => {
      scheduled.add(id);
    },
    cancelNotification: async id => {
      scheduled.delete(id);
    },
  },
  AndroidImportance: { HIGH: 4 },
  AuthorizationStatus: { AUTHORIZED: 1 },
  RepeatFrequency: { DAILY: 1 },
  TriggerType: { TIMESTAMP: 0 },
};
