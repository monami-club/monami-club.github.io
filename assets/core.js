/* Mon'Ami Club – gemeinsame Helfer (API, UI) */
window.MA = (() => {
  const CFG = {
    url: 'https://vmxeinvrpiopjjsvywpt.supabase.co',
    key: 'sb_publishable_o2WuoXd8JTM-0ZhPuItHYw_DLhi5iO2', // öffentlicher Schlüssel – Daten sind serverseitig geschützt
  };

  const ERR = {
    SESSION_INVALID: 'Bitte melde dich erneut an.',
    LOGIN_FAILED: 'Zugangsdaten stimmen nicht.',
    LOCKED: 'Zu viele Versuche. Bitte in 15 Minuten erneut probieren.',
    NAME_INVALID: 'Bitte gib deinen Namen ein.',
    CONTACT_INVALID: 'Bitte gib eine gültige E-Mail oder Handynummer ein.',
    CONTACT_TAKEN: 'Mit dieser E-Mail/Nummer gibt es schon ein Konto. Melde dich an.',
    UNDER_18: 'Der Club ist erst ab 18 Jahren.',
    PASSWORD_SHORT: 'Das Passwort braucht mindestens 6 Zeichen.',
    PIN_SHORT: 'Die PIN braucht mindestens 6 Ziffern.',
    NOT_ENOUGH_POINTS: 'Dafür reichen die Punkte noch nicht.',
    LEVEL_TOO_LOW: 'Diese Prämie gibt es erst ab einem höheren Level.',
    TOO_MANY_OPEN: 'Du hast schon 3 offene Prämien. Löse sie zuerst ein.',
    REWARD_INACTIVE: 'Diese Prämie ist gerade nicht verfügbar.',
    RULE_INACTIVE: 'Diese Aktion ist gerade nicht aktiv.',
    CLAIM_PENDING: 'Deine Anfrage liegt schon beim Team.',
    NOT_BIRTHDAY: 'Geburtstagspunkte gibt es nur ±7 Tage um den Geburtstag.',
    NOT_FOUND: 'Nicht gefunden.',
    REDEMPTION_INVALID: 'Code ist ungültig, abgelaufen oder schon eingelöst.',
    NO_PERMISSION: 'Dafür brauchst du Admin-Rechte.',
    ALREADY_SETUP: 'Es gibt schon einen Inhaber-Zugang.',
    SELF_LOCKOUT: 'Du kannst dir selbst nicht die Admin-Rechte nehmen.',
    SYSTEM_RULE: 'Diese Regel ist systemrelevant. Du kannst sie nur deaktivieren.',
    WHEEL_WAIT: 'Dein nächster Dreh ist noch nicht frei.',
    WHEEL_OFF: 'Das Glücksrad macht gerade Pause.',
    WHEEL_CONFIG: 'Bitte prüfe die Gewinne: 4 bis 12 Felder, jedes mit Name und Chance.',
    WHEEL_TOBACCO: 'Shisha und Tabak dürfen nicht verlost werden (§ 20b Tabakerzeugnisgesetz).',
    WHEEL_CASH: 'Auf dem Rad gibt es keine Geldgewinne.',
    MEMBER_NOT_FOUND: 'Mitglied nicht gefunden.',
  };

  function errText(msg) {
    msg = String(msg || '');
    if (msg.startsWith('COOLDOWN:')) return 'Schon vergeben. Wieder möglich ab ' + msg.slice(9) + '.';
    for (const k in ERR) if (msg.includes(k)) return ERR[k];
    if (/fetch|network|Failed/i.test(msg)) return 'Keine Verbindung. Bitte Internet prüfen.';
    return 'Etwas ist schiefgelaufen. Bitte nochmal versuchen.';
  }

  async function rpc(fn, args = {}) {
    let res;
    try {
      res = await fetch(`${CFG.url}/rest/v1/rpc/${fn}`, {
        method: 'POST',
        headers: { apikey: CFG.key, 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify(args),
      });
    } catch (e) { const er = new Error(errText('network')); er.code = 'NETWORK'; throw er; }
    const txt = await res.text();
    let data = null; try { data = txt ? JSON.parse(txt) : null; } catch { data = txt; }
    if (!res.ok) {
      const raw = (data && (data.message || data.hint)) || res.statusText;
      const er = new Error(errText(raw)); er.raw = raw; er.code = (Object.keys(ERR).find(k => raw.includes(k))) || 'ERR';
      throw er;
    }
    return data;
  }

  async function wallet(body) {
    let res;
    try { res = await fetch(`${CFG.url}/functions/v1/wallet`, { method: 'POST', headers: { apikey: CFG.key, 'Content-Type': 'application/json' }, body: JSON.stringify(body) }); }
    catch { throw new Error(errText('network')); }
    const d = await res.json().catch(() => ({}));
    if (!res.ok) { const er = new Error(d.error === 'WALLET_NOT_CONFIGURED' ? 'Wallet ist noch nicht eingerichtet.' : d.error === 'SESSION_INVALID' ? ERR.SESSION_INVALID : 'Wallet gerade nicht erreichbar. Bitte gleich nochmal.'); er.code = d.error; throw er; }
    return d;
  }
  const walletSync = (token, member_id) => wallet({ token, action: 'sync', member_id }).catch(() => {});
  const OS = /iphone|ipad|ipod/i.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1) ? 'ios' : /android/i.test(navigator.userAgent) ? 'android' : 'other';

  // ---- DOM ----
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  function toast(msg, type = '') {
    let box = $('.toasts');
    if (!box) { box = document.createElement('div'); box.className = 'toasts'; document.body.appendChild(box); }
    const t = document.createElement('div'); t.className = 'toast ' + type; t.textContent = msg; box.appendChild(t);
    setTimeout(() => { t.style.transition = 'opacity .3s, transform .3s'; t.style.opacity = 0; t.style.transform = 'translateY(-8px)'; setTimeout(() => t.remove(), 320); }, 3200);
  }

  function sheet(html, { onOpen, onClose } = {}) {
    const bg = document.createElement('div'); bg.className = 'sheet-bg';
    bg.innerHTML = `<div class="sheet" role="dialog" aria-modal="true"><div class="grab"></div>${html}</div>`;
    document.body.appendChild(bg); document.body.style.overflow = 'hidden';
    requestAnimationFrame(() => bg.classList.add('show'));
    const close = () => { bg.querySelector('.sheet').dispatchEvent(new Event('zu')); bg.classList.remove('show'); document.body.style.overflow = ''; setTimeout(() => bg.remove(), 320); onClose && onClose(); };
    bg.addEventListener('click', e => { if (e.target === bg || e.target.closest('[data-close]')) close(); });
    const sh = bg.querySelector('.sheet');
    onOpen && onOpen(sh, close);
    return { el: sh, close };
  }

  function closeSheets() { document.querySelectorAll('.sheet-bg').forEach(b => { b.querySelector('.sheet').dispatchEvent(new Event('zu')); b.remove(); }); document.body.style.overflow = ''; }

  function confirmSheet(title, text, okLabel = 'Bestätigen', danger = false) {
    return new Promise(resolve => {
      let done = false;
      sheet(`<div class="stack"><h2 class="h2">${esc(title)}</h2><p class="mut">${esc(text)}</p>
        <button class="btn full ${danger ? 'danger' : 'pri'}" data-ok>${esc(okLabel)}</button>
        <button class="btn full sec" data-close>Abbrechen</button></div>`, {
        onOpen: (el, close) => el.querySelector('[data-ok]').onclick = () => { done = true; resolve(true); close(); },
        onClose: () => { if (!done) resolve(false); },
      });
    });
  }

  async function busy(btn, fn) {
    if (btn.disabled) return;
    const html = btn.innerHTML; btn.disabled = true; btn.innerHTML = '<span class="spin"></span>';
    try { return await fn(); } finally { btn.disabled = false; btn.innerHTML = html; }
  }

  function qrSVG(text, margin = 0) {
    const q = qrcode(0, 'M'); q.addData(text); q.make();
    return q.createSvgTag({ cellSize: 8, margin, scalable: true });
  }

  function countUp(el, to, ms = 900) {
    const from = +el.dataset.v || 0; el.dataset.v = to;
    if (from === to) { el.textContent = to.toLocaleString('de-DE'); return; }
    const t0 = performance.now();
    const step = t => { const p = Math.min(1, (t - t0) / ms), e = 1 - Math.pow(1 - p, 3);
      el.textContent = Math.round(from + (to - from) * e).toLocaleString('de-DE'); if (p < 1) requestAnimationFrame(step); };
    requestAnimationFrame(step);
  }

  const fmtDate = d => d ? new Date(d).toLocaleDateString('de-DE', { day: '2-digit', month: '2-digit', year: 'numeric' }) : '';
  const fmtDT = d => d ? new Date(d).toLocaleString('de-DE', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }) : '';
  function ago(d) {
    const s = (Date.now() - new Date(d)) / 1000;
    if (s < 60) return 'gerade eben'; if (s < 3600) return `vor ${Math.floor(s / 60)} Min.`;
    if (s < 86400) return `vor ${Math.floor(s / 3600)} Std.`; if (s < 86400 * 7) return `vor ${Math.floor(s / 86400)} T.`;
    return fmtDate(d);
  }

  const LEVELS = [
    { n: 'Bronze', min: 0, e: '<i class="stufe s0"></i>' }, { n: 'Silber', min: 250, e: '<i class="stufe s1"></i>' },
    { n: 'Gold', min: 750, e: '<i class="stufe s2"></i>' }, { n: 'Black', min: 1500, e: '<i class="stufe s3"></i>' },
  ];
  function levelInfo(lp) {
    let i = 0; LEVELS.forEach((l, k) => { if (lp >= l.min) i = k; });
    const cur = LEVELS[i], next = LEVELS[i + 1];
    const pct = next ? Math.min(100, ((lp - cur.min) / (next.min - cur.min)) * 100) : 100;
    return { i, cur, next, pct, toNext: next ? next.min - lp : 0 };
  }

  /** Lädt ein Zusatzskript erst, wenn es gebraucht wird. */
  const geladen = {}; const nachladen = src => geladen[src] ||= new Promise((ja, nein) => { const s = document.createElement('script'); s.src = src; s.onload = ja; s.onerror = () => { delete geladen[src]; nein(new Error('Laden fehlgeschlagen')); }; document.head.append(s); });
  async function confetti() {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    try { await nachladen('assets/vendor/confetti.js'); } catch { return; }
    window.confetti({ particleCount: 110, spread: 75, origin: { y: .35 }, colors: ['#f3dbab', '#c9f1f4', '#c75a1d', '#ffffff'], zIndex: 200, disableForReducedMotion: true });
  }
  function vibrate(p = 30) { try { navigator.vibrate && navigator.vibrate(p); } catch {} }

  // Eigene Linien-Icons, 24er Raster, 1,6 Strich
  const P = {
    home: 'M4 20V10.8L12 4l8 6.8V20h-5.5v-5.5h-5V20z', gift: 'M4 11.5h16V20H4zM3 7.8h18v3.7H3zM12 7.8V20M12 7.8S10.9 3.5 8.4 3.5a2.1 2.1 0 0 0 0 4.3zM12 7.8s1.1-4.3 3.6-4.3a2.1 2.1 0 0 1 0 4.3z',
    qr: 'M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h2.5v2.5M20 14v.01M20 17.5V20h-3M14 20v-.01', menu: 'M5 4h14l-1.6 7a5.5 5.5 0 0 1-10.8 0zM12 15.6V20M8 20h8M6 8h12', user: 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4.5 20.5c.5-3.6 3.5-5.7 7.500-5.7s7 2.100 7.500 5.700',
    scan: 'M4 8V5.500A1.500 1.500 0 0 1 5.500 4H8M16 4h2.500A1.500 1.500 0 0 1 20 5.500V8M20 16v2.500a1.500 1.500 0 0 1-1.500 1.500H16M8 20H5.500A1.500 1.500 0 0 1 4 18.500V16M7 12h10', inbox: 'M4 13.500 6.400 5h11.200L20 13.500V19H4zM4 13.500h4.700l1.300 2.200h4l1.300-2.200H20',
    chart: 'M4 20h16M7 16.500v-5M12 16.500v-10M17 16.500V13', users: 'M9 11.500a3.500 3.500 0 1 0 0-7 3.500 3.500 0 0 0 0 7zM2.800 19.500c.4-3.200 2.900-5 6.200-5s5.800 1.800 6.200 5M15.500 4.800a3.500 3.500 0 0 1 0 6.400M17.500 14.900c2 .7 3.400 2.300 3.700 4.600', edit: 'M4 20l1-4.200L16.300 4.500a1.800 1.800 0 0 1 2.600 0l.6.6a1.800 1.800 0 0 1 0 2.600L8.200 19zM14.300 6.500l3.200 3.200',
    back: 'M14.500 5 8 12l6.500 7', next: 'M9.500 5 16 12l-6.500 7', close: 'M6 6l12 12M18 6 6 18', info: 'M12 20.500a8.500 8.500 0 1 0 0-17 8.500 8.500 0 0 0 0 17zM12 11v5.200M12 7.800v.01', search: 'M10.500 17a6.500 6.500 0 1 0 0-13 6.500 6.500 0 0 0 0 13zM15.300 15.300 20 20',
    clock: 'M12 20.500a8.500 8.500 0 1 0 0-17 8.500 8.500 0 0 0 0 17zM12 7.500V12l3 2', pin: 'M12 21s-6.500-5.700-6.500-11a6.500 6.500 0 0 1 13 0c0 5.300-6.500 11-6.500 11zM12 12.300a2.300 2.300 0 1 0 0-4.600 2.300 2.300 0 0 0 0 4.600z', phone: 'M5 4.500h3.400l1.500 4-2 1.500a12 12 0 0 0 6.100 6.100l1.500-2 4 1.500V19a1.500 1.500 0 0 1-1.600 1.500C10.500 20 4 13.500 3.500 6.100A1.500 1.500 0 0 1 5 4.500z',
    globe: 'M12 20.500a8.500 8.500 0 1 0 0-17 8.500 8.500 0 0 0 0 17zM3.500 12h17M12 3.500c2.500 2.500 3.600 5.300 3.600 8.500s-1.100 6-3.600 8.500c-2.500-2.500-3.600-5.300-3.600-8.500S9.500 6 12 3.500z', heart: 'M12 20S4 15 4 9.200A4.200 4.200 0 0 1 12 7.500a4.200 4.200 0 0 1 8 1.700C20 15 12 20 12 20z', star: 'M12 3.800l2.500 5.300 5.700.7-4.200 4 1.100 5.800-5.100-2.900-5.100 2.900 1.100-5.800-4.200-4 5.700-.7z',
    list: 'M8 6.500h12M8 12h12M8 17.500h12M4 6.500v.01M4 12v.01M4 17.500v.01', key: 'M8.500 15.500a4.500 4.500 0 1 0 0-9 4.500 4.500 0 0 0 0 9zM12.700 12.300H20.500V16M17 12.300V15', shield: 'M12 3.500 19 6v5.500c0 4.500-3 7.600-7 9-4-1.400-7-4.500-7-9V6zM9 12l2.200 2.200L15.300 10', out: 'M10 4H5v16h5M14.500 8l4 4-4 4M18 12H9', add: 'M12 5v14M5 12h14', share: 'M12 15V4M8 7.500 12 3.800l4 3.700M6 11.500H5V20h14v-8.500h-1', camera: 'M4 8h3.500L9 5.500h6L16.500 8H20v11H4zM12 16.500a3.300 3.300 0 1 0 0-6.600 3.300 3.300 0 0 0 0 6.600z', download: 'M12 4v11M8 11.500l4 3.800 4-3.800M5 20h14', wheel: 'M12 20.500a8.500 8.500 0 1 0 0-17 8.500 8.500 0 0 0 0 17zM12 14.200a2.200 2.200 0 1 0 0-4.400 2.200 2.200 0 0 0 0 4.400zM12 3.500v6.300M12 14.200v6.300M3.500 12h6.300M14.200 12h6.300', medal: 'M12 20a5.500 5.500 0 1 0 0-11 5.500 5.500 0 0 0 0 11zM8.800 10 6 4h12l-2.800 6M12 12.500v4', gear: 'M5 7h8M17 7h2M5 12h2M11 12h8M5 17h6M15 17h4M15 9a2 2 0 1 0 0-4 2 2 0 0 0 0 4zM9 14a2 2 0 1 0 0-4 2 2 0 0 0 0 4zM13 19a2 2 0 1 0 0-4 2 2 0 0 0 0 4z', trash: 'M5 7h14M9.500 7V4.500h5V7M6.500 7l.8 13h9.400l.8-13M10.300 11v5M13.700 11v5', card: 'M3.500 6h17v12h-17zM3.500 10h17M7 14.500h4', bell: 'M6.500 16.500V11a5.500 5.500 0 0 1 11 0v5.500l1.500 1.500H5zM10.300 20.500h3.400', check: 'M5 12.500 10 17.500 19.500 7',
  };
  const ICON = Object.fromEntries(Object.entries(P).map(([k, d]) => [k, `<svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><path d="${d.replace(/(\.\d)00/g, '$1')}"/></svg>`]));

  // ---- Produktbilder: Emoji aus der Verwaltung -> gerechnetes 3D-Bild ----
  const BILD = { '🥤': 'soft', '☕': 'kaffee', '🍵': 'tee', '🍿': 'snacks', '🍋': 'limo', '🥛': 'shake', '🍹': 'alkoholfrei', '🍸': 'cocktail', '🥪': 'toast', '🍞': 'toast', '💨': 'shisha', '🧃': 'saft', '🍺': 'bier', '🍻': 'prost', '🥂': 'wein', '🍷': 'wein', '🥃': 'whisky', '📍': 'turm', '📸': 'handy', '⭐': 'stern', '🤝': 'prost', '🎂': 'kuchen', '🎟️': 'ticket', '🥨': 'salz', '🌃': 'abend', '⚽': 'ball', '🔥': 'kohle', '🎁': 'geschenk', '🎉': 'geschenk', '👋': 'geschenk', '🏆': 'stern' };
  const WORT = [[/shisha/i, 'shisha'], [/shots?\b/i, 'shots'], [/alkoholfrei/i, 'alkoholfrei'], [/cocktail/i, 'cocktail'], [/limo/i, 'limo'], [/shake/i, 'shake'], [/saft|säfte/i, 'saft'], [/kaffee|heiß|espresso/i, 'kaffee'], [/\btee/i, 'tee'], [/bier/i, 'bier'], [/wein|spritz|prosecco/i, 'wein'], [/longdrink|whisk|flasche/i, 'whisky'], [/toast/i, 'toast'], [/salzst/i, 'salz'], [/snack|nacho/i, 'snacks'], [/soft|cola|energy|red bull/i, 'soft']];
  const art = (em, titel = '') => (/shots?\b/i.test(titel) && 'shots') || BILD[em] || BILD[String(em || '').replace('\ufe0f', '')] || WORT.find(w => w[0].test(titel))?.[1] || null;
  const bild = (em, titel, cls = '') => { const a = art(em, titel); return a ? `<img class="bild ${cls}" src="assets/img/d/${a}.webp" width="420" height="420" alt="" loading="lazy" decoding="async">` : `<span class="bild em ${cls}">${esc(em || '')}</span>`; };

  // ---- 3D-Bühne, wird erst bei Bedarf geladen ----
  let bm; const kann3d = (() => { try { return !!document.createElement('canvas').getContext('webgl2'); } catch { return false; } })();
  const lade3d = () => bm ||= kann3d ? import('./vendor/buehne.js?v=11').catch(() => null) : Promise.resolve(null);
  async function buehne(el, a, o = {}) { const m = await lade3d(); if (!m || !el.isConnected) return null; try { return m.zeige(el, a, o); } catch (e) { console.warn(e); return null; } }

  /** Modelle für die nächsten Seiten in ruhigen Momenten vorbereiten. */
  const waerme = arten => { if (bm) bm.then(m => m?.waerme(arten)); };

  return { CFG, closeSheets, rpc, wallet, walletSync, OS, errText, $, $$, esc, toast, sheet, confirmSheet, busy, qrSVG, countUp, fmtDate, fmtDT, ago, LEVELS, levelInfo, confetti, vibrate, ICON, art, bild, buehne, lade3d, kann3d, nachladen, waerme };
})();
