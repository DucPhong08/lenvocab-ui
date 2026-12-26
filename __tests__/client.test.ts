const fetchMock = jest.fn();
const res = (status: number, body: unknown) => ({
  ok: status < 400,
  status,
  json: async () => body,
});

/** Nạp lại client.ts như khi chạy bản dev hoặc bản phát hành. */
function loadClient(dev: boolean): typeof import('@/api/client') {
  jest.resetModules();
  (globalThis as { __DEV__?: boolean }).__DEV__ = dev;
  return require('@/api/client');
}

beforeEach(() => {
  globalThis.fetch = fetchMock;
});
afterEach(() => {
  jest.useRealTimers();
  (globalThis as { __DEV__?: boolean }).__DEV__ = true;
});

describe('địa chỉ máy chủ', () => {
  test('bản phát hành gọi máy chủ thật qua https', () => {
    expect(loadClient(false).API_ORIGIN).toBe('https://app-lensvocab.onrender.com');
  });

  test('bản dev gọi máy chủ Render qua https', () => {
    expect(loadClient(true).API_ORIGIN).toBe('https://app-lensvocab.onrender.com');
  });
});

describe('request', () => {
  test('gắn token và trả về dữ liệu', async () => {
    fetchMock.mockResolvedValue(res(200, { id: 'u1' }));
    const { request, API_ORIGIN } = loadClient(true);
    await expect(request('/auth/me', {}, 'abc')).resolves.toEqual({ id: 'u1' });
    const [url, options] = fetchMock.mock.calls[0];
    expect(url).toBe(`${API_ORIGIN}/auth/me`);
    expect(options.headers.Authorization).toBe('Bearer abc');
  });

  test('đổi mã lỗi của máy chủ thành câu tiếng Việt', async () => {
    fetchMock.mockResolvedValue(res(401, { detail: 'INVALID_CREDENTIALS' }));
    await expect(loadClient(true).request('/auth/login')).rejects.toMatchObject({
      status: 401,
      message: 'Username hoặc mật khẩu không đúng.',
    });
  });

  test('không hiện mã lỗi lạ cho người dùng', async () => {
    fetchMock.mockResolvedValue(res(500, { detail: 'SOME_NEW_CODE' }));
    await expect(loadClient(true).request('/x')).rejects.toMatchObject({
      message: 'Yêu cầu chưa thực hiện được. Vui lòng thử lại.',
    });
  });

  test('mất mạng thì status là 0', async () => {
    fetchMock.mockRejectedValue(new TypeError('Network request failed'));
    await expect(loadClient(true).request('/x')).rejects.toMatchObject({ status: 0 });
  });

  test('quá 45 giây thì tự hủy và báo máy chủ chậm', async () => {
    jest.useFakeTimers();
    fetchMock.mockImplementation(
      (_url, { signal }) =>
        new Promise((_ok, fail) => {
          signal.addEventListener('abort', () => fail(new Error('aborted')));
        }),
    );
    const failure = loadClient(true)
      .request('/x')
      .catch((err: Error) => err.message);
    jest.advanceTimersByTime(45_000);
    expect(await failure).toBe('Máy chủ phản hồi quá lâu. Vui lòng thử lại.');
  });
});
