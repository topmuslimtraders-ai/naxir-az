// Privacy-preserving daily client counters and a self-contained admin view.
const allowedPeriods = [1, 7, 30];
export const periodOf = value => allowedPeriods.includes(Number(value)) ? Number(value) : 7;
const count = value => Number.isSafeInteger(value) && value >= 0 ? value : 0;
const iso = value => /^\d{4}-\d{2}-\d{2}$/.test(value) ? value : '';
const labelDate = value => iso(value).slice(5).split('-').reverse().join('.');
const shortID = () => [...crypto.getRandomValues(new Uint8Array(16))]
  .map(x => x.toString(16).padStart(2, '0')).join('');
const periodDay = now => new Date(now + 4 * 3600000).toISOString().slice(0, 10);
const routes = new Map([
  ['', 'home'], ['s', 'search'], ['find', 'search'], ['l', 'listing'],
  ['new', 'new'], ['edit', 'new'], ['me', 'profile'], ['chat', 'chat'], ['chats', 'chat'],
  ['mine', 'profile'], ['favs', 'other'], ['notes', 'other'], ['u', 'other']
]);
export function makeMeter(storage, origin, platform, now = Date.now, uid = shortID) {
  const key = () => 'metrics:' + origin();
  const enabled = () => storage.get(key()) === 'yes';
  function consent(state) {
    storage.set(key(), state ? 'yes' : 'no');
    if (!state) storage.set(key() + ':day', '');
  }
  function record(route, role, returning = false) {
    if (!enabled() || !routes.has(route) || (role && role !== 'user')) return null;
    const current = now(), day = periodDay(current), storageKey = key() + ':day';
    let value;
    try { value = JSON.parse(storage.get(storageKey)); } catch { /* first visit */ }
    const valid = id => typeof id === 'string' && /^[a-f0-9]{32}$/.test(id);
    const restart = value?.day !== day || !valid(value?.visit);
    const freshSession = restart || !valid(value?.session) || !Number.isFinite(value.at) ||
      current < value.at || current - value.at >= 1800000;
    if (returning && !freshSession) return null;
    const visit = restart ? uid() : value.visit, session = freshSession ? uid() : value.session;
    storage.set(storageKey, JSON.stringify({day, visit, session, at:current}));
    const event = returning ? 'session' : route === 'l' ? 'view' : route === 's' ? 'search' : 'page';
    return {visit, session, platform, event, page:routes.get(route)};
  }
  return {record, enabled, consent, undecided: () => !storage.get(key())};
}

const words = {
  az: {
    title:'Ziyarətçilər və fəaliyyət', clock:'Bakı vaxtı', date:'Tarix', today:'Bu gün', d7:'7 gün', d30:'30 gün',
    update:'Yenilə', export:'CSV yüklə', sessions:'Sessiyalar', visitors:'Ziyarətçilər', accounts:'Aktiv hesablar',
    guestVisitors:'Qonaqlar', signedInVisitors:'Daxil olanlar', pageviews:'Səhifə baxışları',
    searches:'Axtarışlar', views:'Elana baxışlar', logins:'Uğurlu girişlər', registrations:'Yeni hesablar',
    listings:'Yeni elanlar', favorites:'Seçilmişlərə əlavə', phones:'Nömrəyə baxışlar', messages:'Göndərilən mesajlar', reports:'Şikayətlər',
    people:'Günlük auditoriya', actions:'İstifadəçi fəaliyyəti', sources:'Sessiyaların bölgüsü', pages:'Baxılan bölmələr',
    daily:'Günlər üzrə', home:'Əsas səhifə', search:'Axtarış', listing:'Elan', chat:'Mesajlar', profile:'Profil', new:'Elan forması', other:'Digər',
    note:'Yalnız razılıq verən ziyarətçilərin fəaliyyəti sayılır. İşçi hesabları daxil deyil. Bir ziyarətçi eyni gündə bir brauzer və ya tətbiqdə bir dəfə sayılır. Bir nəfər bir neçə cihazdan istifadə edə bilər.',
    sum:'Dövr üzrə ziyarətçi və hesab sayları gündəlik rəqəmlərin cəmidir. Eyni adam fərqli günlərdə yenidən sayılır.',
    about:'Sessiya 30 dəqiqəlik fasilədən sonra və hər yeni gündə yenidən başlayır. Nömrəyə baxış zəngin baş tutduğunu göstərmir.',
    no:'Bu dövr üçün hələ məlumat yoxdur.', scope:'Sınaq rejimi · Yalnız bu cihazın göstəriciləri',
    demo:'Nümunə göstəricilər · Həqiqi istifadəçi məlumatları deyil', details:'Günlük cədvəl', guidance:'Göstəricilər necə hesablanır?',
    total:'Cəmi', traffic:'Günlük dinamika', data:'Məlumatlar', on:'Aktiv göstərici', choose:'Dövrü seçin', byDay:'Günlük cəmlər',
    sessionHint:'30 dəqiqəlik fasilə', activity:'Əsas göstəricilər'
  },
  ru: {
    title:'Аудитория и активность', clock:'Время Баку', date:'Дата', today:'Сегодня', d7:'7 дней', d30:'30 дней',
    update:'Обновить', export:'Скачать CSV', sessions:'Сеансы', visitors:'Посетители', accounts:'Активные аккаунты',
    guestVisitors:'Гости', signedInVisitors:'Вошедшие', pageviews:'Просмотры страниц',
    searches:'Поиски', views:'Просмотры объявлений', logins:'Успешные входы', registrations:'Новые аккаунты',
    listings:'Новые объявления', favorites:'Добавления в избранное', phones:'Просмотры номера', messages:'Отправленные сообщения', reports:'Жалобы',
    people:'Аудитория за день', actions:'Действия пользователей', sources:'Сеансы по платформам', pages:'Просмотры разделов',
    daily:'По дням', home:'Главная', search:'Поиск', listing:'Объявление', chat:'Чаты', profile:'Профиль', new:'Форма объявления', other:'Другие',
    note:'Учитываются только посетители, давшие согласие. Аккаунты сотрудников исключены. Посетитель учитывается один раз в день в одном браузере или приложении. У человека может быть несколько устройств.',
    sum:'Число посетителей и аккаунтов за период складывается из дневных значений. В разные дни один человек учитывается повторно.',
    about:'Новый сеанс начинается после 30 минут бездействия или в начале дня. Просмотр номера не подтверждает звонок.',
    no:'Нет данных за выбранный период.', scope:'Тестовый режим · Данные только с этого устройства',
    demo:'Пример отчёта · Показатели условные', details:'Таблица по дням', guidance:'Как считаются показатели?',
    total:'Всего', traffic:'Динамика по дням', data:'Данные', on:'Активный показатель', choose:'Выберите период', byDay:'Сумма по дням',
    sessionHint:'Перерыв 30 минут', activity:'Основные показатели'
  }
};
const mainKeys = ['visitors','sessions','accounts','pageviews'];
const actions = ['logins','registrations','searches','views','listings','favorites','phones','messages','reports'];
const pages = ['home','search','listing','chat','profile','new','other'];
const platforms = ['ios','android','web'], platform = {ios:'iOS', android:'Android', web:'Web'};
const metricKeys = [...mainKeys,'guestVisitors','signedInVisitors',...actions];
const csvCell = text => '"' + String(text).replaceAll('"','""') + '"';
export function reportCSV(report, lang) {
  const T = words[lang] || words.az;
  const columns = [T.date, ...metricKeys.map(k => T[k]), ...platforms.map(k => platform[k]), ...pages.map(k => T.pages + ' · ' + T[k])];
  return '\uFEFF' + [columns, ...report.daily.map(x => [
    iso(x.date), ...metricKeys.map(k => count(x[k])), ...platforms.map(k => count(x.platforms?.[k])), ...pages.map(k => count(x.pages?.[k]))
  ])].map(row => row.map(csvCell).join(',')).join('\r\n');
}
const glyph = path => `<svg viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${path}"/></svg>`;
const refresh = glyph('M20 6v5h-5M4 18v-5h5M5 8a8 8 0 0 1 14 1l1 2M4 13l1 2a8 8 0 0 0 14 1');
const download = glyph('M12 3v12m-5-5 5 5 5-5M4 16v4h16v-4');
export function insights(report, lang, settings = {}) {
  const T = words[lang] || words.az, d = report.totals, days = periodOf(report.days), list = report.daily;
  const chosen = mainKeys.includes(settings.metric) ? settings.metric : 'visitors';
  const fmt = new Intl.NumberFormat(lang === 'ru' ? 'ru' : 'az').format;
  const number = x => fmt(count(x));
  const cap = Math.max(1, ...list.map(row => count(row[chosen])));
  const last = list.at(-1);
  const dates = days === 1 ? iso(last?.date) : labelDate(list[0]?.date) + ' – ' + labelDate(last?.date);
  const caption = settings.demo ? T.demo : settings.local ? T.scope : '';
  const stats = mainKeys.map(k => `<button type="button" class="stat-tile" data-a="chartMetric" data-key="${k}" aria-pressed="${chosen===k}">
    <span>${T[k]}</span><strong>${number(d[k])}</strong>
    <small>${days === 1 ? T.today : T.today + ' · ' + number(last?.[k])}</small></button>`).join('');
  const bars = list.map((item,i) => {
    const value = count(item[chosen]), date = labelDate(item.date);
    const visible = days <= 7 || i%5===0 || i===list.length-1;
    const summary = date+' · '+T[chosen]+' '+number(value);
    return `<button type="button" data-a="chartDay" data-index="${i}" aria-pressed="${i===list.length-1}" aria-label="${summary}" title="${summary}">
      <span>${days<=7?number(value):''}</span>
      <i style="--m:${value/cap*100}%;--v:${value ? 1 : 0}"></i><small>${visible?date:''}</small></button>`;
  }).join('');
  const lines = (data, keys, labels, base) => keys.map(k => {
    const val=count(data?.[k]), pct=base>0?Math.min(100,Math.round(val/base*100)):0;
    return `<div class="stat-row"><span>${labels[k]}</span><b>${number(val)}</b>${base===undefined?'':`<small>${pct}%</small><i><i style="width:${pct}%"></i></i>`}</div>`;
  }).join('');
  const headers = ['date',...mainKeys,'logins','registrations','searches','views','listings','phones','messages'];
  return `<section class="insights" data-days="${days}" data-metric="${chosen}">
    ${caption ? `<div class="stat-notice">${caption}</div>` : ''}
    <div class="stat-head"><div><h1>${T.title}</h1><p>${dates} · ${T.clock}</p></div>
    <div class="stat-buttons">
    ${settings.demo ? '' : `<button type="button" data-a="reloadAnalytics" aria-label="${T.update}" title="${T.update}">${refresh}</button>`}
    <button type="button" data-a="downloadStats">${download}<span>${T.export}</span></button></div></div>
    <div class="stat-period" role="group" aria-label="${T.choose}">${allowedPeriods.map((x,i) => `<a href="#/admin/analytics?days=${x}" ${days===x?'aria-current="page"':''}>${T[['today','d7','d30'][i]]}</a>`).join('')}</div>
    ${days>1?`<p class="stat-sum">${T.sum}</p>`:''}
    <div class="stat-tiles" role="group" aria-label="${T.activity}">${stats}</div>
    <div class="stat-panels"><div class="stat-block stat-timeline">
      <div class="stat-head"><h2>${T[chosen]}</h2><output aria-live="polite" id="metric-output">${labelDate(last?.date)} · ${number(last?.[chosen])}</output></div>
      ${list.some(item=>count(item[chosen])>0)? `<div class="stat-chart" data-no-swipe>${bars}</div>`:`<p class="stat-empty">${T.no}</p>`}
    </div>
    <div class="stat-block stat-sources"><h2>${T.sources}</h2>${lines(d.platforms,platforms,platform,count(d.sessions))}</div></div>
    <div class="stat-panels"><div class="stat-block"><h2>${T.actions}</h2>${lines(d,actions,T)}</div>
    <div class="stat-stack"><div class="stat-block"><h2>${days===1?T.people:T.byDay}</h2>
      ${lines(d,['guestVisitors','signedInVisitors'],T,count(d.visitors))}</div>
      <div class="stat-block"><h2>${T.pages}</h2>${lines(d.pages,pages,T)}</div>
    </div></div>
    <details class="stat-block"><summary>${T.details}</summary><div class="stat-scroll" data-no-swipe>
      <table><thead><tr>${headers.map(k=>`<th>${T[k]}</th>`).join('')}</tr></thead>
      <tbody>${list.slice().reverse().map(item=>`<tr>${headers.map(k=>`<td>${k==='date'?iso(item.date):number(item[k])}</td>`).join('')}</tr>`).join('')}</tbody></table>
    </div></details>
    <details class="stat-block stat-help"><summary>${T.guidance}</summary><p>${T.note} ${T.about}</p></details>
  </section>`;
}
export function selectDay(root, report, element, lang) {
  const row = report.daily[Number(element.dataset.index)], k = root.dataset.metric;
  if (!row || !mainKeys.includes(k)) return;
  for (const btn of root.querySelectorAll('[data-a=chartDay]')) btn.setAttribute('aria-pressed', String(btn===element));
  root.querySelector('#metric-output').textContent = labelDate(row.date) + ' · ' + new Intl.NumberFormat(lang).format(count(row[k]));
}
export function saveCSV(report, lang, native, demo = false) {
  const body = reportCSV(report, lang);
  if (native?.share) return native.share(body);
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([body],{type:'text/csv;charset=utf-8'}));
  a.download = 'Naxir.az-' + (demo?'Demo-':'') + iso(report.today) + '-' + periodOf(report.days) + '.csv';
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 10000);
}
