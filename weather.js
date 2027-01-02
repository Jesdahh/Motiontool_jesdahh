/* Particles, weather and flying objects for Logo 3D.
   Everything is drawn or modelled here from simple maths (no downloaded models or pictures).
   Particles move in the graphics chip: each one is a small camera-facing square with its own shape, depth,
   focus blur and streak. Flying objects are real 3D models. Every position is a function of p (0..1, the place
   in the loop) with whole cycles, so the last frame meets the first. */
import * as THREE from 'three';
import { mergeGeometries, mergeVertices } from './BufferGeometryUtils.js';
import { detail } from './models3d.js';
import { featherGeo, barbs, starGeo } from './aura.js';

const TAU = Math.PI * 2, clamp = (v, a, b) => Math.min(b, Math.max(a, v)), lerp = (a, b, t) => a + (b - a) * t, fract = x => x - Math.floor(x);
const sstep = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const rnd = seed => { let s = seed >>> 0; return () => { s = (s + 0x6d2b79f5) >>> 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
const strSeed = id => [...id].reduce((h, c) => Math.imul(h ^ c.charCodeAt(0), 16777619) >>> 0, 2166136261);
const cv2 = (w, h = w) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d')]; };

export const PART_GROUPS = [
  ['Weather', [['snow', 'Snowfall'], ['storm', 'Snowstorm'], ['rain', 'Rain'], ['smoke', 'Low Fog']]],
  ['Fire and light', [['sparks', 'Sparks'], ['embers', 'Embers'], ['fireworks', 'Fireworks'], ['meteors', 'Shooting Stars'], ['fireflies', 'Fireflies']]],
  ['Soft and magic', [['dust', 'Dust'], ['bokeh', 'Bokeh Lights'], ['glitter', 'Glitter'], ['magic', 'Magic Swirl'], ['bubbles', 'Bubbles']]],
];
export const FLY_GROUPS = [
  ['Nature', [['butterflies', 'Butterflies'], ['leaves', 'Leaves'], ['petals', 'Petals'], ['feathers', 'Feathers'], ['doves', 'Doves']]],
  ['Party', [['confetti', 'Confetti Rain'], ['streamers', 'Streamers'], ['balloons', 'Balloons'], ['notes', 'Music Notes']]],
  ['Love and money', [['hearts', 'Hearts'], ['stars', 'Stars'], ['coins', 'Gold Coins'], ['money', 'Party Money'], ['diamonds', 'Diamonds']]],
  ['Festivals', [['redpack', 'Red Packets + Gold'], ['rumduol', 'Rumduol Flowers'], ['bats', 'Bats'], ['skylamps', 'Sky Lamps']]],
];
export const FEST_FLY = ['redpack', 'rumduol', 'bats', 'skylamps'];
export const PART_LIST = PART_GROUPS.flatMap(g => g[1]), FLY_LIST = FLY_GROUPS.flatMap(g => g[1]);
export const PART_SET = {size: 1, speed: 1, wind: 0, blur: .6, glow: 1, own: false, color: '#7fd4ff', seed: 0, land: 1};
export const FLY_SET = {mode: 'auto', sizeFx: 'steady', sizeFxAmt: .6, mix: .5, speed: 1, spin: 1, wind: 0, own: false, color: '#ff4f8b', seed: 0};
export const FLY_MODES = [['auto', 'Automatic'], ['fall', 'Fall'], ['rise', 'Rise'], ['orbit', 'Circle the logo'], ['vortex', 'Tornado'], ['burst', 'Burst out'], ['camera', 'Fly to camera'], ['drift', 'Drift sideways'], ['float', 'Float in place']];
export const SIZE_FX = [['steady', 'Steady'], ['beat', 'Pulse on beat'], ['breathe', 'Breathe'], ['pop', 'Pop one by one'], ['grow', 'Grow'], ['shrink', 'Shrink'], ['depth', 'Big in front']];

/* ================================================================ particles */
const HEAD = `
attribute vec4 iA,iB;
uniform float uP,uSpd,uLoop,uWind,uSz,uPx,uFoc,uBlur,uFloor,uTop,uSec,uGlow,uOwn;uniform vec4 uFA[5],uFB[5];uniform vec2 uBox;uniform vec3 uLogo,uCol;
varying vec2 vQ;varying vec4 vC,vS;varying float vB;
const float TAU=6.2831853;
float hs(float n){return fract(sin(n*127.1+3.7)*43758.5453);}
float cyc(float b){float c=b*uSpd;return uLoop>.5?max(1.,floor(c+.5)):max(.05,c);}
vec3 hue(float h){return clamp(abs(mod(h*6.+vec3(0.,4.,2.),6.)-3.)-1.,0.,1.);}
vec3 pick(vec3 c){return mix(c,uCol*max(c.r,max(c.g,c.b)),uOwn);}
`;
/* part(back, ...): back = seconds into the past, used for the tail of a streak */
const K = {
  snow: {n: 1500, soft: '*.42', v: `void part(float back,out vec3 p,out float s,out float a,out float r,out vec3 c){
    float u=fract(iA.y+cyc(1.+floor(iB.x*2.))*uP),big=step(.90,iB.y),dr=iB.x<.5?1.:-1.,g=TAU*(cyc(2.)*uP+iB.z);
    p.y=mix(uTop,uFloor-1.2,u);p.x=(iA.x*2.-1.)*uBox.x+uWind*(u-.5)*3.4+(.10+.16*iB.w)*sin(g)+.06*sin(TAU*(cyc(3.+floor(iB.w*2.))*uP+iB.x)+p.y*2.);
    p.z=mix(-4.2,2.6,pow(iA.z,.8))+.15*cos(g);s=mix(.016+.040*iB.w*iB.w,.062+.075*iB.w*iB.w,big);
    a=smoothstep(0.,.06,u)*smoothstep(1.,.92,u)*(.55+.45*iA.w);r=TAU*(iB.z+dr*cyc(1.)*uP);c=pick(mix(vec3(.72,.84,1.05),vec3(1.15,1.18,1.22),smoothstep(-3.,.8,p.z))*2.1);
    vS=vec4(big,floor(iA.w*3.99),.35+.65*abs(cos(TAU*(cyc(1.)*uP+iB.w))),iB.w);}`,
    f: `float d=length(vQ);float so=mix(exp(-d*d*5.)*smoothstep(1.,.7,d)*1.15,disc(d,vB)*.75,smoothstep(.1,.5,vB));if(vS.x>.5){vec2 q=vQ;q.x/=vS.z;vec2 t=clamp(q*.5+.5,0.,1.);float in1=step(abs(q.x),1.)*step(abs(q.y),1.);t=(t+vec2(mod(vS.y,2.),floor(vS.y*.5)))*.5;float fl=texture2D(uTex,t).a*in1;so=mix(fl,so*.8,smoothstep(.25,.6,vB));}out4(vC.rgb,vC.a*so,1.);`, tex: 'flakes'},
  storm: {n: 2700, streak: .016, v: `void part(float back,out vec3 p,out float s,out float a,out float r,out vec3 c){
    float k=cyc(5.+floor(iB.x*6.)),dir=uWind<0.?-1.:1.,u0=fract(iA.x+k*uP),u=u0-back*k/uSec;
    p.x=dir*mix(-uBox.x-1.4,uBox.x+1.4,u);p.y=(iA.y*2.-1.)*3.2+1.1-u*(1.7+.7*iB.w)+.30*sin(p.x*1.1+TAU*(cyc(2.)*uP+.25*iB.z))+.10*sin(p.x*3.7+iB.z*9.);p.z=mix(-4.2,2.7,pow(iA.z,.85))+.35*sin(p.x*1.1+TAU*iB.z);
    s=.012+.046*iB.w*iB.w*iB.w*iB.w;a=smoothstep(0.,.08,u0)*smoothstep(1.,.92,u0)*(.45+.55*iA.w)*(.55+.45*sin(TAU*(cyc(3.)*uP)+p.x*.8+iB.z));r=0.;c=pick(mix(vec3(.70,.84,1.08),vec3(1.12,1.16,1.22),smoothstep(-3.,.8,p.z))*1.9);vS=vec4(0.);}`,
    f: `out4(vC.rgb,vC.a*cap(vB)*(.55+.45*vQ.y),1.);`},
  gust: {n: 46, noBlur: true, squash: .42, v: `void part(float back,out vec3 p,out float s,out float a,out float r,out vec3 c){
    float u=fract(iA.x+cyc(2.+floor(iB.x*2.))*uP),dir=uWind<0.?-1.:1.;p.x=dir*mix(-uBox.x-2.4,uBox.x+2.4,u);p.y=mix(uFloor-.1,1.9,iA.y*iA.y)-.5*u+.2*sin(TAU*(cyc(2.)*uP+iB.z));p.z=mix(-3.6,2.2,iA.z);
    s=1.6+2.2*iB.w;a=smoothstep(0.,.2,u)*smoothstep(1.,.8,u)*mix(.20,.10,step(0.,p.z))*(.5+.5*iB.y);r=dir*(-.22+.2*sin(TAU*(cyc(1.)*uP+iB.y)));c=pick(vec3(.72,.82,1.));vS=vec4(step(.5,iB.x),0.,0.,0.);}`,
    f: `vec2 t=vQ*.5+.5;t.x=(t.x+vS.x)*.5;out4(vC.rgb,vC.a*texture2D(uTex,t).a,1.);`, tex: 'puff'},
  rain: {n: 1150, streak: .036, v: `void part(float back,out vec3 p,out float s,out float a,out float r,out vec3 c){
    float k=cyc(12.+floor(iB.x*6.)),u0=fract(iA.y+k*uP),u=u0-back*k/uSec;
    p.y=mix(uTop+.4,uFloor,u);p.z=mix(-3.4,2.9,iA.z);p.x=(iA.x*2.-1.)*uBox.x+(uWind*1.6+.22)*(u-.5);
    s=.011+.008*iB.w;a=smoothstep(0.,.05,u0)*(.2+.38*iA.w);r=0.;c=pick(vec3(.72,.85,1.)*1.5);vS=vec4(0.);}`,
    f: `float t=vQ.y*.5+.5,w=exp(-vQ.x*vQ.x*3.);out4(vC.rgb*(.7+.9*t*t),vC.a*w*smoothstep(0.,.75,t)*smoothstep(1.,.93,t),.7);`},
  splash: {n: 320, flat: true, v: `void part(float back,out vec3 p,out float s,out float a,out float r,out vec3 c){
    float k=cyc(12.+floor(iB.x*6.)),t=iA.y+k*uP,u=fract(t),id=mod(floor(t),uLoop>.5?k:997.);float w=clamp(u*1.5,0.,1.);
    p=vec3((hs(id*7.3+iA.x*91.)*2.-1.)*uBox.x*.8,uFloor+.004,mix(-2.6,2.4,hs(id*3.1+iA.z*57.)));s=(.05+.3*iB.w)*(.15+w);a=(1.-w)*(1.-w)*.5;r=0.;c=pick(vec3(.7,.84,1.)*1.3);vS=vec4(w);}`,
    f: `float d=length(vQ),w=mix(.2,.07,vS.x);float g=exp(-pow((d-.84)/w,2.))+.45*exp(-pow((d-.45)/w,2.))*vS.x;out4(vC.rgb,vC.a*g,.6);`},
  drops: {n: 260, soft: '*.25', v: `void part(float back,out vec3 p,out float s,out float a,out float r,out vec3 c){
    float k=cyc(12.+floor(iB.x*6.)),t=iA.y+k*uP,u=fract(t),id=mod(floor(t),uLoop>.5?k:997.);float g=iB.z*TAU,h=.05+.16*iB.w,q=clamp(u*1.7,0.,1.);
    p=vec3((hs(id*7.3+iA.x*91.)*2.-1.)*uBox.x*.8,uFloor,mix(-2.6,2.4,hs(id*3.1+iA.z*57.)))+vec3(cos(g)*q*.13,4.*h*q*(1.-q),sin(g)*q*.13);s=.018;a=smoothstep(1.,.7,q)*.7;r=0.;c=pick(vec3(.8,.9,1.)*1.6);vS=vec4(0.);}`,
    f: `out4(vC.rgb,vC.a*disc(length(vQ),vB),.7);`},
  smoke: {n: 96, noBlur: true, squash: .5, v: `void part(float back,out vec3 p,out float s,out float a,out float r,out vec3 c){
    float ly=step(.60,iA.y),u=fract(iA.x+cyc(1.+ly)*uP),dir=uWind<0.?-1.:1.,fr=step(.62,iA.z);
    p.x=dir*mix(-uBox.x-1.8,uBox.x+1.8,u);p.y=uFloor+mix(.02+.30*iB.y,.30+.95*iB.y*iB.y,ly)+(.07+.16*ly)*sin(TAU*(cyc(2.)*uP+iB.x)+p.x*.6);p.z=mix(mix(-3.6,-uLogo.z*.5-.7,iB.z),uLogo.z*.5+.6+iB.z*1.2,fr);
    s=mix(1.5+1.7*iB.w,.9+1.5*iB.w,ly);a=smoothstep(0.,.16,u)*smoothstep(1.,.84,u)*mix(.17,.085,fr)*mix(1.,.62,ly)*(.6+.4*sin(TAU*(cyc(1.)*uP+iB.z)));r=(.35+.5*ly)*sin(TAU*(cyc(1.)*uP+iB.y));c=pick(mix(vec3(.50,.58,.76),vec3(.80,.86,1.),iB.x));vS=vec4(step(.5,iB.x),0.,0.,0.);}`,
    f: `vec2 t=vQ*.5+.5;t.x=(t.x+vS.x)*.5;float k=texture2D(uTex,t).a;out4(vC.rgb*(.72+.5*(vQ.y*.5+.5)),vC.a*k,1.);`, tex: 'puff'},
  sparks: {n: 760, streak: .05, v: `void part(float back,out vec3 p,out float s,out float a,out float r,out vec3 c){
    float k=cyc(5.),b=floor(iA.w*5.),x=b/5.+iB.w*.07+k*uP,u=fract(x),id=mod(floor(x),uLoop>.5?k:997.)*5.+b,T=uSec/k,lf=.45+1.1*iB.y,t0=u*T,t=max(0.,t0-back);
    float sd=hs(id+.5)<.5?-1.:1.,an=mix(.15,2.99,iA.x);vec3 o=vec3(sd*uLogo.x*(.2+.34*hs(id*1.7)),uLogo.y*(hs(id*2.3)-.55),uLogo.z*.5+.12);
    vec3 v=vec3(cos(an)*1.15+sd*.5,sin(an)*1.25,(iA.y-.35)*1.3)*(1.+2.6*iB.x*iB.x);p=o+v*(1.-exp(-1.7*t))/1.7;p.y-=1.75*t*t;
    if(p.y<uFloor)p.y=uFloor+min(.5,(uFloor-p.y)*.34)*exp(-t);
    float q=t0/lf;s=(.011+.013*iB.z)*(1.-.5*q);a=step(q,1.)*smoothstep(0.,.03,t0)*pow(max(0.,1.-q),.7);r=0.;
    c=pick(mix(vec3(5.,4.,2.6),vec3(3.6,1.15,.16),smoothstep(.05,.7,q)))*uGlow;vS=vec4(0.);}`,
    f: `float t=vQ.y*.5+.5,w=exp(-vQ.x*vQ.x*4.);out4(vC.rgb,vC.a*w*smoothstep(0.,.9,t)*smoothstep(1.,.96,t),.35);`},
  embers: {n: 620, soft: '*.5', v: `void part(float back,out vec3 p,out float s,out float a,out float r,out vec3 c){
    float u=fract(iA.y+cyc(1.+floor(iB.x*4.))*uP),w=TAU*(cyc(2.)*uP+iB.z);
    p.y=mix(uFloor-.1,uTop*1.02,pow(u,.8));p.x=(iA.x*2.-1.)*(uLogo.x*.62+.6)*(.8+.7*u)+uWind*u*2.+(.10+.34*u)*sin(w+u*8.)+.09*sin(2.*w+u*19.)+.03*sin(3.*w+u*41.);p.z=(iA.z*2.-1.)*1.8+(.1+.3*u)*cos(w+u*6.);
    float big=step(.93,iB.y),fk=.5+.5*sin(TAU*(cyc(9.+floor(iB.w*13.))*uP+iB.x));s=mix(.030+.052*iB.w*iB.w,.12,big)*(1.-.5*u);a=smoothstep(0.,.05,u)*pow(1.-u,.7)*(.35+.65*fk);r=TAU*(iB.z+cyc(2.+floor(iB.x*3.))*uP);
    float ht=clamp(u*1.25+iA.w*.35-.05,0.,1.);c=pick(mix(vec3(6.,3.4,1.1),mix(vec3(4.6,1.25,.16),vec3(1.9,.20,.03),smoothstep(.45,1.,ht)),smoothstep(0.,.4,ht)))*uGlow;vS=vec4(iB.w,iA.w,0.,0.);}`,
    f: `vec2 q=vQ;q.y*=1.5+1.6*vS.y;q.x+=.25*sin(q.y*3.+vS.x*20.);float d=length(q),e=length(vQ);float g=mix(exp(-d*d*26.)*1.25+.085*exp(-e*e*5.)*smoothstep(1.,.5,e),disc(e,1.)*.45,smoothstep(.25,.8,vB));out4(vC.rgb,vC.a*g,.3);`},
  fireworks: {n: 3800, streak: .11, noBlur: true, v: `void part(float back,out vec3 p,out float s,out float a,out float r,out vec3 c){
    float ng=floor(iA.w*4.999);int b=int(ng);vec4 A=uFA[b],B=uFB[b];vec3 o=A.xyz;float up=.70,t0=B.w-iB.w*.05,t=max(0.,t0-back),ty=B.y;vec3 hc=mix(vec3(1.),hue(A.w),.80),c2=mix(vec3(1.),hue(fract(A.w+B.z)),.80);
    if(t0<0.){a=0.;p=vec3(0.,0.,9.);s=0.;r=0.;c=vec3(0.);vS=vec4(0.);return;}
    if(iB.z<.05){float q=clamp(t/up,0.,1.);p=vec3(o.x+.05*sin(q*20.+iB.x*6.)*(1.-q)+(iA.x-.5)*.04,mix(uFloor-.4,o.y,1.-(1.-q)*(1.-q))-iB.x*.35*(1.-q),o.z);s=.016;a=step(t0,up)*smoothstep(0.,.1,t0)*.8*iB.y;c=pick(vec3(3.4,2.4,1.2))*uGlow;}
    else{float e=max(0.,t0-up),e1=max(0.,t-up),vv=1.45+.65*B.x,lf=1.25+.6*iB.x,dr=2.1,gv=.33;vec3 v;float ph=acos(clamp(2.*iA.x-1.,-1.,1.)),th=TAU*iA.y,in1=step(iB.x,.34);
      v=vec3(sin(ph)*cos(th),cos(ph),sin(ph)*sin(th))*(.95+.08*iB.y);                                  /* a round one with a heart of another colour */
      if(ty<.5)v*=mix(1.,.45,in1);
      else if(ty<1.5){v*=.92;lf=1.9+.9*iB.x;dr=1.7;gv=.62;hc=mix(vec3(1.,.72,.30),vec3(1.,.86,.55),iB.y);c2=hc;}   /* golden willow */
      else if(ty<2.5){if(in1<.5){v=vec3(cos(th),.32*sin(th),sin(th))*1.12;v.xy=mat2(.92,.39,-.39,.92)*v.xy;}else v*=.42;}   /* a ring round a ball */
      else{float pt=5.,an=th,sg=TAU/pt,m=abs(mod(an,sg)-sg*.5)/(sg*.5),R=mix(.42,1.12,m);v=vec3(sin(an)*R,cos(an)*R,.10*(iA.x-.5))*(in1>.5?.55:1.);}   /* a star */
      v*=vv;p=o+v*(1.-exp(-dr*e1))/dr;p.y-=gv*e1*e1;float q=e/lf;
      s=(.0125+.007*iB.y)*(1.-.35*q);a=step(1e-4,e)*step(q,1.)*pow(max(0.,1.-q),.7)*mix(1.,.25+.75*step(.5,fract(sin(floor(e*24.)+iB.w*91.)*417.)),smoothstep(.40,.65,q));
      c=pick(mix(vec3(6.),mix(hc,c2,in1)*mix(5.2,3.2,q),smoothstep(0.,.10,q)))*uGlow;}
    r=0.;vS=vec4(0.);}`,
    f: `float t=vQ.y*.5+.5;out4(vC.rgb*(.55+.9*smoothstep(.6,1.,t)),vC.a*exp(-vQ.x*vQ.x*4.)*pow(t,1.3)*smoothstep(1.,.95,t),.3);`},
  meteors: {n: 58, streak: .50, noBlur: true, v: `void part(float back,out vec3 p,out float s,out float a,out float r,out vec3 c){
    float k=cyc(2.),x=iA.y+k*uP,u=fract(x),id=mod(floor(x),uLoop>.5?k:997.),T=uSec/k,lf=1.0+.7*iB.x,t0=u*T,t=max(0.,t0-back*smoothstep(0.,.45,t0)),big=step(.72,iB.w);float z=mix(-3.8,-1.1,hs(id*2.1+iA.z*31.));
    vec3 o=vec3((hs(id*3.7+iA.x*77.)*1.75-.45)*uBox.x,uBox.y*(.35+1.15*hs(id*5.3+iB.y*13.)),z);p=o+vec3(-1.,-.44-.10*iB.z,.12)*t*(1.9+1.3*iB.w);float q=t0/lf;
    s=mix(.075,.19,big)*(.8+.4*iB.y);a=step(q,1.)*smoothstep(0.,.18,q)*smoothstep(1.,.62,q)*mix(.75,1.,big);r=0.;c=pick(mix(vec3(1.5,2.3,4.4),vec3(2.6,2.2,3.8),iB.z))*uGlow;vS=vec4(big);}`,
    f: `float t=vQ.y*.5+.5,L=vS.w,w=mix(.07,.24,t*t*t);float b=exp(-pow(vQ.x/w,2.)*2.)*(.10*t+.9*pow(t,3.2));vec2 h=vec2(vQ.x,(1.-t)*L*2.-1.);float d2=dot(h,h),hd=exp(-d2*16.),gl=.16*exp(-d2*3.2)*smoothstep(1.,.5,abs(h.x)),fl=.55*exp(-abs(h.y)*22.)*pow(max(0.,1.-abs(h.x)),2.);out4(mix(vC.rgb*mix(.7,1.2,t),vec3(6.),clamp(hd+fl*.6,0.,1.)),vC.a*clamp(b*smoothstep(1.,.985,t)+hd+gl+fl,0.,1.),.35);`},
  fireflies: {n: 74, trail: 18, soft: '*.25', v: `void part(float back,out vec3 p,out float s,out float a,out float r,out vec3 c){
    float l=iB.w,ph=uP-l*.16/uSec,dr=iB.y<.5?1.:-1.,m=cyc(1.),w=TAU*(m*ph+iA.x),h1=TAU*iB.x,h2=TAU*iB.z,sd=iA.x<.5?-1.:1.;
    float X=mix(uLogo.x*.18,uBox.x*.92,iA.w);p=vec3(sd*X+.42*sin(TAU*cyc(1.)*ph*dr+h1)+.16*sin(TAU*cyc(3.)*ph+h2)+.05*sin(TAU*cyc(7.)*ph+h1),(iA.z*2.-1.)*uBox.y*.92+.30*sin(TAU*cyc(2.)*ph+h2)+.09*sin(TAU*cyc(5.)*ph+h1),mix(-2.2,1.9,iA.y)+.35*cos(TAU*cyc(1.)*ph+h2));
    float k=1.-smoothstep(.0,.32,abs(p.x)-uLogo.x*.5);k*=1.-smoothstep(0.,.3,abs(p.y)-uLogo.y*.5);float zl=uLogo.z*.5+.3;p.z=mix(p.z,(p.z<0.?-1.:1.)*max(abs(p.z),zl),k);
    float bl=pow(.5+.5*sin(TAU*(cyc(2.+floor(iB.z*4.))*uP+iB.y)),2.2);float hd=step(l,.001);s=mix(.030*(1.-.7*l),.19,hd);a=bl*mix(.16*(1.-l)*(1.-l),1.,hd);r=0.;c=pick(mix(vec3(2.4,3.6,.55),vec3(4.2,2.9,.55),iA.w))*uGlow;vS=vec4(1.-hd,0.,0.,0.);}`,
    f: `float d=length(vQ);float g=mix(exp(-d*d*150.)*1.3+.20*exp(-d*d*20.)+.04*pow(max(0.,1.-d),2.),exp(-d*d*6.)*smoothstep(1.,.7,d),vS.x);out4(mix(vC.rgb,vec3(5.,5.,3.4),exp(-d*d*260.)*(1.-vS.x)),vC.a*g,.3);`},
  dust: {n: 1700, soft: '*.32', v: `void part(float back,out vec3 p,out float s,out float a,out float r,out vec3 c){
    float m=cyc(1.+floor(iA.w*2.)),w=TAU*(m*uP+iB.z);p=vec3((iA.x*2.-1.)*uBox.x,(iA.y*2.-1.)*2.5,mix(-3.4,3.,iA.z))+vec3(.40*sin(w)+uWind*.4*sin(w)+.08*sin(3.*w+iB.x*6.),.26*cos(w+iB.x*3.)+.06*sin(4.*w),.25*sin(w+1.7));
    float tw=pow(.5+.5*sin(TAU*(cyc(2.+floor(iB.y*5.))*uP+iB.x)),3.);s=.010+.022*iB.w*iB.w*iB.w;a=(.20+.95*tw)*(.35+.65*iB.y);r=0.;c=pick(mix(vec3(2.7,1.9,.95),vec3(2.5,2.3,2.0),iB.x))*uGlow;vS=vec4(0.);
    /* it is brighter where a slanting beam of light falls */ float bm=exp(-pow((p.x*.80+p.y*.60-.35*uLogo.x*sin(TAU*cyc(1.)*uP))/(.55+.25*uLogo.x),2.));a=min(1.,a*(.45+1.1*bm));}`,
    f: `out4(vC.rgb,vC.a*disc(length(vQ),vB),.4);`},
  bokeh: {n: 64, noBlur: true, v: `void part(float back,out vec3 p,out float s,out float a,out float r,out vec3 c){
    float m=cyc(1.),w=TAU*(m*uP+iB.z),fr=step(.84,iA.z);p=vec3((iA.x*2.-1.)*uBox.x*1.25,(iA.y*2.-1.)*2.9,mix(-1.6-2.4*iB.y,.9+1.2*iB.y,fr));
    if(fr>.5)p.x=sign(p.x)*(uLogo.x*.5+.5+abs(p.x)*.5);p+=vec3(.45*sin(w),.3*cos(w+iB.x*4.),0.);
    float pu=.5+.5*sin(TAU*(cyc(1.+floor(iB.x*3.))*uP+iB.y));s=(.2+.62*iB.w*iB.w)*(.92+.16*pu);a=(.1+.26*iA.w)*(.35+.65*pu);r=iB.z;
    float h=iB.x;c=pick(h<.34?vec3(1.9,1.15,.45):h<.6?vec3(1.8,.5,.95):h<.82?vec3(.5,.85,1.9):vec3(1.25,.6,1.9))*uGlow;vS=vec4(iB.y,0.,0.,0.);}`,
    f: `float an=atan(vQ.y,vQ.x),hx=cos(.5236)/cos(mod(an+TAU,1.0472)-.5236);float d=length(vQ)/mix(1.,hx,.55)*1.02,e=1.-smoothstep(.93,1.,d),rm=smoothstep(.55,.95,d);out4(vC.rgb*(.62+.75*rm)+vec3(.3,-.05,-.12)*rm*vQ.x,vC.a*e,.35);`},
  glitter: {n: 900, v: `void part(float back,out vec3 p,out float s,out float a,out float r,out vec3 c){
    float u=fract(iA.y+cyc(1.)*uP);p=vec3((iA.x*2.-1.)*uBox.x*.95+uWind*(u-.5)*2.+.12*sin(TAU*(cyc(2.)*uP+iB.x)),mix(uTop,uFloor-.8,u),mix(-2.6,2.2,iA.z));
    float f=pow(max(0.,sin(TAU*(cyc(4.+floor(iB.y*7.))*uP+iB.z))),26.);s=.022+f*(.05+.3*iB.w*iB.w*iB.w);a=smoothstep(0.,.08,u)*smoothstep(1.,.9,u)*(.12+f);r=.25*sin(iB.x*6.);
    c=pick(iA.w<.5?vec3(2.8,2.1,1.05):iA.w<.8?vec3(2.4,2.4,2.6):vec3(2.7,1.5,2.2))*uGlow;vS=vec4(f,0.,0.,0.);}`,
    f: `vec2 q=abs(vQ);float d=length(vQ);float st=exp(-q.x*30.)*exp(-q.y*4.2)+exp(-q.y*30.)*exp(-q.x*4.2)+exp(-d*d*46.);st*=smoothstep(1.,.7,d);out4(vC.rgb,vC.a*mix(disc(d,vB),clamp(st,0.,1.),smoothstep(.05,.3,vS.x)*(1.-smoothstep(.3,.7,vB))),.3);`},
  magic: {n: 2000, soft: '*.45', v: `void part(float back,out vec3 p,out float s,out float a,out float r,out vec3 c){
    float g=floor(iA.w*3.),l=pow(iB.w,1.35),th=TAU*(cyc(1.)*uP+g/3.-l*.46),R=uLogo.x*.5+.42+.1*sin(th*3.+g);
    vec3 b=vec3(cos(th)*R,(uLogo.y*.5+.32)*sin(th*2.+g*2.1)*.85,sin(th)*max(.75,R*.55));vec3 j=vec3(iA.x,iA.y,iA.z)*2.-1.;j*=pow(length(j)+.001,.8);
    p=b+j*(.035+.42*l)+vec3(0.,-.28*l*l,0.);float tw=.45+.55*sin(TAU*(cyc(8.+floor(iB.x*8.))*uP+iB.y));float hd=step(iB.w,.012);
    s=mix(.022+.05*iB.z*iB.z*(1.-.5*l),.17,hd);a=mix(pow(1.-l,1.25)*tw*.95,.8,hd);r=0.;
    vec3 c0=g<.5?vec3(3.2,2.1,.8):g<1.5?vec3(1.3,1.7,3.6):vec3(3.2,1.1,2.8);c=pick(mix(mix(vec3(3.),c0,.45),c0,smoothstep(0.,.13,l)))*uGlow;vS=vec4(hd,0.,0.,0.);}`,
    f: `float d=length(vQ);float g=mix(exp(-d*d*9.)+.0,exp(-d*d*60.)+.13*exp(-d*d*5.),vS.x)*smoothstep(1.,.75,d);out4(vC.rgb,vC.a*mix(g,disc(d,1.)*.7,smoothstep(.3,.8,vB)*(1.-vS.x)),.3);`},
  bubbles: {n: 78, v: `void part(float back,out vec3 p,out float s,out float a,out float r,out vec3 c){
    float u=fract(iA.y+cyc(1.+floor(iB.x*2.))*uP),w=TAU*(cyc(2.)*uP+iB.z);p.y=mix(uFloor-.7,uTop,u);p.x=(iA.x*2.-1.)*uBox.x*.92+uWind*(u-.5)*2.+.16*sin(w)+.05*sin(3.*w);p.z=mix(-2.8,2.2,iA.z)+.12*cos(w);
    float po=smoothstep(.955,1.,u);s=(.07+.42*iB.w*iB.w*iB.w)*(1.+po*.35);a=smoothstep(0.,.05,u)*(1.-po);r=.12*sin(w);c=pick(vec3(1.));vS=vec4(iB.y,.035*sin(TAU*(cyc(6.)*uP+iB.x)),uP,po);}`,
    f: `vec2 q=vQ*vec2(1.+vS.y,1.-vS.y)*1.04;float d=length(q);if(d>1.)discard;float z=sqrt(max(0.,1.-d*d)),fr=pow(1.-z,1.7);vec2 dn=d>.001?q/d:vec2(0.);
      float th=vS.x+q.y*.42+.16*sin(q.x*3.2+vS.x*9.+TAU2*vS.z)+fr*.95;vec3 ir=.55+.45*cos(TAU2*(th+vec3(0.,.33,.67)));ir=mix(ir,vec3(1.),.22);
      vec2 h=q-vec2(-.4,.46);h=mat2(.75,-.66,.66,.75)*h;float w1=smoothstep(.17,.1,abs(h.x))*smoothstep(.12,.06,abs(h.y))*(1.-.75*smoothstep(.02,.0,abs(h.x))),w2=.5*exp(-dot(q-vec2(.44,-.5),q-vec2(.44,-.5))*70.);
      float arc=smoothstep(.8,.88,d)*smoothstep(.985,.93,d)*(smoothstep(.45,1.,dot(dn,vec2(-.62,.78)))+.6*smoothstep(.6,1.,dot(dn,vec2(.6,-.8))));
      float e=smoothstep(1.,.965,d),hi=clamp(w1*.9+w2+arc*.85,0.,1.);vec3 tint=mix(vec3(1.),vC.rgb,.6);
      vec3 c=ir*tint*(.16+fr*1.15)+vec3(1.25)*hi;float a=clamp(.05+fr*.62+hi*.8,0.,1.)*e;if(vB>.35){float m=smoothstep(.35,.7,vB);a=mix(a,(.12+.45*smoothstep(.6,.95,d))*e,m);c=mix(c,ir*tint*.8,m);}
      if(uLite>0.){float r2=(fr*.75+arc*.2)*uLite;c=mix(c,ir*ir*.55*(fr*1.3)+vec3(1.)*hi,uLite);a=clamp(a+r2*.35,0.,1.);}gl_FragColor=vec4(c*e*vC.a*mix(1.,.9,vB),a*vC.a);`},
};
const FRAG = `uniform sampler2D uTex;uniform float uGlow,uLite,uWhite;varying vec2 vQ;varying vec4 vC,vS;varying float vB;const float TAU2=6.2831853,TAU=6.2831853;
float disc(float d,float b){return mix(exp(-d*d*3.4)*smoothstep(1.,.75,d),smoothstep(1.,.8,d)*(.72+.28*smoothstep(.4,.92,d)),smoothstep(.12,.6,b));}
float cap(float b){float L=vS.w,e=vQ.y*L,y=max(0.,abs(e)-(L-1.));return exp(-(vQ.x*vQ.x+y*y)*mix(3.2,2.2,b))*smoothstep(1.,.7,length(vec2(vQ.x,y)));}
void out4(vec3 c,float a,float cov){if(a<.0025)discard;if(uLite>0.){float m=max(c.r,max(c.g,c.b));vec3 k=c/max(m,.001);k=k*k*mix(.92,.62,uWhite)*mix(vec3(1.),vec3(.66,.8,1.),uWhite);c=mix(c,k,uLite);cov=mix(cov,1.,uLite);a=mix(a,min(1.,a*1.5),uLite);}gl_FragColor=vec4(c*a,a*cov);}
`;
const main = d => `void main(){vec3 p,c;float s,a,r;part(0.,p,s,a,r,c);vec4 mv=viewMatrix*vec4(p,1.);float d=max(.05,-mv.z);s*=uSz;vec2 q=position.xy;vQ=q*2.;vB=0.;${d.squash ? `q.y*=${d.squash};` : ''}
  ${d.noBlur ? '' : `float coc=min(.55,abs(d-uFoc)/uFoc*.2*uBlur${d.streak ? '*.3' : d.soft || ''});coc=max(0.,coc-.012);float s2=s+coc;a*=pow(s/s2,1.3);vB=coc/s2;s=s2;`}
  a*=smoothstep(.5,1.6,d);${d.flat ? '' : `float px=s*uPx/d;if(px<1.7){a*=max(.12,px*px/2.89);s*=1.7/px;}`}vC=vec4(c,a);
  ${d.flat ? 'mv=viewMatrix*vec4(p+vec3(q.x,0.,q.y)*s,1.);' :
    d.streak ? `vec4 vs=vS;vec3 p1,c1;float s1,a1,r1;part(${d.streak.toFixed(4)},p1,s1,a1,r1,c1);vS=vs;vec4 m1=viewMatrix*vec4(p1,1.);vec2 v=mv.xy-m1.xy;float L=length(v);vec2 di=L>1e-5?v/L:vec2(0.,1.);
      vS.w=max(1.,(L+s)/s);float t=q.y+.5;mv=mix(m1,mv,t);mv.xy+=vec2(-di.y,di.x)*q.x*s+di*q.y*s;` :
      'float k=sin(r),o=cos(r);mv.xy+=mat2(o,k,-k,o)*q*s;'}
  if(a<.002)mv=vec4(0.,0.,9.,1.);gl_Position=projectionMatrix*mv;}`;

const TEX = {};
function texFor(kind) {
  if (TEX[kind]) return TEX[kind];
  let c, x;
  if (kind === 'flakes') {
    [c, x] = cv2(1024); x.strokeStyle = '#fff'; x.fillStyle = '#fff'; x.lineCap = 'round';
    for (let f = 0; f < 4; f++) {
      const r = rnd(f * 91 + 17), br = Array.from({length: 4 + f % 2}, (_, i) => ({at: .2 + i * .17 + r() * .05, l: (.2 + r() * .26) * (1 - i * .12), a: .85 + r() * .3}));
      x.save(); x.translate(256 + f % 2 * 512, 256 + (f >> 1) * 512); x.shadowColor = '#fff'; x.shadowBlur = 9;
      for (let k = 0; k < 6; k++) { x.save(); x.rotate(k * Math.PI / 3); x.lineWidth = 10; x.beginPath(); x.moveTo(0, 0); x.lineTo(0, -214); x.stroke();
        for (const b of br) for (const s of [-1, 1]) { x.lineWidth = 7; x.beginPath(); x.moveTo(0, -214 * b.at); x.lineTo(s * Math.sin(b.a) * b.l * 214, -214 * b.at - Math.cos(b.a) * b.l * 214); x.stroke(); }
        if (f > 1) { x.beginPath(); x.arc(0, -214, 13, 0, TAU); x.fill(); } x.restore(); }
      x.lineWidth = 11; x.beginPath(); for (let k = 0; k < 6; k++) { const a = k * Math.PI / 3 + (f % 2 ? 0 : Math.PI / 6), R = 52 + f * 8; k ? x.lineTo(Math.cos(a) * R, Math.sin(a) * R) : x.moveTo(Math.cos(a) * R, Math.sin(a) * R); } x.closePath(); x.stroke(); x.restore();
    }
  } else if (kind === 'puff') {   /* two soft cloud shapes from layered noise */
    const N = 256; [c, x] = cv2(N * 2, N); const im = x.createImageData(N * 2, N), r = rnd(77), G = Array.from({length: 4096}, () => r());
    const vn = (u, v, o) => { const i = Math.floor(u), j = Math.floor(v), a = u - i, b = v - j, s = a * a * (3 - 2 * a), t = b * b * (3 - 2 * b), g = (p, q) => G[((p & 63) + (q & 63) * 64 + o * 977) & 4095]; return lerp(lerp(g(i, j), g(i + 1, j), s), lerp(g(i, j + 1), g(i + 1, j + 1), s), t); };
    for (let k = 0; k < 2; k++) for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
      const u = i / N, v = j / N, d = Math.hypot(u - .5, v - .5) * 2; let n = 0, A = .5; for (let o = 0; o < 5; o++) { n += A * vn(u * 3 * 2 ** o + k * 9, v * 3 * 2 ** o + k * 5, o + 1); A *= .5; }
      const a = clamp((n * 1.35 - .12) * Math.pow(clamp(1 - d, 0, 1), .85) * 1.7, 0, 1), q = (j * N * 2 + i + k * N) * 4; im.data[q] = im.data[q + 1] = im.data[q + 2] = 255; im.data[q + 3] = a * a * (3 - 2 * a) * 255; }
    x.putImageData(im, 0, 0);
  }
  const t = new THREE.CanvasTexture(c); t.anisotropy = 4; return TEX[kind] = t;
}

/* env: {D, loop, W, H, Dp, aspect, floor, dist, px, set} */
export function buildParts(id, amt, set) {
  const ids = id === 'rain' ? ['rain', 'splash', 'drops'] : id === 'storm' ? ['storm', 'gust'] : [id], group = new THREE.Group(), U = [];
  const FW = {A: Array.from({length: 5}, () => new THREE.Vector4()), B: Array.from({length: 5}, () => new THREE.Vector4())}, hv = (n, k) => rnd(strSeed('fw') + (set.seed | 0) * 97 + n * 1013 + k * 31)(), LP = new THREE.Vector3(), LC = new THREE.Color(), own = new THREE.Color();
  for (const kid of ids) {
    const d = K[kid]; if (!d) continue;
    const m = Math.max(3, Math.round(d.n * (.3 + amt * 1.05))), tr = d.trail || 1, n = m * tr, r = rnd(strSeed(kid === 'drops' ? 'splash' : kid) + (set.seed | 0) * 7919), A = new Float32Array(n * 4), B = new Float32Array(n * 4);
    for (let i = 0; i < m; i++) { const s = Array.from({length: 8}, () => r()); for (let k = 0; k < tr; k++) { const q = (i * tr + k) * 4; for (let j = 0; j < 4; j++) { A[q + j] = s[j]; B[q + j] = s[4 + j]; } if (d.trail) B[q + 3] = k / tr; } }
    const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-.5, -.5, 0, .5, -.5, 0, .5, .5, 0, -.5, .5, 0]), 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
    g.setAttribute('iA', new THREE.InstancedBufferAttribute(A, 4)); g.setAttribute('iB', new THREE.InstancedBufferAttribute(B, 4)); g.instanceCount = n;
    const u = {uP: {value: 0}, uSpd: {value: 1}, uLoop: {value: 1}, uWind: {value: 0}, uSz: {value: 1}, uPx: {value: 1000}, uFoc: {value: 7}, uBlur: {value: .6}, uFloor: {value: -1.4}, uTop: {value: 3}, uSec: {value: 10}, uGlow: {value: 1}, uOwn: {value: 0}, uLite: {value: 0}, uWhite: {value: ['snow', 'storm', 'gust', 'rain', 'splash', 'drops', 'smoke', 'meteors'].includes(kid) ? 1 : 0},
      uBox: {value: new THREE.Vector2(3, 3)}, uLogo: {value: new THREE.Vector3(2, 1, .3)}, uCol: {value: new THREE.Color()}, uFA: {value: FW.A}, uFB: {value: FW.B}, uTex: {value: d.tex ? texFor(d.tex) : null}};
    const mat = new THREE.ShaderMaterial({uniforms: u, vertexShader: HEAD + d.v + main(d), fragmentShader: FRAG + `void main(){${d.f}}`, transparent: true, depthWrite: false, side: THREE.DoubleSide,
      blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneMinusSrcAlphaFactor, premultipliedAlpha: true});
    const mesh = new THREE.Mesh(g, mat); mesh.frustumCulled = false; mesh.renderOrder = ['smoke', 'gust', 'bokeh'].includes(kid) ? 3 : 4; group.add(mesh); U.push(u);
  }
  const cy = (b, e) => { const c = b * e.set.speed * e.D / 10; return e.loop ? Math.max(1, Math.floor(c + .5)) : Math.max(.05, c); };
  /* the light these things throw on the logo */
  const light = (p, e, hit, half, wide) => {
    const s = e.set, tint = (r, g, b) => (s.own ? LC.copy(own.set(s.color)) : LC.setRGB(r, g, b)), k0 = Math.min(1.4, .5 + amt) * s.glow;
    if (id === 'embers') for (let i = 0; i < 3; i++) hit.light(LP.set((i - 1) * e.W * .36, -e.H * .5 - .10, e.Dp * .5 + .18), tint(1, .30, .05).clone(), .42, k0 * (.55 + .22 * Math.sin(TAU * (cy(7 + i * 2, e) * p + i * .3)) + .16 * Math.sin(TAU * (cy(17 + i, e) * p))));
    else if (id === 'sparks') { const k = cy(5, e), T = e.D / k; for (let b = 0; b < 5; b++) { const u = fract(b / 5 + k * p) * T; hit.light(LP.set((b % 2 ? 1 : -1) * e.W * .36, 0, e.Dp * .5 + .25), tint(1, .55, .2).clone(), .40, k0 * 1.3 * Math.exp(-u * 4)); } }
    else if (id === 'fireworks') for (let b = 0; b < 5; b++) { const A = FW.A[b], B = FW.B[b], t = B.w - .72; if (t > 0) hit.light(LP.set(A.x, Math.max(A.y * .7, e.H * .5 + .25), e.Dp * .5 + .35), (s.own ? own.set(s.color).clone() : new THREE.Color().setHSL(B.y === 1 ? .1 : A.w, .8, .55)), .75, k0 * 1.5 * Math.exp(-t * 2.4) * Math.min(1, t * 20)); }
    else if (id === 'fireflies') for (let i = 0; i < 2; i++) hit.light(LP.set(Math.sin(TAU * (cy(1, e) * p + i * .5)) * e.W * .5, Math.sin(TAU * (cy(2, e) * p + i * .37)) * e.H * .4, e.Dp * .5 + .25), tint(.85, .9, .18).clone(), .30, .42 * k0);
    else if (id === 'magic') for (let g = 0; g < 3; g++) { const th = TAU * (cy(1, e) * p + g / 3), z = Math.sin(th); if (z > -.2) hit.light(LP.set(Math.cos(th) * (e.W * .5 + .42), (e.H * .5 + .32) * Math.sin(th * 2 + g * 2.1) * .85, Math.max(.2, z * .75)), (g === 0 ? tint(1, .65, .25) : g === 1 ? tint(.4, .52, 1) : tint(1, .34, .87)).clone(), .42, k0 * .9 * sstep(-.2, .5, z)); }
  };
  return {id, group, wet: {snow: [1, 0], storm: [1.15, 0], rain: [0, 1]}[id] ? {snow: [1, 0], storm: [1.15, 0], rain: [0, 1]}[id].map(q => q * (.35 + .65 * amt)) : null, update(p, e, hit) {
    const s = e.set, half = e.dist * Math.tan(.279), wide = half * Math.max(1, e.aspect);
    if (id === 'fireworks') { const k = cy(2, e), T = e.D / k; for (let b = 0; b < 5; b++) { const x = b / 5 + k * p + 1e-9, n = Math.floor(x) % (e.loop ? k : 997) * 5 + b, sd = b % 2 ? 1 : -1, z = -1.2 - 1.3 * hv(n, 3), dp = (e.dist - z) / e.dist; FW.A[b].set(half * Math.max(.6, e.aspect) * dp * (b === 4 ? (hv(n, 1) - .5) * .5 : sd * (.28 + .52 * hv(n, 1))), half * dp * (.30 + .46 * hv(n, 2)), z, hv(n, 4)); FW.B[b].set(hv(n, 5), Math.min(3, Math.floor(hv(n, 6) * 4.4) % 4), .3 + .4 * hv(n, 7), fract(x) * T); } }
    if (hit) light(p, e, hit, half, wide);
    for (const u of U) { u.uP.value = p; u.uSpd.value = s.speed * e.D / 10; u.uLoop.value = e.loop ? 1 : 0; u.uWind.value = s.wind; u.uSz.value = s.size; u.uPx.value = e.px; u.uFoc.value = e.dist; u.uBlur.value = s.blur; u.uFloor.value = e.floor; u.uTop.value = Math.max(2.6, half * 1.35);
      u.uSec.value = e.D; u.uGlow.value = s.glow; u.uLite.value = e.lite || 0; u.uOwn.value = s.own ? 1 : 0; u.uCol.value.set(s.color); u.uBox.value.set(wide * 1.3 + .3, half); u.uLogo.value.set(e.W, e.H, e.Dp); }
  }, dispose() { group.children.forEach(m => { m.geometry.dispose(); m.material.dispose(); }); }};
}

/* ================================================================ flying objects: models */
const V = THREE.Vector3, geo = (pos, idx, uv) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); if (uv) g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); if (idx) g.setIndex(idx); g.computeVertexNormals(); return g; };
const bare = g => { const o = g.index ? g.toNonIndexed() : g.clone(); for (const k of Object.keys(o.attributes)) if (!['position', 'normal', 'color'].includes(k)) o.deleteAttribute(k); return o; };
const tint = (g, col) => { const o = bare(g), c = new THREE.Color(col), n = o.attributes.position.count, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) c.toArray(a, i * 3); o.setAttribute('color', new THREE.BufferAttribute(a, 3)); return o; };
const join = l => { const g = mergeGeometries(l.map(bare)); l.forEach(q => q.dispose()); return g; };
const put = (g, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, sx = 1, sy = sx, sz = sx) => g.applyMatrix4(new THREE.Matrix4().compose(new V(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), new V(sx, sy, sz)));
/* a puffy balloon-like solid from an outline seen from its middle */
function puff(out, thick, e = 2, rings = 9, flat = false) {
  const n = out.length, pos = [0, 0, thick], idx = [], ring = [];
  for (let k = 1; k <= rings; k++) { const t = flat ? k / rings : Math.sin(k / rings * Math.PI / 2), z = flat ? thick * (1 - t) : thick * Math.pow(Math.max(0, 1 - Math.pow(t, e)), 1 / e); ring.push(pos.length / 3); for (const [x, y] of out) pos.push(x * t, y * t, z); }
  const back = pos.length / 3; pos.push(0, 0, -thick); const rb = [];
  for (let k = 1; k < rings; k++) { rb.push(pos.length / 3); const o = ring[k - 1]; for (let i = 0; i < n; i++) pos.push(pos[(o + i) * 3], pos[(o + i) * 3 + 1], -pos[(o + i) * 3 + 2]); } rb.push(ring[rings - 1]);
  for (let i = 0; i < n; i++) { const j = (i + 1) % n; idx.push(0, ring[0] + i, ring[0] + j, back, rb[0] + j, rb[0] + i); for (let k = 0; k < rings - 1; k++) { const a = ring[k], b = ring[k + 1], c = rb[k], d = rb[k + 1]; idx.push(a + i, b + i, b + j, a + i, b + j, a + j, c + i, d + j, d + i, c + i, c + j, d + j); } }
  let g = geo(pos, idx); if (flat) { g = g.toNonIndexed(); g.computeVertexNormals(); } return g;
}
const heartOut = () => Array.from({length: 56}, (_, i) => { const t = -i / 56 * TAU, s = Math.sin(t); return [s * s * s * .5, (13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t)) / 32 + .06]; });
const starOut = (r1 = .23, soft = .16) => { const P = Array.from({length: 10}, (_, i) => { const r = i % 2 ? r1 : .52, a = Math.PI / 2 + i * Math.PI / 5; return [Math.cos(a) * r, Math.sin(a) * r]; }), o = [];
  P.forEach((p, i) => { const a = P[(i + 9) % 10], b = P[(i + 1) % 10], k = i % 2 ? soft * .6 : soft; for (let q = 0; q <= 4; q++) { const t = q / 4, x0 = lerp(p[0], a[0], k), y0 = lerp(p[1], a[1], k), x1 = lerp(p[0], b[0], k), y1 = lerp(p[1], b[1], k); o.push([(1 - t) ** 2 * x0 + 2 * t * (1 - t) * p[0] + t * t * x1, (1 - t) ** 2 * y0 + 2 * t * (1 - t) * p[1] + t * t * y1]); } }); return o; };
/* a sheet bent by f(u, v) -> [x, y, z] with u, v from 0 to 1 */
function sheet(nu, nv, f) { const p = [], t = [], ix = []; for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { p.push(...f(i / nu, j / nv)); t.push(i / nu, j / nv); } for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = j * (nu + 1) + i, b = a + nu + 1; ix.push(a, a + 1, b + 1, a, b + 1, b); } return geo(p, ix, t); }
const pic = c => { const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; };
const shades = (hex, n = 5) => { const h = {}; new THREE.Color(hex).getHSL(h, THREE.SRGBColorSpace); return Array.from({length: n}, (_, i) => '#' + new THREE.Color().setHSL(fract(h.h + (i - n / 2) * .012), h.s, clamp(h.l + (i - (n - 1) / 2) * .085, .12, .92), THREE.SRGBColorSpace).getHexString()); };

/* one side of a butterfly: upper and lower wing with veins, dark edges, dots and a soft shimmer */
function wingArt([c1, c2, c3], edge, tail, eye) {
  const N = 512, [c, x] = cv2(N), r = rnd(edge.length * 7 + (tail ? 5 : 1) + c2.charCodeAt(2));
  const fore = new Path2D('M10 262 C60 120 210 14 420 22 C492 26 500 66 478 112 C452 166 430 214 380 248 C300 282 120 278 10 268 Z');
  const hind = new Path2D(tail ? 'M10 266 C130 250 300 262 372 300 C420 334 404 390 356 420 C344 446 350 486 318 506 C298 500 304 462 284 440 C200 452 90 400 10 276 Z' : 'M10 266 C130 250 320 258 386 306 C430 346 400 420 338 452 C262 492 130 442 10 276 Z');
  const draw = (path, tx, ty, R, root) => {
    x.save(); x.clip(path); const g = x.createRadialGradient(root[0], root[1], 10, root[0], root[1], R); g.addColorStop(0, c3); g.addColorStop(.18, c1); g.addColorStop(.62, c2); g.addColorStop(1, c2); x.fillStyle = g; x.fillRect(0, 0, N, N);
    for (let i = 0; i < 260; i++) { const a = r() * TAU, d = r() * R; x.fillStyle = `rgba(255,255,255,${r() * .09})`; x.beginPath(); x.ellipse(root[0] + Math.cos(a) * d, root[1] + Math.sin(a) * d, 14 + r() * 26, 2.4, a, 0, TAU); x.fill(); }
    x.shadowColor = edge; x.shadowBlur = 26; x.strokeStyle = edge; x.lineWidth = 62; x.lineJoin = 'round'; x.stroke(path); x.shadowBlur = 0; x.lineWidth = 30; x.stroke(path);
    x.lineCap = 'round'; for (const [ex, ey, cx, cy] of tx) { x.lineWidth = 6.5; x.beginPath(); x.moveTo(root[0], root[1]); x.quadraticCurveTo(cx, cy, ex, ey); x.stroke(); }
    x.fillStyle = 'rgba(255,255,255,.92)'; for (const [dx, dy, dr] of ty) { x.beginPath(); x.arc(dx, dy, dr, 0, TAU); x.fill(); } x.restore();
  };
  draw(hind, [[380, 320, 200, 262], [398, 380, 220, 300], [340, 440, 190, 330], [250, 462, 140, 350], [150, 420, 90, 340]], [[392, 352, 8], [384, 392, 9], [358, 426, 8], [300, 446, 7], [242, 460, 7], [190, 446, 6]], 420, [10, 270]);
  if (eye) { x.save(); x.clip(hind); for (const [ex, ey, er] of [[300, 372, 34], [236, 398, 24]]) { x.fillStyle = edge; x.beginPath(); x.arc(ex, ey, er, 0, TAU); x.fill(); x.fillStyle = eye; x.beginPath(); x.arc(ex, ey, er * .68, 0, TAU); x.fill(); x.fillStyle = edge; x.beginPath(); x.arc(ex, ey, er * .38, 0, TAU); x.fill(); x.fillStyle = '#fff'; x.beginPath(); x.arc(ex - er * .16, ey - er * .16, er * .15, 0, TAU); x.fill(); } x.restore(); }
  draw(fore, [[440, 40, 170, 96], [478, 90, 230, 130], [450, 168, 230, 176], [388, 236, 210, 214], [270, 266, 130, 238], [210, 92, 90, 170]], [[444, 52, 9], [468, 82, 10], [456, 124, 10], [436, 164, 9], [412, 204, 8], [384, 232, 7], [396, 44, 8], [410, 92, 7], [386, 74, 6]], 500, [10, 264]);
  return c;
}
function leafArt(kind) {
  const N = 512, [c, x] = cv2(N), mid = 256; const P = new Path2D(); let veins = [];
  if (kind === 'maple') {
    const half = [[0, -240], [26, -168], [62, -190], [58, -104], [96, -128], [150, -196], [158, -150], [214, -150], [190, -104], [232, -72], [150, -26], [168, 6], [84, 34], [96, 66], [10, 52]];
    P.moveTo(mid, mid - 240); for (let i = 1; i < half.length; i++) P.lineTo(mid + half[i][0], mid + half[i][1] + 24); P.lineTo(mid + 7, mid + 236); P.lineTo(mid - 7, mid + 236); for (let i = half.length - 1; i > 0; i--) P.lineTo(mid - half[i][0], mid + half[i][1] + 24); P.closePath();
    veins = [[0, -200], [140, -150], [-140, -150], [190, -60], [-190, -60], [80, 46], [-80, 46]].map(([a, b]) => [mid, mid + 72, mid + a, mid + b + 20]);
  } else {
    P.moveTo(mid, 14); P.bezierCurveTo(mid + 170, 110, mid + 168, 330, mid + 6, 424); P.lineTo(mid + 7, 500); P.lineTo(mid - 7, 500); P.lineTo(mid - 6, 424); P.bezierCurveTo(mid - 168, 330, mid - 170, 110, mid, 14); P.closePath();
    veins = [[mid, 424, mid, 30]]; for (let i = 0; i < 6; i++) { const y = 380 - i * 56, w = [96, 118, 122, 110, 84, 50][i]; veins.push([mid, y, mid + w, y - 62], [mid, y, mid - w, y - 62]); }
  }
  const g = x.createRadialGradient(mid, mid + 60, 20, mid, mid, 290); g.addColorStop(0, '#fff3b8'); g.addColorStop(.5, '#ffd9a0'); g.addColorStop(1, '#e09a6c'); x.fillStyle = g; x.lineJoin = 'round'; x.strokeStyle = '#d08a60'; x.lineWidth = 10; x.stroke(P); x.fill(P);
  x.save(); x.clip(P); const r = rnd(kind.length); for (let i = 0; i < 420; i++) { x.fillStyle = r() < .5 ? 'rgba(120,50,20,.10)' : 'rgba(255,255,210,.12)'; x.beginPath(); x.arc(r() * N, r() * N, 3 + r() * 16, 0, TAU); x.fill(); }
  x.lineCap = 'round'; for (const [a, b, d, e] of veins) { x.strokeStyle = 'rgba(110,45,15,.55)'; x.lineWidth = 7; x.beginPath(); x.moveTo(a, b); x.lineTo(d, e); x.stroke(); x.strokeStyle = 'rgba(255,240,200,.5)'; x.lineWidth = 2.5; x.beginPath(); x.moveTo(a - 3, b); x.lineTo(d - 3, e); x.stroke(); } x.restore(); return c;
}
function featherArt() {
  const [c, x] = cv2(256, 1024), r = rnd(9), sx = y => 128 + 16 * Math.sin((y / 1024) * 2.4 - .4); x.lineCap = 'round';
  for (let s = -1; s <= 1; s += 2) for (let i = 0; i < 520; i++) { const v = i / 520, y = 40 + v * 800, w = 104 * Math.pow(Math.sin(Math.PI * Math.pow(v * .94 + .045, .62)), .75) * (s > 0 ? 1 : .82) * (.95 + r() * .06), gap = (Math.sin(v * 41 + s) > .965 ? .72 : 1), k = 205 + r() * 50 | 0; x.strokeStyle = `rgba(${k},${k},${Math.min(255, k + 6)},.95)`; x.lineWidth = 3.4; x.beginPath(); x.moveTo(sx(y + 40), y + 40); x.quadraticCurveTo(sx(y) + s * w * .55, y + 14, sx(y) + s * w * gap, y - 34 * (1 - v * .4)); x.stroke(); }
  for (let i = 0; i < 420; i++) { const y = 790 + r() * 100, s = r() < .5 ? -1 : 1, w = (26 + r() * 58) * (1 - (y - 790) / 190); x.strokeStyle = `rgba(255,255,255,${.7 + r() * .3})`; x.lineWidth = 5; x.beginPath(); x.moveTo(sx(y), y); x.quadraticCurveTo(sx(y) + s * w * .6, y + 18 - r() * 40, sx(y) + s * w, y - 14 + r() * 40); x.stroke(); }
  x.strokeStyle = '#f4efe2'; x.lineWidth = 8; x.beginPath(); for (let y = 60; y <= 1010; y += 25) y === 60 ? x.moveTo(sx(y), y) : x.lineTo(sx(y), y); x.stroke(); return c;
}
function billArt() {   /* invented party money: no real currency, number or portrait */
  const [c, x] = cv2(1024, 448), R = (a, b, w, h, q) => { x.beginPath(); x.roundRect(a, b, w, h, q); }; const g = x.createLinearGradient(0, 0, 1024, 448); g.addColorStop(0, '#cfe6bd'); g.addColorStop(.5, '#eef6dd'); g.addColorStop(1, '#bfdcab'); x.fillStyle = g; x.fillRect(0, 0, 1024, 448);
  x.strokeStyle = 'rgba(40,110,60,.28)'; x.lineWidth = 2; for (let k = 0; k < 26; k++) { x.beginPath(); for (let i = 0; i <= 1024; i += 8) { const y = 224 + Math.sin(i / 74 + k * .24) * (30 + k * 6.4); i ? x.lineTo(i, y) : x.moveTo(i, y); } x.stroke(); }
  x.strokeStyle = '#2b6b3f'; x.lineWidth = 12; R(20, 20, 984, 408, 26); x.stroke(); x.lineWidth = 4; R(40, 40, 944, 368, 18); x.stroke();
  const star = (a, b, r) => { x.beginPath(); for (let i = 0; i < 10; i++) { const q = i % 2 ? r * .42 : r, t = -Math.PI / 2 + i * Math.PI / 5; x[i ? 'lineTo' : 'moveTo'](a + Math.cos(t) * q, b + Math.sin(t) * q); } x.closePath(); x.fill(); };
  x.fillStyle = '#f4f9e8'; x.beginPath(); x.ellipse(512, 224, 150, 160, 0, 0, TAU); x.fill(); x.lineWidth = 9; x.stroke(); x.fillStyle = '#2b6b3f'; star(512, 230, 112); for (const [a, b] of [[104, 100], [920, 100], [104, 348], [920, 348]]) star(a, b, 42); x.fillRect(220, 206, 110, 14); x.fillRect(220, 236, 80, 14); x.fillRect(694, 206, 110, 14); x.fillRect(724, 236, 80, 14); return c;
}

/* every material also shines a little in its own colour, so nothing turns black in a dark set */
const PHYS = ({self = .22, ...o}) => { const m = new THREE.MeshPhysicalMaterial(o); m.onBeforeCompile = q => { q.fragmentShader = q.fragmentShader.replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>\ntotalEmissiveRadiance += diffuseColor.rgb * ${self.toFixed(3)};`); }; m.customProgramCacheKey = () => 'air' + self; return m; };
/* the front of a red packet: a gold frame, a round flower and a string of coins. No letters, so it fits everybody */
function packArt() {
  const [c, x] = cv2(256, 384), g = x.createLinearGradient(0, 0, 256, 384); g.addColorStop(0, '#e31a20'); g.addColorStop(1, '#b30a12'); x.fillStyle = g; x.fillRect(0, 0, 256, 384); x.strokeStyle = '#ffcf6a'; x.fillStyle = '#ffcf6a'; x.lineWidth = 5; x.strokeRect(13, 13, 230, 358); x.lineWidth = 2; x.strokeRect(22, 22, 212, 340);
  x.lineWidth = 3; x.beginPath(); x.moveTo(13, 78); x.quadraticCurveTo(128, 138, 243, 78); x.stroke(); x.beginPath(); x.arc(128, 212, 62, 0, TAU); x.stroke(); x.beginPath(); x.arc(128, 212, 54, 0, TAU); x.stroke();
  for (let i = 0; i < 5; i++) { const a = -Math.PI / 2 + i * TAU / 5; x.beginPath(); x.ellipse(128 + Math.cos(a) * 27, 212 + Math.sin(a) * 27, 20, 14, a, 0, TAU); x.fill(); } x.fillStyle = '#c40f16'; x.beginPath(); x.arc(128, 212, 9, 0, TAU); x.fill(); x.fillStyle = '#ffcf6a';
  for (const [cx, cy, sx, sy] of [[40, 332, 1, -1], [216, 332, -1, -1]]) for (let i = 0; i < 3; i++) { x.beginPath(); x.arc(cx + sx * i * 22, cy, 15 - i * 3, Math.PI, TAU); x.stroke(); } return c;
}
/* a paper lamp that rises: its colours run from the bright fire below to the dark top */
function lampArt() { const [c, x] = cv2(64, 256), g = x.createLinearGradient(0, 256, 0, 0); g.addColorStop(0, '#fff0b8'); g.addColorStop(.16, '#ffc14a'); g.addColorStop(.48, '#ff8a1f'); g.addColorStop(.82, '#c2440c'); g.addColorStop(1, '#7a2206'); x.fillStyle = g; x.fillRect(0, 0, 64, 256); x.globalAlpha = .22; x.fillStyle = '#5a1a00'; for (const u of [0, 16, 32, 48]) x.fillRect(u, 0, 2, 256); return c; }
/* kind -> {size, n:[base, per amount], mode, spin, sets:[{geo, mat, colors}], art?, wind} ; built on demand */
const MODEL = {
  hearts: own => ({size: .27, n: [6, 26], mode: 'rise', face: true, sets: [
    {w: 3, g: () => puff(heartOut(), .18, 2.1, 10), m: PHYS({roughness: .16, clearcoat: 1, clearcoatRoughness: .05, sheen: .4, emissive: '#400010', emissiveIntensity: own ? 0 : .5}), c: ['#ff2348', '#ff3d6b', '#e3103c', '#ff6f9c']},
    {w: 1, g: () => puff(heartOut(), .18, 2.1, 10), m: PHYS({roughness: .15, metalness: .45, clearcoat: 1, iridescence: .6, emissive: '#5a1028', emissiveIntensity: own ? 0 : .5}), c: ['#ff9dbb', '#ffc2d2', '#ff7396']}]}),
  stars: own => ({size: .30, n: [12, 34], mode: 'orbit', sets: [
    {w: 2, g: () => { const g = bare(starGeo()); g.scale(.62, .62, .62); return g; }, m: detail(new THREE.MeshPhysicalMaterial({color: '#fff', roughness: .05, metalness: 1, envMapIntensity: 1.7, clearcoat: .6}), 'chrome'), c: ['#f2f5ff', '#e6ecff', '#ffd98a']},
    {w: 1.5, g: () => puff(starOut(.235, .05), .20, 1, 1, true), m: detail(new THREE.MeshPhysicalMaterial({color: '#fff', roughness: .13, metalness: 1, envMapIntensity: 1.6, clearcoat: .6}), 'chrome'), c: ['#ffc95a', '#ffd98a', '#f2f5ff']},
    {w: 1, g: () => puff(starOut(.29, .30), .20, 2, 9), m: PHYS({roughness: .10, metalness: .75, clearcoat: 1, iridescence: .8, envMapIntensity: 1.5}), c: ['#ffe9b0', '#f3f4ff', '#ffc4e6']}]}),
  leaves: () => ({size: .36, n: [8, 34], mode: 'fall', flutter: 1, sets: ['maple', 'oval'].map((k, q) => ({w: q ? 1.2 : 1, g: () => sheet(10, 10, (u, v) => [(u - .5) * (q ? .8 : 1), v - .5, .3 * (u - .5) ** 2 * (q ? 2.4 : 1.2) + .16 * Math.sin(v * 3.1) + .05 * Math.sin(u * 9 + v * 4)]), art: () => leafArt(k), m: PHYS({roughness: .55, sheen: .4, side: THREE.DoubleSide, alphaTest: .5, clearcoat: .25, clearcoatRoughness: .5}), glow: .3, c: ['#ff8420', '#ff4a1c', '#ffc62e', '#e02a14', '#f59a1f', '#b4c23a']}))}),
  petals: own => ({size: .19, n: [18, 90], mode: 'fall', flutter: .8, sets: [{w: 1, g: () => { const g = sheet(8, 10, (u, v) => { const w = .5 * Math.pow(Math.sin(Math.PI * Math.pow(clamp(v * .93 + .035, 0, 1), .72)), .8), x = (u * 2 - 1) * w, n = v > .8 ? (v - .8) * .55 * (1 - Math.abs(u * 2 - 1)) : 0; return [x, v - .5 - n, .55 * x * x + .22 * (v - .4) ** 2 + .04 * Math.sin(u * 8)]; }), n = g.attributes.uv, c = []; for (let i = 0; i < n.count; i++) { const v = n.getY(i), a = new THREE.Color(own ? '#b9b9b9' : '#ff7fa9').lerp(new THREE.Color(own ? '#ffffff' : '#fff4f7'), sstep(.05, .75, v)); c.push(a.r, a.g, a.b); } g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); return g; }, m: PHYS({roughness: .5, sheen: 1, sheenColor: new THREE.Color('#ffd6e4'), side: THREE.DoubleSide, vertexColors: true, emissive: '#c4486f', emissiveIntensity: own ? 0 : .3}), c: ['#ffffff', '#ffe3ec', '#ffc4d8', '#ffd7c9']}]}),
  feathers: () => ({size: .66, n: [6, 22], mode: 'fall', flutter: 1.5, slow: .6, sets: [{w: 1, g: () => { const g = featherGeo(30, 4, 3); g.scale(1, .165, 1); g.translate(-.5, 0, 0); g.rotateZ(Math.PI / 2); return g; }, m: (() => { const t = new THREE.CanvasTexture(barbs()); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(30, 1); return PHYS({roughness: .5, sheen: 1, sheenColor: new THREE.Color('#dfe8ff'), vertexColors: true, side: THREE.DoubleSide, normalMap: t, normalScale: new THREE.Vector2(.3, .3), self: .3}); })(), c: ['#ffffff', '#f3f6ff', '#fff6ea']}]}),
  confetti: own => { const c = ['#ff3b63', '#ffcf33', '#2fd8ff', '#8a5cff', '#35ef8f', '#ff8a3d', '#ff6fd8', '#f4f4f8'], m = () => PHYS({side: THREE.DoubleSide, roughness: .25, metalness: .5, clearcoat: .6, emissive: '#ffffff', emissiveIntensity: 0}); return {size: .088, n: [80, 380], mode: 'fall', tumble: true, sets: [
    {w: 5, g: () => sheet(5, 2, (u, v) => [(u - .5) * 1.25, (v - .5) * .72, .16 * Math.sin(u * Math.PI)]), m: m(), c}, {w: 2, g: () => sheet(10, 1, (u, v) => { const a = u * TAU; return [Math.cos(a) * .45 * v, Math.sin(a) * .45 * v, .1 * v * Math.cos(2 * a)]; }), m: m(), c}, {w: 1.4, g: () => sheet(24, 1, (u, v) => { const a = u * TAU * 2.2; return [(u - .5) * 2.4, Math.cos(a) * .22 + (v - .5) * .3 * Math.cos(a), Math.sin(a) * .22]; }), m: m(), c}]}; },
  streamers: () => ({size: .75, n: [5, 24], mode: 'fall', slow: .8, sets: [{w: 1, g: () => sheet(3, 90, (u, v) => { const a = v * TAU * 4.5, r = .1 + .05 * Math.sin(v * 5); return [Math.cos(a) * r, (.5 - v) * 1.7 + (u - .5) * .13, Math.sin(a) * r]; }), m: PHYS({side: THREE.DoubleSide, roughness: .22, metalness: .5, clearcoat: .5}), c: ['#ff3b63', '#ffcf33', '#2fd8ff', '#8a5cff', '#35ef8f', '#ff6fd8']}]}),
  balloons: () => ({size: .52, n: [4, 14], mode: 'rise', upright: true, slow: .9, sets: [{w: 1, g: () => { const P = []; for (let i = 0; i <= 30; i++) { const t = i / 30 * Math.PI, r = .4 * Math.sin(t) * (1 - .17 * Math.cos(t)); P.push(new THREE.Vector2(Math.max(0, r), -.5 * Math.cos(t) * (1 + .1 * Math.max(0, Math.cos(t))))); } const b = new THREE.LatheGeometry(P, 36), k = put(new THREE.ConeGeometry(.055, .08, 14), 0, -.56, 0), pts = Array.from({length: 14}, (_, i) => new V(.035 * Math.sin(i * .95), -.58 - i * .075, .03 * Math.cos(i * .8))), s = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 40, .006, 5); return mergeVertices(join([b, k, s])); }, m: PHYS({roughness: .14, clearcoat: 1, clearcoatRoughness: .03, metalness: .05, side: THREE.DoubleSide}), glow: 0, c: ['#ff2d55', '#ff9f1c', '#2ec4ff', '#8f5bff', '#ffd23f', '#ff6fb5']}, {w: .7, g: () => { const b = puff(heartOut(), .26, 2.1, 10), pts = Array.from({length: 14}, (_, i) => new V(.035 * Math.sin(i * .95), -.5 - i * .075, .03 * Math.cos(i * .8))); return join([put(b, 0, 0, 0, 0, 0, 0, .95), new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 40, .006, 5)]); }, m: PHYS({roughness: .16, metalness: .55, clearcoat: 1}), c: ['#ff6b8f', '#ffd27a', '#f4f0ff']}]}),
  notes: () => { const head = (x, y) => put(new THREE.SphereGeometry(1, 20, 14), x, y, 0, 0, 0, .45, .155, .112, .09), bar = (x, y, w, h, rz = 0) => put(new THREE.BoxGeometry(w, h, .07), x, y, 0, 0, 0, rz), m = () => PHYS({roughness: .10, metalness: .55, clearcoat: 1, clearcoatRoughness: .03, envMapIntensity: 1.5}), c = ['#ff4fd8', '#43d9ff', '#ffd23f', '#a487ff', '#4dffb0', '#ffffff'];
    const flag = () => { const s = new THREE.Shape(); s.moveTo(0, 0); s.bezierCurveTo(.03, -.16, .3, -.2, .2, -.5); s.bezierCurveTo(.24, -.3, .08, -.25, 0, -.2); s.closePath(); return put(new THREE.ExtrudeGeometry(s, {depth: .05, bevelEnabled: true, bevelSize: .012, bevelThickness: .012, bevelSegments: 2, curveSegments: 14}), 0, .47, -.025); };
    return {size: .4, n: [5, 20], mode: 'rise', face: true, sets: [{w: 1, g: () => join([head(-.12, -.36), bar(.005, .06, .045, .84), flag()]), m: m(), c}, {w: 1, g: () => join([head(-.34, -.4), head(.2, -.3), bar(-.215, .03, .045, .86), bar(.325, .13, .045, .86), bar(.055, .47, .585, .13, .183)]), m: m(), c}]}; },
  coins: () => ({size: .24, n: [8, 40], mode: 'fall', tumble: true, sets: [{w: 1, g: () => { const P = [[0, .035], [.38, .035], [.395, .062], [.47, .062], [.5, .04], [.5, -.04], [.47, -.062], [.395, -.062], [.38, -.035], [0, -.035]].map(q => new THREE.Vector2(q[0], q[1])), body = put(new THREE.LatheGeometry(P.reverse(), 56).toNonIndexed(), 0, 0, 0, Math.PI / 2), st = z => put(puff(starOut(.21, .08).map(q => [q[0] * .56, q[1] * .56]), .05, 1, 1, true), 0, 0, z), n = 72, rg = []; for (let i = 0; i < n; i++) { const a = i / n * TAU; rg.push(put(new THREE.BoxGeometry(.016, .012, .07), Math.cos(a) * .5, Math.sin(a) * .5, 0, 0, 0, a)); } body.computeVertexNormals(); return join([body, st(.036), st(-.036), ...rg]); }, m: PHYS({roughness: .24, metalness: .85, clearcoat: .5, emissive: '#a05e00', emissiveIntensity: .45}), c: ['#ffc94a', '#ffd873', '#f2b233']}]}),
  money: () => ({size: .46, n: [6, 30], mode: 'fall', flutter: 1.1, sets: [{w: 1, g: () => sheet(18, 6, (u, v) => [(u - .5) * 1, (v - .5) * .44, .085 * Math.sin(u * 5.6 + v * .9) + .05 * (v - .5) ** 2]), art: billArt, m: PHYS({roughness: .6, side: THREE.DoubleSide}), glow: .15, c: ['#ffffff', '#f1ffe6', '#e9f8df']}]}),
  /* red packets and boat-shaped gold bars */
  redpack: () => ({size: .40, n: [6, 30], mode: 'fall', flutter: .9, sets: [
    {w: 2, g: () => { const q = sheet(8, 10, (u, v) => [(u - .5) * .62, (v - .5) * .94, .05 * Math.sin(u * 3.1) + .03 * Math.sin(v * 5)]); return q; }, art: packArt, m: PHYS({roughness: .42, clearcoat: .4, clearcoatRoughness: .3, side: THREE.DoubleSide}), glow: .22, c: ['#ffffff', '#fff3ee', '#ffe9e2']},
    {w: 1, g: () => { const L = [], n = 40, m = 18, p = [], ix = []; for (let j = 0; j <= m; j++) for (let i = 0; i <= n; i++) { const a = i / n * TAU, t = j / m, r = Math.sin(Math.min(1, t * 1.02) * Math.PI * .5), x = Math.cos(a) * (.16 + .34 * r), z = Math.sin(a) * (.09 + .13 * r), e = Math.abs(Math.cos(a)); p.push(x, -.16 + .22 * t + .20 * t * t * e ** 3, z); if (j < m && i < n) { const q = j * (n + 1) + i; ix.push(q, q + n + 1, q + 1, q + 1, q + n + 1, q + n + 2); } } const b = geo(p, ix), lid = []; for (let i = 0; i <= n; i++) lid.push(b.attributes.position.getX(m * (n + 1) + i), b.attributes.position.getY(m * (n + 1) + i), b.attributes.position.getZ(m * (n + 1) + i)); const c = lid.length / 3, li = []; lid.push(0, .03, 0); for (let i = 0; i < n; i++) li.push(i, c, i + 1); b.computeVertexNormals(); const l = geo(lid, li); l.computeVertexNormals(); L.push(b, l, put(new THREE.SphereGeometry(1, 24, 14), 0, .08, 0, 0, 0, 0, .19, .15, .14)); return put(join(L), 0, 0, 0, .35, 0, 0, .72); }, m: PHYS({roughness: .20, metalness: .9, clearcoat: .5, side: THREE.DoubleSide, emissive: '#a05e00', emissiveIntensity: .45}), c: ['#ffc94a', '#ffd873', '#f2b233']}]}),
  /* the national flower of Cambodia: three thick petals outside, three closed ones inside */
  rumduol: own => ({size: .20, n: [14, 62], mode: 'fall', flutter: .7, sets: [{w: 1, g: () => {
    const petal = (w, l, open, r0, ry, c1, c2, cup) => { const q = new THREE.SphereGeometry(1, 16, 10), A = q.attributes.position, cl = []; for (let i = 0; i < A.count; i++) { const x = A.getX(i), y = A.getY(i) * .5 + .5, z = A.getZ(i), k = new THREE.Color(c1).lerp(new THREE.Color(c2), y); const t = clamp(y, 0, 1), f = Math.pow(Math.sin(Math.PI * Math.pow(clamp(.05 + t * .95, 0, 1), .78)), .7) / Math.max(.02, Math.sqrt(Math.max(1e-4, 1 - (2 * t - 1) ** 2))), b = Math.min(1.6, f); A.setXYZ(i, x * w * b, t * l, z * .045 + cup * x * x * b * b * .11 - cup * .16 * t * t * l); cl.push(k.r, k.g, k.b); } q.setAttribute('color', new THREE.Float32BufferAttribute(cl, 3)); q.computeVertexNormals(); return bare(put(put(q, 0, 0, 0, open), r0 * Math.sin(ry), 0, r0 * Math.cos(ry), 0, ry)); }, L = [];
    const a = own ? '#cfcfcf' : '#e0b13a', b = own ? '#ffffff' : '#fff0b4'; for (let i = 0; i < 3; i++) { L.push(petal(.205, .54, 1.18, .05, i * TAU / 3, a, b, .9)); L.push(petal(.135, .30, .30, .070, (i + .5) * TAU / 3, own ? '#bdbdbd' : '#c97f1e', own ? '#ffffff' : '#ffd468', -.9)); } L.push(tint(put(new THREE.SphereGeometry(.075, 12, 8), 0, .03, 0), own ? '#999999' : '#a8761c')); return put(mergeGeometries(L), 0, -.08, 0, .9); }, m: PHYS({roughness: .46, sheen: 1, sheenColor: new THREE.Color('#fff6d8'), vertexColors: true, side: THREE.DoubleSide, self: .34}), c: ['#ffffff', '#fff8e6', '#fff2cc']}]}),
  /* paper lamps full of light that climb slowly */
  skylamps: () => ({size: .46, n: [5, 22], mode: 'rise', upright: true, slow: .62, sets: [{w: 1, g: () => { const L = [[.20, -.46], [.205, -.45], [.25, -.20], [.315, .12], [.335, .30], [.31, .40], [.22, .46], [0, .48]], n = 32, q = new THREE.LatheGeometry(new THREE.SplineCurve(L.map(v => new THREE.Vector2(v[0], v[1]))).getPoints(26).map(v => new THREE.Vector2(Math.max(0, v.x), v.y)), n), A = q.attributes.position; for (let i = 0; i < A.count; i++) { const x = A.getX(i), z = A.getZ(i), r = Math.hypot(x, z), an = Math.atan2(z, x), k = 1 / Math.pow(Math.abs(Math.cos(an)) ** 5 + Math.abs(Math.sin(an)) ** 5, .2); A.setX(i, x * lerp(1, k, .75)); A.setZ(i, z * lerp(1, k, .75)); A.setY(i, A.getY(i) + .004 * Math.sin(an * 8) * r); } q.computeVertexNormals(); return q; }, art: lampArt, m: PHYS({roughness: .7, side: THREE.DoubleSide, self: .1}), glow: .95, c: ['#ffffff', '#fff0dc', '#ffe2c0']}]}),
  diamonds: () => ({size: .30, n: [8, 30], mode: 'fall', sets: [{w: 1, g: () => { const R = [[0, .2, 0], [.27, .2, 0], [.4, .12, .5], [.5, .02, 0], [.5, -.012, 0], [.25, -.22, .5], [0, -.44, 0]], n = 8, p = [], ix = []; for (const [r, y, h] of R) for (let i = 0; i < n; i++) { const a = (i + h) / n * TAU; p.push(Math.cos(a) * r, y, Math.sin(a) * r); } for (let k = 0; k < R.length - 1; k++) for (let i = 0; i < n; i++) { const j = (i + 1) % n, a = k * n, b = a + n, hk = R[k][2], hn = R[k + 1][2]; if (hk === hn || hk < hn) ix.push(a + i, a + j, b + i, a + j, b + j, b + i); else ix.push(a + i, a + j, b + j, a + i, b + j, b + i); } const g = geo(p, ix).toNonIndexed(); g.computeVertexNormals(); return g; }, m: detail(new THREE.MeshPhysicalMaterial({color: '#fff', metalness: 0, roughness: .02, envMapIntensity: 1.7, flatShading: true, side: THREE.DoubleSide}), 'gem', 2), c: ['#f4fbff', '#ffffff', '#f3ecff', '#dff1ff']}]}),
};
const WINGS = [[['#ff9a2e', '#f0560e', '#ffd9a0'], '#160a06', false, ''], [['#4fd2ff', '#1257e6', '#c9f4ff'], '#050a1c', false, ''], [['#ffe45c', '#ffb81f', '#fff6c2'], '#191204', true, '#2f7bff'], [['#ff8fd0', '#b13dff', '#ffe3f5'], '#1c0626', false, '#ffd45c'], [['#8dffd0', '#12b48a', '#e6fff4'], '#04201b', true, '#ff7a3d']];

const _p = new V(), _q = new THREE.Quaternion(), _s = new V(), _m = new THREE.Matrix4(), _n = new THREE.Matrix4(), _e = new THREE.Euler(), _w = new V(), _up = new V(), _o = new V(), _t = new V(), _r = new THREE.Quaternion();
/* set: size effect, mode, speed...; e: the same env as buildParts plus {size, beats} */
export function buildFly(id, amt, set) {
  const group = new THREE.Group(), r = rnd(strSeed(id) + (set.seed | 0) * 6151), dead = [], meshes = [], seedsOf = n => { const o1 = r(), o2 = r(); return Array.from({length: n}, (_, i) => { const q = Array.from({length: 10}, () => r()); q[0] = fract(o1 + i * .61803 + q[0] * .12); q[1] = fract(o2 + i * .75488 + q[1] * .12); return q; }); };
  const mk = (g, m, n, cols, S) => { const me = new THREE.InstancedMesh(g, m, n); me.frustumCulled = false; if (cols) for (let i = 0; i < n; i++) me.setColorAt(i, new THREE.Color(cols[S ? S[i][9] * cols.length | 0 : i % cols.length])); group.add(me); meshes.push(me); dead.push(g, m); return me; };
  const cyc = (b, e) => { const c = b * set.speed * e.D / 10; return e.loop ? Math.max(1, Math.round(c)) : Math.max(.05, c); }, spinN = (b, e) => { const c = b * set.spin * e.D / 10; return e.loop ? Math.round(c) : c; };
  const M = MODEL[id] ? MODEL[id](set.own) : {size: id === 'bats' ? .44 : id === 'doves' ? .5 : .36, n: id === 'doves' ? [3, 11] : id === 'bats' ? [5, 18] : [7, 20], mode: id === 'butterflies' ? 'float' : 'drift'}, total = Math.max(2, Math.round(M.n[0] + amt * M.n[1]));
  let P = [];   /* groups of things that move together: {S: seeds, set(i, matrix, flap)} */
  if (M.sets) {
    const sum = M.sets.reduce((a, s) => a + s.w, 0);
    M.sets.forEach((s, k) => { const n = Math.max(1, Math.round(total * s.w / sum)), S = seedsOf(n); if (s.art) { s.m.map = pic(s.art()); dead.push(s.m.map); if (s.glow) { s.m.emissive.set('#ffffff'); s.m.emissiveMap = s.m.map; s.m.emissiveIntensity = s.glow; } }
      const me = mk(s.g(), s.m, n, set.own ? shades(set.color) : s.c, S); P.push({S, put(i, m) { me.setMatrixAt(i, m); }}); });
  } else if (id === 'butterflies') {
    const own = set.own && shades(set.color, 3), kinds = own ? [[[own[1], own[0], own[2]], '#0c0810', false, ''], [[own[2], own[1], '#ffffff'], '#0c0810', true, own[0]]] : WINGS, per = kinds.map((_, k) => Math.floor(total / kinds.length) + (k < total % kinds.length ? 1 : 0));
    const wg = () => { const g = sheet(12, 12, (u, v) => [u, .07 * Math.sin(u * 2.6) - .05 * u * u + .03 * Math.sin(v * 5) * u, .53 - v]); return g; };
    kinds.forEach((a, k) => { const n = per[k]; if (!n) return; const S = seedsOf(n), t = pic(wingArt(...a)); dead.push(t);
      const w = mk(wg(), PHYS({map: t, emissiveMap: t, emissive: '#ffffff', emissiveIntensity: .42, alphaTest: .5, side: THREE.DoubleSide, roughness: .34, iridescence: .45, iridescenceIOR: 1.5, sheen: .5}), n * 2);
      const ant = s => put(new THREE.TubeGeometry(new THREE.QuadraticBezierCurve3(new V(.01 * s, .02, -.2), new V(.05 * s, .1, -.34), new V(.13 * s, .12, -.45)), 10, .006, 5), 0, 0, 0), body = join([put(new THREE.SphereGeometry(1, 14, 12), 0, 0, -.06, 0, 0, 0, .05, .055, .13), put(new THREE.SphereGeometry(1, 14, 12), 0, -.01, .2, 0, 0, 0, .036, .036, .2), put(new THREE.SphereGeometry(.05, 12, 10), 0, .01, -.21), ant(1), ant(-1), put(new THREE.SphereGeometry(.014, 8, 6), .13, .12, -.45), put(new THREE.SphereGeometry(.014, 8, 6), -.13, .12, -.45)]);
      const b = mk(body, PHYS({self: 0, color: '#1b1412', roughness: .5, sheen: 1}), n);
      P.push({S, wings: true, put(i, m, f) { b.setMatrixAt(i, m); for (let s = 0; s < 2; s++) { _n.makeRotationZ(f); if (s) _n.premultiply(new THREE.Matrix4().makeScale(-1, 1, 1)); _n.premultiply(m); w.setMatrixAt(i * 2 + s, _n); } }}); });
  } else if (id === 'bats') {
    /* skin wings on long fingers, a small furry body with big ears */
    const n = total, S = seedsOf(n), cols = set.own ? shades(set.color) : ['#1c1424', '#130f1a', '#2a1a30'], skin = o => PHYS({roughness: .5, sheen: 1, sheenColor: new THREE.Color('#8a5fd0'), sheenRoughness: .35, side: THREE.DoubleSide, self: .7, ...o});
    const edge = [[0, .20], [.20, .30], [.38, .20], [.44, .33]], wing = (x0, x1) => sheet(14, 8, (u, v) => { const x = lerp(x0, x1, u), q = (x - x0) / (x1 - x0), sc = Math.abs(Math.sin(Math.PI * (x0 ? q * 2 : q * 1.5 + .0))), top = x0 ? lerp(-.17, .06, Math.pow(q, 1.5)) : lerp(-.05, -.17, Math.pow(q, .8)), bot = x0 ? lerp(.19, .09, q) - .085 * sc : lerp(.17, .19, q) - .06 * sc, z = lerp(top, Math.max(top + .005, bot), v); return [x - x0, -.045 * Math.sin(v * Math.PI) * (1 - .4 * q) + .010 * Math.cos(Math.PI * q * (x0 ? 4 : 3)), z]; });
    const bone = (a, b, r = .0085) => new THREE.TubeGeometry(new THREE.LineCurve3(new V(...a), new V(...b)), 2, r, 5), arm = join([wing(0, .34), bone([0, .006, -.05], [.34, .006, -.17], .012)]), hand = join([wing(.34, .86), bone([0, .006, -.17], [.52, .004, .06], .010), bone([0, .006, -.17], [.26, .004, .19]), bone([0, .006, -.17], [.02, .004, .19]), put(new THREE.ConeGeometry(.012, .05, 6), 0, .02, -.20, -1.2)]);
    const body = mergeVertices(join([put(new THREE.SphereGeometry(1, 16, 12), 0, 0, .02, 0, 0, 0, .075, .07, .15), put(new THREE.SphereGeometry(1, 16, 12), 0, .025, -.16, 0, 0, 0, .064, .060, .066), put(new THREE.ConeGeometry(.030, .095, 9), .036, .10, -.16, -.1, 0, -.34, 1, 1, .55), put(new THREE.ConeGeometry(.030, .095, 9), -.036, .10, -.16, -.1, 0, .34, 1, 1, .55)])), eyes = join([put(new THREE.SphereGeometry(.0125, 8, 6), .026, .040, -.215), put(new THREE.SphereGeometry(.0125, 8, 6), -.026, .040, -.215)]);
    const b = mk(body, skin({roughness: .9}), n, cols, S), S2 = S.flatMap(q => [q, q]), ey = mk(eyes, new THREE.MeshStandardMaterial({color: '#000000', emissive: '#ffb02a', emissiveIntensity: 2.4}), n), wi = mk(arm, skin(), n * 2, cols, S2), wo = mk(hand, skin(), n * 2, cols, S2), mir = new THREE.Matrix4().makeScale(-1, 1, 1), jn = new THREE.Matrix4();
    P.push({S, wings: true, put(i, m, f, g) { b.setMatrixAt(i, m); ey.setMatrixAt(i, m); for (let s = 0; s < 2; s++) { _n.makeRotationZ(f).setPosition(.045, .01, 0); jn.makeRotationZ(g).setPosition(.34, .0, 0).premultiply(_n); if (s) { _n.premultiply(mir); jn.premultiply(mir); } wi.setMatrixAt(i * 2 + s, _n.premultiply(m)); wo.setMatrixAt(i * 2 + s, jn.premultiply(m)); } }});
  } else {   /* doves: body, tail and two-part wings */
    const n = total, S = seedsOf(n), cols = set.own ? shades(set.color) : ['#ffffff', '#f4f7ff', '#fffaf2'], wht = o => PHYS({roughness: .62, sheen: 1, side: THREE.DoubleSide, emissive: '#8fa3c8', emissiveIntensity: .16, ...o});
    const fan = (len, w, k, sp) => { const l = []; for (let i = 0; i < k; i++) { const t = k > 1 ? i / (k - 1) : 0; l.push(put(sheet(3, 6, (u, v) => { const q = w * Math.pow(Math.sin(Math.PI * Math.min(1, v * .86 + .1)), .5); return [(u - .5) * q, .012 * i + .1 * (u - .5) ** 2, v * len * (1 - .25 * Math.abs(t - .45))]; }), 0, 0, 0, 0, (t - .5) * sp, 0)); } return join(l); };
    const wing = (x0, x1, l0, l1, k) => { const l = []; for (let i = 0; i < k; i++) { const t = (i + .5) / k, x = lerp(x0, x1, t), L = lerp(l0, l1, t), w = (x1 - x0) / k * 2.1; l.push(put(sheet(2, 6, (u, v) => [(u - .5) * w * (1 - .55 * v * v), -.05 * v * v, v * L]), x, .004 * i, -.12 + .04 * t, 0, t * (x0 ? .12 : 1.2), 0)); } l.push(put(new THREE.SphereGeometry(1, 14, 8), (x0 + x1) / 2, .004, -.11, 0, x0 ? -.12 : 0, 0, (x1 - x0) * .56, .022, .055)); return join(l); };
    const body = join([tint(put(new THREE.SphereGeometry(1, 22, 16), 0, 0, .02, 0, 0, 0, .1, .095, .27), '#fff'), tint(put(new THREE.SphereGeometry(1, 18, 14), 0, .055, -.26, 0, 0, 0, .066, .066, .076), '#fff'), tint(put(new THREE.SphereGeometry(1, 14, 10), 0, .035, -.19, -.4, 0, 0, .066, .06, .1), '#fff'), tint(put(new THREE.ConeGeometry(.018, .06, 10), 0, .045, -.355, -Math.PI / 2), '#ff9a4a'), tint(put(new THREE.SphereGeometry(.011, 8, 6), .056, .075, -.29), '#141414'), tint(put(new THREE.SphereGeometry(.011, 8, 6), -.056, .075, -.29), '#141414'), tint(put(fan(.34, .09, 7, 1.1), 0, 0, .2), '#f4f7ff')]);
    const b = mk(body, wht({vertexColors: true}), n, cols, S), S2 = S.flatMap(q => [q, q]), wi = mk(wing(.04, .37, .27, .3, 7), wht(), n * 2, cols, S2), wo = mk(wing(.0, .4, .31, .24, 10), wht(), n * 2, cols, S2), mir = new THREE.Matrix4().makeScale(-1, 1, 1), jn = new THREE.Matrix4();
    P.push({S, wings: true, put(i, m, f, g) { b.setMatrixAt(i, m); for (let s = 0; s < 2; s++) { _n.makeRotationZ(f); jn.makeRotationZ(g).setPosition(.35, .01, 0).premultiply(_n); if (s) { _n.premultiply(mir); jn.premultiply(mir); } wi.setMatrixAt(i * 2 + s, _n.premultiply(m)); wo.setMatrixAt(i * 2 + s, jn.premultiply(m)); } }});
  }
  const mode = () => set.mode === 'auto' ? M.mode : set.mode;
  /* where a thing is at time p: fills o, returns its size 0..1 (0 = hidden) */
  const place = (md, q, p, e, o) => {
    const [a, b, c, d, f, g, h] = q, half = e.dist * .2867, sl = M.slow || 1, R0 = e.W * .5; let life = 1, front = d < .34, u = 0;
    let z = front ? e.Dp * .5 + .35 + c * 1.5 : -e.Dp * .5 - .35 - c * 2.6; const deep = (e.dist - z) / e.dist, X = half * deep * Math.max(.62, e.aspect) * 1.12 + .2, Y = half * deep + .45;
    if (md === 'fall' || md === 'rise') { const k = cyc((md === 'fall' ? (M.tumble ? 2.2 : 1.35) : 1.2) * sl * (.75 + f * .7), e), up = md === 'rise'; u = fract(b + k * p); o.y = (up ? -1 : 1) * lerp(Y, -Y, u); const sw = TAU * (cyc(2, e) * p + g); o.x = (a * 2 - 1) * X + (M.flutter ? .34 * M.flutter * Math.sin(TAU * (cyc(3, e) * p + g)) : .16 * Math.sin(sw)) + set.wind * (u - .5) * 3; if (M.flutter) o.y += .07 * Math.cos(2 * TAU * (cyc(3, e) * p + g)); o.z = z + .15 * Math.cos(sw); if (front) o.x += Math.sign(o.x || 1) * (1 - sstep(0, X, Math.abs(o.x))) * .5 * X * .5; life = sstep(0, .02, u) * sstep(1, .98, u); }
    else if (md === 'orbit') { const dr = 1, th = TAU * (dr * cyc(1 + (h > .72 ? 1 : 0), e) * p + a), R = R0 + .45 + c * 1.1; o.x = Math.cos(th) * R; o.z = Math.sin(th) * R * .85; o.y = (b * 2 - 1) * (e.H * .5 + .75) + .16 * Math.sin(TAU * (cyc(2, e) * p + g)); }
    else if (md === 'vortex') { u = fract(b + cyc(1.2, e) * p); const th = TAU * (cyc(3, e) * p + a), R = (.4 + 1.1 * u) * (R0 + .7) * (.85 + .3 * c); o.x = Math.cos(th) * R; o.z = Math.sin(th) * R * .85; o.y = lerp(-half - .3, half + .3, u); life = sstep(0, .1, u) * sstep(1, .9, u); }
    else if (md === 'burst') { const n = cyc(2, e), w = (g * 3 | 0) / 3; u = fract(n * p + w); const T = u * e.D / n, th = TAU * a, sp = .7 + 2 * b, el = (c - .5) * 1.5, k = (1 - Math.exp(-1.5 * T)) / 1.5; o.x = Math.cos(th) * sp * k * 1.7 + set.wind * T * .4; o.y = (Math.sin(th) * sp + .8) * k * 1.6 - .3 * T * T; o.z = el * k * 3; life = sstep(0, .05, u) * sstep(1, .85, u); }
    else if (md === 'camera') { u = fract(b + cyc(1.8 * (.8 + f * .5), e) * p); const th = TAU * a, R = (.55 + c * .9); o.z = lerp(-7, e.dist - .9, u * u * .55 + u * .45); o.x = Math.cos(th) * (R0 + .25) * R * 1.25; o.y = Math.sin(th) * (e.H * .5 + .75) * R * 1.35 + .1 * Math.sin(TAU * (cyc(2, e) * p + g)); life = sstep(0, .1, u) * sstep(1, .96, u); }
    else if (md === 'drift') { const dr = (set.wind || (h - .5)) < 0 ? -1 : 1; u = fract(a + cyc(1 * (.8 + f * .6), e) * p); o.x = dr * lerp(-X - .5, X + .5, u); o.y = (b * 2 - 1) * Y * .78 + .22 * Math.sin(TAU * (u * 1.5 + g)) + .06 * Math.sin(TAU * (cyc(4, e) * p + g)); o.z = z + .3 * Math.sin(TAU * (u + c)); }
    else { const w = k => TAU * (cyc(k, e) * p); const sx = a < .5 ? -1 : 1; o.x = sx * (R0 * .55 + .35 + f * (X - R0 * .4)) + .32 * Math.sin(w(1) + TAU * g) + .1 * Math.sin(w(3) + TAU * h); o.y = (b * 2 - 1) * (half * .85) + .24 * Math.sin(w(2) + TAU * h) + .07 * Math.sin(w(5) + TAU * a); o.z = z * .8 + .35 * Math.cos(w(1) + TAU * h); }
    /* nothing passes through the logo */
    if (md !== 'camera' || o.z < 1) { const m = .22, wx = 1 - sstep(R0 + m, R0 + m + .55, Math.abs(o.x)), wy = 1 - sstep(e.H * .5 + m, e.H * .5 + m + .5, Math.abs(o.y)), k = wx * wy * (md === 'burst' ? .6 : 1), zl = e.Dp * .5 + .32, sg = o.z < 0 || (md === 'camera') ? -1 : 1; if (k > 0 && md !== 'burst') o.z = lerp(o.z, sg * Math.max(Math.abs(o.z), zl), k); if (o.z > 0) life *= 1 - .5 * k; }
    place.u = u; return life;
  };
  return {id, group, update(p, e) {
    const md = mode(), beat = Math.exp(-5 * fract(e.beats * p)), A = set.sizeFxAmt;
    for (const G of P) for (let i = 0; i < G.S.length; i++) {
      const q = G.S[i], [a, b, c, d, f, g, h, r7, r8] = q; let k = place(md, q, p, e, _p), u = place.u;
      k *= M.size * e.size * Math.max(.25, 1 + (r8 * 2 - 1) * set.mix * .85 + (r8 > .9 ? set.mix * .5 : 0));
      if (set.sizeFx === 'beat') k *= 1 + .7 * A * beat; else if (set.sizeFx === 'breathe') k *= 1 + .5 * A * Math.sin(TAU * (cyc(3, e) * p + r7)); else if (set.sizeFx === 'pop') k *= 1 + 1.3 * A * Math.pow(Math.max(0, Math.sin(TAU * (cyc(2, e) * p + r7))), 14);
      else if (set.sizeFx === 'grow' || set.sizeFx === 'shrink') { const w = md === 'orbit' || md === 'float' ? .5 - .5 * Math.cos(TAU * (cyc(1, e) * p + r7)) : u; k *= lerp(1, .15 + 1.6 * (set.sizeFx === 'grow' ? w : 1 - w), A); } else if (set.sizeFx === 'depth') k *= Math.max(.2, 1 + A * clamp(_p.z * .7, -.8, 1.6));
      /* every fourth butterfly comes down on a letter, rests with slow wings and flies on */
      let rest = 0; if (id === 'butterflies' && e.perch && e.perch.length && i % 4 === (P.indexOf(G) & 1) && r7 < .85 && k > .001) { const x = fract(cyc(1, e) * p + g), pk = e.perch[(i * 7 + P.indexOf(G) * 3) % e.perch.length], w = sstep(.18, .34, x) * sstep(.86, .70, x); rest = sstep(.93, 1, w); _t.copy(pk).applyMatrix4(e.logoM); _t.y += .10 * k; const hop = 4 * w * (1 - w); _p.lerp(_t, w); _p.y += hop * .22; _p.z += hop * .25; }
      k = Math.min(k, Math.max(.05, e.dist - _p.z) * .13 * Math.max(1, e.size));   /* never fills the picture */
      if (G.wings) {
        const bt = id === 'bats', dv = id === 'doves' || bt, dp = .004; place(md, q, p + dp, e, _w); _w.sub(_p); if (_w.lengthSq() < 1e-8 || _w.length() > 2) _w.set(1, 0, 0); _w.normalize();
        /* turn the back of the wings a little toward the viewer, so the pattern shows */
        if (!dv) { _w.y = _w.y * .4 + .75; _w.x *= .8; _w.normalize(); _up.set((a - .5) * .7, .35, 1.1); } else { _w.y *= .5; _w.normalize(); bt ? (_up.set(-_w.x * .45, 1, .10), _w.set(_w.x * .75, .30 + .2 * g, .85).normalize()) : _up.set(-_w.x * .1, 1, .55 + .3 * g); }
        _m.lookAt(_p, _o.copy(_p).add(_w), _up); _q.setFromRotationMatrix(_m); const fp = TAU * (cyc(bt ? 30 + (r7 * 9 | 0) : dv ? 21 + (r7 * 5 | 0) : 24 + (r7 * 14 | 0), {...e, D: e.D / Math.max(.3, set.speed)}) * p + g), gl = .5 + .5 * Math.sin(TAU * (cyc(2, e) * p + h)), fl = Math.sin(fp);
        const w1 = dv ? .22 + .62 * fl * lerp(.45, 1, gl) : .42 + .72 * fl * lerp(.35, 1, gl) + .12, w2 = dv ? -.1 + .55 * Math.sin(fp - 1.15) * lerp(.45, 1, gl) : 0; _p.y -= .035 * fl * k * 3 * (1 - rest);
        if (rest) { _q.slerp(_r.setFromEuler(_e.set(1.05, (a - .5) * 1.6, 0)), rest); const sl = .95 + .42 * Math.sin(TAU * (cyc(5, e) * p + g)); _m.compose(_p, _q, _s.setScalar(k)); G.put(i, _m, lerp(w1, sl, rest), 0); continue; }
        _m.compose(_p, _q, _s.setScalar(Math.max(1e-4, k))); G.put(i, _m, w1, w2); continue;
      }
      const s1 = r7 < .5 ? 1 : -1;
      if (M.upright) _e.set(.06 * Math.sin(TAU * (cyc(2, e) * p + a)), TAU * (spinN(1, e) * s1 * p + b), .1 * Math.sin(TAU * (cyc(2, e) * p + g)));
      else if (M.face) _e.set(.16 * Math.sin(TAU * (cyc(2, e) * p + a)), h < .3 ? TAU * (spinN(1.4, e) * s1 * p + b) : .55 * Math.min(1.6, set.spin) * Math.sin(TAU * (cyc(2, e) * p + b)), .2 * Math.sin(TAU * (cyc(2, e) * p + g)) + (r8 - .5) * .4);
      else if (M.flutter) { const w = TAU * (cyc(3, e) * p + g), sp = Math.min(1.8, .3 + .7 * set.spin); _e.set(.75 + (a - .5) * 1.1 + .4 * sp * Math.sin(w * 1 + 1.3), TAU * (spinN(1 + (h > .6 ? 1 : 0), e) * s1 * p + b), -.85 * sp * Math.cos(w) + (r8 - .5) * .9); }
      else if (M.tumble) _e.set(TAU * (spinN(id === 'coins' ? 4 + r8 * 4 : 7 + r8 * 9, e) * p + a), TAU * (spinN(2 + h * 2, e) * s1 * p + b), TAU * (spinN(1, e) * s1 * p + g));
      else _e.set(.5 * Math.sin(TAU * (cyc(1, e) * p + a)) + (id === 'streamers' ? (a - .5) * 1.6 : .15), TAU * (spinN(id === 'streamers' ? 5 : 2 + (h * 2 | 0), e) * s1 * p + b), (r8 - .5) * .9 + .2 * Math.sin(TAU * (cyc(2, e) * p + g)));
      _q.setFromEuler(_e); _m.compose(_p, _q, _s.setScalar(Math.max(1e-4, k))); G.put(i, _m);
    }
    for (const m of meshes) m.instanceMatrix.needsUpdate = true;
  }, dispose() { meshes.forEach(m => m.dispose()); dead.forEach(d => d.dispose()); }};
}
