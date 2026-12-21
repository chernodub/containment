"""Straight-cut stock for the welded shell, pan liners and buried slabs."""
from kit.shapes import Face, Shape


def blank(loop, thickness, holes=()):
    # Closed, with no rolled lip or wear subdivisions on the hidden perimeter.
    verts, faces, top, bottom = [], [], [], []
    for rim in (loop, *holes):
        points = rim.pts if rim is loop else rim.pts[::-1]
        n = len(points)
        lower = list(range(len(verts), len(verts)+n))
        upper = [i+n for i in lower]
        verts.extend((x,y,z) for z in (0,thickness) for x,y in points)
        for i in range(n):
            faces.append(Face([[lower[i-1],lower[i],upper[i],upper[i-1]]]))
        bottom.append(lower[::-1])
        top.append(upper)
    return Shape(verts, faces+[Face(bottom),Face(top)])
