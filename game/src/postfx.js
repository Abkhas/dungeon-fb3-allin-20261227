// The post-pass: the depth scene is uploaded as a texture and run through a WebGL fragment shader —
// vignette, barrel warp, chromatic fringe, bloom, film grain and an ember bloom that brightens as
// the Bellwarden ages. If WebGL is missing, the scene canvas is shown directly instead.

const VERT = `
attribute vec2 aPos;
varying vec2 vUv;
void main() {
  vUv = aPos * 0.5 + 0.5;
  gl_Position = vec4(aPos, 0.0, 1.0);
}`;

const FRAG = `
precision mediump float;
varying vec2 vUv;
uniform sampler2D uScene;
uniform sampler2D uBloom;
uniform vec2 uRes;
uniform float uTime;
uniform float uAge;
uniform float uToll;
uniform float uFreeze;
uniform float uDark;
uniform float uHurt;
uniform float uZoom;

float hash(vec2 p) {
  return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
}

vec3 aces(vec3 x) {
  return clamp((x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14), 0.0, 1.0);
}

void main() {
  vec2 uv = vUv;
  // Barrel warp around the centre.
  vec2 c = uv - 0.5;
  float r2 = dot(c, c);
  uv = 0.5 + c * (1.0 + 0.055 * r2);
  // A slow breath of the lens while a toll holds.
  uv += c * uToll * 0.004 * sin(uTime * 18.0);

  vec2 fringe = c * (0.0016 + uHurt * 0.004 + uFreeze * 0.0022);
  float r = texture2D(uScene, uv + fringe).r;
  float g = texture2D(uScene, uv).g;
  float b = texture2D(uScene, uv - fringe).b;
  vec3 col = vec3(r, g, b);

  // Bloom, half-resolution and blurred in the JS pass.
  vec3 bl = texture2D(uBloom, uv).rgb;
  col += bl * (0.42 + uToll * 0.3);

  // Verdigris-to-ember grade as the body ages.
  vec3 warm = vec3(1.05, 0.97, 0.86);
  vec3 old = vec3(1.14, 0.86, 0.66);
  col *= mix(warm, old, uAge);

  // The dark the camera stands in.
  float vig = smoothstep(0.95, 0.25, length(c) * 1.15);
  col *= mix(0.28, 1.0, vig) * (1.0 - uDark * 0.28);

  // Toll flash: a cold wave from the centre.
  float wave = exp(-pow((length(c) - fract(uTime * 0.9)) * 9.0, 2.0));
  col += vec3(0.2, 0.4, 0.37) * uToll * wave * 0.16;
  col += vec3(0.35, 0.6, 0.55) * uFreeze * 0.03;

  // Hurt: red bleed from the edges.
  col = mix(col, vec3(col.r * 1.25, col.g * 0.55, col.b * 0.5), uHurt * smoothstep(0.18, 0.62, length(c)));

  // Grain and a faint scan.
  float grain = hash(uv * uRes + uTime * 37.0) - 0.5;
  col += grain * 0.035;
  col *= 1.0 - 0.03 * sin(uv.y * uRes.y * 1.6);

  col = aces(col * 1.32);
  col = pow(col, vec3(1.08));
  gl_FragColor = vec4(col, 1.0);
}`;

const BLUR = `
precision mediump float;
varying vec2 vUv;
uniform sampler2D uTex;
uniform vec2 uDir;
void main() {
  vec3 sum = vec3(0.0);
  sum += texture2D(uTex, vUv - uDir * 4.0).rgb * 0.05;
  sum += texture2D(uTex, vUv - uDir * 3.0).rgb * 0.09;
  sum += texture2D(uTex, vUv - uDir * 2.0).rgb * 0.12;
  sum += texture2D(uTex, vUv - uDir).rgb * 0.15;
  sum += texture2D(uTex, vUv).rgb * 0.18;
  sum += texture2D(uTex, vUv + uDir).rgb * 0.15;
  sum += texture2D(uTex, vUv + uDir * 2.0).rgb * 0.12;
  sum += texture2D(uTex, vUv + uDir * 3.0).rgb * 0.09;
  sum += texture2D(uTex, vUv + uDir * 4.0).rgb * 0.05;
  // Keep only what is brighter than the bright pass; the rest of the frame does not bloom.
  float luma = dot(sum, vec3(0.2126, 0.7152, 0.0722));
  sum *= smoothstep(0.52, 0.9, luma);
  gl_FragColor = vec4(sum, 1.0);
}`;

function compile(gl, type, src) {
  const sh = gl.createShader(type);
  gl.shaderSource(sh, src);
  gl.compileShader(sh);
  if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
    const log = gl.getShaderInfoLog(sh);
    gl.deleteShader(sh);
    throw new Error(log ?? 'shader compile failed');
  }
  return sh;
}

function program(gl, frag) {
  const p = gl.createProgram();
  gl.attachShader(p, compile(gl, gl.VERTEX_SHADER, VERT));
  gl.attachShader(p, compile(gl, gl.FRAGMENT_SHADER, frag));
  gl.bindAttribLocation(p, 0, 'aPos');
  gl.linkProgram(p);
  if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p) ?? 'link failed');
  return p;
}

function texture(gl, w, h) {
  const tex = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, tex);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
  return tex;
}

function framebuffer(gl, tex) {
  const fb = gl.createFramebuffer();
  gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
  gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
  return fb;
}

export function createPost(canvas) {
  let gl = null;
  try {
    gl = canvas.getContext('webgl', { alpha: false, antialias: false, premultipliedAlpha: false, preserveDrawingBuffer: true });
  } catch {
    gl = null;
  }
  if (!gl) return null;

  const post = program(gl, FRAG);
  const blurProg = program(gl, BLUR);
  const quad = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, quad);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);

  const u = {};
  for (const name of ['uScene', 'uBloom', 'uRes', 'uTime', 'uAge', 'uToll', 'uFreeze', 'uDark', 'uHurt', 'uZoom']) {
    u[name] = gl.getUniformLocation(post, name);
  }
  u.blurTex = gl.getUniformLocation(blurProg, 'uTex');
  u.blurDir = gl.getUniformLocation(blurProg, 'uDir');

  let w = 0;
  let h = 0;
  let bw = 0;
  let bh = 0;
  let sceneTex = null;
  let brightTex = null;
  let blurTex = null;
  let brightFb = null;
  let blurFb = null;

  function resize(width, height) {
    if (width === w && height === h) return;
    w = width;
    h = height;
    canvas.width = w;
    canvas.height = h;
    bw = Math.max(1, w >> 1);
    bh = Math.max(1, h >> 1);
    if (sceneTex) gl.deleteTexture(sceneTex);
    if (brightTex) gl.deleteTexture(brightTex);
    if (blurTex) gl.deleteTexture(blurTex);
    sceneTex = texture(gl, w, h);
    brightTex = texture(gl, bw, bh);
    blurTex = texture(gl, bw, bh);
    brightFb = framebuffer(gl, brightTex);
    blurFb = framebuffer(gl, blurTex);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  }

  function bindTex(unit, tex, loc) {
    gl.activeTexture(gl.TEXTURE0 + unit);
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.uniform1i(loc, unit);
  }

  function render(source, fx) {
    if (source.width !== w || source.height !== h) resize(source.width, source.height);
    gl.viewport(0, 0, w, h);

    // Scene texture: flip so the canvas top row reads as the top of the screen.
    gl.bindTexture(gl.TEXTURE_2D, sceneTex);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, source);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);

    // Bright pass: the same scene, dimmed by a cheap threshold in the shader blend.
    gl.bindFramebuffer(gl.FRAMEBUFFER, brightFb);
    gl.viewport(0, 0, bw, bh);
    gl.useProgram(blurProg);
    bindTex(0, sceneTex, u.blurTex);
    gl.uniform2f(u.blurDir, 0.0, 0.0);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);

    // Horizontal and vertical blur of the bright pass.
    gl.bindFramebuffer(gl.FRAMEBUFFER, blurFb);
    gl.uniform2f(u.blurDir, 1.5 / bw, 0.0);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    gl.bindFramebuffer(gl.FRAMEBUFFER, brightFb);
    bindTex(0, blurTex, u.blurTex);
    gl.uniform2f(u.blurDir, 0.0, 1.5 / bh);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);

    // Composite.
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, w, h);
    gl.useProgram(post);
    bindTex(0, sceneTex, u.uScene);
    bindTex(1, brightTex, u.uBloom);
    gl.uniform2f(u.uRes, w, h);
    gl.uniform1f(u.uTime, fx.time);
    gl.uniform1f(u.uAge, fx.age);
    gl.uniform1f(u.uToll, fx.toll);
    gl.uniform1f(u.uFreeze, fx.freeze);
    gl.uniform1f(u.uDark, fx.dark);
    gl.uniform1f(u.uHurt, fx.hurt);
    gl.uniform1f(u.uZoom, fx.zoom);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  }

  return { gl, render, resize };
}
