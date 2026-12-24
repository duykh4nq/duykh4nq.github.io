// The Cà Mau riverside scene behind the page: KHANG built as buildings, lit by the hour.
// Loaded before scene.js, which supplies the shared helpers and calls makeCity().
window.makeCity = ({ T, R, env, view, box, cyl, ball, mesh, put, group, mat, distance, still }) => {
const LETTERS = {
  K: ['10001', '10010', '10100', '11000', '10100', '10010', '10001'],
  H: ['10001', '10001', '10001', '11111', '10001', '10001', '10001'],
  A: ['01110', '10001', '10001', '11111', '10001', '10001', '10001'],
  N: ['10001', '11001', '11001', '10101', '10011', '10011', '10001'],
  G: ['01111', '10000', '10000', '10111', '10001', '10001', '01110']
};
const TINT = ['#ff7a66', '#ffc04d', '#fff1dc', '#57c2b3', '#ff9db4'];
const CH = 1.32, QUAY = 1.5, DEPTH = 1.8;
let seed = 7;
const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;

const scene = new T.Scene();
scene.fog = new T.Fog('#ffffff', 50, 100);
const key = new T.DirectionalLight('#ffffff', 2), sky = new T.HemisphereLight('#ffffff', '#8a7a8f', 1);
key.castShadow = true; key.shadow.mapSize.setScalar(innerWidth < 760 ? 2048 : 4096); key.shadow.normalBias = .05;
Object.assign(key.shadow.camera, { left: -32, right: 32, top: 22, bottom: -14, near: 1, far: 80 });
const rim = new T.DirectionalLight('#ffffff', .6); rim.position.set(-20, 14, -18);
scene.environment = env; scene.add(key, key.target, sky, rim); key.target.position.x = 5;

/* Letters: one block per grid cell */
const cells = [];
[...'KHANG'].forEach((ch, l) => LETTERS[ch].forEach((row, r) => [...row].forEach((on, c) => {
  if (on === '1') cells.push({ l, r, c, x: l * 6 + c - 14, y: QUAY + (6.5 - r) * CH });
})));
const at = new T.Object3D(), tint = new T.Color();
const many = (geo, material, items, fn) => {
  const m = new T.InstancedMesh(geo, material, items.length);
  items.forEach((it, i) => { at.position.set(0, 0, 0); at.scale.set(1, 1, 1); fn(it, i, m); at.updateMatrix(); m.setMatrixAt(i, at.matrix); });
  m.castShadow = m.receiveShadow = true; m.frustumCulled = false;
  scene.add(m); return m;
};
/* Procedural surfaces: painted plaster, planks, corrugated roofing, stone. Drawn in the shader, so there is nothing to download. */
const SURFACE = {
  plaster: ['vW', 'float st = fbmS(vec2(p.x*1.3+p.z, p.y*.22)); float gr = noiS(p.xy*9.+p.z*5.); tone = .86+.2*st+.08*(gr-.5); hgt = gr*.006;'],
  stone: ['vW', 'float n = fbmS(p.xz*1.6+p.y*2.); vec2 e = abs(fract(p.xz*vec2(.7,.7))-.5); float j = smoothstep(.47,.495,max(e.x,e.y))*fade; tone = .84+.3*n-.2*j; hgt = n*.01-j*.012;'],
  wood: ['vL', 'float b = p.y*7.; float id = floor(b); float g = fbmS(vec2(p.x*1.5+id*7., p.y*38.)); float j = smoothstep(.1,.0,fract(b))*fade; tone = .78+.36*g+.1*(hasS(vec2(id,3.))-.5)-.3*j; hgt = g*.006-j*.012;'],
  tin: ['vL', 'float w = sin(p.x*42.); float r = fbmS(p.xz*2.5+p.y); tone = .86+.24*r+.07*w*fade; hgt = w*.011*fade;'],
  leaf: ['vW', 'float n = fbmS(p.xy*4.+p.z*3.); tone = .62+.75*n; hgt = n*.09;'],
  weave: ['vL', 'vec2 q = p.xy*13.; float k = sin(q.x*3.1)*sin(q.y*3.1); tone = .88+.14*k*fade+.12*noiS(p.xy*3.); hgt = k*.01*fade;']
};
const rich = (m, kind) => {
  const [space, code] = SURFACE[kind];
  m.onBeforeCompile = s => {
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vW, vL;').replace('#include <project_vertex>', `#include <project_vertex>
      vec4 wq = vec4(transformed, 1.);
      #ifdef USE_INSTANCING
        wq = instanceMatrix * wq;
      #endif
      vL = transformed; vW = (modelMatrix * wq).xyz;`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      varying vec3 vW, vL; float hgt = 0.;
      float hasS(vec2 p){ p = fract(p*vec2(.1031,.1030)); p += dot(p, p.yx+33.33); return fract((p.x+p.y)*p.x); }
      float noiS(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); return mix(mix(hasS(i),hasS(i+vec2(1,0)),f.x), mix(hasS(i+vec2(0,1)),hasS(i+vec2(1,1)),f.x), f.y); }
      float fbmS(vec2 p){ return noiS(p)*.55+noiS(p*2.1+3.)*.3+noiS(p*4.3+9.)*.15; }`)
      .replace('#include <color_fragment>', `#include <color_fragment>
      { vec3 p = ${space}; float tone = 1.; float fade = 1.-smoothstep(.012, .05, fwidth(p.x)+fwidth(p.y)*.5); ${code} diffuseColor.rgb *= tone; }`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
      { vec3 X = dFdx(-vViewPosition), Y = dFdy(-vViewPosition), r1 = cross(Y, normal), r2 = cross(normal, X); float det = dot(X, r1)*faceDirection;
        normal = normalize(abs(det)*normal - sign(det)*(dFdx(hgt)*r1 + dFdy(hgt)*r2)); }`);
  };
  m.customProgramCacheKey = () => kind;
  return m;
};
const plain = kind => { const m = new T.MeshStandardMaterial({ roughness: .78 }); return kind ? rich(m, kind) : m; };
const matte = (c, kind, rough = .8) => rich(new T.MeshStandardMaterial({ color: c, roughness: rough }), kind);
many(new T.BoxGeometry(1, CH, DEPTH), plain('plaster'), cells, (c, i, m) => { at.position.set(c.x, c.y, 0); m.setColorAt(i, tint.set(TINT[c.l])); });
many(new T.BoxGeometry(1.06, .1, DEPTH + .14), plain('plaster'), cells, (c, i, m) => { at.position.set(c.x, c.y + CH / 2, 0); m.setColorAt(i, tint.set(TINT[c.l]).multiplyScalar(.72)); });

const windows = [];
for (const c of cells) for (const dx of [-.29, 0, .29]) windows.push({ x: c.x + dx, y: c.y - .04, z: DEPTH / 2 + .03, w: .19, h: .62 });

/* Facade detail: window surrounds, sills and air conditioners */
const facade = windows.slice();
many(new T.BoxGeometry(.25, .7, .04), plain(), facade, (w, i, m) => { at.position.set(w.x, w.y, DEPTH / 2); m.setColorAt(i, tint.set(TINT[cells[Math.floor(i / 3)].l]).lerp(new T.Color('#fffaf1'), .55)); });
many(new T.BoxGeometry(.29, .05, .13), plain(), facade, (w, i, m) => { at.position.set(w.x, w.y - .36, DEPTH / 2 + .05); m.setColorAt(i, tint.set('#fff6e6')); });
many(new T.BoxGeometry(.24, .17, .14), mat('#eef0ef'), facade.filter(() => rnd() > .84), w => at.position.set(w.x, w.y - .49, DEPTH / 2 + .09));

/* Rooftops */
const top = (l, c) => QUAY + 7 * CH;
for (const [l, c, kind] of [[0, 0, 'tank'], [1, 0, 'mast'], [1, 4, 'tank'], [2, 2, 'tree'], [3, 0, 'tree'], [3, 4, 'mast'], [4, 3, 'tank']]) {
  const x = l * 6 + c - 14, y = top(l, c);
  if (kind === 'tank') scene.add(put(cyl(.3, .3, .55, '#cfd6da'), x, y + .5), put(cyl(.04, .04, .3, '#777'), x - .15, y + .15), put(cyl(.04, .04, .3, '#777'), x + .15, y + .15));
  if (kind === 'mast') scene.add(put(cyl(.03, .05, 1.7, '#e9e2d6'), x, y + .85), put(ball(.1, '#f0443a'), x, y + 1.72));
  if (kind === 'tree') scene.add(put(box(.7, .22, .5, '#c4583c'), x, y + .15), put(ball(.36, '#3f8f5b'), x - .1, y + .5), put(ball(.26, '#5aa869'), x + .2, y + .46));
}

/* Low-rise skyline with palms */
const blocks = [];
for (let i = 0; i < 58; i++) {
  const back = i % 2, x = -48 + i * 1.95 + rnd() * .8, tall = rnd() > .88;
  blocks.push({ x, h: QUAY + (back ? 2.2 + rnd() * 3 : 1.6 + rnd() * 2) + (tall ? 2.6 : 0), w: 1.4 + rnd() * 1.2, z: back ? -20 : -13 });
}
many(new T.BoxGeometry(1, 1, 2), plain('plaster'), blocks, (b, i, m) => { at.position.set(b.x, b.h / 2, b.z); at.scale.set(b.w, b.h, 1); m.setColorAt(i, tint.set(b.z < -15 ? '#a9b8d2' : ['#93a6c6', '#b7a7b8', '#9db7bd'][i % 3])); });
for (const b of blocks) for (let y = QUAY + .7; y < b.h - .3; y += .75) for (let x = -b.w / 2 + .3; x < b.w / 2 - .15; x += .42) if (rnd() > .45) windows.push({ x: b.x + x, y, z: b.z + 1.02, w: .16, h: .28, far: true });
const palms = Array.from({ length: 16 }, (_, i) => ({ x: -44 + i * 6.2 + rnd() * 3, h: 3.6 + rnd() * 2, z: -8 - rnd() * 3 }));
many(new T.CylinderGeometry(.06, .11, 1, 7), mat('#8a7058'), palms, p => { at.position.set(p.x, QUAY + p.h / 2, p.z); at.scale.set(1, p.h, 1); });
const fronds = palms.flatMap(p => Array.from({ length: 9 }, (_, k) => ({ ...p, a: k / 9 * Math.PI * 2 })));
many(new T.SphereGeometry(1, 8, 6), mat('#4f9464'), fronds, f => { at.position.set(f.x + Math.cos(f.a) * .62, QUAY + f.h - .14, f.z + Math.sin(f.a) * .62); at.rotation.set(0, -f.a, -.42); at.scale.set(.82, .06, .17); });
at.rotation.set(0, 0, 0);

/* The shrimp monument of Phan Ngoc Hien square: a tiger prawn hugging the globe */
const world = () => {
  const c = document.createElement('canvas'), g = c.getContext('2d'); c.width = 2048; c.height = 1024;
  g.fillStyle = '#2f7fb8'; g.fillRect(0, 0, 2048, 1024);
  const land = (color, ...pts) => { g.fillStyle = g.strokeStyle = color; g.lineWidth = 8; g.lineJoin = 'round'; g.beginPath(); for (let i = 0; i < pts.length; i += 2) g.lineTo((pts[i] + 180) / 360 * 2048, (90 - pts[i + 1]) / 180 * 1024); g.closePath(); g.fill(); g.stroke(); };
  const W = '#f7f8f5';
  land(W, 28, 70, 100, 76, 178, 68, 160, 60, 142, 54, 134, 43, 127, 38, 122, 38, 121, 30, 116, 23, 108, 21, 109, 12, 105, 9, 100, 13, 103, 2, 98, 9, 94, 17, 88, 22, 80, 15, 78, 8, 73, 18, 67, 25, 57, 26, 50, 30, 58, 22, 44, 13, 35, 30, 28, 40);
  land(W, 114, -22, 122, -17, 131, -12, 137, -12, 140, -17, 143, -11, 153, -26, 148, -38, 138, -35, 130, -32, 116, -35);
  land(W, -15, 15, 10, 37, 32, 31, 43, 11, 51, 11, 40, -5, 40, -16, 32, -28, 19, -34, 9, 4, -8, 5);
  land(W, 96, 5, 104, -4, 106, -6, 102, -5); land(W, 109, 1, 116, 6, 118, 1, 115, -4, 110, -2); land(W, 106, -6.5, 114, -7.5, 113, -8.5, 106, -7.5);
  land(W, 132, -1, 141, -3, 150, -10, 138, -8); land(W, 120, 18, 124, 13, 126, 7, 121, 14); land(W, 131, 32, 140, 36, 142, 43, 138, 37); land(W, 44, -16, 50, -16, 46, -25);
  land('#e2332b', 103, 22, 108, 21, 106, 18, 109, 13, 106, 9.5, 105, 9, 107, 13, 105, 18);
  g.fillStyle = '#e0a21d'; g.font = '800 88px "Big Shoulders Display", "Arial Narrow", sans-serif'; g.textAlign = 'center'; g.fillText('CÀ MAU', (93 + 180) / 360 * 2048, 322);
  const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8;
  const m = mesh(new T.SphereGeometry(2.1, 56, 40), new T.MeshStandardMaterial({ map: t, roughness: .32, metalness: .05 })); m.rotation.y = 2.889; return m;
};
const tube = (pts, r, c) => mesh(new T.TubeGeometry(new T.CatmullRomCurve3(pts.map(p => new T.Vector3(...p))), 40, r, 8), c);
const blob = (sx, sy, sz, c) => { const m = ball(1, c); m.scale.set(sx, sy, sz); return m; };
const shell = [mat('#7d8c45'), mat('#e3cf62'), mat('#56682f')], pink = mat('#ee9a80');
const glossy = new T.MeshPhysicalMaterial({ vertexColors: true, roughness: .38, clearcoat: .7, clearcoatRoughness: .22 });
const prawn = group();
{ // One lofted body: smooth carapace, then six overlapping, banded tail segments that follow the globe
  const line = [[-2.5, 2.98, .1], [-2.1, 2.88, .34], [-1.65, 2.8, .53], [-1.15, 2.74, .62], [-.62, 2.66, .62]];
  for (let i = 1; i < 10; i++) { const a = (104 - i * 13.2) * Math.PI / 180, r = .6 - i * .037, q = 2.1 + r * .82; line.push([Math.cos(a) * q, Math.sin(a) * q, r]); }
  const curve = new T.CatmullRomCurve3(line.map(([x, y]) => new T.Vector3(x, y, 0))), last = line.length - 1, N = 260, S = 36;
  const pos = [], col = [], idx = [], p = new T.Vector3(), q = new T.Vector3(), c = new T.Color(), ease = (a, b, x) => { x = Math.min(1, Math.max(0, (x - a) / (b - a))); return x * x * (3 - 2 * x); };
  const olive = new T.Color('#74843c'), dark = new T.Color('#36451f'), gold = new T.Color('#ecd467'), belly = new T.Color('#d9c79a');
  for (let i = 0; i <= N; i++) {
    const u = i / N, k = u * last, j = Math.min(last - 1, Math.floor(k)), f = k - j;
    curve.getPoint(u, p); curve.getPoint(Math.min(1, u + .002), q); if (i === N) { curve.getPoint(1 - .002, q); q.subVectors(p, q); } else q.sub(p); q.normalize();
    let r = line[j][2] + (line[j + 1][2] - line[j][2]) * f;
    const s = (k - 4) / 1.5, tail = s > 0, seg = tail ? s % 1 : 0;
    if (tail) r *= 1.05 - .13 * ease(.62, 1, seg) - .05 * ease(.12, 0, seg);
    if (i === 0 || i === N) r = .001;
    for (let n = 0; n < S; n++) {
      const a = n / S * Math.PI * 2, up = Math.cos(a);
      pos.push(p.x - q.y * up * r, p.y + q.x * up * r, Math.sin(a) * r * .92);
      c.copy(olive);
      if (tail) { c.lerp(dark, ease(.3, .5, seg) * .85); c.lerp(gold, ease(.66, .72, seg) * ease(.98, .92, seg)); }
      else { c.lerp(dark, .55 * ease(.55, .7, Math.sin(k * 2.6 + up * .8))); c.lerp(gold, ease(3.45, 3.55, k) * ease(3.95, 3.85, k)); }
      c.lerp(belly, ease(-.35, -.8, up) * .8); col.push(c.r, c.g, c.b);
      if (i < N) { const b = i * S + n, d = i * S + (n + 1) % S; idx.push(b, d, b + S, d, d + S, b + S); }
    }
  }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new T.Float32BufferAttribute(col, 3)); g.setIndex(idx); g.computeVertexNormals();
  glossy.side = T.DoubleSide; prawn.add(mesh(g, glossy));
}
for (let i = 0; i < 7; i++) for (const z of [.3, -.3]) { const a = (92 - i * 12) * Math.PI / 180; prawn.add(put(blob(.075, .27, .06, pink), Math.cos(a) * 2.16, Math.sin(a) * 2.16, z * 1.5, z, 0, a - Math.PI / 2 + .45)); }
prawn.add(put(mesh(new T.ConeGeometry(.11, 1.5, 12), shell[2]), -2.75, 3.12, 0, 0, 0, 1.3));
for (const z of [.36, -.36]) prawn.add(put(cyl(.05, .07, .22, shell[2]), -2.1, 3.02, z, z * 2), put(ball(.13, new T.MeshPhysicalMaterial({ color: '#0d0b12', roughness: .1, clearcoat: 1 })), -2.13, 3.12, z * 1.25));
for (let i = 0; i < 5; i++) prawn.add(tube([[-.75 - i * .26, 2.35, .35], [-1.35 - i * .34, 1.95 - i * .02, .75], [-1.7 - i * .34, 1.2 + i * .1, .7]], .06, pink));
for (const z of [.25, -.25]) prawn.add(tube([[-2.05, 2.75, z], [-2.5, 3.7, z * 2], [-.9, 4.25, z * 3], [1.4, 3.7, z * 4], [3.4, 3.35, z * 5]], .035, pink));
for (const k of [-.5, 0, .5]) prawn.add(put(blob(.2, .62, .1, k ? shell[1] : pink), 2.42 + k * .35, -.95, k * .5, 0, 0, k * .7));
const brown = mat('#8a4226'), foam = mat('#fbfbf7'), stone = matte('#b9b3b4', 'stone');
const disc = (r, x, y, z = 0, c = foam, d = .5) => put(cyl(r, r, d, c), x, y, z, Math.PI / 2);
const monument = group(
  put(cyl(4.1, 4.2, .2, stone), 0, .1), put(cyl(3.7, 3.8, .2, stone), 0, .3), put(cyl(3.3, 3.3, .06, '#2d8197'), 0, .42),
  put(box(.55, 3.4, .55, brown), 0, 2), put(mesh(new T.TorusGeometry(2.2, .17, 14, 40, Math.PI * .7), brown), 0, 5.7, 0, 0, 0, Math.PI * 1.15),
  disc(1.15, -.95, .9, -.3, brown, .4), disc(.75, -2.05, .7, -.3, brown, .4), disc(.45, -2.75, .55, -.3, brown, .4),
  disc(1.15, 1.55, 1.1, .2), disc(.95, 2.45, .85, .1), disc(.95, 1.75, 2.3, .1), disc(.7, 2.45, 2, 0), disc(.62, 2.1, 3.3, .1), disc(.42, 2.75, 2.9, .1), disc(.36, 2.5, 4, .1), disc(.5, 3.05, .7, .3), disc(.45, .75, .7, .7), disc(.3, -.6, .6, 1), disc(.24, 3, 3.6, 0),
  put(group(world(), prawn), 0, 5.7));
monument.children.at(-1).children[0].position.set(0, 0, 0);
scene.add(monument);
const flood = new T.PointLight('#ffd9a0', 0, 16, 1.6), flood2 = new T.PointLight('#8fc4ff', 0, 13, 1.6);
monument.add(put(flood, -3, 2.6, 5), put(flood2, 4, 1.4, 4));

/* Gành Hào bridge: a long low road bridge leaving on the right */
const bridge = group();
for (let i = 0; i < 14; i++) { const y = 2.2 + Math.sin(i / 13 * Math.PI) * 1.5; bridge.add(put(box(2.06, .24, 1.5, '#e8dcc8'), i * 2, y, 0, 0, 0, Math.cos(i / 13 * Math.PI) * .18), put(box(2.06, .1, .06, '#fffaf1'), i * 2, y + .4, .72, 0, 0, Math.cos(i / 13 * Math.PI) * .18)); if (i % 3 === 1) bridge.add(put(box(.5, y, 1.1, '#c9bba5'), i * 2, y / 2)); }
scene.add(put(bridge, 31, 0, 6.5 - 14));

/* Embankment, mangroves on stilt roots, houses on the river */
scene.add(put(box(150, QUAY, 34, matte('#d9c6a9', 'stone')), 0, QUAY / 2, -14), put(box(150, .16, .3, '#f7e8cf'), 0, QUAY + .06, 2.9));
const grove = [-24, -22.6, -20.8, -19.4, -14.4, -13.2, -11.9, -6, -4.9, -.6, .5, 6.2, 7.4, 17.6, 19, 20.6, 22.2, 24, 34, 35.4, 37, 39, 41].map(x => ({ x, z: 3.7 + rnd() * .7, s: .72 + rnd() * .3 }));
const roots = grove.flatMap(g => Array.from({ length: 7 }, (_, k) => ({ ...g, a: k / 7 * 6.28 + rnd() })));
many(new T.CylinderGeometry(.025, .045, 1.05, 6), mat('#7a4f3a'), roots, r => { const d = .26 * r.s; at.position.set(r.x + Math.cos(r.a) * d, .42 * r.s, r.z + Math.sin(r.a) * d); at.rotation.set(-Math.sin(r.a) * .55, 0, Math.cos(r.a) * .55); at.scale.setScalar(r.s); });
at.rotation.set(0, 0, 0);
const lumpy = new T.IcosahedronGeometry(1, 5);
{ const p = lumpy.attributes.position, q = new T.Vector3(); for (let i = 0; i < p.count; i++) { q.fromBufferAttribute(p, i); q.multiplyScalar(1 + .085 * Math.sin(q.x * 7 + q.y * 3) * Math.sin(q.y * 8 - q.z * 4) + .06 * Math.sin(q.z * 11 + q.x * 5)); p.setXYZ(i, q.x, q.y, q.z); } lumpy.computeVertexNormals(); }
const leaves = grove.flatMap((g, i) => [[0, 1.45, .52], [-.42, 1.2, .4], [.44, 1.22, .42], [.1, 1.12, .46]].map(([x, y, r], k) => ({ x: g.x + x * g.s, y: y * g.s, z: g.z + (k === 3 ? .25 : 0), r: r * g.s, c: (i + k) % 3 })));
many(lumpy, plain('leaf'), leaves, (l, i, m) => { at.position.set(l.x, l.y, l.z); at.scale.set(l.r, l.r * .82, l.r); m.setColorAt(i, tint.set(['#3f8f5b', '#5da557', '#2f7a55'][l.c])); });

const gable = (w, h, d, c) => { const s = new T.Shape(); s.moveTo(-w / 2, 0); s.lineTo(w / 2, 0); s.lineTo(0, h); const g = new T.ExtrudeGeometry(s, { depth: d, bevelEnabled: false }); g.translate(0, 0, -d / 2); g.rotateY(Math.PI / 2); return mesh(g, c); };
[[-17.4, '#4fa3b8', '#a8573a'], [-9.2, '#f0c56a', '#7d5a44'], [-2.7, '#7cc0a0', '#a8573a'], [3.4, '#e98c78', '#7d5a44'], [10, '#6fa6d6', '#a8573a'], [13.2, '#f3dfb4', '#7d5a44'], [27.4, '#e98c78', '#a8573a'], [30.4, '#7cc0a0', '#7d5a44']].forEach(([x, wall, roof]) => {
  const h = group(put(box(2.4, .08, 1.7, matte('#9a7350', 'wood')), 0, .42), put(box(1.9, .85, 1.1, matte(wall, 'wood')), 0, .88, -.15), put(gable(1.5, .5, 2.2, matte(roof, 'tin', .5)), 0, 1.3, -.15), put(box(.34, .62, .03, '#5a3a2c'), .1, .77, .41));
  for (const px of [-1.1, -.4, .4, 1.1]) for (const pz of [-.7, .75]) h.add(put(cyl(.04, .04, .9, '#6b4a36'), px, .05, pz));
  scene.add(put(h, x, 0, 4.6));
  for (const wx of [-.55, .65]) windows.push({ x: x + wx, y: .95, z: 5.02, w: .32, h: .32, house: true });
});

/* String lights along the embankment */
const bulbs = [], posts = [];
for (let i = -7; i < 12; i++) { posts.push({ x: i * 4 }); for (let k = 1; k < 8; k++) { const u = k / 8; bulbs.push({ x: (i + u) * 4, y: QUAY + 1.5 - 1.5 * u * (1 - u) }); } }
many(new T.CylinderGeometry(.03, .04, 1.5, 8), mat('#5b4a44'), posts, p => at.position.set(p.x, QUAY + .75, 2.7));
many(new T.BoxGeometry(1, .018, .018), mat('#4a3c38'), bulbs.flatMap((b, i) => i % 7 === 6 ? [] : [[b, bulbs[i + 1]]]), ([a, b]) => { at.position.set((a.x + b.x) / 2, (a.y + b.y) / 2 + .05, 2.7); at.rotation.set(0, 0, Math.atan2(b.y - a.y, b.x - a.x)); at.scale.x = Math.hypot(b.x - a.x, b.y - a.y); });
at.rotation.set(0, 0, 0);
const bulbMat = new T.MeshBasicMaterial(), bulb = many(new T.SphereGeometry(.055, 10, 8), bulbMat, bulbs, b => at.position.set(b.x, b.y, 2.7));
bulb.castShadow = false;

/* Boats: a composite longboat (vỏ lãi) under way and a floating-market boat with its sample pole (cây bẹo) */
const hull = (l, h, w, c) => { const g = mesh(new T.SphereGeometry(1, 28, 10, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), c), lid = mesh(new T.CircleGeometry(1, 28), '#c79c6b'); g.scale.set(l / 2, h, w / 2); lid.rotation.x = -Math.PI / 2; lid.scale.set(l / 2 * .97, w / 2 * .92, 1); return group(g, put(lid, 0, 0, 0, -Math.PI / 2)); };
const rider = shirt => group(put(cyl(.13, .19, .5, shirt), 0, .3), put(ball(.12, '#d8a47f'), 0, .66), put(mesh(new T.ConeGeometry(.31, .2, 20), '#f3e2b5'), 0, .8));
const boat = group(put(hull(4.8, .42, .8, new T.MeshPhysicalMaterial({ color: '#2f9e8f', roughness: .3, clearcoat: .8 })), 0, .36), put(rider('#d8433a'), -1.5, .3), put(rider('#fff1dc'), .3, .3), put(box(.4, .28, .3, '#3a3a44'), -2, .55), put(cyl(.025, .025, 1.7, '#8b8b95'), -2.85, .3, 0, 0, 0, 1.2), put(box(.9, .22, .4, '#e9b24c'), 1.2, .46));
const lamp = put(ball(.08, new T.MeshBasicMaterial({ color: '#ffe39a' })), 2.1, .52);
boat.add(lamp);
const market = group(put(hull(4.6, .75, 1.5, matte('#9a5733', 'wood', .6)), 0, .55), put(mesh(new T.CylinderGeometry(.68, .68, 2, 24, 1, false, -Math.PI / 2, Math.PI), matte('#c4945c', 'weave')), -.5, .62, 0, 0, 0, Math.PI / 2), put(blob(.5, .22, .5, '#d2332b'), 1.95, .5), put(ball(.09, '#fff'), 2.05, .56, .46), put(cyl(.03, .04, 3.6, '#c9a96a'), 1.1, 2.1, .1), put(rider('#6a5acd'), 1.55, .5, .2));
[['#f0a52e', .2, 3.7], ['#5da557', .2, 3.3], ['#ef7f3a', .24, 2.85], ['#f0c93a', .19, 2.4]].forEach(([c, r, y], i) => market.add(put(ball(r, c), 1.1 + (i % 2 ? .22 : -.2), y, .15)));
[['#ef7f3a', .8], ['#5da557', .45], ['#f0c93a', 1.15]].forEach(([c, x], i) => market.add(put(ball(.22, c), x, .72, .45 - i * .15)));
scene.add(boat, market);
const weeds = Array.from({ length: 84 }, (_, i) => { const g = Math.floor(i / 7); return { g, x: -24 + g * 5.2 + rnd() * 1.5, z: 7 + (g * 3.7) % 7 + rnd() * .7, s: .16 + rnd() * .16 }; });
const weed = many(new T.SphereGeometry(1, 10, 8), plain(), weeds, (w, i, m) => { at.position.set(w.x, .04, w.z); m.setColorAt(i, tint.set(i % 9 ? '#4f9a56' : '#b48be0')); });

/* Windows light up at night and around the pointer */
const glass = new T.InstancedMesh(new T.PlaneGeometry(1, 1), new T.MeshBasicMaterial(), windows.length);
windows.forEach((w, i) => { at.position.set(w.x, w.y, w.z); at.scale.set(w.w, w.h, 1); at.updateMatrix(); glass.setMatrixAt(i, at.matrix); w.on = .15 + rnd() * .95; w.k = rnd() * 6.3; w.glow = 0; glass.setColorAt(i, tint); });
glass.frustumCulled = false; scene.add(glass);
const dayGlass = new T.Color('#41607f'), darkGlass = new T.Color('#241d4d'), lit = new T.Color('#ffb84d'), farDay = new T.Color('#c7d4e6'), base = new T.Color(), baseFar = new T.Color();

/* Hour of day: sky top, horizon, water, light colour, key, ambient, night */
const NIGHT = ['#0d0b33', '#43307a', '#15123f', '#b6bbff', 1.25, .85, 1], DAY = ['#3a9bd0', '#d8eff0', '#2b7c8c', '#fff1d8', 2.5, 1.35, 0];
const HOURS = [[0, NIGHT], [4.6, NIGHT], [6, ['#5b5aa6', '#ffb199', '#6b5a8a', '#ffc79a', 1.9, 1, .3]], [8, DAY], [15.5, DAY], [17.6, ['#5a3d8f', '#ff9a5c', '#7a4a78', '#ffb070', 2.2, 1, .3]], [19, ['#1c1650', '#b04d83', '#2a1c55', '#d0a8ff', 1.1, .85, .85]], [20.5, NIGHT], [24, NIGHT]]
  .map(([h, v]) => [h, v.map(x => typeof x === 'string' ? new T.Color(x) : x)]);
const now = [0, 1, 2, 3].map(() => new T.Color());
const mixHour = h => {
  let i = 0; while (i < HOURS.length - 2 && h > HOURS[i + 1][0]) i++;
  const [h0, a] = HOURS[i], [h1, b] = HOURS[i + 1], k = Math.min(1, Math.max(0, (h - h0) / (h1 - h0)));
  for (let j = 0; j < 4; j++) now[j].lerpColors(a[j], b[j], k);
  return [4, 5, 6].map(j => a[j] + (b[j] - a[j]) * k);
};

/* Sky, clouds, stars and the rippling reflection are drawn in one screen pass */
const rt = new T.WebGLRenderTarget(4, 4, { samples: 4, type: T.HalfFloatType });
const white = new T.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1), black = new T.DataTexture(new Uint8Array([0, 0, 0, 255]), 1, 1); white.needsUpdate = black.needsUpdate = true;
const U = { tex: { value: rt.texture }, ao: { value: white }, glow: { value: black }, haze: { value: black }, W: { value: .37 }, asp: { value: 1 }, top: { value: now[0] }, hor: { value: now[1] }, wat: { value: now[2] }, sun: { value: new T.Vector2() }, sunC: { value: new T.Color() }, night: { value: 0 }, time: { value: 0 } };
const quad = new T.Mesh(new T.PlaneGeometry(2, 2), new T.ShaderMaterial({
  uniforms: U, depthTest: false, depthWrite: false,
  vertexShader: 'varying vec2 v; void main(){ v = uv; gl_Position = vec4(position.xy, 0., 1.); }',
  fragmentShader: `
varying vec2 v; uniform sampler2D tex, ao, glow, haze; uniform float W, asp, night, time; uniform vec3 top, hor, wat, sunC; uniform vec2 sun;
float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float noise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); return mix(mix(hash(i), hash(i+vec2(1,0)), f.x), mix(hash(i+vec2(0,1)), hash(i+vec2(1,1)), f.x), f.y); }
float fbm(vec2 p){ float s = 0., a = .5; for(int i = 0; i < 5; i++){ s += a*noise(p); p = p*2.03+7.; a *= .5; } return s; }
vec3 heaven(vec2 p){
  float g = clamp((p.y-W)/(1.-W), 0., 1.);
  vec3 c = mix(hor, top, pow(g, .7));
  vec2 q = vec2(p.x*asp, p.y);
  vec2 cell = floor(q*70.); float s = hash(cell);
  vec2 o = fract(q*70.)-.5;
  c += step(.975, s) * smoothstep(.16, .0, length(o)) * night * g * (.6+.4*sin(time*2.+s*90.));
  float d = length(q-vec2(sun.x*asp, sun.y));
  c += sunC * (.32*exp(-d*7.) + .12*exp(-d*2.5));
  c = mix(c, sunC, smoothstep(.052, .049, d));
  vec2 cp = vec2(q.x*2.1+time*.012, (p.y-W)*6.);
  float n = fbm(cp + fbm(cp*1.7)*.7);
  float m = smoothstep(.5, .72, n) * smoothstep(1.05, .35, g);
  float lift = smoothstep(.0, .22, n - fbm(cp + vec2(.12, .22) + fbm(cp*1.7)*.7) + .1);
  vec3 cloud = mix(mix(hor, top, .45), mix(hor, vec3(1.), .55*(1.-night*.85)) , lift);
  return mix(c, cloud, m*.85);
}
vec4 solid(vec2 p){
  vec4 c = texture2D(tex, p); float a = texture2D(ao, p).x, l = max(c.r, max(c.g, c.b));
  c.rgb *= mix(mix(vec3(.16, .13, .24), vec3(1.), a), vec3(1.), smoothstep(.9, 1.1, l)); return c;
}
vec3 view(vec2 p){ vec4 c = solid(p); return heaven(p)*(1.-c.a) + c.rgb + texture2D(glow, p).rgb*.55 + texture2D(haze, p).rgb*.5; }
void main(){
  vec3 c;
  if (v.y >= W) c = view(v);
  else {
    float d = W-v.y;
    float wave = noise(vec2(v.x*asp*5., d*110.-time*1.1))-.5 + .5*(noise(vec2(v.x*asp*14.+4., d*240.+time*1.6))-.5);
    vec2 r = vec2(v.x + wave*(.006+d*.07), min(W + d*1.15 + wave*d*.06, .998));
    c = mix(view(r), wat, .28+d*.9);
    c += sunC * (.12*smoothstep(.2, .5, wave)*exp(-abs(v.x-sun.x)*5.) + .5*smoothstep(.32, .6, wave)*exp(-abs(v.x-sun.x)*asp*11.));
    c = mix(c, vec3(.004, .018, .035), smoothstep(.02, .3, d)*.82);
    vec4 f = solid(v); c = c*(1.-f.a) + f.rgb + (texture2D(glow, v).rgb*.55 + texture2D(haze, v).rgb*.5)*f.a;
  }
  c = mix(c, .9 + .1*(1.-exp(-(c-.9)/.1)), step(.9, c));            // soft highlights
  float g = dot(c, vec3(.2126, .7152, .0722)); c = max(mix(vec3(g), c, 1.1), 0.);
  vec2 q = v-.5; c *= 1.-dot(q, q)*.32;
  c += (hash(gl_FragCoord.xy)-.5)/255.;                             // no banding in the sky
  gl_FragColor = vec4(c, 1.);
  #include <colorspace_fragment>
}` }));
quad.frustumCulled = false;
const screen = new T.Scene(); screen.add(quad);
const flat = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1), edge = new T.Vector3(), aim = new T.Vector3();

/* Ambient occlusion, its blur, and a two-size glow; each is a small screen pass */
const depth = new T.DepthTexture(4, 4, T.UnsignedIntType);
const target = () => new T.WebGLRenderTarget(4, 4, { type: T.HalfFloatType, depthBuffer: false });
const aoA = target(), aoB = target(), glowA = target(), glowB = target(), glowC = target(), glowD = target();
const pass = (uniforms, code) => { const s = new T.Scene(), m = new T.ShaderMaterial({ uniforms, depthTest: false, depthWrite: false, vertexShader: 'varying vec2 v; void main(){ v = uv; gl_Position = vec4(position.xy, 0., 1.); }', fragmentShader: 'varying vec2 v;\n' + code }), q = new T.Mesh(new T.PlaneGeometry(2, 2), m); q.frustumCulled = false; s.add(q); return { s, u: uniforms }; };
const run = (p, to, w, h) => { w = Math.max(1, Math.round(w)); h = Math.max(1, Math.round(h)); if (to.width !== w || to.height !== h) to.setSize(w, h); R.setRenderTarget(to); R.render(p.s, flat); };
const aoPass = pass({ dep: { value: depth }, inv: { value: new T.Matrix4() }, proj: { value: 1 }, asp: { value: 1 } }, `
uniform sampler2D dep; uniform mat4 inv; uniform float proj, asp;
vec3 at(vec2 p){ vec4 q = inv*vec4(vec3(p, texture2D(dep, p).x)*2.-1., 1.); return q.xyz/q.w; }
void main(){
  float z = texture2D(dep, v).x; if (z > .99999) { gl_FragColor = vec4(1.); return; }
  vec3 P = at(v), n = normalize(cross(dFdx(P), dFdy(P)));
  float rot = fract(52.9829189*fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715))))*6.2832, occ = 0.;
  float scale = proj*.5/-P.z;
  for (int i = 0; i < 14; i++) {
    float k = (float(i)+.5)/14., a = rot + float(i)*2.39996, r = 1.15*sqrt(k)*scale;
    vec3 d = at(v + vec2(cos(a)/asp, sin(a))*r) - P; float l = length(d)+1e-4;
    occ += max(0., dot(n, d)/l - .12) * smoothstep(1.7, .3, l);
  }
  gl_FragColor = vec4(vec3(clamp(1. - occ/14.*2.3, 0., 1.)), 1.);
}`);
const aoBlur = pass({ tex: { value: null }, dep: { value: depth }, dir: { value: new T.Vector2() } }, `
uniform sampler2D tex, dep; uniform vec2 dir;
void main(){ float z = texture2D(dep, v).x, s = 0., w = 0.; for (int i = -3; i <= 3; i++) { vec2 p = v + dir*float(i); float k = exp(-abs(texture2D(dep, p).x - z)*2500.) * (1.-abs(float(i))*.2); s += texture2D(tex, p).x*k; w += k; } gl_FragColor = vec4(vec3(s/w), 1.); }`);
const bright = pass({ tex: { value: null }, night: { value: 0 } }, `
uniform sampler2D tex; uniform float night;
void main(){ vec3 c = texture2D(tex, v).rgb; float l = max(c.r, max(c.g, c.b)); gl_FragColor = vec4(min(c, 4.)*smoothstep(1.02, 1.5, l)*(.25+.75*night), 1.); }`);
const soften = pass({ tex: { value: null }, dir: { value: new T.Vector2() } }, `
uniform sampler2D tex; uniform vec2 dir;
void main(){ vec3 s = vec3(0.); float w = 0.; for (int i = -6; i <= 6; i++) { float k = exp(-float(i*i)/14.); s += texture2D(tex, v + dir*float(i)).rgb*k; w += k; } gl_FragColor = vec4(s/w, 1.); }`);
const blur = (p, from, to, x, y, w, h) => { p.u.tex.value = from.texture; p.u.dir.value.set(x, y); run(p, to, w, h); };
// 2: everything, 1: no ambient occlusion, 0: no glow either and fewer pixels. Drops by itself when frames are slow.
let quality = matchMedia('(pointer: coarse)').matches || innerWidth < 760 ? 1 : 2, before = 0, slow = 0, seen = 0;
const pace = v => {
  const n = performance.now(), d = n - before; before = n;
  if (d > 250 || still.matches) return;
  seen++; if (d > 27) slow++;
  if (seen === 90) { if (slow > 55 && quality) { quality--; if (!quality) v.maxDpr = 1; } seen = slow = 0; }
};

/* Which section decides the hour and the framing */
const open = [...document.querySelectorAll('[data-open]')], shown = new Set();
let hour = null, pan = 0, zoom = 1, mouse = null;
const host = document.querySelector('.city');
const v = view(host, 'A river in Cà Mau with the word Khang built out of buildings, the shrimp monument hugging a globe, stilt houses, mangroves and boats', {
  scene, cam: new T.PerspectiveCamera(24, 1, 5, 200), maxDpr: 1.5, count: 0, line: .37,
  fit() {},
  render(w, h) {
    if (rt.width !== w || rt.height !== h) rt.setSize(w, h);
    pace(this);
    R.setRenderTarget(rt); R.clear(); R.render(scene, this.cam);
    if (quality > 1) {
      const a = w / 2, b = h / 2; aoPass.u.inv.value.copy(this.cam.projectionMatrixInverse); aoPass.u.proj.value = this.cam.projectionMatrix.elements[5]; aoPass.u.asp.value = w / h;
      run(aoPass, aoA, a, b); blur(aoBlur, aoA, aoB, 1.5 / a, 0, a, b); blur(aoBlur, aoB, aoA, 0, 1.5 / b, a, b);
    }
    if (quality) {
      const a = w / 4, b = h / 4; bright.u.tex.value = rt.texture; bright.u.night.value = U.night.value; run(bright, glowA, a, b);
      blur(soften, glowA, glowB, 1 / a, 0, a, b); blur(soften, glowB, glowA, 0, 1 / b, a, b);
      blur(soften, glowA, glowC, 4 / a, 0, a / 2, b / 2); blur(soften, glowC, glowD, 0, 4 / b, a / 2, b / 2);
    }
    U.ao.value = quality > 1 ? aoA.texture : white; U.glow.value = quality ? glowA.texture : black; U.haze.value = quality ? glowD.texture : black;
    R.setRenderTarget(null); R.setViewport(0, 0, w, h); R.setScissor(0, 0, w, h); R.render(screen, flat);
  },
  tick(t) {
    const mid = open.find(s => { const r = s.getBoundingClientRect(); return r.top < innerHeight * .6 && r.bottom > innerHeight * .4; }) || [...shown][0];
    const want = mid?.dataset.hour ? +mid.dataset.hour : window.city.hour(), ease = still.matches ? 1 : .05;
    hour = hour === null ? want : hour + (want - hour) * ease;
    pan += ((+mid?.dataset.pan || 0) - pan) * ease; zoom += ((+mid?.dataset.zoom || 1) - zoom) * ease;
    const [k, a, night] = mixHour(hour);
    document.body.classList.toggle('day', hour > 7 && hour < 16.4);
    scene.fog.color.copy(now[1]);
    key.color.copy(now[3]); key.intensity = k; sky.intensity = a * .62;
    rim.color.copy(now[1]); rim.intensity = .5 + night * .9; flood.intensity = night * 11; flood2.intensity = night * 6;
    bulbMat.color.set('#ffd08a').multiplyScalar(.75 + night * 1.5); lamp.material.color.set('#ffe39a').multiplyScalar(1 + night * 1.5);
    if (this.w < this.h * 1.2) flood.intensity = flood2.intensity = 0; // the monument stands behind the letters there
    const reflect = .62 - night * .45; for (const m of surfaces) m.envMapIntensity = reflect;

    const asp = this.w / this.h, narrow = asp < 1.2;
    // Keep the waterline above the hero text, and the rooftops below the menu
    if (this.count++ % 30 === 0) { const text = document.querySelector('.hero>div'); this.line = Math.min(.62, Math.max(.37, (text.offsetHeight + parseFloat(getComputedStyle(text.parentNode).paddingBottom) + 14) / this.h)); }
    // Wide: the monument stands beside the name. Narrow: it rises behind it, in the open sky.
    const centre = narrow ? 0 : 5.1;
    monument.position.set(narrow ? 1 : 20.3, QUAY - .02, narrow ? -7 : -1.4); monument.scale.setScalar(narrow ? 1.75 : 1);
    const vh = Math.max(22, (narrow ? 34.5 : 43.5) / asp, 11.9 / (.93 - this.line)) * zoom, d = distance(this.cam, vh);
    const cy = Math.min(vh * .13, 5.5);
    const lift = this.line - .5 + cy / vh;
    this.cam.setViewOffset(this.w, this.h, 0, lift * this.h, this.w, this.h);
    this.cam.position.set(centre + pan * (narrow ? .4 : 1) + this.ry * (narrow ? .3 : .9), cy, d); this.cam.rotation.set(0, 0, 0); this.cam.updateMatrixWorld(); this.cam.updateProjectionMatrix();
    scene.fog.near = d + 6; scene.fog.far = d + 42;
    edge.set(this.cam.position.x, 0, 3).project(this.cam);
    U.W.value = edge.y * .5 + .5; U.asp.value = asp; U.time.value = t; U.night.value = night;
    const sunUp = hour > 5.4 && hour < 18.4, p = sunUp ? (hour - 5.4) / 13 : ((hour + 5.6) % 24) / 11;
    U.sun.value.set(.1 + p * .8, U.W.value + .04 + Math.sin(p * Math.PI) * (asp < .7 ? .19 : narrow ? .27 : .5));
    U.sunC.value.set(sunUp ? '#fff0bf' : '#e6e6ff');
    key.position.set(5 + (p - .5) * 34, 12 + Math.sin(p * Math.PI) * 12, 26);

    boat.position.set((t * 2.1 + 24) % 74 - 30, Math.sin(t * 2.3) * .04, 9); boat.rotation.z = .03 + Math.sin(t * 2.1) * .014;
    market.position.set(narrow ? 7 : 20.4, Math.sin(t * 1.1) * .05, 7.2); market.rotation.z = Math.sin(t * .8) * .014;
    weed.position.x = ((t * .16) % 10) - 5;
    weeds.forEach((q, i) => { at.position.set(q.x, .03, q.z); at.scale.set(q.s, q.s * (i % 9 ? .5 : .7), q.s); at.updateMatrix(); weed.setMatrixAt(i, at.matrix); });
    weed.instanceMatrix.needsUpdate = true;

    base.lerpColors(dayGlass, darkGlass, night); baseFar.lerpColors(farDay, darkGlass, Math.min(1, night * 1.1));
    if (mouse) { aim.set(mouse.x, mouse.y, .5).unproject(this.cam).sub(this.cam.position); aim.multiplyScalar(-this.cam.position.z / aim.z).add(this.cam.position); }
    windows.forEach((q, i) => {
      if (!q.far && !q.house) { const near = mouse && Math.hypot(q.x - aim.x, q.y - aim.y) < 1.9; q.glow = near ? 1 : q.glow * .97; }
      const blink = Math.sin(t * .25 + q.k) * .12;
      const on = Math.max(q.glow, Math.min(1, Math.max(0, (night * 1.15 - q.on + blink) * 8)));
      glass.setColorAt(i, tint.copy(q.far ? baseFar : base).lerp(lit, on * (q.far ? .75 : 1)).multiplyScalar(q.far ? 1 : (1 + on * .6) * (.88 + .24 * (q.k / 6.3))));
    });
    glass.instanceColor.needsUpdate = true;
  }
});
v.manual = true;
rt.depthTexture = depth;
const surfaces = new Set(); scene.traverse(o => { if (o.material?.isMeshStandardMaterial) surfaces.add(o.material); });
const watch = new IntersectionObserver(es => { for (const e of es) e.isIntersecting ? shown.add(e.target) : shown.delete(e.target); v.vis = shown.size > 0; v.dirty = true; });
open.forEach(s => watch.observe(s));
addEventListener('pointermove', e => { v.tx = e.clientX / innerWidth * 2 - 1; mouse = { x: v.tx, y: 1 - e.clientY / innerHeight * 2 }; }, { passive: true });
document.addEventListener('citychange', () => { v.dirty = true; });
if (still.matches) addEventListener('scroll', () => { v.dirty = true; }, { passive: true });
};
