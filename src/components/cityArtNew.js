// Рисунки мест на карте: у каждой темы — узнаваемая сценка, где нужно — вывеска по-сербски.
const C = { cream: '#F6E7CF', line: '#B9A27C', wall: '#E9E1D2', red: '#C8553D', green: '#4E8A5B', yellow: '#E0A526', blue: '#2D6CDF', teal: '#3E7C8C', dark: '#22263A', wood: '#8C6B45', glass: '#CFE6EC', white: '#FFFFFF', box: '#C9A06A' };
const T = (x, y, s, text, fill, size = 7.5) => `<text x="${x}" y="${y}" fill="${fill}" font-size="${size}" font-weight="800" font-family="system-ui,-apple-system,Segoe UI,Roboto,sans-serif" text-anchor="middle" letter-spacing=".3">${text}</text>`;
const sign = (cx, y, w, text, bg, fg = C.white, size = 7.5) => `<rect x="${cx - w / 2}" y="${y}" width="${w}" height="11" rx="2.5" fill="${bg}"/>` + T(cx, y + 8.2, 0, text, fg, size);
const win = (x, y, w = 8, h = 9, c = C.glass) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="1" fill="${c}"/>`;

export const B = {
  // 0 Азбука на улице — трафика (газетный киоск)
  kiosk: `<rect x="18" y="24" width="48" height="42" rx="3" fill="${C.cream}" stroke="${C.line}" stroke-width="1.5"/>`
    + `<path d="M14 24h56l-5-8H19z" fill="${C.blue}"/>` + sign(42, 4, 44, 'ТРАФИКА', C.dark)
    + `<rect x="24" y="30" width="36" height="16" rx="1.5" fill="${C.glass}"/>`
    + `<rect x="27" y="49" width="9" height="12" fill="${C.white}" stroke="${C.line}"/><rect x="39" y="49" width="9" height="12" fill="${C.yellow}"/><rect x="51" y="49" width="7" height="12" fill="${C.red}"/>`,

  // 1 Первые дни — дом и коробки после переезда
  moving: `<rect x="10" y="8" width="44" height="58" rx="2" fill="${C.wall}" stroke="${C.line}" stroke-width="1.5"/>`
    + [15, 27, 39].flatMap((x) => [14, 27, 40].map((y) => win(x, y, 8, 8, (x + y) % 3 ? '#FFD27A' : '#9FB3C8'))).join('')
    + `<rect x="27" y="53" width="10" height="13" fill="${C.green}"/>`
    + `<rect x="52" y="48" width="22" height="18" fill="${C.box}" stroke="#A7804B" stroke-width="1.2"/><path d="M52 54h22M63 48v6" stroke="#A7804B" stroke-width="1.2"/>`
    + `<rect x="57" y="34" width="15" height="14" fill="#D8B47E" stroke="#A7804B" stroke-width="1.2"/><path d="M57 39h15M64.5 34v5" stroke="#A7804B" stroke-width="1.2"/>`,

  // 2 Мой район — пекара на углу
  bakery: `<rect x="14" y="22" width="56" height="44" rx="2" fill="${C.cream}" stroke="${C.line}" stroke-width="1.5"/>`
    + sign(42, 8, 46, 'ПЕКАРА', C.red)
    + `<path d="M14 22h56v7c-4 3-7 3-9 0-2 3-5 3-9 0-2 3-5 3-9 0-2 3-5 3-9 0-2 3-5 3-9 0-2 3-5 3-11 0z" fill="${C.yellow}"/>`
    + `<rect x="20" y="36" width="26" height="22" rx="1.5" fill="${C.glass}"/><ellipse cx="33" cy="51" rx="9" ry="4" fill="#C98B45"/><path d="M28 50l2-2M33 50l2-2M38 50l2-2" stroke="#8C5A22" stroke-width="1.2"/>`
    + `<rect x="51" y="40" width="12" height="26" fill="${C.wood}"/>`,

  // 3 Мой день — будильник и чашка кофе
  alarm: `<path d="M22 14l-6-5M50 14l6-5" stroke="${C.dark}" stroke-width="3"/><circle cx="20" cy="12" r="5" fill="${C.red}"/><circle cx="52" cy="12" r="5" fill="${C.red}"/>`
    + `<path d="M24 58l-4 7M48 58l4 7" stroke="${C.dark}" stroke-width="3"/>`
    + `<circle cx="36" cy="38" r="22" fill="${C.red}"/><circle cx="36" cy="38" r="17" fill="${C.white}"/>`
    + `<path d="M36 26v12l8 5" stroke="${C.dark}" stroke-width="2.6"/><circle cx="36" cy="38" r="2" fill="${C.dark}"/>`
    + `<path d="M62 50h14l-2 14H64z" fill="${C.white}" stroke="${C.line}" stroke-width="1.5"/><path d="M76 53c4 0 4 6 0 6" stroke="${C.line}" stroke-width="1.5"/><path d="M66 46c-1-2 1-3 0-5M71 46c-1-2 1-3 0-5" stroke="#B9A27C" stroke-width="1.2"/><path d="M58 65h22" stroke="${C.line}" stroke-width="2"/>`,

  // 4 Сколько стоит? — прилавок на пијаце с ценником
  market: sign(42, 2, 44, 'ПИЈАЦА', C.green)
    + `<path d="M10 28h64l-6-12H16z" fill="${C.green}"/><path d="M10 28c4 4 8 4 11 0 3 4 7 4 10 0 3 4 7 4 11 0 3 4 7 4 10 0 3 4 7 4 11 0 3 4 7 4 11 0z" fill="#3F7A4C"/>`
    + `<path d="M16 28v38M68 28v38" stroke="${C.wood}" stroke-width="3"/>`
    + `<rect x="14" y="44" width="56" height="8" rx="1" fill="${C.wood}"/>`
    + `<rect x="18" y="36" width="15" height="9" fill="${C.box}"/><rect x="35" y="36" width="15" height="9" fill="${C.box}"/><rect x="52" y="36" width="14" height="9" fill="${C.box}"/>`
    + [21, 25.5, 30].map((x) => `<circle cx="${x}" cy="35" r="3" fill="${C.red}"/>`).join('') + [38, 42.5, 47].map((x) => `<circle cx="${x}" cy="35" r="3" fill="${C.yellow}"/>`).join('') + [55, 59, 63].map((x) => `<circle cx="${x}" cy="35" r="3" fill="#7FB07F"/>`).join('')
    + `<path d="M42 52v4" stroke="${C.dark}" stroke-width="1"/><rect x="27" y="55" width="30" height="11" rx="2" fill="${C.white}" stroke="${C.dark}" stroke-width="1"/>` + T(42, 63.2, 0, '120 дин', C.dark, 6.5),

  // 5 В кафе — кафић с вывеской, витриной и столиком
  cafe: `<rect x="8" y="20" width="50" height="46" rx="2" fill="${C.cream}" stroke="${C.line}" stroke-width="1.5"/>`
    + sign(33, 6, 40, 'КАФИЋ', C.dark)
    + `<path d="M6 20h54l-3 8H9z" fill="${C.red}"/><path d="M16 20l-2 8M26 20l-1 8M36 20v8M46 20l1 8" stroke="${C.white}" stroke-width="2.2"/>`
    + `<rect x="13" y="34" width="22" height="20" rx="1.5" fill="${C.glass}"/><path d="M19 46h10v3a5 5 0 0 1-10 0z" fill="${C.white}"/><path d="M29 47c3 0 3 3 0 3" stroke="${C.white}" stroke-width="1.4"/>`
    + `<rect x="40" y="40" width="12" height="26" fill="${C.wood}"/>`
    + `<rect x="62" y="48" width="18" height="3" rx="1.5" fill="${C.wood}"/><path d="M71 51v15M66 66h10" stroke="${C.wood}" stroke-width="2.4"/><rect x="65" y="43" width="5" height="5" rx="1" fill="${C.white}"/><rect x="73" y="43" width="5" height="5" rx="1" fill="${C.white}"/>`,

  // 6 Квартира и хозяин — «Издаје се» и ключ
  rent: `<path d="M10 30L36 10l26 20z" fill="${C.red}"/><rect x="16" y="28" width="40" height="38" fill="${C.cream}" stroke="${C.line}" stroke-width="1.5"/>`
    + win(21, 34, 10, 10) + win(41, 34, 10, 10) + `<rect x="31" y="50" width="10" height="16" fill="${C.wood}"/>`
    + `<rect x="40" y="46" width="40" height="12" rx="2" fill="${C.yellow}" transform="rotate(-6 60 52)"/>` + `<g transform="rotate(-6 60 52)">${T(60, 54.6, 0, 'ИЗДАЈЕ СЕ', C.dark, 6.4)}</g>`
    + `<circle cx="70" cy="20" r="6" fill="none" stroke="${C.yellow}" stroke-width="3"/><path d="M70 26v14M70 34h5M70 38h4" stroke="${C.yellow}" stroke-width="3"/>`,

  // 7 Транспорт — автобус у остановки
  bus: `<path d="M74 16v50" stroke="#8C7F6A" stroke-width="2.4"/><circle cx="74" cy="16" r="8" fill="${C.blue}"/>` + T(74, 19, 0, '26', C.white, 8)
    + `<rect x="6" y="30" width="58" height="30" rx="6" fill="${C.teal}"/><rect x="6" y="30" width="58" height="6" rx="3" fill="#2F6370"/>`
    + [10, 23, 36].map((x) => win(x, 38, 11, 10)).join('') + `<rect x="50" y="38" width="10" height="18" rx="1.5" fill="${C.glass}"/>`
    + `<circle cx="18" cy="61" r="5" fill="${C.dark}"/><circle cx="52" cy="61" r="5" fill="${C.dark}"/><circle cx="18" cy="61" r="2" fill="#8C8C8C"/><circle cx="52" cy="61" r="2" fill="#8C8C8C"/>`,

  // 8 У врача — апотека с зелёным крестом
  apoteka: `<rect x="14" y="20" width="56" height="46" rx="3" fill="#F2F5EF" stroke="#9DB59A" stroke-width="1.5"/>`
    + sign(42, 6, 46, 'АПОТЕКА', C.green)
    + `<rect x="20" y="28" width="18" height="18" rx="3" fill="${C.green}"/><path d="M29 31v12M23 37h12" stroke="${C.white}" stroke-width="3.4"/>`
    + `<rect x="44" y="28" width="20" height="18" rx="1.5" fill="${C.glass}"/><rect x="48" y="38" width="5" height="8" rx="1" fill="${C.white}"/><rect x="55" y="36" width="5" height="10" rx="1" fill="${C.red}"/>`
    + `<rect x="34" y="50" width="16" height="16" fill="#9DB59A"/>`,

  // 9 Документы и МУП — госучреждение с колоннами и флагом
  mup: `<path d="M68 6v24" stroke="#8C7F6A" stroke-width="1.6"/><rect x="69" y="6" width="13" height="3.4" fill="${C.red}"/><rect x="69" y="9.4" width="13" height="3.4" fill="#2F4FA0"/><rect x="69" y="12.8" width="13" height="3.4" fill="${C.white}"/>`
    + `<path d="M8 28L36 12l28 16z" fill="#8C7F6A"/><rect x="10" y="28" width="52" height="5" fill="${C.wall}" stroke="${C.line}"/>`
    + sign(36, 18, 22, 'МУП', '#2F4FA0', C.white, 7)
    + [15, 26, 42, 53].map((x) => `<rect x="${x}" y="33" width="4" height="27" fill="${C.wall}" stroke="${C.line}"/>`).join('')
    + `<rect x="31" y="42" width="10" height="18" fill="${C.dark}"/><rect x="8" y="60" width="56" height="6" fill="${C.wall}" stroke="${C.line}"/>`,

  // 10 Выходные — Ада: вода, зонтик, велосипед
  ada: `<path d="M2 56c8-4 14 4 22 0s14 4 22 0 14 4 22 0 10 2 14 0v10H2z" fill="#7DB3D8"/>`
    + `<path d="M22 22a18 10 0 0 1 36 0z" fill="${C.yellow}"/><path d="M28 22a12 10 0 0 1 12-10 12 10 0 0 1 12 10" fill="${C.red}"/><path d="M40 22v34" stroke="${C.wood}" stroke-width="2.2"/>`
    + `<circle cx="14" cy="50" r="7" fill="none" stroke="${C.wood}" stroke-width="2.2"/><circle cx="34" cy="50" r="7" fill="none" stroke="${C.wood}" stroke-width="2.2"/><path d="M14 50l7-11h9l4 11M21 39l-2-4h-3M30 39l2-4h3M21 39l4 11" stroke="${C.green}" stroke-width="2.2"/>`
    + `<circle cx="68" cy="14" r="7" fill="#FFD27A"/>`,

  // 11 Работа — офис со стеклом и портфель
  office: `<rect x="14" y="8" width="42" height="58" fill="#DCE6EE" stroke="#9FB3C8" stroke-width="1.5"/>`
    + [19, 30, 41].flatMap((x) => [14, 25, 36, 47].map((y) => win(x, y, 8, 8, '#9FC3E0'))).join('')
    + `<rect x="30" y="56" width="10" height="10" fill="${C.dark}"/>`
    + `<rect x="58" y="48" width="22" height="16" rx="2.5" fill="${C.wood}"/><path d="M64 48v-4h10v4" stroke="${C.wood}" stroke-width="2"/><path d="M58 55h22" stroke="#6E5233" stroke-width="1.4"/><rect x="67" y="53" width="4" height="4" fill="${C.yellow}"/>`,

  // 12 Планы — календарь с отмеченной датой и шарики
  calendar: `<rect x="10" y="14" width="46" height="50" rx="4" fill="${C.white}" stroke="${C.line}" stroke-width="1.5"/><path d="M10 18a4 4 0 0 1 4-4h38a4 4 0 0 1 4 4v8H10z" fill="${C.red}"/>`
    + `<path d="M20 10v8M46 10v8" stroke="${C.dark}" stroke-width="2.4"/>`
    + [0, 1, 2, 3].flatMap((r) => [0, 1, 2, 3, 4].map((c) => `<rect x="${14 + c * 8}" y="${31 + r * 8}" width="5" height="5" rx="1" fill="${r === 2 && c === 3 ? C.blue : '#E5DCCB'}"/>`)).join('')
    + `<circle cx="40.5" cy="49.5" r="5.5" fill="none" stroke="${C.blue}" stroke-width="1.6"/>`
    + `<ellipse cx="68" cy="18" rx="7" ry="9" fill="${C.blue}"/><ellipse cx="76" cy="28" rx="6" ry="8" fill="${C.yellow}"/><path d="M68 27c-2 10 2 20 0 36M76 36c-2 8 0 18-4 27" stroke="#8C7F6A" stroke-width="1"/>`,
  // 13 Погода — солнце за тучей, дождь и зонтик
  weather: `<circle cx="30" cy="20" r="11" fill="#FFD27A"/>` + [0, 45, 90, 135, 180, 225, 270, 315].map((a) => { const r = (a * Math.PI) / 180; return `<path d="M${30 + Math.cos(r) * 14} ${20 + Math.sin(r) * 14}L${30 + Math.cos(r) * 18} ${20 + Math.sin(r) * 18}" stroke="#E0A526" stroke-width="2"/>`; }).join('')
    + `<path d="M28 40a10 10 0 0 1 9-13 13 13 0 0 1 25 3 9 9 0 0 1 1 18H33a8 8 0 0 1-5-8z" fill="#E4EAF0" stroke="#9FB3C8" stroke-width="1.5"/>`
    + [38, 47, 56].map((x) => `<path d="M${x} 52l-2 5M${x + 3} 58l-2 5" stroke="${C.blue}" stroke-width="2"/>`).join('')
    + `<path d="M6 54a12 8 0 0 1 24 0z" fill="${C.red}"/><path d="M18 54v10c0 2-3 2-3 0" stroke="${C.dark}" stroke-width="1.8"/>`,

  // 14 Праздники и слава — стол со свечой, колачем и подарком
  slava: `<rect x="8" y="44" width="56" height="5" rx="2" fill="${C.wood}"/><path d="M14 49v17M58 49v17" stroke="${C.wood}" stroke-width="3"/>`
    + `<rect x="8" y="40" width="56" height="6" fill="${C.white}" stroke="${C.line}"/>`
    + `<ellipse cx="26" cy="36" rx="11" ry="6" fill="#D9A55C"/><path d="M19 35h14M26 31v9" stroke="#A9743A" stroke-width="1.3"/>`
    + `<rect x="44" y="20" width="4" height="18" rx="1" fill="#F4E3B4"/><path d="M46 12c3 3 2 6 0 7-2-1-3-4 0-7z" fill="${C.yellow}"/>`
    + `<path d="M55 40v-9l2-3v-6h3v6l2 3v9z" fill="#7A2233"/><rect x="56" y="32" width="6" height="4" fill="${C.cream}"/>`
    + `<rect x="64" y="46" width="18" height="18" rx="2" fill="${C.blue}"/><rect x="71" y="46" width="4" height="18" fill="${C.yellow}"/><rect x="64" y="53" width="18" height="4" fill="${C.yellow}"/><path d="M73 46c-4-6-9-3-4 0M73 46c4-6 9-3 4 0" stroke="${C.yellow}" stroke-width="2"/>`,

  // 15 Банк — здание банка с вывеской и банкоматом
  bank: `<path d="M10 24L38 8l28 16z" fill="${C.teal}"/>` + sign(38, 25, 34, 'БАНКА', C.teal)
    + `<rect x="12" y="36" width="52" height="30" fill="${C.wall}" stroke="${C.line}" stroke-width="1.5"/>`
    + `<rect x="18" y="42" width="14" height="12" rx="1" fill="${C.glass}"/><rect x="34" y="46" width="10" height="20" fill="${C.dark}"/>`
    + `<rect x="48" y="42" width="12" height="20" rx="2" fill="#5C6B7A"/><rect x="50" y="45" width="8" height="6" rx="1" fill="#9FE0C0"/><rect x="51" y="54" width="6" height="2" fill="${C.dark}"/>`
    + `<circle cx="74" cy="54" r="8" fill="${C.yellow}"/>` + T(74, 57.6, 0, '€', '#8C5A22', 10),

  // 16 Дети и школа — школа с колоколом и рюкзак
  school: `<path d="M8 30L34 14l26 16z" fill="${C.red}"/><rect x="30" y="4" width="8" height="10" fill="${C.wall}" stroke="${C.line}"/><path d="M34 7v4" stroke="${C.yellow}" stroke-width="2.4"/>`
    + `<rect x="12" y="30" width="44" height="36" fill="${C.cream}" stroke="${C.line}" stroke-width="1.5"/>` + sign(34, 33, 34, 'ШКОЛА', C.green, C.white, 7)
    + win(17, 48) + win(43, 48) + `<rect x="29" y="50" width="10" height="16" fill="${C.wood}"/>`
    + `<rect x="62" y="44" width="18" height="22" rx="5" fill="${C.blue}"/><rect x="65" y="52" width="12" height="9" rx="2" fill="#5A8BEA"/><path d="M66 44c0-6 10-6 10 0" stroke="${C.blue}" stroke-width="2"/>`,
};
