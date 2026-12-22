import type { Flashcard, ReviewCard, ScanResult } from '@/api/contracts';
import type { Word } from '@/data/vocabulary';
import { getLocale, pickText, type Language } from '@/i18n';

/** Các trường giống nhau giữa thẻ và kết quả quét. */
type BaseInput = {
  pronunciation?: string | null;
  meaning_vi?: string | null;
  example_1?: string | null;
  example_2?: string | null;
  related_words?: string[] | null;
  audio_base64?: string | null;
};

/** Phần chung khi đổi dữ liệu API thành Word. `fallbackNote` dùng khi không có từ liên quan. */
function baseWord(src: BaseInput, fallbackNote: string, locale: Language) {
  return {
    ipa: src.pronunciation ?? '',
    type: pickText('vocabulary', 'từ vựng', locale),
    meaning: src.meaning_vi ?? '',
    example: src.example_1 ?? '',
    example2: src.example_2 ?? '',
    note: src.related_words?.length
      ? `${pickText('Related words', 'Từ liên quan', locale)}: ${src.related_words.join(', ')}`
      : fallbackNote,
    // Từ của người dùng không thuộc chủ đề mẫu nào, nhưng Word bắt buộc có scene.
    scene: 'desk' as const,
    audio: src.audio_base64 ?? null,
  };
}

/** Đổi thẻ từ API thành Word để hiển thị. */
export function cardWord(card: Flashcard | ReviewCard, locale: Language = getLocale()): Word {
  return {
    id: card.user_flashcard_id,
    userFlashcardId: card.user_flashcard_id,
    imageUrl: card.image_url ?? null,
    imageStyle: card.image_style ?? 'photo',
    hasImage: card.has_image ?? !!card.image_url,
    term: card.keyword,
    ...baseWord(
      card,
      pickText('Review to remember this word.', 'Ôn lại để ghi nhớ từ này.', locale),
      locale,
    ),
    // Chỉ thẻ trong kho có trường `status`, thẻ đến hạn thì không.
    level: 'status' in card ? pickText('Saved', 'Đã lưu', locale) : pickText('Due', 'Đến hạn', locale),
    interval: card.interval,
    repetitions: card.repetitions,
    efactor: card.efactor,
    nextReviewDate: card.next_review_date,
  };
}

/**
 * Đổi kết quả quét thành Word chưa lưu.
 * Id bắt đầu bằng `scan:`, các màn hình dựa vào đó để phân biệt với thẻ đã lưu.
 */
export function scanWord(result: ScanResult, locale: Language = getLocale()): Word {
  return {
    id: `scan:${result.keyword ?? 'unknown'}`,
    term: result.keyword ?? pickText('Unrecognized', 'Chưa nhận diện', locale),
    ...baseWord(
      result,
      pickText(
        'Learn this word through context in your photo.',
        'Học từ này qua ngữ cảnh trong ảnh của bạn.',
        locale,
      ),
      locale,
    ),
    level: 'AI',
  };
}
