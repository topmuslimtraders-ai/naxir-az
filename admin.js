import { periodOf, makeMeter, insights, selectDay, saveCSV } from './insights.js?v=60ed84d75bccc5e5';
import { phoneOf, validMarketPhone, can, ROLES, THEMES, GROUPS, SPECS, specsFor, optsOf, fold, CITIES, KMS, nearest, distKm } from './core.js?v=60ed84d75bccc5e5'; import { T, RULES, PRIV } from './i18n.js?v=60ed84d75bccc5e5';
const $ = s => document.querySelector(s), v = $('#v'), esc = s => String(s ?? '').replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
const fallback = new Map();
const LS = {
  get(k) { try { return localStorage.getItem('hb-' + k) || ''; } catch { return fallback.get(k) || ''; } },
  set(k, x) { try { x ? localStorage.setItem('hb-' + k, x) : localStorage.removeItem('hb-' + k); } catch { x ? fallback.set(k, x) : fallback.delete(k); } }
};
const HB = window.HB || {}, LANGS = ['az', 'ru'], NAT = window.HBNative || window.Android;
let lang = LANGS.includes(LS.get('lang')) ? LS.get('lang') : 'az';
let server = (HB.web ? HB.server || location.origin : LS.get('offline') ? '' : LS.get('server') || HB.server || '').replace(/\/+$/, '');
const sessionOrigin = () => server || 'offline';
// Only use the UA to tailor UI. Server sessions always determine permissions.
const liveAndroid = HB.market && /(?:^|\s)NaxirAndroid\/(\d+\.\d+\.\d+)(?:\s|$)/.exec(window.navigator?.userAgent || '')?.[1];
const platform = HB.platform === 'ios' ? 'ios' : window.Android || liveAndroid ? 'android' : 'web';
const meter = makeMeter(LS, sessionOrigin, platform);
let lastReport = null, metric = 'visitors';
function screenEvent(route, returning = false) {
  try {
    if (document.hidden || (HB.market && !me) || (token && !me)) return;
    const event = meter.record(route, me?.role, returning);
    if (event) api('POST', 'analytics', event).catch(() => {});
  } catch { /* Optional statistics must never interrupt navigation. */ }
}
document.addEventListener('visibilitychange', () => {
  if (!document.hidden && !meter.undecided()) screenEvent(cur().r, true);
});
// The public shop never reads the web console's token, even in the same browser.
const inApp = HB.market && !!(NAT || liveAndroid || HB.platform === 'ios' || HB.platform === 'android'
  || new URLSearchParams(location.search || '').get('app') === 'android'
  || /; wv\)/i.test(window.navigator?.userAgent || ''));
const staffPage = HB.market && !inApp && /\/admin(?:\.html)?$/.test(location.pathname || '');
function shareControl(l) {
  // WebView only accepts direct taps on an allowlisted navigation.
  if (liveAndroid && /^#\/l\/[a-zA-Z0-9_-]{1,128}$/.test(location.hash)) {
    const [major, minor, patch] = liveAndroid.split('.').map(Number);
    if (major > 1 || (major === 1 && (minor > 9 || (minor === 9 && patch >= 1)))) {
      return `<a class="hrt" href="https://topmuslimtraders-ai.github.io/naxir-az/share-listing" aria-label="${t('share')}">${ic('share')}</a>`;
    }
  }
  return `<button class="hrt" data-a="share" data-n="${esc(l.title)}" aria-label="${t('share')}">${ic('share')}</button>`;
}
function androidDownload() {
  if (!HB.market || inApp || staffPage || !/^Naxir\.az-\d+\.\d+\.\d+\.apk$/.test(HB.apk || '')) return '';
  return `<a class="b" href="./${HB.apk}" download>${ic('down')}${adText('Android üçün yüklə', 'Скачать для Android')} · APK</a>`;
}
const signInKey = key => staffPage ? 'staff-' + key : key;
const validSession = user => !HB.market || (staffPage
  ? !!user && user.role !== 'user' && ROLES.includes(user.role)
  : user?.role === 'user');
const marketHome = staffPage ? './' : '#/';
let token = LS.get(signInKey('sessionOrigin')) === sessionOrigin() ? LS.get(signInKey('token')) : '';
let me = null, conf = null, favs = new Set(), un = { notes: 0, chats: 0 }, queue = 0, core = null, gen = 0, timer = 0, memoryOnly = false;
function clearSession({ keepTextDraft = false } = {}) {
  compareIds.clear();
  chatDrafts.clear();
  // An intentional account switch keeps only the device draft keyed by
  // server and owner. Ordinary sign-out and account removal still erase it.
  if (keepTextDraft) adMemory = null;
  else dropAdDraft();
  form = null;
  releasePrivatePhotos();
  lastReport = null;
  if (HB.sharedTest || HB.market) conf = null;
  token = ''; me = null; favs.clear(); un = { notes: 0, chats: 0 }; queue = 0;
  LS.set(signInKey('token'), ''); LS.set(signInKey('sessionOrigin'), ''); LS.set(signInKey('next'), '');
}
const root = document.documentElement, paint = () => { const x = LS.get('theme'); root.dataset.c = THEMES.includes(x) ? x : conf?.theme || 'orange'; root.dataset.t = LS.get('dark') === '1' || (!LS.get('dark') && matchMedia('(prefers-color-scheme:dark)').matches) ? 'dark' : ''; root.lang = lang; };
const t = k => T[k]?.[LANGS.indexOf(lang)] ?? k, L = () => LANGS.indexOf(lang);
const I = { home: '<path d="M4 11l8-7 8 7v8a1 1 0 0 1-1 1h-4v-6H9v6H5a1 1 0 0 1-1-1z"/>', search: '<circle cx="11" cy="11" r="6.5"/><path d="M16 16l4.5 4.5"/>', plus: '<path d="M12 5v14M5 12h14"/>', chat: '<path d="M4 5h16v11H9l-5 4z"/>', user: '<circle cx="12" cy="8" r="4"/><path d="M4.5 20c.5-4 3.5-6 7.5-6s7 2 7.5 6"/>', bell: '<path d="M6 16V11a6 6 0 0 1 12 0v5l1.5 2h-15zM10 20.5h4"/>', heart: '<path d="M12 20S4 15 4 9.5A4.3 4.3 0 0 1 12 7a4.3 4.3 0 0 1 8 2.500C20 15 12 20 12 20z"/>', back: '<path d="M15 5l-7 7 7 7"/>', x: '<path d="M6 6l12 12M18 6L6 18"/>', phone: '<path d="M6 4h4l1.5 5-2.5 1.5a11 11 0 0 0 4.5 4.5l1.5-2.5 5 1.5v4a1.5 1.5 0 0 1-1.6 1.5A16 16 0 0 1 4.5 5.6 1.5 1.5 0 0 1 6 4z"/>', share: '<path d="M12 15V4M8 8l4-4 4 4M5 13v6h14v-6"/>', cam: '<path d="M4 8h4l1.5-2.5h5L16 8h4v11H4z"/><circle cx="12" cy="13" r="3.5"/>', sl: '<path d="M4 7h10M18 7h2M4 17h2M10 17h10"/><circle cx="16" cy="7" r="2"/><circle cx="8" cy="17" r="2"/>', send: '<path d="M5 12h14M13 6l6 6-6 6"/>', shield: '<path d="M12 3l7 3v5c0 5-3 8-7 10-4-2-7-5-7-10V6z"/>' };
I.pin = '<path d="M12 21s-7-6-7-11a7 7 0 0 1 14 0c0 5-7 11-7 11z"/><circle cx="12" cy="10" r="2.5"/>'; I.crown = '<path d="M4 8l4 4 4-7 4 7 4-4-1.5 10h-13z"/>'; I.cal = '<rect x="4" y="5" width="16" height="15" rx="3"/><path d="M4 10h16M8 3v4M16 3v4"/>'; I.scale = '<path d="M5 20h14l-2-11H7zM9 9a3 3 0 1 1 6 0"/>'; I.grid = '<rect x="4" y="4" width="6.5" height="6.5" rx="1.5"/><rect x="13.5" y="4" width="6.5" height="6.5" rx="1.5"/><rect x="4" y="13.5" width="6.5" height="6.5" rx="1.5"/><rect x="13.5" y="13.5" width="6.5" height="6.5" rx="1.5"/>'; I.ok = '<path d="M5 12.5l4.5 4.5L19 7.5"/>'; I.eye = '<path d="M3 12s3.5-6 9-6 9 6 9 6-3.5 6-9 6-9-6-9-6z"/><circle cx="12" cy="12" r="2.5"/>';
I.down = '<path d="M6 9l6 6 6-6"/>'; I.aim = '<circle cx="12" cy="12" r="6.5"/><circle cx="12" cy="12" r="1.500"/><path d="M12 2.500v3M12 18.500v3M2.500 12h3M18.500 12h3"/>';
const ic = n => `<svg class="i" viewBox="0 0 24 24" aria-hidden="true">${I[n]}</svg>`;
let tt = 0; const toast = s => { $('#toast').textContent = s; $('#toast').className = 'on'; clearTimeout(tt); tt = setTimeout(() => $('#toast').className = '', 2800); };
const errT = e => t(T['e_' + e.code] ? 'e_' + e.code : 'e_other');

/* ---- ma'lumot: server yoki telefonning o'zi ---- */
async function api(m, path, body) {
  if (HB.market && !staffPage && /^admin(?:\/|$)/.test(path)) throw {code:'forbidden'};
  const host = server, auth = token;
  let r;
  { const q = m === 'GET' && body ? '?' + new URLSearchParams(Object.entries(body).filter(([, x]) => x !== '' && x != null && x !== false).map(([k, x]) => [k, x === true ? '1' : x])) : ''; try { const f = await fetch(server + '/api/v1/' + path + q, { method: m, headers: { ...(m !== 'GET' && meter.enabled() && { 'X-HB-Analytics': '1' }), ...(token && { Authorization: 'Bearer ' + token }), ...(m !== 'GET' && { 'Content-Type': 'application/json' }) }, body: m === 'GET' ? undefined : JSON.stringify(body || {}), signal: AbortSignal.timeout?.(30000) }); r = { status: f.status, data: await f.json() }; } catch { throw Object.assign(new Error('net'), { code: 'net' }); } }
  if (host !== server || auth !== token) throw { code: 'stale' };
  if (r.status >= 400) { if ((r.status === 401 && r.data.error === 'login') || r.data.error === 'blocked') clearSession(); throw Object.assign(new Error(r.data.error), { code: r.data.error }); } return r.data;
}
async function sync() {
  if (!token) { me = null; un = { notes: 0, chats: 0 }; queue = 0; return; }
  try {
    const d = await api('GET', 'me');
    if (!validSession(d.me)) { clearSession({keepTextDraft:true}); return; }
    me = d.me; un = d.unread; queue = d.queue;
  } catch (e) {
    if (e.code === 'blocked' || e.code === 'login') me = null;
  }
}
const enter = async d => {
  if (!validSession(d.me)) throw {code:'bad_login'};
  chatDrafts.clear();
  compareIds.clear();
  token = d.token; me = d.me; favs.clear();
  LS.set(signInKey('sessionOrigin'), sessionOrigin()); LS.set(signInKey('token'), token);
  await sync();
  if (token) try { favs = new Set((await api('GET', 'favs')).ids); } catch (e) { if (e.code !== 'net') throw e; }
};
const navigate = hash => { if (location.hash === hash) return show(); location.hash = hash; };

/* ---- qayerda va necha km ---- */
const city = n => { const x = CITIES.find(c => c[0] === n); return x ? x[L()] : n || ''; }, cityO = () => CITIES.map(c => [c[0], c[L()]]).sort((a, b) => a[1].localeCompare(b[1], lang));
const getP = () => {
  try {
    const p = JSON.parse(LS.get('place') || '{}');
    if (p?.near && LS.get('pt') || p?.region && CITIES.some(c => c[0] === p.region)) return p;
  } catch {}
  return {};
}, setP = p => LS.set('place', p.region || p.near ? JSON.stringify(p) : '');
const placeQ = (p = getP()) => p.near ? { near: 'me', km: p.km || 50 } : p.region ? { region: p.region, km: p.km || '' } : {}, qP = q => q.near || q.region ? { near: q.near, region: q.region, km: +q.km || 0 } : {};
/* "Mening joyim" havolaga yozilmaydi: koordinata shu telefonda turadi, ~1 km gacha yaxlitlanadi */
const geoQ = q => { const { near, ...o } = q; if (!near) return o; const [lat, lng] = LS.get('pt').split(','); return lat && lng ? { ...o, lat, lng } : { ...o, km: '' }; };
const placeT = p => p.near ? `${t('myplace')}, ${p.km} ${t('km')}` : p.region ? city(p.region) + (+p.km ? `, ${p.km} ${t('km')}` : '') : t('allaz');
const locate = () => new Promise((ok, no) => { if (!navigator.geolocation) return no({ code: 'geo' }); navigator.geolocation.getCurrentPosition(x => { const p = [Math.round(x.coords.latitude * 100) / 100, Math.round(x.coords.longitude * 100) / 100]; nearest(p)[1] > 80 ? no({ code: 'geo_far' }) : ok(p); }, () => no({ code: 'geo' }), { timeout: 15000, maximumAge: 6e5 }); });
const placeB = p => `<button type="button" class="plc" data-a="place">${ic('pin')}<span>${esc(placeT(p))}</span>${ic('down')}</button>`, kmB = p => `<div class="kms" role="group" aria-label="${t('radius')}">${KMS.map(k => `<button type="button" data-a="km" data-k="${k}" aria-pressed="${+p.km === k && !!(p.region || p.near)}">${k} ${t('km')}</button>`).join('')}</div>`;
const goPlace = p => { setP(p); const { r, q } = cur(); if (r === 's') { const { region, near, km, ...o } = q; o.q = $('[data-f=find] [name=q]')?.value ?? q.q; location.hash = '#/s?' + qs({ ...o, ...placeQ(p) }); } else show(1); };

/* ---- bo'laklar ---- */
const src = s => s.startsWith('/uploads/') ? server + s : s.replace(/^(p|ic)\//, '$1-'), cat = id => conf.cats.find(c => c.id === id), cn = c => c ? c.n[L()] || c.n[0] : '—';
const imageAttr = path => (HB.sharedTest || (HB.market && token)) && path.startsWith('/uploads/') ? privateImage(path) : `src="${esc(src(path))}"`;
const pic = (s, a, eager = false) => s?.startsWith('demo:') ? `<img src="p-${esc(s.slice(5).replace(/^p\//, ''))}.jpg" alt="${esc(a || '')}" loading="${eager ? 'eager' : 'lazy'}">` : s ? `<img ${imageAttr(s)} alt="${esc(a || '')}" loading="${eager ? 'eager' : 'lazy'}">` : '';
const nf = x => new Intl.NumberFormat('ru').format(+x || 0), money = l => l.price == null ? t('neg') : new Intl.NumberFormat('ru').format(l.price) + ' ₼';
const day = x => { const d = new Date(x), n = new Date(), s = d.toDateString(); if (s === n.toDateString()) return t('today'); n.setDate(n.getDate() - 1); return s === n.toDateString() ? t('yest') : d.toLocaleDateString('ru'); }, hm = x => new Date(x).toLocaleTimeString('ru', { hour: '2-digit', minute: '2-digit' });
const ageT = l => l.age != null ? l.age + ' ' + t(l.ageU === 'y' ? 'yr' : 'mon') : '', bits = l => [l.sex && t(l.sex), ageT(l), l.qty > 1 && l.qty + ' ' + unit(l)].filter(Boolean).join(', '), unit = l => t(cat(l.cat)?.goods || l.cat === 'bees' ? 'pcs' : 'head');
const cardH = l => `<article class="li lot">
  <a href="#/l/${esc(l.id)}">
    <div class="ph">${pic(l.img, l.title)}
      ${l.status === 'sold' ? `<span class="vip sold">${t('st_sold')}</span>` : l.vip ? `<span class="vip">${ic('crown')}${t('vip')}</span>` : ''}
      ${l.demo ? `<span class="sample">${t('demo')}</span>` : ''}
      ${l.n > 1 ? `<span class="shots">${ic('cam')}${l.n}</span>` : ''}
    </div>
    <div class="lot-copy">
      ${l.needsPublication ? publicationBadge(l) : ''}
      <b>${money(l)}</b><span class="t">${esc(l.title)}</span>
      <small>${ic('pin')}<span>${esc(city(l.region))}</span>${l.km != null ? `<i class="km">${l.km} ${t('km')}</i>` : ''}</small>
      <small class="details-line">${l.vet ? `<span class="checked" title="${t('docs')}" aria-label="${t('docs')}">${ic('ok')}</span>` : ''}${esc(bits(l) || day(l.at))}</small>
    </div>
  </a>
  <button class="hrt${favs.has(l.id) ? ' on' : ''}" data-a="fav" data-id="${esc(l.id)}" aria-pressed="${favs.has(l.id)}" aria-label="${t('favs')}">${ic('heart')}</button>
</article>`;
const CP = { cattle: 'cersi2', sheep: 'suru2', goat: 'keci', horse: 'keher', poultry: 'toyuq', rabbit: 'dovsan', cat: 'pisik', dog: 'it', birds: 'korella', bees: 'ari', feed: 'ot' }, catPic = c => c.img ? `<img ${imageAttr(c.img)} alt="">` : CP[c.id] ? `<img src="p-${CP[c.id]}.jpg" alt="">` : `<img src="ic-${esc(c.ic)}.svg" alt="">`;
const GP = { cattle: 'cersi2', small: 'suru2', horse: 'keher', bird: 'toyuq', pet: 'it', other: 'ari' }, gn = g => g?.n[L()] || t('w_any'), inG = id => conf.cats.filter(c => c.g === id), groups = () => GROUPS.map(g => ({ ...g, cats: inG(g.id) })).filter(g => g.cats.length);
const gPic = g => g.cats.length === 1 ? catPic(g.cats[0]) : `<img src="p-${GP[g.id]}.jpg" alt="">`;
/* hayvon haqidagi to'liq ma'lumot: bo'lim -> [nomi, qiymati] */
const specV = (s, x) => s.t === 'bool' ? t('aye') : s.t === 'sel' ? t('o_' + x) : x + (s.u ? ' ' + t(s.u) : '');
const facts = l => { const c = cat(l.cat), x = l.x || {}, an = !c?.goods, S = { main: [[t('cat'), cn(c)], [t('breed'), l.breed], [t('sex'), l.sex && t(l.sex)], [t('age'), ageT(l)], [t('weight'), l.weight], [t('qty'), l.qty > 1 || !an ? l.qty : '']], health: an ? [[t('vet'), t(l.vet ? 'yes' : 'nob')]] : [], prod: [], deal: [[t('deliv_s'), t(l.delivery ? 'yes' : 'nob')], [t('place'), l.place]] }; for (const s of SPECS) if (x[s.id] !== undefined) S[s.s].push([t('x_' + s.id), specV(s, x[s.id])]); return Object.entries(S).map(([k, a]) => [k, a.filter(r => r[1])]).filter(r => r[1].length); };
const specF = (id, x = {}) => { const by = {}; for (const s of specsFor(cat(id))) (by[s.s] ||= []).push(s); return Object.entries(by).map(([k, a]) => `<div class="f"><h3>${t('sp_' + k)}</h3><div class="spf">${a.filter(s => s.t !== 'bool').map(s => `<div class="${s.t === 'text' ? 'full' : ''}${s.f ? ' fo' : ''}">${s.t === 'sel' ? `<label>${t('x_' + s.id)}<select name="x_${s.id}">${opts(optsOf(s, cat(id)).map(o => [o, t('o_' + o)]), x[s.id], t('choose'))}</select></label>` : inp('x_' + s.id, t('x_' + s.id) + (s.u ? ', ' + t(s.u) : ''), s.t === 'num' ? `type="number" inputmode="decimal" min="0" max="${s.max}"` : `maxlength="${s.max}"${T['p_' + s.id] ? ` placeholder="${t('p_' + s.id)}"` : ''}`, x[s.id])}</div>`).join('')}</div>${a.some(s => s.t === 'bool') ? `<div class="tick">${a.filter(s => s.t === 'bool').map(s => `<label class="c${s.f ? ' fo' : ''}"><input type="checkbox" name="x_${s.id}"${x[s.id] ? ' checked' : ''}>${t('x_' + s.id)}</label>`).join('')}</div>` : ''}</div>`).join(''); };


const st = s => `<span class="st ${esc(s)}">${t('st_' + s)}</span>`, empty = `<p class="wait">`, opts = (a, x, none) => (none !== undefined ? `<option value="">${esc(none)}</option>` : '') + a.map(o => { const [k, n] = Array.isArray(o) ? o : [o, o]; return `<option value="${esc(k)}"${String(x ?? '') === String(k) ? ' selected' : ''}>${esc(n)}</option>`; }).join('');
const inp = (n, l, a = '', x = '') => `<label>${l}<input name="${n}" ${a} value="${esc(x ?? '')}"></label>`, chk = (n, l, on) => `<label class="c"><input type="checkbox" name="${n}"${on ? ' checked' : ''}>${l}</label>`;
const ava = (u, k = '') => `<span class="ava ${k}">${u?.av ? `<img ${imageAttr(u.av)} alt="">` : esc((u?.name || '?')[0])}</span>`;
/* bitta rasm yuklash maydoni: profil, toifa, shikoyat, bosh sahifa */
const upl = (n, l, x = '', k = '') => `<div class="up ${k}"><span class="upv">${x ? `<img ${imageAttr(x)} alt="">` : ic('cam')}</span><span class="g"><b>${l}</b><span class="row w"><label class="b">${t(x ? 'chph' : 'addph')}<input type="file" accept="image/*" data-c="one"></label><button type="button" class="red" data-a="noPic"${x ? '' : ' hidden'}>${t('del')}</button></span></span><input type="hidden" name="${n}" value="${esc(x)}"></div>`;
const langs = () => `<div class="seg" role="group" aria-label="${t('lang')}">${[['az', 'Azərbaycan'], ['ru', 'Русский']].map(([k, n]) => `<button type="button" data-a="lang" data-k="${k}" aria-pressed="${lang === k}">${n}</button>`).join('')}</div>`, themes = () => `<div class="sw" role="group" aria-label="${t('color')}">${THEMES.map(k => `<button type="button" data-a="theme" data-k="${k}" aria-pressed="${root.dataset.c === k}"><i class="c-${k}"></i>${t('c_' + k)}</button>`).join('')}</div>`, look = () => `<h3>${t('lang')}</h3>${langs()}<h3>${t('color')}</h3>${themes()}<label class="c"><input type="checkbox" data-c="dark"${root.dataset.t === 'dark' ? ' checked' : ''}>${t('dark')}</label>`;
const val = f => { const o = {}; for (const e of f.elements) if (e.name && e.type !== 'file' && (e.type !== 'radio' || e.checked)) o[e.name] = e.type === 'checkbox' ? e.checked : e.value; return o; };
function ask(html, okT, red) { return new Promise(done => { const d = $('#dlg'); d.innerHTML = `<form method="dialog">${html}<div class="act"><button type="button" data-x>${t('close')}</button>${okT ? `<button class="${red ? 'red' : 'go'}" value="ok">${okT}</button>` : ''}</div></form>`; const f = d.firstChild; let r = null; f.onsubmit = e => { e.preventDefault(); if (f.querySelector('[value=ok]')?.disabled) return; r = val(f); d.close(); }; d.querySelector('[data-x]').onclick = () => d.close(); d.onclose = () => done(r); d.showModal(); readPhotos(d); }); }

function chrome(title) {
  const r = location.hash.split('?')[0].split('/')[1] || '', top = ['', 's', 'find', 'chats', 'me', 'new'].includes(r), dot = n => n ? `<i class="dot" style="font-style:normal">${n > 99 ? '99+' : n}</i>` : '', on = k => r === k || (k === 's' && r === 'find') ? ' class="on"' : '';
  $('#top').innerHTML = `<div>${top ? '' : `<button class="ib" data-a="back" aria-label="${t('back')}">${ic('back')}</button>`}${top ? `<a class="logo" href="#/">${HB.market && !NAT && !liveAndroid ? '<img class="nx-mark" src="icon-192.png" width="40" height="40" alt="">' : ''}<span class="wordmark">Naxir<b>.az</b></span></a>` : `<h1>${esc(title || '')}</h1>`}<span id="links"><a href="#/"${on('')}>${t('home')}</a><a href="#/s?${qs(placeQ())}"${on('s')}>${t('search')}</a><a href="#/chats"${on('chats')}>${t('chats')}</a></span>${me && me.role !== 'user' ? `<a class="ib b" href="#/admin" aria-label="${t('admin')}">${ic('shield')}${dot(queue)}</a>` : ''}<button class="lb" data-a="look" aria-label="${t('look')}"><i></i>${lang.toUpperCase()}</button><a class="ib b shortcut" href="#/favs" aria-label="${t('favs')}">${ic('heart')}</a><a class="ib b" href="#/notes" aria-label="${t('notes')}">${ic('bell')}${dot(un.notes)}</a><a class="ib b" id="tme" href="#/me" aria-label="${t('me')}">${ic('user')}</a>${mayPost() ? `<a class="b go" id="tadd" href="#/new">${ic('plus')}${t('add')}</a>` : ''}</div>`;
  $('#nav').innerHTML = [['', 'home', 'home'], ['s', 'search', 'search'], ['new', 'plus', 'add'], ['chats', 'chat', 'chats'], ['me', 'user', 'me']].filter(x => x[0] !== 'new' || mayPost()).map(([k, i, n]) => `<a href="#/${k === 's' ? 's?' + qs(placeQ()) : k}" class="${r === k || (k === 's' && r === 'find') ? 'on' : ''}${k === 'new' ? ' add' : ''}">${ic(i)}${t(n)}${k === 'chats' ? dot(un.chats) : ''}</a>`).join(''); document.title = title ? title + ' | Naxir.az' : 'Naxir.az';
}
const mayPost = () => conf?.post !== 'admin' || (me && can(me.role, 'listings.act')); const needLogin = () => { if (me) return true; LS.set(signInKey('next'), location.hash); location.hash = '#/login'; toast(t('loginneed')); return false; };
const consentUI = () => `<section class="metrics-prompt" aria-label="${t('statsPermission')}">
  <div><h3>${t('statsPermission')}</h3><p>${t('statsPurpose')} <a href="#/privacy">${t('priv')}</a></p></div>
  <div class="metrics-buttons">${['no','yes'].map(k => `<button type="button" data-a="consent" data-choice="${k}" aria-pressed="${!meter.undecided() && meter.enabled()===(k==='yes')}">${t(k==='yes'?'statsOn':'statsOff')}</button>`).join('')}</div>
</section>`;
const localNote = () => server ? '' : `<p class="note">${t(memoryOnly ? 'memoryOnly' : 'local')}${HB.web ? '' : ` <a href="#/server">${t('connect')}</a>`}</p>`;

/* ---- ekranlar ---- */
/* qadamli qidiruv oynasi: tanlanganlar shu yerda turadi */
let wz = {}; const wzQ = () => ({ ...wz, ...placeQ() });
const around = p => { const o = p.near ? LS.get('pt').split(',').map(Number) : CITIES.find(c => c[0] === p.region)?.slice(2), k = +p.km || (p.near ? 50 : 0); if (!o?.[1] || !k) return []; return CITIES.map(c => [c[L()], Math.round(distKm(o, [c[2], c[3]])), distKm(o, [c[2], c[3]]), c[0]]).filter(c => c[2] <= k && c[3] !== p.region).sort((a, b) => a[2] - b[2]); };
const aroundT = p => { const a = around(p); return !p.region && !p.near ? t('w_all') : !+p.km && !p.near ? `${t('w_only')}: ${city(p.region)}` : a.length ? `${t('w_in')}: ${[p.region && city(p.region), ...a.slice(0, 7).map(c => `${c[0]} (${c[1]} ${t('km')})`)].filter(Boolean).join(', ')}${a.length > 7 ? ` ${t('w_more')} ${a.length - 7}` : ''}` : t('w_no'); };
const wzT = () => [wz.cat ? cn(cat(wz.cat)) : wz.g ? gn(GROUPS.find(g => g.id === wz.g)) : t('w_any'), placeT(getP()), wz.q && `"${wz.q}"`, (wz.min || wz.max) && `${nf(wz.min || 0)}${wz.max ? '-' + nf(wz.max) : '+'} ₼`].filter(Boolean).join(' · ');
// Suggestions use only public catalogue values. No text is sent until a search is submitted.
const compareIds = new Set();
const searchLink = filters => '#/s?' + qs(filters);
function searchHints() {
  const field = $('[data-f=find] [name=q]'), panel = $('#suggest');
  if (!field || !panel || !field.addEventListener) return;
  const place = cur().r === 's' ? placeQ(qP(cur().q)) : placeQ();
  const suggestions = [];
  const add = (label, kind, attrs, values) => {
    suggestions.push({ label, kind, link: searchLink({ ...place, ...attrs }), terms: values.map(fold) });
  };
  for (const c of conf.cats) {
    add(cn(c), t('cat'), { cat: c.id }, c.n);
    for (const breed of c.breeds || []) add(breed, cn(c), { cat: c.id, breed }, [breed]);
  }
  for (const [az,ru] of CITIES)
    add(city(az), t('region'), { region: az, near: '', km: '' }, [az,ru]);
  const close = () => { panel.hidden = true; field.setAttribute('aria-expanded', 'false'); };
  function draw() {
    const term = fold(field.value.trim());
    if (!term) return close();
    const ranked = suggestions.map(s => ({
      ...s, score: Math.max(...s.terms.map(x => x === term ? 3 : x.startsWith(term) ? 2 : term.length > 2 && x.includes(term) ? 1 : 0))
    })).filter(s => s.score).sort((a,b) => b.score - a.score).slice(0,4);
    if (!ranked.length) return close();
    panel.innerHTML = ranked.map(s => `<a href="${esc(s.link)}">${ic('search')}<b>${esc(s.label)}</b><small>${esc(s.kind)}</small></a>`).join('');
    panel.hidden = false;
    field.setAttribute('aria-expanded', 'true');
  }
  field.addEventListener('input', draw);
  field.addEventListener('focus', draw);
  const wrap = panel.parentElement;
  wrap.addEventListener('focusout', e => { if (!wrap.contains(e.relatedTarget)) close(); });
  panel.addEventListener('mousedown', e => e.preventDefault());
  panel.addEventListener('click', close);
  wrap.addEventListener('keydown', e => {
    if (e.key === 'Escape' && !panel.hidden) { e.preventDefault(); field.focus(); close(); }
    else if (['ArrowDown','ArrowUp'].includes(e.key) && !panel.hidden) {
      e.preventDefault();
      const row = e.target.closest('a');
      const next = e.key === 'ArrowDown' ? row ? row.nextElementSibling : panel.firstElementChild : row?.previousElementSibling;
      (next || field).focus();
    }
  });
}
function quickFilters(q) {
  const choices = [['sort','new','newestQuick'], ['sort','cheap','cheapQuick'], ['delivery','1','deliveryQuick'],
    ['vet','1','withVet'], ['neg','1','neg'], ['swap','1','x_swap']];
  const links = choices.map(([key,val,label]) => {
    const active = q[key] === val;
    const href = searchLink({ ...q, [key]: active ? '' : val });
    return `<a href="${esc(href)}" class="fast${active ? ' picked' : ''}"${active ? ' aria-current="true"' : ''}>${active ? ic('ok') : ''}${t(label)}</a>`;
  });
  if (Object.keys(q).some(k => q[k] && !['region','km','near','q','cat','g'].includes(k)))
    links.unshift(`<a class="fast reset-filters" href="${esc(searchLink({q:q.q,g:q.g,cat:q.cat,...placeQ(qP(q))}))}">${ic('x')}${t('clearFilters')}</a>`);
  return `<div class="fast-row" data-no-swipe>${links.join('')}</div>`;
}
function resultCard(l) {
  return `<div class="choice-card">${cardH(l)}<button class="pick-ad" data-a="pickAd" aria-pressed="${compareIds.has(l.id)}" data-id="${esc(l.id)}" aria-label="${t('compareAds')} · ${esc(l.title)}"><span>${ic('ok')}</span>${t('compareAds')}</button></div>`;
}
function comparisonBar() {
  return `<div id="compare-bar"${compareIds.size ? '' : ' hidden'}><button type="button" class="lk" data-a="clearCompare">${t('clearAll')}</button><button type="button" class="go" data-a="compare">${t('compareAds')} · ${compareIds.size}/3</button></div>`;
}
function refreshCompare() {
  const bar = $('#compare-bar');
  if (bar) bar.outerHTML = comparisonBar();
  for (const b of document.querySelectorAll('[data-a=pickAd]')) b.setAttribute('aria-pressed',String(compareIds.has(b.dataset.id)));
}
function comparisonTable(items) {
  const row = (label,fn) => `<tr><th scope="row">${t(label)}</th>${items.map(l => `<td>${esc(fn(l) || '—')}</td>`).join('')}</tr>`;
  return `<h2>${t('compareAds')}</h2><div class="compare-table"><table><thead><tr><td></td>${items.map(l =>
    `<th scope="col"><a href="#/l/${esc(l.id)}">${pic(l.img)}${esc(l.title)}</a></th>`).join('')}</tr></thead>
    <tbody>${row('price_m',money)}${row('region',l=>city(l.region))}${row('breed',l=>l.breed)}${row('age',ageT)}
    ${row('weight',l=>l.weight && l.weight+' '+t('kg'))}${row('qty',l=>l.qty+' '+unit(l))}
    ${row('vet',l=>cat(l.cat)?.goods ? '' : t(l.vet?'yes':'nob'))}${row('deliv_s',l=>t(l.delivery?'yes':'nob'))}</tbody></table></div>`;
}

/* Administration uses the same roles, session and data as the marketplace. */
Object.assign(I, {
  chart:'<path d="M4 4v16h16M8 16v-5m5 5V5m5 11V8"/>',
  list:'<rect x="4" y="3" width="16" height="18" rx="3"/><path d="M8 8h8M8 12h8M8 16h4"/>',
  flag:'<path d="M5 21V4c5-4 9 4 15 0v11c-6 4-10-4-15 0"/>',
  team:'<circle cx="9" cy="8" r="3.5"/><path d="M2 20v-1a6.5 5 0 0 1 13 0v1M16 5a3 3 0 0 1 0 6m2 3q4 1 4 6"/>',
  tag:'<path d="M3 4h9l9 9-8 8-10-9Z"/><circle cx="8" cy="8" r="1"/>',
  time:'<path d="M4 10a8.5 8.5 0 1 1 1 7M3 4v6h6m3-3v6l3 1"/>',
  refresh:'<path d="M20 10a8 8 0 0 0-15-2M20 4v6h-6M4 14a8 8 0 0 0 15 2M4 20v-6h6"/>',
  exit:'<path d="M10 4H4v16h6M8 12h13m-5-5 5 5-5 5"/>',
  expand:'<path d="M6 18 18 6M7 6h11v11"/>'
});
const nxIcons = { overview:'grid', analytics:'chart', stats:'scale', queue:'shield', ads:'list', reports:'flag', users:'team', cats:'tag', log:'time', set:'sl' };
// Customers sign up and return to the action that brought them here.
// Reuse only the visible phone field when switching tabs, never the password.
function memberAccess(register) {
  const az = lang === 'az', posting = LS.get(signInKey('next')) === '#/new';
  const phone = $('.nx-member input[name=phone]')?.value || '';
  const title = posting ? t('newad') : register ? adText('Hesab yarat','Создать аккаунт') : adText('Hesaba giriş','Вход в аккаунт');
  const subtitle = posting
    ? adText('Elan vermək üçün qeydiyyatdan keçin və ya hesabınıza daxil olun.', 'Чтобы подать объявление, создайте аккаунт или войдите.')
    : adText('Elanlarınızı və mesajlarınızı bir yerdə idarə edin.', 'Управляйте объявлениями и перепиской в одном месте.');
  return `<section class="nx-member" aria-labelledby="nx-member-title" data-no-swipe>
    <header>
      <a href="#/" class="wordmark" aria-label="${adText('Bazara keç','Перейти на рынок')}">Naxir<b>.az</b></a>
      <button type="button" data-a="lang" data-k="${az?'ru':'az'}" aria-label="${az?'Русский':'Azərbaycan'}">${az?'RU':'AZ'}</button>
    </header>
    <div>
      <h1 id="nx-member-title">${title}</h1>
      <p>${subtitle}</p>
    </div>
    <nav class="nx-choice" aria-label="${adText('Hesab','Аккаунт')}">
      <a href="#/register"${register ? ' aria-current="page"' : ''}>${t('reg')}</a>
      <a href="#/login"${register ? '' : ' aria-current="page"'}>${t('login')}</a>
    </nav>
    <form data-f="${register?'register':'login'}" data-member novalidate>
      ${register ? inp('name',t('name'),'type="text" required autocomplete="name" minlength="2" maxlength="50"') : ''}
      <div class="nx-number">
        <label for="nx-phone">${t('phone')}</label>
        <input id="nx-phone" name="phone" type="tel" inputmode="tel" required autocomplete="${register?'tel':'username'}" autocapitalize="none" spellcheck="false" maxlength="48" value="${esc(phone)}" placeholder="050 123 45 67">
      </div>
      <small id="nx-format">${t('member_phone_help')}</small>
      <div class="nx-password">
        <label for="nx-password">${register?t('pass8'):t('pass')}</label>
        <input id="nx-password" name="password" type="password" required autocomplete="${register?'new-password':'current-password'}" ${register?'minlength="8" ':''}maxlength="128">
        <button type="button" data-a="memberPassword" aria-label="${adText('Şifrəni göstər','Показать пароль')}" aria-pressed="false">${ic('eye')}</button>
      </div>
      ${register ? `<div class="nx-agree">
        <input type="checkbox" name="agree" id="nx-agree" required>
        <label for="nx-agree">${az
          ? '<span><a href="#/rules" data-a="memberRules">Qaydalar</a> və <a href="#/privacy" data-a="memberPrivacy">məxfilik siyasəti</a> ilə razıyam.</span>'
          : '<span>Я принимаю <a href="#/rules" data-a="memberRules">правила</a> и <a href="#/privacy" data-a="memberPrivacy">политику конфиденциальности</a>.</span>'}</label>
      </div>` : ''}
      <p class="err" id="nx-error" role="alert"></p>
      <a class="b nx-recover" hidden href="${register?'#/login':'#/register'}">${register?t('login'):t('reg')}</a>
      <button class="go" type="submit">${register?adText('Hesab yarat','Создать аккаунт'):t('login')}</button>
      ${register ? `<p class="nx-note">${adText('Öz nömrənizi yazın. SMS təsdiqi yoxdur. Nömrəniz yalnız zənglərə icazə verdiyiniz elanlarda, hesaba daxil olmuş alıcılara göstərilir.', 'Укажите свой номер. Подтверждения по СМС нет. Номер увидят только вошедшие покупатели в тех объявлениях, где вы разрешите звонки.')}</p>` : ''}
    </form>
    <a class="nx-return" href="#/">${ic('back')}${adText('Bazara qayıt','Вернуться на рынок')}</a>
  </section>`;
}

// Check obvious client errors before using one of the server's limited attempts.
// The API still authenticates the user and enforces the registration policy.
async function memberRequest(f, register) {
  const data = val(f), route = register ? 'auth/register' : 'auth/login';
  if (register) data.lang = lang;
  if (!HB.market) return api('POST', route, data);
  if (staffPage) {
    if (register || cur().r !== 'admin') throw {code:'forbidden'};
    return api('POST', route, {phone:data.phone, password:data.password, entry:'admin'});
  }
  const error = f.querySelector('.err'), recovery = f.querySelector('.nx-recover');
  for (const input of f.elements) {
    if (input.getAttribute?.('aria-invalid') === 'true') {
      input.removeAttribute('aria-invalid');
      input.removeAttribute('aria-describedby');
    }
  }
  if (recovery) recovery.hidden = true;
  function report(code, field) {
    const input = field && f.elements.namedItem?.(field);
    if (input) {
      input.setAttribute('aria-invalid','true');
      input.setAttribute('aria-describedby','nx-error');
    }
    const recover = (register && code === 'phone_taken') || (!register && code === 'bad_login');
    if (recovery) recovery.hidden = !recover;
    if (error) {
      // Place the hint next to the field, also when the phone keyboard is open.
      const group = input?.closest('label,.nx-number,.nx-password,.nx-agree');
      if (group) group.after(error);
      else f.querySelector('button[type=submit]')?.before(error);
      if (recover && recovery) error.after?.(recovery);
      error.textContent = errT({code});
      error.scrollIntoView({block:'center'});
    }
    if (recover) recovery?.focus();
    else input?.focus();
    return null;
  }
  if (register) {
    data.name = (data.name || '').trim();
    if (data.name.length < 2) return report('member_name','name');
  }
  try { data.phone = phoneOf(data.phone); }
  catch { return report('member_phone','phone'); }
  if (!validMarketPhone(data.phone)) return report('member_phone','phone');
  if (!data.password) return report('member_password','password');
  if (register && data.password.length < 8) return report('weak_password','password');
  if (register && data.agree !== true) return report('need_agree','agree');
  try { return await api('POST', route, data); }
  catch (e) {
    if (e.code === 'slow_down') return report(register ? 'member_reg_limit' : 'member_login_limit');
    if (e.code === 'phone_taken' || e.code === 'bad_login') return report(e.code, 'phone');
    if (e.code === 'bad_phone') return report('member_phone','phone');
    throw e;
  }
}

function sharedSignIn(admin) {
  const az = lang === 'az';
  const title = admin ? t('admin') : adText('Heyvan bazarı','Рынок животных');
  return `<section class="nx-auth">
    <div class="nx-cover" aria-hidden="true"><img src="p-hero.jpg" alt=""></div>
    <div class="nx-access">
      <header><a href="${marketHome}" class="nx-home"><img src="icon-192.png" width="52" height="52" alt=""><span class="wordmark">Naxir<b>.az</b></span></a>
        <button type="button" data-a="lang" data-k="${az?'ru':'az'}" aria-label="${az?'Русский':'Azərbaycan'}">${az?'RU':'AZ'}</button>
      </header>
      <form data-f="login">
        <div><span class="nx-lock">${ic('shield')}${HB.market ? adText('Hesaba giriş','Вход в аккаунт') : adText('Qapalı sınaq','Закрытый тест')}</span><h1>${title}</h1></div>
        ${inp('phone',adText('İstifadəçi adı','Имя пользователя'),'type="text" required autocomplete="username" autocapitalize="none" spellcheck="false" maxlength="48"')}
        ${inp('password',t('pass'),'type="password" required autocomplete="current-password" maxlength="128"')}
        <p role="alert" class="err"></p>
        <button class="go">${t('login')}${ic('send')}</button>
        <a href="${admin || HB.market?marketHome:'#/admin'}">${admin || HB.market?adText('Bazara keç','Перейти на рынок'):t('admin')}</a>
      </form>
    </div>
  </section>`;
}

const liveAdmin = tab => ['overview','ads','queue'].includes(tab || 'overview');
const liveTime = () => `<span class="nx-checked"><span>${adText('Yeniləndi','Обновлено')}</span> <time data-live-time></time></span>`;
const refreshLabel = () => adText('Yenilə','Обновить');
function publicationBadge(l) {
  if (HB.market && l.needsPublication)
    return `<span class="st pending">${adText('Açıq deyil','Не опубликовано')}</span>`;
  if (HB.market && l.demo) return `<span class="st">${t('demo')}</span>`;
  if (HB.market && l.status === 'active')
    return `<span class="st active">${adText('Yayımda','Опубликовано')}</span>`;
  return st(l.status);
}
function liveBar(page, l) {
  if (!HB.market) return '';
  const label = page === 'mine' ? t('mine') : adText('Elanlar','Объявления');
  const intro = page === 'home' && me
    ? `<a class="b nx-mine" data-live-mine href="#/mine">${ic('list')}${t('mine')}</a>`
    : l ? publicationBadge(l) : `<strong>${label}</strong>`;
  const hint = l?.needsPublication ? adText('Elan yalnız sizə və idarəçilərə görünür. Dərc üçün təsdiq lazımdır.','Объявление видно только автору и администрации. Для публикации нужно одобрение.')
    : l?.status === 'pending' ? adText('Təsdiqdən sonra elan bazarda görünəcək.', 'После одобрения объявление появится на рынке.') : '';
  return `<div class="nx-live">${intro}${liveTime()}
     <button type="button" data-a="refreshAds" aria-label="${refreshLabel()}" title="${refreshLabel()}">${ic('refresh')}</button>
     ${hint ? `<p>${hint}</p>` : ''}</div>`;
}
function approvalSetting(enabled) {
  if (!HB.market) return `<p class="mut sm">${t('s_posth')}</p>`;
  return `<div class="nx-approval">
    <label class="c"><input type="checkbox" name="autoApprove"${enabled !== false ? ' checked' : ''} aria-describedby="nx-approval-help">
      ${adText('Elanları avtomatik dərc et','Публиковать объявления автоматически')}</label>
    <p class="mut sm" id="nx-approval-help">${adText(
      'Adi elanlar dərhal dərc olunur. Şübhəli elanlar yoxlamaya göndərilir. Bu seçimi söndürsəniz, bütün yeni satıcı elanları yoxlamadan keçəcək.',
      'Обычные объявления публикуются сразу, а подозрительные проходят проверку. Если отключить эту опцию, все новые объявления продавцов будут проходить проверку.')}</p>
  </div>`;
}
function approvalNotice(enabled) {
  if (!HB.market || typeof enabled !== 'boolean') return '';
  return `<div class="nx-approval row w">
    <strong>${enabled ? adText('Avtomatik dərc aktivdir','Автопубликация включена') : adText('Avtomatik dərc söndürülüb','Автопубликация отключена')}</strong>
    ${me.role === 'superadmin' ? `<a class="b" href="#/admin/set">${t('a_set')}</a>` : ''}
  </div>`;
}
function adminFrame(tabs, tab, content) {
  const live = HB.market && liveAdmin(tab);
  const label = k => k === 'overview' ? adText('İcmal','Обзор') : t('a_' + k);
  const test = HB.market || HB.sharedTest ? adText('Onlayn sınaq','Онлайн-тест') : HB.privateTest ? adText('Şəxsi sınaq','Личный тест') : !server ? adText('Yerli sınaq','Локальный тест') : '';
  const link = ([k]) => `<a href="#/admin/${k}"${tab === k ? ' aria-current="page" class="on"' : ''}>${ic(nxIcons[k])}${label(k)}${k === 'queue' ? '<b data-queue>' + queue + '</b>' : ''}</a>`;
  const parts = new Intl.DateTimeFormat('en-GB', {timeZone:'Asia/Baku',day:'numeric',month:'numeric',year:'numeric'}).formatToParts(new Date());
  const date = Object.fromEntries(parts.map(({type,value})=>[type,value]));
  const months = adText('yanvar fevral mart aprel may iyun iyul avqust sentyabr oktyabr noyabr dekabr','января февраля марта апреля мая июня июля августа сентября октября ноября декабря').split(' ');
  const today = [+date.day, months[+date.month - 1], date.year].join(' ');
  return `<div class="nx-shell">
    <aside class="nx-side">
      <div class="nx-brand"><a href="${marketHome}" class="wordmark"><img src="icon-192.png" width="44" height="44" alt=""><span>Naxir<b>.az</b></span></a><small>${t('admin')}</small>
        <a class="nx-home" href="${marketHome}">${ic('home')}${adText('Sayta keç','На сайт')}</a></div>
      <nav class="nx-links chips" aria-label="${t('admin')}">${tabs.map(link).join('')}</nav>
      <div class="nx-foot"><a class="nx-home" href="${marketHome}">${ic('home')}${adText('Sayta keç','На сайт')}${ic('expand')}</a>
      <div class="nx-id"><a href="#/me"><strong>${esc(me.name)}</strong><small>${t('r_' + me.role)}</small></a><button data-a="logout" title="${t('logout')}" aria-label="${t('logout')}">${ic('exit')}</button></div></div>
    </aside>
    <section class="nx-main"><header class="nx-head"><div><h1>${label(tab)}</h1><small>${esc(today)}</small>${live ? liveTime() : ''}</div>
      ${test ? `<span class="nx-test">${test}</span>` : ''}
      <button data-a="${live?'refreshAds':'again'}" title="${refreshLabel()}" aria-label="${refreshLabel()}">${ic('refresh')}</button>
      <button data-a="look" aria-label="${t('look')}">${lang.toUpperCase()}</button>
      <button class="nx-logout" data-a="logout" aria-label="${t('logout')}">${ic('exit')}</button>
    </header>${content}</section></div>`;
}
function adminOverview(d, listings) {
  const tiles = [
    ['ads?status=active','k_act',d.status.active || 0,'list'],
    ['queue','k_q',d.status.pending || 0,'time'],
    [can(me.role,'users') ? 'users' : '', 'a_users',d.users,'team'],
    ['reports','k_r',d.reports,'flag']
  ];
  const maximum = Math.max(1, ...d.days.map(x => x.l)), total = d.days.reduce((n,x) => n + x.l, 0);
  const date = new Intl.DateTimeFormat('ru', {day:'2-digit',month:'2-digit',timeZone:'Asia/Baku'});
  const more = (to, text) => `<a class="nx-more" href="#/admin/${to}">${text}${ic('send')}</a>`;
  const visitors = can(me.role,'analytics') ? `<div class="nx-visitors">
    <strong>${ic('chart')}${t('a_analytics')}</strong>
    <nav aria-label="${t('a_analytics')}">${[1,7,30].map(days =>
      `<a href="#/admin/analytics?days=${days}">${days === 1 ? adText('Bu gün','Сегодня') : days + adText(' gün',' дней')}</a>`
    ).join('')}</nav>
  </div>` : '';
  return `<div class="nx-tiles">${tiles.map(([to, key, n, icon]) => {
    const body = `<span>${ic(icon)}</span><div>${t(key)}<strong>${nf(n)}</strong></div>`;
    return to ? `<a href="#/admin/${to}">${body}${ic('expand')}</a>` : `<div>${body}</div>`;
  }).join('')}</div>
  ${visitors}
  <div class="nx-graphs">
    <article><div class="nx-title"><h2>${t('d14')}</h2><b>${nf(total)}</b></div>
      <div class="nx-bars">${d.days.map(({d:stamp,l},i) => {
        const day = date.format(new Date(stamp));
        return `<div title="${day} · ${l}" aria-label="${day} · ${l}"><i style="height:${100*l/maximum}%"><span>${l || ''}</span></i><small>${i%2 && i!==d.days.length-1 ? '' : day.split('.')[0]}</small></div>`;
      }).join('')}</div>
      <footer>${more('stats', t('a_stats'))}${d.status.pending ? more('queue', adText('Yoxlamaya keç','К проверке') + ' · ' + nf(d.status.pending)) : ''}</footer>
    </article>
    <article><div class="nx-title"><h2>${t('bycat')}</h2></div>
      <div class="nx-distribution">${d.cats.slice(0,5).map(([key,n]) => `<div><span>${esc(cn(cat(key)))}</span><i><b style="width:${100*n/Math.max(1,d.cats[0][1])}%"></b></i><strong>${nf(n)}</strong></div>`).join('') || `<p class="mut">${t('none')}</p>`}</div>
    </article>
  </div>
  <article class="nx-recent"><div class="nx-title"><h2>${adText('Son elanlar','Последние объявления')}</h2>${more('ads', t('all'))}</div>
    ${listings.items.slice(0,5).map(l => `<a class="nx-row" href="#/l/${esc(l.id)}">
      <span class="ph">${pic(l.img)}</span><div><strong>${esc(l.title)}</strong><small>${esc(city(l.region))}</small></div>
      <span class="nx-owner">${esc(l.owner)}</span><b>${money(l)}</b>${publicationBadge(l)}${ic('expand')}</a>`).join('') || `<p class="mut">${t('none')}</p>`}
  </article>`;
}

let form = null; const V = {
  async find() {
    const P = getP(), G = groups().find(g => g.id === wz.g), here = P.region || P.near, d = await api('GET', 'listings', geoQ(wzQ())), step = (n, h, p, b) => `<section class="box wz"><div class="wh"><i>${n}</i><div><h2>${t(h)}</h2><p class="mut sm">${t(p)}</p></div></div>${b}</section>`;
    const pb = (on, a, i, n) => `<button type="button" data-a="${a}" aria-pressed="${on}">${ic(i)}<span>${esc(n)}</span></button>`;
    return [t('search'), `<form class="narrow wf" data-f="wiz"><div><h1>${t('w_h')}</h1><p class="mut">${t('w_p')}</p></div>
    ${step(1, 'w1', 'w1p', `<div class="gs">${groups().map(g => `<button type="button" data-a="wg" data-k="${g.id}" aria-pressed="${wz.g === g.id}"><span class="ph">${gPic(g)}</span><b>${esc(gn(g))}</b></button>`).join('')}</div>${G?.cats.length > 1 ? `<div class="f wsub"><b>${t('w_sub')}</b><div class="wr">${[{ id: '' }, ...G.cats].map(c => `<button type="button" data-a="wc" data-k="${esc(c.id)}" aria-pressed="${(wz.cat || '') === c.id}">${c.id ? esc(cn(c)) : t('all')}</button>`).join('')}</div></div>` : ''}`)}
    ${step(2, 'w2', 'w2p', `<div class="wp">${pb(!here, 'anyP', 'grid', t('allaz'))}${pb(!!P.near, 'nearMe', 'aim', t('myplace'))}${pb(!!P.region, 'place', 'pin', P.region ? city(P.region) : t('w_city'))}</div>`)}
    ${step(3, 'w3', here ? 'w3p' : 'w3n', `${here ? `<div class="kmg wk">${[...(P.near ? [] : [0]), ...KMS].map(k => `<button type="button" data-a="km" data-k="${k}" aria-pressed="${(+P.km || 0) === k}">${k ? k + ' ' + t('km') : t('onlyc')}</button>`).join('')}</div>` : ''}<p class="wi">${ic('pin')}<span>${esc(aroundT(P))}</span></p>`)}
    ${step(4, 'w4', 'w4p', `${inp('q', t('w_word'), `type="search" data-c="wz" maxlength="80" placeholder="${t('w_wordp')}"`, wz.q)}<div class="two">${inp('min', t('price_m') + ', ' + t('from'), 'type="number" inputmode="decimal" min="0" step="any" data-c="wz"', wz.min)}${inp('max', t('to'), 'type="number" inputmode="decimal" min="0" step="any" data-c="wz"', wz.max)}</div>`)}
    <div class="wgo"><div class="row"><p><small>${t('w_sum')}</small><b id="wzt">${esc(wzT())}</b></p><button type="button" class="lk" data-a="wclr"${Object.values(wz).some(Boolean) || here ? '' : ' hidden'}>${t('clear')}</button></div><button class="go" id="wzb">${ic('search')}${t('show')} (${d.total} ${t('found')})</button></div></form>`];
  },
  async ''() {
    const P = getP(), pq = placeQ(P), here = P.region || P.near;
    const [d, nr] = await Promise.all([api('GET', 'listings', {}), here ? api('GET', 'listings', geoQ(pq)) : null]);
    // Real listings come first, even when the seeded examples have VIP badges.
    const marketAds = l => !HB.market || !l.demo && !l.needsPublication;
    const near = nr?.items.filter(marketAds).slice(0, 4) || [], displayed = new Set(near.map(x => x.id));
    const unseen = l => marketAds(l) && !displayed.has(l.id);
    const vip = d.items.filter(l => l.vip && unseen(l)).slice(0, 6);
    vip.forEach(l => displayed.add(l.id));
    const fresh = d.items.filter(unseen).sort((a, b) => b.at - a.at).slice(0, 12);
    const samples = HB.market ? d.items.filter(l => l.demo) : [];
    const more = h => `<a class="see-all" href="${h}">${t('all')}${ic('down')}</a>`;
    const section = (title, items, href, style = 'grid') => items.length ? `<section class="market-section">
      <div class="section-line"><h2>${title}</h2>${more(href)}</div>
      <div class="${style}">${items.map(cardH).join('')}</div></section>` : '';
    const guide = mayPost() ? ['how1', 'how2', 'how3'] : ['how1', 'how4', 'how5'];
    return ['', `<div class="market">
      <section class="cover">
        <img class="pasture" alt="" fetchpriority="high" ${imageAttr(conf.hero || 'p-hero.jpg')}>
        <div class="cover-copy">${placeB(P)}
          <h1>${t('h1a')} <span>${t('h1b')}</span></h1>
          <div class="finder"><form class="quick-search" data-f="find" autocomplete="off">
            <input name="q" maxlength="80" type="search" enterkeyhint="search" aria-controls="suggest" aria-expanded="false" placeholder="${t('lookupHint')}" aria-label="${t('find')}">
            <button class="go" aria-label="${t('dofind')}">${ic('search')}<span>${t('dofind')}</span></button>
          </form><div id="suggest" aria-label="${t('suggestTitle')}" hidden></div></div>
        </div>
      </section>
      <section class="market-section departments">
        <div class="section-line"><h2>${t('cats')}</h2>${more('#/find')}</div>
        <div class="gs">${groups().map(g => `<a href="#/s?${qs({ g: g.id, ...pq })}"><span class="ph">${gPic(g)}</span><b>${esc(gn(g))}</b></a>`).join('')}</div>
      </section>
      ${liveBar('home')}
      ${here ? section(`${t('nearby')} · ${esc(placeT(P))}`, near, '#/s?' + qs(pq)) || `<section class="box"><h2>${t('nearby')} · ${esc(placeT(P))}</h2><p class="mut">${t('nonear')}</p><button data-a="place">${t('widen')}</button></section>` : ''}
      ${section(t('vipads'), vip, '#/s', 'featured')}
      ${section(t('fresh'), fresh, '#/s?sort=new') || (vip.length || near.length || samples.length ? '' : `${empty}${t('none')}</p>`)}
      ${section(adText('Nümunə elanlar','Примеры объявлений'), samples, '#/s')}
      ${meter.undecided() && (!me || me.role === 'user') ? consentUI() : ''}
      ${localNote()}
      <details class="guide"><summary>${t('how')}${ic('down')}</summary>
        <ol class="how">${guide.map((k, i) => `<li><i>${i + 1}</i><span><b>${t(k)}</b><small>${t(k + 'p')}</small></span></li>`).join('')}</ol>
        <div class="act">${me ? '' : `<a class="b" href="#/register">${t('reg')}</a>`}${mayPost() ? `<a class="b go" href="#/new">${ic('plus')}${t('add')}</a>` : ''}</div>
      </details>
      <div class="market-foot">${androidDownload()}<a href="#/rules">${t('rules')}</a><a href="#/privacy">${t('priv')}</a><a href="#/delete-account">${t('delacc')}</a>${conf.support ? `<span>${esc(conf.support)}</span>` : ''}</div>
    </div>`];
  },
  async s(_, q) {
    if (q.cat && !q.g) q.g = cat(q.cat)?.g || ''; const d = await api('GET', 'listings', geoQ(q)), n = ['min', 'max', 'sex', 'vet', 'breed', 'use', 'preg','delivery','neg','swap'].filter(k => q[k]).length + (q.sort ? 1 : 0), P = qP(q), G = groups().find(g => g.id === q.g), to = o => '#/s?' + qs({ ...q, breed: '', use: '', ...o });
    return [q.cat ? cn(cat(q.cat)) : G ? gn(G) : t('search'), `<div class="sf">
    <div class="finder"><form class="find" data-f="find" autocomplete="off">${Object.entries(q).filter(([k]) => k !== 'q').map(([k, x]) => `<input type="hidden" name="${esc(k)}" value="${esc(x)}">`).join('')}<input name="q" maxlength="80" type="search" enterkeyhint="search" aria-controls="suggest" aria-expanded="false" value="${esc(q.q)}" placeholder="${t('find')}" aria-label="${t('find')}"><button class="go" aria-label="${t('search')}">${ic('search')}</button></form><div id="suggest" aria-label="${t('suggestTitle')}" hidden></div></div>
    <div class="pf2">${placeB(P)}<button class="${n ? 'on' : ''}" data-a="filter">${ic('sl')}${t('filter')}${n ? ' ' + n : ''}</button></div>${P.region || P.near ? kmB(P) + `<p class="mut sm">${esc(aroundT(P))}</p>` : ''}
    <div class="chips gc"><a class="b${G ? '' : ' on'}" href="${to({ g: '', cat: '' })}">${t('all')}</a>${groups().map(g => `<a class="b${q.g === g.id ? ' on' : ''}" href="${to({ g: g.id, cat: '' })}">${gPic(g)}${esc(gn(g))}</a>`).join('')}</div>${G?.cats.length > 1 ? `<div class="chips sc"><a class="b${q.cat ? '' : ' on'}" href="${to({ cat: '' })}">${t('all')}</a>${G.cats.map(c => `<a class="b${q.cat === c.id ? ' on' : ''}" href="${to({ cat: c.id })}">${esc(cn(c))}</a>`).join('')}</div>` : ''}
    ${quickFilters(q)}
    <div class="result-count"><b>${d.total} ${t('found')}${+P.km && !q.sort ? ', ' + t('nearfirst') : ''}</b>
    <button class="lk" data-a="toWiz">${t('switchSearch')}</button>
    <button class="lk" data-a="saveS">${ic('bell')}${t('save_s')}</button></div></div>
    ${d.items.length ? `<section class="grid" id="gr">${d.items.map(resultCard).join('')}</section>${d.more ? `<button data-a="more" data-p="1">${t('more')}</button>` : ''}` :
      `<div class="none"><p class="mut">${t(+P.km ? 'nonear' : 'nofound')}</p>
      <div class="row w">${+P.km ? KMS.filter(k => k > P.km).slice(0,2).map(k => `<button data-a="km" data-k="${k}">${k} ${t('km')}</button>`).join('') : ''}
      <a class="b" href="#/s">${t('clearFilters')}</a>${mayPost() ? `<a class="b go" href="#/new">${t('add')}</a>` : ''}</div></div>`}
    ${comparisonBar()}`];
  },
  async l([id]) {
    const l = await api('GET', 'listings/' + id, { ...geoQ(placeQ()), similar: '1' }), c = cat(l.cat), far = l.km != null ? `${l.km} ${t('km')}` : '', big = [['pin', city(l.region) + (far ? ', ' + far : '')], ['cal', ageT(l) || l.breed || cn(c)], ['scale', l.weight ? l.weight + ' ' + t('kg') : l.qty + ' ' + unit(l)]], pills = [[!c?.goods && l.vet && t('vet'), 'gr'], [l.x?.vacc && t('vaccd'), 'gr'], [l.x?.milk && `${l.x.milk} ${t('lday')} ${t('milkw')}`, 'bl'], [l.x?.preg && t('x_preg'), 'am'], [l.delivery && t('deliv'), 'bl'], [l.x?.swap && t('x_swap')], [l.neg && t('neg'), 'am']].filter(x => x[0]), F = facts(l);
    const sim = l.similar || [];
    return [l.title, `${liveBar('detail',l)}${l.status !== 'active' && (!HB.market || l.reason) ? `<p class="note r">${t('st_' + l.status)}${l.reason ? ': ' + esc(T['w_' + l.reason] ? t('w_' + l.reason) : l.reason) : ''}</p>` : ''}<div class="lay"><div>${listingGallery(l)}${l.desc ? `<div class="box des"><h3>${t('desc')}</h3><p class="pre">${esc(l.desc)}</p><span class="mut sm">${day(l.at)}, ${l.views} ${t('views').toLowerCase()}</span></div>` : ''}${F.map(([k, a]) => `<div class="box fx"><h3>${t('sp_' + k)}</h3><dl>${a.map(([n, x]) => `<div><dt>${esc(n)}</dt><dd>${esc(x)}</dd></div>`).join('')}</dl></div>`).join('')}</div>
    <div><div class="box"><h1>${esc(l.title)}</h1><span class="price">${money(l)}</span>${l.demo ? `<span class="st">${t('demo')}</span>` : ''}<div class="tl">${big.map(([i, x]) => `<div>${ic(i)}<span>${esc(x)}</span></div>`).join('')}</div>${pills.length ? `<div class="pls">${pills.map(([x, k]) => `<span class="${k || ''}">${ic('ok')}${esc(x)}</span>`).join('')}</div>` : ''}</div>
    <a class="box sel" href="#/u/${esc(l.uid)}">${ava(l.seller)}<span class="f" style="gap:1px"><b>${esc(l.seller?.name)}</b><span class="mut sm">${l.seller?.verified ? t('verified') : t('seller')}, ${l.seller?.n} ${t('found')}</span></span></a>${listingContact(l)}${l.mine ? '' : `<button class="lk" data-a="report" data-t="listing" data-id="${esc(l.id)}">${t('report')}</button>`}${l.flags && can(me?.role, 'listings.act') ? modBtns(l) : ''}</div></div>${sim.length ? `<section class="f"><h2>${t('sim')}</h2><div class="grid">${sim.map(cardH).join('')}</div></section>` : ''}`];
  },
  async new() { if (!needLogin()) return; if (!mayPost()) return [t('newad'), `<div class="box narrow"><h2>${t('e_admin_only')}</h2>${conf.support ? `<p>${t('s_sup')}: ${esc(conf.support)}</p>` : ''}</div>`]; return [t('newad'), openAdDraft()]; },
  async edit([id]) {
    if (!needLogin()) return;
    const g = gen, l = await api('GET', 'listings/' + id);
    if (g !== gen) return;
    if (l.demo || (l.mine ? l.status === 'hidden' : !can(me.role, 'listings.act'))) throw { code: 'forbidden' };
    form = { id, imgs: [...l.imgs], pt: l.pt || null, own: !!l.mine };
    return [t('editad'), adForm(l)];
  },
  async mine() { if (!needLogin()) return; const d = await api('GET', 'mine'); return [t('mine'), liveBar('mine') + (d.items.length ? `<div class="grid">${d.items.map(l => `<div class="li"><a href="#/l/${esc(l.id)}"><div class="ph">${pic(l.img, l.title)}</div><div>${publicationBadge(l)}<b>${money(l)}</b><span class="t">${esc(l.title)}</span><small>${l.views} ${t('views').toLowerCase()}${HB.market ? '' : `, ${l.calls} ${t('calls')}`}</small>${l.reason ? `<small class="err">${esc(l.reason)}</small>` : ''}</div></a><div class="tx">${l.status !== 'hidden' ? `<a class="b" href="#/edit/${esc(l.id)}">${t('edit')}</a>` : ''}${l.status === 'active' ? `<button data-a="status" data-to="sold" data-id="${esc(l.id)}">${t('sold_b')}</button>` : ''}${['expired', 'sold'].includes(l.status) ? `<button data-a="status" data-to="renew" data-id="${esc(l.id)}">${t('renew')}</button>` : ''}<button class="red" data-a="delAd" data-id="${esc(l.id)}">${t('del')}</button></div></div>`).join('')}</div>` : `${empty}${t('none')}</p>${mayPost() ? `<a class="b go" href="#/new">${t('add')}</a>` : ''}`)]; },
  async favs() { if (!needLogin()) return; const d = await api('GET', 'favs'); favs = new Set(d.ids); return [t('favs'), d.items.length ? `<div class="grid">${d.items.map(cardH).join('')}</div>` : `${empty}${t('none')}</p>`]; },
  async chats() {
    if (!needLogin()) return;
    const g = gen, d = await api('GET', 'convs');
    if (g !== gen) return;
    let rows = inboxRows(d.items), polling = false;
    const updateBadge = items => {
      un.chats = items.reduce((sum, item) => sum + (item.unread || 0), 0);
    };
    updateBadge(d.items);
    // Update only the list so the active search and keyboard stay in place.
    timer = setInterval(async () => {
      if (g !== gen || polling || document.hidden) return;
      polling = true;
      try {
        const data = await api('GET', 'convs');
        if (g !== gen) return;
        const html = inboxRows(data.items);
        if (html === rows) return;
        if (!html || !rows) return show(1);
        rows = html;
        updateBadge(data.items);
        $('#chat-list').innerHTML = rows; readPhotos($('#chat-list'));
        filterConversations();
        chrome(t('chats'));
      } catch (e) { if (g === gen && e.code === 'login') needLogin(); }
      finally { polling = false; }
    }, 9000);
    const search = chatLabel('Ad, elan və ya son mesaj', 'Имя, объявление или последнее сообщение');
    const unread = d.items.filter(c => c.unread).length;
    return [t('chats'), `<section class="inbox narrow"><h1>${t('chats')}</h1>${rows ? `
      <label class="inbox-search">${ic('search')}<input type="search" id="chat-query" placeholder="${search}" aria-label="${search}" maxlength="90" autocomplete="off"></label>
      <div class="inbox-filter" role="group" aria-label="${t('filter')}">
        <button type="button" data-a="chatFilter" data-only="all" aria-pressed="true">${t('all')} <span id="chat-total">${d.items.length}</span></button>
        <button type="button" data-a="chatFilter" data-only="unread" aria-pressed="false">${chatLabel('Oxunmamış', 'Непрочитанные')} <span id="chat-unread">${unread}</span></button>
      </div>
      <div class="lst" id="chat-list">${rows}</div>
      <div class="no-chats" id="chat-empty" role="status" hidden><p>${chatLabel('Uyğun söhbət tapılmadı.', 'Подходящих чатов нет.')}</p>
        <button type="button" data-a="chatFilter" data-only="reset">${chatLabel('Hamısını göstər', 'Показать все')}</button></div>`
      : `<div class="first-chat">${ic('chat')}<h2>${t('noMessages')}</h2><p>${t('firstMessage')}</p><a class="b go" href="#/s">${t('browse')}</a></div>`}</section>`];
  },
  async chat([id]) {
    if (!needLogin()) return;
    const g = gen, path = 'convs/' + id, c = await api('GET', path);
    if (g !== gen) return;
    un.chats = Math.max(0, un.chats - (c.unread || 0));
    let polling = false;
    timer = setInterval(async () => {
      if (g !== gen || polling || document.hidden) return;
      const box = $('.ms');
      if (!box) return;
      const before = box.lastElementChild;
      polling = true;
      try {
        const d = await api('GET', path);
        if (g !== gen || before !== box.lastElementChild) return;
        if (d.canSend !== c.canSend || d.blocked !== c.blocked) return show(1);
        const latest = d.msgs[d.msgs.length - 1];
        if (latest?.id !== before?.dataset.id || d.msgs.length !== box.childElementCount)
          refreshMessages(box, d.msgs);
        if (un.chats && d.unread) { un.chats = Math.max(0, un.chats - d.unread); chrome(c.other.name); }
      } catch (e) { if (g === gen && e.code === 'login') needLogin(); }
      finally { polling = false; }
    }, 4000);
    setTimeout(() => {
      if (g !== gen) return;
      const stream = $('.chat-stream');
      if (!stream) return;
      const composer = $('.thread .say textarea');
      if (composer?.value) resizeComposer(composer);
      scrollTo(0, 0);
      endOfChat();
      stream.addEventListener('scroll', () => {
        if (g === gen && atChatEnd(stream)) $('#new-replies').hidden = true;
      }, { passive: true });
    });
    const peer = esc(c.other.id), l = c.listing;
    const head = l ? `<a href="#/l/${esc(l.id)}"><span class="ph">${pic(l.img)}</span><span><b>${esc(l.title)}</b><small>${money(l)}${l.region ? ' · ' + esc(city(l.region)) : ''}</small></span></a>`
      : `<div>${ava(c.other)}<b>${esc(c.other.name)}</b></div>`;
    const blocked = c.canSend === false;
    const mode = !l ? 'generic' : l.uid && l.uid === me.id ? 'seller' : 'buyer';
    const controls = peer ? `<details class="chat-actions"><summary aria-label="${chatLabel('Söhbət seçimləri','Действия с чатом')}">${ic('shield')}</summary>
      <div><button data-a="blockU" data-id="${peer}">${t(c.blocked ? 'unblock' : 'block')}</button><button class="red" data-a="report" data-t="user" data-id="${peer}">${t('report')}</button></div></details>` : '';
    return [c.other.name, `<div class="thread narrow">
      <div class="chat-head">${head}${controls}</div>
      <div class="chat-window">
        <div class="chat-stream" tabindex="0" aria-label="${t('chats')}">
          <p class="chat-safety">${ic('shield')}${t(server ? 'safe' : 'testConversation')}</p>
          <div class="ms" role="log" aria-label="${t('chats')}" aria-live="polite" aria-relevant="additions">${c.msgs.map(msgH).join('')}</div>
        </div>
        <button type="button" data-a="chatEnd" id="new-replies" hidden>${chatLabel('Yeni mesaj', 'Новое сообщение')}${ic('down')}</button>
      </div>
      ${blocked ? `<p class="note">${t('e_chat_blocked')}</p>` : `<form class="say" data-f="say" data-id="${esc(id)}">
        ${chatReplies(mode)}
        <label class="b" aria-label="${t('addph')}">${ic('cam')}<input type="file" accept="image/*" data-c="chatpic" data-id="${esc(id)}" aria-label="${t('addph')}"></label>
        <textarea name="text" rows="1" maxlength="1000" autocomplete="off" placeholder="${t('msg_p')}" aria-label="${t('msg_p')}">${esc(chatDrafts.get(id))}</textarea>
        <button class="go" aria-label="${t('send')}">${ic('send')}</button>
      </form>`}
    </div>`];
  },
  async notes() { if (!needLogin()) return; const d = await api('GET', 'notes'); if (un.notes) { await api('POST', 'notes'); un.notes = 0; } return [t('notes'), d.items.length ? `<div class="lst">${d.items.map(n => `<a href="${n.k === 'queue' && (!HB.market || staffPage) ? '#/admin/queue' : n.ref ? '#/l/' + esc(n.ref) : '#/notes'}"><span class="g${n.read ? '' : ' un'}"><span>${t('n_' + n.k)}</span><span class="mut sm">${esc(T['w_' + n.txt] ? t('w_' + n.txt) : n.txt)}</span></span><small class="mut">${day(n.at)}</small></a>`).join('')}</div>` : `${empty}${t('none')}</p>`]; },
  async me() {
    const updates = liveAndroid ? `<div class="lst"><a data-update href="https://topmuslimtraders-ai.github.io/naxir-az/check-update">${ic('time')} ${adText('Yeniləmələri yoxla','Проверить обновления')} <small class="mut">v${esc(liveAndroid)}</small></a></div>` : '';
    const common = `${updates}${androidDownload()}<div class="box f">${look()}</div>${consentUI()}<div class="lst"><a href="#/rules">${t('rules')}</a><a href="#/privacy">${t('priv')}</a>${HB.web ? '' : `<a href="#/server">${t('server')}</a>`}${conf.support ? `<span>${t('s_sup')}: ${esc(conf.support)}</span>` : ''}</div>`;
    if (HB.market && !me) return [t('me'), `<div class="narrow f">
      <div class="box f"><h2>${adText('Heyvan bazarı','Рынок животных')}</h2>
      <p class="mut">${adText('Elan vermək və yazışmaq üçün telefon nömrənizlə hesab yaradın və ya daxil olun.', 'Чтобы размещать объявления и общаться, зарегистрируйтесь по номеру телефона или войдите.')}</p>
      <div class="nx-join"><a class="b go" href="#/register">${t('reg')}</a><a class="b" href="#/login">${t('login')}</a></div></div>${common}
      </div>`];
    if (!me) return [t('me'), `<div class="narrow f">${localNote()}${!server || HB.privateTest ? `<a class="b" href="#/admin">${ic('shield')}${t('admin')}</a>` : ''}<div class="act"><a class="b go" href="#/login">${t('login')}</a><a class="b" href="#/register">${t('reg')}</a></div>${common}</div>`];
    const s = (await api('GET', 'searches')).items;
    return [t('me'), `<div class="narrow f">${localNote()}<div class="box sel">${ava(me, 'big')}<span class="f" style="gap:4px"><h1>${esc(me.name)}</h1><span class="mut">${esc(me.phone)}</span>${me.role !== 'user' ? `<span class="st active">${t('r_' + me.role)}</span>` : ''}</span></div>${me.role !== 'user' ? `<a class="b go" href="#/admin">${ic('shield')}${t('admin')}${queue ? ` (${queue})` : ''}</a>` : ''}<div class="lst"><a href="#/mine">${t('mine')}</a><a href="#/favs">${t('favs')}</a><a href="#/notes">${t('notes')}</a></div>${s.length ? `<h3>${t('searches')}</h3><div class="lst">${s.map(x => `<span><a class="g" href="#/s?${qs(x.q)}">${esc([x.q.q, x.q.cat && cn(cat(x.q.cat)), x.q.g && !x.q.cat && gn(GROUPS.find(g => g.id === x.q.g)), x.q.breed, x.q.delivery && t('deliv'), x.q.neg && t('neg'), x.q.swap && t('x_swap'), x.q.vet && t('withVet'), x.q.region && city(x.q.region), x.q.km && x.q.km + ' ' + t('km'), x.q.min || x.q.max ? `${x.q.min || 0}-${x.q.max || '...'} ₼` : ''].filter(Boolean).join(', ') || t('all'))}</a><button class="ib" data-a="delS" data-id="${esc(x.id)}" aria-label="${t('del')}">${ic('x')}</button></span>`).join('')}</div>` : ''}<form class="box" data-f="me">${upl('av', t('avatar'), me.av, 'rnd')}${inp('name', t('name'), 'maxlength="50" required', me.name)}<label>${t('region')}<select name="region">${opts(cityO(), me.region, t('choose'))}</select></label>${HB.market ? '' : chk('wa', t('hasWa'), me.wa)}${chk('farm', t('farm'), me.farm)}<button class="go">${t('save')}</button></form>${common}<div class="lst"><button data-a="chpass">${t('chpass')}</button><button data-a="logout">${t('logout')}</button><button class="red" data-a="delMe">${t('delacc')}</button></div></div>`];
  },
  async login() { return [t('login'), `<div class="narrow f"><form class="box" data-f="login">${inp('phone', t('phone'), 'type="tel" autocomplete="username" required placeholder="050 000 00 00"')}${inp('password', t('pass'), 'type="password" autocomplete="current-password" required')}<p class="err" role="alert"></p><button class="go">${t('login')}</button></form><a class="b" href="#/register">${t('noacc')}</a></div>`]; },
  async register() { return [t('reg'), `<div class="narrow f"><form class="box" data-f="register">${inp('name', t('name'), 'autocomplete="name" maxlength="50" required')}${inp('phone', t('phone'), 'type="tel" autocomplete="username" required placeholder="050 000 00 00"')}${inp('password', t('pass8'), 'type="password" autocomplete="new-password" minlength="8" required')}${chk('agree', t('agree'))}<div class="row w"><a class="more" href="#/rules">${t('rules')}</a><a class="more" href="#/privacy">${t('priv')}</a></div><p class="err" role="alert"></p><button class="go">${t('reg')}</button></form><a class="b" href="#/login">${t('hasacc')}</a></div>`]; },
  async u([id]) { const x = await api('GET', 'users/' + id), d = await api('GET', 'listings', { seller: id }); return [x.name, `<div class="box"><div class="sel">${ava(x, 'big')}<h1>${esc(x.name)}</h1></div>${x.verified ? `<span class="st active">${t('verified')}</span>` : ''}<span class="mut">${[city(x.region), t('since') + ' ' + new Date(x.since).toLocaleDateString('ru')].filter(Boolean).map(esc).join(', ')}</span>${me?.id !== id ? `<div class="act"><button data-a="blockU" data-id="${esc(id)}">${t(x.blocked ? 'unblock' : 'block')}</button><button class="red" data-a="report" data-t="user" data-id="${esc(id)}">${t('report')}</button></div>` : ''}</div><h2>${t('s_ads')}</h2>${d.items.length ? `<div class="grid">${d.items.map(cardH).join('')}</div>` : `${empty}${t('none')}</p>`}`]; },
  async rules() { return [t('rules'), `<div class="box narrow"><p class="pre">${esc(RULES[L()])}</p><p class="mut sm">${t('geon')}</p></div>`]; }, async privacy() { return [t('priv'), `<div class="box narrow"><p class="pre">${esc(HB.market ? t('marketPrivacy') : PRIV[L()])}</p>${conf.support ? `<p>${esc(conf.support)}</p>` : ''}<a class="b" href="#/delete-account">${t('delacc')}</a></div>`]; },
  async 'delete-account'() {
    return [t('delacc'), `<section class="box narrow"><h1>${t('delacc')}</h1><p>${t('deleteHelp')}</p>
      ${me ? `<button class="red" data-a="delMe">${t('delacc')}</button>` : `<button class="go" data-a="loginToDelete">${t('login')}</button>`}
      ${conf.support ? `<p>${t('s_sup')} · ${esc(conf.support)}</p>` : ''}
      <a href="#/privacy">${t('priv')}</a></section>`];
  },
  async server() { return [t('server'), `<form class="box narrow" data-f="server"><p>${t('srv_t')}</p>${inp('url', t('server'), 'type="text" inputmode="url" autocapitalize="off" placeholder="https://..."', server)}<p class="err" role="alert"></p><button class="go">${t('save')}</button></form>`]; },
  async admin([tab], q) {
    if (HB.market && !staffPage) return;
    if (!needLogin()) return;
    if (me.role === 'user') return [t('admin'), `<section class="box narrow"><h2>${t('admin')}</h2><p>${t('e_forbidden')}</p>
      <button data-a="switchAdmin">${adText('Hesabı dəyiş','Сменить аккаунт')}</button><a class="b" href="#/">${t('home')}</a></section>`];
    tab ||= 'overview';
    const tabs = [['overview','', 'stats'], ['analytics','a_analytics','analytics'], ['stats', 'a_stats', 'stats'], ['queue', 'a_queue', 'listings'], ['ads', 'a_ads', 'listings'], ['reports', 'a_reports', 'reports.see'], ['users', 'a_users', 'users'], ['cats', 'a_cats', 'cats'], ['log', 'a_log', 'audit'], ['set', 'a_set', '*']].filter(x => x[2] === '*' ? me.role === 'superadmin' : can(me.role, x[2]));
    if (!tabs.some(([key]) => tab === key)) throw { code: 'forbidden' };
    const act = can(me.role, 'listings.act'); let h = '';
    if (tab === 'overview') {
      const turn = gen;
      const [d, listings] = await Promise.all([api('GET','admin/stats'),api('GET','admin/listings')]);
      if (turn !== gen) return;
      queue = d.status.pending || 0;
      h = adminOverview(d, listings);
    }
    const hint = tab === 'users' ? adText('Ad və ya telefon','Имя или телефон') : adText('Elan, satıcı və ya telefon','Объявление, продавец или телефон');
    const sb = `<form class="find" data-f="aq" data-tab="${tab}">
      <input name="q" type="search" value="${esc(q.q)}" placeholder="${hint}" aria-label="${hint}">
      <button aria-label="${t('search')}">${ic('search')}</button>
    </form>`;
    const pg = d => {
      const page = Math.max(0, Math.floor(+q.page || 0));
      const pageLink = (p,label) => `<a class="b" href="#/admin/${tab}?${qs({ ...q, page:p })}">${t(label)}</a>`;
      return page || d.more ? `<div class="act">${page ? pageLink(page-1,'back') : '<span></span>'}${d.more ? pageLink(page+1,'more') : ''}</div>` : '';
    };
    const noItems = (icon, text) => `<article class="nx-blank">${ic(icon)}<strong>${q.q ? adText('Nəticə tapılmadı','Ничего не найдено') : text}</strong>
      ${q.q || q.status || +q.page ? `<a href="#/admin/${tab}">${adText('Filtrləri sıfırla','Сбросить фильтры')}</a>` : ''}</article>`;
    if (tab === 'analytics') {
      const turn = gen;
      const report = await api('GET', 'admin/analytics', {days:periodOf(q.days)});
      if (turn !== gen) return;
      lastReport = report;
      h = insights(report, lang, {metric,local: !server});
    }
    if (tab === 'stats') { const d = await api('GET', 'admin/stats'), S = d.status, mx = Math.max(1, ...d.days.map(x => x.l)), hb = (a, f) => { const m = Math.max(1, ...a.map(x => x[1])); return a.map(([k, n]) => `<div class="hb"><span>${esc(f(k))}</span><i style="width:${n / m * 100}%"></i><span>${n}</span></div>`).join('') || `<p class="mut">${t('none')}</p>`; };
      h = `<div class="kp">${[['k_q', S.pending || 0, 'queue'], ['k_r', d.reports, 'reports'], ['k_act', S.active || 0], ['k_u', d.users], ['k_s', S.sold || 0], ['k_v', d.views], ['k_c', d.calls], ['k_m', d.msgs]].map(([n, x, k]) => `<div class="${k && x ? 'al' : ''}"><b>${x}</b><span>${t(n)}</span></div>`).join('')}</div><div class="box"><h3>${t('d14')}</h3><div class="bars">${d.days.map(x => `<i style="height:${x.l / mx * 100}%" title="${new Date(x.d).toLocaleDateString('ru')}: ${x.l}"></i>`).join('')}</div><div class="row mut sm"><span>${new Date(d.days[0].d).toLocaleDateString('ru')}</span><span>${t('today')}: ${d.days[13].l}</span></div></div><div class="lay"><div class="box"><h3>${t('bycat')}</h3>${hb(d.cats, k => cn(cat(k)))}</div><div class="box"><h3>${t('byreg')}</h3>${hb(d.regions, city)}</div></div>`; }
    if (tab === 'queue' || tab === 'ads') {
      const review = tab === 'queue', turn = gen;
      const d = await api('GET', 'admin/listings', { ...q, status: review ? 'pending' : q.status || '' });
      if (turn !== gen) return;
      if (review && !q.q) queue = d.total;
      const filters = review ? '' : `<div class="chips">${['', 'active', 'pending', 'rejected', 'hidden', 'sold', 'expired'].map(s =>
        `<a class="b${(q.status || '') === s ? ' on' : ''}" href="#/admin/ads?${qs({ q: q.q, status: s })}">${s ? t('st_' + s) : t('all')}</a>`
      ).join('')}</div>`;
      const batch = review && act && d.items.length > 1 && !d.items.some(l => l.flags?.length);
      const action = batch ? `<button data-a="apAll" data-ids="${esc(d.items.map(l => l.id).join())}">${t('apall')} (${nf(d.items.length)})</button>`
        : !review && can(me.role,'export') ? `<button data-a="csv">${t('csv')}</button>` : '';
      const cards = d.items.map(l => `<div class="box nx-review">
        <a href="#/l/${esc(l.id)}"><span class="ph">${pic(l.img)}</span>
          <span><b>${esc(l.title)}</b><strong>${money(l)}</strong>
          <small>${[l.owner,city(l.region),cn(cat(l.cat)),l.at && day(l.at)].filter(Boolean).map(esc).join(' · ')}</small></span>
          ${ic('expand')}</a>
        ${l.reason && ['hidden','rejected'].includes(l.status) ? `<p class="sm">${t('why')} · ${esc(l.reason)}</p>` : ''}
        ${modBtns(l)}</div>`).join('');
      const blank = review && !+q.page ? adText('Yoxlama gözləyən elan yoxdur','Нет объявлений на проверке') : t('none');
      h = `${review ? approvalNotice(d.autoApprove) : ''}${sb}${filters}<div class="row nx-count"><strong>${nf(d.total)} ${t('found')}</strong>${action}</div>
        ${cards || noItems('shield',blank)}${pg(d)}`;
    }
    if (tab === 'users') {
      const d = await api('GET','admin/users',q);
      const entries = d.items.map(x => {
        const low = can(me.role,'users.act') && x.id !== me.id && ROLES.indexOf(x.role) < ROLES.indexOf(me.role);
        const B = (a,n,r) => `<button class="${r ? 'red' : ''}" data-a="user" data-act="${a}" data-id="${esc(x.id)}" data-role="${esc(x.role)}">${t(n)}</button>`;
        return `<div class="box nx-person"><div>${ava(x)}
          <span><b>${esc(x.name)}</b>${x.verified ? `<small class="nx-verified">${t('verified')}</small>` : ''}
          <small>${esc(x.phone)} · ${nf(x.n)} ${t('found')} · ${t('a_reports')} ${nf(x.rep)}</small></span>
          <span class="st${x.blocked ? ' f' : ''}">${x.blocked ? t('blocked') : t('r_' + x.role)}</span></div>
          ${low ? `<div class="row w">${x.blocked ? B('unblock','unblock') : B('block','block',1)}${B('verify',x.verified ? 'unverify' : 'verify')}${B('reset','reset')}${me.role === 'superadmin' ? B('role','role') : ''}</div>` : ''}</div>`;
      }).join('');
      h = sb + `<strong>${t('a_users')} · ${nf(d.total)}</strong>` + (entries || noItems('team',t('none'))) + pg(d);
    }
    if (tab === 'reports') { const d = await api('GET', 'admin/reports'); h = d.items.map(x => `<div class="box"><div class="row"><a href="#/${x.type === 'user' ? 'u' : 'l'}/${esc(x.target)}"><b>${esc(x.name)}</b></a><span class="st f">${t('w_' + x.why)}</span></div>${x.text ? `<p class="pre">${esc(x.text)}</p>` : ''}${x.img ? `<img class="pf" ${privateImage(x.img)} alt="${t('proof')}" data-a="zoom">` : ''}<span class="mut sm">${esc(x.who)}, ${day(x.at)}</span>${can(me.role, 'reports.act') ? `<div class="row w"><button data-a="rep" data-act="close" data-id="${esc(x.id)}">${t('dism')}</button>${x.type === 'listing' ? `<button class="red" data-a="rep" data-act="hide" data-id="${esc(x.id)}">${t('hidead')}</button>` : ''}</div>` : ''}</div>`).join('') || noItems('flag',adText('Açıq şikayət yoxdur','Нет открытых жалоб')); }
    if (tab === 'cats') { const d = await api('GET', 'admin/cats'); V.cats = d.items; h = `<div class="lst">${d.items.map(c => `<button data-a="cat" data-id="${esc(c.id)}"><span class="ph">${catPic(c)}</span><span class="g">${esc(cn(c))}</span>${c.off ? `<span class="st f">${t('hidden_c')}</span>` : ''}</button>`).join('')}</div><button class="go" data-a="cat">${ic('plus')}${t('cat')}</button>`; }
    if (tab === 'log') { const d = await api('GET', 'admin/audit'); h = !d.items.length ? noItems('time',t('none')) : `<div class="lst">${d.items.map(x => `<span><span class="g"><span>${esc(x.act)}: ${esc(x.txt)}</span><span class="mut sm">${esc(x.who)}, ${new Date(x.at).toLocaleString('ru')}</span></span></span>`).join('')}</div>`; }
    if (tab === 'set') { const s = await api('GET', 'admin/settings'), n = (k, l) => inp(k, t(l), `type="number" min="1" max="${k === 'days' ? 365 : 1000}" required`, s[k]); h = `<form class="box narrow" data-f="set">${upl('hero', t('heroimg'), s.hero, 'wide')}<label>${t('deftheme')}<select name="theme">${opts(THEMES.map(k => [k, t('c_' + k)]), s.theme)}</select></label><label>${t('s_post')}<select name="post">${opts([
        ['all', HB.market ? adText('Qeydiyyatdan keçən hər kəs','Все зарегистрированные пользователи') : t('post_all')],
        ['admin', t('post_admin')]
      ], s.post)}</select></label>${approvalSetting(s.autoApprove)}${n('perDay', 's_day')}${n('days', 's_days')}${inp('support', t('s_sup'), 'maxlength="80"', s.support)}<label>${t('s_ban')}<textarea name="banned">${esc(s.banned.join('\n'))}</textarea></label><label>${t('s_prot')}<textarea name="protectedSpecies">${esc(s.protectedSpecies.join('\n'))}</textarea></label><button class="go">${t('save')}</button></form>${HB.market || (server && !HB.privateTest && !HB.sharedTest) ? `<div class="box narrow"><h3>${t('bk')}</h3><p class="mut sm">${t('bkh')}</p>${HB.web && !NAT ? `<button data-a="bk">${t('bkb')}</button>` : `<p class="sm">${esc(server)}/admin</p>`}</div>` : ''}`; }
    return [t('admin'), adminFrame(tabs, tab, h)];
  },
};
// Never put an account token in a photo URL, navigation history or app logs.
const privateImage = path => server ? `data-private-photo="${esc(path)}"` : `src="${esc(path)}"`;
const photoURLs = new Set();
let photoObserver;
function releasePrivatePhotos() {
  photoObserver?.disconnect();
  photoObserver = null;
  for (const url of photoURLs) URL.revokeObjectURL(url);
  photoURLs.clear();
}
async function loadPhoto(img) {
  const path = img.dataset.privatePhoto, account = token, origin = server;
  if (!origin || !account || !/^\/uploads\/[0-9a-f]{24}\.(jpg|png|webp)$/.test(path)) return;
  delete img.dataset.privatePhoto;
  try {
    const response = await fetch(origin + path, {
      headers: { Authorization: 'Bearer ' + account }, redirect: 'error', cache: 'no-store'
    });
    if (!response.ok) throw new Error('photo');
    const data = await response.blob();
    if (!img.isConnected || token !== account || server !== origin) return;
    const src = URL.createObjectURL(data);
    photoURLs.add(src);
    img.src = src;
  } catch {
    if (img.isConnected) { img.dataset.privatePhoto = path; img.alt = t('photo'); }
  }
}
function readPhotos(parent) {
  if (!server || !parent?.querySelectorAll) return;
  for (const img of parent.querySelectorAll('img[data-private-photo]')) {
    if (!window.IntersectionObserver) { loadPhoto(img); continue; }
    photoObserver ||= new window.IntersectionObserver(entries => {
      for (const entry of entries) if (entry.isIntersecting && entry.target.isConnected) {
        photoObserver?.unobserve(entry.target);
        loadPhoto(entry.target);
      }
    }, { rootMargin: '400px' });
    photoObserver.observe(img);
  }
}
// The listing, thumbnails and enlarged view share each authenticated image.
function listingGallery(l) {
  const photos = (l.imgs || []).filter(Boolean);
  const count = photos.length, expand = adText('Tam ekranda aç', 'На весь экран');
  const failure = adText('Şəkil açılmadı', 'Фото не загрузилось');
  return `<div class="gw">
    ${count ? `<div class="gal">${photos.map((photo, n) => `
      <button type="button" class="ph" aria-haspopup="dialog" aria-label="${expand} · ${n + 1}/${count}">
        <span class="gallery-media" data-load="pending">
          ${pic(photo, l.title, true)}
          <span class="gallery-error">${ic('cam')}${failure}</span>
        </span>
        <span class="gallery-expand" aria-hidden="true"><svg class="i" viewBox="0 0 24 24"><path d="M4 9V4h5m6 0h5v5m0 6v5h-5m-6 0H4v-5"/></svg></span>
      </button>`).join('')}</div><span class="cnt" aria-live="polite">1/${count}</span>` :
      `<div class="gallery-empty">${ic('cam')}${adText('Şəkil yoxdur','Нет фотографии')}</div>`}
    <span class="gb">${shareControl(l)}<button class="hrt${favs.has(l.id) ? ' on' : ''}" data-a="fav" data-id="${esc(l.id)}" aria-label="${t('favs')}">${ic('heart')}</button></span>
    ${l.vip ? `<span class="vip">${ic('crown')}${t('vip')}</span>` : ''}
    ${count > 1 ? `<div class="ths">${photos.map((_, n) => `<button data-a="th" data-n="${n}"${n ? '' : ' class="on" aria-current="true"'} aria-label="${t('photo')} ${n + 1}"><span>${n + 1}</span><img alt="" hidden></button>`).join('')}</div>` : ''}
  </div>`;
}

function bindListingGallery() {
  const track = $('.gal');
  if (!track) return;
  const gallery = track.closest('.gw'), thumbs = gallery.querySelectorAll('.ths button');
  const slides = [...track.children].map((button, index) => {
    const media = button.querySelector('.gallery-media'), img = media.querySelector('img');
    const path = img.dataset.privatePhoto, thumb = thumbs[index]?.querySelector('img');
    const state = value => {
      media.dataset.load = value;
      button.setAttribute('aria-busy', String(value === 'pending'));
      if (thumb && value === 'ready') { thumb.src = img.src; thumb.hidden = false; }
    };
    img.onload = () => state('ready');
    img.onerror = () => state('failed');
    async function load() {
      state('pending');
      if (path) {
        if (photoURLs.delete(img.src)) URL.revokeObjectURL(img.src);
        img.removeAttribute('src');
        img.dataset.privatePhoto = path;
        await loadPhoto(img);
        if (img.isConnected && !img.getAttribute('src')) state('failed');
      } else img.src = img.src;
    }
    // Thumbnails use these same URLs. Don't defer the first image to a scroll event.
    img.fetchPriority = index ? 'low' : 'high';
    if (path) load();
    else if (img.complete) state(img.naturalWidth ? 'ready' : 'failed');
    button.onclick = () => openGallery(track, slides, index);
    return { button, media, img, load };
  });
  track.onscroll = () => {
    if (!track.clientWidth) return;
    const n = Math.max(0, Math.min(slides.length - 1, Math.round(track.scrollLeft / track.clientWidth)));
    gallery.querySelector('.cnt').textContent = `${n + 1}/${slides.length}`;
    thumbs.forEach((thumb, i) => {
      thumb.classList.toggle('on', i === n);
      if (i === n) thumb.setAttribute('aria-current', 'true');
      else thumb.removeAttribute('aria-current');
    });
    const thumb = thumbs[n];
    if (thumb) {
      const row = thumb.parentElement;
      row.scrollLeft = thumb.offsetLeft - (row.clientWidth - thumb.offsetWidth) / 2;
    }
  };
}

function openGallery(track, slides, index) {
  const dialog = $('#dlg');
  if (dialog.open) return;
  const control = (key, label, icon) => `<button type="button" data-photo="${key}" aria-label="${label}" title="${label}">${icon}</button>`;
  const previous = control('previous', adText('Əvvəlki şəkil', 'Предыдущее фото'), ic('back'));
  const next = control('next', adText('Növbəti şəkil', 'Следующее фото'), ic('back'));
  dialog.classList.add('photo-view');
  dialog.setAttribute('aria-label', t('photos'));
  dialog.innerHTML = `<div class="photo-head"><strong></strong><span aria-live="polite"></span>${control('close', t('close'), ic('x'))}</div>
    <div class="photo-stage"></div>
    <div class="photo-controls">${slides.length > 1 ? previous : ''}
      <div class="photo-scale">${control('out', adText('Kiçilt','Уменьшить'), '−')}${control('reset', adText('İlkin ölçü','Исходный размер'), '100%')}${control('in', adText('Böyüt','Увеличить'), ic('plus'))}</div>
      <button type="button" data-photo="retry">${adText('Yenidən cəhd et','Повторить')}</button>
      ${slides.length > 1 ? next : ''}
    </div>`;
  const stage = dialog.querySelector('.photo-stage'), controls = dialog.querySelector('.photo-controls');
  const reset = controls.querySelector('[data-photo=reset]');
  const pointers = new Map();
  let scale = 1, x = 0, y = 0, start, lastTap;
  const zoom = (value, cx = 0, cy = 0, dx = 0, dy = 0) => {
    const img = slides[index].img;
    const w = stage.clientWidth, h = stage.clientHeight;
    const fit = Math.min(w / img.naturalWidth, h / img.naturalHeight);
    const nextScale = img.naturalWidth ? Math.min(4, Math.max(1, value)) : 1;
    const clamp = (offset, space) => Math.sign(offset) * Math.min(Math.abs(offset), Math.max(0, space / 2));
    x = nextScale === 1 ? 0 : clamp(cx + (x - cx) * nextScale / scale + dx, img.naturalWidth * fit * nextScale - w);
    y = nextScale === 1 ? 0 : clamp(cy + (y - cy) * nextScale / scale + dy, img.naturalHeight * fit * nextScale - h);
    scale = nextScale;
    img.style.transform = `translate(${x}px,${y}px) scale(${scale})`;
    reset.textContent = `${Math.round(scale * 100)}%`;
    stage.classList.toggle('magnified', scale > 1);
  };
  const restore = () => {
    const { button, media, img } = slides[index];
    img.style.removeProperty('transform');
    button.prepend(media);
  };
  function showPhoto(step) {
    if (step) restore();
    pointers.clear();
    start = lastTap = null;
    index = (index + step + slides.length) % slides.length;
    const { media, img } = slides[index];
    stage.append(media);
    dialog.querySelector('.photo-head strong').textContent = img.alt;
    dialog.querySelector('.photo-head span').textContent = `${index + 1} / ${slides.length}`;
    zoom(1);
  }
  const commands = {
    close: () => dialog.close(),
    previous: () => showPhoto(-1), next: () => showPhoto(1),
    in: () => zoom(scale + .5), out: () => zoom(scale - .5), reset: () => zoom(1),
    retry: () => { slides[index].load(); dialog.querySelector('[data-photo=close]').focus(); }
  };
  for (const b of dialog.querySelectorAll('[data-photo]')) b.onclick = commands[b.dataset.photo];
  dialog.onkeydown = e => {
    if (e.altKey || e.metaKey || e.ctrlKey) return;
    const key = { ArrowRight: 'next', ArrowLeft: 'previous', '+': 'in', '=': 'in', '-': 'out', '0': 'reset', Escape: 'close' }[e.key];
    if (key) { e.preventDefault(); commands[key](); }
  };
  // Use the pinch midpoint as the zoom anchor. Once zoomed, a drag pans instead of changing photos.
  stage.onpointerdown = e => {
    if (e.button !== 0 || pointers.size >= 2) return;
    stage.setPointerCapture(e.pointerId);
    pointers.set(e.pointerId, e);
    start = pointers.size === 1 ? e : null;
    if (!start) lastTap = null;
  };
  stage.onpointermove = e => {
    const prev = pointers.get(e.pointerId);
    if (!prev) return;
    const dx = e.clientX - prev.clientX, dy = e.clientY - prev.clientY;
    if (pointers.size === 2) {
      const other = [...pointers.values()].find(p => p !== prev);
      const distance = p => Math.hypot(p.clientX - other.clientX, p.clientY - other.clientY);
      const rect = stage.getBoundingClientRect();
      zoom(scale * distance(e) / Math.max(1, distance(prev)),
        (prev.clientX + other.clientX - rect.width) / 2 - rect.left,
        (prev.clientY + other.clientY - rect.height) / 2 - rect.top, dx / 2, dy / 2);
    } else if (scale > 1) zoom(scale, 0, 0, dx, dy);
    pointers.set(e.pointerId, e);
  };
  stage.onpointercancel = e => { pointers.delete(e.pointerId); start = lastTap = null; };
  stage.onpointerup = e => {
    if (!pointers.delete(e.pointerId) || !start) return;
    const dx = e.clientX - start.clientX, dy = e.clientY - start.clientY;
    start = null;
    if (Math.hypot(dx, dy) > 10) {
      lastTap = null;
      if (scale === 1 && slides.length > 1 && Math.abs(dx) > Math.max(48, Math.abs(dy) * 1.5)) showPhoto(dx < 0 ? 1 : -1);
    } else if (lastTap && e.timeStamp - lastTap.timeStamp < 350 && Math.hypot(e.clientX - lastTap.clientX, e.clientY - lastTap.clientY) < 36) {
      const rect = stage.getBoundingClientRect();
      zoom(scale > 1 ? 1 : 2.5, e.clientX - rect.left - rect.width / 2, e.clientY - rect.top - rect.height / 2);
      lastTap = null;
    } else lastTap = e;
  };
  const resize = () => zoom(scale);
  const pop = () => { if (dialog.open) dialog.close(); };
  const hash = location.hash;
  dialog.onclose = () => {
    window.removeEventListener('popstate', pop);
    window.removeEventListener('resize', resize);
    root.classList.remove('photo-open');
    restore();
    dialog.onclose = dialog.onkeydown = null;
    dialog.classList.remove('photo-view');
    dialog.removeAttribute('aria-label');
    dialog.replaceChildren();
    if (hash === location.hash && track.isConnected) {
      track.scrollLeft = index * track.clientWidth;
      slides[index].button.focus({ preventScroll: true });
    }
    if (hash === location.hash && history.state?.nxPhoto) history.back();
  };
  root.classList.add('photo-open');
  dialog.showModal();
  showPhoto(0);
  window.addEventListener('resize', resize);
  window.addEventListener('popstate', pop);
  try { history.pushState({ nxPhoto: true }, ''); } catch {} // File previews may restrict history.
}

const chatLabel = (az, ru) => lang === 'ru' ? ru : az;
// Keep unsent text in this session's memory only. Never store private messages in localStorage.
const chatDrafts = new Map();
function inboxRows(items) {
  return items.map(c => `<a href="#/chat/${esc(c.id)}" data-unread="${!!c.unread}">${ava(c.other)}
    <span class="g${c.unread ? ' un' : ''}"><b>${esc(c.other.name)}</b>${c.listing?.title ? `<span class="topic sm">${esc(c.listing.title)}</span>` : ''}
      <span class="sm">${c.pic ? t('photo') + (c.last ? ' · ' : '') : ''}${esc(c.last)}</span></span>
    <span class="inbox-time"><small>${day(c.at) === t('today') ? hm(c.at) : day(c.at)}</small>${c.unread ? `<b>${c.unread}</b>` : ''}</span>
    </a>`).join('');
}
function filterConversations(only) {
  const query = $('#chat-query');
  if (!query) return;
  if (only === 'reset') { query.value = ''; only = 'all'; }
  for (const b of document.querySelectorAll('.inbox-filter button'))
    if (only) b.setAttribute('aria-pressed', String(b.dataset.only === only));
  const unreadOnly = !!$('.inbox-filter [data-only=unread][aria-pressed=true]');
  const words = fold(query.value.trim()).split(/\s+/);
  let unread = 0, count = 0;
  for (const row of $('#chat-list').children) {
    const content = fold(row.querySelector('.g').textContent);
    const match = words.every(word => content.includes(word));
    const fresh = row.dataset.unread === 'true';
    if (match) { count++; if (fresh) unread++; }
    row.hidden = !match || (unreadOnly && !fresh);
  }
  $('#chat-total').textContent = count;
  $('#chat-unread').textContent = unread;
  $('#chat-empty').hidden = (unreadOnly ? unread : count) > 0;
}
function chatReplies(mode) {
  const buyer = [
    ['Satılmayıb?', 'Ещё в продаже?', 'Salam! Elan hələ aktualdır?', 'Здравствуйте! Объявление ещё актуально?'],
    ['Son qiymət', 'Цена', 'Son qiymət nə qədərdir?', 'Какая окончательная цена?'],
    ['Baxış vaxtı', 'Осмотр', 'Nə vaxt baxmaq olar?', 'Когда можно посмотреть?'],
    ['Çatdırılma', 'Доставка', 'Çatdırılma mümkündür?', 'Возможна доставка?']
  ];
  const seller = [
    ['Satışdadır', 'В продаже', 'Salam! Bəli, hələ satışdadır.', 'Здравствуйте! Да, ещё в продаже.'],
    ['Görüş', 'Встреча', 'Baxmaq üçün nə vaxt gələ bilərsiniz?', 'Когда вам удобно приехать на осмотр?'],
    ['Ünvan', 'Доставка', 'Çatdırılma hansı rayona lazımdır?', 'В какой район нужна доставка?'],
    ['Təklif', 'Предложение', 'Hansı qiyməti təklif edirsiniz?', 'Какую цену вы предлагаете?']
  ];
  const generic = [
    ['Salam', 'Приветствие', 'Salam!', 'Здравствуйте!'],
    ['Görüş', 'Встреча', 'Görüş üçün nə vaxt uyğundur?', 'Когда вам удобно встретиться?'],
    ['Təşəkkür', 'Спасибо', 'Çox sağ olun!', 'Большое спасибо!']
  ];
  const options = mode === 'seller' ? seller : mode === 'generic' ? generic : buyer;
  return `<div class="reply-rail" role="group" aria-label="${chatLabel('Hazır cavablar', 'Быстрые ответы')}">
    ${options.map(option => `<button type="button" data-a="quickReply" data-reply="${esc(option[L()+2])}" title="${esc(option[L()+2])}">${option[L()]}</button>`).join('')}
  </div>`;
}
function resizeComposer(field) {
  field.style.height = 'auto';
  field.style.height = Math.min(106, field.scrollHeight) + 'px';
}
document.addEventListener('input', e => {
  const field = e.target, f = field.form;
  if (field.id === 'chat-query') filterConversations();
  if (field.name !== 'text' || f?.dataset.f !== 'say') return;
  const id = f.dataset.id;
  if (field.value) chatDrafts.set(id, field.value); else chatDrafts.delete(id);
  resizeComposer(field);
});
document.addEventListener('keydown', e => {
  const f = e.target.form;
  if (f?.dataset.f !== 'say' || e.key !== 'Enter' || e.isComposing || e.shiftKey ||
      e.target.name !== 'text' || matchMedia('(pointer: coarse)').matches || !f.requestSubmit) return;
  e.preventDefault();
  if (!e.repeat) f.requestSubmit();
});
function atChatEnd(stream) {
  return stream.scrollHeight - stream.scrollTop - stream.clientHeight < 58;
}
function endOfChat() {
  const stream = $('.chat-stream');
  if (!stream) return;
  stream.scrollTop = stream.scrollHeight;
  $('#new-replies').hidden = true;
}
const msgH = m => `<p data-id="${esc(m.id)}" class="${m.me ? 'me' : ''}">${m.img ? `<img ${privateImage(m.img)} alt="${t('photo')}" data-a="zoom">` : ''}${esc(m.t)}<small>${day(m.at) === t('today') ? '' : day(m.at) + ' · '}${hm(m.at)}</small></p>`;
function removeBubble(bubble) {
  const img = bubble.querySelector('img');
  if (img) {
    photoObserver?.unobserve(img);
    if (photoURLs.delete(img.src)) URL.revokeObjectURL(img.src);
  }
  bubble.remove();
}
function refreshMessages(box, messages) {
  const stream = $('.chat-stream'), follow = !stream || atChatEnd(stream);
  const old = [...(box.children || [])];
  // Reuse the overlapping range of the rolling history, especially private images.
  const start = old.findIndex(node => node.dataset.id === messages[0]?.id);
  const overlap = old.slice(start);
  if (start >= 0 && overlap.every((node, i) => node.dataset.id === messages[i]?.id)) {
    const anchor = !follow && start > 0 ? overlap[0] : null;
    const priorY = anchor?.getBoundingClientRect().top;
    for (const node of old.slice(0, start)) removeBubble(node);
    box.insertAdjacentHTML('beforeend', messages.slice(overlap.length).map(msgH).join(''));
    if (anchor) stream.scrollTop += anchor.getBoundingClientRect().top - priorY;
  } else {
    releasePrivatePhotos();
    box.innerHTML = messages.map(msgH).join('');
  }
  readPhotos(box);
  if (follow) endOfChat();
  else $('#new-replies').hidden = false;
}
function appendMessage(f, m) {
  if (!f?.isConnected || f.dataset.id !== cur().a[0]) return;
  const box = $('.ms');
  if (!box || [...box.children].some(p => p.dataset.id === m.id)) return;
  box.insertAdjacentHTML('beforeend', msgH({ ...m, me: true }));
  readPhotos(box);
  if (box.childElementCount > 200) removeBubble(box.firstElementChild);
  endOfChat();
}
const modBtns = l => { const B = (a, n, c) => `<button class="${c || ''}" data-a="mod" data-act="${a}" data-id="${esc(l.id)}">${t(n)}</button>`; return `<div class="f"><div class="row w">${publicationBadge(l)}${(l.flags || []).map(f => `<span class="st f">${t('fl_' + f)}</span>`).join('')}</div>${can(me.role, 'listings.act') ? `<div class="row w">${l.status !== 'active' || l.needsPublication ? B('approve', 'approve', 'go') : ''}${l.status === 'pending' ? B('reject', 'reject') : ''}${l.status === 'active' ? B('hide', 'hide') : ''}${can(me.role, 'vip') && l.status === 'active' ? B('vip', 'vip') : ''}${l.demo ? '' : `<a class="b" href="#/edit/${esc(l.id)}">${t('edit')}</a>`}${B('delete', 'del', 'red')}</div>` : ''}</div>`; };
const qs = o => new URLSearchParams(Object.entries(o).filter(([, x]) => x !== '' && x != null && x !== false && x !== 0).map(([k, x]) => [k, x === true ? '1' : x])).toString();
// New ads have a private, local text draft. Never persist coordinates, images or credentials here.
const adText = (az, ru) => lang === 'ru' ? ru : az;
const adKey = () => me?.id ? 'hb-ad-v1:' + encodeURIComponent(sessionOrigin()) + ':' + encodeURIComponent(me.id) : '';
const adKeys = ['title', 'cat', 'desc', 'region', 'price', 'neg', 'place', 'breed', 'sex', 'age', 'ageU', 'vet', 'weight', 'qty', 'delivery'];
let adMemory = null;
function dropAdDraft(key = adKey()) {
  if (!key) return;
  if (adMemory?.key === key) adMemory = null;
  try { localStorage.removeItem(key); } catch { /* Memory-only mode */ }
}
function adData(o) {
  const out = { x: {} };
  for (const key of adKeys) {
    if (typeof o[key] === 'string' || typeof o[key] === 'boolean') out[key] = o[key];
  }
  for (const s of specsFor(cat(out.cat))) {
    const x = o['x_' + s.id];
    if (typeof x === 'string' || typeof x === 'boolean') out.x[s.id] = x;
  }
  return out;
}
function openAdDraft() {
  const key = adKey();
  let draft = adMemory?.key === key ? adMemory : null;
  if (!draft && key) {
    try { draft = JSON.parse(localStorage.getItem(key)); } catch { /* Device storage blocked or invalid */ }
  }
  if (!draft || !Number.isFinite(draft.at) || Date.now() - draft.at > 7 * 86400000 || !draft.values) {
    if (draft) dropAdDraft(key);
    draft = null;
  }
  const imgs = draft && draft === adMemory ? draft.imgs.slice(0, conf.maxPhotos) : [];
  form = { key, imgs, pt: null, draft: !!draft, temporary: !!draft?.temporary };
  return adForm({ ageU: 'm', region: me.region, ...adData(draft?.values || {}) });
}
function adDraftText() {
  if (!form.draft) return adText('Mətn avtomatik saxlanır', 'Текст сохраняется автоматически');
  if (form.temporary) return adText('Yalnız bu sessiyada saxlanır', 'Сохранено только на время сеанса');
  return adText('Qaralama bu cihazda saxlanıldı', 'Черновик сохранён на устройстве');
}
function saveAdDraft(f) {
  if (!form?.key || form.key !== adKey() || form.sending || !f || !f.isConnected) return;
  const values = val(f);
  const allowed = new Set([...adKeys, ...specsFor(cat(values.cat)).map(s => 'x_' + s.id)]);
  const snapshot = { at: Date.now(), values: Object.fromEntries(Object.entries(values).filter(([key]) => allowed.has(key))) };
  form.temporary = false;
  try { localStorage.setItem(form.key, JSON.stringify(snapshot)); }
  catch { form.temporary = true; }
  form.draft = true;
  adMemory = { key: form.key, ...snapshot, imgs: [...form.imgs], temporary: form.temporary };
  const note = f.querySelector('[data-ad-state]');
  if (note) note.textContent = adDraftText();
  const clear = f.querySelector('[data-a=discardAd]');
  if (clear) clear.hidden = false;
}
// Never put phone numbers in listing cards, drafts, URLs or shared links.
function displayPhone(phone) {
  return phone.replace(/^(\+994)(\d{2})(\d{3})(\d{2})(\d{2})$/, '$1 $2 $3 $4 $5');
}
const contactOwner = () => HB.market && me?.role === 'user' && !me.demo && validMarketPhone(me.phone);
const contactInfo = () => adText(
  'Bu elan aktiv olanda hesabına daxil olmuş alıcılar “Zəng et” düyməsinə basıb nömrənizi görə biləcəklər. İstədiyiniz vaxt zəngləri bağlaya bilərsiniz.',
  'Пока объявление активно, вошедшие покупатели смогут увидеть ваш номер по кнопке «Позвонить». Звонки можно отключить в любой момент.');
function callPreference(l) {
  if (!contactOwner() || (form.id && !form.own)) return '';
  return `<section class="box contact-setting">
    <h2>${adText('Əlaqə', 'Связь')}</h2>
    ${chk('sharePhone',adText('Bu elan üçün zənglərə icazə verirəm','Разрешаю звонки по этому объявлению'),l.sharePhone === true)}
    <b dir="ltr">${esc(displayPhone(me.phone))}</b>
    <small>${contactInfo()}</small>
  </section>`;
}
function listingContact(l) {
  const id = esc(l.id);
  if (l.mine) {
    const editable = l.status !== 'hidden';
    const on = l.sharePhone === true;
    const manage = editable && !l.demo && contactOwner() && typeof l.sharePhone === 'boolean';
    return `<div class="act">${editable ? `<a class="b go" href="#/edit/${id}">${t('edit')}</a>` : ''}<a class="b" href="#/mine">${t('mine')}</a></div>
      ${manage ? `<button type="button" data-a="manageCalls" data-id="${id}" data-enable="${on ? '0' : '1'}">${ic('phone')}${on ? adText('Zəngləri bağla','Отключить звонки') : adText('Zəngləri aktiv et','Включить звонки')}</button>` : ''}`;
  }
  if (l.demo) return `<p class="note">${t(server ? 'e_demo' : 'demoNotice')}</p>${server ? '' : `<a class="b go" href="#/chats">${ic('chat')}${t('tryChat')}</a>`}`;
  if (l.status !== 'active') return '';
  const showCall = HB.market ? l.canCall === true : !l.chatOnly;
  const requestCall = !showCall && HB.market && !staffPage && !!l.seller;
  return `<p class="note">${t('safe')}</p>
    <div class="act stick seller-actions${showCall || requestCall ? '' : ' a1'}">
      ${showCall ? `<button type="button" class="seller-call" data-a="phone" data-id="${id}">${ic('phone')}${t('call')}</button>` : ''}
      ${requestCall ? `<button type="button" class="seller-call" data-a="msg" data-request-call="1" data-title="${esc(l.title)}" data-id="${id}">${ic('phone')}${adText('Nömrə istə','Запросить номер')}</button>` : ''}
      <button type="button" class="seller-message" data-a="msg" data-title="${esc(l.title)}" data-id="${id}">${ic('chat')}${t('write')}</button>
    </div>`;
}
function adForm(l) {
  const c = cat(l.cat);
  const categories = groups().map(g => g.cats.length > 1
    ? `<optgroup label="${esc(gn(g))}">${opts(g.cats.map(c => [c.id, cn(c)]), l.cat)}</optgroup>`
    : opts([[g.cats[0].id, cn(g.cats[0])]], l.cat)).join('');
  const optional = adText('İstəyə görə', 'Необязательно');
  return `<form class="narrow ad-editor" data-f="ad" data-sex="${esc(l.sex || '')}" novalidate>
    <section class="ad-steps">
      <div class="ad-line"><b>${adText('Əsas məlumatlar', 'Основные сведения')}</b><span id="ad-count" aria-live="polite"></span></div>
      <progress id="ad-progress" max="5" value="0" aria-label="${adText('Doldurulan sahələr', 'Заполненные поля')}"></progress>
      ${form.id ? '' : `<div class="ad-line"><small data-ad-state>${adDraftText()}</small>
        <button type="button" data-a="discardAd"${form.draft ? '' : ' hidden'}>${adText('Təmizlə', 'Очистить')}</button></div>
        <small class="mut">${adText('Səhifəni yeniləsəniz, şəkilləri və xəritədə yeri yenidən seçin.', 'После обновления страницы заново выберите фотографии и точку на карте.')}</small>`}
    </section>
    <section class="box">
      <div class="ad-line"><h2>${t('photos')}</h2><span id="photo-count" role="status"></span></div>
      <div class="pics" id="pics" tabindex="-1" aria-label="${t('photos')}"></div>
      ${HB.market || (server && !HB.privateTest && !HB.sharedTest) ? '' : `<button type="button" data-a="demoPhoto" class="demo-photo"><img src="p-jersey-test.jpg" alt="">${adText('Sınaq üçün inək şəkli əlavə et','Добавить фото коровы для теста')}</button>`}
      <small id="photo-hint">${t('first')}</small>
    </section>
    <section class="box">
      <label>${t('cat')}<select name="cat" required data-c="cat"><option value="">${t('choose')}</option>${categories}</select></label>
      ${inp('title', t('title'), `required minlength="4" maxlength="80" placeholder="${t('title_p')}"`, l.title)}
      <div class="two ad-price">
        ${inp('price', t('price_m'), 'type="number" inputmode="decimal" min="0" step="any" max="100000000" placeholder="₼"', l.price)}
        ${chk('neg', t('neg'), l.neg)}
      </div>
      <label>${t('region')}<select name="region" required data-c="adreg">${opts(cityO(), l.region, t('choose'))}</select></label>
      <div class="ad-line">
        <button type="button" data-a="myPt" id="mypt">${ic('aim')}${t(form.pt ? 'ptok' : 'ptadd')}</button>
        <button type="button" data-a="removePoint"${form.pt ? '' : ' hidden'}>${t('del')}</button>
      </div>
      <small>${t('pthint')}</small>
    </section>
    <section class="box">
      <div class="ad-line"><h2>${t('desc')}</h2><small>${optional}</small></div>
      <textarea name="desc" maxlength="3000" aria-label="${t('desc')}" placeholder="${t('desc_p')}">${esc(l.desc)}</textarea>
      <details class="ad-extra"${form.id ? ' open' : ''}>
        <summary>${t('opt')}${ic('down')}</summary>
        <div class="f">
          ${inp('place', t('place'), 'maxlength="60"', l.place)}
          <div class="f" data-animal${c?.goods ? ' hidden' : ''}>
            <div class="two">
              <label>${t('breed')}<input name="breed" list="brl" maxlength="60" value="${esc(l.breed)}"><datalist id="brl">${opts(c?.breeds || [])}</datalist></label>
              <label>${t('sex')}<select name="sex" data-c="sex">${opts([['m', t('m')], ['f', t('f')], ['mix', t('mix')]], l.sex, t('choose'))}</select></label>
            </div>
            <div class="two">
              ${inp('age', t('age'), 'type="number" inputmode="decimal" min="0" max="600" step="any"', l.age)}
              <select name="ageU" aria-label="${t('age')}">${opts([['m', t('mon')], ['y', t('yr')]], l.ageU)}</select>
            </div>
            ${chk('vet', t('vet'), l.vet)}
          </div>
          <div class="two">
            ${inp('weight', t('weight'), 'type="number" inputmode="decimal" min="0" max="5000" step="any"', l.weight)}
            ${inp('qty', t('qty'), 'type="number" inputmode="decimal" min="1" max="1000000" step="any"', l.qty ?? 1)}
          </div>
          ${chk('delivery', t('deliv'), l.delivery)}
        </div>
      </details>
      <details class="ad-extra" id="spc"${c ? '' : ' hidden'}>
        <summary><span id="ad-full-title">${c?.goods ? adText('Məhsul haqqında', 'О товаре') : t('full')}</span>${ic('down')}</summary>
        <p class="mut sm">${t('fullh')}</p><div class="f" id="spx">${c ? specF(c.id, l.x) : ''}</div>
      </details>
    </section>
    ${callPreference(l)}
    <p class="err" role="alert"></p>
    ${HB.market && me?.role === 'user' ? `<p class="mut sm">${adText('Dərc statusunu “Elanlarım” bölməsində görə bilərsiniz.', 'Статус публикации появится в разделе «Мои объявления».')}</p>` : ''}
    <button class="go">${t(form.id ? 'save' : 'send')}</button>
    ${form.id ? '' : `<small class="ad-save-hint">${adText('Mətn 7 günədək və ya hesabdan çıxanadək saxlanır. Səhifəni yeniləsəniz, şəkilləri və yeri yenidən əlavə edin.', 'Текст хранится до 7 дней или до выхода из аккаунта. После перезагрузки страницы добавьте фотографии и геопозицию заново.')}</small>`}
    ${localNote()}
  </form>`;
}
function adChecks(f) {
  const e = f.elements;
  return [
    [$('#pics'), form.imgs.length > 0, 'need_photo'],
    [e.cat, !!cat(e.cat.value), 'bad_cat'],
    [e.title, e.title.value.trim().length >= 4, 'need_title'],
    [e.price, !e.price.validity.badInput && (e.price.value === '' || e.price.validity.valid) && (e.neg.checked || +e.price.value > 0), 'need_price'],
    [e.region, !!e.region.value, 'need_region']
  ];
}
function adProgress(f, changed = false) {
  if (!f?.isConnected || !form) return;
  const checks = adChecks(f), n = checks.filter(([, ok]) => ok).length;
  const count = f.querySelector('#ad-count'), text = n + ' / ' + checks.length;
  if (count.textContent !== text) {
    count.textContent = text;
    f.querySelector('#ad-progress').value = n;
  }
  if (changed) {
    f.querySelector('[aria-invalid]')?.removeAttribute('aria-invalid');
    f.querySelector('.ad-warning')?.remove();
    f.querySelector('.err').textContent = '';
    saveAdDraft(f);
  }
}
function adReady(f) {
  f.querySelector('[aria-invalid]')?.removeAttribute('aria-invalid');
  f.querySelector('.ad-warning')?.remove();
  const failed = adChecks(f).find(([, valid]) => !valid);
  const field = failed?.[0] || [...f.querySelectorAll('input[type=number]')].find(x => {
    if (x.closest('[hidden]') || (x.closest('.fo') && f.dataset.sex === 'm')) return false;
    return x.validity.badInput || x.validity.rangeOverflow || x.validity.rangeUnderflow ||
      (x.name === 'qty' && !cat(f.elements.cat.value)?.goods && x.value !== '' && !Number.isInteger(+x.value));
  });
  if (!field) return true;
  const message = document.createElement('small');
  message.className = 'ad-warning';
  message.setAttribute('role', 'alert');
  message.textContent = t('e_' + (failed?.[2] || 'bad_number'));
  field.setAttribute('aria-invalid', 'true');
  const more = field.closest('details');
  if (more) more.open = true;
  field.after(message);
  field.focus({ preventScroll: true });
  field.scrollIntoView({ block: 'center' });
  return false;
}
function pics(changed = false) {
  const p = $('#pics');
  if (!p || !form) return;
  const cover = adText('Əsas', 'Главное'), choose = adText('Əsas et', 'На обложку');
  const n = form.imgs.length;
  const hint = $('#photo-hint');
  hint.textContent = n < 2 ? t('first') : adText('Əsas şəkli dəyişmək üçün digər şəklə toxunun.', 'Нажмите на другое фото, чтобы сделать его главным.');
  $('#photo-count').textContent = n + ' / ' + conf.maxPhotos;
  p.innerHTML = form.imgs.map((s, i) => `<div class="ph">
    ${i ? `<button type="button" class="ad-cover" data-a="adCover" data-i="${i}" aria-label="${choose} · ${i + 1}">${pic(s)}<span>${choose}</span></button>`
      : `${pic(s, cover)}<span class="ad-main">${cover}</span>`}
    <button type="button" class="x" data-a="rmPic" data-i="${i}" aria-label="${t('del')} · ${i + 1}">${ic('x')}</button></div>`).join('')
    + (form.pu ? `<div class="ph pw" role="status"><b>${form.pu}</b>${t('uplo')}</div>`
      : n < conf.maxPhotos ? `<label>${ic('cam')}${t('addph')}<input type="file" accept="image/*" multiple data-c="pic"></label>` : '');
  readPhotos(p);
  const sample = $('[data-a=demoPhoto]');
  if (sample) sample.hidden = (!!HB.market || (server && !HB.privateTest && !HB.sharedTest)) || n >= conf.maxPhotos || !!form.pu || form.imgs.includes('demo:jersey-test');
  adProgress(p.closest('form'), changed);
}

/* rasm telefonning o'zida kichraytiriladi va qayta kodlanadi (joylashuv ma'lumoti ham shunda yo'qoladi) */
async function shrink(f) { const u = URL.createObjectURL(f); try { const im = new Image(); im.src = u; await im.decode(); const k = Math.min(1, 1400 / Math.max(im.naturalWidth, im.naturalHeight)), c = document.createElement('canvas'); c.width = Math.max(1, im.naturalWidth * k | 0); c.height = Math.max(1, im.naturalHeight * k | 0); const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.drawImage(im, 0, 0, c.width, c.height); return c.toDataURL('image/jpeg', .82); } finally { URL.revokeObjectURL(u); } }

let inAction = 0, lastInteraction = 0;
const busy = async (b, f) => { if (b?.disabled) return; inAction++; if (b) b.disabled = true; try { return await f(); } catch (e) { if (e?.code === 'stale') return; if (!e?.code) console.error(e); const er = b?.closest('form')?.querySelector('.err'); if (er) { er.textContent = errT(e); er.scrollIntoView({ block: 'center' }); } else toast(errT(e)); if (e?.code === 'login') { if ((HB.sharedTest || HB.market && cur().r === 'admin') && !token) return show(); if (!HB.sharedTest) needLogin(); } } finally { inAction--; if (b) b.disabled = false; } };
const searchKeys = new Set(['q', 'g', 'cat', 'region', 'near', 'km', 'min', 'max', 'breed', 'sex', 'sort', 'use', 'vet', 'preg', 'seller', 'delivery','neg','swap']);
const cur = () => {
  const [p, search] = location.hash.slice(2).split('?'), [r, ...a] = p.split('/');
  const params = new URLSearchParams(search || '');
  const q = Object.fromEntries(r === 's' ? [...params].filter(([key]) => searchKeys.has(key)) : params);
  if (q.near && !LS.get('pt')) { delete q.near; delete q.km; }
  return { r, a, q };
};
// Only refresh stable read-only views. Check again after the network reply:
// a seller may already be typing, scrolling or navigating elsewhere.
let livePage = null;
function canRefresh(page, manual) {
  if (page !== livePage || page.hash !== location.hash || document.hidden || $('#dlg').open ||
      inAction > (manual ? 1 : 0) || document.activeElement?.matches?.('input,textarea,select,[contenteditable]') ||
      $('.guide[open]') || (!manual && $('[data-f=find] [name=q]')?.value) ||
      $('[data-f=aq] input')?.value !== undefined && $('[data-f=aq] input').value !== (cur().q.q || '')) return false;
  return manual || (Date.now() - lastInteraction >= 1800 && !$('.gal')?.scrollLeft &&
    !$('.featured')?.scrollLeft && !$('.gs')?.scrollLeft);
}
function stamp(page, failed = false) {
  page.checked = Date.now();
  const time = $('[data-live-time]');
  if (!time) return;
  time.textContent = failed ? adText('Bağlantı yoxdur','Нет связи') : hm(page.checked);
  time.parentElement.classList.toggle('nx-failed', failed);
}
async function refreshMarket(source) {
  const page = livePage, manual = source === 'manual';
  if (!page || page.pending) return;
  const wait = source === 'resume' ? 4000 : page.home ? 55000 : 22000;
  if (!manual && Date.now() - page.checked < wait) return;
  if (!canRefresh(page, manual)) {
    if (manual) toast(adText('Əvvəlcə açıq bölməni bağlayın və ya axtarışı tamamlayın.', 'Сначала закройте открытый раздел или завершите поиск.'));
    return;
  }
  page.pending = true;
  const button = $('[data-a=refreshAds]');
  button?.setAttribute('aria-busy','true');
  try { await show(1, true, {page, manual}); }
  finally { page.pending = false; button?.removeAttribute('aria-busy'); }
}
if (HB.market) {
  for (const event of ['scroll','input','pointerdown','keydown']) {
    addEventListener(event, () => { lastInteraction = Date.now(); }, {capture:true, passive:true});
  }
  document.addEventListener('visibilitychange', () => { if (!document.hidden) refreshMarket('resume'); });
  addEventListener('online', () => refreshMarket('resume'));
}
async function show(keep, alreadySynced = false, refresh = null) {
  if (!refresh) livePage = null;
  const g = refresh ? gen : ++gen, y = scrollY;
  clearInterval(timer);
  const { r, a, q } = cur();
  try {
    // Old web bookmarks keep working. In-app links always return to the shop.
    if (HB.market && r === 'admin' && !staffPage) {
      if (inApp) {
        if (typeof history !== 'undefined' && history.replaceState) history.replaceState(null, '', '#/');
        else location.hash = '#/';
        return show();
      }
      return location.replace('./admin.html' + (location.search || '') + location.hash);
    }
    if (staffPage && (!r || ['login','register'].includes(r) || (!me && !token && r !== 'admin')))
      return navigate('#/admin');
    // Tarmoq uzilsa ham ilovaning server sozlamalari ochilishi kerak.
    if (r === 'server' && HB.web) return navigate('#/');
    if (!alreadySynced && r !== 'server' && token && !me) await sync();
    if (g !== gen) return;
    // Keep the public posting route separate from the staff sign-in.
    const member = HB.market && !staffPage && ['new','login','register'].includes(r);
    if (!me && (HB.sharedTest || member || staffPage)) {
      if (token) throw {code:'net'};
      releasePrivatePhotos();
      $('#top').innerHTML = ''; $('#nav').innerHTML = '';
      paint();
      if (member && r === 'new') LS.set(signInKey('next'), '#/new');
      document.title = t(r === 'admin' ? 'admin' : member && r !== 'login' ? 'reg' : 'login') + ' | Naxir.az';
      v.innerHTML = member ? memberAccess(r !== 'login') : sharedSignIn(r === 'admin');
      window.hbScene?.(r, keep, false);
      if (!keep) scrollTo(0, 0);
      return;
    }
    if (HB.market && !me && LS.get(signInKey('next'))) LS.set(signInKey('next'), '');
    if (HB.market && me && ['register','login'].includes(r)) return navigate('#/me');
    if ((HB.sharedTest || HB.market) && ['login','register','server'].includes(r)) return navigate('#/');
    if (r !== 'server' && (!conf || !r && (!refresh || refresh.manual))) {
      const settings = await api('GET', 'config');
      if (g !== gen) return;
      conf = settings;
    }
    if (g !== gen) return;
    const f = Object.prototype.hasOwnProperty.call(V, r) && typeof V[r] === 'function' ? V[r] : V[''];
    const x = await f(a, q);
    if (g !== gen || !x) return;
    const live = HB.market && (['', 'mine', 'l'].includes(r) || r === 'admin' && me?.role !== 'user' && liveAdmin(a[0]));
    if (refresh) {
      if (!canRefresh(refresh.page, refresh.manual)) return;
      if (refresh.manual) toast(adText('Yeniləndi','Обновлено'));
      // Keep photo object URLs, focus, scroll and gallery state if the data is unchanged.
      if (refresh.page.html === x[1]) return stamp(refresh.page);
    }
    const draft = keep && $('[data-f=find] [name=q]')?.value;
    releasePrivatePhotos();
    v.innerHTML = x[1];
    if (live) {
      livePage = { hash:location.hash, html:x[1], home:!r };
      stamp(livePage);
    }
    if (!r || r === 's') searchHints();
    if (r === 'l') bindListingGallery();
    readPhotos(v);
    window.hbScene?.(r, keep, !!me);
    if (!keep) screenEvent(r);
    if (r !== 'admin' || !can(me?.role, 'analytics') || (a[0] && a[0] !== 'analytics')) lastReport = null;
    if (draft && $('[data-f=find] [name=q]')) $('[data-f=find] [name=q]').value = draft;
    paint(); chrome(x[0]); for (const o of v.querySelectorAll('.chips .on')) o.parentElement.scrollLeft = Math.max(0, o.offsetLeft - o.parentElement.offsetLeft - 100); if (form && (r === 'new' || r === 'edit')) { pics();  } if (r !== 'chat') scrollTo(0, keep ? y : 0); }
  catch (e) { if (g !== gen) return;
    if (refresh && e?.code === 'net' && livePage === refresh.page) {
      stamp(livePage, true);
      if (refresh.manual) toast(errT(e));
      return;
    }
    livePage = null;
    if (!e?.code) console.error(e); chrome(''); v.innerHTML = `<p class="wait">${esc(errT(e || {}))}</p><button data-a="again">${t('renew')}</button>${!HB.web && server ? `<a class="b" href="#/server">${t('server')}</a>` : ''}`; if (e?.code === 'login') { if ((HB.sharedTest || HB.market && r === 'admin') && !token) return show(); if (!HB.sharedTest) needLogin(); } }
}
/* til yoki rang almashganda: yozib turgan forma o'chib ketmasin */
async function restyle() {
  const name = $('[data-member] [name=name]')?.value;
  const agree = $('#nx-agree')?.checked;
  const page = location.hash;
  paint(); const l = $('#look'), keep = $('[data-f=ad]') && val($('[data-f=ad]')), pk = form; if (l) { l.innerHTML = look(); $('#dlg [data-x]').textContent = t('close'); $('#dlg h2').textContent = t('look'); } await show(1);
  if (name !== undefined && page === location.hash && $('[data-member] [name=name]')) {
    $('[data-member] [name=name]').value = name;
    if ($('#nx-agree')) $('#nx-agree').checked = !!agree;
  }
  const f = $('[data-f=ad]'); if (keep && f && pk && (!pk.key || pk.key === adKey())) { form = pk; pics();  if (keep.cat) catCh(keep.cat); f.dataset.sex = keep.sex; if (form.pt) { $('#mypt').lastChild.textContent = t('ptok'); $('[data-a=removePoint]').hidden = false; } for (const e of f.elements) if (e.name in keep) e.type === 'checkbox' ? e.checked = keep[e.name] : e.value = keep[e.name]; adProgress(f); } }
const catCh = id => { const k = cat(id), f = $('[data-f=ad]'), o = val(f), x = {}; for (const [a, b] of Object.entries(o)) if (a.startsWith('x_')) x[a.slice(2)] = b; $('[data-animal]').hidden = !!k?.goods; $('#brl').innerHTML = opts(k?.breeds || []); $('#spc').hidden = !k; $('#ad-full-title').textContent = k?.goods ? adText('Məhsul haqqında', 'О товаре') : t('full'); $('#spx').innerHTML = k ? specF(id, x) : ''; };
const after = () => { const n = LS.get(signInKey('next')); LS.set(signInKey('next'), ''); navigate(n && !/^#\/(login|register)/.test(n) && !(HB.market && /^#\/admin/.test(n)) ? n : '#/me'); };
const pickP = r => r.region === 'me' ? { near: 'me', km: +r.km || 10 } : r.region ? { region: r.region, km: +r.km || 0 } : {};
const A = {
  refreshAds() { return refreshMarket('manual'); },
  memberPassword(b) {
    const field = $('#nx-password'), reveal = field.type === 'password';
    field.type = reveal ? 'text' : 'password';
    b.setAttribute('aria-pressed', String(reveal));
    b.setAttribute('aria-label', reveal ? adText('Şifrəni gizlət','Скрыть пароль') : adText('Şifrəni göstər','Показать пароль'));
  },
  memberRules() { return ask(`<h2>${t('rules')}</h2><p class="pre">${esc(RULES[L()])}</p>`); },
  memberPrivacy() { return ask(`<h2>${t('priv')}</h2><p class="pre">${esc(HB.market ? t('marketPrivacy') : PRIV[L()])}</p>`); },
  demoPhoto() {
    if ((HB.market || (server && !HB.privateTest && !HB.sharedTest)) || !form || form.pu || form.sending || form.imgs.length >= conf.maxPhotos ||
        form.imgs.includes('demo:jersey-test')) return;
    form.imgs.push('demo:jersey-test');
    pics(true);
  },
  pickAd(b) {
    const id = b.dataset.id;
    if (compareIds.has(id)) compareIds.delete(id);
    else if (compareIds.size >= 3) return toast(t('compareFull'));
    else compareIds.add(id);
    refreshCompare();

  },
  clearCompare() { compareIds.clear(); refreshCompare(); },
  async compare() {
    if (compareIds.size < 2) return toast(t('compareHelp'));
    const g = gen;
    const {items} = await api('GET','compare',{ ids: [...compareIds].join(',') });
    if (g !== gen) return;
    for (const id of compareIds) if (!items.some(l=>l.id===id)) compareIds.delete(id);
    refreshCompare();
    if (items.length < 2) return toast(t('compareHelp'));
    await ask(comparisonTable(items));
  },
  consent(b) {
    const enabled = b.dataset.choice === 'yes';
    meter.consent(enabled);
    if (enabled) screenEvent(cur().r);
    const section = b.closest('.metrics-prompt');
    if (section) {
      if (cur().r === 'me') section.outerHTML = consentUI();
      else section.remove();
    } else show(1);
    toast(t('saved'));
  },
  chartMetric(b) {
    if (!lastReport || !can(me?.role,'analytics')) return;
    metric = b.dataset.key;
    const node = $('.insights');
    if (!node) return;
    const next = document.createElement('div');
    next.innerHTML = insights(lastReport, lang, {metric, local: !server});
    node.dataset.metric = next.firstElementChild.dataset.metric;
    node.querySelector('.stat-timeline').replaceWith(next.querySelector('.stat-timeline'));
    for (const btn of node.querySelectorAll('[data-a=chartMetric]'))
      btn.setAttribute('aria-pressed', String(btn.dataset.key === metric));
  },
  chartDay(b) { if (lastReport && can(me?.role,'analytics')) selectDay($('.insights'), lastReport, b, lang); },
  reloadAnalytics() { return show(1); },
  downloadStats() { if (lastReport && can(me?.role,'analytics')) return saveCSV(lastReport, lang, NAT); },
  wg(b) { const k = b.dataset.k; wz = { ...wz, g: wz.g === k ? '' : k, cat: '', use: '', breed: '' }; show(1); }, wc(b) { wz.cat = b.dataset.k; wz.use = wz.breed = ''; show(1); }, wclr() { wz = {}; setP({}); show(1); },
  async nearMe() { LS.set('pt', (await locate()).join()); goPlace({ near: 'me', km: +getP().km || 50 }); },
  toWiz() { const q = cur().q; wz = { g: q.g || cat(q.cat)?.g || '', cat: q.cat || '', q: $('[data-f=find] [name=q]')?.value ?? q.q ?? '', min: q.min || '', max: q.max || '' }; for (const k of ['sex','use','vet','preg','breed','sort','delivery','neg','swap']) if (q[k]) wz[k] = q[k]; setP(qP(q)); location.hash = '#/find'; },
  async place() { const p = cur().r === 's' ? qP(cur().q) : getP(), v0 = p.near ? 'me' : p.region || '', rad = (v, n, i, s = '') => `<label data-s="${esc(s)}"><input type="radio" name="region" value="${esc(v)}" data-c="plc"${v === v0 ? ' checked' : ''}>${ic(i)}<span>${esc(n)}</span></label>`; const w = ask(`<h2>${t('where')}</h2><div class="pl0">${rad('', t('allaz'), 'grid')}${rad('me', t('myplace'), 'aim')}</div><p class="err" role="alert"></p><input type="search" data-c="cityf" placeholder="${t('cityf')}" aria-label="${t('cityf')}" autocomplete="off"><div class="cl">${cityO().map(([k, n]) => rad(k, n, 'pin', fold(k + ' ' + CITIES.find(c => c[0] === k)[1]))).join('')}</div><fieldset class="kmr"${v0 ? '' : ' hidden'}><legend>${t('radius')}</legend><div class="kmg">${[0, ...KMS].map(k => `<label><input type="radio" name="km" value="${k}" data-c="plc"${k === (v0 ? +p.km || 0 : 50) ? ' checked' : ''}><span>${k ? k + ' ' + t('km') : t('onlyc')}</span></label>`).join('')}</div><small class="mut">${t('straight')}</small></fieldset>`, t('show')); $('#dlg').dataset.was = v0; $('#dlg .cl input:checked')?.scrollIntoView({ block: 'center' }); countP(); const r = await w; if (r) goPlace(pickP(r)); },
  km(b) { const p = cur().r === 's' ? qP(cur().q) : getP(), k = +b.dataset.k; if (!p.region && !p.near) { const w = A.place(); const o = $(`#dlg [name=km][value="${k}"]`); if (o) o.checked = true; return w; } goPlace({ ...p, km: +p.km === k && p.region ? 0 : k }); },
  anyP() { goPlace({}); },
  async myPt() {
    const fm = form, p = await locate(), s = $('[data-f=ad] [name=region]');
    if (!s || fm !== form || fm.sending) return;
    form.pt = p;
    s.value = nearest(p)[0];
    $('#mypt').lastChild.textContent = t('ptok');
    $('[data-a=removePoint]').hidden = false;
    adProgress(s.form, true);
  },
  removePoint() {
    form.pt = null;
    $('#mypt').lastChild.textContent = t('ptadd');
    $('[data-a=removePoint]').hidden = true;
  },

  look() { ask(`<h2>${t('look')}</h2><div class="f" id="look">${look()}</div>`); },
  lang(b) { lang = b.dataset.k; LS.set('lang', lang); if (me) api('PATCH', 'me', { lang }).catch(() => {}); restyle(); },
  theme(b) { LS.set('theme', b.dataset.k); restyle(); },
  noPic(b) { const u = b.closest('.up'); u.querySelector('[type=hidden]').value = ''; u.querySelector('.upv').innerHTML = ic('cam'); b.hidden = true; },
  zoom(b) { if (b.dataset.privatePhoto) return loadPhoto(b); if (!b.src) return; ask(`<img class="zm" src="${esc(b.src)}" alt="">`); },
  th(b) { const g = $('.gal'); g.scrollTo({ left: g.clientWidth * b.dataset.n, behavior: window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }); },
  back() { history.length > 1 ? history.back() : location.hash = '#/'; }, again() { show(); },
  async fav(b) {
    if (!needLogin()) return;
    const id = b.dataset.id, d = await api('POST', 'favs/' + id);
    d.on ? favs.add(id) : favs.delete(id);
    NAT?.favoriteChanged?.(!!d.on);
    for (const el of document.querySelectorAll('[data-a=fav]')) {
      if (el.dataset.id === id) { el.classList.toggle('on', d.on); el.setAttribute('aria-pressed', String(!!d.on)); }
    }
    if (cur().r === 'favs' && !d.on) show(1);
  },
  async filter() { const { q } = cur(), c = q.cat ? cat(q.cat) : inG(q.g).length === 1 ? inG(q.g)[0] : null, us = c && optsOf(SPECS.find(s => s.id === 'use'), c), r = await ask(`<h2>${t('filter')}</h2><div class="two">${inp('min', t('price_m') + ', ' + t('from'), 'type="number" min="0" step="any"', q.min)}${inp('max', t('to'), 'type="number" min="0" step="any"', q.max)}</div>${c?.breeds.length ? `<label>${t('breed')}<select name="breed">${opts(c.breeds, q.breed, t('all'))}</select></label>` : ''}${us?.length ? `<label>${t('x_use')}<select name="use">${opts(us.map(o => [o, t('o_' + o)]), q.use, t('all'))}</select></label>` : ''}<label>${t('sex')}<select name="sex">${opts([['m', t('m')], ['f', t('f')]], q.sex, t('all'))}</select></label><label>${t('sort')}<select name="sort">${opts([['', t(+q.km ? 's_near' : q.q ? 'bestMatch' : 's_vip')], ['new', t('s_new')], ['cheap', t('s_cheap')], ['dear', t('s_dear')]], q.sort || '')}</select></label>${chk('vet', t('vetonly'), q.vet)}${chk('preg', t('pregonly'), q.preg)}${chk('delivery',t('deliv'),q.delivery)}${chk('neg',t('neg'),q.neg)}${chk('swap',t('x_swap'),q.swap)}`, t('show')); if (r) { r.q = $('[data-f=find] [name=q]')?.value ?? q.q; for (const k of ['vet', 'preg','delivery','neg','swap']) r[k] = r[k] ? '1' : ''; location.hash = '#/s?' + qs({ ...q, ...r }); } },
  async more(b) {
    const page = gen, grid = $('#gr'), hash = location.hash;
    const d = await api('GET', 'listings', { ...geoQ(cur().q), page: b.dataset.p });
    if (!grid || !b.isConnected || gen !== page || hash !== location.hash || grid !== $('#gr')) return;
    grid.insertAdjacentHTML('beforeend', d.items.map(resultCard).join(''));
    readPhotos(grid);
    if (d.more) b.dataset.p++; else b.remove();
  },
  async saveS() { if (!needLogin()) return; const q = { ...cur().q }; if (q.near) { const [a, b] = LS.get('pt').split(',').map(Number); q.region = a ? nearest([a, b])[0] : ''; delete q.near; } await api('POST', 'searches', q); toast(t('saved')); }, async delS(b) { await api('DELETE', 'searches/' + b.dataset.id); show(1); },
  async manageCalls(b) {
    if (!contactOwner()) return;
    const enable = b.dataset.enable === '1', g = gen;
    const title = enable ? adText('Zəngləri aktiv et','Включить звонки') : adText('Zəngləri bağla','Отключить звонки');
    const info = enable ? contactInfo() : adText('Alıcılar bu elanda nömrənizi artıq görməyəcək. Sizə mesaj yaza biləcəklər.', 'Покупатели больше не увидят номер в этом объявлении, но смогут написать вам.');
    if (!await ask(`<h2>${title}</h2><b dir="ltr">${esc(displayPhone(me.phone))}</b><p>${info}</p>`, title) || g !== gen) return;
    await api('PATCH', 'listings/' + b.dataset.id, {sharePhone:enable});
    if (g === gen) { toast(t('saved')); await show(1); }
  },
  async phone(b) {
    if (!me) {
      if (!HB.market) await api('POST', `listings/${b.dataset.id}/phone`).catch(e => { if (e.code === 'demo') throw e; });
      return needLogin();
    }
    const g = gen, uid = me.id;
    const d = await api('POST', `listings/${b.dataset.id}/phone`);
    if (g !== gen || uid !== me?.id || $('#dlg').open) return;
    if (!validMarketPhone(d.phone)) throw {code:'chat_only'};
    const legacy = liveAndroid && /^1\.(?:[0-8]\.\d+|9\.0)$/.test(liveAndroid);
    const number = esc(displayPhone(d.phone));
    const dial = legacy ? `<b class="phone-number" dir="ltr">${number}</b>
      <p class="mut sm">${adText('Nömrəni kopyalayın və ya birbaşa zəng üçün tətbiqi yeniləyin.', 'Скопируйте номер или обновите приложение для прямого звонка.')}</p>
      <a class="b" data-update href="https://topmuslimtraders-ai.github.io/naxir-az/check-update">${adText('Tətbiqi yenilə','Обновить приложение')}</a>` :
      `<a class="b seller-call" href="tel:${d.phone}">${ic('phone')}<span dir="ltr">${number}</span></a>`;
    const dlg = $('#dlg');
    await ask(`<section class="seller-number"><h2>${t('call')}</h2>${dial}
      <button type="button" data-a="copyPhone">${adText('Nömrəni kopyala','Скопировать номер')}</button>
      ${!HB.market && d.wa ? `<a class="b" href="https://wa.me/${d.phone.slice(1)}" target="_blank" rel="noopener">${t('wa')}</a>` : ''}
      <p class="note">${t('safe')}</p></section>`);
    if (!dlg.open && dlg.querySelector('.seller-number')) dlg.replaceChildren();
  },
  async copyPhone(b) {
    const label = b.closest('.seller-number')?.querySelector('[dir=ltr]');
    const phone = label?.textContent.replace(/\s/g, '');
    if (!validMarketPhone(phone)) return;
    try {
      await navigator.clipboard.writeText(phone);
      b.textContent = t('copied');
    } catch {
      const range = document.createRange();
      range.selectNodeContents(label);
      const selection = window.getSelection();
      selection.removeAllRanges();
      selection.addRange(range);
      b.textContent = document.execCommand?.('copy') ? t('copied') :
        adText('Nömrəni basıb saxlayın','Нажмите и удерживайте номер');
    }
  },
  chatFilter(b) { filterConversations(b.dataset.only); },
  chatEnd() { endOfChat(); },
  quickReply(b) {
    const field = b.form.elements.namedItem('text'), current = field.value;
    const previous = [...b.form.querySelectorAll('[data-reply]')].some(chip => chip.dataset.reply === current);
    const text = previous || !current.trim() ? b.dataset.reply : current + ' ' + b.dataset.reply;
    if (text.length > field.maxLength) return toast(chatLabel('Mesaj çox uzundur.', 'Сообщение слишком длинное.'));
    field.value = text;
    field.focus();
    field.setSelectionRange(text.length, text.length);
    field.dispatchEvent(new Event('input', { bubbles: true }));
  },
  msg(b) {
    if (!needLogin()) return;
    const d = $('#dlg');
    d.innerHTML = `<form class="chat-first" data-f="firstSay" data-id="${esc(b.dataset.id)}">
      <h2>${t('write')}</h2>
      <p class="mut sm">${esc(b.dataset.title)}</p>
      ${chatReplies('buyer')}
      <textarea name="text" maxlength="1000" required placeholder="${t('msg_p')}" aria-label="${t('msg_p')}"></textarea>
      <div class="err" role="alert"></div>
      <div class="act"><button type="button" data-x>${t('close')}</button><button class="go">${ic('send')}${t('send')}</button></div>
    </form>`;
    if (b.dataset.requestCall === '1') {
      d.querySelector('textarea').value = adText('Salam! Bu elanla bağlı sizə zəng etmək istəyirəm. Zəngləri aktiv edə bilərsiniz?', 'Здравствуйте! Я хочу позвонить вам по этому объявлению. Можете включить звонки?');
    }
    d.onclose = null;
    d.querySelector('[data-x]').onclick = () => d.close();
    d.showModal();
  },
  async share(b) {
    const base = 'https://topmuslimtraders-ai.github.io/naxir-az/';
    const u = HB.market ? base + location.hash : server ? server + '/' + location.hash : '';
    if (NAT?.share) return NAT.share(b.dataset.n + (u ? '\n' + u : ''));
    try {
      if (navigator.share) return await navigator.share({ title: b.dataset.n, url: u || undefined });
      await navigator.clipboard.writeText(b.dataset.n + ' ' + u);
      toast(t('copied'));
    } catch (e) {
      if (e?.name !== 'AbortError' && u) ask(`<h2>${esc(b.dataset.n)}</h2><p class="pre">${esc(u)}</p>`);
    }
  },
  async report(b) { if (!needLogin()) return; const r = await ask(`<h2>${t('report')}</h2><label>${t('why')}<select name="why">${opts(['fraud', 'category', 'duplicate', 'cruelty', 'banned', 'abuse', 'other'].map(k => [k, t('w_' + k)]), '')}</select></label><textarea name="text" maxlength="500" aria-label="${t('desc')}"></textarea>${upl('img', t('proof'))}`, t('send')); if (r) { await api('POST', 'reports', { type: b.dataset.t, target: b.dataset.id, ...r }); toast(t('thanks')); } },
  async blockU(b) { if (!needLogin()) return; await api('POST', 'blocks/' + b.dataset.id); await sync(); show(1); },
  async status(b) { await api('POST', `listings/${b.dataset.id}/status`, { to: b.dataset.to }); show(1); }, async delAd(b) { if (await ask(`<p>${t('delq')}</p>`, t('del'), 1)) { await api('DELETE', 'listings/' + b.dataset.id); show(1); } },
  rmPic(b) { form.imgs.splice(b.dataset.i, 1); pics(true); },
  adCover(b) {
    const i = +b.dataset.i;
    if (!form.imgs[i]) return;
    form.imgs.unshift(...form.imgs.splice(i, 1));
    pics(true);
    $('#pics').focus({ preventScroll: true });
    toast(adText('Əsas şəkil dəyişdirildi', 'Главное фото изменено'));
  },
  async discardAd() {
    const fm = form;
    if (!fm?.key || fm.sending) return;
    if (await ask(`<p>${adText('Qaralama və seçilmiş şəkillər silinsin?', 'Удалить черновик и выбранные фотографии?')}</p>`, t('del'), true) && fm === form && !fm.sending) {
      dropAdDraft(fm.key);
      return show();
    }
  },
  async switchAdmin() {
    if (HB.market) return;
    await api('POST','auth/logout');
    clearSession();
    if (HB.sharedTest) return navigate('#/admin');
    if (HB.privateTest) return navigate('#/admin/overview');
    LS.set(signInKey('next'),'#/admin');
    navigate('#/login');
  },
  async logout() { try { await api('POST', 'auth/logout'); } catch {} clearSession(); navigate(staffPage ? '#/admin' : '#/'); },
  async chpass() { const r = await ask(`<h2>${t('chpass')}</h2>${inp('old', t('oldp'), 'type="password" required')}${inp('password', t('newp'), 'type="password" minlength="8" required')}`, t('save')); if (r) { await enter(await api('POST', 'me/password', r)); toast(t('saved')); } },
  loginToDelete() { needLogin(); },
  async delMe() { const r = await ask(`<h2>${t('delacc')}</h2><p>${t('delaccq')}</p>${inp('password', t('pass'), 'type="password" required')}`, t('del'), 1); if (r) { await api('DELETE', 'me', r); clearSession(); navigate('#/'); } },
  async mod(b) { const { act, id } = b.dataset; let r = {}; if (['reject', 'hide'].includes(act)) r = await ask(`<h2>${t(act)}</h2>${inp('reason', t('why'), `maxlength="200" required placeholder="${t('reason_p')}"`)}`, t(act)); if (act === 'delete') r = await ask(`<p>${t('delq')}</p>`, t('del'), 1); if (!r) return; await api('POST', 'admin/listings/' + id, { act, ...r }); await sync(); if (act === 'delete' && cur().r === 'l') history.back(); else show(1); },
  async apAll(b) { if (await ask(`<p>${t('apallq')}</p>`, t('approve'))) { await api('POST', 'admin/listings', { act: 'approve', ids: b.dataset.ids.split(',') }); await sync(); show(); } },
  async user(b) { const { act, id } = b.dataset; let r = {}; if (act === 'block') r = await ask(`<h2>${t('block')}</h2>${inp('days', t('days'), 'type="number" min="1"')}${inp('reason', t('why'), 'maxlength="200"')}`, t('block'), 1); if (act === 'role') r = await ask(`<h2>${t('role')}</h2><select name="role" aria-label="${t('role')}">${opts(ROLES.slice(0, 4).map(k => [k, t('r_' + k)]), b.dataset.role)}</select>`, t('save')); if (act === 'reset') r = await ask(`<p>${t('reset')}?</p>`, t('ok')); if (!r) return; const d = await api('POST', 'admin/users/' + id, { act, ...r }); if (d.password) await ask(`<p>${t('newpass')}</p><h1>${esc(d.password)}</h1>`); show(1); },
  async rep(b) { await api('POST', 'admin/reports/' + b.dataset.id, { act: b.dataset.act }); show(1); },
  async cat(b) { const c = V.cats.find(x => x.id === b.dataset.id) || { n: ['', ''], breeds: [], ord: V.cats.length }; const r = await ask(`<h2>${t('cat')}</h2>${upl('img', t('catimg'), c.img)}${inp('n0', 'Azərbaycanca', 'required', c.n[0])}${inp('n1', 'Русский', '', c.n[1])}<label>${t('grp')}<select name="g">${opts(GROUPS.map(g => [g.id, gn(g)]), c.g || 'other')}</select></label>${inp('ord', t('sort'), 'type="number" min="0"', c.ord)}<label>${t('breeds')}<textarea name="breeds">${esc(c.breeds.join('\n'))}</textarea></label>${chk('off', t('hide'), c.off)}`, t('save')); if (r) { await api('POST', 'admin/cats', { id: c.id, img: r.img, n: [r.n0, r.n1], g: r.g, ord: r.ord, off: r.off, breeds: r.breeds.split('\n') }); conf = null; show(1); } },
  async bk() { if (!HB.web || NAT || HB.sharedTest || HB.privateTest || HB.market) return; const r = await fetch(server + '/api/v1/admin/backup', { headers: { Authorization: 'Bearer ' + token } }).catch(() => { throw { code: 'net' }; }); if (!r.ok) throw { code: 'other' }; const a = document.createElement('a'); a.href = URL.createObjectURL(await r.blob()); a.download = `naxir-az-${new Date().toISOString().slice(0, 10)}.db`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 60000); },
  async csv() { const d = await api('GET', 'admin/export'); if (NAT?.share) return NAT.share(d.csv); const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([d.csv], { type: 'text/csv' })); a.download = 'naxir-az.csv'; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 60000); },
};
const F = {
  async wiz() { location.hash = '#/s?' + qs(wzQ()); },
  async find(f) { location.hash = '#/s?' + qs({ ...(cur().r === 's' ? {} : placeQ()), ...val(f) }); }, async aq(f) { location.hash = `#/admin/${f.dataset.tab}?` + qs({ ...cur().q, page: '', ...val(f) }); },
  async login(f) {
    const session = await memberRequest(f, false);
    if (!session) return;
    await enter(session);
    if (HB.market || HB.sharedTest) conf = null;
    if (!HB.sharedTest && !(HB.market && cur().r === 'admin')) return after();
    LS.set(signInKey('next'),'');
    if (cur().r === 'admin' && me?.role === 'user') return navigate('#/');
    await show(false, true);
  },
  async register(f) {
    const session = await memberRequest(f, true);
    if (!session) return;
    await enter(session);
    if (HB.market) conf = null;
    after();
  },
  async me(f) { me = await api('PATCH', 'me', val(f)); toast(t('saved')); if (f.isConnected) show(1); },
  async firstSay(f) {
    const text = val(f).text.trim(), field = f.elements.namedItem('text');
    if (!text) { field.focus(); return; }
    field.readOnly = true;
    for (const chip of f.querySelectorAll('[data-reply]')) chip.disabled = true;
    try {
      const { id } = await api('POST', 'convs', { listing: f.dataset.id, text });
      if (!f.isConnected || !$('#dlg').open) return;
      $('#dlg').close();
      navigate('#/chat/' + id);
    } finally {
      field.readOnly = false;
      for (const chip of f.querySelectorAll('[data-reply]')) chip.disabled = false;
    }
  },
  async say(f) {
    const id = f.dataset.id, before = val(f).text;
    if (!before.trim()) return;
    const m = await api('POST', 'convs/' + id, { text: before.trim() });
    if (chatDrafts.get(id) === before) chatDrafts.delete(id);
    const visible = f.isConnected ? f : $('.thread [data-f=say]');
    if (visible?.dataset.id === id && val(visible).text === before) {
      const field = visible.querySelector('[name=text]');
      if (field) { field.value = ''; resizeComposer(field); }
      else visible.reset();
    }
    appendMessage(visible, m);
  },
  async ad(f) {
    const fm = form;
    if (!fm || fm.sending) return;
    if (fm.pu) throw { code: 'wait_up' };
    if (!adReady(f)) return;
    const values = val(f);
    const b = { ...adData(values), imgs: [...fm.imgs], pt: fm.pt };
    if (contactOwner() && (!fm.id || fm.own) && typeof values.sharePhone === 'boolean') b.sharePhone = values.sharePhone;
    if (cat(b.cat)?.goods) Object.assign(b, { sex: '', breed: '', age: '', vet: false });
    fm.sending = true;
    f.inert = true;
    try {
      const d = await api(fm.id ? 'PATCH' : 'POST', 'listings' + (fm.id ? '/' + fm.id : ''), b);
      if (fm.key && (!form || form === fm || form.key !== fm.key || form.draft === false)) dropAdDraft(fm.key);
      if (!f.isConnected || fm !== form) return;
      const autoPublished = HB.market && !fm.id && me?.role === 'user' && d.status === 'active';
      toast(autoPublished ? adText('Elan avtomatik dərc edildi','Объявление опубликовано автоматически')
        : t(fm.own === false ? 'saved' : d.status === 'active' ? 'sent_a' : 'sent_p'));
      await sync();
      if (f.isConnected && fm === form) location.hash = fm.own === false ? '#/l/' + fm.id : '#/mine';
    } finally {
      fm.sending = false;
      f.inert = false;
    }
  },
  async set(f) { const x = val(f), w = s => s.split('\n'); await api('POST', 'admin/settings', { ...x, banned: w(x.banned), protectedSpecies: w(x.protectedSpecies) }); conf = null; toast(t('saved')); show(); },
  async server(f) {
    if (HB.web) return;
    let u = val(f).url.trim().replace(/\/+$/, '');
    if (u) {
      if (!/^https?:\/\//i.test(u)) u = 'https://' + u;
      try {
        const addr = new URL(u);
        if (addr.username || addr.password || addr.pathname !== '/' || addr.search || addr.hash) throw new Error();
        if (addr.protocol !== 'https:' && !['localhost', '127.0.0.1', '[::1]'].includes(addr.hostname)) throw new Error();
        u = addr.origin;
        const r = await fetch(u + '/api/v1/config', { signal: AbortSignal.timeout?.(15000) });
        if (!r.ok || !Array.isArray((await r.json()).cats)) throw new Error();
      } catch { f.querySelector('.err').textContent = t('srv_bad'); return; }
    }
    if (!f.isConnected) return;
    if (u !== server) { clearSession(); conf = null; form = null; wz = {}; } else if (token && !me) await sync();
    server = u; LS.set('server', u); LS.set('offline', u ? '' : '1'); navigate('#/');
  }
};
document.addEventListener('click', e => { const b = e.target.closest('[data-a]'); if (b) { e.preventDefault(); busy(b, () => A[b.dataset.a](b)); } });
document.addEventListener('submit', e => { const f = e.target; if (!f.dataset.f) return; e.preventDefault(); const er = f.querySelector('.err'); if (er) er.textContent = ''; busy(f.querySelector('button:not([type=button])'), () => F[f.dataset.f](f)); });
document.addEventListener('change', async e => {
  const c = e.target.dataset.c, x = e.target; if (c === 'dark') { LS.set('dark', x.checked ? '1' : '0'); paint(); }
  if (c === 'one' && x.files[0]) { const u = x.closest('.up'), v = u.querySelector('.upv'), go = x.closest('form').querySelector('button.go'); v.classList.add('ld'); if (go) go.disabled = true; try { const { url } = await api('POST', 'images', { data: await shrink(x.files[0]) }); u.querySelector('[type=hidden]').value = url; v.innerHTML = `<img ${imageAttr(url)} alt="">`; readPhotos(v); u.querySelector('[data-a=noPic]').hidden = false; } catch (er) { toast(errT(er.code ? er : { code: 'bad_photo' })); } v.classList.remove('ld'); if (go) go.disabled = false; x.value = ''; }
  if (c === 'chatpic' && x.files[0]) {
    x.disabled = true;
    try {
      const data = await shrink(x.files[0]);
      if (!x.isConnected || $('#dlg').open) return;
      const ok = await ask(`<img class="zm" src="${esc(data)}" alt="${t('photo')}">`, t('send'));
      if (!ok || !x.isConnected) return;
      const { url } = await api('POST', 'images', { data });
      const message = await api('POST', 'convs/' + x.dataset.id, { text: '', img: url });
      appendMessage(x.form, message);
    } catch (er) {
      toast(errT(er.code ? er : { code: 'bad_photo' }));
    } finally { x.disabled = false; x.value = ''; }
  }
  if (c === 'cat') catCh(x.value);
  if (c === 'sex') x.form.dataset.sex = x.value;
  if (c === 'adreg' && form?.pt) A.removePoint();
  if (x.form?.dataset.f === 'ad' && c !== 'pic') adProgress(x.form, true);

  if (c === 'plc') {
    const f = x.form, save = f.querySelector('button.go'), er = f.querySelector('.err');
    if (x.name === 'region') {
      const was = $('#dlg').dataset.was || '', attempt = ++geoAttempt;
      er.textContent = ''; save.disabled = x.value === 'me';
      if (!x.value || x.value === 'me') {
        const filter = f.querySelector('[data-c=cityf]');
        if (filter) filter.value = '';
        for (const label of f.querySelectorAll('.cl label')) label.hidden = false;
      }
      if (x.value === 'me') {
        er.textContent = t('locating');
        try {
          const pt = await locate();
          if (attempt !== geoAttempt || !x.isConnected || !x.checked || !$('#dlg').open) return;
          LS.set('pt', pt.join()); er.textContent = '';
        } catch (e) {
          if (attempt !== geoAttempt || !x.isConnected || !x.checked || !$('#dlg').open) return;
          er.textContent = errT(e);
          const o = [...f.querySelectorAll('[name=region]')].find(y => y.value === was);
          if (o) o.checked = true;
        } finally { if (attempt === geoAttempt) save.disabled = false; }
      }
      $('#dlg').dataset.was = f.querySelector('[name=region]:checked')?.value || '';
    }
    countP();
  }
  if (c === 'pic') {
    const fm = form, f = x.form;
    if (!fm) return;
    const remaining = conf.maxPhotos - fm.imgs.length;
    // A language or theme change can replace this DOM node while retaining the same editor.
    const active = () => fm === form && (f.isConnected || !!$('[data-f=ad]'));
    if (!f?.isConnected || fm.pu || fm.sending) return;
    const fs = [...x.files].slice(0, Math.max(0, remaining));
    if (fs.length < x.files.length) toast(adText('Şəkil limiti', 'Лимит фотографий') + ' · ' + conf.maxPhotos);
    fm.pu = fs.length;
    pics();
    for (const file of fs) {
      if (!active()) { fm.pu = 0; return; }
      try {
        const data = await shrink(file);
        if (!active()) return;
        if (!server && data.length >= 2e6) throw { code: 'bad_photo' };
        const { url } = await api('POST', 'images', { data });
        if (!active()) return;
        fm.imgs.push(url);
      } catch (er) {
        if (active()) toast(errT(er.code ? er : { code: 'bad_photo' }));
      } finally {
        fm.pu = active() ? fm.pu - 1 : 0;
        if (active()) pics(true);
      }
    }
  }
});
document.addEventListener('input', e => { const x = e.target;
  if (x.form?.dataset.member !== undefined) {
    const invalid = x.form.querySelector('[aria-invalid=true]');
    if (invalid === x || !invalid) {
      x.removeAttribute('aria-invalid');
      x.removeAttribute('aria-describedby');
      x.form.querySelector('.err').textContent = '';
      x.form.querySelector('.nx-recover').hidden = true;
    }
    return;
  }
  if (x.form?.dataset.f === 'ad' && x.type !== 'file') return adProgress(x.form, true);
  if (x.dataset.c === 'wz') { wz[x.name] = x.value.trim(); $('#wzt').textContent = wzT(); $('[data-a=wclr]').hidden = !(Object.values(wz).some(Boolean) || getP().region || getP().near); clearTimeout(cpT); return cpT = setTimeout(async () => { const n = ++cpN, d = await api('GET', 'listings', geoQ(wzQ())).catch(() => null), b = $('#wzb'); if (d && b && n === cpN) b.lastChild.textContent = `${t('show')} (${d.total} ${t('found')})`; }, 250); }
  if (x.dataset.c !== 'cityf') return;
  const f = x.form, k = fold(x.value.trim()), button = f.querySelector('button.go');
  let first;
  for (const label of f.querySelectorAll('.cl label')) {
    label.hidden = !!k && !label.dataset.s.includes(k);
    if (!label.hidden && !first) first = label;
  }
  clearTimeout(cpT);
  cpN++;
  geoAttempt++;
  const selected = k ? first?.querySelector('input') : f.querySelector('[name=region][value=""]');
  const checked = f.querySelector('[name=region]:checked');
  if (checked) checked.checked = false;
  button.textContent = t('show');
  button.disabled = !selected;
  f.querySelector('.err').textContent = selected ? '' : adText('Şəhər və ya rayon tapılmadı.', 'Город или район не найден.');
  $('#dlg').dataset.was = selected?.value || '';
  if (!selected) { f.querySelector('.kmr').hidden = true; return; }
  selected.checked = true;
  cpT = setTimeout(countP, 250);
});
let cpT = 0, cpN = 0, geoAttempt = 0; async function countP() { const f = $('#dlg form'), n = ++cpN; if (!f?.querySelector('.cl')) return; const selected = val(f);
  const onlyCity = f.querySelector('[name=km][value="0"]');
  onlyCity.closest('label').hidden = selected.region === 'me';
  if (selected.region === 'me' && onlyCity.checked) f.querySelector('[name=km][value="10"]').checked = true;
  const p = pickP(selected); f.querySelector('.kmr').hidden = !(p.region || p.near); try { const { region, near, km, ...o } = cur().r === 's' ? cur().q : cur().r === 'find' ? wz : {}, d = await api('GET', 'listings', geoQ({ ...o, ...placeQ(p) })); if (n === cpN && $('#dlg').open) f.querySelector('button.go').textContent = `${t('show')} (${d.total} ${t('found')})`; } catch {} }
addEventListener('hashchange', () => { if ($('#dlg').open) $('#dlg').close(); show(); }); addEventListener('unhandledrejection', e => console.error(e.reason));
window.hbBack = () => { if ($('#dlg').open) { $('#dlg').close(); return true; } if ((location.hash || '#/') !== '#/') { history.back(); return true; } return false; };
paint();
if (staffPage && !location.hash) history.replaceState(null, '', '#/admin');
if (HB.web && !HB.market && location.pathname.startsWith('/admin')) history.replaceState(null, '', '/#/admin');
(async () => {
  if (cur().r !== 'server' || HB.web) await sync();
  if (me) try { favs = new Set((await api('GET', 'favs')).ids); } catch {}
  if (!gen) await show(false, true);
})();
setInterval(async () => {
  if (document.hidden) return;
  if (!me) return refreshMarket('poll');
  const old = [un.notes, un.chats, queue].join(), role = me.role, g = gen;
  await sync();
  if (g !== gen) return;
  if (!me || role !== me.role) return show(1);
  if (old !== [un.notes, un.chats, queue].join()) {
    if (HB.sharedTest && cur().r === 'admin' && (!cur().a[0] || ['overview','queue'].includes(cur().a[0])) && !$('#dlg').open) return show(1);
    const counter = v.querySelector('[data-queue]');
    if (counter) counter.textContent = queue;
    chrome($('#top h1')?.textContent);
  }
  await refreshMarket('poll');
}, 25000);
