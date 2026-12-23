import { useEffect, useState } from 'react';
import { Image, Pressable, StyleSheet, Text, View } from 'react-native';
import type { Box, DetectedObject } from '@/api/contracts';
import { useI18n } from '@/i18n';
import { focusBox } from '@/services/images/prepareCardImage';
import { createStyles } from '@/theme';

/** Vị trí thật của ảnh khi hiển thị vừa khít trong khung w × h, để đặt khung vật thể đúng chỗ. */
function containRect(w: number, h: number, imgW: number, imgH: number) {
  // Thu phóng theo cạnh chật hơn để ảnh nằm trọn trong khung, phần thừa chia đều hai bên.
  const scale = Math.min(w / imgW, h / imgH);
  const rw = imgW * scale;
  const rh = imgH * scale;
  return { left: (w - rw) / 2, top: (h - rh) / 2, width: rw, height: rh };
}

/**
 * Xem trước vùng ảnh sẽ dùng cho thẻ. `box` là khung của AI, theo tỉ lệ 0 đến 1.
 * Chỉ phóng và dịch ảnh trong khung, không tạo file mới.
 */
export function CropPreview({ uri, box: objectBox }: { uri: string; box: Box }) {
  const { styles } = useStyles();
  const { results } = useI18n().strings;
  // Kích thước thật của ảnh, để giữ đúng tỉ lệ của vùng cắt.
  const [size, setSize] = useState({ width: 1, height: 1 });
  const [width, setWidth] = useState(0);

  useEffect(() => {
    // Đọc kích thước thật của ảnh, rời màn hình thì bỏ kết quả.
    let active = true;
    Image.getSize(
      uri,
      (w, h) => active && setSize({ width: w, height: h }),
      () => {},
    );
    return () => {
      active = false;
    };
  }, [uri]);

  // Cùng cách nới khung như lúc lưu, để xem trước đúng với ảnh của thẻ.
  const box = focusBox(objectBox, size.width, size.height);
  // Chiều cao theo tỉ lệ vùng cắt, tối đa 170.
  const height = Math.min(170, (width * (size.height * box.height)) / (size.width * box.width));
  const frame = containRect(width || 1, height || 1, size.width * box.width, size.height * box.height);

  return (
    <View
      onLayout={e => setWidth(e.nativeEvent.layout.width)}
      // Lần vẽ đầu chưa biết bề rộng nên tạm dùng chiều cao 170.
      style={[styles.crop, { height: height || 170 }]}
    >
      {!!width && (
        <View
          // Cửa sổ nhỏ đúng bằng vùng cắt, phần ảnh nằm ngoài bị ẩn.
          testID="crop-window"
          style={[
            styles.cropWindow,
            { left: frame.left, top: frame.top, width: frame.width, height: frame.height },
          ]}
        >
          <Image
            source={{ uri }}
            accessibilityLabel={results.cropRegionLabel}
            style={[
              styles.absImg,
              {
                // Phóng ảnh to lên rồi dịch ngược sang trái và lên trên,
                // để vùng cắt nằm khớp với cửa sổ.
                width: frame.width / box.width,
                height: frame.height / box.height,
                left: -(box.left * frame.width) / box.width,
                top: -(box.top * frame.height) / box.height,
              },
            ]}
          />
        </View>
      )}
    </View>
  );
}

/**
 * Ảnh có các khung đánh số và danh sách nút để chọn vật cần học.
 * Chỉ hiện vật có đủ khung và selection_token. `onSelect` nhận vật được chọn.
 */
export function ObjectPicker({
  uri,
  objects,
  selectedId,
  busy,
  onSelect,
}: {
  uri: string;
  objects: DetectedObject[];
  selectedId?: string | null;
  busy: boolean;
  onSelect: (item: DetectedObject) => void;
}) {
  const { styles } = useStyles();
  const { results } = useI18n().strings;
  const [size, setSize] = useState({ width: 1, height: 1 });
  const [width, setWidth] = useState(0);
  // Vị trí thật của ảnh trong khung cao 290, dùng để đặt các ô chọn đúng chỗ.
  const rect = containRect(width || 1, 290, size.width, size.height);
  // Chỉ giữ vật vừa có vị trí vừa có mã để chọn.
  const choices = objects.filter(item => item.bounding_box && item.selection_token);

  return (
    <View>
      {/* Ảnh, và các ô đánh số nằm đè lên từng vật. */}
      <View onLayout={e => setWidth(e.nativeEvent.layout.width)} style={styles.scene}>
        <Image
          source={{ uri }}
          style={StyleSheet.absoluteFill}
          resizeMode="contain"
          accessibilityLabel={results.pickerImageLabel}
          onLoad={e => setSize(e.nativeEvent.source)}
        />
        {choices.map((item, i) => {
          const box = item.bounding_box!;
          const active = item.object_id === selectedId;
          return (
            <Pressable
              key={item.object_id}
              accessibilityRole="button"
              accessibilityLabel={results.selectBoxLabel(item.keyword, i + 1)}
              accessibilityState={{ selected: active, disabled: busy }}
              disabled={busy}
              onPress={() => onSelect(item)}
              style={[
                styles.box,
                active && styles.selected,
                {
                  // Đổi vị trí từ tỉ lệ 0 đến 1 sang tọa độ trên màn hình.
                  left: rect.left + box.left * rect.width,
                  top: rect.top + box.top * rect.height,
                  width: box.width * rect.width,
                  height: box.height * rect.height,
                },
              ]}
            >
              <Text style={[styles.number, active && styles.activeNumber]}>{i + 1}</Text>
            </Pressable>
          );
        })}
      </View>
      <Text style={styles.hint}>
        {busy ? results.processingSelection : results.pickerHint}
      </Text>
      {/* Danh sách nút có tên vật, dễ bấm hơn khi các ô trên ảnh quá nhỏ hoặc chồng nhau. */}
      <View style={styles.choices}>
        {choices.map((item, i) => {
          const active = selectedId === item.object_id;
          return (
            <Pressable
              key={item.object_id}
              accessibilityRole="button"
              accessibilityLabel={results.selectChipLabel(item.keyword, i + 1)}
              accessibilityState={{ selected: active, disabled: busy }}
              disabled={busy}
              onPress={() => onSelect(item)}
              style={[styles.chip, active && styles.activeChip]}
            >
              <Text style={[styles.chipText, active && styles.activeText]}>
                {i + 1}. {item.keyword}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

// Style riêng của file này.
const useStyles = createStyles(({ colors, font, radius, space }) => ({
  cropWindow: { position: 'absolute', overflow: 'hidden' },
  absImg: { position: 'absolute' },
  scene: {
    height: 290,
    borderRadius: radius.card,
    overflow: 'hidden',
    backgroundColor: colors.surfaceMuted,
  },
  box: {
    position: 'absolute',
    borderWidth: 1.5,
    borderColor: colors.surface,
    borderRadius: radius.sm,
  },
  selected: {
    borderWidth: 3,
    borderColor: colors.accent,
    backgroundColor: colors.selectionFill,
  },
  number: {
    alignSelf: 'flex-start',
    backgroundColor: colors.surface,
    color: colors.primaryText,
    paddingHorizontal: 5,
    ...font.badge,
    borderRadius: 4,
  },
  activeNumber: { backgroundColor: colors.accent, color: colors.text },
  hint: { color: colors.muted, fontSize: font.size.caption, marginTop: 10, marginBottom: 9 },
  choices: { flexDirection: 'row', flexWrap: 'wrap', gap: 7 },
  chip: {
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: radius.control,
    paddingHorizontal: space.md,
    paddingVertical: 10,
    minHeight: 44,
    justifyContent: 'center',
    backgroundColor: colors.surface,
  },
  activeChip: { backgroundColor: colors.primary, borderColor: colors.primaryText },
  chipText: { color: colors.primaryText, ...font.captionStrong },
  activeText: { color: colors.onPrimary },
  crop: {
    overflow: 'hidden',
    borderRadius: radius.control,
    backgroundColor: colors.surfaceMuted,
    marginVertical: space.md,
  },
}));
