import type { Asset } from 'react-native-image-picker';
import { ApiError, json, request } from '@/api/client';
import type {
  Box,
  Flashcard,
  FlashcardPage,
  ReviewCard,
  ScanResult,
  SubmitReviewResponse,
  User,
  UserPreferences,
  UserPreferencesResponse,
} from '@/api/contracts';
import { getLocale } from '@/i18n';
import { prepareCardImage, validateImageAsset } from '@/services/images/prepareCardImage';

export type UpdatePreferencesPayload = Partial<UserPreferences>;
export type DeleteAccountResponse = { message: string };
export type FlashcardFilter = 'all' | 'new' | 'reviewed';
export type ListFlashcardsOptions = { q?: string; filter?: FlashcardFilter };
export type DeleteFlashcardResponse = { deleted: boolean; user_flashcard_id: string };
export type CardImage = {
  image_url: string | null;
  has_image: boolean;
  image_style?: 'photo' | 'sticker';
};

const cardPath = (id: string, suffix = '') => `/flashcards/${encodeURIComponent(id)}${suffix}`;

export const authenticate = (
  mode: 'login' | 'register',
  username: string,
  password: string,
  name: string,
  email?: string,
) =>
  request<{ access_token: string }>(
    `/auth/${mode}`,
    json({
      username: username.trim().toLowerCase(),
      password,
      ...(mode === 'register' && {
        display_name: name.trim() || null,
        email: email?.trim().toLowerCase() || null,
      }),
    }),
  );

export const authenticateGoogle = (idToken: string) =>
  request<{ access_token: string }>('/auth/google', json({ id_token: idToken }));

export const linkGoogle = (token: string, idToken: string) =>
  request<{ message: string }>('/auth/google/link', json({ id_token: idToken }), token);

export const getMe = (token: string) => request<User>('/auth/me', {}, token);

export const updatePreferences = (token: string, payload: UpdatePreferencesPayload) =>
  request<UserPreferencesResponse>('/users/me/preferences', json(payload, 'PATCH'), token);

export const deleteAccount = (token: string) =>
  request<DeleteAccountResponse>('/users/me', { method: 'DELETE' }, token);

export function listFlashcards(token: string, offset = 0, options?: ListFlashcardsOptions) {
  const q = options?.q?.trim();
  const filter = options?.filter;
  let path = `/flashcards/page?limit=30&offset=${offset}`;
  if (q) path += `&q=${encodeURIComponent(q)}`;
  if (filter && filter !== 'all') path += `&filter=${filter}`;
  return request<FlashcardPage>(path, {}, token);
}

export function confirmFlashcard(token: string, draft: ScanResult) {
  if (!draft.keyword) {
    throw new ApiError(
      getLocale() === 'en'
        ? 'Draft card is missing a keyword to save.'
        : 'Thẻ nháp thiếu từ khóa để lưu.',
      0,
    );
  }
  return request<Flashcard>('/flashcards/confirm', json({ keyword: draft.keyword }), token);
}

export const deleteFlashcard = (token: string, id: string) =>
  request<DeleteFlashcardResponse>(cardPath(id), { method: 'DELETE' }, token);

export const getCardAudio = (token: string, id: string) =>
  request<{ audio_base64: string }>(cardPath(id, '/audio'), {}, token);

export const getCardImage = (token: string, id: string) =>
  request<CardImage>(cardPath(id, '/image'), {}, token);

export const deleteCardImage = (token: string, id: string) =>
  request<CardImage>(cardPath(id, '/image'), { method: 'DELETE' }, token);

export async function uploadCardImage(
  token: string,
  id: string,
  asset: Asset,
  crop?: Box | null,
  style: 'photo' | 'sticker' = 'sticker',
) {
  const err = validateImageAsset(asset);
  if (err) {
    throw new ApiError(
      err.code === 'missing_uri'
        ? getLocale() === 'en'
          ? 'Photo is no longer on this device. Please choose it again.'
          : 'Không còn ảnh trên thiết bị. Hãy chọn lại ảnh.'
        : err.message,
      0,
    );
  }
  const prepared = await prepareCardImage(asset, crop);
  try {
    const form = new FormData();
    form.append('style', style);
    form.append('file', {
      uri: prepared.asset.uri,
      type: prepared.asset.type || 'image/jpeg',
      name: prepared.asset.fileName || 'card.jpg',
    } as unknown as Blob);
    if (prepared.crop) form.append('crop', JSON.stringify(prepared.crop));
    return await request<CardImage>(cardPath(id, '/image'), { method: 'PUT', body: form }, token);
  } finally {
    await prepared.cleanup();
  }
}

export const reviewToday = (token: string) => request<ReviewCard[]>('/review/today', {}, token);

export const gradeReview = (token: string, id: string, quality: number, reviewId: string) =>
  request<SubmitReviewResponse>(
    `/review/${encodeURIComponent(id)}`,
    json({ quality, review_id: reviewId }),
    token,
  );

export function scanImage(token: string | null, asset: Asset) {
  const err = validateImageAsset(asset);
  if (err) throw new ApiError(err.message, 0);
  const form = new FormData();
  form.append('file', {
    uri: asset.uri,
    type: asset.type === 'image/png' ? 'image/png' : 'image/jpeg',
    name: asset.fileName ?? 'scan.jpg',
  } as unknown as Blob);
  return request<ScanResult>(
    token ? '/vision/scan' : '/vision/scan/guest',
    { method: 'POST', body: form },
    token ?? undefined,
  );
}

export const selectScanObject = (token: string | null, selectionToken: string) =>
  request<ScanResult>(
    token ? '/vision/objects/select' : '/vision/objects/select/guest',
    json({ selection_token: selectionToken }),
    token ?? undefined,
  );
