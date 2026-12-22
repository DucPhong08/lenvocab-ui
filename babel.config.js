// Babel chuyển TypeScript và JSX thành JavaScript mà app chạy được.
module.exports = {
  presets: ['module:@react-native/babel-preset'],
  plugins: [
    [
      'module-resolver',
      {
        // Cho phép viết '@/theme' thay vì '../../src/theme'.
        // Đổi ở đây thì phải đổi cả "paths" trong tsconfig.json.
        alias: {
          '@': './src',
        },
        extensions: ['.js', '.jsx', '.ts', '.tsx', '.json'],
      },
    ],
  ],
};
