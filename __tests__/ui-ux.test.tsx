import React from 'react';
import Renderer from 'react-test-renderer';
import { Alert, Image, Text } from 'react-native';
import * as cardImages from '@/api/endpoints/cardImage';
import { ResultsScreen } from '@/screens/discover/ResultsScreen';
import { cardWord } from '@/api/mappers/cardWord';
import { HomeScreen } from '@/screens/discover/HomeScreen';
import { WordScreen } from '@/screens/discover/WordScreen';
import { SavedScreen } from '@/screens/learn/SavedScreen';
import { FlashcardsScreen } from '@/screens/learn/FlashcardsScreen';
import { QuizScreen } from '@/screens/learn/QuizScreen';
import { ReviewScreen } from '@/screens/learn/ReviewScreen';
import { ProfileScreen } from '@/screens/account/ProfileScreen';
import { AppTabs } from '@/app/AppTabs';
import { getWord } from '@/data/getWord';
import type { ScreenProps } from '@/types/screen';
import type { Flashcard } from '@/api/contracts';

jest.mock('lucide-react-native');
const mockPlay = jest.fn();
jest.mock('@/hooks/useAudio', () => ({
  useAudio: () => ({ play: mockPlay, isPlaying: false }),
}));
jest.mock('@/utils/sfx', () => ({
  playSfx: jest.fn(),
  sfx: { play: jest.fn() },
}));
jest.mock('@react-native-community/image-editor', () => ({
  __esModule: true,
  default: { cropImage: jest.fn() },
}));
jest.mock('react-native-fs', () => ({
  CachesDirectoryPath: '/tmp',
  read: jest.fn(),
  unlink: jest.fn().mockResolvedValue(undefined),
}));
jest.mock('react-native-image-picker', () => ({
  launchImageLibrary: jest.fn(),
  launchCamera: jest.fn(),
}));

const card: Flashcard = {
  user_flashcard_id: 'personal-cup',
  global_flashcard_id: 'global-cup',
  keyword: 'my cup',
  pronunciation: '/kʌp/',
  meaning_vi: 'cốc của tôi',
  example_1: 'My cup.',
  example_2: 'A cup.',
  related_words: [],
  audio_base64: null,
  status: 'CONFIRMED',
  interval: 1,
  repetitions: 0,
  efactor: 2.5,
  next_review_date: '2026-10-26',
};

function props(overrides: Partial<ScreenProps> = {}): ScreenProps {
  return {
    navigate: jest.fn(),
    startPractice: jest.fn(),
    scrollToEnd: jest.fn(),
    scrollToTop: jest.fn(),
    cards: [],
    due: [],
    saved: [],
    totalSaved: 0,
    history: [],
    user: null,
    token: null,
    wordId: 'notebook',
    sceneId: 'desk',
    wordBack: 'results',
    wordForId: getWord,
    toggleSaved: jest.fn(),
    openWord: jest.fn(),
    setSceneId: jest.fn(),
    selectImage: jest.fn(),
    reloadData: jest.fn().mockResolvedValue(undefined),
    loadMoreCards: jest.fn().mockResolvedValue(undefined),
    hasMoreCards: false,
    loadingData: false,
    dataError: null,
    loadingMoreCards: false,
    saving: false,
    ...overrides,
  } as unknown as ScreenProps;
}

let view: Renderer.ReactTestRenderer;
afterEach(async () => {
  if (view) await Renderer.act(async () => view.unmount());
});
async function mount(element: React.ReactElement) {
  await Renderer.act(async () => {
    view = Renderer.create(element);
  });
}
function text() {
  return view.root
    .findAllByType(Text)
    .map(node => node.props.children)
    .flat()
    .join(' ');
}
function button(label: string) {
  const node = view.root.findAll(
    item =>
      item.props.accessibilityLabel === label &&
      typeof item.props.onPress === 'function',
  )[0];
  if (!node) throw new Error(`Missing action: ${label}`);
  return node;
}

test('home shows personal vocabulary instead of static sample words after login', async () => {
  await mount(
    <HomeScreen
      {...props({
        user: {
          id: 'u',
          username: 'phong',
          daily_quota_left: 10,
        } as ScreenProps['user'],
        cards: [card],
      })}
    />,
  );
  expect(text()).toContain('my cup');
  expect(
    view.root.findAll(node => node.props.accessibilityLabel === 'Lưu notebook'),
  ).toHaveLength(0);
  expect(text()).not.toContain('Khám phá từ mẫu');
});

test('home shows the full due count and opens a review of up to ten words', async () => {
  const data = props({
    user: { id: 'learner' } as ScreenProps['user'],
    token: 'token',
    due: Array.from({ length: 12 }, (_, index) => ({
      ...card, user_flashcard_id: String(index),
    })),
  });
  await mount(<HomeScreen {...data} />);
  expect(text()).toContain('12 từ đến hạn');
  await Renderer.act(async () => button('Ôn 10 từ').props.onPress());
  expect(data.navigate).toHaveBeenCalledWith('flashcards');
});

test('sample word opens capture even if another scan is still present', async () => {
  const data = props({
    scanResult: { keyword: 'cup' } as ScreenProps['scanResult'],
  });
  await mount(<WordScreen {...data} />);
  await Renderer.act(async () =>
    button('Chụp ảnh để tạo thẻ của bạn').props.onPress(),
  );
  expect(data.navigate).toHaveBeenCalledWith('camera');
  expect(data.toggleSaved).not.toHaveBeenCalled();
});

test('sample source switches to the actual source scene and clears an old photo', async () => {
  const data = props({ wordId: 'kettle', sceneId: 'desk' });
  await mount(<WordScreen {...data} />);
  const source = button('Xem cảnh Trong căn bếp');
  expect(source).toBeDefined();
  await Renderer.act(async () => source.props.onPress());
  expect(data.setSceneId).toHaveBeenCalledWith('kitchen');
  expect(data.selectImage).toHaveBeenCalledWith(null);
  expect(data.navigate).toHaveBeenCalledWith('results');
});

test('empty search resets the query instead of taking the learner to capture', async () => {
  const data = props({
    cards: [card],
    saved: ['personal-cup'],
    totalSaved: 1,
    user: { id: 'u' } as ScreenProps['user'],
  });
  await mount(<SavedScreen {...data} />);
  await Renderer.act(async () => button('Tìm kiếm và lọc từ').props.onPress());
  const input = view.root.findAll(
    node =>
      node.props.accessibilityLabel === 'Tìm từ vựng' &&
      node.props.onChangeText,
  )[0];
  await Renderer.act(async () => input.props.onChangeText('missing'));
  await Renderer.act(async () =>
    button('Xóa tìm kiếm và bộ lọc').props.onPress(),
  );
  expect(text()).toContain('my cup');
  expect(input.props.value).toBe('');
  expect(data.navigate).not.toHaveBeenCalled();
});

test('flashcards show loading rather than claiming the review is complete', async () => {
  await mount(
    <FlashcardsScreen
      {...props({
        user: { id: 'u' } as ScreenProps['user'],
        loadingData: true,
      })}
    />,
  );
  expect(text()).toContain('Đang tải thẻ ôn tập');
  expect(text()).not.toContain('Chưa có từ cần ôn');
  expect(text()).not.toContain('Bạn đã ôn hết');
});

test('signed-in profile has no identity button that does nothing', async () => {
  await mount(
    <ProfileScreen
      {...props({
        user: {
          id: 'u',
          username: 'phong',
          preferences: {},
        } as ScreenProps['user'],
      })}
    />,
  );
  expect(
    view.root.findAll(
      node =>
        node.props.accessibilityLabel === 'Xem trạng thái tài khoản' &&
        node.props.onPress,
    ),
  ).toHaveLength(0);
});

test.each([
  ['results', 'Quét ảnh'],
  ['flashcards', 'Ôn tập'],
  ['history', 'Quét ảnh'],
] as const)('word from %s retains its parent tab', async (parent, label) => {
  await mount(<AppTabs screen="word" wordBack={parent} navigate={jest.fn()} />);
  expect(button(label).props.accessibilityState.selected).toBe(true);
});

test('a newly saved card can enter review before the server count catches up', async () => {
  await mount(
    <ReviewScreen
      {...props({
        user: { id: 'u' } as ScreenProps['user'],
        cards: [card],
        due: [card],
        totalSaved: 0,
      })}
    />,
  );
  expect(button('Ôn nhanh 1 từ').props.disabled).toBe(false);
  expect(text()).not.toContain('Chưa có từ để luyện tập');
});

test('finishing today disables an empty flashcard session while quiz stays available', async () => {
  await mount(
    <ReviewScreen
      {...props({
        user: { id: 'u' } as ScreenProps['user'],
        cards: [card],
        totalSaved: 100,
      })}
    />,
  );
  expect(button('Hôm nay chưa cần ôn').props.disabled).toBe(true);
  expect(button('Quiz nhanh')).toBeDefined();
});

const partialSave = () =>
  props({
    token: 'token',
    user: { id: 'u' } as ScreenProps['user'],
    imageUri: 'file:///scene.jpg',
    cards: [card],
    saved: [card.user_flashcard_id],
    wordId: 'scan:my cup',
    wordForId: () => cardWord(card),
    currentScanSaved: false,
    scanResult: {
      keyword: 'my cup',
      selected_object_id: 'cup-1',
      bounding_box: null,
      detected_objects: [
        {
          keyword: 'my cup',
          object_id: 'cup-1',
          selection_token: 'selection',
          bounding_box: { left: 0, top: 0, width: 1, height: 1 },
        },
      ],
    } as ScreenProps['scanResult'],
    selectObject: jest.fn(),
  });

test('results retry sticker upload using the scan id after the word was already saved', async () => {
  const data = partialSave();
  await mount(<ResultsScreen {...data} />);
  await Renderer.act(async () =>
    button('Đổi sticker của thẻ đã lưu').props.onPress(),
  );
  expect(data.toggleSaved).toHaveBeenCalledWith('scan:my cup');
});

test('word details can retry the current scan after only the word was saved', async () => {
  const data = partialSave();
  await mount(<WordScreen {...data} />);
  await Renderer.act(async () =>
    button('Đổi sticker của thẻ đã lưu').props.onPress(),
  );
  expect(data.toggleSaved).toHaveBeenCalledWith('scan:my cup');
});

test('word details can reload a saved sticker that has no download URL', async () => {
  const sticker = cardWord({
    ...card,
    image_style: 'sticker',
    image_url: null,
    has_image: true,
  });
  const uri = 'https://example.test/refreshed.png';
  const refresh = jest.spyOn(cardImages, 'getCardImage').mockResolvedValue({
    image_url: uri,
    has_image: true,
  });
  try {
    await mount(
      <WordScreen
        {...props({
          token: 'token',
          wordId: sticker.id,
          wordForId: () => sticker,
        })}
      />,
    );
    await Renderer.act(async () =>
      button('Tải lại ảnh').props.onPress({ stopPropagation: jest.fn() }),
    );
    expect(refresh).toHaveBeenCalledWith('token', card.user_flashcard_id);
    const image = view.root.findByType(Image);
    expect(image.props.source.uri).toBe(uri);
    expect(image.props.resizeMode).toBe('contain');
  } finally {
    refresh.mockRestore();
  }
});

test('flashcards recover after an initial fetch error instead of retaining an empty queue', async () => {
  const data = props({
    user: { id: 'u' } as ScreenProps['user'],
    dataError: 'offline',
  });
  await mount(<FlashcardsScreen {...data} />);
  await Renderer.act(async () =>
    view.update(<FlashcardsScreen {...data} dataError={null} due={[card]} />),
  );
  expect(button('Xem nghĩa')).toBeDefined();
});

test('meaning reveal stays silent and manual audio plays on demand', async () => {
  mockPlay.mockClear();
  await mount(
    <FlashcardsScreen
      {...props({ user: { id: 'u' } as ScreenProps['user'], due: [card] })}
    />,
  );
  expect(
    view.root.findAll(node => node.props.accessibilityLabel === 'Nhớ rõ'),
  ).toHaveLength(0);
  await Renderer.act(async () => button('Xem nghĩa').props.onPress());
  expect(mockPlay).not.toHaveBeenCalled();
  expect(button('Nhớ rõ')).toBeDefined();
  await Renderer.act(async () =>
    button('Nghe phát âm').props.onPress({ stopPropagation: jest.fn() }),
  );
  expect(mockPlay).toHaveBeenCalledWith(null, 'personal-cup');
});

test('closing search clears invisible filters and restores the grid', async () => {
  await mount(
    <SavedScreen
      {...props({
        cards: [card],
        totalSaved: 1,
        user: { id: 'u' } as ScreenProps['user'],
      })}
    />,
  );
  expect(
    view.root.findAll(node => node.props.accessibilityLabel === 'Tìm từ vựng'),
  ).toHaveLength(0);
  await Renderer.act(async () => button('Tìm kiếm và lọc từ').props.onPress());
  const input = view.root.findAll(
    node =>
      node.props.accessibilityLabel === 'Tìm từ vựng' &&
      node.props.onChangeText,
  )[0];
  await Renderer.act(async () => input.props.onChangeText('missing'));
  expect(text()).toContain('Không tìm thấy từ phù hợp');
  await Renderer.act(async () => button('Đóng tìm kiếm').props.onPress());
  expect(text()).toContain('my cup');
  expect(
    view.root.findAll(node => node.props.accessibilityLabel === 'Tìm từ vựng'),
  ).toHaveLength(0);
});

test('sample B2 filter exposes contextual phrases without affecting a real AI result', async () => {
  const data = props();
  await mount(<ResultsScreen {...data} />);
  await Renderer.act(async () => button('Lọc từ mẫu B2').props.onPress());
  expect(text()).toContain('keep track of');
  expect(text()).not.toContain('quyển sổ tay');
  expect(text()).toContain('Cấp độ của nội dung mẫu là tham khảo');
  await Renderer.act(async () => button('Lọc từ mẫu Tất cả').props.onPress());
  expect(text()).toContain('quyển sổ tay');
  await Renderer.act(async () =>
    view.update(
      <ResultsScreen
        {...data}
        scanResult={
          {
            keyword: 'cup',
            detected_objects: [],
          } as unknown as ScreenProps['scanResult']
        }
        wordForId={() => getWord('notebook')}
      />,
    ),
  );
  expect(
    view.root.findAll(
      node => node.props.accessibilityLabel === 'Lọc từ mẫu B2',
    ),
  ).toHaveLength(0);
});

test('home can open the A2–B2 sample library without scanning or saving', async () => {
  const data = props();
  await mount(<HomeScreen {...data} />);
  await Renderer.act(async () =>
    button('Khám phá từ mẫu A2–B2').props.onPress(),
  );
  expect(data.setSceneId).toHaveBeenCalledWith('desk');
  expect(data.selectImage).toHaveBeenCalledWith(null);
  expect(data.navigate).toHaveBeenCalledWith('results');
  expect(data.toggleSaved).not.toHaveBeenCalled();
});

test.each(['A2', 'B1', 'B2'])(
  'sample %s practice offers ten words at the selected level',
  async level => {
    const data = props();
    await mount(<ResultsScreen {...data} />);
    await Renderer.act(async () =>
      button(`Lọc từ mẫu ${level}`).props.onPress(),
    );
    await Renderer.act(async () =>
      button(`Luyện 10 từ ${level}`).props.onPress(),
    );
    const words = jest.mocked(data.startPractice).mock.calls[0][0];
    expect(words.length).toBeGreaterThanOrEqual(10);
    expect(words.every(word => word.level === level)).toBe(true);
    expect(new Set(words.map(word => word.id)).size).toBe(words.length);
    expect(words[0].scene).toBe('desk');
    expect(data.toggleSaved).not.toHaveBeenCalled();
  },
);

test('leaving an unfinished quiz requires an explicit choice and cancel keeps the answer', async () => {
  const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
  const data = props();
  try {
    await mount(<QuizScreen {...data} />);
    const choice = view.root.findAll(
      node =>
        /^A\. /.test(node.props.accessibilityLabel ?? '') && node.props.onPress,
    )[0];
    await Renderer.act(async () => choice.props.onPress());
    await Renderer.act(async () => button('Quay lại').props.onPress());
    expect(data.navigate).not.toHaveBeenCalled();
    expect(alert).toHaveBeenCalledWith(
      'Rời lượt học này?',
      expect.any(String),
      expect.any(Array),
    );
    const actions = alert.mock.calls.at(-1)![2]!;
    expect(actions[0].text).toBe('Học tiếp');
    expect(button('Câu tiếp theo').props.disabled).toBe(false);
    await Renderer.act(async () => actions[1].onPress?.());
    expect(data.navigate).toHaveBeenCalledWith('review');
  } finally {
    alert.mockRestore();
  }
});

test('leaving waits for an in-flight personal grade and completion exits directly', async () => {
  let resolve!: () => void;
  const pending = new Promise<void>(done => {
    resolve = done;
  });
  const data = props({
    user: { id: 'u' } as ScreenProps['user'],
    due: [card],
    submitReview: jest.fn(() => pending),
  });
  const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
  try {
    await mount(<FlashcardsScreen {...data} />);
    await Renderer.act(async () => button('Xem nghĩa').props.onPress());
    let submission!: Promise<void>;
    await Renderer.act(async () => {
      submission = button('Nhớ rõ').props.onPress();
    });
    await Renderer.act(async () => button('Quay lại').props.onPress());
    expect(alert).toHaveBeenCalledWith('Đang lưu lần ôn', expect.any(String));
    expect(data.navigate).not.toHaveBeenCalled();
    await Renderer.act(async () => {
      resolve();
      await submission;
    });
    alert.mockClear();
    await Renderer.act(async () => button('Quay lại').props.onPress());
    expect(data.navigate).toHaveBeenCalledWith('review');
    expect(alert).not.toHaveBeenCalled();
  } finally {
    resolve();
    alert.mockRestore();
  }
});
