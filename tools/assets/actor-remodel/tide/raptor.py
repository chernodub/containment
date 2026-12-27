"""Paired articulated tarsi and raptorial arms in the leaper bank.
All bend positions are from the bind matrices. The outside edge of each
flexor spans both bones so the rapid overhead strikes stay connected."""

from kit import V, up, side, front, sides, sweep, hood, support, bulb, hook, fang, rib, ease

pairs = {
    "front": [
        (0.243, 0.123, 1.322),
        (0.388, 0.375, 1.08),
        (0.677, 0.743, 1.388),
        (0.61, 0.76, 0.345),
        (0.64, 0.82, 0.18),
        (0.78, 1, 0.03),
    ],
    "back": [
        (-0.17, 0.19, 1.31),
        (-0.18, 0.57, 1.14),
        (-0.19, 1.10, 1.678),
        (-0.18, 1.39, 0.35),
        (-0.17, 1.49, 0.14),
        (-0.12, 1.86, 0.095),
    ],
}


def span(a, b, region, pts, guide=up, n=10, kind="hide"):
    def skin(p, t, u):
        f = ease((t - 0.191) * 1.58)
        return {a: 1 - f, b: f}

    return sweep(skin, pts, kind, region, guide, n, 2, 0.19)


def stride(colour, heft=1, cloven=False):
    for s, suffix in sides:
        y = s * side
        for end, coords in pairs.items():
            pts = [V((x, j * s, z)) for x, j, z in coords]
            chain = ["leg_" + end + "_" + key + suffix for key in ("up", "up1", "mid", "lo", "lo1")]
            # Fold the first two links into the hip and drive long blades off
            # the third. The visible talons ride the contact pads.
            for j in range(4):
                a, b = pts[j : j + 2]
                r = heft * (0.13, 0.161, 0.14, 0.083)[j]
                support(chain[j], a, b, r, "hide" if j < 2 else "pitch", 5, 0.53 if j != 1 else 0.82)
                if j < 3:
                    # Each long link can translate as well as rotate during
                    # the leap. Carry a single skinned sleeve across the seam,
                    # anchored inside both rigid sections even at full reach.
                    cuff = heft * (0.122, 0.156, 0.095)[j]
                    span(
                        chain[j],
                        chain[j + 1],
                        5,
                        [
                            (*a.lerp(b, 0.61), cuff * 0.59, cuff * 0.51),
                            (*b, cuff * 0.97, cuff),
                            (*b.lerp(pts[j + 2], 0.27), cuff * 0.65, cuff * 0.59),
                        ],
                        front,
                        n=8,
                        kind="sinew",
                    )
            p, k, h, f = pts[1:5]
            hood(chain[1], p, k + up * 0.112, heft * 0.163, heft * 0.095, colour, y, 0.81, 5, 12)
            g = (front * 0.56 + y).normalized()
            leaf = hood(
                chain[2],
                h.lerp(k, 0.241),
                k + up * 0.15,
                heft * 0.173,
                heft * 0.102,
                colour,
                g,
                0.59,
                5,
                14,
            )
            rib(chain[2], [leaf(0.23 + 0.52 * t, 0.23) for t in range(10)], 0.029, "bone", 5, g, 7)
            hook(
                chain[4],
                5,
                f.lerp(h, 0.21),
                f.lerp(pts[5], 0.58) + up * 0.044,
                pts[5],
                0.079 * heft,
                "ivory",
            )
            if cloven:
                fang(
                    chain[2],
                    k - up * 0.13,
                    k + y * 0.243 + up * 0.19,
                    k + y * 0.346 + up * 0.23,
                    0.111,
                    colour,
                    5,
                    g,
                    n=8,
                )
                hook(
                    chain[4],
                    5,
                    f,
                    f + y * 0.166 - front * 0.11,
                    pts[5] - front * 0.154,
                    0.079 * heft,
                    "bone",
                    7,
                )


def claw_base(s, suffix, heft, colour, capsule="sinew"):
    y = s * side
    upper, mid, wrist = [key + suffix for key in ("arm_up", "arm_mid", "claw")]
    sh, el, w = V((0.493, 0.19 * s, 1.78)), V((0.60, 0.273 * s, 1.13)), V((1.13, 0.55 * s, 0.78))
    reg = 3 if s > 0 else 4
    r = heft * 0.193
    g = (y + front * 0.51).normalized()
    support(upper, sh, el, r, "sinew", reg, 0.74)
    hood(upper, el, sh + 0.131 * up, 1.02 * r, 0.86 * r, colour, g, 0.85, reg, 14)
    span(
        upper,
        mid,
        reg,
        [
            (*sh.lerp(el, 0.54), 0.66 * r, 0.5 * r),
            (*el, 0.91 * r, 0.93 * r),
            (*el.lerp(w, 0.54), 0.83 * r, 0.79 * r),
        ],
        g,
        n=9,
    )
    support(mid, el, w, r, "pitch", reg, 0.92)
    hood(mid, el, w + front * 0.129, 1.23 * r, 0.81 * r, colour, (up + y).normalized(), 0.88, reg, 14)
    bulb(wrist, w, (1.27 * r, r, 1.12 * r), capsule, reg, 12)
    return wrist, w, reg
