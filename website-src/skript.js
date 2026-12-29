(() => {
  const EN = document.documentElement.lang === 'en', $ = s => document.querySelector(s);
  // Öffnungszeiten in Minuten ab 0 Uhr, 0 = Sonntag. Ende über 1440 = nach Mitternacht.
  const ZEIT = [[1080,1500],[1080,1500],[1080,1500],[1080,1500],[1080,1500],[1080,1620],[1080,1620]];
  const AUSNAHME = { '2026-12-31': null, '2027-01-01': [1140,1620] };
  const jetzt = () => { const p = Object.fromEntries(new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Berlin', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(new Date()).map(x => [x.type, x.value])); return { d: new Date(Date.UTC(p.year, p.month - 1, p.day)), m: p.hour * 60 + +p.minute }; };
  const tag = (d, n) => { const x = new Date(+d + n * 864e5), k = x.toISOString().slice(0, 10); return { x, z: k in AUSNAHME ? AUSNAHME[k] : ZEIT[x.getUTCDay()] }; };
  const uhr = m => { const h = Math.floor(m / 60) % 24, r = m % 60; return EN ? `${h % 12 || 12}${r ? ':' + String(r).padStart(2, 0) : ''} ${h < 12 ? 'am' : 'pm'}` : `${h}${r ? ':' + String(r).padStart(2, 0) : ''} Uhr`; };
  function status() {
    const { d, m } = jetzt(), g = tag(d, -1).z, h = tag(d, 0).z, el = $('#offen'); let t, an = false;
    if (g && m + 1440 < g[1]) { an = true; t = [`Jetzt geöffnet bis ${uhr(g[1])}`, `Open now until ${uhr(g[1])}`]; }
    else if (h && m >= h[0] && m < h[1]) { an = true; t = [`Jetzt geöffnet bis ${uhr(h[1])}`, `Open now until ${uhr(h[1])}`]; }
    else for (let i = 0; i < 8; i++) { const n = tag(d, i); if (!n.z || (i === 0 && m >= n.z[0])) continue; const w = n.x.toLocaleDateString(EN ? 'en-GB' : 'de-DE', { weekday: 'long', timeZone: 'UTC' });
      t = i === 0 ? [`Heute ab ${uhr(n.z[0])} geöffnet`, `Opens today at ${uhr(n.z[0])}`] : i === 1 ? [`Gerade geschlossen. Morgen ab ${uhr(n.z[0])}`, `Closed now. Opens tomorrow at ${uhr(n.z[0])}`] : [`Gerade geschlossen. Wieder ${w} ab ${uhr(n.z[0])}`, `Closed now. Opens ${w} at ${uhr(n.z[0])}`]; break; }
    if (el && t) { el.textContent = t[+EN]; el.classList.toggle('an', an); }
    const hh = $('#happy-jetzt'); if (hh) hh.hidden = !(d.getUTCDay() === 5 && m >= 1200 && m < 1320);
    const fe = $('#feiertag'); if (fe) fe.hidden = d > new Date(Date.UTC(2027, 0, 1));
  }
  status(); setInterval(status, 30000);
  // Skyline: das Gebäude der sichtbaren Kategorie leuchtet
  const bahn = $('.skyline-bahn'); if (!bahn) return;
  const haus = [...bahn.children], teile = haus.map(a => document.getElementById(a.hash.slice(1))); let akt = -1;
  const ruhig = matchMedia('(prefers-reduced-motion: reduce)').matches;
  function lauf() {
    const y = bahn.getBoundingClientRect().bottom + 90; let i = 0; teile.forEach((t, k) => { if (t.getBoundingClientRect().top <= y) i = k; });
    if (i === akt) return; akt = i; haus.forEach((a, k) => { a.classList.toggle('an', k === i); k === i ? a.setAttribute('aria-current', 'true') : a.removeAttribute('aria-current'); });
    bahn.scrollTo({ left: haus[i].offsetLeft - (bahn.clientWidth - haus[i].offsetWidth) / 2, behavior: ruhig ? 'auto' : 'smooth' });
  }
  let w; addEventListener('scroll', () => { if (!w) { w = 1; requestAnimationFrame(() => { w = 0; lauf(); }); } }, { passive: true }); addEventListener('resize', lauf); lauf();
  const k = $('#wlan-kopie'); if (k) k.onclick = async () => { try { await navigator.clipboard.writeText(k.dataset.wort); k.textContent = EN ? 'Copied' : 'Kopiert'; } catch { k.textContent = k.dataset.wort; } setTimeout(() => k.textContent = EN ? 'Copy password' : 'Kennwort kopieren', 2500); };
})();
