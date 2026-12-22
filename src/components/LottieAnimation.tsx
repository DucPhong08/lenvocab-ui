import { useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import LottieView, {
  type AnimationObject,
  type LottieViewProps,
} from 'lottie-react-native';
import { EffectsContext, useForeground, useReduceMotion } from '@/hooks/useEffects';

/**
 * Hoạt ảnh trang trí, trình đọc màn hình bỏ qua. Tự tạm dừng khi app chạy nền.
 * Hiện `fallback` khi chưa tải xong, bị lỗi, đã chạy xong hoặc người dùng tắt hiệu ứng.
 */
export function LottieAnimation({
  source,
  fallback,
  size = 128,
  loop = false,
  colorFilters,
}: {
  source: AnimationObject;
  fallback: ReactNode;
  size?: number;
  loop?: boolean;
  colorFilters?: LottieViewProps['colorFilters'];
}) {
  const animation = useRef<LottieView>(null); // để gọi play, pause, resume
  const started = useRef(false); // đã chạy lần đầu chưa
  const [ready, setReady] = useState(false); // đã tải xong file hoạt ảnh
  const [failed, setFailed] = useState(false); // tải lỗi
  const [finished, setFinished] = useState(false); // đã chạy hết một lượt
  const { animationsEnabled } = useContext(EffectsContext);
  const foreground = useForeground();
  const reduced = useReduceMotion();
  // Chỉ hiện hoạt ảnh khi được phép, không lỗi và chưa chạy xong.
  const visible = animationsEnabled && !reduced && !failed && !finished;

  useEffect(() => {
    // Ẩn hoặc app chạy nền thì tạm dừng. Hiện lại thì chạy tiếp, lần đầu thì chạy từ đầu.
    if (!ready) return;
    const view = animation.current;
    if (!visible || !foreground) view?.pause();
    else if (started.current) view?.resume();
    else {
      started.current = true;
      view?.play();
    }
    return () => view?.pause();
  }, [ready, visible, foreground]);

  return (
    <View
      style={[styles.frame, { width: size, height: size }]}
      pointerEvents="none"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    >
      {/* Hình thay thế, chỉ làm mờ hẳn chứ không gỡ ra để khung không bị nhảy. */}
      <View style={visible && ready ? styles.hidden : undefined}>
        {fallback}
      </View>
      {/* Hoạt ảnh nằm đè lên hình thay thế, cùng kích thước. */}
      <LottieView
        ref={animation}
        source={source}
        colorFilters={colorFilters}
        autoPlay={false}
        loop={loop}
        style={[StyleSheet.absoluteFill, !(visible && ready) && styles.hidden]}
        onAnimationLoaded={() => setReady(true)}
        onAnimationFailure={() => setFailed(true)}
        onAnimationFinish={cancelled => {
          // Chạy hết một lượt (không phải bị dừng) thì trả lại hình thay thế.
          if (!loop && !cancelled) setFinished(true);
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  hidden: { opacity: 0 }, // trong suốt nhưng vẫn giữ chỗ
  frame: {
    alignItems: 'center',
    justifyContent: 'center',
    alignSelf: 'center',
  },
});
