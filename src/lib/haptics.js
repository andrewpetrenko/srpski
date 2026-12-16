// Вибрация: отдельно от звука. В приложении (APK) — системная тактильная отдача Android,
// в браузере — navigator.vibrate (на iPhone в браузере вибрации нет вовсе).
import { Haptics, ImpactStyle, NotificationType } from '@capacitor/haptics';
import { isNative } from './native.js';

let on = true;
export const setHaptics = (v) => { on = v !== false; };

const web = (p) => { try { navigator.vibrate?.(p); } catch { /* нет поддержки */ } };
const nat = (fn) => { try { fn().catch(() => {}); } catch { /* */ } };

export const haptic = {
  /** лёгкий щелчок на любое нажатие кнопки */
  tap() { if (!on) return; isNative() ? nat(() => Haptics.impact({ style: ImpactStyle.Light })) : web(8); },
  /** выбор варианта / переключатель */
  select() { if (!on) return; isNative() ? nat(() => Haptics.selectionChanged()) : web(6); },
  /** верный ответ */
  success() { if (!on) return; isNative() ? nat(() => Haptics.notification({ type: NotificationType.Success })) : web([18, 40, 18]); },
  /** ошибка */
  error() { if (!on) return; isNative() ? nat(() => Haptics.notification({ type: NotificationType.Error })) : web([30, 40, 30]); },
  /** серия / рубеж */
  combo(n) { if (!on) return; isNative() ? nat(() => Haptics.impact({ style: n >= 10 ? ImpactStyle.Heavy : ImpactStyle.Medium })) : web(n >= 10 ? [25, 50, 25, 50, 40] : [25, 50, 35]); },
  /** финал занятия: «барабанная дробь» */
  celebrate() {
    if (!on) return;
    if (isNative()) { [0, 120, 240, 420].forEach((t, i) => setTimeout(() => nat(() => Haptics.impact({ style: i === 3 ? ImpactStyle.Heavy : ImpactStyle.Light })), t)); }
    else web([15, 100, 15, 100, 15, 150, 45]);
  },
  /** короткий «тук» для мелочей (тик счётчика, гусь) */
  soft() { if (!on) return; isNative() ? nat(() => Haptics.impact({ style: ImpactStyle.Light })) : web(5); },
};

/** Щелчок на нажатие любой кнопки в приложении — один обработчик на весь документ */
export function installTapHaptics() {
  let last = 0;
  document.addEventListener('pointerdown', (e) => {
    const b = e.target.closest?.('button, [role="button"], [role="switch"], a[href], label');
    if (!b || b.disabled || b.getAttribute('aria-disabled') === 'true') return;
    const now = Date.now(); if (now - last < 60) return; last = now;
    haptic.tap();
  }, { passive: true, capture: true });
}
