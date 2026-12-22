import { useContext, useLayoutEffect, useMemo, useRef } from 'react';
import { Animated, Easing } from 'react-native';
import { EffectsContext, useReduceMotion } from '@/hooks/useEffects';

/**
 * Hook tạo hiệu ứng lật thẻ. Thẻ xoay tới khi dựng đứng (không nhìn thấy), đổi nội dung
 * rồi xoay nốt, nên hai mặt cao thấp khác nhau vẫn không bị giật.
 * Tắt hoạt ảnh trong app hoặc bật giảm chuyển động thì đổi mặt ngay, không xoay.
 * Cách dùng: const { turn, flipStyle } = useCardFlip({ cardIndex, flipped, flip });
 * Gán `flipStyle` cho Animated.View bọc thẻ. `turn()` trả về false nếu thẻ đang xoay dở.
 */
export function useCardFlip({
  cardIndex,
  flipped,
  flip,
}: {
  cardIndex: number;
  flipped: boolean;
  flip: () => void;
}) {
  const { animationsEnabled } = useContext(EffectsContext);
  const reduced = useReduceMotion();
  // Góc xoay: 0 là nằm phẳng, -1 và 1 là dựng đứng về hai phía.
  const rotation = useRef(new Animated.Value(0)).current;
  const direction = useRef(0); // chiều đang xoay (1 hoặc -1), 0 là đứng yên

  // Nửa sau: chạy khi mặt mới đã hiện xong, để không lộ lại mặt cũ.
  useLayoutEffect(() => {
    if (!direction.current) return;
    rotation.setValue(-direction.current);
    Animated.timing(rotation, {
      toValue: 0,
      duration: 200,
      easing: Easing.out(Easing.quad),
      useNativeDriver: true,
    }).start(({ finished }) => {
      if (finished) direction.current = 0;
    });
  }, [flipped, rotation]);

  // Sang thẻ khác hoặc rời màn hình thì hủy lượt xoay dở, để thẻ mới hiện ra nằm yên.
  useLayoutEffect(
    () => () => {
      direction.current = 0;
      rotation.stopAnimation();
      rotation.setValue(0);
    },
    [cardIndex, rotation],
  );

  /** Lật thẻ. Trả về false nếu bỏ qua vì thẻ đang xoay. */
  const turn = () => {
    if (direction.current) return false;
    if (!animationsEnabled || reduced) {
      flip();
      return true;
    }
    direction.current = flipped ? -1 : 1; // lật lại thì xoay ngược chiều
    Animated.timing(rotation, {
      toValue: direction.current,
      duration: 150,
      easing: Easing.in(Easing.quad),
      useNativeDriver: true,
    }).start(({ finished }) => {
      if (finished && direction.current) flip();
    });
    return true;
  };

  // Giữ nguyên giữa các lần render để không phải gắn lại hoạt ảnh.
  const flipStyle = useMemo(() => {
    const rotateY = rotation.interpolate({
      inputRange: [-1, 1],
      outputRange: ['-90deg', '90deg'],
    });
    return { transform: [{ perspective: 1000 }, { rotateY }] };
  }, [rotation]);

  return { turn, flipStyle };
}
