# Dữ liệu học

## Bộ từ đóng gói

- `assets/data/topics.json`: 10 chủ đề.
- `assets/data/vocab-core.json`: 200 từ/cụm mẫu, 20 mục/chủ đề; giữ 98 ID cũ.
- `src/data/vocabulary.ts`: cung cấp `scenes`, `getScene`, `getScenes`, `allWords`, `Word`, `Scene`.
- Mức CEFR và IPA là nội dung tham khảo; 102 mục bổ sung được đánh dấu `editorial-draft`, chưa được chuyên gia duyệt. Không quảng cáo là từ điển chuẩn hóa hay lộ trình được chứng nhận.
- Bộ từ mẫu, Flashcard và Quiz mẫu nằm sẵn trong app, khách dùng được khi chưa đăng nhập. Mỗi lượt tối đa 10 từ; câu điền từ chỉ được thêm khi ví dụ phù hợp.

## Thẻ cá nhân

Hồ sơ, kho từ và danh sách đến hạn luôn lấy từ máy chủ, chỉ giữ trong bộ nhớ khi app đang mở. App không lưu kho từ xuống máy và không có chế độ học khi mất mạng.

- Mở app khi mất mạng: hiện thông báo lỗi kèm nút tải lại.
- Đang mở mà tải lại bị lỗi: vẫn giữ các thẻ đang có, kho từ hiện dòng báo và nút tải lại.
- Mở lại app sau hơn 1 phút ở nền: tự tải lại hồ sơ, kho từ và từ đến hạn.

Luồng điểm ôn:

1. Tạo `review_id` khi người học chọn mức nhớ.
2. Gửi `review_id`, card và quality lên API. Máy chủ nhận xong thì app mới sang thẻ kế tiếp; không tính lịch SM-2 trên điện thoại.
3. Gửi lỗi thì giữ nguyên thẻ và cho gửi lại đúng `review_id` cùng mức nhớ cũ, nên máy chủ không tính lần ôn thứ hai.

## Phiên đăng nhập

- JWT chỉ nằm trong Keychain/Keystore.
- Đăng xuất xóa JWT, âm thanh đã tải, lịch nhắc học và thư mục `lenvocab-offline` mà các bản app trước để lại.
- Phiên hết hạn (401) thì xóa JWT, âm thanh đã tải và về màn đăng nhập.

## Chuỗi giao diện và tài nguyên

Chuỗi giao diện song ngữ Việt/Anh nằm trong `assets/locales/vi.json` và `assets/locales/en.json` (kèm `preferences.*.json`), được cung cấp có kiểu qua `src/i18n/index.tsx` và lưu ngôn ngữ đã chọn trên thiết bị. Không thêm package mới cho việc này.

Phần chính sách riêng tư, thông tin người vận hành và xóa tài khoản được người dùng tạm hoãn. Các file pháp lý nháp chưa được phép dùng làm chính sách phát hành.
