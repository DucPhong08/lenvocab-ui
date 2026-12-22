import { useState } from 'react';
import { Image, Text, View } from 'react-native';
import { scanWord } from '@/api/wordMappers';
import { CardImage } from '@/components/CardImage';
import { ChoiceChip, EmptyState, Eyebrow, List, SectionHeader, TopBar } from '@/components/Chrome';
import { CropPreview, ObjectPicker } from '@/components/ObjectPicker';
import { PrimaryButton } from '@/components/PrimaryButton';
import { WordRow } from '@/components/WordRow';
import { allWords, getScene, isWordSaved, SESSION_SIZE, type Word } from '@/data/vocabulary';
import { useI18n } from '@/i18n';
import { sceneImage } from '@/theme';
import type { ScreenProps } from '@/types/screen';
import { useStyles } from './styles/styles';

/**
 * Màn kết quả, có ba dạng: chọn vật trong ảnh đã quét, kết quả một từ,
 * hoặc từ mẫu của chủ đề khi chưa quét ảnh.
 */
export function ResultsScreen({
  navigate,
  goBack,
  startPractice,
  token,
  sceneId,
  imageUri,
  saved,
  toggleSaved,
  openWord,
  scanResult,
  user,
  saving,
  cards,
  wordForId,
  selectObject,
  selectingObject = false,
  currentScanSaved = false,
}: ScreenProps) {
  const { styles } = useStyles();
  const {
    strings: { results },
    locale,
  } = useI18n();
  const back = goBack ?? (() => navigate('camera'));
  const busy = selectingObject || saving;
  const [level, setLevel] = useState('all');
  const scene = getScene(sceneId, locale);
  const scanId = scanResult ? scanWord(scanResult, locale).id : null;
  const isStored = (id: string) => isWordSaved(id, { saved, cards, scanResult });
  const scanned = scanId ? wordForId(scanId) : undefined;
  const existing = !!scanned && isStored(scanned.id);
  const choices =
    scanResult?.detected_objects.filter(it => it.bounding_box && it.selection_token) ?? [];

  const stickerButtonLabel = () => {
    if (saving) return results.makingSticker;
    if (selectingObject) return results.selectingObject;
    if (currentScanSaved) return results.viewSavedSticker;
    if (existing) return results.changeSticker;
    return results.saveCardWithSticker;
  };

  // Dạng thứ nhất: AI tìm thấy các vật có thể chọn trong ảnh của người dùng.
  if (scanResult && scanId && scanned && imageUri && choices.length && selectObject) {
    return (
      <>
        <TopBar title={results.topBarSelect} onBack={back} />
        <View style={styles.detectedHeader}>
          <Eyebrow>{results.detectedCount(choices.length)}</Eyebrow>
          <Text style={styles.detectedSelected} numberOfLines={1}>
            {scanned.term}
          </Text>
        </View>
        <ObjectPicker
          uri={imageUri}
          objects={choices}
          selectedId={scanResult.selected_object_id}
          busy={busy}
          onSelect={selectObject}
        />
        {currentScanSaved && scanned.imageStyle === 'sticker' ? (
          <CardImage
            imageUrl={scanned.imageUrl}
            cardId={scanned.userFlashcardId}
            token={token}
            isSticker
            label={results.savedStickerLabel(scanned.term)}
          />
        ) : scanResult.bounding_box ? (
          <CropPreview uri={imageUri} box={scanResult.bounding_box} />
        ) : null}
        <List>
          <WordRow
            word={currentScanSaved ? scanned : { ...scanned, imageUrl: null }}
            token={token}
            saved={existing}
            disabled={busy}
            onOpen={() => openWord(scanned.id)}
          />
        </List>
        <Text style={styles.resultInfoCaption}>
          {currentScanSaved ? results.savedStickerCaption : results.unsavedStickerCaption}
        </Text>
        <PrimaryButton
          label={stickerButtonLabel()}
          disabled={busy}
          style={styles.actionTop12}
          onPress={() => (currentScanSaved ? openWord(scanned.id) : toggleSaved(scanId))}
        />
      </>
    );
  }

  const matches = (w: Word) => level === 'all' || w.level === level;
  const visible = scanned ? [scanned] : scene.words.filter(matches);
  const practiceWords = scanned
    ? []
    : [...visible, ...allWords.filter(w => w.scene !== scene.id && matches(w))];
  const count = Math.min(SESSION_SIZE, practiceWords.length);

  /** Nhãn và hành động của nút cuối màn, tùy đã quét, đã đăng nhập và đã lưu hay chưa. */
  const resultButtonState = () => {
    const onPress = () =>
      scanId && !existing
        ? toggleSaved(scanId)
        : navigate(!scanResult ? 'camera' : !user ? 'auth' : 'saved');
    if (saving) return { label: results.saving, onPress };
    if (!scanResult) return { label: results.captureToCreateCard, onPress };
    if (!user) return { label: results.loginToSaveWord, onPress };
    if (!existing) return { label: results.saveToAccount, onPress };
    return { label: results.viewSavedWords, onPress };
  };
  const resultButton = resultButtonState();

  return (
    <>
      <TopBar title={scanResult ? results.topBarAi : results.topBarSample} onBack={back} />
      <View style={[styles.resultImageWrap, !scanResult && styles.sampleSceneImage]}>
        <Image
          source={imageUri ? { uri: imageUri } : sceneImage(sceneId)}
          style={styles.resultImage}
          resizeMode="cover"
          accessibilityLabel={imageUri ? results.selectedImageLabel : scene.title}
        />
        <View style={styles.resultOverlay}>
          <Eyebrow light>
            {scanResult
              ? results.overlayUserAi
              : imageUri
              ? results.overlayUserSample
              : results.overlaySample}
          </Eyebrow>
          <Text style={styles.resultImageTitle}>
            {scanned?.term ?? (imageUri ? results.explorePhoto : scene.title)}
          </Text>
        </View>
      </View>
      {!scanResult && (
        <>
          <SectionHeader title={results.sampleCount(visible.length)} />
          <View style={styles.levelFilters}>
            {['all', 'A2', 'B1', 'B2'].map(item => {
              const label = item === 'all' ? results.allLevels : item;
              return (
                <ChoiceChip
                  key={item}
                  label={label}
                  description={results.filterLevel(label)}
                  selected={item === level}
                  onPress={() => setLevel(item)}
                />
              );
            })}
          </View>
          {visible.length ? (
            <>
              <PrimaryButton
                label={
                  level === 'all'
                    ? results.practiceAllWords(count)
                    : results.practiceLevelWords(count, level)
                }
                onPress={() => startPractice(practiceWords)}
                style={styles.practiceAction}
              />
              <Text style={styles.levelCaption}>
                {level === 'B2' && results.b2Hint}
                {visible.length < count &&
                  (level === 'all'
                    ? results.extraSceneWords
                    : results.extraSceneWordsAtLevel(level))}
                {results.levelDisclaimer}
              </Text>
            </>
          ) : (
            <EmptyState
              title={results.emptyLevelTitle}
              description={results.emptyLevelDescription}
              action={results.emptyLevelAction}
              onPress={() => setLevel('all')}
            />
          )}
        </>
      )}
      {scanResult && <Text style={styles.levelCaption}>{results.tapToLearnMore}</Text>}
      {visible.length > 0 && (
        <List>
          {visible.map(w => (
            <WordRow
              key={w.id}
              word={w}
              token={token}
              saved={isStored(w.id)}
              disabled={busy}
              onOpen={() => openWord(w.id)}
              onSave={scanId && !busy && !existing ? () => toggleSaved(scanId) : undefined}
            />
          ))}
        </List>
      )}
      {!scanResult && <Text style={styles.resultInfoCaption}>{results.sampleNotice}</Text>}
      <PrimaryButton
        label={resultButton.label}
        disabled={busy}
        onPress={resultButton.onPress}
        style={styles.actionTop12}
      />
    </>
  );
}
