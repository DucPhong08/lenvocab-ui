/**
 * @format
 */

import { AppRegistry } from 'react-native';
import App from './App';
import { name as appName } from './app.json';

// Điểm khởi động: đăng ký component App với hệ điều hành.
// Tên lấy từ app.json và phải trùng tên trong MainActivity.kt (Android), AppDelegate.swift (iOS).
AppRegistry.registerComponent(appName, () => App);
