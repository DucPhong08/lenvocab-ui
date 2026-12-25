import { useCallback, useRef } from 'react';
import { launchCamera, launchImageLibrary, type Asset } from 'react-native-image-picker';
import { useI18n } from '@/i18n';
import {
  PHOTO_OPTIONS,
  toUploadableImage,
  validateImageAsset,
} from '@/services/images/prepareCardImage';
import { showAlert } from '@/utils/appAlert';

/**
 * Hook mở camera hoặc thư viện để lấy một ảnh.
 * Ảnh hợp lệ được đưa vào `selectImage`. Người dùng hủy thì bỏ qua, lỗi hiện bằng bảng thông báo.
 * Cách dùng: const pick = useImagePicker(selectImage); pick('camera');
 * `maxSize` là cạnh dài nhất của ảnh nhận về, tính bằng pixel.
 */
export function useImagePicker(
  selectImage: (asset: Asset | null) => void,
  maxSize: number = PHOTO_OPTIONS.maxWidth,
) {
  const { strings } = useI18n();
  // Đọc chuỗi qua ref để đổi ngôn ngữ không làm tạo lại hàm.
  const copy = useRef(strings);
  copy.current = strings;

  return useCallback(
    async (source: 'camera' | 'library') => {
      const p = copy.current.picker;
      const options = { ...PHOTO_OPTIONS, maxWidth: maxSize, maxHeight: maxSize };
      try {
        // Mở máy ảnh hoặc thư viện, chờ tới khi người dùng chọn xong.
        const res =
          source === 'camera'
            ? await launchCamera({ ...options, saveToPhotos: false })
            : await launchImageLibrary({ ...options, selectionLimit: 1 });
        if (res.didCancel) return;
        if (res.errorCode) {
          showAlert(p.openErrorTitle, res.errorMessage ?? p.openErrorFallback);
          return;
        }
        const raw = res.assets?.[0];
        if (!raw?.uri) return;
        // Ảnh HEIC của iPhone được đổi sang JPEG trước khi kiểm tra.
        const picked = await toUploadableImage(raw);
        // Kiểm tra định dạng và dung lượng trước khi dùng.
        const invalid = validateImageAsset(picked);
        if (invalid) {
          const title =
            invalid.code === 'invalid_type'
              ? p.invalidTypeTitle
              : invalid.code === 'too_large'
              ? p.tooLargeTitle
              : p.openErrorTitle;
          showAlert(title, invalid.message);
          return;
        }
        selectImage(picked);
      } catch {
        showAlert(p.openErrorTitle, p.permissionError);
      }
    },
    [maxSize, selectImage],
  );
}
