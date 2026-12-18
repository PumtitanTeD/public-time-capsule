"""Generate the locally bundled demo media for Public Time Capsule.

Everything is produced offline on this machine: procedural "memory" artworks
(PNG) from numpy fBm noise, a short silent WebM clip (VP9 via ffmpeg) and a
gentle WAV ambient loop. Output lands in public/demo and is loaded from the
local origin at seed time, then stored as Blobs inside IndexedDB.

Regenerate with:  python scripts/gen-media.py
Requires numpy + Pillow, and an ffmpeg binary (node_modules/ffmpeg-static or
the one shipped with Playwright).
"""

from __future__ import annotations

import math
import os
import struct
import subprocess
import sys
import wave

import numpy as np
from PIL import Image, ImageFilter

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, "public", "demo")


def _find_ffmpeg() -> str:
    candidates = [
        os.path.join(ROOT, "node_modules", "ffmpeg-static", "ffmpeg.exe"),
        os.path.join(ROOT, "node_modules", "ffmpeg-static", "ffmpeg"),
        os.path.join(
            os.environ.get("LOCALAPPDATA", ""),
            "ms-playwright",
            "ffmpeg-1013",
            "ffmpeg-win64.exe",
        ),
    ]
    for c in candidates:
        if os.path.exists(c):
            return c
    raise SystemExit("ffmpeg not found: install ffmpeg-static or provide ffmpeg")


FFMPEG = _find_ffmpeg()
os.makedirs(OUT, exist_ok=True)


# ---------------------------------------------------------------- noise helpers
def smooth_noise(h: int, w: int, cells: int, rng: np.random.Generator) -> np.ndarray:
    """Bilinear-upsampled random lattice -> smooth organic noise in [0,1]."""
    g = rng.random((cells, cells)).astype(np.float32)
    img = Image.fromarray((g * 255).astype(np.uint8), mode="L")
    img = img.resize((w, h), Image.BICUBIC)
    return np.asarray(img, dtype=np.float32) / 255.0


def fbm(h: int, w: int, rng: np.random.Generator, octaves=6, base=3) -> np.ndarray:
    out = np.zeros((h, w), dtype=np.float32)
    amp = 1.0
    total = 0.0
    for o in range(octaves):
        cells = base * (2**o)
        out += amp * smooth_noise(h, w, cells, rng)
        total += amp
        amp *= 0.55
    out /= total
    out -= out.min()
    out /= max(1e-6, out.max())
    return out


def radial(h: int, w: int, cx: float, cy: float, rx: float, ry: float | None = None) -> np.ndarray:
    ry = rx if ry is None else ry
    y, x = np.mgrid[0:h, 0:w].astype(np.float32)
    d = np.sqrt(((x - cx) / max(1.0, rx)) ** 2 + ((y - cy) / max(1.0, ry)) ** 2)
    return np.clip(1.0 - d, 0.0, 1.0) ** 2


def over(arr: np.ndarray, color, mask: np.ndarray, alpha: float = 1.0) -> np.ndarray:
    """Alpha-composite a flat colour using mask as coverage (no blow-outs)."""
    a = np.clip(mask * alpha, 0.0, 1.0)[:, :, None]
    c = np.array(color, dtype=np.float32) / 255.0
    return arr * (1.0 - a) + c * a


def sky(h: int, w: int, top, bottom) -> np.ndarray:
    y = np.linspace(0.0, 1.0, h, dtype=np.float32)[:, None]
    out = np.zeros((h, w, 3), dtype=np.float32)
    for i in range(3):
        out[:, :, i] = (top[i] + (bottom[i] - top[i]) * y) / 255.0
    return out


def stars(arr: np.ndarray, rng: np.random.Generator, count=260, gain=0.75) -> np.ndarray:
    h, w, _ = arr.shape
    sprite = np.zeros((h, w), dtype=np.float32)
    xs = rng.integers(0, w, count)
    ys = rng.integers(0, h, count)
    mags = rng.random(count) ** 2.6
    for x, y, m in zip(xs, ys, mags):
        sprite[y, x] += 0.35 + m
        if m > 0.55:
            for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)):
                if 0 <= x + dx < w and 0 <= y + dy < h:
                    sprite[y + dy, x + dx] += 0.18 + m * 0.35
    img = Image.fromarray((np.clip(sprite, 0, 1) * 255).astype(np.uint8), mode="L")
    glow = np.asarray(img.filter(ImageFilter.GaussianBlur(1.3)), dtype=np.float32) / 255.0
    glow = glow[:, :, None]
    tint = np.array([0.82, 0.89, 1.0], dtype=np.float32)
    warm = np.array([1.0, 0.88, 0.72], dtype=np.float32)
    return arr + glow * (tint * 0.8 + warm * 0.2) * gain


def vignette(arr: np.ndarray, strength=0.5) -> np.ndarray:
    h, w, _ = arr.shape
    y, x = np.mgrid[0:h, 0:w].astype(np.float32)
    d = np.sqrt(((x - w / 2) / (w / 2)) ** 2 + ((y - h / 2) / (h / 2)) ** 2)
    v = np.clip(1.0 - strength * np.clip((d - 0.5) / 1.0, 0, 1) ** 1.7, 0, 1)
    return arr * v[:, :, None]


def finish(arr: np.ndarray, path: str, bloom=0.35, exposure=1.0) -> None:
    arr = np.clip(arr * exposure, 0, None)
    # auto levels: stretch the low dynamic range of the hand-composited layers
    lo = float(np.percentile(arr, 1.0))
    hi = float(np.percentile(arr, 99.6))
    arr = np.clip((arr - lo) / max(1e-4, hi - lo), 0, 1)
    arr = arr**0.92
    # gentle saturation lift
    lum = (arr * np.array([0.2126, 0.7152, 0.0722], dtype=np.float32)).sum(axis=2, keepdims=True)
    arr = np.clip(lum + (arr - lum) * 1.18, 0, 1)
    # soft filmic tone map keeps highlights from clipping to flat white
    arr = arr / (1.0 + 0.35 * arr)
    arr = np.clip(arr * 1.16, 0, 1)
    bright = np.clip((arr - 0.55) / 0.45, 0, 1)
    b = Image.fromarray((bright * 255).astype(np.uint8), mode="RGB").filter(
        ImageFilter.GaussianBlur(24)
    )
    mixed = np.clip(arr * 255 + np.asarray(b, dtype=np.float32) * bloom * 0.55, 0, 255)
    img = Image.fromarray(mixed.astype(np.uint8), mode="RGB")
    img = img.filter(ImageFilter.UnsharpMask(radius=2.0, percent=42, threshold=3))
    if path.lower().endswith((".jpg", ".jpeg")):
        if img.width > 1200:
            img = img.resize((1200, round(img.height * 1200 / img.width)), Image.LANCZOS)
        img.save(path, "JPEG", quality=88, optimize=True, progressive=True)
    else:
        img.save(path, "PNG", optimize=True)


def grain(arr: np.ndarray, rng: np.random.Generator, amount=0.012) -> np.ndarray:
    return arr + (rng.random(arr.shape[:2]).astype(np.float32)[:, :, None] - 0.5) * amount


# ------------------------------------------------------------------- artworks
def art_nebula(path: str, w=1440, h=960, seed=11) -> None:
    rng = np.random.default_rng(seed)
    arr = sky(h, w, (7, 8, 26), (18, 9, 34))
    n1 = fbm(h, w, rng, octaves=6, base=3)
    n2 = fbm(h, w, rng, octaves=5, base=6)
    core = np.clip(radial(h, w, w * 0.42, h * 0.46, w * 0.5, h * 0.55) * 1.25, 0, 1)
    body = np.clip((n1 * 0.65 + n2 * 0.55 - 0.18) * 1.8, 0, 1) * (0.25 + 0.75 * core)
    arr = over(arr, (58, 34, 104), body, 0.95)
    filaments = np.clip((n2 * 0.8 + n1 * 0.35 - 0.45) * 1.9, 0, 1) * core
    arr = over(arr, (176, 154, 255), filaments, 0.72)
    veil = np.clip((n1 * 0.9 + n2 * 0.3 - 0.5) * 2.0, 0, 1) * core
    arr = over(arr, (86, 192, 240), veil, 0.5)
    arr = over(arr, (255, 188, 142), radial(h, w, w * 0.74, h * 0.26, w * 0.24), 0.30)
    arr = over(arr, (255, 244, 226), radial(h, w, w * 0.42, h * 0.46, w * 0.1), 0.65)
    arr = stars(arr, rng, 520, 0.7)
    arr = vignette(arr, 0.55)
    finish(grain(arr, rng, 0.012), path, bloom=0.4)


def art_bloom(path: str, w=1360, h=900, seed=23) -> None:
    rng = np.random.default_rng(seed)
    arr = sky(h, w, (16, 8, 26), (7, 10, 30))
    n = fbm(h, w, rng, octaves=5, base=5)
    y, x = np.mgrid[0:h, 0:w].astype(np.float32)
    dx = (x - w * 0.5) / (w * 0.26)
    dy = (y - h * 0.52) / (h * 0.34)
    r = np.sqrt(dx**2 + dy**2)
    rings = 0.5 + 0.5 * np.cos(r * 13.0 - n * 3.0)
    petals = np.clip(rings, 0, 1) ** 2.6 * np.clip(1.1 - r * 0.5, 0, 1) * (0.35 + 0.65 * n)
    arr = over(arr, (255, 168, 198), petals, 0.7)
    arr = over(arr, (120, 158, 236), radial(h, w, w * 0.5, h * 0.52, w * 0.36, h * 0.4) * n, 0.30)
    arr = over(arr, (255, 240, 220), radial(h, w, w * 0.5, h * 0.52, w * 0.06), 0.8)
    arr = stars(arr, rng, 340, 0.7)
    arr = vignette(arr, 0.62)
    finish(grain(arr, rng, 0.01), path, bloom=0.42)


def art_shore(path: str, w=1440, h=960, seed=31) -> None:
    rng = np.random.default_rng(seed)
    arr = sky(h, w, (6, 9, 26), (30, 18, 44))
    horizon = int(h * 0.56)
    y, x = np.mgrid[0:h, 0:w].astype(np.float32)
    ripple = 0.5 + 0.5 * np.sin((y - horizon) * 0.16 + np.sin(x * 0.018) * 2.2)
    refl = np.clip(1.0 - np.abs(x - w * 0.7) / (w * (0.05 + 0.42 * (y - horizon) / h)), 0, 1)
    water = (y > horizon).astype(np.float32)
    streak = refl * ripple * np.clip(1.0 - (y - horizon) / (h * 0.5), 0, 1) * water
    arr = over(arr, (8, 20, 40), water, 0.5)
    arr = over(arr, (255, 228, 184), streak ** 1.4, 0.55)
    # headland silhouette
    land = np.clip(0.5 + 0.5 * np.sin(x * 0.0038 + 1.2), 0, 1)
    edge = np.clip((w * 0.44 - x) / 90.0, 0, 1)
    lmask = ((y > horizon - 24 - land * 30) & (y < horizon + 3)).astype(np.float32) * edge
    lmask = np.asarray(
        Image.fromarray((lmask * 255).astype(np.uint8), "L").filter(ImageFilter.GaussianBlur(1.4)),
        dtype=np.float32,
    ) / 255.0
    arr = over(arr, (5, 8, 16), lmask, 0.9)
    arr = over(arr, (255, 248, 226), radial(h, w, w * 0.7, h * 0.25, w * 0.042), 0.98)
    arr = over(arr, (250, 240, 215), radial(h, w, w * 0.7, h * 0.25, w * 0.06), 0.35)
    arr = over(arr, (255, 220, 170), radial(h, w, w * 0.7, h * 0.25, w * 0.24), 0.22)
    arr = stars(arr, rng, 420, 0.65)
    arr = vignette(arr, 0.55)
    finish(grain(arr, rng, 0.01), path, bloom=0.4)


def art_letter(path: str, w=1280, h=880, seed=47) -> None:
    rng = np.random.default_rng(seed)
    arr = sky(h, w, (19, 11, 28), (8, 7, 20))
    arr = over(arr, (255, 186, 124), radial(h, w, w * 0.5, h * 0.6, w * 0.5, h * 0.45), 0.20)
    y, x = np.mgrid[0:h, 0:w].astype(np.float32)
    cx, cy = w * 0.5, h * 0.55
    ang = math.radians(-7)
    u = (x - cx) * math.cos(ang) - (y - cy) * math.sin(ang)
    v = (x - cx) * math.sin(ang) + (y - cy) * math.cos(ang)
    paper = (np.abs(u) < w * 0.29) & (np.abs(v) < h * 0.30)
    paper = np.asarray(
        Image.fromarray((paper * 255).astype(np.uint8), "L").filter(ImageFilter.GaussianBlur(1.2)),
        dtype=np.float32,
    ) / 255.0
    arr = over(arr, (244, 234, 212), paper, 0.95)
    lines = np.zeros((h, w), dtype=np.float32)
    for i in range(9):
        ly = -h * 0.22 + i * h * 0.052
        band = np.exp(-(((v - ly) / 2.6) ** 2)) * (np.abs(u) < w * 0.22)
        end = -w * 0.22 + w * 0.44 * (1.0 - 0.18 * ((i * 3) % 4))
        lines = np.maximum(lines, band * (u < end))
    arr = over(arr, (108, 90, 78), lines * paper, 0.55)
    arr = over(arr, (188, 58, 66), radial(h, w, w * 0.7, h * 0.72, w * 0.052), 0.92)
    arr = over(arr, (255, 214, 170), radial(h, w, w * 0.7, h * 0.72, w * 0.11), 0.2)
    arr = stars(arr, rng, 220, 0.6)
    arr = vignette(arr, 0.62)
    finish(grain(arr, rng, 0.008), path, bloom=0.3)


# ---------------------------------------------------------------------- video
def make_video(path: str, frames=120, w=640, h=360, seed=5) -> None:
    rng = np.random.default_rng(seed)
    n_field = fbm(h * 2, w * 2, rng, octaves=5, base=3)
    tmp = os.path.join(OUT, "_frames")
    os.makedirs(tmp, exist_ok=True)
    star_pts = [
        (rng.random() * w, rng.random() * h, 6 + rng.random() * 22, 0.4 + rng.random() * 0.9)
        for _ in range(80)
    ]
    for f in range(frames):
        t = f / frames
        arr = sky(h, w, (7, 8, 26), (20, 9, 34))
        ox = int(t * w * 0.55)
        n = n_field[0:h, ox : ox + w]
        core = np.clip(radial(h, w, w * (0.3 + 0.1 * math.sin(t * 6.283)), h * 0.44, w * 0.55, h * 0.6) * 1.2, 0, 1)
        body = np.clip((n * 0.8 + 0.1 - 0.2) * 1.8, 0, 1) * core
        arr = over(arr, (48, 30, 84), body, 0.8)
        arr = over(arr, (140, 116, 240), np.clip(body * 1.6 - 0.45, 0, 1), 0.4)
        arr = over(arr, (60, 150, 210), radial(h, w, w * (0.72 - 0.08 * math.sin(t * 6.283)), h * 0.68, w * 0.32), 0.28)
        layer = np.zeros((h, w), dtype=np.float32)
        for sx, sy, speed, mag in star_pts:
            sx2 = int((sx + f * speed) % (w + 8) - 4)
            if 0 <= sx2 < w:
                layer[int(sy), sx2] += mag
        layer = np.asarray(
            Image.fromarray((np.clip(layer, 0, 1) * 255).astype(np.uint8), "L").filter(
                ImageFilter.GaussianBlur(0.9)
            ),
            dtype=np.float32,
        ) / 255.0
        arr += layer[:, :, None] * np.array([0.85, 0.9, 1.0], dtype=np.float32) * 0.7
        arr = vignette(np.clip(arr, 0, 1), 0.45)
        Image.fromarray((np.clip(arr, 0, 1) * 255).astype(np.uint8), "RGB").save(
            os.path.join(tmp, "frame-%04d.png" % f), "PNG"
        )
    proc = subprocess.run(
        [
            FFMPEG, "-y",
            "-framerate", "24",
            "-i", os.path.join(tmp, "frame-%04d.png"),
            "-c:v", "libvpx-vp9",
            "-b:v", "520k",
            "-crf", "36",
            "-pix_fmt", "yuv420p",
            "-an",
            path,
        ],
        capture_output=True,
    )
    for name in os.listdir(tmp):
        os.remove(os.path.join(tmp, name))
    os.rmdir(tmp)
    if proc.returncode != 0:
        raise SystemExit("ffmpeg failed: " + proc.stderr.decode("utf-8", "replace")[-900:])


def make_ambient(path: str, seconds=6.0, rate=16000) -> None:
    n = int(seconds * rate)
    t = np.arange(n, dtype=np.float64) / rate
    env = np.minimum(1.0, t / 1.6) * np.minimum(1.0, (seconds - t) / 1.8)
    trem = 0.88 + 0.12 * np.sin(2 * np.pi * 0.18 * t)
    v = np.zeros(n)
    for freq, amp in [(146.83, 0.30), (220.0, 0.20), (293.66, 0.13), (440.0, 0.07), (73.42, 0.16)]:
        v += amp * np.sin(2 * np.pi * freq * t + 0.3 * np.sin(2 * np.pi * 0.07 * t))
    v = v * env * trem * 0.34
    pcm = (np.clip(v, -1, 1) * 32767).astype("<i2").tobytes()
    with wave.open(path, "wb") as wf:
        wf.setnchannels(1)
        wf.setsampwidth(2)
        wf.setframerate(rate)
        wf.writeframes(pcm)


def main() -> int:
    art_nebula(os.path.join(OUT, "memory-nebula-01.jpg"))
    art_bloom(os.path.join(OUT, "memory-bloom-02.jpg"))
    art_shore(os.path.join(OUT, "memory-shore-03.jpg"))
    art_letter(os.path.join(OUT, "memory-letter-04.jpg"))
    make_video(os.path.join(OUT, "capsule-film.webm"))
    make_ambient(os.path.join(OUT, "ambient-loop.wav"))
    for name in sorted(os.listdir(OUT)):
        if name.startswith("_"):
            continue
        print("%-26s %8.1f KB" % (name, os.path.getsize(os.path.join(OUT, name)) / 1024))
    return 0


if __name__ == "__main__":
    sys.exit(main())
