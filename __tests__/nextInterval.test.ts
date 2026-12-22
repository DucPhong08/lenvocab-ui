import { nextInterval } from '@/data/vocabulary';

const FORGOT = 1;
const REMEMBERED = 4;

describe('nextInterval: số ngày tới lần ôn sau', () => {
  test('nhớ liên tiếp thì giãn dần 1, 6, 15 ngày', () => {
    expect(nextInterval({ interval: 0, repetitions: 0, efactor: 2.5 }, REMEMBERED)).toBe(1);
    expect(nextInterval({ interval: 1, repetitions: 1, efactor: 2.5 }, REMEMBERED)).toBe(6);
    expect(nextInterval({ interval: 6, repetitions: 2, efactor: 2.5 }, REMEMBERED)).toBe(15);
  });

  test('quên thì ngày mai ôn lại, dù khoảng cũ dài', () => {
    expect(nextInterval({ interval: 90, repetitions: 8, efactor: 2.5 }, FORGOT)).toBe(1);
  });

  test('từ hay quên có EF thấp nên giãn chậm hơn', () => {
    expect(nextInterval({ interval: 6, repetitions: 2, efactor: 1.96 }, REMEMBERED)).toBe(12);
  });

  test('EF không xuống dưới 1,3', () => {
    expect(nextInterval({ interval: 10, repetitions: 5, efactor: 1.3 }, 3)).toBe(13);
  });

  test('số lẻ .5 làm tròn về số chẵn, giống round() của Python trên máy chủ', () => {
    expect(nextInterval({ interval: 5, repetitions: 3, efactor: 2.5 }, REMEMBERED)).toBe(12);
    expect(nextInterval({ interval: 3, repetitions: 3, efactor: 2.5 }, REMEMBERED)).toBe(8);
  });
});
