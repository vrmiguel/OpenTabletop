"""The yellow pawn when it can move: see pawns.py."""

import pawns
from zizi3d import Model


def build() -> Model:
    return pawns.pawn("yellow", lit=True)
