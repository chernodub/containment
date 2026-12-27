"""One tram fork hardening on a rack. The first attempt has gone back to the chute."""

from importlib import import_module

from kit.fittings import boss, footprint, pad, tube

fork = import_module("infested-workshop.parts.mill").fork
cord = import_module("infested-workshop.parts.workholding").cord


def build(k):
    with footprint(k, 494, 668, 90, 78):
        for x in (-1.096, .991):
            pad(k, 'deep', x, .03, -.056, .438, 2.34, .207, .093)
            pad(k, 'iron', x, .03, .112, .241, 2.096, .654, .045)
        pad(k, 'sea', 0, 0, .693, 2.765, 2.402, .138, .109)
        for i in range(-4, 5):
            pad(k, 'steel', i*.293, 0, .793, .123, 2.354, .112, .016)
        # Match the complete forging further up the workbench, even the
        # keyway on the left. The hardening mould has grown through it.
        with k.placed(at=(.047, .004, .882)):
            fork(k, copy=True)
        for direction in (-1, 1):
            x = direction*1.285
            tube(k, 'brass', .061, [(x, -.643, .717), (x, -.81, 1.151),
                                    (x, .711, 1.151), (x, .62, .717)], .108)

    # A missing bridge and a misaligned keyway. Broken shoulders under
    # the shear hang between two teeth on the upper cutter.
    with k.placed(at=(449/32, -685/32, -.689), turn=(26, 0, -16)):
        pad(k, 'wax', -.332, -.038, 0, .47, 1.627, .181, .116)
        pad(k, 'resin', .28, .52, .023, .922, .61, .213, .087)
        boss(k, 'rind', .322, .473, .228, .201, .098, 9)
    cord(k, 'rind', [(498,704,.26),(500,704,.91),(512,706,1.187),
                     (525,705,1.09),(526,684,1.183),(536,664,.662)],
         [.129,.22,.174,.213,.15,.086])
    cord(k, 'vein', [(513,683,1.015),(520,689,1.126),(512,706,1.298),
                     (520,718,1.123),(526,726,.957)], [.038,.104,.082,.113,.057])
