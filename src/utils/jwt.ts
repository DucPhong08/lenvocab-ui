const BASE64_CHARS =
  'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';

function decodeBase64UrlUtf8(segment: string): string | null {
  const normalized = segment.replace(/-/g, '+').replace(/_/g, '/');
  const pad = normalized.length % 4;
  if (pad === 1) return null;
  const padded = pad ? normalized + '='.repeat(4 - pad) : normalized;
  const bytes: number[] = [];
  for (let i = 0; i < padded.length; i += 4) {
    const c0 = BASE64_CHARS.indexOf(padded[i]);
    const c1 = BASE64_CHARS.indexOf(padded[i + 1]);
    const c2 = padded[i + 2] === '=' ? 0 : BASE64_CHARS.indexOf(padded[i + 2]);
    const c3 = padded[i + 3] === '=' ? 0 : BASE64_CHARS.indexOf(padded[i + 3]);
    if (c0 < 0 || c1 < 0 || c2 < 0 || c3 < 0) return null;
    const triple = c0 * 262144 + c1 * 4096 + c2 * 64 + c3;
    bytes.push(Math.floor(triple / 65536) % 256);
    if (padded[i + 2] !== '=') bytes.push(Math.floor(triple / 256) % 256);
    if (padded[i + 3] !== '=') bytes.push(triple % 256);
  }
  try {
    return decodeURIComponent(
      bytes.map(b => `%${b.toString(16).padStart(2, '0')}`).join(''),
    );
  } catch {
    return null;
  }
}

export function decodeJwtSub(token: string | null | undefined): string | null {
  if (!token) return null;
  const parts = token.split('.');
  if (parts.length !== 3 || !parts[1]) return null;
  const jsonText = decodeBase64UrlUtf8(parts[1]);
  if (!jsonText) return null;
  try {
    const payload: unknown = JSON.parse(jsonText);
    if (
      typeof payload === 'object' &&
      payload !== null &&
      'sub' in payload &&
      typeof payload.sub === 'string' &&
      payload.sub.trim()
    ) {
      return payload.sub;
    }
    return null;
  } catch {
    return null;
  }
}
