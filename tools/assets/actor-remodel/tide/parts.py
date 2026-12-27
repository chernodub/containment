"""One anatomical part per closed shell, even across a two-bone membrane.
Numbers are the on-disk contract with src/render/damage/BroodAnatomy.ts."""

from collections import defaultdict
from kit import faces, verts, weights, regions, species
from anatomy import family

LEFT, RIGHT, BACK, LIMB_L, LIMB_R, AXIAL = 1, 2, 4, 8, 16, 32


def classify(bones, region, center):
    x, y, z = center
    limb = LIMB_L if y > 0 else LIMB_R
    joint = max(bones, key=bones.get)
    if family == "dretch":
        if species == "skate":
            if any(k.startswith(("sail", "foil")) for k in bones):
                return limb
        if species == "leech":
            if joint == "disc" or joint.startswith("labium"):
                return AXIAL
            return limb if joint.startswith(("leg0", "leg5")) else 0
        if species == "blister":
            if joint.startswith("sepal"):
                return AXIAL if x < -0.37 else limb
            return 0
        if joint.startswith(("antenna_", "sear", "cheek", "pincer", "elytron")):
            return limb
        if joint.startswith(("tail", "vane")) or joint == "rostrum":
            return AXIAL
    if family == "basilisk":
        if joint.startswith(("arm_mid", "claw", "wing", "scythe", "harpe", "talon")):
            return limb
        if joint.startswith(("head", "jaw", "mandible", "hood", "fang")):
            return AXIAL
    if family == "marauder":
        if joint.startswith(("head", "jaw", "tongue", "horn", "beak")):
            return AXIAL
        if joint.startswith(("leg_m", "quill", "fin", "frond")):
            return limb
    if family == "dragoon":
        if joint.startswith(("leg_front", "spindle", "tendril", "flute")):
            return limb
        if joint.startswith(("head", "jaw", "mandible")):
            return AXIAL
    if family == "brute":
        if region in (3, 4):
            return LIMB_L if region == 3 else LIMB_R
        if region == 6:
            if joint.startswith(("shoulder", "leg.front", "guard")):
                return LEFT if y > 0 else RIGHT
            if joint.startswith(("claw", "forearm", "foot.front")):
                return limb
            if (joint == "chest" and z > 3.77) or joint.startswith("mantle"):
                return BACK
    if family == "matron" and joint.startswith(("coxa_1_0", "tibia_1_0", "coxa_-1_0", "tibia_-1_0")):
        return limb
    return 0


def paint_parts():
    # The sculpt components start as unwelded, closed solids. Use the complete
    # component's centre and joint set, never the first corner of a triangle.
    roots = list(range(len(verts)))

    def find(i):
        while i != roots[i]:
            roots[i] = roots[roots[i]]
            i = roots[i]
        return i

    for a, b, c in faces:
        a = find(a)
        roots[find(b)] = a
        roots[find(c)] = a
    totals = defaultdict(lambda: [0, 0, 0, 0, defaultdict(float)])
    for i, p in enumerate(verts):
        row = totals[find(i)]
        for j in range(3):
            row[j] += p[j]
        row[3] += 1
        for key, w in weights[i].items():
            if w > 0.0001:
                row[4][key] += w
    taken = {}
    for i, (a, _, __) in enumerate(faces):
        key = find(a)
        if key not in taken:
            x, y, z, n, bones = totals[key]
            taken[key] = classify(bones, regions[i] % 10, (x / n, y / n, z / n))
        regions[i] += 100 * taken[key]
