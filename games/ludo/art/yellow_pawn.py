"""The yellow pawn: see pawns.py."""

import pawns
from zizi3d import Model


def build() -> Model:
    return pawns.pawn("yellow")
