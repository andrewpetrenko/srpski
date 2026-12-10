// Рисунки зданий и ориентиров для карты города (SVG-строки).
// Цветная версия — открытые места; карандашная (sketch) — то, что ещё впереди.

import { B } from './cityArtNew.js';

// ориентиры — шире, 150×80
const L = {
  fortress: (() => {
    const m = Array.from({ length: 10 }, (_, i) => `<rect x="${8 + i * 14}" y="14" width="8" height="8" fill="#D8CDB8" stroke="#8C7F6A" stroke-width="1.4"/>`).join('');
    return `<rect x="6" y="22" width="138" height="54" fill="#D8CDB8" stroke="#8C7F6A" stroke-width="1.6"/>${m}<path d="M61 78V48a14 14 0 0 1 28 0v30" fill="#8C7F6A" stroke="#6E6252" stroke-width="1.6"/><path d="M75 14V2" stroke="#5B4A36" stroke-width="1.6"/><path d="M75 2h14l-3 3 3 3H75" fill="#C8553D"/>`;
  })(),
  observatory: '<rect x="40" y="40" width="70" height="36" fill="#E9E1D2" stroke="#B9A27C" stroke-width="1.6"/><path d="M48 40a27 27 0 0 1 54 0z" fill="#9FB3C8" stroke="#6F86A0" stroke-width="1.6"/><path d="M75 13v27" stroke="#6F86A0" stroke-width="1.6"/><path d="M80 22l26-14" stroke="#22263A" stroke-width="5" stroke-linecap="round"/><rect x="68" y="58" width="14" height="18" fill="#3E4A80"/><circle cx="22" cy="58" r="14" fill="#5E9A68"/><circle cx="128" cy="56" r="15" fill="#7FB07F"/>',
  tower: '<rect x="56" y="22" width="38" height="56" fill="#D9B48A" stroke="#9E7A52" stroke-width="1.6"/><path d="M52 22l23-18 23 18z" fill="#C8553D"/><rect x="66" y="32" width="18" height="16" rx="8" fill="#fff" stroke="#22263A" stroke-width="1.5"/><path d="M75 36v5l3 2" stroke="#22263A" stroke-width="1.5" fill="none"/><rect x="69" y="58" width="12" height="20" fill="#5B4A36"/><path d="M8 78h134" stroke="#9E7A52" stroke-width="2"/><rect x="14" y="54" width="34" height="24" fill="#F6E7CF" stroke="#B9A27C" stroke-width="1.4"/><rect x="104" y="58" width="32" height="20" fill="#F6E7CF" stroke="#B9A27C" stroke-width="1.4"/>',
  skyscraper: '<path d="M58 78V12l34-8v74z" fill="#9FB3C8" stroke="#6F86A0" stroke-width="1.6"/>' + Array.from({ length: 8 }, (_, i) => `<path d="M62 ${18 + i * 7}h26" stroke="#E7EEF5" stroke-width="2"/>`).join('') + '<rect x="18" y="40" width="30" height="38" fill="#C9D6E3" stroke="#6F86A0" stroke-width="1.4"/><rect x="102" y="34" width="30" height="44" fill="#C9D6E3" stroke="#6F86A0" stroke-width="1.4"/><circle cx="12" cy="66" r="10" fill="#7FB07F"/><circle cx="140" cy="66" r="10" fill="#5E9A68"/>',
  bridge2: '<path d="M4 60h142" stroke="#22263A" stroke-width="5" stroke-linecap="round"/><path d="M40 60V8M110 60V8" stroke="#3E4A80" stroke-width="5"/>' + [12, 22, 32].map((d) => `<path d="M40 10L${40 - d} 60M40 10L${40 + d} 60M110 10L${110 - d} 60M110 10L${110 + d} 60" stroke="#3E4A80" stroke-width="1.2"/>`).join('') + '<path d="M0 72q20-6 40 0t40 0 40 0 40 0" stroke="#8DB0D3" stroke-width="4" fill="none"/>',
};

/** Карандашная версия: все заливки → контур одним цветом */
function sketchify(body) {
  return body
    .replace(/\sstroke(-width)?="[^"]*"/g, '')
    .replace(/<text([^>]*)fill="[^"]*"/g, '<text$1fill="currentColor"')
    .replace(/fill="(?!none|currentColor)[^"]*"/g, 'fill="none" stroke="currentColor" stroke-width="1.5"')
    .replace(/<path d="([^"]*)"(?![^>]*stroke=)/g, '<path d="$1" fill="none" stroke="currentColor" stroke-width="1.5"');
}

const wrap = (w, h, body) => `<svg width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" aria-hidden="true" fill="none" stroke-linecap="round" stroke-linejoin="round">${body}</svg>`;

export const buildingSvg = (kind, sketch) => wrap(84, 72, sketch ? sketchify(B[kind] || B.moving) : (B[kind] || B.moving));
export const landmarkSvg = (kind, sketch) => wrap(150, 80, sketch ? sketchify(L[kind] || L.fortress) : (L[kind] || L.fortress));

/** Мост сверху: через реку проходит дорога (экзамен первого района) */
export function topBridgeSvg(locked) {
  const lock = locked ? '<rect x="22" y="40" width="16" height="16" rx="4" fill="#22263A"/><path d="M26.5 47.5V46a3.5 3.5 0 0 1 7 0v1.5" stroke="#F7F1E6" stroke-width="1.8" fill="none"/><rect x="25.5" y="47.5" width="9" height="6" rx="1.2" fill="#F7F1E6"/>' : '';
  const ticks = Array.from({ length: 9 }, (_, i) => 28 + i * 8).map((y) => `<path d="M16 ${y}h3M41 ${y}h3" stroke="#3E4A80" stroke-width="2"/>`).join('');
  return `<svg width="60" height="100" viewBox="0 0 60 100" aria-hidden="true"><rect x="16" y="18" width="28" height="80" rx="3" fill="#D8CDB8" stroke="#8C7F6A" stroke-width="1.5"/><path d="M19 20v76M41 20v76" stroke="#3E4A80" stroke-width="2.4"/>${ticks}<path d="M30 22v74" stroke="#FFFFFF" stroke-width="2" stroke-dasharray="4 5"/>${lock}</svg>`;
}

export function cevapSvg(s = 20) {
  return `<svg width="${s}" height="${s}" viewBox="0 0 24 24" aria-hidden="true"><rect x="2" y="7" width="20" height="7" rx="3.5" fill="#9A5A35"/><rect x="3" y="13" width="18" height="7" rx="3.5" fill="#B06A3F"/><path d="M7 8v5M12 8v5M17 8v5M8 14v5M13 14v5M18 14v5" stroke="#6E3B1F" stroke-width="1.3" stroke-linecap="round"/></svg>`;
}
