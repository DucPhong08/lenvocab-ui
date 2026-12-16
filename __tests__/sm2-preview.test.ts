import { memoryLevels, nextInterval } from '@/data/vocabulary';

// Giá trị kỳ vọng lấy từ backend `compute_sm2` với cùng đầu vào.
test('previews the SM-2 interval for both grades exactly like the backend', () => {
  const [forgot, remembered] = memoryLevels.map(level => level.quality);
  expect(nextInterval({}, remembered)).toBe(1);
  expect(nextInterval({ interval: 1, repetitions: 1, efactor: 2.5 }, remembered)).toBe(6);
  expect(nextInterval({ interval: 6, repetitions: 2, efactor: 2.5 }, remembered)).toBe(15);
  expect(nextInterval({ interval: 6, repetitions: 2, efactor: 2.5 }, forgot)).toBe(1);
  // 13 × 2.5 = 32.5: Python round() cho 32, không phải 33.
  expect(nextInterval({ interval: 13, repetitions: 3, efactor: 2.5 }, remembered)).toBe(32);
  expect(nextInterval({ interval: 10, repetitions: 4, efactor: 1.3 }, remembered)).toBe(13);
});
