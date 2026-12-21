/* Brings the painted battlefield to life on the graphics chip: water ripples, leaves sway, crystals and
   lanterns glow, cloud shadows drift, sunbeams move, tall things lean as the camera passes, and blasts
   light the ground around them. The painting itself is never changed.

   Each world has the painting plus a small "map" image that says what is where:
     left half   red = water or falling water, green = leaves that sway, blue = height (mid-blue is road level)
     right half  white = things that glow
   Without a graphics chip this returns null and ground.js lays out the flat painting instead. */
import { FOOT } from './camera.js';
import { SPRITES } from './sprites.js';

const LIGHTS = 8, MAX_WIDE = 1600;

// beam/shade: colour of the sunbeams and of the far-off haze. beams, clouds, gust: how strong. flow: 1 = falling water
export const MOODS = {
  bloomhaven:    { beam: [1.0, 0.86, 0.62], haze: [1.0, 0.80, 0.88], beams: 0.2, clouds: 0.30, gust: 1.0, flow: 0, glow: 0.7, dusk: 0 },
  glassjungle:   { beam: [0.35, 0.85, 1.0], haze: [0.16, 0.26, 0.62], beams: 0.2, clouds: 0.16, gust: 0.7, flow: 1, glow: 1.0, dusk: 0.1 },
  goldenmonsoon: { beam: [1.0, 0.62, 0.30], haze: [0.42, 0.22, 0.46], beams: 0.2, clouds: 0.34, gust: 1.5, flow: 0, glow: 1.0, dusk: 0.08 },
  sunspire:      { beam: [1.0, 0.82, 0.50], haze: [1.0, 0.80, 0.55], beams: 0.19, clouds: 0.26, gust: 1.2, flow: 0, glow: 0.6, dusk: 0 },
};

const VERT = 'attribute vec2 p;varying vec2 q;void main(){q=vec2(p.x*.5+.5,.5-p.y*.5);gl_Position=vec4(p,0.,1.);}';
const FRAG = `precision highp float;
varying vec2 q;
uniform sampler2D art,map;
uniform vec4 view;                 // x, y, zoom, tilt
uniform float time,beams,clouds,gust,flow,glow,dusk,dark;
uniform vec3 beam,haze;
uniform vec4 lightAt[${LIGHTS}];   // x, y, reach, strength
uniform vec3 lightCol[${LIGHTS}];
float hash(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
  return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y);}
float soft(vec2 p){return noise(p)*.6+noise(p*2.1+7.)*.4;}
vec2 onArt(vec2 w){vec2 u=vec2(w.x/1280.,(w.y-50.)/501.);return 1.-abs(1.-mod(u,2.));}   // mirrored past the edges
vec3 what(vec2 w){vec2 u=onArt(w);return texture2D(map,vec2(clamp(u.x,.003,.997)*.5,u.y)).rgb;}
float shines(vec2 w){vec2 u=onArt(w);return texture2D(map,vec2(.5+clamp(u.x,.003,.997)*.5,u.y)).r;}
void main(){
  vec2 s=vec2(q.x*1280.,q.y*${FOOT}.);
  float d=s.y-290.,near=1.+d*view.w;
  vec2 flat_=vec2(view.x+(s.x-640.)/(view.z*near),view.y+d/near/view.z),w=flat_;
  // tall things lean away from the middle of the view, so they slide against the ground as it moves
  float lean=.085*smoothstep(1.05,1.6,view.z);
  for(int i=0;i<3;i++)w=flat_-(what(w).b-.502)*2.*lean*(flat_-view.xy);
  vec3 m=what(w);
  // wind crosses the field in gusts
  float g=noise(vec2(w.x*.006-time*.55,w.y*.008+time*.1));
  float leaf=m.g*gust;
  w+=leaf*vec2(sin(time*1.7+w.x*.045+w.y*.03)*1.1+g*g*5.,cos(time*1.4+w.x*.04)*.7+g*1.2);
  float wet=m.r;
  vec2 rip=vec2(noise(w*.07+time*.7)+noise(w*.15-time*.9),noise(w*.08-time*.6+9.)+noise(w*.14+time*.8+4.))-1.;
  w+=wet*rip*(flow>.5?vec2(1.2,.3):vec2(2.3,1.3));
  // heat haze over far sand and hot stone
  w.x+=dusk<.05&&gust>1.1?sin(w.y*.35+time*4.)*.5*smoothstep(60.,-260.,d):0.;
  vec3 c=texture2D(art,onArt(w)).rgb;
  if(flow>.5){
    float fall=noise(vec2(w.x*.22,w.y*.03-time*1.9))*noise(vec2(w.x*.5,w.y*.06-time*3.1));
    c+=wet*vec3(.35,.8,1.)*fall*1.1;
  }else{
    float ca=1.-abs(noise(w*.075+time*.35)+noise(w*.11-time*.3)-1.)*2.;
    c+=wet*vec3(.55,1.,.9)*pow(max(ca,0.),6.)*.26;
    float tw=noise(w*.55+vec2(time*1.1,-time*.8));
    c+=wet*pow(tw,18.)*2.4;
  }
  c+=leaf*(g-.35)*.16*vec3(1.,.95,.8);
  float shade=soft(w*.0032+vec2(time*.022,time*.011));
  c*=1.+clouds*(smoothstep(.3,.72,shade)-.72);
  float gl=shines(w);
  float pulse=.62+.38*sin(time*1.6+hash(floor(w/42.))*6.28);
  c*=1.-dusk*(1.-gl);
  c+=c*gl*glow*pulse;
  // sunbeams slant down from the top left and shift slowly
  float a=s.x*.86-s.y*.62+view.x*.35;
  float ray=noise(vec2(a*.0085+time*.05,time*.09))*noise(vec2(a*.021-time*.04,3.+time*.06));
  c+=beam*beams*smoothstep(.16,.62,ray)*(1.-smoothstep(-60.,560.,s.y+abs(s.x-420.)*.12))*1.35;
  // far ground fades into the air
  c=mix(c,haze,.42*smoothstep(-70.,-300.,d)*smoothstep(1.02,1.3,view.z));
  c=mix(c,haze*.3,smoothstep(46.,-50.,flat_.y)*.75);
  c=mix(c,vec3(.063,.114,.22),smoothstep(500.,556.,flat_.y));
  float grey=dot(c,vec3(.3,.59,.11));
  c=mix(c,vec3(grey)*vec3(.34,.38,.72),dark*.78);
  for(int i=0;i<${LIGHTS};i++){
    vec2 r=(flat_-lightAt[i].xy)*vec2(1.,1.5);
    float f=max(0.,1.-dot(r,r)/(lightAt[i].z*lightAt[i].z+1.));
    f*=f*lightAt[i].w;
    c+=(c*1.05+.06)*lightCol[i]*f;
  }
  vec3 hot=max(c-.78,0.);                 // roll off the brightest parts so paint detail survives
  c=min(c,vec3(.78))+hot/(1.+hot*3.6);
  gl_FragColor=vec4(c,1.);
}`;

let G = null, failed = false, detail = 1, slowFor = 0;
// Called once a second with the frame rate. A slow device gets a softer ground first, then the still painting.
export function keepUp(fps) {
  slowFor = fps < 24 ? slowFor + 1 : 0;
  if (slowFor < 3 || failed) return;
  slowFor = 0;
  if (detail > 0.6) detail = 0.6; else { failed = true; G = null; }
}
function setUp() {
  const cv = document.createElement('canvas');
  const gl = cv.getContext('webgl', { alpha: false, antialias: false, depth: false, powerPreference: 'low-power' });
  if (!gl) return null;
  const part = (kind, src) => { const s = gl.createShader(kind); gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s) || 'shader'); return s; };
  const prog = gl.createProgram();
  gl.attachShader(prog, part(gl.VERTEX_SHADER, VERT)); gl.attachShader(prog, part(gl.FRAGMENT_SHADER, FRAG));
  gl.linkProgram(prog); gl.useProgram(prog);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0); gl.bindAttribLocation(prog, 0, 'p'); gl.vertexAttribPointer(gl.getAttribLocation(prog, 'p'), 2, gl.FLOAT, false, 0, 0);
  const at = {}; const u = n => (at[n] = at[n] || gl.getUniformLocation(prog, n));
  gl.uniform1i(u('art'), 0); gl.uniform1i(u('map'), 1);
  cv.addEventListener('webglcontextlost', () => { G = null; failed = true; });
  return { cv, gl, u, tex: {} };
}
function texture(key, img, unit) {
  const { gl, tex } = G;
  gl.activeTexture(gl.TEXTURE0 + unit);
  if (tex[key]) { gl.bindTexture(gl.TEXTURE_2D, tex[key]); return; }
  gl.bindTexture(gl.TEXTURE_2D, tex[key] = gl.createTexture());
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, img);
  for (const [k, v] of [[gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
}

// Returns a canvas holding the lit, tilted ground for this view, or null if it can't be made here.
export function livingGround(view, world, time, lights, dark, scale) {
  const art = SPRITES.background(world), map = SPRITES.img['map:' + world];
  if (failed || !art || !map) return null;
  try {
    G = G || setUp();
    if (!G) { failed = true; return null; }
    const { cv, gl, u } = G, M = MOODS[world] || MOODS.bloomhaven;
    const wide = Math.round(Math.min(MAX_WIDE, 1280 * scale) * detail), tall = Math.round(wide * FOOT / 1280);
    if (cv.width !== wide || cv.height !== tall) { cv.width = wide; cv.height = tall; gl.viewport(0, 0, wide, tall); }
    texture('art:' + world, art, 0); texture('map:' + world, map, 1);
    gl.uniform4f(u('view'), view.x, view.y, view.z, view.tilt);
    gl.uniform1f(u('time'), time / 1000 % 3600); gl.uniform1f(u('dark'), dark);
    for (const k of ['beams', 'clouds', 'gust', 'flow', 'glow', 'dusk']) gl.uniform1f(u(k), M[k]);
    gl.uniform3fv(u('beam'), M.beam); gl.uniform3fv(u('haze'), M.haze);
    const at = new Float32Array(LIGHTS * 4), col = new Float32Array(LIGHTS * 3);
    lights.slice(0, LIGHTS).forEach((l, i) => { at.set([l.x, l.y, l.reach, l.power], i * 4); col.set(l.rgb, i * 3); });
    gl.uniform4fv(u('lightAt'), at); gl.uniform3fv(u('lightCol'), col);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    return cv;
  } catch (e) { console.warn('Living ground is off:', e.message); failed = true; G = null; return null; }
}
