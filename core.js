/* Heyvan Bazarı: umumiy mantiq. Xuddi shu fayl serverda (Node) va telefonda (serversiz sinov rejimi) ishlaydi.
   env = {load, save, hash, verify, id, putImage, imgOk, delImage, now} */
const DAY = 864e5;

export const CATS = [
  { id: 'cattle', g: 'cattle', ic: 'cow', n: ['Mal-qara', 'Коровы и быки'], breeds: ['Cersi', 'Şarole', 'Holşteyn', 'Simmental', 'Şvis', 'Anqus', 'Zebu', 'Camış', 'Yerli'] },
  { id: 'sheep', g: 'small', ic: 'ram', n: ['Qoyun', 'Овцы'], breeds: ['Qala', 'Balbas', 'Merinos', 'Qaradolaq', 'Bozax', 'Romanov', 'Yerli'] },
  { id: 'goat', g: 'small', ic: 'goat', n: ['Keçi', 'Козы'], breeds: ['Zaanen', 'Alp', 'Anqora', 'Nubiya', 'Yerli'] },
  { id: 'horse', g: 'horse', ic: 'horse', n: ['At', 'Лошади'], breeds: ['Qarabağ', 'Palomino', 'Dilboz', 'Ərəb', 'Axaltəkə', 'İngilis', 'Yerli'] },
  { id: 'poultry', g: 'bird', ic: 'rooster', n: ['Quşçuluq', 'Птица'], breeds: ['Toyuq', 'Hinduşka', 'Qaz', 'Ördək', 'Bildirçin', 'Göyərçin'] },
  { id: 'rabbit', g: 'pet', ic: 'rabbit', n: ['Dovşan', 'Кролики'], breeds: ['Flandr', 'Kaliforniya', 'Yeni Zelandiya', 'Rex', 'Yerli'] },
  { id: 'cat', g: 'pet', ic: 'cat', n: ['Pişik', 'Кошки'], breeds: ['Britaniya', 'Şotland', 'Fars', 'Siam', 'Meyn-kun', 'Metis'] },
  { id: 'dog', g: 'pet', ic: 'dog', n: ['İt', 'Собаки'], breeds: ['Qafqaz çoban iti', 'Alman ovçarkası', 'Labrador', 'Hasky', 'Şpis', 'Metis'] },
  { id: 'birds', g: 'bird', ic: 'parrot', n: ['Otaq quşları', 'Птицы для дома'], breeds: ['Tutuquşu', 'Kanareyka', 'Amadin', 'Korella'] },
  { id: 'bees', g: 'other', ic: 'honeybee', n: ['Arıçılıq', 'Пчёлы'], breeds: ['Qafqaz arısı', 'Karnika', 'Bakfast'] },
  { id: 'feed', g: 'other', ic: 'sheaf-of-rice', n: ['Yem və avadanlıq', 'Корма и инвентарь'], breeds: [], goods: true },
];

/* 6 ta katta bo'lim: odam avval shulardan birini bosadi */
export const GROUPS = [
  { id: 'cattle', n: ['Mal-qara', 'Коровы и быки'] }, { id: 'small', n: ['Qoyun və keçi', 'Овцы и козы'] }, { id: 'horse', n: ['Atlar', 'Лошади'] },
  { id: 'bird', n: ['Quşlar', 'Птицы'] }, { id: 'pet', n: ['Ev heyvanları', 'Питомцы'] }, { id: 'other', n: ['Arı və yem', 'Пчёлы и корма'] },
];
const gOf = c => GROUPS.some(g => g.id === c.g) ? c.g : CATS.find(x => x.id === c.id)?.g || 'other';

/* Hayvon haqidagi qo'shimcha ma'lumotlar. t: num, sel, bool, text; s: bo'lim; c: qaysi toifada; f: faqat urg'ochida */
const FARM = ['cattle', 'sheep', 'goat', 'horse'];
export const SPECS = [
  { id: 'use', s: 'main', t: 'sel', o: { cattle: ['milk', 'meat', 'breed'], sheep: ['meat', 'breed', 'wool'], goat: ['milk', 'meat', 'breed'], horse: ['ride', 'race', 'work', 'breed'], poultry: ['egg', 'meat', 'breed'], rabbit: ['meat', 'breed', 'home'], cat: ['home', 'breed'], dog: ['home', 'guard', 'herd', 'breed'] } },
  { id: 'color', s: 'main', t: 'text', max: 40 },
  { id: 'height', s: 'main', t: 'num', max: 250, u: 'cm', c: ['cattle', 'horse', 'dog'] },
  { id: 'temper', s: 'main', t: 'sel', o: ['calm', 'mid', 'wild'], c: ['cattle', 'goat', 'horse', 'cat', 'dog'] },
  { id: 'origin', s: 'main', t: 'sel', o: ['own', 'bought', 'import'] },
  { id: 'feed', s: 'main', t: 'text', max: 80 },
  { id: 'trained', s: 'main', t: 'bool', c: ['horse', 'dog'] }, { id: 'litter', s: 'main', t: 'bool', c: ['cat'] }, { id: 'talk', s: 'main', t: 'bool', c: ['birds'] }, { id: 'cage', s: 'main', t: 'bool', c: ['birds', 'rabbit'] },
  { id: 'state', s: 'health', t: 'sel', o: ['good', 'treated', 'injury'] },
  { id: 'vacc', s: 'health', t: 'text', max: 120, not: ['bees'] },
  { id: 'worm', s: 'health', t: 'bool', not: ['bees'] },
  { id: 'eartag', s: 'health', t: 'bool', c: ['cattle', 'sheep', 'goat'] },
  { id: 'steril', s: 'health', t: 'bool', c: [...FARM, 'cat', 'dog'] },
  { id: 'passport', s: 'health', t: 'bool', c: ['horse', 'cat', 'dog'] }, { id: 'pedigree', s: 'health', t: 'bool', c: ['horse', 'cat', 'dog'] },
  { id: 'milk', s: 'prod', t: 'num', max: 80, u: 'lday', c: ['cattle', 'goat'], f: 1 },
  { id: 'births', s: 'prod', t: 'num', max: 25, u: 'times', c: [...FARM, 'cat', 'dog'], f: 1 },
  { id: 'preg', s: 'prod', t: 'bool', c: [...FARM, 'cat', 'dog', 'rabbit'], f: 1 }, { id: 'pregM', s: 'prod', t: 'num', max: 12, u: 'mon', c: FARM, f: 1 },
  { id: 'young', s: 'prod', t: 'num', max: 50, u: 'head', c: [...FARM, 'rabbit'], f: 1 },
  { id: 'eggs', s: 'prod', t: 'num', max: 31, u: 'pcs', c: ['poultry'], f: 1 },
  { id: 'frames', s: 'prod', t: 'num', max: 60, u: 'pcs', c: ['bees'] }, { id: 'honey', s: 'prod', t: 'num', max: 200, u: 'kg', c: ['bees'] }, { id: 'queen', s: 'prod', t: 'num', max: 6, u: 'yr', c: ['bees'] },
  { id: 'unit', s: 'main', t: 'sel', o: ['kg', 'bale', 'bag', 'ton', 'pcs'], c: ['feed'] }, { id: 'crop', s: 'main', t: 'num', max: 2100, c: ['feed'] },
  { id: 'part', s: 'deal', t: 'bool', c: ['cattle', 'sheep', 'goat', 'poultry', 'rabbit', 'bees', 'feed'] },
  { id: 'swap', s: 'deal', t: 'bool', any: 1 }, { id: 'reason', s: 'deal', t: 'text', max: 120, any: 1 },
];
export const specsFor = c => !c ? [] : SPECS.filter(s => s.c ? s.c.includes(c.id) : s.any || (!c.goods && !s.not?.includes(c.id) && (Array.isArray(s.o) || !s.o || s.o[c.id])));
export const optsOf = (s, c) => Array.isArray(s.o) ? s.o : s.o?.[c?.id] || [];

/* Shahar va tumanlar: [ozarbayjoncha, ruscha, kenglik, uzunlik]. Koordinatalar: GeoNames (CC BY 4.0) */
export const CITIES = [
  ['Bakı', 'Баку', 40.378, 49.892], ['Sumqayıt', 'Сумгаит', 40.59, 49.669], ['Gəncə', 'Гянджа', 40.682, 46.361], ['Abşeron', 'Абшерон', 40.448, 49.755], ['Ağcabədi', 'Агджабеди', 40.05, 47.459], ['Ağdam', 'Агдам', 39.991, 46.927], ['Ağdaş', 'Агдаш', 40.647, 47.474], ['Ağstafa', 'Агстафа', 41.119, 45.454], ['Ağsu', 'Ахсу', 40.57, 48.401], ['Astara', 'Астара', 38.456, 48.875],
  ['Babək', 'Бабек', 39.155, 45.443], ['Balakən', 'Балакен', 41.726, 46.405], ['Beyləqan', 'Бейлаган', 39.776, 47.619], ['Bərdə', 'Барда', 40.376, 47.126], ['Biləsuvar', 'Билясувар', 39.458, 48.545], ['Cəbrayıl', 'Джебраил', 39.399, 47.028], ['Cəlilabad', 'Джалилабад', 39.21, 48.492], ['Culfa', 'Джульфа', 38.954, 45.63], ['Daşkəsən', 'Дашкесан', 40.524, 46.082], ['Füzuli', 'Физули', 39.601, 47.145], ['Gədəbəy', 'Гедабек', 40.571, 45.812], ['Goranboy', 'Геранбой', 40.61, 46.79], ['Göyçay', 'Гёйчай', 40.651, 47.742], ['Göygöl', 'Гёйгёль', 40.586, 46.319],
  ['Hacıqabul', 'Гаджигабул', 40.039, 48.943], ['Xaçmaz', 'Хачмаз', 41.464, 48.806], ['Xankəndi', 'Ханкенди', 39.818, 46.753], ['Xızı', 'Хызы', 40.908, 49.075], ['Xocalı', 'Ходжалы', 39.914, 46.792], ['Xocavənd', 'Ходжавенд', 39.795, 47.112], ['İmişli', 'Имишли', 39.871, 48.06], ['İsmayıllı', 'Исмаиллы', 40.785, 48.151], ['Kəlbəcər', 'Кельбаджар', 40.11, 46.044], ['Kəngərli', 'Кенгерли', 39.399, 45.115], ['Kürdəmir', 'Кюрдамир', 40.343, 48.156], ['Qax', 'Гах', 41.418, 46.92], ['Qazax', 'Газах', 41.092, 45.366], ['Qəbələ', 'Габала', 40.981, 47.846], ['Qobustan', 'Гобустан', 40.534, 48.928], ['Quba', 'Губа', 41.361, 48.513], ['Qubadlı', 'Губадлы', 39.344, 46.582], ['Qusar', 'Гусар', 41.428, 48.43],
  ['Laçın', 'Лачин', 39.637, 46.55], ['Lerik', 'Лерик', 38.774, 48.415], ['Lənkəran', 'Ленкорань', 38.754, 48.851], ['Masallı', 'Масаллы', 39.035, 48.665], ['Mingəçevir', 'Мингячевир', 40.764, 47.062], ['Naftalan', 'Нафталан', 40.508, 46.82], ['Naxçıvan', 'Нахчыван', 39.209, 45.412], ['Neftçala', 'Нефтечала', 39.377, 49.247], ['Oğuz', 'Огуз', 41.071, 47.465], ['Ordubad', 'Ордубад', 38.91, 46.023], ['Saatlı', 'Саатлы', 39.932, 48.369], ['Sabirabad', 'Сабирабад', 40.009, 48.477], ['Salyan', 'Сальян', 39.596, 48.985], ['Samux', 'Самух', 40.765, 46.409], ['Sədərək', 'Садарак', 39.714, 44.885], ['Siyəzən', 'Сиазань', 41.078, 49.116], ['Şabran', 'Шабран', 41.201, 48.987], ['Şahbuz', 'Шахбуз', 39.407, 45.574], ['Şamaxı', 'Шемаха', 40.631, 48.641], ['Şəki', 'Шеки', 41.192, 47.171], ['Şəmkir', 'Шамкир', 40.83, 46.018], ['Şərur', 'Шарур', 39.553, 44.98], ['Şirvan', 'Ширван', 39.938, 48.929], ['Şuşa', 'Шуша', 39.76, 46.75],
  ['Tərtər', 'Тертер', 40.342, 46.932], ['Tovuz', 'Товуз', 40.992, 45.628], ['Ucar', 'Уджар', 40.519, 47.654], ['Yardımlı', 'Ярдымлы', 38.908, 48.241], ['Yevlax', 'Евлах', 40.618, 47.15], ['Zaqatala', 'Загатала', 41.632, 46.645], ['Zəngilan', 'Зангилан', 39.084, 46.66], ['Zərdab', 'Зардаб', 40.218, 47.712],
];
const AT = new Map(CITIES.map(c => [c[0], [c[2], c[3]]]));
export const KMS = [10, 25, 50, 100, 120];
/* ikki nuqta orasi, km (to'g'ri chiziq bo'yicha) */
export const distKm = ([a, b], [c, d]) => { const r = Math.PI / 180, x = Math.sin((c - a) * r / 2) ** 2 + Math.cos(a * r) * Math.cos(c * r) * Math.sin((d - b) * r / 2) ** 2; return 12742 * Math.asin(Math.sqrt(x)); };
export const nearest = p => CITIES.map(c => [c[0], distKm(p, [c[2], c[3]])]).sort((a, b) => a[1] - b[1])[0];
/* foydalanuvchi nuqtasi ~1 km gacha yaxlitlanadi: aniq hovli saqlanmaydi */
const point = (a, b) => { a = Number(a); b = Number(b); return a > 38 && a < 42.3 && b > 44.4 && b < 51 ? [Math.round(a * 100) / 100, Math.round(b * 100) / 100] : null; };

export const REGIONS = CITIES.map(c => c[0]);

export const ROLES = ['user', 'support', 'moderator', 'admin', 'superadmin'];
const CAN = {
  support: ['stats', 'listings', 'reports.see'],
  moderator: ['stats', 'listings', 'listings.act', 'reports.see', 'reports.act'],
  admin: ['stats', 'analytics', 'listings', 'listings.act', 'reports.see', 'reports.act', 'users', 'users.act', 'cats', 'audit', 'export', 'vip'],
  superadmin: ['*'],
};
export const can = (role, what) => Array.isArray(CAN[role]) && (CAN[role][0] === '*' || CAN[role].includes(what));

export const THEMES = ['orange', 'green', 'blue', 'red'];
const DEFAULTS = { theme: 'orange', hero: '', days: 30, post: 'all', perDay: 10, maxPhotos: 8, support: '',
  banned: ['silah', 'narkotik', 'kazino', 'öncədən ödəniş', 'əvvəlcədən ödəniş', 'предоплата', 'оружие', 'наркотик'],
  protectedSpecies: ['ceyran', 'bəbir', 'leopard', 'turac', 'qızılqaz', 'qartal', 'şahin', 'canavar', 'ayı balası', 'maral', 'cüyür', 'олень', 'джейран', 'леопард', 'сокол', 'орёл', 'беркут'] };

const COLS = ['users', 'sessions', 'listings', 'favs', 'convs', 'msgs', 'notes', 'reports', 'cats', 'settings', 'audit', 'searches', 'analytics', 'analyticsSeen'];
class Err extends Error { constructor(status, code) { super(code); this.status = status; this.code = code; } }
const no = (status, code) => { throw new Err(status, code); };
const str = (v, max) => (typeof v === 'string' || typeof v === 'number' ? String(v) : '').replace(/[\u0000-\u0008\u000b-\u001f\u200b-\u200f\u202a-\u202e]/g, '').trim().slice(0, max);
const yes = v => v === true || v === 1 || v === '1' || v === 'true';
const passwordInput = v => typeof v === 'string' ? v.slice(0, 200) : '';
const num = (v, lo, hi) => {
  if (v == null || v === '') return null;
  if (typeof v !== 'number' && (typeof v !== 'string' || !v.trim())) no(400, 'bad_number');
  const n = Number(v);
  return Number.isFinite(n) && n >= lo && n <= hi ? n : no(400, 'bad_number');
};
function requiredInt(value, lo, hi) {
  const n = num(value, lo, hi);
  return Number.isInteger(n) ? n : no(400, 'bad_number');
}
export const fold = s => String(s || '').toLocaleLowerCase('az').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/ə/g, 'e').replace(/ı/g, 'i').replace(/['‘’ʻ`]/g, '');
export function phoneOf(v) {
  if (!['string', 'number'].includes(typeof v)) no(400, 'bad_phone');
  // Pasting a contact can include direction marks, non-breaking spaces or
  // typographic dashes. Do not silently remove letters or extensions.
  const raw = String(v).replace(/[\u061c\u200b-\u200f\u202a-\u202e\u2066-\u2069]/g, '').trim();
  if (!/^\+?[\d()\s.\u2010-\u2015\u2212-]+$/.test(raw)) no(400, 'bad_phone');
  let d = raw.replace(/\D/g, '');
  const international = raw.startsWith('+') || d.startsWith('00');
  if (d.startsWith('00')) d = d.slice(2);
  // +994 (0)50 ... includes a local trunk prefix after the country code.
  if (/^9940[1-9]\d{8}$/.test(d)) d = '994' + d.slice(4);
  if (!international) {
    if (d.length === 10 && d[0] === '0') d = '994' + d.slice(1);
    else if (d.length === 9) d = '994' + d;
  }
  return d.length >= 11 && d.length <= 15 ? '+' + d : no(400, 'bad_phone');
}

// The marketplace reserves the +9940… range for internal accounts.
export function validMarketPhone(phone) {
  return typeof phone === 'string' && /^\+[1-9]\d{10,14}$/.test(phone) &&
    (!phone.startsWith('+994') || /^\+994[1-9]\d{8}$/.test(phone));
}

// Bakı təqvimi üzrə 30 gündəlik yekun. Yalnız bugünkü təkrarları ayırd etmək
// üçün birgünlük işarələr saxlanır. Ayrı-ayrı hadisələr jurnala yazılmır.
const ANALYTICS_DAYS = 30, MAX_MARKERS = 120000, MAX_PENDING = 256;
const PAGE_NAMES = ['home', 'search', 'listing', 'chat', 'profile', 'new', 'other'];
const PLATFORMS = ['web', 'android', 'ios'];
const METRICS = [
  'visitors', 'guestVisitors', 'signedInVisitors', 'accounts', 'sessions', 'pageviews',
  'searches', 'views', 'logins', 'registrations', 'listings', 'favorites', 'phones', 'messages', 'reports',
];
const BAKU = new Intl.DateTimeFormat('sv-SE', {
  timeZone: 'Asia/Baku', year: 'numeric', month: '2-digit', day: '2-digit',
});
const dayOffset = (day, offset) => new Date(Date.parse(day + 'T00:00:00Z') + offset * DAY).toISOString().slice(0, 10);
function counters(row = {}) {
  const values = (keys, data) => Object.fromEntries(keys.map(k => [k, data?.[k] || 0]));
  return { ...values(METRICS, row), pages: values(PAGE_NAMES, row.pages), platforms: values(PLATFORMS, row.platforms) };
}
function validEvent(body) {
  const token = value => typeof value === 'string' && /^[0-9a-f]{32}$/.test(value);
  return Object.keys(body).length === 5 &&
    ['event', 'visit', 'session', 'page', 'platform'].every(k => Object.hasOwn(body, k)) &&
    ['session', 'page', 'search', 'view'].includes(body.event) &&
    token(body.visit) && token(body.session) && PAGE_NAMES.includes(body.page) && PLATFORMS.includes(body.platform);
}

function dailyAnalytics(env, S, now) {
  let activeDate, pending = Promise.resolve(), queued = 0, windowStart, received = 0;
  // Offline IndexedDB writes can finish out of order. Serialize only metric writes.
  function enqueue(operation) {
    if (queued >= MAX_PENDING) return Promise.resolve(false);
    queued++;
    pending = pending.then(operation).catch(() => false).finally(() => { queued--; });
    return pending;
  }
  async function commit(rows) {
    if (!rows.length) return;
    if (env.saveBatch) await env.saveBatch(rows);
    else for (const row of rows) await env.save(...row);
    for (const [name, id, value] of rows) {
      if (value) S[name].set(id, value);
      else S[name].delete(id);
    }
  }
  async function rotate(date) {
    if (activeDate === date) return;
    const first = dayOffset(date, 1 - ANALYTICS_DAYS), rows = [];
    for (const id of S.analytics.keys()) {
      if (id < first || id > date) rows.push(['analytics', id, null]);
    }
    for (const id of S.analyticsSeen.keys()) {
      if (!id.startsWith(date + ':')) rows.push(['analyticsSeen', id, null]);
    }
    await commit(rows);
    activeDate = date;
  }
  const maintain = () => enqueue(() => rotate(BAKU.format(now())));
  // The account key is an opaque, random application ID. Never use a phone number,
  // IP, auth token, text, location or URL as input to these daily fingerprints.
  async function marker(date, type, value) {
    if (!value) return null;
    const data = new TextEncoder().encode([date, type, value].join(':'));
    const hash = await crypto.subtle.digest('SHA-256', data);
    return date + ':' + [...new Uint8Array(hash, 0, 16)].map(x => x.toString(16).padStart(2, '0')).join('');
  }
  async function append(uid, metric, event) {
    const date = BAKU.format(now());
    await rotate(date);
    const [visit, session, account] = await Promise.all([
      marker(date, 'visit', event?.visit), marker(date, 'session', event?.session), marker(date, 'account', uid),
    ]);
    const seen = S.analyticsSeen, rows = [], totals = counters(S.analytics.get(date));
    const mark = (id, signed = false) => rows.push(['analyticsSeen', id, { id, signed }]);
    if (account && !seen.has(account)) {
      mark(account);
      totals.accounts++;
    }
    if (event) {
      const previous = seen.get(visit);
      if (!previous) {
        mark(visit, !!uid);
        totals.visitors++;
        if (uid) totals.signedInVisitors++;
        else totals.guestVisitors++;
      } else if (uid && !previous.signed) {
        mark(visit, true);
        totals.guestVisitors--;
        totals.signedInVisitors++;
      }
      if (!seen.has(session)) {
        mark(session);
        totals.sessions++;
        totals.platforms[event.platform]++;
      }
      if (event.event !== 'session') {
        totals.pageviews++;
        totals.pages[event.page]++;
        if (event.event === 'search') totals.searches++;
        if (event.event === 'view') totals.views++;
      } else if (!rows.length) return true;
    } else totals[metric]++;
    const added = rows.filter(([, id]) => !seen.has(id)).length;
    if (seen.size + added > MAX_MARKERS) return false;
    rows.push(['analytics', date, { id: date, ...totals }]);
    await commit(rows);
    return true;
  }
  function record(user, metric, event) {
    if (env.analyticsEnabled === false || (user && (user.role !== 'user' || user.demo))) return true;
    const uid = user?.id;
    // Never propagate a metric storage failure to a completed business operation.
    return enqueue(() => append(uid, metric, event));
  }
  async function receive(user, body) {
    if (env.limit) env.limit('analytics', 120, 60000);
    else {
      const time = now();
      if (windowStart === undefined || time < windowStart || time - windowStart >= 60000) {
        windowStart = time;
        received = 0;
      }
      if (++received > 120) no(429, 'slow_down');
    }
    if (!validEvent(body)) no(400, 'bad_analytics');
    if (!await record(user, null, body)) no(503, 'unavailable');
    return { ok: true };
  }
  async function report(days = 7) {
    if (![1, 7, 30, '1', '7', '30'].includes(days)) no(400, 'bad_number');
    await maintain();
    const today = BAKU.format(now()), totals = counters(), daily = [];
    for (let i = 1 - Number(days); i <= 0; i++) {
      const date = dayOffset(today, i), day = counters(S.analytics.get(date));
      daily.push({ date, ...day });
      for (const k of METRICS) totals[k] += day[k];
      for (const k of PLATFORMS) totals.platforms[k] += day.platforms[k];
      for (const k of PAGE_NAMES) totals.pages[k] += day.pages[k];
    }
    return { days: Number(days), timezone: 'Asia/Baku', today, daily, totals, aggregation: 'sum-of-days' };
  }
  return { maintain, receive, report, record };
}

