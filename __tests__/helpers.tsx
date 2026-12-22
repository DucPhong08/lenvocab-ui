import { act, create, type ReactTestRenderer } from 'react-test-renderer';
import type { Flashcard, User } from '@/api/contracts';

/** Tạo thẻ thứ `n`, đè trường nào cần đổi. */
export const card = (n: number, over: Partial<Flashcard> = {}): Flashcard => ({
  user_flashcard_id: `c${n}`,
  global_flashcard_id: `g${n}`,
  status: 'CONFIRMED',
  keyword: `word${n}`,
  pronunciation: '',
  meaning_vi: `nghĩa ${n}`,
  example_1: `I see word${n} here.`,
  example_2: '',
  related_words: [],
  audio_base64: null,
  image_url: null,
  image_style: 'photo',
  has_image: false,
  interval: 0,
  repetitions: 0,
  efactor: 2.5,
  next_review_date: '2026-01-01T00:00:00Z',
  ...over,
});

/** Tạo `n` thẻ đầu tiên. */
export const cards = (n: number) => Array.from({ length: n }, (_, i) => card(i + 1));

export const user: User = {
  id: 'u1',
  username: 'minhanh_01',
  email: null,
  display_name: 'Minh Anh',
  account_tier: 'FREE',
  daily_quota_left: 7,
  is_active: true,
  preferences: {
    preferred_voice_id: 'Joanna',
    voice_speed: 1,
    daily_review_goal: 10,
    target_language: 'vi',
    max_detected_objects: 5,
  },
};

/** Chờ các việc bất đồng bộ đang dở chạy xong. */
export const settle = () =>
  act(async () => {
    for (let i = 0; i < 30; i++) await Promise.resolve();
  });

/** Chạy một hook trong component trống. `result.current` là giá trị của lần render mới nhất. */
export async function renderHook<T>(useHook: () => T) {
  const result = {} as { current: T };
  function Probe() {
    result.current = useHook();
    return null;
  }
  let view!: ReactTestRenderer;
  await act(async () => {
    view = create(<Probe />);
  });
  await settle();
  return { result, unmount: () => act(() => view.unmount()) };
}
