// Рисунки зданий и ориентиров для карты города (SVG-строки).
// Цветная версия — открытые места; карандашная (sketch) — то, что ещё впереди.

const B = {
  kiosk: '<rect x="16" y="26" width="52" height="40" rx="3" fill="#F6E7CF" stroke="#B9A27C" stroke-width="1.5"/><path d="M12 26h60l-6-12H18z" fill="#C8553D"/><path d="M24 14l-3 12M34 14l-2 12M44 14v12M54 14l2 12M64 14l3 12" stroke="#FBE3DB" stroke-width="3"/><rect x="24" y="36" width="36" height="16" rx="2" fill="#22263A"/><path d="M28 41h20M28 46h14" stroke="#E0A526" stroke-width="2.4" stroke-linecap="round"/><rect x="62" y="54" width="10" height="12" fill="#3E7C8C"/>',
  apartment: '<rect x="14" y="6" width="56" height="5" rx="2" fill="#8C7F6A"/><rect x="18" y="8" width="48" height="58" rx="2" fill="#E9E1D2" stroke="#B9A27C" stroke-width="1.5"/>'
    + [24, 38, 52].flatMap((x) => [16, 30, 44].map((y) => `<rect x="${x}" y="${y}" width="8" height="9" rx="1" fill="${(x + y) % 3 ? '#FFD27A' : '#9FB3C8'}"/>`)).join('')
    + '<rect x="36" y="56" width="12" height="10" fill="#4E8A5B"/>',
  market: [[8, '#4E8A5B'], [46, '#C8553D']].map(([x, c]) => `<path d="M${x} 30h30l-4-14H${x + 4}z" fill="${c}"/><path d="M${x + 8} 16l-2 14M${x + 15} 16v14M${x + 22} 16l2 14" stroke="#FFF6E5" stroke-width="2.4"/><rect x="${x + 3}" y="30" width="24" height="18" fill="#C9A16E"/><circle cx="${x + 9}" cy="40" r="4" fill="#C8553D"/><circle cx="${x + 16}" cy="40" r="4" fill="#E0A526"/><circle cx="${x + 23}" cy="40" r="4" fill="#4E8A5B"/><path d="M${x + 4} 48v16M${x + 26} 48v16" stroke="#8C6B45" stroke-width="2.4"/>`).join(''),
  apoteka: '<rect x="16" y="20" width="52" height="46" rx="3" fill="#F2F5EF" stroke="#9DB59A" stroke-width="1.5"/><rect x="34" y="28" width="16" height="22" rx="2" fill="#4E8A5B"/><path d="M42 32v14M35 39h14" stroke="#fff" stroke-width="3.4"/><rect x="22" y="54" width="40" height="12" fill="#BCD6B5"/>',
  cafe: [[10, '#C8553D'], [46, '#E0A526']].map(([x, c]) => `<path d="M${x} 34a14 9 0 0 1 28 0z" fill="${c}"/><path d="M${x + 14} 34v24" stroke="#5B4A36" stroke-width="2.4"/><rect x="${x + 4}" y="50" width="20" height="4" rx="2" fill="#5B4A36"/>`).join('') + '<rect x="34" y="58" width="16" height="8" rx="2" fill="#22263A"/>',
  house: '<path d="M12 36L42 12l30 24z" fill="#C8553D"/><rect x="20" y="34" width="44" height="32" fill="#F6E7CF" stroke="#B9A27C" stroke-width="1.5"/><rect x="36" y="46" width="12" height="20" fill="#4E8A5B"/><rect x="24" y="40" width="9" height="9" fill="#FFD27A"/><rect x="51" y="40" width="9" height="9" fill="#FFD27A"/>',
  clock: '<rect x="32" y="16" width="20" height="50" fill="#E9E1D2" stroke="#B9A27C" stroke-width="1.5"/><circle cx="42" cy="28" r="7" fill="#fff" stroke="#22263A" stroke-width="1.5"/><path d="M42 24v4l3 2" stroke="#22263A" stroke-width="1.5" fill="none"/><path d="M30 16l12-10 12 10z" fill="#3E4A80"/><rect x="38" y="54" width="8" height="12" fill="#4E8A5B"/>',
  bus: '<rect x="12" y="30" width="44" height="26" rx="5" fill="#3E7C8C"/><rect x="16" y="34" width="10" height="9" rx="1.5" fill="#CFE6EC"/><rect x="29" y="34" width="10" height="9" rx="1.5" fill="#CFE6EC"/><rect x="42" y="34" width="10" height="9" rx="1.5" fill="#CFE6EC"/><circle cx="22" cy="58" r="4" fill="#22263A"/><circle cx="46" cy="58" r="4" fill="#22263A"/><path d="M66 22v44" stroke="#5B4A36" stroke-width="2.4"/><rect x="58" y="14" width="16" height="12" rx="3" fill="#E0A526"/><path d="M62 20h8" stroke="#22263A" stroke-width="2"/>',
  office: '<rect x="18" y="18" width="48" height="48" fill="#E9E1D2" stroke="#B9A27C" stroke-width="1.5"/><path d="M14 18h56l-28-10z" fill="#8C7F6A"/>' + [24, 34, 44, 54].map((x) => `<rect x="${x}" y="26" width="5" height="28" fill="#C9BFAE"/>`).join('') + '<rect x="36" y="56" width="12" height="10" fill="#3E4A80"/><path d="M42 8V2" stroke="#5B4A36" stroke-width="1.5"/><path d="M42 2h9l-2 2.5 2 2.5h-9" fill="#C8553D"/>',
  park: '<circle cx="28" cy="34" r="14" fill="#7FB07F"/><circle cx="54" cy="28" r="16" fill="#5E9A68"/><path d="M28 46v18M54 42v22" stroke="#8C6B45" stroke-width="3"/><rect x="34" y="56" width="16" height="4" rx="2" fill="#8C6B45"/><path d="M36 60v6M48 60v6" stroke="#8C6B45" stroke-width="2"/>',
};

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
    .replace(/fill="(?!none)[^"]*"/g, 'fill="none" stroke="currentColor" stroke-width="1.5"')
    .replace(/<path d="([^"]*)"(?![^>]*stroke=)/g, '<path d="$1" fill="none" stroke="currentColor" stroke-width="1.5"');
}

const wrap = (w, h, body) => `<svg width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" aria-hidden="true" fill="none" stroke-linecap="round" stroke-linejoin="round">${body}</svg>`;

export const buildingSvg = (kind, sketch) => wrap(84, 72, sketch ? sketchify(B[kind] || B.house) : (B[kind] || B.house));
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
