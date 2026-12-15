import { useCallback, useEffect, useRef, useState } from 'react';
import { Alert } from 'react-native';
import type { Asset } from 'react-native-image-picker';
import { ApiError } from '@/api/client';
import type { DetectedObject, ScanResult } from '@/api/contracts';
import { scanImage, selectScanObject } from '@/api/endpoints';
import { useI18n } from '@/i18n';
import type { ScanEntry, Screen } from '@/types/screen';
import { errorMessage } from '@/utils/common';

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
  const copy = useRef(strings);
  copy.current = strings;
  const [asset, setAsset] = useState<Asset | null>(null);
  const [history, setHistory] = useState<ScanEntry[]>([]);
  const [scanResult, setScanResult] = useState<ScanResult | null>(null);
  const [scanning, setScanning] = useState(false);
  const [selectingObject, setSelectingObject] = useState(false);
  const scanId = useRef(0);
  const generation = useRef(0);
  const selecting = useRef(false);
  const selections = useRef(new Map<string, { result: ScanResult; expires: number }>());
  const tokenRef = useRef(token);
  const prevToken = useRef(token);
  tokenRef.current = token;

  const remember = (res: ScanResult, ts = Date.now()) => {
    if (res.selected_object_id) {
      selections.current.set(res.selected_object_id, { result: res, expires: ts + 5 * 60_000 });
    }
  };

  const resetScanRequests = useCallback(() => {
    selections.current.clear();
    generation.current += 1;
    selecting.current = false;
    setSelectingObject(false);
    setScanning(false);
  }, []);

  useEffect(() => {
    if (prevToken.current !== token) resetScanRequests();
    prevToken.current = token;
  }, [token, resetScanRequests]);

  const selectImage = (picked: Asset | null) => {
    resetScanRequests();
    setAsset(picked);
    setScanResult(null);
  };

  const scan = async () => {
    if (scanning) return;
    if (!asset) {
      setScanResult(null);
      navigate('results');
      return;
    }
    selections.current.clear();
    const reqToken = token;
    const version = ++generation.current;
    const isCurrent = () => tokenRef.current === reqToken && version === generation.current;
    setScanning(true);
    try {
      const res = await scanImage(token, asset);
      if (!isCurrent()) return;
      if (res.status === 'AI_COULD_NOT_RECOGNIZE' || !res.keyword) {
        Alert.alert(
          copy.current.scan.unrecognizedTitle,
          res.message ?? copy.current.scan.unrecognizedMessage,
        );
        return;
      }
      remember(res);
      setScanResult(res);
      if (token) reloadUser().catch(() => {});
      setHistory(cur => [
        { id: ++scanId.current, timestamp: Date.now(), sceneId, asset, result: res },
        ...cur,
      ]);
      navigate('results');
    } catch (err) {
      if (!isCurrent()) return;
      if (err instanceof ApiError && err.status === 401) await onUnauthorized();
      else Alert.alert(copy.current.scan.errorTitle, errorMessage(err));
    } finally {
      if (isCurrent()) setScanning(false);
    }
  };

  const selectObject = async (item: DetectedObject) => {
    if (
      !scanResult ||
      !item.selection_token ||
      selecting.current ||
      item.object_id === scanResult.selected_object_id
    )
      return;
    const cached = item.object_id ? selections.current.get(item.object_id) : undefined;
    if (cached && cached.expires > Date.now()) {
      setScanResult({ ...cached.result, detected_objects: scanResult.detected_objects });
      return;
    }
    selecting.current = true;
    setSelectingObject(true);
    const version = ++generation.current;
    const reqToken = token;
    const detected = scanResult.detected_objects;
    const isCurrent = () => tokenRef.current === reqToken && version === generation.current;
    try {
      const selected = await selectScanObject(token, item.selection_token);
      if (!isCurrent()) return;
      remember(selected);
      setScanResult({ ...selected, detected_objects: detected });
    } catch (err) {
      if (!isCurrent()) return;
      if (err instanceof ApiError && err.status === 401) await onUnauthorized();
      else Alert.alert(copy.current.scan.selectErrorTitle, errorMessage(err));
    } finally {
      if (version === generation.current) {
        selecting.current = false;
        setSelectingObject(false);
      }
    }
  };

  const openHistory = (entry: ScanEntry) => {
    resetScanRequests();
    if (entry.result && Date.now() - entry.timestamp < 5 * 60_000) {
      remember(entry.result, entry.timestamp);
    }
    setSceneId(entry.sceneId);
    setAsset(entry.asset ?? null);
    setScanResult(entry.result ?? null);
    navigate('results');
  };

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
