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
    LOTTO_CLOSED: 'Die Tippabgabe ist geschlossen. Gleich startet die nächste Runde.',
    LOTTO_NUMBERS: 'Bitte wähle genau die angegebene Anzahl an Zahlen.',
    LOTTO_OFF: 'Lotto ist gerade nicht aktiv.',
    LOTTO_DONE: 'Diese Ziehung ist schon gelaufen.',
    LOTTO_CONFIG: 'Bitte prüfe die Lotto-Angaben (Gewinne, Jackpot, Termin).',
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
    const close = () => { bg.classList.remove('show'); document.body.style.overflow = ''; setTimeout(() => bg.remove(), 320); onClose && onClose(); };
    bg.addEventListener('click', e => { if (e.target === bg || e.target.closest('[data-close]')) close(); });
    const sh = bg.querySelector('.sheet');
    onOpen && onOpen(sh, close);
    return { el: sh, close };
  }

  function closeSheets() { document.querySelectorAll('.sheet-bg').forEach(b => b.remove()); document.body.style.overflow = ''; }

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
    { n: 'Bronze', min: 0, e: '🥉' }, { n: 'Silber', min: 250, e: '🥈' },
    { n: 'Gold', min: 750, e: '🥇' }, { n: 'Black', min: 1500, e: '🖤' },
  ];
  function levelInfo(lp) {
    let i = 0; LEVELS.forEach((l, k) => { if (lp >= l.min) i = k; });
    const cur = LEVELS[i], next = LEVELS[i + 1];
    const pct = next ? Math.min(100, ((lp - cur.min) / (next.min - cur.min)) * 100) : 100;
    return { i, cur, next, pct, toNext: next ? next.min - lp : 0 };
  }

  function confetti() {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches || !window.confettiLib) return;
    window.confettiLib({ particleCount: 110, spread: 75, origin: { y: .35 }, colors: ['#d2b177', '#e9d3a6', '#ffffff', '#9c7f4b'] });
  }
  function vibrate(p = 30) { try { navigator.vibrate && navigator.vibrate(p); } catch {} }

  const ICON = {
    home: '<svg viewBox="0 0 24 24"><path d="M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z"/></svg>',
    gift: '<svg viewBox="0 0 24 24"><rect x="3" y="8" width="18" height="4" rx="1"/><path d="M12 8v13M19 12v8a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1v-8M7.5 8a2.5 2.5 0 1 1 0-5C10 3 12 8 12 8s2-5 4.5-5a2.5 2.5 0 1 1 0 5"/></svg>',
    qr: '<svg viewBox="0 0 24 24"><rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><path d="M14 14h3v3M21 14v.01M17 21h4v-4M14 18v3"/></svg>',
    menu: '<svg viewBox="0 0 24 24"><path d="M8 3v8a3 3 0 0 1-3 3v7M5 3v5M11 3v5a3 3 0 0 1-3 3M17 21V3c-2.5 1.5-3.5 4-3.5 7.5S15 14 17 14"/></svg>',
    user: '<svg viewBox="0 0 24 24"><circle cx="12" cy="8" r="4"/><path d="M4 21c0-4.4 3.6-7 8-7s8 2.6 8 7"/></svg>',
    scan: '<svg viewBox="0 0 24 24"><path d="M3 7V5a2 2 0 0 1 2-2h2M17 3h2a2 2 0 0 1 2 2v2M21 17v2a2 2 0 0 1-2 2h-2M7 21H5a2 2 0 0 1-2-2v-2M7 12h10"/></svg>',
    inbox: '<svg viewBox="0 0 24 24"><path d="M22 12h-6l-2 3h-4l-2-3H2"/><path d="M5.5 5h13L22 12v6a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2v-6z"/></svg>',
    chart: '<svg viewBox="0 0 24 24"><path d="M3 21h18M7 17V10M12 17V5M17 17v-4"/></svg>',
    users: '<svg viewBox="0 0 24 24"><circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c0-3.6 2.9-6 6.5-6s6.5 2.4 6.5 6M16 4.5a3.5 3.5 0 0 1 0 7M21.5 20c0-2.8-1.6-4.9-4-5.7"/></svg>',
    edit: '<svg viewBox="0 0 24 24"><path d="M12 20h9M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z"/></svg>',
  };

  return { CFG, closeSheets, rpc, wallet, walletSync, OS, errText, $, $$, esc, toast, sheet, confirmSheet, busy, qrSVG, countUp, fmtDate, fmtDT, ago, LEVELS, levelInfo, confetti, vibrate, ICON };
})();
