"""
Builds the mud-covered twin of every vehicle render, pixel-aligned with the clean one,
so the detail studio can wash the dirt off.

    python scripts/art/make-dirty-vehicles.py

Reads  public/parts-explorer/<vehicle>-<view>.webp
Writes public/detail-studio/<vehicle>-<view>-dirty.webp
"""
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageFilter

ROOT = Path(__file__).resolve().parents[2]
SRC = ROOT / "public" / "parts-explorer"
OUT = ROOT / "public" / "detail-studio"
OUT.mkdir(parents=True, exist_ok=True)

# Wheel centers and radius (fraction of width) where mud is thrown up, plus the sill line and roof line (fraction of height).
VIEWS = {
    "truck-side": dict(wheels=[(0.19, 0.655), (0.775, 0.655)], r=0.07, top=0.24, bottom=0.75),
    "car-side": dict(wheels=[(0.21, 0.645), (0.767, 0.645)], r=0.065, top=0.25, bottom=0.75),
    "truck-front": dict(wheels=[(0.24, 0.8), (0.76, 0.8)], r=0.06, top=0.16, bottom=0.85),
    "car-front": dict(wheels=[(0.21, 0.78), (0.79, 0.78)], r=0.06, top=0.2, bottom=0.83),
    "truck-rear": dict(wheels=[(0.24, 0.8), (0.76, 0.8)], r=0.06, top=0.16, bottom=0.88),
    "car-rear": dict(wheels=[(0.23, 0.77), (0.77, 0.77)], r=0.06, top=0.2, bottom=0.84),
}


def noise(shape, scale, rng):
    """Smooth value noise, 0..1."""
    h, w = shape
    small = rng.random((max(2, int(h / scale)), max(2, int(w / scale))))
    image = Image.fromarray((small * 255).astype("uint8")).resize((w, h), Image.BICUBIC)
    return np.asarray(image, dtype="float32") / 255


def fractal(shape, rng, scales=(160, 70, 30, 12, 5), falloff=0.6):
    total, weight, sum_ = 1.0, 1.0, np.zeros(shape, "float32")
    total = 0
    for scale in scales:
        sum_ += noise(shape, scale, rng) * weight
        total += weight
        weight *= falloff
    out = sum_ / total
    return (out - out.min()) / (out.max() - out.min())


def silhouette(rgb):
    """The vehicle against the dark studio, filled in."""
    h, w, _ = rgb.shape
    lum = rgb.mean(axis=2)
    image = Image.fromarray(np.clip(lum * 255, 0, 255).astype("uint8"))
    seed = (lum > 0.33).astype("uint8") * 255
    closed = Image.fromarray(seed)
    for _ in range(5):
        closed = closed.filter(ImageFilter.MaxFilter(9))
    # Anything the outside cannot reach belongs to the vehicle (glass, grille, tires inside the arches).
    padded = Image.new("L", (w + 2, h + 2), 0)
    padded.paste(closed, (1, 1))
    ImageDraw.floodfill(padded, (0, 0), 128)
    filled = np.asarray(padded)[1:-1, 1:-1] != 128
    out = Image.fromarray((filled * 255).astype("uint8"))
    for _ in range(5):
        out = out.filter(ImageFilter.MinFilter(9))
    del image
    return out


def make(name, spec):
    rng = np.random.default_rng(sum(map(ord, name)))
    clean = Image.open(SRC / f"{name}.webp").convert("RGB")
    rgb = np.asarray(clean, dtype="float32") / 255
    h, w, _ = rgb.shape
    lum = rgb.mean(axis=2)

    mask = silhouette(rgb)
    draw = ImageDraw.Draw(mask)
    for cx, cy in spec["wheels"]:
        rad = spec["r"] * w
        if "side" in name:
            draw.ellipse((cx * w - rad, cy * h - rad, cx * w + rad, cy * h + rad), fill=255)
    mask = np.asarray(mask.filter(ImageFilter.GaussianBlur(1.2)), dtype="float32") / 255

    yy, xx = np.mgrid[0:h, 0:w].astype("float32")
    height = np.clip((yy / h - spec["top"]) / (spec["bottom"] - spec["top"]), 0, 1)
    clouds = fractal((h, w), rng)
    grain = fractal((h, w), rng, (9, 4, 2), 0.8)

    # Dust everywhere, thicker toward the sills.
    dust = np.clip(0.42 + 0.34 * height + 0.6 * (clouds - 0.5), 0.2, 0.86)

    # Mud thrown up around each wheel and along the bottom edge.
    mud = np.clip((height - 0.55 + 0.8 * (clouds - 0.5)) * 2.6, 0, 1)
    for cx, cy in spec["wheels"]:
        dx, dy = (xx - cx * w) / w, (yy - cy * h) / w
        distance = np.sqrt(dx * dx + (dy * 1.1) ** 2) / spec["r"]
        mud = np.maximum(mud, np.clip(1.95 - distance + 1.5 * (clouds - 0.5), 0, 1))
    mud *= np.clip(0.45 + 0.9 * grain, 0, 1)

    # Splatter: droplets flung from the wheels, denser low on the body.
    layer = Image.new("L", (w, h), 0)
    pen = ImageDraw.Draw(layer)
    for _ in range(5200):
        cx, cy = spec["wheels"][rng.integers(0, len(spec["wheels"]))]
        angle = rng.uniform(np.pi * 0.98, np.pi * 2.02)
        reach = spec["r"] * w * (1.0 + rng.exponential(1.05))
        x, y = cx * w + np.cos(angle) * reach * 1.35, cy * h + np.sin(angle) * reach * 0.92
        size = min(5.5, max(0.5, rng.exponential(0.95)))
        stretch = rng.uniform(1, 2.3)
        pen.ellipse((x - size * stretch, y - size, x + size * stretch, y + size), fill=int(rng.uniform(140, 255)))
    splat = np.asarray(layer.filter(ImageFilter.GaussianBlur(0.6)), dtype="float32") / 255

    # Rain streaks running down through the dust.
    columns = noise((1, w), 7, rng)[0] * noise((1, w), 40, rng)[0]
    streaks = np.clip((columns - 0.42) * 3, 0, 1)[None, :] * np.clip(1 - height * 0.8, 0, 1) * (0.5 + 0.5 * noise((h, w), 45, rng))

    dust = np.clip(dust - 0.3 * streaks, 0, 1)
    dust_color = np.array([0.60, 0.50, 0.375], "float32")
    mud_color = np.array([0.345, 0.255, 0.165], "float32")

    shade = (0.42 + 0.72 * lum)[..., None]
    base = rgb * (1 - 0.34 * height[..., None])  # paint loses its shine
    base = base * (1 - dust[..., None]) + dust_color * shade * dust[..., None]
    thick = np.clip(np.maximum(mud * 0.93, splat * 0.9), 0, 1)[..., None]
    lit = (0.62 + 0.6 * lum + 0.34 * (grain - 0.5))[..., None]
    base = base * (1 - thick) + mud_color * lit * thick

    out = rgb * (1 - mask[..., None]) + base * mask[..., None]
    Image.fromarray((np.clip(out, 0, 1) * 255).astype("uint8")).save(OUT / f"{name}-dirty.webp", quality=80, method=6)
    print(name, (OUT / f"{name}-dirty.webp").stat().st_size // 1024, "kb")


for name, spec in VIEWS.items():
    make(name, spec)
