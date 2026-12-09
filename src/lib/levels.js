// Уровни владения языком по шкале CEFR — информационный слой поверх курса.
// Уровень засчитывается, только когда сдан экзамен: контрольная точка в конце диапазона уроков
// (засчитывается от 80% верных ответов). Пройденные уроки открывают экзамен, но сами уровень не дают.

export const LEVELS = [
  {
    id: 'A1.1', district: 'Врачар', from: 0, to: 2, name: 'Первые шаги',
    can: [
      'Читаю обе азбуки: вывески, таблички, ценники',
      'Здороваюсь, представляюсь, оформляю белый картон',
      'Спрашиваю дорогу и что открыто, покупаю на пијаце',
    ],
  },
  {
    id: 'A1.2', district: 'Дорћол', from: 3, to: 6, name: 'Быт без переводчика',
    can: [
      'Рассказываю о своём дне, называю время',
      'Покупаю в магазине, понимаю цены, расплачиваюсь',
      'Заказываю в кафе и прошу счёт',
      'Объясняю газде, что сломалось, понимаю объявление об аренде',
    ],
  },
  {
    id: 'A2.1', district: 'Звездара', from: 7, to: 12, name: 'Справляюсь сам',
    can: [
      'Езжу на автобусе и такси, покупаю билеты',
      'Объясняю врачу, что болит, понимаю аптекаря',
      'Подаю документы в МУП и понимаю, чего не хватает',
      'Рассказываю, что делал, и договариваюсь о планах',
    ],
  },
  {
    id: 'A2.2', district: 'Земун', from: 13, to: 20, name: 'Своя жизнь в Сербии',
    can: [
      'Решаю вопросы в банке, детском саду и школе',
      'Поздравляю с праздниками и славой, хожу в гости',
      'Звоню в службы, планирую поездки по стране',
      'Поддерживаю разговор в кафане на простые темы',
    ],
  },
  {
    id: 'B1.1', district: 'Нови Београд', from: 21, to: 26, name: 'Говорю своё мнение',
    can: [
      'Высказываю мнение, соглашаюсь и вежливо спорю',
      'Прошу и советую: «могли бисте…», «да сам на твом месту…»',
      'Понимаю главное в новостях и коротких статьях',
      'Пишу жалобу или заявление на возврат',
    ],
  },
  {
    id: 'B1.2', district: 'Савамала', from: 27, to: 32, name: 'Свободно в повседневности',
    can: [
      'Обсуждаю договор, отпуск и условия работы',
      'Говорю с бухгалтером и в налоговой о своих делах',
      'Связно рассказываю историю и пересказываю услышанное',
      'Понимаю разговорную речь и шутки',
    ],
  },
];

export const examId = (lv) => `l${lv.to}:check`;
const passed = (st, lv) => !!st.units[examId(lv)]?.done;

// Средний темп: занятий в день за последние 14 дней
// (если человек занимается меньше двух недель — считаем с первого активного дня, но не меньше чем за 3 дня)
function pace(st) {
  let n = 0; let first = -1;
  for (let i = 0; i < 14; i++) {
    const d = new Date(Date.now() - i * 864e5);
    const k = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    const x = st.activity[k]?.sessions || 0;
    n += x; if (x) first = i;
  }
  return first < 0 ? 0 : n / Math.max(3, first + 1);
}

export function levelState(st, course) {
  // текущий уровень — последний подряд сданный экзамен
  let cur = -1;
  for (let i = 0; i < LEVELS.length; i++) { if (passed(st, LEVELS[i])) cur = i; else break; }
  const target = LEVELS[cur + 1] || null;
  const built = course.lessons.filter((x) => x.lesson.number >= 1);
  const avg = built.length ? Math.round(built.reduce((a, x) => a + x.units.length, 0) / built.length) : 16;

  let remaining = 0; let missing = 0; let exam = null;
  if (target) {
    for (let n = target.from; n <= target.to; n++) {
      const l = course.lessons.find((x) => x.lesson.number === n);
      if (l) remaining += l.units.filter((u) => !st.units[u.id]?.done).length;
      else { remaining += avg; missing += 1; }
    }
    exam = course.flat.find((u) => u.id === examId(target)) || null;
  }
  const p = pace(st);
  const days = target && p >= 0.3 ? Math.ceil(remaining / p) : null;
  const examReady = !!exam && remaining <= 1; // остался только сам экзамен
  return { cur, current: LEVELS[cur] || null, target, remaining, missing, days, pace: p, exam, examReady };
}

// Какой уровень даёт сдача этого юнита (для поздравления в итогах занятия)
export const levelForExam = (unitId) => LEVELS.find((lv) => examId(lv) === unitId) || null;
