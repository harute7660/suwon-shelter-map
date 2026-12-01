"""Generate emergency bag list and detail images. Run: python scripts/build_bag_images.py

Requires Pillow with WebP support for this authoring step only. JPEGs remain the
editable source artwork; commit the WebPs so serving the map needs no converter.
"""

from io import BytesIO
from pathlib import Path

from PIL import Image


ART = Path(__file__).resolve().parents[1] / "frontend/public/images/emergency"
VARIANTS = {"thumb": (144, 96), "detail": (480, 320)}


def main() -> None:
    originals = sorted(ART.glob("*.jpg"))
    if not originals:
        raise SystemExit(f"No JPEG originals in {ART}")
    totals = dict.fromkeys(VARIANTS, 0)
    for variant in VARIANTS:
        (ART / variant).mkdir(exist_ok=True)
    for original in originals:
        with Image.open(original) as image:
            if image.width * 2 != image.height * 3 or image.width < 480:
                raise ValueError(f"{original.name}: expected landscape 3:2 artwork at least 480 px wide")
            for variant, size in VARIANTS.items():
                resized = image.convert("RGB").resize(size, Image.Resampling.LANCZOS)
                buffer = BytesIO()
                resized.save(buffer, "WEBP", quality=82, method=6)
                data = buffer.getvalue()
                destination = ART / variant / f"{original.stem}.webp"
                if not destination.exists() or destination.read_bytes() != data:
                    destination.write_bytes(data)
                totals[variant] += len(data)
    print(f"{len(originals)} originals: {sum(p.stat().st_size for p in originals):,} bytes")
    for variant, total in totals.items():
        print(f"{variant}: {total:,} bytes")


if __name__ == "__main__":
    main()
