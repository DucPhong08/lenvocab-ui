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
  token: string | null;
  offline?: boolean;
  cachedCount: number;
  savedAt: string | null;
  reviewQueue: ReviewAttempt[];
  syncReviews: () => Promise<void>;
  discardReview: (reviewId: string) => Promise<void>;
  syncingReviews: boolean;
  syncError: string | null;
  storageError: string | null;
  navigate: (next: Screen) => void;
  goBack?: () => boolean;
  practiceWords?: Word[];
  startPractice: (words: Word[]) => void;
  sceneId: string;
  setSceneId: (id: string) => void;
  imageUri: string | null;
  scan: () => void;
  wordId: string;
  wordBack: Screen;
  savedSearch?: SavedSearch;
  openWord: (id: string, search?: SavedSearch) => void;
  saved: string[];
  totalSaved: number;
  hasMoreCards: boolean;
  loadingMoreCards: boolean;
  loadMoreCards: () => Promise<void>;
  onPreferencesChange?: (
    preferences: Partial<UserPreferences>,
  ) => Promise<void>;
  preferencesBusy: boolean;
  toggleSaved: (id: string) => void;
  removeCard?: (id: string) => Promise<void>;
  history: ScanEntry[];
  openHistory: (entry: ScanEntry) => void;
  scrollToEnd: () => void;
  scrollToTop: () => void;
  selectImage: (asset: Asset | null) => void;
  scanResult: ScanResult | null;
  scanning: boolean;
  selectObject?: (item: DetectedObject) => void;
  selectingObject?: boolean;
  currentScanSaved?: boolean;
  saving: boolean;
  user: User | null;
  cards: Flashcard[];
  due: ReviewCard[];
  loadingData: boolean;
  dataError: string | null;
  reloadData: () => Promise<void>;
  wordForId: (id: string) => Word;
  submitReview: (
    id: string,
    quality: number,
    reviewId: string,
  ) => Promise<void>;
  onAuth: (
    mode: 'login' | 'register',
    username: string,
    password: string,
    name: string,
    email?: string,
  ) => Promise<void>;
  onGoogleAuth: () => Promise<void>;
  onGoogleLink: () => Promise<void>;
  googleLinkBusy: boolean;
  onLogout: () => Promise<void>;
  onUnauthorized?: () => Promise<void>;
  onDeleteAccount?: () => Promise<void>;
  deletingAccount?: boolean;
  authBusy: boolean;
  // NOTE: chỉ là dự phòng cho goBack. AppContent luôn truyền goBack nên hiện chưa dùng tới.
  authBack?: Screen;
};
