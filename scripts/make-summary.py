from PIL import Image, ImageDraw, ImageFont
import os

src = r"C:\Users\Umraz_Ansari\.cache\opencode\ui-shots-v2"
out_png = r"C:\Users\Umraz_Ansari\problemhunt\public\ui-fixes-summary.png"
shots_dir = r"C:\Users\Umraz_Ansari\problemhunt\public\ui-shots"
os.makedirs(shots_dir, exist_ok=True)

# copy individual shots for public URLs
copies = {
    "hero-1440.jpg": "hero-1440.jpg",
    "cards-1440.jpg": "cards-1440.jpg",
    "match-grid-1440.jpg": "match-1440.jpg",
    "hero-375.jpg": "hero-375.jpg",
    "cards-375.jpg": "cards-375.jpg",
    "match-grid-375.jpg": "match-375.jpg",
    "top-375.jpg": "mobile-top-375.jpg",
}
for s, d in copies.items():
    with open(os.path.join(src, s), "rb") as f:
        data = f.read()
    with open(os.path.join(shots_dir, d), "wb") as f:
        f.write(data)

sections = [
    ("FIX 1 - Hero: 55/45 split, 48px gap, 3-card stack, 2 stickers", "hero-1440.jpg"),
    ("FIX 2 - Card grid: 3 columns, 24px gap, inline tags, aligned rows", "cards-1440.jpg"),
    ("FIX 3 - Match results: % match on its own line, tags below", "match-grid-1440.jpg"),
    ("MOBILE 375px - HERO", "hero-375.jpg"),
    ("MOBILE 375px - CARDS", "cards-375.jpg"),
    ("MOBILE 375px - MATCH", "match-grid-375.jpg"),
]

W = 1440
pad = 26
out_w = W + pad * 2
out_h = pad

def load_img(name):
    return Image.open(os.path.join(src, name)).convert("RGB")

font_path = r"C:\Windows\Fonts\arialbd.ttf"
try:
    title_font = ImageFont.truetype(font_path, 26)
    small_font = ImageFont.truetype(font_path, 18)
except Exception:
    title_font = ImageFont.load_default()
    small_font = ImageFont.load_default()

header_h = 64
out_h += header_h

prepared = []
for caption, name in sections:
    im = load_img(name)
    if im.width > W:
        im = im.resize((W, int(im.height * W / im.width)), Image.LANCZOS)
    elif im.width < W:
        im = im.resize((min(W, im.width * 2), int(im.height * min(W, im.width * 2) / im.width)), Image.LANCZOS) if False else im
    card_w = W
    h = 46 + im.height
    prepared.append((caption, im, h))
    out_h += h + pad

# arrange mobile shots side by side to save height
final_items = []
mobile_items = [p for p in prepared if p[0].startswith("MOBILE")]
desktop_items = [p for p in prepared if not p[0].startswith("MOBILE")]

canvas_h = pad + header_h + pad
for caption, im, h in desktop_items:
    canvas_h += h + pad

# mobile row: three shots side by side, each scaled to 340 wide
m_scale_w = 340
m_imgs = []
for caption, im, h in mobile_items:
    nim = im.resize((m_scale_w, int(im.height * m_scale_w / im.width)), Image.LANCZOS)
    if nim.height > 1180:
        nim = nim.crop((0, 0, nim.width, 1180))
    m_imgs.append((caption, nim))
mobile_row_h = 46 + max(im.height for _, im in m_imgs) if m_imgs else 0
if m_imgs:
    canvas_h += mobile_row_h + pad

canvas = Image.new("RGB", (out_w, canvas_h), (255, 246, 221))
draw = ImageDraw.Draw(canvas)

# header
y = pad
draw.rectangle([pad, y, pad + W, y + header_h - 8], fill=(18, 18, 18))
draw.text((pad + 20, y + 14), "PROBLEMHUNT - LAYOUT FIXES (LIVE CHECK: 1440 / 1024 / 768 / 375px)", font=title_font, fill=(255, 212, 59))
y += header_h + pad - 8

def draw_caption(text, x, yy, font):
    tw = draw.textlength(text, font=font)
    draw.rectangle([x, yy, x + tw + 24, yy + 34], fill=(47, 85, 255))
    draw.text((x + 12, yy + 7), text, font=font, fill=(255, 255, 255))

for caption, im, h in desktop_items:
    draw_caption(caption, pad, y, small_font)
    canvas.paste(im, (pad, y + 46))
    draw.rectangle([pad, y + 46, pad + im.width + 3, y + 46 + im.height + 3], outline=(18, 18, 18), width=3)
    y += h + pad

if m_imgs:
    x = pad
    for caption, im in m_imgs:
        draw_caption(caption, x, y, small_font)
        canvas.paste(im, (x, y + 46))
        draw.rectangle([x, y + 46, x + im.width + 3, y + 46 + im.height + 3], outline=(18, 18, 18), width=3)
        x += im.width + 28
    y += mobile_row_h + pad

canvas.save(out_png, optimize=True)
print("saved", out_png, canvas.size)
