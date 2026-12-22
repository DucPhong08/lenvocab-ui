// Kiểu dữ liệu trao đổi với backend LensVocab. Tên trường giữ snake_case đúng như JSON,
// nên khi backend đổi schema thì phải sửa theo ở đây.
export type UserPreferences = {
  preferred_voice_id: string;
  voice_speed: number;
  daily_review_goal: number;
  animations_enabled?: boolean;
  sound_effects_enabled?: boolean;
  target_language: string;
  max_detected_objects: number;
};

export type AccountTier = 'FREE' | 'PREMIUM';
export type FlashcardStatus = 'DRAFT' | 'CONFIRMED';
/** Kết quả quét. Chỉ trạng thái OK mới dùng `bounding_box` để cắt ảnh lúc lưu thẻ. */
export type ScanStatus = 'OK' | 'FALLBACK' | 'AI_COULD_NOT_RECOGNIZE';
export type ScanSource = 'redis' | 'mongodb' | 'bedrock';

export type ScanSettings = {
  max_detected_objects: number;
  max_allowed_objects: number;
  confidence_threshold: number;
};

export type PreferenceLimits = {
  allowed_voices: string[];
  allowed_speeds: number[];
  allow_neural_voice: boolean;
  max_daily_review_goal: number;
  effective_daily_review_goal?: number;
};

export type UserPreferencesResponse = PreferenceLimits & {
  preferences: UserPreferences;
  account_tier: AccountTier;
  scan_settings?: ScanSettings;
};

export type User = {
  id: string;
  username?: string | null;
  email: string | null;
  google_linked?: boolean;
  display_name: string | null;
  account_tier: AccountTier;
  daily_quota_left: number;
  is_active: boolean;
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
  confidence: number;
  bounding_box: Box | null;
  categories: string[];
  aliases: string[];
  parents: string[];
};

export type ScanResult = {
  selected_object_id?: string | null;
  status: ScanStatus;
  keyword: string | null;
  pronunciation: string | null;
  meaning_vi: string | null;
  example_1: string | null;
  example_2: string | null;
  related_words: string[];
  aliases: string[];
  categories: string[];
  parents: string[];
  audio_base64: string | null;
  confidence: number;
  detected_objects: DetectedObject[];
  bounding_box: Box | null;
  source: ScanSource | null;
  is_draft: boolean;
  message: string | null;
};

export type Flashcard = {
  user_flashcard_id: string;
  image_url?: string | null;
  image_style?: 'photo' | 'sticker';
  has_image?: boolean;
  global_flashcard_id: string;
  keyword: string;
  pronunciation: string | null;
  meaning_vi: string;
  example_1: string;
  example_2: string;
  related_words: string[];
  audio_base64: string | null;
  status: FlashcardStatus;
  interval: number;
  repetitions: number;
  efactor: number;
  next_review_date: string;
};

/** Một trang thẻ. `next_offset` là null khi đã hết. */
export type FlashcardPage = {
  items: Flashcard[];
  total: number;
  next_offset: number | null;
};

export type ReviewCard = Omit<Flashcard, 'global_flashcard_id' | 'status'>;

export type SubmitReviewResponse = {
  user_flashcard_id: string;
  interval_after: number;
  repetitions_after: number;
  efactor_after: number;
  next_review_date: string;
  message: string;
};
