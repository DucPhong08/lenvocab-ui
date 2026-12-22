import RNFS from 'react-native-fs';
import { allWords, type Word } from '@/data/vocabulary';
import { createSlotStore } from '@/services/offline/slotStore';

/** Một bộ từ mẫu: `key` là tên để lưu tiến độ, `ids` là các từ trong bộ. */
export type SamplePool = { key: string; ids: string[] };
/** Nội dung file tiến độ. `completed` là id các từ đã học xong. */
type Progress = { version: 1; revision: number; ids: string[]; completed: string[] };

const knownIds = new Set(allWords.map(w => w.id)); // id của mọi từ mẫu, để loại id lạ
const MAX_POOL_WORDS = 2000; // số từ tối đa trong một bộ
const MAX_FILE_SIZE = 256_000; // số ký tự tối đa của file tiến độ

/**
 * Tạo định danh cho một bộ từ mẫu để lưu tiến độ riêng. Cùng danh sách và `source` thì cùng key.
 * Trả null nếu danh sách rỗng, quá dài hoặc có từ không thuộc bộ mẫu.
 */
export function samplePool(words: Word[], source: 'practice' | 'guest'): SamplePool | null {
  const ids = [...new Set(words.map(w => w.id))];
  if (!ids.length || ids.length > MAX_POOL_WORDS || ids.some(id => !knownIds.has(id))) return null;
  // Băm danh sách id thành tên file ngắn và ổn định, không dùng cho bảo mật.
  let hash = 2166136261;
  const text = ids.join('|');
  for (let i = 0; i < text.length; i++) hash = (hash * 31 + text.charCodeAt(i)) % 4_294_967_291;
  return { key: `${source}-${hash.toString(16)}`, ids };
}

/** Thư mục chứa các file tiến độ. */
const progressDir = () => `${RNFS.DocumentDirectoryPath}/lenvocab-sample-progress`;

/** Hai file ghi luân phiên của một bộ từ. Kiểm tra key vì nó trở thành tên file. */
function slots(key: string) {
  if (!/^(practice|guest)-[0-9a-f]{1,8}$/.test(key)) throw new Error('Invalid sample pool');
  const dir = progressDir();
  return [0, 1].map(slot => `${dir}/${key}.${slot}.json`);
}

/** Dữ liệu đọc từ máy có đúng định dạng và đúng bộ từ `pool` không. */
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

// Kho lưu dùng lại từ phần offline. Đọc lỗi thì báo ra để màn quiz hiện cảnh báo.
const store = createSlotStore<Progress>({
  directory: progressDir,
  slots,
  maxReadBytes: MAX_FILE_SIZE,
  maxWriteBytes: MAX_FILE_SIZE,
  maxWriteError: 'Sample progress is too large',
  ignoreReadError: false,
});

/** Đọc tiến độ mới nhất, chưa có thì trả bản rỗng. */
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

/** Lấy id các từ mẫu đã học xong trong bộ. */
export const loadSampleProgress = (pool: SamplePool) =>
  store.enqueue(pool.key, async () => (await read(pool)).completed);

/** Ghi tiến độ: cộng thêm `completed`, hoặc xóa hết khi truyền null. */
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

/** Đánh dấu một nhóm từ mẫu đã học xong. */
export const completeSampleGroup = (pool: SamplePool, ids: string[]) => save(pool, ids);
/** Xóa tiến độ để học lại bộ từ từ đầu. */
export const resetSampleProgress = (pool: SamplePool) => save(pool, null);
