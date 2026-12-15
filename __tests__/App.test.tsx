import React from 'react';
import ReactTestRenderer from 'react-test-renderer';
import App from '../App';
import { AppContent } from '@/app/AppContent';
import { I18nProvider } from '@/i18n';
import { ThemeProvider } from '@/theme';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { SWRConfig } from 'swr';
import { FlashcardsScreen } from '@/screens/learn/FlashcardsScreen';
import { Alert } from 'react-native';
import { launchImageLibrary } from 'react-native-image-picker';
import * as Keychain from 'react-native-keychain';
import {
  authenticate,
  confirmFlashcard,
  gradeReview,
  scanImage,
} from '@/api/endpoints';

jest.mock('lucide-react-native');
jest.mock('react-native-keychain', () => ({
  getGenericPassword: jest.fn().mockResolvedValue(false),
  setGenericPassword: jest.fn().mockResolvedValue(true),
  resetGenericPassword: jest.fn().mockResolvedValue(true),
}));
jest.mock('react-native-image-picker', () => ({
  launchCamera: jest.fn(),
  launchImageLibrary: jest.fn(),
}));
jest.mock(
  'react-native-safe-area-context',
  () => require('react-native-safe-area-context/jest/mock').default,
);
jest.mock('@notifee/react-native', () => ({
  __esModule: true,
  default: {
    createChannel: jest.fn().mockResolvedValue(true),
    requestPermission: jest.fn().mockResolvedValue({ authorizationStatus: 1 }),
    displayNotification: jest.fn().mockResolvedValue(true),
    createTriggerNotification: jest.fn().mockResolvedValue(true),
  },
  AndroidImportance: { HIGH: 4 },
  AuthorizationStatus: { AUTHORIZED: 1 },
  TriggerType: { TIMESTAMP: 0 },
  RepeatFrequency: { DAILY: 0 },
}));
jest.mock('react-native-sound', () => {
  class MockSound {
    static setCategory = jest.fn();
    play = jest.fn((cb?: (success: boolean) => void) => cb?.(true));
    stop = jest.fn((cb?: () => void) => cb?.());
    release = jest.fn();
  }
  return MockSound;
});
jest.mock('@react-native-community/image-editor', () => ({
  __esModule: true,
  default: { cropImage: jest.fn() },
}));
jest.mock('react-native-fs', () => ({
  CachesDirectoryPath: '/tmp',
  DocumentDirectoryPath: '/tmp',
  exists: jest.fn().mockResolvedValue(false),
  writeFile: jest.fn().mockResolvedValue(undefined),
  unlink: jest.fn().mockResolvedValue(undefined),
}));

test('navigates from home to sample image selection', async () => {
  let renderer!: ReactTestRenderer.ReactTestRenderer;
  await ReactTestRenderer.act(async () => {
    renderer = ReactTestRenderer.create(<App />);
  });
  const hero = renderer.root.findAllByProps({
    accessibilityLabel: 'Chụp ảnh học từ',
  })[0];
  expect(hero).toBeDefined();
  await ReactTestRenderer.act(async () => {
    hero.props.onPress();
  });
  expect(
    renderer.root.findAllByProps({
      accessibilityLabel: 'Chọn cảnh Góc học tập',
    }).length,
  ).toBeGreaterThan(0);
  const scan = renderer.root
    .findAllByProps({ accessibilityLabel: 'Xem từ vựng minh họa' })
    .find(node => typeof node.props.onPress === 'function');
  await ReactTestRenderer.act(async () => {
    scan?.props.onPress();
  });
  expect(
    renderer.root.findAllByProps({ accessibilityLabel: 'Lưu notebook' }),
  ).toHaveLength(0);
  const choose = renderer.root
    .findAllByProps({ accessibilityLabel: 'Chọn ảnh thật để tạo thẻ' })
    .find(node => typeof node.props.onPress === 'function');
  await ReactTestRenderer.act(async () => choose?.props.onPress());
  expect(
    renderer.root.findAllByProps({ accessibilityLabel: 'Chọn ảnh từ thư viện' })
      .length,
  ).toBeGreaterThan(0);
  await ReactTestRenderer.act(async () => renderer.unmount());
});

test('scans chosen photos as a guest and opens the quiz', async () => {
  const previousFetch = globalThis.fetch;
  const fetchMock = jest.fn().mockResolvedValue({
    ok: true,
    json: async () => ({
      status: 'OK',
      keyword: 'mug',
      meaning_vi: 'cốc',
      example_1: 'A mug.',
      example_2: 'My mug.',
      related_words: [],
      detected_objects: [],
    }),
  });
  globalThis.fetch = fetchMock;
  try {
    jest
      .mocked(launchImageLibrary)
      .mockResolvedValue({ assets: [{ uri: 'file:///photo.jpg' }] });
    let renderer!: ReactTestRenderer.ReactTestRenderer;
    await ReactTestRenderer.act(async () => {
      renderer = ReactTestRenderer.create(
        <SWRConfig value={{ provider: () => new Map(), dedupingInterval: 0 }}>
          <App />
        </SWRConfig>,
      );
    });
    const cameraTab = renderer.root.findAll(
      node =>
        node.props.accessibilityRole === 'tab' &&
        node.props.accessibilityLabel === 'Quét ảnh',
    )[0];
    await ReactTestRenderer.act(async () => {
      cameraTab.props.onPress();
    });
    const gallery = renderer.root
      .findAllByProps({ accessibilityLabel: 'Chọn ảnh từ thư viện' })
      .find(node => typeof node.props.onPress === 'function');
    await ReactTestRenderer.act(async () => {
      await gallery?.props.onPress();
    });
    expect(
      renderer.root.findAllByProps({ accessibilityLabel: 'Ảnh của bạn' })
        .length,
    ).toBeGreaterThan(0);
    const scan = renderer.root
      .findAllByProps({ accessibilityLabel: 'Quét ảnh bằng AI' })
      .find(node => typeof node.props.onPress === 'function');
    await ReactTestRenderer.act(async () => {
      await scan?.props.onPress();
    });
    expect(fetchMock).toHaveBeenCalledWith(
      'https://app-lensvocab.onrender.com/vision/scan/guest',
      expect.objectContaining({ method: 'POST', body: expect.any(FormData) }),
    );
    expect(fetchMock.mock.calls[0][1].headers.Authorization).toBeUndefined();
    expect(
      renderer.root.findAllByProps({ accessibilityLabel: 'Ảnh đã chọn' })
        .length,
    ).toBeGreaterThan(0);
    expect(
      renderer.root.findAllByProps({ accessibilityLabel: 'Lưu mug' }).length,
    ).toBeGreaterThan(0);
    const press = async (label: RegExp) => {
      const node = renderer.root.findAll(
        item =>
          item.props.onPress && label.test(item.props.accessibilityLabel ?? ''),
      )[0];
      expect(node).toBeDefined();
      await ReactTestRenderer.act(async () => node.props.onPress());
    };
    await press(/^Quay lại$/);
    await press(/^Lịch sử quét$/);
    await press(/^Xem kết quả mug,/);
    expect(
      renderer.root.findAllByProps({ accessibilityLabel: 'Lưu mug' }).length,
    ).toBeGreaterThan(0);
    await press(/^Quay lại$/);
    expect(
      renderer.root.findAllByProps({ accessibilityLabel: 'Khám phá thêm' })
        .length,
    ).toBeGreaterThan(0);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    const reviewTab = renderer.root.findAll(
      node =>
        node.props.accessibilityRole === 'tab' &&
        node.props.accessibilityLabel === 'Ôn tập',
    )[0];
    await ReactTestRenderer.act(async () => {
      reviewTab.props.onPress();
    });
    const quiz = renderer.root
      .findAllByProps({ accessibilityLabel: 'Quiz nhanh' })
      .find(node => typeof node.props.onPress === 'function');
    expect(quiz).toBeDefined();
    await ReactTestRenderer.act(async () => {
      quiz?.props.onPress();
    });
    expect(
      renderer.root.findAllByProps({ accessibilityLabel: 'Quay lại' }).length,
    ).toBeGreaterThan(0);
    await ReactTestRenderer.act(async () => {
      renderer.unmount();
    });
  } finally {
    globalThis.fetch = previousFetch;
  }
});

test('uses the real API root, Bearer token, multipart scan and review rating', async () => {
  const previousFetch = globalThis.fetch;
  const fetchMock = jest.fn().mockResolvedValue({
    ok: true,
    json: async () => ({
      access_token: 'test-token',
      status: 'SUCCESS',
      keyword: 'mug',
      meaning_vi: 'cốc',
      example_1: 'A mug is on the table.',
      example_2: 'I use a mug.',
      related_words: [],
      audio_base64: null,
    }),
  });
  globalThis.fetch = fetchMock;
  try {
    await authenticate('login', 'a@example.com', 'password123', '');
    await scanImage('test-token', {
      uri: 'file:///photo.jpg',
      fileName: 'photo.jpg',
      type: 'image/jpeg',
      fileSize: 1024,
    });
    await confirmFlashcard('test-token', {
      status: 'OK',
      keyword: 'mug',
      pronunciation: null,
      meaning_vi: 'cốc',
      example_1: 'A mug is on the table.',
      example_2: 'I use a mug.',
      related_words: [],
      aliases: [],
      categories: [],
      parents: [],
      audio_base64: null,
      confidence: 99,
      detected_objects: [],
      bounding_box: null,
      source: 'bedrock',
      is_draft: true,
      message: null,
    });
    await gradeReview(
      'test-token',
      'card-id',
      4,
      '2b671a64-40d5-491e-99b0-da01ff1f3341',
    );
    expect(fetchMock.mock.calls.map(([url]) => url)).toEqual([
      'https://app-lensvocab.onrender.com/auth/login',
      'https://app-lensvocab.onrender.com/vision/scan',
      'https://app-lensvocab.onrender.com/flashcards/confirm',
      'https://app-lensvocab.onrender.com/review/card-id',
    ]);
    expect(fetchMock.mock.calls[1][1].headers.Authorization).toBe(
      'Bearer test-token',
    );
    expect(fetchMock.mock.calls[1][1].body).toBeInstanceOf(FormData);
    expect(JSON.parse(fetchMock.mock.calls[2][1].body)).toEqual({
      keyword: 'mug',
    });
    expect(JSON.parse(fetchMock.mock.calls[3][1].body)).toEqual({
      quality: 4,
      review_id: '2b671a64-40d5-491e-99b0-da01ff1f3341',
    });
  } finally {
    globalThis.fetch = previousFetch;
  }
});

test('does not apply a completed grade after logout', async () => {
  const previousFetch = globalThis.fetch;
  let resolveGrade!: (value: unknown) => void;
  const gradeResponse = new Promise(resolve => {
    resolveGrade = resolve;
  });
  const card = {
    user_flashcard_id: 'card-session',
    global_flashcard_id: 'global-session',
    keyword: 'chair',
    pronunciation: null,
    meaning_vi: 'cái ghế',
    example_1: 'This is a chair.',
    example_2: 'The chair is blue.',
    related_words: [],
    audio_base64: null,
    status: 'CONFIRMED',
    interval: 1,
    repetitions: 0,
    efactor: 2.5,
    next_review_date: '2026-10-11',
  };
  const fetchMock = jest.fn((url: string) => {
    if (url.endsWith('/auth/me')) {
      return Promise.resolve({
        ok: true,
        json: async () => ({
          id: 'user-session',
          email: 'user@example.com',
          display_name: null,
          account_tier: 'FREE',
          daily_quota_left: 2,
          is_active: true,
          preferences: {
            preferred_voice_id: 'Joanna',
            voice_speed: 1,
            daily_review_goal: 15,
            target_language: 'vi',
            max_detected_objects: 5,
          },
        }),
      });
    }
    if (url.includes('/flashcards/page?')) {
      return Promise.resolve({
        ok: true,
        json: async () => ({ items: [card], total: 1, next_offset: null }),
      });
    }
    if (url.endsWith('/review/today')) {
      return Promise.resolve({ ok: true, json: async () => [card] });
    }
    if (url.endsWith('/review/card-session')) return gradeResponse;
    throw new Error(`Unexpected URL: ${url}`);
  });
  globalThis.fetch = fetchMock as typeof fetch;
  jest.mocked(Keychain.getGenericPassword).mockResolvedValueOnce({
    username: 'session',
    password: 'session-token',
  } as Awaited<ReturnType<typeof Keychain.getGenericPassword>>);
  let renderer!: ReactTestRenderer.ReactTestRenderer;
  try {
    await ReactTestRenderer.act(async () => {
      renderer = ReactTestRenderer.create(
        <SWRConfig value={{ provider: () => new Map(), dedupingInterval: 0 }}>
          <App />
        </SWRConfig>,
      );
    });
    const reviewTab = renderer.root.findByProps({
      accessibilityLabel: 'Ôn tập',
    });
    await ReactTestRenderer.act(async () => reviewTab.props.onPress());
    const flashcards = renderer.root.findByProps({
      accessibilityLabel: 'Ôn nhanh 1 từ',
    });
    await ReactTestRenderer.act(async () => flashcards.props.onPress());
    const flip = renderer.root.findByProps({
      accessibilityLabel: 'Xem nghĩa',
    });
    await ReactTestRenderer.act(async () => flip.props.onPress());
    const grade = renderer.root.findByProps({
      accessibilityLabel: 'Nhớ rõ',
    });
    let pendingGrade!: Promise<void>;
    ReactTestRenderer.act(() => {
      pendingGrade = grade.props.onPress();
    });

    // Session expiry can sign out even while a review request is pending.
    const session = renderer.root.findByType(FlashcardsScreen);
    await ReactTestRenderer.act(async () => session.props.onLogout());
    await ReactTestRenderer.act(async () => {
      resolveGrade({
        ok: true,
        json: async () => ({
          user_flashcard_id: 'card-session',
          interval_after: 6,
          repetitions_after: 1,
          efactor_after: 2.6,
          next_review_date: '2026-10-17',
          message: 'saved',
        }),
      });
      await pendingGrade;
    });

    const getCalls = fetchMock.mock.calls.filter(
      ([url]) =>
        url.endsWith('/auth/me') ||
        url.includes('/flashcards/page?') ||
        url.endsWith('/review/today'),
    );
    expect(getCalls).toHaveLength(3);
  } finally {
    globalThis.fetch = previousFetch;
    await ReactTestRenderer.act(async () => renderer?.unmount());
  }
});

test('sample practice hides tabs, confirms exit, and clears the sample selection on return', async () => {
  const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
  let renderer!: ReactTestRenderer.ReactTestRenderer;
  const press = async (label: string) => {
    const action = renderer.root.findAll(
      node => node.props.accessibilityLabel === label && node.props.onPress,
    )[0];
    expect(action).toBeDefined();
    await ReactTestRenderer.act(async () => action.props.onPress());
  };
  try {
    await ReactTestRenderer.act(async () => {
      renderer = ReactTestRenderer.create(
        <SWRConfig value={{ provider: () => new Map(), dedupingInterval: 0 }}>
          <App />
        </SWRConfig>,
      );
    });
    await press('Khám phá từ mẫu A2–B2');
    await press('Lọc từ mẫu B2');
    await press('Luyện 10 từ B2');
    expect(
      renderer.root.findAll(node => node.props.children === 'minimalist')
        .length,
    ).toBeGreaterThan(0);
    expect(
      renderer.root.findAll(node => node.props.accessibilityRole === 'tab'),
    ).toHaveLength(0);
    await press('Quay lại');
    await ReactTestRenderer.act(async () =>
      alert.mock.calls.at(-1)![2]![1].onPress?.(),
    );
    expect(
      renderer.root.findAll(node => node.props.accessibilityRole === 'tab')
        .length,
    ).toBeGreaterThan(0);
    await press('Quiz nhanh');
    expect(
      renderer.root.findAll(node => node.props.children === 'notebook').length,
    ).toBeGreaterThan(0);
  } finally {
    await ReactTestRenderer.act(async () => renderer?.unmount());
    alert.mockRestore();
  }
});

test('AppContent localizes session-loading spinner and logout failure alert in English', async () => {
  const previousFetch = globalThis.fetch;
  const response = (data: unknown) => ({ ok: true, json: async () => data });
  globalThis.fetch = jest.fn(async (input: RequestInfo | URL) => {
    const url = String(input);
    if (url.endsWith('/auth/me')) {
      return response({
        id: 'u1',
        username: 'alex',
        display_name: 'Alex',
        account_tier: 'FREE',
        daily_quota_left: 5,
        preferences: { animations_enabled: false },
      });
    }
    if (url.includes('/flashcards/page')) {
      return response({ items: [], total: 0, limit: 30, offset: 0, next_offset: null });
    }
    if (url.endsWith('/review/today')) {
      return response([]);
    }
    throw new Error(`Unexpected URL: ${url}`);
  }) as unknown as typeof fetch;

  let resolveSession!: (val: Awaited<ReturnType<typeof Keychain.getGenericPassword>>) => void;
  jest.mocked(Keychain.getGenericPassword).mockReturnValueOnce(
    new Promise(resolve => {
      resolveSession = resolve;
    }),
  );
  jest.mocked(Keychain.resetGenericPassword).mockRejectedValueOnce(new Error('keychain locked'));
  const alertSpy = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
  let renderer!: ReactTestRenderer.ReactTestRenderer;
  try {
    await ReactTestRenderer.act(async () => {
      renderer = ReactTestRenderer.create(
        <SWRConfig value={{ provider: () => new Map(), dedupingInterval: 0 }}>
          <I18nProvider initialLocale="en">
            <ThemeProvider>
              <SafeAreaProvider>
                <AppContent />
              </SafeAreaProvider>
            </ThemeProvider>
          </I18nProvider>
        </SWRConfig>,
      );
    });
    expect(
      renderer.root.findAllByProps({ accessibilityLabel: 'Restoring session' }).length,
    ).toBeGreaterThan(0);

    await ReactTestRenderer.act(async () => {
      resolveSession({
        username: 'session',
        password: 'en-token',
      } as Awaited<ReturnType<typeof Keychain.getGenericPassword>>);
    });
    const profileTab = renderer.root.findAllByProps({ accessibilityLabel: 'Profile' })[0];
    await ReactTestRenderer.act(async () => profileTab.props.onPress());
    const logoutBtn = renderer.root.findAllByProps({ accessibilityLabel: 'Sign Out' })[0];
    await ReactTestRenderer.act(async () => logoutBtn.props.onPress());
    expect(alertSpy).toHaveBeenCalledWith(
      'Unable to sign out',
      'Could not clear your secure session. Please try again.',
    );
  } finally {
    await ReactTestRenderer.act(async () => renderer?.unmount());
    alertSpy.mockRestore();
    globalThis.fetch = previousFetch;
  }
});

test('opens a match outside loaded pages and restores the search on return', async () => {
  const previousFetch = globalThis.fetch;
  const card = {
    user_flashcard_id: 'lamp-id',
    keyword: 'lamp',
    meaning_vi: 'đèn bàn',
    example_1: 'Turn on the lamp.',
    repetitions: 0,
  };
  const response = (data: unknown) => ({ ok: true, json: async () => data });
  globalThis.fetch = jest.fn(async (url: string) => {
    if (url.endsWith('/auth/me')) return response({ id: 'learner' });
    if (url.endsWith('/review/today')) return response([]);
    if (url.includes('/flashcards/page?')) {
      return response(
        url.includes('q=lamp')
          ? { items: [card], total: 1, next_offset: null }
          : {
              items: [
                {
                  ...card,
                  user_flashcard_id: 'cup-id',
                  keyword: 'cup',
                  meaning_vi: 'cốc',
                  example_1: 'My cup.',
                },
              ],
              total: 31,
              next_offset: 30,
            },
      );
    }
    throw new Error(`Unexpected URL: ${url}`);
  }) as unknown as typeof fetch;
  jest.mocked(Keychain.getGenericPassword).mockResolvedValueOnce({
    username: 'session',
    password: 'search-token',
  } as Awaited<ReturnType<typeof Keychain.getGenericPassword>>);
  let renderer!: ReactTestRenderer.ReactTestRenderer;
  const find = (accessibilityLabel: string) =>
    renderer.root.findAllByProps({ accessibilityLabel })[0];
  const press = (label: string) =>
    ReactTestRenderer.act(async () => find(label).props.onPress());
  jest.useFakeTimers();
  try {
    await ReactTestRenderer.act(async () => {
      renderer = ReactTestRenderer.create(
        <SWRConfig value={{ provider: () => new Map() }}>
          <App />
        </SWRConfig>,
      );
    });
    await press('Từ đã lưu');
    await press('Tìm kiếm và lọc từ');
    await ReactTestRenderer.act(async () =>
      find('Tìm từ vựng').props.onChangeText('lamp'),
    );
    await ReactTestRenderer.act(() => jest.advanceTimersByTimeAsync(250));
    await press('Xem từ lamp, nghĩa là đèn bàn');
    expect(
      renderer.root.findAll(node => node.props.children === 'lamp').length,
    ).toBeGreaterThan(0);
    expect(JSON.stringify(renderer.toJSON())).toContain('Turn on the lamp.');
    expect(find('Đã lưu trên tài khoản').props.disabled).toBe(true);
    await press('Quay lại');
    expect(find('Tìm từ vựng').props.value).toBe('lamp');
    await press('Đóng tìm kiếm');
    expect(find('Xem từ cup, nghĩa là cốc')).toBeDefined();
  } finally {
    await ReactTestRenderer.act(async () => renderer?.unmount());
    jest.useRealTimers();
    globalThis.fetch = previousFetch;
  }
});
