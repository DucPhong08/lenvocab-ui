import { ThemeProvider } from '@/theme';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { AppContent } from '@/app/AppContent';
import { I18nProvider } from '@/i18n';

/** Gốc của app: bọc các provider ngôn ngữ, theme và vùng an toàn quanh AppContent. */
export default function App() {
  return (
    // Provider không vẽ gì, chỉ chia sẻ dữ liệu cho mọi component bên trong.
    // I18nProvider: chuỗi giao diện và ngôn ngữ, lấy bằng useI18n().
    <I18nProvider>
      {/* Màu, cỡ chữ và khoảng cách, lấy bằng useTheme() hoặc hook từ createStyles. */}
      <ThemeProvider>
        {/* Đo phần tai thỏ và thanh điều hướng, để SafeAreaView biết cần chừa bao nhiêu. */}
        <SafeAreaProvider>
          {/* Toàn bộ màn hình của app. */}
          <AppContent />
        </SafeAreaProvider>
      </ThemeProvider>
    </I18nProvider>
  );
}
