import { act, create } from 'react-test-renderer';
import { AudioContext, clearCachedCardAudio, useAudio } from '@/hooks/useAudio';
import { getCardAudio } from '@/api/endpoints';

jest.mock('@/api/endpoints', () => ({ getCardAudio: jest.fn() }));
jest.mock('react-native-sound', () => {
  class FakeSound {
    static setCategory() {}
    constructor(_path: string, _base: string, ready: () => void) {
      setTimeout(ready, 0);
    }
    setSpeed() {}
    play(done: () => void) {
      done();
    }
    release() {}
  }
  return FakeSound;
});
const { files }: { files: Map<string, string> } = require('react-native-fs');
const load = getCardAudio as jest.Mock;

test('giọng khác được tải và giữ riêng, xóa thẻ thì xóa mọi giọng', async () => {
  load.mockImplementation(async (_token, _id, _part, voice) => ({ audio_base64: voice ?? 'macdinh' }));
  let audio!: ReturnType<typeof useAudio>;
  const Probe = () => {
    audio = useAudio();
    return null;
  };
  let view!: ReturnType<typeof create>;
  const listen = async (voice?: string, base64: string | null = null) => {
    const tree = (
      <AudioContext.Provider value={{ token: 't', speed: 1, voice }}>
        <Probe />
      </AudioContext.Provider>
    );
    await act(async () => {
      if (view) view.update(tree);
      else view = create(tree);
    });
    await act(async () => {
      await audio.play(base64, 'the1');
      await new Promise<void>(done => setTimeout(done, 5));
    });
  };

  await listen();
  await listen('Matthew', 'co-san'); // âm thanh có sẵn là giọng mặc định nên không được dùng
  await listen('Matthew');
  expect(load.mock.calls.map(call => call[3])).toEqual([undefined, 'Matthew']); // lần ba dùng file đã tải
  expect([...files.values()]).toEqual(['macdinh', 'Matthew']);

  await clearCachedCardAudio('the1');
  expect(files.size).toBe(0);
  act(() => view.unmount());
});
