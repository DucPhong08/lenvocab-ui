import vocabulary from '../../assets/data/vocab-core.json';
import sampleAudio from '../../assets/data/vocab-audio.json';
import topics from '../../assets/data/topics.json';
import type { Flashcard, ScanResult, WordSet } from '@/api/contracts';
import { getLocale, type Language, t } from '@/i18n';

/** Từ vựng ở dạng chung cho mọi màn hình. Từ mẫu, thẻ đã lưu và kết quả quét đều đổi về kiểu này. */
export type Word = {
  id: string;
  term: string;
  ipa: string;
  type: string;
  meaning: string;
  example: string;
  example2?: string;
  translation?: string; // bản dịch câu ví dụ, chỉ từ mẫu có
  note: string; // mẹo ghi nhớ hoặc từ liên quan
  level: string; // trình độ (A1, A2...) hoặc nhãn như "Đã lưu"
  scene: string; // id chủ đề mẫu
  audio?: string | null; // âm thanh base64, null thì phải tải theo thẻ
  imageUrl?: string | null;
  imageStyle?: 'photo' | 'sticker';
  hasImage?: boolean;
  // Từ đây trở xuống chỉ có ở thẻ đã lưu. Bốn trường cuối là lịch ôn theo SM-2.
  userFlashcardId?: string;
  interval?: number;
  repetitions?: number;
  efactor?: number;
  nextReviewDate?: string;
};

/** Một chủ đề mẫu, ví dụ bàn học hoặc nhà bếp, kèm các từ thuộc chủ đề. */
type Scene = {
  id: string;
  title: string;
  subtitle: string;
  image: string;
  category: string;
  words: Word[];
};

/** Âm thanh của từ mẫu, tra theo id từ. */
const audioById: Record<string, string> = sampleAudio;

/** Toàn bộ từ mẫu đóng gói trong app, dùng được khi không có mạng. */
export const allWords: Word[] = vocabulary.words.map(word => ({
  ...word,
  audio: audioById[word.id] ?? null,
}));

/** Dịch tên chủ đề sang `locale`, thiếu bản dịch thì giữ chữ gốc. */
function localizeScene(scene: Scene, locale: Language): Scene {
  /** Tìm bản dịch của một trường, ví dụ scenes.desk.title. */
  function label(field: 'title' | 'subtitle' | 'category') {
    const key = `scenes.${scene.id}.${field}`;
    const value = t(key, undefined, locale);
    // t() trả lại chính key khi không tìm thấy bản dịch.
    return value === key ? scene[field] : value;
  }
  return {
    ...scene,
    title: label('title'),
    subtitle: label('subtitle'),
    category: label('category'),
  };
}

/** Ghép từng chủ đề với các từ thuộc chủ đề đó. */
function getScenes(locale: Language = getLocale()): Scene[] {
  return topics.map(topic =>
    localizeScene(
      { ...topic, words: allWords.filter(word => word.scene === topic.id) },
      locale,
    ),
  );
}

/** Danh sách chủ đề mẫu bằng tiếng Việt. Cần đúng ngôn ngữ đang dùng thì gọi getScene. */
export const scenes: Scene[] = getScenes('vi');

/** Lấy một chủ đề theo id, đã dịch. Id lạ thì trả về chủ đề đầu tiên. */
export const getScene = (id: string, locale: Language = getLocale()): Scene => {
  const scene = scenes.find(item => item.id === id) ?? scenes[0];
  return localizeScene(scene, locale);
};

const READY_SET_PREFIX = 'scene:'; // đầu id của bộ từ tạo sẵn, để phân biệt với bộ của người dùng

/** Các bộ từ tạo sẵn, mỗi chủ đề mẫu là một bộ. Có sẵn trong app nên không cần tải từ máy chủ. */
export const getReadySets = (locale: Language = getLocale()): WordSet[] =>
  getScenes(locale).map(scene => ({
    id: READY_SET_PREFIX + scene.id,
    name: scene.title,
    card_ids: scene.words.map(word => word.id),
  }));

/** Lấy các từ của một bộ tạo sẵn, trả undefined nếu là bộ của người dùng. */
export const getReadySetWords = (id?: string) =>
  id?.startsWith(READY_SET_PREFIX)
    ? allWords.filter(word => word.scene === id.slice(READY_SET_PREFIX.length))
    : undefined;

/** Lấy từ mẫu theo id. Id lạ thì trả về từ đầu tiên, không trả undefined. */
export const getWord = (id: string) =>
  allWords.find(word => word.id === id) ?? allWords[0];

/** Số từ tối đa trong một lượt học. */
export const SESSION_SIZE = 10;

// Hai mức chấm là đủ: với SM-2, mức 3 và 5 cho cùng khoảng ôn ở hai lần đầu nên người học khó phân biệt.
export const memoryLevels = [
  { label: 'forgot', quality: 1 },
  { label: 'remembered', quality: 4 },
] as const;

// Số ngày tới lần ôn sau, cùng công thức với backend `sm2_service.compute_sm2`.
export function nextInterval(
  { interval = 1, repetitions = 0, efactor = 2.5 }: Pick<Word, 'interval' | 'repetitions' | 'efactor'>,
  quality: number,
) {
  // Quên thì ngày mai ôn lại.
  if (quality < 3) return 1;
  // Nhớ càng tốt thì efactor càng tăng, thấp nhất là 1.3.
  const delta = 5 - quality;
  const ef = Math.max(1.3, Number((efactor + 0.1 - delta * (0.08 + delta * 0.02)).toFixed(4)));
  // Nhớ lần đầu: 1 ngày. Lần thứ hai: 6 ngày. Từ lần ba: khoảng cũ nhân với efactor.
  const reps = repetitions + 1;
  if (reps <= 2) return reps === 1 ? 1 : 6;
  // Python round() làm tròn .5 về số chẵn, Math.round thì luôn làm tròn lên.
  const raw = interval * ef;
  const up = Math.round(raw);
  return raw % 1 === 0.5 && up % 2 ? up - 1 : up;
}

/**
 * Từ này đã có trong kho chưa.
 * Từ vừa quét chưa có id thẻ nên phải so theo keyword, không phân biệt hoa thường.
 */
export function isWordSaved(
  id: string,
  {
    saved,
    cards,
    scanResult,
  }: {
    saved: string[];
    cards: Flashcard[];
    scanResult: ScanResult | null;
  },
) {
  return (
    saved.includes(id) ||
    !!(
      scanResult &&
      id.startsWith('scan:') &&
      cards.some(
        card =>
          card.keyword.toLowerCase() === scanResult.keyword?.toLowerCase(),
      )
    )
  );
}
