"""Ludo's pawns, built with zizi3d.

Each `<colour>_pawn.py` / `<colour>_pawn_lit.py` next to this file is one model
for `zizi3d render`; `npm run pieces` renders them all and copies the models into
games/ludo/assets/. A lit pawn stands on a pale ring with a gold edge: it can move.

Drawn in centimetres and built in metres, Z up, as chess's pieces are (see
games/chess/art/staunton.py). The game shows them at 0.68 of this size.
"""

import math
from typing import Literal

from zizi3d import Model, Point
from zizi3d import geometry as g
from zizi3d import materials as m

Colour = Literal["red", "green", "yellow", "blue"]

CM = 0.01

# Lacquered wood, a little glossy.
FINISH = {
    "red": m.custom("red_lacquer", "#C4261F", roughness=0.28),
    "green": m.custom("green_lacquer", "#1F8445", roughness=0.28),
    "yellow": m.custom("yellow_lacquer", "#EDB011", roughness=0.28),
    "blue": m.custom("blue_lacquer", "#1F58B8", roughness=0.28),
}
GOLD = m.custom("gold", "#E0A526", roughness=0.3)
LIGHT = m.custom("light", "#FFF6D8", roughness=0.4)

Span = list[Point]


def _catmull(a: float, b: float, c: float, d: float, t: float) -> float:
    return 0.5 * (2 * b + (-a + c) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (-a + 3 * b - 3 * c + d) * t**3)


def smooth(points: Span, steps: int = 10) -> Span:
    """A Catmull-Rom curve through ``points``, ends held."""
    if len(points) == 2:
        return list(points)
    padded = [points[0], *points, points[-1]]
    out: Span = []
    for i in range(1, len(padded) - 2):
        p0, p1, p2, p3 = padded[i - 1 : i + 3]
        for k in range(steps):
            t = k / steps
            out.append((_catmull(p0[0], p1[0], p2[0], p3[0], t), _catmull(p0[1], p1[1], p2[1], p3[1], t)))
    out.append(points[-1])
    return out


def arc(cx: float, cz: float, r: float, start: float, end: float, steps: int = 10) -> Span:
    """Points on a circle round (cx, cz), from ``start`` to ``end`` degrees (0 is outward, 90 is up)."""
    turns = [math.radians(start + (end - start) * i / steps) for i in range(steps + 1)]
    return [(cx + r * math.cos(a), cz + r * math.sin(a)) for a in turns]


def profile(*spans: Span) -> list[Point]:
    """Spans of (radius, height) in cm, end to end, as one lathe profile in metres."""
    out: Span = []
    for span in spans:
        out += span[1:] if out and math.dist(out[-1], span[0]) < 1e-6 else span
    return [(max(0.0, r) * CM, z * CM) for r, z in out]


# The foot's radius, and the ring's: a lit pawn takes up no more of a square than two can share.
FOOT = 1.8
RING = 2.45


def body(colour: Colour):
    """A round foot, a waist drawn in like a bell's, a collar, and a ball for a head."""
    head, centre = 1.12, 4.55
    neck = (0.62, centre - math.sqrt(head**2 - 0.62**2))
    return g.lathe(
        profile(
            [(0, 0), (FOOT - 0.12, 0)],
            arc(FOOT - 0.12, 0.12, 0.12, -90, 0, 5),
            [(FOOT, 0.12), (FOOT, 0.42)],
            arc(FOOT - 0.2, 0.42, 0.2, 0, 80, 7),
            smooth([(FOOT - 0.2 + 0.2 * math.cos(math.radians(80)), 0.42 + 0.2 * math.sin(math.radians(80))), (1.32, 0.95), (0.86, 1.95), (0.62, 3.0)]),
            [(0.62, 3.0), (0.95, 3.06)],
            arc(0.95, 3.2, 0.14, -90, 90, 8),
            [(0.95, 3.34), (0.6, 3.4)],
            [(0.6, 3.4), neck],
            arc(0, centre, head, -math.degrees(math.acos(0.62 / head)), 90, 18),
        ),
        bevel=0,
        material=FINISH[colour],
        name="body",
    )


def ring():
    """The light a pawn stands in: a flat pale disc, with a gold edge raised a little."""
    disc = g.lathe(profile([(0, 0), (RING - 0.2, 0), (RING - 0.2, 0.08), (0, 0.08)]), bevel=0, material=LIGHT, name="disc")
    edge = g.lathe(
        profile([(RING - 0.24, 0), (RING, 0), (RING, 0.1), (RING - 0.06, 0.16), (RING - 0.18, 0.16), (RING - 0.24, 0.1)]),
        closed=True,
        bevel=0,
        material=GOLD,
        name="edge",
    )
    return disc, edge


def pawn(colour: Colour, lit: bool = False) -> Model:
    root = Model(f"{colour}_pawn{'_lit' if lit else ''}")
    standing = root.add(body(colour))
    if lit:
        for part in ring():
            root.add(part).embed_in(standing)
    return root
