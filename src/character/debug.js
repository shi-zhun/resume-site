/**
 * 调试覆盖层 —— 仅在 ?debug=1 时由 character/index.js 动态加载。
 * 只读 state/map，写配置通过 __characterDebug.update / reset。
 */

const dbg = window.__characterDebug;
if (!dbg) throw new Error('debug.js 需要 __characterDebug（请用 ?debug=1 打开）');

const IN =
  'background:#2b2b33;color:#e8e8ec;border:1px solid #3a3a46;border-radius:4px;padding:2px 4px;width:60px;font:inherit';

const GLOBALS = [
  { path: ['interaction', 'greetRate'], label: 'greetRate', hint: '招呼视频播放倍速（1=原速，1.25=快25%）', step: 0.05 },
  { path: ['interaction', 'reach'], label: 'reach', hint: '指针增益（只影响死区判定尺度）', step: 0.01 },
  { path: ['interaction', 'dead'], label: 'dead', hint: '死区阈值：归一化半径小于它回正面', step: 0.01 },
  { path: ['interaction', 'deadHold'], label: 'deadHold', hint: '死区缓冲（ms）：停留超过它才回正面，快速穿过不回正', step: 10 },
  { path: ['interaction', 'idleDelay'], label: 'idleDelay', hint: '静止多久进待机（ms）', step: 10 },
  { path: ['interaction', 'smooth'], label: 'smooth', hint: '角度跟随阻尼（秒）；0=直接跟手', step: 0.01 },
  { path: ['interaction', 'seamFade'], label: 'seamFade', hint: '跨接缝叠化时长（秒）；0=硬切', step: 0.01 },
  { path: ['look', 'baseRate'], label: 'baseRate', hint: '追踪 seek 速度（秒素材/秒）', step: 0.1 },
  { path: ['look', 'returnRate'], label: 'returnRate', hint: '回正 seek 速度（秒素材/秒）', step: 1 },
  { path: ['look', 'epsilon'], label: 'epsilon', hint: '回待机起点时的到达容差（秒）', step: 0.01 },
  { path: ['look', 'seamHold'], label: 'seamHold', hint: '跨接缝回差（度），越大越不易在边界来回切', step: 0.5 },
  { path: ['look', 'front'], label: 'front', hint: '死区 / 未命中时的正面帧（秒）', step: 0.01 },
  { path: ['look', 'idle', 'from'], label: 'idleFrom', hint: '待机起点（秒）', step: 0.01 },
  { path: ['look', 'idle', 'to'], label: 'idleTo', hint: '待机终点（秒）', step: 0.01 },
  { path: ['look', 'idle', 'rate'], label: 'idleRate', hint: '待机播放倍率', step: 0.01 },
];

const canvas = document.createElement('canvas');
canvas.style.cssText = 'position:fixed;inset:0;z-index:9999;pointer-events:none';
document.body.appendChild(canvas);
const ctx = canvas.getContext('2d');

const hud = document.createElement('div');
hud.style.cssText = [
  'position:fixed',
  'left:14px',
  'top:14px',
  'z-index:10000',
  'width:620px',
  'max-height:calc(100vh - 28px)',
  'overflow:auto',
  'padding:12px 14px',
  'border-radius:10px',
  'background:rgba(20,20,24,.92)',
  'color:#e8e8ec',
  'font:12px/1.55 ui-monospace,SFMono-Regular,Menlo,Consolas,monospace',
  'box-shadow:0 12px 34px rgba(0,0,0,.28)',
].join(';');
hud.innerHTML = `
  <div style="font-size:13px;font-weight:600;margin-bottom:6px">互动调试 · 闭环角度 → 目标帧</div>
  <pre id="dbg-live" style="margin:0 0 8px;white-space:pre-wrap"></pre>
  <details open style="margin-bottom:6px">
    <summary style="cursor:pointer;color:#9db2ff">全局参数</summary>
    <div id="dbg-global" style="margin-top:6px"></div>
    <label style="display:flex;align-items:center;gap:6px;margin-top:4px" title="回正落点：指针静止/离开/进死区时线性就近回正到这里（不绕环）">
      <span style="width:74px;color:#9db2ff">rests</span>
      <input style="${IN.replace('width:60px', 'width:180px')}" id="dbg-rests" type="text" placeholder="1.0, 8.6, 12.2" />
      <span style="color:#8a8a94;font-size:10.5px">回正正面帧秒数，逗号分隔</span>
    </label>
  </details>
  <details open style="margin-bottom:6px">
    <summary style="cursor:pointer;color:#9db2ff">方向环关键帧 · 角度 / 秒数 / 速度</summary>
    <div style="color:#8a8a94;font-size:10.5px;margin:5px 0">
      [角度°, 素材秒数, 速度倍率(可省略)] · 相邻两帧沿方向环（ring 区间）较短方向插值 ·
      8 个方向首尾连续闭环，不再需要接缝（同角度写两行仍作为断点，由回正中转）
    </div>
    <table id="dbg-keys" style="border-collapse:collapse;width:100%;font-size:11px"></table>
    <button id="dbg-add" style="background:#2b2b33;color:#e8e8ec;border:1px solid #3a3a46;border-radius:5px;padding:3px 8px;cursor:pointer;font:inherit;margin-top:5px">+ 添加关键帧</button>
    <div id="dbg-warn" style="color:#ff8a8a;font-size:10.5px;margin-top:4px"></div>
  </details>
  <div style="display:flex;gap:8px;margin-top:8px">
    <button id="dbg-copy" style="background:#2b2b33;color:#e8e8ec;border:1px solid #3a3a46;border-radius:6px;padding:5px 10px;cursor:pointer;font:inherit">复制配置</button>
    <button id="dbg-reset" style="background:#2b2b33;color:#e8e8ec;border:1px solid #3a3a46;border-radius:6px;padding:5px 10px;cursor:pointer;font:inherit">重置</button>
    <span id="dbg-tip" style="color:#8a8a94;align-self:center"></span>
  </div>
  <div style="margin-top:8px;color:#9a9aa4;font-size:11px">
    扇区 = 相邻关键帧之间的角度区间 · 蓝=当前所在区间 · 橙虚线=接缝 · 圆点=关键帧 · 红圈=死区 · 灰虚线=满幅
  </div>`;
document.body.appendChild(hud);

const liveEl = hud.querySelector('#dbg-live');
const globalEl = hud.querySelector('#dbg-global');
const keysEl = hud.querySelector('#dbg-keys');
const restsEl = hud.querySelector('#dbg-rests');
const warnEl = hud.querySelector('#dbg-warn');
const tipEl = hud.querySelector('#dbg-tip');

function getIn(obj, path) {
  let cur = obj;
  for (const k of path) cur = cur?.[k];
  return cur;
}
function patchFor(path, value) {
  const out = {};
  let cur = out;
  for (let i = 0; i < path.length - 1; i++) {
    cur[path[i]] = {};
    cur = cur[path[i]];
  }
  cur[path[path.length - 1]] = value;
  return out;
}

globalEl.innerHTML = GLOBALS.map((g) => `
  <label style="display:flex;align-items:center;gap:6px" title="${g.hint}">
    <span style="width:74px;color:#9db2ff">${g.label}</span>
    <input style="${IN}" data-global="${g.label}" type="number" step="${g.step}" />
    <span style="color:#8a8a94;font-size:10.5px">${g.hint}</span>
  </label>`).join('');

const globalByLabel = new Map(GLOBALS.map((g) => [g.label, g]));
globalEl.addEventListener('input', (e) => {
  const label = e.target.dataset.global;
  const g = label ? globalByLabel.get(label) : null;
  const v = +e.target.value;
  if (!g || !Number.isFinite(v)) return;
  dbg.update(patchFor(g.path, v));
  updateWarn();
});

restsEl.addEventListener('input', (e) => {
  const parts = e.target.value.split(/[,，\s]+/).map((s) => s.trim()).filter(Boolean);
  if (!parts.length) return;
  const vals = parts.map(Number);
  if (vals.some((v) => !Number.isFinite(v))) return;
  dbg.update({ look: { rests: vals } });
  updateWarn();
});

function readKeys() {
  return dbg.config.look.keys.map((k) => [...k]);
}

function renderKeys() {
  const keys = readKeys();
  keysEl.innerHTML = `
    <tr style="text-align:left;color:#9a9aa4">
      <th>#</th>
      <th title="指针角度，单位度；0° 正右、逆时针为正；同角度两行 = 接缝">角度°</th>
      <th title="该角度对应的 look.mp4 秒数">秒数</th>
      <th title="靠近这个方向时的转头速度倍率，留空 = 1">速度</th>
      <th></th>
    </tr>` + keys.map((k, i) => {
      const seam = i > 0 && Math.abs(+k[0] - +keys[i - 1][0]) < 1e-9;
      return `
      <tr style="border-top:1px solid #303038;${seam ? 'background:rgba(186,117,23,.16)' : ''}" data-key-row="${i}"${seam ? ' title="接缝：跨过它时由回正逻辑中转"' : ''}>
        <td style="padding:2px 4px;color:${seam ? '#f0b35a' : '#8a8a94'}">${i + 1}${seam ? ' 缝' : ''}</td>
        <td style="padding:2px 2px"><input style="${IN}" data-index="${i}" data-field="angle" type="number" step="1" /></td>
        <td style="padding:2px 2px"><input style="${IN}" data-index="${i}" data-field="time" type="number" step="0.01" /></td>
        <td style="padding:2px 2px"><input style="${IN.replace('width:60px', 'width:46px')}" data-index="${i}" data-field="speed" type="number" step="0.1" placeholder="1" title="留空 = 1" /></td>
        <td style="padding:2px 2px"><button data-del="${i}" style="background:#2b2b33;color:#e8e8ec;border:1px solid #3a3a46;border-radius:4px;padding:1px 6px;cursor:pointer;font:inherit">删</button></td>
      </tr>`;
    }).join('');
  keys.forEach((k, i) => {
    const row = keysEl.querySelector(`[data-key-row="${i}"]`);
    row.querySelector('[data-field="angle"]').value = k[0];
    row.querySelector('[data-field="time"]').value = k[1];
    row.querySelector('[data-field="speed"]').value = k[2] == null ? '' : k[2];
  });
}

keysEl.addEventListener('input', (e) => {
  const idx = +e.target.dataset.index;
  const field = e.target.dataset.field;
  if (!field || !Number.isFinite(idx)) return;
  const keys = readKeys();
  if (!keys[idx]) return;
  const v = +e.target.value;
  if (e.target.value.trim() !== '' && !Number.isFinite(v)) return;
  if (field === 'angle') {
    if (e.target.value.trim() === '') return;
    keys[idx][0] = v;
  } else if (field === 'time') {
    if (e.target.value.trim() === '') return;
    keys[idx][1] = v;
  } else if (field === 'speed') {
    if (e.target.value.trim() === '') {
      if (keys[idx].length >= 3) keys[idx].splice(2, 1);
    } else {
      if (!(v > 0)) return;
      keys[idx][2] = v;
    }
  }
  dbg.update({ look: { keys } });
  updateWarn();
});

keysEl.addEventListener('click', (e) => {
  const del = e.target.dataset?.del;
  if (del == null) return;
  const keys = readKeys();
  keys.splice(+del, 1);
  dbg.update({ look: { keys } });
  renderKeys();
  updateWarn();
});

hud.querySelector('#dbg-add').addEventListener('click', () => {
  const keys = readKeys();
  const last = keys[keys.length - 1];
  const angle = last ? ((+last[0] + 45) % 360) : 0;
  keys.push([angle, dbg.config.look.front]);
  dbg.update({ look: { keys } });
  renderKeys();
  updateWarn();
});

function updateWarn() {
  const w = dbg.map.warnings || [];
  warnEl.textContent = w.length ? `⚠ ${w.join('；')}` : '';
}

function syncInputs() {
  const c = dbg.config;
  for (const g of GLOBALS) {
    const el = globalEl.querySelector(`[data-global="${g.label}"]`);
    if (el) el.value = getIn(c, g.path);
  }
  restsEl.value = (c.look.rests || []).join(', ');
  renderKeys();
  updateWarn();
}

function buildConfigCode() {
  const c = dbg.config;
  const keys = c.look.keys.map((k) => {
    const tail = k[2] != null ? `, ${k[2]}` : '';
    return `    [${k[0]}, ${k[1]}${tail}],`;
  }).join('\n');
  const i = c.interaction;
  return [
    `export const LOOK_CONFIG = {`,
    `  front: ${c.look.front},`,
    `  baseRate: ${c.look.baseRate},`,
    `  returnRate: ${c.look.returnRate},`,
    `  epsilon: ${c.look.epsilon},`,
    `  seamHold: ${c.look.seamHold},`,
    `  idle: { from: ${c.look.idle.from}, to: ${c.look.idle.to}, rate: ${c.look.idle.rate} },`,
    `  ring: { from: ${c.look.ring.from}, to: ${c.look.ring.to} },`,
    `  rests: [${(c.look.rests || []).join(', ')}],`,
    `  keys: [`,
    keys,
    `  ],`,
    `};`,
    ``,
    `export const INTERACTION_CONFIG = {`,
    `  greetRate: ${i.greetRate},`,
    `  reach: ${i.reach},`,
    `  dead: ${i.dead},`,
    `  deadHold: ${i.deadHold},`,
    `  idleDelay: ${i.idleDelay},`,
    `  smooth: ${i.smooth},`,
    `  seamFade: ${i.seamFade},`,
    `};`,
  ].join('\n');
}

hud.querySelector('#dbg-copy').addEventListener('click', async () => {
  try {
    await navigator.clipboard.writeText(buildConfigCode());
    tipEl.textContent = '已复制配置代码';
  } catch {
    tipEl.textContent = '复制失败，可从控制台 __characterDebug.config 取';
  }
  setTimeout(() => (tipEl.textContent = ''), 2400);
});

hud.querySelector('#dbg-reset').addEventListener('click', () => {
  dbg.reset();
  syncInputs();
  tipEl.textContent = '已恢复初始配置';
  setTimeout(() => (tipEl.textContent = ''), 1600);
});

syncInputs();

function fit() {
  const dpr = window.devicePixelRatio || 1;
  canvas.width = Math.round(innerWidth * dpr);
  canvas.height = Math.round(innerHeight * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}
fit();
addEventListener('resize', fit);

function polar(cx, cy, radius, deg) {
  const rad = (deg * Math.PI) / 180;
  return [cx + Math.cos(rad) * radius, cy - Math.sin(rad) * radius];
}

function drawWedge(cx, cy, radius, a0, a1) {
  ctx.beginPath();
  ctx.moveTo(cx, cy);
  const steps = Math.max(1, Math.ceil(Math.abs(a1 - a0) / 3));
  for (let i = 0; i <= steps; i++) {
    const a = a0 + ((a1 - a0) * i) / steps;
    const [x, y] = polar(cx, cy, radius, a);
    ctx.lineTo(x, y);
  }
  ctx.closePath();
}

function ring(cx, cy, radius, color, dash) {
  ctx.save();
  ctx.setLineDash(dash || []);
  ctx.strokeStyle = color;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.arc(cx, cy, radius, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();
}

function draw() {
  requestAnimationFrame(draw);
  const s = dbg.state;
  const map = dbg.map;
  ctx.clearRect(0, 0, innerWidth, innerHeight);

  const hx = s.head.x;
  const hy = s.head.y;
  const reachPx = s.reachPx;
  const reach = s.interaction.reach;
  const rFull = reachPx / reach;
  const rDead = reachPx * (s.interaction.dead / reach);
  const rDraw = rFull * 1.35;
  const keys = map.keys || [];
  const n = keys.length;
  const focus = s.target && s.target.segment != null ? s.target.segment : null;

  for (let i = 0; i < n && n > 1; i++) {
    const a = keys[i];
    const b = keys[(i + 1) % n];
    const start = a.angle;
    const end = i === n - 1 ? b.angle + 360 : b.angle;
    if (end - start < 1e-9) continue; // 同角度接缝段，不画
    const active = i === focus;
    ctx.fillStyle = active ? 'rgba(107,138,253,.24)' : i % 2 === 0 ? 'rgba(29,158,117,.10)' : 'rgba(136,135,128,.08)';
    drawWedge(hx, hy, rDraw, start, end);
    ctx.fill();
    ctx.strokeStyle = active ? 'rgba(107,138,253,.55)' : 'rgba(60,60,70,.28)';
    ctx.lineWidth = active ? 1.1 : 0.8;
    for (const deg of [start, end]) {
      const [x, y] = polar(hx, hy, rDraw, deg);
      ctx.beginPath();
      ctx.moveTo(hx, hy);
      ctx.lineTo(x, y);
      ctx.stroke();
    }
    const mid = (start + end) / 2;
    const [lx, ly] = polar(hx, hy, rFull * 1.08, mid);
    ctx.font = '12px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineWidth = 3.5;
    ctx.strokeStyle = 'rgba(255,255,255,.95)';
    ctx.strokeText(`${Math.round(a.angle)}°`, lx, ly);
    ctx.fillStyle = active ? '#3b5bdb' : '#3a3a42';
    ctx.fillText(`${Math.round(a.angle)}°`, lx, ly);
  }

  // 接缝：橙色虚线径向标出（同角度关键帧处）
  for (let i = 0; i < n; i++) {
    if (!keys[i].cutStart) continue;
    const [sx, sy] = polar(hx, hy, rFull * 0.25, keys[i].angle);
    const [ex, ey] = polar(hx, hy, rDraw, keys[i].angle);
    ctx.save();
    ctx.setLineDash([4, 4]);
    ctx.strokeStyle = 'rgba(216,90,48,.8)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(sx, sy);
    ctx.lineTo(ex, ey);
    ctx.stroke();
    ctx.restore();
  }

  for (let i = 0; i < n; i++) {
    const k = keys[i];
    if (k.cutStart) continue; // 同角度第二帧不重复画点
    const [kx, ky] = polar(hx, hy, rFull * 1.18, k.angle);
    ctx.beginPath();
    ctx.arc(kx, ky, 2.5, 0, Math.PI * 2);
    ctx.fillStyle = i === focus ? '#3b5bdb' : '#888780';
    ctx.fill();
  }

  if (s.active) {
    const [px, py] = polar(hx, hy, rFull * 1.3, s.angle);
    ctx.save();
    ctx.setLineDash([4, 4]);
    ctx.strokeStyle = 'rgba(60,60,70,.35)';
    ctx.beginPath();
    ctx.moveTo(hx, hy);
    ctx.lineTo(px, py);
    ctx.stroke();
    ctx.restore();
  }
  if (s.pointer.cx || s.pointer.cy) {
    ctx.fillStyle = '#e24b4a';
    ctx.beginPath();
    ctx.arc(s.pointer.cx, s.pointer.cy, 4, 0, Math.PI * 2);
    ctx.fill();
  }

  ring(hx, hy, rFull, 'rgba(60,60,70,.45)', [5, 4]);
  ring(hx, hy, rDead, 'rgba(220,60,60,.75)');

  ctx.fillStyle = '#444441';
  ctx.beginPath();
  ctx.arc(hx, hy, 3, 0, Math.PI * 2);
  ctx.fill();

  const want = s.target;
  let targetText = '—（无追踪目标）';
  if (want) {
    if (want.rest) {
      targetText = `rest（回正；落点见 rests，front=${want.time.toFixed(2)}s）`;
    } else if (want.segment != null && n > 1) {
      const a = keys[want.segment];
      const b = keys[(want.segment + 1) % n];
      targetText = `${want.time.toFixed(2)}s @ ${Math.round(a.angle)}°→${Math.round(b.angle)}°（k ${want.k?.toFixed(2) ?? '-'}，speed ${want.rate}）`;
    } else {
      targetText = `front ${want.time.toFixed(2)}s`;
    }
  }
  const lines = [
    `mode=${s.mode}  phase=${s.phase}  active=${s.active}`,
    `deg=${s.angle.toFixed(1)}°  pointer nx=${s.pointer.nx.toFixed(3)} ny=${s.pointer.ny.toFixed(3)}  px=(${s.pointer.cx}, ${s.pointer.cy})`,
    `head=(${hx.toFixed(0)}, ${hy.toFixed(0)})  reachPx=${reachPx.toFixed(0)}  rFull=${rFull.toFixed(0)}px  rDead=${rDead.toFixed(0)}px`,
    `target=${targetText}`,
    `cur=${s.cur.toFixed(2)}s  look=${s.lookTime.toFixed(2)}s  paused=${s.lookPaused}  playbackRate=${s.playbackRate}`,
    `keys=${n}  rests=[${map.rests.join(',')}]  period=${map.period ? map.period.toFixed(2) + 's' : '—'}  warnings=${(map.warnings || []).length}`,
  ];
  liveEl.textContent = lines.join('\n');
}

draw();
