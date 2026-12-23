import { focusBox } from '@/services/images/prepareCardImage';

test('vùng ảnh của thẻ: vật nhỏ được nới rộng, vẫn chứa trọn vật và nằm trong ảnh', () => {
  const [w, h] = [1200, 1600];
  const boxes = [
    { left: 0.4, top: 0.25, width: 0.08, height: 0.02 }, // cặp kính ở xa
    { left: 0.95, top: 0.97, width: 0.05, height: 0.03 }, // sát góc ảnh
    { left: 0, top: 0.1, width: 0.35, height: 0.9 }, // người đứng
    { left: 0, top: 0, width: 1, height: 1 },
  ];
  for (const box of boxes) {
    const res = focusBox(box, w, h);
    expect(res.left).toBeGreaterThanOrEqual(0);
    expect(res.top).toBeGreaterThanOrEqual(0);
    expect(res.left).toBeLessThanOrEqual(box.left + 1e-9);
    expect(res.top).toBeLessThanOrEqual(box.top + 1e-9);
    expect(res.left + res.width).toBeLessThanOrEqual(1 + 1e-9);
    expect(res.left + res.width).toBeGreaterThanOrEqual(box.left + box.width - 1e-9);
    expect(res.top + res.height).toBeGreaterThanOrEqual(box.top + box.height - 1e-9);
    // Không có vùng nào nhỏ hơn 35% cạnh ngắn của ảnh.
    expect(Math.min(res.width * w, res.height * h)).toBeGreaterThanOrEqual(419);
  }
});
