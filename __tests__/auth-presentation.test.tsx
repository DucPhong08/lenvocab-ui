import React from 'react';
import ReactTestRenderer, { act } from 'react-test-renderer';
import { Text } from 'react-native';
import { GoogleSigninButton } from '@react-native-google-signin/google-signin';
import { AuthScreen } from '@/screens/account/AuthScreen';
import { GOOGLE_AUTH_CONFIG } from '@/services/auth/googleConfig';
import type { ScreenProps } from '@/types/screen';

jest.mock('lucide-react-native');

afterEach(() => {
  GOOGLE_AUTH_CONFIG.webClientId = '';
});

test('Google button retains error feedback and follows the shared authentication busy state', async () => {
  GOOGLE_AUTH_CONFIG.webClientId = 'test-web-client-id';
  const onGoogleAuth = jest.fn().mockRejectedValue(new Error('Google chưa được cấu hình'));
  const props = {
    navigate: jest.fn(), onAuth: jest.fn(), onGoogleAuth,
    authBusy: false, scrollToTop: jest.fn(),
  } as unknown as ScreenProps;
  let view!: ReactTestRenderer.ReactTestRenderer;
  await act(async () => { view = ReactTestRenderer.create(<AuthScreen {...props} />); });
  try {
    const button = () => view.root.findByType(GoogleSigninButton);
    expect(button().props.accessibilityLabel).toBe('Tiếp tục với Google');
    await act(async () => { button().props.onPress(); });
    expect(onGoogleAuth).toHaveBeenCalledTimes(1);
    expect(view.root.findAllByType(Text).some(node => node.props.children === 'Google chưa được cấu hình')).toBe(true);
    await act(async () => { view.update(<AuthScreen {...props} authBusy />); });
    expect(button().props.disabled).toBe(true);
    expect(button().props.accessibilityState.disabled).toBe(true);
  } finally {
    await act(async () => view.unmount());
  }
});

test('hides Google sign-in button and divider when webClientId is empty', async () => {
  GOOGLE_AUTH_CONFIG.webClientId = '   ';
  const props = {
    navigate: jest.fn(), onAuth: jest.fn(), onGoogleAuth: jest.fn(),
    authBusy: false, scrollToTop: jest.fn(),
  } as unknown as ScreenProps;
  let view!: ReactTestRenderer.ReactTestRenderer;
  await act(async () => { view = ReactTestRenderer.create(<AuthScreen {...props} />); });
  try {
    expect(view.root.findAllByType(GoogleSigninButton)).toHaveLength(0);
    expect(view.root.findAllByType(Text).some(node => node.props.children === 'hoặc')).toBe(false);
  } finally {
    await act(async () => view.unmount());
  }
});

test('Google registration works without submitting empty username and password fields', async () => {
  GOOGLE_AUTH_CONFIG.webClientId = 'test-web-client-id';
  const onAuth = jest.fn();
  const onGoogleAuth = jest.fn().mockResolvedValue(undefined);
  const props = {
    navigate: jest.fn(), onAuth, onGoogleAuth,
    authBusy: false, scrollToTop: jest.fn(),
  } as unknown as ScreenProps;
  let view!: ReactTestRenderer.ReactTestRenderer;
  await act(async () => { view = ReactTestRenderer.create(<AuthScreen {...props} />); });
  try {
    const switchMode = view.root.findAllByProps({
      accessibilityLabel: 'Chưa có tài khoản? Đăng ký',
    })[0];
    expect(switchMode).toBeDefined();
    await act(async () => { switchMode!.props.onPress(); });
    const googleButton = view.root.findByType(GoogleSigninButton);
    expect(googleButton.props.accessibilityLabel).toBe('Đăng ký bằng Google');
    await act(async () => { googleButton.props.onPress(); });
    expect(onGoogleAuth).toHaveBeenCalledTimes(1);
    expect(onAuth).not.toHaveBeenCalled();
    expect(view.root.findAllByType(Text).some(node =>
      typeof node.props.children === 'string' && node.props.children.includes('Không cần nhập username'),
    )).toBe(true);
    await act(async () => { view.update(<AuthScreen {...props} authBusy />); });
    expect(view.root.findByType(GoogleSigninButton).props.disabled).toBe(true);
  } finally {
    await act(async () => view.unmount());
  }
});
