import RNFS from 'react-native-fs';

type SlotStoreConfig<T extends { revision: number }> = {
  directory: () => string;
  slots: (key: string) => string[];
  maxReadBytes: number;
  maxWriteBytes?: number;
  maxWriteError?: string;
  validate?: (data: unknown, key: string) => data is T;
  ignoreReadError?: boolean;
  beforeWrite?: (key: string) => void;
};

/**
 * Tạo kho lưu JSON trên máy. Mỗi key có hai file ghi luân phiên theo `revision`,
 * nên ghi dở hoặc hỏng một file thì vẫn còn bản trước đó.
 * Đọc rồi ghi phải nằm chung trong một lần enqueue để không ghi đè nhau:
 * store.enqueue(key, async () => { await store.readLatest(key); await store.writeSlot(key, next); })
 */
export function createSlotStore<T extends { revision: number }>(config: SlotStoreConfig<T>) {
  const writes = new Map<string, Promise<unknown>>();

  /** Chạy lần lượt các việc của cùng một `key`. Việc trước lỗi không chặn việc sau. */
  function enqueue<R>(key: string, action: () => Promise<R>): Promise<R> {
    const job = (writes.get(key) ?? Promise.resolve()).catch(() => {}).then(action);
    writes.set(key, job);
    const cleanup = () => {
      // Chỉ dọn khi chưa có việc mới xếp sau.
      if (writes.get(key) === job) writes.delete(key);
    };
    job.then(cleanup, cleanup);
    return job;
  }

  /** Chờ việc đang xếp hàng của `key` chạy xong, bỏ qua lỗi của nó. */
  async function waitIdle(key: string): Promise<void> {
    await writes.get(key)?.catch(() => {});
  }

  /** Trả bản hợp lệ có `revision` cao nhất, hoặc null. File có nội dung hỏng bị bỏ qua. */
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

  /**
   * Ghi `record` vào file chẵn hoặc lẻ theo `revision`.
   * Nơi gọi phải tăng `revision` trước, nếu không sẽ ghi đè lên bản đang dùng.
   */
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
