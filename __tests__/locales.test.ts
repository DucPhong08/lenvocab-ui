import en from '../assets/locales/en.json';
import vi from '../assets/locales/vi.json';
import scanEn from '../assets/locales/offline-scan.en.json';
import scanVi from '../assets/locales/offline-scan.vi.json';
import prefsEn from '../assets/locales/preferences.en.json';
import prefsVi from '../assets/locales/preferences.vi.json';

/** Trải JSON thành danh sách "đường.dẫn: các chỗ trống trong câu". */
const shape = (val: unknown, path = ''): string[] =>
  typeof val === 'object' && val !== null
    ? Object.entries(val).flatMap(([k, v]) => shape(v, path ? `${path}.${k}` : k))
    : [`${path}: ${(String(val).match(/\{\w+\}/g) ?? []).sort().join(' ')}`];

test.each([
  ['giao diện chung', vi, en],
  ['cài đặt', prefsVi, prefsEn],
  ['quét offline', scanVi, scanEn],
])('%s: bản Việt và bản Anh đủ câu và đủ chỗ trống như nhau', (_name, viText, enText) => {
  expect(shape(enText).sort()).toEqual(shape(viText).sort());
});
