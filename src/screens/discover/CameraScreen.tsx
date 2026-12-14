import { Image, ScrollView, Text, View } from 'react-native';
import { Clock3, RotateCcw } from 'lucide-react-native';
import { IconButton } from '@/components/IconButton';
import { PrimaryButton } from '@/components/PrimaryButton';
import { ScreenTitle } from '@/components/ScreenTitle';
import { TopBar } from '@/components/TopBar';
import { getScene } from '@/data/getScene';
import { scenes } from '@/data/scenes';
import { sceneImage } from '@/theme/sceneImage';
import { useI18n } from '@/i18n';
import type { ScreenProps } from '@/types/screen';
import { SceneThumbnail } from './components/SceneThumbnail';
import { PhotoActions } from './components/PhotoActions';
import { OfflineScanEntry } from './OfflineScanScreen';
import { useStyles } from './styles/styles';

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
      <PhotoActions
        busy={scanning}
        hasPhoto={!!imageUri}
        selectImage={selectImage}
      />
      <View style={styles.cameraPhoto}>
        <Image
          source={imageUri ? { uri: imageUri } : sceneImage(sceneId)}
          style={styles.cameraImage}
          resizeMode={imageUri ? 'contain' : 'cover'}
          accessibilityLabel={imageUri ? camera.yourPhotoLabel : scene.title}
        />
        {!imageUri && (
          <View style={styles.cameraTag}>
            <Text style={styles.cameraTagText}>{camera.sampleSceneTag}</Text>
          </View>
        )}
      </View>
      {!imageUri && (
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.scenePicker}
        >
          {scenes.map(item => (
            <SceneThumbnail
              key={item.id}
              id={item.id}
              selected={item.id === sceneId}
              disabled={scanning}
              onPress={() => setSceneId(item.id)}
            />
          ))}
        </ScrollView>
      )}
      <PrimaryButton
        label={
          scanning
            ? camera.scanningAi
            : imageUri
            ? camera.scanWithAi
            : camera.viewSampleVocab
        }
        variant={imageUri ? 'primary' : 'secondary'}
        disabled={scanning}
        onPress={scan}
      />
      <Text style={styles.cameraCaption}>
        {imageUri
          ? user
            ? camera.captionUser
            : camera.captionGuest
          : camera.captionSample}
      </Text>
      {imageUri && (
        <PrimaryButton
          icon={RotateCcw}
          iconPosition="left"
          label={camera.useSample}
          variant="secondary"
          disabled={scanning}
          onPress={() => selectImage(null)}
        />
      )}
      <OfflineScanEntry onPress={() => navigate('offline-scan')} />
    </>
  );
}
