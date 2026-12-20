"""Passenger repeater and the east chord's shield return."""

from kit.shapes import outline, rect


def housing(k, x, north, width, length, finish):
    # Extrude the south/height section westwards. Leave the low north lip
    # and the full 26-unit sightline up to the shoulder free of fittings.
    end = length / 32
    with k.placed(matrix=((0, 0, -1, (x + width / 2) / 32),
                          (-1, 0, 0, -north / 32),
                          (0, 1, 0, 0),
                          (0, 0, 0, 1))):
        section = [(0, -.04), (0, .08), (26 / 32, .78), (end - .09, .78),
                   (end, .69), (end, .34), (end - .08, .27),
                   (end - .08, -.04)]
        k.plate(outline(section, 0), width / 32, edge=.028, finish=finish)

    # Recessed metal skirt between the upper fascia and the rubber shoe.
    south = north + length
    k.plate(rect((width - 1) / 32, (length - 17) / 32, .07), .41,
            at=(x / 32, -(south - (length - 17) / 2 - 1) / 32, -.055),
            edge=.026, finish='iron')
    k.plate(rect((width - .8) / 32, (length - 9) / 32, .085), .22,
            at=(x / 32, -(south - (length - 9) / 2) / 32, -.07),
            edge=.032, finish='rubber')


def build(k):
    def pad(x, y, w, d, bottom, top, finish, radius=.04, edge=.01):
        k.plate(rect(w / 32, d / 32, radius), top - bottom,
                at=(x / 32, -y / 32, bottom), edge=edge,
                finish=finish, group='trim')

    housing(k, 233, 276, 64, 106, 'porcelain')
    # A single dark bed continues under the lamps. The bezel opening clears
    # the square corners of the 53 x 39 display at z=.815.
    pad(233, 341, 56, 65, .73, .80, 'night', .065)
    k.plate(rect(60 / 32, 70 / 32, .115), .115,
            holes=[rect(55 / 32, 64 / 32, .055)],
            at=(233 / 32, -341 / 32, .745), edge=.019,
            finish='enamel', group='trim')
    pad(233, 369, 43, 1.5, .77, .821, 'ochre', .018)
    for x in (217, 233, 249):
        pad(x, 358, 14, 10, .755, .845, 'lens', .06, .016)
        pad(x, 358, 11.6, 6.8, .815, .872, 'alive', .036)
        for i in range(6):
            pad(x + (i - 2.5) * 2.1, 365.5, 1.3, 2.7,
                .775, .827, 'enamel', .009, .005)

    housing(k, 700, 389, 42, 86, 'shell')
    # Return runs west into the chord. The violet cheeks cradle the spine
    # beyond both bands, with a dark socket at the inboard end.
    pad(700, 438, 39, 38, .705, .825, 'ash', .12, .022)
    for y in (424, 452):
        pad(700, y, 37, 8, .76, .922, 'violet', .085, .032)
    pad(701, 438, 36, 18, .79, .907, 'ceramic', .075, .024)
    pad(701, 438, 35, 9, .865, .935, 'indigo', .045)
    pad(701, 438, 34, 5, .89, .958, 'field', .035)
    for x in (692, 711):
        pad(x, 438, 5, 34, .81, .997, 'steel', .044, .022)
    pad(684, 438, 9, 25, .735, 1.035, 'dark', .07, .027)
    pad(684, 438, 6, 19, .98, 1.061, 'night', .045)
    pad(685, 438, 2, 12, 1.02, 1.079, 'uv', .022)
