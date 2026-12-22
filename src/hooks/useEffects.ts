import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from 'react';
import { AccessibilityInfo, AppState } from 'react-native';
import { playSfx, type SfxType } from '@/utils/sfx';

/** Cài đặt hoạt ảnh và âm thanh của người dùng, do AppContent cung cấp. */
export const EffectsContext = createContext({
  animationsEnabled: true,
  soundEnabled: true,
});

/**
 * Hook cho biết app có đang mở trên màn hình không.
 * Cách dùng: const active = useForeground();
 */
export function useForeground() {
  const [active, setActive] = useState(AppState.currentState === 'active'); // app đang hiện trên màn hình
  useEffect(() => {
    // Nghe khi app chuyển giữa đang mở và chạy nền, rời màn hình thì ngừng nghe.
    const listener = AppState.addEventListener('change', state =>
      setActive(state === 'active'),
    );
    return () => listener.remove();
  }, []);
  return active;
}

/**
 * Hook cho biết hệ thống có bật giảm chuyển động không.
 * Giá trị đầu là true để không chạy hoạt ảnh trước khi biết cài đặt thật.
 */
export function useReduceMotion() {
  const [reduced, setReduced] = useState(true); // true là nên tắt chuyển động
  useEffect(() => {
    // Đọc cài đặt của hệ thống, đồng thời nghe khi cài đặt thay đổi.
    let active = true;
    let changed = false;
    const listener = AccessibilityInfo.addEventListener(
      'reduceMotionChanged',
      value => {
        changed = true;
        setReduced(value);
      },
    );
    (async () => {
      try {
        const value = await AccessibilityInfo.isReduceMotionEnabled();
        // Nếu đã có sự kiện thay đổi thì nó mới hơn kết quả đọc này, không ghi đè.
        if (active && !changed) setReduced(value);
      } catch {}
    })();
    return () => {
      active = false;
      listener.remove();
    };
  }, []);
  return reduced;
}

/**
 * Hook trả về hàm phát hiệu ứng âm thanh. Tự dừng khi rời màn hình.
 * Không phát khi người dùng tắt âm hoặc app chạy nền.
 * Cách dùng: const playSfx = useSoundEffects(); playSfx('correct');
 */
export function useSoundEffects() {
  const { soundEnabled } = useContext(EffectsContext);
  const active = useForeground();
  const stop = useRef<(() => void) | undefined>(undefined); // hàm dừng âm đang phát
  useEffect(
    // Hàm dọn dẹp: chạy khi rời màn hình, tắt âm hoặc app chuyển sang chạy nền.
    () => () => {
      stop.current?.();
      stop.current = undefined;
    },
    [soundEnabled, active],
  );
  return useCallback(
    (type: SfxType) => {
      stop.current?.();
      stop.current = undefined;
      if (soundEnabled && active) stop.current = playSfx(type);
    },
    [soundEnabled, active],
  );
}
