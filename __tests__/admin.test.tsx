import { act, create, type ReactTestInstance } from 'react-test-renderer';
import { SWRConfig } from 'swr';
import { getAdminStats, getSystemSettings, updateSystemSettings } from '@/api/endpoints';
import { vi } from '@/i18n';
import { AdminScreen } from '@/screens/account/AdminScreen';
import type { ScreenProps } from '@/types/screen';
import { closeAlert, currentAlert } from '@/utils/appAlert';
import { settle } from './helpers';

jest.mock('@/api/endpoints', () => ({
  getAdminStats: jest.fn(),
  getSystemSettings: jest.fn(),
  updateSystemSettings: jest.fn(),
}));

const settings = { free_daily_quota: 10, premium_daily_quota: 50, maintenance_mode: false };

async function show() {
  const props = {
    token: 't',
    goBack: jest.fn(),
    onUnauthorized: jest.fn(async () => {}),
  } as unknown as ScreenProps;
  let view!: ReturnType<typeof create>;
  await act(async () => {
    view = create(
      <SWRConfig value={{ provider: () => new Map() }}>
        <AdminScreen {...props} />
      </SWRConfig>,
    );
  });
  await settle();
  const byLabel = (label: string, prop: string): ReactTestInstance =>
    view.root.findAll(n => n.props.accessibilityLabel === label && n.props[prop])[0];
  return { view, byLabel };
}

beforeEach(() => {
  jest.clearAllMocks();
  (getAdminStats as jest.Mock).mockResolvedValue({
    total_users: 128,
    plus_users: 17,
    new_users: 23,
    saved_cards: 1846,
    reviews_by_day: [{ date: '2026-12-22', count: 88 }, { date: '2026-12-23', count: 0 }],
  });
  (getSystemSettings as jest.Mock).mockResolvedValue(settings);
  (updateSystemSettings as jest.Mock).mockImplementation(async (_t, changes) => ({
    ...settings,
    ...changes,
  }));
});

test('hiện số liệu và đổi lượt quét của gói Miễn phí', async () => {
  const { view, byLabel } = await show();
  const text = JSON.stringify(view.toJSON());
  for (const part of ['128', '1846', '22/12', vi.admin.reviews(88)]) expect(text).toContain(part);
  const chip = `${vi.admin.freeQuota}: 20`;
  await act(async () => byLabel(chip, 'onPress').props.onPress());
  await settle();
  expect(updateSystemSettings).toHaveBeenCalledWith('t', { free_daily_quota: 20 });
  expect(byLabel(chip, 'onPress').props.accessibilityState.selected).toBe(true);
  act(() => view.unmount());
});

test('bật bảo trì phải xác nhận trước', async () => {
  const { view, byLabel } = await show();
  act(() => byLabel(vi.admin.maintenance, 'onValueChange').props.onValueChange(true));
  expect(updateSystemSettings).not.toHaveBeenCalled();
  const alert = currentAlert();
  await act(async () => closeAlert(alert.id, alert.buttons.find(b => b.style === 'destructive')));
  await settle();
  expect(updateSystemSettings).toHaveBeenCalledWith('t', { maintenance_mode: true });
  act(() => view.unmount());
});
