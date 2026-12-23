import React from 'react';
import ReactTestRenderer, { act } from 'react-test-renderer';
import { Modal, Text } from 'react-native';
import { PlusOffer } from '@/screens/account/components/PlusOffer';
import { PrimaryButton } from '@/components/PrimaryButton';
import type { User } from '@/api/contracts';

jest.mock('lucide-react-native');

const free = { account_tier: 'FREE', plus_trial_eligible: true } as User;

test('shows the free offer and calls the backend activation action', async () => {
  const activate = jest.fn().mockResolvedValue(undefined);
  let view!: ReactTestRenderer.ReactTestRenderer;
  await act(async () => {
    view = ReactTestRenderer.create(
      <PlusOffer
        offline={false}
        user={free}
        navigate={jest.fn()}
        onActivatePlusTrial={activate}
      />,
    );
  });
  try {
    await act(async () => {
      view.root
        .findAllByProps({ accessibilityLabel: 'Nâng cấp Plus' })[0]
        .props.onPress();
    });
    expect(view.root.findByType(Modal).props.visible).toBe(true);
    expect(
      view.root
        .findAllByType(Text)
        .some(node => node.props.children === '0đ tháng đầu'),
    ).toBe(true);
    expect(view.root.findByType(PrimaryButton).props.disabled).toBe(false);
    await act(async () => {
      view.root.findByType(PrimaryButton).props.onPress();
    });
    expect(activate).toHaveBeenCalledTimes(1);
  } finally {
    await act(async () => view.unmount());
  }
});

test('offline and older servers cannot grant trial access on the client', async () => {
  const activate = jest.fn();
  let view!: ReactTestRenderer.ReactTestRenderer;
  await act(async () => {
    view = ReactTestRenderer.create(
      <PlusOffer
        offline
        user={free}
        navigate={jest.fn()}
        onActivatePlusTrial={activate}
      />,
    );
  });
  try {
    await act(async () => {
      view.root
        .findAllByProps({ accessibilityLabel: 'Nâng cấp Plus' })[0]
        .props.onPress();
    });
    expect(view.root.findByType(PrimaryButton).props.disabled).toBe(true);
    await act(async () => {
      view.root.findByType(PrimaryButton).props.onPress();
    });
    expect(activate).not.toHaveBeenCalled();
    await act(async () => {
      view.update(
        <PlusOffer
        offline={false}
          user={{ account_tier: 'FREE' } as User}
          navigate={jest.fn()}
          onActivatePlusTrial={activate}
        />,
      );
    });
    expect(view.root.findByType(PrimaryButton).props.disabled).toBe(true);
  } finally {
    await act(async () => view.unmount());
  }
});

test('active and expired trials do not offer a second activation', async () => {
  const trial = {
    ...free,
    account_tier: 'PREMIUM',
    plus_trial_eligible: false,
    plus_trial_started_at: '2026-01-01T00:00:00Z',
    plus_trial_expires_at: '2099-02-01T00:00:00Z',
  } as User;
  let view!: ReactTestRenderer.ReactTestRenderer;
  await act(async () => {
    view = ReactTestRenderer.create(
      <PlusOffer offline={false} user={trial} navigate={jest.fn()} />,
    );
  });
  try {
    await act(async () => {
      view.root
        .findAllByProps({ accessibilityLabel: 'Bạn đang dùng thử Plus' })[0]
        .props.onPress();
    });
    expect(view.root.findAllByType(PrimaryButton)).toHaveLength(0);
    await act(async () => {
      view.update(
        <PlusOffer
        offline={false}
          user={{ ...trial, plus_trial_expires_at: '2026-02-01T00:00:00Z' }}
          navigate={jest.fn()}
        />,
      );
    });
    expect(view.root.findAllByType(PrimaryButton)).toHaveLength(0);
    expect(
      view.root
        .findAllByType(Text)
        .some(
          node => node.props.children === 'Bạn đã sử dụng ưu đãi tháng đầu',
        ),
    ).toBe(true);
  } finally {
    await act(async () => view.unmount());
  }
});

test('guests are directed to sign in before activation', async () => {
  const navigate = jest.fn();
  let view!: ReactTestRenderer.ReactTestRenderer;
  await act(async () => {
    view = ReactTestRenderer.create(
      <PlusOffer offline={false} user={null} navigate={navigate} />,
    );
  });
  try {
    await act(async () => {
      view.root
        .findAllByProps({ accessibilityLabel: 'Nâng cấp Plus' })[0]
        .props.onPress();
    });
    await act(async () => {
      view.root.findByType(PrimaryButton).props.onPress();
    });
    expect(navigate).toHaveBeenCalledWith('auth');
  } finally {
    await act(async () => view.unmount());
  }
});
