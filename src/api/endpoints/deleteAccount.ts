import { request } from '@/api/client/request';

export type DeleteAccountResponse = {
  message: string;
};

export const deleteAccount = (token: string) =>
  request<DeleteAccountResponse>(
    '/users/me',
    { method: 'DELETE' },
    token,
  );
