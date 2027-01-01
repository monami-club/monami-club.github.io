/* Mon'Ami Club – Kunden-App */
(() => {
  const { rpc, $, $$, esc, toast, sheet, confirmSheet, busy, qrSVG, countUp, fmtDate, fmtDT, ago, levelInfo, confetti, vibrate, ICON, bild, art, buehne, waerme } = MA;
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
    try {
      const alt = S.content && JSON.stringify(S.content), c = await rpc('public_content'), neu = JSON.stringify(c); S.content = c; localStorage.setItem('ma_content', neu);
      // Preise oder Texte haben sich geändert, seit der Gast zuletzt hier war: offene Seite sofort neu zeichnen
      if (alt && alt !== neu && ['/menu', '/info', '/start', '/praemien'].includes(cur()) && !document.querySelector('.sheet-bg, .zeig')) { const y = scrollY; await render(); window.scrollTo(0, y); }
    } catch (e) { if (!S.content) throw e; }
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
        // Radgewinn zeigt das Rad selbst an
        if (last && last.title === 'Glücksrad') return S.me;
        toast(`+${now - prev} Punkte${last ? ' für ' + last.title : ''}`, 'gold'); confetti(); vibrate([20, 40, 20]);
        S.zeigZu?.(); H3?.u.blitz?.();
      }
      return S.me;
    } catch (e) {
      if (e.code === 'SESSION_INVALID') { logoutLocal(); go('/'); }
      else if (!silent) throw e;
    }
  }
  function logoutLocal() { S.token = null; S.me = null; localStorage.removeItem('ma_token'); localStorage.removeItem('ma_me'); }

  // ---------- Router ----------
  let H3 = null, lauf = 0; // aktive 3D-Bühne der Seite
  const stell = (el, a, o) => { const n = lauf; buehne(el, a, o).then(h => { if (!h) return; if (n !== lauf) return h.weg(); H3 = h; o?.da?.(h); if (S.content?.menu) waerme([S.content.menu.find(c => c.id === S.menuCat) || S.content.menu[0]].filter(Boolean).map(c => art(c.emoji, c.title)).concat('stern', 'geschenk')); }); };
  const routes = { '/': welcome, '/join': join, '/login': login, '/start': home, '/praemien': rewards, '/menu': menu, '/profil': profile, '/verlauf': history, '/info': info, '/gluecksrad': gluecksrad };
  function go(p) { if (location.hash !== '#' + p) location.hash = p; else render(); }
  function cur() { return (location.hash.slice(1) || (S.token ? '/start' : '/')).split('?')[0]; }
  async function render() {
    MA.closeSheets(); S.zeigZu?.(true);
    let p = cur(); if (p === '/lotto') p = '/gluecksrad';
    const authed = !!S.token;
    if (authed && ['/', '/join', '/login'].includes(p)) p = '/start';
    if (!authed && ['/start', '/praemien', '/profil', '/verlauf', '/gluecksrad'].includes(p)) p = '/';
    const fn = routes[p] || (authed ? home : welcome);
    lauf++; H3?.weg(); H3 = null; S.gemalt = null;
    renderNav(authed ? p : null); app.dataset.seite = p.slice(1) || 'willkommen';
    window.scrollTo(0, 0);
    try { await fn(); } catch (e) { app.innerHTML = errView(e); }
  }
  addEventListener('hashchange', render);

  function renderNav(p) {
    document.body.classList.toggle('drin', !!p);
    if (!p) { nav.classList.add('hide'); return; }
    nav.classList.remove('hide');
    const it = (r, ic, l) => `<button data-go="${r}" class="${p === r ? 'on' : ''}" ${p === r ? 'aria-current="page"' : ''}>${ICON[ic]}<span>${l}</span></button>`;
    nav.firstElementChild.innerHTML = `<button class="nav-logo" data-go="/start" aria-label="Start"><img src="assets/img/logo.webp" alt="Mon'Ami"></button>` + it('/start', 'home', 'Start') + it('/praemien', 'gift', 'Prämien') +
      `<button class="qr-btn" data-qr aria-label="Clubkarte zeigen">${ICON.qr}<span>Clubkarte</span></button>` + it('/menu', 'menu', 'Karte') + it('/profil', 'user', 'Profil');
  }
  let zieh = null; document.addEventListener('pointerdown', e => zieh = [e.clientX, e.clientY], true);
  document.addEventListener('click', e => {
    if (zieh && e.detail && Math.hypot(e.clientX - zieh[0], e.clientY - zieh[1]) > 9) return; // Drehen ist kein Tippen
    const g = e.target.closest('[data-go]'); if (g) { e.preventDefault(); go(g.dataset.go); }
    if (e.target.closest('[data-qr]')) showCard();
  });
  document.addEventListener('keydown', e => { if ((e.key === 'Enter' || e.key === ' ') && e.target.matches('div[data-qr]')) { e.preventDefault(); showCard(); } });

  const errView = e => `<div class="leer view"><p class="t2">Keine Verbindung</p><p>${esc(e.message)}</p><button class="btn sec" onclick="location.reload()">Neu laden</button></div>`;
  const header = (title, back) => `<div class="top">${back ? `<button class="icon-btn" data-go="${back}" aria-label="Zurück">${ICON.back}</button>` : `<button class="toplogo" data-go="${S.token ? '/start' : '/'}" aria-label="Start"><img src="assets/img/logo.webp" alt="Mon'Ami"></button>`}<span class="toptitel">${title ? esc(title) : ''}</span><button class="icon-btn" data-go="/info" aria-label="Öffnungszeiten und Anfahrt">${ICON.info}</button></div>`;
  const links = () => { const ig = set('instagram') || 'monamiguetersloh'; return [['Instagram', '@' + ig, 'https://www.instagram.com/' + ig + '/'], ['TikTok', '@monami.guetersloh', 'https://www.tiktok.com/@monami.guetersloh'], ['Facebook', set('facebook') || 'monami.guetersloh', 'https://www.facebook.com/' + (set('facebook') || 'monami.guetersloh') + '/']]; };
  const kanaele = () => `<nav class="kanaele" aria-label="Mon'Ami folgen">${links().map(([n, h, u]) => `<a href="${esc(u)}" target="_blank" rel="noopener"><b>${n}</b><span>${esc(h)}</span></a>`).join('')}</nav>`;
  const GOOGLE_REV = 'https://search.google.com/local/writereview?placeid=ChIJ7QFPGpQlukcR0YKhEkvZakw';

  // ---------- Willkommen ----------
  async function welcome() {
    if (!S.content) await loadContent(); else loadContent();
    app.innerHTML = `<div class="will">
      <section class="will-held"><img class="will-sky" src="assets/img/d/skyline.webp" width="960" height="420" alt=""><div class="will-3d" id="wb">${bild('💨')}</div>
        <div class="will-text"><img class="will-logo" src="assets/img/logo.webp" width="900" height="461" alt="Mon'Ami Hookah Lounge Bar"><h1 class="t1">Der Club für alle, die öfter kommen.</h1>
          <div class="will-k"><button class="btn pri gross" data-go="/join">Mitglied werden</button><button class="btn sec gross" data-go="/login">Anmelden</button></div>
          <p class="klein">Kostenlos, ab 18. <a href="#/menu">Karte ansehen</a></p></div></section>
      <section class="will-was">${[['📍', 'Vorbeikommen', 'Zeig deine Clubkarte. Jeder Besuch bringt Punkte.'], ['🥛', 'Einlösen', 'Softdrink, Shake oder Snackschale gehen dann auf uns.'], ['🌃', 'Drehen', 'Einmal pro Woche ist ein Dreh am Glücksrad frei.']].map(([e, t, x]) => `<div>${bild(e)}<h2 class="t2">${t}</h2><p>${x}</p></div>`).join('')}</section>
      <p class="klein fuss"><a href="datenschutz.html">Datenschutz</a><a href="${esc(set('website') || 'https://monami-gt.de')}/impressum.html" target="_blank" rel="noopener">Impressum</a><a href="#/info">Öffnungszeiten</a></p></div>`;
    stell($('#wb'), 'shisha', { rand: .2, start: .5 });
  }

  // ---------- Registrierung ----------
  function join() {
    const ref = sessionStorage.getItem('ma_ref') || '';
    const max = new Date(); max.setFullYear(max.getFullYear() - 18);
    app.innerHTML = header('', '/') + `<form class="stack view schmal" id="f" novalidate><h1 class="t1">Willkommen im Club</h1>
      ${ref ? `<p class="notiz">Du wurdest eingeladen. Nach deinem ersten Besuch bekommt dein Freund Bonuspunkte.</p>` : ''}
      <label class="field"><span>Vorname</span><input class="inp" name="name" autocomplete="given-name" placeholder="Wie dürfen wir dich nennen?" required></label>
      <label class="field"><span>E-Mail oder Handynummer</span><input class="inp" name="contact" autocomplete="email" inputmode="email" placeholder="name@mail.de oder 0170…" required></label>
      <label class="field"><span>Geburtsdatum</span><input class="inp" type="date" name="birthday" max="${max.toISOString().slice(0, 10)}" required></label>
      <label class="field"><span>Passwort</span><input class="inp" type="password" name="password" autocomplete="new-password" minlength="6" placeholder="Mindestens 6 Zeichen" required></label>
      <label class="field"><span>Einladungscode (optional)</span><input class="inp" name="ref" value="${esc(ref)}" autocapitalize="characters" placeholder="z. B. 7KQ3XZ"></label>
      <label class="check"><input type="checkbox" name="adult" required><span>Ich bin mindestens 18 Jahre alt und akzeptiere die <a href="datenschutz.html" target="_blank">Datenschutzerklärung</a> und <a href="datenschutz.html#teilnahme" target="_blank">Teilnahmebedingungen</a>.</span></label>
      <label class="check"><input type="checkbox" name="marketing"><span>Ich möchte über Events & Aktionen informiert werden (jederzeit abbestellbar).</span></label>
      <div class="err" id="err"></div>
      <button class="btn pri full" type="submit">Konto erstellen</button>
      <p class="center small mut">Zum Start gibt es ${ruleP('signup')} Punkte. Schon dabei? <a href="#/login">Anmelden</a></p></form>`;
    $('#f').onsubmit = e => {
      e.preventDefault(); const f = new FormData(e.target), errEl = $('#err'); errEl.textContent = '';
      if (!f.get('adult')) { errEl.textContent = 'Bitte bestätige, dass du mindestens 18 bist.'; return; }
      busy(e.submitter || $('button[type=submit]'), async () => {
        try {
          S.token = await rpc('m_register', { p_name: f.get('name'), p_contact: f.get('contact'), p_birthday: f.get('birthday') || null,
            p_password: f.get('password'), p_ref: f.get('ref') || null, p_marketing: !!f.get('marketing') });
          localStorage.setItem('ma_token', S.token); sessionStorage.removeItem('ma_ref');
          await loadMe(); confetti(); toast(`Willkommen im Club, ${S.me.member.name}`, 'gold'); go('/start');
        } catch (er) { errEl.textContent = er.message; }
      });
    };
  }
  const ruleP = k => (S.content?.rules || []).find(r => r.key === k)?.points || 0;

  // ---------- Login ----------
  function login() {
    app.innerHTML = header('', '/') + `<form class="stack view schmal" id="f"><h1 class="t1">Schön, dass du da bist</h1>
      <label class="field"><span>E-Mail oder Handynummer</span><input class="inp" name="contact" autocomplete="username" required></label>
      <label class="field"><span>Passwort</span><input class="inp" type="password" name="password" autocomplete="current-password" required></label>
      <div class="err" id="err"></div>
      <button class="btn pri full" type="submit">Anmelden</button>
      <p class="center small mut">Passwort vergessen? Sag an der Theke Bescheid, das Team hilft dir.</p>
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
    if (!S.me) await loadMe(); else loadMe(true).then(() => cur() === '/start' && paintHome());
    paintHome(true); radKarte();
  }
  function radKarte() { if (S.token) MA.rad.lade(S.token).then(() => { const el = $('#rad-slot'); if (el && cur() === '/start') { const h = MA.rad.karte(); if (el.dataset.h !== h) { el.dataset.h = h; el.innerHTML = h; MA.rad.maleKarte(); } } }).catch(() => {}); }
  function gluecksrad() {
    const n = lauf; return MA.rad.seite({ app, header, token: () => S.token, hier: () => n === lauf, neu: () => loadMe(true), gutschein: async id => { await loadMe(true); const r = S.me.redemptions.find(x => x.id === id); r && r.status === 'open' ? showRedemption(r) : toast('Dieser Gutschein ist schon eingelöst oder abgelaufen.'); } })
      .then(h => { if (!h) return; if (n !== lauf) h.weg(); else H3 = h; });
  }
  const gruss = () => { const h = new Date().getHours(); return h < 5 ? 'Noch wach' : h < 11 ? 'Guten Morgen' : h < 18 ? 'Hallo' : 'Guten Abend'; };
  const karteVorn = () => { const m = S.me.member, L = levelInfo(m.lifetime_points); return MA.malen.karteVorn({ level: L.i, stufe: L.cur.n, name: m.name, code: m.member_code }); };
  const fach = (em, titel, p, extra = '') => `<span class="fuell ${p >= 1 ? 'voll' : ''} ${extra}" style="--p:${Math.max(0, Math.min(1, p)).toFixed(3)}">${bild(em, titel, 'dunkel')}${bild(em, titel, 'hell')}</span>`;

  function paintHome(neu) {
    if (!S.me) return;
    const stand = JSON.stringify([S.me, S.content.rules, S.content.rewards, S.content.events, S.content.settings]); if (!neu && S.gemalt === stand) return; S.gemalt = stand;
    const m = S.me.member, L = levelInfo(m.lifetime_points), C = S.content;
    const next = C.rewards.filter(r => r.cost > m.points && L.i >= r.min_level).sort((a, b) => a.cost - b.cost)[0];
    const kann = C.rewards.filter(r => r.cost <= m.points && L.i >= r.min_level);
    const open = S.me.redemptions.filter(r => r.status === 'open' && new Date(r.expires_at) > new Date());
    const pend = new Set(S.me.claims.filter(c => c.status === 'pending').map(c => c.rule_key)), alt = $('#kb'), rad = $('#rad-slot');
    app.innerHTML = `<div class="heim ${neu ? 'view' : ''}">
      <section class="heim-karte"><div class="top"><span class="toplogo"><img src="assets/img/logo.webp" alt="Mon'Ami"></span><span class="toptitel"></span><button class="icon-btn" data-go="/info" aria-label="Öffnungszeiten und Anfahrt">${ICON.info}</button></div>
        <img class="heim-sky" src="assets/img/d/skyline.webp" width="960" height="420" alt=""><div id="kbx"></div>
        <button class="btn pri gross" data-qr>${ICON.qr} Clubkarte zeigen</button></section>
      <div class="heim-rest">
      <section class="stand"><p class="gruss">${gruss()}, ${esc(m.name)}</p>
        <p class="punkte"><b id="pts" data-v="${neu ? 0 : m.points}">${m.points.toLocaleString('de-DE')}</b><span>Punkte</span></p>
        <button class="weg" id="lv" aria-label="Level ansehen"><span class="weg-l"><i id="lvlbar" ${neu ? '' : `style="width:${wegPos(m.lifetime_points)}%"`}></i>${MA.LEVELS.map((l, i) => `<em class="${i <= L.i ? 'da' : ''}">${l.e}<small>${l.n}</small></em>`).join('')}</span>
          <span class="weg-t">${L.next ? `Noch ${L.toNext.toLocaleString('de-DE')} Punkte bis ${L.next.n}` : 'Höchstes Level erreicht'}</span></button></section>
      ${open.length ? `<section class="scheine">${open.map(r => `<button class="schein" data-red="${r.id}">${bild('', r.title.replace(/^Glücksrad: /, '')).replace('class="bild em "', 'class="bild em leer"')}<span><b>${esc(r.title)}</b><small>Gültig bis ${fmtDT(r.expires_at)} Uhr</small></span><span class="mini">Zeigen</span></button>`).join('')}</section>` : ''}
      <div id="rad-slot"></div>
      ${set('announcement') ? `<p class="notiz">${esc(set('announcement'))}</p>` : ''}
      <section class="naechste">${next ? `<button data-go="/praemien">${fach(next.emoji, next.title, m.points / next.cost, 'gross')}<span><small>${kann.length ? `${kann.length} Prämie${kann.length > 1 ? 'n' : ''} schon frei. Danach:` : 'Deine nächste Prämie'}</small><span class="t2">${esc(next.title)}</span><span class="mut">Noch ${next.cost - m.points} Punkte</span></span></button>` : `<button data-go="/praemien">${bild('🌃', '')}<span><small>Prämien</small><span class="t2">Du kannst alles einlösen</span><span class="mut">Such dir etwas aus</span></span></button>`}</section>
      <section><h2 class="t2">So sammelst du Punkte</h2><ul class="regeln">${C.rules.filter(r => r.mode !== 'auto' || r.key === 'referral').map(r => { const knopf = r.mode === 'claim' || r.key === 'referral', p = pend.has(r.key);
        return `<li><${knopf ? 'button' : 'div'} ${r.mode === 'claim' ? `data-claim="${esc(r.key)}"` : ''} ${r.key === 'referral' ? 'data-invite' : ''}>${bild(r.emoji, r.title)}<span><b>${esc(r.title)}</b><small>${esc(r.description)}</small></span><em>${p ? 'Wird geprüft' : '+' + r.points}</em></${knopf ? 'button' : 'div'}></li>`; }).join('')}</ul></section>
      ${C.events.length ? `<section><h2 class="t2">Bei uns los</h2><ul class="regeln">${C.events.map(ev => `<li><div>${bild(ev.emoji, ev.title)}<span><b>${esc(ev.title)}</b><small>${esc(ev.description)}</small><small class="zeit">${esc(ev.when_text || fmtDT(ev.starts_at))}</small></span>${ev.bonus_points ? `<em>+${ev.bonus_points}</em>` : ''}</div></li>`).join('')}</ul></section>` : ''}
      <section><h2 class="t2">Mon'Ami folgen</h2>${kanaele()}</section>
      <div id="wpromo"></div>
      ${!localStorage.getItem('ma_a2hs') && !matchMedia('(display-mode: standalone)').matches ? `<p class="notiz reihe" id="a2hs"><span>Leg den Club auf deinen Homescreen, dann hast du die Karte sofort zur Hand.</span><button class="mini" id="a2hsb">So geht's${ICON.next}</button></p>` : ''}
      </div></div>`;
    const x = $('#kbx');
    if (alt && !neu) x.replaceWith(alt); else { x.outerHTML = '<div class="kartenbuehne" id="kb" data-qr role="button" tabindex="0" aria-label="Clubkarte zeigen"></div>'; karteAuf($('#kb')); }
    if (rad && !neu) $('#rad-slot').replaceWith(rad);
    countUp($('#pts'), m.points);
    if (neu) requestAnimationFrame(() => setTimeout(() => { const b = $('#lvlbar'); if (b) b.style.width = wegPos(m.lifetime_points) + '%'; }, 80));
    $('#lv').onclick = levels;
    $$('[data-claim]').forEach(b => b.onclick = () => claim(b.dataset.claim));
    $$('[data-invite]').forEach(b => b.onclick = invite);
    $$('[data-red]').forEach(b => b.onclick = () => showRedemption(S.me.redemptions.find(r => r.id == b.dataset.red)));
    const a = $('#a2hsb'); if (a) a.onclick = installHelp;
    if (!localStorage.getItem('ma_wallet')) walletOn().then(on => { const w = $('#wpromo'); if (!on || !w || w.firstChild) return; w.innerHTML = '<h2 class="t2">Clubkarte in die Wallet</h2><p class="mut">Die Punkte aktualisieren sich von selbst.</p><div id="wal2" class="stack-s"></div>'; walletButtons($('#wal2')); });
  }
  const wegPos = lp => { const L = levelInfo(lp); return Math.min(100, (L.i + (L.next ? L.pct / 100 : 0)) / (MA.LEVELS.length - 1) * 100); };
  async function karteAuf(el) {
    const n = lauf, v = await karteVorn(); if (n !== lauf || !el.isConnected) return; v.vorn.className = 'karte2d'; const k2 = document.createElement('canvas'); k2.width = v.vorn.width; k2.height = v.vorn.height; k2.getContext('2d').drawImage(v.vorn, 0, 0); k2.className = 'karte2d'; el.appendChild(k2);
    const hinten = await MA.malen.karteHinten({ code: S.me.member.member_code }); if (n !== lauf) return;
    stell(el, 'karte', { ...v, hinten, level: levelInfo(S.me.member.lifetime_points).i, rand: .16 });
  }
  const levels = () => { const L = levelInfo(S.me.member.lifetime_points); sheet(`<div class="stack"><h2 class="t1">Level</h2><p class="mut">Es zählen alle Punkte, die du je gesammelt hast. Einlösen senkt dein Level nicht.</p>
    <ul class="zeilen lvz">${MA.LEVELS.map((l, i) => `<li class="${i === L.i ? 'ich' : ''}">${l.e}<span>${l.n}<small>ab ${l.min.toLocaleString('de-DE')} Punkten</small></span>${i === L.i ? '<small>Dein Level</small>' : ''}</li>`).join('')}</ul><button class="btn sec full" data-close>Schließen</button></div>`); };

  function installHelp() {
    const ios = /iphone|ipad|ipod/i.test(navigator.userAgent);
    sheet(`<div class="stack"><h2 class="t1">Auf den Homescreen</h2>
      ${ios ? `<ol class="mut" style="padding-left:20px;line-height:1.8"><li>Tippe unten in Safari auf <b>Teilen</b> (Quadrat mit Pfeil)</li><li>Wähle <b>„Zum Home-Bildschirm"</b></li><li>Tippe auf <b>Hinzufügen</b></li></ol>`
        : `<ol class="mut" style="padding-left:20px;line-height:1.8"><li>Tippe oben rechts auf <b>⋮</b></li><li>Wähle <b>„App installieren"</b> oder <b>„Zum Startbildschirm"</b></li><li>Bestätigen</li></ol>`}
      <button class="btn pri full" data-close>Verstanden</button></div>`, { onClose: () => { localStorage.setItem('ma_a2hs', 1); $('#a2hs')?.remove(); } });
  }

  // ---------- Clubkarte zeigen ----------
  async function showCard() {
    if (!S.me) return go('/login'); if (S.zeigZu) return;
    const m = S.me.member, L = levelInfo(m.lifetime_points), el = document.createElement('div'); el.className = 'zeig'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true'); el.setAttribute('aria-label', 'Clubkarte');
    el.innerHTML = `<button class="icon-btn zeig-x" aria-label="Schließen">${ICON.close}</button><div class="zeig-b"><div class="zeig-3d" id="z3"></div><div class="zeig-qr"><div class="qr">${qrSVG(m.member_code)}</div><b>${esc(m.member_code)}</b></div></div>
      <div class="zeig-t"><p><b>${m.points.toLocaleString('de-DE')}</b> Punkte${L.cur.e}${L.cur.n}</p><p class="klein">Zeig den Code dem Team. Deine Punkte sind sofort da.</p><div id="wal" class="stack-s"></div></div>`;
    document.body.appendChild(el); document.body.style.overflow = 'hidden'; requestAnimationFrame(() => el.classList.add('an'));
    let wake, h, zu = false; poll(4000); walletButtons(el.querySelector('#wal')); navigator.wakeLock?.request('screen').then(w => zu ? w.release() : wake = w).catch(() => {});
    const taste = e => e.key === 'Escape' && S.zeigZu?.(); addEventListener('keydown', taste); const vorher = document.activeElement; el.querySelector('.zeig-x').focus({ preventScroll: true });
    S.zeigZu = sofort => { if (zu) return; zu = true; S.zeigZu = null; removeEventListener('keydown', taste); el.classList.remove('an'); document.body.style.overflow = ''; poll(15000); try { wake?.release(); } catch {} setTimeout(() => { h?.weg(); el.remove(); }, sofort ? 0 : 340); vorher?.focus?.({ preventScroll: true }); };
    el.querySelector('.zeig-x').onclick = () => S.zeigZu?.();
    if (!MA.kann3d) return el.classList.add('flach');
    const [v, hinten] = await Promise.all([karteVorn(), MA.malen.karteHinten({ code: m.member_code })]); if (zu) return;
    h = await buehne(el.querySelector('#z3'), 'karte', { ...v, hinten, level: L.i, rand: 0, ebene: true }); if (zu) return h?.weg(); if (!h) return el.classList.add('flach');
    h.u.zeige(true); setTimeout(() => vibrate(20), 1300);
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

  // ---------- Prämien: Vitrine ----------
  async function rewards() {
    if (!S.content) await loadContent(); else loadContent();
    if (!S.me) await loadMe();
    const m = S.me.member, L = levelInfo(m.lifetime_points), lv = L.i, st = r => lv < r.min_level ? 2 : m.points >= r.cost ? 0 : 1;
    const liste = [...S.content.rewards].sort((a, b) => st(a) - st(b) || a.cost - b.cost), frei = liste.filter(r => !st(r)).length;
    app.innerHTML = header('') + `<div class="view"><div class="vkopf"><h1 class="t1">Prämien</h1><p class="punkte klein2"><b>${m.points.toLocaleString('de-DE')}</b><span>Punkte</span></p></div>
      <p class="lead">${frei ? `${frei === 1 ? 'Eine Prämie ist' : frei + ' Prämien sind'} für dich frei.` : 'Mit jedem Punkt füllt sich dein nächstes Glas.'}</p>
      <div class="vitrine">${liste.map((r, i) => `<button class="vf s${st(r)}" data-rw="${r.id}" style="--i:${i}">${fach(r.emoji, r.title, lv < r.min_level ? 0 : m.points / r.cost)}<span class="vf-t"><b>${esc(r.title)}</b><small>${st(r) === 2 ? `Ab Level ${MA.LEVELS[r.min_level].n}` : st(r) ? `Noch ${r.cost - m.points}` : `${r.cost} Punkte`}</small></span></button>`).join('')}</div>
      <p class="klein">Eingelöste Prämien gelten 24 Stunden. Nicht übertragbar, keine Barauszahlung, kein Tabak.</p></div>`;
    $$('[data-rw]').forEach(b => b.onclick = () => praemie(S.content.rewards.find(x => x.id === b.dataset.rw)));
  }
  function praemie(r) {
    const m = S.me.member, lv = levelInfo(m.lifetime_points).i, zu = lv < r.min_level, geht = !zu && m.points >= r.cost;
    sheet(`<div class="gewonnen"><div class="gw-b" id="gw">${bild(r.emoji, r.title)}</div><h2 class="t1">${esc(r.title)}</h2><p>${esc(r.description)}</p><p class="lead">${r.cost} Punkte</p>
      ${geht ? `<button class="btn pri full" id="hol">Einlösen</button><p class="klein">Du bekommst einen Code für die Theke. Er gilt 24 Stunden.</p>` : `<p class="notiz">${zu ? `Diese Prämie gibt es ab Level ${MA.LEVELS[r.min_level].n}.` : `Dir fehlen noch ${r.cost - m.points} Punkte.`}</p>`}
      <button class="btn sec full" data-close>${geht ? 'Doch nicht' : 'Schließen'}</button></div>`, { onOpen: (el, close) => {
      const h = buehne(el.querySelector('#gw'), art(r.emoji, r.title) || 'geschenk', { ebene: true }); el.addEventListener('zu', () => h.then(x => x?.weg()), { once: true });
      const k = el.querySelector('#hol'); if (k) k.onclick = () => busy(k, async () => { try { const code = await rpc('m_redeem', { p_token: S.token, p_reward: r.id }); MA.walletSync(S.token); await loadMe(); close(); confetti(); vibrate([30, 50, 30]); rewards(); showRedemption(S.me.redemptions.find(x => x.code === code)); } catch (e) { toast(e.message, 'bad'); } });
    } });
  }

  function showRedemption(r) {
    if (!r) return;
    sheet(`<div class="gewonnen"><div class="billett"><div class="bi-o"><h2 class="t2">${esc(r.title)}</h2><p class="klein">Gültig bis ${fmtDT(r.expires_at)} Uhr</p></div><div class="bi-u"><div class="qr">${qrSVG(r.code)}</div><b class="code">${esc(r.code)}</b></div></div>
      <p>Zeig den Code an der Theke.</p><button class="btn sec full" data-close>Später zeigen</button>
      ${r.cost > 0 ? '<button class="btn ghost full" data-cancel>Stornieren und Punkte zurückholen</button>' : ''}</div>`, {
      onOpen: (el, close) => r.cost > 0 && (el.querySelector('[data-cancel]').onclick = async () => {
        if (!await confirmSheet('Prämie stornieren?', `Du bekommst ${r.cost} Punkte zurück.`, 'Stornieren', true)) return;
        try { await rpc('m_cancel_redemption', { p_token: S.token, p_id: r.id }); MA.walletSync(S.token); close(); await loadMe(); toast('Storniert, deine Punkte sind zurück.', 'ok'); render(); }
        catch (e) { toast(e.message, 'bad'); }
      }),
    });
  }

  // ---------- Claims ----------
  function claim(key) {
    const r = S.content.rules.find(x => x.key === key);
    if (S.me.claims.some(c => c.rule_key === key && c.status === 'pending')) return toast('Deine Anfrage liegt schon beim Team.');
    const ig = set('instagram') || 'monamiguetersloh';
    sheet(`<div class="stack anfrage">${bild(r.emoji, r.title)}<h2 class="t1">${esc(r.title)}</h2><p class="lead">+${r.points} Punkte</p>
      <p class="mut">${esc(r.description)}</p>
      ${key === 'story' ? `<a class="btn sec full" href="https://instagram.com/${esc(ig)}" target="_blank" rel="noopener">Instagram öffnen</a>` : ''}
      ${key === 'review' ? `<a class="btn sec full" href="${esc(set('google_review_url') || GOOGLE_REV)}" target="_blank" rel="noopener">Bei Google bewerten</a>` : ''}
      <label class="field"><span>Dein Instagram-Name / Hinweis fürs Team</span><input class="inp" id="cn" placeholder="${key === 'story' ? '@deinname' : 'Name bei Google'}"></label>
      <button class="btn pri full" id="cs">Anfrage senden</button>
      <p class="tiny mut center">Am schnellsten geht es, wenn du es direkt an der Theke zeigst.</p></div>`, {
      onOpen: (el, close) => el.querySelector('#cs').onclick = e => busy(e.currentTarget, async () => {
        try { await rpc('m_claim', { p_token: S.token, p_rule: key, p_note: el.querySelector('#cn').value }); close(); toast('Gesendet. Das Team schaut es sich an.', 'ok'); await loadMe(); render(); }
        catch (er) { toast(er.message, 'bad'); }
      }),
    });
  }

  function invite() {
    const m = S.me.member, url = location.origin + location.pathname + '?ref=' + m.ref_code;
    const text = `Komm mit in den Mon'Ami Club. Mein Code ist ${m.ref_code}: ${url}`;
    sheet(`<div class="stack anfrage">${bild('🤝')}<h2 class="t1">Freunde einladen</h2>
      <p class="mut">Kommt dein Freund mit deinem Code zum ersten Mal vorbei, bekommst du ${ruleP('referral')} Punkte.</p>
      <p class="code gross">${esc(m.ref_code)}</p>${S.me.friends ? `<p class="klein">Schon eingeladen: ${S.me.friends}</p>` : ''}
      <button class="btn pri full" id="sh">Link teilen</button>
      <a class="btn sec full" href="https://wa.me/?text=${encodeURIComponent(text)}" target="_blank" rel="noopener">Per WhatsApp senden</a></div>`, {
      onOpen: el => el.querySelector('#sh').onclick = async () => {
        try { if (navigator.share) await navigator.share({ title: "Mon'Ami Club", text, url }); else { await navigator.clipboard.writeText(text); toast('Link kopiert', 'ok'); } } catch {}
      },
    });
  }

  // ---------- Karte ----------
  async function menu() {
    if (!S.content) await loadContent(); else loadContent();
    const cats = S.content.menu, n = lauf; let such = false;
    if (!S.menuCat || !cats.find(c => c.id === S.menuCat)) S.menuCat = cats[0]?.id;
    app.innerHTML = header('', S.token ? null : '/') + `<div class="view duo speise">
      <section class="sp-b"><h1 class="t1" id="spt" aria-live="polite"></h1><div class="sp-3d" id="sp3"></div><button class="icon-btn sp-l" aria-label="Vorige Kategorie">${ICON.back}</button><button class="icon-btn sp-r" aria-label="Nächste Kategorie">${ICON.next}</button></section>
      <section class="sp-r2"><div class="sp-leiste"><div class="reiter" id="cats" role="tablist">${cats.map(c => `<button role="tab" data-c="${c.id}">${esc(c.title)}</button>`).join('')}</div><button class="icon-btn" id="sq" aria-label="Suchen">${ICON.search}</button></div>
        <div class="sp-such" hidden><input class="inp" id="q" type="search" enterkeyhint="search" placeholder="Zum Beispiel Mojito oder Toast" aria-label="Karte durchsuchen"></div><div id="items"></div>
        <button class="sp-weiter" id="wt"><span>Weiter zu</span><b></b></button>
        <p class="klein">Alle Preise in Euro inklusive Mehrwertsteuer. Ausschank und Shisha nur ab 18.</p></section></div>`;
    const el = $('#sp3'), box = $('#items'); let h = null, akt = null;
    const pos = i => { const d = i.price.match(/^\s*([\d.,]+)\s*€\s*\/\s*([\d.,]+)\s*€\s*$/), g = (i.size || '').split('/').map(x => x.trim()); return `<li><span><b>${esc(i.name)}</b>${i.description ? `<small>${esc(i.description.replace(/,(?=\S)/g, ', '))}</small>` : ''}</span><span class="pr">${d ? `<em>${d[1]} €<small>${esc(g[0] || '4 cl')}</small></em><em>${d[2]} €<small>${esc(g[1] || 'Flasche')}</small></em>` : `<em>${esc(i.price)}${i.size ? `<small>${esc(i.size)}</small>` : ''}</em>`}</span></li>`; };
    const block = (c, t) => `<div class="sp-g">${t ? `<h2 class="t2">${esc(c.title)}</h2>` : ''}${c.note ? `<p class="lead">${esc(c.note)}</p>` : ''}<ul class="pos">${c.items.map(pos).join('')}</ul></div>`;
    function wahl(id, erst) {
      const c = cats.find(x => x.id === id); if (!c || (akt === id && !erst)) return; akt = S.menuCat = id; $('#spt').textContent = c.title; { const w = c.title.split(' '); $('#spt').style.setProperty('--n', Math.max(...w.map(x => x.length), w.length > 1 ? 12 : 9)); } box.innerHTML = block(c); { const w = cats[(cats.indexOf(c) + 1) % cats.length]; $('#wt').lastElementChild.textContent = w.title; $('#wt').hidden = cats.length < 2; } box.classList.remove('neu'); void box.offsetWidth; box.classList.add('neu');
      $$('#cats button').forEach(b => { const an = b.dataset.c === id; b.classList.toggle('on', an); b.setAttribute('aria-selected', an); if (an) { const l = b.parentElement; l.scrollTo({ left: b.offsetLeft - l.clientWidth / 2 + b.offsetWidth / 2, behavior: erst ? 'auto' : 'smooth' }); } });
      const a = art(c.emoji, c.title) || 'cocktail'; el.innerHTML = bild(c.emoji, c.title); h?.weg(); h = null; buehne(el, a, { rand: .14, start: .4 }).then(x => { if (!x) return; if (n !== lauf || akt !== id) return x.weg(); h = H3 = x; const i = cats.indexOf(c); waerme(cats.map((_, k) => cats[(i + (k % 2 ? (k + 1) / 2 : -k / 2) + cats.length) % cats.length]).map(y => art(y.emoji, y.title)).filter(Boolean)); });
      if (!erst) { const s = $('.speise').getBoundingClientRect().top + scrollY - 90; if (scrollY > s) scrollTo({ top: s, behavior: 'smooth' }); }
    }
    const schritt = d => { const i = cats.findIndex(c => c.id === akt); wahl(cats[(i + d + cats.length) % cats.length].id); };
    $('.sp-l').onclick = () => schritt(-1); $('.sp-r').onclick = $('#wt').onclick = () => schritt(1);
    // Liste wischen wechselt die Kategorie
    { let a = null; const r = $('.sp-r2'); r.addEventListener('touchstart', e => { a = such || e.touches.length > 1 || e.target.closest('.reiter') ? null : [e.touches[0].clientX, e.touches[0].clientY]; }, { passive: true }); r.addEventListener('touchend', e => { if (!a) return; const t = e.changedTouches[0], x = t.clientX - a[0], y = t.clientY - a[1]; a = null; if (Math.abs(x) > 70 && Math.abs(x) > Math.abs(y) * 2.2) schritt(x < 0 ? 1 : -1); }, { passive: true }); }
    $$('#cats button').forEach(b => b.onclick = () => { if (such) $('#sq').click(); wahl(b.dataset.c); });
    $('#sq').onclick = () => { such = !such; const w = $('.sp-such'), q = $('#q'); w.hidden = !such; $('#wt').hidden = such; $('#sq').innerHTML = such ? ICON.close : ICON.search; $('#sq').setAttribute('aria-label', such ? 'Suche schließen' : 'Suchen'); if (such) q.focus(); else { q.value = ''; box.innerHTML = block(cats.find(c => c.id === akt)); } };
    $('#q').oninput = e => { const q = e.target.value.trim().toLowerCase(); if (!q) return box.innerHTML = block(cats.find(c => c.id === akt)); const l = cats.map(c => ({ ...c, note: '', items: c.items.filter(i => (i.name + ' ' + i.description).toLowerCase().includes(q)) })).filter(c => c.items.length); box.innerHTML = l.map(c => block(c, true)).join('') || '<div class="leer"><p>Dazu steht nichts auf der Karte. Frag uns einfach.</p></div>'; };
    if (cats.length) wahl(S.menuCat, true);
  }

  // ---------- Profil ----------
  async function profile() {
    if (!S.me) await loadMe();
    const m = S.me.member, L = levelInfo(m.lifetime_points);
    const z = (ic, t, a = '', r = '') => `<li><button ${a}>${ICON[ic]}<span>${t}</span>${r ? `<small>${r}</small>` : ''}${ICON.next}</button></li>`;
    app.innerHTML = header('') + `<div class="view schmal"><div class="pkopf"><span class="ab l${L.i}">${esc((m.name[0] || '?').toUpperCase())}</span><div><h1 class="t1">${esc(m.name)}</h1><p class="mut">${esc(m.contact)}</p></div></div>
      <dl class="werte"><div><dt>Level</dt><dd>${L.cur.n}</dd></div><div><dt>Besuche</dt><dd>${m.visits}</dd></div><div><dt>Punkte gesamt</dt><dd>${m.lifetime_points.toLocaleString('de-DE')}</dd></div></dl>
      <ul class="menueliste">${z('wheel', 'Glücksrad', 'data-go="/gluecksrad"')}${z('list', 'Punkteverlauf', 'data-go="/verlauf"')}${z('users', 'Freunde einladen', 'id="inv"', '+' + ruleP('referral'))}${z('medal', 'Level', 'id="lv"')}${z('clock', 'Öffnungszeiten und Anfahrt', 'data-go="/info"')}</ul>
      <ul class="menueliste">${z('edit', 'Name und Benachrichtigungen', 'id="ed"')}${z('key', 'Passwort ändern', 'id="pw"')}<li><a href="datenschutz.html">${ICON.shield}<span>Datenschutz und Teilnahmebedingungen</span>${ICON.next}</a></li>${z('out', 'Abmelden', 'id="out"')}</ul>
      <button class="btn ghost full" id="del">Konto löschen</button><p class="klein center">Dabei seit ${fmtDate(m.created_at)}. Umgesetzt von IY AGENCY.</p></div>`;
    $('#inv').onclick = invite;
    $('#lv').onclick = levels;
    $('#ed').onclick = () => sheet(`<div class="stack"><h2 class="t1">Profil bearbeiten</h2>
      <label class="field"><span>Vorname</span><input class="inp" id="nm" value="${esc(m.name)}"></label>
      <label class="row between card tight"><span class="small">Infos zu Events und Aktionen</span><input type="checkbox" class="switch" id="mk" ${m.marketing_ok ? 'checked' : ''}></label>
      <button class="btn pri full" id="sv">Speichern</button></div>`, {
      onOpen: (el, close) => el.querySelector('#sv').onclick = e => busy(e.currentTarget, async () => {
        try { await rpc('m_update', { p_token: S.token, p_name: el.querySelector('#nm').value, p_marketing: el.querySelector('#mk').checked }); close(); await loadMe(); toast('Gespeichert', 'ok'); profile(); }
        catch (er) { toast(er.message, 'bad'); }
      }),
    });
    $('#pw').onclick = () => sheet(`<div class="stack"><h2 class="t1">Passwort ändern</h2>
      <input class="inp" type="password" id="o" placeholder="Aktuelles Passwort" autocomplete="current-password">
      <input class="inp" type="password" id="n" placeholder="Neues Passwort (min. 6 Zeichen)" autocomplete="new-password">
      <button class="btn pri full" id="sv">Ändern</button></div>`, {
      onOpen: (el, close) => el.querySelector('#sv').onclick = e => busy(e.currentTarget, async () => {
        try { await rpc('m_change_password', { p_token: S.token, p_old: el.querySelector('#o').value, p_new: el.querySelector('#n').value }); close(); toast('Passwort geändert', 'ok'); }
        catch (er) { toast(er.message, 'bad'); }
      }),
    });
    $('#out').onclick = async () => { try { await rpc('m_logout', { p_token: S.token }); } catch {} logoutLocal(); go('/'); };
    $('#del').onclick = () => sheet(`<div class="stack"><h2 class="t1">Konto endgültig löschen?</h2>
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
    app.innerHTML = header('', '/profil') + `<div class="view schmal"><h1 class="t1">Punkteverlauf</h1>${h.length ? `<ul class="zeilen">${h.map(x => `<li><span>${esc(x.title)}<small>${ago(x.created_at)}${x.note ? ', ' + esc(x.note) : ''}</small></span><b class="${x.points > 0 ? 'plus' : ''}">${x.points > 0 ? '+' : ''}${x.points}</b></li>`).join('')}</ul>` : '<p class="lead">Noch keine Punkte. Beim nächsten Besuch geht es los.</p>'}</div>`;
  }

  async function info() {
    if (!S.content) await loadContent(); else loadContent();
    const tel = set('phone'), web = (set('website') || 'https://monami-gt.de').replace(/\/$/, '');
    app.innerHTML = header('', S.token ? '/start' : '/') + `<div class="view schmal ort"><img class="ort-sky" src="assets/img/d/skyline.webp" width="960" height="420" alt=""><h1 class="t1">Eickhoffstraße 46</h1><p class="lead">33330 Gütersloh</p>
      <div class="reihe"><a class="btn pri" href="${esc(set('maps_url'))}" target="_blank" rel="noopener">${ICON.pin}Route</a>${tel ? `<a class="btn sec" href="tel:${esc(tel.replace(/[^+\d]/g, ''))}">${ICON.phone}Anrufen</a>` : ''}</div>
      <h2 class="t2">Geöffnet</h2><ul class="zeilen">${set('hours').split(' · ').map(t => { const k = t.match(/^(\S+)\s+(.*)$/); return k ? `<li><span>${esc(k[1].replace('So–Do', 'Sonntag bis Donnerstag').replace('Fr–Sa', 'Freitag und Samstag'))}</span><b>${esc(k[2])} Uhr</b></li>` : `<li><span>${esc(t)}</span></li>`; }).join('')}</ul>
      <h2 class="t2">Wie war's?</h2><p class="mut">Deine ehrliche Meinung hilft uns und anderen Gästen.</p><a class="btn sec" href="${esc(set('google_review_url') || GOOGLE_REV)}" target="_blank" rel="noopener">${ICON.star}Bei Google bewerten</a>
      <h2 class="t2">Mon'Ami folgen</h2>${kanaele()}
      <p class="klein fuss"><a href="${esc(web)}" target="_blank" rel="noopener">Website</a><a href="datenschutz.html">Datenschutz</a><a href="${esc(web)}/impressum.html" target="_blank" rel="noopener">Impressum</a></p></div>`;
  }

  // ---------- Live-Aktualisierung ----------
  let timer;
  function poll(ms) { clearInterval(timer); timer = setInterval(() => { if (S.token && !document.hidden) loadMe(true).then(() => { if (cur() === '/start') { paintHome(); radKarte(); } }); }, ms); }
  document.addEventListener('visibilitychange', () => { if (!document.hidden && S.token) loadMe(true).then(() => cur() === '/start' && paintHome()); });
  poll(15000);
  render();
})();
