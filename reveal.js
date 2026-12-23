/* Logo reveals for Logo 3D: how the logo arrives at the start of the video and leaves at the end.
   Everything is worked out from the time in the video alone, so preview and export match and the loop closes. */
import * as THREE from 'three';

const TAU = Math.PI * 2, clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), mix = (a, b, t) => a + (b - a) * t, fr = x => x - Math.floor(x);
const h1 = (i, j = 0) => fr(Math.sin(i * 127.1 + j * 311.7 + 5.1) * 43758.5453), io = t => t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2, out3 = t => 1 - Math.pow(1 - t, 3), out5 = t => 1 - Math.pow(1 - t, 5);
const back = (t, s = 1.7) => 1 + (s + 1) * Math.pow(t - 1, 3) + s * Math.pow(t - 1, 2), seg = (x, a, b) => clamp((x - a) / (b - a)), hit = (x, c, w) => x < c ? 0 : Math.exp(-(x - c) / w), step = (a, b, x) => { const t = seg(x, a, b); return t * t * (3 - 2 * t); };

/* id: {n name, d description, col colour of the light, let: true = needs the letters apart} */
export const REVEALS = {
  strike: {n: 'Lightning Strike', d: 'Two flickers, then lightning hits and the logo burns into view.', col: '#6fb6ff'},
  slam: {n: 'Slam', d: 'The logo falls from the camera and slams down with a shock wave.', col: '#ffffff'},
  assemble: {n: 'Assemble', d: 'The letters fly in from all sides and lock together with a flash.', col: '#ffd9a8', let: 1},
  warp: {n: 'Warp Speed', d: 'Light streaks rush past and the logo drops out of warp.', col: '#8fd0ff'},
  spin: {n: 'Power Spin', d: 'The logo spins in from far away and locks into place.', col: '#cfe0ff'},
  gates: {n: 'Gates', d: 'Every letter swings open like a gate, with light behind it.', col: '#ff9a3a', let: 1},
  split: {n: 'Light Gate', d: 'A line of light opens to both sides and leaves the logo behind.', col: '#9fc4ff'},
  flips: {n: 'Flip Board', d: 'Letters tumble over one after the other until they lock.', col: '#ffffff', let: 1},
  lights: {n: 'Lights On', d: 'The logo stands in the dark. A light runs over the edges, then the stage lights come on.', col: '#dfe8ff'},
  scan: {n: 'Laser Scan', d: 'A laser runs across and builds the logo.', col: '#ff2f4f'},
  holo: {n: 'Hologram', d: 'The logo builds up in glowing lines and turns solid.', col: '#35f0ff'},
  liquid: {n: 'Liquid Rise', d: 'Molten metal rises and hardens into the logo.', col: '#ff8a1c'},
  burn: {n: 'Burn In', d: 'Glowing embers eat their way in and leave the logo.', col: '#ff7a14'},
  digital: {n: 'Digital', d: 'Blocks of light flicker on and form the logo.', col: '#5cff9d'},
};
export const REVEAL_GROUPS = [['Power', ['strike', 'slam', 'assemble', 'warp', 'spin']], ['Gates and doors', ['gates', 'split', 'flips']], ['Light', ['lights', 'scan', 'holo']], ['Matter', ['liquid', 'burn', 'digital']]];
export const REVEAL_SET = {id: 'none', dur: 2.4, leave: 'reverse', out: 1.2, amt: 1, shake: .7, own: false, color: '#6fb6ff', order: 'mid', rest: 'after'};
export const revealLetters = r => !!(r && REVEALS[r.id] && REVEALS[r.id].let);
export const revealColor = r => r.own ? r.color : (REVEALS[r.id] || {}).col || '#ffffff';

/* ---------------------------------------------------------------- the mask that builds the logo */
const U = {uRvOn: {value: 0}, uRvK: {value: 1}, uRvW: {value: new THREE.Vector4()}, uRvY: {value: 1}, uRvCell: {value: 0}, uRvE: {value: new THREE.Vector3(.1, 4, 0)}, uRvC: {value: new THREE.Color()}, uRvD: {value: new THREE.Vector4(0, 0, 1, 1)}, uRvInv: {value: new THREE.Matrix4()}, uRvT: {value: 0}, uRvS: {value: new THREE.Vector3(0, .3, 0)}, uRvHot: {value: .5}, uRvDk: {value: 1}};
const FN = `varying vec3 vRv;uniform float uRvOn,uRvK,uRvY,uRvCell,uRvT;uniform vec4 uRvW,uRvD;uniform vec3 uRvE,uRvC,uRvS;uniform float uRvHot,uRvDk;vec3 rvA=vec3(0.);float rvG=0.,rvH=0.;
float rvh(vec3 p){p=fract(p*vec3(.1031,.1030,.0973));p+=dot(p,p.yxz+33.33);return fract((p.x+p.y)*p.z);}
float rvn(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(mix(rvh(i),rvh(i+vec3(1,0,0)),f.x),mix(rvh(i+vec3(0,1,0)),rvh(i+vec3(1,1,0)),f.x),f.y),mix(mix(rvh(i+vec3(0,0,1)),rvh(i+vec3(1,0,1)),f.x),mix(rvh(i+vec3(0,1,1)),rvh(i+vec3(1)),f.x),f.y),f.z);}
float rvF(vec3 P){if(uRvCell>0.)P=(floor(P/uRvCell)+.5)*uRvCell;vec2 q=(P.xy-uRvD.xy)/uRvD.zw;float n=uRvCell>0.?rvh(P*37.+4.):rvn(P*5.)*.55+rvn(P*12.+7.)*.3+rvn(P*29.)*.15;
 return uRvW.x*(q.x*.5+.5)+uRvW.y*(q.y*.5+.5+.05*sin(P.x*7.+uRvT*5.)+.03*sin(P.x*15.-uRvT*7.))+uRvW.z*length(vec2(q.x,q.y*uRvY))/(uRvY>0.?1.2:1.)+uRvW.w*n;}`;
export function patchReveal(m) {
  if (m.userData.rv || !m.isMeshStandardMaterial) return; m.userData.rv = true;
  const b0 = m.onBeforeCompile, k0 = m.customProgramCacheKey ? m.customProgramCacheKey() : '';
  m.onBeforeCompile = function (s, r) {
    if (b0) b0.call(this, s, r); Object.assign(s.uniforms, U);
    s.vertexShader = 'varying vec3 vRv;uniform mat4 uRvInv;\n' + s.vertexShader.replace('#include <project_vertex>', `#include <project_vertex>
 {vec4 rq=vec4(transformed,1.);
 #ifdef USE_INSTANCING
 rq=instanceMatrix*rq;
 #endif
 vRv=(uRvInv*modelMatrix*rq).xyz;}`);
    s.fragmentShader = FN + '\n' + s.fragmentShader.replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>
 if(uRvOn>.5){float f=rvF(vRv);if(f>uRvK)discard;rvG=smoothstep(uRvE.x,0.,uRvK-f);rvG*=rvG;if(uRvE.z>0.){float ln=smoothstep(.35,.5,abs(fract(vRv.y*34.-uRvT*1.5)-.5));rvH=uRvE.z*(.25+.75*ln);}}`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
 if(uRvOn>.5){
 diffuseColor.rgb*=1.-.8*rvH;totalEmissiveRadiance=totalEmissiveRadiance*(1.-rvH)+uRvC*(rvG*uRvE.y+rvH*1.3)+vec3(1.)*pow(rvG,8.)*uRvE.y*uRvHot;}
 if(uRvS.z>0.){float b=(vRv.x+vRv.y*.35-uRvS.x)/uRvS.y,fc=1.-abs(dot(normal,normalize(vViewPosition)));b=exp(-b*b)+.22*exp(-b*b*.12);rvA=mix(uRvC,vec3(1.),.4)*uRvS.z*b*(.02+2.6*fc*fc+.5*pow(max(0.,normal.y),2.));}`)
      .replace('#include <opaque_fragment>', 'if(uRvOn>.5)outgoingLight=outgoingLight*uRvDk+rvA;\n#include <opaque_fragment>');
  };
  m.customProgramCacheKey = () => k0 + '|rv'; m.needsUpdate = true;
}

/* ---------------------------------------------------------------- light, bolts, rings, sparks */
const ADD = {transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide};
const VQ = 'varying vec2 vQ;void main(){vQ=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}';
const smat = (f, u = {}, v = VQ) => new THREE.ShaderMaterial({...ADD, uniforms: {uC: {value: new THREE.Color()}, uB: {value: 0}, ...u}, vertexShader: v, fragmentShader: 'varying vec2 vQ;uniform vec3 uC;uniform float uB;' + f});
function boltPath(seed, a, b, rough, lv = 6) {
  let P = [a, b], r = rough; for (let l = 0; l < lv; l++) { const Q = [P[0]]; for (let i = 1; i < P.length; i++) { const A = P[i - 1], B = P[i], m = A.clone().lerp(B, .5); m.x += (h1(i, l + seed * 13) - .5) * r; m.y += (h1(i, l + seed * 13 + 50) - .5) * r * .35; m.z += (h1(i, l + seed * 13 + 90) - .5) * r * .5; Q.push(m, B); } P = Q; r *= .52; } return P;
}
function ribbon(list) {   /* list of [points, width]: flat strips facing the front, bright in the middle */
  const p = [], u = [], ix = [];
  for (const [P, w] of list) { const o = p.length / 3; P.forEach((q, i) => { const a = P[Math.max(0, i - 1)], b = P[Math.min(P.length - 1, i + 1)], dx = b.x - a.x, dy = b.y - a.y, l = Math.hypot(dx, dy) || 1, k = w * (1 - .75 * i / P.length); for (const s of [-1, 1]) { p.push(q.x - dy / l * k * s, q.y + dx / l * k * s, q.z); u.push(s * .5 + .5, i / (P.length - 1)); } if (i) { const c = o + i * 2; ix.push(c - 2, c - 1, c, c - 1, c + 1, c); } }); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(u, 2)); g.setIndex(ix); return g;
}
export function makeRevealFx() {
  const group = new THREE.Group(), own = []; group.visible = false; const add = (g, m, ro = 6) => { const q = new THREE.Mesh(g, m); q.frustumCulled = false; q.renderOrder = ro; q.visible = false; group.add(q); own.push(g, m); return q; };
  const plane = new THREE.PlaneGeometry(2, 2);
  const flash = add(plane, smat('void main(){float r=length(vQ);float a=pow(max(0.,1.-r),2.2);gl_FragColor=vec4(mix(uC,vec3(1.),a*a*.35)*a*uB,a*min(1.,uB));}'), 1);
  const rays = add(plane, smat('uniform float uT;float h(float n){return fract(sin(n)*43758.5);}float n1(float x){float i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(h(mod(i,24.)),h(mod(i+1.,24.)),f);}void main(){float r=length(vQ),a=(atan(vQ.y,vQ.x)/6.2831853+.5)*24.;float s=n1(a+uT)*n1(24.-a+uT*.7);float k=pow(max(0.,1.-r),1.6)*smoothstep(.02,.2,r)*s*1.8;gl_FragColor=vec4(uC*k*uB,k*min(1.,uB));}', {uT: {value: 0}}), 1);
  const ring = add(plane, smat('uniform float uR,uW;void main(){float r=length(vQ),d=(r-uR)/uW;float k=d>0.?exp(-d*d*5.):exp(-d*d*5.)*.7+exp(d*.55)*.30;k*=smoothstep(1.,.9,r);gl_FragColor=vec4(mix(uC,vec3(1.),k*.45)*k*uB,k*min(1.,uB));}', {uR: {value: 0}, uW: {value: .05}}), 5);
  const barF = 'void main(){float x=abs(vQ.x),y=abs(vQ.y),e=smoothstep(1.,.55,y);float core=exp(-x*x*900.)*3.,hz=exp(-x*7.)*.55;float k=(core+hz)*e;gl_FragColor=vec4((uC*k+vec3(1.)*core*e*.7)*uB,min(1.,k)*min(1.,uB));}', bars = [0, 1].map(() => add(plane, smat(barF)));
  const bolts = [0, 1, 2].map(i => { const top = new THREE.Vector3((h1(i, 3) - .5) * 1.6, 3.1, -.25 + i * .12), end = new THREE.Vector3((h1(i, 4) - .5) * .5, -.05, .06), P = boltPath(i + 1, top, end, 1.15), L = [[P, .10]]; for (let j = 0; j < 7; j++) { const s = P[Math.floor((.12 + .8 * h1(i, j + 20)) * P.length)], d = (h1(i, j + 40) - .5) * 2.6; L.push([boltPath(i * 9 + j + 5, s, s.clone().add(new THREE.Vector3(d, -.25 - .6 * h1(i, j + 60), 0)), .4, 5), .045]); } for (let j = 0; j < 6; j++) { const a = Math.PI * (j / 5) - .1; L.push([boltPath(i * 7 + j + 90, end, end.clone().add(new THREE.Vector3(Math.cos(a) * 1.5 * (.6 + h1(i, j)), (h1(i, j + 9) - .5) * .9, 0)), .35, 5), .038]); }
    return add(ribbon(L), smat('void main(){float x=abs(vQ.x);float c=smoothstep(.34,.12,x),k=pow(1.-x,2.);gl_FragColor=vec4((uC*k*2.2+vec3(1.)*c*3.)*uB,min(1.,k+c)*min(1.,uB));}')); });
  /* sparks: thrown out, pulled down, stretched along their way */
  const NS = 260, sg = new THREE.InstancedBufferGeometry(); sg.index = plane.index; sg.attributes.position = plane.attributes.position; sg.attributes.uv = plane.attributes.uv; const sd = new Float32Array(NS * 4); for (let i = 0; i < NS * 4; i++) sd[i] = h1(i, 71); sg.setAttribute('aS', new THREE.InstancedBufferAttribute(sd, 4)); sg.instanceCount = NS;
  const sparks = add(sg, smat('varying float vL;void main(){float a=exp(-vQ.x*vQ.x*3.-vQ.y*vQ.y*4.)*vL;gl_FragColor=vec4(mix(uC,vec3(1.),vL*.6)*a*uB*2.5,a*min(1.,uB));}', {uT: {value: 0}, uD: {value: new THREE.Vector2(1, .4)}, uV: {value: 1}, uM: {value: 0}, uX: {value: 0}},
    `attribute vec4 aS;uniform float uT,uV,uM,uX;uniform vec2 uD;varying vec2 vQ;varying float vL;vec3 at(float t){float a=aS.x*6.2831853,sp=uV*(.6+2.6*aS.y*aS.y);vec3 o,v;if(uM<.5){o=vec3(cos(a)*uD.x*.25,sin(a)*uD.y*.3,.1);v=vec3(cos(a)*sp*1.25,sin(a)*sp*.8+.5,(aS.z-.35)*sp);}else if(uM<1.5){o=vec3(uX,(aS.y*2.-1.)*uD.y,.05);v=vec3(-(.3+aS.x*1.4),(aS.z-.4)*1.6,(aS.w-.3)*1.1)*uV;}else{o=vec3((aS.x*2.-1.)*uD.x*1.1,(aS.y*2.-1.)*uD.y,.08);v=vec3((aS.z-.5)*.35,.35+.7*aS.w,(aS.z-.4)*.4)*uV;}
     float k=(1.-exp(-t*1.7))/1.7;return o+v*k+vec3(0.,(uM>1.5?.12:-.95)*t*t,0.);}
    void main(){vQ=uv*2.-1.;float life=.45+1.*aS.w,t0=uM<.5?0.:aS.z*(uM<1.5?.35:1.1),t=uM<.5?uT:mod(uT-t0,life);bool on=uT>=t0&&(uM<.5?t<life:true);float l=clamp(1.-t/life,0.,1.);vL=on?l*(.4+.6*step(.3,fract(aS.x*7.+t*9.*aS.y))):0.;vec4 A=modelViewMatrix*vec4(at(t),1.),B=modelViewMatrix*vec4(at(max(0.,t-.035)),1.);vec2 d=A.xy-B.xy;float L=length(d);d=L>1e-5?d/L:vec2(1.,0.);float w=(.006+.010*aS.z)*(on?1.:0.);vec2 q=d*vQ.x*(w+L*.7)+vec2(-d.y,d.x)*vQ.y*w;A.xy+=q;gl_Position=projectionMatrix*A;}`), 7);
  /* streaks of light that rush past the camera */
  const NL = 150, lg = new THREE.InstancedBufferGeometry(); lg.index = plane.index; lg.attributes.position = plane.attributes.position; lg.attributes.uv = plane.attributes.uv; lg.setAttribute('aS', new THREE.InstancedBufferAttribute(sd.slice(0, NL * 4), 4)); lg.instanceCount = NL;
  const streak = add(lg, smat('varying float vL;void main(){float a=(1.-abs(vQ.y))*smoothstep(-1.,.8,vQ.x)*smoothstep(1.,.9,vQ.x)*vL;gl_FragColor=vec4(mix(uC,vec3(1.),.35)*a*uB*1.6,a*min(1.,uB));}', {uT: {value: 0}, uL: {value: 1}},
    'attribute vec4 aS;uniform float uT,uL;varying vec2 vQ;varying float vL;void main(){vQ=uv*2.-1.;float a=aS.x*6.2831853,r=.75+3.2*aS.y,z=-16.+mod(aS.z*24.+uT*26.,24.);vL=smoothstep(-16.,-8.,z);vec3 c=vec3(cos(a)*r,sin(a)*r,z+vQ.x*(.4+1.8*aS.w)*uL),t=vec3(-sin(a),cos(a),0.)*vQ.y*(.006+.012*aS.w);gl_Position=projectionMatrix*modelViewMatrix*vec4(c+t,1.);}'), 2);
  const put = (m, b, c) => { m.visible = b > .003; m.material.uniforms.uB.value = b; m.material.uniforms.uC.value.copy(c); };
  return {group, dispose() { own.forEach(o => o.dispose()); group.removeFromParent(); },
    draw(f, dim, col) {
      const c = new THREE.Color(col); group.visible = true; const W = dim.w / 2, H = dim.h / 2;
      put(flash, f.flash, c); flash.scale.set(W * 1.9 + .8, H * 2.4 + 1, 1); flash.position.set(f.fx || 0, 0, -dim.d / 2 - .12);
      put(rays, f.rays, c); rays.scale.setScalar(W * 1.7 + 1.1); rays.position.z = -dim.d / 2 - .16; rays.material.uniforms.uT.value = f.t * 1.1;
      put(ring, f.ringB, c); ring.scale.setScalar(W * 2 + 1.6); ring.position.z = -dim.d / 2 - .05; ring.material.uniforms.uR.value = f.ring * .95; ring.material.uniforms.uW.value = .03 + .11 * f.ring;
      bars.forEach((b, i) => { put(b, i ? f.bar2 : f.bar, c); b.scale.set(.55, H * 1.5 + .35, 1); b.position.set(i ? -f.barX : f.barX, 0, dim.d / 2 + .06); if (f.barH) { b.rotation.z = Math.PI / 2; b.scale.y = W * 1.2 + .3; b.position.set(0, f.barX, dim.d / 2 + .06); } else b.rotation.z = 0; });
      bolts.forEach((b, i) => put(b, i === f.boltI ? f.bolt : 0, c)); put(sparks, f.sparkT >= 0 ? f.sparkB : 0, c); const s = sparks.material.uniforms; s.uT.value = Math.max(0, f.sparkT); s.uD.value.set(W, H); s.uM.value = f.sparkM; s.uX.value = f.barX; s.uV.value = f.sparkV;
      put(streak, f.streak, c); streak.material.uniforms.uT.value = f.t; streak.material.uniforms.uL.value = f.streakL;
    }};
}

/* ---------------------------------------------------------------- what happens when */
const ZERO = () => ({on: false, x: 1, k: 1, vis: 1, w: [0, 0, 0, 0], y: 1, cell: 0, edge: .1, eAmt: 4, lines: 0, hot: .5, sw: 0, dk: 1, flash: 0, fx: 0, rays: 0, ring: 0, ringB: 0, bar: 0, bar2: 0, barX: 0, barH: 0, bolt: 0, boltI: 0, sparkT: -1, sparkB: 0, sparkM: 0, sparkV: 1, streak: 0, streakL: 1, shake: 0, main: 1, rim: 1, g: null, rest: 1, t: 0, leaving: false});
/* state of the reveal at second t of a video of D seconds */
export function revealAt(r, t, D, loop, dim) {
  const f = ZERO(); if (!REVEALS[r.id]) return f;
  const A = Math.min(r.dur, D * .55), Z = r.leave === 'stay' ? 0 : Math.min(r.out, D * .3), amt = r.amt; f.t = t; let x = t < A ? t / A : 1, id = r.id; const W = dim.w / 2;
  if (Z && t > D - Z) { const y = clamp((D - t) / Z); f.leaving = true;
    if (r.leave === 'fade') { f.on = true; f.x = y; f.w = [0, 0, 0, 1]; f.k = mix(-.02, 1.02, io(y)); f.eAmt = 3; f.edge = .10; f.vis = y > .001 ? 1 : 0; f.rest = io(clamp(y * 1.6 - .6)); f.sparkM = 2; f.sparkB = .8 * amt * step(0, .3, y) * step(1, .8, y); f.sparkT = (1 - y) * Z + .4; return f; }
    if (r.leave === 'flash') { const u = 1 - y, h = .55; f.on = true; f.x = y; f.vis = u < h ? 1 : 0; const s = 1 + .10 * Math.pow(clamp(u / h), 3); f.g = {s: [s, s, s]}; f.flash = (u < h ? Math.pow(u / h, 6) : Math.pow(1 - (u - h) / (1 - h), 2)) * 2.4 * amt; f.rays = f.flash * .7; f.ring = out3(seg(u, h, 1)); f.ringB = u > h ? 1.4 * Math.pow(1 - seg(u, h, 1), 1.5) * amt : 0; f.rest = u < h ? 1 : 0; return f; }
    x = y; }
  if (x >= 1) return f;
  f.on = true; f.x = x; f.rest = back(seg(x, .74, 1), 1.2); const L = f.leaving ? .35 : 1, T = f.leaving ? 0 : A, since = c => (x - c) * T;
  switch (id) {
    case 'strike': { const h = .34; f.w = [0, 0, .62, .38]; f.k = x < h ? -1 : mix(-.02, 1.04, out3(seg(x, h, .82))); f.edge = .16; f.eAmt = 7 * amt * L; f.bolt = f.leaving ? 0 : (hit(x, .07, .018) * .6 + hit(x, .19, .022) * .8 + hit(x, h, .035) * 1.6 * (x > h + .02 && x < h + .035 ? .4 : 1)); f.boltI = x < .19 ? 1 : x < h ? 2 : 0; f.flash = (.35 * hit(x, .07, .03) + .5 * hit(x, .19, .035) + 1.9 * hit(x, h, .09)) * amt * L; f.rays = hit(x, h, .13) * 1.2 * amt * L; f.ring = out3(seg(x, h, h + .42)); f.ringB = x > h ? 1.2 * Math.pow(1 - seg(x, h, h + .42), 1.6) * amt * L : 0; f.sparkT = since(h); f.sparkB = amt * L; f.sparkV = 1.2; f.shake = hit(x, h, .09) * L; const s = 1 + .16 * hit(x, h, .10); f.g = {s: [s, s, s]}; f.vis = x > h ? 1 : 0; break; }
    case 'slam': { const h = .40, u = seg(x, 0, h), z = 5.2 * (1 - Math.pow(u, 2.6)), b = x > h ? Math.exp(-(x - h) * 9) * Math.cos((x - h) * 30) : 0; f.g = {p: [0, 0, z - .22 * b * amt], r: [.75 * (1 - u) + .05 * b, (1 - u) * -.7, (1 - u) * .28], s: [1 + .06 * b, 1 - .05 * b, 1]}; f.vis = x > .03 ? 1 : 0; f.flash = 1.7 * hit(x, h, .07) * amt * L; f.ring = out3(seg(x, h, h + .45)); f.ringB = x > h ? 1.7 * Math.pow(1 - seg(x, h, h + .45), 1.5) * amt * L : 0; f.sparkT = since(h); f.sparkB = amt * L; f.sparkV = 1.5; f.shake = 1.5 * hit(x, h, .10) * L; break; }
    case 'assemble': { const h = .66; f.flash = 1.6 * hit(x, h, .08) * amt * L; f.rays = 1.1 * hit(x, h, .12) * amt * L; f.ring = out3(seg(x, h, 1)); f.ringB = x > h ? 1.1 * Math.pow(1 - seg(x, h, 1), 1.5) * amt * L : 0; f.sparkT = since(h); f.sparkB = amt * L; f.shake = .8 * hit(x, h, .07) * L; const s = 1 + .07 * hit(x, h, .08); f.g = {s: [s, s, s]}; break; }
    case 'warp': { const h = .55, u = seg(x, .12, h), z = -30 * Math.pow(1 - out5(u), 1.4), q = 1 + 3.2 * Math.pow(1 - u, 3); f.g = {p: [0, 0, z], s: [1, 1, q]}; f.vis = x > .12 ? 1 : 0; f.streak = step(0, .10, x) * (1 - step(h - .06, h + .16, x)) * 1.5 * amt; f.streakL = .3 + 2.2 * (1 - step(h - .1, h + .1, x)); f.flash = (1.5 * hit(x, h - .05, .09) + .5 * step(0, .1, x) * (1 - step(.1, .3, x))) * amt * L; f.rays = hit(x, h - .05, .13) * amt * L; f.ring = out3(seg(x, h - .05, .95)); f.ringB = x > h - .05 ? .9 * Math.pow(1 - seg(x, h - .05, .95), 1.6) * amt * L : 0; f.shake = (.25 * (1 - step(h - .1, h, x)) + .7 * hit(x, h - .05, .08)) * L; break; }
    case 'spin': { const h = .72, u = out3(seg(x, 0, h)), a = -TAU * 3 * (1 - u); f.g = {p: [0, 0, -5 * Math.pow(1 - u, 2)], r: [.35 * (1 - u), a + .07 * hit(x, h, .08) * Math.sin((x - h) * 60), 0], s: [mix(.02, 1, step(0, .35, x)), mix(.02, 1, step(0, .35, x)), mix(.02, 1, step(0, .35, x))]}; f.vis = x > .01 ? 1 : 0; f.flash = 1.3 * hit(x, h - .04, .07) * amt * L; f.ring = out3(seg(x, h - .04, 1)); f.ringB = x > h - .04 ? Math.pow(1 - seg(x, h - .04, 1), 1.5) * amt * L : 0; f.sparkT = since(h - .04); f.sparkB = .7 * amt * L; f.shake = .5 * hit(x, h - .04, .06) * L; break; }
    case 'gates': f.flash = (1.1 * step(0, .16, x) * (1 - step(.35, .95, x)) + .12 * (1 - x)) * amt; f.rays = 1.7 * step(.02, .2, x) * (1 - step(.4, 1, x)) * amt; f.sparkM = 2; f.sparkT = since(0); f.sparkB = .8 * amt * L * (1 - step(.6, 1, x)); break;
    case 'split': { const h = .16, u = io(seg(x, h, .9)); f.w = [0, 0, 1, 0]; f.y = 0; f.k = x < h ? -1 : u * 1.06; f.edge = .10; f.eAmt = 5 * amt; f.barX = u * W * 1.06; f.bar = 1.5 * step(0, .12, x) * (1 - step(.82, 1, x)); f.bar2 = x < h ? 0 : f.bar; f.flash = .7 * f.bar * (1 - u) * amt; f.sparkM = 0; f.sparkT = since(h); f.sparkB = .7 * amt * L; f.vis = x > h ? 1 : 0; break; }
    case 'flips': f.sparkT = -1; f.flash = .8 * hit(x, .86, .06) * amt * L; f.shake = .35 * hit(x, .86, .05) * L; break;
    case 'lights': { const on = .66, fl = x > .56 && x < on ? (h1(Math.floor(x * 90), 3) > .55 ? .5 : 0) : 0; f.main = x < on ? .06 + fl * .5 : mix(1.35, 1, seg(x, on, 1)); f.rim = x < on ? .03 + 1.5 * step(.05, .3, x) * amt : mix(1.8, 1, seg(x, on, 1)); f.bar = 0; f.w = [1, 0, 0, 0]; f.k = 2; const q = seg(x, .08, .55); f.barX = mix(-W * 1.25, W * 1.25, io(q)); f.sw = 5 * Math.sin(Math.PI * q) * amt; f.rim = x < on ? .05 : f.rim; f.dk = x < on ? .06 + fl : mix(1.35, 1, seg(x, on, 1)); f.flash = .10 * Math.sin(Math.PI * q) * amt; f.fx = f.barX * .8; f.flash += .75 * hit(x, on, .10) * amt * L; f.rays = .6 * hit(x, on, .15) * amt * L; break; }
    case 'scan': { const u = io(seg(x, .08, .86)); f.w = [1, 0, 0, .06]; f.k = mix(-.02, 1.08, u); f.edge = .09; f.eAmt = 8 * amt; f.barX = mix(-W * 1.05, W * 1.10, u); f.bar = 1.7 * step(0, .08, x) * (1 - step(.86, .97, x)); f.flash = .16 * f.bar; f.fx = f.barX * .8; f.sparkM = 1; f.sparkT = since(.10); f.sparkB = 1.2 * amt * (1 - step(.80, .92, x)); f.sparkV = 1.2; break; }
    case 'holo': { const u = seg(x, .05, .62); f.w = [0, 1, 0, .05]; f.k = mix(-.05, 1.14, u); f.edge = .10; f.eAmt = 6 * amt; f.lines = (1 - step(.66, .98, x)) * (.82 + .18 * Math.sin(t * 61)) * (h1(Math.floor(t * 24), 8) > .9 ? .55 : 1); f.barH = 1; f.barX = mix(-dim.h * .53, dim.h * .56, u); f.bar = 1.1 * step(0, .06, x) * (1 - step(.60, .72, x)); f.flash = .3 * (1 - step(.7, 1, x)) * step(0, .1, x) * amt; f.sparkM = 2; f.sparkT = since(0); f.sparkB = .7 * amt * (1 - step(.6, .8, x)); break; }
    case 'liquid': { const u = io(seg(x, .02, .82)); f.w = [0, 1, 0, .05]; f.k = mix(-.09, 1.14, u); f.edge = mix(.55, .10, step(.55, 1, x)); f.eAmt = 2.6 * amt * (1 - step(.80, 1, x)); f.hot = .12; f.flash = .32 * step(0, .1, x) * (1 - step(.7, 1, x)) * amt; f.sparkM = 2; f.sparkT = since(0); f.sparkB = amt * (1 - step(.75, .95, x)); break; }
    case 'burn': { f.w = [.25, 0, 0, .9]; f.k = mix(-.02, 1.15, seg(x, 0, .96)); f.edge = .11; f.eAmt = 4 * amt; f.hot = .25; f.sparkM = 2; f.sparkT = since(0); f.sparkB = 1.5 * amt * step(0, .1, x) * (1 - step(.8, 1, x)); f.flash = .18 * step(0, .15, x) * (1 - step(.6, 1, x)) * amt; break; }
    case 'digital': { f.cell = .085; f.w = [.35, 0, 0, .65]; f.k = mix(-.02, 1.02, seg(x, 0, .9)); f.edge = .14; f.eAmt = 5 * amt; const s = Math.floor(t * 24), j = h1(s, 2) > .72 && x < .85 ? 1 : 0; f.g = {p: [(h1(s, 5) - .5) * .12 * j * amt, 0, 0]}; f.flash = .4 * j * amt; break; }
  }
  return f;
}
export function applyReveal(f, dim, center, col, inv) {
  U.uRvOn.value = f.on && (f.w[0] || f.w[1] || f.w[2] || f.w[3]) ? 1 : 0; U.uRvK.value = f.k; U.uRvW.value.set(...f.w); U.uRvY.value = f.y; U.uRvCell.value = f.cell; U.uRvE.value.set(f.edge, f.eAmt, f.lines); U.uRvC.value.set(col); U.uRvD.value.set(center.x, center.y, dim.w / 2, dim.h / 2); U.uRvInv.value.copy(inv).invert(); U.uRvT.value = f.t; U.uRvS.value.set(f.barX, .30, f.sw || 0); U.uRvHot.value = f.hot ?? .5; U.uRvDk.value = f.dk ?? 1;
}
/* the move of one letter; g is its group, c its centre, i of n */
export function revealPose(r, f, g, c, w, h, i, n, order) {
  if (!f.on || f.x >= 1 || (f.leaving && r.leave !== 'reverse')) return; const x = f.x, k0 = n > 1 ? i / (n - 1) : .5, q = order === 'rtl' ? 1 - k0 : order === 'mid' ? Math.abs(k0 * 2 - 1) : order === 'random' ? h1(i, 9) : k0, a = Math.max(.25, r.amt), sc = v => g.scale.multiplyScalar(Math.max(1e-4, v));
  if (r.id === 'gates') { const u = seg(x, .08 + q * .30, .62 + q * .34), e = back(u, 1.1), s = k0 < .5 ? -1 : k0 > .5 ? 1 : i % 2 ? 1 : -1, an = s * 1.62 * (1 - e); g.rotation.y += an; g.position.x += s * w / 2 * (1 - Math.cos(an)); g.position.z += s * w / 2 * Math.sin(an); sc(step(0, .06, x - q * .1)); }
  else if (r.id === 'flips') { const u = seg(x, q * .46, .40 + q * .46), e = back(out3(u), 1.3), an = -TAU * 1.25 * (1 - e); g.rotation.x += an; g.position.y += .55 * a * Math.pow(1 - u, 2); sc(step(0, .22, u)); }
  else if (r.id === 'assemble') { const u = seg(x, .02 + h1(i, 6) * .16, .66), e = 1 - Math.pow(1 - u, 2.2) * (1 - .0 * u), d = 1 - (u < 1 ? 1 - Math.pow(1 - u, 2.6) : 1), an = TAU * h1(i, 1); g.position.x += (Math.cos(an) * 4.4 + c.x * 1.2) * d * a; g.position.y += Math.sin(an) * 3 * d * a; g.position.z += (h1(i, 2) * 5 - 1.2) * d * a; g.rotation.x += (h1(i, 3) - .5) * 13 * d; g.rotation.y += (h1(i, 4) - .5) * 15 * d; g.rotation.z += (h1(i, 5) - .5) * 7 * d; sc(step(0, .25, u)); }
}
