import { useState } from 'react';
import { Image, Pressable, ScrollView, Text, useWindowDimensions, View } from 'react-native';
import { Camera, Clock3, ImagePlus, RotateCcw } from 'lucide-react-native';
import { IconButton, ScreenTitle, TopBar } from '@/components/Chrome';
import { PrimaryButton } from '@/components/PrimaryButton';
import { getScene, scenes } from '@/data/vocabulary';
import { useI18n } from '@/i18n';
import { layout, sceneImage } from '@/theme';
import type { ScreenProps } from '@/types/screen';
import { useImagePicker } from './hooks/useImagePicker';
import { OfflineScanEntry } from './OfflineScanScreen';
import { useStyles } from './styles/styles';

const PHOTO_MAX_HEIGHT = 380;

/** Hai nút chụp ảnh và chọn từ thư viện, dùng chung với màn quét offline. */
export function PhotoActions({
  selectImage,
  busy,
  hasPhoto,
}: Pick<ScreenProps, 'selectImage'> & { busy: boolean; hasPhoto: boolean }) {
  const { styles } = useStyles();
  const { camera } = useI18n().strings;
  const pick = useImagePicker(selectImage);
  return (
    <View style={styles.captureRow}>
      <PrimaryButton
        icon={Camera}
        iconPosition="left"
        label={camera.cameraBtn}
        accessibilityLabel={camera.takePhoto}
        disabled={busy}
        variant={hasPhoto ? 'secondary' : 'primary'}
        onPress={() => pick('camera')}
        style={styles.captureAction}
      />
      <PrimaryButton
        icon={ImagePlus}
        iconPosition="left"
        label={camera.libraryBtn}
        accessibilityLabel={camera.chooseFromLibrary}
        disabled={busy}
        variant="secondary"
        onPress={() => pick('library')}
        style={styles.captureAction}
      />
    </View>
  );
}

/** Màn Quét ảnh. Chưa có ảnh thì cho chọn chủ đề mẫu, có ảnh thì xem trước và quét bằng AI. */
export function CameraScreen({
  navigate,
  goBack,
  sceneId,
  setSceneId,
  imageUri,
  selectImage,
  scan,
  scanning,
  user,
}: ScreenProps) {
  const { styles, colors } = useStyles();
  const { strings, locale } = useI18n();
  const scene = getScene(sceneId, locale);
  const { camera } = strings;
  const { width: windowWidth } = useWindowDimensions();
  const [photo, setPhoto] = useState<{ uri: string; ratio: number }>();
  const ratio = photo?.uri === imageUri ? photo.ratio : undefined;
  // Khung ôm đúng tỉ lệ ảnh để không chừa dải trống; ảnh dọc bị giới hạn chiều cao.
  const pageWidth = Math.min(windowWidth, layout.page.maxWidth) - 2 * layout.page.paddingHorizontal;
  const photoHeight = ratio && Math.min(pageWidth / ratio, PHOTO_MAX_HEIGHT);
  const photoFrame =
    ratio && photoHeight
      ? { height: photoHeight, width: photoHeight * ratio, alignSelf: 'center' as const }
      : null;

  return (
    <>
      <TopBar
        title={camera.topBarTitle}
        onBack={goBack ?? (() => navigate('home'))}
        action={
          <IconButton
            label={camera.history}
            onPress={() => navigate('history')}
            icon={<Clock3 size={20} color={colors.text} />}
          />
        }
      />
      <ScreenTitle
        title={imageUri ? camera.readyTitle : camera.askTitle}
        subtitle={imageUri ? undefined : camera.askSubtitle}
      />
      <View style={styles.cameraSection}>
        {imageUri ? (
          <>
            <View style={[styles.cameraPhoto, photoFrame]}>
              <Image
                source={{ uri: imageUri }}
                style={styles.cameraImage}
                resizeMode="cover"
                accessibilityLabel={camera.yourPhotoLabel}
                onLoad={({ nativeEvent: { source } }) =>
                  source.height > 0 &&
                  setPhoto({ uri: imageUri, ratio: source.width / source.height })
                }
              />
            </View>
            <PhotoActions busy={scanning} hasPhoto selectImage={selectImage} />
            <PrimaryButton
              label={scanning ? camera.scanningAi : camera.scanWithAi}
              disabled={scanning}
              onPress={scan}
            />
            <Text style={styles.cameraCaption}>
              {user ? camera.captionUser : camera.captionGuest}
            </Text>
            <PrimaryButton
              icon={RotateCcw}
              iconPosition="left"
              label={camera.useSample}
              variant="secondary"
              disabled={scanning}
              onPress={() => selectImage(null)}
            />
          </>
        ) : (
          <PhotoActions busy={scanning} hasPhoto={false} selectImage={selectImage} />
        )}
      </View>
      {!imageUri && (
        <View style={styles.sampleCard}>
          <Text style={styles.sampleTitle}>{camera.sampleSectionTitle}</Text>
          <View style={styles.cameraPhoto}>
            <Image
              source={sceneImage(sceneId)}
              style={styles.cameraImage}
              resizeMode="cover"
              accessibilityLabel={scene.title}
            />
          </View>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.scenePicker}
          >
            {scenes.map(item => {
              const localized = getScene(item.id, locale);
              const selected = item.id === sceneId;
              return (
                <Pressable
                  key={item.id}
                  accessibilityRole="button"
                  accessibilityLabel={camera.selectScene(localized.title)}
                  accessibilityState={{ selected, disabled: scanning }}
                  disabled={scanning}
                  onPress={() => setSceneId(item.id)}
                  style={({ pressed }) => [
                    styles.sceneChoice,
                    selected && styles.sceneSelected,
                    pressed && styles.scenePressed,
                  ]}
                >
                  <Image source={sceneImage(item.id)} style={styles.sceneThumb} />
                  <Text style={styles.sceneLabel} numberOfLines={1}>
                    {localized.title}
                  </Text>
                </Pressable>
              );
            })}
          </ScrollView>
          <PrimaryButton
            label={camera.viewSampleVocab}
            variant="secondary"
            disabled={scanning}
            onPress={scan}
          />
          <Text style={styles.cameraCaption}>{camera.captionSample}</Text>
        </View>
      )}
      <OfflineScanEntry onPress={() => navigate('offline-scan')} />
    </>
  );
}
