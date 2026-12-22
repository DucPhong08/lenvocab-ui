// Ổ đĩa giả nằm trong bộ nhớ, để kiểm thử phần lưu trên máy mà không cần điện thoại.
const files = new Map();

module.exports = {
  files,
  DocumentDirectoryPath: '/documents',
  CachesDirectoryPath: '/caches',
  mkdir: async () => {},
  exists: async path => files.has(path) || [...files.keys()].some(f => f.startsWith(`${path}/`)),
  readFile: async path => {
    if (!files.has(path)) throw new Error('ENOENT');
    return files.get(path);
  },
  writeFile: async (path, text) => {
    files.set(path, text);
  },
  unlink: async path => {
    for (const f of [...files.keys()]) if (f === path || f.startsWith(`${path}/`)) files.delete(f);
  },
  readDir: async () => [],
};
