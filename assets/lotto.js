/* Mon'Ami Lotto – Kunden-Seite, Ziehungs-Show, Admin-Bereich (nutzt MA aus core.js) */
MA.lotto = (() => {
  const { rpc, $, $$, esc, toast, sheet, confirmSheet, busy, fmtDT, fmtDate, confetti, vibrate } = MA;
  const L = { d: null, skew: 0, picks: [], edit: false, playing: false };
  const REDUCED = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const WD = ['Montag', 'Dienstag', 'Mittwoch', 'Donnerstag', 'Freitag', 'Samstag', 'Sonntag'];

  // ---------- Helfer ----------
  const C = (n, k) => { let r = 1; for (let i = 1; i <= k; i++) r = r * (n - k + i) / i; return Math.round(r); };
  const prob = (k, n, h) => C(k, h) * C(n - k, k - h) / C(n, k);
  const oneIn = p => { const x = 1 / p; return '1 : ' + (x < 10 ? x.toLocaleString('de-DE', { maximumFractionDigits: 1 }) : Math.round(x).toLocaleString('de-DE')); };
  const ball = (n, cls = '') => `<span class="lb c${n % 4} ${cls}"><b>${n}</b></span>`;
  const sorted = a => [...a].sort((x, y) => x - y);
  const prizeText = p => !p ? '' : p.kind === 'points' ? `${p.points} Punkte` : p.title;
  function use(d) { L.d = d; L.skew = new Date(d.now) - Date.now(); return d; }
  const left = at => Math.max(0, new Date(at) - Date.now() - L.skew);
  function cdText(ms) {
    const s = Math.floor(ms / 1000), d = Math.floor(s / 86400), p = x => String(x).padStart(2, '0');
    return (d ? d + (d === 1 ? ' Tag ' : ' Tage ') : '') + `${p(Math.floor(s / 3600) % 24)}:${p(Math.floor(s / 60) % 60)}:${p(s % 60)}`;
  }
  setInterval(() => $$('[data-cd]').forEach(e => { const l = left(e.dataset.cd); e.textContent = l ? cdText(l) : 'Gleich geht’s los'; }), 500);
  const cd = at => `<span data-cd="${at}">${left(at) ? cdText(left(at)) : 'Gleich geht’s los'}</span>`;
  const when = at => new Date(at).toLocaleString('de-DE', { weekday: 'long', day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }) + ' Uhr';
  const seenKey = 'ma_lotto_seen';
  const unseen = d => d?.last && d.my_last && +(localStorage.getItem(seenKey) || 0) < d.last.id;

  // ---------- Ton (WebAudio, keine Dateien) ----------
  const snd = (() => {
    let c, roll;
    const on = () => { try { c = c || new (window.AudioContext || window.webkitAudioContext)(); if (c.state === 'suspended') c.resume(); } catch {} return !!c; };
    const tone = (f, t, len, vol = .18, type = 'sine') => { if (!c || c.state !== 'running') return; const o = c.createOscillator(), g = c.createGain(), a = c.currentTime + t; o.type = type; o.frequency.value = f;
      g.gain.setValueAtTime(0, a); g.gain.linearRampToValueAtTime(vol, a + .012); g.gain.exponentialRampToValueAtTime(.0008, a + len); o.connect(g).connect(c.destination); o.start(a); o.stop(a + len + .05); };
    return { on, get ready() { return c?.state === 'running'; },
      roll() { if (!c || c.state !== 'running' || roll) return; const b = c.createBuffer(1, c.sampleRate * 2, c.sampleRate), x = b.getChannelData(0);
        for (let i = 0; i < x.length; i++) x[i] = (Math.random() * 2 - 1) * .12 + (Math.random() < .0011 ? (Math.random() - .5) * 2 : 0);
        const s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(); s.buffer = b; s.loop = true; f.type = 'bandpass'; f.frequency.value = 900; f.Q.value = .6; g.gain.setValueAtTime(0, c.currentTime); g.gain.linearRampToValueAtTime(.3, c.currentTime + 1); s.connect(f).connect(g).connect(c.destination); s.start(); roll = { s, g }; },
      stop() { if (!roll) return; const { s, g } = roll; roll = null; g.gain.cancelScheduledValues(c.currentTime); g.gain.setTargetAtTime(0, c.currentTime, .25); s.stop(c.currentTime + 1.5); },
      ding(i) { tone(523 * Math.pow(1.122, i), 0, .9); tone(1046 * Math.pow(1.122, i), .02, .7, .07); },
      hit(i) { [0, .08, .16].forEach((t, k) => tone([784, 988, 1175][k] * Math.pow(1.06, i), t, .8, .16, 'triangle')); },
      win() { [523, 659, 784, 1046, 1318].forEach((f, i) => { tone(f, i * .12, 1.3, .16, 'triangle'); tone(f / 2, i * .12, 1.3, .1); }); } };
  })();

  // ---------- 3D-Bühne (three.js, wird erst bei Bedarf geladen) ----------
  let mod;
  async function stage(canvas, n, low) {
    if (REDUCED) return null;
    try { mod = mod || await import('./vendor/lotto3d.js?v=6'); await document.fonts?.load('800 88px Inter').catch(() => {}); return mod.createStage(canvas, { n, low }); }
    catch (e) { mod = null; return null; }
  }
  // Ziehung abspielen; ohne WebGL laufen die Kugeln einfach nacheinander ein
  async function perform(st, draw, { onBall, onPick, speed = 1, alive = () => true }) {
    snd.roll();
    const hit = (i, n) => { if (!alive()) return; onBall(i, n); };
    try {
      if (st) return await st.play(draw.numbers, { k: draw.n, speed, onPick, onBall: hit });
      for (let i = 0; i < draw.numbers.length; i++) { await new Promise(s => setTimeout(s, REDUCED ? 500 : 1300)); if (!alive()) return false; hit(i, draw.numbers[i]); }
      return true;
    } finally { snd.stop(); }
  }

  function bigConfetti() {
    if (REDUCED || !window.confettiLib) return; const o = { colors: ['#d2b177', '#e9d3a6', '#ffffff', '#9c7f4b'], zIndex: 200 };
    [0, 350, 700, 1100].forEach((t, i) => setTimeout(() => { window.confettiLib({ ...o, particleCount: 90, spread: 80, angle: 60, origin: { x: 0, y: .75 }, startVelocity: 55 }); window.confettiLib({ ...o, particleCount: 90, spread: 80, angle: 120, origin: { x: 1, y: .75 }, startVelocity: 55 }); if (i === 3) window.confettiLib({ ...o, particleCount: 160, spread: 130, origin: { y: .4 } }); }, t));
  }

  // ---------- Show auf dem Handy ----------
  async function show(draw, mine, onDone) {
    if (L.playing) return; L.playing = true; snd.on();
    const el = document.createElement('div'); el.className = 'lshow'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-label', 'Ziehung');
    el.innerHTML = `<div class="lshow-top"><div><div class="title" style="font-size:26px">Ziehung Nr. ${draw.id}</div><div class="small mut">${fmtDT(draw.drawn_at)} Uhr</div></div><button class="btn sm sec" data-skip>Überspringen</button></div>
      <canvas></canvas><div class="lslots">${draw.numbers.map(() => '<span class="lb slot"></span>').join('')}</div>
      <div class="lmine">${mine ? `<div class="tiny mut">Dein Tipp</div><div class="lrow">${sorted(mine.numbers).map(n => ball(n, 'sm') .replace('<span', `<span data-n="${n}"`)).join('')}</div>` : '<div class="small mut">Bei dieser Ziehung hast du nicht getippt.</div>'}</div><div class="lres" aria-live="polite"></div>`;
    document.body.appendChild(el); document.body.style.overflow = 'hidden'; requestAnimationFrame(() => el.classList.add('show'));
    let open = true, skipped = false, st = null, hits = 0, finished = false;
    const reveal = (i, n, quiet) => { const s = el.querySelectorAll('.lslots .lb')[i]; if (!s || s.dataset.done) return; s.dataset.done = 1; s.outerHTML = ball(n, 'pop').replace('<span', '<span data-done="1"');
      const m = el.querySelector(`.lmine [data-n="${n}"]`); if (m) { hits++; m.classList.add('hit'); if (!quiet) { snd.hit(hits); vibrate([30, 30, 60]); } } else if (!quiet) { snd.ding(i); vibrate(20); } };
    const close = () => { open = false; L.playing = false; st?.dispose(); snd.stop(); el.classList.remove('show'); document.body.style.overflow = ''; setTimeout(() => el.remove(), 300); onDone && onDone(); };
    const finish = () => {
      if (finished || !open) return; finished = true; draw.numbers.forEach((n, i) => reveal(i, n, true)); localStorage.setItem(seenKey, Math.max(draw.id, +(localStorage.getItem(seenKey) || 0)));
      el.querySelector('[data-skip]').remove(); el.classList.add('done');
      const won = mine?.prize, jp = mine && mine.hits === draw.k;
      el.querySelector('.lres').innerHTML = !mine ? `<button class="btn pri full" data-x>Jetzt für die nächste Ziehung tippen</button>`
        : won ? `<div class="title gold pop" style="font-size:${jp ? 58 : 46}px">${jp ? 'JACKPOT!' : 'GEWONNEN!'}</div><p style="margin:4px 0 14px"><b>${mine.hits} Richtige</b> · ${esc(won)}</p><p class="small mut" style="margin:0 0 14px">${mine.redemption_id ? 'Dein Gutschein liegt auf der Startseite bereit. Zeig den Code an der Theke.' : 'Die Punkte sind schon auf deinem Konto.'}</p><button class="btn pri full" data-x>Super</button>`
        : `<div class="title pop" style="font-size:36px">${mine.hits} ${mine.hits === 1 ? 'Richtige' : 'Richtige'}</div><p class="mut" style="margin:4px 0 14px">Diesmal kein Gewinn. Die nächste Ziehung ist schon offen.</p><button class="btn pri full" data-x>Weiter</button>`;
      el.querySelector('[data-x]').onclick = close;
      if (won) { snd.win(); vibrate([60, 60, 60, 60, 200]); jp ? bigConfetti() : confetti(); }
    };
    el.querySelector('[data-skip]').onclick = () => { skipped = true; st?.idle(.25); snd.stop(); finish(); };
    st = await stage(el.querySelector('canvas'), draw.n, true); if (!st) el.classList.add('flat');
    if (!open) return st?.dispose();
    if (!skipped) { await perform(st, draw, { onBall: reveal, alive: () => open && !skipped }); setTimeout(finish, 500); }
  }

  // ---------- Startseiten-Karte ----------
  async function load(token) { return use(await rpc('m_lotto', { p_token: token })); }
  function homeCard() {
    const d = L.d; if (!d?.enabled || !d.open) return '';
    const u = unseen(d);
    return `<button class="lcard" data-go="/lotto"><div class="lcard-b" aria-hidden="true">${[7, 12, 21].map(n => ball(n)).join('')}</div>
      <div class="title">${esc(d.title)}</div><div class="lcard-j"><span class="small mut">Jackpot</span> <b>${d.open.jackpot} €</b> <span class="small mut">Gutschein</span></div>
      <div class="row between" style="margin-top:12px"><span class="chip ${u ? 'gold' : ''}">${u ? '🔔 Dein Ergebnis ist da' : cd(d.open.draw_at)}</span><span class="btn sm pri">${u ? 'Ansehen' : d.my_tip ? 'Mein Tipp ✓' : 'Gratis tippen'}</span></div></button>`;
  }

  // ---------- Kunden-Seite ----------
  function page({ app, header, token, refresh, isHere, openVoucher }) {
    let timer; const tok = token();
    const stop = () => clearInterval(timer);
    const after = async () => { await refresh(); if (isHere()) { try { use(await rpc('m_lotto', { p_token: tok })); } catch {} L.edit = false; L.picks = []; paint(); } };
    async function check() {
      if (!isHere() || token() !== tok) return stop(); if (document.hidden || L.playing) return;
      const prev = L.d?.last?.id || 0, o = L.d?.open; let d; try { d = await rpc('m_lotto', { p_token: tok }); } catch { return; }
      if (!isHere() || L.playing) return; use(d);
      if ((d.last?.id || 0) > prev) { MA.closeSheets(); paint(); if (d.my_last) show(d.last, d.my_last, after); return; }
      if (!d.open !== !o || (d.open && (d.open.draw_at !== o.draw_at || d.open.jackpot !== o.jackpot || d.open.k !== o.k || d.open.n !== o.n)) || (d.open && !left(d.open.draw_at))) { if (o && d.open && (d.open.k !== o.k || d.open.n !== o.n)) L.picks = []; paint(); }
    }
    function paint() {
      const d = L.d, o = d.open, ls = d.last;
      if (!d.enabled || !o) { app.innerHTML = header('Lotto', '/start') + `<div class="empty view"><div class="e">🎱</div>Gerade läuft keine Ziehung. Schau bald wieder rein.</div>`; return; }
      const closed = !left(o.draw_at), form = !closed && (!d.my_tip || L.edit), K = o.k;
      app.innerHTML = header(d.title, '/start') + `<div class="view stack-l">
        <section class="ljack"><div class="small mut">Jackpot · Mon'Ami Gutschein</div><div class="ljack-v">${o.jackpot} €</div>
          <div class="small">Ziehung ${esc(when(o.draw_at))}</div><div class="lcd">${cd(o.draw_at)}</div><span class="chip gold">Gratis · ${K} aus ${o.n}</span></section>
        ${unseen(d) ? `<button class="btn pri full" data-play>🔔 Dein Ergebnis von Ziehung Nr. ${ls.id} ansehen</button>` : ''}
        ${closed ? `<section class="card center"><div class="title" style="font-size:28px">Tippabgabe geschlossen</div><p class="mut" style="margin:6px 0 0">${d.auto ? 'Die Kugeln rollen jeden Moment.' : 'Das Team startet die Ziehung gleich.'} Lass die Seite offen, dann siehst du sie live.</p>${d.my_tip ? `<div class="lrow" style="margin-top:14px">${d.my_tip.map(n => ball(n)).join('')}</div>` : ''}</section>`
        : form ? `<section class="card"><div class="row between"><h2 class="h2">Wähle ${K} Zahlen</h2><b class="gold" id="cnt"></b></div>
          <div class="lgrid" style="--c:${o.n > 30 ? 7 : 5}">${Array.from({ length: o.n }, (_, i) => `<button type="button" data-p="${i + 1}" aria-pressed="false">${i + 1}</button>`).join('')}</div>
          <div class="row" style="margin-top:14px"><button class="btn sec grow" id="quick">🎲 Glückstipp</button><button class="btn sec" id="clr" aria-label="Auswahl löschen">Löschen</button></div>
          <button class="btn pri full" id="send" style="margin-top:10px">Tipp abgeben</button>${L.edit ? '<button class="btn ghost full" id="keep">Alten Tipp behalten</button>' : ''}</section>`
        : `<section class="lticket"><div class="row between"><div class="title" style="font-size:26px">Dein Tipp</div><span class="chip ok">✓ Dabei</span></div><div class="small mut">Ziehung Nr. ${o.id}</div>
          <div class="lrow" style="margin:18px 0">${d.my_tip.map(n => ball(n, 'big')).join('')}</div><div class="lcut"></div><button class="btn sec full" id="edit">Zahlen ändern</button><p class="tiny mut center" style="margin:10px 0 0">Änderbar bis zur Ziehung.</p></section>`}
        <section><div class="section-t" style="margin-top:0"><h3>Das kannst du gewinnen</h3></div><div class="list">${Array.from({ length: K }, (_, i) => K - i).filter(h => h === K || o.prizes[h]).map(h => `<div class="li"><div class="lhit">${h}</div><div class="grow"><div class="t">${h === K ? `Jackpot: ${o.jackpot} € Gutschein` : esc(prizeText(o.prizes[h]))}</div><div class="s">${h} Richtige · Chance ${oneIn(prob(K, o.n, h))}</div></div></div>`).join('')}</div>
          <p class="tiny mut">Wird der Jackpot nicht geknackt, kann er zur nächsten Ziehung steigen. Mehrere Gewinner teilen ihn.</p></section>
        ${ls ? `<section><div class="section-t" style="margin-top:0"><h3>Letzte Ziehung</h3><button class="small gold" data-play>▶ Ansehen</button></div><div class="card"><div class="small mut">Nr. ${ls.id} · ${fmtDT(ls.drawn_at)} Uhr</div>${unseen(d) ? '<p class="small" style="margin:8px 0 0">Tippe auf „Ansehen“, dann rollen die Kugeln.</p>' : `<div class="lrow" style="margin:12px 0 0">${sorted(ls.numbers).map(n => ball(n, d.my_last?.numbers.includes(n) ? 'hit' : '')).join('')}</div>${d.my_last ? `<p class="small" style="margin:12px 0 0"><b>${d.my_last.hits} Richtige</b>${d.my_last.prize ? ` · <span class="gold">${esc(d.my_last.prize)}</span>` : ' · kein Gewinn'}</p>` : ''}${d.my_last?.redemption_id ? '<button class="btn sm pri" id="vch" style="margin-top:10px">Gutschein zeigen</button>' : ''}`}</div></section>` : ''}
        ${d.history.filter(h => h.mine && h.id !== ls?.id).length ? `<section><div class="section-t" style="margin-top:0"><h3>Deine letzten Tipps</h3></div><div class="list">${d.history.filter(h => h.mine && h.id !== ls?.id).map(h => `<div class="li"><div class="grow"><div class="s">Nr. ${h.id} · ${fmtDate(h.drawn_at)}</div><div class="lrow l">${h.mine.map(n => ball(n, 'xs ' + (h.numbers.includes(n) ? 'hit' : 'off'))).join('')}</div></div><div class="small ${h.prize ? 'gold' : 'mut'}" style="text-align:right">${h.prize ? esc(h.prize) : h.hits + ' Richtige'}</div></div>`).join('')}</div></section>` : ''}
        <p class="tiny mut center">Kostenlos, ohne Punkte- oder Geldeinsatz und ohne Verzehrpflicht. Ab 18. Ein Tipp pro Mitglied und Ziehung. Keine Barauszahlung, Tabakwaren ausgeschlossen. <a href="datenschutz.html#lotto">Teilnahmebedingungen</a></p></div>`;
      $$('[data-play]').forEach(b => b.onclick = () => show(ls, d.my_last, after));
      const v = $('#vch'); if (v) v.onclick = () => openVoucher(d.my_last.redemption_id);
      const e = $('#edit'); if (e) e.onclick = () => { L.edit = true; L.picks = [...d.my_tip]; paint(); };
      const kp = $('#keep'); if (kp) kp.onclick = () => { L.edit = false; L.picks = []; paint(); };
      if (form) {
        const sync = () => { $$('[data-p]').forEach(b => { const on = L.picks.includes(+b.dataset.p); b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); }); $('#cnt').textContent = `${L.picks.length} / ${K}`; $('#send').disabled = L.picks.length !== K; };
        $$('[data-p]').forEach(b => b.onclick = () => { const n = +b.dataset.p; if (L.picks.includes(n)) L.picks = L.picks.filter(x => x !== n); else if (L.picks.length < K) L.picks.push(n); else return toast(`Du hast schon ${K} Zahlen. Tippe eine an, um sie zu lösen.`); snd.on(); vibrate(12); sync(); });
        $('#clr').onclick = () => { L.picks = []; sync(); };
        $('#quick').onclick = () => busy($('#quick'), async () => { snd.on(); const all = Array.from({ length: o.n }, (_, i) => i + 1); for (let i = all.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [all[i], all[j]] = [all[j], all[i]]; }
          L.picks = []; sync(); for (const n of all.slice(0, K)) { if (!REDUCED) await new Promise(s => setTimeout(s, 130)); if (!$('#cnt')) return; L.picks.push(n); snd.ding(L.picks.length); vibrate(12); sync(); } });
        $('#send').onclick = e => busy(e.currentTarget, async () => { try { use(await rpc('m_lotto_tip', { p_token: tok, p_draw: o.id, p_numbers: L.picks })); L.edit = false; L.picks = []; vibrate([30, 40, 30]); confetti(); toast('Tipp ist drin. Viel Glück! 🍀', 'gold'); } catch (er) { toast(er.message, 'bad'); if (er.code === 'LOTTO_CLOSED') await check(); return; } window.scrollTo({ top: 0, behavior: 'smooth' }); setTimeout(paint, 0); });
        sync();
      }
    }
    return (async () => { if (!L.d) app.innerHTML = header('Lotto', '/start') + '<div class="shimmer" style="height:240px"></div>'; await load(tok); if (!isHere()) return; paint(); timer = setInterval(check, 4000);
      addEventListener('hashchange', stop, { once: true }); })();
  }

  // ---------- Admin ----------
  function adminView(el, call) {
    let d; const FORMATS = [[4, 20], [5, 25], [5, 35], [6, 49]];
    const live = (demo) => window.open('lotto-live.html' + (demo ? '?probe=1' : ''), '_blank');
    const st = w => ({ open: ['warn', 'Gutschein offen'], used: ['ok', 'Eingelöst'], expired: ['', 'Abgelaufen'], cancelled: ['', 'Storniert'] }[w]);
    const winners = l => l.length ? `<div class="list">${l.map(w => `<div class="li"><div class="lhit">${w.hits}</div><div class="grow"><div class="t">${esc(w.name)}</div><div class="s">${esc(w.code)} · ${esc(w.prize)}</div></div>${w.status ? `<span class="chip ${st(w.status)[0]}">${st(w.status)[1]}</span>` : '<span class="chip ok">Gutgeschrieben</span>'}</div>`).join('')}</div>` : '<p class="small mut">Keine Gewinner in dieser Ziehung.</p>';
    const drawSheet = r => sheet(`<div class="stack"><h2 class="h2">Ziehung Nr. ${r.id}</h2><p class="small mut">${fmtDT(r.drawn_at)} Uhr · ${r.staff ? 'gestartet von ' + esc(r.staff) : 'automatisch'} · ${r.tips_count} ${r.tips_count === 1 ? 'Tipp' : 'Tipps'} · Jackpot ${r.jackpot} €</p><div class="lrow">${sorted(r.numbers).map(n => ball(n)).join('')}</div>${winners(r.winner_list)}<button class="btn sec full" data-close>Schließen</button></div>`);
    function paint() {
      const c = d.config, o = d.open, loc = o ? new Date(new Date(o.draw_at) - new Date(o.draw_at).getTimezoneOffset() * 6e4).toISOString().slice(0, 16) : '';
      el.innerHTML = `<div class="stack">${o ? `<section class="ljack"><div class="small mut">Ziehung Nr. ${o.id} · Jackpot</div><div class="ljack-v">${o.jackpot} €</div><div class="small">${esc(when(o.draw_at))}</div><div class="lcd">${cd(o.draw_at)}</div>
          <span class="chip gold">${o.tips} von ${d.members} Mitgliedern dabei</span></section>
        <button class="btn pri full" id="ld">🎱 Jetzt ziehen</button>
        <div class="grid2"><button class="btn sec" id="tv">📺 TV-Ziehung</button><button class="btn sec" id="pr">▶ Probelauf</button></div>
        <details class="card tight"><summary class="small">Termin dieser Ziehung ändern</summary><div class="row" style="margin-top:10px"><input class="inp grow" type="datetime-local" id="sat" value="${loc}" style="color-scheme:dark;min-width:0"><button class="btn sec" id="sas">OK</button></div></details>
        <p class="tiny mut">„TV-Ziehung“ auf dem Fernseher in der Lounge öffnen und offen lassen. Startest du hier die Ziehung, rollen dort und auf den Handys die Kugeln. Der Probelauf zeigt nur die Animation und verändert nichts.</p>` : '<div class="empty"><div class="e">🎱</div>Lotto ist ausgeschaltet.</div>'}
        ${d.draws.length ? `<div class="section-t"><h3>Ziehungen & Gewinner</h3></div><div class="list">${d.draws.map(r => { const w = r.winner_list.length, op = r.winner_list.filter(x => x.status === 'open').length; return `<button class="li" data-r="${r.id}"><div class="grow"><div class="s">Nr. ${r.id} · ${fmtDT(r.drawn_at)} · ${r.tips_count} ${r.tips_count === 1 ? 'Tipp' : 'Tipps'}</div><div class="lrow l">${sorted(r.numbers).map(n => ball(n, 'xs')).join('')}</div></div><div class="small ${w ? 'gold' : 'mut'}" style="text-align:right">${w} Gewinner${op ? `<br><span class="mut">${op} offen</span>` : ''}</div></button>`; }).join('')}</div>` : ''}
        <div class="section-t"><h3>Einstellungen</h3></div>
        <form class="stack" id="lf"><label class="row between card tight"><span>Lotto in der App zeigen</span><input type="checkbox" class="switch" name="enabled" ${c.enabled ? 'checked' : ''}></label>
          <label class="field"><span>Name</span><input class="inp" name="title" maxlength="40" value="${esc(c.title)}"></label>
          <label class="field"><span>Spielart</span><select class="inp" name="fmt">${(FORMATS.some(f => f[0] === c.k && f[1] === c.n) ? FORMATS : [[c.k, c.n], ...FORMATS]).map(([k, n]) => `<option value="${k},${n}" ${k === c.k && n === c.n ? 'selected' : ''}>${k} aus ${n}</option>`).join('')}</select></label>
          <div class="grid2"><label class="field"><span>Wochentag</span><select class="inp" name="weekday">${WD.map((w, i) => `<option value="${i + 1}" ${c.weekday === i + 1 ? 'selected' : ''}>${w}</option>`).join('')}</select></label><label class="field"><span>Uhrzeit</span><input class="inp" type="time" name="draw_time" value="${c.draw_time.slice(0, 5)}" style="color-scheme:dark"></label></div>
          <label class="row between card tight"><span>Automatisch ziehen<span class="small mut" style="display:block">Aus: Ihr startet jede Ziehung selbst.</span></span><input type="checkbox" class="switch" name="auto_draw" ${c.auto_draw ? 'checked' : ''}></label>
          <div class="grid3"><label class="field"><span>Jackpot €</span><input class="inp" type="number" min="1" name="jackpot_base" value="${c.jackpot_base}"></label><label class="field"><span>Steigt um €</span><input class="inp" type="number" min="0" name="jackpot_step" value="${c.jackpot_step}"></label><label class="field"><span>Maximal €</span><input class="inp" type="number" min="1" name="jackpot_max" value="${c.jackpot_max}"></label></div>
          <label class="field"><span>Gutscheine gültig (Tage)</span><input class="inp" type="number" min="1" max="365" name="voucher_days" value="${c.voucher_days}"></label>
          <div class="small mut">Gewinne unter dem Jackpot</div><div id="pz" class="stack-s"></div><div id="calc" class="card tight small"></div>
          <button class="btn pri full" type="submit">Speichern</button><p class="tiny mut">Hat schon jemand getippt, gelten neue Regeln erst ab der nächsten Ziehung. Keine Tabakwaren oder Shisha als Gewinn.</p></form></div>`;
      const f = $('#lf'); const fmt = () => f.fmt.value.split(',').map(Number);
      const rows = () => { const [k] = fmt(), out = {}; for (let h = 1; h < k; h++) { const s = f['k' + h]; if (s) out[h] = s.value === 'none' ? { kind: 'none' } : s.value === 'points' ? { kind: 'points', points: parseInt(f['v' + h].value, 10) || 0 } : { kind: 'voucher', title: f['v' + h].value.trim() }; } return out; };
      function pz(vals) { const [k] = fmt(); $('#pz').innerHTML = Array.from({ length: k - 1 }, (_, i) => k - 1 - i).map(h => { const p = vals[h] || { kind: 'none' }; return `<div class="row"><div class="lhit">${h}</div><select class="inp" name="k${h}" aria-label="Gewinnart bei ${h} Richtigen" style="width:128px;flex:none">${[['none', 'Nichts'], ['points', 'Punkte'], ['voucher', 'Gutschein']].map(([a, b]) => `<option value="${a}" ${p.kind === a ? 'selected' : ''}>${b}</option>`).join('')}</select><input class="inp grow" name="v${h}" aria-label="Gewinn bei ${h} Richtigen" style="min-width:0" ${p.kind === 'none' ? 'disabled' : ''} ${p.kind === 'points' ? 'type="number"' : 'maxlength="60"'} placeholder="${p.kind === 'voucher' ? 'z. B. Softdrink' : p.kind === 'points' ? 'Punkte' : '–'}" value="${esc(p.kind === 'points' ? p.points || '' : p.title || '')}"></div>`; }).join('');
        $$('#pz select').forEach(s => s.onchange = () => { const v = rows(); pz(v); }); calc(); }
      function calc() { const [k, n] = fmt(), v = rows(), line = (h, t) => `<div class="row between"><span>${h} Richtige${t ? ' · ' + esc(t) : ''}</span><b>${(prob(k, n, h) * 100).toLocaleString('de-DE', { maximumFractionDigits: prob(k, n, h) < .001 ? 4 : 1 })}</b></div>`;
        $('#calc').innerHTML = `<div class="mut" style="margin-bottom:6px">Erwartete Gewinner pro 100 Tipps (Durchschnitt)</div>${line(k, 'Jackpot')}${Array.from({ length: k - 1 }, (_, i) => k - 1 - i).filter(h => v[h] && v[h].kind !== 'none').map(h => line(h, prizeText(v[h]))).join('')}`; }
      pz(c.prizes); f.fmt.onchange = () => pz(rows()); $('#pz').oninput = e => e.target.tagName === 'INPUT' && calc();
      f.onsubmit = e => { e.preventDefault(); const [k, n] = fmt(), num = x => parseInt(f[x].value, 10); busy(e.submitter, async () => { try {
        d = use(await call('a_lotto_config', { p: { enabled: f.enabled.checked, title: f.title.value.trim(), k, n, weekday: num('weekday'), draw_time: f.draw_time.value || '22:00', auto_draw: f.auto_draw.checked, jackpot_base: num('jackpot_base'), jackpot_step: num('jackpot_step'), jackpot_max: num('jackpot_max'), voucher_days: num('voucher_days'), prizes: rows() } }));
        toast(d.open && d.open.tips ? 'Gespeichert. Gilt ab der nächsten Ziehung ✅' : 'Gespeichert ✅', 'ok'); setTimeout(paint, 0); } catch (er) { toast(er.message, 'bad'); } }); };
      $$('[data-r]').forEach(b => b.onclick = () => drawSheet(d.draws.find(x => x.id === +b.dataset.r)));
      if (!o) return;
      $('#tv').onclick = () => live(); $('#pr').onclick = () => live(true);
      $('#sas').onclick = e => busy(e.currentTarget, async () => { const v = $('#sat').value; if (!v) return; try { d = use(await call('a_lotto_schedule', { p_at: new Date(v).toISOString() })); toast('Termin geändert ✅', 'ok'); setTimeout(paint, 0); } catch (er) { toast(er.message, 'bad'); } });
      $('#ld').onclick = async () => {
        if (!await confirmSheet('Ziehung jetzt starten?', `${left(o.draw_at) ? `Angekündigt ist ${when(o.draw_at)}. ` : ''}${o.tips} ${o.tips === 1 ? 'Tipp ist' : 'Tipps sind'} dabei. Die Zahlen werden sofort gezogen und Gewinne gebucht. Das lässt sich nicht zurücknehmen.`, 'Jetzt ziehen')) return;
        const b = $('#ld'); if (!b) return; busy(b, async () => { try { d = use(await call('a_lotto_draw', { p_draw: o.id })); setTimeout(() => { paint(); const r = d.draws.find(x => x.id === o.id); show({ ...r, n: o.n }, null, () => drawSheet(r)); }, 0); } catch (er) { toast(er.message, 'bad'); try { d = use(await call('a_lotto')); setTimeout(paint, 0); } catch {} } });
      };
    }
    return (async () => { d = use(await call('a_lotto')); if (el.isConnected) paint(); })();
  }

  return { L, use, load, page, homeCard, adminView, show, stage, perform, ball, sorted, cd, left, when, snd, bigConfetti, prob, oneIn };
})();
