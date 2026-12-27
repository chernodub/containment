"""Directional colour, contact wear and relief shared by both ranks.
No photographs or sampled art. Tiling is local to the individual organ."""

import numpy as np
from bake import palette
from kit import species, unit

palette.update(
    {
        "tide": ((6, 18, 30), (39, 183, 181), 76),
        "cornea": ((6, 8, 17), (25, 52, 69), 52),
        "pearl": ((18, 27, 38), (213, 227, 197), 78),
        "cobalt": ((15, 16, 44), (86, 124, 204), 87),
        "amber": ((51, 15, 9), (255, 166, 38), 79),
        "carmine": ((42, 8, 24), (222, 54, 59), 72),
        "mauve": ((27, 10, 48), (177, 91, 193), 86),
        "lichen": ((18, 32, 23), (179, 197, 66), 92),
        "pitch": ((7, 9, 17), (56, 68, 87), 65),
        "rift": ((13, 30, 45), (111, 252, 216), 54),
        "pollen": ((76, 25, 16), (255, 217, 95), 61),
        "gill": ((40, 4, 17), (235, 34, 69), 58),
        "crop": ((37, 3, 10), (222, 38, 35), 67),
    }
)


def glaze(color, rough, height, emission, tissue, x, y, z, t, rim, ao, coarse, pock, grit, vein):
    def clamp(v):
        return np.clip(v, 0, 1)

    shell = tissue(
        "tide",
        "cobalt",
        "carmine",
        "amber",
        "mauve",
        "lichen",
        "pitch",
        "pearl",
        "jade",
        "crest",
        "slate",
        "ink",
        "bronze",
    )
    keratin = tissue("ivory", "shell", "bone", "knuckle")
    live = tissue("gum", "sinew", "hide", "sac", "web")
    # Scalloped growth rings follow each section around turns, including
    # beneath the forelimbs. A sanded lip and its dark backing stay paired.
    edge = t + 0.37 * rim + 0.054 * coarse + 0.021 * pock + 0.018 * grit
    rimband = np.exp(-155 * (edge - 0.892) ** 2)
    cut = np.exp(-1160 * (edge - 0.752) ** 2) + 0.43 * np.exp(-1840 * (edge - 0.666) ** 2)
    ripple = np.sin(71 * edge + 1.4 * coarse + 0.25 * grit)
    scuff = clamp(0.62 + 0.5 * ao + 0.24 * grit)
    shade = 0.47 + 0.42 * ao + 0.25 * t - 0.44 * cut + 0.068 * ripple
    color *= np.where(shell, shade, 1)[:, None]
    color += (shell * rimband * scuff * ao)[:, None] * [52, 40, 25]
    color += (shell * clamp(rim - 0.6) * ao)[:, None] * [43, 36, 25]
    color += (shell * clamp(0.24 - coarse) * ao)[:, None] * [2, 12, 16]
    height += shell * (0.08 * ripple - 0.52 * cut + 0.27 * rimband)
    rough += shell * (22 * cut - 14 * rimband + 7 * ripple)
    # Striated enamel. Warm root, old cracks under the lip, pale tips.
    strand = np.cos(29 * (x + 0.72 * abs(y) - 0.63 * z) + 3.6 * coarse + 0.4 * grit)
    enamel = keratin * ao
    color += (
        enamel[:, None] * ((0.53 + 0.47 * t) * np.maximum(0, strand) - vein * 0.32)[:, None] * [24, 21, 14]
    )
    color += (keratin * clamp(t - 0.2))[:, None] * [21, 21, 24]
    height += keratin * (0.09 * strand - 0.18 * vein)
    # Thin, membranous tissue stays much wetter than the plates above it.
    color += (live * ao * (0.42 + 0.4 * pock))[:, None] * [42, 9, 7]
    rough += live * (-12 + 11 * strand)
    for label, glow in (("rift", [19, 174, 157]), ("pollen", [218, 111, 12]), ("gill", [202, 14, 34])):
        emission += (tissue(label) * ao * clamp(0.83 - 0.37 * vein + 0.3 * pock))[:, None] * glow
    if species == "leech":
        # A thin band below the valve catches light as the crop fills.
        # Channel two controls only those sacs and their vessels in play.
        membrane = tissue("crop", "sac") * ao
        wall = np.exp(-9 * (t - 0.57 + 0.081 * pock) ** 2)
        light = clamp(0.82 + 0.31 * coarse - 0.73 * vein) * membrane * wall
        emission += light[:, None] * [139, 21, 28]
        color *= (1 - 0.47 * membrane * vein)[:, None]
        height += membrane * (0.32 * vein - 0.21 * wall)
        rough -= 14 * membrane
    # A band of tendon wraps into the flexors. Long striations are grouped
    # into curved bundles instead of running with each triangle's UV axes.
    bundle = x + 0.64 * z + 0.31 * abs(y) + 0.077 * np.sin(2.5 * z - 0.75 * x) + 0.049 * coarse
    split = np.sin(12 * bundle + 0.72 * pock + 0.21 * grit)
    cord = np.exp(-6.5 * (split - 0.75) ** 2) * tissue("sinew") * ao
    shade = np.exp(-25 * (split + 0.82) ** 2) * tissue("sinew")
    fiber = np.sin(73 * bundle + 0.87 * pock)
    color += (cord * (0.68 + 0.26 * fiber))[:, None] * [47, 23, 14]
    color *= (1 - 0.32 * shade)[:, None]
    rough += 12 * shade - 11 * cord
    height += 0.34 * cord - 0.28 * shade + 0.13 * cord * fiber
    # Broken enamel seams with cantilevered chips and pale shoulders.
    crack = np.abs(coarse + 0.094 * pock + 0.053 * grit)
    teeth = keratin * clamp((0.55 - t) * 3 + 0.27) * clamp(0.65 + pock)
    split = teeth * np.exp(-2900 * crack**2)
    lip = teeth * np.exp(-2450 * (crack - 0.037) ** 2)
    color *= (1 - 0.49 * split)[:, None]
    color += lip[:, None] * [50, 39, 26]
    height += -0.68 * split + 0.34 * lip

    # Coarse display markings stay readable without normal maps. The line
    # follows the growth axis so it moves with the whole scute on a cast.
    if species in ("crawler", "harrier", "viper", "needle", "bastion", "bell", "reaper", "mauler"):
        display = {
            "crawler": ("jade", "bronze"),
            "harrier": ("cobalt", "mauve", "amber"),
            "viper": ("tide", "lichen"),
            "needle": ("amber", "carmine"),
            "bastion": ("cobalt", "bronze"),
            "bell": ("tide", "cobalt", "mauve"),
            "reaper": ("carmine", "amber"),
            "mauler": ("tide", "carmine", "amber"),
        }[species]
        field = tissue(*display) * ao
        mark = t + 0.16 * rim + 0.044 * pock + 0.019 * grit
        stripe = np.exp(-283 * (mark - 0.674) ** 2) + 0.55 * np.exp(-771 * (mark - 0.542) ** 2)
        wash = clamp(7 * (mark - 0.749))
        color *= (1 - 0.64 * stripe * field)[:, None]
        color += (wash * field)[:, None] * [37, 42, 27]
        height += (0.14 * wash - 0.31 * stripe) * field
        # Porcelain pin spots inside the dark band.
        dots = clamp((pock + 0.06 * grit - 0.18) * 8) * stripe * field
        color += dots[:, None] * [145, 113, 91]
        rough += stripe * 13 - dots * 18
    x, y, z = x * unit, y * unit, z * unit
    if species in ("brute", "matron"):
        # Fine gouges follow the outside of each cheek and shoulder plate.
        d = (x - 0.407 * abs(y) + 0.417 * z) / unit + 0.04 * pock + 0.018 * grit
        scar = np.abs(np.sin(d * 4 + 0.09 * grit))
        sockets = keratin * clamp((z / unit - 2.53) * 1.32) * clamp(0.6 + 1.54 * coarse)
        cuts = (np.exp(-26 * scar**2) + 0.52 * np.exp(-95 * (scar - 0.33) ** 2)) * sockets
        color *= (1 - 0.57 * cuts)[:, None]
        height -= 0.62 * cuts
    if species in ("mauler", "brute"):
        # Old fractures displace the mineral layers of the grinding teeth.
        strike = tissue("maul", "knuckle", "bone") * clamp((x - 2.674) * 3.37) * clamp((2.72 - z) * 7.3)
        layer = 0.71 * z + 0.19 * x + 0.22 * abs(y) + 0.066 * coarse + 0.039 * pock + 0.011 * grit
        suture = np.abs(np.sin(4.3 * abs(y) - 1.69 * z + 1.87 * coarse + 0.8 * pock + 0.094 * grit))
        fault = np.exp(-61 * suture**2)
        chip = np.exp(-64 * (suture - 0.19) ** 2)
        strata = np.sin(layer * 27 + 1.2 * fault)
        cuts = np.exp(-22 * (strata - 0.92) ** 2) * clamp(0.65 + pock)
        color *= (1 - 0.48 * tissue("maul") * strike)[:, None]
        color *= (1 - strike * (0.63 * fault + 0.49 * cuts - 0.21 * chip))[:, None]
        color += (strike * (0.48 + 0.44 * strata))[:, None] * [24, 13, 3]
        height += strike * (0.37 * chip - 0.86 * fault - 0.53 * cuts + 0.14 * strata)
        rough += strike * (21 * fault - 18 * chip + 12 * strata)
    if species == "mortar":
        # Broken, russet tiger bands on the large spiral chamber.
        arc = np.arctan2(z - 3.966, x + 1.247) + 0.017 * grit + 0.035 * pock
        bands = clamp((np.sin(15 * arc) - 0.29) * 3)
        mineral = tissue("shell", "ivory", "bone") * clamp((z - 1.6) * 2.1) * clamp(-x * 2 + 0.6)
        color *= 1 - (bands * mineral)[:, None] * [0.31, 0.53, 0.67]
        height += 0.25 * bands * mineral
    if species == "harrier":
        # One pale blade eye edged in ink on the tip of each forewing.
        span = abs(y)
        ocellus = ((span - 2.224) * 3.64) ** 2 + ((x - 0.574) * 5.84) ** 2 + 0.049 * grit
        wing = tissue("cobalt") * clamp((span - 1) * 3)
        color *= (1 - 0.69 * wing * clamp(3 * (1.17 - ocellus)))[:, None]
        color += (wing * np.exp(-9 * (ocellus - 0.57) ** 2))[:, None] * [120, 179, 161]
    if species == "skate":
        # Disrupted bands describe the extent of the swept wing in plan.
        d = np.abs(y) + 0.29 * x + 0.019 * pock + 0.007 * grit
        bands = np.exp(-415 * (d - 0.97) ** 2) + 0.82 * np.exp(-1260 * (d - 0.845) ** 2)
        field = np.exp(-66 * (d - 0.882) ** 2)
        veinlets = np.sin(64 * d + 19 * x + 5 * pock + 0.35 * grit)
        color *= 1 - (tissue("tide") * (field * 0.7 + 0.09 * veinlets))[:, None]
        color += (tissue("tide") * bands * ao)[:, None] * [130, 168, 113]
        height += tissue("tide") * (0.21 * veinlets - 0.71 * field + 0.49 * bands)
        # Scattering of pearl rosettes at the root of each wing.
        pits = np.exp(-84 * (pock - 0.24) ** 2) * clamp((0.88 - d) * 6)
        color += (tissue("tide") * pits * ao)[:, None] * [72, 73, 53]
    if species in ("mauler", "reaper"):
        # Transverse compound eye. The central ribbon remains dark and
        # polished between tiny green facets at the two margins.
        facets = tissue("cornea")
        layer = np.sin(64 * z + 31 * abs(y)) * np.sin(53 * x + 39 * z)
        sheen = clamp(0.3 + layer + 0.4 * rim)
        color[facets] = sheen[facets, None] * [13, 42, 38] + [4, 8, 17]
        rough[facets] = 51 + 14 * sheen[facets]
        height[facets] = 0.122 * layer[facets]
    height *= 1.65
    rough[:] = np.clip(rough, 49, 188)
