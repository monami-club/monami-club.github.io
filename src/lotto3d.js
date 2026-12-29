import { WebGLRenderer, Scene, PerspectiveCamera, SphereGeometry, TorusGeometry, CylinderGeometry, Mesh, MeshStandardMaterial, MeshPhysicalMaterial,
  CanvasTexture, SRGBColorSpace, ACESFilmicToneMapping, PMREMGenerator, PointLight, DirectionalLight, Group, Vector3, Quaternion, Euler,
  BufferGeometry, Float32BufferAttribute, Points, PointsMaterial, AdditiveBlending, BackSide } from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';

const R = 2.6, r = 0.34, ease = t => t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
const skins = [['#d2b177', '#fff8ea', '#16110a'], ['#17130d', '#e9d3a6', '#16110a'], ['#f3ead9', '#16110a', '#e9d3a6'], ['#8c2f2a', '#fff8ea', '#16110a']];

function tex(n) {
  const [bg, disc, ink] = skins[n % skins.length], c = document.createElement('canvas'); c.width = 512; c.height = 256;
  const x = c.getContext('2d'); x.fillStyle = bg; x.fillRect(0, 0, 512, 256);
  for (const u of [128, 384]) {
    x.fillStyle = disc; x.beginPath(); x.arc(u, 128, 66, 0, 7); x.fill();
    x.fillStyle = ink; x.font = '800 88px Inter, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(n, u, 134);
    if (n === 6 || n === 9) x.fillRect(u - 22, 172, 44, 7);
  }
  const t = new CanvasTexture(c); t.colorSpace = SRGBColorSpace; t.anisotropy = 4; return t;
}

export function createStage(canvas, { n = 25, low = false } = {}) {
  const gl = new WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
  gl.setPixelRatio(Math.min(devicePixelRatio || 1, low ? 1.75 : 2)); gl.toneMapping = ACESFilmicToneMapping; gl.toneMappingExposure = 1.05;
  const scene = new Scene(), cam = new PerspectiveCamera(36, 1, .1, 60);
  const pm = new PMREMGenerator(gl), env = pm.fromScene(new RoomEnvironment(), .04).texture; scene.environment = env; scene.environmentIntensity = .55;
  const key = new DirectionalLight('#fff1d6', 2.2); key.position.set(3, 6, 7); scene.add(key);
  const rim = new PointLight('#d2b177', 60, 20); rim.position.set(-4, 2, -3); scene.add(rim);
  const glow = new PointLight('#ffce7a', 0, 14); glow.position.set(0, -3, 4); scene.add(glow);

  const gold = new MeshStandardMaterial({ color: '#d2b177', metalness: 1, roughness: .22 });
  const drum = new Group(); scene.add(drum);
  const glass = new MeshPhysicalMaterial({ color: '#fff6e4', transparent: true, opacity: .1, roughness: .03, metalness: 0, clearcoat: 1, depthWrite: false, envMapIntensity: 1.6 });
  const gGeo = new SphereGeometry(R + .06, 56, 40);
  drum.add(new Mesh(gGeo, new MeshStandardMaterial({ color: '#2a2113', transparent: true, opacity: .35, side: BackSide, depthWrite: false })));
  const front = new Mesh(gGeo, glass); front.renderOrder = 5; drum.add(front);
  const ringG = new TorusGeometry(R + .1, .055, 14, 110);
  const rA = new Mesh(ringG, gold); rA.rotation.y = Math.PI / 2; const rB = new Mesh(ringG, gold); rB.rotation.x = Math.PI / 2; const spinner = new Group(); spinner.add(rA, rB); drum.add(spinner);
  for (const s of [-1, 1]) { const h = new Mesh(new CylinderGeometry(.2, .2, .5, 28), gold); h.rotation.z = Math.PI / 2; h.position.x = s * (R + .3); drum.add(h);
    const leg = new Mesh(new CylinderGeometry(.07, .12, R + 1.1, 18), gold); leg.position.set(s * (R + .45), -(R + 1.1) / 2, 0); drum.add(leg); }
  const chute = new Mesh(new CylinderGeometry(.46, .56, .5, 36, 1, true), new MeshStandardMaterial({ color: '#d2b177', metalness: 1, roughness: .25, side: 2 })); chute.position.y = -R - .2; drum.add(chute);

  const dust = new BufferGeometry(), dp = []; for (let i = 0; i < 130; i++) dp.push((Math.random() - .5) * 14, (Math.random() - .5) * 10, (Math.random() - .5) * 6 - 2);
  dust.setAttribute('position', new Float32BufferAttribute(dp, 3));
  const dustP = new Points(dust, new PointsMaterial({ color: '#d2b177', size: .045, transparent: true, opacity: .5, blending: AdditiveBlending, depthWrite: false })); scene.add(dustP);

  const bGeo = new SphereGeometry(r, 32, 24); let balls = [], tray = [], count = 0;
  const wipe = b => { scene.remove(b.m); b.m.material.map.dispose(); b.m.material.dispose(); };
  function fill(k) {
    balls.concat(tray).forEach(wipe); balls = []; tray = []; count = k;
    for (let i = 1; i <= k; i++) {
      const m = new Mesh(bGeo, new MeshPhysicalMaterial({ map: tex(i), roughness: .28, clearcoat: .9, clearcoatRoughness: .1 }));
      const a = Math.random() * 6.28, q = Math.random() * 1.7; m.position.set(Math.cos(a) * q, -1.2 + Math.random() * 2, Math.sin(a) * q); m.quaternion.setFromEuler(new Euler(Math.random() * 6, Math.random() * 6, 0));
      scene.add(m); balls.push({ n: i, m, v: new Vector3() });
    }
  }
  fill(n);

  let stir = .25, stirT = .25, dead = false, raf, last = performance.now(), slots = 5, extra = [];
  const d = new Vector3(), ax = new Vector3(), dq = new Quaternion();
  const lim = R - r;
  function physics(dt) {
    stir += (stirT - stir) * Math.min(1, dt * 2.5);
    spinner.rotation.z -= dt * (.25 + stir * 4.2);
    for (const b of balls) {
      const p = b.m.position, v = b.v;
      v.y -= 9.5 * dt;
      if (stir > .3) { // Luftstrom + Trommelmitnahme
        const w = stir * 3.4; v.x += (-p.y * w * .9 + (Math.random() - .5) * 26 * stir) * dt; v.y += (p.x * w * .9 + (Math.random() - .25) * 30 * stir * (p.y < 0 ? 1.4 : .25)) * dt; v.z += ((Math.random() - .5) * 30 * stir - p.z * .6) * dt;
      }
      v.multiplyScalar(1 - .35 * dt); const sp = v.length(); if (sp > 9) v.multiplyScalar(9 / sp);
      p.addScaledVector(v, dt);
      const l = p.length(); if (l > lim) { d.copy(p).divideScalar(l); p.copy(d).multiplyScalar(lim); const vn = v.dot(d); if (vn > 0) v.addScaledVector(d, -1.55 * vn); }
      if (sp > .05) { ax.set(v.z, 0, -v.x); const al = ax.length(); if (al > .01) { dq.setFromAxisAngle(ax.divideScalar(al), sp * dt / r * .55); b.m.quaternion.premultiply(dq); } }
    }
    for (let i = 0; i < balls.length; i++) for (let j = i + 1; j < balls.length; j++) {
      const a = balls[i], b = balls[j]; d.subVectors(b.m.position, a.m.position); const l2 = d.lengthSq();
      if (l2 < 4 * r * r && l2 > 1e-6) { const l = Math.sqrt(l2), o = (2 * r - l) / 2; d.divideScalar(l); a.m.position.addScaledVector(d, -o); b.m.position.addScaledVector(d, o);
        const rv = b.v.dot(d) - a.v.dot(d); if (rv < 0) { a.v.addScaledVector(d, rv * .82); b.v.addScaledVector(d, -rv * .82); } }
    }
  }
  function layout() {
    const w = canvas.clientWidth || 300, h = canvas.clientHeight || 300; gl.setSize(w, h, false); cam.aspect = w / h;
    const halfW = Math.max(3.75, slots * .47 + .2), t = Math.tan(18 * Math.PI / 180); cam.position.set(0, -.75, Math.max(4.55 / t, halfW / t / cam.aspect)); cam.lookAt(0, -.75, 0); cam.updateProjectionMatrix();
  }
  const ro = new ResizeObserver(layout); ro.observe(canvas); layout();
  function frame(now) {
    if (dead) return; raf = requestAnimationFrame(frame); let dt = Math.min(.05, (now - last) / 1000); last = now;
    physics(dt / 2); physics(dt / 2);
    dustP.rotation.y += dt * .03; glow.intensity += ((stir > .5 ? 45 : 8) - glow.intensity) * dt * 2;
    extra = extra.filter(f => f(now)); gl.render(scene, cam);
  }
  raf = requestAnimationFrame(frame);

  const wait = ms => new Promise(s => setTimeout(s, ms));
  const tween = (ms, fn) => new Promise(done => { const t0 = performance.now(); extra.push(now => { const t = Math.min(1, Math.max(0, (now - t0) / ms)); fn(t); if (t >= 1 || dead) { done(); return false; } return true; }); });
  let token = 0;
  async function play(numbers, { k = count, onSpin, onPick, onBall, speed = 1 } = {}) {
    const my = ++token, ok = () => !dead && my === token; slots = numbers.length; layout(); if (tray.length || k !== count) fill(k);
    stirT = 1; onSpin && onSpin(); await wait(2600 / speed);
    for (let i = 0; i < numbers.length && ok(); i++) {
      const b = balls.find(x => x.n === numbers[i]); if (!b) continue;
      balls = balls.filter(x => x !== b); tray.push(b); onPick && onPick(i, b.n);
      const p0 = b.m.position.clone(), q0 = b.m.quaternion.clone(), exit = new Vector3(0, -R - .3, 0), show = new Vector3(0, -.6, cam.position.z * .56), home = new Vector3((i - (numbers.length - 1) / 2) * .92, -4.35, 1.1), id = new Quaternion();
      await tween(650 / speed, t => b.m.position.lerpVectors(p0, exit, ease(t)));
      const spin = new Quaternion(), yAx = new Vector3(0, 1, 0);
      await tween(850 / speed, t => { const e = ease(t); b.m.position.lerpVectors(exit, show, e); b.m.position.y -= Math.sin(e * Math.PI) * .7; b.m.quaternion.slerpQuaternions(q0, id, Math.min(1, e * 1.15)); spin.setFromAxisAngle(yAx, (1 - e) * 9); b.m.quaternion.multiply(spin); });
      if (!ok()) return false; onBall && onBall(i, b.n); await wait(620 / speed);
      await tween(560 / speed, t => { const e = ease(t); b.m.position.lerpVectors(show, home, e); b.m.scale.setScalar(1 + .22 * e); });
    }
    stirT = .25; return ok();
  }
  return { play, fill: k => { token++; fill(k); }, get count() { return count; }, idle: s => stirT = s,
    dispose() { dead = true; token++; cancelAnimationFrame(raf); ro.disconnect(); balls.concat(tray).forEach(wipe); env.dispose(); pm.dispose(); gl.dispose(); gl.forceContextLoss(); } };
}
