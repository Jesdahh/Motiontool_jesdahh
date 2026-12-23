/* LED Visual: themed 3D sets that sit around the logo, made for LED screens and stage walls.
   Everything is built from simple three.js shapes (no downloaded models), so the site stays static.
   Every motion makes whole cycles over the video length, so exported videos loop perfectly. */
import * as THREE from 'three';

const TAU = Math.PI * 2;
export const LED_THEMES = [
  ['party', 'Party Room', 'Pastel LED room with a cake, gifts, balloons and party hats.'],
  ['clouds', 'Dreamland', 'Pink sky, puffy clouds, a fuzzy hill and flowers.'],
  ['spooky', 'Spooky Night', 'Starry night, a big moon, an iron fence, glowing pumpkins and bats.'],
  ['trophy', 'Trophy Night', 'Neon strokes, a gold cup and footballs flying around the logo.'],
  ['garden', 'Garden Party', 'Grass, bunting flags, glowing lanterns and big leaves.'],
  ['stage', 'LED Stage', 'A curved LED screen with a turning sunburst, and floating balloons.'],
];
/* default colour pair per theme (walls, sky, strokes or flags: whatever the theme paints) */
export const LED_COLS = {party: ['#d7b8ff', '#9a74ff'], clouds: ['#ffd3ec', '#b9b2ff'], spooky: ['#3b2380', '#07050f'], trophy: ['#ff2f9a', '#34e3ff'], garden: ['#ffb347', '#ff5f8f'], stage: ['#ffa6e3', '#8f86ff']};
export const LED_LIGHT = {party: 'party', clouds: 'stage', spooky: 'spooky', trophy: 'dramatic', garden: 'garden', stage: 'stage'};

/* ---------------------------------------------------------------- LED wall shader */
const VS = 'varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}';
const WALL_FS = `
uniform vec3 c1,c2;uniform float uP,uMode,uDots,uBright,uK,uSweep,uVig;uniform vec2 uGrid,uC;varying vec2 vUv;
float h21(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
vec3 pat(vec2 q){
  float asp=uGrid.x/uGrid.y;
  if(uMode<.5){vec2 s=q*vec2(asp,1.)*5.+vec2(uP*uK,uP*uK);float k=mod(floor(s.x)+floor(s.y),2.);return mix(c1,c2,k*.6);}
  if(uMode<1.5){vec2 d=(q-uC)*vec2(asp,1.);float a=atan(d.y,d.x)/6.2831853;float r=smoothstep(.42,.58,abs(fract(a*16.+uP*uK)-.5)*2.);float g=smoothstep(1.6,0.,length(d));return mix(c2,c1,r)*(.6+.55*g);}
  if(uMode<2.5){vec3 col=mix(c2,c1,smoothstep(.0,1.,q.y));vec2 cell=floor(q*uGrid);float hh=h21(cell);
    float tw=step(.965,hh)*(.5+.5*sin(6.2831853*(uP*uK*(1.+floor((hh-.965)*80.))+hh*7.)));return col+vec3(1.,.92,.8)*tw;}
  if(uMode<3.5){vec3 col=vec3(.012,.01,.02);
    for(int i=0;i<3;i++){float fi=float(i);float y=.34+.13*fi+.025*(abs(fract(q.x*asp*2.4+uP*uK*(fi==1.?-1.:1.)+fi*.37)-.5)*4.-1.);
      vec3 cc=fi==0.?c1:fi==1.?c2:mix(c1,vec3(.7,1.,.3),.65);col+=cc*smoothstep(.022,.012,abs(q.y-y))*1.8;}
    return col;}
  return mix(c2,c1,smoothstep(.12,.62,q.y));
}
void main(){
  vec2 g=vUv*uGrid;vec2 q=mix(vUv,(floor(g)+.5)/uGrid,step(.01,uDots));vec3 col=pat(q);
  /* round LED dots; when the dots get smaller than a pixel they fade to their average, so preview and export match */
  vec2 f=fract(g)-.5;float m=smoothstep(.46,.26,length(f));float fw=fwidth(g.x)+fwidth(g.y);m=mix(m,.4,smoothstep(.3,.8,fw));
  col*=mix(1.,m*2.25+.1,uDots);
  /* a slow band of light runs over the wall, and the corners fall off so the logo stands out */
  float sw=fract(vUv.x*.6+vUv.y*.25-uP*max(1.,floor(uK*.5+.5)));col*=1.+uSweep*smoothstep(.16,0.,abs(sw-.5));vec2 e=vUv-.5;col*=1.-uVig*smoothstep(.10,.75,dot(e,e)*2.4);
  gl_FragColor=vec4(col*uBright,1.);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

/* ---------------------------------------------------------------- shared pieces */
let GEO = null;
function geos() {
  if (GEO) return GEO;
  return GEO = {
    sphere: new THREE.SphereGeometry(1, 40, 28), lowSphere: new THREE.SphereGeometry(1, 20, 14), cone: new THREE.ConeGeometry(1, 1, 24), box: new THREE.BoxGeometry(1, 1, 1),
    rbox: roundBox(1, 1, 1, .08), cyl: new THREE.CylinderGeometry(1, 1, 1, 48), torus: new THREE.TorusGeometry(1, .22, 16, 48), plane: new THREE.PlaneGeometry(1, 1),
  };
}
function roundBox(w, h, d, r) {
  const s = new THREE.Shape(), x = w / 2 - r, y = h / 2 - r;
  s.moveTo(-x, -h / 2); s.lineTo(x, -h / 2); s.quadraticCurveTo(w / 2, -h / 2, w / 2, -y); s.lineTo(w / 2, y); s.quadraticCurveTo(w / 2, h / 2, x, h / 2); s.lineTo(-x, h / 2); s.quadraticCurveTo(-w / 2, h / 2, -w / 2, y); s.lineTo(-w / 2, -y); s.quadraticCurveTo(-w / 2, -h / 2, -x, -h / 2);
  const g = new THREE.ExtrudeGeometry(s, {depth: d - r * 2, bevelEnabled: true, bevelThickness: r, bevelSize: r * .9, bevelSegments: 4, curveSegments: 6});
  g.translate(0, 0, -(d - r * 2) / 2); g.computeVertexNormals(); return g;
}
function rng(seed) { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
function canvas(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; }
function noiseTex(w, h, draw, srgb = true) { const c = canvas(w, h), x = c.getContext('2d'); draw(x, w, h); const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; }

/* ---------------------------------------------------------------- build */
/* o: {dist, tanH, aspect, w, h, floorY, c1, c2, props, dots, glow, dur}. Returns {group, update(p, motion), bg, dispose}. */
export function buildLed(id, o) {
  const G = geos(), group = new THREE.Group(), anims = [], walls = [], owned = [], R = rng(id.split('').reduce((a, c) => a * 31 + c.charCodeAt(0), 7));
  group.name = 'led';
  const hh = z => (o.dist - z) * o.tanH, hw = z => hh(z) * o.aspect, U = Math.min(hh(0), hw(0));
  const cyc = sec => Math.max(1, Math.round(o.dur / sec));
  const sz = z => Math.pow((o.dist - z) / o.dist, .75) * U;   // keeps far props from looking tiny
  const own = x => { owned.push(x); return x; };
  const P = (color, q = {}) => {
    const m = own(new THREE.MeshPhysicalMaterial({color, roughness: q.r ?? .38, metalness: q.m ?? 0, clearcoat: q.cc ?? .5, clearcoatRoughness: .25}));
    if (q.e) { m.emissive.set(q.e); m.emissiveIntensity = q.ei ?? 1; }
    if (q.sheen) { m.sheen = q.sheen; m.sheenColor.set(q.sheenColor || '#ffffff'); m.sheenRoughness = .5; }
    if (q.t) { m.transmission = q.t; m.thickness = .4; m.ior = 1.3; }
    if (q.op) { m.transparent = true; m.opacity = q.op; }
    if (q.bump) { m.bumpMap = q.bump; m.bumpScale = q.bs ?? 1; }
    if (q.map) m.map = q.map;
    return m;
  };
  const mesh = (geo, mat, x = 0, y = 0, z = 0, sx = 1, sy = sx, sz2 = sx) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.scale.set(sx, sy, sz2); return m; };
  const wall = (w, h, mode, q = {}) => {
    const m = own(new THREE.ShaderMaterial({vertexShader: VS, fragmentShader: WALL_FS, side: q.side ?? THREE.FrontSide,
      uniforms: {c1: {value: new THREE.Color(q.c1 || o.c1)}, c2: {value: new THREE.Color(q.c2 || o.c2)}, uP: {value: 0}, uMode: {value: mode}, uDots: {value: q.dots ?? o.dots},
        uBright: {value: (q.bright ?? 1) * o.glow}, uK: {value: q.k ?? 1}, uSweep: {value: q.sweep ?? .35}, uVig: {value: q.vig ?? .5}, uGrid: {value: new THREE.Vector2(Math.max(4, Math.round(w * (q.dpu || 13) / U)), Math.max(4, Math.round(h * (q.dpu || 13) / U)))}, uC: {value: new THREE.Vector2(.5, q.cy ?? .42)}}}));
    walls.push(m);
    return new THREE.Mesh(q.geo || G.plane, m);
  };
  /* keep a prop (radius r) from covering the logo: push it sideways or up/down, whichever is shorter */
  const clear = (v, r) => {
    const k = o.dist / (o.dist - v.z), px = v.x * k, py = v.y * k, rr = r * k, mx = o.w / 2 + rr + .05 * U, my = o.h / 2 + rr + .05 * U;
    if (Math.abs(px) < mx && Math.abs(py) < my) { const dx = mx - Math.abs(px), dy = my - Math.abs(py); if (dx <= dy * 1.2) v.x = Math.sign(px || 1) * mx / k; else v.y = Math.sign(py || 1) * my / k; }
    return v;
  };
  const at = (sx, sy, z) => new THREE.Vector3(sx * hw(z), sy * hh(z), z);
  const onFloor = (sx, z, r) => { const v = at(sx, 0, z), k = o.dist / (o.dist - z), mx = o.w / 2 + r * k + .05 * U; if (Math.abs(v.x * k) < mx) v.x = Math.sign(v.x || 1) * mx / k; v.y = o.floorY; return v; };
  const take = list => list.slice(0, Math.max(1, Math.round(list.length * Math.max(.15, o.props))));
  const bob = (obj, a, k, ph, spin = 0, tilt = .08) => { const y0 = obj.position.y, r0 = obj.rotation.y, z0 = obj.rotation.z; anims.push((p, m) => { const s = TAU * (k * p + ph); obj.position.y = y0 + a * m * Math.sin(s); obj.rotation.z = z0 + tilt * m * Math.sin(s + 1.3); if (spin) obj.rotation.y = r0 + (m > 0 ? TAU * spin * p : 0); }); };

  /* ---------- props ---------- */
  const balloon = (col, r, foil = true) => {
    const g = new THREE.Group(), mat = P(col, foil ? {r: .16, m: .65, cc: 1} : {r: .25, cc: 1, t: .35});
    g.add(mesh(G.sphere, mat, 0, 0, 0, r, r * 1.16, r));
    const kn = mesh(G.cone, mat, 0, -r * 1.2, 0, r * .16, r * .22, r * .16); kn.rotation.x = Math.PI; g.add(kn);
    const pts = []; for (let i = 0; i <= 12; i++) { const t = i / 12; pts.push(new THREE.Vector3(Math.sin(t * 5) * r * .12, -r * 1.3 - t * r * 3.2, 0)); }
    g.add(new THREE.Line(own(new THREE.BufferGeometry().setFromPoints(pts)), own(new THREE.LineBasicMaterial({color: '#f4f0ff', transparent: true, opacity: .55}))));
    return g;
  };
  const gift = (col, rib, s) => {
    const g = new THREE.Group(), body = P(col, {r: .35, cc: .8}), rm = P(rib, {r: .2, m: .3, cc: 1});
    g.add(mesh(G.rbox, body, 0, s / 2, 0, s, s, s));
    g.add(mesh(G.box, rm, 0, s / 2, 0, s * 1.02, s * 1.02, s * .16)); g.add(mesh(G.box, rm, 0, s / 2, 0, s * .16, s * 1.02, s * 1.02));
    for (const sgn of [-1, 1]) { const b = mesh(G.torus, rm, sgn * s * .14, s * 1.08, 0, s * .16, s * .16, s * .16); b.rotation.set(0, Math.PI / 2, sgn * .6); g.add(b); }
    return g;
  };
  const hat = (col, s) => {
    const g = new THREE.Group(), m = P(col, {r: .3, cc: 1, m: .2});
    g.add(mesh(G.cone, m, 0, s * .5, 0, s * .32, s, s * .32));
    g.add(mesh(G.sphere, P('#ffffff', {r: .8, sheen: 1}), 0, s * 1.02, 0, s * .09));
    const band = mesh(G.torus, P('#fff4c9', {r: .3, m: .5}), 0, s * .04, 0, s * .3, s * .3, s * .3); band.rotation.x = Math.PI / 2; g.add(band);
    return g;
  };
  const star = (col, s, glow = .6) => {
    const sh = new THREE.Shape(); for (let i = 0; i <= 10; i++) { const a = Math.PI / 2 + i * TAU / 10, rr = i % 2 ? .45 : 1; i ? sh.lineTo(Math.cos(a) * rr, Math.sin(a) * rr) : sh.moveTo(Math.cos(a) * rr, Math.sin(a) * rr); }
    const geo = own(new THREE.ExtrudeGeometry(sh, {depth: .25, bevelEnabled: true, bevelThickness: .12, bevelSize: .1, bevelSegments: 3})); geo.center();
    return mesh(geo, P(col, {r: .2, m: 1, e: col, ei: glow}), 0, 0, 0, s);
  };
  const twinkle = (col, s) => {
    const sh = new THREE.Shape(); for (let i = 0; i <= 8; i++) { const a = i * TAU / 8, rr = i % 2 ? .22 : 1; i ? sh.lineTo(Math.cos(a) * rr, Math.sin(a) * rr) : sh.moveTo(rr, 0); }
    const geo = own(new THREE.ExtrudeGeometry(sh, {depth: .1, bevelEnabled: true, bevelThickness: .08, bevelSize: .06, bevelSegments: 2})); geo.center();
    return mesh(geo, P(col, {r: .15, m: 1, e: col, ei: 1.4}), 0, 0, 0, s);
  };
  const cake = (s, cols) => {
    const g = new THREE.Group(), tiers = [[.5, .26], [.38, .22], [.27, .2]]; let y = 0;
    g.add(mesh(G.cyl, P('#f4f1ff', {r: .15, m: .9}), 0, s * .05, 0, s * .62, s * .03, s * .62));
    g.add(mesh(G.cyl, P('#f4f1ff', {r: .15, m: .9}), 0, s * .025, 0, s * .1, s * .05, s * .1)); y = s * .065;
    tiers.forEach(([r, h], i) => {
      const body = P(cols[i % cols.length], {r: .45, sheen: .6, sheenColor: '#ffffff'}); g.add(mesh(G.cyl, body, 0, y + s * h / 2, 0, s * r, s * h, s * r));
      const drip = new THREE.Mesh(own(new THREE.TorusGeometry(1, .07, 10, 64)), P(i % 2 ? '#ffffff' : cols[(i + 1) % cols.length], {r: .25, cc: 1}));
      drip.rotation.x = Math.PI / 2; drip.position.y = y + s * h * .92; drip.scale.set(s * r * 1.01, s * r * 1.01, s * .9); g.add(drip);
      for (let k = 0; k < 9; k++) { const a = k / 9 * TAU + i; g.add(mesh(G.sphere, P('#ff4a6e', {r: .2, cc: 1}), Math.cos(a) * s * r * .78, y + s * h + s * .02, Math.sin(a) * s * r * .78, s * .035)); }
      y += s * h;
    });
    const flames = [];
    for (let k = 0; k < 3; k++) {
      const x = (k - 1) * s * .09, c = mesh(G.cyl, P(['#ffe36b', '#8fd8ff', '#ff9ad5'][k], {r: .3}), x, y + s * .08, 0, s * .018, s * .16, s * .018); g.add(c);
      const f = mesh(G.sphere, P('#ffb347', {e: '#ffcf6b', ei: 4, r: .5}), x, y + s * .19, 0, s * .022, s * .045, s * .022); g.add(f); flames.push(f);
    }
    const k1 = cyc(.4), k2 = cyc(.27);
    anims.push((p, m) => flames.forEach((f, i) => { const v = 1 + .22 * m * Math.sin(TAU * (k1 * p + i * .3)) + .1 * m * Math.sin(TAU * (k2 * p + i * .7)); f.scale.y = s * .045 * v; }));
    return g;
  };
  const cloud = (s, col = '#ffffff') => {
    const g = new THREE.Group(), m = P(col, {r: 1, cc: 0, sheen: .6, sheenColor: '#ffe3f6', e: '#c9a8ff', ei: .16}), n = 34, im = new THREE.InstancedMesh(G.lowSphere, m, n), d = new THREE.Object3D();
    for (let i = 0; i < n; i++) { const big = i < 7, t = big ? i / 6 - .5 : R() - .5, hp = Math.pow(1 - Math.min(1, Math.abs(t) * 1.9), .6), r = big ? .22 + .24 * hp + .05 * R() : .10 + .13 * R() + .05 * hp, a = R() * Math.PI; d.position.set(t * 1.75 * s, (big ? r * .55 : .08 + hp * .52 * Math.sin(a) + .04 * R()) * s, (big ? (R() - .5) * .2 : .16 + .30 * hp * Math.abs(Math.cos(a))) * s); d.scale.set(r * s, r * s * .92, r * s * .9); d.updateMatrix(); im.setMatrixAt(i, d.matrix); }
    im.computeBoundingSphere(); g.add(im); return g;
  };
  const flower = (col, s) => {
    const g = new THREE.Group(), pm = P(col, {r: .45, sheen: .8, sheenColor: '#ffffff'});
    for (let i = 0; i < 7; i++) { const a = i / 7 * TAU, pt = mesh(G.sphere, pm, Math.cos(a) * s * .42, 0, Math.sin(a) * s * .42, s * .42, s * .1, s * .22); pt.rotation.y = -a; pt.rotation.z = .35; g.add(pt); }
    g.add(mesh(G.sphere, P('#ffd84a', {r: .6, e: '#ffb020', ei: .3}), 0, s * .06, 0, s * .2, s * .14, s * .2));
    const stem = mesh(G.cyl, P('#5bbf6a', {r: .6}), 0, -s * .6, 0, s * .04, s * 1.2, s * .04); g.add(stem);
    g.rotation.x = .9; return g;
  };
  const pumpkin = (s, face = true) => {
    const g = new THREE.Group(), m = P('#ff7a1a', {r: .45, cc: .6, e: '#ff5a00', ei: .08});
    for (let i = 0; i < 8; i++) { const a = i / 8 * TAU; g.add(mesh(G.sphere, m, Math.cos(a) * s * .42, s * .72, Math.sin(a) * s * .42, s * .5, s * .72, s * .5)); }
    g.add(mesh(G.cyl, P('#4f7a2a', {r: .7}), 0, s * 1.48, 0, s * .07, s * .3, s * .07));
    if (face) {
      const tex = noiseTex(256, 256, (x) => {
        x.fillStyle = '#ffcf4a'; x.shadowColor = '#ff8a00'; x.shadowBlur = 14;
        x.beginPath(); x.moveTo(60, 110); x.lineTo(100, 60); x.lineTo(118, 112); x.closePath(); x.fill();
        x.beginPath(); x.moveTo(196, 110); x.lineTo(156, 60); x.lineTo(138, 112); x.closePath(); x.fill();
        x.beginPath(); x.moveTo(50, 150); for (let i = 0; i <= 8; i++) x.lineTo(50 + i * 19.5, i % 2 ? 170 : 150); x.lineTo(206, 150); x.quadraticCurveTo(128, 236, 50, 150); x.fill();
      });
      const fm = own(new THREE.MeshBasicMaterial({map: own(tex), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, color: new THREE.Color(2.2 * o.glow, 1.6 * o.glow, .8 * o.glow)}));
      const f = mesh(G.plane, fm, 0, s * .72, s * .93, s * 1.15, s * 1.15, 1); g.add(f);
      g.userData.face = fm;
    }
    return g;
  };
  const football = (s, dark, light = '#f7f7fa') => {
    const geo = own(new THREE.SphereGeometry(1, 48, 32)), pos = geo.attributes.position, col = new Float32Array(pos.count * 3), cd = new THREE.Color(dark), cl = new THREE.Color(light);
    const ico = new THREE.IcosahedronGeometry(1, 0).attributes.position, dirs = [];
    for (let i = 0; i < ico.count; i++) { const v = new THREE.Vector3().fromBufferAttribute(ico, i).normalize(); if (!dirs.some(d => d.distanceTo(v) < .01)) dirs.push(v); }
    const v = new THREE.Vector3();
    for (let i = 0; i < pos.count; i++) { v.fromBufferAttribute(pos, i).normalize(); const mx = Math.max(...dirs.map(d => d.dot(v))), k = THREE.MathUtils.smoothstep(mx, .93, .945); const c = cl.clone().lerp(cd, k); col.set([c.r, c.g, c.b], i * 3); }
    geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
    const m = P('#ffffff', {r: .32, cc: 1}); m.vertexColors = true;
    return mesh(geo, m, 0, 0, 0, s);
  };
  const trophy = (s) => {
    const pts = [[.0, 0], [.42, 0], [.42, .08], [.36, .1], [.36, .2], [.3, .22], [.12, .28], [.08, .42], [.07, .55], [.11, .62], [.2, .66], [.3, .74], [.38, .86], [.42, 1], [.43, 1.08], [.4, 1.1], [.36, 1.04], [0, .9]].map(([x, y]) => new THREE.Vector2(x, y));
    const gold = P('#ffc84a', {r: .16, m: 1, cc: .6}), g = new THREE.Group();
    g.add(mesh(own(new THREE.LatheGeometry(pts, 64)), gold, 0, 0, 0, s));
    const hg = own(new THREE.TorusGeometry(.17, .035, 12, 40, Math.PI));
    for (const sg of [-1, 1]) { const h = mesh(hg, gold, sg * s * .38, s * .84, 0, s); h.rotation.z = -sg * Math.PI / 2; g.add(h); }
    g.add(mesh(G.cyl, P('#1c3b2a', {r: .25, cc: 1}), 0, -s * .12, 0, s * .48, s * .24, s * .48));
    g.add(mesh(G.cyl, gold, 0, -s * .02, 0, s * .49, s * .03, s * .49));
    g.add(mesh(G.cyl, P('#1c3b2a', {r: .25, cc: 1}), 0, -s * .3, 0, s * .56, s * .14, s * .56));
    g.position.y = s * .37; const w = new THREE.Group(); w.add(g); return w;
  };
  const fence = (x0, x1, z, hgt) => {
    const n = Math.max(6, Math.round((x1 - x0) / (hgt * .2))), m = P('#191326', {r: .35, m: .7}), bar = new THREE.InstancedMesh(G.box, m, n), tip = new THREE.InstancedMesh(G.cone, m, n), d = new THREE.Object3D();
    for (let i = 0; i < n; i++) {
      const x = x0 + (x1 - x0) * (i + .5) / n, hh2 = hgt * (1 + .06 * Math.sin(i * 2.1));
      d.position.set(x, o.floorY + hh2 / 2, z); d.scale.set(hgt * .045, hh2, hgt * .045); d.rotation.set(0, 0, 0); d.updateMatrix(); bar.setMatrixAt(i, d.matrix);
      d.position.set(x, o.floorY + hh2 + hgt * .06, z); d.scale.set(hgt * .06, hgt * .14, hgt * .06); d.updateMatrix(); tip.setMatrixAt(i, d.matrix);
    }
    const g = new THREE.Group(); g.add(bar, tip);
    for (const y of [.25, .8]) g.add(mesh(G.box, m, (x0 + x1) / 2, o.floorY + hgt * y, z, x1 - x0, hgt * .04, hgt * .04));
    return g;
  };
  const bat = (s) => {
    const g = new THREE.Group(), m = own(new THREE.MeshStandardMaterial({color: '#120c1c', roughness: .6, side: THREE.DoubleSide}));
    const wing = new THREE.Shape(); wing.moveTo(0, 0); wing.quadraticCurveTo(.5, .45, 1.1, .25); wing.quadraticCurveTo(.95, .05, .85, -.05); wing.quadraticCurveTo(.7, .05, .6, -.08); wing.quadraticCurveTo(.45, .02, .3, -.1); wing.lineTo(0, -.1);
    const wg = own(new THREE.ShapeGeometry(wing, 8)), L = new THREE.Mesh(wg, m), Rr = new THREE.Mesh(wg, m); Rr.scale.x = -1;
    g.add(L, Rr, mesh(G.sphere, m, 0, -.02, 0, .16, .2, .16)); g.scale.setScalar(s); g.userData.w = [L, Rr]; return g;
  };
  const lantern = (col, s) => {
    const g = new THREE.Group(); g.add(mesh(G.sphere, P(col, {r: .5, e: col, ei: 2.2 * o.glow, op: .95}), 0, 0, 0, s * .55, s * .7, s * .55));
    const cap = P('#3a2a1a', {r: .4, m: .6}); g.add(mesh(G.cyl, cap, 0, s * .68, 0, s * .2, s * .08, s * .2), mesh(G.cyl, cap, 0, -s * .68, 0, s * .2, s * .08, s * .2));
    const pts = [new THREE.Vector3(0, s * .72, 0), new THREE.Vector3(0, s * 6, 0)]; g.add(new THREE.Line(own(new THREE.BufferGeometry().setFromPoints(pts)), own(new THREE.LineBasicMaterial({color: '#2a2018'}))));
    return g;
  };
  const leaf = (s, col = '#3f9b4a') => {
    const sh = new THREE.Shape(); sh.moveTo(0, 0); sh.bezierCurveTo(.45, .25, .5, .8, 0, 1.4); sh.bezierCurveTo(-.5, .8, -.45, .25, 0, 0);
    const geo = own(new THREE.ShapeGeometry(sh, 24)), p = geo.attributes.position;
    for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i); p.setZ(i, -x * x * .9 + Math.sin(y * 2.2) * .08); }
    geo.computeVertexNormals();
    const tex = noiseTex(64, 256, (x, w, h) => { const g = x.createLinearGradient(0, 0, w, 0); g.addColorStop(0, '#2f7d3a'); g.addColorStop(.5, '#7fd06a'); g.addColorStop(1, '#2f7d3a'); x.fillStyle = g; x.fillRect(0, 0, w, h); x.strokeStyle = 'rgba(230,255,200,.55)'; x.lineWidth = 2; for (let y = 0; y < h; y += 14) { x.beginPath(); x.moveTo(w / 2, y); x.lineTo(0, y - 18); x.moveTo(w / 2, y); x.lineTo(w, y - 18); x.stroke(); } });
    const uv = geo.attributes.uv; for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) + .5, p.getY(i) / 1.4);
    const m = P('#ffffff', {r: .4, cc: .8, map: own(tex)}); m.side = THREE.DoubleSide;
    return mesh(geo, m, 0, 0, 0, s);
  };

  /* ---------- rooms and skies ---------- */
  let bg = o.c2, mirror = null;   /* mirror: how much the floor of this set reflects */
  const room = (Z, mode, q = {}) => {
    const X = hw(Z) * (q.wx ?? .9), y0 = o.floorY, y1 = Math.max(hh(Z) * (q.wy ?? .9), y0 + .5 * U), Zf = o.dist * .55, H = y1 - y0, D = Zf - Z;
    const back = wall(X * 2, H, mode, q); back.position.set(0, (y0 + y1) / 2, Z); back.scale.set(X * 2, H, 1); group.add(back);
    const side = {...q, bright: (q.bright ?? 1) * .78};
    for (const sg of [-1, 1]) { const w = wall(D, H, mode, side); w.position.set(sg * X, (y0 + y1) / 2, Z + D / 2); w.rotation.y = -sg * Math.PI / 2; w.scale.set(D, H, 1); group.add(w); }
    const fl = wall(X * 2, D, mode, {...q, bright: (q.bright ?? 1) * .62}); fl.rotation.x = -Math.PI / 2; fl.position.set(0, y0, Z + D / 2); fl.scale.set(X * 2, D, 1); group.add(fl);
    const ce = wall(X * 2, D, mode, {...q, bright: (q.bright ?? 1) * .5}); ce.rotation.x = Math.PI / 2; ce.position.set(0, y1, Z + D / 2); ce.scale.set(X * 2, D, 1); group.add(ce);
    /* glowing trim on the room edges */
    const trim = P('#ffffff', {e: q.trim || o.c1, ei: 1.2 * o.glow, r: .3});
    for (const [x, y] of [[-X, y0], [X, y0], [-X, y1], [X, y1]]) group.add(mesh(G.box, trim, x, y, Z + D / 2, U * .012, U * .012, D));
    group.add(mesh(G.box, trim, 0, y0, Z, X * 2, U * .012, U * .012), mesh(G.box, trim, 0, y1, Z, X * 2, U * .012, U * .012));
    for (const x of [-X, X]) group.add(mesh(G.box, trim, x, (y0 + y1) / 2, Z, U * .012, H, U * .012));
    return {X, y0, y1, Z};
  };
  const sky = (Z, mode, q = {}) => { const W = hw(Z) * 2 + (o.dist - Z) * 2.2, Hs = hh(Z) * 3.2, w = wall(W, Hs, mode, q); w.position.set(0, hh(Z) * .5, Z); w.scale.set(W, Hs, 1); group.add(w); return w; };
  const ground = (mat, Z0 = -12) => { const D = o.dist * .6 - Z0, W = hw(Z0) * 2.6, m = mesh(G.plane, mat, 0, o.floorY - .001, Z0 + D / 2, W, D, 1); m.rotation.x = -Math.PI / 2; group.add(m); return m; };
  const place = (obj, v) => { obj.position.copy(v); group.add(obj); return obj; };

  /* ---------- themes ---------- */
  const T = {
    party() {
      const rm = room(-2.4, 0, {dots: o.dots, bright: .50, trim: '#ffffff', sweep: .7, vig: .35}); bg = o.c2;
      mirror = {amt: .30, blur: .5}; const pal = ['#ff8fcf', '#8fd8ff', '#ffe36b', '#b38bff', '#9cf0c8'];
      for (const [sx, z, s] of take([[-.6, -1.1, .8], [.62, -1.4, .7]])) { const v = onFloor(sx, z, sz(z) * s * .65); place(cake(sz(z) * s, [o.c1, '#ffffff', '#ff9ad5']), v); }
      take([[.45, -.5, .28], [.74, -.9, .34], [-.78, -.6, .3], [-.4, -1.7, .26], [.34, -1.9, .28], [.88, -.2, .22]]).forEach(([sx, z, s], i) => {
        const g = gift(pal[i % pal.length], pal[(i + 2) % pal.length], sz(z) * s); g.rotation.y = R() * 1.5; place(g, onFloor(sx, z, sz(z) * s * .6));
      });
      take([[-.72, .42, -1.6, .2], [-.6, .64, -2, .17], [-.86, .2, -1.2, .17], [.76, .45, -1.7, .2], [.62, .68, -2.1, .17], [.88, .22, -1.1, .17], [-.3, .8, -2.2, .14], [.3, .82, -2.2, .14]]).forEach(([sx, sy, z, s], i) => {
        const b = balloon(i % 3 === 2 ? '#f2f4ff' : pal[i % pal.length], sz(z) * s); place(b, clear(at(sx, sy, z), sz(z) * s)); bob(b, sz(z) * .04, cyc(5), R(), 0, .1);
      });
      take([[.5, -.05, -.7, .22], [-.52, .15, -.9, .2], [.2, .6, -1.4, .16], [-.92, .5, -1.5, .18]]).forEach(([sx, sy, z, s], i) => {
        const hh2 = hat(pal[(i + 1) % pal.length], sz(z) * s); hh2.rotation.set(.3, 0, (i % 2 ? -1 : 1) * .45); place(hh2, clear(at(sx, sy, z), sz(z) * s)); bob(hh2, sz(z) * .03, cyc(4), R(), 1, .25);
      });
      take([[-.25, .7, -1.3, .07], [.25, .74, -1.5, .06], [-.92, -.05, -1, .06], [.94, .05, -1.2, .06], [0, .86, -2, .05]]).forEach(([sx, sy, z, s], i) => {
        const st = i % 2 ? twinkle('#fff2b8', sz(z) * s) : star('#ffd35a', sz(z) * s); place(st, clear(at(sx, sy, z), sz(z) * s)); bob(st, sz(z) * .02, cyc(4), R(), 1, 0);
      });
      walls.forEach(w => { w.uniforms.uK.value = cyc(10); });
      return rm;
    },
    clouds() {
      sky(-8, 4, {dots: o.dots * .7, dpu: 10}); bg = o.c1;
      const Rh = hw(0) * 1.35, hillTex = noiseTex(256, 256, (x, w, h) => { const d = x.createImageData(w, h); for (let i = 0; i < d.data.length; i += 4) { const v = 120 + Math.random() * 135; d.data[i] = d.data[i + 1] = d.data[i + 2] = v; d.data[i + 3] = 255; } x.putImageData(d, 0, 0); }, false);
      hillTex.repeat.set(14, 7); own(hillTex);
      const hill = mesh(G.sphere, P('#8f7cff', {r: .95, cc: 0, sheen: 1, sheenColor: '#ffd1f4', bump: hillTex, bs: 3}), 0, o.floorY - Rh * .86, -Rh * .45, Rh, Rh, Rh);
      group.add(hill);
      take([[-.78, .62, -3.2, .55], [.72, .7, -3.6, .6], [-.25, .9, -4.6, .7], [.3, .92, -4.2, .6], [.95, .25, -2.6, .45], [-.95, .3, -2.8, .5], [0, .5, -5.5, .8]]).forEach(([sx, sy, z, s], i) => {
        const c = cloud(sz(z) * s, i % 3 === 1 ? '#fff0fa' : '#ffffff'); place(c, clear(at(sx, sy, z), sz(z) * s * .9)); const x0 = c.position.x, k = cyc(10), ph = R(), a = sz(z) * .12;
        anims.push((p, m) => { c.position.x = x0 + a * m * Math.sin(TAU * (k * p + ph)); });
      });
      take([[-.7, -.15, .18], [.72, -.4, .2], [-.9, -.8, .2], [.9, -.9, .16], [-.5, -1.6, .16], [.48, -1.4, .17]]).forEach(([sx, z, s], i) => {
        const f = flower(['#ff7ccf', '#ffffff', '#c58bff', '#ff9a6b'][i % 4], sz(z) * s); const v = onFloor(sx, z, sz(z) * s); v.y += sz(z) * s * .9; place(f, v); bob(f, sz(z) * .015, cyc(4), R(), 0, .12);
      });
      take([[-.35, .74, -1.4, .06], [.38, .7, -1.6, .07], [-.88, .05, -1, .06], [.9, -.05, -1.2, .06]]).forEach(([sx, sy, z, s], i) => {
        const st = star(['#ffe07a', '#ffffff', '#9fe3ff', '#ffb1e3'][i], sz(z) * s, .9); place(st, clear(at(sx, sy, z), sz(z) * s)); bob(st, sz(z) * .02, cyc(4), R(), 1, 0);
      });
      return null;
    },
    spooky() {
      sky(-7, 2, {dots: o.dots * .6, dpu: 9, k: cyc(10)}); bg = o.c2;
      const mz = -6.4, mr = hh(mz) * .34, mt = noiseTex(256, 128, (x, w, h) => { x.fillStyle = '#808080'; x.fillRect(0, 0, w, h); for (let i = 0; i < 70; i++) { const r = 3 + Math.random() * 14, cx = Math.random() * w, cy = Math.random() * h; const g = x.createRadialGradient(cx, cy, 0, cx, cy, r); g.addColorStop(0, '#5a5a5a'); g.addColorStop(.8, '#6e6e6e'); g.addColorStop(1, '#9a9a9a'); x.fillStyle = g; x.beginPath(); x.arc(cx, cy, r, 0, TAU); x.fill(); } }, false);
      own(mt);
      const moon = mesh(G.sphere, P('#ffb35c', {e: '#ff9b3a', ei: 1.6 * o.glow, r: .8, cc: 0, bump: mt, bs: 4}), 0, Math.max(hh(mz) * .58, o.h / 2 * (o.dist - mz) / o.dist + mr * .25), mz, mr);
      group.add(moon);
      ground(P('#1b1030', {r: .55, cc: .3})); mirror = {amt: .42, blur: .9};
      const fz = -1.5, fx = hw(fz) * 1.3; group.add(fence(-fx, fx, fz, Math.min(U * .7, (o.h / 2 - o.floorY) * 1.05)));
      const pk = new THREE.PointLight('#ff8a2a', 3 * o.glow, U * 5, 1.6); pk.position.set(0, o.floorY + U * .3, U * .6); group.add(pk);
      take([[-.66, -.45, .3], [.64, -.65, .34], [-.42, -1, .22], [.88, -1.1, .26], [-.9, -1.2, .28], [.36, -1, .2], [-.15, -1.25, .18], [.15, -.3, .2]]).forEach(([sx, z, s], i) => {
        const pm = pumpkin(sz(z) * s); pm.rotation.y = (R() - .5) * .8; place(pm, onFloor(sx, z, sz(z) * s)); const fm = pm.userData.face, base = fm.color.clone(), kk = cyc(1.3), ph = R();
        anims.push((p, m) => { const v = 1 + .25 * m * Math.sin(TAU * (kk * p + ph)) + .1 * m * Math.sin(TAU * (kk * 3 * p + ph * 2)); fm.color.copy(base).multiplyScalar(v); });
      });
      take([0, 1, 2, 3, 4]).forEach((i) => {
        const b = bat(sz(-1.5) * .2), cx = (R() - .5) * hw(-1.5) * 1.2, cy = hh(-1.5) * (.35 + R() * .4), rx = hw(-1.5) * (.25 + R() * .2), ry = hh(-1.5) * .12, z0 = -1.5 - R(), kk = cyc(5) * (i % 2 ? 1 : -1), kf = cyc(.25), ph = R();
        group.add(b); const [L, Rw] = b.userData.w;
        anims.push((p, m) => { const a = TAU * (kk * p + ph); b.position.set(cx + Math.cos(a) * rx, cy + Math.sin(a * 2) * ry, z0 + Math.sin(a) * .5); b.rotation.y = -Math.sign(kk) * a; const f = Math.sin(TAU * (kf * p + ph)) * .9 * Math.max(.2, m); L.rotation.y = f; Rw.rotation.y = -f; });
      });
      return null;
    },
    trophy() {
      const w = sky(-3.2, 3, {dots: o.dots * .8, dpu: 11, k: cyc(5)}); bg = '#050308';
      const gm = P('#06050a', {r: .3, m: .1, cc: .5}); ground(gm); mirror = {amt: .62, blur: .45};
      const tz = -.9, ts = Math.min(sz(tz) * 1.35, (hh(tz) - o.floorY) * .62), tv = onFloor(.64, tz, ts * .45); place(trophy(ts), tv);
      const n = Math.round(2 + 4 * Math.max(.2, o.props)), rx = o.w / 2 + U * .35, rz = U * .7, k = cyc(6), cols = [[o.c1, '#ffffff'], ['#151515', '#f7f7fa'], [o.c2, '#ffffff'], ['#7a3cff', '#ffffff'], ['#151515', '#ffe36b'], [o.c1, '#151515']];
      for (let i = 0; i < n; i++) {
        const s = U * (.11 + .03 * (i % 2)), b = football(s, ...cols[i % cols.length]); group.add(b); const ph = i / n, yy = (i % 2 ? .35 : -.15) * o.h, ks = cyc(2.5) * (i % 2 ? 1 : -1);
        anims.push((p, m) => { const a = TAU * (k * p + ph); b.position.set(Math.cos(a) * rx, yy + Math.sin(a * 2) * U * .08 * m, Math.sin(a) * rz); b.rotation.set(TAU * ks * p, TAU * p * k, 0); });
      }
      take([[-.7, .6, -1.5, .07], [.75, .7, -1.8, .06], [-.9, -.1, -1, .06], [.25, .85, -2, .05]]).forEach(([sx, sy, z, s]) => { const st = twinkle('#fff4c2', sz(z) * s); place(st, clear(at(sx, sy, z), sz(z) * s)); bob(st, 0, 1, R(), 1, 0); });
      return w;
    },
    garden() {
      sky(-8, 4, {c1: '#9fd7ff', c2: '#ffe2b0', dots: o.dots * .35, dpu: 9}); bg = '#ffe2b0';
      const grass = noiseTex(512, 512, (x, w, h) => { x.fillStyle = '#3f8f3a'; x.fillRect(0, 0, w, h); for (let i = 0; i < 9000; i++) { const gx = Math.random() * w, gy = Math.random() * h, l = 4 + Math.random() * 10; x.strokeStyle = `hsl(${95 + Math.random() * 30},${45 + Math.random() * 25}%,${25 + Math.random() * 30}%)`; x.lineWidth = 1.2; x.beginPath(); x.moveTo(gx, gy); x.lineTo(gx + (Math.random() - .5) * 3, gy - l); x.stroke(); } });
      grass.repeat.set(10, 10); own(grass); ground(P('#ffffff', {r: .95, cc: 0, map: grass}));
      const cols = [o.c1, o.c2, '#fff4c2', '#7fd6ff'];
      take([[-1.2, .78], [-2.2, .66]]).forEach(([z, sy], j) => {
        const X = hw(z) * 1.1, y = hh(z) * sy, n = Math.round(X * 2 / (U * .16)), sag = hh(z) * .1, fm = cols.map(c => own(new THREE.MeshStandardMaterial({color: c, roughness: .6, side: THREE.DoubleSide})));
        const tri = own(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(-.5, 0, 0), new THREE.Vector3(.5, 0, 0), new THREE.Vector3(0, -1.1, 0)])); tri.computeVertexNormals();
        const pts = []; for (let i = 0; i <= 40; i++) { const t = i / 40; pts.push(new THREE.Vector3(-X + 2 * X * t, y - sag * 4 * t * (1 - t), z)); }
        group.add(new THREE.Line(own(new THREE.BufferGeometry().setFromPoints(pts)), own(new THREE.LineBasicMaterial({color: '#3a2a1a'}))));
        const k = cyc(3);
        for (let i = 0; i < n; i++) {
          const t = (i + .5) / n, f = mesh(tri, fm[(i + j) % fm.length], -X + 2 * X * t, y - sag * 4 * t * (1 - t), z, U * .13, U * .13, 1); group.add(f); const ph = i * .13;
          anims.push((p, m) => { f.rotation.x = .25 * m * Math.sin(TAU * (k * p + ph)); });
        }
      });
      const pl = new THREE.PointLight('#ffb35a', 2.5 * o.glow, U * 6, 1.5); pl.position.set(0, hh(-1.8) * .5, -1.2); group.add(pl);
      take([[-.62, .5, -1.8, .2], [.08, .72, -2.6, .22], [.68, .46, -1.6, .2], [-.28, .62, -3, .18], [.92, .2, -1.2, .16]]).forEach(([sx, sy, z, s], i) => {
        const l = lantern(['#ffcf6b', '#ff8fb0', '#ffe9a8'][i % 3], sz(z) * s); place(l, clear(at(sx, sy, z), sz(z) * s)); const k = cyc(4), ph = R(); anims.push((p, m) => { l.rotation.z = .12 * m * Math.sin(TAU * (k * p + ph)); });
      });
      take([[-.86, -.3, .7], [.88, -.5, .65], [-.55, -1.6, .5], [.6, -1.8, .55]]).forEach(([sx, z, s], j) => {
        const pl = new THREE.Group(), n = 6, k = cyc(5);
        for (let i = 0; i < n; i++) {
          const piv = new THREE.Group(), l = leaf(sz(z) * s * (.7 + .3 * R())); piv.rotation.y = i / n * TAU + R() * .4; l.rotation.x = .35 + R() * .45; piv.add(l); pl.add(piv);
          const r0 = l.rotation.x, ph = R(); anims.push((p, m) => { l.rotation.x = r0 + .06 * m * Math.sin(TAU * (k * p + ph)); });
        }
        place(pl, onFloor(sx, z, sz(z) * s * .9));
      });
      take([[-.7, -.3, .17], [.74, -.5, .16], [-.45, -1.2, .14], [.5, -1.1, .15]]).forEach(([sx, z, s], i) => { const f = flower(['#ff8fc0', '#ffffff', '#ffb35c', '#d8a0ff'][i], sz(z) * s); const v = onFloor(sx, z, sz(z) * s); v.y += sz(z) * s * .9; place(f, v); });
      return null;
    },
    stage() {
      const Z = -2.6, Rc = hw(Z) * 1.15, th = Math.min(Math.PI * .9, 2 * Math.asin(Math.min(.99, hw(Z) * 1.05 / Rc)) + .5), H = Math.max(hh(Z) * 1.5, (o.h / 2 - o.floorY) * 1.6), cz = Z + Rc, yc = o.floorY + H / 2;
      const geo = own(new THREE.CylinderGeometry(Rc, Rc, H, 96, 1, true, Math.PI - th / 2, th));
      const scr = wall(Rc * th, H, 1, {side: THREE.BackSide, geo, dpu: 12, k: cyc(10), cy: .45, bright: .62, sweep: .5, vig: .45}); scr.position.set(0, yc, cz); scr.rotation.y = 0; group.add(scr); bg = '#e9e4ff';
      /* frame: thick rounded rails along the top and bottom of the curved screen, plus end posts */
      const fm = P('#7d8cff', {r: .22, m: .3, cc: 1}), arc = y => { const pts = []; for (let i = 0; i <= 64; i++) { const a = Math.PI - th / 2 + th * i / 64; pts.push(new THREE.Vector3(Math.sin(a) * (Rc + .02), y, Math.cos(a) * (Rc + .02) + cz)); } return new THREE.CatmullRomCurve3(pts); };
      for (const y of [o.floorY, o.floorY + H]) group.add(new THREE.Mesh(own(new THREE.TubeGeometry(arc(y), 128, U * .06, 16, false)), fm));
      for (const sg of [-1, 1]) { const a = Math.PI + sg * th / 2; group.add(mesh(G.cyl, fm, Math.sin(a) * (Rc + .02), yc, Math.cos(a) * (Rc + .02) + cz, U * .06, H, U * .06)); }
      /* curved stage platform under the logo */
      const ps = new THREE.Shape(), r0 = Rc * .25, r1 = Rc + .02; ps.absarc(0, 0, r1, -Math.PI / 2 - th / 2, -Math.PI / 2 + th / 2, false); ps.absarc(0, 0, r0, -Math.PI / 2 + th / 2, -Math.PI / 2 - th / 2, true);
      const pg = own(new THREE.ExtrudeGeometry(ps, {depth: U * .18, bevelEnabled: true, bevelThickness: U * .04, bevelSize: U * .04, bevelSegments: 4, curveSegments: 64}));
      const plat = mesh(pg, P('#9aa0ff', {r: .45, cc: .4, m: .1}), 0, o.floorY, cz); plat.rotation.x = Math.PI / 2; group.add(plat);
      ground(P('#7e76cf', {r: .9, cc: 0})); mirror = {amt: .34, blur: .5, up: U * .02};
      take([[-.62, .3, -1.6, .13], [.66, .4, -1.9, .14], [-.4, .7, -2, .11], [.45, .72, -2.1, .11], [-.86, -.1, -1.2, .12], [.88, .02, -1.3, .12], [0, .88, -2.2, .1]]).forEach(([sx, sy, z, s], i) => {
        const b = balloon(['#fff4ff', '#ffc6ec', '#c7c3ff', '#ffffff'][i % 4], sz(z) * s, i % 2 === 0); place(b, clear(at(sx, sy, z), sz(z) * s)); bob(b, sz(z) * .05, cyc(5), R(), 0, .1);
      });
      return null;
    },
  };
  (T[id] || T.party)();
  const upd = (p, m) => { for (const w of walls) w.uniforms.uP.value = p; for (const a of anims) a(p, m); };
  upd(0, 1);
  return {
    group, bg, mirror, update: upd,
    dispose() { owned.forEach(x => x.dispose && x.dispose()); group.traverse(x => { if (x.isInstancedMesh) x.dispose(); }); },
  };
}
