/* More living creatures for Logo 3D: a dancing lion, a lucky goat, a naga, a pumpkin king, a silver dragon, a fox mask, a demon, a tiger, a gorilla DJ, a shiba with pixel shades, a capybara, a frog, a fuzzy monster, an astronaut and an alien.
   They hold the name, look round, blink and breathe, and each one has a trick of its own. All of them were made for this tool.
   models3d.js adds them to its library. The shapes are the m-….glb files next to this one. */
import * as THREE from 'three';
import { topOf, pawAt, keyed, turned, once, RND } from './beast.js';

const TAU = Math.PI * 2, DEG = Math.PI / 180, clamp = (v, a, b) => Math.min(b, Math.max(a, v)), lerp = (a, b, t) => a + (b - a) * t, fract = x => x - Math.floor(x), sstep = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); }, bump = (x, a, b, c, d) => sstep(a, b, x) * (1 - sstep(c, d, x));
const WHITE = new THREE.Color('#ffffff'), V3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), C0 = new THREE.Color(), va = V3(), vb = V3(), vc = V3(), vD = V3(), vEu = new THREE.Euler();
const SHELLS = /iPhone|iPad|iPod|Android|Mobi/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1) ? 13 : 20;

/* ---------------------------------------------------------------- surfaces. aDuo.x: how much of the second colour, aDuo.y: how long the hair is */
export const DUO = {VD: 'attribute vec2 aDuo;varying vec2 vDuo;', V: 'vDuo=aDuo;', fn: 'uniform vec3 uTwo;varying vec2 vDuo;'}, TWO = 'CO=mix(CO,uTwo*vColor.rgb,smoothstep(.32,.68,vDuo.x));';
/* soft light from the upper left and the right, so that nothing goes black on a stage */
const WRAP = (a, b, c) => `{vec3 V0=normalize(vViewPosition),N=normalize(normal);float f=pow(1.-clamp(dot(N,V0),0.,1.),2.4),w=pow(.5+.5*dot(N,normalize(vec3(-.45,.75,.50))),2.),q=pow(.5+.5*dot(N,normalize(vec3(.85,.30,.30))),3.);totalEmissiveRadiance+=diffuseColor.rgb*(${a}+${b}*w+${b}*.45*q+${c}*f)*(1.-.45*clamp(dot(diffuseColor.rgb,vec3(.34)),0.,1.));}`;
const SPARK = 'float sp(vec3 n,vec3 v,vec3 l,float e){return pow(max(0.,dot(n,normalize(normalize(l)+v))),e);}';
export const CRIT_DETAIL = {
  kfur: {VD: 'attribute vec3 aComb;attribute vec2 aTone,aDuo;uniform float uNum;varying float vSh,vTo;varying vec3 vCo;varying vec2 vDuo;', V: 'vSh=(float(gl_InstanceID)+1.)/uNum;vTo=aTone.y;vCo=aComb;vDuo=aDuo;{vec3 fn0=normalize(normal);transformed+=(fn0*vSh*aTone.x+aComb*vSh*(.35+.65*vSh));if(aTone.x<.002)transformed-=fn0*.01;}',
    fn: 'uniform float uDen;uniform vec3 uTwo;varying float vSh,vTo;varying vec3 vCo;varying vec2 vDuo;',
    C: TWO + 'vec3 cd=normalize(vCo+vec3(1e-4));vec3 q=d-vCo*vSh*(.35+.65*vSh);vec3 cl=vec3(dn(q*24.),dn(q*24.+7.),dn(q*24.+13.))-.5;q+=cl*.026*vSh;vec3 q0=q-cd*dot(q,cd)*.45;float h=dn(q0*uDen)*.70+dn(q0*uDen*2.2+5.)*.30;float fa=smoothstep(-.09,.09,h-(.20+.50*vSh));if(fa<.06)discard;float st=dn((q-cd*dot(q,cd)*.90)*70.);float pa=dn(d*8.+4.);CO*=mix(mix(.88,.42,smoothstep(.12,.55,vDuo.y)),1.10,pow(vSh,.8))*(.72+.50*smoothstep(.25,.85,st))*(.82+.34*pa)*vTo;diffuseColor.a=fa;',
    R: 'RG=1.;', E: WRAP('.16', '.62', '.55')},
  kbase: {...DUO, C: TWO + 'CO*=mix(.95,.50,smoothstep(.10,.50,vDuo.y));', R: 'RG=.95;', E: WRAP('.10', '.30', '.10')},
  /* smooth skin: a little wet, soft light inside it */
  kskin: {...DUO, L: '.0030,.016', H: '(dn(d*120.)*.0009+df(d*34.)*.0026)', C: TWO + 'CO*=.86+.26*df(d*6.);', R: 'RG=clamp(RG+(df(d*9.)-.45)*.22,.08,1.);', E: WRAP('.14', '.50', '.45')},
  khide: {...DUO, L: '.0030,.016', H: '(dn(d*85.)*.0020+df(d*26.)*.0060)', C: TWO + 'CO*=.70+.55*df(d*9.);', R: 'RG=clamp(RG+(df(d*14.)-.45)*.35,.15,1.);', E: WRAP('.14', '.70', '.60')},
  /* lacquer: deep colour under a clear coat */
  klack: {...DUO, C: TWO, E: WRAP('.10', '.34', '.30')},
  /* chrome in two tones: bright stripes of light on dark */
  kchr: {...DUO, C: TWO, R: 'RG=clamp(RG+(1.-vColor.r)*.18,.04,1.);', E: '{vec3 V0=normalize(vViewPosition),N=normalize(normal),r=reflect(-V0,N);float a=smoothstep(.20,.44,r.y)*(1.-smoothstep(.60,.86,r.y)),b=smoothstep(.36,.60,-r.x+.25*r.y)*(1.-smoothstep(.74,.95,-r.x+.25*r.y)),f=pow(1.-clamp(dot(N,V0),0.,1.),2.5);totalEmissiveRadiance+=diffuseColor.rgb*(.16+.55*a+.40*b+.30*f)*mix(.4,1.,vColor.r);}'},
  /* an eye: white, iris with fine rays, pupil. uEye: iris, pupil (radians), how narrow the pupil is, glow */
  keye: {fn: SPARK + 'uniform vec3 uTwo;uniform vec4 uEye;', C: 'vec3 n=normalize(d);float a=acos(clamp(n.z,-1.,1.)),t=atan(n.y,n.x);float ir=1.-smoothstep(uEye.x-.03,uEye.x+.03,a),ry=.62+.55*dn(vec3(t*9.,a*5.,2.))+.35*dn(vec3(t*26.,a*3.,7.));vec2 pq=n.xy*vec2(uEye.z>0.?uEye.z:1.,uEye.z<0.?-uEye.z:1.);float pu=1.-smoothstep(sin(uEye.y)-.03,sin(uEye.y)+.03,length(pq));vec3 ic=uTwo*ry*mix(1.35,.55,smoothstep(uEye.x*.45,uEye.x,a));CO=mix(CO*mix(1.,.55,smoothstep(.75,1.35,a)),ic,ir);CO*=1.-.75*smoothstep(uEye.x*.84,uEye.x*.98,a)*ir;CO=mix(CO,vec3(.004),pu*ir);',
    E: '{vec3 V0=normalize(vViewPosition),N=normalize(normal),n=normalize(vDet);float a=acos(clamp(n.z,-1.,1.)),ir=1.-smoothstep(uEye.x-.03,uEye.x+.03,a);totalEmissiveRadiance+=diffuseColor.rgb*(.30+ir*uEye.w)+vec3(1.)*(smoothstep(.45,.62,sp(N,V0,vec3(-.45,.85,.75),150.))*1.5+.5*smoothstep(.4,.6,sp(N,V0,vec3(.55,-.35,.8),320.)));}'},
  /* polished dragon scales: bright on top, dark in the grooves */
  kscale: {...DUO, H: '(dn(d*95.)*.0008)', L: '.0030,.016', C: 'CO*=mix(.78,1.05,vDuo.x);', R: 'RG=clamp(RG+(1.-vDuo.x)*.10,.10,1.);', E: WRAP('.02', '.10', '.30')},
  /* the naga: rows of round scales, and gold plates down the throat (aDuo.y) */
  knaga: {...DUO, fn: DUO.fn + 'float nsc(vec2 p){float j=floor(p.y);for(int k=1;k>=0;k--){float r=j+float(k);vec2 f=vec2(fract(p.x+.5*mod(r,2.))-.5,p.y-r-.45);float l=length(f);if(l<.66)return smoothstep(.66,.30,l)*(.72+.28*clamp(.5-f.y,0.,1.));}return 0.;}', H: 'nsc(vec2(d.x,(d.y+d.z*.7)*.9)*34.)*.0044*(1.-vDuo.y)', L: '.0050,.022',
    C: 'float b=smoothstep(.30,.62,vDuo.y),h=nsc(vec2(d.x,(d.y+d.z*.7)*.9)*34.);CO=mix(CO*mix(.42,1.25,h),uTwo*vColor.rgb,b);', R: 'RG=clamp(RG+(1.-vColor.r)*.20,.10,1.);', E: WRAP('.05', '.26', '.42')},
  /* temple stone: grains, dark stains, a little moss */
  kstone: {...DUO, H: '(dn(d*90.)*.0030+df(d*22.)*.0100)', L: '.0040,.022', C: 'float q=df(d*6.),m=smoothstep(.56,.74,df(d*9.+4.));CO*=(.62+.75*q)*mix(.45,1.1,smoothstep(.25,.85,vColor.r));CO=mix(CO,vec3(.10,.13,.07),.45*m);', R: 'RG=.92;', E: WRAP('.08', '.34', '.22')},
  /* pumpkin: dark grooves, small pores. aDuo.y: the cut flesh inside, lit by the fire */
  krind: {...DUO, fn: 'uniform vec3 uTwo,uFire;uniform float uLit;varying vec2 vDuo;', H: '(dn(d*70.)*.0014+df(d*16.)*.0050)', L: '.0040,.022', C: 'CO=mix(CO*(.80+.42*df(d*8.)),uTwo,clamp(vDuo.x,0.,1.)*.78);CO=mix(CO,CO*.5+uFire*.35,vDuo.y);', R: 'RG=clamp(RG+(df(d*12.)-.45)*.30+vDuo.y*.3,.12,1.);', E: WRAP('.10', '.44', '.34') + 'totalEmissiveRadiance+=uFire*vec3(1.,.60,.22)*vDuo.y*vDuo.y*(.35+.65*vColor.r)*uLit;'},
  kfire: {fn: 'uniform vec3 uTwo;uniform float uLit;', E: '{vec3 V0=normalize(vViewPosition),N=normalize(normal);float f=clamp(dot(N,V0),0.,1.);vec3 c=uTwo*vec3(1.,.72,.35);totalEmissiveRadiance+=mix(c*.75,mix(c,vec3(1.,.78,.25),.5)*1.9,f*f)*uLit;}'},
  /* a cut star: every side is either in the light or in the dark, and the middle shines */
  kstar: {E: '{vec3 V0=normalize(vViewPosition),N=normalize(normal);float a=smoothstep(-.15,.75,dot(N,normalize(vec3(-.62,.62,.48)))),b=smoothstep(.55,.95,dot(N,normalize(vec3(.70,.10,.70)))),g=exp(-dot(vDet.xy,vDet.xy)*26.);totalEmissiveRadiance+=diffuseColor.rgb*(.24+1.05*a*a+.35*b+.9*g);}'},
  /* horn that changes colour towards its tip */
  khorn: {...DUO, H: '(dn(d*vec3(70.,24.,70.))*.0024)', L: '.0030,.016', C: 'CO=mix(CO,uTwo*vColor.rgb,smoothstep(.15,.95,vDuo.x));', R: 'RG=clamp(RG+(1.-vColor.r)*.25,.06,1.);', E: WRAP('.06', '.26', '.35')},
  /* the eye of a dragon: light with a slit in it. The place on the eye is stored in the shape */
  kslit: {...DUO, E: '{vec2 q=vDuo-.5;float a=clamp(1.-q.y*q.y/.053,0.,1.),s=smoothstep(-.012,.012,abs(q.x)-.048*pow(a,.65));totalEmissiveRadiance*=mix(.0,1.,s)*(.75+.6*smoothstep(.5,.1,abs(q.x)));}'},
  /* a dark shiny bead: animal eyes, the big eyes of the alien */
  kbead: {fn: SPARK + 'uniform vec3 uTwo;', E: '{vec3 V0=normalize(vViewPosition),N=normalize(normal);float f=pow(1.-clamp(dot(N,V0),0.,1.),3.);float lo=pow(max(0.,dot(N,normalize(vec3(.15,-.75,.55)))),3.);totalEmissiveRadiance+=uTwo*(.10*f+.34*lo)+vec3(1.)*(smoothstep(.35,.60,sp(N,V0,vec3(-.45,.85,.75),120.))*1.7+.45*smoothstep(.4,.6,sp(N,V0,vec3(.6,-.2,.8),260.)));}'},
  /* pixel shades: black, with white steps of light */
  kpix: {E: '{vec3 N=normalize(vDet*0.+normal);vec2 c=floor(vDet.xy/vec2(.03216,.0335)+.5);float x=c.x<0.?c.x+12.:c.x,g=x-c.y,k=step(.5,x);float w=(abs(g-5.)<.5||abs(g-7.)<.5)?1.:0.;w*=step(-2.5,c.y)*step(c.y,-.5)*k;totalEmissiveRadiance+=vec3(1.)*w*.95*smoothstep(.3,.8,N.z);}'},
  /* the visor: a mirror that runs from gold to violet, with stars and a planet of light in it */
  kvisor: {fn: SPARK + 'uniform vec3 uTwo;', E: '{vec3 V0=normalize(vViewPosition),N=normalize(normal),r=reflect(-V0,N);float h=r.y*.5+.5,f=pow(1.-clamp(dot(N,V0),0.,1.),2.);vec3 a=mix(uTwo*.10,uTwo*.85,smoothstep(.42,.60,h)*(1.-smoothstep(.60,.95,h)));a+=mix(vec3(.9,.35,1.),vec3(.25,.75,1.),h)*.55*f;vec3 s=floor(r*26.);float st=step(.972,dh(s))*smoothstep(.45,.0,length(fract(r*26.)-.5));a+=vec3(1.)*st*.9;float pl=smoothstep(.93,.945,dot(r,normalize(vec3(.62,.50,.60))));a+=uTwo*pl*.55;a+=vec3(1.)*(smoothstep(.30,.60,sp(N,V0,vec3(-.60,.80,.60),70.))*1.0);totalEmissiveRadiance+=a;}'},
};
export const TWO_U = (m, c, x) => { m.userData.two = {uTwo: {value: new THREE.Color(c)}, ...x}; const old = m.onBeforeCompile; m.onBeforeCompile = function (q, g) { old.call(this, q, g); Object.assign(q.uniforms, m.userData.two); }; return m; };
/* the colours: [first, second] for every creature and look. '' = as it comes */
const PAL = {
  wyrm: {'': ['#dfe1e8', '#8f949f'], black: ['#24262e', '#2b2d35'], ice: ['#b4cdf0', '#2c7fc4'], gold: ['#e0a032', '#8a4f0c'], red: ['#a8141b', '#3a0407']},
  shiba: {'': ['#b8783f', '#f6e6d0'], black: ['#1d1a1a', '#c79a68'], white: ['#efe7dc', '#ffffff'], chrome: ['#d5d9e2', '#8d93a0']},
  capy: {'': ['#8a5a32', '#4c2f1a'], sand: ['#c8985f', '#8a5f38'], grey: ['#77706a', '#3b3734'], chrome: ['#d5d9e2', '#8d93a0']},
  frog: {'': ['#4fae2e', '#e9f2b0'], blue: ['#1f6ee0', '#0b0d1c'], gold: ['#f0a516', '#fff0c0'], pink: ['#ff6fb0', '#ffe3ef'], chrome: ['#d5d9e2', '#8d93a0']},
  kitsune: {'': ['#ebe6de', '#c3121f'], black: ['#0d0d12', '#d31a2a'], neon: ['#0c0e16', '#19d3ff'], gold: ['#0e0c0a', '#e3a83a'], chrome: ['#d5d9e2', '#6d7380']},
  oni: {'': ['#b3101a', '#2a0508'], blue: ['#123f9e', '#050d24'], black: ['#101014', '#33343c'], white: ['#ece6dc', '#a5121c'], chrome: ['#d5d9e2', '#6d7380']},
  tiger: {'': ['#e07a18', '#fff4e4'], white: ['#dedbd6', '#efebe4'], black: ['#23242b', '#4a4d58'], chrome: ['#d5d9e2', '#8d93a0']},
  gorilla: {'': ['#26272d', '#15151a'], silver: ['#747a85', '#1b1c20'], gold: ['#b9781c', '#3a2205'], chrome: ['#d5d9e2', '#8d93a0']},
  fuzz: {'': ['#ff4f9e', '#ffe9c9'], violet: ['#8440ff', '#ffeede'], lime: ['#8be000', '#fff6d6'], blue: ['#1fa4ff', '#fff0dc'], black: ['#1d1c24', '#f3e8dc'], chrome: ['#d5d9e2', '#8d93a0']},
  astro: {'': ['#eef0f4', '#9aa0ab'], black: ['#15161b', '#3b3e48'], orange: ['#ff6a1a', '#e9ebf0'], chrome: ['#dfe3ea', '#7d8390']},
  lion: {'': ['#c60f14', '#fff3df'], gold: ['#e39a17', '#fff6e0'], black: ['#15151b', '#f4efe6'], green: ['#0c7a3f', '#fff6df'], pink: ['#ff4f93', '#fff1f5'], blue: ['#1746c8', '#f2f6ff'], chrome: ['#d5d9e2', '#8d93a0']},
  goat: {'': ['#ece3d6', '#fff8ec'], gold: ['#dd9b3a', '#ffe2a8'], black: ['#1d1b20', '#4a4650'], red: ['#b5261c', '#f08a3c'], chrome: ['#d5d9e2', '#8d93a0']},
  naga: {'': ['#0e8a5c', '#f0a834'], gold: ['#d98f22', '#ffe3a0'], stone: ['#8f8676', '#a79d8b'], blue: ['#1a55cf', '#f0b04a'], black: ['#1b1d25', '#e6a532'], silver: ['#cdd2dd', '#f4f6fb']},
  jack: {'': ['#ee6a0c', '#6b2504'], white: ['#e9e2d4', '#8d7f6a'], black: ['#1a171d', '#050407'], green: ['#5f9a1e', '#1d3a08'], violet: ['#7a35d6', '#220a4a'], chrome: ['#d5d9e2', '#3a3f4a']},
  alien: {'': ['#9fb0a6', '#64776c'], green: ['#63d42a', '#2f7d12'], violet: ['#8f6bff', '#3f2aa0'], black: ['#16181d', '#2e323b'], chrome: ['#d5d9e2', '#8d93a0']},
};
const pal = c => { const p = PAL[c.cid] || {}; return p[c.kind] || p[''] || ['#cccccc', '#888888']; };
const IRIS = {tiger: [.62, .20, 1, 1.6], gorilla: [.66, .26, 1, .55], fuzz: [.74, .36, 1, .5], frog: [.92, .50, -1.8, .22], oni: [.50, .15, 1, 2.2], lion: [.86, .50, 1, .75], goat: [.95, .40, -2.3, .55]};
export const critSurf = mk => ({
  KFur: c => TWO_U(mk({color: pal(c)[0], metalness: 0, roughness: .95, envMapIntensity: .4}, 'kbase'), pal(c)[1]),
  KFurS: c => { const m = TWO_U(mk({color: pal(c)[0], metalness: 0, roughness: 1, envMapIntensity: .45}, 'kfur'), pal(c)[1], {uNum: {value: SHELLS}, uDen: {value: 175}}); m.alphaToCoverage = true; return m; },
  KSkin: c => TWO_U(mk({color: pal(c)[0], metalness: 0, roughness: .36, clearcoat: .7, clearcoatRoughness: .22, envMapIntensity: .9}, 'kskin'), pal(c)[1]),
  KHide: c => TWO_U(mk({color: pal(c)[1], metalness: .1, roughness: .42, clearcoat: .45, clearcoatRoughness: .3, envMapIntensity: 1.1}, 'khide'), pal(c)[0]),
  KScale: c => TWO_U(mk({color: pal(c)[0], metalness: .78, roughness: .25, clearcoat: .8, clearcoatRoughness: .10, envMapIntensity: 1.15}, 'kscale'), pal(c)[1]),
  KNose: () => mk({color: '#b9584a', metalness: 0, roughness: .34, clearcoat: .8, clearcoatRoughness: .2, emissive: '#3a0f0a', emissiveIntensity: .35}, 'leather'),
  KGrill: () => mk({color: '#ffc043', metalness: 1, roughness: .16, envMapIntensity: 2.2, emissive: '#c47a0c', emissiveIntensity: .55}, 'chrome'),
  KHorn: c => { const a = new THREE.Color(pal(c)[0]).lerp(WHITE, c.kind === 'black' || c.kind === 'red' ? .12 : .30), b = c.kind === 'ice' ? '#1590ff' : c.kind === 'black' ? '#8d929e' : c.kind === 'red' ? '#e6a532' : a; return TWO_U(mk({color: a, metalness: .80, roughness: .20, clearcoat: .4, clearcoatRoughness: .1, envMapIntensity: 1.35}, 'khorn'), b); },
  KSlit: c => { const m = TWO_U(mk({color: '#000000', metalness: 0, roughness: .15, clearcoat: 1, clearcoatRoughness: .03}, 'kslit'), c.c2); m.emissive = new THREE.Color(c.c2); m.emissiveIntensity = 3; return m; },
  KLack: c => TWO_U(mk({color: pal(c)[0], metalness: 0, roughness: .20, clearcoat: 1, clearcoatRoughness: .05, envMapIntensity: 1.05}, 'klack'), pal(c)[1]),
  KChr: c => TWO_U(mk({color: pal(c)[0], metalness: 1, roughness: .10, envMapIntensity: 1.25}, 'kchr'), pal(c)[1]),
  KStar: () => { const m = mk({color: '#e6e9f0', metalness: 1, roughness: .10, envMapIntensity: 1.3}, 'kstar'); m.flatShading = true; return m; },
  KStarG: () => { const m = mk({color: '#e8ac3e', metalness: 1, roughness: .12, envMapIntensity: 1.3}, 'kstar'); m.flatShading = true; return m; },
  KGold: () => mk({color: '#e6a532', metalness: 1, roughness: .13, envMapIntensity: 1.5, emissive: '#5a3204', emissiveIntensity: .35}, 'chrome'),
  /* a brighter gold for the festival creatures: stripes of light on it, so it never turns brown on a dark stage */
  KGoldB: () => TWO_U(mk({color: '#f0aa30', metalness: 1, roughness: .15, envMapIntensity: 1.7}, 'kchr'), '#f0aa30'),
  KChr2: c => mk({color: c.kind === 'gold' ? '#d9a13a' : '#c9ccd6', metalness: 1, roughness: .12, envMapIntensity: 1.45}, 'chrome'),
  KPad: () => mk({color: '#131418', metalness: 0, roughness: .55, clearcoat: .3, clearcoatRoughness: .5, envMapIntensity: .9}, 'leather'),
  KNail: () => mk({color: '#2a2625', metalness: 0, roughness: .22, clearcoat: 1, clearcoatRoughness: .1, envMapIntensity: 1.2}, 'leather'),
  KTooth: () => mk({color: '#f6efe0', metalness: 0, roughness: .20, clearcoat: 1, clearcoatRoughness: .05, emissive: '#6e675a', emissiveIntensity: .45}, 'leather'),
  KNone: () => { const m = mk({color: '#000000'}, 'chrome'); m.visible = false; return m; },
  KEye: c => TWO_U(mk({color: '#f4f1ea', metalness: 0, roughness: .10, clearcoat: 1, clearcoatRoughness: .03, envMapIntensity: .8}, 'keye'), c.c2, {uEye: {value: new THREE.Vector4(...(IRIS[c.cid] || [.7, .3, 1, .5]))}}),
  KBead: c => TWO_U(mk({color: '#0a0706', metalness: 0, roughness: .06, clearcoat: 1, clearcoatRoughness: .02, envMapIntensity: 1.1}, 'kbead'), c.cid === 'alien' ? c.c2 : '#4a2410'),
  KGlow: c => { const m = mk({color: '#000000', metalness: 0, roughness: .3}, 'chrome'); m.emissive = new THREE.Color(c.c2); m.emissiveIntensity = 3; return m; },
  KPix: () => mk({color: '#060607', metalness: 0, roughness: .22, clearcoat: 1, clearcoatRoughness: .05, envMapIntensity: 1.1}, 'kpix'),
  KNaga: c => TWO_U(mk({color: pal(c)[0], metalness: .62, roughness: .24, clearcoat: .8, clearcoatRoughness: .12, envMapIntensity: 1.1}, 'knaga'), pal(c)[1]),
  KStone: c => TWO_U(mk({color: pal(c)[0], metalness: 0, roughness: .92, envMapIntensity: .6}, 'kstone'), pal(c)[1]),
  KStoneL: c => TWO_U(mk({color: pal(c)[1], metalness: 0, roughness: .9, envMapIntensity: .6}, 'kstone'), pal(c)[1]),
  KGem: () => mk({color: '#e0102a', metalness: .2, roughness: .05, clearcoat: 1, clearcoatRoughness: .02, emissive: '#c00418', emissiveIntensity: .55}, 'chrome'),
  KRed: () => mk({color: '#d3121c', metalness: 0, roughness: .48, sheen: 1, sheenColor: '#ff8d7a', sheenRoughness: .35, emissive: '#5c0408', emissiveIntensity: .6}, 'leather'),
  KRind: c => TWO_U(mk({color: pal(c)[0], metalness: c.kind === 'chrome' ? 1 : 0, roughness: c.kind === 'chrome' ? .12 : .34, clearcoat: .45, clearcoatRoughness: .25, envMapIntensity: 1}, 'krind'), pal(c)[1], {uFire: {value: new THREE.Color(c.c2)}, uLit: {value: 1}}),
  KFire: c => TWO_U(mk({color: '#000000', metalness: 0, roughness: 1}, 'kfire'), c.c2, {uLit: {value: 1}}),
  KStalk: () => mk({color: '#6f7a2c', metalness: 0, roughness: .6, emissive: '#1d2308', emissiveIntensity: .6}, 'bone'),
  KHat: () => mk({color: '#241a34', metalness: 0, roughness: .86, sheen: 1, sheenColor: '#7d62b8', sheenRoughness: .45, emissive: '#1c1230', emissiveIntensity: .55}, 'cloth'),
  KBand: c => mk({color: c.kind === 'violet' ? '#ff7a12' : '#7f28e6', metalness: .1, roughness: .28, clearcoat: .8, clearcoatRoughness: .15, emissive: c.kind === 'violet' ? '#7a2c00' : '#3a0a80', emissiveIntensity: .6}, 'leather'),
  KBone: () => mk({color: '#efe3c6', metalness: 0, roughness: .42, clearcoat: .35, clearcoatRoughness: .3, emissive: '#5c5340', emissiveIntensity: .5}, 'bone'),
  KPink: () => mk({color: '#ff7f9a', metalness: 0, roughness: .34, clearcoat: .8, clearcoatRoughness: .15, emissive: '#7a1c30', emissiveIntensity: .35}, 'lips'),
  KDark: () => mk({color: '#16090b', metalness: 0, roughness: .5}, 'leather'),
  KOrange: () => mk({color: '#ff8a12', metalness: 0, roughness: .42, clearcoat: .6, clearcoatRoughness: .25, emissive: '#a63c00', emissiveIntensity: .38}, 'leather'),
  KLeaf: () => mk({color: '#3f9a24', metalness: 0, roughness: .4, clearcoat: .5, clearcoatRoughness: .2, emissive: '#153f08', emissiveIntensity: .5}, 'leather'),
  KVisor: c => TWO_U(mk({color: '#0b0910', metalness: .9, roughness: .04, clearcoat: 1, clearcoatRoughness: .01, envMapIntensity: 1.3}, 'kvisor'), c.c2),
});
const MET = {KRind: 'KRind', KFur: 'KChr', KFurS: 'KNone', KSkin: 'KChr', KHide: 'KChr', KLack: 'KChr'};
export const CRIT_KINDS = Object.fromEntries(Object.keys(PAL).map(k => [k, {chrome: MET}]));

/* ---------------------------------------------------------------- who they are.
   top: how high the head sits over the letters, z: how far behind them, tall: the space it needs, hs: size of the hands, R/L: where the hands want to be (half widths of the name),
   fur: length of the hair, nose: where the hair starts, lid: [open, closed, side turn], mood: how it looks round, jaw: how far it opens, neck: where the neck hangs */
const CFG = {
  wyrm: {top: .170, z: -.47, nod: .35, tall: .62, hs: 1, R: -.58, L: .44, mood: 'proud', jaw: .26, jaw0: .03, blinkY: 1, push: .30, neck: [0, -.04, -.01], hold: -.012},
  shiba: {top: .035, z: -.13, tall: .62, hs: .92, R: -.52, L: .50, fur: .052, nose: [0, .18, .10], lid: [1.05, .72, .34], mood: 'curious', jaw: .16, jaw0: .07, neck: [0, .02, -.02]},
  capy: {top: .030, z: -.18, tall: .68, hs: .92, R: -.50, L: .52, fur: .044, nose: [0, .16, .16], lid: [.30, .78, .62], mood: 'chill', jaw: .05, jaw0: 0, neck: [0, .02, -.02]},
  frog: {top: .010, z: -.15, tall: .46, hs: 1, R: -.56, L: .56, lid: [1.12, .85, .30], mood: 'curious', jaw: 0, jaw0: 0, neck: [0, .02, 0]},
  kitsune: {top: .045, z: -.14, tall: .78, hs: .92, R: -.50, L: .50, fur: .060, nose: [0, .16, .16], mood: 'spirit', jaw: 0, jaw0: 0, neck: [0, .02, -.02], blinkY: 1},
  oni: {top: .080, z: -.15, tall: .78, hs: .86, R: -.56, L: .56, fur: .085, nose: [0, .16, .16], lid: [.24, .80, .20, .42], mood: 'proud', jaw: .22, jaw0: .05, neck: [0, .02, -.02]},
  tiger: {top: .062, z: -.15, tall: .68, hs: 1, R: -.52, L: .52, fur: .050, nose: [0, .17, .14], lid: [.40, .80, .26, .34], mood: 'proud', jaw: .46, jaw0: .03, neck: [0, .02, -.02]},
  gorilla: {top: .040, z: -.16, tall: .72, hs: 1, R: -.56, L: .56, fur: .042, nose: [0, .16, .14], lid: [.34, .80, .18, .10], mood: 'cool', jaw: .11, jaw0: .035, neck: [0, .02, -.03]},
  fuzz: {top: .020, z: -.16, tall: .74, hs: 1, R: -.52, L: .52, fur: .085, nose: [0, .24, .10], lid: [.74, .82, .16], mood: 'curious', jaw: .12, jaw0: 0, neck: [0, .02, 0]},
  lion: {top: .135, z: -.17, tall: .92, hs: 1, R: -.56, L: .56, fur: .070, nose: [0, .20, .12], lid: [.62, .74, .10], mood: 'curious', jaw: .30, jaw0: .02, neck: [0, .02, -.03]},
  goat: {top: .060, z: -.16, tall: .74, hs: 1, R: -.50, L: .50, fur: .046, nose: [0, .20, .14], lid: [.52, .80, .55], mood: 'cool', jaw: .09, jaw0: 0, neck: [0, .02, -.02]},
  naga: {top: .005, z: -.27, nod: .3, tall: .78, hs: 1, R: -.5, L: .5, mood: 'spirit', jaw: .16, jaw0: -.02, neck: [0, .0, 0], push: .34},
  jack: {top: .030, z: -.15, tall: .92, hs: 1, R: -.56, L: .56, mood: 'proud', jaw: .20, jaw0: 0, neck: [0, .02, -.03]},
  astro: {top: .050, z: -.20, tall: .66, hs: 1, R: -.54, L: .54, mood: 'chill', jaw: 0, jaw0: 0, neck: [0, .02, 0]},
  alien: {top: .040, z: -.16, tall: .76, hs: 1, R: -.54, L: .54, mood: 'spirit', jaw: 0, jaw0: 0, neck: [0, .02, 0], blinkY: 1},
};
const KL = {black: 'Black', white: 'White', silver: 'Silver', ice: 'Ice blue', gold: 'Gold', red: 'Red', blue: 'Blue', pink: 'Pink', grey: 'Grey', sand: 'Sand', neon: 'Neon', lime: 'Lime', orange: 'Orange', green: 'Green', violet: 'Violet', stone: 'Temple stone', chrome: 'Chrome'};
/* how big it stands behind the name */
const SIZE = {naga: 1.72, lion: 1.24, jack: 1.26, wyrm: 1.30, astro: 1.34, alien: 1.28, frog: 1.30};
const make = (id, n, c2, first, d, x = {}) => ({exact: 1, free: 1, n, d, c1: '', c2, o: ['spin', 'glow'], hits: 1, touch: 1, sp: 'Motion', x: 1,
  opts: [['kind', 'Colour', [['', first], ...Object.keys(PAL[id]).filter(k => k).map(k => [k, KL[k]])]], ...(x.opts || []), ...(x.nohands ? [] : [['claws', 'Hands', [['', 'Rest on the letters'], ['none', 'No hands']]]])],
  togs: [['turn', 'The name spins once'], ['drift', 'Slow drift of the whole scene'], ...(x.togs || [])], def: {turn: true, drift: true, follow: false, ...(x.def || {})},
  spot: L => ({x: 0, y: 0, z: 0, s: clamp(Math.min(L.w * (SIZE[id] || 1.32), L.h * (x.tall || 4.3)), .6, x.tall ? 4.4 : 3.4)})});
export const CRIT_LIB = {
  wyrm: make('wyrm', 'Silver Dragon', '#3fb4ff', 'Silver', 'A big silver dragon with a crown of horns. Its claws hold the letters, it looks round and opens its jaws. Silver and ice blue stay bright on LED walls.'),
  tiger: make('tiger', 'Tiger', '#ffd23f', 'Orange', 'A tiger with real fur, long fangs and bright eyes. It stares, then shows its teeth.'),
  gorilla: make('gorilla', 'Gorilla DJ', '#ff8a1e', 'Black', 'A gorilla with big headphones and gold teeth. It nods to the music.', {togs: [['phones', 'Headphones']], def: {phones: true}}),
  kitsune: make('kitsune', 'Fox Mask', '#ff2b3c', 'White and red', 'A fox spirit behind a painted mask, with glowing eyes and soft fur. Anime style.'),
  oni: make('oni', 'Oni Demon', '#ffc31e', 'Red', 'A demon with a lacquer face, gold horns, big fangs and a wild mane. It laughs without a sound. Anime style.'),
  shiba: make('shiba', 'Cool Shiba', '#ffffff', 'Red', 'A happy shiba that tilts its head. The pixel shades come down from above and land on its nose. Meme style.', {opts: [['shades', 'Pixel shades', [['', 'Come down'], ['on', 'Always on'], ['none', 'Off']]]]}),
  capy: make('capy', 'Chill Capybara', '#ffffff', 'Brown', 'The most relaxed animal there is, with an orange on its head. Nothing can bother it. Meme style.', {togs: [['orange', 'Orange on its head']], def: {orange: true}}),
  frog: make('frog', 'Big Eye Frog', '#ffc71e', 'Green', 'A shiny frog with huge eyes that blink one after the other. Its throat moves as it breathes.'),
  fuzz: make('fuzz', 'Fuzzy Monster', '#35e0ff', 'Pink', 'A fluffy little monster with a wide grin, crooked teeth and small horns. Cartoon toy style.'),
  astro: make('astro', 'Astronaut', '#ffb43a', 'White', 'An astronaut with a mirror visor that holds your name. Stars run over the glass.', {togs: [['floaty', 'Floats more']]}),
  alien: make('alien', 'Y2K Alien', '#7dff5a', 'Grey', 'A little alien with big black eyes and long fingers, like the stickers from the year 2000.'),
  lion: make('lion', 'Lion Dance', '#ffb01e', 'Red and white', 'A dancing lion for Chinese New Year. It blinks, snaps its mouth, and its ears and pompoms bounce.'),
  goat: make('goat', 'Lucky Goat', '#ffb01e', 'White and gold', 'The animal of the year 2027, with curled gold horns, red tassels and a lucky coin. For Chinese and Khmer New Year.', {togs: [['tassel', 'Red tassels']], def: {tassel: true}}),
  naga: make('naga', 'Naga', '#ffb52e', 'Green and gold', 'The seven-headed guardian from the old bridges and temples. It spreads its hood behind the name, and the heads sway one after the other. For Khmer New Year and the Water Festival.', {nohands: 1, tall: 5.4}),
  jack: make('jack', 'Pumpkin King', '#ff9a1a', 'Orange', 'A carved pumpkin with fire inside, a witch hat and hands of bone. Its grin opens and the light flickers. For Halloween.', {togs: [['hat', 'Witch hat']], def: {hat: true}}),
  ystars: {exact: 1, free: 1, n: 'Y2K Stars', d: 'Five sharp chrome stars round the name. They swing and flash slowly. They go well with the living creatures.', c1: '', c2: '#ffffff', o: ['spin'], sp: 'Motion', x: 1, opts: [['many', 'How many', [['', 'Five'], ['3', 'Three'], ['2', 'Two']]], ['kind', 'Colour', [['', 'Chrome'], ['gold', 'Gold'], ['glow', 'Glowing']]]], togs: [], def: {follow: false}, spot: L => ({x: 0, y: 0, z: 0, s: L.w})},
};
Object.assign(CRIT_KINDS, {ystars: {gold: {KStar: 'KStarG'}, glow: {KStar: 'KGlow'}}});
CRIT_KINDS.kitsune = {...CRIT_KINDS.kitsune}; CRIT_KINDS.wyrm = {}; CRIT_KINDS.naga = {stone: {KNaga: 'KStone', KGoldB: 'KStoneL', KTooth: 'KStoneL', KPink: 'KStone', KGem: 'KGlow'}, silver: {KGoldB: 'KChr2'}};
/* the creatures of the festivals. fest.js lists them with the rest of its set */
export const CRIT_FEST = ['lion', 'goat', 'naga', 'jack'];
export const CRIT_BEASTS = ['wyrm', 'tiger', 'gorilla'], CRIT_GROUP = ['Anime, meme and cartoon', ['kitsune', 'oni', 'shiba', 'capy', 'frog', 'fuzz', 'astro', 'alien']];

/* ---------------------------------------------------------------- building them */
function build(m) {
  const N = m.nodes, S = m.special, c = S.cfg = CFG[m.id], hp = N.head.userData.home; S.head = new THREE.Group(); m.root.add(S.head); S.head.add(N.head); N.head.position.set(0, 0, 0); S.home = {};
  for (const k in N) if (!/^(head|neck|hand[LR]|body|root)$/.test(k)) { N.head.add(N[k]); N[k].position.copy(N[k].userData.home).sub(hp); S.home[k] = N[k].position.clone(); }
  S.grip = new THREE.Group(); m.root.add(S.grip); for (const k of ['handL', 'handR']) if (N[k]) { S.grip.add(N[k]); N[k].position.set(0, 0, 0); }
  if (c.fur) grow(m, c); m.box = new THREE.Box3(V3(-1, -1, -1), V3(1, 1, 1));
  m.reach = e => { const M = e.M.elements, W = e.dim.w / 2 / e.k, H = e.dim.h / 2 / e.k, x = -M[12] / e.k, y = -M[13] / e.k; return new THREE.Box3(V3(Math.min(x - W, -.36), y - H, -.4), V3(Math.max(x + W, .36), Math.max(y + H, topOf(e, 0, .15) + c.tall), .3)); };
}
/* grows the fur: it lies away from the nose and hangs down a little. How long it is, is stored in the shape */
function grow(m, c) {
  const N = m.nodes, L = [], p = V3(), n = V3(), f = V3(), no = V3(...c.nose); for (const k in N) for (const o of N[k].children) if (o.isMesh && o.userData.surf === 'KFur') L.push([o, k]);
  for (const [o, k] of L) {
    const P = o.geometry.attributes.position, Q = o.geometry.attributes.normal, U = o.geometry.attributes.aDuo, A = new Float32Array(P.count * 3), T = new Float32Array(P.count * 2), h = N[k].userData.home, sg = /L$/.test(k) ? 1 : -1;
    for (let i = 0; i < P.count; i++) {
      p.fromBufferAttribute(P, i); n.fromBufferAttribute(Q, i); const len = c.fur * (U ? U.getY(i) : 1);
      if (/^ear/.test(k)) f.set(sg * .55, .75, -.10 + .2 * n.z); else if (/^hand/.test(k)) f.set(p.x * 2.5, -.35, .8); else if (k === 'neck') f.set(p.x * .8 + .12 * Math.sin(p.y * 31), -1, .15);
      else { p.add(h); f.copy(p).sub(no); f.z *= .75; f.normalize(); f.y -= .40; f.x += .16 * Math.sin(p.y * 23 + p.x * 11); f.y += .14 * Math.sin(p.x * 27 + p.z * 9); }
      f.addScaledVector(n, -f.dot(n)); if (f.lengthSq() > 1e-6) f.normalize(); A[i * 3] = f.x * len * .95; A[i * 3 + 1] = f.y * len * .95; A[i * 3 + 2] = f.z * len * .95; T[i * 2] = len * .62; T[i * 2 + 1] = 1;
    }
    const g = new THREE.BufferGeometry(); g.setIndex(o.geometry.index); for (const a in o.geometry.attributes) g.setAttribute(a, o.geometry.attributes[a]); g.setAttribute('aComb', new THREE.BufferAttribute(A, 3)); g.setAttribute('aTone', new THREE.BufferAttribute(T, 2)); m.own.push(g);
    const q = new THREE.InstancedMesh(g, o.material, SHELLS), I = new THREE.Matrix4(); for (let i = 0; i < SHELLS; i++) q.setMatrixAt(i, I); q.userData.surf = 'KFurS'; q.userData.noShade = true; q.frustumCulled = false; q.castShadow = false; q.name = 'fur'; o.parent.add(q);
  }
}
const IDS = Object.keys(CFG);
export const CRIT_SETUP = {...Object.fromEntries(IDS.map(k => [k, build])), ystars(m) { m.box = new THREE.Box3(V3(-1, -1, -1), V3(1, 1, 1)); m.reach = e => { const H = e.dim.h / 2 / e.k; return new THREE.Box3(V3(-1, -Math.max(H, .5), -.4), V3(1, Math.max(H, .6), .4)); }; }};

/* ---------------------------------------------------------------- how they live. [seconds of the round, …] */
/* the whole scene, degrees: turn, tip, roll */
const WAY = [[0, 0, 1, 0], [3, 10, 3, -1], [6, 14, -2, -1.5], [8.8, 5, -4, 0], [11.5, -6, 1, 1], [14.5, -15, 3, 2], [17.5, -10, -3, 1], [20, -2, 0, 0]];
/* the head, on top of that (radians): turn, nod, tilt */
const MOOD = {
  curious: [[0, 0, 0, 0], [2, .16, .02, .02], [4, .06, .05, .24], [6.4, .02, .05, .27], [8.2, -.04, 0, .02], [10.6, 0, .12, 0], [13, -.15, 0, -.04], [15.4, -.07, .04, -.22], [17.4, -.04, .04, -.24], [19.6, 0, 0, -.02]],
  chill: [[0, 0, 0, 0], [3.5, .14, .03, .04], [7, .10, .06, .06], [10.5, -.02, .02, 0], [14.5, -.15, .03, -.05], [18.5, -.08, .05, -.05]],
  proud: [[0, 0, .02, 0], [2.2, .20, .03, -.05], [4.6, .22, .08, -.05], [7.6, 0, .12, 0], [10.4, .05, -.02, .02], [12.8, -.20, .03, .05], [14.6, -.16, .05, .04], [16.2, 0, -.14, 0], [18, 0, -.10, 0], [20, 0, .04, 0]],
  cool: [[0, 0, .02, 0], [2.6, .12, .04, .06], [5.4, .16, .06, .09], [8.2, 0, .04, 0], [11, -.04, .02, -.02], [14, -.14, .05, -.08], [17, -.10, .04, -.08], [19.6, 0, .03, 0]],
  spirit: [[0, 0, 0, 0], [3, .08, .02, .14], [6.2, .12, .05, .20], [9, 0, .02, 0], [12, -.05, .06, -.06], [15, -.12, .03, -.18], [18.4, -.06, 0, -.12]],
};
/* when it blinks: [second, how long] */
const BLINK = {curious: [[1.1, .24], [5.3, .24], [5.75, .22], [9.1, .28], [13.9, .26], [18.6, .30]], chill: [[1.6, .8], [6.6, 1.1], [12.6, .9], [17.6, 1.2]], proud: [[1, .26], [7.9, .40], [12, .26], [19.4, .34]], cool: [[2, .40], [7.7, .50], [12.5, .34], [18.6, .46]], spirit: [[1.4, .34], [8, .40], [13.4, .34], [19.2, .40]]};
function act(m, p, e) {
  const S = m.special, N = m.nodes, c = S.cfg, id = m.id, it = e.it, G = it.glow ?? 1, E = it.speed2 ?? 1, u = fract(once(e) * p), t = u * RND, w = TAU * u, s = e.k || 1, M = e.M ? e.M.elements : null, d2 = (e.dim.d || .16) / 2 / s, ox = M ? -M[12] / s : 0, oy = M ? -M[13] / s : 0, oz = M ? -M[14] / s : 0, W = e.dim.w / 2 / s, br = Math.sin(5 * w), slow = Math.sin(3 * w + 1);
  const [Y, X, R] = it.drift === false ? [0, 0, 0] : keyed(WAY, u).map(v => v * DEG), spin = it.turn !== false, sp = spin ? -turned(u) * DEG : 0, go = spin ? bump(t, 8.95, 9.45, 10.05, 10.7) : 0, away = spin ? bump(t, 7.3, 8.5, 10.9, 12.2) : 0;
  /* the name drifts with the scene and turns round once. Then it comes forward, so that it clears the head */
  e.hit.spin(X, Y + sp, 0, R); e.hit.push(0, 0, (.42 + (c.push || 0)) * go * s);
  const nod = id === 'gorilla' ? .05 * Math.cos(TAU * Math.max(2, Math.round(e.B / 2)) * p) * (1 - go) * Math.min(1.5, E) : 0, lift = it.floaty ? 2.4 : 1, top = topOf(e, 0, .15), [ly, lx0, lz] = keyed(MOOD[c.mood], u), lx = lx0 * (lx0 > 0 ? c.nod ?? 1 : 1);
  S.grip.position.set(ox, oy, oz); S.grip.rotation.set(X, Y, R); vD.set(.10 * ly, top - oy + c.top + .007 * br * lift + .012 * slow * (lift - 1), -d2 + c.z - .06 * go).applyEuler(S.grip.rotation); S.head.position.set(ox + vD.x, oy + vD.y, oz + vD.z);
  N.head.rotation.set(X * .45 + lx + nod + .010 * br, Y * .55 + ly, R * .7 + lz, 'YXZ'); N.head.scale.setScalar(1 + .004 * br);
  if (N.neck) { N.neck.position.copy(S.head.position).add(va.set(...c.neck)); N.neck.rotation.set(X * .5, Y * .5 + ly * .25, lz * .15); const nk = 1 + .010 * br; N.neck.scale.set(nk, nk * (1 - .58 * go), nk); }   /* it ducks while the name stands edge-on */
  /* the mouth */
  const wide = c.mood === 'proud' ? bump(t, 14.9, 16.2, 17.8, 19.2) : id === 'gorilla' ? bump(t, 3.6, 4.8, 6.2, 7.4) + .7 * bump(t, 13, 14.2, 16, 17.2) : .5 + .5 * Math.sin(4 * w); if (N.jaw) N.jaw.rotation.x = c.jaw0 + c.jaw * wide + .010 * Math.sin(6 * w);
  /* the eyes look first, the head follows. They blink, and get narrow when it stares */
  const ah = keyed(MOOD[c.mood], u + .020), ex = clamp((ah[0] - ly) * 1.6, -.30, .30), ey = clamp((ah[1] - lx) * .8, -.2, .2), shut = a => { const o = id === 'frog' && a === 'R' ? .26 : 0; return Math.max(0, ...BLINK[c.mood].map(([q, d]) => bump((t - q - o) / d, -.5, -.12, .12, .5))); }, nar = c.mood === 'proud' ? .35 * bump(t, 5.6, 6.4, 7.6, 8.4) + .3 * bump(t, 13, 13.6, 14.6, 15.4) : 0;
  let bl = 0; for (const [a, sg] of [['L', 1], ['R', -1]]) { const k = shut(a), g = N['eye' + a], l = N['lid' + a]; bl = Math.max(bl, k); if (g && c.lid) g.rotation.set(ey, ex + (/KBead/.test(c.bead) ? 0 : sg * (c.out || 0)), 0, 'YXZ'); if (g && c.blinkY) g.scale.set(1, Math.max(.05, (1 - .95 * k) * (1 - .4 * nar)), 1); if (l) l.rotation.set(lerp(-c.lid[0] * (1 - .55 * nar), c.lid[1], k), sg * c.lid[2], sg * (c.lid[3] || 0) * (1 - k), 'YXZ'); }
  for (const k of ['KGlow', 'KSlit']) if (m.mats[k]) m.mats[k].emissiveIntensity = (id === 'gorilla' ? 2.2 : id === 'kitsune' ? 1.5 : 3.1) * G * (id === 'gorilla' ? 1 : 1 + .8 * wide * (c.mood === 'proud' ? 1 : 0));
  /* ears: small twitches */
  for (const [a, sg] of [['L', 1], ['R', -1]]) if (N['ear' + a]) { const h = fract(u + (sg > 0 ? .06 : .41)), tw = bump(h, .20, .206, .209, .219) + .7 * bump(h, .222, .227, .230, .240) + .8 * bump(h, .70, .706, .709, .720); N['ear' + a].rotation.set(-.10 * tw, sg * (.05 * Math.sin(3 * w + sg) + .12 * tw), sg * (-.16 * tw - .10 * nar)); }
  for (const k in m.mats) if (/^K(Fur|Pink|Tooth|Dark|Orange|Gold|Lack|Eye|Bead)/.test(k) && m.mats[k].userData.rim) m.mats[k].userData.rim.value.multiplyScalar(id === 'gorilla' && /Fur/.test(k) ? .5 : .12); else if (k === 'KScale' || k === 'KHorn') m.mats[k].userData.rim.value.multiplyScalar(.45);   /* fur is soft: only a breath of edge light */
  /* the hands rest on the letters. Before the name turns they slip away behind it, and come back after */
  for (const [a, sg, wish] of [['R', -1, c.R], ['L', 1, c.L]]) { const h = N['hand' + a]; if (!h) continue; const P = pawAt(m, e, sg, ox + wish * W, W), gz = sstep(0, .45, away), gy = sstep(.25, .85, away), k = c.hs * Math.max(.002, 1 - sstep(.72, 1, away)), b = sg > 0 ? 2.9 : 16.1, tap = bump(t, b, b + .18, b + .24, b + .5) + .8 * bump(t, b + .55, b + .7, b + .76, b + 1); h.visible = it.claws !== 'none' && away < .995; h.scale.setScalar(k); h.position.set(P.x - ox, P.y - oy + .004 + .03 * gz - .26 * gy + .026 * tap + .002 * br, d2 + (c.hold ?? -.004) - .34 * gz); h.rotation.set(-.30 * away - .26 * tap, -sg * .08, P.sl * .6 - sg * .04); }
  if (GAG[id]) GAG[id]({m, N, S, it, t, u, w, p, e, go, br, G, wide, lz, E});
  /* soft light glides over the letters, one end to the other. The eyes light the letters under them */
  C0.set(it.c2 || m.c2 || '#ffffff'); for (let i = 0; i < 2; i++) { const a = fract(5 * u + i * .5), x = lerp(-1.25, 1.25, a); vc.set(ox + x * W, oy + .10 * Math.sin(3 * w + i * 2) * W, oz + d2 + .16 + .45 * go); e.hit.light(vc, C0.clone().lerp(WHITE, .6), .34, .95 * Math.sin(Math.PI * a) * G * (1 - .5 * go)); }
  vc.copy(S.head.position).add(va.set(0, .05, .34)); e.hit.light(vc, C0.clone(), .24, .25 * G * (1 - bl));
}
/* what only one of them does */
const GAG = {
  /* the shades come down slowly from above, land on the nose with a tiny hop, and leave with a toss of the head */
  shiba({N, S, it, t}) { const g = N.shades; if (!g) return; const mode = it.shades || '', H = S.home.shades, q = mode === 'on' ? 1 : sstep(2.2, 5.0, t) * (1 - sstep(19.2, 20.6, t)), land = mode === 'on' ? 0 : bump(t, 4.9, 5.02, 5.06, 5.4); g.visible = mode !== 'none' && q > .001; const up = t > 12 ? 1 - Math.pow(q, .8) : 1 - q; g.position.set(H.x, H.y + .62 * up + .012 * land, H.z + .05 * up); g.rotation.set(-.35 * up, 0, t > 12 ? -.5 * up : .10 * Math.sin(t * 1.6) * up); g.scale.setScalar(Math.max(.002, sstep(0, .22, q))); },
  /* it chews, and the orange on its head leans the other way */
  capy({N, S, it, w, lz}) { if (N.orange) { N.orange.visible = it.orange !== false; N.orange.rotation.set(.03 * Math.sin(2 * w), 0, -.55 * lz + .03 * Math.sin(3 * w)); } },
  /* it snaps its mouth twice, the pompoms bounce on their springs */
  lion({N, t, w}) { const q = Math.max(...[[3.1, 1], [3.55, .8], [7.2, .7], [12.9, 1], [13.35, .9], [13.8, .7], [18.1, .8]].map(([a, k]) => k * bump(t, a - .22, a - .06, a, a + .07))); if (N.jaw) N.jaw.rotation.x = .03 + .10 * (.5 + .5 * Math.sin(4 * w)) + .34 * q; for (const [k, h] of [['pomL', 0], ['pomR', 2.1], ['pomc', 4]]) if (N[k]) N[k].rotation.set(.16 * Math.sin(9 * w + h) + .30 * q * Math.sin(40 * w + h), 0, .14 * Math.sin(8 * w + h * 1.7)); for (const [a, sg] of [['L', 1], ['R', -1]]) if (N['ear' + a]) N['ear' + a].rotation.z += sg * (.10 * Math.sin(6 * w) - .30 * q); },
  goat({N, it, w, lz}) { for (const [a, sg] of [['L', 1], ['R', -1]]) { const q = N['tas' + a]; if (q) { q.visible = it.tassel !== false; q.rotation.set(.10 * Math.sin(5 * w + sg), 0, -lz + .10 * Math.sin(6 * w + sg * 1.3)); } } if (N.jaw) N.jaw.rotation.y = .05 * Math.sin(12 * w); },
  /* a slow wave runs through the heads, from the middle outwards */
  naga({N, w, t}) { for (let k = 1; k < 4; k++) for (const [a, sg] of [['L', 1], ['R', -1]]) { const q = N['sn' + k + a]; if (!q) continue; const h = k * .9 + (sg > 0 ? 0 : 1.1); q.rotation.set(.07 * Math.sin(5 * w - h), .15 * Math.sin(3 * w - h) + sg * .04, .05 * Math.sin(4 * w - h), 'YXZ'); q.scale.setScalar(1 + .02 * Math.sin(5 * w - h)); } },
  /* fire never burns evenly */
  jack({m, N, S, it, w, G, wide, br}) { const f = .86 + .10 * Math.sin(23 * w) * Math.sin(7 * w) + .07 * Math.sin(41 * w + 1) + .05 * Math.sin(67 * w), L = f * G * (1 + .35 * wide); for (const k of ['KRind', 'KFire']) if (m.mats[k] && m.mats[k].userData.two) m.mats[k].userData.two.uLit.value = (k === 'KFire' ? 1.25 : .95) * L; if (N.hat) { N.hat.visible = it.hat !== false; N.hat.rotation.set(-.05 * wide + .012 * br, 0, .03 * Math.sin(3 * w)); } },
  frog({N, br, w}) { if (N.throat) { const a = .5 + .5 * Math.sin(10 * w); N.throat.scale.set(1 + .10 * a, 1 + .12 * a, 1 + .16 * a); } },
  gorilla({N, it}) { if (N.phones) N.phones.visible = it.phones !== false; },
  kitsune({N, w}) { for (const [a, sg] of [['L', 1], ['R', -1]]) if (N['cord' + a]) N['cord' + a].rotation.set(.05 * Math.sin(3 * w + sg), 0, sg * .05 * Math.sin(4 * w + sg)); },
  astro({N, S, w}) { if (N.bulb) { const a = Math.pow(.5 + .5 * Math.sin(10 * w), 3); N.bulb.scale.setScalar(.85 + .3 * a); } },
  alien({N, w}) { for (const [a, sg] of [['L', 1], ['R', -1]]) if (N['ant' + a]) N['ant' + a].rotation.set(.06 * Math.sin(4 * w + sg), 0, sg * (.05 * Math.sin(3 * w) + .03 * Math.sin(7 * w + sg))); },
};
/* x, y, z in half widths of the name, size, lean */
const STARS = [[.86, .30, -.12, .165, -.20, .3], [-.74, .30, -.16, .105, .30, 1.7], [-.98, -.24, .08, .100, .16, 4], [.60, -.30, .14, .062, -.30, 2.4], [.99, .06, .05, .052, .1, 5.2]];
function ystars(m, p, e) {
  const N = m.nodes, it = e.it, u = fract(once(e) * p), w = TAU * u, s = e.k || 1, M = e.M ? e.M.elements : null, ox = M ? -M[12] / s : 0, oy = M ? -M[13] / s : 0, oz = M ? -M[14] / s : 0, W = e.dim.w / 2 / s, n = +it.many || 5;
  STARS.forEach(([x, y, z, k, tilt, h], i) => { const g = N['star' + i]; if (!g) return; g.visible = i < n; const up = e.dim.h / 2 / s; g.position.set(ox + (x + .016 * Math.sin(w + h)) * W, oy + Math.sign(y) * (up * .86 + Math.abs(y) * .30 * W) * Math.min(1, Math.abs(y) / .2) + .026 * W * Math.sin(w + h * 1.7), oz + z * W); g.rotation.set(.12 * Math.sin(w + h), .42 * Math.sin(w + h), tilt + .22 * Math.sin(w + h * 2)); g.scale.setScalar(k * 1.25 * W * (1 + .10 * Math.sin(2 * w + h))); });
}
export const CRIT_ACT = {...Object.fromEntries(IDS.map(k => [k, act])), ystars};
