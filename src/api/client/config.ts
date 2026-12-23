// Android debug connects through: adb reverse tcp:8001 tcp:8001.
// Release builds continue to use the deployed backend.
export const API_ORIGIN = __DEV__
  ? 'http://localhost:8001'
  : 'https://app-lensvocab.onrender.com';

