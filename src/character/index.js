import { LOOK_CONFIG, INTERACTION_CONFIG, CHARACTER_UI_CONFIG } from './config.js';
import { compilePoseMap, samplePose, frontSample } from './pose-map.js';
import { LookScrubber } from './scrubber.js';

const BUBBLE = CHARACTER_UI_CONFIG.bubble;

const clone = (value) => JSON.parse(JSON.stringify(value));
const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);
/** 角度圆环上 from → to 的最短有符号差（度） */
const angleDelta = (from, to) => {
  let d = (((to - from) % 360) + 360) % 360;
  if (d > 180) d -= 360;
  return d;
};

/**
 * 首页引导人物：
 *   greet 视频播完 → look 视频（待机循环 ↔ 指针追踪）。
 * 追踪逻辑拆成三层：
 *   config.js    用户配置（方向环关键帧 keys + 回正落点 rests）
 *   pose-map.js  纯函数：角度 → 目标帧、接缝判定、回正落点
 *   scrubber.js  播放头控制：待机 / 限速追踪 / 就近回正 / 跨接缝中转
 * 本文件只负责 DOM、状态机、事件与生命周期。
 */
export function initCharacter() {
  const dock = document.getElementById('character-dock');
  const stage = document.getElementById('character-stage');
  const bubbleEl = document.getElementById('character-bubble');
  const maskEl = stage?.querySelector('.character-mask') || stage;
  if (!dock || !stage || !maskEl || !bubbleEl) return;

  // 素材不写进 HTML：脚本以二进制取回 public/character/*.bin，再生成 Blob URL 播放
  // （页面源码与静态资源里都没有 <video> / .mp4 地址，下载器与扫描器不会把它识别为视频）
  const makeVideo = ({ id, label }) => {
    const v = document.createElement('video');
    v.id = id;
    v.className = 'character-video';
    v.muted = true;
    v.defaultMuted = true;
    v.setAttribute('muted', '');
    v.playsInline = true;
    v.setAttribute('playsinline', '');
    v.disablePictureInPicture = true;
    v.preload = 'none';
    if (label) v.setAttribute('aria-label', label);
    else v.setAttribute('aria-hidden', 'true');
    return v;
  };
  const greet = makeVideo({ id: 'character-video', label: '卡通人物向你招手，并指向左侧的简历内容' });
  const look = makeVideo({ id: 'character-video-look' });
  maskEl.append(greet, look);

  const fine = window.matchMedia('(hover: hover) and (pointer: fine)').matches;
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const DEBUG = new URLSearchParams(location.search).has('debug');

  const initialLook = clone(LOOK_CONFIG);
  const initialInteraction = { ...INTERACTION_CONFIG };
  let lookConfig = clone(LOOK_CONFIG);
  let interaction = { ...INTERACTION_CONFIG };
  const mediaDuration = () => (Number.isFinite(look.duration) && look.duration > 0 ? look.duration : null);
  let map = compilePoseMap(lookConfig, mediaDuration());
  const scrubber = new LookScrubber(look, map);

  // 跨接缝硬切时，用画布保留旧帧并淡出，避免两张不同正面帧硬切造成的「闪一下」
  let xfadeCanvas = null;
  let xfadeTimer = 0;
  function fadeLookFrame() {
    const fade = +interaction.seamFade || 0;
    if (!(fade > 0) || !look.videoWidth) return;
    if (!xfadeCanvas) {
      xfadeCanvas = document.createElement('canvas');
      xfadeCanvas.className = 'character-xfade';
      xfadeCanvas.setAttribute('aria-hidden', 'true');
      maskEl.appendChild(xfadeCanvas);
    }
    xfadeCanvas.width = look.videoWidth;
    xfadeCanvas.height = look.videoHeight;
    try {
      xfadeCanvas.getContext('2d').drawImage(look, 0, 0, xfadeCanvas.width, xfadeCanvas.height);
    } catch {
      return;
    }
    clearTimeout(xfadeTimer);
    xfadeCanvas.style.transition = 'none';
    xfadeCanvas.style.opacity = '1';
    xfadeCanvas.style.display = 'block';
    void xfadeCanvas.offsetWidth;
    const ms = Math.round(fade * 1000);
    xfadeCanvas.style.transition = `opacity ${ms}ms linear`;
    xfadeCanvas.style.opacity = '0';
    xfadeTimer = setTimeout(() => {
      xfadeCanvas.style.display = 'none';
    }, ms + 80);
  }
  scrubber.onJump = fadeLookFrame;

  const app = { mode: 'greet', lookReady: false, lookWanted: false, visible: true };
  let raf = 0;
  let last = 0;
  const pointer = { dx: 0, dy: 0, nx: 0, ny: 0, at: -1e9, cx: 0, cy: 0, left: false };
  let trackAngle = null; // 阻尼后的追踪角度（interaction.smooth 秒时间常数）
  // 离屏冻结：离开首屏时不做回正/追踪；回到首屏后若指针没动就保持离开时的画面
  let frozenOnReturn = false;
  // 指针进入中心死区的起始时间（-1 = 不在死区）；短暂穿过不回正，停留够久才回正面
  let deadSince = -1;

  const setBubble = (text) => {
    if (bubbleEl && bubbleEl.textContent !== text) bubbleEl.textContent = text;
  };

  function applyGreetRate() {
    const rate = clamp(interaction.greetRate || 1, 0.25, 4);
    if (greet.playbackRate !== rate) greet.playbackRate = rate;
  }

  function refreshMap() {
    map = compilePoseMap(lookConfig, mediaDuration());
    scrubber.setMap(map);
  }

  function pointerAngle() {
    return ((Math.atan2(-pointer.dy, pointer.dx) * 180) / Math.PI + 360) % 360;
  }

  function computeTarget(deg = pointerAngle()) {
    const x = pointer.nx * interaction.reach;
    const y = pointer.ny * interaction.reach;
    if (Math.hypot(x, y) < interaction.dead) return frontSample(map);
    return samplePose(map, deg);
  }

  // ---------- 两层视频的交叉切换（greet / look） ----------
  let holdTimer = 0;
  function showLayer(next, prev) {
    clearTimeout(holdTimer);
    if (prev && prev !== next) {
      if (prev.classList.contains('is-active')) prev.classList.add('is-held');
      prev.classList.remove('is-active');
    }
    next.classList.remove('is-held');
    next.classList.add('is-active');
    if (prev && prev !== next) {
      holdTimer = setTimeout(() => prev.classList.remove('is-held'), 400);
    }
  }

  // ---------- 素材加载：*.bin 二进制取回后转 Blob URL（不暴露 mp4 地址） ----------
  const MEDIA_FILES = { greet: 'character/greet.bin', look: 'character/look.bin' };
  const mediaUrls = new Map();
  async function attachMedia(video, key) {
    if (mediaUrls.has(key)) {
      video.src = mediaUrls.get(key);
      return;
    }
    const res = await fetch(MEDIA_FILES[key]);
    if (!res.ok) throw new Error(`character ${key} HTTP ${res.status}`);
    const url = URL.createObjectURL(new Blob([await res.arrayBuffer()], { type: 'video/mp4' }));
    mediaUrls.set(key, url);
    video.preload = 'auto';
    video.src = url;
    video.load();
  }

  let greetReady = false;
  function loadGreet() {
    if (greet.dataset.loaded === '1') return;
    greet.dataset.loaded = '1';
    attachMedia(greet, 'greet').catch(() => {
      greet.dataset.failed = '1'; // 取回失败保留 poster 静帧
    });
  }

  // 首屏加载层撤掉（html.page-ready / page:ready 事件）后再开始招呼，避免动画在加载层后面空放
  const startGreetWhenRevealed = () => {
    if (document.documentElement.classList.contains('page-ready')) startGreet();
    else document.addEventListener('page:ready', startGreet, { once: true });
  };

  greet.addEventListener('loadeddata', () => {
    if (greetReady) return;
    greetReady = true;
    startGreetWhenRevealed();
  });

  // ---------- look 素材按需加载（招呼开始后再取） ----------
  function loadLook() {
    if (app.lookReady || look.dataset.loaded === '1') return;
    look.dataset.loaded = '1';
    attachMedia(look, 'look').catch(() => {
      look.dataset.failed = '1';
    });
  }

  look.addEventListener('loadedmetadata', () => {
    refreshMap();
  });

  look.addEventListener('loadeddata', () => {
    refreshMap();
    app.lookReady = true;
    try {
      look.currentTime = map.front;
    } catch {
      /* noop */
    }
    if (app.lookWanted) enterLook();
  });

  // ---------- 招呼阶段 ----------
  function startGreet() {
    app.mode = 'greet';
    stage.dataset.mode = 'greet';
    frozenOnReturn = false;
    deadSince = -1;
    scrubber.pause();
    cancelAnimationFrame(raf);
    raf = 0;
    trackAngle = null;
    showLayer(greet, look);
    try {
      greet.currentTime = 0;
    } catch {
      /* noop */
    }
    setBubble(BUBBLE.hello);
    applyGreetRate();
    const p = greet.play();
    if (p && typeof p.catch === 'function') p.catch(() => {});
    setTimeout(loadLook, 500);
  }

  greet.addEventListener('timeupdate', () => {
    if (app.mode !== 'greet') return;
    setBubble(greet.currentTime < BUBBLE.pointAt ? BUBBLE.hello : BUBBLE.point);
  });

  greet.addEventListener('ended', () => {
    app.lookWanted = true;
    if (app.lookReady) enterLook();
    else loadLook();
  });

  // ---------- 眼神追踪阶段 ----------
  function enterLook() {
    if (app.mode === 'look') return;
    app.mode = 'look';
    stage.dataset.mode = 'look';
    showLayer(look, greet);
    setBubble(BUBBLE.track);
    scrubber.enterIdle();
    trackAngle = null;
    frozenOnReturn = false;
    deadSince = -1;
    last = performance.now();
    if (!raf) raf = requestAnimationFrame(tick);
  }

  function tick(now) {
    raf = requestAnimationFrame(tick);
    if (app.mode !== 'look' || !app.visible || document.hidden) {
      last = now;
      trackAngle = null;
      return;
    }
    const dt = Math.min(Math.max((now - last) / 1000, 0), 0.12) || 0.016;
    last = now;
    const active = !pointer.left && fine && now - pointer.at < interaction.idleDelay;
    if (pointer.left && scrubber.phase !== 'idle') {
      // 指针离开页面：保持在当前方向画面，不继续追踪、也不回正；指针回来移动后继续
      trackAngle = null;
      deadSince = -1;
      return;
    }
    if (frozenOnReturn) {
      // 回到首屏后指针还没动：保持离开时的画面，不回正、不追踪、不续播待机
      if (!active) return;
      frozenOnReturn = false;
    }
    let target = null;
    if (active) {
      const raw = pointerAngle();
      const tau = Math.max(+interaction.smooth || 0, 0);
      if (trackAngle == null || tau <= 0) trackAngle = raw;
      else {
        const k = 1 - Math.exp(-dt / tau);
        trackAngle = (((trackAngle + angleDelta(trackAngle, raw) * k) % 360) + 360) % 360;
      }
      target = computeTarget(trackAngle);
    } else {
      trackAngle = null;
    }
    // 死区缓冲：从下方直接划到上方会瞬间穿过头部中心死区，先冻结等判定，
    // 停留超过 deadHold 才真的回正面；快速穿过则继续按原方向平滑追踪
    if (active && target && target.rest) {
      if (deadSince < 0) deadSince = now;
      const dwell = Math.max(+interaction.deadHold || 0, 0);
      if (dwell > 0 && now - deadSince < dwell) {
        trackAngle = null;
        if (scrubber.phase === 'idle') scrubber.update(dt, null, false);
        return;
      }
    } else {
      deadSince = -1;
    }
    scrubber.update(dt, target, active);
  }

  // ---------- 指针与点击 ----------
  if (fine) {
    window.addEventListener(
      'pointermove',
      (e) => {
        if (app.mode !== 'look' || !app.visible) return;
        const r = stage.getBoundingClientRect();
        if (!r.width) return;
        const hx = r.left + r.width * 0.5;
        const hy = r.top + r.height * 0.19;
        const dx = e.clientX - hx;
        const dy = e.clientY - hy;
        const reachPx = Math.max(420, window.innerWidth * 0.44);
        pointer.left = false;
        pointer.dx = dx;
        pointer.dy = dy;
        pointer.cx = e.clientX;
        pointer.cy = e.clientY;
        pointer.nx = clamp(dx / reachPx, -1, 1);
        pointer.ny = clamp(dy / reachPx, -1, 1);
        pointer.at = performance.now();
      },
      { passive: true },
    );

    document.addEventListener('pointerleave', () => {
      // 指针移出页面/窗口：冻结当前追踪画面，不回正也不进待机；回来移动后恢复
      pointer.left = true;
    });
  }

  stage.addEventListener('click', () => {
    if (!greetReady) return;
    if (app.mode === 'look' || greet.paused || greet.ended) startGreet();
  });

  // ---------- 生命周期：离屏/切后台暂停，回来恢复 ----------
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          app.visible = entry.isIntersecting;
          if (entry.isIntersecting) {
            if (!reduced && app.mode === 'greet' && greet.paused && !greet.ended) {
              const p = greet.play();
              if (p && typeof p.catch === 'function') p.catch(() => {});
            }
          } else {
            // 脱离首屏：保持当前帧静默冻结（不追踪、不回正），回到首屏后按需恢复
            if (app.mode === 'look') {
              frozenOnReturn = scrubber.phase !== 'idle';
              scrubber.pause();
              trackAngle = null;
              pointer.at = -1e9; // 离屏后旧的指针活跃时间作废，回屏需要重新移动指针才恢复追踪
            }
            greet.pause();
            look.pause();
          }
        }
      },
      { threshold: 0.12 },
    ).observe(dock);
  }

  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      greet.pause();
      look.pause();
    } else if (!reduced && app.mode === 'greet' && greet.paused && !greet.ended) {
      applyGreetRate();
      const p = greet.play();
      if (p && typeof p.catch === 'function') p.catch(() => {});
    }
  });

  // ---------- 调试接口（?debug=1） ----------
  if (DEBUG) {
    window.__characterDebug = {
      get state() {
        const r = stage.getBoundingClientRect();
        const now = performance.now();
        const active = !pointer.left && fine && now - pointer.at < interaction.idleDelay;
        const target =
          app.mode === 'look' && active ? computeTarget(trackAngle ?? pointerAngle()) : null;
        return {
          mode: app.mode,
          phase: scrubber.phase,
          cur: scrubber.time,
          lookTime: look.currentTime,
          lookPaused: look.paused,
          playbackRate: look.playbackRate,
          fine,
          visible: app.visible,
          frozen: frozenOnReturn,
          active,
          pointer: { ...pointer },
          angle: pointerAngle(),
          trackAngle,
          stage: { x: r.left, y: r.top, w: r.width, h: r.height },
          head: { x: r.left + r.width * 0.5, y: r.top + r.height * 0.19 },
          reachPx: Math.max(420, window.innerWidth * 0.44),
          target,
          interaction: { ...interaction },
        };
      },
      get config() {
        return { look: clone(lookConfig), interaction: { ...interaction } };
      },
      get initial() {
        return { look: clone(initialLook), interaction: { ...initialInteraction } };
      },
      get map() {
        return map;
      },
      sample(deg) {
        return samplePose(map, deg);
      },
      update(patch) {
        if (patch?.interaction) {
          for (const k of Object.keys(interaction)) {
            if (Number.isFinite(+patch.interaction[k])) interaction[k] = +patch.interaction[k];
          }
          applyGreetRate();
        }
        if (patch?.look) {
          for (const k of ['front', 'baseRate', 'returnRate', 'epsilon', 'seamHold']) {
            if (Number.isFinite(+patch.look[k])) lookConfig[k] = +patch.look[k];
          }
          if (patch.look.idle) {
            for (const k of ['from', 'to', 'rate']) {
              if (Number.isFinite(+patch.look.idle[k])) lookConfig.idle[k] = +patch.look.idle[k];
            }
          }
          if (patch.look.ring) {
            for (const k of ['from', 'to']) {
              if (Number.isFinite(+patch.look.ring[k])) lookConfig.ring[k] = +patch.look.ring[k];
            }
          }
          if (Array.isArray(patch.look.keys)) {
            lookConfig.keys = patch.look.keys
              .filter((entry) => Array.isArray(entry) && entry.length >= 2)
              .map((entry) => {
                const out = [+entry[0], +entry[1]];
                if (entry.length >= 3 && entry[2] != null && entry[2] !== '') out.push(+entry[2]);
                return out;
              });
          }
          if (Array.isArray(patch.look.rests)) {
            lookConfig.rests = patch.look.rests.map((v) => +v).filter((v) => Number.isFinite(v));
          }
        }
        refreshMap();
      },
      reset() {
        lookConfig = clone(initialLook);
        interaction = { ...initialInteraction };
        applyGreetRate();
        refreshMap();
      },
    };
    import('./debug.js').catch(() => {});
  }

  if (reduced) {
    scrubber.pause();
    greet.pause();
    setBubble(BUBBLE.hello);
    return;
  }

  setBubble(BUBBLE.hello);
  loadGreet();
}
