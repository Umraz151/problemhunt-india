from PIL import Image, ImageDraw, ImageFont

W = H = 1080
cream = (255, 246, 221)
ink = (18, 18, 18)
yellow = (255, 212, 59)
blue = (47, 85, 255)
pink = (255, 122, 168)
white = (255, 255, 255)

F_BLACK = "C:/Windows/Fonts/ariblk.ttf"
F_BOLD = "C:/Windows/Fonts/segoeuib.ttf"

img = Image.new("RGB", (W, H), cream)
d = ImageDraw.Draw(img)

# dot grid
step = 26
for y in range(120, H - 90, step):
    for x in range(12, W, step):
        d.ellipse([x-1, y-1, x+1, y+1], fill=(214, 200, 168))


def fit_font(draw, text, path, max_size, max_width):
    size = max_size
    while size > 8:
        f = ImageFont.truetype(path, size)
        if draw.textlength(text, font=f) <= max_width:
            return f
        size -= 2
    return ImageFont.truetype(path, 8)


def shadow_rect(draw, box, radius, fill, shadow_off=10, width=5):
    x0, y0, x1, y1 = box
    draw.rounded_rectangle([x0+shadow_off, y0+shadow_off, x1+shadow_off, y1+shadow_off], radius=radius, fill=ink)
    draw.rounded_rectangle(box, radius=radius, fill=fill, outline=ink, width=width)


# top bar
d.rectangle([0, 0, W, 78], fill=yellow)
d.line([0, 78, W, 78], fill=ink, width=6)
f_top = ImageFont.truetype(F_BOLD, 24)
top_text = "• INDIA-FIRST • REAL EVIDENCE • 20 DEEP PROBLEMS • WHAT TO BUILD • NO LOGIN "
tw = d.textlength(top_text, font=f_top)
x = -tw * 0.15
while x < W:
    d.text((x, 27), top_text, font=f_top, fill=ink)
    x += tw

# logo box
logo_box = [70, 130, 180, 200]
shadow_rect(d, logo_box, 22, pink, shadow_off=8)
d.rounded_rectangle(logo_box, radius=22, fill=ink)
f_q = ImageFont.truetype(F_BLACK, 52)
d.text((98, 138), "?", font=f_q, fill=yellow)

f_logo = ImageFont.truetype(F_BLACK, 46)
d.text((205, 144), "PROBLEMHUNT", font=f_logo, fill=ink)

# URL pill top right
pill = [684, 130, 1016, 202]
shadow_rect(d, pill, 18, yellow, shadow_off=10)
d.rounded_rectangle(pill, radius=18, fill=yellow, outline=ink, width=5)
f_url_small = fit_font(d, "problemhunt-in.web.app", F_BLACK, 29, 290)
u = "problemhunt-in.web.app"
uw = d.textlength(u, font=f_url_small)
d.text((684 + (332 - uw)/2, 148), u, font=f_url_small, fill=ink)

# headline
f_h1 = ImageFont.truetype(F_BLACK, 94)
d.text((70, 262), "STOP GUESSING.", font=f_h1, fill=ink)
d.text((70, 378), "START HUNTING", font=f_h1, fill=ink)

# yellow highlight box for REAL PROBLEMS.
txt = "REAL PROBLEMS."
f_h2 = fit_font(d, txt, F_BLACK, 108, 910)
tw2 = d.textlength(txt, font=f_h2)
box2 = [62, 515, 62 + tw2 + 64, 665]
shadow_rect(d, box2, 6, yellow, shadow_off=12, width=6)
d.rounded_rectangle(box2, radius=6, fill=yellow, outline=ink, width=6)
d.text((94, 533), txt, font=f_h2, fill=ink)

# subline (two lines)
f_sub = ImageFont.truetype(F_BOLD, 32)
line1 = "20 deep India-first problems with real evidence"
line2 = "— plus exactly what to build."
d.text((70, 716), line1, font=f_sub, fill=ink)
rx0 = 70 + d.textlength("20 deep India-first problems with ", font=f_sub)
rx1 = rx0 + d.textlength("real evidence", font=f_sub)
d.rectangle([rx0 - 2, 735, rx1 + 2, 770], fill=pink)
d.text((70, 716), line1, font=f_sub, fill=ink)
d.text((70, 766), line2, font=f_sub, fill=ink)

# chips
chip_defs = [
    ("UPI FRAUD RECOVERY", yellow, ink),
    ("PG DEPOSIT FRAUD", pink, ink),
    ("HEALTH CLAIM APPEALS", blue, white),
]
chip_size = 23
while chip_size > 10:
    f_chip = ImageFont.truetype(F_BLACK, chip_size)
    total = sum(d.textlength(l, font=f_chip) + 40 for l, _, _ in chip_defs) + 18 * (len(chip_defs) - 1)
    if total <= 950:
        break
    chip_size -= 1
cx = 70
for label, color, tcol in chip_defs:
    cw = d.textlength(label, font=f_chip)
    box = [cx, 842, cx + cw + 40, 906]
    shadow_rect(d, box, 16, color, shadow_off=8)
    d.rounded_rectangle(box, radius=16, fill=color, outline=ink, width=5)
    d.text((cx + 20, 842 + (64 - chip_size) / 2 - 2), label, font=f_chip, fill=tcol)
    cx = box[2] + 18

# bottom bar
d.rectangle([0, H - 84, W, H], fill=blue)
d.line([0, H - 84, W, H - 84], fill=ink, width=6)
f_bot = ImageFont.truetype(F_BOLD, 22)
bot = "• 1,300+ PLAY STORE REVIEWS MINED • 450+ JOB POSTS • REDDIT • NEWS • X "
bw = d.textlength(bot, font=f_bot)
x = -bw * 0.1
while x < W:
    d.text((x, H - 56), bot, font=f_bot, fill=white)
    x += bw

out = "C:/Users/Umraz_Ansari/problemhunt/public/ig-square.png"
img.save(out, "PNG")
print("saved", out, img.size)
