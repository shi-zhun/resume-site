// 简历站交互层：弹簧物理（磁吸 / 倾斜 / 光标氛围光）· 滚动叙事 · 数字计数 · 项目展示窗 · 阅读终点感谢弹窗
// 全部动效遵循 prefers-reduced-motion：关闭时只保留内容与布局，不做任何位移。

import './style.css';
import { initFluidCanvases } from './shader.js';
import { initCharacter } from './character/index.js';
import { RESUME } from './content.js';

const REDUCED = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const FINE_POINTER = window.matchMedia('(pointer: fine)').matches;
const CAN_ANIMATE = !REDUCED && FINE_POINTER;

// ---------- 内容渲染：先把 src/content.js 的简历数据填进页面骨架, 再跑下面的动效初始化 ----------
const escHtml = (s) =>
  String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const byPath = (obj, path) => path.split('.').reduce((o, k) => o?.[k], obj);
const iconSvg = (name, cls = 'icon') => `<svg class="${cls}" aria-hidden="true"><use href="#i-${name}"/></svg>`;
// 一条荣誉可包含多张证书（同赛事合并展示）；兼容旧的单张 image 字段
const honorCerts = (h) => (Array.isArray(h.certs) && h.certs.length ? h.certs : (h.image ? [{ image: h.image, meta: h.meta }] : []));
const delayStyle = (ms) => (ms ? ` style="--rd:${ms}ms"` : '');

function projectLinkHtml(link) {
  const cls = `btn ${link.primary ? 'btn-primary' : 'btn-ghost-dark'}${link.href ? ' magnetic' : ''}`;
  const svg = link.icon ? iconSvg(link.icon) : '';
  const label = `<span class="btn-label">${escHtml(link.label)}</span>`;
  const inner = link.iconAfter ? label + svg : svg + label;
  if (!link.href) {
    return `<span class="${cls}" aria-disabled="true"${link.title ? ` title="${escHtml(link.title)}"` : ''}>${inner}</span>`;
  }
  return `<a class="${cls}" href="${escHtml(link.href)}" target="_blank" rel="noopener">${inner}</a>`;
}

function renderContent() {
  const { profile } = RESUME;

  document.title = `${profile.name} · ${profile.title || profile.role}`;
  document.querySelector('meta[name="description"]')?.setAttribute('content', profile.metaDescription);

  document.querySelectorAll('[data-bind]').forEach((el) => {
    const v = byPath(RESUME, el.dataset.bind);
    if (typeof v === 'string') el.textContent = v;
  });
  document.querySelectorAll('[data-bind-html]').forEach((el) => {
    const v = byPath(RESUME, el.dataset.bindHtml);
    if (typeof v === 'string') el.innerHTML = v;
  });
  document.querySelectorAll('[data-github-link]').forEach((a) => a.setAttribute('href', profile.github));
  document.querySelectorAll('[data-gitee-link]').forEach((a) => a.setAttribute('href', profile.gitee));

  // 所有邮箱地址统一渲染成 mailto: 链接（写邮件按钮、选项菜单、文本入口共用 profile.email）
  document.querySelectorAll('[data-mailto]').forEach((a) => {
    a.setAttribute('href', `mailto:${profile.email}`);
  });
  const mailToast = document.getElementById('mail-toast');
  let mailToastTimer = 0;
  const showMailToast = (msg) => {
    if (!mailToast) return;
    mailToast.textContent = msg;
    mailToast.classList.add('show');
    clearTimeout(mailToastTimer);
    mailToastTimer = setTimeout(() => mailToast.classList.remove('show'), 3600);
  };
  // 文本类邮箱入口（Hero chip、联系区地址、下载提示窗地址，不含 .btn）：点击先弹出选项菜单，
  // 不直接唤起邮件客户端；选「写邮件」才走 mailto，选「复制邮箱」写入剪贴板并提示。
  const mailMenu = document.getElementById('mail-menu');
  const composeItem = document.getElementById('mail-menu-compose');
  const copyItem = document.getElementById('mail-menu-copy');
  if (mailMenu && composeItem && copyItem) {
    composeItem.href = `mailto:${profile.email}`;
    let activeTrigger = null;
    const closeMailMenu = (restoreFocus) => {
      if (mailMenu.hidden) return;
      mailMenu.hidden = true;
      activeTrigger?.setAttribute('aria-expanded', 'false');
      if (restoreFocus) activeTrigger?.focus?.({ preventScroll: true });
      activeTrigger = null;
    };
    const openMailMenu = (trigger) => {
      if (activeTrigger === trigger && !mailMenu.hidden) {
        closeMailMenu(true);
        return;
      }
      activeTrigger?.setAttribute('aria-expanded', 'false');
      activeTrigger = trigger;
      trigger.setAttribute('aria-expanded', 'true');
      mailMenu.hidden = false;
      const r = trigger.getBoundingClientRect();
      const mw = mailMenu.offsetWidth;
      const mh = mailMenu.offsetHeight;
      const vw = document.documentElement.clientWidth;
      const vh = window.innerHeight;
      const left = Math.min(Math.max(12, r.left), Math.max(12, vw - mw - 12));
      let top = r.bottom + 8;
      if (top + mh > vh - 12) top = Math.max(12, r.top - mh - 8);
      mailMenu.style.left = `${left}px`;
      mailMenu.style.top = `${top}px`;
      composeItem.focus({ preventScroll: true });
    };
    document.querySelectorAll('[data-mailto]:not(.btn)').forEach((trigger) => {
      trigger.setAttribute('aria-haspopup', 'menu');
      trigger.setAttribute('aria-controls', 'mail-menu');
      trigger.setAttribute('aria-expanded', 'false');
      if (!trigger.title) trigger.title = '点击选择：写邮件 / 复制邮箱';
      trigger.addEventListener('click', (e) => {
        e.preventDefault();
        openMailMenu(trigger);
      });
    });
    composeItem.addEventListener('click', () => {
      closeMailMenu(false);
      showMailToast('正在打开邮件应用；若未弹出，可再次点击邮箱并选择「复制邮箱」');
    });
    copyItem.addEventListener('click', () => {
      const copied = writeClipboard(profile.email);
      closeMailMenu(true);
      copied.then((ok) => showMailToast(ok
        ? `邮箱已复制：${profile.email}`
        : '复制失败，请手动选择邮箱地址复制'));
    });
    document.addEventListener('click', (e) => {
      if (mailMenu.hidden) return;
      if (e.target.closest('#mail-menu') || e.target.closest('[data-mailto]:not(.btn)')) return;
      closeMailMenu(false);
    });
    document.addEventListener('keydown', (e) => {
      if (mailMenu.hidden) return;
      if (e.key === 'Escape') {
        e.preventDefault();
        closeMailMenu(true);
        return;
      }
      if (e.key === 'Tab') {
        closeMailMenu(true);
        return;
      }
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
        e.preventDefault();
        const items = [composeItem, copyItem];
        const i = items.indexOf(document.activeElement);
        const next = e.key === 'ArrowDown' ? (i + 1) % items.length : (i - 1 + items.length) % items.length;
        items[next].focus();
      }
    });
    window.addEventListener('scroll', () => closeMailMenu(false), { passive: true });
    window.addEventListener('resize', () => closeMailMenu(false));
  }
  const avatar = document.getElementById('avatar-img');
  if (avatar) {
    avatar.src = profile.avatar;
    avatar.alt = profile.avatarAlt;
  }
  // 微信二维码（联系区弹窗内展示；路径与替代文本走 profile，图片在 public/ 下）
  document.querySelectorAll('[data-wechat-qr]').forEach((img) => {
    if (profile.wechatQr) img.setAttribute('src', profile.wechatQr);
    if (profile.wechatQrAlt) img.setAttribute('alt', profile.wechatQrAlt);
  });

  const setHtml = (id, html) => {
    const el = document.getElementById(id);
    if (el) el.innerHTML = html;
  };

  // 档案速览卡：年龄按 profile.birthYear 自动算（当前年份 - 出生年份），插在「经验」之后
  // → 2×2 网格：经验 / 年龄、学历 / 状态；改年龄只改 content.js 的 profile.birthYear
  const quickFacts = (RESUME.hero.quickFacts || []).slice();
  if (Number.isFinite(profile.birthYear)) {
    const age = Math.max(0, new Date().getFullYear() - profile.birthYear);
    quickFacts.splice(Math.min(1, quickFacts.length), 0, {
      label: '年龄',
      valueHtml: `${age} 岁<br/>${profile.birthYear} 年生`,
    });
  }
  setHtml('quick-facts', quickFacts.map((f) =>
    `<div><dt>${escHtml(f.label)}</dt><dd>${f.valueHtml}</dd></div>`).join(''));
  setHtml('project-stats', RESUME.hero.stats.map((s, i) =>
    `<div class="stat reveal"${delayStyle(i * 80)}><b data-count="${s.value}"${s.suffix ? ` data-suffix="${escHtml(s.suffix)}"` : ''}>0</b><span>${escHtml(s.label)}</span></div>`).join(''));
  setHtml('highlights-grid', RESUME.about.highlights.map((h) =>
    `<article class="highlight-card spot-card tilt reveal" data-tilt="6"${delayStyle(h.delay)}><div class="icon-tile ${h.color}">${iconSvg(h.icon)}</div><h3>${escHtml(h.title)}</h3><p>${escHtml(h.text)}</p></article>`).join(''));

  const decorHtml = {
    code: `<div class="mini-code" aria-hidden="true"><span class="k">Mono</span>&lt;<span class="f">Response</span>&gt; chat(<span class="k">Flux</span>&lt;Event&gt; input) {<br/>&nbsp;&nbsp;<span class="c">// SSE 全链路流式，一条管道到底</span><br/>&nbsp;&nbsp;<span class="k">return</span> orchestrator.<span class="f">stream</span>(input);<br/>}</div>`,
    chat: `<div class="mini-chat" aria-hidden="true"><div class="bubble user">帮我查一下这份文档里的关键结论</div><div class="bubble agent">已检索 3 段相关内容，正在引用出处…</div></div>`,
  };
  setHtml('skills-bento', RESUME.skills.cards.map((c) =>
    `<article class="bento-card ${c.span} spot-card tilt reveal" data-tilt="${c.tilt ?? 5}"${delayStyle(c.delay)}><div class="icon-tile ${c.color}">${iconSvg(c.icon)}</div><h3>${escHtml(c.title)}</h3><p class="bento-sub">${escHtml(c.subtitle)}</p><ul class="tags">${(c.tags || []).map((t) => `<li>${escHtml(t)}</li>`).join('')}</ul>${decorHtml[c.decor] || ''}</article>`).join(''));

  Object.entries(RESUME.showcase).forEach(([key, panel]) => {
    setHtml(`panel-${key}-points`, (panel.pointsHtml || []).map((pt, i) =>
      `<li class="rise rise-${Math.min(i + 2, 3)}">${iconSvg('check')}<span>${pt}</span></li>`).join(''));
  });

  setHtml('project-tabs', RESUME.projects.map((p, i) => {
    const num = String(i + 1).padStart(2, '0');
    return `<button type="button" role="tab" id="project-tab-${p.id}" aria-controls="project-${p.id}" aria-selected="${i === 0}"${i === 0 ? '' : ' tabindex="-1"'}><span class="project-tab-index" aria-hidden="true">${num}</span><span>${escHtml(p.tabLabel)}</span></button>`;
  }).join(''));

  RESUME.projects.forEach((p) => {
    const slide = document.getElementById(`project-${p.id}`);
    if (!slide) return;
    const setText = (sel, val) => {
      const el = slide.querySelector(sel);
      if (el && val != null) el.textContent = val;
    };
    setText('.p-title', p.title);
    setText('.p-meta', p.meta);
    const linksEl = slide.querySelector('.p-links');
    if (linksEl) linksEl.innerHTML = (p.links || []).map(projectLinkHtml).join('');

    if (p.copy) {
      const t = slide.querySelector('.p-copy-title');
      if (t) t.innerHTML = p.copy.titleHtml || '';
      setText('.p-copy-desc', p.copy.desc);
      const pts = slide.querySelector('.p-points');
      if (pts) pts.innerHTML = (p.copy.pointsHtml || []).map((pt) => `<li>${iconSvg('check')}<span>${pt}</span></li>`).join('');
      setText('.p-mock-title', p.mockTitle);
      const term = slide.querySelector('.p-terminal');
      if (term) term.innerHTML = (p.terminalHtml || []).map((l) => `<div>${l}</div>`).join('');
      const gates = slide.querySelector('.p-gates');
      if (gates) gates.innerHTML = (p.gatesHtml || []).map((g) => `<div class="gate-row">${iconSvg('check')}<span>${g}</span></div>`).join('');
    }

    slide.querySelectorAll('.p-note').forEach((noteEl, ni) => {
      const note = (p.notes || [])[ni];
      if (!note) {
        noteEl.remove();
        return;
      }
      const nt = noteEl.querySelector('.p-note-title');
      if (nt) nt.textContent = note.title || '';
      const nx = noteEl.querySelector('.p-note-text');
      if (nx) nx.textContent = note.text || '';
      const tags = noteEl.querySelector('.p-note-tags');
      if (tags) tags.innerHTML = (note.tags || []).map((t) => `<li>${escHtml(t)}</li>`).join('');
      const link = noteEl.querySelector('.p-note-link');
      if (link) {
        if (note.linkLabel) {
          link.href = note.linkHref || '#';
          const lab = noteEl.querySelector('.p-note-link-label');
          if (lab) lab.textContent = note.linkLabel;
        } else {
          link.remove();
        }
      }
    });
  });

  setHtml('experience-timeline',
    '<span class="timeline-progress" aria-hidden="true"></span>' +
    RESUME.experience.map((e, i) =>
      `<li class="reveal"${delayStyle(i * 120)}><span class="tl-time">${escHtml(e.time)}</span><h3>${escHtml(e.title)}</h3><p>${escHtml(e.summary)}</p><ul>${(e.bullets || []).map((b) => `<li>${escHtml(b)}</li>`).join('')}</ul></li>`).join(''));
  const honorGroups = new Map((RESUME.education.honorGroups || []).map((g) => [g.id, g]));
  const honors = RESUME.education.honors || [];
  const certCount = (h) => honorCerts(h).length;
  const totalCerts = honors.reduce((n, h) => n + certCount(h), 0);
  setHtml('edu-honors', honors.map((h, i, arr) => {
    const group = honorGroups.get(h.group);
    const prev = arr[i - 1];
    const count = certCount(h);
    let head = '';
    if (group && (!prev || prev.group !== h.group)) {
      const groupHonors = arr.filter((x) => x.group === h.group);
      const groupCerts = groupHonors.reduce((n, x) => n + certCount(x), 0);
      head = `<li class="award-group" role="presentation"><span>${escHtml(group.label)}<em>${groupHonors.length} 项 · ${groupCerts} 张</em></span>${group.en ? `<small>${escHtml(group.en)}</small>` : ''}</li>`;
    }
    const action = count > 1 ? `看 ${count} 张` : (count ? '看证书' : '详情');
    return `${head}<li><button type="button" class="award-item" data-cert-index="${i}" aria-haspopup="dialog"><span class="award-icon ${h.color || 'blue'}">${iconSvg(h.icon || 'award')}</span><span class="award-text"><strong>${escHtml(h.title)}</strong><small>${escHtml(h.meta)}</small></span><span class="award-action">${action}${iconSvg('chevron-right', 'icon icon-sm')}</span></button></li>`;
  }).join(''));
  const honorsCount = document.getElementById('honors-count');
  if (honorsCount) honorsCount.textContent = `${honors.length} 项 · ${totalCerts} 张`;
  const eduMetrics = document.getElementById('edu-metrics');
  if (eduMetrics) {
    eduMetrics.innerHTML = [
      { value: totalCerts, label: '获奖证书' },
      ...(RESUME.education.honorGroups || []).map((g) => ({
        value: honors.filter((h) => h.group === g.id).reduce((n, h) => n + certCount(h), 0),
        label: g.metric || g.label,
      })),
    ].map((m) => `<div><b>${m.value}</b><span>${escHtml(m.label)}</span></div>`).join('');
  }
}
renderContent();

// ---------- 液态光影背景 ----------
initFluidCanvases();

// 写入剪贴板：安全上下文（HTTPS / localhost）优先用异步 Clipboard API；
// HTTP 这类非安全上下文里 navigator.clipboard 不存在或会被拒，回退到临时 textarea +
// execCommand('copy')——它必须在点击事件里同步执行才被浏览器放行。
function writeClipboard(text) {
  if (window.isSecureContext && navigator.clipboard?.writeText) {
    return navigator.clipboard.writeText(text).then(() => true, () => writeClipboardFallback(text));
  }
  return Promise.resolve(writeClipboardFallback(text));
}

function writeClipboardFallback(text) {
  const ta = document.createElement('textarea');
  ta.value = text;
  ta.setAttribute('readonly', '');
  ta.setAttribute('aria-hidden', 'true');
  ta.tabIndex = -1;
  ta.style.cssText = 'position:fixed;top:0;left:0;width:1px;height:1px;margin:0;padding:0;border:0;opacity:0;font-size:16px;';
  const active = document.activeElement;
  const sel = document.getSelection();
  const ranges = [];
  if (sel) for (let i = 0; i < sel.rangeCount; i += 1) ranges.push(sel.getRangeAt(i));
  document.body.appendChild(ta);
  ta.focus({ preventScroll: true });
  ta.select();
  ta.setSelectionRange(0, ta.value.length);
  let ok = false;
  try { ok = document.execCommand('copy'); } catch { ok = false; }
  ta.remove();
  if (sel) {
    sel.removeAllRanges();
    ranges.forEach((r) => sel.addRange(r));
  }
  if (active instanceof HTMLElement && active !== document.body) active.focus({ preventScroll: true });
  return ok;
}

// ---------- 复制邮箱（联系区「复制邮箱」按钮，作为未配置邮件客户端时的兜底） ----------
async function copyText(text, btn) {
  const label = btn.querySelector('.btn-label') || btn;
  const original = btn.dataset.copyLabel || label.textContent;
  btn.dataset.copyLabel = original;
  const ok = await writeClipboard(text);
  label.textContent = ok ? '已复制 ✓' : '复制失败：' + text;
  clearTimeout(btn._copyTimer);
  btn._copyTimer = setTimeout(() => { label.textContent = original; }, 2200);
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
  // 只管展示窗内的功能标签；项目横向切换的标签由 initProjects 管，互不干扰
  const tabs = [...document.querySelectorAll('.showcase-zone [role="tab"]')];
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

// ---------- 多项目横向切换：标签 + 箭头 + 进度线 + 触摸横滑（新增项目只需复制标签与滑页） ----------
function initProjects() {
  const tabs = [...document.querySelectorAll('.project-tabs [role="tab"]')];
  const track = document.getElementById('projects-track');
  const viewport = document.querySelector('.projects-viewport');
  if (!tabs.length || !track) return;

  const panels = tabs
    .map((t) => document.getElementById(t.getAttribute('aria-controls')))
    .filter(Boolean);
  const prevBtn = document.getElementById('project-prev');
  const nextBtn = document.getElementById('project-next-btn');
  const currentEl = document.getElementById('project-current');
  const totalEl = document.getElementById('project-total');
  const progressBar = document.getElementById('project-progress-bar');
  const pad = (n) => String(n).padStart(2, '0');
  let index = 0;

  if (totalEl) totalEl.textContent = pad(panels.length);

  function activate(i, focusIt = false) {
    index = Math.max(0, Math.min(panels.length - 1, i));
    tabs.forEach((t, j) => {
      const on = j === index;
      t.setAttribute('aria-selected', String(on));
      t.tabIndex = on ? 0 : -1;
    });
    panels.forEach((p, j) => {
      const on = j === index;
      p.classList.toggle('active', on);
      // 非当前页移出制表位与无障碍树（视觉上仍参与横滑动画，动画结束即滑出可视区）
      p.toggleAttribute('inert', !on);
      if (on) p.removeAttribute('aria-hidden');
      else p.setAttribute('aria-hidden', 'true');
    });
    track.style.transform = `translateX(${-index * 100}%)`;
    if (currentEl) currentEl.textContent = pad(index + 1);
    if (progressBar) progressBar.style.transform = `scaleX(${(index + 1) / panels.length})`;
    if (prevBtn) prevBtn.disabled = index === 0;
    if (nextBtn) nextBtn.disabled = index === panels.length - 1;
    if (focusIt) tabs[index].focus();
  }

  tabs.forEach((tab, idx) => {
    tab.addEventListener('click', () => activate(idx));
    tab.addEventListener('keydown', (e) => {
      let j = null;
      if (e.key === 'ArrowRight') j = (idx + 1) % tabs.length;
      if (e.key === 'ArrowLeft') j = (idx - 1 + tabs.length) % tabs.length;
      if (e.key === 'Home') j = 0;
      if (e.key === 'End') j = tabs.length - 1;
      if (j !== null) { e.preventDefault(); activate(j, true); }
    });
  });

  prevBtn?.addEventListener('click', () => activate(index - 1));
  nextBtn?.addEventListener('click', () => activate(index + 1));

  // 触摸横滑：触摸事件在 Chrome/Safari 落进原生滚动时会立刻 pointercancel，
  // 所以改用 touch 事件；原生横向滚动区（展示窗的 .segmented 标签条）内不接管。
  // 只有横向意图明确时才 preventDefault，纵向滚动完全留给页面。
  if (viewport) {
    let startX = 0;
    let startY = 0;
    let tracking = false;
    let decided = false;
    let horizontal = false;
    let touchId = null;

    const reset = () => {
      tracking = false;
      decided = false;
      horizontal = false;
      touchId = null;
    };
    const findTouch = (list) => Array.from(list).find((t) => t.identifier === touchId) || null;

    viewport.addEventListener('touchstart', (e) => {
      if (e.touches.length !== 1 || e.target.closest('.segmented')) {
        reset();
        return;
      }
      const t = e.touches[0];
      tracking = true;
      decided = false;
      horizontal = false;
      touchId = t.identifier;
      startX = t.clientX;
      startY = t.clientY;
    }, { passive: true });

    viewport.addEventListener('touchmove', (e) => {
      if (!tracking) return;
      const t = findTouch(e.changedTouches) || e.touches[0];
      if (!t) return;
      const dx = t.clientX - startX;
      const dy = t.clientY - startY;
      if (!decided) {
        if (Math.abs(dx) < 8 && Math.abs(dy) < 8) return;
        decided = true;
        horizontal = Math.abs(dx) > Math.abs(dy) * 1.1;
        if (!horizontal) {
          tracking = false; // 纵向：不拦截，交给页面原生滚动
          return;
        }
      }
      if (horizontal && e.cancelable) e.preventDefault();
    }, { passive: false });

    const finish = (e) => {
      if (!tracking) {
        reset();
        return;
      }
      const t = findTouch(e.changedTouches);
      const dx = t ? t.clientX - startX : 0;
      const dy = t ? t.clientY - startY : 0;
      const shouldSwitch = Math.abs(dx) >= 56 && Math.abs(dx) >= Math.abs(dy) * 1.3;
      reset();
      if (shouldSwitch) activate(index + (dx < 0 ? 1 : -1));
    };
    viewport.addEventListener('touchend', finish);
    viewport.addEventListener('touchcancel', reset);
  }

  activate(0);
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
  // 手机端导航条横向可滚：当前章节切到首屏外的链接时，把它横向居中滚进可视区
  const nav = document.querySelector('.site-nav');
  let activeLink = null;
  const revealActive = (link) => {
    if (!nav || !link || link === activeLink) return;
    activeLink = link;
    if (nav.scrollWidth <= nav.clientWidth + 1) return;
    const nr = nav.getBoundingClientRect();
    const lr = link.getBoundingClientRect();
    const left = nav.scrollLeft + (lr.left - nr.left) - (nav.clientWidth - lr.width) / 2;
    nav.scrollTo({ left: Math.max(0, left), behavior: REDUCED ? 'auto' : 'smooth' });
  };
  if ('IntersectionObserver' in window && sections.length) {
    const io = new IntersectionObserver((entries) => {
      for (const e of entries) {
        if (e.isIntersecting) {
          links.forEach((a) => a.classList.remove('active'));
          const active = map.get(e.target.id);
          if (active) {
            active.classList.add('active');
            revealActive(active);
          }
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

    // Hero 内容随滚动缓降并淡出（Apple 大片的 scrub 式离场）。
    // 只在 Hero 基本能在一屏内放下时启用：≤1068px 堆叠布局里人物、档案卡（头像）也在 hero-inner 里，
    // 若继续按滚动比例淡出，人物和照片会像蒙了一层白雾（滚到档案卡时 opacity 只剩约 0.65）。
    if (!REDUCED && heroInner && hero) {
      const hr = hero.getBoundingClientRect();
      const singleScreen = hr.height <= vh * 1.15;
      if (singleScreen && hr.bottom > 0) {
        const p = Math.min(1, Math.max(0, -hr.top / hr.height));
        heroInner.style.transform = `translateY(${(p * 90).toFixed(1)}px) scale(${(1 - p * 0.045).toFixed(4)})`;
        heroInner.style.opacity = String(1 - p * 0.55);
      } else {
        heroInner.style.transform = '';
        heroInner.style.opacity = '';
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

// ---------- 证书查看器：点获奖条目站内看大图(无图时看详情面板)，含左右切换 ----------
function initCertLightbox() {
  const overlay = document.getElementById('cert-overlay');
  const media = document.getElementById('cert-media');
  const titleEl = document.getElementById('cert-title');
  const metaEl = document.getElementById('cert-meta');
  const counterEl = document.getElementById('cert-counter');
  const closeBtn = document.getElementById('cert-close');
  const prevBtn = document.getElementById('cert-prev');
  const nextBtn = document.getElementById('cert-next');
  const controlsEl = prevBtn?.closest('.cert-controls');
  const honors = RESUME.education.honors;
  if (!overlay || !media || !honors?.length) return;

  let open = false;
  let entryIndex = 0;
  let certIndex = 0;
  let lastFocus = null;
  let closeTimer = null;

  function placeholderHtml(h, failed = false) {
    const hint = failed
      ? '证书图片暂时无法加载，请稍后再试。'
      : '证书图片整理中，稍后补充。';
    return `<div class="cert-placeholder">${iconSvg(h.icon || 'award')}<p>${escHtml(h.title)} · ${escHtml(h.meta)}<br/>${hint}</p></div>`;
  }

  // 同一奖项条目可含多张证书：只在当前条目的证书之间循环切换
  // dir：0 首次渲染；1 下一张（从右滑入）；-1 上一张（从左滑入）
  function render(i = certIndex, dir = 0) {
    const h = honors[entryIndex];
    const certs = honorCerts(h);
    certIndex = certs.length ? (i + certs.length) % certs.length : 0;
    const cert = certs[certIndex];
    media.style.transition = '';
    media.style.transform = '';
    media.style.opacity = '';
    if (cert?.image) {
      media.innerHTML = `<img src="${escHtml(cert.image)}" alt="${escHtml(`${h.title} · ${cert.meta || ''}证书`)}" draggable="false" />`;
      media.querySelector('img')?.addEventListener('error', () => {
        media.innerHTML = placeholderHtml(h, true);
        media.classList.remove('slide-next', 'slide-prev');
      }, { once: true });
    } else {
      media.innerHTML = placeholderHtml(h);
    }
    media.classList.remove('slide-next', 'slide-prev');
    if (dir && !REDUCED) {
      // 新节点套上方向类名即滑入；连续点击/切换也会重新播放
      media.classList.add(dir > 0 ? 'slide-next' : 'slide-prev');
    }
    if (titleEl) titleEl.textContent = h.title;
    if (metaEl) metaEl.textContent = cert?.meta || h.meta || '';
    if (counterEl) counterEl.textContent = certs.length ? `${certIndex + 1} / ${certs.length}` : '';
    if (controlsEl) controlsEl.hidden = certs.length <= 1;
  }

  function finishClose() {
    clearTimeout(closeTimer);
    overlay.hidden = true;
    overlay.classList.remove('closing');
    document.body.classList.remove('cert-locked');
    if (lastFocus && typeof lastFocus.focus === 'function') lastFocus.focus({ preventScroll: true });
  }

  function openCert(i) {
    if (open) {
      entryIndex = (i + honors.length) % honors.length;
      render(0);
      return;
    }
    open = true;
    entryIndex = (i + honors.length) % honors.length;
    lastFocus = document.activeElement;
    render(0);
    overlay.hidden = false;
    overlay.classList.remove('closing');
    document.body.classList.add('cert-locked');
    closeBtn?.focus({ preventScroll: true });
  }

  function closeCert() {
    if (!open) return;
    open = false;
    if (REDUCED) {
      finishClose();
      return;
    }
    overlay.classList.add('closing');
    closeTimer = setTimeout(finishClose, 280);
  }

  document.getElementById('edu-honors')?.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-cert-index]');
    if (btn) openCert(+btn.dataset.certIndex);
  });
  overlay.addEventListener('click', (e) => {
    if (e.target.closest('[data-cert-close]')) closeCert();
  });
  prevBtn?.addEventListener('click', () => render(certIndex - 1, -1));
  nextBtn?.addEventListener('click', () => render(certIndex + 1, 1));

  // 滑动切换：触屏横滑 / 鼠标拖拽当前条目的证书（纵向手势留给 .cert-card 内滚动）
  // 拖动时画面跟手位移并略微变淡；松手达到阈值按方向滑入下一张，否则弹回原位
  const cardEl = overlay.querySelector('.cert-card');
  if (cardEl) {
    let drag = null;
    const settleDrag = () => {
      // 先恢复 CSS 过渡，再清掉跟手偏移，画面会弹回原位
      media.style.transition = '';
      media.style.transform = '';
      media.style.opacity = '';
    };
    cardEl.addEventListener('pointerdown', (e) => {
      if (!open || e.button > 0 || e.target.closest('button')) return;
      if (honorCerts(honors[entryIndex]).length <= 1) return;
      drag = { id: e.pointerId, x: e.clientX, y: e.clientY, decided: false, horizontal: false };
      try { cardEl.setPointerCapture(e.pointerId); } catch { /* noop */ }
    });
    cardEl.addEventListener('pointermove', (e) => {
      if (!drag || e.pointerId !== drag.id) return;
      const dx = e.clientX - drag.x;
      const dy = e.clientY - drag.y;
      if (!drag.decided) {
        if (Math.abs(dx) < 8 && Math.abs(dy) < 8) return;
        drag.decided = true;
        drag.horizontal = Math.abs(dx) > Math.abs(dy) * 1.2;
      }
      if (!drag.horizontal) {
        drag = null; // 纵向：不拦截，交给卡片原生滚动
        return;
      }
      if (REDUCED) return;
      const damped = Math.max(-72, Math.min(72, dx * 0.38));
      media.style.transition = 'none';
      media.style.transform = `translateX(${damped.toFixed(1)}px)`;
      media.style.opacity = String(Math.max(0.72, 1 - Math.abs(damped) / 260));
    });
    const endDrag = (e) => {
      if (!drag || e.pointerId !== drag.id) return;
      const d = drag;
      drag = null;
      if (!d.decided || !d.horizontal) return;
      const dx = e.clientX - d.x;
      const dy = e.clientY - d.y;
      const enough = Math.abs(dx) >= 48 && Math.abs(dx) >= Math.abs(dy) * 1.2;
      if (enough && honorCerts(honors[entryIndex]).length > 1) {
        // 先把拖动偏移瞬移归零，再让新内容按方向滑入，避免两段位移叠加
        media.style.transition = 'none';
        media.style.transform = '';
        media.style.opacity = '';
        void media.offsetWidth;
        media.style.transition = '';
        const dir = dx < 0 ? 1 : -1;
        render(certIndex + dir, dir);
      } else {
        settleDrag();
      }
    };
    cardEl.addEventListener('pointerup', endDrag);
    cardEl.addEventListener('pointercancel', () => {
      if (!drag) return;
      drag = null;
      settleDrag();
    });
  }
  document.addEventListener('keydown', (e) => {
    if (!open) return;
    if (e.key === 'Escape') {
      closeCert();
      return;
    }
    const certCount = honorCerts(honors[entryIndex]).length;
    if (certCount > 1 && e.key === 'ArrowRight') {
      render(certIndex + 1, 1);
      return;
    }
    if (certCount > 1 && e.key === 'ArrowLeft') {
      render(certIndex - 1, -1);
      return;
    }
    if (e.key !== 'Tab') return;
    const items = [closeBtn, prevBtn, nextBtn].filter((el) => el && !el.closest('[hidden]'));
    const first = items[0];
    const last = items[items.length - 1];
    if (e.shiftKey && document.activeElement === first) {
      e.preventDefault();
      last.focus();
    } else if (!e.shiftKey && document.activeElement === last) {
      e.preventDefault();
      first.focus();
    }
  });
}

// ---------- 阅读终点感谢弹窗：滚到页脚才出现，本次浏览只弹一次 ----------
function initThanksModal() {
  const overlay = document.getElementById('thanks-overlay');
  if (!overlay) return;
  // 读到页脚后再留一点停顿，让「到了底部」先被感知，再弹出致谢（可按体感微调）
  const THANKS_DELAY = 1200;
  const card = overlay.querySelector('.thanks-card');
  const closeBtn = document.getElementById('thanks-close');
  const footer = document.querySelector('.site-footer');
  let shown = false;
  let open = false;
  let lastFocus = null;
  let closeTimer = null;

  const focusables = () =>
    [...card.querySelectorAll('a[href], button:not([disabled])')].filter((el) => el.offsetParent !== null);

  function finishClose() {
    clearTimeout(closeTimer);
    overlay.hidden = true;
    overlay.classList.remove('closing');
    document.body.classList.remove('thanks-locked');
    if (lastFocus && typeof lastFocus.focus === 'function') lastFocus.focus({ preventScroll: true });
  }

  function openThanks() {
    if (shown || open) return;
    shown = true;
    open = true;
    lastFocus = document.activeElement;
    overlay.hidden = false;
    document.body.classList.add('thanks-locked');
    (closeBtn || card)?.focus?.({ preventScroll: true });
  }

  function closeThanks() {
    if (!open) return;
    open = false;
    if (REDUCED) {
      finishClose();
      return;
    }
    overlay.classList.add('closing');
    closeTimer = setTimeout(finishClose, 280);
  }

  // 关闭：右上角按钮 /「知道了，谢谢」/ 点背景 / Esc
  overlay.addEventListener('click', (e) => {
    if (e.target.closest('[data-thanks-close]')) closeThanks();
  });
  document.addEventListener('keydown', (e) => {
    if (!open) return;
    if (e.key === 'Escape') {
      closeThanks();
      return;
    }
    if (e.key !== 'Tab') return;
    const items = focusables();
    if (!items.length) return;
    const first = items[0];
    const last = items[items.length - 1];
    if (e.shiftKey && document.activeElement === first) {
      e.preventDefault();
      last.focus();
    } else if (!e.shiftKey && document.activeElement === last) {
      e.preventDefault();
      first.focus();
    }
  });

  // 触发：页脚进入视口（= 真正读到了最后）。须先真实滚动过，避免超高视口开页即弹。
  if ('IntersectionObserver' in window && footer) {
    const io = new IntersectionObserver((entries) => {
      for (const e of entries) {
        if (!e.isIntersecting) continue;
        if (scrollY < innerHeight * 0.5) continue;
        io.disconnect();
        setTimeout(openThanks, THANKS_DELAY);
      }
    }, { threshold: 0.2 });
    io.observe(footer);
  } else {
    const onScroll = () => {
      if (scrollY + innerHeight >= document.documentElement.scrollHeight - 120) {
        removeEventListener('scroll', onScroll);
        setTimeout(openThanks, THANKS_DELAY);
      }
    };
    addEventListener('scroll', onScroll, { passive: true });
  }
}

// ---------- 微信二维码弹窗：点联系区「微信」入口打开，展示 public/ 下的二维码 ----------
function initWechatModal() {
  const overlay = document.getElementById('wechat-overlay');
  if (!overlay) return;
  const triggers = [...document.querySelectorAll('[data-wechat-open]')];
  if (!triggers.length) return;
  const card = overlay.querySelector('.thanks-card');
  const closeBtn = document.getElementById('wechat-close');
  let open = false;
  let lastFocus = null;
  let closeTimer = null;

  const focusables = () =>
    [...card.querySelectorAll('a[href], button:not([disabled])')].filter((el) => el.offsetParent !== null);

  function finishClose() {
    clearTimeout(closeTimer);
    overlay.hidden = true;
    overlay.classList.remove('closing');
    document.body.classList.remove('wechat-locked');
    if (lastFocus && typeof lastFocus.focus === 'function') lastFocus.focus({ preventScroll: true });
  }

  function openWechat(trigger) {
    if (open) return;
    open = true;
    lastFocus = trigger || document.activeElement;
    overlay.hidden = false;
    overlay.classList.remove('closing');
    document.body.classList.add('wechat-locked');
    (closeBtn || card)?.focus?.({ preventScroll: true });
  }

  function closeWechat() {
    if (!open) return;
    open = false;
    if (REDUCED) {
      finishClose();
      return;
    }
    overlay.classList.add('closing');
    closeTimer = setTimeout(finishClose, 280);
  }

  triggers.forEach((btn) => btn.addEventListener('click', () => openWechat(btn)));
  // 关闭：右上角 × / 底部「关闭」/ 点背景 / Esc
  overlay.addEventListener('click', (e) => {
    if (e.target.closest('[data-wechat-close]')) closeWechat();
  });
  document.addEventListener('keydown', (e) => {
    if (!open) return;
    if (e.key === 'Escape') {
      closeWechat();
      return;
    }
    if (e.key !== 'Tab') return;
    const items = focusables();
    if (!items.length) return;
    const first = items[0];
    const last = items[items.length - 1];
    if (e.shiftKey && document.activeElement === first) {
      e.preventDefault();
      last.focus();
    } else if (!e.shiftKey && document.activeElement === last) {
      e.preventDefault();
      first.focus();
    }
  });
}

// ---------- 简历下载提示：所有「简历下载」入口先弹提示（去敏版 / 完整版走邮箱），确认后才真正下载 ----------
function initDownloadTip() {
  const overlay = document.getElementById('download-overlay');
  if (!overlay) return;
  const card = overlay.querySelector('.download-card');
  const closeBtn = document.getElementById('download-close');
  const confirmBtn = document.getElementById('download-confirm');
  const mailBtn = document.getElementById('download-mail-btn');
  const { profile, downloadTip } = RESUME;
  if (mailBtn) {
    mailBtn.href = `mailto:${profile.email}?subject=${encodeURIComponent(downloadTip.mailSubject)}`;
  }
  let open = false;
  let lastFocus = null;
  let pendingHref = 'resume.pdf';
  let closeTimer = null;

  const focusables = () =>
    [...card.querySelectorAll('a[href], button:not([disabled])')].filter((el) => el.offsetParent !== null);

  function finishClose() {
    clearTimeout(closeTimer);
    overlay.hidden = true;
    overlay.classList.remove('closing');
    document.body.classList.remove('download-locked');
    if (lastFocus && typeof lastFocus.focus === 'function') lastFocus.focus({ preventScroll: true });
  }

  function openTip(href) {
    pendingHref = href || 'resume.pdf';
    if (open) return;
    open = true;
    lastFocus = document.activeElement;
    overlay.hidden = false;
    document.body.classList.add('download-locked');
    (confirmBtn || card)?.focus?.({ preventScroll: true });
  }

  function closeTip() {
    if (!open) return;
    open = false;
    if (REDUCED) {
      finishClose();
      return;
    }
    overlay.classList.add('closing');
    closeTimer = setTimeout(finishClose, 280);
  }

  function startDownload() {
    const a = document.createElement('a');
    a.href = pendingHref;
    a.download = downloadTip.fileName || 'resume.pdf';
    a.rel = 'noopener';
    a.style.display = 'none';
    // 标记为直接下载：否则下面文档级的拦截器会把这次程序化点击也拦下来（open 仍为 true 直接 return → 下载无反应）
    a.dataset.downloadDirect = '';
    document.body.appendChild(a);
    a.click();
    a.remove();
  }

  // 拦截页面上所有指向简历 PDF 的下载链接（导航 / Hero / 联系区 / 感谢弹窗）
  document.addEventListener('click', (e) => {
    const link = e.target.closest('a[href$="resume.pdf"][download]');
    if (!link || link.hasAttribute('data-download-direct')) return;
    e.preventDefault();
    openTip(link.getAttribute('href'));
  });

  confirmBtn?.addEventListener('click', () => {
    startDownload();
    closeTip();
  });

  overlay.addEventListener('click', (e) => {
    if (e.target.closest('[data-download-close]')) closeTip();
  });

  document.addEventListener('keydown', (e) => {
    if (!open) return;
    if (e.key === 'Escape') {
      closeTip();
      return;
    }
    if (e.key !== 'Tab') return;
    const items = focusables();
    if (!items.length) return;
    const first = items[0];
    const last = items[items.length - 1];
    if (e.shiftKey && document.activeElement === first) {
      e.preventDefault();
      last.focus();
    } else if (!e.shiftKey && document.activeElement === last) {
      e.preventDefault();
      first.focus();
    }
  });
}

initCounters();
initTabs();
initProjects();
initCertLightbox();
initNav();
initScrollFx();
initTimelineDots();
initThanksModal();
initWechatModal();
initDownloadTip();
initCharacter();

// ---------- 首屏加载层：资源就绪后再揭开页面 ----------
// 加载层本身内联在 index.html（无外部 CSS 也能先显示）；这里在样式、字体、首屏图与脚本都就绪后
// 给 <html> 加 .page-ready，加载层淡出同时才播放入场动画，避免先闪出未套样式/未填内容的骨架。
const rootEl = document.documentElement;
const bootStart = performance.now();
const MIN_LOADER_MS = 420; // 最低展示时长：本地秒开时也保留清晰的「加载 → 揭示」过渡
let revealStarted = false;

function revealPage() {
  if (revealStarted) return;
  revealStarted = true;
  clearTimeout(window.__bootFailsafe);
  rootEl.classList.add('page-ready');
  rootEl.classList.add('app-ready');
  document.dispatchEvent(new Event('page:ready'));
  initReveal();
  const loader = document.getElementById('page-loader');
  if (!loader) return;
  if (REDUCED) {
    loader.remove();
    return;
  }
  // 等透明度过渡结束（420ms）再移出 DOM，期间保持 pointer-events: none
  setTimeout(() => loader.remove(), 480);
}

const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const fontsReady = document.fonts?.ready
  ? Promise.race([document.fonts.ready.catch(() => {}), wait(1400)])
  : Promise.resolve();
const pageLoaded = document.readyState === 'complete'
  ? Promise.resolve()
  : new Promise((resolve) => addEventListener('load', resolve, { once: true }));
Promise.all([
  pageLoaded,
  fontsReady,
  wait(Math.max(0, MIN_LOADER_MS - (performance.now() - bootStart))),
]).then(revealPage);
// 主资源异常卡住时也撤回加载层（确保任何情况下页面最终都会揭示）
window.__bootFailsafe = setTimeout(() => {
  if (!revealStarted) revealPage();
  else document.getElementById('page-loader')?.remove();
}, 9000);
