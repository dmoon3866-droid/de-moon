// Tiny WebGL2 renderer: instanced shapes, sun shadows, sky with Earth, bloom. No libraries.
export const M = {
  ident: () => new Float32Array([1,0,0,0, 0,1,0,0, 0,0,1,0, 0,0,0,1]),
  mul(a, b) {
    const o = new Float32Array(16);
    for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++)
      o[c*4+r] = a[r]*b[c*4] + a[4+r]*b[c*4+1] + a[8+r]*b[c*4+2] + a[12+r]*b[c*4+3];
    return o;
  },
  // translate * rotY * rotX * rotZ * scale
  trs(x, y, z, sx, sy, sz, ry = 0, rx = 0, rz = 0) {
    const cy = Math.cos(ry), syy = Math.sin(ry), cx = Math.cos(rx), sxx = Math.sin(rx), cz = Math.cos(rz), szz = Math.sin(rz);
    return new Float32Array([
      (cy*cz + syy*sxx*szz)*sx, cx*szz*sx, (-syy*cz + cy*sxx*szz)*sx, 0,
      (-cy*szz + syy*sxx*cz)*sy, cx*cz*sy, (syy*szz + cy*sxx*cz)*sy, 0,
      syy*cx*sz, -sxx*sz, cy*cx*sz, 0,
      x, y, z, 1]);
  },
  perspective(fov, asp, n, f) {
    const t = 1 / Math.tan(fov / 2);
    return new Float32Array([t/asp,0,0,0, 0,t,0,0, 0,0,(f+n)/(n-f),-1, 0,0,2*f*n/(n-f),0]);
  },
  ortho(s, n, f) { return new Float32Array([1/s,0,0,0, 0,1/s,0,0, 0,0,-2/(f-n),0, 0,0,-(f+n)/(f-n),1]); },
  lookAt(e, t) {
    let zx = e[0]-t[0], zy = e[1]-t[1], zz = e[2]-t[2]; let l = Math.hypot(zx,zy,zz); zx/=l; zy/=l; zz/=l;
    let xx = zz, xz = -zx; l = Math.hypot(xx, xz) || 1; xx/=l; xz/=l;
    const yx = zy*xz, yy = zz*xx - zx*xz, yz = -zy*xx;
    return new Float32Array([xx,yx,zx,0, 0,yy,zy,0, xz,yz,zz,0,
      -(xx*e[0]+xz*e[2]), -(yx*e[0]+yy*e[1]+yz*e[2]), -(zx*e[0]+zy*e[1]+zz*e[2]), 1]);
  },
};

// Material kinds used by the shader
export const MAT = { plain: 0, windows: 1, tiles: 2, moon: 3, glow: 4, metal: 5, model: 6 };
const MAX_JOINTS = 24;

function geometry() {
  const box = [], tri = (arr, p, n) => { for (let i = 0; i < 3; i++) arr.push(...p[i], ...n[i]); };
  const faces = [[0,0,1],[0,0,-1],[1,0,0],[-1,0,0],[0,1,0],[0,-1,0]];
  for (const n of faces) {
    const u = n[1] ? [1,0,0] : [-n[2], 0, n[0]];
    const v = [n[1]*u[2]-n[2]*u[1], n[2]*u[0]-n[0]*u[2], n[0]*u[1]-n[1]*u[0]];
    const p = (a, b) => [0,1,2].map(i => (n[i] + a*u[i] + b*v[i]) * 0.5);
    tri(box, [p(-1,-1), p(1,-1), p(1,1)], [n,n,n]);
    tri(box, [p(-1,-1), p(1,1), p(-1,1)], [n,n,n]);
  }
  // Surface of revolution from a profile of [radius, height, nr, ny]
  const lathe = (profile, seg) => {
    const out = [];
    for (let i = 0; i < seg; i++) {
      const a0 = i/seg*Math.PI*2, a1 = (i+1)/seg*Math.PI*2;
      for (let j = 0; j < profile.length - 1; j++) {
        const P = (k, a) => [profile[k][0]*Math.cos(a), profile[k][1], profile[k][0]*Math.sin(a)];
        const N = (k, a) => [profile[k][2]*Math.cos(a), profile[k][3], profile[k][2]*Math.sin(a)];
        tri(out, [P(j,a0), P(j+1,a0), P(j+1,a1)], [N(j,a0), N(j+1,a0), N(j+1,a1)]);
        tri(out, [P(j,a0), P(j+1,a1), P(j,a1)], [N(j,a0), N(j+1,a1), N(j,a1)]);
      }
    }
    return out;
  };
  const arc = (from, to, n) => Array.from({ length: n+1 }, (_, i) => {
    const t = from + (to-from)*i/n, c = Math.cos(t), s = Math.sin(t);
    return [0.5*c, 0.5*s, c, s];
  });
  return {
    box,
    cyl: lathe([[0,-.5,0,-1],[.5,-.5,0,-1],[.5,-.5,1,0],[.5,.5,1,0],[.5,.5,0,1],[0,.5,0,1]], 20),
    sphere: lathe(arc(-Math.PI/2, Math.PI/2, 12), 18),
    dome: lathe(arc(0, Math.PI/2, 8), 28),
    cone: lathe([[.5,-.5,.9,.45],[0,.5,.9,.45]], 12),
  };
}

const SCENE_VS = `#version 300 es
layout(location=0) in vec3 p; layout(location=1) in vec3 n;
layout(location=2) in mat4 m; layout(location=6) in vec3 col; layout(location=7) in vec2 mat;
layout(location=8) in vec4 vc; layout(location=9) in vec3 vm; layout(location=10) in vec2 vuv;
uniform mat4 vp, lvp;
out vec3 wp, wn, c, ex; out vec2 mt, uv; out vec4 lp;
void main(){
  vec4 w = m*vec4(p,1.); wp = w.xyz;
  vec3 s = vec3(dot(m[0].xyz,m[0].xyz), dot(m[1].xyz,m[1].xyz), dot(m[2].xyz,m[2].xyz));
  wn = mat3(m)*(n/s); c = col; mt = mat; lp = lvp*w; gl_Position = vp*w; ex = vec3(0.); uv = vuv;
  if(int(mat.x+.5)==6){ c = vc.rgb*col; mt.y = vm.x; ex = vec3(vc.a, vm.y, vm.z); }
}`;
const SKIN_VS = `#version 300 es
layout(location=0) in vec3 p; layout(location=1) in vec3 n;
layout(location=8) in vec4 vc; layout(location=9) in vec3 vm; layout(location=10) in vec2 vuv;
layout(location=11) in vec4 jn; layout(location=12) in vec4 wt;
uniform mat4 vp, lvp, model, joints[${MAX_JOINTS}]; uniform vec3 tint;
out vec3 wp, wn, c, ex; out vec2 mt, uv; out vec4 lp;
void main(){
  mat4 s = wt.x*joints[int(jn.x)] + wt.y*joints[int(jn.y)] + wt.z*joints[int(jn.z)] + wt.w*joints[int(jn.w)];
  mat4 m = model*s; vec4 w = m*vec4(p,1.); wp = w.xyz; wn = normalize(mat3(m)*n);
  c = vm.z>1.5 ? vc.rgb*tint : vc.rgb; mt = vec2(6., vm.x); ex = vec3(vc.a, vm.y, 0.); uv = vuv;
  lp = lvp*w; gl_Position = vp*w;
}`;
const SCENE_FS = `#version 300 es
precision highp float; precision highp sampler2DShadow;
in vec3 wp, wn, c, ex; in vec2 mt, uv; in vec4 lp;
uniform vec3 eye, sun; uniform sampler2DShadow sm; uniform sampler2D albedo; uniform float day, indoor;
out vec4 o;
float h(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); }
float noise(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f);
  return mix(mix(h(i),h(i+vec2(1,0)),f.x), mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x), f.y); }
void main(){
  vec3 N = normalize(wn), V = normalize(eye-wp), base = c, glow = vec3(0.);
  int k = int(mt.x+.5); float gloss = mt.y;
  if(k==6){
    if(!gl_FrontFacing) N = -N;
    if(ex.z>.5 && ex.z<1.5){ base = texture(albedo, uv).rgb; glow = max(base - .22, 0.)*.9; gloss = .5; }
  }
  if(k==1 && abs(N.y)<.5){
    float u = abs(N.x)>abs(N.z) ? wp.z : wp.x;
    vec2 g = vec2(u/1.6, wp.y/2.2), f = fract(g);
    float win = step(.12,f.x)*step(f.x,.88)*step(.2,f.y)*step(f.y,.82);
    float on = step(.45, h(floor(g)));
    base = mix(base, vec3(.04,.07,.14), win); gloss = mix(gloss,.8,win);
    glow = win*on*mix(vec3(.35,.6,1.),vec3(1.,.72,.38),step(.75,h(floor(g)+7.)))*.85;
  }
  if(k==2){ vec2 g=wp.xz/3.; vec2 f=fract(g);
    float line = 1.-step(.025,f.x)*step(.025,f.y);
    base *= .85+.3*h(floor(g)); base = mix(base, base*.45, line); }
  if(k==3){ base *= .65+.45*noise(wp.xz*.12)+.25*noise(wp.xz*.9); }
  float ndl = max(dot(N,sun),0.), sh = 1.;
  vec3 q = lp.xyz/lp.w*.5+.5;
  if(q.x>0.&&q.x<1.&&q.y>0.&&q.y<1.&&q.z<1.){
    sh = 0.; vec2 t = 1./vec2(textureSize(sm,0));
    for(int x=-1;x<=1;x++) for(int y=-1;y<=1;y++) sh += texture(sm, vec3(q.xy+vec2(x,y)*t, q.z-.0015));
    sh /= 9.;
  }
  if(indoor>.5) sh = 1.;
  vec3 amb = mix(vec3(.13,.13,.18), vec3(.32,.4,.62), N.y*.5+.5);
  vec3 lit = base*(amb*mix(.5,1.,day) + mix(vec3(.18,.24,.42), vec3(1.15,1.08,.98), day)*ndl*sh);
  if(indoor>.5) lit = base*(mix(vec3(.5,.48,.55), vec3(.72,.72,.8), N.y*.5+.5) + ndl*.3);
  vec3 H = normalize(sun+V);
  lit += vec3(1.,.96,.9)*pow(max(dot(N,H),0.), mix(8.,120.,gloss))*gloss*sh;
  float fr = pow(1.-max(dot(N,V),0.),4.);
  lit += vec3(.25,.4,.85)*fr*gloss*.7;
  if(k==5) lit += base*(.25+.5*max(reflect(-V,N).y,0.));
  if(k==4) lit = c*1.7;
  if(k==6){
    if(ex.y>.5) lit += base*(.2+.5*max(reflect(-V,N).y,0.));
    if(ex.x>0.) lit = c*(1.+ex.x*mix(1.8,1.,day));
    // soft reflection of the city on polished paving
    if(N.y>.9 && wp.y<.2) lit += vec3(.3,.45,.9)*gloss*(.04+.35*pow(1.-max(V.y,0.),4.));
  }
  lit += glow*mix(1.5,.8,day);
  float fog = 1.-exp(-pow(length(eye-wp)/520.,2.));
  o = vec4(mix(lit, vec3(.035,.045,.11), fog), 1.);
}`;
const DEPTH_FS = `#version 300 es
precision highp float; void main(){}`;
const QUAD_VS = `#version 300 es
out vec2 uv; void main(){ vec2 p = vec2((gl_VertexID<<1)&2, gl_VertexID&2); uv = p; gl_Position = vec4(p*2.-1.,.99999,1.); }`;
const SKY_FS = `#version 300 es
precision highp float; in vec2 uv; uniform vec3 fwd, right, up, sun; uniform float day; out vec4 o;
float h(vec3 p){ return fract(sin(dot(p,vec3(127.1,311.7,74.7)))*43758.5453); }
float noise(vec3 p){ vec3 i=floor(p), f=fract(p); f=f*f*(3.-2.*f);
  return mix(mix(mix(h(i),h(i+vec3(1,0,0)),f.x),mix(h(i+vec3(0,1,0)),h(i+vec3(1,1,0)),f.x),f.y),
             mix(mix(h(i+vec3(0,0,1)),h(i+vec3(1,0,1)),f.x),mix(h(i+vec3(0,1,1)),h(i+vec3(1,1,1)),f.x),f.y),f.z); }
float fbm(vec3 p){ float s=0., a=.5; for(int i=0;i<5;i++){ s+=a*noise(p); p*=2.03; a*=.5; } return s; }
void main(){
  vec3 d = normalize(fwd + right*(uv.x*2.-1.) + up*(uv.y*2.-1.));
  vec3 col = mix(vec3(.04,.06,.16), vec3(.004,.006,.022), clamp(d.y*2.,0.,1.));
  col = mix(col*.6, col + vec3(.05,.12,.26)*(1.-clamp(d.y*1.5,0.,1.)) + vec3(.01,.025,.07), day);
  vec3 cell = floor(d*260.); float s = h(cell);
  col += step(.9965,s)*(h(cell+3.)*.9+.2)*smoothstep(.0,.08,d.y);
  vec3 e = normalize(vec3(.3,.4,-1.)); float R = .17;
  float b = dot(d,e), disc = b*b - 1. + R*R;
  if(disc>0.){
    vec3 n = normalize(d*(b-sqrt(disc)) - e);
    float land = smoothstep(.5,.56,fbm(n*2.6+4.)), cloud = smoothstep(.5,.75,fbm(n*4.5+11.));
    vec3 c = mix(vec3(.03,.17,.48), vec3(.13,.3,.12), land); c = mix(c, vec3(.9,.93,1.), cloud);
    float l = smoothstep(-.15,.7,dot(n, normalize(vec3(-.6,.45,.55))));
    col = c*(l*1.1+.05) + vec3(.25,.55,1.)*pow(1.-max(dot(n,-d),0.),2.5);
  } else col += vec3(.1,.3,.8)*exp(-(acos(clamp(b,-1.,1.))-asin(R))*38.)*.55;
  o = vec4(col,1.);
}`;
const BLUR_FS = `#version 300 es
precision highp float; in vec2 uv; uniform sampler2D tex; uniform vec2 dir; uniform float cut; out vec4 o;
vec3 s(vec2 p){ return max(texture(tex,p).rgb - cut, 0.); }
void main(){
  vec3 c = s(uv)*.227;
  float off[4] = float[](1.385,3.23,5.08,6.92), w[4] = float[](.246,.104,.03,.006);
  for(int i=0;i<4;i++) c += (s(uv+dir*off[i]) + s(uv-dir*off[i]))*w[i];
  o = vec4(c,1.);
}`;
const FINAL_FS = `#version 300 es
precision highp float; in vec2 uv; uniform sampler2D tex, bloom; out vec4 o;
void main(){
  vec3 c = texture(tex,uv).rgb + texture(bloom,uv).rgb*1.1;
  c = mix(c, 1.-exp(-(c-.75)*2.)*.25, step(.75,c));
  c *= 1. - .28*pow(length(uv-.5)*1.35, 3.);
  o = vec4(c,1.);
}`;
const SIGN_VS = `#version 300 es
uniform mat4 vp, m; out vec2 uv;
void main(){ vec2 p = vec2(gl_VertexID&1, gl_VertexID>>1); uv = vec2(p.x, 1.-p.y); gl_Position = vp*m*vec4(p-.5,0.,1.); }`;
const SIGN_FS = `#version 300 es
precision highp float; in vec2 uv; uniform sampler2D tex; out vec4 o;
void main(){ o = vec4(texture(tex,uv).rgb*1.15,1.); }`;

const STRIDE = 21; // 16 matrix + 3 colour + 2 material

export class Renderer {
  constructor(canvas, lowQuality) {
    const gl = canvas.getContext('webgl2', { antialias: false, preserveDrawingBuffer: false });
    if (!gl) throw new Error('WebGL2 is not supported on this device');
    this.gl = gl; this.canvas = canvas; this.low = lowQuality;
    this.hdr = !!gl.getExtension('EXT_color_buffer_float');
    const prog = (vs, fs) => {
      const p = gl.createProgram();
      for (const [type, src] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) {
        const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s);
        if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
        gl.attachShader(p, s);
      }
      gl.linkProgram(p);
      if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
      const u = {};
      for (let i = 0; i < gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i++) {
        const name = gl.getActiveUniform(p, i).name; u[name] = gl.getUniformLocation(p, name);
      }
      return { p, u };
    };
    this.scene = prog(SCENE_VS, SCENE_FS); this.depth = prog(SCENE_VS, DEPTH_FS);
    this.skin = prog(SKIN_VS, SCENE_FS); this.skinDepth = prog(SKIN_VS, DEPTH_FS);
    this.sky = prog(QUAD_VS, SKY_FS); this.blur = prog(QUAD_VS, BLUR_FS);
    this.final = prog(QUAD_VS, FINAL_FS); this.sign = prog(SIGN_VS, SIGN_FS);
    this.meshes = {};
    for (const [name, data] of Object.entries(geometry())) {
      const vbo = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, vbo);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(data), gl.STATIC_DRAW);
      this.meshes[name] = { vbo, count: data.length / 6, fixed: this.instanceSet(vbo), moving: this.instanceSet(vbo) };
    }
    this.empty = gl.createVertexArray();
    this.signs = []; this.day = 1; this.indoor = 0;
    this.skins = {}; this.actors = [];
    this.albedo = this.texture(new ImageData(new Uint8ClampedArray([128,128,128,255]), 1, 1));
    this.smSize = lowQuality ? 1024 : 2048;
    this.shadowTex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, this.shadowTex);
    gl.texStorage2D(gl.TEXTURE_2D, 1, gl.DEPTH_COMPONENT24, this.smSize, this.smSize);
    for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR],
      [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE],
      [gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
    this.shadowFbo = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.shadowFbo);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, this.shadowTex, 0);
  }

  texture(image) {
    const gl = this.gl, tex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, image);
    gl.generateMipmap(gl.TEXTURE_2D);
    return tex;
  }
  modelAttributes(stride) {
    const gl = this.gl;
    for (const [loc, n, off] of [[0,3,0],[1,3,3],[8,4,6],[9,3,10],[10,2,13], ...(stride > 15 ? [[11,4,15],[12,4,19]] : [])]) {
      gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, n, gl.FLOAT, false, stride*4, off*4);
    }
  }
  // A static piece from a .glb file; drawn with add(set, name, matrix, [1,1,1], MAT.model)
  addModel(name, data, shadow = true) {
    const gl = this.gl, vbo = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, vbo);
    gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
    this.meshes[name] = { count: data.length/15, shadow, fixed: this.instanceSet(vbo, true), moving: this.instanceSet(vbo, true) };
  }
  addSkin(name, data) {
    const gl = this.gl, vao = gl.createVertexArray(), vbo = gl.createBuffer();
    gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, vbo);
    gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
    this.modelAttributes(23); gl.bindVertexArray(null);
    this.skins[name] = { vao, count: data.length/23 };
  }
  drawActors(prog, vp, lvp) {
    const gl = this.gl;
    gl.useProgram(prog.p);
    gl.uniformMatrix4fv(prog.u.vp, false, vp); gl.uniformMatrix4fv(prog.u.lvp, false, lvp);
    for (const { actor, matrix } of this.actors) {
      const skin = this.skins[actor.skin];
      gl.uniformMatrix4fv(prog.u.model, false, matrix);
      gl.uniformMatrix4fv(prog.u['joints[0]'], false, actor.joints);
      if (prog.u.tint) gl.uniform3fv(prog.u.tint, actor.tint);
      gl.bindVertexArray(skin.vao); gl.drawArrays(gl.TRIANGLES, 0, skin.count);
    }
  }

  instanceSet(vbo, model = false) {
    const gl = this.gl, vao = gl.createVertexArray(), ibo = gl.createBuffer();
    gl.bindVertexArray(vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, vbo);
    if (model) this.modelAttributes(15);
    else for (const [loc, off] of [[0, 0], [1, 12]]) { gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 3, gl.FLOAT, false, 24, off); }
    gl.bindBuffer(gl.ARRAY_BUFFER, ibo);
    const layout = [[2,4,0],[3,4,16],[4,4,32],[5,4,48],[6,3,64],[7,2,76]];
    for (const [loc, n, off] of layout) {
      gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, n, gl.FLOAT, false, STRIDE*4, off); gl.vertexAttribDivisor(loc, 1);
    }
    gl.bindVertexArray(null);
    return { vao, ibo, data: [], count: 0 };
  }

  add(set, mesh, matrix, color, kind = 0, gloss = 0.15) {
    this.meshes[mesh][set].data.push(...matrix, ...color, kind, gloss);
  }
  upload(set) {
    const gl = this.gl;
    for (const m of Object.values(this.meshes)) {
      const s = m[set];
      gl.bindBuffer(gl.ARRAY_BUFFER, s.ibo);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(s.data), set === 'fixed' ? gl.STATIC_DRAW : gl.DYNAMIC_DRAW);
      s.count = s.data.length / STRIDE; s.data.length = 0;
    }
  }

  // A lit sign with text, standing in the world
  addSign(text, x, y, z, w, h, ry = 0, bg = '#2a1b8f', fg = '#ffffff') {
    const gl = this.gl, c = document.createElement('canvas');
    c.height = 128; c.width = Math.min(1024, Math.round(128 * w / h));
    const g = c.getContext('2d');
    g.fillStyle = bg; g.fillRect(0, 0, c.width, c.height);
    g.fillStyle = fg; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.font = 'bold 76px system-ui, sans-serif';
    g.fillText(text, c.width/2, 68, c.width - 24);
    const tex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, c);
    gl.generateMipmap(gl.TEXTURE_2D);
    this.signs.push({ tex, m: M.trs(x, y, z, w, h, 1, ry) });
  }

  target(w, h, samples) {
    const gl = this.gl, fmt = this.hdr ? gl.RGBA16F : gl.RGBA8;
    const tex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texStorage2D(gl.TEXTURE_2D, 1, fmt, w, h);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    const fbo = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
    const t = { tex, fbo, w, h, rbs: [] };
    if (samples) {
      t.ms = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, t.ms);
      for (const [f, at] of [[fmt, gl.COLOR_ATTACHMENT0], [gl.DEPTH_COMPONENT24, gl.DEPTH_ATTACHMENT]]) {
        const rb = gl.createRenderbuffer(); gl.bindRenderbuffer(gl.RENDERBUFFER, rb);
        gl.renderbufferStorageMultisample(gl.RENDERBUFFER, Math.min(samples, gl.getParameter(gl.MAX_SAMPLES)), f, w, h);
        gl.framebufferRenderbuffer(gl.FRAMEBUFFER, at, gl.RENDERBUFFER, rb); t.rbs.push(rb);
      }
    }
    return t;
  }
  drop(t) {
    if (!t) return; const gl = this.gl;
    gl.deleteTexture(t.tex); gl.deleteFramebuffer(t.fbo); if (t.ms) gl.deleteFramebuffer(t.ms);
    t.rbs.forEach(r => gl.deleteRenderbuffer(r));
  }
  resize() {
    const dpr = Math.min(devicePixelRatio || 1, this.low ? 1.25 : 2);
    const w = Math.max(1, Math.round(this.canvas.clientWidth * dpr)), h = Math.max(1, Math.round(this.canvas.clientHeight * dpr));
    if (w === this.canvas.width && h === this.canvas.height && this.main) return;
    this.canvas.width = w; this.canvas.height = h;
    [this.main, this.b1, this.b2].forEach(t => this.drop(t));
    this.main = this.target(w, h, this.low ? 2 : 4);
    this.b1 = this.target(Math.max(1, w >> 2), Math.max(1, h >> 2));
    this.b2 = this.target(Math.max(1, w >> 2), Math.max(1, h >> 2));
  }

  drawMeshes(prog, vp, lvp) {
    const gl = this.gl;
    gl.useProgram(prog.p);
    gl.uniformMatrix4fv(prog.u.vp, false, vp);
    if (prog.u.lvp) gl.uniformMatrix4fv(prog.u.lvp, false, lvp);
    for (const m of Object.values(this.meshes)) for (const set of [m.fixed, m.moving]) {
      if (!set.count || (prog === this.depth && m.shadow === false)) continue;
      gl.bindVertexArray(set.vao); gl.drawArraysInstanced(gl.TRIANGLES, 0, m.count, set.count);
    }
  }

  render(eye, look, focus) {
    const gl = this.gl; this.resize();
    const { width: w, height: h } = this.canvas, asp = w/h, fov = asp < 1 ? 1.2 : 0.95;
    const sun = [-0.42, 0.72, 0.55].map((v, _, a) => v / Math.hypot(...a));
    const lv = M.lookAt([focus[0]+sun[0]*120, sun[1]*120, focus[2]+sun[2]*120], [focus[0], 0, focus[2]]);
    const lvp = M.mul(M.ortho(55, 1, 260), lv);
    const view = M.lookAt(eye, look), vp = M.mul(M.perspective(fov, asp, 0.3, 1200), view);
    this.vp = vp;
    gl.enable(gl.DEPTH_TEST);
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.shadowFbo);
    gl.viewport(0, 0, this.smSize, this.smSize); gl.clear(gl.DEPTH_BUFFER_BIT);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, null);
    this.drawMeshes(this.depth, lvp, lvp);
    this.drawActors(this.skinDepth, lvp, lvp);

    gl.bindFramebuffer(gl.FRAMEBUFFER, this.main.ms);
    gl.viewport(0, 0, w, h); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.bindTexture(gl.TEXTURE_2D, this.shadowTex);
    gl.useProgram(this.scene.p);
    gl.uniform1f(this.scene.u.day, this.day); gl.uniform1f(this.scene.u.indoor, this.indoor); gl.uniform3fv(this.scene.u.eye, eye); gl.uniform3fv(this.scene.u.sun, sun); gl.uniform1i(this.scene.u.sm, 0);
    gl.uniform1i(this.scene.u.albedo, 2);
    gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, this.albedo); gl.activeTexture(gl.TEXTURE0);
    this.drawMeshes(this.scene, vp, lvp);
    gl.useProgram(this.skin.p);
    gl.uniform1f(this.skin.u.day, this.day); gl.uniform1f(this.skin.u.indoor, this.indoor); gl.uniform3fv(this.skin.u.eye, eye); gl.uniform3fv(this.skin.u.sun, sun);
    gl.uniform1i(this.skin.u.sm, 0); gl.uniform1i(this.skin.u.albedo, 2);
    this.drawActors(this.skin, vp, lvp);
    gl.bindVertexArray(this.empty);
    gl.useProgram(this.sign.p); gl.uniformMatrix4fv(this.sign.u.vp, false, vp);
    for (const s of this.signs) {
      gl.bindTexture(gl.TEXTURE_2D, s.tex); gl.uniformMatrix4fv(this.sign.u.m, false, s.m);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    }
    const th = Math.tan(fov/2);
    gl.useProgram(this.sky.p); gl.uniform1f(this.sky.u.day, this.day);
    gl.uniform3f(this.sky.u.fwd, -view[2], -view[6], -view[10]);
    gl.uniform3f(this.sky.u.right, view[0]*th*asp, view[4]*th*asp, view[8]*th*asp);
    gl.uniform3f(this.sky.u.up, view[1]*th, view[5]*th, view[9]*th);
    gl.depthFunc(gl.LEQUAL); gl.drawArrays(gl.TRIANGLES, 0, 3); gl.depthFunc(gl.LESS);

    gl.bindFramebuffer(gl.READ_FRAMEBUFFER, this.main.ms); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, this.main.fbo);
    gl.blitFramebuffer(0, 0, w, h, 0, 0, w, h, gl.COLOR_BUFFER_BIT, gl.NEAREST);
    gl.disable(gl.DEPTH_TEST);
    gl.useProgram(this.blur.p); gl.uniform1i(this.blur.u.tex, 0);
    for (const [from, to, dir, cut] of [[this.main, this.b1, [1/this.b1.w, 0], 0.82], [this.b1, this.b2, [0, 1/this.b1.h], 0]]) {
      gl.bindFramebuffer(gl.FRAMEBUFFER, to.fbo); gl.viewport(0, 0, to.w, to.h);
      gl.bindTexture(gl.TEXTURE_2D, from.tex);
      gl.uniform2fv(this.blur.u.dir, dir); gl.uniform1f(this.blur.u.cut, cut);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    }
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, w, h);
    gl.useProgram(this.final.p); gl.uniform1i(this.final.u.tex, 0); gl.uniform1i(this.final.u.bloom, 1);
    gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, this.b2.tex);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.main.tex);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }

  project(x, y, z) {
    const m = this.vp; if (!m) return null;
    const w = m[3]*x + m[7]*y + m[11]*z + m[15];
    if (w < 0.5) return null;
    return [((m[0]*x + m[4]*y + m[8]*z + m[12])/w*0.5+0.5)*this.canvas.clientWidth,
            (0.5-(m[1]*x + m[5]*y + m[9]*z + m[13])/w*0.5)*this.canvas.clientHeight, w];
  }
}
