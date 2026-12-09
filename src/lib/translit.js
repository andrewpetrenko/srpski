const MAP = {
  а: 'a', б: 'b', в: 'v', г: 'g', д: 'd', ђ: 'đ', е: 'e', ж: 'ž', з: 'z', и: 'i', ј: 'j',
  к: 'k', л: 'l', љ: 'lj', м: 'm', н: 'n', њ: 'nj', о: 'o', п: 'p', р: 'r', с: 's', т: 't',
  ћ: 'ć', у: 'u', ф: 'f', х: 'h', ц: 'c', ч: 'č', џ: 'dž', ш: 'š',
};

const isUpper = (c) => !!c && c !== c.toLowerCase() && c === c.toUpperCase();

/** Сербская кириллица → гаевица. Латинские символы и прочее остаются как есть. */
export function toLatin(s) {
  if (!s) return '';
  let out = '';
  for (let i = 0; i < s.length; i++) {
    const ch = s[i];
    const lower = ch.toLowerCase();
    const m = MAP[lower];
    if (m === undefined) { out += ch; continue; }
    if (ch === lower) { out += m; continue; }
    if (m.length === 1) { out += m.toUpperCase(); continue; }
    // Љ, Њ, Џ: «LJUBAV» в капсе, «Ljubav» в начале слова
    const allCaps = isUpper(s[i + 1]) || (isUpper(s[i - 1]) && !/[a-zа-я]/i.test(s[i + 1] || ''));
    out += allCaps ? m.toUpperCase() : m[0].toUpperCase() + m.slice(1);
  }
  return out;
}

/** Латинский эквивалент одной кириллической буквы (для посимвольной подсветки). */
export const latinOf = (ch) => {
  const m = MAP[ch.toLowerCase()];
  return m === undefined ? ch : m;
};

export const render = (s, script) => (script === 'lat' ? toLatin(s) : s);
