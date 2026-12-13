// Five sheets in world space. X runs along each cut edge, Z through the flutes.
// The cam has no clock of its own: every transform is derived from scroll position.
const surfaceVertex = `#version 300 es
precision highp float;
layout(location=0) in vec3 local;
layout(location=1) in vec3 surface; // layer, side, fibre brightness
uniform vec3 eye;
uniform mat3 camera;
uniform vec2 lens;
uniform float gap;
out vec3 world;
out vec3 normal;
out vec3 sheet;

void main(){
  float layer = surface.x;
  float wave = mod(abs(layer), 2.);
  float x = local.x;
  float phase = x*3.65 - step(.5,-layer)*1.8;
  float height = .38*cos(phase)*wave;
  normal = normalize(vec3(.38*3.65*sin(phase)*wave,1.,0.));
  world = local + vec3(0.,layer * gap + height,0.);
  sheet = surface;
  vec3 pos = (world - eye) * camera;
  gl_Position = vec4(pos.xy * lens, pos.z*1.001 - .025, pos.z);
}`;

const surfaceFragment = `#version 300 es
precision highp float;
in vec3 world;
in vec3 normal;
in vec3 sheet;
uniform vec3 eye;
uniform float gap;
uniform float focus;
uniform float progress;
uniform sampler2D pulp;
out vec4 pixel;

void main() {
  float depth = -world.z;
  vec3 view = normalize(eye - world);
  float layer = sheet.x;
  float fibre = sheet.z;
  float wave = mod(abs(layer),2.);
  float side = sheet.y;
  vec3 N = normalize(normal);
  float x = world.x;
  float phase = x*3.65 - step(.5,-layer)*1.8;
  float profile = cos(phase);
  float exposure = mix(1., .52, smoothstep(.75,1.,progress));
  float key = .64 + .36*sin(x*2.1 + 3.*progress + layer);
  float blur = clamp(abs(length(world - eye) - focus)/max(focus,.7)*2.4 - .1,0.,1.);
  float edge = exp(-max(depth,0.)*57.);
  vec3 color;

  if (fibre > 0.) {
    color = vec3(1.,.74,.44) * fibre * (1.05 + key*.86);
  } else {
    vec2 uv = vec2( x + wave * (.37*x - .05*sin(phase*2.)), depth);
    uv += vec2(layer*.32,layer*.15);
    float grain = texture(pulp,uv*1.13,-1.75).r - .5;
    float lint = texture(pulp,uv*.45,-1.75).r - .5;
    float streak = texture(pulp,uv*vec2(.18,.81),-1.8).r - .5;
    float textureMix = .96 + grain*.99 + lint*.83 + streak*.6;
    if (side == 0. || side > 1.5) {
      // Thin rim at the cut, where translucent fibres catch the strip light.
      float edgeGrain = texture(pulp,vec2(uv.x,world.y)*vec2(1.,3.),-1.).r - .5;
      float line = .53 + .54 * key + edgeGrain*1.85 + lint*.6;
      color = vec3(1.7, .89, .37) * line;
      if(side > 1.5) color *= .63*exp(-depth*.95);
    } else {
      N *= side;
      float groove = wave * profile * side;
      float occlusion = mix(1., .22 + .78*smoothstep(0.,.42,gap-.38*groove),wave);
      if (wave < .5 && layer * side < 2.) {
        occlusion = .18+.82*smoothstep(0.,.45,gap+.38*side*profile);
      }
      float facing = max(dot(N,normalize(vec3(-.85,.75,.55))),0.);
      float bounce = max(0.,dot(N,normalize(vec3(.3,-.5,.33))));
      float fresnel = pow(max(0.,1.-abs(dot(N,view))),4.);
      float light = mix(.32,.82,facing) + bounce*.11 + .42*groove;
      light *= (.48 + key*.52);
      float front = exp(-depth*.98);
      float sky = max(0.,layer * side - 1.);
      float diffuse = (.23 + (light + .52*fresnel) * front) * (.54+.46*occlusion);
      diffuse += sky * .41 * exp(-depth*.23) * (.76 + key*.44);
      float rim = (.58+key*.49) * (edge + .20*exp(-depth*8.));
      rim += exp(-abs(6.89-abs(x))*57.-depth*.75)*.83;
      float gloss = pow(max(dot(view,reflect(normalize(vec3(.36,-.4,1.)),N)),0.),18.);
      float reflectance = (gloss*sky*.35 + fresnel*.17)*exp(-.54*depth);
      color = (vec3(.78,.425,.217) * diffuse + vec3(1.,.63,.31)*rim
             + vec3(1.,.92,.73)*reflectance) * textureMix;
      color += max(0.,grain+.28*lint-.09)*.94*(rim + diffuse) * vec3(1.,.9,.77);
      color *= mix(1., .39 + .61*occlusion, 1.-front);
    }
    // A pair of reflected strip lights sweeps along the walls as the camera dives.
    color *= exp(-max(0.,depth-1.75)*.71);
    float tunnel = smoothstep(.74,.86,progress);
    float spill = exp(-abs(depth-1.26+.52*x)*2.1) + .7*exp(-abs(depth-2.7-x*.65)*3.1);
    color += vec3(.93,.49,.175)*tunnel*spill*textureMix;
  }
  pixel = vec4(color * exposure, blur);
}`;

// Tiny paper particles suspended in the light. Their world positions are
// deterministic, so each speck retraces its path when the scroll reverses.
const dustVertex = `#version 300 es
precision highp float;
uniform vec3 eye;
uniform mat3 camera;
uniform vec2 lens;
uniform float progress;
uniform float pixels;
out float energy;
float hash(float i){
  vec3 a = fract(i*vec3(.1031,.1030,.0973));
  a += dot(a, a.yzx+33.33);
  return fract((a.x+a.y)*a.z);
}
void main(){
  float i = float(gl_VertexID);
  bool inside = i >= 1850.;
  vec3 r = vec3(hash(i),hash(i+317.),hash(i+840.));
  vec3 point = (r-.5)*vec3(16.,7.,5.);
  point += vec3(.25*sin(i+progress*7.),.85*progress,.44);
  if(inside) point = r*vec3(.97,.7,-4.)-vec3(.485,0.,-.3);
  vec3 pos = (point-eye)*camera;
  vec2 coord = pos.xy*lens/max(.05,pos.z);
  float size = .15+.85*pow(hash(i+181.),7.);
  float radius = clamp(size * pixels / max(.04,pos.z) * (inside?.003:.058),1.,pixels*.036);
  energy = (.16+.68*hash(i+423.)) * (1.-smoothstep(2.,14.,radius)*.9);
  energy *= inside ? smoothstep(.69,.83,progress) : (1.-smoothstep(.46,.81,progress));
  energy *= 1.-smoothstep(.24,.64,coord.y)*(1.-smoothstep(.46,.8,progress));
  gl_Position = vec4(coord*pos.z,pos.z*1.001-.025,pos.z);
  gl_PointSize = radius;
}`;

const dustFragment = `#version 300 es
precision highp float;
in float energy;
out vec4 pixel;
void main(){
  float r = length(gl_PointCoord-.5);
  pixel = vec4(vec3(1.,.575,.24)*energy*(1.-smoothstep(.08,.49,r)),0.);
}`;

const postVertex = `#version 300 es
precision highp float;
out vec2 uv;
void main(){
  vec2 p = vec2((gl_VertexID<<1)&2, gl_VertexID&2);
  uv = p;
  gl_Position = vec4(p*2.-1.,0.,1.);
}`;

const postFragment = `#version 300 es
precision highp float;
in vec2 uv;
uniform sampler2D frame;
uniform float progress;
out vec4 pixel;
void main(){
  vec4 image = textureLod(frame,uv,0.);
  float blur = image.a;
  vec3 soft = textureLod(frame,uv,2.4).rgb;
  vec3 haze = textureLod(frame,uv,5.4).rgb;
  vec3 hot = textureLod(frame,uv,1.7).rgb;
  vec3 color = mix(image.rgb, soft, blur*.78);
  color = mix(color,hot,.10);
  color += vec3(.41,.25,.1) * max(0., hot.r-.54);
  color += vec3(.14,.095,.035) * max(0.,haze.r-.23);
  vec2 center = uv - .5;
  color *= 1. - .95*dot(center,center);
  color *= 1.-smoothstep(.925,1.,progress);
  pixel = vec4(color,1.);
}`;

// Reproducible across visits, including when the GPU context is re-created.
function seededRandom() {
  let state = 62095;
  return () => (state = (Math.imul(1664525, state) + 1013904223) >>> 0) / 4294967296;
}

function paperTexture() {
  const size = 512;
  const pulp = document.createElement('canvas');
  pulp.width = pulp.height = size;
  const ctx = pulp.getContext('2d');
  const random = seededRandom();
  const image = ctx.createImageData(size, size);
  for (let i = 0; i < image.data.length; i += 4) {
    const value = 128 + (random() + random() - 1) * 65;
    image.data[i] = image.data[i + 1] = image.data[i + 2] = value;
    image.data[i + 3] = 255;
  }
  ctx.putImageData(image, 0, 0);
  // Interlaced short fibres in the substrate. Draw neighbouring copies at seams.
  for (let i = 0; i < 14000; i++) {
    const x = random() * size,
      y = random() * size;
    const angle = random() * Math.PI * 2;
    const length = random() ** 2 * 27 + 2;
    const dx = Math.cos(angle) * length;
    const dy = Math.sin(angle) * length * 0.64;
    ctx.strokeStyle = random() > 0.53 ? '#fff' : '#141414';
    ctx.globalAlpha = 0.09 + random() * 0.5;
    ctx.lineWidth = 0.42 + random() * 0.88;
    const ox = x + dx > size ? -size : x + dx < 0 ? size : 0;
    const oy = y + dy > size ? -size : y + dy < 0 ? size : 0;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + dx, y + dy);
    if (ox || oy) {
      ctx.moveTo(x + ox, y + oy);
      ctx.lineTo(x + dx + ox, y + dy + oy);
    }
    ctx.stroke();
  }
  return pulp;
}

function board() {
  const random = seededRandom();
  const count = 2400;
  const quads = [
    [0, 1],
    [1, 2],
    [5, 4],
    [6, 5],
    [7, 3],
  ];
  const vertices = new Float32Array(5 * (count + 2) * 8 * 6);
  const indices = new Uint32Array(5 * (count * quads.length + 2) * 6);
  const strands = new Float32Array(5 * (count + 1) * 3 * 2 * 6);
  let offsetV = 0,
    offsetI = 0,
    offsetS = 0;
  for (let layer = -2; layer <= 2; layer++) {
    const half = layer % 2 ? 0.009 : 0.014;
    // Build a closed cut edge and both sides; each vertex carries its layer ID.
    for (let i = 0; i <= count; i++) {
      const x = (i / count - 0.5) * 13.78;
      const base = offsetV / 6;
      const raised = (random() - 0.5) * 0.009;
      const torn = random() * 0.009;
      const thickness = half * (0.86 + random() * 0.27);
      for (const side of [-1, 1]) {
        vertices.set(
          [
            x,
            side * thickness + raised,
            torn,
            layer,
            side,
            0,
            x,
            side * half,
            -0.025,
            layer,
            side,
            0,
            x,
            side * half,
            -12,
            layer,
            side,
            0,
            x,
            side * thickness + raised,
            torn,
            layer,
            0,
            0,
          ],
          offsetV
        );
        offsetV += 24;
      }
      if (i < count) {
        for (const [a, b] of quads) {
          indices.set([base + a, base + b, base + b + 8, base + a, base + b + 8, base + a + 8], offsetI);
          offsetI += 6;
        }
      }
      if (random() < 0.52) {
        const side = random() > 0.5 ? 1 : -1;
        const length = 0.009 + 0.079 * random() ** 4;
        const offset = (random() - 0.5) * length * 1.6;
        const drift = (random() - 0.5) * length;
        const brightness = 0.27 + 0.67 * random();
        let point = [x, raised + half * 0.62 * side, torn + 0.002, layer, 0, brightness];
        for (let step = 1; step <= 3; step++) {
          const u = step / 3;
          const end = [
            x + offset * u + drift * u * u,
            raised + side * (half * 0.62 + length * (u - 0.43 * u * u)),
            torn + 0.002 + u * length * 0.55,
            layer,
            0,
            brightness * (1 - 0.85 * u),
          ];
          strands.set(point, offsetS);
          strands.set(end, offsetS + 6);
          offsetS += 12;
          point = end;
        }
      }
    }
    // Side cut faces keep the paper solid even in the opening three-quarter view.
    for (const x of [-6.89, 6.89]) {
      const a = offsetV / 6;
      vertices.set(
        [x, -half, 0, layer, 2, 0, x, -half, -12, layer, 2, 0, x, half, -12, layer, 2, 0, x, half, 0, layer, 2, 0],
        offsetV
      );
      offsetV += 24;
      indices.set(x > 0 ? [a, a + 1, a + 2, a, a + 2, a + 3] : [a, a + 2, a + 1, a, a + 3, a + 2], offsetI);
      offsetI += 6;
    }
  }
  return { vertices, indices, strands: strands.subarray(0, offsetS) };
}

const mix = (a, b, t) => a + (b - a) * t;
function smooth(a, b, t) {
  const v = Math.min(1, Math.max(0, (t - a) / (b - a)));
  return v * v * (3 - 2 * v);
}

function shot(p, aspect) {
  const gather = smooth(0.14, 0.61, p);
  const close = smooth(0.4, 0.84, p);
  const dive = smooth(0.68, 0.975, p);
  const mobile = 1 - smooth(0.63, 1.55, aspect);
  const gap = mix(0.98, 0.403, gather);
  const yaw = mix(0.59, -0.23, smooth(-0.06, 0.72, p)) * (1 - close);
  const pitch = mix(0.176, 0.048, gather) * (1 - close);
  const roll = mix(-0.102, 0.084, smooth(0.0, 0.58, p)) * (1 - close);
  const cy = Math.cos(yaw),
    sy = Math.sin(yaw);
  const cx = Math.cos(pitch),
    sx = Math.sin(pitch);
  const cr = Math.cos(roll),
    sr = Math.sin(roll);
  const camera = [
    cy * cr - sy * sx * sr,
    cx * sr,
    -sy * cr - cy * sx * sr,
    -cy * sr - sy * sx * cr,
    cx * cr,
    sy * sr - cy * sx * cr,
    -sy * cx,
    -sx,
    -cy * cx,
  ];
  const lens = mix(2.82, 1.53, smooth(0.33, 0.91, p));
  const framing = 9.7 * (1 + 0.2 * mobile) * (1 - 0.28 * smooth(0, 0.52, p));
  const distance = framing * lens * 0.5 * (1 - smooth(0.31, 0.9, p));
  const targetX = 1.87 * Math.sin((p + 0.25) * 6.283) * (1 - close) * (1 - smooth(0.08, 0.37, p) * 0.7);
  const targetY = mix(framing * 0.122, 0.326, smooth(0.37, 0.81, p));
  const eye = [targetX + distance * sy * cx, targetY + distance * sx, distance * cy * cx - 3.15 * dive ** 3];
  return { camera, eye, gap, focus: Math.max(distance, 0.65), lens: [lens / aspect, lens] };
}

function compile(gl, vs, fs) {
  const program = gl.createProgram();
  for (const [type, src] of [
    [gl.VERTEX_SHADER, vs],
    [gl.FRAGMENT_SHADER, fs],
  ]) {
    const shader = gl.createShader(type);
    gl.shaderSource(shader, src);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
      const log = gl.getShaderInfoLog(shader);
      gl.deleteShader(shader);
      gl.deleteProgram(program);
      throw new Error(log);
    }
    gl.attachShader(program, shader);
    gl.deleteShader(shader);
  }
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    const log = gl.getProgramInfoLog(program);
    gl.deleteProgram(program);
    throw new Error(log);
  }
  return program;
}

function allocate(canvas, gl) {
  const surface = compile(gl, surfaceVertex, surfaceFragment);
  const dust = compile(gl, dustVertex, dustFragment);
  const post = compile(gl, postVertex, postFragment);
  const uniforms = (program, names) =>
    Object.fromEntries(names.map((n) => [n, gl.getUniformLocation(program, n)]));
  const location = uniforms(surface, ['eye', 'camera', 'lens', 'gap', 'focus', 'progress']);
  const motes = uniforms(dust, ['eye', 'camera', 'lens', 'pixels', 'progress']);
  const progress = gl.getUniformLocation(post, 'progress');

  const buffers = [],
    vaos = [];
  function upload(target, array) {
    const buffer = gl.createBuffer();
    buffers.push(buffer);
    gl.bindBuffer(target, buffer);
    gl.bufferData(target, array, gl.STATIC_DRAW);
  }
  function geometry(vertices, indices) {
    const vao = gl.createVertexArray();
    vaos.push(vao);
    gl.bindVertexArray(vao);
    upload(gl.ARRAY_BUFFER, vertices);
    for (let i = 0; i < 2; i++) {
      gl.enableVertexAttribArray(i);
      gl.vertexAttribPointer(i, 3, gl.FLOAT, false, 24, i * 12);
    }
    if (indices) upload(gl.ELEMENT_ARRAY_BUFFER, indices);
    gl.bindVertexArray(null);
    return vao;
  }
  const mesh = board();
  const paper = geometry(mesh.vertices, mesh.indices);
  const fibres = geometry(mesh.strands);
  const triangleCount = mesh.indices.length;
  const fibreCount = mesh.strands.length / 6;

  const texture = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, texture);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, paperTexture());
  gl.generateMipmap(gl.TEXTURE_2D);

  const buffer = gl.createFramebuffer();
  const color = gl.createTexture();
  const depth = gl.createRenderbuffer();
  gl.bindTexture(gl.TEXTURE_2D, color);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
  gl.bindFramebuffer(gl.FRAMEBUFFER, buffer);
  gl.bindRenderbuffer(gl.RENDERBUFFER, depth);
  gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, color, 0);
  gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, depth);

  let width = 0,
    height = 0,
    previous = -1;
  function render(p) {
    const w = canvas.clientWidth,
      h = canvas.clientHeight;
    if (!w || !h) return;
    const ratio = Math.min(window.devicePixelRatio || 1, 2, Math.sqrt(2000000 / (w * h)));
    const newWidth = Math.round(w * ratio),
      newHeight = Math.round(h * ratio);
    if (newWidth !== width || newHeight !== height) {
      canvas.width = width = newWidth;
      canvas.height = height = newHeight;
      gl.bindTexture(gl.TEXTURE_2D, color);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, width, height, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
      gl.bindRenderbuffer(gl.RENDERBUFFER, depth);
      gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT24, width, height);
      gl.bindFramebuffer(gl.FRAMEBUFFER, buffer);
      if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE) {
        throw new Error('Unable to allocate WebGL frame buffer');
      }
      gl.viewport(0, 0, width, height);
    } else if (previous === p) return;
    previous = p;
    const s = shot(p, width / height);
    gl.bindFramebuffer(gl.FRAMEBUFFER, buffer);
    gl.enable(gl.DEPTH_TEST);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.useProgram(surface);
    gl.uniformMatrix3fv(location.camera, false, s.camera);
    gl.uniform3fv(location.eye, s.eye);
    gl.uniform2fv(location.lens, s.lens);
    gl.uniform1f(location.gap, s.gap);
    gl.uniform1f(location.focus, s.focus);
    gl.uniform1f(location.progress, p);
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.bindVertexArray(paper);
    gl.enable(gl.CULL_FACE);
    gl.drawElements(gl.TRIANGLES, triangleCount, gl.UNSIGNED_INT, 0);
    gl.disable(gl.CULL_FACE);
    gl.bindVertexArray(fibres);
    gl.enable(gl.BLEND);
    gl.blendFuncSeparate(gl.ONE, gl.ONE_MINUS_SRC_COLOR, gl.ZERO, gl.ONE);
    gl.drawArrays(gl.LINES, 0, fibreCount);
    gl.bindVertexArray(null);
    gl.useProgram(dust);
    gl.uniformMatrix3fv(motes.camera, false, s.camera);
    gl.uniform3fv(motes.eye, s.eye);
    gl.uniform2fv(motes.lens, s.lens);
    gl.uniform1f(motes.progress, p);
    gl.uniform1f(motes.pixels, height);
    gl.drawArrays(gl.POINTS, 0, 2420);
    gl.disable(gl.BLEND);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.disable(gl.DEPTH_TEST);
    gl.useProgram(post);
    gl.uniform1f(progress, p);
    gl.bindTexture(gl.TEXTURE_2D, color);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }
  function dispose() {
    for (const vao of vaos) gl.deleteVertexArray(vao);
    for (const b of buffers) gl.deleteBuffer(b);
    gl.deleteFramebuffer(buffer);
    gl.deleteRenderbuffer(depth);
    gl.deleteTexture(texture);
    gl.deleteTexture(color);
    gl.deleteProgram(surface);
    gl.deleteProgram(dust);
    gl.deleteProgram(post);
  }
  return { render, dispose };
}

export function createFlutes(canvas) {
  const gl = canvas.getContext('webgl2', {
    alpha: false,
    antialias: false,
    depth: false,
    powerPreference: 'low-power',
  });
  if (!gl) throw new Error('WebGL 2 unavailable');
  const visible = canvas.style.visibility;
  let renderer = allocate(canvas, gl);
  let progress = 0;
  function render(p) {
    progress = Math.max(0, Math.min(1, p));
    if (!gl.isContextLost()) renderer?.render(progress);
  }
  function onLoss(event) {
    event.preventDefault();
    canvas.style.visibility = 'hidden';
    renderer = null;
  }
  function onRestore() {
    try {
      renderer = allocate(canvas, gl);
      render(progress);
      canvas.style.visibility = visible;
    } catch {
      // Keep the static poster visible if the device is still low on memory.
      renderer?.dispose();
      renderer = null;
    }
  }
  canvas.addEventListener('webglcontextlost', onLoss);
  canvas.addEventListener('webglcontextrestored', onRestore);
  function dispose() {
    canvas.removeEventListener('webglcontextlost', onLoss);
    canvas.removeEventListener('webglcontextrestored', onRestore);
    canvas.style.visibility = visible;
    renderer?.dispose();
    renderer = null;
  }
  return { render, dispose };
}
