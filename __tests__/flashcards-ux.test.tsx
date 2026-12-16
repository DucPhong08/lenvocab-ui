import React, { act } from 'react';
import Renderer from 'react-test-renderer';
import { Pressable, StyleSheet, Text, TextInput } from 'react-native';
import { defaultTheme } from '@/theme';
import { FlashcardsScreen } from '@/screens/learn/FlashcardsScreen';
import { ReviewScreen } from '@/screens/learn/ReviewScreen';
import { ContextExercise } from '@/screens/learn/components/ContextExercise';
import type { Flashcard } from '@/api/contracts';
import type { Word } from '@/data/vocabulary';
import type { ScreenProps } from '@/types/screen';

jest.mock('lucide-react-native');

const mockPlay = jest.fn();
jest.mock('@/hooks/useAudio', () => ({
  useAudio: () => ({ play: mockPlay, isPlaying: false }),
}));
jest.mock('@/utils/sfx', () => ({
  playSfx: jest.fn(),
  sfx: { play: jest.fn() },
}));

const card: Flashcard = {
  user_flashcard_id: 'card-1',
  global_flashcard_id: 'global-1',
  keyword: 'lantern',
  pronunciation: '/ˈlæn.tən/',
  meaning_vi: 'đèn lồng',
  example_1: 'A paper lantern.',
  example_2: 'Hang the lantern.',
  related_words: [],
  audio_base64: null,
  status: 'CONFIRMED',
  interval: 1,
  repetitions: 0,
  efactor: 2.5,
  next_review_date: '2026-10-26',
};

const word: Word = {
  id: 'lantern',
  term: 'lantern',
  ipa: '/ˈlæn.tən/',
  type: 'noun',
  meaning: 'đèn lồng',
  example: 'A paper lantern.',
  note: '',
  level: 'B1',
  scene: 'street',
};

function screenProps(overrides: Partial<ScreenProps> = {}): ScreenProps {
  return {
    navigate: jest.fn(),
    cards: [card],
    due: [card],
    saved: ['card-1'],
    totalSaved: 1,
    user: { id: 'u1', username: 'phong' } as ScreenProps['user'],
    token: 'token',
    loadingData: false,
    dataError: null,
    submitReview: jest.fn().mockResolvedValue(undefined),
    reloadData: jest.fn().mockResolvedValue(undefined),
    ...overrides,
  } as unknown as ScreenProps;
}

let view: Renderer.ReactTestRenderer;
beforeEach(() => {
  mockPlay.mockClear();
});
afterEach(async () => {
  if (view) await act(async () => view.unmount());
});

function button(label: string) {
  const node = view.root.findAll(
    item =>
      item.props.accessibilityLabel === label &&
      typeof item.props.onPress === 'function',
  )[0];
  expect(node).toBeDefined();
  return node;
}

function allText() {
  return view.root
    .findAllByType(Text)
    .map(node => node.props.children)
    .flat()
    .join(' ');
}

test('tapping flashcard face flips it, keeps AudioButton and back meaning outside flip Pressable for a11y', async () => {
  await act(async () => {
    view = Renderer.create(<FlashcardsScreen {...screenProps()} />);
  });

  expect(allText()).toContain('Chạm thẻ để xem nghĩa');
  expect(allText()).not.toContain('đèn lồng');

  const flipButton = button('Chạm thẻ để xem nghĩa');
  const audioButton = button('Nghe phát âm');
  expect(
    flipButton
      .findAllByType(Pressable)
      .some(node => node.props.accessibilityLabel === 'Nghe phát âm'),
  ).toBe(false);

  await act(async () => {
    audioButton.props.onPress({ stopPropagation: jest.fn() });
  });
  expect(mockPlay).toHaveBeenCalledWith(null, 'card-1');
  expect(allText()).not.toContain('đèn lồng');

  await act(async () => {
    flipButton.props.onPress();
  });
  expect(allText()).toContain('đèn lồng');
  expect(allText()).not.toContain('Chạm thẻ để xem nghĩa');

  const flippedCardButton = button('lantern');
  const swallowedTexts = flippedCardButton
    .findAllByType(Text)
    .map(node => node.props.children);
  expect(swallowedTexts).not.toContain('đèn lồng');
  expect(swallowedTexts).not.toContain('A paper lantern.');
});

test('SM-2 rating buttons use error and success tokens and preview the next review', async () => {
  const { colors } = defaultTheme;
  await act(async () => {
    view = Renderer.create(<FlashcardsScreen {...screenProps()} />);
  });
  await act(async () => {
    button('Xem nghĩa').props.onPress();
  });

  const expected = [
    ['Chưa nhớ', colors.error, colors.errorTint],
    ['Nhớ rồi', colors.success, colors.successTint],
  ] as const;

  for (const [label, borderAndText, background] of expected) {
    const pressable = button(label);
    const cardStyle = StyleSheet.flatten(pressable.props.style);
    const [title, hint] = pressable.findAllByType(Text);
    expect(cardStyle.borderColor).toBe(borderAndText);
    expect(cardStyle.backgroundColor).toBe(background);
    expect(StyleSheet.flatten(title.props.style).color).toBe(borderAndText);
    expect(hint.props.children).toBe('ôn lại ngày mai');
  }
});

test('ContextExercise highlights input border with success or error color after grading', async () => {
  const { colors } = defaultTheme;
  await act(async () => {
    view = Renderer.create(
      <ContextExercise
        word={word}
        sentence="A paper ____."
        answered={false}
        onAnswer={jest.fn()}
      />,
    );
  });

  expect(
    StyleSheet.flatten(view.root.findByType(TextInput).props.style).borderColor,
  ).toBe(colors.line);

  await act(async () => {
    view.update(
      <ContextExercise
        word={word}
        sentence="A paper ____."
        answered
        correct
        onAnswer={jest.fn()}
      />,
    );
  });
  expect(
    StyleSheet.flatten(view.root.findByType(TextInput).props.style).borderColor,
  ).toBe(colors.success);

  await act(async () => {
    view.update(
      <ContextExercise
        word={word}
        sentence="A paper ____."
        answered
        correct={false}
        onAnswer={jest.fn()}
      />,
    );
  });
  expect(
    StyleSheet.flatten(view.root.findByType(TextInput).props.style).borderColor,
  ).toBe(colors.error);
});

test('ReviewScreen frames SM-2 review and quick quiz modes clearly', async () => {
  const props = screenProps();
  await act(async () => {
    view = Renderer.create(<ReviewScreen {...props} />);
  });

  const text = allText();
  expect(text).toContain('Ôn nhanh');
  expect(text).toContain('1 từ đến hạn');
  expect(text).toContain('Quiz nhanh');
  expect(text).toContain('không đổi lịch ôn');
  expect(button('Ôn 1 từ')).toBeDefined();
  expect(button('Quiz nhanh')).toBeDefined();
});
