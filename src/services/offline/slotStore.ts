import RNFS from 'react-native-fs';

export type SlotStoreConfig<T extends { revision: number }> = {
  directory: () => string;
  slots: (key: string) => string[];
  maxReadBytes: number;
  maxWriteBytes?: number;
  maxWriteError?: string;
  validate?: (data: unknown, key: string) => data is T;
  ignoreReadError?: boolean;
  beforeWrite?: (key: string) => void;
};

export function createSlotStore<T extends { revision: number }>(config: SlotStoreConfig<T>) {
  const writes = new Map<string, Promise<unknown>>();

  function enqueue<R>(key: string, action: () => Promise<R>): Promise<R> {
    const job = (writes.get(key) ?? Promise.resolve()).catch(() => {}).then(action);
    writes.set(key, job);
    const cleanup = () => {
      if (writes.get(key) === job) writes.delete(key);
    };
    job.then(cleanup, cleanup);
    return job;
  }

  async function waitIdle(key: string): Promise<void> {
    await writes.get(key)?.catch(() => {});
  }

  async function readLatest(
    key: string,
    validateItem?: (data: unknown) => data is T,
  ): Promise<T | null> {
    const check = validateItem ?? ((data: unknown): data is T => config.validate?.(data, key) ?? true);
    const records: Array<T | null> = await Promise.all(
      config.slots(key).map(async (path): Promise<T | null> => {
        if (!(await RNFS.exists(path))) return null;
        try {
          const text = await RNFS.readFile(path, 'utf8');
          if (text.length > config.maxReadBytes) return null;
          try {
            const parsed: unknown = JSON.parse(text);
            return check(parsed) ? parsed : null;
          } catch {
            return null;
          }
        } catch (err) {
          if (config.ignoreReadError) return null;
          throw err;
        }
      }),
    );
    return records.filter((x): x is T => x !== null).sort((a, b) => b.revision - a.revision)[0] ?? null;
  }

  async function writeSlot(key: string, record: T): Promise<void> {
    const slotList = config.slots(key);
    await RNFS.mkdir(config.directory(), { NSURLIsExcludedFromBackupKey: true });
    config.beforeWrite?.(key);
    const text = JSON.stringify(record);
    if (config.maxWriteBytes !== undefined && text.length > config.maxWriteBytes) {
      throw new Error(config.maxWriteError ?? 'Record is too large');
    }
    await RNFS.writeFile(slotList[record.revision % 2], text, 'utf8');
  }

  return { enqueue, waitIdle, readLatest, writeSlot };
}
