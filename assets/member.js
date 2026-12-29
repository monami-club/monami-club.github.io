/* Mon'Ami Club – Kunden-App */
(() => {
  const { rpc, $, $$, esc, toast, sheet, confirmSheet, busy, qrSVG, countUp, fmtDate, fmtDT, ago, levelInfo, confetti, vibrate, ICON } = MA;
  const app = $('#app'), nav = $('#nav');
  const S = {
    token: localStorage.getItem('ma_token'),
    content: JSON.parse(localStorage.getItem('ma_content') || 'null'),
    me: JSON.parse(localStorage.getItem('ma_me') || 'null'),
    menuCat: null, menuQ: '',
  };
  const params = new URLSearchParams(location.search);
  if (params.get('ref')) sessionStorage.setItem('ma_ref', params.get('ref').toUpperCase());
  const set = s => S.content?.settings?.[s] || '';

  // ---------- Daten ----------
  async function loadContent() {
    try { S.content = await rpc('public_content'); localStorage.setItem('ma_content', JSON.stringify(S.content)); } catch (e) { if (!S.content) throw e; }
  }
  async function loadMe(silent) {
    if (!S.token) return null;
    try {
      const prev = S.me?.member?.points;
      S.me = await rpc('m_me', { p_token: S.token });
      localStorage.setItem('ma_me', JSON.stringify(S.me));
      const now = S.me.member.points;
      if (silent && prev != null && now > prev) {
        const last = S.me.history[0];
        // Lotto-Gewinn nicht vor der Ziehungs-Show verraten
        if (last && last.title.startsWith('Lotto:')) return S.me;
        toast(`+${now - prev} Punkte${last ? ' · ' + last.title : ''} 🎉`, 'gold'); confetti(); vibrate([20, 40, 20]);
        const card = document.querySelector('.qr-full'); if (card) card.closest('.sheet-bg')?.click();
      }
      return S.me;
    } catch (e) {
      if (e.code === 'SESSION_INVALID') { logoutLocal(); go('/'); }
      else if (!silent) throw e;
    }
  }
  function logoutLocal() { S.token = null; S.me = null; localStorage.removeItem('ma_token'); localStorage.removeItem('ma_me'); }

  // ---------- Router ----------
  const routes = { '/': welcome, '/join': join, '/login': login, '/start': home, '/praemien': rewards, '/menu': menu, '/profil': profile, '/verlauf': history, '/info': info, '/lotto': lotto };
  function go(p) { if (location.hash !== '#' + p) location.hash = p; else render(); }
  function cur() { return (location.hash.slice(1) || (S.token ? '/start' : '/')).split('?')[0]; }
  async function render() {
    MA.closeSheets();
    let p = cur();
    const authed = !!S.token;
    if (authed && ['/', '/join', '/login'].includes(p)) p = '/start';
    if (!authed && ['/start', '/praemien', '/profil', '/verlauf', '/lotto'].includes(p)) p = '/';
    const fn = routes[p] || (authed ? home : welcome);
    renderNav(authed ? p : null);
    window.scrollTo(0, 0);
    try { await fn(); } catch (e) { app.innerHTML = errView(e); }
  }
  addEventListener('hashchange', render);

  function renderNav(p) {
    if (!p) { nav.classList.add('hide'); return; }
    nav.classList.remove('hide');
    const it = (r, ic, l) => `<button data-go="${r}" class="${p === r ? 'on' : ''}">${ICON[ic]}<span>${l}</span></button>`;
    nav.firstElementChild.innerHTML = it('/start', 'home', 'Start') + it('/praemien', 'gift', 'Prämien') +
      `<button class="qr-btn" data-qr aria-label="Meine Karte">${ICON.qr}</button>` + it('/menu', 'menu', 'Karte') + it('/profil', 'user', 'Profil');
  }
  document.addEventListener('click', e => {
    const g = e.target.closest('[data-go]'); if (g) { e.preventDefault(); go(g.dataset.go); }
    if (e.target.closest('[data-qr]')) showCard();
  });

  const errView = e => `<div class="empty view"><div class="e">📡</div><p>${esc(e.message)}</p><button class="btn sec" onclick="location.reload()">Neu laden</button></div>`;
  const header = (title, back) => `<div class="top">${back ? `<button class="icon-btn" data-go="${back}" aria-label="Zurück">‹</button>` : `<img class="logo" src="assets/img/logo-trim.png" alt="Mon'Ami">`}
    ${title ? `<div class="title">${esc(title)}</div>` : ''}<div style="width:44px"></div></div>`;

  // ---------- Willkommen ----------
  async function welcome() {
    if (!S.content) await loadContent(); else loadContent();
    const r = S.content.rewards.slice(0, 3);
    app.innerHTML = `<div class="welcome view stack-l">
      <div class="center stack"><img class="logo-xl pop" src="assets/img/logo-trim.png" alt="Mon'Ami Hookah Lounge Bar">
        <div><div class="title" style="font-size:44px">MON'AMI <span class="gold">CLUB</span></div>
        <p class="mut" style="margin:6px 0 0">Sammle Punkte bei jedem Besuch und hol dir Drinks & Snacks aufs Haus.</p></div></div>
      <div class="card stack stagger">
        <div class="feat"><div class="ic">📍</div><div><b>Punkte bei jedem Besuch</b><span class="mut small">QR-Code zeigen, Team bestätigt – fertig.</span></div></div>
        <div class="feat"><div class="ic">📸</div><div><b>Extra-Punkte für Storys</b><span class="mut small">Markier @${esc(set('instagram') || 'monamiguetersloh')} und kassier ab.</span></div></div>
        <div class="feat"><div class="ic">🎁</div><div><b>Prämien einlösen</b><span class="mut small">${r.map(x => esc(x.title)).join(' · ')} und mehr.</span></div></div>
      </div>
      <div class="stack">
        <button class="btn pri full" data-go="/join">Kostenlos Mitglied werden</button>
        <button class="btn sec full" data-go="/login">Ich bin schon Mitglied</button>
        <button class="btn ghost full" data-go="/menu">Getränkekarte ansehen →</button>
      </div>
      <p class="center tiny mut">Nur ab 18 Jahren · <a href="datenschutz.html">Datenschutz</a> · <a href="${esc(set('website') || 'https://monami-gt.de')}/impressum.html" target="_blank" rel="noopener">Impressum</a></p>
    </div>`;
  }

  // ---------- Registrierung ----------
  function join() {
    const ref = sessionStorage.getItem('ma_ref') || '';
    const max = new Date(); max.setFullYear(max.getFullYear() - 18);
    app.innerHTML = header('Mitglied werden', '/') + `<form class="stack view" id="f" novalidate>
      ${ref ? `<div class="card tight row"><span style="font-size:22px">🤝</span><span class="small">Du wurdest eingeladen! Nach deinem ersten Besuch bekommt dein Freund Bonuspunkte.</span></div>` : ''}
      <label class="field"><span>Vorname</span><input class="inp" name="name" autocomplete="given-name" placeholder="Wie dürfen wir dich nennen?" required></label>
      <label class="field"><span>E-Mail oder Handynummer</span><input class="inp" name="contact" autocomplete="email" inputmode="email" placeholder="name@mail.de oder 0170…" required></label>
      <label class="field"><span>Geburtsdatum</span><input class="inp" type="date" name="birthday" max="${max.toISOString().slice(0, 10)}" required></label>
      <label class="field"><span>Passwort</span><input class="inp" type="password" name="password" autocomplete="new-password" minlength="6" placeholder="Mindestens 6 Zeichen" required></label>
      <label class="field"><span>Einladungscode (optional)</span><input class="inp" name="ref" value="${esc(ref)}" autocapitalize="characters" placeholder="z. B. 7KQ3XZ"></label>
      <label class="check"><input type="checkbox" name="adult" required><span>Ich bin mindestens 18 Jahre alt und akzeptiere die <a href="datenschutz.html" target="_blank">Datenschutzerklärung</a> und <a href="datenschutz.html#teilnahme" target="_blank">Teilnahmebedingungen</a>.</span></label>
      <label class="check"><input type="checkbox" name="marketing"><span>Ich möchte über Events & Aktionen informiert werden (jederzeit abbestellbar).</span></label>
      <div class="err" id="err"></div>
      <button class="btn pri full" type="submit">Konto erstellen · +${ruleP('signup')} Punkte</button>
      <p class="center small mut">Schon dabei? <a href="#/login">Anmelden</a></p></form>`;
    $('#f').onsubmit = e => {
      e.preventDefault(); const f = new FormData(e.target), errEl = $('#err'); errEl.textContent = '';
      if (!f.get('adult')) { errEl.textContent = 'Bitte bestätige, dass du mindestens 18 bist.'; return; }
      busy(e.submitter || $('button[type=submit]'), async () => {
        try {
          S.token = await rpc('m_register', { p_name: f.get('name'), p_contact: f.get('contact'), p_birthday: f.get('birthday') || null,
            p_password: f.get('password'), p_ref: f.get('ref') || null, p_marketing: !!f.get('marketing') });
          localStorage.setItem('ma_token', S.token); sessionStorage.removeItem('ma_ref');
          await loadMe(); confetti(); toast(`Willkommen im Club, ${S.me.member.name}! 🎉`, 'gold'); go('/start');
        } catch (er) { errEl.textContent = er.message; }
      });
    };
  }
  const ruleP = k => (S.content?.rules || []).find(r => r.key === k)?.points || 0;

  // ---------- Login ----------
  function login() {
    app.innerHTML = header('Anmelden', '/') + `<form class="stack view" id="f">
      <label class="field"><span>E-Mail oder Handynummer</span><input class="inp" name="contact" autocomplete="username" required></label>
      <label class="field"><span>Passwort</span><input class="inp" type="password" name="password" autocomplete="current-password" required></label>
      <div class="err" id="err"></div>
      <button class="btn pri full" type="submit">Anmelden</button>
      <p class="center small mut">Passwort vergessen? Sag kurz an der Theke Bescheid – das Team hilft dir.</p>
      <p class="center small mut">Neu hier? <a href="#/join">Mitglied werden</a></p></form>`;
    $('#f').onsubmit = e => {
      e.preventDefault(); const f = new FormData(e.target);
      busy(e.submitter || $('button[type=submit]'), async () => {
        try { S.token = await rpc('m_login', { p_contact: f.get('contact'), p_password: f.get('password') });
          localStorage.setItem('ma_token', S.token); await loadMe(); go('/start');
        } catch (er) { $('#err').textContent = er.message; }
      });
    };
  }

  // ---------- Start ----------
  async function home() {
    if (!S.content) await loadContent(); else loadContent();
    if (!S.me) await loadMe(); else loadMe(true).then(() => cur() === '/start' && paintHome(false));
    paintHome(true); lottoCard();
  }
  // ---------- Lotto ----------
  function lottoCard() { if (S.token) MA.lotto.load(S.token).then(() => cur() === '/start' && paintLotto()).catch(() => {}); }
  function paintLotto() { const el = $('#lotto-slot'); if (el) el.innerHTML = MA.lotto.homeCard(); }
  function lotto() {
    return MA.lotto.page({ app, header, token: () => S.token, isHere: () => cur() === '/lotto', refresh: () => loadMe(true),
      openVoucher: async id => { await loadMe(true); const r = S.me.redemptions.find(x => x.id === id); r && r.status === 'open' ? showRedemption(r) : toast('Dieser Gutschein ist schon eingelöst oder abgelaufen.'); } });
  }
  function paintHome(anim) {
    if (!S.me) return;
    const m = S.me.member, L = levelInfo(m.lifetime_points), C = S.content;
    const h = new Date().getHours(), greet = h < 12 ? 'Guten Morgen' : h < 18 ? 'Hey' : 'Guten Abend';
    const next = C.rewards.filter(r => r.cost > m.points).sort((a, b) => a.cost - b.cost)[0];
    const affordable = C.rewards.filter(r => r.cost <= m.points).length;
    const open = S.me.redemptions.filter(r => r.status === 'open' && new Date(r.expires_at) > new Date());
    const claimRules = C.rules.filter(r => r.mode === 'claim');
    const pend = new Set(S.me.claims.filter(c => c.status === 'pending').map(c => c.rule_key));
    app.innerHTML = `<div class="${anim ? 'view' : ''}">
      <div class="top"><img class="logo" src="assets/img/logo-trim.png" alt="Mon'Ami"><button class="icon-btn" data-go="/info" aria-label="Infos">ℹ︎</button></div>
      <p class="mut" style="margin:0 0 4px">${greet},</p><h1 style="font-size:28px;margin-bottom:16px">${esc(m.name)} 👋</h1>
      <div class="hero stack">
        <div class="row between"><span class="lvl">${L.cur.e} ${L.cur.n}</span><span class="small mut">${m.visits} Besuche</span></div>
        <div><div class="pts" id="pts" data-v="${anim ? 0 : m.points}">${m.points}</div><div class="mut small" style="margin-top:4px">Punkte verfügbar</div></div>
        <div class="stack-s"><div class="bar"><i id="lvlbar"></i></div>
          <div class="small mut">${L.next ? `Noch <b class="gold">${L.toNext}</b> Punkte bis ${L.next.e} ${L.next.n}` : 'Höchstes Level erreicht – du bist Legende 🖤'}</div></div>
        <button class="btn pri full" data-qr>${ICON.qr.replace('<svg', '<svg width="22" height="22" style="stroke:currentColor;fill:none;stroke-width:2"')} Meine Karte zeigen</button>
      </div>
      <div id="lotto-slot">${MA.lotto.homeCard()}</div>
      ${set('announcement') ? `<div class="card tight row" style="margin-top:14px"><span style="font-size:20px">📣</span><span class="small">${esc(set('announcement'))}</span></div>` : ''}
      ${open.length ? `<div class="section-t"><h3>Bereit zum Einlösen</h3></div><div class="stack-s">${open.map(r => `
        <button class="card tight rw" style="width:100%;text-align:left;border-color:#4a3c22" data-red="${r.id}"><div class="em">🎟️</div>
          <div class="grow"><div style="font-weight:700">${esc(r.title)}</div><div class="small mut">Code ${esc(r.code)} · gültig bis ${fmtDT(r.expires_at)}</div></div><span class="gold">›</span></button>`).join('')}</div>` : ''}
      <div class="section-t"><h3>${affordable ? `🎁 ${affordable} Prämie${affordable > 1 ? 'n' : ''} verfügbar` : 'Nächste Prämie'}</h3><a href="#/praemien" class="small">Alle</a></div>
      ${next ? `<div class="card rw"><div class="em">${esc(next.emoji)}</div><div class="grow"><div style="font-weight:700">${esc(next.title)}</div>
        <div class="small mut">Noch ${next.cost - m.points} Punkte</div><div class="mini-bar"><i style="width:${Math.min(100, m.points / next.cost * 100)}%"></i></div></div><div class="cost">${next.cost}</div></div>`
        : `<button class="card rw" style="width:100%;text-align:left" data-go="/praemien"><div class="em">🏆</div><div class="grow"><b>Du kannst alles einlösen!</b><div class="small mut">Schau in die Prämien</div></div></button>`}
      <div class="section-t"><h3>Punkte sammeln</h3></div>
      <div class="list">${C.rules.filter(r => r.mode !== 'auto' || r.key === 'referral').map(r => {
        const isClaim = r.mode === 'claim', p = pend.has(r.key);
        return `<${isClaim || r.key === 'referral' ? 'button' : 'div'} class="li" ${isClaim ? `data-claim="${r.key}"` : ''} ${r.key === 'referral' ? 'data-invite' : ''}>
          <div class="ic">${esc(r.emoji)}</div><div class="grow"><div class="t">${esc(r.title)}</div><div class="s">${esc(r.description)}</div></div>
          ${p ? '<span class="chip warn">Wird geprüft</span>' : `<span class="chip gold">+${r.points}</span>`}</${isClaim || r.key === 'referral' ? 'button' : 'div'}>`; }).join('')}</div>
      ${C.events.length ? `<div class="section-t"><h3>Bei uns los</h3></div><div class="stack-s">${C.events.map(ev => `
        <div class="card tight rw"><div class="em">${esc(ev.emoji)}</div><div class="grow"><div style="font-weight:700">${esc(ev.title)}</div>
        <div class="small gold">${esc(ev.when_text || fmtDT(ev.starts_at))}</div><div class="small mut">${esc(ev.description)}</div></div>
        ${ev.bonus_points ? `<span class="chip gold">+${ev.bonus_points}</span>` : ''}</div>`).join('')}</div>` : ''}
      ${!localStorage.getItem('ma_a2hs') && !matchMedia('(display-mode: standalone)').matches ? `<div class="card tight row" style="margin-top:18px" id="a2hs">
        <span style="font-size:22px">📲</span><div class="grow small"><b>Tipp:</b> Leg den Club auf deinen Homescreen – wie eine App, ohne Download.</div><button class="btn sm sec" id="a2hsb">Wie?</button></div>` : ''}
    </div>`;
    const ptsEl = $('#pts'); countUp(ptsEl, m.points);
    requestAnimationFrame(() => setTimeout(() => { const b = $('#lvlbar'); if (b) b.style.width = L.pct + '%'; }, 60));
    $$('[data-claim]').forEach(b => b.onclick = () => claim(b.dataset.claim));
    $$('[data-invite]').forEach(b => b.onclick = invite);
    $$('[data-red]').forEach(b => b.onclick = () => showRedemption(S.me.redemptions.find(r => r.id == b.dataset.red)));
    const a = $('#a2hsb'); if (a) a.onclick = installHelp;
    if (!localStorage.getItem('ma_wallet')) walletOn().then(on => { if (!on || $('#wpromo') || cur() !== '/start') return;
      const h = document.querySelector('.hero'); if (!h) return;
      h.insertAdjacentHTML('afterend', `<div class="card tight stack-s" id="wpromo" style="margin-top:14px"><div class="row"><span style="font-size:22px">💳</span><div class="grow small"><b>Clubkarte in die Wallet</b><br><span class="mut">Immer griffbereit – Punkte aktualisieren sich automatisch.</span></div></div><div id="wal2" class="stack-s"></div></div>`);
      walletButtons($('#wal2')); });
  }

  function installHelp() {
    const ios = /iphone|ipad|ipod/i.test(navigator.userAgent);
    sheet(`<div class="stack"><h2 class="h2">Zum Homescreen hinzufügen</h2>
      ${ios ? `<ol class="mut" style="padding-left:20px;line-height:1.8"><li>Tippe unten in Safari auf <b>Teilen</b> (Quadrat mit Pfeil)</li><li>Wähle <b>„Zum Home-Bildschirm"</b></li><li>Tippe auf <b>Hinzufügen</b></li></ol>`
        : `<ol class="mut" style="padding-left:20px;line-height:1.8"><li>Tippe oben rechts auf <b>⋮</b></li><li>Wähle <b>„App installieren"</b> oder <b>„Zum Startbildschirm"</b></li><li>Bestätigen – fertig</li></ol>`}
      <button class="btn pri full" data-close>Verstanden</button></div>`, { onClose: () => { localStorage.setItem('ma_a2hs', 1); $('#a2hs')?.remove(); } });
  }

  // ---------- Karte (QR) ----------
  function showCard() {
    if (!S.me) return go('/login');
    const m = S.me.member, L = levelInfo(m.lifetime_points);
    let wake;
    sheet(`<div class="stack center qr-full">
      <div class="title">Meine Club-Karte</div>
      <div class="qr pop">${qrSVG(m.member_code)}</div>
      <div class="code gold">${esc(m.member_code)}</div>
      <div class="row" style="justify-content:center"><span class="lvl">${L.cur.e} ${L.cur.n}</span><span class="chip gold">${m.points} Punkte</span></div>
      <p class="mut small">Zeig den Code dem Team. Deine Punkte werden live gutgeschrieben.<br>Tipp: Bildschirm-Helligkeit hoch.</p>
      <div id="wal" class="stack-s"></div>
      <button class="btn sec full" data-close>Schließen</button></div>`, {
      onOpen: async (el) => { walletButtons(el.querySelector('#wal')); try { wake = await navigator.wakeLock?.request('screen'); } catch {} poll(4000); },
      onClose: () => { try { wake?.release(); } catch {} poll(15000); },
    });
  }

  // ---------- Wallet ----------
  const APPLE = '<svg viewBox="0 0 24 24" fill="#fff"><path d="M16.37 12.6c-.02-2.13 1.74-3.16 1.82-3.21-1-1.45-2.54-1.65-3.08-1.67-1.31-.13-2.56.77-3.22.77-.67 0-1.69-.75-2.78-.73-1.43.02-2.75.83-3.49 2.11-1.49 2.58-.38 6.4 1.07 8.49.71 1.02 1.55 2.17 2.65 2.13 1.07-.04 1.47-.69 2.76-.69 1.29 0 1.65.69 2.78.67 1.15-.02 1.87-1.04 2.57-2.07.81-1.19 1.14-2.34 1.16-2.4-.03-.01-2.22-.85-2.24-3.38zM14.25 6.34c.59-.71.98-1.7.87-2.69-.84.03-1.86.56-2.47 1.27-.54.63-1.02 1.63-.89 2.6.94.07 1.9-.48 2.49-1.18z"/></svg>';
  const GOOGLE = '<svg viewBox="0 0 24 24"><rect x="3" y="5" width="18" height="14" rx="3" fill="#4285F4"/><path d="M3 9h18v3H3z" fill="#34A853"/><path d="M3 12h18v3H3z" fill="#FBBC04"/><path d="M3 15h18v1a3 3 0 0 1-3 3H6a3 3 0 0 1-3-3z" fill="#EA4335"/></svg>';
  async function walletOn() {
    if (!S.walletOn) { try { S.walletOn = await rpc('wallet_enabled'); } catch { S.walletOn = false; } }
    return S.walletOn;
  }
  async function walletButtons(box) {
    if (!box || !(await walletOn())) return;
    const os = MA.OS;
    const a = `<button class="wbtn" data-w="apple">${APPLE}<span class="wt"><small>Hinzufügen zu</small>Apple Wallet</span></button>`;
    const g = `<button class="wbtn" data-w="google">${GOOGLE}<span class="wt"><small>Hinzufügen zu</small>Google Wallet</span></button>`;
    box.innerHTML = os === 'ios' ? a : os === 'android' ? g : a + g;
    box.querySelectorAll('[data-w]').forEach(b => b.onclick = () => busy(b, async () => {
      try {
        const r = await MA.wallet({ token: S.token, action: 'get' });
        const target = b.dataset.w === 'apple' ? r.apple : r.google;
        if (!target) throw new Error('Diese Wallet ist gerade nicht verfügbar.');
        localStorage.setItem('ma_wallet', 1);
        location.href = target;
      } catch (e) { toast(e.message, 'bad'); }
    }));
  }

  // ---------- Prämien ----------
  async function rewards() {
    if (!S.content) await loadContent();
    if (!S.me) await loadMe();
    const m = S.me.member, lv = levelInfo(m.lifetime_points).i;
    app.innerHTML = header('Prämien') + `<div class="view">
      <div class="card gold row between" style="margin-bottom:16px"><div><div class="small mut">Dein Guthaben</div><div class="pts" style="font-size:44px">${m.points}</div></div><div class="center"><div style="font-size:34px">🎁</div><div class="tiny mut">Punkte</div></div></div>
      <div class="stack-s stagger">${S.content.rewards.map(r => {
        const can = m.points >= r.cost && lv >= r.min_level, locked = lv < r.min_level;
        return `<div class="card tight rw"><div class="em">${esc(r.emoji)}</div><div class="grow">
          <div style="font-weight:700">${esc(r.title)}</div><div class="small mut">${esc(r.description)}</div>
          ${locked ? `<div class="small gold" style="margin-top:4px">🔒 ab ${MA.LEVELS[r.min_level].n}</div>` : !can ? `<div class="mini-bar"><i style="width:${Math.min(100, m.points / r.cost * 100)}%"></i></div>` : ''}</div>
          <div class="center" style="min-width:74px"><div class="cost">${r.cost}</div>
          <button class="btn sm ${can ? 'pri' : 'sec'}" style="margin-top:6px" data-rw="${r.id}" ${can ? '' : 'disabled'}>${can ? 'Holen' : locked ? '🔒' : 'noch ' + (r.cost - m.points)}</button></div></div>`; }).join('')}</div>
      <p class="tiny mut center" style="margin-top:16px">Eingelöste Prämien sind 24 Std. gültig. Nicht übertragbar, nicht in bar auszahlbar. Tabakwaren sind von Prämien ausgeschlossen.</p></div>`;
    $$('[data-rw]').forEach(b => b.onclick = async () => {
      const r = S.content.rewards.find(x => x.id === b.dataset.rw);
      if (!await confirmSheet(`${r.emoji} ${r.title} holen?`, `Dafür werden ${r.cost} Punkte abgezogen. Du bekommst einen Code, den du innerhalb von 24 Std. an der Theke zeigst.`, `Für ${r.cost} Punkte einlösen`)) return;
      try {
        const code = await rpc('m_redeem', { p_token: S.token, p_reward: r.id }); MA.walletSync(S.token);
        await loadMe(); confetti(); vibrate([30, 50, 30]);
        showRedemption(S.me.redemptions.find(x => x.code === code)); rewards();
      } catch (e) { toast(e.message, 'bad'); }
    });
  }

  function showRedemption(r) {
    if (!r) return;
    sheet(`<div class="stack center">
      <div style="font-size:42px" class="pop">🎟️</div><h2 class="h2">${esc(r.title)}</h2>
      <div class="qr">${qrSVG(r.code)}</div><div class="code gold" style="font-size:30px">${esc(r.code)}</div>
      <p class="mut small">Zeig diesen Code an der Theke. Gültig bis ${fmtDT(r.expires_at)}.</p>
      <button class="btn sec full" data-close>Später zeigen</button>
      ${r.cost > 0 ? '<button class="btn ghost full" data-cancel>Stornieren & Punkte zurück</button>' : ''}</div>`, {
      onOpen: (el, close) => r.cost > 0 && (el.querySelector('[data-cancel]').onclick = async () => {
        if (!await confirmSheet('Prämie stornieren?', `Du bekommst ${r.cost} Punkte zurück.`, 'Stornieren', true)) return;
        try { await rpc('m_cancel_redemption', { p_token: S.token, p_id: r.id }); MA.walletSync(S.token); close(); await loadMe(); toast('Storniert – Punkte sind zurück.', 'ok'); render(); }
        catch (e) { toast(e.message, 'bad'); }
      }),
    });
  }

  // ---------- Claims ----------
  function claim(key) {
    const r = S.content.rules.find(x => x.key === key);
    if (S.me.claims.some(c => c.rule_key === key && c.status === 'pending')) return toast('Deine Anfrage liegt schon beim Team ⏳');
    const ig = set('instagram') || 'monamiguetersloh';
    sheet(`<div class="stack"><div style="font-size:40px">${esc(r.emoji)}</div><h2 class="h2">${esc(r.title)} · +${r.points}</h2>
      <p class="mut">${esc(r.description)}</p>
      ${key === 'story' ? `<a class="btn sec full" href="https://instagram.com/${esc(ig)}" target="_blank" rel="noopener">Instagram öffnen · @${esc(ig)}</a>` : ''}
      ${key === 'review' ? `<a class="btn sec full" href="${esc(set('google_review_url') || 'https://www.google.com/search?q=Mon%27Ami+G%C3%BCtersloh')}" target="_blank" rel="noopener">Bei Google bewerten</a>` : ''}
      <label class="field"><span>Dein Instagram-Name / Hinweis fürs Team</span><input class="inp" id="cn" placeholder="${key === 'story' ? '@deinname' : 'Name bei Google'}"></label>
      <button class="btn pri full" id="cs">Anfrage senden</button>
      <p class="tiny mut center">Das Team prüft deine Anfrage und schreibt dir die Punkte gut. Am schnellsten: direkt an der Theke zeigen.</p></div>`, {
      onOpen: (el, close) => el.querySelector('#cs').onclick = e => busy(e.currentTarget, async () => {
        try { await rpc('m_claim', { p_token: S.token, p_rule: key, p_note: el.querySelector('#cn').value }); close(); toast('Gesendet! Das Team prüft gleich ✅', 'ok'); await loadMe(); render(); }
        catch (er) { toast(er.message, 'bad'); }
      }),
    });
  }

  function invite() {
    const m = S.me.member, url = location.origin + location.pathname + '?ref=' + m.ref_code;
    const text = `Komm in den Mon'Ami Club 🔥 Mit meinem Code ${m.ref_code} bekommen wir beide Bonuspunkte: ${url}`;
    sheet(`<div class="stack center"><div style="font-size:42px">🤝</div><h2 class="h2">Freunde einladen</h2>
      <p class="mut">Für jeden Freund, der sich mit deinem Code anmeldet und zum ersten Mal vorbeikommt, bekommst du <b class="gold">+${ruleP('referral')} Punkte</b>.</p>
      <div class="card"><div class="small mut">Dein Code</div><div class="code gold" style="font-size:30px">${esc(m.ref_code)}</div></div>
      <p class="small mut">Schon eingeladen: <b>${S.me.friends}</b></p>
      <button class="btn pri full" id="sh">Link teilen</button>
      <a class="btn sec full" href="https://wa.me/?text=${encodeURIComponent(text)}" target="_blank" rel="noopener">Per WhatsApp senden</a></div>`, {
      onOpen: el => el.querySelector('#sh').onclick = async () => {
        try { if (navigator.share) await navigator.share({ title: "Mon'Ami Club", text, url }); else { await navigator.clipboard.writeText(text); toast('Link kopiert ✅', 'ok'); } } catch {}
      },
    });
  }

  // ---------- Menü ----------
  async function menu() {
    if (!S.content) await loadContent(); else loadContent();
    const cats = S.content.menu;
    if (!S.menuCat || !cats.find(c => c.id === S.menuCat)) S.menuCat = cats[0]?.id;
    app.innerHTML = header('Getränkekarte', S.token ? null : '/') + `<div class="view">
      <input class="inp" id="q" placeholder="🔎  Suchen – z. B. Mojito, Shake, Toast" value="${esc(S.menuQ)}" style="margin-bottom:12px">
      <div class="chips" id="cats">${cats.map(c => `<button class="chip ${c.id === S.menuCat ? 'on' : ''}" data-c="${c.id}">${esc(c.emoji)} ${esc(c.title)}</button>`).join('')}</div>
      <div id="items" style="margin-top:14px"></div>
      <p class="tiny mut center" style="margin-top:18px">Alle Preise in Euro inkl. MwSt. · Ausschank & Shisha nur ab 18 · Änderungen vorbehalten</p></div>`;
    const paint = () => {
      const q = S.menuQ.trim().toLowerCase();
      const list = q ? cats.map(c => ({ ...c, items: c.items.filter(i => (i.name + ' ' + i.description).toLowerCase().includes(q)) })).filter(c => c.items.length)
        : cats.filter(c => c.id === S.menuCat);
      $('#cats').style.display = q ? 'none' : '';
      $('#items').innerHTML = list.length ? list.map(c => `<div class="card" style="margin-bottom:12px">
        <div class="row between"><h3 class="title" style="font-size:26px">${esc(c.emoji)} ${esc(c.title)}</h3></div>
        ${c.note ? `<p class="small gold" style="margin:4px 0 2px">${esc(c.note)}</p>` : ''}
        ${c.items.map(i => `<div class="menu-item"><div><div class="n">${esc(i.name)}</div>${i.description ? `<div class="d">${esc(i.description.replace(/,(?=\S)/g, ', '))}</div>` : ''}</div>
          <div class="p">${esc(i.price)}${i.size ? `<div class="d" style="font-weight:500">${esc(i.size)}</div>` : ''}</div></div>`).join('')}</div>`).join('')
        : `<div class="empty"><div class="e">🤷</div>Nichts gefunden.</div>`;
    };
    paint();
    $('#q').oninput = e => { S.menuQ = e.target.value; paint(); };
    $$('#cats .chip').forEach(b => b.onclick = () => { S.menuCat = b.dataset.c; $$('#cats .chip').forEach(x => x.classList.toggle('on', x === b)); b.scrollIntoView({ inline: 'center', behavior: 'smooth', block: 'nearest' }); paint(); });
  }

  // ---------- Profil ----------
  async function profile() {
    if (!S.me) await loadMe();
    const m = S.me.member, L = levelInfo(m.lifetime_points);
    app.innerHTML = header('Profil') + `<div class="view stack">
      <div class="card row"><div style="width:58px;height:58px;border-radius:18px;background:var(--goldbg);display:grid;place-items:center;font-size:26px;font-weight:800;color:var(--gold)">${esc(m.name[0] || '?').toUpperCase()}</div>
        <div class="grow"><div style="font-weight:800;font-size:18px">${esc(m.name)}</div><div class="small mut">${esc(m.contact)}</div><div class="small mut">Mitglied seit ${fmtDate(m.created_at)}</div></div></div>
      <div class="grid2"><div class="kpi"><div class="v">${m.lifetime_points}</div><div class="l">Punkte gesamt</div></div><div class="kpi"><div class="v">${L.cur.e} ${L.cur.n}</div><div class="l">Level</div></div></div>
      <div class="list">
        <button class="li" data-go="/lotto"><div class="ic">🎱</div><div class="grow t">Mon'Ami Lotto</div><span class="chip gold">Gratis</span></button>
        <button class="li" data-go="/verlauf"><div class="ic">🧾</div><div class="grow t">Punkte-Verlauf</div><span class="mut">›</span></button>
        <button class="li" id="inv"><div class="ic">🤝</div><div class="grow t">Freunde einladen</div><span class="chip gold">+${ruleP('referral')}</span></button>
        <button class="li" id="lv"><div class="ic">🏅</div><div class="grow t">Level & Vorteile</div><span class="mut">›</span></button>
        <button class="li" data-go="/info"><div class="ic">📍</div><div class="grow t">Öffnungszeiten & Anfahrt</div><span class="mut">›</span></button>
      </div>
      <div class="list">
        <button class="li" id="ed"><div class="ic">✏️</div><div class="grow t">Name & Benachrichtigungen</div><span class="mut">›</span></button>
        <button class="li" id="pw"><div class="ic">🔑</div><div class="grow t">Passwort ändern</div><span class="mut">›</span></button>
        <a class="li" href="datenschutz.html"><div class="ic">🛡️</div><div class="grow t">Datenschutz & Teilnahmebedingungen</div><span class="mut">›</span></a>
        <button class="li" id="out"><div class="ic">🚪</div><div class="grow t">Abmelden</div></button>
      </div>
      <button class="btn ghost full" id="del" style="color:var(--mut)">Konto löschen</button>
      <p class="tiny mut center">Mon'Ami Club · Made by IY AGENCY</p></div>`;
    $('#inv').onclick = invite;
    $('#lv').onclick = () => sheet(`<div class="stack"><h2 class="h2">Level</h2><p class="mut small">Dein Level richtet sich nach allen jemals gesammelten Punkten – es sinkt nicht, wenn du einlöst.</p>
      <div class="list">${MA.LEVELS.map((l, i) => `<div class="li"><div class="ic">${l.e}</div><div class="grow"><div class="t">${l.n}</div><div class="s">ab ${l.min} Punkten${i ? ' · exklusive Prämien' : ''}</div></div>${i === L.i ? '<span class="chip gold">Du</span>' : ''}</div>`).join('')}</div>
      <button class="btn sec full" data-close>Schließen</button></div>`);
    $('#ed').onclick = () => sheet(`<div class="stack"><h2 class="h2">Profil bearbeiten</h2>
      <label class="field"><span>Vorname</span><input class="inp" id="nm" value="${esc(m.name)}"></label>
      <label class="row between card tight"><span class="small">Infos zu Events & Aktionen</span><input type="checkbox" class="switch" id="mk" ${m.marketing_ok ? 'checked' : ''}></label>
      <button class="btn pri full" id="sv">Speichern</button></div>`, {
      onOpen: (el, close) => el.querySelector('#sv').onclick = e => busy(e.currentTarget, async () => {
        try { await rpc('m_update', { p_token: S.token, p_name: el.querySelector('#nm').value, p_marketing: el.querySelector('#mk').checked }); close(); await loadMe(); toast('Gespeichert ✅', 'ok'); profile(); }
        catch (er) { toast(er.message, 'bad'); }
      }),
    });
    $('#pw').onclick = () => sheet(`<div class="stack"><h2 class="h2">Passwort ändern</h2>
      <input class="inp" type="password" id="o" placeholder="Aktuelles Passwort" autocomplete="current-password">
      <input class="inp" type="password" id="n" placeholder="Neues Passwort (min. 6 Zeichen)" autocomplete="new-password">
      <button class="btn pri full" id="sv">Ändern</button></div>`, {
      onOpen: (el, close) => el.querySelector('#sv').onclick = e => busy(e.currentTarget, async () => {
        try { await rpc('m_change_password', { p_token: S.token, p_old: el.querySelector('#o').value, p_new: el.querySelector('#n').value }); close(); toast('Passwort geändert ✅', 'ok'); }
        catch (er) { toast(er.message, 'bad'); }
      }),
    });
    $('#out').onclick = async () => { try { await rpc('m_logout', { p_token: S.token }); } catch {} logoutLocal(); go('/'); };
    $('#del').onclick = () => sheet(`<div class="stack"><h2 class="h2">Konto endgültig löschen?</h2>
      <p class="mut">Alle Punkte, Prämien und Daten werden sofort gelöscht. Das kann nicht rückgängig gemacht werden.</p>
      <input class="inp" type="password" id="p" placeholder="Passwort zur Bestätigung">
      <button class="btn danger full" id="d">Konto löschen</button><button class="btn sec full" data-close>Abbrechen</button></div>`, {
      onOpen: (el, close) => el.querySelector('#d').onclick = e => busy(e.currentTarget, async () => {
        try { await rpc('m_delete_account', { p_token: S.token, p_password: el.querySelector('#p').value }); close(); logoutLocal(); toast('Konto gelöscht.'); go('/'); }
        catch (er) { toast(er.message, 'bad'); }
      }),
    });
  }

  async function history() {
    if (!S.me) await loadMe();
    const h = S.me.history;
    app.innerHTML = header('Verlauf', '/profil') + `<div class="view">${h.length ? `<div class="list">${h.map(x => `<div class="li">
      <div class="ic">${x.points > 0 ? '✨' : '🎟️'}</div><div class="grow"><div class="t">${esc(x.title)}</div><div class="s">${ago(x.created_at)}${x.note ? ' · ' + esc(x.note) : ''}</div></div>
      <b class="${x.points > 0 ? 'gold' : 'mut'}">${x.points > 0 ? '+' : ''}${x.points}</b></div>`).join('')}</div>` : `<div class="empty"><div class="e">🧾</div>Noch keine Punkte.</div>`}</div>`;
  }

  async function info() {
    if (!S.content) await loadContent();
    app.innerHTML = header('Infos', S.token ? '/start' : '/') + `<div class="view stack">
      <img class="logo-xl" src="assets/img/logo-trim.png" alt="Mon'Ami" style="width:220px">
      <div class="list">
        <div class="li"><div class="ic">🕕</div><div class="grow"><div class="t">Öffnungszeiten</div><div class="s">${esc(set('hours')).replace(/ · /g, '<br>')}</div></div></div>
        <a class="li" href="${esc(set('maps_url'))}" target="_blank" rel="noopener"><div class="ic">📍</div><div class="grow"><div class="t">Adresse</div><div class="s">${esc(set('address'))}</div></div><span class="gold">Route ›</span></a>
        <a class="li" href="https://instagram.com/${esc(set('instagram'))}" target="_blank" rel="noopener"><div class="ic">📸</div><div class="grow"><div class="t">Instagram</div><div class="s">@${esc(set('instagram'))}</div></div><span class="mut">›</span></a>
        ${set('phone') ? `<a class="li" href="tel:${esc(set('phone'))}"><div class="ic">📞</div><div class="grow"><div class="t">Reservieren</div><div class="s">${esc(set('phone'))}</div></div><span class="mut">›</span></a>` : ''}
        <a class="li" href="${esc(set('website'))}" target="_blank" rel="noopener"><div class="ic">🌐</div><div class="grow"><div class="t">Website</div><div class="s">${esc(set('website')).replace(/^https?:\/\//, '')}</div></div><span class="mut">›</span></a>
      </div>
      <p class="center tiny mut">Einlass ab 18 · <a href="datenschutz.html">Datenschutz</a> · <a href="${esc(set('website'))}/impressum.html" target="_blank" rel="noopener">Impressum</a></p></div>`;
  }

  // ---------- Live-Aktualisierung ----------
  let timer;
  function poll(ms) { clearInterval(timer); timer = setInterval(() => { if (S.token && !document.hidden) loadMe(true).then(() => { if (cur() === '/start') { paintHome(false); lottoCard(); } }); }, ms); }
  document.addEventListener('visibilitychange', () => { if (!document.hidden && S.token) loadMe(true).then(() => cur() === '/start' && paintHome(false)); });
  poll(15000);
  render();
})();
