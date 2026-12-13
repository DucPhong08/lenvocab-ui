import { request } from '@/api/client/request';
import type { FlashcardPage } from '@/api/contracts';

export type FlashcardFilter = 'all' | 'new' | 'reviewed';

export type ListFlashcardsOptions = {
  q?: string;
  filter?: FlashcardFilter;
};

export function listFlashcards(
  token: string,
  offset = 0,
  options?: ListFlashcardsOptions,
) {
  const q = options?.q?.trim();
  const filter = options?.filter;
  let path = `/flashcards/page?limit=30&offset=${offset}`;
  if (q) path += `&q=${encodeURIComponent(q)}`;
  if (filter && filter !== 'all') path += `&filter=${filter}`;
  return request<FlashcardPage>(path, {}, token);
}
