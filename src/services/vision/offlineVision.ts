import type { Asset } from 'react-native-image-picker';
import type { ScanSettings, User } from '@/api/contracts';
import { getLocale } from '@/i18n';
import { validateImageAsset } from '@/services/images/prepareCardImage';
import NativeOfflineVision, {
  type DetectionResult,
} from '@/specs/NativeOfflineVision';

/** Cài đặt dùng cho khách hoặc khi máy chủ chưa gửi cài đặt. */
const defaults: ScanSettings = {
  max_detected_objects: 5,
  max_allowed_objects: 5,
  confidence_threshold: 0.5,
};

/** Cài đặt nhận diện: dùng của máy chủ nếu có, không thì lấy mặc định và số vật người dùng đã chọn. */
export function scanSettings(user: User | null): ScanSettings {
  if (user?.scan_settings) return user.scan_settings;
  return {
    ...defaults,
    max_detected_objects: Math.min(
      user?.preferences.max_detected_objects ?? defaults.max_detected_objects,
      defaults.max_allowed_objects,
    ),
  };
}

/** false khi app được build không kèm module quét offline (Gradle property `offlineScan`). */
export const offlineScanAvailable = !!NativeOfflineVision;

/** Câu báo lỗi ảnh riêng của chế độ offline, theo ngôn ngữ và mã lỗi. */
const imageErrorMessages = {
  vi: {
    missing_uri: 'Hãy chọn ảnh có trên thiết bị.',
    non_local_uri: 'Hãy chọn ảnh có trên thiết bị.',
    too_large: 'Chọn ảnh JPG hoặc PNG không quá 5 MB.',
    invalid_type: 'Chọn ảnh JPG hoặc PNG.',
  },
  en: {
    missing_uri: 'Please choose a photo stored on this device.',
    non_local_uri: 'Please choose a photo stored on this device.',
    too_large: 'Choose a JPG or PNG photo up to 5 MB.',
    invalid_type: 'Choose a JPG or PNG photo.',
  },
} as const;

/**
 * Nhận diện vật trong ảnh ngay trên máy, không cần mạng.
 * Trả danh sách vật kèm khung theo tỉ lệ 0 đến 1.
 * Ném lỗi đã dịch nếu app không hỗ trợ, ảnh không hợp lệ hoặc cài đặt sai.
 */
export async function detectOffline(
  asset: Asset,
  settings: ScanSettings,
): Promise<DetectionResult> {
  const locale = getLocale();
  const en = locale === 'en';
  if (!NativeOfflineVision) {
    throw new Error(
      en
        ? 'Offline scan is only available in the experimental Android build.'
        : 'Quét offline chỉ có trong bản Android thử nghiệm.',
    );
  }
  const imageError = validateImageAsset(asset, { requireLocalUri: true });
  if (imageError) throw new Error(imageErrorMessages[locale][imageError.code]);
  const { max_detected_objects: count, confidence_threshold: score } = settings;
  if (
    !Number.isInteger(count) ||
    count < 1 ||
    count > 10 ||
    !Number.isFinite(score) ||
    score < 0 ||
    score > 1
  ) {
    throw new Error(
      en
        ? 'Invalid detection settings. Please resync your preferences.'
        : 'Thiết lập nhận diện không hợp lệ. Hãy đồng bộ lại cài đặt.',
    );
  }
  return NativeOfflineVision.detect(asset.uri!, score, count);
}
