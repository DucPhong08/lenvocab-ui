import { act, create } from 'react-test-renderer';
import { Image, Text } from 'react-native';
import type { User } from '@/api/contracts';
import { UserAvatar } from '@/components/UserAvatar';

const user = { display_name: 'lan', account_tier: 'FREE', avatar_url: null } as User;

test('ảnh đại diện: chữ cái khi chưa có ảnh hoặc ảnh lỗi, vòng cầu vồng chỉ cho Premium', async () => {
  let view!: ReturnType<typeof create>;
  const show = (val: User | null) =>
    act(async () => {
      if (view) view.update(<UserAvatar user={val} size={72} />);
      else view = create(<UserAvatar user={val} size={72} />);
    });
  const hasRing = () => JSON.stringify(view.toJSON()).includes('RNSVGPath');

  await show(user);
  expect(view.root.findByType(Text).props.children).toBe('L');
  expect(hasRing()).toBe(false);

  await show({ ...user, account_tier: 'PREMIUM', avatar_url: 'https://img.test/1.jpg' });
  expect(hasRing()).toBe(true);
  expect(view.root.findByType(Image).props.source.uri).toBe('https://img.test/1.jpg');

  // Link hết hạn thì hiện chữ cái, có link mới thì tải lại.
  await act(async () => view.root.findByType(Image).props.onError());
  expect(view.root.findByType(Text).props.children).toBe('L');
  await show({ ...user, avatar_url: 'https://img.test/2.jpg' });
  expect(view.root.findAllByType(Image).length).toBeGreaterThan(0);
  act(() => view.unmount());
});
