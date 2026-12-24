#!/usr/bin/env python3
"""Draw the app icons: a sandwich panel seen end-on (two skins around a core).

Nothing here is a brand mark. It is three bars on a rounded square, so the repo
can ship a neutral icon. Run from the repo root:

    python3 scripts/make-icons.py

Writes public/pwa-192x192.png, public/pwa-512x512.png,
public/apple-touch-icon.png, public/favicon.ico and public/masked-icon.svg.
"""
import os
from PIL import Image, ImageDraw

OUT = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "public")
BG = (2, 132, 199, 255)      # brand-600
SKIN = (255, 255, 255, 255)
CORE = (224, 242, 254, 255)  # brand-100


def icon(size: int) -> Image.Image:
    # Draw large, then downsample, so the edges stay clean at 192 and 512.
    scale = 4
    s = size * scale
    img = Image.new("RGBA", (s, s), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    radius = int(s * 0.22)
    d.rounded_rectangle([0, 0, s - 1, s - 1], radius=radius, fill=BG)

    # Panel cross-section: skin / core / skin, centred, with a small margin.
    margin = int(s * 0.18)
    width = s - 2 * margin
    skin_h = int(s * 0.075)
    core_h = int(s * 0.30)
    gap = int(s * 0.055)
    total = skin_h * 2 + core_h + gap * 2
    top = (s - total) // 2

    def bar(y, h, colour):
        d.rounded_rectangle(
            [margin, y, margin + width, y + h], radius=max(2, h // 3), fill=colour
        )

    bar(top, skin_h, SKIN)
    bar(top + skin_h + gap, core_h, CORE)
    bar(top + skin_h + gap + core_h + gap, skin_h, SKIN)
    return img.resize((size, size), Image.LANCZOS)


def main() -> None:
    os.makedirs(OUT, exist_ok=True)
    for size, name in ((192, "pwa-192x192.png"), (512, "pwa-512x512.png"), (180, "apple-touch-icon.png")):
        icon(size).save(os.path.join(OUT, name))
    icon(64).save(os.path.join(OUT, "favicon.ico"), sizes=[(16, 16), (32, 32), (48, 48), (64, 64)])

    # Maskable icon: same mark, extra padding so Android's mask cannot clip it.
    with open(os.path.join(OUT, "masked-icon.svg"), "w", encoding="utf-8") as fh:
        fh.write(
            '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512">'
            '<rect width="512" height="512" fill="#0284c7"/>'
            '<rect x="112" y="176" width="288" height="34" rx="10" fill="#fff"/>'
            '<rect x="112" y="234" width="288" height="132" rx="12" fill="#e0f2fe"/>'
            '<rect x="112" y="390" width="288" height="34" rx="10" fill="#fff"/>'
            "</svg>\n"
        )
    print("icons written to", OUT)


if __name__ == "__main__":
    main()
