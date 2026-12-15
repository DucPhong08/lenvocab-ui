import { vi, en, t, setLocale, getLocale } from '../src/i18n';
import { getApiErrorMessage } from '../src/api/getApiErrorMessage';
import { cardWord, scanWord } from '../src/api/wordMappers';
import type { Flashcard, ReviewCard, ScanResult } from '../src/api/contracts';
import { getScene, getScenes, localizeScene } from '../src/data/vocabulary';
import { GOOGLE_AUTH_CONFIG, googleIdToken } from '../src/services/auth/googleSignIn';
import { validateImageAsset } from '../src/services/images/prepareCardImage';
import { errorMessage } from '../src/utils/common';

describe('i18n localization system', () => {
  beforeEach(() => {
    setLocale('vi');
  });

  test('vi dictionary loads correctly from assets/locales/vi.json', () => {
    expect(vi.nav.home).toBe('Trang chủ');
    expect(vi.common.back).toBe('Quay lại');
    expect(vi.library.samples(10)).toBe('10 từ và cụm mẫu · không cần mạng');
    expect(vi.offline.cached(5)).toBe('5 thẻ đã tải về máy');
  });

  test('en dictionary loads correctly from assets/locales/en.json', () => {
    expect(en.nav.home).toBe('Home');
    expect(en.common.back).toBe('Back');
    expect(en.library.samples(10)).toBe('10 sample words & phrases · offline');
    expect(en.offline.cached(5)).toBe('5 cards downloaded to device');
  });

  test('t() helper resolves nested keys and formats params', () => {
    setLocale('vi');
    expect(t('common.cancel')).toBe('Hủy');
    expect(t('home.streakDays', { count: 7 })).toBe('7 ngày liên tục');

    setLocale('en');
    expect(t('common.cancel')).toBe('Cancel');
    expect(t('home.streakDays', { count: 7 })).toBe('7 day streak');
  });

  test('getLocale and setLocale manage active locale', () => {
    expect(getLocale()).toBe('vi');
    setLocale('en');
    expect(getLocale()).toBe('en');
  });

  test('fallback to key if translation missing', () => {
    expect(t('nonexistent.key')).toBe('nonexistent.key');
  });

  test('vi and en dictionaries have parity across all keys', () => {
    const viData = require('../assets/locales/vi.json');
    const enData = require('../assets/locales/en.json');

    const checkKeys = (viObj: any, enObj: any, prefix = '') => {
      Object.keys(viObj).forEach(key => {
        const fullKey = prefix ? `${prefix}.${key}` : key;
        expect(enObj).toHaveProperty(key);
        if (typeof viObj[key] === 'object' && viObj[key] !== null) {
          checkKeys(viObj[key], enObj[key], fullKey);
        }
      });
    };

    checkKeys(viData, enData);
    checkKeys(enData, viData);
  });

  test('localizes scenes via getScene and getScenes', () => {
    setLocale('vi');
    const viScene = getScene('desk');
    expect(viScene.title).toBe('Góc học tập');
    expect(viScene.category).toBe('Không gian sống');

    setLocale('en');
    const enScene = getScene('desk');
    expect(enScene.title).toBe('Study Desk');
    expect(enScene.category).toBe('Living Space');

    const enScenes = getScenes('en');
    expect(enScenes).toHaveLength(10);
    expect(enScenes.find(s => s.id === 'kitchen')?.title).toBe('In the Kitchen');
  });

  test('uses the first scene for an unknown ID and keeps labels without translations', () => {
    expect(getScene('unknown', 'en')).toEqual(getScenes('en')[0]);
    const scene = { ...getScene('desk', 'vi'), id: 'untranslated' };
    expect(localizeScene(scene, 'en')).toEqual(scene);
  });

  test('localizes cardWord, scanWord, and errorMessage fallback across vi/en and empty edge cases', () => {
    const dueCard: ReviewCard = {
      user_flashcard_id: 'c1',
      keyword: 'mug',
      pronunciation: '/mʌɡ/',
      meaning_vi: 'cái cốc',
      example_1: 'A ceramic mug.',
      example_2: 'My coffee mug.',
      related_words: [],
      audio_base64: null,
      interval: 1,
      repetitions: 1,
      efactor: 2.5,
      next_review_date: '2026-12-16',
    };
    const savedCard: Flashcard = {
      ...dueCard,
      global_flashcard_id: 'g1',
      status: 'CONFIRMED',
      related_words: ['cup', 'tea'],
    };
    const blankScan: ScanResult = {
      status: 'AI_COULD_NOT_RECOGNIZE',
      keyword: null,
      pronunciation: null,
      meaning_vi: null,
      example_1: null,
      example_2: null,
      related_words: [],
      aliases: [],
      categories: [],
      parents: [],
      audio_base64: null,
      confidence: 0,
      detected_objects: [],
      bounding_box: null,
      source: 'bedrock',
      is_draft: true,
      message: null,
    };

    setLocale('vi');
    expect(cardWord(dueCard)).toMatchObject({
      type: 'từ vựng',
      level: 'Đến hạn',
      note: 'Ôn lại để ghi nhớ từ này.',
    });
    expect(cardWord(savedCard)).toMatchObject({
      level: 'Đã lưu',
      note: 'Từ liên quan: cup, tea',
    });
    expect(scanWord(blankScan)).toMatchObject({
      term: 'Chưa nhận diện',
      type: 'từ vựng',
      note: 'Học từ này qua ngữ cảnh trong ảnh của bạn.',
    });
    expect(errorMessage(null)).toBe('Vui lòng thử lại.');

    setLocale('en');
    expect(cardWord(dueCard)).toMatchObject({
      type: 'vocabulary',
      level: 'Due',
      note: 'Review to remember this word.',
    });
    expect(cardWord(savedCard)).toMatchObject({
      level: 'Saved',
      note: 'Related words: cup, tea',
    });
    expect(scanWord(blankScan)).toMatchObject({
      term: 'Unrecognized',
      type: 'vocabulary',
      note: 'Learn this word through context in your photo.',
    });
    expect(errorMessage(null)).toBe('Please try again.');
  });

  test('localizes API, image validation, and Google Sign-In errors in English while preserving Vietnamese defaults', async () => {
    setLocale('vi');
    expect(getApiErrorMessage(401, 'INVALID_CREDENTIALS')).toBe(
      'Username hoặc mật khẩu không đúng.',
    );
    expect(validateImageAsset({ uri: 'file:///big.jpg', fileSize: 6 * 1024 * 1024 })?.message).toBe(
      'Ảnh vượt quá 5 MB. Hãy chọn ảnh nhỏ hơn.',
    );

    setLocale('en');
    expect(getApiErrorMessage(401, 'INVALID_CREDENTIALS')).toBe('Incorrect username or password.');
    expect(getApiErrorMessage(401, 'TOKEN_EXPIRED')).toBe(
      'Your session has expired. Please sign in again.',
    );
    expect(getApiErrorMessage(403, 'QUOTA_EXCEEDED')).toBe("You've reached your daily scan quota.");
    expect(getApiErrorMessage(500, 'UNKNOWN_CODE')).toBe(
      'Could not complete your request. Please try again.',
    );
    expect(validateImageAsset({ uri: 'file:///big.jpg', fileSize: 6 * 1024 * 1024 })?.message).toBe(
      'Image exceeds 5 MB. Please choose a smaller photo.',
    );
    expect(validateImageAsset({ uri: 'file:///a.gif', type: 'image/gif' })?.message).toBe(
      'Only JPG or PNG images are supported.',
    );
    GOOGLE_AUTH_CONFIG.webClientId = '';
    await expect(googleIdToken()).rejects.toThrow('Google Sign-In is not configured yet.');
  });
});
