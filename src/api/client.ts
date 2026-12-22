import { pickText } from '@/i18n';
import { getApiErrorMessage } from './getApiErrorMessage';

// OpenAPI docs live at /api, while API routes are mounted directly at origin root.
// Bản dev (npm run android) gọi backend trên máy tính, bản phát hành gọi máy chủ Render.
// Máy ảo Android cần `adb reverse tcp:8000 tcp:8000` để thấy localhost của máy tính.
export const API_ORIGIN = __DEV__
  ? 'http://localhost:8000'
  : 'https://app-lensvocab.onrender.com';

/**
 * Lỗi chung của mọi lời gọi API. `message` đã dịch sẵn để hiện cho người dùng.
 * `status` là mã HTTP, bằng 0 khi lỗi không đến từ máy chủ (mất mạng, hết giờ, dữ liệu sai).
 */
export class ApiError extends Error {
  constructor(message: string, public status: number) {
    super(message);
    this.name = 'ApiError';
  }
}

/**
 * Tạo tùy chọn gửi JSON cho `request`, mặc định là POST.
 * Cách dùng: request('/path', json({ a: 1 }), token)
 */
export const json = (value: unknown, method = 'POST'): RequestInit => ({
  method,
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify(value),
});

/**
 * Gọi API và trả về body JSON kiểu T.
 * Nhận `path` (không kèm địa chỉ máy chủ), tùy chọn của fetch và token nếu cần đăng nhập.
 * Mọi thất bại đều ném ApiError. Không tự thử lại, không tự đăng xuất khi gặp 401.
 */
export async function request<T>(
  path: string,
  options: RequestInit = {},
  token?: string,
): Promise<T> {
  const controller = new AbortController();
  // Nhận diện ảnh phải chờ AI nên cho 120 giây, API thường chỉ 45 giây.
  const slowVision =
    path.startsWith('/vision/scan') ||
    path.startsWith('/vision/objects/select');
  // Quá thời gian thì tự hủy yêu cầu, để người dùng không phải chờ mãi.
  const timer = setTimeout(
    () => controller.abort(),
    slowVision ? 120000 : 45000,
  );

  try {
    // Có token thì gắn vào header Authorization, máy chủ dựa vào đó để biết là ai.
    const res = await fetch(`${API_ORIGIN}${path}`, {
      ...options,
      signal: controller.signal,
      headers: {
        Accept: 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...options.headers,
      },
    });
    // Body không phải JSON thì coi là null để báo lỗi riêng. Nếu do hết giờ thì ném tiếp xuống catch.
    const body = await res.json().catch(cause => {
      if (controller.signal.aborted) throw cause;
      return null;
    });
    // Máy chủ báo lỗi (4xx, 5xx): đổi mã lỗi thành câu dễ hiểu.
    if (!res.ok) {
      const detail =
        typeof body === 'object' && body !== null && 'detail' in body
          ? body.detail
          : null;
      throw new ApiError(getApiErrorMessage(res.status, detail), res.status);
    }
    if (body === null) {
      throw new ApiError(
        pickText(
          'Server returned invalid data.',
          'Máy chủ trả về dữ liệu không hợp lệ.',
        ),
        0,
      );
    }
    return body as T;
  } catch (cause) {
    // Lỗi này đã có thông báo đúng, không đổi thành lỗi mạng.
    if (cause instanceof ApiError) throw cause;
    const timedOut =
      controller.signal.aborted ||
      (cause instanceof Error && cause.name === 'AbortError');
    throw new ApiError(
      timedOut
        ? pickText(
            'Server took too long to respond. Please try again.',
            'Máy chủ phản hồi quá lâu. Vui lòng thử lại.',
          )
        : pickText(
            'Unable to connect to server. Check your internet and try again.',
            'Không thể kết nối máy chủ. Kiểm tra mạng rồi thử lại.',
          ),
      0,
    );
  } finally {
    clearTimeout(timer);
  }
}
