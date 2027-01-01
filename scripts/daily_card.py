"""Render the ProblemHunt daily card for a given calendar day.

Usage: python problemhunt/scripts/daily_card.py <day-number>
Writes: problemhunt/daily-images/day-XX-<problemId>.png (1080x1350)
"""
import json
import os
import sys
import textwrap

from PIL import Image, ImageDraw, ImageFont

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
CAL = json.load(open(os.path.join(ROOT, "DAILY-CALENDAR.json"), encoding="utf-8"))
FONT_DIR = "C:/Windows/Fonts/"
W, H = 1080, 1350
M = 56


def font(kind, size):
    name = {"display": "ariblk.ttf", "bold": "segoeuib.ttf", "regular": "segoeui.ttf"}[kind]
    return ImageFont.truetype(FONT_DIR + name, size)


def dims(draw, text, fnt):
    b = draw.textbbox((0, 0), text, font=fnt)
    return b[2] - b[0], b[3] - b[1]


def wrap(draw, text, fnt, max_w):
    lines = []
    for para in text.split("\n"):
        words, cur = para.split(), ""
        for w in words:
            trial = (cur + " " + w).strip()
            if dims(draw, trial, fnt)[0] <= max_w or not cur:
                cur = trial
            else:
                lines.append(cur)
                cur = w
        if cur:
            lines.append(cur)
    return lines


def draw_wrapped(draw, text, fnt, x, y, max_w, fill, line_gap=8):
    for line in wrap(draw, text, fnt, max_w):
        draw.text((x, y), line, font=fnt, fill=fill)
        y += dims(draw, line, fnt)[1] + line_gap
    return y


def background(draw, bg, motif, ink, accent):
    draw.rectangle((0, 0, W, H), fill=bg)
    if motif == "dots":
        dot = accent if bg == "#121212" else "#d9cfad"
        for y in range(10, H, 20):
            for x in range(10, W, 20):
                draw.ellipse((x - 1, y - 1, x + 1, y + 1), fill=dot)
    elif motif == "grid":
        line = "#2c3550" if bg == "#121212" else "#d7dbe8"
        for x in range(0, W, 45):
            draw.line((x, 0, x, H), fill=line, width=1)
        for y in range(0, H, 45):
            draw.line((0, y, W, y), fill=line, width=1)
    elif motif == "stripes":
        line = "#242424" if bg == "#121212" else "#eadfc0"
        for y in range(-H, H * 2, 46):
            draw.line((0, y, W, y + W), fill=line, width=8)


def card(draw, box, fill, stroke, shadow, radius=16, off=(6, 6), width=3):
    x0, y0, x1, y1 = box
    draw.rounded_rectangle((x0 + off[0], y0 + off[1], x1 + off[0], y1 + off[1]), radius=radius, fill=shadow)
    draw.rounded_rectangle(box, radius=radius, fill=fill, outline=stroke, width=width)


def pill(draw, text, x, y, fill, ink, stroke, fnt=None):
    fnt = fnt or font("bold", 20)
    tw, th = dims(draw, text, fnt)
    h = th + 24
    draw.rounded_rectangle((x, y, x + tw + 44, y + h), radius=h // 2, fill=fill, outline=stroke, width=3)
    draw.text((x + 22, y + 10), text, font=fnt, fill=ink)
    return h


def header(draw, day, kicker, ink, accent, stroke):
    bf = font("display", 26)
    brand = "⚡ ProblemHunt"
    bw, _ = dims(draw, brand, bf)
    card(draw, (M, M, M + bw + 42, M + 62), accent, stroke, stroke, radius=12)
    draw.text((M + 21, M + 14), brand, font=bf, fill=ink if accent != "#2f55ff" else "#ffffff")
    kf = font("bold", 19)
    kw, _ = dims(draw, kicker, kf)
    kx = W - M - kw - 40
    draw.rounded_rectangle((kx, M + 2, W - M, M + 60), radius=29, fill="#ffffff", outline=stroke, width=3)
    draw.text((kx + 20, M + 18), kicker, font=kf, fill="#121212")
    return M + 96


def footer(draw, link, ink, accent, stroke, dark):
    fy = H - M - 98
    box_fill = "#ffffff" if dark else "#121212"
    txt = "#121212" if dark else "#fff6dd"
    card(draw, (M, fy, W - M, fy + 98), box_fill, stroke, accent if dark else "#2f55ff", radius=14)
    f1 = font("bold", 22)
    draw.text((M + 26, fy + 18), "20 real India problems · evidence + build plans", font=f1, fill=txt)
    f2 = font("bold", 23)
    draw.text((M + 26, fy + 54), "problemhunt-in.web.app/#/match  →  free, no login", font=f2, fill=accent if dark else "#ffd43b")


def headline(draw, text, x, y, max_w, ink, accent, size=62, highlight_last=False):
    f = font("display", size)
    lines = text.split("\n")
    lh = size + 14
    for idx, line in enumerate(lines):
        wrapped = wrap(draw, line, f, max_w)
        for wl in wrapped:
            if highlight_last and idx == len(lines) - 1:
                tw, th = dims(draw, wl, f)
                draw.rounded_rectangle((x - 8, y - 4, x + tw + 12, y + th + 12), radius=8, fill=accent)
            draw.text((x, y), wl, font=f, fill=ink if not (highlight_last and idx == len(lines) - 1) else "#121212")
            y += lh
    return y


def quote_box(draw, text, source, x, y, w, ink, accent, stroke, dark):
    if not text:
        return y
    qf = font("regular", 21)
    lines = wrap(draw, '“' + text + '”', qf, w - 56)
    height = 34 + len(lines) * 32 + 36
    fill = "#ffffff" if dark else "#ffffff"
    card(draw, (x, y, x + w, y + height), fill, stroke, accent, radius=12, off=(4, 4))
    draw.rectangle((x + 16, y + 18, x + 22, y + height - 18), fill=accent)
    cy = y + 22
    for ln in lines:
        draw.text((x + 38, cy), ln, font=qf, fill="#121212")
        cy += 32
    sf = font("bold", 17)
    src = "— " + source if source else ""
    draw.text((x + 38, cy + 4), src[:90], font=sf, fill="#4a443b")
    return y + height


def render(entry):
    st = entry["style"]
    bg, accent, ink, layout, motif = st["bg"], st["accent"], st["ink"], st["layout"], st["motif"]
    dark = bg == "#121212"
    stroke = "#ffffff" if dark else "#121212"
    card_ink = "#121212"

    img = Image.new("RGB", (W, H), bg)
    d = ImageDraw.Draw(img)
    background(d, bg, motif, ink, accent)
    y = header(d, entry["day"], entry["kicker"], ink, accent, stroke)

    if layout == "stat-hero":
        card(d, (M, y, W - M, y + 210), accent, stroke, stroke, radius=16)
        sf = font("display", 104)
        tw, th = dims(d, entry["big"], sf)
        draw_ink = "#ffffff" if accent == "#2f55ff" else "#121212"
        d.text((M + 32, y + 24), entry["big"], font=sf, fill=draw_ink)
        d.text((M + 32, y + 146), entry["biglabel"], font=font("bold", 24), fill=draw_ink)
        y += 244
        y = headline(d, entry["headline"], M, y, W - 2 * M, ink, accent, 60, True) + 18
        y = quote_box(d, entry["quote"], entry["quoteSource"], M, y, W - 2 * M, ink, accent, stroke, dark)

    elif layout == "big-number":
        y = headline(d, entry["headline"], M, y, W - 2 * M, ink, accent, 54) + 16
        card(d, (M, y, W - M, y + 230), accent, stroke, stroke, radius=18)
        sf = font("display", 132)
        d.text((M + 36, y + 26), entry["big"], font=sf, fill="#ffffff" if accent in ("#2f55ff", "#ff5c5c") else "#121212")
        d.text((M + 36, y + 174), entry["biglabel"], font=font("bold", 24), fill="#ffffff" if accent in ("#2f55ff", "#ff5c5c") else "#121212")
        y += 262
        y = quote_box(d, entry["quote"], entry["quoteSource"], M, y, W - 2 * M, ink, accent, stroke, dark)

    elif layout == "timeline":
        y = headline(d, entry["headline"], M, y, W - 2 * M, ink, accent, 58, True) + 26
        steps = ["1. What the app promised", "2. What actually happened", "3. Why nobody fixed it"]
        for s in steps:
            card(d, (M, y, W - M, y + 92), "#ffffff" if not dark else "#1e1e1e", stroke, accent, radius=14, off=(5, 5))
            d.ellipse((M + 26, y + 28, M + 66, y + 68), fill=accent, outline=stroke, width=3)
            d.text((M + 86, y + 28), s, font=font("bold", 27), fill=ink if dark else "#121212")
            y += 112
        pill(d, entry["big"] + " · " + entry["biglabel"], M, y + 4, accent, "#ffffff" if accent == "#2f55ff" else "#121212", stroke)
        y += 100
        y = quote_box(d, entry["quote"], entry["quoteSource"], M, y, W - 2 * M, ink, accent, stroke, dark)

    elif layout == "compare":
        y = headline(d, entry["headline"], M, y, W - 2 * M, ink, accent, 56) + 24
        half = (W - 2 * M - 24) // 2
        labels = [("EXPECTED", "#b9f26b"), ("REALITY", "#ff7aa8")]
        qwords = entry["quote"].split()
        mid = len(qwords) // 2
        texts = ["Booked slot, confirmed doctor, clear address", "Empty clinic, no support, money deducted"]
        if entry["problemId"] == "pg-deposit-fraud":
            texts = ["Sunny room in the listing photos", "Different room, advance gone, deposit held"]
        elif entry["problemId"] == "health-claim-rejection-appeal":
            texts = ["10 years of premiums, cashless claim", "Rejected in 20 minutes, years of appeals"]
        for i, ((lbl, col), txt) in enumerate(zip(labels, texts)):
            x0 = M + i * (half + 24)
            card(d, (x0, y, x0 + half, y + 240), "#ffffff", stroke, col, radius=14)
            d.rounded_rectangle((x0 + 18, y + 18, x0 + half - 18, y + 62), radius=10, fill=col, outline=stroke, width=2)
            d.text((x0 + 32, y + 26), lbl, font=font("display", 22), fill="#121212")
            draw_wrapped(d, txt, font("bold", 24), x0 + 22, y + 86, half - 44, "#121212", 10)
        y += 272
        pill(d, entry["big"] + " · " + entry["biglabel"], M, y, accent, "#ffffff" if accent == "#2f55ff" else "#121212", stroke)
        y += 100
        y = quote_box(d, entry["quote"], entry["quoteSource"], M, y, W - 2 * M, ink, accent, stroke, dark)

    elif layout == "receipt":
        y = headline(d, entry["headline"], M, y, W - 2 * M, ink, accent, 56) + 20
        card(d, (M, y, W - M, y + 340), "#ffffff", stroke, accent, radius=14)
        rf = font("regular", 24)
        rbf = font("bold", 24)
        d.text((M + 32, y + 24), "PROBLEMHUNT · EVIDENCE RECEIPT", font=font("display", 21), fill="#4a443b")
        d.line((M + 30, y + 64, W - M - 30, y + 64), fill="#121212", width=2)
        lines = [
            ("Category", entry["category"]),
            ("Evidence", entry["statLine"][:62]),
            ("Who suffers", entry["pov"][:62]),
            ("Verdict", entry["big"] + " — " + entry["biglabel"][:44]),
        ]
        ry = y + 82
        for k, v in lines:
            d.text((M + 32, ry), k, font=rbf, fill="#121212")
            draw_wrapped(d, v, rf, M + 250, ry, W - 2 * M - 280, "#4a443b", 4)
            ry += 60
        d.line((M + 30, y + 306, W - M - 30, y + 306), fill="#121212", width=2)
        y += 368
        y = quote_box(d, entry["quote"], entry["quoteSource"], M, y, W - 2 * M, ink, accent, stroke, dark)

    if y > H - M - 110:
        print(f"WARNING day {entry['day']}: content ends at y={y}, footer starts at {H - M - 98}")

    out_dir = os.path.join(ROOT, "daily-images")
    os.makedirs(out_dir, exist_ok=True)
    out = os.path.join(out_dir, f"day-{entry['day']:02d}-{entry['problemId']}.png")
    img.save(out)
    return out


if __name__ == "__main__":
    day = int(sys.argv[1])
    entry = next(e for e in CAL["days"] if e["day"] == day)
    print(render(entry))
