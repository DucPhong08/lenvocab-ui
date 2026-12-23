import { act } from 'react-test-renderer';
import { ApiError } from '@/api/client';
import { useFlashcards } from '@/screens/learn/hooks/useFlashcards';
import { showAlert } from '@/utils/appAlert';
import { cards, renderHook, user } from './helpers';

jest.mock('@/utils/appAlert', () => ({ showAlert: jest.fn() }));

const submitReview = jest.fn();
const open = () =>
  renderHook(() =>
    useFlashcards({ due: cards(2), loadingData: false, dataError: null, submitReview, user }),
  );

beforeEach(() => jest.clearAllMocks());

test('gửi điểm lỗi thì giữ thẻ, gửi lại đúng mã lượt ôn và mức nhớ cũ', async () => {
  const app = await open();
  submitReview.mockRejectedValueOnce(new ApiError('mất mạng', 0)).mockResolvedValue(undefined);

  await act(async () => app.result.current.grade(4));
  expect(app.result.current).toMatchObject({ index: 0, retryQuality: 4, submitting: false });
  expect(showAlert).toHaveBeenCalledWith(expect.any(String), 'mất mạng');

  await act(async () => app.result.current.grade(1));
  expect(submitReview.mock.calls[1]).toEqual(submitReview.mock.calls[0]);
  expect(app.result.current).toMatchObject({ index: 1, retryQuality: null });
  app.unmount();
});

test('hết phiên khi đang chấm thì không báo lỗi thêm lần nữa', async () => {
  const app = await open();
  submitReview.mockRejectedValue(new ApiError('hết phiên', 401));
  await act(async () => app.result.current.grade(4));
  expect(app.result.current.index).toBe(0);
  expect(showAlert).not.toHaveBeenCalled();
  app.unmount();
});
