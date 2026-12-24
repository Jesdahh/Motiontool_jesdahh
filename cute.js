/* The cute Y2K set for Logo 3D: a DJ girl, a cyber kitty, a heart mirror ball, bows, candy and more. Everything here was made for this tool.
   models3d.js adds these to its library. The shapes are the m-….glb files next to this one. */
import * as THREE from 'three';

const TAU = Math.PI * 2, clamp = (v, a, b) => Math.min(b, Math.max(a, v)), lerp = (a, b, t) => a + (b - a) * t, fract = x => x - Math.floor(x), sstep = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const LENS = {pink: '#ff3f9a', violet: '#9a4bff', blue: '#3fb6ff', gold: '#ffab3d'};
const V3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), col = c => new THREE.Color(c), WHITE = new THREE.Color('#ffffff');
const canvasOf = (w, h, draw) => { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); return c; };
const picture = c => { const t = new THREE.CanvasTexture(c); t.anisotropy = 8; t.colorSpace = THREE.SRGBColorSpace; return t; };

/* ---------------------------------------------------------------- surfaces */
const TONES = {'': '#f3c1a5', fair: '#fbd9c8', tan: '#d99a72', deep: '#8a5638'}, HAIRS = {'': ['#ff4fa8', '#fff0fa'], blonde: ['#ffd873', '#ff7fc4'], black: ['#1b1620', '#ff4fa8'], lilac: ['#b592ff', '#fbe9ff'], blue: ['#7cc9ff', '#ffffff'], cherry: ['#c3133d', '#ff9fc4'], white: ['#f3eef6', '#ff7fc4']};
/* what the new surfaces do, in the same short language as the others in models3d.js */
export const CUTE_DETAIL = {
  /* smooth vinyl skin: light that spreads round the form, so the shadows stay warm and rosy */
  doll: {E: '{vec3 L1=normalize(vec3(-.35,.75,.55)),V0=normalize(vViewPosition);float a=dot(normal,L1),w=pow(.5+.5*a,1.5),f=pow(1.-clamp(dot(normal,V0),0.,1.),2.2);totalEmissiveRadiance+=diffuseColor.rgb*(vec3(.42,.35,.34)*w+vec3(.27,.20,.19)+vec3(.34,.10,.14)*f);}'},
  /* sweet, saturated plastic and lacquer: never black in the shade */
  candy: {E: '{vec3 V0=normalize(vViewPosition);float a=.5+.5*dot(normal,normalize(vec3(-.35,.75,.55))),f=pow(1.-clamp(dot(normal,V0),0.,1.),2.2);totalEmissiveRadiance+=diffuseColor.rgb*(.12+.22*a+.30*f);}'},
  lipgloss: {H: '(sin(d.x*240.+dn(d*30.)*2.)*.0008)', L: '.0010,.0045', E: '{vec3 V0=normalize(vViewPosition);float f=pow(1.-clamp(dot(normal,V0),0.,1.),1.8);totalEmissiveRadiance+=diffuseColor.rgb*(.34+.35*f);}'},
  /* dark chrome: a black sky, one hard white horizon and a grey ground, like the chrome of the year 2000 */
  darklens: {fn: 'float gl(vec3 d){float u=d.x*.80-d.y+.60;return smoothstep(.0,.006,u-.03)*smoothstep(.006,.0,u-.10)+.55*smoothstep(.0,.006,u-.125)*smoothstep(.006,.0,u-.145)+.8*smoothstep(.0,.006,u-.45)*smoothstep(.006,.0,u-.50);}', E: '{vec3 V0=normalize(vViewPosition),r=reflect(-V0,normalize(normal));float h=r.y+.18*r.x;vec3 k=mix(vec3(.012,.012,.020),vec3(.10,.11,.15),smoothstep(-.9,-.02,h));k=mix(k,vec3(.92,.95,1.),smoothstep(.02,.05,h)*(1.-smoothstep(.10,.34,h)));k+=vec3(.20,.22,.30)*smoothstep(.55,.95,h);totalEmissiveRadiance+=k*.62+vec3(.80,.86,1.)*gl(vDet+vec3(0.,.10,0.))*.20;}'},
  /* tinted glasses: the colour runs from dark at the top to light at the bottom, with two streaks of glare */
  lens: {fn: 'float gl(vec3 d){float u=d.x*.80-d.y*1.0+.60;return smoothstep(.0,.012,u-.02)*smoothstep(.012,.0,u-.10)+.6*smoothstep(.0,.010,u-.130)*smoothstep(.010,.0,u-.155)+.75*smoothstep(.0,.012,u-.44)*smoothstep(.012,.0,u-.50);}', C: 'float t=smoothstep(.20,.41,d.y);CO=mix(mix(mix(CO,vec3(1.,.80,.90),.42),CO,smoothstep(0.,.42,t)),CO*vec3(.40,.16,.72),smoothstep(.42,1.,t));', E: '{totalEmissiveRadiance+=diffuseColor.rgb*.62+vec3(1.,.93,.97)*gl(vDet+vec3(0.,.10,0.))*.42;}'},
  /* hair: fine strands and the bright ring of light that runs across them */
  hair: {VD: 'varying vec3 vUpV;', V: 'vUpV=(modelViewMatrix*vec4(0.,1.,0.,0.)).xyz;',
    fn: 'varying vec3 vUpV;float hs(vec3 d){float a=atan(d.x,d.z+.02)*21.+d.y*1.3+dn(d*5.)*1.4;return dn(vec3(a,d.y*1.6,3.))*.6+dn(vec3(a*2.7,d.y*2.4,9.))*.4;}',
    C: 'float h=hs(d),k=1.-smoothstep(.4,1.4,fwidth(atan(d.x,d.z)*21.)*2.);CO*=mix(1.,.74+.52*h,k);', R: 'RG=clamp(RG+(hs(d)-.5)*.16,.05,1.);',
    E: '{vec3 d=vDet,N=normalize(normal),V0=normalize(vViewPosition),U=normalize(vUpV);vec3 T=normalize(U-N*dot(U,N)+1e-4);float h=hs(d);T=normalize(T+N*(h-.5)*.55);vec3 L1=normalize(vec3(-.35,.8,.5)),L2=normalize(vec3(.75,.45,.35));float t1=dot(T,normalize(L1+V0)),t2=dot(T,normalize(L2+V0));float s1=pow(max(0.,1.-t1*t1),70.)*max(0.,dot(N,L1)*.7+.3),s2=pow(max(0.,1.-t2*t2),24.)*max(0.,dot(N,L2)*.7+.3);totalEmissiveRadiance+=(mix(diffuseColor.rgb,vec3(1.),.62)*s1*(.25+1.0*h)*.85+diffuseColor.rgb*s2*.22)*vColor.rgb;totalEmissiveRadiance+=diffuseColor.rgb*(.20+.16*max(0.,dot(N,L1)))*vColor.rgb;}'},
  get strandsHead() { const D = this.strands; return {...D, C: 'if(d.z>.0&&length(max(abs(d.xy-vec2(0.,.255))-vec2(.215,.050),0.))<.165)discard;' + D.C}; },
  get satinN() { const D = this.satin; return {...D, E: D.E.replace(')*vColor.rgb;}', ');}')}; }, get fluffN() { return this.fluff; },
  /* satin: wide soft bands of light that follow the folds */
  satin: {L: '.0006,.0026', H: '(sin(d.x*900.)*.00022+sin(d.y*900.)*.00022)', E: '{vec3 N=normalize(normal),V0=normalize(vViewPosition),H1=normalize(normalize(vec3(-.30,.80,.52))+V0),H2=normalize(normalize(vec3(.85,.25,.45))+V0);float a=max(0.,dot(N,H1)),b=max(0.,dot(N,H2)),f=pow(1.-clamp(dot(N,V0),0.,1.),2.5);vec3 lt=mix(diffuseColor.rgb,vec3(1.),.55);totalEmissiveRadiance+=(diffuseColor.rgb*(.24+.20*a)+lt*(pow(a,14.)*.42+pow(b,20.)*.22)+lt*f*.22)*vColor.rgb;}'},
  /* jelly sweets: light goes in on one side and comes out, brighter and more colourful, on the other */
  jelly: {R: 'RG=clamp(RG+dl(d*60.)*.03,0.,1.);', E: '{vec3 N=normalize(normal),V0=normalize(vViewPosition),L1=normalize(vec3(-.35,.75,.55));float nv=clamp(dot(N,V0),0.,1.),bk=pow(.5-.5*dot(N,L1),1.6),th=pow(1.-nv,1.5);vec3 c=diffuseColor.rgb,hot=mix(c,vec3(1.),.45)*(.4+c);totalEmissiveRadiance+=c*(.34+.30*nv)+hot*(bk*.62+th*.55)+vec3(1.)*smoothstep(.80,.86,dn(vDet*22.))*.05*nv;}'},
  swirl: {fn: 'uniform vec3 uTwo;', C: 'vec2 q=d.xy-vec2(0.,.631);float r=length(q),g=cos(atan(q.y,q.x)+r*24.2),w=fwidth(r*24.2)*1.2+.02;CO=mix(uTwo,CO,smoothstep(-w,w,g+.05));', E: '{vec3 V0=normalize(vViewPosition);float f=pow(1.-clamp(dot(normal,V0),0.,1.),2.);totalEmissiveRadiance+=diffuseColor.rgb*(.30+.45*f);}'},
  pole: {C: 'float g=sin(atan(d.x,d.z)*2.+d.y*26.);CO=mix(vec3(1.,.97,.99),CO,smoothstep(-.12,.12,g));', E: 'totalEmissiveRadiance+=diffuseColor.rgb*.28;'},
  /* small mirrors that flash when they turn into the light */
  flash: {E: '{vec3 N=normalize(normal),V0=normalize(vViewPosition);float g=0.;g+=pow(max(0.,dot(N,normalize(normalize(vec3(-.5,.7,.5))+V0))),160.);g+=pow(max(0.,dot(N,normalize(normalize(vec3(.8,.35,.5))+V0))),160.);g+=pow(max(0.,dot(N,normalize(normalize(vec3(.1,-.6,.8))+V0))),200.)*.7;g+=pow(max(0.,dot(N,normalize(normalize(vec3(-.9,-.1,.4))+V0))),200.)*.7;totalEmissiveRadiance+=vec3(1.,.90,.97)*g*2.4+diffuseColor.rgb*vec3(1.,.55,.85)*(.16+.26*max(0.,dot(N,normalize(vec3(-.3,.6,.7)))));}'},
  /* thin shiny nylon with small creases */
  nylon: {L: '.0020,.0090', H: 'df(d*vec3(15.,24.,15.))*.008', R: 'RG=clamp(RG+(df(d*8.)-.45)*.22,.08,1.);', E: '{float a=dot(normal,normalize(vec3(-.35,.75,.55)));totalEmissiveRadiance+=diffuseColor.rgb*.16*(.6+.4*a);}'},
  twill: {L: '.0020,.0090', H: 'df(d*11.)*.006', C: 'CO*=.94+.10*df(d*5.);', E: '{float a=dot(normal,normalize(vec3(-.35,.75,.55)));totalEmissiveRadiance+=diffuseColor.rgb*vec3(.30,.26,.32)*(.75+.25*a);}'},
  fluff: {L: '.0016,.0070', H: 'dn(d*70.)*.010', R: 'RG=1.;', C: 'CO*=.80;', E: '{totalEmissiveRadiance+=diffuseColor.rgb*.30;}'},
  /* real fur: many thin copies of the skin, one above the other; every strand gets thinner towards its tip */
  strands: {VD: 'uniform float uLen,uNum;varying float vSh;', V: 'vSh=(float(gl_InstanceID)+1.)/uNum;transformed+=normalize(normal)*uLen*vSh+vec3(0.,-.32,0.)*uLen*vSh*vSh;',
    fn: 'uniform float uDen;uniform vec4 uCut;varying float vSh;', C: 'if(uCut.w>0.&&d.z>0.&&d.y>uCut.y&&abs(d.x+.05*d.y*d.y)<uCut.z*(1.-pow(clamp((d.y+.05)/.92,0.,1.),1.35)))discard;vec3 q=d*uDen;q+=(vec3(dn(d*31.),dn(d*31.+7.),dn(d*31.+13.))-.5)*2.4*vSh;float h=dn(q)*.72+dn(q*2.1+5.)*.28;if(h<.30+.42*vSh)discard;CO*=mix(.60,1.10,vSh)*(.86+.28*dn(d*24.));',
    R: 'RG=1.;', E: '{vec3 V0=normalize(vViewPosition);float f=pow(1.-clamp(dot(normal,V0),0.,1.),1.5);totalEmissiveRadiance+=diffuseColor.rgb*(.22+.22*vSh+.40*f);}'},
};
/* fur strands: a mesh drawn many times, each time a little further out */
function shell(m) { const old = m.onBeforeCompile; m.onBeforeCompile = function (q, g) { old.call(this, q, g); Object.assign(q.uniforms, m.userData.fur || (m.userData.fur = {uLen: {value: .04}, uNum: {value: 14}, uDen: {value: 90}, uCut: {value: new THREE.Vector4()}})); }; m.userData.fur = {uLen: {value: .04}, uNum: {value: 14}, uDen: {value: 90}, uCut: {value: new THREE.Vector4()}}; return m; }
function addFur(o, surf, n = 14) { const q = new THREE.InstancedMesh(o.geometry, o.material, n), M = new THREE.Matrix4(); for (let i = 0; i < n; i++) q.setMatrixAt(i, M); q.userData.surf = surf; q.userData.noShade = true; q.frustumCulled = false; q.castShadow = false; q.position.copy(o.position); q.quaternion.copy(o.quaternion); q.scale.copy(o.scale); o.parent.add(q); return q; }
/* the soft contact shade that is stored in the shapes: how dark it may get on each surface, and with a warm tint on skin */
const SHADE = {Doll: [.90, .74, .74], Fluff: [.86, .84, .88], Fuzzy: [.85, .82, .86], Pants: [.74, .70, .78], Puffer: [.62, .56, .62], Hair: [.55, .50, .56], Streak: [.70, .66, .72], WhiteGloss: [.72, .68, .74], Lens: [1, 1, 1], Clip: [.8, .7, .7], Kit: [.72, .62, .72], SatinC: [.50, .42, .48], Jelly: [.80, .72, .76], Swirl: [.8, .74, .78], PadSoft: [.70, .60, .68], Stick: [.8, .74, .78]};
export function softShade(root) { root.traverse(o => { const f = o.isMesh && SHADE[o.userData.surf], c = f && o.geometry.attributes.color; if (!c || o.geometry.userData.soft) return; o.geometry.userData.soft = true; const n = c.count, A = new Float32Array(n * 3); for (let i = 0; i < n; i++) { const v = c.getX(i); for (let k = 0; k < 3; k++) A[i * 3 + k] = f[k] + (1 - f[k]) * v; } o.geometry.setAttribute('color', new THREE.BufferAttribute(A, 3)); }); }
/* mk(options, surface detail) makes a material */
export const cuteSurf = mk => ({
  Doll: c => mk({color: TONES[c.tone] || TONES[''], metalness: 0, roughness: .44, clearcoat: .22, clearcoatRoughness: .34, envMapIntensity: .9}, 'doll'),
  Lip: c => mk({color: c.c1, metalness: 0, roughness: .16, clearcoat: 1, clearcoatRoughness: .05, envMapIntensity: 1.2}, 'lipgloss'),
  SpecFrame: () => mk({color: '#8b90a0', metalness: 1, roughness: .06, envMapIntensity: 2.1}),
  Lens: c => !LENS[c.lens] ? mk({color: '#30333d', metalness: 1, roughness: .035, envMapIntensity: 2.1, clearcoat: 1, clearcoatRoughness: .02}, 'darklens') : mk({color: LENS[c.lens], metalness: .25, roughness: .05, clearcoat: 1, clearcoatRoughness: .02, envMapIntensity: 1.25, iridescence: .55, iridescenceIOR: 1.5}, 'lens'),
  Hair: c => mk({color: (HAIRS[c.hair] || HAIRS[''])[0], metalness: 0, roughness: .34, clearcoat: .45, clearcoatRoughness: .22, envMapIntensity: .85}, 'hair'),
  Streak: c => mk({color: (HAIRS[c.hair] || HAIRS[''])[1], metalness: 0, roughness: .34, clearcoat: .45, clearcoatRoughness: .22, envMapIntensity: .85}, 'hair'),
  Fuzzy: c => mk({color: col(c.c1).lerp(WHITE, .62), metalness: 0, roughness: 1, sheen: 1, sheenColor: '#ffffff', sheenRoughness: .4}, 'fluff'),
  Fluff: () => mk({color: '#fff4fa', metalness: 0, roughness: 1, sheen: 1, sheenColor: '#ffffff', sheenRoughness: .4}, 'fluff'),
  Puffer: c => mk({color: col(c.c1).lerp(WHITE, .10), metalness: .05, roughness: .27, clearcoat: .7, clearcoatRoughness: .16, sheen: .5, sheenColor: '#ffd6ec', sheenRoughness: .4, envMapIntensity: 1.15}, 'nylon'),
  Pants: () => mk({color: '#f7f1fa', metalness: 0, roughness: .72, sheen: .6, sheenColor: '#ffe3f4', sheenRoughness: .5}, 'twill'),
  SatinC: c => mk({color: c.c1, metalness: .08, roughness: .36, sheen: .7, sheenColor: col(c.c1).lerp(WHITE, .6), sheenRoughness: .35, envMapIntensity: .8}, 'satin'),
  SatinP: c => mk({color: col(c.c1).lerp(WHITE, .84), metalness: .05, roughness: .30, clearcoat: .6, clearcoatRoughness: .15, iridescence: .7, iridescenceIOR: 1.5}, 'satin'),
  ChromeC: c => mk({color: col(c.c1).lerp(WHITE, .32), metalness: 1, roughness: .06, envMapIntensity: 1.5}, 'chrome'),
  GlitterC: c => mk({color: col(c.c1).lerp(WHITE, .12), metalness: .75, roughness: .16, envMapIntensity: 1.6}, 'glitter'),
  Jelly: c => mk({color: c.c1, metalness: 0, roughness: .10, clearcoat: 1, clearcoatRoughness: .03, envMapIntensity: 1.1}, 'jelly'),
  JellyB: c => mk({color: c.c2, metalness: 0, roughness: .10, clearcoat: 1, clearcoatRoughness: .03, envMapIntensity: 1.1}, 'jelly'),
  JellyC: c => mk({color: col(c.c1).offsetHSL(.17, 0, .06), metalness: 0, roughness: .10, clearcoat: 1, clearcoatRoughness: .03, envMapIntensity: 1.1}, 'jelly'),
  Swirl: c => { const m = mk({color: c.c1, metalness: 0, roughness: .12, clearcoat: 1, clearcoatRoughness: .03, envMapIntensity: 1.1}, 'swirl'), old = m.onBeforeCompile, two = {value: col('#fff6fb')}; m.onBeforeCompile = function (q, g) { old.call(this, q, g); q.uniforms.uTwo = two; }; return m; },
  Stick: c => mk({color: c.c1, metalness: 0, roughness: .22, clearcoat: 1, clearcoatRoughness: .06}, 'pole'),
  PinkMirror: c => mk({color: col(c.c1).lerp(WHITE, .48), metalness: 1, roughness: .05, envMapIntensity: 2.2}, 'flash'),
  Kit: () => mk({color: '#fff3fa', metalness: 0, roughness: .20, clearcoat: 1, clearcoatRoughness: .06, iridescence: .45, iridescenceIOR: 1.5, envMapIntensity: 1.05}, 'candy'),
  KitPink: () => mk({color: '#ff8cc6', metalness: 0, roughness: .20, clearcoat: 1, clearcoatRoughness: .06, envMapIntensity: 1.05}, 'candy'),
  KitBlack: () => mk({color: '#17121c', metalness: .3, roughness: .14, clearcoat: 1, clearcoatRoughness: .03, envMapIntensity: 1.5}),
  Visor: () => mk({color: '#0d0714', metalness: .3, roughness: .04, clearcoat: 1, clearcoatRoughness: .01, envMapIntensity: 1.3}),
  KitEyes: () => new THREE.MeshStandardMaterial({color: '#000000', emissive: '#ffffff', emissiveIntensity: 2.2, roughness: 1, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false}),
  WhiteGloss: () => mk({color: '#fbf6fb', metalness: 0, roughness: .22, clearcoat: 1, clearcoatRoughness: .05}, 'candy'),
  FluffS: () => shell(mk({color: '#fff4fa', metalness: 0, roughness: 1}, 'strands')),
  FluffHS: () => shell(mk({color: '#fff4fa', metalness: 0, roughness: 1}, 'strandsHead')),
  FuzzyS: c => shell(mk({color: col(c.c1).lerp(WHITE, .55), metalness: 0, roughness: 1}, 'strands')),
  PadSoft: c => mk({color: col(c.c1).lerp(WHITE, .72), metalness: 0, roughness: .5, clearcoat: .3, clearcoatRoughness: .4}, 'candy'),
  Clip: () => mk({color: '#ffd93b', metalness: 0, roughness: .16, clearcoat: 1, clearcoatRoughness: .04}, 'candy'),
  Face: c => { const f = faceFrames(c), m = mk({color: '#ffffff', map: f[0], transparent: true, metalness: 0, roughness: .38, clearcoat: .55, clearcoatRoughness: .12, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2}); m.vertexColors = false; m.userData.frames = f; return m; },
});

/* ---------------------------------------------------------------- the painted face: open, half shut, shut */
const FACES = new Map();
function faceFrames(c) {
  const key = [c.mood, c.tone, c.hair, c.c1, c.c2].join('|'); if (FACES.has(key)) return FACES.get(key); if (FACES.size > 12) FACES.clear();
  const f = [0, 1, 2].map(k => picture(canvasOf(1440, 1040, x => drawFace(x, k, c)))); FACES.set(key, f); return f;
}
function drawFace(x, shut, c) {
  /* 2000 = one unit of the model; the picture covers x -0.36..0.36 and y 0.10..0.62 */
  const X = v => (v + .36) * 2000, Y = v => (.62 - v) * 2000, mood = c.mood || '', skin = col(TONES[c.tone] || TONES['']), dark = '#2a0f1f', iris = col(c.c2 || '#c86bff'), lid = skin.clone().multiplyScalar(.93), deep = c.tone === 'deep';
  const css = (q, a = 1) => `rgba(${q.clone().convertLinearToSRGB().toArray().map(v => Math.round(clamp(v, 0, 1) * 255)).join()},${a})`, blob = (cx, cy, rx, ry, color, a) => { x.save(); x.translate(cx, cy); x.scale(1, ry / rx); const g = x.createRadialGradient(0, 0, 0, 0, 0, rx); g.addColorStop(0, color.replace('A', a)); g.addColorStop(.45, color.replace('A', a * .6)); g.addColorStop(1, color.replace('A', 0)); x.fillStyle = g; x.beginPath(); x.arc(0, 0, rx, 0, TAU); x.fill(); x.restore(); };
  x.lineCap = x.lineJoin = 'round';
  for (const s of [-1, 1]) {
    /* cheeks with a few glitter dots */
    blob(X(s * .235), Y(.268), 172, 104, 'rgba(255,72,120,A)', deep ? .42 : .50);
    for (const [a, b, r] of [[.205, .292, 5], [.238, .304, 7], [.270, .290, 5], [.250, .276, 4]]) { x.fillStyle = 'rgba(255,240,250,.92)'; star4(x, X(s * a), Y(b), r * 1.9); }
    const cx = X(s * .172), cy = Y(.400), W = 164, Hh = 176, closed = shut === 2 || mood === 'happy' || (mood === 'wink' && s === 1), half = shut === 1 && !closed;
    x.save(); x.translate(cx, cy); x.scale(1.22, 1.22); x.translate(-cx, -cy);
    /* eye shadow */
    blob(cx + s * 10, cy - 78, 214, 142, `rgba(${c.tone === 'deep' ? '255,96,170' : '255,96,164'},A)`, .55);
    if (!closed) {
      const top = half ? cy - Hh * .16 : cy - Hh * .80, eye = () => { x.beginPath(); x.moveTo(cx - s * W * .80, cy + 8); x.bezierCurveTo(cx - s * W * .74, top - (half ? 0 : 26), cx + s * W * .46, top - (half ? 6 : 50), cx + s * W * .90, cy - (half ? 4 : 40)); x.bezierCurveTo(cx + s * W * .84, cy + Hh * .62, cx - s * W * .40, cy + Hh * .74, cx - s * W * .80, cy + 8); x.closePath(); };
      x.save(); eye(); x.fillStyle = '#fffafd'; x.fill(); x.clip();
      const ix = cx + s * 2, iy = cy - 12, R = 118; let g = x.createRadialGradient(ix, iy + 34, 10, ix, iy, R); g.addColorStop(0, css(iris.clone().lerp(WHITE, .62))); g.addColorStop(.42, css(iris.clone().lerp(WHITE, .16))); g.addColorStop(.78, css(iris.clone().multiplyScalar(.50))); g.addColorStop(1, css(iris.clone().multiplyScalar(.10)));
      x.fillStyle = g; x.beginPath(); x.ellipse(ix, iy, R * .95, R * 1.10, 0, 0, TAU); x.fill();
      /* fine rays in the iris */
      x.save(); x.beginPath(); x.ellipse(ix, iy, R * .9, R * 1.05, 0, 0, TAU); x.clip(); x.globalAlpha = .30; x.lineWidth = 3; for (let i = 0; i < 44; i++) { const a = i / 44 * TAU; x.strokeStyle = i % 2 ? '#ffffff' : dark; x.beginPath(); x.moveTo(ix + Math.cos(a) * 50, iy + Math.sin(a) * 58); x.lineTo(ix + Math.cos(a) * (82 + 12 * (i % 3)), iy + Math.sin(a) * (92 + 12 * (i % 3))); x.stroke(); } x.restore();
      if (mood === 'love') { x.fillStyle = '#ff2f6e'; heartAt(x, ix, iy + 4, 78); x.fillStyle = 'rgba(255,255,255,.55)'; heartAt(x, ix - 22, iy - 20, 20); }
      else if (mood === 'star') { x.fillStyle = '#fff3a8'; star5(x, ix, iy + 2, 82); }
      else { x.fillStyle = '#17060f'; x.beginPath(); x.ellipse(ix, iy, 50, 60, 0, 0, TAU); x.fill(); }
      /* the shade of the lashes, then the lights in the eye */
      g = x.createLinearGradient(0, top - 30, 0, top + 104); g.addColorStop(0, 'rgba(40,8,30,.80)'); g.addColorStop(1, 'rgba(40,8,30,0)'); x.fillStyle = g; x.fillRect(cx - W * 1.2, top - 60, W * 2.4, 180);
      x.fillStyle = '#ffffff'; x.beginPath(); x.ellipse(ix - 42, iy - 48, 34, 40, -.5, 0, TAU); x.fill(); x.beginPath(); x.ellipse(ix + 44, iy + 50, 17, 19, 0, 0, TAU); x.fill(); x.globalAlpha = .85; star4(x, ix + 40, iy - 34, 20); x.globalAlpha = 1; x.restore();
      /* lashes */
      x.fillStyle = dark; x.beginPath(); x.moveTo(cx - s * W * .84, cy + 14); x.bezierCurveTo(cx - s * W * .78, top - (half ? 8 : 40), cx + s * W * .46, top - (half ? 14 : 66), cx + s * W * .92, cy - (half ? 10 : 48)); x.quadraticCurveTo(cx + s * W * 1.10, cy - (half ? 36 : 78), cx + s * W * 1.30, cy - (half ? 60 : 112)); x.quadraticCurveTo(cx + s * W * 1.16, cy - (half ? 10 : 40), cx + s * W * .93, cy - (half ? -14 : 14)); x.bezierCurveTo(cx + s * W * .50, top + (half ? 14 : 2), cx - s * W * .58, top + (half ? 14 : 18), cx - s * W * .84, cy + 14); x.fill();
      x.strokeStyle = dark; if (!half) for (const [a, l, w] of [[.62, 50, 9], [.40, 46, 8]]) { x.lineWidth = w; x.beginPath(); x.moveTo(cx + s * W * a, top + 18 - 8 * a); x.quadraticCurveTo(cx + s * (W * a + l * .6), top - 10, cx + s * (W * a + l), top - 34 - l * .30); x.stroke(); }
      x.lineWidth = 6; x.strokeStyle = 'rgba(90,24,56,.75)'; x.beginPath(); x.moveTo(cx + s * W * .84, cy + 22); x.quadraticCurveTo(cx + s * W * .60, cy + Hh * .60, cx + s * W * .10, cy + Hh * .62); x.stroke();
      /* crease of the lid */
      x.lineWidth = 6; x.strokeStyle = 'rgba(150,40,80,.55)'; x.beginPath(); x.moveTo(cx - s * W * .52, cy - Hh * .90); x.quadraticCurveTo(cx + s * W * .22, cy - Hh * 1.24, cx + s * W * .84, cy - Hh * .72); x.stroke();
    } else {
      const up = mood === 'happy' && shut !== 9 ? 1 : 0; x.strokeStyle = dark; x.lineWidth = 19; x.beginPath();
      if (up) { x.moveTo(cx - s * W * .78, cy + 40); x.quadraticCurveTo(cx + s * 4, cy - 134, cx + s * W * .86, cy + 34); x.stroke(); x.lineWidth = 11; x.beginPath(); x.moveTo(cx + s * W * .80, cy + 20); x.lineTo(cx + s * W * 1.12, cy + 2); x.stroke(); }
      else { x.moveTo(cx - s * W * .80, cy + 6); x.quadraticCurveTo(cx + s * 6, cy + 100, cx + s * W * .88, cy - 6); x.stroke(); x.lineWidth = 10; for (const [a, dy] of [[.84, -4], [.56, 36], [.24, 52]]) { x.beginPath(); x.moveTo(cx + s * W * a, cy + dy); x.lineTo(cx + s * (W * a + 40), cy + dy + 28); x.stroke(); } }
    }
    x.restore();
    /* brow */
    x.strokeStyle = css(col((HAIRS[c.hair] || HAIRS[''])[0]).lerp(col('#3a1626'), c.hair === 'black' ? .2 : .55), .95); x.lineWidth = 15; const by = mood === 'happy' || mood === 'star' ? -18 : 0; x.beginPath(); x.moveTo(cx - s * W * .52, Y(.560) + by + 12); x.quadraticCurveTo(cx + s * W * .22, Y(.560) + by - 34, cx + s * W * .78, Y(.560) + by + 10); x.stroke();
  }
  /* a little shine on the nose */
  blob(X(0), Y(.324), 13, 9, 'rgba(255,250,248,A)', .75);
}
const star4 = (x, X, Y, r) => { x.beginPath(); for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2; x[i ? 'lineTo' : 'moveTo'](X + Math.cos(a) * r, Y + Math.sin(a) * r); x.quadraticCurveTo(X, Y, X + Math.cos(a + Math.PI / 2) * r, Y + Math.sin(a + Math.PI / 2) * r); } x.fill(); };
const star5 = (x, X, Y, r) => { x.beginPath(); for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, q = i % 2 ? r * .48 : r; x[i ? 'lineTo' : 'moveTo'](X + Math.cos(a) * q, Y + Math.sin(a) * q); } x.closePath(); x.fill(); };
const heartAt = (x, X, Y, r) => { x.beginPath(); x.moveTo(X, Y + r * .85); x.bezierCurveTo(X - r * 1.5, Y - r * .1, X - r * .75, Y - r * 1.05, X, Y - r * .38); x.bezierCurveTo(X + r * .75, Y - r * 1.05, X + r * 1.5, Y - r * .1, X, Y + r * .85); x.fill(); };

/* ---------------------------------------------------------------- small helpers for moving limbs */
const qa = new THREE.Quaternion(), qb = new THREE.Quaternion(), mA = new THREE.Matrix4(), va = V3(), vb = V3(), vc = V3(), vd = V3(), ve = V3();
/* the turn that points a limb (it hangs down, -y) along dir with its front (+z) towards f */
function aim(dir, f, q) { va.copy(dir).normalize().negate(); vb.copy(f).addScaledVector(va, -f.dot(va)).normalize(); vc.crossVectors(va, vb); return q.setFromRotationMatrix(mA.makeBasis(vc, va, vb)); }
/* two bones from S to a goal. a, b: lengths; pole: where the elbow points; f1, f2: the front of both parts */
function limb(up, lo, S, a, b, goal, pole, f1, f2, dir2, end, d3, f3) {
  vd.subVectors(goal, S); const L = clamp(vd.length(), Math.abs(a - b) + .001, a + b - .001); vd.normalize(); ve.copy(pole).addScaledVector(vd, -pole.dot(vd)).normalize(); const c = (a * a + L * L - b * b) / (2 * a * L), s = Math.sqrt(Math.max(0, 1 - c * c)), E = V3().copy(S).addScaledVector(vd, a * c).addScaledVector(ve, a * s), G = V3().copy(S).addScaledVector(vd, L);
  aim(V3().subVectors(E, S), f1, qa); up.quaternion.copy(qa); aim(dir2 || V3().subVectors(G, E), f2, qb); lo.quaternion.copy(qa.invert().multiply(qb));
  if (end) { aim(d3 || V3().subVectors(G, E), f3 || f2, qa); end.quaternion.copy(qb.invert().multiply(qa)); }
}
const under = (c, p) => { c.position.sub(p.userData.home); p.add(c); };
const Z = V3(0, 0, 1), NZ = V3(0, 0, -1), DOWN = V3(0, -1, 0);

/* ---------------------------------------------------------------- the models */
const HAIR_OPTS = [['', 'Pink'], ['blonde', 'Blonde'], ['black', 'Black'], ['lilac', 'Lilac'], ['blue', 'Ice blue'], ['cherry', 'Cherry'], ['white', 'White']];
const K_GIRL = 2.14;
export const CUTE_LIB = {
  girl: {exact: 1, n: 'DJ Girl', d: 'A cute Y2K DJ girl. She sits on your name, plays behind it like a DJ booth, peeks over it or dances on it, always on the beat.', c1: '#ff4fa3', c2: '#c86bff', o: ['spin', 'glow'], hits: 1, touch: 1, sp: 'Dance energy',
    opts: [['pose', 'What she does', [['', 'Sits on the name'], ['dj', 'DJ behind the name'], ['peek', 'Peeks over the name'], ['dance', 'Dances on the name'], ['side', 'Stands next to it']]], ['mood', 'Face', [['', 'Sweet'], ['wink', 'Wink'], ['happy', 'Happy'], ['love', 'Heart eyes'], ['star', 'Star eyes']]], ['spec', 'Glasses', [['', 'Sharp visor'], ['heart', 'Hearts'], ['oval', 'Slim ovals'], ['none', 'No glasses']]], ['lens', 'Colour of the glasses', [['', 'Dark chrome'], ['pink', 'Pink'], ['violet', 'Violet'], ['blue', 'Ice blue'], ['gold', 'Gold']]], ['hair', 'Hair', HAIR_OPTS], ['tone', 'Skin', [['', 'Warm'], ['fair', 'Fair'], ['tan', 'Tan'], ['deep', 'Deep']]]],
    spot: L => { const s = clamp(Math.max(L.h * 1.35, L.w * .44), .9, 1.8); return {x: L.w * .27, y: L.h / 2 + .60 * s / K_GIRL, z: 0, s}; }},
  kitty: {exact: 1, n: 'Cyber Kitty', d: 'A toy cat with a glass visor. Her pixel eyes blink, smile and fall in love on the beat, and her tail swings.', c1: '#ff4fa3', c2: '#7df3ff', o: ['spin', 'glow'], hits: 1, touch: 1, sp: 'Dance energy',
    opts: [['pose', 'What she does', [['', 'Sits on the name'], ['peek', 'Peeks over the name'], ['float', 'Floats']]], ['kind', 'Look', [['', 'Pearl'], ['fluffy', 'Fluffy'], ['pink', 'Pink'], ['black', 'Black'], ['chrome', 'Chrome']]], ['mood', 'Eyes', [['', 'Mix on the beat'], ['open', 'Big eyes'], ['happy', 'Happy'], ['love', 'Hearts'], ['star', 'Stars'], ['bars', 'Music bars']]]],
    spot: L => { const s = clamp(Math.max(L.h * 1.2, L.w * .40), .75, 1.5); return {x: -L.w * .29, y: L.h / 2 + s * .30, z: 0, s}; }},
  heartball: {n: 'Heart Mirror Ball', d: 'A mirror ball in the shape of a heart. It turns on its chain and throws pink spots of light on your name.', c1: '#ff6fbe', c2: '#ff9be6', o: ['spin', 'glow'], hits: 1, sp: 'Turning speed', spot: L => { const s = clamp(L.h * 1.55, .8, 1.6); return {y: L.h / 2 + s * .30, z: -s * .36, s}; }},
  bow: {n: 'Satin Bow', d: 'A big satin bow with a jewel heart. The ribbons swing with the music.', c1: '#ff5fae', c2: '#ff2f86', o: ['spin'], sp: 'How much the ribbons swing', opts: [['kind', 'Material', [['', 'Satin'], ['pearl', 'Pearl'], ['glitter', 'Glitter'], ['chrome', 'Chrome'], ['jelly', 'Jelly']]]], spot: L => { const s = clamp(Math.max(L.h * .95, L.w * .30), .5, 1.15); return {x: -L.w * .36, y: L.h * .5 - s * .10, z: L.d / 2 + s * .10, s, rz: 12}; }},
  catphones: {n: 'Kitty Headphones', d: 'Headphones with glowing cat ears, a paw on each side and a bow on top.', c1: '#ff4fa3', c2: '#ff9be6', o: ['spin', 'glow'], hits: 1, sp: 'Beat bounce', opts: [['kind', 'Colour', [['', 'Your colour'], ['white', 'White'], ['black', 'Black'], ['chrome', 'Chrome']]]], spot: L => { const s = clamp(Math.max(L.h * 1.0, L.w * .32), .6, 1.25); return {x: -L.w * .33, y: L.h / 2 + s * .14, z: 0, s, rz: 14}; }},
  gummy: {exact: 1, n: 'Gummy Bears', d: 'Jelly bears that stand on your letters and bounce one after the other.', c1: '#ff4d8f', c2: '#9b5cff', o: ['spin'], hits: 1, touch: 1, sp: 'Bounce', def: {num: 3}, opts: [['num', 'How many', [[1, 'One'], [3, 'Three'], [5, 'Five']]]], spot: L => { const s = clamp(L.h * .58, .38, .75); return {x: L.w * .18, y: L.h / 2 + s * .46, z: 0, s}; }},
  lolli: {n: 'Heart Lollipop', d: 'A swirl of candy in the shape of a heart, on a striped stick with a bow.', c1: '#ff4fa0', c2: '#ff8fd0', o: ['spin'], sp: 'Swing', spot: L => { const s = clamp(L.h * 1.75, .9, 1.75); return {x: L.w / 2 + s * .02, y: L.h * .16, z: L.d / 2 + .10, s, rz: -15}; }},
  lipstick: {n: 'Lipstick', d: 'A jewelled lipstick that twists up and down on the beat, with its cap next to it.', c1: '#ff2f7d', c2: '#ff77c8', o: ['spin', 'glow'], sp: 'Twist speed', opts: [['kind', 'Case', [['', 'Your colour'], ['white', 'White'], ['black', 'Black'], ['chrome', 'Chrome']]]], spot: L => { const s = clamp(L.h * 1.25, .65, 1.35); return {x: L.w / 2 + s * .46, y: -L.h / 2 + s * .46, z: .05, s}; }},
};
export const CUTE_GROUP = ['Cute Y2K', ['girl', 'kitty', 'gummy', 'bow', 'catphones', 'heartball', 'lolli', 'lipstick']];
export const CUTE_KINDS = {
  kitty: {pink: {Kit: 'KitPink', PadSoft: 'WhiteGloss'}, black: {Kit: 'KitBlack'}, chrome: {Kit: 'Chrome'}, fluffy: {Kit: 'Fluff'}},
  bow: {pearl: {SatinC: 'SatinP'}, glitter: {SatinC: 'GlitterC'}, chrome: {SatinC: 'ChromeC'}, jelly: {SatinC: 'Jelly'}},
  catphones: {white: {Paint: 'WhiteGloss', WhiteGloss: 'Paint'}, black: {Paint: 'KitBlack'}, chrome: {Paint: 'Chrome', WhiteGloss: 'Paint'}}, lipstick: {white: {Paint: 'WhiteGloss'}, black: {Paint: 'KitBlack'}, chrome: {Paint: 'Chrome'}},
};

const soft = m => softShade(m.root);
export const CUTE_SETUP = {
  bow: soft, catphones: soft, lolli: soft, lipstick: soft, heartball: soft,
  kitty(m) {
    soft(m); const N = m.nodes, g = m.special.g = new THREE.Group(), fur = []; m.root.traverse(o => { if (o.userData.surf === 'Kit') fur.push(o); }); for (const o of fur) (m.special.fur || (m.special.fur = [])).push(addFur(o, o.parent === N.head ? 'FluffHS' : 'FluffS', 12)); g.add(...m.root.children); m.root.add(g);
    for (const c of ['head', 'armL', 'armR', 'legL', 'legR', 'tail']) under(N[c], N.body); m.special.rest = Object.fromEntries(Object.keys(N).map(k => [k, N[k].position.clone()])); m.box = new THREE.Box3(V3(-.75, -.52, -.5), V3(.75, 1.07, .5));
    m.reach = e => { CUTE_ACT.kitty(m, 0, {...e, hit: SILENT}); const q = m.special.off; return new THREE.Box3(V3(-.75, e.it.pose === 'peek' ? 0 : -.5, -.4).add(q), V3(.75, 1.10, .45).add(q)); };
  },
  gummy(m) {
    soft(m); const b = m.nodes.bear, L = m.special.bears = [b]; for (let i = 1; i < 5; i++) { const q = new THREE.Group(); q.position.copy(b.position); for (const o of b.children) { const n = new THREE.Mesh(o.geometry, o.material); n.userData.surf = ['Jelly', 'JellyB', 'JellyC', 'JellyB', 'JellyC'][i]; q.add(n); } m.root.add(q); L.push(q); } m.box = new THREE.Box3(V3(-.36, -.5, -.3), V3(.36, .64, .36));
    m.reach = e => { CUTE_ACT.gummy(m, 0, {...e, hit: SILENT}); const b = new THREE.Box3(); for (const q of L) if (q.visible) b.union(new THREE.Box3(V3(-.36, -.05, -.3).add(q.position), V3(.36, 1.12, .36).add(q.position))); return b; };
  },
  girl(m) {
    m.root.traverse(o => { if (o.userData.surf === 'Fur') o.userData.surf = 'Fluff'; }); softShade(m.root); const fur = []; m.root.traverse(o => { if (o.userData.surf === 'Fluff' || o.userData.surf === 'Fuzzy') fur.push(o); }); for (const o of fur) addFur(o, o.userData.surf + 'S');
    const N = m.nodes, g = m.special.g = new THREE.Group(); g.add(...m.root.children); m.root.add(g);
    for (const [c, p] of [['handR', 'foreR'], ['handL', 'foreL'], ['foreR', 'armR'], ['foreL', 'armL'], ['shinR', 'legR'], ['shinL', 'legL'], ['tailR', 'head'], ['tailL', 'head'], ['glShield', 'head'], ['glHeart', 'head'], ['glOval', 'head']]) under(N[c], N[p]);
    for (const c of ['armR', 'armL', 'legR', 'legL', 'head']) under(N[c], N.body);
    m.special.rest = Object.fromEntries(Object.keys(N).map(k => [k, N[k].position.clone()])); m.box = new THREE.Box3(V3(-.87, -.98, -.6), V3(.87, 1.16, .6));
    m.reach = e => { m.special.now = null; CUTE_ACT.girl(m, 0, {...e, hit: e.hit || SILENT}); const q = m.special.off; return new THREE.Box3(V3(-.87, e.it.pose === 'dj' || e.it.pose === 'peek' ? -.3 : -.98, -.4).add(q), V3(.87, 1.24, .4).add(q)); };
  },
};
const no = () => {}, SILENT = {k: 0, b: 0, spin: no, push: no, turn: no, squash: no, shock: no, heat: no, light: no}, PINK = col('#ff4fb0');
/* the highest letter under a model, in the model's own size. Without contact: where the top of the name would be */
function topUnder(e, w) { const s = e.k || 1, M = e.M && e.M.elements, x = M ? M[12] : 0, y = M ? M[13] : 0, z = M ? M[14] : 0, solid = e.solid && e.it.touch !== false ? e.solid : null; return {t: ((solid ? solid.edge(x - w * s, x + w * s, true) : e.dim.h / 2) - y) / s, x: x / s, y: y / s, z: z / s, s}; }
const lift = (it, k) => ((it[k] || 0) - ((it.home && it.home[k]) || 0));

/* pixel faces for the visor */
const LEDW = 56, LEDH = 28;
function ledFace(m, name, c2) {
  const F = m.special.faces || (m.special.faces = {}), key = name + c2; if (F[key]) return F[key];
  const lo = canvasOf(LEDW, LEDH, x => {
    const A = c2, P = '#ff5fb4'; x.fillStyle = A; const rows = (X, Y, L, c = A) => { x.fillStyle = c; L.forEach((r, j) => [...r].forEach((q, i) => { if (q === '#') x.fillRect(X + i, Y + j, 1, 1); })); }, both = (L, c, y = 6) => { rows(12, y, L, c); rows(34, y, L, c); };
    const EYE = ['..######..', '.########.', '##########', '##..######', '##..######', '##########', '##########', '######..##', '##########', '.########.', '..######..'], HAPPY = ['...####...', '.########.', '###....###', '##......##', '#........#'], SHUT = ['##########', '##########'], HEART = ['.###..###.', '##########', '##########', '##########', '.########.', '..######..', '...####...', '....##....'], STAR = ['....##....', '....##....', '...####...', '##########', '.########.', '..######..', '..######..', '.###..###.', '.#......#.'];
    if (name === 'open') both(EYE, A, 5); if (name === 'half') both(EYE.slice(4, 9), A, 9); if (name === 'shut') both(SHUT, A, 11); if (name === 'happy') both(HAPPY, A, 8); if (name === 'love') both(HEART, P, 6); if (name === 'star') both(STAR, '#ffe45c', 5); if (name === 'wink') { rows(12, 5, EYE); rows(34, 9, HAPPY); }
    if (/^b\d/.test(name)) { const k = +name.slice(1); for (let i = 0; i < 12; i++) { const h = 3 + Math.round(8.5 + 8.5 * Math.sin(i * 1.7 + k * TAU / 6) * Math.cos(i * .6 - k * TAU / 6)); for (let y = 0; y < Math.min(h, 20); y++) { x.fillStyle = y > 13 ? '#fff0fb' : y > 7 ? P : A; x.fillRect(4 + i * 4, 24 - y, 3, 1); } } }
    else { rows(24, 19, ['#..##..#', '#..##..#', '.##..##.']); rows(6, 18, ['##.##', '##.##'], P); rows(45, 18, ['##.##', '##.##'], P); }
  }), S = 16, hi = canvasOf(LEDW * S, LEDH * S, h => { h.imageSmoothingEnabled = false; h.drawImage(lo, 0, 0, LEDW * S, LEDH * S); const dot = canvasOf(S, S, (q, w) => { q.fillStyle = '#000'; q.fillRect(0, 0, w, w); q.globalCompositeOperation = 'destination-out'; q.beginPath(); q.roundRect(w * .09, w * .09, w * .82, w * .82, w * .26); q.fill(); }); h.fillStyle = h.createPattern(dot, 'repeat'); h.fillRect(0, 0, LEDW * S, LEDH * S); });
  return F[key] = picture(hi);
}
const W1 = V3(), C1 = col('#ffffff'), C2 = col('#ffffff');
export const CUTE_ACT = {
  kitty(m, p, e) {
    const it = e.it, N = m.nodes, R = m.special.rest, E = it.speed2 ?? 1, B2 = Math.max(2, Math.round((e.B || 20) / 2) * 2), v = Math.PI * B2 * p, sway = Math.sin(v - .3), dip = Math.pow(Math.abs(Math.cos(v)), 1.4), k = e.kick * E, w = TAU * p, g = m.special.g, off = m.special.off || (m.special.off = V3()), pose = it.pose || '', T = topUnder(e, .24), d2 = (e.dim.d || .3) / 2 / T.s;
    for (const q in R) { N[q].position.copy(R[q]); N[q].rotation.set(0, 0, 0); } off.set(0, 0, 0); const b = N.body, h = N.head;
    if (pose === '') { off.y = T.t + .465 + lift(it, 'y') / T.s; off.z = d2 - .16 - T.z + lift(it, 'z') / T.s; b.rotation.set(-.03 + .02 * dip * E, .05 * sway * E, .045 * sway * E); for (const s of [-1, 1]) { const q = Math.max(0, s * Math.sin(v * .5)); N[s < 0 ? 'legR' : 'legL'].rotation.set(-.30 * q * E, s * .10, 0); } N.armR.rotation.x = -.30 * Math.max(0, sway) * E; N.armL.rotation.x = -.30 * Math.max(0, -sway) * E; e.hit.squash(-.014 * k); }
    else if (pose === 'peek') { const n = e.cyc(2 * Math.max(.3, E)), u = fract(n * p), pop = sstep(.08, .22, u) * sstep(.98, .84, u); off.y = T.t - .42 + .40 * pop + .02 * dip + lift(it, 'y') / T.s; off.z = -d2 - .34 - T.z + lift(it, 'z') / T.s; b.rotation.set(.02, .08 * Math.sin(w), .05 * sway * pop); for (const s of [-1, 1]) N[s < 0 ? 'armR' : 'armL'].rotation.set(-1.05, 0, s * .10); e.hit.squash(-.014 * k * pop); }
    else { off.y = .05 * Math.sin(w * 2) + .02 * dip; b.rotation.set(.05 * Math.sin(w * 2 + 1), .30 * Math.sin(w), .06 * sway * E); for (const s of [-1, 1]) { N[s < 0 ? 'legR' : 'legL'].rotation.x = .25 * Math.sin(v + s); N[s < 0 ? 'armR' : 'armL'].rotation.set(-.8 - .3 * s * sway, 0, s * .35); } }
    g.position.copy(off); h.rotation.set(-.02 + .06 * k, .16 * Math.sin(w * 2) * .8, -.085 * sway * E); h.position.y += .012 * dip * E; N.tail.rotation.set(.06 * Math.sin(v * .5), .28 * Math.sin(v * .5 - .6) * E, .10 * Math.sin(v * .5) * E);
    for (const f of m.special.fur) f.visible = it.kind === 'fluffy'; for (const q of ['FluffS', 'FluffHS']) if (m.mats[q]) { const f = m.mats[q].userData.fur; f.uLen.value = .050; f.uDen.value = 96; f.uNum.value = 12; }
    const M = m.mats.KitEyes; if (M) { const mood = it.mood || '', bar = Math.floor(fract(p) * B2 / 2 + 1e-6), n = e.cyc(3.2), t = fract(n * p + .30) * e.D / Math.max(1, n), blink = t < .05 ? 'half' : t < .12 ? 'shut' : t < .17 ? 'half' : 'open'; let f = mood || ['open', 'happy', 'open', 'love', 'open', 'wink', 'open', 'star'][bar % 8]; if (f === 'open') f = blink; if (f === 'bars') f = 'b' + Math.floor(fract(p * B2 / 2) * 6 + 1e-6); M.emissiveMap = ledFace(m, f, it.c2 || '#7df3ff'); M.emissiveIntensity = (1.9 + 1.2 * e.kick) * (it.glow ?? 1); if (!M.userData.on) { M.userData.on = 1; M.needsUpdate = true; } }
    if (m.mats.Glow) m.mats.Glow.emissiveIntensity = (1.6 + 2 * e.kick) * (it.glow ?? 1); C1.set(it.c2 || '#7df3ff'); e.hit.light(W1.set(off.x, off.y + .1, off.z + .8).clone(), C1.clone(), .6, .16 + .30 * e.kick);
  },
  heartball(m, p, e) {
    const it = e.it, n = e.cyc(1 * (it.speed2 ?? 1)), w = TAU * n * p; m.nodes.ball.rotation.y = w; m.root.rotation.z = .035 * Math.sin(TAU * p * 2); C1.set(it.c1 || '#ff7cc4'); C2.set(it.c2 || '#c86bff');
    for (let i = 0; i < 6; i++) { const a = TAU * (n * p + i / 6); e.hit.light(W1.set(1.6 * Math.sin(a), -1.0 + .32 * Math.cos(2 * a + i), .85), i % 3 === 0 ? WHITE : (i % 2 ? C1 : C2).clone(), .22, 1.3 * (it.glow ?? 1) * (.55 + .45 * e.kick)); }
  },
  bow(m, p, e) { const E = e.it.speed2 ?? 1, B2 = Math.max(2, Math.round((e.B || 20) / 2) * 2), v = Math.PI * B2 * p, k = e.kick * E, N = m.nodes; N.knot.scale.set(1 + .035 * k, 1 - .02 * k, 1 + .03 * k); N.knot.rotation.z = .020 * Math.sin(v) * E; for (const s of [-1, 1]) { const r = N[s < 0 ? 'ribR' : 'ribL']; r.rotation.set(.12 * Math.sin(v - .8 + s * .4) * E, 0, (.12 * Math.sin(v - 1.0) + .03 * Math.sin(2 * v + s)) * E); } },
  catphones(m, p, e) { const E = e.it.speed2 ?? 1, B2 = Math.max(2, Math.round((e.B || 20) / 2) * 2), v = Math.PI * B2 * p, k = e.kick * E, N = m.nodes; N.phones.rotation.set(.05 * Math.sin(TAU * 2 * p), .24 * Math.sin(TAU * p), .05 * Math.sin(v) * E); N.phones.scale.setScalar(1 + .030 * k); if (N.bow.parent !== N.phones) under(N.bow, N.phones); N.bow.rotation.z = .10 * Math.sin(v - .9) * E; if (m.mats.Glow) m.mats.Glow.emissiveIntensity = (1.4 + 2.4 * e.kick) * (e.it.glow ?? 1); C1.set(e.it.c2 || '#ff9be6'); for (const s of [-1, 1]) e.hit.light(W1.set(s * .7, 0, .3).clone(), C1.clone(), .5, .12 + .5 * e.kick); },
  gummy(m, p, e) {
    const E = e.it.speed2 ?? 1, B = Math.max(1, e.B || 20), n = clamp(Math.round(+e.it.num || 1), 1, 5), M = e.M && e.M.elements, s = e.k || 1, mx = M ? M[12] / s : 0, my = M ? M[13] / s : 0, gap = .86, solid = e.solid && e.it.touch !== false ? e.solid : null, dy = lift(e.it, 'y') / s;
    m.special.bears.forEach((b, i) => { b.visible = i < n; if (!b.visible) return; const x = (i - (n - 1) / 2) * gap, inside = Math.abs((mx + x) * s) < e.dim.w / 2, top = (solid && inside ? solid.edge((mx + x - .17) * s, (mx + x + .17) * s, true) : e.dim.h / 2) / s - my;
      /* squash on the letter, stretch in the air */
      const u = fract(B * p + i / Math.max(1, n) * (n > 1 ? 1 : 0)), air = Math.max(0, Math.sin(Math.PI * clamp((u - .16) / .84, 0, 1))), sq = u < .16 ? Math.sin(Math.PI * u / .16) : 0, y = .34 * air * E; b.position.set(x, top + .05 + dy + y - .05, 0); b.scale.set(1 + (.13 * sq - .04 * air) * E, 1 - (.17 * sq - .07 * air) * E, 1 + (.13 * sq - .04 * air) * E); b.rotation.set(0, (i % 2 ? -1 : 1) * .18 + .16 * Math.sin(TAU * p + i), (i % 2 ? 1 : -1) * .07 * air * E); if (sq > .01 && solid) e.hit.push(0, -.0035 * sq * E, 0); });
  },
  lolli(m, p, e) { const E = e.it.speed2 ?? 1, B2 = Math.max(2, Math.round((e.B || 20) / 2) * 2), v = Math.PI * B2 * p, N = m.nodes, k = e.kick * E; m.root.rotation.z = .07 * Math.sin(v) * E; N.candy.rotation.y = N.bow.rotation.y = N.stick.rotation.y = .42 * Math.sin(TAU * p * 2) * Math.min(1.5, E); N.candy.scale.setScalar(1 + .045 * k); N.bow.rotation.z = .10 * Math.sin(v - 1) * E; },
  lipstick(m, p, e) { const n = e.cyc(2 * (e.it.speed2 ?? 1)), u = fract(n * p), up = n ? sstep(.04, .30, u) * sstep(.98, .72, u) : 1, N = m.nodes, k = e.kick; N.stick.position.y = N.stick.userData.home.y - .40 * (1 - up); N.stick.rotation.y = n ? TAU * (sstep(.04, .34, u) + sstep(.70, .98, u)) : 0; m.root.rotation.set(0, .20 * Math.sin(TAU * p), .035 * Math.sin(TAU * p * 2)); N.cap.position.y = N.cap.userData.home.y + .05 * k; N.cap.rotation.z = .05 * k; if (m.mats.Glow) m.mats.Glow.emissiveIntensity = (1.2 + 2 * k) * (e.it.glow ?? 1); },
  girl(m, p, e) {
    const it = e.it, N = m.nodes, R = m.special.rest, pose = it.pose || '', E = it.speed2 ?? 1, B2 = Math.max(2, Math.round((e.B || 20) / 2) * 2), v = Math.PI * B2 * p, sv = Math.sin(v), dip = Math.pow(Math.abs(Math.cos(v)), 1.4), k = e.kick * E, w = TAU * p, sway = Math.sin(v - .35);
    for (const q in R) { N[q].position.copy(R[q]); N[q].rotation.set(0, 0, 0); }
    const T = topUnder(e, pose === 'dj' ? .46 : pose === 'dance' ? .24 : .20), d2 = (e.dim.d || .3) / 2 / T.s, off = m.special.off || (m.special.off = V3()), g = m.special.g, b = N.body, h = N.head; off.set(0, 0, 0);
    const SR = R.armR, SL = R.armL, a = .19, f = .19, tg = V3(), pl = V3(); let lookY = .16 * Math.sin(w * 2), pal = 0;
    /* legs: hip, knee and foot in the space of the body */
    const leg = (s, th, sh, toe) => { const u = N[s < 0 ? 'legR' : 'legL'], l = N[s < 0 ? 'shinR' : 'shinL']; aim(th, toe, qa); u.quaternion.copy(qa); aim(sh, toe, qb); l.quaternion.copy(qa.invert().multiply(qb)); };
    const arm = (s, goal, pole, f3, d3) => limb(N[s < 0 ? 'armR' : 'armL'], N[s < 0 ? 'foreR' : 'foreL'], s < 0 ? SR : SL, a, f, goal, pole, Z, Z, null, N[s < 0 ? 'handR' : 'handL'], d3, f3);
    const peace = (x, y, z, r = 0) => arm(-1, tg.set(x, y, z), pl.set(-1, -.7, -.3), V3(.10, 0, 1), V3(-.10 - r, 1, .12));
    if (pose === '' ) {
      off.y = T.t + .515 + lift(it, 'y') / T.s - .012 * k; off.z = d2 - .075 - T.z + lift(it, 'z') / T.s;
      b.rotation.set(-.05 + .02 * dip * E, .05 * sway * E, .055 * sway * E); b.position.y += .010 * dip * E;
      for (const s of [-1, 1]) { const q = Math.max(0, s * Math.sin(v * .5)) * .85 * E + .08; leg(s, V3(s * .20, -.03, 1), V3(s * (.05 + .05 * q), -Math.cos(q), Math.sin(q)), V3(s * .12, .4, 1)); }
      peace(-.445 + .02 * sway, .350 + .030 * dip * E, .285, .12 * sway * E); arm(1, tg.set(.235, .045, .170), pl.set(1, .1, -.6), V3(.1, 1, .2).negate(), V3(-.10, -.75, .8));
      e.hit.squash(-.018 * k); e.hit.push(0, -.007 * k, 0);
    } else if (pose === 'dj') {
      off.y = T.t + .30 + lift(it, 'y') / T.s; off.z = -.42 - T.z + lift(it, 'z') / T.s; b.rotation.set(.09 + .05 * dip * E, .10 * sway * E, .05 * sway * E); b.position.y += .022 * dip * E;
      for (const s of [-1, 1]) leg(s, V3(s * .05, -1, .02), V3(s * .02, -1, 0), Z);
      /* one hand scratches on the letters, the other one goes up with every bar */
      const u = fract(B2 / 4 * p), up = sstep(.42, .52, u) * sstep(1, .90, u), sc = Math.sin(TAU * B2 * p) * (1 - up) * E, y0 = T.t - off.y - b.position.y + .275, hx = .28 + .055 * sc; N.deck.position.set(0, T.t - off.y + .055, -off.z - T.z + .02); N.deck.rotation.x = .32;
      arm(-1, tg.set(-.29 - .02 * sway, y0, .30), pl.set(-1, .3, -.4), DOWN, V3(0, -.30, 1)); const lowL = V3(hx, y0, .30), hiL = V3(.455, .400 + .05 * dip, .265);
      arm(1, tg.lerpVectors(lowL, hiL, up), pl.set(1, .3 - up, -.4), V3(0, -1, 0).lerp(Z, up), V3(0, -.30, 1).lerp(V3(.18, 1, .05), up)); lookY = lerp(-.12, .25, up); pal = 1; e.hit.turn(0, .010 * sc, 0); e.hit.squash(-.012 * k);
    } else if (pose === 'peek') {
      const n = e.cyc(2 * Math.max(.3, E)), u = fract(n * p), pop = sstep(.10, .24, u) * sstep(.98, .84, u); off.y = T.t - .30 + .33 * pop + .02 * dip + lift(it, 'y') / T.s; off.z = -d2 - .50 - T.z + lift(it, 'z') / T.s;
      b.rotation.set(.04, .10 * Math.sin(w), .05 * sway * pop); for (const s of [-1, 1]) leg(s, V3(s * .05, -1, .02), V3(s * .02, -1, 0), Z); const y0 = T.t - off.y - b.position.y + .055;
      for (const s of [-1, 1]) arm(s, tg.set(s * .33, y0, .36), pl.set(s, .5, -.3), V3(0, -1, 0), V3(-s * .05, -.62, 1)); h.rotation.x += .10 * (1 - pop); e.hit.squash(-.02 * k * pop);
    } else {
      const st = pose === 'side'; off.y = st ? -T.y - e.dim.h / 2 / T.s + .98 + lift(it, 'y') / T.s : T.t + .98 + lift(it, 'y') / T.s; off.z = -T.z + lift(it, 'z') / T.s + (st ? .1 : 0); if (st) off.x = (e.dim.w / 2) / T.s + .62 - T.x + lift(it, 'x') / T.s;
      /* step and bounce: the hips go from side to side, the feet stay where they stand */
      const by = -.050 * (1 - dip) * E, bx = .055 * sv * E; b.position.x += bx; b.position.y += by; b.rotation.set(.03, .16 * sway * E, -.05 * sv * E);
      const hop = s => .075 * Math.max(0, s * sv) * E; for (const s of [-1, 1]) { const H = s < 0 ? R.legR : R.legL, foot = V3(s * .150 - bx, -.98 + .175 - R.body.y - by + hop(s), .015), l0 = .195, l1 = .205; limb(N[s < 0 ? 'legR' : 'legL'], N[s < 0 ? 'shinR' : 'shinL'], H, l0, l1, foot, V3(s * .35, 0, 1), V3(s * .25, 0, 1), V3(s * .25, 0, 1)); }
      const bar = fract(B2 / 8 * p), up = sstep(.46, .56, bar) * sstep(1, .92, bar), y1 = .10 + .10 * dip * E;
      peace(-.455 + .03 * sway, .345 + .05 * dip * E, .275, .2 * sway); const lowA = V3(.40 + .03 * sway, .16 + .05 * dip, .20), hiA = V3(.46, .30 + y1, .25); arm(1, tg.lerpVectors(lowA, hiA, up), pl.set(1, -.6, -.4), V3(-.2, 0, 1), V3(.35, -.1, .8).lerp(V3(.12, 1, .05), up)); e.hit.squash(-.02 * k); e.hit.push(0, st ? 0 : -.008 * k, 0);
    }
    g.position.copy(off); h.rotation.x += -.02 + .075 * k; h.rotation.y += lookY * .8; h.rotation.z += -.085 * sway * E; h.position.y += .010 * dip * E;
    /* the tails follow a little later and swing further */
    const lag = Math.sin(v - 1.25) * E, lg2 = Math.sin(2 * v - 1.6) * E; for (const s of [-1, 1]) N[s < 0 ? 'tailR' : 'tailL'].rotation.set(-.05 + .05 * lg2, 0, .085 * sway * E - .13 * lag + s * (.05 + .035 * lg2));
    N.glShield.visible = !it.spec; N.glHeart.visible = it.spec === 'heart'; N.glOval.visible = it.spec === 'oval'; N.deck.visible = pose === 'dj'; if (m.mats.FuzzyS) { m.mats.FuzzyS.userData.fur.uLen.value = .026; m.mats.FluffS.userData.fur.uLen.value = .052; m.mats.FluffS.userData.fur.uDen.value = 74; } const F = m.mats.Face; if (F && F.userData.frames) { const n = e.cyc(3.2), t = fract(n * p + .30) * e.D / Math.max(1, n), fr = t < .05 ? 1 : t < .12 ? 2 : t < .17 ? 1 : 0; F.map = F.userData.frames[fr]; }
    if (m.mats.Glow) m.mats.Glow.emissiveIntensity = (1.7 + 1.6 * e.kick) * (it.glow ?? 1); for (const s of [-1, 1]) e.hit.light(va.set(s * .7 + off.x, .1 + off.y, .5 + off.z).clone(), PINK, .55, .10 + .30 * e.kick);
  },
};
