"""Five Dice's tray, built with zizi3d: `npm run pieces -- five-dice`.

A walnut frame round the felt that dice are thrown on, with five slots along its
far side for the ones that are kept. It has no floor: the felt is a board under
it (`felt.svg`). Its measures are the zones' in `game.ts`: `tray`'s walls stand
where dice bounce, and a slot is a cell of `kept`.

Drawn in centimetres and built in metres, Z up, the players' side at the front.
"""

import math

from zizi3d import Model, Point
from zizi3d import geometry as g
from zizi3d import materials as m

CM = 0.01

# Inside the frame, across and from front to back; the frame's own width and height.
INSIDE = (18.0, 16.0)
RIM = 1.4
HIGH = 1.7

# The slots, five of them, against the far side.
SLOT = 3.2
SLOTS = 5
# What's between them and the felt, and between one and the next.
STEP = (0.8, 1.35)
RIB = (0.3, 1.0)

# Oiled, so that a window shows along its edges.
WOOD = m.custom("oiled_walnut", "#5E3A22", roughness=0.42)


def loop(width: float, depth: float, radius: float, steps: int = 10) -> list[Point]:
    """A rounded rectangle about the origin, in cm, as a closed path in metres."""
    out: list[Point] = []
    for i, (sx, sy) in enumerate([(1, 1), (-1, 1), (-1, -1), (1, -1)]):
        cx, cy = sx * (width / 2 - radius), sy * (depth / 2 - radius)
        for k in range(steps + 1):
            a = math.radians(90 * i + 90 * k / steps)
            out.append(((cx + radius * math.cos(a)) * CM, (cy + radius * math.sin(a)) * CM))
    return out


def build() -> Model:
    tray = Model("tray")
    # Its section: as wide as the rim, its top edges rounded over.
    half, over = RIM / 2, 0.42
    section = [(-half, 0.0), (half, 0.0)]
    for cx, start in ((half - over, 0), (-half + over, 90)):
        for k in range(7):
            a = math.radians(start + 15 * k)
            section.append((cx + over * math.cos(a), HIGH - over + over * math.sin(a)))
    frame = tray.add(
        g.extrude_profile(
            [(u * CM, v * CM) for u, v in section],
            loop(INSIDE[0] + RIM, INSIDE[1] + RIM, 1.2),
            closed=True,
            bevel=0,
            material=WOOD,
            name="frame",
        )
    )
    # Swept standing up, so it's laid down, its middle back on the origin.
    _, tall, reach = frame.declared
    frame.rotate("x", -90)
    frame.move_to(0, -reach / 2, tall / 2)

    def bar(size: tuple[float, float, float], x: float, y: float, name: str) -> None:
        """A block standing in the frame, its middle at (x, y) cm. Its ends go a little into what's beside it."""
        part = tray.add(g.rounded_box((size[0] * CM, size[1] * CM, size[2] * CM), bevel=0.12 * CM, material=WOOD, name=name))
        part.move_to(x * CM, y * CM, 0)
        part.embed_in(frame)

    far = INSIDE[1] / 2
    middle = far - SLOT / 2
    bar((INSIDE[0] + 0.6, STEP[0], STEP[1]), 0, far - SLOT - STEP[0] / 2, "step")
    spare = (INSIDE[0] - SLOT * SLOTS) / 2
    for side, name in ((-1, "left"), (1, "right")):
        bar((spare + 0.3, SLOT + 0.6, STEP[1]), side * (INSIDE[0] / 2 - spare / 2 + 0.15), middle, f"end_{name}")
    for i in range(1, SLOTS):
        bar((RIB[0], SLOT + 0.6, RIB[1]), (i - SLOTS / 2) * SLOT, middle, f"rib_{i}")
    return tray
