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

/** Props chung cho mọi màn hình, tạo một lần trong AppContent. Mỗi màn chỉ lấy trường nó cần. */
export type ScreenProps = {
  // Phiên đăng nhập và mạng. Giá trị của từng trường được giải thích kỹ ở khối props trong AppContent.
  token: string | null; // null là khách
  offline?: boolean; // đang dùng bản lưu trên máy
  // Học offline và đồng bộ điểm ôn.
  cachedCount: number; // số thẻ trong bản lưu
  savedAt: string | null; // thời điểm lưu gần nhất
  reviewQueue: ReviewAttempt[]; // các lượt chấm chưa gửi
  syncReviews: () => Promise<void>; // gửi điểm rồi tải lại dữ liệu
  discardReview: (reviewId: string) => Promise<void>; // bỏ một lượt chờ
  syncingReviews: boolean; // đang gửi điểm
  syncError: string | null; // lỗi khi gửi
  storageError: string | null; // lỗi đọc hoặc ghi trên máy
  // Chuyển màn hình.
  navigate: (next: Screen) => void; // navigate('saved')
  goBack?: () => boolean; // trả false khi không còn màn để về
  practiceWords?: Word[]; // từ chọn sẵn để làm quiz
  startPractice: (words: Word[]) => void; // mở quiz với danh sách từ
  // Chủ đề mẫu và ảnh đang chọn.
  sceneId: string;
  setSceneId: (id: string) => void; // đổi chủ đề mẫu
  imageUri: string | null; // null là chưa chọn ảnh
  scan: () => void; // gửi ảnh cho AI
  // Xem chi tiết một từ.
  wordId: string; // từ đang xem
  wordBack: Screen; // màn đã mở nó
  savedSearch?: SavedSearch; // nội dung đang tìm ở kho từ
  openWord: (id: string, search?: SavedSearch) => void; // mở chi tiết từ
  // Kho từ đã lưu.
  saved: string[]; // id các từ đã lưu
  totalSaved: number; // tổng số thẻ trong tài khoản
  hasMoreCards: boolean; // còn thẻ chưa tải về
  loadingMoreCards: boolean; // đang tải thêm thẻ
  loadMoreCards: () => Promise<void>; // tải trang kế tiếp
  // Lưu cài đặt, chỉ cần truyền trường muốn đổi.
  onPreferencesChange?: (
    preferences: Partial<UserPreferences>,
  ) => Promise<void>;
  preferencesBusy: boolean; // đang lưu cài đặt
  toggleSaved: (id: string) => void; // lưu từ vừa quét
  removeCard?: (id: string) => Promise<void>; // xóa thẻ khỏi tài khoản
  // Lịch sử quét.
  history: ScanEntry[]; // mới nhất ở đầu
  openHistory: (entry: ScanEntry) => void; // mở lại một lần quét
  // Cuộn trang, vì ScrollView nằm ở AppContent.
  scrollToEnd: () => void;
  scrollToTop: () => void;
  // Kết quả quét và chọn vật trong ảnh.
  selectImage: (asset: Asset | null) => void; // truyền null để bỏ ảnh
  scanResult: ScanResult | null; // null là chưa quét
  scanning: boolean; // đang chờ AI
  selectObject?: (item: DetectedObject) => void; // học vật khác trong cùng ảnh
  selectingObject?: boolean; // đang lấy từ của vật vừa chọn
  currentScanSaved?: boolean; // đã lưu đủ thẻ và ảnh
  saving: boolean; // đang lưu thẻ
  // Dữ liệu học.
  user: User | null; // null là khách hoặc chưa tải xong
  cards: Flashcard[]; // các thẻ đã tải về
  due: ReviewCard[]; // thẻ đến hạn hôm nay
  loadingData: boolean; // đang tải và chưa có gì để hiện
  dataError: string | null; // câu báo lỗi khi tải
  reloadData: () => Promise<void>; // tải lại mọi dữ liệu học
  wordForId: (id: string) => Word; // đổi id thành dữ liệu từ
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
  onGoogleAuth: () => Promise<void>; // đăng nhập bằng Google
  onGoogleLink: () => Promise<void>; // gắn Google vào tài khoản hiện tại
  googleLinkBusy: boolean; // đang liên kết Google
  onLogout: () => Promise<void>; // đăng xuất
  onUnauthorized?: () => Promise<void>; // gọi khi API trả 401
  onDeleteAccount?: () => Promise<void>; // xóa tài khoản
  deletingAccount?: boolean; // đang xóa tài khoản
  authBusy: boolean; // đang đăng nhập
  // NOTE: chỉ là dự phòng cho goBack. AppContent luôn truyền goBack nên hiện chưa dùng tới.
  authBack?: Screen;
};
