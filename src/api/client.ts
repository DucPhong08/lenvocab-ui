import { pickText } from '@/i18n';
import { getApiErrorMessage } from './getApiErrorMessage';

// OpenAPI docs live at /api, while API routes are mounted directly at origin root.
export const API_ORIGIN = 'http://localhost:8000';

export class ApiError extends Error {
  constructor(message: string, public status: number) {
    super(message);
    this.name = 'ApiError';
  }
}

export const json = (value: unknown, method = 'POST'): RequestInit => ({
  method,
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify(value),
});

export async function request<T>(
  path: string,
  options: RequestInit = {},
  token?: string,
): Promise<T> {
  const controller = new AbortController();
  const slowVision =
    path.startsWith('/vision/scan') ||
    path.startsWith('/vision/objects/select');
  const timer = setTimeout(
    () => controller.abort(),
    slowVision ? 120000 : 45000,
  );

  try {
    const res = await fetch(`${API_ORIGIN}${path}`, {
      ...options,
      signal: controller.signal,
      headers: {
        Accept: 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...options.headers,
      },
    });
    const body = await res.json().catch(cause => {
      if (controller.signal.aborted) throw cause;
      return null;
    });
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
