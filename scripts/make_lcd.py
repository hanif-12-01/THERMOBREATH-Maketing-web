"""Draw the nonclinical portrait LCD artwork packed into the handheld web model.

Layout follows the handheld dashboard concept (header, status card, temperature row,
breathing waveform), but every label states that the screen shows sample data.
"""

from math import exp, sin, pi
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont

root = Path(__file__).resolve().parents[1]
W, H = 1080, 1610
image = Image.new("RGB", (W, H), "#0d1f3a")
draw = ImageDraw.Draw(image)
fonts = Path("C:/Windows/Fonts")


def font(size, bold=False):
    return ImageFont.truetype(str(fonts / ("segoeuib.ttf" if bold else "segoeui.ttf")), size)


def text(x, y, value, size, fill, bold=False, anchor="la"):
    draw.text((x, y), value, fill=fill, font=font(size, bold), anchor=anchor)


# Status bar and header.
text(54, 36, "08:30  •  Sesi demo", 28, "#8ea3bf", True, "lm")
draw.ellipse((816, 27, 834, 45), fill="#22c55e")
text(1012, 36, "Sensor aktif", 28, "#dbe7f5", True, "rm")
draw.rounded_rectangle((46, 72, 112, 138), 16, fill="#2563eb", outline="#60a5fa", width=3)
for cx in (66, 92):
    draw.ellipse((cx - 13, 88, cx + 13, 128), fill="#f1f7ff")
draw.line((79, 84, 79, 108), fill="#2563eb", width=6)
text(132, 76, "THERMOBREATH", 38, "#f1f7ff", True)
text(132, 120, "Konsep skrining napas · R&D", 25, "#8cc4ff")
draw.rounded_rectangle((858, 80, 1032, 132), 26, fill="#3a1c2a", outline="#f87171", width=3)
text(945, 106, "SIMULASI", 27, "#fca5a5", True, "mm")
draw.line((0, 160, W, 160), fill="#1e3a5f", width=3)

# Status card (sample interface state, not a result).
draw.rounded_rectangle((40, 182, 1040, 790), 34, fill="#2a1626", outline="#f87171", width=5)
text(540, 234, "CONTOH TAMPILAN ANTARMUKA", 30, "#d7dee9", True, "mm")
text(540, 330, "MODE", 70, "#fca5a5", True, "mm")
text(540, 410, "SIMULASI", 70, "#fca5a5", True, "mm")
for row, line in enumerate(("Layar ini memakai data contoh nonklinis", "untuk demonstrasi alur perangkat.")):
    text(540, 486 + row * 44, line, 31, "#e8edf5", anchor="mm")
draw.rounded_rectangle((70, 690, 1010, 762), 20, fill="#7f1d1d", outline="#f87171", width=3)
text(540, 726, "Bukan hasil diagnosis medis", 31, "#ffffff", True, "mm")

# Temperature row.
draw.rounded_rectangle((40, 816, 1040, 966), 30, fill="#12274a", outline="#1f3b66", width=3)
draw.rounded_rectangle((66, 848, 152, 936), 18, fill="#13335c", outline="#38bdf8", width=3)
draw.rounded_rectangle((100, 862, 118, 906), 9, fill="#e0f2fe")
draw.ellipse((92, 896, 126, 930), fill="#38bdf8")
text(178, 862, "SUHU RUANG SENSOR · CONTOH", 25, "#8ea3bf", True)
text(178, 900, "Kondisi ruang sensor stabil", 33, "#f1f7ff", True)
text(1008, 892, "29,4 °C", 62, "#38bdf8", True, "rm")

# Breathing waveform card.
draw.rounded_rectangle((40, 992, 1040, 1474), 30, fill="#12274a", outline="#1f3b66", width=3)
text(66, 1034, "Pola napas · data contoh", 32, "#f1f7ff", True, "lm")
text(1014, 1034, "Ilustratif", 27, "#7dd3fc", True, "rm")
draw.rounded_rectangle((64, 1068, 1016, 1450), 22, fill="#0a1830", outline="#1b345a", width=2)
for y in (1163, 1259, 1355):
    draw.line((72, y, 1008, y), fill="#183153", width=2)
points = []
for step in range(461):
    t = step / 460
    breath = sum(exp(-((t - c) / .07) ** 2) for c in (.17, .42, .66))
    tail = .08 * sin(2 * pi * t * 9) * max(0, t - .78) * 4
    points.append((76 + t * 928, 1420 - (breath * .82 + tail + .05) * 300))
draw.polygon(points + [(1004, 1440), (76, 1440)], fill="#0f3550")
draw.line(points, fill="#38bdf8", width=7, joint="curve")

draw.rounded_rectangle((48, 1500, 1032, 1572), 20, fill="#091426", outline="#1b2e4d", width=2)
text(540, 1536, "Konsep R&D — evaluasi klinis tetap oleh tenaga kesehatan", 28, "#9fb0c6", True, "mm")

out = root / "docs/qa/lcd-texture.png"
out.parent.mkdir(parents=True, exist_ok=True)
image.save(out)
print("LCD", out)
