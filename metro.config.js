const { getDefaultConfig, mergeConfig } = require('@react-native/metro-config');

/**
 * Metro configuration
 * https://reactnative.dev/docs/metro
 *
 * @type {import('@react-native/metro-config').MetroConfig}
 */
// Metro là công cụ gom toàn bộ code JavaScript và ảnh thành một gói cho app.
// Để trống nghĩa là dùng cấu hình mặc định của React Native.
const config = {};

module.exports = mergeConfig(getDefaultConfig(__dirname), config);
