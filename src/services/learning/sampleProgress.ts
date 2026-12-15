import RNFS from 'react-native-fs';
import { allWords, type Word } from '@/data/vocabulary';

export type SamplePool = { key: string; ids: string[] };
type Progress = { version: 1; revision: number; ids: string[]; completed: string[] };

const knownIds = new Set(allWords.map(w => w.id));
const writes = new Map<string, Promise<unknown>>();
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

function paths(pool: SamplePool) {
  if (!/^(practice|guest)-[0-9a-f]{1,8}$/.test(pool.key)) throw new Error('Invalid sample pool');
  const directory = `${RNFS.DocumentDirectoryPath}/lenvocab-sample-progress`;
  return { directory, slots: [0, 1].map(slot => `${directory}/${pool.key}.${slot}.json`) };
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

async function read(pool: SamplePool): Promise<Progress> {
  const records = await Promise.all(
    paths(pool).slots.map(async path => {
      if (!(await RNFS.exists(path))) return null;
      const text = await RNFS.readFile(path, 'utf8');
      if (text.length > MAX_FILE_SIZE) return null;
      try {
        const parsed: unknown = JSON.parse(text);
        return valid(parsed, pool) ? parsed : null;
      } catch {
        return null;
      }
    }),
  );
  return (
    records.filter((x): x is Progress => x !== null).sort((a, b) => b.revision - a.revision)[0] ?? {
      version: 1,
      revision: 0,
      ids: pool.ids,
      completed: [],
    }
  );
}

function queue<T>(pool: SamplePool, action: () => Promise<T>): Promise<T> {
  const job = (writes.get(pool.key) ?? Promise.resolve()).catch(() => {}).then(action);
  writes.set(pool.key, job);
  const cleanup = () => {
    if (writes.get(pool.key) === job) writes.delete(pool.key);
  };
  job.then(cleanup, cleanup);
  return job;
}

export const loadSampleProgress = (pool: SamplePool) =>
  queue(pool, async () => (await read(pool)).completed);

function save(pool: SamplePool, completed: string[] | null) {
  return queue(pool, async () => {
    const prev = await read(pool);
    const next: Progress = {
      version: 1,
      revision: prev.revision + 1,
      ids: pool.ids,
      completed: completed ? [...new Set([...prev.completed, ...completed])] : [],
    };
    if (!valid(next, pool)) throw new Error('Invalid sample progress');
    const { directory, slots } = paths(pool);
    await RNFS.mkdir(directory, { NSURLIsExcludedFromBackupKey: true });
    const text = JSON.stringify(next);
    if (text.length > MAX_FILE_SIZE) throw new Error('Sample progress is too large');
    await RNFS.writeFile(slots[next.revision % 2], text, 'utf8');
  });
}

export const completeSampleGroup = (pool: SamplePool, ids: string[]) => save(pool, ids);
export const resetSampleProgress = (pool: SamplePool) => save(pool, null);
