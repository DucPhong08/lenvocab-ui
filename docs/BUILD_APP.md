# Build và cài thử LenVocab

Bản phát hành (Release) tự gọi backend `https://app-lensvocab.onrender.com` (xem `src/api/client.ts`),
nên cài xong là dùng được, không cần chạy Metro hay máy tính kèm theo.
Render bản miễn phí có thể mất 30–60 giây cho lần gọi đầu sau một lúc không dùng.

---

## 1. Android: build APK

Cần JDK 17 và Android SDK (`ANDROID_HOME`).

```bash
cd android
./gradlew assembleRelease            # Windows: gradlew.bat assembleRelease
```

- File ra: `android/app/build/outputs/apk/release/app-release.apk`
- Cài qua cáp: `adb install -r android/app/build/outputs/apk/release/app-release.apk`
- Chỉ cài cho điện thoại thật thì thêm `-PreactNativeArchitectures=arm64-v8a` để APK nhỏ hơn.
- Lỗi lạ do build cũ: `./gradlew clean` rồi build lại.

Bản release hiện ký bằng khóa debug (`android/app/build.gradle`), đủ để cài thử và gửi bạn bè.
Muốn đưa lên Google Play phải tạo keystore riêng (https://reactnative.dev/docs/signed-apk-android)
và thêm SHA-1 mới vào OAuth client Android trên Google Cloud, nếu không đăng nhập Google báo `DEVELOPER_ERROR`.

---

## 2. iPhone: cài thử miễn phí (không TestFlight)

TestFlight cần tài khoản Apple Developer trả phí (99 USD/năm) và máy Mac.
Cách miễn phí: GitHub build file `.ipa` chưa ký, rồi tự ký bằng Apple ID thường qua **Sideloadly** trên Windows.

Giới hạn của Apple ID miễn phí:

- App **hết hạn sau 7 ngày**, phải cài lại.
- Tối đa **3 app** tự ký trên một Apple ID.
- Cần bật **Developer Mode** trên iPhone (iOS 16 trở lên).
- Đăng nhập Google trên iPhone đã có iOS Client ID và URL scheme trong source. Cần build và cài lại IPA mới
  để nhận cấu hình này; Bundle ID của bản cài phải khớp OAuth iOS (`com.lenvocab.app`).

### Bước 1: Build `.ipa` trên GitHub Actions

Workflow: `.github/workflows/ios-unsigned-ipa.yml` (repo public nên chạy miễn phí).

1. Vào https://github.com/DucPhong08/lenvocab-ui/actions
2. Cột trái chọn **iOS unsigned IPA** (đừng bấm *New workflow*, đó là trang chọn mẫu khác).
3. Bấm **Run workflow** → giữ branch `main` → **Run workflow**.
4. Đợi khoảng 20–40 phút đến khi có dấu ✅.
5. Mở lần chạy đó, kéo xuống **Artifacts**, tải `LenVocab-unsigned-ipa`, giải nén được `LenVocab-unsigned.ipa`.
   Artifact chỉ giữ 7 ngày.

Không thấy workflow ở cột trái: vào **Settings → Actions → General** → chọn *Allow all actions and reusable workflows*.
Build lỗi: mở bước báo đỏ, chép đoạn log cuối để sửa workflow.

### Bước 2: Cài Sideloadly trên Windows

1. Cài **iTunes** và **iCloud** bản tải từ trang Apple
   (https://www.apple.com/itunes/ → mục Windows, chọn bản 64-bit), **không** lấy bản Microsoft Store.
   Sideloadly cần driver của bản này để thấy iPhone.
2. Tải và cài **Sideloadly**: https://sideloadly.io
3. Nên dùng một **Apple ID phụ** để ký (Sideloadly cần đăng nhập Apple ID).

### Bước 3: Ký và cài lên iPhone

1. Cắm iPhone vào máy bằng cáp, mở khóa máy, bấm **Tin cậy máy tính này** (Trust) và nhập mật mã.
2. Mở Sideloadly, kiểm tra ô thiết bị đã hiện tên iPhone.
3. Kéo file `LenVocab-unsigned.ipa` vào ô IPA.
4. Ô **Apple account**: nhập Apple ID.
5. Bấm **Start** → nhập mật khẩu Apple ID → nhập mã 2FA nếu được hỏi.
6. Đợi đến khi Sideloadly báo **Done**.

### Bước 4: Mở app trên iPhone

1. **Cài đặt → Quyền riêng tư & Bảo mật → Chế độ nhà phát triển → Bật**, khởi động lại máy, xác nhận **Bật**.
   (Mục này chỉ hiện sau khi đã cài một app tự ký.)
2. **Cài đặt → Cài đặt chung → VPN & Quản lý thiết bị** → chọn Apple ID của bạn → **Tin cậy**.
3. Mở **LenVocab**.

### Sau 7 ngày

App báo không mở được thì cắm lại máy, chạy lại Bước 3 với cùng file `.ipa` và cùng Apple ID.
Giữ nguyên bundle ID thì dữ liệu trong app vẫn còn.
Nếu artifact trên GitHub đã hết hạn, chạy lại Bước 1 để có file mới.

### Lỗi hay gặp

| Hiện tượng | Cách xử lý |
|---|---|
| Sideloadly không thấy iPhone | Cài lại iTunes bản từ trang Apple, đổi cáp/cổng USB, bấm lại *Tin cậy* trên iPhone |
| Báo vượt giới hạn app / App ID | Apple ID miễn phí chỉ 3 app và 10 App ID mỗi 7 ngày: gỡ bớt app tự ký hoặc dùng Apple ID khác |
| Mở app báo "Nhà phát triển không được tin cậy" | Làm lại Bước 4 mục 2 |
| Không thấy mục *Chế độ nhà phát triển* | Cài app bằng Sideloadly trước, mục này mới hiện |
| App mở rồi thoát ngay sau 7 ngày | Hết hạn chữ ký, cài lại theo mục *Sau 7 ngày* |
