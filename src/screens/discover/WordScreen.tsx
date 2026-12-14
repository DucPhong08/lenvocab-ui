import { useEffect, useRef, useState } from 'react';
import { Alert, Image, Pressable, Text, View } from 'react-native';
import { ArrowRight, Bookmark, Lightbulb, Trash2 } from 'lucide-react-native';
import { ApiError } from '@/api/client/ApiError';
import { CropPreview } from '@/components/ObjectPicker';
import { CardImage } from '@/components/CardImage';
import { CardPhoto } from '@/components/CardPhoto';
import { Eyebrow } from '@/components/Eyebrow';
import { AudioButton } from '@/components/AudioButton';
import { PrimaryButton } from '@/components/PrimaryButton';
import { TopBar } from '@/components/TopBar';
import { getScene } from '@/data/getScene';
import { sceneImage } from '@/theme/sceneImage';
import { useAudio } from '@/hooks/useAudio';
import { useI18n } from '@/i18n';
import type { ScreenProps } from '@/types/screen';
import { isWordSaved } from '@/data/isWordSaved';
import { errorMessage } from '@/utils/errorMessage';
import { useStyles } from './styles/styles';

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
  const [deleting, setDeleting] = useState(false);
  const deletingRef = useRef(false);
  const mounted = useRef(true);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);
  const back = goBack ?? (() => navigate(wordBack));
  const word =
    savedSearch?.word.id === wordId &&
    !cards.some(card => card.user_flashcard_id === wordId)
      ? savedSearch.word
      : wordForId(wordId);
  const scene = getScene(word.scene, locale);
  const { play, isPlaying } = useAudio();
  const isSaved =
    !!word.userFlashcardId || isWordSaved(word.id, { saved, cards, scanResult });
  const isScan = wordId.startsWith('scan:') && !!scanResult;
  const isSample = !isScan && !word.userFlashcardId;
  const canUpdateSticker = isScan && isSaved && !currentScanSaved;
  const canDeleteCard =
    !!word.userFlashcardId && !!token && !offline && !!removeCard;

  const confirmDelete = () => {
    const targetCardId = word.userFlashcardId;
    if (!targetCardId || !removeCard || deletingRef.current) return;
    Alert.alert(
      strings.word.deleteConfirmTitle,
      strings.word.deleteConfirmMessage,
      [
        { text: strings.common.cancel, style: 'cancel' },
        {
          text: strings.word.deleteCard,
          style: 'destructive',
          onPress: () => {
            if (deletingRef.current) return;
            deletingRef.current = true;
            setDeleting(true);
            removeCard(targetCardId)
              .then(() => {
                if (mounted.current) back();
              })
              .catch(error => {
                if (error instanceof ApiError && error.status === 401) return;
                Alert.alert(
                  strings.word.deleteErrorTitle,
                  errorMessage(error),
                );
              })
              .finally(() => {
                deletingRef.current = false;
                if (mounted.current) setDeleting(false);
              });
          },
        },
      ],
    );
  };

  return (
    <>
      <TopBar
        title={strings.word.topBarTitle}
        onBack={back}
        action={
          isSaved ? (
            <Bookmark
              size={21}
              color={colors.primaryText}
              fill={colors.highlight}
            />
          ) : undefined
        }
      />
      {word.imageStyle === 'sticker' && (word.imageUrl || word.hasImage) ? (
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
      ) : null}
      <View style={styles.wordFeature}>
        <View style={styles.levelPill}>
          <Text style={styles.levelText}>
            {word.level} · {word.type}
          </Text>
        </View>
        <Text style={styles.bigWord} adjustsFontSizeToFit numberOfLines={2}>
          {word.term}
        </Text>
        <View style={styles.ipaRow}>
          {word.ipa ? <Text style={styles.ipa}>{word.ipa}</Text> : null}
          {(word.audio || word.userFlashcardId) && (
            <AudioButton
              label={strings.word.pronounceWord}
              playing={isPlaying}
              onPress={() => play(word.audio, word.userFlashcardId)}
            />
          )}
        </View>
      </View>
      {isSample && word.audio && (
        <Text style={styles.levelCaption}>
          {strings.common.sampleAudioNotice}
        </Text>
      )}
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
      ) : word.id.startsWith('scan:') &&
        word.imageUrl &&
        scanResult?.bounding_box ? (
        <CropPreview uri={word.imageUrl} box={scanResult.bounding_box} />
      ) : word.imageUrl && word.imageStyle !== 'sticker' ? (
        <CardImage
          imageUrl={word.imageUrl}
          label={strings.word.photoLabel(word.term)}
        />
      ) : null}
      <View style={styles.detailBlock}>
        <Eyebrow>{strings.word.meaningTitle}</Eyebrow>
        <Text style={styles.meaning}>{word.meaning}</Text>
      </View>
      <View style={styles.detailBlock}>
        <Eyebrow>{strings.word.sentenceTitle}</Eyebrow>
        <View style={styles.example}>
          <Text style={styles.exampleEnglish}>"{word.example}"</Text>
          {word.example2 ? (
            <Text style={styles.exampleVietnamese}>"{word.example2}"</Text>
          ) : word.translation ? (
            <Text style={styles.exampleVietnamese}>{word.translation}</Text>
          ) : null}
        </View>
      </View>
      <View style={styles.detailBlock}>
        <Eyebrow>{strings.word.tipTitle}</Eyebrow>
        <View style={styles.tip}>
          <Lightbulb size={20} color={colors.primaryText} />
          <Text style={styles.tipText}>{word.note}</Text>
        </View>
      </View>
      {isSample && (
        <View style={styles.detailBlock}>
          <Eyebrow>{strings.word.exploreInScene}</Eyebrow>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`Xem cảnh ${scene.title}`}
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
      <PrimaryButton
        label={
          saving
            ? strings.word.saving
            : isSample
            ? strings.word.captureToCreateCard
            : canUpdateSticker
            ? strings.word.changeSticker
            : isSaved
            ? strings.word.savedOnAccount
            : user && scanResult && word.id.startsWith('scan:')
            ? strings.word.saveToAccount
            : user
            ? strings.word.scanToCreateWord
            : strings.word.loginToSaveWord
        }
        disabled={saving || deleting || (isSaved && !canUpdateSticker)}
        onPress={() =>
          isSample ? navigate('camera') : toggleSaved(isScan ? wordId : word.id)
        }
        icon={Bookmark}
        filled={isSaved}
      />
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
