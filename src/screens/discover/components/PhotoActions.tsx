import { View } from 'react-native';
import { Camera, ImagePlus } from 'lucide-react-native';
import { PrimaryButton } from '@/components/PrimaryButton';
import { useI18n } from '@/i18n';
import type { ScreenProps } from '@/types/screen';
import { useImagePicker } from '../hooks/useImagePicker';
import { useStyles } from '../styles/styles';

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
