/**
 * 纯函数层：闭环「指针角度 → 素材目标帧」映射，加回正落点查询。
 * 不依赖 DOM，可在 Node 里直接测试。
 *
 * 角度圆环（0°→360°）与素材时间之间建立分段线性映射：
 * 相邻关键帧之间沿时间圆环的较短方向插值；同一角度出现两条关键帧时视为「接缝」
 * （素材里没有直接过渡的两段），采样不会跨越它做插值，跨接缝交给 scrubber 的回正逻辑。
 */

const norm360 = (deg) => ((deg % 360) + 360) % 360;
const clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);

/** 时间圆环上 from → to 的较短有符号差值，范围 (-period/2, period/2] */
export function cyclicDelta(from, to, period) {
  if (!(period > 0) || !Number.isFinite(period)) return to - from;
  let d = (((to - from) % period) + period) % period;
  if (d > period / 2) d -= period;
  return d;
}

/** 把时间归位到 [0, period) */
export function wrapTime(time, period) {
  if (!(period > 0) || !Number.isFinite(period)) return time;
  return ((time % period) + period) % period;
}

/** 方向环的时长（秒）；无 ring 配置时退回整段素材时长 */
export function ringSpan(map) {
  const from = map?.ring?.from ?? 0;
  const to = map?.ring?.to ?? map?.period ?? 0;
  return Number.isFinite(to) && Number.isFinite(from) ? to - from : 0;
}

/** 把时间归位到方向环 [ring.from, ring.to)；环外的正面/待机段不受影响 */
export function wrapRing(map, time) {
  const span = ringSpan(map);
  if (!(span > 0)) return time;
  const from = map.ring.from;
  return from + wrapTime(time - from, span);
}

/** 方向环上 from → to 的较短有符号差（秒） */
export function ringDelta(map, from, to) {
  const span = ringSpan(map);
  if (!(span > 0)) return to - from;
  return cyclicDelta(from - map.ring.from, to - map.ring.from, span);
}

/** 线性就近的回正落点：按普通差值挑最近的 rest（不跨片尾绕环） */
export function nearestRest(map, time) {
  const rests = map.rests || [];
  if (!rests.length) return map.front;
  let best = rests[0];
  let bestD = Math.abs(rests[0] - time);
  for (let i = 1; i < rests.length; i++) {
    const d = Math.abs(rests[i] - time);
    if (d < bestD) {
      best = rests[i];
      bestD = d;
    }
  }
  return best;
}

/**
 * 编译配置。duration = look 视频时长（秒）；已知时长时时间按圆环插值。
 * 坏条目跳过并写入 warnings（调试面板显示）。
 */
export function compilePoseMap(raw, duration) {
  const front = Number.isFinite(+raw?.front) ? +raw.front : 0;
  const baseRate = +raw?.baseRate > 0 ? +raw.baseRate : 9;
  const returnRate = +raw?.returnRate > 0 ? +raw.returnRate : null;
  const epsilon = +raw?.epsilon > 0 ? +raw.epsilon : 0.07;
  const seamHold = Number.isFinite(+raw?.seamHold) && +raw.seamHold >= 0 ? +raw.seamHold : 2.5;
  const period = Number.isFinite(+duration) && +duration > 0 ? +duration : null;
  const idleRaw = raw?.idle || {};
  const idle = {
    from: Number.isFinite(+idleRaw.from) ? +idleRaw.from : 0,
    to: Number.isFinite(+idleRaw.to) ? +idleRaw.to : 0,
    rate: +idleRaw.rate > 0 ? +idleRaw.rate : 1,
  };

  const warnings = [];
  // 方向环：只圈素材里「连续环视」那一段，片头的正面/打招呼段不参与角度插值
  const ringRaw = raw?.ring || {};
  let ringFrom = Number.isFinite(+ringRaw.from) ? +ringRaw.from : 0;
  let ringTo = Number.isFinite(+ringRaw.to) ? +ringRaw.to : period ?? 0;
  if (!(ringTo > ringFrom)) {
    if (ringRaw.from != null || ringRaw.to != null) warnings.push('ring 无效，已退回整段素材');
    ringFrom = 0;
    ringTo = period ?? 0;
  }
  if (period) {
    if (ringFrom < 0) {
      warnings.push('ring.from 小于 0，已按 0 处理');
      ringFrom = 0;
    }
    if (ringTo > period + 1e-6) {
      warnings.push(`ring.to ${ringTo} 超出素材时长 ${period.toFixed(2)}s`);
      ringTo = period;
    }
  }
  const ring = { from: ringFrom, to: ringTo };
  const keys = [];
  (raw?.keys || []).forEach((entry, index) => {
    if (!Array.isArray(entry) || entry.length < 2) {
      warnings.push(`keys[${index}] 应为 [角度, 秒数, 速度?]`);
      return;
    }
    const angle = +entry[0];
    const time = +entry[1];
    const speed = entry[2] == null || entry[2] === '' ? 1 : +entry[2];
    if (!Number.isFinite(angle) || !Number.isFinite(time)) {
      warnings.push(`keys[${index}] 角度或秒数无效`);
      return;
    }
    if (!Number.isFinite(speed) || speed <= 0) {
      warnings.push(`keys[${index}] 速度需大于 0`);
      return;
    }
    if (period && (time < 0 || time > period + 1e-6)) {
      warnings.push(`keys[${index}] 秒数 ${time} 超出素材时长 ${period.toFixed(2)}s`);
    }
    keys.push({ angle: norm360(angle), time, speed });
  });
  keys.sort((a, b) => a.angle - b.angle);
  if (keys.length === 1) warnings.push('至少需要 2 个关键帧才能成环');
  const n = keys.length;
  for (let i = 0; i < n; i++) {
    keys[i].cutStart = n > 1 && Math.abs(keys[i].angle - keys[(i - 1 + n) % n].angle) < 1e-9;
  }

  const rests = [];
  (raw?.rests || []).forEach((value, index) => {
    const r = +value;
    if (!Number.isFinite(r)) {
      warnings.push(`rests[${index}] 无效`);
      return;
    }
    if (period && (r < 0 || r > period + 1e-6)) warnings.push(`rests[${index}] 秒数 ${r} 超出素材时长`);
    rests.push(r);
  });
  rests.sort((a, b) => a - b);

  return { front, baseRate, returnRate, epsilon, seamHold, period, idle, ring, rests, keys, warnings };
}

export function frontSample(map) {
  return { time: map.front, rate: 1, rest: true };
}

/**
 * 角度 → 目标
 * 返回 { time, rate, segment, k, rest? }：
 *   time    目标素材帧（秒，已按时长归位）
 *   rate    该角度附近关键帧的速度倍率
 *   segment 所在角度区间的起始关键帧索引（调试画图 / 接缝判定用）
 *   k       在区间内的进度 0~1
 *   rest    true 表示死区 / 无方向目标，需要按 rests 就近回正
 */
export function samplePose(map, deg) {
  const keys = map.keys || [];
  if (!keys.length) return frontSample(map);
  if (keys.length === 1) return { time: wrapRing(map, keys[0].time), rate: keys[0].speed || 1 };

  const d = norm360(deg);
  const n = keys.length;
  let seg = -1;
  let a0 = 0;
  let b0 = 0;
  let t = 0;
  for (let i = 0; i < n; i++) {
    const a = keys[i];
    const b = keys[(i + 1) % n];
    const start = a.angle;
    const end = i === n - 1 ? b.angle + 360 : b.angle;
    if (end - start < 1e-9) continue; // 同角度的接缝段，宽度为 0
    const x = d < start ? d + 360 : d;
    if (x >= start - 1e-9 && x < end - 1e-9) {
      seg = i;
      a0 = start;
      b0 = end;
      t = x;
      break;
    }
  }
  if (seg < 0) {
    // 数值边界兜底：按最后一个有效区间处理
    for (let i = n - 1; i >= 0; i--) {
      const a = keys[i];
      const b = keys[(i + 1) % n];
      const end = i === n - 1 ? b.angle + 360 : b.angle;
      if (end - a.angle > 1e-9) {
        seg = i;
        a0 = a.angle;
        b0 = end;
        t = d < a0 ? d + 360 : d;
        break;
      }
    }
    if (seg < 0) return frontSample(map);
  }
  const a = keys[seg];
  const b = keys[(seg + 1) % n];
  const u = b0 === a0 ? 1 : clamp01((t - a0) / (b0 - a0));
  const delta = ringDelta(map, a.time, b.time);
  const time = wrapRing(map, a.time + delta * u);
  const rate = (u < 0.5 ? a.speed : b.speed) || 1;
  return { time, rate, segment: seg, k: u, angle: d };
}

/**
 * 两个相邻采样是否跨过了接缝（同角度关键帧）：
 * 正常情况下相邻区间索引只差 1；中间夹着宽度为 0 的接缝段时索引会跳 2。
 */
export function isSeamCrossing(map, fromSeg, toSeg) {
  if (fromSeg == null || toSeg == null || fromSeg === toSeg) return false;
  const keys = map.keys || [];
  const n = keys.length;
  if (n < 3) return false;
  // 没有同角度接缝（没有任何 cutStart）时，跨多个区间只是角度跳变，直接沿环追踪，不进回正中转
  if (!keys.some((k) => k.cutStart)) return false;
  const next = (fromSeg + 1) % n;
  const prev = (fromSeg - 1 + n) % n;
  if (toSeg === next || toSeg === prev) return false;
  // 兜底：索引不直接相邻时才视为跨接缝
  return true;
}
