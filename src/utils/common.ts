import { pickText } from '@/i18n';

/** Lấy câu báo lỗi từ một lỗi bất kỳ. Không phải Error thì trả `fallback`. */
export const errorMessage = (
  error: unknown,
  fallback = pickText('Please try again.', 'Vui lòng thử lại.'),
) => (error instanceof Error ? error.message : fallback);

/**
 * Tạo UUID v4 cho lượt ôn.
 * NOTE: dùng Math.random nên không được dùng làm khóa bí mật.
 */
export const createId = () =>
  'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, ch => {
    const val = Math.floor(Math.random() * 16);
    return (ch === 'x' ? val : 8 + (val % 4)).toString(16);
  });
