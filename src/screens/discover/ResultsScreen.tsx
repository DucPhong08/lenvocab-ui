import { useState } from 'react';
import { Image, Text, View } from 'react-native';
import { ChoiceChip } from '@/components/ChoiceChip';
import { EmptyState } from '@/components/EmptyState';
import { CardImage } from '@/components/CardImage';
import { CropPreview, ObjectPicker } from '@/components/ObjectPicker';
import { scanWord } from '@/api/mappers/scanWord';
import { Eyebrow } from '@/components/Eyebrow';
import { PrimaryButton } from '@/components/PrimaryButton';
import { SectionHeader } from '@/components/SectionHeader';
import { TopBar } from '@/components/TopBar';
import { WordRow } from '@/components/WordRow';
import { useI18n } from '@/i18n';
import { SESSION_SIZE } from '@/data/study';
import { allWords, type Word } from '@/data/scenes';
import { getScene } from '@/data/getScene';
import { sceneImage } from '@/theme/sceneImage';
import type { ScreenProps } from '@/types/screen';
import { isWordSaved } from '@/data/isWordSaved';
import { useStyles } from './styles/styles';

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
  const scanId = scanResult ? scanWord(scanResult).id : null;
  const isStored = (id: string) =>
    isWordSaved(id, { saved, cards, scanResult });
  const scanned = scanId ? wordForId(scanId) : undefined;
  const existing = !!scanned && isStored(scanned.id);
  const choices =
    scanResult?.detected_objects.filter(
      item => item.bounding_box && item.selection_token,
    ) ?? [];
  if (
    scanResult &&
    scanId &&
    scanned &&
    imageUri &&
    choices.length &&
    selectObject
  ) {
    const word = scanned;
    return (
      <>
        <TopBar title={results.topBarSelect} onBack={back} />
        <ObjectPicker
          uri={imageUri}
          objects={choices}
          selectedId={scanResult.selected_object_id}
          busy={busy}
          onSelect={selectObject}
        />
        {currentScanSaved && word.imageStyle === 'sticker' ? (
          <CardImage
            imageUrl={word.imageUrl}
            cardId={word.userFlashcardId}
            token={token}
            isSticker
            label={results.savedStickerLabel(word.term)}
          />
        ) : scanResult.bounding_box ? (
          <CropPreview uri={imageUri} box={scanResult.bounding_box} />
        ) : null}
        <WordRow
          word={currentScanSaved ? word : { ...word, imageUrl: null }}
          token={token}
          saved={existing}
          disabled={busy}
          onOpen={() => openWord(word.id)}
        />
        <Text style={styles.resultInfoCaption}>
          {currentScanSaved
            ? results.savedStickerCaption
            : results.unsavedStickerCaption}
        </Text>
        <PrimaryButton
          label={
            saving
              ? results.makingSticker
              : selectingObject
              ? results.selectingObject
              : currentScanSaved
              ? results.viewSavedSticker
              : existing
              ? results.changeSticker
              : results.saveCardWithSticker
          }
          disabled={busy}
          style={styles.actionTop12}
          onPress={() =>
            currentScanSaved ? openWord(word.id) : toggleSaved(scanId)
          }
        />
      </>
    );
  }

  const matches = (word: Word) => level === 'all' || word.level === level;
  const visible = scanned ? [scanned] : scene.words.filter(matches);
  const practiceWords = scanned
    ? []
    : [
        ...visible,
        ...allWords.filter(word => word.scene !== scene.id && matches(word)),
      ];
  const count = Math.min(SESSION_SIZE, practiceWords.length);
  const extra = visible.length < count;

  return (
    <>
      <TopBar
        title={scanResult ? results.topBarAi : results.topBarSample}
        onBack={back}
      />
      <View
        style={[styles.resultImageWrap, !scanResult && styles.sampleSceneImage]}
      >
        <Image
          source={imageUri ? { uri: imageUri } : sceneImage(sceneId)}
          style={styles.resultImage}
          resizeMode="cover"
          accessibilityLabel={
            imageUri ? results.selectedImageLabel : scene.title
          }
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
          <SectionHeader
            kicker={results.sampleWordsKicker}
            title={results.sampleCount(visible.length)}
          />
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
                {extra &&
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
      {scanResult && (
        <Text style={styles.levelCaption}>{results.tapToLearnMore}</Text>
      )}
      {visible.map(word => (
        <WordRow
          key={word.id}
          word={word}
          token={token}
          saved={isStored(word.id)}
          disabled={busy}
          onOpen={() => openWord(word.id)}
          onSave={
            scanId && !busy && !existing ? () => toggleSaved(scanId) : undefined
          }
        />
      ))}
      {!scanResult && (
        <Text style={styles.resultInfoCaption}>{results.sampleNotice}</Text>
      )}
      <PrimaryButton
        label={
          saving
            ? results.saving
            : !scanResult
            ? results.captureToCreateCard
            : !user
            ? results.loginToSaveWord
            : !existing
            ? results.saveToAccount
            : results.viewSavedWords
        }
        disabled={busy}
        onPress={() =>
          scanId && !existing
            ? toggleSaved(scanId)
            : navigate(!scanResult ? 'camera' : !user ? 'auth' : 'saved')
        }
        style={styles.actionTop12}
      />
    </>
  );
}
