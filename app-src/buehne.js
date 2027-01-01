// Mon'Ami Club – 3D-Bühne der App: eine Leinwand, die in den jeweils aktiven Platzhalter wandert.
import gsap from 'gsap';
import { THREE, V2, TAU, klemm, glatt, HANDY, RUHE, gl, leinwand, ENV, M, G, std, gold, goldmatt, schein, rauch, lathe, kurve, BAR, backe, takt } from './modelle.js';
import { APP } from './dinge.js';
const ART = { ...BAR, ...APP };

leinwand.className = 'welt'; leinwand.setAttribute('aria-hidden', 'true');
gl.toneMappingExposure = 1.12;
const buehne = new THREE.Scene(); buehne.environment = ENV; buehne.environmentIntensity = 1.05;
const kam = new THREE.PerspectiveCamera(24, 1, 1, 120); kam.position.z = 5 / Math.tan(12 * Math.PI / 180);
{ const l = (c, k, x, y, z) => { const d = new THREE.DirectionalLight(c, k); d.position.set(x, y, z); buehne.add(d); }; l('#fff0d8', 2.6, 4, 5, 6); l('#8fe6ff', 1.8, -6, 2, -3); l('#ff7a30', 1.1, -3, -4, 4); }

// ---------- Clubkarte ----------
const METALL = [
  { farbe: '#b9764a', r: .3 }, { farbe: '#c4cbd1', r: .24 }, { farbe: '#e3b661', r: .22 }, { farbe: '#15181b', r: .36 },
];
const tx = (c, srgb = true) => { const t = new THREE.CanvasTexture(c); if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; };
function buerste() { const c = document.createElement('canvas'); c.width = 1024; c.height = 512; const x = c.getContext('2d'); x.fillStyle = '#9a9a9a'; x.fillRect(0, 0, 1024, 512); for (let i = 0; i < 2600; i++) { const v = 110 + Math.random() * 110; x.fillStyle = `rgba(${v},${v},${v},.16)`; x.fillRect(Math.random() * 1024 - 200, Math.random() * 512, 120 + Math.random() * 700, 1); } return c; }
let bt; const entsorge = (...t) => t.forEach(x => x?.dispose());
const KW = 3.37, KH = 2.125, KD = .05;
function karte(o) {
  const m = METALL[o.level] || METALL[0], r = .16, s = new THREE.Shape(), a = KW / 2 - r, b = KH / 2 - r;
  s.absarc(a, b, r, 0, Math.PI / 2); s.absarc(-a, b, r, Math.PI / 2, Math.PI); s.absarc(-a, -b, r, Math.PI, 1.5 * Math.PI); s.absarc(a, -b, r, 1.5 * Math.PI, TAU);
  const rand = new THREE.ExtrudeGeometry(s, { depth: KD, bevelEnabled: true, bevelSize: .012, bevelThickness: .012, bevelSegments: 3, curveSegments: 14 }); rand.translate(0, 0, -KD / 2);
  const flaeche = () => { const g = new THREE.ShapeGeometry(s, 14), p = g.attributes.position, u = g.attributes.uv; for (let i = 0; i < p.count; i++) u.setXY(i, p.getX(i) / KW + .5, p.getY(i) / KH + .5); return g; };
  bt ||= tx(buerste(), false); const vorn = tx(o.vorn), praeg = o.praegung ? tx(o.praegung, false) : null;
  const mv = std('#fff', { map: vorn, metalness: .92, roughness: m.r * 1.5, roughnessMap: bt, bumpMap: praeg, bumpScale: .55, envMapIntensity: 1.35, clearcoat: .55, clearcoatRoughness: .18 });
  const k = G(M(rand, std(o.level === 3 ? '#d9a650' : m.farbe, { metalness: 1, roughness: .2, envMapIntensity: 1.5 })), M(flaeche(), mv, 0, 0, KD / 2 + .0135));
  const hm = new THREE.MeshBasicMaterial({ map: tx(o.hinten), toneMapped: false }), h = M(flaeche(), hm, 0, 0, -KD / 2 - .0135); h.rotation.y = Math.PI; k.add(h);
  const q = schein('#1c6f80', 4.6, .85); q.position.z = -1.4; q.renderOrder = -5; const alles = G(k, q);
  const z = { zeig: 0, dreh: 0 }; let puls = 0;
  alles.userData = { h: KH * 1.42, breit: KW * 1.1, mitte: true, karte: k, hop: 1,
    setze(n) { if (n.vorn) { mv.map.image = n.vorn; mv.map.needsUpdate = true; } if (n.hinten) { hm.map.image = n.hinten; hm.map.needsUpdate = true; } },
    raus() { gsap.killTweensOf(z); entsorge(vorn, praeg, hm.map, mv, hm, ...k.children.map(c => c.geometry)); },
    blitz() { gsap.fromTo(alles.userData, { hop: 0 }, { hop: 1, duration: 1.1, ease: 'power2.out' }); },
    zeige(an, sofort) { gsap.killTweensOf(z); const n = { zeig: an ? 1 : 0, dreh: an ? Math.PI * (RUHE ? 1 : 3) : 0 }; if (sofort || RUHE) Object.assign(z, n); else gsap.to(z, { ...n, duration: an ? 1.55 : .9, ease: an ? 'expo.inOut' : 'power3.inOut' }); },
    tick(t, e) { const f = 1 - z.zeig, w = RUHE ? 0 : 1; k.rotation.set(f * (-.16 + .07 * Math.sin(t * .7) * w - e.y * .5) , f * (.42 * Math.sin(t * .45 + .6) * w + e.x * .75) + z.dreh + e.dreh * f, f * (.05 * Math.sin(t * .5) * w - .06) + z.zeig * Math.PI / 2); k.position.y = f * .07 * Math.sin(t * .9) * w; const hop = this.hop ?? 1; k.scale.setScalar(1 + .12 * Math.sin(Math.PI * hop)); if (hop < 1) k.rotation.y += Math.PI * 2 * glatt(0, 1, hop); q.material.opacity = .55 + .35 * f; } };
  // hochkant gezeigt braucht die Karte andere Maße
  Object.defineProperty(alles.userData, 'mass', { get: () => [KH * 1.42 + (KW * 1.04 - KH * 1.42) * z.zeig, KW * 1.1 + (KH * 1.06 - KW * 1.1) * z.zeig] });
  return alles;
}

// ---------- Glücksrad ----------
function rad(o) {
  const n = o.n, seg = TAU / n, R = 2.3, dreh = new THREE.Group(), t = tx(o.bild);
  const scheibe = M(new THREE.CircleGeometry(R, 120), std('#fff', { map: t, roughness: .42, clearcoat: .7, clearcoatRoughness: .2, envMapIntensity: .55, emissive: '#fff', emissiveMap: t, emissiveIntensity: .3 }), 0, 0, .12);
  const koerper = M(new THREE.CylinderGeometry(R + .02, R + .02, .22, 120), std('#14100d', { roughness: .4 })); koerper.rotation.x = Math.PI / 2;
  dreh.add(koerper, scheibe, M(new THREE.TorusGeometry(R + .03, .07, 18, 140), gold, 0, 0, .12), M(new THREE.TorusGeometry(R * .3, .025, 12, 90), gold, 0, 0, .13));
  const steg = new THREE.BoxGeometry(.022, R * .7, .03), stift = lathe(kurve([[.0, .3], [.05, .27], [.055, .2], [.035, .12], [.05, 0]], 20), 20);
  for (let i = 0; i < n; i++) { const a = (i + .5) * seg, s = M(steg, gold, Math.sin(a) * R * .65, Math.cos(a) * R * .65, .125); s.rotation.z = -a; const p = M(stift, gold, Math.sin(a) * (R - .06), Math.cos(a) * (R - .06), .12); p.rotation.x = Math.PI / 2; dreh.add(s, p); }
  const nabe = M(lathe(kurve([[.6, .0], [.55, .14], [.42, .3], [.2, .4], [.0, .42]], 40)), std('#f0c26a', { metalness: .85, roughness: .24, envMapIntensity: 1.5, emissive: '#8a5210', emissiveIntensity: .4 }), 0, 0, .1); nabe.rotation.x = Math.PI / 2; dreh.add(nabe);
  const stern = ART.stern().children[0]; stern.position.set(0, 0, .55); stern.scale.set(.25, .25, .3); dreh.add(stern);
  // Gewinnerfeld leuchtet nach
  const kf = new THREE.CircleGeometry(R - .02, 40, Math.PI / 2 - seg / 2, seg), feld = M(kf, new THREE.MeshBasicMaterial({ color: '#ffe7b0', transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false }), 0, 0, .135); 
  // Gehäuse mit Lampen
  const haus = M(new THREE.TorusGeometry(R + .32, .2, 24, 160), std('#1b1512', { roughness: .35, clearcoat: 1, metalness: .3 }), 0, 0, .02), saum = M(new THREE.TorusGeometry(R + .53, .035, 12, 160), gold, 0, 0, .03), rueck = M(new THREE.CircleGeometry(R + .4, 90), std('#0c0b0b'), 0, 0, -.14);
  const LN = 36, lampen = new THREE.InstancedMesh(new THREE.SphereGeometry(.07, 16, 12), new THREE.MeshBasicMaterial(), LN), ob = new THREE.Object3D(), fa = new THREE.Color(); for (let i = 0; i < LN; i++) { const a = i * TAU / LN; ob.position.set(Math.sin(a) * (R + .32), Math.cos(a) * (R + .32), .2); ob.updateMatrix(); lampen.setMatrixAt(i, ob.matrix); lampen.setColorAt(i, fa.set('#fff')); }
  // Zeiger mit Federweg
  const zf = new THREE.Shape(); zf.moveTo(0, -.62); zf.bezierCurveTo(-.05, -.4, -.24, -.18, -.24, .04); zf.absarc(0, .04, .24, Math.PI, 0, true); zf.bezierCurveTo(.24, -.18, .05, -.4, 0, -.62); const zg = new THREE.ExtrudeGeometry(zf, { depth: .1, bevelEnabled: true, bevelSize: .03, bevelThickness: .035, bevelSegments: 4, curveSegments: 20 });
  const zeiger = G(M(zg, std('#eafcff', { metalness: .2, roughness: .15, clearcoat: 1, emissive: '#7fe3f2', emissiveIntensity: .55 }), 0, 0, 0), M(new THREE.SphereGeometry(.11, 24, 18), gold, 0, .04, .15)); zeiger.position.set(0, R + .5, .34); zeiger.scale.setScalar(.84);
  const q = schein('#5a2a0c', 8.6, .9); q.position.z = -1.2; q.renderOrder = -5; const q2 = schein('#1c6f80', 5, .7); q2.position.set(0, 2.6, -1); q2.renderOrder = -4;
  backe(dreh); const alles = G(rueck, haus, saum, lampen, dreh, feld, zeiger, q, q2), z = { rot: 0, an: 0, sieg: 0, tempo: 0 }; let alt = 0, feder = 0, laeuft = false, tv = 0;
  alles.userData = { h: (R + .55) * 2 + .5, breit: (R + .6) * 2, mitte: true, get laeuft() { return laeuft; },
    drehe(idx, { tick, fertig }) {
      if (laeuft) return; laeuft = true; gsap.killTweensOf(z); z.sieg = 0;
      const ziel0 = idx * seg + (Math.random() - .5) * seg * .7, jetzt = z.rot, runden = Math.ceil(jetzt / TAU) - (RUHE ? 0 : 7), ziel = runden * TAU + ziel0, ende = () => { laeuft = false; z.rot = ziel; gsap.to(z, { sieg: 1, duration: .5 }); fertig(); };
      if (RUHE) { z.rot = ziel; return setTimeout(ende, 500); }
      let letzt = Math.floor((jetzt / seg) + .5);
      gsap.timeline({ onComplete: ende }).to(z, { rot: jetzt + .22, duration: .45, ease: 'power2.inOut' }).to(z, { rot: ziel, duration: 7.4, ease: 'power4.out', onUpdate() { const s = Math.floor((z.rot / seg) + .5); if (s !== letzt) { letzt = s; feder = 1; tick?.(); } } });
    },
    raus() { gsap.killTweensOf(z); entsorge(t, scheibe.material, ...alles.children.concat(dreh.children).map(c => c.isSprite ? null : c.geometry)); lampen.dispose(); },
    ruhe() { gsap.to(z, { sieg: 0, duration: .4 }); },
    tick(t, e, dt) { if (!laeuft && !z.sieg && !RUHE) z.rot -= dt * .05; const v = Math.abs(z.rot - alt) / Math.max(dt, .001); alt = z.rot; tv += (v - tv) * .2; dreh.rotation.z = z.rot; feder *= Math.pow(.0004, dt); zeiger.rotation.z = feder * .5 * klemm(tv / 3 + .4); feld.material.opacity = z.sieg * (.22 + .2 * Math.sin(t * 7));
      alles.rotation.set(-.1 + e.y * -.12, .1 * Math.sin(t * .4) + e.x * .2, 0);
      const lauf = laeuft ? t * 16 : t * 3; for (let i = 0; i < LN; i++) { const an = z.sieg > .1 ? (Math.floor(t * 6) + i) % 2 : laeuft ? ((i - lauf) % 6 + 6) % 6 < 2 : .35 + .65 * Math.pow(.5 + .5 * Math.sin(i * .7 - t * 1.6), 3); lampen.setColorAt(i, fa.set(i % 2 ? '#ffd79a' : '#bff4ff').multiplyScalar(.18 + 1.5 * an)); } lampen.instanceColor.needsUpdate = true; } };
  return alles;
}

// ---------- Bühnenverwaltung ----------
const vorrat = new Map(), stapel = []; let akt = null, t0 = 0, start = performance.now(), lauf = 0, leer = null;
const T = takt(Math.min(devicePixelRatio || 1, 2), 1, () => akt && groesse(akt)); let mass = '';
const maus = new V2(), weich = new V2();
addEventListener('pointermove', e => { if (e.pointerType !== 'touch') maus.set(e.clientX / innerWidth * 2 - 1, e.clientY / innerHeight * 2 - 1); }, { passive: true });
if (window.DeviceOrientationEvent && !DeviceOrientationEvent.requestPermission) addEventListener('deviceorientation', e => { if (e.gamma == null) return; maus.set(klemm(e.gamma / 35, -1, 1), klemm((e.beta - 45) / 45, -1, 1)); }, { passive: true });

function hole(art, o) {
  if (art === 'karte') return karte(o); if (art === 'rad') return rad(o);
  if (!vorrat.has(art)) vorrat.set(art, ART[art]()); return vorrat.get(art);
}
export const kann = art => art in ART;
function groesse(b) { const r = b.el.getBoundingClientRect(); if (!r.width || !r.height) return; const p = b.rand; b.w = b.el.clientWidth; b.h = b.el.clientHeight; const W = b.w * (1 + 2 * p), H = b.h * (1 + 2 * p); const d = T.dpr, neu = [W, H, d].map(x => Math.round(x * 100)).join(); if (neu !== mass) { mass = neu; gl.setDrawingBufferSize(W, H, d); } Object.assign(leinwand.style, { width: W + 'px', height: H + 'px', left: -b.w * p + 'px', top: -b.h * p + 'px' }); kam.aspect = W / H; kam.updateProjectionMatrix(); b.ph = 10 / (1 + 2 * p); b.pw = b.ph * b.w / b.h; }
function auf(b) {
  if (akt && akt !== b) { buehne.remove(akt.g); akt.ro?.disconnect(); }
  akt = b; if (b.bereit) return los(b);
  // erst Shader und Texturen vorbereiten (das läuft neben der Oberfläche her), dann einblenden: kein Stocken beim Wechsel
  vorbereiten(b.g).then(() => { b.bereit = true; if (akt === b && b.el.isConnected) los(b); });
}
function vorbereiten(g) { g.traverse(o => { for (const m of [o.material].flat()) if (m) for (const k of ['map', 'bumpMap', 'roughnessMap', 'emissiveMap']) if (m[k]?.image && !m[k].userData.da) { m[k].userData.da = 1; gl.initTexture(m[k]); } }); return gl.compileAsync(g, kam, buehne).catch(() => {}); }
function los(b) {
  if (b.inn.parent !== b.g) b.g.add(b.inn); b.el.appendChild(leinwand); buehne.add(b.g); groesse(b); b.ro = new ResizeObserver(() => akt === b && groesse(b)); b.ro.observe(b.el); T.neu(); b.neu = true; zeichne(b, performance.now(), 0); b.el.classList.add('live'); if (!lauf) { t0 = performance.now(); lauf = requestAnimationFrame(schleife); }
}
/** Baut Objekte in ruhigen Momenten vor, damit das Antippen sofort reagiert. */
const warte = f => (window.requestIdleCallback || (g => setTimeout(g, 120)))(f, { timeout: 2500 });
export function waerme(arten) { leer = arten.filter(a => a in ART && !vorrat.has(a)); const n = () => { const a = leer.shift(); if (!a) return; if (document.hidden) return setTimeout(n, 1500); const g = hole(a); vorbereiten(g).then(() => warte(n)); }; if (leer.length) warte(n); }
/** Zeigt ein Objekt im Element. ebene=true legt sich über die aktuelle Bühne (z. B. in einem Blatt) und gibt sie beim Schließen zurück. */
export function zeige(el, art, o = {}) {
  const inn = hole(art, o), u = inn.userData, g = G(inn), b = { el, art, g, u, inn, bereit: false, dreh: o.start ?? 0, v: 0, rand: o.rand ?? .12, x: null, da: RUHE ? 1 : 0, fest: !!u.mitte, k: o.k ?? 1 };
  if (!u.mitte) { inn.position.y = -u.h / 2; if (o.schein !== false) { const s = schein('#0d3a44', u.h * 1.7, .5); s.position.z = -1.6; s.renderOrder = -5; g.add(s); } }
  if (o.ebene && akt) stapel.push(akt); else if (!o.ebene) stapel.length = 0;
  const pd = e => { b.x = e.clientX; b.y = e.clientY; el.setPointerCapture?.(e.pointerId); }, pm = e => { if (b.x === null) return; const n = e.clientX - b.x; b.x = e.clientX; b.dreh += n * .012; b.v = n * .012; }, pu = () => { b.x = null; };
  if (o.greifbar !== false) { el.addEventListener('pointerdown', pd); el.addEventListener('pointermove', pm); el.addEventListener('pointerup', pu); el.addEventListener('pointercancel', pu); }
  auf(b);
  return { u, el, get aktiv() { return akt === b; }, weg() { if (b.weg) return; b.weg = true; setTimeout(() => u.raus?.(), 50); if (akt === b) { buehne.remove(g); b.ro?.disconnect(); leinwand.remove(); el.classList.remove('live'); akt = null; let p; while ((p = stapel.pop())) if (p.el.isConnected) { auf(p); break; } } else { const i = stapel.indexOf(b); if (i > -1) stapel.splice(i, 1); } },
    zu(neu) { if (akt === b) { b.el = neu; auf(b); } else b.el = neu; } };
}
function schleife(jetzt) {
  if (!akt) { lauf = 0; return; } lauf = requestAnimationFrame(schleife);
  const roh = jetzt - t0, dt = klemm(roh / 1000, 0, .05); t0 = jetzt; if (document.hidden || !akt.bereit || !akt.el.isConnected) return;
  // außerhalb des Bildschirms wird nicht gerechnet
  if (!sicht(akt)) { T.neu(); return; }
  if (roh > 0) T.bild(roh); zeichne(akt, jetzt, dt);
}
const sicht = b => { const r = b.el.getBoundingClientRect(); return r.bottom > -40 && r.top < innerHeight + 40 && r.width > 0; };
function zeichne(b, jetzt, dt) {
  const t = RUHE ? 2 : (jetzt - start) / 1000; weich.lerp(maus, RUHE ? 0 : 1 - Math.pow(.02, dt)); b.da += (1 - b.da) * (RUHE ? 1 : 1 - Math.pow(.02, dt)); b.v *= Math.pow(.1, dt);
  const [h, br] = b.u.mass || [b.u.h, b.u.breit || b.u.h * .52], s = Math.min(b.ph * .94 / h, b.pw * .94 / br) * b.k; b.g.scale.setScalar(s * (.7 + .3 * b.da));
  if (b.fest) { if (b.x === null) b.dreh += (Math.round(b.dreh / TAU) * TAU - b.dreh) * (1 - Math.pow(.05, dt)); weich.dreh = b.dreh; b.u.tick(t, { x: weich.x, y: weich.y, dreh: b.dreh + (1 - b.da) * -2.2 }, dt); }
  else { if (b.x === null) b.dreh += b.v + dt * (RUHE ? 0 : .42 * (b.u.dreh || 1)); b.inn.rotation.y = b.dreh + (1 - b.da) * -2.6; b.g.rotation.set(.14 + weich.y * .08, weich.x * .14, 0); if (b.u.brett) b.u.brett.rotation.y = -b.inn.rotation.y; b.u.tick?.(t); }
  gl.render(buehne, kam);
}
export { gsap };

// ---------- Werkbank: Standbilder rechnen (nur beim Bauen benutzt) ----------
export function standbild(art, px, o = {}) {
  const inn = ART[art](), u = inn.userData, g = G(inn); inn.position.y = -u.h / 2; inn.rotation.y = o.dreh ?? .5; g.rotation.x = o.kipp ?? .2; if (u.brett) u.brett.rotation.y = -inn.rotation.y; u.tick?.(o.t ?? 2.2);
  kam.aspect = 1; kam.updateProjectionMatrix(); const s = Math.min(9.0 / u.h, 9.0 / (u.breit || u.h * .52)) * (o.k ?? 1); g.scale.setScalar(s); if (akt) buehne.remove(akt.g); buehne.add(g); gl.setPixelRatio(1); gl.setSize(px, px, false);
  const rt = new THREE.WebGLRenderTarget(px, px, { samples: 4, type: THREE.UnsignedByteType, colorSpace: THREE.SRGBColorSpace }); gl.setRenderTarget(null); gl.render(buehne, kam);
  const c = gl.getContext(), a = new Uint8Array(px * px * 4); c.readPixels(0, 0, px, px, c.RGBA, c.UNSIGNED_BYTE, a); buehne.remove(g); rt.dispose(); let str = ''; for (let i = 0; i < a.length; i += 8192) str += String.fromCharCode.apply(null, a.subarray(i, i + 8192)); return btoa(str);
}
export const arten = Object.keys(ART);
