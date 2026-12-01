import { getApiErrorMessage } from '@/api/client/getApiErrorMessage';
import { ApiError } from '@/api/client/ApiError';
import { request } from '@/api/client/request';
import type { ScanResult } from '@/api/contracts';
import { uploadCardImage } from '@/api/endpoints/cardImage';
import { listFlashcards } from '@/api/endpoints/listFlashcards';
import { scanWord } from '@/api/mappers/scanWord';
import { prepareCardImage } from '@/services/images/prepareCardImage';

jest.mock('@/services/images/prepareCardImage', () => ({
  prepareCardImage: jest.fn(async asset => ({
    asset,
    crop: null,
    cleanup: jest.fn().mockResolvedValue(undefined),
  })),
}));

test('maps backend error codes before generic HTTP statuses', () => {
  expect(getApiErrorMessage(401, 'INVALID_CREDENTIALS')).toBe(
    'Username hoặc mật khẩu không đúng.',
  );
  expect(getApiErrorMessage(401, 'TOKEN_EXPIRED')).toBe(
    'Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.',
  );
  expect(getApiErrorMessage(413, 'IMAGE_TOO_LARGE')).toBe(
    'Ảnh vượt quá 5 MB. Hãy chọn ảnh nhỏ hơn.',
  );
  expect(getApiErrorMessage(409, 'DRAFT_EXPIRED')).toBe(
    'Thẻ nháp đã hết hạn. Vui lòng quét lại ảnh.',
  );
  expect(getApiErrorMessage(429, 'TOO_MANY_AUTH_ATTEMPTS')).toBe(
    'Bạn đã thử đăng nhập quá nhiều lần. Vui lòng đợi ít phút rồi thử lại.',
  );
  expect(getApiErrorMessage(429, 'IMAGE_PROCESSING_BUSY')).toBe(
    'Máy chủ đang xử lý ảnh khác. Vui lòng thử lại sau ít giây.',
  );
  expect(getApiErrorMessage(409, 'REVIEW_ID_CONFLICT')).toBe(
    'Mã lượt ôn này đã được sử dụng cho thẻ khác.',
  );
  expect(getApiErrorMessage(502, 'AI_CONTENT_INVALID')).toBe(
    'Nội dung từ vựng AI tạo ra chưa hợp lệ. Vui lòng thử quét lại.',
  );
  expect(getApiErrorMessage(503, 'DATABASE_UNAVAILABLE')).toBe(
    'Cơ sở dữ liệu đang tạm gián đoạn. Vui lòng thử lại sau.',
  );
});

test('listFlashcards appends trimmed q and non-all filter query params', async () => {
  const previousFetch = globalThis.fetch;
  const fetchMock = jest.fn().mockResolvedValue({
    ok: true,
    json: async () => ({ items: [], total: 0, limit: 30, offset: 0, next_offset: null }),
  });
  globalThis.fetch = fetchMock as unknown as typeof fetch;
  try {
    await listFlashcards('jwt', 30, { q: '  coffee mug ', filter: 'all' });
    expect(fetchMock.mock.calls[0][0]).toContain(
      '/flashcards/page?limit=30&offset=30&q=coffee%20mug',
    );
    expect(fetchMock.mock.calls[0][0]).not.toContain('filter=');

    await listFlashcards('jwt', 0, { q: '', filter: 'reviewed' });
    expect(fetchMock.mock.calls[1][0]).toContain(
      '/flashcards/page?limit=30&offset=0&filter=reviewed',
    );
    expect(fetchMock.mock.calls[1][0]).not.toContain('&q=');
  } finally {
    globalThis.fetch = previousFetch;
  }
});

test('uploadCardImage forwards requested photo or sticker style in FormData', async () => {
  const previousFetch = globalThis.fetch;
  const appendSpy = jest.spyOn(FormData.prototype, 'append');
  globalThis.fetch = jest.fn(async () => ({
    ok: true,
    json: async () => ({
      image_url: 'https://cdn.example/photo.jpg',
      has_image: true,
      image_style: 'photo',
    }),
  })) as unknown as typeof fetch;
  try {
    await uploadCardImage(
      'jwt',
      'card-1',
      { uri: 'file:///picked.jpg', type: 'image/jpeg' },
      null,
      'photo',
    );
    expect(appendSpy).toHaveBeenCalledWith('style', 'photo');

    appendSpy.mockClear();
    await uploadCardImage('jwt', 'card-1', {
      uri: 'file:///sticker.jpg',
      type: 'image/jpeg',
    });
    expect(appendSpy).toHaveBeenCalledWith('style', 'sticker');
    expect(prepareCardImage).toHaveBeenCalledTimes(2);
  } finally {
    appendSpy.mockRestore();
    globalThis.fetch = previousFetch;
  }
});

test('rejects a successful response with invalid JSON', async () => {
  const previousFetch = globalThis.fetch;
  globalThis.fetch = jest.fn().mockResolvedValue({
    ok: true,
    json: jest.fn().mockRejectedValue(new SyntaxError('invalid JSON')),
  });
  try {
    await expect(request('/health')).rejects.toEqual(
      expect.objectContaining<ApiError>({
        name: 'ApiError',
        message: 'Máy chủ trả về dữ liệu không hợp lệ.',
        status: 0,
      }),
    );
  } finally {
    globalThis.fetch = previousFetch;
  }
});

test('rejects a successful response with a null JSON body', async () => {
  const previousFetch = globalThis.fetch;
  globalThis.fetch = jest.fn().mockResolvedValue({
    ok: true,
    json: jest.fn().mockResolvedValue(null),
  });
  try {
    await expect(request('/health')).rejects.toEqual(
      expect.objectContaining<ApiError>({
        name: 'ApiError',
        message: 'Máy chủ trả về dữ liệu không hợp lệ.',
        status: 0,
      }),
    );
  } finally {
    globalThis.fetch = previousFetch;
  }
});

test('keeps the timeout active while reading the response body', async () => {
  jest.useFakeTimers();
  const previousFetch = globalThis.fetch;
  globalThis.fetch = jest.fn((_url, options) =>
    Promise.resolve({
      ok: true,
      json: () =>
        new Promise((_resolve, reject) => {
          options?.signal?.addEventListener('abort', () =>
            reject(Object.assign(new Error('Aborted'), { name: 'AbortError' })),
          );
        }),
    } as Response),
  ) as typeof fetch;
  try {
    await Promise.all([
      expect(request('/health')).rejects.toEqual(
        expect.objectContaining<ApiError>({
          name: 'ApiError',
          message: 'Máy chủ phản hồi quá lâu. Vui lòng thử lại.',
          status: 0,
        }),
      ),
      jest.advanceTimersByTimeAsync(45000),
    ]);
  } finally {
    jest.useRealTimers();
    globalThis.fetch = previousFetch;
  }
});

test('keeps the two backend examples as English example sentences', () => {
  const result: ScanResult = {
    status: 'OK',
    keyword: 'chair',
    pronunciation: '/tʃer/',
    meaning_vi: 'cái ghế',
    example_1: 'I sit on a chair.',
    example_2: 'This chair is comfortable.',
    related_words: ['seat'],
    aliases: [],
    categories: ['Furniture'],
    parents: [],
    audio_base64: null,
    confidence: 99,
    detected_objects: [],
    bounding_box: null,
    source: 'bedrock',
    is_draft: true,
    message: null,
  };

  const word = scanWord(result);
  expect(word).toEqual(
    expect.objectContaining({
      example: 'I sit on a chair.',
      example2: 'This chair is comfortable.',
    }),
  );
  expect(word.translation).toBeUndefined();
});
