import { act, create, type ReactTestInstance } from 'react-test-renderer';
import { TextInput } from 'react-native';
import { ApiError } from '@/api/client';
import { vi } from '@/i18n';
import { EditProfileScreen } from '@/screens/account/EditProfileScreen';
import type { ScreenProps } from '@/types/screen';
import { settle, user } from './helpers';

// Ảnh đại diện cần module native chọn ảnh, không liên quan đến bài kiểm tra này.
jest.mock('@/screens/account/components/AvatarPicker', () => ({ AvatarPicker: () => null }));

async function show(over: Partial<ScreenProps> = {}) {
  const props = {
    user: { ...user, display_name: 'Minh Anh', email: null },
    goBack: jest.fn(),
    avatarBusy: false,
    profileBusy: false,
    onAvatarChange: jest.fn(),
    onUpdateProfile: jest.fn(async () => {}),
    ...over,
  } as unknown as ScreenProps;
  let view!: ReturnType<typeof create>;
  await act(async () => {
    view = create(<EditProfileScreen {...props} />);
  });
  await settle();
  const input = (label: string): ReactTestInstance =>
    view.root.findAllByType(TextInput).find(n => n.props.accessibilityLabel === label)!;
  const saveButton = () =>
    view.root.find(n => n.props.accessibilityLabel === vi.profile.saveProfile && !!n.props.onPress);
  const text = () => JSON.stringify(view.toJSON());
  return { props, view, input, saveButton, text };
}

test('chưa sửa gì thì nút lưu bị khóa, username chỉ đọc', async () => {
  const { saveButton, input, view } = await show();
  expect(saveButton().props.accessibilityState.disabled).toBe(true);
  expect(input(vi.auth.usernameLabel).props.editable).toBe(false);
  act(() => view.unmount());
});

test('email sai dạng thì báo lỗi và không gửi', async () => {
  const { props, saveButton, input, text, view } = await show();
  await act(async () => input(vi.profile.recoveryEmailLabel).props.onChangeText('abc@'));
  await act(async () => saveButton().props.onPress());
  expect(text()).toContain(vi.auth.invalidEmail);
  expect(props.onUpdateProfile).not.toHaveBeenCalled();
  expect(props.goBack).not.toHaveBeenCalled();
  act(() => view.unmount());
});

test('lưu hợp lệ: gửi giá trị đã chuẩn hóa rồi quay lại', async () => {
  const { props, saveButton, input, view } = await show();
  await act(async () => input(vi.profile.displayNameLabel).props.onChangeText('  Phong  '));
  await act(async () => input(vi.profile.recoveryEmailLabel).props.onChangeText(' Phong@Example.COM '));
  await act(async () => saveButton().props.onPress());
  expect(props.onUpdateProfile).toHaveBeenCalledWith({
    display_name: 'Phong',
    email: 'phong@example.com',
  });
  expect(props.goBack).toHaveBeenCalledTimes(1);
  act(() => view.unmount());
});

test('xóa trống email thì gửi null để máy chủ xóa', async () => {
  const withEmail = { ...user, display_name: 'Minh Anh', email: 'cu@example.com' };
  const { props, saveButton, input, view } = await show({ user: withEmail } as Partial<ScreenProps>);
  await act(async () => input(vi.profile.recoveryEmailLabel).props.onChangeText(''));
  await act(async () => saveButton().props.onPress());
  expect(props.onUpdateProfile).toHaveBeenCalledWith({ display_name: 'Minh Anh', email: null });
  act(() => view.unmount());
});

test('máy chủ báo email đã dùng thì hiện lỗi tại form và không quay lại', async () => {
  const onUpdateProfile = jest.fn(async () => {
    throw new ApiError('Email này đã được đăng ký.', 400);
  });
  const { props, saveButton, input, text, view } = await show({ onUpdateProfile });
  await act(async () => input(vi.profile.recoveryEmailLabel).props.onChangeText('trung@example.com'));
  await act(async () => saveButton().props.onPress());
  expect(text()).toContain('Email này đã được đăng ký.');
  expect(props.goBack).not.toHaveBeenCalled();
  act(() => view.unmount());
});
