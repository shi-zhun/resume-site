"""把 Milo 一镜到底素材切成页面用的 greet.bin / look.bin / poster.jpg / 影棚背景图。

原始素材 .workbuddy/milo-raw.mp4：720x1280 / 24fps / 15.04s，一镜到底：
  0.00-6.60  打招呼：挥手 → 指向左 → 指向下方 → 收手
  6.60-7.20  正面中心站定（greet 结束、look 开始的连接点）
  7.25-15.04 8 方向连续环视：左上→中上→右上→右中→右下→中下→左下→左中→左上

输出仍是 560x996 / 24fps / 无音轨：
  greet.bin  源帧 0..168（7.04s）—— 到正面中心停留结束
  look.bin   源帧 161..360（8.333s）—— 开头 0..0.6s 是正面中心（待机/回正落点），
             之后是方向环视；局部时间 = 源时间 - 161/24
  poster.jpg 源帧 166（正面中心）

构图：按源素材人物头顶 202、鞋底 1174 对齐到旧 look.mp4 的头顶 76、鞋底 939；
     人物中心 350 对齐到输出中心 280（等比缩放 0.888，不拉伸）。
背景重打光（核心步骤）：
  原素材是暖灰影棚（约 208~220），与全站亮白主题 #fbfbfd 不搭。
  相机固定、背景静止，先在画面里拟合一张平滑影棚底图 P，再用颜色差距/色度/明暗
  做人物实心蒙版；背景替换成近纯白影棚 T（≈ #fbfafc，带 1~2 级极淡渐变），人物本体
  像素保持原样不动，发丝/衣服边缘用「最近人物色 ↔ 最近纯背景色」颜色投影算软 alpha
  再合成到白底。下半身/鞋用「暗色或暖色」轮廓（只用小洞回填，不把两腿/两脚之间
  的背景间隙填进人物），地面阴影沿用原素材的自然阴影形态，按亮度比例重映射到白底。
  同时导出 studio-plate.png（与成片 1:1 的洁净底图）和
  studio-halo.jpg（外扩羽化晕图），供首页首屏与人物舞台无缝衔接。
"""

import os
import subprocess

import imageio_ffmpeg
import numpy as np
from PIL import Image
from scipy import ndimage

FF = imageio_ffmpeg.get_ffmpeg_exe()
RAW = '.workbuddy/milo-raw.mp4'
OUT_DIR = 'public/character'
W, H = 560, 996
FPS = 24

# 源帧区间
LOOK_START = 161  # 6.7083s
GREET_END = 168   # 7.0s（含），greet 到中心停留结束
FRONT_FRAME = 166 # 6.9167s，正面中心帧

# 构图参数（以源素材像素计）
SRC_TOP, SRC_BOTTOM = 202, 1174
SRC_CENTER_X = 350
DST_TOP, DST_BOTTOM = 76, 939
SCALE = (DST_BOTTOM - DST_TOP) / (SRC_BOTTOM - SRC_TOP)
BOX_W = W / SCALE
BOX_H = H / SCALE
BOX_X0 = SRC_CENTER_X - BOX_W / 2
BOX_Y0 = SRC_TOP - DST_TOP / SCALE
BOX = (BOX_X0, BOX_Y0, BOX_X0 + BOX_W, BOX_Y0 + BOX_H)

# 旧 look.mp4 背景参考色（仅用于先把原片整体亮度对齐到旧素材，再做背景重打光）
TARGET_BG = np.array([214.0, 207.9, 207.3], dtype=np.float32)
# 新的影棚白背景（与页面 #fbfbfd 同族，带 1~2 级极淡冷暖过渡）
STUDIO_WHITE = np.array([250.0, 250.0, 252.0], dtype=np.float32)
YS, XS = np.mgrid[0:H, 0:W]
# 地面过渡区间：上半身走颜色投影软抠像，鞋/地面用干净的轮廓蒙版 + 合成柔和接触阴影
FLOOR_W = np.clip((YS - 838) / 42.0, 0, 1)
FLOOR_W = (FLOOR_W * FLOOR_W * (3 - 2 * FLOOR_W)).astype(np.float32)


def read_frames(path):
    gen = imageio_ffmpeg.read_frames(path, pix_fmt='rgb24')
    meta = next(gen)
    w, h = meta['size']
    frames = [np.frombuffer(f, np.uint8).reshape(h, w, 3).copy() for f in gen]
    return meta, frames


def refine(frame):
    im = Image.fromarray(frame).resize((W, H), Image.LANCZOS, box=BOX)
    return np.asarray(im, dtype=np.uint8)


def encode(frames, path, crf=20):
    cmd = [
        FF, '-y', '-loglevel', 'error',
        '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-s', f'{W}x{H}', '-r', str(FPS), '-i', '-',
        '-an', '-c:v', 'libx264', '-preset', 'slow', '-crf', str(crf),
        '-profile:v', 'high', '-pix_fmt', 'yuv420p',
        '-g', '4', '-keyint_min', '4', '-sc_threshold', '0',
        '-f', 'mp4', '-movflags', '+faststart', path,
    ]
    p = subprocess.Popen(cmd, stdin=subprocess.PIPE)
    for f in frames:
        p.stdin.write(np.ascontiguousarray(f, dtype=np.uint8).tobytes())
    p.stdin.close()
    rc = p.wait()
    if rc != 0:
        raise RuntimeError(f'ffmpeg failed {rc}')
    return len(frames)


def studio_target():
    """影棚白目标场：底色近 #fbfbfd，左侧/底部极淡冷灰，右侧极淡暖白，梯度只 1~2 级。"""
    u = XS / (W - 1)
    v = YS / (H - 1)
    T = np.empty((H, W, 3), np.float32)
    T[:] = STUDIO_WHITE
    T[..., 0] += -1.2 * (1 - u) + 0.6 * u - 0.6 * v
    T[..., 1] += -1.0 * (1 - u) + 0.3 * u - 0.45 * v
    T[..., 2] += -0.4 * (1 - u) - 0.15 * u - 0.3 * v
    return np.clip(T, 247, 253)


def fit_smooth_plate(frames):
    """从一组 560x996 帧拟合平滑影棚底图（只用画面边缘背景环，去掉人物/动作干扰）。"""
    stack = frames[::3]
    med = np.median(stack, axis=0)
    ys, xs = np.mgrid[0:H, 0:W]
    u = (xs / (W - 1)) * 2 - 1
    v = (ys / (H - 1)) * 2 - 1
    rng = (np.percentile(stack, 95, axis=0) - np.percentile(stack, 5, axis=0)).mean(axis=2)
    ring = ((xs < 100) | (xs > W - 100) | (ys < 60) | (ys > H - 38)) & (
        ~((xs > 100) & (xs < W - 100) & (ys > 60) & (ys < H - 38))
    ) & (rng < 4)
    deg = 5
    F = np.stack([(u ** i) * (v ** j) for i in range(deg + 1) for j in range(deg + 1 - i)], axis=-1)
    A = F[ring]
    models = []
    for c in range(3):
        b = med[:, :, c][ring]
        wgt = np.ones(len(b), bool)
        for _ in range(5):
            coef, _, _, _ = np.linalg.lstsq(A[wgt], b[wgt], rcond=None)
            r = A @ coef - b
            s = np.median(np.abs(r[wgt])) * 1.4826 + 0.4
            wgt = np.abs(r) < max(1.5, 2.5 * s)
        models.append(coef)
    poly = np.stack([F @ models[c] for c in range(3)], axis=-1)
    res = med - poly
    safe = ((xs < 70) | (xs > W - 70) | (ys < 70) | (ys > H - 45)) & (rng < 5) & (
        np.abs(res).mean(axis=2) < 8
    )
    safe = safe.astype(np.float32)
    sig = 55
    num = np.stack([ndimage.gaussian_filter(res[:, :, c] * safe, sigma=sig) for c in range(3)], axis=-1)
    den = ndimage.gaussian_filter(safe, sigma=sig)
    plate = poly + num / np.maximum(den, 1e-4)[..., None]
    # 最外圈 16px 对齐真实背景像素，避免多项式角点漂移
    dist = np.minimum.reduce([ys, xs, H - 1 - ys, W - 1 - xs]).astype(np.float32)
    wg = np.clip((16 - dist) / 8, 0, 1)[..., None]
    plate = plate * (1 - wg) + med * wg
    return plate.astype(np.float32)


def make_halo(plate, margin=170, sigma=26):
    """把底图向外扩 margin 像素并羽化成可无缝过渡的晕图（中心保持与底图 1:1）。"""
    pad = np.pad(plate, ((margin, margin), (margin, margin), (0, 0)), mode='edge')
    blur = np.stack([ndimage.gaussian_filter(pad[:, :, c], sigma=sigma, mode='nearest') for c in range(3)], axis=-1)
    hh, ww = pad.shape[:2]
    ys, xs = np.mgrid[0:hh, 0:ww]
    dx = np.maximum(0, np.maximum(margin - xs, xs - (margin + W - 1)))
    dy = np.maximum(0, np.maximum(margin - ys, ys - (margin + H - 1)))
    d = np.sqrt(dx * dx + dy * dy)
    wgt = np.clip(d / 40.0, 0, 1)[..., None]
    out = pad * (1 - wgt) + blur * wgt
    dither = np.random.default_rng(3).uniform(-0.5, 0.5, out.shape)
    return np.clip(np.rint(out + dither), 0, 255).astype(np.uint8)


def _fill_small_holes(mask, max_area):
    """只补面积 ≤ max_area 且不接触画面边界的内部小洞（鞋带/高光等），
    避免把两腿/两脚之间的大块背景间隙误当成人物内部填掉。"""
    inv = ~mask
    lbl, n = ndimage.label(inv)
    if n == 0:
        return mask
    sizes = ndimage.sum(inv, lbl, range(1, n + 1))
    border = set(np.unique(np.concatenate([lbl[0], lbl[-1], lbl[:, 0], lbl[:, -1]])))
    fill = np.zeros(n + 1, bool)
    for i, s in enumerate(sizes, 1):
        if s <= max_area and i not in border:
            fill[i] = True
    return mask | fill[lbl]


def relight(fr, P, T):
    """背景重打光：背景替换为影棚白 T，人物保持原像素，边缘用颜色投影算软 alpha 合成。
    鞋/地面单独处理：用完整轮廓蒙版保证鞋面完整清晰，阴影改为柔和合成接触阴影，
    避免原素材灰底上的不规则阴影被抠像带进来显得脏/糊。"""
    fr = fr.astype(np.float32)
    m0 = 16
    outer = np.zeros((H, W), bool)
    outer[:m0] = outer[-m0:] = True
    outer[:, :m0] = outer[:, -m0:] = True
    off = (fr[outer] - P[outer]).mean(axis=0)
    Pf = P + off
    d = np.abs(fr - Pf).mean(axis=2)
    chroma = fr.max(axis=2) - fr.min(axis=2)
    lum = fr.mean(axis=2)
    lumP = Pf.mean(axis=2)
    ratio = lum / np.maximum(lumP, 1)
    R, B = fr[..., 0], fr[..., 2]

    # 上半身：原颜色投影蒙版（y<820，无地面阴影干扰）
    upper = YS < 820
    core_up = (((chroma > 26) & (d > 14)) | (lum < lumP * 0.55) | (d > 46)) & upper
    core_up = ndimage.binary_opening(core_up, structure=np.ones((2, 2)))
    fg_up = ndimage.binary_closing(core_up, structure=np.ones((3, 3)), iterations=3)
    fg_up = _fill_small_holes(fg_up, 4000)

    # 下半身/鞋：只用「很暗（黑帆布）」或「暖色（棕裤/米白鞋底）」判定，
    # 原素材地面阴影是中性灰（chroma≈6~12、R-B≈0~11），不会被误判成鞋；
    # 白鞋带等内部浅色细节由小洞回填补回。
    lower = ~upper
    dark = (lum < 110) | (ratio < 0.62)
    warm = (chroma > 22) & ((R - B) > 14)
    low = (dark | warm) & lower
    low = ndimage.binary_opening(low, structure=np.ones((2, 2)))

    fg = fg_up | low
    fg = ndimage.binary_closing(fg, structure=np.ones((3, 3)), iterations=1)
    fg = _fill_small_holes(fg, 1400)
    lbl, nn = ndimage.label(fg)
    if nn > 0:
        sizes = ndimage.sum(fg, lbl, range(1, nn + 1))
        keep = np.zeros(nn + 1, bool)
        keep[1:] = sizes > 300
        fg = keep[lbl]
        # 只保留与上半身相连的主连通域（去掉地面零散误判小块）
        main = np.argmax(np.bincount(lbl[fg]))
        fg = lbl == main

    d_out = ndimage.distance_transform_edt(~fg)
    interior = ndimage.binary_erosion(fg, iterations=4) | (
        ((chroma > 26) & (d > 14)) & fg & ndimage.binary_erosion(fg, iterations=1)
    )
    _, indfg = ndimage.distance_transform_edt(~interior, return_indices=True)
    C = fr[indfg[0], indfg[1]]
    purebg = (~fg) & (d < 10)
    _, indbg = ndimage.distance_transform_edt(~purebg, return_indices=True)
    Bold = fr[indbg[0], indbg[1]]
    V = C - Bold
    den = (V * V).sum(axis=2) + 1e-3
    proj = np.clip(((fr - Bold) * V).sum(axis=2) / den, 0, 1)

    # 上半身：颜色投影软 alpha
    alpha_proj = np.where(d_out <= 5.0, proj, 0.0).astype(np.float32)
    alpha_proj[interior] = 1.0
    alpha_proj = ndimage.gaussian_filter(alpha_proj, 0.4)
    alpha_proj[interior] = 1.0
    alpha_proj[d_out > 5.5] = 0.0

    # 鞋/地面：干净轮廓蒙版（边缘平滑抗锯齿）
    sm = ndimage.gaussian_filter(fg.astype(np.float32), 0.8)
    a_mask = np.clip((sm - 0.22) / 0.56, 0, 1).astype(np.float32)
    a_mask[ndimage.binary_erosion(fg, iterations=2)] = 1.0

    alpha = alpha_proj * (1 - FLOOR_W) + a_mask * FLOOR_W

    # 地面阴影：沿用原素材的自然地面阴影形态（两脚之间/鞋底周围的柔和过渡），
    # 按「当前像素 / 平滑底图」的亮度比例平滑重映射到白底 T 上：
    # 只保留明暗衰减、不搬运原灰底色，也不会像硬抠像那样在脚间切出灰块。
    rat = np.clip(fr / np.maximum(Pf, 1.0), 0.0, 1.0)
    s_lum = np.clip(lum / np.maximum(lumP, 1.0), 0.0, 1.0)
    s_sm = ndimage.gaussian_filter(s_lum, sigma=1.1)
    tint = np.stack(
        [ndimage.gaussian_filter(rat[..., c] - s_lum, sigma=1.1) for c in range(3)], -1
    )
    s = np.clip(s_sm[..., None] + 0.25 * tint, 0.0, 1.0)
    bg_floor = T * s
    bgout = T * (1.0 - FLOOR_W[..., None]) + bg_floor * FLOOR_W[..., None]

    out = alpha[..., None] * fr + (1 - alpha)[..., None] * bgout
    out[interior] = fr[interior]
    gout = ndimage.binary_erosion(fg, iterations=2) & (FLOOR_W > 0.5)
    out[gout] = fr[gout]
    dither = np.random.default_rng(11).uniform(-0.5, 0.5, out.shape)
    return np.clip(np.rint(out + dither), 0, 255).astype(np.uint8)


def main():
    meta, raw = read_frames(RAW)
    print('raw:', meta['size'], meta['fps'], meta['duration'], 'frames', len(raw))
    out = [refine(f) for f in raw]

    # 1) 先把画面整体对齐旧 look.mp4 的亮度（保持人物观感与之前一致）
    f = out[FRONT_FRAME].astype(np.float32)
    lum = f.mean(axis=2)
    bg = f[lum > 150]
    bg_mean = bg.mean(axis=0)
    gain = np.clip(TARGET_BG / bg_mean, 0.9, 1.2)
    print('bg mean before:', bg_mean.round(1), 'gain:', gain.round(4))
    for i, fr in enumerate(out):
        out[i] = np.clip(np.rint(fr.astype(np.float32) * gain), 0, 255).astype(np.uint8)
    f2 = out[FRONT_FRAME].astype(np.float32)
    print('bg mean after:', f2[f2.mean(axis=2) > 150].mean(axis=0).round(1))

    # 2) 用重打光前的帧拟合平滑影棚底图，再把所有帧的背景重打光为亮白影棚
    P = fit_smooth_plate([out[LOOK_START + i].astype(np.float32) for i in range(len(out) - LOOK_START)])
    T = studio_target()
    out = [relight(fr, P, T) for fr in out]
    f3 = out[FRONT_FRAME].astype(np.float32)
    print('relit bg mean:', f3[f3.mean(axis=2) > 200].mean(axis=0).round(1))

    os.makedirs(OUT_DIR, exist_ok=True)

    # 预览静帧，方便核对构图、白底与边缘
    os.makedirs('.workbuddy/shots', exist_ok=True)
    Image.fromarray(out[FRONT_FRAME]).save('.workbuddy/shots/processed-front.png')
    for deg, k in [(0, 235), (45, 215), (90, 200), (135, 336), (180, 311), (225, 293), (270, 278), (315, 262)]:
        Image.fromarray(out[k]).save(f'.workbuddy/shots/processed-{deg}.png')

    greet = out[0:GREET_END + 1]
    look = out[LOOK_START:]
    print('greet frames', encode(greet, f'{OUT_DIR}/greet.bin', crf=20), 'dur', len(greet) / FPS)
    print('look frames', encode(look, f'{OUT_DIR}/look.bin', crf=20), 'dur', len(look) / FPS)
    Image.fromarray(out[FRONT_FRAME]).save(f'{OUT_DIR}/poster.jpg', quality=90)
    print('poster saved')

    # 3) 从成片解码帧生成与视频 1:1 对齐的洁净底图 + 外扩晕图（首页背景与舞台无缝衔接用）
    _, decoded = read_frames(f'{OUT_DIR}/look.bin')
    plate = fit_smooth_plate([fr.astype(np.float32) for fr in decoded])
    # 轻抖动量化为 PNG，避免平滑渐变出现色带
    dither = np.random.default_rng(7).uniform(-0.5, 0.5, plate.shape)
    Image.fromarray(np.clip(np.rint(plate + dither), 0, 255).astype(np.uint8)).save(f'{OUT_DIR}/studio-plate.png')
    halo = make_halo(plate)
    Image.fromarray(halo).save(f'{OUT_DIR}/studio-halo.jpg', quality=93)
    print('studio plate/halo saved; plate corners:', plate[0, 0].round(1), plate[0, -1].round(1), plate[-1, 0].round(1), plate[-1, -1].round(1))

    # 锚点换算成 look 素材局部时间
    print('look local: front', round((FRONT_FRAME - LOOK_START) / FPS, 4))
    for deg, k in [(0, 235), (45, 215), (90, 200), (135, 336), (180, 311), (225, 293), (270, 278), (315, 262)]:
        print(f'  key {deg:3d} -> frame {k} -> local {round((k - LOOK_START) / FPS, 4)}')


if __name__ == '__main__':
    main()
