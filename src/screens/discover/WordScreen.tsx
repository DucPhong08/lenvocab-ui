import { useEffect, useRef, useState } from 'react';
import { Alert, Image, Pressable, Text, View } from 'react-native';
import { ArrowRight, Bookmark, Camera, Lightbulb, Trash2 } from 'lucide-react-native';
import { ApiError } from '@/api/client';
import { CardImage } from '@/components/CardImage';
import { CardPhoto } from '@/components/CardPhoto';
import { AudioButton, Eyebrow, TopBar } from '@/components/Chrome';
import { CropPreview } from '@/components/ObjectPicker';
import { PrimaryButton } from '@/components/PrimaryButton';
import { getScene, isWordSaved } from '@/data/vocabulary';
import { useAudio } from '@/hooks/useAudio';
import { useI18n } from '@/i18n';
import { sceneImage } from '@/theme';
import type { ScreenProps } from '@/types/screen';
import { errorMessage } from '@/utils/common';
import { useStyles } from './styles/styles';

/** Chi tiết một từ, dùng cho cả từ mẫu, từ vừa quét và thẻ đã lưu. */
export function WordScreen({
  navigate,
  token,
  offline,
  reloadData,
  onLogout,
  onUnauthorized,
  wordId,
  wordBack,
  goBack,
  savedSearch,
  saved,
  toggleSaved,
  removeCard,
  wordForId,
  user,
  scanResult,
  saving,
  cards,
  setSceneId,
  selectImage,
  currentScanSaved = false,
}: ScreenProps) {
  const { styles, colors } = useStyles();
  const { strings, locale } = useI18n();
  const [deleting, setDeleting] = useState(false); // đang xóa thẻ
  const deletingRef = useRef(false); // khóa chống bấm xóa hai lần
  const mounted = useRef(true); // màn hình còn mở không
  useEffect(() => {
    // Rời màn hình thì đánh dấu, để việc xóa xong muộn không cập nhật state nữa.
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);

  const back = goBack ?? (() => navigate(wordBack));
  // Thẻ mở từ kết quả tìm kiếm có thể chưa nằm trong `cards`, khi đó dùng bản kèm theo savedSearch.
  const word =
    savedSearch?.word.id === wordId && !cards.some(c => c.user_flashcard_id === wordId)
      ? savedSearch.word
      : wordForId(wordId);
  const scene = getScene(word.scene, locale);
  const { play, isPlaying } = useAudio();
  // Ba loại từ: từ vừa quét (isScan), từ mẫu (isSample) và thẻ đã lưu (có userFlashcardId).
  const isSaved = !!word.userFlashcardId || isWordSaved(word.id, { saved, cards, scanResult });
  const isScan = wordId.startsWith('scan:') && !!scanResult; // từ vừa quét, chưa có thẻ riêng
  const isSample = !isScan && !word.userFlashcardId; // từ mẫu có sẵn trong app
  // Từ đã có trong kho nhưng ảnh vừa quét chưa được lưu, nên cho đổi sticker.
  const canUpdateSticker = isScan && isSaved && !currentScanSaved;
  // Chỉ xóa được thẻ của mình, khi đang có mạng.
  const canDeleteCard = !!word.userFlashcardId && !!token && !offline && !!removeCard;

  /** Hỏi xác nhận, xóa thẻ rồi quay lại màn trước. */
  const confirmDelete = () => {
    const cardId = word.userFlashcardId;
    if (!cardId || !removeCard || deletingRef.current) return;
    Alert.alert(strings.word.deleteConfirmTitle, strings.word.deleteConfirmMessage, [
      { text: strings.common.cancel, style: 'cancel' },
      {
        text: strings.word.deleteCard,
        style: 'destructive',
        onPress: async () => {
          if (deletingRef.current) return;
          deletingRef.current = true;
          setDeleting(true);
          try {
            await removeCard(cardId);
            if (mounted.current) back();
          } catch (err) {
            // 401 đã được xử lý trong useLearningData, không báo thêm lần nữa.
            if (!(err instanceof ApiError && err.status === 401)) {
              Alert.alert(strings.word.deleteErrorTitle, errorMessage(err));
            }
          } finally {
            deletingRef.current = false;
            if (mounted.current) setDeleting(false);
          }
        },
      },
    ]);
  };

  /** Nhãn của nút chính, xét lần lượt từ trên xuống. */
  const primaryActionLabel = () => {
    if (saving) return strings.word.saving;
    if (isSample) return strings.word.captureToCreateCard;
    if (canUpdateSticker) return strings.word.changeSticker;
    if (isSaved) return strings.word.savedOnAccount;
    if (user && scanResult && word.id.startsWith('scan:')) return strings.word.saveToAccount;
    if (user) return strings.word.scanToCreateWord;
    return strings.word.loginToSaveWord;
  };

  return (
    <>
      {/* Thanh trên cùng, đã lưu thì có dấu trang bên phải. */}
      <TopBar
        title={strings.word.topBarTitle}
        onBack={back}
        action={
          isSaved ? (
            <Bookmark size={21} color={colors.primaryText} fill={colors.highlight} />
          ) : undefined
        }
      />
      {/* Sticker của thẻ, hiện lớn ở đầu trang. */}
      {word.imageStyle === 'sticker' && (word.imageUrl || word.hasImage) && (
        <View style={styles.wordSticker}>
          <CardImage
            imageUrl={word.imageUrl}
            cardId={word.userFlashcardId}
            token={token}
            isSticker
            variant="sticker"
            label={strings.results.savedStickerLabel(word.term)}
          />
        </View>
      )}
      {/* Trình độ, từ, phiên âm và nút nghe. */}
      <View style={styles.wordFeature}>
        <View style={styles.levelPill}>
          <Text style={styles.levelText}>
            {isSample ? `${word.level} · ${word.type}` : word.level}
          </Text>
        </View>
        <Text style={styles.bigWord} adjustsFontSizeToFit numberOfLines={2}>
          {word.term}
        </Text>
        <View style={styles.ipaRow}>
          {!!word.ipa && <Text style={styles.ipa}>{word.ipa}</Text>}
          {(word.audio || word.userFlashcardId) && (
            <AudioButton
              label={strings.word.pronounceWord}
              playing={isPlaying}
              onPress={() => play(word.audio, word.userFlashcardId)}
            />
          )}
        </View>
      </View>
      {/* Âm thanh của từ mẫu do máy đọc nên cần ghi chú. */}
      {isSample && word.audio && (
        <Text style={styles.levelCaption}>{strings.common.sampleAudioNotice}</Text>
      )}
      {/* Phần ảnh, ba trường hợp: thẻ đã lưu (đổi hoặc xóa được ảnh),
          từ vừa quét (xem vùng cắt) và ảnh thường. */}
      {word.userFlashcardId ? (
        <CardPhoto
          showImage={word.imageStyle !== 'sticker'}
          cardId={word.userFlashcardId}
          imageUrl={word.imageUrl}
          hasImage={word.hasImage}
          imageStyle={word.imageStyle}
          token={token}
          term={word.term}
          onChanged={reloadData}
          onUnauthorized={onUnauthorized ?? onLogout}
        />
      ) : word.id.startsWith('scan:') && word.imageUrl && scanResult?.bounding_box ? (
        <CropPreview uri={word.imageUrl} box={scanResult.bounding_box} />
      ) : word.imageUrl && word.imageStyle !== 'sticker' ? (
        <CardImage imageUrl={word.imageUrl} label={strings.word.photoLabel(word.term)} />
      ) : null}
      {/* Nghĩa của từ. */}
      <View style={styles.detailBlock}>
        <Eyebrow>{strings.word.meaningTitle}</Eyebrow>
        <Text style={styles.meaning}>{word.meaning}</Text>
      </View>
      {/* Câu ví dụ. Có câu thứ hai thì hiện, không thì hiện bản dịch nếu có. */}
      <View style={styles.detailBlock}>
        <Eyebrow>{strings.word.sentenceTitle}</Eyebrow>
        <View style={styles.example}>
          <Text style={styles.exampleEnglish}>"{word.example}"</Text>
          {word.example2 ? (
            <Text style={styles.exampleEnglish}>"{word.example2}"</Text>
          ) : word.translation ? (
            <Text style={styles.exampleVietnamese}>{word.translation}</Text>
          ) : null}
        </View>
      </View>
      {/* Mẹo ghi nhớ hoặc các từ liên quan. */}
      <View style={styles.detailBlock}>
        <Eyebrow>{strings.word.tipTitle}</Eyebrow>
        <View style={styles.tip}>
          <Lightbulb size={20} color={colors.accentText} />
          <Text style={styles.tipText}>{word.note}</Text>
        </View>
      </View>
      {/* Từ mẫu: lối mở chủ đề chứa từ này. */}
      {isSample && (
        <View style={styles.detailBlock}>
          <Eyebrow>{strings.word.exploreInScene}</Eyebrow>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={strings.word.openSceneLabel(scene.title)}
            onPress={() => {
              setSceneId(word.scene);
              selectImage(null);
              navigate('results');
            }}
            style={styles.source}
          >
            <Image source={sceneImage(scene.id)} style={styles.sourceImage} />
            <View style={styles.fill}>
              <Text style={styles.sourceTitle}>{scene.title}</Text>
              <Text style={styles.sourceCaption}>{scene.category}</Text>
            </View>
            <ArrowRight size={18} color={colors.primaryText} />
          </Pressable>
        </View>
      )}
      {/* Nút chính: từ mẫu thì mở máy ảnh, còn lại thì lưu. Đã lưu rồi thì khóa, trừ khi đổi được sticker. */}
      <PrimaryButton
        label={primaryActionLabel()}
        disabled={saving || deleting || (isSaved && !canUpdateSticker)}
        onPress={() => (isSample ? navigate('camera') : toggleSaved(isScan ? wordId : word.id))}
        icon={isSample ? Camera : Bookmark}
        iconPosition={isSample ? 'left' : 'right'}
        filled={isSaved}
      />
      {/* Nút xóa thẻ, có hỏi lại trước khi xóa. */}
      {canDeleteCard && (
        <PrimaryButton
          label={deleting ? strings.word.deletingCard : strings.word.deleteCard}
          variant="secondary"
          icon={Trash2}
          disabled={deleting || saving}
          onPress={confirmDelete}
          style={styles.dangerButton}
          textStyle={styles.dangerButtonText}
        />
      )}
    </>
  );
}
