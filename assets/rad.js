/* Mon'Ami Club – Glücksrad: Kundenseite und Verwaltung. Der Gewinn kommt immer vom Server. */
MA.rad = (() => {
  const { rpc, $, $$, esc, toast, sheet, busy, fmtDT, fmtDate, confetti, vibrate, ICON, bild, art, buehne } = MA;
  const Z = { d: null, dreht: false }, RUHE = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const name = p => p.kind === 'points' ? `${p.points} Punkte` : p.title;
  const frei = d => d.free || (d.next_at && new Date(d.next_at) <= new Date());
  const wann = t => new Date(t).toLocaleDateString('de-DE', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'Europe/Berlin' }).replace('. ', '.\u00a0');
  const takt = n => n === 1 ? 'jeden Tag' : n === 7 ? 'jede Woche' : `alle ${n} Tage`;

  // ---------- Ton (WebAudio, keine Dateien) ----------
  const ton = (() => { let c; const an = () => { try { c = c || new (window.AudioContext || window.webkitAudioContext)(); c.state === 'suspended' && c.resume(); } catch {} };
    const t = (f, w, l, v = .15, a = 'sine') => { if (!c || c.state !== 'running') return; const o = c.createOscillator(), g = c.createGain(), s = c.currentTime + w; o.type = a; o.frequency.value = f; g.gain.setValueAtTime(0, s); g.gain.linearRampToValueAtTime(v, s + .004); g.gain.exponentialRampToValueAtTime(.0006, s + l); o.connect(g).connect(c.destination); o.start(s); o.stop(s + l + .03); };
    return { an, tick: () => { t(2100, 0, .035, .09, 'triangle'); t(320, 0, .05, .1); }, sieg: () => [523, 659, 784, 1046, 1318].forEach((f, i) => { t(f, i * .11, 1.2, .13, 'triangle'); t(f / 2, i * .11, 1.2, .08); }) }; })();

  async function lade(token) { return Z.d = await rpc('m_wheel', { p_token: token }); }

  function karte() {
    const d = Z.d; if (!d?.enabled) return ''; const f = frei(d);
    return `<button class="radkarte ${f ? 'frei' : ''}" data-go="/gluecksrad"><span class="rk-t"><span class="t2">Glücksrad</span><span class="rk-s">${f ? 'Dein Dreh ist frei' : 'Wieder am ' + wann(d.next_at)}</span><span class="mini">${f ? 'Drehen' : 'Ansehen'}${ICON.next}</span></span><span class="rk-b" aria-hidden="true"><canvas width="640" height="640"></canvas><i></i></span></button>`;
  }
  let mini; async function maleKarte() { const c = $('.rk-b canvas'); if (!c || !Z.d) return; const k = JSON.stringify(Z.d.prizes); if (mini?.k !== k) mini = { k, c: await MA.malen.rad(Z.d.prizes, 640) }; c.getContext('2d').drawImage(mini.c, 0, 0); c.closest('.rk-b').classList.add('da'); }

  // ---------- Seite ----------
  async function seite({ app, header, token, hier, neu, gutschein }) {
    const tok = token(); app.innerHTML = header('Glücksrad', '/start') + '<div class="lade gross"></div>';
    const d = await lade(tok); if (!hier()) return null;
    if (!d.enabled) { app.innerHTML = header('Glücksrad', '/start') + '<div class="leer view"><p class="t2">Gerade Pause</p><p>Das Rad dreht sich bald wieder.</p></div>'; return null; }
    const ges = d.prizes.reduce((a, p) => a + p.weight, 0), pz = p => (p.weight / ges * 100).toLocaleString('de-DE', { maximumFractionDigits: 1 }) + ' %';
    app.innerHTML = header('Glücksrad', '/start') + `<div class="view duo radseite">
      <section class="radbuehne"><div class="rad3d" id="rad"><div class="rad2d"><canvas></canvas><i></i></div></div></section>
      <section class="radtext"><div id="radkopf"></div>
        <h2 class="t3">Das ist auf dem Rad</h2><ul class="gewinne">${[...d.prizes].sort((a, b) => a.weight - b.weight).map(p => `<li>${p.kind === 'points' ? bild('⭐') : bild(p.emoji, p.title)}<span>${esc(name(p))}</span><em>${pz(p)}</em></li>`).join('')}</ul>
        <div id="radlog"></div>
        <p class="klein">Kostenlos und ohne Verzehrpflicht, ab 18. Ein Dreh pro Mitglied ${takt(d.every_days)}. Gutscheine gelten ${d.voucher_days} Tage an der Theke. Keine Geldgewinne, keine Barauszahlung, kein Tabak. <a href="datenschutz.html#gluecksrad">Teilnahmebedingungen</a></p></section></div>`;
    const c2 = await MA.malen.rad(d.prizes), h2 = $('.rad2d canvas'); if (!h2) return null; h2.width = h2.height = c2.width; h2.getContext('2d').drawImage(c2, 0, 0);
    const el = $('#rad'), b3 = await buehne(el, 'rad', { n: d.prizes.length, bild: c2, rand: .06, greifbar: false }); let rot = 0;
    const kopf = () => { const k = $('#radkopf'); if (!k) return; const f = frei(Z.d); k.innerHTML = `<h1 class="t1">${f ? 'Dreh dran.' : 'Bis bald.'}</h1><p class="lead">${f ? 'Jeder Dreh gewinnt: Punkte, Drinks oder Snacks.' : `Dein nächster Dreh ist am ${wann(Z.d.next_at)} frei.`}</p>${f ? '<button class="btn pri gross" id="los">Rad drehen</button>' : ''}`; const l = $('#los'); if (l) l.onclick = los; };
    const log = () => { const l = $('#radlog'); if (l && Z.d.history.length) l.innerHTML = `<h2 class="t3">Deine letzten Drehs</h2><ul class="zeilen">${Z.d.history.map(h => `<li><span>${esc(name(h.prize))}<small>${fmtDate(h.created_at)}</small></span>${h.status === 'open' && new Date(h.expires_at) > new Date() ? `<button class="mini" data-gs="${h.redemption_id}">Gutschein${ICON.next}</button>` : `<small>${h.prize.kind === 'points' ? 'Gutgeschrieben' : h.status === 'used' ? 'Eingelöst' : 'Abgelaufen'}</small>`}</li>`).join('')}</ul>`; $$('[data-gs]').forEach(b => b.onclick = () => gutschein(+b.dataset.gs)); };
    async function los() {
      if (Z.dreht) return; Z.dreht = true; ton.an(); const k = $('#los'); k.disabled = true; k.innerHTML = 'Viel Glück';
      let r; try { r = await rpc('m_wheel_spin', { p_token: tok }); } catch (e) { Z.dreht = false; toast(e.message, 'bad'); if (e.code === 'WHEEL_WAIT') { await lade(tok); kopf(); } else { k.disabled = false; k.textContent = 'Rad drehen'; } return; }
      Z.d = r.state; el.scrollIntoView({ behavior: RUHE ? 'auto' : 'smooth', block: 'center' });
      const fertig = async () => { Z.dreht = false; ton.sieg(); vibrate([40, 40, 40, 40, 160]); confetti(); await neu(); setTimeout(() => { if (hier()) { ergebnis(r, () => b3?.u.ruhe()); kopf(); log(); } }, RUHE ? 100 : 850); };
      if (b3?.aktiv) b3.u.drehe(r.idx, { tick: () => { ton.tick(); vibrate(6); }, fertig });
      else { const s = 360 / d.prizes.length; rot = (Math.floor(rot / 360) - 6) * 360 - r.idx * s; h2.style.transform = `rotate(${rot}deg)`; setTimeout(fertig, RUHE ? 400 : 6200); }
    }
    function ergebnis(r, zu) {
      const p = r.prize, pkt = p.kind === 'points';
      sheet(`<div class="gewonnen"><div class="gw-b" id="gw">${bild(pkt ? '⭐' : p.emoji, p.title)}</div><p class="lead">Gewonnen</p><h2 class="t1">${esc(name(p))}</h2><p>${pkt ? 'Die Punkte sind schon auf deinem Konto.' : `Dein Gutschein gilt ${d.voucher_days} Tage. Zeig ihn einfach an der Theke.`}</p>
        ${pkt ? '' : '<button class="btn pri full" id="gs">Gutschein ansehen</button>'}<button class="btn ${pkt ? 'pri' : 'sec'} full" data-close>${pkt ? 'Danke' : 'Später'}</button></div>`, { onClose: zu,
        onOpen: (s, close) => { const h = buehne(s.querySelector('#gw'), pkt ? 'stern' : art(p.emoji, p.title) || 'geschenk', { ebene: true }); s.addEventListener('zu', () => h.then(x => x?.weg()), { once: true }); const g = s.querySelector('#gs'); if (g) g.onclick = () => { close(); gutschein(r.redemption_id); }; } });
    }
    kopf(); log(); return b3;
  }

  // ---------- Verwaltung ----------
  async function verwaltung(el, call) {
    let d = await call('a_wheel'); const EM = [['🥤', 'Softdrink'], ['☕', 'Heißgetränk'], ['🍵', 'Tee'], ['🍋', 'Limo'], ['🧃', 'Saft'], ['🥛', 'Shake'], ['🍹', 'Alkoholfrei'], ['🍸', 'Cocktail'], ['🍿', 'Snackschale'], ['🥨', 'Salzstangen'], ['🥪', 'Toast'], ['🌃', 'Mon\'Ami Abend'], ['🎁', 'Geschenk']];
    const st = { open: ['warn', 'Offen'], used: ['ok', 'Eingelöst'], expired: ['', 'Abgelaufen'], cancelled: ['', 'Storniert'] };
    const paint = () => {
      const c = d.config; let P = c.prizes.map(p => ({ ...p }));
      el.innerHTML = `<div class="stack"><div class="grid2"><div class="kpi"><div class="v">${d.spins30}</div><div class="l">Drehs in 30 Tagen</div></div><div class="kpi"><div class="v">${d.used} / ${d.vouchers}</div><div class="l">Gutscheine eingelöst</div></div></div>
        <form class="stack" id="rf"><label class="row between card tight"><span>Glücksrad in der App zeigen</span><input type="checkbox" class="switch" name="enabled" ${c.enabled ? 'checked' : ''}></label>
          <div class="grid2"><label class="field"><span>Ein Dreh alle … Tage</span><input class="inp" type="number" min="1" max="90" name="every_days" value="${c.every_days}" required></label><label class="field"><span>Gutschein gültig (Tage)</span><input class="inp" type="number" min="1" max="365" name="voucher_days" value="${c.voucher_days}" required></label></div>
          <div class="section-t"><h3>Felder und Chancen</h3></div><div id="felder" class="stack-s"></div>
          <button type="button" class="btn sec full" id="plus">${ICON.add} Feld hinzufügen</button><button class="btn pri full" type="submit">Speichern</button>
          <p class="tiny mut">4 bis 12 Felder. Je höher die Zahl bei „Chance“, desto öfter kommt das Feld. Keine Shisha und kein Tabak: Das Verlosen ist nach § 20b Tabakerzeugnisgesetz verboten. Keine Geldgewinne.</p></form>
        ${d.last.length ? `<div class="section-t"><h3>Letzte Drehs</h3></div><div class="list">${d.last.map(s => `<div class="li"><div class="grow"><div class="t">${esc(s.name)}</div><div class="s">${esc(name(s.prize))} · ${fmtDT(s.created_at)}</div></div>${s.status ? `<span class="chip ${st[s.status][0]}">${st[s.status][1]}</span>` : '<span class="chip ok">Gutgeschrieben</span>'}</div>`).join('')}</div>` : ''}</div>`;
      const f = $('#rf'), box = $('#felder');
      const lies = () => { P = $$('.feld', box).map((r, i) => { const v = n => r.querySelector(`[data-k=${n}]`)?.value.trim(); return v('kind') === 'points' ? { kind: 'points', points: +v('wert') || 0, weight: +v('weight') || 0 } : { kind: 'voucher', title: /^\d+$/.test(v('wert')) && P[i].kind === 'points' ? '' : v('wert'), emoji: v('emoji') || '🎁', weight: +v('weight') || 0, ...(P[i].short && P[i].title === v('wert') ? { short: P[i].short } : {}) }; }); };
      const male = () => { const g = P.reduce((a, p) => a + (+p.weight || 0), 0) || 1; box.innerHTML = P.map((p, i) => `<div class="feld card tight"><div class="row">${bild(p.kind === 'points' ? '⭐' : p.emoji, p.title, 'sm')}<select class="inp grow" data-k="kind" aria-label="Art"><option value="points" ${p.kind === 'points' ? 'selected' : ''}>Punkte</option><option value="voucher" ${p.kind !== 'points' ? 'selected' : ''}>Gutschein</option></select><button type="button" class="icon-btn" data-weg="${i}" aria-label="Feld entfernen">${ICON.trash}</button></div>
          <div class="row" style="margin-top:8px"><input class="inp grow" data-k="wert" aria-label="Gewinn" ${p.kind === 'points' ? `type="number" min="1" value="${p.points || 10}"` : `maxlength="60" placeholder="z. B. Softdrink 0,2 l" value="${esc(p.title || '')}"`}>${p.kind === 'points' ? '' : `<select class="inp" data-k="emoji" aria-label="Bild" style="width:128px">${EM.map(([a, b]) => `<option value="${a}" ${a === p.emoji ? 'selected' : ''}>${b}</option>`).join('')}</select>`}</div>
          <label class="row" style="margin-top:8px"><span class="small mut">Chance</span><input class="inp" type="number" min="1" max="9999" data-k="weight" value="${p.weight}" style="width:92px"><b class="gold" data-pz>${(p.weight / g * 100).toLocaleString('de-DE', { maximumFractionDigits: 1 })} %</b></label></div>`).join(''); };
      male();
      box.onchange = e => { if (['kind', 'emoji'].includes(e.target.dataset.k)) { lies(); male(); } };
      box.oninput = e => { if (e.target.dataset.k !== 'weight') return; const w = $$('[data-k=weight]', box).map(i => +i.value || 0), g = w.reduce((a, b) => a + b, 0) || 1; $$('[data-pz]', box).forEach((b, i) => b.textContent = (w[i] / g * 100).toLocaleString('de-DE', { maximumFractionDigits: 1 }) + ' %'); };
      box.onclick = e => { const b = e.target.closest('[data-weg]'); if (!b) return; if (P.length <= 4) return toast('Mindestens 4 Felder.', 'bad'); lies(); P.splice(+b.dataset.weg, 1); male(); };
      $('#plus').onclick = () => { if (P.length >= 12) return toast('Höchstens 12 Felder.', 'bad'); lies(); P.push({ kind: 'points', points: 10, weight: 10 }); male(); };
      f.onsubmit = e => { e.preventDefault(); lies(); busy(e.submitter, async () => { try { d = await call('a_wheel_config', { p: { enabled: f.enabled.checked, every_days: +f.every_days.value, voucher_days: +f.voucher_days.value, prizes: P } }); toast('Gespeichert', 'ok'); setTimeout(paint, 0); } catch (er) { toast(er.message, 'bad'); } }); };
    };
    if (el.isConnected) paint();
  }
  return { Z, lade, karte, maleKarte, seite, verwaltung, frei };
})();
