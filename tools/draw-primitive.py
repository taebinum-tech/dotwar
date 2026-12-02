"""Draw the shipped primitive sprites on their native pixel grids (Pillow)."""
from pathlib import Path
from random import Random
from PIL import Image, ImageDraw

OUT = Path(__file__).resolve().parents[1] / "assets/world/primitive"
OUT.mkdir(parents=True, exist_ok=True)
INK = "#282526"
WOOD = ("#452c28", "#75472d", "#a56a3e", "#ce995b")
LEAF = ("#213a35", "#305c43", "#408153", "#65a357", "#98ba66")
STRAW = ("#603c29", "#9c6134", "#c48342", "#e4ac5c", "#f4cb78")
STONE = ("#393b43", "#666473", "#8b8791", "#b2aba4")


def sheet(width=32, height=32, fill=None):
    im = Image.new("RGBA", (width, height), fill)
    return im, ImageDraw.Draw(im)


def save(im, name):
    im.save(OUT / f"{name}.png", optimize=True)


def ground(dirt, variant):
    colors = ("#9b7046", "#ab7d4e", "#bf9059", "#8b6644") if dirt else (
        "#527c4b", "#608951", "#76a05a", "#456c49"
    )
    im, d = sheet(fill=colors[0])
    rng = Random(240 + variant)
    for _ in range(77):
        x, y = rng.randrange(32), rng.randrange(32)
        d.line((x, y, x + rng.randrange(1, 5), y), fill=rng.choice(colors))
    if not dirt:
        for _ in range(5 + variant * 3):
            x, y = rng.randrange(1, 31), rng.randrange(2, 31)
            d.line([(x-1, y-2), (x, y), (x+1, y-1)], fill=colors[3])
            if variant == 2:
                d.point((x, y-2), fill="#dfbc7d")
    return im


for i in range(3):
    save(ground(False, i), f"G0{i+1}")
soil = ground(True, 0)
save(soil, "G04")
# Bit mask for the four grass-facing edges of a dirt tile (N/E/S/W).
edges = Image.new("RGBA", (128, 128))
for mask in range(16):
    tile = soil.copy()
    grass = ground(False, mask % 3)
    for y in range(32):
        for x in range(32):
            distances = ((y, x), (31-x, y), (31-y, x), (x, y))
            if any(mask & (1 << i) and depth < (1, 2, 4, 3, 2, 1, 2, 3)[along % 8]
                   for i, (depth, along) in enumerate(distances)):
                tile.putpixel((x, y), grass.getpixel((x, y)))
    edges.paste(tile, (mask % 4 * 32, mask // 4 * 32))
save(edges, "G05")


def shadow(d, box):
    d.ellipse(box, fill=(31, 41, 33, 78))


def canopy(im, d, x, y, radius, seed):
    r = radius
    d.polygon([(x-r, y-2), (x-r+2, y-6), (x-r+5, y-7), (x-4, y-r+1),
               (x+2, y-r), (x+7, y-r+3), (x+r-2, y-6), (x+r, y-1),
               (x+r-2, y+4), (x+r-7, y+6), (x+2, y+8), (x-7, y+7),
               (x-r+2, y+3)], fill=LEAF[1], outline=LEAF[0])
    d.polygon([(x-r+2,y-3),(x-r+6,y-6),(x-4,y-r+2),(x+2,y-r+1),
               (x+8,y-r+4),(x+r-3,y-4),(x+r-6,y),(x+3,y+2),(x-1,y+4),
               (x-8,y+2),(x-r+4,y+1)], fill=LEAF[2])
    d.polygon([(x-r+4,y-4),(x-4,y-r+3),(x+3,y-r+2),(x+6,y-5),
               (x+1,y-3),(x-2,y),(x-7,y-1)], fill=LEAF[3])
    rng = Random(seed)
    for _ in range(r):
        xx, yy = rng.randrange(x-r+2, x+r-1), rng.randrange(y-r+2, y+5)
        if im.getpixel((xx, yy))[3] and im.getpixel((xx, yy))[:3] != (33,58,53):
            d.point((xx,yy), fill=rng.choice(LEAF[1:]))


for number, size in [(1, 56), (2, 40)]:
    im, d = sheet(size, size)
    x, y = size // 2, size - 8
    shadow(d, (x-16, y-4, x+19, y+5))
    d.polygon([(x-10,y),(x-4,y-5),(x-4,y-29),(x+3,y-30),(x+4,y-7),
               (x+10,y-1),(x+3,y+2),(x,y),(x-5,y+2)], fill=WOOD[1], outline=INK)
    d.line((x-2,y-22,x-2,y-5,x-5,y), fill=WOOD[3], width=2)
    d.line((x+1,y-15,x+11,y-25), fill=WOOD[2], width=3)
    canopy(im, d, x-8, y-20, 12 if size == 56 else 10, 6)
    canopy(im, d, x+9, y-24, 13 if size == 56 else 10, 5)
    if size == 56:
        canopy(im, d, x-2, y-32, 15, 7)
    save(im, f"E0{number}")

im, d = sheet()
shadow(d, (3, 21, 30, 28))
canopy(im, d, 16, 17, 13, 4)
for x, y in [(9, 16), (16, 20), (21, 14)]:
    d.point((x, y), fill="#de9a5f")
save(im, "E03")


def rock(d, x, y, w, h):
    d.polygon([(x,y),(x+2,y-h+4),(x+w//3,y-h),(x+w-4,y-h+2),
               (x+w,y-3),(x+w-4,y+1),(x+4,y+2)], fill=STONE[1], outline=INK)
    d.polygon([(x+2,y-2),(x+4,y-h+4),(x+w//3,y-h+1),(x+w-5,y-h+3),
               (x+w//2,y-4)], fill=STONE[2])
    d.line((x+4,y-h+4,x+w//3,y-h+1,x+w-5,y-h+3), fill=STONE[3])


im, d = sheet()
shadow(d, (3, 19, 31, 28))
rock(d, 4, 23, 24, 15)
rock(d, 18, 25, 11, 7)
save(im, "E04")
im, d = sheet()
rock(d, 6, 23, 8, 6)
rock(d, 16, 24, 12, 9)
save(im, "E05")

im, d = sheet()
shadow(d, (2, 22, 30, 30))
for x, y in [(5, 22), (11, 19), (19, 21), (22, 25), (15, 27), (8, 26)]:
    rock(d, x, y, 6, 4)
d.line((9, 24, 22, 19), fill=WOOD[0], width=3)
d.line((11, 18, 21, 24), fill=WOOD[0], width=3)
d.polygon([(10, 21), (9, 14), (12, 16), (14, 10), (13, 5), (19, 10),
           (20, 15), (23, 12), (23, 20), (19, 24), (13, 24)], fill="#d75437", outline="#8a3a2d")
d.polygon([(13, 20), (14, 15), (16, 17), (17, 11), (20, 18),
           (20, 22), (16, 23)], fill="#ffb758")
d.line((16, 22, 17, 19, 18, 22), fill="#ffe79a")
d.point((22, 7), fill="#ffbf55")
save(im, "E06")


def fence(d, x, y, length):
    for offset in (0, 6):
        d.rectangle((x, y+offset, x+length, y+offset+3), fill=WOOD[1], outline=WOOD[0])
        d.line((x+1,y+offset,x+length-1,y+offset), fill=WOOD[2])
    for xx in range(x+2, x+length, 9):
        d.polygon([(xx,y-4),(xx+2,y-7),(xx+4,y-4),(xx+4,y+13),(xx,y+13)],
                  fill=WOOD[2],outline=WOOD[0])
        d.line((xx+1,y-3,xx+1,y+10), fill=WOOD[3])


def logs(d, x, y):
    for shift, height in [(1,0),(0,-5),(7,-2),(4,-8)]:
        xx, yy = x+shift, y+height
        d.polygon([(xx,yy-5),(xx+16,yy-9),(xx+20,yy-6),(xx+20,yy-2),
                   (xx+4,yy+3),(xx,yy+1)], fill=WOOD[1], outline=INK)
        d.line((xx+5,yy-4,xx+17,yy-8), fill=WOOD[3])
        d.ellipse((xx,yy-5,xx+7,yy+3), fill=STRAW[3], outline=WOOD[0])
        d.arc((xx+2,yy-3,xx+5,yy+1), 20, 295, fill=WOOD[2])


im, d = sheet()
fence(d, 1, 13, 29)
save(im, "E07")
im, d = sheet()
shadow(d, (2, 21, 30, 29))
logs(d, 2, 24)
save(im, "E08")


def hut(d, x, y, width, height, chief=False, storage=False):
    left, right, peak = x-width//2, x+width//2, y-height
    shadow(d, (left-3, y-10, right+5, y+6))
    wall = [(left+3,y-18),(right-3,y-18),(right-3,y-6),(x+7,y+1),
            (left+5,y-1)]
    d.polygon(wall, fill=WOOD[2], outline=INK)
    d.polygon([(x+7,y-18),(right-3,y-20),(right-3,y-6),(x+7,y)],
              fill=WOOD[1], outline=WOOD[0])
    for xx in range(left+7, x+6, 4):
        d.line((xx,y-15,xx,y-2), fill=WOOD[1])
    for xx in range(x+10, right-6, 4):
        d.line((xx,y-19,xx,y-1-(xx-x-8)//3), fill=WOOD[0])
    door = x-5
    d.polygon([(door-5,y-1),(door-5,y-10),(door-3,y-13),(door+4,y-13),
               (door+6,y-10),(door+6,y)], fill=INK, outline=WOOD[0])
    d.line((door-4,y-2,door-4,y-10,door-2,y-12,door+3,y-12), fill=WOOD[3])
    d.polygon([(left-1,y-17),(x-10,peak),(x+7,peak-1),(right+2,y-20),
               (x+12,y-13),(left+3,y-13)], fill=STRAW[1], outline=STRAW[0])
    d.polygon([(x-10,peak+1),(x+6,peak),(x+12,y-14),(left+1,y-15)],
              fill=STRAW[3])
    d.polygon([(x+7,peak),(right+1,y-20),(x+12,y-14)], fill=STRAW[2])
    rng = Random(width)
    for xx in range(left+3,x+11,2):
        top = peak + 2 + max(0, x-8-xx) * 2
        if top < y-15:
            yy = rng.randrange(top,y-15)
            d.line((xx,yy,xx-2, min(y-15, yy+5)), fill=rng.choice(STRAW[1:]))
    for i in range(3):
        d.line((x+8+i*2,peak+5+i*4,x+13+i*4,y-17-i), fill=STRAW[1])
    d.line((x-10,peak,x+6,peak-1), fill=STRAW[4])
    d.line((left+2,y-13,x+10,y-13), fill=STRAW[0], width=2)
    if storage:
        logs(d, left+2, y+2)
    if chief:
        d.line((right-2,y-2,right-2,peak-8), fill=INK, width=3)
        d.line((right-2,y-2,right-2,peak-9), fill=WOOD[3])
        d.polygon([(right-1,peak-8),(right+12,peak-6),(right+9,peak+2),
                   (right-1,peak)], fill="#963f37", outline="#4d3032")
        d.line((right+2,peak-5,right+7,peak-4,right+4,peak-2), fill="#edbe70")
        rock(d, right-10, y, 9, 7)


for code, side, width, height in [("01",48,35,34),("02",64,50,43),
                                  ("03",80,56,49),("04",64,45,37)]:
    im, d = sheet(side, side)
    hut(d, side//2, side-8, width, height, chief=code=="03", storage=code=="04")
    save(im, f"BD{code}")

im, d = sheet(80, 64)
shadow(d, (6, 32, 75, 58))
d.polygon([(8,29),(52,23),(71,33),(65,53),(21,57),(8,50)],
          fill="#966945", outline="#654b37")
rng = Random(680)
for _ in range(65):
    x, y = rng.randrange(14, 63), rng.randrange(35, 50)
    d.line((x,y,x+2,y), fill=rng.choice(["#b78b58","#805b3e","#a8794e"]))
fence(d, 9, 23, 56)
fence(d, 8, 42, 15)
fence(d, 53, 40, 16)
for x, y in [(32, 36), (48, 39)]:
    d.line((x,y-10,x,y+5), fill=WOOD[0], width=3)
    d.ellipse((x-5,y-12,x+5,y-3), fill=STRAW[3], outline=WOOD[0])
    d.ellipse((x-3,y-10,x+3,y-5), outline="#973e35")
    d.point((x,y-7), fill=INK)
save(im, "BD05")
