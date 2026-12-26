import { getLocale, type Language } from '@/i18n';

// Mã lỗi của backend và câu hiện cho người dùng. Thêm mã mới thì thêm ở cả bản Việt và bản Anh.
const errorMessagesVi: Record<string, string> = {
  EMAIL_NOT_REGISTERED: 'Chưa tìm thấy tài khoản gắn với email này.',
  PASSWORD_RESET_NOT_CONFIGURED: 'Tính năng khôi phục mật khẩu chưa được thiết lập trên máy chủ.',
  PASSWORD_RESET_DELIVERY_FAILED: 'Chưa gửi được email mã xác nhận. Vui lòng thử lại sau.',
  INVALID_OR_EXPIRED_OTP: 'Mã OTP không đúng hoặc đã hết hạn.',
  OTP_TOO_MANY_ATTEMPTS: 'Bạn đã nhập sai OTP quá nhiều lần. Hãy yêu cầu mã mới.',
  PLUS_TRIAL_ALREADY_USED_OR_UNAVAILABLE: 'Ưu đãi Plus đã được sử dụng hoặc không còn áp dụng cho tài khoản này.',
  STICKER_BUSY: 'Máy chủ đang tạo sticker khác. Vui lòng thử lại sau ít giây.',
  IMAGE_PROCESSING_BUSY: 'Máy chủ đang xử lý ảnh khác. Vui lòng thử lại sau ít giây.',
  OBJECT_SELECTION_EXPIRED_OR_INVALID:
    'Lượt chọn vật đã hết hạn hoặc không hợp lệ. Hãy quét lại ảnh.',
  STICKER_MODEL_NOT_CONFIGURED: 'Máy chủ chưa sẵn sàng tạo sticker. Hãy thử lại sau.',
  STICKER_MODEL_INVALID: 'Dịch vụ tạo sticker chưa sẵn sàng. Hãy thử lại sau.',
  STICKER_OBJECT_NOT_CLEAR: 'Chưa tách rõ được vật thể. Hãy thử ảnh có nền đơn giản hơn.',
  IMAGE_STORAGE_NOT_CONFIGURED: 'Tính năng lưu ảnh chưa được thiết lập trên máy chủ.',
  IMAGE_STORAGE_UNAVAILABLE: 'Chưa kết nối được kho ảnh. Vui lòng thử lại.',
  IMAGE_PIXEL_LIMIT_EXCEEDED: 'Ảnh có độ phân giải quá lớn. Hãy chọn ảnh nhỏ hơn.',
  INVALID_CROP_BOX: 'Vùng cắt ảnh không hợp lệ. Hãy chọn lại ảnh.',
  IMAGE_UPDATE_UNCERTAIN:
    'Chưa xác nhận được cập nhật ảnh. Hãy tải lại thẻ trước khi thử lại.',
  IMAGE_UPDATE_CONFLICT: 'Ảnh vừa được cập nhật ở nơi khác. Hãy tải lại thẻ.',
  IMAGE_NOT_AVAILABLE: 'Thẻ này chưa có ảnh hoặc ảnh không còn tồn tại.',
  AUDIO_NOT_AVAILABLE: 'Từ này chưa có âm thanh. Vui lòng thử lại sau.',
  AUDIO_GENERATION_FAILED: 'Chưa tạo được giọng đọc. Vui lòng thử lại sau.',
  WORD_SET_NOT_FOUND: 'Bộ từ này không còn tồn tại.',
  WORD_SET_LIMIT_REACHED: 'Bạn đã tạo tối đa 50 bộ từ. Hãy xóa bớt bộ không dùng.',
  ADMIN_REQUIRED: 'Tài khoản này không có quyền quản trị.',
  FLASHCARD_NOT_FOUND: 'Không tìm thấy thẻ từ trong tài khoản của bạn.',
  INVALID_CREDENTIALS: 'Username hoặc mật khẩu không đúng.',
  USERNAME_ALREADY_REGISTERED: 'Username này đã được sử dụng. Hãy chọn tên khác.',
  GOOGLE_AUTH_NOT_CONFIGURED: 'Đăng nhập Google chưa được thiết lập. Bạn có thể dùng username.',
  GOOGLE_AUTH_UNAVAILABLE: 'Google đang tạm gián đoạn. Vui lòng thử lại.',
  GOOGLE_TOKEN_INVALID: 'Thông tin đăng nhập Google không hợp lệ. Vui lòng thử lại.',
  GOOGLE_ACCOUNT_LINK_REQUIRED:
    'Email này đã có tài khoản. Hãy đăng nhập bằng mật khẩu rồi chọn Liên kết Google trong hồ sơ.',
  GOOGLE_ACCOUNT_ALREADY_LINKED:
    'Tài khoản Google đã được liên kết. Hãy kiểm tra lại tài khoản bạn chọn.',
  GOOGLE_ACCOUNT_CONFLICT: 'Chưa tạo được tài khoản Google. Vui lòng thử lại.',
  EMAIL_ALREADY_REGISTERED: 'Email này đã được đăng ký.',
  USER_INACTIVE: 'Tài khoản đã bị vô hiệu hóa.',
  INVALID_IMAGE_FORMAT: 'Chỉ hỗ trợ ảnh JPG hoặc PNG.',
  INVALID_IMAGE_DATA: 'Dữ liệu ảnh không hợp lệ. Hãy chọn ảnh khác.',
  FILE_EMPTY: 'Ảnh đang trống. Hãy chọn ảnh khác.',
  IMAGE_TOO_LARGE: 'Ảnh vượt quá 5 MB. Hãy chọn ảnh nhỏ hơn.',
  GUEST_SLOW_DOWN: 'Vui lòng đợi 10 giây trước khi quét tiếp.',
  GUEST_QUOTA_EXCEEDED: 'Đã hết lượt quét thử của khách hôm nay. Đăng nhập để tiếp tục.',
  GUEST_CAP_REACHED: 'Đã hết lượt quét thử của khách hôm nay. Đăng nhập để tiếp tục.',
  QUOTA_EXCEEDED: 'Bạn đã hết lượt quét hôm nay.',
  MAINTENANCE_MODE: 'Hệ thống đang bảo trì. Vui lòng thử lại sau.',
  DRAFT_EXPIRED: 'Thẻ nháp đã hết hạn. Vui lòng quét lại ảnh.',
  REDIS_CONNECTION_FAILED: 'Dịch vụ tạm thời gián đoạn. Vui lòng thử lại.',
  AWS_VISION_UNAVAILABLE: 'Dịch vụ nhận diện ảnh đang bận. Vui lòng thử lại.',
  TOO_MANY_AUTH_ATTEMPTS:
    'Bạn đã thử đăng nhập quá nhiều lần. Vui lòng đợi ít phút rồi thử lại.',
  REVIEW_ID_CONFLICT: 'Mã lượt ôn này đã được sử dụng cho thẻ khác.',
  AI_CONTENT_INVALID: 'Nội dung từ vựng AI tạo ra chưa hợp lệ. Vui lòng thử quét lại.',
  DATABASE_UNAVAILABLE: 'Cơ sở dữ liệu đang tạm gián đoạn. Vui lòng thử lại sau.',
};

// Bản tiếng Anh, cùng bộ mã lỗi với bản tiếng Việt ở trên.
const errorMessagesEn: Record<string, string> = {
  EMAIL_NOT_REGISTERED: 'No account is linked to this email address.',
  PASSWORD_RESET_NOT_CONFIGURED: 'Password recovery is not configured on the server yet.',
  PASSWORD_RESET_DELIVERY_FAILED: 'Unable to send the verification email. Please try again later.',
  INVALID_OR_EXPIRED_OTP: 'The OTP code is invalid or has expired.',
  OTP_TOO_MANY_ATTEMPTS: 'Too many incorrect OTP attempts. Please request a new code.',
  PLUS_TRIAL_ALREADY_USED_OR_UNAVAILABLE: 'The Plus trial has already been used or is unavailable for this account.',
  STICKER_BUSY: 'Server is generating another sticker. Please retry in a few seconds.',
  IMAGE_PROCESSING_BUSY: 'Server is processing another image. Please retry in a few seconds.',
  OBJECT_SELECTION_EXPIRED_OR_INVALID:
    'Object selection expired or is invalid. Please rescan the photo.',
  STICKER_MODEL_NOT_CONFIGURED: 'Sticker service is not configured on the server yet.',
  STICKER_MODEL_INVALID: 'Sticker service is temporarily unavailable. Please try again later.',
  STICKER_OBJECT_NOT_CLEAR: 'Could not isolate the object clearly. Try a simpler background.',
  IMAGE_STORAGE_NOT_CONFIGURED: 'Photo storage is not configured on the server.',
  IMAGE_STORAGE_UNAVAILABLE: 'Unable to reach photo storage. Please try again.',
  IMAGE_PIXEL_LIMIT_EXCEEDED: 'Photo resolution is too large. Please choose a smaller image.',
  INVALID_CROP_BOX: 'Invalid crop region. Please reselect the photo.',
  IMAGE_UPDATE_UNCERTAIN: 'Could not confirm photo update. Reload your cards before retrying.',
  IMAGE_UPDATE_CONFLICT: 'Photo was updated elsewhere. Please reload the card.',
  IMAGE_NOT_AVAILABLE: 'This card has no photo or the photo is no longer available.',
  AUDIO_NOT_AVAILABLE: 'Pronunciation audio is not available yet. Please try again later.',
  AUDIO_GENERATION_FAILED: 'Could not create the audio. Please try again later.',
  WORD_SET_NOT_FOUND: 'This word set no longer exists.',
  WORD_SET_LIMIT_REACHED: 'You already have 50 word sets. Delete one you no longer use.',
  ADMIN_REQUIRED: 'This account does not have admin access.',
  FLASHCARD_NOT_FOUND: 'Card not found in your account.',
  INVALID_CREDENTIALS: 'Incorrect username or password.',
  USERNAME_ALREADY_REGISTERED: 'This username is already taken. Please choose another.',
  GOOGLE_AUTH_NOT_CONFIGURED: 'Google Sign-In is not configured. Please use your username.',
  GOOGLE_AUTH_UNAVAILABLE: 'Google Sign-In is temporarily unavailable. Please try again.',
  GOOGLE_TOKEN_INVALID: 'Invalid Google sign-in token. Please try again.',
  GOOGLE_ACCOUNT_LINK_REQUIRED:
    'An account with this email already exists. Sign in with your password and link Google in Profile.',
  GOOGLE_ACCOUNT_ALREADY_LINKED:
    'This Google account is already linked. Please check the account you selected.',
  GOOGLE_ACCOUNT_CONFLICT: 'Could not create Google account. Please try again.',
  EMAIL_ALREADY_REGISTERED: 'This email address is already registered.',
  USER_INACTIVE: 'This account has been deactivated.',
  INVALID_IMAGE_FORMAT: 'Only JPG or PNG images are supported.',
  INVALID_IMAGE_DATA: 'Invalid image data. Please choose another photo.',
  FILE_EMPTY: 'The selected image is empty. Please choose another photo.',
  IMAGE_TOO_LARGE: 'Image exceeds 5 MB. Please choose a smaller photo.',
  GUEST_SLOW_DOWN: 'Please wait 10 seconds before scanning again.',
  GUEST_QUOTA_EXCEEDED: "You've used today's guest trial scans. Sign in to continue.",
  GUEST_CAP_REACHED: "You've used today's guest trial scans. Sign in to continue.",
  QUOTA_EXCEEDED: "You've reached your daily scan quota.",
  MAINTENANCE_MODE: 'System is under maintenance. Please try again later.',
  DRAFT_EXPIRED: 'Scanned draft expired. Please rescan the photo.',
  REDIS_CONNECTION_FAILED: 'Service is temporarily interrupted. Please try again.',
  AWS_VISION_UNAVAILABLE: 'Vision recognition service is busy. Please try again.',
  TOO_MANY_AUTH_ATTEMPTS: 'Too many sign-in attempts. Please wait a moment and try again.',
  REVIEW_ID_CONFLICT: 'This review ID was already used for a different card.',
  AI_CONTENT_INVALID: 'Generated AI vocabulary was invalid. Please rescan.',
  DATABASE_UNAVAILABLE: 'Database is temporarily unavailable. Please try again later.',
};

/**
 * Chọn câu báo lỗi từ mã HTTP và `detail` của backend.
 * Ưu tiên: mã lỗi đã biết, `detail.message`, câu theo mã HTTP, `detail` là câu thường, câu chung.
 */
export function getApiErrorMessage(
  status: number,
  detail: unknown,
  locale: Language = getLocale(),
) {
  const en = locale === 'en';
  const map = en ? errorMessagesEn : errorMessagesVi;
  if (typeof detail === 'string' && map[detail]) return map[detail];
  if (
    typeof detail === 'object' &&
    detail !== null &&
    'message' in detail &&
    typeof detail.message === 'string'
  ) {
    return detail.message;
  }
  if (status === 401) {
    return en
      ? 'Your session has expired. Please sign in again.'
      : 'Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.';
  }
  if (status === 413) return map.IMAGE_TOO_LARGE;
  // NOTE: 429 không kèm mã đã biết bị coi là khách hết lượt quét, kể cả khi người dùng đã đăng nhập.
  if (status === 429) return map.GUEST_QUOTA_EXCEEDED;
  // Chuỗi có dấu _ là mã lỗi chưa dịch, không hiện cho người dùng.
  if (typeof detail === 'string' && !detail.includes('_')) return detail;
  return en
    ? 'Could not complete your request. Please try again.'
    : 'Yêu cầu chưa thực hiện được. Vui lòng thử lại.';
}
