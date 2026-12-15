# LenVocab Mobile

Ứng dụng React Native (iOS & Android) giúp học từ vựng tiếng Anh từ hình ảnh thực tế, hỗ trợ tách sticker vật thể, song ngữ Việt–Anh và ôn tập lặp lại ngắt quãng (SM-2) ngay cả khi ngoại tuyến.

## Tính năng chính

- **Quét ảnh AI & chọn đa vật thể:** Chụp ảnh hoặc chọn từ thư viện, chạm chọn từng vật thể phát hiện được và lưu thẻ kèm sticker PNG viền trắng.
- **Tài khoản linh hoạt & bảo mật:** Đăng ký/đăng nhập bằng `username` + mật khẩu (email tùy chọn), đăng nhập/liên kết Google OAuth và lưu phiên an toàn trong Keychain.
- **Học ngoại tuyến & đồng bộ hai chiều:** Khám phá 200 từ mẫu A2–B2 không cần mạng; tự động lưu bản nháp kho từ trên máy (2 slot chống hỏng file) và xếp hàng đồng bộ lượt ôn SM-2 khi có mạng lại.
- **Ôn nhanh & Quiz phản xạ:** Lật thẻ SM-2 theo lịch đến hạn, làm trắc nghiệm kèm bài tập điền từ theo ngữ cảnh, phát âm chuẩn Amazon Polly với tốc độ `0.75x` / `1x` / `1.25x`.
- **Song ngữ hoàn chỉnh:** Chuyển đổi tức thì giữa Tiếng Việt và Tiếng Anh trên toàn bộ màn hình, thông báo và nhãn trợ năng (Accessibility).

## Yêu cầu & Cài đặt

- Node.js `>= 22.11.0`, Android Studio (Android) hoặc macOS + Xcode + Bundler (iOS).

```bash
npm ci
# Riêng iOS:
bundle install && cd ios && bundle exec pod install && cd ..
```

## Chạy ứng dụng & Kiểm tra chất lượng

```bash
# Khởi động Metro và chạy trên thiết bị/giả lập
npm start
npm run android
npm run ios

# Kiểm tra kiểu, lint và toàn bộ test suite
npx tsc --noEmit
npm run lint
npm test -- --watchAll=false --runInBand
```

## Kiến trúc mã nguồn gọn nhẹ (`src/`)

```text
src/
├── api/
│   ├── client.ts             # HTTP client (AbortController timeout), API_ORIGIN & ApiError
│   ├── contracts.ts          # Kiểu dữ liệu snake_case khớp 1:1 với FastAPI backend
│   ├── endpoints.ts          # Toàn bộ hàm gọi REST API (auth, vision, flashcards, review, users)
│   ├── getApiErrorMessage.ts # Ánh xạ mã lỗi backend sang thông báo thân thiện
│   └── wordMappers.ts        # Chuyển đổi Flashcard / ScanResult sang mô hình Word của UI
├── app/
│   ├── AppContent.tsx        # App shell, điều hướng màn hình, lịch sử Back & xử lý phiên 401
│   ├── AppTabs.tsx           # Thanh điều hướng 5 tab chính & style khung ứng dụng
│   └── hooks/                # Quản lý phiên (Keychain), SWR kho từ, luồng quét AI & đồng bộ offline
├── components/
│   ├── Chrome.tsx            # Thành phần nền tảng: TopBar, Brand, StudyCard, ChoiceChip, EmptyState...
│   ├── PrimaryButton.tsx     # Nút hành động chính / phụ
│   ├── ObjectPicker.tsx      # Khung chọn đa vật thể trên ảnh & xem trước vùng cắt
│   ├── CardImage.tsx         # Hiển thị ảnh thẻ / sticker kèm tự làm mới signed URL khi hết hạn
│   ├── CardPhoto.tsx         # Thêm, đổi hoặc xóa ảnh cá nhân trên thẻ đã lưu
│   ├── WordRow.tsx & WordGrid.tsx # Thẻ từ dạng danh sách và lưới 2 cột
│   └── LottieAnimation.tsx   # Hoạt ảnh tôn trọng cài đặt người dùng & Reduce Motion
├── data/vocabulary.ts        # Kho 200 từ mẫu A2–B2, 10 chủ đề cảnh mẫu & bộ chọn
├── hooks/                    # Phát âm thanh có bộ đệm file (useAudio) & hiệu ứng SFX (useEffects)
├── i18n/index.tsx            # Hệ thống đa ngôn ngữ Việt/Anh lưu trạng thái trên thiết bị
├── screens/
│   ├── discover/             # HomeScreen, CameraScreen, OfflineScanScreen, ResultsScreen, WordScreen
│   ├── learn/                # ReviewScreen, FlashcardsScreen, QuizScreen, SavedScreen, HistoryScreen
│   └── account/              # ProfileScreen, AuthScreen, SyncScreen, OnboardingScreen
├── services/                 # Lưu trữ offline 2-slot, đồng bộ hàng đợi ôn, cắt ảnh EXIF, Google Sign-In, nhắc học
├── specs/                    # TurboModule spec cho nhận diện vật thể offline trên Android
├── theme/index.tsx           # Bảng màu tự cân bằng tương phản WCAG, typography tỉ lệ động & createStyles
├── types/screen.ts           # Hợp đồng kiểu điều hướng & ScreenProps dùng chung
└── utils/                    # Giải mã JWT, tạo UUID, chuẩn hóa thông báo lỗi & phát SFX
```

Import nội bộ dùng alias `@/`, ví dụ:

```ts
import { getMe } from '@/api/endpoints';
```

Địa chỉ backend mặc định (`API_ORIGIN`) được cấu hình tại [`src/api/client.ts`](src/api/client.ts). Xem thêm tài liệu chi tiết tại [`docs/GOOGLE_SIGN_IN.md`](docs/GOOGLE_SIGN_IN.md) và [`docs/CARD_IMAGES.md`](docs/CARD_IMAGES.md).
