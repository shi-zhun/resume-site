// 液态光影背景：零依赖 WebGL 片段着色器（paper-design/shaders 同类思路的原生实现）
// 域扭曲 FBM 噪声生成缓慢流动的光晕，鼠标位置作为引力源轻轻牵引光流；克制、低对比，避免廉价渐变感。
// 离屏自动暂停、DPR 上限、WebGL 不可用时直接隐藏（由 CSS 渐变兜底）、reduced-motion 时只渲染一帧静止画面。

const VERT = `
attribute vec2 a_pos;
varying vec2 v_uv;
void main() {
  v_uv = a_pos * 0.5 + 0.5;
  gl_Position = vec4(a_pos, 0.0, 1.0);
}
`;

const FRAG = `
precision highp float;
varying vec2 v_uv;
uniform vec2 u_res;
uniform float u_time;
uniform vec2 u_mouse;
uniform float u_gain;

float hash(vec2 p) {
  return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
}
float noise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x),
    mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x),
    u.y
  );
}
float fbm(vec2 p) {
  float v = 0.0;
  float a = 0.5;
  for (int i = 0; i < 5; i++) {
    v += a * noise(p);
    p = p * 2.03 + vec2(11.3, 7.7);
    a *= 0.55;
  }
  return v;
}

void main() {
  vec2 uv = v_uv;
  uv.x *= u_res.x / u_res.y;
  vec2 m = u_mouse;
  m.x *= u_res.x / u_res.y;

  float t = u_time * 0.045;
  vec2 p = uv * vec2(2.6, 1.9);

  // 域扭曲：用两层噪声互相牵引，形成液体般的流动
  vec2 q = vec2(
    fbm(p + vec2(t * 0.7, -t * 0.4)),
    fbm(p + vec2(5.2, 1.3) - vec2(t * 0.5, t * 0.3))
  );
  vec2 r = vec2(
    fbm(p + 1.9 * q + vec2(1.7 + t * 0.6, 9.2 - t * 0.4) + (m - vec2(u_res.x / u_res.y * 0.5, 0.5)) * 0.22),
    fbm(p + 1.9 * q + vec2(8.3 - t * 0.5, 2.8 + t * 0.4))
  );
  float f = fbm(p + 2.2 * r);

  // 深邃近黑底色，蓝与紫只在高光处微微透出
  vec3 col = mix(vec3(0.012, 0.012, 0.026), vec3(0.035, 0.045, 0.105), smoothstep(0.0, 0.9, f));
  col += vec3(0.10, 0.24, 0.62) * pow(max(f - 0.42, 0.0), 2.2) * 1.35;   // 主蓝光
  col += vec3(0.34, 0.20, 0.58) * pow(max(q.x - 0.48, 0.0), 3.0) * 0.55;  // 紫色边缘晕
  col += vec3(0.05, 0.30, 0.34) * pow(max(r.y - 0.55, 0.0), 3.0) * 0.34;  // 青色点缀

  // 鼠标引力辉光：光标附近的光流被轻轻吸亮
  float d = distance(uv, m);
  col += vec3(0.16, 0.28, 0.58) * exp(-d * 4.5) * 0.30;

  // 暗角收边，让画面沉下去
  float vig = smoothstep(1.25, 0.35, distance(v_uv, vec2(0.5, 0.42)));
  col *= mix(0.55, 1.0, vig);

  col *= u_gain;
  // 抖动消色带
  col += (hash(gl_FragCoord.xy) - 0.5) / 255.0;
  gl_FragColor = vec4(col, 1.0);
}
`;

function createFluid(canvas) {
  const gl = canvas.getContext('webgl', { antialias: false, alpha: false, powerPreference: 'low-power' });
  if (!gl) {
    canvas.style.display = 'none';
    return null;
  }

  function compile(type, src) {
    const sh = gl.createShader(type);
    gl.shaderSource(sh, src);
    gl.compileShader(sh);
    if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
      gl.deleteShader(sh);
      return null;
    }
    return sh;
  }

  const vs = compile(gl.VERTEX_SHADER, VERT);
  const fs = compile(gl.FRAGMENT_SHADER, FRAG);
  if (!vs || !fs) {
    canvas.style.display = 'none';
    return null;
  }

  const prog = gl.createProgram();
  gl.attachShader(prog, vs);
  gl.attachShader(prog, fs);
  gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
    canvas.style.display = 'none';
    return null;
  }
  gl.useProgram(prog);

  const buf = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buf);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const loc = gl.getAttribLocation(prog, 'a_pos');
  gl.enableVertexAttribArray(loc);
  gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);

  const uRes = gl.getUniformLocation(prog, 'u_res');
  const uTime = gl.getUniformLocation(prog, 'u_time');
  const uMouse = gl.getUniformLocation(prog, 'u_mouse');
  const uGain = gl.getUniformLocation(prog, 'u_gain');
  gl.uniform1f(uGain, parseFloat(canvas.dataset.gain || '1'));

  let mouse = [0.5, 0.55];
  let mouseTarget = [0.5, 0.55];
  let running = false;
  let raf = 0;
  const start = performance.now();

  function resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    const w = Math.max(1, Math.round(canvas.clientWidth * dpr));
    const h = Math.max(1, Math.round(canvas.clientHeight * dpr));
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
      gl.viewport(0, 0, w, h);
    }
  }

  function frame(now) {
    if (!running) return;
    resize();
    // 鼠标平滑跟随（弹簧式 lerp）
    mouse[0] += (mouseTarget[0] - mouse[0]) * 0.06;
    mouse[1] += (mouseTarget[1] - mouse[1]) * 0.06;
    gl.uniform2f(uRes, canvas.width, canvas.height);
    gl.uniform1f(uTime, (now - start) / 1000);
    gl.uniform2f(uMouse, mouse[0], mouse[1]);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    raf = requestAnimationFrame(frame);
  }

  return {
    play() {
      if (running) return;
      running = true;
      raf = requestAnimationFrame(frame);
    },
    pause() {
      running = false;
      cancelAnimationFrame(raf);
    },
    setMouse(nx, ny) {
      mouseTarget = [nx, ny];
    },
    renderStatic() {
      resize();
      gl.uniform2f(uRes, canvas.width, canvas.height);
      gl.uniform1f(uTime, 14.0);
      gl.uniform2f(uMouse, 0.5, 0.55);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    },
  };
}

export function initFluidCanvases() {
  const canvases = [...document.querySelectorAll('canvas[data-fluid]')];
  if (!canvases.length) return;
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const instances = canvases.map((c) => ({ canvas: c, api: createFluid(c) })).filter((i) => i.api);

  if (reduced) {
    instances.forEach((i) => i.api.renderStatic());
    return;
  }

  // 鼠标在画布所属章节内移动时更新引力源
  instances.forEach(({ canvas, api }) => {
    const host = canvas.parentElement;
    if (!host) return;
    host.addEventListener('pointermove', (e) => {
      const r = canvas.getBoundingClientRect();
      if (r.height === 0) return;
      api.setMouse(
        Math.min(1, Math.max(0, (e.clientX - r.left) / r.width)),
        1 - Math.min(1, Math.max(0, (e.clientY - r.top) / r.height)),
      );
    }, { passive: true });
  });

  // 离屏暂停
  if ('IntersectionObserver' in window) {
    const io = new IntersectionObserver(
      (entries) => entries.forEach((en) => {
        const hit = instances.find((i) => i.canvas === en.target);
        if (!hit) return;
        if (en.isIntersecting) hit.api.play();
        else hit.api.pause();
      }),
      { threshold: 0.02 },
    );
    instances.forEach((i) => io.observe(i.canvas));
  } else {
    instances.forEach((i) => i.api.play());
  }

  // 切到后台标签页时暂停
  document.addEventListener('visibilitychange', () => {
    instances.forEach((i) => (document.hidden ? i.api.pause() : i.api.play()));
  });
}
