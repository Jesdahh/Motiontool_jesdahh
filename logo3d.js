/* Logo 3D: turns a logo PNG into a real extruded 3D object, animates it and exports video.
   Part of the Motion Poster web tool. index.html loads this module only when the user opens
   the Logo 3D tool, so the PSD tool stays light. Static files only: no backend, no build step.
   Libraries: three.js r187, next to this file (see LICENSES.md). */
import * as THREE from 'three';
import {EffectComposer} from 'three/addons/EffectComposer.js';
import {RenderPass} from 'three/addons/RenderPass.js';
import {ShaderPass} from 'three/addons/ShaderPass.js';
import {UnrealBloomPass} from 'three/addons/UnrealBloomPass.js';
import {OutputPass} from 'three/addons/OutputPass.js';
import {BokehPass} from 'three/addons/BokehPass.js';
import {Pass, FullScreenQuad} from 'three/addons/Pass.js';
import {Reflector} from 'three/addons/Reflector.js';
import {toCreasedNormals, mergeGeometries} from 'three/addons/BufferGeometryUtils.js';
import {TransformControls} from 'three/addons/TransformControls.js';
import {LED_THEMES, LED_COLS, LED_LIGHT, buildLed} from './ledscene.js';
import {PART_GROUPS, PART_LIST, PART_SET, FLY_GROUPS, FLY_LIST, FEST_FLY, FLY_SET, FLY_MODES, SIZE_FX, buildParts, buildFly} from './weather.js';
import {FEST_COIL, auraNeeds, loadAuraPart, AURA_KINDS, AURA_GROUPS, AURA_METALS, AURA_MOVES, AURA_INFO, hasAura, buildAura, tuneAura, outline} from './aura.js';
import {alphaCodec, encodeAlpha} from './webm-alpha.js';
import {LIB, LIB_GROUPS, HAND_STYLES, GELS, loadLib, solidOf, paintsTwo } from './models3d.js';
import {carveGeo} from './carve.js';
import {GRADS, gradCss, paintArt, TEXTURES, isNew, texture, lay, OWN, buildOwn, FINISHES, SURF, loadPhoto, isPhoto, wornEdge, tornField} from './paint.js';
import {solidMap, places, wholeLetters, sweepScraps, joinedShapes, openLetters, spread} from './letters.js';
import {SH, installShade, shadeScene, mirrorScene, tagSolid, setGlows, setHeat, setShocks} from './shade.js';
import {REVEALS, REVEAL_GROUPS, REVEAL_SET, revealLetters, revealColor, patchReveal, makeRevealFx, revealAt, applyReveal, revealPose} from './reveal.js';

installShade();

/* ---------------------------------------------------------------- utilities */
const TAU = Math.PI * 2;
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const lerp = (a, b, t) => a + (b - a) * t;
const sstep = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const fract = x => x - Math.floor(x);
const easeIO = x => x < .5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
const easeOutQ = x => 1 - Math.pow(1 - x, 3);
const easeOutBack = x => { const c = 1.70158; return 1 + (c + 1) * Math.pow(x - 1, 3) + c * Math.pow(x - 1, 2); };
/* Every label goes through T() so the UI can be translated (for example to Khmer) by filling
   window.L3D_STRINGS = {'Choose file': '…'} before the tool opens. */
const T = s => (window.L3D_STRINGS && window.L3D_STRINGS[s]) || s;
const esc = s => String(s).replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
const deep = o => o === undefined ? undefined : JSON.parse(JSON.stringify(o));
const sleep = ms => new Promise(r => setTimeout(r, ms));
/* Phones and tablets: iOS closes a page that takes too much memory or keeps the graphics chip busy too long, and the page starts again.
   LITE 0: computer, nothing changes. LITE 1: phone, the same picture with small buffers. LITE 2: phone safe mode, switched on by itself after such a restart. */
const PHONE = /iPhone|iPad|iPod|Android|Mobi/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
function rng(seed) { let a = seed >>> 0; return () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
function merge(dst, src) {
  for (const k in src) {
    const v = src[k];
    if (v && typeof v === 'object' && !Array.isArray(v) && dst[k] && typeof dst[k] === 'object' && !Array.isArray(dst[k])) merge(dst[k], v);
    else dst[k] = deep(v);
  }
  return dst;
}
const getP = (o, p) => p.split('.').reduce((a, k) => a == null ? a : a[k], o);
function setP(o, p, v) { const ks = p.split('.'); let a = o; for (let i = 0; i < ks.length - 1; i++) a = a[ks[i]] ?? (a[ks[i]] = {}); a[ks[ks.length - 1]] = v; }
const lsGet = k => { try { return localStorage.getItem(k); } catch (e) { return null; } };
let LITE = PHONE ? 1 : 0, GUARD = '';
/* a note left while something heavy runs. Still there at the next visit: the page was closed by the phone in the middle of it */
const guard = what => { if (!PHONE) return; GUARD = what || ''; try { if (GUARD && !document.hidden) localStorage.setItem('l3d.busy', GUARD); else localStorage.removeItem('l3d.busy'); } catch (e) { } };
if (PHONE) { addEventListener('pagehide', () => { try { localStorage.removeItem('l3d.busy'); } catch (e) { } }); document.addEventListener('visibilitychange', () => guard(GUARD)); }
const lsSet = (k, v) => { try { localStorage.setItem(k, v); return true; } catch (e) { return false; } };
function canvas(w, h) { const c = document.createElement('canvas'); c.width = Math.max(1, w | 0); c.height = Math.max(1, h | 0); return c; }
function download(blob, name) { const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 4000); }
const cleanName = s => (String(s || 'logo').replace(/\.[a-z0-9]+$/i, '').replace(/[^a-z0-9\-_]+/gi, '-').replace(/^-+|-+$/g, '').toLowerCase() || 'logo').slice(0, 40);

/* small IndexedDB key/value store: keeps the last logo between visits */
const IDB = {
  db: null,
  open() {
    if (this.db) return Promise.resolve(this.db);
    return new Promise((res, rej) => {
      try {
        const r = indexedDB.open('logo3d', 1);
        r.onupgradeneeded = () => r.result.createObjectStore('kv');
        r.onsuccess = () => { this.db = r.result; res(this.db); };
        r.onerror = () => rej(r.error);
      } catch (e) { rej(e); }
    });
  },
  async get(k) { try { const db = await this.open(); return await new Promise((res) => { const q = db.transaction('kv').objectStore('kv').get(k); q.onsuccess = () => res(q.result); q.onerror = () => res(null); }); } catch (e) { return null; } },
  async set(k, v) { try { const db = await this.open(); await new Promise((res) => { const tx = db.transaction('kv', 'readwrite'); tx.objectStore('kv').put(v, k); tx.oncomplete = res; tx.onerror = res; }); } catch (e) { /* private mode: fine */ } },
};

/* ---------------------------------------------------------------- settings */
const SIZES = [['1080x1080', '1:1 Square'], ['1080x1350', '4:5 Post'], ['1080x1920', '9:16 Story'], ['1920x1080', '16:9 Wide'], ['custom', 'Custom']];
const LED_SIZES = [['1920x1080', '16:9 Full HD'], ['3840x1080', '32:9 LED wall'], ['2560x1080', '21:9 Ultra-wide'], ['1920x640', '3:1 LED strip'], ['3840x2160', '16:9 4K']];
const DEF = {
  v: 1,
  obj: {colorMode: 'original', color: '#4aa0e6', shape: 'flat', depth: .16, smooth: .65, detail: .25, zoom: 1, rot: 0, two: false, side: '#ff2a2a', glow: .6, torn: 0, removeBg: true, sens: 35, edge: 'auto'},
  parts: {on: true, split: .5, items: {}, cut: 2, join: false},   /* cut 2: sharp outline and whole letters; 1: as projects made before this had it */
  models: {},
  reveal: {...REVEAL_SET},
  led: {id: 'none', c1: '', c2: '', props: .8, motion: 1, dots: .7, glow: 1, back: null},   /* back: the light and mirror floor to return to when the scene goes off */
  view: {az: 0, el: 0},
  bg: {type: 'gradient', color: '#15161b', g1: '#34353f', g2: '#09090c', gType: 'radial', shadow: true, shadowAmt: .6, reflect: false, reflectAmt: .45, reflectBlur: .3},
  mat: {id: 'original', rough: .5, metal: 0, shine: .35, swipe: 0, exact: false, film: 0, glow: 0},
  tex: {id: 'none', scale: 2, relief: .35, asColor: false, cover: 0, turn: 0, edge: 0, mirror: null},
  paint: {stops: [{c: '#ffd36b', p: 0}, {c: '#ff5f6d', p: .5}, {c: '#7b2ff7', p: 1}], type: 'straight', angle: 90, flip: false, each: false, mix: .6, zoom: 1, x: 0, y: 0, turn: 0},
  anim: {sub: 'object', obj: 'sway', speed: 1, amt: 1, bpm: 120, cam: 'slow', camSpeed: 1, letters: {id: 'none', speed: 1, amt: 1, gap: .5, order: 'ltr'},
    custom: {on: false, mode: 'loop', tracks: {rotY: [], rotX: [], posY: [], scale: [], camOrbit: [], camDist: []}}},
  fx: {look: 'clean', lookAmt: 1, light: 'studio', lightAmt: 1,
    coils: {snake: 0, chain: 0, barbed: 0, rings: 0, halo: 0}, auraMetal: 'auto', auraOwn: false, auraGlow: '#8a2bff', auraBright: 1, auraShine: 0, auraPos: {}, auraVar: {seed: {}, move: {}, wild: .7, place: true, scale: true, motion: true, places: 1},
    parts: Object.fromEntries(PART_LIST.map(q => [q[0], 0])), partSet: {...PART_SET},
    fly: Object.fromEntries(FLY_LIST.map(q => [q[0], 0])), flySize: 1, flySet: {...FLY_SET},
    grade: {exposure: 1, contrast: 0, saturation: 0, tint: '#ff9a5c', tintAmt: 0, preset: 'none'},
    cam: {dof: 0, mblur: .5, shake: 0, ca: 0, flare: 0},
    shade: {shadow: .85, contact: .8, glow: 1, mirror: .85}, bloom: .35, bloomSafe: 0, vignette: .25, fog: 0, fogGlow: false, grain: .04, sweep: 0},
  ex: {size: '1080x1080', w: 1080, h: 1080, quality: 'high', render: 'high', dur: 10, fps: 30, loop: true, format: 'mp4', key: 'green', many: ['1080x1080', '1080x1920', '1920x1080']},
};
let S = deep(DEF);

/* ---------------------------------------------------------------- styles */
const CSS = `
#l3d{position:fixed;inset:0;z-index:20;display:flex;flex-direction:column;color:var(--ink,#efeef3);
  background:radial-gradient(140% 90% at 50% -10%,#2a2b33 0%,#15161b 50%,#0c0c0f 100%);font:15px/1.45 system-ui,-apple-system,"Segoe UI",Roboto,sans-serif}
#l3d *{box-sizing:border-box;min-width:0}
#l3d button,#l3d input,#l3d select{font:inherit;color:inherit}
#l3d .l3top{display:flex;align-items:center;gap:8px;padding:8px 12px;padding-top:max(8px,env(safe-area-inset-top));border-bottom:1px solid rgba(255,255,255,.06);background:rgba(16,17,21,.75);backdrop-filter:blur(14px);-webkit-backdrop-filter:blur(14px);flex:0 0 auto}
#l3d .l3sp{flex:1}
#l3d .l3btn{display:inline-flex;align-items:center;justify-content:center;gap:6px;min-height:40px;padding:8px 16px;border-radius:999px;border:1px solid rgba(255,255,255,.1);
  background:linear-gradient(180deg,#30313a,#24252c);cursor:pointer;font-weight:650;white-space:nowrap;box-shadow:0 1px 0 rgba(255,255,255,.06) inset,0 4px 14px rgba(0,0,0,.25);transition:transform .08s,background .15s}
#l3d .l3btn:active{transform:scale(.97)}
#l3d .l3btn:disabled{opacity:.45;cursor:not-allowed}
#l3d .l3btn.acc{background:linear-gradient(180deg,#ff7461,#ec4936);border-color:#ff8a7a;color:#fff}
#l3d .l3btn.ghost{background:transparent;box-shadow:none}
#l3d .l3btn.sm{min-height:34px;padding:6px 12px;font-size:13px}
#l3d .l3btn.wide{width:100%}
#l3d .l3body{flex:1;display:flex;min-height:0}
#l3d .l3stage{flex:1;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:10px;padding:16px;min-height:0;position:relative}
#l3d .l3frame{position:relative;border-radius:24px;overflow:hidden;background:#000;box-shadow:0 30px 80px rgba(0,0,0,.55),0 0 0 1px rgba(255,255,255,.07);touch-action:none;cursor:grab}
#l3d .l3frame.alpha{background:conic-gradient(#2b2b31 25%,#1d1d22 0 50%,#2b2b31 0 75%,#1d1d22 0) 0 0/22px 22px}
#l3d .l3frame canvas{display:block;width:100%;height:100%}
#l3d .l3frame.drag{cursor:grabbing}
#l3d .l3chip{position:absolute;left:12px;bottom:12px;max-width:calc(100% - 24px);padding:6px 12px;border-radius:999px;font-size:12.5px;background:rgba(20,20,24,.55);backdrop-filter:blur(10px);-webkit-backdrop-filter:blur(10px);border:1px solid rgba(255,255,255,.1);color:#ddd;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;pointer-events:none}
#l3d .l3giz{position:absolute;left:12px;top:12px;display:flex;gap:4px;padding:4px;border-radius:999px;background:rgba(20,20,24,.62);backdrop-filter:blur(10px);-webkit-backdrop-filter:blur(10px);border:1px solid rgba(255,255,255,.1)}
#l3d .l3giz[hidden]{display:none}
#l3d .l3giz:not([hidden]) ~ .l3reset{top:58px}
@media (max-width:520px){#l3d .l3giz button{padding:6px 9px;font-size:12px}}
#l3d .l3giz button{min-height:34px;padding:6px 12px;border-radius:999px;border:0;background:transparent;color:#ddd;font-weight:650;font-size:13px;cursor:pointer}
#l3d .l3giz button.on{background:#ff7461;color:#fff}
#l3d .l3lib{display:grid;grid-template-columns:repeat(auto-fill,minmax(92px,1fr));gap:8px}
#l3d .l3lib button{padding:0;border:1px solid rgba(255,255,255,.08);border-radius:14px;overflow:hidden;background:#0b0c10;cursor:pointer;text-align:center}
#l3d .l3lib button:hover{border-color:#ff7461}
#l3d .l3lib i{display:block;aspect-ratio:1;background-size:400% auto;background-color:#14151b}
#l3d .l3lib span{display:block;padding:6px 4px 8px;font-size:12px;font-weight:650;line-height:1.2}
#l3d .l3txt{display:block;margin:0 0 10px;font-size:13px}#l3d .l3txt input{display:block;width:100%;margin-top:4px;min-height:40px;padding:8px 12px;border-radius:12px;border:1px solid rgba(255,255,255,.12);background:#0e0f13}
#l3d .l3cube{width:64px;height:64px;border-radius:10px;background:linear-gradient(135deg,#4a4b57,#2a2b33)}
#l3d .l3reset{position:absolute;right:12px;top:12px;background:rgba(20,20,24,.55);backdrop-filter:blur(10px);-webkit-backdrop-filter:blur(10px)}
#l3d .l3drop{position:absolute;inset:0;display:none;align-items:center;justify-content:center;background:rgba(255,93,74,.18);border:3px dashed #ff7461;border-radius:24px;font-weight:800;font-size:18px}
#l3d .l3frame.over .l3drop{display:flex}
#l3d .l3busy{position:absolute;inset:0;display:none;flex-direction:column;align-items:center;justify-content:center;gap:10px;background:rgba(10,10,12,.55);font-weight:700;text-align:center;padding:20px}
#l3d .l3busy.on{display:flex}
#l3d .l3ctl{display:flex;align-items:center;gap:10px;width:100%;max-width:640px}
#l3d .l3ctl input[type=range]{flex:1}
#l3d .l3time{font-variant-numeric:tabular-nums;font-size:13px;color:var(--mute,#a3a2ae);min-width:86px;text-align:right}
#l3d .l3round{width:44px;height:44px;min-height:44px;padding:0;border-radius:50%}
#l3d .l3side{width:430px;flex:0 0 430px;display:flex;flex-direction:column;min-height:0;border-left:1px solid rgba(255,255,255,.06);background:rgba(16,17,21,.55)}
#l3d .l3scroll{flex:1;overflow:auto;-webkit-overflow-scrolling:touch;padding:12px 14px 60px}
#l3d .l3file{display:flex;gap:12px;align-items:center;padding:12px;border-radius:22px;background:linear-gradient(180deg,#25262d,#1c1d23);border:1px solid rgba(255,255,255,.07)}
#l3d .l3file img{width:84px;height:56px;object-fit:contain;border-radius:12px;background:conic-gradient(#2b2b31 25%,#222227 0 50%,#2b2b31 0 75%,#222227 0) 0 0/12px 12px}
#l3d .l3file .nm{font-size:12.5px;color:var(--mute,#a3a2ae);overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
#l3d .l3file .l3hint{font-size:11px;color:var(--mute,#a3a2ae);opacity:.75;margin-top:3px;line-height:1.35}
#l3d .l3vec{display:inline-block;font-size:10px;font-weight:700;letter-spacing:.04em;padding:1px 6px;border-radius:6px;background:rgba(120,200,255,.16);color:#9fd8ff;vertical-align:1px}
#l3d .l3presets{display:flex;gap:8px;overflow-x:auto;padding:12px 0 4px;scrollbar-width:none}
#l3d .l3presets::-webkit-scrollbar{display:none}
#l3d .l3presets .l3btn{flex:0 0 auto;align-self:center}
#l3d .l3look{flex:0 0 92px;padding:0 0 8px;border-radius:14px;border:1px solid rgba(255,255,255,.09);background:linear-gradient(180deg,#25262d,#1c1d23);color:inherit;font-size:12px;font-weight:650;cursor:pointer;overflow:hidden;white-space:nowrap}
#l3d .l3look:hover{border-color:rgba(255,255,255,.28)}
#l3d .l3look i{display:block;aspect-ratio:1;margin-bottom:7px;background:#0a0a0c url(looks.jpg) no-repeat;background-size:400% 600%}
#l3d .l3look.two{white-space:normal;line-height:1.15}
#l3d .l3presets.nopic{align-items:center}#l3d .l3presets.nopic .l3look{flex-basis:auto;padding:9px 14px}#l3d .l3presets.nopic .l3look i{display:none}
#l3d .l3hist svg{display:none;width:20px;height:20px;fill:none;stroke:currentColor;stroke-width:2;stroke-linecap:round;stroke-linejoin:round}
#l3d .l3hist:disabled{opacity:.4;cursor:default}
@media (max-width:520px){#l3d .l3top{gap:6px;padding-left:10px;padding-right:10px}#l3d .l3sp{flex:1 1 0}#l3d .toolseg{flex:0 0 auto}#l3d .toolseg button{padding:7px 10px;font-size:13.5px}#l3d .l3hist{padding:0;width:40px;flex:0 0 40px;display:inline-flex;align-items:center;justify-content:center}#l3d .l3hist svg{display:block}#l3d .l3hist span{display:none}}
@media (max-width:360px){#l3d .l3top{gap:4px;padding-left:8px;padding-right:8px}#l3d .l3sp{display:none}#l3d .toolseg{margin-right:auto}#l3d .toolseg button{padding:7px 5px;font-size:11.5px}#l3d .l3top .l3hist{width:32px;flex:0 0 32px}#l3d .l3top .acc{padding:0 9px;font-size:12.5px;flex:0 0 auto}}
#l3d .l3tabs{display:flex;flex-wrap:wrap;gap:6px;margin:10px 0 4px;padding:5px;border-radius:22px;background:rgba(0,0,0,.28);border:1px solid rgba(255,255,255,.05)}
#l3d .l3tabs button{flex:1 0 auto;min-height:38px;padding:7px 12px;border-radius:999px;border:0;background:transparent;font-weight:650;cursor:pointer;color:#c9c8d2}
#l3d .l3tabs button.on{background:linear-gradient(180deg,#f4f3f8,#d9d8e0);color:#141418;box-shadow:0 4px 12px rgba(0,0,0,.35)}
#l3d .l3c{margin:14px 0;padding:16px 14px 14px;border-radius:24px;background:linear-gradient(180deg,rgba(44,45,53,.9),rgba(30,31,37,.9));border:1px solid rgba(255,255,255,.07);box-shadow:0 10px 30px rgba(0,0,0,.22)}
#l3d .l3c>h4{margin:-4px 0 12px;font-size:11.5px;letter-spacing:.16em;text-transform:uppercase;color:#b9b8c4;font-weight:800;display:flex;align-items:center;gap:8px}
#l3d .l3c>h4::before{content:"";width:6px;height:6px;border-radius:50%;background:#ff7461;box-shadow:0 0 10px #ff7461}
#l3d .l3sub{margin:14px 0 8px;font-size:11px;letter-spacing:.14em;text-transform:uppercase;color:#8f8e9a;font-weight:800;text-align:center}
#l3d .l3seg{display:flex;gap:4px;padding:4px;border-radius:999px;background:rgba(0,0,0,.35);margin:2px 0 10px}
#l3d .l3seg button{flex:1;min-height:40px;padding:6px 10px;border-radius:999px;border:0;background:transparent;cursor:pointer;font-weight:650;color:#cfcfd8;line-height:1.15}
#l3d .l3seg:has(button:nth-child(4)){display:grid;grid-template-columns:1fr 1fr;border-radius:26px}
#l3d .l3seg button small{display:block;font-size:11px;font-weight:500;opacity:.7}
#l3d .l3seg button.on{background:linear-gradient(180deg,#f4f3f8,#d9d8e0);color:#141418;box-shadow:0 3px 10px rgba(0,0,0,.35)}
#l3d .l3chips{display:grid;grid-template-columns:repeat(3,1fr);gap:8px}
#l3d .l3chips button{min-height:42px;padding:6px 8px;border-radius:999px;border:1px solid rgba(255,255,255,.08);background:linear-gradient(180deg,#3a3b45,#2c2d35);cursor:pointer;font-weight:600;font-size:14px;color:#dcdbe4;box-shadow:0 2px 8px rgba(0,0,0,.25)}
#l3d .l3chips button.on{background:linear-gradient(180deg,#ff7d6b,#ea4a37);color:#fff;border-color:#ff9284;box-shadow:0 4px 16px rgba(255,93,74,.35)}
#l3d .l3tiles{display:grid;grid-template-columns:repeat(4,1fr);gap:8px}
#l3d .l3tiles button{display:flex;flex-direction:column;align-items:center;gap:6px;padding:10px 4px 8px;border-radius:18px;border:1px solid rgba(255,255,255,.07);background:linear-gradient(180deg,#3a3b45,#2b2c34);cursor:pointer;font-size:12.5px;font-weight:650;color:#dcdbe4}
#l3d .l3tiles button.on{background:linear-gradient(180deg,#f6f5fa,#dddce4);color:#141418;box-shadow:0 0 0 2px #ff7461,0 6px 18px rgba(0,0,0,.35)}
#l3d .l3tiles .sw{width:54px;height:54px;border-radius:50%;background:#555 center/cover no-repeat;box-shadow:0 6px 14px rgba(0,0,0,.4)}
#l3d .l3tiles .sw.sq{border-radius:14px}
#l3d .l3grads{display:grid;grid-template-columns:repeat(6,1fr);gap:7px;margin:10px 0 4px}
#l3d .l3grads button{height:34px;border-radius:9px;border:1px solid rgba(255,255,255,.14);cursor:pointer}
#l3d .l3grads button:hover{border-color:#fff}
#l3d .l3gbar{height:26px;border-radius:9px;border:1px solid rgba(255,255,255,.14);margin-bottom:8px}
#l3d .l3stop{display:flex;align-items:center;gap:10px;margin-bottom:8px}
#l3d .l3stop input[type=range]{flex:1;min-width:0}
#l3d .l3stop .l3btn{min-height:32px;padding:2px 11px;font-size:16px}
#l3d .l3own{display:flex;align-items:center;gap:12px;margin-bottom:10px;font-size:13px}
#l3d .l3own .sw{width:54px;height:54px;border-radius:12px;background:#555 center/cover no-repeat;flex:none}
#l3d .l3mine{position:relative;display:block}
#l3d .l3mine>button:first-child{width:100%;height:100%}
#l3d .l3mine .x{position:absolute;top:2px;right:2px;width:26px;height:26px;padding:0;display:grid;place-items:center;border-radius:50%;font-size:15px;line-height:1;background:rgba(0,0,0,.55);border:0;color:#fff}
#l3d .l3parts{display:grid;grid-template-columns:repeat(auto-fill,minmax(98px,1fr));gap:8px;margin:12px 0 6px}
#l3d .l3parts button{display:flex;flex-direction:column;align-items:center;gap:4px;padding:8px 6px;border-radius:16px;border:1px solid rgba(255,255,255,.08);background:linear-gradient(180deg,#34353e,#26272e);color:#e6e5ee;cursor:pointer}
#l3d .l3parts button.on{box-shadow:0 0 0 2px #ff7461;background:linear-gradient(180deg,#3e3f49,#2d2e36)}
#l3d .l3parts img{width:64px;height:64px;object-fit:contain;border-radius:10px;background:repeating-conic-gradient(#2c2c33 0 25%,#212127 0 50%) 0 0/12px 12px}
#l3d .l3parts b{font-size:12.5px;display:flex;align-items:center;gap:5px}#l3d .l3parts small{font-size:11px;opacity:.65;text-align:center;line-height:1.25}
#l3d .l3parts i,#l3d .l3pbar i{display:inline-block;width:9px;height:9px;border-radius:50%}
#l3d .l3paint{position:absolute;inset:0;z-index:5;background:#141418;display:flex;flex-direction:column}
#l3d .l3paint canvas{flex:1;min-height:0;width:100%;object-fit:contain;touch-action:none;cursor:crosshair;image-rendering:auto}
#l3d .l3pbar{padding:10px 12px 12px;background:rgba(12,12,15,.92);display:flex;flex-direction:column;gap:8px}
#l3d .l3pbar .l3chips button{display:inline-flex;align-items:center;gap:6px}
#l3d .l3pbar .l3note{margin:0}
#l3d .l3s{margin:8px 0 12px}
#l3d .l3s-h{display:flex;justify-content:space-between;font-weight:650;font-size:14px;margin-bottom:4px}
#l3d .l3s-h output{font-variant-numeric:tabular-nums;color:#fff}
#l3d input[type=range]{-webkit-appearance:none;appearance:none;width:100%;height:30px;background:transparent;cursor:pointer;touch-action:pan-y}
#l3d input[type=range]::-webkit-slider-runnable-track{height:6px;border-radius:6px;background:linear-gradient(90deg,#f0eff5 var(--p,50%),rgba(0,0,0,.45) var(--p,50%))}
#l3d input[type=range]::-moz-range-track{height:6px;border-radius:6px;background:rgba(0,0,0,.45)}
#l3d input[type=range]::-moz-range-progress{height:6px;border-radius:6px;background:#f0eff5}
#l3d input[type=range]::-webkit-slider-thumb{-webkit-appearance:none;width:26px;height:26px;margin-top:-10px;border-radius:50%;background:radial-gradient(circle at 40% 35%,#fff,#d9d8e0);box-shadow:0 3px 10px rgba(0,0,0,.45)}
#l3d input[type=range]::-moz-range-thumb{width:26px;height:26px;border:0;border-radius:50%;background:#f4f3f8;box-shadow:0 3px 10px rgba(0,0,0,.45)}
#l3d .l3t{display:flex;align-items:center;gap:12px;min-height:44px;cursor:pointer;font-weight:650;user-select:none}
#l3d .l3t input{position:absolute;opacity:0;pointer-events:none}
#l3d .l3t .k{flex:0 0 46px;height:28px;border-radius:999px;background:rgba(0,0,0,.45);position:relative;transition:background .15s}
#l3d .l3t .k::after{content:"";position:absolute;left:3px;top:3px;width:22px;height:22px;border-radius:50%;background:#bdbcc6;transition:transform .15s,background .15s}
#l3d .l3t input:checked+.k{background:#ff6a57}
#l3d .l3t input:checked+.k::after{transform:translateX(18px);background:#fff}
#l3d .l3t input:focus-visible+.k{outline:2px solid #ff7461;outline-offset:2px}
#l3d .l3col{display:inline-flex;align-items:center;gap:10px;padding:6px 14px 6px 6px;border-radius:999px;background:rgba(0,0,0,.32);cursor:pointer;font-weight:700;font-variant-numeric:tabular-nums}
#l3d .l3col input{width:34px;height:34px;border:0;border-radius:50%;padding:0;background:none;cursor:pointer}
#l3d .l3col input::-webkit-color-swatch-wrapper{padding:0}
#l3d .l3col input::-webkit-color-swatch{border:0;border-radius:50%}
#l3d .l3vr{display:grid;grid-template-columns:1fr minmax(110px,1.1fr) auto;gap:8px;align-items:center;margin-top:8px;font-weight:600}#l3d .l3vr select{min-height:40px;width:100%;min-width:0;border-radius:10px;border:1px solid rgba(255,255,255,.14);background:#17181d;color:inherit;padding:0 8px;font:inherit}#l3d .l3tg2{margin-top:10px;column-gap:18px}
#l3d .l3row{display:flex;gap:8px;flex-wrap:wrap;align-items:center}
#l3d .l3desc{padding:14px 16px;border-radius:18px;background:rgba(0,0,0,.42);margin-bottom:12px}
#l3d .l3desc b{display:block;font-size:15px}
#l3d .l3desc span{color:#cfcfd8;font-size:13.5px}
#l3d .l3note{color:#a9a8b4;font-size:13px;margin:8px 2px 0}
#l3d .l3note.warn{color:#ffbe55}
#l3d .l3note.ok{color:#4fd8a0}
#l3d .l3prog{height:10px;border-radius:999px;background:rgba(0,0,0,.45);overflow:hidden;margin:10px 0 6px}
#l3d .l3prog i{display:block;height:100%;width:0;background:linear-gradient(90deg,#ff7461,#ffb3a8);transition:width .2s}
#l3d .l3out video{width:100%;max-height:340px;border-radius:16px;background:#000;margin:10px 0}
#l3d .l3num{width:92px;min-height:40px;padding:6px 10px;border-radius:12px;border:1px solid rgba(255,255,255,.12);background:rgba(0,0,0,.35)}
#l3d select.l3sel{min-height:40px;padding:6px 10px;border-radius:12px;border:1px solid rgba(255,255,255,.12);background:#24252c}
#l3d .kf{margin-top:10px;border-radius:16px;background:rgba(0,0,0,.35);padding:8px;position:relative}
#l3d .kf-row{display:flex;align-items:center;gap:8px;height:40px}
#l3d .kf-row>button{flex:0 0 96px;text-align:left;border:0;background:transparent;cursor:pointer;font-size:12.5px;font-weight:700;color:#bdbcc6;padding:4px 6px;border-radius:8px}
#l3d .kf-row>button.on{background:rgba(255,116,97,.2);color:#fff}
#l3d .kf-lane{flex:1;height:30px;border-radius:9px;background:rgba(255,255,255,.05);position:relative;touch-action:none;cursor:pointer}
#l3d .kf-row.on .kf-lane{background:rgba(255,116,97,.12)}
#l3d .kf-d{position:absolute;top:50%;width:18px;height:18px;margin:-9px 0 0 -9px;transform:rotate(45deg);border-radius:3px;background:#f0eff5;box-shadow:0 2px 6px rgba(0,0,0,.5);cursor:ew-resize}
#l3d .kf-d.on{background:#ff7461;box-shadow:0 0 0 3px rgba(255,116,97,.35)}
#l3d .kf-ph{position:absolute;top:4px;bottom:4px;width:2px;background:#ff7461;pointer-events:none;margin-left:-1px}
#l3d .l3tip{margin:0 0 12px;padding:14px 16px;border-radius:20px;background:linear-gradient(180deg,rgba(255,116,97,.16),rgba(255,116,97,.06));border:1px solid rgba(255,116,97,.35)}
#l3d .l3tip ol{margin:8px 0 12px;padding-left:20px;color:#d6d5de;font-size:14px}
#l3d .l3toast{position:fixed;left:50%;bottom:24px;transform:translate(-50%,20px);opacity:0;pointer-events:none;padding:12px 18px;border-radius:14px;background:#24252c;border:1px solid rgba(255,255,255,.12);box-shadow:0 12px 30px rgba(0,0,0,.5);transition:.2s;z-index:50;max-width:calc(100% - 32px);font-weight:600}
#l3d .l3toast.on{opacity:1;transform:translate(-50%,0)}
#l3d .toolseg{display:flex;gap:2px;padding:3px;border-radius:999px;background:rgba(0,0,0,.4);border:1px solid rgba(255,255,255,.08)}
#l3d .toolseg button{border:0;background:transparent;border-radius:999px;padding:7px 14px;font-weight:700;cursor:pointer;color:#c9c8d2;min-height:36px;white-space:nowrap}
#l3d .toolseg button.on{background:linear-gradient(180deg,#ff7d6b,#ea4a37);color:#fff}
#l3d .hide-sm{display:inline-flex}
@media (max-width:899px){
  #l3d .l3body{flex-direction:column}
  #l3d .l3stage{flex:0 0 auto;padding:10px 10px 6px;height:min(54dvh,112vw)}
  #l3d .l3side{width:auto;flex:1 1 auto;border-left:0;border-top:1px solid rgba(255,255,255,.06)}
  #l3d .l3scroll{padding:10px 12px 80px}
  #l3d .l3frame{border-radius:20px}
  #l3d .hide-sm{display:none}
}
@media (max-width:420px){#l3d .l3tiles{grid-template-columns:repeat(4,1fr)}#l3d .l3tiles .sw{width:46px;height:46px}#l3d .l3chips button{font-size:13px}}
@media (prefers-reduced-motion:reduce){#l3d *{transition:none!important}}
/* ---- look and feel: same quiet surface as PSD Poster (layout and colours only) ---- */
#l3d{--p1:#141518;--p2:#1b1c21;--p3:#26282f;--line:#2a2c33;--ink:#f1f1f4;--mute:#9c9eaa;--acc:#ff5d4a;--soft:rgba(255,93,74,.13);background:#0d0e10;font:14px/1.45 Inter,system-ui,-apple-system,"Segoe UI",Roboto,sans-serif}
#l3d .ic{width:18px;height:18px;fill:none;stroke:currentColor;stroke-width:1.8;stroke-linecap:round;stroke-linejoin:round;flex:none}
#l3d *{scrollbar-width:thin;scrollbar-color:#3a3c46 transparent}
#l3d :focus-visible{outline:2px solid var(--acc);outline-offset:2px}
#l3d .l3top{gap:6px;padding:0 12px;padding-top:env(safe-area-inset-top);min-height:54px;background:var(--p1);border-color:var(--line);backdrop-filter:none;-webkit-backdrop-filter:none}
#l3d .l3mark{width:26px;height:26px;margin:0 6px 0 2px;flex:none}
#l3d .toolseg{border-radius:10px;background:#0d0e10;border-color:var(--line)}
#l3d .toolseg button{min-height:30px;padding:0 13px;border-radius:7px;font-weight:600;font-size:13px;color:var(--mute)}
#l3d .toolseg button:hover{color:var(--ink)}
#l3d .toolseg button.on{background:var(--p3);color:var(--ink);box-shadow:0 1px 2px rgba(0,0,0,.4)}
#l3d .l3vr{width:1px;height:20px;background:var(--line);margin:0 4px}
#l3d .l3btn{min-height:38px;padding:0 14px;border-radius:9px;border-color:var(--line);background:var(--p3);font-weight:600;font-size:13px;box-shadow:none;gap:7px;transition:background .12s,border-color .12s}
#l3d .l3btn:hover{border-color:#454753}
#l3d .l3btn:active{transform:none}
#l3d .l3btn.acc{background:var(--acc);border-color:var(--acc);color:#200a06}#l3d .l3btn.acc:hover{background:#ff7a69}
#l3d .l3btn.ghost{background:transparent;border-color:transparent;color:#c6c7d0}#l3d .l3btn.ghost:hover{background:var(--p2);color:var(--ink)}
#l3d .l3btn.sm{min-height:32px;padding:0 11px;font-size:12.5px}
#l3d .l3top .l3btn{min-height:36px}
#l3d .l3top .l3hist{width:36px;padding:0}#l3d .l3hist svg{display:block;width:18px;height:18px;stroke-width:1.8}#l3d .l3hist span{display:none}

/* stage */
#l3d .l3stage{padding:14px 16px 12px;gap:12px;background:radial-gradient(90% 70% at 50% 40%,#17181c,#0d0e10 75%)}
#l3d .l3frame{border-radius:10px;box-shadow:0 24px 70px rgba(0,0,0,.55),0 0 0 1px rgba(255,255,255,.05)}
#l3d .l3drop{border-radius:10px;border-width:2px}
#l3d .l3chip{border:0;background:rgba(13,14,16,.6);font-size:12px;color:#c6c7d0;border-radius:8px;padding:5px 10px;transition:opacity .2s}
#l3d .l3frame.drag .l3chip{opacity:0}
#l3d .l3giz{border-radius:10px;padding:3px;background:rgba(20,21,24,.86);border-color:var(--line)}
#l3d .l3giz button{border-radius:7px;font-weight:600;font-size:12.5px}#l3d .l3giz button:hover{background:var(--p3)}#l3d .l3giz button.on{background:var(--acc);color:#200a06}
#l3d .l3reset{width:36px;height:36px;min-height:36px;padding:0;border-radius:50%;background:rgba(13,14,16,.62);border-color:transparent;color:#e4e5ec}#l3d .l3reset[hidden]{display:none}@media (pointer:coarse){#l3d .l3reset{width:42px;height:42px;min-height:42px}}
#l3d .l3ctl{max-width:820px;gap:12px}
#l3d .l3round{width:40px;height:40px;min-height:40px;border-radius:50%;background:var(--ink);border:0;color:#111;flex:none}
#l3d .l3time{font-size:13px;min-width:70px}

/* side: a rail of sections and one panel */
#l3d .l3side{flex-direction:row;width:456px;flex-basis:456px;background:var(--p1);border-color:var(--line)}
#l3d .l3tabs{flex:0 0 76px;flex-direction:column;flex-wrap:nowrap;gap:2px;margin:0;padding:8px 6px;border:0;border-right:1px solid var(--line);border-radius:0;background:none;overflow:auto;scrollbar-width:none}
#l3d .l3tabs button{flex:0 1 58px;min-height:48px;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:4px;padding:4px 0;border-radius:9px;font-size:11.5px;font-weight:550;color:var(--mute);transition:background .12s,color .12s}
#l3d .l3tabs button .ic{width:20px;height:20px}
#l3d .l3tabs button:hover{background:var(--p2);color:var(--ink)}
#l3d .l3tabs button.on{background:var(--p3);color:var(--ink);box-shadow:none}#l3d .l3tabs button.on .ic{color:var(--acc)}
#l3d .l3scroll{padding:14px 14px 48px}
#l3d:not([data-tab=object]) :is(#l3Src,#l3SrcBox,#l3Presets,.l3lh){display:none}
#l3d .l3pt{margin:0 0 12px}#l3d .l3pt h2{margin:0;font-size:17px;font-weight:680;letter-spacing:-.01em}#l3d .l3pt p{margin:3px 0 0;font-size:13px;color:var(--mute)}
#l3d .l3lh{margin:14px 0 8px;font-size:13.5px;font-weight:650}
#l3d .l3tip{border-radius:10px;padding:12px 14px;background:var(--p2);border-color:var(--line)}#l3d .l3tip ol{font-size:13px;margin:6px 0 10px;color:#c6c7d0}
#l3d .l3file{border-radius:10px;background:var(--p2);border-color:transparent;padding:10px}
#l3d .l3file img{border-radius:7px;height:60px}
#l3d .l3file .nm{margin-top:6px;color:var(--ink)}#l3d .l3file .l3hint{font-size:12px;opacity:1}
#l3d .l3presets{padding:0 14px 4px 0;margin-right:-14px;scroll-snap-type:x proximity}
#l3d .l3look{flex:0 0 86px;border-radius:9px;border-color:transparent;background:var(--p2);font-size:12px;font-weight:550;padding-bottom:7px;scroll-snap-align:start;text-overflow:ellipsis}
#l3d .l3look i{margin-bottom:6px}#l3d .l3look:hover{border-color:#454753}

#l3d:not([data-tab=object]) .l3tip:not(.any){display:none}
#l3d .l3c>h4.dup{display:none}

/* cards and controls */
#l3d .l3c{margin:0 0 10px;padding:13px 13px 12px;border-radius:10px;background:var(--p2);border-color:transparent;box-shadow:none}
#l3d .l3c>h4{margin:0 0 9px;font-size:13.5px;letter-spacing:0;text-transform:none;font-weight:650;color:var(--ink)}#l3d .l3c>h4::before{display:none}
#l3d .l3sub{margin:13px 0 7px;font-size:12.5px;letter-spacing:0;text-transform:none;font-weight:550;color:var(--mute);text-align:left}
#l3d .l3seg{border-radius:9px;padding:3px;gap:2px;background:#111215;border:1px solid var(--line)}#l3d .l3seg:has(button:nth-child(4)){border-radius:9px}
#l3d .l3seg button{min-height:32px;padding:5px 8px;border-radius:7px;font-weight:550;font-size:13px;color:var(--mute)}
#l3d .l3seg button:hover{color:var(--ink)}#l3d .l3seg button small{font-size:11.5px;font-weight:450}
#l3d .l3seg button.on{background:var(--p3);color:var(--ink);box-shadow:0 1px 2px rgba(0,0,0,.4)}
#l3d .l3chips{gap:6px}
#l3d .l3chips button{min-height:36px;padding:5px 7px;border-radius:8px;border-color:transparent;background:var(--p3);font-weight:500;font-size:13px;line-height:1.2;box-shadow:none;color:#d3d4dc}
#l3d .l3chips button:hover,#l3d .l3tiles button:hover,#l3d .l3parts button:hover,#l3d .l3lib button:hover{border-color:#4a4c57}
#l3d .l3chips button.on{background:var(--soft);border-color:var(--acc);color:var(--ink);box-shadow:none}
#l3d .l3tiles{gap:6px}
#l3d .l3tiles button{border-radius:9px;border-color:transparent;background:var(--p3);font-weight:500;font-size:12px;padding:9px 3px 7px}
#l3d .l3tiles button.on{background:var(--soft);border-color:var(--acc);color:var(--ink);box-shadow:none}
#l3d .l3tiles .sw{width:50px;height:50px;box-shadow:none}#l3d .l3tiles .sw.sq{border-radius:8px}
#l3d .l3parts button{border-radius:9px;border-color:transparent;background:var(--p3)}#l3d .l3parts button.on{background:var(--soft);border-color:var(--acc);box-shadow:none}#l3d .l3parts b{font-weight:600}
#l3d .l3lib button{border-radius:9px;border-color:transparent;background:var(--p3)}#l3d .l3lib span{font-weight:500}
#l3d .l3s{margin:5px 0 7px}#l3d .l3s-h{font-weight:500;font-size:13px;margin-bottom:0;color:#d3d4dc}
#l3d input[type=range]{height:24px}
#l3d input[type=range]::-webkit-slider-runnable-track{height:4px;background:linear-gradient(90deg,#d9dae2 var(--p,50%),#3a3c46 var(--p,50%))}
#l3d input[type=range]::-moz-range-track{height:4px;background:#3a3c46}#l3d input[type=range]::-moz-range-progress{height:4px;background:#d9dae2}
#l3d input[type=range]::-webkit-slider-thumb{width:16px;height:16px;margin-top:-6px;background:#fff;box-shadow:0 1px 4px rgba(0,0,0,.5);transition:box-shadow .12s}
#l3d input[type=range]::-moz-range-thumb{width:16px;height:16px;background:#fff}
#l3d input[type=range]:hover::-webkit-slider-thumb{box-shadow:0 0 0 5px rgba(255,255,255,.12)}
#l3d #l3Scrub::-webkit-slider-runnable-track{background:linear-gradient(90deg,var(--acc) var(--p,0%),#3a3c46 var(--p,0%))}#l3d #l3Scrub::-moz-range-progress{background:var(--acc)}
#l3d .l3t{flex-direction:row-reverse;justify-content:space-between;min-height:36px;font-weight:500;font-size:13.5px}
#l3d .l3t .k{flex:0 0 34px;height:20px;background:#3a3c46}#l3d .l3t .k::after{width:14px;height:14px;background:#d5d6de}
#l3d .l3t input:checked+.k{background:var(--acc)}#l3d .l3t input:checked+.k::after{transform:translateX(14px)}
#l3d .l3col{border-radius:9px;background:#111215;border:1px solid var(--line);padding:4px 11px 4px 5px;font-weight:500;font-size:13px}#l3d .l3col input{width:26px;height:26px;border-radius:6px}#l3d .l3col input::-webkit-color-swatch{border-radius:6px}
#l3d .l3desc{border-radius:9px;background:#111215;padding:11px 13px}#l3d .l3desc b{font-size:13.5px;font-weight:650}#l3d .l3desc span{font-size:13px;color:var(--mute)}
#l3d .l3note{font-size:12.5px;color:var(--mute);margin:7px 0 0;line-height:1.45}#l3d .l3c>h4+.l3note{margin:-5px 0 8px}
#l3d .l3num,#l3d select.l3sel,#l3d .l3vr select,#l3d .l3txt input{min-height:36px;border-radius:8px;border:1px solid var(--line);background-color:#111215;font-size:13px}
#l3d textarea{border-radius:9px!important;border-color:var(--line)!important;background:#111215!important}
#l3d .l3prog{height:6px;background:#111215}#l3d .l3prog i{background:var(--acc)}
#l3d .l3out video{border-radius:9px}
#l3d .kf{border-radius:9px;background:#111215}#l3d .kf-lane{border-radius:6px}#l3d .kf-row>button{font-weight:550}
#l3d .l3toast{border-radius:10px;background:var(--p3);border-color:#3a3c46;font-size:13.5px}
#l3d .l3busy{font-weight:600}

/* picture buttons */
#l3d .l3pics{display:grid;grid-template-columns:repeat(auto-fill,minmax(98px,1fr));gap:7px}
#l3d .l3pics button{display:flex;flex-direction:column;padding:0;border:1px solid transparent;border-radius:9px;overflow:hidden;background:var(--p3);cursor:pointer;color:#d3d4dc;text-align:center;font:inherit}
#l3d .l3pics i{display:block;width:100%;aspect-ratio:8/5;background-color:#14151b;background-repeat:no-repeat}
#l3d .l3pics i.mv{background-position-x:var(--p0,46.15%)}
#l3d .l3pics span{flex:1;display:flex;align-items:center;justify-content:center;padding:5px 4px 6px;font-size:12px;font-weight:500;line-height:1.2;min-height:30px;overflow-wrap:anywhere}
#l3d .l3pics.nopic button{min-height:38px}
#l3d .l3in{margin:12px 0 4px;padding:2px 12px 12px;border-radius:10px;background:rgba(255,255,255,.035);border:1px solid rgba(255,255,255,.07)}
#l3d .l3pics i.gel{aspect-ratio:3/1}
#l3d .l3pics i.sq{aspect-ratio:1}
#l3d .l3pics button.on{border-color:var(--acc);background:var(--soft);color:var(--ink);box-shadow:0 0 0 1px var(--acc)}
#l3d .l3pics button.on span{font-weight:620}
@keyframes l3pv{from{background-position-x:0%}to{background-position-x:100%}}
#l3d .l3pics button.on i.mv,#l3d .l3pics button:focus-visible i.mv{animation:l3pv var(--pt,2.2s) steps(14,jump-none) infinite}
@media (hover:hover){#l3d .l3pics button:hover{border-color:#4a4c57}#l3d .l3pics button:hover i.mv{animation:l3pv var(--pt,2.2s) steps(14,jump-none) infinite}}
@media (hover:none){#l3d .l3pics i.mv{animation:l3pv var(--pt,2.2s) steps(14,jump-none) infinite}}
#l3d.rendering .l3pics i.mv{animation:none!important}
@media (prefers-reduced-motion:reduce){#l3d .l3pics i.mv{animation:none!important}}
/* folding sections */
#l3d .l3fold{padding:0}
#l3d .l3fh{display:flex;align-items:center;gap:10px;width:100%;min-height:48px;padding:0 11px 0 13px;border:0;background:none;color:var(--ink);cursor:pointer;text-align:left;border-radius:10px;font:inherit}
#l3d .l3fh b{font-size:13.5px;font-weight:650;flex:none}#l3d .l3fh span{flex:1;min-width:0;text-align:right;font-size:12.5px;color:var(--mute);overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
#l3d .l3fh .ic{width:18px;height:18px;color:var(--mute);transition:transform .16s}#l3d .l3fold.open .l3fh .ic{transform:rotate(180deg)}#l3d .l3fold.open .l3fh span{opacity:0}
@media (hover:hover){#l3d .l3fh:hover .ic{color:var(--ink)}#l3d .l3fold:not(.open):hover{background:#202127}}
#l3d .l3fb{padding:2px 13px 13px}#l3d .l3fb>.l3sub:first-child{margin-top:2px}

@media (max-width:1180px) and (min-width:900px){#l3d .l3side{width:400px;flex-basis:400px}}
@media (max-width:899px){
  #l3d .l3stage{padding:8px 10px 6px;gap:6px;height:min(48dvh,104vw,var(--sh,100vh))}
  #l3d .l3side{flex-direction:column;width:auto;flex:1 1 auto}
  #l3d .l3tabs{flex:none;flex-direction:row;padding:6px 8px;border-right:0;border-bottom:1px solid var(--line)}
  #l3d .l3tabs button{flex:0 0 68px;min-height:50px}
  #l3d .l3tabs{--fa:0px;--fb:0px;-webkit-mask-image:linear-gradient(90deg,transparent,#000 var(--fa),#000 calc(100% - var(--fb)),transparent);mask-image:linear-gradient(90deg,transparent,#000 var(--fa),#000 calc(100% - var(--fb)),transparent)}
  #l3d .l3tabs.ml{--fa:44px}#l3d .l3tabs.mr{--fb:44px}
  #l3d .l3scroll{padding:12px 12px 70px}
  #l3d .l3chips button{min-height:42px}#l3d .l3seg button{min-height:40px}#l3d .l3btn.sm{min-height:38px}#l3d .l3num,#l3d select.l3sel,#l3d .l3vr select,#l3d .l3txt input{min-height:42px;font-size:16px}
  #l3d input[type=range]{height:36px}#l3d input[type=range]::-webkit-slider-thumb{width:22px;height:22px;margin-top:-9px}#l3d .l3t{min-height:44px}
}
@media (max-width:520px){#l3d .l3mark,#l3d .l3top .l3vr{display:none}#l3d .l3top{padding-left:10px;padding-right:10px;gap:2px}#l3d .toolseg button{padding:0 10px;font-size:12.5px;min-height:34px}#l3d .l3top .l3hist{width:36px;flex:0 0 36px}#l3d .l3chip{display:none}#l3d .l3top .acc .ic{display:none}}
@media (max-width:360px){#l3d .toolseg button{padding:0 6px;font-size:11.5px}#l3d .l3top .l3hist{width:30px;flex-basis:30px}#l3d #l3Help{display:none}#l3d .l3top .acc{padding:0 9px}}
`;

/* ================================================================ logo image -> cut-out -> outline -> 3D */
const LOGO = {name: '', src: null, hasAlpha: true, tex: null, mask: null, edge: '#888888', w: 1, h: 1, thumb: '', fromBlob: null, amax: 1, soft: false, vector: false};
const SVG_PX = 2400;   // SVG logos are drawn this big (longest side) before tracing
let TRACE = null;   // {shapes, holes, outers, points, wd, hd, halfStroke}

/* draw any image source into a canvas, longest side at most `max` */
function toCanvas(img, max) {
  const iw = img.naturalWidth || img.videoWidth || img.width, ih = img.naturalHeight || img.videoHeight || img.height;
  if (!iw || !ih) throw new Error(T('This image is empty.'));
  const s = Math.min(1, max / Math.max(iw, ih));
  const c = canvas(Math.round(iw * s), Math.round(ih * s));
  c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
  return c;
}

/* Remove a plain background: estimate the background colour from the border, flood-fill from the
   edges with a tolerance (Sensitivity), and also clear enclosed pockets of the same colour (the
   holes in letters such as O, A and R) when they are big enough to be holes, not details. */
function removeBackground(c, sens) {
  const w = c.width, h = c.height, ctx = c.getContext('2d', {willReadFrequently: true}), id = ctx.getImageData(0, 0, w, h), d = id.data;
  const border = [];
  for (let x = 0; x < w; x += Math.max(1, w >> 7)) border.push((x) * 4, ((h - 1) * w + x) * 4);
  for (let y = 0; y < h; y += Math.max(1, h >> 7)) border.push((y * w) * 4, (y * w + w - 1) * 4);
  const med = ch => { const v = border.map(i => d[i + ch]).sort((a, b) => a - b); return v[v.length >> 1]; };
  const br = med(0), bg = med(1), bb = med(2);
  const tol = 8 + sens * 1.6, tol2 = tol * tol;
  const N = w * h, near = new Uint8Array(N);
  for (let i = 0, p = 0; i < N; i++, p += 4) { const dr = d[p] - br, dg = d[p + 1] - bg, db = d[p + 2] - bb; near[i] = dr * dr + dg * dg + db * db <= tol2 ? 1 : 0; }
  const lab = new Int32Array(N); let next = 1; const sizes = [0], touches = [0];
  const stack = new Int32Array(N);
  for (let s = 0; s < N; s++) {
    if (!near[s] || lab[s]) continue;
    let sp = 0, size = 0, edge = 0; stack[sp++] = s; lab[s] = next;
    while (sp) {
      const i = stack[--sp]; size++; const x = i % w, y = (i / w) | 0;
      if (x === 0 || y === 0 || x === w - 1 || y === h - 1) edge = 1;
      if (x > 0 && near[i - 1] && !lab[i - 1]) { lab[i - 1] = next; stack[sp++] = i - 1; }
      if (x < w - 1 && near[i + 1] && !lab[i + 1]) { lab[i + 1] = next; stack[sp++] = i + 1; }
      if (y > 0 && near[i - w] && !lab[i - w]) { lab[i - w] = next; stack[sp++] = i - w; }
      if (y < h - 1 && near[i + w] && !lab[i + w]) { lab[i + w] = next; stack[sp++] = i + w; }
    }
    sizes.push(size); touches.push(edge); next++;
  }
  const minHole = Math.max(30, N * 0.0004);
  /* removal mask, then a morphological opening of it: thin channels and specks of "background"
     that cut into dark parts of the artwork (black fur on black, dark shadows) are given back to
     the logo, so it stays one solid piece instead of breaking into streaky fragments */
  let R = new Uint8Array(N);
  for (let i = 0; i < N; i++) { const L = lab[i]; if (L && (touches[L] || sizes[L] >= minHole)) R[i] = 1; }
  const r = Math.max(1, Math.round(Math.max(w, h) * .0035));
  const pass = (src, erode) => {
    const tmp = new Uint8Array(N), out = new Uint8Array(N), keep = erode ? 1 : 0;
    for (let y = 0; y < h; y++) {       /* rows: running count over the window */
      const o = y * w; let c = 0;
      for (let x = -r; x < w; x++) {
        if (x + r < w) c += src[o + x + r]; if (x - r - 1 >= 0) c -= src[o + x - r - 1];
        if (x >= 0) { const n = Math.min(w - 1, x + r) - Math.max(0, x - r) + 1; tmp[o + x] = erode ? (c === n ? 1 : 0) : (c > 0 ? 1 : 0); }
      }
    }
    for (let x = 0; x < w; x++) {
      let c = 0;
      for (let y = -r; y < h; y++) {
        if (y + r < h) c += tmp[(y + r) * w + x]; if (y - r - 1 >= 0) c -= tmp[(y - r - 1) * w + x];
        if (y >= 0) { const n = Math.min(h - 1, y + r) - Math.max(0, y - r) + 1; out[y * w + x] = erode ? (c === n ? 1 : 0) : (c > 0 ? 1 : 0); }
      }
    }
    return out;
  };
  const opened = pass(pass(R, true), false);
  for (let i = 0; i < N; i++) R[i] &= opened[i];
  for (let i = 0, p = 0; i < N; i++, p += 4) {
    if (R[i]) {
      /* soft edge: colours close to the tolerance keep a little alpha */
      const dr = d[p] - br, dg = d[p + 1] - bg, db = d[p + 2] - bb, dist = Math.sqrt(dr * dr + dg * dg + db * db);
      d[p + 3] = Math.round(255 * sstep(tol * .75, tol, dist));
    }
  }
  ctx.putImageData(id, 0, 0);
  return c;
}

/* Trim to the visible pixels (plus a small margin), so the logo is centred and sized well. */
function trimCanvas(c, thr = 24) {
  const w = c.width, h = c.height, d = c.getContext('2d', {willReadFrequently: true}).getImageData(0, 0, w, h).data;
  let x0 = w, y0 = h, x1 = -1, y1 = -1;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (d[(y * w + x) * 4 + 3] > thr) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
  if (x1 < 0) return null;
  const m = Math.round(Math.max(x1 - x0, y1 - y0) * .02) + 2;
  x0 = Math.max(0, x0 - m); y0 = Math.max(0, y0 - m); x1 = Math.min(w - 1, x1 + m); y1 = Math.min(h - 1, y1 + m);
  const o = canvas(x1 - x0 + 1, y1 - y0 + 1); o.getContext('2d').drawImage(c, -x0, -y0);
  return o;
}

/* Face texture: spread edge colours outwards into the transparent area (pull-push), so the bevel
   and anti-aliased edges never pick up black or white fringe, then make it fully opaque. */
function bleedTexture(c) {
  const w = c.width, h = c.height, o = canvas(w, h), ctx = o.getContext('2d');
  ctx.drawImage(c, 0, 0);
  ctx.globalCompositeOperation = 'destination-over';
  let lw = w, lh = h, src = c;
  for (let i = 0; i < 7; i++) {
    lw = Math.max(1, lw >> 1); lh = Math.max(1, lh >> 1);
    const s = canvas(lw, lh), sx = s.getContext('2d'); sx.imageSmoothingQuality = 'high'; sx.drawImage(src, 0, 0, lw, lh);
    for (let k = 0; k < 3; k++) sx.drawImage(s, 0, 0);   /* thicken partial alpha at this level */
    ctx.imageSmoothingQuality = 'high'; ctx.drawImage(s, 0, 0, w, h); src = s;
  }
  ctx.fillStyle = LOGO.edge; ctx.fillRect(0, 0, w, h);
  ctx.globalCompositeOperation = 'source-over';
  return o;
}

function averageColor(c) {
  const s = canvas(64, Math.max(1, Math.round(64 * c.height / c.width))), x = s.getContext('2d', {willReadFrequently: true});
  x.drawImage(c, 0, 0, s.width, s.height);
  const d = x.getImageData(0, 0, s.width, s.height).data; let r = 0, g = 0, b = 0, n = 0;
  for (let i = 0; i < d.length; i += 4) { const a = d[i + 3] / 255; if (a < .5) continue; r += d[i] * a; g += d[i + 1] * a; b += d[i + 2] * a; n += a; }
  if (!n) return '#8a8a92';
  const hx = v => Math.round(v / n).toString(16).padStart(2, '0');
  return '#' + hx(r) + hx(g) + hx(b);
}

function imageHasAlpha(c) {
  const s = canvas(96, Math.max(1, Math.round(96 * c.height / c.width))), x = s.getContext('2d', {willReadFrequently: true});
  x.drawImage(c, 0, 0, s.width, s.height);
  const d = x.getImageData(0, 0, s.width, s.height).data; let t = 0;
  for (let i = 3; i < d.length; i += 4) if (d[i] < 200) t++;
  return t / (d.length / 4) > .01;
}

/* How the logo's transparency is made. amax: its most opaque level (a logo saved at 45 % opacity
   still traces). soft: a wide band of half-transparent pixels around a solid body, much wider than
   anti-aliasing: a glow, a drop shadow or a blurred halo. Then the 3D shape follows the solid body
   only; otherwise the halo merges the letters into one blob and thin bits of it look like wires. */
function alphaInfo(c) {
  const s = Math.min(1, 400 / Math.max(c.width, c.height)), w = Math.max(4, Math.round(c.width * s)), h = Math.max(4, Math.round(c.height * s));
  const k = canvas(w, h), x = k.getContext('2d', {willReadFrequently: true}); x.drawImage(c, 0, 0, w, h);
  const d = x.getImageData(0, 0, w, h).data, a = new Float32Array(w * h); let amax = 0;
  for (let i = 0; i < a.length; i++) { a[i] = d[i * 4 + 3] / 255; if (a[i] > amax) amax = a[i]; }
  if (amax < .03) return {amax: 1, soft: false};
  const core = amax * .9; let O = 0, Sm = 0, E = 0;
  for (let y = 1; y < h - 1; y++) for (let xx = 1; xx < w - 1; xx++) {
    const i = y * w + xx, v = a[i];
    if (v >= core) { O++; if (a[i - 1] < core || a[i + 1] < core || a[i - w] < core || a[i + w] < core) E++; }
    else if (v > amax * .06) Sm++;
  }
  return {amax, soft: O > 40 && Sm > E * 3 + 40};
}
/* alpha level where the outline is traced (0..1 of full opacity) */
function edgeLevel() {
  const soft = S.obj.edge === 'solid' || (S.obj.edge === 'auto' && LOGO.soft);
  return LOGO.amax * (soft ? .8 : .5);
}

/* Prepare the logo from the original image according to the cut-out settings. */
function prepareLogo() {
  if (!LOGO.src) return false;
  LOGO.vector = !!LOGO.src.l3vector;
  let c = toCanvas(LOGO.src, LOGO.vector ? SVG_PX : 1400);
  LOGO.hasAlpha = imageHasAlpha(c);
  if (!LOGO.hasAlpha && S.obj.removeBg) c = removeBackground(c, S.obj.sens);
  const ai = alphaInfo(c); LOGO.amax = ai.amax; LOGO.soft = ai.soft;
  const el = edgeLevel(), t = trimCanvas(c, Math.max(1, Math.round(255 * (el > LOGO.amax * .6 ? el * .6 : Math.min(.094, LOGO.amax * .2)))));
  if (!t) throw new Error(T('Nothing is left after removing the background. Lower the Sensitivity or switch off background removal.'));
  c = toCanvas(t, LOGO.vector ? 2048 : 1024);
  LOGO.cut = c; LOGO.w = c.width; LOGO.h = c.height;
  LOGO.edge = averageColor(c);
  LOGO.alpha = c; LOGO.tex = bleedTexture(LOGO.vector ? c : toCanvas(t, 1400));   /* the picture itself stays sharper than the shape needs */
  const th = toCanvas(c, 200); LOGO.thumb = th.toDataURL('image/png');
  return true;
}

/* blurred alpha field of the cut-out (at most 560 px) with a 3 px empty border */
function blurField(v, gw, gh) {
  const o = new Float32Array(v.length);
  for (let y = 1; y < gh - 1; y++) for (let x = 1; x < gw - 1; x++) { const i = y * gw + x; o[i] = (v[i] * 4 + v[i - 1] + v[i + 1] + v[i - gw] + v[i + gw]) / 8; }
  return o;
}
function maskField() {
  const c = LOGO.cut, maxT = LOGO.vector ? 1100 : S.parts.cut > 1 && !S.text.on ? 1000 : 560, s = Math.min(1, maxT / Math.max(c.width, c.height));
  const W = Math.max(8, Math.round(c.width * s)), H = Math.max(8, Math.round(c.height * s)), P = 3;
  const gw = W + P * 2, gh = H + P * 2;
  const m = canvas(gw, gh), mx = m.getContext('2d', {willReadFrequently: true});
  mx.imageSmoothingQuality = 'high'; mx.drawImage(c, P, P, W, H);
  const d = mx.getImageData(0, 0, gw, gh).data;
  let v = new Float32Array(gw * gh);
  /* traced at 0.5 of this field: move the chosen alpha level there (see edgeLevel) */
  const lv = edgeLevel(), span = Math.max(.08, Math.min(lv, LOGO.amax - lv) * 2);
  for (let i = 0; i < v.length; i++) v[i] = clamp(.5 + (d[i * 4 + 3] / 255 - lv) / span, 0, 1);
  /* light box blurs: smooth outline instead of pixel stairs (vector art is already smooth) */
  for (let pass = 0; pass < (LOGO.vector ? 1 : 2); pass++) v = blurField(v, gw, gh);
  if (S.obj.torn > 0) v = tornField(v, gw, gh, S.obj.torn, Math.min(H, W) * .5);
  /* small colour copy at the same scale, for part colours and thumbnails */
  const col = canvas(W, H), cx = col.getContext('2d', {willReadFrequently: true}); cx.imageSmoothingQuality = 'high'; cx.drawImage(c, 0, 0, W, H);
  return {v, W, H, P, gw, gh, sc: 2 / Math.max(W, H), rgba: cx.getImageData(0, 0, W, H).data};
}

/* ---------------------------------------------------------------- marching squares */
/* Traces a field (gw x gh) into THREE shapes with holes. Field cell (x, y) is image pixel (x - P + ox, y - P + oy). */
function traceField(F, v, gw, gh, ox, oy, budget) {
  const thr = .5, pts = new Map(), adj = new Map(), P = F.P, W = F.W, H = F.H;
  const link = (a, b) => { let x = adj.get(a); if (!x) adj.set(a, x = []); x.push(b); let y = adj.get(b); if (!y) adj.set(b, y = []); y.push(a); };
  for (let y = 0; y < gh - 1; y++) for (let x = 0; x < gw - 1; x++) {
    const a = v[y * gw + x], b = v[y * gw + x + 1], cc = v[(y + 1) * gw + x + 1], dd = v[(y + 1) * gw + x];
    const code = (a >= thr ? 8 : 0) | (b >= thr ? 4 : 0) | (cc >= thr ? 2 : 0) | (dd >= thr ? 1 : 0);
    if (code === 0 || code === 15) continue;
    const eT = () => { const id = (y * gw + x) * 2; if (!pts.has(id)) pts.set(id, [x + (thr - a) / (b - a), y]); return id; };
    const eB = () => { const id = ((y + 1) * gw + x) * 2; if (!pts.has(id)) pts.set(id, [x + (thr - dd) / (cc - dd), y + 1]); return id; };
    const eL = () => { const id = (y * gw + x) * 2 + 1; if (!pts.has(id)) pts.set(id, [x, y + (thr - a) / (dd - a)]); return id; };
    const eR = () => { const id = (y * gw + x + 1) * 2 + 1; if (!pts.has(id)) pts.set(id, [x + 1, y + (thr - b) / (cc - b)]); return id; };
    switch (code) {
      case 1: case 14: link(eL(), eB()); break;
      case 2: case 13: link(eB(), eR()); break;
      case 3: case 12: link(eL(), eR()); break;
      case 4: case 11: link(eT(), eR()); break;
      case 6: case 9: link(eT(), eB()); break;
      case 7: case 8: link(eT(), eL()); break;
      case 5: if ((a + b + cc + dd) / 4 >= thr) { link(eT(), eL()); link(eB(), eR()); } else { link(eT(), eR()); link(eL(), eB()); } break;
      case 10: if ((a + b + cc + dd) / 4 >= thr) { link(eT(), eR()); link(eL(), eB()); } else { link(eT(), eL()); link(eB(), eR()); } break;
    }
  }
  const loops = [], seen = new Set();
  for (const id of adj.keys()) {
    if (seen.has(id)) continue;
    const loop = []; let prev = -1, cur = id, guard = 0;
    while (cur !== undefined && !seen.has(cur) && guard++ < 1e6) {
      seen.add(cur); const p = pts.get(cur); loop.push([p[0] - P + ox, p[1] - P + oy]);
      const n = adj.get(cur); const nx = n[0] !== prev ? n[0] : n[1]; prev = cur; cur = nx;
    }
    if (loop.length >= 4) loops.push(loop);
  }
  const empty = {shapes: [], holes: 0, outers: 0, points: 0, halfStroke: .02, area: 0};
  /* classify, simplify */
  const area = l => { let s = 0; for (let i = 0, j = l.length - 1; i < l.length; j = i++) s += (l[j][0] + l[i][0]) * (l[j][1] - l[i][1]); return s / 2; };
  const perim = l => { let s = 0; for (let i = 0, j = l.length - 1; i < l.length; j = i++) s += Math.hypot(l[i][0] - l[j][0], l[i][1] - l[j][1]); return s; };
  const minA = Math.max(6, W * H * 2e-5);
  let L = loops.map(l => ({p: l, a: Math.abs(area(l))})).filter(o => o.a >= minA);
  if (!L.length) return empty;
  let totalA = 0, totalP = 0;
  for (const o of L) {
    o.per = perim(o.p);
    let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9; for (const [x, y] of o.p) { if (x < x0) x0 = x; if (y < y0) y0 = y; if (x > x1) x1 = x; if (y > y1) y1 = y; }
    o.bb = [x0, y0, x1, y1];
  }
  L.sort((a, b) => b.a - a.a);
  const pip = (pt, poly) => { let c = false; const [x, y] = pt; for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) { const [xi, yi] = poly[i], [xj, yj] = poly[j]; if (((yi > y) !== (yj > y)) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) c = !c; } return c; };
  for (let i = 0; i < L.length; i++) {
    const o = L[i]; o.depth = 0; o.parent = null; const pt = o.p[0];
    for (let j = i - 1; j >= 0; j--) {
      const q = L[j];
      if (pt[0] < q.bb[0] || pt[0] > q.bb[2] || pt[1] < q.bb[1] || pt[1] > q.bb[3]) continue;
      if (pip(pt, q.p)) { o.depth++; if (!o.parent) o.parent = q; }
    }
  }
  /* simplify (Ramer-Douglas-Peucker on closed loops), keeping the total point count reasonable */
  const rdp = (pts, eps) => {
    const n = pts.length; if (n < 3) return pts.slice(); const keep = new Uint8Array(n); keep[0] = keep[n - 1] = 1; const st = [[0, n - 1]];
    while (st.length) {
      const [i, j] = st.pop(); const [ax, ay] = pts[i], [bx, by] = pts[j], dx = bx - ax, dy = by - ay, len = Math.hypot(dx, dy) || 1e-9; let md = 0, mi = -1;
      for (let k = i + 1; k < j; k++) { const dd2 = Math.abs((pts[k][0] - ax) * dy - (pts[k][1] - ay) * dx) / len; if (dd2 > md) { md = dd2; mi = k; } }
      if (md > eps && mi > 0) { keep[mi] = 1; st.push([i, mi], [mi, j]); }
    }
    return pts.filter((_, k) => keep[k]);
  };
  const simp = (l, eps) => { let far = 0, fd = -1; for (let k = 1; k < l.length; k++) { const dd2 = (l[k][0] - l[0][0]) ** 2 + (l[k][1] - l[0][1]) ** 2; if (dd2 > fd) { fd = dd2; far = k; } } const a = rdp(l.slice(0, far + 1), eps), b = rdp(l.slice(far).concat([l[0]]), eps); return a.slice(0, -1).concat(b.slice(0, -1)); };
  /* never simplify by more than ~2 px: coarser outlines cross themselves and the 3D faces break into
     spikes. If a busy logo (grunge, glitter) is still over budget, the smallest specks are left out. */
  let eps = LOGO.vector ? .2 : .3, total = 0, SL;
  for (let it = 0; it < 8; it++) { SL = L.map(o => simp(o.p, eps)); total = SL.reduce((s, l) => s + l.length, 0); if (total <= budget || eps >= 2) break; eps = Math.min(2, eps * 1.6); }
  if (total > budget) { let k = L.length; while (k > 1 && total > budget) total -= SL[--k].length; L = L.slice(0, k); SL = SL.slice(0, k); }
  /* round off the facets left by simplifying, but keep real corners (star tips, letter corners) sharp */
  const chaikin = l => {
    const n = l.length; if (n < 4) return l; const out = [];
    for (let i = 0; i < n; i++) {
      const a = l[(i - 1 + n) % n], b = l[i], c = l[(i + 1) % n];
      const ux = b[0] - a[0], uy = b[1] - a[1], vx = c[0] - b[0], vy = c[1] - b[1], lu = Math.hypot(ux, uy) || 1, lv = Math.hypot(vx, vy) || 1;
      const turn = Math.acos(clamp((ux * vx + uy * vy) / (lu * lv), -1, 1));
      if (turn > (LOGO.vector ? .6 : 1.0) || lu < 1.2 || lv < 1.2) out.push(b);
      else out.push([b[0] - ux * .25, b[1] - uy * .25], [b[0] + vx * .25, b[1] + vy * .25]);
    }
    return out;
  };
  L.forEach((o, i) => { o.s = total < budget * 1.2 ? chaikin(SL[i]) : SL[i]; });
  L = L.filter(o => o.s.length >= 3);
  /* to world units: the longest side of the whole logo is 2 units */
  const sc = F.sc;
  const toV = ([x, y]) => new THREE.Vector2((x - W / 2) * sc, (H / 2 - y) * sc);
  const shapes = []; let holes = 0, outers = 0;
  const byLoop = new Map();
  for (const o of L) if (o.depth % 2 === 0) { const sh = new THREE.Shape(o.s.map(toV)); byLoop.set(o, sh); shapes.push(sh); outers++; totalA += o.a; totalP += o.per; }
  for (const o of L) if (o.depth % 2 === 1) {
    let par = o.parent; while (par && par.depth % 2 === 1) par = par.parent;
    const sh = byLoop.get(par); if (!sh) continue;
    sh.holes.push(new THREE.Path(o.s.map(toV))); holes++; totalA -= o.a; totalP += o.per;
  }
  const halfStroke = Math.max(.5, totalA / Math.max(1, totalP)) * sc;
  return {shapes, holes, outers, points: L.reduce((s, o) => s + o.s.length, 0), halfStroke, area: totalA};
}
/* outline points for the whole logo: vector logos get more, so curves stay round and corners sharp */
function traceBudget() { return LOGO.vector ? 9000 : 5000; }
function traceLogo() {
  const F = maskField(), r = traceField(F, F.v, F.gw, F.gh, 0, 0, traceBudget());
  if (!r.shapes.length) throw new Error(T('No shape was found in this image. Use a PNG with a transparent background, or switch on background removal.'));
  TRACE = {...r, wd: F.W * F.sc, hd: F.H * F.sc, F};
  try { detectParts(); } catch (e) { console.error(e); SEG.parts = []; SEG.plab = null; }
  return TRACE;
}

/* ---------------------------------------------------------------- extrusion */
let LOGO_MESH = null, LOGO_DIM = {w: 2, h: 1, d: .2};
function infoText() {
  if (!TRACE) return '';
  const n = x => x.toLocaleString('en-US'), np = SEG.parts.length;
  return (np > 1 ? `${np} ${T('parts')} · ` : '') + `${n(TRACE.outers)} ${T(TRACE.outers === 1 ? 'shape' : 'shapes')} · ${n(TRACE.holes)} ${T(TRACE.holes === 1 ? 'hole' : 'holes')} · ${n(TRACE.points)} ${T('points')} · ${T('depth')} ${S.obj.depth.toFixed(2)}`;
}

/* A built-in sample logo, so the stage is never empty: bold letters with holes (R, O, A). */
function demoLogo() {
  const c = canvas(1200, 520), x = c.getContext('2d');
  x.font = '900 300px "Arial Black","Helvetica Neue",Impact,system-ui,sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle';
  const g = x.createLinearGradient(0, 80, 0, 440); g.addColorStop(0, '#ffd36e'); g.addColorStop(.5, '#ff6a57'); g.addColorStop(1, '#b03cff');
  x.lineJoin = 'round'; x.lineWidth = 26; x.strokeStyle = '#1b1430'; x.strokeText('ROAR', 600, 275);
  x.fillStyle = g; x.fillText('ROAR', 600, 275);
  x.lineWidth = 5; x.strokeStyle = 'rgba(255,255,255,.65)'; x.strokeText('ROAR', 600, 268);
  return c;
}

/* ================================================================ materials */
/* ================================================================ parts: find the separate elements of a logo
   The traced mask is split into parts (text, objects, thin details like chains, wires and rings):
   1. a morphological opening keeps the thick strokes; what it removes and is long enough is a thin detail;
   2. thick pieces that sit on one line with similar heights are letters and are grouped as text;
   3. every pixel goes to the nearest part, so the parts tile the logo exactly.
   Parts can be changed by hand (brush) and each gets its own 3D shape and motion. */
const SEG = {W: 0, H: 0, M: null, dt: null, plab: null, clab: null, parts: [], user: null, sel: -1, rgba: null};
const SEG_COLS = ['#ff6a4d', '#3ec7ff', '#ffd23f', '#7cff6b', '#c77dff', '#ff9f43', '#2ee6c5', '#ff6bd6'];
const SEG_MAX = 8;
/* distance (px) to the nearest pixel where inside is 0; outside the image counts as 0 when edgeOut */
function chamfer(inside, W, H, edgeOut) {
  const INF = 1e9, d = new Float32Array(W * H), D = Math.SQRT2, e = edgeOut ? 0 : INF;
  for (let i = 0; i < d.length; i++) d[i] = inside[i] ? INF : 0;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const i = y * W + x; if (!d[i]) continue;
    const l = x > 0 ? d[i - 1] : e, u = y > 0 ? d[i - W] : e, ul = x > 0 && y > 0 ? d[i - W - 1] : e, ur = x < W - 1 && y > 0 ? d[i - W + 1] : e;
    d[i] = Math.min(d[i], l + 1, u + 1, ul + D, ur + D);
  }
  for (let y = H - 1; y >= 0; y--) for (let x = W - 1; x >= 0; x--) {
    const i = y * W + x; if (!d[i]) continue;
    const r = x < W - 1 ? d[i + 1] : e, b = y < H - 1 ? d[i + W] : e, br = x < W - 1 && y < H - 1 ? d[i + W + 1] : e, bl = x > 0 && y < H - 1 ? d[i + W - 1] : e;
    d[i] = Math.min(d[i], r + 1, b + 1, br + D, bl + D);
  }
  return d;
}
function labelComps(mask, W, H) {
  const lab = new Int32Array(W * H), st = new Int32Array(W * H), list = [null]; let id = 0;
  for (let s = 0; s < W * H; s++) {
    if (!mask[s] || lab[s]) continue; id++; let sp = 0; st[sp++] = s; lab[s] = id;
    const o = {n: 0, x0: W, y0: H, x1: 0, y1: 0};
    while (sp) {
      const i = st[--sp], x = i % W, y = (i / W) | 0; o.n++;
      if (x < o.x0) o.x0 = x; if (x > o.x1) o.x1 = x; if (y < o.y0) o.y0 = y; if (y > o.y1) o.y1 = y;
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
        if (!dx && !dy) continue; const nx = x + dx, ny = y + dy; if (nx < 0 || ny < 0 || nx >= W || ny >= H) continue;
        const j = ny * W + nx; if (mask[j] && !lab[j]) { lab[j] = id; st[sp++] = j; }
      }
    }
    list.push(o);
  }
  return {lab, list};
}
/* does this piece close round an empty area (a ring, a loop of chain)? */
function enclosesHole(lab, id, o, W, H) {
  const x0 = Math.max(0, o.x0 - 1), y0 = Math.max(0, o.y0 - 1), x1 = Math.min(W - 1, o.x1 + 1), y1 = Math.min(H - 1, o.y1 + 1), w = x1 - x0 + 1, h = y1 - y0 + 1;
  const seen = new Uint8Array(w * h), st = []; let free = 0;
  const isC = (x, y) => lab[(y + y0) * W + x + x0] === id;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (!isC(x, y)) { free++; if (x === 0 || y === 0 || x === w - 1 || y === h - 1) { seen[y * w + x] = 1; st.push(y * w + x); } }
  let reached = st.length;
  while (st.length) {
    const i = st.pop(), x = i % w, y = (i / w) | 0;
    for (const [nx, ny] of [[x - 1, y], [x + 1, y], [x, y - 1], [x, y + 1]]) {
      if (nx < 0 || ny < 0 || nx >= w || ny >= h) continue; const j = ny * w + nx;
      if (!seen[j] && !isC(nx, ny)) { seen[j] = 1; reached++; st.push(j); }
    }
  }
  return free - reached > Math.max(12, o.n * .08);
}
function detectParts() {
  const F = TRACE.F, W = F.W, H = F.H, N = W * H, P = F.P, gw = F.gw;
  const M = new Uint8Array(N); let mA = 0;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (F.v[(y + P) * gw + x + P] >= .5) { M[y * W + x] = 1; mA++; }
  const dt = chamfer(M, W, H, true);
  Object.assign(SEG, {W, H, M, dt, rgba: F.rgba});
  /* typical stroke half-width: from the ridge (local maxima) of the distance map */
  const ridge = [];
  for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) { const i = y * W + x, v = dt[i]; if (v >= 1 && v >= dt[i - 1] && v >= dt[i + 1] && v >= dt[i - W] && v >= dt[i + W]) ridge.push(v); }
  ridge.sort((a, b) => a - b);
  const rw = ridge.length ? ridge[Math.floor(ridge.length * .82)] : 2;
  TRACE.thin = (ridge.length ? Math.max(1, ridge[Math.floor(ridge.length * .12)]) : 2) * F.sc;
  const r = Math.max(1.5, rw * (.3 + .6 * S.parts.split));
  SEG.dbg = {rw, r};
  const notSeed = new Uint8Array(N); for (let i = 0; i < N; i++) notSeed[i] = dt[i] >= r ? 0 : 1;
  const ds = chamfer(notSeed, W, H, false);
  const thick = new Uint8Array(N), thin = new Uint8Array(N);
  for (let i = 0; i < N; i++) if (M[i]) { if (ds[i] <= r + .75) thick[i] = 1; else thin[i] = 1; }
  const TK = labelComps(thick, W, H), TN = labelComps(thin, W, H), maxDim = Math.max(W, H);
  const tk = [], tn = [];
  for (let k = 1; k < TK.list.length; k++) { const o = TK.list[k]; if (o.n >= Math.max(16, mA * .0015)) tk.push({lab: TK.lab, id: k, ...o}); }
  const sdt = new Float64Array(TN.list.length); for (let i = 0; i < N; i++) if (TN.lab[i]) sdt[TN.lab[i]] += dt[i];
  for (let k = 1; k < TN.list.length; k++) {
    const o = TN.list[k], md = sdt[k] / o.n, len = o.n / Math.max(1, 4 * md - 2);
    if (o.n >= mA * .002 && len >= maxDim * .06) tn.push({lab: TN.lab, id: k, md, len, ...o});
  }
  /* letters: similar heights on one line, close together */
  const par = tk.map((_, i) => i), find = i => par[i] === i ? i : (par[i] = find(par[i]));
  for (let i = 0; i < tk.length; i++) for (let j = i + 1; j < tk.length; j++) {
    const A = tk[i], B = tk[j], ha = A.y1 - A.y0 + 1, hb = B.y1 - B.y0 + 1;
    const ov = (Math.min(A.y1, B.y1) - Math.max(A.y0, B.y0)) / Math.min(ha, hb);
    if (Math.max(ha, hb) / Math.min(ha, hb) > (ov > .8 ? 3.6 : 2.4)) continue;
    if (ov < .45) continue;
    if (Math.max(A.x0, B.x0) - Math.min(A.x1, B.x1) > 1.3 * Math.max(ha, hb)) continue;
    par[find(i)] = find(j);
  }
  const groups = new Map(); tk.forEach((c, i) => { const g = find(i); if (!groups.has(g)) groups.set(g, []); groups.get(g).push(c); });
  let parts = [];
  for (const g of groups.values()) {
    const n = g.reduce((s, c) => s + c.n, 0), x0 = Math.min(...g.map(c => c.x0)), x1 = Math.max(...g.map(c => c.x1)), y0 = Math.min(...g.map(c => c.y0)), y1 = Math.max(...g.map(c => c.y1));
    parts.push({kind: g.length >= 2 || (x1 - x0) / Math.max(1, y1 - y0) > 2.2 ? 'text' : 'object', comps: g, n});
  }
  if (S.parts.cut > 1 && !S.text.on && parts.length > 1) {
    /* a small solid piece that is joined to the lettering (the wide end of a spike) is part of it, not an object */
    const J = labelComps(M, W, H).lab, where = p => new Set(p.comps.map(c => { for (let x = c.x0; x <= c.x1; x++) { const i = c.y0 * W + x; if (c.lab[i] === c.id) return J[i]; } return 0; }));
    const main = parts.filter(p => p.kind === 'text').sort((a, b) => b.n - a.n)[0];
    if (main) { const on = where(main), ms = main.comps.map(c => c.n).sort((a, b) => a - b)[main.comps.length >> 1]; for (const p of parts.slice()) if (p !== main && p.n < Math.max(main.n * .08, ms * .9) && [...where(p)].every(k => on.has(k))) { main.comps.push(...p.comps); main.n += p.n; parts.splice(parts.indexOf(p), 1); for (const [k, g] of groups) if (g === p.comps) groups.delete(k); } }
  }
  /* thin pieces: which thick groups do they touch? */
  const gOf = new Int32Array(TK.list.length).fill(-1); let gi = 0;
  const gl = [...groups.values()]; gl.forEach((g, k) => g.forEach(c => { gOf[c.id] = k; }));
  for (const c of tn) {
    c.touch = new Set();
    for (let y = c.y0; y <= c.y1; y++) for (let x = c.x0; x <= c.x1; x++) {
      const i = y * W + x; if (c.lab[i] !== c.id) continue;
      for (const j of [i - 1, i + 1, i - W, i + W, i - W - 1, i - W + 1, i + W - 1, i + W + 1]) { if (j < 0 || j >= N) continue; const t = TK.lab[j]; if (t && gOf[t] >= 0) c.touch.add(gOf[t]); }
    }
  }
  /* a short thin piece hanging off one object (a tail, a spike, a whisker) belongs to that object */
  const gpart = gl.map((g, k) => parts.find(p => p.comps === g));
  const gsize = g => Math.max(Math.max(...g.map(c => c.x1)) - Math.min(...g.map(c => c.x0)), Math.max(...g.map(c => c.y1)) - Math.min(...g.map(c => c.y0)));
  const lines = [], maybe = [];
  /* a thin piece that lies inside the text's area is part of the lettering (a thin stroke, an outline
     around the letters, a joining swash, leftovers of a glow), never a separate wire */
  const gbox = gl.map(g => [Math.min(...g.map(c => c.x0)), Math.min(...g.map(c => c.y0)), Math.max(...g.map(c => c.x1)), Math.max(...g.map(c => c.y1))]);
  const inside = (c, k) => {
    const b = gbox[k], m = Math.round((b[3] - b[1]) * .12);
    const ix = Math.min(c.x1, b[2] + m) - Math.max(c.x0, b[0] - m) + 1, iy = Math.min(c.y1, b[3] + m) - Math.max(c.y0, b[1] - m) + 1;
    return ix > 0 && iy > 0 && ix * iy >= .7 * (c.x1 - c.x0 + 1) * (c.y1 - c.y0 + 1);
  };
  /* ...and it hugs the letters: nearly all of it runs close along their edges (a chain or wire crosses the gaps) */
  const notTk = new Uint8Array(N); for (let i = 0; i < N; i++) notTk[i] = thick[i] ? 0 : 1;
  const dTk = chamfer(notTk, W, H, false);
  const hugs = c => {
    const lim = Math.max(3, c.md * 4 + 2); let near = 0;
    for (let y = c.y0; y <= c.y1; y++) for (let x = c.x0; x <= c.x1; x++) { const i = y * W + x; if (c.lab[i] === c.id && dTk[i] <= lim) near++; }
    return near >= c.n * .8;
  };
  /* a stroke of a letter gets thinner toward its end; a chain or a wire has the same width everywhere */
  const blade = c => {
    const v = []; let mx = 0, my = 0; for (let y = Math.max(1, c.y0); y <= Math.min(H - 2, c.y1); y++) for (let x = Math.max(1, c.x0); x <= Math.min(W - 2, c.x1); x++) { const i = y * W + x; if (c.lab[i] === c.id && dt[i] >= 1 && dt[i] >= dt[i - 1] && dt[i] >= dt[i + 1] && dt[i] >= dt[i - W] && dt[i] >= dt[i + W]) { v.push([x, y, dt[i]]); mx += x; my += y; } }
    if (v.length < 12) return false; mx /= v.length; my /= v.length; let xx = 0, yy = 0, xy = 0; for (const [x, y] of v) { xx += (x - mx) ** 2; yy += (y - my) ** 2; xy += (x - mx) * (y - my); }
    const an = .5 * Math.atan2(2 * xy, xx - yy), cs = Math.cos(an), sn = Math.sin(an); for (const q of v) q[3] = (q[0] - mx) * cs + (q[1] - my) * sn; v.sort((p, q) => p[3] - q[3]);
    const m = [0, 1, 2, 3].map(k => { const g = v.slice(Math.floor(v.length * k / 4), Math.floor(v.length * (k + 1) / 4)).map(q => q[2]).sort((p, q) => p - q); return g[g.length >> 1]; }), up = m[3] > m[0] ? m : m.slice().reverse();
    return up[3] > 1.6 * up[0] && up[1] >= up[0] * .9 && up[2] >= up[1] * .9 && up[3] >= up[2] * .9;
  };
  const sharp = S.parts.cut > 1 && !S.text.on, near = rw * 2.2;
  const gMax = gl.map(g => { const a = g.map(c => c.y1 - c.y0 + 1).sort((p, q) => p - q); return a[a.length >> 1]; });
  if (sharp) SEG.dbg.thin = [];
  for (const c of tn) {
    const t = [...c.touch];
    if (sharp && t.length) {
      /* where does it touch the letters, and is it a real line of its own? A tip hangs on one end; a spike drawn as an outline is solid once its gap is closed */
      const px = [], who = {}, pw = c.x1 - c.x0 + 1, cut = new Uint8Array(pw * (c.y1 - c.y0 + 1)); let fill = 0, own = 0, by = 0;
      for (let y = c.y0; y <= c.y1; y++) for (let x = c.x0; x <= c.x1; x++) if (c.lab[y * W + x] === c.id) cut[(y - c.y0) * pw + x - c.x0] = 1;
      const solid = solidMap(cut, pw, c.y1 - c.y0 + 1, rw * 1.15, chamfer);
      for (let y = c.y0; y <= c.y1; y++) for (let x = c.x0; x <= c.x1; x++) { const i = y * W + x; if (c.lab[i] !== c.id) continue; fill += solid[(y - c.y0) * pw + x - c.x0]; own += dt[i]; if (dTk[i] < near) by++; let hit = -1; for (const j of [i - 1, i + 1, i - W, i + W]) if (j >= 0 && j < N && TK.lab[j] && gOf[TK.lab[j]] >= 0) hit = gOf[TK.lab[j]]; if (hit >= 0) { px.push(i); who[hit] = (who[hit] || 0) + 1; } }
      const ends = places(px, W).length, g = +(Object.entries(who).sort((p, q) => q[1] - p[1])[0] || [t[0]])[0], tall = gpart[g].kind === 'text' ? gMax[g] : gsize(gl[g]);
      fill /= own; by /= c.n; let fat = 0; for (const v of solid) if (v > fat) fat = v; const slim = 2 * fat / Math.hypot(pw, c.y1 - c.y0 + 1); let bn = 0; for (let y = c.y0; y <= c.y1; y++) for (let x = c.x0; x <= c.x1; x++) { const i = y * W + x; if (c.lab[i] === c.id && dTk[i] < rw) bn++; } bn /= c.n;
      SEG.dbg.thin.push(['slim', +slim.toFixed(2), 'near', +bn.toFixed(2), +rw.toFixed(1), c.n, +c.len.toFixed(0), +c.md.toFixed(1), ends, +fill.toFixed(2), +(c.len / tall).toFixed(2), blade(c)]);
      const rope = ends > 1 && !blade(c) && c.len > c.md * 48;   /* a chain or a wire that hangs between letters */
      if (!rope && (fill > 1.5 || by > .85) || (ends < 2 && (blade(c) || c.len < tall * 1.5)) || (ends > 1 && !rope && c.len < tall * .5)) { gpart[g].comps.push(c); gpart[g].n += c.n; continue; }
    }
    const hold = t.find(k => gpart[k].kind === 'text') ?? (t.length ? -1 : gl.findIndex((g, k) => gpart[k].kind === 'text' && inside(c, k)));
    if (hold >= 0 && c.len < maxDim * .4 && blade(c)) { gpart[hold].comps.push(c); gpart[hold].n += c.n; continue; }
    const inText = gl.findIndex((g, k) => gpart[k].kind === 'text' && inside(c, k) && hugs(c));
    if (inText >= 0) { gpart[inText].comps.push(c); gpart[inText].n += c.n; continue; }
    /* too thick for a wire or chain (a round letter of bubble text, a band of glow): stays with what it touches */
    if (c.md > maxDim * .008 && c.md > rw * .18) {
      if (t.length) { const g = t.reduce((a, b) => gl[b].reduce((s2, x) => s2 + x.n, 0) > gl[a].reduce((s2, x) => s2 + x.n, 0) ? b : a); gpart[g].comps.push(c); gpart[g].n += c.n; }
      else parts.push({kind: 'object', comps: [c], n: c.n});
      continue;
    }
    if (t.length === 1 && gpart[t[0]].kind === 'object' && c.len < gsize(gl[t[0]]) * .9) { gpart[t[0]].comps.push(c); gpart[t[0]].n += c.n; continue; }
    if (t.length === 1 && c.len < gsize(gl[t[0]]) * .22) { maybe.push([c, t[0]]); continue; }
    if (c.len < maxDim * .12 && c.n < mA * .004) continue;
    /* compact and on its own (an icon next to the text): an object, not a line */
    const bw = c.x1 - c.x0 + 1, bh = c.y1 - c.y0 + 1, fill = c.n / (bw * bh), asp = Math.max(bw, bh) / Math.min(bw, bh);
    if (!t.length && fill > .3 && asp < 4) { parts.push({kind: 'object', comps: [c], n: c.n}); continue; }
    lines.push(c);
  }
  /* a short thin piece on the text is part of a chain when a chain of the same width was found, else a letter detail */
  for (const [c, g] of maybe) {
    if (lines.some(l => Math.max(l.md, c.md) / Math.min(l.md, c.md) < 1.5)) lines.push(c);
    else { gpart[g].comps.push(c); gpart[g].n += c.n; }
  }
  /* pieces of one chain or wire (cut where it crosses letters) have the same width: keep them together */
  const used = new Set();
  for (let i = 0; i < lines.length; i++) {
    if (used.has(i)) continue; const grp = [lines[i]]; used.add(i);
    for (let j = i + 1; j < lines.length; j++) if (!used.has(j) && Math.max(lines[i].md, lines[j].md) / Math.min(lines[i].md, lines[j].md) < 1.6) { grp.push(lines[j]); used.add(j); }
    const ring = grp.some(c => enclosesHole(c.lab, c.id, c, W, H));
    parts.push({kind: ring ? 'ring' : 'line', comps: grp, n: grp.reduce((s2, c) => s2 + c.n, 0)});
  }
  parts.sort((a, b) => b.n - a.n);
  parts = parts.filter((p, i) => i === 0 || p.n >= mA * .025 || p.kind === 'line' || p.kind === 'ring').slice(0, SEG_MAX);
  /* every pixel goes to the nearest kept piece */
  const plab = new Uint8Array(N), clab = new Int16Array(N), q = new Int32Array(N); let qt = 0, qh = 0, ci = 0;
  parts.forEach((pt, pi) => pt.comps.forEach(c => {
    ci++;
    for (let y = c.y0; y <= c.y1; y++) for (let x = c.x0; x <= c.x1; x++) { const i = y * W + x; if (c.lab[i] === c.id && !plab[i]) { plab[i] = pi + 1; clab[i] = ci; q[qt++] = i; } }
  }));
  if (!qt) { plab.fill(1); clab.fill(1); parts = [{kind: 'object', comps: [], n: mA}]; }
  /* first inside the drawn shapes, the wide places before the narrow ones: two pieces that touch are cut at the thinnest point, so the tip of a letter stays with its letter */
  const bk = Array.from({length: 256}, () => []), lv = i => Math.min(255, Math.round(dt[i] * 3)); let top = 0;
  for (let k = 0; k < qt; k++) bk[lv(q[k])].push(q[k]); top = 255;
  while (top >= 0) {
    const L = bk[top]; if (!L.length) { top--; continue; }
    bk[top] = []; let up = -1;
    for (const i of L) { const x = i % W, a = plab[i], b = clab[i], go = j => { if (plab[j] || !M[j]) return; plab[j] = a; clab[j] = b; const v = lv(j); bk[v].push(j); if (v > up) up = v; }; if (x > 0) go(i - 1); if (x < W - 1) go(i + 1); if (i >= W) go(i - W); if (i < N - W) go(i + W); }
    if (up > top) top = up;
  }
  /* then over the empty space */
  qt = 0; for (let i = 0; i < N; i++) if (plab[i]) q[qt++] = i;
  while (qh < qt) {
    const i = q[qh++], x = i % W, a = plab[i], b = clab[i], go = j => { if (!plab[j]) { plab[j] = a; clab[j] = b; q[qt++] = j; } };
    if (x > 0) go(i - 1); if (x < W - 1) go(i + 1); if (i >= W) go(i - W); if (i < N - W) go(i + W);
  }
  SEG.clab = clab;
  const cnt = {}, label = {text: 'Text', object: 'Object', line: 'Chain / line', ring: 'Ring'};
  let metas = parts.map(p => { cnt[p.kind] = (cnt[p.kind] || 0) + 1; return {kind: p.kind, name: T(label[p.kind]) + (cnt[p.kind] > 1 ? ' ' + cnt[p.kind] : '')}; });
  let lab = plab;
  const U = SEG.user;
  if (U && U.W === W && U.H === H && U.name === LOGO.name) { lab = U.lab.slice(); metas = U.parts.map(m => ({...m})); }
  else if (U) { SEG.user = null; IDB.set('parts', null); toast(T('Your hand-made parts were reset because the cut-out changed.'), 4000); }
  finalizeParts(lab, metas);
}
function finalizeParts(plab, metas) {
  const {W, H, M, rgba, clab} = SEG, N = W * H, n = metas.length;
  const st = metas.map(() => ({n: 0, x0: W, y0: H, x1: -1, y1: -1, r: 0, g: 0, b: 0, w: 0, cl: new Map()}));
  for (let i = 0; i < N; i++) {
    if (!M[i]) continue; const k = plab[i] - 1; if (k < 0 || k >= n) continue;
    const o = st[k], x = i % W, y = (i / W) | 0; o.n++;
    if (x < o.x0) o.x0 = x; if (x > o.x1) o.x1 = x; if (y < o.y0) o.y0 = y; if (y > o.y1) o.y1 = y;
    const a = rgba[i * 4 + 3] / 255; o.r += rgba[i * 4] * a; o.g += rgba[i * 4 + 1] * a; o.b += rgba[i * 4 + 2] * a; o.w += a;
    o.cl.set(clab[i], (o.cl.get(clab[i]) || 0) + 1);
  }
  const keep = [], remap = new Uint8Array(256);
  st.forEach((o, k) => { if (o.n > 0) { remap[k + 1] = keep.length + 1; keep.push(k); } });
  if (keep.length !== n) for (let i = 0; i < N; i++) plab[i] = remap[plab[i]];
  SEG.plab = plab;
  const sc = TRACE.F.sc;
  SEG.parts = keep.map((k, j) => {
    const o = st[k], m = metas[k], cw = Math.max(1e-6, o.w);
    const letters = [...o.cl.entries()].filter(([, c]) => c > o.n * .01).map(([c]) => c);
    const lx = {}; for (const c of letters) lx[c] = 0;
    const col = '#' + new THREE.Color(o.r / cw / 255, o.g / cw / 255, o.b / cw / 255).getHexString();
    return {key: 'p' + j, kind: m.kind, name: m.name, n: o.n, bbox: [o.x0, o.y0, o.x1, o.y1], col, letters,
      cx: ((o.x0 + o.x1) / 2 - W / 2) * sc, cy: (H / 2 - (o.y0 + o.y1) / 2) * sc, thumb: ''};
  });
  /* letters left to right */
  for (const p of SEG.parts) if (p.letters.length > 1) {
    const sx = {}, sn = {}; for (let i = 0; i < N; i++) { if (!M[i] || plab[i] !== SEG.parts.indexOf(p) + 1) continue; const c = clab[i]; sx[c] = (sx[c] || 0) + i % W; sn[c] = (sn[c] || 0) + 1; }
    p.letters = p.letters.filter(c => sn[c]).sort((a, b) => sx[a] / sn[a] - sx[b] / sn[b]);
  }
  SEG.parts.forEach((p, k) => { p.thumb = partThumb(k); });
  if (SEG.sel >= SEG.parts.length) SEG.sel = -1;
  ensureItems();
}
function partThumb(k) {
  const {W, M, rgba, plab} = SEG, [x0, y0, x1, y1] = SEG.parts[k].bbox, w = x1 - x0 + 1, h = y1 - y0 + 1;
  const c = canvas(w, h), x = c.getContext('2d'), id = x.createImageData(w, h);
  for (let y = 0; y < h; y++) for (let xx = 0; xx < w; xx++) {
    const i = (y + y0) * W + xx + x0, o = (y * w + xx) * 4;
    if (M[i] && plab[i] === k + 1) { id.data[o] = rgba[i * 4]; id.data[o + 1] = rgba[i * 4 + 1]; id.data[o + 2] = rgba[i * 4 + 2]; id.data[o + 3] = Math.max(140, rgba[i * 4 + 3]); }
  }
  x.putImageData(id, 0, 0);
  return toCanvas(c, 96).toDataURL('image/png');
}
/* where a part or model sits: offset from its rest place, rotation in degrees, size and stretch */
const PLACE0 = {x: 0, y: 0, z: 0, rx: 0, ry: 0, rz: 0, s: 1, sx: 1, sy: 1, sz: 1};
function segDefaults(kind) {
  const b = {style: 'logo', anim: 'none', amt: 1, speed: 1, offset: 0, depth: 1, mat: '', hide: false, letters: false, stagger: .08, ...PLACE0};
  if (kind === 'object') Object.assign(b, {anim: 'float', amt: .7, offset: .25});
  if (kind === 'line' || kind === 'ring') Object.assign(b, {style: 'tube', anim: 'flow'});
  return b;
}
function ensureItems() {
  if (!S.parts.items) S.parts.items = {};
  for (const p of SEG.parts) S.parts.items[p.key] = Object.assign(segDefaults(p.kind), S.parts.items[p.key] || {});
}
function segMode() { return !!(S.parts.on && SEG.parts.length > 1); }

/* field of one part (or one letter of it), cropped, for tracing or inflating */
function partField(k, letter, lab) {
  const F = TRACE.F, {W, H, plab} = SEG, clab = lab || SEG.clab, P = F.P, b = (lab ? allParts() : SEG.parts[k]).bbox;
  const gx0 = Math.max(0, b[0] + P - 4), gy0 = Math.max(0, b[1] + P - 4), gx1 = Math.min(F.gw - 1, b[2] + P + 4), gy1 = Math.min(F.gh - 1, b[3] + P + 4);
  const lw = gx1 - gx0 + 1, lh = gy1 - gy0 + 1;
  let m = new Float32Array(lw * lh);
  for (let y = 0; y < lh; y++) for (let x = 0; x < lw; x++) {
    const px = x + gx0 - P, py = y + gy0 - P; if (px < 0 || py < 0 || px >= W || py >= H) continue;
    const i = py * W + px; if ((lab || plab[i] === k + 1) && (!letter || clab[i] === letter)) m[y * lw + x] = 1;
  }
  m = blurField(m, lw, lh);
  const v = new Float32Array(lw * lh);
  for (let y = 0; y < lh; y++) for (let x = 0; x < lw; x++) v[y * lw + x] = F.v[(y + gy0) * F.gw + x + gx0] * Math.min(1, m[y * lw + x] * 1.6);
  return {v, gw: lw, gh: lh, ox: gx0, oy: gy0};
}

/* ---------------------------------------------------------------- skeleton: centre lines for tubes, chains and beads */
function zhangSuen(im, w, h) {
  const del = []; let ch = true, guard = 0;
  while (ch && guard++ < 200) {
    ch = false;
    for (let pass = 0; pass < 2; pass++) {
      del.length = 0;
      for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) {
        const i = y * w + x; if (!im[i]) continue;
        const p2 = im[i - w], p3 = im[i - w + 1], p4 = im[i + 1], p5 = im[i + w + 1], p6 = im[i + w], p7 = im[i + w - 1], p8 = im[i - 1], p9 = im[i - w - 1];
        const B = p2 + p3 + p4 + p5 + p6 + p7 + p8 + p9; if (B < 2 || B > 6) continue;
        const A = (!p2 && p3) + (!p3 && p4) + (!p4 && p5) + (!p5 && p6) + (!p6 && p7) + (!p7 && p8) + (!p8 && p9) + (!p9 && p2); if (A !== 1) continue;
        if (pass === 0 ? (p2 && p4 && p6) || (p4 && p6 && p8) : (p2 && p4 && p8) || (p2 && p6 && p8)) continue;
        del.push(i);
      }
      if (del.length) { ch = true; for (const i of del) im[i] = 0; }
    }
  }
  /* staircase corners: a pixel whose only two neighbours touch each other diagonally is not needed */
  for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) {
    const i = y * w + x; if (!im[i]) continue;
    const n = im[i - w], e = im[i + 1], s = im[i + w], ww = im[i - 1], cnt = n + e + s + ww + im[i - w - 1] + im[i - w + 1] + im[i + w - 1] + im[i + w + 1];
    if (cnt === 2 && ((n && e) || (e && s) || (s && ww) || (ww && n))) im[i] = 0;
  }
}
function partSkeleton(k, letter, lab) {
  const {W, H, M, dt, plab} = SEG, clab = lab || SEG.clab, b = (lab ? allParts() : SEG.parts[k]).bbox, x0 = b[0] - 1, y0 = b[1] - 1, w = b[2] - b[0] + 3, h = b[3] - b[1] + 3, sc = TRACE.F.sc;
  const im = new Uint8Array(w * h);
  for (let y = b[1]; y <= b[3]; y++) for (let x = b[0]; x <= b[2]; x++) { const i = y * W + x; if (M[i] && (lab || plab[i] === k + 1) && (!letter || clab[i] === letter)) im[(y - y0) * w + x - x0] = 1; }
  zhangSuen(im, w, h);
  const N8 = [-w - 1, -w, -w + 1, -1, 1, w - 1, w, w + 1];
  const nbs = i => { const r = []; for (const d of N8) if (im[i + d]) r.push(i + d); return r; };
  const deg = new Uint8Array(w * h); for (let i = 0; i < w * h; i++) if (im[i]) deg[i] = nbs(i).length;
  const vis = new Uint8Array(w * h), raw = [];
  const walk = (start, first) => {
    const p = [start, first]; let prev = start, cur = first, guard = 0;
    while (deg[cur] === 2 && guard++ < 1e5) {
      vis[cur] = 1; const nx = nbs(cur).find(j => j !== prev && (deg[j] !== 2 || !vis[j]));
      if (nx === undefined) break; prev = cur; cur = nx; p.push(cur);
    }
    return p;
  };
  for (let i = 0; i < w * h; i++) if (im[i] && deg[i] !== 2) for (const j of nbs(i)) if (deg[j] === 2 && !vis[j]) raw.push({px: walk(i, j), closed: false});
  for (let i = 0; i < w * h; i++) if (im[i] && deg[i] === 2 && !vis[i]) { vis[i] = 1; const p = walk(i, nbs(i)[0]); raw.push({px: p, closed: true}); }
  const gxy = i => [i % w + x0, ((i / w) | 0) + y0];
  const dtAt = i => { const [x, y] = gxy(i); return dt[Math.min(H - 1, Math.max(0, y)) * W + Math.min(W - 1, Math.max(0, x))]; };
  let paths = raw.map(r => ({pts: r.px.map(gxy), closed: r.closed, ends: [r.px[0], r.px[r.px.length - 1]].map(i => deg[i]), rads: r.px.map(dtAt)})).filter(p => p.pts.length >= 2);
  if (!paths.length) return [];
  const allR = paths.flatMap(p => p.rads).sort((a, b) => a - b), medR = allR[allR.length >> 1] || 1;
  /* drop short spurs, then join pieces that meet end to end */
  if (paths.length > 1) paths = paths.filter(p => p.closed || p.pts.length > medR * 2.4 || (p.ends[0] !== 1 && p.ends[1] !== 1));
  paths.sort((a, b) => b.pts.length - a.pts.length); paths = paths.slice(0, 60);
  const d2 = (a, b) => (a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2;
  for (let again = true, guard = 0; again && guard < 200; guard++) {
    again = false;
    outer: for (let i = 0; i < paths.length; i++) for (let j = i + 1; j < paths.length; j++) {
      const A = paths[i], B = paths[j]; if (A.closed || B.closed) continue;
      for (const [ea, eb] of [[1, 0], [0, 1], [1, 1], [0, 0]]) {
        const pa = ea ? A.pts[A.pts.length - 1] : A.pts[0], pb = eb ? B.pts[B.pts.length - 1] : B.pts[0];
        if (d2(pa, pb) > 7) continue;
        const others = paths.filter((p, k2) => k2 !== i && k2 !== j && !p.closed && (d2(p.pts[0], pa) <= 7 || d2(p.pts[p.pts.length - 1], pa) <= 7));
        if (others.length) continue;
        const a = ea ? A.pts : A.pts.slice().reverse(), bb = eb ? B.pts.slice().reverse() : B.pts, ar = ea ? A.rads : A.rads.slice().reverse(), br = eb ? B.rads.slice().reverse() : B.rads;
        paths[i] = {pts: a.concat(bb), rads: ar.concat(br), closed: false, ends: [0, 0]}; paths.splice(j, 1); again = true; break outer;
      }
    }
  }
  /* smooth, simplify, to world units */
  const out = [];
  for (const p of paths) {
    let pts = p.pts.map(q => [q[0], q[1]]); const n = pts.length;
    for (let pass = 0; pass < 2; pass++) {
      const o = pts.map(q => q.slice());
      for (let i = 0; i < n; i++) {
        if (!p.closed && (i === 0 || i === n - 1)) continue; let sx = 0, sy = 0, c = 0;
        for (let k2 = -3; k2 <= 3; k2++) { let j = i + k2; if (p.closed) j = (j + n) % n; else if (j < 0 || j >= n) continue; sx += pts[j][0]; sy += pts[j][1]; c++; }
        o[i] = [sx / c, sy / c];
      }
      pts = o;
    }
    const step = Math.max(1, Math.round(n / 160)); const sp = pts.filter((_, i) => i % step === 0 || i === n - 1);
    const rs = p.rads.slice().sort((a, b) => a - b), rad = Math.max(.0045, (rs[rs.length >> 1] - .35) * sc);
    let len = 0; for (let i = 1; i < sp.length; i++) len += Math.hypot(sp[i][0] - sp[i - 1][0], sp[i][1] - sp[i - 1][1]);
    if (len * sc < rad * 2.5 || sp.length < 2) continue;
    out.push({pts: sp.map(([x, y]) => new THREE.Vector3((x - W / 2) * sc, (H / 2 - y) * sc, 0)), closed: p.closed && sp.length > 3, rad, len: len * sc});
  }
  return out;
}

/* ---------------------------------------------------------------- geometry builders */
function projUV(g) {
  const pos = g.attributes.position, wd = TRACE.wd, hd = TRACE.hd, uv = new Float32Array(pos.count * 2), uv1 = new Float32Array(pos.count * 2);
  for (let i = 0; i < pos.count; i++) { uv[i * 2] = pos.getX(i) / wd + .5; uv[i * 2 + 1] = pos.getY(i) / hd + .5; uv1[i * 2] = pos.getX(i) * .5 + pos.getZ(i) * .3; uv1[i * 2 + 1] = pos.getY(i) * .5; }
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); if (!g.attributes.uv1) g.setAttribute('uv1', new THREE.BufferAttribute(uv1, 2));
  return g;
}
/* three.js fills the front of a bevelled letter from an outline that is shrunk by the bevel. At needle-sharp tips that shrunk outline can cross itself, and then
   an open letter such as U gets filled in. Every front is checked: if its triangles don't add up to the letter's own area, the clean, unshrunk outline decides. */
function safeCaps(shapes, build) {
  const SU = THREE.ShapeUtils, own = SU.triangulateShape, ar = q => { let a = 0; for (let i = 0, j = q.length - 1; i < q.length; j = i++) a += q[j].x * q[i].y - q[i].x * q[j].y; return a / 2; }; let n = 0;
  SU.triangulateShape = function (c, holes) {
    const f = own.call(SU, c, holes), sh = shapes[n++], v = [c, ...holes].flat(); let sum = 0;
    for (const [i, j, k] of f) sum += Math.abs((v[j].x - v[i].x) * (v[k].y - v[i].y) - (v[k].x - v[i].x) * (v[j].y - v[i].y)) / 2;
    const want = Math.abs(ar(c)) - holes.reduce((s, h) => s + Math.abs(ar(h)), 0); if (Math.abs(sum - want) <= want * .003 || !sh) return f;
    const P = sh.extractPoints(1); let o = P.shape; if (!SU.isClockWise(o)) { o = o.reverse(); P.holes.forEach((h, i) => { if (SU.isClockWise(h)) P.holes[i] = h.reverse(); }); }
    return o.length === c.length && P.holes.length === holes.length && P.holes.every((h, i) => h.length === holes[i].length) ? own.call(SU, o, P.holes) : f;
  };
  try { return build(); } finally { SU.triangulateShape = own; }
}
function extrudeShapes(shapes, depth, bs, bt, segs, crease = 48, split = false) {
  const wd = TRACE.wd, hd = TRACE.hd;
  const UVG = {
    generateTopUV(g, v, a, b, c) { return [a, b, c].map(i => new THREE.Vector2(v[i * 3] / wd + .5, v[i * 3 + 1] / hd + .5)); },
    generateSideWallUV(g, v, a, b, c, d) { return [a, b, c, d].map(i => new THREE.Vector2(v[i * 3] / wd + .5, v[i * 3 + 1] / hd + .5)); },
  };
  const geo = safeCaps(shapes, () => new THREE.ExtrudeGeometry(shapes, {depth, steps: 1, curveSegments: 1, bevelEnabled: bs > .0005 && bt > .0005, bevelThickness: bt, bevelSize: bs, bevelOffset: -bs, bevelSegments: segs, UVGenerator: UVG}));
  geo.translate(0, 0, -depth / 2);
  const g = toCreasedNormals(geo, THREE.MathUtils.degToRad(crease)); if (g !== geo) geo.dispose();
  /* keep the front and back faces perfectly flat (no shading streaks on big cap triangles) */
  const nrm = g.attributes.normal, caps = g.groups.filter(x => x.materialIndex === 0);   /* one per letter or shape */
  if (caps.length) {
    /* chiselled metal: the face is very slightly domed for the light only, so a reflection glides across it instead of switching on and off */
    const pos = g.attributes.position, k = split ? .3 : 0;
    for (const cap of caps) for (let i = cap.start; i < cap.start + cap.count; i++) { const sg = pos.getZ(i) > 0 ? 1 : -1, x = k * pos.getX(i), y = k * 1.3 * pos.getY(i), l = 1 / Math.hypot(x, y, 1); nrm.setXYZ(i, x * l, y * l, sg * l); }
    nrm.needsUpdate = true;
  }
  /* second UV set for patterns: flat on the caps, wrapped along the walls */
  const pos = g.attributes.position, uv1 = new Float32Array(pos.count * 2), side = g.groups.filter(x => x.materialIndex === 1);
  for (let i = 0; i < pos.count; i++) { uv1[i * 2] = pos.getX(i) * .5; uv1[i * 2 + 1] = pos.getY(i) * .5; }
  for (const gr of side) for (let i = gr.start; i < gr.start + gr.count; i++) { uv1[i * 2] = (pos.getX(i) + pos.getY(i)) * .5; uv1[i * 2 + 1] = pos.getZ(i) * .5; }
  g.setAttribute('uv1', new THREE.BufferAttribute(uv1, 2));
  if (split) splitBevel(g, depth);
  return g;
}
/* face (0), walls (1) and bevels (2) as separate groups, so each can be its own metal */
function splitBevel(g, depth) {
  const pos = g.attributes.position, uv1 = g.attributes.uv1, isCap = new Uint8Array(pos.count / 3), C = [], W = [], B = [], lim = depth / 2 + 1e-4;
  for (const x of g.groups) if (x.materialIndex === 0) isCap.fill(1, x.start / 3, (x.start + x.count) / 3);
  for (let i = 0; i < pos.count; i += 3) {
    if (isCap[i / 3]) { C.push(i); continue; }
    const wall = Math.max(Math.abs(pos.getZ(i)), Math.abs(pos.getZ(i + 1)), Math.abs(pos.getZ(i + 2))) <= lim; (wall ? W : B).push(i);
    if (wall) for (let j = i; j < i + 3; j++) uv1.setXY(j, (pos.getX(j) + pos.getY(j)) * .5, pos.getZ(j) / depth + .5);
  }
  const ord = [...C, ...W, ...B];
  for (const a of Object.values(g.attributes)) { const n = a.itemSize * 3, src = a.array.slice(); ord.forEach((t, k) => { for (let j = 0; j < n; j++) a.array[k * n + j] = src[t * a.itemSize + j]; }); a.needsUpdate = true; }
  g.clearGroups(); let at = 0; [C, W, B].forEach((L, m) => { if (L.length) g.addGroup(at, L.length * 3, m); at += L.length * 3; });
}
function flatGeo(shapes, hs, depthMul, chisel = false) {
  /* the bevel must fit inside the thinnest strokes too, or their faces fold over */
  if (TRACE && TRACE.thin) hs = Math.min(hs, Math.max(TRACE.thin * 1.1, hs * .4));
  const depth = Math.max(.01, S.obj.depth * depthMul), sm = S.obj.smooth;
  const bs = sm * Math.min(.06, hs * .55), bt = sm * Math.min(depth * .45, .08, bs * 1.3 + .005);
  if (chisel) {
    /* one straight, wide cut with crisp corners, like a cast metal badge */
    const c = Math.min(.05, hs * .62) * (.45 + .55 * sm), g = carveGeo(shapes, {half: Math.max(.004, hs), slope: .8, body: depth / 2, lip: 0, cap: 1, step: clamp(c * .4, .0045, .012), flat: c});
    if (!g.attributes.position.count) return extrudeShapes(shapes, depth, c, c * .8, 1, 26, true);
    projUV(g); const u = g.attributes.uv1, p = g.attributes.position, [a, n] = g.userData.wall;
    for (let i = a; i < p.count; i++) { const wall = i < a + n; u.setXY(i, (p.getX(i) + p.getY(i)) * .5, wall ? p.getZ(i) / depth + .5 : p.getZ(i) * .5); }
    return g;
  }
  return extrudeShapes(shapes, depth, bs, bt, Math.round(3 + sm * 6), 48, S.obj.two);
}
/* Carved: two flat faces that meet in a sharp line down the middle of every stroke */
function carvedGeo(shapes, hs, depthMul) {
  const D = Math.max(.02, S.obj.depth * depthMul), half = Math.max(.004, hs), body = D * .28, g = carveGeo(shapes, {half, slope: .3 + 1.7 * Math.min(.5, D), body, lip: Math.min(half * .16, .012) * (.35 + S.obj.smooth), cap: half * 2.4, step: clamp(half * .28, .0055, .014)});
  if (!g.attributes.position.count) return null; projUV(g); const u = g.attributes.uv1, p = g.attributes.position, [a, n] = g.userData.wall;
  for (let i = a; i < a + n; i++) u.setXY(i, (p.getX(i) + p.getY(i)) * .5, p.getZ(i) / (body * 2) + .5);
  return g;
}
/* Round (inflated) body: inside the outline h solves a Poisson equation (h = 0 on the edge), and the
   surface height is sqrt(2h): across any stroke that is a circle, so letters become round tubes and
   big areas become soft pillows. The edge follows the traced outline exactly (marching squares). */
function inflateField(fd, depthMul) {
  const F = TRACE.F, s = Math.max(1, Math.round(Math.max(F.W, F.H) / 300)), sc = F.sc, P = F.P;
  const sw = Math.floor((fd.gw - 1) / s) + 1, sh = Math.floor((fd.gh - 1) / s) + 1, N = sw * sh;
  const val = new Float32Array(N);
  for (let y = 0; y < sh; y++) for (let x = 0; x < sw; x++) val[y * sw + x] = (x === 0 || y === 0 || x === sw - 1 || y === sh - 1) ? 0 : fd.v[(y * s) * fd.gw + x * s];
  const ins = new Uint8Array(N), list = []; for (let i = 0; i < N; i++) if (val[i] >= .5) { ins[i] = 1; list.push(i); }
  if (!list.length) return null;
  const idx = Int32Array.from(list), dd = chamfer(ins, sw, sh, true), h = new Float32Array(N);
  let maxD = 1; for (const i of idx) { h[i] = dd[i] * dd[i] * .45; if (dd[i] > maxD) maxD = dd[i]; }
  const om = 2 / (1 + Math.PI / Math.max(4, maxD * 2.2)), iters = clamp(Math.round(maxD * 3 + 40), 40, 700);
  for (let it = 0; it < iters; it++) for (let k = 0; k < idx.length; k++) { const i = idx[k]; h[i] += om * ((h[i - 1] + h[i + 1] + h[i - sw] + h[i + sw] + 1) / 4 - h[i]); }
  const tf = Math.max(.1, S.obj.depth / .16 * depthMul), Zc = .075 * tf, cell = s * sc;
  /* real relief from the artwork: light lines of the logo rise, dark lines sink (front only, fading out at the rim) */
  const RL = relief(), emb = S.obj.detail * .055 * tf;
  const relAt = (gx, gy) => RL.r[clamp(Math.round((gy * s - P + fd.oy) / F.H * RL.h), 0, RL.h - 1) * RL.w + clamp(Math.round((gx * s - P + fd.ox) / F.W * RL.w), 0, RL.w - 1)];
  const zOf = (i, bk) => { const z0 = Math.sqrt(Math.max(0, 2 * h[i])) * cell * tf, z = Zc * Math.tanh(z0 / Zc); return bk || !emb ? z : z + emb * relAt(i % sw, (i / sw) | 0) * Math.min(1, z / (Zc * .5)); };
  /* Smooth normals straight from the height function (not from the triangles), so polished metal reflects in clean
     curves: n = (-dz/dx, -dz/dy, 1) scaled by sqrt(2h), which is exactly sideways at the rim. */
  let gX = new Float32Array(N), gY = new Float32Array(N), gW = new Float32Array(N); const nor = [];
  for (const i of idx) { gX[i] = (h[i + 1] - h[i - 1]) / 2; gY[i] = (h[i + sw] - h[i - sw]) / 2; gW[i] = 1; }
  for (let k = 0; k < 3; k++) {
    const X = new Float32Array(N), Y = new Float32Array(N), M = new Float32Array(N);
    for (let y = 1; y < sh - 1; y++) for (let x = 1; x < sw - 1; x++) {
      const i = y * sw + x; let a = 0, b = 0, m = 0;
      for (let v = -1; v < 2; v++) for (let u = -1; u < 2; u++) { const j = i + v * sw + u; if (!gW[j]) continue; const q = (2 - Math.abs(u)) * (2 - Math.abs(v)); a += gX[j] * q; b += gY[j] * q; m += q; }
      if (m) { X[i] = a / m; Y[i] = b / m; M[i] = 1; }
    }
    gX = X; gY = Y; gW = M;
  }
  const pushN = (i, bk) => {
    const rt = Math.sqrt(Math.max(0, 2 * h[i])), th = Math.tanh(rt * cell * tf / Zc), q = tf * (1 - th * th); let x = -q * gX[i], y = q * gY[i];
    if (!bk && emb) { const gx = i % sw, gy = (i / sw) | 0, w = Math.min(1, th * 2) * rt * emb / cell / 2; x -= w * (relAt(gx + 1, gy) - relAt(gx - 1, gy)); y += w * (relAt(gx, gy + 1) - relAt(gx, gy - 1)); }
    const l = Math.hypot(x, y, rt) || 1; nor.push(x / l, y / l, (bk ? -rt : rt) / l);
  };
  const pos = [], index = [], front = new Int32Array(N).fill(-1), back = new Int32Array(N).fill(-1), edges = new Map();
  const wx = gx => (gx * s - P + fd.ox - F.W / 2) * sc, wy = gy => (F.H / 2 - (gy * s - P + fd.oy)) * sc;
  const corner = (i, bk) => { const m = bk ? back : front; if (m[i] < 0) { const x = i % sw, y = (i / sw) | 0; m[i] = pos.length / 3; pos.push(wx(x), wy(y), bk ? -zOf(i, true) : zOf(i, false)); pushN(i, bk); } return m[i]; };
  const edge = (i, j) => {
    const key = i < j ? i * 2 + (Math.abs(i - j) === 1 ? 0 : 1) : j * 2 + (Math.abs(i - j) === 1 ? 0 : 1);
    let e = edges.get(key); if (e !== undefined) return e;
    const t = clamp((.5 - val[i]) / ((val[j] - val[i]) || 1e-6), 0, 1), xi = i % sw, yi = (i / sw) | 0, xj = j % sw, yj = (j / sw) | 0;
    e = pos.length / 3; pos.push(wx(xi + (xj - xi) * t), wy(yi + (yj - yi) * t), 0); edges.set(key, e);
    const nx = -lerp(gX[i], gX[j], t), ny = lerp(gY[i], gY[j], t), l = Math.hypot(nx, ny); if (l > 1e-9) nor.push(nx / l, ny / l, 0); else nor.push(0, 0, 1);
    return e;
  };
  const fan = (poly, bk) => { for (let k = 1; k < poly.length - 1; k++) if (bk) index.push(poly[0][1], poly[k][1], poly[k + 1][1]); else index.push(poly[0][0], poly[k + 1][0], poly[k][0]); };
  for (let y = 0; y < sh - 1; y++) for (let x = 0; x < sw - 1; x++) {
    const c = [y * sw + x, y * sw + x + 1, (y + 1) * sw + x + 1, (y + 1) * sw + x], fl = c.map(i => ins[i]);
    const nIn = fl[0] + fl[1] + fl[2] + fl[3]; if (!nIn) continue;
    const V = (k) => [corner(c[k], false), corner(c[k], true)], E = (a, b) => { const e = edge(c[a], c[b]); return [e, e]; };
    const saddle = nIn === 2 && fl[0] === fl[2];
    if (saddle && (val[c[0]] + val[c[1]] + val[c[2]] + val[c[3]]) / 4 < .5) {
      for (let k = 0; k < 4; k++) if (fl[k]) { const tri = [E((k + 3) % 4, k), V(k), E(k, (k + 1) % 4)]; fan(tri, false); fan(tri, true); }
      continue;
    }
    const poly = [];
    for (let k = 0; k < 4; k++) { const k2 = (k + 1) % 4; if (fl[k]) poly.push(V(k)); if (fl[k] !== fl[k2]) poly.push(E(k, k2)); }
    if (poly.length >= 3) { fan(poly, false); fan(poly, true); }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(index);
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); projUV(g);
  return g;
}
let SWEEP_MAT = null;
function sweepMat() {
  if (SWEEP_MAT) return SWEEP_MAT;
  return SWEEP_MAT = new THREE.ShaderMaterial({
    uniforms: {uPos: {value: 9}, uAmt: {value: 0}},
    vertexShader: 'varying vec3 vL;varying vec3 vN;varying vec3 vV;void main(){vL=position;vec4 w=modelViewMatrix*vec4(position,1.);vN=normalize(normalMatrix*normal);vV=normalize(-w.xyz);gl_Position=projectionMatrix*w;}',
    fragmentShader: 'uniform float uPos,uAmt;varying vec3 vL;varying vec3 vN;varying vec3 vV;void main(){float d=dot(vL.xy,normalize(vec2(1.,.42)))+vL.z*.3;float b=exp(-pow((d-uPos)/.06,2.))+.4*exp(-pow((d-uPos+.16)/.03,2.));float f=.55+.45*pow(1.-abs(dot(vN,vV)),2.);gl_FragColor=vec4(vec3(1.,.98,.95)*b*f*uAmt*1.4,1.);}',
    transparent: true, blending: THREE.AdditiveBlending, depthWrite: false,
  });
}
function animateSweep(p) {
  const a = S.fx.sweep; if (!SWEEP_MAT) return;
  const n = segCycles(2, 1), u = fract(n * p);
  SWEEP_MAT.uniforms.uAmt.value = a; SWEEP_MAT.uniforms.uPos.value = u < .45 ? lerp(-1.7, 1.7, easeIO(u / .45)) : 9;
  for (const s of SEGS) if (s.sw) s.sw.visible = a > 0;
}
/* The artwork's brightness as relief. Flat areas and smooth gradients stay flat (an 8-bit gradient is a
   staircase, and polished metal would show every step as a streak); only real lines and shapes stand out. */
function boxBlur(a, w, h, r) {
  const t = new Float32Array(w * h), o = new Float32Array(w * h), n = 2 * r + 1;
  for (let y = 0; y < h; y++) { const q = y * w; let m = a[q] * r; for (let i = 0; i < r; i++) m += a[q + Math.min(w - 1, i)]; for (let x = 0; x < w; x++) { m += a[q + Math.min(w - 1, x + r)]; t[q + x] = m / n; m -= a[q + Math.max(0, x - r)]; } }
  for (let x = 0; x < w; x++) { let m = t[x] * r; for (let i = 0; i < r; i++) m += t[Math.min(h - 1, i) * w + x]; for (let y = 0; y < h; y++) { m += t[Math.min(h - 1, y + r) * w + x]; o[y * w + x] = m / n; m -= t[Math.max(0, y - r) * w + x]; } }
  return o;
}
const REL = {src: null};
function relief() {
  if (REL.src === LOGO.tex && REL.tr === TRACE) return REL;
  const w = 1024, h = Math.max(8, Math.round(1024 * LOGO.h / LOGO.w)), c = canvas(w, h), x = c.getContext('2d', {willReadFrequently: true}); x.imageSmoothingQuality = 'high'; x.drawImage(LOGO.tex, 0, 0, w, h);
  const d = x.getImageData(0, 0, w, h).data, raw = new Float32Array(w * h);
  for (let i = 0; i < w * h; i++) raw[i] = (d[i * 4] * .3 + d[i * 4 + 1] * .55 + d[i * 4 + 2] * .15) / 255;
  const L = boxBlur(boxBlur(raw, w, h, 1), w, h, 2), wide = boxBlur(boxBlur(L, w, h, 22), w, h, 22), r = new Float32Array(w * h), hist = new Uint32Array(256);
  for (let i = 0; i < w * h; i++) { const v = L[i] - wide[i], a = Math.abs(v) - .05; r[i] = a > 0 ? Math.sign(v) * a : 0; }
  /* light and dark ends of the artwork, measured inside the logo only */
  const F = TRACE && TRACE.F; let tot = 0;
  for (let y = 0; y < h; y += 2) for (let x = 0; x < w; x += 2) if (!F || F.v[clamp(Math.round(y / h * F.H) + F.P, 0, F.gh - 1) * F.gw + clamp(Math.round(x / w * F.W) + F.P, 0, F.gw - 1)] >= .5) { hist[Math.min(255, L[y * w + x] * 255 | 0)]++; tot++; }
  const pct = f => { let n = 0; for (let i = 0; i < 256; i++) { n += hist[i]; if (n >= f * tot) return i / 255; } return 1; };
  return Object.assign(REL, {src: LOGO.tex, tr: TRACE, w, h, L, r: boxBlur(boxBlur(r, w, h, 2), w, h, 2), lo: pct(.06), hi: pct(.94)});
}
const PULSE = {tex: null};
function pulseTex() {
  if (PULSE.tex) return PULSE.tex;
  const c = canvas(256, 4), x = c.getContext('2d'), gr = x.createLinearGradient(0, 0, 256, 0);
  gr.addColorStop(0, 'rgba(0,0,0,1)'); gr.addColorStop(.38, 'rgba(0,0,0,1)'); gr.addColorStop(.47, 'rgba(120,120,120,1)'); gr.addColorStop(.5, 'rgba(255,255,255,1)'); gr.addColorStop(.53, 'rgba(120,120,120,1)'); gr.addColorStop(.62, 'rgba(0,0,0,1)'); gr.addColorStop(1, 'rgba(0,0,0,1)');
  x.fillStyle = gr; x.fillRect(0, 0, 256, 4);
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.channel = 1; t.colorSpace = THREE.SRGBColorSpace;
  return PULSE.tex = t;
}
function tubeGeo(sk) {
  const geos = [];
  for (const pa of sk) {
    const curve = new THREE.CatmullRomCurve3(pa.pts, pa.closed, 'centripetal'), len = curve.getLength(), segs = clamp(Math.round(len / .01), 8, 700);
    const g = new THREE.TubeGeometry(curve, segs, pa.rad, 12, pa.closed), rep = Math.max(1, Math.round(len / .9));
    const uv = g.attributes.uv, uv1 = new Float32Array(uv.count * 2); for (let i = 0; i < uv.count; i++) { uv1[i * 2] = uv.getX(i) * rep; uv1[i * 2 + 1] = uv.getY(i); }
    g.setAttribute('uv1', new THREE.BufferAttribute(uv1, 2)); geos.push(g);
    if (!pa.closed) for (const [e, u] of [[pa.pts[0], 0], [pa.pts[pa.pts.length - 1], rep]]) {
      const sp = new THREE.SphereGeometry(pa.rad, 12, 8); sp.translate(e.x, e.y, e.z);
      const a = new Float32Array(sp.attributes.uv.count * 2); for (let i = 0; i < a.length; i += 2) { a[i] = u; a[i + 1] = .5; }
      sp.setAttribute('uv1', new THREE.BufferAttribute(a, 2)); geos.push(sp);
    }
  }
  if (!geos.length) return null;
  const g = mergeGeometries(geos, false); geos.forEach(x => x.dispose());
  return g ? projUV(g) : null;
}

/* ---------------------------------------------------------------- the logo as one or more meshes */
let SEGS = [], SELBOX = null;
const RAY = new THREE.Raycaster();
const SEG_WHOLE = {anim: 'none', amt: 0, speed: 1, offset: 0, depth: 1, z: 0, mat: '', hide: false};
/* ---------------------------------------------------------------- letters that move one by one */
const LETTER_ANIMS = [
  ['One by one', [['jump', 'Jump', 'Each letter hops in turn, like a stadium wave.'], ['spin', 'Spin', 'Each letter spins round in turn.'], ['flip', 'Flip', 'Each letter flips over in turn.'], ['domino', 'Domino', 'The letters fall backwards one after the other and stand up again.'], ['punch', 'Punch out', 'Each letter shoots toward the camera and snaps back.'], ['swing', 'Hanging signs', 'A wind goes through the name: every letter swings from its top edge.']]],
  ['Come in and leave', [['drop', 'Drop in', 'Letters fall from above, bounce, and drop out at the end.'], ['pop', 'Pop in', 'Letters pop up one by one and shrink away at the end.'], ['type', 'Typewriter', 'Letters appear one by one, as if typed.'], ['zoom', 'Fly in', 'Letters fly in from behind the camera and lock into place.'], ['vortex', 'Vortex', 'Letters spiral out into a whirl and back into the name.'], ['explode', 'Explode', 'The name bursts apart, floats, and pulls itself together.']]],
  ['All the time', [['wave', 'Wave', 'A wave runs through the name.'], ['twist', 'Twist', 'The name twists like a ribbon.'], ['spread', 'Breathe', 'The letters drift apart and close up again.'], ['gears', 'Gears', 'Letters turn like cogs in a machine, each one against its neighbour.'], ['magnet', 'Magnet', 'The letters are pulled tightly together, stick, and burst free again.'], ['stairs', 'Staircase', 'The name winds up like a spiral staircase and straightens again.']]],
  ['Beat', [['beat', 'Beat jump', 'On every beat another letter hits.'], ['bars', 'Music bars', 'Letters stretch up and down like an equalizer.'], ['keys', 'Piano keys', 'The letters are pressed down like keys, one or two on every beat.'], ['glitch', 'Glitch', 'Letters jump out of place on the beat.']]],
];
const LETTER_CYC = {jump: 3, spin: 2, flip: 2, domino: 2, punch: 2, drop: 1, pop: 1, type: 1, zoom: 1, vortex: 1, explode: 1, wave: 3, twist: 2, spread: 2, swing: 2, gears: 2, magnet: 2, stairs: 1};
const COMPLEX = /[\u0590-\u109f\u1780-\u17ff]/;
const letterName = id => LETTER_ANIMS.flatMap(g => g[1]).find(a => a[0] === id) || ['none', 'None', 'The letters stay together.'];
const lettersIn = s => !!(s.anim && s.anim.letters && s.anim.letters.id !== 'none') || revealLetters(s.reveal);
function lettersOn() { return lettersIn(S); }
/* finds the letters of a text part: small bits (dots, accents) go with their letter, and letters that touch are cut
   apart where the least metal joins them. Returns a label for every pixel and the letters in reading order. */
function allParts() { const P = SEG.parts, m = (i, f) => f(...P.map(p => p.bbox[i])); return {n: P.reduce((a, p) => a + p.n, 0), bbox: [m(0, Math.min), m(1, Math.min), m(2, Math.max), m(3, Math.max)]}; }
function findGlyphs(k) {
  const out = B => B.filter(b => b.n > 0).map(b => ({k, id: b.id, x: (b.x0 + b.x1) / 2, y: (b.y0 + b.y1) / 2, h: b.y1 - b.y0 + 1}));
  const {W, H, M, plab, clab, dt, rgba} = SEG, pt = k < 0 ? allParts() : SEG.parts[k], [X0, Y0, X1, Y1] = pt.bbox, C = new Map(), mine = i => k < 0 ? plab[i] > 0 : plab[i] === k + 1;   /* k = -1: the whole typed text, whatever parts were found in it */
  if (!SEG.llab) SEG.llab = new Int32Array(W * H); const L = SEG.llab;
  for (let y = Y0; y <= Y1; y++) for (let x = X0; x <= X1; x++) { const i = y * W + x; if (!M[i] || !mine(i)) continue; const c = clab[i]; let b = C.get(c); if (!b) C.set(c, b = {id: c, x0: x, x1: x, y0: y, y1: y, n: 0}); b.x0 = Math.min(b.x0, x); b.x1 = Math.max(b.x1, x); b.y0 = Math.min(b.y0, y); b.y1 = Math.max(b.y1, y); b.n++; }
  let B = [...C.values()], mh = 1; const to = new Map(), whole = S.parts.cut > 1 && !S.text.on, area = {W, H, M, dt, lab: L, box: [X0, Y0, X1, Y1], rw: SEG.dbg.rw, log: SEG.dbg.log = []};
  if (whole) {
    const at = (k + 1) * 4096, J = SEG.jlab || (SEG.jlab = labelComps(M, W, H).lab), ids = new Map();
    for (let y = Y0; y <= Y1; y++) for (let x = X0; x <= X1; x++) { const i = y * W + x; if (M[i] && mine(i) && clab[i]) { const q = clab[i] * 65536 + J[i]; if (!ids.has(q)) ids.set(q, ids.size + 1); } }
    const fine = ids.size < 2000, first = new Map(); for (const [q, v] of ids) { const a = Math.floor(q / 65536); if (!first.has(a)) first.set(a, v); }
    for (let y = Y0; y <= Y1; y++) for (let x = X0; x <= X1; x++) { const i = y * W + x; if (mine(i)) L[i] = !clab[i] ? 0 : at + (!fine ? clab[i] : M[i] ? ids.get(clab[i] * 65536 + J[i]) : first.get(clab[i]) || clab[i]); else if (L[i] > at && L[i] < at + 4096) L[i] = 0; }
    /* only this part's own labels may be looked at */
    const own = new Uint8Array(W * H); for (let y = Y0; y <= Y1; y++) for (let x = X0; x <= X1; x++) { const i = y * W + x; own[i] = M[i] && mine(i) ? 1 : 0; } area.M = own;
    if (S.parts.join) return out(joinedShapes({...area, first: at + 2048}));
    const w = wholeLetters(area); B = w.list; mh = w.mh; area.rows = w.core; area.ch = w.ch;
  } else {
  /* the usual letter height: half of the metal is in pieces at least this tall, so scraps don't count */
  let half = 0; for (const b of B.slice().sort((p, q) => (q.y1 - q.y0) - (p.y1 - p.y0))) { half += b.n; mh = b.y1 - b.y0 + 1; if (half >= pt.n / 2) break; }
  const big = B.filter(b => b.y1 - b.y0 + 1 > mh * .52);
  for (const b of B) { to.set(b.id, b.id); if (big.includes(b) || !big.length) continue; let best = null, bd = 1e9; for (const q of big) { const ov = Math.min(b.x1, q.x1) - Math.max(b.x0, q.x0), dy = Math.max(0, q.y0 - b.y1, b.y0 - q.y1), d = dy + Math.max(0, -ov) * 1.5; if (d < bd) { bd = d; best = q; } } if (best && (bd < mh * .5 || b.n < pt.n * .012)) { to.set(b.id, best.id); } }
  /* halves of a broken letter that sit above each other belong together */
  const loose = B.filter(b => big.length && !big.includes(b) && to.get(b.id) === b.id);
  loose.forEach((b, i) => { for (let j = 0; j < i; j++) { const q = loose[j], ov = Math.min(b.x1, q.x1) - Math.max(b.x0, q.x0), gap = Math.max(q.y0 - b.y1, b.y0 - q.y1); if (to.get(q.id) === q.id && ov > .4 * Math.min(b.x1 - b.x0, q.x1 - q.x0) && gap < mh * .15) { to.set(b.id, q.id); break; } } });
  for (const b of B) { const t = to.get(b.id); if (t !== b.id) { const q = C.get(t); q.x0 = Math.min(q.x0, b.x0); q.x1 = Math.max(q.x1, b.x1); q.y0 = Math.min(q.y0, b.y0); q.y1 = Math.max(q.y1, b.y1); } }
  for (let y = Y0; y <= Y1; y++) for (let x = X0; x <= X1; x++) { const i = y * W + x; if (mine(i) && clab[i]) L[i] = (k + 1) * 4096 + (to.get(clab[i]) || clab[i]); }
  B = B.filter(b => to.get(b.id) === b.id).map(b => ({...b, id: (k + 1) * 4096 + b.id}));
  }
  let next = (k + 1) * 4096 + 2048; if (S.text.on) return out(B);
  /* sort the pixels into two colours; the one that hugs the rim is the outline, the other one the letter fronts */
  const px = []; for (let i = 0; i < W * H; i++) if (M[i] && plab[i] === k + 1 && i % 3 === 0) px.push(i);
  const at = i => [rgba[i * 4], rgba[i * 4 + 1], rgba[i * 4 + 2]], far = (i, c) => Math.hypot(rgba[i * 4] - c[0], rgba[i * 4 + 1] - c[1], rgba[i * 4 + 2] - c[2]);
  const avg = l => { const o = [0, 0, 0]; for (const i of l) for (let c = 0; c < 3; c++) o[c] += rgba[i * 4 + c] / l.length; return o; }, farthest = c => at(px.reduce((m, i) => far(i, c) > far(m, c) ? i : m, px[0]));
  let fc = farthest(avg(px)), oc = farthest(fc); for (let n = 0; n < 8; n++) { const f = [], o = []; for (const i of px) (far(i, fc) < far(i, oc) ? f : o).push(i); if (!f.length || !o.length) break; fc = avg(f); oc = avg(o); }
  const mx = px.reduce((m, i) => Math.max(m, dt[i]), 0), rim = i => dt[i] > 2 && dt[i] < 2 + mx * .16;   /* the very edge is skipped: cut-outs often leave a pale fringe there */
  let rf = 0, ro = 0, nf = 1, no = 1; for (const i of px) if (far(i, fc) < far(i, oc)) { nf++; if (rim(i)) rf++; } else { no++; if (rim(i)) ro++; } if (rf / nf > ro / no) [fc, oc] = [oc, fc];
  const two = Math.hypot(fc[0] - oc[0], fc[1] - oc[1], fc[2] - oc[2]) > 60, face = i => far(i, fc) < far(i, oc);
  /* letters drawn with a cut through them (stencil and carved styles): pieces that lie over each other and only leave a hairline gap are one letter. Only in flat artwork: letters rendered in 3D often overlap like this and are separate */
  const rows = new Map(), row = b => { if (!rows.has(b.id)) { const a = new Int32Array((b.y1 - b.y0 + 1) * 2); for (let y = b.y0; y <= b.y1; y++) { let l = W, r = -1; for (let x = b.x0; x <= b.x1; x++) if (L[y * W + x] === b.id) { l = Math.min(l, x); r = x; } a[(y - b.y0) * 2] = l; a[(y - b.y0) * 2 + 1] = r; } rows.set(b.id, a); } return rows.get(b.id); };
  const hair = (a, b) => { const A = row(a), C = row(b); let g = 1e9; for (let y = Math.max(a.y0, b.y0); y <= Math.min(a.y1, b.y1); y++) { const i = (y - a.y0) * 2, j = (y - b.y0) * 2; if (A[i + 1] < 0 || C[j + 1] < 0) continue; g = Math.min(g, Math.max(C[j] - A[i + 1], A[i] - C[j + 1])); } return g; };
  for (let again = !two; again;) {
    again = false; B.sort((p, q) => p.n - q.n);
    for (let i = 0; i < B.length && !again; i++) { const a = B[i], w = a.x1 - a.x0 + 1; let best = null, bo = .34; for (const b of B) { if (b === a || b.n < a.n) continue; const o = (Math.min(a.x1, b.x1) - Math.max(a.x0, b.x0) + 1) / w, v = Math.min(a.y1, b.y1) - Math.max(a.y0, b.y0); if (o < bo || v < (a.y1 - a.y0) * .5 || hair(a, b) > Math.max(3, mh * .045)) continue; bo = o; best = b; }
      if (best) { for (let y = a.y0; y <= a.y1; y++) for (let x = a.x0; x <= a.x1; x++) if (L[y * W + x] === a.id) L[y * W + x] = best.id; best.x0 = Math.min(best.x0, a.x0); best.x1 = Math.max(best.x1, a.x1); best.y0 = Math.min(best.y0, a.y0); best.y1 = Math.max(best.y1, a.y1); best.n += a.n; rows.delete(best.id); B.splice(i, 1); again = true; } }
  }
  /* the cheapest path from top to bottom. First along the outline colour; then through the thinnest metal, only in clearly wide pieces */
  const seam = (b, m, col, toll) => {
    const h = b.y1 - b.y0 + 1, lo = b.x0 + m, n = b.x1 - m - lo + 1; if (n < 3) return null; let c0 = new Float32Array(n), c1 = new Float32Array(n); const from = new Int8Array(n * h);
    for (let y = 0; y < h; y++) { for (let x = 0; x < n; x++) { let bst = c0[x], d = 0; if (x && c0[x - 1] + .05 < bst) { bst = c0[x - 1] + .05; d = -1; } if (x < n - 1 && c0[x + 1] + .05 < bst) { bst = c0[x + 1] + .05; d = 1; } const i = (y + b.y0) * W + x + lo; c1[x] = bst + (M[i] && L[i] === b.id ? (col && !face(i) ? .08 : 1) : toll && !M[i] && encl(i) ? .16 : .01); from[y * n + x] = d; } [c0, c1] = [c1, c0]; }
    let e = 0; for (let x = 1; x < n; x++) if (c0[x] < c0[e]) e = x;
    let hole = 0; if (whole) for (let y = h - 1, x = e; y >= 0; y--) { const i = (y + b.y0) * W + x + lo; if (!M[i] && encl(i)) hole++; x += from[y * n + x]; }
    return {cost: (c0[e] - (toll ? hole * .15 : 0)) / h, hole, e, from, lo, n, h};
  };
  /* empty places that are closed in by the logo, like the inside of a D */
  let INN = null; const encl = i => { if (!INN) { INN = new Uint8Array(W * H); const st = []; const go = j => { if (!INN[j] && !M[j]) { INN[j] = 1; st.push(j); } }; for (let x = 0; x < W; x++) { go(x); go((H - 1) * W + x); } for (let y = 0; y < H; y++) { go(y * W); go(y * W + W - 1); } while (st.length) { const j = st.pop(), x = j % W; if (x) go(j - 1); if (x < W - 1) go(j + 1); if (j >= W) go(j - W); if (j < W * (H - 1)) go(j + W); } } return !INN[i]; };
  for (let q = 0; q < B.length && B.length < 60; q++) {
    const b = B[q], w = b.x1 - b.x0 + 1, h = b.y1 - b.y0 + 1; if (h < 8 || h < mh * .5) continue; let c = null;
    const more = b.m || 0;
    if (whole) { let l = W, e = -1; for (const y of area.rows) if (y >= b.y0 && y <= b.y1) for (let x = b.x0; x <= b.x1; x++) { const i = y * W + x; if (L[i] === b.id && M[i]) { if (x < l) l = x; if (x > e) e = x; } } b.cw = (e - l + 1) / area.ch; if (!b.m) SEG.dbg.log.push(['w', +b.cw.toFixed(2)]); if (b.cw < .95) continue; }
    if (two && w > h * .85) { c = seam(b, Math.round(h * .27 + more), true); if (c && c.cost > .078) c = null; }
    if (!c && w >= h * 1.4) { c = seam(b, Math.round(h * .42 + more), false); if (c && c.cost > .34) c = null; }
    if (!c) continue;
    if (whole && c.hole > mh * .12) {
      /* this path runs through a closed-in space: the inside of a D, or the space between two letters that touch twice. A path that costs about the same and goes around it is the better one */
      const col = two && c.cost <= .078, o = seam(b, Math.round(h * (col ? .27 : .42) + more), col, true);
      SEG.dbg.log.push(['hole', +b.cw.toFixed(2), +(c.hole / mh).toFixed(2), +c.cost.toFixed(3), col, o ? +o.cost.toFixed(3) : 0, o ? +(o.hole / mh).toFixed(2) : 0, c.e / c.n, o ? o.e / o.n : 0]);
      if (b.cw < 1.3) continue;
      if (o && b.cw < 1.7 && o.hole < mh * .04 && o.cost < c.cost * 1.25 && o.e > o.n * .25 && o.e < o.n * .75) c = o;
    }
    const nb = {id: next++, x0: W, x1: 0, y0: H, y1: 0, n: 0}, ob = {id: b.id, x0: W, x1: 0, y0: H, y1: 0, n: 0};
    for (let y = c.h - 1, x = c.e; y >= 0; y--) { for (let xx = b.x0; xx <= b.x1; xx++) { const i = (y + b.y0) * W + xx; if (L[i] !== b.id) continue; const t = xx > x + c.lo ? nb : ob; L[i] = t.id; if (M[i]) { t.n++; t.x0 = Math.min(t.x0, xx); t.x1 = Math.max(t.x1, xx); t.y0 = Math.min(t.y0, y + b.y0); t.y1 = Math.max(t.y1, y + b.y0); } } x += c.from[y * c.n + x]; }
    /* a real letter is tall and has some weight. If one side is only a swash, a serif or a thin tail, the cut is undone */
    const ok = o => whole ? o.n >= b.n * .1 && o.y1 - o.y0 + 1 >= Math.min(h, mh) * .45 && o.x1 - o.x0 + 1 >= h * .16 : two ? o.n : o.n && o.y1 - o.y0 + 1 >= Math.min(h, mh) * .4 && o.n >= b.n * .13 && o.x1 - o.x0 + 1 >= h * .16;
    if (ok(nb) && ok(ob)) { B[q] = ob; B.push(nb); q--; }
    else for (let y = b.y0; y <= b.y1; y++) for (let x = b.x0; x <= b.x1; x++) { const i = y * W + x; if (L[i] === nb.id) L[i] = b.id; }
    if (whole && L && !(ok(nb) && ok(ob)) && more < h * .5) { b.m = more + h * .17; q--; }
  }
  return out(whole ? sweepScraps(area) : B);
}
/* letters the user joined or cut by hand. They are kept as a small map of numbers, one for each pixel */
function handLetters() {
  let U = SEG.userL; if (!U || S.text.on || !SEG.plab) return null; const {W, H, M, plab} = SEG;
  if (U.name !== LOGO.name || Math.abs(U.W / U.H - W / H) > .04) { SEG.userL = null; IDB.set('letters', null); toast(T('Your hand-made letters were reset because the cut-out changed.'), 4000); return null; }
  if (U.W !== W || U.H !== H) { const l = new Uint8Array(W * H); for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) l[y * W + x] = U.lab[Math.min(U.H - 1, Math.floor((y + .5) * U.H / H)) * U.W + Math.min(U.W - 1, Math.floor((x + .5) * U.W / W))]; U = SEG.userL = {...U, lab: l, W, H}; }
  const L = Int32Array.from(spread(U.lab, M, W, H)), B = new Map();
  for (let i = 0; i < W * H; i++) { const a = L[i]; if (!a || !M[i]) continue; const x = i % W, y = (i / W) | 0; let b = B.get(a); if (!b) B.set(a, b = {id: a, x0: x, x1: x, y0: y, y1: y, n: 0, of: {}}); b.x0 = Math.min(b.x0, x); b.x1 = Math.max(b.x1, x); b.y0 = Math.min(b.y0, y); b.y1 = Math.max(b.y1, y); b.n++; b.of[plab[i]] = (b.of[plab[i]] || 0) + 1; }
  SEG.llab = L; return [...B.values()].map(b => ({k: Math.max(0, Object.entries(b.of).sort((p, q) => q[1] - p[1])[0][0] - 1), id: b.id, x: (b.x0 + b.x1) / 2, y: (b.y0 + b.y1) / 2, h: b.y1 - b.y0 + 1, still: U.still.includes(b.id)}));
}
function lettersByHand() {
  if (!SEG.plab || !TRACE || S.text.on) return; const {W, H, M, plab, rgba} = SEG, lab = new Uint8Array(W * H), old = SEG.llab, still = [], ids = new Map(), hand = handLetters();
  const U = hand ? hand.map(g => ({letter: g.id, lab: SEG.llab, still: g.still})) : letterUnits().map(u => ({...u, still: !u.gn}));
  for (const u of U) { const n = ids.size + 1; if (n > 250) break; ids.set(u, n); if (u.still) still.push(n); for (let i = 0; i < W * H; i++) if (M[i] && (u.letter ? u.lab[i] === u.letter : u.k < 0 || plab[i] === u.k + 1)) lab[i] = n; }
  SEG.llab = old; playing = false; updPlay(); PAINT.on = true;
  openLetters({frame: UI.frame, W, H, M, rgba, lab, still, T, esc, toast, done: r => {
    PAINT.on = false; if (!r) return;
    SEG.userL = {...r, W, H, name: LOGO.name}; IDB.set('letters', SEG.userL); S.parts.join = false; schedule('geo', 0); renderPane(); saveLater();
    toast(T(lettersOn() ? 'Letters updated' : 'Letters saved. Choose a letter motion to see them move.'), 3200);
  }});
}
const surfPic = (key, round) => { const i = SURF.keys.indexOf(key), n = SURF.across, rows = Math.ceil(SURF.keys.length / n); return `<span class="sw${round ? '' : ' sq'}" style="background-image:url(${SURF.f});background-size:${n * 100}% ${rows * 100}%;background-position:${(i % n) * 100 / (n - 1)}% ${rows > 1 ? Math.floor(i / n) * 100 / (rows - 1) : 0}%"></span>`; };
const gradBar = () => gradCss(S.paint.flip ? S.paint.stops.map(s => ({c: s.c, p: 1 - s.p})) : S.paint.stops, 0);
function colourCard(m) {
  const cm = S.obj.colorMode, P = S.paint, mix = artTone() && (cm === 'gradient' || SKIN.img) ? H.sl('paint.mix', 'Keep the light and dark of the logo', 0, 1, .01, 'pct') : '', each = H.tg('paint.each', 'Every letter by itself');
  let h = H.seg('obj.colorMode', [['original', 'Original Color'], ['solid', 'Solid Color'], ['gradient', 'Gradient'], ['image', 'Picture']]);
  if (cm === 'gradient') {
    h += `<div class="l3grads">${GRADS.map(g => `<button type="button" data-grad="${g[0]}" title="${esc(T(g[1]))}" aria-label="${esc(T(g[1]))}" style="background:${g[3] === 'edge' ? `radial-gradient(ellipse at center,${g[2].slice().reverse().map(([c, p]) => c + ' ' + Math.round((1 - p) * 75) + '%').join(',')})` : gradCss(g[2], g[4])}"></button>`).join('')}</div>` +
      H.sub('Your colours') + `<div class="l3gbar" id="l3GBar" style="background:${gradBar()}"></div>` +
      P.stops.map((s, i) => `<div class="l3stop">${H.col(`paint.stops.${i}.c`)}<input type="range" data-set="paint.stops.${i}.p" data-f="pct" min="0" max="1" step=".01" value="${s.p}" style="--p:${s.p * 100}%" aria-label="${esc(T('Place of this colour'))}">${P.stops.length > 2 ? `<button type="button" class="l3btn sm ghost" data-act="stopDel" data-i="${i}" aria-label="${esc(T('Remove this colour'))}">×</button>` : ''}</div>`).join('') +
      `<div class="l3row">${P.stops.length < 6 ? `<button type="button" class="l3btn sm" data-act="stopAdd">+ ${esc(T('Colour'))}</button>` : ''}<button type="button" class="l3btn sm ghost" data-act="stopFlip">${esc(T('Turn around'))}</button></div>` +
      H.sub('Direction') + H.chips('paint.type', [['straight', 'Straight'], ['round', 'From the middle'], ['edge', 'From the edge'], ['sweep', 'Around'], ['liquid', 'Liquid']]) +
      (['straight', 'sweep', 'liquid'].includes(P.type) ? H.sl('paint.angle', 'Angle', 0, 360, 1, 'deg') : '') + (P.type === 'edge' ? '' : each) + mix + H.note('Works with every material. On Chrome, Gold or Glass the gradient shines like coloured metal or glass.');
  } else if (cm === 'image') {
    h += `<label class="l3btn wide" for="l3PicFile">${esc(T(SKIN.img ? 'Change picture' : 'Choose picture'))}</label>` + (SKIN.img ? H.sl('paint.zoom', 'Size', .2, 4, .01, 'pct') + H.sl('paint.x', 'Left and right', -1, 1, .01, 'pct') + H.sl('paint.y', 'Up and down', -1, 1, .01, 'pct') + H.sl('paint.turn', 'Turn', -180, 180, 1, 'deg') + each + mix : '') + H.note('Fills the logo with your picture: marble, clouds, fire, a city at night…');
  } else h += `<div class="l3row">${H.col('obj.color')}</div>` + H.note(cm === 'original' ? (m.side ? 'The front keeps your logo colours. The sides use the material colour.' : 'The front keeps your logo colours. The sides use the logo\'s main colour.') : 'The whole shape is filled with this colour. Detail relief keeps the logo\'s lines visible.');
  return H.card('Colour', h);
}
/* ---- ready finishes and the user's own */
let MINE = []; try { MINE = JSON.parse(lsGet('l3d.myMats') || '[]').filter(q => q && q.s && q.s.mat).slice(0, 16); } catch (e) { MINE = []; }
function finishCard() {
  return H.card('Ready finishes', [...new Set(FINISHES.map(f => f.g))].map(g => H.sub(g) + `<div class="l3tiles">${FINISHES.filter(f => f.g === g).map(f => `<button type="button" data-finish="${f.id}">${surfPic('f:' + f.id)}${esc(T(f.n))}</button>`).join('')}</div>`).join('') + H.note('One tap sets the material, the colour and the surface together. The motion stays as it is.')) +
    H.card('My materials', (MINE.length ? `<div class="l3tiles">${MINE.map((q, i) => `<span class="l3mine"><button type="button" data-mine="${i}"><span class="sw"${/^data:image\/(webp|png|jpeg);base64,[\w+/=]+$/.test(q.t || '') ? ` style="background-image:url(${q.t})"` : ''}></span>${esc(q.n)}</button><button type="button" class="x" data-act="mineDel" data-i="${i}" aria-label="${esc(T('Delete'))}">×</button></span>`).join('')}</div>` : '') +
      `<button type="button" class="l3btn sm" data-act="mineSave"${MINE.length > 15 ? ' disabled' : ''}>+ ${esc(T('Save this look as my material'))}</button>` + H.note('Keeps the material, colours, gradient and texture in this browser, so you can use them on your next logo.'));
}
const gradStops = g => g[2].map(([c, p]) => ({c, p}));
function applyFinish(f) {
  snap(); const [id, over] = f.mat, m = matDef(id), g = f.grad && GRADS.find(q => q[0] === f.grad), t = TEXTURES.find(q => q.id === f.tex[0]), two = S.obj.two;
  S.mat = {...deep(DEF.mat), id: m.id, ...m.p, ...over}; S.tex = {...deep(DEF.tex), ...(t ? {id: t.id, asColor: true, cover: 1, ...t.set, ...f.tex[1]} : {})};
  if (g || f.paint) { S.paint = {...deep(DEF.paint), mix: S.paint.mix, ...(g ? {stops: gradStops(g), type: g[3], angle: g[4]} : deep(f.paint))}; S.obj.colorMode = 'gradient'; } else { S.obj.colorMode = 'solid'; S.obj.color = f.color; }
  const torn = f.torn || 0; if (torn !== S.obj.torn) { S.obj.torn = torn; schedule('cut', 0); } S.obj.two = false; if (two) schedule('geo', 0); lookChanged(); toast(T(f.n));
}
function lookChanged() { schedule('mat', 0); if (Object.keys(AURA).length) schedule('coils', 120); renderSrc(); renderPane(); snapLater(); saveLater(); }
function applyMine(q) { snap(); const two = S.obj.two, s = cleanSettings(q.s); S.mat = merge(deep(DEF.mat), s.mat || {}); S.tex = merge(deep(DEF.tex), s.tex || {}); S.paint = merge(deep(DEF.paint), s.paint || {}); for (const k of ['colorMode', 'color', 'two', 'side', 'glow']) if (s.obj && k in s.obj) S.obj[k] = s.obj[k]; if (S.tex.id === 'own' && !OWN.tile) { S.tex.id = 'none'; toast(T('This look used your own texture. Choose the picture again in the Texture tab.'), 4500); } else toast(q.n); if (two !== S.obj.two) schedule('geo', 0); lookChanged(); }
function saveMine() {
  const o = S.obj, g = S.obj.colorMode === 'gradient', t = S.tex.id === 'own' ? T('Own texture') : S.tex.id !== 'none' ? T((TEXTURES.find(q => q.id === S.tex.id) || {n: (PATS.find(q => q[0] === S.tex.id) || ['', ''])[1]}).n) : '', base = [T(matDef(S.mat.id).n), t || (g ? T('Gradient') : '')].filter(Boolean).join(' + '), n = MINE.filter(q => q.n.startsWith(base)).length;
  MINE.push({n: base + (n ? ' ' + (n + 1) : ''), t: ballPic(makeMaterial('face')), s: deep({mat: S.mat, tex: S.tex, paint: S.paint, obj: {colorMode: o.colorMode, color: o.color, two: o.two, side: o.side, glow: o.glow}})});
  if (lsSet('l3d.myMats', JSON.stringify(MINE)) === false) { MINE.pop(); toast(T('This browser has no space left for more materials.'), 4000); } else toast(T('Saved in My materials')); renderPane();
}
/* a small picture of a material on a ball */
function ballPic(M) {
  const sc = new THREE.Scene(); sc.environment = envFor('studio'); const cam = new THREE.PerspectiveCamera(30, 1, .1, 10); cam.position.set(0, 0, 3.9); const key = new THREE.DirectionalLight(0xffffff, 2); key.position.set(2, 3, 4); sc.add(key);
  const sph = new THREE.Mesh(new THREE.SphereGeometry(1, 48, 32), M), c = canvas(96, 96), save = {w: SIZE.w, h: SIZE.h, ss: SIZE.ss}; sph.rotation.y = -Math.PI / 2; sc.add(sph);
  R.setSize(96, 96, false); R.setRenderTarget(null); R.setClearColor(0, 0); R.clear(); R.render(sc, cam); c.getContext('2d').drawImage(R.domElement, 0, 0); sph.geometry.dispose(); M.dispose(); setRenderSize(save.w, save.h, save.ss); DIRTY = true; return c.toDataURL('image/webp', .85);
}
function pickTexture(id) {
  const t = TEXTURES.find(q => q.id === id), was = isNew(S.tex.id); if (S.tex.id === id) return;
  if (t || id === 'own') { Object.assign(S.tex, {id, asColor: true, cover: 1, turn: 0, ...(t ? t.set : {scale: 2, relief: .35})}); if (t && t.g === 'Metal' && matDef(S.mat.id).orig && id !== 'rust') { S.mat.metal = 1; S.tex.cover = S.obj.colorMode === 'original' ? 0 : .5; } }
  else { S.tex.id = id; if (was) Object.assign(S.tex, deep(DEF.tex), {id}); }
  onChange('tex.id'); snapLater(); renderPane();
}
function lettersCard() {
  if (S.text.on) return '';
  return H.card('Letters of this logo', H.tg('parts.join', 'Keep joined letters together') + H.note('Letters that touch each other then move as one piece. Off: every letter moves by itself, with its tips and tails.') +
    (S.parts.cut < 2 ? `<div class="l3row" style="margin-top:10px"><button type="button" class="l3btn sm acc" data-act="newLetters">${esc(T('Find whole letters again'))}</button></div>` + H.note('This project was made with the older letter finding, which could cut off tips. Parts you changed by hand go back to automatic.') : '') +
    `<div class="l3row" style="margin-top:10px"><button type="button" class="l3btn sm" data-act="fixLetters">${esc(T('Fix letters by hand'))}</button>${SEG.userL ? `<button type="button" class="l3btn sm ghost" data-act="autoLetters">${esc(T('Back to automatic'))}</button>` : ''}</div>`);
}
/* line by line, left to right */
function readOrder(G) {
  const mh = G.map(g => g.h).sort((a, b) => a - b)[G.length >> 1] || 1; G.sort((a, b) => a.y - b.y); let line = 0; G.forEach((g, i) => { if (i && g.y - G[i - 1].y > mh * .5) line++; g.line = line; });
  return G.sort((a, b) => a.line - b.line || a.x - b.x);
}
/* every letter of the logo in reading order; objects and chains stay whole */
function letterUnits() {
  if (S.text.on && COMPLEX.test(S.text.value)) return [{k: -1, gi: 0, gn: 1}];   /* Khmer and similar scripts are never cut up: the text moves as one piece */
  SEG.llab = null;
  if (SEG.userL && !S.parts.join) {
    const G = handLetters(), plain = !segMode();
    if (G) { const go = readOrder(G.filter(g => !g.still)); return [...go.map((g, gi) => ({k: g.k, letter: g.id, lab: SEG.llab, li: gi, gi, gn: go.length, plain})), ...G.filter(g => g.still).map(g => ({k: g.k, letter: g.id, lab: SEG.llab, plain}))]; }
  }
  const P = SEG.parts, text = P.map((p, k) => k).filter(k => P[k].kind === 'text' || S.text.on || P.length === 1), plain = !segMode(), units = [];
  /* scraps next to a big picture are not the name */
  const all = P.reduce((a, p) => a + p.n, 0); for (let i = text.length - 1; i >= 0 && !S.text.on; i--) if (P[text[i]].n < all * .08) text.splice(i, 1);
  if (!text.length && P.filter(p => p.n > all * .08).length < 2) return [{k: -1, gi: 0, gn: 1}];   /* one picture, no separate name: it moves as one */
  let G = S.text.on ? findGlyphs(-1) : text.flatMap(findGlyphs); if (G.length < 2 && P.length > 1) { G = P.map((p, k) => ({k, id: 0, x: (p.bbox[0] + p.bbox[2]) / 2, y: (p.bbox[1] + p.bbox[3]) / 2, h: p.bbox[3] - p.bbox[1] + 1})); text.push(...P.map((_, k) => k)); }
  readOrder(G);
  G.forEach((g, gi) => units.push({k: Math.max(0, g.k), letter: g.id, lab: g.id ? SEG.llab : null, li: gi, gi, gn: G.length, plain}));
  P.forEach((_, k) => { if (!text.includes(k)) units.push({k, plain}); });
  return units;
}
const hsh = (i, j = 0) => fract(Math.sin(i * 127.1 + j * 311.7 + 3.3) * 43758.5453);
function letterPose(s, p) {
  const L = S.anim.letters, id = L.id, a = L.amt, g = s.group, i = s.u.gi, N = s.u.gn, k0 = N > 1 ? i / (N - 1) : 0, c = s.c, h = s.box.max.y - s.box.min.y;
  const q = L.order === 'rtl' ? 1 - k0 : L.order === 'mid' ? Math.abs(k0 * 2 - 1) : L.order === 'random' ? hsh(i, 9) : k0, n = segCycles(LETTER_CYC[id] || 1, L.speed), u = fract(n * p), P = g.position, Q = g.rotation, sc = v => g.scale.multiplyScalar(Math.max(1e-4, v));
  /* each letter's own turn: with more delay the turns are shorter and follow one another */
  const w = lerp(1, clamp(1.8 / N, .16, .5), L.gap), e = clamp((u - q * (1 - w)) / w, 0, 1), dl = L.gap * .42, out = easeIO(clamp((u - .87 - q * .06) / .07, 0, 1));
  switch (id) {
    case 'jump': { const j = Math.sin(Math.PI * e), sq = e > 0 && e < 1 ? Math.exp(-Math.pow(Math.min(e, 1 - e) / .09, 2)) * (Math.min(e, 1 - e) / .03 < 1 ? Math.min(e, 1 - e) / .03 : 1) : 0; P.y += .3 * a * j - .1 * a * sq * h; g.scale.y *= 1 + .14 * a * j - .2 * a * sq; g.scale.x *= 1 - .07 * a * j + .12 * a * sq; break; }
    case 'spin': Q.y += TAU * easeIO(e); P.z += .1 * a * Math.sin(Math.PI * e); break;
    case 'flip': Q.x -= TAU * easeIO(e); P.y += .12 * a * Math.sin(Math.PI * e); break;
    case 'domino': { const f = e < .4 ? Math.pow(e / .4, 2) : e < .55 ? 1 : 1 - easeOutBack((e - .55) / .45), an = -1.35 * Math.min(1, a) * f; Q.x += an; P.y -= h / 2 * (1 - Math.cos(an)); P.z += h / 2 * Math.sin(an); break; }
    case 'punch': { const f = e < .3 ? 1 - Math.pow(1 - e / .3, 3) : 1 - easeIO((e - .3) / .7); P.z += .7 * a * f; Q.x -= .3 * a * f; Q.y += .25 * a * f * (i % 2 ? 1 : -1); break; }
    case 'drop': { const x = clamp((u - q * dl) / .17, 0, 1), b = x < .55 ? 1 - Math.pow(x / .55, 2) : .16 * Math.sin(Math.PI * (x - .55) / .45); P.y += 2 * b - 2.4 * out * out; Q.z += (hsh(i) - .5) * 1.2 * a * (x < .55 ? b : 0) - (hsh(i, 2) - .5) * 1.4 * out; sc(x <= 0 ? 0 : 1 - sstep(.6, 1, out)); break; }
    case 'pop': { const x = clamp((u - q * dl) / .1, 0, 1); sc((x <= 0 ? 0 : easeOutBack(x)) * (1 - out)); Q.z += (1 - x) * .5 * a * (i % 2 ? 1 : -1); break; }
    case 'type': { const x = u - q * Math.max(.12, dl * 1.4); sc(x < 0 || u > .94 ? 0 : 1 + .22 * a * Math.exp(-x * n * S.ex.dur / 10 * 90)); break; }
    case 'zoom': { const x = clamp((u - q * dl) / .16, 0, 1), f = 1 - easeOutBack(x) , r = Math.pow(1 - x, 2); P.z += 2.6 * Math.max(-.08, f); Q.z += 1.4 * a * r * (i % 2 ? 1 : -1); Q.y += 1.1 * a * r; sc(sstep(0, .25, x) * (1 - out)); P.z -= 1.6 * out; break; }
    case 'vortex': { const d = easeIO(clamp((u - .12 - q * dl * .3) / .3, 0, 1)) * (1 - easeIO(clamp((u - .52 - q * dl * .3) / .33, 0, 1))), an = TAU * easeIO(clamp((u - .12 - q * dl * .3) / .73, 0, 1)), r = 1 + .45 * a * d, x = c.x * r, y = c.y * r + .3 * a * d * (hsh(i) - .5); P.x += x * Math.cos(an) - y * Math.sin(an) - c.x; P.y += x * Math.sin(an) + y * Math.cos(an) - c.y; P.z += .5 * a * d * Math.sin(an + i); Q.z += an; Q.y += TAU * (d < 1e-6 ? 0 : easeIO(clamp((u - .2) / .55, 0, 1))); sc(1 - .4 * d); break; }
    case 'explode': { const b = clamp((u - .16 - q * dl * .12) / .13, 0, 1), d = (1 - Math.pow(1 - b, 3)) * (1 - easeIO(clamp((u - .58 - q * dl * .2) / .2, 0, 1))), r = 1 + .35 * clamp((u - .2) / .4, 0, 1); P.x += (c.x * .1 + (hsh(i) - .5) * .5) * a * d * r; P.y += (c.y * .6 + (hsh(i, 1) - .5 + (i % 2 ? .28 : -.28)) * .95) * a * d * r; P.z += (hsh(i, 2) - .75) * 1.5 * a * d * r; Q.x += (hsh(i, 3) - .5) * 7 * a * d * r; Q.y += (hsh(i, 4) - .5) * 7 * a * d * r; Q.z += (hsh(i, 5) - .5) * 4 * a * d * r; break; }
    case 'wave': { const t = TAU * (n * p - q * (.25 + L.gap)); P.y += .1 * a * Math.sin(t); Q.z += .12 * a * Math.cos(t); P.z += .07 * a * Math.cos(t); break; }
    case 'twist': Q.x += .95 * a * Math.sin(TAU * (n * p - q * (.1 + L.gap * .8))); break;
    case 'spread': { const d = .5 - .5 * Math.cos(TAU * n * p); P.x += c.x * .32 * a * d; P.z += .16 * a * d * Math.sin(TAU * (n * p) + i * 2.1); Q.y += .3 * a * d * Math.sin(TAU * n * p + q * 3); break; }
    case 'swing': { const g2 = e > 0 && e < 1 ? Math.exp(-e * 2.6) * Math.sin(e * TAU * 2.5) * (1 - e) : 0, an = 1.25 * a * g2; Q.x += an; P.y += h / 2 * (1 - Math.cos(an)); P.z -= h / 2 * Math.sin(an); Q.z += .10 * a * g2 * (i % 2 ? 1 : -1); break; }
    case 'gears': { const v = fract(n * p), st = 4, x = v * st, k = Math.floor(x), f = easeOutBack(clamp(fract(x) / .55, 0, 1)); Q.z += (i % 2 ? 1 : -1) * TAU * (k + f) / st; P.z += .10 * a * Math.sin(Math.PI * clamp(fract(x) / .55, 0, 1)) * (i % 2 ? 1 : -1); break; }
    case 'magnet': { const pu = Math.pow(clamp((u - .12) / .22, 0, 1), 2.6), re = 1 - Math.pow(1 - clamp((u - .56) / .12, 0, 1), 3), ov = u > .60 ? Math.exp(-(u - .60) * 13) * Math.sin((u - .60) * 55) * (1 - sstep(.9, 1, u)) : 0, d = pu * (1 - re), sh = u > .34 && u < .56 ? Math.pow((u - .34) / .22, 2) : 0; P.x += -c.x * .52 * a * d + c.x * .16 * a * ov; P.y += (hsh(i, 2) - .5) * .5 * a * d - c.y * .4 * a * d + .012 * a * sh * Math.sin(p * 900 + i * 2); P.z += (hsh(i, 3) - .5) * .9 * a * d; Q.z += (hsh(i, 4) - .5) * 1.5 * a * d + .10 * a * ov * (i % 2 ? 1 : -1); Q.y += (hsh(i, 5) - .5) * 1.2 * a * d; break; }
    case 'stairs': { const d = easeIO(clamp((u - .05) / .30, 0, 1)) * (1 - easeIO(clamp((u - .65) / .30, 0, 1))), W = Math.max(.001, LOGO_DIM.w / 2), t0 = c.x / W, an = (t0 * 1.9 + .8 * Math.sin(TAU * u)) * d * Math.min(1.3, a), R = W * .55; P.x += (Math.sin(an) * R - c.x) * d; P.z += (Math.cos(an) - 1) * R * d + .10 * d; P.y += t0 * .42 * a * d; Q.y += an * d; break; }
    case 'keys': { const Bt = beats(), x = Bt * p + 1e-6, bi = Math.floor(x), ub = fract(x), pr = (b, k) => Math.floor(hsh(((b % Bt) + Bt) % Bt, k) * N) === i, v = pr(bi, 3) || (N > 3 && pr(bi, 7) && hsh(bi, 5) > .5) ? (ub < .10 ? easeIO(ub / .10) : 1 - easeIO(clamp((ub - .28) / .5, 0, 1))) : 0; Q.x += .42 * a * v; P.y -= .10 * a * v; P.z -= .12 * a * v; break; }
    case 'beat': case 'bars': case 'glitch': {
      const Bt = beats(), x = Bt * p + 1e-6, bi = Math.floor(x), ub = fract(x), env = ub < .06 ? ub / .06 : Math.exp(-(ub - .06) * 6) * (1 - sstep(.8, 1, ub)), slot = L.order === 'random' ? Math.floor(hsh(bi, 4) * N) : L.order === 'rtl' ? N - 1 - bi % N : L.order === 'mid' ? Math.floor(Math.abs((bi % N) - (N - 1) / 2)) : bi % N, hit = (L.order === 'mid' ? Math.floor(Math.abs(i - (N - 1) / 2)) : i) === slot ? env : 0;
      if (id === 'beat') { P.y += .16 * a * hit; P.z += .3 * a * hit; sc(1 + .2 * a * hit); Q.z += .16 * a * hit * (i % 2 ? 1 : -1); }
      else if (id === 'bars') { const lv = clamp(.75 * env * (.35 + .65 * hsh(i, bi)) + .3 * (.5 + .5 * Math.sin(TAU * (Math.round(S.ex.dur * (.5 + hsh(i, 1))) * p + hsh(i)))), 0, 1), y = 1 + .75 * a * (lv - .22); g.scale.y *= y; P.y += h / 2 * (y - 1); }
      else { const on = ub < .3 ? 1 : 0, st = Math.floor(ub * 20), z = bi * 40 + st, r = v => (hsh(i * 7 + v, z) - .5) * on * (hsh(i, z + .5) < .55 ? 1 : 0) * a; P.x += .16 * r(1); P.y += .14 * r(2); P.z += .4 * r(3); g.scale.x *= 1 + .5 * r(4); Q.z += .2 * r(5); }
      break;
    }
  }
}
function clearSegs() {
  for (const s of SEGS) {
    s.base.removeFromParent();
    s.inner.traverse(o => { if (o.geometry) o.geometry.dispose(); });
    s.own.forEach(m => disposeMat(m)); if (s.ovTex) s.ovTex.dispose();
  }
  SEGS = [];
}
function buildSegs() {
  clearSegs(); ensureItems(); SEG.jlab = null;
  const units = []; SEG.llab = null;
  if (lettersOn() && SEG.parts.length) units.push(...letterUnits());
  if (units.length) { /* letters */ }
  else if (!segMode()) units.push({k: -1});
  else SEG.parts.forEach((pt, k) => { const it = S.parts.items[pt.key]; 
    if (pt.kind === 'text' && it.letters && S.parts.cut > 1 && !S.text.on) { const hand = !S.parts.join && handLetters(), G = readOrder(hand ? hand.filter(g => g.k === k) : findGlyphs(k)); if (G.length > 1) G.forEach((g, li) => units.push({k, letter: g.id, lab: SEG.llab, li})); else units.push({k}); }
    else if (pt.kind === 'text' && it.letters && pt.letters.length > 1) pt.letters.forEach((c, li) => units.push({k, letter: c, li})); else units.push({k}); });
  const total = SEG.parts.reduce((s, p) => s + p.n, 0) || 1;
  for (const u of units) {
    try { const B = traceBudget(), s = buildUnit(u, u.k < 0 ? B : Math.max(400, Math.round(B * SEG.parts[u.k].n / total / (u.letter ? units.filter(q => q.k === u.k).length : 1)))); if (s) SEGS.push(s); }
    catch (e) { console.error(e); }
  }
  const bb = new THREE.Box3(); for (const s of SEGS) bb.union(s.box);
  if (bb.isEmpty()) bb.set(new THREE.Vector3(-1, -.5, -.1), new THREE.Vector3(1, .5, .1));
  LOGO_DIM = {w: bb.max.x - bb.min.x, h: bb.max.y - bb.min.y, d: bb.max.z - bb.min.z};
}
function buildUnit(u, budget) {
  const whole = u.k < 0, pt = whole ? null : SEG.parts[u.k], it = whole || u.plain ? SEG_WHOLE : S.parts.items[pt.key];
  let style = whole || u.plain || it.style === 'logo' ? S.obj.shape : it.style;
  const fd = whole ? {v: TRACE.F.v, gw: TRACE.F.gw, gh: TRACE.F.gh, ox: 0, oy: 0} : partField(u.k, u.letter, u.lab);
  const base = new THREE.Group(), group = new THREE.Group(), inner = new THREE.Group(); base.add(group); group.add(inner);
  const s = {u, pt, it, style, base, group, inner, own: [], ov: null, ovTex: null, inst: null, box: new THREE.Box3(), c: new THREE.Vector3(), top: new THREE.Vector3(), matKind: 'two'};
  const add = (mesh, kind) => {
    mesh.userData.seg = s; inner.add(mesh); s.mesh = mesh; s.matKind = kind;
    /* the shine sweep: a bright band that glides across the surface, drawn on top of the same geometry */
    s.sw = new THREE.Mesh(mesh.geometry, sweepMat()); s.sw.renderOrder = 3; s.sw.visible = S.fx.sweep > 0; inner.add(s.sw);
  };
  let sk = null;
  if (style === 'tube' || style === 'chain' || style === 'beads') { sk = partSkeleton(whole ? 0 : u.k, u.letter, u.lab); if (!sk.length) style = 'flat'; }
  if (style === 'round') {
    const g = inflateField(fd, it.depth); if (!g) return null; add(new THREE.Mesh(g, FACE_MAT), 'one');
  } else if (style === 'tube') {
    const g = tubeGeo(sk); if (!g) return null; add(new THREE.Mesh(g, FACE_MAT), 'one');
    s.ovTex = pulseTex().clone(); s.ovTex.needsUpdate = true;
    s.ov = new THREE.Mesh(g, new THREE.MeshBasicMaterial({map: s.ovTex, color: '#ffffff', transparent: true, blending: THREE.AdditiveBlending, depthWrite: false}));
    s.ov.renderOrder = 2; s.ov.userData.seg = s; s.own.push(s.ov.material); inner.add(s.ov);
  } else if (style === 'chain' || style === 'beads') {
    s.inst = sk.map(pa => {
      const curve = new THREE.CatmullRomCurve3(pa.pts, pa.closed, 'centripetal'), len = curve.getLength(), rad = pa.rad;
      let geo, pitch;
      if (style === 'beads') { geo = new THREE.SphereGeometry(rad, 16, 12); pitch = rad * 2.1; }
      else { const R = rad * .8, r = rad * .3; geo = new THREE.TorusGeometry(R, r, 10, 24); geo.scale(1.45, 1, 1); pitch = 2 * (1.45 * R - r) * .97; }
      if (pa.closed) { const n2 = Math.max(2, 2 * Math.round(len / pitch / 2)); pitch = len / n2; }
      const cnt = pa.closed ? Math.round(len / pitch) : Math.ceil(len / pitch) + 3;
      const im = new THREE.InstancedMesh(geo, FACE_MAT, cnt); im.frustumCulled = false; im.userData.seg = s; inner.add(im);
      return {im, curve, len, pitch, closed: pa.closed, cnt, beads: style === 'beads'};
    });
    s.matKind = 'chain'; placeLinks(s, 0);
  } else {
    const tr = whole ? TRACE : traceField(TRACE.F, fd.v, fd.gw, fd.gh, fd.ox, fd.oy, budget);
    if (!tr.shapes.length) return null;
    if (style === 'carved') { const g = carvedGeo(tr.shapes, tr.halfStroke, it.depth); if (!g) return null; add(new THREE.Mesh(g, [FACE_MAT, SIDE_MAT, BEVEL_MAT]), 'carve'); }
    else add(new THREE.Mesh(flatGeo(tr.shapes, tr.halfStroke, it.depth, style === 'chisel'), [FACE_MAT, SIDE_MAT, BEVEL_MAT]), 'two');
  }
  s.style = style;
  s.box.setFromObject(inner, true);
  if (s.box.isEmpty()) return null;
  s.box.getCenter(s.c); s.top.set(s.c.x, s.box.max.y, 0);
  LOGO_MESH.add(base);
  return s;
}
const _m4 = new THREE.Matrix4(), _p = new THREE.Vector3(), _t = new THREE.Vector3(), _y = new THREE.Vector3(), _z = new THREE.Vector3(), _zero = new THREE.Matrix4().makeScale(0, 0, 0);
function placeLinks(s, shift01) {
  for (const L of s.inst) {
    const sh = shift01 * 2 * L.pitch;
    for (let j = 0; j < L.cnt; j++) {
      let d = L.closed ? (j * L.pitch + sh) % L.len : (j - 2) * L.pitch + sh;
      if (!L.closed && (d < 0 || d > L.len)) { L.im.setMatrixAt(j, _zero); continue; }
      const u = clamp(d / L.len, 0, 1); L.curve.getPointAt(u, _p); L.curve.getTangentAt(u, _t).normalize();
      if (L.beads) _m4.makeTranslation(_p.x, _p.y, _p.z);
      else {
        if (j % 2) _y.set(0, 0, 1); else _y.set(-_t.y, _t.x, 0).normalize();
        _z.crossVectors(_t, _y).normalize(); _m4.makeBasis(_t, _y, _z).setPosition(_p);
      }
      L.im.setMatrixAt(j, _m4);
    }
    L.im.instanceMatrix.needsUpdate = true; L.im.computeBoundingSphere();
  }
}
function segMat(s, kind) {
  /* a part can use its own material; otherwise it shares the logo's */
  const id = s.it.mat;
  if (!id) return kind === 'face' ? FACE_MAT : kind === 'carve' ? CARVE_MAT || (CARVE_MAT = makeMaterial('carve')) : kind === 'bevel' ? BEVEL_MAT : SIDE_MAT;
  const m = makeMaterial(kind, {id, ...matDef(id).p}); s.own.push(m); return m;
}
function assignSegMaterials() {
  const fine = isNew(S.tex.id);
  for (const s of SEGS) {
    if (fine && s.mesh && Array.isArray(s.mesh.material)) boxUV(s.mesh.geometry);
    s.own = s.own.filter(m => { if (s.ov && m === s.ov.material) return true; disposeMat(m); return false; });
    if (s.matKind === 'two' && s.mesh) s.mesh.material = [segMat(s, 'face'), segMat(s, 'side'), segMat(s, 'bevel')];
    else if (s.matKind === 'carve' && s.mesh) s.mesh.material = [segMat(s, 'carve'), segMat(s, 'side'), segMat(s, 'bevel')];
    else if (s.matKind === 'one' && s.mesh) s.mesh.material = segMat(s, 'face');
    else if (s.matKind === 'chain') {
      /* chain links and beads are real metal: the logo's metal if it has one, else the part's own colour */
      const gm = matDef(s.it.mat || S.mat.id), solid = S.obj.colorMode === 'solid';
      const col = s.it.mat ? (gm.base || s.pt.col) : solid ? S.obj.color : gm.side ? gm.base : (s.pt ? s.pt.col : LOGO.edge);
      const c = new THREE.Color(col); const hsl = {}; c.getHSL(hsl); if (hsl.l < .45) c.setHSL(hsl.h, hsl.s, .45 + hsl.l * .3);
      const m = new THREE.MeshPhysicalMaterial({color: c, metalness: 1, roughness: Math.min(.22, (gm.p && gm.p.rough) ?? .15), clearcoat: .5, clearcoatRoughness: .05, envMapIntensity: 1.25});
      s.own.push(m); for (const L of s.inst) L.im.material = m;
    }
  }
  DIRTY = true;
}
const SEG_ANIMS = [['none', 'Stay', 'Moves together with the logo.'], ['float', 'Float', 'Bobs up and down on its own.'], ['popout', 'Pop out', 'Comes toward the camera and goes back.'],
  ['spin', 'Spin', 'Turns round like a coin.'], ['roll', 'Roll', 'Turns in place like a wheel. Good for rings and stars.'], ['swing', 'Swing', 'Hangs from its top and swings. Good for chains.'],
  ['wobble', 'Wobble', 'Tilts a little in 3D.'], ['orbit', 'Circle', 'Moves round in a small circle.'], ['pulse', 'Pulse', 'Pops on the beat.'], ['shake', 'Shake', 'Shakes on the beat.'],
  ['appear', 'Pop in', 'Grows in at the start and shrinks away at the end of the loop.'], ['flow', 'Flow', 'A glint, the chain links or the beads run along the line.'],
  ['around', 'Circle the logo', 'Flies round the logo, in front and behind.'], ['groove', 'Dance', 'Rocks and bounces to the beat.'], ['somersault', 'Flip', 'Flips over, then rests.'], ['drift', 'Drift', 'Glides along a slow figure eight and turns with it.'], ['hit', 'Beat hit', 'Jumps at the camera on the beat.']];
const SEG_STYLES = [['logo', 'Same as logo'], ['flat', 'Flat'], ['chisel', 'Chisel'], ['carved', 'Carved'], ['round', 'Round'], ['tube', 'Tube'], ['chain', 'Chain links'], ['beads', 'Beads']];
const SEG_CYC = {float: 2, popout: 1, spin: 1, roll: 1, swing: 2, wobble: 2, orbit: 1, flow: 2, around: 1, somersault: 2, drift: 1};
function segCycles(base, speed) { const c = base * S.ex.dur / 10 * speed; return S.ex.loop ? Math.max(1, Math.round(c)) : c; }
/* how far a model stands from the middle of the logo, as a factor of its place */
const far = (s, it) => s.model ? it.dist ?? 1 : 1;
function placeBase(s, it) {
  const d = THREE.MathUtils.degToRad, k = it.s ?? 1, b = s.base;
  const f = far(s, it); b.position.set((s.c.x + (it.x || 0)) * f, (s.c.y + (it.y || 0)) * f, (it.z || 0) * f);
  b.rotation.set(d(it.rx || 0), d(it.ry || 0), d(it.rz || 0));
  b.scale.set(k * (it.sx ?? 1), k * (it.sy ?? 1), k * (it.sz ?? 1));
}
/* a model that sits on a letter (a hat, a crown) makes every move of that letter */
function rideLetter(s, it) {
  if (!lettersOn()) return; let L = null, bd = 1e9; const x = it.x || 0, y = it.y || 0;
  for (const q of SEGS) { if (!q.u.gn) continue; const b = q.box, d = Math.hypot(Math.max(0, b.min.x - x, x - b.max.x), Math.max(0, b.min.y - y, y - b.max.y)) + .001 * Math.abs(q.c.x - x); if (d < bd) { bd = d; L = q; } }
  if (!L) return; const b = L.base.position, T = new THREE.Matrix4().compose(b.clone().add(L.group.position), L.group.quaternion, L.group.scale).multiply(new THREE.Matrix4().makeTranslation(-b.x, -b.y, -b.z));
  /* the move goes on the group inside, so the place the user chose stays as it is */
  s.base.updateMatrix(); s.group.updateMatrix(); s.base.matrix.clone().invert().multiply(T).multiply(s.base.matrix).multiply(s.group.matrix).decompose(s.group.position, s.group.quaternion, s.group.scale);
}
function animateSegs(p) {
  for (const s of SEGS.concat(MSEGS)) {
    const it = itemOf(s);
    if (s.model) {
      if (!it) { s.base.visible = false; continue; }
      const want = it.follow === false ? FREE : LOGO_MESH; if (want && s.base.parent !== want) want.add(s.base);
      s.base.visible = !it.hide;
      if (s.mixer) animateModelClip(s, it, p);
    }
    const g = s.group, a = it.amt, ph = (it.offset || 0) + (s.u.li || 0) * (it.letters ? it.stagger : 0);
    const n = segCycles(SEG_CYC[it.anim] || 1, it.speed || 1), w = TAU * (n * p + ph), pv = it.anim === 'swing' ? s.top : s.c;
    placeBase(s, it);
      if (s.model && s.lib && !it.hide) { const H = s.hit || (s.hit = hitsOf(s.lib.root)); H.k = (it.react ?? 1) * (it.follow === false ? .6 : 1); H.b = it.glow ?? 1; s.lib.update(p, {...libEnv(it, p, s.k * (it.s ?? 1) * (it.sx ?? 1), s), hit: H}); }
    s.inner.position.set(-pv.x, -pv.y, 0); g.position.set(pv.x - s.c.x, pv.y - s.c.y, 0); g.rotation.set(0, 0, 0); g.scale.set(1, 1, 1);
    if (!s.model) g.visible = !it.hide;
    switch (it.anim) {
      case 'float': g.position.y += .1 * a * Math.sin(w); g.rotation.z += .05 * a * Math.sin(w + 1); break;
      case 'popout': { const e = .5 - .5 * Math.cos(w); g.position.z += .35 * a * e; g.scale.multiplyScalar(1 + .06 * a * e); break; }
      case 'spin': g.rotation.y += TAU * (n * p + ph); break;
      case 'roll': g.rotation.z -= TAU * (n * p + ph); break;
      case 'swing': g.rotation.z += .32 * a * Math.sin(w); break;
      case 'wobble': g.rotation.x += .28 * a * Math.sin(w); g.rotation.y += .32 * a * Math.cos(w); break;
      case 'around': { const sz = (it.s || 1) * .5, R = Math.max(Math.abs(s.base.position.x), LOGO_DIM.w / 2 + .15 + sz * .6) + (far(s, it) - 1) * .7, y = s.base.position.y, x0 = s.base.position.x < 0 ? Math.PI : 0; s.base.position.set(R * Math.cos(w + x0), y * .5 + .12 * a * Math.sin(w + 1), R * .85 * Math.sin(w + x0)); break; }
      case 'groove': { const B = S.ex.loop ? Math.max(2, Math.round(beats() / 2) * 2) : beats(), v = Math.PI * (B * p + ph), d = Math.abs(Math.cos(v)); g.rotation.z += .16 * a * Math.sin(v); g.position.y += .09 * a * (d - .6); g.rotation.y += .25 * a * Math.sin(v); break; }
      case 'somersault': { const u = fract(n * p + ph), e = easeIO(clamp(u / .5, 0, 1)); g.rotation.x -= TAU * e; g.position.z += .25 * a * Math.sin(Math.PI * e); break; }
      case 'drift': g.position.x += .16 * a * Math.sin(w); g.position.y += .09 * a * Math.sin(2 * w); g.rotation.y += .5 * a * Math.cos(w); g.rotation.z -= .08 * a * Math.cos(w); break;
      case 'hit': { const x = fract(beats() * p + ph), e = x < .05 ? x / .05 : Math.exp(-(x - .05) * 7) * (1 - sstep(.8, 1, x)); g.position.z += .4 * a * e; g.scale.multiplyScalar(1 + .12 * a * e); break; }
      case 'orbit': g.position.x += .08 * a * Math.cos(w); g.position.y += .08 * a * Math.sin(w); break;
      case 'pulse': case 'shake': {
        const B = beats() / (it.anim === 'shake' ? 2 : 1), ub = fract(B * p + ph), env = x => x < 0 ? 0 : x < .04 ? x / .04 : Math.exp(-(x - .04) * 9);
        if (it.anim === 'pulse') g.scale.multiplyScalar(1 + .14 * a * env(ub));
        else { const e = ub < .25 ? Math.sin(Math.PI * ub / .25) : 0, K = Math.round(S.ex.dur * 14); g.rotation.z += .09 * a * e * Math.sin(TAU * K * p); g.position.x += .04 * a * e * Math.sin(TAU * (K + 3) * p); }
        break;
      }
      case 'appear': { const u = fract(p + ph), k = u < .15 ? easeOutBack(u / .15) : u > .9 ? 1 - easeIO((u - .9) / .1) : 1; g.scale.setScalar(Math.max(1e-4, k)); break; }
    }
    if (s.u.gn && lettersOn()) letterPose(s, p);
    if (RV && !s.model) revealPose(S.reveal, RV, g, s.c, s.box.max.x - s.box.min.x, s.box.max.y - s.box.min.y, s.u.gi ?? SEGS.indexOf(s), s.u.gn || SEGS.length, S.reveal.order);
    else if (RV && S.reveal.rest === 'after') g.scale.multiplyScalar(Math.max(1e-4, RV.rest));
    const flowing = it.anim === 'flow';
    if (s.ov) { s.ov.visible = flowing; if (flowing) s.ovTex.offset.x = -fract(n * p); }
    if (s.inst) { const want = flowing ? fract(n * p) : 0; if (want !== s.shift) { s.shift = want; placeLinks(s, want); } }
  }
  for (const s of MSEGS) { const it = itemOf(s); if (it && it.ride && it.follow !== false && !it.hide) rideLetter(s, it); }
  /* outline of the selected part, only while the Parts tab is open */
  if (SELBOX) {
    const sel = !EXPORTING && onStage() ? selectedUnits().filter(s => s.group.visible && s.base.visible) : [];
    SELBOX.visible = sel.length > 0;
    if (sel.length) { SELBOX.box.makeEmpty(); SCENE.updateMatrixWorld(true); for (const s of sel) SELBOX.box.expandByObject(s.group); SELBOX.box.expandByScalar(.02); }
  }
}
function pickSeg(e) {
  const units = (segMode() ? SEGS : []).concat(MSEGS.filter(u => S.models[u.id]), CUNITS);
  if (!units.length) return false;
  const r = UI.cv.getBoundingClientRect(), m = new THREE.Vector2(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
  SCENE.updateMatrixWorld(true); RAY.setFromCamera(m, CAM);
  const shown = o => { for (; o; o = o.parent) if (!o.visible) return false; return true; };
  const h = RAY.intersectObjects(units.map(s => s.base), true).find(x => (x.object.userData.seg || x.object.userData.coil) && shown(x.object));
  if (!h) {
    /* a tap on empty space lets go of the selection (like clicking empty space in Blender) */
    if (TAB === 'effect' && CSEL) { CSEL = ''; renderPane(); DIRTY = true; }
    if (TAB === 'parts' && (MSEL || SEG.sel >= 0)) { MSEL = ''; SEG.sel = -1; renderPane(); DIRTY = true; }
    return false;
  }
  const cu = h.object.userData.coil; if (cu) { CSEL = cu.id; TAB = 'effect'; FOLD.coils = 1; renderPane(); const c = UI.pane.querySelector('#l3Coil'); if (c) c.scrollIntoView({block: 'nearest'}); DIRTY = true; return true; }
  const u = h.object.userData.seg;
  if (u.model) { MSEL = u.id; SEG.sel = -1; } else { SEG.sel = u.u.k; MSEL = ''; }
  TAB = u.model && u.lib ? 'models' : 'parts'; renderPane(); DIRTY = true; return true;
}
const onStage = () => TAB === 'parts' || TAB === 'models' || TAB === 'effect';   /* the tabs where things can be moved on the stage */
function itemOf(s) { return s.coil ? coilSet(s.id) : s.model ? S.models[s.id] : s.it; }
function itemPath(s) { return s.coil ? 'fx.auraPos.' + s.id : s.model ? 'models.' + s.id : s.u.k < 0 ? '' : 'parts.items.' + s.pt.key; }
function selectedUnits() {
  if (TAB === 'effect') return CUNITS.filter(u => u.id === CSEL);
  if (MSEL) { const m = MSEGS.find(x => x.id === MSEL); return m && S.models[m.id] ? [m] : []; }
  if (segMode() && SEG.sel >= 0) return SEGS.filter(s => s.u.k === SEG.sel);
  return [];
}

/* ---------------------------------------------------------------- added 3D models (GLB, glTF, OBJ, STL)
   A model is a part like the logo's own parts: same motions, materials and hide switch, plus its own
   built-in animation if it has one. Files stay in this browser (IndexedDB); nothing is uploaded. */
const MSEGS = [];            // built models: {model: true, id, rec, base, group, inner, c, top, box0, own, mixer, clips, thumb, tris}
let MODEL_RECS = [];         // the files of each model: {id, name, files: [{name, blob}]}
let MSEL = '';               // id of the selected model
let FREE = null;             // models that do not follow the logo's motion live here
const MODEL_EXT = /\.(glb|gltf|obj|stl)$/i;
const MODEL_MAX = 150 * 1048576;
const isModelFile = f => !!f && MODEL_EXT.test(f.name || '');
function modelError(e) {
  const m = String(e && e.message || e);
  if (/KTX2|BasisU/i.test(m)) return T('This model uses KTX2 textures, which cannot be read here. Export it again with PNG or JPG textures.');
  if (/\.gltf needs|Failed to load buffer|Failed to load texture|fetch|404/i.test(m)) return T('This .gltf needs its other files (.bin and textures). Choose them together with the .gltf, or use a single .glb file.');
  if (/no visible|no meshes/i.test(m)) return T('This model has no visible 3D shapes.');
  return T('Could not read this 3D model. GLB works best; glTF, OBJ and STL work too.');
}
/* read the files into a three.js object; other files chosen together (.bin, textures) are found by name */
async function parseModel(files) {
  const main = files.find(f => /\.glb$/i.test(f.name)) || files.find(f => /\.gltf$/i.test(f.name)) || files.find(f => MODEL_EXT.test(f.name));
  const ext = main.name.split('.').pop().toLowerCase(), urls = new Map();
  for (const f of files) if (f !== main) urls.set(f.name.toLowerCase(), URL.createObjectURL(f.blob || f));
  const mgr = new THREE.LoadingManager();
  mgr.setURLModifier(u => { if (/^(data|blob):/.test(u)) return u; const n = decodeURIComponent(u.split(/[/\\]/).pop().split(/[?#]/)[0]).toLowerCase(); return urls.get(n) || u; });
  const blob = main.blob || main;
  try {
    if (ext === 'glb' || ext === 'gltf') {
      const [{GLTFLoader}, {DRACOLoader}, {MeshoptDecoder}] = await Promise.all([import('three/addons/GLTFLoader.js'), import('three/addons/DRACOLoader.js'), import('three/addons/meshopt_decoder.module.js')]);
      const L = new GLTFLoader(mgr), draco = new DRACOLoader();
      draco.setDecoderPath(new URL('./', import.meta.url).href); draco.setDecoderConfig({type: 'wasm'});
      L.setDRACOLoader(draco); L.setMeshoptDecoder(MeshoptDecoder);
      try {
        const data = ext === 'glb' ? await blob.arrayBuffer() : await blob.text();
        if (ext === 'gltf' && /"uri"\s*:\s*"(?!data:)[^"]+\.bin"/i.test(data) && ![...urls.keys()].some(n => n.endsWith('.bin'))) throw new Error('.gltf needs');
        const g = await L.parseAsync(data, '');
        return {root: g.scene || g.scenes[0], clips: g.animations || []};
      } finally { draco.dispose(); }
    }
    if (ext === 'obj') { const {OBJLoader} = await import('three/addons/OBJLoader.js'); return {root: new OBJLoader(mgr).parse(await blob.text()), clips: []}; }
    const {STLLoader} = await import('three/addons/STLLoader.js'), geo = new STLLoader().parse(await blob.arrayBuffer());
    const mat = new THREE.MeshStandardMaterial({color: geo.hasColors ? '#ffffff' : '#b8bcc6', vertexColors: !!geo.hasColors, roughness: .45, metalness: .1});
    const g = new THREE.Group(); g.add(new THREE.Mesh(geo, mat)); g.rotation.x = -Math.PI / 2;   /* STL files are usually Z-up */
    const o = new THREE.Group(); o.add(g); return {root: o, clips: []};
  } finally { setTimeout(() => urls.forEach(u => URL.revokeObjectURL(u)), 4000); }
}
/* a small picture of the model for the list: rendered off-screen, then made sRGB by hand */
function modelThumb(u) {
  const N = 128, rt = new THREE.WebGLRenderTarget(N, N, {samples: 4}), sc = new THREE.Scene(), cam = new THREE.PerspectiveCamera(30, 1, .05, 20);
  sc.environment = SCENE.environment; sc.add(new THREE.HemisphereLight(0xffffff, 0x333340, 1.2)); const dl = new THREE.DirectionalLight(0xffffff, 2); dl.position.set(2, 3, 4); sc.add(dl);
  const par = u.base.parent; sc.add(u.base); u.base.position.set(0, 0, 0); u.base.rotation.set(-.15, .5, 0); u.base.scale.setScalar(1);
  cam.position.set(0, 0, 2.3); cam.lookAt(0, 0, 0);
  const tm = R.toneMapping;
  try {
    R.toneMapping = THREE.NoToneMapping; R.setRenderTarget(rt); R.setClearColor(0, 0); R.clear(); R.render(sc, cam);
    const px = new Uint8Array(N * N * 4); R.readRenderTargetPixels(rt, 0, 0, N, N, px);
    const c = canvas(N, N), x = c.getContext('2d'), id = x.createImageData(N, N), lin = v => { v /= 255; v = v / (1 + v * .35); return 255 * (v <= .0031308 ? v * 12.92 : 1.055 * Math.pow(v, 1 / 2.4) - .055); };
    for (let y = 0; y < N; y++) for (let xx = 0; xx < N; xx++) { const i = ((N - 1 - y) * N + xx) * 4, o = (y * N + xx) * 4; id.data[o] = lin(px[i]); id.data[o + 1] = lin(px[i + 1]); id.data[o + 2] = lin(px[i + 2]); id.data[o + 3] = px[i + 3]; }
    x.putImageData(id, 0, 0); return c.toDataURL('image/png');
  } catch (e) { return ''; } finally {
    R.setRenderTarget(null); R.toneMapping = tm; R.setClearColor(0x000000, 0); rt.dispose(); sc.remove(u.base); if (par) par.add(u.base);
  }
}
/* zero or broken normals (common in STL files) shade as NaN, and the glow then spreads it over the whole picture */
function badNormals(n) {
  const step = Math.max(1, Math.floor(n.count / 4000));   /* getX/Y/Z also decode compressed (quantized) normals */
  for (let i = 0; i < n.count; i += step) { const x = n.getX(i), y = n.getY(i), z = n.getZ(i), l = x * x + y * y + z * z; if (!(l > .25 && l < 4)) return true; }
  return false;
}
async function buildModel(rec) {
  const lib = rec.lib ? await loadLib(rec.lib) : null, {root, clips} = lib ? {root: lib.root, clips: []} : await parseModel(rec.files);
  if (lib) lib.set({}, libInfo());
  if (!root) throw new Error('no meshes');
  const u = {model: true, id: rec.id, rec, own: [], c: new THREE.Vector3(), top: new THREE.Vector3(), u: {k: -9, li: 0}, clips, lib, mixer: null, action: null, tris: 0};
  root.traverse(o => {
    if (!o.isMesh) return;
    const g = o.geometry; if (!g.attributes.normal || badNormals(g.attributes.normal)) { g.deleteAttribute('normal'); g.computeVertexNormals(); }
    o.userData.orig = o.material; o.userData.seg = u;
    if (o.isSkinnedMesh || g.morphAttributes.position) o.frustumCulled = false;
    u.tris += (g.index ? g.index.count : g.attributes.position.count) / 3;
  });
  root.updateMatrixWorld(true);
  const box = lib && lib.box ? lib.box : new THREE.Box3().setFromObject(root);
  if (box.isEmpty() || !u.tris) throw new Error('no visible meshes');
  const size = box.getSize(new THREE.Vector3()), ctr = box.getCenter(new THREE.Vector3()), k = 1 / (Math.max(size.x, size.y, size.z) || 1);
  /* base (your placement) > group (motion) > inner (turning point) > norm (centred, longest side 1) > the model */
  const norm = new THREE.Group(); norm.add(root); norm.scale.setScalar(k); norm.position.copy(ctr).multiplyScalar(-k);
  u.inner = new THREE.Group(); u.inner.add(norm); u.group = new THREE.Group(); u.group.add(u.inner); u.base = new THREE.Group(); u.base.add(u.group);
  u.base.name = rec.name;
  const half = size.clone().multiplyScalar(k / 2); u.box0 = new THREE.Box3(half.clone().negate(), half); u.top.set(0, half.y, 0);
  if (clips.length) { u.mixer = new THREE.AnimationMixer(root); }
  u.k = k; if (lib) { lib.update(0, libEnv({glow: 1, speed2: 1, rim: 1}, 0)); }
  u.thumb = modelThumb(u);
  return u;
}
function modelDefaults(u) {
  if (u.lib) {
    const m = LIB[u.rec.lib], q = m.spot({w: LOGO_DIM.w, h: LOGO_DIM.h, d: LOGO_DIM.d}), same = MSEGS.filter(o => o !== u && o.rec.lib === u.rec.lib && S.models[o.id]).length, f = v => +v.toFixed(2);
    const at = {x: f((q.x || 0) + (same % 2 ? -2 * (q.x || .4) : 0)), y: f(q.y || 0), z: f(q.z || 0), s: f(q.s || 1), rx: q.rx || 0, ry: (q.ry || 0) * (same % 2 ? -1 : 1), rz: (q.rz || 0) * (same % 2 ? -1 : 1)};
    return {name: T(m.n), ...PLACE0, ...at, home: at, anim: q.anim || 'none', amt: 1, speed: 1, offset: 0, mat: 'own', keep: true, hide: false, follow: q.follow !== false, play: true, clip: 0, aspeed: 1, react: 1, center: true, kind: '', gel: '', ...(m.touch ? {touch: true} : {}), ...(m.def || {}), c1: m.c1, c2: m.c2, text: S.text.on ? S.text.value.split('\n')[0].slice(0, 24) : m.text || '', glow: 1, speed2: 1, rim: m.rim ?? 1};
  }
  const n = MSEGS.filter(m => S.models[m.id]).length, s = +clamp(LOGO_DIM.h * 1.15, .5, 1.3).toFixed(2), w = LOGO_DIM.w / 2 + s * .5 + .12, h = LOGO_DIM.h / 2 + s * .5 + .1;
  const spot = [[w, 0, 0], [-w, 0, 0], [0, h, 0], [0, -h, 0], [w, h, 0], [-w, h, 0]][n % 6];
  return {name: u.rec.name.replace(/\.[a-z0-9]+$/i, '').slice(0, 40), ...PLACE0, x: +spot[0].toFixed(2), y: +spot[1].toFixed(2), s, hx: +spot[0].toFixed(2), hy: +spot[1].toFixed(2), hs: s,
    anim: 'none', amt: 1, speed: 1, offset: 0, mat: 'own', keep: true, hide: false, follow: true, play: true, clip: 0, aspeed: 1};
}
/* the model's own animation (a character dancing, a spinning record…): whole cycles per loop */
function animateModelClip(u, it, p) {
  const clip = u.clips[clamp(it.clip | 0, 0, u.clips.length - 1)], dur = Math.max(.01, clip.duration);
  if (!u.action || u.action.getClip() !== clip) { if (u.action) u.action.stop(); u.action = u.mixer.clipAction(clip); u.action.play(); }
  if (!it.play) { u.mixer.setTime(0); return; }
  const c = S.ex.dur * (it.aspeed || 1) / dur, n = S.ex.loop ? Math.max(1, Math.round(c)) : c;
  u.mixer.setTime(fract(n * p + (it.offset || 0)) * dur);
}
/* what the library models need to know: the beat, the length of the loop, and the logo for screens and labels */
function libInfo() { return {logo: LOGO.cut || LOGO.tex || null, key: LOGO.name + '|' + (LOGO.w || 0) + '|' + (LOGO_TEX ? LOGO_TEX.uuid : ''), dim: LOGO_DIM}; }
function libEnv(it, p, k, u) {
  let M = null; if (u) { u.base.updateMatrix(); const n = u.inner.children[0]; n.updateMatrix(); M = (u.toLogo || (u.toLogo = new THREE.Matrix4())).multiplyMatrices(u.base.matrix, n.matrix); }
  const B = beats(), ub = fract(B * p + 1e-6), D = S.ex.dur;
  return {it, D, B, ub, kick: ub < .05 ? ub / .05 : Math.exp(-(ub - .05) * 7) * (1 - sstep(.85, 1, ub)), cyc: n => n > 0 ? segCycles(n, 1) : 0, dim: LOGO_DIM, k: k || 1, M, solid: u && it.touch !== false && LIB[u.rec.lib].touch ? solidOf(LOGO.cut || LOGO.tex, libInfo().key, LOGO_DIM) : null};
}
function disposeModelMats(u) { for (const m of u.own) m.dispose(); u.own = []; }
/* Own look = the model's own materials. Same as logo / any material: that look, in the model's own
   colours and textures (Keep colours) or in the material's colour. */
function applyModelMaterial(u) {
  const it = S.models[u.id]; if (!it) return;
  disposeModelMats(u); if (u.lib) u.lib.set(it, libInfo());
  const id = it.mat === 'logo' ? (S.mat.id === 'original' ? 'own' : S.mat.id) : it.mat || 'own', cache = new Map();
  const conv = m => {
    if (cache.has(m)) return cache.get(m);
    const md = matDef(id), P = physMaterial(it.mat === 'logo' ? {id, rough: S.mat.rough, metal: S.mat.metal, shine: S.mat.shine} : {id, ...md.p});
    if (it.keep && m) { if (m.map) P.map = m.map; if (m.color) P.color.copy(m.color); if (m.vertexColors) P.vertexColors = true; if (m.normalMap) { P.normalMap = m.normalMap; P.normalScale = m.normalScale; } }
    else P.color.set(it.mat === 'logo' && S.obj.colorMode === 'solid' ? S.obj.color : (md.base || '#ffffff'));
    if (m) { P.side = m.side; if (m.alphaTest) { P.alphaTest = m.alphaTest; P.alphaMap = m.alphaMap || null; } }
    P.name = ((m && m.name) || 'Model') + ' ' + md.n; cache.set(m, P); u.own.push(P); return P;
  };
  u.base.traverse(o => {
    if (!o.isMesh) return; const orig = o.userData.orig;
    o.material = id === 'own' ? orig : Array.isArray(orig) ? orig.map(conv) : conv(orig);
  });
  DIRTY = true;
}
function saveModelRecs() { IDB.set('models', MODEL_RECS.map(r => ({id: r.id, name: r.name, files: r.files, lib: r.lib || ''}))); }
async function addModelFiles(list) {
  const files = [...list], main = files.find(isModelFile);
  if (!main) { toast(T('Choose a 3D model: GLB (best), glTF, OBJ or STL.'), 4500); return; }
  if (files.reduce((a, f) => a + f.size, 0) > MODEL_MAX) { toast(T('This model is over 150 MB. Please use a smaller file.'), 4500); return; }
  busy(T('Loading 3D model…'));
  try {
    const id = 'm' + Date.now().toString(36) + Math.floor(Math.random() * 1296).toString(36);
    const rec = {id, name: main.name, files: files.map(f => ({name: f.name, blob: f}))};
    const u = await buildModel(rec);
    S.models[id] = modelDefaults(u);
    MSEGS.push(u); MODEL_RECS.push(rec); saveModelRecs();
    (LOGO_MESH || FREE).add(u.base); applyModelMaterial(u);
    MSEL = id; SEG.sel = -1; TAB = 'parts';
    placeFloor(); renderPane(); snapLater(); saveLater(); DIRTY = true;
    toast(u.tris > 1.5e6 ? T('Model added. It is very detailed, so the preview may be slow.') : u.clips.length ? T('Model added with its own animation.') : T('Model added. Drag the handles to place it.'), 4000);
  } catch (e) { console.error(e); toast(modelError(e), 6500); }
  busy('');
}
async function duplicateModel(id) {
  const src = MSEGS.find(m => m.id === id), it = S.models[id]; if (!src || !it) return;
  busy(T('Loading 3D model…'));
  try {
    const nid = 'm' + Date.now().toString(36) + Math.floor(Math.random() * 1296).toString(36), rec = {id: nid, name: src.rec.name, files: src.rec.files, lib: src.rec.lib};
    const u = await buildModel(rec);
    S.models[nid] = {...deep(it), x: +((it.x || 0) + .35).toFixed(2), y: +((it.y || 0) - .2).toFixed(2), name: it.name + ' 2'};
    MSEGS.push(u); MODEL_RECS.push(rec); saveModelRecs(); LOGO_MESH.add(u.base); applyModelMaterial(u);
    MSEL = nid; placeFloor(); renderPane(); snapLater(); saveLater(); DIRTY = true;
  } catch (e) { console.error(e); toast(modelError(e), 5000); }
  busy('');
}
/* objects that hold the name, one tap on and off in Coils and aura. They are ordinary library models: hands in ready styles, and more */
let HSEL = '', HOLD_JOB = false;
const HOLDERS = [['skull', 'Biting skull'], ['lips', 'Biting lips'], ['pendant', 'Held on a chain'], ['dragon', 'Dragon'], ['mech', 'Robot claws'], ['tribal', 'Chrome claws']], HAND_LIST = Object.keys(HAND_STYLES).map(k => [k, HAND_STYLES[k][0]]);
const handStyle = id => HAND_STYLES[id] ? {...HAND_STYLES[id][1], style: id, name: T(HAND_STYLES[id][0])} : {};
const holders = () => MSEGS.filter(u => S.models[u.id] && u.rec.lib && (u.rec.lib === 'hand' || HOLDERS.some(h => h[0] === u.rec.lib)));
async function toggleHold(kind, id) {
  if (HOLD_JOB) return; const on = holders().find(u => u.rec.lib === (kind === 'hand' ? 'hand' : id));
  if (on && (kind !== 'hand' || S.models[on.id].style === id)) { if (HSEL === on.id) HSEL = ''; removeModel(on.id); return; }
  if (on) { HSEL = on.id; setP(S, `models.${on.id}.style`, id); onChange(`models.${on.id}.style`); snapLater(); renderPane(); return; }
  HOLD_JOB = true; try { await addLibModel(kind === 'hand' ? 'hand' : id, kind === 'hand' ? id : '', 'effect'); } finally { HOLD_JOB = false; }
}
function holdUI() {
  const on = holders(), tile = (kind, l, pre) => `<div class="l3pics">${l.map(([v, n]) => { const u = on.find(q => q.rec.lib === (kind === 'hand' ? 'hand' : v)), a = !!u && (kind !== 'hand' || S.models[u.id].style === v); return `<button type="button" data-act="hold" data-kind="${kind}" data-id="${v}" class="${a ? 'on' : ''}" aria-pressed="${a}">${picOf('hd', pre + v)}<span>${esc(T(n))}</span></button>`; }).join('')}</div>`;
  let h = H.sub('Hands that hold your name') + tile('hand', HAND_LIST, 'hand:') + H.sub('Bite, grab and carry') + tile('lib', HOLDERS, 'hold:');
  if (on.length) {
    const u = on.find(q => q.id === HSEL) || on[on.length - 1], it = S.models[u.id], k = 'models.' + u.id; HSEL = u.id;
    h += `<div class="l3in">` + (on.length > 1 ? H.sub('Tap one to change it') + `<div class="l3chips">${on.map(q => `<button type="button" data-act="holdSel" data-id="${q.id}" class="${q === u ? 'on' : ''}">${esc(S.models[q.id].name)}</button>`).join('')}</div>` : H.desc(it.name, LIB[u.rec.lib].d)) + libUI(u, it, k, true) + H.sub('Size and place') + H.sl(k + '.s', 'Size', .05, 4, .01, 'x') + H.sl(k + '.x', 'Left / right', -4, 4, .01) + H.sl(k + '.y', 'Down / up', -3, 3, .01) + H.sl(k + '.rz', 'Roll', -180, 180, 1, 'deg') +
      `<div class="l3row"><button type="button" class="l3btn sm ghost" data-act="holdMove" data-id="${u.id}">${esc(T('Move it on the stage'))}</button><button type="button" class="l3btn sm ghost" data-act="holdDel" data-id="${u.id}">${esc(T('Remove'))}</button></div></div>`;
  }
  return h;
}
/* a model from the built-in library */
async function addLibModel(lid, style = '', tab = 'models') {
  if (!LIB[lid]) return; busy(T('Loading 3D model…')); guard('model');
  try {
    const id = 'm' + Date.now().toString(36) + Math.floor(Math.random() * 1296).toString(36), rec = {id, name: LIB[lid].n, files: [], lib: lid}, u = await buildModel(rec);
    snap(); S.models[id] = {...modelDefaults(u), ...(lid === 'hand' ? handStyle(style || LIB.hand.def.style) : {})}; MSEGS.push(u); MODEL_RECS.push(rec); saveModelRecs(); LOGO_MESH.add(u.base); applyModelMaterial(u); if (PHONE) setTimeout(() => { if (GUARD === 'model') guard(''); }, 6000);
    if (tab === 'models') { MSEL = id; SEG.sel = -1; TAB = 'models'; } else if (tab !== 'look') HSEL = id; placeFloor(); renderPane(); snapLater(); saveLater(); DIRTY = true; if (tab === 'models') toast(T('Model added. Drag the handles to place it.'), 3500); busy(''); return id;
  } catch (e) { console.error(e); toast(T('Could not load this model. Check that all the m-….glb files are next to index.html.'), 6500); guard(''); }
  busy('');
}
function removeModel(id) {
  /* only the settings go, so Undo brings the model back; unused files are cleared at the next visit */
  if (!S.models[id]) return; snap(); delete S.models[id]; if (MSEL === id) MSEL = '';
  placeFloor(); renderPane(); saveLater(); DIRTY = true; toast(T('Model removed. Undo brings it back.'));
}
/* after undo, a preset or a loaded style: materials follow the settings again */
function syncModels() {
  for (const u of MSEGS) { const it = S.models[u.id]; if (it) { for (const [k, v] of Object.entries(PLACE0)) if (it[k] === undefined) it[k] = v; applyModelMaterial(u); } }
  if (MSEL && !S.models[MSEL]) MSEL = '';
  placeFloor();
}
let MODELS_IN = false;
async function restoreModels() { MODELS_IN = true; try { await restoreModels0(); } finally { MODELS_IN = false; } }
async function restoreModels0() {
  const recs = (await IDB.get('models')) || [];
  for (const rec of recs) {
    if (!S.models[rec.id]) continue;
    try { const u = await buildModel(rec); MSEGS.push(u); MODEL_RECS.push(rec); (S.models[rec.id].follow === false ? FREE : LOGO_MESH).add(u.base); applyModelMaterial(u); }
    catch (e) { console.error(e); }
  }
  for (const id of Object.keys(S.models)) if (!MODEL_RECS.some(r => r.id === id)) delete S.models[id];
  if (recs.length !== MODEL_RECS.length) saveModelRecs();
  if (MSEGS.length) { placeFloor(); if (onStage()) renderPane(); DIRTY = true; }
}

/* what the camera frames and where the floor goes: the logo and every model, as placed */
const FRAME = new THREE.Box3();
function computeFrame() {
  FRAME.makeEmpty(); let up = 0;
  const d = THREE.MathUtils.degToRad, m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), b = new THREE.Box3(), v = new THREE.Vector3(), sc = new THREE.Vector3();
  for (const u of SEGS.concat(MSEGS)) {
    const it = itemOf(u); if (!it || it.hide || (u.model && it.follow === false && !(LIB[u.rec.lib] && LIB[u.rec.lib].free))) continue;
    const k = it.s ?? 1, own = u.model && LIB[u.rec.lib] && LIB[u.rec.lib].exact;
    m.compose(v.set(u.c.x + (it.x || 0), u.c.y + (it.y || 0), it.z || 0).multiplyScalar(far(u, it)), q.setFromEuler(e.set(d(it.rx || 0), d(it.ry || 0), d(it.rz || 0))), sc.set(k * (it.sx ?? 1), k * (it.sy ?? 1), k * (it.sz ?? 1)));
    if (u.model) { if (own) { m.decompose(u.base.position, u.base.quaternion, u.base.scale); b.makeEmpty(); } else b.copy(u.box0); const c = u.lib && u.lib.reach && u.lib.reach(libEnv(it, 0, u.k * (it.s ?? 1) * (it.sx ?? 1), u)); if (c) b.union(c.applyMatrix4(u.inner.children[0].matrix)); } else { if (u.box.isEmpty()) continue; b.copy(u.box).translate(v.set(-u.c.x, -u.c.y, 0)); }
    FRAME.union(b.applyMatrix4(m)); if (u.model && it.center) up = Math.max(up, u.rec.lib === 'hand' ? 1.18 : 1);
  }
  if (FRAME.isEmpty()) FRAME.set(new THREE.Vector3(-LOGO_DIM.w / 2, -LOGO_DIM.h / 2, -LOGO_DIM.d / 2), new THREE.Vector3(LOGO_DIM.w / 2, LOGO_DIM.h / 2, LOGO_DIM.d / 2));
  LIFT = up ? clamp((FRAME.max.y + FRAME.min.y) / 2, -3, 3) * .82 * up : 0;
}
/* a tall model on one side of the name: the camera moves up or down a little, so the whole picture sits in the middle */
let LIFT = 0;
const lift = () => OVR.clear ? 0 : LIFT;

/* ---------------------------------------------------------------- move, rotate, scale on the stage (like Blender) */
const GIZ = {tc: null, scene: null, mode: 'translate', unit: null, bar: false};
function initGizmo() {
  GIZ.scene = new THREE.Scene();
  const tc = GIZ.tc = new TransformControls(CAM, UI.cv);
  tc.setSize(innerWidth < 700 ? 1.25 : 1); tc.enabled = false;
  GIZ.scene.add(tc.getHelper());
  tc.addEventListener('change', () => { DIRTY = true; });
  tc.addEventListener('objectChange', () => { const u = GIZ.unit; if (u) writePlacement(u); });
  tc.addEventListener('mouseUp', () => { placeFloor(); snapLater(); saveLater(); DIRTY = true; });
}
/* the handles changed the base: store it as the part's placement */
function writePlacement(u) {
  const it = itemOf(u); if (!it) return;
  const b = u.base, r = THREE.MathUtils.radToDeg, k = it.s ?? 1, f = (v, n = 3) => +v.toFixed(n);
  const w = Math.max(.05, far(u, it)); it.x = f(b.position.x / w - u.c.x); it.y = f(b.position.y / w - u.c.y); it.z = f(b.position.z / w);
  it.rx = f(r(b.rotation.x), 1); it.ry = f(r(b.rotation.y), 1); it.rz = f(r(b.rotation.z), 1);
  it.sx = f(Math.max(.02, b.scale.x / k)); it.sy = f(Math.max(.02, b.scale.y / k)); it.sz = f(Math.max(.02, b.scale.z / k));
  refreshPlaceUI(u);
}
function refreshPlaceUI(u) {
  const base = itemPath(u); if (!base || !UI.pane) return; const it = itemOf(u);
  for (const k of ['x', 'y', 'z', 'rx', 'ry', 'rz', 's']) {
    const el = UI.pane.querySelector(`input[data-set="${base}.${k}"]`); if (!el) continue;
    el.value = it[k]; el.style.setProperty('--p', (it[k] - el.min) / (el.max - el.min) * 100 + '%');
    const o = UI.pane.querySelector(`[data-o="${base}.${k}"]`); if (o) o.textContent = fmtV(it[k], el.dataset.f);
  }
}
function setGizMode(m) {
  GIZ.mode = m; if (GIZ.tc) GIZ.tc.setMode(m);
  ROOT.querySelectorAll('[data-act="giz"]').forEach(b => b.classList.toggle('on', b.dataset.v === m)); DIRTY = true;
}
/* attach the handles to the selected part while the Parts tab is open */
function syncGizmo() {
  if (!GIZ.tc) return;
  const u = !EXPORTING && onStage() && !PAINT.on ? selectedUnits()[0] : null, it = u && itemOf(u), on = !!(u && it && !it.hide);
  if (on && GIZ.tc.object !== u.base) { GIZ.tc.attach(u.base); GIZ.unit = u; GIZ.tc.setMode(GIZ.mode); }
  else if (!on && GIZ.tc.object) { GIZ.tc.detach(); GIZ.unit = null; }
  GIZ.tc.enabled = on;
  if (GIZ.bar !== on) { GIZ.bar = on; const bar = ROOT.querySelector('#l3Giz'); if (bar) bar.hidden = !on; }
}
function snapGizmo(on) {
  if (!GIZ.tc) return;
  GIZ.tc.setTranslationSnap(on ? .1 : null); GIZ.tc.setRotationSnap(on ? THREE.MathUtils.degToRad(15) : null); GIZ.tc.setScaleSnap(on ? .1 : null);
}
function renderGizmo() {
  if (!GIZ.tc || !GIZ.tc.object) return;
  R.autoClear = false; R.setRenderTarget(null); R.clearDepth(); R.render(GIZ.scene, CAM); R.autoClear = true;
}
const placeUI = k => H.sub('Move, rotate, scale') +
  `<div class="l3seg" role="group">${[['translate', 'Move', 'G'], ['rotate', 'Rotate', 'R'], ['scale', 'Scale', 'S']].map(([v, l, key]) => `<button type="button" data-act="giz" data-v="${v}" class="${GIZ.mode === v ? 'on' : ''}">${esc(T(l))}<small>${key}</small></button>`).join('')}</div>` +
  H.note('Drag the coloured handles on the stage, like in Blender. Keys: G move, R rotate, S scale, Esc to finish. Hold Ctrl or ⌘ to snap.') +
  H.sl(k + '.x', 'Left / right', -4, 4, .01) + H.sl(k + '.y', 'Down / up', -3, 3, .01) + H.sl(k + '.z', 'Back / forward', -3, 3, .01) +
  H.sl(k + '.s', 'Size', .05, 4, .01, 'x') + H.sl(k + '.ry', 'Turn', -180, 180, 1, 'deg') + H.sl(k + '.rx', 'Tilt', -180, 180, 1, 'deg') + H.sl(k + '.rz', 'Roll', -180, 180, 1, 'deg') +
  `<div class="l3row"><button type="button" class="l3btn sm ghost" data-act="resetPlace">${esc(T('Reset position'))}</button></div>`;
const MODEL_MATS = () => [['own', 'Own look'], ['logo', 'Same as logo'], ...MATS.filter(m => m.id !== 'original').map(m => [m.id, m.n])];
const modelSummary = it => `${T((SEG_ANIMS.find(a => a[0] === it.anim) || SEG_ANIMS[0])[1])} · ${T((MODEL_MATS().find(m => m[0] === it.mat) || ['', 'Own look'])[1])}`;
const LIB_IDS = LIB_GROUPS.flatMap(g => g[1]), libPos = id => { const i = LIB_IDS.indexOf(id), rows = Math.ceil(LIB_IDS.length / 4); return `${(i % 4) * 100 / 3}% ${rows > 1 ? Math.floor(i / 4) * 100 / (rows - 1) : 0}%`; };
/* settings that only the library models have */
function libUI(u, it, k, inner = false) {
  const m = LIB[u.rec.lib], o = m.o || [];
  const P = m.pics || {}, one = ([q, l, o]) => { const L = typeof o === 'function' ? o() : o; return H.sub(l) + (q === 'gel' ? H.pics(k + '.gel', L, 'gel') : P[q] ? H.pics(k + '.' + q, L, 'hd', P[q]) : H.chips(k + '.' + q, L)); };
  return (inner ? '' : H.sub('Look') + H.note(m.d) + (u.rec.lib === 'hand' ? H.sub('Style') + H.pics(k + '.style', HAND_LIST, 'hd', 'hand:') : '')) + (m.kinds ? H.sub(u.rec.lib === 'hand' ? 'Skin' : 'Type') + H.pics(k + '.kind', m.kinds, 'hd', 'mk:' + u.rec.lib + ':') : '') + (m.opts || []).map(one).join('') + (m.togs || []).map(([q, l]) => H.tg(k + '.' + q, l)).join('') + (m.touch ? H.tg(k + '.touch', 'Real contact: it stops where it touches the letters') : '') + (o.includes('text') || m.text ? `<label class="l3txt"><span>${esc(T('Name on it'))}</span><input type="text" maxlength="24" data-set="${k}.text" value="${esc(it.text || '')}"></label>` : '') +
    `<div class="l3row">${m.c1 ? H.col(k + '.c1') : ''}${m.c2 ? H.col(k + '.c2') : ''}</div>` + (o.includes('glow') ? H.sl(k + '.glow', 'Light and glow', 0, 2, .01, 'pct') : '') + H.sl(k + '.rim', 'Edge light', 0, 3, .01, 'pct') + (o.includes('spin') ? H.sl(k + '.speed2', m.sp || 'Its own motion', 0, 3, .05, 'x') : '') + (m.hits ? H.sl(k + '.react', 'The logo reacts to it', 0, 2, .01, 'pct') : '');
}
function modelsPane(title = '3D models') {
  const list = MSEGS.filter(u => S.models[u.id]);
  let h = H.card(title, H.note('Add a 3D model next to your logo: a GLB file works best (glTF, OBJ and STL work too). It gets the same motions and materials as the logo parts, and you can move, turn and size it on the stage.') +
    (list.length ? `<div class="l3parts">${list.map(u => { const it = S.models[u.id]; return `<button type="button" data-model="${u.id}" class="${MSEL === u.id ? 'on' : ''}">${u.thumb ? `<img alt="" src="${u.thumb}">` : '<span class="l3cube"></span>'}<b>${esc(it.name)}</b><small>${esc(modelSummary(it))}</small></button>`; }).join('')}</div>` : '') +
    `<div class="l3row"><label class="l3btn sm" for="l3Model">${esc(T('Add 3D model'))}</label></div>`);
  const u = list.find(x => x.id === MSEL);
  if (u) {
    const it = S.models[u.id], k = 'models.' + u.id, an = SEG_ANIMS.find(a => a[0] === it.anim) || SEG_ANIMS[0];
    h += H.card(`${T('Model')}: ${it.name}`,
      (u.lib ? libUI(u, it, k) : '') + placeUI(k) + H.sl(k + '.dist', 'Distance from the logo', .3, 2.5, .01, 'pct', 1) +
      H.sub('Motion') + H.chips(k + '.anim', SEG_ANIMS.filter(a => a[0] !== 'flow').map(a => [a[0], a[1]])) + H.desc(an[1], an[2]) +
      (it.anim !== 'none' ? (it.anim !== 'spin' && it.anim !== 'roll' ? H.sl(k + '.amt', 'Amount', 0, 2, .01, 'pct') : '') + H.sub('Speed') + H.seg(k + '.speed', [[.5, 'Slow'], [1, 'Normal'], [2, 'Fast'], [3, 'Faster']]) + H.sl(k + '.offset', 'Timing', 0, 1, .01, 'pct') : '') +
      H.tg(k + '.follow', 'Moves with the logo\'s animation') +
      (it.follow !== false && lettersOn() ? H.tg(k + '.ride', 'Sits on its letter and moves with it') : '') +
      (u.clips.length ? H.sub('Its own animation') + H.tg(k + '.play', 'Play the animation inside the model') +
        (u.clips.length > 1 ? H.chips(k + '.clip', u.clips.map((c, i) => [i, c.name || `${T('Animation')} ${i + 1}`])).replace(/data-v="(\d+)"/g, 'data-v="$1" data-num="1"') : '') +
        H.seg(k + '.aspeed', [[.5, 'Slow'], [1, 'Normal'], [2, 'Fast']]) + H.note('It plays a whole number of times in each loop, so the video still loops cleanly.') : '') +
      H.sub('Material') + H.chips(k + '.mat', MODEL_MATS()) + (it.mat !== 'own' ? H.tg(k + '.keep', 'Keep the model\'s own colours and textures') : '') +
      H.tg(k + '.hide', 'Hide this model') +
      `<div class="l3row" style="margin-top:10px"><button type="button" class="l3btn sm" data-act="modelDup">${esc(T('Duplicate'))}</button><button type="button" class="l3btn sm ghost" data-act="modelDel">${esc(T('Remove'))}</button></div>`);
  }
  return h;
}

/* ---------------------------------------------------------------- fix parts by hand: a brush over the flat logo */
let OLD_PARTS = false;   /* the settings come from before whole letters: parts painted back then need the old outline size */
const PAINT = {on: false, lab: null, metas: null, cur: 1, brush: 10, undo: [], el: null, cv: null, last: null};
function openPaint() {
  if (!SEG.plab || !TRACE) return;
  PAINT.on = true; PAINT.lab = SEG.plab.slice(); PAINT.metas = SEG.parts.map(p => ({kind: p.kind, name: p.name})); PAINT.undo = [];
  PAINT.cur = clamp(SEG.sel + 1, 1, Math.max(1, PAINT.metas.length)); PAINT.brush = Math.max(4, Math.round(Math.max(SEG.W, SEG.H) / 40));
  const d = document.createElement('div'); d.className = 'l3paint'; d.innerHTML = `<canvas width="${SEG.W}" height="${SEG.H}"></canvas><div class="l3pbar"></div>`;
  UI.frame.appendChild(d); PAINT.el = d; PAINT.cv = d.querySelector('canvas');
  renderPaintBar(); drawPaint();
  const toLab = e => { const r = PAINT.cv.getBoundingClientRect(), k = Math.min(r.width / SEG.W, r.height / SEG.H), ox = (r.width - SEG.W * k) / 2, oy = (r.height - SEG.H * k) / 2; return [(e.clientX - r.left - ox) / k, (e.clientY - r.top - oy) / k]; };
  const dab = (x, y) => { const R = PAINT.brush, W = SEG.W, H = SEG.H; for (let yy = Math.max(0, Math.floor(y - R)); yy <= Math.min(H - 1, Math.ceil(y + R)); yy++) for (let xx = Math.max(0, Math.floor(x - R)); xx <= Math.min(W - 1, Math.ceil(x + R)); xx++) if ((xx - x) ** 2 + (yy - y) ** 2 <= R * R) PAINT.lab[yy * W + xx] = PAINT.cur; };
  const stroke = e => { const [x, y] = toLab(e), L = PAINT.last || [x, y], n = Math.max(1, Math.ceil(Math.hypot(x - L[0], y - L[1]) / Math.max(1, PAINT.brush / 2))); for (let i = 1; i <= n; i++) dab(L[0] + (x - L[0]) * i / n, L[1] + (y - L[1]) * i / n); PAINT.last = [x, y]; drawPaint(); };
  PAINT.cv.addEventListener('pointerdown', e => { e.stopPropagation(); PAINT.cv.setPointerCapture(e.pointerId); PAINT.undo.push(PAINT.lab.slice()); if (PAINT.undo.length > 20) PAINT.undo.shift(); PAINT.last = null; stroke(e); });
  PAINT.cv.addEventListener('pointermove', e => { if (PAINT.last) stroke(e); });
  const up = () => { PAINT.last = null; }; PAINT.cv.addEventListener('pointerup', up); PAINT.cv.addEventListener('pointercancel', up);
}
function renderPaintBar() {
  const bar = PAINT.el.querySelector('.l3pbar');
  bar.innerHTML = `<div class="l3chips">${PAINT.metas.map((m, i) => `<button type="button" data-pp="${i + 1}" class="${PAINT.cur === i + 1 ? 'on' : ''}"><i style="background:${SEG_COLS[i % SEG_COLS.length]}"></i>${esc(m.name)}</button>`).join('')}${PAINT.metas.length < SEG_MAX ? `<button type="button" data-pact="new">+ ${esc(T('New part'))}</button>` : ''}</div>
  <div class="l3row"><span style="font-size:13px;opacity:.75">${esc(T('Brush'))}</span><input type="range" min="2" max="${Math.round(Math.max(SEG.W, SEG.H) / 8)}" value="${PAINT.brush}" data-pact="brush" style="flex:1" aria-label="${esc(T('Brush size'))}">
  <button type="button" class="l3btn sm ghost" data-pact="undo">${esc(T('Undo'))}</button><button type="button" class="l3btn sm ghost" data-pact="cancel">${esc(T('Cancel'))}</button><button type="button" class="l3btn sm acc" data-pact="done">${esc(T('Done'))}</button></div>
  <p class="l3note">${esc(T('Choose a part, then paint over the areas that belong to it.'))}</p>`;
  bar.onclick = e => {
    const b = e.target.closest('button'); if (!b) return; e.stopPropagation();
    if (b.dataset.pp) { PAINT.cur = +b.dataset.pp; renderPaintBar(); }
    const a = b.dataset.pact;
    if (a === 'new') { PAINT.metas.push({kind: 'object', name: T('Part') + ' ' + (PAINT.metas.length + 1)}); PAINT.cur = PAINT.metas.length; renderPaintBar(); }
    else if (a === 'undo') { const u = PAINT.undo.pop(); if (u) { PAINT.lab = u; drawPaint(); } }
    else if (a === 'cancel') closePaint(false);
    else if (a === 'done') closePaint(true);
  };
  bar.oninput = e => { if (e.target.dataset.pact === 'brush') PAINT.brush = +e.target.value; };
  bar.onpointerdown = e => e.stopPropagation();
}
function drawPaint() {
  const {W, H, M, rgba} = SEG, x = PAINT.cv.getContext('2d'), id = x.createImageData(W, H), d = id.data;
  const cols = SEG_COLS.map(c => new THREE.Color(c));
  for (let i = 0; i < W * H; i++) {
    const o = i * 4, c = cols[(PAINT.lab[i] - 1 + SEG_COLS.length) % SEG_COLS.length];
    if (M[i]) { const a = rgba[o + 3] / 255; for (let k = 0; k < 3; k++) d[o + k] = (rgba[o + k] * a + 20 * (1 - a)) * .45 + [c.r, c.g, c.b][k] * 255 * .55; d[o + 3] = 255; }
    else { d[o] = 20 + c.r * 22; d[o + 1] = 20 + c.g * 22; d[o + 2] = 24 + c.b * 22; d[o + 3] = 255; }
  }
  x.putImageData(id, 0, 0);
}
function closePaint(apply) {
  if (PAINT.el) PAINT.el.remove(); PAINT.el = null; PAINT.on = false;
  if (!apply) return;
  finalizeParts(PAINT.lab, PAINT.metas);
  SEG.user = {lab: SEG.plab.slice(), parts: SEG.parts.map(p => ({kind: p.kind, name: p.name})), W: SEG.W, H: SEG.H, name: LOGO.name};
  IDB.set('parts', {lab: SEG.user.lab, parts: SEG.user.parts, W: SEG.W, H: SEG.H, name: LOGO.name});
  if (SEG.parts.length > 1) S.parts.on = true;
  schedule('geo', 0); renderPane(); saveLater(); toast(T('Parts updated'));
}

const MATS = [
  {id: 'original', g: 'Basics', n: 'Original', base: null, p: {rough: .5, metal: 0, shine: .35}, x: {}, orig: true},
  {id: 'default', g: 'Basics', n: 'Default', base: '#e8eaf2', p: {rough: .32, metal: 0, shine: .45}, x: {}},
  {id: 'plastic', g: 'Basics', n: 'Plastic', base: '#ff5a3c', p: {rough: .2, metal: 0, shine: .75}, x: {specularIntensity: 1}},
  {id: 'matte', g: 'Basics', n: 'Matte', base: '#8d8f98', p: {rough: .92, metal: 0, shine: 0}, x: {}},
  {id: 'rubber', g: 'Basics', n: 'Rubber', base: '#2a2b31', p: {rough: .72, metal: 0, shine: .15}, x: {sheen: .35, sheenRoughness: .6, sheenColor: '#777777'}},
  {id: 'clay', g: 'Basics', n: 'Clay', base: '#e08c6c', p: {rough: .96, metal: 0, shine: 0}, x: {sheen: .3, sheenRoughness: .8, sheenColor: '#ffd6c0'}},
  {id: 'ceramic', g: 'Basics', n: 'Ceramic', base: '#f4f1ea', p: {rough: .12, metal: 0, shine: .95}, x: {}},
  {id: 'lacquer', g: 'Basics', n: 'Lacquer', base: '#121216', p: {rough: .22, metal: 0, shine: 1}, x: {}},
  {id: 'velvet', g: 'Basics', n: 'Velvet', base: '#5b1aa0', p: {rough: 1, metal: 0, shine: 0}, x: {sheen: 1, sheenRoughness: .35, sheenColor: '#d7a8ff'}},
  {id: 'metal', g: 'Metals', n: 'Metal', base: '#9aa3b0', p: {rough: .36, metal: 1, shine: .5}, x: {}, side: true},
  {id: 'silver', g: 'Metals', n: 'Silver', base: '#eef0f4', p: {rough: .15, metal: 1, shine: .7}, x: {}, side: true},
  {id: 'gold', g: 'Metals', n: 'Gold', base: '#ffcb6b', p: {rough: .18, metal: 1, shine: .75}, x: {}, side: true},
  {id: 'chrome', g: 'Metals', n: 'Chrome', base: '#ffffff', p: {rough: .04, metal: 1, shine: .8}, x: {}, side: true},
  {id: 'liquid', g: 'Metals', n: 'Liquid Chrome', base: '#f3f5f8', p: {rough: .02, metal: 1, shine: 1}, x: {}, side: true},
  {id: 'blackchrome', g: 'Metals', n: 'Black Chrome', base: '#4a4c52', p: {rough: .05, metal: 1, shine: .9}, x: {}, side: true},
  {id: 'redchrome', g: 'Metals', n: 'Red Chrome', base: '#ff3b3b', p: {rough: .06, metal: 1, shine: .85}, x: {}, side: true},
  {id: 'purplechrome', g: 'Metals', n: 'Purple Chrome', base: '#b07cff', p: {rough: .06, metal: 1, shine: .85}, x: {}, side: true},
  {id: 'bluechrome', g: 'Metals', n: 'Blue Chrome', base: '#4f9dff', p: {rough: .06, metal: 1, shine: .85}, x: {}, side: true},
  {id: 'foil', g: 'Metals', n: 'Balloon Foil', base: '#dfe3ea', p: {rough: .22, metal: .9, shine: .6}, x: {}, side: true},
  {id: 'copper', g: 'Metals', n: 'Copper', base: '#f09a74', p: {rough: .25, metal: 1, shine: .6}, x: {}, side: true},
  {id: 'glass', g: 'Special', n: 'Glass', base: '#e9f5ff', p: {rough: .04, metal: 0, shine: .9}, x: {transmission: 1, thickness: .6, ior: 1.5, attenuationDistance: 1.5}, side: true},
  {id: 'iridescent', g: 'Special', n: 'Iridescent', base: '#dfe2ec', p: {rough: .08, metal: .85, shine: .9}, x: {iridescence: 1, iridescenceIOR: 1.7, iridescenceThicknessRange: [180, 820]}, side: true},
  {id: 'latex', g: 'Special', n: 'Latex', base: '#141417', p: {rough: .1, metal: 0, shine: 1}, x: {specularIntensity: 1}},
  {id: 'silk', g: 'Special', n: 'Silk', base: '#efd5e4', p: {rough: .45, metal: 0, shine: .3}, x: {sheen: 1, sheenRoughness: .25, sheenColor: '#ffffff', anisotropy: .8}},
  {id: 'wax', g: 'Special', n: 'Wax', base: '#f2dfb8', p: {rough: .5, metal: 0, shine: .35}, x: {transmission: .25, thickness: 1.2, ior: 1.45, attenuationDistance: .5, sheen: .3, sheenColor: '#fff2d6'}},
  {id: 'pearl', g: 'Special', n: 'Pearl', base: '#f5efe6', p: {rough: .22, metal: .1, shine: 1}, x: {iridescence: .65, iridescenceIOR: 1.5, iridescenceThicknessRange: [300, 600], sheen: .5, sheenColor: '#ffd9ef'}, side: true},
];
const matDef = id => MATS.find(m => m.id === id) || MATS[0];

/* ================================================================ procedural textures (tileable, no files) */
const PATS = [['none', 'None'], ['noise', 'Noise'], ['dots', 'Dots'], ['stripes', 'Stripes'], ['wood', 'Wood'], ['marble', 'Marble'], ['brick', 'Red Brick'], ['planks', 'Planks'],
  ['brushed', 'Brushed'], ['carbon', 'Carbon'], ['grid', 'Grid'], ['hexagon', 'Hexagon'], ['fabric', 'Fabric']];
const PAT_CACHE = {};
function tileNoise(N, cells, seed) {
  const r = rng(seed), g = new Float32Array(cells * cells); for (let i = 0; i < g.length; i++) g[i] = r();
  const out = new Float32Array(N * N);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const fx = x / N * cells, fy = y / N * cells, ix = Math.floor(fx), iy = Math.floor(fy), tx = fx - ix, ty = fy - iy;
    const sx = tx * tx * (3 - 2 * tx), sy = ty * ty * (3 - 2 * ty);
    const at = (i, j) => g[((j % cells) * cells) + (i % cells)];
    out[y * N + x] = lerp(lerp(at(ix, iy), at(ix + 1, iy), sx), lerp(at(ix, iy + 1), at(ix + 1, iy + 1), sx), sy);
  }
  return out;
}
function fbm(N, base, oct, seed) { const o = new Float32Array(N * N); let amp = .5, tot = 0; for (let k = 0; k < oct; k++) { const n = tileNoise(N, base << k, seed + k * 17); for (let i = 0; i < o.length; i++) o[i] += n[i] * amp; tot += amp; amp *= .5; } for (let i = 0; i < o.length; i++) o[i] /= tot; return o; }
function makePattern(id) {
  if (PAT_CACHE[id]) return PAT_CACHE[id];
  let W = 256, H = 256;
  if (id === 'hexagon') { W = 168; H = 194; }
  const col = canvas(W, H), hei = canvas(W, H), cd = col.getContext('2d').createImageData(W, H), hd = hei.getContext('2d').createImageData(W, H);
  const N = 256, n1 = fbm(N, 4, 4, 11), n2 = fbm(N, 8, 3, 29);
  const nz = (x, y, a = n1) => a[((y % N + N) % N) * N + ((x % N + N) % N)];
  const BR = id === 'brushed' ? tileNoise(N, 64, 7) : null;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    let h = .5, r = 128, g = 128, b = 128; const u = x / W, v = y / H;
    switch (id) {
      case 'noise': h = nz(x, y, n2); r = g = b = 60 + h * 170; break;
      case 'dots': { const cx = fract(u * 6) - .5, cy = fract(v * 6) - .5, d = Math.hypot(cx, cy); h = 1 - sstep(.22, .3, d); r = g = b = 30 + h * 215; break; }
      case 'stripes': { const s = fract((u + v) * 5); h = sstep(.3, .36, s) - sstep(.8, .86, s); r = g = b = 40 + h * 200; break; }
      case 'wood': { const w = fract(v * 7 + nz(x, y) * 1.6 + nz(x * 2, y, n2) * .2); h = Math.pow(Math.sin(w * Math.PI), .6); r = 120 + h * 80; g = 72 + h * 55; b = 38 + h * 30; break; }
      case 'marble': { const m = Math.abs(Math.sin((u * 2 + nz(x, y) * 3.2) * Math.PI * 2)); h = 1 - Math.pow(m, .25) * .9; r = 232 - (1 - h) * 70; g = 224 - (1 - h) * 70; b = 208 - (1 - h) * 64; h = .4 + h * .6; break; }
      case 'brick': {
        const rows = 8, rv = v * rows, row = Math.floor(rv), off = row % 2 ? .5 : 0, cu = u * 4 + off, bx = fract(cu), by = fract(rv);
        const mort = Math.min(bx, 1 - bx) * 4 / rows * 2 < .02 || Math.min(by, 1 - by) < .08;
        const id2 = (Math.floor(cu) * 7 + row * 13) % 10 / 10;
        h = mort ? .1 : .75 + nz(x, y, n2) * .25;
        if (mort) { r = 190; g = 184; b = 172; } else { r = 150 + id2 * 50 + nz(x, y, n2) * 30; g = 58 + id2 * 20; b = 44 + id2 * 14; }
        break;
      }
      case 'planks': {
        const cols = 4, cu = u * cols, ci = Math.floor(cu), bx = fract(cu), vv = fract(v + ci * .37), seam = Math.min(bx, 1 - bx) < .025 || vv < .012;
        const w = fract(vv * 5 + nz(x, y) * 1.2 + ci * .3); h = seam ? .05 : .55 + .45 * Math.pow(Math.sin(w * Math.PI), .7);
        const t = .8 + ci % 3 * .08; r = (110 + h * 70) * t; g = (70 + h * 45) * t; b = (40 + h * 25) * t; if (seam) { r = 40; g = 26; b = 18; }
        break;
      }
      case 'brushed': { const s = BR[((y * 3) % N) * N + (x >> 4) % N]; h = .35 + s * .5 + nz(x, y * 5, n2) * .15; r = g = b = 120 + h * 110; break; }
      case 'carbon': { const c = 16, cx = Math.floor(u * c), cy = Math.floor(v * c), fx = fract(u * c), fy = fract(v * c), horiz = ((cx + cy) >> 1) % 2 === 0; const s = horiz ? Math.sin(fy * Math.PI) : Math.sin(fx * Math.PI); h = .3 + s * .7; r = g = b = 18 + s * 52; break; }
      case 'grid': { const fx = fract(u * 8), fy = fract(v * 8), l = Math.min(Math.min(fx, 1 - fx), Math.min(fy, 1 - fy)); h = l < .05 ? 1 : .2; r = g = b = l < .05 ? 235 : 70; break; }
      case 'hexagon': {
        const s = 28, px = x, py = y, q = (2 / 3 * px) / s, rr = (-1 / 3 * px + Math.sqrt(3) / 3 * py) / s;
        let cx = q, cz = rr, cy = -q - rr, rx = Math.round(cx), ry = Math.round(cy), rz = Math.round(cz);
        const dx = Math.abs(rx - cx), dy = Math.abs(ry - cy), dz = Math.abs(rz - cz);
        if (dx > dy && dx > dz) rx = -ry - rz; else if (dy > dz) ry = -rx - rz; else rz = -rx - ry;
        const hx = s * 1.5 * rx, hy = s * Math.sqrt(3) * (rz + rx / 2), d = Math.hypot(px - hx, py - hy) / s;
        h = 1 - sstep(.72, .9, d); r = 40 + h * 150; g = 60 + h * 120; b = 50 + h * 70; break;
      }
      case 'fabric': { const fx = fract(u * 24), fy = fract(v * 24), over = (Math.floor(u * 24) + Math.floor(v * 24)) % 2 === 0; const s = over ? Math.sin(fx * Math.PI) : Math.sin(fy * Math.PI); h = .3 + s * .6 + nz(x * 3, y * 3, n2) * .1; r = 150 + s * 60; g = 140 + s * 55; b = 150 + s * 50; break; }
    }
    const i = (y * W + x) * 4; cd.data[i] = r; cd.data[i + 1] = g; cd.data[i + 2] = b; cd.data[i + 3] = 255;
    const hv = clamp(h, 0, 1) * 255; hd.data[i] = hd.data[i + 1] = hd.data[i + 2] = hv; hd.data[i + 3] = 255;
  }
  col.getContext('2d').putImageData(cd, 0, 0); hei.getContext('2d').putImageData(hd, 0, 0);
  return PAT_CACHE[id] = {col, hei, thumb: col.toDataURL('image/jpeg', .8)};
}

/* ================================================================ renderer, scene, post */
let R = null, SCENE, CAM, PIVOT, LOGO_GROUP, COILS, FLY_GROUP, PART_GROUP, SHADOW, REFL = null, KEY, RIM, FILL, SPOT, ENV_CACHE = {}, PMREM;
let COMPOSER, RPASS, TAP, BOKEH, BLOOM, OUTP, FINAL, PRES, ACC = [], ACCQ, BG_TEX = null, BG_IMG = null, BG_FILE = null;
let FACE_MAT = null, SIDE_MAT = null, BEVEL_MAT = null, LOGO_TEX = null, SIDE_TEX = null, FACE_NRM = null, FACE_TONE = null;
let CARVE_MAT = null;
const SIZE = {w: 2, h: 2, ss: 1};

const VS = 'varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}';
class TapPass extends Pass {
  constructor() { super(); this.needsSwap = false; this.rt = new THREE.WebGLRenderTarget(2, 2, {type: THREE.HalfFloatType}); this.q = new FullScreenQuad(new THREE.ShaderMaterial({uniforms: {t: {value: null}}, vertexShader: VS, fragmentShader: 'uniform sampler2D t;varying vec2 vUv;void main(){gl_FragColor=texture2D(t,vUv);}', depthTest: false, depthWrite: false})); }
  setSize(w, h) { this.rt.setSize(w, h); }
  render(r, wb, rb) { this.q.material.uniforms.t.value = rb.texture; r.setRenderTarget(this.rt); this.q.render(r); }
}
/* Final look pass, in display space: grading presets, contrast, saturation, tint, chromatic
   aberration, VHS, lens flare, vignette, grain, letterbox, and straight alpha for transparent video. */
const FinalShader = {
  uniforms: {tDiffuse: {value: null}, tAlpha: {value: null}, uUseAlpha: {value: 0}, uRes: {value: new THREE.Vector2(1, 1)}, uSeed: {value: 0}, uTime: {value: 0},
    uContrast: {value: 0}, uSat: {value: 0}, uTint: {value: new THREE.Color(1, 1, 1)}, uTintAmt: {value: 0}, uLift: {value: new THREE.Vector3()}, uGamma: {value: new THREE.Vector3(1, 1, 1)}, uGain: {value: new THREE.Vector3(1, 1, 1)},
    uMono: {value: 0}, uSplit: {value: 0}, uVig: {value: 0}, uGrain: {value: 0}, uCA: {value: 0}, uVHS: {value: 0}, uFlare: {value: 0}, uFlarePos: {value: new THREE.Vector2(.2, .8)}, uLetter: {value: 0}, uFade: {value: 0}, uFlicker: {value: 0}},
  vertexShader: VS,
  fragmentShader: `
uniform sampler2D tDiffuse,tAlpha;uniform float uUseAlpha,uSeed,uTime,uContrast,uSat,uTintAmt,uMono,uSplit,uVig,uGrain,uCA,uVHS,uFlare,uLetter,uFade,uFlicker;
uniform vec2 uRes,uFlarePos;uniform vec3 uTint,uLift,uGamma,uGain;varying vec2 vUv;
float h21(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float lum(vec3 c){return dot(c,vec3(.2126,.7152,.0722));}
void main(){
  vec2 uv=vUv;
  if(uVHS>0.){float line=floor(uv.y*uRes.y/2.);float j=(h21(vec2(line,uSeed))-.5)*.004*uVHS;float band=smoothstep(.0,.02,abs(fract(uv.y*.7-uTime*.37)-.5)-.47);uv.x+=j+(1.-band)*.012*uVHS;}
  vec2 d=uv-.5;float ca=uCA*.012+uVHS*.004;
  vec4 c=texture2D(tDiffuse,uv);
  if(ca>0.){c.r=texture2D(tDiffuse,uv+d*ca).r;c.b=texture2D(tDiffuse,uv-d*ca).b;}
  float a=c.a;
  if(uUseAlpha>.5){float a0=texture2D(tAlpha,uv).a;a=clamp(max(a0,max(c.r,max(c.g,c.b))*.9),0.,1.);a=max(0.,a-.01)*1.0101;}
  vec3 col=c.rgb;
  if(uUseAlpha>.5&&a>.001)col/=max(a,.001);
  /* lift / gamma / gain style grading */
  col=pow(max(col*uGain+uLift*(1.-col),0.),1./uGamma);
  float L=lum(col);
  col=mix(col,col*mix(vec3(.9,1.,1.12),vec3(1.12,1.,.86),smoothstep(.2,.8,L)),uSplit);
  col=(col-.5)*(1.+uContrast)+.5;
  L=lum(col);col=mix(vec3(L),col,1.+uSat);
  col=mix(col,vec3(lum(col)),uMono);
  col=mix(col,col*uTint*1.6,uTintAmt*.6);
  col=mix(col,col*.85+.08,uFade);
  if(uFlare>0.){vec2 asp=vec2(uRes.x/uRes.y,1.);vec2 p=(uv-uFlarePos)*asp;float g=exp(-dot(p,p)*14.)*.9+exp(-abs(p.y)*90.)*exp(-abs(p.x)*1.8)*.7;
    vec2 q=uv-.5;vec2 fp=uFlarePos-.5;float gh=0.;for(int i=1;i<4;i++){vec2 gp=-fp*float(i)*.55;float r=length((q-gp)*asp);gh+=smoothstep(.06+.02*float(i),.0,r)*.18;}
    col+=uFlare*(g*vec3(1.,.86,.7)+gh*vec3(.6,.8,1.));}
  if(uVHS>0.){col*=1.-uVHS*.14*(.5+.5*sin(uv.y*uRes.y*1.6));col+=(h21(uv*uRes+uSeed)-.5)*.1*uVHS;col.rb+=vec2(.02,.03)*uVHS;}
  float v=smoothstep(.85,.15,length(d*vec2(1.,1.1))*1.25);col*=mix(1.,v,uVig);
  col+=(h21(uv*uRes+uSeed*13.1)-.5)*uGrain*.35;
  col*=1.-uFlicker*.12*h21(vec2(uSeed,1.));
  if(uLetter>0.){float bar=uLetter*.11;if(uv.y<bar||uv.y>1.-bar){col=vec3(0.);a=uUseAlpha>.5?a:1.;}}
  if(uUseAlpha>.5)col*=smoothstep(0.,.03,a);
  gl_FragColor=vec4(clamp(col,0.,1.),uUseAlpha>.5?a:1.);
}`,
};

function initRenderer(cv) {
  try {
    R = new THREE.WebGLRenderer({canvas: cv, antialias: false, alpha: true, premultipliedAlpha: false, powerPreference: PHONE ? 'default' : 'high-performance'});
  } catch (e) { return false; }
  R.setPixelRatio(1);
  R.toneMapping = THREE.NeutralToneMapping;
  R.outputColorSpace = THREE.SRGBColorSpace;
  R.setClearColor(0x000000, 0);
  SCENE = new THREE.Scene();
  CAM = new THREE.PerspectiveCamera(32, 1, .05, 100);
  PIVOT = new THREE.Group(); SCENE.add(PIVOT);
  LOGO_GROUP = new THREE.Group(); PIVOT.add(LOGO_GROUP);
  COILS = new THREE.Group(); PIVOT.add(COILS);
  SELBOX = new THREE.Box3Helper(new THREE.Box3(), 0xff7461); SELBOX.visible = false; SCENE.add(SELBOX);
  FREE = new THREE.Group(); FREE.name = 'Models'; SCENE.add(FREE);
  FLY_GROUP = new THREE.Group(); SCENE.add(FLY_GROUP);
  PART_GROUP = new THREE.Group(); SCENE.add(PART_GROUP);
  KEY = new THREE.DirectionalLight(0xffffff, 2); KEY.position.set(3, 4, 5);
  RIM = new THREE.DirectionalLight(0xffffff, 1.2); RIM.position.set(-4, 2, -4);
  FILL = new THREE.HemisphereLight(0xffffff, 0x222228, .3);
  SPOT = new THREE.SpotLight(0xffffff, 0, 30, .42, .6, 1.2); SPOT.position.set(0, 6, 2.5); SPOT.target = PIVOT;
  SCENE.add(KEY, RIM, FILL, SPOT);
  /* soft contact shadow: a blurred radial blob that follows the object's footprint */
  const sc = canvas(256, 256), sx = sc.getContext('2d'), gr = sx.createRadialGradient(128, 128, 0, 128, 128, 128);
  gr.addColorStop(0, 'rgba(0,0,0,.85)'); gr.addColorStop(.45, 'rgba(0,0,0,.45)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); sx.fillStyle = gr; sx.fillRect(0, 0, 256, 256);
  const st = new THREE.CanvasTexture(sc);
  SHADOW = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({map: st, transparent: true, depthWrite: false, toneMapped: false}));
  SHADOW.rotation.x = -Math.PI / 2; SHADOW.renderOrder = 1; SCENE.add(SHADOW);
  PMREM = new THREE.PMREMGenerator(R);
  /* post-processing: multisampled HDR buffers */
  const rt = new THREE.WebGLRenderTarget(2, 2, {type: THREE.HalfFloatType, samples: R.capabilities.isWebGL2 && LITE < 2 ? 4 : 0});
  COMPOSER = new EffectComposer(R, rt); COMPOSER.renderToScreen = false; COMPOSER.setPixelRatio(1);
  if (LITE) { COMPOSER.renderTarget1.samples = 0; COMPOSER.renderTarget1.depthBuffer = false; }   /* only the picture itself needs smooth edges, not the filters after it */
  RPASS = new RenderPass(SCENE, CAM);
  TAP = new TapPass(); TAP.enabled = false;
  BOKEH = new BokehPass(SCENE, CAM, {focus: 5, aperture: .002, maxblur: .008}); BOKEH.enabled = false;
  BLOOM = new UnrealBloomPass(new THREE.Vector2(256, 256), .4, .45, .82);
  /* Only light brighter than white glows, with a soft start, and each pixel's share is limited: a mirror-smooth
     highlight can be hundreds of times brighter than white and would otherwise flood a detailed logo. */
  BLOOM.materialHighPassFilter.fragmentShader = `uniform sampler2D tDiffuse;uniform float luminosityThreshold;varying vec2 vUv;
void main(){vec3 c=max(texture2D(tDiffuse,vUv).rgb,0.);float v=max(c.r,max(c.g,c.b)),k=max(0.,v-luminosityThreshold);k=k/(1.+k*.62);gl_FragColor=vec4(c/max(v,1e-4)*k,1.);}`;
  /* "Keep the letters clear": the glow stays round the logo, and less of it lies on top of the logo itself */
  SAFE = {rt: new THREE.WebGLRenderTarget(2, 2, {type: THREE.UnsignedByteType, samples: LITE ? 0 : 4}), m: new THREE.MeshBasicMaterial({color: '#ffffff', side: THREE.DoubleSide}), u: {tMask: {value: null}, uSafe: {value: 0}}};
  const bm = BLOOM.blendMaterial; bm.uniforms.tMask = SAFE.u.tMask; bm.uniforms.uSafe = SAFE.u.uSafe;
  bm.fragmentShader = 'uniform float opacity,uSafe;uniform sampler2D tDiffuse,tMask;varying vec2 vUv;void main(){vec4 t=texture2D(tDiffuse,vUv);float k=1.;if(uSafe>0.)k=1.-uSafe*.92*texture2D(tMask,vUv).r;gl_FragColor=opacity*k*t;}'; bm.needsUpdate = true;
  const br = BLOOM.render.bind(BLOOM); BLOOM.render = (r, ...a) => { SAFE.u.uSafe.value = S.fx.bloomSafe * (RV ? clamp(RV.x * 3 - 2, 0, 1) : 1); if (SAFE.u.uSafe.value > .004) glowMask(r); br(r, ...a); };
  OUTP = new OutputPass();
  FINAL = new ShaderPass(FinalShader);
  [RPASS, TAP, BOKEH, BLOOM, OUTP, FINAL].forEach(p => COMPOSER.addPass(p));
  PRES = new FullScreenQuad(new THREE.ShaderMaterial({uniforms: {t: {value: null}}, vertexShader: VS, fragmentShader: 'uniform sampler2D t;varying vec2 vUv;void main(){gl_FragColor=texture2D(t,vUv);}', depthTest: false, depthWrite: false}));
  ACCQ = new FullScreenQuad(new THREE.ShaderMaterial({uniforms: {a: {value: null}, b: {value: null}, w: {value: 1}}, vertexShader: VS, fragmentShader: 'uniform sampler2D a,b;uniform float w;varying vec2 vUv;void main(){gl_FragColor=mix(texture2D(a,vUv),texture2D(b,vUv),w);}', depthTest: false, depthWrite: false}));
  ACC = [0, 1].map(() => new THREE.WebGLRenderTarget(2, 2, {type: THREE.HalfFloatType}));
  return true;
}

let SAFE = null;
/* the outline of the logo in white, drawn small */
function glowMask(r) {
  const w = Math.max(2, SIZE.w | 0), h = Math.max(2, SIZE.h | 0); if (SAFE.rt.width !== w || SAFE.rt.height !== h) SAFE.rt.setSize(w, h);
  const bg = SCENE.background, ov = SCENE.overrideMaterial, m = CAM.layers.mask, c = new THREE.Color(), a = r.getClearAlpha(), fog = SCENE.fog, su = r.shadowMap.autoUpdate; r.getClearColor(c);
  for (const s of SEGS) s.group.traverse(o => o.layers.enable(9));
  SCENE.background = null; SCENE.fog = null; SCENE.overrideMaterial = SAFE.m; CAM.layers.set(9); r.shadowMap.autoUpdate = false; r.setRenderTarget(SAFE.rt); r.setClearColor(0, 0); r.clear(); r.render(SCENE, CAM);
  CAM.layers.mask = m; SCENE.background = bg; SCENE.overrideMaterial = ov; SCENE.fog = fog; r.shadowMap.autoUpdate = su; r.setClearColor(c, a); SAFE.u.tMask.value = SAFE.rt.texture;
}
/* Set the output size. `ss` renders the scene larger and filters it down (supersampling). */
function setRenderSize(w, h, ss = 1) {
  SIZE.w = w; SIZE.h = h; SIZE.ss = ss;
  R.setSize(w, h, false);
  const iw = Math.round(w * ss), ih = Math.round(h * ss);
  if (LITE) { const n = LITE > 1 || iw * ih > 2.4e6 ? 0 : 4, t = COMPOSER.renderTarget2; if (t.samples !== n) { t.samples = n; t.dispose(); } }
  COMPOSER.setSize(iw, ih);
  ACC.forEach(t => t.setSize(iw, ih));
  BLOOM.resolution.set(iw, ih);
  FINAL.uniforms.uRes.value.set(iw, ih);
  CAM.aspect = w / h; CAM.updateProjectionMatrix();
  if (REFL) { const q = ss > 1 ? .75 : .5; REFL.getRenderTarget().setSize(Math.round(iw * q), Math.round(ih * q)); }
}

/* ================================================================ environments and lighting */
const LIGHTS = [['chrome', 'Chrome Studio'], ['studio', 'Studio'], ['dramatic', 'Dramatic'], ['sunset', 'Sunset'], ['neon', 'Neon'], ['moon', 'Moonlight'], ['spot', 'Spotlight'], ['party', 'Pastel Party'], ['stage', 'LED Stage'], ['spooky', 'Spooky'], ['garden', 'Golden Hour'], ['jewel', 'Cut Metal']];
/* Each light set is a small studio: a sky gradient with a bright horizon band (the classic chrome
   line) and softboxes [x, y, z, width, height, colour, intensity, kind] with soft falloff, so
   chrome and glass show smooth gradients instead of flat white blocks. kind: 0 round, 1 strip,
   2 large front panel (bright above, dark below) that keeps metal faces readable from the front. */
const LIGHT_DEF = {
  /* for the Carved shape: every direction a face can lean to has its own tone, so all facets read, and none goes black */
  jewel: {sky: ['#aab3c6', '#30343f', '#15171d'], hz: ['#ffffff', 1.2], panels: [[0, 6, 1.5, 10, 2.6, '#ffffff', 2.4, 1], [-5, 1.2, 2.6, 2.2, 7, '#ffffff', 2.7, 1], [5.2, .6, 2.2, .8, 7, '#cfdcff', 1.6, 1], [2.6, -4.6, 2.5, 6, 1.1, '#9fb4e6', .8, 1], [-3.5, 4.2, 4.5, 2.2, 2.2, '#ffffff', 2.2, 0], [0, .8, 8, 15, 10, '#eef2ff', .5, 2], [3.4, 3, -5, .8, 7, '#ffffff', 2, 1]],
    key: ['#ffffff', 2], rim: ['#dfe8ff', 2.4], fill: ['#ffffff', '#1a1c24', .12], spot: 0},
  /* black room with thin bright strips: the high-contrast bands that make chrome look like real chrome */
  chrome: {sky: ['#0c0d10', '#020203', '#000000'], hz: ['#ffffff', 1.5], panels: [[0, 6.5, .5, 9, .9, '#ffffff', 3.3, 1], [-4.2, 1.4, 3.2, .7, 8, '#ffffff', 3.58, 1], [4.6, 1.6, 2.4, .6, 8, '#ffffff', 2.75, 1],
    [0, -1.8, 5.5, 8, .5, '#ffffff', 1.93, 1], [-3.2, 2.5, -5, .8, 7, '#ffffff', 2.48, 1], [3.4, 3, -5, .8, 7, '#ffffff', 2.2, 1], [1.6, 3.2, 6, 1.8, 1.8, '#ffffff', 1.65, 0], [-6, 4, -1, 2.4, 2.4, '#dfe6ff', 1.21, 0], [0, .9, 8, 15, 9, '#f4f6ff', .85, 2]],
    key: ['#ffffff', 2.2], rim: ['#ffffff', 2.8], fill: ['#ffffff', '#000000', .04], spot: 0},
  studio: {sky: ['#3b3e46', '#17181c', '#0b0b0d'], hz: ['#b9c0cc', .9], panels: [[0, 5, .5, 6, 3, '#ffffff', 2.6, 0], [-5, 1.2, 2, 1.4, 5, '#ffffff', 2.4, 1], [5, 1, 1, 1.4, 5, '#ffffff', 1.8, 1], [0, .6, 6, 6, 1.8, '#ffffff', .9, 0], [-2, 2, -6, 6, 2.5, '#cfd8ff', 1.1, 0], [0, 1.6, 8, 16, 13, '#ffffff', 1, 2]],
    key: ['#ffffff', 1.8], rim: ['#ffffff', 1.2], fill: ['#ffffff', '#202028', .3], spot: 0},
  dramatic: {sky: ['#15161b', '#08080a', '#030304'], hz: ['#6d7484', .5], panels: [[-5, 2.5, 2, 1.8, 6, '#ffffff', 4.5, 1], [5, 2, -3, .7, 6, '#9fc0ff', 3, 1], [0, 6, 0, 2.5, 2.5, '#ffffff', 1.2, 0], [0, .9, 8, 15, 9, '#fff4e6', .7, 2]],
    key: ['#ffffff', 2.6], rim: ['#a8c4ff', 2], fill: ['#ffffff', '#000000', .06], spot: 0},
  sunset: {sky: ['#ff9d5c', '#7a3158', '#1c1026'], hz: ['#ffd0a0', 1.1], panels: [[-4, 1, 4, 5, 2.4, '#ffb36b', 3.2, 0], [5, 3, -2, 3, 3, '#ff5fa2', 2.2, 0], [0, 6, 0, 6, 2.5, '#ffd9a8', 1, 0]],
    key: ['#ffb77a', 2.2], rim: ['#c35cff', 1.6], fill: ['#ffb38a', '#2a1838', .3], spot: 0},
  neon: {sky: ['#160c28', '#07060d', '#030306'], hz: ['#7a3cff', .7], panels: [[-5, 1.5, 2, 1.2, 6, '#ff2bd6', 4.5, 1], [5, 1.5, 2, 1.2, 6, '#22e5ff', 4.5, 1], [0, 6, -2, 5, 1.2, '#7a3cff', 2, 1], [0, .9, 8, 15, 9, '#b99cff', .5, 2]],
    key: ['#ff4fe0', 1.6], rim: ['#2be7ff', 2.2], fill: ['#7a3cff', '#000000', .18], spot: 0},
  moon: {sky: ['#2c3c60', '#101626', '#05070d'], hz: ['#8fa8d8', .6], panels: [[-3, 5, 3, 3, 3, '#cfe0ff', 3, 0], [4, 1, -4, 4, 2, '#4c6fb8', 1.2, 0], [0, .9, 8, 15, 9, '#c4d6ff', .4, 2]],
    key: ['#bcd2ff', 1.3], rim: ['#6f8fd8', 1.1], fill: ['#7d95c8', '#05070c', .22], spot: 0},
  /* pastel sets for the LED Visual scenes */
  party: {sky: ['#f1dcff', '#a786ff', '#4a2f96'], hz: ['#ffffff', 1], panels: [[0, 5.5, 1, 7, 1.2, '#ffffff', 2.6, 1], [-4.5, 1.5, 3, 1.2, 6, '#ffc2ef', 2.6, 1], [4.5, 1.5, 3, 1.2, 6, '#b8d8ff', 2.6, 1], [0, .5, 6, 6, 2, '#ffffff', 1, 0]],
    key: ['#fff0fb', 2], rim: ['#a9c8ff', 2.2], fill: ['#ffd9f4', '#4b2d7a', .55], spot: 0},
  stage: {sky: ['#ffe3f5', '#c9b8ff', '#6d66d6'], hz: ['#ffffff', 1.1], panels: [[0, 6, 1, 8, 1, '#ffffff', 3, 1], [-5, 1.5, 2.5, 1, 6, '#ff9fe0', 2.8, 1], [5, 1.5, 2.5, 1, 6, '#8fe6ff', 2.8, 1], [0, 0, 6.5, 7, 1.6, '#ffffff', 1.1, 0]],
    key: ['#ffffff', 2], rim: ['#ffc6ef', 2.2], fill: ['#eadcff', '#5b4fae', .5], spot: 0},
  spooky: {sky: ['#2b1656', '#120a26', '#04030a'], hz: ['#ff9a3c', .7], panels: [[0, 3.5, -6, 3, 3, '#ffa04a', 4, 0], [-5, 1.5, 2, .8, 6, '#9b6bff', 2.4, 1], [5, 1.5, 2, .8, 6, '#6b8bff', 2, 1], [0, 6, 2, 6, .8, '#ffffff', 1.2, 1], [0, .9, 8, 15, 9, '#d8c4ff', .45, 2]],
    key: ['#ffb46b', 1.6], rim: ['#9b6bff', 2.4], fill: ['#6a4bb0', '#05030a', .28], spot: 0},
  garden: {sky: ['#bfe6ff', '#ffe6b5', '#3f6b2a'], hz: ['#fff1cf', 1.2], panels: [[-4, 4, 3, 3, 3, '#fff0c8', 4, 0], [5, 1.5, 1, 1, 6, '#ffd6a0', 2.2, 1], [0, 6, -2, 7, 1, '#ffffff', 1.6, 1]],
    key: ['#fff1d0', 2.4], rim: ['#cfe8ff', 1.6], fill: ['#dff3ff', '#3b5a2a', .45], spot: 0},
  spot: {sky: ['#0b0b0e', '#050506', '#020203'], hz: ['#3a3a40', .3], panels: [[0, 7, 1, 1.8, 1.8, '#ffffff', 7, 0], [0, -1, 6, 6, 1, '#ffffff', .3, 1], [0, .9, 8, 15, 9, '#ffffff', .35, 2]],
    key: ['#ffffff', .4], rim: ['#ffffff', .7], fill: ['#ffffff', '#000000', .04], spot: 70},
};
const SOFT = [];
function softboxTex(kind) {
  if (SOFT[kind]) return SOFT[kind];
  const c = canvas(128, 128), x = c.getContext('2d');
  if (kind === 0) { const g = x.createRadialGradient(64, 64, 4, 64, 64, 64); g.addColorStop(0, '#fff'); g.addColorStop(.35, 'rgba(255,255,255,.85)'); g.addColorStop(.75, 'rgba(255,255,255,.25)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, 128, 128); }
  else if (kind === 2) { const g = x.createLinearGradient(0, 0, 0, 128); [[0, 0], [.12, .75], [.3, 1], [.52, .62], [.56, .16], [.8, .07], [1, 0]].forEach(([o, a]) => g.addColorStop(o, `rgba(255,255,255,${a})`)); x.fillStyle = g; x.fillRect(0, 0, 128, 128);
    x.globalCompositeOperation = 'destination-in'; const v = x.createLinearGradient(0, 0, 128, 0); v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(.25, '#000'); v.addColorStop(.75, '#000'); v.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = v; x.fillRect(0, 0, 128, 128); }
  else { const g = x.createLinearGradient(0, 0, 128, 0); g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(.3, 'rgba(255,255,255,.7)'); g.addColorStop(.5, '#fff'); g.addColorStop(.7, 'rgba(255,255,255,.7)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, 128, 128);
    x.globalCompositeOperation = 'destination-in'; const v = x.createLinearGradient(0, 0, 0, 128); v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(.15, '#000'); v.addColorStop(.85, '#000'); v.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = v; x.fillRect(0, 0, 128, 128); }
  return SOFT[kind] = new THREE.CanvasTexture(c);
}
function envFor(id) {
  if (ENV_CACHE[id]) return ENV_CACHE[id];
  const sc = envScene(id), t = PMREM.fromScene(sc, .008, .1, 100, {size: 512}).texture;
  disposeEnvScene(sc);
  return ENV_CACHE[id] = t;
}
function disposeEnvScene(sc) { sc.traverse(o => { o.geometry && o.geometry.dispose(); o.material && o.material.dispose(); }); }
function envScene(id) {
  const L = LIGHT_DEF[id] || LIGHT_DEF.studio, sc = new THREE.Scene();
  const sky = new THREE.Mesh(new THREE.SphereGeometry(20, 64, 32), new THREE.ShaderMaterial({side: THREE.BackSide, depthWrite: false,
    uniforms: {a: {value: new THREE.Color(L.sky[0])}, b: {value: new THREE.Color(L.sky[1])}, c: {value: new THREE.Color(L.sky[2])}, h: {value: new THREE.Color(L.hz[0]).multiplyScalar(L.hz[1])}},
    vertexShader: 'varying vec3 vP;void main(){vP=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: 'uniform vec3 a,b,c,h;varying vec3 vP;void main(){float y=vP.y;vec3 col=y>0.?mix(b,a,smoothstep(0.,.9,y)):mix(b,c,smoothstep(0.,-.5,y));col+=h*exp(-abs(y-.02)*28.);gl_FragColor=vec4(col,1.);}'}));
  sc.add(sky);
  for (const [x, y, z, w, h, col, k, kind] of L.panels) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({color: new THREE.Color(col).multiplyScalar(k), map: softboxTex(kind || 0), transparent: true, side: THREE.DoubleSide, depthWrite: false}));
    m.position.set(x, y, z); m.lookAt(0, 0, 0); sc.add(m);
  }
  return sc;
}
/* LED Visual: the reflections come from the real set around the logo (walls, props, glow),
   plus the chosen light set, so foil and chrome letters mirror the room they stand in. */
const LED = {sc: null, env: null, envKey: ''};
function ledEnvScene() {
  const sc = envScene(S.fx.light), g = LED.sc.group, hemi = new THREE.HemisphereLight('#ffffff', '#3a3550', 1.4);
  sc.add(g, hemi); LED.sc.update(0, S.led.motion);
  /* soft white studio strips between the logo and the camera: crisp highlights on foil and chrome */
  for (const [x, y, z, w, h, k, kind] of [[0, 1.3, 2.2, 3.2, .35, 2.6], [-1.7, .3, 1.8, .3, 2.4, 2], [1.8, .4, 1.6, .3, 2.4, 1.6], [0, -.9, 2.4, 2.6, .25, .9], [0, 1.2, 6.5, 14, 11, .6, 2]]) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({color: new THREE.Color(1, 1, 1).multiplyScalar(k), map: softboxTex(kind ?? 1), transparent: true, side: THREE.DoubleSide, depthWrite: false}));
    m.position.set(x, y, z); m.lookAt(0, 0, 0); sc.add(m);
  }
  return {sc, done() { sc.remove(g, hemi); SCENE.add(g); disposeEnvScene(sc); }};
}
function ledEnv() {
  const key = S.fx.light;
  if (LED.env && LED.envKey === key) return LED.env;
  if (LED.env) LED.env.dispose();
  const e = ledEnvScene();
  LED.env = PMREM.fromScene(e.sc, .012, .1, 100, {size: 512}).texture; LED.envKey = key;
  e.done();
  return LED.env;
}
function baseDistFor(aspect) {
  const F = FRAME.isEmpty() ? null : FRAME, ex = F ? Math.max(-F.min.x, F.max.x) : LOGO_DIM.w / 2, ey = F ? Math.max(lift() - F.min.y, F.max.y - lift()) : LOGO_DIM.h / 2, ez = F ? Math.max(-F.min.z, F.max.z) : LOGO_DIM.d / 2;
  const f = THREE.MathUtils.degToRad(32) / 2, hw = Math.max(ex * 1.08 + .1, AURA_EXT.x * 1.03), hh = Math.max(ey * 1.08 + .1, (AURA_EXT.y + (AURA_EXT.y ? Math.abs(lift()) : 0)) * 1.03);
  /* inside an LED set the logo stands a little further back, so the set shows around it */
  return Math.max(hh / Math.tan(f), hw / (Math.tan(f) * aspect)) * (S.led.id !== 'none' ? (aspect > 1.25 ? 1.38 : 1.2) : 1.14) + ez;
}
/* A scene brings its own light and hides the mirror floor. Off gives back what was there before,
   unless the light was changed by hand while the scene was on. */
const plainLight = s => s.mat.metal > .5 ? 'chrome' : 'studio';
function ledSwitch() {
  const L = S.led;
  if (L.id !== 'none') {
    if (!L.back) L.back = {light: LED.sc ? '' : S.fx.light, reflect: LED.sc ? false : S.bg.reflect};
    [L.c1, L.c2] = LED_COLS[L.id]; S.fx.light = L.back.set = LED_LIGHT[L.id]; S.bg.reflect = false;
  } else {
    const b = L.back || {}; if (!b.set || S.fx.light === b.set) S.fx.light = b.light || plainLight(S);
    if (b.reflect) S.bg.reflect = true; L.back = null;
  }
  schedule('bg', 0);
}
/* saved before Off gave the light back: the scene is gone but its light is still there */
function healLed(s, raw) {
  /* parts that were given their own shape, motion or place keep the letter finding they were made with */
  if (raw && raw.parts && !('cut' in raw.parts)) { const std = ['text', 'object', 'line'].map(segDefaults); s.parts.cut = Object.values(raw.parts.items || {}).some(it => it && !std.some(d => Object.keys(d).every(k => !(k in it) || it[k] === d[k]))) ? 1 : 2; OLD_PARTS = true; }
  if (raw && raw.led && !('back' in raw.led) && s.led.id === 'none' && s.led.c1 && Object.values(LED_LIGHT).includes(s.fx.light)) s.fx.light = plainLight(s);
  return s;
}
function buildLedScene() {
  if (LED.sc) { SCENE.remove(LED.sc.group); LED.sc.dispose(); LED.sc = null; }
  if (LED.env) { LED.env.dispose(); LED.env = null; LED.envKey = ''; }
  const L = S.led;
  if (L.id !== 'none' && LOGO_MESH) {
    const asp = S.ex.w / S.ex.h, cols = LED_COLS[L.id] || ['#ffffff', '#000000'];
    LED.sc = buildLed(L.id, {dist: baseDistFor(asp) / S.obj.zoom, tanH: Math.tan(THREE.MathUtils.degToRad(16)), aspect: asp, w: LOGO_DIM.w, h: LOGO_DIM.h, floorY: FLOOR.y,
      c1: L.c1 || cols[0], c2: L.c2 || cols[1], props: L.props, dots: L.dots, glow: L.glow, dur: S.ex.dur});
    SCENE.add(LED.sc.group);
  }
  applyLighting(); updateBackground();
}
function applyLighting() {
  const id = S.fx.light, L = LIGHT_DEF[id] || LIGHT_DEF.studio;
  SCENE.environment = LED.sc ? ledEnv() : envFor(id);
  KEY.color.set(L.key[0]); RIM.color.set(L.rim[0]); FILL.color.set(L.fill[0]); FILL.groundColor.set(L.fill[1]); lightLevels();
}
function lightLevels() { const L = LIGHT_DEF[S.fx.light] || LIGHT_DEF.studio, k = S.fx.lightAmt * LK[0]; SCENE.environmentIntensity = k; KEY.intensity = L.key[1] * k; RIM.intensity = L.rim[1] * S.fx.lightAmt * LK[1]; FILL.intensity = L.fill[2] * k; SPOT.intensity = L.spot * k; }

/* ================================================================ logo materials and textures */
const FMAPS = {};   /* the detailed texture, laid over the whole front: colour, roughness with metal, glow */
const tileOf = id => isNew(id) ? texture(id) : makePattern(id);
function patternTex(id, which, rep) {
  const p = tileOf(id), t = new THREE.CanvasTexture(which === 'col' ? p.col : which === 'hei' ? p.hei : p[which]);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rep, rep); t.anisotropy = 4; t.channel = 1;
  if (which === 'col' || which === 'glo') t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
/* how many tiles of a detailed texture fit across the logo. A long, low logo has small letters, so it gets more of them */
const texFit = () => clamp(Math.sqrt(LOGO.w / LOGO.h), 1, 2.2), texRep = () => S.tex.scale * 1.5 * (isNew(S.tex.id) ? texFit() : 1);
/* detailed textures go around the corner onto the walls at the same size as on the front (box mapping, like in Blender) */
function boxUV(g) {
  const key = TRACE.wd + '|' + TRACE.hd; if (g.userData.box === key) return; const p = g.attributes.position, ix = g.index, uv = new Float32Array(p.count * 2), A = new THREE.Vector3(), B = new THREE.Vector3(), C = new THREE.Vector3(), wd = TRACE.wd;
  const put = (i, nx, ny, nz) => { const x = p.getX(i) / wd + .5, y = (p.getY(i) + TRACE.hd / 2) / wd, z = p.getZ(i) / wd; nx = Math.abs(nx); ny = Math.abs(ny); nz = Math.abs(nz); if (nz > nx && nz > ny) { uv[i * 2] = x; uv[i * 2 + 1] = y; } else if (nx > ny) { uv[i * 2] = z; uv[i * 2 + 1] = y; } else { uv[i * 2] = x; uv[i * 2 + 1] = z; } };
  if (ix) { const n = g.attributes.normal; for (let i = 0; i < p.count; i++) put(i, n.getX(i), n.getY(i), n.getZ(i)); }
  else for (let i = 0; i < p.count; i += 3) { A.fromBufferAttribute(p, i); B.fromBufferAttribute(p, i + 1).sub(A); C.fromBufferAttribute(p, i + 2).sub(A); B.cross(C); for (let j = i; j < i + 3; j++) put(j, B.x, B.y, B.z); }
  g.setAttribute('uv2', new THREE.BufferAttribute(uv, 2)); g.userData.box = key;
}
const wallMap = (id, which) => { const t = patternTex(id, which, texRep()); t.channel = 2; return t; };
/* the bumps of a texture as a normal map tile, as strong as on the front */
function wallNormal(id) {
  const p = texture(id), N = 512, src = canvas(N, N), x = src.getContext('2d', {willReadFrequently: true}); let out = src; x.imageSmoothingQuality = 'high'; x.drawImage(p.nrm || p.hei, 0, 0, N, N);
  const t = S.tex, im = x.getImageData(0, 0, N, N), q = im.data;
  if (p.nrm) { const k = t.relief * 2.6; for (let i = 0; i < q.length; i += 4) { const Z = Math.max(.2, q[i + 2] / 127.5 - 1), X = (q[i] / 127.5 - 1) / Z * k, Y = (q[i + 1] / 127.5 - 1) / Z * k, n = 1 / Math.hypot(X, Y, 1); q[i] = 127.5 + 127.5 * X * n; q[i + 1] = 127.5 + 127.5 * Y * n; q[i + 2] = 127.5 + 127.5 * n; } }
  else {
    const H = new Float32Array(N * N), k = t.relief * (p.flat ? 9 : 14) * S.tex.scale * 1.5 * N / relief().w / 8 / 255, M = N - 1; for (let i = 0; i < N * N; i++) H[i] = q[i * 4];
    for (let y = 0; y < N; y++) for (let x2 = 0; x2 < N; x2++) {
      const l = x2 - 1 & M, R2 = x2 + 1 & M, u = (y - 1 & M) * N, b = (y + 1 & M) * N, m = y * N, sx = k * (H[u + R2] + 2 * H[m + R2] + H[b + R2] - H[u + l] - 2 * H[m + l] - H[b + l]), sy = k * (H[b + l] + 2 * H[b + x2] + H[b + R2] - H[u + l] - 2 * H[u + x2] - H[u + R2]), n = 1 / Math.hypot(sx, sy, 1), o = (m + x2) * 4;
      q[o] = 127.5 - 127.5 * sx * n; q[o + 1] = 127.5 + 127.5 * sy * n; q[o + 2] = 127.5 + 127.5 * n; q[o + 3] = 255;
    }
  }
  x.putImageData(im, 0, 0); const T2 = new THREE.CanvasTexture(out); T2.wrapS = T2.wrapT = THREE.RepeatWrapping; T2.repeat.set(texRep(), texRep()); T2.anisotropy = 8; T2.channel = 2; return T2;
}
function faceMaps() {
  if (FMAPS.done) return FMAPS; const p = texture(S.tex.id), t = S.tex, ar = LOGO.h / LOGO.w, w = Math.round(Math.min(PHONE ? 1024 : 2048, Math.sqrt((PHONE ? 8e5 : 2.4e6) / ar))), h = Math.max(8, Math.round(w * ar)), rep = texRep();
  const mk = (c, col) => { const q = new THREE.CanvasTexture(c); q.anisotropy = 8; if (col) q.colorSpace = THREE.SRGBColorSpace; return q; };
  if (t.asColor) {
    const c = canvas(w, h), x = c.getContext('2d'), top = lay(p.col, w, h, rep, t.turn), solid = S.obj.colorMode === 'solid';
    if (!solid && LOGO_TEX) { x.imageSmoothingQuality = 'high'; x.drawImage(LOGO_TEX.image, 0, 0, w, h); } else { x.fillStyle = solid ? S.obj.color : matDef(S.mat.id).base || '#ffffff'; x.fillRect(0, 0, w, h); }
    x.globalCompositeOperation = 'multiply'; x.drawImage(top, 0, 0); x.globalCompositeOperation = 'source-over'; x.globalAlpha = clamp(t.cover ?? 1, 0, 1); x.drawImage(top, 0, 0); if (t.edge > 0 && SEG.M) wornEdge(c, strokeMap(), t.edge); FMAPS.col = mk(c, true); if (p.lit) FMAPS.col.wrapS = FMAPS.col.wrapT = THREE.MirroredRepeatWrapping;
  }
  if (p.orm) FMAPS.orm = mk(lay(p.orm, w, h, rep, t.turn)); if (p.glo) FMAPS.glo = mk(lay(p.glo, w, h, rep, t.turn), true);
  FMAPS.done = true; return FMAPS;
}
/* how far every point is from the outline, and the value in the middle of a normal stroke */
function strokeMap() { const {W, H, M, dt} = SEG, v = []; for (let i = 0; i < W * H; i += 7) if (M[i]) v.push(dt[i]); v.sort((a, b) => a - b); return {v: dt, w: W, h: H, max: Math.max(2, v[Math.floor(v.length * .96)] || 2)}; }
/* a photo of metal holds its own reflections. They glide a little when the logo turns, as real ones do */
function litPhoto(P, ms) {
  P.emissiveMap = P.map; P.emissive.copy(P.color); P.emissiveIntensity = .95; P.metalness = Math.max(.55, Math.min(ms.metal, .85)); P.roughness = clamp(ms.rough, .16, .5); P.iridescence = P.iridescence || 0;
  P.onBeforeCompile = sh => { sh.fragmentShader = sh.fragmentShader.replace('#include <map_fragment>', '  vec3 glN = normalize( vNormal ), glV = normalize( vViewPosition ); vec2 glide = reflect( - glV, glN ).xy * vec2( -0.055, 0.055 );\n' + THREE.ShaderChunk.map_fragment.replace('vMapUv', 'vMapUv + glide')).replace('#include <emissivemap_fragment>', THREE.ShaderChunk.emissivemap_fragment.replace('vEmissiveMapUv', 'vEmissiveMapUv + glide')); };
}
/* gives a material the roughness, metal and glow of the chosen texture */
function dressMat(P, ms, maps, side) {
  const t = S.tex, p = texture(t.id);
  if (maps.orm) { P.roughnessMap = maps.orm; P.roughness = clamp(ms.rough * 2, .1, 1.7); if (t.asColor && (t.cover ?? 1) > .5 && p.metal) { P.metalnessMap = maps.orm; P.metalness = 1; } }
  if (maps.glo) { P.emissiveMap = maps.glo; P.emissive.set('#ffffff'); P.emissiveIntensity = p.led ? (side ? .8 : 1.15) : side ? 1.1 : 1.5; }
  if (t.asColor && (t.cover ?? 1) > .5 && matDef(ms.id).orig) { P.clearcoat *= .5; }
}
/* Fine surface detail of the front face as a normal map: the logo's own lines plus the chosen pattern.
   (A normal map looks the same at every video size, in the preview and in Blender; a bump map did not.) */
function faceNormalTex() {
  const det = S.obj.detail, tid = S.tex.id; if (!LOGO.tex || (det < .01 && tid === 'none')) return null;
  const RL = relief(), nw = isNew(tid) && texture(tid), up = nw && !PHONE && RL.h <= 1400 ? 2 : 1, w = RL.w * up, h = RL.h * up, c0 = canvas(w, h), x0 = c0.getContext('2d'), im = x0.createImageData(w, h), d = im.data, kd = det < .01 ? 0 : det * (S.obj.shape === 'round' ? 9 : 18) * up; let r = RL.r, pt = null, kp = 0, nx = null;
  if (up > 1) { r = new Float32Array(w * h); for (let y = 0; y < h; y++) { const v = clamp(y / up - .25, 0, RL.h - 1.001), b = v | 0, fv = v - b; for (let x = 0; x < w; x++) { const u = clamp(x / up - .25, 0, RL.w - 1.001), a = u | 0, fu = u - a, i = b * RL.w + a; r[y * w + x] = lerp(lerp(RL.r[i], RL.r[i + 1], fu), lerp(RL.r[i + RL.w] ?? RL.r[i], RL.r[i + RL.w + 1] ?? RL.r[i + 1], fu), fv); } } }
  if (nw && nw.nrm) {
    const q = lay(nw.nrm, w, h, texRep(), S.tex.turn, '#8080ff').getContext('2d').getImageData(0, 0, w, h).data, a = (S.tex.turn || 0) * Math.PI / 180, ca = Math.cos(a), sa = Math.sin(a), k = S.tex.relief * 2.6; nx = new Float32Array(w * h * 2);
    for (let i = 0; i < w * h; i++) { const X = q[i * 4] / 127.5 - 1, Y = 1 - q[i * 4 + 1] / 127.5, Z = Math.max(.2, q[i * 4 + 2] / 127.5 - 1); nx[i * 2] = -(X * ca - Y * sa) / Z * k; nx[i * 2 + 1] = -(X * sa + Y * ca) / Z * k; }
  } else if (nw) {
    const q = lay(nw.hei, w, h, texRep(), S.tex.turn).getContext('2d').getImageData(0, 0, w, h).data; pt = new Float32Array(w * h); for (let i = 0; i < w * h; i++) pt[i] = q[i * 4] / 255; if (nw.flat) pt = boxBlur(pt, w, h, 2); pt = boxBlur(pt, w, h, 1); kp = S.tex.relief * (nw.flat ? 9 : 14) * up / texFit();
  } else if (tid !== 'none') {
    const c = canvas(w, h), x = c.getContext('2d', {willReadFrequently: true}), p = makePattern(tid), pat = x.createPattern(p.hei, 'repeat'), rep = S.tex.scale * 1.5, sc = w / rep / p.hei.width;
    pat.setTransform(S.tex.turn ? new DOMMatrix().translate(w / 2, h / 2).rotate(S.tex.turn).translate(-w / 2, -h / 2).scale(sc) : new DOMMatrix([sc, 0, 0, sc, 0, 0])); x.fillStyle = pat; x.fillRect(0, 0, w, h);
    const q = x.getImageData(0, 0, w, h).data; pt = new Float32Array(w * h); for (let i = 0; i < w * h; i++) pt[i] = q[i * 4] / 255; pt = boxBlur(pt, w, h, 1); kp = S.tex.relief * 9;
  }
  const fl = new Uint16Array(w * h * 4), half = THREE.DataUtils.toHalfFloat, one = half(1);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = y * w + x, l = x ? i - 1 : i, R2 = x < w - 1 ? i + 1 : i, u = y ? i - w : i, b = y < h - 1 ? i + w : i;
    let sx = kd * (r[R2] - r[l]) / 2, sy = kd * (r[b] - r[u]) / 2; const m = 1 / (1 + Math.hypot(sx, sy) * 1.5); sx *= m; sy *= m;
    if (pt) { sx += kp * (pt[R2] - pt[l]) / 2; sy += kp * (pt[b] - pt[u]) / 2; }
    if (nx) { sx += nx[i * 2]; sy += nx[i * 2 + 1]; }
    const n = 1 / Math.sqrt(sx * sx + sy * sy + 1), o = i * 4;
    d[o] = 127.5 - 127.5 * sx * n; d[o + 1] = 127.5 + 127.5 * sy * n; d[o + 2] = 127.5 + 127.5 * n; d[o + 3] = 255;
    const f = ((h - 1 - y) * w + x) * 4; fl[f] = half(.5 - .5 * sx * n); fl[f + 1] = half(.5 + .5 * sy * n); fl[f + 2] = half(.5 + .5 * n); fl[f + 3] = one;
  }
  /* fine steps for the screen (256 steps show up as rings on polished metal), an ordinary picture for the 3D file */
  x0.putImageData(im, 0, 0); const t = new THREE.DataTexture(fl, w, h, THREE.RGBAFormat, THREE.HalfFloatType); t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 8; t.needsUpdate = true; t.userData.canvas = c0; return t;
}
/* Metal in one colour keeps the artwork readable: light parts of the logo stay bright metal, dark parts become dark metal. */
function faceToneTex() {
  if (!LOGO.tex) return null; const RL = relief(), span = RL.hi - RL.lo, two = S.obj.two, k = Math.min(1, S.obj.detail * (two ? 4 : 1.9)); if (span < .24 || k < .04) return null;
  /* with glowing sides, the darker parts of the artwork (borders, shadows, outlines) take the glow colour, so the lettering stands out in clean steel */
  const tc = new THREE.Color(S.obj.side), hs = {}; tc.getHSL(hs); tc.setHSL(hs.h, hs.s, Math.min(hs.l, .5) * .62); const T3 = two ? [tc.r, tc.g, tc.b].map(v => Math.pow(v, 1 / 2.2)) : [.22, .22, .22];
  const c = canvas(RL.w, RL.h), x = c.getContext('2d'), im = x.createImageData(RL.w, RL.h), d = im.data;
  for (let i = 0; i < RL.L.length; i++) { const q = two ? sstep(RL.lo + span * .22, RL.lo + span * .6, RL.L[i]) : sstep(RL.lo, RL.hi, RL.L[i]); for (let j = 0; j < 3; j++) d[i * 4 + j] = 255 * lerp(1, T3[j] + (1 - T3[j]) * q, k); d[i * 4 + 3] = 255; }
  x.putImageData(im, 0, 0); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}
function faceColorCanvas() {
  /* "Show pattern as colour": logo colours (or solid colour) multiplied with the pattern colours */
  const w = 1024, h = Math.max(8, Math.round(1024 * LOGO.h / LOGO.w)), c = canvas(w, h), x = c.getContext('2d');
  if (S.obj.colorMode !== 'solid' && LOGO_TEX) x.drawImage(LOGO_TEX.image, 0, 0, w, h); else { x.fillStyle = '#ffffff'; x.fillRect(0, 0, w, h); }
  const p = makePattern(S.tex.id), pat = x.createPattern(p.col, 'repeat'), rep = S.tex.scale * 1.5, sc = w / rep / p.col.width;
  pat.setTransform(S.tex.turn ? new DOMMatrix().translate(w / 2, h / 2).rotate(S.tex.turn).translate(-w / 2, -h / 2).scale(sc) : new DOMMatrix([sc, 0, 0, sc, 0, 0])); x.globalCompositeOperation = 'multiply'; x.fillStyle = pat; x.fillRect(0, 0, w, h); x.globalCompositeOperation = 'source-over';
  return c;
}
/* the physical look of a material (roughness, metal, clearcoat, glass…) without any colour maps */
function physMaterial(ms) {
  const m = matDef(ms.id), P = new THREE.MeshPhysicalMaterial();
  P.roughness = ms.rough; P.metalness = ms.metal;
  const sh = ms.shine;
  for (const [k, v] of Object.entries(m.x)) {
    if (k === 'sheenColor') P.sheenColor = new THREE.Color(v);
    else if (k === 'iridescenceThicknessRange') { P.iridescenceThicknessMinimum = v[0]; P.iridescenceThicknessMaximum = v[1]; }
    else P[k] = v;
  }
  P.clearcoat = m.p.metal > .5 ? sh * .5 : sh; P.clearcoatRoughness = .04 + (1 - sh) * .3;
  P.envMapIntensity = .75 + sh * .6;
  if (P.transmission > 0) { P.attenuationColor = new THREE.Color(m.base || '#ffffff'); }
  return P;
}
/* light inside the coloured sides: strongest behind the front edge, with soft pockets that travel along the walls */
let WALL_TEX = null;
function wallTex() {
  if (WALL_TEX) return WALL_TEX;
  const w = 512, h = 64, c = canvas(w, h), x = c.getContext('2d'), im = x.createImageData(w, h), d = im.data, bump = (u, c0, r) => { let a = Math.abs(u - c0); a = Math.min(a, 1 - a); return Math.exp(-(a * a) / (r * r)); };
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
    const u = i / w, v = 1 - j / (h - 1), k = .1 + .9 * bump(u, .22, .07) + .55 * bump(u, .58, .11) + .75 * bump(u, .86, .04);
    const a = 255 * clamp(k * (.25 + .75 * v * v) + .22 * sstep(.8, 1, v), 0, 1), o = (j * w + i) * 4; d[o] = d[o + 1] = d[o + 2] = a; d[o + 3] = 255;
  }
  x.putImageData(im, 0, 0); WALL_TEX = new THREE.CanvasTexture(c); WALL_TEX.wrapS = THREE.RepeatWrapping; WALL_TEX.channel = 1; WALL_TEX.anisotropy = 8; WALL_TEX.repeat.set(.9, 1);
  return WALL_TEX;
}
/* The dark reflection: a dark band that slides over the logo's own artwork when the logo turns, like a dark room in
   chrome. The bright rim stays. The mask holds how dark each place may get: 1 at the rim, low in the middle. */
let SWIPE_TEX = null;
function swipeTex() {
  if (SWIPE_TEX) return SWIPE_TEX;
  const w = Math.min(1280, LOGO.tex.width), h = Math.max(8, Math.round(w * LOGO.tex.height / LOGO.tex.width)), c = canvas(w, h), x = c.getContext('2d'); x.drawImage(LOGO.alpha || LOGO.tex, 0, 0, w, h);
  const D = x.getImageData(0, 0, w, h).data, M = new Uint8Array(w * h); for (let i = 0; i < M.length; i++) M[i] = D[i * 4 + 3] > 127 ? 1 : 0;
  const d = chamfer(M, w, h, true), K = 510 / h, X = [0, 4.5, 8.5, 11, 15, 20, 40], Y = [1, 1, .74, .52, .40, .32, .27]; let k = new Float32Array(w * h);
  for (let i = 0; i < k.length; i++) { const v = d[i] * K; let j = 0; while (j < 5 && v > X[j + 1]) j++; k[i] = Y[j] + (Y[j + 1] - Y[j]) * clamp((v - X[j]) / (X[j + 1] - X[j]), 0, 1); }
  /* two soft passes take the ridges out of the middle of the strokes */
  const r = Math.max(1, Math.round(2.2 / K)), blur = (a, st, n, m) => { const o = new Float32Array(a.length); for (let q = 0; q < m; q++) { const b = st === 1 ? q * w : q; let sum = 0; for (let i = -r; i <= r; i++) sum += a[b + clamp(i, 0, n - 1) * st]; for (let i = 0; i < n; i++) { o[b + i * st] = sum / (2 * r + 1); sum += a[b + Math.min(n - 1, i + r + 1) * st] - a[b + Math.max(0, i - r) * st]; } } return o; };
  for (let n = 0; n < 2; n++) k = blur(blur(k, 1, w, h), w, h, w);
  const B = new Uint8Array(w * h * 4); for (let y = 0; y < h; y++) for (let q = 0; q < w; q++) { const o = ((h - 1 - y) * w + q) * 4; B[o] = B[o + 1] = B[o + 2] = Math.round(k[y * w + q] * 255); B[o + 3] = 255; }
  const t = new THREE.DataTexture(B, w, h); t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 8; t.needsUpdate = true; return SWIPE_TEX = t;
}
/* a gradient or a picture of the user in place of the logo's own colours. It fills the same texture, so sides, parts, effects and the Blender file follow */
const SKIN = {img: null, name: '', n: 0}, ART = {key: 'own', n: 0, src: null, tr: null, trn: 0};
const painted = () => S.obj.colorMode === 'gradient' || (S.obj.colorMode === 'image' && !!SKIN.img);
const artTone = () => { if (!LOGO.tex) return null; const q = relief(); return q.hi - q.lo > .2 ? q : null; };
function artKey() {
  if (!painted() || !TRACE || !LOGO.tex) return 'own'; if (ART.src !== LOGO.tex || ART.tr !== TRACE) { ART.src = LOGO.tex; ART.tr = TRACE; ART.trn++; }
  return JSON.stringify([S.obj.colorMode, S.paint, ART.trn, S.obj.colorMode === 'image' ? SKIN.n : 0, S.paint.each ? [S.parts.join, SEG.userL ? SEG.userL.lab.length + ':' + SEG.userL.still : 0, S.parts.split] : 0]);
}
/* which letter every pixel belongs to, as a small map of numbers */
function letterMap() {
  const {W, H, M, plab} = SEG, lab = new Uint8Array(W * H), old = SEG.llab, still = [], hand = handLetters(), U = hand && !S.parts.join ? hand.map(g => ({letter: g.id, lab: SEG.llab, still: g.still})) : letterUnits().map(u => ({...u, still: !u.gn}));
  U.slice(0, 250).forEach((u, j) => { const n = j + 1; if (u.still) still.push(n); for (let i = 0; i < W * H; i++) if (M[i] && (u.letter ? u.lab[i] === u.letter : u.k < 0 || plab[i] === u.k + 1)) lab[i] = n; });
  SEG.llab = old; return {lab, still};
}
function paintedCanvas() {
  const {W, H, M, dt} = SEG, ar = LOGO.h / LOGO.w, lim = PHONE ? 7e5 : 1.9e6, w = Math.round(Math.min(PHONE ? 1024 : 1800, Math.sqrt(lim / ar))), h = Math.max(8, Math.round(w * ar)), P = S.paint, pic = S.obj.colorMode === 'image';
  let units = null, edge = null;
  if (P.each) { const lab = spread(letterMap().lab, M, W, H, Math.ceil(W / 60)), boxes = new Map(); for (let i = 0; i < W * H; i++) { const a = lab[i]; if (!a || !M[i]) continue; const x = i % W, y = (i / W) | 0, b = boxes.get(a); if (!b) boxes.set(a, [x, y, x, y]); else { if (x < b[0]) b[0] = x; if (x > b[2]) b[2] = x; if (y > b[3]) b[3] = y; } } units = {lab, w: W, h: H, boxes}; }
  if (!pic && P.type === 'edge') edge = strokeMap();
  return paintArt({P, w, h, dt: edge, tone: artTone(), units, img: pic ? SKIN.img : null});
}
async function setSkin(f) {
  const im = await createImageBitmap(f), c = toCanvas(im, PHONE ? 1024 : 1600); if (!c.width || !c.height) throw new Error('empty picture');
  SKIN.img = c; SKIN.name = f.name || 'picture'; SKIN.n++;
}
/* texture files of the user: one picture, or the colour, normal, roughness, metal and height files of a texture pack */
async function setOwnTexture(files) {
  const imgs = []; for (const f of files.slice(0, 8)) imgs.push({name: f.name || 'texture', img: await createImageBitmap(f)});
  if (!buildOwn(imgs, S.tex.mirror, PHONE ? 512 : 1024)) throw new Error(T('No picture found in these files.')); OWN.files = files.slice(0, 8);
}
const swipeOn = () => S.obj.colorMode !== 'solid' && !!LOGO_TEX && (S.mat.swipe || 0) > .01;
/* Exactly like the picture: no light, no gloss, and the film curve at the end of the render is undone beforehand, so every colour comes out as it is in the file.
   Only shadows of other objects still fall on it. */
/* the film curve of this mode: the same dark end as the normal one, straight up to 90 %, and only what is brighter than a picture can be is rolled off to white */
THREE.ShaderChunk.tonemapping_pars_fragment = THREE.ShaderChunk.tonemapping_pars_fragment.replace(/vec3 CustomToneMapping\([^}]*}/, `vec3 CustomToneMapping( vec3 color ) {
  color *= toneMappingExposure; float x = min( color.r, min( color.g, color.b ) ); color -= x < 0.08 ? x - 6.25 * x * x : 0.04;
  float P = max( color.r, max( color.g, color.b ) ); if ( P < 0.9 ) return color;
  float n = 1.0 - 0.01 / ( P - 0.8 ); color *= n / P; float over = max( 0.0, P - 1.25 );
  return mix( color, vec3( n ), 1.0 - 1.0 / ( 0.15 * over + 1.0 ) ); }`);
const exactOn = () => S.obj.colorMode !== 'solid' && !painted() && !!LOGO_TEX && !!S.mat.exact && !!matDef(S.mat.id).orig;
function artShader(P) {
  const sw = swipeOn(), ex = exactOn();
  if (ex) { P.color.set('#000000'); P.metalness = 0; P.roughness = 1; P.specularIntensity = 0; P.clearcoat = 0; P.iridescence = 0; P.sheen = 0; P.normalMap = null; P.emissiveIntensity = 1; }
  else P.emissiveIntensity *= .76;
  P.onBeforeCompile = sh => {
    if (sw) { sh.uniforms.tSwipe = {value: swipeTex()}; sh.uniforms.uSwipe = {value: clamp(S.mat.swipe, 0, 1)}; }
    sh.fragmentShader = sh.fragmentShader.replace('#include <map_pars_fragment>', `#include <map_pars_fragment>
${sw ? `uniform sampler2D tSwipe; uniform float uSwipe;
vec3 swipeAt( vec2 q, vec3 n ) { float s = q.x * 2.0 - 1.0 + 0.34 * ( q.y - 0.55 ) - 1.75 * n.x - 0.6 * n.y, d = abs( fract( ( s - 0.09 ) / 1.55 + 0.5 ) - 0.5 ) * 1.55, b = ( 1.0 - smoothstep( 0.10, 0.22, d ) ) * uSwipe, g = exp( - pow( ( d - 0.29 ) / 0.055, 2.0 ) ) * uSwipe;
  /* the mask counts in display brightness, the colours here are linear light */
  return texture2D( map, q ).rgb * pow( mix( 1.0, texture2D( tSwipe, q ).r, b ), 2.2 ) * ( 1.0 + 0.10 * g ); }` : 'vec3 swipeAt( vec2 q, vec3 n ) { return texture2D( map, q ).rgb; }'}
vec3 unTone( vec3 c ) { c = min( c, vec3( 0.975 ) ); float P = max( c.r, max( c.g, c.b ) );
  if ( P > 0.9 ) c *= ( 0.01 / ( 1.0 - P ) + 0.8 ) / P;
  float m = min( c.r, min( c.g, c.b ) ); return c + ( m < 0.04 ? sqrt( max( m, 0.0 ) / 6.25 ) - m : 0.04 ); }`)
      .replace('#include <map_fragment>', 'vec3 swC = swipeAt( vMapUv, normalize( vNormal ) ); diffuseColor.rgb *= swC;')
      .replace('#include <emissivemap_fragment>', ex ? 'vec2 swS = shRead( vViewPosition.z ); totalEmissiveRadiance = unTone( swC * mix( 1.0, swS.x * swS.y, 0.75 ) );' : 'totalEmissiveRadiance *= swC;');
  };
  P.customProgramCacheKey = () => 'art' + (sw ? 1 : 0) + (ex ? 1 : 0);
}
function makeMaterial(kind, ms = S.mat) {
  const P = baseMaterial(kind, ms), film = ms.film || 0, glow = ms.glow || 0;
  if (film > .01 && kind !== 'bevel') { if (!(P.iridescence > film)) P.iridescence = film; if (!matDef(ms.id).x.iridescence) { P.iridescenceIOR = 1.75; P.iridescenceThicknessMinimum = 160; P.iridescenceThicknessMaximum = 560; } }
  if (glow > .01 && kind !== 'bevel' && !(S.obj.two && kind === 'side')) { if (!P.emissiveMap) { if (P.map) { P.emissiveMap = P.map; P.emissive.set('#ffffff'); } else P.emissive.copy(P.color); P.emissiveIntensity = 0; } P.emissiveIntensity += glow * 1.5; }
  return P;
}
function baseMaterial(kind, ms) {
  const fine = isNew(S.tex.id) && texture(S.tex.id), skinned = fine && S.tex.asColor && (S.tex.cover ?? 1) > 0;   /* a detailed texture that brings its own colour */
  if (S.obj.two && kind === 'side') {
    const c = new THREE.Color(S.obj.side), P = new THREE.MeshPhysicalMaterial({color: c, metalness: 1, roughness: swipeOn() ? .34 : .14, clearcoat: swipeOn() ? 0 : .6, clearcoatRoughness: .06, envMapIntensity: 1.1});
    P.emissive.copy(c); P.emissiveMap = wallTex(); P.emissiveIntensity = S.obj.glow * 4.2; return P;
  }
  if (kind === 'bevel' && skinned && !S.obj.two) return makeMaterial('side', ms);
  if (kind === 'bevel') {
    const P = physMaterial(ms), m2 = matDef(ms.id);
    if (S.obj.two || S.obj.colorMode === 'solid') { P.color.set(S.obj.colorMode === 'solid' ? S.obj.color : (m2.side && !m2.orig ? m2.base : '#e9ebf0')).lerp(new THREE.Color('#ffffff'), .35); P.metalness = Math.max(ms.metal, .9); P.roughness = Math.min(ms.rough, .12); P.envMapIntensity = 1.7; }
    else { P.dispose(); return makeMaterial('side', ms); }
    if (S.obj.two) { P.emissive.set(S.obj.side); P.emissiveIntensity = S.obj.glow * .07; }
    return P;
  }
  if (kind === 'carve') {
    const P = physMaterial(ms), m2 = matDef(ms.id), sol = S.obj.colorMode === 'solid';
    if (!sol && LOGO_TEX) { P.map = LOGO_TEX; P.color.set('#ffffff'); P.emissiveMap = LOGO_TEX; P.emissive.set('#ffffff'); P.emissiveIntensity = m2.orig ? .3 : .12; if (m2.orig) { P.clearcoat = Math.max(P.clearcoat, .6); P.clearcoatRoughness = .05; } }
    else P.color.set(sol ? S.obj.color : m2.base || '#ffffff');
    if (ms.metal > .5) { P.envMapIntensity = 1.5; if (sol) P.color.lerp(new THREE.Color('#ffffff'), .22); }
    if (fine) P.normalMap = wallNormal(S.tex.id); else if (S.tex.id !== 'none' && !isNew(S.tex.id)) { P.bumpMap = patternTex(S.tex.id, 'hei', S.tex.scale * 1.2); P.bumpScale = S.tex.relief * 4; }
    if (fine) { const F = faceMaps(); if (F.col) { P.map = F.col; P.color.set('#ffffff'); P.emissiveMap = null; P.emissiveIntensity = 0; } dressMat(P, ms, F); }
    return P;
  }
  const m = matDef(ms.id), P = physMaterial(ms), sh = ms.shine;
  const solid = S.obj.colorMode === 'solid', tid = isNew(S.tex.id) && !fine ? 'none' : S.tex.id, rep = S.tex.scale, pnt = painted();
  if (kind === 'face') {
    if (fine && S.tex.asColor) { P.map = faceMaps().col; P.color.set('#ffffff'); }
    else if (S.tex.asColor && tid !== 'none') { const t = new THREE.CanvasTexture(faceColorCanvas()); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; P.map = t; P.color.set(solid ? S.obj.color : '#ffffff'); }
    else if (!solid && LOGO_TEX) {
      /* the image's own colours, shading and baked effects show through; real light adds glints on top */
      P.map = LOGO_TEX; P.color.set('#ffffff'); P.emissiveMap = LOGO_TEX; P.emissive.set('#ffffff');
      P.emissiveIntensity = pnt ? (m.orig ? .4 : P.transmission > 0 ? .12 : ms.metal > .5 ? .2 : .2) : m.orig ? .62 : P.transmission > 0 ? .15 : .3;
      if (m.orig) { P.metalness = Math.min(P.metalness, .15); P.clearcoat = Math.max(P.clearcoat, .55); P.clearcoatRoughness = .06; }
    }
    else P.color.set(solid ? S.obj.color : (m.base || '#ffffff'));
    if (FACE_TONE && !P.map && solid && ms.metal > .5) { P.map = FACE_TONE; P.emissiveMap = FACE_TONE; P.emissive.set(S.obj.color); P.emissiveIntensity = .24; }
    if (FACE_NRM) P.normalMap = FACE_NRM;
    if (fine) dressMat(P, ms, faceMaps()); if (fine && S.tex.asColor) { if (fine.lit) litPhoto(P, ms); else if (S.tex.edge > 0 && !fine.glo) { P.emissiveMap = P.map; P.emissive.set('#ffffff'); P.emissiveIntensity = .55 * S.tex.edge; } }
    if ((swipeOn() || exactOn()) && P.map === LOGO_TEX) artShader(P);
  } else {
    if (solid) P.color.set(S.obj.color);
    else if (m.side && !m.orig && !pnt) P.color.set(m.base);
    else if (LOGO_TEX) {
      /* sides carry the logo's edge colours through the depth */
      P.map = SIDE_TEX || LOGO_TEX; P.color.set('#ffffff');
      if (m.orig) { P.metalness = .6; P.roughness = Math.min(P.roughness, .2); P.clearcoat = .6; P.clearcoatRoughness = .05; P.emissiveMap = P.map; P.emissive.set('#ffffff'); P.emissiveIntensity = .14; }
    } else P.color.set(LOGO.edge);
    if (tid !== 'none') {
      if (fine) P.normalMap = wallNormal(tid); else { P.bumpMap = patternTex(tid, 'hei', rep * 1.2); P.bumpScale = S.tex.relief * 4; }
      if (S.tex.asColor) { P.map = fine ? wallMap(tid, 'col') : patternTex(tid, 'col', rep * 1.2); P.emissiveMap = null; P.emissiveIntensity = 0; if (fine && !solid) P.color.set(pnt && S.obj.colorMode === 'gradient' ? S.paint.stops[S.paint.stops.length >> 1].c : pnt ? '#ffffff' : m.side && !m.orig ? m.base : LOGO.edge || '#ffffff'); if (fine) P.color.lerp(new THREE.Color('#ffffff'), clamp(S.tex.cover ?? 1, 0, 1)); }
      if (fine) { dressMat(P, ms, {orm: fine.orm && wallMap(tid, 'orm'), glo: fine.glo && wallMap(tid, 'glo')}, true); if (m.orig && S.tex.asColor && !(fine.metal && S.tex.cover > .5)) P.metalness = ms.metal; } if (fine && fine.lit && S.tex.asColor) { litPhoto(P, ms); P.emissiveIntensity = .5; }
    }
  }
  return P;
}
function disposeMat(M) { if (!M) return; for (const k of ['map', 'bumpMap', 'emissiveMap', 'roughnessMap', 'metalnessMap', 'normalMap']) if (M[k] && M[k] !== FACE_NRM && M[k] !== LOGO_TEX && M[k] !== SIDE_TEX && M[k] !== FACE_TONE && M[k] !== WALL_TEX) M[k].dispose(); M.dispose(); }
function updateMaterials() {
  if (TRACE && LOGO.tex && ART.key !== artKey()) updateLogoTexture(false);
  for (const k in FMAPS) { if (FMAPS[k] && FMAPS[k].dispose) FMAPS[k].dispose(); delete FMAPS[k]; }
  if (FACE_NRM) FACE_NRM.dispose(); if (FACE_TONE) FACE_TONE.dispose();
  FACE_NRM = faceNormalTex(); FACE_TONE = S.obj.colorMode === 'solid' ? faceToneTex() : null;
  disposeMat(FACE_MAT); disposeMat(SIDE_MAT); disposeMat(BEVEL_MAT); disposeMat(CARVE_MAT); CARVE_MAT = null;
  FACE_MAT = makeMaterial('face'); SIDE_MAT = makeMaterial('side'); BEVEL_MAT = makeMaterial('bevel');
  assignSegMaterials();
  for (const u of MSEGS) { const it = S.models[u.id]; if (it && it.mat === 'logo') applyModelMaterial(u); }
  DIRTY = true;
}
function updateLogoTexture(fresh = true) {   /* fresh: a new logo that has no outline yet, so its own colours come first */
  if (SWIPE_TEX) { SWIPE_TEX.dispose(); SWIPE_TEX = null; } if (LOGO_TEX) LOGO_TEX.dispose(); if (SIDE_TEX) SIDE_TEX.dispose(); SIDE_TEX = null;
  const key = fresh ? 'own' : artKey(), art = key === 'own' ? LOGO.tex : paintedCanvas(); ART.key = key;
  LOGO_TEX = LOGO.tex ? new THREE.CanvasTexture(art) : null;
  if (LOGO_TEX) {
    LOGO_TEX.colorSpace = THREE.SRGBColorSpace; LOGO_TEX.anisotropy = R.capabilities.getMaxAnisotropy();
    /* sides and bevels use a softened copy: smooth colour along the walls, no streaks */
    const w = 512, h = Math.max(8, Math.round(512 * LOGO.h / LOGO.w)), c = canvas(w, h), x = c.getContext('2d');
    x.filter = 'blur(5px) saturate(1.15)'; x.drawImage(art, 0, 0, w, h); x.filter = 'none';
    SIDE_TEX = new THREE.CanvasTexture(c); SIDE_TEX.colorSpace = THREE.SRGBColorSpace;
  }
}
function rebuildMesh() {
  if (!TRACE) return;
  if (!LOGO_MESH) { LOGO_MESH = new THREE.Group(); LOGO_GROUP.add(LOGO_MESH); }
  if (!FACE_MAT) updateMaterials();
  buildSegs(); assignSegMaterials();
  buildCoils(); placeFloor(); updateInfo(); DIRTY = true;
}

/* ================================================================ background, floor, reflection */
const FLOOR = {y: -1};
function placeFloor() { coilExt(); computeFrame(); FLOOR.y = Math.min(-LOGO_DIM.h / 2, FRAME.min.y, -AURA_EXT.y + .2) - .38; SHADOW.position.y = FLOOR.y + .002; if (REFL) REFL.position.y = FLOOR.y; }
const ReflectShader = {
  name: 'FadeReflector',
  uniforms: {color: {value: null}, tDiffuse: {value: null}, textureMatrix: {value: null}, uAmt: {value: .4}, uBlur: {value: .3}},
  vertexShader: 'uniform mat4 textureMatrix;varying vec4 vUv;varying vec3 vW;void main(){vUv=textureMatrix*vec4(position,1.);vW=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader: `uniform sampler2D tDiffuse;uniform float uAmt,uBlur;varying vec4 vUv;varying vec3 vW;
void main(){vec2 uv=vUv.xy/vUv.w;float r=uBlur*.012*(.3+length(vW.xz)*.35);vec4 c=texture2D(tDiffuse,uv)*.2;
c+=texture2D(tDiffuse,uv+vec2(r,0.))*.1;c+=texture2D(tDiffuse,uv-vec2(r,0.))*.1;c+=texture2D(tDiffuse,uv+vec2(0.,r))*.1;c+=texture2D(tDiffuse,uv-vec2(0.,r))*.1;
c+=texture2D(tDiffuse,uv+vec2(r,r)*.7)*.1;c+=texture2D(tDiffuse,uv-vec2(r,r)*.7)*.1;c+=texture2D(tDiffuse,uv+vec2(r,-r)*.7)*.1;c+=texture2D(tDiffuse,uv+vec2(-r,r)*.7)*.1;
float f=1.-smoothstep(.6,4.2,length(vW.xz));gl_FragColor=vec4(c.rgb,c.a*uAmt*f);}`,
};
/* The tone curve darkens deep colours and dims bright ones. This works out the scene colour that comes
   out of the curve as the picked colour, so the background is exactly the colour you choose. */
function unTone(c) {
  const lo = Math.min(c.r, c.g, c.b), pk = Math.max(c.r, c.g, c.b);
  if (pk > .76) { const np = Math.min(pk, .9), k = (.0576 / (1 - np) + .52) / pk; c.r *= k; c.g *= k; c.b *= k; }
  const m = Math.min(c.r, c.g, c.b), off = m < .04 ? .4 * Math.sqrt(m) - m : .04;
  c.r += off; c.g += off; c.b += off; return c;
}
function unToneCanvas(c) {
  const x = c.getContext('2d', {willReadFrequently: true}), im = x.getImageData(0, 0, c.width, c.height), d = im.data;
  const lin = new Float32Array(256), enc = new Uint8ClampedArray(4097);
  for (let i = 0; i < 256; i++) { const v = i / 255; lin[i] = v <= .04045 ? v / 12.92 : Math.pow((v + .055) / 1.055, 2.4); }
  for (let i = 0; i < 4097; i++) { const v = i / 4096; enc[i] = 255 * (v <= .0031308 ? v * 12.92 : 1.055 * Math.pow(v, 1 / 2.4) - .055); }
  const c3 = {r: 0, g: 0, b: 0}, e = v => enc[Math.min(4096, Math.round(v * 4096))];
  for (let i = 0; i < d.length; i += 4) { c3.r = lin[d[i]]; c3.g = lin[d[i + 1]]; c3.b = lin[d[i + 2]]; unTone(c3); d[i] = e(c3.r); d[i + 1] = e(c3.g); d[i + 2] = e(c3.b); }
  x.putImageData(im, 0, 0); return c;
}
/* gradient between two picked colours, mixed as on screen; half-float, so dark gradients stay smooth */
function gradientTex(b) {
  const N = 256, d = new Uint16Array(N * N * 4), A = [1, 3, 5].map(i => parseInt(b.g1.slice(i, i + 2), 16) / 255), B = [1, 3, 5].map(i => parseInt(b.g2.slice(i, i + 2), 16) / 255), half = THREE.DataUtils.toHalfFloat, c = new THREE.Color();
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const py = 1 - (y + .5) / N, px = (x + .5) / N, k = clamp(b.gType === 'radial' ? Math.hypot(px - .5, py - .44) / .74 : py, 0, 1), i = (y * N + x) * 4;
    unTone(c.setRGB(lerp(A[0], B[0], k), lerp(A[1], B[1], k), lerp(A[2], B[2], k), THREE.SRGBColorSpace));
    d[i] = half(c.r); d[i + 1] = half(c.g); d[i + 2] = half(c.b); d[i + 3] = half(1);
  }
  const t = new THREE.DataTexture(d, N, N, THREE.RGBAFormat, THREE.HalfFloatType); t.minFilter = t.magFilter = THREE.LinearFilter; t.needsUpdate = true;
  return t;
}
const KEYS = {green: '#00b140', blue: '#0047bb', black: '#000000'};
/* the colour to key out: while exporting, and on the stage while Green screen is chosen in the Export tab */
/* the colour the glow in the picture has: the coils' own colour, the glowing sides, the LED scene, or the rim light */
function glowTint() { const c = new THREE.Color(S.fx.auraOwn && Object.values(S.fx.coils).some(v => v > 0) ? S.fx.auraGlow : S.obj.two ? S.obj.side : S.led.id !== 'none' ? S.led.c1 || '#8a5bff' : (LIGHT_DEF[S.fx.light] || LIGHT_DEF.studio).rim[0]), h = {}; c.getHSL(h); return c.setHSL(h.h, Math.min(1, h.s), clamp(h.l, .10, .30)); }
function keyId() { return OVR.green || (!EXPORTING && TAB === 'export' && S.ex.format === 'green') ? (KEYS[S.ex.key] ? S.ex.key : 'green') : ''; }
let BG_KEY = '';
function updateBackground() {
  const b = OVR.clear ? {...S.bg, type: 'transparent', shadow: false, reflect: false} : S.bg, key = BG_KEY = OVR.clear ? '' : keyId();
  if (BG_TEX && BG_TEX !== BG_IMG) { BG_TEX.dispose(); }
  BG_TEX = null; SCENE.background = null;
  if (key) SCENE.background = key === 'black' ? new THREE.Color(0) : unTone(new THREE.Color(KEYS[key]));
  else if (LED.sc && b.type !== 'transparent') SCENE.background = new THREE.Color(LED.sc.bg);
  else if (b.type === 'color') SCENE.background = unTone(new THREE.Color(b.color));
  else if (b.type === 'gradient') {
    BG_TEX = gradientTex(b); SCENE.background = BG_TEX;
  } else if (b.type === 'image' && BG_IMG) { SCENE.background = BG_IMG; fitBgImage(); }
  /* fog follows the background colour */
  if (LED.sc) LED.sc.group.visible = !key && b.type !== 'transparent';
  const fogCol = S.fx.fogGlow ? glowTint() : LED.sc ? LED.sc.bg : b.type === 'color' ? b.color : b.type === 'gradient' ? b.g2 : '#777780';
  SCENE.fog = S.fx.fog > 0 && !key ? new THREE.FogExp2(fogCol, S.fx.fog * .09) : null; if (SCENE.fog && (!LED.sc || S.fx.fogGlow)) unTone(SCENE.fog.color);
  SHADOW.visible = b.shadow && !key;
  const lm = LED.sc && LED.sc.mirror;   /* LED sets have a polished floor of their own */
  if ((b.reflect || lm) && !key && b.type !== 'transparent') {
    if (!REFL) {
      REFL = new Reflector(new THREE.PlaneGeometry(14, 14), {textureWidth: Math.round(SIZE.w * SIZE.ss * .5), textureHeight: Math.round(SIZE.h * SIZE.ss * .5), clipBias: .002, shader: ReflectShader});
      REFL.material.transparent = true; REFL.material.depthWrite = false; REFL.rotation.x = -Math.PI / 2; REFL.renderOrder = 0; SCENE.add(REFL); placeFloor();
    }
    REFL.material.uniforms.uAmt.value = b.reflect ? b.reflectAmt : lm.amt; REFL.material.uniforms.uBlur.value = b.reflect ? b.reflectBlur : lm.blur;
  } else if (REFL) { SCENE.remove(REFL); REFL.dispose(); REFL = null; }
  UI.frame && UI.frame.classList.toggle('alpha', b.type === 'transparent' && !key);
  DIRTY = true;
}
function fitBgImage() {
  if (!BG_IMG || !BG_IMG.image) return;
  const ia = BG_IMG.image.width / BG_IMG.image.height, ca = SIZE.w / SIZE.h;
  if (ia > ca) { BG_IMG.repeat.set(ca / ia, 1); BG_IMG.offset.set((1 - ca / ia) / 2, 0); } else { BG_IMG.repeat.set(1, ia / ca); BG_IMG.offset.set(0, (1 - ia / ca) / 2); }
}
const OVR = {green: false, opaque: false, freeze: false, clear: false};   /* freeze: shapes that change every frame hold still for the Blender export */

/* ================================================================ coils and aura (follow the object) */
const COIL_LIST = AURA_GROUPS.flatMap(g => g[1]);
const AURA = {}, AURA_EXT = {x: 0, y: 0};
/* the solid shape of the logo as a white-on-black picture, for flames that rise from its outline */
function logoMask() {
  const {W, H, M} = SEG; if (!M || !TRACE) return null; const c = canvas(W, H), x = c.getContext('2d'), id = x.createImageData(W, H);
  for (let i = 0; i < W * H; i++) { id.data[i * 4] = id.data[i * 4 + 1] = id.data[i * 4 + 2] = M[i] ? 255 : 0; id.data[i * 4 + 3] = 255; } x.putImageData(id, 0, 0); return {canvas: c, w: W * TRACE.F.sc, h: H * TRACE.F.sc};
}
const COIL = {}, PART_BAD = new Set(); let COIL_WAIT = null;
function disposeTree(o) { o.traverse(x => { if (x.isInstancedMesh) x.dispose(); if (x.geometry) x.geometry.dispose(); if (x.material) [].concat(x.material).forEach(m => { for (const k of ['map', 'bumpMap', 'normalMap']) if (m[k]) m[k].dispose(); m.dispose(); }); }); }
function ellipsePts(rx, rz, n, wob = 0, k = 0) { const a = []; for (let i = 0; i < n; i++) { const t = i / n * TAU; a.push(new THREE.Vector3(Math.cos(t) * rx, Math.sin(t * k) * wob, Math.sin(t) * rz)); } return a; }
function buildCoils() {
  for (const u of CUNITS) { if (GIZ.unit === u) { GIZ.tc.detach(); GIZ.unit = null; } u.base.removeFromParent(); disposeTree(u.base); } CUNITS.length = 0;
  for (const k in COIL) delete COIL[k];
  for (const k in AURA) { AURA[k].own.forEach(t => t.dispose()); delete AURA[k]; }
  const W = LOGO_DIM.w, H = LOGO_DIM.h, Dp = Math.max(LOGO_DIM.d, .15), c = S.fx.coils;
  const metalCol = () => { const m = matDef(S.mat.id); return S.obj.colorMode === 'solid' ? S.obj.color : S.obj.colorMode === 'gradient' ? S.paint.stops[0].c : m.side ? m.base : LOGO.edge; };
  const V = S.fx.auraVar, N = clamp(Math.round(V.places) || 1, 1, 4); let nth = 0;
  /* sculpted parts (crown, sword, snake head) are fetched the first time they are used; then the coils are built again */
  const need = [...new Set(COIL_LIST.flatMap(([id]) => c[id] > 0 ? auraNeeds(id, coilSet(id).kind) : []))].filter(n => !PART_BAD.has(n));
  if (need.length) COIL_WAIT = Promise.all(need.map(n => loadAuraPart(n).catch(() => { PART_BAD.add(n); toast(T('A model file is missing next to the page:') + ' m-' + n + '.glb', 6000); }))).then(() => { COIL_WAIT = null; if (S) schedule('coils', 0); });
  for (const [id] of COIL_LIST) if (c[id] > 0 && hasAura(id)) {
    nth++; const it = coilSet(id), fit = it.fit, dist = it.dist ?? 1, gap = dist > 1 ? (dist - 1) * .5 : AURA_INFO.wraps.includes(id) ? 0 : (dist - 1) * .25, slots = [], ext = {x: 0, y: 0}, inner = new THREE.Group(), move = new THREE.Group(), base = new THREE.Group();
    for (let j = 0; j < N; j++) try {
      const seed = V.seed[id] | 0, glowCol = it.own ? it.col : S.fx.auraOwn ? S.fx.auraGlow : '';
      const A = buildAura(id, c[id], {kind: it.kind, W: W * fit + gap * 2, H: H * fit + gap * 2, D: Math.max(.05, Dp * fit + gap * 2), dist, gap: Math.max(0, gap), metalId: it.metal || S.fx.auraMetal, logoCol: metalCol(), logoMat: S.mat, glowCol, sideCol: S.obj.two ? S.obj.side : '', mask: logoMask, beats: beats(), text: it.word || (S.text.on ? S.text.value : LOGO.name || '')}, {seed: j ? (seed * 31 + j * 7919) | 0 : seed, move: V.move[id], wild: V.wild, place: V.place, scale: V.scale, motion: V.motion});
      if (!A) continue; const k = j ? id + ' ' + (j + 1) : id; A.id = id; A.slot = j; A.of = N; A.lag = nth * .137; inner.add(A.group); COIL[k] = A.group; AURA[k] = A; slots.push(A); ext.x = Math.max(ext.x, A.ext[0]); ext.y = Math.max(ext.y, A.ext[1]);
    } catch (e) { console.error(e); }
    if (!slots.length) continue;
    /* base = where the user puts it, move = its extra motion, inner = the object round its own middle */
    base.name = 'Place ' + id; base.add(move); move.add(inner); const box0 = new THREE.Box3().setFromObject(inner), m = box0.getCenter(new THREE.Vector3()), up = AURA_INFO.sits.includes(id), u = {coil: true, id, base, group: move, inner, slots, ext, box0, c: {x: Math.abs(m.x) < .12 ? 0 : m.x, y: up ? box0.min.y : Math.abs(m.y) < .12 ? 0 : m.y}, u: {}};
    inner.position.set(-u.c.x, -u.c.y, 0); inner.traverse(o => { o.userData.coil = u; }); COILS.add(base); CUNITS.push(u);
    tuneAura(base, S.fx.auraBright * it.bright, S.fx.auraShine + it.glow, it.own ? it.col : S.fx.auraOwn ? S.fx.auraGlow : '');
    placeBase(u, it);
  }
  if (CSEL && !CUNITS.some(u => u.id === CSEL)) CSEL = '';
  placeFloor(); DIRTY = true;
}
/* how far the coils reach, as the user placed them (the camera makes room for that) */
function coilExt() {
  AURA_EXT.x = AURA_EXT.y = 0;
  for (const u of CUNITS) { const it = coilSet(u.id); if (it.hide || it.follow === false) continue; const q = THREE.MathUtils.degToRad(it.rz), cs = Math.abs(Math.cos(q)), sn = Math.abs(Math.sin(q)), kx = it.s * it.sx, ky = it.s * it.sy, w = Math.max(0, u.ext.x - Math.abs(u.c.x)) * kx, h = Math.max(0, u.ext.y - Math.abs(u.c.y)) * ky;
    AURA_EXT.x = Math.max(AURA_EXT.x, Math.abs(u.c.x + it.x) + w * cs + h * sn); AURA_EXT.y = Math.max(AURA_EXT.y, Math.abs(u.c.y + it.y) + h * cs + w * sn); }
}
/* the settings of one coil; made the first time they are needed */
const COIL0 = {kind: '', react: 1, fit: 1, dist: 1, metal: '', own: false, col: '#8a2bff', bright: 1, glow: 0, beat: 0, turn: 0, float: 0, enter: 'stay', follow: true};
function coilSet(id) { const P = S.fx.auraPos, q = P[id] || (P[id] = {}); if (q.react === undefined || q.x === undefined) { for (const k in PLACE0) if (q[k] === undefined) q[k] = PLACE0[k]; for (const k in COIL0) if (q[k] === undefined) q[k] = COIL0[k]; } return q; }
const CUNITS = []; let CSEL = '';
const COIL_ENTERS = [['stay', 'Always there'], ['grow', 'Grow in'], ['wrap', 'Wind on'], ['drop', 'Drop in'], ['whirl', 'Whirl in'], ['burst', 'Burst out']];
function animateCoilPlaces(p) {
  const B = beats();
  for (const u of CUNITS) {
    const it = coilSet(u.id), g = u.group, want = it.follow === false ? FREE : COILS; if (u.base.parent !== want) want.add(u.base);
    u.base.visible = !it.hide; placeBase(u, it); g.position.set(0, 0, 0); g.rotation.set(0, 0, 0); g.scale.set(1, 1, 1);
    if (it.turn) { const n = segCycles(Math.abs(it.turn), 1) * Math.sign(it.turn); g.rotation.y = TAU * n * p; }
    if (it.float) { const n = segCycles(2, 1); g.position.y = .07 * it.float * Math.sin(TAU * n * p); g.rotation.z = .05 * it.float * Math.sin(TAU * n * p + 1.1); g.rotation.x = .06 * it.float * Math.sin(TAU * n * p + 2.3); }
    if (it.beat) { const x = fract(B * p), e = x < .04 ? x / .04 : Math.exp(-(x - .04) * 8); g.scale.setScalar(1 + .16 * it.beat * e); }
    let k = 1;
    if (it.enter !== 'stay' && !OVR.freeze) {
      /* comes in at the start and leaves at the end, so the loop still closes */
      const D = S.ex.dur, a = clamp(p * D / Math.min(1.5, D * .2), 0, 1), z = S.ex.loop ? clamp((1 - p) * D / Math.min(.9, D * .12), 0, 1) : 1; k = Math.min(easeOutQ(a), easeOutQ(z));
      const e = 1 - k, q = Math.max(1e-3, k);
      if (it.enter === 'grow') g.scale.multiplyScalar(z < 1 ? q : Math.max(1e-3, easeOutBack(a)));
      else if (it.enter === 'drop') { g.position.y += 2.6 * e * e; g.rotation.z += .5 * e; g.visible = k > .005; }
      else if (it.enter === 'whirl') { g.rotation.y += TAU * 1.5 * e; g.scale.multiplyScalar(q); }
      else if (it.enter === 'burst') g.scale.multiplyScalar(z < 1 ? q : Math.max(1e-3, a + 1.5 * Math.sin(a * Math.PI) * (1 - a)));
    } else g.visible = true;
    if (it.enter !== 'drop') g.visible = k > .004;
    if (RV && S.reveal.rest === 'after') { g.scale.multiplyScalar(Math.max(1e-3, RV.rest)); if (RV.rest < .004) g.visible = false; }
    for (const A of u.slots) if (A.draw) A.draw(it.enter === 'wrap' ? k : 1); else if (it.enter === 'wrap') g.scale.setScalar(Math.max(1e-3, k));
  }
}
function animateCoils(p) {
  const n = cycles(1, true); animateCoilPlaces(p);
  for (const k in AURA) { const A = AURA[k];
    if (A.of > 1) { /* several places in one video: each one grows out of the logo, stays a while and slips back in */
      const e = Math.min(.45, .55 * A.of / S.ex.dur), x = fract(p + .5 / A.of + (A.lag % (1 / A.of)) * .6) * A.of - A.slot, s = x < 0 || x >= 1 ? 0 : Math.min(1, sstep(0, e, x), sstep(1, 1 - e, x));
      A.group.visible = OVR.freeze || s > .02; A.group.scale.setScalar(Math.max(.001, s)); if (!A.group.visible) continue; }
    const it = coilSet(A.id || k.split(':')[0]), H = A.hit || (A.hit = hitsOf(A.group)); H.k = (it.react ?? 1) * (A.of > 1 ? A.group.scale.x : 1) * (A.group.parent && A.group.parent.visible === false ? 0 : 1); H.b = it.bright ?? 1; H.col = it.own ? new THREE.Color(it.col) : null; A.update(OVR.freeze && A.still ? 0 : p, n, S.ex.dur, H); }
}

/* ================================================================ particles, weather and flying objects (weather.js) */
const PARTS = [], FLY = [];
function rebuildAir(list, group, names, amts, build, set) {
  while (list.length) { const q = list.pop(); group.remove(q.group); q.dispose(); }
  for (const [id] of names) if (amts[id] > 0) { const q = build(id, amts[id], set); group.add(q.group); list.push(q); }
  DIRTY = true;
}
const buildParticles = () => rebuildAir(PARTS, PART_GROUP, PART_LIST, S.fx.parts, buildParts, S.fx.partSet);
const buildFlyers = () => rebuildAir(FLY, FLY_GROUP, FLY_LIST, S.fx.fly, buildFly, S.fx.flySet);
/* 1 on a bright plain background: light effects then draw with more body, or they would not be seen */
const _bc = new THREE.Color(), _bh = {};
function bgLite() {
  const b = S.bg; if (LED.sc || OVR.green || (b.type !== 'color' && b.type !== 'gradient')) return 0;
  const L = h => { _bc.set(h).getHSL(_bh, THREE.SRGBColorSpace); return .3 * Math.pow(_bc.r, .45) + .59 * Math.pow(_bc.g, .45) + .11 * Math.pow(_bc.b, .45); };
  return sstep(.6, .85, b.type === 'color' ? L(b.color) : (L(b.g1) + L(b.g2)) / 2);
}
let PART_HIT = null, PERCH = null;
/* places on top of the letters where a butterfly can sit */
function perches() {
  const k = SEG.M; if (PERCH && PERCH.k === k && PERCH.w === LOGO_DIM.w && PERCH.h === LOGO_DIM.h) return PERCH.l; const E = outline({mask: logoMask, H: LOGO_DIM.h}, .004), l = [];
  for (let i = 0; i < 9; i++) { const x = ((i * .618 + .12) % 1 - .5) * LOGO_DIM.w * .92, y = E.top(x); if (y > LOGO_DIM.h * .2) l.push(new THREE.Vector3(x, y - .01, 0)); } PERCH = {k, w: LOGO_DIM.w, h: LOGO_DIM.h, l}; return l;
}
function animateAir(p) {
  const WX = SH.uWx.value; WX.set(0, 0, 0, 1); if (!PARTS.length && !FLY.length) return;
  const e = {D: S.ex.dur, loop: S.ex.loop, W: LOGO_DIM.w, H: LOGO_DIM.h, Dp: Math.max(LOGO_DIM.d, .15), aspect: CAM.aspect, floor: FLOOR.y, dist: baseDist() / S.obj.zoom,
    px: Math.round(SIZE.h * SIZE.ss) / (2 * Math.tan(THREE.MathUtils.degToRad(CAM.fov) / 2)), size: S.fx.flySize, beats: beats(), lite: bgLite()};
  if (FLY.some(q => q.id === 'butterflies')) { e.logoM = LOGO_GROUP.matrixWorld; e.perch = perches(); LOGO_GROUP.updateWorldMatrix(true, false); }
  const HP = PART_HIT || (PART_HIT = hitsOf(PART_GROUP)), land = S.fx.partSet.land ?? 1; HP.k = 0;
  for (const q of PARTS) if (q.wet) { WX.x = Math.max(WX.x, q.wet[0] * land); WX.y = Math.max(WX.y, q.wet[1] * land); }
  if (WX.x + WX.y > 0) { const c = Math.max(1, Math.round(S.fx.partSet.speed * S.ex.dur / 5)); WX.z = p; WX.w = LOGO_DIM.h / 2; SH.uWxK.value.x = c; LOGO_GROUP.updateWorldMatrix(true, false); SH.uLgI.value.copy(LOGO_GROUP.matrixWorld).invert(); }
  for (const q of PARTS) q.update(p, {...e, set: q.id === 'smoke' && S.fx.fogGlow && !S.fx.partSet.own ? {...S.fx.partSet, own: true, color: '#' + glowTint().multiplyScalar(2.2).getHexString()} : S.fx.partSet}, HP); for (const q of FLY) q.update(p, e);
}

/* ================================================================ animation */
const OBJ_ANIMS = [
  ['Turn', [['spin', 'Spin', 'Turns round and round like a coin on a table.'], ['reverse', 'Reverse Spin', 'Spins the other way.'], ['turntable', 'Turntable', 'A slow product turn, seen slightly from above.'],
    ['flip', 'Flip', 'Flips head over heels, then rests.'], ['roll', 'Roll', 'Rolls like a wheel.'], ['turnback', 'Turn Back', 'Turns to show its back, pauses, turns home.'], ['speedspin', 'Speed Ramp', 'Winds up, spins fast, then glides to a stop.'], ['showcase', 'Showcase', 'Turns to one side, holds, then shows the other side.'], ['slowmo', 'Slow-mo Front', 'Spins fast round the back and almost stops when you see the front, like a speed ramp.'], ['gyro', 'Gyro', 'Spins on a tilted axis, like a gyroscope.'], ['orbitflip', 'Twist Flip', 'A full turn and a flip in one move, then it rests.'], ['tumble', 'Tumble', 'Rolls over in every direction, like in zero gravity.'], ['barrel', 'Barrel Roll', 'Rolls toward the camera like a jet, then slides back.'], ['spring', 'Spring Load', 'Is pulled back like a spring, shoots forward and shivers to a stop.'], ['follow', 'Follow Pointer', 'Looks at your finger or mouse. In the video it sways gently.']]],
  ['Float and sway', [['float', 'Float', 'Bobs up and down as if on water.'], ['spinfloat', 'Spin + Float', 'Slow spin while it floats.'], ['sway', 'Gentle Sway', 'Turns a little left and right.'], ['swing', 'Swing', 'Swings like a sign on a hook.'], ['wave', 'Wave', 'Wobbles on two axes.'], ['figure8', 'Figure Eight', 'Glides along a lying 8 and leans into the curves.'], ['circle', 'Fly Around', 'Flies in a circle, near and far.'], ['skid', 'Car Drift', 'Slides from side to side with its nose turned in, like a drifting car.']]],
  ['Bounce', [['bounce', 'Bounce', 'Jumps and lands with a squash.'], ['squash', 'Squash', 'Breathes in and out.'], ['jelly', 'Jelly', 'Wobbles like jelly, then settles.'], ['toss', 'Coin Toss', 'Is thrown up, spins in the air and lands.'], ['hang', 'Zero Gravity', 'Leaps up, hangs in slow motion, and drops.'], ['heavy', 'Heavy Drop', 'Lifts slowly, then slams down like a ton of steel. The metal rings.']]],
  ['Beat', [['pulse', 'Pulse on beat', 'Pops on every beat. Set the BPM below.'], ['heartbeat', 'Heartbeat', 'A double beat: ba-dum.'], ['shake', 'Shake bursts', 'Short hard shakes on the beat.'], ['punch', 'Punch', 'Hits toward the camera on the beat and tilts left, then right.'], ['nod', 'Nod', 'Nods its head to the music.'], ['snap', 'Beat Snap', 'Snaps to a new angle on every beat.'], ['whip', 'Beat Spin', 'A whip-fast full turn on every fourth beat.'], ['glitch', 'Glitch', 'Jumps and stretches like a broken signal on the beat.'], ['groove', 'Groove', 'Rocks from side to side and bounces to the beat.'], ['scratch', 'DJ Scratch', 'Scratches back and forth like a record under your hand, then spins off.'], ['bassdrop', 'Bass Drop', 'Winds up slower and slower, holds its breath, then the bass drops and it blasts out.']]],
];
const CAM_ANIMS = [['still', 'Still', 'The camera holds its place. Drag on the stage to choose the angle.'], ['orbit', 'Orbit', 'Circles all the way round the object.'], ['slow', 'Slow Orbit', 'Drifts a little to each side.'],
  ['push', 'Push In', 'Moves slowly closer, then resets.'], ['pull', 'Pull Out', 'Starts close and moves back.'], ['drift', 'Drift', 'Floats like a hand-held camera.'], ['dolly', 'Dolly Zoom', 'The famous vertigo effect: the background stretches.'],
  ['tilt', 'Tilt', 'Looks up and down.'], ['crane', 'Crane Up', 'Rises above the object and comes back.'],
  ['cuts', 'Beat Cuts', 'Cuts to another angle every two beats, like a music video. Set the BPM in Object motion.'], ['closeups', 'Close-ups', 'Glides over the logo very near, then pulls back to show all of it.'], ['hero', 'Hero Low', 'A low camera that sweeps from one side to the other, looking up.'], ['rush', 'Rush In', 'Races in on the beat and drifts back.'], ['spiral', 'Spiral', 'Circles round while it rises and sinks.'],
  ['drone', 'Drone', 'Dives under the logo, banks round it and pulls up over the top.'], ['bullet', 'Bullet Time', 'Races round to the other side while everything seems to stop, then holds.'], ['whippan', 'Whip Pan', 'Whips from one angle to the next on the beat and overshoots a little.'], ['snapzoom', 'Snap Zoom', 'Snaps closer on two beats, then falls back.']];
const animName = id => { for (const [, l] of OBJ_ANIMS) for (const a of l) if (a[0] === id) return a; return ['none', 'None', 'The object stands still.']; };
const camName = id => CAM_ANIMS.find(a => a[0] === id) || CAM_ANIMS[0];
const BASE_CYC = {spin: 1.5, reverse: 1.5, turntable: 1, flip: 2, roll: 1, turnback: 1, follow: 2, float: 2, spinfloat: 1, sway: 2, swing: 2, wave: 2, bounce: 5, squash: 4, jelly: 2, speedspin: 2, showcase: 1, tumble: 1, figure8: 2, circle: 1, slowmo: 2, gyro: 2, orbitflip: 2, toss: 3, hang: 2, barrel: 2, spring: 2, skid: 2, heavy: 2};
/* whole cycles per loop when "perfect loop" is on, so the last frame meets the first */
function cycles(base, coil = false) { const c = base * S.ex.dur / 10 * (coil ? 1 : S.anim.speed); return S.ex.loop ? Math.max(1, Math.round(c)) : c; }
function beats() { const b = S.anim.bpm * S.ex.dur / 60; return S.ex.loop ? Math.max(1, Math.round(b)) : b; }
const POINTER = {x: 0, y: 0, sx: 0, sy: 0};
/* a wide logo that rolls upright steps back just far enough to stay in the picture */
function rollFit(an, want) {
  const s = Math.abs(Math.sin(an)), c = Math.abs(Math.cos(an)), w = LOGO_DIM.w / 2, h = LOGO_DIM.h / 2, t = Math.tan(THREE.MathUtils.degToRad(16)), need = Math.max((w * s + h * c) / t, (w * c + h * s) / (t * CAM.aspect)) * (1.08 + .18 * s) + LOGO_DIM.d / 2;
  return Math.min(want, Math.min(want, 0) + Math.max(-14, baseDist() - need));
}
function objPose(t, o) {
  const D = S.ex.dur, p = t / D, a = S.anim.amt, id = S.anim.obj, n = cycles(BASE_CYC[id] || 1);
  const u = fract(n * p), k = Math.floor(n * p);
  switch (id) {
    case 'spin': o.ry += TAU * n * p; break;
    case 'reverse': o.ry -= TAU * n * p; break;
    case 'turntable': o.ry += TAU * n * p; o.rx += .22 * a; break;
    case 'flip': o.rx += TAU * (k + easeIO(clamp(u / .55, 0, 1))); break;
    case 'roll': o.rz -= TAU * n * p; o.pz += rollFit(TAU * n * p, 0); break;
    case 'turnback': o.ry += Math.PI * (2 * k + easeIO(clamp(u / .35, 0, 1)) + easeIO(clamp((u - .5) / .35, 0, 1))); break;
    case 'follow': if (!EXPORTING) { o.ry += POINTER.sx * .7 * a; o.rx += -POINTER.sy * .45 * a; } else { o.ry += .4 * a * Math.sin(TAU * n * p); o.rx += .12 * a * Math.sin(TAU * 2 * n * p); } break;
    case 'float': o.py += .12 * a * Math.sin(TAU * n * p); o.rx += .07 * a * Math.sin(TAU * n * p + 1); o.rz += .035 * a * Math.cos(TAU * n * p); break;
    case 'spinfloat': o.ry += TAU * n * p; o.py += .12 * a * Math.sin(TAU * 2 * n * p); o.rz += .03 * a * Math.sin(TAU * 2 * n * p + 1); break;
    case 'sway': o.ry += .45 * a * Math.sin(TAU * n * p); o.rz += .04 * a * Math.sin(TAU * 2 * n * p); break;
    case 'swing': { const ang = .32 * clamp(1.7 * LOGO_DIM.h / LOGO_DIM.w, .42, 1) * a * Math.sin(TAU * n * p), L = LOGO_DIM.h / 2 + .45;   /* wide logos swing less, so they stay in the picture */ o.rz += ang; o.px += L * Math.sin(ang); o.py += L * (1 - Math.cos(ang)); break; }
    case 'wave': o.rx += .25 * a * Math.sin(TAU * n * p); o.ry += .3 * a * Math.cos(TAU * n * p); break;
    case 'bounce': { const h = 4 * u * (1 - u), c = Math.exp(-Math.pow(Math.min(u, 1 - u) / .05, 2)); o.py += (.45 * h - .1) * a; o.sy *= 1 - .2 * a * c; o.sx *= 1 + .12 * a * c; o.sz *= 1 + .12 * a * c; break; }
    case 'squash': { const s = Math.sin(TAU * n * p); o.sy *= 1 + .12 * a * s; o.sx *= 1 - .06 * a * s; o.sz *= 1 - .06 * a * s; break; }
    case 'jelly': { const e = Math.exp(-5 * u) * Math.sin(TAU * 4 * u) * (1 - u); o.sx *= 1 + .16 * a * e; o.sy *= 1 - .16 * a * e; o.rz += .05 * a * e; break; }
    case 'speedspin': { const e = u < .18 ? -.05 * Math.sin(Math.PI * u / .18) : 0, x = clamp((u - .18) / .72, 0, 1), k5 = x < .3 ? .5 * Math.pow(x / .3, 2.4) : 1 - .5 * Math.pow((1 - x) / .7, 2.8); o.ry += TAU * (2 * k + e + 2 * k5) * 1; break; }
    case 'showcase': { const h = (a0, b0) => easeIO(clamp((u - a0) / (b0 - a0), 0, 1)); o.ry += .85 * a * (-h(0, .16) + 2 * h(.36, .56) - h(.78, .98)); o.rx += .07 * a * Math.sin(TAU * u); o.rz += .03 * a * Math.sin(TAU * u); break; }
    case 'tumble': o.ry += TAU * n * p; o.rx += TAU * n * p; o.rz += .25 * a * Math.sin(TAU * n * p); break;
    case 'figure8': { const w = TAU * n * p; o.px += .3 * a * Math.sin(w); o.py += .12 * a * Math.sin(2 * w); o.ry += .55 * a * Math.cos(w); o.rz -= .1 * a * Math.cos(w); break; }
    case 'circle': { const w = TAU * n * p; o.px += .42 * a * Math.sin(w); o.pz += .8 * a * (Math.cos(w) - 1); o.py += .07 * a * Math.sin(2 * w); o.ry += .6 * a * Math.sin(w); o.rz -= .09 * a * Math.sin(w); break; }
    case 'slowmo': o.ry += TAU * (n * p - .152 * Math.sin(TAU * n * p)); o.rx += .05 * a * Math.sin(TAU * n * p); o.pz += .25 * a * Math.cos(TAU * n * p); break;
    case 'gyro': { const w = TAU * n * p, w2 = TAU * Math.max(1, Math.round(n / 2)) * p; o.ry += w; o.rx += .34 * a * Math.cos(w2); o.rz += .26 * a * Math.sin(w2); break; }
    case 'orbitflip': { const e = easeIO(clamp(u / .6, 0, 1)), h = Math.sin(Math.PI * e); o.ry += TAU * e; o.rx += TAU * easeIO(clamp((u - .06) / .6, 0, 1)); o.pz -= .5 * a * h; break; }
    case 'toss': { const v = clamp((u - .08) / .72, 0, 1), l = u < .08 ? Math.sin(Math.PI * u / .08) : u > .8 ? Math.exp(-(u - .8) * 22) * Math.sin((u - .8) * 40) : 0; o.py += (4 * v * (1 - v) * .62 * clamp(1.15 / CAM.aspect, .45, 1) - .05 * l) * a; o.rx -= TAU * 2 * v; o.sy *= 1 - .13 * a * l; o.sx *= 1 + .06 * a * l; break; }
    case 'hang': { const up = 1 - Math.pow(1 - clamp(u / .18, 0, 1), 3), dn = Math.pow(clamp((u - .72) / .13, 0, 1), 2.4), h = up * (1 - dn), l = u > .85 ? Math.exp(-(u - .85) * 26) * Math.sin((u - .85) * 46) : 0, q = clamp((u - .05) / .72, 0, 1); o.py += (.42 * h * clamp(1.15 / CAM.aspect, .45, 1) - .06 * l) * a; o.ry += .55 * a * h * Math.sin(TAU * q); o.rx += .28 * a * h * Math.sin(Math.PI * q); o.sy *= 1 - .14 * a * l; break; }
    case 'snap': { const B = Math.max(1, S.ex.loop ? Math.max(4, Math.round(beats() / 4) * 4) : beats()), x = B * p + 1e-6, i = Math.floor(x), v = j => [[-.55, .10], [.42, -.12], [-.22, -.16], [.62, .08]][((j % 4) + 4) % 4], e = easeOutBack(clamp(fract(x) / .2, 0, 1)), A = v(i - 1), C = v(i); o.ry += a * lerp(A[0], C[0], e); o.rx += a * lerp(A[1], C[1], e); break; }
    case 'whip': { const m = Math.max(1, Math.round(beats() / 4)), x = m * p, i = Math.floor(x + 1e-9), v = fract(x), e = v < .3 ? easeIO(v / .3) : 1; o.ry += TAU * (i + e) + .16 * a * (v > .3 ? Math.exp(-(v - .3) * 14) * Math.sin((v - .3) * 38) : 0) * (1 - v); o.pz += .3 * a * Math.sin(Math.PI * Math.min(1, v / .3)); break; }
    case 'glitch': { const B = beats(), x = B * p + 1e-6, bi = Math.floor(x), ub = fract(x); if (ub < .3) { const z = bi * 31 + Math.floor(ub * 26), h = j => (hsh(z, j) - .5) * (hsh(z, 9) < .7 ? 1 : 0) * a; o.px += .2 * h(1); o.py += .1 * h(2); o.pz += .4 * h(3); o.sx *= 1 + .4 * h(4); o.sy *= 1 + .25 * h(5); o.ry += .5 * h(6); } break; }
    case 'groove': { const B = S.ex.loop ? Math.max(2, Math.round(beats() / 2) * 2) : beats(), w = Math.PI * B * p, d = Math.abs(Math.cos(w)); o.rz += .10 * a * Math.sin(w); o.px += .07 * a * Math.sin(w); o.py += .07 * a * (d - .6); o.ry += .22 * a * Math.sin(w); o.sy *= 1 + .04 * a * (d - .5); break; }
    case 'punch': { const B = beats(), ub = fract(B * p), bi = Math.floor(B * p + 1e-6), e = ub < .05 ? ub / .05 : Math.exp(-(ub - .05) * 6) * (1 - sstep(.8, 1, ub)), sd = bi % 2 ? 1 : -1; o.pz += .55 * a * e; o.rz += .07 * a * sd * e; o.ry += .16 * a * sd * e; break; }
    case 'barrel': { const e = easeIO(clamp(u / .62, 0, 1)), h = Math.sin(Math.PI * clamp(u / .8, 0, 1)); o.rz -= TAU * e; o.pz += rollFit(TAU * e, .45 * a * h * h); o.py += .06 * a * Math.sin(TAU * clamp(u / .8, 0, 1)); o.ry += .42 * a * Math.sin(TAU * clamp(u / .8, 0, 1)); o.rx += .16 * a * h; break; }
    case 'spring': { const b = easeIO(clamp((u - .05) / .33, 0, 1)), g = u > .40 ? 1 - Math.pow(1 - clamp((u - .40) / .05, 0, 1), 3) : 0, w = u > .43 ? Math.exp(-(u - .43) * 10) * Math.cos((u - .43) * 62) * (1 - sstep(.9, 1, u)) : 0, sh = b * (1 - g); o.pz += a * (-.95 * sh + (u > .43 ? .55 * w : .55 * g)); o.rx += a * (-.30 * sh + .16 * w); o.sx *= 1 - .07 * a * sh + .05 * a * w; o.sy *= 1 + .06 * a * sh - .06 * a * w; o.rz += .02 * a * sh * Math.sin(u * 190); break; }
    case 'skid': { const w = TAU * n * p, x = Math.sin(w), v = Math.cos(w); o.px += .34 * a * x; o.pz += .34 * a * (Math.abs(x) - .5); o.ry += a * (.62 * Math.sin(w + .55) + .10 * Math.sin(3 * w)); o.rz -= .10 * a * Math.sin(w + .9); o.rx += .05 * a * v * v; break; }
    case 'heavy': { const up = easeIO(clamp((u - .10) / .42, 0, 1)), dn = Math.pow(clamp((u - .56) / .075, 0, 1), 2.2), h = up * (1 - dn), q = u - .635, l = q > 0 ? Math.exp(-q * 15) * Math.sin(q * 70) * (1 - sstep(.9, 1, u)) : 0, sq = q > 0 ? Math.exp(-q * 20) * Math.cos(q * 55) : 0; o.py += a * (.50 * h * clamp(1.15 / CAM.aspect, .45, 1) - .05 * sq); o.rz += a * (.13 * h + .035 * l); o.rx += a * (-.20 * h + .05 * l); o.sy *= 1 - .20 * a * Math.max(-.4, sq); o.sx *= 1 + .10 * a * Math.max(-.4, sq); o.sz *= 1 + .10 * a * Math.max(-.4, sq); break; }
    case 'scratch': { /* one bar of four beats: three scratches, then it lets go */ const m = Math.max(1, Math.round(beats() / 4)), x = m * p, i = Math.floor(x + 1e-9), v = fract(x) * 4, b = Math.floor(v), f = fract(v), hand = (t0, c) => Math.sin(Math.PI * clamp(f / t0, 0, 1)) * (c ? Math.cos(TAU * c * f) * .5 + .5 : 1); let y = 0; if (b === 0) y = -.62 * hand(.55, 0); else if (b === 1) y = -.62 * hand(.40, 0) - (f > .5 ? .42 * Math.sin(Math.PI * clamp((f - .5) / .42, 0, 1)) : 0); else if (b === 2) y = -.52 * Math.abs(Math.sin(TAU * f * 1.5)) * (1 - f * .4); else y = TAU * easeIO(clamp(f / .92, 0, 1)); o.ry += TAU * i + (b < 3 ? y * a : y); o.rz += .05 * a * (b < 3 ? y : 0); o.rx += .10 * a; o.pz += b === 3 ? .22 * a * Math.sin(Math.PI * clamp(f / .92, 0, 1)) : 0; break; }
    case 'bassdrop': { const m = Math.max(1, Math.round(beats() / 8)), x = m * p, i = Math.floor(x + 1e-9), u8 = fract(x), wi = clamp(u8 / .44, 0, 1), hold = sstep(.36, .47, u8) * (1 - sstep(.495, .51, u8)), v = u8 - .5, bl = v > 0 ? Math.exp(-v * 9) : 0, B = v > 0 ? fract(v * 8 + 1e-6) : 0, kick = v > 0 ? (B < .06 ? B / .06 : Math.exp(-(B - .06) * 6) * (1 - sstep(.8, 1, B))) : 0; o.ry += TAU * i + (v <= 0 ? -.55 * a * (1 - Math.pow(1 - wi, 2.2)) : (TAU + .55 * a) * (1 - Math.pow(1 - clamp(v / .30, 0, 1), 3)) - .55 * a); o.pz += a * (-.55 * sstep(0, 1, wi) * (v <= 0 ? 1 : Math.max(0, 1 - v * 40)) + (v > 0 ? .42 * bl * Math.min(1, v * 40) * Math.abs(Math.cos(Math.min(1, v / .30) * Math.PI)) + .14 * kick : 0)); const sc = 1 - .14 * a * hold + (v > 0 ? .07 * a * kick * (1 - bl) : 0); o.sx *= sc; o.sy *= sc; o.sz *= sc; if (v <= 0) { const tr = Math.pow(wi, 3) * a; o.px += .018 * tr * Math.sin(t * 95); o.py += .014 * tr * Math.sin(t * 121 + 1); } break; }
    case 'nod': { const B = beats(), ub = fract(B * p), e = ub < .22 ? easeIO(ub / .22) : 1 - easeIO((ub - .22) / .78); o.rx += .2 * a * e; o.py -= .05 * a * e; o.rz += .035 * a * Math.sin(TAU * Math.max(1, Math.round(B / 4)) * p); break; }
    case 'pulse': case 'heartbeat': case 'shake': {
      const B = beats() / (id === 'shake' ? 2 : 1), ub = fract(B * p), env = x => x < 0 ? 0 : x < .04 ? x / .04 : Math.exp(-(x - .04) * 9);
      if (id === 'pulse') { const s = 1 + .1 * a * env(ub); o.sx *= s; o.sy *= s; o.sz *= s; }
      else if (id === 'heartbeat') { const s = 1 + .09 * a * (env(ub) + .7 * env(ub - .2)); o.sx *= s; o.sy *= s; o.sz *= s; }
      else { const e = ub < .25 ? Math.sin(Math.PI * ub / .25) : 0, K = Math.round(D * 14); o.rz += .07 * a * e * Math.sin(TAU * K * p); o.px += .05 * a * e * Math.sin(TAU * (K + 3) * p); o.py += .03 * a * e * Math.cos(TAU * (K - 2) * p); }
      break;
    }
  }
}
/* what a motion does to the metal: landings and hits send a shock through it and flash */
let OWN_HIT = null;
function motionHits(t) {
  const D = S.ex.dur, p = t / D, id = S.anim.obj, a = S.anim.amt; if (a < .05 || (S.anim.custom && S.anim.custom.on) || !LOGO_GROUP) return; if (!OWN_HIT || OWN_HIT.g !== LOGO_GROUP) { OWN_HIT = hitsOf(LOGO_GROUP); OWN_HIT.g = LOGO_GROUP; }
  const H = OWN_HIT, n = cycles(BASE_CYC[id] || 1), u = fract(n * p), T = D / n, B = beats(), ub = fract(B * p + 1e-6) * D / B, h = LOGO_DIM.h / 2, w = LOGO_DIM.w / 2, z = LOGO_DIM.d / 2 + .3; H.k = .035 * Math.min(1.2, a);
  const land = (q, k) => { if (q < 0 || q > 1.6) return; H.shock(W3A.set(0, -h, 0), W3B.set(0, k, 0), q, 1.1); H.light(W3A.set(0, -h * 1.2, z), WHITE_L, .9, 1.1 * k * Math.exp(-q * 6)); }, face = (q, k, x = 0) => { if (q < 0 || q > 1.6) return; H.shock(W3A.set(x, 0, 0), W3B.set(0, 0, k), q, 1.0); H.light(W3A.set(x, 0, z + .2), WHITE_L, .9, .9 * k * Math.exp(-q * 7)); };
  if (id === 'bounce') land(u * T, .35); else if (id === 'toss') land((u - .8) * T, .5); else if (id === 'hang') land((u - .85) * T, .55); else if (id === 'heavy') land((u - .635) * T, 1.1); else if (id === 'spring') face((u - .43) * T, .7);
  else if (id === 'punch') face(ub, .5); else if (id === 'pulse' || id === 'heartbeat') face(ub, .28); else if (id === 'snap') face(ub, .25, (Math.floor(B * p + 1e-6) % 2 ? .5 : -.5) * w); else if (id === 'whip') { const m = Math.max(1, Math.round(B / 4)); face((fract(m * p) - .3) * D / m, .5); } else if (id === 'bassdrop') { const m = Math.max(1, Math.round(B / 8)); face((fract(m * p) - .5) * D / m, 1.1); }
}
const W3A = new THREE.Vector3(), W3B = new THREE.Vector3(), WHITE_L = new THREE.Color('#ffffff');
function camPose(t, c) {
  const D = S.ex.dur, p = t / D, id = S.anim.cam, m = S.ex.loop ? Math.max(1, Math.round(S.anim.camSpeed * D / 10)) : S.anim.camSpeed * D / 10;
  const u = fract(m * p), ramp = u < .82 ? easeIO(u / .82) : 1 - easeIO((u - .82) / .18);
  switch (id) {
    case 'orbit': c.az += TAU * m * p; break;
    case 'slow': c.az += .55 * Math.sin(TAU * m * p); c.el += .06 * Math.sin(TAU * 2 * m * p); break;
    case 'push': c.dist *= 1 - .28 * ramp; break;
    case 'pull': c.dist *= .74 + .3 * ramp; break;
    case 'drift': c.az += .14 * Math.sin(TAU * m * p); c.el += .07 * Math.sin(TAU * 2 * m * p + 1); c.ox += .08 * Math.sin(TAU * m * p + 2); c.oy += .05 * Math.sin(TAU * 3 * m * p); c.roll += .02 * Math.sin(TAU * 2 * m * p); break;
    case 'dolly': { const f = 32 + 22 * (.5 - .5 * Math.cos(TAU * m * p)); c.dist *= Math.tan(THREE.MathUtils.degToRad(16)) / Math.tan(THREE.MathUtils.degToRad(f / 2)); c.fov = f; break; }
    case 'tilt': c.el += .38 * Math.sin(TAU * m * p); break;
    case 'crane': c.el += .5 * ramp; c.oy += .25 * ramp; break;
    case 'cuts': { const B = beats(), N = S.ex.loop ? Math.max(1, Math.round(B / 2)) : B / 2, i = Math.floor(N * p + 1e-6), x = fract(N * p + 1e-6), V = [[0, 0, 1, 0], [-.75, .12, .62, .22], [.55, -.28, .85, 0], [.2, .5, .78, 0], [.95, .05, .58, -.25], [-.4, -.2, .7, .1], [0, .08, .5, 0], [-1.05, .25, .9, 0]], q = V[i % V.length], W = LOGO_DIM.w; c.az += q[0] + .10 * (x - .5) * (i % 2 ? 1 : -1); c.el += q[1]; c.dist *= q[2] * (1 - .05 * x); c.ox += q[3] * W * .7; break; }
    case 'closeups': { const W = LOGO_DIM.w, z = 1 - sstep(.60, .74, u) + sstep(.86, 1, u), v = u < .8 ? clamp(u / .70, 0, 1) : 0; c.ox += lerp(-.34, .30, v) * W * z; c.oy += .10 * LOGO_DIM.h * Math.sin(v * 5) * z; c.dist *= lerp(1, .40, z); c.az += lerp(-.55, .5, v) * z; c.el += .16 * Math.sin(v * 4) * z; break; }
    case 'hero': { const w = Math.sin(TAU * m * p); c.az += .8 * w; c.el -= .30 + .05 * Math.cos(2 * TAU * m * p); c.dist *= .92; c.roll += .05 * w; break; }
    case 'rush': { const N = Math.max(1, Math.round(beats() / 4)), v = fract(N * p), e = v < .12 ? easeIO(v / .12) : 1 - easeIO((v - .12) / .88); c.dist *= 1 - .36 * e; c.fov += 10 * Math.sin(Math.PI * clamp(v / .16, 0, 1)); c.az += .16 * (Math.floor(N * p) % 2 ? 1 : -1) * e; break; }
    case 'drone': { const w = TAU * m * p, W = LOGO_DIM.w; c.az += .85 * Math.sin(w); c.el += .36 * Math.sin(2 * w + .7) - .04; c.dist *= .84 - .22 * Math.cos(2 * w) * .8; c.ox += .16 * W * Math.sin(w + 1.2); c.oy += .10 * LOGO_DIM.h * Math.cos(2 * w); c.roll += -.24 * Math.cos(w) + .05 * Math.sin(2 * w); c.fov += 7 + 5 * Math.cos(2 * w); break; }
    case 'bullet': { const V = [[-.62, .06], [.62, .10]], e = easeIO(clamp(u / .22, 0, 1)) - easeIO(clamp((u - .5) / .22, 0, 1)), g = Math.sin(Math.PI * clamp(u / .22, 0, 1)) + Math.sin(Math.PI * clamp((u - .5) / .22, 0, 1)); c.az += lerp(V[0][0], V[1][0], e) + .14 * Math.sin(TAU * u); c.el += lerp(V[0][1], V[1][1], e) - .10 * g; c.dist *= .92 - .20 * g; c.roll += .10 * g * (u < .4 ? 1 : -1); c.fov += 9 * g; break; }
    case 'whippan': { const N = S.ex.loop ? Math.max(2, Math.round(beats() / 4) * 2) : beats() / 2, x = N * p + 1e-6, i = Math.floor(x), f = fract(x), V = [[-.55, .08, -.06], [.50, -.14, .05], [-.18, .30, .03], [.72, .12, -.07]], A = V[(((i - 1) % N + N) % N) % 4], C = V[(i % N) % 4], e = easeOutBack(clamp(f / .26, 0, 1)), q = Math.sin(Math.PI * clamp(f / .22, 0, 1)); c.az += lerp(A[0], C[0], e) + .05 * f; c.el += lerp(A[1], C[1], e); c.roll += lerp(A[2], C[2], e); c.fov += 6 * q; c.dist *= .95 - .05 * f * (1 - sstep(.9, 1, f)); break; }
    case 'snapzoom': { const N = Math.max(1, Math.round(beats() / 4)), v = fract(N * p + 1e-6) * 4, st = x => 1 - Math.pow(1 - clamp(x / .16, 0, 1), 3), z = v < 1 ? st(v) * .5 : v < 2 ? .5 + .5 * st(v - 1) : 1 - easeIO(clamp((v - 2) / 1.8, 0, 1)); c.dist *= 1 - .40 * z; c.roll += .035 * z * (Math.floor(N * p + 1e-6) % 2 ? 1 : -1); c.az += .12 * z * (Math.floor(N * p + 1e-6) % 2 ? -1 : 1); c.fov += 5 * ((v < .16 ? Math.sin(Math.PI * v / .16) : 0) + (v > 1 && v < 1.16 ? Math.sin(Math.PI * (v - 1) / .16) : 0)); break; }
    case 'spiral': c.az += TAU * m * p; c.el += .42 * Math.sin(TAU * m * p); c.dist *= 1 - .12 * Math.cos(TAU * m * p); break;
  }
}
/* "Make your own": keyframes on top of the presets */
const TRACKS = [['rotY', 'Turn', -720, 720, 'deg', 0], ['rotX', 'Tilt', -360, 360, 'deg', 0], ['posY', 'Height', -1.5, 1.5, 'dec2', 0], ['scale', 'Scale', 20, 250, 'pctv', 100], ['camOrbit', 'Cam orbit', -360, 360, 'deg', 0], ['camDist', 'Cam distance', 40, 250, 'pctv', 100]];
const EASES = [['linear', 'Linear'], ['inout', 'Ease in-out'], ['in', 'Ease in'], ['out', 'Ease out'], ['back', 'Overshoot'], ['step', 'Hold']];
function ease(e, x) { return e === 'inout' ? easeIO(x) : e === 'in' ? x * x * x : e === 'out' ? 1 - Math.pow(1 - x, 3) : e === 'back' ? easeOutBack(x) : e === 'step' ? (x < 1 ? 0 : 1) : x; }
function evalTrack(name, p) {
  const ks = (S.anim.custom.tracks[name] || []).slice().sort((a, b) => a.t - b.t); if (!ks.length) return null;
  if (ks.length === 1) return ks[0].v;
  const mode = S.anim.custom.mode, rotT = name === 'rotY' || name === 'rotX' || name === 'camOrbit';
  if (mode === 'pingpong') p = p < .5 ? p * 2 : 2 - p * 2;
  if (p <= ks[0].t && mode !== 'loop') return ks[0].v;
  if (p >= ks[ks.length - 1].t) {
    if (mode !== 'loop') return ks[ks.length - 1].v;
    const L = ks[ks.length - 1], F = ks[0]; let fv = F.v; if (rotT) fv += 360 * Math.round((L.v - F.v) / 360);
    const span = 1 - L.t + F.t; return span <= 1e-6 ? L.v : lerp(L.v, fv, ease(L.e, (p - L.t) / span));
  }
  if (p < ks[0].t) { const L = ks[ks.length - 1], F = ks[0]; let lv = L.v; if (rotT) lv -= 360 * Math.round((L.v - F.v) / 360); const span = 1 - L.t + F.t; return span <= 1e-6 ? F.v : lerp(lv, F.v, ease(L.e, (p + 1 - L.t) / span)); }
  for (let i = 0; i < ks.length - 1; i++) { const A = ks[i], B = ks[i + 1]; if (p >= A.t && p <= B.t) return lerp(A.v, B.v, ease(A.e, (p - A.t) / Math.max(1e-6, B.t - A.t))); }
  return ks[0].v;
}

/* ================================================================ one frame of the scene at time t */
let DIRTY = true, EXPORTING = false;
function baseDist() { return baseDistFor(CAM.aspect); }
/* the reveal of the logo at this moment (null = it simply stands there) */
let RV = null, RVFX = null, LK = [1, 1];
function stepReveal(t, D) {
  RV = null; if (S.reveal && REVEALS[S.reveal.id] && !OVR.freeze && !OVR.still) { const f = revealAt(S.reveal, t, D, S.ex.loop, LOGO_DIM); if (f.on) RV = f; }
  const k = RV ? [RV.main, RV.rim] : [1, 1]; if (k[0] !== LK[0] || k[1] !== LK[1]) { LK = k; lightLevels(); }
}
function drawReveal() {
  const on = !!RV, g = LOGO_GROUP, q = on && RV.g || {}; g.position.set(...(q.p || [0, 0, 0])); g.rotation.set(...(q.r || [0, 0, 0])); g.scale.set(...(q.s || [1, 1, 1])); g.visible = !on || RV.vis > 0;
  if (S.reveal && REVEALS[S.reveal.id]) for (const s of SEGS) s.group.traverse(o => { if (Array.isArray(o.material)) o.material.forEach(patchReveal); else if (o.material) patchReveal(o.material); });
  if (!on) { if (RVFX) RVFX.group.visible = false; applyReveal({...RV_OFF}, LOGO_DIM, RV0, '#fff', RVI); return; }
  if (!RVFX) { RVFX = makeRevealFx(); PIVOT.add(RVFX.group); }
  g.updateWorldMatrix(true, false); const bb = new THREE.Box3(); for (const s of SEGS) if (s.box) bb.union(s.box); if (!bb.isEmpty()) bb.getCenter(RV0); const col = new THREE.Color(revealColor(S.reveal));
  applyReveal(RV, LOGO_DIM, RV0, col, g.matrixWorld); RVFX.draw(RV, LOGO_DIM, col);
}
const RV0 = new THREE.Vector3(), RVI = new THREE.Matrix4(), RV_OFF = {on: false, w: [0, 0, 0, 0], k: 1, y: 1, cell: 0, edge: .1, eAmt: 0, lines: 0, t: 0};
function applyTime(t) {
  const D = S.ex.dur, p = ((t % D) + D) % D / D;
  const o = {rx: 0, ry: THREE.MathUtils.degToRad(S.obj.rot), rz: 0, px: 0, py: 0, pz: 0, sx: 1, sy: 1, sz: 1};
  if (S.anim.obj !== 'none') objPose(p * D, o);
  const c = {az: THREE.MathUtils.degToRad(S.view.az), el: THREE.MathUtils.degToRad(S.view.el), dist: baseDist() / S.obj.zoom, ox: 0, oy: 0, roll: 0, fov: 32};
  if (S.anim.cam !== 'still') camPose(p * D, c);
  if (S.anim.custom.on) {
    const g = n => evalTrack(n, p), d2r = THREE.MathUtils.degToRad; let v;
    if ((v = g('rotY')) != null) o.ry += d2r(v); if ((v = g('rotX')) != null) o.rx += d2r(v); if ((v = g('posY')) != null) o.py += v;
    if ((v = g('scale')) != null) { o.sx *= v / 100; o.sy *= v / 100; o.sz *= v / 100; }
    if ((v = g('camOrbit')) != null) c.az += d2r(v); if ((v = g('camDist')) != null) c.dist *= v / 100;
  }
  PIVOT.position.set(o.px, o.py, o.pz); PIVOT.rotation.set(o.rx, o.ry, o.rz, 'YXZ'); PIVOT.scale.set(o.sx, o.sy, o.sz);
  /* camera shake: sum of sines with whole cycles, so it loops */
  stepReveal(p * D, D); if (RV && RV.shake > .002) { const e = RV.shake * S.reveal.shake, x = RV.t * 24, n = v => Math.sin(x * 2.1 + v * 7.3) + .6 * Math.sin(x * 3.7 + v * 3.1); c.ox += .045 * e * n(1); c.oy += .055 * e * n(2); c.roll += .02 * e * n(3); c.dist *= 1 - .03 * e; }
  const sh = S.fx.cam.shake;
  if (sh > 0) { const K = Math.round(D * 3); c.az += sh * .025 * (Math.sin(TAU * K * p) + .5 * Math.sin(TAU * (2 * K + 1) * p)); c.el += sh * .02 * Math.sin(TAU * (K + 2) * p + 1); c.roll += sh * .012 * Math.sin(TAU * (K - 1) * p); }
  const el = clamp(c.el, -1.35, 1.35);
  CAM.fov = c.fov; CAM.updateProjectionMatrix();
  CAM.position.set(Math.sin(c.az) * Math.cos(el) * c.dist + c.ox, Math.sin(el) * c.dist + c.oy, Math.cos(c.az) * Math.cos(el) * c.dist);
  CAM.up.set(Math.sin(c.roll), Math.cos(c.roll), 0); CAM.lookAt(c.ox, c.oy, 0); CAM.position.y += lift();
  if (LED.sc) LED.sc.update(p, S.led.motion);
  if (WALL_TEX) WALL_TEX.offset.x = -fract(segCycles(1, 1) * p);
  SCENE.environmentRotation.y = LED.sc ? 0 : .5 * Math.sin(TAU * segCycles(1, 1) * p);
  hitReset(); motionHits(p * D); animateSegs(p); drawReveal(); animateSweep(p); animateCoils(p);
  animateAir(p); applyHits();
  /* contact shadow follows the footprint and height */
  PIVOT.updateMatrixWorld(true);
  if (LOGO_MESH && SHADOW.visible) {
    const bb = new THREE.Box3().setFromObject(LOGO_MESH), w = bb.max.x - bb.min.x, d = bb.max.z - bb.min.z, lift = Math.max(0, bb.min.y - FLOOR.y);
    SHADOW.scale.set(w * 1.15 + .3 + lift * .5, Math.max(.35, d * 1.3 + .3 + lift * .5), 1);
    SHADOW.position.x = (bb.min.x + bb.max.x) / 2; SHADOW.position.z = (bb.min.z + bb.max.z) / 2;
    SHADOW.material.opacity = S.bg.shadowAmt * clamp(1 - lift * .55, .25, 1) * (RV ? RV.vis * clamp(RV.k + .1, 0, 1) * clamp(RV.x * 3, 0, 1) : 1);
  }
  /* key light orbits a little with the camera so reflections stay alive */
  KEY.position.set(2.4 * Math.cos(c.az) + 4.6 * Math.sin(c.az), 4.8, 4.6 * Math.cos(c.az) - 2.4 * Math.sin(c.az));
  updatePost(p, c);
}

/* ================================================================ looks and post settings */
const LOOKS = [['clean', 'Clean'], ['cinematic', 'Cinematic'], ['dreamy', 'Dreamy'], ['vhs', 'Retro VHS'], ['cyber', 'Cyberpunk'], ['horror', 'Horror'], ['noir', 'Noir']];
const LOOK_DEF = {
  clean: {},
  cinematic: {grade: 'tealorange', contrast: .12, sat: -.05, vig: .35, grain: .05, letter: 1, bloom: .1, split: .5},
  dreamy: {grade: 'faded', contrast: -.1, sat: -.1, bloom: .6, fade: .35, vig: .15, tint: [1, .85, .95], tintAmt: .25},
  vhs: {grade: 'warm', contrast: .08, sat: .25, vhs: 1, ca: .5, grain: .15, vig: .3, bloom: .15},
  cyber: {grade: 'cool', contrast: .18, sat: .35, ca: .4, bloom: .55, tint: [1, .5, 1], tintAmt: .25, split: .6},
  horror: {grade: 'bleach', contrast: .3, sat: -.6, vig: .7, grain: .2, tint: [.75, 1, .8], tintAmt: .35, flicker: 1},
  noir: {contrast: .35, mono: 1, vig: .55, grain: .18, bloom: .1},
};
const GRADES = [['none', 'None'], ['tealorange', 'Teal & Orange'], ['warm', 'Warm'], ['cool', 'Cool'], ['faded', 'Faded film'], ['bleach', 'Bleach bypass'], ['vivid', 'Vivid'], ['mono', 'Black & White'], ['sepia', 'Sepia']];
const GRADE_DEF = {
  none: [[0, 0, 0], [1, 1, 1], [1, 1, 1]], tealorange: [[0, .02, .04], [1, 1, 1], [1.06, 1, .9]], warm: [[.02, .01, 0], [1, 1, 1], [1.08, 1, .88]], cool: [[0, .01, .04], [1, 1, 1], [.9, 1, 1.1]],
  faded: [[.08, .07, .08], [1.05, 1.05, 1.05], [.95, .95, .95]], bleach: [[0, 0, 0], [.9, .9, .9], [1.05, 1.05, 1.05]], vivid: [[0, 0, 0], [1, 1, 1], [1.04, 1.04, 1.04]], mono: [[0, 0, 0], [1, 1, 1], [1, 1, 1]], sepia: [[.04, .02, 0], [1, 1, 1], [1.08, .98, .8]],
};
const _flare = new THREE.Vector3();
function updatePost(p, c) {
  const fx = S.fx, L = LOOK_DEF[fx.look] || {}, k = fx.lookAmt, U = FINAL.uniforms, g = fx.grade, green = !!BG_KEY;
  const gd = GRADE_DEF[g.preset !== 'none' ? g.preset : (L.grade || 'none')] || GRADE_DEF.none, gk = g.preset !== 'none' ? 1 : k;
  U.uLift.value.set(...gd[0].map(v => v * gk)); U.uGamma.value.set(...gd[1].map(v => lerp(1, v, gk))); U.uGain.value.set(...gd[2].map(v => lerp(1, v, gk)));
  U.uContrast.value = g.contrast + (L.contrast || 0) * k;
  U.uSat.value = g.saturation + (L.sat || 0) * k + (g.preset === 'vivid' ? .3 : 0);
  U.uMono.value = Math.max((L.mono || 0) * k, g.preset === 'mono' || g.preset === 'sepia' ? 1 : 0);
  U.uSplit.value = (L.split || 0) * k + (g.preset === 'tealorange' ? .6 : 0);
  const lt = L.tint ? new THREE.Color(...L.tint) : null;
  if (g.tintAmt > 0 || g.preset === 'sepia') { U.uTint.value.set(g.preset === 'sepia' ? '#d9a066' : g.tint); U.uTintAmt.value = g.preset === 'sepia' ? .7 : g.tintAmt; }
  else if (lt) { U.uTint.value.copy(lt); U.uTintAmt.value = (L.tintAmt || 0) * k; } else U.uTintAmt.value = 0;
  U.uVig.value = green ? 0 : clamp(fx.vignette + (L.vig || 0) * k, 0, 1.2);
  U.uGrain.value = green ? 0 : fx.grain + (L.grain || 0) * k;
  U.uCA.value = fx.cam.ca + (L.ca || 0) * k;
  U.uVHS.value = (L.vhs || 0) * k;
  U.uFade.value = (L.fade || 0) * k;
  U.uLetter.value = green ? 0 : (L.letter || 0) * k;
  U.uFlicker.value = (L.flicker || 0) * k;
  U.uSeed.value = Math.floor(p * S.ex.dur * 30) % 997 + .123;
  U.uTime.value = p * S.ex.dur;
  /* lens flare sits where the key light is on screen */
  U.uFlare.value = fx.cam.flare * .9;
  if (fx.cam.flare > 0) { _flare.set(-2.5, 2.6, 2).applyAxisAngle(new THREE.Vector3(0, 1, 0), c.az * .5).project(CAM); U.uFlarePos.value.set(_flare.x * .5 + .5, _flare.y * .5 + .5); }
  R.toneMappingExposure = g.exposure; R.toneMapping = exactOn() ? THREE.CustomToneMapping : THREE.NeutralToneMapping;
  BLOOM.enabled = (!green || BG_KEY === 'black') && fx.bloom + (L.bloom || 0) * k > .01;
  const bl = fx.bloom + (L.bloom || 0) * k; BLOOM.strength = bl * 1.05; BLOOM.radius = .3 + Math.min(.35, bl * .25); BLOOM.threshold = 1.35 - Math.min(.75, Math.max(0, bl - .35) * 1.1);
  BOKEH.enabled = fx.cam.dof > .01;
  if (BOKEH.enabled) { BOKEH.uniforms.focus.value = CAM.position.length(); BOKEH.uniforms.aperture.value = fx.cam.dof * .006; BOKEH.uniforms.maxblur.value = .004 + fx.cam.dof * .012; BOKEH.uniforms.aspect.value = CAM.aspect; }
  const transp = !green && !OVR.opaque && (OVR.clear || S.bg.type === 'transparent');
  TAP.enabled = transp; U.uUseAlpha.value = transp ? 1 : 0; U.tAlpha.value = TAP.rt.texture;
  if (SCENE.fog) SCENE.fog.density = fx.fog * .09;
}

/* What the objects do to the logo in this frame: pushes, turns, squeezes, shocks, heat and light. Every coil, model and
   effect fills this in from the position in the loop alone, so preview and export match and the loop closes. */
const HIT = {p: new THREE.Vector3(), r: new THREE.Vector3(), q: 0, l: [], h: [], w: []}, GLOWS = [], HEATS = [], SHOCKS = []; let FXQ = 2;   /* 2 all of it, 1 without contact shade and mirror, 0 no shadows either: the preview steps down on slow devices */
function hitReset() { HIT.p.set(0, 0, 0); HIT.r.set(0, 0, 0); HIT.q = 0; HIT.l.length = HIT.h.length = HIT.w.length = 0; }
/* places are given in the space of `g`, the group of the object. o.k: how strongly it acts on the logo, o.b: how bright it is */
function hitsOf(g) {
  const o = {k: 1, b: 1, col: null, push(x, y, z = 0) { HIT.p.x += x * o.k; HIT.p.y += y * o.k; HIT.p.z += z * o.k; }, turn(x, y, z = 0) { HIT.r.x += x * o.k; HIT.r.y += y * o.k; HIT.r.z += z * o.k; },
    /* the whole logo turns, always in full; z: how far behind the logo the axis is */
    spin(x, y, z = 0, roll = 0) { HIT.r.x += x; HIT.r.y += y; HIT.r.z += roll; HIT.p.x += z * Math.sin(y); HIT.p.z += z * (Math.cos(y) - 1); }, squash(q) { HIT.q += q * o.k; },
    shock(p, d, t, r = .7) { if (t >= 0 && t < 1.6 && o.k > .01) HIT.w.push({g, p: p.clone(), d: d.clone().multiplyScalar(o.k), t, r}); }, heat(p, r, k) { if (k * o.k > .01) HIT.h.push({g, p: p.clone(), r, k: k * Math.min(1.3, o.k)}); }, light(p, c, r, k) { if (k * o.b > .004) HIT.l.push({g, p: p.clone(), c: o.col || c, r, k: k * o.b}); }};
  return o;
}
function applyHits() {
  const g = LOGO_GROUP, q = clamp(HIT.q, -.35, .35); { g.position.add(HIT.p); g.rotation.x += HIT.r.x; g.rotation.y += HIT.r.y; g.rotation.z += HIT.r.z; g.scale.x *= 1 + q * .55; g.scale.z *= 1 + q * .4; g.scale.y *= 1 - q; }
  PIVOT.updateMatrixWorld(true); FREE.updateMatrixWorld(true); GLOWS.length = HEATS.length = SHOCKS.length = 0;
  for (const l of HIT.l) GLOWS.push({p: l.g.localToWorld(l.p), c: l.c, r: l.r, k: l.k}); if (OVR.freeze) return;
  for (const h of HIT.h) HEATS.push({p: h.g.localToWorld(h.p), r: h.r, k: h.k}); for (const w of HIT.w) { const m = w.g.localToWorld(w.p.clone().add(w.d)); w.g.localToWorld(w.p); SHOCKS.push({p: w.p, d: m.sub(w.p), t: w.t, r: w.r}); }
}
const LOGO_MATS = new Set();
function shadePass(seed) {
  const f = S.fx.shade, q = EXPORTING ? 2 : FXQ, all = RV ? clamp(RV.k * 1.4 - .4, 0, 1) * clamp(RV.x * 3 - 1, 0, 1) : 1;
  for (const g of [LOGO_GROUP, COILS, FREE, FLY_GROUP]) tagSolid(g); if (LED.sc) tagSolid(LED.sc.group);
  const F = FRAME.isEmpty() ? null : FRAME, ext = Math.hypot(Math.max(LOGO_DIM.w / 2, AURA_EXT.x, F ? Math.max(-F.min.x, F.max.x) : 0), Math.max(LOGO_DIM.h / 2, AURA_EXT.y, F ? Math.max(-F.min.y, F.max.y) : 0)) * 1.02 + .35;
  SH.uShK.value.y = .75; SH.uShK.value.z = f.glow; setGlows(GLOWS); setHeat(HEATS); setShocks(SHOCKS);
  const front = COILS.children.length + FREE.children.length + FLY_GROUP.children.length > 0; LOGO_MATS.clear(); LOGO_GROUP.traverse(o => { for (const m of o.material ? [].concat(o.material) : []) if (m.isMeshStandardMaterial) LOGO_MATS.add(m); });
  mirrorScene(R, SCENE, CAM, {amt: front && q > 1 && !OVR.freeze ? f.mirror * all : 0, mats: LOGO_MATS, keep: [PIVOT, FREE, FLY_GROUP], hide: [LOGO_GROUP, ...(RVFX ? [RVFX.group] : [])], pivot: PIVOT, ex: LOGO_DIM.w / 2 + .75, ey: LOGO_DIM.h / 2 + .75, far: 2.6, size: LITE || (!EXPORTING && innerWidth < 900) ? 640 : 1024});
  shadeScene(R, SCENE, CAM, {w: Math.round(SIZE.w * SIZE.ss), h: Math.round(SIZE.h * SIZE.ss), shadow: q > 0 ? f.shadow * all : 0, contact: q > 1 ? f.contact * all : 0, dir: KEY.position, ext, soft: .34, map: LITE || (!EXPORTING && innerWidth < 900) ? 1024 : 2048, seed});
}
function drawScene(seed = 0) { if (LITE) { COMPOSER.writeBuffer = COMPOSER.renderTarget1; COMPOSER.readBuffer = COMPOSER.renderTarget2; } shadePass(seed); COMPOSER.render(); SH.uShK.value.x = SH.uShK.value.z = 0; SH.uOn.value.set(0, 0, 0, 0); }
/* Render one frame. `sub` sub-frames are blended for motion blur (shutter = mblur). */
function* frameSteps(t, sub, fps, shutter) {
  /* a phone draws every sub-frame a part of a pixel aside instead of drawing the picture larger: smooth edges for little memory */
  const jit = LITE > 0 && EXPORTING && sub > 1;
  if (sub <= 1 || (shutter < .02 && !jit)) { applyTime(t); drawScene(); present(COMPOSER.readBuffer.texture); return; }
  try {
    for (let k = 0; k < sub; k++) {
      const tk = t - shutter * (1 - (k + .5) / sub) / fps;
      if (jit) CAM.setViewOffset(SIZE.w, SIZE.h, (k + .5) / sub - .5, fract((k + 1) * .618034) - .5, SIZE.w, SIZE.h);
      applyTime(tk); drawScene(k);
      const src = COMPOSER.readBuffer.texture, dst = ACC[k % 2], prev = ACC[(k + 1) % 2];
      ACCQ.material.uniforms.a.value = k ? prev.texture : src; ACCQ.material.uniforms.b.value = src; ACCQ.material.uniforms.w.value = 1 / (k + 1);
      R.setRenderTarget(dst); ACCQ.render(R);
      if (k < sub - 1) yield k;
    }
  } finally { if (jit) CAM.clearViewOffset(); }
  present(ACC[(sub - 1) % 2].texture);
}
function renderFrame(t, sub = 1, fps = 30, shutter = S.fx.cam.mblur) { for (const k of frameSteps(t, sub, fps, shutter)); }
/* for videos. On a phone it waits after every sub-frame until the graphics chip is done, so the chip is never blocked for long */
async function renderFrameCalm(t, sub, fps) {
  if (!LITE) return renderFrame(t, sub, fps);
  const gl = R.getContext(); if (gl.isContextLost()) throw new Error(T('The phone ran out of graphics memory.'));
  for (const k of frameSteps(t, sub, fps, S.fx.cam.mblur)) await gpuIdle(gl);
  if (gl.isContextLost()) throw new Error(T('The phone ran out of graphics memory.'));
}
async function gpuIdle(gl) {
  const f = gl.fenceSync && gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0); if (!f) return sleep(4); gl.flush();
  for (let i = 0; i < 1500; i++) { await sleep(1); const q = gl.clientWaitSync(f, 0, 0); if (q !== gl.TIMEOUT_EXPIRED) break; } gl.deleteSync(f);
}
function present(tex) { PRES.material.uniforms.t.value = tex; R.setRenderTarget(null); PRES.render(R); }

/* ================================================================ type text -> 3D */
/* To add a font: put the .woff2 file next to index.html and add one line here:
   [id, label, style group, file(s), weight]. Khmer fonts list a Khmer file too.
   People can also add their own .ttf/.otf/.woff/.woff2 with "Add your own font".
   A sixth value 'edge' marks a font with long edges: the first and last letter of the name grow long blades by themselves (see edgeText). */
const FONTS = [
  ['rubik-wet-paint', 'Drip', 'Street', 'rubik-wet-paint-latin-400-normal.woff2'],
  ['rubik-bubbles', 'Bubbles', 'Fun', 'rubik-bubbles-latin-400-normal.woff2'],
  ['fredoka', 'Fredoka', 'Fun', 'fredoka-latin-700-normal.woff2', 700],
  ['shrikhand', 'Shrikhand', 'Fun', 'shrikhand-latin-400-normal.woff2'],
  ['pacifico', 'Pacifico', 'Script', 'pacifico-latin-400-normal.woff2'],
  ['lobster', 'Lobster', 'Script', 'lobster-latin-400-normal.woff2'],
  ['permanent-marker', 'Marker', 'Street', 'permanent-marker-latin-400-normal.woff2'],
  ['sedgwick-ave-display', 'Graffiti', 'Street', 'sedgwick-ave-display-latin-400-normal.woff2'],
  ['creepster', 'Creepy', 'Street', 'creepster-latin-400-normal.woff2'],
  ['rubik-glitch', 'Glitch', 'Street', 'rubik-glitch-latin-400-normal.woff2'],
  ['bungee', 'Bungee', 'Block', 'bungee-latin-400-normal.woff2'],
  ['rubik-mono-one', 'Mono Bold', 'Block', 'rubik-mono-one-latin-400-normal.woff2'],
  ['bowlby-one', 'Bowlby', 'Block', 'bowlby-one-latin-400-normal.woff2'],
  ['anton', 'Anton', 'Block', 'anton-latin-400-normal.woff2'],
  ['black-ops-one', 'Stencil', 'Block', 'black-ops-one-latin-400-normal.woff2'],
  ['abril-fatface', 'Fatface', 'Classic', 'abril-fatface-latin-400-normal.woff2'],
  ['unifrakturmaguntia', 'Gothic', 'Classic', 'unifrakturmaguntia-latin-400-normal.woff2'],
  ['righteous', 'Righteous', 'Retro', 'righteous-latin-400-normal.woff2'],
  ['audiowide', 'Audiowide', 'Retro', 'audiowide-latin-400-normal.woff2'],
  ['faster-one', 'Speed', 'Retro', 'faster-one-latin-400-normal.woff2'],
  ['monoton', 'Neon Lines', 'Retro', 'monoton-latin-400-normal.woff2'],
  ['press-start-2p', 'Pixel', 'Retro', 'press-start-2p-latin-400-normal.woff2'],
  ['koulen', 'Koulen ខ្មែរ', 'Khmer', ['koulen-latin-400-normal.woff2', 'koulen-khmer-400-normal.woff2']],
  ['moul', 'Moul ខ្មែរ', 'Khmer', ['moul-latin-400-normal.woff2', 'moul-khmer-400-normal.woff2']],
  ['krovaxe', 'Krovaxe', 'Metal', 'krovaxe.woff2', 400, 'edge'],
  ['zyvolt', 'Zyvolt', 'Metal', 'zyvolt.woff2', 400, 'edge'],
];
const FONT_LOADED = {};
/* Long-edge fonts keep their blade letters under their own codes: 0x250 left blade A-Z, 0x26A right blade A-Z, 0x284 tall middle spike A-Z,
   0x180 left blade 0-9, 0x18A right blade 0-9. mode: 'line' = first and last letter of the line, 'word' = of every word, 'off' = no blades.
   How the name is typed (big or small letters) does not matter; only a single capital between small letters (VorTeX) becomes a spike. */
function edgeText(line, mode) {
  const c = [...line], abc = q => /^[a-z]$/i.test(q || ''), can = q => /^[a-z0-9]$/i.test(q || ''), big = q => /^[A-Z]$/.test(q || '');
  const code = (q, a, d) => /[0-9]/.test(q) ? String.fromCharCode(d + +q) : String.fromCharCode(a + q.toLowerCase().charCodeAt(0) - 97);
  const o = c.map((q, i) => !abc(q) ? q : mode !== 'off' && big(q) && abc(c[i - 1]) && abc(c[i + 1]) && !big(c[i - 1]) && !big(c[i + 1]) ? code(q, 0x284, 0) : q.toLowerCase());
  if (mode === 'off') return o.join('');
  const put = (a, b) => { while (a < b && !can(c[a])) a++; while (b > a && !can(c[b])) b--; if (can(c[a])) o[a] = code(c[a], 0x250, 0x180); if (b > a) o[b] = code(c[b], 0x26A, 0x18A); };
  if (mode === 'word') { let a = -1; for (let i = 0; i <= c.length; i++) { const gap = i === c.length || /\s/.test(c[i]); if (!gap && a < 0) a = i; if (gap && a >= 0) { put(a, i - 1); a = -1; } } }
  else put(0, c.length - 1);
  return o.join('');
}
const fam = id => 'l3d-' + id;
async function ensureFont(f) {
  if (!f) return;
  if (FONT_LOADED[f[0]]) return FONT_LOADED[f[0]];
  const files = [].concat(f[3] || []);
  FONT_LOADED[f[0]] = Promise.all(files.map(file => {
    const kh = /khmer/.test(file), u = new URL('./' + file, import.meta.url).href;
    const ff = new FontFace(fam(f[0]), `url(${u}) format("woff2")`, {weight: String(f[4] || 400), unicodeRange: f[5] ? 'U+0-10FFFF' : kh ? 'U+1780-17FF,U+19E0-19FF,U+200C-200D,U+25CC' : 'U+0000-00FF,U+0131,U+0152-0153,U+02BB-02BC,U+02C6,U+02DA,U+02DC,U+2000-206F,U+20AC,U+2122,U+2212'});
    return ff.load().then(x => { document.fonts.add(x); }).catch(() => {});
  }));
  return FONT_LOADED[f[0]];
}
async function addUserFont(file) {
  const buf = await file.arrayBuffer(), id = 'user-' + cleanName(file.name), label = file.name.replace(/\.[a-z0-9]+$/i, '').slice(0, 18);
  const ff = new FontFace(fam(id), buf); await ff.load(); document.fonts.add(ff);
  if (!FONTS.find(f => f[0] === id)) FONTS.push([id, label, 'Yours', null]);
  FONT_LOADED[id] = Promise.resolve();
  const saved = (await IDB.get('fonts')) || []; if (!saved.find(s => s.id === id)) { saved.push({id, label, buf}); IDB.set('fonts', saved); }
  return id;
}
async function restoreUserFonts() {
  const saved = (await IDB.get('fonts')) || [];
  for (const s of saved) { try { const ff = new FontFace(fam(s.id), s.buf); await ff.load(); document.fonts.add(ff); if (!FONTS.find(f => f[0] === s.id)) FONTS.push([s.id, s.label, 'Yours', null]); FONT_LOADED[s.id] = Promise.resolve(); } catch (e) { /* skip broken */ } }
}
const TXT_DEF = {value: 'ROAR', font: 'rubik-wet-paint', fill: 'gradient', c1: '#ffffff', c2: '#9aa3b8', outline: 0, outlineColor: '#111114', fat: .15, spacing: 0, lineH: 1, slant: 0, upper: false, edge: 'line'};
/* how far apart two lines must be so that their ink never touches (a quarter-size trial drawing, column by column) */
function lineRoom(a, b, font, size, tx) {
  const q = 4, h = Math.ceil(size * 3 / q), mk = l => { const c = canvas(8, 8), x = c.getContext('2d', {willReadFrequently: true}), set = () => { x.font = font; try { x.letterSpacing = (tx.spacing * size) + 'px'; } catch (e) { } }; set(); const w = Math.ceil(x.measureText(l).width / q) + 8;
    c.width = w; c.height = h; set(); x.setTransform(1 / q, 0, 0, 1 / q, w / 2, h / 2); x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(l, 0, 0); return {w, d: x.getImageData(0, 0, w, h).data}; };
  const A = mk(a), B = mk(b), W = Math.max(A.w, B.w), low = new Float32Array(W).fill(-1e4), top = new Float32Array(W).fill(1e4), oa = (W - A.w) >> 1, ob = (W - B.w) >> 1;
  for (let x = 0; x < A.w; x++) for (let y = h - 1; y >= 0; y--) if (A.d[(y * A.w + x) * 4 + 3] > 60) { low[x + oa] = y; break; }
  for (let x = 0; x < B.w; x++) for (let y = 0; y < h; y++) if (B.d[(y * B.w + x) * 4 + 3] > 60) { top[x + ob] = y; break; }
  const g = Math.ceil(size * (.07 + tx.outline * .12) / q); let need = 0;
  for (let x = 0; x < W; x++) if (low[x] >= 0) for (let k = Math.max(0, x - g); k <= Math.min(W - 1, x + g); k++) need = Math.max(need, low[x] - top[k] + g);
  return need * q;
}
async function renderTextLogo() {
  const tx = S.text, f = FONTS.find(x => x[0] === tx.font) || FONTS[0];
  await ensureFont(f);
  const lines = String(tx.value || ' ').split('\n').slice(0, 5).map(l => tx.upper ? l.toUpperCase() : l).map(l => f[5] ? edgeText(l, tx.edge || 'line') : l).map(l => l || ' ');
  const fat = tx.fat * (f[5] ? .4 : 1);   /* long-edge fonts have needle tips and small gaps: Chunky is gentler there */
  const size = 260, weight = f[4] || 400, font = `${weight} ${size}px "${fam(f[0])}", "Arial Black", system-ui, sans-serif`;
  const m = canvas(8, 8).getContext('2d'); m.font = font; try { m.letterSpacing = (tx.spacing * size) + 'px'; } catch (e) { /* older browsers */ }
  const pad = size * (.35 + tx.outline * .15 + fat * .15), lh = size * 1.18 * tx.lineH;
  const widths = lines.map(l => m.measureText(l).width), at = [lh * .5]; for (let i = 1; i < lines.length; i++) at.push(at[i - 1] + (f[5] ? Math.max(lh, lineRoom(lines[i - 1], lines[i], font, size, tx)) : lh));
  const tall = at[at.length - 1] + lh * .5, W0 = Math.max(...widths) + pad * 2 + Math.abs(tx.slant) * tall, H0 = tall + pad * 2;
  const k = Math.min(1, 3600 / W0, 2400 / H0), c = canvas(W0 * k, H0 * k), x = c.getContext('2d');
  x.scale(k, k); x.font = font; try { x.letterSpacing = (tx.spacing * size) + 'px'; } catch (e) { }
  x.textAlign = 'center'; x.textBaseline = 'middle'; x.lineJoin = 'round'; x.lineCap = 'round';
  let fill = tx.c1;
  if (tx.fill === 'gradient') { const g = x.createLinearGradient(0, pad, 0, H0 - pad); g.addColorStop(0, tx.c1); g.addColorStop(1, tx.c2); fill = g; }
  lines.forEach((l, i) => {
    const cy = pad + at[i];
    x.save(); x.translate(W0 / 2, cy); x.transform(1, 0, -tx.slant, 1, 0, 0);
    const fatW = fat * size * .14, outW = tx.outline * size * .12;
    /* letters that move on their own are drawn one at a time with a hair-thin gap, so each becomes its own shape (joined scripts stay whole) */
    if (lettersOn() && !COMPLEX.test(l)) {
      const G = window.Intl && Intl.Segmenter ? [...new Intl.Segmenter(undefined, {granularity: 'grapheme'}).segment(l)].map(q => q.segment) : [...l]; x.textAlign = 'left'; let pre = '';
      for (const ch of G) {
        const gx = -widths[i] / 2 + (pre ? m.measureText(pre + ch).width - m.measureText(ch).width : 0); pre += ch; if (!ch.trim()) continue;
        x.globalCompositeOperation = 'destination-out'; x.lineWidth = fatW + outW * 2 + size * .034; x.strokeStyle = x.fillStyle = '#000'; x.strokeText(ch, gx, 0); x.fillText(ch, gx, 0); x.globalCompositeOperation = 'source-over';
        if (outW > 0) { x.lineWidth = fatW + outW * 2; x.strokeStyle = tx.outlineColor; x.strokeText(ch, gx, 0); }
        if (fatW > 0) { x.lineWidth = fatW; x.strokeStyle = fill; x.strokeText(ch, gx, 0); }
        x.fillStyle = fill; x.fillText(ch, gx, 0);
      }
      x.restore(); return;
    }
    if (outW > 0) { x.lineWidth = fatW + outW * 2; x.strokeStyle = tx.outlineColor; x.strokeText(l, 0, 0); }
    if (fatW > 0) { x.lineWidth = fatW; x.strokeStyle = fill; x.strokeText(l, 0, 0); }
    x.fillStyle = fill; x.fillText(l, 0, 0); x.restore();
  });
  return c;
}

/* ================================================================ UI */
const UI = {};
const TABS = [['object', 'Logo'], ['material', 'Material'], ['texture', 'Texture'], ['animation', 'Motion'], ['reveal', 'Reveal'], ['effect', 'Effects'], ['models', 'Models'], ['parts', 'Parts'], ['background', 'Backdrop'], ['led', 'LED'], ['export', 'Export']];
/* line icons and a short intro for every section */
const TAB_ICONS = {
  object: '<path d="M4 8l8-4 8 4-8 4zM4 8v8l8 4 8-4V8M12 12v8"/>', material: '<circle cx="12" cy="12" r="8.5"/><path d="M7 11a5.2 5.2 0 0 1 4-4"/>',
  texture: '<rect x="4" y="4" width="16" height="16" rx="2.5"/><path d="M4 14L14 4M4 20L20 4M10 20L20 10"/>', animation: '<path d="M3 17c3 0 3-10 7-10s3 10 11 10"/><circle cx="10" cy="7" r="2"/>',
  reveal: '<path d="M12 3v18M12 6H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h6"/><path d="M16 8l4 4-4 4M20 12h-5"/>', effect: '<path d="M12 3v4M12 17v4M3 12h4M17 12h4M5.6 5.6l2.9 2.9M15.5 15.5l2.9 2.9M18.4 5.6l-2.9 2.9M8.5 15.5l-2.9 2.9"/>',
  models: '<path d="M12 3l2.6 5.6 6.1.7-4.5 4.2 1.2 6L12 16.5l-5.4 3 1.2-6L3.3 9.3l6.1-.7z"/>', parts: '<rect x="4" y="4" width="7" height="7" rx="1.5"/><rect x="13" y="13" width="7" height="7" rx="1.5"/><path d="M13 7.5h4a2 2 0 0 1 2 2M11 16.5H7a2 2 0 0 1-2-2"/>',
  background: '<rect x="3.5" y="5" width="17" height="14" rx="2"/><path d="M4 16l4.5-4.5 4 4 2.5-2.5 5 4"/><circle cx="15.5" cy="9" r="1.3"/>', led: '<rect x="3.5" y="5" width="17" height="11" rx="1.5"/><path d="M8 9h.01M12 9h.01M16 9h.01M8 12h.01M12 12h.01M16 12h.01M9 20h6"/>',
  export: '<path d="M12 4v11M7.5 10.5L12 15l4.5-4.5M5 20h14"/>', help: '<circle cx="12" cy="12" r="9"/><path d="M9.6 9.3a2.5 2.5 0 1 1 3.5 2.7c-.8.4-1.1.9-1.1 1.700"/><path d="M12 16.8v.01"/>'};
const icon = k => `<svg class="ic" viewBox="0 0 24 24" aria-hidden="true">${TAB_ICONS[k]}</svg>`;
const TAB_HEAD = {
  object: ['Your logo', 'Add a picture or type text, pick a look, then shape it.'], material: ['Material', 'What the logo is made of, and the light it reflects.'], texture: ['Texture', 'A pattern on the surface.'],
  animation: ['Motion', 'How the logo, its letters and the camera move.'], reveal: ['Reveal', 'How the logo first appears, and how it leaves.'], effect: ['Effects', 'Glow, chains and wraps, particles and weather.'],
  models: ['3D models', 'Ready-made objects that go with your logo.'], parts: ['Parts', 'Style and move each piece of the logo on its own.'], background: ['Backdrop', 'What sits behind the logo, and the floor.'],
  led: ['LED visual', 'Moving visuals for big LED screens.'], export: ['Export', 'Choose a format and size, then save your video.']};
let TAB = 'object', KSEL = null, ACTIVE = false, ROOT = null;
const ICON = {play: '<svg width="18" height="18" viewBox="0 0 24 24"><path d="M7 4l13 8-13 8z" fill="currentColor"/></svg>', pause: '<svg width="18" height="18" viewBox="0 0 24 24"><rect x="5" y="4" width="5" height="16" rx="1.5" fill="currentColor"/><rect x="14" y="4" width="5" height="16" rx="1.5" fill="currentColor"/></svg>'};
const fmtV = (v, f) => {
  v = +v;
  switch (f) {
    case 'pct': return Math.round(v * 100) + '%'; case 'pctv': return Math.round(v) + '%'; case 'deg': return Math.round(v) + '°'; case 'x': return v.toFixed(2) + '×';
    case 's': return v.toFixed(v < 10 ? 1 : 0) + ' s'; case 'int': return String(Math.round(v)); case 'bpm': return Math.round(v) + ' BPM'; default: return v.toFixed(2);
  }
};
const H = {
  card: (t, b) => `<section class="l3c">${t ? `<h4>${esc(T(t))}</h4>` : ''}${b}</section>`,
  sl: (path, label, min, max, step, f = 'dec2', d = 0) => { const v = getP(S, path) ?? d; return `<div class="l3s"><div class="l3s-h"><span>${esc(T(label))}</span><output data-o="${path}">${fmtV(v, f)}</output></div><input type="range" data-set="${path}" data-f="${f}" min="${min}" max="${max}" step="${step}" value="${v}" style="--p:${(v - min) / (max - min) * 100}%" aria-label="${esc(T(label))}"></div>`; },
  seg: (path, opts) => `<div class="l3seg" role="group">${opts.map(([v, l, s]) => `<button type="button" data-pick="${path}" data-v="${v}"${typeof v === 'number' ? ' data-num="1"' : ''} class="${getP(S, path) === v ? 'on' : ''}">${esc(T(l))}${s ? `<small>${esc(T(s))}</small>` : ''}</button>`).join('')}</div>`,
  chips: (path, opts) => `<div class="l3chips">${opts.map(([v, l]) => `<button type="button" data-pick="${path}" data-v="${v}" class="${getP(S, path) === v ? 'on' : ''}">${esc(T(l))}</button>`).join('')}</div>`,
  togs: (base, opts) => `<div class="l3chips">${opts.map(([v, l]) => `<button type="button" data-tog="${base}.${v}" class="${getP(S, base + '.' + v) > 0 ? 'on' : ''}">${esc(T(l))}</button>`).join('')}</div>`,
  tg: (path, label) => `<label class="l3t"><input type="checkbox" data-set="${path}"${getP(S, path) ? ' checked' : ''}><span class="k"></span><span>${esc(T(label))}</span></label>`,
  col: (path) => `<label class="l3col"><input type="color" data-set="${path}" value="${getP(S, path)}"><span data-o="${path}">${esc(String(getP(S, path)).toUpperCase())}</span></label>`,
  desc: (t, d) => `<div class="l3desc"><b>${esc(T(t))}</b><span>${esc(T(d))}</span></div>`,
  sub: t => `<div class="l3sub">${esc(T(t))}</div>`,
  note: (t, c = '') => `<p class="l3note ${c}">${esc(T(t))}</p>`,
};
/* ---- small pictures on the buttons. Every sheet is a plain picture file next to index.html; if one is missing, its buttons
   show their names only. Moving sheets have one row per choice and PV_N pictures across; still sheets are 10 across. */
const PV_N = 14;
const PV = {
  obj: {f: 'pv-motion.jpg', keys: OBJ_ANIMS.flatMap(g => g[1].map(a => a[0])), n: PV_N}, let: {f: 'pv-letters.jpg', keys: LETTER_ANIMS.flatMap(g => g[1].map(a => a[0])), n: PV_N},
  cam: {f: 'pv-camera.jpg', keys: CAM_ANIMS.map(a => a[0]), n: PV_N}, rev: {f: 'pv-reveal.jpg', keys: REVEAL_GROUPS.flatMap(g => g[1]), n: PV_N},
  fx: {f: 'pv-effects.jpg', keys: [...LOOKS.map(a => 'look:' + a[0]), ...LIGHTS.map(a => 'light:' + a[0]), ...GRADES.map(a => 'grade:' + a[0]), ...LED_THEMES.map(a => 'led:' + a[0])]},
  /* the objects themselves, without the logo */
  ob: {f: 'pv-objects.jpg', keys: [...COIL_LIST.filter(a => !FEST_COIL.includes(a[0])).map(a => 'coil:' + a[0]), ...Object.keys(AURA_KINDS).flatMap(c => AURA_KINDS[c].filter(k => k[0]).map(k => `kind:${c}:${k[0]}`)), ...PART_LIST.map(a => 'part:' + a[0]), ...FLY_LIST.filter(a => !FEST_FLY.includes(a[0])).map(a => 'fly:' + a[0]), ...AURA_METALS.map(a => 'metal:' + a[0]), ...FEST_COIL.map(a => 'coil:' + a), ...FEST_FLY.map(a => 'fly:' + a)]},
  /* hands and other models: square pictures */
  hd: {f: 'pv-hands.jpg', sq: 1, keys: [...HAND_LIST.map(a => 'hand:' + a[0]), ...HOLDERS.map(a => 'hold:' + a[0]), ...LIB.hand.opts.filter(o => LIB.hand.pics[o[0]]).flatMap(o => (typeof o[2] === 'function' ? o[2]() : o[2]).map(a => LIB.hand.pics[o[0]] + a[0])), ...LIB_IDS.filter(i => LIB[i].kinds).flatMap(i => LIB[i].kinds.map(k => `mk:${i}:${k[0]}`))]},
};
/* seconds one round takes in the picture */
const PV_T = {obj: {tumble: 3, turntable: 3, spinfloat: 3, gyro: 2.8, speedspin: 2.6, showcase: 3, figure8: 3, circle: 3, bassdrop: 2.8, scratch: 2.2, slowmo: 2.6, bounce: 1.1, pulse: .9, heartbeat: 1.1, punch: 1.2, nod: .9, whip: 1.8, shake: 1.2}, let: {beat: 2, bars: 1.6, glitch: 1.2, keys: 2, wave: 1.8}, cam: {cuts: 4, whippan: 3.2, snapzoom: 2, rush: 2, closeups: 3.4, orbit: 3, spiral: 3}, rev: {}};
const PV_BAD = new Set();
function loadPics() { for (const k in PV) { const im = new Image(); im.onerror = () => { PV_BAD.add(k); if (ROOT) renderPane(); }; im.src = PV[k].f; } }
function picOf(sheet, key) {
  if (/^kind:\w+:$/.test(key)) key = 'coil:' + key.split(':')[1];   /* the first type is the coil's own picture */
  if (sheet === 'gel') { const g = GELS[key]; return `<i class="gel" style="background:${g ? `linear-gradient(90deg,${g[0]},#14151b 50%,${g[1]})` : '#14151b'}"></i>`; } if (key === 'metal:') key = 'metal:auto';
  const P = PV[sheet], i = P.keys.indexOf(key); if (i < 0 || PV_BAD.has(sheet)) return '';
  if (P.n) return `<i class="mv" style="background-image:url(${P.f});background-size:${P.n * 100}% ${P.keys.length * 100}%;background-position-y:${P.keys.length > 1 ? i * 100 / (P.keys.length - 1) : 0}%;--pt:${(PV_T[sheet] || {})[key] || 2.2}s${sheet === 'obj' || sheet === 'cam' ? ';--p0:15.38%' : ''}"></i>`;
  const rows = Math.ceil(P.keys.length / 10); return `<i${P.sq ? ' class="sq"' : ''} style="background-image:url(${P.f});background-size:1000% ${rows * 100}%;background-position:${(i % 10) * 100 / 9}% ${rows > 1 ? Math.floor(i / 10) * 100 / (rows - 1) : 0}%"></i>`;
}
H.pics = (path, opts, sheet, pre = '', tog = false) => `<div class="l3pics${PV_BAD.has(sheet) ? ' nopic' : ''}">${opts.map(([v, l]) => { const on = tog ? getP(S, path + '.' + v) > 0 : getP(S, path) === v; return `<button type="button" ${tog ? `data-tog="${path}.${v}"` : `data-pick="${path}" data-v="${v}"`} class="${on ? 'on' : ''}" aria-pressed="${on}">${picOf(sheet, pre + v)}<span>${esc(T(l))}</span></button>`; }).join('')}</div>`;
/* folding sections: closed ones show what is switched on */
let FOLD = {looks: 1}; try { FOLD = {...FOLD, ...JSON.parse(lsGet('l3d.fold') || '{}')}; } catch (e) { /* nothing saved */ }
H.fold = (id, t, sum, body) => { const o = !!FOLD[id]; return `<section class="l3c l3fold${o ? ' open' : ''}"><button type="button" class="l3fh" data-fold="${id}" aria-expanded="${o}"><b>${esc(T(t))}</b><span>${esc(sum || '')}</span><svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="M7 10l5 5 5-5"/></svg></button>${o ? `<div class="l3fb">${body()}</div>` : ''}</section>`; };
const onNames = (base, list) => { const on = list.filter(([v]) => getP(S, base + '.' + v) > 0).map(a => T(a[1])); return !on.length ? T('None') : on.length < 3 ? on.join(', ') : `${on[0]} +${on.length - 1}`; }, nameIn = (list, v) => T((list.find(a => a[0] === v) || ['', '–'])[1]);
function toast(msg, ms = 2600) { const t = UI.toast; if (!t) return; t.textContent = msg; t.classList.add('on'); clearTimeout(toast.h); toast.h = setTimeout(() => t.classList.remove('on'), ms); }
function busy(msg) { UI.busy.textContent = msg || ''; UI.busy.classList.toggle('on', !!msg); }

/* shuffle controls for the coils and aura that are switched on */
function varCard() {
  const V = S.fx.auraVar, on = COIL_LIST.filter(([id]) => S.fx.coils[id] > 0);
  return H.sub('Place and motion') + `<div class="l3row"><button type="button" class="l3btn sm acc" data-act="auraShuffle">${esc(T('Shuffle all'))}</button><button type="button" class="l3btn sm ghost" data-act="auraStd">${esc(T('Standard places'))}</button></div>` +
    on.map(([id, l]) => `<div class="l3vr"><span>${esc(T(l))}</span><select data-vmove="${id}" aria-label="${esc(T(l) + ' ' + T('motion'))}">${AURA_MOVES.map(([v, n]) => `<option value="${v}"${(V.move[id] || 'auto') === v ? ' selected' : ''}>${esc(T(v === 'auto' && !V.seed[id] ? 'Standard' : n))}</option>`).join('')}</select><button type="button" class="l3btn sm" data-act="auraShuffle" data-id="${id}">${esc(T('Shuffle'))}</button></div>`).join('') +
    `<div class="l3row l3tg2">${H.tg('fx.auraVar.place', 'Place')}${H.tg('fx.auraVar.scale', 'Size')}${H.tg('fx.auraVar.motion', 'Motion')}</div>` + H.sl('fx.auraVar.wild', 'How different', .1, 1, .01, 'pct') + H.sub('Places in one video') + H.seg('fx.auraVar.places', [[1, 'One'], [2, 'Two'], [3, 'Three'], [4, 'Four']]) + H.note('With two or more, every object moves to a new place during the video and the loop still closes.');
}
/* everything about one coil: its size and place, look and motion */
function coilCard() {
  const on = COIL_LIST.filter(([id]) => S.fx.coils[id] > 0); if (!on.length) return '';
  const h = H.sub('Tap one to change it') + `<div class="l3pics" id="l3Coil">${on.map(([id, l]) => `<button type="button" data-coil="${id}" class="${CSEL === id ? 'on' : ''}">${picOf('ob', AURA_KINDS[id] && coilSet(id).kind ? `kind:${id}:${coilSet(id).kind}` : 'coil:' + id)}<span>${esc(T(l))}</span></button>`).join('')}</div>`;
  if (!CSEL || !(S.fx.coils[CSEL] > 0)) return h + H.note('You can also tap an object on the stage. Then drag it, turn it or make it as small as you like.');
  const id = CSEL, it = coilSet(id), k = 'fx.auraPos.' + id, wrap = AURA_INFO.wraps.includes(id);
  return h + H.note(T(AURA_INFO.text[id] || '')) + (AURA_KINDS[id] ? H.sub('Type') + H.pics(k + '.kind', AURA_KINDS[id].map(a => a), 'ob', 'kind:' + id + ':') : '') + (id === 'kandi' ? `<label class="l3txt"><span>${esc(T('Word on the beads'))}</span><input type="text" maxlength="14" data-set="${k}.word" value="${esc(it.word || '')}" placeholder="${esc((S.text.on ? S.text.value : LOGO.name || 'LOVE').slice(0, 14))}"></label>` : '') + placeUI(k) + H.sub('Shape') + H.sl('fx.coils.' + id, wrap ? 'Thickness' : 'Weight', .05, 1, .01, 'pct') + H.sl(k + '.dist', 'Distance from the logo', 0, 2, .01, 'pct', 1) + H.sl(k + '.fit', wrap ? 'Loose or tight' : 'Space round the logo', .5, 2, .01, 'pct') +
    H.sub('Its own look') + H.pics(k + '.metal', [['', 'Same for all'], ...AURA_METALS], 'ob', 'metal:') + H.sl(k + '.bright', 'Brightness', .2, 2.5, .05, 'pct') + H.sl(k + '.glow', 'Glow', 0, 1.5, .01, 'pct') + H.tg(k + '.own', 'Its own glow colour') + (it.own ? `<div class="l3row">${H.col(k + '.col')}</div>` : '') +
    H.sub('Its own motion') + H.chips(k + '.enter', COIL_ENTERS) + H.sl(k + '.react', 'The logo reacts to it', 0, 2, .01, 'pct') + H.sl(k + '.beat', 'Jump on the beat', 0, 1, .01, 'pct') + H.sl(k + '.float', 'Float', 0, 1.5, .01, 'pct') + H.sl(k + '.turn', 'Turn round the logo', -3, 3, 1, 'x') + H.tg(k + '.follow', 'Moves with the logo') +
    `<div class="l3row"><button type="button" class="l3btn sm ghost" data-act="coilReset">${esc(T('Standard settings'))}</button></div>`;
}
/* settings for the particles and flying objects that are switched on */
function airCard(k, amounts) {
  if (!amounts) return '';
  const p = k === 'part', b = p ? 'fx.partSet.' : 'fx.flySet.', F = S.fx.flySet;
  return H.sub('How many') + amounts + H.sub('Size') + H.sl(p ? b + 'size' : 'fx.flySize', 'Size', .3, 2.5, .05, 'pct') +
    (p ? '' : H.sl(b + 'mix', 'Mix of small and big', 0, 1, .01, 'pct') + H.sub('Size effect') + H.chips(b + 'sizeFx', SIZE_FX) + (F.sizeFx !== 'steady' ? H.sl(b + 'sizeFxAmt', 'Size effect strength', 0, 1, .01, 'pct') : '')) +
    H.sub('Motion') + (p ? '' : H.chips(b + 'mode', FLY_MODES)) + H.sl(b + 'speed', 'Speed', .25, 3, .05, 'x') + (p ? '' : H.sl(b + 'spin', 'Spin', 0, 3, .05, 'x')) + H.sl(b + 'wind', 'Wind (left or right)', -1, 1, .01, 'dec2') +
    (p ? H.sub('Look') + H.sl(b + 'glow', 'Glow', .2, 2.5, .05, 'pct') + H.sl(b + 'blur', 'Focus blur', 0, 1.5, .01, 'pct') + (S.fx.parts.snow > 0 || S.fx.parts.storm > 0 || S.fx.parts.rain > 0 ? H.sl(b + 'land', 'Snow and water on the logo', 0, 1, .01, 'pct') : '') : H.sub('Look')) +
    H.tg(b + 'own', 'Choose the colour') + (getP(S, b + 'own') ? `<div class="l3row">${H.col(b + 'color')}</div>` : '') +
    `<div class="l3row" style="margin-top:12px"><button type="button" class="l3btn sm acc" data-act="airShuffle" data-id="${k}">${esc(T('Shuffle'))}</button><button type="button" class="l3btn sm ghost" data-act="airStd" data-id="${k}">${esc(T('Standard'))}</button></div>`;
}
const newSeed = () => 1 + Math.floor(Math.random() * 999999);
function shuffleAura(id) { const V = S.fx.auraVar; snap(); if (!V.place && !V.scale && !V.motion) V.place = V.scale = V.motion = true; for (const [k] of COIL_LIST) if (id ? k === id : S.fx.coils[k] > 0) { V.seed[k] = newSeed(); if (V.motion) delete V.move[k]; } onChange('fx.auraVar'); renderPane(); }
function shell() {
  ROOT.innerHTML = `
<div class="l3top">
  <svg class="l3mark" viewBox="0 0 30 30" aria-hidden="true"><rect x="3" y="2" width="18" height="24" rx="3" fill="#ff5d4a"/><rect x="9" y="5" width="18" height="24" rx="3" fill="none" stroke="#efeef3" stroke-width="2"/><path d="M15 12l7 5-7 5z" fill="#efeef3"/></svg>
  <div class="toolseg" role="tablist" aria-label="${esc(T('Tool'))}"><button type="button" data-tool="poster">${esc(T('PSD Poster'))}</button><button type="button" class="on" data-tool="3d">${esc(T('Logo 3D'))}</button></div>
  <div class="l3sp"></div>
  <button type="button" class="l3btn ghost l3hist" id="l3Help" title="${esc(T('Help'))}" aria-label="${esc(T('Help'))}">${icon('help')}</button><span class="l3vr"></span>
  <button type="button" class="l3btn ghost sm l3hist" id="l3Undo" title="${esc(T('Undo'))} (Ctrl/Cmd+Z)" aria-label="${esc(T('Undo'))}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8.5 5L4 9.5 8.5 14M4 9.5h10a5.5 5.5 0 0 1 0 11H9"/></svg><span>${esc(T('Undo'))}</span></button>
  <button type="button" class="l3btn ghost sm l3hist" id="l3Redo" title="${esc(T('Redo'))} (Ctrl/Cmd+Shift+Z)" aria-label="${esc(T('Redo'))}" disabled><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15.5 5L20 9.5 15.5 14M20 9.5H10a5.5 5.5 0 0 0 0 11h5"/></svg><span>${esc(T('Redo'))}</span></button>
  <span class="l3vr"></span><button type="button" class="l3btn acc" id="l3ExpTop">${icon('export')}${esc(T('Export'))}</button>
</div>
<div class="l3body">
  <section class="l3stage" id="l3Stage">
    <div class="l3frame" id="l3Frame">
      <canvas id="l3Cv" aria-label="${esc(T('3D preview. Drag to turn the view, pinch or scroll to zoom.'))}"></canvas>
      <div class="l3chip" id="l3Chip"></div>
      <div class="l3giz" id="l3Giz" hidden>${[['translate', 'Move', 'G'], ['rotate', 'Rotate', 'R'], ['scale', 'Scale', 'S']].map(([v, l, k]) => `<button type="button" data-act="giz" data-v="${v}" class="${v === 'translate' ? 'on' : ''}" title="${esc(T(l))} (${k})">${esc(T(l))}</button>`).join('')}<button type="button" data-act="gizDone" title="Esc">${esc(T('Done'))}</button></div>
      <button type="button" class="l3btn l3reset" id="l3Reset" title="${esc(T('Reset view'))}" aria-label="${esc(T('Reset view'))}" hidden><svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9V5a1 1 0 0 1 1-1h4M20 9V5a1 1 0 0 0-1-1h-4M4 15v4a1 1 0 0 0 1 1h4M20 15v4a1 1 0 0 1-1 1h-4"/><circle cx="12" cy="12" r="2.6"/></svg></button>
      <div class="l3drop">${esc(T('Drop your logo here'))}</div>
      <div class="l3busy" id="l3Busy"></div>
    </div>
    <div class="l3ctl"><button type="button" class="l3btn l3round" id="l3Play" aria-label="${esc(T('Play or pause'))}"></button><input type="range" id="l3Scrub" min="0" max="1000" value="0" aria-label="${esc(T('Time'))}"><span class="l3time" id="l3Time"></span></div>
  </section>
  <aside class="l3side"><nav class="l3tabs" id="l3Tabs" aria-label="${esc(T('Sections'))}">${TABS.map(([id, l]) => `<button type="button" data-tab="${id}">${icon(id)}<span>${esc(T(l))}</span></button>`).join('')}</nav><div class="l3scroll" id="l3Scroll">
    <header class="l3pt" id="l3Head"></header>
    <div class="l3seg" role="group" id="l3Src"><button type="button" data-src="image">${esc(T('Image'))}</button><button type="button" data-src="text">${esc(T('Type text'))}</button></div>
    <div id="l3SrcBox"></div>
    <div class="l3lh">${esc(T('Quick looks'))}</div><div class="l3presets" id="l3Presets"></div>
    <div id="l3Pane"></div>
  </div></aside>
</div>
<div class="l3toast" role="status" id="l3Toast"></div>
<input type="file" id="l3File" accept="image/png,image/webp,image/jpeg,image/gif,image/svg+xml,.png,.jpg,.jpeg,.webp,.svg" hidden>
<input type="file" id="l3BgFile" accept="image/*" hidden>
<input type="file" id="l3Model" accept=".glb,.gltf,.obj,.stl,.bin,.png,.jpg,.jpeg,.webp,model/gltf-binary,model/gltf+json" multiple hidden>
<input type="file" id="l3PicFile" accept="image/*" hidden>
<input type="file" id="l3TexFile" accept="image/*" multiple hidden>
<input type="file" id="l3Proj" accept=".logo3d,.json,application/json" hidden>
<input type="file" id="l3Style" accept="application/json,.json" hidden>
<input type="file" id="l3Font" accept=".ttf,.otf,.woff,.woff2,font/*" hidden>`;
  for (const id of ['Stage', 'Frame', 'Cv', 'Chip', 'Reset', 'Busy', 'Play', 'Scrub', 'Time', 'Scroll', 'Src', 'SrcBox', 'Presets', 'Tabs', 'Pane', 'Toast', 'File', 'BgFile', 'Style', 'Font', 'Undo', 'Redo', 'ExpTop', 'Model', 'Proj']) UI[id[0].toLowerCase() + id.slice(1)] = ROOT.querySelector('#l3' + id);
}

/* ---------------------------------------------------------------- side panel */
function renderSrc() {
  const text = !!S.text.on;
  UI.src.querySelectorAll('button').forEach(b => b.classList.toggle('on', (b.dataset.src === 'text') === text));
  if (!text) {
    UI.srcBox.innerHTML = `<div class="l3file"><img alt="" src="${LOGO.thumb || ''}"><div style="flex:1"><label class="l3btn wide" for="l3File">${esc(T('Choose a logo'))}</label><div class="nm">${esc(LOGO.name || T('Sample logo'))}${LOGO.vector && !S.text.on ? ' <span class="l3vec">SVG</span>' : ''}</div><div class="l3hint">${esc(T('PNG, JPG or SVG. An SVG logo gives the sharpest 3D edges.'))}</div></div></div>` +
      `<div class="l3seg" id="l3Exact" role="group" aria-label="${esc(T('How your picture looks in 3D'))}" style="margin-top:10px"><button type="button" data-act="exactOff" class="${exactOn() ? '' : 'on'}">${esc(T('3D material'))}</button><button type="button" data-act="exactOn" class="${exactOn() ? 'on' : ''}">${esc(T('Same as my picture'))}</button></div>` +
      `<div class="l3hint" style="margin:7px 2px 2px;font-size:12px;opacity:.62">${esc(T(exactOn() ? 'The front shows your picture with its own material, texture and colours, not changed by the lights.' : 'Want the look of your own file? Tap Same as my picture.'))}</div>`;
    return;
  }
  const tx = S.text, groups = [...new Set(['Metal', ...FONTS.map(f => f[2])])], edgy = (FONTS.find(f => f[0] === tx.font) || [])[5];
  FONTS.forEach(f => ensureFont(f).then(() => { const b = UI.srcBox.querySelector(`[data-font="${f[0]}"]`); if (!b) return; b.style.fontFamily = `"${fam(f[0])}"`; if (f[5]) { b.setAttribute('aria-label', f[1]); b.style.fontSize = '12.5px'; b.textContent = edgeText(f[1], 'line'); } }));
  UI.srcBox.innerHTML = H.card('Your text', `
    <textarea id="l3Txt" rows="2" maxlength="120" style="width:100%;min-height:64px;padding:12px 14px;border-radius:16px;border:1px solid rgba(255,255,255,.12);background:rgba(0,0,0,.35);font-size:20px;font-weight:700;resize:vertical" aria-label="${esc(T('Text'))}">${esc(tx.value)}</textarea>
    ${H.note('Press Enter for a new line (up to 5 lines). Khmer text works with the Khmer fonts.')}
    ${groups.map(g => H.sub(g) + `<div class="l3chips">${FONTS.filter(f => f[2] === g).map(f => `<button type="button" data-pick="text.font" data-v="${f[0]}" data-font="${f[0]}" class="${tx.font === f[0] ? 'on' : ''}" style="font-size:16px">${esc(f[1])}</button>`).join('')}</div>` + (g === 'Metal' && edgy ? H.sub('Long edges on the first and last letter') + H.seg('text.edge', [['line', 'Whole name'], ['word', 'Every word'], ['off', 'Off']]) : '')).join('')}
    <div class="l3row" style="margin-top:12px"><label class="l3btn sm" for="l3Font">${esc(T('Add your own font'))}</label></div>`) +
    H.card('Text style', `
    ${H.seg('text.fill', [['gradient', 'Gradient'], ['solid', 'Solid']])}
    <div class="l3row">${H.col('text.c1')}${tx.fill === 'gradient' ? H.col('text.c2') : ''}</div>
    ${H.sl('text.fat', 'Chunky', 0, 1, .01, 'pct')}
    ${H.sl('text.outline', 'Outline', 0, 1, .01, 'pct')}
    ${tx.outline > 0 ? `<div class="l3row" style="margin-bottom:8px">${H.col('text.outlineColor')}</div>` : ''}
    ${H.sl('text.spacing', 'Letter spacing', -.1, .4, .01, 'dec2')}
    ${H.sl('text.slant', 'Slant', -.4, .4, .01, 'dec2')}
    ${H.tg('text.upper', 'ALL CAPS')}
    ${H.note('Tip: the text colours show on the front when Object > Colour is set to Original Color.')}`);
}
/* pictures of the looks: looks.jpg, 4 across and 5 down, in the order of PRESETS. Without that file only the names show. */
function renderPresets() {
  UI.presets.innerHTML = LOOK_SHOW.map(id => { const i = LOOK_IDS.indexOf(id); return `<button type="button" class="l3look${PRESETS[id].fest ? ' two' : ''}" data-preset="${id}"><i style="background-position:${i % 4 / 3 * 100}% ${Math.floor(i / 4) / (LOOK_ROWS - 1) * 100}%"></i>${esc(T(PRESETS[id].n))}</button>`; }).join('') +
    `<button type="button" class="l3btn sm" data-preset="random">${esc(T('Surprise me'))}</button><button type="button" class="l3btn sm ghost" data-act="saveStyle">${esc(T('Save my style'))}</button><label class="l3btn sm ghost" for="l3Style">${esc(T('Load style'))}</label>${lsGet('l3d.myStyle') ? `<button type="button" class="l3btn sm ghost" data-act="myStyle">${esc(T('My style'))}</button>` : ''}<button type="button" class="l3btn sm ghost" data-act="resetAll">${esc(T('Reset'))}</button>`;
}
function renderTabs() {
  UI.tabs.querySelectorAll('button').forEach(b => { const on = b.dataset.tab === TAB; b.classList.toggle('on', on); b.setAttribute('aria-current', on); if (on && UI.tabs.scrollWidth > UI.tabs.clientWidth) UI.tabs.scrollLeft = b.offsetLeft - UI.tabs.clientWidth / 2 + b.offsetWidth / 2; });
  if (ROOT.dataset.tab === TAB) return;
  ROOT.dataset.tab = TAB; UI.scroll.scrollTop = 0; const [t, d] = TAB_HEAD[TAB]; UI.scroll.querySelector('#l3Head').innerHTML = `<h2>${esc(T(t))}</h2><p>${esc(T(d))}</p>`;
}
function edgeNote() {
  return H.note(S.obj.edge === 'auto' ? (LOGO.soft ? 'A glow or shadow was found around the logo. It is left out of the 3D shape so the letters stay apart.' : 'No glow or shadow found: the whole cut-out becomes 3D.') : S.obj.edge === 'solid' ? 'Only the solid part of the logo becomes 3D. Soft glow, shadows and faint edges are left out.' : 'Everything that is at least half visible becomes 3D, glow and shadow included.');
}
/* a soft fade at the end of the section bar says there is more to the side */
function tabFade() { const t = UI.tabs, m = t.scrollWidth - t.clientWidth; t.classList.toggle('ml', m > 4 && t.scrollLeft > 6); t.classList.toggle('mr', m > 4 && t.scrollLeft < m - 6); }
function renderPane() {
  renderTabs(); tabFade(); if (SCENE && keyId() !== BG_KEY) updateBackground();
  const f = PANES[TAB]; UI.pane.innerHTML = f ? f() : '';
  const h4 = UI.pane.querySelector('.l3c > h4'); if (h4 && h4.textContent.trim().toLowerCase() === T(TAB_HEAD[TAB][0]).toLowerCase()) h4.classList.add('dup');   /* the section title says it already */
  if (TAB === 'material') matThumbs();
  if (TAB === 'texture') { const todo = PATS.map(p => p[0]).filter(id => id !== 'none' && !PAT_CACHE[id]); const step = () => { const id = todo.shift(); if (!id) return; makePattern(id); const el = UI.pane.querySelector(`[data-pat="${id}"]`); if (el) el.style.backgroundImage = `url(${PAT_CACHE[id].thumb})`; setTimeout(step, 16); }; setTimeout(step, 30); }
  if (TAB === 'animation' && S.anim.sub === 'custom') drawKeys();
  onChange.lt = lettersOn();
  if (TAB === 'export') updExportUI();
}
const segSummary = i => { const p = SEG.parts[i], it = S.parts.items[p.key] || {}; const st = (SEG_STYLES.find(x => x[0] === it.style) || SEG_STYLES[0])[1], an = (SEG_ANIMS.find(x => x[0] === it.anim) || SEG_ANIMS[0])[1]; return `${T(st)} · ${T(an)}`; };
const PANES = {
  models() {
    const on = MSEGS.filter(u => S.models[u.id]);
    let h = H.card('Model library', H.note('Detailed 3D models that go with your logo. Tap one to add it, then move, turn and size it here or on the stage.') +
      [LIB_GROUPS[LIB_GROUPS.length - 1], ...LIB_GROUPS.slice(0, -1)].map(([g, l]) => H.sub(g) + `<div class="l3lib">${l.map(id => `<button type="button" data-act="lib" data-id="${id}"><i style="background-image:url(models.jpg);background-position:${libPos(id)}"></i><span>${esc(T(LIB[id].n))}</span></button>`).join('')}</div>`).join(''));
    return h + modelsPane(on.length ? 'On your stage' : 'Your own model');
  },
  parts() {
    const P = SEG.parts, n = P.length;
    let h = H.card('Parts', (n > 1 ? H.note(`${n} ${T('parts found')}: ${P.map(p => p.name).join(', ')}.`) : H.note('This logo was found as one piece. If it has separate elements (a chain, an object, a ring), raise Split thin details or use Fix parts by hand.')) +
      (n > 1 ? H.tg('parts.on', 'Shape and move parts separately') : '') +
      (n > 1 && S.parts.on ? `<div class="l3parts">${P.map((p, i) => `<button type="button" data-seg="${i}" class="${SEG.sel === i ? 'on' : ''}"><img alt="" src="${p.thumb}"><b><i style="background:${SEG_COLS[i % SEG_COLS.length]}"></i>${esc(p.name)}</b><small>${esc(segSummary(i))}</small></button>`).join('')}</div>` + H.note('Tap a part here or on the stage to change it.') : '') +
      H.sl('parts.split', 'Split thin details', 0, 1, .01, 'pct') +
      `<div class="l3row" style="margin-top:10px"><button type="button" class="l3btn sm" data-act="paintParts">${esc(T('Fix parts by hand'))}</button>${SEG.user ? `<button type="button" class="l3btn sm ghost" data-act="autoParts">${esc(T('Back to automatic'))}</button>` : ''}</div>`);
    if (n > 1 && S.parts.on && SEG.sel >= 0 && SEG.sel < n) {
      const pt = P[SEG.sel], k = 'parts.items.' + pt.key, it = getP(S, k), an = SEG_ANIMS.find(a => a[0] === it.anim) || SEG_ANIMS[0], line = ['tube', 'chain', 'beads'].includes(it.style);
      h += H.card(`${T('Part')}: ${pt.name}`,
        H.sub('3D shape') + H.chips(k + '.style', SEG_STYLES) + H.note(line ? 'Tube, Chain links and Beads follow the centre line of the part. They suit chains, wires, rings and swirls.' : 'Round makes the part soft and inflated. Tube, Chain links and Beads turn thin details into real 3D lines.') +
        H.sub('Motion') + H.chips(k + '.anim', SEG_ANIMS.filter(a => a[0] !== 'around' && (a[0] !== 'flow' || line)).map(a => [a[0], a[1]])) + H.desc(an[1], an[2]) +
        (it.anim !== 'none' ? (it.anim !== 'spin' && it.anim !== 'roll' && it.anim !== 'flow' ? H.sl(k + '.amt', 'Amount', 0, 2, .01, 'pct') : '') + H.sub('Speed') + H.seg(k + '.speed', [[.5, 'Slow'], [1, 'Normal'], [2, 'Fast'], [3, 'Faster']]) + H.sl(k + '.offset', 'Timing', 0, 1, .01, 'pct') : '') +
        ((pt.letters.length > 1 || S.parts.cut > 1) && pt.kind === 'text' ? H.tg(k + '.letters', 'Letters move one by one') + (it.letters ? H.sl(k + '.stagger', 'Delay between letters', 0, .25, .01, 'pct') : '') : '') +
        H.sub('Thickness') + H.sl(k + '.depth', 'Thickness', .2, 3, .01, 'x') + placeUI(k) +
        H.sub('Material') + H.chips(k + '.mat', [['', 'Same as logo'], ...MATS.filter(m => m.id !== 'original').map(m => [m.id, m.n])]) +
        H.tg(k + '.hide', 'Hide this part'));
      if (pt.kind === 'text' && it.letters) h += lettersCard();
    }
    return h + modelsPane();
  },
  object() {
    const m = matDef(S.mat.id);
    return colourCard(m) +
      H.card('Glowing sides', H.tg('obj.two', 'Sides in their own colour') + (S.obj.two ? (S.obj.shape === 'round' ? H.note('Choose Flat + bevel or Chisel to see the sides.') : '') + `<div class="l3row">${H.col('obj.side')}</div>` + H.sl('obj.glow', 'Glow', 0, 1, .01, 'pct') : '')) +
      H.card('Shape', H.seg('obj.shape', [['flat', 'Flat + bevel'], ['chisel', 'Chisel', 'sharp cut metal'], ['carved', 'Carved', 'a sharp ridge down every stroke'], ['round', 'Round', 'inflated, like a balloon']]) + H.sl('obj.depth', S.obj.shape === 'round' ? 'Puffiness' : 'Depth', .02, .8, .01) + H.sl('obj.smooth', 'Smoothness', 0, 1, .01, 'pct') + H.sl('obj.torn', 'Torn outline', 0, 1, .01, 'pct') + H.sl('obj.detail', 'Detail relief', 0, 1, .01, 'pct') + H.sl('obj.zoom', 'Zoom', .5, 2, .01, 'pct') + H.sl('obj.rot', 'Rotation', -180, 180, 1, 'deg')) +
      (S.text.on ? '' : H.card('Cut out', (LOGO.vector ? H.note('SVG vector logo: traced from a sharp high-resolution drawing, so edges and corners stay crisp.', 'ok') : '') +
        H.tg('obj.removeBg', 'Automatically remove background') + H.sl('obj.sens', 'Sensitivity', 1, 100, 1, 'int') +
        H.note(LOGO.hasAlpha ? 'This image already has a transparent background, so its own cut-out is used.' : 'This image has no transparency. The plain background around it (and inside letters) is removed by colour.', LOGO.hasAlpha ? 'ok' : '') +
        H.sub('Glow and shadow') + H.seg('obj.edge', [['auto', 'Auto'], ['solid', 'Leave out', 'only the solid logo becomes 3D'], ['keep', 'Keep', 'glow and shadow become part of the shape']]) +
        `<div id="l3EdgeNote">${edgeNote()}</div>`));
  },
  led() {
    const L = S.led, on = L.id !== 'none', th = LED_THEMES.find(t => t[0] === L.id);
    let h = H.card('LED Visual', H.note('Puts your logo inside a 3D set made for LED screens and stage walls, with balloons, props and an LED pixel wall. Every set loops perfectly.') +
      `<div class="l3chips" style="margin-bottom:8px"><button type="button" data-pick="led.id" data-v="none" class="${on ? '' : 'on'}">${esc(T('Off'))}</button></div>` + H.pics('led.id', LED_THEMES, 'fx', 'led:') +
      (th ? H.desc(th[1], th[2]) : ''));
    if (on) {
      h += H.card('Set', H.sl('led.props', 'Props', 0, 1, .01, 'pct') + H.sl('led.motion', 'Prop motion', 0, 1.5, .01, 'pct') + H.sl('led.dots', 'LED dots', 0, 1, .01, 'pct') + H.sl('led.glow', 'Screen brightness', .3, 2, .01, 'pct') +
        H.sub('Theme colours') + `<div class="l3row">${H.col('led.c1')}${H.col('led.c2')}</div><button type="button" class="l3btn sm ghost" data-act="ledCols">${esc(T('Back to theme colours'))}</button>`);
      h += H.card('Balloon letters', H.note('Foil balloon letters suit these sets: a Round shape with the Balloon Foil material. Type text works well too, for example HAPPY BIRTHDAY.') +
        `<div class="l3row"><button type="button" class="l3btn sm" data-act="ledBalloon">${esc(T('Make balloon letters'))}</button><button type="button" class="l3btn sm ghost" data-act="ledChrome">${esc(T('Chrome letters'))}</button></div>`);
    }
    return h + H.card('LED screen size', H.chips('ex.size', LED_SIZES) + H.note(`${T('Now')}: ${S.ex.w} × ${S.ex.h} px. ${T('Wide sizes fit LED walls. Exporting 3840 px wide needs a recent desktop browser.')}`));
  },
  background() {
    const b = S.bg;
    let extra = '';
    if (b.type === 'color') extra = `<div class="l3row">${H.col('bg.color')}</div>`;
    if (b.type === 'gradient') extra = H.seg('bg.gType', [['radial', 'Radial'], ['linear', 'Linear']]) + `<div class="l3row">${H.col('bg.g1')}${H.col('bg.g2')}</div>`;
    if (b.type === 'image') extra = `<label class="l3btn wide" for="l3BgFile">${esc(T(BG_IMG ? 'Change image' : 'Choose image'))}</label>` + H.note('The image fills the frame. It is not saved between visits, but a project file keeps it (Export tab).');
    if (b.type === 'transparent') extra = H.note('To keep the see-through background, choose Transparent or Green screen in the Export tab. A normal MP4 has no transparency, so it gets black.');
    return (S.led.id !== 'none' ? H.note('The LED Visual set is on, so it replaces this background (except Transparent).', 'ok') : '') + H.card('Type', H.seg('bg.type', [['transparent', 'Transparent'], ['color', 'Colour'], ['gradient', 'Gradient'], ['image', 'Image']]) + extra) +
      H.card('Floor', H.tg('bg.shadow', 'Shadow') + (b.shadow ? H.sl('bg.shadowAmt', 'Shadow strength', 0, 1, .01, 'pct') : '') +
        H.tg('bg.reflect', 'Mirror floor (reflection)') + (b.reflect ? H.sl('bg.reflectAmt', 'Reflection', 0, 1, .01, 'pct') + H.sl('bg.reflectBlur', 'Reflection blur', 0, 1, .01, 'pct') : ''));
  },
  material() {
    const grp = g => `<div class="l3tiles">${MATS.filter(m => m.g === g).map(m => `<button type="button" data-mat="${m.id}" class="${S.mat.id === m.id ? 'on' : ''}"><span class="sw" data-sw="${m.id}"></span>${esc(T(m.n))}</button>`).join('')}</div>`;
    return finishCard() + H.card('Material', H.sub('Basics') + grp('Basics') + H.sub('Metals') + grp('Metals') + H.sub('Special') + grp('Special')) +
      H.card('Fine tune', H.sl('mat.rough', 'Roughness', 0, 1, .01, 'pct') + H.sl('mat.metal', 'Metalness', 0, 1, .01, 'pct') + H.sl('mat.shine', 'Shine', 0, 1, .01, 'pct') + H.sl('mat.film', 'Rainbow film', 0, 1, .01, 'pct') + H.sl('mat.glow', 'Glow', 0, 1, .01, 'pct') +
        (S.obj.colorMode !== 'solid' && LOGO_TEX ? H.sl('mat.swipe', 'Dark reflection', 0, 1, .01, 'pct') + H.note('A dark reflection slides over the logo\'s own colours when it turns. Best on bright chrome artwork.') : '') + `<button type="button" class="l3btn sm ghost" data-act="matReset">${esc(T('Back to material defaults'))}</button>`);
  },
  texture() {
    const t = S.tex, on = t.id !== 'none', fine = isNew(t.id), tile = (id, n, sw) => `<button type="button" data-tex="${id}" class="${t.id === id ? 'on' : ''}">${sw}${esc(T(n))}</button>`;
    const none = tile('none', 'None', '<span class="sw sq" style="background:#6a6a72"></span>'), groups = [...new Set(TEXTURES.map(q => q.g))];
    return H.card('Your own texture', (OWN.tile ? `<div class="l3own"><span class="sw sq" style="background-image:url(${OWN.tile.thumb})"></span><span>${esc(OWN.names.split(',').map(k => T({col: 'colour', nrm: 'normal', rough: 'roughness', gloss: 'gloss', metal: 'metal', hei: 'height', glo: 'glow'}[k] || k)).join(', '))}</span>${t.id === 'own' ? '' : `<button type="button" class="l3btn sm" data-tex="own">${esc(T('Use it'))}</button>`}</div>` : '') +
        `<label class="l3btn wide" for="l3TexFile">${esc(T(OWN.tile ? 'Change texture' : 'Choose a picture or texture files'))}</label>` + (t.id === 'own' && OWN.tile ? `<label class="l3t"><input type="checkbox" data-mirror="1"${OWN.mirror ? ' checked' : ''}><span class="k"></span><span>${esc(T('Mirror the edges so it repeats without a line'))}</span></label>` : '') +
        H.note('One photo is enough. From a texture pack for Blender you can choose all the files together: colour, normal, roughness, metal and height.')) +
      (on ? H.card('Settings', H.sl('tex.scale', 'Scale', .5, 8, .1, 'x') + H.sl('tex.turn', 'Turn', -180, 180, 1, 'deg') + H.sl('tex.relief', 'Relief depth', 0, 1, .01, 'pct') + H.tg('tex.asColor', 'Show pattern as colour') + (fine && t.asColor ? H.sl('tex.cover', 'Cover the logo colour', 0, 1, .01, 'pct') + H.sl('tex.edge', 'Bright worn edges', 0, 1, .01, 'pct') : '') +
        H.note(fine ? 'At 0% the texture is mixed with the logo\'s own colour, at 100% only the texture is seen. Turn the colour off to keep just the bumps and the shine.' : 'Relief adds bumps that catch the light. "Show pattern as colour" also paints the pattern on.')) : '') +
      H.card('Textures', groups.map((g, i) => H.sub(g) + `<div class="l3tiles">${i ? '' : none}${TEXTURES.filter(q => q.g === g).map(q => tile(q.id, q.n, surfPic(q.id))).join('')}</div>`).join('')) +
      H.card('Simple patterns', `<div class="l3tiles">${PATS.slice(1).map(([id, n]) => tile(id, n, `<span class="sw sq" data-pat="${id}" style="${PAT_CACHE[id] ? `background-image:url(${PAT_CACHE[id].thumb})` : 'background:#45454d'}"></span>`)).join('')}</div>`);
  },
  animation() {
    const a = S.anim, on = animName(a.obj), cn = camName(a.cam), nk = Object.values(a.custom.tracks).reduce((s, l) => s + l.length, 0);
    let h = H.seg('anim.sub', [['object', 'Object', on[1]], ['camera', 'Camera', cn[1]], ['custom', 'Make Your Own', a.custom.on ? nk + ' ' + T('keys') : 'By hand']]);
    const none = (path, v) => `<div class="l3chips"><button type="button" data-pick="${path}" data-v="none" class="${v === 'none' ? 'on' : ''}">${esc(T('None'))}</button></div>`;
    const L = a.letters, ln = letterName(L.id); h = h.replace('<button type="button" data-pick="anim.sub" data-v="camera"', `<button type="button" data-pick="anim.sub" data-v="letters" class="${a.sub === 'letters' ? 'on' : ''}">${esc(T('Letters'))}<small>${esc(T(ln[1]))}</small></button>$&`);
    if (a.sub === 'object') {
      h += H.card('Now', H.desc(on[1], on[2]) + H.sl('anim.speed', 'Speed', .25, 3, .05, 'x') + H.sl('anim.amt', 'Intensity', 0, 2, .05, 'pct') + (['pulse', 'heartbeat', 'shake', 'punch', 'nod', 'snap', 'whip', 'glitch', 'groove', 'scratch', 'bassdrop'].includes(a.obj) || ['cuts', 'rush', 'whippan', 'snapzoom'].includes(a.cam) ? H.sl('anim.bpm', 'Beat', 60, 180, 1, 'bpm') : '') +
        H.note(S.ex.loop ? 'Perfect loop is on: the speed snaps to whole turns so the end meets the start.' : 'Perfect loop is off (Export tab): motion may jump when the video repeats.'));
      h += H.card('Object motion', none('anim.obj', a.obj) + OBJ_ANIMS.map(([g, l]) => H.sub(g) + H.pics('anim.obj', l, 'obj')).join(''));
    } else if (a.sub === 'letters') {
      const nl = SEGS.filter(q => q.u.gn).length, bt = ['beat', 'bars', 'glitch', 'keys'].includes(L.id);
      if (L.id !== 'none') h += H.card('Now', H.desc(ln[1], ln[2]) + (bt ? H.sl('anim.bpm', 'Beat', 60, 180, 1, 'bpm') : H.sl('anim.letters.speed', 'Speed', .25, 3, .05, 'x') + H.sl('anim.letters.gap', 'Delay between letters', 0, 1, .01, 'pct')) + H.sl('anim.letters.amt', 'Intensity', 0, 2, .05, 'pct') +
        (['bars', 'glitch', 'keys', 'gears', 'magnet', 'stairs', 'spread'].includes(L.id) ? '' : H.sub('Order') + H.chips('anim.letters.order', [['ltr', 'Left to right'], ['rtl', 'Right to left'], ['mid', 'From the middle'], ['random', 'Random']])) +
        H.note('This works together with the Object motion. For the clearest effect set Object to None or Gentle Sway.'));
      h += H.card('Letters move one by one', none('anim.letters.id', L.id) + LETTER_ANIMS.map(([g, l]) => H.sub(g) + H.pics('anim.letters.id', l, 'let')).join(''));
      h += lettersCard();
      h += H.note(L.id !== 'none' && nl < 2 ? 'Only one piece was found, so there are no separate letters to move. Typed text always works.' : 'Works best with typed text. In a picture, letters that touch are cut apart where they join.');
    } else if (a.sub === 'camera') {
      h += H.card('Now', H.desc(cn[1], cn[2]) + H.sl('anim.camSpeed', 'Speed', .25, 3, .05, 'x') + (['cuts', 'rush', 'whippan', 'snapzoom'].includes(a.cam) ? H.sl('anim.bpm', 'Beat', 60, 180, 1, 'bpm') : '') + H.note('Drag on the stage to set the starting angle. Pinch or scroll to zoom.')) + H.card('Camera motion', H.pics('anim.cam', CAM_ANIMS, 'cam'));
    } else {
      const c = a.custom;
      h += H.card('Make your own', H.tg('anim.custom.on', 'Use my keyframes') + H.note('Keyframes are added on top of the Object and Camera motion. Set those to None and Still for full control.') +
        `<div class="kf" id="l3Kf">${TRACKS.map(([id, l]) => `<div class="kf-row${KSEL && KSEL.tr === id ? ' on' : ''}" data-tr="${id}"><button type="button" data-ktr="${id}" class="${KSEL && KSEL.tr === id ? 'on' : ''}">${esc(T(l))}</button><div class="kf-lane" data-lane="${id}"></div></div>`).join('')}</div>
        <div class="l3row" style="margin-top:10px"><button type="button" class="l3btn sm" data-act="kAdd">${esc(T('+ Key at playhead'))}</button><button type="button" class="l3btn sm ghost" data-act="kDel"${KSEL && KSEL.i != null ? '' : ' disabled'}>${esc(T('Delete key'))}</button><button type="button" class="l3btn sm ghost" data-act="kClear">${esc(T('Clear track'))}</button></div>
        <div id="l3KInsp"></div>` +
        H.sub('When the video repeats') + H.seg('anim.custom.mode', [['loop', 'Loop'], ['pingpong', 'Ping-pong'], ['hold', 'Hold last']]) +
        H.note('Pick a track, move the playhead (stage slider), press "+ Key", then set its value. Drag diamonds left or right to change their time.'));
    }
    return h;
  },
  reveal() {
    const r = S.reveal, D = REVEALS[r.id], mv = ['gates', 'flips'].includes(r.id);
    let h = H.card('Logo reveal', (D ? H.desc(D.n, D.d) : H.note('Choose how your logo arrives at the start of the video. It works together with every motion, material and effect.')) + `<div class="l3chips"><button type="button" data-pick="reveal.id" data-v="none" class="${D ? '' : 'on'}">${esc(T('None'))}</button></div>` +
      REVEAL_GROUPS.map(([g, l]) => H.sub(g) + H.pics('reveal.id', l.map(i => [i, REVEALS[i].n]), 'rev')).join(''));
    if (!D) return h;
    h += H.card('Timing', `<button type="button" class="l3btn sm" data-act="rvPlay">${ICON.play} ${esc(T('Play the reveal'))}</button>` + H.sl('reveal.dur', 'Length of the reveal', .8, 6, .1, 's') + (mv ? H.sub('Order') + H.chips('reveal.order', [['mid', 'From the middle'], ['ltr', 'Left to right'], ['rtl', 'Right to left'], ['random', 'Random']]) : ''));
    h += H.card('How it leaves', H.chips('reveal.leave', [['reverse', 'Backwards'], ['fade', 'Dissolve'], ['flash', 'Flash away'], ['stay', 'Stays']]) + (r.leave === 'stay' ? H.note('The logo stays to the last frame. When the video repeats it cuts back to the start.') : H.sl('reveal.out', 'Length of the exit', .4, 4, .1, 's') + H.note('The first and last frame are both empty, so the video still loops.')));
    return h + H.card('Look', H.sl('reveal.amt', 'Strength of the light', 0, 2, .05, 'pct') + H.sl('reveal.shake', 'Camera hit', 0, 2, .05, 'pct') + H.tg('reveal.own', 'Choose the light colour') + (r.own ? `<div class="l3row">${H.col('reveal.color')}</div>` : '') +
      H.sub('Coils and 3D models') + H.seg('reveal.rest', [['after', 'Come after the logo'], ['there', 'Always there']]));
  },
  effect() {
    const fx = S.fx, act = (base, list, extra = '') => { const on = list.filter(([v]) => getP(S, base + '.' + v) > 0); return on.map(([v, l]) => H.sl(base + '.' + v, l, .05, 1, .01, 'pct')).join('') + extra; };
    return H.fold('looks', 'One-click looks', nameIn(LOOKS, fx.look), () => H.pics('fx.look', LOOKS, 'fx', 'look:') + (fx.look !== 'clean' ? H.sl('fx.lookAmt', 'Look strength', 0, 1, .01, 'pct') : '')) +
      H.fold('coils', 'Coils and aura', [...holders().map(u => S.models[u.id].name), onNames('fx.coils', COIL_LIST)].filter((x, i, a) => a.length < 2 || x !== T('None')).join(', '), () => holdUI() + AURA_GROUPS.map(([g, l]) => H.sub(g) + H.pics('fx.coils', l, 'ob', 'coil:', true)).join('') + (act('fx.coils', COIL_LIST) ? coilCard() + H.sub('All of them: brightness and glow') + H.sl('fx.auraBright', 'Brightness', .3, 2.5, .05, 'pct') + H.sl('fx.auraShine', 'Glow', 0, 1.5, .01, 'pct') + varCard() + H.sub('Material') + H.pics('fx.auraMetal', AURA_METALS, 'ob', 'metal:') + `<div style="margin-top:12px">${H.tg('fx.auraOwn', 'Choose the glow colour')}${fx.auraOwn ? `<div class="l3row">${H.col('fx.auraGlow')}</div>` : ''}</div>` : '') + H.note('You can choose more than one. They wrap or frame the logo and follow its animation. Bloom, looks, lighting and exposure work on them too, the same as on the logo. In the Blender export, wraps and lightning hold still and flames are left out.')) +
      H.fold('parts', 'Particles and weather', onNames('fx.parts', PART_LIST), () => PART_GROUPS.map(([g, l]) => H.sub(g) + H.pics('fx.parts', l, 'ob', 'part:', true)).join('') + airCard('part', act('fx.parts', PART_LIST))) +
      H.fold('fly', 'Flying objects', onNames('fx.fly', FLY_LIST), () => FLY_GROUPS.map(([g, l]) => H.sub(g) + H.pics('fx.fly', l, 'ob', 'fly:', true)).join('') + airCard('fly', act('fx.fly', FLY_LIST))) +
      H.fold('light', 'Lighting', nameIn(LIGHTS, fx.light), () => H.pics('fx.light', LIGHTS, 'fx', 'light:') + H.sl('fx.lightAmt', 'Light intensity', .2, 2, .01, 'pct')) +
      H.fold('grade', 'Colour grading', nameIn(GRADES, fx.grade.preset), () => H.pics('fx.grade.preset', GRADES, 'fx', 'grade:') + H.sl('fx.grade.exposure', 'Exposure', .3, 2, .01, 'pct') + H.sl('fx.grade.contrast', 'Contrast', -.6, .8, .01, 'dec2') + H.sl('fx.grade.saturation', 'Saturation', -1, 1, .01, 'dec2') +
        `<div class="l3row">${H.col('fx.grade.tint')}</div>` + H.sl('fx.grade.tintAmt', 'Tint', 0, 1, .01, 'pct')) +
      H.fold('camfx', 'Camera effects', ['dof', 'mblur', 'shake', 'ca', 'flare'].filter(k => fx.cam[k] > 0).map(k => T({dof: 'Depth of field', mblur: 'Motion blur', shake: 'Camera shake', ca: 'Chromatic aberration', flare: 'Lens flare'}[k])).slice(0, 2).join(', ') || T('None'), () => H.sl('fx.cam.dof', 'Depth of field', 0, 1, .01, 'pct') + H.sl('fx.cam.mblur', 'Motion blur', 0, 1, .01, 'pct') + H.sl('fx.cam.shake', 'Camera shake', 0, 1, .01, 'pct') + H.sl('fx.cam.ca', 'Chromatic aberration', 0, 1, .01, 'pct') + H.sl('fx.cam.flare', 'Lens flare', 0, 1, .01, 'pct')) +
      H.fold('shade', 'Shadows and reflections', T(fx.shade.shadow + fx.shade.contact + fx.shade.mirror > 0 ? 'On' : 'Off'), () => H.sl('fx.shade.shadow', 'Shadows between objects', 0, 1, .01, 'pct') + H.sl('fx.shade.contact', 'Contact shading', 0, 1.5, .01, 'pct') + H.sl('fx.shade.mirror', 'Objects mirrored in the logo', 0, 1.5, .01, 'pct') + H.sl('fx.shade.glow', 'Effects light the logo', 0, 1.5, .01, 'pct') + H.note('Coils, models and flying objects cast shadows on the logo, show up in its metal and light it. Slow phones show less of this in the preview, but the video always gets all of it.')) +
      H.fold('glow', 'Glow and atmosphere', `${T('Bloom')} ${Math.round(fx.bloom * 100)}%`, () => H.sl('fx.bloom', 'Bloom / volume glow', 0, 1.5, .01, 'pct') + H.sl('fx.bloomSafe', 'Keep the letters clear', 0, 1, .01, 'pct') + H.sl('fx.sweep', 'Shine sweep', 0, 1, .01, 'pct') + H.sl('fx.vignette', 'Vignette', 0, 1, .01, 'pct') + H.sl('fx.fog', 'Fog', 0, 1, .01, 'pct') + (fx.fog > 0 || fx.parts.smoke > 0 ? H.tg('fx.fogGlow', 'Fog takes the colour of the glow') : '') + H.sl('fx.grain', 'Film grain', 0, .5, .01, 'pct'));
  },
  export() {
    const e = S.ex, custom = e.size === 'custom';
    return H.card('Format', H.seg('ex.format', [['mp4', 'Video', 'MP4'], ['green', 'Green screen', 'MP4'], ['webm', 'Transparent', 'WebM'], ['png', 'Transparent', 'PNG frames']]) + (e.format === 'green' ? H.sub('Colour to remove later') + H.chips('ex.key', [['green', 'Green'], ['blue', 'Blue'], ['black', 'Black, keeps the glow']]) : '') + `<p class="l3note" id="l3Cap"></p>`) +
      H.card('Video size', H.chips('ex.size', SIZES) + H.sub('LED screens') + H.chips('ex.size', LED_SIZES.filter(x => x[0] !== '1920x1080')) + (custom ? `<div class="l3row" style="margin-top:10px"><input class="l3num" type="number" min="128" max="3840" step="2" data-set="ex.w" value="${e.w}" aria-label="${esc(T('Width'))}"> × <input class="l3num" type="number" min="128" max="3840" step="2" data-set="ex.h" value="${e.h}" aria-label="${esc(T('Height'))}"> px</div>` : '')) +
      H.card('Render quality', H.seg('ex.render', [['standard', 'Standard', 'fast'], ['high', 'High', 'smooth edges'], ['ultra', 'Ultra', 'slow, best']]) +
        (PHONE ? `<p class="l3note">${esc(T(LITE > 1 ? 'Phone safe mode is on: the page was closed by the phone last time, so it now uses as little memory as possible.' : 'Phone mode: videos use small memory so the page stays open. Keep this page open and the screen on until the video is ready.'))}${LITE > 1 ? ` <button type="button" class="l3btn sm ghost" data-act="safeOff">${esc(T('Turn off safe mode'))}</button>` : ''}</p>` + (e.w * e.h > 2.4e6 || e.format === 'png' ? `<p class="l3note">${esc(T(e.format === 'png' ? 'PNG frames need a lot of memory. On a phone keep it to a few seconds, or use a computer.' : 'This size is large for a phone. If the page restarts, choose 1080 px or use a computer.'))}</p>` : '') : '') +
        H.note(PHONE ? {standard: 'Three passes per frame. Quick.', high: 'Five passes per frame for smooth edges and motion blur.', ultra: 'Eight passes per frame. Slow, best edges.'}[e.render] : {standard: 'One sample per pixel, light motion blur. Quick.', high: 'Renders 1.5× larger and filters down, 6-sample motion blur, sharper reflections.', ultra: 'Renders 2× larger, 10-sample motion blur and full-quality reflections, like an offline render. Slow on phones.'}[e.render]) +
        H.sub('Video bitrate') + H.seg('ex.quality', [['low', 'Low'], ['medium', 'Medium'], ['high', 'High'], ['max', 'Max']])) +
      H.card('Duration and loop', H.sl('ex.dur', 'Duration', 2, 30, 1, 's') + H.tg('ex.loop', 'Make it a perfect loop') + H.note('Perfect loop: every motion makes whole cycles, so the last frame flows into the first.') + H.sub('Frame rate') + H.seg('ex.fps', [[24, '24 fps'], [30, '30 fps'], [60, '60 fps']])) +
      H.card('Export', `<button type="button" class="l3btn acc wide" id="l3Go" style="min-height:52px;font-size:16px">${esc(T('Export video'))}</button>
        <div class="l3prog"><i id="l3Bar"></i></div><p class="l3note" id="l3Stat">${esc(T('Ready.'))}</p>
        <div class="l3row"><button type="button" class="l3btn sm" data-act="png">${esc(T('Save PNG still'))}</button><button type="button" class="l3btn sm" data-act="loopCheck">${esc(T('Check loop'))}</button><button type="button" class="l3btn sm ghost" id="l3Cancel" hidden>${esc(T('Cancel'))}</button></div>
        <div class="l3out" id="l3Out"></div>`) +
      H.card('All sizes at once', H.note('Makes one video after the other in every size you pick, and saves each one.') + `<div class="l3chips">${SIZES.filter(x => x[0] !== 'custom').map(([v, l]) => `<button type="button" data-act="manyT" data-v="${v}" class="${e.many.includes(v) ? 'on' : ''}">${esc(T(l))}</button>`).join('')}</div><button type="button" class="l3btn" id="l3Many" style="margin-top:12px" ${e.many.length ? '' : 'disabled'}>${esc(T('Export these sizes'))} (${e.many.length})</button>`) +
      H.card('Blender', `<p class="l3note">${esc(T('Open your 3D logo in Blender: logo.glb (every part its own object, with materials, the camera and the animation), studio.hdr (the same studio reflections) and setup_blender.py, which sets up lights, floor, glow and render settings for you.'))}</p>
        <button type="button" class="l3btn" data-act="blender">${esc(T('Export for Blender (.glb + script)'))}</button>`) +
      H.card('Project', `<p class="l3note">${esc(T('Save everything in one file: your logo, parts, 3D models and all settings. Open it later, or on another computer or phone, and keep editing.'))}</p>
        <div class="l3row"><button type="button" class="l3btn sm" data-act="saveProj">${esc(T('Save project'))}</button><label class="l3btn sm" for="l3Proj">${esc(T('Open project'))}</label></div>`);
  },
};

/* material sphere thumbnails, rendered once with the real materials and studio light */
let MAT_THUMB = {}; let thumbBusy = false;
try { MAT_THUMB = JSON.parse(lsGet('l3d.matThumbs.v1') || '{}') || {}; } catch (e) { MAT_THUMB = {}; }
function paintThumbs() { UI.pane.querySelectorAll('[data-sw]').forEach(el => { if (MAT_THUMB[el.dataset.sw]) el.style.backgroundImage = `url(${MAT_THUMB[el.dataset.sw]})`; }); }
function matThumbs() {
  paintThumbs();
  if (thumbBusy || !R) return;
  const need = MATS.filter(m => !MAT_THUMB[m.id]); if (!need.length) return;
  thumbBusy = true;
  const sc = new THREE.Scene(); sc.environment = envFor('studio');
  const cam = new THREE.PerspectiveCamera(30, 1, .1, 10); cam.position.set(0, 0, 3.9);
  const key = new THREE.DirectionalLight(0xffffff, 2); key.position.set(2, 3, 4); sc.add(key);
  const sph = new THREE.Mesh(new THREE.SphereGeometry(1, 40, 28)); sc.add(sph);
  const c2 = canvas(96, 96), x2 = c2.getContext('2d');
  /* one sphere per step, so the page never freezes */
  const step = () => {
    const m = need.shift();
    if (!m || !ACTIVE || EXPORTING) { sph.geometry.dispose(); thumbBusy = false; lsSet('l3d.matThumbs.v1', JSON.stringify(MAT_THUMB)); return; }
    const keep = {id: S.mat.id, rough: S.mat.rough, metal: S.mat.metal, shine: S.mat.shine, cm: S.obj.colorMode, col: S.obj.color, tex: S.tex.id, ac: S.tex.asColor};
    keep.film = S.mat.film; keep.gl = S.mat.glow; S.mat.film = S.mat.glow = 0; S.obj.colorMode = 'solid'; S.tex.id = 'none'; S.tex.asColor = false; S.mat.id = m.id; Object.assign(S.mat, m.p); S.obj.color = m.orig ? '#ffffff' : m.base;
    const M = makeMaterial('face');
    Object.assign(S.mat, {id: keep.id, rough: keep.rough, metal: keep.metal, shine: keep.shine, film: keep.film, glow: keep.gl}); S.obj.colorMode = keep.cm; S.obj.color = keep.col; S.tex.id = keep.tex; S.tex.asColor = keep.ac;
    if (m.orig) { const g = canvas(64, 64), gx = g.getContext('2d'); if (gx.createConicGradient) { const cg = gx.createConicGradient(0, 32, 32); ['#ff4d4d', '#ffd84d', '#4dff88', '#4dd2ff', '#8a4dff', '#ff4dd2', '#ff4d4d'].forEach((c, i, a) => cg.addColorStop(i / (a.length - 1), c)); gx.fillStyle = cg; } else gx.fillStyle = '#ff8a4d'; gx.fillRect(0, 0, 64, 64); M.map = new THREE.CanvasTexture(g); M.map.colorSpace = THREE.SRGBColorSpace; }
    sph.material = M;
    const save = {w: SIZE.w, h: SIZE.h, ss: SIZE.ss};
    R.setSize(96, 96, false); R.setRenderTarget(null); R.setClearColor(0, 0); R.clear(); R.render(sc, cam);
    x2.clearRect(0, 0, 96, 96); x2.drawImage(R.domElement, 0, 0); MAT_THUMB[m.id] = c2.toDataURL('image/webp', .85);
    if (M.map) M.map.dispose(); M.dispose();
    setRenderSize(save.w, save.h, save.ss); DIRTY = true;
    if (TAB === 'material') paintThumbs();
    setTimeout(step, 30);
  };
  setTimeout(step, 50);
}

/* keyframe lanes */
function drawKeys() {
  const kf = UI.pane.querySelector('#l3Kf'); if (!kf) return;
  const p = tNow / S.ex.dur;
  kf.querySelectorAll('[data-lane]').forEach(lane => {
    const tr = lane.dataset.lane, ks = S.anim.custom.tracks[tr];
    lane.innerHTML = ks.map((k, i) => `<i class="kf-d${KSEL && KSEL.tr === tr && KSEL.i === i ? ' on' : ''}" data-k="${i}" style="left:${k.t * 100}%"></i>`).join('') + `<i class="kf-ph" style="left:${p * 100}%"></i>`;
  });
  const ins = UI.pane.querySelector('#l3KInsp');
  if (ins) {
    const k = KSEL && KSEL.i != null ? S.anim.custom.tracks[KSEL.tr][KSEL.i] : null, d = KSEL && TRACKS.find(x => x[0] === KSEL.tr);
    ins.innerHTML = k ? `<div style="margin-top:12px">${H.desc(d[1] + ' · ' + T('key at') + ' ' + (k.t * S.ex.dur).toFixed(2) + ' s', 'Set the value and the easing into the next key.')}
      <div class="l3s"><div class="l3s-h"><span>${esc(T('Value'))}</span><output id="l3KVo">${fmtV(k.v, d[4])}</output></div><input type="range" id="l3KV" min="${d[2]}" max="${d[3]}" step="${d[4] === 'dec2' ? .01 : 1}" value="${k.v}" style="--p:${(k.v - d[2]) / (d[3] - d[2]) * 100}%"></div>
      <label class="l3row" style="gap:10px"><span>${esc(T('Easing'))}</span><select class="l3sel" id="l3KE">${EASES.map(([v, l]) => `<option value="${v}"${k.e === v ? ' selected' : ''}>${esc(T(l))}</option>`).join('')}</select></label></div>` : '';
  }
}
function movePlayheads() { const kf = UI.pane && UI.pane.querySelector('#l3Kf'); if (!kf) return; const p = tNow / S.ex.dur * 100; kf.querySelectorAll('.kf-ph').forEach(e => e.style.left = p + '%'); }

/* ---------------------------------------------------------------- state changes */
const JOBS = new Set(); let jobT = 0, JOB_ON = 0;
function schedule(job, delay = 60) { JOBS.add(job); clearTimeout(jobT); jobT = setTimeout(runJobs, delay); }
async function runJobs() {
  const j = new Set(JOBS); JOBS.clear(); JOB_ON++;
  try {
    if (j.has('text')) { const c = await renderTextLogo(); LOGO.src = c; LOGO.name = (S.text.value || 'text').split('\n')[0]; j.add('cut'); }
    if (j.has('cut')) { if (!prepareLogo()) return; updateLogoTexture(); traceLogo(); j.add('geo'); j.add('mat'); renderSrcThumb(); if (TAB === 'parts') renderPane(); const en = document.getElementById('l3EdgeNote'); if (en) en.innerHTML = edgeNote(); }
    if (j.has('detect')) { detectParts(); j.add('geo'); if (TAB === 'parts') renderPane(); }
    if (j.has('geo')) rebuildMesh();
    if (j.has('models')) syncModels();
    if (j.has('frame') && !j.has('geo')) placeFloor();
    if (j.has('mat')) { try { await loadPhoto(S.tex.id); } catch (e) { console.warn(e); toast(T('The texture picture is missing. Upload this file next to index.html:') + ` tx-${S.tex.id}.jpg`, 6000); } updateMaterials(); }
    if (j.has('led') || (S.led.id !== 'none' && (j.has('geo') || j.has('cut')))) buildLedScene();
    if (j.has('bg')) updateBackground();
    if (j.has('coils')) buildCoils();
    if (j.has('parts')) buildParticles();
    if (j.has('fly')) buildFlyers();
    if (j.has('light')) applyLighting();
    if (j.has('size')) layout();
    updateInfo();
  } catch (e) { console.error(e); toast(e.message || T('Something went wrong with this image.'), 5000); } finally { JOB_ON--; }
  DIRTY = true;
}
function renderSrcThumb() { const im = UI.srcBox && UI.srcBox.querySelector('.l3file img'); if (im) im.src = LOGO.thumb; const nm = UI.srcBox && UI.srcBox.querySelector('.l3file .nm'); if (nm) nm.innerHTML = esc(LOGO.name) + (LOGO.vector && !S.text.on ? ' <span class="l3vec">SVG</span>' : ''); }
function onChange(path) {
  const top = path.split('.')[0];
  if (/^fx\.auraPos\.\w+\.(x|y|z|rx|ry|rz|s|beat|turn|float|enter|follow)$/.test(path)) { placeFloor(); DIRTY = true; saveLater(); return; }
  if (Object.keys(AURA).length && /^(mat\.|paint\.|obj\.(color|side|two))/.test(path)) schedule('coils', 120);   /* they can share the logo's colours and material */
  if (path === 'obj.depth' || path === 'obj.smooth' || path === 'obj.shape' || path === 'obj.two') { schedule('geo', 90); schedule('mat', 60); }
  else if (path === 'obj.side' || path === 'obj.glow') schedule('mat', 60);
  else if (top === 'parts') { if (path === 'parts.split') schedule('detect', 250); else if (path === 'parts.join') { schedule('geo', 0); saveLater(); } else if (/\.(x|y|z|rx|ry|rz|s|sx|sy|sz|hide)$/.test(path)) schedule('frame', 250); else if (!/\.(anim|amt|speed|offset|stagger)$/.test(path)) schedule('geo', 90); }
  else if (top === 'models') {
    const u = MSEGS.find(x => path.startsWith('models.' + x.id + '.'));
    if (u && path.endsWith('.style')) { const it = S.models[u.id]; Object.assign(it, handStyle(it.style)); applyModelMaterial(u); placeFloor(); DIRTY = true; }
    else if (u && /\.(mat|keep|c1|c2|text|kind|wrist|tat)$/.test(path)) { clearTimeout(onChange.mt); onChange.mt = setTimeout(() => applyModelMaterial(u), path.endsWith('text') ? 160 : 30); }
    else if (/\.(x|y|z|rx|ry|rz|s|sx|sy|sz|hide|follow)$/.test(path)) schedule('frame', 250);
  }
  else if (path === 'obj.removeBg' || path === 'obj.sens' || path === 'obj.edge' || path === 'obj.torn') { schedule('cut', 200); }
  else if (path.startsWith('obj.color') || path === 'obj.colorMode' || path === 'obj.detail' || top === 'mat' || top === 'tex' || top === 'paint') { if (path === 'obj.colorMode' && S.mat.exact && S.obj.colorMode !== 'original') { S.mat.exact = false; renderSrc(); } if (top === 'paint') { const g = document.getElementById('l3GBar'); if (g) g.style.background = gradBar(); } schedule('mat', 60); if (path === 'obj.detail' && (S.obj.shape === 'round' || Object.values(S.parts.items).some(i => i.style === 'round'))) schedule('geo', 150); }
  else if (path === 'anim.letters.id' || path === 'reveal.id') { if (path === 'reveal.id' && S.reveal.id !== 'none') { tNow = 0; playing = true; updPlay(); } const on = lettersOn(); if (on !== onChange.lt) { if (S.text.on) schedule('text', 0); else schedule('geo', 0); schedule('mat', 0); } onChange.lt = on; }
  else if (top === 'bg') schedule('bg', 30);
  else if (path === 'fx.light' || path === 'fx.lightAmt') schedule('light', 0);
  else if (path.startsWith('fx.coils') || path.startsWith('fx.aura')) schedule('coils', 90);
  else if (path.startsWith('fx.parts')) schedule('parts', 90);
  else if (path === 'fx.partSet' || path === 'fx.partSet.seed') schedule('parts', 60);
  else if (path.startsWith('fx.fly.') || /^fx\.flySet(\.(own|color|seed))?$/.test(path)) schedule('fly', 90);
  else if (path === 'fx.fog' || path === 'fx.fogGlow') { schedule('bg', 30); if (path === 'fx.fogGlow') schedule('parts', 60); }
  else if (top === 'text') schedule('text', 220);
  else if (path === 'ex.size' || path === 'ex.w' || path === 'ex.h') { if (S.ex.size !== 'custom') { const [w, h] = S.ex.size.split('x').map(Number); S.ex.w = w; S.ex.h = h; } schedule('size', 30); }
  else if (path === 'ex.format' || path === 'ex.key') {
    const see = S.ex.format === 'webm' || S.ex.format === 'png';
    if (see && S.bg.type !== 'transparent') { onChange.bg = S.bg.type; S.bg.type = 'transparent'; toast(T('Background set to Transparent.')); }
    else if (!see && S.bg.type === 'transparent' && onChange.bg) { S.bg.type = onChange.bg; onChange.bg = ''; }
    schedule('bg', 0);
  }
  else if (path === 'ex.dur') tNow = Math.min(tNow, S.ex.dur - .001);
  else if (top === 'led') {
    if (path === 'led.id') ledSwitch();
    if (path !== 'led.motion') schedule('led', path === 'led.id' ? 0 : 160);
    if (path === 'led.id') DIRTY = true;
  }
  if (S.led.id !== 'none' && (path === 'ex.size' || path === 'ex.w' || path === 'ex.h' || path === 'ex.dur' || path === 'obj.zoom')) schedule('led', 200);
  if (path === 'fx.parts' || path.startsWith('fx.cam') || path.startsWith('fx.grade') || path === 'fx.bloom' || path === 'fx.look') { /* per-frame */ }
  DIRTY = true; saveLater();
}
/* undo: snapshots taken before each committed change */
const HIST = [], REDO = []; let histT = 0;
function snap() { const s = JSON.stringify(S); if (HIST[HIST.length - 1] !== s) { HIST.push(s); REDO.length = 0; if (HIST.length > 60) HIST.shift(); updHist(); } }
function snapLater() { clearTimeout(histT); histT = setTimeout(snap, 400); }
function updHist() { UI.redo.disabled = !REDO.length; }
function goTo(state, msg) { const before = S; S = merge(deep(DEF), JSON.parse(state)); applyAll(before); clearTimeout(histT); HIST[HIST.length - 1] = JSON.stringify(S); updHist(); toast(T(msg)); }
function undo() {
  clearTimeout(histT); snap(); if (HIST.length < 2) { toast(T('Nothing to undo')); return; }
  REDO.push(HIST.pop()); goTo(HIST[HIST.length - 1], 'Undone');
}
function redo() {
  clearTimeout(histT); snap(); if (!REDO.length) { toast(T('Nothing to redo')); return; }
  const n = REDO.pop(); HIST.push(n); goTo(n, 'Redone');
}
let saveT = 0;
function saveLater() { clearTimeout(saveT); saveT = setTimeout(() => { const s = deep(S); lsSet('l3d.v1.state', JSON.stringify(s)); }, 400); }
/* full refresh after a preset, undo or load; only re-trace the logo when the cut-out or text changed */
function applyAll(before) {
  const textChanged = !before || JSON.stringify(before.text) !== JSON.stringify(S.text) || lettersIn(before) !== lettersOn();
  const cutChanged = !before || before.obj.removeBg !== S.obj.removeBg || before.obj.sens !== S.obj.sens || before.obj.edge !== S.obj.edge || before.obj.torn !== S.obj.torn || before.parts.cut !== S.parts.cut;
  if (S.text.on && textChanged) JOBS.add('text'); else if (cutChanged || (before && before.text.on !== S.text.on)) JOBS.add('cut');
  ['geo', 'mat', 'models', 'led', 'bg', 'coils', 'parts', 'fly', 'light', 'size'].forEach(j => JOBS.add(j));
  if (before && !S.text.on && before.text.on && LOGO.imageSrc) { LOGO.src = LOGO.imageSrc; LOGO.name = LOGO.imageName; JOBS.add('cut'); }
  clearTimeout(jobT); const done = runJobs(); renderSrc(); renderPresets(); renderPane(); snapLater(); saveLater(); return done;
}

/* ---------------------------------------------------------------- presets */
const Z = o => Object.fromEntries(Object.keys(o).map(k => [k, 0]));
const PRESETS = {
  original: {n: 'True Colours', s: {mat: {id: 'original', rough: .5, metal: 0, shine: .35}, obj: {colorMode: 'original', shape: 'flat'}, anim: {obj: 'sway', cam: 'slow'}, bg: {type: 'gradient', g1: '#2c2d35', g2: '#060608', gType: 'radial', reflect: true, reflectAmt: .35}, fx: {look: 'clean', light: 'studio', bloom: .4}}},
  chrome: {n: 'Chrome Spin', s: {mat: {id: 'chrome', rough: .13, metal: 1, shine: .8}, obj: {colorMode: 'solid', color: '#a3a8b4', shape: 'chisel', depth: .2, smooth: .7, detail: .4, two: true, side: '#a4a9b4', glow: .2}, anim: {obj: 'spin', cam: 'slow', speed: 1}, bg: {type: 'color', color: '#020203', reflect: true, reflectAmt: .3}, fx: {look: 'clean', light: 'chrome', bloom: .45, vignette: .45, sweep: .35, grade: {contrast: .12}}}},
  liquid: {n: 'Liquid Chrome', s: {mat: {id: 'liquid', rough: .02, metal: 1, shine: 1}, obj: {colorMode: 'solid', color: '#f3f5f8', shape: 'round', depth: .2, detail: .45}, anim: {obj: 'sway', cam: 'drift'}, bg: {type: 'color', color: '#010101', shadow: false}, fx: {look: 'clean', light: 'chrome', bloom: .5, vignette: .5, sweep: .4, grade: {contrast: .15}, parts: {dust: .2}}}},
  redglow: {n: 'Red Glow', s: {mat: {id: 'chrome', rough: .13, metal: 1, shine: .8}, obj: {colorMode: 'solid', color: '#a3a8b4', shape: 'chisel', depth: .2, smooth: .7, detail: .4, two: true, side: '#ff1616', glow: .7}, anim: {obj: 'swing', cam: 'slow'}, bg: {type: 'color', color: '#050102', shadow: false}, fx: {look: 'clean', light: 'chrome', bloom: 1, vignette: .5, sweep: .35, parts: {dust: .25}}}},
  purpleglow: {n: 'Purple Glow', s: {mat: {id: 'chrome', rough: .13, metal: 1, shine: .8}, obj: {colorMode: 'solid', color: '#a3a8b4', shape: 'chisel', depth: .2, smooth: .7, detail: .4, two: true, side: '#8a2bff', glow: .75}, anim: {obj: 'spinfloat', cam: 'slow'}, bg: {type: 'color', color: '#040108', shadow: false}, fx: {look: 'clean', light: 'chrome', bloom: 1, vignette: .5, sweep: .35, parts: {dust: .25}}}},
  blueice: {n: 'Blue Ice', s: {mat: {id: 'chrome', rough: .13, metal: 1, shine: .8}, obj: {colorMode: 'solid', color: '#a3a8b4', shape: 'chisel', depth: .2, smooth: .7, detail: .4, two: true, side: '#1f6bff', glow: .75}, anim: {obj: 'turntable', cam: 'still'}, bg: {type: 'color', color: '#01030a', shadow: false}, fx: {look: 'clean', light: 'chrome', bloom: .95, vignette: .5, sweep: .35, parts: {snow: .2}}}},
  glass: {n: 'Glass Float', s: {mat: {id: 'glass', rough: .04, metal: 0, shine: .9}, obj: {colorMode: 'original', shape: 'round'}, anim: {obj: 'float', cam: 'drift'}, bg: {type: 'gradient', g1: '#d9e8ff', g2: '#7f8fd8', gType: 'linear'}, fx: {look: 'dreamy', lookAmt: .6, light: 'studio', parts: {bubbles: .5}, bloom: .4}}},
  gold: {n: 'Gold Beat', s: {mat: {id: 'gold', rough: .16, metal: 1, shine: .8}, obj: {colorMode: 'solid', color: '#ffcb6b', shape: 'chisel', depth: .2, smooth: .7, detail: .4, two: true, side: '#ff8a14', glow: .55}, anim: {obj: 'pulse', bpm: 120, cam: 'push'}, bg: {type: 'color', color: '#0a0a0c', reflect: true, reflectAmt: .5}, fx: {look: 'cinematic', lookAmt: .7, light: 'dramatic', parts: {sparks: .6}, bloom: .45}}},
  neon: {n: 'Neon Orbit', s: {mat: {id: 'lacquer', rough: .2, metal: 0, shine: 1}, obj: {colorMode: 'original', shape: 'flat'}, anim: {obj: 'spinfloat', cam: 'orbit'}, bg: {type: 'color', color: '#07060c', reflect: true, reflectAmt: .55}, fx: {look: 'cyber', lookAmt: .8, light: 'neon', coils: {rings: .6}, bloom: .45}}},
  snow: {n: 'Snow Globe', s: {mat: {id: 'pearl', rough: .22, metal: .1, shine: 1}, obj: {colorMode: 'original', shape: 'round'}, anim: {obj: 'sway', cam: 'slow'}, bg: {type: 'gradient', g1: '#2c4070', g2: '#070b18', gType: 'radial'}, fx: {look: 'dreamy', lookAmt: .5, light: 'moon', parts: {snow: .75, dust: .3}, coils: {halo: .5}, fog: .25, bloom: .45}}},
  /* LED Visual looks: a themed 3D set around balloon, chrome or gold letters */
  ledparty: {n: 'LED Party', led: 1, s: {led: {id: 'party'}, mat: {id: 'foil', rough: .18, metal: .95, shine: .75}, obj: {colorMode: 'solid', color: '#ffcf70', shape: 'round', detail: .35}, view: {az: 0, el: 6}, anim: {obj: 'float', cam: 'drift'}, bg: {shadow: true, shadowAmt: .45, reflect: false}, fx: {look: 'clean', light: 'party', bloom: .25, vignette: .18, grade: {contrast: .12}, fly: {confetti: .3}}}},
  leddream: {n: 'LED Dreamland', led: 1, s: {led: {id: 'clouds'}, mat: {id: 'foil', rough: .22, metal: .85, shine: .7}, obj: {colorMode: 'solid', color: '#bfeee0', shape: 'round', detail: .35}, view: {az: 0, el: 4}, anim: {obj: 'sway', cam: 'drift'}, bg: {shadow: true, shadowAmt: .35, reflect: false}, fx: {look: 'dreamy', lookAmt: .2, light: 'stage', bloom: .35, vignette: .1, parts: {bubbles: .35}}}},
  ledspooky: {n: 'LED Spooky', led: 1, s: {led: {id: 'spooky'}, mat: {id: 'liquid', rough: .04, metal: 1, shine: 1}, obj: {colorMode: 'solid', color: '#f3f5f8', shape: 'round', detail: .45}, view: {az: 0, el: 3}, anim: {obj: 'swing', cam: 'push'}, bg: {shadow: true, shadowAmt: .5, reflect: false}, fx: {look: 'clean', light: 'spooky', bloom: .6, vignette: .35, sweep: .3, fog: .15, parts: {dust: .25}}}},
  ledtrophy: {n: 'LED Trophy', led: 1, s: {led: {id: 'trophy'}, mat: {id: 'liquid', rough: .03, metal: 1, shine: 1}, obj: {colorMode: 'solid', color: '#f3f5f8', shape: 'round', detail: .45}, view: {az: 0, el: 4}, anim: {obj: 'pulse', bpm: 120, cam: 'push'}, bg: {shadow: true, shadowAmt: .6, reflect: false}, fx: {look: 'clean', light: 'dramatic', bloom: .55, vignette: .3, sweep: .35}}},
  ledgarden: {n: 'LED Garden', led: 1, s: {led: {id: 'garden'}, mat: {id: 'gold', rough: .16, metal: 1, shine: .8}, obj: {colorMode: 'solid', color: '#ffd27a', shape: 'round', detail: .45}, view: {az: 0, el: 6}, anim: {obj: 'sway', cam: 'drift'}, bg: {shadow: true, shadowAmt: .55, reflect: false}, fx: {look: 'clean', light: 'garden', bloom: .35, vignette: .2, sweep: .25, fly: {leaves: .2}}}},
  ledstage: {n: 'LED Stage', led: 1, s: {led: {id: 'stage'}, mat: {id: 'foil', rough: .2, metal: .85, shine: .7}, obj: {colorMode: 'solid', color: '#ff9ccb', shape: 'round', detail: .35}, view: {az: 0, el: 5}, anim: {obj: 'float', cam: 'drift'}, bg: {shadow: true, shadowAmt: .4, reflect: false}, fx: {look: 'clean', light: 'stage', lightAmt: .85, bloom: .22, vignette: .15, grade: {contrast: .14, saturation: .08}}}},
  drip: {n: 'Liquid Drip', s: {mat: {id: 'iridescent', rough: .08, metal: .85, shine: .9}, obj: {colorMode: 'solid', color: '#e6e8f0', detail: .4, smooth: .9, depth: .22, shape: 'round'}, anim: {obj: 'wave', cam: 'slow'}, bg: {type: 'gradient', g1: '#4a4a50', g2: '#101012', gType: 'radial'}, fx: {look: 'clean', light: 'studio', bloom: .3}}},
  /* the festivals. lib: a model that comes with the look */
  cny: {n: 'Chinese New Year', fest: 1, lib: [['lantern']], s: {mat: {id: 'gold', rough: .14, metal: 1, shine: .8}, obj: {colorMode: 'solid', color: '#ffc95f', shape: 'chisel', depth: .22, smooth: .6, two: true, side: '#ff1a1a', glow: .6}, anim: {obj: 'sway', cam: 'slow'}, bg: {type: 'gradient', g1: '#7c0b12', g2: '#170103', gType: 'radial', shadow: false}, fx: {look: 'clean', light: 'chrome', bloom: .45, vignette: .35, sweep: .35, fly: {redpack: .35}}}},
  khmerny: {n: 'Khmer New Year', fest: 1, lib: [['starlamp']], s: {mat: {id: 'gold', rough: .15, metal: 1, shine: .8}, obj: {colorMode: 'solid', color: '#ffcb6b', shape: 'chisel', depth: .22, smooth: .6, two: true, side: '#ff2f7d', glow: .6}, anim: {obj: 'sway', cam: 'slow'}, bg: {type: 'gradient', g1: '#17606a', g2: '#03141c', gType: 'radial', shadow: false}, fx: {look: 'clean', light: 'chrome', bloom: .4, vignette: .35, sweep: .35, fly: {rumduol: .35}}}},
  halloween: {n: 'Halloween', fest: 1, lib: [['jack']], s: {mat: {id: 'lacquer', rough: .28, metal: 0, shine: .7}, paint: {stops: [{c: '#ffc04a', p: 0}, {c: '#f5730c', p: .28}, {c: '#c8440a', p: .7}, {c: '#8a2606', p: 1}], type: 'edge'}, obj: {colorMode: 'gradient', shape: 'chisel', depth: .24, smooth: .5, two: true, side: '#7a2bff', glow: .65}, anim: {obj: 'none', cam: 'slow'}, bg: {type: 'gradient', g1: '#37165c', g2: '#07030d', gType: 'radial', shadow: false}, fx: {look: 'clean', light: 'studio', lightAmt: 1.15, bloom: .45, vignette: .4, fog: .1, fly: {bats: .45}, flySize: 1.25}}},
  pchum: {n: 'Pchum Ben', fest: 1, lib: [['lotus', {kind: 'white'}]], s: {mat: {id: 'ceramic', rough: .26, metal: 0, shine: .7}, obj: {colorMode: 'solid', color: '#fff8ea', shape: 'round', depth: .18, smooth: .6, detail: .3, two: true, side: '#d9a24a', glow: .1}, anim: {obj: 'float', cam: 'still', speed: .7}, bg: {type: 'gradient', g1: '#4a3518', g2: '#0b0703', gType: 'radial', shadow: false}, fx: {look: 'clean', light: 'studio', lightAmt: 1.3, bloom: .4, vignette: .45}}},
  water: {n: 'Water Festival', fest: 1, lib: [['naga']], s: {mat: {id: 'chrome', rough: .13, metal: 1, shine: .8}, obj: {colorMode: 'solid', color: '#dfe8fb', shape: 'chisel', depth: .22, smooth: .6, two: true, side: '#1f6bff', glow: .6}, anim: {obj: 'none', cam: 'slow'}, bg: {type: 'gradient', g1: '#173a86', g2: '#020716', gType: 'radial', shadow: false}, fx: {look: 'clean', light: 'chrome', bloom: .45, vignette: .4, fly: {skylamps: .3}}}},
};
/* the picture sheet follows the list above; on the page the festivals come right after the first look */
const LOOK_IDS = Object.keys(PRESETS), LOOK_ROWS = Math.ceil(LOOK_IDS.length / 4), LOOK_SHOW = [LOOK_IDS[0], ...LOOK_IDS.filter(k => PRESETS[k].fest), ...LOOK_IDS.slice(1).filter(k => !PRESETS[k].fest)];
/* "Same as my picture": the front shows the file as it is. Everything that would change its colours is put to neutral; motion, effects, models and background stay */
let EXACT_PREV = null;
function setExact(on) {
  if (on === exactOn()) return; snap(); const before = deep(S), o = S.obj, f = S.fx, pick = (q, k) => Object.fromEntries(k.map(n => [n, deep(q[n])]));
  if (on) {
    EXACT_PREV = {mat: deep(S.mat), tex: deep(S.tex), obj: pick(o, ['colorMode', 'shape', 'two', 'detail']), fx: pick(f, ['look', 'grade', 'vignette', 'sweep', 'bloom'])};
    S.mat = {...S.mat, id: 'original', ...matDef('original').p, exact: true}; S.tex.id = 'none'; Object.assign(o, {colorMode: 'original', shape: 'flat', two: false, detail: 0});
    f.look = DEF.fx.look; f.grade = deep(DEF.fx.grade); f.vignette = 0; f.sweep = 0; f.bloom = Math.min(f.bloom, .1);
  } else { if (EXACT_PREV) { S.mat = EXACT_PREV.mat; S.tex = EXACT_PREV.tex; Object.assign(o, EXACT_PREV.obj); Object.assign(f, EXACT_PREV.fx); } S.mat.exact = false; }
  applyAll(before); renderSrc(); toast(T(on ? 'The front now looks exactly like your picture.' : 'Back to the 3D material.'));
}
function applyPreset(id) {
  snap(); const before = deep(S);
  const paint = deep(S.paint), keep = {obj: deep(S.obj), view: deep(S.view), ex: deep(S.ex), text: deep(S.text), parts: deep(S.parts), models: deep(S.models)};
  S = deep(DEF); S.obj = keep.obj; S.obj.two = false; S.view = keep.view; S.ex = keep.ex; S.text = keep.text; S.parts = keep.parts; S.models = keep.models; S.paint = paint; for (const k in S.models) if (S.models[k].look) delete S.models[k];   /* a model that came with another look leaves with it */
  if (id === 'random') {
    const r = Math.random, pick = a => a[Math.floor(r() * a.length)];
    const m = pick(MATS); S.mat = {...S.mat, id: m.id, ...m.p}; S.obj.colorMode = r() < .6 ? 'original' : 'solid'; if (r() < .3) { const g = pick(GRADS); S.obj.colorMode = 'gradient'; Object.assign(S.paint, {stops: gradStops(g), type: g[3], angle: g[4]}); } if (m.side) S.obj.color = m.base;
    S.anim.obj = pick(OBJ_ANIMS.flatMap(g => g[1]).map(a => a[0]).filter(a => a !== 'follow')); S.anim.cam = pick(CAM_ANIMS)[0];
    S.fx.light = pick(LIGHTS)[0]; S.fx.look = pick(LOOKS)[0]; S.fx.lookAmt = .5 + r() * .5; S.fx.bloom = .2 + r() * .5;
    if (r() < .6) S.fx.parts[pick(PART_LIST)[0]] = .3 + r() * .5; if (r() < .35) S.fx.fly[pick(FLY_LIST)[0]] = .3 + r() * .5; if (r() < .3) { const k = pick(COIL_LIST)[0]; S.fx.coils[k] = .5 + r() * .4; if (r() < .7) S.fx.auraVar.seed[k] = newSeed(); }
    const hue = Math.floor(r() * 360); S.bg = {...S.bg, type: 'gradient', gType: r() < .5 ? 'radial' : 'linear', g1: hsl(hue, 30, 24), g2: hsl(hue + 30, 35, 6), reflect: r() < .5};
  } else {
    const P = PRESETS[id]; if (!P) return; merge(S, P.s);
    if (S.led.id !== 'none' && LED_COLS[S.led.id]) { [S.led.c1, S.led.c2] = LED_COLS[S.led.id]; }
    if (P.led && S.ex.w / S.ex.h < 1.3) { S.ex.size = '1920x1080'; S.ex.w = 1920; S.ex.h = 1080; setTimeout(() => toast(T('Video size set to 16:9 for the LED screen. Change it in the LED Visual tab.'), 3800), 2700); }
  }
  const done = applyAll(before), L = id === 'random' ? [] : PRESETS[id].lib || [];
  toast(id === 'random' ? T('Randomized') : T(PRESETS[id].n));
  return Promise.resolve(done).then(async () => { const run = ++LOOK_RUN; for (const [lid, set] of L) { if (run !== LOOK_RUN || MSEGS.some(u => S.models[u.id] && u.rec.lib === lid)) continue; const k = await addLibModel(lid, '', 'look'); if (k && S.models[k]) { Object.assign(S.models[k], set, {look: id}); if (run !== LOOK_RUN) { delete S.models[k]; } applyModelMaterial(MSEGS.find(u => u.id === k)); renderPane(); snapLater(); saveLater(); DIRTY = true; } } });
}
let LOOK_RUN = 0;
function hsl(h, s, l) { const c = new THREE.Color(); c.setHSL((h % 360) / 360, s / 100, l / 100, THREE.SRGBColorSpace); return '#' + c.getHexString(THREE.SRGBColorSpace); }

/* ---------------------------------------------------------------- loading images */
/* SVG: a vector logo. Drawn by the browser itself (so gradients, strokes and text look exactly
   right) at a large fixed size, whatever size the file says, so the outline traced from it is sharp. */
const isSvgFile = f => !!f && (/svg/i.test(f.type || '') || /\.svgz?$/i.test(f.name || ''));
/* A two-colour logo that a program traced from a picture has hundreds of thin grey slivers along its edges (the soft
   pixels of the picture). In 3D they make the edges bumpy, so they are left out. Anything else is never touched. */
function dropSlivers(svg, w, h) {
  const all = [...svg.querySelectorAll('path')]; if (all.length < 40 || svg.querySelector('linearGradient,radialGradient,image,use,text,style,[stroke],[opacity],[fill-opacity]')) return 0;
  const col = v => { const m = /^#([0-9a-f]{6})$/i.exec((v || '').trim()); return m ? [0, 2, 4].map(i => parseInt(m[1].slice(i, i + 2), 16)) : null; }, L = [];
  for (const el of all) {
    const c = col(el.getAttribute('fill')), t = (el.getAttribute('d') || '').match(/[a-zA-Z]|[-+]?(?:\d+\.?\d*|\.\d+)(?:e[-+]?\d+)?/g); if (!c || !t) return 0;
    let x = 0, y = 0, sx = 0, sy = 0, A = 0, len = 0, cmd = '', i = 0; const to = (X, Y) => { A += x * Y - X * y; len += Math.hypot(X - x, Y - y); x = X; y = Y; };
    while (i < t.length) {
      if (/[a-zA-Z]/.test(t[i])) cmd = t[i++]; const R = cmd === cmd.toLowerCase(), n = () => +t[i++], ox = R ? x : 0, oy = R ? y : 0, C = cmd.toUpperCase();
      if (C === 'Z') { to(sx, sy); cmd = R ? 'l' : 'L'; } else if (i >= t.length) return 0;
      else if (C === 'M') { x = ox + n(); y = oy + n(); sx = x; sy = y; cmd = R ? 'l' : 'L'; } else if (C === 'L') { const X = ox + n(), Y = oy + n(); to(X, Y); }
      else if (C === 'H') to(ox + n(), y); else if (C === 'V') to(x, oy + n());
      else if (C === 'C') { const q = [x, y]; for (let k = 0; k < 6; k++) q.push((k % 2 ? oy : ox) + n()); for (let k = 1; k <= 4; k++) { const u = k / 4, v = 1 - u, f = j => v * v * v * q[j] + 3 * v * v * u * q[2 + j] + 3 * v * u * u * q[4 + j] + u * u * u * q[6 + j]; to(f(0), f(1)); } }
      else return 0;
      if (!isFinite(x + y)) return 0;
    }
    L.push({el, c, a: Math.abs(A / 2), th: Math.abs(A) / Math.max(1e-6, len)});
  }
  /* the two colours: the biggest shape, and the biggest shape that looks clearly different */
  const D = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]), by = [...L].sort((a, b) => b.a - a.a), one = by[0].c, two = (by.find(q => D(q.c, one) > 150) || {}).c; if (!two) return 0;
  const ax = two.map((v, i) => v - one[i]), n2 = D(one, two) ** 2, pos = c => { const u = c.reduce((s, v, i) => s + (v - one[i]) * ax[i], 0) / n2; return {u, off: D(c, one.map((v, i) => v + ax[i] * u))}; };
  if (L.some(q => pos(q.c).off > 40)) return 0;
  const cut = L.filter(q => { const {u} = pos(q.c); return u > .035 && u < .5 && q.a < w * h * .001 && q.th < Math.max(w, h) * .004; });
  if (cut.length < 20) return 0; for (const q of cut) q.el.remove(); return cut.length;
}
async function svgToCanvas(blob) {
  let text = await blob.text();
  const doc = new DOMParser().parseFromString(text, 'image/svg+xml'), svg = doc.documentElement;
  if (!svg || svg.nodeName.toLowerCase() !== 'svg' || doc.getElementsByTagName('parsererror').length) throw new Error(T('This SVG file could not be read.'));
  /* size: from the viewBox, else width and height (in any unit), else square */
  const num = v => { const m = /^\s*([\d.]+(?:e[-+]?\d+)?)\s*(px|pt|pc|mm|cm|in)?\s*$/i.exec(v || ''); if (!m) return 0; const k = {pt: 4 / 3, pc: 16, mm: 3.7795, cm: 37.795, in: 96}[(m[2] || '').toLowerCase()] || 1; return parseFloat(m[1]) * k; };
  const vb = (svg.getAttribute('viewBox') || '').trim().split(/[\s,]+/).map(Number);
  let w = num(svg.getAttribute('width')), h = num(svg.getAttribute('height'));
  if (vb.length === 4 && vb[2] > 0 && vb[3] > 0) { if (!w || !h) { if (w) h = w * vb[3] / vb[2]; else if (h) w = h * vb[2] / vb[3]; else { w = vb[2]; h = vb[3]; } } }
  else { if (!w || !h) { w = w || h || 1000; h = h || w; } svg.setAttribute('viewBox', `0 0 ${w} ${h}`); }
  if (!svg.querySelector('[transform]')) dropSlivers(svg, vb.length === 4 && vb[2] > 0 ? vb[2] : w, vb.length === 4 && vb[3] > 0 ? vb[3] : h);
  const sc = SVG_PX / Math.max(w, h), W = Math.max(1, Math.round(w * sc)), H = Math.max(1, Math.round(h * sc));
  svg.setAttribute('width', W); svg.setAttribute('height', H);
  if (!svg.getAttribute('preserveAspectRatio')) svg.setAttribute('preserveAspectRatio', 'xMidYMid meet');
  text = new XMLSerializer().serializeToString(doc);
  const url = URL.createObjectURL(new Blob([text], {type: 'image/svg+xml'}));
  try {
    const im = await new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = () => rej(new Error(T('This SVG file could not be drawn.'))); i.src = url; });
    const c = canvas(W, H); c.getContext('2d').drawImage(im, 0, 0, W, H);
    c.l3vector = true;
    return c;
  } finally { URL.revokeObjectURL(url); }
}
async function decodeLogo(blob, name) {
  if (isSvgFile(blob) || isSvgFile({name})) return svgToCanvas(blob);
  try { return await createImageBitmap(blob); } catch (e) {
    const url = URL.createObjectURL(blob);
    try { return await new Promise((res, rej) => { const im = new Image(); im.onload = () => res(im); im.onerror = () => rej(new Error('decode')); im.src = url; }); }
    finally { setTimeout(() => URL.revokeObjectURL(url), 1000); }
  }
}
async function loadFile(file) {
  if (!file) return;
  const okType = /^image\//.test(file.type) || /\.(png|jpe?g|webp|gif|svg|bmp)$/i.test(file.name);
  if (!okType) { toast(T('Please choose an image file: PNG or SVG works best.'), 4500); return; }
  if (file.size > 40 * 1048576) { toast(T('This image is over 40 MB. Please use a smaller file.'), 4500); return; }
  busy(T('Reading your logo…'));
  try {
    const img = await decodeLogo(file, file.name);
    await useImage(img, file.name);
    IDB.set('logo', {blob: file, name: file.name});
    if (img.l3vector) toast(T('SVG vector logo loaded: traced at high resolution for crisp edges.'), 3500);
  } catch (e) { console.error(e); toast(e.shown || /SVG/.test(e.message) ? e.message : T('Could not read this image. Try a PNG, SVG or JPG file.'), 5000); }
  busy('');
}
async function useImage(img, name) {
  const before = {src: LOGO.src, name: LOGO.name};
  LOGO.src = img; LOGO.name = name; LOGO.imageSrc = img; LOGO.imageName = name;
  S.parts.items = {}; S.parts.cut = 2; SEG.user = SEG.userL = null; SEG.sel = -1; IDB.set('parts', null); IDB.set('letters', null);
  if (S.text.on) { S.text.on = false; renderSrc(); }
  try { prepareLogo(); updateLogoTexture(); traceLogo(); rebuildMesh(); updateMaterials(); renderSrc(); if (TAB === 'object') renderPane(); hideTips(); saveLater(); }
  catch (e) { LOGO.src = before.src; LOGO.name = before.name; try { if (before.src) { prepareLogo(); updateLogoTexture(); traceLogo(); rebuildMesh(); updateMaterials(); } } catch (_) { } throw Object.assign(e, {shown: true}); }
}
export async function loadCanvas(c, name) {
  /* used by the PSD tool's "Send this layer to Logo 3D" */
  if (!R) return;
  try { await useImage(c, name || 'layer'); toast(T('Layer loaded from the PSD tool')); } catch (e) { toast(e.message || T('Could not use that layer.'), 5000); }
}

/* ---------------------------------------------------------------- project files: logo, parts, models, own font, background and settings in one file */
const b64 = blob => new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(String(r.result)); r.onerror = () => rej(r.error); r.readAsDataURL(blob); });
async function unb64(url, name) { if (!/^data:/.test(url)) throw new Error(T('The file is damaged.')); return new File([await (await fetch(url)).blob()], String(name || 'file')); }
async function setBgImage(f) {
  const c = unToneCanvas(toCanvas(await createImageBitmap(f), 2048)); if (BG_IMG) BG_IMG.dispose();
  BG_IMG = new THREE.CanvasTexture(c); BG_IMG.colorSpace = THREE.SRGBColorSpace; BG_FILE = f;
}
/* settings from a file somebody else may have made: plain values only, no markup outside the text and names */
function cleanSettings(v, k) {
  if (Array.isArray(v)) return v.map(x => cleanSettings(x, k));
  if (v && typeof v === 'object') { const o = {}; for (const [n, x] of Object.entries(v)) if (/^[\w-]{1,60}$/.test(n) && !/^(__proto__|constructor|prototype)$/.test(n)) o[n] = cleanSettings(x, n); return o; }
  return typeof v === 'string' && k !== 'value' && k !== 'name' ? v.replace(/[<>"'&`]/g, '') : v;
}
async function saveProject() {
  busy(T('Saving project…'));
  try {
    const st = await IDB.get('logo'), src = LOGO.imageSrc; let logo = null, bg = null, font = null;
    if (st && st.blob && st.name === LOGO.imageName) logo = {name: st.name, data: await b64(st.blob)};
    else if (src) logo = {name: LOGO.imageName || 'logo.png', data: toCanvas(src, 4096).toDataURL('image/png')};
    if (S.bg.type === 'image' && BG_FILE) bg = {name: BG_FILE.name, data: await b64(BG_FILE)};
    const uf = ((await IDB.get('fonts')) || []).find(f => f.id === S.text.font); if (uf) font = {id: uf.id, label: uf.label, data: await b64(new Blob([uf.buf]))};
    const pt = SEG.user, parts = pt ? {...pt, lab: await b64(new Blob([pt.lab])), type: pt.lab.constructor.name} : null, skinF = S.obj.colorMode === 'image' && await IDB.get('skin'), skin = skinF && skinF.blob ? {name: skinF.name, data: await b64(skinF.blob)} : null, texture = S.tex.id === 'own' && OWN.files ? await Promise.all(OWN.files.map(async f => ({name: f.name, data: await b64(f)}))) : null, letters = SEG.userL ? {...SEG.userL, lab: await b64(new Blob([SEG.userL.lab]))} : null, models = [];
    for (const r of MODEL_RECS) if (S.models[r.id]) models.push({id: r.id, name: r.name, lib: r.lib || '', files: await Promise.all(r.files.map(async f => ({name: f.name, data: await b64(f.blob)})))});
    download(new Blob([JSON.stringify({app: 'logo3d', v: 1, settings: S, logo, parts, letters, models, font, bg, skin, texture})], {type: 'application/json'}), cleanName(LOGO.name) + '.logo3d');
    toast(T('Project saved as a file'));
  } catch (e) { console.error(e); toast(T('Could not save the project.') + ' ' + (e.message || ''), 5000); }
  busy('');
}
async function openProject(file) {
  let j = null; try { j = JSON.parse(await file.text()); } catch (e) { /* not JSON */ }
  if (!j || j.app !== 'logo3d' || !j.settings || !j.settings.obj) { toast(T('That file is not a Logo 3D project.'), 4500); return; }
  if (HIST.length > 1 && !confirm(T('Open this project? It replaces the logo and settings you have open now.'))) return;
  busy(T('Opening project…'));
  try {
    /* read everything first, so a damaged file leaves the open work alone */
    const set = cleanSettings(j.settings), recs = [];
    const lf = j.logo ? await unb64(j.logo.data, j.logo.name) : null, img = lf ? await decodeLogo(lf, lf.name) : null;
    for (const r of j.models || []) if (/^[\w-]{1,60}$/.test(r.id)) recs.push({id: r.id, name: String(r.name), lib: LIB[r.lib] ? r.lib : '', files: await Promise.all((r.files || []).map(async f => ({name: String(f.name), blob: await unb64(f.data, f.name)})))});
    let user = null;
    if (j.parts) { const A = {Uint8Array, Int8Array, Int16Array, Uint16Array, Int32Array}[j.parts.type]; if (A) user = {...cleanSettings({...j.parts, lab: 0}), lab: new A(await (await unb64(j.parts.lab)).arrayBuffer())}; }
    let userL = null; if (j.letters) userL = {...cleanSettings({...j.letters, lab: 0}), lab: new Uint8Array(await (await unb64(j.letters.lab)).arrayBuffer())};
    if (j.font && /^user-[\w-]{1,40}$/.test(j.font.id) && !FONTS.some(f => f[0] === j.font.id)) {
      const buf = await (await unb64(j.font.data)).arrayBuffer(), ff = new FontFace(fam(j.font.id), buf), label = String(j.font.label).slice(0, 18); await ff.load(); document.fonts.add(ff);
      FONTS.push([j.font.id, label, 'Yours', null]); FONT_LOADED[j.font.id] = Promise.resolve();
      const saved = (await IDB.get('fonts')) || []; saved.push({id: j.font.id, label, buf}); await IDB.set('fonts', saved);
    }
    if (j.bg) await setBgImage(await unb64(j.bg.data, j.bg.name));
    if (j.skin) { const f = await unb64(j.skin.data, j.skin.name); await setSkin(f); await IDB.set('skin', {blob: f, name: String(j.skin.name)}); }
    if (Array.isArray(j.texture) && j.texture.length) { const fs = await Promise.all(j.texture.slice(0, 8).map(async f => { const q = await unb64(f.data, f.name); return q.name ? q : new File([q], String(f.name)); })); S.tex.mirror = set.tex ? set.tex.mirror ?? null : null; await setOwnTexture(fs); await IDB.set('texture', fs.map(f => ({name: f.name, blob: f}))); }
    if (img) { await useImage(img, lf.name); await IDB.set('logo', {blob: lf, name: lf.name}); }
    MSEL = ''; SEG.sel = -1; syncGizmo();
    for (const u of MSEGS.splice(0)) u.base.removeFromParent();
    MODEL_RECS.length = 0; await IDB.set('models', recs);
    OLD_PARTS = false; S = healLed(merge(deep(DEF), set), set); if (user && OLD_PARTS) S.parts.cut = 1;
    SEG.user = user; await IDB.set('parts', user); SEG.userL = userL; await IDB.set('letters', userL);
    await applyAll({...deep(DEF), text: {}, parts: {}}); await restoreModels();
    HIST.length = REDO.length = 0; clearTimeout(histT); snap(); updHist(); saveLater(); hideTips(); toast(T('Project opened'));
  } catch (e) { console.error(e); toast(T('Could not open this project. The file may be damaged.'), 5000); }
  busy('');
}

/* ---------------------------------------------------------------- tips */
function showTips(again) {
  if (!again && lsGet('l3d.tips') === '1') return;
  const d = document.createElement('div'); d.className = again ? 'l3tip any' : 'l3tip'; d.id = 'l3Tip';
  d.innerHTML = `<b>${esc(T('Make your logo 3D in four steps'))}</b><ol><li>${esc(T('Choose a logo: an SVG or a PNG with a transparent background works best. Or tap Type text.'))}</li><li>${esc(T('Pick a Material (Chrome, Gold, Glass…) or a quick look like Chrome Spin.'))}</li><li>${esc(T('Choose a Motion and Effects. Drag the stage to set the angle.'))}</li><li>${esc(T('Export: MP4, a transparent WebM or a PNG still.'))}</li></ol><p class="l3note" style="margin:0 0 10px">${esc(T('Keys: Space plays or pauses. With a model or part selected, G moves, R turns and S sizes it.'))}</p><button type="button" class="l3btn sm" data-act="tipsOk">${esc(T('Got it'))}</button>`;
  UI.scroll.insertBefore(d, UI.scroll.firstChild);
}
function hideTips() { const t = ROOT && ROOT.querySelector('#l3Tip'); if (t) t.remove(); lsSet('l3d.tips', '1'); }

/* ---------------------------------------------------------------- layout and preview loop */
let tNow = 0, playing = true, lastNow = 0, avgDt = 1 / 60, Q = 1, qT = 0;
function layout() {
  if (!R || !ACTIVE || EXPORTING) return;
  /* on phones the preview takes only the height the picture needs, so wide videos leave more room for the controls */
  const small = innerWidth < 900; UI.stage.style.setProperty('--sh', small ? Math.max(150, Math.round((innerWidth - 20) * S.ex.h / S.ex.w) + 62) + 'px' : '100vh');
  const st = UI.stage.getBoundingClientRect(), ctlH = small ? 48 : 56, pad = small ? 14 : 32;
  const aw = Math.max(80, st.width - (small ? 20 : pad)), ah = Math.max(80, st.height - ctlH - pad), A = S.ex.w / S.ex.h;
  let fw = aw, fh = aw / A; if (fh > ah) { fh = ah; fw = ah * A; }
  UI.frame.style.width = Math.round(fw) + 'px'; UI.frame.style.height = Math.round(fh) + 'px';
  const dpr = Math.min(devicePixelRatio || 1, LITE > 1 ? 1.25 : 2) * Q;
  setRenderSize(Math.max(64, Math.round(fw * dpr)), Math.max(64, Math.round(fh * dpr)), 1);
  if (S.bg.type === 'image') fitBgImage();
  DIRTY = true;
}
/* the reset button shows only when the view was turned or zoomed by hand */
let fxHold = 0;
function viewBtn() { const h = Math.abs(S.view.az) < .5 && Math.abs(S.view.el) < .5 && Math.abs(S.obj.zoom - 1) < .005; if (UI.reset && UI.reset.hidden !== h) UI.reset.hidden = h; }
function loop(now) {
  requestAnimationFrame(loop); if (ACTIVE) viewBtn();
  if (!ACTIVE || EXPORTING || document.hidden || !R) { lastNow = now; return; }
  const dt = Math.min(.1, Math.max(0, (now - lastNow) / 1000)); lastNow = now;
  if (playing) { tNow = (tNow + dt) % S.ex.dur; DIRTY = true; avgDt = avgDt * .95 + dt * .05; }
  POINTER.sx += (POINTER.x - POINTER.sx) * .12; POINTER.sy += (POINTER.y - POINTER.sy) * .12;
  if (S.anim.obj === 'follow') DIRTY = true;
  syncGizmo();
  if (!DIRTY || !LOGO_MESH) return;
  DIRTY = false;
  try { renderFrame(tNow, playing && S.fx.cam.mblur > .02 && avgDt < 1 / 50 ? 2 : 1, 30); renderGizmo(); } catch (e) { console.error(e); }
  /* lower the preview resolution on slow devices, raise it back when there is room */
  if (playing && now - qT > 1500) {
    qT = now;
    /* first a little less sharp, then fewer shadows and mirrors, then less sharp again. The video always gets everything. */
    if (avgDt > 1 / 32 && Q > .71) { Q = Math.max(.7, Q - .15); layout(); }
    else if (avgDt > 1 / 28 && FXQ > 0) { FXQ--; fxHold = now + 20000; }
    else if (avgDt > 1 / 32 && Q > .5) { Q = Math.max(.5, Q - .1); layout(); }
    else if (avgDt < 1 / 55 && Q < .7) { Q = Math.min(.7, Q + .1); layout(); }
    else if (avgDt < 1 / 55 && FXQ < 2 && now > fxHold) { FXQ++; fxHold = now + 6000; }
    else if (avgDt < 1 / 55 && Q < 1) { Q = Math.min(1, Q + .1); layout(); }
  }
  UI.scrub.value = Math.round(tNow / S.ex.dur * 1000); UI.scrub.style.setProperty('--p', (tNow / S.ex.dur * 100).toFixed(1) + '%');
  UI.time.textContent = `${tNow.toFixed(1)} / ${S.ex.dur.toFixed(0)} s`;
  if (TAB === 'animation' && S.anim.sub === 'custom') movePlayheads();
}
function updPlay() { UI.play.innerHTML = playing ? ICON.pause : ICON.play; }
function updateInfo() { if (UI.chip) UI.chip.textContent = T('Drag to turn · Scroll to zoom'); }

DEF.text = {on: false, ...TXT_DEF};
S.text = deep(DEF.text);

/* ================================================================ export */
const EXP = {busy: false, cancel: false, url: '', blob: null, file: ''};
let CAPS = null;
async function caps() {
  if (CAPS) return CAPS;
  const c = {mp4: false, webm: false, rec: false, recMime: '', secure: isSecureContext};
  if ('VideoEncoder' in window && 'VideoFrame' in window) {
    try { c.mp4 = !!window.Mp4Muxer && (await VideoEncoder.isConfigSupported({codec: 'avc1.640028', width: 1080, height: 1080, bitrate: 8e6, framerate: 30})).supported; } catch (e) { }
    try { c.webm = !!window.WebMMuxer && (await VideoEncoder.isConfigSupported({codec: 'vp09.00.41.08', width: 1080, height: 1080, bitrate: 8e6, framerate: 30})).supported; } catch (e) { }
  }
  c.alpha = !!(await alphaCodec());
  if (window.MediaRecorder && HTMLCanvasElement.prototype.captureStream) { c.recMime = ['video/webm;codecs=vp9', 'video/webm;codecs=vp8', 'video/webm'].find(m => { try { return MediaRecorder.isTypeSupported(m); } catch (e) { return false; } }) || ''; c.rec = !!c.recMime; }
  c.ok = c.secure && (c.mp4 || c.webm || c.rec);
  c.msg = !c.secure ? T('Video export needs https:// or http://localhost. Open the page from a web server, not as a file.') :
    c.mp4 ? T('This browser can export MP4 (H.264).') : c.webm ? T('This browser cannot encode MP4, so videos are saved as WebM.') : c.rec ? T('Fast export is not available here; a slower real-time WebM recording is used.') : T('This browser cannot export video. Use a recent Chrome, Edge or Safari.');
  return CAPS = c;
}
async function makeEncoder(W, H, fps, bitrate, kind) {
  if (!('VideoEncoder' in window)) return null;
  const tries = [];
  if (kind !== 'webm' && window.Mp4Muxer) ['avc1.640034', 'avc1.640033', 'avc1.640028', 'avc1.4d0034', 'avc1.42003e', 'avc1.42002a'].forEach(c => tries.push({c, kind: 'mp4'}));
  if (window.WebMMuxer) tries.push({c: 'vp09.00.41.08', kind: 'webm', mc: 'V_VP9'}, {c: 'vp8', kind: 'webm', mc: 'V_VP8'});
  for (const t of tries) {
    const conf = {codec: t.c, width: W, height: H, bitrate, framerate: fps}; if (t.kind === 'mp4') conf.avc = {format: 'avc'};
    try { const s = await VideoEncoder.isConfigSupported(conf); if (!s.supported) continue; } catch (e) { continue; }
    let target, muxer;
    if (t.kind === 'mp4') { target = new Mp4Muxer.ArrayBufferTarget(); muxer = new Mp4Muxer.Muxer({target, video: {codec: 'avc', width: W, height: H, frameRate: fps}, fastStart: 'in-memory'}); }
    else { target = new WebMMuxer.ArrayBufferTarget(); muxer = new WebMMuxer.Muxer({target, video: {codec: t.mc, width: W, height: H, frameRate: fps}}); }
    const st = {err: null}, encoder = new VideoEncoder({output: (ch, meta) => muxer.addVideoChunk(ch, window.YUV709 ? YUV709.meta(meta) : meta), error: e => st.err = e});
    try { encoder.configure(conf); } catch (e) { continue; }
    return {encoder, muxer, target, st, kind: t.kind, codec: t.c, mime: t.kind === 'mp4' ? 'video/mp4' : 'video/webm'};
  }
  return null;
}
const RQ = {standard: {ss: 1, sub: 3}, high: {ss: 1.5, sub: 6}, ultra: {ss: 2, sub: 10}};
function exportSS(W, H) {
  let ss = RQ[S.ex.render].ss; const lim = Math.min(R.capabilities.maxRenderbufferSize || 4096, R.capabilities.maxTextureSize || 4096, 8192);
  if (LITE) return 1;
  while (ss > 1 && (W * ss > lim || H * ss > lim || W * H * ss * ss > 16.8e6)) ss -= .25;
  return Math.max(1, ss);
}
function prog(p, msg) { const b = ROOT.querySelector('#l3Bar'); if (b) b.style.width = Math.round(p * 100) + '%'; const s = ROOT.querySelector('#l3Stat'); if (s && msg) s.textContent = msg; }
async function updExportUI() {
  const c = await caps(), el = ROOT.querySelector('#l3Cap');
  if (el) {
    let m = c.msg, cls = c.mp4 ? 'ok' : c.ok ? 'warn' : 'warn';
    const noA = T('This browser cannot make a transparent WebM. Choose PNG frames or Green screen instead, or open this page in Chrome or Edge on a computer.');
    if (S.ex.format === 'webm') { m = c.alpha ? T('See-through background, glow included. Works on websites in Chrome, Edge and Firefox, and in OBS. Premiere needs a WebM plug-in. CapCut, QuickTime, iPhone and Safari do not show transparency in WebM: use Green screen or PNG frames there.') : noA; cls = c.alpha ? 'ok' : 'warn'; }
    if (S.ex.format === 'png') { m = T('Every frame as a see-through PNG picture, in one ZIP. The best quality for After Effects, Premiere, Final Cut, Resolve and Blender: import them as an image sequence. The file is large, so keep the video short.'); cls = 'ok'; }
    if (S.ex.format === 'green') { m = S.ex.key === 'black' ? T('MP4 on pure black with the glow kept. In CapCut or any editor put it above your video and set the blend mode to Screen. Dark parts of the logo become see-through.') : T('MP4 on one flat colour, ready for Chroma key in CapCut, Premiere or After Effects. Glow, fog and vignette are off for a clean edge. Choose Blue if your logo is green.'); cls = c.ok ? 'ok' : 'warn'; }
    el.textContent = m; el.className = 'l3note ' + cls;
  }
  const go = ROOT.querySelector('#l3Go'); if (go) go.disabled = EXP.busy || (S.ex.format === 'png' ? false : S.ex.format === 'webm' ? !c.alpha : !c.ok);
  const cn = ROOT.querySelector('#l3Cancel'); if (cn) cn.hidden = !EXP.busy;
  UI.expTop.disabled = EXP.busy;
  const o = ROOT.querySelector('#l3Out');
  if (o && EXP.url && !EXP.busy && !o.dataset.shown) {
    o.dataset.shown = 1;
    o.innerHTML = `${/zip$/.test(EXP.file) ? '' : `<video src="${EXP.url}" controls loop muted playsinline autoplay></video>`}<div class="l3row"><button type="button" class="l3btn acc" data-act="dl">${esc(T('Download'))}</button>${navigator.canShare ? `<button type="button" class="l3btn" data-act="share">${esc(T('Share'))}</button>` : ''}<span class="l3note">${esc(EXP.file)} · ${(EXP.blob.size / 1048576).toFixed(1)} MB</span></div>${H.note('On a phone, use Share to save the video to Photos.')}`;
  }
}
async function exportMany() {
  if (EXP.busy) return; const keep = {size: S.ex.size, w: S.ex.w, h: S.ex.h}, todo = SIZES.map(x => x[0]).filter(v => S.ex.many.includes(v)), done = [];
  for (const v of todo) {
    const [w, h] = v.split('x').map(Number); Object.assign(S.ex, {size: v, w, h}); toast(`${T('Video')} ${done.length + 1} / ${todo.length} · ${w} × ${h}`);
    await doExport(); if (EXP.cancel || !EXP.blob) break;
    const a = document.createElement('a'); a.href = URL.createObjectURL(EXP.blob); a.download = EXP.file; document.body.appendChild(a); a.click(); a.remove(); done.push([EXP.file, a.href]); await sleep(400);
  }
  Object.assign(S.ex, keep); schedule('size', 0); renderPane(); const o = ROOT.querySelector('#l3Out');
  if (o && done.length) { o.dataset.shown = 1; o.innerHTML = `<p class="l3note">${esc(T('Saved. If your browser stopped a download, tap the file here:'))}</p>` + done.map(([n, u]) => `<a class="l3btn sm" style="margin:4px 4px 0 0" href="${u}" download="${esc(n)}">${esc(n)}</a>`).join(''); setTimeout(() => done.forEach(q => URL.revokeObjectURL(q[1])), 900000); }
}
async function doExport() {
  if (EXP.busy || !LOGO_MESH) return;
  const c = await caps(); if (!c.ok && S.ex.format !== 'png') { toast(c.msg, 6000); return; }
  if (TAB !== 'export') { TAB = 'export'; renderPane(); }
  const fmt = S.ex.format, W = Math.max(128, S.ex.w & ~1), Hh = Math.max(128, S.ex.h & ~1), fps = +S.ex.fps, N = Math.round(S.ex.dur * fps);
  if (fmt === 'webm' && !c.alpha) { toast(T('This browser cannot make a transparent WebM. Choose PNG frames or Green screen instead.'), 6000); return; }
  EXP.busy = true;   /* a second tap does nothing */
  if (MODELS_IN) { busy(T('Loading 3D model…')); for (let i = 0; i < 300 && MODELS_IN; i++) await sleep(100); busy(''); }   /* every model has to be there first */
  if (COIL_WAIT) { await COIL_WAIT; await new Promise(f => setTimeout(f, 400)); }
  EXP.cancel = false; if (EXP.url) URL.revokeObjectURL(EXP.url); EXP.url = ''; EXP.blob = null;
  const o = ROOT.querySelector('#l3Out'); if (o) { o.innerHTML = ''; delete o.dataset.shown; }
  updExportUI();
  const wasPlaying = playing; playing = false; updPlay();
  EXPORTING = true; ROOT.classList.add('rendering');
  const ss = exportSS(W, Hh), sub = LITE ? {standard: LITE > 1 ? 2 : 3, high: LITE > 1 ? 3 : 5, ultra: LITE > 1 ? 4 : 8}[S.ex.render] : S.fx.cam.mblur > .02 ? RQ[S.ex.render].sub : 1;
  const bitrate = Math.round(W * Hh * fps * ({low: .05, medium: .09, high: .15, max: .26}[S.ex.quality] || .15));
  if (fmt === 'green') { OVR.green = true; updateBackground(); }
  const see = fmt === 'webm' || fmt === 'png', bg0 = S.bg.type; if (!see) OVR.opaque = true; else if (bg0 !== 'transparent') { S.bg.type = 'transparent'; updateBackground(); }
  guard('export'); let wake = null; if (PHONE && navigator.wakeLock) try { wake = await navigator.wakeLock.request('screen'); } catch (e) { }   /* the screen stays on */
  setRenderSize(W, Hh, ss); if (S.bg.type === 'image') fitBgImage();
  busy(T('Rendering…'));
  let blob = null, ext = 'mp4'; const t0 = performance.now();
  try {
    const say = (i, what) => { const s = (performance.now() - t0) / 1000; prog((i + 1) / N, `${T('Rendering frame')} ${i + 1} / ${N} · ${what} · ${T('about')} ${Math.ceil(s / (i + 1) * (N - i - 1))} s ${T('left')}`); busy(`${T('Rendering')} ${Math.round((i + 1) / N * 100)}%`); };
    if (fmt === 'webm') { ext = 'webm'; blob = await encodeAlpha({W, H: Hh, fps, N, bitrate, draw: async i => { await renderFrameCalm(i / fps, sub, fps); return R.domElement; }, step: i => { say(i, 'WebM'); return EXP.cancel; }}); }
    else if (fmt === 'png') {
      ext = 'zip'; const files = [], cv = canvas(W, Hh), x = cv.getContext('2d'), nm = cleanName(LOGO.name);
      for (let i = 0; i < N && !EXP.cancel; i++) {
        await renderFrameCalm(i / fps, sub, fps); x.clearRect(0, 0, W, Hh); x.drawImage(R.domElement, 0, 0);
        files.push({name: `${nm}-${String(i + 1).padStart(4, '0')}.png`, data: new Uint8Array(await (await new Promise(r => cv.toBlob(r, 'image/png'))).arrayBuffer()), store: true}); say(i, 'PNG'); await sleep(0);
      }
      if (!EXP.cancel) blob = await makeZip(files);
    }
    else {
      const enc = await makeEncoder(W, Hh, fps, bitrate, 'mp4');
      if (enc) {
        ext = enc.kind;
        for (let i = 0; i < N; i++) {
          if (EXP.cancel) break;
          await renderFrameCalm(i / fps, sub, fps);
          /* yuv420p, BT.709 limited range (see yuv709.js) */
          const vf = window.YUV709 ? YUV709.frame(R.domElement, W, Hh, Math.round(i * 1e6 / fps), Math.round(1e6 / fps)) : new VideoFrame(R.domElement, {timestamp: Math.round(i * 1e6 / fps), duration: Math.round(1e6 / fps), alpha: 'discard'});
          enc.encoder.encode(vf, {keyFrame: i % (fps * 2) === 0}); vf.close();
          if (enc.st.err) throw enc.st.err;
          while (enc.encoder.encodeQueueSize > (LITE ? 2 : 4)) await sleep(2);
          const el = (performance.now() - t0) / 1000, eta = el / (i + 1) * (N - i - 1);
          prog((i + 1) / N, `${T('Rendering frame')} ${i + 1} / ${N} · ${enc.kind.toUpperCase()} · ${T('about')} ${Math.ceil(eta)} s ${T('left')}`);
          busy(`${T('Rendering')} ${Math.round((i + 1) / N * 100)}%`);
          await sleep(0);
        }
        if (!EXP.cancel) { prog(.99, T('Finishing the file…')); await enc.encoder.flush(); enc.muxer.finalize(); blob = new Blob([enc.target.buffer], {type: enc.mime}); }
        try { enc.encoder.close(); } catch (e) { }
      } else { blob = await recordAlpha(W, Hh, fps, N, sub, bitrate, c.recMime); ext = 'webm'; }
    }
  } catch (e) { console.error(e); toast(T('Export failed:') + ' ' + (e.message || e), 7000); prog(0, T('Export failed. Try a smaller size or the Standard quality.')); }
  guard(''); if (wake) wake.release().catch(() => { });
  if (S.bg.type !== bg0) S.bg.type = bg0;
  OVR.green = false; OVR.opaque = false; EXPORTING = false; EXP.busy = false; ROOT.classList.remove('rendering'); busy('');
  updateBackground(); layout();
  if (blob && !EXP.cancel) {
    EXP.blob = blob; EXP.url = URL.createObjectURL(blob);
    EXP.file = `${cleanName(LOGO.name)}-logo3d-${W}x${Hh}${fmt === 'green' ? '-' + (S.ex.key || 'green') : ''}${fmt === 'webm' ? '-alpha' : ''}${fmt === 'png' ? '-frames' : ''}.${ext}`;
    prog(1, `${T('Done in')} ${((performance.now() - t0) / 1000).toFixed(0)} s.`); toast(T('Your video is ready'));
  } else if (EXP.cancel) prog(0, T('Cancelled.'));
  playing = wasPlaying; updPlay(); updExportUI();
}
/* Transparent video: pass 1 renders every frame (any speed) to lossless WebP with alpha;
   pass 2 plays them back at exactly the frame rate into MediaRecorder. */
async function recordAlpha(W, Hh, fps, N, sub, bitrate, mime) {
  const frames = [], t0 = performance.now();
  for (let i = 0; i < N && !EXP.cancel; i++) {
    await renderFrameCalm(i / fps, sub, fps);
    const cv = canvas(W, Hh), x = cv.getContext('2d'); x.drawImage(R.domElement, 0, 0);
    frames.push(await new Promise(r => cv.toBlob(r, 'image/webp', 1)));
    prog((i + 1) / N * .6, `${T('Rendering frame')} ${i + 1} / ${N} (${T('pass 1 of 2')})`); busy(`${T('Rendering')} ${Math.round((i + 1) / N * 60)}%`);
    await sleep(0);
  }
  if (EXP.cancel) return null;
  const cv = canvas(W, Hh), x = cv.getContext('2d'), stream = cv.captureStream(0), track = stream.getVideoTracks()[0];
  const rec = new MediaRecorder(stream, {mimeType: mime, videoBitsPerSecond: bitrate}), chunks = [];
  rec.ondataavailable = e => e.data.size && chunks.push(e.data);
  const done = new Promise(r => rec.onstop = r);
  const bms = []; for (let i = 0; i < Math.min(8, frames.length); i++) bms.push(createImageBitmap(frames[i]));
  rec.start(); const start = performance.now();
  for (let i = 0; i < frames.length && !EXP.cancel; i++) {
    const bm = await bms[i]; if (i + 8 < frames.length) bms.push(createImageBitmap(frames[i + 8]));
    const wait = start + i * 1000 / fps - performance.now(); if (wait > 0) await sleep(wait);
    x.clearRect(0, 0, W, Hh); x.drawImage(bm, 0, 0); bm.close && bm.close(); track.requestFrame ? track.requestFrame() : stream.requestFrame && stream.requestFrame();
    bms[i] = null;
    if (i % 3 === 0) { prog(.6 + (i + 1) / frames.length * .4, `${T('Recording')} ${i + 1} / ${frames.length} (${T('pass 2 of 2, real time')})`); busy(`${T('Recording')} ${Math.round(60 + (i + 1) / frames.length * 40)}%`); }
  }
  await sleep(1000 / fps + 20); rec.stop(); await done; track.stop();
  return new Blob(chunks, {type: 'video/webm'});
}
async function savePNG() {
  if (!LOGO_MESH) return;
  const W = Math.max(128, S.ex.w), Hh = Math.max(128, S.ex.h), ss = exportSS(W, Hh);
  EXPORTING = true; if (S.ex.format === 'green') { OVR.green = true; updateBackground(); }
  setRenderSize(W, Hh, ss); if (S.bg.type === 'image') fitBgImage();
  if (LITE) renderFrame(tNow, 6, 30, 0); else renderFrame(tNow, 1, 30);
  const cv = canvas(W, Hh); cv.getContext('2d').drawImage(R.domElement, 0, 0);
  OVR.green = false; EXPORTING = false; updateBackground(); layout();
  cv.toBlob(b => { if (b) download(b, `${cleanName(LOGO.name)}-logo3d-${W}x${Hh}.png`); }, 'image/png');
  toast(T('PNG saved'));
}
/* ================================================================ Blender export
   A zip with logo.glb (every part its own object, materials, the camera and the animation baked
   frame by frame), studio.hdr (the same studio light the reflections use here) and setup_blender.py,
   which builds the lights, world, floor, glow and render settings in Blender. */
const BLENDER_SCRIPT = 'setup_blender.py';
/* a rigged character as a plain mesh in its pose at the current frame (its bone animation is not exported) */
function bakeSkinned(o) {
  const g = o.geometry.clone(), pos = g.attributes.position, v = new THREE.Vector3();
  for (const k of ['skinIndex', 'skinWeight']) g.deleteAttribute(k);
  g.morphAttributes = {};
  for (let i = 0; i < pos.count; i++) { v.fromBufferAttribute(o.geometry.attributes.position, i); o.applyBoneTransform(i, v); pos.setXYZ(i, v.x, v.y, v.z); }
  g.computeVertexNormals(); return g;
}
function blenderClone() {
  const skip = new Set(), names = new Map(), pairs = [], used = new Set(), temp = [];
  for (const s of SEGS) {
    if (s.sw) skip.add(s.sw); if (s.ov) skip.add(s.ov);
    names.set(s.group, s.u.k < 0 ? 'Logo' : s.u.gn ? `Letter ${s.u.gi + 1}` : `${s.pt.name || s.pt.kind || 'Part'}${s.u.letter ? ' ' + (s.u.li + 1) : ''}`);
  }
  for (const u of MSEGS) {
    const it = S.models[u.id]; if (!it) continue; const nm = it.name || 'Model';
    u.base.traverse(o => { if (o.name) names.set(o, o.name); });   /* the model's own object names */
    names.set(u.base, nm); names.set(u.group, nm + ' motion'); names.set(u.inner, nm + ' pivot'); names.set(u.inner.children[0], nm + ' size');
  }
  for (const k in COIL) names.set(COIL[k], 'Effect ' + k);
  names.set(PIVOT, 'Logo 3D'); names.set(LOGO_GROUP, 'Logo parts'); names.set(COILS, 'Effects 3D');
  if (LED.sc) names.set(LED.sc.group, 'LED set');
  const uname = n => { n = String(n || 'Object').replace(/[^\p{L}\p{N}\-_ ]+/gu, ' ').replace(/\s+/g, ' ').trim().slice(0, 50) || 'Object'; let k = n, i = 2; while (used.has(k)) k = `${n} ${i++}`; used.add(k); return k; };
  const walls = new Map(), isWall = m => m && m.isShaderMaterial && m.uniforms && m.uniforms.uGrid;
  const wallMat = m => { if (!walls.has(m)) { const w = bakeLedWall(m); temp.push(w, w.emissiveMap); walls.set(m, w); } return walls.get(m); };
  let inLed = false;
  const matName = m => { if (!m.name) m.name = m === FACE_MAT ? 'Logo face' : m === SIDE_MAT ? 'Logo sides' : m === BEVEL_MAT ? 'Logo bevel' : m === CARVE_MAT ? 'Logo carved' : inLed ? 'LED prop' : 'Logo material'; return m; };
  const ok = o => o.visible && !skip.has(o) && !o.isLight && !o.isLine && !o.isPoints && !o.isSprite && !o.isCamera &&
    !(o.isMesh && !o.userData.lamps && [].concat(o.material).some(m => !m || (m.isShaderMaterial && !isWall(m)) || m.blending === THREE.AdditiveBlending));
  const m4 = new THREE.Matrix4();
  /* The web shaders paint the second colour, the iris and the light inside a thing. Blender gets the same as a colour per point, and as real emission. */
  const painted = new Map(), smooth = (a, b, x) => { x = Math.min(1, Math.max(0, (x - a) / (b - a))); return x * x * (3 - 2 * x); };
  const mixOf = (k, x, y) => k === 'knaga' ? smooth(.30, .62, y) : k === 'krind' ? .78 * x : k === 'fleaf' ? .55 * x : k === 'fsilk' || k === 'fpetal' ? x : k === 'khorn' ? smooth(.15, .95, x) : smooth(.32, .68, x);
  const GLOWS = {ffire: ['#ffa63c', 5], kfire: [0, 3], fsilk: [1, .35], fpaper: [1, .45], fpetal: [1, .12], fwax: ['#ffb45a', .35]};
  const paint = (g, m) => {
    if (!m || Array.isArray(m) || !m.customProgramCacheKey) return null;
    const k = (/^det-([a-z]+)/.exec(m.customProgramCacheKey()) || [])[1], U = m.userData.two, two = U && U.uTwo && U.uTwo.value, D = g.attributes.aDuo, eye = k === 'keye' && U.uEye, duo = !eye && two && D && paintsTwo(k), L = GLOWS[k];
    if (!eye && !duo && !L) return null;
    if (!painted.has(m)) { const q = m.clone(); q.name = matName(m).name; if (eye || duo) { q.color.set('#ffffff'); q.vertexColors = true; } if (L) { q.emissive = L[0] === 1 ? m.color.clone() : new THREE.Color(L[0] || two); q.emissiveIntensity = L[1]; } painted.set(m, q); temp.push(q); }
    let o = g;
    if (eye) {
      /* a finer ball, so the edge of the iris and the pupil are sharp */
      g.computeBoundingSphere(); const e = U.uEye.value, rad = new THREE.Vector3().fromBufferAttribute(g.attributes.position, 0).length(); o = new THREE.SphereGeometry(rad, 72, 120).rotateX(Math.PI / 2); temp.push(o); const P = o.attributes.position, C = new Float32Array(P.count * 3), c0 = new THREE.Color();
      for (let i = 0; i < P.count; i++) { const x = P.getX(i) / rad, y = P.getY(i) / rad, a = Math.acos(Math.max(-1, Math.min(1, P.getZ(i) / rad))), ir = 1 - smooth(e.x - .03, e.x + .03, a), s = Math.sin(e.y), pu = 1 - smooth(s - .03, s + .03, Math.hypot(x * (e.z > 0 ? e.z : 1), y * (e.z < 0 ? -e.z : 1)));
        c0.copy(m.color).multiplyScalar(1 - .45 * smooth(.75, 1.35, a)).lerp(two.clone().multiplyScalar(.9 * (1.35 - .8 * smooth(e.x * .45, e.x, a))), ir).multiplyScalar(1 - .75 * smooth(e.x * .84, e.x * .98, a) * ir).multiplyScalar(1 - pu * ir).toArray(C, i * 3); }
      o.setAttribute('color', new THREE.BufferAttribute(C, 3));
    } else if (duo) {
      const A = g.attributes.color, N = D.count, C = new Float32Array(N * 3), c0 = new THREE.Color(); o = new THREE.BufferGeometry(); for (const n in g.attributes) if (n !== 'color' && n[0] !== 'a') o.setAttribute(n, g.attributes[n]); o.setIndex(g.index); temp.push(o);
      for (let i = 0; i < N; i++) { c0.copy(m.color).lerp(two, mixOf(k, D.getX(i), D.getY(i))); const s = A ? A.getX(i) : 1; C[i * 3] = c0.r * s; C[i * 3 + 1] = c0.g * s; C[i * 3 + 2] = c0.b * s; }
      o.setAttribute('color', new THREE.BufferAttribute(C, 3));
    }
    return [o, painted.get(m)];
  };
  const bakeInstances = (im, only) => {
    /* chain links, beads and coil spikes become one ordinary mesh (Blender's importer and every other app read that) */
    const gs = [];
    for (let i = 0; i < im.count; i++) { if (only && !only(i)) continue; im.getMatrixAt(i, m4); if (Math.abs(m4.determinant()) < 1e-12) continue; const g = im.geometry.clone(); g.applyMatrix4(m4); if (only) g.deleteAttribute('aI');
      if (im.instanceColor && !only) { const q = new THREE.Color(), A = g.attributes.color, n = g.attributes.position.count, C = new Float32Array(n * 3); im.getColorAt(i, q); for (let j = 0; j < n; j++) { C[j * 3] = q.r * (A ? A.getX(j) : 1); C[j * 3 + 1] = q.g * (A ? A.getY(j) : 1); C[j * 3 + 2] = q.b * (A ? A.getZ(j) : 1); } g.setAttribute('color', new THREE.BufferAttribute(C, 3)); }   /* every copy keeps its own colour */
      gs.push(g); }
    if (!gs.length) return null;
    const g = mergeGeometries(gs); gs.forEach(x => x.dispose()); if (g) temp.push(g); return g;
  };
  const cl = (o, name) => {
    if (!ok(o)) return null;
    let c;
    if (o.name === 'fur') return null;   /* fur is a web shader: in Blender it is the bare skin, ready for real hair */
    if (o.userData.lamps) { c = new THREE.Group(); const H = o.userData.lamps, inv = []; H.forEach((h, j) => { const g = bakeInstances(o, i => i % H.length === j); if (!g) return; const m = new THREE.MeshStandardMaterial({name: `${name} ${j + 1}`, color: h, roughness: .2, emissive: h, emissiveIntensity: 3}); temp.push(m); const q = new THREE.Mesh(g, m); q.name = uname('Lamps'); inv.push(q); }); if (!inv.length) return null; c.add(...inv); }   /* little lamps with a light of their own, one mesh per colour */
    else if (o.isInstancedMesh) { const g = bakeInstances(o); if (!g) return null; c = new THREE.Mesh(g, matName(o.material)); }
    else if (o.isMesh && isWall(o.material)) c = new THREE.Mesh(o.geometry, wallMat(o.material));
    else if (o.isSkinnedMesh) { const g = bakeSkinned(o); temp.push(g); c = new THREE.Mesh(g, Array.isArray(o.material) ? o.material.map(matName) : matName(o.material)); }
    else if (o.isMesh) { const q = paint(o.geometry, o.material); c = q ? new THREE.Mesh(q[0], q[1]) : new THREE.Mesh(o.geometry, Array.isArray(o.material) ? o.material.map(matName) : matName(o.material)); }
    else c = new THREE.Group();
    c.name = uname(names.get(o) || name);
    c.position.copy(o.position); c.quaternion.copy(o.quaternion); c.scale.copy(o.scale);
    pairs.push([o, c]);
    for (const ch of o.children) { const cc = cl(ch, inLed ? (ch.isMesh && isWall(ch.material) ? 'LED wall' : 'LED prop') : c.name + (ch.isMesh ? ' mesh' : ' shape')); if (cc) c.add(cc); }
    /* drop empty branches */
    if (!c.isMesh && !c.children.length) { c.removeFromParent(); pairs.pop(); return null; }
    return c;
  };
  const roots = [cl(PIVOT, 'Logo 3D')];
  if (LED.sc) { inLed = true; roots.push(cl(LED.sc.group, 'LED set')); inLed = false; }
  if (FREE && FREE.children.some(o => o.visible)) roots.push(cl(FREE, 'Models'));
  roots.splice(0, roots.length, ...roots.filter(Boolean));
  return {roots, pairs: pairs.filter(([, c]) => c.parent || roots.includes(c)), temp};
}
/* fold empties that never move into their only child, so Blender's outliner reads Logo 3D > Logo parts > Text */
function foldStatic(roots, moving) {
  let changed = true;
  while (changed) {
    changed = false;
    const all = []; roots.forEach(r => r.traverse(o => all.push(o)));
    for (const c of all) {
      if (c.isMesh || roots.includes(c) || moving.has(c) || c.children.length !== 1 || !c.parent) continue;
      const k = c.children[0]; if (moving.has(k)) continue;
      c.updateMatrix(); k.updateMatrix(); k.applyMatrix4(c.matrix);
      const par = c.parent, i = par.children.indexOf(c); c.remove(k); par.children[i] = k; k.parent = par; c.parent = null;
      k.name = c.name; changed = true; break;
    }
  }
}
/* an LED wall is a shader; bake it into an emissive picture (the dots run up to ~2.4x, so keep headroom and boost it back) */
function bakeLedWall(src) {
  const u = src.uniforms, gx = u.uGrid.value.x, gy = u.uGrid.value.y, K = 4;
  const w = Math.round(clamp(gx * 22, 256, 2048)), h = Math.round(clamp(gy * 22, 128, 2048));
  const mat = new THREE.ShaderMaterial({vertexShader: 'varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}', fragmentShader: src.fragmentShader, uniforms: THREE.UniformsUtils.clone(u), depthTest: false, depthWrite: false});
  mat.uniforms.uBright.value = u.uBright.value / K;
  const rt = new THREE.WebGLRenderTarget(w, h, {colorSpace: THREE.SRGBColorSpace, depthBuffer: false}), q = new FullScreenQuad(mat), px = new Uint8Array(w * h * 4), prev = R.getRenderTarget();
  R.setRenderTarget(rt); q.render(R); R.readRenderTargetPixels(rt, 0, 0, w, h, px); R.setRenderTarget(prev);
  q.dispose(); mat.dispose(); rt.dispose();
  const cv = canvas(w, h), x = cv.getContext('2d'), id = x.createImageData(w, h);
  for (let y = 0; y < h; y++) id.data.set(px.subarray((h - 1 - y) * w * 4, (h - y) * w * 4), y * w * 4);
  for (let i = 3; i < id.data.length; i += 4) id.data[i] = 255;
  x.putImageData(id, 0, 0);
  const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace;
  return new THREE.MeshStandardMaterial({name: 'LED wall', color: 0x000000, roughness: .9, metalness: 0, emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: K, side: src.side});
}
function bakeStudioHDR(w = 2048) {
  /* the reflection studio (or the LED set) seen from the logo, as an equirectangular Radiance .hdr laid out the way Blender reads it */
  const h = w / 2, e = LED.sc ? ledEnvScene() : (() => { const sc = envScene(S.fx.light); return {sc, done: () => disposeEnvScene(sc)}; })();
  const crt = new THREE.WebGLCubeRenderTarget(768, {type: THREE.HalfFloatType}), cc = new THREE.CubeCamera(.05, 100, crt);
  cc.update(R, e.sc); e.done();
  const mat = new THREE.ShaderMaterial({uniforms: {t: {value: crt.texture}}, depthTest: false, depthWrite: false,
    vertexShader: 'varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}',
    /* Blender: u=.5 looks down +X, u=.25 down +Y, the top row is straight up (+Z); three.js is Y-up */
    fragmentShader: 'uniform samplerCube t;varying vec2 vUv;void main(){float ph=(.5-vUv.x)*6.28318531,th=(vUv.y-.5)*3.14159265;vec3 b=vec3(cos(th)*cos(ph),cos(th)*sin(ph),sin(th));gl_FragColor=vec4(textureCube(t,vec3(b.x,b.z,-b.y)).rgb,1.);}'});
  const q = new FullScreenQuad(mat), px = new Float32Array(w * h * 4);
  let rt = new THREE.WebGLRenderTarget(w, h, {type: THREE.FloatType, depthBuffer: false});
  const prev = R.getRenderTarget();
  try { R.setRenderTarget(rt); q.render(R); R.readRenderTargetPixels(rt, 0, 0, w, h, px); }
  catch (err) {
    /* no float read-back: use half floats */
    rt.dispose(); rt = new THREE.WebGLRenderTarget(w, h, {type: THREE.HalfFloatType, depthBuffer: false});
    const hp = new Uint16Array(w * h * 4); R.setRenderTarget(rt); q.render(R); R.readRenderTargetPixels(rt, 0, 0, w, h, hp);
    for (let i = 0; i < hp.length; i++) px[i] = THREE.DataUtils.fromHalfFloat(hp[i]);
  }
  R.setRenderTarget(prev); q.dispose(); mat.dispose(); rt.dispose(); crt.dispose();
  /* Radiance RGBE, top row first */
  const head = new TextEncoder().encode(`#?RADIANCE\n# Logo 3D studio light\nFORMAT=32-bit_rle_rgbe\n\n-Y ${h} +X ${w}\n`);
  const out = new Uint8Array(head.length + w * h * 4); out.set(head);
  let o = head.length;
  for (let y = h - 1; y >= 0; y--) for (let x = 0; x < w; x++, o += 4) {
    const i = (y * w + x) * 4, r = Math.max(0, px[i]), g = Math.max(0, px[i + 1]), b = Math.max(0, px[i + 2]), m = Math.max(r, g, b);
    if (!(m > 1e-32) || !isFinite(m)) continue;
    let ex = Math.floor(Math.log2(m)) + 1, sc = 256 / 2 ** ex; if (m * sc >= 256) { ex++; sc /= 2; }
    out[o] = r * sc; out[o + 1] = g * sc; out[o + 2] = b * sc; out[o + 3] = ex + 128;
  }
  return out;
}
/* a small zip writer: DEFLATE through the browser's CompressionStream where there is one, else stored */
const CRC_T = (() => { const t = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
function crc32(d) { let c = 0xffffffff; for (let i = 0; i < d.length; i++) c = CRC_T[(c ^ d[i]) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; }
async function deflateRaw(d) {
  if (typeof CompressionStream === 'undefined') return null;
  try { return new Uint8Array(await new Response(new Blob([d]).stream().pipeThrough(new CompressionStream('deflate-raw'))).arrayBuffer()); } catch (e) { return null; }
}
async function makeZip(files) {
  const parts = [], central = [], now = new Date(), enc = new TextEncoder();
  const dt = ((now.getHours() << 11) | (now.getMinutes() << 5) | (now.getSeconds() >> 1)) & 0xffff, dd = (((now.getFullYear() - 1980) << 9) | ((now.getMonth() + 1) << 5) | now.getDate()) & 0xffff;
  let off = 0;
  for (const f of files) {
    const name = enc.encode(f.name), crc = crc32(f.data), z = f.store ? null : await deflateRaw(f.data), useZ = z && z.length < f.data.length, body = useZ ? z : f.data;
    const lh = new DataView(new ArrayBuffer(30));
    lh.setUint32(0, 0x04034b50, true); lh.setUint16(4, 20, true); lh.setUint16(6, 0x0800, true); lh.setUint16(8, useZ ? 8 : 0, true);
    lh.setUint16(10, dt, true); lh.setUint16(12, dd, true); lh.setUint32(14, crc, true); lh.setUint32(18, body.length, true); lh.setUint32(22, f.data.length, true); lh.setUint16(26, name.length, true);
    parts.push(lh.buffer, name, body);
    const ch = new DataView(new ArrayBuffer(46));
    ch.setUint32(0, 0x02014b50, true); ch.setUint16(4, 20, true); ch.setUint16(6, 20, true); ch.setUint16(8, 0x0800, true); ch.setUint16(10, useZ ? 8 : 0, true);
    ch.setUint16(12, dt, true); ch.setUint16(14, dd, true); ch.setUint32(16, crc, true); ch.setUint32(20, body.length, true); ch.setUint32(24, f.data.length, true); ch.setUint16(28, name.length, true);
    ch.setUint32(42, off, true);
    central.push(ch.buffer, name);
    off += 30 + name.length + body.length;
  }
  const csize = central.reduce((s, b) => s + b.byteLength, 0), end = new DataView(new ArrayBuffer(22));
  end.setUint32(0, 0x06054b50, true); end.setUint16(8, files.length, true); end.setUint16(10, files.length, true); end.setUint32(12, csize, true); end.setUint32(16, off, true);
  return new Blob([...parts, ...central, end.buffer], {type: 'application/zip'});
}
function blenderConfig(W, Hh, fps, N, fovs) {
  const L = LIGHT_DEF[S.fx.light] || LIGHT_DEF.studio, k = S.fx.lightAmt, b = S.bg, bl = S.fx.bloom + (L.bloom || 0) * k;
  const bgType = b.type === 'image' ? 'color' : LED.sc && b.type !== 'transparent' ? 'color' : b.type;
  return {
    tool: 'Logo 3D', version: 1, name: LOGO.name || 'logo', width: W, height: Hh, fps, frames: N, seconds: S.ex.dur, loop: !!S.ex.loop,
    fov: fovs[0], fovs: fovs.some(f => Math.abs(f - fovs[0]) > 1e-3) ? fovs.slice(0, N).map(f => +f.toFixed(3)) : null,
    light: {id: S.fx.light, amount: k, key: [L.key[0], L.key[1] * k], rim: [L.rim[0], L.rim[1] * k], spot: (L.spot || 0) * k,
      keyPos: KEY.position.toArray(), rimPos: RIM.position.toArray(), spotPos: SPOT.position.toArray()},
    background: {type: bgType, color: LED.sc ? LED.sc.bg : b.color, g1: b.g1, g2: b.g2, gradient: b.gType, shadow: !!b.shadow && !LED.sc, shadowAmount: b.shadowAmt,
      reflect: !!b.reflect && !LED.sc, reflectAmount: b.reflectAmt, reflectBlur: b.reflectBlur, floorY: +FLOOR.y.toFixed(4)},
    led: LED.sc ? {id: S.led.id, c1: S.led.c1, c2: S.led.c2} : null,
    material: {id: S.mat.id, rough: S.mat.rough, metal: S.mat.metal, shine: S.mat.shine},
    effects: {glow: +Math.min(2, bl).toFixed(3), exposure: S.fx.grade.exposure, dof: S.fx.cam.dof, motionBlur: S.fx.cam.mblur, vignette: S.fx.vignette},
    notes: ['Particles, flying objects, fog, the shine sweep, the vignette and the colour grade are web effects and are not in the Blender scene. LED walls come as still pictures (their motion stays in the web tool).'],
  };
}
async function exportBlender() {
  if (EXP.busy || !LOGO_MESH) return;
  if (TAB !== 'export') { TAB = 'export'; renderPane(); }
  const W = Math.max(128, S.ex.w & ~1), Hh = Math.max(128, S.ex.h & ~1), fps = +S.ex.fps, N = Math.round(S.ex.dur * fps), D = S.ex.dur;
  EXP.busy = true; EXP.cancel = false; updExportUI();
  const wasPlaying = playing; playing = false; updPlay();
  EXPORTING = true; CAM.aspect = W / Hh; CAM.updateProjectionMatrix();
  busy(T('Making the Blender files…')); prog(.02, T('Getting the script…'));
  let temp = [];
  try {
    const sr = await fetch(BLENDER_SCRIPT, {cache: 'no-cache'}); if (!sr.ok) throw new Error(T('setup_blender.py is missing from the site.'));
    const script = await sr.text(); if (!script.includes('__LOGO3D_CONFIG__')) throw new Error(T('setup_blender.py is not the Logo 3D script.'));
    const {GLTFExporter} = await import('three/addons/GLTFExporter.js');
    OVR.freeze = true; applyTime(0); PIVOT.updateMatrixWorld(true);
    const cl = blenderClone(); temp = cl.temp;
    if (!cl.roots.length) throw new Error(T('Nothing to export.'));
    const scene = new THREE.Scene(); scene.name = 'Logo 3D'; scene.add(...cl.roots);
    const cam = new THREE.PerspectiveCamera(CAM.fov, W / Hh, CAM.near, CAM.far); cam.name = 'Camera'; scene.add(cam);
    /* bake every frame; a perfect loop gets one more key equal to the first, so Blender's motion blur wraps cleanly */
    const K = S.ex.loop ? N + 1 : N, times = new Float32Array(K), rec = cl.pairs.map(() => ({p: new Float32Array(K * 3), q: new Float32Array(K * 4), s: new Float32Array(K * 3)}));
    const cr = {p: new Float32Array(K * 3), q: new Float32Array(K * 4)}, fovs = [];
    const fixQ = (a, i) => { if (i && a[i * 4] * a[i * 4 - 4] + a[i * 4 + 1] * a[i * 4 - 3] + a[i * 4 + 2] * a[i * 4 - 2] + a[i * 4 + 3] * a[i * 4 - 1] < 0) for (let j = 0; j < 4; j++) a[i * 4 + j] *= -1; };
    for (let i = 0; i < K; i++) {
      const t = i / fps; times[i] = t; applyTime(Math.min(t, D));
      cl.pairs.forEach(([o], j) => { const r = rec[j]; o.position.toArray(r.p, i * 3); o.quaternion.toArray(r.q, i * 4); fixQ(r.q, i); o.scale.toArray(r.s, i * 3); });
      CAM.position.toArray(cr.p, i * 3); CAM.quaternion.toArray(cr.q, i * 4); fixQ(cr.q, i); fovs.push(CAM.fov);
      if (i % 20 === 0) { prog(.05 + .35 * i / K, `${T('Baking the animation')} ${i} / ${K}`); await sleep(0); }
      if (EXP.cancel) throw new Error('cancel');
    }
    const varies = (a, n) => { for (let i = n; i < a.length; i++) if (Math.abs(a[i] - a[i % n]) > 1e-5) return true; return false; };
    const tracks = [];
    const moving = new Set();
    const addT = (node, r, hasS) => {
      const n0 = tracks.length;
      if (varies(r.p, 3)) tracks.push(new THREE.VectorKeyframeTrack(node.uuid + '.position', times, r.p));
      if (varies(r.q, 4)) tracks.push(new THREE.QuaternionKeyframeTrack(node.uuid + '.quaternion', times, r.q));
      if (hasS && varies(r.s, 3)) tracks.push(new THREE.VectorKeyframeTrack(node.uuid + '.scale', times, r.s));
      if (tracks.length > n0) moving.add(node);
      node.position.fromArray(r.p, 0); node.quaternion.fromArray(r.q, 0); if (hasS) node.scale.fromArray(r.s, 0);
    };
    cl.pairs.forEach(([, c], j) => addT(c, rec[j], true)); addT(cam, cr, false); cam.fov = fovs[0]; cam.updateProjectionMatrix();
    foldStatic(cl.roots, moving);
    const clip = new THREE.AnimationClip('Logo 3D loop', (K - 1) / fps, tracks);
    prog(.45, T('Writing logo.glb…')); await sleep(0);
    const swap = []; scene.traverse(o => { for (const m of o.material ? [].concat(o.material) : []) if (m.normalMap && m.normalMap.userData.canvas) { const t = new THREE.CanvasTexture(m.normalMap.userData.canvas); swap.push([m, m.normalMap, t]); m.normalMap = t; } });
    let glb; try { glb = await new GLTFExporter().parseAsync(scene, {binary: true, animations: tracks.length ? [clip] : [], onlyVisible: true, maxTextureSize: 2048}); } finally { swap.forEach(([m, n, t]) => { m.normalMap = n; t.dispose(); }); }
    prog(.7, T('Baking the studio light…')); await sleep(0);
    const hdr = bakeStudioHDR();
    const cfg = blenderConfig(W, Hh, fps, N, fovs);
    /* the settings go inside the script, so one file carries everything; ' and \ never appear raw */
    const json = JSON.stringify(cfg).replace(/[\u007f-\uffff]/g, c => '\\u' + c.charCodeAt(0).toString(16).padStart(4, '0')).replace(/'/g, '\\u0027');
    const py = script.replace('__LOGO3D_CONFIG__', json);
    const base = `${cleanName(LOGO.name)}-logo3d-blender`, enc = new TextEncoder();
    const readme = `Logo 3D for Blender\r\n===================\r\n\r\nlogo.glb          the logo: every part is its own object, with its materials, the camera and the ${D} s animation (${N} frames at ${fps} fps).\r\nstudio.hdr        the studio light and reflections from the web tool (${S.fx.light}).\r\nsetup_blender.py  builds the scene in Blender: lights, world, floor, glow, camera and render settings (${W} x ${Hh}).\r\n\r\nHow to use (Blender 4.2 or newer)\r\n1. Unzip and keep the three files together in one folder.\r\n2. Open Blender, go to the Scripting tab, press Open, choose setup_blender.py and press Run Script.\r\n   Or in a terminal:  blender --python setup_blender.py\r\n   To render without opening Blender:  blender -b --python setup_blender.py -- --render\r\n3. The script saves logo3d.blend in the same folder. Render > Render Animation (Ctrl+F12) writes the video to the render folder.\r\n\r\nSettings you can change are at the top of setup_blender.py (engine, samples, GPU, MP4 or PNG frames).\r\n${cfg.notes.join('\r\n')}\r\n`;
    prog(.85, T('Packing the zip…')); await sleep(0);
    const zip = await makeZip([{name: `${base}/logo.glb`, data: new Uint8Array(glb)}, {name: `${base}/studio.hdr`, data: hdr}, {name: `${base}/setup_blender.py`, data: enc.encode(py)}, {name: `${base}/README.txt`, data: enc.encode(readme)}]);
    EXP.blender = {blob: zip, file: base + '.zip', glb: glb.byteLength, hdr: hdr.length, tracks: tracks.length, objects: cl.pairs.length};
    download(zip, base + '.zip');
    prog(1, `${T('Blender files ready')}: ${base}.zip · ${(zip.size / 1048576).toFixed(1)} MB`); toast(T('Blender files ready'));
  } catch (e) {
    if (e.message === 'cancel') prog(0, T('Cancelled.'));
    else { console.error(e); toast(T('Blender export failed:') + ' ' + (e.message || e), 7000); prog(0, T('Blender export failed.')); }
  }
  temp.forEach(g => g && g.dispose && g.dispose());
  OVR.freeze = false; EXPORTING = false; EXP.busy = false; busy('');
  layout(); applyTime(tNow); DIRTY = true;
  playing = wasPlaying; updPlay(); updExportUI();
}
/* Loop check: the jump from the last frame to the first should be no bigger than a normal step. */
function loopCheck() {
  const fps = S.ex.fps, D = S.ex.dur, w = 240, h = Math.round(240 * S.ex.h / S.ex.w), grab = t => { renderFrame(t, 1, fps); const c = canvas(w, h), x = c.getContext('2d', {willReadFrequently: true}); x.drawImage(R.domElement, 0, 0, w, h); return x.getImageData(0, 0, w, h).data; };
  EXPORTING = true; setRenderSize(w, h, 1);
  const last = grab(D - 1 / fps), first = grab(0), second = grab(1 / fps), third = grab(2 / fps);
  EXPORTING = false; layout();
  const diff = (a, b) => { let s = 0; for (let i = 0; i < a.length; i += 4) s += Math.abs(a[i] - b[i]) + Math.abs(a[i + 1] - b[i + 1]) + Math.abs(a[i + 2] - b[i + 2]); return s / (a.length / 4) / 3; };
  const jump = diff(last, first), step = Math.max(diff(first, second), diff(second, third), .05);
  const ok = jump <= step * 1.8 + .4;
  const msg = ok ? `${T('Seamless loop')} ✓ (${T('jump')} ${jump.toFixed(2)} · ${T('normal step')} ${step.toFixed(2)})` : `${T('The loop jumps')} (${jump.toFixed(2)} ${T('vs')} ${step.toFixed(2)}). ${S.ex.loop ? T('Check your keyframes or set the loop mode to Loop.') : T('Switch on "Make it a perfect loop".')}`;
  prog(0, msg); toast(msg, 5000);
  return {ok, jump, step};
}

/* ================================================================ events */
function bind() {
  ROOT.addEventListener('click', e => {
    const b = e.target.closest('button,[data-act]'); if (!b || !ROOT.contains(b)) return;
    const d = b.dataset;
    if (d.tool) { if (d.tool === 'poster' && window.switchTool) window.switchTool('poster'); return; }
    if (d.tab) { TAB = d.tab; renderPane(); UI.scroll.scrollTop = 0; DIRTY = true; return; }
    if (d.seg !== undefined) { SEG.sel = SEG.sel === +d.seg ? -1 : +d.seg; MSEL = ''; renderPane(); DIRTY = true; return; }
    if (d.model !== undefined) { MSEL = MSEL === d.model ? '' : d.model; SEG.sel = -1; renderPane(); DIRTY = true; return; }
    if (d.src) { const on = d.src === 'text'; if (on === !!S.text.on) return; snap(); const before = deep(S); S.text.on = on; if (!on && LOGO.imageSrc) { LOGO.src = LOGO.imageSrc; LOGO.name = LOGO.imageName; } applyAll(before); hideTips(); return; }
    if (d.pick) {
      const v = d.num ? +d.v : d.v; if (getP(S, d.pick) === v && d.pick !== 'anim.sub') return;
      setP(S, d.pick, v); onChange(d.pick); snapLater();
      if (d.pick.startsWith('text.')) renderSrc(); else renderPane();
      return;
    }
    if (d.fold) { FOLD[d.fold] = FOLD[d.fold] ? 0 : 1; lsSet('l3d.fold', JSON.stringify(FOLD)); renderPane(); const f = UI.pane.querySelector(`[data-fold="${d.fold}"]`); if (f) { f.focus({preventScroll: true}); if (FOLD[d.fold]) { const y = f.getBoundingClientRect().top - UI.scroll.getBoundingClientRect().top; if (y > UI.scroll.clientHeight * .45) UI.scroll.scrollBy({top: y - 8, behavior: 'smooth'}); } } return; }
    if (d.coil) { CSEL = CSEL === d.coil ? '' : d.coil; renderPane(); DIRTY = true; return; }
    if (d.tog) { setP(S, d.tog, getP(S, d.tog) > 0 ? 0 : .6); if (d.tog.startsWith('fx.coils.')) CSEL = getP(S, d.tog) > 0 ? d.tog.slice(9) : ''; onChange(d.tog); snapLater(); renderPane(); return; }
    if (d.tex) { pickTexture(d.tex); return; }
    if (d.grad) { const g = GRADS.find(q => q[0] === d.grad); Object.assign(S.paint, {stops: gradStops(g), type: g[3], angle: g[4], flip: false}); onChange('paint.stops'); snapLater(); renderPane(); return; }
    if (d.finish) { applyFinish(FINISHES.find(q => q.id === d.finish)); return; }
    if (d.mine) { if (MINE[+d.mine]) applyMine(MINE[+d.mine]); return; }
    if (d.mat) { const m = matDef(d.mat); S.mat.id = m.id; Object.assign(S.mat, m.p, {film: 0, glow: 0}); const wasExact = S.mat.exact; S.mat.exact = false; if (m.side && S.obj.colorMode === 'solid') S.obj.color = m.base; onChange('mat.id'); if (wasExact) renderSrc(); snapLater(); renderPane(); return; }
    if (d.preset) { applyPreset(d.preset); return; }
    if (d.ktr) { KSEL = {tr: d.ktr, i: null}; renderPane(); return; }
    if (b.id === 'l3Go') { doExport(); return; }
    if (b.id === 'l3Many') { exportMany(); return; }
    if (b.id === 'l3Help') { if (ROOT.querySelector('#l3Tip')) hideTips(); else { showTips(true); UI.scroll.scrollTop = 0; } return; }
    if (b.id === 'l3ExpTop') { TAB = 'export'; renderPane(); doExport(); return; }
    if (b.id === 'l3Cancel') { EXP.cancel = true; return; }
    if (b.id === 'l3Play') { playing = !playing; updPlay(); return; }
    if (b.id === 'l3Reset') { S.view = {az: 0, el: 0}; S.obj.zoom = 1; DIRTY = true; saveLater(); if (TAB === 'object') renderPane(); return; }
    if (b.id === 'l3Undo') { undo(); return; }
    if (b.id === 'l3Redo') { redo(); return; }
    const a = d.act; if (!a) return;
    if (a === 'safeOff') { lsSet('l3d.safe', '0'); location.reload(); return; }
    if (a === 'tipsOk') hideTips();
    else if (a === 'giz') setGizMode(d.v);
    else if (a === 'manyT') { const m = S.ex.many, v = d.v, i = m.indexOf(v); S.ex.many = i < 0 ? [...m, v] : m.filter(q => q !== v); saveLater(); renderPane(); }
    else if (a === 'rvPlay') { tNow = 0; playing = true; updPlay(); DIRTY = true; }
    else if (a === 'gizDone') { CSEL = ''; MSEL = ''; SEG.sel = -1; if (onStage()) renderPane(); DIRTY = true; }
    else if (a === 'resetPlace') { const u = selectedUnits()[0], it = u && itemOf(u); if (it) { snap(); Object.assign(it, PLACE0, it.home ? it.home : u.model ? {x: it.hx ?? 0, y: it.hy ?? 0, s: it.hs ?? 1} : {}); placeFloor(); renderPane(); saveLater(); DIRTY = true; } }
    else if (a === 'coilReset') { snap(); S.fx.auraPos[CSEL] = {...PLACE0, ...COIL0}; onChange('fx.auraPos'); renderPane(); }
    else if (a === 'lib') addLibModel(d.id);
    else if (a === 'hold') toggleHold(d.kind, d.id);
    else if (a === 'holdSel') { HSEL = d.id; renderPane(); }
    else if (a === 'holdDel') { HSEL = ''; removeModel(d.id); }
    else if (a === 'holdMove') { MSEL = d.id; SEG.sel = -1; TAB = 'models'; renderPane(); DIRTY = true; }
    else if (a === 'modelDup') duplicateModel(MSEL);
    else if (a === 'modelDel') removeModel(MSEL);
    else if (a === 'stopAdd') { const P = S.paint.stops.sort((p, q) => p.p - q.p); let k = 0; for (let i = 1; i < P.length - 1; i++) if (P[i + 1].p - P[i].p > P[k + 1].p - P[k].p) k = i; const A = new THREE.Color(P[k].c).lerp(new THREE.Color(P[k + 1].c), .5); P.splice(k + 1, 0, {c: '#' + A.getHexString(), p: +((P[k].p + P[k + 1].p) / 2).toFixed(2)}); onChange('paint.stops'); snapLater(); renderPane(); }
    else if (a === 'stopDel') { S.paint.stops.splice(+b.dataset.i, 1); onChange('paint.stops'); snapLater(); renderPane(); }
    else if (a === 'stopFlip') { S.paint.flip = !S.paint.flip; onChange('paint.flip'); snapLater(); renderPane(); }
    else if (a === 'mineSave') saveMine();
    else if (a === 'mineDel') { const q = MINE.splice(+b.dataset.i, 1)[0]; lsSet('l3d.myMats', JSON.stringify(MINE)); renderPane(); if (q) toast(T('Deleted') + ': ' + q.n); }
    else if (a === 'fixLetters') lettersByHand();
    else if (a === 'autoLetters') { SEG.userL = null; IDB.set('letters', null); schedule('geo', 0); renderPane(); toast(T('Letters found automatically again')); }
    else if (a === 'newLetters') { snap(); S.parts.cut = 2; SEG.user = null; IDB.set('parts', null); schedule('cut', 0); renderPane(); saveLater(); }
    else if (a === 'paintParts') { playing = false; updPlay(); openPaint(); }
    else if (a === 'autoParts') { SEG.user = null; IDB.set('parts', null); schedule('detect', 0); toast(T('Parts found automatically again')); }
    else if (a === 'png') savePNG();
    else if (a === 'blender') exportBlender();
    else if (a === 'loopCheck') loopCheck();
    else if (a === 'dl') download(EXP.blob, EXP.file);
    else if (a === 'share') { const f = new File([EXP.blob], EXP.file, {type: EXP.blob.type}); if (navigator.canShare && navigator.canShare({files: [f]})) navigator.share({files: [f]}).catch(() => { }); else download(EXP.blob, EXP.file); }
    else if (a === 'saveProj') saveProject();
    else if (a === 'saveStyle') { const s = deep(S); delete s.view; lsSet('l3d.myStyle', JSON.stringify(s)); download(new Blob([JSON.stringify(s, null, 1)], {type: 'application/json'}), 'my-logo3d-style.json'); renderPresets(); toast(T('Style saved in this browser and downloaded as a file')); }
    else if (a === 'myStyle') { try { const before = deep(S); snap(); const my = JSON.parse(lsGet('l3d.myStyle')); S = healLed(merge(merge(deep(DEF), {view: S.view}), my), my); applyAll(before); toast(T('My style loaded')); } catch (e) { toast(T('Could not load the saved style.')); } }
    else if (a === 'resetAll') { const before = deep(S); snap(); const keepText = S.text; S = deep(DEF); S.text = keepText; applyAll(before); toast(T('Settings reset')); }
    else if (a === 'ledCols') { const c = LED_COLS[S.led.id]; if (c) { S.led.c1 = c[0]; S.led.c2 = c[1]; onChange('led.c1'); renderPane(); } }
    else if (a === 'ledBalloon' || a === 'ledChrome') {
      snap(); const m = matDef(a === 'ledBalloon' ? 'foil' : 'liquid'); S.mat.id = m.id; Object.assign(S.mat, m.p); S.obj.shape = 'round'; S.obj.colorMode = 'solid';
      S.obj.color = a === 'ledBalloon' ? ({party: '#ffcf70', clouds: '#bfe9ff', spooky: '#ffb35c', trophy: '#f3f5f8', garden: '#ffd27a', stage: '#ffc6ec'}[S.led.id] || '#e9e3ff') : '#f3f5f8';
      S.obj.detail = .35; onChange('obj.shape'); onChange('mat.id'); toast(T(a === 'ledBalloon' ? 'Balloon letters' : 'Chrome letters'));
    }
    else if (a === 'airShuffle' || a === 'airStd') { const k = d.id + 'Set'; snap(); if (a === 'airShuffle') S.fx[k].seed = newSeed(); else { S.fx[k] = {...(d.id === 'part' ? PART_SET : FLY_SET)}; if (d.id === 'fly') S.fx.flySize = 1; } onChange('fx.' + k); renderPane(); }
    else if (a === 'auraShuffle') shuffleAura(d.id); else if (a === 'auraStd') { snap(); Object.assign(S.fx.auraVar, {seed: {}, move: {}, places: 1}); onChange('fx.auraVar'); renderPane(); }
    else if (a === 'exactOn' || a === 'exactOff') setExact(a === 'exactOn');
    else if (a === 'matReset') { Object.assign(S.mat, matDef(S.mat.id).p, {film: 0, glow: 0}); onChange('mat.rough'); renderPane(); }
    else if (a === 'kAdd') {
      const tr = (KSEL && KSEL.tr) || 'rotY', d2 = TRACKS.find(x => x[0] === tr), p = +(tNow / S.ex.dur).toFixed(3), ks = S.anim.custom.tracks[tr];
      const cur = evalTrack(tr, p); let i = ks.findIndex(k => Math.abs(k.t - p) < .01);
      if (i < 0) { ks.push({t: p, v: cur ?? d2[5], e: 'inout'}); i = ks.length - 1; }
      S.anim.custom.on = true; KSEL = {tr, i}; onChange('anim.custom'); snapLater(); renderPane();
    } else if (a === 'kDel') { if (KSEL && KSEL.i != null) { S.anim.custom.tracks[KSEL.tr].splice(KSEL.i, 1); KSEL.i = null; onChange('anim.custom'); snapLater(); renderPane(); } }
    else if (a === 'kClear') { const tr = (KSEL && KSEL.tr) || 'rotY'; S.anim.custom.tracks[tr] = []; KSEL = {tr, i: null}; onChange('anim.custom'); snapLater(); renderPane(); }
  });
  ROOT.addEventListener('input', e => {
    const el = e.target;
    if (el.id === 'l3Txt') { S.text.value = el.value; onChange('text.value'); snapLater(); return; }
    if (el.id === 'l3Scrub') { playing = false; updPlay(); tNow = +el.value / 1000 * S.ex.dur; DIRTY = true; return; }
    if (el.id === 'l3KV' && KSEL && KSEL.i != null) { const k = S.anim.custom.tracks[KSEL.tr][KSEL.i], d2 = TRACKS.find(x => x[0] === KSEL.tr); k.v = +el.value; ROOT.querySelector('#l3KVo').textContent = fmtV(k.v, d2[4]); el.style.setProperty('--p', (k.v - d2[2]) / (d2[3] - d2[2]) * 100 + '%'); DIRTY = true; saveLater(); return; }
    const p = el.dataset && el.dataset.set; if (!p) return;
    let v = el.type === 'checkbox' ? el.checked : el.type === 'range' || el.type === 'number' ? +el.value : el.value;
    if (el.type === 'number') { if (!(v >= 128)) return; v = Math.min(3840, Math.round(v / 2) * 2); }
    setP(S, p, v);
    const out = ROOT.querySelectorAll(`[data-o="${p}"]`); out.forEach(o => o.textContent = el.type === 'color' ? String(v).toUpperCase() : fmtV(v, el.dataset.f));
    if (el.type === 'range') el.style.setProperty('--p', (v - el.min) / (el.max - el.min) * 100 + '%');
    onChange(p);
  });
  ROOT.addEventListener('change', e => {
    if (e.target.dataset.mirror) { S.tex.mirror = e.target.checked; setOwnTexture(OWN.files).then(() => { onChange('tex.id'); snapLater(); renderPane(); }); return; }
    if (e.target.dataset.vmove) { const V = S.fx.auraVar, k = e.target.dataset.vmove; snap(); if (e.target.value === 'auto') delete V.move[k]; else V.move[k] = e.target.value; onChange('fx.auraVar'); snapLater(); return; }
    const el = e.target;
    if (el.id === 'l3KE' && KSEL && KSEL.i != null) { S.anim.custom.tracks[KSEL.tr][KSEL.i].e = el.value; DIRTY = true; saveLater(); snapLater(); return; }
    if (el.dataset && el.dataset.set) { snapLater(); if (el.type === 'checkbox') { if (el.dataset.set.startsWith('text.')) renderSrc(); else renderPane(); } if (el.dataset.set === 'text.outline') renderSrc(); }
  });
  UI.file.addEventListener('change', e => { const f = e.target.files[0]; e.target.value = ''; loadFile(f); });
  /* iPhone and iPad grey out .glb files when the picker filters by type, so let them pick any file there */
  if (/iP(hone|ad|od)/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)) { UI.model.removeAttribute('accept'); UI.proj.removeAttribute('accept'); }
  UI.model.addEventListener('change', e => { const fs = [...e.target.files]; e.target.value = ''; if (fs.length) addModelFiles(fs); });
  UI.proj.addEventListener('change', e => { const f = e.target.files[0]; e.target.value = ''; if (f) openProject(f); });
  UI.bgFile.addEventListener('change', async e => {
    const f = e.target.files[0]; e.target.value = ''; if (!f) return;
    try { await setBgImage(f); S.bg.type = 'image'; updateBackground(); renderPane(); }
    catch (err) { toast(T('Could not read that image.')); }
  });
  ROOT.querySelector('#l3PicFile').addEventListener('change', async e => {
    const f = e.target.files[0]; e.target.value = ''; if (!f) return;
    try { await setSkin(f); S.obj.colorMode = 'image'; IDB.set('skin', {blob: f, name: f.name}); onChange('obj.colorMode'); snapLater(); renderPane(); } catch (q) { toast(T('Could not read this picture. Try a JPG or PNG.'), 4500); }
  });
  ROOT.querySelector('#l3TexFile').addEventListener('change', async e => {
    const fs = [...e.target.files]; e.target.value = ''; if (!fs.length) return; if (fs.reduce((s, f) => s + f.size, 0) > 90 * 1048576) { toast(T('These files are very large. Please choose the 1K or 2K version of the texture.'), 5000); return; }
    busy(T('Reading the texture…')); try { S.tex.mirror = null; await setOwnTexture(fs); IDB.set('texture', fs.map(f => ({name: f.name, blob: f}))); if (S.tex.id === 'own') { onChange('tex.id'); renderPane(); } else pickTexture('own'); if (OWN.tile.metal) { S.mat.metal = 1; renderPane(); } } catch (q) { console.warn(q); toast(T('Could not read this picture. Try a JPG or PNG.'), 4500); } busy('');
  });
  UI.style.addEventListener('change', async e => {
    const f = e.target.files[0]; e.target.value = ''; if (!f) return;
    try { const j = JSON.parse(await f.text()); if (!j || typeof j !== 'object' || !j.obj) throw 0; const before = deep(S); snap(); S = healLed(merge(merge(deep(DEF), {view: S.view}), j), j); S.models = deep(before.models); applyAll(before); toast(T('Style loaded')); }
    catch (err) { toast(T('That file is not a Logo 3D style.'), 4000); }
  });
  UI.font.addEventListener('change', async e => {
    const f = e.target.files[0]; e.target.value = ''; if (!f) return;
    try { const id = await addUserFont(f); S.text.font = id; onChange('text.font'); renderSrc(); toast(T('Font added')); }
    catch (err) { toast(T('Could not read that font. Use a .ttf, .otf, .woff or .woff2 file.'), 4500); }
  });
  /* stage: drop, orbit, zoom, follow pointer */
  const fr = UI.frame;
  ['dragenter', 'dragover'].forEach(ev => fr.addEventListener(ev, e => { e.preventDefault(); fr.classList.add('over'); }));
  ['dragleave', 'drop'].forEach(ev => fr.addEventListener(ev, e => { e.preventDefault(); fr.classList.remove('over'); }));
  fr.addEventListener('drop', e => { const fs = e.dataTransfer ? [...e.dataTransfer.files] : []; if (fs[0] && /\.logo3d$/i.test(fs[0].name)) openProject(fs[0]); else if (fs.some(isModelFile)) addModelFiles(fs); else if (fs[0]) loadFile(fs[0]); });
  const ptrs = new Map(); let pinch0 = 0, zoom0 = 1;
  let tap = null;
  fr.addEventListener('pointerdown', e => { if (e.target.closest('button') || e.target.closest('.l3paint')) return;
    if (GIZ.tc && GIZ.tc.object && (GIZ.tc.dragging || GIZ.tc.axis !== null)) return;   /* the move/rotate/scale handles have it */ tap = {x: e.clientX, y: e.clientY, t: performance.now(), n: ptrs.size}; fr.setPointerCapture(e.pointerId); ptrs.set(e.pointerId, {x: e.clientX, y: e.clientY}); fr.classList.add('drag'); if (ptrs.size === 2) { const [a, b] = [...ptrs.values()]; pinch0 = Math.hypot(a.x - b.x, a.y - b.y); zoom0 = S.obj.zoom; } hideTips(); });
  fr.addEventListener('pointermove', e => {
    const r = fr.getBoundingClientRect(); POINTER.x = ((e.clientX - r.left) / r.width) * 2 - 1; POINTER.y = ((e.clientY - r.top) / r.height) * 2 - 1;
    const p = ptrs.get(e.pointerId); if (!p) return;
    if (ptrs.size === 2) { p.x = e.clientX; p.y = e.clientY; const [a, b] = [...ptrs.values()], d = Math.hypot(a.x - b.x, a.y - b.y); if (pinch0 > 0) { S.obj.zoom = clamp(zoom0 * d / pinch0, .5, 2); DIRTY = true; } return; }
    if (S.anim.obj === 'follow') { p.x = e.clientX; p.y = e.clientY; return; }
    const dx = e.clientX - p.x, dy = e.clientY - p.y; p.x = e.clientX; p.y = e.clientY;
    S.view.az = clamp(S.view.az - dx * .35, -180, 180); S.view.el = clamp(S.view.el + dy * .25, -70, 70); DIRTY = true;
  });
  const up = e => {
    if (tap && e.type === 'pointerup' && !tap.n && Math.hypot(e.clientX - tap.x, e.clientY - tap.y) < 6 && performance.now() - tap.t < 400) { try { pickSeg(e); } catch (err) { console.error(err); } }
    tap = null; ptrs.delete(e.pointerId); if (!ptrs.size) { fr.classList.remove('drag'); pinch0 = 0; saveLater(); snapLater(); } };
  fr.addEventListener('pointerup', up); fr.addEventListener('pointercancel', up);
  fr.addEventListener('wheel', e => { e.preventDefault(); S.obj.zoom = clamp(S.obj.zoom * Math.exp(-e.deltaY * .0012), .5, 2); DIRTY = true; saveLater(); }, {passive: false});
  fr.addEventListener('dblclick', () => { S.view = {az: 0, el: 0}; S.obj.zoom = 1; DIRTY = true; saveLater(); });
  /* keyframe lanes: tap to move the playhead, drag diamonds to retime */
  let kdrag = null;
  UI.pane.addEventListener('pointerdown', e => {
    const lane = e.target.closest('[data-lane]'); if (!lane) return;
    const tr = lane.dataset.lane, r = lane.getBoundingClientRect(), dia = e.target.closest('.kf-d');
    if (dia) { KSEL = {tr, i: +dia.dataset.k}; kdrag = {lane, tr, i: +dia.dataset.k, r}; lane.setPointerCapture(e.pointerId); }
    else { KSEL = {tr, i: null}; playing = false; updPlay(); tNow = clamp((e.clientX - r.left) / r.width, 0, .999) * S.ex.dur; DIRTY = true; }
    UI.pane.querySelectorAll('.kf-row').forEach(x => x.classList.toggle('on', x.dataset.tr === tr)); UI.pane.querySelectorAll('[data-ktr]').forEach(x => x.classList.toggle('on', x.dataset.ktr === tr));
    drawKeys(); const dl = UI.pane.querySelector('[data-act="kDel"]'); if (dl) dl.disabled = !(KSEL && KSEL.i != null);
  });
  UI.pane.addEventListener('pointermove', e => { if (!kdrag) return; const k = S.anim.custom.tracks[kdrag.tr][kdrag.i]; k.t = +clamp((e.clientX - kdrag.r.left) / kdrag.r.width, 0, 1).toFixed(3); const el = kdrag.lane.querySelector(`[data-k="${kdrag.i}"]`); if (el) el.style.left = k.t * 100 + '%'; DIRTY = true; });
  const kup = () => { if (kdrag) { kdrag = null; drawKeys(); saveLater(); snapLater(); } };
  UI.pane.addEventListener('pointerup', kup); UI.pane.addEventListener('pointercancel', kup);
  window.addEventListener('keydown', e => {
    if (!ACTIVE) return; const tag = (e.target.tagName || '').toLowerCase(); if (tag === 'input' || tag === 'textarea' || tag === 'select') return;
    if (e.code === 'Space') { e.preventDefault(); playing = !playing; updPlay(); }
    else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') { e.preventDefault(); if (e.shiftKey) redo(); else undo(); }
    else if (e.ctrlKey && !e.metaKey && e.key.toLowerCase() === 'y') { e.preventDefault(); redo(); }
    else if (GIZ.tc && GIZ.tc.object && !e.altKey) {
      /* Blender keys while a part or model is selected */
      const k = e.key.toLowerCase();
      if (e.key === 'Control' || e.key === 'Meta') snapGizmo(true);
      else if (e.ctrlKey || e.metaKey) return;
      else if (k === 'g' || k === 'r' || k === 's') { e.preventDefault(); setGizMode({g: 'translate', r: 'rotate', s: 'scale'}[k]); }
      else if (e.key === 'Escape') { CSEL = ''; MSEL = ''; SEG.sel = -1; if (onStage()) renderPane(); DIRTY = true; }
      else if ((e.key === 'Delete' || e.key === 'Backspace' || k === 'x') && TAB === 'effect' && CSEL) { e.preventDefault(); snap(); S.fx.coils[CSEL] = 0; CSEL = ''; onChange('fx.coils'); renderPane(); }
      else if ((e.key === 'Delete' || e.key === 'Backspace' || k === 'x') && MSEL && TAB !== 'effect') { e.preventDefault(); removeModel(MSEL); }
    }
  });
  window.addEventListener('keyup', e => { if (e.key === 'Control' || e.key === 'Meta') snapGizmo(false); });
  window.addEventListener('resize', () => layout());
}

/* ================================================================ start */
export async function mount(root) {
  ROOT = root;
  if (!document.getElementById('l3dCss')) { const st = document.createElement('style'); st.id = 'l3dCss'; st.textContent = CSS; document.head.appendChild(st); }
  try { const s = JSON.parse(lsGet('l3d.v1.state') || 'null'); if (s && s.v === 1) S = healLed(merge(deep(DEF), s), s); } catch (e) { }
  const crash = PHONE ? lsGet('l3d.busy') : null;
  if (PHONE) { if (crash) { lsSet('l3d.safe', '1'); if (crash === 'export') S.ex.render = 'standard'; } if (lsGet('l3d.safe') === '1') { LITE = 2; FXQ = 1; Q = .85; } guard('start'); }
  shell();
  if (!initRenderer(UI.cv)) {
    UI.stage.innerHTML = `<div class="l3c" style="max-width:520px"><h4>${esc(T('3D is not available'))}</h4><p>${esc(T('This browser or device has WebGL switched off, so Logo 3D cannot run. Try a recent Chrome, Edge, Safari or Firefox, and check that hardware acceleration is on.'))}</p></div>`;
    return;
  }
  R.domElement.addEventListener('webglcontextlost', e => {
    e.preventDefault(); if (!PHONE) { toast(T('The graphics card was reset. Reload the page if the preview stays black.'), 6000); return; }
    /* phone: everything is saved, so open the page again by itself, at most twice in a row */
    let n = 0; try { n = +sessionStorage.getItem('l3d.lost') || 0; sessionStorage.setItem('l3d.lost', n + 1); } catch (q) { n = 9; }
    const heavy = GUARD && !document.hidden; EXP.cancel = true; toast(T('The phone ran out of graphics memory. Your work is saved.'), 9000);
    const go = () => { if (document.hidden) { document.addEventListener('visibilitychange', go, {once: true}); return; } if (heavy) lsSet('l3d.safe', '1'); location.reload(); }; if (n < 2) setTimeout(go, 1800);
  });
  bind(); initGizmo(); applyLighting();
  { const im = new Image(); im.onerror = () => UI.presets.classList.add('nopic'); im.src = 'looks.jpg'; }
  UI.tabs.addEventListener('scroll', tabFade, {passive: true}); addEventListener('resize', tabFade); loadPics();
  await restoreUserFonts();
  const saved = await IDB.get('logo');
  if (saved && saved.blob) { try { LOGO.src = await decodeLogo(saved.blob, saved.name); LOGO.name = saved.name; } catch (e) { LOGO.src = null; } }
  if (!LOGO.src) { LOGO.src = demoLogo(); LOGO.name = T('Sample logo'); }
  const savedParts = await IDB.get('parts'); if (savedParts && savedParts.lab) { SEG.user = savedParts; if (OLD_PARTS) S.parts.cut = 1; }
  try { const k = await IDB.get('skin'); if (k && k.blob && S.obj.colorMode === 'image') await setSkin(Object.assign(k.blob, {})); } catch (e) { S.obj.colorMode = 'original'; }
  try { const t = await IDB.get('texture'); if (Array.isArray(t) && t.length && (S.tex.id === 'own' || !PHONE)) await setOwnTexture(t.map(f => f.blob instanceof File ? f.blob : new File([f.blob], f.name))); } catch (e) { console.warn(e); }
  if (S.tex.id === 'own' && !OWN.tile) S.tex.id = 'none'; if (S.obj.colorMode === 'image' && !SKIN.img) S.obj.colorMode = 'original';
  const savedL = await IDB.get('letters'); if (savedL && savedL.lab) SEG.userL = savedL;
  LOGO.imageSrc = LOGO.src; LOGO.imageName = LOGO.name;
  try {
    if (S.text.on) { LOGO.src = await renderTextLogo(); LOGO.name = S.text.value.split('\n')[0]; }
    prepareLogo(); updateLogoTexture(); traceLogo();
  } catch (e) {
    console.error(e); LOGO.src = LOGO.imageSrc = demoLogo(); LOGO.name = LOGO.imageName = T('Sample logo'); S.text.on = false;
    prepareLogo(); updateLogoTexture(); traceLogo();
  }
  rebuildMesh(); updateMaterials(); updateBackground(); buildParticles(); buildFlyers();
  renderSrc(); renderPresets(); renderPane(); updPlay(); snap(); showTips();
  ACTIVE = true; layout();
  restoreModels().catch(e => console.error(e)).then(() => { if (PHONE) setTimeout(() => { if (GUARD === 'start') guard(''); try { sessionStorage.removeItem('l3d.lost'); } catch (e) { } }, 6000); });
  if (crash) { playing = false; updPlay(); setTimeout(() => toast(T('The phone closed the page because it ran out of memory. Your work is saved and safe mode is on.'), 9000), 900); }
  if (window.ResizeObserver) new ResizeObserver(() => layout()).observe(UI.stage);
  requestAnimationFrame(loop);
  window.__l3d = {segs: () => SEGS, ready: async () => { for (let i = 0; i < 200 && (COIL_WAIT || JOBS.size || JOB_ON); i++) await new Promise(f => setTimeout(f, 50)); }, S: () => S, setS: s => { const b = deep(S); S = merge(deep(DEF), s); applyAll(b); }, renderFrame, applyTime, loopCheck, doExport, savePNG, exportBlender, makeZip, pose: t => { applyTime(t); PIVOT.updateMatrixWorld(true); return {pivot: PIVOT.matrixWorld.toArray().map(v => +v.toFixed(4)), cam: CAM.matrixWorld.toArray().map(v => +v.toFixed(4)), fov: CAM.fov, aspect: CAM.aspect, segs: SEGS.map(x => [x.it.anim, x.group.matrixWorld.toArray().map(v => +v.toFixed(3))])}; }, info: () => TRACE && {outers: TRACE.outers, holes: TRACE.holes, points: TRACE.points, wd: TRACE.wd, hd: TRACE.hd, halfStroke: TRACE.halfStroke, shapes: TRACE.shapes.length, parts: SEG.parts.map(p => ({name: p.name, kind: p.kind, n: p.n, letters: p.letters.length})), segs: SEGS.length}, pickSeg, SEG, dbg: () => ({cam: CAM.position.toArray(), dim: LOGO_DIM, floor: FLOOR.y, segs: SEGS.map(x => [x.style, x.box.min.toArray(), x.box.max.toArray()]), led: !!LED.sc, ledN: LED.sc && LED.sc.group.children.length}), openPaint, closePaint, PAINT, dbgPart: (k, budget = 3000) => { const fd = partField(k); const r = traceField(TRACE.F, fd.v, fd.gw, fd.gh, fd.ox, fd.oy, budget); return {gw: fd.gw, gh: fd.gh, ox: fd.ox, oy: fd.oy, outers: r.outers, holes: r.holes, shapes: r.shapes.map(sh => ({n: sh.getPoints().length, holes: sh.holes.length, bb: (() => { const p = sh.getPoints(); return [Math.min(...p.map(q => q.x)), Math.min(...p.map(q => q.y)), Math.max(...p.map(q => q.x)), Math.max(...p.map(q => q.y))].map(v => +v.toFixed(2)); })()}))}; }, setTime: t => { tNow = t; playing = false; updPlay(); DIRTY = true; }, EXP, caps, loadCanvas, applyPreset,
    models: () => MSEGS.map(u => ({id: u.id, name: S.models[u.id] && S.models[u.id].name, tris: Math.round(u.tris), clips: u.clips.length, on: !!S.models[u.id], thumb: u.thumb.length, parent: u.base.parent && u.base.parent.name, mats: (() => { const n = []; u.base.traverse(o => { if (o.isMesh) n.push([].concat(o.material).map(m => m.type + ':' + m.name).join('|')); }); return n.slice(0, 3); })()})),
    gizmo: () => ({attached: !!(GIZ.tc && GIZ.tc.object), mode: GIZ.tc && GIZ.tc.mode, axis: GIZ.tc && GIZ.tc.axis, bar: !ROOT.querySelector('#l3Giz').hidden}),
    screenOf: (id, k = -1) => { const u = id ? MSEGS.find(m => m.id === id) : SEGS.find(s => s.u.k === k); if (!u) return null; SCENE.updateMatrixWorld(true); const v = new THREE.Vector3().setFromMatrixPosition(u.base.matrixWorld).project(CAM), r = UI.cv.getBoundingClientRect(); return {x: r.left + (v.x + 1) / 2 * r.width, y: r.top + (1 - v.y) / 2 * r.height}; },
    still: (t, w, h, ss = 1.5, type = 'image/jpeg') => { EXPORTING = true; setRenderSize(w, h, ss); renderFrame(t, 1, 30); const c = canvas(w, h); c.getContext('2d').drawImage(R.domElement, 0, 0); EXPORTING = false; layout(); return c.toDataURL(type, .93); },
    PV, PV_T, coil: id => { CSEL = id || ''; TAB = 'effect'; FOLD.coils = 1; renderPane(); DIRTY = true; }, cunits: () => CUNITS,
    lib: addLibModel, LIB, LIB_IDS, handStyle, hold: toggleHold, segs: () => SEGS, msegs: () => MSEGS,
    select: (id, k = -1) => { MSEL = id || ''; SEG.sel = k; TAB = 'parts'; renderPane(); DIRTY = true; },
    frame: () => [FRAME.min.toArray().map(v => +v.toFixed(2)), FRAME.max.toArray().map(v => +v.toFixed(2))]};
}
export function setActive(on) { ACTIVE = on; if (on && R) { if (OVR.clear) { OVR.clear = false; updateBackground(); } layout(); DIRTY = true; } }
/* Used by PSD Poster: the 3D logo at one moment of its loop, on a see-through background.
   u = place in the poster loop (0 to 1), D = its length in seconds, px = wanted width of the logo in pixels.
   Returns the picture and how large it is, measured in logo widths. */
export function posterFrame(u, D, px, ss = 1) {
  if (!R || !LOGO_MESH || EXPORTING || EXP.busy || !ROOT.hidden) return null;   /* Logo 3D itself is open */
  if (!OVR.clear) { OVR.clear = true; ACTIVE = false; updateBackground(); }
  const F = FRAME.isEmpty() ? null : FRAME, ex = F ? Math.max(-F.min.x, F.max.x) : LOGO_DIM.w / 2, ey = F ? Math.max(-F.min.y, F.max.y) : LOGO_DIM.h / 2;
  const asp = clamp((ex + .45) / (ey + .45), .6, 3), dist = baseDistFor(asp), W = 2 * (dist - LOGO_DIM.d / 2) * Math.tan(THREE.MathUtils.degToRad(16)) * asp / LOGO_DIM.w;
  const w = clamp(Math.ceil(px * W / 64) * 64, 192, 2048), h = Math.round(w / asp), T3 = S.ex.dur, k = Math.max(1, Math.round(D / T3)); EXPORTING = true;
  try { if (SIZE.w !== w || SIZE.h !== h || SIZE.ss !== ss) setRenderSize(w, h, ss); renderFrame(fract(u * k + 1e-9) * T3, 1, 30); } finally { EXPORTING = false; }
  return {cv: R.domElement, w: W, h: W / asp};
}
export const logoName = () => LOGO.name || 'Logo 3D';
export const logoRatio = () => LOGO_DIM.h / LOGO_DIM.w;
