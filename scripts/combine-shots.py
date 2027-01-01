from PIL import Image

base = "C:\\Users\\Umraz_Ansari\\.cache\\opencode\\ui-shots"
paths = [
    base + "\\hero.jpg",
    base + "\\cards.jpg",
    base + "\\match.jpg",
]

imgs = [Image.open(p).convert("RGB") for p in paths]
W = max(1400, max(im.width for im in imgs))
H = 0
for im in imgs:
    H += max(1, int(im.height * W / im.width)) + 24
canvas = Image.new("RGB", (W, H), (255, 246, 221))
y = 20
for im in imgs:
    im2 = im.resize((W, max(1, int(im.height * W / im.width))))
    canvas.paste(im2, (0, y))
    y += im2.height + 24
out = "C:\\Users\\Umraz_Ansari\\problemhunt\\public\\ui-fixes-summary.png"
canvas.save(out)
print("saved", out, canvas.size)
