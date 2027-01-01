// Mon'Ami – Echtzeit-3D der Website: Lounge (Kamerafahrt) + Getränke (Karte)
import Lenis from 'lenis';
import { THREE, $$, V2, V3, TAU, ADD, klemm, glatt, misch, RUHE, HANDY, leinwand, gl, studio, ENV, lathe, kurve, M, G, std, gold, goldmatt, stahl, keramik, glas, GL, saft, eisM, rbox, eis, wuerfel, bild, scheibe, halm, blatt, minze, kreis, gefaess, shisha, RAUSCH, rauch, schein, BAR, skyline, backe, ruhig, takt } from './modelle.js';
let W = 1, H = 1; const T = takt(Math.min(devicePixelRatio || 1, HANDY ? 1.6 : 1.75), HANDY ? .9 : .8, () => groesse());

// ---------- Lounge ----------
const lounge = new THREE.Scene(); lounge.environment = ENV; lounge.environmentIntensity = .75; lounge.background = new THREE.Color('#0a0c0e'); lounge.fog = new THREE.FogExp2('#0a0c0e', .035);
const kam = new THREE.PerspectiveCamera(36, 1, .05, 60);
const L = {};
{
  const putz = bild(1024, 1024, (x, w, h) => { x.fillStyle = '#565d62'; x.fillRect(0, 0, w, h); for (let i = 0; i < 2600; i++) { const r = 10 + Math.random() * 110; x.globalAlpha = .035; x.fillStyle = Math.random() < .5 ? '#2f3438' : '#7c848a'; x.beginPath(); x.ellipse(Math.random() * w, Math.random() * h, r, r * .3, Math.random() * 3, 0, 7); x.fill(); } }); putz.wrapS = putz.wrapT = 1000;
  const wand = M(new THREE.PlaneGeometry(26, 11), std('#8d9499', { map: putz, bumpMap: putz, bumpScale: 1.4, roughness: .92, envMapIntensity: .12 }), 0, 4, -2.6); lounge.add(wand);
  { const s = skyline(); L.sky = s.sky; L.halo = s.halo; L.sky.position.set(-.55, 2.2, -2.42); lounge.add(L.sky); }
  L.skyLicht = (HANDY ? [0] : [-2, 0, 2]).map(x => { const p = new THREE.PointLight('#9beaf5', 0, HANDY ? 9 : 6, HANDY ? 1.3 : 1.8); p.position.set(x - .55, 3.0, -1.1); lounge.add(p); return p; });
  L.spot = new THREE.SpotLight('#ffd9a0', 0, 9, .5, .9, 1.4); L.spot.position.set(-.4, 6.2, -1.5); L.spot.target.position.set(-.4, 2.6, -2.6); lounge.add(L.spot, L.spot.target);
  // Chesterfield mit echter Knopfheftung
  const samt = std('#22262a', { roughness: .82, sheen: 1, sheenColor: new THREE.Color('#8fa0ab'), sheenRoughness: .42, envMapIntensity: .35 });
  const steppen = (w, h, nx, ny) => { const g = new THREE.PlaneGeometry(w, h, HANDY ? 110 : 190, HANDY ? 26 : 44), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const u = (p.getX(i) / w + .5) * nx, v = (p.getY(i) / h + .5) * ny, a = u + v, b = u - v, fa = Math.abs(((a % 1) + 1) % 1 - .5) * 2, fb = Math.abs(((b % 1) + 1) % 1 - .5) * 2, kissen = Math.pow((1 - Math.pow(fa, 3.2)) * (1 - Math.pow(fb, 3.2)), .5), rand = Math.pow(klemm((.5 - Math.abs(p.getY(i) / h)) * 7), .5); p.setZ(i, kissen * .085 + rand * .07); } g.computeVertexNormals(); return g; };
  const sofa = new THREE.Group(), rs = M(steppen(5.6, 1.02, 13, 2.5), samt, 0, .62, 0), kopf = M(new THREE.CapsuleGeometry(.15, 5.5, 8, 24), samt, 0, 1.13, -.05); kopf.rotation.z = Math.PI / 2; const sitz = M(rbox(5.4, .34, 1.15, .13, 5), samt, 0, .02, .62); sofa.add(rs, kopf, sitz); for (const s of [-1, 1]) { const a = M(new THREE.CapsuleGeometry(.23, 1.0, 8, 26), samt, s * 2.86, .66, .55); a.rotation.x = Math.PI / 2; const b = M(rbox(.4, .8, 1.3, .1), samt, s * 2.86, .22, .5); sofa.add(a, b); } sofa.position.set(.35, 0, -2.0); backe(sofa); lounge.add(sofa);
  // Samtsessel in Cognac
  const cog = std('#c2520f', { roughness: .78, sheen: 1, sheenColor: new THREE.Color('#ffb070'), sheenRoughness: .35, envMapIntensity: .4 }), sessel = new THREE.Group(), prof = new THREE.Shape(); prof.absarc(0, .92, .13, 0, Math.PI); prof.lineTo(-.13, 0); prof.lineTo(.13, 0); { const pts = prof.getPoints(18), g = new THREE.LatheGeometry(pts.map(v => new V2(v.x + .82, v.y)), 60, 0, Math.PI * 1.25); const m = M(g, cog); m.rotation.y = -Math.PI * .125; m.material.side = 2; sessel.add(m); for (const s of [0, 1]) { const a = -Math.PI * .125 + s * Math.PI * 1.25, e = M(new THREE.CapsuleGeometry(.13, .8, 8, 18), cog, Math.sin(a) * .82, .5, Math.cos(a) * .82); sessel.add(e); } sessel.add(M(new THREE.CylinderGeometry(.74, .72, .3, 48), cog, 0, .3, 0)); backe(sessel); }
  L.sessel = [[-3.15, -.38, 1.0, 1.9], [-2.75, -.42, 2.75, 2.3]].map(([x, y, z, r]) => { const s = sessel.clone(); s.position.set(x, y, z); s.rotation.y = r; s.scale.setScalar(1.15); lounge.add(s); return s; });
  const bl = new THREE.PointLight('#2a35ff', 26, 5, 1.7); bl.position.set(-2.3, -.75, .9); lounge.add(bl); if (!HANDY) { const bl2 = new THREE.PointLight('#2a35ff', 14, 4, 1.7); bl2.position.set(3.4, -.6, .2); lounge.add(bl2); }
  // schwarzer Glastisch mit Spiegelbild
  L.spiegel = new THREE.Group(); L.spiegel.scale.y = -1; lounge.add(L.spiegel);
  const tisch = M(new THREE.PlaneGeometry(6.4, 3.4), new THREE.MeshPhysicalMaterial({ color: '#030405', roughness: .08, metalness: 0, transparent: true, opacity: .8, envMapIntensity: .55, clearcoat: 1, clearcoatRoughness: .04 }), .55, 0, .75); tisch.rotation.x = -Math.PI / 2; tisch.renderOrder = 2; const kante = M(rbox(6.4, 4, .05, .02), std('#07090b', { roughness: .35 }), .55, -2.005, 2.46); lounge.add(tisch, kante);
  const boden = M(new THREE.PlaneGeometry(26, 12), std('#0c0e12', { roughness: .3, envMapIntensity: .3 }), 0, -1.05, 2); boden.rotation.x = -Math.PI / 2; lounge.add(boden);
  // Hauptdarsteller
  L.shisha = shisha(true); L.shisha.position.set(1.25, 0, .35); L.shisha.scale.setScalar(.92); lounge.add(L.shisha);
  L.drink = BAR.cocktail(); L.drink.scale.setScalar(.36); L.drink.position.set(-.55, 0, .95); lounge.add(L.drink);
  L.limo = BAR.limo(); L.limo.scale.setScalar(.36); L.limo.position.set(-1.35, 0, .4); lounge.add(L.limo);
  for (const o of [L.shisha, L.drink, L.limo]) o.traverse(x => { if (x.isMesh && x.material.transparent) x.renderOrder = 4; });
  for (const o of [L.shisha, L.drink, L.limo]) ruhig(o); // feste Teile: Lage nur einmal rechnen
  const nf = o => { const k = o.clone(true); k.traverse(x => { if (x.isMesh) x.renderOrder = -1; }); return k; }; for (const o of [L.shisha, L.drink, L.limo]) L.spiegel.add(nf(o)); const skS = L.sky.clone(); L.spiegel.add(skS);
  L.rauch = rauch(2.2, 2.9, '#d9eef4', 1.0); L.rauch.position.set(1.25, 3.2 + 1.45, .35); lounge.add(L.rauch);
  L.glut = schein('#ff5a12', 1.5, .85); L.glut.position.set(1.25, 3.17, .42); lounge.add(L.glut); L.glutLicht = new THREE.PointLight('#ff6a1e', 5, 3.2, 1.8); L.glutLicht.position.set(1.25, 3.45, .5); lounge.add(L.glutLicht);
  L.blau = schein('#1c3cff', .95, .5); L.blau.position.set(1.25, 1.78, .5); lounge.add(L.blau);
  const kerze = (x, z) => { const g = M(lathe([[.0, 0], [.1, 0], [.115, .2], [.112, .2]]), std('#ff9a3c', { roughness: .25, emissive: '#ff7a1a', emissiveIntensity: 1.5, transparent: true, opacity: .85 }), x, 0, z), s = schein('#ff9440', .8, .55); s.position.set(x, .14, z); lounge.add(g, s); }; kerze(-1.0, -.5); kerze(2.35, -.1);
  const key = new THREE.SpotLight('#ffe9cc', 55, 12, .5, .8, 1.6); key.position.set(3.6, 5.2, 4.2); key.target.position.set(1, 1.2, 0); lounge.add(key, key.target); const saum = new THREE.SpotLight('#bfefff', 34, 10, .6, 1, 1.6); saum.position.set(-1.4, 4.2, -1.4); saum.target.position.set(1.2, 1.4, .4); lounge.add(saum, saum.target);
  const st = new THREE.BufferGeometry(), sp = []; for (let i = 0; i < 220; i++) sp.push((Math.random() - .5) * 9, Math.random() * 5, (Math.random() - .5) * 5); st.setAttribute('position', new THREE.Float32BufferAttribute(sp, 3)); L.staub = new THREE.Points(st, new THREE.PointsMaterial({ color: '#ffdca8', size: .014, transparent: true, opacity: .5, blending: THREE.AdditiveBlending, depthWrite: false })); lounge.add(L.staub);
}
function licht(k) { L.halo.color.set('#8fe6f2').multiplyScalar(k * .95); L.skyLicht.forEach(p => p.intensity = (HANDY ? 6.4 : 3.4) * k); L.spot.intensity = 60 * k; }

// ---------- Kamerafahrt: p, Ort, Blick, Versatz (Anteil Bildbreite / -höhe) ----------
const QUER = [[0, [-.1, 1.75, 7.2], [-.1, 1.62, 0], -.17, .0], [.17, [.5, 2.75, 3.6], [1.1, 2.75, 0], -.16, 0], [.34, [1.75, 3.72, 1.75], [1.25, 3.2, .35], -.2, 0], [.5, [2.35, 1.95, 2.35], [1.25, 1.7, .35], -.2, 0], [.64, [.55, .62, 2.35], [1.22, .5, .35], -.2, 0], [.82, [-1.0, .82, 3.1], [-.78, .6, .8], -.2, 0], [.93, [-.7, .5, 2.2], [-.6, .3, .8], -.1, 0], [1, [-.6, .1, 1.5], [-.6, -.6, .9], 0, 0]];
const HOCH = [[0, [.45, 1.8, 11.6], [.45, 1.72, 0], 0, .225], [.17, [.8, 2.8, 5.0], [1.15, 2.7, 0], 0, .13], [.34, [1.7, 3.8, 2.3], [1.25, 3.2, .35], 0, .17], [.5, [2.3, 1.95, 3.3], [1.25, 1.75, .35], 0, .16], [.64, [.6, .7, 3.1], [1.22, .5, .35], 0, .17], [.82, [-1.0, .95, 4.3], [-.9, .62, .8], 0, .17], [.93, [-.7, .5, 2.6], [-.65, .3, .8], 0, .08], [1, [-.6, .1, 1.5], [-.6, -.6, .9], 0, 0]];
const ENDE = { quer: [[-3.2, 2.35, 1.3], [-.3, 2.75, -2.4]], hoch: [[-1.9, 2.4, 2.4], [-.5, 2.95, -2.4]] };
const ort = new V3(), ziel = new V3(), tmp = new V3();
function fahrt(p) { const K = W / H < .9 ? HOCH : QUER; let i = 0; while (i < K.length - 2 && p > K[i + 1][0]) i++; const a = K[i], b = K[i + 1], t = klemm((p - a[0]) / (b[0] - a[0])), e = t * t * (3 - 2 * t); ort.set(...a[1]).lerp(tmp.set(...b[1]), e); ziel.set(...a[2]).lerp(tmp.set(...b[2]), e); return [misch(a[3], b[3], e), misch(a[4], b[4], e)]; }

// ---------- Karte: Objekte sitzen exakt auf ihren Platzhaltern ----------
const bar = new THREE.Scene(); bar.environment = ENV; bar.environmentIntensity = 1.05; const kam2 = new THREE.PerspectiveCamera(22, 1, 1, 100); kam2.position.z = 10 / 2 / Math.tan(11 * Math.PI / 180);
{ const a = new THREE.DirectionalLight('#fff0d8', 2.6); a.position.set(4, 5, 6); const b = new THREE.DirectionalLight('#8fe6ff', 1.8); b.position.set(-6, 2, -3); const c = new THREE.DirectionalLight('#ff7a30', 1.1); c.position.set(-3, -4, 4); bar.add(a, b, c); }
const dinge = $$('[data-ding]').map(el => ({ el, art: el.dataset.ding, g: null, dreh: 0, v: 0, da: 0 }));
function baue(d) { const g = BAR[d.art](), u = g.userData; d.u = u; d.innen = g; g.position.y = -u.h / 2; d.g = G(g); d.g.visible = false; d.sch = schein('#0d3a44', u.h * 1.7, .55); d.sch.position.z = -1.6; d.sch.renderOrder = -5; d.g.add(d.sch); if (!u.heim) ruhig(g); bar.add(d.g); gl.compileAsync(d.g, kam2, bar).catch(() => {}).then(() => { d.fertig = true; }); }
// Getränke in ruhigen Momenten vorbauen, damit beim Scrollen nichts stockt
const warte = f => (window.requestIdleCallback || (g => setTimeout(g, 120)))(f, { timeout: 3000 });
function vorbauen() { const d = dinge.find(x => !x.g); if (!d) return; if (!document.hidden) baue(d); warte(vorbauen); }

// ---------- Eingaben ----------
const maus = new V2(), weich = new V2(); addEventListener('pointermove', e => { if (e.pointerType !== 'touch') maus.set(e.clientX / innerWidth * 2 - 1, e.clientY / innerHeight * 2 - 1); }, { passive: true });
dinge.forEach(d => { let x = null; d.el.addEventListener('pointerdown', e => { x = e.clientX; d.el.setPointerCapture(e.pointerId); d.el.classList.add('greift'); }); d.el.addEventListener('pointermove', e => { if (x === null) return; const n = e.clientX - x; x = e.clientX; d.dreh += n * .011; d.v = n * .011; }); for (const t of ['pointerup', 'pointercancel']) d.el.addEventListener(t, () => { x = null; d.el.classList.remove('greift'); }); });
let lenis = null; if (!RUHE && !HANDY && matchMedia('(pointer: fine)').matches) { lenis = new Lenis({ lerp: .11, wheelMultiplier: 1, anchors: { offset: 0, duration: 1.4 } }); }
window.MONAMI = { lenis };

function groesse() { W = document.documentElement.clientWidth; H = innerHeight; if (HANDY) H = Math.max(H, document.querySelector('.film-fest')?.offsetHeight || H); gl.setDrawingBufferSize(W, H, T.dpr); leinwand.style.height = H + 'px'; kam.aspect = kam2.aspect = W / H; kam2.updateProjectionMatrix(); }
let bw = 0; addEventListener('resize', () => { if (HANDY && innerWidth === bw) return; bw = innerWidth; groesse(); }); bw = innerWidth; groesse();

// ---------- Schleife ----------
const film = document.querySelector('.film'), ende = document.querySelector('.besuch'), titel = $$('.szene'), dunkel = document.querySelector('.blende');
let start = null, t0 = performance.now(), sp = 0, sy = scrollY, p = null;
const flacker = s => s < .5 ? .04 : s < .56 ? 1.1 : s < .7 ? .1 : s < 1.05 ? .16 : s < 1.12 ? 1.05 : s < 1.25 ? .3 : 1;
function bildlauf(jetzt) {
  requestAnimationFrame(bildlauf); if (document.hidden) { t0 = jetzt; return; }
  const roh0 = jetzt - t0, dt = klemm(roh0 / 1000, 0, .05); t0 = jetzt; if (start === null) start = jetzt; const s = (jetzt - start) / 1000; lenis?.raf(jetzt);
  const y = scrollY, tempo = klemm((y - sy) / H, -.2, .2); sy = y; sp += (tempo - sp) * .15; weich.lerp(maus, RUHE ? 0 : 1 - Math.pow(.02, dt));
  const fr = film.getBoundingClientRect(), roh = klemm(-fr.top / (fr.height - innerHeight)); p = p === null || RUHE ? roh : misch(p, roh, 1 - Math.pow(.0009, dt)); if (Math.abs(p - roh) < .0002) p = roh;
  const imFilm = fr.bottom > 2, er = ende.getBoundingClientRect(), amEnde = !imFilm && er.top < innerHeight && er.bottom > 0, t = RUHE ? 2 : s;
  // erst alles messen, dann zeichnen und schreiben: kein doppeltes Layout pro Bild
  for (const d of dinge) d.r = d.el.getBoundingClientRect(); T.bild(roh0);
  gl.setScissorTest(false); gl.clear();
  if (imFilm || amEnde) {
    let ox = 0, oy = 0; const offen = document.documentElement.dataset.offen !== '0';
    if (imFilm) { [ox, oy] = fahrt(p); licht(RUHE ? 1 : flacker(s)); if (!RUHE) { const e = 1 - glatt(0, 2.6, s); ort.z += e * 1.6; ort.y += e * .25; } }
    else { const q = klemm(1 - er.bottom / (er.height + innerHeight)), E = W / H < .9 ? ENDE.hoch : ENDE.quer; ort.set(...E[0]); ort.x += (q - .5) * 2.4; ziel.set(...E[1]); ziel.x += (q - .5) * 1.4; licht(offen ? 1 : .35); }
    kam.position.copy(ort); kam.position.x += weich.x * .16 * (1 - p * .5); kam.position.y -= weich.y * .1 * (1 - p * .5); kam.lookAt(ziel);
    kam.setViewOffset(W, H, ox * W, oy * H, W, H); kam.updateProjectionMatrix();
    L.shisha.userData.tick(t); L.rauch.userData.tick(t); L.rauch.rotation.y = Math.atan2(ort.x - 1.25, ort.z - .35); L.staub.rotation.y = t * .012; const an = RUHE ? 1 : glatt(.9, 2.4, s), f = .9 + .1 * Math.sin(t * 7) * Math.sin(t * 3.1); L.shisha.userData.kohle.uniforms.an.value = an; L.glut.material.opacity = an * f; L.glutLicht.intensity = 5 * an * f; L.drink.rotation.y = t * .25 + p * 5; L.limo.rotation.y = -t * .2 - p * 4;
    if (amEnde) { gl.setScissorTest(true); const o = Math.max(0, er.top), u = Math.min(H, er.bottom); gl.setScissor(0, H - u, W, u - o); } else if (fr.bottom < H) { gl.setScissorTest(true); gl.setScissor(0, H - fr.bottom, W, fr.bottom); }
    gl.render(lounge, kam); gl.setScissorTest(false);
    if (imFilm) { titel.forEach(e => { const [a, b] = e.dataset.von.split(',').map(Number), k = glatt(a - .035, a + .02, p) * (1 - glatt(b - .02, b + .035, p)); const w = (p < (a + b) / 2 ? 1 - k : k - 1).toFixed(3); if (e._w === w) return; e._w = w; e.style.setProperty('--k', k.toFixed(3)); e.style.setProperty('--w', w); e.style.visibility = k < .01 ? 'hidden' : ''; e.inert = k < .3; }); const du = glatt(.92, .995, p).toFixed(3); if (dunkel._o !== du) dunkel.style.opacity = dunkel._o = du; }
  }
  // Karte
  const px = 10 / H; let sicht = false;
  for (const d of dinge) {
    const r = d.r, nah = r.bottom > -H * .15 && r.top < H * 1.15; if (!nah) { if (d.g) d.g.visible = false; d.da = 0; continue; }
    if (!d.g) baue(d); if (!d.fertig) continue; sicht = true; d.g.visible = true; d.da += (1 - d.da) * (RUHE ? 1 : 1 - Math.pow(.03, dt)); const m = Math.min(r.height * .93 * px / d.u.h, r.width * .9 * px / (d.u.breit || d.u.h * .52)), rein = d.da;
    d.g.position.set((r.left + r.width / 2 - W / 2) * px, (H / 2 - r.top - r.height / 2) * px, 0); d.g.scale.setScalar(m * misch(.72, 1, rein));
    d.v *= Math.pow(.1, dt); if (!d.el.classList.contains('greift')) d.dreh += d.v + dt * (RUHE ? 0 : .38 * (d.u.dreh || 1)) + sp * 1.7; if (d.u.heim && !d.el.classList.contains('greift')) d.dreh += (Math.round(d.dreh / Math.PI) * Math.PI - d.dreh) * (1 - Math.pow(.06, dt)); const mitte = (r.top + r.height / 2 - H / 2) / H;
    d.innen.rotation.y = d.dreh + (1 - rein) * -2.4; d.g.rotation.set(.13 + mitte * .42 + weich.y * .07, weich.x * .12, sp * -.5); if (d.u.brett) { d.u.brett.rotation.y = -d.innen.rotation.y; } d.sch.material.opacity = rein; d.u.tick?.(t);
  }
  if (sicht) { if (imFilm && fr.bottom > 0) { gl.setScissorTest(true); gl.setScissor(0, 0, W, Math.max(0, H - fr.bottom)); } gl.autoClear = false; gl.clearDepth(); gl.render(bar, kam2); gl.autoClear = true; gl.setScissorTest(false); }
}
gl.autoClear = true;
kam.position.set(0, 1.8, 7); licht(0);
lounge.traverse(o => { const m = o.material; if (m?.map) gl.initTexture(m.map); });
gl.compileAsync(lounge, kam).catch(() => {}).then(() => { document.documentElement.classList.add('drei'); t0 = performance.now(); requestAnimationFrame(bildlauf); setTimeout(() => warte(vorbauen), 1800); });
