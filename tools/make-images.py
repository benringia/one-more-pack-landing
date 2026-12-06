"""Builds the page's images from the game's art folder.

Usage: python tools/make-images.py [--worlds] <game repo>/assets/ui

Writes AVIF and WebP copies at the sizes the page shows (2x for sharp screens) into img/.
Never upscales: a size wider than its source is written at the source's width.
--worlds builds only the pictures behind the page past the hero (js/worlds.js).
Needs Pillow 11.3 or later (AVIF support).
"""

import argparse
import re
from pathlib import Path

from PIL import Image, ImageEnhance, ImageFilter

OUT = Path(__file__).resolve().parent.parent / "img"

# The First Spark set, in the game's order (CardList.luau, SET1)
FIRST_SPARK = [
    "Cindercub", "Puffpuddle", "Sprouthop", "Zappit", "Gloomlet", "Ashbeak", "Shellshy", "Mossmole",
    "Fizzlebug", "Wispurr", "Coalbit", "Driplet", "Petalpaw", "Sparkrat", "Hushmoth", "Blazehound",
    "Reefray", "Thornback", "Boltlynx", "Nightowl", "Magmaw", "Mistfin", "Vinewyrm", "Stormjack",
    "Infernox", "Abyssal Koi", "Thunderhorn", "Eclipse Fox", "Solarion", "Voidmaw", "Emberwing",
    "Tidecaller", "Briarhorn", "Voltkit", "Duskstalker", "Bramblequake", "Leonbloom",
]

# The worlds behind the page past the hero (js/worlds.js): name -> (source, crop as shares of it (left, top, right,
# bottom), width, blur radius at that width, brightness (1: as painted), highlights (the brightness, 0-255, above which
# a pixel keeps a fifth of the rest, or None)). Blurred here, so no filter runs while the page scrolls. The bright ones
# are dimmed so the copy over them stays readable (tools/world-contrast.py checks it): the shop only where its lamps
# glow, as the rest of it is dark already.
WORLDS = {
    "world-shop": ("opening/OpeningBackdrop.png", (0, 0, 1, 0.62), 960, 5, 1, 130),  # its shelves and lights, not the dogs
    "world-wild": ("covers/FirstSpark.jpg", (0, 0.38, 1, 1), 680, 4, 0.62, None),  # the meadow, mountains, element lights
    "world-abyss": ("loading/dungeon_abyss.jpg", (0, 0, 1, 1), 960, 4, 0.77, None),
}

AVIF_QUALITY = 55
WEBP_QUALITY = 78


def slug(name: str) -> str:
    return re.sub(r"[^a-z0-9]+", "-", name.lower()).strip("-")


def resized(image: Image.Image, width: int) -> Image.Image:
    width = min(width, image.width)
    height = round(image.height * width / image.width)
    return image.resize((width, height), Image.LANCZOS)


def save(image: Image.Image, stem: Path, formats: tuple[str, ...]) -> None:
    stem.parent.mkdir(parents=True, exist_ok=True)
    has_alpha = image.mode in ("RGBA", "LA")
    for fmt in formats:
        path = stem.with_suffix(f".{fmt}")
        if fmt == "avif":
            image.save(path, "AVIF", quality=AVIF_QUALITY)
        elif fmt == "webp":
            image.save(path, "WEBP", quality=WEBP_QUALITY, method=6, exact=has_alpha)
        elif fmt == "jpg":
            image.convert("RGB").save(path, "JPEG", quality=82, optimize=True, progressive=True)
        else:
            raise ValueError(f"unknown format {fmt}")


def build(source: Path, name: str, widths: list[int], formats: tuple[str, ...], keep_alpha=False, out=None) -> None:
    image = Image.open(source)
    image = image.convert("RGBA" if keep_alpha else "RGB")
    for width in widths:
        save(resized(image, width), (out or OUT) / f"{name}-{width}", formats)


def tamed(image: Image.Image, knee: int) -> Image.Image:
    """The picture with its bright spots kept to a fifth of their brightness above the knee, hue and colour kept."""
    hue, saturation, value = image.convert("HSV").split()
    value = value.point(lambda v: v if v <= knee else round(knee + (v - knee) * 0.2))
    return Image.merge("HSV", (hue, saturation, value)).convert("RGB")


def build_world(ui: Path, name: str) -> None:
    source, (left, top, right, bottom), width, radius, brightness, highlights = WORLDS[name]
    image = Image.open(ui / source).convert("RGB")
    w, h = image.size
    image = image.crop((round(left * w), round(top * h), round(right * w), round(bottom * h)))
    image = ImageEnhance.Brightness(resized(image, width).filter(ImageFilter.GaussianBlur(radius))).enhance(brightness)
    if highlights is not None:
        image = tamed(image, highlights)
    save(image, OUT / f"{name}-{width}", ("avif", "webp"))


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("assets", type=Path, help="the game repo's assets/ui folder")
    parser.add_argument("--worlds", action="store_true", help="build only the worlds' pictures")
    args = parser.parse_args()
    ui = args.assets
    if not (ui / "card-art").is_dir():
        raise SystemExit(f"{ui} has no card-art folder: pass the game's assets/ui folder")

    for name in WORLDS:
        build_world(ui, name)
    if args.worlds:
        print(f"the worlds' pictures written to {OUT}")
        return

    build(ui / "opening/OpeningBackdrop.png", "shop-night", [640, 1024], ("avif", "webp"))
    build(ui / "packs/FirstSpark.jpg", "pack-art", [300, 600], ("avif", "webp"))
    build(ui / "card-back/CardBack.png", "card-back", [240, 480], ("webp",))
    for scene in ("shop", "summon", "boss"):
        build(ui / f"game-page/thumb_{scene}_raw.png", f"scene-{scene}", [768, 1280], ("avif", "webp"))
    build(ui / "mascot/Pish_peek.png", "pish-peek", [256, 512], ("webp",), keep_alpha=True)

    # The tab icon and the home-screen icon: Pish's face, cropped square (the home-screen one on Night, opaque)
    peek = Image.open(ui / "mascot/Pish_peek.png").convert("RGBA")
    side = min(peek.size)
    face = peek.crop(((peek.width - side) // 2, 0, (peek.width + side) // 2, side))
    face.resize((64, 64), Image.LANCZOS).save(OUT / "icon-64.png", optimize=True)
    touch = Image.new("RGBA", (180, 180), (26, 19, 64, 255))
    touch.alpha_composite(face.resize((156, 156), Image.LANCZOS), (12, 14))
    touch.convert("RGB").save(OUT / "icon-180.png", optimize=True)

    # Pish's trot: 12 frames of 256 px in a 4 x 3 grid, halved to 128 px frames
    trot = Image.open(ui / "loading/pish_walk.png").convert("RGBA")
    save(trot.resize((trot.width // 2, trot.height // 2), Image.LANCZOS), OUT / "pish-trot", ("webp",))

    for name in FIRST_SPARK:
        art = ui / "card-art" / f"{name.replace(' ', '_')}.jpg"
        build(art, slug(name), [240, 480], ("webp",), out=OUT / "cards")

    print(f"images written to {OUT}")


if __name__ == "__main__":
    main()
