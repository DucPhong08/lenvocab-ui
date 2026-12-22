import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Alert } from 'react-native';
import { ApiError } from '@/api/client';
import type { Flashcard, ReviewCard, ScanResult } from '@/api/contracts';
import { confirmFlashcard, uploadCardImage } from '@/api/endpoints';
import { cardWord, scanWord } from '@/api/wordMappers';
import { getWord, type Word } from '@/data/vocabulary';
import { useI18n } from '@/i18n';
import { errorMessage } from '@/utils/common';

/** Đầu vào của hook, AppContent lấy từ useLearningData, useScanFlow và useScreenNavigation. */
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

/**
 * Hook kho từ: lưu từ vừa quét, xóa thẻ và tìm từ theo id. Dùng một lần trong AppContent.
 * `saved` là danh sách id đã lưu, `currentScanSaved` cho biết kết quả đang xem đã lưu đủ chưa.
 */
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
  // Đọc chuỗi qua ref để thông báo luôn đúng ngôn ngữ hiện tại.
  const copy = useRef(strings);
  copy.current = strings;
  const [saving, setSaving] = useState(false); // đang lưu, dùng để khóa nút
  // Thẻ đã lưu từ các lần quét, gắn với đúng ảnh và vật đã chọn.
  const [selections, setSelections] = useState<
    Array<{ token: string; key: string; card: Flashcard; imageSaved: boolean }>
  >([]);
  useEffect(() => setSelections([]), [token]); // đổi tài khoản thì quên các thẻ đã nhớ

  const legacyKeys = useRef(new WeakMap<ScanResult, number>()); // số riêng cho kết quả không có id vật
  const nextKey = useRef(0); // số kế tiếp để cấp
  /** Khóa của một lựa chọn, gồm ảnh và vật. Vật không có id thì được cấp một số riêng. */
  const selectionKey = useCallback((res: ScanResult, uri?: string | null) => {
    if (!res.selected_object_id && !legacyKeys.current.has(res)) {
      legacyKeys.current.set(res, ++nextKey.current);
    }
    return JSON.stringify([
      uri ?? null,
      res.selected_object_id ?? `legacy:${legacyKeys.current.get(res)}`,
    ]);
  }, []);

  // Chỉ lấy thẻ của tài khoản hiện tại.
  const owned = useMemo(() => selections.filter(s => s.token === token), [selections, token]);
  const currentKey = scanResult ? selectionKey(scanResult, imageUri) : null;
  // Kết quả đang xem đã được lưu thành thẻ nào, undefined là chưa lưu.
  const confirmed = owned.find(s => s.key === currentKey);
  // Ưu tiên bản trong kho thẻ vì có thể mới hơn.
  const confirmedCard = confirmed
    ? cards.find(c => c.user_flashcard_id === confirmed.card.user_flashcard_id) ?? confirmed.card
    : null;
  const savingRef = useRef(false); // khóa chống bấm lưu hai lần
  const tokenRef = useRef(token); // token mới nhất
  tokenRef.current = token;

  // Gộp id từ mọi nguồn rồi bỏ trùng bằng Set.
  const saved = [
    ...new Set([...owned.map(s => s.card), ...cards, ...due].map(c => c.user_flashcard_id)),
  ];

  /** Tìm từ theo id trong kết quả quét, kho thẻ, thẻ đến hạn, cuối cùng là từ mẫu. */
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

  /**
   * Lưu từ vừa quét kèm ảnh vào tài khoản. Chưa đăng nhập thì mở màn đăng nhập.
   * NOTE: tên là toggle nhưng chỉ lưu chứ không bỏ lưu, muốn xóa thì dùng removeCard.
   */
  const toggleSaved = useCallback(
    async (id: string) => {
      const s = copy.current.scan;
      const scannedWord = scanResult ? scanWord(scanResult) : null;
      // Khách: mở màn đăng nhập và nhớ từ này để lưu tiếp sau đó.
      if (!token) {
        showFeedback(s.loginToSaveFeedback);
        requestSignIn(scannedWord?.id === id ? id : null);
        return;
      }
      // Đã có thẻ cho từ này chưa, chỉ dùng để chọn câu thông báo.
      const alreadyStored = [...cards, ...owned.map(x => x.card)].some(
        c =>
          c.user_flashcard_id === id ||
          (scannedWord?.id === id &&
            c.keyword.toLowerCase() === scanResult?.keyword?.toLowerCase()),
      );
      // Chỉ lưu được từ vừa quét. Từ mẫu thì nhắc người dùng chụp ảnh.
      if (!scanResult || scannedWord?.id !== id) {
        showFeedback(s.captureBeforeSaveFeedback);
        return;
      }
      if (savingRef.current) return;

      savingRef.current = true;
      setSaving(true);
      const reqToken = token;
      /** Trả true khi không cần báo lỗi nữa: đã đổi tài khoản, hoặc 401 vừa được xử lý. */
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
        // Bước 1: tạo thẻ trên máy chủ.
        let stored = await confirmFlashcard(token, scanResult);
        if (tokenRef.current !== reqToken) return;
        // Thẻ đã lưu xong thì lỗi ảnh chỉ là cảnh báo, không tính là lưu thất bại.
        let imageError: string | null = null;
        // Bước 2: tải ảnh lên cho thẻ vừa tạo.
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
        // Bước 3: nhớ thẻ ứng với kết quả đang xem, rồi đưa thẻ vào kho.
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
        // Không await: applyCard đã cập nhật giao diện, tải lại chỉ để khớp với máy chủ.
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

  /** Xóa thẻ khỏi tài khoản và khỏi các lựa chọn đang nhớ. */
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
