import React from 'react';
import ReactTestRenderer from 'react-test-renderer';
import { Alert, Text } from 'react-native';
import * as Keychain from 'react-native-keychain';
import { SWRConfig } from 'swr';
import App from '../App';
import { deleteAccount } from '@/api/endpoints/deleteAccount';
import { deleteFlashcard } from '@/api/endpoints/deleteFlashcard';
import { I18nProvider } from '@/i18n';
import { ProfileScreen } from '@/screens/account/ProfileScreen';
import { SyncScreen } from '@/screens/account/SyncScreen';
import { WordScreen } from '@/screens/discover/WordScreen';
import { GOOGLE_AUTH_CONFIG } from '@/services/auth/googleConfig';
import type { ScreenProps } from '@/types/screen';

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

beforeEach(() => {
  GOOGLE_AUTH_CONFIG.webClientId = '';
  jest.clearAllMocks();
  jest.spyOn(Alert, 'alert').mockImplementation(() => {});
});

afterEach(() => {
  GOOGLE_AUTH_CONFIG.webClientId = '';
  jest.restoreAllMocks();
});

test('deleteFlashcard and deleteAccount send authenticated DELETE requests', async () => {
  const previousFetch = globalThis.fetch;
  const fetchMock = jest
    .fn()
    .mockResolvedValueOnce({
      ok: true,
      json: async () => ({ deleted: true, user_flashcard_id: 'card/1' }),
    })
    .mockResolvedValueOnce({
      ok: true,
      json: async () => ({ message: 'Account deleted' }),
    });
  globalThis.fetch = fetchMock as unknown as typeof fetch;
  try {
    const cardRes = await deleteFlashcard('jwt-token', 'card/1');
    expect(cardRes).toEqual({ deleted: true, user_flashcard_id: 'card/1' });
    expect(fetchMock.mock.calls[0][0]).toContain('/flashcards/card%2F1');
    expect(fetchMock.mock.calls[0][1]).toEqual(
      expect.objectContaining({
        method: 'DELETE',
        headers: expect.objectContaining({ Authorization: 'Bearer jwt-token' }),
      }),
    );

    const accountRes = await deleteAccount('jwt-token');
    expect(accountRes).toEqual({ message: 'Account deleted' });
    expect(fetchMock.mock.calls[1][0]).toContain('/users/me');
    expect(fetchMock.mock.calls[1][1]).toEqual(
      expect.objectContaining({
        method: 'DELETE',
        headers: expect.objectContaining({ Authorization: 'Bearer jwt-token' }),
      }),
    );
  } finally {
    globalThis.fetch = previousFetch;
  }
});

test('WordScreen confirms and deletes an owned saved flashcard then returns to wordBack', async () => {
  const removeCard = jest.fn().mockResolvedValue(undefined);
  const navigate = jest.fn();
  const cardWord = {
    id: 'owned-1',
    userFlashcardId: 'owned-1',
    term: 'kettle',
    ipa: '/ˈketl/',
    type: 'Từ đã lưu',
    meaning: 'ấm đun nước',
    example: 'Boil the kettle.',
    note: 'Ghi chú',
    level: 'A2' as const,
    scene: 'kitchen',
  };
  const props = {
    navigate,
    token: 'jwt',
    offline: false,
    reloadData: jest.fn().mockResolvedValue(undefined),
    onLogout: jest.fn().mockResolvedValue(undefined),
    wordId: 'owned-1',
    wordBack: 'saved',
    saved: ['owned-1'],
    toggleSaved: jest.fn(),
    removeCard,
    wordForId: () => cardWord,
    user: { id: 'u1' },
    scanResult: null,
    saving: false,
    cards: [{ user_flashcard_id: 'owned-1', keyword: 'kettle' }],
    setSceneId: jest.fn(),
    selectImage: jest.fn(),
  } as unknown as ScreenProps;

  let renderer!: ReactTestRenderer.ReactTestRenderer;
  await ReactTestRenderer.act(async () => {
    renderer = ReactTestRenderer.create(<WordScreen {...props} />);
  });
  try {
    const deleteBtn = renderer.root
      .findAllByProps({ accessibilityLabel: 'Xóa thẻ từ' })
      .find(node => typeof node.props.onPress === 'function');
    expect(deleteBtn).toBeDefined();

    await ReactTestRenderer.act(async () => deleteBtn!.props.onPress());
    const confirmAction = jest
      .mocked(Alert.alert)
      .mock.calls.at(-1)?.[2]
      ?.find(btn => btn.style === 'destructive')?.onPress;
    expect(confirmAction).toBeDefined();

    await ReactTestRenderer.act(async () => {
      confirmAction?.();
      await Promise.resolve();
    });
    expect(removeCard).toHaveBeenCalledWith('owned-1');
    expect(navigate).toHaveBeenCalledWith('saved');
  } finally {
    await ReactTestRenderer.act(async () => renderer.unmount());
  }
});

test('ProfileScreen deletes account on confirmation, hides unconfigured Google link unless already linked, and supports EN locale', async () => {
  const onDeleteAccount = jest.fn().mockResolvedValue(undefined);
  const baseProps = {
    navigate: jest.fn(),
    totalSaved: 4,
    onVoiceSpeedChange: jest.fn(),
    preferencesBusy: false,
    offline: false,
    history: [],
    user: {
      id: 'u1',
      username: 'alice',
      email: 'alice@example.com',
      display_name: 'Alice',
      daily_quota_left: 3,
      account_tier: 'free',
      google_linked: false,
    },
    onGoogleLink: jest.fn(),
    googleLinkBusy: false,
    onLogout: jest.fn(),
    onDeleteAccount,
    deletingAccount: false,
    cachedCount: 2,
    savedAt: '2026-11-28T00:00:00.000Z',
    reviewQueue: [],
    syncingReviews: false,
    syncError: null,
    storageError: null,
    syncReviews: jest.fn().mockResolvedValue(undefined),
    discardReview: jest.fn().mockResolvedValue(undefined),
  } as unknown as ScreenProps;

  let renderer!: ReactTestRenderer.ReactTestRenderer;
  await ReactTestRenderer.act(async () => {
    renderer = ReactTestRenderer.create(
      <I18nProvider initialLocale="en">
        <ProfileScreen {...baseProps} />
        <SyncScreen {...baseProps} />
      </I18nProvider>,
    );
  });
  try {
    const texts = renderer.root
      .findAllByType(Text)
      .map(node => node.props.children)
      .flat()
      .join(' ');
    expect(texts).toContain('Photo Scan Quota');
    expect(texts).toContain('3 scans left today (free Plan)');
    expect(texts).toContain('Saved at:');

    // Google Link button hidden when webClientId is empty and user is not linked
    expect(
      renderer.root.findAllByProps({ accessibilityLabel: 'Link Google' }),
    ).toHaveLength(0);

    // Delete account confirmation invokes onDeleteAccount
    const deleteBtn = renderer.root
      .findAllByProps({ accessibilityLabel: 'Delete account' })
      .find(node => typeof node.props.onPress === 'function');
    expect(deleteBtn).toBeDefined();
    await ReactTestRenderer.act(async () => deleteBtn!.props.onPress());
    const confirmAction = jest
      .mocked(Alert.alert)
      .mock.calls.at(-1)?.[2]
      ?.find(btn => btn.style === 'destructive')?.onPress;
    await ReactTestRenderer.act(async () => {
      confirmAction?.();
      await Promise.resolve();
    });
    expect(onDeleteAccount).toHaveBeenCalledTimes(1);

    // Already-linked Google account still displays Linked status even when webClientId is empty
    await ReactTestRenderer.act(async () => {
      renderer.update(
        <I18nProvider initialLocale="en">
          <ProfileScreen
            {...baseProps}
            user={{ ...baseProps.user!, google_linked: true }}
          />
        </I18nProvider>,
      );
    });
    expect(
      renderer.root.findAllByProps({ accessibilityLabel: 'Google Linked' })
        .length,
    ).toBeGreaterThan(0);
  } finally {
    await ReactTestRenderer.act(async () => renderer.unmount());
  }
});

test('navigation back stack restores actual previous screen for Camera -> History and Profile -> Onboarding', async () => {
  jest.mocked(Keychain.getGenericPassword).mockResolvedValueOnce(false);
  let renderer!: ReactTestRenderer.ReactTestRenderer;
  try {
    await ReactTestRenderer.act(async () => {
      renderer = ReactTestRenderer.create(
        <SWRConfig value={{ provider: () => new Map(), dedupingInterval: 0 }}>
          <App />
        </SWRConfig>,
      );
    });

    // Camera -> History -> Back -> Camera
    const scanTab = renderer.root
      .findAllByProps({ accessibilityLabel: 'Quét ảnh' })
      .find(node => typeof node.props.onPress === 'function')!;
    await ReactTestRenderer.act(async () => scanTab.props.onPress());

    const historyBtn = renderer.root
      .findAllByProps({ accessibilityLabel: 'Lịch sử quét' })
      .find(node => typeof node.props.onPress === 'function')!;
    await ReactTestRenderer.act(async () => historyBtn.props.onPress());

    const backFromHistory = renderer.root
      .findAllByProps({ accessibilityLabel: 'Quay lại' })
      .find(node => typeof node.props.onPress === 'function')!;
    await ReactTestRenderer.act(async () => backFromHistory.props.onPress());

    expect(
      renderer.root.findAllByProps({
        accessibilityLabel: 'Chụp ảnh bằng máy ảnh',
      }).length,
    ).toBeGreaterThan(0);

    // Profile -> Onboarding -> Skip -> Profile
    const profileTab = renderer.root
      .findAllByProps({ accessibilityLabel: 'Cá nhân' })
      .find(node => typeof node.props.onPress === 'function')!;
    await ReactTestRenderer.act(async () => profileTab.props.onPress());

    const introItem = renderer.root
      .findAll(
        node =>
          typeof node.props.onPress === 'function' &&
          node
            .findAllByType(Text)
            .some(t => t.props.children === 'Giới thiệu ứng dụng'),
      )[0];
    await ReactTestRenderer.act(async () => introItem.props.onPress());

    const skipBtn = renderer.root
      .findAll(
        node =>
          typeof node.props.onPress === 'function' &&
          node.findAllByType(Text).some(t => t.props.children === 'Bỏ qua'),
      )[0];
    await ReactTestRenderer.act(async () => skipBtn.props.onPress());

    expect(
      renderer.root
        .findAllByType(Text)
        .some(t => t.props.children === 'Góc học tập của bạn'),
    ).toBe(true);
  } finally {
    await ReactTestRenderer.act(async () => renderer?.unmount());
  }
});
