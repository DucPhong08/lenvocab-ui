import { Image } from 'react-native';
import RNFS from 'react-native-fs';
import type { Asset } from 'react-native-image-picker';
import type { Box } from '@/api/contracts';
import { pickText } from '@/i18n';

/** Dung lượng ảnh tối đa là 5 MB, giống giới hạn của máy chủ. */
const MAX_IMAGE_BYTES = 5 * 1024 * 1024;
/** Tùy chọn chung khi chụp hoặc chọn ảnh, thu nhỏ và nén sẵn để tải lên nhanh hơn. */
export const PHOTO_OPTIONS = {
  mediaType: 'photo',
  quality: 0.8,
  maxWidth: 1600,
  maxHeight: 1600,
  // iOS: xin thư viện ảnh trả bản JPEG thay cho HEIC gốc của iPhone.
  assetRepresentationMode: 'compatible',
} as const;

/** Định dạng máy chủ nhận. */
const UPLOAD_TYPES = ['image/jpeg', 'image/png'];

/**
 * iPhone chụp và lưu ảnh dạng HEIC/HEIF, máy chủ chỉ nhận JPG hoặc PNG.
 * Ảnh khác JPG/PNG được vẽ lại thành JPEG trên máy (cạnh dài tối đa 1600 px).
 * Ảnh đã là JPG/PNG thì trả nguyên. Không đổi được thì trả ảnh gốc để validateImageAsset báo lỗi.
 */
export async function toUploadableImage(asset: Asset): Promise<Asset> {
  // iOS ghi ảnh JPEG là `image/jpg`, không phải MIME chuẩn nên đổi lại cho khớp.
  if (asset.type === 'image/jpg') return { ...asset, type: 'image/jpeg' };
  const isHeic = /\.(heic|heif)$/i.test(asset.fileName ?? asset.uri ?? '');
  const wrongType = !!asset.type && !UPLOAD_TYPES.includes(asset.type);
  if (!asset.uri || (!isHeic && !wrongType)) return asset;
  try {
    const { width, height } = await Image.getSize(asset.uri);
    const scale = Math.min(1, PHOTO_OPTIONS.maxWidth / Math.max(width, height));
    const ImageEditor: typeof import('@react-native-community/image-editor').default =
      require('@react-native-community/image-editor').default;
    const photo = await ImageEditor.cropImage(asset.uri, {
      offset: { x: 0, y: 0 },
      size: { width, height },
      displaySize: {
        width: Math.max(1, Math.round(width * scale)),
        height: Math.max(1, Math.round(height * scale)),
      },
      format: 'jpeg',
      quality: PHOTO_OPTIONS.quality,
    });
    return {
      ...asset,
      uri: photo.uri,
      type: 'image/jpeg',
      fileName: photo.name,
      fileSize: photo.size,
      width: photo.width,
      height: photo.height,
    };
  } catch {
    return asset;
  }
}

/** Lý do ảnh không dùng được. `code` để xử lý trong code, `message` để hiện cho người dùng. */
type ImageValidationError = {
  code: 'missing_uri' | 'too_large' | 'invalid_type';
  message: string;
};

/** Kiểm tra ảnh trước khi gửi. Trả null nếu hợp lệ, không thì trả mã lỗi và câu báo lỗi. */
export function validateImageAsset(asset: Asset | null | undefined): ImageValidationError | null {
  if (!asset?.uri) {
    return {
      code: 'missing_uri',
      message: pickText(
        'Please take or choose a photo first.',
        'Vui lòng chụp hoặc chọn một ảnh trước.',
      ),
    };
  }
  if (asset.fileSize && asset.fileSize > MAX_IMAGE_BYTES) {
    return {
      code: 'too_large',
      message: pickText(
        'Image exceeds 5 MB. Please choose a smaller photo.',
        'Ảnh vượt quá 5 MB. Hãy chọn ảnh nhỏ hơn.',
      ),
    };
  }
  if (asset.type && !UPLOAD_TYPES.includes(asset.type)) {
    return {
      code: 'invalid_type',
      message: pickText('Only JPG or PNG images are supported.', 'Chỉ hỗ trợ ảnh JPG hoặc PNG.'),
    };
  }
  return null;
}

/**
 * Đọc hướng xoay EXIF (1 đến 8) ở đầu file JPEG. Mỗi ký tự của `data` là một byte.
 * Trả 1 khi ảnh không ghi hướng xoay, null khi không phải JPEG hoặc dữ liệu hỏng.
 */
function jpegOrientation(data: string): number | null {
  const bytes = Uint8Array.from(data, ch => ch.charCodeAt(0));
  const view = new DataView(bytes.buffer);
  if (view.byteLength < 4 || view.getUint16(0) !== 0xffd8) return null;
  for (let pos = 2; pos + 4 <= bytes.length; ) {
    const marker = view.getUint16(pos);
    // Đã tới dữ liệu ảnh (SOS) hoặc cuối file (EOI) mà chưa gặp EXIF.
    if (marker === 0xffda || marker === 0xffd9) return 1;
    const len = view.getUint16(pos + 2);
    if (len < 2 || pos + 2 + len > bytes.length) return null;
    // Đoạn APP1 chứa EXIF, bên trong có cấu trúc của file TIFF.
    if (marker === 0xffe1 && data.slice(pos + 4, pos + 10) === 'Exif\0\0') {
      const start = pos + 10;
      const end = pos + 2 + len;
      if (start + 8 > end) return null;
      const endian = view.getUint16(start);
      // 'II' là little-endian, 'MM' là big-endian.
      if (endian !== 0x4949 && endian !== 0x4d4d) return null;
      const little = endian === 0x4949;
      if (view.getUint16(start + 2, little) !== 42) return null;
      const ifd = start + view.getUint32(start + 4, little);
      if (ifd < start || ifd + 2 > end) return null;
      const count = view.getUint16(ifd, little);
      for (let i = 0; i < count; i++) {
        const entry = ifd + 2 + i * 12;
        if (entry + 12 > end) return null;
        // 0x0112 là thẻ Orientation, chỉ hợp lệ khi có kiểu SHORT (3) và đúng 1 giá trị.
        if (view.getUint16(entry, little) === 0x0112) {
          return view.getUint16(entry + 2, little) === 3 && view.getUint32(entry + 4, little) === 1
            ? view.getUint16(entry + 8, little)
            : null;
        }
      }
      return 1;
    }
    pos += len + 2;
  }
  return null;
}

/** Cạnh vùng cắt ít nhất bằng tỉ lệ này của cạnh ngắn ảnh gốc, để vật nhỏ hoặc xa không bị vỡ nét. */
const MIN_CROP = 0.35;
/** Nới khung của AI thêm một phần, để vật bị khoanh sát không mất viền. */
const CROP_MARGIN = 1.25;

/**
 * Nới khung vật thể của AI thành vùng ảnh dễ nhìn: chừa viền, đủ lớn và không quá dẹt.
 * Nhận và trả về tỉ lệ 0 đến 1, `width` và `height` là kích thước ảnh gốc.
 */
export function focusBox(box: Box, width: number, height: number): Box {
  const min = Math.min(width, height) * MIN_CROP;
  const boxW = Math.max(box.width * width * CROP_MARGIN, min);
  const boxH = Math.max(box.height * height * CROP_MARGIN, min);
  // Cạnh ngắn ít nhất bằng 3/4 cạnh dài, nhưng không vượt quá ảnh gốc.
  const w = Math.min(1, Math.max(boxW, boxH * 0.75) / width);
  const h = Math.min(1, Math.max(boxH, boxW * 0.75) / height);
  // Giữ vật ở giữa, sát mép ảnh thì dịch vào trong.
  const place = (start: number, length: number, size: number) =>
    Math.min(Math.max(start + length / 2 - size / 2, 0), 1 - size);
  return {
    left: place(box.left, box.width, w),
    top: place(box.top, box.height, h),
    width: w,
    height: h,
  };
}

/** Đổi vùng cắt từ tỉ lệ 0 đến 1 sang pixel. Ném lỗi nếu vùng cắt nằm ngoài ảnh. */
function cropPixels(width: number, height: number, box: Box) {
  if (
    ![width, height, ...Object.values(box)].every(Number.isFinite) ||
    width < 1 ||
    height < 1 ||
    box.left < 0 ||
    box.top < 0 ||
    box.width <= 0 ||
    box.height <= 0 ||
    // Nới một chút để bỏ qua sai số của số thực.
    box.left + box.width > 1.000001 ||
    box.top + box.height > 1.000001
  )
    throw new Error(
      pickText(
        'Invalid crop region. Please rescan the photo.',
        'Vùng ảnh không hợp lệ. Hãy quét lại ảnh.',
      ),
    );
  const x = Math.floor(box.left * width);
  const y = Math.floor(box.top * height);
  const w = Math.min(width, Math.ceil((box.left + box.width) * width)) - x;
  const h = Math.min(height, Math.ceil((box.top + box.height) * height)) - y;
  // Cạnh dài tối đa 768 px, không phóng to ảnh nhỏ.
  const scale = Math.min(1, 768 / Math.max(w, h));
  return {
    offset: { x, y },
    size: { width: w, height: h },
    displaySize: {
      width: Math.max(1, Math.round(w * scale)),
      height: Math.max(1, Math.round(h * scale)),
    },
  };
}

/**
 * Nới khung của AI bằng focusBox rồi cắt sẵn trên máy để không phải tải cả ảnh lên.
 * Trả { asset, crop, cleanup }. `crop` là null khi đã cắt xong, còn giá trị khi máy chủ phải tự cắt.
 * Không ném lỗi: không cắt được thì trả lại ảnh gốc.
 * Side effect: tạo file tạm, nơi gọi phải gọi cleanup() trong finally.
 */
export async function prepareCardImage(asset: Asset, crop?: Box | null) {
  const original = { asset, crop, cleanup: async () => {} };
  if (!crop || !asset.uri) return original;
  let path: string | undefined;
  try {
    const { width, height } = await Image.getSize(asset.uri);
    original.crop = focusBox(crop, width, height);
    if (!asset.uri.startsWith('file://') || asset.type === 'image/png') return original;
    // EXIF nằm ở đầu file nên chỉ đọc 96 KB thay vì cả ảnh.
    const orientation = jpegOrientation(await RNFS.read(asset.uri, 96 * 1024, 0, 'ascii'));
    // Chỉ xử lý ảnh xoay. Ảnh bị lật gương (2, 4, 5, 7) để máy chủ cắt.
    if (orientation === null || ![1, 3, 6, 8].includes(orientation)) return original;
    const ImageEditor: typeof import('@react-native-community/image-editor').default =
      require('@react-native-community/image-editor').default;
    const photo = await ImageEditor.cropImage(asset.uri, {
      ...cropPixels(width, height, original.crop),
      format: 'jpeg',
      quality: 0.9,
    });
    path = photo.path;
    if (photo.size > MAX_IMAGE_BYTES) throw new Error('Ảnh quá lớn.');
    return {
      asset: { uri: photo.uri, type: photo.type, fileName: photo.name, fileSize: photo.size },
      crop: null,
      cleanup: () => RNFS.unlink(photo.path).catch(() => {}),
    };
  } catch {
    if (path) await RNFS.unlink(path).catch(() => {});
    return original;
  }
}
