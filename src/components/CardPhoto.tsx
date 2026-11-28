import { createStyles } from '@/theme/styles';
import { useI18n } from '@/i18n';
import { errorMessage } from '@/utils/errorMessage';
import { useEffect, useRef, useState } from 'react';
import { Alert, Pressable, Text, View } from 'react-native';
import { launchImageLibrary } from 'react-native-image-picker';
import { ApiError } from '@/api/client/ApiError';
import {
  deleteCardImage,
  uploadCardImage,
  type CardImage as Photo,
} from '@/api/endpoints/cardImage';
import { CardImage } from './CardImage';
import { PHOTO_OPTIONS } from '@/services/images/options';

export function CardPhoto({
  cardId,
  imageUrl,
  hasImage,
  imageStyle,
  token,
  term,
  onChanged,
  onUnauthorized,
  showImage = true,
}: {
  cardId: string;
  imageUrl?: string | null;
  hasImage?: boolean;
  imageStyle?: 'photo' | 'sticker';
  token: string | null;
  term: string;
  showImage?: boolean;
  onChanged: () => Promise<unknown>;
  onUnauthorized: () => Promise<unknown>;
}) {
  const { styles } = useStyles();
  const { strings } = useI18n();
  const [photo, setPhoto] = useState<Photo>({
    image_url: imageUrl ?? null,
    has_image: !!hasImage,
    image_style: imageStyle,
  });
  const [busy, setBusy] = useState(false);
  const locked = useRef(false);
  const current = useRef({ cardId, token });
  current.current = { cardId, token };
  const generation = useRef(0);
  useEffect(() => {
    generation.current += 1;
    setPhoto({
      image_url: imageUrl ?? null,
      has_image: !!hasImage,
      image_style: imageStyle,
    });
    return () => {
      generation.current += 1;
    };
  }, [cardId, imageUrl, hasImage, imageStyle, token]);

  const change = async (remove: boolean) => {
    if (
      !token ||
      locked.current ||
      current.current.token !== token ||
      current.current.cardId !== cardId
    )
      return;
    locked.current = true;
    setBusy(true);
    const version = generation.current;
    try {
      let result: Photo;
      if (remove) result = await deleteCardImage(token, cardId);
      else {
        const picked = await launchImageLibrary({
          ...PHOTO_OPTIONS,
        });
        if (picked.didCancel || version !== generation.current) return;
        const asset = picked.assets?.[0];
        if (!asset?.uri)
          throw new Error(strings.cardPhoto.pickError);
        result = await uploadCardImage(token, cardId, asset, null, 'photo');
      }
      if (version !== generation.current) return;
      setPhoto(result);
      try {
        await onChanged();
      } catch {
        if (version === generation.current)
          Alert.alert(
            strings.cardPhoto.updatedTitle,
            strings.cardPhoto.reloadWarning,
          );
      }
    } catch (error) {
      if (version !== generation.current) return;
      if (error instanceof ApiError && error.status === 401)
        await onUnauthorized();
      else
        Alert.alert(strings.cardPhoto.updateErrorTitle, errorMessage(error));
    } finally {
      locked.current = false;
      setBusy(false);
    }
  };
  if (!token) return null;
  return (
    <View style={styles.section}>
      {showImage && (photo.has_image || photo.image_url) && (
        <CardImage
          imageUrl={photo.image_url}
          isSticker={photo.image_style === 'sticker'}
          cardId={cardId}
          token={token}
          label={strings.word.photoLabel(term)}
        />
      )}
      <View style={styles.actions}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={
            photo.has_image
              ? strings.cardPhoto.changePhotoAccessibility
              : strings.cardPhoto.addPhoto
          }
          disabled={busy}
          onPress={() => {
            change(false).catch(() => {});
          }}
          style={styles.button}
        >
          <Text style={styles.label}>
            {busy
              ? strings.cardPhoto.updatingPhoto
              : photo.has_image
              ? strings.cardPhoto.changePhoto
              : strings.cardPhoto.addPhoto}
          </Text>
        </Pressable>
        {photo.has_image && (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={strings.cardPhoto.removePhotoAccessibility}
            disabled={busy}
            onPress={() =>
              Alert.alert(
                strings.cardPhoto.removeConfirmTitle,
                strings.cardPhoto.removeConfirmMessage,
                [
                  { text: strings.common.cancel, style: 'cancel' },
                  {
                    text: strings.cardPhoto.removePhoto,
                    style: 'destructive',
                    onPress: () => {
                      change(true).catch(() => {});
                    },
                  },
                ],
              )
            }
            style={styles.button}
          >
            <Text style={styles.remove}>{strings.cardPhoto.removePhoto}</Text>
          </Pressable>
        )}
      </View>
    </View>
  );
}
const useStyles = createStyles(({ colors, font }) => ({
  section: { marginBottom: 18, gap: 8 },
  actions: { flexDirection: 'row', gap: 12 },
  button: { paddingVertical: 12, minHeight: 44 },
  label: { color: colors.primaryText, fontWeight: font.weight.bold },
  remove: { color: colors.error, fontWeight: font.weight.bold },
}));
