import RNFS from 'react-native-fs';
import type { Flashcard, ReviewCard, User } from '@/api/contracts';
import { pickText } from '@/i18n';
import { createSlotStore } from './slotStore';

/** Một lượt chấm điểm chờ gửi. Có `error` nghĩa là máy chủ từ chối và lượt này không tự gửi lại. */
export type ReviewAttempt = {
  cardId: string; // thẻ được chấm
  reviewId: string; // mã của lượt chấm, chống tính hai lần
  quality: number; // mức nhớ, từ 0 đến 5
  createdAt: string;
  term?: string; // tên từ, để hiện ở màn đồng bộ
  error?: string;
};
/** Bản chụp dữ liệu học, dùng khi mất mạng. */
export type LearningSnapshot = {
  user: User;
  cards: Flashcard[];
  due: ReviewCard[];
  total: number; // tổng số thẻ trên máy chủ
  savedAt: string;
};
/** Nội dung lưu trên máy của một phiên đăng nhập (`sessionKey`). */
export type OfflineData = {
  version: 1;
  sessionKey: string;
  revision: number; // tăng mỗi lần ghi, để biết bản nào mới hơn
  userId?: string; // chủ của dữ liệu
  snapshot: LearningSnapshot | null; // null là chưa lưu lần nào
  queue: ReviewAttempt[]; // các lượt chấm chờ gửi
};

/** Số lượt ôn tối đa được chờ gửi. */
export const MAX_PENDING_REVIEWS = 500;
/** Số thẻ tối đa lưu trên máy. */
const MAX_CACHED_CARDS = 2000;
// Các phiên đã đăng xuất. Chặn phản hồi mạng đến muộn ghi lại dữ liệu vừa xóa.
const closed = new Set<string>();
/** Mẫu UUID v4, dùng để kiểm tra mã phiên. */
const KEY_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
// Các trường chữ mà thẻ hợp lệ bắt buộc phải có.
const CARD_STR_FIELDS = [
  'user_flashcard_id',
  'keyword',
  'meaning_vi',
  'example_1',
  'example_2',
  'next_review_date',
] as const;
// Các trường của thẻ được phép ghi xuống máy.
const CARD_COPY_FIELDS = [
  ...CARD_STR_FIELDS,
  'global_flashcard_id',
  'pronunciation',
  'related_words',
  'status',
  'interval',
  'repetitions',
  'efactor',
  'image_style',
] as const;

/** Có phải object thường không, loại null và mảng. */
const isRecord = (val: unknown): val is Record<string, unknown> =>
  typeof val === 'object' && val !== null && !Array.isArray(val);

/** Chỉ giữ các trường có tên trong `keys`. */
const pick = <T extends object, K extends keyof T>(obj: T, keys: readonly K[]): Pick<T, K> =>
  Object.fromEntries(keys.filter(k => k in obj).map(k => [k, obj[k]])) as Pick<T, K>;

/** Thư mục chứa dữ liệu học offline. */
const offlineDir = () => `${RNFS.DocumentDirectoryPath}/lenvocab-offline`;

/** Hai file ghi luân phiên của một phiên. Ném lỗi nếu key không phải UUID, vì key trở thành tên file. */
function slots(key: string) {
  if (!KEY_RE.test(key)) {
    throw new Error(
      pickText('Invalid local storage session.', 'Phiên lưu trên máy không hợp lệ.'),
    );
  }
  const dir = offlineDir();
  return [0, 1].map(slot => `${dir}/${key}.${slot}.json`);
}

// Các hàm valid* kiểm tra dữ liệu đọc từ máy, vì file có thể hỏng hoặc sai định dạng.
const validCard = (val: unknown) =>
  isRecord(val) &&
  CARD_STR_FIELDS.every(f => typeof val[f] === 'string') &&
  Array.isArray(val.related_words) &&
  val.related_words.every(x => typeof x === 'string') &&
  (['interval', 'repetitions', 'efactor'] as const).every(
    f => typeof val[f] === 'number' && Number.isFinite(val[f]),
  );

/** Một lượt chờ có đúng định dạng không. */
const validQueueItem = (it: unknown) =>
  isRecord(it) &&
  typeof it.cardId === 'string' &&
  typeof it.reviewId === 'string' &&
  typeof it.createdAt === 'string' &&
  Number.isInteger(it.quality) &&
  (it.quality as number) >= 0 &&
  (it.quality as number) <= 5 &&
  (it.error === undefined || typeof it.error === 'string') &&
  (it.term === undefined || typeof it.term === 'string');

/** Bản lưu dữ liệu học có đúng định dạng không. */
const validSnapshot = (s: unknown) =>
  isRecord(s) &&
  isRecord(s.user) &&
  typeof s.user.id === 'string' &&
  isRecord(s.user.preferences) &&
  typeof s.savedAt === 'string' &&
  typeof s.total === 'number' &&
  Number.isFinite(s.total) &&
  s.total >= 0 &&
  Array.isArray(s.cards) &&
  s.cards.length <= MAX_CACHED_CARDS &&
  s.cards.every(validCard) &&
  Array.isArray(s.due) &&
  s.due.length <= MAX_CACHED_CARDS &&
  s.due.every(validCard);

/** Bản ghi có hợp lệ và đúng phiên `key` không. */
function valid(val: unknown, key: string): val is OfflineData {
  return (
    isRecord(val) &&
    val.version === 1 &&
    val.sessionKey === key &&
    (val.userId === undefined || typeof val.userId === 'string') &&
    Number.isSafeInteger(val.revision) &&
    (val.revision as number) >= 0 &&
    Array.isArray(val.queue) &&
    val.queue.length <= MAX_PENDING_REVIEWS &&
    val.queue.every(validQueueItem) &&
    new Set(val.queue.map(it => it.reviewId)).size === val.queue.length &&
    (val.snapshot === null || validSnapshot(val.snapshot))
  );
}

/** Bỏ ảnh và âm thanh, chỉ lưu chữ. */
const textOnly = <T extends Flashcard | ReviewCard>(card: T): T =>
  ({
    ...pick(card as Record<string, unknown>, CARD_COPY_FIELDS),
    audio_base64: null,
    image_url: null,
    has_image: false,
  }) as unknown as T;

/** Lọc dữ liệu trước khi ghi: chỉ giữ các trường cho phép, bỏ email, ảnh, âm thanh và thẻ vượt giới hạn. */
function sanitize(data: OfflineData): OfflineData {
  const queue = data.queue.map(it =>
    pick(it, ['cardId', 'reviewId', 'quality', 'createdAt', 'error', 'term']),
  );
  const snap = data.snapshot;
  // Chưa có bản lưu thì chỉ cần lọc hàng đợi.
  if (!snap) return { ...data, ...(data.userId ? { userId: data.userId } : {}), queue };
  const u = snap.user;
  return {
    ...data,
    userId: u.id,
    queue,
    snapshot: {
      ...snap,
      user: {
        ...pick(u, [
          'id',
          'username',
          'display_name',
          'account_tier',
          'plus_trial_started_at',
          'plus_trial_expires_at',
          'plus_trial_eligible',
          'is_active',
          'daily_quota_left',
          'google_linked',
        ]),
        email: null,
        scan_settings:
          u.scan_settings &&
          pick(u.scan_settings, [
            'max_detected_objects',
            'max_allowed_objects',
            'confidence_threshold',
          ]),
        preference_limits:
          u.preference_limits &&
          pick(u.preference_limits, [
            'allowed_voices',
            'allowed_speeds',
            'allow_neural_voice',
            'max_daily_review_goal',
            'effective_daily_review_goal',
          ]),
        preferences: pick(u.preferences, [
          'preferred_voice_id',
          'voice_speed',
          'daily_review_goal',
          'target_language',
          'animations_enabled',
          'sound_effects_enabled',
          'max_detected_objects',
        ]),
      },
      cards: snap.cards.slice(0, MAX_CACHED_CARDS).map(textOnly),
      due: snap.due.slice(0, MAX_CACHED_CARDS).map(textOnly),
    },
  };
}

/** Lỗi khi ghi vào phiên đã đăng xuất. */
const closedError = () =>
  new Error(pickText('Local storage session is closed.', 'Phiên lưu trên máy đã đóng.'));

// Kho lưu dữ liệu học. File hỏng thì bỏ qua, phiên đã đóng thì không cho ghi.
const store = createSlotStore<OfflineData>({
  directory: offlineDir,
  slots,
  maxReadBytes: 8_000_000,
  validate: valid,
  ignoreReadError: true,
  beforeWrite: key => {
    if (closed.has(key)) throw closedError();
  },
});

/** Đọc bản mới nhất, trả null nếu chưa có hoặc phiên đã đóng. */
function read(key: string): Promise<OfflineData | null> {
  // Chỉ gọi để kiểm tra key.
  slots(key);
  if (closed.has(key)) return Promise.resolve(null);
  return store.readLatest(key);
}

/** Đọc dữ liệu học của phiên, sau khi lần ghi đang chạy đã xong. */
export async function loadLearning(key: string) {
  await store.waitIdle(key);
  return read(key);
}

/**
 * Đọc, sửa rồi ghi dữ liệu học trong một bước, trả về bản vừa ghi.
 * `change` nhận bản hiện tại và trả bản mới. Ném lỗi nếu phiên đã đóng hoặc dữ liệu không hợp lệ.
 */
export function updateLearning(
  key: string,
  change: (data: OfflineData) => OfflineData,
): Promise<OfflineData> {
  return store.enqueue(key, async () => {
    slots(key);
    if (closed.has(key)) throw closedError();
    const prev: OfflineData = (await read(key)) ?? {
      version: 1,
      sessionKey: key,
      revision: 0,
      snapshot: null,
      queue: [],
    };
    const next = sanitize({
      ...change(prev),
      version: 1,
      sessionKey: key,
      revision: prev.revision + 1,
    });
    if (!valid(next, key)) {
      throw new Error(
        pickText('Cannot save invalid learning data.', 'Không thể lưu dữ liệu học không hợp lệ.'),
      );
    }
    await store.writeSlot(key, next);
    return next;
  });
}

/** Xóa dữ liệu học của phiên khi đăng xuất. Phiên này không ghi lại được nữa. */
export function clearLearning(key: string) {
  // Đóng trước khi xóa, để lần ghi đang xếp hàng không tạo lại file.
  closed.add(key);
  return store.enqueue(key, async () => {
    for (const path of slots(key)) {
      if (await RNFS.exists(path)) await RNFS.unlink(path);
    }
  });
}
