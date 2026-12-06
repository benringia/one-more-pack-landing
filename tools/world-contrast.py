"""Checks the copy stays readable on every world behind the page (js/worlds.js).

Usage: python tools/world-contrast.py

Each world's picture is laid out as a computer (1440 x 900) and a phone (390 x 844) show it: scaled to cover its layer
(which reaches past the screen's edges, so every position the drift can take is counted), with the shade css/home.css
puts over it (read from there). Then the copy's two lighter tones, --text-soft and --text-faint (parchment at 86% and
72%), are measured against every pixel where copy sits, and the worst 1% is reported. On a computer the story's copy
sits in the left column (its pictures cover the right), while the set, the trailer and the footer (home) use the whole
width; a phone's copy can be anywhere. Exits 1 if any ratio is under 4.5:1 (WCAG AA for body text).
Needs Pillow and numpy.
"""

import re
import sys
from pathlib import Path

import numpy as np
from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
NIGHT = np.array([26, 19, 64], dtype=float)
PARCHMENT = np.array([255, 244, 222], dtype=float)
TONES = {"soft": 0.86, "faint": 0.72}
NEEDED = 4.5
LAYER = (1.08, 1.12)  # a layer's size as shares of the screen (css/home.css .worlds__layer inset: -6% -4%)
COPY_COLUMN = 0.48  # on a computer the story's copy stays left of this share of the width
SCREENS = {"computer": (1440, 900), "phone": (390, 844)}
# world -> (picture, whether its copy uses the whole width on a computer)
WORLDS = {
    "shop": ("world-shop-960", False),
    "wild": ("world-wild-680", False),
    "abyss": ("world-abyss-960", False),
    "home": ("world-shop-960", True),
}


def shades() -> dict[str, list[tuple[float, float]]]:
    """The shade's alpha stops (share of the width, alpha) for each screen, read from css/home.css."""
    css = (ROOT / "css/home.css").read_text(encoding="utf-8")
    phone = re.search(r"\.worlds__shade \{\s*background: rgb\(26 19 64 / ([\d.]+)\);", css)
    computer = re.search(r"\.worlds__shade \{\s*background: linear-gradient\(90deg, ([^;]+)\);", css)
    if not phone or not computer:
        raise SystemExit("css/home.css: no .worlds__shade background found")
    stops = [(float(at) / 100, float(alpha)) for alpha, at in re.findall(r"rgb\(26 19 64 / ([\d.]+)\) (\d+)%", computer[1])]
    return {"phone": [(0.0, float(phone[1])), (1.0, float(phone[1]))], "computer": stops}


def luminance(rgb: np.ndarray) -> np.ndarray:
    c = rgb / 255
    linear = np.where(c <= 0.04045, c / 12.92, ((c + 0.055) / 1.055) ** 2.4)
    return linear @ np.array([0.2126, 0.7152, 0.0722])


def covered(name: str, width: int, height: int) -> np.ndarray:
    """The picture scaled to cover a box of width x height and cropped to it, centred, as object-fit: cover does."""
    image = Image.open(ROOT / "img" / f"{name}.webp").convert("RGB")
    scale = max(width / image.width, height / image.height)
    size = (round(image.width * scale), round(image.height * scale))
    image = image.resize(size, Image.LANCZOS)
    left, top = (size[0] - width) // 2, (size[1] - height) // 2
    return np.asarray(image.crop((left, top, left + width, top + height)), dtype=float)


def worst(world: str, screen: str, stops: list[tuple[float, float]]) -> dict[str, float]:
    name, whole_width = WORLDS[world]
    width, height = SCREENS[screen]
    box = (round(width * LAYER[0]), round(height * LAYER[1]))
    picture = covered(name, *box)
    # the shade spans the screen; the layer reaches 4% past each side, where the shade's edge values hold
    over = (box[0] - width) / 2
    x = (np.arange(box[0]) - over) / width
    alpha = np.interp(x, [at for at, _ in stops], [a for _, a in stops])[None, :, None]
    background = alpha * NIGHT + (1 - alpha) * picture
    if screen == "computer" and not whole_width:
        background = background[:, : round(over + COPY_COLUMN * width)]
    behind = luminance(background)
    ratios = {}
    for tone, share in TONES.items():
        text = luminance(share * PARCHMENT + (1 - share) * background)
        ratios[tone] = float(np.percentile((text + 0.05) / (behind + 0.05), 1))
    return ratios


def main() -> None:
    stops = shades()
    failed = False
    print(f"{'world':<6} {'screen':<9} {'soft':>6} {'faint':>6}   (worst 1% of the pixels behind the copy)")
    for world in WORLDS:
        for screen in SCREENS:
            ratios = worst(world, screen, stops[screen])
            low = [tone for tone, ratio in ratios.items() if ratio < NEEDED]
            failed |= bool(low)
            mark = f"  under {NEEDED}: {', '.join(low)}" if low else ""
            print(f"{world:<6} {screen:<9} {ratios['soft']:6.2f} {ratios['faint']:6.2f}{mark}")
    sys.exit(1 if failed else 0)


if __name__ == "__main__":
    main()
