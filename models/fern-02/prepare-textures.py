"""Encode the Fern 02 color and normal maps for the runtime using Pillow."""
from pathlib import Path

from PIL import Image

ROOT = Path(__file__).resolve().parent
OUTPUT = ROOT / "processed"
OUTPUT.mkdir(exist_ok=True)

def rgb_texture(filename):
    with Image.open(ROOT / "textures" / filename) as source:
        if source.mode != "RGB" or source.size != (1024, 1024):
            raise ValueError(f"{filename} must be a 1024 x 1024 RGB image")
        return Image.frombytes("RGB", source.size, source.tobytes())

rgb_texture("fern_02_diff_1k.jpg").save(OUTPUT / "diffuse.webp", quality=92, method=6)
# Avoid further chroma subsampling on the normal data.
rgb_texture("fern_02_nor_gl_1k.jpg").save(OUTPUT / "normal.jpg", quality=96, subsampling=0, optimize=True)
