from PIL import Image, ImageDraw, ImageFont

W, H = 1080, 1920
cream = (255, 246, 221)
ink = (18, 18, 18)
yellow = (255, 212, 59)
blue = (47, 85, 255)
pink = (255, 122, 168)
white = (255, 255, 255)
F_BLACK = "C:/Windows/Fonts/ariblk.ttf"
F_BOLD = "C:/Windows/Fonts/segoeuib.ttf"
F_REG = "C:/Windows/Fonts/segoeui.ttf"

img = Image.new("RGB", (W, H), cream)
d = ImageDraw.Draw(img)

for y in range(120, H - 120, 28):
    for x in range(14, W, 28):
        d.ellipse([x-1, y-1, x+1, y+1], fill=(214, 200, 168))


def fit(text, path, max_size, max_w):
    s = max_size
    while s > 8:
        f = ImageFont.truetype(path, s)
        if d.textlength(text, font=f) <= max_w:
            return f
        s -= 2
    return ImageFont.truetype(path, 8)


def shadow(box, radius, fill, off=14, width=8):
    x0, y0, x1, y1 = box
    d.rounded_rectangle([x0+off, y0+off, x1+off, y1+off], radius=radius, fill=ink)
    d.rounded_rectangle(box, radius=radius, fill=fill, outline=ink, width=width)


# top banner
d.rectangle([0, 0, W, 100], fill=yellow)
d.line([0, 100, W, 100], fill=ink, width=8)
f_top = ImageFont.truetype(F_BOLD, 34)
d.text((44, 32), "INDIA-FIRST  •  REAL EVIDENCE  •  FREE", font=f_top, fill=ink)

# logo
logo = [70, 190, 196, 290]
shadow(logo, 26, pink, off=10, width=6)
d.rounded_rectangle(logo, radius=26, fill=ink)
f_q = ImageFont.truetype(F_BLACK, 74)
d.text((104, 198), "?", font=f_q, fill=yellow)
f_logo = fit("PROBLEMHUNT", F_BLACK, 72, 700)
d.text((224, 208), "PROBLEMHUNT", font=f_logo, fill=ink)

# big headline
f_h = ImageFont.truetype(F_BLACK, 120)
d.text((64, 400), "STOP", font=f_h, fill=ink)
d.text((64, 540), "GUESSING.", font=f_h, fill=ink)
d.text((64, 720), "START", font=f_h, fill=ink)
d.text((64, 860), "HUNTING", font=f_h, fill=ink)

txt = "REAL PROBLEMS."
f_h2 = fit(txt, F_BLACK, 112, 900)
tw = d.textlength(txt, font=f_h2)
box = [58, 1040, 58 + tw + 60, 1204]
shadow(box, 8, yellow, off=14, width=7)
d.rounded_rectangle(box, radius=8, fill=yellow, outline=ink, width=7)
d.text((88, 1058), txt, font=f_h2, fill=ink)

# sublines
f_sub = ImageFont.truetype(F_BOLD, 46)
d.text((64, 1270), "20 deep India-first startup problems", font=f_sub, fill=ink)
d.text((64, 1334), "with real evidence + what to build.", font=f_sub, fill=ink)

# URL pill
f_url = fit("problemhunt-in.web.app", F_BLACK, 66, 820)
uw = d.textlength("problemhunt-in.web.app", font=f_url)
boxu = [64, 1470, 64 + uw + 80, 1584]
shadow(boxu, 24, blue, off=14, width=7)
d.rounded_rectangle(boxu, radius=24, fill=blue, outline=ink, width=7)
d.text((104, 1492), "problemhunt-in.web.app", font=f_url, fill=white)

# CTA
f_cta = ImageFont.truetype(F_BOLD, 44)
d.text((66, 1640), "TAP PROFILE  >  LINK IN BIO", font=f_cta, fill=ink)

# bottom bar
d.rectangle([0, H - 110, W, H], fill=pink)
d.line([0, H - 110, W, H - 110], fill=ink, width=8)
f_b = ImageFont.truetype(F_BOLD, 32)
d.text((44, H - 76), "TAKE THE 10-SEC MATCHER  •  NO LOGIN", font=f_b, fill=ink)

out = "C:/Users/Umraz_Ansari/problemhunt/public/ig-story.png"
img.save(out, "PNG")
print("saved", out, img.size)
