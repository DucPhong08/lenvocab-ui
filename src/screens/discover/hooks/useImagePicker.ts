import { useCallback, useRef } from 'react';
import { launchCamera, launchImageLibrary, type Asset } from 'react-native-image-picker';
import { useI18n } from '@/i18n';
import { PHOTO_OPTIONS, validateImageAsset } from '@/services/images/prepareCardImage';
import { showAlert } from '@/utils/appAlert';

/**
 * Hook mở camera hoặc thư viện để lấy một ảnh.
 * Ảnh hợp lệ được đưa vào `selectImage`. Người dùng hủy thì bỏ qua, lỗi hiện bằng bảng thông báo.
 * Cách dùng: const pick = useImagePicker(selectImage); pick('camera');
 */
export function useImagePicker(selectImage: (asset: Asset | null) => void) {
  const { strings } = useI18n();
  // Đọc chuỗi qua ref để đổi ngôn ngữ không làm tạo lại hàm.
  const copy = useRef(strings);
  copy.current = strings;

  return useCallback(
    async (source: 'camera' | 'library') => {
      const p = copy.current.picker;
      try {
        // Mở máy ảnh hoặc thư viện, chờ tới khi người dùng chọn xong.
        const res =
          source === 'camera'
            ? await launchCamera({ ...PHOTO_OPTIONS, saveToPhotos: false })
            : await launchImageLibrary({ ...PHOTO_OPTIONS, selectionLimit: 1 });
        if (res.didCancel) return;
        if (res.errorCode) {
          showAlert(p.openErrorTitle, res.errorMessage ?? p.openErrorFallback);
          return;
        }
        const picked = res.assets?.[0];
        if (!picked?.uri) return;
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
    [selectImage],
  );
}
