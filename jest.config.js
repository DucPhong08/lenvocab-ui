// Kiểm thử tự động. Chạy: npm test
module.exports = {
  preset: '@react-native/jest-preset',
  testMatch: ['**/__tests__/**/*.test.{ts,tsx}'],
  // Jest không đọc được bản .mjs của thư viện biểu tượng, nên dùng bản .js có sẵn.
  moduleNameMapper: {
    '^lucide-react-native$':
      '<rootDir>/node_modules/lucide-react-native/dist/cjs/lucide-react-native.js',
  },
  // Mỗi bài bắt đầu với các hàm giả còn nguyên, không dính kết quả của bài trước.
  clearMocks: true,
};
