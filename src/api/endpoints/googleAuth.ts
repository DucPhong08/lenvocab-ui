import { json } from '@/api/client/json';
import { request } from '@/api/client/request';

export type GoogleAuthResponse = {
  access_token: string;
  token_type?: string;
  // Optional until the corresponding backend update has been deployed.
  is_new_user?: boolean;
};

export const authenticateGoogle = (idToken: string) =>
  request<GoogleAuthResponse>(
    '/auth/google',
    json({ id_token: idToken }),
  );

export const linkGoogle = (token: string, idToken: string) =>
  request<{ message: string }>(
    '/auth/google/link',
    json({ id_token: idToken }),
    token,
  );
