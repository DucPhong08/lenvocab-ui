/** Một nút của bảng thông báo. `isPreferred` là nút nên chọn, được tô màu chính và đứng đầu. */
export type AlertButton = {
  text: string;
  style?: 'cancel' | 'destructive';
  isPreferred?: boolean;
  onPress?: () => unknown;
};
/** Kiểu thông báo, quyết định biểu tượng và màu. */
export type AlertTone = 'warning' | 'success' | 'danger' | 'study' | 'photo';
type AlertItem = {
  id: number;
  title: string;
  message?: string;
  buttons: AlertButton[];
  tone: AlertTone;
};

// Hàng đợi nằm ngoài React để hook và hàm bất đồng bộ gọi được mà không cần truyền props.
let queue: AlertItem[] = [];
let nextId = 0;
const listeners = new Set<() => void>();
const update = (next: AlertItem[]) => {
  queue = next;
  listeners.forEach(notify => notify());
};
/** Theo dõi hàng đợi, dùng cho useSyncExternalStore trong AppAlertHost. */
export const subscribe = (notify: () => void) => {
  listeners.add(notify);
  return () => {
    listeners.delete(notify);
  };
};
/** Bảng đang hiện, undefined là không có. */
export const currentAlert = () => queue[0];

/**
 * Hiện bảng thông báo theo giao diện của app, thay cho Alert của hệ thống.
 * Gọi nhiều lần thì các bảng hiện lần lượt. Không truyền nút thì có sẵn nút Đóng.
 * Cách dùng: showAlert('Tiêu đề', 'Nội dung', [{ text: 'Xóa', style: 'destructive', onPress }]);
 */
export function showAlert(
  title: string,
  message?: string,
  buttons: AlertButton[] = [],
  tone: AlertTone = buttons.some(b => b.style === 'destructive') ? 'danger' : 'warning',
) {
  update([...queue, { id: ++nextId, title, message, buttons, tone }]);
}

/** Đóng bảng đang hiện rồi mới chạy việc của nút. Bấm hai lần liền thì lần sau bị bỏ qua. */
export function closeAlert(id: number, button?: AlertButton) {
  if (queue[0]?.id !== id) return;
  update(queue.slice(1));
  button?.onPress?.();
}
