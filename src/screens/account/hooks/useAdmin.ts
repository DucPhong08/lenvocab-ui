import { useState } from 'react';
import useSWR from 'swr';
import { ApiError } from '@/api/client';
import type { SystemSettings } from '@/api/contracts';
import { getAdminStats, getSystemSettings, updateSystemSettings } from '@/api/endpoints';
import type { ScreenProps } from '@/types/screen';
import { swrConfig } from '@/utils/swrConfig';

/**
 * Hook dữ liệu màn quản trị: số liệu thống kê và cấu hình hệ thống.
 * `save` gửi các trường muốn đổi rồi sửa luôn dữ liệu đang giữ, lỗi thì ném cho nơi gọi.
 */
export function useAdmin({ token, onUnauthorized }: Pick<ScreenProps, 'token' | 'onUnauthorized'>) {
  const [saving, setSaving] = useState(false);
  const { data, error, mutate } = useSWR(
    token ? ['admin', token] : null,
    async ([, t]) => {
      const [stats, settings] = await Promise.all([getAdminStats(t), getSystemSettings(t)]);
      return { stats, settings };
    },
    swrConfig(onUnauthorized),
  );
  return {
    data,
    error,
    saving,
    reload: () => mutate().catch(() => {}),
    save: async (changes: Partial<SystemSettings>) => {
      setSaving(true);
      try {
        const settings = await updateSystemSettings(token!, changes);
        await mutate(cur => cur && { ...cur, settings }, { revalidate: false });
      } catch (err) {
        if (err instanceof ApiError && err.status === 401) return await onUnauthorized();
        throw err;
      } finally {
        setSaving(false);
      }
    },
  };
}
