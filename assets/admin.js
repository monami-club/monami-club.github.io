/* Mon'Ami Club – Team- & Admin-App */
(() => {
  const { rpc, $, $$, esc, toast, sheet, confirmSheet, busy, countUp, fmtDate, fmtDT, ago, levelInfo, confetti, vibrate, ICON, LEVELS } = MA;
  const app = $('#app'), nav = $('#nav');
  const S = { tok: localStorage.getItem('ma_staff'), name: localStorage.getItem('ma_staff_name'), role: localStorage.getItem('ma_staff_role'), pending: null, rules: [], contentTab: 'rewards' };
  const isAdmin = () => S.role === 'admin';
  const call = (fn, a = {}) => rpc(fn, { p_token: S.tok, ...a }).catch(e => { if (e.code === 'SESSION_INVALID') { logoutLocal(); go('/'); } throw e; });
  function logoutLocal() { S.tok = null; ['ma_staff', 'ma_staff_name', 'ma_staff_role'].forEach(k => localStorage.removeItem(k)); }

  // ---------- Router ----------
  const routes = { '/scan': scan, '/anfragen': claims, '/dashboard': dashboard, '/mitglieder': members, '/verwalten': manage };
  const go = p => { if (location.hash !== '#' + p) location.hash = p; else render(); };
  addEventListener('hashchange', render);
  document.addEventListener('click', e => { const g = e.target.closest('[data-go]'); if (g) { e.preventDefault(); go(g.dataset.go); } });

  async function render() {
    stopScanner(); MA.closeSheets();
    if (!S.tok) return auth();
    let p = (location.hash.slice(1) || (isAdmin() ? '/dashboard' : '/scan'));
    if (!routes[p] || (!isAdmin() && ['/dashboard', '/mitglieder', '/verwalten'].includes(p))) p = '/scan';
    renderNav(p); window.scrollTo(0, 0);
    try { await routes[p](); } catch (e) { app.innerHTML = `<div class="empty"><div class="e">⚠️</div>${esc(e.message)}<br><br><button class="btn sec" onclick="location.reload()">Neu laden</button></div>`; }
  }
  function renderNav(p) {
    nav.classList.remove('hide');
    const it = (r, ic, l, badge) => `<button data-go="${r}" class="${p === r ? 'on' : ''}">${ICON[ic]}<span>${l}</span>${badge ? `<i class="badge">${badge}</i>` : ''}</button>`;
    nav.firstElementChild.innerHTML = (isAdmin() ? it('/dashboard', 'chart', 'Übersicht') : '') + it('/anfragen', 'inbox', 'Anfragen', S.pending || '') +
      `<button class="qr-btn" data-go="/scan" aria-label="Scannen">${ICON.scan}</button>` +
      (isAdmin() ? it('/mitglieder', 'users', 'Mitglieder') + it('/verwalten', 'edit', 'Verwalten') : `<button id="lo">${ICON.user}<span>Abmelden</span></button>`);
    const lo = $('#lo'); if (lo) lo.onclick = logout;
  }
  const head = (t, right = '') => `<div class="top"><img class="logo" src="assets/img/logo-trim.png" alt="Mon'Ami"><div class="title">${esc(t)}</div><div class="row">${right || '<div style="width:44px"></div>'}</div></div>`;
  async function logout() { try { await call('s_logout'); } catch {} logoutLocal(); render(); }

  // ---------- Login / Ersteinrichtung ----------
  async function auth() {
    nav.classList.add('hide');
    let setup = false; try { setup = await rpc('s_needs_setup'); } catch {}
    app.innerHTML = `<div class="welcome view stack-l" style="min-height:calc(100dvh - 60px)">
      <div class="center stack"><img class="logo-xl" src="assets/img/logo-trim.png" alt="Mon'Ami" style="width:240px"><div class="title" style="font-size:40px">TEAM <span class="gold">APP</span></div>
      <p class="mut small">${setup ? 'Ersteinrichtung: Leg jetzt den Inhaber-Zugang an. Dieser Zugang hat volle Admin-Rechte.' : 'Punkte vergeben, Prämien einlösen, Club verwalten.'}</p></div>
      <form class="stack" id="f">
        <label class="field"><span>Name</span><input class="inp" name="n" autocomplete="username" required placeholder="${setup ? 'z. B. Martin' : 'Dein Name'}"></label>
        <label class="field"><span>PIN</span><input class="inp" name="p" type="password" inputmode="numeric" autocomplete="${setup ? 'new-password' : 'current-password'}" required placeholder="mind. 6 Ziffern"></label>
        ${setup ? `<label class="field"><span>PIN wiederholen</span><input class="inp" name="p2" type="password" inputmode="numeric" required></label>` : ''}
        <div class="err" id="err"></div>
        <button class="btn pri full" type="submit">${setup ? 'Inhaber-Zugang anlegen' : 'Anmelden'}</button>
      </form><p class="center tiny mut"><a href="./">Zur Kunden-App</a></p></div>`;
    $('#f').onsubmit = e => {
      e.preventDefault(); const f = new FormData(e.target), err = $('#err');
      if (setup && f.get('p') !== f.get('p2')) { err.textContent = 'Die PINs stimmen nicht überein.'; return; }
      busy(e.submitter || $('button[type=submit]'), async () => {
        try {
          if (setup) { S.tok = await rpc('s_setup_owner', { p_name: f.get('n'), p_pin: f.get('p') }); S.name = f.get('n'); S.role = 'admin'; }
          else { const r = await rpc('s_login', { p_name: f.get('n'), p_pin: f.get('p') }); S.tok = r.token; S.name = r.name; S.role = r.role; }
          localStorage.setItem('ma_staff', S.tok); localStorage.setItem('ma_staff_name', S.name); localStorage.setItem('ma_staff_role', S.role);
          toast(`Hi ${S.name} 👋`, 'gold'); location.hash = ''; render(); refreshMe();
        } catch (er) { err.textContent = er.message; }
      });
    };
  }

  async function refreshMe() {
    if (!S.tok) return;
    try {
      const me = await call('s_me'); const before = S.pending;
      S.role = me.role; localStorage.setItem('ma_staff_role', me.role); S.pending = me.pending_claims;
      if (S.pending > before && before !== null) { vibrate([40, 60, 40]); toast(`📥 Neue Anfrage (${S.pending})`, 'gold'); }
      const b = $('[data-go="/anfragen"]'); if (b) { b.querySelector('.badge')?.remove(); if (S.pending) b.insertAdjacentHTML('beforeend', `<i class="badge">${S.pending}</i>`); }
    } catch {}
  }
  setInterval(() => !document.hidden && refreshMe(), 20000);

  async function loadRules() { if (!S.rules.length) { const c = await rpc('public_content'); S.rules = c.rules; } return S.rules; }

  // ---------- Scannen ----------
  let scanner = null, scanLock = false;
  function stopScanner() { if (scanner) { const s = scanner; scanner = null; s.stop().then(() => s.clear()).catch(() => {}); } }
  async function scan() {
    loadRules();
    app.innerHTML = head('Scannen', `<span class="chip">${esc(S.name || '')}</span>`) + `<div class="view stack">
      <div id="reader" style="min-height:280px;display:grid;place-items:center"><button class="btn pri" id="cam">📷 Kamera starten</button></div>
      <form class="row" id="mf"><input class="inp grow" id="mc" placeholder="Code eingeben: MA-XXXXX oder Prämien-Code" autocapitalize="characters" autocomplete="off"><button class="btn sec" type="submit">OK</button></form>
      <div class="card tight small mut">📌 <b>So geht's:</b> Gast zeigt seine Club-Karte (QR) → scannen → Punkte vergeben. Prämien-Codes (6 Zeichen) werden genauso gescannt und eingelöst.</div>
    </div>`;
    $('#cam').onclick = startCam;
    $('#mf').onsubmit = e => { e.preventDefault(); const v = $('#mc').value.trim(); if (v) lookup(v); };
    if (localStorage.getItem('ma_cam_ok')) startCam();
  }
  async function startCam() {
    if (!window.Html5Qrcode) return toast('Scanner lädt noch – kurz warten.', 'bad');
    $('#reader').innerHTML = '';
    scanner = new Html5Qrcode('reader', { verbose: false });
    try {
      await scanner.start({ facingMode: 'environment' }, { fps: 12, qrbox: (w, h) => { const s = Math.floor(Math.min(w, h) * 0.7); return { width: s, height: s }; }, aspectRatio: 1 },
        txt => { if (scanLock) return; scanLock = true; vibrate(40); lookup(txt).finally(() => setTimeout(() => scanLock = false, 1500)); }, () => {});
      localStorage.setItem('ma_cam_ok', 1);
    } catch (e) {
      scanner = null;
      $('#reader').innerHTML = `<div class="empty"><div class="e">📷</div>Kamera nicht verfügbar. Bitte Kamera-Zugriff im Browser erlauben oder den Code unten eintippen.<br><br><button class="btn sec" id="cam2">Nochmal versuchen</button></div>`;
      $('#cam2').onclick = startCam;
    }
  }

  async function lookup(code) {
    try {
      const r = await call('s_lookup', { p_code: code });
      if (r.type === 'member') memberSheet(r.member);
      else redemptionSheet(r.redemption, r.member);
      const mc = $('#mc'); if (mc) mc.value = '';
    } catch (e) { toast(e.message, 'bad'); vibrate([80, 40, 80]); }
  }

  function memberHead(m) {
    const L = levelInfo(m.lifetime_points);
    const bd = new Date(m.birthday), now = new Date(), b = new Date(now.getFullYear(), bd.getMonth(), bd.getDate());
    const near = Math.abs((b - new Date(now.getFullYear(), now.getMonth(), now.getDate())) / 864e5) <= 7;
    return `<div class="row"><div style="width:56px;height:56px;border-radius:18px;background:var(--goldbg);display:grid;place-items:center;font-size:24px;font-weight:800;color:var(--gold)">${esc((m.name[0] || '?').toUpperCase())}</div>
      <div class="grow"><div style="font-weight:800;font-size:19px">${esc(m.name)}</div><div class="small mut">${esc(m.member_code)} · ${L.cur.e} ${L.cur.n} · ${m.visits} Besuche</div></div>
      <div class="center"><div class="pts" style="font-size:40px" data-pts>${m.points}</div><div class="tiny mut">Punkte</div></div></div>
      ${near ? `<div class="card tight row" style="margin-top:12px;border-color:#4a3c22"><span style="font-size:22px">🎂</span><span class="small"><b>Geburtstag</b> am ${fmtDate(m.birthday).slice(0, 6)} – Geburtstagspunkte vergeben!</span></div>` : ''}`;
  }

  async function memberSheet(m) {
    const rules = (await loadRules()).filter(r => r.mode !== 'auto');
    const sh = sheet(`<div class="stack" id="ms"></div>`);
    const paint = (m, flash) => {
      sh.el.querySelector('#ms').innerHTML = memberHead(m) + `
        ${m.open_redemptions.length ? `<div class="stack-s">${m.open_redemptions.map(r => `<div class="card tight row" style="border-color:#4a3c22"><span style="font-size:22px">🎟️</span>
          <div class="grow"><b>${esc(r.title)}</b><div class="small mut">Code ${esc(r.code)}</div></div><button class="btn sm pri" data-use="${r.id}">Einlösen</button></div>`).join('')}</div>` : ''}
        <div class="small mut" style="margin-top:6px">Punkte vergeben</div>
        <div class="grid2">${rules.map(r => `<button class="btn sec" style="height:auto;min-height:64px;flex-direction:column;gap:2px;padding:10px" data-aw="${r.key}">
          <span style="font-size:20px">${esc(r.emoji)}</span><span style="font-size:14px">${esc(r.title)}</span><span class="gold small">+${r.points}</span></button>`).join('')}</div>
        <input class="inp" id="note" placeholder="Notiz (optional), z. B. Tisch 4">
        ${m.history.length ? `<details><summary class="small mut" style="cursor:pointer;padding:6px 0">Letzte Aktivitäten</summary><div class="list" style="margin-top:8px">${m.history.slice(0, 8).map(h => `<div class="li"><div class="grow"><div class="t small">${esc(h.title)}</div><div class="s">${ago(h.created_at)}</div></div><b class="${h.points > 0 ? 'gold' : 'mut'}">${h.points > 0 ? '+' : ''}${h.points}</b></div>`).join('')}</div></details>` : ''}
        ${isAdmin() ? `<button class="btn ghost full" data-adm>Admin: Punkte korrigieren</button>` : ''}
        <button class="btn sec full" data-close>Fertig</button>`;
      if (flash) { const p = sh.el.querySelector('[data-pts]'); p.classList.add('pop'); }
      sh.el.querySelectorAll('[data-aw]').forEach(b => b.onclick = () => busy(b, async () => {
        try { const nm = await call('s_award', { p_member: m.id, p_rule: b.dataset.aw, p_note: sh.el.querySelector('#note').value });
          MA.walletSync(S.tok, m.id); const r = rules.find(x => x.key === b.dataset.aw); toast(`✅ +${r.points} für ${nm.name}`, 'ok'); vibrate(30); confetti(); paint(nm, true);
        } catch (e) { toast(e.message, 'bad'); }
      }));
      sh.el.querySelectorAll('[data-use]').forEach(b => b.onclick = () => busy(b, async () => {
        try { await call('s_use_redemption', { p_id: +b.dataset.use }); toast('🎟️ Prämie eingelöst – ausgeben!', 'ok'); vibrate(30);
          paint(await call('s_lookup', { p_code: m.member_code }).then(x => x.member));
        } catch (e) { toast(e.message, 'bad'); }
      }));
      const adm = sh.el.querySelector('[data-adm]'); if (adm) adm.onclick = () => { sh.close(); adjustSheet(m); };
    };
    paint(m);
  }

  function redemptionSheet(r, m) {
    const st = { open: ['ok', 'Gültig'], used: ['bad', 'Schon eingelöst'], cancelled: ['bad', 'Storniert'], expired: ['bad', 'Abgelaufen'] }[r.status];
    sheet(`<div class="stack center">
      <div style="font-size:48px" class="pop">${r.status === 'open' ? '🎟️' : '⛔'}</div>
      <h2 class="h2">${esc(r.title)}</h2><div class="row" style="justify-content:center"><span class="chip ${st[0]}">${st[1]}</span><span class="chip">${esc(r.code)}</span></div>
      <p class="mut">für <b>${esc(m.name)}</b> (${esc(m.member_code)})<br>${r.status === 'used' ? 'eingelöst ' + fmtDT(r.used_at) : 'gültig bis ' + fmtDT(r.expires_at)}</p>
      ${r.status === 'open' ? `<button class="btn pri full" id="use" style="height:60px;font-size:18px">Jetzt einlösen & ausgeben</button>` : ''}
      <button class="btn sec full" data-close>Schließen</button></div>`, {
      onOpen: (el, close) => { const u = el.querySelector('#use'); if (u) u.onclick = () => busy(u, async () => {
        try { await call('s_use_redemption', { p_id: r.id }); close(); toast(`✅ ${r.title} eingelöst – bitte ausgeben!`, 'ok'); vibrate([30, 40, 30]); confetti(); }
        catch (e) { toast(e.message, 'bad'); }
      }); },
    });
  }

  function adjustSheet(m) {
    sheet(`<div class="stack"><h2 class="h2">Punkte korrigieren · ${esc(m.name)}</h2><p class="small mut">Aktuell ${m.points} Punkte. Negative Zahl zieht ab.</p>
      <input class="inp" id="pp" type="number" inputmode="numeric" placeholder="z. B. 50 oder -20">
      <input class="inp" id="pn" placeholder="Grund (Pflicht)">
      <button class="btn pri full" id="ok">Buchen</button><button class="btn sec full" data-close>Abbrechen</button></div>`, {
      onOpen: (el, close) => el.querySelector('#ok').onclick = e => busy(e.currentTarget, async () => {
        const p = parseInt(el.querySelector('#pp').value, 10), n = el.querySelector('#pn').value.trim();
        if (!p || !n) return toast('Punkte und Grund angeben.', 'bad');
        try { await call('a_adjust', { p_member: m.id, p_points: p, p_note: n }); MA.walletSync(S.tok, m.id); close(); toast('Gebucht ✅', 'ok'); if (location.hash === '#/mitglieder') members(); }
        catch (er) { toast(er.message, 'bad'); }
      }),
    });
  }

  // ---------- Anfragen ----------
  async function claims() {
    app.innerHTML = head('Anfragen') + `<div id="cl" class="view"><div class="shimmer" style="height:120px"></div></div>`;
    const list = await call('s_claims'); S.pending = list.length; renderNav('/anfragen');
    $('#cl').innerHTML = list.length ? `<div class="stack-s stagger">${list.map(c => `<div class="card tight stack-s" data-c="${c.id}">
      <div class="row"><span style="font-size:26px">${esc(c.emoji)}</span><div class="grow"><b>${esc(c.title)}</b> <span class="gold">+${c.points}</span>
      <div class="small mut">${esc(c.name)} · ${esc(c.member_code)} · ${ago(c.created_at)}</div></div></div>
      ${c.note ? `<div class="card tight small" style="background:var(--card2)">💬 ${esc(c.note)}${/^@?[\w.]{2,30}$/.test(c.note.trim()) ? ` · <a href="https://instagram.com/${esc(c.note.trim().replace('@', ''))}" target="_blank" rel="noopener">Profil öffnen</a>` : ''}</div>` : ''}
      <div class="grid2"><button class="btn danger sm" data-no="${c.id}">Ablehnen</button><button class="btn ok sm" data-ok="${c.id}">Bestätigen</button></div></div>`).join('')}</div>
      <p class="tiny mut center" style="margin-top:14px">Story geprüft? Nur bestätigen, wenn Mon'Ami markiert wurde.</p>`
      : `<div class="empty"><div class="e">✅</div>Keine offenen Anfragen.</div>`;
    $$('[data-ok],[data-no]').forEach(b => b.onclick = () => busy(b, async () => {
      const ok = !!b.dataset.ok, id = +(b.dataset.ok || b.dataset.no);
      try { await call('s_decide_claim', { p_id: id, p_ok: ok }); if (ok) { const c = list.find(x => x.id === id); c && MA.walletSync(S.tok, c.member_id); } toast(ok ? 'Bestätigt – Punkte gutgeschrieben ✅' : 'Abgelehnt', ok ? 'ok' : '');
        const card = $(`[data-c="${id}"]`); card.style.transition = '.3s'; card.style.opacity = 0; card.style.transform = 'translateX(30px)'; setTimeout(claims, 280);
      } catch (e) { toast(e.message, 'bad'); }
    }));
  }

  // ---------- Dashboard ----------
  async function dashboard() {
    app.innerHTML = head('Übersicht', `<button class="icon-btn" id="lo2" title="Abmelden">⎋</button>`) + `<div id="db" class="view"><div class="shimmer" style="height:300px"></div></div>`;
    $('#lo2').onclick = logout;
    const s = await call('a_stats');
    const max = Math.max(1, ...s.visits_by_day.map(d => d.n));
    const k = (v, l) => `<div class="kpi"><div class="v">${(+v).toLocaleString('de-DE')}</div><div class="l">${l}</div></div>`;
    $('#db').innerHTML = `<p class="mut" style="margin:0 0 14px">Hi ${esc(S.name)} – so läuft der Club.</p>
      <div class="grid2 stagger">${k(s.members, 'Mitglieder')}${k(s.members_7d, 'Neu (7 Tage)')}${k(s.visits_7d, 'Besuche (7 Tage)')}${k(s.active_30d, 'Aktive Gäste (30 T.)')}${k(s.stories_30d, 'Storys (30 T.)')}${k(s.redeemed_30d, 'Prämien eingelöst (30 T.)')}${k(s.points_out_30d, 'Punkte vergeben (30 T.)')}${k(s.marketing_ok, 'Newsletter-Opt-ins')}</div>
      <button class="lcard" id="lot"><div class="lcard-b" aria-hidden="true">${[7, 12, 21].map(n => MA.lotto.ball(n)).join('')}</div><div class="title">Mon'Ami Lotto</div><div class="small mut">Ziehung starten, Gewinner, Gewinne einstellen ›</div></button>
      <div class="section-t"><h3>Besuche · 14 Tage</h3></div>
      <div class="card"><div class="bars">${s.visits_by_day.map(d => `<div title="${d.n}"><span class="small" style="color:var(--text)">${d.n || ''}</span><i style="height:${d.n / max * 100}%"></i><span>${new Date(d.d).toLocaleDateString('de-DE', { weekday: 'short' }).slice(0, 2)}</span></div>`).join('')}</div></div>
      ${S.pending ? `<button class="card row" style="width:100%;margin-top:14px;border-color:#4a3c22;text-align:left" data-go="/anfragen"><span style="font-size:22px">📥</span><span class="grow"><b>${S.pending} offene Anfragen</b><span class="small mut"> – jetzt prüfen</span></span><span class="gold">›</span></button>` : ''}
      ${s.birthdays_week.length ? `<div class="section-t"><h3>🎂 Geburtstage diese Woche</h3></div><div class="list">${s.birthdays_week.map(b => `<div class="li"><div class="grow"><div class="t">${esc(b.name)}</div><div class="s">${fmtDate(b.birthday).slice(0, 6)} · ${esc(b.member_code)}</div></div></div>`).join('')}</div>` : ''}
      ${s.top_rewards.length ? `<div class="section-t"><h3>Beliebteste Prämien</h3></div><div class="list">${s.top_rewards.map(t => `<div class="li"><div class="grow t">${esc(t.title)}</div><b class="gold">${t.n}×</b></div>`).join('')}</div>` : ''}
      <div class="section-t"><h3>Live-Aktivität</h3></div>
      ${s.recent.length ? `<div class="list">${s.recent.map(r => `<div class="li"><div class="grow"><div class="t small">${esc(r.name)} · ${esc(r.title)}</div><div class="s">${ago(r.created_at)}${r.staff ? ' · von ' + esc(r.staff) : ''}</div></div><b class="${r.points > 0 ? 'gold' : 'mut'}">${r.points > 0 ? '+' : ''}${r.points}</b></div>`).join('')}</div>` : `<div class="empty"><div class="e">🌙</div>Noch keine Aktivität.</div>`}
      <div class="section-t"><h3>Gäste gewinnen</h3></div>
      <div class="card stack"><p class="small mut" style="margin:0">QR-Code für Tische, Theke & Instagram – führt direkt zur Anmeldung.</p>
        <div class="qr" style="width:180px">${MA.qrSVG(new URL('./', location.href).href)}</div>
        <div class="row"><button class="btn sec sm grow" id="dl">QR als Bild laden</button><button class="btn sec sm grow" id="cp">Link kopieren</button></div></div>`;
    $('#lot').onclick = () => { S.contentTab = 'lotto'; go('/verwalten'); };
    $('#dl').onclick = downloadQR; $('#cp').onclick = () => navigator.clipboard.writeText(new URL('./', location.href).href).then(() => toast('Link kopiert ✅', 'ok'));
  }
  function downloadQR() {
    const url = new URL('./', location.href).href, q = qrcode(0, 'H'); q.addData(url); q.make();
    const n = q.getModuleCount(), cell = 24, pad = 120, W = n * cell + pad * 2, H = W + 260;
    const c = document.createElement('canvas'); c.width = W; c.height = H; const x = c.getContext('2d');
    x.fillStyle = '#050505'; x.fillRect(0, 0, W, H);
    x.fillStyle = '#fff'; x.beginPath(); x.roundRect(pad - 40, pad - 40, n * cell + 80, n * cell + 80, 40); x.fill();
    x.fillStyle = '#000'; for (let r = 0; r < n; r++) for (let k = 0; k < n; k++) if (q.isDark(r, k)) x.fillRect(pad + k * cell, pad + r * cell, cell, cell);
    x.fillStyle = '#d2b177'; x.textAlign = 'center'; x.font = '700 72px Bebas, Inter, sans-serif'; x.fillText("MON'AMI CLUB", W / 2, W + 90);
    x.fillStyle = '#f6f2ea'; x.font = '500 40px Inter, sans-serif'; x.fillText('Scannen · Punkte sammeln · Prämien holen', W / 2, W + 160);
    x.fillStyle = '#9a958c'; x.font = '400 30px Inter, sans-serif'; x.fillText('Nur ab 18', W / 2, W + 215);
    const a = document.createElement('a'); a.href = c.toDataURL('image/png'); a.download = 'MonAmi-Club-QR.png'; a.click();
  }

  // ---------- Mitglieder ----------
  let mq = '';
  async function members() {
    app.innerHTML = head('Mitglieder', `<button class="icon-btn" id="csv" title="Export">⤓</button>`) + `<div class="view stack">
      <input class="inp" id="q" placeholder="🔎  Name, Kontakt oder MA-Code" value="${esc(mq)}"><div id="ml"><div class="shimmer" style="height:200px"></div></div></div>`;
    let t; $('#q').oninput = e => { mq = e.target.value; clearTimeout(t); t = setTimeout(paint, 250); };
    $('#csv').onclick = exportCSV;
    async function paint() {
      const list = await call('a_members', { p_q: mq });
      $('#ml').innerHTML = list.length ? `<p class="small mut" style="margin:0 0 8px">${list.length} Mitglieder</p><div class="list">${list.map(m => `<button class="li" data-m="${m.id}">
        <div class="ic">${LEVELS[m.level].e}</div><div class="grow"><div class="t">${esc(m.name)}</div><div class="s">${esc(m.member_code)} · ${m.visits} Besuche · ${m.last_seen ? 'aktiv ' + ago(m.last_seen) : 'seit ' + fmtDate(m.created_at)}</div></div>
        <b class="gold">${m.points}</b></button>`).join('')}</div>` : `<div class="empty"><div class="e">👥</div>${mq ? 'Niemand gefunden.' : 'Noch keine Mitglieder. Teile den QR-Code aus der Übersicht!'}</div>`;
      $$('[data-m]').forEach(b => b.onclick = async () => {
        const m = await call('a_member', { p_id: b.dataset.m });
        const full = list.find(x => x.id === m.id);
        sheet(`<div class="stack">${memberHead(m)}
          <div class="list"><div class="li"><div class="grow small mut">Kontakt</div><div class="small">${esc(m.contact)}</div></div>
          <div class="li"><div class="grow small mut">Geburtstag</div><div class="small">${fmtDate(m.birthday)}</div></div>
          <div class="li"><div class="grow small mut">Mitglied seit</div><div class="small">${fmtDate(m.created_at)}</div></div>
          <div class="li"><div class="grow small mut">Punkte gesamt</div><div class="small">${m.lifetime_points}</div></div>
          <div class="li"><div class="grow small mut">Infos erlaubt</div><div class="small">${full?.marketing_ok ? 'Ja' : 'Nein'}</div></div></div>
          ${m.history.length ? `<div class="list">${m.history.map(h => `<div class="li"><div class="grow"><div class="t small">${esc(h.title)}</div><div class="s">${fmtDT(h.created_at)}${h.note ? ' · ' + esc(h.note) : ''}</div></div><b class="${h.points > 0 ? 'gold' : 'mut'}">${h.points > 0 ? '+' : ''}${h.points}</b></div>`).join('')}</div>` : ''}
          <div class="grid2"><button class="btn sec" id="aw">Punkte vergeben</button><button class="btn sec" id="ad">Korrigieren</button></div>
          <button class="btn danger full" id="dl">Mitglied löschen</button></div>`, {
          onOpen: (el, close) => {
            el.querySelector('#aw').onclick = () => { close(); memberSheet(m); };
            el.querySelector('#ad').onclick = () => { close(); adjustSheet(m); };
            el.querySelector('#dl').onclick = async () => { if (!await confirmSheet('Mitglied löschen?', `${m.name} und alle Punkte werden endgültig gelöscht.`, 'Endgültig löschen', true)) return;
              try { await call('a_delete_member', { p_id: m.id }); close(); toast('Gelöscht'); paint(); } catch (e) { toast(e.message, 'bad'); } };
          },
        });
      });
    }
    paint();
  }
  async function exportCSV() {
    const rows = await call('a_export');
    const cols = ['name', 'contact', 'member_code', 'points', 'lifetime_points', 'visits', 'birthday', 'marketing_ok', 'created_at'];
    const csv = '\ufeff' + [cols.join(';'), ...rows.map(r => cols.map(c => `"${String(r[c] ?? '').replace(/"/g, '""')}"`).join(';'))].join('\n');
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv' })); a.download = `monami-mitglieder-${new Date().toISOString().slice(0, 10)}.csv`; a.click();
    toast('Export erstellt. Nur für interne Zwecke nutzen (DSGVO).');
  }

  // ---------- Verwalten ----------
  const SPEC = {
    rewards: { t: 'Prämien', one: 'Prämie', icon: '🎁', fields: [['emoji', 'Emoji'], ['title', 'Titel'], ['description', 'Beschreibung'], ['cost', 'Punkte', 'number'], ['min_level', 'Ab Level', 'level'], ['sort', 'Reihenfolge', 'number'], ['active', 'Aktiv', 'bool']],
      line: r => [r.emoji, r.title, `${r.cost} Punkte${r.min_level ? ' · ab ' + LEVELS[r.min_level].n : ''}`] },
    point_rules: { t: 'Punkte-Regeln', one: 'Regel', icon: '⭐', key: 'key', fields: [['key', 'Kürzel (einmalig, z. B. happyhour)', 'key'], ['emoji', 'Emoji'], ['title', 'Titel'], ['description', 'Beschreibung'], ['points', 'Punkte', 'number'], ['mode', 'Vergabe', 'mode'], ['cooldown_hours', 'Sperrzeit in Std. (0 = keine)', 'number'], ['sort', 'Reihenfolge', 'number'], ['active', 'Aktiv', 'bool']],
      line: r => [r.emoji, r.title, `+${r.points} · ${{ staff: 'Team vergibt', claim: 'Gast fragt an', auto: 'automatisch' }[r.mode]}${r.cooldown_hours ? ' · alle ' + r.cooldown_hours + ' Std.' : ''}`] },
    events: { t: 'Events & Aktionen', one: 'Event', icon: '🎉', fields: [['emoji', 'Emoji'], ['title', 'Titel'], ['description', 'Beschreibung'], ['when_text', 'Wann (Text, z. B. „Jeden Freitag 20 Uhr")'], ['starts_at', 'Datum (optional – verschwindet danach automatisch)', 'datetime'], ['bonus_points', 'Bonuspunkte-Hinweis (0 = keiner)', 'number'], ['sort', 'Reihenfolge', 'number'], ['active', 'Aktiv', 'bool']],
      line: r => [r.emoji, r.title, r.when_text || fmtDT(r.starts_at)] },
    menu_categories: { t: 'Getränkekarte', one: 'Kategorie', icon: '🍸', fields: [['emoji', 'Emoji'], ['title', 'Kategorie'], ['note', 'Hinweis (z. B. Happy Hour)'], ['sort', 'Reihenfolge', 'number'], ['active', 'Aktiv', 'bool']],
      line: r => [r.emoji, r.title, `${(S.content.items || []).filter(i => i.category_id === r.id).length} Artikel`] },
    menu_items: { t: 'Artikel', one: 'Artikel', fields: [['name', 'Name'], ['description', 'Beschreibung / Zutaten'], ['size', 'Größe (z. B. 0,33 l)'], ['price', 'Preis (z. B. 7,90 €)'], ['sort', 'Reihenfolge', 'number'], ['active', 'Aktiv', 'bool']] },
  };
  const SETTINGS = [['announcement', 'Ankündigung auf der Startseite'], ['hours', 'Öffnungszeiten'], ['address', 'Adresse'], ['phone', 'Telefon für Reservierungen'], ['instagram', 'Instagram-Name (ohne @)'], ['facebook', 'Facebook'], ['website', 'Website'], ['maps_url', 'Google-Maps-Link'], ['google_review_url', 'Google-Bewertungs-Link']];

  async function manage() {
    app.innerHTML = head('Verwalten') + `<div class="view"><div class="chips" id="tabs" style="margin-bottom:14px">
      ${[['lotto', '🎱 Lotto'], ['rewards', '🎁 Prämien'], ['point_rules', '⭐ Punkte'], ['events', '🎉 Events'], ['menu_categories', '🍸 Karte'], ['settings', '⚙️ Infos'], ['team', '👤 Team']].map(([k, l]) => `<button class="chip ${S.contentTab === k ? 'on' : ''}" data-t="${k}">${l}</button>`).join('')}</div><div id="mg"><div class="shimmer" style="height:240px"></div></div></div>`;
    $$('#tabs .chip').forEach(b => b.onclick = () => { S.contentTab = b.dataset.t; manage(); });
    S.content = await call('a_content');
    const tab = S.contentTab, el = $('#mg');
    if (tab === 'lotto') return MA.lotto.adminView(el, call);
    if (tab === 'settings') return settingsView(el);
    if (tab === 'team') return teamView(el);
    const spec = SPEC[tab], rows = S.content[{ rewards: 'rewards', point_rules: 'rules', events: 'events', menu_categories: 'categories' }[tab]];
    el.innerHTML = `<div class="stack-s"><button class="btn pri full" id="add">+ ${spec.one} hinzufügen</button>
      <div class="list">${rows.map(r => { const [e, t, s] = spec.line(r); return `<button class="li" data-id="${esc(r[spec.key || 'id'])}" style="${r.active ? '' : 'opacity:.45'}">
        <div class="ic">${esc(e)}</div><div class="grow"><div class="t">${esc(t)}</div><div class="s">${esc(s)}</div></div>${r.active ? '' : '<span class="chip">aus</span>'}<span class="mut">›</span></button>`; }).join('')}</div>
      ${tab === 'rewards' ? '<p class="tiny mut">Hinweis: Keine Tabakwaren/Shisha als Prämie anbieten (Tabakwerbeverbot).</p>' : ''}
      ${tab === 'point_rules' ? '<p class="tiny mut">„Team vergibt" = Button beim Scannen · „Gast fragt an" = Anfrage aus der App, Team bestätigt · „automatisch" = Anmeldung/Empfehlung. Keine Punkte für Umsätze.</p>' : ''}</div>`;
    $('#add').onclick = () => tab === 'menu_categories' ? editRow('menu_categories', null) : editRow(tab, null);
    $$('[data-id]').forEach(b => b.onclick = () => {
      const r = rows.find(x => String(x[spec.key || 'id']) === b.dataset.id);
      tab === 'menu_categories' ? categoryView(r) : editRow(tab, r);
    });
  }

  function fieldHTML([k, label, type], v) {
    v = v ?? '';
    if (type === 'bool') return `<label class="row between card tight"><span>${label}</span><input type="checkbox" class="switch" name="${k}" ${v === '' || v ? 'checked' : ''}></label>`;
    if (type === 'level') return `<label class="field"><span>${label}</span><select class="inp" name="${k}">${LEVELS.map((l, i) => `<option value="${i}" ${+v === i ? 'selected' : ''}>${l.e} ${l.n}</option>`).join('')}</select></label>`;
    if (type === 'mode') return `<label class="field"><span>${label}</span><select class="inp" name="${k}">${[['staff', 'Team vergibt beim Scannen'], ['claim', 'Gast fragt in der App an'], ['auto', 'Automatisch (System)']].map(([a, b]) => `<option value="${a}" ${v === a ? 'selected' : ''}>${b}</option>`).join('')}</select></label>`;
    if (type === 'datetime') { const d = v ? new Date(v) : null; const loc = d ? new Date(d - d.getTimezoneOffset() * 6e4).toISOString().slice(0, 16) : '';
      return `<label class="field"><span>${label}</span><input class="inp" type="datetime-local" name="${k}" value="${loc}" style="color-scheme:dark"></label>`; }
    if (k === 'description' || k === 'announcement') return `<label class="field"><span>${label}</span><textarea class="inp" name="${k}">${esc(v)}</textarea></label>`;
    return `<label class="field"><span>${label}</span><input class="inp" name="${k}" ${type === 'number' ? 'type="number" inputmode="numeric"' : ''} value="${esc(v)}"></label>`;
  }

  function editRow(table, row, extra = {}, after) {
    const spec = SPEC[table], isNew = !row;
    const fields = spec.fields.filter(f => !(f[2] === 'key' && !isNew));
    sheet(`<form class="stack" id="ef"><h2 class="h2">${isNew ? 'Neu' : 'Bearbeiten'} · ${spec.t}</h2>
      ${fields.map(f => fieldHTML(f, row ? row[f[0]] : (f[2] === 'number' ? (f[0] === 'sort' ? 10 : '') : f[0] === 'emoji' ? (spec.icon || '') : f[0] === 'mode' ? 'staff' : ''))).join('')}
      <button class="btn pri full" type="submit">Speichern</button>
      ${!isNew ? `<button class="btn danger full" type="button" id="del">Löschen</button>` : ''}</form>`, {
      onOpen: (el, close) => {
        el.querySelector('#ef').onsubmit = e => {
          e.preventDefault(); const fd = new FormData(e.target), data = { ...(row || {}), ...extra };
          fields.forEach(([k, , t]) => {
            if (t === 'bool') data[k] = el.querySelector(`[name="${k}"]`).checked;
            else if (t === 'number' || t === 'level') data[k] = parseInt(fd.get(k) || '0', 10);
            else if (t === 'datetime') data[k] = fd.get(k) ? new Date(fd.get(k)).toISOString() : null;
            else if (t === 'key') data[k] = String(fd.get(k) || '').toLowerCase().replace(/[^a-z0-9_]/g, '');
            else data[k] = String(fd.get(k) || '').trim();
          });
          const need = table === 'menu_items' ? 'name' : 'title';
          if (!data[need]) return toast('Bitte Titel/Name ausfüllen.', 'bad');
          if (table === 'point_rules' && (!data.key || !(data.points > 0))) return toast('Kürzel und Punkte > 0 angeben.', 'bad');
          if (table === 'rewards' && !(data.cost > 0)) return toast('Punkte > 0 angeben.', 'bad');
          busy(e.submitter, async () => {
            try { await call('a_save', { p_table: table, p_row: data }); close(); toast('Gespeichert ✅', 'ok'); S.rules = []; after ? after() : manage(); }
            catch (er) { toast(er.message, 'bad'); }
          });
        };
        const d = el.querySelector('#del'); if (d) d.onclick = async () => {
          if (!await confirmSheet('Wirklich löschen?', 'Tipp: Statt löschen kannst du „Aktiv" ausschalten.', 'Löschen', true)) return;
          try { await call('a_delete', { p_table: table, p_id: String(row[spec.key || 'id']) }); close(); toast('Gelöscht'); S.rules = []; after ? after() : manage(); }
          catch (er) { toast(er.message, 'bad'); }
        };
      },
    });
  }

  function categoryView(cat) {
    const items = () => S.content.items.filter(i => i.category_id === cat.id).sort((a, b) => a.sort - b.sort);
    const refresh = async () => { S.content = await call('a_content'); cat = S.content.categories.find(c => c.id === cat.id) || cat; categoryView(cat); };
    const el = $('#mg');
    el.innerHTML = `<div class="stack-s"><button class="btn ghost" id="bk" style="padding:0">‹ Alle Kategorien</button>
      <div class="card row"><span style="font-size:28px">${esc(cat.emoji)}</span><div class="grow"><b>${esc(cat.title)}</b><div class="small mut">${esc(cat.note)}</div></div><button class="btn sm sec" id="ec">Bearbeiten</button></div>
      <button class="btn pri full" id="ai">+ Artikel hinzufügen</button>
      <div class="list">${items().map(i => `<button class="li" data-i="${i.id}" style="${i.active ? '' : 'opacity:.45'}"><div class="grow"><div class="t">${esc(i.name)}</div><div class="s">${esc([i.size, i.description].filter(Boolean).join(' · '))}</div></div><b class="gold">${esc(i.price)}</b></button>`).join('') || '<div class="empty">Noch keine Artikel.</div>'}</div></div>`;
    $('#bk').onclick = manage;
    $('#ec').onclick = () => editRow('menu_categories', cat);
    $('#ai').onclick = () => editRow('menu_items', null, { category_id: cat.id, sort: items().length }, refresh);
    $$('[data-i]').forEach(b => b.onclick = () => editRow('menu_items', S.content.items.find(i => i.id === b.dataset.i), {}, refresh));
  }

  async function walletBox(el) {
    const box = document.createElement('div'); box.className = 'card stack'; box.style.marginBottom = '16px'; el.prepend(box);
    const st = await call('a_wallet_status');
    box.innerHTML = `<div class="row"><span style="font-size:26px">💳</span><div class="grow"><b>Apple & Google Wallet</b><div class="small ${st.configured ? 'gold' : 'mut'}">${st.configured ? `✅ Aktiv · ${st.passes} Karten ausgegeben` : 'Noch nicht verbunden'}</div></div></div>
      <p class="small mut" style="margin:0">Kostenlos über WalletWallet (bis 1.000 Karten bzw. Updates pro Monat). 1) <a href="https://www.walletwallet.dev/signup/" target="_blank" rel="noopener">Kostenlosen API-Key holen</a> 2) hier einfügen – fertig. Der Key wird nur auf dem Server gespeichert.</p>
      <input class="inp" id="wk" type="password" autocomplete="off" placeholder="${st.configured ? 'Neuen Key einfügen, um ihn zu ersetzen' : 'ww_live_…'}">
      <div class="row"><button class="btn pri sm grow" id="wks">Speichern</button>${st.configured ? '<button class="btn danger sm" id="wkd">Trennen</button>' : ''}</div>`;
    const save = v => busy(box.querySelector('#wks'), async () => { try { await call('a_set_secret', { p_key: 'walletwallet_key', p_value: v }); toast(v ? 'Wallet verbunden ✅' : 'Wallet getrennt', 'ok'); box.remove(); walletBox(el); } catch (e) { toast(e.message, 'bad'); } });
    box.querySelector('#wks').onclick = () => { const v = box.querySelector('#wk').value.trim(); if (!/^ww_(live|test)_/.test(v)) return toast('Der Key beginnt mit ww_live_', 'bad'); save(v); };
    const d = box.querySelector('#wkd'); if (d) d.onclick = async () => { if (await confirmSheet('Wallet trennen?', 'Neue Karten können dann nicht mehr hinzugefügt werden. Bereits hinzugefügte Karten bleiben, werden aber nicht mehr aktualisiert.', 'Trennen', true)) save(''); };
  }

  function settingsView(el) {
    const s = S.content.settings;
    setTimeout(() => walletBox(el), 0);
    el.innerHTML = `<form class="stack" id="sf">${SETTINGS.map(([k, l]) => fieldHTML([k, l], s[k])).join('')}
      <button class="btn pri full" type="submit">Speichern</button></form>`;
    $('#sf').onsubmit = e => { e.preventDefault(); const fd = new FormData(e.target), data = {}; SETTINGS.forEach(([k]) => data[k] = String(fd.get(k) || '').trim());
      busy(e.submitter, async () => { try { await call('a_save', { p_table: 'settings', p_row: data }); toast('Gespeichert ✅', 'ok'); } catch (er) { toast(er.message, 'bad'); } }); };
  }

  function teamView(el) {
    const st = S.content.staff;
    el.innerHTML = `<div class="stack-s"><button class="btn pri full" id="ns">+ Teammitglied anlegen</button>
      <div class="list">${st.map(p => `<button class="li" data-s="${p.id}" style="${p.active ? '' : 'opacity:.45'}"><div class="ic">${p.role === 'admin' ? '👑' : '🧑‍🍳'}</div>
        <div class="grow"><div class="t">${esc(p.name)}</div><div class="s">${p.role === 'admin' ? 'Admin – alles' : 'Team – scannen & bestätigen'}${p.active ? '' : ' · gesperrt'}</div></div><span class="mut">›</span></button>`).join('')}</div>
      <p class="tiny mut">Team-Zugang: <b>${esc(new URL('admin.html', location.href).href)}</b> – jeder mit eigenem Namen + PIN. So siehst du im Verlauf, wer Punkte vergeben hat.</p>
      <button class="btn sec full" id="lo3">Abmelden</button></div>`;
    $('#lo3').onclick = logout;
    const edit = p => sheet(`<form class="stack" id="tf"><h2 class="h2">${p ? 'Teammitglied bearbeiten' : 'Neues Teammitglied'}</h2>
      <label class="field"><span>Name (zum Anmelden)</span><input class="inp" name="n" value="${esc(p?.name || '')}" required></label>
      <label class="field"><span>${p ? 'Neue PIN (leer lassen = unverändert)' : 'PIN (mind. 6 Ziffern)'}</span><input class="inp" name="p" type="password" inputmode="numeric" autocomplete="new-password"></label>
      <label class="field"><span>Rolle</span><select class="inp" name="r"><option value="staff" ${p?.role !== 'admin' ? 'selected' : ''}>Team – scannen & bestätigen</option><option value="admin" ${p?.role === 'admin' ? 'selected' : ''}>Admin – alles inkl. Verwaltung</option></select></label>
      <label class="row between card tight"><span>Zugang aktiv</span><input type="checkbox" class="switch" name="a" ${!p || p.active ? 'checked' : ''}></label>
      <button class="btn pri full" type="submit">Speichern</button></form>`, {
      onOpen: (sh, close) => sh.querySelector('#tf').onsubmit = e => { e.preventDefault(); const fd = new FormData(e.target);
        busy(e.submitter, async () => { try { await call('a_staff_save', { p_id: p?.id || null, p_name: fd.get('n'), p_pin: fd.get('p') || null, p_role: fd.get('r'), p_active: sh.querySelector('[name=a]').checked });
          close(); toast('Gespeichert ✅', 'ok'); manage(); } catch (er) { toast(er.message, 'bad'); } }); },
    });
    $('#ns').onclick = () => edit(null);
    $$('[data-s]').forEach(b => b.onclick = () => edit(st.find(x => x.id === b.dataset.s)));
  }

  document.addEventListener('visibilitychange', () => { if (document.hidden) stopScanner(); else if (S.tok && location.hash === '#/scan' && localStorage.getItem('ma_cam_ok')) scan(); });
  refreshMe().then(render);
})();
