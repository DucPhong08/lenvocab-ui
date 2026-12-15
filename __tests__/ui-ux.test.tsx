import React from 'react';
import Renderer from 'react-test-renderer';
import { Alert, Image, StyleSheet, Text, TextInput, View } from 'react-native';
import * as cardImages from '@/api/endpoints';
import { WordGrid } from '@/components/WordGrid';
import { WordRow } from '@/components/WordRow';
import { CameraScreen } from '@/screens/discover/CameraScreen';
import { ResultsScreen } from '@/screens/discover/ResultsScreen';
import { cardWord } from '@/api/wordMappers';
import { HomeScreen } from '@/screens/discover/HomeScreen';
import { WordScreen } from '@/screens/discover/WordScreen';
import { SavedScreen } from '@/screens/learn/SavedScreen';
import { FlashcardsScreen } from '@/screens/learn/FlashcardsScreen';
import { QuizScreen } from '@/screens/learn/QuizScreen';
import { ReviewScreen } from '@/screens/learn/ReviewScreen';
import { AuthScreen } from '@/screens/account/AuthScreen';
import { SyncScreen } from '@/screens/account/SyncScreen';
import { I18nProvider } from '@/i18n';
import { ProfileScreen } from '@/screens/account/ProfileScreen';
import { AppTabs } from '@/app/AppTabs';
import { getWord } from '@/data/vocabulary';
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
      ...card,
      user_flashcard_id: String(index),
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

test('khi hết hạn ôn chỉ hiện hành động mở quiz, không mở bộ thẻ rỗng', async () => {
  const data = props({
    user: { id: 'u' } as ScreenProps['user'],
    cards: [card],
    totalSaved: 100,
  });
  await mount(<ReviewScreen {...data} />);
  expect(text()).toContain('Chưa có từ đến hạn');
  expect(
    view.root.findAll(
      node => node.props.accessibilityLabel === 'Hôm nay chưa cần ôn',
    ),
  ).toHaveLength(0);
  expect(button('Quiz nhanh').props.disabled).toBe(false);
  await Renderer.act(async () => button('Quiz nhanh').props.onPress());
  expect(data.navigate).toHaveBeenCalledWith('quiz');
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
    expect(
      view.root.findAllByProps({ accessibilityLabel: 'Câu tiếp theo' }),
    ).toHaveLength(0);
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

test('an empty library has one capture action and no empty collection shortcut', async () => {
  const data = props({ user: { id: 'u' } as ScreenProps['user'], token: 't' });
  await mount(<HomeScreen {...data} />);
  expect(text()).not.toContain('Xem tất cả');
  expect(text()).not.toContain('Quét ảnh đầu tiên');
  await Renderer.act(async () => button('Chụp ảnh học từ').props.onPress());
  expect(data.navigate).toHaveBeenCalledWith('camera');
});

test('a failed sync offers retry before starting an unavailable quiz', async () => {
  const data = props({
    user: { id: 'u' } as ScreenProps['user'],
    token: 't',
    cards: [card],
    dataError: 'offline',
  });
  await mount(<HomeScreen {...data} />);
  expect(text()).toContain('my cup');
  expect(text()).not.toContain('Làm quiz nhanh');
  await Renderer.act(async () => button('Tải lại lịch ôn').props.onPress());
  expect(data.reloadData).toHaveBeenCalledTimes(1);
});

test('đăng ký chuyển qua các ô tùy chọn trước khi gửi bằng bàn phím', async () => {
  const onAuth = jest.fn().mockResolvedValue(undefined);
  await mount(<AuthScreen {...props({ onAuth })} />);
  const inputs = () => view.root.findAllByType(TextInput);
  expect(inputs()[1].props.returnKeyType).toBe('done');
  const switchButton = view.root.findAll(
    node =>
      node.props.accessibilityRole === 'button' &&
      node.props.onPress &&
      node
        .findAllByType(Text)
        .some(item => item.props.children === 'Chưa có tài khoản? Đăng ký'),
  )[0];
  await Renderer.act(async () => switchButton.props.onPress());
  expect(inputs().map(item => item.props.returnKeyType)).toEqual([
    'next',
    'next',
    'next',
    'done',
  ]);
  await Renderer.act(async () => {
    inputs()[0].props.onChangeText('learner');
    inputs()[1].props.onChangeText('password123');
  });
  await Renderer.act(async () => inputs()[1].props.onSubmitEditing());
  expect(onAuth).not.toHaveBeenCalled();
  await Renderer.act(async () => {
    inputs()[2].props.onChangeText('test@example.org');
    inputs()[3].props.onChangeText('An');
  });
  await Renderer.act(async () => inputs()[3].props.onSubmitEditing());
  expect(onAuth).toHaveBeenCalledTimes(1);
  expect(onAuth).toHaveBeenCalledWith(
    'register',
    'learner',
    'password123',
    'An',
    'test@example.org',
  );
});

test('tiến độ và mức nhớ theo ngôn ngữ, giữ nguyên điểm ôn', async () => {
  const submitReview = jest.fn().mockResolvedValue(undefined);
  await mount(
    <I18nProvider initialLocale="en">
      <FlashcardsScreen
        {...props({
          user: { id: 'u' } as ScreenProps['user'],
          due: [card],
          submitReview,
        })}
      />
    </I18nProvider>,
  );
  expect(
    view.root.findAllByProps({ accessibilityLabel: 'Study progress' })[0].props
      .accessibilityValue,
  ).toEqual({ min: 0, now: 1, max: 1 });
  await Renderer.act(async () => button('View Meaning').props.onPress());
  await Renderer.act(async () => button('Got it').props.onPress());
  expect(submitReview).toHaveBeenCalledWith(
    card.user_flashcard_id,
    5,
    expect.any(String),
  );
});

test('đồng bộ phân biệt cập nhật bản lưu với gửi lại lượt ôn lỗi', async () => {
  const syncReviews = jest.fn().mockResolvedValue(undefined);
  const data = props({
    user: { id: 'u' } as ScreenProps['user'],
    reviewQueue: [],
    cachedCount: 1,
    syncReviews,
  });
  await mount(<SyncScreen {...data} />);
  await Renderer.act(async () => button('Cập nhật bản lưu').props.onPress());
  expect(syncReviews).toHaveBeenCalledTimes(1);
  await Renderer.act(async () =>
    view.update(<SyncScreen {...data} syncError="Lỗi mạng" />),
  );
  expect(text()).not.toContain('Đã gửi hết lượt ôn đang chờ.');
  expect(button('Đồng bộ lại').props.disabled).toBe(false);
});

test('lỗi lưu chỉ cho thử lại cùng mức nhớ và mã lượt ôn', async () => {
  const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
  const submitReview = jest
    .fn()
    .mockRejectedValueOnce(new Error('Lỗi mạng'))
    .mockResolvedValueOnce(undefined);
  try {
    await mount(
      <FlashcardsScreen
        {...props({
          user: { id: 'u' } as ScreenProps['user'],
          due: [card],
          submitReview,
        })}
      />,
    );
    await Renderer.act(async () => button('Xem nghĩa').props.onPress());
    await Renderer.act(async () => button('Cần nghĩ').props.onPress());
    expect(
      view.root.findAllByProps({ accessibilityLabel: 'Nhớ rõ' }),
    ).toHaveLength(0);
    await Renderer.act(async () =>
      button('Thử lại · Cần nghĩ').props.onPress(),
    );
    expect(submitReview).toHaveBeenCalledTimes(2);
    expect(submitReview.mock.calls[0][1]).toBe(3);
    expect(submitReview.mock.calls[1]).toEqual(submitReview.mock.calls[0]);
    expect(text()).toContain('Bạn vừa ôn 1 từ.');
  } finally {
    alert.mockRestore();
  }
});

test('home renders 3 compact stat pills for signed-in users and navigates to target screens', async () => {
  const data = props({
    token: 'token',
    user: { id: 'u', username: 'phong', daily_quota_left: 5 } as ScreenProps['user'],
    due: [card, { ...card, user_flashcard_id: 'personal-cup-2' }],
    totalSaved: 7,
  });
  await mount(<HomeScreen {...data} />);
  await Renderer.act(async () => button('Cần ôn: 2').props.onPress());
  expect(data.navigate).toHaveBeenCalledWith('review');
  await Renderer.act(async () => button('Đã lưu: 7').props.onPress());
  expect(data.navigate).toHaveBeenCalledWith('saved');
  await Renderer.act(async () => button('Quét hôm nay: 5').props.onPress());
  expect(data.navigate).toHaveBeenCalledWith('camera');
});

test('camera separates photo scan guidance from the dedicated sample scene block', async () => {
  const data = props({ imageUri: null, scan: jest.fn() });
  await mount(<CameraScreen {...data} />);
  expect(text()).toContain('Thử với cảnh mẫu');
  expect(button('Xem từ vựng minh họa')).toBeDefined();

  await Renderer.act(async () =>
    view.update(<CameraScreen {...data} imageUri="file:///photo.jpg" />),
  );
  expect(text()).not.toContain('Thử với cảnh mẫu');
  expect(button('Quét ảnh bằng AI')).toBeDefined();
});

test('results shows detected object count and active selection above ObjectPicker', async () => {
  const data = partialSave();
  const secondChoice = {
    ...data.scanResult!.detected_objects[0],
    object_id: 'saucer-2',
    keyword: 'saucer',
    selection_token: 'selection-2',
  };
  await mount(
    <ResultsScreen
      {...data}
      scanResult={{
        ...data.scanResult!,
        detected_objects: [data.scanResult!.detected_objects[0], secondChoice],
      }}
    />,
  );
  expect(text()).toContain('2 vật thể được phát hiện');
  expect(text()).toContain('my cup');
});

test('word renders example2 with prominent English style and translation with muted style', async () => {
  await mount(
    <WordScreen
      {...props({
        wordId: 'personal-cup',
        wordForId: () => cardWord(card),
      })}
    />,
  );
  const firstExample = view.root.findAllByType(Text).find(node =>
    Array.isArray(node.props.children) && node.props.children.join('') === '"My cup."',
  );
  const secondExample = view.root.findAllByType(Text).find(node =>
    Array.isArray(node.props.children) && node.props.children.join('') === '"A cup."',
  );
  expect(firstExample).toBeDefined();
  expect(secondExample).toBeDefined();
  expect(StyleSheet.flatten(secondExample!.props.style)).toEqual(
    StyleSheet.flatten(firstExample!.props.style),
  );

  await Renderer.act(async () =>
    view.update(<WordScreen {...props({ wordId: 'notebook' })} />),
  );
  const sampleTranslation = view.root.findAllByType(Text).find(
    node => node.props.children === getWord('notebook').translation,
  );
  expect(sampleTranslation).toBeDefined();
  expect(StyleSheet.flatten(sampleTranslation!.props.style).fontWeight).not.toBe('700');
});

test('handles blank terms, whitespace display names, and preserves iOS menu card shadows without overflow clipping', async () => {
  const blankWord = { ...getWord('notebook'), id: 'blank', term: '   ' };
  await mount(
    <I18nProvider initialLocale="en">
      <WordRow word={blankWord} saved={false} onOpen={jest.fn()} />
      <WordGrid words={[blankWord]} onOpen={jest.fn()} />
      <HomeScreen
        {...props({
          token: 'token',
          user: {
            id: 'u',
            display_name: '   ',
            username: null,
            email: 'legacy@example.com',
            daily_quota_left: 3,
          } as unknown as ScreenProps['user'],
        })}
      />
      <ProfileScreen
        {...props({
          token: 'token',
          user: {
            id: 'u',
            display_name: '   ',
            username: null,
            email: 'legacy@example.com',
            daily_quota_left: 3,
            account_tier: 'FREE',
          } as unknown as ScreenProps['user'],
        })}
      />
    </I18nProvider>,
  );

  const initials = view.root.findAllByType(Text).map(n => n.props.children);
  expect(initials.filter(c => c === '?').length).toBeGreaterThanOrEqual(2);
  expect(
    view.root.findAllByProps({ accessibilityLabel: 'Your Learning Corner' })[0].findByType(Text)
      .props.children,
  ).toBe('L');

  const shadowMenus = view.root
    .findAllByType(View)
    .map(n => StyleSheet.flatten(n.props.style))
    .filter(s => s && s.shadowOpacity && s.borderRadius === 20);
  expect(shadowMenus.length).toBeGreaterThan(0);
  expect(shadowMenus.every(s => s.overflow !== 'hidden')).toBe(true);
});
