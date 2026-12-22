import { TurboModuleRegistry, type TurboModule } from 'react-native';

/** Một vật tìm thấy. `score` là độ tin cậy, `box` là vị trí, đều theo tỉ lệ từ 0 đến 1. */
export type Detection = {
  labelId: number;
  label: string;
  score: number;
  box: { left: number; top: number; width: number; height: number };
};
/** Kết quả nhận diện: kích thước ảnh, thời gian xử lý và danh sách vật. */
export type DetectionResult = {
  width: number;
  height: number;
  elapsedMs: number;
  objects: Detection[];
};
/**
 * Khai báo module native quét offline. Codegen đọc file này để sinh code native,
 * nên đổi tên hoặc kiểu ở đây thì phải build lại app.
 */
export interface Spec extends TurboModule {
  detect(
    uri: string,
    minScore: number,
    maxResults: number,
  ): Promise<DetectionResult>;
}
// Dùng `get` thay vì `getEnforcing` để nhận null khi app không có module, thay vì bị crash.
export default TurboModuleRegistry.get<Spec>('NativeOfflineVision');
