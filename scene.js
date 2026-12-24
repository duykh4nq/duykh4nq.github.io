// 3D scenes for the portfolio (Three.js). If WebGL or the library is missing,
// the page keeps showing the flat photo, floor plan and illustrations.
(async () => {
const T = window.THREE;
if (!T) return;
let R;
try { R = new T.WebGLRenderer({ antialias: true, alpha: true }); } catch { return; }
await Promise.race([document.fonts.load('600 40px "Be Vietnam Pro"'), new Promise(r => setTimeout(r, 1500))]).catch(() => {});

const C = { ink: '#1f1733', panel: '#3b3157', cream: '#fbeedb', white: '#fffaf1', sand: '#ffb938', deep: '#e98a2b', red: '#f0443a', grey: '#8f86a8' };
const still = matchMedia('(prefers-reduced-motion: reduce)');
R.shadowMap.enabled = true;
R.shadowMap.type = T.PCFSoftShadowMap;
R.setScissorTest(true);

/* ---------- Building blocks ---------- */
const mat = c => new T.MeshStandardMaterial({ color: c, roughness: .55, metalness: .05 });
const mesh = (geo, c) => { const m = new T.Mesh(geo, c.isMaterial ? c : mat(c)); m.castShadow = m.receiveShadow = true; return m; };
const put = (o, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) => { o.position.set(x, y, z); o.rotation.set(rx, ry, rz); return o; };
const group = (...parts) => { const g = new T.Group(); if (parts.length) g.add(...parts); return g; };
const box = (w, h, d, c) => mesh(new T.BoxGeometry(w, h, d), c);
const ball = (r, c) => mesh(new T.SphereGeometry(r, 32, 24), c);
const cyl = (top, bottom, h, c) => mesh(new T.CylinderGeometry(top, bottom, h, 64), c);
const outline = (w, h, r) => {
  const s = new T.Shape(), x = w / 2, y = h / 2;
  r = Math.min(r, x * .98, y * .98);
  // absarc joins the arcs with straight edges itself
  s.absarc(x - r, -y + r, r, -Math.PI / 2, 0); s.absarc(x - r, y - r, r, 0, Math.PI / 2);
  s.absarc(-x + r, y - r, r, Math.PI / 2, Math.PI); s.absarc(-x + r, -y + r, r, Math.PI, Math.PI * 1.5);
  return s;
};
// Rounded slab, centred, thickness along z
const slab = (w, h, d, c, r = .08) => {
  const b = Math.min(.03, d / 4, h / 5);
  const g = new T.ExtrudeGeometry(outline(w - 2 * b, h - 2 * b, r), { depth: d - 2 * b, bevelSize: b, bevelThickness: b, bevelSegments: 3, curveSegments: 12 });
  g.center();
  return mesh(g, c);
};
const words = (text, { color = C.ink, bg, size = 44 } = {}) => {
  const c = document.createElement('canvas'), x = c.getContext('2d'), font = `600 ${size}px "Be Vietnam Pro", sans-serif`;
  x.font = font;
  c.width = Math.ceil(x.measureText(text).width) + 40; c.height = size + 28;
  if (bg) { x.fillStyle = bg; x.beginPath(); x.roundRect ? x.roundRect(0, 0, c.width, c.height, 14) : x.rect(0, 0, c.width, c.height); x.fill(); }
  x.font = font; x.fillStyle = color; x.textAlign = 'center'; x.textBaseline = 'middle';
  x.fillText(text, c.width / 2, c.height / 2 + 2);
  const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8;
  return { t, ratio: c.width / c.height };
};
const pin = () => {
  const g = group(put(ball(.3, C.red), 0, .8), put(mesh(new T.ConeGeometry(.278, .6875, 48), C.red), 0, .344, 0, Math.PI), put(ball(.13, C.white), 0, .82, .22));
  return g;
};
const ground = (y, size = 30, opacity = .4) => {
  const m = new T.Mesh(new T.PlaneGeometry(size, size), new T.ShadowMaterial({ opacity }));
  m.receiveShadow = true;
  return put(m, 0, y, 0, -Math.PI / 2);
};
const world = (reach, from) => {
  const s = new T.Scene(), key = new T.DirectionalLight('#fff6e8', 1.75), rim = new T.DirectionalLight('#ffd9a0', .8);
  key.position.set(...from); key.castShadow = true; key.shadow.mapSize.set(2048, 2048);
  Object.assign(key.shadow.camera, { left: -reach, right: reach, top: reach, bottom: -reach, near: .5, far: 40 });
  key.shadow.normalBias = .03; key.shadow.radius = 5;
  rim.position.set(6, 3, -5);
  s.environment = env;
  s.add(new T.HemisphereLight('#ffffff', '#5b5348', .3), key, rim);
  return s;
};

/* ---------- Soft studio light reflected by every material ---------- */
const env = (() => {
  const s = new T.Scene(), g = new T.SphereGeometry(10, 32, 24), p = g.attributes.position, col = [], c = new T.Color();
  const lo = new T.Color('#5d5348'), mid = new T.Color('#ffe9d2'), hi = new T.Color('#9cc7ee');
  for (let i = 0; i < p.count; i++) { const y = p.getY(i) / 10; y < 0 ? c.lerpColors(mid, lo, Math.min(1, -y * 4)) : c.lerpColors(mid, hi, Math.min(1, y * 1.6)); col.push(c.r, c.g, c.b); }
  g.setAttribute('color', new T.Float32BufferAttribute(col, 3));
  s.add(new T.Mesh(g, new T.MeshBasicMaterial({ vertexColors: true, side: T.BackSide })));
  const lampAt = (x, y, z, w, h, k) => { const m = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ color: new T.Color(k, k, k * .92), side: T.DoubleSide })); m.position.set(x, y, z); m.lookAt(0, 0, 0); s.add(m); };
  lampAt(-5, 6, 4, 4, 3, 7); lampAt(6, 3, 5, 1.5, 5, 4);
  const pm = new T.PMREMGenerator(R), t = pm.fromScene(s, .03).texture; pm.dispose(); return t;
})();

/* ---------- One WebGL context, copied into a 2D canvas per view ---------- */
const views = [];
let bw = 0, bh = 0;
const view = (host, label, v) => {
  const canvas = document.createElement('canvas');
  canvas.className = 'c3d'; canvas.setAttribute('role', 'img'); canvas.setAttribute('aria-label', label);
  host.append(canvas);
  Object.assign(v, { host, canvas, ctx: canvas.getContext('2d'), rx: 0, ry: 0, tx: 0, ty: 0, vis: false, dirty: true, w: 0, h: 0 });
  v.cam ||= new T.PerspectiveCamera(28, 1, .5, 80);
  new IntersectionObserver(e => { if (!v.manual) v.vis = e.at(-1).isIntersecting; v.dirty = true; }).observe(canvas);
  new ResizeObserver(() => { v.w = canvas.clientWidth; v.h = canvas.clientHeight; v.dirty = true; }).observe(canvas);
  views.push(v);
  return v;
};
const draw = v => {
  const dpr = Math.min(devicePixelRatio || 1, v.maxDpr || 2), w = Math.round(v.w * dpr), h = Math.round(v.h * dpr);
  if (v.canvas.width !== w || v.canvas.height !== h) { v.canvas.width = w; v.canvas.height = h; }
  if (w > bw || h > bh) { bw = Math.max(bw, w); bh = Math.max(bh, h); R.setSize(bw, bh, false); }
  v.cam.aspect = v.w / v.h; v.fit(v.w, v.h); v.cam.updateProjectionMatrix();
  R.setViewport(0, 0, w, h); R.setScissor(0, 0, w, h);
  if (v.render) v.render(w, h); else R.render(v.scene, v.cam);
  v.ctx.clearRect(0, 0, w, h);
  v.ctx.drawImage(R.domElement, 0, bh - h, w, h, 0, 0, w, h);
  v.host.classList.add('on');
  v.dirty = false;
};
const distance = (cam, height) => height / 2 / Math.tan(cam.fov * Math.PI / 360);

/* ---------- Hero: portrait on a podium ---------- */
const hero = photo => {
  photo.colorSpace = T.SRGBColorSpace; photo.anisotropy = R.capabilities.getMaxAnisotropy();
  const W = 3.2, H = 4, geo = new T.ShapeGeometry(outline(W, H, .1), 12), p = geo.attributes.position, uv = geo.attributes.uv;
  for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / W + .5, p.getY(i) / H + .5);
  const face = new T.Mesh(geo, new T.MeshBasicMaterial({ map: photo }));
  const frame = group(slab(W + .16, H + .16, .26, C.white, .14), put(face, 0, 0, .136));

  const atom = group(ball(.15, C.sand));
  for (let i = 0; i < 3; i++) { const o = mesh(new T.TorusGeometry(.66, .04, 16, 80), C.sand); o.scale.y = .38; o.rotation.z = i * Math.PI / 3; atom.add(o); }
  const marker = pin();
  const chart = group(slab(1.35, .12, .6, C.white, .05));
  [.35, .6, .48, .95].forEach((h, i) => chart.add(put(slab(.2, h, .24, i === 3 ? C.red : C.deep, .04), -.45 + i * .3, h / 2 + .05)));
  const bar = (len, x, y, a) => put(slab(len, .14, .18, C.white, .07), x, y, 0, 0, 0, a);
  const code = group(bar(.42, -.42, .13, .75), bar(.42, -.42, -.13, -.75), bar(.74, 0, 0, 1.25), bar(.42, .42, .13, -.75), bar(.42, .42, -.13, .75));
  const knob = cyl(.18, .18, .16, C.white);
  const toggle = group(slab(.95, .48, .26, C.deep, .24), put(knob, .23, 0, .15, Math.PI / 2));

  const root = group(
    put(cyl(2.3, 2.3, .16, C.sand), 0, .12, -.75, Math.PI / 2),
    put(cyl(2.35, 2.45, .26, C.panel), 0, -2.24, .2),
    frame,
    put(atom, -2, 1.5, .55), put(marker, 1.95, .95, .6),
    put(chart, -1.45, -2.05, 1.15, 0, .3), put(code, 2.05, -.45, .7, 0, -.3), put(toggle, 1.35, -1.85, 1.3, 0, -.3));
  const scene = world(4.5, [-2.2, 7, 8]);
  scene.add(root, ground(-2.37, 30, .22));
  const v = view(document.querySelector('.stage'), 'Portrait of Khang Nguyen Duy in a 3D scene with a chart, a map pin, a React atom and code brackets', {
    scene, root, turn: .22, base: -.12,
    fit(w, h) {
      const d = distance(this.cam, Math.max(5.6, 5.5 * h / w));
      this.cam.position.set(0, d * .07, d); this.cam.lookAt(0, 0, 0);
    },
    tick(t) {
      atom.position.y = 1.5 + Math.sin(t) * .08; atom.rotation.y = t * .5;
      marker.position.y = .95 + Math.sin(t * 1.2 + 1) * .1; marker.rotation.y = Math.sin(t * .7) * .4;
      code.position.y = -.45 + Math.sin(t * .9 + 2) * .08;
    }
  });
  addEventListener('pointermove', e => { v.tx = e.clientX / innerWidth * 2 - 1; v.ty = e.clientY / innerHeight * 2 - 1; }, { passive: true });
};

/* ---------- Demo: the floor plan as a building ---------- */
const building = ({ devs, raise }) => {
  const S = 50, X = x => (x - 280) / S, Z = y => (y - 200) / S;
  const root = new T.Group();
  const floor = (x1, y1, x2, y2, c) => root.add(put(box((x2 - x1) / S, .1, (y2 - y1) / S, c), X((x1 + x2) / 2), -.05, Z((y1 + y2) / 2)));
  root.add(put(box(10.9, .25, 7.7, C.deep), 0, -.22));
  floor(20, 20, 540, 180, C.cream); floor(20, 180, 540, 230, C.sand); floor(20, 230, 540, 380, C.cream);
  const wall = mat(C.white);
  for (const [x1, y1, x2, y2] of [[20,20,540,20],[20,380,540,380],[20,20,20,380],[540,20,540,380],[20,180,100,180],[140,180,280,180],[320,180,440,180],[480,180,540,180],[20,230,80,230],[120,230,250,230],[290,230,430,230],[470,230,540,230],[220,20,220,180],[380,20,380,180],[180,230,180,380],[360,230,360,380]])
    root.add(put(box((x2 - x1) / S + .12, .7, (y2 - y1) / S + .12, wall), X((x1 + x2) / 2), .35, Z((y1 + y2) / 2)));
  for (const [x, y, w, d, h, c] of [[36,36,16,90,.95,C.deep],[184,36,20,90,.95,C.deep],[240,34,50,20,.4,C.grey],[400,140,30,24,.35,C.deep],[500,40,26,60,.4,C.grey],[36,246,26,44,.55,C.deep],[200,250,30,20,.35,C.grey],[315,335,30,30,.35,C.deep],[376,246,30,30,.5,C.grey]])
    root.add(put(box(w / S, h, d / S, c), X(x + w / 2), h / 2, Z(y + d / 2)));
  for (const [name, x, y] of [['Warehouse',118,55],['Lab',335,150],['Office',432,46],['Loading bay',98,318],['Canteen',240,318],['Control room',450,345]]) {
    const { t, ratio } = words(name, { color: '#5b5245' });
    root.add(put(new T.Mesh(new T.PlaneGeometry(.42 * ratio, .42), new T.MeshBasicMaterial({ map: t, transparent: true })), X(x), .012, Z(y), -Math.PI / 2));
  }
  const pieces = devs.map((d, i) => {
    const skin = mat(C.ink), top = 1.15 + [0, .4, 0, .8, 1.2][i];
    const ring = new T.Mesh(new T.RingGeometry(.86, 1, 48), new T.MeshBasicMaterial({ color: C.red, transparent: true, side: T.DoubleSide }));
    const beam = new T.Mesh(new T.CylinderGeometry(.34, .34, 2.2, 32, 1, true), new T.MeshBasicMaterial({ color: C.red, transparent: true, opacity: .28, side: T.DoubleSide, depthWrite: false }));
    const hit = new T.Mesh(new T.SphereGeometry(.62), new T.MeshBasicMaterial({ colorWrite: false, depthWrite: false }));
    hit.position.y = .5; hit.userData.d = d;
    const flag = on => { const { t, ratio } = words(d.id, { color: '#fff', bg: on ? C.red : C.ink }); const s = new T.Sprite(new T.SpriteMaterial({ map: t, depthTest: false })); s.scale.set(.4 * ratio, .4, 1); s.position.y = top; s.renderOrder = 5; return s; };
    const calm = flag(false), alert = flag(true);
    const g = group(put(cyl(.1, .24, .55, skin), 0, .28), put(ball(.18, skin), 0, .66), put(cyl(.015, .015, top - .7, skin), 0, (top + .7) / 2), put(ring, 0, .03, 0, -Math.PI / 2), put(beam, 0, 1.1), hit, calm, alert);
    root.add(g);
    return { d, g, skin, ring, beam, hit, calm, alert };
  });
  const scene = world(8.5, [-6, 11, 7]);
  scene.add(root, ground(-.36, 40, .35));
  const host = document.querySelector('.plan');
  const v = view(host, 'Simulated 3D building with five moving devices. Use the left and right arrow keys to rotate it.', {
    scene, root, yaw: -.38,
    fit(w, h) { const d = distance(this.cam, Math.max(9.6, 14 * h / w)); this.cam.position.set(0, d * .74, d * .67); this.cam.lookAt(0, 0, .6); },
    tick(t) {
      root.rotation.y += (this.yaw - root.rotation.y) * (still.matches ? 1 : .12);
      for (const p of pieces) {
        const { d } = p;
        p.g.position.set(X(d.x), 0, Z(d.y));
        p.skin.color.set(d.on ? C.red : C.ink);
        p.ring.visible = p.beam.visible = p.alert.visible = d.on; p.calm.visible = !d.on;
        const k = still.matches ? .5 : t * .8 % 1;
        p.ring.scale.setScalar(.3 + k * .7); p.ring.material.opacity = 1 - k * .8;
      }
    }
  });
  const c = v.canvas, ray = new T.Raycaster();
  const turn = by => { v.yaw = Math.max(-.6, Math.min(.6, v.yaw + by)); v.dirty = true; };
  const pick = e => {
    const r = c.getBoundingClientRect();
    ray.setFromCamera(new T.Vector2((e.clientX - r.left) / r.width * 2 - 1, 1 - (e.clientY - r.top) / r.height * 2), v.cam);
    return ray.intersectObjects(pieces.map(p => p.hit))[0]?.object.userData.d;
  };
  let grab = null;
  c.tabIndex = 0;
  c.onpointerdown = e => { grab = { x: e.clientX, moved: 0 }; c.setPointerCapture(e.pointerId); };
  c.onpointermove = e => {
    if (!grab) { c.style.cursor = pick(e) ? 'pointer' : 'grab'; return; }
    const dx = e.clientX - grab.x; grab.x = e.clientX; grab.moved += Math.abs(dx);
    c.style.cursor = 'grabbing'; turn(dx * .005);
  };
  c.onpointerup = e => { if (grab && grab.moved < 6) { const d = pick(e); if (d) raise(d); } grab = null; };
  c.onpointercancel = () => { grab = null; };
  c.onkeydown = e => { const k = { ArrowLeft: -.15, ArrowRight: .15 }[e.key]; if (k) { e.preventDefault(); turn(k); } };
  document.addEventListener('planchange', () => { v.dirty = true; });
};

/* ---------- Project models ---------- */
const models = {
  monitor() {
    const g = group(slab(4.5, 2.7, .2, C.ink, .12), put(slab(4.25, 2.45, .04, C.panel, .06), 0, 0, .1));
    [C.white, C.white, C.white, C.red].forEach((c, i) => g.add(put(slab(.88, .5, .16, c, .06), -1.5 + i, .82, .2)));
    [.4, .58, .5, .8, .7, 1, .9, 1.3].forEach((h, i) => g.add(put(slab(.24, h, .16 + h * .22, i === 7 ? C.white : C.sand, .04), -1.75 + i * .34, -1.05 + h / 2, .18 + h * .11)));
    const dial = mesh(new T.TorusGeometry(.42, .12, 20, 60, Math.PI * 1.5), C.sand);
    g.add(put(dial, 1.42, -.3, .26, 0, 0, -.4));
    g.position.y = .45; g.rotation.x = -.05;
    return group(g, put(slab(.5, .9, .14, C.ink), 0, -1.15, -.15), put(cyl(.85, .9, .1, C.ink), 0, -1.55, -.05));
  },
  tracking() {
    const g = group(box(4.9, .2, 3.2, C.white), put(box(4.7, .04, 3, C.cream), 0, .11));
    for (const [x, z, w, d] of [[0,-1.5,4.8,.1],[0,1.5,4.8,.1],[-2.35,0,.1,3.1],[2.35,0,.1,3.1],[-1.6,-.1,1.5,.1],[.5,-.1,1.4,.1],[1.95,-.1,.8,.1],[-.6,-.95,.1,1.1],[1,-.95,.1,1.1],[.2,.95,.1,1.1]]) g.add(put(box(w, .5, d, C.white), x, .36, z));
    const path = new T.CatmullRomCurve3([[-1.8,1],[-1,.5],[-.45,.25],[-.45,-.1],[.2,.25],[1.35,.25],[1.38,-.1],[1.7,-.8]].filter((_, i) => i !== 3).map(([x, z]) => new T.Vector3(x, .2, z)));
    path.getSpacedPoints(24).forEach(p => g.add(put(ball(.055, C.red), p.x, p.y, p.z)));
    const m = pin(); m.scale.setScalar(1.35); g.add(put(m, 1.7, .2, -.8), put(cyl(.13, .13, .12, C.ink), -1.8, .2, 1));
    g.rotation.x = .45; g.position.y = -.75;
    return group(g);
  },
  plugin() {
    const table = group(slab(4, 2.7, .16, C.white, .12), put(slab(4, .42, .22, C.sand, .1), 0, 1.14, .02));
    for (let i = 0; i < 4; i++) { const y = .62 - i * .46; table.add(put(slab(.9, .13, .08, C.grey, .05), -1.35, y, .1), put(slab(1.1, .13, .08, C.grey, .05), -.15, y, .1), put(slab(.62, .24, .12, i === 1 ? C.red : C.deep, .1), .95, y, .11)); }
    const form = group(slab(1.9, 2.1, .16, C.ink, .12), put(slab(1, .13, .08, C.white, .05), -.28, .78, .1));
    for (const y of [.38, -.08]) form.add(put(slab(1.55, .32, .1, C.panel, .08), 0, y, .1), put(ball(.06, C.sand), .6, y, .17));
    form.add(put(slab(.5, .25, .12, C.sand, .12), -.52, -.52, .1), put(cyl(.1, .1, .1, C.white), -.4, -.52, .18, Math.PI / 2), put(slab(.75, .3, .16, C.white, .07), .4, -.75, .13));
    return group(put(table, -.45, -.2, 0, 0, .12), put(form, 1.4, -.52, 1, 0, -.22));
  },
  shop() {
    const bottle = (c, s) => { const g = group(put(slab(.5, .75, .34, c, .07), 0, .375), put(cyl(.09, .09, .12, C.white), 0, .8), put(cyl(.14, .14, .2, C.ink), 0, .94)); g.scale.setScalar(s); return g; };
    const lid = group(slab(3.7, 2.35, .12, C.ink, .1), put(slab(3.5, 2.15, .03, C.white, .05), 0, 0, .06), put(slab(3.5, .95, .06, C.panel, .04), 0, .6, .07), put(slab(1.1, .15, .06, C.white, .05), -.95, .8, .12), put(slab(.6, .2, .08, C.sand, .06), -1.2, .42, .12));
    for (const x of [-1.15, 0, 1.15]) lid.add(put(slab(1, .8, .08, C.cream, .05), x, -.5, .08), put(bottle([C.grey, C.sand, C.red][Math.round(x) + 1], .55), x, -.84, .3));
    lid.add(put(bottle(C.sand, .9), 1, .15, .3));
    const phone = group(slab(1, 1.95, .14, C.ink, .16), put(slab(.88, 1.8, .03, C.white, .1), 0, 0, .07), put(slab(.74, .85, .06, C.cream, .06), 0, .36, .09), put(bottle(C.deep, .7), 0, .02, .26), put(slab(.55, .1, .05, C.grey, .04), -.08, -.25, .1), put(slab(.74, .24, .1, C.red, .08), 0, -.62, .1));
    return group(put(lid, -.6, -.2, -.35, -.12), put(slab(3.8, 2.1, .14, C.grey, .12), -.6, -1.5, .7, -Math.PI / 2 + .06), put(phone, 2.05, -.6, 1.35, 0, -.3));
  }
};
const project = host => {
  const root = models[host.dataset.model](), scene = world(4, [-1.6, 8, 5.5]);
  scene.add(root, ground(-1.62, 30, .22));
  const v = view(host, host.dataset.label, {
    scene, root, turn: .45, base: -.22,
    fit(w, h) { const vh = Math.max(4.4, 6 * h / w), d = distance(this.cam, vh), y = -2.2 + vh / 2; this.cam.position.set(0, y + d * .07, d); this.cam.lookAt(0, y, 0); }
  });
  host.addEventListener('pointermove', e => { const r = host.getBoundingClientRect(); v.tx = (e.clientX - r.left) / r.width * 2 - 1; v.ty = (e.clientY - r.top) / r.height * 2 - 1; }, { passive: true });
  host.addEventListener('pointerleave', () => { v.tx = v.ty = 0; });
};

/* ---------- Start ---------- */
document.body.classList.add('has3d');
window.makeCity({ T, R, env, view, box, cyl, ball, mesh, put, group, mat, distance, still });
if (window.plan) building(window.plan);
document.querySelectorAll('.pic').forEach(project);
new T.TextureLoader().load('portrait.jpg', hero, undefined, () => {}); // on failure the flat photo stays

let alive = true;
R.domElement.addEventListener('webglcontextlost', () => { alive = false; document.body.classList.remove('has3d'); for (const v of views) v.host.classList.remove('on'); });
const loop = ms => {
  if (!alive) return;
  const t = still.matches ? 0 : ms / 1000;
  views.forEach((v, i) => {
    if (!v.vis || !v.w || !v.h || (still.matches && !v.dirty)) return;
    if (v.manual && !still.matches) v.ry += (v.tx - v.ry) * .05;
    if (v.turn) {
      const sway = still.matches ? 0 : Math.sin(t * .5 + i) * .07;
      if (!still.matches) { v.ry += (v.tx - v.ry) * .07; v.rx += (v.ty - v.rx) * .07; }
      v.root.rotation.set(v.rx * .08, v.base + v.ry * v.turn + sway, 0);
    }
    v.tick?.(t);
    draw(v);
  });
  requestAnimationFrame(loop);
};
requestAnimationFrame(loop);
})();
