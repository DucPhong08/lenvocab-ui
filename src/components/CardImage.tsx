import { useEffect, useRef, useState } from 'react';
import { Image, Pressable, Text, View } from 'react-native';
import { getCardImage } from '@/api/endpoints';
import { useI18n } from '@/i18n';
import { createStyles } from '@/theme';

/**
 * Ảnh của một thẻ. Link ảnh có thể hết hạn nên khi tải lỗi sẽ tự xin link mới một lần.
 * Vẫn lỗi thì hiện chữ `fallback` (ảnh nhỏ) hoặc nút tải lại. `variant` quyết định kích thước.
 */
export function CardImage({
  imageUrl,
  cardId,
  token,
  label,
  variant = 'detail',
  fallback = '?',
  isSticker = false,
}: {
  imageUrl?: string | null;
  cardId?: string;
  token?: string | null;
  label: string;
  variant?: 'thumbnail' | 'detail' | 'flashcard' | 'sticker' | 'preview';
  fallback?: string;
  isSticker?: boolean;
}) {
  const { styles } = useStyles();
  const { strings } = useI18n();
  const [uri, setUri] = useState(imageUrl ?? null);
  const [failed, setFailed] = useState(false);
  const [loading, setLoading] = useState(false);
  // Tăng khi đổi ảnh hoặc thẻ, để bỏ phản hồi của ảnh cũ.
  const generation = useRef(0);
  // Đánh dấu đã xin link mới, tránh lặp mãi khi ảnh hỏng thật.
  const refreshed = useRef(false);

  useEffect(() => {
    generation.current += 1;
    setUri(imageUrl ?? null);
    setFailed(false);
    setLoading(false);
    refreshed.current = false;
    return () => {
      generation.current += 1;
    };
  }, [imageUrl, cardId, token]);

  /** Xin link ảnh mới từ máy chủ. */
  const refresh = async () => {
    const version = generation.current;
    if (!cardId || !token || refreshed.current) {
      setFailed(true);
      return;
    }
    refreshed.current = true;
    setLoading(true);
    try {
      const res = await getCardImage(token, cardId);
      if (version === generation.current) {
        setUri(res.image_url);
        setFailed(!res.image_url);
      }
    } catch {
      if (version === generation.current) setFailed(true);
    } finally {
      if (version === generation.current) setLoading(false);
    }
  };

  if (cardId && !token) return null;
  if (uri && !failed) {
    return (
      <Image
        source={{ uri }}
        resizeMode={isSticker ? 'contain' : 'cover'}
        accessibilityLabel={label}
        onError={() => {
          refresh().catch(() => {});
        }}
        style={[
          styles[variant],
          isSticker && (variant === 'detail' || variant === 'sticker') && styles.stickerBg,
        ]}
      />
    );
  }
  return (
    <View style={[styles[variant], styles.placeholder]}>
      {variant === 'thumbnail' || variant === 'preview' ? (
        <Text style={styles.initial}>{fallback}</Text>
      ) : (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={strings.common.reloadImage}
          disabled={loading}
          onPress={event => {
            event.stopPropagation();
            refreshed.current = false;
            refresh().catch(() => {});
          }}
        >
          <Text style={styles.caption}>
            {loading ? strings.common.loadingImage : strings.common.imageLoadError}
          </Text>
        </Pressable>
      )}
    </View>
  );
}

const useStyles = createStyles(({ colors, font, radius }) => ({
  stickerBg: { backgroundColor: colors.stickerTint, borderRadius: radius.control },
  sticker: { width: '100%', height: 200 },
  preview: { width: 76, height: 76, borderRadius: radius.control },
  thumbnail: { width: 44, height: 44, borderRadius: radius.control },
  detail: { width: '100%', height: 210, borderRadius: radius.card },
  flashcard: { width: '100%', maxWidth: 240, height: 176, borderRadius: radius.control },
  placeholder: { alignItems: 'center', justifyContent: 'center', backgroundColor: colors.surfaceMuted },
  initial: { fontSize: font.size.section, fontWeight: font.weight.heavy, color: colors.primaryText },
  caption: { color: colors.muted, fontSize: font.size.small, textAlign: 'center', padding: 8 },
}));
