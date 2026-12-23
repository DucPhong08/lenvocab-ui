import { ApiError } from '@/api/client';

/** Cấu hình SWR cho dữ liệu riêng của một màn: không tự thử lại, gặp 401 thì báo hết phiên. */
export const swrConfig = (onUnauthorized: () => Promise<void>) => ({
  shouldRetryOnError: false,
  onError: (err: unknown) => {
    if (err instanceof ApiError && err.status === 401) onUnauthorized().catch(() => {});
  },
});
