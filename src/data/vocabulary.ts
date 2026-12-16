import vocabulary from '../../assets/data/vocab-core.json';
import sampleAudio from '../../assets/data/vocab-audio.json';
import topics from '../../assets/data/topics.json';
import type { Flashcard, ScanResult } from '@/api/contracts';
import { getLocale, type Language, t } from '@/i18n';

export type Word = {
  id: string;
  term: string;
  ipa: string;
  type: string;
  meaning: string;
  example: string;
  example2?: string;
  translation?: string;
  note: string;
  level: string;
  scene: string;
  audio?: string | null;
  imageUrl?: string | null;
  imageStyle?: 'photo' | 'sticker';
  hasImage?: boolean;
  userFlashcardId?: string;
  interval?: number;
  repetitions?: number;
  efactor?: number;
  nextReviewDate?: string;
};

export type Scene = {
  id: string;
  title: string;
  subtitle: string;
  image: string;
  category: string;
  words: Word[];
};

const audioById: Record<string, string> = sampleAudio;

export const allWords: Word[] = vocabulary.words.map(word => ({
  ...word,
  audio: audioById[word.id] ?? null,
}));

export function localizeScene(scene: Scene, locale: Language): Scene {
  function label(field: 'title' | 'subtitle' | 'category') {
    const key = `scenes.${scene.id}.${field}`;
    const value = t(key, undefined, locale);
    return value === key ? scene[field] : value;
  }
  return {
    ...scene,
    title: label('title'),
    subtitle: label('subtitle'),
    category: label('category'),
  };
}

export function getScenes(locale: Language = getLocale()): Scene[] {
  return topics.map(topic =>
    localizeScene(
      { ...topic, words: allWords.filter(word => word.scene === topic.id) },
      locale,
    ),
  );
}

export const scenes: Scene[] = getScenes('vi');

export const getScene = (id: string, locale: Language = getLocale()): Scene => {
  const scene = scenes.find(item => item.id === id) ?? scenes[0];
  return localizeScene(scene, locale);
};

export const getWord = (id: string) =>
  allWords.find(word => word.id === id) ?? allWords[0];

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
  if (quality < 3) return 1;
  const delta = 5 - quality;
  const ef = Math.max(1.3, Number((efactor + 0.1 - delta * (0.08 + delta * 0.02)).toFixed(4)));
  const reps = repetitions + 1;
  if (reps <= 2) return reps === 1 ? 1 : 6;
  // Python round() làm tròn .5 về số chẵn, Math.round thì luôn làm tròn lên.
  const raw = interval * ef;
  const up = Math.round(raw);
  return raw % 1 === 0.5 && up % 2 ? up - 1 : up;
}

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
