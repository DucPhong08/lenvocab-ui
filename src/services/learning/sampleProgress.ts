import RNFS from 'react-native-fs';
import { allWords, type Word } from '@/data/vocabulary';
import { createSlotStore } from '@/services/offline/slotStore';

export type SamplePool = { key: string; ids: string[] };
type Progress = { version: 1; revision: number; ids: string[]; completed: string[] };

const knownIds = new Set(allWords.map(w => w.id));
const MAX_POOL_WORDS = 2000;
const MAX_FILE_SIZE = 256_000;

export function samplePool(words: Word[], source: 'practice' | 'guest'): SamplePool | null {
  const ids = [...new Set(words.map(w => w.id))];
  if (!ids.length || ids.length > MAX_POOL_WORDS || ids.some(id => !knownIds.has(id))) return null;
  let hash = 2166136261;
  const text = ids.join('|');
  for (let i = 0; i < text.length; i++) hash = (hash * 31 + text.charCodeAt(i)) % 4_294_967_291;
  return { key: `${source}-${hash.toString(16)}`, ids };
}

const progressDir = () => `${RNFS.DocumentDirectoryPath}/lenvocab-sample-progress`;

function slots(key: string) {
  if (!/^(practice|guest)-[0-9a-f]{1,8}$/.test(key)) throw new Error('Invalid sample pool');
  const dir = progressDir();
  return [0, 1].map(slot => `${dir}/${key}.${slot}.json`);
}

function valid(data: unknown, pool: SamplePool): data is Progress {
  if (!data || typeof data !== 'object' || Array.isArray(data)) return false;
  const it = data as Record<string, unknown>;
  return (
    it.version === 1 &&
    Number.isSafeInteger(it.revision) &&
    (it.revision as number) >= 0 &&
    Array.isArray(it.ids) &&
    it.ids.length === pool.ids.length &&
    it.ids.every((id, i) => id === pool.ids[i]) &&
    Array.isArray(it.completed) &&
    it.completed.length <= pool.ids.length &&
    new Set(it.completed).size === it.completed.length &&
    it.completed.every(id => typeof id === 'string' && pool.ids.includes(id))
  );
}

const store = createSlotStore<Progress>({
  directory: progressDir,
  slots,
  maxReadBytes: MAX_FILE_SIZE,
  maxWriteBytes: MAX_FILE_SIZE,
  maxWriteError: 'Sample progress is too large',
  ignoreReadError: false,
});

async function read(pool: SamplePool): Promise<Progress> {
  return (
    (await store.readLatest(pool.key, (data): data is Progress => valid(data, pool))) ?? {
      version: 1,
      revision: 0,
      ids: pool.ids,
      completed: [],
    }
  );
}

export const loadSampleProgress = (pool: SamplePool) =>
  store.enqueue(pool.key, async () => (await read(pool)).completed);

function save(pool: SamplePool, completed: string[] | null) {
  return store.enqueue(pool.key, async () => {
    const prev = await read(pool);
    const next: Progress = {
      version: 1,
      revision: prev.revision + 1,
      ids: pool.ids,
      completed: completed ? [...new Set([...prev.completed, ...completed])] : [],
    };
    if (!valid(next, pool)) throw new Error('Invalid sample progress');
    await store.writeSlot(pool.key, next);
  });
}

export const completeSampleGroup = (pool: SamplePool, ids: string[]) => save(pool, ids);
export const resetSampleProgress = (pool: SamplePool) => save(pool, null);
