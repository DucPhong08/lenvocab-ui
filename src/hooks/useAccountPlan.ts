import { useEffect, useState } from 'react';
import type { User } from '@/api/contracts';

export function useAccountPlan(user: User | null) {
  const expiry = user?.plus_trial_expires_at
    ? Date.parse(user.plus_trial_expires_at)
    : null;
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    setNow(Date.now());
    if (!expiry || expiry <= Date.now()) return;
    const timer = setInterval(() => setNow(Date.now()), 60000);
    return () => clearInterval(timer);
  }, [expiry]);
  const used = Boolean(
    user?.plus_trial_started_at || user?.plus_trial_expires_at,
  );
  const expired = Boolean(used && expiry !== null && expiry <= now);
  const isPlus = user?.account_tier === 'PREMIUM' && !expired;
  return { expiry, used, expired, isPlus, tier: isPlus ? 'PREMIUM' : 'FREE' };
}
