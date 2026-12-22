import { pickText } from '@/i18n';

/** Lấy câu báo lỗi từ một lỗi bất kỳ. Không phải Error thì trả `fallback`. */
export const errorMessage = (
  error: unknown,
  fallback = pickText('Please try again.', 'Vui lòng thử lại.'),
) => (error instanceof Error ? error.message : fallback);

/**
 * Tạo UUID v4 cho lượt ôn và phiên lưu trên máy.
 * NOTE: dùng Math.random nên không được dùng làm khóa bí mật.
 */
export const createId = () =>
  'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, ch => {
    const val = Math.floor(Math.random() * 16);
    return (ch === 'x' ? val : 8 + (val % 4)).toString(16);
  });

/** Bảng ký tự base64, vị trí của ký tự là giá trị của nó. */
const B64 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';

/** Giải mã base64url thành chữ UTF-8, trả null nếu sai định dạng. */
function decodeBase64UrlUtf8(seg: string): string | null {
  const norm = seg.replace(/-/g, '+').replace(/_/g, '/');
  if (norm.length % 4 === 1) return null;
  const pad = norm.padEnd(Math.ceil(norm.length / 4) * 4, '=');
  const bytes: number[] = [];
  for (let i = 0; i < pad.length; i += 4) {
    // Cứ 4 ký tự base64 (mỗi ký tự 6 bit) ghép lại thành 3 byte.
    const [c0, c1, c2, c3] = [0, 1, 2, 3].map(k =>
      pad[i + k] === '=' ? 0 : B64.indexOf(pad[i + k]),
    );
    if (c0 < 0 || c1 < 0 || c2 < 0 || c3 < 0) return null;
    const n = ((c0 * 64 + c1) * 64 + c2) * 64 + c3;
    bytes.push(Math.floor(n / 65536));
    if (pad[i + 2] !== '=') bytes.push(Math.floor(n / 256) % 256);
    if (pad[i + 3] !== '=') bytes.push(n % 256);
  }
  try {
    return decodeURIComponent(bytes.map(b => `%${b.toString(16).padStart(2, '0')}`).join(''));
  } catch {
    return null;
  }
}

/**
 * Đọc `sub` (id người dùng) trong JWT, trả null nếu token không hợp lệ.
 * Không kiểm tra chữ ký, nên chỉ dùng để biết dữ liệu trên máy là của ai, không dùng để phân quyền.
 */
export function decodeJwtSub(token: string | null | undefined): string | null {
  const parts = token?.split('.');
  if (parts?.length !== 3 || !parts[1]) return null;
  const text = decodeBase64UrlUtf8(parts[1]);
  if (!text) return null;
  try {
    const data: unknown = JSON.parse(text);
    const sub = typeof data === 'object' && data !== null && 'sub' in data ? data.sub : null;
    return typeof sub === 'string' && sub.trim() ? sub : null;
  } catch {
    return null;
  }
}
