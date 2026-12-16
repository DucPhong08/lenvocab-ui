import type { Flashcard, ReviewCard, ScanResult } from '@/api/contracts';
import type { Word } from '@/data/vocabulary';
import { getLocale, type Language } from '@/i18n';

export function cardWord(card: Flashcard | ReviewCard, locale: Language = getLocale()): Word {
  const en = locale === 'en';
  return {
    id: card.user_flashcard_id,
    userFlashcardId: card.user_flashcard_id,
    imageUrl: card.image_url ?? null,
    imageStyle: card.image_style ?? 'photo',
    hasImage: card.has_image ?? !!card.image_url,
    term: card.keyword,
    ipa: card.pronunciation ?? '',
    type: en ? 'vocabulary' : 'từ vựng',
    meaning: card.meaning_vi,
    example: card.example_1,
    example2: card.example_2,
    note: card.related_words?.length
      ? `${en ? 'Related words' : 'Từ liên quan'}: ${card.related_words.join(', ')}`
      : en
      ? 'Review to remember this word.'
      : 'Ôn lại để ghi nhớ từ này.',
    level: 'status' in card ? (en ? 'Saved' : 'Đã lưu') : en ? 'Due' : 'Đến hạn',
    scene: 'desk',
    audio: card.audio_base64 ?? null,
    interval: card.interval,
    repetitions: card.repetitions,
    efactor: card.efactor,
    nextReviewDate: card.next_review_date,
  };
}

export function scanWord(result: ScanResult, locale: Language = getLocale()): Word {
  const en = locale === 'en';
  return {
    id: `scan:${result.keyword ?? 'unknown'}`,
    term: result.keyword ?? (en ? 'Unrecognized' : 'Chưa nhận diện'),
    ipa: result.pronunciation ?? '',
    type: en ? 'vocabulary' : 'từ vựng',
    meaning: result.meaning_vi ?? '',
    example: result.example_1 ?? '',
    example2: result.example_2 ?? '',
    note: result.related_words?.length
      ? `${en ? 'Related words' : 'Từ liên quan'}: ${result.related_words.join(', ')}`
      : en
      ? 'Learn this word through context in your photo.'
      : 'Học từ này qua ngữ cảnh trong ảnh của bạn.',
    level: 'AI',
    scene: 'desk',
    audio: result.audio_base64 ?? null,
  };
}
