/* The living creatures for Logo 3D: a black cat and a dragon that hold the name, look round, blink and breathe, and a set of chrome loops with a long star. Made for this tool.
   models3d.js adds them to its library. The shapes are m-cat.glb, m-drake.glb and m-starset.glb next to this file. */
import * as THREE from 'three';

const TAU = Math.PI * 2, clamp = (v, a, b) => Math.min(b, Math.max(a, v)), lerp = (a, b, t) => a + (b - a) * t, fract = x => x - Math.floor(x), sstep = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); }, bump = (x, a, b, c, d) => sstep(a, b, x) * (1 - sstep(c, d, x));
const V3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), WHITE = new THREE.Color('#ffffff'), C0 = new THREE.Color(), va = V3(), vb = V3(), vc = V3(), vEu = new THREE.Euler();

/* ---------------------------------------------------------------- surfaces */
export const BEAST_DETAIL = {
  /* dark hide: every plate is polished in the middle and dull in the grooves */
  hide: {H: '(dn(d*95.)*.0016+df(d*30.)*.0040)', L: '.0030,.016', R: 'float g=df(d*7.);RG=clamp(RG+(g-.45)*.34+(1.-vColor.r)*.35,.12,1.);', C: 'CO*=.70+.55*df(d*5.);CO*=mix(.35,1.15,smoothstep(.25,.85,vColor.r));',
    E: '{vec3 V0=normalize(vViewPosition),N=normalize(normal);float f=pow(1.-clamp(dot(N,V0),0.,1.),3.),a=max(0.,dot(N,normalize(vec3(-.45,.80,.40)))),b=max(0.,dot(N,normalize(vec3(.80,.35,.35))));totalEmissiveRadiance+=(diffuseColor.rgb+vec3(.012))*(.50*a+.26*b+.9*f)*vColor.rgb;}'},
  /* horn: rings, and a tip that is worn bright */
  horn: {H: '(dn(d*vec3(70.,24.,70.))*.0030)', L: '.0030,.016', R: 'RG=clamp(RG+(df(d*12.)-.45)*.30+(1.-vColor.r)*.3,.06,1.);', C: 'CO*=mix(.30,1.1,smoothstep(.25,.9,vColor.r));'},
  wing: {H: '(df(d*6.)*.010)', L: '.0050,.020', R: 'RG=clamp(RG+(df(d*5.)-.45)*.4,.2,1.);', C: 'float v=1.-smoothstep(.0,.07,abs(dn(d*7.+df(d*5.)*1.6)-.5));CO*=(.62+.7*df(d*3.))*(1.-.45*v);',
    E: '{vec3 V0=normalize(vViewPosition),N=normalize(normal);float f=pow(1.-clamp(abs(dot(N,V0)),0.,1.),2.2);totalEmissiveRadiance+=diffuseColor.rgb*(.30+.7*f);}'},
  /* fur: many thin copies of the skin, one above the other. aComb: which way the hair lies and how long it is, aTone: how light it is */
  pelt: {VD: 'attribute vec3 aComb;attribute vec2 aTone;uniform float uNum;varying float vSh,vTo;varying vec3 vCo;', V: 'vSh=(float(gl_InstanceID)+1.)/uNum;vTo=aTone.y;vCo=aComb;{vec3 fn0=normalize(normal);transformed+=(fn0*vSh*aTone.x+aComb*vSh*(.35+.65*vSh));if(aTone.x<.002)transformed-=fn0*.01;}',
    fn: 'uniform float uDen;varying float vSh,vTo;varying vec3 vCo;', C: 'vec3 cd=normalize(vCo+vec3(1e-4));vec3 q=d-vCo*vSh*(.35+.65*vSh);vec3 cl=vec3(dn(q*24.),dn(q*24.+7.),dn(q*24.+13.))-.5;q+=cl*.030*vSh;vec3 q0=q-cd*dot(q,cd)*.45;float h=dn(q0*uDen)*.70+dn(q0*uDen*2.2+5.)*.30;float fa=smoothstep(-.09,.09,h-(.20+.50*vSh));if(fa<.06)discard;float st=dn((q-cd*dot(q,cd)*.90)*70.);float pa=dn(d*9.+4.);CO*=mix(.10,1.15,vSh*sqrt(vSh))*(.45+1.05*smoothstep(.30,.85,st))*(.25+1.55*smoothstep(.25,.75,pa))*vTo*mix(.30,1.,smoothstep(.0,.60,abs(dot(normalize(vNormal),normalize(vViewPosition)))));diffuseColor.a=fa;',
    R: 'RG=1.;', E: '{vec3 V0=normalize(vViewPosition),N=normalize(normal);float f=pow(1.-clamp(dot(N,V0),0.,1.),2.),a=pow(.5+.5*dot(N,normalize(vec3(-.62,.62,.35))),3.),b=pow(.5+.5*dot(N,normalize(vec3(.85,.30,.25))),4.);totalEmissiveRadiance+=diffuseColor.rgb*(.22+1.55*a+.50*b+.45*f)*mix(.25,1.,vColor.r);}'},
  /* polished chrome in a dark room with long lamps: bright stripes on black */
  neochrome: {R: 'RG=.05;', E: '{vec3 r=reflect(-normalize(vViewPosition),normalize(normal));float a=smoothstep(.34,.50,r.y)*(1.-smoothstep(.62,.80,r.y)),b=smoothstep(.40,.58,-r.x+.25*r.y)*(1.-smoothstep(.74,.92,-r.x+.25*r.y)),c=smoothstep(.42,.70,r.x-.3*r.y)*(1.-smoothstep(.80,.97,r.x-.3*r.y)),g=smoothstep(-.35,-.55,r.y)*(1.-smoothstep(-.65,-.85,r.y));totalEmissiveRadiance+=vec3(.015+.80*a*a+.62*b*b+.55*c*c+.22*g)*mix(.5,1.,vColor.r);}'},
  skinDark: {R: 'RG=.8;', C: 'CO*=.5+.6*df(d*20.);'},
  /* the cat's eye: all light, with a pupil that hangs from the lid */
  ceye: {E: '{vec3 d=vDet;float s=length((d.xy-vec2(0.,.004))*vec2(1.,.24));totalEmissiveRadiance*=smoothstep(.0068,.0098,s);}'},
  /* the eye: light with a slit in it */
  eye: {E: '{vec3 d=vDet;float r=length(d.xy)/.062,s=length(d.xy*vec2(5.2,1.02))/.062;float k=smoothstep(.60,.95,s);totalEmissiveRadiance*=mix(.0,1.,k)*(.62+.55*smoothstep(1.1,.2,r));}'},
};
/* fur strands: the skin drawn many times */
function shell(m, den) { m.alphaToCoverage = true; const F = m.userData.fur = {uNum: {value: SHELLS}, uDen: {value: den}}, old = m.onBeforeCompile; m.onBeforeCompile = function (q, g) { old.call(this, q, g); Object.assign(q.uniforms, F); }; return m; }
const SHELLS = /iPhone|iPad|iPod|Android|Mobi/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1) ? 14 : 22, PELTS = {'': '#2b2c30', white: '#d8dbe2', grey: '#6b7079', red: '#6a120c', gold: '#9a651f'};
export const beastSurf = mk => ({
  Pelt: c => mk({color: C0.set(PELTS[c.kind] || PELTS['']).multiplyScalar(.10).getStyle(), metalness: 0, roughness: .85, envMapIntensity: .5}, 'skinDark'),
  PeltS: c => shell(mk({color: PELTS[c.kind] || PELTS[''], metalness: 0, roughness: 1, envMapIntensity: .55}, 'pelt'), 185),
  BNose: () => mk({color: '#0c0c0e', metalness: 0, roughness: .22, clearcoat: 1, clearcoatRoughness: .12, envMapIntensity: 1.2}, 'leather'),
  Loop: () => mk({color: '#8d9099', metalness: 1, roughness: .05, envMapIntensity: .9}, 'neochrome'),
  CEye: c => { const m = mk({color: '#000000', metalness: 0, roughness: .3}, 'ceye'); m.emissive = new THREE.Color(c.c2); m.emissiveIntensity = 3; return m; },
  DScale: () => mk({color: '#1b1d23', metalness: .55, roughness: .36, clearcoat: .75, clearcoatRoughness: .20, envMapIntensity: 1.25}, 'hide'),
  DScaleC: () => mk({color: '#9aa0ac', metalness: 1, roughness: .15, envMapIntensity: 1.2}, 'hide'),
  DScaleW: () => mk({color: '#d8d2c6', metalness: 0, roughness: .46, clearcoat: .5, clearcoatRoughness: .3, envMapIntensity: .9}, 'hide'),
  DScaleG: () => mk({color: '#9a5c12', metalness: 1, roughness: .20, envMapIntensity: 1.3}, 'hide'),
  DScaleR: () => mk({color: '#5a070d', metalness: .35, roughness: .34, clearcoat: .8, clearcoatRoughness: .18, envMapIntensity: 1.1}, 'hide'),
  DLid: () => mk({color: '#15161b', metalness: .4, roughness: .42, clearcoat: .5, clearcoatRoughness: .3}, 'hide'),
  DHorn: () => mk({color: '#9d9da2', metalness: 1, roughness: .20, envMapIntensity: 1.45}, 'horn'),
  DFang: () => mk({color: '#f4f6fa', metalness: .72, roughness: .13, clearcoat: 1, clearcoatRoughness: .04, envMapIntensity: 1.8}, 'chrome'),
  DWing: () => { const m = mk({color: '#1c1e25', metalness: .35, roughness: .46, clearcoat: .35, clearcoatRoughness: .4, envMapIntensity: 1.1}, 'wing'); m.side = THREE.DoubleSide; return m; },
  DMouth: c => { const m = mk({color: '#14090b', metalness: 0, roughness: .32, clearcoat: .8, clearcoatRoughness: .15}, 'lips'); m.emissive = new THREE.Color(c.c2); m.emissiveIntensity = 0; return m; },
  DEye: c => { const m = mk({color: '#000000', metalness: 0, roughness: .12, clearcoat: 1, clearcoatRoughness: .03}, 'eye'); m.emissive = new THREE.Color(c.c2); m.emissiveIntensity = 3; return m; },
});
export const BEAST_KINDS = {drake: {chrome: {DScale: 'DScaleC', DLid: 'DScaleC'}, white: {DScale: 'DScaleW', DLid: 'DScaleW'}, gold: {DScale: 'DScaleG', DLid: 'DScaleG', DFang: 'Chrome'}, red: {DScale: 'DScaleR', DLid: 'DScaleR'}}};
export const BEAST_GROUP = ['Living creatures', ['cat', 'drake']];
export const BEAST_LIB = {
  cat: {exact: 1, free: 1, n: 'Black Cat', d: 'A living black cat with real fur and glowing eyes. It sits behind your name with its paws on the letters and stares, blinks and breathes. The name turns round once. Add Star and Loops for the full look.', c1: '', c2: '#ffffff', o: ['spin', 'glow'], hits: 1, touch: 1, sp: 'Motion',
    opts: [['kind', 'Fur', [['', 'Black'], ['grey', 'Grey'], ['white', 'White'], ['red', 'Red'], ['gold', 'Gold']]], ['claws', 'Paws', [['', 'Rest on the letters'], ['none', 'No paws']]]], togs: [['turn', 'The name spins once'], ['drift', 'Slow drift of the whole scene']], def: {turn: true, drift: true, follow: false},
    spot: L => ({x: 0, y: 0, z: 0, s: clamp(Math.min(L.w * 1.37, L.h * 4.4), .6, 3.4)})},
  drake: {exact: 1, n: 'Black Dragon', d: 'A living dragon that holds your name with its claws. It looks round, blinks, breathes and roars. The claws find the top of your letters by themselves.', c1: '', c2: '#ffffff', o: ['spin', 'glow'], hits: 1, touch: 1, sp: 'Motion',
    opts: [['pose', 'What it does', [['', 'Grips the name and roars'], ['calm', 'Grips the name, no roar'], ['peek', 'Peeks over the name']]], ['kind', 'Skin', [['', 'Black'], ['chrome', 'Chrome'], ['white', 'White'], ['red', 'Red'], ['gold', 'Gold']]], ['claws', 'Claws', [['', 'Light touch'], ['grip', 'Deep grip'], ['none', 'No claws']]]],
    togs: [['beat', 'Nod on the beat'], ['wings', 'Wings'], ['tail', 'Tail']], def: {wings: false, tail: false, beat: false},
    spot: L => ({x: 0, y: 0, z: 0, s: 2 * clamp(Math.min(L.w * .43, L.h * 1.15 + .1), .5, 1.25)})},
  starset: {exact: 1, free: 1, n: 'Star and Loops', d: 'A long chrome star behind the first letters, two big chrome loops behind the name and a small twin star that flies round it. Goes well with the living creatures.', c1: '', c2: '#ffffff', o: ['spin'], sp: 'Motion', togs: [['star', 'Long star'], ['loops', 'Loops'], ['spark', 'Twin star'], ['drift', 'Slow drift of the whole scene']], def: {star: true, loops: true, spark: true, drift: true, follow: false}, spot: L => ({x: 0, y: 0, z: 0, s: L.w})},
};

/* free: it moves by itself and not with the logo, but the picture is still framed round it */
/* ---------------------------------------------------------------- building it */
const R0 = .165, prof = u => u > .62 ? lerp(R0 * 1.15, R0 * .80, sstep(.62, 1, u)) : R0 * (1.15 * Math.pow(clamp(u / .62, 0, 1), .80)) + .014;
const HAND = .44;                                   /* the claws are a little smaller than they were sculpted */
export function beastSetup({Serpent, fireJet}) {
  return {drake(m) {
    const N = m.nodes, S = m.special, L = 3.2, NS = 44, B = S.B = new Serpent(200), rest = [], col = [], ix = [], RW = 62, AA = [0, .34, .68, .96];
    for (let r = 0; r <= RW; r++) for (const a of AA) { const u = Math.min(1, (r + a) / RW), rd = prof(u), k = clamp(rd / .15, .12, 1.3); for (let j = 0; j < NS; j++) { const th = (j / NS - .5) * TAU, b = fract(th * 11 / TAU + .5 * (r % 2) + 1e-6) - .5, sc = (1 - a) * clamp(1 - Math.pow(Math.abs(b) * 2, 2.2) * (.5 + .5 * a), 0, 1), bel = sstep(2.1, 2.45, Math.abs(th)), h = (1 - bel) * sc * .026 * k + bel * Math.pow(Math.sin(Math.PI * clamp(a * .98 + .02, 0, 1)), .6) * .018 * k, q = rd + h - .010 * k; rest.push(u, Math.sin(th) * q, Math.cos(th) * q); const c = .30 + .70 * clamp(h / (.020 * k), 0, 1); col.push(c, c, c); } }
    const nr = rest.length / 3 / NS; for (let i = 0; i < nr - 1; i++) for (let j = 0; j < NS; j++) { const j2 = (j + 1) % NS, a = i * NS + j, b = i * NS + j2, c = a + NS, d = b + NS; ix.push(a, b, d, a, d, c); }
    S.tail = new THREE.Group(); S.tail.add(B.add(new Float32Array(rest), ix, new Float32Array(col), 'DScale', L));
    /* thorns along the back */
    const r2 = [], c2 = [], i2 = []; for (let q = 0; q < 30; q++) { const u = .05 + .93 * q / 29, rd = prof(u), k = clamp(rd / .15, .16, 1.1), H = k * (q % 2 ? .10 : .17), w = k * .046, b0 = r2.length / 3; for (let a = 0; a < 5; a++) { const t = a / 4, W = w * Math.pow(1 - t, .8) + .0008; for (let j = 0; j < 8; j++) { const g = TAU * j / 8; r2.push(u + (Math.cos(g) * W * 1.25 - H * 1.05 * t * t) / L, Math.sin(g) * W * .42, rd * .86 + H * t); const c = .45 + .55 * t; c2.push(c, c, c); } } for (let a = 0; a < 4; a++) for (let j = 0; j < 8; j++) { const p = b0 + a * 8 + j, s = b0 + a * 8 + (j + 1) % 8; i2.push(p, p + 8, s + 8, p, s + 8, s); } }
    S.tail.add(B.add(new Float32Array(r2), i2, new Float32Array(c2), 'DHorn', L)); B.parts.forEach(p => m.own.push(p.m.geometry)); S.tip = new THREE.Group(); N.tip.position.set(0, 0, 0); N.tip.traverse(o => { if (o.userData.surf) o.userData.surf = 'DScale'; }); S.tip.add(N.tip); S.tail.add(S.tip); m.root.add(S.tail);
    /* a short neck for when there is no tail: it goes down behind the name and gets thin */
    { const Q = S.B2 = new Serpent(120), L2 = 1.35, r3 = [], c3 = [], i3 = [], R2 = 26, pr = u => .035 + .150 * sstep(0, .55, u) - .022 * sstep(.7, 1, u); for (let r = 0; r <= R2; r++) for (const a of AA) { const u = Math.min(1, (r + a) / R2), rd = pr(u), k = clamp(rd / .15, .12, 1.3); for (let j = 0; j < NS; j++) { const th = (j / NS - .5) * TAU, b = fract(th * 11 / TAU + .5 * (r % 2) + 1e-6) - .5, sc = (1 - a) * clamp(1 - Math.pow(Math.abs(b) * 2, 2.2) * (.5 + .5 * a), 0, 1), bel = sstep(2.1, 2.45, Math.abs(th)), h = (1 - bel) * sc * .022 * k + bel * Math.pow(Math.sin(Math.PI * clamp(a * .98 + .02, 0, 1)), .6) * .014 * k, q = rd + h; r3.push(u, Math.sin(th) * q, Math.cos(th) * q); const c = (.30 + .70 * clamp(h / (.016 * k), 0, 1)) * sstep(0, .5, u); c3.push(c, c, c); } }
      const n3 = r3.length / 3 / NS; for (let i = 0; i < n3 - 1; i++) for (let j = 0; j < NS; j++) { const j2 = (j + 1) % NS, a = i * NS + j, b = i * NS + j2, c = a + NS, d = b + NS; i3.push(a, b, d, a, d, c); } S.neck = Q.add(new Float32Array(r3), i3, new Float32Array(c3), 'DScale', L2); m.own.push(S.neck.geometry); m.root.add(S.neck); S.P2 = Array.from({length: 5}, () => V3()); }
    body(m);
    S.wing = [[N.wingL, 1], [N.wingR, -1]]; S.jet = fireJet(70, 1.25, .62); S.jet.material.fragmentShader = S.jet.material.fragmentShader.replace('vec3(.75,.30,.2)', 'vec3(.55)'); m.own.push(S.jet.geometry); m.root.add(S.jet); S.P = Array.from({length: 9}, () => V3());
    reach(m);
  },
  cat(m) {
    const N = m.nodes, S = m.special, hp = N.head.userData.home; S.head = new THREE.Group(); m.root.add(S.head); S.head.add(N.head); N.head.position.set(0, 0, 0); for (const k of ['eyeL', 'eyeR', 'earL', 'earR']) { N.head.add(N[k]); N[k].position.copy(N[k].userData.home).sub(hp); }
    S.grip = new THREE.Group(); m.root.add(S.grip); for (const k of ['handL', 'handR']) { S.grip.add(N[k]); N[k].position.set(0, 0, 0); } pelt(m); m.box = new THREE.Box3(V3(-1, -1, -1), V3(1, 1, 1));
    m.reach = e => { const M = e.M.elements, W = e.dim.w / 2 / e.k, H = e.dim.h / 2 / e.k, x = -M[12] / e.k, y = -M[13] / e.k; return new THREE.Box3(V3(Math.min(x - W, -.36), y - H, -.4), V3(Math.max(x + W, .36), Math.max(y + H, topOf(e, 0, .15) + .46), .3)); };
  },
  starset(m) { m.box = new THREE.Box3(V3(-1, -1, -1), V3(1, 1, 1)); m.reach = e => { const W = 1, H = e.dim.h / 2 / e.k; return new THREE.Box3(V3(-W, -Math.max(H, .82), -.4), V3(W, Math.max(H, .62), .4)); }; },
};
}
/* the head with everything that sits on it, and the claws: they hang on a frame that moves together with the name */
function body(m) {
  const N = m.nodes, S = m.special, hp = N.head.userData.home; S.cfg = CFG[m.id]; S.head = new THREE.Group(); m.root.add(S.head); S.head.add(N.head); N.head.position.set(0, 0, 0); for (const k of ['jaw', 'eyeL', 'eyeR', 'lidL', 'lidR', 'earL', 'earR']) if (N[k]) { N.head.add(N[k]); N[k].position.copy(N[k].userData.home).sub(hp); }
  S.jaw0 = N.jaw.position.clone(); S.grip = new THREE.Group(); m.root.add(S.grip); S.hand = {}; for (const [n, s] of [['L', 1], ['R', -1]]) { const h = N['hand' + n], F = []; S.grip.add(h); h.position.set(0, 0, 0); for (let i = 0; i < 4; i++) { const f = N['fin' + n + i]; h.add(f); F.push({f, h: f.userData.home.clone().sub(h.userData.home)}); } S.hand[n] = {h, F, s}; }
}
function reach(m) {
  m.box = new THREE.Box3(V3(-1, -1, -1), V3(1, 1, 1));
  m.reach = e => { const c = m.special.cfg, W = e.dim.w / 2 / e.k, H = e.dim.h / 2 / e.k, x = -e.M.elements[12] / e.k, y = -e.M.elements[13] / e.k, w = e.it.wings && e.it.pose !== 'peek' ? 1.38 : .62, t = topOf(e, 0, .20); return new THREE.Box3(V3(Math.min(x - W, -w), e.it.tail ? y - H - .12 : y - H, -.4), V3(Math.max(x + W, w), t + c.tall - (e.it.pose === 'peek' ? .2 : 0), .4)); };
}
/* grows the fur: it lies away from the nose, long on the cheeks and the chest, short round the eyes and on the paws, light inside the ears and on the cheeks */
function pelt(m) {
  const N = m.nodes, E = N.eyeL.userData.home, L = [], p = V3(), n = V3(), f = V3(); for (const k in N) for (const o of N[k].children) if (o.isMesh && o.userData.surf === 'Pelt') L.push([o, k]);
  for (const [o, k] of L) {
    const P = o.geometry.attributes.position, Q = o.geometry.attributes.normal, A = new Float32Array(P.count * 3), T = new Float32Array(P.count * 2), h = N[k].userData.home, sg = /L$/.test(k) ? 1 : -1;
    for (let i = 0; i < P.count; i++) {
      p.fromBufferAttribute(P, i); n.fromBufferAttribute(Q, i); let len = .05, to = 1;
      if (k === 'head') { p.add(h); const ax = Math.abs(p.x), d = Math.hypot((ax - E.x) * .85, (p.y - (ax - E.x) * .5 + .004) * 1.5, (p.z - E.z) * .6), ch = sstep(.13, .22, ax) * sstep(.09, .02, p.y) * sstep(-.17, -.09, p.y);
        f.set(p.x * .7 + .13 * Math.sin(p.y * 23 + p.x * 11), .20 + .13 * Math.sin(p.x * 27 + p.y * 6), -.20 + .08 * Math.sin(p.y * 17)); if (p.y < .02) f.y -= .42 * sstep(.02, -.06, p.y); if (ch > 0) { f.x += Math.sign(p.x) * .55 * ch; f.y -= .12 * ch; }
        len = lerp(.026, .058, ch) * (.12 + .88 * sstep(.040, .090, d)); if (Math.hypot(p.x, p.y + .06, p.z - .176) < .045) len *= .3; to = .85 + 1.0 * ch * (p.x < 0 ? 1.3 : .8) + .5 * sstep(.05, .0, ax) * sstep(.02, -.04, p.y); }
      else if (/^ear/.test(k)) { const ao = o.geometry.attributes.color ? o.geometry.attributes.color.getX(i) : 1, inn = sstep(.1, .6, n.z), rimE = sstep(.42, .78, ao); f.set(sg * .75, .50, .10); len = lerp(.026, lerp(.036, .046, rimE), inn); to = lerp(1.3, lerp(.75, 3.0, rimE), inn); }
      else if (/^hand/.test(k)) { const ao = o.geometry.attributes.color ? o.geometry.attributes.color.getX(i) : 1, a = sstep(-.10, -.02, p.z); f.set(p.x * 2.5, -.55, .8); len = lerp(.034, .0085, a); to = lerp(.5, lerp(.35, 2.1, sstep(.35, .85, ao)), a); }
      else { f.set(p.x, -1, .1); len = .07; to = .8; }
      f.addScaledVector(n, -f.dot(n)); if (f.lengthSq() > 1e-6) f.normalize(); A[i * 3] = f.x * len * .95; A[i * 3 + 1] = f.y * len * .95; A[i * 3 + 2] = f.z * len * .95; T[i * 2] = len * .62; T[i * 2 + 1] = to;
    }
    const fg = new THREE.BufferGeometry(); fg.setIndex(o.geometry.index); for (const a in o.geometry.attributes) fg.setAttribute(a, o.geometry.attributes[a]); fg.setAttribute('aComb', new THREE.BufferAttribute(A, 3)); fg.setAttribute('aTone', new THREE.BufferAttribute(T, 2)); m.own.push(fg); const q = new THREE.InstancedMesh(fg, o.material, SHELLS), M = new THREE.Matrix4(); for (let i = 0; i < SHELLS; i++) q.setMatrixAt(i, M); q.userData.surf = 'PeltS'; q.userData.noShade = true; q.frustumCulled = false; q.castShadow = false; q.name = 'fur'; o.parent.add(q);
  }
}
/* what is different between the creatures. top: how high the head sits over the letters, z: how far back, tall: the space it needs */
const CFG = {
  drake: {top: .37, z: -.27, tall: 1.18, roar: 'fire', jaw: .62, lid: .30, eye: .26, blow: 1.5, hw: 1},
};
/* the top of the letters near x (the model's own size) */
export function topOf(e, x, w) { const s = e.k || 1, M = e.M && e.M.elements, X = (M ? M[12] : 0) + x * s, solid = e.solid && e.it.touch !== false ? e.solid : null; return ((solid ? solid.edge(X - w * s, X + w * s, true) : e.dim.h / 2) - (M ? M[13] : 0)) / s; }
/* a good place for a hand: near the wanted one, where the letters are high and even */
function holdAt(m, e, side) {
  const s = e.k || 1, M = e.M ? e.M.elements : null, key = [s, M && M[12], M && M[13], e.dim.w, e.dim.h, !!e.solid].map(v => typeof v === 'number' ? v.toFixed(3) : v).join(), c = m.special.at || (m.special.at = {}); if (c[side] && c[side].key === key) return c[side];
  const W = e.dim.w / 2 / s, x0 = M ? -M[12] / s : 0, hw = .150 * HAND / .54; let best = null; const lo = Math.max(.44, W * .34), hi = Math.max(lo + .02, W * .86);
  for (let i = 0; i <= 40; i++) { const x = x0 + side * lerp(lo, hi, i / 40), t = [-1, -.35, .35, 1].map(k => topOf(e, x + k * hw * .82, .030)), a = (t[0] + t[1] + t[2] + t[3]) / 4, sl = clamp((t[3] + t[2] - t[0] - t[1]) / (2 * hw * .82 * 1.35), -.8, .8); let r = 0; for (let j = 0; j < 4; j++) r += Math.abs(t[j] - (a + sl * hw * .82 * [-1, -.35, .35, 1][j])); const cost = r * 2.2 + Math.abs(sl) * .10 - a * .25 + Math.abs(Math.abs(x - x0) - W * .60) * .22; if (!best || cost < best.cost) best = {cost, x, y: a, sl, t}; }
  /* no letter may stick through the palm */
  let up = -9; for (let j = 0; j < 4; j++) up = Math.max(up, best.t[j] - best.sl * hw * .82 * [-1, -.35, .35, 1][j]); best.y = lerp(best.y, up, .75); best.key = key; return c[side] = best;
}

/* ---------------------------------------------------------------- how it lives */
function live(m, p, e) {
  const S = m.special, c = S.cfg, N = m.nodes, it = e.it, E = it.speed2 ?? 1, G = it.glow ?? 1, n = e.cyc(1 * Math.max(.4, E)), w = TAU * n * p, u = fract(n * p), s = e.k || 1, M = e.M ? e.M.elements : null, d2 = (e.dim.d || .16) / 2 / s, ox = M ? -M[12] / s : 0, oy = M ? -M[13] / s : 0, oz = M ? -M[14] / s : 0, W = e.dim.w / 2 / s, H = e.dim.h / 2 / s, peek = it.pose === 'peek', roars = !it.pose, D = e.D / Math.max(1, n), q = Math.min(1, D / 8), k = it.beat ? e.kick * Math.min(1.5, E) : 0, br = Math.sin(2 * w), fire = c.roar === 'fire', howl = c.roar === 'howl';
  /* one round: it looks to one side, to the other, then leans back and roars over the letters */
  const t = (u - .665) * D / q, T1 = c.blow, pull = roars ? sstep(-1.25, -.15, t) * sstep(.30, -.10, t) : 0, blow = roars ? sstep(-.12, .30, t) * sstep(T1, T1 - .65, t) : 0, calm = roars ? 1 - sstep(-1.3, -.6, t) * sstep(T1 + .9, T1 - .1, t) : 1;
  const look = v => .44 * bump(v, .035, .125, .215, .315) - .44 * bump(v, .325, .425, .505, .585) + (roars ? 0 : .28 * bump(v, .64, .73, .78, .88)), nod = v => .08 * bump(v, .12, .17, .20, .27) - .07 * bump(v, .40, .46, .49, .56);
  const yaw = look(u) * calm + .035 * Math.sin(w) * calm + blow * (howl ? .10 : lerp(-.30, .34, sstep(0, T1, t))), tilt = -.14 * look(fract(u - .015)) * calm + .02 * Math.sin(2 * w + 1), pitch = (peek ? .08 : fire ? .16 : .06) + nod(u) + .022 * br + .05 * k * calm - (howl ? .10 : .26) * pull + (howl ? -.62 : fire ? .16 : -.10) * blow;
  /* the jaw */
  const jaw = clamp(.035 + .022 * Math.sin(2 * w + .6) + .07 * k * calm + .14 * bump(u, .20, .27, .29, .36) + (howl ? .04 : .16) * pull + c.jaw * blow, 0, .8); N.jaw.rotation.x = jaw * (peek ? .45 : 1); N.jaw.position.copy(S.jaw0);
  /* where the head is: its chin rests just over the name, or it hides behind it */
  const top = topOf(e, 0, .15), back = fire ? .60 : .52, pop = peek ? .10 * bump(u, .02, .08, .58, .66) : 0; S.head.position.set(.20 * Math.sin(yaw) * .5, peek ? top + (fire ? .02 : -.02) + pop + .012 * br : top + c.top + .012 * br + (fire ? .08 * pull + .17 * blow : .03 * pull + (howl ? .10 : .07) * blow) + .10 * Math.max(0, jaw - .06), peek ? oz - d2 - back - (fire ? 0 : .10) : oz - d2 + c.z + .02 * br - .10 * pull + .04 * blow); N.head.rotation.set(pitch, yaw, tilt, 'YXZ');
  if (!peek) S.head.position.y = Math.max(S.head.position.y, oy - H * .4);
  /* the eyes look first, the head follows. They blink, get narrow when it stares, and blaze when it roars */
  const blink = v => Math.max(bump(v, 0, .4, .5, 1), 0), bl = Math.max(howl ? .72 * blow : 0, ...[.045, .30, .59, .95].map(a => blink((u - a) * D / .34))), nar = .34 * bump(u, .12, .15, .21, .245) + .34 * bump(u, .40, .43, .49, .53) + .30 * pull, ex = clamp((look(fract(u + .022)) - look(u)) * 1.3 * calm, -.5, .5);
  for (const [a, sg] of [['L', 1], ['R', -1]]) { N['eye' + a].rotation.set(-pitch * .35, ex, sg * c.eye); N['lid' + a].rotation.set(lerp(-.40 + .50 * nar - .30 * blow, 1.42, bl), 0, sg * c.lid, 'ZXY'); }
  const li = (1 + .35 * k + (howl ? .3 : 1.1) * blow + .4 * pull) * G; if (m.mats.DEye) m.mats.DEye.emissiveIntensity = 2.6 * li; if (m.mats.DMouth) m.mats.DMouth.emissiveIntensity = (.02 + .4 * pull + (fire ? 1.5 : .5) * blow) * G;
  /* it pulls the name a little. The claws move with it */
  const re = (it.react ?? 1) * (it.follow === false ? .6 : 1), rx = .012 * br + .035 * pull - .035 * blow, ry = .04 * Math.sin(w) + .045 * look(fract(u - .02)) * calm, rz = .014 * Math.sin(w + 1) - .02 * look(fract(u - .03)) * calm, py = -.008 * k - .010 * blow; e.hit.turn(rx, ry, rz); e.hit.push(0, py * s, .012 * br * s - .02 * blow);
  S.grip.position.set(ox, oy + py * re, oz + .012 * br * re - .02 * blow * re / s); S.grip.rotation.set(rx * re, ry * re, rz * re);
  for (const a of ['L', 'R']) { const h = S.hand[a], P = holdAt(m, e, h.s), deep = it.claws === 'grip', sq = fire ? HAND / .54 * (deep ? .92 : .80) : c.hand * .74, tap = i => bump(fract(u * 1 - (h.s > 0 ? .30 : 0) - (3 - i) * .012), .02, .035, .038, .052); h.h.visible = it.claws !== 'none'; h.h.scale.setScalar(sq); h.h.position.set(P.x - ox, P.y - oy - .010, d2 + (deep ? .010 : -.012)); h.h.rotation.set(0, -h.s * .06, Math.atan(P.sl) * .85);
    h.F.forEach(({f, h: o}, i) => { const g = (h.s > 0 ? i : 3 - i), ty = clamp(P.t[h.s > 0 ? i : i] - (P.y + P.sl * o.x * sq), -.05, 0); f.position.set(o.x, o.y + ty / sq * .6, o.z); f.scale.set(1, deep || !fire ? 1 : .50, 1);   /* a light touch: only the tips come over the edge */
      f.rotation.set(-.42 * tap(g) + .05 * Math.sin(2 * w + g) + .10 * k * calm + .16 * (pull + blow), 0, h.s * (i - 1.5) * h.s * .05); }); }
  /* its glance lights up the letters it looks at, from one end of the name to the other */
  glance(e, {look, u, calm, ox, oy, oz, W, H, d2, G, k, w, C: it.c2});
  /* wings */
  S.wing.forEach(([g, sg]) => { g.visible = !!it.wings && !peek; const f = Math.sin(w * 2 - .6), o = .16 * pull - .30 * blow; g.scale.setScalar(.72); g.position.set(sg * .13, S.head.position.y * .55 + oy * .45 - .02 + .01 * br, oz - d2 - .46); g.rotation.set(.04 * f, sg * (.30 + .12 * f + o), sg * (.10 + .075 * Math.sin(w * 2) + .20 * blow - .10 * pull), 'ZYX'); });
  /* the neck and the tail: from the head down behind the name, out below it and across */
  const P = S.P, on = it.tail !== false, y0 = oy - H, zb = oz - d2 - R0 * 1.3; S.tip.visible = on; const sw = Math.sin(w), s2 = Math.sin(2 * w + .7);
  P[8].copy(S.head.position).add(va.set(0, -.02, -.14).applyEuler(N.head.rotation)); P[7].copy(S.head.position).add(va.set(-.02 * sw, -.10, -.42).applyEuler(vEu.set(pitch * .3, yaw * .5, 0))); P[7].z = Math.min(P[7].z, zb - .10); P[6].set(ox + .10, oy + H * .10, zb - .18); P[5].set(ox + W * .34, oy - H * .36, zb - .06);
  P[4].set(ox + W * .60 + .02 * sw, y0 + .06, oz - .02); P[3].set(ox + W * .30, y0 - .10 + .02 * s2, oz + d2 + .10); P[2].set(ox - W * .20, y0 - .07 - .03 * sw, oz + d2 + .16); P[1].set(ox - W * .62, y0 - .03 + .05 * s2, oz + d2 + .10); P[0].set(ox - W * .92 + .03 * sw, y0 + .20 + .07 * Math.sin(2 * w - .4), oz + d2 + .06);
  S.neck.visible = !on; S.tail.visible = on;
  if (!on) { const K = S.P2; K[4].copy(P[8]); K[3].copy(P[7]); K[2].set(ox + .02 * sw, lerp(P[7].y, oy, .42), zb - .22); K[1].set(ox - .02 * sw, lerp(P[7].y, oy, .80), zb - .16); K[0].set(ox, oy - H * .16, zb - .10); S.B2.lay(K, (c, i, o) => { o.set(0, .35 + i, -1); }); }
  else   S.B.lay(P, (c, i, o) => { o.set(.15, .55, -.35 * sstep(.55, .75, i) + .55 * sstep(.6, .4, i)); if (i > .8) o.lerp(va.set(0, 1, -.35), sstep(.8, .95, i)); }, (i, c, N2, B2) => { const a = .022 * sstep(0, .10, i) * sstep(.55, .35, i), f = TAU * (2 * i - 2 * n * p); c.addScaledVector(N2, a * Math.sin(f)); });
  if (on) { S.B.at(0, S.tip); S.tip.rotateX(Math.PI / 2 + .3 * s2); S.tip.scale.setScalar(.74); S.tip.rotateY(Math.PI); }
  /* the breath: white fire in the colour of the eyes */
  S.head.updateMatrix(); N.head.updateMatrix(); const from = va.set(0, -.125, .74).applyMatrix4(N.head.matrix).applyMatrix4(S.head.matrix), dir = vb.set(0, -.50, 1).applyEuler(vEu.set(pitch, yaw, tilt, 'YXZ')).normalize(), U = S.jet.material.uniforms; C0.set(it.c2 || '#ffffff'); U.uC.value.copy(C0).lerp(WHITE, .1).multiplyScalar(.62); U.uH.value.copy(C0).lerp(WHITE, .6).multiplyScalar(.75); S.jet.to(t, from, dir, .92, .42 * G); if (!roars) S.jet.visible = false;
  if (blow > .01) for (let i = 0; i < 3; i++) { vc.copy(from).addScaledVector(dir, .12 + i * .20); vc.z = oz + d2 + .10; e.hit.light(vc, C0.clone(), .42, 1.0 * blow * (.92 + .08 * Math.sin(t * 9 + i * 2)) * G); }
  vc.copy(S.head.position).add(va.set(0, -.10, .34).applyEuler(N.head.rotation)); e.hit.light(vc, C0.clone(), .34, .30 * li);
}
function glance(e, a) { const g = a.look(a.u) * a.calm / .44, gl = Math.abs(g) * sstep(0, .5, Math.abs(g)); if (gl > .02) for (let i = 0; i < 2; i++) { vc.set(a.ox + a.W * g * (.42 + .40 * i) + .05 * Math.sin(3 * a.w), a.oy + a.H * .05, a.oz + a.d2 + .16); e.hit.light(vc, C0.set(a.C || '#ffffff').clone(), .40, 1.2 * gl * (1 + .4 * a.k) * a.G); } }

/* ---------------------------------------------------------------- the cat, the star and the loops: one slow drift that they all share. [seconds of a 21.67 s round, value] */
export const RND = 21.67;
/* a soft curve through the keys that runs on without a seam */
export function keyed(K, u) {
  const n = K.length, t = fract(u) * RND, at = i => { const q = K[((i % n) + n) % n]; return [q[0] + Math.floor(i / n) * RND, q]; }; let i = 0; while (i < n - 1 && K[i + 1][0] <= t) i++; if (t < K[0][0]) i = -1;
  const [ta, a] = at(i - 1), [tb, b] = at(i), [tc, c] = at(i + 1), [td, d] = at(i + 2), h = tc - tb, x = (t - tb) / h, x2 = x * x, x3 = x2 * x, o = [];
  for (let k = 1; k < b.length; k++) { const m0 = (c[k] - a[k]) / (tc - ta) * h, m1 = (d[k] - b[k]) / (td - tb) * h; o.push((2 * x3 - 3 * x2 + 1) * b[k] + (x3 - 2 * x2 + x) * m0 + (3 * x2 - 2 * x3) * c[k] + (x3 - x2) * m1); } return o;
}
/* degrees: turn, tip, roll */
const DRIFT = [[0, 0, 2, 0], [2.2, -9, -6, 2], [4.1, -14, -6, 3], [5.4, 6, 4, 1], [7.2, 25, 9, 0], [8.5, 28, 3, -1], [9.9, 21, -9, 3], [10.9, 9, -14, 5], [12.1, 1, -3, 1], [13.9, -8, 3, -1], [15.7, -16, -6, 2], [17.4, -20, -11, 4], [19.2, -8, -4, 2], [20.6, 0, 1, 0]];
/* the name: it winds up, goes round once and swings out */
const TURN = [[0, 0], [8.4, 0], [9.0, -24], [9.3, -14], [9.5, 48], [9.7, 135], [9.9, 236], [10.1, 335], [10.35, 379], [10.9, 372], [11.7, 361], [12.4, 360], [16, 360], [20, 360]];
export const turned = u => { const t = fract(u) * RND; if (t < 8.4 || t > 12.4) return 0; let i = 1; while (TURN[i + 1][0] <= t) i++; const a = TURN[i - 1], b = TURN[i], c = TURN[i + 1], d = TURN[i + 2], h = c[0] - b[0], x = (t - b[0]) / h, x2 = x * x, x3 = x2 * x, m0 = i === 1 ? 0 : (c[1] - a[1]) / (c[0] - a[0]) * h, m1 = c[0] >= 12.4 ? 0 : (d[1] - b[1]) / (d[0] - b[0]) * h; return (2 * x3 - 3 * x2 + 1) * b[1] + (x3 - 2 * x2 + x) * m0 + (3 * x2 - 2 * x3) * c[1] + (x3 - x2) * m1; };
/* the way of the twin star, in half widths of the name: x, y, z */
const FLY = [[0, .79, -.21, .30], [.9, .87, -.16, .28], [1.4, .89, -.08, .2], [1.8, .87, .02, .05], [2.3, .81, .10, -.35], [3.3, .45, .28, -.85], [4.2, -.10, .50, -.95], [5.0, -.50, .69, -.75], [5.9, -.57, .74, -.6], [6.3, -.24, .72, -.45], [6.8, .16, .80, -.35], [7.2, .51, .93, -.3], [7.7, .67, .97, -.3], [8.1, .68, .86, -.4], [8.6, .51, .60, -.6], [9.2, -.02, .20, -.85], [9.7, -.50, -.12, -.35], [10.2, -.78, -.25, .1], [10.8, -.75, -.35, .3], [11.2, -.43, -.44, .4], [11.7, .04, -.55, .45], [12.1, .39, -.55, .42], [12.6, .55, -.43, .4], [13.5, .50, -.38, .4], [14.4, .30, -.43, .42], [15.3, .08, -.40, .42], [16.2, -.31, -.36, .4], [16.7, -.43, -.39, .4], [17.1, -.30, -.44, .42], [17.6, .04, -.42, .42], [18.4, .25, -.20, .4], [18.9, .39, -.18, .38], [19.3, .65, -.24, .36], [19.8, .83, -.23, .33], [20.7, .88, -.20, .31]];
const DEG = Math.PI / 180, vD = new THREE.Vector3();
export const once = e => Math.max(1, Math.round(e.cyc(.5 * (e.it.speed2 ?? 1))));
function catAct(m, p, e) {
  const S = m.special, N = m.nodes, it = e.it, G = it.glow ?? 1, u = fract(once(e) * p), t = u * RND, w = TAU * u, s = e.k || 1, M = e.M ? e.M.elements : null, d2 = (e.dim.d || .16) / 2 / s, ox = M ? -M[12] / s : 0, oy = M ? -M[13] / s : 0, oz = M ? -M[14] / s : 0, br = Math.sin(6 * w), [Y, X, R] = it.drift === false ? [0, 0, 0] : keyed(DRIFT, u).map(v => v * DEG), sp = it.turn === false ? 0 : -turned(u) * DEG, go = it.turn === false ? 0 : bump(t, 8.95, 9.45, 10.05, 10.7);
  /* the name drifts with the scene and turns round once. While it turns it comes forward, so that it clears the head */
  e.hit.spin(X, Y + sp, 0, R); e.hit.push(0, 0, .45 * go * s);
  const top = topOf(e, 0, .15), back = d2 + .285;
  /* the head follows the scene but keeps staring at you */
  S.grip.position.set(ox, oy, oz); S.grip.rotation.set(X, Y, R); vD.set(-.01, top - oy + .088 + .006 * br, -back - .05 * go).applyEuler(S.grip.rotation); S.head.position.set(ox + vD.x, oy + vD.y, oz + vD.z);
  const bow = .17 * bump(t, 12.4, 13.4, 14.4, 15.6) + .10 * bump(t, 7.6, 8.3, 8.6, 9.2) - .05 * bump(t, 9.2, 9.6, 10.2, 11), peep = .16 * bump(t, 5.2, 6.4, 8.2, 9.6) - .10 * bump(t, 15.6, 16.8, 17.8, 19.2) + .10 * bump(t, 9.3, 9.6, 9.9, 10.4);
  N.head.rotation.set(.10 + X * .45 + bow + .012 * br, Y * .52 + peep, R * .7 - .10 * peep, 'YXZ'); N.head.scale.setScalar(1 + .004 * br);
  /* blinks, and a narrow stare before the name turns */
  const bl = Math.max(...[[1.05, .20], [8.38, .34], [9.12, .24], [13.98, .42], [14.6, .22], [19.8, .36]].map(([a, d]) => bump((t - a) / d, -.5, -.12, .12, .5))), nar = .30 * bump(t, 5.6, 6.2, 8.8, 9.2) + .25 * bump(t, 17, 17.6, 18.6, 19.2);
  for (const [a, sg] of [['L', 1], ['R', -1]]) { const g = N['eye' + a], o = 1 - .95 * bl; g.scale.set(1 + .03 * bl, o * (1 - .30 * nar), 1); g.position.y = N['eye' + a].userData.home.y - N.head.userData.home.y - .012 * bl; const h = fract(u + (sg > 0 ? .06 : .41)), tw = bump(h, .20, .206, .209, .219) + .7 * bump(h, .222, .227, .230, .240) + .8 * bump(h, .70, .706, .709, .720); N['ear' + a].rotation.set(-.10 * tw, sg * (.05 * Math.sin(3 * w + sg) + .12 * tw), sg * (-.16 * tw - .04 * nar)); }
  if (m.mats.CEye) m.mats.CEye.emissiveIntensity = 3.1 * G * (1 - .55 * bl);
  for (const k of ['Pelt', 'PeltS']) if (m.mats[k] && m.mats[k].userData.rim) m.mats[k].userData.rim.value.multiplyScalar(.10);   /* fur is soft: only a breath of edge light */
  N.neck.position.copy(S.head.position).add(va.set(0, -.15, -.10)); N.neck.rotation.set(X * .5, Y * .5, 0); N.neck.scale.setScalar(1 + .010 * br);
  /* the paws rest on the letters. They lift out of the way while the name turns, and come down again */
  const HW = .088, W = e.dim.w / 2 / s; for (const [a, sg, wish] of [['R', -1, -.275], ['L', 1, .40]]) { const h = N['hand' + a], P = pawAt(m, e, sg, ox + wish * W, W), up = go; h.visible = it.claws !== 'none'; h.scale.setScalar(.86); const tap = bump(t, sg > 0 ? 2.9 : 16.1, sg > 0 ? 3.05 : 16.25, sg > 0 ? 3.1 : 16.3, sg > 0 ? 3.3 : 16.5); h.position.set(P.x - ox + sg * .05 * up, P.y - oy + .004 + .13 * up + .035 * tap + .003 * br, d2 - .004 - .42 * up); h.rotation.set(-.30 * up - .35 * tap, -sg * .10, P.sl * .6 - sg * .05); }
  /* soft light glides over the letters, one end to the other */
  for (let i = 0; i < 2; i++) { const a = fract(5 * u + i * .5), x = lerp(-1.25, 1.25, a); vc.set(ox + x * W, oy + .10 * Math.sin(3 * w + i * 2) * W, oz + d2 + .16 + .45 * go); e.hit.light(vc, C0.set(it.c2 || '#ffffff').clone(), .34, 1.05 * Math.sin(Math.PI * a) * G * (1 - .5 * go)); }
  /* its eyes light the letters under them */
  C0.set(it.c2 || '#ffffff'); vc.copy(S.head.position).add(va.set(0, -.02, .34)); e.hit.light(vc, C0.clone(), .24, .30 * G * (1 - bl));
}
/* the flattest, highest place for a paw near the wanted one */
export function pawAt(m, e, sg, x0, W) {
  const key = [e.k, x0, W, e.dim.h, !!e.solid].map(v => typeof v === 'number' ? v.toFixed(3) : v).join(), c = m.special.at || (m.special.at = {}); if (c[sg] && c[sg].key === key) return c[sg]; let best = null;
  for (let i = -14; i <= 14; i++) { const x = x0 + i * W * .012, a = topOf(e, x - .05, .025), b = topOf(e, x, .025), d = topOf(e, x + .05, .025), sl = clamp((d - a) / .10, -.8, .8), hi = Math.max(b, (a + d) / 2), cost = Math.abs(a + d - 2 * b) * 1.4 + Math.abs(sl) * .05 + Math.abs(i) * .0035 - hi * .12; if (!best || cost < best.cost) best = {cost, x, y: lerp(hi, Math.max(a, b, d), .4), sl}; } best.key = key; return c[sg] = best;
}
/* the long star and the loops turn with the scene, the twin star tumbles round the name */
function starset(m, p, e) {
  const N = m.nodes, it = e.it, u = fract(once(e) * p), w = TAU * u, s = e.k || 1, M = e.M ? e.M.elements : null, ox = M ? -M[12] / s : 0, oy = M ? -M[13] / s : 0, oz = M ? -M[14] / s : 0, W = e.dim.w / 2 / s, z = -(e.dim.d || .16) / 2 / s, [Y, X, R] = it.drift === false ? [0, 0, 0] : keyed(DRIFT, u).map(v => v * DEG), E = vEu.set(X, Y, R), put = (g, x, y, q) => { vD.set(x * W, y * W, z + q * W).applyEuler(E); g.position.set(ox + vD.x, oy + vD.y, oz + vD.z); };
  N.star.visible = it.star !== false; put(N.star, -.37, .23, -.11); N.star.scale.setScalar(W); N.star.rotation.copy(E);
  for (const [g, d] of [[N.loopA, -1], [N.loopB, 1]]) { g.visible = it.loops !== false; put(g, d * .37, .25, -.60); g.scale.setScalar(W); g.rotation.set(X * 1.25, Y * 1.3 + d * .10 * Math.sin(w), R + d * .02 * Math.sin(2 * w)); }
  const F = keyed(FLY, u); N.spark.visible = it.spark !== false; N.spark.position.set(ox + F[0] * W, oy + F[1] * W, oz + z + (F[2] + .1) * W); N.spark.scale.setScalar(W * 1.2); N.spark.rotation.set(.5 * Math.sin(3 * w), 5 * w, -.85 + 2 * w + .5 * Math.sin(2 * w));
}
export const BEAST_ACT = {drake: live, cat: catAct, starset};
