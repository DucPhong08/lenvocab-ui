import { allWords } from '@/data/vocabulary';
import {
  completeSampleGroup,
  loadSampleProgress,
  samplePool,
} from '@/services/learning/sampleProgress';

// Ổ đĩa giả trong __mocks__/react-native-fs.js.
const { files }: { files: Map<string, string> } = require('react-native-fs');

test('file tiến độ mới nhất bị hỏng thì vẫn đọc được bản trước đó', async () => {
  const pool = samplePool(allWords.slice(0, 10), 'guest')!;
  const [first, second] = pool.ids;
  await completeSampleGroup(pool, [first]);
  await completeSampleGroup(pool, [second]);
  expect(await loadSampleProgress(pool)).toEqual([first, second]);

  const newest = [...files.entries()].find(([, text]) => JSON.parse(text).revision === 2)![0];
  files.set(newest, '{"version":1,"completed":[');
  expect(await loadSampleProgress(pool)).toEqual([first]);
});
