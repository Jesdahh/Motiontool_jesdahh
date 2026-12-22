/* Detailed 3D models for Logo 3D (wheel, lips, hand, headphones and more). Every model was made for this tool.
   The shapes are small .glb files next to this one, downloaded only when a model is chosen. The surfaces
   (scratches, brushed steel, skin, ice) are worked out in the shader, so no picture files are needed. */
import * as THREE from 'three';

const TAU = Math.PI * 2, clamp = (v, a, b) => Math.min(b, Math.max(a, v)), lerp = (a, b, t) => a + (b - a) * t, fract = x => x - Math.floor(x), sstep = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const WHITE = new THREE.Color('#ffffff');
const canvasOf = (w, h, draw) => { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); return c; };

/* ---------------------------------------------------------------- surfaces */
const NOISE = `
float dh(vec3 p){p=fract(p*.3183099+vec3(.1,.17,.13));p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
float dn(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(mix(dh(i),dh(i+vec3(1,0,0)),f.x),mix(dh(i+vec3(0,1,0)),dh(i+vec3(1,1,0)),f.x),f.y),mix(mix(dh(i+vec3(0,0,1)),dh(i+vec3(1,0,1)),f.x),mix(dh(i+vec3(0,1,1)),dh(i+vec3(1,1,1)),f.x),f.y),f.z);}
float dl(vec3 p){vec3 w=fwidth(p);return mix(dn(p),.5,smoothstep(.3,.9,max(w.x,max(w.y,w.z))));}
float df(vec3 p){return dn(p)*.5+dn(p*2.1+3.1)*.25+dn(p*4.3+7.7)*.125+dn(p*8.7+1.3)*.0625;}
float scr(vec3 p,float a){float c=cos(a),s=sin(a);vec2 q=mat2(c,-s,s,c)*(p.xy+p.z*vec2(.37,.61));float n=dn(vec3(q.x*1.6,q.y*150.,3.));float m=dn(vec3(q*3.,9.+a));return smoothstep(.83,.93,n)*smoothstep(.45,.7,m);}`;
/* what each kind of surface does. H = height (for bumps), RG = roughness, CO = colour. d = position on the model */
const DETAIL = {
  chrome: {R: 'float g=df(d*2.6);RG=clamp(RG+smoothstep(.45,.75,g)*.05+dl(d*46.)*.018,0.,1.);'},
  worn: {H: '(df(d*3.2)*.02-scr(d,.5)*.004-scr(d*1.3+4.,2.1)*.003)', R: 'float g=df(d*2.1),s=max(scr(d,.5),scr(d*1.3+4.,2.1));RG=clamp(mix(.16,.52,smoothstep(.35,.68,g))+dn(d*30.)*.06-s*.1,0.,1.);', C: 'float g=df(d*2.1+5.);CO*=mix(1.,.42,smoothstep(.45,.72,g));CO=mix(CO,vec3(1.),max(scr(d,.5),scr(d*1.3+4.,2.1))*.5);'},
  brushed: {H: 'dl(vec3(d.x*4.,d.y*170.,d.z*170.))*.0014', R: 'RG=clamp(RG+dl(vec3(d.x*4.,d.y*190.,d.z*190.))*.16,0.,1.);'},
  spun: {H: 'dl(vec3(length(d.xy)*200.,atan(d.y,d.x)*2.,1.))*.0012', R: 'RG=clamp(RG+dl(vec3(length(d.xy)*220.,atan(d.y,d.x)*3.,1.))*.15,0.,1.);'},
  rubber: {H: '(dn(d*90.)*.0016+dn(d*34.)*.0016)', R: 'RG=clamp(RG+(df(d*3.)-.45)*.3,.3,1.);', C: 'CO*=.75+.6*df(d*2.6);'},
  leather: {H: '(abs(dn(d*42.)-.5)*.007+abs(dn(d*90.)-.5)*.003)', R: 'RG=clamp(RG+(df(d*6.)-.45)*.25,.2,1.);'},
  lips: {H: 'dn(d*70.)*.0008', R: 'float g=dn(d*vec3(20.,7.,9.));RG=clamp(.09+.15*g*g+.06*dl(d*60.),0.,1.);', C: 'CO*=.80+.42*df(d*vec3(9.,4.,4.));'},
  skin: {H: '(dn(d*75.)*.0014+abs(dn(d*vec3(26.,60.,26.))-.5)*.0022)', R: 'RG=clamp(RG+(df(d*7.)-.45)*.3,.12,1.);', C: 'CO*=.86+.28*df(d*4.);'},
  ice: {H: '(df(d*4.)*.035+abs(dn(d*9.)-.5)*.012+dn(d*60.)*.0016)', R: 'float g=df(d*5.);RG=clamp(.05+.55*smoothstep(.42,.66,g),0.,1.);', C: 'float g=df(d*5.),k=1.-smoothstep(.0,.045,abs(dn(d*3.2+df(d*6.)*.5)-.5));CO=mix(CO*vec3(.38,.62,.9),vec3(.93,.98,1.),clamp(smoothstep(.40,.62,g)*.75+k*.6,0.,1.));'},
  cloth: {H: '(sin(d.x*330.)*sin(d.y*330.+d.z*330.)*.0008+df(d*9.)*.012)', R: 'RG=.92;', C: 'CO*=.72+.5*df(d*7.);'},
  fur: {H: '(dn(d*vec3(60.,40.,60.))*.016+dn(d*120.)*.009)', R: 'RG=1.;', C: 'CO*=.78+.4*dn(d*60.);'},
  carbon: {R: 'vec2 q=d.xy*46.;float w=step(.5,fract((floor(q.x)+floor(q.y))*.5+.25));float s=w>.5?sin(fract(q.x)*3.1416):sin(fract(q.y)*3.1416);RG=mix(.5,.2,s);', C: 'vec2 q=d.xy*46.;float w=step(.5,fract((floor(q.x)+floor(q.y))*.5+.25));float s=w>.5?sin(fract(q.x)*3.1416):sin(fract(q.y)*3.1416);CO*=mix(.35,1.6,s)*(w>.5?1.:.62);'},
  mesh: {H: '(-MH(d)*.012)', C: 'CO*=1.-.88*MH(d);', R: 'RG=mix(RG,1.,MH(d));',
    fn: 'float MH(vec3 d){vec3 n=normalize(d-vec3(0.,.095,0.));vec2 q=vec2(atan(n.x,n.z)*10.,n.y*13.);q.x+=step(1.,mod(q.y,2.))*.5;vec2 f=fract(q)-.5;return 1.-smoothstep(.22,.34,length(f));}'},
  /* fine circular grooves: a vinyl record shows a bright bow tie, a CD splits the light into rainbows */
  vinyl: {T: 1, R: 'RG=.32;', E: 'vec3 R=normalize(vRad),Q=normalize(cross(normal,R));for(int i=0;i<3;i++){vec3 L=i==0?normalize(vec3(-.5,.75,.6)):i==1?normalize(vec3(.8,.35,.5)):normalize(vec3(-.1,-.9,.4));vec3 Hh=normalize(L+V);float w=dot(Q,Hh);totalEmissiveRadiance+=vec3(.9,.95,1.)*exp(-w*w*70.)*.055*(.7+.3*dl(vec3(length(vDet.xy)*160.,1.,1.)));}'},
  disc: {T: 1, R: 'RG=.12;', C: 'CO*=.38;', E: 'vec3 R=normalize(vRad),Q=normalize(cross(normal,R));for(int i=0;i<4;i++){vec3 L=i==0?normalize(vec3(-.6,.7,.5)):i==1?normalize(vec3(.85,.3,.45)):i==2?normalize(vec3(.15,-.9,.5)):normalize(vec3(-.9,-.25,.4));vec3 Hh=L+V;float w=dot(Q,normalize(Hh)),u=abs(dot(R,Hh))*1.9;vec3 c=vec3(0.);for(int n=1;n<5;n++){float y=2.*u/float(n)*1.05-1.;c+=max(vec3(0.),1.-pow((y-vec3(.75,.12,-.48))*vec3(2.6,2.9,2.9),vec3(2.)));}totalEmissiveRadiance+=min(c,vec3(1.3))*(exp(-w*w*30.)*.42+.018);}'},
  feather: {H: '(sin((d.x*1.15-abs(d.y)*2.6)*150.)*.00035+dn(d*vec3(30.,90.,1.))*.0012)', R: 'RG=clamp(RG+.10*dn(d*vec3(40.,160.,1.)),0.,1.);', C: 'CO*=.62+.38*smoothstep(.0,.35,d.x)+.1*dn(d*vec3(8.,60.,1.));'},
  petal: {H: '(dn(d*vec3(46.,7.,46.))*.010+dn(d*120.)*.002)', R: 'RG=clamp(RG+.2*(dn(d*18.)-.5),0.,1.);', C: 'CO*=.82+.36*df(d*5.);'},
  leaf: {H: '(-(1.-smoothstep(.0,.16,abs(fract((d.x-abs(d.y)*1.1)*9.)-.5)))*.010-(1.-smoothstep(.0,.02,abs(d.y)))*.02)', C: 'float v=max(1.-smoothstep(.0,.12,abs(fract((d.x-abs(d.y)*1.1)*9.)-.5)),1.-smoothstep(.0,.022,abs(d.y)));CO*=.72+.5*df(d*6.);CO=mix(CO,CO*1.9+vec3(.01,.02,0.),v*.55);'},
  bark: {H: '(dn(d*vec3(70.))*.004+dn(d*26.)*.006)', R: 'RG=clamp(RG+.3*(dn(d*30.)-.4),.1,1.);', C: 'CO*=.55+.9*df(d*14.);'},
  /* small stones set side by side, each one tilted its own way */
  pave: {H: 'PV(d).x*.016', R: 'RG=mix(.04,.3,PV(d).z);', C: 'vec3 v=PV(d);CO=mix(vec3(.95,.97,1.)*(.55+.9*v.y),CO*.55,v.z);',
    fn: 'vec3 PV(vec3 d){vec3 q=d*30.;q.xy+=.5*step(1.,mod(floor(q.zz),2.));vec3 i=floor(q),f=fract(q)-.5;float e=dh(i),g=dh(i+7.),l=length(f);return vec3(dot(f,normalize(vec3(e-.5,g-.5,dh(i+3.)-.5)))*2.*(1.-smoothstep(.4,.55,l)),e,smoothstep(.40,.52,l));}'},
  sparkle: {H: 'GH(d).x*.012', R: 'RG=.05;', C: 'CO*=.75+.6*GH(d).y;',
    fn: 'vec2 GH(vec3 d){vec3 q=d*34.;vec3 i=floor(q),f=fract(q)-.5;float e=dh(i),g=dh(i+7.);return vec2(dot(f,normalize(vec3(e-.5,g-.5,dh(i+3.)-.5)))*2.,e);}'},
};
export function detail(m, kind, scale = 1) {
  const D = DETAIL[kind] || {};
  m.onBeforeCompile = s => {
    s.vertexShader = 'varying vec3 vDet;\n' + s.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>\nvDet=position*${scale.toFixed(3)};`);
    let f = 'varying vec3 vDet;\n' + NOISE + '\n' + (D.fn || '') + '\n' + s.fragmentShader;
    if (D.C) f = f.replace('#include <color_fragment>', `#include <color_fragment>\n{vec3 d=vDet,CO=diffuseColor.rgb;${D.C}diffuseColor.rgb=CO;}`);
    if (D.R) f = f.replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>\n{vec3 d=vDet;float RG=roughnessFactor;${D.R}roughnessFactor=RG;}`);
    if (D.H) f = f.replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>\n{vec3 d=vDet;float h0=${D.H};float lod=1.-smoothstep(.004,.03,length(fwidth(vDet)));vec2 dh2=vec2(dFdx(h0),dFdy(h0))*lod*${(1 / scale).toFixed(3)};vec3 sx=dFdx(-vViewPosition),sy=dFdy(-vViewPosition);vec3 r1=cross(sy,normal),r2=cross(normal,sx);float dt=dot(sx,r1)*faceDirection;vec3 gr=sign(dt)*(dh2.x*r1+dh2.y*r2);normal=normalize(abs(dt)*normal-gr*uDetS);}`).replace('varying vec3 vDet;', 'varying vec3 vDet;uniform float uDetS;');
    if (D.T) { s.vertexShader = 'varying vec3 vRad;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvRad=normalMatrix*vec3(position.xy,0.);'); f = 'varying vec3 vRad;\n' + f; }
    /* a coloured light from behind: it draws the outline of dark parts on a dark stage */
    f = f.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n{vec3 V=normalize(vViewPosition);float fr=pow(1.-clamp(abs(dot(normal,V)),0.,1.),2.6);float s1=max(0.,dot(normal,normalize(vec3(-.85,.35,-.25)))),s2=max(0.,dot(normal,normalize(vec3(.8,.55,-.25))));totalEmissiveRadiance+=uRim*fr*(s1*1.25+s2*.7+.05);' + (D.E || '') + '}').replace('varying vec3 vDet;', 'varying vec3 vDet;uniform vec3 uRim;');
    s.uniforms.uRim = m.userData.rim || (m.userData.rim = {value: new THREE.Color(0, 0, 0)});
    s.uniforms.uDetS = m.userData.detS || (m.userData.detS = {value: 1});
    s.fragmentShader = f;
  };
  m.customProgramCacheKey = () => 'det-' + kind + scale; return m;
}
const P = (o, k, sc) => { const m = new THREE.MeshPhysicalMaterial({vertexColors: true, ...o}); return detail(m, k, sc); };
/* the named materials the models are built with. c1 = main colour, c2 = glow colour (both can be changed) */
const SURF = {
  Chrome: () => P({color: '#eef1f7', metalness: 1, roughness: .055, envMapIntensity: 1.35}, 'chrome'),
  DarkChrome: () => P({color: '#4a4e5a', metalness: 1, roughness: .13, envMapIntensity: 1.3}, 'chrome'),
  Gold: () => P({color: '#ffc45c', metalness: 1, roughness: .1, envMapIntensity: 1.35}, 'chrome'),
  RoseGold: () => P({color: '#f5a183', metalness: 1, roughness: .1, envMapIntensity: 1.35}, 'chrome'),
  Worn: () => P({color: '#b9bec9', metalness: 1, roughness: .3, envMapIntensity: 1.25}, 'worn'),
  Brushed: () => P({color: '#c3c8d2', metalness: 1, roughness: .24, envMapIntensity: 1.2}, 'spun'),
  Steel: () => P({color: '#9aa0ac', metalness: 1, roughness: .26, envMapIntensity: 1.2}, 'brushed'),
  Rubber: () => P({color: '#17171a', metalness: 0, roughness: .62, envMapIntensity: .8}, 'rubber'),
  Leather: () => P({color: '#141416', metalness: 0, roughness: .5, clearcoat: .25, clearcoatRoughness: .4}, 'leather'),
  Plastic: () => P({color: '#101114', metalness: 0, roughness: .34, clearcoat: .7, clearcoatRoughness: .1}),
  Paint: c => P({color: c.c1, metalness: .35, roughness: .22, clearcoat: 1, clearcoatRoughness: .04}),
  Lips: c => P({color: c.c1, metalness: 0, roughness: .16, clearcoat: 1, clearcoatRoughness: .06, sheen: .5, sheenColor: new THREE.Color(c.c1).lerp(new THREE.Color('#ffffff'), .4), sheenRoughness: .4, envMapIntensity: 1.1}, 'lips'),
  Mouth: () => P({color: '#1a0407', metalness: 0, roughness: .4}),
  Skin: c => P({color: c.c1, metalness: .0, roughness: .36, clearcoat: .5, clearcoatRoughness: .22, sheen: .6, sheenColor: new THREE.Color('#ff8f7a'), sheenRoughness: .5}, 'skin'),
  Nail: c => P({color: c.c2, metalness: .25, roughness: .1, clearcoat: 1, clearcoatRoughness: .02}),
  Ice: () => P({color: '#dff2ff', metalness: 0, roughness: .1, clearcoat: 1, clearcoatRoughness: .06, emissive: '#2a6cb0', emissiveIntensity: .22}, 'ice'),
  Cloth: c => P({color: c.c1, metalness: 0, roughness: .9, sheen: 1, sheenColor: new THREE.Color(c.c1).lerp(new THREE.Color('#ffffff'), .35), sheenRoughness: .35}, 'cloth'),
  Fur: () => P({color: '#f7f5f2', metalness: 0, roughness: 1, sheen: 1, sheenColor: '#ffffff', sheenRoughness: .5}, 'fur'),
  Carbon: () => P({color: '#3a3c42', metalness: .4, roughness: .3, clearcoat: 1, clearcoatRoughness: .05}, 'carbon'),
  Mesh: () => P({color: '#c9ced8', metalness: 1, roughness: .22, envMapIntensity: 1.2}, 'mesh'),
  Diamond: () => P({color: '#f4f8ff', metalness: .85, roughness: .05, iridescence: .5, iridescenceIOR: 1.8, envMapIntensity: 2}),
  Gem: c => P({color: c.c2, metalness: .3, roughness: .04, clearcoat: 1, emissive: c.c2, emissiveIntensity: .35}),
  /* coloured glass between chrome bars */
  Stained: c => P({color: new THREE.Color(c.c2).multiplyScalar(.75), metalness: .75, roughness: .1, clearcoat: 1, clearcoatRoughness: .03, iridescence: 1, iridescenceIOR: 1.7, iridescenceThicknessRange: [160, 480], emissive: c.c2, emissiveIntensity: .16, envMapIntensity: 1.5}, 'lips'),
  Glass: () => P({color: '#0a0c12', metalness: 0, roughness: .03, clearcoat: 1, clearcoatRoughness: 0, envMapIntensity: 1.6}),
  Black: () => P({color: '#050506', metalness: 0, roughness: .8}),
  Snow: () => P({color: '#f4f8ff', metalness: 0, roughness: .75, clearcoat: .3, clearcoatRoughness: .5, sheen: 1, sheenColor: '#cfe4ff', sheenRoughness: .4}, 'fur'),
  Holo: () => P({color: '#eef1fa', metalness: 1, roughness: .12, envMapIntensity: 1.2}, 'disc'),
  Vinyl: () => P({color: '#0a0a0c', metalness: 0, roughness: .32, clearcoat: .5, clearcoatRoughness: .25}, 'vinyl'),
  Clear: () => P({color: '#cfe2ff', metalness: .2, roughness: .04, clearcoat: 1, transparent: true, opacity: .28, envMapIntensity: 1.6}),
  Metal: c => P({color: c.c1, metalness: 1, roughness: .055, envMapIntensity: 1.35}, 'chrome'),
  Glow: c => new THREE.MeshStandardMaterial({color: '#000000', emissive: c.c2, emissiveIntensity: 3.2}),
};
export const surface = (name, c = {c1: '#c4123a', c2: '#2b7bff'}) => (SURF[name] || SURF.Chrome)(c);

/* ---------------------------------------------------------------- the models */
/* L = size of the logo. spot(L) gives where a model starts: x, y, z, s (its longest side) and turns in degrees */
const mid = (a, b) => (a + b) / 2;
export const LIB = {
  headphones: {n: 'Headphones', d: 'Studio headphones that hold the name between the ear cups.', c1: '#c4123a', c2: '#2f7dff', o: ['spin', 'glow'], sp: 'Nod', spot: L => ({y: .16, z: -.05, s: clamp(L.w * 1.22, 1.3, 3)})},
  turntable: {n: 'DJ Turntable', d: 'The record spins with your logo on its label.', c1: '#c4123a', c2: '#2f7dff', text: 'DJ SET', o: ['spin', 'glow'], sp: 'Record speed', spot: L => ({y: -L.h * .5 - .42, z: .1, s: clamp(L.w * .85, 1, 2), rx: -58})},
  speaker: {n: 'Subwoofer', d: 'The cones punch out on every beat (Beat in the Animation tab).', c1: '#c4123a', c2: '#2f7dff', o: ['spin', 'glow'], sp: 'Punch', spot: L => ({x: L.w / 2 + .42, y: .12, z: -.12, s: clamp(L.h * 1.9, 1.05, 1.6), ry: -24})},
  mic: {n: 'Stage Mic', d: 'A chrome stage microphone with a real mesh head.', c1: '#16171c', c2: '#2f7dff', o: ['spin', 'glow'], sp: 'Turn', spot: L => ({x: L.w / 2 + .1, y: .1, z: .2, s: clamp(L.h * 1.9, .9, 1.7), rz: -28, rx: 12})},
  disco: {n: 'Mirror Ball', d: 'Hundreds of small mirrors that flash as it turns.', c1: '#ffffff', c2: '#ff4fd8', o: ['spin'], sp: 'Turning speed', spot: L => { const s = clamp(L.h * 1.7, .8, 1.6); return {y: L.h / 2 + s * .36, z: -s * .42, s}; }},
  wheel: {n: 'Street Wheel', d: 'A chrome rim with brake, tyre tread and your name on the tyre.', c1: '#e01a2b', c2: '#2f7dff', text: 'MOTION', o: ['spin', 'glow'], sp: 'Rolling speed', spot: L => { const s = clamp(Math.max(L.h * 2.2, L.w * .74), .9, 2.2); return {y: 0, z: -s * .19 - L.d / 2 - .03, s}; }},
  lips: {n: 'Lips + Grill', d: 'Glossy lips with a metal grill and a lip ring.', c1: '#c20f2e', c2: '#ff4f8b', o: ['spin'], sp: 'Mouth motion', spot: L => { const s = clamp(Math.max(L.w * .95, L.h * 2.4), 1.2, 2.6); return {z: -s * .24 - L.d / 2, s}; }},
  cd: {n: 'Holo Disc', d: 'A chrome disc that splits the light into rainbows while it spins.', c2: '#7fd0ff', o: ['spin'], sp: 'Spin speed', spot: L => { const s = clamp(Math.max(L.h * 2.2, L.w * .8), .9, 2.4); return {z: -L.d / 2 - .12, s, ry: -12}; }},
  pet: {n: 'Pixel Pet', d: 'A handheld pixel toy. Your logo plays on its LED screen with hearts and a small equalizer.', c1: '#7a3cff', c2: '#4dff8a', o: ['spin', 'glow'], sp: 'Swing', spot: L => { const s = clamp(L.h * 2.4, 1, 1.9); return {x: L.w / 2 + s * .32, y: .05, z: .05, s, ry: -14}; }},
  helmet: {n: 'DJ Helmet', d: 'A sci-fi helmet. The lights on the visor are an equalizer that follows the beat.', c1: '#e9edf5', c2: '#21d4ff', o: ['spin', 'glow'], sp: 'Head motion', spot: L => { const s = clamp(L.h * 2.7, 1.1, 2.1); return {y: L.h / 2 + s * .22, z: -s * .4, s}; }},
  heart: {n: 'Thorn Heart', d: 'A chrome heart wrapped in barbed wire. It beats in time with the music.', c1: '#ff2d4d', c2: '#ff5b7a', o: ['spin'], sp: 'Heartbeat', spot: L => { const s = clamp(Math.max(L.h * 2.4, L.w * .7), 1, 2.2); return {z: -s * .24 - L.d / 2, s}; }},
  pendant: {n: 'Pendant Chain', d: 'A rope chain with an iced loop, so your logo hangs like a pendant.', c1: '#ffc45c', c2: '#ffd27a', o: ['spin'], sp: 'Swing', spot: L => { const s = clamp(L.w * .95, 1.2, 2.6); return {y: L.h / 2 + s * .30, z: 0, s}; }},
  portal: {n: 'Star Portal', d: 'A sci-fi gate with turning rings, cables and a whirl of light behind your name.', c1: '', c2: '#22c8ff', o: ['spin', 'glow'], sp: 'Turning speed', spot: L => { const s = clamp(Math.max(L.h * 2.7, L.w * .95), 1.3, 2.8); return {z: -s * .06 - L.d / 2 - .1, s}; }},
  mech: {n: 'Mech Frame', d: 'Armour plates, pistons and cables on both sides. It fits itself to your logo and pumps on the beat.', c1: '#d7dce6', c2: '#ff7a1a', o: ['spin', 'glow'], sp: 'Punch', spot: L => ({s: clamp(Math.max(L.w + .9, L.h * 2.2), 1.6, 4), z: -.05})},
  santa: {n: 'Santa Hat', d: 'A soft hat with fluffy fur for the corner of your name.', c1: '#c40f1f', c2: '#ffb0a0', o: ['spin'], sp: 'Wobble', spot: L => { const s = clamp(L.h * .95, .4, .9); return {x: -L.w / 2 + s * .22, y: L.h / 2 + s * .22, z: .02, s, rz: 16, rx: 10}; }},
  hand: {n: 'Chrome Hand', d: 'A chrome hand with long nails that holds the name from below.', c1: '#e9edf5', c2: '#ff2f6d', o: ['spin'], sp: 'Finger motion', spot: L => { const s = clamp(L.h * 3, 1.5, 2.6); return {y: -s * .30, z: -s * .16 - L.d / 2, s, rx: -6}; }},
  skull: {n: 'Chrome Skull', d: 'A chrome skull with gold fangs and glowing eyes.', c1: '#e9edf5', c2: '#ff2a2a', o: ['spin', 'glow'], sp: 'Jaw and head motion', spot: L => { const s = clamp(L.h * 2.6, 1.1, 2.1); return {y: s * .16, z: -s * .42 - L.d / 2, s}; }},
  tribal: {n: 'Tribal Frame', d: 'Sharp liquid-chrome strokes on both sides. It fits itself to the width of your logo.', c1: '#e9edf5', c2: '#9a4bff', o: ['spin'], sp: 'Breathing', spot: L => ({s: clamp(L.w + 1.5, 1.6, 4.2), z: -.04})},
  star: {n: 'Y2K Star', d: 'A big chrome star with sharp orbits, the look of early 2000s logos.', c1: '', c2: '#8fb6ff', o: ['spin'], sp: 'Turning speed', spot: L => { const s = clamp(Math.max(L.h * 3.4, L.w * .95), 1.3, 3); return {z: -s * .20 - L.d / 2, s}; }},
  butterfly: {n: 'Chrome Butterfly', d: 'Liquid chrome wings with coloured glass. It flaps its wings.', c1: '', c2: '#a35bff', o: ['spin', 'glow'], sp: 'Wing speed', spot: L => { const s = clamp(Math.max(L.h * 3, L.w * 1.1), 1.3, 2.9); return {y: s * .08, z: -s * .16 - L.d / 2, s}; }},
  dragon: {n: 'Chrome Dragon', d: 'A dragon that winds behind the name and looks over it. Its jaw and head move.', c1: '', c2: '#ff3b1f', o: ['spin', 'glow'], sp: 'Motion', spot: L => { const s = clamp(L.w * 1.45, 1.8, 3.6); return {y: L.h * .1, z: -L.d / 2 + .02, s}; }},
  liquid: {n: 'Liquid Chrome Splash', d: 'A splash of liquid chrome round the name. It fits itself to your logo.', c1: '', c2: '#6ea8ff', o: ['spin'], sp: 'Flow', spot: L => ({s: clamp(L.w + .9, 1.6, 4), z: 0})},
  cross: {n: 'Gothic Cross', d: 'A chrome cross with stones on a chain.', c1: '', c2: '#d3112f', o: ['spin'], sp: 'Swing', spot: L => { const s = clamp(L.h * 4, 1.8, 3.2); return {y: s * .12, z: -s * .08 - L.d / 2 - .02, s}; }},
  cherry: {n: 'Chrome Cherries', d: 'Two glossy cherries with chrome leaves. They swing.', c1: '#c2081f', c2: '#ff5b7a', o: ['spin'], sp: 'Swing', spot: L => { const s = clamp(L.h * 1.5, .7, 1.4); return {x: L.w / 2 + s * .10, y: L.h / 2 + s * .12, z: .05, s, rz: -8}; }},
  phone: {n: 'Flip Phone', d: 'A Y2K flip phone. Your logo plays on its screen.', c1: '#ff5fb4', c2: '#66e0ff', o: ['spin', 'glow'], sp: 'Swing', spot: L => { const s = clamp(L.h * 2.7, 1.2, 2.1); return {x: L.w / 2 + s * .28, y: .05, z: .05, s, ry: -18}; }},
  boombox: {n: 'Boombox', d: 'A chrome tape player. The speakers punch and the display follows the beat.', c1: '#dfe3ec', c2: '#ff2f6d', o: ['spin', 'glow'], sp: 'Punch', spot: L => { const s = clamp(L.w * 1.15, 1.5, 2.8); return {y: L.h / 2 + s * .19, z: -s * .16 - L.d / 2, s}; }},
};
export const LIB_GROUPS = [['DJ and music', ['headphones', 'turntable', 'speaker', 'mic', 'disco', 'helmet', 'boombox']], ['Y2K chrome', ['star', 'butterfly', 'dragon', 'liquid', 'heart', 'cross', 'cherry', 'phone', 'pet', 'cd', 'tribal']], ['Street', ['wheel', 'lips', 'hand', 'pendant', 'skull']], ['Sci-fi and season', ['portal', 'mech', 'santa']]];

/* ---------------------------------------------------------------- loading */
const CACHE = new Map();
async function rawModel(id) {
  if (!CACHE.has(id)) CACHE.set(id, (async () => {
    const [{GLTFLoader}, {MeshoptDecoder}] = await Promise.all([import('./GLTFLoader.js'), import('./meshopt_decoder.module.js')]);
    const r = await fetch(new URL('./m-' + id + '.glb', import.meta.url)); if (!r.ok) throw new Error('model file m-' + id + '.glb ' + r.status);
    const L = new GLTFLoader(); L.setMeshoptDecoder(MeshoptDecoder); return L.parseAsync(await r.arrayBuffer(), '');
  })().catch(e => { CACHE.delete(id); throw e; }));
  return CACHE.get(id);
}
/* plain float copies of the compressed numbers, in the space of the group the part belongs to */
function plain(g, m) {
  const o = new THREE.BufferGeometry(), v = new THREE.Vector3(), n3 = new THREE.Matrix3().getNormalMatrix(m), p = g.attributes.position, n = g.attributes.normal, N = p.count, P3 = new Float32Array(N * 3), N3 = new Float32Array(N * 3);
  for (let i = 0; i < N; i++) { v.fromBufferAttribute(p, i).applyMatrix4(m).toArray(P3, i * 3); v.fromBufferAttribute(n, i).applyMatrix3(n3).normalize().toArray(N3, i * 3); }
  o.setAttribute('position', new THREE.BufferAttribute(P3, 3)); o.setAttribute('normal', new THREE.BufferAttribute(N3, 3));
  if (g.attributes.uv) { const u = new Float32Array(N * 2); const q = [1e9, 1e9, -1e9, -1e9], A = g.attributes.uv; for (let i = 0; i < N; i++) { q[0] = Math.min(q[0], A.getX(i)); q[1] = Math.min(q[1], A.getY(i)); q[2] = Math.max(q[2], A.getX(i)); q[3] = Math.max(q[3], A.getY(i)); }
    /* every picture area is laid out over the full 0..1 square; compressing the file may have scaled it */
    for (let i = 0; i < N; i++) { u[i * 2] = (A.getX(i) - q[0]) / (q[2] - q[0] || 1); u[i * 2 + 1] = 1 - (A.getY(i) - q[1]) / (q[3] - q[1] || 1); } o.setAttribute('uv', new THREE.BufferAttribute(u, 2)); }
  const c = g.attributes.color, C = new Float32Array(N * 3); for (let i = 0; i < N; i++) { const a = c ? c.getX(i) : 1; C[i * 3] = C[i * 3 + 1] = C[i * 3 + 2] = Math.pow(a, 1.5); } o.setAttribute('color', new THREE.BufferAttribute(C, 3));
  if (g.index) o.setIndex(new THREE.BufferAttribute(N > 65535 ? Uint32Array.from(g.index.array) : Uint16Array.from(g.index.array), 1)); return o;
}
/* a ready model: {root, nodes, mats, set(settings, info), update(p, e), dispose()} */
export async function loadLib(id) {
  const src = (await rawModel(id)).scene, root = new THREE.Group(), nodes = {}, mats = {}; src.updateMatrixWorld(true); const own = [];
  src.traverse(o => {
    if (!o.isMesh) return; let top = o; while (top.parent && top.parent !== src) top = top.parent; let nm = ''; for (let q = o; q && q !== src; q = q.parent) if (/^[a-z][A-Za-z0-9]*$/.test(q.name || '')) nm = q.name;
    const grp = nm || 'root'; if (!nodes[grp]) { const g = nodes[grp] = new THREE.Group(); g.name = grp; let q = o; while (q && q.name !== nm) q = q.parent; if (nm && q) { g.position.setFromMatrixPosition(q.matrixWorld); } g.userData.home = g.position.clone(); root.add(g); }
    const inv = new THREE.Matrix4().makeTranslation(...nodes[grp].position.clone().negate().toArray()).multiply(o.matrixWorld), name = o.material.name, m = new THREE.Mesh(plain(o.geometry, inv)); own.push(m.geometry);
    m.userData.surf = name; m.name = grp + ' ' + name; nodes[grp].add(m);
  });
  if (!nodes.body) nodes.body = nodes.root;
  const lib = {id, root, nodes, mats, special: {}, dispose() { own.forEach(g => g.dispose()); for (const k in mats) { const q = mats[k]; for (const t of ['map', 'emissiveMap', 'alphaMap']) if (q[t] && q[t].userData.own) q[t].dispose(); q.dispose(); } }};
  lib.set = (it, info) => {
    const c = {c1: it.c1 || LIB[id].c1, c2: it.c2 || LIB[id].c2, ...it, ...info}, key = JSON.stringify([c.c1, c.c2, c.text, info && info.key]); if (lib.key === key) return; lib.key = key; lib.c2 = c.c2; lib.logo = c.logo; lib.c1b = new THREE.Color(c.c2).offsetHSL(.12, 0, .12).getStyle();
    for (const k in mats) { const q = mats[k]; for (const t of ['map', 'emissiveMap', 'alphaMap']) if (q[t] && q[t].userData.own) q[t].dispose(); q.dispose(); delete mats[k]; }
    root.traverse(o => { if (!o.isMesh) return; const s = o.userData.surf; if (!mats[s]) { mats[s] = (SPECIAL[s] || SURF[s] || SURF.Chrome)(c, lib); mats[s].name = LIB[id].n + ' ' + s; } o.material = o.userData.orig = mats[s]; });
  };
  lib.update = (p, e) => { for (const k in mats) { const q = mats[k], u = q.userData.rim || (q.userData.rim = {value: new THREE.Color(0, 0, 0)}); u.value.set(e.it.c2 || LIB[id].c2).lerp(WHITE, .12).multiplyScalar(1.25 * (e.it.rim ?? 1)); } (ACT[id] || ACT.none)(lib, p, e); };
  return lib;
}
const tex = (c, srgb = true) => { const t = new THREE.CanvasTexture(c); t.anisotropy = 8; t.wrapS = THREE.RepeatWrapping; if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.userData.own = true; return t; };
/* pictures that change with time (screens): drawn again only when their own slow clock ticks */
function drawLogo(x, logo, X, Y, W, H) { if (!logo) return; const k = Math.min(W / logo.width, H / logo.height); x.drawImage(logo, X + (W - logo.width * k) / 2, Y + (H - logo.height * k) / 2, logo.width * k, logo.height * k); }
function led(m, W, H, cell, tick, draw) {
  const sc = m.special.led || (m.special.led = {lo: canvasOf(W, H, () => { }), hi: null, tex: null, n: null}); if (!m.mats.Screen) return;
  if (sc.n === tick && sc.key === m.key) return; sc.n = tick; sc.key = m.key;
  const x = sc.lo.getContext('2d', {willReadFrequently: true}); x.setTransform(1, 0, 0, 1, 0, 0); x.globalCompositeOperation = 'source-over'; x.globalAlpha = 1; x.fillStyle = '#000'; x.fillRect(0, 0, W, H); draw(x);
  if (!sc.dots) { sc.dots = canvasOf(cell, cell, (q, w) => { q.fillStyle = '#000'; q.fillRect(0, 0, w, w); q.globalCompositeOperation = 'destination-out'; const g = q.createRadialGradient(w / 2, w / 2, 0, w / 2, w / 2, w * .56); g.addColorStop(0, '#000'); g.addColorStop(.62, 'rgba(0,0,0,.95)'); g.addColorStop(1, 'rgba(0,0,0,0)'); q.fillStyle = g; q.fillRect(0, 0, w, w); }); sc.hi = canvasOf(W * cell, H * cell, () => { }); }
  const h = sc.hi.getContext('2d'); h.imageSmoothingEnabled = false; h.globalCompositeOperation = 'source-over'; h.drawImage(sc.lo, 0, 0, W * cell, H * cell); h.fillStyle = h.createPattern(sc.dots, 'repeat'); h.fillRect(0, 0, W * cell, H * cell);
  const M = m.mats.Screen; if (!M.emissiveMap || M.emissiveMap.image !== sc.hi) { if (M.emissiveMap) M.emissiveMap.dispose(); M.emissiveMap = tex(sc.hi); M.needsUpdate = true; } M.emissiveMap.needsUpdate = true;
}
const HEART = ['01101100', '11111110', '11111110', '01111100', '00111000', '00010000'], STAR = ['0001000', '0001000', '0011100', '1111111', '0011100', '0001000', '0001000'];
const stamp = (x, a, X, Y) => a.forEach((l, j) => [...l].forEach((c, i) => { if (c === '1') x.fillRect(X + i, Y + j, 1, 1); }));
const SPECIAL = {
  Screen: c => { const m = new THREE.MeshPhysicalMaterial({color: '#030405', roughness: .08, metalness: 0, clearcoat: 1, clearcoatRoughness: .02, emissive: '#ffffff', emissiveIntensity: 2, envMapIntensity: .9}); return m; },
  /* the whirl of light inside the portal. Its noise walks round a circle, so it closes with the loop */
  Energy: c => new THREE.ShaderMaterial({transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: {uP: {value: 0}, uN: {value: 1}, uC: {value: new THREE.Color(c.c2)}, uK: {value: 1}, uB: {value: 0}},
    vertexShader: 'varying vec2 vU;void main(){vU=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: NOISE.replace(/float scr[\s\S]*$/, '') + 'uniform float uP,uN,uK,uB;uniform vec3 uC;varying vec2 vU;void main(){float r=length(vU),a=atan(vU.y,vU.x),T=6.28318*uP*uN;float s=a+2.6*(1.-r)*(1.-r)+T;vec2 q=vec2(cos(s),sin(s))*(1.6+r*1.7);float n=df(vec3(q*1.7,1.1*cos(T)+4.))*1.05;float m=df(vec3(q*3.6+n*2.2,1.3*sin(T)+9.));float f=pow(clamp(m*1.75-.30,0.,1.),2.4);float rim=smoothstep(.55,1.,r);float core=exp(-r*r*7.);vec3 col=uC*(f*1.9*(.35+rim)+rim*rim*.85)+mix(uC,vec3(1.),.7)*(pow(f,2.5)*1.5+core*(.28+.5*uB));gl_FragColor=vec4(col*uK*smoothstep(1.02,.97,r),1.);}'}),
  /* the paper label in the middle of the record, with your logo */
  Label: c => { const t = tex(canvasOf(512, 512, (x, w) => { x.fillStyle = c.c1; x.fillRect(0, 0, w, w); x.strokeStyle = 'rgba(255,255,255,.75)'; x.lineWidth = 5; for (const q of [246, 226]) { x.beginPath(); x.arc(256, 256, q, 0, TAU); x.stroke(); } x.save(); x.shadowColor = 'rgba(0,0,0,.45)'; x.shadowBlur = 8; drawLogo(x, c.logo, 96, 66, 320, 150); x.restore(); x.fillStyle = '#fff'; x.textAlign = 'center'; x.font = '800 40px "Helvetica Neue",Arial,sans-serif'; x.fillText(String(c.text || '').slice(0, 14).toUpperCase(), 256, 360); x.font = '600 20px "Helvetica Neue",Arial,sans-serif'; x.fillText('SIDE A   33 RPM   STEREO', 256, 398); })); return new THREE.MeshPhysicalMaterial({map: t, roughness: .5, clearcoat: .3, vertexColors: true}); },
  /* raised white letters round the tyre */
  TyreText: c => {
    const t = tex(canvasOf(4096, 170, (x, w, h) => { const s = String(c.text || '').toUpperCase().slice(0, 24).trim(); x.clearRect(0, 0, w, h); if (!s) return; x.fillStyle = '#fff'; x.textAlign = 'center'; x.textBaseline = 'middle'; let f = 138; const fam = '"Arial Black","Helvetica Neue",Impact,sans-serif'; x.font = `italic 900 ${f}px ${fam}`; const mw = x.measureText(s).width * 1.25, max = w / 2 * .8; if (mw > max) f *= max / mw; x.font = `italic 900 ${f}px ${fam}`; for (const k of [.25, .75]) { x.save(); x.translate(w * k, h / 2 + 6); x.scale(1.25, 1); x.fillText(s, 0, 0); x.restore(); } }));
    return new THREE.MeshStandardMaterial({map: t, emissiveMap: t, emissive: '#ffffff', emissiveIntensity: .55, color: '#e9ecf2', roughness: .5, transparent: true, alphaTest: .04, polygonOffset: true, polygonOffsetFactor: -2});
  },
};
/* ---------------------------------------------------------------- how they move by themselves */
/* e: {D seconds, cyc(n) whole turns per loop, beat(p) 0..1 kick on every beat, it settings} */
const ACT = {
  none() {},
  wheel(m, p, e) { m.nodes.spin.rotation.z = -TAU * e.cyc(1.5 * e.it.speed2) * p; glow(m, e, 3.2); },
  headphones(m, p, e) { const k = e.kick * e.it.speed2; m.nodes.body.rotation.x = .035 * k; m.nodes.body.position.y = m.nodes.body.userData.home.y - .012 * k; glow(m, e, 2.6 + 2 * e.kick); },
  speaker(m, p, e) { const k = e.kick * e.it.speed2, n = m.nodes; n.cone1.position.z = n.cone1.userData.home.z + .034 * k; n.cone2.position.z = n.cone2.userData.home.z + .014 * k * (.6 + .4 * Math.sin(TAU * e.ub * 3)); n.body.scale.setScalar(1 + .006 * k); glow(m, e, 1.8 + 4 * e.kick); },
  mic(m, p, e) { m.nodes.body.rotation.y = TAU * e.cyc(1 * e.it.speed2) * p; glow(m, e, 3); },
  turntable(m, p, e) { m.nodes.platter.rotation.z = -TAU * e.cyc(5.5 * e.it.speed2) * p; m.nodes.arm.rotation.z = -.33 - .02 * Math.sin(TAU * p); glow(m, e, 2.4 + 2 * e.kick); },
  cd(m, p, e) { m.nodes.spin.rotation.z = -TAU * e.cyc(1.5 * e.it.speed2) * p; },
  lips(m, p, e) { const k = .5 - .5 * Math.cos(TAU * e.cyc(2 * e.it.speed2) * p); m.root.scale.set(1 + .012 * k, 1 + .02 * k, 1 + .02 * k); },
  hand(m, p, e) { const k = Math.sin(TAU * e.cyc(1 * e.it.speed2) * p); m.nodes.body.rotation.set(.045 * k, .10 * Math.sin(TAU * e.cyc(1 * e.it.speed2) * p + 1.2), .03 * k); },
  skull(m, p, e) { const n = e.cyc(1 * e.it.speed2); m.nodes.body.rotation.set(.05 * Math.sin(TAU * n * p), .28 * Math.sin(TAU * n * p + .8), 0); glow(m, e, 2.2 + 3.5 * e.kick); },
  tribal(m, p, e) { const s = e.k || 1, W = e.dim.w / 2, k = .5 - .5 * Math.cos(TAU * e.cyc(2 * e.it.speed2) * p); for (const q of ['left', 'right']) { const n = m.nodes[q], d = q === 'left' ? -1 : 1; n.position.x = d * (W / s + .02 + .03 * k); n.rotation.y = d * -.06 * k; } },
  mech(m, p, e) { const s = e.k || 1, W = e.dim.w / 2, k = e.kick * e.it.speed2; for (const q of ['left', 'right']) m.nodes[q].position.x = (q === 'left' ? -1 : 1) * (W / s - .02 + .045 * k); glow(m, e, 2.2 + 3.5 * e.kick); },
  portal(m, p, e) { const n = e.cyc(1 * e.it.speed2); m.nodes.outer.rotation.z = TAU / 6 * n * p; m.nodes.inner.rotation.z = -TAU * n * p; glow(m, e, 2.6 + 2.5 * e.kick); const u = m.mats.Energy && m.mats.Energy.uniforms; if (u) { u.uP.value = p; u.uN.value = n; u.uK.value = e.it.glow; u.uB.value = e.kick; } },
  santa(m, p, e) { const n = e.cyc(2 * e.it.speed2); m.nodes.body.rotation.z = .05 * Math.sin(TAU * n * p); },
  pendant(m, p, e) { const n = e.cyc(2 * e.it.speed2); m.nodes.body.rotation.z = .025 * Math.sin(TAU * n * p); },
  heart(m, p, e) { const a = e.ub, k = Math.exp(-Math.pow((a - .06) / .05, 2)) + .55 * Math.exp(-Math.pow((a - .26) / .06, 2)); m.nodes.body.scale.setScalar(1 + .045 * k * e.it.speed2); m.nodes.body.rotation.y = .22 * Math.sin(TAU * e.cyc(1) * p); },
  pet(m, p, e) {
    const D = e.D, tk = Math.floor(p * D * 10 + 1e-4), c = m.c2; m.nodes.body.rotation.z = .07 * Math.sin(TAU * e.cyc(2 * e.it.speed2) * p); m.nodes.body.rotation.y = .12 * Math.sin(TAU * e.cyc(1 * e.it.speed2) * p + 1);
    led(m, 88, 80, 8, tk, x => { const b = Math.floor(p * e.B) % 2, bob = Math.round(1.5 * Math.sin(TAU * p * Math.max(1, Math.round(D / 2)))); const sp = m.special; if (sp.lk !== m.key) { sp.lk = m.key; sp.lg = canvasOf(76, 36, q => { q.imageSmoothingQuality = 'high'; drawLogo(q, m.logo, 0, 0, 76, 36); q.globalCompositeOperation = 'source-atop'; q.globalAlpha = .7; q.fillStyle = c; q.fillRect(0, 0, 76, 36); }); } x.drawImage(sp.lg, 6, 22 + bob);
      x.fillStyle = c; for (let i = 0; i < 4; i++) { if (i < 3 || b) stamp(x, HEART, 5 + i * 11, 5); } stamp(x, STAR, 60 + 10 * b, 5); stamp(x, STAR, 75 - 12 * b, 9 + 2 * b); const n = 12; for (let i = 0; i < n; i++) { const h = 2 + Math.round(9 * Math.abs(Math.sin(i * 2.3 + 1)) * (.35 + .65 * (Math.abs(Math.sin(TAU * p * Math.round(D * 1.5) + i * 1.7))))); x.fillRect(6 + i * 6.5 | 0, 76 - h, 5, h); } }); if (m.mats.Screen) m.mats.Screen.emissiveIntensity = 2.1 * e.it.glow; },
  helmet(m, p, e) {
    const D = e.D, tk = Math.floor(p * D * 15 + 1e-4), n = e.cyc(1 * e.it.speed2); m.nodes.body.rotation.set(.05 * Math.sin(TAU * n * p) + .05 * e.kick, .22 * Math.sin(TAU * n * p + .6), 0); glow(m, e, 2.4 + 3 * e.kick);
    led(m, 96, 36, 8, tk, x => { const N = 24; for (let i = 0; i < N; i++) { const q = Math.abs(i - 11.5), v = (.22 + .78 * e.kick) * (.55 + .45 * Math.sin(q * 1.9 + 2 * Math.cos(q))) * (1.05 - q / 20) + .16 * Math.abs(Math.sin(TAU * p * Math.round(D * .8) + q * .8)), h = Math.round(1 + 15 * clamp(v, 0, 1)); for (let y = 0; y < h; y++) { x.fillStyle = y > 11 ? '#ffffff' : y > 7 ? m.c1b : m.c2; x.globalAlpha = 1 - y * .02; x.fillRect(i * 4, 20 - y, 3, 1); x.fillRect(i * 4, 21 + y, 3, 1); } } }); if (m.mats.Screen) m.mats.Screen.emissiveIntensity = 2.3 * e.it.glow; },
  star(m, p, e) { const n = e.cyc(1 * e.it.speed2), N = m.nodes; N.star.rotation.set(.12 * Math.sin(TAU * n * p + 1), .5 * Math.sin(TAU * n * p), .06 * Math.sin(TAU * 2 * n * p)); N.star.scale.setScalar(1 + .035 * e.kick); N.ring.rotation.set(.10 * Math.sin(TAU * n * p), TAU * n * p, 0); N.bits.rotation.z = .10 * Math.sin(TAU * n * p + 2); },
  butterfly(m, p, e) { const n = e.cyc(3 * e.it.speed2), f = Math.sin(TAU * n * p) + .25 * Math.sin(TAU * 2 * n * p + .6), N = m.nodes; N.left.rotation.y = .30 + .34 * f; N.right.rotation.y = -.30 - .34 * f; N.body.rotation.x = .05 * f; glow(m, e, 3); },
  dragon(m, p, e) { const n = e.cyc(1 * e.it.speed2), w = TAU * n * p, N = m.nodes; if (N.jaw.parent !== N.head) { N.jaw.position.sub(N.head.position); N.head.add(N.jaw); } N.head.rotation.set(.07 * Math.sin(2 * w + 1), .20 * Math.sin(w), .07 * Math.sin(2 * w)); N.jaw.rotation.z = -.05; N.jaw.rotation.x = .10 + .11 * Math.sin(2 * w + .5) + .12 * e.kick * e.it.speed2; N.body.rotation.z = .012 * Math.sin(w); glow(m, e, 3.4 + 2 * e.kick); },
  liquid(m, p, e) { const s = e.k || 1, w = TAU * e.cyc(1 * e.it.speed2) * p, N = m.nodes, sx = clamp((e.dim.w / 2 + .20) / (1.22 * s), .3, 3), sy = clamp((e.dim.h / 2 + .20) / (.60 * s), .3, 3); N.body.scale.set(sx * (1 + .012 * Math.sin(2 * w)), sy * (1 + .025 * Math.sin(2 * w + 1.4)), 1 + .10 * Math.sin(w)); N.body.rotation.z = .012 * Math.sin(w); N.drops.scale.set(sx * (1 + .035 * Math.sin(2 * w + 2)), sy * (1 + .06 * Math.sin(2 * w + .7)), 1); N.drops.rotation.z = .03 * Math.sin(w + 1); },
  cross(m, p, e) { const w = TAU * e.cyc(1 * e.it.speed2) * p; m.nodes.body.rotation.set(0, .38 * Math.sin(w), .05 * Math.sin(2 * w + .5)); },
  cherry(m, p, e) { const w = TAU * e.cyc(1 * e.it.speed2) * p; m.nodes.body.rotation.set(.05 * Math.sin(w + 1), .30 * Math.sin(w), .09 * Math.sin(2 * w)); },
  phone(m, p, e) {
    const w = TAU * e.cyc(1 * e.it.speed2) * p; m.nodes.body.rotation.set(0, .14 * Math.sin(w), .03 * Math.sin(2 * w)); m.nodes.charm.rotation.z = .16 * Math.sin(2 * w + .8); glow(m, e, 1.6 + 1.5 * e.kick); screenLogo(m, p, e, 96, 96, 2.0);
  },
  boombox(m, p, e) {
    const k = e.kick * e.it.speed2, N = m.nodes; for (const q of ['cone1', 'cone2']) N[q].position.z = N[q].userData.home.z + .030 * k; for (const q of ['reel1', 'reel2']) N[q].rotation.z = -TAU * e.cyc(2) * p; N.body.scale.setScalar(1 + .005 * k); glow(m, e, 2 + 4 * e.kick);
    const tk = Math.floor(p * e.D * 15 + 1e-4); led(m, 96, 60, 8, tk, x => { const n = 16; for (let i = 0; i < n; i++) { const v = clamp((.2 + .75 * e.kick * Math.exp(-i * .12) + .25 * Math.abs(Math.sin(TAU * p * Math.round(e.D) + i * 1.3))) * (.7 + .3 * Math.sin(i * 2.1 + 1)), .05, 1), h = Math.round(v * 13); for (let j = 0; j < h; j++) { x.fillStyle = j > 10 ? '#ffffff' : j > 7 ? m.c1b : m.c2; x.fillRect(i * 6 + 1, 57 - j * 4, 5, 3); } } }); if (m.mats.Screen) m.mats.Screen.emissiveIntensity = 2 * e.it.glow;
  },
  disco(m, p, e) { m.nodes.ball.rotation.y = TAU * e.cyc(1 * e.it.speed2) * p; },
};
/* the logo in its own colours on a small colour display, with a clock line and a moving glow behind it */
function screenLogo(m, p, e, W, H, k) {
  const sc = m.special.scr || (m.special.scr = {c: canvasOf(W * 5, H * 5, () => { }), n: -1}), M = m.mats.Screen, tk = Math.floor(p * e.D * 15 + 1e-4); if (!M) return; M.emissiveIntensity = k * e.it.glow * .62;
  if (sc.n !== tk || sc.key !== m.key) { sc.n = tk; sc.key = m.key; const x = sc.c.getContext('2d'), w = W * 5, h = H * 5, a = TAU * p, g = x.createLinearGradient(0, 0, w, h); x.globalAlpha = 1; const h2 = new THREE.Color(m.c2); g.addColorStop(0, '#05060d'); g.addColorStop(.5, h2.clone().multiplyScalar(.35).getStyle()); g.addColorStop(1, '#0a0512'); x.fillStyle = g; x.fillRect(0, 0, w, h);
    x.globalCompositeOperation = 'lighter'; for (let i = 0; i < 3; i++) { const X = w * (.5 + .35 * Math.sin(a + i * 2.1)), Y = h * (.5 + .3 * Math.cos(a + i * 1.7)), q = x.createRadialGradient(X, Y, 0, X, Y, w * .4); q.addColorStop(0, h2.clone().multiplyScalar(.5).getStyle()); q.addColorStop(1, '#000'); x.fillStyle = q; x.fillRect(0, 0, w, h); } x.globalCompositeOperation = 'source-over';
    const z = 1 + .05 * e.kick; drawLogo(x, m.logo, w * (.5 - .43 * z), h * (.5 - .26 * z), w * .86 * z, h * .52 * z); x.fillStyle = 'rgba(255,255,255,.9)'; for (let i = 0; i < 4; i++) x.fillRect(w * .06 + i * 9, h * .09 - i * 4, 6, 4 + i * 4); x.strokeStyle = 'rgba(255,255,255,.9)'; x.lineWidth = 3; x.strokeRect(w * .85, h * .055, 34, 16); x.fillRect(w * .85 + 4, h * .055 + 4, 24, 8); const n = 26; for (let i = 0; i < n; i++) { const v = h * .02 + h * .10 * (.3 + .7 * e.kick) * Math.abs(Math.sin(i * 1.9 + a * Math.round(e.D))); x.fillStyle = m.c2; x.fillRect(w * .08 + i * w * .84 / n, h * .93 - v, w * .84 / n - 5, v); }
    if (!M.emissiveMap || M.emissiveMap.image !== sc.c) { if (M.emissiveMap) M.emissiveMap.dispose(); M.emissiveMap = tex(sc.c); M.needsUpdate = true; } M.emissiveMap.needsUpdate = true; }
}
function glow(m, e, k) { if (m.mats.Glow) m.mats.Glow.emissiveIntensity = k * e.it.glow; }
