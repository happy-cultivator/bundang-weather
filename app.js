'use strict';

const $ = (s) => document.querySelector(s);
const LS_DATA = 'bw:last';
const LS_SETTINGS = 'bw:settings';
const LS_SENT = 'bw:sent';

/* ---------- 날씨 코드 → 표시 ---------- */
function describe(code, isDay) {
  const d = isDay !== 0;
  if (code === 0) return { label: '맑음', icon: d ? '☀️' : '🌙', sky: d ? 'clear-day' : 'clear-night' };
  if (code === 1) return { label: '대체로 맑음', icon: d ? '🌤️' : '🌙', sky: d ? 'clear-day' : 'clear-night' };
  if (code === 2) return { label: '구름 많음', icon: d ? '⛅' : '☁️', sky: d ? 'cloudy-day' : 'cloudy-night' };
  if (code === 3) return { label: '흐림', icon: '☁️', sky: d ? 'cloudy-day' : 'cloudy-night' };
  if (code === 45 || code === 48) return { label: '안개', icon: '🌫️', sky: 'fog' };
  if ([51, 53, 55].includes(code)) return { label: '이슬비', icon: '🌦️', sky: 'rain' };
  if ([56, 57].includes(code)) return { label: '어는 이슬비', icon: '🌧️', sky: 'rain' };
  if (code === 61) return { label: '약한 비', icon: '🌧️', sky: 'rain' };
  if (code === 63) return { label: '비', icon: '🌧️', sky: 'rain' };
  if (code === 65) return { label: '강한 비', icon: '🌧️', sky: 'rain' };
  if ([66, 67].includes(code)) return { label: '어는 비', icon: '🌧️', sky: 'rain' };
  if ([71, 73, 75, 77].includes(code)) return { label: code === 77 ? '싸락눈' : '눈', icon: '🌨️', sky: 'snow' };
  if ([80, 81, 82].includes(code)) return { label: '소나기', icon: '🌦️', sky: 'rain' };
  if ([85, 86].includes(code)) return { label: '눈 소나기', icon: '🌨️', sky: 'snow' };
  if (code === 95) return { label: '뇌우', icon: '⛈️', sky: 'rain' };
  if (code === 96 || code === 99) return { label: '우박 동반 뇌우', icon: '⛈️', sky: 'rain' };
  return { label: '알 수 없음', icon: '❔', sky: d ? 'cloudy-day' : 'cloudy-night' };
}

function gradePM25(v) {
  if (v == null) return '–';
  return v <= 15 ? '좋음' : v <= 35 ? '보통' : v <= 75 ? '나쁨' : '매우 나쁨';
}
function gradePM10(v) {
  if (v == null) return '–';
  return v <= 30 ? '좋음' : v <= 80 ? '보통' : v <= 150 ? '나쁨' : '매우 나쁨';
}

const hourLabel = (t) => {
  const h = +t.slice(11, 13);
  if (h === 0) return '오전 12시';
  if (h < 12) return `오전 ${h}시`;
  if (h === 12) return '오후 12시';
  return `오후 ${h - 12}시`;
};
const DAYS = ['일', '월', '화', '수', '목', '금', '토'];
const dayName = (ymd) => DAYS[new Date(ymd + 'T00:00:00Z').getUTCDay()];
const r = (n) => Math.round(n);

/* ---------- 렌더링 ---------- */
function render(data, fromCache) {
  const { weather: w, air } = data;
  const c = w.current;
  const info = describe(c.weather_code, c.is_day);

  document.body.dataset.sky = info.sky;
  document.querySelector('meta[name="theme-color"]').content =
    getComputedStyle(document.body).getPropertyValue('--sky-top').trim() || '#2f6fb5';

  $('#icon').textContent = info.icon;
  $('#temp').textContent = r(c.temperature_2m);
  $('#cond').textContent = info.label;
  $('#feels').textContent = `체감 ${r(c.apparent_temperature)}° · 오늘 ${r(w.daily.temperature_2m_min[0])}° / ${r(w.daily.temperature_2m_max[0])}°`;

  const alerts = BW.computeAlerts(w, air, loadSettings().threshold);
  $('#summary').textContent = alerts.length
    ? alerts.map((a) => a.body).join(' ')
    : '특별히 챙길 건 없어요.';

  $('#stamp').textContent = `${c.time.slice(5, 7)}월 ${c.time.slice(8, 10)}일 ${c.time.slice(11, 16)} 기준` + (fromCache ? ' · 저장된 데이터' : '');

  // 시간별 (지금부터 24시간)
  const i = Math.max(BW.hourIndex(w), 0);
  const hourly = $('#hourly');
  hourly.replaceChildren();
  for (let k = i; k < Math.min(i + 24, w.hourly.time.length); k++) {
    const h = describe(w.hourly.weather_code[k], w.hourly.is_day[k]);
    const li = document.createElement('li');
    const p = w.hourly.precipitation_probability[k];
    li.innerHTML =
      `<span class="h-time">${k === i ? '지금' : hourLabel(w.hourly.time[k])}</span>` +
      `<span class="h-icon" aria-hidden="true">${h.icon}</span>` +
      `<span class="h-temp">${r(w.hourly.temperature_2m[k])}°</span>` +
      `<span class="h-pop">${p != null && p >= 10 ? p + '%' : ''}</span>`;
    li.setAttribute('aria-label', `${hourLabel(w.hourly.time[k])} ${h.label} ${r(w.hourly.temperature_2m[k])}도`);
    hourly.append(li);
  }

  // 주간
  const d = w.daily;
  const gmin = Math.min(...d.temperature_2m_min);
  const gmax = Math.max(...d.temperature_2m_max);
  const span = Math.max(gmax - gmin, 1);
  const daily = $('#daily');
  daily.replaceChildren();
  d.time.forEach((day, k) => {
    const info2 = describe(d.weather_code[k], 1);
    const left = ((d.temperature_2m_min[k] - gmin) / span) * 100;
    const width = ((d.temperature_2m_max[k] - d.temperature_2m_min[k]) / span) * 100;
    const p = d.precipitation_probability_max[k];
    const li = document.createElement('li');
    li.innerHTML =
      `<span class="d-name">${k === 0 ? '오늘' : dayName(day)}</span>` +
      `<span class="d-icon" aria-hidden="true">${info2.icon}</span>` +
      `<span class="d-pop">${p != null && p >= 10 ? p + '%' : ''}</span>` +
      `<span class="d-min">${r(d.temperature_2m_min[k])}°</span>` +
      `<span class="d-bar" aria-hidden="true"><i style="left:${left}%;width:${Math.max(width, 4)}%"></i></span>` +
      `<span class="d-max">${r(d.temperature_2m_max[k])}°</span>`;
    daily.append(li);
  });

  // 상세
  const pm25 = air && air.current ? air.current.pm2_5 : null;
  const pm10 = air && air.current ? air.current.pm10 : null;
  const rows = [
    ['습도', `${r(c.relative_humidity_2m)}%`],
    ['바람', `${c.wind_speed_10m.toFixed(1)} m/s`],
    ['강수량', `${c.precipitation} mm`],
    ['초미세먼지', pm25 != null ? `${gradePM25(pm25)} (${r(pm25)})` : '–'],
    ['미세먼지', pm10 != null ? `${gradePM10(pm10)} (${r(pm10)})` : '–'],
  ];
  $('#details').replaceChildren(
    ...rows.flatMap(([k, v]) => {
      const dt = document.createElement('dt');
      const dd = document.createElement('dd');
      dt.textContent = k;
      dd.textContent = v;
      return [dt, dd];
    })
  );
}

/* ---------- 데이터 ---------- */
async function getJSON(url) {
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), 12000);
  try {
    const res = await fetch(url, { signal: ctrl.signal });
    if (!res.ok) throw new Error(res.status);
    return await res.json();
  } finally {
    clearTimeout(t);
  }
}

async function load() {
  $('#refresh').disabled = true;
  try {
    const [weather, air] = await Promise.all([
      getJSON(BW.forecastUrl),
      getJSON(BW.airUrl).catch(() => null),
    ]);
    const data = { weather, air };
    try { localStorage.setItem(LS_DATA, JSON.stringify(data)); } catch {}
    render(data, false);
    maybeNotify(data);
  } catch {
    if (!cached) $('#stamp').textContent = '날씨를 불러오지 못했어요. 연결을 확인하고 새로고침해 주세요.';
    else $('#stamp').textContent += ' · 새로고침 실패';
  } finally {
    $('#refresh').disabled = false;
  }
}

let cached = null;
try { cached = JSON.parse(localStorage.getItem(LS_DATA) || 'null'); } catch {}

/* ---------- 설정 · 알림 ---------- */
function loadSettings() {
  try {
    return { notify: false, threshold: 50, ...JSON.parse(localStorage.getItem(LS_SETTINGS) || '{}') };
  } catch {
    return { notify: false, threshold: 50 };
  }
}

async function saveSettings(s) {
  try { localStorage.setItem(LS_SETTINGS, JSON.stringify(s)); } catch {}
  try {
    const c = await caches.open('bw-settings');
    await c.put('settings.json', new Response(JSON.stringify(s), { headers: { 'Content-Type': 'application/json' } }));
  } catch {}
}

async function registerPeriodicSync() {
  try {
    const reg = await navigator.serviceWorker.ready;
    if (!('periodicSync' in reg)) return false;
    await reg.periodicSync.register('weather-check', { minInterval: 3 * 60 * 60 * 1000 });
    return true;
  } catch {
    return false;
  }
}

async function show(al, tag) {
  const reg = await navigator.serviceWorker.ready;
  await reg.showNotification(al.title, {
    body: al.body,
    tag: tag || al.type,
    icon: 'icons/icon-192.png',
    badge: 'icons/icon-192.png',
    data: { url: './' },
  });
}

async function maybeNotify(data) {
  const s = loadSettings();
  if (!s.notify || !('Notification' in window) || Notification.permission !== 'granted') return;
  const w = data.weather;
  const day = w.current.time.slice(0, 10);
  const block = Math.floor(+w.current.time.slice(11, 13) / 6);
  let sent = {};
  try { sent = JSON.parse(localStorage.getItem(LS_SENT) || '{}'); } catch {}
  for (const k of Object.keys(sent)) if (!k.includes(day)) delete sent[k];

  for (const al of BW.computeAlerts(w, data.air, s.threshold)) {
    const key = `${al.type}:${day}:${block}`;
    if (sent[key]) continue;
    sent[key] = 1;
    try { await show(al, key); } catch {}
  }
  try { localStorage.setItem(LS_SENT, JSON.stringify(sent)); } catch {}
}

function setupSettings() {
  const dlg = $('#settings');
  const notify = $('#notify');
  const threshold = $('#threshold');
  const note = $('#notify-note');
  const supported = 'Notification' in window && 'serviceWorker' in navigator;

  const refreshNote = () => {
    if (!supported) {
      note.textContent = '이 브라우저는 알림을 지원하지 않아요.';
      notify.disabled = true;
    } else if (Notification.permission === 'denied') {
      note.textContent = '알림이 차단돼 있어요. 브라우저 설정에서 이 사이트의 알림을 허용해 주세요.';
    } else {
      note.textContent = '앱을 열 때 조건을 확인해 알려드려요. 설치한 Android 크롬에서는 앱을 닫아도 몇 시간 간격으로 확인해요.';
    }
  };

  $('#open-settings').addEventListener('click', () => {
    const s = loadSettings();
    notify.checked = s.notify && supported && Notification.permission === 'granted';
    threshold.value = String(s.threshold);
    refreshNote();
    dlg.showModal();
  });

  notify.addEventListener('change', async () => {
    const s = loadSettings();
    if (notify.checked) {
      const perm = await Notification.requestPermission();
      if (perm !== 'granted') {
        notify.checked = false;
        s.notify = false;
        refreshNote();
      } else {
        s.notify = true;
        registerPeriodicSync();
      }
    } else {
      s.notify = false;
    }
    await saveSettings(s);
  });

  threshold.addEventListener('change', async () => {
    const s = loadSettings();
    s.threshold = +threshold.value;
    await saveSettings(s);
    if (cached) render(cached, true);
  });

  $('#test-notify').addEventListener('click', async () => {
    if (!supported) return;
    if (Notification.permission !== 'granted') {
      const perm = await Notification.requestPermission();
      if (perm !== 'granted') { refreshNote(); return; }
    }
    try {
      await show({ type: 'test', title: '분당 날씨', body: '알림이 잘 도착했어요.' }, 'test');
    } catch {
      note.textContent = '알림을 보내지 못했어요. 앱을 새로고침한 뒤 다시 시도해 주세요.';
    }
  });

  // 설치 버튼
  let deferred = null;
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    deferred = e;
    $('#install').hidden = false;
  });
  $('#install').addEventListener('click', async () => {
    if (!deferred) return;
    deferred.prompt();
    await deferred.userChoice;
    deferred = null;
    $('#install').hidden = true;
  });
  window.addEventListener('appinstalled', () => { $('#install').hidden = true; });
}

/* ---------- 시작 ---------- */
if (cached) render(cached, true);
setupSettings();
$('#refresh').addEventListener('click', load);
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible') load();
});
setInterval(() => { if (document.visibilityState === 'visible') load(); }, 30 * 60 * 1000);

if ('serviceWorker' in navigator) {
  navigator.serviceWorker.register('sw.js').catch(() => {});
}
load();
