// Запущено ли как приложение из Google Play / APK (Capacitor), а не в браузере
import { Capacitor } from '@capacitor/core';
export const isNative = () => Capacitor.isNativePlatform();
