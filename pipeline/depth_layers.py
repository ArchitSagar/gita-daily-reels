"""Cut one picture into far / mid / near layers using its depth map, so the camera can move through it (2.5D).
Holes behind nearer layers are painted in (OpenCV inpaint) so moving layers don't reveal a ghost copy.

usage: python pipeline/depth_layers.py key.png depth.png out_prefix   ->  out_prefix_far.png, _mid.png, _near.png
"""
import sys

import cv2
import numpy as np


def soft(mask, px):
    return cv2.GaussianBlur(mask.astype(np.float32), (0, 0), px)


def fill(img, hole):
    """Inpaint the hole (bool) at half size for speed, then paste the filled pixels back."""
    h, w = hole.shape
    grow = cv2.dilate(hole.astype(np.uint8) * 255, np.ones((25, 25), np.uint8))
    small = cv2.inpaint(cv2.resize(img, (w // 2, h // 2)), cv2.resize(grow, (w // 2, h // 2)), 9, cv2.INPAINT_TELEA)
    out = img.copy()
    big = cv2.resize(small, (w, h))
    out[grow > 0] = big[grow > 0]
    return out


def main(key, depth, prefix):
    img = cv2.imread(key)
    d = cv2.resize(cv2.imread(depth, cv2.IMREAD_GRAYSCALE), (img.shape[1], img.shape[0])).astype(np.float32) / 255
    t1, t2 = np.percentile(d, 50), np.percentile(d, 80)  # mid = nearest half, near = nearest fifth
    mid_m, near_m = d > t1, d > t2
    far = fill(img, mid_m)
    mid = fill(img, near_m)
    for name, rgb, m in (("far", far, None), ("mid", mid, mid_m), ("near", img, near_m)):
        a = np.full(d.shape, 255, np.uint8) if m is None else (np.clip(soft(m, 3), 0, 1) * 255).astype(np.uint8)
        cv2.imwrite(f"{prefix}_{name}.png", np.dstack([rgb, a]))
    assert all(cv2.imread(f"{prefix}_{n}.png", cv2.IMREAD_UNCHANGED).shape[2] == 4 for n in ("far", "mid", "near"))


if __name__ == "__main__":
    main(*sys.argv[1:4])
