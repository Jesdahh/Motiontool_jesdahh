/* Light and shade between the objects of Logo 3D.
   - Real soft shadows: a chain in front of the letters shades them, sharp where it touches and soft further away.
     A shadow also dims the reflections there, or it would not show on chrome.
   - Contact shade: creases and places where two objects meet get darker.
   - Glows: fire, neon, lightning and lamps throw their colour on the metal around them.
   - Mirror: the metal of the logo reflects the objects in front of it. They are drawn once from the logo outwards,
     with their depth, and every reflection ray is followed through that picture.
   - Heat: spots on the logo that glow like hot metal (dragon fire, lightning, sparks).
   - Shock: a hit sends a ripple through the metal, strongest where it landed.
   Shadow and contact shade are worked out once per frame at half size, smoothed with the depth in mind, and read by
   every standard material. So all objects take part, and it stays quick on phones. */
import * as THREE from 'three';

export const NG = 5, NH = 3, NW = 3;                   /* how many glowing things, hot spots and shock waves at once */
const v4 = n => ({value: Array.from({length: n}, () => new THREE.Vector4(0, 0, 0, 0))});
export const SH = {
  tShN: {value: null}, uShR: {value: new THREE.Vector4(1, 1, 1, 1)},
  uShK: {value: new THREE.Vector4(0, .75, 1, 0)},      /* on or off, how much a shadow dims reflections, glow strength, - */
  uGlP: v4(NG), uGlC: v4(NG), uHeP: v4(NH), uHeK: v4(1), uWaP: v4(NW), uWaD: v4(NW), uOn: {value: new THREE.Vector4()},   /* uOn: is there any heat, shock, mirror */
  uWx: {value: new THREE.Vector4()}, uWxK: {value: new THREE.Vector4(1, 0, 0, 0)}, uLgI: {value: new THREE.Matrix4()},   /* snow, wet, place in the loop, half the height of the logo; cycles per loop */
  tMir: {value: null}, tMiD: {value: null}, uMirV: {value: new THREE.Matrix4()},
};
/* the shock as it is felt at a place in the world: a damped swing that starts later further away. uWaP: place, seconds since; uWaD: direction * strength, reach */
const WARP = `uniform vec4 uWaP[ ${NW} ], uWaD[ ${NW} ], uOn;
vec3 shWarp( vec3 w ) { vec3 o = vec3( 0.0 ); for ( int i = 0; i < ${NW}; i ++ ) { float d = distance( w, uWaP[ i ].xyz ), t = uWaP[ i ].w - d * 0.16; if ( uWaD[ i ].w > 0.0 && t > 0.0 ) o += uWaD[ i ].xyz * exp( - d * d / ( uWaD[ i ].w * uWaD[ i ].w ) ) * sin( t * 34.0 ) * exp( - t * 7.5 ); } return o; }`;
let done = false;
export function installShade() {
  if (done) return; done = true;
  const C = THREE.ShaderChunk, M = THREE.Material.prototype;
  /* every standard material shares the numbers above, also the ones that add their own code */
  const base = function (s) { if (this.isMeshStandardMaterial) { for (const k in SH) s.uniforms[k] = SH[k]; s.uniforms.uMirK = this._mk || (this._mk = {value: 0}); } };
  Object.defineProperty(M, 'onBeforeCompile', {configurable: true, get() { return this._obc || base; }, set(f) { this._obcF = f; this._obc = function (s, r) { base.call(this, s, r); f.call(this, s, r); }; }});
  M.customProgramCacheKey = function () { return this._obcF ? this._obcF.toString() : ''; };

  C.normal_pars_vertex += '\n#ifdef STANDARD\n' + WARP + '\n#endif\n';
  C.project_vertex += `
#ifdef STANDARD
	if ( uOn.y > 0.0 ) {
		vec4 shW = vec4( transformed, 1.0 );
		#ifdef USE_INSTANCING
			shW = instanceMatrix * shW;
		#endif
		mvPosition.xyz += mat3( viewMatrix ) * shWarp( ( modelMatrix * shW ).xyz ); gl_Position = projectionMatrix * mvPosition;
	}
#endif`;
  C.lights_physical_pars_fragment += `
uniform sampler2D tMir, tMiD; uniform mat4 uMirV; uniform float uMirK; uniform vec4 uHeP[ ${NH} ], uHeK[ 1 ], uWaP[ ${NW} ], uWaD[ ${NW} ], uOn;
/* follows a reflection ray through the picture of the objects in front of the logo. It is a widening cone: the picture and its depth are read
   blurred, and every object is a soft layer, so thin links and leaves leave a clean reflection. rgb is what it meets, a how much it covers */
vec4 shMirror( vec3 P, vec3 R, float rough ) {
	vec3 p = ( uMirV * vec4( P, 1.0 ) ).xyz, d = mat3( uMirV ) * R; if ( d.z <= 0.0 ) return vec4( 0.0 );
	float th = 0.075 * length( vec3( uMirV[ 0 ][ 2 ], uMirV[ 1 ][ 2 ], uMirV[ 2 ][ 2 ] ) ), px = float( textureSize( tMiD, 0 ).x ) * length( vec3( uMirV[ 0 ][ 0 ], uMirV[ 1 ][ 0 ], uMirV[ 2 ][ 0 ] ) ), kr = ( rough * 0.8 + 0.022 ) * px, t = 0.012, A = 0.0; vec3 H = vec3( 0.0 );
	for ( int i = 0; i < 28; i ++ ) {
		float dt = min( t * 0.30, 0.055 ), m = t + dt * 0.5, dz = d.z * dt * 0.5; vec3 q = p + d * m; if ( q.x < 0.0 || q.x > 1.0 || q.y < 0.0 || q.y > 1.0 || q.z > 1.0 ) break;
		vec4 s = textureLod( tMiD, q.xy, log2( 1.5 + m * kr ) );
		if ( s.a > 0.01 ) { float z = s.r / s.a, w = ( 1.0 - A ) * s.a * clamp( ( min( q.z + dz, z + th ) - max( q.z - dz, z ) ) / ( th * 0.55 ), 0.0, 1.0 ); A += w; H += vec3( q.xy, m ) * w; if ( A > 0.97 ) break; }
		t += dt;
	}
	vec4 o = vec4( 0.0 );
	if ( A > 0.004 ) { H /= A; vec4 c = textureLod( tMir, H.xy, min( 6.0, log2( 1.0 + H.z * kr ) ) ); vec2 e = smoothstep( vec2( 0.0 ), vec2( 0.06 ), H.xy ) * smoothstep( vec2( 0.0 ), vec2( 0.06 ), 1.0 - H.xy ); o = vec4( c.rgb / clamp( c.a, 0.2, 1.0 ), 1.0 ) * A * e.x * e.y; }
	/* glows have no depth: they are added on top, where nothing solid stands before them */
	t = min( 0.10 / max( R.z, 0.2 ), 0.5 ); vec3 q = p + d * t;
	if ( q.x > 0.0 && q.x < 1.0 && q.y > 0.0 && q.y < 1.0 ) { vec2 e = smoothstep( vec2( 0.0 ), vec2( 0.06 ), q.xy ) * smoothstep( vec2( 0.0 ), vec2( 0.06 ), 1.0 - q.xy ); float l = min( 6.0, log2( 1.0 + t * kr ) ); o.rgb += textureLod( tMir, q.xy, l ).rgb * ( 1.0 - textureLod( tMiD, q.xy, l ).a ) * e.x * e.y * ( 1.0 - A ); }
	return o;
}
uniform vec4 uWx, uWxK; uniform mat4 uLgI;
float shHash( vec3 p ) { p = fract( p * 0.3183099 + 0.1 ); p *= 17.0; return fract( p.x * p.y * p.z * ( p.x + p.y + p.z ) ); }
float shNoise( vec3 x ) { vec3 i = floor( x ), f = fract( x ); f = f * f * ( 3.0 - 2.0 * f ); return mix( mix( mix( shHash( i ), shHash( i + vec3( 1, 0, 0 ) ), f.x ), mix( shHash( i + vec3( 0, 1, 0 ) ), shHash( i + vec3( 1, 1, 0 ) ), f.x ), f.y ), mix( mix( shHash( i + vec3( 0, 0, 1 ) ), shHash( i + vec3( 1, 0, 1 ) ), f.x ), mix( shHash( i + vec3( 0, 1, 1 ) ), shHash( i + vec3( 1, 1, 1 ) ), f.x ), f.y ), f.z ); }
float shH2( vec2 p, float s ) { return fract( sin( dot( p, vec2( 127.1, 311.7 ) ) + s * 17.31 ) * 43758.5453 ); }
/* water on the letters: small drops that grow and dry, and bigger ones that run down and leave a wet trail. xy: tilt of the surface, z: how wet */
vec3 shDrops( vec2 P, float p, float k ) {
	vec3 o = vec3( 0.0 );
	for ( int l = 0; l < 2; l ++ ) { float sc = l == 0 ? 17.0 : 31.0; vec2 g = P * sc + float( l ) * 7.3, id = floor( g ), f = fract( g ) - 0.5; float h = shH2( id, 1.0 ), li = fract( p * uWxK.x * ( 1.0 + floor( h * 2.99 ) ) + shH2( id, 2.0 ) ), r = ( 0.14 + 0.26 * shH2( id, 3.0 ) ) * smoothstep( 0.0, 0.25, li ) * smoothstep( 1.0, 0.93, li ) * step( h, 0.24 + 0.42 * k );
		vec2 d = f - ( vec2( shH2( id, 4.0 ), shH2( id, 5.0 ) ) - 0.5 ) * 0.42; d.y *= 0.86; float q = length( d ) / max( r, 0.001 ); if ( q < 1.0 ) { o.xy += d / r * ( 0.55 + 0.9 * q * q ); o.z = max( o.z, 1.0 ); } }
	for ( int l = 0; l < 2; l ++ ) { float w = l == 0 ? 0.085 : 0.13, x = P.x / w + float( l ) * 0.37, id = floor( x ), h = shH2( vec2( id, float( l ) ), 6.0 ); if ( h > 0.30 + 0.45 * k ) continue;
		float u = fract( p * uWxK.x * ( 1.0 + floor( h * 7.0 ) ) + shH2( vec2( id, float( l ) ), 7.0 ) ), H = uWx.w * 1.12, y0 = mix( H, - H, u + 0.045 * sin( u * 37.0 + h * 40.0 ) * sin( u * 3.1416 ) ), dy = P.y - y0, cx = ( fract( x ) - 0.5 ) * w - 0.16 * w * sin( P.y * 13.0 + h * 50.0 ) - 0.10 * w * sin( P.y * 31.0 + h * 90.0 );
		float r = 0.0135 + 0.006 * h; vec2 d = vec2( cx, dy * ( dy > 0.0 ? 0.62 : 1.0 ) ) / r; float q = length( d ); if ( q < 1.0 ) { o.xy = d * ( 0.5 + 0.9 * q * q ); o.z = 1.0; }
		else if ( dy > 0.0 && dy < 0.55 ) { float t = dy / 0.55, tw = r * 0.55 * ( 1.0 - 0.6 * t ), bd = 0.55 + 0.45 * sin( P.y * 190.0 + h * 20.0 ), e = abs( cx ) / ( tw * bd + 0.0004 ); if ( e < 1.0 ) { o.xy += vec2( cx / tw * 0.9, 0.25 * cos( P.y * 190.0 + h * 20.0 ) ) * ( 1.0 - t ); o.z = max( o.z, 1.0 - t ); } } }
	return o;
}
/* the ripple that runs over the metal after a hit, as a tilt of the surface */
vec3 shRipple( vec3 P ) { vec3 o = vec3( 0.0 ); for ( int i = 0; i < ${NW}; i ++ ) if ( uWaD[ i ].w > 0.0 ) { vec3 v = P - ( viewMatrix * vec4( uWaP[ i ].xyz, 1.0 ) ).xyz; float d = length( v ), t = uWaP[ i ].w, x = d - t * 2.6; if ( t > 0.0 ) o += v / max( d, 0.02 ) * sin( x * 26.0 ) * exp( - x * x * 14.0 ) * exp( - t * 3.2 ) * exp( - d * 0.55 / uWaD[ i ].w ) * min( 1.0, length( uWaD[ i ].xyz ) * 9.0 ); } return o; }
uniform sampler2D tShN; uniform vec4 uShR, uShK, uGlP[ ${NG} ], uGlC[ ${NG} ];
/* x contact shade, y shadow of the main light. Four neighbours, weighted by depth, so edges stay clean */
vec2 shRead( float z ) {
	if ( uShK.x < 0.5 ) return vec2( 1.0 );
	vec2 p = gl_FragCoord.xy * uShR.xy * uShR.zw - 0.5, f = fract( p ), t = 1.0 / uShR.zw, b = ( floor( p ) + 0.5 ) * t;
	vec3 s0 = texture2D( tShN, b ).rgb, s1 = texture2D( tShN, b + vec2( t.x, 0.0 ) ).rgb, s2 = texture2D( tShN, b + vec2( 0.0, t.y ) ).rgb, s3 = texture2D( tShN, b + t ).rgb;
	vec4 d = ( vec4( s0.y, s1.y, s2.y, s3.y ) - z ) / ( 0.012 * z ), w = vec4( ( 1.0 - f.x ) * ( 1.0 - f.y ), f.x * ( 1.0 - f.y ), ( 1.0 - f.x ) * f.y, f.x * f.y ) * exp( - d * d ); float s = w.x + w.y + w.z + w.w;
	return s < 0.003 ? vec2( 1.0 ) : mix( vec2( 1.0 ), ( s0.xz * w.x + s1.xz * w.y + s2.xz * w.z + s3.xz * w.w ) / s, smoothstep( 0.003, 0.08, s ) );
}`;
  /* snow lies on everything that looks up, water runs over the rest. Both stick to the logo, so they turn with it */
  C.lights_physical_fragment = `
#ifdef STANDARD
	float wxS = 0.0;
	if ( uMirK > 0.0 && uWx.x + uWx.y > 0.0 ) {
		vec3 wL = ( uLgI * vec4( ( vec4( - vViewPosition, 1.0 ) * viewMatrix ).xyz + cameraPosition, 1.0 ) ).xyz, wN = normalize( mat3( uLgI ) * ( vec4( normal, 0.0 ) * viewMatrix ).xyz );
		if ( uWx.y > 0.0 ) { vec3 dr = shDrops( abs( wN.y ) > 0.8 ? wL.xz : wL.xy, uWx.z, uWx.y ); if ( dr.z > 0.0 ) { vec3 t = normalize( vec3( 1.0, 0.0, 0.0 ) - wN * wN.x + vec3( 0.001 ) ), b = cross( wN, t ); vec3 n2 = normalize( wN + ( t * dr.x + b * dr.y ) * 0.62 ); normal = normalize( ( viewMatrix * vec4( normalize( n2 * mat3( uLgI ) ), 0.0 ) ).xyz ); } 
			#ifdef USE_CLEARCOAT
				if ( dr.z > 0.0 ) clearcoatNormal = normal;
			#endif
			roughnessFactor = mix( roughnessFactor, 0.03, max( dr.z, 0.35 ) * min( 1.0, uWx.y * 1.6 ) ); }
		if ( uWx.x > 0.0 ) {
			float n1 = shNoise( wL * 5.0 + 3.0 ), n2 = shNoise( wL * 17.0 ), n3 = shNoise( wL * 70.0 ), up = wN.y + ( n1 - 0.5 ) * 0.55 + ( n2 - 0.5 ) * 0.30 + ( n3 - 0.5 ) * 0.10, lo = mix( 0.95, 0.20, clamp( uWx.x, 0.0, 1.0 ) ); wxS = smoothstep( lo, lo + 0.10, up );
			{ float fk = mix( 0.90, 0.76, uWx.x ); wxS = max( wxS, smoothstep( fk, fk + 0.05, shNoise( wL * 44.0 + 9.0 ) * 0.7 + 0.3 * shNoise( wL * 97.0 ) ) * smoothstep( 0.35, 0.75, n1 + n2 * 0.4 ) * 0.9 ); }   /* a few loose flakes on the front */
			if ( wxS > 0.0 ) { vec3 e = vec3( 0.012, 0.0, 0.0 ); vec3 g = vec3( shNoise( ( wL + e.xyy ) * 17.0 ), shNoise( ( wL + e.yxy ) * 17.0 ), shNoise( ( wL + e.yyx ) * 17.0 ) ) - n2; float rim = wxS * ( 1.0 - wxS ) * 4.0;
				vec3 sN = normalize( mix( wN, vec3( wN.x * 0.6, abs( wN.y ) + 0.25, wN.z ), 0.6 ) - g * 2.2 - vec3( 0.0, rim * 0.5, - rim * 0.25 ) ); normal = normalize( mix( normal, ( viewMatrix * vec4( normalize( sN * mat3( uLgI ) ), 0.0 ) ).xyz, wxS ) );
				diffuseColor.rgb = mix( diffuseColor.rgb, vec3( 0.93, 0.96, 1.0 ), wxS ); metalnessFactor *= 1.0 - wxS; roughnessFactor = mix( roughnessFactor, 0.62, wxS );
				totalEmissiveRadiance += wxS * vec3( 0.20, 0.235, 0.30 ) * ( 0.55 + 0.45 * sN.y ) * ( 0.8 + 0.4 * n2 ) + wxS * vec3( 1.6 ) * step( 0.985, shHash( floor( wL * 260.0 ) ) ) * smoothstep( 0.3, 0.8, shNoise( wL * 9.0 + normal * 5.0 ) ); }
		}
	}
#endif
` + C.lights_physical_fragment + `
#if defined( STANDARD ) && defined( USE_CLEARCOAT )
	material.clearcoat *= 1.0 - wxS;
#endif`;
  const lb = C.lights_fragment_begin, at = 'getDirectionalLightInfo( directionalLight, directLight );';
  if (!lb.includes(at)) console.warn('shade: the light code of three.js changed');
  C.lights_fragment_begin = '\n#ifdef STANDARD\n\tvec2 shV = shRead( vViewPosition.z ); float shKey = 1.0;\n\tif ( uOn.y > 0.0 && uMirK > 0.0 ) normal = normalize( normal + shRipple( - vViewPosition ) * 0.30 );\n#endif\n' + lb.replace(at, at + `
		#if defined( STANDARD ) && UNROLLED_LOOP_INDEX == 0
			directLight.color *= shV.y; shKey = mix( 1.0, shV.y, smoothstep( - 0.45, 0.1, dot( geometryNormal, directLight.direction ) ) );
		#endif`);
  C.lights_fragment_maps += `
#if defined( STANDARD ) && defined( RE_IndirectSpecular )
	{
		float shE = mix( 1.0, shKey, uShK.y ) * shV.x; radiance *= shE; iblIrradiance *= shE; irradiance *= shE;
		#ifdef USE_CLEARCOAT
			clearcoatRadiance *= shE;
		#endif
		if ( uOn.z > 0.0 && uMirK > 0.0 ) {
			vec4 mR = shMirror( geometryPosition, reflect( - geometryViewDir, geometryNormal ), material.roughness ); mR *= 1.0 - wxS; radiance = radiance * ( 1.0 - mR.a * uMirK ) + mR.rgb * uMirK;
			#ifdef USE_CLEARCOAT
				clearcoatRadiance = clearcoatRadiance * ( 1.0 - mR.a * uMirK ) + mR.rgb * uMirK;
			#endif
		}
	}
#endif`;
  C.lights_fragment_end += `
#if defined( STANDARD ) && defined( RE_IndirectSpecular )
	for ( int i = 0; i < ${NG}; i ++ ) if ( uGlC[ i ].w > 0.0 ) {
		vec3 gL = ( viewMatrix * vec4( uGlP[ i ].xyz, 1.0 ) ).xyz - geometryPosition; float gd = dot( gL, gL ), gr = uGlP[ i ].w; gL *= inversesqrt( gd + 1e-5 );
		float ga = uGlC[ i ].w * uShK.z / ( 1.0 + gd / ( gr * gr ) ) * mix( 1.0, shV.x, 0.7 ), gn = clamp( dot( geometryNormal, gL ) * 0.8 + 0.2, 0.0, 1.0 ), ge = mix( 22.0, 3.0, sqrt( material.roughness ) );
		float gs = pow( max( dot( reflect( - geometryViewDir, geometryNormal ), gL ), 0.0 ), ge ) * ( ge + 2.0 ) * 0.085 + 0.10 * gn;
		reflectedLight.directDiffuse += uGlC[ i ].rgb * ga * gn * gn * material.diffuseContribution;
		reflectedLight.directSpecular += uGlC[ i ].rgb * ga * gs * mix( material.specularColor + 0.03, material.diffuseColor, material.metalness );
	}
	/* metal that glows from heat: brightest in the middle, cooler and patchy towards the edge */
	if ( uOn.x > 0.0 && uMirK > 0.0 ) {
		float hh = 0.0; for ( int i = 0; i < ${NH}; i ++ ) { vec3 v = geometryPosition - ( viewMatrix * vec4( uHeP[ i ].xyz, 1.0 ) ).xyz; float r = max( uHeP[ i ].w, 0.01 ); hh += uHeK[ 0 ][ i ] * exp( - dot( v, v ) / ( r * r ) ); }
		if ( hh > 0.01 ) { vec3 wp = ( vec4( geometryPosition, 1.0 ) * viewMatrix ).xyz + cameraPosition; float n = shNoise( wp * 9.0 ) * 0.6 + shNoise( wp * 23.0 ) * 0.4; hh = clamp( hh * ( 0.62 + 0.76 * n ), 0.0, 1.25 );
			totalEmissiveRadiance += vec3( 1.0, 0.10, 0.01 ) * hh * 1.1 + vec3( 1.0, 0.36, 0.05 ) * hh * hh * 1.7 + vec3( 1.0, 0.82, 0.5 ) * pow( hh, 5.0 ) * 1.6; }
	}
#endif`;
}

/* ---------------------------------------------------------------- the half-size pass */
const FS = 'varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}';
const VSO = `varying vec3 vN;varying float vZ;
${WARP}
#include <common>
#include <morphtarget_pars_vertex>
#include <skinning_pars_vertex>
void main(){
#include <beginnormal_vertex>
#include <morphnormal_vertex>
#include <skinbase_vertex>
#include <skinnormal_vertex>
#include <defaultnormal_vertex>
#include <begin_vertex>
#include <morphtarget_vertex>
#include <skinning_vertex>
#include <project_vertex>
if(uOn.y>0.){vec4 w=vec4(transformed,1.);
#ifdef USE_INSTANCING
w=instanceMatrix*w;
#endif
mvPosition.xyz+=mat3(viewMatrix)*shWarp((modelMatrix*w).xyz);gl_Position=projectionMatrix*mvPosition;}
vN=transformedNormal;vZ=-mvPosition.z;}`, WU = {uWaP: SH.uWaP, uWaD: SH.uWaD, uOn: SH.uOn};
const PRE = new THREE.ShaderMaterial({side: THREE.DoubleSide, vertexShader: VSO, fragmentShader: 'varying vec3 vN;varying float vZ;void main(){gl_FragColor=vec4(normalize(vN)*(gl_FrontFacing?1.:-1.),vZ);}'}); PRE.uniforms = WU;
const LMA = new THREE.ShaderMaterial({side: THREE.DoubleSide, vertexShader: VSO, fragmentShader: 'varying float vZ;void main(){gl_FragColor=vec4(vZ,0.,0.,1.);}'}); LMA.uniforms = WU;
const NB = 10, NP = 22;
const AOM = new THREE.ShaderMaterial({depthTest: false, depthWrite: false, uniforms: {t: {value: null}, tL: {value: null}, uS: {value: new THREE.Vector2()}, uF: {value: new THREE.Vector2()}, uR: {value: .30}, uK: {value: 1}, uSeed: {value: 0}, uCW: {value: new THREE.Matrix4()}, uLV: {value: new THREE.Matrix4()}, uL: {value: new THREE.Vector4()}, uLD: {value: new THREE.Vector3()}}, vertexShader: FS, fragmentShader: `uniform sampler2D t,tL;uniform vec2 uS,uF;uniform float uR,uK,uSeed;uniform mat4 uCW,uLV;uniform vec4 uL;uniform vec3 uLD;varying vec2 vUv;
vec3 V(vec2 q,float z){return vec3((q*2.-1.)*uF*z,-z);}
vec2 dk(int i,float n,float a){float r=sqrt((float(i)+.5)/n),h=float(i)*2.399963+a;return vec2(cos(h),sin(h))*r;}
void main(){vec4 c=texture2D(t,vUv);if(c.a<=0.){gl_FragColor=vec4(1.,0.,1.,1.);return;}
 vec3 P=V(vUv,c.a),N=normalize(c.xyz);float ph=fract(52.9829189*fract(dot(gl_FragCoord.xy+uSeed*5.588,vec2(.06711056,.00583715))))*6.2831853,ao=1.,sh=1.;
 if(uK>0.){float rp=uR/(c.a*uF.y)*.5,o=0.;
  for(int i=0;i<14;i++){float a=(float(i)+.5)/14.,h=ph+float(i)*2.399963;vec2 q=vUv+vec2(cos(h)*uF.y/uF.x,sin(h))*a*rp;vec4 s=texture2D(t,q);if(s.a<=0.)continue;vec3 v=V(q,s.a)-P;float d=dot(v,v),l=sqrt(d+1e-6);o+=max(0.,dot(v,N)/l-.10)*max(0.,1.-d/(uR*uR))*(.35+a);}
  ao=1.-uK*.95*(1.-exp(-o*.85));}
 /* uL: 1 / half width of the light's picture, softness, strength, one pixel */
 if(uL.z>0.){vec3 W=(uCW*vec4(P,1.)).xyz,WN=mat3(uCW)*N;float nl=dot(WN,uLD);W+=WN*(.006+.012*(1.-abs(nl)));vec3 Lp=(uLV*vec4(W,1.)).xyz;vec2 q=Lp.xy*uL.x*.5+.5;float z0=-Lp.z;
  vec3 ln=mat3(uLV)*WN;vec2 sl=clamp(ln.xy/max(.15,abs(ln.z))*sign(ln.z),-3.,3.)*2./uL.x;   /* the slant of this surface, seen from the light */
  if(nl>-.55&&all(greaterThan(q,vec2(0.)))&&all(lessThan(q,vec2(1.)))){float R=.20*uL.x*.5+uL.w,zs=0.,n=0.;
   for(int i=0;i<${NB};i++){vec2 o=dk(i,${NB}.,ph)*R;vec4 s=texture2D(tL,q+o);float d=z0+dot(o,sl)-s.r;if(s.a>.5&&d>.004){zs+=d;n+=1.;}}
   if(n>.5){float pn=clamp(zs/n*uL.y,1.2*uL.w/uL.x*2.,.42)*uL.x*.5,k=0.;
    for(int i=0;i<${NP};i++){vec2 o=dk(i,${NP}.,ph)*pn;vec4 s=texture2D(tL,q+o);k+=s.a>.5?smoothstep(.003,.014,z0+dot(o,sl)-s.r):0.;}sh=1.-uL.z*k/${NP}.;}}}
 gl_FragColor=vec4(clamp(ao,0.,1.),c.a,sh,1.);}`});
const BLM = new THREE.ShaderMaterial({depthTest: false, depthWrite: false, uniforms: {t: {value: null}, uD: {value: new THREE.Vector2()}}, vertexShader: FS, fragmentShader: `uniform sampler2D t;uniform vec2 uD;varying vec2 vUv;
void main(){vec3 c=texture2D(t,vUv).rgb;if(c.y<=0.){gl_FragColor=vec4(1.,0.,1.,1.);return;}float a=c.x,w=1.,s=c.z,v=1.;for(int i=1;i<5;i++)for(int k=0;k<2;k++){vec3 q=texture2D(t,vUv+uD*float(i)*(k==0?1.:-1.)).rgb;float d=(q.y-c.y)/(.02*c.y),e=q.y<=0.?0.:exp(-d*d),f=float(i*i),g=exp(-f*.10)*e,h=exp(-f*.22)*e;a+=q.x*g;w+=g;s+=q.z*h;v+=h;}gl_FragColor=vec4(a/w,c.y,s/v,1.);}`});
const _q = new THREE.Mesh(new THREE.BufferGeometry()); _q.geometry.setAttribute('position', new THREE.Float32BufferAttribute([-1, 3, 0, -1, -1, 0, 3, -1, 0], 3)); _q.geometry.setAttribute('uv', new THREE.Float32BufferAttribute([0, 2, 0, 0, 2, 0], 2)); _q.frustumCulled = false;
const _oc = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1), _cc = new THREE.Color(), LC = new THREE.OrthographicCamera(-1, 1, 1, -1, -12, 12), _d = new THREE.Vector3();
let RT = null, LRT = null;
const near = {type: THREE.HalfFloatType, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter};
export const SOLID = 8;                                /* the layer of solid objects */
/* call it before the scene is drawn. o: {w, h size of the picture, shadow, contact 0..1, dir towards the main light, ext how far the objects reach, soft, map size, seed} */
export function shadeScene(r, scene, cam, o) {
  if (o.shadow < .01 && o.contact < .01) { SH.uShK.value.x = 0; return; }
  const W = Math.max(2, Math.round(o.w / 2)), H = Math.max(2, Math.round(o.h / 2)), n = o.map;
  if (!RT) RT = [new THREE.WebGLRenderTarget(W, H, near), new THREE.WebGLRenderTarget(W, H, {...near, depthBuffer: false}), new THREE.WebGLRenderTarget(W, H, {...near, depthBuffer: false})];
  if (RT[0].width !== W || RT[0].height !== H) RT.forEach(t => t.setSize(W, H));
  const bg = scene.background, ov = scene.overrideMaterial, fog = scene.fog, m = cam.layers.mask, a = r.getClearAlpha(), A = AOM.uniforms; r.getClearColor(_cc); r.setClearColor(0, 0);
  scene.background = null; scene.fog = null;
  if (o.shadow > .01) {
    if (!LRT) LRT = new THREE.WebGLRenderTarget(n, n, near); if (LRT.width !== n) LRT.setSize(n, n);
    if (LC.right !== o.ext) { LC.left = LC.bottom = -o.ext; LC.right = LC.top = o.ext; LC.updateProjectionMatrix(); }
    _d.copy(o.dir).normalize(); LC.position.copy(_d); LC.up.set(0, 1, 0); LC.lookAt(0, 0, 0); LC.position.set(0, 0, 0); LC.updateMatrixWorld(true); LC.layers.set(SOLID);
    scene.overrideMaterial = LMA; r.setRenderTarget(LRT); r.clear(); r.render(scene, LC); A.uLV.value.copy(LC.matrixWorldInverse); A.uLD.value.copy(_d); A.tL.value = LRT.texture;
  }
  scene.overrideMaterial = PRE; cam.layers.set(SOLID); r.setRenderTarget(RT[0]); r.clear(); r.render(scene, cam);
  scene.background = bg; scene.fog = fog; scene.overrideMaterial = ov; cam.layers.mask = m;
  const draw = (mat, to) => { _q.material = mat; r.setRenderTarget(to); r.render(_q, _oc); }, ty = Math.tan(THREE.MathUtils.degToRad(cam.fov) / 2);
  A.t.value = RT[0].texture; A.uF.value.set(ty * cam.aspect, ty); A.uSeed.value = o.seed || 0; A.uK.value = o.contact; A.uCW.value.copy(cam.matrixWorld); A.uL.value.set(1 / o.ext, o.soft, o.shadow, 1 / n); draw(AOM, RT[1]);
  BLM.uniforms.t.value = RT[1].texture; BLM.uniforms.uD.value.set(1 / W, 0); draw(BLM, RT[2]); BLM.uniforms.t.value = RT[2].texture; BLM.uniforms.uD.value.set(0, 1 / H); draw(BLM, RT[1]);
  r.setClearColor(_cc, a); r.setRenderTarget(null);
  SH.tShN.value = RT[1].texture; SH.uShR.value.set(1 / o.w, 1 / o.h, W, H); SH.uShK.value.x = 1;
}
/* solid objects throw shadows and get contact shade; glass, glows and flat pictures do not */
export function tagSolid(root) {
  root.traverse(o => {
    if (!o.isMesh) return; const m = Array.isArray(o.material) ? o.material[0] : o.material; if (!m) return;
    if (m.isMeshStandardMaterial && !m.transparent && m.depthWrite && !o.userData.noShade) o.layers.enable(SOLID); else o.layers.disable(SOLID);
  });
}
/* the glowing things of this frame: [{p: place in the world, c: Color, r: reach, k: strength}], the strongest first */
export function setGlows(list) {
  const L = list.length > NG ? list.slice().sort((a, b) => b.k - a.k) : list;
  for (let i = 0; i < NG; i++) { const g = L[i], P = SH.uGlP.value[i], C = SH.uGlC.value[i]; if (!g || g.k < .004) { C.w = 0; continue; } P.set(g.p.x, g.p.y, g.p.z, g.r); C.set(g.c.r, g.c.g, g.c.b, g.k); }
}

/* hot spots [{p, r: size, k: 0..1}] and shocks [{p, d: direction * strength, t: seconds since the hit, r: reach}] */
export function setHeat(list) {
  const L = list.length > NH ? list.slice().sort((a, b) => b.k - a.k) : list, K = SH.uHeK.value[0]; let on = 0;
  for (let i = 0; i < NH; i++) { const h = L[i], k = h ? h.k : 0; K.setComponent(i, k); if (h) SH.uHeP.value[i].set(h.p.x, h.p.y, h.p.z, h.r); on = Math.max(on, k); } SH.uOn.value.x = on > .01 ? 1 : 0;
}
export function setShocks(list) {
  const L = list.filter(q => q.t >= 0 && q.t < 1.6 && q.d.lengthSq() > 1e-7).sort((a, b) => a.t - b.t); SH.uOn.value.y = L.length ? 1 : 0;
  for (let i = 0; i < NW; i++) { const q = L[i], P = SH.uWaP.value[i], D = SH.uWaD.value[i]; if (!q) { D.set(0, 0, 0, 0); continue; } P.set(q.p.x, q.p.y, q.p.z, q.t); const n = q.d.length(), k = n > 0 ? .055 * (1 - Math.exp(-n / .055)) / n : 0;   /* never so far that thin parts tear */ D.set(q.d.x * k, q.d.y * k, q.d.z * k, q.r); }
}

/* ---------------------------------------------------------------- the mirror on the logo */
let MRT = null, MZT = null, MZM = null; const MC = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 3), _m = new THREE.Matrix4(), _b = new THREE.Matrix4().set(.5, 0, 0, .5, 0, .5, 0, .5, 0, 0, .5, .5, 0, 0, 0, 1); MC.matrixAutoUpdate = false; MC.matrixWorldAutoUpdate = false;
/* draws what the front of the logo sees. keep: the groups to draw, hide: the logo itself, pivot: the frame of the logo, ex/ey: half the size to cover */
export function mirrorScene(r, scene, cam, o) {
  const on = o.amt > .01; SH.uOn.value.z = on ? 1 : 0; for (const m of o.mats) (m._mk || (m._mk = {value: 0})).value = Math.max(.001, o.amt); if (!on) return;
  const w = o.size, h = Math.max(64, Math.round(w * o.ey / o.ex)); if (!MRT) { MRT = new THREE.WebGLRenderTarget(w, h, {type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, depthTexture: new THREE.DepthTexture(w, h)}); } if (MRT.width !== w || MRT.height !== h) MRT.setSize(w, h);
  MC.left = -o.ex; MC.right = o.ex; MC.top = o.ey; MC.bottom = -o.ey; MC.near = 0; MC.far = o.far; MC.updateProjectionMatrix();
  /* it stands in the middle of the logo and looks out of its front */
  MC.matrixWorld.copy(o.pivot.matrixWorld).multiply(_m.makeRotationY(Math.PI)); MC.matrixWorldInverse.copy(MC.matrixWorld).invert(); MC.layers.enableAll();
  const bg = scene.background, a = r.getClearAlpha(), vis = scene.children.map(c => c.visible), hv = o.hide.map(q => q.visible), x = SH.uShK.value.x; r.getClearColor(_cc);
  scene.children.forEach(c => { if (!c.isLight && !o.keep.includes(c)) c.visible = false; }); o.hide.forEach(q => { q.visible = false; }); scene.background = null; r.setClearColor(0, 0); SH.uShK.value.x = 0;
  SH.tMir.value = SH.tMiD.value = null; SH.uOn.value.z = 0;   /* nothing may read the picture while it is drawn */
  r.setRenderTarget(MRT); r.clear(); r.render(scene, MC);
  if (!MZT) { MZT = new THREE.WebGLRenderTarget(w, h, {type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, depthBuffer: false}); MZM = new THREE.ShaderMaterial({uniforms: {tD: {value: null}}, vertexShader: FS, fragmentShader: 'uniform sampler2D tD;varying vec2 vUv;void main(){float z=texture2D(tD,vUv).r,a=z<1.?1.:0.;gl_FragColor=vec4(z*a,z*z*a,0.,a);}', depthTest: false, depthWrite: false, blending: THREE.NoBlending}); }
  if (MZT.width !== w || MZT.height !== h) MZT.setSize(w, h); MZM.uniforms.tD.value = MRT.depthTexture; _q.material = MZM; r.setRenderTarget(MZT); r.render(_q, _oc); r.setRenderTarget(null); SH.uOn.value.z = 1;
  scene.background = bg; r.setClearColor(_cc, a); scene.children.forEach((c, i) => { c.visible = vis[i]; }); o.hide.forEach((q, i) => { q.visible = hv[i]; }); SH.uShK.value.x = x;
  SH.tMir.value = MRT.texture; SH.tMiD.value = MZT.texture; SH.uMirV.value.copy(_b).multiply(MC.projectionMatrix).multiply(MC.matrixWorldInverse).multiply(cam.matrixWorld);
}
