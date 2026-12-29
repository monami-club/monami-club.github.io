// Mon'Ami – Echtzeit-3D: Lounge (Kamerafahrt) + Getränke (Karte). Alles im Code modelliert, keine fremden Modelle.
import * as THREE from 'three';
import Lenis from 'lenis';
const V2 = THREE.Vector2, V3 = THREE.Vector3, TAU = Math.PI * 2;
// additiv, ohne den Alphakanal der durchsichtigen Leinwand anzufassen
const ADD = { transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.SrcAlphaFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor };
const klemm = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), glatt = (a, b, x) => { x = klemm((x - a) / (b - a)); return x * x * (3 - 2 * x); }, misch = (a, b, t) => a + (b - a) * t;
const RUHE = matchMedia('(prefers-reduced-motion: reduce)').matches, HANDY = matchMedia('(max-width: 860px)').matches;
const $$ = (s, e = document) => [...e.querySelectorAll(s)];

// ---------- Renderer ----------
const leinwand = document.getElementById('welt');
const gl = new THREE.WebGLRenderer({ canvas: leinwand, antialias: true, alpha: true, powerPreference: 'high-performance' });
gl.toneMapping = THREE.ACESFilmicToneMapping; gl.toneMappingExposure = 1.12; gl.setClearColor(0, 0);
let dpr = Math.min(devicePixelRatio || 1, HANDY ? 1.6 : 1.75), W = 1, H = 1;

// Lichtstudio für die Spiegelungen: schmale Softboxen in den Farben der Lounge
function studio() {
  const s = new THREE.Scene(), box = (c, k, w, h, x, y, z) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(k), side: 2 })); m.position.set(x, y, z); m.lookAt(0, 0, 0); s.add(m); };
  s.add(new THREE.Mesh(new THREE.SphereGeometry(20, 24, 16), new THREE.MeshBasicMaterial({ color: '#0b0d0f', side: 1 })));
  box('#ffe2b0', 9, 1.6, 9, -7, 2, 4); box('#ffffff', 11, .7, 8, 7, 3, 3); box('#9fe9ff', 7, 9, .8, 0, 4, -8); box('#ffb066', 5, 3, 3, 3, 9, 2); box('#ff6a1e', 2.4, 4, 3, -6, -3, -4); box('#3347ff', 3, 6, 1.2, 4, -5, 5); box('#ffffff', 5, .35, 7, -2.6, 2, 8);
  const p = new THREE.PMREMGenerator(gl), t = p.fromScene(s, .015).texture; p.dispose(); return t;
}
const ENV = studio();

// ---------- Baukasten ----------
const lathe = (p, n = 72) => new THREE.LatheGeometry(p.map(a => new V2(Math.max(a[0], .0001), a[1])), n);
const kurve = (p, n = 60) => new THREE.SplineCurve(p.map(a => new V2(...a))).getPoints(n).map(v => [v.x, v.y]);
const M = (g, m, x = 0, y = 0, z = 0) => { const k = new THREE.Mesh(g, m); k.position.set(x, y, z); return k; };
const G = (...k) => { const g = new THREE.Group(); g.add(...k.filter(Boolean)); return g; };
const std = (color, o = {}) => new THREE.MeshPhysicalMaterial({ color, roughness: .5, ...o });
const gold = std('#e2b062', { metalness: 1, roughness: .17, envMapIntensity: 1.25 }), goldmatt = std('#b98a45', { metalness: 1, roughness: .36 }), stahl = std('#c9ced2', { metalness: 1, roughness: .2 });
const keramik = std('#2a211d', { roughness: .55, clearcoat: .5 });
// Glas: nur Spiegelung + Randlicht, additiv – funktioniert auch über der durchsichtigen Seite
function glas(tint = '#dff6ff', kraft = 1, flach = false) {
  const m = new THREE.MeshPhysicalMaterial({ color: '#000', roughness: .03, metalness: 0, ior: 1.6, envMapIntensity: 1.7 * kraft, ...ADD, side: THREE.DoubleSide, flatShading: flach, specularIntensity: 1 });
  m.onBeforeCompile = s => { s.uniforms.uT = { value: new THREE.Color(tint) }; s.fragmentShader = 'uniform vec3 uT;\n' + s.fragmentShader.replace('#include <opaque_fragment>', `float fr = pow(1. - abs(dot(normalize(vViewPosition), normal)), 2.6); outgoingLight = outgoingLight * uT + uT * fr * ${(.34 * kraft).toFixed(3)};\n#include <opaque_fragment>`); };
  m.customProgramCacheKey = () => tint + kraft + flach; return m;
}
const GL = glas();
// Flüssigkeit: Farbverlauf von unten nach oben, leuchtet zum Rand hin durch
function saft(farben, y0, y1, o = {}) {
  const m = std('#fff', { roughness: .12, clearcoat: 1, envMapIntensity: .55, ...o }), c = farben.map(x => new THREE.Color(x)); while (c.length < 3) c.push(c[c.length - 1]);
  m.onBeforeCompile = s => { Object.assign(s.uniforms, { a: { value: c[0] }, b: { value: c[1] }, c: { value: c[2] }, r: { value: new V2(y0, y1) } });
    s.vertexShader = 'varying float vH;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvH = position.y;');
    s.fragmentShader = 'varying float vH; uniform vec3 a,b,c; uniform vec2 r;\n' + s.fragmentShader.replace('#include <color_fragment>', 'float hh = clamp((vH-r.x)/(r.y-r.x),0.,1.); vec3 fl = hh<.5 ? mix(a,b,smoothstep(0.,1.,hh*2.)) : mix(b,c,smoothstep(0.,1.,hh*2.-1.)); diffuseColor.rgb *= fl;')
      .replace('#include <opaque_fragment>', 'float kante = pow(1. - abs(dot(normalize(vViewPosition), normal)), 1.5); outgoingLight += fl * (.2 + .5 * kante);\n#include <opaque_fragment>'); };
  m.customProgramCacheKey = () => farben.join() + y0 + y1; return m;
}
const eisM = std('#eaf7ff', { roughness: .08, transparent: true, opacity: .42, envMapIntensity: 1.8, clearcoat: 1 });
function rbox(w, h, d, r = .06, n = 3) { const s = new THREE.Shape(), x = w / 2 - r, y = h / 2 - r; s.absarc(x, y, r, 0, Math.PI / 2); s.absarc(-x, y, r, Math.PI / 2, Math.PI); s.absarc(-x, -y, r, Math.PI, 1.5 * Math.PI); s.absarc(x, -y, r, 1.5 * Math.PI, TAU);
  const g = new THREE.ExtrudeGeometry(s, { depth: d - 2 * r, bevelEnabled: true, bevelSize: r, bevelThickness: r, bevelSegments: n, curveSegments: n * 2 }); g.translate(0, 0, -(d - 2 * r) / 2); g.scale(w / (w + 2 * r) * 1, h / (h + 2 * r), 1); return g; }
const eis = (s, x, y, z, a, b) => { const m = M(rbox(s, s, s, s * .13), eisM, x, y, z); m.rotation.set(a, b, a * .7); return m; };
const wuerfel = (n, r, y, s, k = 1) => Array.from({ length: n }, (_, i) => eis(s, Math.cos(i * 2.4 + k) * r, y + (i % 3) * s * .32, Math.sin(i * 2.4 + k) * r, i * 1.3 + k, i * .8));
function bild(w, h, f) { const c = document.createElement('canvas'); c.width = w; c.height = h; f(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; }
function scheibe(schale, fleisch, r = .42) {
  const t = bild(256, 256, (x, w) => { x.translate(128, 128); x.fillStyle = schale; x.beginPath(); x.arc(0, 0, 128, 0, 7); x.fill(); x.fillStyle = '#fff3d6'; x.beginPath(); x.arc(0, 0, 113, 0, 7); x.fill();
    for (let i = 0; i < 9; i++) { x.save(); x.rotate(i * TAU / 9); const g = x.createRadialGradient(0, 0, 10, 0, 0, 105); g.addColorStop(0, '#fff0c0'); g.addColorStop(.35, fleisch); g.addColorStop(1, fleisch); x.fillStyle = g; x.beginPath(); x.moveTo(0, 9); x.lineTo(-31, 88); x.quadraticCurveTo(0, 116, 31, 88); x.closePath(); x.fill(); x.restore(); } });
  const f = std('#fff', { map: t, roughness: .32, clearcoat: .8, emissive: '#fff', emissiveMap: t, emissiveIntensity: .16 }), g = new THREE.CylinderGeometry(r, r, .07, 48); return M(g, [std(schale, { roughness: .45 }), f, f]);
}
const halm = (x, y, l, nei, c = '#15181a', r = .035) => { const m = M(new THREE.CylinderGeometry(r, r, l, 14), std(c, { roughness: .35, clearcoat: .6 }), x, y, 0); m.rotation.z = nei; return m; };
function blatt(s = .3) { const g = new THREE.PlaneGeometry(1, 1, 8, 10), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const v = p.getY(i) + .5, b = Math.sin(Math.PI * Math.pow(v, .8)) * .36 * (1 + .1 * Math.sin(v * 40)); const u = p.getX(i) * 2; p.setXYZ(i, u * b, v, -Math.abs(u) * .1 + Math.sin(v * 2.4) * .22); } g.computeVertexNormals(); g.scale(s, s, s); return M(g, std('#3f9b46', { roughness: .5, side: 2, emissive: '#1b5a22', emissiveIntensity: .35 })); }
const minze = (n = 6, s = .32) => G(...Array.from({ length: n }, (_, i) => { const b = blatt(s * (.75 + (i % 3) * .18)); b.rotation.set(.45 + (i % 2) * .4, i * 2.1, 0, 'YXZ'); return b; }));
const kreis = (r, m, y) => { const k = M(new THREE.CircleGeometry(r, 48), m, 0, y, 0); k.rotation.x = -Math.PI / 2; return k; };
// Gefäß: Außenprofil -> Glaswand mit Dicke
const gefaess = (p, d = .045, m = GL) => { const innen = p.slice().reverse().map(([r, y]) => [Math.max(r - d, 0), y + (y === p[0][1] ? d * 2 : 0)]); return G(M(lathe(p), m), M(lathe(innen), m)); };

// ---------- Shisha: Gold, Kristallglas, blauer Ring ----------
function shisha(fein = true) {
  const g = new THREE.Group(), n = fein ? 72 : 48;
  // Kristallfuß mit geschliffenen Facetten
  const prof = kurve([[.02, 0], [.44, .01], [.56, .1], [.6, .28], [.55, .5], [.4, .74], [.25, .94], [.19, 1.1], [.2, 1.2]], 14), kristall = lathe(prof, 32), p = kristall.attributes.position;
  for (let i = 0; i < p.count; i++) { const y = p.getY(i), a = Math.floor(i / 15), z = i % 15; if ((a + z) % 2 && y > .04 && y < 1.04) { p.setX(i, p.getX(i) * .945); p.setZ(i, p.getZ(i) * .945); } }
  const kg = kristall.toNonIndexed(); kg.computeVertexNormals();
  const wasser = M(lathe(kurve([[.01, .05], [.4, .06], [.5, .14], [.53, .28], [.49, .47], [.37, .66], [.0, .67]], 40), 48), saft(['#071820', '#256477', '#bfe9f2'], 0, .72, { roughness: .05 }));
  g.add(wasser, M(kg, glas('#e4f6ff', 1.35, true)));
  const perlen = new THREE.InstancedMesh(new THREE.SphereGeometry(.018, 10, 8), std('#dff8ff', { roughness: .05, emissive: '#7fd6e6', emissiveIntensity: .7 }), 34); g.add(perlen); g.userData.perlen = perlen;
  const tauch = M(new THREE.CylinderGeometry(.03, .03, 1, 12), gold, 0, .72, 0); g.add(tauch);
  // Goldsäule
  g.add(M(lathe([[.0, 1.14], [.235, 1.14], [.255, 1.17], [.25, 1.22], [.2, 1.25], [.15, 1.3], [.13, 1.36], [.19, 1.41], [.2, 1.45], [.17, 1.49], [.1, 1.54], [.085, 1.62], [.1, 1.7], [.15, 1.75], [.155, 1.78]], n), gold));
  const blau = std('#123cff', { roughness: .06, clearcoat: 1, emissive: '#0b2bff', emissiveIntensity: 1.15, envMapIntensity: 1.6 }); g.userData.blau = blau;
  g.add(M(lathe(kurve([[.15, 1.78], [.215, 1.84], [.225, 1.93], [.215, 2.02], [.15, 2.08]], 24), n), blau));
  for (let i = 0; i < 12; i++) { const a = i * TAU / 12, k = M(new THREE.OctahedronGeometry(.034), glas('#ffffff', 2.2, true), Math.cos(a) * .232, 1.93, Math.sin(a) * .232); k.scale.y = 1.7; g.add(k); }
  g.add(M(lathe([[.155, 2.08], [.16, 2.11], [.1, 2.16], [.08, 2.24], [.075, 2.4], [.11, 2.46], [.115, 2.5], [.075, 2.55], [.065, 2.7], [.1, 2.78], [.13, 2.82], [.06, 2.85]], n), gold));
  // Teller mit Rand, Kopf, Aufsatz
  g.add(M(lathe([[.0, 2.8], [.2, 2.8], [.42, 2.79], [.56, 2.82], [.6, 2.865], [.585, 2.88], [.54, 2.845], [.4, 2.815], [.1, 2.82]], n), gold));
  g.add(M(lathe(kurve([[.075, 2.84], [.09, 2.95], [.12, 3.02], [.22, 3.1], [.25, 3.2], [.255, 3.27]], 30), n), keramik));
  g.add(M(lathe([[.0, 3.25], [.27, 3.25], [.285, 3.27], [.285, 3.36], [.27, 3.38], [.25, 3.38], [.25, 3.3], [.0, 3.3]], n), stahl));
  // Kohle: Asche außen, Glut in den Rissen
  const kohle = new THREE.ShaderMaterial({ uniforms: { t: { value: 0 }, an: { value: 1 } }, vertexShader: 'varying vec3 p; varying vec3 n; void main(){ p=position*7.+instanceMatrix[3].xyz*9.; n=normalize(normalMatrix*mat3(instanceMatrix)*normal); gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.); }',
    fragmentShader: `varying vec3 p; varying vec3 n; uniform float t, an;
      float h(vec3 q){ return fract(sin(dot(q,vec3(17.1,113.7,71.3)))*43758.5); }
      float ns(vec3 q){ vec3 i=floor(q),f=fract(q); f=f*f*(3.-2.*f); return mix(mix(mix(h(i),h(i+vec3(1,0,0)),f.x),mix(h(i+vec3(0,1,0)),h(i+vec3(1,1,0)),f.x),f.y),mix(mix(h(i+vec3(0,0,1)),h(i+vec3(1,0,1)),f.x),mix(h(i+vec3(0,1,1)),h(i+vec3(1,1,1)),f.x),f.y),f.z); }
      void main(){ float a=ns(p*1.3)*.6+ns(p*3.1)*.28+ns(p*7.)*.12; float puls=.82+.18*sin(t*1.7+p.x)+.1*ns(vec3(t*2.,p.xy)); float glut=smoothstep(.42,.72,a+.1*sin(t*.6+p.z))*puls*an; float fein=ns(p*13.)*.5+ns(p*29.)*.5; float asche=(.05+.30*ns(p*4.)*fein*1.5)*(.45+.55*max(0.,n.y)); glut*=.55+.9*fein;
        vec3 c=mix(vec3(asche*.95,asche*.92,asche*.9),mix(vec3(1.,.13,.01)*1.5,vec3(1.,.5,.1)*1.7,smoothstep(.45,1.,glut)),smoothstep(.05,.5,glut)); gl_FragColor=vec4(c,1.); #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`.replace('1.); #include', '1.);\n#include') });
  const ks = new THREE.InstancedMesh(rbox(.17, .17, .17, .022, 2), kohle, 3), o = new THREE.Object3D(); [[-.1, 3.4, .06, .3], [.1, 3.4, .05, -.5], [0, 3.405, -.11, .9]].forEach((k, i) => { o.position.set(k[0], k[1], k[2]); o.rotation.set(0, k[3], i === 1 ? .12 : 0); o.updateMatrix(); ks.setMatrixAt(i, o.matrix); }); g.add(ks); g.userData.kohle = kohle;
  // Schlauch
  const s = [[.2, 1.42, 0], [.42, 1.5, .05], [.78, 1.3, .2], [1.02, .7, .4], [.95, .18, .7], [.55, .07, 1.0], [.05, .07, 1.12]].map(v => new V3(...v)), rohr = new THREE.CatmullRomCurve3(s);
  g.add(M(new THREE.TubeGeometry(rohr, fein ? 110 : 60, .042, 12), std('#16181b', { roughness: .62, sheen: 1, sheenColor: new THREE.Color('#5a6b86'), sheenRoughness: .4 })));
  const an = M(new THREE.CylinderGeometry(.05, .07, .16, 20), gold, .2, 1.43, 0); an.rotation.z = -1.35; const griff = M(lathe(kurve([[.045, 0], [.06, .1], [.045, .3], [.055, .48], [.03, .7], [.022, .8]], 30), 24), gold, .07, .075, 1.12); griff.rotation.z = Math.PI / 2 + .02; griff.rotation.y = .1; g.add(an, griff);
  g.userData.tick = t => { kohle.uniforms.t.value = t; const m = o.matrix; for (let i = 0; i < 34; i++) { const l = (t * (.22 + (i % 5) * .05) + i * .37) % 1, a = i * 2.4 + t * .4; o.position.set(Math.cos(a) * .07 * (1 + l * 2.2), .12 + l * .53, Math.sin(a) * .07 * (1 + l * 2.2)); o.scale.setScalar((.5 + (i % 4) * .28) * Math.min(1, l * 6) * (l > .96 ? 0 : 1)); o.rotation.set(0, 0, 0); o.updateMatrix(); perlen.setMatrixAt(i, m); } o.scale.setScalar(1); perlen.instanceMatrix.needsUpdate = true; };
  g.userData.tick(0); return g;
}

// ---------- Rauch: ein Shader-Vorhang ----------
const RAUSCH = `float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);} float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);} float fbm(vec2 p){float a=.5,s=0.;for(int i=0;i<4;i++){s+=a*n(p);p=mat2(1.6,1.2,-1.2,1.6)*p;a*=.5;}return s;}`;
function rauch(b, h, farbe = '#cfe6ee', kraft = .5) {
  const m = new THREE.ShaderMaterial({ ...ADD, side: 2, uniforms: { t: { value: 0 }, f: { value: new THREE.Color(farbe) }, k: { value: kraft } }, vertexShader: 'varying vec2 u; void main(){u=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: `varying vec2 u; uniform float t,k; uniform vec3 f; ${RAUSCH}
    void main(){ float y=u.y; float x=(u.x-.5); float s=t*.32; x+=(fbm(vec2(y*2.2-s,1.7+t*.03))-.47)*.95*smoothstep(0.,.75,y)*(.35+y); float w=.016+.17*y*y; float d=0.; for(int i=0;i<3;i++){ float fi=float(i); float o=(n(vec2(y*4.6-s*2.+fi*7.,fi*3.+t*.08))-.5)*(.03+.42*y); d+=smoothstep(w*(.55+.3*fi),0.,abs(x-o))*(.62-.16*fi); }
      d*=.45+.9*fbm(vec2(x*5.+3.,y*4.-s*2.4)); d*=smoothstep(0.,.03,y)*pow(1.-y,1.25); gl_FragColor=vec4(f*d*k,1.); }` });
  const k = M(new THREE.PlaneGeometry(b, h), m, 0, h / 2, 0); k.userData.tick = t => m.uniforms.t.value = t; k.renderOrder = 9; return k;
}
const schein = (farbe, r, k = 1) => { const t = bild(128, 128, x => { const g = x.createRadialGradient(64, 64, 0, 64, 64, 64); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(.25, 'rgba(255,255,255,.42)'); g.addColorStop(.6, 'rgba(255,255,255,.08)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, 128, 128); }); const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, color: new THREE.Color(farbe).multiplyScalar(k), ...ADD })); s.scale.setScalar(r); s.renderOrder = 8; return s; };

// ---------- Getränke ----------
const BAR = {
  shisha: () => { const s = shisha(false), r = rauch(1.7, 2.2, '#cfe6ee', .4); r.position.y = 4.5; const q = schein('#ff5a14', 1.3, .7); q.position.y = 3.45; const g = G(s, r, q); g.userData = { h: 4.6, tick: t => { s.userData.tick(t); r.userData.tick(t); }, brett: r }; return g; },
  cocktail: () => { const p = kurve([[.34, .84], [.5, 1.0], [.56, 1.35], [.44, 1.85], [.42, 2.15], [.52, 2.6], [.62, 2.95]], 50), fuss = kurve([[.0, 0], [.46, .02], [.44, .06], [.12, .14], [.07, .3], [.07, .55], [.16, .74], [.34, .84]], 40);
    const f = M(lathe([[.0, .9], ...kurve([[.3, .9], [.46, 1.04], [.515, 1.35], [.4, 1.85], [.38, 2.15], [.46, 2.55]], 40), [.0, 2.55]]), saft(['#e8172c', '#ff6a12', '#ffd23c'], .9, 2.5)); const o = scheibe('#ff8a12', '#ff9d2b', .42); o.rotation.set(Math.PI / 2, 0, .35); o.position.set(.55, 3.0, 0);
    const k = M(new THREE.SphereGeometry(.13, 24, 18), std('#c40f1c', { roughness: .12, clearcoat: 1, emissive: '#5a0008' }), -.18, 2.72, .24); return Object.assign(G(M(lathe(fuss), GL), gefaess(p), f, ...wuerfel(5, .2, 2.5, .27), o, k, halm(-.12, 2.45, 2.4, .16)), { userData: { h: 3.5 } }); },
  alkoholfrei: () => { const p = [[.0, 0], [.46, 0], [.5, .04], [.56, 2.6], [.57, 2.62]], f = M(lathe([[.0, .14], [.44, .14], [.505, 2.2], [.0, 2.2]]), saft(['#ff2f6d', '#ff6f91', '#ffd0c2'], .14, 2.2)); const m = minze(7, .5); m.position.set(-.12, 2.35, .1); const z = scheibe('#7dbb2a', '#bfe04a', .36); z.rotation.set(Math.PI / 2, 0, .3); z.position.set(.52, 2.62, 0); return Object.assign(G(gefaess(p), f, ...wuerfel(6, .24, 2.1, .3), m, z, halm(.16, 2.3, 2.3, -.13, '#f3dbab')), { userData: { h: 3.2 } }); },
  shake: () => { const p = kurve([[.0, 0], [.42, .0], [.4, .08], [.2, .18], [.2, .3], [.38, .5], [.5, 1.1], [.58, 2.2], [.62, 2.5]], 60), f = M(lathe([[.0, .42], ...kurve([[.24, .42], [.44, 1.1], [.53, 2.2], [.565, 2.42]], 30), [.0, 2.42]]), saft(['#8a5a38', '#c9986c', '#f0d9b8'], .42, 2.4, { roughness: .35 }));
    const sahne = new THREE.Group(), sm = std('#fff6e8', { roughness: .5, sheen: 1, emissive: '#6b5c48', emissiveIntensity: .25 }); for (let i = 0; i < 3; i++) { const r = .43 - i * .13, t = M(new THREE.TorusGeometry(r, .17 - i * .02, 18, 48), sm, 0, 2.52 + i * .2, 0); t.rotation.x = Math.PI / 2 + .06 * (i - 1); sahne.add(t); } const sp = M(lathe(kurve([[.2, 0], [.17, .12], [.07, .28], [.0, .4]], 20), 32), sm, 0, 2.95, 0); sahne.add(sp, M(new THREE.SphereGeometry(.4, 28, 18), sm, 0, 2.5, 0));
    const w = std('#3a1d10', { roughness: .4, clearcoat: .6 }), kugeln = Array.from({ length: 16 }, (_, i) => { const a = i * 2.4, r = .52 - (i % 3) * .13; const k = M(new THREE.BoxGeometry(.05, .14, .05), w, Math.cos(a) * r, 2.68 + (i % 3) * .2, Math.sin(a) * r); k.rotation.set(i, i * 2, i * 3); return k; }); const kr = std('#1a1210', { roughness: .7 }), keks = G(M(new THREE.CylinderGeometry(.33, .33, .07, 40), kr, 0, .08, 0), M(new THREE.CylinderGeometry(.3, .3, .08, 40), sm), M(new THREE.CylinderGeometry(.33, .33, .07, 40), kr, 0, -.08, 0)); keks.position.set(.33, 3.05, .05); keks.rotation.set(1.35, .2, -.4); return Object.assign(G(M(lathe(p), GL), f, sahne, ...kugeln, keks, halm(-.25, 3.0, 1.6, .2, '#c75a1d', .055)), { userData: { h: 3.8 } }); },
  limo: () => { const p = kurve([[.0, 0], [.5, 0], [.55, .1], [.55, 1.35], [.5, 1.6], [.33, 1.95], [.31, 2.2], [.36, 2.28]], 70), f = M(lathe([[.0, .1], [.48, .1], [.505, .2], [.505, 1.35], [.47, 1.55], [.0, 1.56]]), saft(['#f08a1c', '#ffae3d', '#ffe39a'], .1, 1.56)); const z = scheibe('#ffcf1f', '#ffe25a', .44); z.rotation.set(Math.PI / 2, 0, -.15); z.position.set(.36, 2.42, .02); const m = minze(8, .5); m.position.set(-.05, 2.02, .06); return Object.assign(G(gefaess(p), f, ...wuerfel(4, .2, 1.5, .28), z, m, halm(-.1, 2.0, 2.5, .12)), { userData: { h: 3.1 } }); },
  soft: () => { const p = kurve([[.0, 0], [.4, 0], [.44, .05], [.44, .5], [.52, 1.2], [.6, 2.3]], 50), f = M(lathe([[.0, .12], ...kurve([[.37, .12], [.39, .5], [.47, 1.2], [.55, 2.0]], 30), [.0, 2.0]]), saft(['#1a0502', '#4a1206', '#a8431a'], .12, 2.05)); const z = scheibe('#ffcf1f', '#ffe25a', .38); z.rotation.set(Math.PI / 2, 0, .2); z.position.set(.55, 2.35, 0); const b = new THREE.InstancedMesh(new THREE.SphereGeometry(.02, 8, 6), std('#ffd9b0', { emissive: '#a0633a', emissiveIntensity: .6 }), 40), o = new THREE.Object3D(); const g = G(gefaess(p), f, ...wuerfel(6, .24, 1.9, .32), z, b, halm(-.15, 2.2, 2.3, .15, '#b14c15')); g.userData = { h: 2.9, tick: t => { for (let i = 0; i < 40; i++) { const l = (t * .25 + i * .173) % 1, a = i * 2.4, y = .2 + l * 1.75, r = misch(.385, .55, l); o.position.set(Math.cos(a) * r, y, Math.sin(a) * r); o.updateMatrix(); b.setMatrixAt(i, o.matrix); } b.instanceMatrix.needsUpdate = true; } }; g.userData.tick(0); return g; },
  saft: () => { const p = [[.0, 0], [.4, 0], [.44, .05], [.54, 2.0], [.55, 2.02]], f = M(lathe([[.0, .12], [.385, .12], [.485, 1.75], [.0, 1.75]]), saft(['#ff7a00', '#ff9c12', '#ffc23a'], .12, 1.75, { roughness: .3 })); const h = M(new THREE.SphereGeometry(.52, 40, 24, 0, TAU, 0, Math.PI / 2), std('#ff8a12', { roughness: .5, clearcoat: .4 }), .92, .36, .3), d = scheibe('#ff8a12', '#ff9d2b', .52); d.rotation.set(1.2, 0, -.35); d.position.copy(h.position); h.rotation.set(1.2 + Math.PI, 0, .35); h.rotation.copy(d.rotation); h.rotateX(Math.PI); const z = scheibe('#ff8a12', '#ff9d2b', .38); z.rotation.set(Math.PI / 2, 0, .2); z.position.set(-.5, 2.05, 0); return Object.assign(G(gefaess(p), f, h, d, z, halm(.12, 1.95, 2.1, -.14, '#f3dbab')), { userData: { h: 2.8 } }); },
  tee: () => { const p = kurve([[.0, 0], [.34, 0], [.4, .08], [.36, .4], [.3, .75], [.36, 1.15], [.46, 1.5]], 50), f = M(lathe([[.0, .1], ...kurve([[.31, .1], [.35, .2], [.31, .45], [.255, .75], [.31, 1.12], [.35, 1.28]], 30), [.0, 1.28]]), saft(['#a84a08', '#d98a1e', '#f0c04a'], .1, 1.3)); const m = minze(8, .46); m.position.y = 1.24; const u = M(lathe([[.0, 0], [.5, .0], [.82, .1], [.86, .14], [.82, .15], [.5, .05], [.0, .05]]), gold, 0, -.06, 0); const r = rauch(1.3, 1.9, '#e8f2f4', .42); r.position.y = 2.2; const w = eis(.2, .62, .16, .2, 0, .5); w.material = std('#fff', { roughness: .7 }); const g = G(u, gefaess(p), f, m, r, w); g.userData = { h: 2.5, tick: t => r.userData.tick(t), brett: r }; return g; },
  bier: () => { const p = kurve([[.0, 0], [.42, 0], [.44, .06], [.36, .3], [.4, .8], [.54, 1.8], [.58, 2.35], [.55, 2.75]], 60), f = M(lathe([[.0, .16], ...kurve([[.33, .16], [.31, .32], [.35, .8], [.49, 1.8], [.53, 2.25]], 40), [.0, 2.25]]), saft(['#c26a06', '#eda31c', '#ffd35e'], .16, 2.25)); const s = M(lathe([[.0, 2.24], [.53, 2.24], [.525, 2.6], [.52, 2.78], [.44, 2.9], [.25, 2.96], [.0, 2.97]]), std('#fff8e6', { roughness: .85, emissive: '#7a6a48', emissiveIntensity: .3 })); const b = new THREE.InstancedMesh(new THREE.SphereGeometry(.017, 8, 6), std('#fff3c8', { emissive: '#d8a23c', emissiveIntensity: .8 }), 60), o = new THREE.Object3D(); const g = G(gefaess(p, .04), f, s, b); g.userData = { h: 3.05, tick: t => { for (let i = 0; i < 60; i++) { const l = (t * .3 + i * .137) % 1, a = i * 2.4, y = .35 + l * 1.85; o.position.set(Math.cos(a) * misch(.325, .535, l), y, Math.sin(a) * misch(.325, .535, l)); o.updateMatrix(); b.setMatrixAt(i, o.matrix); } b.instanceMatrix.needsUpdate = true; } }; g.userData.tick(0); return g; },
  whisky: () => { const aus = lathe([[.0, 0], [.6, 0], [.64, .05], [.68, 1.45], [.69, 1.5]], 14).toNonIndexed(); aus.computeVertexNormals(); const f = M(lathe([[.0, .24], [.56, .24], [.6, .92], [.0, .92]]), saft(['#7a2c04', '#c8640e', '#f2a53a'], .24, .92)); const e = eis(.62, -.05, 1.0, 0, .3, .5), k = M(new THREE.TorusGeometry(.3, .07, 12, 40, 3.6), std('#ff8a12', { roughness: .45 }), .45, 1.45, .1); k.scale.z = .35; k.rotation.set(.3, .4, .6); return Object.assign(G(M(aus, glas('#ffeccb', 1.5, true)), M(lathe([[.0, .2], [.57, .2], [.63, 1.49]]), GL), f, e, k), { userData: { h: 2.0 } }); },
  shots: () => { const eins = (x, z, c) => { const g = G(gefaess([[.0, 0], [.21, 0], [.23, .04], [.32, .98], [.325, 1]], .035), M(lathe([[.0, .16], [.195, .16], [.268, .82], [.0, .82]]), saft(c, .16, .82))); g.position.set(x, .12, z); return g; }; const b = M(rbox(2.16, .12, .78, .05), std('#3a2114', { roughness: .45, clearcoat: .7 }), 0, .05, 0); const z = scheibe('#7dbb2a', '#c7e85a', .26); z.rotation.set(1.15, 0, .4); z.position.set(.72, 1.12, .02); return Object.assign(G(b, eins(-.7, 0, ['#0b7a3c', '#24b45c', '#a8f0b8']), eins(0, 0, ['#5c1e02', '#b4540c', '#f0a040']), eins(.7, 0, ['#c8d4d8', '#e6f0f2', '#ffffff']), z), { userData: { h: 2.35 } }); },
  snacks: () => { const s = M(lathe(kurve([[.0, 0], [.42, 0], [.46, .05], [.8, .34], [1.02, .72], [1.06, .8], [.98, .74], [.76, .4], [.4, .12], [.0, .1]], 60)), std('#14181a', { roughness: .18, clearcoat: 1 })), r = M(new THREE.TorusGeometry(1.045, .022, 10, 80), gold, 0, .79, 0); r.rotation.x = Math.PI / 2; const t = new THREE.Shape(); t.moveTo(0, .42); t.quadraticCurveTo(.26, .06, .42, -.3); t.quadraticCurveTo(0, -.4, -.42, -.3); t.quadraticCurveTo(-.26, .06, 0, .42); const g = new THREE.ExtrudeGeometry(t, { depth: .03, bevelEnabled: true, bevelSize: .02, bevelThickness: .02, bevelSegments: 2, curveSegments: 10 }), p = g.attributes.position; for (let i = 0; i < p.count; i++) p.setZ(i, p.getZ(i) + Math.pow(p.getX(i), 2) * .7 - Math.pow(p.getY(i), 2) * .3); g.computeVertexNormals();
    const c = [std('#f0a92c', { roughness: .72, emissive: '#7a3c00', emissiveIntensity: .35 }), std('#e08a1c', { roughness: .72, emissive: '#6a2c00', emissiveIntensity: .35 }), std('#ffc24a', { roughness: .72, emissive: '#7a4c00', emissiveIntensity: .3 })]; const n = Array.from({ length: 22 }, (_, i) => { const a = i * 2.4, q = Math.sqrt(i / 22) * .6, m = M(g, c[i % 3], Math.cos(a) * q, 1.12 - q * .36 + (i % 4) * .05, Math.sin(a) * q); m.rotation.set(-1.1 + Math.sin(i * 5) * .7, a, Math.cos(i * 3) * .9); return m; }); const st = Array.from({ length: 9 }, (_, i) => { const m = M(new THREE.CylinderGeometry(.032, .032, 1.5, 10), std('#8a4a1c', { roughness: .5, clearcoat: .4 }), -.35 + (i % 3) * .1, 1.3, -.3 + Math.floor(i / 3) * .1); m.rotation.set(-.25 + i * .05, 0, .35 - (i % 3) * .17); return m; }); return Object.assign(G(s, r, ...n, ...st), { userData: { h: 2.25, breit: 2.2 } }); },
  // fünf Sterne: die Reihe bleibt stehen, jeder Stern dreht sich um sich selbst
  sterne: () => { const v = [], rim = Array.from({ length: 10 }, (_, i) => { const a = Math.PI / 2 + i * Math.PI / 5, r = i % 2 ? .235 : .52; return [Math.cos(a) * r, Math.sin(a) * r, 0]; }); rim.forEach((a, i) => { const b = rim[(i + 1) % 10]; v.push(0, 0, .17, ...a, ...b, 0, 0, -.17, ...b, ...a); }); const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); g.computeVertexNormals();
    const m = std('#ffc766', { metalness: .82, roughness: .3, envMapIntensity: 1.5, flatShading: true, emissive: '#b06a10', emissiveIntensity: .42 }), st = Array.from({ length: 5 }, (_, i) => M(g, m, (i - 2) * 1.1, .62 - Math.pow(i - 2, 2) * .035, 0)), reihe = G(...st), k = G(reihe); return Object.assign(k, { userData: { h: 1.25, breit: 5.6, dreh: 1e-6, heim: true, brett: reihe, tick: t => st.forEach((s, i) => { const w = RUHE ? 0 : glatt(0, 1, ((t * .22 - i * .045) % 1) * 3.2); s.rotation.y = k.rotation.y + w * Math.PI * 2 + (i - 2) * .1; }) } }); },
  ball: () => { const f = (1 + Math.sqrt(5)) / 2, p = [], q = []; for (const a of [-1, 1]) for (const b of [-f, f]) p.push(new V3(0, a, b), new V3(a, b, 0), new V3(b, 0, a)); p.forEach(v => v.normalize()); for (const a of [-1, 1]) for (const b of [-1, 1]) { for (const c of [-1, 1]) q.push(new V3(a, b, c)); q.push(new V3(0, a / f, b * f), new V3(a / f, b * f, 0), new V3(b * f, 0, a / f)); } q.forEach(v => v.normalize());
    const g = new THREE.IcosahedronGeometry(1, HANDY ? 40 : 64), a = g.attributes.position, c = new Float32Array(a.count * 3), v = new V3(); for (let i = 0; i < a.count; i++) { v.fromBufferAttribute(a, i).normalize(); let e = -2, z = -2, sw = false; for (const n of p) { const d = v.dot(n) - .021; if (d > e) { z = e; e = d; sw = true; } else if (d > z) z = d; } for (const n of q) { const d = v.dot(n); if (d > e) { z = e; e = d; sw = false; } else if (d > z) z = d; } const naht = glatt(0, .022, e - z), k = sw ? .025 : .86; c[i * 3] = c[i * 3 + 1] = c[i * 3 + 2] = k * (.35 + .65 * naht); v.multiplyScalar(1 - .028 * (1 - naht)); a.setXYZ(i, v.x, v.y, v.z); } g.setAttribute('color', new THREE.BufferAttribute(c, 3)); const m = std('#fff', { vertexColors: true, roughness: .34, clearcoat: .7, clearcoatRoughness: .25 }); let k; try { g.deleteAttribute('uv'); } catch {} g.computeVertexNormals(); k = M(g, m, 0, 1.05, 0); return Object.assign(G(k), { userData: { h: 2.1, dreh: 2 } }); },
};

// ---------- Lounge ----------
const lounge = new THREE.Scene(); lounge.environment = ENV; lounge.environmentIntensity = .75; lounge.background = new THREE.Color('#0a0c0e'); lounge.fog = new THREE.FogExp2('#0a0c0e', .035);
const kam = new THREE.PerspectiveCamera(36, 1, .05, 60);
const L = {};
{
  const putz = bild(1024, 1024, (x, w, h) => { x.fillStyle = '#565d62'; x.fillRect(0, 0, w, h); for (let i = 0; i < 2600; i++) { const r = 10 + Math.random() * 110; x.globalAlpha = .035; x.fillStyle = Math.random() < .5 ? '#2f3438' : '#7c848a'; x.beginPath(); x.ellipse(Math.random() * w, Math.random() * h, r, r * .3, Math.random() * 3, 0, 7); x.fill(); } }); putz.wrapS = putz.wrapT = 1000;
  const wand = M(new THREE.PlaneGeometry(26, 11), std('#8d9499', { map: putz, bumpMap: putz, bumpScale: 1.4, roughness: .92, envMapIntensity: .12 }), 0, 4, -2.6); lounge.add(wand);
  // echte Wand-Skyline, vom Foto abgenommen (Koordinaten im Bildraster 1588 x 468)
  const P = [0,292,12,282,16,262,17,236,20,236,21,262,25,282,40,300,46,330,46,380,52,380,56,352,66,344,69,328,72,344,82,354,86,395,98,395,101,354,110,344,113,328,116,344,126,354,132,378,138,378,140,312,152,292,162,280,165,222,168,280,180,292,194,312,198,380,206,380,210,356,219,346,222,330,225,346,234,358,239,390,247,390,247,322,260,316,376,316,378,340,386,340,390,328,404,318,406,274,414,256,418,280,440,312,441,412,447,412,447,232,455,228,478,246,488,268,488,386,518,386,518,268,530,266,532,238,544,238,546,230,558,230,560,408,572,408,574,350,578,316,582,316,588,350,588,408,606,408,606,320,614,270,630,232,650,224,672,220,674,188,742,188,744,405,784,405,800,360,816,290,822,286,834,90,828,70,834,55,838,50,840,26,842,50,850,60,852,72,846,90,858,284,864,290,884,354,900,404,928,406,928,212,966,188,980,188,984,168,990,188,992,262,1008,258,1022,266,1024,408,1030,408,1030,268,1044,258,1080,258,1092,268,1094,396,1103,396,1103,340,1107,320,1112,340,1118,345,1118,410,1144,412,1146,428,1157,428,1157,235,1219,235,1221,286,1250,286,1252,408,1266,408,1266,286,1292,286,1294,408,1304,408,1304,284,1330,282,1364,296,1366,276,1410,276,1412,320,1420,352,1452,352,1456,294,1470,306,1536,308,1536,420,1552,420,1556,392,1574,390,1578,384,1586,392,1588,462,0,452];
  const LO = [[290,428,290,376,298,364,315,360,332,364,340,376,340,428],[826,354,834,305,850,305,860,354],[795,436,800,408,890,408,892,436],[806,402,822,384,860,384,878,402],[1219,408,1219,336,1228,336,1231,408]];
  const sk = 5.2 / 1588, pfad = a => { const r = []; for (let i = 0; i < a.length; i += 2) r.push(new V2((a[i] - 794) * sk, (462 - a[i + 1]) * sk)); return r; }, form = new THREE.Shape(pfad(P)); LO.forEach(l => form.holes.push(new THREE.Path(pfad(l))));
  const sg = new THREE.ExtrudeGeometry(form, { depth: .05, bevelEnabled: true, bevelSize: .004, bevelThickness: .004, bevelSegments: 1 }); L.sky = new THREE.Group(); L.sky.position.set(-.55, 2.2, -2.42);
  L.sky.add(M(sg, std('#07090a', { roughness: .42, metalness: .4, envMapIntensity: .8 })));
  // Lichtschein hinter der Skyline
  const zeich = (x, e) => { x.beginPath(); for (let i = 0; i < P.length; i += 2) x[i ? 'lineTo' : 'moveTo'](218 + P[i] / 1588 * 1612, 260 + P[i + 1] / 1588 * 1612); x.closePath(); x.fill(); if (e) { x.lineWidth = e; x.lineJoin = 'round'; x.stroke(); } };
  const hell = bild(2048, 1000, (x, w, h) => { x.fillStyle = '#000'; x.fillRect(0, 0, w, h); x.globalCompositeOperation = 'lighter'; x.fillStyle = x.strokeStyle = '#fff'; const weich = 'filter' in x; for (const [b, e, a] of [[70, 60, .34], [30, 26, .5], [11, 12, .75], [4, 5, .7]]) { if (weich) { x.filter = `blur(${b}px)`; x.globalAlpha = a; zeich(x, e); } else for (let k = 0; k < 14; k++) { x.globalAlpha = a / 11; zeich(x, e + k * b * .3); } } x.filter = 'none'; });
  const bb = 5.2 * 2048 / 1612, bh = bb * 1000 / 2048; L.halo = new THREE.MeshBasicMaterial({ map: hell, color: '#8fe6f2', blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, fog: false }); const hm = M(new THREE.PlaneGeometry(bb, bh), L.halo, (1024 - 1024) / 2048 * bb, (260 + 462 / 1588 * 1612 - 500) / 1000 * bh, -.1); L.sky.add(hm); lounge.add(L.sky);
  L.skyLicht = [-2, 0, 2].map(x => { const p = new THREE.PointLight('#9beaf5', 0, 6, 1.8); p.position.set(x - .55, 3.0, -1.1); lounge.add(p); return p; });
  L.spot = new THREE.SpotLight('#ffd9a0', 0, 9, .5, .9, 1.4); L.spot.position.set(-.4, 6.2, -1.5); L.spot.target.position.set(-.4, 2.6, -2.6); lounge.add(L.spot, L.spot.target);
  // Chesterfield mit echter Knopfheftung
  const samt = std('#22262a', { roughness: .82, sheen: 1, sheenColor: new THREE.Color('#8fa0ab'), sheenRoughness: .42, envMapIntensity: .35 });
  const steppen = (w, h, nx, ny) => { const g = new THREE.PlaneGeometry(w, h, HANDY ? 110 : 190, HANDY ? 26 : 44), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const u = (p.getX(i) / w + .5) * nx, v = (p.getY(i) / h + .5) * ny, a = u + v, b = u - v, fa = Math.abs(((a % 1) + 1) % 1 - .5) * 2, fb = Math.abs(((b % 1) + 1) % 1 - .5) * 2, kissen = Math.pow((1 - Math.pow(fa, 3.2)) * (1 - Math.pow(fb, 3.2)), .5), rand = Math.pow(klemm((.5 - Math.abs(p.getY(i) / h)) * 7), .5); p.setZ(i, kissen * .085 + rand * .07); } g.computeVertexNormals(); return g; };
  const sofa = new THREE.Group(), rs = M(steppen(5.6, 1.02, 13, 2.5), samt, 0, .62, 0), kopf = M(new THREE.CapsuleGeometry(.15, 5.5, 8, 24), samt, 0, 1.13, -.05); kopf.rotation.z = Math.PI / 2; const sitz = M(rbox(5.4, .34, 1.15, .13, 5), samt, 0, .02, .62); sofa.add(rs, kopf, sitz); for (const s of [-1, 1]) { const a = M(new THREE.CapsuleGeometry(.23, 1.0, 8, 26), samt, s * 2.86, .66, .55); a.rotation.x = Math.PI / 2; const b = M(rbox(.4, .8, 1.3, .1), samt, s * 2.86, .22, .5); sofa.add(a, b); } sofa.position.set(.35, 0, -2.0); lounge.add(sofa);
  // Samtsessel in Cognac
  const cog = std('#c2520f', { roughness: .78, sheen: 1, sheenColor: new THREE.Color('#ffb070'), sheenRoughness: .35, envMapIntensity: .4 }), sessel = new THREE.Group(), prof = new THREE.Shape(); prof.absarc(0, .92, .13, 0, Math.PI); prof.lineTo(-.13, 0); prof.lineTo(.13, 0); { const pts = prof.getPoints(18), g = new THREE.LatheGeometry(pts.map(v => new V2(v.x + .82, v.y)), 60, 0, Math.PI * 1.25); const m = M(g, cog); m.rotation.y = -Math.PI * .125; m.material.side = 2; sessel.add(m); for (const s of [0, 1]) { const a = -Math.PI * .125 + s * Math.PI * 1.25, e = M(new THREE.CapsuleGeometry(.13, .8, 8, 18), cog, Math.sin(a) * .82, .5, Math.cos(a) * .82); sessel.add(e); } sessel.add(M(new THREE.CylinderGeometry(.74, .72, .3, 48), cog, 0, .3, 0)); }
  L.sessel = [[-3.15, -.38, 1.0, 1.9], [-2.75, -.42, 2.75, 2.3]].map(([x, y, z, r]) => { const s = sessel.clone(); s.position.set(x, y, z); s.rotation.y = r; s.scale.setScalar(1.15); lounge.add(s); return s; });
  const bl = new THREE.PointLight('#2a35ff', 26, 5, 1.7); bl.position.set(-2.3, -.75, .9); lounge.add(bl); const bl2 = new THREE.PointLight('#2a35ff', 14, 4, 1.7); bl2.position.set(3.4, -.6, .2); lounge.add(bl2);
  // schwarzer Glastisch mit Spiegelbild
  L.spiegel = new THREE.Group(); L.spiegel.scale.y = -1; lounge.add(L.spiegel);
  const tisch = M(new THREE.PlaneGeometry(6.4, 3.4), new THREE.MeshPhysicalMaterial({ color: '#030405', roughness: .08, metalness: 0, transparent: true, opacity: .8, envMapIntensity: .55, clearcoat: 1, clearcoatRoughness: .04 }), .55, 0, .75); tisch.rotation.x = -Math.PI / 2; tisch.renderOrder = 2; const kante = M(rbox(6.4, 4, .05, .02), std('#07090b', { roughness: .35 }), .55, -2.005, 2.46); lounge.add(tisch, kante);
  const boden = M(new THREE.PlaneGeometry(26, 12), std('#0c0e12', { roughness: .3, envMapIntensity: .3 }), 0, -1.05, 2); boden.rotation.x = -Math.PI / 2; lounge.add(boden);
  // Hauptdarsteller
  L.shisha = shisha(true); L.shisha.position.set(1.25, 0, .35); L.shisha.scale.setScalar(.92); lounge.add(L.shisha);
  L.drink = BAR.cocktail(); L.drink.scale.setScalar(.36); L.drink.position.set(-.55, 0, .95); lounge.add(L.drink);
  L.limo = BAR.limo(); L.limo.scale.setScalar(.36); L.limo.position.set(-1.35, 0, .4); lounge.add(L.limo);
  for (const o of [L.shisha, L.drink, L.limo]) o.traverse(x => { if (x.isMesh && x.material.transparent) x.renderOrder = 4; });
  const nf = o => { const k = o.clone(true); k.traverse(x => { if (x.isMesh) x.renderOrder = -1; }); return k; }; for (const o of [L.shisha, L.drink, L.limo]) L.spiegel.add(nf(o)); const skS = L.sky.clone(); L.spiegel.add(skS);
  L.rauch = rauch(2.2, 2.9, '#d9eef4', 1.0); L.rauch.position.set(1.25, 3.2 + 1.45, .35); lounge.add(L.rauch);
  L.glut = schein('#ff5a12', 1.5, .85); L.glut.position.set(1.25, 3.17, .42); lounge.add(L.glut); L.glutLicht = new THREE.PointLight('#ff6a1e', 5, 3.2, 1.8); L.glutLicht.position.set(1.25, 3.45, .5); lounge.add(L.glutLicht);
  L.blau = schein('#1c3cff', .95, .5); L.blau.position.set(1.25, 1.78, .5); lounge.add(L.blau);
  const kerze = (x, z) => { const g = M(lathe([[.0, 0], [.1, 0], [.115, .2], [.112, .2]]), std('#ff9a3c', { roughness: .25, emissive: '#ff7a1a', emissiveIntensity: 1.5, transparent: true, opacity: .85 }), x, 0, z), s = schein('#ff9440', .8, .55); s.position.set(x, .14, z); lounge.add(g, s); }; kerze(-1.0, -.5); kerze(2.35, -.1);
  const key = new THREE.SpotLight('#ffe9cc', 55, 12, .5, .8, 1.6); key.position.set(3.6, 5.2, 4.2); key.target.position.set(1, 1.2, 0); lounge.add(key, key.target); const saum = new THREE.SpotLight('#bfefff', 34, 10, .6, 1, 1.6); saum.position.set(-1.4, 4.2, -1.4); saum.target.position.set(1.2, 1.4, .4); lounge.add(saum, saum.target);
  const st = new THREE.BufferGeometry(), sp = []; for (let i = 0; i < 220; i++) sp.push((Math.random() - .5) * 9, Math.random() * 5, (Math.random() - .5) * 5); st.setAttribute('position', new THREE.Float32BufferAttribute(sp, 3)); L.staub = new THREE.Points(st, new THREE.PointsMaterial({ color: '#ffdca8', size: .014, transparent: true, opacity: .5, blending: THREE.AdditiveBlending, depthWrite: false })); lounge.add(L.staub);
}
function licht(k) { L.halo.color.set('#8fe6f2').multiplyScalar(k * .95); L.skyLicht.forEach(p => p.intensity = 3.4 * k); L.spot.intensity = 60 * k; }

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
function baue(d) { const g = BAR[d.art](), u = g.userData; d.u = u; d.innen = g; g.position.y = -u.h / 2; d.g = G(g); d.g.visible = false; d.sch = schein('#0d3a44', u.h * 1.7, .55); d.sch.position.z = -1.6; d.sch.renderOrder = -5; d.g.add(d.sch); bar.add(d.g); }

// ---------- Eingaben ----------
const maus = new V2(), weich = new V2(); addEventListener('pointermove', e => { if (e.pointerType !== 'touch') maus.set(e.clientX / innerWidth * 2 - 1, e.clientY / innerHeight * 2 - 1); }, { passive: true });
dinge.forEach(d => { let x = null; d.el.addEventListener('pointerdown', e => { x = e.clientX; d.el.setPointerCapture(e.pointerId); d.el.classList.add('greift'); }); d.el.addEventListener('pointermove', e => { if (x === null) return; const n = e.clientX - x; x = e.clientX; d.dreh += n * .011; d.v = n * .011; }); for (const t of ['pointerup', 'pointercancel']) d.el.addEventListener(t, () => { x = null; d.el.classList.remove('greift'); }); });
let lenis = null; if (!RUHE && !HANDY && matchMedia('(pointer: fine)').matches) { lenis = new Lenis({ lerp: .11, wheelMultiplier: 1, anchors: { offset: 0, duration: 1.4 } }); }
window.MONAMI = { lenis };

function groesse() { W = document.documentElement.clientWidth; H = innerHeight; if (HANDY) H = Math.max(H, document.querySelector('.film-fest')?.offsetHeight || H); gl.setPixelRatio(dpr); gl.setSize(W, H, false); leinwand.style.height = H + 'px'; kam.aspect = kam2.aspect = W / H; kam2.updateProjectionMatrix(); }
let bw = 0; addEventListener('resize', () => { if (HANDY && innerWidth === bw) return; bw = innerWidth; groesse(); }); bw = innerWidth; groesse();

// ---------- Schleife ----------
const film = document.querySelector('.film'), ende = document.querySelector('.besuch'), titel = $$('.szene'), dunkel = document.querySelector('.blende');
let start = null, t0 = performance.now(), sp = 0, sy = scrollY, ms = 16, zaehl = 0, p = null;
const flacker = s => s < .5 ? .04 : s < .56 ? 1.1 : s < .7 ? .1 : s < 1.05 ? .16 : s < 1.12 ? 1.05 : s < 1.25 ? .3 : 1;
function bildlauf(jetzt) {
  requestAnimationFrame(bildlauf); if (document.hidden) { t0 = jetzt; return; }
  const dt = klemm((jetzt - t0) / 1000, 0, .05); t0 = jetzt; if (start === null) start = jetzt; const s = (jetzt - start) / 1000; lenis?.raf(jetzt);
  ms = ms * .95 + dt * 1000 * .05; if (++zaehl > 90 && ms > 30 && dpr > 1 && !window.MONAMI_FEST) { dpr = Math.max(1, dpr - .25); zaehl = 0; groesse(); }
  const y = scrollY, tempo = klemm((y - sy) / H, -.2, .2); sy = y; sp += (tempo - sp) * .15; weich.lerp(maus, RUHE ? 0 : 1 - Math.pow(.02, dt));
  const fr = film.getBoundingClientRect(), roh = klemm(-fr.top / (fr.height - innerHeight)); p = p === null || RUHE ? roh : misch(p, roh, 1 - Math.pow(.0009, dt)); if (Math.abs(p - roh) < .0002) p = roh;
  const imFilm = fr.bottom > 2, er = ende.getBoundingClientRect(), amEnde = !imFilm && er.top < innerHeight && er.bottom > 0, t = RUHE ? 2 : s;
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
    if (imFilm) { titel.forEach(e => { const [a, b] = e.dataset.von.split(',').map(Number), k = glatt(a - .035, a + .02, p) * (1 - glatt(b - .02, b + .035, p)); e.style.setProperty('--k', k.toFixed(3)); e.style.setProperty('--w', (p < (a + b) / 2 ? 1 - k : k - 1).toFixed(3)); e.style.visibility = k < .01 ? 'hidden' : ''; e.inert = k < .3; }); dunkel.style.opacity = glatt(.92, .995, p); }
  }
  // Karte
  const px = 10 / H; let sicht = false;
  for (const d of dinge) {
    const r = d.el.getBoundingClientRect(), nah = r.bottom > -H * .15 && r.top < H * 1.15; if (!nah) { if (d.g) d.g.visible = false; d.da = 0; continue; }
    if (!d.g) baue(d); sicht = true; d.g.visible = true; d.da += (1 - d.da) * (RUHE ? 1 : 1 - Math.pow(.03, dt)); const m = Math.min(r.height * .93 * px / d.u.h, r.width * .9 * px / (d.u.breit || d.u.h * .52)), rein = d.da;
    d.g.position.set((r.left + r.width / 2 - W / 2) * px, (H / 2 - r.top - r.height / 2) * px, 0); d.g.scale.setScalar(m * misch(.72, 1, rein));
    d.v *= Math.pow(.1, dt); if (!d.el.classList.contains('greift')) d.dreh += d.v + dt * (RUHE ? 0 : .38 * (d.u.dreh || 1)) + sp * 1.7; if (d.u.heim && !d.el.classList.contains('greift')) d.dreh += (Math.round(d.dreh / Math.PI) * Math.PI - d.dreh) * (1 - Math.pow(.06, dt)); const mitte = (r.top + r.height / 2 - H / 2) / H;
    d.innen.rotation.y = d.dreh + (1 - rein) * -2.4; d.g.rotation.set(.13 + mitte * .42 + weich.y * .07, weich.x * .12, sp * -.5); if (d.u.brett) { d.u.brett.rotation.y = -d.innen.rotation.y; } d.sch.material.opacity = rein; d.u.tick?.(t);
  }
  if (sicht) { if (imFilm && fr.bottom > 0) { gl.setScissorTest(true); gl.setScissor(0, 0, W, Math.max(0, H - fr.bottom)); } gl.autoClear = false; gl.clearDepth(); gl.render(bar, kam2); gl.autoClear = true; gl.setScissorTest(false); }
}
gl.autoClear = true;
kam.position.set(0, 1.8, 7); gl.compile(lounge, kam); document.documentElement.classList.add('drei'); requestAnimationFrame(bildlauf);
