import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Alert } from 'react-native';
import { ApiError } from '@/api/client';
import type { Flashcard, ReviewCard, ScanResult } from '@/api/contracts';
import { confirmFlashcard, uploadCardImage } from '@/api/endpoints';
import { cardWord, scanWord } from '@/api/wordMappers';
import { getWord, type Word } from '@/data/vocabulary';
import { useI18n } from '@/i18n';
import { errorMessage } from '@/utils/common';

type Options = {
  cards: Flashcard[];
  due?: ReviewCard[];
  requestSignIn: (wordId: string | null) => void;
  onUnauthorized: () => Promise<unknown>;
  applyCard: (card: Flashcard) => Promise<unknown>;
  deleteCard?: (cardId: string) => Promise<unknown>;
  reloadCards: () => Promise<unknown>;
  reloadDue: () => Promise<unknown>;
  scanResult: ScanResult | null;
  imageUri?: string | null;
  showFeedback: (message: string) => void;
  token: string | null;
};

export function useVocabularyLibrary({
  cards,
  due = [],
  requestSignIn,
  onUnauthorized,
  applyCard,
  deleteCard,
  reloadCards,
  reloadDue,
  scanResult,
  imageUri,
  showFeedback,
  token,
}: Options) {
  const { strings, locale } = useI18n();
  const copy = useRef(strings);
  copy.current = strings;
  const [saving, setSaving] = useState(false);
  const [selections, setSelections] = useState<
    Array<{ token: string; key: string; card: Flashcard; imageSaved: boolean }>
  >([]);
  useEffect(() => setSelections([]), [token]);

  const legacyKeys = useRef(new WeakMap<ScanResult, number>());
  const nextKey = useRef(0);
  const selectionKey = useCallback((res: ScanResult, uri?: string | null) => {
    if (!res.selected_object_id && !legacyKeys.current.has(res)) {
      legacyKeys.current.set(res, ++nextKey.current);
    }
    return JSON.stringify([
      uri ?? null,
      res.selected_object_id ?? `legacy:${legacyKeys.current.get(res)}`,
    ]);
  }, []);

  const owned = useMemo(() => selections.filter(s => s.token === token), [selections, token]);
  const currentKey = scanResult ? selectionKey(scanResult, imageUri) : null;
  const confirmed = owned.find(s => s.key === currentKey);
  const confirmedCard = confirmed
    ? cards.find(c => c.user_flashcard_id === confirmed.card.user_flashcard_id) ?? confirmed.card
    : null;
  const savingRef = useRef(false);
  const tokenRef = useRef(token);
  tokenRef.current = token;

  const saved = [
    ...new Set([...owned.map(s => s.card), ...cards, ...due].map(c => c.user_flashcard_id)),
  ];

  const wordForId = (id: string): Word => {
    if (id.startsWith('scan:') && scanResult) {
      return confirmedCard
        ? cardWord(confirmedCard, locale)
        : { ...scanWord(scanResult, locale), imageUrl: imageUri ?? null };
    }
    const card =
      cards.find(c => c.user_flashcard_id === id) ??
      owned.find(s => s.card.user_flashcard_id === id)?.card ??
      due.find(c => c.user_flashcard_id === id);
    return card ? cardWord(card, locale) : getWord(id);
  };

  const toggleSaved = useCallback(
    async (id: string) => {
      const s = copy.current.scan;
      const scannedWord = scanResult ? scanWord(scanResult) : null;
      if (!token) {
        showFeedback(s.loginToSaveFeedback);
        requestSignIn(scannedWord?.id === id ? id : null);
        return;
      }
      const alreadyStored = [...cards, ...owned.map(x => x.card)].some(
        c =>
          c.user_flashcard_id === id ||
          (scannedWord?.id === id &&
            c.keyword.toLowerCase() === scanResult?.keyword?.toLowerCase()),
      );
      if (!scanResult || scannedWord?.id !== id) {
        showFeedback(s.captureBeforeSaveFeedback);
        return;
      }
      if (savingRef.current) return;

      savingRef.current = true;
      setSaving(true);
      const reqToken = token;
      const isStaleOrUnauthorized = async (err: unknown) => {
        if (tokenRef.current !== reqToken) return true;
        if (err instanceof ApiError && err.status === 401) {
          await onUnauthorized();
          return true;
        }
        return false;
      };
      const key = selectionKey(scanResult, imageUri);
      try {
        let stored = await confirmFlashcard(token, scanResult);
        if (tokenRef.current !== reqToken) return;
        let imageError: string | null = null;
        if (imageUri) {
          try {
            const photo = await uploadCardImage(
              token,
              stored.user_flashcard_id,
              { uri: imageUri },
              scanResult.status === 'OK' ? scanResult.bounding_box : null,
            );
            stored = { ...stored, ...photo };
          } catch (err) {
            if (await isStaleOrUnauthorized(err)) return;
            imageError = errorMessage(err);
          }
        }
        if (tokenRef.current !== reqToken) return;
        setSelections(cur => [
          { token: reqToken, key, card: stored, imageSaved: !imageError },
          ...cur.filter(
            x =>
              x.token === reqToken &&
              x.key !== key &&
              (Boolean(imageError) || x.card.user_flashcard_id !== stored.user_flashcard_id),
          ),
        ]);
        await applyCard(stored).catch(() => {});
        if (tokenRef.current !== reqToken) return;
        if (imageError) {
          Alert.alert(s.partialImageTitle, s.partialImageMessage(imageError));
        }
        showFeedback(
          imageError
            ? s.partialImageFeedback
            : alreadyStored
            ? s.updatedImageFeedback
            : s.savedFeedback,
        );
        Promise.allSettled([reloadCards(), reloadDue()]).then(results => {
          if (
            tokenRef.current === reqToken &&
            results.some(r => r.status === 'rejected') &&
            !imageError
          ) {
            showFeedback(copy.current.scan.refreshWarningFeedback);
          }
        });
      } catch (err) {
        if (await isStaleOrUnauthorized(err)) return;
        Alert.alert(s.saveErrorTitle, errorMessage(err, s.saveErrorFallback));
      } finally {
        savingRef.current = false;
        setSaving(false);
      }
    },
    [
      cards,
      owned,
      selectionKey,
      onUnauthorized,
      applyCard,
      reloadCards,
      reloadDue,
      requestSignIn,
      scanResult,
      imageUri,
      showFeedback,
      token,
    ],
  );

  const removeCard = useCallback(
    async (cardId: string) => {
      if (!token || !deleteCard) return;
      const reqToken = token;
      await deleteCard(cardId);
      if (tokenRef.current !== reqToken) return;
      setSelections(cur => cur.filter(s => s.card.user_flashcard_id !== cardId));
      showFeedback(copy.current.word.deletedFeedback);
    },
    [token, deleteCard, showFeedback],
  );

  return {
    saved,
    saving,
    toggleSaved,
    removeCard,
    wordForId,
    currentScanSaved: Boolean(confirmed && (!imageUri || confirmed.imageSaved)),
  };
}
