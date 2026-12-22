// Keychain giả: mỗi `service` giữ một cặp username và password.
const store = new Map();

module.exports = {
  store,
  getGenericPassword: async ({ service }) => store.get(service) ?? false,
  setGenericPassword: async (username, password, { service }) => {
    store.set(service, { username, password });
  },
  resetGenericPassword: async ({ service }) => store.delete(service),
};
