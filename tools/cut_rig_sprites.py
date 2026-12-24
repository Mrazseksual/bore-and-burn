#!/usr/bin/env python3
"""Вирізає модульні спрайти бура (корпус / башта / бур) з білих JPEG-артів у прозорі PNG
і нормалізує їх під контракт якорів BORE & BURN.

Простір спрайтів (sprite units): корпус 192x128, центр шасі (0,0), ніс вправо.
  Front anchor  (+80, 0)  — правий торець передньої плити
  Turret anchor (+10, 0)  — центр кільця на даху
  Rear anchor   (-90, 0)  — буксирний гак
PNG зберігаються з надвибіркою SS (2x) для чіткості; розміри для drawImage
подаються у sprite units у js/rig.js (RIG_SPRITES).

Використання:
  python3 tools/cut_rig_sprites.py <chassis.jpg> <turret.jpg> <drill.jpg>
"""
import json
import os
import sys

import numpy as np
from PIL import Image
from scipy import ndimage

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT_DIR = os.path.join(ROOT, 'assets', 'rig')
SS = 2  # пікселів PNG на 1 sprite unit


def cut_background(path):
    """Повертає RGBA-масив: білий фон, з'єднаний із краями кадру, стає прозорим (з м'яким краєм)."""
    rgb = np.asarray(Image.open(path).convert('RGB')).astype(np.int16)
    mn = rgb.min(axis=2)
    mx = rgb.max(axis=2)
    whiteish = (mn > 222) & ((mx - mn) < 26)
    labels, _ = ndimage.label(whiteish)
    border = np.unique(np.concatenate([labels[0], labels[-1], labels[:, 0], labels[:, -1]]))
    border = border[border > 0]
    bg = np.isin(labels, border)

    alpha = np.where(bg, 0.0, 1.0)
    # М'який 2px перехід: світлі пікселі біля фону частково прозорі (прибирає білий ореол JPEG)
    near = ndimage.binary_dilation(bg, iterations=2) & ~bg
    soft = np.clip((255.0 - mn) / 70.0, 0.0, 1.0)
    alpha = np.where(near, np.minimum(alpha, soft), alpha)
    # Прибираємо дрібне JPEG-сміття (острівці < 40 px)
    solid = alpha > 0.05
    lab2, n2 = ndimage.label(solid)
    if n2 > 1:
        sizes = ndimage.sum(solid, lab2, range(1, n2 + 1))
        keep = np.zeros(n2 + 1, bool)
        keep[1:] = sizes >= 40
        alpha = np.where(keep[lab2], alpha, 0.0)

    rgba = np.dstack([rgb.astype(np.uint8), (alpha * 255).astype(np.uint8)])
    return rgba


def bbox(rgba):
    ys, xs = np.where(rgba[:, :, 3] > 24)
    return xs.min(), ys.min(), xs.max(), ys.max()


def place(rgba, src_pivot, scale_x, scale_y, out_w, out_h, dst_pivot):
    """Масштабує і кладе зображення так, щоб src_pivot (px джерела) потрапив у dst_pivot (px результату)."""
    img = Image.fromarray(rgba, 'RGBA')
    nw = max(1, round(img.width * scale_x))
    nh = max(1, round(img.height * scale_y))
    img = img.resize((nw, nh), Image.LANCZOS)
    canvas = Image.new('RGBA', (out_w, out_h), (0, 0, 0, 0))
    ox = round(dst_pivot[0] - src_pivot[0] * scale_x)
    oy = round(dst_pivot[1] - src_pivot[1] * scale_y)
    canvas.paste(img, (ox, oy), img)
    return canvas


def crop_with_pivot(rgba, pivot_src, scale):
    """Обрізає по bbox, масштабує, повертає (Image, pivot у sprite units, size у sprite units)."""
    x0, y0, x1, y1 = bbox(rgba)
    pad = 4
    x0, y0 = max(0, x0 - pad), max(0, y0 - pad)
    x1, y1 = min(rgba.shape[1] - 1, x1 + pad), min(rgba.shape[0] - 1, y1 + pad)
    img = Image.fromarray(rgba[y0:y1 + 1, x0:x1 + 1], 'RGBA')
    k = scale * SS
    w = round(img.width * k)
    h = round(img.height * k)
    img = img.resize((w, h), Image.LANCZOS)
    piv = ((pivot_src[0] - x0) * scale, (pivot_src[1] - y0) * scale)
    return img, piv, (w / SS, h / SS)


def main(chassis_path, turret_path, drill_path):
    os.makedirs(OUT_DIR, exist_ok=True)
    meta = {}

    # ---------- КОРПУС: гак = -90, торець плити = +80, висота = 128 ----------
    ch = cut_background(chassis_path)
    x0, y0, x1, y1 = bbox(ch)
    sx = 170.0 / (x1 - x0)          # -90..+80
    sy = 128.0 / (y1 - y0)          # -64..+64
    cx_src = x1 - 80.0 / sx         # центр шасі у пікселях джерела
    cy_src = (y0 + y1) / 2.0
    out = place(ch, (cx_src, cy_src), sx * SS, sy * SS, 192 * SS, 128 * SS, (96 * SS, 64 * SS))
    out.save(os.path.join(OUT_DIR, 'chassis.png'), optimize=True)
    meta['chassis'] = {'w': 192, 'h': 128, 'pivotX': 96, 'pivotY': 64,
                       'src_center': [round(cx_src, 1), round(cy_src, 1)], 'scale': [round(sx, 4), round(sy, 4)]}

    # ---------- БАШТА: півот = центр поворотного кільця, радіус кільця ~34 su ----------
    tu = cut_background(turret_path)
    tx0, ty0, tx1, ty1 = bbox(tu)
    # Кільце — найвища/найнижча точки силуету (верхній і нижній болти); центр по X — під ними
    ring_cy = (ty0 + ty1) / 2.0
    ring_r = (ty1 - ty0) / 2.0
    col_top = np.where(tu[ty0 + 3, :, 3] > 24)[0]
    ring_cx = float(col_top.mean())
    t_scale = 34.0 / ring_r
    timg, tpiv, tsize = crop_with_pivot(tu, (ring_cx, ring_cy), t_scale)
    timg.save(os.path.join(OUT_DIR, 'turret.png'), optimize=True)
    muzzle_x = (tx1 - ring_cx) * t_scale
    meta['turret'] = {'w': round(tsize[0], 2), 'h': round(tsize[1], 2),
                      'pivotX': round(tpiv[0], 2), 'pivotY': round(tpiv[1], 2),
                      'muzzleX': round(muzzle_x - 3, 1)}

    # ---------- БУР: півот = лівий торець фланця (центр по Y), висота фланця ~62 su ----------
    dr = cut_background(drill_path)
    dx0, dy0, dx1, dy1 = bbox(dr)
    d_scale = 62.0 / (dy1 - dy0)
    pivot_src = (dx0 + 6.0 / d_scale, (dy0 + dy1) / 2.0)  # 6 su заходу під плиту, щоб не було щілини
    dimg, dpiv, dsize = crop_with_pivot(dr, pivot_src, d_scale)
    dimg.save(os.path.join(OUT_DIR, 'drill.png'), optimize=True)
    tip_x = (dx1 - pivot_src[0]) * d_scale
    meta['drill'] = {'w': round(dsize[0], 2), 'h': round(dsize[1], 2),
                     'pivotX': round(dpiv[0], 2), 'pivotY': round(dpiv[1], 2),
                     'tipX': round(tip_x - 2, 1)}

    print(json.dumps(meta, indent=2, ensure_ascii=False))


if __name__ == '__main__':
    if len(sys.argv) != 4:
        print(__doc__)
        sys.exit(1)
    main(*sys.argv[1:])
