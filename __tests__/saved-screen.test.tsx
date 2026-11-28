import React from 'react';
import ReactTestRenderer from 'react-test-renderer';
import { Text, TextInput } from 'react-native';
import { listFlashcards } from '@/api/endpoints/listFlashcards';
import { SavedScreen } from '@/screens/learn/SavedScreen';
import type { ScreenProps } from '@/types/screen';
import type { Flashcard } from '@/api/contracts';

jest.mock('lucide-react-native');
jest.mock('@/api/endpoints/listFlashcards', () => ({
  listFlashcards: jest.fn(),
}));
jest.mock('@/components/WordGrid', () => ({
  WordGrid: ({ words }: { words: { term: string }[] }) => {
    const mockReact = require('react');
    const { Text: MockText } = require('react-native');
    return mockReact.createElement(
      MockText,
      null,
      words.map(word => word.term).join(' '),
    );
  },
}));
const card: Flashcard = {
  user_flashcard_id: 'cup',
  global_flashcard_id: 'global',
  keyword: 'cup',
  pronunciation: null,
  meaning_vi: 'cốc',
  example_1: 'A',
  example_2: 'B',
  related_words: [],
  audio_base64: null,
  status: 'CONFIRMED',
  interval: 1,
  repetitions: 0,
  efactor: 2.5,
  next_review_date: '2026-10-25',
};

test.each(['error', 'loading'])(
  'keeps a saved card visible during background %s',
  async kind => {
    const props = {
      cards: [card],
      saved: ['cup'],
      totalSaved: 0,
      user: { id: 'user' },
      token: 'token',
      hasMoreCards: false,
      loadingMoreCards: false,
      loadingData: kind === 'loading',
      dataError: kind === 'error' ? 'offline' : null,
      reloadData: jest.fn().mockResolvedValue(undefined),
      navigate: jest.fn(),
      openWord: jest.fn(),
    } as unknown as ScreenProps;
    let renderer!: ReactTestRenderer.ReactTestRenderer;
    await ReactTestRenderer.act(async () => {
      renderer = ReactTestRenderer.create(<SavedScreen {...props} />);
    });
    try {
      expect(
        renderer.root
          .findAllByType(Text)
          .some(node => node.props.children === 'cup'),
      ).toBe(true);
      if (kind === 'error') {
        const button = renderer.root.findAll(
          node =>
            node.props.accessibilityLabel === 'Tải lại kho từ' &&
            typeof node.props.onPress === 'function',
        )[0];
        expect(button).toBeDefined();
        await ReactTestRenderer.act(async () => button.props.onPress());
        expect(props.reloadData).toHaveBeenCalledTimes(1);
      }
    } finally {
      await ReactTestRenderer.act(async () => renderer.unmount());
    }
  },
);

test('queries server-side search with debounce and pagination instead of draining library pages', async () => {
  jest.useFakeTimers();
  const loadMoreCards = jest.fn().mockResolvedValue(undefined);
  const matchPage1: Flashcard = {
    ...card,
    user_flashcard_id: 'lamp-1',
    keyword: 'lamp',
    meaning_vi: 'đèn bàn',
  };
  const matchPage2: Flashcard = {
    ...card,
    user_flashcard_id: 'lamp-2',
    keyword: 'floor lamp',
    meaning_vi: 'đèn cây',
  };
  jest
    .mocked(listFlashcards)
    .mockReset()
    .mockResolvedValueOnce({
      items: [matchPage1],
      total: 2,
      next_offset: 30,
    })
    .mockResolvedValueOnce({
      items: [matchPage2],
      total: 2,
      next_offset: null,
    });

  const props = {
    cards: [card],
    saved: ['cup'],
    totalSaved: 120,
    user: { id: 'user' },
    token: 'token',
    offline: false,
    hasMoreCards: true,
    loadingMoreCards: false,
    loadMoreCards,
    loadingData: false,
    dataError: null,
    reloadData: jest.fn().mockResolvedValue(undefined),
    navigate: jest.fn(),
    openWord: jest.fn(),
  } as unknown as ScreenProps;

  let renderer!: ReactTestRenderer.ReactTestRenderer;
  try {
    await ReactTestRenderer.act(async () => {
      renderer = ReactTestRenderer.create(<SavedScreen {...props} />);
    });

    const openSearch = renderer.root.findAll(
      node =>
        node.props.accessibilityLabel === 'Tìm kiếm và lọc từ' &&
        typeof node.props.onPress === 'function',
    )[0];
    await ReactTestRenderer.act(async () => openSearch.props.onPress());

    const input = renderer.root.findByType(TextInput);
    await ReactTestRenderer.act(async () => {
      input.props.onChangeText('la');
      input.props.onChangeText('lamp');
    });

    // Before 250ms debounce elapses, neither server search nor page-draining fires
    expect(listFlashcards).not.toHaveBeenCalled();
    expect(loadMoreCards).not.toHaveBeenCalled();

    await ReactTestRenderer.act(async () => {
      await jest.advanceTimersByTimeAsync(250);
    });

    expect(loadMoreCards).not.toHaveBeenCalled();
    expect(listFlashcards).toHaveBeenCalledTimes(1);
    expect(listFlashcards).toHaveBeenCalledWith('token', 0, {
      q: 'lamp',
      filter: 'all',
    });
    expect(
      renderer.root
        .findAllByType(Text)
        .some(node => node.props.children === 'lamp'),
    ).toBe(true);

    // Load next page of server search matches
    const viewMore = renderer.root.findAll(
      node =>
        node.props.accessibilityLabel === 'Xem thêm từ' &&
        typeof node.props.onPress === 'function',
    )[0];
    expect(viewMore).toBeDefined();
    await ReactTestRenderer.act(async () => viewMore.props.onPress());

    expect(listFlashcards).toHaveBeenCalledTimes(2);
    expect(listFlashcards).toHaveBeenLastCalledWith('token', 30, {
      q: 'lamp',
      filter: 'all',
    });
    expect(
      renderer.root
        .findAllByType(Text)
        .some(node => node.props.children === 'lamp floor lamp'),
    ).toBe(true);
  } finally {
    jest.useRealTimers();
    await ReactTestRenderer.act(async () => renderer?.unmount());
  }
});

test('falls back to local card filtering when offline', async () => {
  jest.mocked(listFlashcards).mockReset();
  const reviewedCard: Flashcard = {
    ...card,
    user_flashcard_id: 'book',
    keyword: 'book',
    meaning_vi: 'sách',
    repetitions: 2,
  };
  const props = {
    cards: [card, reviewedCard],
    saved: ['cup', 'book'],
    totalSaved: 2,
    user: { id: 'user' },
    token: 'token',
    offline: true,
    hasMoreCards: false,
    loadingMoreCards: false,
    loadMoreCards: jest.fn(),
    loadingData: false,
    dataError: null,
    reloadData: jest.fn().mockResolvedValue(undefined),
    navigate: jest.fn(),
    openWord: jest.fn(),
  } as unknown as ScreenProps;

  let renderer!: ReactTestRenderer.ReactTestRenderer;
  await ReactTestRenderer.act(async () => {
    renderer = ReactTestRenderer.create(<SavedScreen {...props} />);
  });
  try {
    const openSearch = renderer.root.findAll(
      node =>
        node.props.accessibilityLabel === 'Tìm kiếm và lọc từ' &&
        typeof node.props.onPress === 'function',
    )[0];
    await ReactTestRenderer.act(async () => openSearch.props.onPress());
    const reviewedChip = renderer.root.findAll(
      node =>
        typeof node.props.onPress === 'function' &&
        node
          .findAllByType(Text)
          .some(textNode => textNode.props.children === 'Đã ôn'),
    )[0];
    await ReactTestRenderer.act(async () => reviewedChip.props.onPress());

    expect(listFlashcards).not.toHaveBeenCalled();
    expect(
      renderer.root
        .findAllByType(Text)
        .some(node => node.props.children === 'book'),
    ).toBe(true);
  } finally {
    await ReactTestRenderer.act(async () => renderer.unmount());
  }
});
