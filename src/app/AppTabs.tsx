import { Pressable, Text, View } from 'react-native';
import {
  Bookmark,
  Camera,
  Home,
  Layers3,
  UserRound,
  type LucideIcon,
} from 'lucide-react-native';
import { useI18n } from '@/i18n';
import { createStyles } from '@/theme';
import type { Screen } from '@/types/screen';

/** Thanh tab dưới cùng. Màn con vẫn sáng tab cha, ví dụ 'results' sáng tab Quét ảnh. */
export function AppTabs({
  screen,
  wordBack,
  navigate,
}: {
  screen: Screen;
  wordBack: Screen;
  navigate: (next: Screen) => void;
}) {
  const { styles, colors } = useAppStyles();
  const { nav } = useI18n().strings;

  // Các tab theo thứ tự từ trái sang phải. Thêm tab thì thêm một dòng ở đây.
  const tabs: { screen: Screen; label: string; icon: LucideIcon }[] = [
    { screen: 'home', label: nav.home, icon: Home },
    { screen: 'saved', label: nav.saved, icon: Bookmark },
    { screen: 'camera', label: nav.camera, icon: Camera },
    { screen: 'review', label: nav.review, icon: Layers3 },
    { screen: 'profile', label: nav.profile, icon: UserRound },
  ];
  // Màn chi tiết từ không có tab riêng, nên tính theo màn đã mở nó.
  const parent = screen === 'word' ? wordBack : screen;
  // Đổi màn con về tab cha để biết tab nào cần tô sáng.
  const activeTab =
    parent === 'sync'
      ? 'profile'
      : ['results', 'history', 'offline-scan'].includes(parent)
      ? 'camera'
      : ['quiz', 'flashcards'].includes(parent)
      ? 'review'
      : parent;

  return (
    <View accessibilityRole="tablist" style={styles.tabBar}>
      {/* Lặp qua mảng tabs, mỗi phần tử vẽ thành một nút. */}
      {tabs.map(tab => {
        const Icon = tab.icon; // tên viết hoa để JSX hiểu là component
        const active = activeTab === tab.screen;
        return (
          <Pressable
            key={tab.screen} // React cần key để phân biệt các phần tử trong danh sách
            accessibilityRole="tab"
            accessibilityLabel={tab.label}
            accessibilityState={{ selected: active }} // cho trình đọc màn hình biết tab đang chọn
            onPress={() => navigate(tab.screen)}
            style={({ pressed }) => [styles.tab, pressed && styles.pressed]} // đang nhấn thì mờ đi
          >
            {/* Tab đang mở: có nền màu, biểu tượng đậm nét hơn. */}
            <View style={[styles.tabIcon, active && styles.activeTabIcon]}>
              <Icon
                size={21}
                color={active ? colors.primaryText : colors.muted}
                strokeWidth={active ? 2.6 : 1.8}
              />
            </View>
            <Text
              numberOfLines={1}
              adjustsFontSizeToFit // chữ dài thì tự thu nhỏ cho vừa một dòng
              style={[styles.tabLabel, active && styles.activeTabLabel]}
            >
              {tab.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

/** Style của khung app, thanh tab và thông báo ngắn. AppContent cũng dùng hook này. */
export const useAppStyles = createStyles(({ colors, font, radius, space }) => ({
  // Khung app và màn chờ lúc khôi phục phiên.
  container: { flex: 1, backgroundColor: colors.background },
  loading: {
    flex: 1,
    backgroundColor: colors.background,
    alignItems: 'center',
    justifyContent: 'center',
  },
  scrollContent: { flexGrow: 1 },
  // Thanh tab dưới cùng.
  tabBar: {
    minHeight: 70,
    flexDirection: 'row',
    backgroundColor: colors.surface,
    borderTopWidth: 1,
    borderTopColor: colors.line,
    paddingTop: space.sm,
    paddingBottom: space.xs,
    elevation: 4,
    shadowColor: colors.text,
    shadowOpacity: 0.04,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: -2 },
  },
  tab: {
    flex: 1,
    minHeight: 60,
    alignItems: 'center',
    justifyContent: 'center',
    gap: space.xs,
  },
  pressed: { opacity: 0.7 },
  tabIcon: {
    width: 38,
    height: 32,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radius.control,
  },
  activeTabIcon: { backgroundColor: colors.primaryTint },
  tabLabel: {
    width: '100%',
    textAlign: 'center',
    paddingHorizontal: space.xs,
    color: colors.muted,
    ...font.captionStrong,
  },
  activeTabLabel: { color: colors.primaryText, fontWeight: font.weight.heavy },
  // Thông báo ngắn: position absolute để nổi lên trên nội dung.
  toast: {
    position: 'absolute',
    left: space.xl,
    right: space.xl,
    minHeight: 46,
    borderRadius: radius.control,
    backgroundColor: colors.text,
    paddingHorizontal: space.md,
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.sm,
    elevation: 6,
    shadowColor: colors.text,
    shadowOpacity: 0.18,
    shadowRadius: 15,
    shadowOffset: { width: 0, height: 8 },
  },
  toastWithTabs: { bottom: 82 }, // nằm phía trên thanh tab
  toastWithoutTabs: { bottom: space.md },
  toastText: { color: colors.onOverlay, ...font.action, flex: 1 },
}));
