import { createStyles } from '@/theme';

/**
 * Style chung cho trang chủ, màn quét, màn kết quả và chi tiết từ.
 * Cách dùng: const { styles, colors } = useStyles();
 * Màu, cỡ chữ và khoảng cách lấy từ src/theme, muốn đổi cho cả app thì sửa ở đó.
 */
export const useStyles = createStyles(({ colors, font, space, radius, surfaceCard }) => ({
  // Dùng chung: chiếm hết chỗ trống, khoảng cách trên nút, nút xóa màu đỏ.
  fill: { flex: 1 },
  actionTop12: { marginTop: space.md },
  dangerButton: { marginTop: space.md, borderColor: colors.error },
  dangerButtonText: { color: colors.error },
  practiceAction: { marginBottom: space.lg },
  // Trang chủ.
  homeActions: { gap: space.md, marginTop: space.lg, marginBottom: space.xl },
  homeTitle: { ...font.heading, color: colors.text, marginBottom: space.xs },
  homeSummary: { ...font.body, color: colors.muted },
  sampleLink: {
    minHeight: 48,
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: space.md,
  },
  sampleLinkText: { ...font.action, color: colors.primaryText },
  // Màn kết quả: hàng lọc trình độ.
  levelFilters: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm, marginBottom: space.md },
  levelCaption: { ...font.note, color: colors.muted, marginBottom: space.lg },
  // Màn chi tiết từ: sticker ở đầu trang.
  wordSticker: {
    backgroundColor: colors.stickerTint,
    borderRadius: radius.lg,
    padding: space.md,
    marginBottom: space.xl,
  },
  // Trang chủ: hàng trên cùng và ảnh đại diện.
  homeTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: space.lg,
  },
  avatar: {
    width: 44,
    height: 44,
    borderRadius: radius.pill,
    backgroundColor: colors.primaryTint,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: {
    fontSize: font.size.avatar,
    fontWeight: font.weight.heavy,
    color: colors.primaryText,
  },
  demoNote: { color: colors.muted, ...font.note, marginBottom: space.md },
  // Màn quét: ảnh xem trước và các nút.
  cameraSection: { gap: space.md, marginBottom: space.lg },
  sampleCard: {
    gap: space.md,
    paddingTop: space.xl,
    marginBottom: space.lg,
    borderTopWidth: 1,
    borderTopColor: colors.line,
  },
  sampleTitle: { ...font.title, color: colors.text },
  cameraPhoto: {
    height: 196,
    overflow: 'hidden',
    borderRadius: radius.lg,
    backgroundColor: colors.surfaceMuted,
  },
  cameraImage: { width: '100%', height: '100%' },
  captureRow: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  captureAction: { flexGrow: 1, flexBasis: 128, paddingHorizontal: space.sm },
  cameraCaption: { fontSize: font.size.caption, textAlign: 'center', color: colors.muted },
  // Màn quét: danh sách chủ đề mẫu.
  scenePicker: { gap: space.sm },
  sceneChoice: {
    width: 110,
    backgroundColor: colors.surface,
    padding: space.xs,
    borderRadius: radius.control,
    borderWidth: 2,
    borderColor: colors.line,
  },
  sceneSelected: { borderColor: colors.primaryText },
  sceneThumb: { height: 68, width: '100%', borderRadius: radius.sm },
  sceneLabel: {
    fontSize: font.size.badge,
    fontWeight: font.weight.bold,
    textAlign: 'center',
    marginTop: space.sm,
    color: colors.text,
  },
  scenePressed: { opacity: 0.78 },
  // Màn kết quả: ảnh lớn và phần chữ đè lên ảnh.
  resultImageWrap: {
    height: 226,
    borderRadius: radius.lg,
    overflow: 'hidden',
    backgroundColor: colors.surfaceMuted,
    marginBottom: space.lg,
  },
  sampleSceneImage: { height: 176 },
  resultImage: { width: '100%', height: '100%' },
  resultOverlay: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    backgroundColor: colors.overlay,
    padding: space.lg,
    gap: space.xs,
  },
  resultImageTitle: {
    fontSize: font.size.brand,
    fontWeight: font.weight.heavy,
    color: colors.onOverlay,
  },
  resultInfoCaption: { fontSize: font.size.caption, color: colors.muted, marginTop: space.md },
  // Màn kết quả: chọn vật trong ảnh.
  detectedHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: space.sm,
    marginBottom: space.sm,
  },
  detectedSelected: { ...font.captionStrong, color: colors.primaryText, flexShrink: 1 },
  // Màn chi tiết từ: trình độ, từ, phiên âm, nghĩa và ví dụ.
  wordFeature: { gap: space.sm, marginBottom: space.xl, alignItems: 'flex-start' },
  levelPill: {
    borderRadius: radius.sm,
    backgroundColor: colors.primaryTint,
    paddingHorizontal: space.md,
    paddingVertical: space.xs,
  },
  levelText: { ...font.badge, color: colors.primaryText },
  bigWord: {
    color: colors.text,
    fontSize: font.size.word,
    ...font.display,
    letterSpacing: -1,
    maxWidth: '100%',
  },
  ipa: { color: colors.muted, fontSize: font.size.subtitle },
  detailBlock: { gap: space.md, marginBottom: space.xl },
  meaning: { color: colors.text, ...font.heading },
  example: {
    paddingVertical: space.sm,
    paddingLeft: space.lg,
    gap: space.md,
    borderLeftWidth: 4,
    borderLeftColor: colors.accent,
  },
  exampleRow: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  exampleEnglish: {
    fontSize: font.size.reading,
    lineHeight: font.line.example,
    color: colors.text,
    fontWeight: font.weight.bold,
  },
  exampleVietnamese: { ...font.description, color: colors.muted },
  // Màn chi tiết từ: khung mẹo ghi nhớ.
  tip: {
    flexDirection: 'row',
    gap: space.sm,
    backgroundColor: colors.accentTint,
    borderRadius: radius.control,
    padding: space.lg,
  },
  tipText: { flex: 1, ...font.body, color: colors.text },
  // Màn chi tiết từ: lối mở chủ đề.
  source: {
    ...surfaceCard,
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    padding: space.sm,
  },
  sourceImage: { width: 54, height: 54, borderRadius: radius.sm },
  sourceTitle: { ...font.label, color: colors.text },
  sourceCaption: { fontSize: font.size.caption, color: colors.muted, marginTop: space.xs },
  ipaRow: { flexDirection: 'row', alignItems: 'center', gap: space.xs, marginTop: space.xs },
}));
