import type { FlashcardFilter } from '@/api/endpoints';
import type { ReviewAttempt } from '@/services/offline/storage';
import type { Asset } from 'react-native-image-picker';
import type {
  DetectedObject,
  Flashcard,
  ReviewCard,
  ScanResult,
  User,
  UserPreferences,
} from '@/api/contracts';
import type { Word } from '@/data/vocabulary';

/** Tên các màn hình. Thêm màn mới thì khai báo ở đây và trong SCREENS của AppContent. */
export type Screen =
  | 'home'
  | 'camera'
  | 'offline-scan'
  | 'results'
  | 'word'
  | 'saved'
  | 'review'
  | 'flashcards'
  | 'quiz'
  | 'history'
  | 'profile'
  | 'sync'
  | 'onboarding'
  | 'auth';

/** Một lần quét trong lịch sử. Chỉ giữ trong bộ nhớ, tắt app là mất. */
export type ScanEntry = {
  // `asset` và `result` để trống khi mở từ mẫu mà không chụp ảnh.
  id: number;
  sceneId: string;
  asset?: Asset;
  timestamp: number;
  result?: ScanResult;
};

/** Nội dung đang tìm ở kho từ, giữ lại để xem chi tiết xong quay về đúng chỗ cũ. */
export type SavedSearch = {
  query: string;
  filter: FlashcardFilter;
  word: Word;
};

/**
 * Props chung cho mọi màn hình, mỗi màn chỉ lấy trường nó cần.
 * Thêm prop mới: khai báo ở đây rồi truyền giá trị trong khối `props` của AppContent.
 */
export type ScreenProps = {
  // Phiên đăng nhập và mạng.
  token: string | null; // mã đăng nhập gửi kèm API, null là khách hoặc phiên đã hết hạn
  // Đang dùng bản lưu vì mất mạng. Khi đó Profile khóa cài đặt, Word ẩn nút xóa, Saved tìm trên máy.
  offline: boolean;
  // Học offline và đồng bộ điểm ôn.
  cachedCount: number; // số thẻ có trong bản lưu trên máy
  savedAt: string | null; // thời điểm lưu, null nếu chưa có bản lưu
  reviewQueue: ReviewAttempt[]; // các lượt chấm điểm chưa gửi lên máy chủ
  syncReviews: () => Promise<void>; // gửi điểm rồi tải lại dữ liệu
  discardReview: (reviewId: string) => Promise<void>; // bỏ một lượt chờ theo reviewId, điểm đó không được gửi
  syncingReviews: boolean; // đang gửi điểm, dùng để khóa nút
  syncError: string | null; // lỗi khi gửi lên máy chủ, null là không lỗi
  storageError: string | null; // lỗi đọc hoặc ghi bản lưu trên máy, null là không lỗi
  // Chuyển màn hình.
  navigate: (next: Screen) => void; // mở màn hình khác: navigate('saved')
  goBack: () => boolean; // về màn trước, trả false khi đang ở trang chủ
  practiceWords?: Word[]; // từ để làm quiz, undefined khi mở quiz bình thường (QuizScreen)
  startPractice: (words: Word[]) => void; // nhận danh sách từ rồi mở màn quiz (ResultsScreen)
  // Chủ đề mẫu và ảnh đang chọn.
  sceneId: string;
  setSceneId: (id: string) => void; // đổi chủ đề mẫu (CameraScreen, HomeScreen, WordScreen)
  imageUri: string | null; // đường dẫn ảnh đã chụp hoặc chọn, null là đang dùng ảnh mẫu
  scan: () => void; // gửi ảnh cho AI, chưa có ảnh thì mở từ mẫu (CameraScreen)
  // Xem chi tiết một từ.
  wordId: string; // id từ đang xem, bắt đầu bằng 'scan:' nếu là từ vừa quét
  savedSearch?: SavedSearch; // nội dung đang tìm ở kho từ, để quay lại đúng chỗ cũ
  openWord: (id: string, search?: SavedSearch) => void; // mở chi tiết: openWord(id) (HomeScreen, ResultsScreen, SavedScreen)
  // Kho từ đã lưu.
  saved: string[]; // danh sách id đã lưu, để biết một từ đã có trong kho chưa
  totalSaved: number; // tổng số thẻ trong tài khoản, có thể nhiều hơn số đã tải về
  hasMoreCards: boolean; // còn trang thẻ chưa tải (SavedScreen)
  loadingMoreCards: boolean; // đang tải thẻ, dùng để khóa nút "Xem thêm"
  loadMoreCards: () => Promise<void>; // tải trang thẻ kế tiếp
  // Lưu cài đặt, chỉ cần truyền trường muốn đổi.
  onPreferencesChange: (
    preferences: Partial<UserPreferences>,
  ) => Promise<void>;
  preferencesBusy: boolean; // đang lưu cài đặt, dùng để khóa các lựa chọn
  toggleSaved: (id: string) => void; // lưu từ vừa quét, không có chức năng bỏ lưu (ResultsScreen, WordScreen)
  removeCard: (id: string) => Promise<void>; // xóa thẻ khỏi tài khoản (WordScreen)
  // Lịch sử quét.
  history: ScanEntry[]; // các lần đã quét, mới nhất ở đầu (HistoryScreen, ProfileScreen)
  openHistory: (entry: ScanEntry) => void; // mở lại một lần quét (HistoryScreen)
  // Cuộn trang, vì ScrollView nằm ở AppContent.
  scrollToEnd: () => void;
  scrollToTop: () => void;
  // Kết quả quét và chọn vật trong ảnh.
  selectImage: (asset: Asset | null) => void; // đổi ảnh cần quét, truyền null để bỏ ảnh
  scanResult: ScanResult | null; // kết quả AI trả về, null là chưa quét (ResultsScreen, WordScreen)
  scanning: boolean; // đang chờ AI, dùng để khóa nút (CameraScreen)
  selectObject: (item: DetectedObject) => void; // chuyển sang học vật khác trong cùng ảnh (ResultsScreen)
  selectingObject: boolean; // đang lấy từ vựng của vật vừa chọn
  currentScanSaved: boolean; // kết quả đang xem đã lưu đủ cả thẻ và ảnh
  saving: boolean; // đang lưu thẻ và tải ảnh lên
  // Dữ liệu học.
  user: User | null; // hồ sơ người dùng, null là khách hoặc chưa tải xong
  cards: Flashcard[]; // các thẻ đã tải về, chưa chắc là toàn bộ kho
  due: ReviewCard[]; // thẻ đến hạn ôn hôm nay, đã bỏ các thẻ đang chờ gửi điểm
  loadingData: boolean; // đang tải và chưa có gì để hiện
  dataError: string | null; // câu báo lỗi khi tải dữ liệu, null là không lỗi
  reloadData: () => Promise<void>; // tải lại hồ sơ, kho thẻ và thẻ đến hạn
  wordForId: (id: string) => Word; // đổi id thành dữ liệu từ để hiển thị (ResultsScreen, WordScreen)
  // Chấm điểm nhớ (0 đến 5) cho một thẻ. `reviewId` là mã riêng của lượt chấm này.
  submitReview: (
    id: string,
    quality: number,
    reviewId: string,
  ) => Promise<void>;
  // Tài khoản: đăng nhập hoặc đăng ký bằng username.
  onAuth: (
    mode: 'login' | 'register',
    username: string,
    password: string,
    name: string,
    email?: string,
  ) => Promise<void>;
  onGoogleAuth: () => Promise<void>; // đăng nhập bằng Google (AuthScreen)
  onAvatarChange: (photo: Asset | null) => Promise<void>; // đổi ảnh đại diện, null là gỡ ảnh (ProfileScreen)
  onGoogleLink: () => Promise<void>; // gắn Google vào tài khoản đang đăng nhập (ProfileScreen)
  onActivatePlusTrial?: () => Promise<void>;
  plusTrialBusy?: boolean;
  avatarBusy: boolean; // đang đổi ảnh đại diện
  googleLinkBusy: boolean; // đang liên kết Google, dùng để khóa nút
  onLogout: () => Promise<void>; // đăng xuất, còn điểm chưa gửi thì hỏi trước (ProfileScreen)
  onUnauthorized: () => Promise<void>; // gọi khi API trả 401: báo hết phiên và về màn đăng nhập
  onDeleteAccount: () => Promise<void>; // xóa tài khoản trên máy chủ rồi đăng xuất (ProfileScreen)
  deletingAccount: boolean; // đang xóa tài khoản, dùng để khóa nút
  authBusy: boolean; // đang đăng nhập, dùng để khóa ô nhập và nút (AuthScreen)
};
