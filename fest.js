/* The festival set for Logo 3D: red lanterns, star lanterns and a lotus candle, and three things to wind round the name: firecrackers, a jasmine garland
   and festival lights. The creatures of the festivals live in critter.js, the flying things in weather.js. models3d.js and aura.js add all this to their own lists. */
import * as THREE from 'three';
import { TWO_U, DUO } from './critter.js';

const TAU = Math.PI * 2, V3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), clamp = (v, a, b) => Math.min(b, Math.max(a, v)), lerp = (a, b, t) => a + (b - a) * t, fract = x => x - Math.floor(x), sstep = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const col = c => new THREE.Color(c), va = V3(), C0 = new THREE.Color();

/* ---------------------------------------------------------------- surfaces. uLit: how bright the lamp burns */
const LIT = {...DUO, fn: DUO.fn + 'uniform float uLit;'}, FACE = 'vec3 V0=normalize(vViewPosition);float f=clamp(dot(normalize(normal),V0),0.,1.);';
export const FEST_DETAIL = {
  /* silk with a flame behind it: brightest round the middle, dark along the ribs */
  fsilk: {...LIT, H: '(sin(d.y*420.)*.0006)', L: '.0014,.0060', C: 'CO=mix(CO,uTwo,clamp(vDuo.x,0.,1.));', E: `{${FACE}float g=exp(-pow((vDuo.y-.42)*2.1,2.));vec3 c=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(1.35,1.,.6)+vec3(.10,.018,0.)*(1.-vDuo.x),g*f);totalEmissiveRadiance+=c*(.10+.95*g*(.22+.78*f*f))*uLit;}`},
  /* thin paper on sticks, lit from inside */
  fpaper: {...LIT, H: '(dn(d*60.)*.0012+dn(d*vec3(14.,90.,14.))*.0010)', L: '.0030,.014', C: 'CO*=.90+.20*df(d*12.);', E: `{${FACE}float g=1.-vDuo.y;vec3 c=mix(diffuseColor.rgb,diffuseColor.rgb*.6+vec3(1.,.80,.42)*.55,g*g*.55);totalEmissiveRadiance+=c*(.22+1.05*g)*(.55+.45*f)*uLit;}`},
  /* lotus petals: fine veins along the petal, the light of the candle shines through at the bottom */
  fpetal: {...LIT, H: '(dn(d*vec3(120.,18.,120.))*.0012)', L: '.0030,.014', C: 'CO=mix(CO,uTwo,smoothstep(.05,1.,vDuo.x));CO*=.92+.14*dn(d*vec3(80.,10.,80.));', E: `{${FACE}float w=.5+.5*dot(normalize(normal),normalize(vec3(-.35,.75,.55)));totalEmissiveRadiance+=diffuseColor.rgb*(.10+.34*w*w+.30*pow(1.-f,2.))+mix(diffuseColor.rgb,vec3(1.,.62,.22),.6)*(1.-smoothstep(.10,.75,vDuo.y))*.42*uLit;}`},
  /* warm wax: the top glows where the flame is near */
  fwax: {...LIT, H: '(dn(d*40.)*.0010)', E: '{totalEmissiveRadiance+=diffuseColor.rgb*.12+vec3(1.,.60,.22)*vDuo.y*vDuo.y*1.1*uLit;}'},
  ffire: {fn: 'uniform float uLit;', E: `{${FACE}float h=clamp(vDet.y/.115,0.,1.);vec3 c=mix(vec3(1.,.42,.08),vec3(1.,.86,.52),f*f);c=mix(vec3(.25,.35,1.)*.8,c,smoothstep(.0,.22,h));totalEmissiveRadiance+=c*(.5+2.3*pow(f,1.5))*uLit;}`},
  fleaf: {...DUO, H: '(dn(d*30.)*.0030+vDuo.x*.006)', C: 'CO=mix(CO*(.70+.55*df(d*7.)),uTwo,vDuo.x*.55);', E: '{float w=.5+.5*dot(normalize(normal),normalize(vec3(-.35,.75,.55)));totalEmissiveRadiance+=diffuseColor.rgb*(.12+.30*w*w);}'},
};
/* kind -> main colour, second colour, tassel */
const LAN = {'': ['#d90f14', '#ffc34a', '#e0161c'], gold: ['#f3a313', '#c81018', '#d9161c'], pink: ['#ff4f95', '#ffe0a0', '#ff6fa8'], white: ['#f4ead8', '#d9a03a', '#f3e6cf'], green: ['#0f9a58', '#ffcf5c', '#12a862'], blue: ['#1f56e0', '#ffd27a', '#2f6bff']};
const PAPER = {'': [['#ff3d6e', '#ffd23f'], ['#ff8a12', '#ff3d6e'], ['#18b7a8', '#ffd23f']], gold: [['#ffb01f', '#ff7a1a'], ['#ffc94a', '#ff7a1a'], ['#ff9a1a', '#ffd23f']], white: [['#fff0d6', '#ffffff'], ['#fff6e6', '#ffe0a0'], ['#ffeccc', '#ffffff']], red: [['#f0222c', '#ffc23a'], ['#ff3b2e', '#ffd45c'], ['#d9162a', '#ffc23a']], blue: [['#2b7bff', '#ffffff'], ['#19b4ff', '#ffe05c'], ['#5a5cff', '#ffffff']]};
const LOTUS = {'': ['#fff4f2', '#ff5f9e'], white: ['#f4f1e4', '#ffffff'], pink: ['#ff9cc4', '#e81f74'], gold: ['#ffd98a', '#ffb02a'], blue: ['#dfe9ff', '#5f6dff']};
const lan = c => LAN[c.kind] || LAN[''], pap = (c, i) => (PAPER[c.kind] || PAPER[''])[i], lot = c => LOTUS[c.kind] || LOTUS[''], lit = () => ({uLit: {value: 1}});
const ADD = {transparent: true, depthWrite: false, blending: THREE.AdditiveBlending};
/* soft light round a flame: always faces the camera */
const halo = c => new THREE.ShaderMaterial({...ADD, uniforms: {uC: {value: col(c)}, uB: {value: 1}}, vertexShader: 'varying vec2 vQ;void main(){vQ=uv*2.-1.;vec4 a=modelViewMatrix*vec4(0.,0.,0.,1.);a.xy+=position.xy*length(modelViewMatrix[0].xyz);a.z+=.02;gl_Position=projectionMatrix*a;}', fragmentShader: 'uniform vec3 uC;uniform float uB;varying vec2 vQ;void main(){float r=length(vQ),e=max(0.,1.-r);gl_FragColor=vec4(uC*(pow(e,2.2)*.34+exp(-r*r*26.)*.55)*uB,1.);}'});
/* rings that run over still water. Whole rings per loop, so it closes */
const water = c => new THREE.ShaderMaterial({...ADD, side: THREE.DoubleSide, uniforms: {uP: {value: 0}, uN: {value: 3}, uC: {value: col(c)}, uB: {value: 1}}, vertexShader: 'varying vec2 vQ;void main(){vQ=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'uniform float uP,uN,uB;uniform vec3 uC;varying vec2 vQ;void main(){float r=length(vQ),a=atan(vQ.y,vQ.x),q=r*4.2+.05*sin(a*3.)+.03*sin(a*7.+2.),w=fract(q-uP*uN),l=exp(-pow((w-.5)*9.,2.))+.35*exp(-pow((w-.72)*12.,2.));float s=.35+.65*pow(.5+.5*sin(a-1.57),1.5),e=smoothstep(1.,.55,r)*smoothstep(.16,.34,r);gl_FragColor=vec4((mix(uC,vec3(.55,.75,1.),.45)*l*.50+uC*.035)*s*e*uB,1.);}'});
export const festSurf = mk => {
  const S = {
    FSilk: c => TWO_U(mk({color: lan(c)[0], metalness: 0, roughness: .55, sheen: 1, sheenColor: col(lan(c)[0]).lerp(col('#ffffff'), .5), sheenRoughness: .4, side: THREE.DoubleSide}, 'fsilk'), lan(c)[1], lit()),
    FGold: () => TWO_U(mk({color: '#f0aa30', metalness: 1, roughness: .16, envMapIntensity: 1.7}, 'kchr'), '#f0aa30'),
    FThread: c => mk({color: lan(c)[2], metalness: 0, roughness: .6, sheen: 1, sheenColor: '#ffffff', sheenRoughness: .4, emissive: lan(c)[2], emissiveIntensity: .22}),
    FFlower: () => mk({color: '#ffe9a8', metalness: 0, roughness: .5, emissive: '#ffcf6a', emissiveIntensity: .45}),
    FWood: () => mk({color: '#d8a35a', metalness: 0, roughness: .46, clearcoat: .4, clearcoatRoughness: .3, emissive: '#6b4316', emissiveIntensity: .45}, 'bark', .5),
    FPetal: c => TWO_U(mk({color: lot(c)[0], metalness: 0, roughness: .46, sheen: 1, sheenColor: '#ffffff', sheenRoughness: .4, side: THREE.DoubleSide, envMapIntensity: .7}, 'fpetal'), lot(c)[1], lit()),
    FStamen: () => mk({color: '#ffc93a', metalness: 0, roughness: .5, emissive: '#d98a08', emissiveIntensity: .6}),
    FSeed: () => mk({color: '#c9c23a', metalness: 0, roughness: .6, emissive: '#6b6a10', emissiveIntensity: .6}),
    FWax: () => TWO_U(mk({color: '#fff3dc', metalness: 0, roughness: .38, clearcoat: .4, clearcoatRoughness: .3}, 'fwax'), '#ffffff', lit()),
    FFire: () => { const m = mk({color: '#000000', metalness: 0, roughness: 1, vertexColors: false}, 'ffire'), U = m.userData.two = lit(), old = m.onBeforeCompile; m.onBeforeCompile = function (q, g) { old.call(this, q, g); Object.assign(q.uniforms, U); }; return m; },
    FHalo: () => halo('#ff9a3c'),
    FWater: c => water(c.c2),
    FLeaf: () => TWO_U(mk({color: '#1f7a3e', metalness: 0, roughness: .42, clearcoat: .35, clearcoatRoughness: .3, side: THREE.DoubleSide}, 'fleaf'), '#8fd07a'),
  };
  for (let i = 0; i < 3; i++) { S['FPaper' + i] = c => TWO_U(mk({color: pap(c, i)[0], metalness: 0, roughness: .6, side: THREE.DoubleSide}, 'fpaper'), pap(c, i)[1], lit()); S['FFringe' + i] = c => mk({color: pap(c, i)[1], metalness: 0, roughness: .55, side: THREE.DoubleSide, emissive: pap(c, i)[1], emissiveIntensity: .30}); }
  return S;
};

/* ---------------------------------------------------------------- the models */
const kinds = P => Object.keys(P).map(k => [k, {'': 'Standard', gold: 'Gold', pink: 'Pink', white: 'White', green: 'Green', blue: 'Blue', red: 'Red'}[k]]), HOW = [['', 'Two'], ['3', 'Three'], ['1', 'One']];
export const FEST_LIB = {
  lantern: {x: 1, free: 1, n: 'Red Lanterns', d: 'Silk lanterns with gold flowers hang on both sides of the name and swing softly. For Chinese New Year.', c1: '#d90f14', c2: '#ff8a2a', o: ['spin', 'glow'], hits: 1, sp: 'Swing', opts: [['kind', 'Colour', [['', 'Red and gold'], ...kinds(LAN).slice(1)]], ['num', 'How many', HOW]], spot: L => ({z: -.10, s: clamp(L.h * 2.0, 1.1, 2.5), follow: false})},
  starlamp: {x: 1, free: 1, n: 'Star Lanterns', d: 'The paper stars that hang in front of Cambodian homes at Khmer New Year. They glow, turn a little and their fringes move.', c1: '#ff3d6e', c2: '#ffb04a', o: ['spin', 'glow'], hits: 1, sp: 'Swing', opts: [['kind', 'Colour', [['', 'Three colours'], ...kinds(PAPER).slice(1)]], ['num', 'How many', HOW]], spot: L => ({z: -.10, s: clamp(L.h * 2.0, 1.1, 2.5), follow: false})},
  lotus: {x: 1, free: 1, n: 'Lotus Candle', d: 'A candle in a lotus that floats on still water under the name. Calm and respectful, for Pchum Ben, Meak Bochea or the Water Festival.', c1: '#fff4f2', c2: '#ff9a3c', o: ['spin', 'glow'], sp: 'Floating', opts: [['kind', 'Colour', [['', 'White and pink'], ...kinds(LOTUS).slice(1)]], ['num', 'How many', [['', 'One'], ['3', 'Three']]]], togs: [['fire', 'Candle is lit'], ['rings', 'Rings on the water']], def: {fire: true, rings: true}, spot: L => { const s = clamp(Math.max(L.h * 1.3, L.w * .42), .9, 1.7); return {y: -L.h / 2 - s * .42, z: L.d / 2 + .05, rx: 14, s, follow: false}; }},
};
/* copies of the whole lamp. Every copy can have its own surface names, so each star has its own colour */
function copies(m, n, names) {
  const src = Object.keys(m.nodes).filter(k => m.nodes[k].children.length), out = [];
  for (let i = 0; i < n; i++) { const g = new THREE.Group(), N = {}; g.name = 'lamp' + (i + 1); for (const k of src) { const a = m.nodes[k]; let q = a; if (i) { q = new THREE.Group(); q.name = k + (i + 1); q.position.copy(a.position); for (const o of a.children) { const c = new THREE.Mesh(o.geometry, o.material); c.userData.surf = o.userData.surf0 || o.userData.surf; c.name = o.name; q.add(c); } } N[k] = q; q.userData.home = a.position.clone(); g.add(q); if (names) for (const o of q.children) if (names[o.userData.surf0 || o.userData.surf]) { o.userData.surf0 = o.userData.surf; o.userData.surf = names[o.userData.surf] + i; } } m.root.add(g); out.push({g, N}); }
  return out;
}
/* where the lamps hang: beside the name, close to it, the third one above it */
function hang(m, e) {
  const W = e.dim.w / 2 / e.k, T = e.dim.h / 2 / e.k, num = e.it.num || '';
  return [[num === '1' ? 0 : -W - .28, num === '1' ? T + .72 : .10, -.38, .96], [W + .28, -.06, -.38, .96], [0, T + .58, -.38, .80]].map(([x, y, z, s], i) => ({x, y, z, s, on: num === '3' || (num === '1' ? i === 0 : i < 2)}));
}
const hangSetup = names => m => {
  const L = m.special.lamps = copies(m, 3, names); m.box = new THREE.Box3(V3(-.5, -.64, -.5), V3(.5, .63, .5));
  m.reach = e => { const b = new THREE.Box3(), W = e.dim.w / 2 / e.k, H = e.dim.h / 2 / e.k; b.union(new THREE.Box3(V3(-W, -H, -.2), V3(W, H, .2))); for (const q of hang(m, e)) if (q.on) b.union(new THREE.Box3(V3(q.x - .50 * q.s, q.y - .66 * q.s, -.4), V3(q.x + .50 * q.s, q.y + .74 * q.s, .4))); return b; };
};
/* a pendulum on a long string. All waves are whole numbers per loop */
function swing(m, p, e, star) {
  const n = Math.max(1, e.cyc(2 * e.it.speed2)), L = m.special.lamps, P = hang(m, e), w = TAU * n * p, G = e.it.glow ?? 1, LEN = 2.3;
  L.forEach((u, i) => {
    const q = P[i]; u.g.visible = q.on; if (!q.on) return; const h = [0, 1.9, 4.1][i], a = .055 * Math.sin(w + h) + .016 * Math.sin(2 * w + h * 2), tw = star ? .42 * Math.sin(w + h + .6) : .30 * Math.sin(w + h), cy = .62;
    /* q.x, q.y is the middle of the lamp; the string turns round its upper end */
    u.g.scale.setScalar(q.s); u.g.rotation.set(.03 * Math.sin(w + h + 1), 0, a); u.g.position.set(q.x + Math.sin(a) * LEN * q.s, q.y + (cy + (1 - Math.cos(a)) * LEN) * q.s, q.z); u.N.lan.rotation.set(0, tw, 0);
    for (const k in u.N) { const o = u.N[k]; if (k === 'cord') o.scale.y = 4; if (/^tail/.test(k)) { const d = .9 + .25 * (+k[4] || 0); o.position.copy(o.userData.home).applyAxisAngle(va.set(0, 1, 0), tw); o.rotation.set(.05 * Math.sin(2 * w + h + 1), star ? tw : .5 * Math.sin(w + h - .5), -a * 1.3 + .07 * Math.sin(2 * w + h - d)); } }
    const fl = .93 + .05 * Math.sin(7 * w + h) * Math.sin(3 * w) + .05 * Math.sin(11 * w + h * 3) + .25 * e.kick, B = G * fl; for (const o of u.N.lan.children) { const t = o.material.userData.two; if (t && t.uLit) t.uLit.value = B; }
    C0.set(star ? pap({kind: e.it.kind || ''}, i)[0] : lan({kind: e.it.kind || ''})[0]).lerp(col('#ff9a3c'), .45); e.hit.light(va.set(q.x, q.y, q.z + .15).clone(), C0.clone(), .95, .55 * B);
  });
}
export const FEST_SETUP = {
  lantern: hangSetup(), starlamp: hangSetup({FPaper: 'FPaper', FFringe: 'FFringe'}),
  lotus(m) {
    const P = []; for (let i = 0; i <= 26; i++) { const t = i / 26, r = .0230 * Math.pow(Math.sin(Math.PI * Math.pow(t, .62)), .9) * (1 - .25 * t); P.push(new THREE.Vector2(Math.max(0, r), t * .115)); }
    const fire = new THREE.LatheGeometry(P, 24), pl = new THREE.PlaneGeometry(2, 2), wt = new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2); m.own.push(fire, pl, wt);
    const add = (g, s, n) => { const o = new THREE.Mesh(g, new THREE.MeshBasicMaterial()); o.userData.surf = s; o.name = n + ' ' + s; const q = m.nodes[n] = new THREE.Group(); q.name = n; q.add(o); m.root.add(q); return q; };
    add(fire, 'FFire', 'flame').position.set(0, .408, 0); add(pl, 'FHalo', 'shine').position.set(0, .455, 0); const w = add(wt, 'FWater', 'water'); w.scale.setScalar(1.25); w.children[0].renderOrder = -1;
    m.special.lamps = copies(m, 3); m.box = new THREE.Box3(V3(-.65, -.06, -.65), V3(.65, .55, .65));
    m.reach = e => e.it.num === '3' ? new THREE.Box3(V3(-1.45, -.06, -.7), V3(1.45, .55, .7)) : m.box.clone();
  },
};
export const FEST_ACT = {
  lantern: (m, p, e) => swing(m, p, e, false), starlamp: (m, p, e) => swing(m, p, e, true),
  lotus(m, p, e) {
    const n = Math.max(1, e.cyc(1 * e.it.speed2)), w = TAU * n * p, G = e.it.glow ?? 1, three = e.it.num === '3', AT = [[0, 0, 1, 0], [-1.02, -.18, .58, 1.3], [1.02, -.10, .58, 2.6]], W = m.mats.FWater && m.mats.FWater.uniforms; if (W) { W.uP.value = p; W.uN.value = 2 * n; W.uB.value = .35 + .65 * G; } let sum = 0;
    m.special.lamps.forEach((u, i) => {
      const [x, z, s, h] = AT[i], N = u.N; u.g.visible = !i || three; if (!u.g.visible) return; const b = .016 * Math.sin(w + h) + .006 * Math.sin(3 * w + h); u.g.position.set(x, b, z); u.g.scale.setScalar(s); u.g.rotation.set(.022 * Math.sin(w + h + 1), h + .10 * Math.sin(w + h), .026 * Math.sin(2 * w + h));
      ['p0', 'p1', 'p2', 'p3'].forEach((k, j) => { if (N[k]) { const o = .5 + .5 * Math.sin(w + h - j * .5); N[k].scale.set(1 + .025 * o, 1 - .03 * o, 1 + .025 * o); } });
      const on = e.it.fire !== false, fl = 1 + .10 * Math.sin(13 * w + h) * Math.sin(5 * w + 1) + .07 * Math.sin(29 * w + h * 2) + .05 * Math.sin(47 * w); sum += on ? fl : 0;
      if (N.flame) { N.flame.visible = N.shine.visible = on; N.flame.scale.set(1.15 - .12 * fl, .95 * fl + .05, 1.15 - .12 * fl); N.flame.rotation.set(.05 * Math.sin(9 * w + h), 0, .07 * Math.sin(7 * w + h) + .04 * Math.sin(17 * w)); N.shine.scale.setScalar(.34 * (.85 + .15 * fl)); N.water.visible = e.it.rings !== false; N.water.rotation.set(-.022 * Math.sin(w + h + 1), 0, 0); }
      if (on) e.hit.light(va.set(x, .52 * s, z + .1).clone(), C0.set(e.it.c2 || '#ff9a3c').clone(), 1.05, .75 * s * fl * G);
    });
    const on = e.it.fire !== false, q = three ? sum / 3 : sum; for (const k of ['FPetal', 'FWax', 'FFire']) { const t = m.mats[k] && m.mats[k].userData.two; if (t) t.uLit.value = on ? q * G : 0; } const H = m.mats.FHalo && m.mats.FHalo.uniforms; if (H) H.uB.value = q * G;
  },
};
export const FEST_GROUP = ['lantern', 'starlamp', 'lotus'];

/* ---------------------------------------------------------------- round the name */
export const FEST_AURA_GROUP = ['Festivals', [['crackers', 'Firecrackers'], ['jasmine', 'Jasmine Garland'], ['lights', 'Festival Lights']]];
export const FEST_AURA_TEXT = {crackers: 'A string of red firecrackers winds round the name. Sparks run along it and it pops. For Chinese New Year.', jasmine: 'A garland of white jasmine with roses and a tassel, as given at Khmer New Year.', lights: 'A string of coloured lamps, like the lit boats of the Water Festival. Good for Christmas too.'};
export function festCoils(K) {
  const {wrapPath, place, size, glints, detail, sparks, rnd} = K, F0 = () => ({p: V3(), t: V3(), n: V3(), b: V3()});
  const cord = (P, r, m) => new THREE.Mesh(new THREE.TubeGeometry(new (class extends THREE.Curve { getPoint(t, o = V3()) { const f = F0(); P.at(t % 1, f); return o.copy(f.p); } })(), 300, r, 8, true), m);
  const lathe = (L, n) => new THREE.LatheGeometry(L.map(q => new THREE.Vector2(q[0], q[1])), n);
  return {
    crackers(c, a) {
      /* pairs of paper tubes, woven on a cord like the real strings; the ends are gold */
      const s = c.S * size(a, .7, .8), r = .0165 * s, l = .098 * s, m = l * .62 + .03, P = wrapPath(c, m, 0, c.H * .08, 1.1), g = new THREE.Group(), R = rnd(88), red = col(c.glowSet ? c.glow('#e0121a') : '#e0121a'), step = r * 1.72, n0 = Math.max(24, Math.round(P.len / step)), SH = Math.max(3, Math.round(n0 / 30)), n = SH * Math.round(n0 / SH), N = n * 2;   /* the string moves SH pairs in one loop, and its pattern repeats every SH pairs, so the loop closes */
      const tube = lathe([[r, 0], [r, l * .30], [r * 1.02, l * .5], [r, l * .7], [r, l]], 14), cap = lathe([[r * .30, -.004 * s], [r * 1.09, -.004 * s], [r * 1.09, l * .11], [r * .99, l * .115]], 14), top = lathe([[r * .99, l * .885], [r * 1.09, l * .89], [r * 1.09, l * 1.004], [r * .80, l * 1.02], [r * .22, l * .985], [0, l * .985]], 14), fuse = new THREE.CylinderGeometry(r * .10, r * .10, l * .22, 5).translate(0, l * 1.08, 0);
      const paper = detail(new THREE.MeshPhysicalMaterial({color: '#ffffff', metalness: .05, roughness: .42, clearcoat: .35, clearcoatRoughness: .3, emissive: red.clone(), emissiveIntensity: .20}), 'leather', 3), gold = c.metalId === 'auto' ? new THREE.MeshPhysicalMaterial({color: '#ffc65c', metalness: 1, roughness: .18, envMapIntensity: 1.6, emissive: '#b06a10', emissiveIntensity: .25}) : c.metal('gold', .14), grey = new THREE.MeshStandardMaterial({color: '#d9c7a0', roughness: .8});
      const I = [[tube, paper], [cap, gold], [top, gold], [fuse, grey]].map(([q, mt]) => { const o = new THREE.InstancedMesh(q, mt, N); o.frustumCulled = false; g.add(o); return o; }), tc = new THREE.Color(), J0 = Array.from({length: SH * 2}, () => [R(), R(), R()]), J = Array.from({length: N}, (_, i) => J0[i % (SH * 2)]); J.forEach((q, i) => I[0].setColorAt(i, tc.copy(red).multiplyScalar(.82 + .36 * q[0]))); g.add(cord(P, r * .42, new THREE.MeshStandardMaterial({color: '#b0101a', roughness: .7})));
      const NS = 3, SP = Array.from({length: NS}, (_, i) => sparks(60, 61 + i * 7, '#ffbf5a', {g: 1.5, up: .25, s: .0085, r: .95})), GL = glints(NS * 2, '#ffd08a'); SP.forEach(q => g.add(q.mesh)); g.add(GL.mesh); const F = F0(), Y = V3(), X = V3(), Z = V3(), pt = V3(); let on = 1;
      const put = (q, p, D) => { const sh = q * 2, run = NS * Math.max(1, Math.round((D || 10) * .9 / NS)); for (let i = 0; i < N; i++) { const k = i >> 1, sd = i & 1 ? 1 : -1, u = fract((k + sh) / n); P.at(u, F); const e = k < on * n ? 1 : 1e-5, j = J[i]; Y.copy(F.n).multiplyScalar(.78).addScaledVector(F.b, sd * (.80 + .12 * (j[0] - .5))).addScaledVector(F.t, -.50 + .30 * (j[1] - .5)); Y.addScaledVector(F.t, .05 * Math.sin(TAU * (3 * p + u * 5))).normalize(); X.crossVectors(Y, F.t).normalize(); Z.crossVectors(X, Y); pt.copy(F.p).addScaledVector(Y, r * .3); for (const o of I) place(o, i, pt, X, Y, Z, e * (.94 + .12 * j[2])); } for (const o of I) { o.instanceMatrix.needsUpdate = true; o.boundingSphere = null; }
        /* pops: each one at its own place, in step with the loop */
        for (let i = 0; i < NS; i++) { const x = fract(p * run / NS + i / NS + .15) * NS * (D || 10) / run, no = Math.floor(p * run / NS + i / NS + .15) % Math.max(1, Math.round(run / NS)), at = fract(no * .618 + i * .37 + .13); P.at(at, F); pt.copy(F.p).addScaledVector(F.n, l * .8); SP[i].draw(pt, on > .99 ? x : -1, 1); const f = Math.exp(-x * 11); GL.put(i * 2, pt, .42 * s, f * 1.2, i + no); GL.put(i * 2 + 1, pt, .13 * s, f * 1.6, 1.1 + i); put.L[i] = {p: pt.clone(), f}; } GL.done(); }; put.L = [];
      put(0, 0, 10); return {o: g, draw: k => { on = k; }, update: (p, k, D, hit) => { put(Math.round(k) * p * SH * .5, p, D); if (hit && on > .99) for (const q of put.L) if (q.f > .03) { hit.light(q.p, col('#ffae4a'), .8, 1.1 * q.f); hit.push(0, .012 * q.f, 0); } }, still: 1, ext: [c.W / 2 + m * 2.3, c.H / 2 + m * 2.2]};
    },
    jasmine(c, a) {
      /* closed jasmine buds set round a thread, tip outwards, in tight spirals; roses in between and a tassel in front */
      const s = c.S * size(a, .7, .8), R0 = .021 * s, l = .052 * s, m = R0 + l * .72 + .03, P = wrapPath(c, m, 0, c.H * .10, 1.1), g = new THREE.Group(), R = rnd(14), ring = 9, row = .0150 * s, seg = Math.max(4, Math.round(P.len / (.62 * s))), gap = 2 * Math.max(3, Math.round(P.len / row / seg / 2)), rows = gap * seg, twist = TAU / ring * Math.max(1, Math.round(gap * .11 * ring / TAU)) / gap;
      const bud = lathe([[0, -.02], [.12, 0], [.13, .22], [.17, .40], [.235, .60], [.21, .80], [.11, .95], [.0, 1]], 7).scale(l, l, l), bc = []; for (let i = 0; i < bud.attributes.position.count; i++) { const y = bud.attributes.position.getY(i) / l, q = C0.set('#a9c96a').lerp(col('#fffdf4'), sstep(.10, .42, y)); bc.push(q.r, q.g, q.b); } bud.setAttribute('color', new THREE.Float32BufferAttribute(bc, 3));
      const wm = new THREE.MeshPhysicalMaterial({color: '#ffffff', vertexColors: true, metalness: 0, roughness: .45, sheen: 1, sheenColor: '#ffffff', sheenRoughness: .4, emissive: '#fff3d8', emissiveIntensity: .20, envMapIntensity: .8}); wm.name = 'Jasmine';
      const isRose = i => i % gap < 3, im = new THREE.InstancedMesh(bud, wm, rows * ring); im.frustumCulled = false; g.add(im);
      /* a rose: petals in four turns that open from the middle */
      const petal = (w, h) => { const q = new THREE.PlaneGeometry(1, 1, 6, 5), A = q.attributes.position; for (let i = 0; i < A.count; i++) { const x = A.getX(i) * 2, y = A.getY(i) + .5, b = w * Math.sqrt(Math.max(0, 1 - Math.pow(Math.max(0, y - .45) / .58, 2))) * (.45 + .55 * sstep(0, .4, y)); A.setXYZ(i, x * b * .5, y * h, .16 * h * x * x - .30 * h * y * y * y); } q.computeVertexNormals(); return q; }, leafs = []; for (let k = 0; k < 4; k++) for (let i = 0, N = [3, 4, 5, 6][k]; i < N; i++) { const q = petal(.46 + .17 * k, .55 + .05 * k); q.rotateX(.12 + .26 * k).translate(0, -.02 * k, -.03 - .055 * k).rotateY(TAU * (i / N + k * .21)); leafs.push(q); }
      const J = { p: [], n: [], x: [] }; for (const q of leafs) { const b = J.p.length / 3; J.p.push(...q.attributes.position.array); J.n.push(...q.attributes.normal.array); for (const v of q.index.array) J.x.push(v + b); } const rg = new THREE.BufferGeometry(); rg.setAttribute('position', new THREE.Float32BufferAttribute(J.p, 3)); rg.setAttribute('normal', new THREE.Float32BufferAttribute(J.n, 3)); rg.setIndex(J.x); rg.scale(R0 * 2.5, R0 * 2.5, R0 * 2.5);
      const rc = c.glowSet ? c.glow('#e3174f') : '#e3174f', rm = detail(new THREE.MeshPhysicalMaterial({color: rc, metalness: 0, roughness: .5, sheen: 1, sheenColor: col(rc).lerp(col('#ffffff'), .5), side: THREE.DoubleSide, emissive: rc, emissiveIntensity: .20}), 'petal', 4), nr = seg * 6, ir = new THREE.InstancedMesh(rg, rm, nr); ir.frustumCulled = false; g.add(ir); g.add(cord(P, R0 * .95, new THREE.MeshStandardMaterial({color: '#dfe3b8', roughness: .9})));
      /* the tassel: strings of buds under a rose */
      const TS = 5, TB = 9, ts = new THREE.InstancedMesh(bud, wm, TS * TB), tr = new THREE.InstancedMesh(rg, rm, TS + 3); ts.frustumCulled = tr.frustumCulled = false; g.add(ts, tr); let fu = 0, best = -1e9; const F = F0(); for (let i = 0; i < 240; i++) { P.at(i / 240, F); const v = F.p.z * 2 - F.p.y * 1.4 - Math.abs(F.p.x) * .9; if (v > best) { best = v; fu = i / 240; } }
      const X = V3(), Y = V3(), Z = V3(), q = V3(), U = V3(0, 1, 0), D2 = V3(); let on = 1;
      const put = (sh, p) => { let k = 0, r1 = 0; for (let i = 0; i < rows; i++) { const u = fract((i + sh * gap) / rows); P.at(u, F); const rose = isRose(i), e = i < on * rows ? 1 : 1e-5, w = .10 * Math.sin(TAU * (2 * p + u * 4)); for (let j = 0; j < ring; j++) { const an = TAU * (j + (i % 2) * .5) / ring + i * twist; Y.copy(F.n).multiplyScalar(Math.cos(an)).addScaledVector(F.b, Math.sin(an)); q.copy(F.p).addScaledVector(Y, R0 * .55); Y.addScaledVector(F.t, .55 + w).normalize(); X.crossVectors(Y, F.t).normalize(); Z.crossVectors(X, Y); place(im, k++, q, X, Y, Z, rose ? 1e-5 : e * (.92 + .16 * fract(Math.sin(i % gap * 12.9 + (j + Math.round(Math.floor(i / gap) * gap * twist * ring / TAU)) % ring * 78.2) * 43758.5))); }
          if (i % gap === 1 && r1 < nr) for (let j = 0; j < 6 && r1 < nr; j++) { const an = TAU * j / 6 + i % gap; Y.copy(F.n).multiplyScalar(Math.cos(an)).addScaledVector(F.b, Math.sin(an)); q.copy(F.p).addScaledVector(Y, R0 * .9); X.crossVectors(Y, F.t).normalize(); Z.crossVectors(X, Y); place(ir, r1++, q, X, Y, Z, e); } }
        for (; r1 < nr; r1++) place(ir, r1, F.p, F.t, F.n, F.b, 1e-5);
        P.at(fu, F); const e = on > .97 ? 1 : 1e-5; k = 0; let r2 = 0; for (let j = 0; j < TS; j++) { const an = TAU * j / TS, sw = .16 * Math.sin(TAU * 2 * p + .3 * j) + .05 * Math.sin(TAU * 5 * p + j); D2.set(.20 * Math.cos(an) + sw, -1, .16 * Math.sin(an) + .05).normalize(); for (let b = 0; b < TB; b++) { q.copy(F.p).addScaledVector(D2, R0 * 1.2 + b * l * .78); q.x += sw * .05 * b * b * l; Y.copy(D2).negate(); X.crossVectors(Y, Z.set(0, 0, 1)).normalize(); Z.crossVectors(X, Y); place(ts, k++, q, X, Y, Z, e * 1.05); } q.addScaledVector(D2, l * .22); place(tr, r2++, q, X, Y.negate(), Z, e * .70); } for (let j = 0; j < 3; j++) { const an = TAU * j / 3; Y.set(Math.cos(an) * .8, -.15, .7 + .4 * Math.sin(an)).normalize(); q.copy(F.p).addScaledVector(Y, R0 * .9); X.crossVectors(Y, U).normalize(); Z.crossVectors(X, Y); place(tr, r2++, q, X, Y, Z, e * 1.15); }
        for (const o of [im, ir, ts, tr]) { o.instanceMatrix.needsUpdate = true; o.boundingSphere = null; } };
      put(0, 0); return {o: g, draw: k => { on = k; }, update: (p, k) => put(Math.round(k) * p, p), still: 1, ext: [c.W / 2 + m * 2.2, c.H / 2 + m * 1.6 + l * TB * .8]};
    },
    lights(c, a) {
      const s = c.S * size(a, .7, .8), r = .030 * s, m = r * 2.6 + .03, P = wrapPath(c, m, clamp(Math.round(c.W / c.H * .8), 2, 5), c.H * .06, 1.2), g = new THREE.Group(), own = c.glowSet ? c.glow('#ffb02a') : '', cs = own ? [0, .06, -.06].map(h => '#' + col(own).offsetHSL(h, 0, .03).getHexString()) : ['#ffb02a', '#ff2f5e', '#27d17a', '#2b8cff', '#ff5fd0'], pitch = .150 * s, two = cs.length * 2, n = two * Math.max(2, Math.round(P.len / pitch / two));
      const bulb = lathe([[0, 1.55], [.30, 1.50], [.62, 1.28], [.88, .92], [1, .50], [.96, .10], [.74, -.30], [.46, -.52]], 18).scale(r, r, r), sock = lathe([[.30, -.52], [.52, -.52], [.55, -.60], [.55, -1.15], [.40, -1.25], [0, -1.25]].reverse(), 14).scale(r, r, r);
      const lm = new THREE.ShaderMaterial({uniforms: {uP: {value: 0}, uK: {value: 1}, uB: {value: 1}}, vertexShader: 'attribute float aI;varying vec3 vN,vV,vC;varying float vI;void main(){vI=aI;vC=instanceColor;vec4 q=modelViewMatrix*instanceMatrix*vec4(position,1.);vN=normalMatrix*mat3(instanceMatrix)*normal;vV=-q.xyz;gl_Position=projectionMatrix*q;}', fragmentShader: `uniform float uP,uK,uB;varying vec3 vN,vV,vC;varying float vI;void main(){float d=clamp(dot(normalize(vN),normalize(vV)),0.,1.),w=.5+.5*cos(6.28318*(uP*uK-vI)),e=.38+.90*w*w;vec3 R=reflect(-normalize(vV),normalize(vN));float h=pow(max(0.,dot(R,normalize(vec3(-.4,.7,.6)))),40.);vec3 c=mix(vC*.55,mix(vC,vec3(1.,.96,.86),.62),smoothstep(.45,1.,d));gl_FragColor=vec4(c*(.35+1.35*e)*uB+vec3(h)*.8,1.);}`}); lm.name = 'Festival lamps';
      const ib = new THREE.InstancedMesh(bulb, lm, n), is = new THREE.InstancedMesh(sock, c.metalId === 'auto' ? new THREE.MeshPhysicalMaterial({color: '#15301f', roughness: .4, clearcoat: .6}) : c.metal('gold', .16), n), ph = new Float32Array(n); for (let i = 0; i < n; i++) { ib.setColorAt(i, col(cs[i % cs.length])); ph[i] = (i % cs.length) / cs.length; } bulb.setAttribute('aI', new THREE.InstancedBufferAttribute(ph, 1)); ib.userData.lamps = cs; ib.frustumCulled = is.frustumCulled = false; g.add(ib, is, cord(P, r * .22, new THREE.MeshStandardMaterial({color: '#0f2418', roughness: .6, metalness: .1})));
      const GS = cs.map(q => { const o = glints(Math.ceil(n / cs.length), q); g.add(o.mesh); return o; }), F = F0(), X = V3(), Y = V3(), Z = V3(), q = V3(); let on = 1;
      const put = (sh, p, K) => { for (let i = 0; i < n; i++) { const u = fract((i + sh * cs.length) / n); P.at(u, F); const e = i < on * n ? 1 : 1e-5; Y.copy(F.n).multiplyScalar(.75); Y.y += (i % 2 ? .55 : -.55) * .6 + .10 * Math.sin(TAU * (2 * p + u * 6)); Y.addScaledVector(F.t, .25 * Math.sin(i % two * 2.4)).normalize(); X.crossVectors(Y, F.t).normalize(); Z.crossVectors(X, Y); q.copy(F.p).addScaledVector(Y, r * 1.2); place(ib, i, q, X, Y, Z, e); place(is, i, q, X, Y, Z, e); const w = .5 + .5 * Math.cos(TAU * (p * K - ph[i])), o = GS[i % cs.length]; q.addScaledVector(Y, r * .5); o.put(Math.floor(i / cs.length), q, r * 4.6, e > .5 ? .16 + .42 * w * w : 0, .4); } for (const o of GS) o.done(); ib.instanceMatrix.needsUpdate = is.instanceMatrix.needsUpdate = true; ib.boundingSphere = is.boundingSphere = null; };
      put(0, 0, 1); return {o: g, draw: k => { on = k; }, update: (p, k, D, hit) => { const K = Math.max(2, Math.round((D || 10) * .8)); lm.uniforms.uP.value = p; lm.uniforms.uK.value = K; put(Math.round(k) * p * 2, p, K); if (hit) for (let i = 0; i < 3; i++) { const u = (i + .5) / 3; P.at(u, F); hit.light(F.p.clone(), col(cs[Math.floor(p * K * cs.length + i) % cs.length]), .8, .28); } }, still: 1, ext: [c.W / 2 + m * 2.3, c.H / 2 + m * 2.1]};
    },
  };
}
