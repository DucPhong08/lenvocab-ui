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

export const memoryLevels = [
  { label: 'forgot', quality: 1 },
  { label: 'hesitated', quality: 3 },
  { label: 'remembered', quality: 5 },
] as const;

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
