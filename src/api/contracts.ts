// Kiểu dữ liệu trao đổi với backend LensVocab. Tên trường giữ snake_case đúng như JSON,
// nên khi backend đổi schema thì phải sửa theo ở đây.
export type UserPreferences = {
  preferred_voice_id: string;
  voice_speed: number; // tốc độ đọc, 1 là bình thường
  daily_review_goal: number; // số thẻ muốn ôn mỗi ngày
  animations_enabled?: boolean;
  sound_effects_enabled?: boolean;
  target_language: string; // ngôn ngữ của phần nghĩa, ví dụ 'vi'
  max_detected_objects: number; // số vật tối đa khi quét ảnh
};

/** Loại tài khoản: miễn phí hoặc trả phí. */
type AccountTier = 'FREE' | 'PREMIUM';
/** Thẻ nháp hay đã được người dùng xác nhận lưu. */
type FlashcardStatus = 'DRAFT' | 'CONFIRMED';
/** Kết quả quét. Chỉ trạng thái OK mới dùng `bounding_box` để cắt ảnh lúc lưu thẻ. */
type ScanStatus = 'OK' | 'FALLBACK' | 'AI_COULD_NOT_RECOGNIZE';
/** Nguồn của nội dung từ vựng: bộ nhớ đệm, cơ sở dữ liệu hoặc AI tạo mới. */
type ScanSource = 'redis' | 'mongodb' | 'bedrock';

/** Cài đặt nhận diện đang áp dụng, do máy chủ tính. */
export type ScanSettings = {
  max_detected_objects: number; // số vật sẽ nhận diện
  max_allowed_objects: number; // mức cao nhất được chọn
  confidence_threshold: number; // độ tin cậy tối thiểu, từ 0 đến 1
};

/** Các lựa chọn mà tài khoản được phép dùng. */
type PreferenceLimits = {
  allowed_voices: string[];
  allowed_speeds: number[];
  allow_neural_voice: boolean;
  max_daily_review_goal: number;
  effective_daily_review_goal?: number; // mục tiêu thực tế sau khi áp giới hạn
};

/** Phản hồi sau khi lưu cài đặt. */
export type UserPreferencesResponse = PreferenceLimits & {
  preferences: UserPreferences;
  account_tier: AccountTier;
  scan_settings?: ScanSettings;
};

/** Hồ sơ người dùng, lấy từ GET /auth/me. */
export type User = {
  id: string;
  username?: string | null;
  email: string | null;
  google_linked?: boolean;
  display_name: string | null;
  avatar_url?: string | null; // link ảnh đại diện có hạn, null là chưa có ảnh
  account_tier: AccountTier;
  plus_trial_started_at?: string | null;
  plus_trial_expires_at?: string | null;
  plus_trial_eligible?: boolean;
  daily_quota_left: number; // số lượt quét còn lại hôm nay
  is_active: boolean; // false là tài khoản bị khóa
  preferences: UserPreferences;
  scan_settings?: ScanSettings;
  preference_limits?: PreferenceLimits;
};

/** Vùng chữ nhật theo tỉ lệ của ảnh (0 đến 1), không phải pixel. */
export type Box = {
  left: number;
  top: number;
  width: number;
  height: number;
};

/** Một vật AI thấy trong ảnh. `selection_token` dùng để lấy từ vựng của vật đó mà không gửi lại ảnh. */
export type DetectedObject = {
  object_id?: string | null;
  selection_token?: string | null;
  keyword: string;
  confidence: number; // độ tin cậy của AI
  bounding_box: Box | null; // vị trí trong ảnh, null là không rõ
  categories: string[];
  aliases: string[];
  parents: string[];
};

/** Kết quả quét: từ của vật đang chọn, kèm danh sách mọi vật trong ảnh. */
export type ScanResult = {
  selected_object_id?: string | null;
  status: ScanStatus;
  keyword: string | null;
  pronunciation: string | null;
  meaning_vi: string | null;
  example_1: string | null;
  example_2: string | null;
  related_words: string[]; // từ liên quan
  aliases: string[];
  categories: string[];
  parents: string[];
  audio_base64: string | null; // âm thanh phát âm
  confidence: number;
  detected_objects: DetectedObject[]; // mọi vật tìm thấy trong ảnh
  bounding_box: Box | null;
  source: ScanSource | null;
  is_draft: boolean; // nội dung mới do AI tạo, chưa ai lưu thành thẻ
  message: string | null;
};

/** Một thẻ trong kho của người dùng. */
export type Flashcard = {
  user_flashcard_id: string;
  image_url?: string | null; // link có thời hạn, hết hạn phải xin lại
  image_style?: 'photo' | 'sticker'; // sticker là ảnh đã tách nền
  has_image?: boolean;
  global_flashcard_id: string; // id của nội dung từ dùng chung mọi người
  keyword: string;
  pronunciation: string | null;
  meaning_vi: string;
  example_1: string;
  example_2: string;
  related_words: string[];
  audio_base64: string | null;
  status: FlashcardStatus;
  interval: number; // số ngày giữa hai lần ôn
  repetitions: number; // số lần nhớ đúng liên tiếp
  efactor: number; // độ dễ của thẻ theo SM-2, càng cao càng lâu mới ôn lại
  next_review_date: string;
};

/** Một trang thẻ. `next_offset` là null khi đã hết. */
export type FlashcardPage = {
  items: Flashcard[];
  total: number;
  next_offset: number | null;
};

/** Thẻ đến hạn ôn, giống Flashcard nhưng máy chủ không gửi hai trường này. */
export type ReviewCard = Omit<Flashcard, 'global_flashcard_id' | 'status'>;

/** Lịch ôn mới của thẻ sau khi chấm điểm. */
export type SubmitReviewResponse = {
  user_flashcard_id: string;
  interval_after: number;
  repetitions_after: number;
  efactor_after: number;
  next_review_date: string;
  message: string;
};
