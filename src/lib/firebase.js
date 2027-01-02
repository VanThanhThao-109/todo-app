import { initializeApp, getApps, getApp } from '@firebase/app'
import { getCrashlytics } from '@firebase/crashlytics'

const config = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY,
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID,
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID,
  appId: import.meta.env.VITE_FIREBASE_APP_ID,
  measurementId: import.meta.env.VITE_FIREBASE_MEASUREMENT_ID,
}

// Không bật Firebase khi chạy test hoặc khi không có cấu hình (GitHub Actions)
const enabled = config.apiKey && import.meta.env.MODE !== 'test'

export const app = enabled
  ? (getApps().length === 0 ? initializeApp(config) : getApp())
  : null

// Khởi tạo ngay khi nạp file, TRƯỚC khi React render, để bắt được cả lỗi lúc render đầu
export const crashlytics = app
  ? getCrashlytics(app, { appVersion: import.meta.env.VITE_APP_VERSION })
  : null