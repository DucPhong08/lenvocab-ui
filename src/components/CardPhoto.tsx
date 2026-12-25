import { useEffect, useRef, useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { ImagePlus, Trash2 } from 'lucide-react-native';
import { launchImageLibrary } from 'react-native-image-picker';
import { ApiError } from '@/api/client';
import { deleteCardImage, uploadCardImage, type CardImage as Photo } from '@/api/endpoints';
import { useI18n } from '@/i18n';
import { PHOTO_OPTIONS, toUploadableImage } from '@/services/images/prepareCardImage';
import { createStyles } from '@/theme';
import { showAlert } from '@/utils/appAlert';
import { errorMessage } from '@/utils/common';
import { CardImage } from './CardImage';

/**
 * Ảnh của thẻ kèm nút thêm, đổi và xóa. Không có token thì không hiện gì.
 * `onChanged` chạy sau khi máy chủ cập nhật xong, dùng để tải lại kho thẻ.
 */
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
  const { styles, colors } = useStyles();
  const { strings } = useI18n();
  const { cardPhoto } = strings;
  // Ảnh đang hiện. Lúc đầu lấy từ props, đổi ảnh xong thì lấy từ máy chủ.
  const [photo, setPhoto] = useState<Photo>({
    image_url: imageUrl ?? null,
    has_image: !!hasImage,
    image_style: imageStyle,
  });
  const [busy, setBusy] = useState(false);
  const locked = useRef(false); // khóa chống bấm hai lần
  // Thẻ và token mới nhất, để biết người dùng đã chuyển sang thẻ khác hay chưa.
  const current = useRef({ cardId, token });
  current.current = { cardId, token };
  const generation = useRef(0); // tăng khi đổi thẻ, để bỏ kết quả cũ

  useEffect(() => {
    // Props đổi thì hiện ảnh theo props mới.
    generation.current += 1;
    setPhoto({ image_url: imageUrl ?? null, has_image: !!hasImage, image_style: imageStyle });
    return () => {
      generation.current += 1;
    };
  }, [cardId, imageUrl, hasImage, imageStyle, token]);

  /** Đổi ảnh bằng ảnh trong thư viện, hoặc xóa ảnh khi `remove` là true. */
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
      let res: Photo;
      if (remove) res = await deleteCardImage(token, cardId);
      else {
        const picked = await launchImageLibrary({ ...PHOTO_OPTIONS });
        // Người dùng hủy, hoặc đã sang thẻ khác trong lúc chọn ảnh.
        if (picked.didCancel || version !== generation.current) return;
        const raw = picked.assets?.[0];
        if (!raw?.uri) throw new Error(cardPhoto.pickError);
        const asset = await toUploadableImage(raw);
        if (version !== generation.current) return;
        res = await uploadCardImage(token, cardId, asset);
      }
      if (version !== generation.current) return;
      // Hiện ảnh mới ngay, sau đó báo cho màn cha tải lại kho thẻ.
      setPhoto(res);
      await onChanged().catch(() => {
        if (version === generation.current) {
          showAlert(cardPhoto.updatedTitle, cardPhoto.reloadWarning, [], 'success');
        }
      });
    } catch (err) {
      if (version !== generation.current) return;
      if (err instanceof ApiError && err.status === 401) await onUnauthorized();
      else showAlert(cardPhoto.updateErrorTitle, errorMessage(err));
    } finally {
      locked.current = false;
      setBusy(false);
    }
  };

  if (!token) return null;
  return (
    <View style={styles.section}>
      {/* Ảnh của thẻ. `showImage` là false khi màn cha đã tự hiện ảnh ở chỗ khác. */}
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
            photo.has_image ? cardPhoto.changePhotoAccessibility : cardPhoto.addPhoto
          }
          disabled={busy}
          onPress={() => {
            change(false).catch(() => {});
          }}
          style={({ pressed }) => [styles.button, pressed && styles.pressed]}
        >
          <ImagePlus size={16} color={colors.primaryText} />
          <Text style={styles.label}>
            {busy ? cardPhoto.updatingPhoto : photo.has_image ? cardPhoto.changePhoto : cardPhoto.addPhoto}
          </Text>
        </Pressable>
        {/* Nút xóa chỉ hiện khi thẻ có ảnh, và phải xác nhận trước khi xóa. */}
        {photo.has_image && (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={cardPhoto.removePhotoAccessibility}
            disabled={busy}
            onPress={() =>
              showAlert(cardPhoto.removeConfirmTitle, cardPhoto.removeConfirmMessage, [
                { text: strings.common.cancel, style: 'cancel' },
                {
                  text: cardPhoto.removePhoto,
                  style: 'destructive',
                  onPress: () => {
                    change(true).catch(() => {});
                  },
                },
              ])
            }
            style={({ pressed }) => [styles.button, styles.removeBtn, pressed && styles.pressed]}
          >
            <Trash2 size={16} color={colors.error} />
            <Text style={styles.remove}>{cardPhoto.removePhoto}</Text>
          </Pressable>
        )}
      </View>
    </View>
  );
}

// Style riêng của component này.
const useStyles = createStyles(({ colors, font, radius, space }) => ({
  section: { marginBottom: 18, gap: space.sm },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  button: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.sm,
    minHeight: 44,
    paddingHorizontal: space.md,
    paddingVertical: space.sm,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: colors.surface,
  },
  removeBtn: { borderColor: colors.error, backgroundColor: colors.errorTint },
  pressed: { opacity: 0.78 },
  label: { ...font.action, color: colors.primaryText },
  remove: { ...font.action, color: colors.error },
}));
