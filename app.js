'use strict';

/* ===================== Константы ===================== */
const STORE_KEY = 'ogonek:v1';
const SCHEMA = 1;
const HEAT_WEEKS = 16;
const FREEZE_MAX = 2;          // заморозок одновременно, как в Duolingo
const FREEZE_EVERY = 7;        // +1 заморозка за каждые 7 дней серии
const BACKUP_REMIND_DAYS = 7;
const PACE_MIN_DAYS = 3;       // темп цели показываем, когда записей хотя бы за 3 дня

const DEFAULT_CATS = [
  { id: 'earned', title: 'Заработано', sign: 1, icon: 'trending-up' },
  { id: 'spent', title: 'Потрачено', sign: -1, icon: 'bag' },
  { id: 'debts', title: 'Долги', sign: -1, icon: 'card' },
  { id: 'invest', title: 'Инвестиции', sign: 1, icon: 'gem' },
];
const CAT_ICONS = ['trending-up', 'trending-down', 'bag', 'card', 'gem', 'wallet'];
// Значки привычек — пиксельные из PIX_ICONS (эмодзи цветные и круглые, пиксельный шрифт их не рисует)
const HABIT_ICONS = ['check', 'book', 'drop', 'dumbbell', 'moon', 'heart', 'star', 'coffee', 'pencil', 'eye', 'target', 'chart'];
// Привычки, созданные до пиксельного дизайна, хранили эмодзи — подбираем похожий значок
const EMOJI_TO_ICON = { '📖': 'book', '💧': 'drop', '🏃': 'heart', '🧘': 'moon', '💪': 'dumbbell', '🥗': 'heart', '😴': 'moon', '✍️': 'pencil', '🧠': 'eye', '🚭': 'check', '💊': 'heart', '🎯': 'target' };
const TAB_TITLES = { today: 'Сегодня', money: 'Капитал', goals: 'Цели', stats: 'Статистика' };
const SIGN_TEXT = { 1: '+ к капиталу', '-1': '− из капитала', 0: 'не входит в итог' };

const MONTHS = ['января', 'февраля', 'марта', 'апреля', 'мая', 'июня', 'июля', 'августа', 'сентября', 'октября', 'ноября', 'декабря'];
const MONTHS_NOM = ['январь', 'февраль', 'март', 'апрель', 'май', 'июнь', 'июль', 'август', 'сентябрь', 'октябрь', 'ноябрь', 'декабрь'];
const MONTHS_SHORT = ['янв','фев', 'мар', 'апр', 'мая', 'июн', 'июл', 'авг', 'сен', 'окт', 'ноя', 'дек'];
// В пиксельном шрифте Terminus нет знака ₽ — по умолчанию пишем словом
const DEFAULT_CURRENCY = 'руб';
const WD = ['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Вс'];

/* ===================== Мелкие помощники ===================== */
const $ = (sel, root = document) => root.querySelector(sel);
const pad = n => String(n).padStart(2, '0');
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const icon = (name, cls = '') => `<svg class="ico ${cls}" aria-hidden="true"><use href="#i-${name}"/></svg>`;
const pad3 = n => String(n).padStart(3, '0');

/* ===================== Пиксельная графика ===================== */
// Карта «#» → SVG-путь: подряд идущие пиксели строки — одним прямоугольником
function pixPath(rows, ox = 0, oy = 0) {
  let d = '';
  rows.forEach((row, y) => {
    for (let x = 0; x < row.length; x++) {
      if (row[x] !== '#') continue;
      let len = 1;
      while (row[x + len] === '#') len++;
      d += `M${ox + x} ${oy + y}h${len}v1h-${len}z`;
      x += len - 1;
    }
  });
  return d;
}

// Значки 8×8 — свои, вместо Lucide (у него круги и скругления). Ключи совпадают со старыми: CAT_ICONS хранятся в данных
const PIX_ICONS = {
  brain: ['..####..', '.#.#..#.', '#.#.##.#', '#..#..##', '##.#.#.#', '.#..##.#', '..####..', '...##...'],
  eye: ['........', '..####..','.#....#.', '#..##..#', '#..##..#', '.#....#.', '..####..', '........'],
  wallet: ['.######.', '#......#', '########', '#......#', '#...####', '#...#..#', '#...####', '########'],
  target: ['########', '#......#', '#.####.#', '#.####.#', '#.####.#', '#.####.#', '#......#', '########'],
  chart: ['#.......', '#.....#.', '#.....#.', '#...#.#.', '#...#.#.', '#.#.#.#.', '#.#.#.#.', '########'],
  plus: ['........', '...##...', '...##...', '.######.', '.######.', '...##...', '...##...', '........'],
  minus: ['........', '........', '........', '.######.', '.######.', '........', '........', '........'],
  x: ['#......#', '.#....#.', '..#..#..', '...##...', '...##...', '..#..#..', '.#....#.', '#......#'],
  check: ['........', '.......#', '......##', '#....##.', '##..##..', '.####...', '..##....', '........'],
  trash: ['..####..', '########', '.#....#.', '.#.##.#.', '.#.##.#.', '.#.##.#.', '.#....#.', '..####..'],
  pencil: ['......##', '.....###', '....###.', '...###..', '..###...', '.###....', '##......', '###.....'],
  download: ['...##...', '...##...', '...##...', '.######.', '..####..', '...##...', '#......#', '########'],
  upload: ['...##...', '..####..', '.######.', '...##...', '...##...', '...##...', '#......#', '########'],
  undo: ['..#.....', '.##.....', '#######.', '.##....#', '..#....#', '.......#', '..######', '........'],
  trophy: ['########', '#.####.#', '#.####.#', '.######.', '..####..', '...##...', '..####..', '.######.'],
  clock: ['########', '#......#', '#..#...#', '#..#...#', '#..###.#', '#......#', '#......#', '########'],
  'calendar-check': ['.#....#.', '########', '#......#', '#.....##', '#.#..#.#', '#..##..#', '#......#', '########'],
  'trending-up': ['....####', '......##', '.....#.#', '#...#...', '.#.#....', '..#.....', '........', '........'],
  'trending-down': ['........', '........', '..#.....', '.#.#....', '#...#...', '.....#.#', '......##', '....####'],
  bag: ['..####..', '.#....#.', '########', '#......#', '#......#', '#......#', '#......#', '########'],
  card: ['........', '########', '#......#', '########', '#......#', '#.##...#', '########', '........'],
  gem: ['.######.', '#.#..#.#', '########', '.#....#.', '..#..#..', '...##...', '........', '........'],
  book: ['........', '###..###', '#..##..#', '#..##..#', '#..##..#', '#..##..#', '###..###', '...##...'],
  drop: ['...##...', '...##...', '..####..', '.######.', '########', '##.#####', '.######.', '..####..'],
  dumbbell: ['........', '##....##', '##....##', '########', '########', '##....##', '##....##', '........'],
  moon: ['..####..', '.###....', '###.....', '###.....', '###.....', '###.....', '.###....', '..####..'],
  heart: ['.##..##.', '########', '########', '########', '.######.', '..####..', '...##...', '........'],
  star: ['...##...', '...##...', '########', '.######.', '..####..', '.##..##.', '##....##', '........'],
  coffee: ['.#.#.#..', '........', '######..', '#....###', '#....#.#', '#....###', '######..', '.####...'],
  'chevron-left':['....##..', '...##...', '..##....', '.##.....', '.##.....', '..##....', '...##...', '....##..'],
  'chevron-right': ['..##....', '...##...', '....##..', '.....##.', '.....##.', '....##..', '...##...', '..##....'],
};
document.querySelector('.sprite').insertAdjacentHTML('beforeend', Object.entries(PIX_ICONS)
  .map(([name, rows]) => `<symbol id="i-${name}" viewBox="0 0 8 8"><path d="${pixPath(rows)}"/></symbol>`).join(''));

// Логотип: свой блочный пиксельный шрифт 7×8 со срезанными углами — в духе заголовка «ENTER THE _VOID»
// из референса (тот шрифт — заказной/платный, поэтому свой). «_» — толстое подчёркивание, как в референсе
const PIX_FONT = {
  B: ['######.', '##...##', '##...##', '######.', '##...##', '##...##', '##...##', '######.'],
  R: ['######.', '##...##', '##...##', '######.', '##.##..', '##..##.', '##...##', '##...##'],
  A: ['.#####.', '##...##', '##...##', '##...##', '#######', '##...##', '##...##', '##...##'],
  I: ['#######', '..###..', '..###..', '..###..', '..###..', '..###..', '..###..', '#######'],
  N: ['##...##', '###..##', '####.##', '##.####', '##..###', '##...##', '##...##', '##...##'],
  T: ['#######', '#######', '..###..', '..###..', '..###..', '..###..', '..###..', '..###..'],
  C: ['.######', '##.....', '##.....', '##.....', '##.....', '##.....', '##.....', '.######'],
  K: ['##...##', '##..##.', '##.##..', '####...', '####...', '##.##..', '##..##.', '##...##'],
  E: ['#######', '##.....', '##.....', '######.', '##.....', '##.....', '##.....', '#######'],
  _: ['.......', '.......', '.......', '.......', '.......', '.......', '#######', '#######'],
};
function pixelLogo(lines) {
  let d = '', width = 0;
  lines.forEach((line, row) => {
    let x = 0;
    for (const ch of line) { d += pixPath(PIX_FONT[ch], x, row * 10); x += 8; }
    width = Math.max(width, x - 1);
  });
  const h = lines.length * 10 - 2;
  return `<svg class="logo" viewBox="0 0 ${width} ${h}" role="img" aria-label="${lines.join(' ').replace('_', '')}" shape-rendering="crispEdges"><path d="${d}"/></svg>`;
}

/* Крупные числа — свой пиксельный шрифт 5×7 в SVG. У Terminus ноль перечёркнут, и на 32px черта
   выглядела как скол («000»). Масштаб целый: ×4 = 28px высотой, ×3 — для узких плиток */
const NUM_FONT = {
  0: ['.###.', '#...#', '#...#', '#...#', '#...#', '#...#', '.###.'],
  1: ['..#..', '.##..', '..#..', '..#..', '..#..', '..#..', '.###.'],
  2: ['.###.', '#...#', '....#', '...#.', '..#..', '.#...', '#####'],
  3: ['####.', '....#', '....#', '.###.', '....#', '....#', '####.'],
  4: ['...#.', '..##.', '.#.#.', '#..#.', '#####', '...#.', '...#.'],
  5: ['#####', '#....', '####.', '....#', '....#', '#...#', '.###.'],
  6: ['.###.', '#....', '#....', '####.', '#...#', '#...#', '.###.'],
  7: ['#####', '....#', '...#.', '..#..', '.#...', '.#...', '.#...'],
  8: ['.###.', '#...#', '#...#', '.###.', '#...#', '#...#', '.###.'],
  9: ['.###.', '#...#', '#...#', '.####', '....#', '....#', '.###.'],
  '-': ['....', '....', '....', '####', '....', '....', '....'],
  '+': ['.....', '..#..', '..#..', '#####', '..#..', '..#..', '.....'],
  ',': ['..', '..', '..', '..', '..', '.#', '#.'],
  '.': ['.', '.', '.', '.', '.', '.', '#'],
  ':': ['.', '#', '.', '.', '.', '#', '.'],
  '%': ['##..#', '##..#', '...#.', '..#..', '.#...', '#..##', '#..##'],
  ' ': ['..', '..', '..', '..', '..', '..', '..'],
  D: ['####.', '#...#', '#...#', '#...#', '#...#', '#...#', '####.'],
  A: ['.###.', '#...#', '#...#', '#####', '#...#', '#...#', '#...#'],
  Y: ['#...#', '#...#', '.#.#.', '..#..', '..#..', '..#..', '..#..'],
};
// Ширина в клетках — чтобы выбрать масштаб, если число не влезает
const numCols = text => [...text.replace(/[−—]/g, '-')].reduce((w, ch) => w + (NUM_FONT[ch] ? NUM_FONT[ch][0].length + 1 : 0), -1);
function big(text, scale = 4) {
  const t = String(text).replace(/[−—]/g, '-');
  let x = 0, d = '';
  for (const ch of t) {
    const g = NUM_FONT[ch];
    if (!g) continue;
    d += pixPath(g, x);
    x += g[0].length + 1;
  }
  const w = Math.max(1, x - 1);
  return `<svg class="pxnum" viewBox="0 0 ${w} 7" width="${w * scale}" height="${7 * scale}" shape-rendering="crispEdges" role="img" aria-label="${esc(text)}"><path d="${d}"/></svg>`;
}

/* Мозг — готовая лента images/brain.png (tools/brain.py): 24 кадра оборота + тусклый кадр «не отмечено».
   Задержка анимации — от общих часов страницы: перерисовка (innerHTML) не сбрасывает оборот на начало */
const BRAIN_SPIN_S = 7.2; // = длительность brain-spin в style.css
// Отрицательная задержка от общих часов: анимация после перерисовки продолжается с той же фазы
const phase = period => `animation-delay:-${((performance.now() / 1000) % period).toFixed(2)}s`;
const brainHtml = (done, id = '') => `<div class="brain ${done ? 'is-done' : ''}" ${id ? `id="${id}"` : ''} aria-hidden="true"${done ? ` style="${phase(BRAIN_SPIN_S)}"` : ''}></div>`;

/* Кольцо-отсчёт до новых суток вокруг мозга: 48 радиальных полосок по 30 минут, 0 — сверху, по часовой.
   Горят оставшиеся, текущая мигает. Пиксели полосок считаются для четверти круга и зеркалятся —
   иначе растеризация дала бы разные полоски на диагоналях. Сетка 128×128, на экране ×2 = 256px. */
const RING_N = 48;
const RING_PATHS = (() => {
  const C = 63.5, R0 = 54, R1 = 62, q = RING_N / 4;
  const ticks = Array.from({ length: RING_N }, () => new Set());
  for (let i = 0; i < q; i++) {                       // правая верхняя четверть
    const a = -Math.PI / 2 + (i + .5) * 2 * Math.PI / RING_N;
    const cos = Math.cos(a), sin = Math.sin(a);
    for (let r = R0; r <= R1; r += .25) {
      for (const w of [-.5, .5]) {                    // толщина 2 клетки — смещение поперёк луча
        const x = Math.floor(C + r * cos - w * sin), y = Math.floor(C + r * sin + w * cos);
        ticks[i].add(`${x},${y}`);                    // и зеркала: слева, снизу, слева снизу
        ticks[RING_N - 1 - i].add(`${127 - x},${y}`);
        ticks[2 * q - 1 - i].add(`${x},${127 - y}`);
        ticks[2 * q + i].add(`${127 - x},${127 - y}`);
      }
    }
  }
  return ticks.map(cells => [...cells].map(s => { const [x, y] = s.split(','); return `M${x} ${y}h1v1h-1z`; }).join(''));
})();
const ringHtml = () => `<svg class="ring" viewBox="0 0 128 128" shape-rendering="crispEdges" aria-hidden="true"><path class="disc" d="${DISC_PATH}"/>${RING_PATHS.map(d => `<path d="${d}"/>`).join('')}</svg>`;

/* Бегущие строки кода вокруг кольца: 16 строк по 16px, чётные едут влево, нечётные вправо.
   Шаг ровно 1px (steps по ширине) — пиксельный шрифт не размывается. Фрагменты выдуманные */
const CODE_BITS = [
  'while(alive){ think(); }', 'mov eax,[ebp+8]', '0x3F 0xA2 0x00 0xFF', 'const brain = new Cortex(0x7F);',
  'if (streak > 0) survive();', 'def neuron(x): return max(0, x)', 'SELECT day FROM log WHERE done=1;',
  'jmp 0x0040_1F2C', 'for (i=0;i<n;i++) sync(i);', 'git commit -m "day++"', 'xor ecx, ecx', 'await focus.load();',
  '>> 11010110 00101101', 'push rbp ; save', 'synapse.fire(0.83)', 'return habits.filter(ok);', '[ OK ] mounted /mind',
  'sudo rm -rf /doubt', 'int 0x80', 'memory[0x2A] = dream;', 'cogito ergo sum', 'kill -9 procrastination',
  'λx.x(x)', 'cmp al, 0x1B', 'let money = earn - spend;', 'echo $GOAL >> /dev/brain', 'ping 127.0.0.1 -t',
];
// Строки собираются один раз при загрузке. Копия ≥ 60 символов (шире карточки), строка = две копии подряд —
// сдвиг ровно на одну копию даёт бесшовный цикл. Шаг — ровно один символ (8px): «бежит» посимвольно, как в терминале
const CODE_ROWS = Array.from({ length: 16 }, (_, r) => {
  let seed = (r + 1) * 2654435761 >>> 0;
  const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
  let text = '';
  while (text.length < 60) text += CODE_BITS[Math.floor(rnd() * CODE_BITS.length)] + ' '.repeat(2 + Math.floor(rnd() * 5));
  const chars = text.length;
  return { html: esc(text + text), chars, dur: +(chars * 8 / (22 + rnd() * 30)).toFixed(1), dir: r % 2 ? 'r' : 'l', hi: rnd() < .3 };
});
function codeRainHtml() {
  const now = performance.now() / 1000;
  return `<div class="code-rain" aria-hidden="true">${CODE_ROWS.map(c =>
    `<div class="code-row ${c.dir}${c.hi ? ' hi' : ''}" style="--d:-${c.chars * 8}px;--t:${c.dur}s;--n:${c.chars};animation-delay:-${(now % c.dur).toFixed(2)}s">${c.html}</div>`).join('')}</div>`;
}
// Пиксельный диск цвета фона под кольцом: прячет код внутри круга ступенчатым краем (не сглаженной маской)
const DISC_PATH = pixPath(Array.from({ length: 128 }, (_, y) =>
  Array.from({ length: 128 }, (_, x) => ((x - 63.5) ** 2 + (y - 63.5) ** 2 <= 63.5 ** 2 ? '#' : '.')).join('')));

function dayLeft() {
  const now = new Date();
  const start = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const end = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1); // не 24 ч: при переводе часов сутки 23/25 ч
  return { left: end - now, total: end - start };
}
// Раз в секунду: текст таймера; полоски переключаются, только когда сменилась текущая
function tickRing() {
  const ring = document.querySelector('#tabToday .ring');
  const cd = document.getElementById('countdown');
  if (!ring || !cd) return;
  const { left, total } = dayLeft();
  const s = Math.floor(left / 1000);
  cd.textContent = `${pad(Math.floor(s / 3600))}:${pad(Math.floor(s / 60) % 60)}:${pad(s % 60)}`;
  const cur = Math.min(RING_N - 1, Math.floor((1 - left / total) * RING_N));
  const urgent = left < 2 * 3600e3 && lastStatus !== 'done'; // статус из последнего render(), без пересчёта серии раз в секунду
  ring.classList.toggle('is-urgent', urgent);
  document.getElementById('countdownWarn').hidden = !urgent;
  if (ring.dataset.cur === String(cur)) return;
  ring.dataset.cur = cur;
  ring.querySelectorAll('path:not(.disc)').forEach((p, i) => {
    p.setAttribute('class', i < cur ? 'off' : i === cur ? 'cur' : 'on');
    p.style.cssText = i === cur ? phase(1) : '';
  });
}
setInterval(() => { if (!document.hidden && currentTab === 'today') tickRing(); }, 1000);

function plural(n, one, few, many) {
  const a = Math.abs(n) % 100, b = a % 10;
  if (a > 10 && a < 20) return many;
  if (b > 1 && b < 5) return few;
  if (b === 1) return one;
  return many;
}
const days = n => `${n} ${plural(n, 'день', 'дня', 'дней')}`;

/* ===================== Даты =====================
   День — локальная дата устройства строкой YYYY-MM-DD, хранится в каждой записи.
   toISOString() не использовать: это UTC, ночные отметки уехали бы во вчера. */
function today() { return dayKey(new Date()); }
function dayKey(d) { return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; }
function parseDay(k) { const [y, m, d] = k.split('-').map(Number); return new Date(y, m - 1, d); }
function addDays(k, n) { const d = parseDay(k); d.setDate(d.getDate() + n); return dayKey(d); }
function diffDays(a, b) { return Math.round((parseDay(b) - parseDay(a)) / 864e5); }
function weekday(k) { return (parseDay(k).getDay() + 6) % 7; }
function fmtDay(k, withYear = false) {
  const d = parseDay(k);
  return `${d.getDate()} ${MONTHS_SHORT[d.getMonth()]}${withYear ? ' ' + d.getFullYear() : ''}`;
}
function relDay(k) {
  const n = diffDays(k, today());
  if (n === 0) return 'сегодня';
  if (n === 1) return 'вчера';
  return fmtDay(k, parseDay(k).getFullYear() !== new Date().getFullYear());
}
function fmtTime(t) { const d = new Date(t); return `${pad(d.getHours())}:${pad(d.getMinutes())}`; }
const isDay = k => typeof k === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(k);

/* ===================== Деньги (копейки целыми) ===================== */
function parseMoney(s, allowNeg = false) {
  const v = String(s).replace(/[\s  ]/g, '').replace(',', '.').replace('−', '-');
  if (!(allowNeg ? /^-?\d+(\.\d{0,2})?$/ : /^\d+(\.\d{0,2})?$/).test(v)) return null;
  const kop = Math.round(parseFloat(v) * 100);
  return Math.abs(kop) <= 1e15 ? kop : null;
}
const nf = new Intl.NumberFormat('ru-RU', { maximumFractionDigits: 2 });
const spaces = s => s.replace(/[  ]/g, ' ');
function fmtMoney(kop, { sign = false } = {}) {
  const s = spaces(nf.format(Math.abs(kop) / 100));
  const pre = kop < 0 ? '−' : sign && kop > 0 ? '+' : '';
  return `${pre}${s} ${S.settings.currency}`;
}
// Для плиток с точечным шрифтом: в Doto нет кириллицы и «−», единицы — обычным шрифтом
function compact(kop) {
  const v = Math.abs(kop) / 100, s = kop < 0 ? '-' : '';
  const f = (n, d) => s + spaces(n.toLocaleString('ru-RU', { maximumFractionDigits: d }));
  if (v < 1e5) return { num: f(Math.round(v), 0), unit: '' };
  if (v < 999950) return { num: f(v / 1e3, 1), unit: 'тыс' };     // 999 999 — «1 млн», а не «1 000 тыс»
  if (v < 999995000) return { num: f(v / 1e6, 2), unit: 'млн' };
  return { num: f(v / 1e9, 2), unit: 'млрд' };
}
const fmtPct = p => `${spaces(p.toLocaleString('ru-RU', { maximumFractionDigits: 1 }))}%`;

/* ===================== Состояние ===================== */
function defaultState() {
  return {
    v: SCHEMA,
    createdAt: Date.now(),
    settings: { currency: DEFAULT_CURRENCY, lastExport: null, celebratedDay: null },
    freeze: { have: 0, earnedDay: null },
    frozen: [],   // дни, которые закрыла заморозка
    checkins: {}, // «Отметиться сегодня»: {day: {t, late?}}
    clients: [],  // новые клиенты: {id, day (день клиента), addedDay (день записи — он идёт в серию), name, amount (коп.), kind: 'once'|'month', note, t}
    habits: [],   // {id, title, icon, emoji (старое, не показывается), createdDay, deleted, marks: {day: {t, late?}}}
    cats: DEFAULT_CATS.map(c => ({ ...c, deleted: false })),
    ops: [],      // {id, cat, kind: 'add'|'set', amount (коп.; add — со знаком, set — новое значение), delta, note, day, t}
    goals: [],    // {id, title, deadline, createdDay, deleted, doneDay, adds: [{id, pct, day, t}]}
  };
}

const str = (v, max) => (typeof v === 'string' ? v.trim().slice(0, max) : '');
const arr = v => (Array.isArray(v) ? v : []);
// id попадают в data-id без экранирования — пускаем только безопасный формат (защита от XSS через импорт)
const okId = v => (typeof v === 'string' && /^[\w-]{1,40}$/.test(v) ? v : uid());
const isT = v => Number.isFinite(v) && v > 0;

function migrate(raw) {
  if (!raw || typeof raw !== 'object') throw new Error('Это не файл Огонька');
  if (raw.v !== SCHEMA) throw new Error(raw.v > SCHEMA ? 'Файл из более новой версии приложения' : 'Неизвестный формат файла');
  // Здесь будут переходы между версиями: if (raw.v === 1) { …; raw.v = 2; }
  return normalize(raw);
}

function normalize(raw) {
  const s = defaultState();
  const st = raw.settings || {};
  s.createdAt = isT(raw.createdAt) ? raw.createdAt : Date.now();
  s.settings.currency = str(st.currency, 4) || DEFAULT_CURRENCY;
  if (s.settings.currency === '₽') s.settings.currency = DEFAULT_CURRENCY; // старое значение по умолчанию: ₽ нет в шрифте
  s.settings.lastExport = isT(st.lastExport) ? st.lastExport : null;
  s.settings.celebratedDay = isDay(st.celebratedDay) ? st.celebratedDay : null;
  const fr = raw.freeze || {};
  s.freeze.have = Math.max(0, Math.min(FREEZE_MAX, Math.floor(Number(fr.have) || 0)));
  s.freeze.earnedDay = isDay(fr.earnedDay) ? fr.earnedDay : null;
  s.frozen = [...new Set(arr(raw.frozen).filter(isDay))];
  for (const [d, m] of Object.entries(raw.checkins && typeof raw.checkins === 'object' ? raw.checkins : {})) {
    if (isDay(d) && m && isT(m.t)) s.checkins[d] = m.late ? { t: m.t, late: true } : { t: m.t };
  }
  s.clients = arr(raw.clients).filter(c => c && isDay(c.day) && isT(c.t)).map(c => ({
    id: okId(c.id), day: c.day, addedDay: isDay(c.addedDay) ? c.addedDay : c.day,
    name: str(c.name, 60) || 'Новый клиент',
    amount: Number.isSafeInteger(c.amount) && c.amount >= 0 ? c.amount : 0,
    kind: c.kind === 'month' ? 'month' : 'once', note: str(c.note, 80), t: c.t,
  }));

  s.habits = arr(raw.habits).filter(h => h && typeof h === 'object').map(h => {
    const marks = {};
    for (const [d, m] of Object.entries(h.marks || {})) {
      if (isDay(d) && m && isT(m.t)) marks[d] = m.late ? { t: m.t, late: true } : { t: m.t };
    }
    return {
      id: okId(h.id), title: str(h.title, 60) || 'Привычка', emoji: str(h.emoji, 16),
      icon: HABIT_ICONS.includes(h.icon) ? h.icon : EMOJI_TO_ICON[h.emoji] || 'check',
      createdDay: isDay(h.createdDay) ? h.createdDay : today(), deleted: !!h.deleted, marks,
    };
  });

  const cats = arr(raw.cats).filter(c => c && typeof c === 'object').map(c => ({
    id: okId(c.id), title: str(c.title, 30) || 'Категория',
    sign: [1, -1, 0].includes(c.sign) ? c.sign : 1,
    icon: CAT_ICONS.includes(c.icon) ? c.icon : 'wallet', deleted: !!c.deleted,
  }));
  if (cats.length) s.cats = cats;
  const catIds = new Set(s.cats.map(c => c.id));
  s.ops = arr(raw.ops)
    .filter(o => o && typeof o.cat === 'string' && catIds.has(o.cat) && isDay(o.day) && Number.isSafeInteger(o.amount) && isT(o.t))
    .map(o => ({
      id: okId(o.id), cat: o.cat, kind: o.kind === 'set' ? 'set' : 'add', amount: o.amount,
      delta: Number.isSafeInteger(o.delta) ? o.delta : 0, note: str(o.note, 80), day: o.day, t: o.t,
    }));

  s.goals = arr(raw.goals).filter(g => g && typeof g === 'object').map(g => ({
    id: okId(g.id), title: str(g.title, 80) || 'Цель',
    deadline: isDay(g.deadline) ? g.deadline : null,
    createdDay: isDay(g.createdDay) ? g.createdDay : today(),
    deleted: !!g.deleted, doneDay: isDay(g.doneDay) ? g.doneDay : null,
    adds: arr(g.adds).filter(a => a && isDay(a.day) && isT(a.t) && Number.isFinite(a.pct) && a.pct > 0 && a.pct <= 100)
      .map(a => ({ id: okId(a.id), pct: a.pct, day: a.day, t: a.t })),
  }));
  return s;
}

let storageOk = true;
let loadNote = '';
function load() {
  let raw = null;
  try { raw = localStorage.getItem(STORE_KEY); } catch { storageOk = false; }
  if (!raw) return defaultState();
  try {
    return migrate(JSON.parse(raw));
  } catch {
    // Не затираем испорченные данные — откладываем копию
    try { localStorage.setItem(`${STORE_KEY}:broken:${Date.now()}`, raw); } catch { /* нет места */ }
    loadNote = 'Сохранённые данные не прочитались — копия отложена, начали с чистого листа';
    return defaultState();
  }
}
function save() {
  try {
    localStorage.setItem(STORE_KEY, JSON.stringify(S));
    storageOk = true;
  } catch {
    storageOk = false;
    toast('Не удалось сохранить: браузер не даёт записать данные. Сделайте экспорт!');
  }
}

let S = load();

/* ===================== Расчёты ===================== */
const live = list => list.filter(x => !x.deleted);
const findHabit = id => S.habits.find(h => h.id === id);
const findCat = id => S.cats.find(c => c.id === id);
const findGoal = id => S.goals.find(g => g.id === id);

// Всё, что засчитывает день. Корректировка «Установить значение» — не действие.
// Удалённые (в архиве) привычки, категории и цели тоже считаются — история серии не ломается.
function activities() {
  const list = [];
  for (const h of S.habits) for (const [day, m] of Object.entries(h.marks)) list.push({ day, t: m.t, late: !!m.late });
  for (const o of S.ops) if (o.kind === 'add') list.push({ day: o.day, t: o.t });
  for (const g of S.goals) for (const a of g.adds) list.push({ day: a.day, t: a.t });
  for (const [day, m] of Object.entries(S.checkins)) list.push({ day, t: m.t, late: !!m.late });
  // Клиент засчитывает день записи, а не свой день: запись задним числом не должна «чинить» серию
  for (const c of S.clients) list.push({ day: c.addedDay, t: c.t, late: c.addedDay !== c.day });
  return list;
}
function activityByDay() {
  const map = new Map();
  for (const a of activities()) map.set(a.day, (map.get(a.day) || 0) + 1);
  return map;
}

function streakInfo() {
  const byDay = activityByDay();
  const frozen = new Set(S.frozen);
  const ok = d => byDay.has(d) || frozen.has(d);
  const chain = d => { let n = 0; while (ok(d)) { if (byDay.has(d)) n++; d = addDays(d, -1); } return n; };
  const t = today(), y = addDays(t, -1), y2 = addDays(t, -2);

  let status = 'none', end = null;
  if (byDay.has(t)) { status = 'done'; end = t; }
  else if (ok(y)) { status = frozen.has(y) ? 'frozen' : 'risk'; end = y; }
  else if (ok(y2) && chain(y2) > 0) { status = 'rescue'; end = y2; } // вчера пропущено, заморозок нет — ещё можно отметить «за вчера»
  const current = end ? chain(end) : 0;

  let longest = 0, run = 0, prev = null;
  for (const d of [...new Set([...byDay.keys(), ...frozen])].sort()) {
    if (!prev || diffDays(prev, d) !== 1) run = 0;
    if (byDay.has(d)) run++;
    longest = Math.max(longest, run);
    prev = d;
  }
  let total = 0;
  for (const n of byDay.values()) total += n;
  const first = [...byDay.keys()].sort()[0] || null;
  return { status, current, longest, byDay, frozen, total, first, todayCount: byDay.get(t) || 0 };
}

// Заморозки, как в Duolingo, закрывают пропущенные дни до вчера включительно — только если хватает на весь пропуск.
// Если замороженный день потом отметили «за вчера», заморозка возвращается. Возвращает число потраченных.
function applyFreezes() {
  const byDay = activityByDay();
  const kept = S.frozen.filter(d => !byDay.has(d));
  if (kept.length !== S.frozen.length) {
    S.freeze.have = Math.min(FREEZE_MAX, S.freeze.have + S.frozen.length - kept.length);
    S.frozen = kept;
  }
  const frozen = new Set(S.frozen);
  const ok = d => byDay.has(d) || frozen.has(d);
  const gap = [];
  let d = addDays(today(), -1);
  while (!ok(d) && gap.length <= FREEZE_MAX) { gap.push(d); d = addDays(d, -1); }
  if (!gap.length || gap.length > S.freeze.have || !ok(d)) return 0;
  let has = false;
  for (let k = d; ok(k); k = addDays(k, -1)) if (byDay.has(k)) { has = true; break; }
  if (!has) return 0;
  S.frozen.push(...gap);
  S.freeze.have -= gap.length;
  return gap.length;
}
const freezeToast = n => toast(`Заморозка спасла серию: ${n === 1 ? 'пропущенный день закрыт' : `закрыто ${days(n)}`}`);

function habitStreak(h) {
  const has = d => !!h.marks[d];
  const t = today();
  let d = has(t) ? t : addDays(t, -1), n = 0;
  while (has(d)) { n++; d = addDays(d, -1); }
  let best = 0, run = 0, prev = null;
  for (const k of Object.keys(h.marks).sort()) {
    run = prev && diffDays(prev, k) === 1 ? run + 1 : 1;
    best = Math.max(best, run);
    prev = k;
  }
  return { current: n, best };
}

function catOps(id) { return S.ops.filter(o => o.cat === id).sort((a, b) => a.t - b.t); }
function catValue(id, untilDay = null) {
  let v = 0;
  for (const o of catOps(id)) {
    if (untilDay && o.day > untilDay) continue;
    v = o.kind === 'set' ? o.amount : v + o.amount;
  }
  return v;
}
function catSeries(id, n = 14) {
  const t = today();
  const out = [];
  let prev = catValue(id, addDays(t, -n));
  for (let i = n - 1; i >= 0; i--) {
    const v = catValue(id, addDays(t, -i));
    out.push(v - prev);
    prev = v;
  }
  return out;
}
function netCapital() {
  return live(S.cats).reduce((s, c) => s + c.sign * catValue(c.id), 0);
}

const round1 = n => Math.round(n * 10) / 10;
function goalPct(g) { return Math.min(100, round1(g.adds.reduce((s, a) => s + a.pct, 0))); }
function goalInfo(g) {
  const pct = goalPct(g);
  const t = today();
  const todayAdd = round1(g.adds.filter(a => a.day === t).reduce((s, a) => s + a.pct, 0));
  const addDaysSet = new Set(g.adds.map(a => a.day));
  let pace = null, eta = null;
  if (addDaysSet.size >= PACE_MIN_DAYS && pct < 100) {
    const firstDay = [...addDaysSet].sort()[0];
    pace = pct / (diffDays(firstDay, t) + 1);
    if (pace > 0) eta = addDays(t, Math.ceil((100 - pct) / pace));
  }
  let left = null, need = null;
  if (g.deadline && pct < 100) {
    left = diffDays(t, g.deadline);
    if (left >= 0) need = (100 - pct) / (left + 1);
  }
  return { pct, todayAdd, pace, eta, left, need };
}

/* ===================== Отрисовка ===================== */
let currentTab = 'today';
try { currentTab = sessionStorage.getItem('ogonek:tab') || 'today'; } catch { /* приватный режим */ }
if (!TAB_TITLES[currentTab]) currentTab = 'today';
let heatOffset = 0;
let clientMonth = 0; // 0 — текущий месяц, -1 — прошлый…
let lastStatus = 'none'; // статус серии из последнего render() — для «!!» у таймера
let justSurvived = false; // глитч черепа — только в момент отметки, а не при каждой перерисовке

function render() {
  // innerHTML пересоздаёт кнопки — запоминаем, на какой был фокус, и возвращаем его
  const a = document.activeElement;
  const focusKey = a && a.dataset && a.dataset.act && !sheet.contains(a) ? `[data-act="${a.dataset.act}"]${a.dataset.id ? `[data-id="${a.dataset.id}"]` : ''}${a.dataset.pct ? `[data-pct="${a.dataset.pct}"]` : ''}` : null;
  const info = streakInfo();
  lastStatus = info.status;
  renderHeader(info);
  renderToday(info);
  renderMoney();
  renderGoals();
  renderStats(info);
  tickRing();
  if (focusKey && document.activeElement === document.body) {
    // «Отметиться» и SURVIVED TODAY сменяют друг друга — фокус переходит на пару
    const pair = /checkin"\]$/.test(focusKey) ? '[data-act="survived"]' : focusKey === '[data-act="survived"]' ? '[data-act="checkin"]:not([data-id])' : '';
    const el = [...document.querySelectorAll(pair ? `${focusKey}, ${pair}` : focusKey)].find(e => e.offsetParent);
    if (el) el.focus({ preventScroll: true });
  }
}

function renderHeader(info) {
  const d = new Date();
  $('#topDate').textContent = `${WD[weekday(today())].toLowerCase()} ${pad(d.getDate())}.${pad(d.getMonth() + 1)}.${d.getFullYear()}   <трекер привычек>`;
  $('#topTitle').textContent = TAB_TITLES[currentTab];
  const pill = $('#streakPill');
  pill.innerHTML = `<span lang="en">DAY</span>&nbsp;${pad3(info.current)}`;
  pill.classList.toggle('is-off', info.status !== 'done');
  pill.setAttribute('aria-label', `Серия: ${days(info.current)}`);
  document.querySelectorAll('.tab').forEach(s => { s.hidden = s.dataset.tab !== currentTab; });
  document.querySelectorAll('.tabbar-btn').forEach(b => {
    if (b.dataset.id === currentTab) b.setAttribute('aria-current', 'page');
    else b.removeAttribute('aria-current');
  });
}

function streakHint(info) {
  const fz = S.freeze.have;
  switch (info.status) {
    case 'done':
      return { text: info.todayCount > 1 ? `сегодня ${info.todayCount} ${plural(info.todayCount, 'отметка', 'отметки', 'отметок')}. До завтра` : 'день засчитан. До завтра', warn: false };
    case 'risk':
      return {
        text: fz ? `отметьтесь сегодня. Забудете — день закроет заморозка (есть ${fz})`
          : 'отметьтесь сегодня — иначе серия сгорит в полночь',
        warn: !fz,
      };
    case 'frozen':
      return { text: 'вчерашний день закрыла заморозка. Отметьтесь за вчера — и она вернётся', warn: true, rescue: true };
    case 'rescue':
      return { text: 'вчера пропущено. Отметьтесь за вчера, иначе серия сгорит в полночь', warn: true, rescue: true };
    default:
      return {
        text: info.longest ? `серия прервалась (рекорд — ${days(info.longest)}). Начните новую` : 'отметьтесь — или отметьте привычку, деньги, цель',
        warn: false,
      };
  }
}

function renderToday(info) {
  const t = today();
  const monday = addDays(t, -weekday(t));
  const hint = streakHint(info);
  const week = WD.map((name, i) => {
    const d = addDays(monday, i);
    const active = info.byDay.has(d), frozen = !active && info.frozen.has(d);
    const cls = [active && 'is-active', frozen && 'is-frozen', d === t && 'is-today', d > t && 'is-future'].filter(Boolean).join(' ');
    const inner = active ? 'x' : frozen ? '*' : '';
    const state = active ? 'отмечено' : frozen ? 'заморожено' : d > t ? '' : 'нет отметок';
    return `<div class="week-day ${cls}"><span>${name}</span><span class="week-dot" role="img" aria-label="${name}${state ? ': ' + state : ''}">${inner}</span></div>`;
  }).join('');

  const habits = live(S.habits);
  const habitsHtml = habits.length ? `<ul class="list">${habits.map(h => {
    const done = !!h.marks[t];
    const st = habitStreak(h);
    return `<li class="habit">
      <button class="habit-main" data-act="habit-open" data-id="${h.id}">
        <span class="habit-emoji">${icon(h.icon)}</span>
        <span class="habit-text"><span class="habit-title">${esc(h.title)}</span>
        <span class="habit-meta">${st.current ? `серия ${days(st.current)}` : 'серия не начата'}${st.best > st.current ? ` · рекорд ${st.best}` : ''}</span></span>
      </button>
      <button class="check" data-act="habit-toggle" data-id="${h.id}" aria-pressed="${done}" aria-label="Сделано сегодня: ${esc(h.title)}"></button>
    </li>`;
  }).join('')}</ul>` : `<div class="empty">Привычек пока нет. Добавьте первую — например, «Читать 10 страниц».<br><button class="btn btn-primary" data-act="habit-new">${icon('plus')}Добавить привычку</button></div>`;

  const net = compact(netCapital());
  const goals = live(S.goals).filter(g => !g.doneDay);
  const avgGoal = goals.length ? round1(goals.reduce((s, g) => s + goalPct(g), 0) / goals.length) : null;
  const backup = backupBanner();

  $('#tabToday').innerHTML = `
    <div class="card streak-card ${info.status === 'done' ? 'is-done' : 'is-off'} ${justSurvived ? 'is-new' : ''}" data-title="статус">
      <span class="freeze-badge ${S.freeze.have ? '' : 'is-empty'}" title="Заморозки: закрывают пропущенный день. +1 за каждые ${FREEZE_EVERY} дней серии, максимум ${FREEZE_MAX}">[*] ${S.freeze.have}<span class="sr-only"> ${plural(S.freeze.have, 'заморозка', 'заморозки', 'заморозок')}</span></span>
      <div class="orbit-wrap">${codeRainHtml()}<div class="orbit">${ringHtml()}${brainHtml(info.status === 'done')}</div></div>
      <div class="streak-num">${big(`DAY ${pad3(info.current)}`)}</div>
      <div class="streak-label">рекорд ${info.longest} · <span id="countdownWarn" hidden>!! </span>до новых суток <span id="countdown" role="timer">--:--:--</span></div>
      ${info.status === 'done'
        ? (S.checkins[t]
          ? `<button class="survived" data-act="survived" aria-pressed="true" aria-label="SURVIVED TODAY — снять отметку дня"><span lang="en">SURVIVED TODAY</span></button>`
          : `<div class="survived" role="status"><span lang="en">SURVIVED TODAY</span></div>`)
        : `<div class="checkin"><button class="btn btn-primary btn-wide" data-act="checkin">Отметиться сегодня</button></div>`}
      ${hint.rescue ? `<button class="btn btn-sm btn-wide" style="margin-top:8px" data-act="checkin" data-id="yesterday">Отметиться за вчера</button>` : ''}
      <p class="streak-hint ${hint.warn ? 'is-warn' : ''}">${esc(hint.text)}</p>
      <div class="week">${week}</div>
    </div>
    ${clientsCard()}
    ${backup}
    <div class="tiles">
      <div class="card tile">
        <div class="tile-label">${icon('trophy')}Рекорд</div>
        <div class="tile-num ${info.longest ? '' : 'is-muted'}">${big(info.longest)}</div>
        <div class="tile-foot">${plural(info.longest, 'день', 'дня', 'дней')} подряд</div>
      </div>
      <div class="card tile">
        <div class="tile-label">${icon('calendar-check')}Сегодня</div>
        <div class="tile-num ${info.todayCount ? '' : 'is-muted'}">${big(info.todayCount)}</div>
        <div class="tile-foot">${plural(info.todayCount, 'отметка', 'отметки', 'отметок')} · всего <b>${info.total}</b></div>
      </div>
      <button class="card tile" data-act="tab" data-id="money">
        <span class="tile-label">${icon('wallet')}Капитал</span>
        <span class="tile-num is-dot ${net.num.startsWith('-') ? 'is-neg' : ''}">${big(net.num, 3)}<small>${net.unit ? esc(net.unit) + ' ' : ''}${esc(S.settings.currency)}</small></span>
        <span class="tile-foot">чистый, по формуле</span>
      </button>
      <button class="card tile" data-act="tab" data-id="goals">
        <span class="tile-label">${icon('target')}Цели</span>
        <span class="tile-num ${avgGoal === null ? 'is-muted' : ''}">${big(avgGoal === null ? '-' : fmtPct(avgGoal))}</span>
        ${avgGoal === null ? '<span class="tile-foot">целей нет</span>' : `<span class="bar"><i style="width:${avgGoal}%"></i></span>`}
      </button>
    </div>
    <div class="section-head">
      <h2 class="section-title">Привычки</h2>
      ${habits.length ? `<button class="add-btn" data-act="habit-new">${icon('plus')}Добавить</button>` : ''}
    </div>
    ${habitsHtml}`;
}

/* Клиенты: календарь месяца как тепловая карта. Тап по дню открывает лист — запись создаёт только кнопка
   «Добавить клиента» (случайное касание при прокрутке ничего не запишет) */
const clientWord = n => plural(n, 'клиент', 'клиента', 'клиентов');
function clientsCard() {
  const t = today();
  const now = parseDay(t);
  const m = new Date(now.getFullYear(), now.getMonth() + clientMonth, 1);
  const y = m.getFullYear(), mo = m.getMonth();
  const first = dayKey(m);
  const daysIn = new Date(y, mo + 1, 0).getDate();
  const prefix = `${y}-${pad(mo + 1)}-`;
  const inMonth = S.clients.filter(c => c.day.startsWith(prefix));
  const byDay = new Map();
  for (const c of inMonth) byDay.set(c.day, (byDay.get(c.day) || 0) + 1);
  const cells = Array.from({ length: weekday(first) }, () => '<span class="cday is-pad" aria-hidden="true"></span>');
  for (let d = 1; d <= daysIn; d++) {
    const key = prefix + pad(d);
    const n = byDay.get(key) || 0;
    const future = key > t;
    const cls = ['cday', n && 'has', key === t && 'td'].filter(Boolean).join(' ');
    cells.push(`<button class="${cls}" data-act="client-day" data-id="${key}" ${future ? 'disabled aria-disabled="true"' : ''} aria-label="${d} ${MONTHS[mo]}: ${n ? `${n} ${clientWord(n)}` : 'нет новых клиентов'}"><span>${d}</span>${n ? `<span class="cmark">${n > 1 ? `x${n}` : 'x'}</span>` : ''}</button>`);
  }
  const once = inMonth.filter(c => c.kind === 'once').reduce((s, c) => s + c.amount, 0);
  const monthly = inMonth.filter(c => c.kind === 'month').reduce((s, c) => s + c.amount, 0);
  const sums = [once && `разово ${fmtMoney(once)}`, monthly && `в месяц ${fmtMoney(monthly)}`].filter(Boolean).join(' · ');
  return `<div class="card clients-card" data-title="клиенты">
    <div class="cnav">
      <button class="icon-btn" data-act="clients-prev" aria-label="Прошлый месяц">${icon('chevron-left')}</button>
      <span class="cnav-title">${MONTHS_NOM[mo]} ${y}</span>
      <button class="icon-btn" data-act="clients-next" aria-label="Следующий месяц" ${clientMonth ? '' : 'disabled'}>${icon('chevron-right')}</button>
    </div>
    <div class="cgrid">${WD.map(w => `<span class="cwd" aria-hidden="true">${w}</span>`).join('')}${cells.join('')}</div>
    <p class="csum">${inMonth.length ? `новых: <b>${inMonth.length}</b> ${clientWord(inMonth.length)}${sums ? ` · ${esc(sums)}` : ''}` : 'Нажмите на день, чтобы записать нового клиента'}</p>
    ${monthly ? '<p class="csum-note">«в месяц» — платежи клиентов, найденных в этом месяце</p>' : ''}
  </div>`;
}

function openClientDay(day) {
  const list = S.clients.filter(c => c.day === day).sort((a, b) => a.t - b.t);
  openSheet(`${sheetHead(`Клиенты · ${fmtDay(day, parseDay(day).getFullYear() !== new Date().getFullYear())}`, list.length ? `${list.length} ${clientWord(list.length)}` : 'В этот день новых клиентов не записано')}
    ${list.length ? `<ul class="ops">${list.map(c => `<li class="op"><div class="op-text"><div class="op-title">${esc(c.name)}</div><div class="op-meta">${c.amount ? `${esc(fmtMoney(c.amount))} ${c.kind === 'month' ? 'в месяц' : 'разово'}` : 'сумма не указана'}${c.note ? ` · ${esc(c.note)}` : ''}</div></div>
      <button class="icon-btn" data-act="client-delete" data-id="${c.id}" aria-label="Удалить клиента ${esc(c.name)}">${icon('x')}</button></li>`).join('')}</ul>` : ''}
    <p class="sheet-section">Новый клиент</p>
    <form class="sheet-body" style="padding:0;overflow:visible" data-form="client" data-id="${day}">
      <label class="field"><span class="field-label">Кто клиент</span>
        <input class="input" name="name" maxlength="60" placeholder="Новый клиент" autocomplete="off"></label>
      <label class="field"><span class="field-label">Сколько платит, ${esc(S.settings.currency)}</span>
        <input class="input" name="amount" inputmode="decimal" placeholder="0" autocomplete="off"></label>
      <div class="seg" role="radiogroup" aria-label="Как платит">
        <label><input type="radio" name="kind" value="month" checked><span>В месяц</span></label>
        <label><input type="radio" name="kind" value="once"><span>Разово</span></label>
      </div>
      <input class="input" name="note" maxlength="80" placeholder="Заметка: услуга, контакт…" autocomplete="off">
      <button class="btn btn-primary btn-wide" type="submit">Добавить клиента</button>
    </form>`);
}

function backupBanner() {
  const hasData = S.habits.length || S.ops.length || S.goals.length || S.clients.length || Object.keys(S.checkins).length;
  if (!hasData) return '';
  const last = S.settings.lastExport;
  const age = last ? Math.floor((Date.now() - last) / 864e5) : null;
  if (age === null && Date.now() - S.createdAt < 3 * 864e5) return ''; // первые дни не надоедаем
  if (age !== null && age < BACKUP_REMIND_DAYS) return '';
  return `<div class="banner">${icon('download')}<span class="banner-text">${age === null ? 'Данные хранятся только в этом браузере. Сохраните копию в файл.' : `Последняя копия — ${days(age)} назад.`}</span><button class="btn btn-sm" data-act="export">Сохранить</button></div>`;
}

/* График чистого капитала — пиксельный: SVG из клеток ×2 (152×72, на узких экранах 128×72).
   Точечная сетка, линия в 2 клетки по Брезенхему, растровая заливка под ней, наконечник по тренду */
let chartDays = 30;
let chartReveal = false; // «прорисовка» графика — только при открытии вкладки или смене периода, не на каждый render()
// Чистый капитал на конец каждого дня — один проход по операциям, отсортированным по дню и времени.
// История считается по текущим категориям и их знакам (поменяли знак — пересчитается и прошлое)
function netSeries(days) {
  const sign = new Map(live(S.cats).filter(c => c.sign !== 0).map(c => [c.id, c.sign]));
  const ops = S.ops.filter(o => sign.has(o.cat)).sort((a, b) => (a.day < b.day ? -1 : a.day > b.day ? 1 : a.t - b.t));
  const val = new Map();
  let net = 0, i = 0;
  return days.map(d => {
    for (; i < ops.length && ops[i].day <= d; i++) {
      const o = ops[i], prev = val.get(o.cat) || 0, next = o.kind === 'set' ? o.amount : prev + o.amount;
      val.set(o.cat, next);
      net += sign.get(o.cat) * (next - prev);
    }
    return net;
  });
}
function cellsPath(cells, w) {
  // клетки y*w+x → пробеги по строкам, как у pixPath
  const rows = new Map();
  for (const k of cells) { const y = Math.floor(k / w); (rows.get(y) || rows.set(y, []).get(y)).push(k % w); }
  let d = '';
  for (const [y, xs] of rows) {
    xs.sort((a, b) => a - b);
    for (let i = 0; i < xs.length; i++) {
      let len = 1;
      while (xs[i + len] === xs[i] + len) len++;
      d += `M${xs[i]} ${y}h${len}v1h-${len}z`;
      i += len - 1;
    }
  }
  return d;
}
function capitalChart() {
  if (!S.ops.length) return `<div class="card chart-card" data-title="график капитала"><p class="settings-note">График появится после первой записи в любой категории.</p></div>`;
  // Ширина в клетках — от ширины карточки (поля страницы 28, карточки 24, рамки 4), кратно 8, не больше 152
  const inner = Math.min(480, document.documentElement.clientWidth) - 56;
  const W = Math.max(96, Math.min(152, Math.floor(inner / 2 / 8) * 8)), H = 72, TOP = 8, BOT = H - 3;
  const t = today(), n = chartDays;
  const days = Array.from({ length: n }, (_, i) => addDays(t, i - n + 1));
  const vals = netSeries(days);
  let min = Math.min(...vals), max = Math.max(...vals);
  const lo = min, hi = max;
  if (min === max) { const pad = Math.max(Math.abs(min) * .1, 100000); min -= pad; max += pad; }
  const X = i => Math.round(1 + i * (W - 8) / (n - 1));
  const Y = v => Math.round(BOT - (v - min) / (max - min) * (BOT - TOP));
  const L = { grid: new Set(), fill: new Set(), zero: new Set(), line: new Set(), dot: new Set() };
  const put = (layer, x, y) => { if (x >= 0 && x < W && y >= 0 && y < H) L[layer].add(y * W + x); };

  for (let y = BOT; y >= 0; y -= 8) for (let x = 0; x < W; x += 2) put('grid', x, y);   // точечная сетка
  for (let x = 0; x < W; x += 16) for (let y = 0; y <= BOT; y += 2) put('grid', x, y);
  if (min < 0 && max > 0) { const y0 = Y(0); for (let x = 0; x < W; x++) if (x % 4 < 2) put('zero', x, y0); }

  const pts = vals.map((v, i) => [X(i), Y(v)]);
  const colTop = new Map();
  for (let i = 1; i < pts.length; i++) {                                                 // Брезенхем
    let [x0, y0] = pts[i - 1];
    const [x1, y1] = pts[i];
    const dx = Math.abs(x1 - x0), dy = -Math.abs(y1 - y0), sx = x0 < x1 ? 1 : -1, sy = y0 < y1 ? 1 : -1;
    let err = dx + dy;
    for (;;) {
      put('line', x0, y0); put('line', x0, y0 + 1);                                     // толщина 2 клетки
      colTop.set(x0, Math.min(colTop.get(x0) ?? H, y0));
      if (x0 === x1 && y0 === y1) break;
      const e2 = 2 * err;
      if (e2 >= dy) { err += dy; x0 += sx; }
      if (e2 <= dx) { err += dx; y0 += sy; }
    }
  }
  for (const [x, top] of colTop) for (let y = top + 2; y <= BOT; y++) if ((x + y) % 4 === 0) put('fill', x, y); // растр под линией
  const opDays = new Set(S.ops.map(o => o.day));
  if (n <= 30) days.forEach((d, i) => { if (opDays.has(d)) for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) put('dot', pts[i][0] + a, pts[i][1] + b); });
  const [lx, ly] = pts[n - 1];
  const trend = vals[n - 1] - vals[0];
  if (trend) for (let r = 0; r < 3; r++) for (let a = -r; a <= r; a++) put('dot', lx + a, trend > 0 ? ly - 5 + r : ly + 6 - r); // наконечник

  const svg = `<svg class="chart${chartReveal ? ' is-reveal' : ''}" viewBox="0 0 ${W} ${H}" width="${W * 2}" height="${H * 2}" shape-rendering="crispEdges" aria-hidden="true">
    ${['grid', 'fill', 'zero', 'line', 'dot'].map(k => `<path class="c-${k}" d="${cellsPath(L[k], W)}"/>`).join('')}</svg>`;
  const change = vals[n - 1] - vals[0];
  return `<div class="card chart-card" data-title="график капитала">
    <div class="seg chart-seg" role="group" aria-label="Период">${[7, 30, 90].map(d => `<button class="${d === n ? 'is-on' : ''}" data-act="chart-days" data-id="${d}" aria-pressed="${d === n}">${d} дн</button>`).join('')}</div>
    <div class="chart-box" role="img" aria-label="Чистый капитал за ${days.length} дн.: от ${esc(fmtMoney(lo))} до ${esc(fmtMoney(hi))}, изменение ${esc(fmtMoney(change, { sign: true }))}">
      <span class="chart-max">${esc(fmtMoney(hi))}</span>${svg}<span class="chart-min">${esc(fmtMoney(lo))}</span>
    </div>
    <div class="chart-foot"><span>${fmtDay(days[0])}</span><span>${change ? `за период <b>${esc(fmtMoney(change, { sign: true }))}</b>` : 'без изменений'}</span><span>сегодня</span></div>
  </div>`;
}

// Наибольший целый масштаб, при котором сумма и подпись валюты помещаются в карточку
function netScale(text) {
  const avail = Math.min(480, document.documentElement.clientWidth) - 56 - 8 - S.settings.currency.length * 8;
  return [4, 3, 2].find(s => numCols(text) * s <= avail) || 1;
}

function renderMoney() {
  const cats = live(S.cats);
  const net = netCapital();
  const full = spaces(nf.format(Math.abs(net) / 100));
  const numText = (net < 0 ? '-' : '') + full;
  const formula = cats.filter(c => c.sign !== 0).map((c, i) => `${c.sign < 0 ? '− ' : i ? '+ ' : ''}<b>${esc(c.title)}</b>`).join(' ');
  const recent = [...S.ops].sort((a, b) => b.t - a.t).slice(0, 8);

  $('#tabMoney').innerHTML = `
    <div class="card net-card" data-title="чистый капитал">
      <div class="net-num ${net < 0 ? 'is-neg' : ''}">${big(numText, netScale(numText))}<span class="cur">${esc(S.settings.currency)}</span></div>
      <div class="net-formula">${formula ? `= ${formula}` : 'Ни одна категория не входит в итог'}</div>
    </div>
    ${capitalChart()}
    <div class="dot-grid">
      ${cats.map(c => {
        const v = compact(catValue(c.id));
        const series = catSeries(c.id);
        const max = Math.max(1, ...series.map(Math.abs));
        const bars = series.map(x => x === 0 ? '<i class="is-zero"></i>' : `<i class="${x < 0 ? 'is-neg' : ''}" style="height:${Math.max(8, Math.round(Math.abs(x) / max * 100))}%"></i>`).join('');
        return `<button class="dot-tile ${c.sign === 0 ? 'is-ignored' : ''}" data-act="cat-open" data-id="${c.id}">
          <span class="dt-head"><span class="dt-title">${esc(c.title)}</span>${icon(c.icon)}</span>
          <span class="dt-sub">${SIGN_TEXT[c.sign]}</span>
          <span class="dt-num">${big(v.num, 3)}<small>${v.unit ? esc(v.unit) + ' ' : ''}${esc(S.settings.currency)}</small></span>
          <span class="dt-bars" aria-hidden="true">${bars}</span>
          <span class="dt-foot"><span>14 дн.</span><span>сегодня</span></span>
        </button>`;
      }).join('')}
      <button class="dot-tile is-add" data-act="cat-new">${icon('plus')}Категория</button>
    </div>
    <div class="section-head"><h2 class="section-title">Последние записи</h2></div>
    ${recent.length ? `<div class="card" style="padding:4px 14px">${opsList(recent, true)}</div>` : '<div class="empty">Нажмите на категорию, чтобы записать сумму</div>'}`;
}

function opsList(ops, withCat) {
  return `<ul class="ops">${ops.map(o => {
    const c = findCat(o.cat);
    const isSet = o.kind === 'set';
    const sum = isSet ? `= ${fmtMoney(o.amount)}` : fmtMoney(o.amount, { sign: true });
    const title = withCat ? `${esc(c ? c.title : '—')}${c && c.deleted ? ' (удалена)' : ''}` : esc(o.note || (isSet ? 'Корректировка' : 'Без заметки'));
    const meta = [relDay(o.day) + ' ' + fmtTime(o.t), withCat && o.note ? esc(o.note) : '', isSet ? `корректировка ${fmtMoney(o.delta, { sign: true })}` : ''].filter(Boolean).join(' · ');
    // Цвет — по влиянию на капитал: трата +3 200 в «Потрачено» красная, а не зелёная
    const effect = (c ? c.sign : 1) * o.amount;
    const cls = isSet ? 'is-set' : effect > 0 ? 'is-plus' : effect < 0 ? 'is-minus' : '';
    return `<li class="op"><div class="op-text"><div class="op-title">${title}</div><div class="op-meta">${meta}</div></div>
      <span class="op-sum ${cls}">${esc(sum)}</span>
      <button class="icon-btn" data-act="op-delete" data-id="${o.id}" aria-label="Удалить запись">${icon('x')}</button></li>`;
  }).join('')}</ul>`;
}

function renderGoals() {
  const goals = live(S.goals);
  const active = goals.filter(g => !g.doneDay);
  const done = goals.filter(g => g.doneDay).sort((a, b) => (a.doneDay < b.doneDay ? 1 : -1));
  $('#tabGoals').innerHTML = `
    <div class="section-head" style="margin-top:0">
      <span class="section-sub">${active.length ? `${active.length} ${plural(active.length, 'цель', 'цели', 'целей')} в работе` : ''}</span>
      <button class="add-btn" data-act="goal-new">${icon('plus')}Новая цель</button>
    </div>
    ${active.length ? active.map(goalCard).join('') : `<div class="empty">Поставьте цель и каждый день прибавляйте процент — например, «Пробежать полумарафон» или «Выучить 1000 слов».<br><button class="btn btn-primary" data-act="goal-new">${icon('plus')}Поставить цель</button></div>`}
    ${done.length ? `<details class="done-list"><summary>Выполненные · ${done.length}</summary><div class="goal-stack">${done.map(goalCard).join('')}</div></details>` : ''}`;
}

function goalCard(g) {
  const i = goalInfo(g);
  const isDone = !!g.doneDay;
  let dead = '';
  if (isDone) dead = `<span class="goal-dead">выполнена ${relDay(g.doneDay)}</span>`;
  else if (g.deadline) dead = `<span class="goal-dead ${i.left < 0 ? 'is-late' : ''}">${i.left < 0 ? 'срок прошёл' : `до ${fmtDay(g.deadline)}`}</span>`;
  const meta = [];
  if (!isDone) {
    meta.push(i.todayAdd ? `Сегодня <b>+${fmtPct(i.todayAdd)}</b>` : 'Сегодня ещё не прибавляли');
    if (i.need !== null) meta.push(`чтобы успеть — ~${fmtPct(round1(i.need))} в день`);
    else if (i.eta) meta.push(`в таком темпе — к <b>${fmtDay(i.eta)}</b>`);
  }
  return `<article class="card goal ${isDone ? 'is-done' : ''}">
    <div class="goal-head"><button class="goal-title" data-act="goal-open" data-id="${g.id}">${esc(g.title)}</button>${dead}</div>
    <div class="goal-pct">${big(fmtPct(i.pct))}</div>
    <div class="bar ${isDone ? 'is-done' : ''}" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${i.pct}" aria-label="${esc(g.title)}"><i style="width:${i.pct}%"></i></div>
    ${meta.length ? `<div class="goal-meta">${meta.join(' · ')}</div>` : ''}
    ${isDone ? '' : `<div class="goal-actions">
      ${[1, 5, 10].map(p => `<button class="btn" data-act="goal-add" data-id="${g.id}" data-pct="${p}">+${p}%</button>`).join('')}
      <button class="btn" data-act="goal-custom" data-id="${g.id}" aria-label="Своё число">${icon('pencil')}</button>
    </div>`}
  </article>`;
}

function renderStats(info) {
  const t = today();
  const thisMonday = addDays(t, -weekday(t));
  const endMonday = addDays(thisMonday, -heatOffset * HEAT_WEEKS * 7);
  const start = addDays(endMonday, -(HEAT_WEEKS - 1) * 7);
  const end = addDays(endMonday, 6) > t ? t : addDays(endMonday, 6);
  const cells = [];
  for (let i = 0; i < HEAT_WEEKS * 7; i++) {
    const d = addDays(start, i);
    if (d > t) { cells.push('<i class="fu"></i>'); continue; }
    const n = info.byDay.get(d) || 0;
    const lvl = n >= 5 ? 4 : n >= 3 ? 3 : n;
    const cls = [n ? `l${lvl}` : info.frozen.has(d) ? 'fr' : '', d === t ? 'td' : ''].join(' ');
    cells.push(`<i class="${cls}" title="${fmtDay(d, true)}: ${n ? `${n} ${plural(n, 'отметка', 'отметки', 'отметок')}` : info.frozen.has(d) ? 'заморозка' : 'нет отметок'}"></i>`);
  }
  const canBack = info.first ? start > info.first : false;
  const activeInRange = [...info.byDay.keys()].filter(d => d >= start && d <= end).length;

  const times = activities().filter(a => !a.late).map(a => { const d = new Date(a.t); return d.getHours() * 60 + d.getMinutes(); });
  const avgMin = times.length ? Math.round(times.reduce((s, x) => s + x, 0) / times.length) : null;
  const goals = live(S.goals).filter(g => !g.doneDay);
  const avgGoal = goals.length ? round1(goals.reduce((s, g) => s + goalPct(g), 0) / goals.length) : null;
  const doneGoals = live(S.goals).filter(g => g.doneDay).length;

  $('#tabStats').innerHTML = `
    <div class="card heat-card" data-title="активность">
      <div class="heat">
        <div class="heat-labels" aria-hidden="true">${['П', 'В', 'С', 'Ч', 'П', 'С', 'В'].map(l => `<span>${l}</span>`).join('')}</div>
        <div class="heat-grid" role="img" aria-label="Активность с ${fmtDay(start, true)} по ${fmtDay(end, true)}: отмечено ${days(activeInRange)}">${cells.join('')}</div>
      </div>
      <div class="heat-nav">
        <button class="icon-btn" data-act="heat-prev" aria-label="Раньше" ${canBack ? '' : 'disabled'}>${icon('chevron-left')}</button>
        <span class="heat-range">${fmtDay(start, true)} — ${fmtDay(end, true)}</span>
        <button class="icon-btn" data-act="heat-next" aria-label="Позже" ${heatOffset ? '' : 'disabled'}>${icon('chevron-right')}</button>
      </div>
      <div class="heat-legend" aria-hidden="true">меньше <i style="background:var(--heat-0)"></i><i style="background:var(--heat-1)"></i><i style="background:var(--heat-2)"></i><i style="background:var(--heat-3)"></i><i style="background:var(--heat-4)"></i> больше</div>
    </div>
    <div class="tiles">
      <div class="card tile">
        <div class="tile-label">${icon('brain')}Серия</div>
        <div class="tile-num ${info.status === 'done' ? '' : 'is-muted'}">${big(info.current)}</div>
        <div class="tile-foot">Рекорд: <b>${info.longest}</b></div>
      </div>
      <div class="card tile">
        <div class="tile-label">${icon('calendar-check')}Всего отметок</div>
        <div class="tile-num">${big(info.total)}</div>
        <div class="tile-foot">${info.first ? `С <b>${fmtDay(info.first, true)}</b>` : 'Пока пусто'}</div>
      </div>
      <div class="card tile">
        <div class="tile-label">${icon('clock')}Обычно отмечаю</div>
        <div class="tile-num ${avgMin === null ? 'is-muted' : ''}">${big(avgMin === null ? '-' : `${pad(Math.floor(avgMin / 60))}:${pad(avgMin % 60)}`)}</div>
        <div class="tile-foot">среднее время</div>
      </div>
      <div class="card tile">
        <div class="tile-label">${icon('trophy')}Цели</div>
        <div class="tile-num ${avgGoal === null ? 'is-muted' : ''}">${big(avgGoal === null ? '-' : fmtPct(avgGoal))}</div>
        ${avgGoal === null ? `<div class="tile-foot">выполнено: <b>${doneGoals}</b></div>` : `<div class="bar"><i style="width:${avgGoal}%"></i></div><div class="tile-foot" style="margin-top:8px">выполнено: <b>${doneGoals}</b></div>`}
      </div>
    </div>
    <div class="section-head"><h2 class="section-title">Данные и настройки</h2></div>
    <div class="card settings">
      <div class="settings-row"><label for="currencyInput">Валюта (подпись)</label>
        <input class="input" id="currencyInput" maxlength="4" value="${esc(S.settings.currency)}" autocomplete="off"></div>
      <p class="settings-note">Всё хранится только в этом браузере, на этом устройстве. Регулярно сохраняйте копию в файл — по ней же можно перенести данные на другое устройство. В файле копии есть имена клиентов и суммы — не пересылайте его посторонним.</p>
      <p class="settings-note" id="persistNote"></p>
      <div class="btn-row">
        <button class="btn" data-act="export">${icon('download')}Сохранить</button>
        <button class="btn" data-act="import">${icon('upload')}Загрузить</button>
      </div>
      <p class="settings-note">${S.settings.lastExport ? `Последняя копия: ${relDay(dayKey(new Date(S.settings.lastExport)))}` : 'Копию ещё не сохраняли'}${storageOk ? '' : ' · <span style="color:var(--accent)">запись в браузер не работает</span>'}</p>
      ${localBackups().map(b => `<button class="btn btn-sm" data-act="restore" data-id="${esc(b.key)}">${icon('undo')}Вернуть данные ${esc(b.label)}</button>`).join('')}
      <button class="btn btn-ghost btn-sm" data-act="reset">${icon('trash')}Стереть все данные</button>
      <p class="credits">шрифт Terminus · D. Zhekov · SIL OFL 1.1</p>
    </div>`;
  updatePersistNote();
}

/* ===================== Отложенные копии в браузере ===================== */
const BACKUP_LABELS = { 'before-import': 'до загрузки файла', 'before-reset': 'до стирания', 'before-restore': 'до последнего возврата' };
function localBackups() {
  const list = [];
  try {
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i);
      if (!key || !key.startsWith(`${STORE_KEY}:`)) continue;
      const kind = key.slice(STORE_KEY.length + 1);
      if (BACKUP_LABELS[kind]) list.push({ key, label: BACKUP_LABELS[kind] });
      else if (kind.startsWith('broken:')) list.push({ key, label: `(не прочитались ${fmtDay(dayKey(new Date(Number(kind.slice(7)) || 0)), true)})` });
    }
  } catch { /* хранилище недоступно */ }
  return list;
}
function restoreBackup(key) {
  let data;
  try { data = migrate(JSON.parse(localStorage.getItem(key))); } catch (err) {
    toast(`Эту копию не прочитать: ${err.message || 'данные повреждены'}`);
    return;
  }
  if (!confirm(`Заменить текущие данные сохранённой копией?\n\nВ копии: привычек ${live(data.habits).length}, записей капитала ${data.ops.length}, целей ${live(data.goals).length}.\nТекущие данные можно будет вернуть той же кнопкой.`)) return;
  const current = JSON.stringify(S);
  S = data;
  save();
  try {
    if (key.endsWith(':before-restore')) localStorage.setItem(key, current);
    else { localStorage.setItem(`${STORE_KEY}:before-restore`, current); localStorage.removeItem(key); }
  } catch { /* нет места */ }
  render();
  toast('Данные возвращены');
}

/* ===================== Хранилище: просим браузер не чистить ===================== */
let persistState = null;
async function updatePersistNote() {
  const el = $('#persistNote');
  if (!el) return;
  if (persistState === null && navigator.storage && navigator.storage.persisted) {
    try { persistState = await navigator.storage.persisted(); } catch { persistState = false; }
  }
  if (!navigator.storage || !navigator.storage.persisted) { el.textContent = ''; return; }
  el.className = `settings-note ${persistState ? 'is-good' : 'is-warn'}`;
  el.textContent = persistState
    ? 'Браузер обещал не удалять данные сам.'
    : 'Браузер может очистить данные, если долго не заходить. На iPhone добавьте сайт «На экран Домой».';
}
async function askPersist() {
  if (persistState || !navigator.storage || !navigator.storage.persist) return;
  try { persistState = await navigator.storage.persist(); } catch { /* не поддерживается */ }
  updatePersistNote();
}

/* ===================== Изменение данных ===================== */
// Любая правка идёт через commit: сохраняем, перерисовываем, празднуем первую отметку дня
function commit(fn) {
  const before = streakInfo();
  fn();
  const spent = applyFreezes(); // вернёт заморозку, если замороженный день отметили вручную
  const after = streakInfo();
  const t = today();
  let earned = false;
  if (after.status === 'done' && after.current > 0 && after.current % FREEZE_EVERY === 0
      && S.freeze.earnedDay !== t && S.freeze.have < FREEZE_MAX) {
    S.freeze.have++;
    S.freeze.earnedDay = t;
    earned = true;
  }
  const celebrate = before.status !== 'done' && after.status === 'done' && S.settings.celebratedDay !== t;
  if (celebrate) S.settings.celebratedDay = t;
  save();
  justSurvived = before.status !== 'done' && after.status === 'done';
  render();
  justSurvived = false;
  if (celebrate) showCelebrate(after, earned);
  else if (earned) toast(`+1 заморозка серии за ${days(after.current)}!`);
  else if (spent) freezeToast(spent);
  askPersist();
}

// При запуске и смене дня
function dayTick() {
  const before = JSON.stringify(S.frozen);
  const spent = applyFreezes();
  if (JSON.stringify(S.frozen) !== before) save();
  if (spent) freezeToast(spent);
}

/* ===================== Нижний лист ===================== */
/* Блокировка прокрутки страницы под окном. iPhone игнорирует overflow:hidden у body при прокрутке пальцем,
   поэтому body фиксируется на месте и после закрытия возвращается туда же. Причины (лист, праздник) — набором:
   закрытие одного не снимает блокировку, пока открыто другое (close у <dialog> приходит асинхронно) */
const lockReasons = new Set();
let lockedY = 0;
function lockScroll(reason) {
  if (!lockReasons.size) {
    lockedY = window.scrollY;
    Object.assign(document.body.style, { position: 'fixed', top: `-${lockedY}px`, left: '0', right: '0' });
  }
  lockReasons.add(reason);
}
function unlockScroll(reason) {
  if (!lockReasons.delete(reason) || lockReasons.size) return;
  Object.assign(document.body.style, { position: '', top: '', left: '', right: '' });
  window.scrollTo({ top: lockedY, behavior: 'instant' });
}

const sheet = $('#sheet');
function openSheet(html) {
  if (!$('#celebrate').hidden) return; // праздник поверх всего: лист не открываем, он закрыл бы оверлей (top layer)
  $('#sheetBody').innerHTML = html;
  if (!sheet.open) { lockScroll('sheet'); sheet.showModal(); }
  $('#sheetBody').scrollTop = 0;
}
function closeSheet() { if (sheet.open) sheet.close(); }
sheet.addEventListener('close', () => {
  const el = $('#toast');
  if (el.parentNode === sheet) document.body.append(el);
  sheet.classList.remove('kb');
  unlockScroll('sheet');
});
sheet.addEventListener('click', e => {
  if (e.target !== sheet) return;
  const r = sheet.getBoundingClientRect();
  if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) closeSheet();
});
const sheetHead = (title, sub = '') => `<div class="sheet-head"><h2 class="sheet-title" id="sheetTitle">${title}</h2><button class="icon-btn" data-act="sheet-close" aria-label="Закрыть">${icon('x')}</button></div>${sub ? `<p class="sheet-sub">${sub}</p>` : ''}`;

function habitForm(h) {
  const current = h ? h.icon : HABIT_ICONS[0];
  return `<form class="sheet-body" style="padding:0;overflow:visible" data-form="habit" ${h ? `data-id="${h.id}"` : ''}>
    <label class="field"><span class="field-label">Название</span>
      <input class="input" name="title" maxlength="60" required value="${h ? esc(h.title) : ''}" placeholder="Например, читать 10 страниц" autocomplete="off"></label>
    <div class="field"><span class="field-label">Значок</span>
      <div class="chips" role="radiogroup" aria-label="Значок">${HABIT_ICONS.map(n => `<label class="chip-radio"><input type="radio" name="icon" value="${n}" ${n === current ? 'checked' : ''}><span>${icon(n)}</span></label>`).join('')}</div></div>
    <button class="btn btn-primary btn-wide" type="submit">${h ? 'Сохранить' : 'Добавить привычку'}</button>
  </form>`;
}

function openHabit(id) {
  const h = findHabit(id);
  if (!h) return;
  const t = today(), y = addDays(t, -1);
  const st = habitStreak(h);
  const start = addDays(addDays(t, -weekday(t)), -28);
  const cal = Array.from({ length: 35 }, (_, i) => {
    const d = addDays(start, i);
    const m = h.marks[d];
    const cls = [d > t ? 'fu' : m ? (m.late ? 'late' : 'on') : '', d === t ? 'td' : ''].join(' ');
    return `<span class="${cls}" title="${fmtDay(d)}${m ? (m.late ? ': отмечено задним числом' : ': отмечено') : ''}">${parseDay(d).getDate()}</span>`;
  }).join('');
  openSheet(`${sheetHead(esc(h.title), `Серия: ${days(st.current)} · рекорд: ${days(st.best)} · всего: ${Object.keys(h.marks).length}`)}
    <div class="mini-cal" aria-hidden="true">${WD.map(w => `<span class="fu">${w}</span>`).join('')}${cal}</div>
    <button class="btn btn-wide" data-act="habit-yesterday" data-id="${h.id}">${h.marks[y] ? 'Снять отметку за вчера' : 'Отметить за вчера (забыл)'}</button>
    <p class="sheet-section">Изменить</p>
    ${habitForm(h)}
    <button class="btn btn-danger btn-wide" data-act="habit-delete" data-id="${h.id}">${icon('trash')}Удалить привычку</button>`);
}

function openYesterday() {
  const y = addDays(today(), -1);
  const habits = live(S.habits);
  openSheet(`${sheetHead('Отметить за вчера', `${fmtDay(y)} — что успели сделать? Отметка задним числом засчитает вчерашний день.`)}
    <ul class="list">${habits.map(h => {
      const done = !!h.marks[y];
      return `<li class="habit"><span class="habit-main"><span class="habit-emoji">${icon(h.icon)}</span><span class="habit-text"><span class="habit-title">${esc(h.title)}</span></span></span>
        <button class="check" data-act="habit-yesterday" data-id="${h.id}" data-keep="1" aria-pressed="${done}" aria-label="Сделано вчера: ${esc(h.title)}"></button></li>`;
    }).join('')}</ul>
    <button class="btn btn-wide" data-act="sheet-close">Готово</button>`);
}

function catForm(c) {
  const sign = c ? c.sign : 1, ic = c ? c.icon : 'wallet';
  return `<form class="sheet-body" style="padding:0;overflow:visible" data-form="cat" ${c ? `data-id="${c.id}"` : ''}>
    <label class="field"><span class="field-label">Название</span>
      <input class="input" name="title" maxlength="30" required value="${c ? esc(c.title) : ''}" placeholder="Например, Накопления" autocomplete="off"></label>
    <div class="field"><span class="field-label">Как входит в чистый капитал</span>
      <div class="seg">${[[1, 'Прибавлять'], [-1, 'Вычитать'], [0, 'Не учитывать']].map(([v, l]) => `<label><input type="radio" name="sign" value="${v}" ${v === sign ? 'checked' : ''}><span>${l}</span></label>`).join('')}</div></div>
    <div class="field"><span class="field-label">Значок</span>
      <div class="chips">${CAT_ICONS.map(n => `<label class="chip-radio"><input type="radio" name="icon" value="${n}" ${n === ic ? 'checked' : ''}><span>${icon(n)}</span></label>`).join('')}</div></div>
    <button class="btn ${c ? '' : 'btn-primary'} btn-wide" type="submit">${c ? 'Сохранить настройки' : 'Добавить категорию'}</button>
  </form>`;
}

function openCat(id) {
  const c = findCat(id);
  if (!c) return;
  const v = catValue(c.id);
  const ops = catOps(c.id).reverse().slice(0, 40);
  openSheet(`${sheetHead(esc(c.title), SIGN_TEXT[c.sign])}
    <div class="sheet-value">${big((v < 0 ? '-' : '') + spaces(nf.format(Math.abs(v) / 100)), 3)}<small>${esc(S.settings.currency)}</small></div>
    <form class="sheet-body" style="padding:0;overflow:visible" data-form="op" data-id="${c.id}">
      <div class="seg" role="radiogroup" aria-label="Действие">
        <label><input type="radio" name="kind" value="plus" checked><span>${icon('plus')} Прибавить</span></label>
        <label><input type="radio" name="kind" value="minus"><span>${icon('minus')} Вычесть</span></label>
        <label><input type="radio" name="kind" value="set"><span>Стало</span></label>
      </div>
      <input class="input input-big" name="amount" inputmode="decimal" autocomplete="off" placeholder="0" required aria-label="Сумма, ${esc(S.settings.currency)}">
      <input class="input" name="note" maxlength="80" placeholder="Заметка (необязательно)" autocomplete="off">
      <p class="settings-note" style="margin:-4px 0 0">«Стало» — поправить итог без записи в серию (например, сверили баланс).</p>
      <button class="btn btn-primary btn-wide" type="submit">Записать</button>
    </form>
    ${ops.length ? `<p class="sheet-section">История</p>${opsList(ops, false)}` : ''}
    <p class="sheet-section">Настройки категории</p>
    ${catForm(c)}
    <button class="btn btn-danger btn-wide" data-act="cat-delete" data-id="${c.id}">${icon('trash')}Удалить категорию</button>`);
}

function goalForm(g) {
  return `<form class="sheet-body" style="padding:0;overflow:visible" data-form="goal" ${g ? `data-id="${g.id}"` : ''}>
    <label class="field"><span class="field-label">Цель</span>
      <input class="input" name="title" maxlength="80" required value="${g ? esc(g.title) : ''}" placeholder="Например, накопить на машину" autocomplete="off"></label>
    <label class="field"><span class="field-label">Срок (необязательно)</span>
      <input class="input" type="date" name="deadline" value="${g && g.deadline ? g.deadline : ''}" ${g ? '' : `min="${today()}"`}></label>
    <button class="btn ${g ? '' : 'btn-primary'} btn-wide" type="submit">${g ? 'Сохранить' : 'Поставить цель'}</button>
  </form>`;
}

function openGoal(id) {
  const g = findGoal(id);
  if (!g) return;
  const i = goalInfo(g);
  const adds = [...g.adds].sort((a, b) => b.t - a.t);
  openSheet(`${sheetHead(esc(g.title), `${fmtPct(i.pct)}${g.doneDay ? ` · выполнена ${relDay(g.doneDay)}` : ''}${i.pace ? ` · в среднем ${fmtPct(round1(i.pace))} в день` : ''}`)}
    ${adds.length ? `<p class="sheet-section">Прибавки</p><ul class="ops">${adds.map(a => `<li class="op"><div class="op-text"><div class="op-title">+${fmtPct(a.pct)}</div><div class="op-meta">${relDay(a.day)} ${fmtTime(a.t)}</div></div>
      <button class="icon-btn" data-act="goal-add-delete" data-id="${g.id}" data-add="${a.id}" aria-label="Удалить прибавку">${icon('x')}</button></li>`).join('')}</ul>` : '<p class="settings-note">Прибавок пока нет.</p>'}
    <p class="sheet-section">Изменить</p>
    ${goalForm(g)}
    <button class="btn btn-danger btn-wide" data-act="goal-delete" data-id="${g.id}">${icon('trash')}Удалить цель</button>`);
}

function openGoalCustom(id) {
  const g = findGoal(id);
  if (!g) return;
  const left = round1(100 - goalPct(g));
  openSheet(`${sheetHead('Сколько прибавить?', `${esc(g.title)} · осталось ${fmtPct(left)}`)}
    <form class="sheet-body" style="padding:0;overflow:visible" data-form="goal-add" data-id="${g.id}">
      <input class="input input-big" name="pct" inputmode="decimal" autocomplete="off" placeholder="0" required aria-label="Процент">
      <div class="chips">${[2, 3, 15, 20, 25].filter(p => p <= left).map(p => `<button type="button" class="btn btn-sm" data-act="goal-add" data-id="${g.id}" data-pct="${p}">+${p}%</button>`).join('')}</div>
      <button class="btn btn-primary btn-wide" type="submit">Прибавить</button>
    </form>`);
  setTimeout(() => $('#sheetBody input[name=pct]')?.focus(), 50);
}

/* ===================== Действия ===================== */
function addGoalPct(g, pct) {
  const cur = goalPct(g);
  const add = round1(Math.min(pct, 100 - cur));
  if (add <= 0) return;
  const entry = { id: uid(), pct: add, day: today(), t: Date.now() };
  const t = today();
  commit(() => {
    g.adds.push(entry);
    if (goalPct(g) >= 100) g.doneDay = t;
  });
  if (g.doneDay === t && goalPct(g) >= 100) toast(`Цель выполнена: ${g.title}`, () => removeGoalAdd(g, entry.id));
  else toast(`+${fmtPct(add)} · ${g.title}`, () => removeGoalAdd(g, entry.id));
}
function removeGoalAdd(g, addId) {
  commit(() => {
    g.adds = g.adds.filter(a => a.id !== addId);
    if (goalPct(g) < 100) g.doneDay = null;
  });
}

function softDelete(item, label, after) {
  commit(() => { item.deleted = true; });
  closeSheet();
  toast(`Удалено: ${label}`, () => { commit(() => { item.deleted = false; }); after && after(); });
}

const ACTIONS = {
  tab(id) {
    if (!TAB_TITLES[id]) return;
    chartReveal = id === 'money' && currentTab !== 'money';
    currentTab = id;
    try { sessionStorage.setItem('ogonek:tab', id); } catch { /* приватный режим */ }
    render();
    chartReveal = false;
    if (lockReasons.size) lockedY = 0; // окно ещё закрывается — после снятия блокировки новая вкладка откроется сверху
    else window.scrollTo(0, 0);
  },
  'sheet-close': closeSheet,
  'celebrate-close'() {
    if ($('#celebrate').hidden) return;
    $('#celebrate').hidden = true;
    document.documentElement.classList.remove('is-locked');
    unlockScroll('celebrate');
    document.querySelectorAll('.app, .tabbar').forEach(n => { n.inert = false; });
    $('#streakPill').focus({ preventScroll: true });
  },

  'habit-new'() { openSheet(`${sheetHead('Новая привычка')}${habitForm(null)}`); setTimeout(() => $('#sheetBody input[name=title]')?.focus(), 50); },
  'habit-open': openHabit,
  'habit-toggle'(id, el) {
    const h = findHabit(id);
    if (!h) return;
    const t = today();
    commit(() => { if (h.marks[t]) delete h.marks[t]; else h.marks[t] = { t: Date.now() }; });
    if (h.marks[t]) {
      const btn = document.querySelector(`.check[data-id="${id}"]`);
      btn && btn.classList.add('pop');
      if (navigator.vibrate) navigator.vibrate(12);
    }
  },
  'habit-yesterday'(id, el) {
    const h = findHabit(id);
    if (!h) return;
    const y = addDays(today(), -1);
    commit(() => { if (h.marks[y]) delete h.marks[y]; else h.marks[y] = { t: Date.now(), late: true }; });
    if (el.dataset.keep) openYesterday(); else openHabit(id);
  },
  'yesterday-open': openYesterday,
  'client-day': openClientDay,
  'chart-days'(id) { chartDays = [7, 30, 90].includes(+id) ? +id : 30; chartReveal = true; render(); chartReveal = false; },
  'clients-prev'() { clientMonth--; render(); },
  'clients-next'() { clientMonth = Math.min(0, clientMonth + 1); render(); },
  'client-delete'(id) {
    const idx = S.clients.findIndex(c => c.id === id);
    if (idx < 0) return;
    const c = S.clients[idx];
    commit(() => { S.clients.splice(idx, 1); });
    openClientDay(c.day);
    toast(`Удалён: ${c.name}`, () => {
      commit(() => { S.clients.splice(Math.min(idx, S.clients.length), 0, c); });
      if (sheet.open) openClientDay(c.day);
    });
  },
  checkin(id) {
    const late = id === 'yesterday';
    const d = late ? addDays(today(), -1) : today();
    if (S.checkins[d]) return;
    commit(() => { S.checkins[d] = late ? { t: Date.now(), late: true } : { t: Date.now() }; });
    if (navigator.vibrate) navigator.vibrate(15);
    toast(late ? 'Вчерашний день засчитан' : 'Отмечено: SURVIVED TODAY', () => commit(() => { delete S.checkins[d]; }));
  },
  survived() {
    const t = today();
    if (!S.checkins[t]) { toast('День засчитан отметками привычек, денег или целей'); return; }
    const mark = S.checkins[t];
    commit(() => { delete S.checkins[t]; });
    const still = streakInfo().status === 'done';
    toast(still ? 'Отметка снята, день засчитан другими отметками' : 'Отметка дня снята', () => commit(() => { S.checkins[t] = mark; }));
  },
  'habit-delete'(id) { const h = findHabit(id); h && softDelete(h, h.title); },

  'cat-new'() { openSheet(`${sheetHead('Новая категория')}${catForm(null)}`); setTimeout(() => $('#sheetBody input[name=title]')?.focus(), 50); },
  'cat-open': openCat,
  'cat-delete'(id) {
    const c = findCat(id);
    if (!c) return;
    if (live(S.cats).length <= 1) { toast('Нужна хотя бы одна категория'); return; }
    softDelete(c, c.title);
  },
  'op-delete'(id) {
    const idx = S.ops.findIndex(o => o.id === id);
    if (idx < 0) return;
    const op = S.ops[idx];
    commit(() => { S.ops.splice(idx, 1); });
    if (sheet.open) openCat(op.cat);
    toast('Запись удалена', () => {
      commit(() => { S.ops.splice(Math.min(idx, S.ops.length), 0, op); });
      if (sheet.open) openCat(op.cat);
    });
  },

  'goal-new'() { openSheet(`${sheetHead('Новая цель', 'Каждый день прибавляйте процент — так видно, сколько уже пройдено.')}${goalForm(null)}`); setTimeout(() => $('#sheetBody input[name=title]')?.focus(), 50); },
  'goal-open': openGoal,
  'goal-add'(id, el) {
    const g = findGoal(id);
    if (!g || g.doneDay) return;
    closeSheet();
    addGoalPct(g, Number(el.dataset.pct));
  },
  'goal-custom': openGoalCustom,
  'goal-add-delete'(id, el) {
    const g = findGoal(id);
    if (!g) return;
    const entry = g.adds.find(a => a.id === el.dataset.add);
    if (!entry) return;
    removeGoalAdd(g, entry.id);
    openGoal(id);
    toast(`Прибавка −${fmtPct(entry.pct)} удалена`, () => {
      commit(() => { g.adds.push(entry); if (goalPct(g) >= 100 && !g.doneDay) g.doneDay = entry.day; });
      if (sheet.open) openGoal(id);
    });
  },
  'goal-delete'(id) { const g = findGoal(id); g && softDelete(g, g.title); },

  'heat-prev'() { heatOffset++; render(); },
  'heat-next'() { heatOffset = Math.max(0, heatOffset - 1); render(); },

  export: exportData,
  import() { $('#importInput').click(); },
  restore: restoreBackup,
  reset() {
    if (!confirm('Стереть ВСЕ данные: привычки, серию, капитал и цели?\n\nПока не очищен браузер, их можно будет вернуть кнопкой «Вернуть данные до стирания» в статистике.')) return;
    try { localStorage.setItem(`${STORE_KEY}:before-reset`, JSON.stringify(S)); } catch { /* нет места */ }
    S = defaultState();
    save();
    render();
    toast('Все данные стёрты');
  },
};

const FORMS = {
  habit(form, fd) {
    const title = str(fd.get('title'), 60);
    if (!title) return;
    const ic = HABIT_ICONS.includes(fd.get('icon')) ? fd.get('icon') : 'check';
    const id = form.dataset.id;
    if (id) {
      const h = findHabit(id);
      commit(() => { h.title = title; h.icon = ic; });
      openHabit(id);
      toast('Сохранено');
    } else {
      commit(() => { S.habits.push({ id: uid(), title, icon: ic, emoji: '', createdDay: today(), deleted: false, marks: {} }); });
      closeSheet();
    }
  },
  cat(form, fd) {
    const title = str(fd.get('title'), 30);
    if (!title) return;
    const sign = Number(fd.get('sign'));
    const ic = CAT_ICONS.includes(fd.get('icon')) ? fd.get('icon') : 'wallet';
    const id = form.dataset.id;
    if (id) {
      const c = findCat(id);
      commit(() => { c.title = title; c.sign = [1, -1, 0].includes(sign) ? sign : 1; c.icon = ic; });
      openCat(id);
      toast('Настройки сохранены');
    } else {
      commit(() => { S.cats.push({ id: uid(), title, sign: [1, -1, 0].includes(sign) ? sign : 1, icon: ic, deleted: false }); });
      closeSheet();
    }
  },
  op(form, fd) {
    const c = findCat(form.dataset.id);
    const kind = fd.get('kind');
    const amount = parseMoney(fd.get('amount'), kind === 'set'); // «Стало» может быть и меньше нуля
    if (!c) return;
    if (amount === null || (amount === 0 && kind !== 'set')) {
      toast('Введите сумму числом, например 1500 или 99,90');
      form.amount.focus();
      return;
    }
    const now = Date.now();
    const op = kind === 'set'
      ? { id: uid(), cat: c.id, kind: 'set', amount, delta: amount - catValue(c.id), note: str(fd.get('note'), 80), day: today(), t: now }
      : { id: uid(), cat: c.id, kind: 'add', amount: kind === 'minus' ? -amount : amount, delta: 0, note: str(fd.get('note'), 80), day: today(), t: now };
    closeSheet(); // до commit: иначе закрытие листа заберёт фокус у окна празднования
    commit(() => { S.ops.push(op); });
    toast(`${c.title}: ${kind === 'set' ? `стало ${fmtMoney(amount)}` : fmtMoney(op.amount, { sign: true })}`, () => {
      commit(() => { S.ops = S.ops.filter(o => o.id !== op.id); });
    });
  },
  goal(form, fd) {
    const title = str(fd.get('title'), 80);
    if (!title) return;
    const deadline = isDay(fd.get('deadline')) ? fd.get('deadline') : null;
    const id = form.dataset.id;
    if (id) {
      const g = findGoal(id);
      commit(() => { g.title = title; g.deadline = deadline; });
      openGoal(id);
      toast('Сохранено');
    } else {
      commit(() => { S.goals.push({ id: uid(), title, deadline, createdDay: today(), deleted: false, doneDay: null, adds: [] }); });
      closeSheet();
      if (currentTab !== 'goals') ACTIONS.tab('goals');
    }
  },
  client(form, fd) {
    const day = form.dataset.id;
    if (!isDay(day) || day > today()) return;
    const raw = String(fd.get('amount') || '').trim();
    const amount = raw ? parseMoney(raw) : 0;
    if (amount === null) { toast('Сумму — числом, например 15000 или 990,50'); form.amount.focus(); return; }
    const c = {
      id: uid(), day, addedDay: today(), name: str(fd.get('name'), 60) || 'Новый клиент', amount,
      kind: fd.get('kind') === 'once' ? 'once' : 'month', note: str(fd.get('note'), 80), t: Date.now(),
    };
    commit(() => { S.clients.push(c); });
    openClientDay(day);
    toast(`Клиент записан: ${c.name}`, () => {
      commit(() => { S.clients = S.clients.filter(x => x.id !== c.id); });
      if (sheet.open) openClientDay(day);
    });
  },
  'goal-add'(form, fd) {
    const g = findGoal(form.dataset.id);
    const pct = Number(String(fd.get('pct')).replace(',', '.').replace('%', '').trim());
    if (!g || !Number.isFinite(pct) || pct <= 0 || pct > 100) { toast('Введите число от 0,1 до 100'); return; }
    closeSheet();
    addGoalPct(g, round1(pct));
  },
};

document.addEventListener('click', e => {
  const el = e.target.closest('[data-act]');
  if (!el || el.disabled) return;
  const fn = ACTIONS[el.dataset.act];
  if (fn) { e.preventDefault(); fn(el.dataset.id, el, e); }
});
document.addEventListener('submit', e => {
  const form = e.target.closest('form[data-form]');
  if (!form) return;
  e.preventDefault();
  FORMS[form.dataset.form]?.(form, new FormData(form));
});
document.addEventListener('change', e => {
  if (e.target.id === 'currencyInput') {
    let v = str(e.target.value, 4) || DEFAULT_CURRENCY;
    if (v === '₽') v = DEFAULT_CURRENCY; // знака нет в пиксельном шрифте
    if (v !== S.settings.currency) { S.settings.currency = v; save(); render(); toast('Валюта сохранена'); }
  }
});
document.addEventListener('keydown', e => {
  if (e.key === 'Escape' && !$('#celebrate').hidden) ACTIONS['celebrate-close']();
});

/* ===================== Празднование, тост ===================== */
function showCelebrate(info, earned) {
  closeSheet(); // открытый <dialog> лежит в верхнем слое и спрятал бы праздник
  const box = $('#celebrate');
  $('#celebrateNum').textContent = `DAY ${pad3(info.current)}`;
  const sub = earned ? '+1 заморозка — она закроет день, если пропустите.'
    : info.current === 1 ? 'Первый день. Отмечайтесь каждый день, чтобы серия не сгорела.'
    : info.current >= info.longest && info.current > 1 ? 'Это ваш рекорд!'
    : `До рекорда — ${days(info.longest - info.current)}.`;
  $('#celebrateSub').textContent = sub;
  box.hidden = false;
  lockScroll('celebrate');
  document.documentElement.classList.add('is-locked');
  document.querySelectorAll('.app, .tabbar').forEach(n => { n.inert = true; });
  box.querySelector('button').focus({ preventScroll: true });
  if (navigator.vibrate) navigator.vibrate([20, 40, 30]);
}

let toastTimer = 0;
function toast(text, undo) {
  const el = $('#toast');
  // Открытый лист — в верхнем слое (top layer), тост под ним не виден: переносим тост внутрь листа
  const host = sheet.open ? sheet : document.body;
  if (el.parentNode !== host) host.append(el);
  clearTimeout(toastTimer);
  el.innerHTML = `<span>${esc(text)}</span>${undo ? '<button type="button">Отменить</button>' : ''}`;
  if (undo) el.querySelector('button').onclick = () => {
    el.classList.remove('is-on');
    if (!$('#celebrate').hidden) ACTIONS['celebrate-close'](); // тост виден поверх праздника — отмена закрывает и его
    undo();
  };
  el.classList.add('is-on');
  toastTimer = setTimeout(() => el.classList.remove('is-on'), undo ? 6000 : 2600);
}

/* ===================== Экспорт / импорт ===================== */
function exportData() {
  S.settings.lastExport = Date.now();
  save();
  const blob = new Blob([JSON.stringify(S, null, 2)], { type: 'application/json' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `ogonek-${today()}.json`;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  render();
  toast('Копия сохранена в файл');
}

$('#importInput').addEventListener('change', async e => {
  const file = e.target.files[0];
  e.target.value = '';
  if (!file) return;
  let data;
  try {
    if (file.size > 5e6) throw new Error('Файл слишком большой');
    data = migrate(JSON.parse(await file.text()));
  } catch (err) {
    toast(`Не получилось прочитать: ${err.message || 'неверный файл'}`);
    return;
  }
  const n = data.habits.length + data.ops.length + data.goals.length;
  if (!confirm(`Заменить текущие данные данными из файла «${file.name}»?\n\nВ файле: привычек ${live(data.habits).length}, записей капитала ${data.ops.length}, целей ${live(data.goals).length}.\nТекущие данные будут отложены копией в браузере.`)) return;
  try { localStorage.setItem(`${STORE_KEY}:before-import`, JSON.stringify(S)); } catch { /* нет места */ }
  S = data;
  save();
  render();
  toast(n ? 'Данные загружены' : 'Загружен пустой файл');
});

/* ===================== Смена дня, другие вкладки ===================== */
let shownDay = today();
function checkDay() {
  if (today() === shownDay) return;
  shownDay = today();
  heatOffset = 0;
  clientMonth = 0;
  dayTick();
  render();
}
setInterval(checkDay, 30000);
document.addEventListener('visibilitychange', () => { if (!document.hidden) checkDay(); });
window.addEventListener('focus', checkDay);
window.addEventListener('storage', e => {
  if (e.key !== STORE_KEY) return;
  S = load();
  render();
});

/* ===================== Телефон: клавиатура и двойное касание ===================== */
// Видимая часть экрана (без клавиатуры iPhone): окно не уезжает под клавиатуру и прижимается к верху видимой области
if (window.visualViewport) {
  const vv = window.visualViewport;
  const syncViewport = () => {
    if (vv.scale > 1.05) return; // щипок тоже уменьшает видимую область — это не клавиатура
    document.documentElement.style.setProperty('--vvh', `${Math.round(vv.height)}px`);
    document.documentElement.style.setProperty('--vvt', `${Math.round(vv.offsetTop)}px`);
    sheet.classList.toggle('kb', vv.height < window.innerHeight * .8);
  };
  vv.addEventListener('resize', syncViewport);
  vv.addEventListener('scroll', syncViewport);
  syncViewport();
}
// Двойное касание не приближает страницу. touch-action: manipulation на телефоне пользователя не хватило,
// поэтому второе быстрое касание в то же место гасим сами, а нажатие на кнопку передаём вручную —
// иначе быстрые повторные «+1%» терялись бы. Поля ввода и подписи не трогаем. Щипок двумя пальцами остаётся
let lastTap = { t: 0, x: 0, y: 0 };
let touchStart = null;
document.addEventListener('touchstart', e => {
  const p = e.touches[0];
  touchStart = e.touches.length === 1 ? { t: e.timeStamp, x: p.clientX, y: p.clientY } : null;
}, { passive: true });
document.addEventListener('touchend', e => {
  if (e.touches.length || e.changedTouches.length !== 1 || !touchStart) return;
  const p = e.changedTouches[0];
  // Тап — короткое касание почти без сдвига; свайп и остановка прокрутки пальцем — не тап
  const isTap = e.timeStamp - touchStart.t < 300 && Math.abs(p.clientX - touchStart.x) < 10 && Math.abs(p.clientY - touchStart.y) < 10;
  if (!isTap) { lastTap.t = 0; return; }
  const quick = e.timeStamp - lastTap.t < 350 && Math.abs(p.clientX - lastTap.x) < 30 && Math.abs(p.clientY - lastTap.y) < 30;
  lastTap = { t: e.timeStamp, x: p.clientX, y: p.clientY };
  if (!quick || !e.cancelable || e.target.closest('input, textarea, select, label, summary')) return;
  e.preventDefault();
  lastTap.t = 0; // третье касание — снова обычное
  const btn = e.target.closest('[data-act], button');
  if (btn && !btn.disabled) btn.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, view: window }));
}, { passive: false });

/* ===================== Старт ===================== */
$('#logo').innerHTML = pixelLogo(['BRAIN', '_TRACKER']);
dayTick();
render();
if (loadNote) toast(loadNote);
if (!storageOk) toast('Браузер не даёт сохранять данные (приватный режим?) — всё пропадёт после закрытия');
