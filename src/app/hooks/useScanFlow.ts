import { useCallback, useEffect, useRef, useState } from 'react';
import type { Asset } from 'react-native-image-picker';
import { ApiError } from '@/api/client';
import type { DetectedObject, ScanResult } from '@/api/contracts';
import { scanImage, selectScanObject } from '@/api/endpoints';
import { useI18n } from '@/i18n';
import type { ScanEntry, Screen } from '@/types/screen';
import { showAlert } from '@/utils/appAlert';
import { errorMessage } from '@/utils/common';

/**
 * Hook cho toàn bộ luồng quét: chọn ảnh, gọi AI, đổi vật cần học và lịch sử quét.
 * Lỗi hiện bằng bảng thông báo, 401 chuyển cho `onUnauthorized`. Dùng một lần trong AppContent.
 */
export function useScanFlow({
  navigate,
  onUnauthorized,
  reloadUser,
  sceneId,
  setSceneId,
  token,
}: {
  navigate: (screen: Screen) => void;
  onUnauthorized: () => Promise<unknown>;
  reloadUser: () => Promise<unknown>;
  sceneId: string;
  setSceneId: (sceneId: string) => void;
  token: string | null;
}) {
  const { strings } = useI18n();
  // Đọc chuỗi qua ref để câu báo lỗi luôn đúng ngôn ngữ hiện tại.
  const copy = useRef(strings);
  copy.current = strings;
  const [asset, setAsset] = useState<Asset | null>(null); // ảnh đang chọn, null là chưa có
  const [history, setHistory] = useState<ScanEntry[]>([]); // các lần quét, mới nhất ở đầu
  const [scanResult, setScanResult] = useState<ScanResult | null>(null); // kết quả đang hiện
  const [scanning, setScanning] = useState(false);
  const [selectingObject, setSelectingObject] = useState(false); // đang lấy từ của vật vừa chọn
  const scanId = useRef(0); // số thứ tự cho từng mục lịch sử
  // Tăng khi có yêu cầu mới hoặc đổi ảnh. Kết quả mang số cũ sẽ bị bỏ.
  const generation = useRef(0);
  const selecting = useRef(false); // khóa chống chọn hai vật cùng lúc
  // Kết quả của các vật đã chọn, để chọn lại không phải gọi AI lần nữa.
  const selections = useRef(
    new Map<string, { result: ScanResult; expires: number }>(),
  );
  const tokenRef = useRef(token);
  const prevToken = useRef(token); // token của lần render trước
  tokenRef.current = token;

  /** Nhớ kết quả của một vật trong 5 phút, tính từ `ts`. */
  const remember = (res: ScanResult, ts = Date.now()) => {
    if (res.selected_object_id) {
      selections.current.set(res.selected_object_id, {
        result: res,
        expires: ts + 5 * 60_000,
      });
    }
  };

  /** Bỏ các yêu cầu đang chạy và xóa kết quả đã nhớ. */
  const resetScanRequests = useCallback(() => {
    selections.current.clear();
    generation.current += 1;
    selecting.current = false;
    setSelectingObject(false);
    setScanning(false);
  }, []);

  useEffect(() => {
    // Đổi tài khoản thì hủy các yêu cầu đang chạy.
    if (prevToken.current !== token) resetScanRequests();
    prevToken.current = token;
  }, [token, resetScanRequests]);

  /** Đổi ảnh cần quét. Truyền null để quay về ảnh mẫu. */
  const selectImage = (picked: Asset | null) => {
    resetScanRequests();
    setAsset(picked);
    setScanResult(null);
  };

  /** Quét ảnh đang chọn rồi mở màn kết quả. Chưa có ảnh thì mở từ mẫu của chủ đề. */
  const scan = async () => {
    if (scanning) return;
    // Không có ảnh thì chỉ mở từ mẫu, không gọi AI.
    if (!asset) {
      setScanResult(null);
      navigate('results');
      return;
    }
    selections.current.clear();
    const reqToken = token;
    const version = ++generation.current;
    // Vẫn đúng tài khoản và đúng lần quét này thì mới dùng kết quả.
    const isCurrent = () =>
      tokenRef.current === reqToken && version === generation.current;
    setScanning(true);
    try {
      const res = await scanImage(token, asset);
      if (!isCurrent()) return;
      // AI không nhận ra vật nào thì báo và dừng, không ghi lịch sử.
      if (res.status === 'AI_COULD_NOT_RECOGNIZE' || !res.keyword) {
        showAlert(
          copy.current.scan.unrecognizedTitle,
          res.message ?? copy.current.scan.unrecognizedMessage,
        );
        return;
      }
      remember(res);
      setScanResult(res);
      // Tải lại hồ sơ để cập nhật số lượt quét còn lại.
      if (token) reloadUser().catch(() => {});
      setHistory(cur => [
        {
          id: ++scanId.current,
          timestamp: Date.now(),
          sceneId,
          asset,
          result: res,
        },
        ...cur,
      ]);
      navigate('results');
    } catch (err) {
      if (!isCurrent()) return;
      if (err instanceof ApiError && err.status === 401) await onUnauthorized();
      else showAlert(copy.current.scan.errorTitle, errorMessage(err));
    } finally {
      if (isCurrent()) setScanning(false);
    }
  };

  /** Chuyển sang từ của một vật khác trong cùng ảnh. */
  const selectObject = async (item: DetectedObject) => {
    if (
      !scanResult ||
      !item.selection_token ||
      selecting.current ||
      item.object_id === scanResult.selected_object_id
    )
      return;
    // Vừa chọn vật này trong 5 phút gần đây thì dùng lại kết quả.
    const cached = item.object_id
      ? selections.current.get(item.object_id)
      : undefined;
    if (cached && cached.expires > Date.now()) {
      setScanResult({
        ...cached.result,
        detected_objects: scanResult.detected_objects,
      });
      return;
    }
    selecting.current = true;
    setSelectingObject(true);
    const version = ++generation.current;
    const reqToken = token;
    // Giữ nguyên danh sách vật của ảnh, chỉ đổi từ đang học.
    const detected = scanResult.detected_objects;
    // Vẫn đúng tài khoản và đúng lần chọn này thì mới dùng kết quả.
    const isCurrent = () =>
      tokenRef.current === reqToken && version === generation.current;
    try {
      const selected = await selectScanObject(token, item.selection_token);
      if (!isCurrent()) return;
      remember(selected);
      setScanResult({ ...selected, detected_objects: detected });
    } catch (err) {
      if (!isCurrent()) return;
      if (err instanceof ApiError && err.status === 401) await onUnauthorized();
      else showAlert(copy.current.scan.selectErrorTitle, errorMessage(err));
    } finally {
      if (version === generation.current) {
        selecting.current = false;
        setSelectingObject(false);
      }
    }
  };

  /** Mở lại một lần quét trong lịch sử. */
  const openHistory = (entry: ScanEntry) => {
    resetScanRequests();
    // Lần quét còn mới (dưới 5 phút) thì nhớ lại kết quả của vật đang chọn.
    if (entry.result && Date.now() - entry.timestamp < 5 * 60_000) {
      remember(entry.result, entry.timestamp);
    }
    setSceneId(entry.sceneId);
    setAsset(entry.asset ?? null);
    setScanResult(entry.result ?? null);
    navigate('results');
  };

  /** Xóa ảnh, kết quả và lịch sử. Gọi khi đăng xuất hoặc đổi tài khoản. */
  const resetScan = useCallback(() => {
    resetScanRequests();
    setAsset(null);
    setHistory([]);
    setScanResult(null);
  }, [resetScanRequests]);

  return {
    history,
    imageUri: asset?.uri ?? null,
    openHistory,
    resetScan,
    scan,
    scanning,
    scanResult,
    selectImage,
    selectObject,
    selectingObject,
  };
}
