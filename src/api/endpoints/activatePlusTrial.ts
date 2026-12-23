import type { User } from '@/api/contracts';
import { json, request } from '@/api/client';

export const activatePlusTrial = (token: string) =>
  request<User>('/users/me/plus-trial', json({}), token);
