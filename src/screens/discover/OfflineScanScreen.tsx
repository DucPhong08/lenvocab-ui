import { useCallback, useEffect, useRef, useState } from 'react';
import { Image, Text, useWindowDimensions, View } from 'react-native';
import type { Asset } from 'react-native-image-picker';
import en from '../../../assets/locales/offline-scan.en.json';
import vi from '../../../assets/locales/offline-scan.vi.json';
import labelsVi from '../../../assets/models/labels.vi.json';
import { EmptyState, TopBar } from '@/components/Chrome';
import { PrimaryButton } from '@/components/PrimaryButton';
import { fmt, useI18n } from '@/i18n';
import {
  detectOffline,
  offlineScanAvailable,
  scanSettings,
} from '@/services/vision/offlineVision';
import type { DetectionResult } from '@/specs/NativeOfflineVision';
import { createStyles } from '@/theme';
import type { ScreenProps } from '@/types/screen';
import { errorMessage } from '@/utils/common';
import { PhotoActions } from './CameraScreen';

/** Chuỗi riêng của màn này, tách khỏi bộ chuỗi chung. Dùng text[locale] để lấy theo ngôn ngữ. */
const text = { vi, en };

/** Nút mở màn quét offline, tự ẩn khi app không hỗ trợ. */
export function OfflineScanEntry({ onPress }: { onPress: () => void }) {
  const { locale } = useI18n();
  const { styles } = useStyles();
  if (!offlineScanAvailable) return null;
  return (
    <PrimaryButton
      label={text[locale].entry}
      onPress={onPress}
      variant="secondary"
      style={styles.entry}
    />
  );
}

/** Quét ảnh bằng model trên máy, không cần mạng. Chỉ hiện tên vật, không tạo thẻ. */
export function OfflineScanScreen({ navigate, goBack, user, offline }: ScreenProps) {
  const { styles } = useStyles();
  const { locale } = useI18n();
  const copy = text[locale];
  const settings = scanSettings(user); // số vật tối đa và mức tin cậy tối thiểu
  const window = useWindowDimensions();
  const [asset, setAsset] = useState<Asset | null>(null); // ảnh đang chọn
  const [result, setResult] = useState<DetectionResult | null>(null); // kết quả nhận diện
  const [error, setError] = useState<string | null>(null); // câu báo lỗi
  const [busy, setBusy] = useState(false); // đang nhận diện
  // Tăng khi đổi ảnh hoặc cài đặt, để bỏ kết quả của lần chạy cũ.
  const request = useRef(0);
  // Module native không có hàm hủy, nên chặn chạy chồng lên nhau.
  const inFlight = useRef(false);
  const mounted = useRef(true); // màn hình còn mở không

  useEffect(() => {
    // Rời màn hình thì đánh dấu, để kết quả về muộn không cập nhật state nữa.
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);

  useEffect(() => {
    // Đổi cài đặt hoặc đổi tài khoản thì kết quả cũ không còn đúng.
    request.current++;
    setResult(null);
    setError(null);
  }, [settings.max_detected_objects, settings.confidence_threshold, user?.id]);

  /** Đổi ảnh: xóa kết quả và lỗi của ảnh trước. */
  const selectImage = useCallback((photo: Asset | null) => {
    request.current++;
    setAsset(photo);
    setResult(null);
    setError(null);
  }, []);

  const back = goBack ?? (() => navigate('camera'));
  /** Nhận diện ảnh đang chọn, chỉ nhận kết quả của lần bấm mới nhất. */
  const detect = async () => {
    if (!asset || inFlight.current) return;
    const version = ++request.current;
    inFlight.current = true;
    setBusy(true);
    setError(null);
    setResult(null);
    try {
      const data = await detectOffline(asset, settings);
      if (mounted.current && request.current === version) setResult(data);
    } catch (cause) {
      if (mounted.current && request.current === version) setError(errorMessage(cause));
    } finally {
      inFlight.current = false;
      if (mounted.current) setBusy(false);
    }
  };

  if (!offlineScanAvailable) {
    // App được build không kèm module quét offline.
    return (
      <EmptyState
        title={copy.unavailable}
        description={copy.unavailableHint}
        action={copy.back}
        onPress={back}
      />
    );
  }

  // Kích thước ảnh lấy từ kết quả hoặc từ ảnh đã chọn, chưa biết thì tạm coi là 4:3.
  const w = result?.width ?? asset?.width ?? 4;
  const h = result?.height ?? asset?.height ?? 3;
  const ratio = w > 0 && h > 0 ? w / h : 4 / 3;
  // Bề rộng khung ảnh, giới hạn để ảnh dọc không cao quá màn hình.
  const previewW = Math.max(1, Math.min(window.width - 48, Math.min(360, window.height * 0.42) * ratio));

  return (
    <>
      <TopBar title={copy.title} onBack={back} />
      <Text style={styles.body}>
        {fmt(copy.intro, {
          categories: Object.keys(labelsVi).length,
          max: settings.max_detected_objects,
        })}
      </Text>
      <PhotoActions selectImage={selectImage} hasPhoto={!!asset?.uri} busy={busy} />
      {asset?.uri ? (
        <View style={[styles.photo, { aspectRatio: ratio, width: previewW }]}>
          <Image
            source={{ uri: asset.uri }}
            accessibilityLabel={copy.photo}
            style={styles.image}
            resizeMode="contain"
          />
          {/* Khung quanh từng vật. Vị trí là phần trăm nên khớp với ảnh ở mọi kích thước. */}
          {result?.objects.map((item, i) => (
            <View
              key={`${item.labelId}-${i}`}
              pointerEvents="none"
              style={[
                styles.box,
                {
                  left: `${item.box.left * 100}%`,
                  top: `${item.box.top * 100}%`,
                  width: `${item.box.width * 100}%`,
                  height: `${item.box.height * 100}%`,
                },
              ]}
            >
              <Text style={styles.boxLabel}>{i + 1}</Text>
            </View>
          ))}
        </View>
      ) : (
        <Text style={styles.note}>{copy.hint}</Text>
      )}
      {asset?.uri && (
        <PrimaryButton label={busy ? copy.busy : copy.scan} onPress={detect} disabled={busy} />
      )}
      {!!error && (
        <Text accessibilityLiveRegion="polite" style={styles.error}>
          {error}
        </Text>
      )}
      {/* Kết quả: số vật, thời gian xử lý, rồi tên từng vật kèm độ tin cậy. */}
      {result && (
        <View accessibilityLiveRegion="polite" style={styles.results}>
          <Text style={styles.note}>
            {result.objects.length} {locale === 'vi' ? 'vật' : 'objects'} ·{' '}
            {Math.round(result.elapsedMs)} ms
          </Text>
          {result.objects.length ? (
            // Có nghĩa tiếng Việt cho nhãn đó thì hiện thêm.
            result.objects.map((item, i) => (
              <Text key={`${item.labelId}-${i}`} style={styles.label}>
                {i + 1}. {item.label}
                {(user?.preferences.target_language ?? locale) === 'vi' && item.label in labelsVi
                  ? ` · ${labelsVi[item.label as keyof typeof labelsVi]}`
                  : ''}{' '}
                · {Math.round(item.score * 100)}%
              </Text>
            ))
          ) : (
            <EmptyState title={copy.empty} description={copy.retry} />
          )}
        </View>
      )}
      {/* Ghi chú về giới hạn của chế độ offline và nguồn cài đặt đang dùng. */}
      <Text style={styles.note}>{copy.limit}</Text>
      <Text style={styles.note}>
        {user?.scan_settings ? (offline ? copy.cached : copy.synced) : copy.defaults}
      </Text>
      <PrimaryButton
        label={copy.settings}
        variant="secondary"
        onPress={() => navigate('profile')}
      />
    </>
  );
}

// Style riêng của màn này.
const useStyles = createStyles(({ colors, font, radius, space }) => ({
  entry: { marginTop: space.md },
  body: { ...font.body, color: colors.text, marginBottom: space.lg },
  photo: {
    position: 'relative',
    alignSelf: 'center',
    maxWidth: '100%',
    width: '100%',
    backgroundColor: colors.surfaceMuted,
    marginBottom: space.lg,
    overflow: 'hidden',
    borderRadius: radius.control,
  },
  image: { width: '100%', height: '100%' },
  box: { position: 'absolute', borderWidth: 3, borderColor: colors.primary },
  boxLabel: {
    ...font.note,
    position: 'absolute',
    top: 0,
    left: 0,
    width: 20,
    height: 20,
    fontSize: 12,
    lineHeight: 20,
    textAlign: 'center',
    backgroundColor: colors.primary,
    color: colors.onPrimary,
  },
  note: { ...font.note, color: colors.muted, marginVertical: space.md },
  error: { ...font.body, color: colors.error, marginVertical: space.md },
  results: { gap: space.md, marginTop: space.md },
  label: { ...font.label, color: colors.text },
}));
