"""Offline only. Run python scripts/paint.py <directory of approved PNGs>."""
import hashlib
import json
import struct
import sys
from pathlib import Path
from PIL import Image, ImageOps

source = Path(sys.argv[1])
out = Path('public/show')
out.mkdir(parents=True, exist_ok=True)
manifest = {'masters': {}, 'files': {}, 'grip': [244, 287]}


def record(group, path, image):
    data = path.read_bytes()
    manifest[group][path.name] = dict(width=image.width, height=image.height,
                                      bytes=len(data), sha256=hashlib.sha256(data).hexdigest())


def master(name):
    path = source / (name + '.png')
    image = Image.open(path).convert('RGBA')
    record('masters', path, image)
    return image


def size(image, width):
    assert width <= image.width
    return image.resize((width, round(image.height * width / image.width)), Image.Resampling.LANCZOS)


def export(name, image):
    for fmt, quality in [('avif', 52), ('webp', 74)]:
        path = out / (name + '.' + fmt)
        image.save(path, quality=quality)
        record('files', path, image)


def compose(width, height, lost=False, raised=False):
    image = ImageOps.fit(master('studio'), (width, height))
    def layer(name, x, y, w):
        image.alpha_composite(size(master(name), round(width*w)), (round(width*x), round(height*y)))
    layer('presenter-defeated' if lost else 'presenter-smug', -.025, .24 if lost else .065, .403)
    if lost:
        layer('cap-d', .067, .004, .09)
    layer('judge-raised' if raised else 'judge-unimpressed', .638, .085, .4)
    if width == 1200:
        layer('logo', .295, .135, .37)
    layer('audience', 0, .43, 1)
    return image.convert('RGB')


for name, width in [('studio', 1942), ('foreground', 1920), ('gavel', 206),
                    ('logo', 960), ('cap-d', 220), ('mark', 180),
                    ('judge-unimpressed', 820), ('judge-raised', 820),
                    ('presenter-smug', 820), ('presenter-nervous', 820),
                    ('presenter-defeated', 820)]:
    export(name, size(master(name), width))
for width in [480, 960]:
    # One request: flat header, two precomposed replacement crops and a grip-registered gavel.
    h = width*5//12
    logo = size(master('logo'), round(width*.80))
    sheet = Image.new('RGBA', (width, h*2+logo.height))
    sheet.paste(logo,(0,h*2))
    sheet.paste(compose(width, h), (0, 0))
    left = width*34//100
    right = width*65//100
    sheet.paste(compose(width, h, True).crop((0, 0, left, h)), (0, h))
    sheet.paste(compose(width, h, raised=True).crop((right, 0, width, h)), (right, h))
    sheet.paste(size(master('gavel'), width//8), (width//2, h))
    export('header-' + str(width), sheet)
# A single flattened closing shot on narrow screens, loaded only near the invitation.
closing = size(master('studio'), 960)
closing.alpha_composite(size(master('audience'), 960), (0, 80))
export('closing', closing.convert('RGB'))
size(master('mark'), 180).save(out/'apple-touch-icon.png')
icons = [master('favicon-' + str(n)) for n in (16, 32, 64)]
# Embed each approved size unchanged.
data = b''
directory = struct.pack('<HHH', 0, 1, len(icons))
for icon in icons:
    n = icon.width
    png = (source / f'favicon-{n}.png').read_bytes()
    directory += struct.pack('<BBBBHHII', n, n, 0, 0, 1, 32, len(png), 54 + len(data))
    data += png
(out/'favicon.ico').write_bytes(directory + data)
for name in ['favicon.ico', 'apple-touch-icon.png']:
    record('files', out/name, Image.open(out/name))
Path('assets/show.json').write_text(json.dumps(manifest, indent=2) + '\n')


compose(1200, 630).save('assets/social/cover-1200x630.png', optimize=True)
