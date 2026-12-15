import { getLocale } from '@/i18n';

export const errorMessage = (
  error: unknown,
  fallback = getLocale() === 'en' ? 'Please try again.' : 'Vui lòng thử lại.',
) => (error instanceof Error ? error.message : fallback);

export const createId = () =>
  'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, ch => {
    const val = Math.floor(Math.random() * 16);
    return (ch === 'x' ? val : 8 + (val % 4)).toString(16);
  });

const B64 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';

function decodeBase64UrlUtf8(seg: string): string | null {
  const norm = seg.replace(/-/g, '+').replace(/_/g, '/');
  if (norm.length % 4 === 1) return null;
  const pad = norm.padEnd(Math.ceil(norm.length / 4) * 4, '=');
  const bytes: number[] = [];
  for (let i = 0; i < pad.length; i += 4) {
    const [c0, c1, c2, c3] = [0, 1, 2, 3].map(k =>
      pad[i + k] === '=' ? 0 : B64.indexOf(pad[i + k]),
    );
    if (c0 < 0 || c1 < 0 || c2 < 0 || c3 < 0) return null;
    const n = c0 * 262144 + c1 * 4096 + c2 * 64 + c3;
    bytes.push(Math.floor(n / 65536) % 256);
    if (pad[i + 2] !== '=') bytes.push(Math.floor(n / 256) % 256);
    if (pad[i + 3] !== '=') bytes.push(n % 256);
  }
  try {
    return decodeURIComponent(bytes.map(b => `%${b.toString(16).padStart(2, '0')}`).join(''));
  } catch {
    return null;
  }
}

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
