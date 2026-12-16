// Живые посты ленты: курс евра (НБС, через kurs.resenje.org) и погода в Белграде (open-meteo).
// Считаются раз в день и хранятся в Durable Object.

const num = (x, d = 2) => x.toFixed(d).replace('.', ',');

const WEATHER = [
  [[0], 'ведро и сунчано', 'ясно и солнечно'],
  [[1, 2], 'променљиво облачно', 'переменная облачность'],
  [[3], 'облачно', 'облачно'],
  [[45, 48], 'магла', 'туман'],
  [[51, 53, 55, 56, 57], 'росуља — ситна киша', 'морось'],
  [[61, 63, 65, 66, 67, 80, 81, 82], 'киша', 'дождь'],
  [[71, 73, 75, 77, 85, 86], 'снег', 'снег'],
  [[95, 96, 99], 'грмљавина', 'гроза'],
];

async function kursPost(day) {
  const r = await fetch('https://kurs.resenje.org/api/v1/currencies/eur/rates/today', { headers: { Accept: 'application/json' } });
  if (!r.ok) return null;
  const d = await r.json();
  const x = Number(d.exchange_middle || d.middle);
  if (!x || x < 50 || x > 300) return null;
  const hundred = Math.round(x * 100);
  return {
    id: `kurs-${day}`, kind: 'kurs', level: 'A1', title: 'Курс евра данас',
    lines: [
      { sr: `Данас је један евро ${num(x)} динара.`, ru: `Сегодня один евро стоит ${num(x)} динара.` },
      { sr: `Сто евра је око ${hundred.toLocaleString('de-DE')} динара.`, ru: `Сто евро — это около ${hundred.toLocaleString('ru-RU')} динаров.` },
      { sr: 'Ово је средњи курс Народне банке Србије.', ru: 'Это средний курс Народного банка Сербии.' },
    ],
    gloss: { 'курс': 'курс', 'евра': 'евро (род. п.)', 'данас': 'сегодня', 'евро': 'евро', 'динара': 'динаров', 'сто': 'сто', 'око': 'около', 'средњи': 'средний', 'народне': 'Народного', 'банке': 'банка' },
    q: { q: 'Сколько динаров стоит один евро сегодня?', options: [`${num(x)}`, `${num(x + 7.3)}`, `${num(x - 9.1)}`] },
  };
}

async function weatherPost(day) {
  const r = await fetch('https://api.open-meteo.com/v1/forecast?latitude=44.8125&longitude=20.4612&daily=temperature_2m_max,temperature_2m_min,weather_code&timezone=Europe%2FBelgrade&forecast_days=1');
  if (!r.ok) return null;
  const d = await r.json();
  const max = Math.round(d.daily?.temperature_2m_max?.[0]); const min = Math.round(d.daily?.temperature_2m_min?.[0]);
  const code = d.daily?.weather_code?.[0];
  if (!Number.isFinite(max) || !Number.isFinite(min)) return null;
  const w = WEATHER.find(([c]) => c.includes(code)) || WEATHER[2];
  const deg = (n) => { const a = Math.abs(n) % 100, b = a % 10; return a > 10 && a < 20 ? 'степени' : b === 1 ? 'степен' : b >= 2 && b <= 4 ? 'степена' : 'степени'; };
  const tip = /киша|росуља|грмљавина/.test(w[1]) ? ['Понеси кишобран!', 'Возьми зонт!']
    : w[1] === 'снег' ? ['Обуј топле ципеле!', 'Надень тёплую обувь!']
    : max >= 30 ? ['Пиј доста воде и чувај се сунца!', 'Пей много воды и берегись солнца!']
    : max <= 3 ? ['Обуци се топло!', 'Оденься тепло!']
    : ['Леп дан за шетњу!', 'Хороший день для прогулки!'];
  return {
    id: `vreme-${day}`, kind: 'vreme', level: 'A1', title: 'Време у Београду',
    lines: [
      { sr: `Данас је од ${min} до ${max} ${deg(max)}.`, ru: `Сегодня от ${min} до ${max} градусов.` },
      { sr: `Напољу: ${w[1]}.`, ru: `На улице: ${w[2]}.` },
      { sr: tip[0], ru: tip[1] },
    ],
    gloss: { 'време': 'погода; время', 'данас': 'сегодня', 'степени': 'градусов', 'степена': 'градуса', 'степен': 'градус', 'напољу': 'на улице, снаружи', 'ведро': 'ясно', 'сунчано': 'солнечно', 'променљиво': 'переменно', 'облачно': 'облачно', 'магла': 'туман', 'росуља': 'морось', 'ситна': 'мелкий', 'киша': 'дождь', 'снег': 'снег', 'грмљавина': 'гроза', 'понеси': 'возьми с собой', 'кишобран': 'зонт', 'обуј': 'обуй', 'топле': 'тёплые', 'ципеле': 'ботинки', 'пиј': 'пей', 'доста': 'достаточно, много', 'воде': 'воды', 'чувај': 'береги', 'сунца': 'солнца', 'обуци': 'оденься', 'топло': 'тепло', 'леп': 'хороший, красивый', 'шетњу': 'прогулки' },
    q: { q: 'Какая сегодня максимальная температура?', options: [`${max}°`, `${max + 6}°`, `${max - 7}°`] },
  };
}

export async function livePosts(day) {
  const res = await Promise.allSettled([kursPost(day), weatherPost(day)]);
  return res.map((x) => (x.status === 'fulfilled' ? x.value : null)).filter(Boolean);
}
