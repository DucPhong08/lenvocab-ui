import type { User } from '@/api/contracts';
import { json } from '@/api/client/json';
import { request } from '@/api/client/request';

export const activatePlusTrial = (token: string) =>
  request<User>('/users/me/plus-trial', json({}), token);
