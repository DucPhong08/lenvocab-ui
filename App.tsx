import { ThemeProvider } from '@/theme';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { AppContent } from '@/app/AppContent';
import { I18nProvider } from '@/i18n';

/** Gốc của app: bọc các provider ngôn ngữ, theme và vùng an toàn quanh AppContent. */
export default function App() {
  return (
    <I18nProvider>
      <ThemeProvider>
        <SafeAreaProvider>
          <AppContent />
        </SafeAreaProvider>
      </ThemeProvider>
    </I18nProvider>
  );
}
