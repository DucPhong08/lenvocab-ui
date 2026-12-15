import React from 'react';
import Renderer, { act } from 'react-test-renderer';
import { Text, TextInput } from 'react-native';
import { ApiError } from '@/api/client';
import { listFlashcards } from '@/api/endpoints';
import { SavedScreen } from '@/screens/learn/SavedScreen';
import type { ScreenProps } from '@/types/screen';
import type { Flashcard } from '@/api/contracts';

jest.mock('lucide-react-native');
jest.mock('@/api/endpoints', () => ({
  ...jest.requireActual('@/api/endpoints'),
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

const list = jest.mocked(listFlashcards);
const lamp = {
  ...card,
  user_flashcard_id: 'lamp-1',
  keyword: 'lamp',
  meaning_vi: 'đèn bàn',
};
const floorLamp = {
  ...card,
  user_flashcard_id: 'lamp-2',
  keyword: 'floor lamp',
  meaning_vi: 'đèn cây',
};
const firstPage = { items: [lamp], total: 2, next_offset: 30 };

let view: Renderer.ReactTestRenderer;
beforeEach(() => {
  list.mockReset();
  jest.useFakeTimers();
});
afterEach(async () => {
  await act(async () => view?.unmount());
  jest.useRealTimers();
});

async function mount(overrides: Partial<ScreenProps> = {}) {
  const props = {
    cards: [card],
    saved: ['cup'],
    totalSaved: 1,
    user: { id: 'user' },
    token: 'token',
    offline: false,
    hasMoreCards: false,
    loadingMoreCards: false,
    loadingData: false,
    dataError: null,
    loadMoreCards: jest.fn().mockResolvedValue(undefined),
    reloadData: jest.fn().mockResolvedValue(undefined),
    navigate: jest.fn(),
    openWord: jest.fn(),
    ...overrides,
  } as ScreenProps;
  await act(async () => {
    view = Renderer.create(<SavedScreen {...props} />);
  });
  return props;
}

async function press(label: string) {
  const button = view.root.findAll(
    node =>
      node.props.accessibilityLabel === label &&
      typeof node.props.onPress === 'function',
  )[0];
  expect(button).toBeDefined();
  await act(async () => button.props.onPress());
}

const type = (value: string) =>
  act(async () => view.root.findByType(TextInput).props.onChangeText(value));
const waitForSearch = () => act(() => jest.advanceTimersByTimeAsync(250));
const text = () =>
  view.root.findAllByType(Text).map(node => node.props.children);

test.each(['error', 'loading'])(
  'keeps a saved card visible during background %s',
  async kind => {
    const props = await mount({
      totalSaved: 0,
      loadingData: kind === 'loading',
      dataError: kind === 'error' ? 'offline' : null,
    });
    expect(text()).toContain('cup');
    if (kind === 'error') {
      expect(text()).toContain('1 từ đã lưu');
      await press('Tải lại kho từ');
      expect(props.reloadData).toHaveBeenCalledTimes(1);
    }
  },
);

test('queries server-side search with debounce and pagination instead of draining library pages', async () => {
  list
    .mockResolvedValueOnce(firstPage)
    .mockResolvedValueOnce({ items: [floorLamp], total: 2, next_offset: null });
  const { loadMoreCards } = await mount({
    totalSaved: 120,
    hasMoreCards: true,
  });
  await press('Tìm kiếm và lọc từ');
  await type('la');
  await act(() => jest.advanceTimersByTimeAsync(200));
  await type('lamp');
  expect(list).not.toHaveBeenCalled();
  expect(loadMoreCards).not.toHaveBeenCalled();

  await waitForSearch();
  expect(loadMoreCards).not.toHaveBeenCalled();
  expect(list).toHaveBeenCalledTimes(1);
  expect(list).toHaveBeenCalledWith('token', 0, { q: 'lamp', filter: 'all' });
  expect(text()).toContain('lamp');

  await press('Xem thêm từ');
  expect(list).toHaveBeenCalledTimes(2);
  expect(list).toHaveBeenLastCalledWith('token', 30, {
    q: 'lamp',
    filter: 'all',
  });
  expect(text()).toContain('lamp floor lamp');
});

test('falls back to local card filtering when offline', async () => {
  const reviewed = {
    ...card,
    user_flashcard_id: 'book',
    keyword: 'book',
    meaning_vi: 'sách',
    repetitions: 2,
  };
  await mount({
    cards: [card, reviewed],
    saved: ['cup', 'book'],
    totalSaved: 2,
    offline: true,
  });
  await press('Tìm kiếm và lọc từ');
  await press('Đã ôn');
  expect(text()).toContain('book');
  expect(text()).not.toContain('cup');
  await type('SÁCH');
  expect(text()).toContain('book');
  expect(list).not.toHaveBeenCalled();
});

test('ignores stale requests and retries only the failed results page', async () => {
  const onUnauthorized = jest.fn().mockResolvedValue(undefined);
  let rejectOld!: (reason: Error) => void;
  list
    .mockImplementationOnce(
      () =>
        new Promise((_, reject) => {
          rejectOld = reject;
        }),
    )
    .mockResolvedValueOnce(firstPage)
    .mockRejectedValueOnce(new Error('offline'))
    .mockResolvedValueOnce({
      items: [lamp, floorLamp],
      total: 2,
      next_offset: null,
    });

  await mount({ totalSaved: 40, onUnauthorized });
  await press('Tìm kiếm và lọc từ');
  await type('cup');
  await waitForSearch();
  await type('lamp');
  await act(async () => rejectOld(new ApiError('expired', 401)));
  expect(onUnauthorized).not.toHaveBeenCalled();
  await waitForSearch();
  await press('Xem thêm từ');
  expect(text()).toContain('lamp');
  await press('Thử lại');
  expect(list).toHaveBeenLastCalledWith('token', 30, {
    q: 'lamp',
    filter: 'all',
  });
  expect(text()).toContain('lamp floor lamp');
});
