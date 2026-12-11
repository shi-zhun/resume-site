// 简历站交互层：弹簧物理（磁吸 / 倾斜 / 光标氛围光）· 滚动叙事 · 数字计数 · 项目展示窗
// 全部动效遵循 prefers-reduced-motion：关闭时只保留内容与布局，不做任何位移。

import './style.css';
import { initFluidCanvases } from './shader.js';

const REDUCED = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const FINE_POINTER = window.matchMedia('(pointer: fine)').matches;
const CAN_ANIMATE = !REDUCED && FINE_POINTER;

// ---------- 液态光影背景 ----------
initFluidCanvases();

// ---------- 复制邮箱（Hero chip 与联系我区块各一个入口） ----------
async function copyText(text, btn) {
  const label = btn.querySelector('.btn-label') || btn;
  const original = label.textContent;
  try {
    await navigator.clipboard.writeText(text);
    label.textContent = '已复制 ✓';
  } catch {
    label.textContent = '复制失败：' + text;
  }
  setTimeout(() => { label.textContent = original; }, 1800);
}

const emailChip = document.getElementById('copy-email');
if (emailChip) {
  emailChip.addEventListener('click', () =>
    copyText(emailChip.dataset.email || emailChip.textContent.trim(), emailChip));
}
const emailBtn = document.getElementById('copy-email-2');
if (emailBtn) {
  emailBtn.addEventListener('click', () => {
    const p = emailBtn.closest('.contact-card')?.querySelector('.value');
    if (p) copyText(p.textContent.trim(), emailBtn);
  });
}

// ---------- 页脚年份 ----------
const yearEl = document.getElementById('year');
if (yearEl) yearEl.textContent = new Date().getFullYear();

// ---------- 通用弹簧：值追目标，带速度衰减（motion-primitives 的弹簧手感） ----------
function springLoop(update, isActive, onDone) {
  let raf = 0;
  let alive = true;
  function tick() {
    if (!alive) return;
    const done = update();
    if (done && !isActive()) {
      alive = false;
      onDone?.();
      return;
    }
    raf = requestAnimationFrame(tick);
  }
  raf = requestAnimationFrame(tick);
  return () => { alive = false; cancelAnimationFrame(raf); };
}

// ---------- 磁吸按钮：靠近时被光标轻轻吸住，离开弹性回位 ----------
if (CAN_ANIMATE) {
  document.querySelectorAll('.magnetic').forEach((el) => {
    const strength = parseFloat(el.dataset.magnetic || '0.32');
    const maxPull = 14;
    let tx = 0, ty = 0, x = 0, y = 0, vx = 0, vy = 0, hovering = false, stop = null;

    const start = () => {
      if (stop) return;
      stop = springLoop(() => {
        vx += (tx - x) * 0.16; vx *= 0.72; x += vx;
        vy += (ty - y) * 0.16; vy *= 0.72; y += vy;
        el.style.setProperty('--tx', `${x.toFixed(2)}px`);
        el.style.setProperty('--ty', `${y.toFixed(2)}px`);
        return Math.abs(tx - x) < 0.05 && Math.abs(ty - y) < 0.05 && Math.abs(vx) < 0.05 && Math.abs(vy) < 0.05;
      }, () => hovering, () => { stop = null; });
    };

    el.addEventListener('pointermove', (e) => {
      const r = el.getBoundingClientRect();
      const dx = e.clientX - (r.left + r.width / 2);
      const dy = e.clientY - (r.top + r.height / 2);
      tx = Math.max(-maxPull, Math.min(maxPull, dx * strength * 0.14));
      ty = Math.max(-maxPull, Math.min(maxPull, dy * strength * 0.14));
      hovering = true;
      start();
    });
    el.addEventListener('pointerleave', () => {
      tx = 0; ty = 0; hovering = false;
      start();
    });
  });
}

// ---------- 3D 倾斜卡片 + 聚光灯（弹簧回弹，离开后带轻微过冲停稳） ----------
if (CAN_ANIMATE) {
  document.querySelectorAll('.tilt').forEach((el) => {
    const maxDeg = parseFloat(el.dataset.tilt || '7');
    let trx = 0, try_ = 0, rx = 0, ry = 0, vrx = 0, vry = 0, hovering = false, stop = null;

    const start = () => {
      if (stop) return;
      stop = springLoop(() => {
        vrx += (trx - rx) * 0.11; vrx *= 0.80; rx += vrx;
        vry += (try_ - ry) * 0.11; vry *= 0.80; ry += vry;
        el.style.transform = `perspective(900px) rotateX(${rx.toFixed(3)}deg) rotateY(${ry.toFixed(3)}deg)`;
        return Math.abs(trx - rx) < 0.02 && Math.abs(try_ - ry) < 0.02 && Math.abs(vrx) < 0.02 && Math.abs(vry) < 0.02;
      }, () => hovering, () => { stop = null; el.style.transform = ''; });
    };

    el.addEventListener('pointermove', (e) => {
      const r = el.getBoundingClientRect();
      const px = (e.clientX - r.left) / r.width;
      const py = (e.clientY - r.top) / r.height;
      el.style.setProperty('--mx', `${(px * 100).toFixed(1)}%`);
      el.style.setProperty('--my', `${(py * 100).toFixed(1)}%`);
      try_ = (px - 0.5) * 2 * maxDeg;
      trx = (0.5 - py) * 2 * maxDeg;
      hovering = true;
      start();
    });
    el.addEventListener('pointerleave', () => {
      trx = 0; try_ = 0; hovering = false;
      start();
    });
  });
}

// 非倾斜卡片只跟聚光灯（不跑弹簧循环）
document.querySelectorAll('.spot-card:not(.tilt)').forEach((el) => {
  el.addEventListener('pointermove', (e) => {
    const r = el.getBoundingClientRect();
    el.style.setProperty('--mx', `${(((e.clientX - r.left) / r.width) * 100).toFixed(1)}%`);
    el.style.setProperty('--my', `${(((e.clientY - r.top) / r.height) * 100).toFixed(1)}%`);
  }, { passive: true });
});

// ---------- 光标氛围层：无形状光晕慢跟随 + 点击涟漪 + 上下文标签（原生光标保留） ----------
if (CAN_ANIMATE) {
  const glow = document.getElementById('cursor-glow');
  const tag = document.getElementById('cursor-tag');
  if (glow && tag) {
    document.body.classList.add('cursor-on');
    const tagText = tag.querySelector('span');
    let mx = innerWidth / 2, my = innerHeight / 2;
    let gx = mx, gy = my, tx = mx, ty = my;
    let visible = false;

    window.addEventListener('pointermove', (e) => {
      mx = e.clientX; my = e.clientY;
      if (!visible) {
        visible = true;
        gx = mx; gy = my; tx = mx; ty = my;
        document.body.classList.add('cursor-visible');
      }
    }, { passive: true });
    document.addEventListener('pointerleave', () => {
      visible = false;
      document.body.classList.remove('cursor-visible');
    });

    // 悬停到带 data-cursor 的元素（如项目展示窗）时，标签贴在光标右下角浮出
    document.addEventListener('pointerover', (e) => {
      const labelled = e.target.closest?.('[data-cursor]');
      document.body.classList.toggle('cursor-labeled', Boolean(labelled));
      if (labelled && tagText) tagText.textContent = labelled.dataset.cursor;
    });

    // 点击涟漪：原地扩散一次即消失，不留任何常驻形状
    window.addEventListener('pointerdown', (e) => {
      const ripple = document.createElement('span');
      ripple.className = 'cursor-ripple';
      ripple.style.left = `${e.clientX}px`;
      ripple.style.top = `${e.clientY}px`;
      document.body.appendChild(ripple);
      setTimeout(() => ripple.remove(), 700);
    }, { passive: true });

    (function cursorTick() {
      gx += (mx - gx) * 0.07; gy += (my - gy) * 0.07; // 光晕：重滞后，像光在水里漫
      tx += (mx - tx) * 0.38; ty += (my - ty) * 0.38; // 标签：轻滞后，贴身跟随
      glow.style.transform = `translate(${gx - 280}px, ${gy - 280}px)`;
      tag.style.transform = `translate(${tx + 16}px, ${ty + 16}px)`;
      requestAnimationFrame(cursorTick);
    })();
  }
}

// ---------- 滚动入场 ----------
function initReveal() {
  const els = document.querySelectorAll('.reveal');
  if (REDUCED || !('IntersectionObserver' in window)) {
    els.forEach((el) => el.classList.add('in'));
    return;
  }
  const io = new IntersectionObserver((entries) => {
    for (const e of entries) {
      if (e.isIntersecting) {
        e.target.classList.add('in');
        io.unobserve(e.target);
        // 入场过渡结束后摘掉 transition，否则会与倾斜卡片的弹簧 transform 打架
        setTimeout(() => e.target.classList.add('settled'), 1100);
      }
    }
  }, { threshold: 0.10, rootMargin: '0px 0px -6% 0px' });
  els.forEach((el) => io.observe(el));
}

// ---------- 数字计数（进入视口后弹簧缓动滚动） ----------
function initCounters() {
  const nodes = document.querySelectorAll('[data-count]');
  if (!nodes.length) return;
  const fmt = (n) => n.toLocaleString('en-US');
  if (REDUCED || !('IntersectionObserver' in window)) {
    nodes.forEach((el) => { el.textContent = fmt(+el.dataset.count) + (el.dataset.suffix || ''); });
    return;
  }
  const io = new IntersectionObserver((entries) => {
    for (const e of entries) {
      if (!e.isIntersecting) continue;
      io.unobserve(e.target);
      const el = e.target;
      const target = +el.dataset.count;
      const suffix = el.dataset.suffix || '';
      const dur = 1600;
      const t0 = performance.now();
      (function step(now) {
        const p = Math.min(1, (now - t0) / dur);
        const eased = 1 - Math.pow(1 - p, 4); // easeOutQuart：起步快、收尾稳
        el.textContent = fmt(Math.round(target * eased)) + suffix;
        if (p < 1) requestAnimationFrame(step);
      })(t0);
    }
  }, { threshold: 0.4 });
  nodes.forEach((el) => io.observe(el));
}

// ---------- 关于我：大标题随滚动逐字点亮（Apple 发布页式 scrub） ----------
function initScrubText() {
  const blocks = [...document.querySelectorAll('.scrub-text')];
  blocks.forEach((el) => {
    const text = el.textContent;
    // <p> 上直接写 aria-label 不合法；以 role="img" 承接整段语义，子字符即呈装饰
    el.setAttribute('role', 'img');
    el.setAttribute('aria-label', text);
    el.textContent = '';
    [...text].forEach((ch) => {
      const s = document.createElement('span');
      s.className = 'w' + (ch === ' ' ? ' space' : '');
      s.setAttribute('aria-hidden', 'true');
      s.textContent = ch === ' ' ? ' ' : ch;
      el.appendChild(s);
    });
  });
  if (REDUCED) {
    blocks.forEach((el) => el.querySelectorAll('.w').forEach((w) => w.classList.add('lit')));
    return blocks;
  }
  return blocks;
}
const scrubBlocks = initScrubText();

// ---------- 项目展示窗：分段标签 + 滑块指示 + 自动轮播 + 键盘 ----------
function initTabs() {
  const tabs = [...document.querySelectorAll('[role="tab"]')];
  if (!tabs.length) return;
  const indicator = document.querySelector('.seg-indicator');
  const zone = document.querySelector('.showcase-zone');
  let timer = null;
  let paused = false;

  function placeIndicator(tab) {
    if (!indicator || !tab) return;
    indicator.style.width = `${tab.offsetWidth}px`;
    // offsetLeft 相对最近定位祖先（.segmented 本身），指示层以 left:0 为基准
    indicator.style.transform = `translateX(${tab.offsetLeft}px)`;
  }

  function activate(tab, focusIt = false) {
    tabs.forEach((t) => {
      const on = t === tab;
      t.setAttribute('aria-selected', String(on));
      t.tabIndex = on ? 0 : -1;
      const panel = document.getElementById(t.getAttribute('aria-controls'));
      if (panel) {
        panel.classList.toggle('active', on);
        panel.hidden = !on;
      }
    });
    placeIndicator(tab);
    if (focusIt) tab.focus();
    restartAuto();
  }

  function next() {
    const i = tabs.findIndex((t) => t.getAttribute('aria-selected') === 'true');
    activate(tabs[(i + 1) % tabs.length]);
  }

  function restartAuto() {
    clearTimeout(timer);
    if (REDUCED || paused || document.hidden) return;
    timer = setTimeout(next, 6000);
  }

  tabs.forEach((tab, idx) => {
    tab.addEventListener('click', () => activate(tab));
    tab.addEventListener('keydown', (e) => {
      let j = null;
      if (e.key === 'ArrowRight') j = (idx + 1) % tabs.length;
      if (e.key === 'ArrowLeft') j = (idx - 1 + tabs.length) % tabs.length;
      if (e.key === 'Home') j = 0;
      if (e.key === 'End') j = tabs.length - 1;
      if (j !== null) { e.preventDefault(); activate(tabs[j], true); }
    });
  });

  if (zone) {
    zone.addEventListener('pointerenter', () => { paused = true; restartAuto(); });
    zone.addEventListener('pointerleave', () => { paused = false; restartAuto(); });
    zone.addEventListener('focusin', () => { paused = true; restartAuto(); });
    zone.addEventListener('focusout', () => { paused = false; restartAuto(); });
  }
  document.addEventListener('visibilitychange', restartAuto);
  window.addEventListener('resize', () => {
    const current = tabs.find((t) => t.getAttribute('aria-selected') === 'true');
    placeIndicator(current);
  }, { passive: true });

  // 初始定位（等字体/布局稳定后校准一次）
  requestAnimationFrame(() => {
    const current = tabs.find((t) => t.getAttribute('aria-selected') === 'true') || tabs[0];
    placeIndicator(current);
    restartAuto();
  });
  window.addEventListener('load', () => {
    const current = tabs.find((t) => t.getAttribute('aria-selected') === 'true') || tabs[0];
    placeIndicator(current);
  });
}

// ---------- 导航：滚动阴影 + 当前章节高亮 ----------
function initNav() {
  const header = document.querySelector('.site-header');
  const onScroll = () => header?.classList.toggle('scrolled', scrollY > 8);
  addEventListener('scroll', onScroll, { passive: true });
  onScroll();

  const links = [...document.querySelectorAll('.site-nav a')];
  const map = new Map(links.map((a) => [a.getAttribute('href')?.slice(1), a]));
  const sections = [...document.querySelectorAll('main section[id]')];
  if ('IntersectionObserver' in window && sections.length) {
    const io = new IntersectionObserver((entries) => {
      for (const e of entries) {
        if (e.isIntersecting) {
          links.forEach((a) => a.classList.remove('active'));
          map.get(e.target.id)?.classList.add('active');
        }
      }
    }, { rootMargin: '-38% 0px -52% 0px' });
    sections.forEach((s) => io.observe(s));
  }
}

// ---------- 滚动主循环：Hero 视差 + 文案点亮 + 时间线进度（rAF 节流） ----------
function initScrollFx() {
  const heroInner = document.querySelector('.hero-inner');
  const hero = document.querySelector('.hero');
  const tlProgress = document.querySelector('.timeline-progress');
  const timeline = document.querySelector('.timeline');
  let queued = false;

  function update() {
    queued = false;
    const vh = innerHeight;

    // Hero 内容随滚动缓降并淡出（Apple 大片的 scrub 式离场）
    if (!REDUCED && heroInner && hero) {
      const hr = hero.getBoundingClientRect();
      if (hr.bottom > 0) {
        const p = Math.min(1, Math.max(0, -hr.top / hr.height));
        heroInner.style.transform = `translateY(${(p * 90).toFixed(1)}px) scale(${(1 - p * 0.045).toFixed(4)})`;
        heroInner.style.opacity = String(1 - p * 0.55);
      }
    }

    // 逐字点亮：当文案上沿越过视口 78% 高度开始，下沿越过 45% 时全部点亮
    if (!REDUCED) {
      for (const el of scrubBlocks) {
        const r = el.getBoundingClientRect();
        if (r.bottom < 0 || r.top > vh) continue;
        const startY = vh * 0.82;
        const endY = vh * 0.38;
        const p = Math.min(1, Math.max(0, (startY - r.top) / Math.max(1, (startY - endY) + r.height * 0.4)));
        const words = el.children;
        const lit = Math.floor(p * words.length);
        for (let i = 0; i < words.length; i++) {
          words[i].classList.toggle('lit', i < lit);
        }
      }
    }

    // 时间线进度线
    if (!REDUCED && tlProgress && timeline) {
      const r = timeline.getBoundingClientRect();
      const p = Math.min(1, Math.max(0, (vh * 0.65 - r.top) / Math.max(1, r.height)));
      tlProgress.style.transform = `scaleY(${p.toFixed(3)})`;
    }
  }

  function queue() {
    if (queued) return;
    queued = true;
    requestAnimationFrame(update);
  }

  addEventListener('scroll', queue, { passive: true });
  addEventListener('resize', queue, { passive: true });
  update();
}

// ---------- 时间线节点进入视点亮 ----------
function initTimelineDots() {
  const items = document.querySelectorAll('.timeline > li');
  if (REDUCED || !('IntersectionObserver' in window)) {
    items.forEach((li) => li.classList.add('in'));
    return;
  }
  const io = new IntersectionObserver((entries) => {
    for (const e of entries) {
      if (e.isIntersecting) {
        e.target.classList.add('in');
        io.unobserve(e.target);
      }
    }
  }, { threshold: 0.35 });
  items.forEach((li) => io.observe(li));
}

initReveal();
initCounters();
initTabs();
initNav();
initScrollFx();
initTimelineDots();
