/* Detailed 3D models for Logo 3D (wheel, lips, hand, headphones and more). Every model was made for this tool.
   The shapes are small .glb files next to this one, downloaded only when a model is chosen. The surfaces
   (scratches, brushed steel, skin, ice) are worked out in the shader, so no picture files are needed. */
import * as THREE from 'three';
import { CUTE_LIB, CUTE_GROUP, CUTE_DETAIL, CUTE_SETUP, CUTE_ACT, CUTE_KINDS, cuteSurf } from './cute.js';
import { BEAST_LIB, BEAST_GROUP, BEAST_DETAIL, BEAST_ACT, BEAST_KINDS, beastSetup, beastSurf } from './beast.js';
import { FEST_LIB, FEST_GROUP, FEST_DETAIL, FEST_SETUP, FEST_ACT, festSurf } from './fest.js';
import { CRIT_LIB, CRIT_GROUP, CRIT_BEASTS, CRIT_FEST, CRIT_DETAIL, CRIT_SETUP, CRIT_ACT, CRIT_KINDS, critSurf } from './critter.js';
import { fireBook } from './aura.js';   /* used only while drawing, so the two files may load each other */

const TAU = Math.PI * 2, clamp = (v, a, b) => Math.min(b, Math.max(a, v)), lerp = (a, b, t) => a + (b - a) * t, fract = x => x - Math.floor(x), sstep = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const WHITE = new THREE.Color('#ffffff'), easeIO = t => t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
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
  /* living skin: pores and fine lines, uneven colour, and light that spreads under the surface so the shadows turn warm */
  flesh: {H: '(dn(d*320.)*.00035+abs(dn(d*vec3(60.,190.,60.))-.5)*.0006+df(d*17.)*.0011)', R: 'RG=clamp(RG+(df(d*11.)-.45)*.34+(dn(d*210.)-.5)*.12,.16,1.);', C: 'float g=df(d*5.);CO*=.90+.20*g;CO=mix(CO,CO*vec3(1.06,.88,.84),smoothstep(.36,.64,df(d*6.+3.))*.28);CO*=1.-.03*smoothstep(.62,.8,dn(d*85.));if(abs(uTat)>.01&&vRz<-.15){vec2 q=vec2(.5-(d.x+.07)/.80,(d.y-.47)/.80+.5);if(uTat<0.)q=1.-q;if(q.x>0.&&q.x<1.&&q.y>0.&&q.y<1.){float a=texture2D(tTat,q).a*(.86+.14*dn(d*140.))*smoothstep(-.15,-.4,vRz);CO=mix(CO,CO*vec3(.05,.065,.11),a*min(1.,abs(uTat))*.97);}}',
    V: 'vRz=normal.z;', VD: 'varying float vRz;', fn: 'varying float vRz;uniform sampler2D tTat;uniform float uTat;',
    E: '{vec3 L1=normalize(vec3(-.35,.75,.55)),L2=normalize(vec3(.8,.2,.45));float a=dot(normal,L1),b=dot(normal,L2),w=pow(.5+.5*a,2.)-max(a,0.)*.8+.5*(pow(.5+.5*b,2.)-max(b,0.)*.8);totalEmissiveRadiance+=diffuseColor.rgb*vec3(.56,.30,.24)*max(w,0.)*1.35+vec3(.22,.07,.05)*diffuseColor.r*pow(1.-clamp(dot(normal,V),0.,1.),3.)*.5;}'},
  bone: {H: '(df(d*14.)*.004+smoothstep(.55,.75,dn(d*46.))*-.0022+dn(d*130.)*.0008)', R: 'RG=clamp(RG+(df(d*7.)-.45)*.4,.2,1.);', C: 'float g=df(d*3.4);CO*=.74+.46*g;CO=mix(CO,CO*vec3(.72,.55,.36),smoothstep(.50,.72,df(d*7.+9.))*.65);'},
  marble: {R: 'RG=clamp(RG+(df(d*4.)-.45)*.25,.08,1.);', C: 'float g=df(d*2.3),v=1.-smoothstep(0.,.05,abs(dn(d*2.1+g*2.2)-.5));CO=mix(CO*(.9+.16*g),vec3(.30,.31,.35),v*.42);', E: '{float w=.5+.5*dot(normal,normalize(vec3(-.35,.75,.55)));totalEmissiveRadiance+=diffuseColor.rgb*vec3(.10,.10,.11)*w;}'},
  ice: {H: '(df(d*4.)*.035+abs(dn(d*9.)-.5)*.012+dn(d*60.)*.0016)', R: 'float g=df(d*5.);RG=clamp(.05+.55*smoothstep(.42,.66,g),0.,1.);', C: 'float g=df(d*5.),k=1.-smoothstep(.0,.045,abs(dn(d*3.2+df(d*6.)*.5)-.5));CO=mix(CO*vec3(.38,.62,.9),vec3(.93,.98,1.),clamp(smoothstep(.40,.62,g)*.75+k*.6,0.,1.));'},
  /* L: where the fine bumps fade out because they get smaller than a pixel, or they would turn into speckles */
  cloth: {L: '.0014,.0050', H: '(sin(d.x*330.)*sin(d.y*330.+d.z*330.)*.0008+df(d*9.)*.012)', R: 'RG=.92;', C: 'CO*=.72+.5*df(d*7.);'},
  fur: {L: '.0012,.0050', H: '(dn(d*vec3(60.,40.,60.))*.016+dn(d*120.)*.009)', R: 'RG=1.;', C: 'CO*=.78+.4*dn(d*60.);'},
  carbon: {R: 'vec2 q=d.xy*46.;float w=step(.5,fract((floor(q.x)+floor(q.y))*.5+.25));float s=w>.5?sin(fract(q.x)*3.1416):sin(fract(q.y)*3.1416);RG=mix(.5,.2,s);', C: 'vec2 q=d.xy*46.;float w=step(.5,fract((floor(q.x)+floor(q.y))*.5+.25));float s=w>.5?sin(fract(q.x)*3.1416):sin(fract(q.y)*3.1416);CO*=mix(.35,1.6,s)*(w>.5?1.:.62);'},
  mesh: {H: '(-MH(d)*.012)', C: 'CO*=1.-.88*MH(d);', R: 'RG=mix(RG,1.,MH(d));',
    fn: 'float MH(vec3 d){vec3 n=normalize(d-vec3(0.,.095,0.));vec2 q=vec2(atan(n.x,n.z)*10.,n.y*13.);q.x+=step(1.,mod(q.y,2.))*.5;vec2 f=fract(q)-.5;return 1.-smoothstep(.22,.34,length(f));}'},
  /* fine circular grooves: a vinyl record shows a bright bow tie, a CD splits the light into rainbows */
  vinyl: {T: 1, R: 'RG=.32;', E: 'vec3 R=normalize(vRad),Q=normalize(cross(normal,R));for(int i=0;i<3;i++){vec3 L=i==0?normalize(vec3(-.5,.75,.6)):i==1?normalize(vec3(.8,.35,.5)):normalize(vec3(-.1,-.9,.4));vec3 Hh=normalize(L+V);float w=dot(Q,Hh);totalEmissiveRadiance+=vec3(.9,.95,1.)*exp(-w*w*70.)*.055*(.7+.3*dl(vec3(length(vDet.xy)*160.,1.,1.)));}'},
  disc: {T: 1, R: 'RG=.12;', C: 'CO*=.38;', E: 'vec3 R=normalize(vRad),Q=normalize(cross(normal,R));for(int i=0;i<4;i++){vec3 L=i==0?normalize(vec3(-.6,.7,.5)):i==1?normalize(vec3(.85,.3,.45)):i==2?normalize(vec3(.15,-.9,.5)):normalize(vec3(-.9,-.25,.4));vec3 Hh=L+V;float w=dot(Q,normalize(Hh)),u=abs(dot(R,Hh))*1.9;vec3 c=vec3(0.);for(int n=1;n<5;n++){float y=2.*u/float(n)*1.05-1.;c+=max(vec3(0.),1.-pow((y-vec3(.75,.12,-.48))*vec3(2.6,2.9,2.9),vec3(2.)));}totalEmissiveRadiance+=min(c,vec3(1.3))*(exp(-w*w*30.)*.42+.018);}'},
  feather: {H: '(sin((d.x*1.15-abs(d.y)*2.6)*150.)*.00035+dn(d*vec3(30.,90.,1.))*.0012)', R: 'RG=clamp(RG+.10*dn(d*vec3(40.,160.,1.)),0.,1.);', C: 'CO*=.62+.38*smoothstep(.0,.35,d.x)+.1*dn(d*vec3(8.,60.,1.));'},
  petal: {H: '(dn(d*vec3(34.,6.,34.))*.0050+dn(d*70.)*.0006)', R: 'RG=clamp(RG+.2*(dn(d*18.)-.5),0.,1.);', C: 'CO*=.82+.36*df(d*5.);'},
  /* a cut stone: light goes in, bounces off the facets underneath and comes out split into colours. d is measured from the middle of the stone, 1 = its edge */
  gem: {E: `
#ifdef USE_ENVMAP
{vec3 d=vDet;float an=atan(d.y,d.x)*2.5464791,rr=length(d.xy);vec3 cell=vec3(floor(an),floor(rr*2.6+.5*step(.5,fract(an))),step(.5,fract(an)));vec3 sum=vec3(0.);
for(int i=0;i<3;i++){float s=float(i)*7.3;vec3 h=vec3(dh(cell+s),dh(cell+s+3.1),dh(cell+s+5.7))-.5;vec3 n1=normalize(normal+h*(1.1+.5*float(i)));vec3 c1=getIBLRadiance(V,n1,.02);vec3 c2=getIBLRadiance(V,normalize(n1+h.yzx*.10),.02);sum+=vec3(c1.r,mix(c1.g,c2.g,.5),c2.b);}
vec3 g=sum*.42;g=g*g*.9+g*.55;float hot=dh(cell+11.)*.5+.5;totalEmissiveRadiance+=diffuseColor.rgb*(min(g,vec3(5.))*hot+vec3(.10,.115,.14));diffuseColor.rgb*=.06;}
#endif
`},
  /* a pearl: a soft light that seems to sit under the skin, with a hint of pink and green towards the rim */
  pearl: {E: '{float c=clamp(dot(normal,V),0.,1.);vec3 L=normalize(vec3(-.35,.75,.55));float w=.5+.5*dot(normal,L);vec3 t=mix(mix(vec3(1.,.80,.86),vec3(.84,1.,.95),smoothstep(-.6,.6,normal.x)),vec3(1.),smoothstep(.15,.8,c));vec3 b=diffuseColor.rgb*t*(.10+.95*w*w+.30*pow(1.-c,2.));b+=vec3(1.,.97,.93)*(.55*pow(max(0.,dot(reflect(-V,normal),L)),9.)+1.9*pow(max(0.,dot(reflect(-V,normal),L)),130.));totalEmissiveRadiance+=b;diffuseColor.rgb*=.35;}'},
  leaf: {H: '(-(1.-smoothstep(.0,.16,abs(fract((d.x-abs(d.y)*1.1)*9.)-.5)))*.010-(1.-smoothstep(.0,.02,abs(d.y)))*.02)', C: 'float v=max(1.-smoothstep(.0,.12,abs(fract((d.x-abs(d.y)*1.1)*9.)-.5)),1.-smoothstep(.0,.022,abs(d.y)));CO*=.72+.5*df(d*6.);CO=mix(CO,CO*1.9+vec3(.01,.02,0.),v*.55);'},
  bark: {H: '(dn(d*vec3(70.))*.004+dn(d*26.)*.006)', R: 'RG=clamp(RG+.3*(dn(d*30.)-.4),.1,1.);', C: 'CO*=.55+.9*df(d*14.);'},
  /* small stones set side by side, each one tilted its own way */
  pave: {H: 'PV(d).x*.016', R: 'RG=mix(.04,.3,PV(d).z);', C: 'vec3 v=PV(d);CO=mix(vec3(.95,.97,1.)*(.55+.9*v.y),CO*.55,v.z);',
    fn: 'vec3 PV(vec3 d){vec3 q=d*30.;q.xy+=.5*step(1.,mod(floor(q.zz),2.));vec3 i=floor(q),f=fract(q)-.5;float e=dh(i),g=dh(i+7.),l=length(f);return vec3(dot(f,normalize(vec3(e-.5,g-.5,dh(i+3.)-.5)))*2.*(1.-smoothstep(.4,.55,l)),e,smoothstep(.40,.52,l));}'},
  /* fine glitter: each grain has its own tilt and colour */
  glitter: {L: '.006,.04', H: 'GG(d).x*.010', R: 'RG=.10;', C: 'vec2 g=GG(d);CO*=.70+.75*g.y;', E: '{vec3 V0=normalize(vViewPosition);vec2 g=GG(vDet);float t=fract(g.y*7.+dot(normalize(normal),normalize(V0+vec3(.2,.6,.4)))*3.);totalEmissiveRadiance+=mix(diffuseColor.rgb,vec3(1.),.6)*smoothstep(.93,1.,t)*1.6+diffuseColor.rgb*.16;}',
    fn: 'vec2 GG(vec3 d){vec3 q=d*62.;vec3 i=floor(q),f=fract(q)-.5;float e=dh(i),g=dh(i+7.);return vec2(dot(f,normalize(vec3(e-.5,g-.5,dh(i+3.)-.5)))*2.,e);}'},
  sparkle: {H: 'GH(d).x*.012', R: 'RG=.05;', C: 'CO*=.75+.6*GH(d).y;',
    fn: 'vec2 GH(vec3 d){vec3 q=d*34.;vec3 i=floor(q),f=fract(q)-.5;float e=dh(i),g=dh(i+7.);return vec2(dot(f,normalize(vec3(e-.5,g-.5,dh(i+3.)-.5)))*2.,e);}'},
};
/* does this surface paint a second colour? (the Blender export bakes it) */
export const paintsTwo = k => /uTwo/.test((DETAIL[k] || {}).C || '');
Object.assign(DETAIL, CUTE_DETAIL, BEAST_DETAIL, CRIT_DETAIL, FEST_DETAIL);
export function detail(m, kind, scale = 1) {
  const D = DETAIL[kind] || {};
  m.onBeforeCompile = s => {
    s.vertexShader = 'varying vec3 vDet;\n' + s.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>\nvDet=position*${scale.toFixed(3)};`);
    if (D.V) s.vertexShader = D.VD + '\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n' + D.V);
    let f = 'varying vec3 vDet;\n' + NOISE + '\n' + (D.fn || '') + '\n' + s.fragmentShader;
    if (D.C) f = f.replace('#include <color_fragment>', `#include <color_fragment>\n{vec3 d=vDet,CO=diffuseColor.rgb;${D.C}diffuseColor.rgb=CO;}`);
    if (D.R) f = f.replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>\n{vec3 d=vDet;float RG=roughnessFactor;${D.R}roughnessFactor=RG;}`);
    if (D.H) f = f.replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>\n{vec3 d=vDet;float h0=${D.H};float lod=1.-smoothstep(${D.L || '.004,.03'},length(fwidth(vDet)));vec2 dh2=vec2(dFdx(h0),dFdy(h0))*lod*${(1 / scale).toFixed(3)};vec3 sx=dFdx(-vViewPosition),sy=dFdy(-vViewPosition);vec3 r1=cross(sy,normal),r2=cross(normal,sx);float dt=dot(sx,r1)*faceDirection;vec3 gr=sign(dt)*(dh2.x*r1+dh2.y*r2);normal=normalize(abs(dt)*normal-gr*uDetS);}`).replace('varying vec3 vDet;', 'varying vec3 vDet;uniform float uDetS;');
    if (D.T) { s.vertexShader = 'varying vec3 vRad;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvRad=normalMatrix*vec3(position.xy,0.);'); f = 'varying vec3 vRad;\n' + f; }
    /* a coloured light from behind: it draws the outline of dark parts on a dark stage */
    f = f.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n{vec3 V=normalize(vViewPosition);float fr=pow(1.-clamp(abs(dot(normal,V)),0.,1.),2.6);float s1=max(0.,dot(normal,normalize(vec3(-.85,.35,-.25)))),s2=max(0.,dot(normal,normalize(vec3(.8,.55,-.25))));totalEmissiveRadiance+=uRim*fr*(s1*1.25+s2*.7+.05);if(uGelK>.001){float a=clamp(dot(normal,normalize(vec3(-.92,.18,.30)))*.62+.38,0.,1.),b=clamp(dot(normal,normalize(vec3(.92,.05,.30)))*.62+.38,0.,1.),m0=metalnessFactor;vec3 base=mix(diffuseColor.rgb,vec3(dot(diffuseColor.rgb,vec3(.33))),.25);vec3 g=uGelA*a*a*a*(1.+2.6*fr)+uGelB*b*b*b*(1.+2.6*fr);totalEmissiveRadiance+=uGelK*g*(base*mix(.66,.16,m0)+fr*mix(.34,.75,m0));}' + (D.E || '') + '}').replace('varying vec3 vDet;', 'varying vec3 vDet;uniform vec3 uRim,uGelA,uGelB;uniform float uGelK;');
    const U = m.userData; s.uniforms.uGelA = U.gelA || (U.gelA = {value: new THREE.Color(0, 0, 0)}); s.uniforms.uGelB = U.gelB || (U.gelB = {value: new THREE.Color(0, 0, 0)}); s.uniforms.uGelK = U.gelK || (U.gelK = {value: 0}); if (D.V) { s.uniforms.tTat = U.tTat || (U.tTat = {value: null}); s.uniforms.uTat = U.uTat || (U.uTat = {value: 0}); }
    s.uniforms.uRim = m.userData.rim || (m.userData.rim = {value: new THREE.Color(0, 0, 0)});
    s.uniforms.uDetS = m.userData.detS || (m.userData.detS = {value: 1});
    s.fragmentShader = f;
  };
  m.customProgramCacheKey = () => 'det-' + kind + scale; return m;
}
const P = (o, k, sc) => { const m = new THREE.MeshPhysicalMaterial({vertexColors: true, ...o}); return detail(m, k, sc); };
/* the named materials the models are built with. c1 = main colour, c2 = glow colour (both can be changed) */
const SURF = {
  Dial: () => P({color: '#0b0d12', metalness: .6, roughness: .22, clearcoat: 1, clearcoatRoughness: .02}, 'spun'),
  Gold2: () => P({color: '#dfe3ea', metalness: 1, roughness: .14, envMapIntensity: 1.2}, 'chrome'),
  Chrome: () => P({color: '#eef1f7', metalness: 1, roughness: .055, envMapIntensity: 1.35}, 'chrome'),
  Scale: () => P({color: '#e9ecf3', metalness: 1, roughness: .13, envMapIntensity: 1.35}),
  Skin: c => { const m = P({color: !c.c1 || c.c1 === '#e9edf5' ? '#e8bfa6' : c.c1, metalness: 0, roughness: .43, clearcoat: .22, clearcoatRoughness: .38, envMapIntensity: 1.25, specularIntensity: .8}, 'flesh'); /* light that scatters inside the skin: shadows stay warm */ m.emissive.copy(m.color).multiply(new THREE.Color('#ffb9a4')); m.emissiveIntensity = .09; m.userData.tTat = {value: null}; m.userData.uTat = {value: 0}; if (c.tat && c.logo) { const t = tex(canvasOf(512, 512, x => drawLogo(x, c.logo, 6, 6, 500, 500))); m.userData.tTat.value = t; m.userData.uTat.value = 1; m.addEventListener('dispose', () => t.dispose()); } return m; },
  Nail: c => P({color: c.c2, metalness: .15, roughness: .07, clearcoat: 1, clearcoatRoughness: .02, envMapIntensity: 1.6}),
  Satin: () => P({color: '#9298a3', metalness: .62, roughness: .33, envMapIntensity: 1.5, clearcoat: .35, clearcoatRoughness: .3}),
  Gloss: () => P({color: '#08080b', metalness: .15, roughness: .16, clearcoat: 1, clearcoatRoughness: .05, envMapIntensity: 1.5}),
  Onyx: () => P({color: '#0a0b0f', metalness: .2, roughness: .05, clearcoat: 1, envMapIntensity: 1.8}),
  Chip: () => P({color: '#1d3fc4', metalness: 0, roughness: .34, clearcoat: .6, clearcoatRoughness: .2}),
  ChipW: () => P({color: '#f2f3f7', metalness: 0, roughness: .34, clearcoat: .6, clearcoatRoughness: .2}),
  Bone: () => P({color: '#e2d4b6', metalness: 0, roughness: .50, clearcoat: .15, clearcoatRoughness: .5, envMapIntensity: .8}, 'bone'),
  Marble: () => P({color: '#f1efec', metalness: 0, roughness: .22, clearcoat: .6, clearcoatRoughness: .1}, 'marble'),
  Grill: () => P({color: '#f2f5fb', metalness: .92, roughness: .16, envMapIntensity: 2.4, emissive: '#b9c4da', emissiveIntensity: .26}, 'chrome'),
  GrillG: () => P({color: '#f3b48c', metalness: 1, roughness: .15, envMapIntensity: 2.2, emissive: '#c87a48', emissiveIntensity: .24}, 'chrome'),
  Tooth: () => P({color: '#f8f2e6', metalness: 0, roughness: .14, emissive: '#d9d0c0', emissiveIntensity: .20, clearcoat: 1, clearcoatRoughness: .05}),
  GoldSkin: () => P({color: '#ffc45a', metalness: 1, roughness: .12, envMapIntensity: 1.35}, 'chrome'),
  BlackChrome: () => P({color: '#17181d', metalness: 1, roughness: .07, envMapIntensity: 1.7}, 'chrome'),
  Ivory: () => P({color: '#fff3dc', metalness: 0, roughness: .22, clearcoat: 1}),
  Tongue: () => P({color: '#b3182f', metalness: 0, roughness: .3, clearcoat: 1, clearcoatRoughness: .1}),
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
Object.assign(SURF, cuteSurf(P), beastSurf(P), critSurf(P), festSurf(P));
export const surface = (name, c = {c1: '#c4123a', c2: '#2b7bff'}) => (SURF[name] || SURF.Chrome)(c);

/* ---------------------------------------------------------------- the models */
/* L = size of the logo. spot(L) gives where a model starts: x, y, z, s (its longest side) and turns in degrees */
const mid = (a, b) => (a + b) / 2;
/* the jaw of the skull for a gap between the teeth: how far it opens (the head leans back by half of that) and where the upper teeth then are */
const JAW = {u: [-.478, .672], l: [-.336, .687], j: [-.13, -.03], max: .66};
function jawFor(gap) {
  const at = th => { const c = Math.cos(th / 2), n = Math.sin(th / 2), y = JAW.u[0] * c + JAW.u[1] * n, z = -JAW.u[0] * n + JAW.u[1] * c, a = JAW.l[0] * c - JAW.l[1] * n, b = JAW.j[0] * c + JAW.j[1] * n; return {th, y, z, gap: y - (a + b)}; };
  let a = 0, b = JAW.max; for (let i = 0; i < 22; i++) { const c = (a + b) / 2; if (at(c).gap < gap) a = c; else b = c; } return at((a + b) / 2);
}
export const LIB = {
  headphones: {n: 'Headphones', d: 'Studio headphones that hold the name between the ear cups.', c1: '#c4123a', c2: '#2f7dff', o: ['spin', 'glow'], hits: 1, sp: 'Nod', spot: L => ({y: .16, z: -.05, s: clamp(L.w * 1.22, 1.3, 3)})},
  turntable: {n: 'DJ Turntable', d: 'The record spins with your logo on its label.', c1: '#c4123a', c2: '#2f7dff', text: 'DJ SET', o: ['spin', 'glow'], sp: 'Record speed', spot: L => ({y: -L.h * .5 - .42, z: .1, s: clamp(L.w * .85, 1, 2), rx: -58})},
  speaker: {n: 'Subwoofer', d: 'The cones punch out on every beat (Beat in the Animation tab).', c1: '#c4123a', c2: '#2f7dff', o: ['spin', 'glow'], hits: 1, sp: 'Punch', spot: L => ({x: L.w / 2 + .42, y: .12, z: -.12, s: clamp(L.h * 1.9, 1.05, 1.6), ry: -24})},
  mic: {n: 'Stage Mic', d: 'A chrome stage microphone with a real mesh head.', c1: '#16171c', c2: '#2f7dff', o: ['spin', 'glow'], sp: 'Turn', spot: L => ({x: L.w / 2 + .1, y: .1, z: .2, s: clamp(L.h * 1.9, .9, 1.7), rz: -28, rx: 12})},
  disco: {n: 'Mirror Ball', d: 'Hundreds of small mirrors that flash as it turns.', c1: '#ffffff', c2: '#ff4fd8', o: ['spin'], hits: 1, sp: 'Turning speed', spot: L => { const s = clamp(L.h * 1.7, .8, 1.6); return {y: L.h / 2 + s * .36, z: -s * .42, s}; }},
  wheel: {n: 'Street Wheel', d: 'A chrome rim with brake, tyre tread and your name on the tyre.', c1: '#e01a2b', c2: '#2f7dff', text: 'MOTION', o: ['spin', 'glow'], hits: 1, sp: 'Rolling speed', spot: L => { const s = clamp(Math.max(L.h * 2.2, L.w * .74), .9, 2.2); return {y: 0, z: -s * .19 - L.d / 2 - .03, s}; }},
  lips: {n: 'Lips + Grill', d: 'Full glossy lips with a grill. They open, then bite the name: the teeth stop on the letters.', c1: '#c20f2e', c2: '#ff4f8b', o: ['spin'], touch: 1, hits: 1, sp: 'Mouth motion', spot: L => { const k = clamp(Math.max(L.w / 1.44, L.h / .80), .7, 2.4); return {z: -.02 * k, s: 2 * k}; }},
  cd: {n: 'Holo Disc', d: 'A chrome disc that splits the light into rainbows while it spins.', c2: '#7fd0ff', o: ['spin'], sp: 'Spin speed', spot: L => { const s = clamp(Math.max(L.h * 2.2, L.w * .8), .9, 2.4); return {z: -L.d / 2 - .12, s, ry: -12}; }},
  pet: {n: 'Pixel Pet', d: 'A handheld pixel toy. Your logo plays on its LED screen with hearts and a small equalizer.', c1: '#7a3cff', c2: '#4dff8a', o: ['spin', 'glow'], hits: 1, opts: [['skin', 'Hand', [['', 'Real skin'], ['chrome', 'Chrome'], ['black', 'Black chrome'], ['gold', 'Gold']]]], togs: [['hands', 'Show the hand']], def: {hands: true, skin: ''}, sp: 'Swing', spot: L => { const s = clamp(L.h * 2.4, 1, 1.9); return {x: L.w / 2 + s * .32, y: .05, z: .05, s, ry: -14}; }},
  helmet: {n: 'DJ Helmet', d: 'A sci-fi helmet. The lights on the visor are an equalizer that follows the beat.', c1: '#e9edf5', c2: '#21d4ff', o: ['spin', 'glow'], hits: 1, sp: 'Head motion', spot: L => { const s = clamp(L.h * 2.7, 1.1, 2.1); return {y: L.h / 2 + s * .22, z: -s * .4, s}; }},
  heart: {n: 'Thorn Heart', d: 'A chrome heart wrapped in barbed wire. It beats in time with the music.', c1: '#ff2d4d', c2: '#ff5b7a', o: ['spin'], hits: 1, sp: 'Heartbeat', spot: L => { const s = clamp(Math.max(L.h * 2.4, L.w * .7), 1, 2.2); return {z: -s * .24 - L.d / 2, s}; }},
  pendant: {n: 'Pendant Chain', d: 'Two hands hold up a chain, and your logo hangs from it and swings like a pendant.', c1: '#dfe3ec', c2: '#ffd27a', o: ['spin'], hits: 1, touch: 1, opts: [['skin', 'Hands', [['', 'Real skin'], ['chrome', 'Chrome'], ['black', 'Black chrome'], ['gold', 'Gold']]]], togs: [['hands', 'Show the hands']], def: {hands: true, skin: ''}, sp: 'Swing', spot: L => { const k = clamp(L.h * .50 + L.w * .06, .26, .62); return {y: L.h / 2, z: 0, s: 3 * k}; }},
  portal: {n: 'Star Portal', d: 'A sci-fi gate with turning rings, cables and a whirl of light behind your name.', c1: '', c2: '#22c8ff', o: ['spin', 'glow'], hits: 1, sp: 'Turning speed', spot: L => { const s = clamp(Math.max(L.h * 2.7, L.w * .95), 1.3, 2.8); return {z: -s * .06 - L.d / 2 - .1, s}; }},
  mech: {n: 'Mech Frame', d: 'Armour plates, pistons and cables on both sides. It fits itself to your logo and pumps on the beat.', c1: '#d7dce6', c2: '#ff7a1a', o: ['spin', 'glow'], hits: 1, sp: 'Punch', spot: L => ({s: clamp(Math.max(L.w + .9, L.h * 3), 1.6, 5), z: -.05})},
  santa: {n: 'Santa Hat', d: 'A soft hat with fluffy fur for the corner of your name.', c1: '#c40f1f', c2: '#ffb0a0', o: ['spin'], sp: 'Wobble', spot: L => { const s = clamp(L.h * .95, .4, .9); return {x: -L.w / 2 + s * .22, y: L.h / 2 + s * .22, z: .02, s, rz: 16, rx: 10}; }},
  hand: {n: 'Real Hand', d: 'A smooth hand with real jewellery that holds your name and turns round with it. Pick a style, then change the pose, the rings and how it moves.', c1: '#eec4ad', c2: '#a3122f', o: ['spin'], pics: {pose: 'pose:', set: 'ring:', wrist: 'wrist:', extra: 'extra:'}, opts: [['move', 'How it moves', () => HAND_MOVES], ['pose', 'Pose', () => POSE_OPTS], ['set', 'Rings', [['none', 'None'], ['slim', 'Slim'], ['bold', 'Bold bands'], ['stack', 'Iced'], ['horn', 'Beast ring'], ['tip', 'Crown on the finger'], ['', 'Classic gold']]], ['wrist', 'Wrist', [['none', 'Nothing'], ['watch', 'Gold watch'], ['silver', 'Silver watch'], ['curb', 'Heavy chains'], ['strap', 'Studded band'], ['chain', 'Fine chains'], ['both', 'Watch and chains']]], ['extra', 'Extra', [['none', 'None'], ['charm', 'Hanging charm'], ['chip', 'Poker chip'], ['cash', 'Cash'], ['phones', 'Headphones'], ['notes', 'Neon notes']]], ['nails', 'Nails', [['none', 'None'], ['', 'Long and sharp']]]], togs: [['tat', 'Your logo as a tattoo on the back']], touch: 1, def: {style: 'dj', pose: '', nails: 'none', wrist: 'watch', set: 'bold', extra: 'notes', move: 'flip', tat: true, gel: 'red', rings: true}, sp: 'Speed', kinds: [['', 'Real skin'], ['steel', 'Steel'], ['gloss', 'Black gloss'], ['chrome', 'Mirror chrome'], ['black', 'Black chrome'], ['gold', 'Gold'], ['marble', 'Statue']], hits: 1, spot: (L, it) => { const k = clamp(Math.max(L.h * 1.3, L.w * .57), .7, 1.9); return {y: .10 * k, z: -.10 * k - L.d / 2, s: 2.28 * k}; }},
  skull: {n: 'Skull', d: 'A real human skull with gold teeth and glowing eyes. It bites the name once and holds it between its teeth.', opts: [['move', 'How it moves', [['', 'Bites once, then holds'], ['hold', 'Holds it, jaw still'], ['chew', 'Chews on the beat']]]], kinds: [['', 'Chrome'], ['bone', 'Real bone'], ['black', 'Black chrome'], ['gold', 'Gold'], ['marble', 'Stone']], touch: 1, hits: 1, c1: '#e9edf5', c2: '#ff2a2a', o: ['spin', 'glow'], sp: 'Head motion', spot: L => { const k = Math.max(L.h / .29, L.w * .70, 1); if (k <= Math.max(2.5, L.w * 1.2)) { const j = jawFor(L.h / k); return {y: L.h / 2 - j.y * k, z: .1 * L.d - j.z * k, s: k}; } const q = clamp(Math.max(L.h * 1.7, L.w * .62), .8, 1.8); return {y: L.h / 2 + .44 * q, z: -.66 * q - L.d / 2, s: 1.54 * q}; }},
  tribal: {n: 'Tribal Frame', d: 'Sharp liquid-chrome strokes on both sides. It fits itself to the width of your logo.', c1: '#e9edf5', c2: '#9a4bff', o: ['spin'], hits: 1, sp: 'Breathing', spot: L => ({s: clamp(L.w + 1.5, 1.6, 4.2), z: -.04})},
  star: {n: 'Y2K Star', d: 'A big chrome star with sharp orbits, the look of early 2000s logos.', c1: '', c2: '#8fb6ff', o: ['spin'], hits: 1, sp: 'Turning speed', spot: L => { const s = clamp(Math.max(L.h * 4, L.w * 1.25), 1.5, 3.6); return {z: -s * .20 - L.d / 2, s}; }},
  butterfly: {n: 'Chrome Butterfly', d: 'Liquid chrome wings with coloured glass. It flaps its wings.', c1: '', c2: '#a35bff', o: ['spin', 'glow'], hits: 1, sp: 'Wing speed', spot: L => { const s = clamp(Math.max(L.h * 3, L.w * 1.1), 1.3, 2.9); return {y: s * .08, z: -s * .16 - L.d / 2, s}; }},
  dragon: {n: 'Chrome Dragon', d: 'A dragon that swims behind the name, looks over it and breathes fire on the letters.', c1: '', c2: '#ff3b1f', o: ['spin', 'glow'], sp: 'Motion', hits: 1, spot: L => ({s: 3.6 * clamp(Math.min(L.h * .95, L.w * .42), .5, 1.05)})},
  liquid: {n: 'Liquid Chrome Splash', d: 'A splash of liquid chrome round the name. It fits itself to your logo.', c1: '', c2: '#6ea8ff', o: ['spin'], sp: 'Flow', spot: L => ({s: clamp(L.w + .9, 1.6, 4), z: 0})},
  cross: {n: 'Gothic Cross', d: 'A chrome cross with stones on a chain.', c1: '', c2: '#d3112f', o: ['spin'], hits: 1, sp: 'Swing', spot: L => { const s = clamp(Math.max(L.h * 6.2, L.w * 1.9), 2.4, 5); return {y: s * .13, z: -s * .07 - L.d / 2 - .02, s}; }},
  cherry: {n: 'Chrome Cherries', d: 'Two glossy cherries with chrome leaves. They swing.', c1: '#c2081f', c2: '#ff5b7a', o: ['spin'], sp: 'Swing', spot: L => { const s = clamp(L.h * 1.5, .7, 1.4); return {x: L.w / 2 + s * .10, y: L.h / 2 + s * .12, z: .05, s, rz: -8}; }},
  phone: {n: 'Flip Phone', d: 'A Y2K flip phone. Your logo plays on its screen.', c1: '#ff5fb4', c2: '#66e0ff', o: ['spin', 'glow'], hits: 1, sp: 'Swing', spot: L => { const s = clamp(L.h * 2.7, 1.2, 2.1); return {x: L.w / 2 + s * .28, y: .05, z: .05, s, ry: -18}; }},
  boombox: {n: 'Boombox', d: 'A chrome tape player. The speakers punch and the display follows the beat.', c1: '#dfe3ec', c2: '#ff2f6d', o: ['spin', 'glow'], hits: 1, sp: 'Punch', spot: L => { const s = clamp(L.w * 1.15, 1.5, 2.8); return {y: L.h / 2 + s * .19, z: -s * .16 - L.d / 2, s}; }},
};
Object.assign(LIB, CUTE_LIB, BEAST_LIB, CRIT_LIB, FEST_LIB);
for (const k in LIB) { const m = LIB[k]; m.opts = [...(m.opts || []), ['gel', 'Coloured light', () => GEL_OPTS]]; }
/* ready hands: pose, skin, light, jewellery and motion that go together */
const HS = (n, o) => [n, {pose: '', kind: '', set: 'none', wrist: 'none', extra: 'none', nails: 'none', move: 'flip', tat: true, tilt: 10, rz: -10, gel: '', c1: '#eec4ad', c2: '#ffb070', ...o}];
export const HAND_STYLES = {
  dj: HS('DJ Fever', {set: 'bold', wrist: 'watch', extra: 'notes', gel: 'red', c2: '#ff3322'}),
  steel: HS('Steel Grip', {kind: 'steel', set: 'horn', wrist: 'curb', gel: 'rose', move: 'spin', c2: '#ff9ad8'}),
  drop: HS('Golden Drop', {tilt: 0, rz: 0, pose: 'above', set: 'horn', wrist: 'curb', gel: 'gold', move: 'turn', c2: '#ffb52e', c1: '#f4d3bd'}),
  lucky: HS('Lucky Cross', {pose: 'cross', set: 'stack', wrist: 'silver', extra: 'chip', gel: 'duo', c2: '#4a7dff'}),
  ice: HS('Ice Point', {pose: 'point', set: 'stack', wrist: 'strap', gel: 'ice', c2: '#4fd0ff'}),
  gloss: HS('Black Gloss', {pose: 'rock', kind: 'gloss', set: 'slim', wrist: 'curb', gel: 'violet', c2: '#a35bff'}),
  king: HS('Crowned', {pose: 'peace', set: 'tip', wrist: 'silver', extra: 'cash', gel: 'coral', c2: '#ff6a5a'}),
  attitude: HS('Attitude', {pose: 'mid', set: 'horn', wrist: 'watch', extra: 'cash', gel: 'purple', c2: '#c05bff'}),
  call: HS('Call Me', {pose: 'shaka', set: 'bold', wrist: 'watch', extra: 'phones', gel: 'sunset', c2: '#ff8a3a'}),
};
export const LIB_GROUPS = [[BEAST_GROUP[0], [...BEAST_GROUP[1], ...CRIT_BEASTS]], CRIT_GROUP, CUTE_GROUP, ['DJ and music', ['headphones', 'turntable', 'speaker', 'mic', 'disco', 'helmet', 'boombox']], ['Y2K chrome', ['starset', 'ystars', 'star', 'butterfly', 'dragon', 'liquid', 'heart', 'cross', 'cherry', 'phone', 'pet', 'cd', 'tribal']], ['Street', ['wheel', 'lips', 'hand', 'pendant', 'skull']], ['Sci-fi and season', ['portal', 'mech', 'santa']], ['Festivals', [...CRIT_FEST, ...FEST_GROUP]]];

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
function plain(g, m, duo) {
  const o = new THREE.BufferGeometry(), v = new THREE.Vector3(), n3 = new THREE.Matrix3().getNormalMatrix(m), p = g.attributes.position, n = g.attributes.normal, N = p.count, P3 = new Float32Array(N * 3), N3 = new Float32Array(N * 3);
  for (let i = 0; i < N; i++) { v.fromBufferAttribute(p, i).applyMatrix4(m).toArray(P3, i * 3); v.fromBufferAttribute(n, i).applyMatrix3(n3).normalize().toArray(N3, i * 3); }
  o.setAttribute('position', new THREE.BufferAttribute(P3, 3)); o.setAttribute('normal', new THREE.BufferAttribute(N3, 3));
  if (g.attributes.uv) { const u = new Float32Array(N * 2); const q = [1e9, 1e9, -1e9, -1e9], A = g.attributes.uv; for (let i = 0; i < N; i++) { q[0] = Math.min(q[0], A.getX(i)); q[1] = Math.min(q[1], A.getY(i)); q[2] = Math.max(q[2], A.getX(i)); q[3] = Math.max(q[3], A.getY(i)); }
    /* every picture area is laid out over the full 0..1 square; compressing the file may have scaled it */
    for (let i = 0; i < N; i++) { u[i * 2] = (A.getX(i) - q[0]) / (q[2] - q[0] || 1); u[i * 2 + 1] = 1 - (A.getY(i) - q[1]) / (q[3] - q[1] || 1); } o.setAttribute('uv', new THREE.BufferAttribute(u, 2)); }
  const c = g.attributes.color, C = new Float32Array(N * 3); for (let i = 0; i < N; i++) { const a = c ? c.getX(i) : 1; C[i * 3] = C[i * 3 + 1] = C[i * 3 + 2] = Math.pow(a, 1.5); } o.setAttribute('color', new THREE.BufferAttribute(C, 3));
  /* two more numbers of the living creatures: how much of the second colour, how long the hair */
  if (duo && c) { const D = new Float32Array(N * 2); for (let i = 0; i < N; i++) { D[i * 2] = c.getY(i); D[i * 2 + 1] = c.getZ(i); } o.setAttribute('aDuo', new THREE.BufferAttribute(D, 2)); }
  if (g.index) o.setIndex(new THREE.BufferAttribute(N > 65535 ? Uint32Array.from(g.index.array) : Uint16Array.from(g.index.array), 1)); return o;
}
/* the sculpted pieces of a model file as plain shapes: {group: {home, list: [[surface, shape], ...]}} */
export async function rawParts(id) {
  const src = (await rawModel(id)).scene, out = {}; src.updateMatrixWorld(true);
  src.traverse(o => { if (!o.isMesh) return; let nm = ''; for (let q = o; q && q !== src; q = q.parent) if (/^[a-z][A-Za-z0-9]*$/.test(q.name || '')) nm = q.name; let q = o; while (q && q.name !== nm) q = q.parent;
    const k = nm || 'root', G = out[k] || (out[k] = {home: nm && q ? new THREE.Vector3().setFromMatrixPosition(q.matrixWorld) : new THREE.Vector3(), list: []}); G.list.push([o.material.name, plain(o.geometry, new THREE.Matrix4().makeTranslation(...G.home.clone().negate().toArray()).multiply(o.matrixWorld))]); });
  return out;
}
/* a skin with bones. The bones get a plain start position without turns, so a bend is simply a turn round an axis of the model */
function skinOf(o, bones) {
  const g = o.geometry, n = g.attributes.position.count, P3 = new Float32Array(n * 3), N3 = new Float32Array(n * 3), v = new THREE.Vector3(), c = g.attributes.color, C = new Float32Array(n * 3), G = new THREE.BufferGeometry(), B0 = o.material.name === 'Skin';
  for (let i = 0; i < n; i++) { v.fromBufferAttribute(g.attributes.position, i); o.applyBoneTransform(i, v); v.applyMatrix4(o.matrixWorld).toArray(P3, i * 3); v.fromBufferAttribute(g.attributes.normal, i).normalize().toArray(N3, i * 3); const a = c ? c.getX(i) : 1, q = c && B0 ? 1 - Math.min(1, c.getY(i) / Math.max(.05, a)) : 0; C[i * 3] = Math.pow(a, .9) * (1 + .06 * q); C[i * 3 + 1] = Math.pow(a, 1.6) * (1 + .02 * q); C[i * 3 + 2] = Math.pow(a, 1.9) * (1 + .12 * q); }
  G.setAttribute('position', new THREE.BufferAttribute(P3, 3)); G.setAttribute('normal', new THREE.BufferAttribute(N3, 3)); G.setAttribute('color', new THREE.BufferAttribute(C, 3)); G.setAttribute('skinIndex', g.attributes.skinIndex.clone()); G.setAttribute('skinWeight', g.attributes.skinWeight.clone()); G.setIndex(new THREE.BufferAttribute(n > 65535 ? Uint32Array.from(g.index.array) : Uint16Array.from(g.index.array), 1));
  const src = o.skeleton.bones, W = src.map(b => new THREE.Vector3().setFromMatrixPosition(b.matrixWorld)), B = src.map(b => { const q = new THREE.Bone(); q.name = b.name; bones[b.name] = q; return q; }), m = new THREE.SkinnedMesh(G, new THREE.MeshBasicMaterial());
  src.forEach((b, i) => { const k = src.indexOf(b.parent); B[i].position.copy(W[i]); if (k >= 0) { B[i].position.sub(W[k]); B[k].add(B[i]); } else m.add(B[i]); B[i].userData.home = W[i]; });
  m.updateMatrixWorld(true); m.bind(new THREE.Skeleton(B)); m.frustumCulled = false; G.computeBoundingSphere(); m.boundingSphere = G.boundingSphere.clone(); G.computeBoundingBox(); m.boundingBox = G.boundingBox.clone(); return m;
}
/* other looks of a model: which surface is replaced by which */
/* two coloured lamps, one from each side */
export const GELS = {purple: ['#8a2bff', '#ff4fd0'], duo: ['#ff1f14', '#1f4dff'], ice: ['#35d6ff', '#2f49ff'], gold: ['#ffa412', '#ff6a08'], red: ['#ff1408', '#ff3a1c'], acid: ['#43ff2a', '#16d6a0'], sunset: ['#ff7a1a', '#c02bff'], rose: ['#27c7c9', '#ff6fd2'], violet: ['#5a2bff', '#b04bff'], coral: ['#ff5a48', '#ff8f7a']};
const GEL_OPTS = [['', 'Off'], ['purple', 'Purple'], ['duo', 'Red and blue'], ['ice', 'Ice blue'], ['gold', 'Gold'], ['red', 'Red'], ['acid', 'Acid green'], ['sunset', 'Sunset'], ['rose', 'Pink and teal'], ['violet', 'Violet'], ['coral', 'Coral']];
const KINDS = {hand: {steel: {Skin: 'Satin', Nail: 'DarkChrome'}, gloss: {Skin: 'Gloss'}, chrome: {Skin: 'Chrome', Nail: 'DarkChrome'}, black: {Skin: 'BlackChrome'}, marble: {Skin: 'Marble', Nail: 'Gold'}, gold: {Skin: 'GoldSkin'}}, skull: {bone: {Metal: 'Bone', Gold: 'Tooth'}, gold: {Metal: 'GoldSkin', Tooth: 'Chrome', Gold: 'Chrome'}, black: {Metal: 'BlackChrome', Tooth: 'Chrome'}, marble: {Metal: 'Marble'}}};
Object.assign(KINDS, CUTE_KINDS, BEAST_KINDS, CRIT_KINDS);
/* a ready model: {root, nodes, mats, set(settings, info), update(p, e), dispose()} */
export async function loadLib(id) {
  const src = (await rawModel(id)).scene, root = new THREE.Group(), nodes = {}, mats = {}, bones = {}; src.updateMatrixWorld(true); const own = [];
  src.traverse(o => {
    if (!o.isMesh) return; let top = o; while (top.parent && top.parent !== src) top = top.parent; let nm = ''; for (let q = o; q && q !== src; q = q.parent) if (/^[a-z][A-Za-z0-9]*$/.test(q.name || '')) nm = q.name;
    const grp = nm || 'root'; if (!nodes[grp]) { const g = nodes[grp] = new THREE.Group(); g.name = grp; let q = o; while (q && q.name !== nm) q = q.parent; if (nm && q) { g.position.setFromMatrixPosition(q.matrixWorld); } g.userData.home = g.position.clone(); root.add(g); }
    if (o.isSkinnedMesh) { const m = skinOf(o, bones); own.push(m.geometry); m.userData.surf = o.material.name; m.name = 'skin'; nodes[grp].position.set(0, 0, 0); nodes[grp].add(m); return; }
    const inv = new THREE.Matrix4().makeTranslation(...nodes[grp].position.clone().negate().toArray()).multiply(o.matrixWorld), name = o.material.name, m = new THREE.Mesh(plain(o.geometry, inv, LIB[id] && LIB[id].x)); own.push(m.geometry);
    m.userData.surf = name; m.name = grp + ' ' + name; nodes[grp].add(m);
  });
  const lib = {id, root, nodes, mats, bones, own, special: {}, kids: [], dispose() { lib.kids.forEach(q => q.dispose()); own.forEach(g => g.dispose()); for (const k in mats) { const q = mats[k]; for (const t of ['map', 'emissiveMap', 'alphaMap']) if (q[t] && q[t].userData.own) q[t].dispose(); q.dispose(); } }};
  if (SETUP[id]) await SETUP[id](lib);
  if (!nodes.body) nodes.body = nodes.root || root;
  lib.set = (it, info) => {
    const c = {c1: it.c1 || LIB[id].c1, c2: it.c2 || LIB[id].c2, ...it, ...info, cid: id}, key = JSON.stringify([c.c1, c.c2, c.kind, c.tat, c.text, c.wrist === 'silver', info && info.key, c.hair, c.tone, c.mood, c.lens]); lib.kids.forEach(q => q.set({kind: it.skin || '', c1: it.hc || '', c2: c.c2, tat: 0}, info)); if (lib.key === key) return; lib.key = key; lib.c2 = c.c2; lib.logo = c.logo; lib.c1b = new THREE.Color(c.c2).offsetHSL(.12, 0, .12).getStyle();
    for (const k in mats) { const q = mats[k]; for (const t of ['map', 'emissiveMap', 'alphaMap']) if (q[t] && q[t].userData.own) q[t].dispose(); q.dispose(); delete mats[k]; }
    const swap = (KINDS[id] || {})[c.kind] || {}; root.traverse(o => { if (!o.isMesh || !o.userData.surf || (o.userData.kid && !lib.kid)) return; let s = swap[o.userData.surf] || o.userData.surf; if (c.wrist === 'silver' && o.parent === nodes.watch && /^Gold/.test(s)) s = 'Chrome'; if (!mats[s]) { mats[s] = (SPECIAL[s] || SURF[s] || SURF.Chrome)(c, lib); if (id === 'hand' && /^(Gold|Gold2|Chrome|Diamond)$/.test(s)) { mats[s].envMapIntensity = 2.3; mats[s].roughness = Math.max(.12, mats[s].roughness); mats[s].emissive.copy(mats[s].color).multiplyScalar(.10); } mats[s].name = LIB[id].n + ' ' + s; } o.material = o.userData.orig = mats[s]; });
  };
  lib.update = (p, e) => { const G = GELS[e.it.gel]; for (const M0 of [mats, ...lib.kids.map(q => q.mats)]) for (const k in M0) { const U = M0[k].userData; if (!U.gelK) { U.gelA = {value: new THREE.Color()}; U.gelB = {value: new THREE.Color()}; U.gelK = {value: 0}; } U.gelK.value = G ? (e.it.glow ?? 1) : 0; if (G) { U.gelA.value.set(G[0]); U.gelB.value.set(G[1]); } }
    if (G && e.hit) { const w = e.dim.w / 2 / (e.k || 1), z = .55 / (e.k || 1); e.hit.light(W1.set(-w, .1, z), W_RED.set(G[0]).clone(), .8, .5); e.hit.light(W1.set(w, .1, z), W_RED.set(G[1]).clone(), .8, .5); }
    for (const k in mats) { const q = mats[k], u = q.userData.rim || (q.userData.rim = {value: new THREE.Color(0, 0, 0)}); u.value.set(e.it.c2 || LIB[id].c2).lerp(WHITE, .12).multiplyScalar(1.25 * (e.it.rim ?? 1)); } (ACT[id] || ACT.none)(lib, p, e.hit ? e : {...e, hit: NOHIT}); };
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
  /* our own play money */
  Cash: () => { const m = new THREE.MeshPhysicalMaterial({vertexColors: true, metalness: 0, roughness: .55, side: THREE.DoubleSide, envMapIntensity: .8, map: tex(canvasOf(512, 224, (x, w, h) => {
    x.fillStyle = '#cfdcc0'; x.fillRect(0, 0, w, h); const g = x.createLinearGradient(0, 0, w, h); g.addColorStop(0, '#8fae85'); g.addColorStop(.5, '#dbe4cd'); g.addColorStop(1, '#7f9f79'); x.fillStyle = g; x.fillRect(12, 12, w - 24, h - 24);
    x.strokeStyle = '#33543a'; x.lineWidth = 5; x.strokeRect(14, 14, w - 28, h - 28); x.lineWidth = 1.5; for (let i = 0; i < 9; i++) x.strokeRect(22 + i * 2.6, 22 + i * 2.6, w - 44 - i * 5.2, h - 44 - i * 5.2); x.globalAlpha = .5; for (let i = 0; i < 26; i++) { x.beginPath(); x.ellipse(w / 2, h / 2, 40 + i * 6, 22 + i * 3, i * .24, 0, TAU); x.stroke(); } x.globalAlpha = 1;
    x.fillStyle = '#e6edd9'; x.beginPath(); x.ellipse(w / 2, h / 2, 62, 78, 0, 0, TAU); x.fill(); x.lineWidth = 5; x.stroke(); x.fillStyle = '#33543a'; const st = (cx, cy, r) => { x.beginPath(); for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, q = i % 2 ? r * .42 : r; x.lineTo(cx + Math.cos(a) * q, cy + Math.sin(a) * q); } x.fill(); }; st(w / 2, h / 2, 48); for (const [a, b] of [[58, 54], [w - 58, 54], [58, h - 54], [w - 58, h - 54]]) st(a, b, 20); })) }); return m; },
  Neon: c => new THREE.MeshStandardMaterial({color: '#000000', emissive: new THREE.Color(c.c2).lerp(new THREE.Color('#ffffff'), .35), emissiveIntensity: 3}),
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
/* ---------------------------------------------------------------- parts that are made here */
const nil = () => {}, NOHIT = {k: 0, b: 0, spin: nil, push: nil, turn: nil, squash: nil, shock: nil, heat: nil, light: nil}, V3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
/* a long body that follows a curve. Its shape is made once, lying straight; every frame it is laid along the curve */
class Serpent {
  constructor(M = 260) { this.M = M; for (const k of 'CTNB') this[k] = Array.from({length: M + 1}, () => V3()); this.len = 1; this.parts = []; this.q = Array.from({length: 161}, () => V3()); this.l = new Float32Array(161); }
  /* rest: [u along the body, x to the side, y to the back] for every point */
  add(rest, index, color, surf, len) {
    const n = rest.length / 3, g = new THREE.BufferGeometry(), P = new Float32Array(n * 3); for (let i = 0; i < n; i++) { P[i * 3] = rest[i * 3] * len; P[i * 3 + 1] = rest[i * 3 + 2]; P[i * 3 + 2] = rest[i * 3 + 1]; }
    g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setIndex(index); g.computeVertexNormals(); const nr = g.attributes.normal.array.slice(); g.setAttribute('color', new THREE.BufferAttribute(color, 3)); g.attributes.position.usage = g.attributes.normal.usage = THREE.DynamicDrawUsage;
    g.boundingSphere = new THREE.Sphere(V3(), 3); g.boundingBox = new THREE.Box3(V3(-2, -1, -.6), V3(2, 1, .6)); const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial()); m.frustumCulled = false; m.userData.surf = surf; m.name = 'body ' + surf; this.parts.push({m, rest, nr}); return m;
  }
  /* pts: the curve; back(p, u, out): where the back should point; wave(u, C, N, B): moves a point */
  lay(pts, back, wave) {
    const {M, C, T, N, B, q, l} = this, cv = this.cv || (this.cv = new THREE.CatmullRomCurve3(pts, false, 'centripetal')); cv.points = pts; for (let i = 0; i <= 160; i++) { cv.getPoint(i / 160, q[i]); l[i] = i ? l[i - 1] + q[i].distanceTo(q[i - 1]) : 0; } this.len = l[160];
    for (let i = 0, j = 0; i <= M; i++) { const s = this.len * i / M; while (j < 159 && l[j + 1] < s) j++; C[i].lerpVectors(q[j], q[j + 1], clamp((s - l[j]) / (l[j + 1] - l[j] || 1), 0, 1)); }
    const frame = () => { for (let i = 0; i <= M; i++) { T[i].subVectors(C[Math.min(M, i + 1)], C[Math.max(0, i - 1)]).normalize(); back(C[i], i / M, N[i]); N[i].addScaledVector(T[i], -N[i].dot(T[i])).normalize(); B[i].crossVectors(T[i], N[i]); } };
    frame(); if (wave) { for (let i = 0; i <= M; i++) wave(i / M, C[i], N[i], B[i]); frame(); }
    for (const {m, rest, nr} of this.parts) { const P = m.geometry.attributes.position, Q = m.geometry.attributes.normal, p = P.array, n = Q.array;
      for (let i = 0; i < p.length; i += 3) { const f = clamp(rest[i], 0, 1) * M, a = Math.min(M - 1, f | 0), t = f - a, s = 1 - t, x = rest[i + 1], y = rest[i + 2], c0 = C[a], c1 = C[a + 1], n0 = N[a], n1 = N[a + 1], b0 = B[a], b1 = B[a + 1], t0 = T[a], nx = nr[i], ny = nr[i + 1], nz = nr[i + 2];
        const Nx = n0.x * s + n1.x * t, Ny = n0.y * s + n1.y * t, Nz = n0.z * s + n1.z * t, Bx = b0.x * s + b1.x * t, By = b0.y * s + b1.y * t, Bz = b0.z * s + b1.z * t;
        p[i] = c0.x * s + c1.x * t + Nx * y + Bx * x; p[i + 1] = c0.y * s + c1.y * t + Ny * y + By * x; p[i + 2] = c0.z * s + c1.z * t + Nz * y + Bz * x; n[i] = t0.x * nx + Nx * ny + Bx * nz; n[i + 1] = t0.y * nx + Ny * ny + By * nz; n[i + 2] = t0.z * nx + Nz * ny + Bz * nz; }
      P.needsUpdate = Q.needsUpdate = true; }
  }
  /* puts something on the body: at u, out from the middle by (x, y) */
  at(u, o, x = 0, y = 0, side = 1) { const i = Math.round(clamp(u, 0, 1) * this.M), M = MX; o.position.copy(this.C[i]).addScaledVector(this.B[i], x).addScaledVector(this.N[i], y); M.makeBasis(this.T[i], this.N[i], this.B[i]); o.quaternion.setFromRotationMatrix(M); o.scale.set(1, 1, side); }
}
const Z1 = V3(0, 0, 1), MX = new THREE.Matrix4(), W1 = V3(), W2 = V3(), W3 = V3(), FIRE_C = new THREE.Color('#ff6a14'), W_RED = new THREE.Color();
/* a blast of fire: tongues that leave the mouth one after another, grow, curl up and go out. to(t, from, dir) sets the picture t seconds after the start */
function fireJet(n, blast, life) {
  const g = new THREE.BufferGeometry(), at = (k, s) => { const a = new THREE.BufferAttribute(new Float32Array(n * 4 * s), s); a.usage = THREE.DynamicDrawUsage; g.setAttribute(k, a); return a; }, P = at('position', 3), A = at('aA', 3), Q = at('aQ', 4), uv = at('uv', 2), ix = [];
  for (let i = 0; i < n; i++) { [[0, 0], [1, 0], [1, 1], [0, 1]].forEach(([x, y], j) => uv.setXY(i * 4 + j, x, y)); ix.push(i * 4, i * 4 + 1, i * 4 + 2, i * 4, i * 4 + 2, i * 4 + 3); } g.setIndex(ix); g.boundingSphere = new THREE.Sphere(V3(), 9);
  const m = new THREE.ShaderMaterial({transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: {tF: {value: fireBook()}, uB: {value: 1}, uC: {value: new THREE.Color('#ff7a12')}, uH: {value: new THREE.Color('#ffd060')}},
    vertexShader: 'attribute vec3 aA;attribute vec4 aQ;varying vec2 vQ;varying vec2 vU;void main(){vec4 q=modelViewMatrix*vec4(position,1.);vec2 a=(modelViewMatrix*vec4(aA,0.)).xy+vec2(1e-4,0.);a=normalize(a);float s=aQ.x*length(modelMatrix[0].xyz)*length(modelViewMatrix[0].xyz)/max(1e-5,length(modelMatrix[0].xyz));vec2 b=vec2(a.y,-a.x);vec2 o=uv-vec2(.5,.35);q.xy+=(b*o.x*1.15+a*o.y*1.55)*s;gl_Position=projectionMatrix*q;vQ=uv;vU=aQ.yz;}',
    fragmentShader: 'uniform sampler2D tF;uniform vec3 uC,uH;uniform float uB;varying vec2 vQ;varying vec2 vU;float fr(float n){vec2 c=vec2(mod(n,6.),floor(n/6.));return texture2D(tF,(c+clamp(vQ,.01,.99))/6.).r;}void main(){float f=vU.x*34.99,i=floor(f),d=mix(fr(i),fr(i+1.),f-i);float t=d*mix(1.25,.62,vU.x);vec3 c=uC*vec3(.75,.30,.2)*.34*smoothstep(.02,.38,t)+uC*.55*smoothstep(.22,.62,t)+uH*.95*smoothstep(.45,.95,t)*smoothstep(1.,.30,vU.x);gl_FragColor=vec4(c*vU.y*uB,1.);}'}); m.name = 'Fire';
  const o = new THREE.Mesh(g, m); o.frustumCulled = false; o.renderOrder = 7; o.visible = false; o.name = 'fire'; const R = i => fract(Math.sin(i * 127.1 + 11.7) * 43758.5453), x = V3(), y = V3(), v = V3(), c = V3();
  o.to = (t, from, dir, len, k) => {
    o.visible = t > 0 && t < blast + life; if (!o.visible) return; y.set(0, 1, 0).addScaledVector(dir, -dir.y).normalize(); x.crossVectors(dir, y);
    for (let i = 0; i < n; i++) { const b = i / n * blast, u = (t - b) / (life * (.75 + .5 * R(i))), on = u > 0 && u < 1, w = Math.pow(clamp(u, 0, 1), .72), s = on ? len * (.13 + .42 * w) * (.75 + .5 * R(i + 91)) : 0, a = TAU * R(i + 37), q = .17 * w * Math.sqrt(R(i + 53));
      v.copy(dir).addScaledVector(x, Math.cos(a) * q * 1.6).addScaledVector(y, Math.sin(a) * q * 1.4 + .10 * w); c.copy(from).addScaledVector(v, len * w); c.y += len * .10 * w * w;
      for (let j = 0; j < 4; j++) { P.setXYZ(i * 4 + j, c.x, c.y, c.z); A.setXYZ(i * 4 + j, v.x, v.y + .25 * u, v.z); Q.setXYZW(i * 4 + j, s, clamp(u, 0, 1), k * sstep(0, .06, u) * (1.15 - .6 * u), 0); } }
    P.needsUpdate = A.needsUpdate = Q.needsUpdate = true;
  }; return o;
}
/* ---------------------------------------------------------------- contact */
/* the logo as a solid thing: how far a point is from its nearest letter. Fingers, teeth, claws and chains use it to stop where they touch.
   It is worked out from the picture of the logo, so every hole and gap between the letters counts */
export class Solid {
  constructor(pic, dim) {
    const W = this.W = 168, H = this.H = Math.round(clamp(W * dim.h / dim.w, 20, 220)); this.w = dim.w; this.h = dim.h; this.d = dim.d || .3; this.c = dim.w / W; this.cy = dim.h / H; let on = new Uint8Array(W * H).fill(1);
    if (pic) try { const k = Math.min(1, 700 / Math.max(pic.width, pic.height)), pw = Math.max(1, Math.round(pic.width * k)), ph = Math.max(1, Math.round(pic.height * k)), a = canvasOf(pw, ph, x => x.drawImage(pic, 0, 0, pw, ph)).getContext('2d').getImageData(0, 0, pw, ph).data; let x0 = pw, x1 = -1, y0 = ph, y1 = -1;
      for (let y = 0; y < ph; y++) for (let x = 0; x < pw; x++) if (a[(y * pw + x) * 4 + 3] > 90) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
      if (x1 > x0 && y1 > y0) for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const X = Math.min(pw - 1, Math.floor(x0 + (x + .5) / W * (x1 - x0 + 1))), Y = Math.min(ph - 1, Math.floor(y0 + (y + .5) / H * (y1 - y0 + 1))); on[(H - 1 - y) * W + x] = a[(Y * pw + X) * 4 + 3] > 90 ? 1 : 0; } } catch (e) { /* a picture that cannot be read counts as a block */ }
    this.on = on; const far = 1e6, edt = f => { const g = new Float32Array(W * H), line = (n, get, put) => { const v = new Int32Array(n), z = new Float32Array(n + 1); let k = 0; v[0] = 0; z[0] = -1e9; z[1] = 1e9; for (let q = 1; q < n; q++) { let s; do { const r = v[k]; s = ((get(q) + q * q) - (get(r) + r * r)) / (2 * q - 2 * r); } while (s <= z[k] && --k > -1); k++; v[k] = q; z[k] = s; z[k + 1] = 1e9; } const o = new Float32Array(n); k = 0; for (let q = 0; q < n; q++) { while (z[k + 1] < q) k++; o[q] = (q - v[k]) * (q - v[k]) + get(v[k]); } for (let q = 0; q < n; q++) put(q, o[q]); };
      for (let x = 0; x < W; x++) line(H, y => f(y * W + x), (y, v) => g[y * W + x] = v); for (let y = 0; y < H; y++) line(W, x => g[y * W + x], (x, v) => g[y * W + x] = v); return g; };
    const a = edt(i => on[i] ? 0 : far), b = edt(i => on[i] ? far : 0), m = Math.min(this.c, this.cy); this.f = new Float32Array(W * H); for (let i = 0; i < W * H; i++) this.f[i] = clamp((Math.sqrt(a[i]) - Math.sqrt(b[i])) * m, -9, 9);
  }
  flat(x, y) { const {W, H, f} = this, X = (x / this.w + .5) * W - .5, Y = (y / this.h + .5) * H - .5, a = clamp(X, 0, W - 1.001), b = clamp(Y, 0, H - 1.001), i = a | 0, j = b | 0, u = a - i, v = b - j, k = j * W + i, d = (f[k] * (1 - u) + f[k + 1] * u) * (1 - v) + (f[k + W] * (1 - u) + f[k + W + 1] * u) * v; const ox = (X - a) * this.c, oy = (Y - b) * this.cy, o = Math.hypot(ox, oy); return o > .001 ? Math.max(o, d > 0 ? Math.hypot(d, o) * .98 : o) : d; }
  at(p) { const a = this.flat(p.x, p.y), b = Math.abs(p.z) - this.d / 2; return a > 0 || b > 0 ? Math.hypot(Math.max(a, 0), Math.max(b, 0)) : Math.max(a, b); }
  /* the highest (or lowest) edge of the letters between two places */
  edge(x0, x1, up) { const {W, H, on} = this, a = clamp(Math.floor((x0 / this.w + .5) * W), 0, W - 1), b = clamp(Math.ceil((x1 / this.w + .5) * W), a, W - 1); for (let q = 0; q < H; q++) { const j = up ? H - 1 - q : q; for (let i = a; i <= b; i++) if (on[j * W + i]) return ((j + (up ? 1 : 0)) / H - .5) * this.h; } return 0; }
}
const SOLIDS = new Map();
export function solidOf(pic, key, dim) { const k = key + [dim.w, dim.h, dim.d].map(v => v.toFixed(3)); if (!SOLIDS.has(k)) { if (SOLIDS.size > 6) SOLIDS.clear(); SOLIDS.set(k, new Solid(pic, dim)); } return SOLIDS.get(k); }
/* where the logo is for a model: solid + M (model space to logo space). null = contact is off */
const touching = e => e.solid && e.M && e.it.touch !== false ? {s: e.solid, M: e.M, k: e.k} : null;

/* ---------------------------------------------------------------- hands */
const UPF = [.03, .07, .05], FIST = [1.32, 1.62, .92], POSES = {
  grip: {a: [[.75, .60, .45], [.72, .95, .62], [.74, .98, .62], [.76, 1.0, .62], [.80, 1.02, .62]], sp: [0, -.04, 0, .03, .08]},
  point: {a: [[-.10, .12, .10], UPF, [1.05, 1.28, .66], [1.10, 1.32, .70], [1.14, 1.34, .72]], sp: [0, -.03, 0, 0, 0]},
  peace: {a: [[.98, .80, .55], UPF, UPF, FIST, FIST], sp: [0, -.17, .13, 0, 0]},
  rock: {a: [[-.10, .02, .02], UPF, FIST, FIST, UPF], sp: [0, -.10, 0, 0, .10]},
  cross: {a: [[.95, .78, .55], [.10, .10, .08], [.30, .16, .10], [.90, 1.25, .70], [.95, 1.30, .70]], sp: [0, .20, -.12, 0, 0]},
  shaka: {a: [[-.32, -.06, 0], FIST, FIST, FIST, UPF], sp: [0, 0, 0, 0, .22]},
  mid: {a: [[-.12, .10, .06], [1.02, 1.22, .62], UPF, [1.10, 1.32, .70], [1.16, 1.36, .74]], sp: [0, -.06, 0, .04, .12]},
  above: {a: [[.45, .40, .25], [.62, .62, .34], [.60, .60, .32], [.62, .60, .32], [.66, .62, .34]], sp: [0, -.10, -.02, .08, .20]},
  pinch: {a: [[.80, .52, .30], [.98, .82, .30], [.74, .72, .36], [.56, .62, .32], [.42, .52, .30]], sp: [0, .02, 0, .05, .14]},
}, POSE_OPTS = [['', 'Holds it'], ['grip', 'Grips it'], ['point', 'Points up'], ['peace', 'Peace'], ['rock', 'Rock'], ['cross', 'Fingers crossed'], ['shaka', 'Call me'], ['mid', 'Middle finger'], ['above', 'From above']];
const HAND_MOVES = [['flip', 'Shows both sides'], ['spin', 'The name spins'], ['turn', 'Slow full turn'], ['', 'Stays in front']];
const OPENF = [[-.34, -.05, 0], [-.10, .03, .02]], hq = [0, 1, 2, 3].map(() => new THREE.Quaternion()), hp = [0, 1, 2, 3, 4].map(() => V3()), hv = V3(), hw2 = V3();
/* the joints of one finger for these angles: hp[0…3] = knuckle, joints, tip; hp[4] = point of the nail */
function fingerAt(m, F, A, sp) {
  const P = m.bones.palm, H = P.userData.home; hq[3].copy(P.quaternion); hp[0].copy(F[0].h).sub(H).applyQuaternion(hq[3]).add(H);
  hq[0].copy(hq[3]); if (sp) hq[0].multiply(Q1.setFromAxisAngle(Z1, sp)); hq[0].multiply(Q1.setFromAxisAngle(F[0].ax, A[0])); hp[1].copy(F[0].v).applyQuaternion(hq[0]).add(hp[0]);
  hq[1].copy(hq[0]).multiply(Q1.setFromAxisAngle(F[1].ax, A[1])); hp[2].copy(F[1].v).applyQuaternion(hq[1]).add(hp[1]); hq[2].copy(hq[1]).multiply(Q1.setFromAxisAngle(F[2].ax, A[2])); hp[3].copy(F[2].v).applyQuaternion(hq[2]).add(hp[2]); hp[4].copy(F[2].v).multiplyScalar(2.15).applyQuaternion(hq[2]).add(hp[2]);
}
/* how deep a finger is inside the solid (below 0: free) */
function fingerIn(m, F, A, sp, T, O, th) {
  fingerAt(m, F, A, sp); let w = -9; const test = (a, b, t, rad) => { hv.lerpVectors(a, b, t).add(O).applyMatrix4(T.M); w = Math.max(w, rad * T.k - T.s.at(hv)); }, R0 = th ? .135 : .098;
  test(hp[0], hp[1], .55, R0 * 1.05); test(hp[0], hp[1], .8, R0 * 1.03); test(hp[0], hp[1], 1, R0); test(hp[1], hp[2], .5, R0 * .97); test(hp[1], hp[2], 1, R0 * .92); test(hp[2], hp[3], .5, R0 * .86); test(hp[2], hp[3], .82, R0 * .74); if (m.special.long) test(hp[3], hp[4], 1, .012); return w;
}
const mix3 = (a, b, c, o, from = 0) => { for (let i = from; i < 3; i++) o[i] = a[i] + (b[i] - a[i]) * c; return o; };
/* moves the fingers. Each one closes from the open hand towards its pose; where a part meets the letters it stops, and the joints after it close on */
function setFingers(m, A, SP, T) {
  const S = m.special, O = S.g.position;
  S.f.forEach((F, i) => {
    const op = OPENF[i ? 1 : 0], a = A[i], sp = SP[i] || 0, cur = [a[0], a[1], a[2]]; S.touch[i] = 0;
    if (T && !S.flip) { let from = 0; const at = op.slice();
      for (let stage = 0; stage < 3; stage++) { const st = at.slice(), N = stage ? 7 : 12; let lo = 0, hit = false; for (let q = 1; q <= N; q++) { mix3(st, a, q / N, at, from); if (fingerIn(m, F, at, sp, T, O, !i) > 0) { hit = true; let l = lo, h = q / N; for (let b = 0; b < 5; b++) { const c = (l + h) / 2; mix3(st, a, c, at, from); if (fingerIn(m, F, at, sp, T, O, !i) > 0) h = c; else l = c; } lo = l; break; } lo = q / N; } mix3(st, a, lo, at, from); if (!hit) break; S.touch[i] = 1; from++; }
      cur[0] = at[0]; cur[1] = at[1]; cur[2] = at[2]; }
    F.forEach((q, k) => q.b.quaternion.setFromAxisAngle(q.ax, cur[k])); if (sp) F[0].b.quaternion.premultiply(Q1.setFromAxisAngle(Z1, sp)); S.cur[i] = cur;
  });
}
/* rings, watch, chain, nails: what the hand wears */
function handWear(m, it) {
  const N = m.nodes, S = m.special, w = it.wrist ?? 'watch', long = it.nails === '' || it.nails === undefined, set = it.rings === false ? 'none' : it.set || '', x = it.extra ?? (it.rings !== false && it.charm !== false ? 'charm' : 'none'), vis = (n, v) => { if (N[n]) N[n].visible = v; };
  vis('watch', w === 'watch' || w === 'both' || w === 'silver'); vis('chains', w === 'chain' || w === 'both'); S.long = long; for (const o of S.nails) o.visible = long; for (const o of S.rings) o.visible = set === '';
  for (const k in N) { const i = k.indexOf('X'); if (i > 0) { const q = k.slice(0, i); N[k].visible = q === set || q === w || q === x || (q === 'wing' && set === 'horn'); } }
  vis('charm', x === 'charm'); vis('phones', x === 'phones'); vis('notes', x === 'notes'); vis('cash', x === 'cash');
}
/* pushes the hand back until the palm and the bent fingers just touch the back of the logo */
function settle(m, T, A, SP) {
  const S = m.special, key = T ? [...T.M.elements.map(v => v.toFixed(3)), S.pose, S.long, T.s.w, T.s.h, T.s.d].join() : ''; if (S.sk === key) return S.dz; S.sk = key; S.dz = 0; if (!T) return 0; const O = V3(), k = T.k; let z = 0;
  for (let it = 0; it < 26; it++) { O.set(0, 0, -z); let w = -9; for (const q of S.palm) { hv.copy(q).add(O).applyMatrix4(T.M); if (T.s.flat(hv.x, hv.y) < .03 * k) w = Math.max(w, hv.z + T.s.d / 2); } if (A) S.f.forEach((F, i) => { if (!i || A[i][0] < .5) return; fingerAt(m, F, A[i], SP[i] || 0); for (const [j, rad] of [[1, .10], [2, .09], [3, .075], ...(S.long ? [[4, .01]] : [])]) { hv.copy(hp[j]).add(O).applyMatrix4(T.M); if (T.s.flat(hv.x, hv.y) < rad * k) w = Math.max(w, hv.z + rad * k + T.s.d / 2); } }); if (w < .004) break; z += Math.max(.012, w / k); }
  return S.dz = Math.min(z, 2);
}
/* what is put together when a model is loaded: {id: lib => …} */
/* how hand and name turn. 'flip': they stand still, whip half way round, show the back, and whip on. 'spin': the hand opens, the name
   turns over in front of it and is caught again. 'turn': one slow turn that lingers on the front */
const Q2 = new THREE.Quaternion(), Y1 = new THREE.Vector3(0, 1, 0), MT = new THREE.Matrix4(), MI = new THREE.Matrix4(), smoother = t => t * t * t * (t * (t * 6 - 15) + 10);
function handMove(m, p, e) {
  const S = m.special, id = e.it.move || '', sp = e.it.speed2 || 0, o = {wave: () => 0, open: 0, back: 0, swing: 0}, D = e.D, T = touching(e), s = e.k || 1; S.o.matrixAutoUpdate = false; S.o.matrix.identity(); e.hit.spin(0, 0, 0, (e.it.tilt || 0) * Math.PI / 180); if (!id || !sp) return o;
  const zc = (e.dim.d / 2 + .10 * s);
  if (id === 'turn') { const w = TAU * e.cyc(1 * sp) * p; e.hit.spin(0, w - .55 * Math.sin(w), zc); o.wave = i => .5 * Math.max(0, Math.sin(w * 3 - i * .7)) ** 2; o.swing = .12 * Math.sin(w * 2); return o; }
  const H = (id === 'flip' ? 2 : 1) * e.cyc(id === 'flip' ? 2 * sp : 2 * sp), x = fract(p) * H, i = Math.floor(x + 1e-7), u = x - i, L = D / H, len = Math.min(id === 'flip' ? .80 : 1.25, L * .62), t = u * L, a = clamp((t - (L - len)) / len, 0, 1);
  if (id === 'flip') {
    /* a short wind up, a fast turn, and a small swing back after it stops */
    const after = Math.exp(-t * 5.5) * Math.sin(t * 13) * .16 * sstep(0, .06, t) * sstep(L - len, L - len - .25, t), wind = -.10 * bump(a, 0, .16, .18, .42);
    e.hit.spin(0, Math.PI * (i + smoother(clamp((a - .10) / .90, 0, 1))) + after + wind, zc); o.wave = k => bump(clamp(a - .035 * k, 0, 1), .05, .30, .45, .85); o.swing = .45 * bump(a, .2, .6, .7, 1) - after * 1.2; const c = Math.sin(Math.PI * a); e.hit.push(0, .03 * c * c, 0);
    if (t < 1.2) e.hit.light(W1.set(0, .1, .5), WHITE, .7, .55 * Math.exp(-t * 6) * (e.it.glow ?? 1)); return o;
  }
  /* the name turns over: round the long side when it is wide, so it never cuts through the hand */
  const wide = e.dim.w > e.dim.h * 1.5, th = TAU * smoother(clamp((a - .16) / .68, 0, 1)), R = (wide ? e.dim.h : e.dim.w) / 2; o.open = bump(a, 0, .16, .80, 1); o.back = o.open * Math.max(0, R - e.dim.d / 2 + .10) / s; o.wave = k => .8 * bump(clamp(u * L / Math.max(.5, L - len) - .06 * k, 0, 1), .30, .42, .50, .62);
  e.hit.spin(wide ? th : 0, wide ? 0 : th, 0); if (T) { const tl = (e.it.tilt || 0) * Math.PI / 180; MT.makeRotationFromEuler(new THREE.Euler(wide ? th : 0, wide ? 0 : th, tl)).invert(); MI.copy(T.M).invert(); S.o.matrix.copy(MI).multiply(MT).multiply(MT.makeRotationZ(tl)).multiply(T.M); }
  if (t < 1.2 && a <= 0) { e.hit.shock(W1.set(0, .1, 0), W2.set(0, 0, 1), t, .8); e.hit.squash(.10 * sstep(0, .09, t) * Math.exp(-t * 6) * Math.cos(t * 22)); } return o;
}
const FINGERS = ['thumb', 'index', 'mid', 'ring', 'pinky'], Q1 = new THREE.Quaternion(), bump = (x, a, b, c, d) => sstep(a, b, x) * sstep(d, c, x);
/* paper money that fans out behind the wrist, and neon notes that float round the hand */
function handExtras(m) {
  const S = m.special, N = m.nodes, col = g => { g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 3).fill(1), 3)); m.own.push(g); return g; }, put = (g, surf, to) => { const q = new THREE.Mesh(col(g), new THREE.MeshBasicMaterial()); q.userData.surf = surf; q.name = surf; to.add(q); return q; };
  const c = N.cash = new THREE.Group(); c.name = 'cash'; m.bones.palm.add(c); c.position.set(.12, .40, 0);
  for (let i = 0; i < 4; i++) { const g = new THREE.PlaneGeometry(.92, .40, 14, 4), p = g.attributes.position; for (let j = 0; j < p.count; j++) { const x = p.getX(j), y = p.getY(j); p.setZ(j, .05 * Math.sin(x * 4.2 + i) + .03 * Math.cos(y * 6 + i * 2)); } g.computeVertexNormals(); const q = put(g, 'Cash', c); q.position.set(-.30 + i * .19, -.42 + .05 * i, -.30 - .035 * i); q.rotation.set(-.10, .06 * (i - 1), 2.55 - i * .62); }
  const n = N.notes = new THREE.Group(); n.name = 'notes'; S.g.add(n); S.nt = [];
  const tb = (P, r, seg = 40) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(P.map(q => V3(q[0], q[1], 0))), seg, r, 7), line = (a, b, r) => tb([a, [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], b], r, 4), head = (x, y) => { const g = new THREE.SphereGeometry(.052, 16, 10); g.scale(1.25, .9, .5); g.rotateZ(.4); g.translate(x, y, 0); return g; };
  const eighth = [head(0, 0), line([.055, .01], [.055, .27], .013), tb([[.055, .27], [.10, .21], [.15, .17], [.135, .09]], .013, 14)], beam = [head(0, 0), head(.21, .03), line([.055, .01], [.055, .25], .013), line([.265, .04], [.265, .28], .013), line([.055, .25], [.265, .28], .022)], clef = [tb([[.005, -.05], [.05, .0], [.0, .05], [-.07, .01], [-.06, -.08], [.02, -.11], [.09, -.05], [.08, .06], [-.02, .15], [-.03, .25], [.03, .33], [.06, .26], [.03, .10], [.01, -.10], [.0, -.22], [-.05, -.23], [-.05, -.19]], .013, 90)];
  for (const [l, x, y, s] of [[clef, -1.10, .55, 1.15], [beam, 1.05, 1.45, .95], [eighth, 1.18, .30, .9], [eighth, -.98, 1.62, .8]]) { const g = new THREE.Group(); g.userData.p = [x, y, s]; l.forEach(q => put(q.clone(), 'Neon', g)); n.add(g); S.nt.push(g); }
}
const SETUP = {
  /* nails, rings and chain go onto the bones they belong to; every joint learns round which axis it bends */
  hand(m) {
    const G0 = m.special.g = new THREE.Group(); G0.add(...m.root.children); m.root.add(G0); m.special.touch = [0, 0, 0, 0, 0]; m.special.cur = [];
    const B = m.bones, N = m.nodes, S = m.special; m.root.updateMatrixWorld(true);
    for (const k in N) { const b = k[0] === 'x' ? B[k.slice(1)] : k.includes('X') ? B[k.slice(k.indexOf('X') + 1)] : k === 'watch' || k === 'chains' ? B.palm : k === 'charm' ? B.pinky0 : k === 'phones' ? B.thumb1 : null; if (!b) continue; N[k].position.sub(b.userData.home); b.add(N[k]); }
    S.f = FINGERS.map(n => [0, 1, 2].map(i => { const b = B[n + i], h = b.userData.home, q = i < 2 ? B[n + (i + 1)].userData.home : V3().copy(h).multiplyScalar(2).sub(B[n + (i - 1)].userData.home), d = V3().copy(q).sub(h).normalize(); return {b, h, v: V3().copy(q).sub(h), ax: n === 'thumb' ? V3().crossVectors(d, V3(-.62, .10, .78)).normalize() : V3().crossVectors(d, V3(0, 0, 1)).normalize()}; }));
    let me = null; m.root.traverse(o => { if (o.isSkinnedMesh) me = o; }); S.skin = me; S.nails = []; S.rings = []; m.root.traverse(o => { if (!o.isMesh || o.isSkinnedMesh) return; if (o.userData.surf === 'Nail') S.nails.push(o); else if (/^x/.test(o.parent.name)) S.rings.push(o); });
    S.o = new THREE.Group(); S.o.name = 'turn'; m.root.add(S.o); S.o.add(G0); handExtras(m);
    S.palm = []; if (me) { const p = me.geometry.attributes.position, n = me.geometry.attributes.normal, best = new Map(); for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i); if (y < -.35 || y > .95 || n.getZ(i) < .30 || x > .62) continue; const k = Math.round(x * 11) + ',' + Math.round(y * 9), b = best.get(k); if (!b || z > b.z) best.set(k, V3(x, y, z)); } S.palm = [...best.values()]; }
    /* a little more blood in the finger tips, the knuckles and the ball of the thumb */
    if (me) { const p = me.geometry.attributes.position, c = me.geometry.attributes.color, w = V3(), H = []; FINGERS.forEach(n => { const t = V3().copy(B[n + 2].userData.home).multiplyScalar(2).sub(B[n + 1].userData.home); H.push([t, .20, .9], [B[n + 1].userData.home, .13, .5], [B[n + 0].userData.home, .17, n === 'thumb' ? .6 : .35]); }); for (let i = 0; i < p.count; i++) { w.fromBufferAttribute(p, i); let k = 0; for (const [q, r, a] of H) k = Math.max(k, a * Math.exp(-w.distanceToSquared(q) / (r * r))); c.setXYZ(i, c.getX(i) * (1 + .04 * k), c.getY(i) * (1 - .20 * k), c.getZ(i) * (1 - .22 * k)); } }
    m.box = new THREE.Box3(V3(-.80, -.36, -.3), V3(.80, 1.60, .3)); const FULL = new THREE.Box3(V3(-.95, -.78, -.4), V3(.95, 2.3, .4)), BARE = new THREE.Box3(V3(-.80, -.72, -.3), V3(.80, 1.98, .3)), e0 = {it: {speed2: 0, glow: 0}, kick: 0, hit: NOHIT};
    m.reach = e => { if (e.it.pose !== 'above') { const b = (e.it.nails === 'none' ? BARE : FULL).clone(); if (e.it.nails === 'none') { if (!POSES[e.it.pose]) b.max.y = 1.72; if (e.it.extra === 'notes') { b.min.x = -1.18; b.max.x = 1.28; } } return b; } ACT.hand(m, 0, {...e, kick: 0, hit: NOHIT}); const y = S.g.position.y; return new THREE.Box3(V3(-.7, .2, -.4), V3(.7, y + .76, .45)); }; void e0;
  },
  /* two hands hold up a chain; the name hangs from its bail */
  async pendant(m) {
    const S = m.special, N = m.nodes; S.g = new THREE.Group(); m.root.add(S.g); m.box = new THREE.Box3(V3(-1.5, -.5, -.5), V3(1.5, .5, .5)); const [a, b] = await Promise.all([loadLib('hand'), loadLib('hand')]); m.kids.push(a, b); a.kid = b.kid = true; S.h = m.kids.map((q, i) => { const g = new THREE.Group(); g.add(q.root); g.name = i ? 'right hand' : 'left hand'; q.root.traverse(o => { if (o.isMesh) o.userData.kid = 1; }); S.g.add(g); return g; });
    const t = new THREE.TorusGeometry(.064, .021, 8, 15), c = new Float32Array(t.attributes.position.count * 3).fill(1); t.setAttribute('color', new THREE.BufferAttribute(c, 3)); m.own.push(t); const im = S.im = new THREE.InstancedMesh(t, new THREE.MeshBasicMaterial(), 420); im.userData.surf = 'Metal'; im.frustumCulled = false; im.name = 'chain'; S.g.add(im); m.reach = e => { const W = e.dim.w / 2 / (e.k || 1), X = Math.max(W * .92, 1.7), on = e.it.hands !== false, kh = clamp(W * .30, .50, 1); return new THREE.Box3(V3(-X - (on ? .42 * kh : .1), -.3, -.3), V3(X + (on ? .42 * kh : .1), .8 + X * .26 + .30 + (on ? .52 * kh : 0), .3)); };
  },
  /* the toy lies in a hand */
  async pet(m) {
    const S = m.special, a = await loadLib('hand'); m.kids.push(a); a.kid = true; a.root.traverse(o => { if (o.isMesh) o.userData.kid = 1; }); const g = S.hg = new THREE.Group(); g.name = 'hand'; g.add(a.root); m.nodes.body.add(g); m.root.updateMatrixWorld(true);
    const bx = new THREE.Box3().setFromObject(m.nodes.body); m.nodes.body.remove(g); m.root.updateMatrixWorld(true); bx.setFromObject(m.nodes.body); m.nodes.body.add(g); const w = bx.max.x - bx.min.x, h = w * 1.22, d = (bx.max.z - bx.min.z) * .82, cy = bx.min.y + h / 2, home = m.nodes.body.position; S.sol = new Solid(canvasOf(100, 122, x => { x.fillStyle = '#fff'; x.beginPath(); x.ellipse(50, 61, 50, 61, 0, 0, TAU); x.fill(); }), {w, h, d}); S.c = V3((bx.min.x + bx.max.x) / 2, cy, (bx.min.z + bx.max.z) / 2).sub(home); S.w = w; bx.min.x -= .1; m.box = new THREE.Box3().setFromCenterAndSize(bx.getCenter(V3()), bx.getSize(V3()));
  },
  lips(m) { const S = m.special, B = m.bones; S.up = B.up.position.clone(); S.lo = B.lo.position.clone(); S.g = new THREE.Group(); S.g.add(...m.root.children); m.root.add(S.g); m.box = new THREE.Box3(V3(-1, -.68, -.4), V3(1, .68, .4)); },
  /* the body of the dragon: overlapping scales, plates on the belly, a crest on the back; four legs, a tail of flames and its fire */
  dragon(m) {
    const N = m.nodes, S = m.special, R = S.R = .150, B = S.B = new Serpent(), L = 6.4, NS = 44, rest = [], col = [], ix = [], RW = Math.round(L / .078), AA = [0, .34, .68, .96], prof = S.prof = u => R * (Math.pow(clamp(u / .46, 0, 1), .72) * (1 - .10 * sstep(.8, 1, u)) + .012) * (1 + .10 * Math.sin(Math.PI * clamp((u - .2) / .7, 0, 1)));
    for (let r = 0; r <= RW; r++) for (const a of AA) { const u = Math.min(1, (r + a) / RW), rd = prof(u), k = clamp(rd / .15, .12, 1.1); for (let j = 0; j < NS; j++) { const th = (j / NS - .5) * TAU, b = fract(th * 11 / TAU + .5 * (r % 2) + 1e-6) - .5, sc = (1 - a) * clamp(1 - Math.pow(Math.abs(b) * 2, 2.2) * (.5 + .5 * a), 0, 1), bel = sstep(2.1, 2.45, Math.abs(th)), h = (1 - bel) * sc * .030 * k + bel * Math.pow(Math.sin(Math.PI * clamp(a * .98 + .02, 0, 1)), .6) * .018 * k, q = rd + h - .010 * k; rest.push(u, Math.sin(th) * q, Math.cos(th) * q); const c = .30 + .70 * clamp(h / (.020 * k), 0, 1); col.push(c, c, c); } }
    const nr = rest.length / 3 / NS; for (let i = 0; i < nr - 1; i++) for (let j = 0; j < NS; j++) { const j2 = (j + 1) % NS, a = i * NS + j, b = i * NS + j2, c = a + NS, d = b + NS; ix.push(a, b, d, a, d, c); }
    m.root.add(B.add(new Float32Array(rest), ix, new Float32Array(col), 'Scale', L));
    /* the crest: curved blades, tall and short in turn */
    const r2 = [], c2 = [], i2 = []; for (let q = 0; q < 58; q++) { const u = .06 + .90 * q / 57, rd = prof(u), k = clamp(rd / .15, .12, 1.1), H = k * (q % 2 ? .105 : .185), w = k * .050, b0 = r2.length / 3; for (let a = 0; a < 5; a++) { const t = a / 4, W = w * Math.pow(1 - t, .8) + .0008; for (let j = 0; j < 8; j++) { const g = TAU * j / 8; r2.push(u + (Math.cos(g) * W * 1.25 - H * 1.05 * t * t) / L, Math.sin(g) * W * .42, rd * .86 + H * t); const c = .45 + .55 * t; c2.push(c, c, c); } } for (let a = 0; a < 4; a++) for (let j = 0; j < 8; j++) { const p = b0 + a * 8 + j, s = b0 + a * 8 + (j + 1) % 8; i2.push(p, p + 8, s + 8, p, s + 8, s); } }
    m.root.add(B.add(new Float32Array(r2), i2, new Float32Array(c2), 'DarkChrome', L)); B.parts.forEach(p => m.own.push(p.m.geometry));
    S.legs = [[.335, 1, .3], [.365, -1, 1.7], [.795, 1, .9], [.825, -1, 2.6]].map(([u, s, ph]) => { const g = N.leg.clone(), h = new THREE.Group(); g.position.set(0, 0, 0); h.add(g); m.root.add(h); return {h, g, u, s, ph}; }); m.root.remove(N.leg);
    S.tail = new THREE.Group(); m.root.remove(N.tail); N.tail.position.set(0, 0, 0); S.tail.add(N.tail); m.root.add(S.tail);
    S.head = new THREE.Group(); S.head.add(N.head, N.jaw); m.root.add(S.head); S.jet = fireJet(84, 1.3, .70); m.own.push(S.jet.geometry); m.root.add(S.jet);
    S.P = Array.from({length: 10}, () => V3()); m.box = new THREE.Box3(V3(-1.8, -.95, -.4), V3(1.8, .95, .4));
  },
};
/* ---------------------------------------------------------------- how they move by themselves */
/* e: {D seconds, cyc(n) whole turns per loop, beat(p) 0..1 kick on every beat, it settings} */
Object.assign(SETUP, CUTE_SETUP, beastSetup({Serpent, fireJet}), CRIT_SETUP, FEST_SETUP);
const ACT = {
  none() {},
  wheel(m, p, e) { m.nodes.spin.rotation.z = -TAU * e.cyc(1.5 * e.it.speed2) * p; glow(m, e, 3.2); const wr = TAU * p; e.hit.push(0, .006 * Math.sin(wr * e.cyc(9)), 0); e.hit.turn(0, 0, .006 * Math.sin(wr * e.cyc(7) + 1)); },
  headphones(m, p, e) { const k = e.kick * e.it.speed2; m.nodes.body.rotation.x = .035 * k; m.nodes.body.position.y = m.nodes.body.userData.home.y - .012 * k; glow(m, e, 2.6 + 2 * e.kick); e.hit.squash(-.035 * k); for (const d of [-1, 1]) e.hit.light(W1.set(d * .75, -.2, .3), W_RED.set(e.it.c2 || '#2f7dff').clone(), .4, (.25 + .6 * e.kick) * e.it.glow); },
  speaker(m, p, e) { const k = e.kick * e.it.speed2, n = m.nodes; n.cone1.position.z = n.cone1.userData.home.z + .034 * k; n.cone2.position.z = n.cone2.userData.home.z + .014 * k * (.6 + .4 * Math.sin(TAU * e.ub * 3)); n.body.scale.setScalar(1 + .006 * k); glow(m, e, 1.8 + 4 * e.kick); const ts = e.ub * e.D / Math.max(1, e.B); e.hit.shock(W1.set(-.35, .1, .35), W2.set(-.55 * e.it.speed2, 0, .15), ts, .8); e.hit.push(-.022 * k, 0, .018 * k); e.hit.light(W1.set(-.3, 0, .5), W_RED.set(e.it.c2 || '#2f7dff').clone(), .5, (.3 + .8 * e.kick) * e.it.glow); },
  mic(m, p, e) { m.nodes.body.rotation.y = TAU * e.cyc(1 * e.it.speed2) * p; glow(m, e, 3); },
  turntable(m, p, e) { m.nodes.platter.rotation.z = -TAU * e.cyc(5.5 * e.it.speed2) * p; m.nodes.arm.rotation.z = -.33 - .02 * Math.sin(TAU * p); glow(m, e, 2.4 + 2 * e.kick); },
  cd(m, p, e) { m.nodes.spin.rotation.z = -TAU * e.cyc(1.5 * e.it.speed2) * p; },
  lips(m, p, e) {
    /* a grin that holds the name between the teeth. Once in a while the mouth opens wide, snaps shut on it and gives it a tug */
    const S = m.special, N = m.nodes, B = m.bones, T = touching(e), s = e.k || 1, n = e.cyc(1 * e.it.speed2), w = TAU * n * p, u = fract(n * p), q = Math.min(1, e.D / Math.max(1, n) / 5), t = (u - .5) * e.D / Math.max(1, n) / q, open = sstep(-.95, -.22, t) * sstep(.02, -.06, t), after = t > 0 ? Math.exp(-t * 5) : 0, tug = sstep(.35, .7, t) * sstep(2.0, 1.4, t), calm = 1 - sstep(-1.2, -.9, t) * sstep(2.3, 1.7, t);
    let top = .20, bot = -.20; if (T) { const x = .66 * s, my = T.M.elements[13]; top = clamp((T.s.edge(-x, x, true) - my) / s, .02, .95); bot = clamp((T.s.edge(-x, x, false) - my) / s, -.95, -.02); }
    const chew = .035 * e.kick * e.it.speed2 * calm, o1 = top + .13 * open + chew * .4, o2 = bot - .20 * open - chew, gu = o1 + .035 * Math.sin(w * 2) * calm + .03 * tug, gl = o2 - .02 * Math.sin(w * 2 + 1) * calm; N.teethU.position.y = N.teethU.userData.home.y + o1; N.teethL.position.y = N.teethL.userData.home.y + o2;
    const U = Math.max(-.02, gu), Lw = Math.min(.02, gl), fw = .05 * open - .03 * after; B.up.position.set(S.up.x, S.up.y + U, S.up.z + fw); B.lo.position.set(S.lo.x, S.lo.y + Lw, S.lo.z + fw * .7);
    const W = x => 1 - Math.pow(Math.abs(x), 2.4), r = N.ring, d = N.stud; if (r) { const h = r.userData.home, k = W(h.x); r.position.set(h.x, h.y + Lw * k, h.z + fw * .7 * k); r.rotation.x = .12 * Math.sin(w * 2) + .5 * after * Math.cos(t * 24); } if (d) { const h = d.userData.home, k = W(h.x); d.position.set(h.x, h.y + U * k, h.z + fw * k); }
    if (N.throat) { N.throat.scale.set(1.12, (U - Lw + .62) / .80, 1); N.throat.position.y = (U + Lw) / 2; }
    S.g.position.set(0, 0, 0); S.g.scale.set(1 - .04 * open, 1, 1); e.hit.turn(.02 * Math.sin(w), .05 * Math.sin(w + 1) * calm + .07 * tug * Math.sin(t * 9), .03 * Math.sin(w) + .035 * tug * Math.sin(t * 9 + 1)); e.hit.push(0, .012 * Math.sin(w * 2) * calm, .05 * open - .03 * after);
    if (t > 0) { e.hit.shock(W1.set(0, top, 0), W2.set(0, -.8, 0), t, .7); e.hit.shock(W1.set(0, bot, 0), W2.set(0, .8, 0), t, .7); e.hit.squash(.12 * sstep(0, .06, t) * Math.exp(-t * 6) * Math.cos(t * 24)); }
    const li = (.30 + .9 * after + .25 * e.kick) * e.it.glow; e.hit.light(W1.set(-.42, top + .1, .25), W_RED.set('#ffb648').clone(), .30, li); e.hit.light(W1.set(.42, top + .1, .25), W_RED.clone(), .30, li); e.hit.light(W1.set(0, bot - .25, .35), W_RED.set(e.it.c1 || '#c20f2e').clone(), .55, .35 * e.it.glow);
  },
  hand(m, p, e) {
    const mv = handMove(m, p, e);
    /* the fingers breathe and drum along the edge of the name one after another, then the whole hand grips it. In the other poses it moves with the beat */
    const it = e.it, S = m.special, n = e.cyc(1 * it.speed2), w = TAU * n * p, u = fract(n * p), g = bump(u, .60, .67, .78, .90), gr = g + .10 * Math.sin(w * 2) * (1 - g), Pz = POSES[it.pose], T = touching(e), k = e.kick * it.speed2; let hitK = 0; S.pose = it.pose || ''; handWear(m, it); S.flip = it.pose === 'above'; if (m.mats.Skin && m.mats.Skin.userData.uTat && it.tat) m.mats.Skin.userData.uTat.value = S.flip ? -1 : 1; S.g.scale.setScalar(S.flip ? .92 : 1);
    const A = [], SP = Pz ? Pz.sp.slice() : [0, 0, 0, 0, 0];
    for (let i = 0; i < 5; i++) { const th = i === 0, idle = .05 * Math.sin(w * 2 + i * .9), rp = mv.wave(i);
      if (Pz) { const a = Pz.a[i], up = a[0] < .5, q = (up ? idle * .6 + .10 * k + .42 * rp : .03 * Math.sin(w * 2 + i) - .06 * k - .16 * rp) - .5 * mv.open * (up ? 0 : 1); A.push([a[0] + q * (th ? .5 : 1), a[1] + q * .9, a[2] + q * .6]); continue; }
      const v = fract(u - (4 - i) * .030), tap = th ? 0 : Math.max(bump(v, .10, .15, .17, .205), bump(v, .28, .33, .35, .385)), lift = tap * .30 + .55 * mv.open + .22 * rp; hitK += bump(v, .195, .21, .21, .24) * (th ? 0 : 1); if (!th) SP[i] = (i - 2.4) * (.05 - .05 * gr) * (1 + mv.open);
      A.push(th ? [.30 + .20 * gr + idle * .4 - .45 * mv.open, .30 + .24 * gr - .2 * mv.open, .16 + .30 * gr] : [.10 + .05 * i - lift + .40 * gr + idle, .24 + .06 * i - lift * .3 + .52 * gr + idle, .18 + .04 * i + .34 * gr]); }
    const f = Pz ? .7 : 1; m.bones.palm.rotation.set(0, 0, 0); S.g.rotation.set(0, 0, 0); S.g.position.set(0, 0, 0);
    if (S.flip) { hangOver(m, T, A, SP); } else { S.g.position.z = -settle(m, T, Pz && it.pose !== 'grip' ? Pz.a : null, SP); m.bones.palm.rotation.set(.030 * f * Math.sin(w + 1) + (Pz ? .03 * k : 0), .035 * f * Math.sin(w), .025 * f * Math.sin(w + 2)); if (T) { S.g.position.z -= .02; } }
    if (mv.back) S.g.position.z -= mv.back; setFingers(m, A, SP, T); e.hit.turn(.03 * f * Math.sin(w + 1), .045 * f * Math.sin(w), .035 * f * Math.sin(w + 2) + .004 * hitK);
    const pr = Pz ? 0 : bump(u, .64, .70, .74, .80); e.hit.squash(.05 * pr + .03 * (Pz ? k : 0)); e.hit.push(0, -.006 * hitK - (S.flip ? .02 * k : 0), -.03 * pr + (Pz ? .03 * k : 0));
    if (S.nt && m.nodes.notes.visible) S.nt.forEach((g, i) => { const [x, y, z] = g.userData.p, a = w + i * 1.9; g.position.set(x + .07 * Math.sin(a), y + .10 * Math.sin(a * 2 + i), .15 + .12 * Math.cos(a)); g.rotation.set(0, .35 * Math.sin(a + 1), .16 * Math.sin(a * 2)); g.scale.setScalar(z * (1 + .16 * e.kick)); });
    if (m.mats.Neon) { m.mats.Neon.emissiveIntensity = (1.9 + 1.7 * e.kick) * (it.glow ?? 1); if (m.nodes.notes.visible) for (const x of [-1, 1]) e.hit.light(W1.set(x, .5, .2), W_RED.set(it.c2 || '#ff3322').clone(), .5, .5 + .5 * e.kick); }
    const PH = m.nodes.phones; if (PH && PH.visible) { PH.parent.getWorldQuaternion(hq[0]); m.root.getWorldQuaternion(hq[1]); PH.quaternion.copy(hq[0].invert().multiply(hq[1])).multiply(Q1.setFromAxisAngle(Z1, .14 * Math.sin(2 * w) + mv.swing * .5)).multiply(Q2.setFromAxisAngle(Y1, .5 * Math.sin(w + 1))); }
    /* the charm hangs straight down and swings, whatever the finger does */
    const C = m.nodes.charm; if (C) { C.parent.getWorldQuaternion(hq[0]); m.root.getWorldQuaternion(hq[1]); C.quaternion.copy(hq[0].invert().multiply(hq[1])).multiply(Q1.setFromAxisAngle(Z1, .16 * Math.sin(2 * w + .6) + .05 * Math.sin(4 * w) + mv.swing)); }
  },
  skull(m, p, e) {
    /* opens once, bites, shakes the name like a dog and then keeps it between the teeth. The teeth stop on the edges of the letters */
    const N = m.nodes, S = m.special, T = touching(e), s = e.k || 1, mv = e.it.move || ''; if (!S.h) { S.h = new THREE.Group(); S.h.add(N.head, N.jaw); m.root.add(S.h); }
    const w = TAU * e.cyc(1 * e.it.speed2) * p, q = Math.min(1, e.D / 5), t = fract(p) * e.D / q - 1.16, one = !mv, open = one ? sstep(-1.05, -.25, t) * sstep(.0, -.10, t) : 0, after = one && t > 0 ? t : -1, sh = after > 0 ? bump(after, .25, .55, 1.0, 1.7) : 0, hit = after > 0 ? sstep(0, .06, after) * Math.exp(-after * 5) : 0, chew = mv === 'chew' ? .15 * e.kick * e.it.speed2 : 0;
    let th = .05, lean = 0, y = 0, z = 0;
    if (T) {
      const M = T.M.elements, x = M[12], r = .20 * s, top = T.s.edge(x - r, x + r, true), bot = T.s.edge(x - r, x + r, false), d = T.s.d, g = (top - bot) / s, j = jawFor(g + .004);
      if (g <= j.gap + .02 && top > bot) { const Y = (top - M[13]) / s - j.y, Z = (.1 * d - M[14]) / s - j.z; if (Math.abs(Y) < .5 && Math.abs(Z) < .5) { th = j.th; lean = -j.th / 2; y = Y; z = Z; } }
      /* a name that is too tall for the mouth: the upper teeth hook over its top edge, the jaw closes behind it */
      else { const Y = (top - M[13]) / s - .045 + .478, Z = (d / 2 - M[14]) / s + .03 - .672; if (Math.abs(Y) < .5 && Math.abs(Z) < .5) { y = Y; z = Z; th = clamp(.06 + d / s * 1.5, .1, .6); } }
    }
    N.jaw.rotation.x = th + .30 * open + chew; N.head.rotation.x = 0; S.h.rotation.set(lean - .16 * open, 0, 0); S.h.position.set(0, y + .10 * open, z - .02 * open); glow(m, e, 2.6 + 3 * e.kick + 4 * open + 5 * hit);
    for (const x of [-1, 1]) e.hit.light(W1.set(.215 * x, .02, .62).applyEuler(S.h.rotation).add(S.h.position), W_RED.set(e.it.c2 || '#ff2a2a'), .32, (.55 + .5 * e.kick + open + hit) * e.it.glow);
    /* it holds the name, so the head and the name move as one */
    e.hit.turn(.035 * Math.sin(w + 1) + .05 * hit * Math.cos(t * 15), .13 * Math.sin(w) + .13 * sh * Math.sin(t * 15), .025 * Math.sin(w + 2) + .06 * sh * Math.sin(t * 15 + .7));
    if (after > 0) { const L = x => W1.set(0, x, .6).applyEuler(S.h.rotation).add(S.h.position); e.hit.shock(L(-.47), W2.set(0, -.8, 0), after, .7); e.hit.shock(L(-.47 - (th > .1 ? .28 : 0)), W2.set(0, .8, 0), after, .7); e.hit.squash(.10 * sstep(0, .06, after) * Math.exp(-after * 6) * Math.cos(after * 22)); e.hit.push(0, -.04 * hit * Math.cos(after * 17), 0); }
  },
  tribal(m, p, e) {
    /* the hooks open, then close on the ends of the name and squeeze it; blades and whips follow a little later, like something alive */
    const s = e.k || 1, W = e.dim.w / 2 / s, N = m.nodes, T = touching(e), n = e.cyc(2 * e.it.speed2), w = TAU * n * p, D = e.D / Math.max(1, n), t = (fract(n * p) - .5) * D, op = (d = 0) => { const q = t - d; return sstep(-.9, -.18, q) * sstep(.02, -.05, q) + (q > 0 ? .30 * Math.exp(-q * 5) * Math.sin(q * 20) : 0); }, a = op(), b = op(.05), c = op(.12), br = .5 - .5 * Math.cos(w); glow(m, e, 3);
    for (const [q, d] of [['R', 1], ['L', -1]]) { const x = d * (W - 1 - .10), set = (k, o, r, y) => { const g = N[k + q]; if (!g) return; const h = g.userData.home; g.position.set(h.x + x + d * (.02 * br + .16 * o), h.y, h.z + .05 * o); g.rotation.set(0, d * (-.05 * br - .28 * o) * (y || 1), d * r * o); }; set('grip', a, .06); set('blade', b, -.10, 1.3); set('whip', c, .16, 1.7); set('gem', a, 0); const g = N['whip' + q]; if (g) g.rotation.z += .05 * Math.sin(w + d); if (N['gem' + q]) N['gem' + q].scale.setScalar(1 + .12 * e.kick);
      e.hit.light(W1.set(d * (W + .12), 0, .25), W_RED.set(e.it.c2 || '#9a4bff').clone(), .42, (.5 + .4 * e.kick + (t > 0 ? 1.2 * Math.exp(-t * 4) : 0)) * e.it.glow); if (t > 0) e.hit.shock(W1.set(d * W, 0, 0), W2.set(-d * .8, 0, 0), t, .7); }
    if (t > 0) e.hit.squash(-.13 * sstep(0, .06, t) * Math.exp(-t * 6) * Math.cos(t * 22));
  },
  mech(m, p, e) {
    /* the claws open, clamp down on the letters and hold them; pistons and frame jump on every beat */
    const s = e.k || 1, W = e.dim.w / 2 / s, N = m.nodes, T = touching(e), k = e.kick * e.it.speed2, n = e.cyc(1 * e.it.speed2), D = e.D / Math.max(1, n), t = (fract(n * p) - .5) * D, o = sstep(-1.3, -.35, t) * sstep(.02, -.05, t) + (t > 0 ? .10 * Math.exp(-t * 6) * Math.abs(Math.cos(t * 26)) : 0), my = T ? T.M.elements[13] : 0; glow(m, e, 2.2 + 3 * e.kick + 3 * o);
    for (const [q, d] of [['R', 1], ['L', -1]]) { const x = d * (W - 1 - .02), f = N['frame' + q]; if (f) { f.position.x = f.userData.home.x + x + d * (.030 * k + .05 * o); f.scale.y = clamp((e.dim.h / 2 / s + .20) / .62, .75, 2); }
      for (const [v, y] of [['U', 1], ['D', -1]]) { const c = N['claw' + v + q]; if (!c) continue; const h = c.userData.home, x0 = (h.x + x - d * 1.30) * s, e0 = T ? (T.s.edge(Math.min(x0 + d * .5 * s, x0 - d * .12 * s), Math.max(x0 + d * .5 * s, x0 - d * .12 * s), y > 0) - my) / s : y * e.dim.h / 2 / s; c.position.set(h.x + x + d * .03 * k, e0 + y * (.62 - .42 + .02 * k), h.z); c.rotation.z = -d * y * (.02 + .34 * o); const tx = h.x + x - d * 1.25; if (t > 0) { e.hit.shock(W1.set(tx, e0, 0), W2.set(0, -y * .6, 0), t, .5); } e.hit.light(W1.set(tx, e0 + y * .1, .2), W_RED.set(e.it.c2 || '#ff7a1a').clone(), .34, (.28 + (t > 0 ? 2.2 * Math.exp(-t * 7) : 0)) * e.it.glow); } }
    if (t > 0) { e.hit.squash(.11 * sstep(0, .06, t) * Math.exp(-t * 7) * Math.cos(t * 26)); } e.hit.push(0, 0, .02 * k); e.hit.turn(0, .05 * Math.sin(TAU * n * p), .02 * o * Math.sin(t * 40));
  },
  portal(m, p, e) { const n = e.cyc(1 * e.it.speed2); m.nodes.outer.rotation.z = TAU / 6 * n * p; m.nodes.inner.rotation.z = -TAU * n * p; glow(m, e, 2.6 + 2.5 * e.kick); const u = m.mats.Energy && m.mats.Energy.uniforms; if (u) { u.uP.value = p; u.uN.value = n; u.uK.value = e.it.glow; u.uB.value = e.kick; } e.hit.light(W1.set(0, 0, .35), W_RED.set(e.it.c2 || '#22c8ff').clone(), 1.1, (.5 + .6 * e.kick) * e.it.glow); e.hit.turn(.03 * Math.sin(TAU * n * p), .05 * Math.cos(TAU * n * p), 0); e.hit.push(0, 0, -.03 * Math.sin(TAU * n * p) + .03 * e.kick); },
  santa(m, p, e) { const n = e.cyc(2 * e.it.speed2); m.nodes.body.rotation.z = .05 * Math.sin(TAU * n * p); },
  pendant(m, p, e) {
    /* the name hangs from the bail and really swings: it turns round the point where the bail sits on the chain */
    const S = m.special, N = m.nodes, T = touching(e), s = e.k || 1, n = e.cyc(2 * e.it.speed2), w = TAU * n * p, W = e.dim.w / 2 / s, my = T ? T.M.elements[13] : 0, yt = T ? (T.s.edge(-.10 * s, .10 * s, true) - my) / s : 0, yb = yt + .80, kh = clamp(W * .30, .50, 1.0), show = e.it.hands !== false, X = Math.max(W * .92, 1.7), Y = yb + X * .26 + .30, bob = .05 * Math.sin(w * .5 * (n % 2 ? 2 : 1) + 1);
    const th = .10 * Math.sin(w), ps = .20 * Math.sin(w + 1.1) + .05 * Math.sin(2 * w), hk = e.hit.k || 0, py = yb * s + my; e.hit.turn(.04 * Math.sin(w + .5), ps, th); e.hit.push(py * Math.sin(th), py * (1 - Math.cos(th)) - .02 * e.kick, 0);
    N.bail.position.set(0, yb, 0); N.bail.rotation.set(0, 0, -.25 * th); const g = S.g; g.quaternion.setFromEuler(new THREE.Euler(.04 * hk * Math.sin(w + .5), ps * hk, th * hk)).invert(); W1.set(0, yb, 0); g.position.copy(W1).sub(W2.copy(W1).applyQuaternion(g.quaternion));
    const cy = yb + .045, ends = [-1, 1].map((d, i) => { const b = bob * (i ? 1 : -1); return {x: d * X, y: Y + b}; }), f = x => { const E = x < 0 ? ends[0] : ends[1], u = Math.abs(x) / X; return cy + (E.y - cy) * (u < 1 ? .62 * Math.pow(u, 1.25) + .38 * u * u * u : 1 + 1.55 * (u - 1)); };
    /* links, laid one after another along the curve */
    const im = S.im, step = .050; let k = 0; const put = (a, b, c, x2, y2, tail) => { W2.set(x2 - a, y2 - b, .012 * Math.cos(k)).normalize(); const M = MX; Q1.setFromUnitVectors(Z1, W2); hq[0].setFromAxisAngle(W1.set(0, 1, 0), k % 2 ? .62 : -.62); Q1.multiply(hq[0]); M.compose(W3.set(a, b, c), Q1, hv.set(1, 1, 1)); im.setMatrixAt(k++, M); };
    for (const d of [-1, 1]) { let x = d > 0 ? step / 2 : -step / 2; while (Math.abs(x) < X && k < 380) { const sl = (f(x + d * .02) - f(x)) / .02, dx = d * step / Math.hypot(1, sl); put(x, f(x), .03 * Math.sin(w + x) * (Math.abs(x) / X) * (1 - Math.abs(x) / X), x + dx, f(x + dx)); x += dx; } const E = ends[d < 0 ? 0 : 1]; for (let i = 0; i < 7 && k < 415; i++) { const y = E.y - .03 - i * step, a = .10 * Math.sin(w + 1) * i / 12; put(E.x + d * .03 + a, y, -.05, E.x + d * .03 + a, y - .1); } } im.count = k; im.instanceMatrix.needsUpdate = true;
    /* hands: thumb and first finger meet on the chain */
    m.kids.forEach((q, i) => { const G = S.h[i], d = i ? 1 : -1, S2 = q.special, a = POSES.pinch, id = .04 * Math.sin(w + i * 2); G.visible = show; if (!show) return; handWear(q, {nails: 'none', set: 'bold', wrist: 'curb', extra: 'none'}); S2.flip = false; S2.g.position.set(0, 0, 0); q.bones.palm.quaternion.identity(); setFingers(q, a.a.map((v, j) => j > 1 ? [v[0] + id * j * .6, v[1] + id * j * .4, v[2]] : v), a.sp, null);
      fingerAt(q, S2.f[0], a.a[0], 0); W1.copy(hp[3]); fingerAt(q, S2.f[1], a.a[1], a.sp[1]); W1.add(hp[3]).multiplyScalar(.5); G.scale.set(-d * kh, kh, kh); G.rotation.set(Math.PI * .93, 0, 0); G.rotation.order = 'ZXY'; G.rotation.z = -d * (.62 + .05 * Math.sin(w + i)); W1.multiply(G.scale).applyEuler(G.rotation); G.position.set(ends[i].x, ends[i].y, 0).sub(W1); });
    e.hit.light(W1.set(0, yb - .3, .4), W_RED.set('#ffffff').clone(), .35, .35 * e.it.glow);
  },
  heart(m, p, e) { const a = e.ub, k = Math.exp(-Math.pow((a - .06) / .05, 2)) + .55 * Math.exp(-Math.pow((a - .26) / .06, 2)); m.nodes.body.scale.setScalar(1 + .045 * k * e.it.speed2); m.nodes.body.rotation.y = .22 * Math.sin(TAU * e.cyc(1) * p); e.hit.squash(.05 * k * e.it.speed2); e.hit.push(0, 0, .03 * k); e.hit.light(W1.set(0, 0, .55), W_RED.set(e.it.c1 || '#ff2d4d').clone(), .8, (.35 + 1.1 * k) * e.it.glow); },
  pet(m, p, e) {
    const D = e.D, tk = Math.floor(p * D * 10 + 1e-4), c = m.c2; m.nodes.body.rotation.z = .07 * Math.sin(TAU * e.cyc(2 * e.it.speed2) * p); m.nodes.body.rotation.y = .12 * Math.sin(TAU * e.cyc(1 * e.it.speed2) * p + 1);
    led(m, 88, 80, 8, tk, x => { const b = Math.floor(p * e.B) % 2, bob = Math.round(1.5 * Math.sin(TAU * p * Math.max(1, Math.round(D / 2)))); const sp = m.special; if (sp.lk !== m.key) { sp.lk = m.key; sp.lg = canvasOf(76, 36, q => { q.imageSmoothingQuality = 'high'; drawLogo(q, m.logo, 0, 0, 76, 36); q.globalCompositeOperation = 'source-atop'; q.globalAlpha = .7; q.fillStyle = c; q.fillRect(0, 0, 76, 36); }); } x.drawImage(sp.lg, 6, 22 + bob);
      x.fillStyle = c; for (let i = 0; i < 4; i++) { if (i < 3 || b) stamp(x, HEART, 5 + i * 11, 5); } stamp(x, STAR, 60 + 10 * b, 5); stamp(x, STAR, 75 - 12 * b, 9 + 2 * b); const n = 12; for (let i = 0; i < n; i++) { const h = 2 + Math.round(9 * Math.abs(Math.sin(i * 2.3 + 1)) * (.35 + .65 * (Math.abs(Math.sin(TAU * p * Math.round(D * 1.5) + i * 1.7))))); x.fillRect(6 + i * 6.5 | 0, 76 - h, 5, h); } }); if (m.mats.Screen) m.mats.Screen.emissiveIntensity = 2.1 * e.it.glow; petHand(m, p, e); },
  helmet(m, p, e) {
    const D = e.D, tk = Math.floor(p * D * 15 + 1e-4), n = e.cyc(1 * e.it.speed2); m.nodes.body.rotation.set(.05 * Math.sin(TAU * n * p) + .05 * e.kick, .22 * Math.sin(TAU * n * p + .6), 0); glow(m, e, 2.4 + 3 * e.kick);
    led(m, 96, 36, 8, tk, x => { const N = 24; for (let i = 0; i < N; i++) { const q = Math.abs(i - 11.5), v = (.22 + .78 * e.kick) * (.55 + .45 * Math.sin(q * 1.9 + 2 * Math.cos(q))) * (1.05 - q / 20) + .16 * Math.abs(Math.sin(TAU * p * Math.round(D * .8) + q * .8)), h = Math.round(1 + 15 * clamp(v, 0, 1)); for (let y = 0; y < h; y++) { x.fillStyle = y > 11 ? '#ffffff' : y > 7 ? m.c1b : m.c2; x.globalAlpha = 1 - y * .02; x.fillRect(i * 4, 20 - y, 3, 1); x.fillRect(i * 4, 21 + y, 3, 1); } } }); if (m.mats.Screen) m.mats.Screen.emissiveIntensity = 2.3 * e.it.glow; e.hit.light(W1.set(0, -.35, .75), W_RED.set(e.it.c2 || '#21d4ff').clone(), .7, (.4 + .8 * e.kick) * e.it.glow); e.hit.push(0, -.012 * e.kick, 0); },
  star(m, p, e) {
    const n = e.cyc(1 * e.it.speed2), N = m.nodes, w = TAU * n * p, s = e.k || 1, u = fract(n * p), fl = easeIO(clamp((u - .55) / .30, 0, 1)), k = e.kick * e.it.speed2; N.star.rotation.set(.10 * Math.sin(w + 1), .42 * Math.sin(w) + TAU * fl, .05 * Math.sin(2 * w)); N.star.scale.setScalar(1 + .05 * k);
    N.ring.rotation.set(.22 * Math.sin(w), .50 * Math.sin(w + .8), .22 * Math.sin(w + 2)); if (N.ring2) N.ring2.rotation.set(.26 * Math.sin(w + 1), -.55 * Math.sin(w), -.20 * Math.sin(w)); for (let i = 0; i < 6; i++) { const b = N['bit' + i]; if (!b) continue; const h = b.userData.home, a = w * .0 + .10 * Math.sin(w + i * 1.1), q = 1 + .10 * k + .04 * Math.sin(2 * w + i * 2); b.position.set((h.x * Math.cos(a) - h.y * Math.sin(a)) * q, (h.x * Math.sin(a) + h.y * Math.cos(a)) * q, h.z); b.rotation.set(0, w * (i % 2 ? 1 : -1), .3 * Math.sin(w + i)); b.scale.setScalar(1 + .35 * Math.sin(2 * w + i * 2.4)); }
    /* its light passes over the back of the letters while it turns; the beat gives them a small push */
    const c = W_RED.set(e.it.c2 || '#8fb6ff').clone(); e.hit.light(W1.set(.75 * Math.cos(w), .22 * Math.sin(w), .45 + .25 * Math.sin(w)), c, .5, (.55 + .5 * k) * e.it.glow); e.hit.light(W1.set(0, 0, .3), WHITE, .7, 1.3 * bump(fl, .15, .35, .45, .7) * e.it.glow); e.hit.push(0, 0, .035 * k); e.hit.turn(0, .10 * bump(fl, .2, .5, .5, .9), 0);
  },
  butterfly(m, p, e) { const n = e.cyc(3 * e.it.speed2), f = Math.sin(TAU * n * p) + .25 * Math.sin(TAU * 2 * n * p + .6), N = m.nodes; N.left.rotation.y = .30 + .34 * f; N.right.rotation.y = -.30 - .34 * f; N.body.rotation.x = .05 * f; glow(m, e, 3); e.hit.push(0, .022 * Math.sin(TAU * n * p - 1), .012 * f); e.hit.turn(.02 * f, .05 * Math.sin(TAU * p), 0); e.hit.light(W1.set(0, 0, .45), W_RED.set(e.it.c2 || '#a35bff').clone(), .8, (.35 + .15 * f) * e.it.glow); },
  dragon(m, p, e) {
    /* it winds behind the logo, swims on the spot, looks round, pulls back its head and breathes fire along the letters */
    const S = m.special, N = m.nodes, B = S.B, n = e.cyc(1 * e.it.speed2), w = TAU * n * p, s = e.k, W = (e.dim.w / 2) / s, H = (e.dim.h / 2) / s, zb = -((e.dim.d || .3) / 2) / s - .24, zf = -zb + .06, P = S.P, R = S.R;
    const sec = (fract(n * p + .55) - .5) * e.D / Math.max(1, n), q = Math.min(1, e.D / Math.max(1, n) / 6), t = sec / q, pull = sstep(-1.0, -.12, t) * sstep(.10, -.05, t), blow = sstep(-.05, .10, t) * sstep(1.55, 1.15, t), aim = sstep(-1.1, -.3, t) * sstep(2.3, 1.5, t), jit = blow * Math.sin(TAU * 11 * t);
    P[0].set(-W * .50, -H - .40, zf); P[1].set(-W * .92, -H - .30, zf * .8); P[2].set(-W - .36, -H * .1, .05); P[3].set(-W * .80, H + .30, -.10); P[4].set(-W * .34, H * .30, zb); P[5].set(W * .20, -H * .55, zb); P[6].set(W * .66, -H - .34, -.02); P[7].set(W + .34, -H * .45, zf * .55);
    P[8].set(W + .28 + .05 * Math.sin(w + 1), H * .70 + .04, zf * .25 - .08 * pull); P[9].set(W * .80 + .05 * Math.sin(w) + .16 * pull - .06 * blow, H + .40 + .04 * Math.sin(2 * w) + .08 * pull - .02 * blow, zf + .10 - .16 * pull + .10 * blow);
    B.lay(P, (c, u, o) => { o.set(c.x * .22, c.y * .9 + .22, 1.05); const k = sstep(.80, .96, u); o.lerp(W3.set(.12, 1, .25), k); }, (u, c, N2, B2) => { const a = .075 * sstep(0, .10, u) * sstep(1, .80, u) + .05 * sstep(.35, 0, u), f = TAU * (3 * u - 2 * n * p); c.addScaledVector(N2, a * Math.sin(f)).addScaledVector(B2, a * .55 * Math.cos(f * .5 + n * w * 0)); });
    B.at(1, S.head, 0, 0); S.head.position.addScaledVector(B.T[B.M], .115); S.head.rotateY(.16 * Math.sin(w + .6) * (1 - aim) + .20 * aim - .30 * blow * (t - .6)); S.head.rotateZ(.10 * Math.sin(2 * w + .4) - .16 + .20 * pull - .30 * blow + .012 * jit); S.head.rotateX(.10 * Math.sin(w + 2)); S.head.updateMatrix();
    N.jaw.rotation.z = -(.07 + .05 * Math.sin(2 * w + .5) + .10 * e.kick * e.it.speed2 * (1 - aim) + .16 * pull + .50 * blow + .02 * jit); N.head.rotation.z = .16 * blow;
    for (const l of S.legs) { const i = Math.round(l.u * B.M), g = TAU * (2 * n * p) + l.ph; B.at(l.u, l.h, l.s * S.prof(l.u) * .55, -S.prof(l.u) * .25, l.s); l.g.rotation.set(.16 * Math.sin(g), .12 * Math.cos(g), .22 * Math.sin(g + .8)); }
    B.at(0, S.tail); S.tail.scale.setScalar(.9); S.tail.rotateY(.30 * Math.sin(2 * w - 1)); S.tail.rotateZ(.22 * Math.sin(2 * w)); glow(m, e, 3.4 + 2 * e.kick + 4 * blow);
    /* fire */
    const from = W1.set(.46, -.075, 0).applyMatrix4(S.head.matrix), dir = W2.set(1, -.34, -.10).transformDirection(S.head.matrix); S.jet.to(t * 1, from, dir, 1.60, .62 * e.it.glow);
    if (blow > .01) { const c = W3; for (let i = 1; i < 5; i++) { c.copy(from).addScaledVector(dir, i * .36 * Math.min(1, t * 3)); const f = blow * (.8 + .2 * Math.sin(t * 47 + i * 2)); e.hit.light(c, FIRE_C, .42, 1.3 * f); e.hit.heat(c.setZ(Math.min(c.z, -zb)), .34, .85 * f * sstep(.2, .7, t)); } e.hit.push(-.012 * blow, -.010 * blow + .004 * jit, -.02 * blow); e.hit.turn(.02 * blow, -.03 * blow, .004 * jit); }
    e.hit.light(W1.copy(S.head.position), W_RED.set(e.it.c2 || '#ff3b1f'), .34, .5 * e.it.glow);
  },
  liquid(m, p, e) { const s = e.k || 1, w = TAU * e.cyc(1 * e.it.speed2) * p, N = m.nodes, sx = clamp((e.dim.w / 2 + .20) / (1.22 * s), .3, 3), sy = clamp((e.dim.h / 2 + .20) / (.60 * s), .3, 3); N.body.scale.set(sx * (1 + .012 * Math.sin(2 * w)), sy * (1 + .025 * Math.sin(2 * w + 1.4)), 1 + .10 * Math.sin(w)); N.body.rotation.z = .012 * Math.sin(w); N.drops.scale.set(sx * (1 + .035 * Math.sin(2 * w + 2)), sy * (1 + .06 * Math.sin(2 * w + .7)), 1); N.drops.rotation.z = .03 * Math.sin(w + 1); },
  cross(m, p, e) {
    /* a heavy pendulum: at the end of every swing it knocks on the name */
    const n = e.cyc(2 * e.it.speed2), w = TAU * n * p, N = m.nodes, a = Math.sin(w), D = e.D / Math.max(1, n), t = fract(n * p + .25) * D; N.body.rotation.set(.05 * Math.sin(w + 1), .42 * Math.sin(w + .5), .13 * a); if (N.chain) N.chain.rotation.set(0, .10 * Math.sin(w + .3), .055 * a);
    const x = 1.6 * Math.sin(.13 * a); e.hit.light(W1.set(x, .25, .42), W_RED.set(e.it.c2 || '#d3112f').clone(), .5, (.6 + .5 * e.kick) * e.it.glow); e.hit.turn(0, .10 * Math.sin(w - .5), .03 * Math.sin(w - .7)); e.hit.push(.03 * Math.sin(w - .6), 0, 0); if (t < 1.4) e.hit.shock(W1.set(.1, -.2, -.05), W2.set(.3, 0, .35), t, .6);
  },
  cherry(m, p, e) { const w = TAU * e.cyc(1 * e.it.speed2) * p; m.nodes.body.rotation.set(.05 * Math.sin(w + 1), .30 * Math.sin(w), .09 * Math.sin(2 * w)); },
  phone(m, p, e) {
    const w = TAU * e.cyc(1 * e.it.speed2) * p; m.nodes.body.rotation.set(0, .14 * Math.sin(w), .03 * Math.sin(2 * w)); m.nodes.charm.rotation.z = .16 * Math.sin(2 * w + .8); glow(m, e, 1.6 + 1.5 * e.kick); screenLogo(m, p, e, 96, 96, 2.0);
    const vb = bump(fract(p * e.cyc(2)), .10, .12, .20, .22) + bump(fract(p * e.cyc(2)), .26, .28, .36, .38), q = Math.sin(TAU * p * Math.round(e.D * 22)); m.nodes.body.rotation.z += .012 * vb * q; m.nodes.body.position.x = m.nodes.body.userData.home.x + .008 * vb * q; e.hit.push(.004 * vb * q, 0, 0); e.hit.turn(0, 0, .004 * vb * q); e.hit.light(W1.set(-.35, .1, .5), W_RED.set(e.it.c2 || '#66e0ff').clone(), .45, (.35 + .9 * vb) * e.it.glow);
  },
  boombox(m, p, e) {
    const k = e.kick * e.it.speed2, N = m.nodes; for (const q of ['cone1', 'cone2']) N[q].position.z = N[q].userData.home.z + .030 * k; for (const q of ['reel1', 'reel2']) N[q].rotation.z = -TAU * e.cyc(2) * p; N.body.scale.setScalar(1 + .005 * k); glow(m, e, 2 + 4 * e.kick);
    const tk = Math.floor(p * e.D * 15 + 1e-4); led(m, 96, 60, 8, tk, x => { const n = 16; for (let i = 0; i < n; i++) { const v = clamp((.2 + .75 * e.kick * Math.exp(-i * .12) + .25 * Math.abs(Math.sin(TAU * p * Math.round(e.D) + i * 1.3))) * (.7 + .3 * Math.sin(i * 2.1 + 1)), .05, 1), h = Math.round(v * 13); for (let j = 0; j < h; j++) { x.fillStyle = j > 10 ? '#ffffff' : j > 7 ? m.c1b : m.c2; x.fillRect(i * 6 + 1, 57 - j * 4, 5, 3); } } }); if (m.mats.Screen) m.mats.Screen.emissiveIntensity = 2 * e.it.glow;
    const ts = e.ub * e.D / Math.max(1, e.B); e.hit.shock(W1.set(0, -.3, .1), W2.set(0, -.5 * e.it.speed2, .2), ts, 1); e.hit.push(0, -.014 * k, .022 * k); e.hit.light(W1.set(0, -.35, .4), W_RED.set(e.it.c2 || '#ff2f6d').clone(), .7, (.3 + .7 * e.kick) * e.it.glow);
  },
  disco(m, p, e) { m.nodes.ball.rotation.y = TAU * e.cyc(1 * e.it.speed2) * p; for (let i = 0; i < 4; i++) { const a = TAU * (e.cyc(1 * e.it.speed2) * p + i / 4); e.hit.light(W1.set(1.5 * Math.sin(a), -.95 + .25 * Math.cos(2 * a + i), .75), i % 2 ? W_RED.set(e.it.c2 || '#ff4fd8').clone() : WHITE, .20, 1.5 * Math.max(0, .25 + Math.cos(a) * .0 + .75 * (i % 2 ? 1 : .7)) * e.it.glow); } },
};
/* the logo in its own colours on a small colour display, with a clock line and a moving glow behind it */
Object.assign(ACT, CUTE_ACT, BEAST_ACT, CRIT_ACT, FEST_ACT);
function screenLogo(m, p, e, W, H, k) {
  const sc = m.special.scr || (m.special.scr = {c: canvasOf(W * 5, H * 5, () => { }), n: -1}), M = m.mats.Screen, tk = Math.floor(p * e.D * 15 + 1e-4); if (!M) return; M.emissiveIntensity = k * e.it.glow * .62;
  if (sc.n !== tk || sc.key !== m.key) { sc.n = tk; sc.key = m.key; const x = sc.c.getContext('2d'), w = W * 5, h = H * 5, a = TAU * p, g = x.createLinearGradient(0, 0, w, h); x.globalAlpha = 1; const h2 = new THREE.Color(m.c2); g.addColorStop(0, '#05060d'); g.addColorStop(.5, h2.clone().multiplyScalar(.35).getStyle()); g.addColorStop(1, '#0a0512'); x.fillStyle = g; x.fillRect(0, 0, w, h);
    x.globalCompositeOperation = 'lighter'; for (let i = 0; i < 3; i++) { const X = w * (.5 + .35 * Math.sin(a + i * 2.1)), Y = h * (.5 + .3 * Math.cos(a + i * 1.7)), q = x.createRadialGradient(X, Y, 0, X, Y, w * .4); q.addColorStop(0, h2.clone().multiplyScalar(.5).getStyle()); q.addColorStop(1, '#000'); x.fillStyle = q; x.fillRect(0, 0, w, h); } x.globalCompositeOperation = 'source-over';
    const z = 1 + .05 * e.kick; drawLogo(x, m.logo, w * (.5 - .43 * z), h * (.5 - .26 * z), w * .86 * z, h * .52 * z); x.fillStyle = 'rgba(255,255,255,.9)'; for (let i = 0; i < 4; i++) x.fillRect(w * .06 + i * 9, h * .09 - i * 4, 6, 4 + i * 4); x.strokeStyle = 'rgba(255,255,255,.9)'; x.lineWidth = 3; x.strokeRect(w * .85, h * .055, 34, 16); x.fillRect(w * .85 + 4, h * .055 + 4, 24, 8); const n = 26; for (let i = 0; i < n; i++) { const v = h * .02 + h * .10 * (.3 + .7 * e.kick) * Math.abs(Math.sin(i * 1.9 + a * Math.round(e.D))); x.fillStyle = m.c2; x.fillRect(w * .08 + i * w * .84 / n, h * .93 - v, w * .84 / n - 5, v); }
    if (!M.emissiveMap || M.emissiveMap.image !== sc.c) { if (M.emissiveMap) M.emissiveMap.dispose(); M.emissiveMap = tex(sc.c); M.needsUpdate = true; } M.emissiveMap.needsUpdate = true; }
}
/* the hand that holds the toy: behind it, fingers round one side, thumb on the front */
function petHand(m, p, e) {
  const S = m.special, a = m.kids[0], G = S.hg; if (!a) return; G.visible = e.it.hands !== false; if (!G.visible) return; const k = S.w * .92, w = TAU * e.cyc(1 * e.it.speed2) * p; G.scale.setScalar(k); G.rotation.set(0, 0, -.34); W1.set(.02, .52, 0).multiplyScalar(k).applyEuler(G.rotation); G.position.copy(S.c).sub(W1); G.position.z = S.c.z - S.sol.d / 2 - .02 * k; G.updateMatrix(); const S2 = a.special; handWear(a, {nails: 'none', set: 'bold', wrist: 'curb', extra: 'none'}); S2.flip = false; S2.pose = 'pet'; S2.g.position.set(0, 0, 0); S2.g.rotation.set(0, 0, 0);
  const T = {s: S.sol, k, M: MX.makeTranslation(-S.c.x, -S.c.y, -S.c.z).clone().multiply(G.matrix)}; a.bones.palm.quaternion.identity(); S2.g.position.z = -settle(a, T, null, []) - .01; const tp = i => .16 * bump(fract(p * e.cyc(2) - i * .05), .3, .38, .4, .5); setFingers(a, [[1.05, .85, .55], ...[1, 2, 3, 4].map(i => [.95 - tp(i), 1.05 - tp(i), .75])], [0, -.05, 0, .05, .10], T); void w;
}
/* a hand from above: it comes down until the finger tips rest on the letters */
function hangOver(m, T, A, SP) {
  const S = m.special, g = S.g; g.rotation.set(Math.PI * .90, 0, 0); g.position.set(0, 0, 0); if (!T) { g.position.y = 1.9; return; } const key = T.M.elements.map(v => v.toFixed(3)).join() + T.s.w + T.s.h; let low = 9, tz = 0; const pts = []; S.f.forEach((F, i) => { fingerAt(m, F, A[i], SP[i]); for (const [j, rad] of [[1, .10], [2, .09], [3, .075], ...(S.long ? [[4, .01]] : [])]) { const q = hp[j].clone().multiplyScalar(.92).applyEuler(g.rotation); pts.push([q, rad * .92]); if (i && j === 3) tz += q.z / 4; } });
  const cx = .05; let y = 4; for (let it = 0; it < 40; it++) { let d = 9; for (const [q, rad] of pts) { hv.set(q.x - cx, q.y + y, q.z - tz).applyMatrix4(T.M); d = Math.min(d, T.s.at(hv) - rad * T.k); } d /= T.k; y -= d; if (d < .004) break; low = d; } g.position.set(-cx, y, -tz); void key; void low;
}
function glow(m, e, k) { if (m.mats.Glow) m.mats.Glow.emissiveIntensity = k * e.it.glow; }
