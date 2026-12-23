# LenVocab Mobile

Ứng dụng React Native học từ vựng tiếng Anh từ ảnh chụp: chụp một vật, app nhận diện và tạo thẻ từ, sau đó ôn lại theo lịch SM-2.

## Chức năng

- Chụp hoặc chọn ảnh, chọn vật trong ảnh, lưu thẻ kèm vùng ảnh của vật đó.
- Đăng ký bằng username và mật khẩu (email tùy chọn), có thể liên kết Google. Phiên đăng nhập lưu trong Keychain.
- Ôn thẻ đến hạn bằng hai nút "Chưa nhớ" / "Nhớ rồi", mỗi nút ghi sẵn khi nào sẽ ôn lại (theo SM-2 của backend), và làm quiz trắc nghiệm có một câu điền từ theo ngữ cảnh.
- Khi chưa đăng nhập vẫn dùng được 200 từ mẫu A1–B2, không cần mạng.
- Mất mạng vẫn xem được kho từ đã tải và chấm điểm ôn; lượt ôn được gửi lại khi có mạng.
- Giao diện tiếng Việt và tiếng Anh.

## Cài đặt và chạy

Cần Node.js `>= 22.11.0`, Android Studio (Android) hoặc Xcode (iOS).

```bash
npm ci
npm start          # Metro
npm run android    # hoặc npm run ios
```

Riêng iOS: `bundle install && cd ios && bundle exec pod install`.

## Kiểm tra

```bash
npm test           # kiểm tra kiểu, ESLint và kiểm thử tự động
npx jest           # chỉ chạy kiểm thử tự động trong __tests__/
```

## Cấu trúc `src/`

```text
api/          client.ts (fetch + timeout), endpoints.ts (các API), contracts.ts (kiểu dữ liệu snake_case)
app/          AppContent.tsx (điều hướng, phiên 401), AppTabs.tsx, hooks/ (phiên, dữ liệu học, quét ảnh, offline)
components/   Chrome.tsx (nút, tiêu đề, List, EmptyState...), WordRow, CardImage, CardPhoto, ObjectPicker
data/         vocabulary.ts: từ mẫu và cảnh mẫu
hooks/        useAudio (phát âm), useEffects (âm thanh hiệu ứng, giảm chuyển động)
i18n/         index.tsx, chuỗi nằm ở assets/locales/{vi,en}.json
screens/      discover/ (trang chủ, quét, kết quả, chi tiết từ), learn/ (ôn tập, flashcard, quiz, kho từ), account/
services/     lưu offline, đồng bộ lượt ôn, xử lý ảnh, Google Sign-In, nhắc học
theme/        màu, cỡ chữ, khoảng cách và createStyles
```

Import nội bộ dùng alias `@/`, ví dụ `import { getMe } from '@/api/endpoints'`.

Địa chỉ backend (`API_ORIGIN`) nằm ở `src/api/client.ts`: bản dev gọi `localhost:8000`, bản phát hành gọi máy chủ Render. Tài liệu thêm: [Google Sign-In](docs/GOOGLE_SIGN_IN.md), [ảnh của thẻ](docs/CARD_IMAGES.md), [học offline](docs/OFFLINE_LEARNING.md), [hướng dẫn giao diện](docs/UI_GUIDE.md).
