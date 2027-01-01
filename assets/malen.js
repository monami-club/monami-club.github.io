/* Mon'Ami Club – gezeichnete Flächen: Clubkarte und Glücksrad (Vorlage für 3D und Ersatz ohne 3D) */
MA.malen = (() => {
  const SKY = [0,292,12,282,16,262,17,236,20,236,21,262,25,282,40,300,46,330,46,380,52,380,56,352,66,344,69,328,72,344,82,354,86,395,98,395,101,354,110,344,113,328,116,344,126,354,132,378,138,378,140,312,152,292,162,280,165,222,168,280,180,292,194,312,198,380,206,380,210,356,219,346,222,330,225,346,234,358,239,390,247,390,247,322,260,316,376,316,378,340,386,340,390,328,404,318,406,274,414,256,418,280,440,312,441,412,447,412,447,232,455,228,478,246,488,268,488,386,518,386,518,268,530,266,532,238,544,238,546,230,558,230,560,408,572,408,574,350,578,316,582,316,588,350,588,408,606,408,606,320,614,270,630,232,650,224,672,220,674,188,742,188,744,405,784,405,800,360,816,290,822,286,834,90,828,70,834,55,838,50,840,26,842,50,850,60,852,72,846,90,858,284,864,290,884,354,900,404,928,406,928,212,966,188,980,188,984,168,990,188,992,262,1008,258,1022,266,1024,408,1030,408,1030,268,1044,258,1080,258,1092,268,1094,396,1103,396,1103,340,1107,320,1112,340,1118,345,1118,410,1144,412,1146,428,1157,428,1157,235,1219,235,1221,286,1250,286,1252,408,1266,408,1266,286,1292,286,1294,408,1304,408,1304,284,1330,282,1364,296,1366,276,1410,276,1412,320,1420,352,1452,352,1456,294,1470,306,1536,308,1536,420,1552,420,1556,392,1574,390,1578,384,1586,392,1588,462,0,452];
  const cv = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
  const lade = src => new Promise((ok) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => ok(null); i.src = src; });
  let logo; const holLogo = () => logo ||= lade('assets/img/logo.webp');
  const schriften = () => Promise.race([Promise.all(['500 90px Bodoni', '500 60px Jost', '600 60px Jost'].map(f => document.fonts.load(f))), new Promise(r => setTimeout(r, 2500))]).catch(() => {});
  function gefaerbt(img, w, farbe) { const h = Math.round(w * img.height / img.width), c = cv(w, h), x = c.getContext('2d'); x.drawImage(img, 0, 0, w, h); const d = x.getImageData(0, 0, w, h), a = d.data; for (let i = 0; i < a.length; i += 4) a[i + 3] = a[i + 3] * Math.max(a[i], a[i + 1], a[i + 2]) / 255; x.putImageData(d, 0, 0); x.globalCompositeOperation = 'source-in'; x.fillStyle = farbe; x.fillRect(0, 0, w, h); return c; }
  const passt = (x, t, max, gr, f) => { do { x.font = f(gr); gr -= 4; } while (x.measureText(t).width > max && gr > 20); };
  const W = 1686, H = 1063;
  const TON = [
    { v: ['#dcaa88', '#bd8460', '#9a6243'], t: '#2a1206', s: 'rgba(42,18,6,.2)', p: 'dunkel' },
    { v: ['#dfe4e8', '#b4bcc3', '#8f999f'], t: '#0c0f11', s: 'rgba(20,24,27,.2)', p: 'dunkel' },
    { v: ['#f1cd84', '#dba949', '#b98428'], t: '#2b1a03', s: 'rgba(43,26,3,.18)', p: 'dunkel' },
    { v: ['#1d2124', '#121517', '#0b0d0f'], t: '#e9c987', s: 'rgba(233,201,135,.16)', p: 'hell' },
  ];
  async function karteVorn({ level, stufe, name, code }) {
    await schriften(); const l = await holLogo(), T = TON[level] || TON[0], c = cv(W, H), x = c.getContext('2d'), b = cv(W, H), y = b.getContext('2d');
    const g = x.createLinearGradient(0, 0, W, H); T.v.forEach((f, i) => g.addColorStop(i / 2, f)); x.fillStyle = g; x.fillRect(0, 0, W, H); y.fillStyle = '#808080'; y.fillRect(0, 0, W, H);
    const beide = (f, s, h) => { f(x, s); f(y, h); }, tief = T.p === 'dunkel' ? '#2c2c2c' : '#d8d8d8';
    beide((k, f) => { k.fillStyle = f; k.beginPath(); for (let i = 0; i < SKY.length; i += 2) k[i ? 'lineTo' : 'moveTo'](SKY[i] / 1588 * W, H - 452 * .98 + SKY[i + 1] * .98); k.lineTo(W, H); k.lineTo(0, H); k.closePath(); k.fill(); }, T.s, '#6c6c6c');
    if (l) beide((k, f) => k.drawImage(gefaerbt(l, 660, f), 92, 78), T.t, tief);
    beide((k, f) => { k.fillStyle = f; k.textAlign = 'right'; k.font = '500 66px Jost'; k.fillText(stufe, W - 104, 172); k.textAlign = 'left'; passt(k, name, 1050, 128, g => `500 ${g}px Bodoni`); k.fillText(name, 100, H - 172); k.font = '500 54px Jost'; try { k.letterSpacing = '9px'; } catch {} k.fillText(code, 104, H - 92); try { k.letterSpacing = '0px'; } catch {} }, T.t, tief);
    return { vorn: c, praegung: b };
  }
  async function karteHinten({ code }) {
    await schriften(); const l = await holLogo(), h = cv(H, W), x = h.getContext('2d'); // hochkant zeichnen
    const g = x.createLinearGradient(0, 0, 0, W); g.addColorStop(0, '#171c20'); g.addColorStop(1, '#0b0d0f'); x.fillStyle = g; x.fillRect(0, 0, H, W);
    if (l) x.drawImage(l, H / 2 - 230, 92, 460, 460 * l.height / l.width);
    const q = qrcode(0, 'M'); q.addData(code); q.make(); const n = q.getModuleCount(), P = 880, z = Math.floor((P - 120) / n), px = Math.round((H - z * n) / 2), py = Math.round(420 + (P - z * n) / 2);
    x.fillStyle = '#fff'; x.beginPath(); x.roundRect((H - P) / 2, 420, P, P, 64); x.fill(); x.fillStyle = '#000'; for (let r = 0; r < n; r++) for (let k = 0; k < n; k++) if (q.isDark(r, k)) x.fillRect(px + k * z, py + r * z, z, z);
    x.fillStyle = '#f3dbab'; x.textAlign = 'center'; x.font = '500 112px Jost'; try { x.letterSpacing = '14px'; } catch {} x.fillText(code, H / 2 + 7, 1486);
    const c = cv(W, H), y = c.getContext('2d'); y.translate(0, H); y.rotate(-Math.PI / 2); y.drawImage(h, 0, 0); return c;
  }
  const kurz = p => p.kind === 'points' ? ['Punkte'] : umbruch(p.short || p.title);
  function umbruch(t) { t = t.replace(/(\d) l\b/g, '$1\u00a0l'); if (t.length <= 13) return [t]; const w = t.split(' '), z = ['']; w.forEach(s => { const a = z[z.length - 1]; if (a && (a + ' ' + s).length > 13) z.push(s); else z[z.length - 1] = a ? a + ' ' + s : s; }); return z.slice(0, 2); }
  async function rad(prizes, G = 1536) {
    await schriften(); const c = cv(G, G), x = c.getContext('2d'), n = prizes.length, s = Math.PI * 2 / n, R = G / 2, min = Math.min(...prizes.map(p => p.weight));
    const bilder = await Promise.all(prizes.map(p => { const a = p.kind === 'points' ? null : MA.art(p.emoji, p.title) || 'geschenk'; return a ? lade(`assets/img/d/${a}.webp`) : null; }));
    x.translate(R, R);
    prizes.forEach((p, i) => { x.save(); x.rotate(i * s); const haupt = p.weight === min && prizes.filter(q => q.weight === min).length === 1;
      const g = x.createRadialGradient(0, 0, R * .2, 0, 0, R), f = haupt ? ['#fff0c9', '#dcae58'] : i % 2 ? ['#262c31', '#0e1113'] : ['#cf6325', '#8a3509']; g.addColorStop(0, f[1]); g.addColorStop(.75, f[0]); g.addColorStop(1, f[1]);
      x.fillStyle = g; x.beginPath(); x.moveTo(0, 0); x.arc(0, 0, R, -Math.PI / 2 - s / 2 - .002, -Math.PI / 2 + s / 2 + .002); x.closePath(); x.fill();
      const breit = Math.min(2 * R * .8 * Math.tan(s / 2), R * .52), txt = haupt ? '#2b1a03' : '#fff6e4'; x.textAlign = 'center'; x.fillStyle = txt;
      const z = kurz(p), fs = R * (n > 10 ? .056 : .066); z.forEach((t, k) => { passt(x, t, breit * .98, fs, q => `600 ${q}px Jost`); x.fillText(t, 0, -R * .87 + k * fs * 1.02); });
      const oben = R * (.84 - (z.length - 1) * .065);
      if (p.kind === 'points') { x.fillStyle = '#f3dbab'; x.font = `500 ${R * .27}px Bodoni`; x.fillText(p.points, 0, -oben + R * .26); }
      else if (bilder[i]) { const b = Math.min(breit * .98, R * .4); x.drawImage(bilder[i], -b / 2, -oben + R * .01, b, b); }
      x.restore(); });
    return c;
  }
  return { karteVorn, karteHinten, rad, SKY };
})();
