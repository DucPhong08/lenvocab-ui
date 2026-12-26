import type { Asset } from 'react-native-image-picker';
import { ApiError, json, request } from '@/api/client';
import type {
  AdminStats,
  Box,
  Flashcard,
  FlashcardPage,
  ReviewCard,
  ReviewSummary,
  ScanResult,
  SubmitReviewResponse,
  SystemSettings,
  User,
  UserPreferences,
  UserPreferencesResponse,
  WordSet,
} from '@/api/contracts';
import { pickText } from '@/i18n';
import { prepareCardImage, validateImageAsset } from '@/services/images/prepareCardImage';

/** Bộ lọc kho từ: tất cả, chưa ôn lần nào, đã ôn. */
export type FlashcardFilter = 'all' | 'new' | 'reviewed';
/** Điều kiện tìm khi lấy danh sách thẻ. */
type ListFlashcardsOptions = {
  q?: string;
  filter?: FlashcardFilter;
  wordSetId?: string; // chỉ lấy thẻ của một bộ từ
  limit?: number; // số thẻ mỗi trang, tối đa 100
};
/** Thông tin ảnh của một thẻ. */
export type CardImage = {
  image_url: string | null;
  has_image: boolean;
  image_style?: 'photo' | 'sticker';
};

/** Đường dẫn API của một thẻ. Id được mã hóa để ký tự lạ không làm hỏng URL. */
const cardPath = (id: string, suffix = '') => `/flashcards/${encodeURIComponent(id)}${suffix}`;

/**
 * Đăng nhập hoặc đăng ký, trả về access_token.
 * Username và email được đưa về chữ thường. `name` và `email` chỉ gửi khi đăng ký.
 */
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

/** Kết quả xin mã OTP. `demo_otp` chỉ có khi máy chủ chạy chế độ demo, chưa cấu hình gửi email. */
export type ForgotPasswordResult = { message: string; expires_in: number; demo_otp?: string | null };

/** Xin mã OTP 6 số gửi về email đã gắn với tài khoản. */
export const requestPasswordReset = (email: string) =>
  request<ForgotPasswordResult>('/auth/forgot-password', json({ email: email.trim().toLowerCase() }));

/** Đặt mật khẩu mới bằng mã OTP. */
export const confirmPasswordReset = (email: string, otp: string, newPassword: string) =>
  request<{ message: string }>(
    '/auth/reset-password',
    json({ email: email.trim().toLowerCase(), otp: otp.trim(), new_password: newPassword }),
  );

/** Phản hồi khi đăng nhập bằng Google. */
type GoogleAuthResponse = {
  access_token: string;
  token_type?: string;
  is_new_user?: boolean;
};

/** Đổi ID token của Google lấy access_token của app. */
export const authenticateGoogle = (idToken: string) =>
  request<GoogleAuthResponse>('/auth/google', json({ id_token: idToken }));

/** Liên kết Google vào tài khoản đang đăng nhập. */
export const linkGoogle = (token: string, idToken: string) =>
  request<{ message: string }>('/auth/google/link', json({ id_token: idToken }), token);

/** Lấy hồ sơ, cài đặt và số lượt quét còn lại của người dùng. */
export const getMe = (token: string) => request<User>('/auth/me', {}, token);

/** Trường sửa được ở hồ sơ. Truyền null để xóa giá trị. */
export type ProfileUpdateInput = { display_name?: string | null; email?: string | null };

/** Sửa tên hiển thị và email khôi phục, trả về hồ sơ mới. */
export const updateProfile = (token: string, payload: ProfileUpdateInput) =>
  request<User>('/users/me', json(payload, 'PATCH'), token);

/** Cập nhật cài đặt, chỉ cần gửi các trường muốn đổi. */
export const updatePreferences = (token: string, payload: Partial<UserPreferences>) =>
  request<UserPreferencesResponse>('/users/me/preferences', json(payload, 'PATCH'), token);

/** Xóa tài khoản trên máy chủ. Dữ liệu trên máy còn nguyên, nơi gọi phải tự signOut. */
export const deleteAccount = (token: string) =>
  request<{ message: string }>('/users/me', { method: 'DELETE' }, token);

/**
 * Lấy một trang thẻ (mặc định 30), có thể tìm theo `q`, lọc theo `filter` hoặc theo bộ từ.
 * Muốn lấy trang sau thì truyền `next_offset` của trang trước vào `offset`.
 */
export function listFlashcards(token: string, offset = 0, options?: ListFlashcardsOptions) {
  const q = options?.q?.trim();
  const filter = options?.filter;
  let path = `/flashcards/page?limit=${options?.limit ?? 30}&offset=${offset}`;
  if (q) path += `&q=${encodeURIComponent(q)}`;
  if (filter && filter !== 'all') path += `&filter=${filter}`;
  if (options?.wordSetId) path += `&word_set_id=${encodeURIComponent(options.wordSetId)}`;
  return request<FlashcardPage>(path, {}, token);
}

/** Lưu từ vừa quét thành thẻ và trả về thẻ đó. Chỉ gửi keyword, máy chủ tự lấy nội dung thẻ. */
export function confirmFlashcard(token: string, draft: ScanResult) {
  if (!draft.keyword) {
    throw new ApiError(
      pickText('Draft card is missing a keyword to save.', 'Thẻ nháp thiếu từ khóa để lưu.'),
      0,
    );
  }
  return request<Flashcard>('/flashcards/confirm', json({ keyword: draft.keyword }), token);
}

/** Xóa một thẻ khỏi tài khoản. */
export const deleteFlashcard = (token: string, id: string) =>
  request<{ deleted: boolean; user_flashcard_id: string }>(
    cardPath(id),
    { method: 'DELETE' },
    token,
  );

/** Số thẻ tối đa trong một bộ từ, bằng số thẻ tối đa của một trang nên tải cả bộ chỉ cần một lần. */
export const MAX_WORD_SET_CARDS = 100;
/** Nội dung gửi lên khi tạo hoặc sửa bộ từ. */
export type WordSetInput = Pick<WordSet, 'name' | 'card_ids'>;

/** Lấy các bộ từ của người dùng, bộ cũ nhất đứng đầu. */
export const listWordSets = (token: string) => request<WordSet[]>('/word-sets', {}, token);

/** Tạo bộ từ mới, hoặc sửa bộ có sẵn khi truyền `id`. */
export const saveWordSet = (token: string, input: WordSetInput, id?: string) =>
  id
    ? request<WordSet>(`/word-sets/${encodeURIComponent(id)}`, json(input, 'PATCH'), token)
    : request<WordSet>('/word-sets', json(input), token);

/** Xóa bộ từ. Các thẻ trong bộ vẫn còn trong kho. */
export const deleteWordSet = (token: string, id: string) =>
  request<{ deleted: boolean }>(`/word-sets/${encodeURIComponent(id)}`, { method: 'DELETE' }, token);

/** Phần cần đọc của thẻ: từ vựng, câu mẫu 1 hoặc câu mẫu 2. */
export type AudioPart = 'word' | 'example_1' | 'example_2';

/**
 * Lấy âm thanh của từ hoặc câu mẫu dưới dạng base64. Máy chủ tự tạo nếu chưa có.
 * Không có `voice` thì đọc bằng giọng mặc định.
 */
export async function getCardAudio(
  token: string,
  id: string,
  part: AudioPart = 'word',
  voice?: string,
) {
  const res = await request<{ part?: AudioPart; audio_base64: string }>(
    cardPath(id, `/audio?part=${part}${voice ? `&voice=${encodeURIComponent(voice)}` : ''}`),
    {},
    token,
  );
  // Máy chủ bản cũ bỏ qua `part` và luôn trả âm thanh của từ, không được phát hay lưu nhầm thành câu.
  if (part !== 'word' && res.part !== part) {
    throw new ApiError(
      pickText(
        'The server does not support sentence audio yet. Please update the server.',
        'Máy chủ chưa hỗ trợ đọc câu mẫu. Hãy cập nhật máy chủ rồi thử lại.',
      ),
      0,
    );
  }
  return res;
}

/** Lấy link ảnh mới của thẻ. Link ảnh có thời hạn nên phải xin lại khi ảnh tải lỗi. */
export const getCardImage = (token: string, id: string) =>
  request<CardImage>(cardPath(id, '/image'), {}, token);

/** Xóa ảnh của thẻ, giữ nguyên thẻ. */
export const deleteCardImage = (token: string, id: string) =>
  request<CardImage>(cardPath(id, '/image'), { method: 'DELETE' }, token);

/**
 * Tải ảnh lên cho một thẻ và trả về thông tin ảnh mới.
 * `crop` là khung vật thể của AI theo tỉ lệ 0 đến 1, ảnh được cắt rộng hơn khung một chút.
 * Side effect: có thể tạo file tạm khi cắt ảnh, luôn xóa sau khi gửi.
 */
export async function uploadCardImage(
  token: string,
  id: string,
  asset: Asset,
  crop?: Box | null,
) {
  const err = validateImageAsset(asset);
  if (err) {
    throw new ApiError(
      err.code === 'missing_uri'
        ? pickText(
            'Photo is no longer on this device. Please choose it again.',
            'Không còn ảnh trên thiết bị. Hãy chọn lại ảnh.',
          )
        : err.message,
      0,
    );
  }
  const prepared = await prepareCardImage(asset, crop);
  try {
    const form = photoForm(prepared.asset);
    // Cắt được trên máy thì `crop` là null, còn lại gửi vùng cắt để máy chủ tự cắt.
    if (prepared.crop) form.append('crop', JSON.stringify(prepared.crop));
    return await request<CardImage>(cardPath(id, '/image'), { method: 'PUT', body: form }, token);
  } finally {
    await prepared.cleanup();
  }
}

/** Lấy các thẻ đến hạn ôn hôm nay. */
export const reviewToday = (token: string) => request<ReviewCard[]>('/review/today', {}, token);

/** Lấy lịch ôn 7 ngày tới, vài thẻ sắp đến lượt và số từ theo mức độ ghi nhớ. */
export const getReviewSummary = (token: string) =>
  request<ReviewSummary>('/review/summary', {}, token);

/**
 * Gửi điểm nhớ (0 đến 5) của một thẻ, trả về lịch ôn mới.
 * Gửi lại cùng `reviewId` thì máy chủ không tính thêm lần nữa, nên thử lại là an toàn.
 */
export const gradeReview = (token: string, id: string, quality: number, reviewId: string) =>
  request<SubmitReviewResponse>(
    `/review/${encodeURIComponent(id)}`,
    json({ quality, review_id: reviewId }),
    token,
  );

/**
 * Gửi ảnh cho AI nhận diện. Không có token thì dùng lượt quét thử của khách.
 * Ném ApiError ngay, không gọi mạng, nếu ảnh sai định dạng hoặc quá lớn.
 */
export function scanImage(token: string | null, asset: Asset) {
  const err = validateImageAsset(asset);
  if (err) throw new ApiError(err.message, 0);
  return request<ScanResult>(
    token ? '/vision/scan' : '/vision/scan/guest',
    { method: 'POST', body: photoForm(asset) },
    token ?? undefined,
  );
}

/** Tạo form gửi một ảnh. */
function photoForm(asset: Asset) {
  const form = new FormData();
  // React Native nhận { uri, type, name } thay cho Blob nhưng kiểu TypeScript không có, nên phải ép kiểu.
  form.append('file', {
    uri: asset.uri,
    type: asset.type === 'image/png' ? 'image/png' : 'image/jpeg',
    name: asset.fileName ?? 'photo.jpg',
  } as unknown as Blob);
  return form;
}

/** Link ảnh đại diện máy chủ trả về, null là chưa có ảnh. */
type Avatar = { avatar_url: string | null };

/** Tải lên hoặc thay ảnh đại diện, trả về link ảnh mới. */
export function uploadAvatar(token: string, asset: Asset) {
  const err = validateImageAsset(asset);
  if (err) throw new ApiError(err.message, 0);
  return request<Avatar>('/users/me/avatar', { method: 'PUT', body: photoForm(asset) }, token);
}

/** Gỡ ảnh đại diện. */
export const deleteAvatar = (token: string) =>
  request<Avatar>('/users/me/avatar', { method: 'DELETE' }, token);

/** Lấy từ vựng của một vật khác trong ảnh đã quét, không cần gửi lại ảnh. */
export const selectScanObject = (token: string | null, selectionToken: string) =>
  request<ScanResult>(
    token ? '/vision/objects/select' : '/vision/objects/select/guest',
    json({ selection_token: selectionToken }),
    token ?? undefined,
  );

/** Lấy số liệu thống kê, chỉ tài khoản admin gọi được. */
export const getAdminStats = (token: string) => request<AdminStats>('/admin/stats', {}, token);

/** Lấy cấu hình hệ thống, chỉ tài khoản admin gọi được. */
export const getSystemSettings = (token: string) =>
  request<SystemSettings>('/admin/settings', {}, token);

/** Sửa cấu hình cho mọi người dùng, chỉ cần gửi các trường muốn đổi. */
export const updateSystemSettings = (token: string, payload: Partial<SystemSettings>) =>
  request<SystemSettings>('/admin/settings', json(payload, 'PATCH'), token);
