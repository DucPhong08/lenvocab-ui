import React from 'react';
import ReactTestRenderer from 'react-test-renderer';
import { Text } from 'react-native';
import RNFS from 'react-native-fs';
import * as Keychain from 'react-native-keychain';
import { SWRConfig } from 'swr';
import App from '../App';
import { ApiError } from '@/api/client/ApiError';
import type { Flashcard, User } from '@/api/contracts';
import { authenticate } from '@/api/endpoints/authenticate';
import { getMe } from '@/api/endpoints/getMe';
import { gradeReview } from '@/api/endpoints/gradeReview';
import { listFlashcards } from '@/api/endpoints/listFlashcards';
import { reviewToday } from '@/api/endpoints/reviewToday';
import {
  EXPIRED_SESSION_PASSWORD,
  useSession,
} from '@/app/hooks/useSession';
import { loadLearning, updateLearning } from '@/services/offline/storage';
import { decodeJwtSub } from '@/utils/jwt';

jest.mock('lucide-react-native');
jest.mock('@react-native-community/image-editor', () => ({
  __esModule: true,
  default: { cropImage: jest.fn() },
}));
jest.mock(
  'react-native-safe-area-context',
  () => require('react-native-safe-area-context/jest/mock').default,
);
jest.mock('react-native-image-picker', () => ({
  launchCamera: jest.fn(),
  launchImageLibrary: jest.fn(),
}));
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
jest.mock('react-native-keychain', () => ({
  getGenericPassword: jest.fn().mockResolvedValue(false),
  setGenericPassword: jest.fn().mockResolvedValue(true),
  resetGenericPassword: jest.fn().mockResolvedValue(true),
}));
jest.mock('@/api/endpoints/authenticate', () => ({ authenticate: jest.fn() }));
jest.mock('@/api/endpoints/getMe', () => ({ getMe: jest.fn() }));
jest.mock('@/api/endpoints/listFlashcards', () => ({
  listFlashcards: jest.fn(),
}));
jest.mock('@/api/endpoints/reviewToday', () => ({ reviewToday: jest.fn() }));
jest.mock('@/api/endpoints/gradeReview', () => ({ gradeReview: jest.fn() }));

const BASE64_CHARS =
  'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';

function encodeBase64Url(input: string): string {
  const bytes = encodeURIComponent(input).replace(
    /%([0-9A-F]{2})/g,
    (_, hex: string) => String.fromCharCode(parseInt(hex, 16)),
  );
  let out = '';
  for (let i = 0; i < bytes.length; i += 3) {
    const b0 = bytes.charCodeAt(i);
    const b1 = i + 1 < bytes.length ? bytes.charCodeAt(i + 1) : 0;
    const b2 = i + 2 < bytes.length ? bytes.charCodeAt(i + 2) : 0;
    const triple = b0 * 65536 + b1 * 256 + b2;
    out += BASE64_CHARS[Math.floor(triple / 262144) % 64];
    out += BASE64_CHARS[Math.floor(triple / 4096) % 64];
    out +=
      i + 1 < bytes.length
        ? BASE64_CHARS[Math.floor(triple / 64) % 64]
        : '';
    out += i + 2 < bytes.length ? BASE64_CHARS[triple % 64] : '';
  }
  return out.replace(/\+/g, '-').replace(/\//g, '_');
}

function makeJwt(sub: string, jti = '1'): string {
  const header = encodeBase64Url(JSON.stringify({ alg: 'HS256', typ: 'JWT' }));
  const payload = encodeBase64Url(
    JSON.stringify({ sub, jti, exp: 1999999999 }),
  );
  return `${header}.${payload}.sig`;
}

function keychainCredentials(username: string, password: string) {
  return {
    username,
    password,
  } as unknown as Awaited<ReturnType<typeof Keychain.getGenericPassword>>;
}

const files = (RNFS as unknown as { __files: Map<string, string> }).__files;
const SESSION_KEY_SAME_USER = '11111111-2222-4333-8444-555555555555';
const SESSION_KEY_DIFF_USER = '22222222-3333-4444-8555-666666666666';

const sampleUser: User = {
  id: 'user-1',
  username: 'alice',
  email: 'alice@example.com',
  display_name: 'Alice',
  is_active: true,
  daily_quota_left: 5,
  account_tier: 'FREE',
  preferences: {
    target_language: 'vi',
    preferred_voice_id: 'Joanna',
    voice_speed: 1,
    daily_review_goal: 15,
    max_detected_objects: 5,
    animations_enabled: true,
    sound_effects_enabled: true,
  },
};

const sampleCard: Flashcard = {
  user_flashcard_id: 'card-1',
  global_flashcard_id: 'global-1',
  keyword: 'notebook',
  pronunciation: '/ˈnəʊtbʊk/',
  meaning_vi: 'sổ tay',
  example_1: 'Open your notebook.',
  example_2: 'Write it in your notebook.',
  related_words: [],
  audio_base64: null,
  status: 'CONFIRMED',
  interval: 1,
  repetitions: 0,
  efactor: 2.5,
  next_review_date: '2026-11-28',
};

beforeEach(() => {
  files.clear();
  jest.clearAllMocks();
  jest.mocked(Keychain.getGenericPassword).mockResolvedValue(false);
});

test('decodeJwtSub extracts sub from base64url JWTs and rejects opaque or malformed tokens', () => {
  const jwt = makeJwt('user-67f0a1_?test');
  expect(decodeJwtSub(jwt)).toBe('user-67f0a1_?test');
  expect(decodeJwtSub('opaque-test-token')).toBeNull();
  expect(decodeJwtSub('bad.payload.sig')).toBeNull();
  expect(decodeJwtSub(null)).toBeNull();
});

test('preserves queued offline reviews across 401 expiry and cold start, then flushes when same user re-authenticates', async () => {
  const expiredToken = makeJwt('user-1', 'expired');
  const freshToken = makeJwt('user-1', 'fresh');

  await updateLearning(SESSION_KEY_SAME_USER, previous => ({
    ...previous,
    userId: 'user-1',
    snapshot: {
      user: sampleUser,
      cards: [sampleCard],
      due: [sampleCard],
      total: 1,
      savedAt: '2026-11-28T00:00:00.000Z',
    },
    queue: [
      {
        reviewId: 'rev-1',
        cardId: 'card-1',
        term: 'notebook',
        quality: 4,
        createdAt: '2026-11-28T01:00:00.000Z',
      },
    ],
  }));

  jest
    .mocked(Keychain.getGenericPassword)
    .mockResolvedValueOnce(
      keychainCredentials(`offline:${SESSION_KEY_SAME_USER}`, expiredToken),
    );

  // Requests with expiredToken fail with 401; requests with freshToken succeed
  jest.mocked(gradeReview).mockImplementation(async authToken => {
    if (authToken === expiredToken)
      throw new ApiError('Phiên đăng nhập đã hết hạn.', 401);
    return {
      user_flashcard_id: 'card-1',
      interval_after: 6,
      repetitions_after: 1,
      efactor_after: 2.6,
      next_review_date: '2026-12-04',
      message: 'ok',
    };
  });
  jest.mocked(getMe).mockImplementation(async authToken => {
    if (authToken === expiredToken)
      throw new ApiError('Phiên đăng nhập đã hết hạn.', 401);
    return sampleUser;
  });
  jest.mocked(listFlashcards).mockImplementation(async authToken => {
    if (authToken === expiredToken)
      throw new ApiError('Phiên đăng nhập đã hết hạn.', 401);
    return {
      items: [sampleCard],
      total: 1,
      next_offset: null,
    };
  });
  jest.mocked(reviewToday).mockImplementation(async authToken => {
    if (authToken === expiredToken)
      throw new ApiError('Phiên đăng nhập đã hết hạn.', 401);
    return [];
  });
  jest
    .mocked(authenticate)
    .mockResolvedValueOnce({ access_token: freshToken });

  let renderer!: ReactTestRenderer.ReactTestRenderer;
  try {
    await ReactTestRenderer.act(async () => {
      renderer = ReactTestRenderer.create(
        <SWRConfig value={{ provider: () => new Map(), dedupingInterval: 0 }}>
          <App />
        </SWRConfig>,
      );
    });
    await ReactTestRenderer.act(async () => {
      await Promise.resolve();
    });

    // Offline review queue MUST still exist on disk and Keychain keeps cacheKey with non-empty expired sentinel
    const preserved = await loadLearning(SESSION_KEY_SAME_USER);
    expect(preserved?.queue).toHaveLength(1);
    expect(preserved?.queue[0].reviewId).toBe('rev-1');
    expect(Keychain.setGenericPassword).toHaveBeenCalledWith(
      `offline:${SESSION_KEY_SAME_USER}`,
      EXPIRED_SESSION_PASSWORD,
      { service: 'lenvocab.session' },
    );
    expect(Keychain.resetGenericPassword).not.toHaveBeenCalled();

    // App navigated to AuthScreen and showed session-expired feedback
    expect(
      renderer.root.findAllByProps({ accessibilityLabel: 'Username' }).length,
    ).toBeGreaterThan(0);
    expect(
      renderer.root
        .findAllByType(Text)
        .some(
          node =>
            typeof node.props.children === 'string' &&
            node.props.children.includes('Phiên đăng nhập đã hết hạn'),
        ),
    ).toBe(true);

    // Simulate cold-start restore with EXPIRED_SESSION_PASSWORD, then same user logs back in
    await ReactTestRenderer.act(async () => renderer.unmount());
    jest
      .mocked(Keychain.getGenericPassword)
      .mockResolvedValueOnce(
        keychainCredentials(
          `offline:${SESSION_KEY_SAME_USER}`,
          EXPIRED_SESSION_PASSWORD,
        ),
      );

    await ReactTestRenderer.act(async () => {
      renderer = ReactTestRenderer.create(
        <SWRConfig value={{ provider: () => new Map(), dedupingInterval: 0 }}>
          <App />
        </SWRConfig>,
      );
    });

    // Open Profile -> Sign in as same user (sub = user-1)
    const profileTab = renderer.root
      .findAllByProps({ accessibilityLabel: 'Cá nhân' })
      .find(node => typeof node.props.onPress === 'function')!;
    await ReactTestRenderer.act(async () => profileTab.props.onPress());
    const openAuth = renderer.root
      .findAllByProps({ accessibilityLabel: 'Đăng nhập để đồng bộ' })
      .find(node => typeof node.props.onPress === 'function')!;
    await ReactTestRenderer.act(async () => openAuth.props.onPress());

    const usernameInput = renderer.root.findByProps({
      accessibilityLabel: 'Username',
    });
    const passwordInput = renderer.root.findByProps({
      accessibilityLabel: 'Mật khẩu',
    });
    await ReactTestRenderer.act(async () => {
      usernameInput.props.onChangeText('alice');
      passwordInput.props.onChangeText('password123');
    });
    const loginBtn = renderer.root
      .findAllByProps({ accessibilityLabel: 'Đăng nhập' })
      .find(node => typeof node.props.onPress === 'function')!;
    await ReactTestRenderer.act(async () => loginBtn.props.onPress());
    for (let i = 0; i < 12; i += 1) {
      await ReactTestRenderer.act(async () => {
        await Promise.resolve();
      });
    }

    expect(authenticate).toHaveBeenCalledWith(
      'login',
      'alice',
      'password123',
      '',
      '',
    );
    expect(Keychain.setGenericPassword).toHaveBeenLastCalledWith(
      `offline:${SESSION_KEY_SAME_USER}`,
      freshToken,
      { service: 'lenvocab.session' },
    );
    // Reused SESSION_KEY_SAME_USER and flushed rev-1 to gradeReview with freshToken!
    expect(gradeReview).toHaveBeenLastCalledWith(
      freshToken,
      'card-1',
      4,
      'rev-1',
    );
    const afterSync = await loadLearning(SESSION_KEY_SAME_USER);
    expect(afterSync?.queue).toHaveLength(0);
  } finally {
    await ReactTestRenderer.act(async () => renderer?.unmount());
  }
});

test('wipes previous user offline queue when a different user logs in after session expiry', async () => {
  await updateLearning(SESSION_KEY_DIFF_USER, previous => ({
    ...previous,
    userId: 'user-1',
    snapshot: {
      user: sampleUser,
      cards: [sampleCard],
      due: [sampleCard],
      total: 1,
      savedAt: '2026-11-28T00:00:00.000Z',
    },
    queue: [
      {
        reviewId: 'rev-user-1',
        cardId: 'card-1',
        term: 'notebook',
        quality: 5,
        createdAt: '2026-11-28T01:00:00.000Z',
      },
    ],
  }));

  jest
    .mocked(Keychain.getGenericPassword)
    .mockResolvedValueOnce(
      keychainCredentials(
        `offline:${SESSION_KEY_DIFF_USER}`,
        EXPIRED_SESSION_PASSWORD,
      ),
    );
  jest.mocked(authenticate).mockResolvedValueOnce({
    access_token: makeJwt('user-2'),
  });

  let session!: ReturnType<typeof useSession>;
  function Harness() {
    session = useSession();
    return null;
  }

  let renderer!: ReactTestRenderer.ReactTestRenderer;
  await ReactTestRenderer.act(async () => {
    renderer = ReactTestRenderer.create(<Harness />);
  });
  try {
    expect(session.cacheKey).toBe(SESSION_KEY_DIFF_USER);
    expect(session.token).toBeNull();

    await ReactTestRenderer.act(async () => {
      await session.signIn('login', 'bob', 'password123', '');
    });

    expect(await loadLearning(SESSION_KEY_DIFF_USER)).toBeNull();
    expect(session.cacheKey).not.toBe(SESSION_KEY_DIFF_USER);
    expect(session.cacheKey).toBeTruthy();

    // Explicit signOut clears new session and Keychain
    await ReactTestRenderer.act(async () => {
      await session.signOut();
    });
    expect(Keychain.resetGenericPassword).toHaveBeenCalledWith({
      service: 'lenvocab.session',
    });
    expect(session.token).toBeNull();
    expect(session.cacheKey).toBeNull();
  } finally {
    await ReactTestRenderer.act(async () => renderer.unmount());
  }
});
