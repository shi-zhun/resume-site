/**
 * look 视频的播放头控制器。
 * 四类动作，互不混在一起：
 *   1. 待机（idle）：原生播放 idle [from, to] 区间并循环；
 *   2. 追踪（track）：沿时间圆环的较短方向限速追角度映射出的目标帧；
 *   3. 回正（returning / front）：指针静止、离开或进死区时，按 rests 线性就近选一张正面帧，
 *      沿素材直线扫过去（不跨片尾绕环、不经过其他方向），到位后进待机或停在正面；
 *   4. 跨接缝（transit）：跨过 keys 里同角度的断点时，先线性回到旧侧正面帧，再切到新侧正面帧，
 *      然后继续追踪 —— 不在旧/新两段之间做环形长扫。
 */

import { wrapTime, wrapRing, ringDelta, ringSpan, nearestRest, isSeamCrossing } from './pose-map.js';

export class LookScrubber {
  constructor(video, map) {
    this.video = video;
    this.map = map;
    this.phase = 'idle'; // idle | track | returning | front | transit
    this.time = map.idle.from;
    this.rate = 1;
    this.segment = null;
    this.restTarget = null;
    this.returnMode = 'idle'; // idle | hold（死区停正面）
    this.transit = null;
    this.entry = false; // 从正面/待机段起步进入方向环：沿时间轴直线进入，不做环形回绕
    this.onJump = null; // 跨接缝切到新侧前的回调（给叠化层抓旧帧）
  }

  setMap(map) {
    this.map = map;
    const d = this.period();
    if (d) this.time = Math.min(Math.max(this.time, 0), d);
    if (this.phase === 'track') {
      const n = map.keys.length;
      if (this.segment == null || this.segment >= n) this.segment = null;
    }
  }

  period() {
    if (this.map.period > 0) return this.map.period;
    const d = this.video.duration;
    return Number.isFinite(d) && d > 0 ? d : null;
  }

  get state() {
    return { phase: this.phase, time: this.time, rate: this.rate, segment: this.segment };
  }

  /** 绝对时间 seek（回正 / 待机 / 正面，不环绕） */
  seek(time, force = false) {
    const d = this.period();
    const t = d ? Math.min(Math.max(wrapTime(time, d), 0), d) : time;
    this.time = t;
    if (force || Math.abs(this.video.currentTime - t) > 0.018) {
      try {
        this.video.currentTime = t;
      } catch {
        /* 视频还没元数据时忽略，下一帧会再试 */
      }
    }
  }

  /** 方向环内 seek（只在 ring 区间内环绕，不跨到片头正面段） */
  seekRing(time, force = false) {
    this.seek(wrapRing(this.map, time), force);
  }

  pause() {
    try {
      this.video.pause();
    } catch {
      /* noop */
    }
  }

  playSafe() {
    const p = this.video.play();
    if (p && typeof p.catch === 'function') p.catch(() => {});
  }

  enterIdle() {
    const { from, rate } = this.map.idle;
    this.phase = 'idle';
    this.rate = 1;
    this.segment = null;
    this.restTarget = null;
    this.transit = null;
    this.entry = false;
    this.time = from;
    try {
      this.video.playbackRate = rate;
      this.video.currentTime = from;
    } catch {
      /* noop */
    }
    this.playSafe();
  }

  keepIdleAlive() {
    const { from, to, rate } = this.map.idle;
    this.time = this.video.currentTime;
    if (this.video.ended || this.video.currentTime >= to) {
      this.time = from;
      try {
        this.video.currentTime = from;
      } catch {
        /* noop */
      }
    }
    if (this.video.playbackRate !== rate) {
      try {
        this.video.playbackRate = rate;
      } catch {
        /* noop */
      }
    }
    if (this.video.paused) this.playSafe();
  }

  wake(target) {
    // 从当前画面平滑起步（不瞬间跳到目标帧）：暂停当前帧，从它开始限速追
    const vt = this.video.currentTime;
    if (Number.isFinite(vt)) this.time = vt;
    try {
      this.video.pause();
      this.video.playbackRate = 1;
    } catch {
      /* noop */
    }
    const ring = this.map.ring;
    const span = ringSpan(this.map);
    this.entry = span > 0 && !!ring && (this.time < ring.from - 1e-6 || this.time > ring.to + 1e-6);
    this.phase = 'track';
    this.rate = target.rate || 1;
    this.segment = target.segment ?? null;
    this.transit = null;
    this.restTarget = null;
    this.returnMode = 'idle';
  }

  startReturning(mode) {
    this.phase = 'returning';
    this.returnMode = mode;
    this.restTarget = nearestRest(this.map, this.time);
    this.segment = null;
    this.transit = null;
    this.entry = false;
  }

  runReturning(dt) {
    const diff = this.restTarget - this.time;
    if (Math.abs(diff) <= this.map.epsilon) {
      this.finishReturning(true);
      return;
    }
    const step = (this.map.returnRate || this.map.baseRate) * this.rate * dt;
    if (Math.abs(diff) <= step) {
      this.finishReturning(true);
      return;
    }
    this.seek(this.time + Math.sign(diff) * step);
  }

  finishReturning(atTarget) {
    if (atTarget) this.seek(this.restTarget, true);
    if (this.returnMode === 'hold') {
      this.pause();
      this.rate = 1;
      this.phase = 'front';
      this.restTarget = null;
    } else {
      this.enterIdle();
    }
  }

  startTransit(target) {
    this.phase = 'transit';
    this.entry = false;
    this.transit = {
      oldRest: nearestRest(this.map, this.time),
      target,
      rate: target.rate || 1,
    };
    this.segment = null;
  }

  /**
   * @param {number} dt 秒
   * @param {{time:number, rate:number, segment?:number, rest?:boolean}|null} target 角度采样结果
   * @param {boolean} active 指针是否在互动中
   */
  update(dt, target, active) {
    // ---------- 待机 ----------
    if (this.phase === 'idle') {
      this.keepIdleAlive();
      if (!active || !target) return;
      if (target.rest) {
        this.startReturning('hold');
        this.runReturning(dt);
        return;
      }
      this.wake(target);
      return;
    }

    // ---------- 死区停在正面 ----------
    if (this.phase === 'front') {
      if (!active || !target) {
        this.enterIdle();
        return;
      }
      if (target.rest) return;
      this.wake(target);
      return;
    }

    // ---------- 跨接缝中转 ----------
    if (this.phase === 'transit') {
      if (!active || !target || target.rest) {
        this.startReturning(active && target && target.rest ? 'hold' : 'idle');
        this.runReturning(dt);
        return;
      }
      const tr = this.transit;
      tr.target = target;
      tr.rate = target.rate || 1;
      const diff = tr.oldRest - this.time;
      const step = this.map.baseRate * tr.rate * dt;
      if (Math.abs(diff) <= Math.max(step, 1e-4)) {
        // 旧侧已回到正面 → 直接切到新侧正面（两张都是正面帧），继续追踪
        this.seek(tr.oldRest, true);
        const newRest = nearestRest(this.map, target.time);
        // 两张正面帧画面不同，硬切会闪；切前通知外层抓旧帧做叠化
        if (typeof this.onJump === 'function') this.onJump();
        this.seek(newRest, true);
        this.phase = 'track';
        this.rate = target.rate || 1;
        this.segment = target.segment ?? null;
        this.transit = null;
        return;
      }
      this.seek(this.time + Math.sign(diff) * step);
      return;
    }

    // ---------- 回正中 ----------
    if (this.phase === 'returning') {
      if (active && target && !target.rest) {
        this.wake(target);
        return;
      }
      if (active && target && target.rest) {
        this.returnMode = 'hold';
      } else if (!active || !target) {
        if (this.returnMode !== 'idle') {
          this.restTarget = nearestRest(this.map, this.time);
          this.returnMode = 'idle';
        }
      }
      this.runReturning(dt);
      return;
    }

    // ---------- 追踪 ----------
    if (!active || !target || target.rest) {
      this.startReturning(active && target && target.rest ? 'hold' : 'idle');
      this.runReturning(dt);
      return;
    }

    if (!this.entry && this.segment != null && target.segment !== this.segment && isSeamCrossing(this.map, this.segment, target.segment)) {
      // 接缝回差：越过接缝超过 seamHold 才中转，避免指针在边界抖动时反复切帧
      const keys = this.map.keys;
      const hold = +this.map.seamHold || 0;
      const seamSeg = keys[target.segment]?.cutStart
        ? target.segment
        : keys[this.segment]?.cutStart
          ? this.segment
          : null;
      if (seamSeg != null && hold > 0 && Number.isFinite(target.angle)) {
        const seamAngle = keys[seamSeg].angle;
        let d = (((target.angle - seamAngle) % 360) + 360) % 360;
        if (d > 180) d -= 360;
        const forward = target.segment === seamSeg;
        if (forward ? d < hold : d > -hold) return;
      }
      this.startTransit(target);
      return;
    }

    this.segment = target.segment ?? null;
    this.rate = target.rate || 1;
    if (this.entry) {
      // 从正面/待机段起步：沿时间轴直线进入方向环再到位，不做环形回绕（避免边界换帧闪一下）
      const rate = Math.max(this.map.returnRate || this.map.baseRate, this.map.baseRate * this.rate);
      const step = rate * dt;
      const diff = target.time - this.time;
      if (Math.abs(diff) <= step) {
        this.seek(target.time);
        this.entry = false;
      } else this.seek(this.time + Math.sign(diff) * step);
      return;
    }
    const step = this.map.baseRate * this.rate * dt;
    const diff = ringDelta(this.map, this.time, target.time);
    if (Math.abs(diff) <= step) this.seek(target.time);
    else this.seekRing(this.time + Math.sign(diff) * step);
  }
}
