import { request } from '@/api/client/request';

export type DeleteFlashcardResponse = {
  deleted: boolean;
  user_flashcard_id: string;
};

export const deleteFlashcard = (token: string, id: string) =>
  request<DeleteFlashcardResponse>(
    `/flashcards/${encodeURIComponent(id)}`,
    { method: 'DELETE' },
    token,
  );
