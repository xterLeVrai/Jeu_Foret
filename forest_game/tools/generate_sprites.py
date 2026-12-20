#!/usr/bin/env python3
"""Génère les planches de sprites pixel-art du jeu (aucune dépendance hors Pillow).

Chaque planche est une bande horizontale de frames 24x24 (16x16 pour le chien),
transparente, dessinée en dur pixel par pixel pour rester cohérente avec le
décor de la clairière. Relancer ce script après modification :

    python3 forest_game/tools/generate_sprites.py
"""

from pathlib import Path
from PIL import Image

OUT_DIR = Path(__file__).resolve().parent.parent / "sprites"


def rgba(hex_color, alpha=255):
    hex_color = hex_color.lstrip("#")
    return (int(hex_color[0:2], 16), int(hex_color[2:4], 16), int(hex_color[4:6], 16), alpha)


class Canvas:
    def __init__(self, w, h):
        self.w, self.h = w, h
        self.p = [[None] * w for _ in range(h)]

    def px(self, x, y, c):
        if 0 <= x < self.w and 0 <= y < self.h and c is not None:
            self.p[y][x] = c

    def rect(self, x0, y0, x1, y1, c):
        for y in range(y0, y1 + 1):
            for x in range(x0, x1 + 1):
                self.px(x, y, c)

    def hline(self, x0, x1, y, c):
        for x in range(x0, x1 + 1):
            self.px(x, y, c)

    def vline(self, x, y0, y1, c):
        for y in range(y0, y1 + 1):
            self.px(x, y, c)

    def ellipse(self, cx, cy, rx, ry, c):
        for y in range(self.h):
            for x in range(self.w):
                if ((x + 0.5 - cx) / rx) ** 2 + ((y + 0.5 - cy) / ry) ** 2 <= 1.0:
                    self.px(x, y, c)

    def image(self):
        img = Image.new("RGBA", (self.w, self.h), (0, 0, 0, 0))
        for y in range(self.h):
            for x in range(self.w):
                c = self.p[y][x]
                if c is not None:
                    img.putpixel((x, y), c)
        return img


# ---------------------------------------------------------------------------
# Palette commune (cohérente avec le décor de la clairière : verts profonds, bois chaud)
# ---------------------------------------------------------------------------
OUT = rgba("#2b1b17")
OUT2 = rgba("#4a2e22")
WHITE = rgba("#fdfaf0")
CREAM = rgba("#f8edd8")

# Fille
G_HAIR = rgba("#673a24")
G_HAIR_H = rgba("#8f5432")
G_HAIR_D = rgba("#42241a")
G_TEAL = rgba("#3fb8b0")
G_TEAL_D = rgba("#2a8f8a")
G_SKIN = rgba("#f7cda6")
G_SKIN_SH = rgba("#e0a57d")
G_BLUSH = rgba("#f08f8a")
G_SHIRT = rgba("#f5a642")
G_SHIRT_L = rgba("#ffe0a3")
G_SHIRT_D = rgba("#d6802c")
G_DENIM = rgba("#60aaca")
G_DENIM_D = rgba("#3f80a2")
G_DENIM_H = rgba("#96d2e6")
G_SHOE = rgba("#f5e7db")
G_SHOE_D = rgba("#c98f86")
G_EYE = rgba("#3b241a")
G_EYE_L = rgba("#6b3b22")
G_MOUTH = rgba("#9c5240")
G_BUTTON = rgba("#ffd166")

# Chien
D_BODY = rgba("#c4844a")
D_BODY_H = rgba("#e6aa69")
D_BODY_D = rgba("#96603a")
D_CREAM = rgba("#faead0")
D_CREAM_D = rgba("#dcc4a0")
D_EAR = rgba("#6e4024")
D_COLLAR = rgba("#2ecc71")
D_COLLAR_D = rgba("#1e9e55")
D_NOSE = rgba("#2b1b17")
D_TONGUE = rgba("#ef8080")

# Renard
F_ORANGE = rgba("#e8742a")
F_LIGHT = rgba("#ffa04a")
F_DARK = rgba("#b64c1c")
F_CREAM = rgba("#fdf1dc")
F_TIP = rgba("#fffaf0")
F_SOCK = rgba("#4a2c1e")
F_EYE = rgba("#26160e")

# Lapin
R_FUR = rgba("#f8f0e2")
R_LIGHT = rgba("#fffdf7")
R_SHADOW = rgba("#d6c7b1")
R_DARK = rgba("#b09d83")
R_PINK = rgba("#f4aaae")
R_EYE = rgba("#30201a")

# Poule
C_BODY = rgba("#faf4e5")
C_SHADE = rgba("#d6cab6")
C_HI = rgba("#ffffff")
C_BEAK = rgba("#f7b738")
C_BEAK_D = rgba("#c9861f")
C_COMB = rgba("#e24a40")
C_COMB_D = rgba("#b0302c")
C_EYE = rgba("#30201a")
C_LEG = rgba("#eca032")

# Poule d'or (palette dérivée)
A_BODY = rgba("#ffd54f")
A_SHADE = rgba("#e0a428")
A_HI = rgba("#fff3b0")
A_BEAK = rgba("#ff9f1a")
A_BEAK_D = rgba("#cc7410")
A_COMB = rgba("#e2572f")
A_COMB_D = rgba("#b13a1e")
A_LEG = rgba("#d98a1c")


# ---------------------------------------------------------------------------
# FILLE — 24x24, 6 frames : idle 0-1, walk 2-5
# ---------------------------------------------------------------------------
def draw_girl_pigtails(c, bob, swing):
    # Pigtail arrière (côté gauche de l'image)
    for x, y, col in [
        (4, 6, G_HAIR), (5, 6, G_HAIR),
        (2, 7, G_HAIR), (3, 7, G_HAIR_H), (4, 7, G_HAIR), (5, 7, G_HAIR),
        (1, 8, G_HAIR), (2, 8, G_HAIR_H), (3, 8, G_HAIR_H), (4, 8, G_HAIR), (5, 8, G_HAIR),
        (1, 9, G_HAIR), (2, 9, G_HAIR), (3, 9, G_HAIR), (4, 9, G_HAIR), (5, 9, G_HAIR_D),
        (2, 10, G_HAIR), (3, 10, G_HAIR), (4, 10, G_TEAL), (5, 10, G_TEAL_D),
    ]:
        c.px(x, y + bob, col)
    sx = swing
    for i, (x0, x1, y, col) in enumerate([
        (3, 4, 11, G_TEAL), (3, 4, 12, G_HAIR),
        (3, 5, 13, G_HAIR), (2, 4, 14, G_HAIR),
        (1, 3, 15, G_HAIR), (2, 3, 16, G_HAIR),
    ]):
        for x in range(x0, x1 + 1):
            if x == x1 and y >= 13:
                c.px(x + sx, y + bob, G_HAIR_D)
            else:
                c.px(x + sx, y + bob, col)
    c.px(2 + sx, 16 + bob, G_HAIR_D)

    # Pigtail avant (côté droit)
    for x, y, col in [
        (18, 6, G_HAIR), (19, 6, G_HAIR),
        (17, 7, G_HAIR_D), (18, 7, G_HAIR), (19, 7, G_HAIR_H), (20, 7, G_HAIR_H),
        (17, 8, G_HAIR_D), (18, 8, G_HAIR), (19, 8, G_HAIR_H), (20, 8, G_HAIR_H), (21, 8, G_HAIR),
        (17, 9, G_HAIR_D), (18, 9, G_HAIR), (19, 9, G_HAIR), (20, 9, G_HAIR_H), (21, 9, G_HAIR),
        (17, 10, G_TEAL), (18, 10, G_TEAL_D), (19, 10, G_HAIR), (20, 10, G_HAIR_D),
    ]:
        c.px(x, y + bob, col)
    for x0, x1, y, col in [
        (17, 18, 11, G_TEAL), (17, 19, 12, G_HAIR),
        (18, 20, 13, G_HAIR), (18, 20, 14, G_HAIR),
        (19, 21, 15, G_HAIR), (19, 20, 16, G_HAIR),
    ]:
        for x in range(x0, x1 + 1):
            col2 = G_HAIR_D if (x == x0 and y >= 13) else col
            c.px(x + swing, y + bob, col2)
    c.px(21 + swing, 16 + bob, G_HAIR_D)


def draw_girl_frame(params):
    c = Canvas(24, 24)
    bob = params.get("bob", 0)
    blink = params.get("blink", False)
    tail = params.get("tail", 0)
    arm_l = params.get("armL", 0)
    arm_r = params.get("armR", 0)
    leg_l = params.get("legL", (0, 0))   # (dx, lift)
    leg_r = params.get("legR", (0, 0))

    # 1. Pigtails derrière
    draw_girl_pigtails(c, bob, tail)

    # 2. Jambes + chaussures (non affectées par le bob du haut du corps)
    def draw_leg(base_x, foot_out, off):
        dx, lift = off
        x0 = base_x + dx
        top = 19 - lift
        # jambe (jean)
        c.rect(x0, top, x0 + 2, top + 1, G_DENIM)
        c.vline(x0 + 2, top, top + 1, G_DENIM_D)
        c.px(x0, top + 1, G_DENIM_H)
        # chaussure
        s0 = x0 - (1 if foot_out < 0 else 0)
        s1 = x0 + 2 + (1 if foot_out > 0 else 0)
        sy = 21 - lift
        c.hline(s0, s1, sy, G_SHOE)
        c.px(s0 if foot_out < 0 else s1, sy, G_SHOE_D if foot_out < 0 else G_SHOE)
        c.hline(s0, s1, sy + 1, G_SHOE_D)
        c.px(s1, sy + 1, G_SHOE_D)

    draw_leg(9, -1, leg_l)
    draw_leg(13, 1, leg_r)

    # 3. Bras (derrière le buste, légèrement décalés par la marche)
    carry = params.get("carry", False)
    if carry:
        # Bras écartés pour garder l'équilibre avec l'animal porté au-dessus de la tête
        y0 = 15 + bob
        c.hline(5, 7, y0, G_SHIRT)
        c.hline(5, 7, y0 + 1, G_SHIRT_D)
        c.hline(3, 4, y0, G_SKIN)
        c.px(3, y0 + 1, G_SKIN_SH)
        c.hline(17, 19, y0, G_SHIRT)
        c.hline(17, 19, y0 + 1, G_SHIRT_D)
        c.hline(20, 21, y0, G_SKIN)
        c.px(21, y0 + 1, G_SKIN_SH)
    else:
        def draw_arm(side, dx):
            if side == "L":
                x0, x1 = 6 + dx, 7 + dx
            else:
                x0, x1 = 17 + dx, 18 + dx
            y0 = 14 + bob
            c.rect(x0, y0, x1, y0 + 1, G_SHIRT)
            c.vline(x0 if side == "L" else x1, y0, y0 + 1, G_SHIRT_D)
            c.rect(x0, y0 + 2, x1, y0 + 3, G_SKIN)
            c.px(x0 if side == "L" else x1, y0 + 3, G_SKIN_SH)

        draw_arm("L", arm_l)
        draw_arm("R", arm_r)

    # 4. Buste : tee-shirt rayé + salopette
    yb = bob
    # tee-shirt
    c.hline(8, 16, 13 + yb, G_SHIRT)
    c.px(8, 13 + yb, G_SHIRT_D)
    c.px(16, 13 + yb, G_SHIRT_D)
    c.hline(8, 16, 14 + yb, G_SHIRT_L)
    c.hline(8, 16, 15 + yb, G_SHIRT)
    c.px(8, 15 + yb, G_SHIRT_D)
    c.px(16, 15 + yb, G_SHIRT_D)
    c.px(8, 16 + yb, G_SHIRT_D)
    c.px(16, 16 + yb, G_SHIRT_D)
    # col
    c.hline(11, 13, 13 + yb, G_SKIN_SH)
    # bretelles + boutons
    c.vline(9, 14 + yb, 15 + yb, G_DENIM)
    c.vline(15, 14 + yb, 15 + yb, G_DENIM)
    c.px(9, 16 + yb, G_BUTTON)
    c.px(15, 16 + yb, G_BUTTON)
    # bib et taille
    c.hline(10, 14, 16 + yb, G_DENIM)
    c.hline(11, 13, 16 + yb, G_DENIM_H)
    c.hline(8, 16, 17 + yb, G_DENIM)
    c.hline(9, 15, 17 + yb, G_DENIM_H)
    c.hline(8, 16, 18 + yb, G_DENIM)
    c.hline(9, 15, 18 + yb, G_DENIM_D)
    c.px(10, 17 + yb, G_DENIM)
    c.px(14, 17 + yb, G_DENIM)
    c.hline(8, 8, 17 + yb, G_DENIM_D)
    c.px(16, 17 + yb, G_DENIM_D)
    c.px(8, 18 + yb, G_DENIM_D)
    c.px(16, 18 + yb, G_DENIM_D)

    # 5. Tête
    yh = bob
    # contour + peau
    c.ellipse(12, 8.0 + yh, 5.4, 5.3, OUT)
    c.ellipse(12, 8.3 + yh, 5.0, 4.8, G_SKIN)
    # ombre de peau sur le bas du visage
    for x in range(9, 16):
        c.px(x, 12 + yh, G_SKIN_SH if x < 14 else G_SKIN)
    # cheveux (calotte + frange)
    hair_rows = [
        (2, 8, 15, G_HAIR),
        (3, 7, 16, G_HAIR),
        (4, 6, 17, G_HAIR),
        (5, 6, 17, G_HAIR),
        (6, 6, 15, G_HAIR),
    ]
    for y, x0, x1, col in hair_rows:
        c.hline(x0, x1, y + yh, col)
    # reflets et ombres des cheveux
    c.hline(9, 13, 2 + yh, G_HAIR_H)
    c.hline(8, 11, 3 + yh, G_HAIR_H)
    c.hline(7, 9, 4 + yh, G_HAIR_H)
    c.px(15, 4 + yh, G_HAIR_D)
    c.px(16, 4 + yh, G_HAIR_D)
    c.px(16, 5 + yh, G_HAIR_D)
    c.px(17, 5 + yh, G_HAIR_D)
    c.px(14, 6 + yh, G_HAIR_D)
    c.px(15, 6 + yh, G_HAIR_D)
    # mèches latérales
    c.px(6, 7 + yh, G_HAIR_D)
    c.px(7, 7 + yh, G_HAIR)
    c.px(6, 8 + yh, G_HAIR_D)
    c.px(7, 8 + yh, G_HAIR)
    c.px(17, 6 + yh, G_HAIR_D)
    c.px(17, 7 + yh, G_HAIR_D)
    c.px(16, 7 + yh, G_HAIR)
    # oreille gauche
    c.px(7, 9 + yh, G_SKIN_SH)

    # visage
    if blink:
        c.hline(9, 10, 9 + yh, G_EYE)
        c.hline(14, 15, 9 + yh, G_EYE)
        c.px(9, 8 + yh, G_SKIN_SH)
        c.px(14, 8 + yh, G_SKIN_SH)
    else:
        # grands yeux brillants
        c.px(9, 8 + yh, WHITE)
        c.px(10, 8 + yh, G_EYE)
        c.px(9, 9 + yh, G_EYE)
        c.px(10, 9 + yh, G_EYE_L)
        c.px(9, 10 + yh, G_EYE)
        c.px(10, 10 + yh, G_EYE)
        c.px(14, 8 + yh, WHITE)
        c.px(15, 8 + yh, G_EYE)
        c.px(14, 9 + yh, G_EYE_L)
        c.px(15, 9 + yh, G_EYE)
        c.px(14, 10 + yh, G_EYE)
        c.px(15, 10 + yh, G_EYE)
    # joues
    c.px(8, 11 + yh, G_BLUSH)
    c.px(16, 11 + yh, G_BLUSH)
    # nez + sourire
    c.px(12, 11 + yh, G_SKIN_SH)
    c.px(11, 12 + yh, G_MOUTH)
    c.px(12, 12 + yh, G_MOUTH)
    c.px(13, 12 + yh, G_MOUTH)
    c.px(10, 11 + yh, G_SKIN_SH)
    c.px(14, 11 + yh, G_SKIN_SH)

    return c.image()


def build_girl():
    frames = []
    # idle 0-1 : respiration / clignement
    frames.append(draw_girl_frame({"bob": 0}))
    frames.append(draw_girl_frame({"bob": 0, "tail": 1, "blink": False, "armL": 0, "armR": 0}))
    # walk 0-3 (2-5)
    walk = [
        {"bob": 0, "legL": (1, 0), "legR": (-1, 0), "armL": -1, "armR": 1, "tail": 1},
        {"bob": -1, "legL": (0, 1), "legR": (0, 0), "armL": 0, "armR": 0, "tail": 0},
        {"bob": 0, "legL": (-1, 0), "legR": (1, 0), "armL": 1, "armR": -1, "tail": -1},
        {"bob": -1, "legL": (0, 0), "legR": (0, 1), "armL": 0, "armR": 0, "tail": 0},
    ]
    for p in walk:
        frames.append(draw_girl_frame(p))
    # carrywalk 6-9 : même marche, bras écartés pour l'équilibre
    for p in walk:
        pc = dict(p)
        pc["carry"] = True
        frames.append(draw_girl_frame(pc))
    # carryidle 10-11 : pose d'équilibre à l'arrêt
    frames.append(draw_girl_frame({"carry": True, "bob": 0}))
    frames.append(draw_girl_frame({"carry": True, "bob": -1, "tail": 1}))
    return frames


# ---------------------------------------------------------------------------
# CHIEN — 16x16, 6 frames : idle 0-1, run 2-5
# ---------------------------------------------------------------------------
def draw_dog_frame(params):
    c = Canvas(16, 16)
    bob = params.get("bob", 0)
    tail = params.get("tail", 0)
    stride = params.get("stride")
    phase = params.get("phase", 0)
    head_dx = params.get("headDx", 0)
    head_dy = params.get("headDy", 0)

    # Queue (derrière le corps)
    ty = bob
    if tail == 0:
        for x, y, col in [(2, 7, D_BODY_D), (1, 6, D_BODY), (0, 5, D_BODY_H), (1, 5, D_BODY_H)]:
            c.px(x, y + ty, col)
    elif tail == 1:
        for x, y, col in [(2, 7, D_BODY_D), (1, 6, D_BODY), (0, 4, D_BODY_H), (1, 4, D_BODY), (0, 5, D_BODY)]:
            c.px(x, y + ty, col)
    else:  # queue tirée en arrière (course)
        for x, y, col in [(2, 6, D_BODY_D), (1, 5, D_BODY), (0, 5, D_BODY_H)]:
            c.px(x, y + ty, col)

    # Pattes arrière (côté éloigné, plus sombres)
    def leg(x, y0, y1, col):
        c.vline(x, y0, y1, col)
        c.px(x, y1 + 1, D_CREAM_D if col == D_BODY_D else D_CREAM)

    if stride is None:
        # repos : 4 pattes stables
        c.vline(4, 11 + bob, 13, D_BODY_D)
        c.px(4, 14, D_CREAM_D)
        c.vline(9, 11 + bob, 13, D_BODY_D)
        c.px(9, 14, D_CREAM_D)
    else:
        # stride = (backDx, frontDx, liftBack, liftFront)
        bdx, fdx, lb, lf = stride
        c.vline(4 + bdx, 11 + bob, 12 + bob - lb, D_BODY_D)
        c.px(4 + bdx, 13 + bob - lb, D_CREAM_D)
        c.vline(9 + fdx, 11 + bob, 12 + bob - lf, D_BODY_D)
        c.px(9 + fdx, 13 + bob - lf, D_CREAM_D)

    # Corps
    c.ellipse(6.6, 9.6 + bob, 4.2, 2.6, D_BODY)
    c.hline(4, 8, 7 + bob, D_BODY_H)
    c.hline(4, 7, 11 + bob, D_BODY)
    c.px(9, 11 + bob, D_BODY_D)
    # poitrail crème
    c.vline(10, 8 + bob, 11 + bob, D_CREAM)
    c.px(9, 10 + bob, D_CREAM)

    # Pattes avant (côté proche)
    if stride is None:
        c.vline(10, 11 + bob, 13, D_BODY)
        c.px(10, 14, D_CREAM)
        c.vline(6, 11 + bob, 13, D_BODY)
        c.px(6, 14, D_CREAM)
    else:
        bdx, fdx, lb, lf = stride
        c.vline(6 - bdx, 11 + bob, 12 + bob - lb, D_BODY)
        c.px(6 - bdx, 13 + bob - lb, D_CREAM)
        c.vline(10 + fdx, 11 + bob, 12 + bob - lf, D_BODY)
        c.px(10 + fdx, 13 + bob - lf, D_CREAM)

    # Tête
    hx, hy = head_dx, head_dy + bob
    # oreille tombante arrière
    c.rect(10 + hx, 3 + hy, 11 + hx, 5 + hy, D_EAR)
    # crâne
    c.ellipse(11.8 + hx, 6.2 + hy, 2.9, 2.8, D_BODY)
    c.hline(10 + hx, 13 + hx, 4 + hy, D_BODY_H)
    # oreille avant
    c.vline(13 + hx, 4 + hy, 6 + hy, D_EAR)
    c.px(12 + hx, 4 + hy, D_EAR)
    # museau crème
    c.rect(13 + hx, 7 + hy, 15 + hx, 8 + hy, D_CREAM)
    c.px(15 + hx, 7 + hy, D_NOSE)
    c.px(15 + hx, 8 + hy, D_CREAM_D)
    c.px(14 + hx, 9 + hy, D_CREAM_D)
    # œil
    c.px(12 + hx, 6 + hy, D_NOSE)
    c.px(12 + hx, 5 + hy, D_BODY_H)
    # bandana vert
    c.rect(10 + hx, 8 + hy, 11 + hx, 9 + hy, D_COLLAR)
    c.px(10 + hx, 9 + hy, D_COLLAR_D)
    c.px(9 + hx, 9 + hy, D_COLLAR)
    # Gueule ouverte pour aboyer
    bark = params.get("bark", None)
    if bark is not None:
        c.px(14 + hx, 9 + hy, D_NOSE)
        c.px(15 + hx, 9 + hy, D_NOSE)
        c.px(14 + hx, 10 + hy, D_TONGUE)
        c.px(15 + hx, 10 + hy, D_TONGUE if bark == 0 else D_NOSE)
        c.px(13 + hx, 10 + hy, D_CREAM_D)
    # langue quand il court
    if stride is not None and phase % 2 == 0 and bark is None:
        c.px(14 + hx, 10 + hy, D_TONGUE)

    return c.image()


def build_dog():
    frames = []
    frames.append(draw_dog_frame({"tail": 0}))
    frames.append(draw_dog_frame({"tail": 1, "headDy": 1}))
    # run : 4 frames
    runs = [
        {"bob": -1, "tail": 2, "stride": (2, 1, 1, 0), "phase": 0},
        {"bob": 0, "tail": 2, "stride": (-5, -1, 0, 1), "phase": 1},
        {"bob": -1, "tail": 2, "stride": (2, 1, 0, 0), "phase": 2},
        {"bob": 0, "tail": 2, "stride": (-5, -1, 1, 0), "phase": 3},
    ]
    for p in runs:
        frames.append(draw_dog_frame(p))
    # bark 6-7 : aboiement (gueule ouverte, queue relevée)
    frames.append(draw_dog_frame({"tail": 1, "bark": 0}))
    frames.append(draw_dog_frame({"tail": 0, "bark": 1, "headDy": 1}))
    return frames


# ---------------------------------------------------------------------------
# RENARD — 24x24, 8 frames : chasse 0-3 (prowl), fuite 4-7
# ---------------------------------------------------------------------------
def draw_fox_frame(mode, step):
    c = Canvas(24, 24)
    t = step / 4.0 * 6.28318

    if mode == "hunt":
        bob = 0 if step % 2 == 0 else 1
        tail_dy = 1 if step in (0, 1) else 0
        tail_dx = 0 if step in (0, 3) else -1
        body_y = 12 + bob
        head_dy = 0 if step in (0, 1) else 1
        leg_swing = [(-1, 1), (0, 0), (1, -1), (0, 0)][step]
        tail_far = F_DARK
    else:
        bob = -1 if step in (0, 2) else 0
        tail_dy = 0
        tail_dx = 0
        body_y = 11 + bob
        head_dy = 0
        leg_swing = 0
        tail_far = F_DARK

    def p(x, y, col):
        c.px(x, y, col)

    # ---- Queue (derrière le corps) ----
    if mode == "hunt":
        # queue touffue relevée qui balance
        tx, ty = tail_dx, tail_dy + bob
        p(8 + tx, 13 + ty, F_DARK)
        for x, y, col in [
            (7, 12, F_DARK), (6, 12, F_ORANGE), (6, 11, F_ORANGE), (5, 11, F_ORANGE),
            (5, 10, F_LIGHT), (4, 10, F_ORANGE), (4, 9, F_LIGHT), (3, 9, F_ORANGE),
            (3, 8, F_LIGHT), (2, 8, F_ORANGE), (2, 7, F_TIP), (1, 7, F_TIP),
            (1, 8, F_TIP), (2, 9, F_CREAM), (2, 10, F_CREAM),
            (3, 10, F_ORANGE), (3, 11, F_ORANGE), (4, 11, F_ORANGE), (4, 12, F_DARK),
            (5, 12, F_ORANGE), (6, 13, F_ORANGE), (7, 13, F_DARK), (7, 14, F_DARK),
        ]:
            p(x + tx, y + ty, col)
    else:
        # queue tendue en arrière, panache blanc
        ty = bob
        for x, y, col in [
            (9, 10, F_DARK), (8, 9, F_ORANGE), (7, 9, F_LIGHT), (6, 8, F_ORANGE),
            (5, 8, F_LIGHT), (4, 8, F_ORANGE), (3, 8, F_LIGHT), (2, 7, F_TIP),
            (1, 7, F_TIP), (1, 8, F_TIP), (2, 9, F_CREAM), (3, 9, F_ORANGE),
            (4, 9, F_ORANGE), (5, 10, F_ORANGE), (6, 10, F_DARK), (7, 11, F_DARK),
            (8, 11, F_ORANGE),
        ]:
            p(x, y + ty, col)

    # ---- Pattes arrière (côté éloigné, sombres) ----
    def fox_leg(x0, y0, x1, y1, col=F_SOCK):
        # petite patte inclinée
        steps = max(abs(x1 - x0), abs(y1 - y0))
        for i in range(steps + 1):
            x = round(x0 + (x1 - x0) * i / steps)
            y = round(y0 + (y1 - y0) * i / steps)
            p(x, y, col)
            if i == steps:
                p(x + 1, y, F_DARK)

    if mode == "hunt":
        # pattes en marche souple
        far_lift = 1 if step in (1, 2) else 0
        fox_leg(9, 15 + bob, 8, 19 - far_lift, F_DARK)
        fox_leg(14, 15 + bob, 15, 19 - far_lift, F_DARK)
    else:
        if step in (0, 2):
            # foulée étirée
            fox_leg(7, 14 + bob, 3, 18 + bob, F_DARK)
            fox_leg(14, 14 + bob, 19, 17 + bob, F_DARK)
        else:
            fox_leg(9, 14 + bob, 8, 19 + bob, F_DARK)
            fox_leg(13, 14 + bob, 13, 19 + bob, F_DARK)

    # ---- Corps ----
    by = body_y
    if mode == "hunt":
        c.ellipse(11.0, by + 2.2, 5.2, 2.9, F_ORANGE)
        c.hline(7, 14, by, F_LIGHT)
        c.hline(7, 12, by + 4, F_DARK)
        c.hline(10, 14, by + 4, F_CREAM)
        c.rect(13, by + 2, 15, by + 4, F_CREAM)
    else:
        c.ellipse(11.2, by + 2.2, 5.8, 2.4, F_ORANGE)
        c.hline(6, 15, by, F_LIGHT)
        c.hline(6, 12, by + 4, F_DARK)
        c.hline(10, 15, by + 4, F_CREAM)
        c.rect(14, by + 2, 16, by + 4, F_CREAM)

    # ---- Pattes proches ----
    if mode == "hunt":
        near_lift = 1 if step in (0, 3) else 0
        bx = [1, 0, -1, 0][step]
        fx = [-1, 0, 1, 0][step]
        fox_leg(7, 15 + bob, 7 + bx, 19 - near_lift, F_SOCK)
        fox_leg(13, 15 + bob, 13 + fx, 19 - near_lift, F_SOCK)
        # mouchetures sombres sur les pattes
        p(7 + bx, 21 - near_lift, F_SOCK)
        p(13 + fx, 21 - near_lift, F_SOCK)
    else:
        if step in (0, 2):
            fox_leg(10, 15 + bob, 5, 19 + bob, F_SOCK)
            fox_leg(15, 15 + bob, 21, 18 + bob, F_SOCK)
        else:
            fox_leg(7, 15 + bob, 5, 20 + bob, F_SOCK)
            fox_leg(14, 15 + bob, 16, 20 + bob, F_SOCK)

    # ---- Tête ----
    if mode == "hunt":
        hx, hy = 15, 8 + body_y - 12 + head_dy
    else:
        hx, hy = 16, 8 + bob

    # oreilles (avant la tête pour que la base soit propre)
    if mode == "hunt":
        # oreille arrière
        for x, y, col in [(hx, hy - 2, F_DARK), (hx, hy - 1, F_ORANGE), (hx + 1, hy - 2, F_ORANGE),
                          (hx + 1, hy - 3, F_DARK), (hx + 2, hy - 1, F_ORANGE)]:
            p(x, y, col)
        # oreille avant
        for x, y, col in [(hx + 3, hy - 1, F_ORANGE), (hx + 4, hy - 1, F_ORANGE),
                          (hx + 4, hy - 2, F_DARK), (hx + 5, hy - 2, F_ORANGE), (hx + 5, hy - 3, F_DARK)]:
            p(x, y, col)
    else:
        # oreilles couchées vers l'arrière
        for x, y, col in [(hx + 1, hy - 1, F_ORANGE), (hx, hy - 1, F_DARK),
                          (hx - 1, hy - 1, F_ORANGE), (hx + 3, hy - 2, F_ORANGE),
                          (hx + 4, hy - 2, F_DARK), (hx + 2, hy - 2, F_ORANGE)]:
            p(x, y, col)

    # crâne + joues
    c.ellipse(hx + 2.6, hy + 3.2, 3.2, 2.8, F_ORANGE)
    c.hline(hx + 1, hx + 4, hy + 1, F_LIGHT)
    # joue crème
    p(hx, hy + 4, F_CREAM)
    p(hx + 1, hy + 5, F_CREAM)
    p(hx + 2, hy + 5, F_CREAM)
    p(hx + 1, hy + 6, F_CREAM)
    p(hx + 2, hy + 6, F_CREAM)
    # museau allongé
    c.rect(hx + 4, hy + 4, hx + 6, hy + 5, F_CREAM)
    p(hx + 6, hy + 4, F_ORANGE)
    p(hx + 5, hy + 5, F_CREAM)
    p(hx + 6, hy + 5, F_TIP)
    p(hx + 5, hy + 4, F_TIP)
    # truffe
    p(hx + 7, hy + 4, F_EYE)
    p(hx + 7, hy + 5, F_EYE)
    # œil
    p(hx + 3, hy + 2, F_EYE)
    p(hx + 3, hy + 3, F_EYE)
    p(hx + 2, hy + 2, F_LIGHT)
    # sourcil expressif
    p(hx + 2, hy + 1, F_DARK)
    p(hx + 4, hy + 1, F_DARK)

    return c.image()


def build_fox():
    frames = []
    for step in range(4):
        frames.append(draw_fox_frame("hunt", step))
    for step in range(4):
        frames.append(draw_fox_frame("flee", step))
    return frames


# ---------------------------------------------------------------------------
# LAPIN — 24x24, 6 frames : idle 0-1, hop 2-5
# ---------------------------------------------------------------------------
def draw_rabbit_frame(params):
    c = Canvas(24, 24)
    mode = params.get("mode", "idle")
    step = params.get("step", 0)
    blink = params.get("blink", False)
    if mode == "idle":
        body_dy = params.get("bodyDy", 0)
        ear_dx = params.get("earDx", 0)
        tail_dy = params.get("tailDy", 0)
        ear_back = 0
        crouch = 0
    else:
        # 0 crouch, 1 launch, 2 apex, 3 landing
        body_dy = [1, 0, -1, 0][step]
        ear_dx = [-1, -2, 0, 1][step]
        tail_dy = [0, 0, -1, 0][step]
        ear_back = [0, 1, 0, -1][step]
        crouch = 1 if step == 0 else 0

    # Queue touffue
    for x, y, col in [(4, 14, R_LIGHT), (3, 14, R_LIGHT), (2, 13, R_FUR), (3, 13, R_LIGHT),
                      (4, 15, R_SHADOW), (3, 15, R_FUR), (2, 14, R_FUR)]:
        c.px(x, y + body_dy + tail_dy, col)

    # Patte arrière éloignée
    if mode == "idle":
        c.vline(9, 19, 20, R_DARK)
        c.px(11, 21, R_SHADOW)
    else:
        if step == 0:
            c.hline(6, 9, 19, R_SHADOW)
            c.px(6, 20, R_SHADOW)
        elif step == 1:
            c.hline(4, 8, 18, R_SHADOW)
            c.px(4, 19, R_SHADOW)
        elif step == 2:
            c.hline(4, 8, 17, R_FUR)
            c.px(4, 18, R_SHADOW)
        else:
            c.hline(5, 9, 19, R_FUR)
            c.px(9, 20, R_SHADOW)

    # Corps
    by = body_dy
    if crouch:
        c.ellipse(10.2, 17.4, 4.8, 2.6, R_FUR)
        c.hline(7, 13, 19, R_SHADOW)
    elif mode == "hop" and step == 1:
        c.ellipse(10.2, 16.2, 4.4, 3.0, R_FUR)
        c.hline(7, 12, 18, R_SHADOW)
    else:
        c.ellipse(10.0, 16.6 + by * 0.3, 4.8, 3.1, R_FUR)
        c.hline(6, 12, 19 + by, R_SHADOW)
        c.hline(10, 14, 15 + by, R_LIGHT)

    # Ventre clair
    c.hline(11, 14, 18 + by, R_LIGHT)
    c.hline(12, 14, 17 + by, R_LIGHT)

    # Patte avant
    if mode == "idle":
        c.rect(13, 17, 14, 19, R_FUR)
        c.px(15, 19, R_SHADOW)
    else:
        if step == 0:
            c.rect(13, 18, 14, 20, R_FUR)
        elif step == 1:
            c.rect(14, 15, 15, 16, R_FUR)  # repliée
        elif step == 2:
            c.rect(15, 16, 17, 17, R_FUR)
            c.px(17, 18, R_SHADOW)
        else:
            c.rect(14, 18, 16, 19, R_FUR)
            c.px(17, 20, R_SHADOW)

    # Tête
    hy = body_dy
    c.ellipse(16.2, 12.4 + hy, 3.2, 2.9, R_FUR)
    # oreilles
    # oreille arrière
    ex1 = ear_dx - (1 if ear_back > 0 else 0) + (1 if ear_back < 0 else 0)
    for i in range(7):
        x = 13 + (ex1 if i < 3 else ex1)
        y = 9 - i + hy
        c.px(x, y, R_FUR)
        c.px(x + 1, y, R_FUR)
        if i >= 2:
            c.px(x + 1, y, R_PINK if i < 6 else R_FUR)
        if i == 6:
            c.px(x, y, R_LIGHT)
            c.px(x + 1, y, R_LIGHT)
        c.px(x - 1 if i >= 2 else x, y, R_SHADOW if i >= 2 else R_FUR)
    # oreille avant
    for i in range(7):
        x = 16 + ex1
        y = 9 - i + hy
        if i >= 5:
            x -= 1
        c.px(x, y, R_FUR)
        c.px(x + 1, y, R_FUR)
        if i >= 2:
            c.px(x + 1, y, R_PINK if i < 6 else R_FUR)
        if i == 0:
            c.px(x, y, R_SHADOW)
            c.px(x + 1, y, R_SHADOW)

    # tête détails
    c.hline(14, 17, 10 + hy, R_FUR)
    c.px(13, 13 + hy, R_SHADOW)  # joue
    # œil
    if blink:
        c.px(17, 12 + hy, R_SHADOW)
        c.px(18, 12 + hy, R_SHADOW)
    else:
        c.px(17, 11 + hy, R_EYE)
        c.px(18, 11 + hy, R_EYE)
        c.px(17, 12 + hy, R_EYE)
        c.px(18, 12 + hy, R_FUR)
        c.px(17, 11 + hy, R_EYE)
        c.px(16, 11 + hy, R_EYE)
        c.px(16, 12 + hy, R_EYE)
        c.px(16, 11 + hy, WHITE) if False else None
        # reflet
        c.px(17, 11 + hy, WHITE)
        c.px(16, 12 + hy, R_EYE)
        c.px(17, 12 + hy, R_EYE)
        c.px(18, 12 + hy, R_FUR)
    # nez rose + bouche
    c.px(19, 13 + hy, R_PINK)
    c.px(20, 13 + hy, R_PINK)
    c.px(19, 14 + hy, R_SHADOW)
    c.px(18, 14 + hy, R_FUR)
    # petite queue blanche visible devant
    c.px(6, 16 + by, R_LIGHT)

    return c.image()


def build_rabbit():
    frames = []
    frames.append(draw_rabbit_frame({"mode": "idle", "bodyDy": 0}))
    frames.append(draw_rabbit_frame({"mode": "idle", "bodyDy": 0, "earDx": -1, "blink": False}))
    for step in range(4):
        frames.append(draw_rabbit_frame({"mode": "hop", "step": step}))
    return frames


# ---------------------------------------------------------------------------
# POULE — 24x24, 8 frames : picorage 0-3, course 4-7
# ---------------------------------------------------------------------------
def draw_chicken_frame(mode, step, palette):
    (BODY, SHADE, HI, BEAK, BEAK_D, COMB, COMB_D, LEG) = palette
    c = Canvas(24, 24)

    def p(x, y, col):
        c.px(x, y, col)

    if mode == "peck":
        # offsets de la tête : (dx, dy)
        head_off = [(0, 0), (1, 3), (3, 7), (1, 2)][step]
        bob = [0, 0, 0, 0][step]
    else:
        head_off = [(1, 0), (1, -1), (1, 0), (1, -1)][step]
        bob = [-1, 0, -1, 0][step]

    by = bob

    # Pattes (jaunes) — dessinées avant le corps
    if mode == "peck":
        # stables
        c.vline(10, 18, 20, LEG)
        c.px(9, 21, LEG)
        c.px(10, 21, LEG)
        c.px(11, 21, LEG)
        c.vline(14, 18, 20, LEG)
        c.px(13, 21, LEG)
        c.px(14, 21, LEG)
        c.px(15, 21, LEG)
        c.px(10, 20, BEAK_D)
        c.px(14, 20, BEAK_D)
    else:
        stride = [(2, -1), (0, 0), (-1, 2), (0, 0)][step]
        back_x, front_x = 10 + stride[0], 14 + stride[1]
        lift_b = 1 if step in (1, 3) else 0
        lift_f = 1 if step in (0, 2) else 0
        c.vline(back_x, 18 + by, 20 - lift_b, LEG)
        c.px(back_x - 1, 21 - lift_b, LEG)
        c.px(back_x, 21 - lift_b, LEG)
        c.px(back_x + 1, 21 - lift_b, LEG)
        c.vline(front_x, 18 + by, 20 - lift_f, LEG)
        c.px(front_x - 1, 21 - lift_f, LEG)
        c.px(front_x, 21 - lift_f, LEG)
        c.px(front_x + 1, 21 - lift_f, LEG)

    # Queue (plumes)
    if mode == "peck":
        for x, y, col in [(4, 11, SHADE), (3, 10, SHADE), (3, 9, BODY), (2, 9, BODY),
                          (2, 8, HI), (4, 12, BODY), (5, 13, BODY)]:
            p(x, y + by, col)
    else:
        for x, y, col in [(4, 10, SHADE), (3, 9, SHADE), (2, 8, BODY), (1, 7, BODY),
                          (1, 6, HI), (2, 7, BODY), (3, 8, BODY), (4, 11, SHADE),
                          (5, 10, BODY)]:
            p(x, y + by, col)

    # Corps dodu
    body_cy = 14.4 + by
    if mode == "peck":
        c.ellipse(9.6, body_cy, 5.2, 4.4, BODY)
    else:
        c.ellipse(9.6, body_cy - 0.4, 5.4, 4.2, BODY)
    # ombre ventre + reflet dos
    for x in range(5, 15):
        if c.p[19 + by][x] is not None:
            c.px(x, 19 + by, SHADE)
    c.hline(6, 12, 11 + by, HI)
    c.px(7, 12 + by, HI)
    c.px(12, 12 + by, HI)
    c.px(5, 15 + by, SHADE)
    c.px(6, 16 + by, SHADE)

    # Aile
    if mode == "peck":
        wing_dy = 0 if step != 2 else 1
        c.ellipse(9.0, 15.0 + by + wing_dy, 2.8, 2.0, HI)
        c.hline(7, 10, 16 + by + wing_dy, SHADE)
        c.px(6, 15 + by + wing_dy, SHADE)
        c.px(11, 15 + by + wing_dy, SHADE)
    else:
        # ailes déployées qui battent
        lift = 2 if step in (0, 2) else 0
        for x, y, col in [(7, 11 + by - lift, HI), (6, 10 + by - lift, HI),
                          (5, 9 + by - lift, HI), (4, 8 + by - lift, BODY),
                          (6, 12 + by, BODY), (7, 13 + by, SHADE),
                          (8, 11 + by - lift, HI), (9, 10 + by - lift, HI),
                          (10, 9 + by - lift, BODY), (8, 12 + by, HI)]:
            p(x, y, col)

    # Cou + tête
    hx, hy = head_off
    head_cx, head_cy = 16.0 + hx, 9.2 + by + hy
    # cou reliant le corps à la tête (ovale incliné)
    neck_x = 13.6 + hx * 0.5
    neck_y = 11.4 + by + hy * 0.5
    c.ellipse(neck_x, neck_y, 2.3, 2.8 + (1 if mode == "peck" and step == 2 else 0), BODY)
    c.hline(12 + hx, 15 + hx, int(neck_y) + 1, HI)
    # tête
    c.ellipse(head_cx, head_cy, 2.9, 2.7, BODY)
    c.hline(int(head_cx) - 2, int(head_cx) + 1, int(head_cy) - 2, HI)
    # crête rouge
    comb_positions = [(15, 5), (16, 4), (17, 4), (18, 5), (16, 5), (18, 4)]
    for cx0, cy0 in comb_positions:
        p(cx0 + hx, cy0 + by + hy, COMB if (cx0 + cy0) % 2 else COMB_D)
    # bec
    beak_x, beak_y = int(head_cx) + 2, int(head_cy)
    p(beak_x, beak_y, BEAK)
    p(beak_x + 1, beak_y, BEAK)
    p(beak_x + 2, beak_y, BEAK)
    p(beak_x, beak_y + 1, BEAK_D)
    p(beak_x + 1, beak_y + 1, BEAK_D)
    # caroncule rouge
    p(beak_x, beak_y + 2, COMB)
    p(beak_x, beak_y + 3, COMB_D) if mode != "peck" or step < 2 else None
    # œil
    p(int(head_cx) + 1, int(head_cy) - 1, COMB if False else C_EYE)
    if mode == "peck" and step == 2:
        p(int(head_cx), int(head_cy) - 1, C_EYE)
    else:
        p(int(head_cx) + 1, int(head_cy) - 1, WHITE)
        p(int(head_cx) + 1, int(head_cy), C_EYE)
    # petite plume sur la tête (couleur corps)
    p(int(head_cx) - 2, int(head_cy) - 3, BODY)
    p(int(head_cx) - 3, int(head_cy) - 3, BODY)

    return c.image()


CHICKEN_PALETTE = (C_BODY, C_SHADE, C_HI, C_BEAK, C_BEAK_D, C_COMB, C_COMB_D, C_LEG)
GOLDEN_PALETTE = (A_BODY, A_SHADE, A_HI, A_BEAK, A_BEAK_D, A_COMB, A_COMB_D, A_LEG)


def build_chicken(palette):
    frames = []
    for step in range(4):
        frames.append(draw_chicken_frame("peck", step, palette))
    for step in range(4):
        frames.append(draw_chicken_frame("run", step, palette))
    return frames


# ---------------------------------------------------------------------------
# Assemblage des planches + aperçu
# ---------------------------------------------------------------------------
def make_sheet(frames):
    w, h = frames[0].size
    sheet = Image.new("RGBA", (w * len(frames), h), (0, 0, 0, 0))
    for i, fr in enumerate(frames):
        sheet.paste(fr, (i * w, 0))
    return sheet


def frame_array(frames):
    """Retourne une liste de frames (Chaque frame = image PIL)."""
    return frames


def main():
    OUT_DIR.mkdir(parents=True, exist_ok=True)
    sheets = {
        "girl": frame_array(build_girl()),
        "dog": frame_array(build_dog()),
        "fox": frame_array(build_fox()),
        "rabbit": frame_array(build_rabbit()),
        "chicken": frame_array(build_chicken(CHICKEN_PALETTE)),
        "golden": frame_array(build_chicken(GOLDEN_PALETTE)),
    }
    for name, frames in sheets.items():
        sheet = make_sheet(frames)
        sheet.save(OUT_DIR / f"{name}.png")
        print(f"{name}.png : {len(frames)} frames, {sheet.size[0]}x{sheet.size[1]}")

    # Favicon : première frame de la fille, agrandie en nearest 2x
    girl_fav = sheets["girl"][0].resize((48, 48), Image.Resampling.NEAREST)
    # Fond arrondi vert forêt pour la lisibilité en tant que favicon
    fav = Image.new("RGBA", (48, 48), rgba("#1b3022"))
    fav.alpha_composite(girl_fav, (0, 0))
    fav.save(OUT_DIR.parent / "favicon.png")


if __name__ == "__main__":
    main()
