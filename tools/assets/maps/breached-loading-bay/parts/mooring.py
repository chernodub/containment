"""The parted mooring. A pull to port tore the far bollard off its flange."""

from math import cos, pi, sin

from kit.fittings import boss, footprint, pad, tube


def build(k):
    with footprint(k, 1212, 422, 60, 92):
        # Unseated end faces the ship's other two clamps. The near post
        # still carries its tow line under a half-turn of red binding.
        k.plate([(-.931, -1.14), (-.64, -1.41), (.784, -1.41), (.924, .97),
                 (.55, 1.388), (-.89, 1.388)], .21, at=(0, 0, -.048),
                r=.084, edge=.035, finish='iron', wear=.83)
        for y in (-.612, .697):
            boss(k, 'marine', .05, y, .202, .65, .18, 12)
            boss(k, 'dark', .05, y, .292, .496, .108, 12)
        for x in (-.74, .74):
            for y in (-1.015, .995):
                boss(k, 'steel', x, y, .192, .096, .128, 6)
        k.lathe([(0, .26), (.433, .26), (.379, .552), (.392, 1.003),
                 (.535, 1.084), (.537, 1.184), (.417, 1.258), (0, 1.258)],
                14, finish='saffron', at=(.05, -.612, 0), wear=.83)
        boss(k, 'iron', .05, -.612, 1.245, .26, .086, 10)
        for bearing in (9, 129, 249):
            with k.placed(at=(.05, -.612, 1.237), turn=bearing):
                boss(k, 'dark', .341, 0, .023, .06, .089, 6)
        # One continuous hawser, paid off the drum under tension. The three
        # plies spring apart where the second bollard came out of the deck.
        turns = []
        for i in range(52):
            t = (i-51)*pi/10 + .17
            turns.append((.05+.43*cos(t), -.612+.43*sin(t), .404+i*.0094))
        tube(k, 'leather', .103, turns + [(.471,-.267,.948), (.677,.119,1.171),
             (.503,.443,1.179), (.135,.573,1.167)], sides=10)
        tube(k, 'seal', .052, [(.276,.523,1.174), (-.177,.759,1.227), (-.44,.74,1.392),
             (-.498,.883,1.417)], .116)
        tube(k, 'bone', .041, [(.248,.538,1.186), (-.161,.517,1.312), (-.33,.435,1.304),
             (-.439,.47,1.274)], .102)
        tube(k, 'leather', .046, [(.279,.546,1.143), (-.023,.774,1.109), (-.108,.965,.969),
             (-.078,1.019,.887)], .122)
        for t in (0, 1):
            with k.placed(at=(.572+t*.046, -.083+t*.086, 1.052+t*.05), turn=(-65,0,-28)):
                boss(k, 'red', 0, 0, 0, .123, .069, 10)
        # A sheared post angled towards the visitor. The lashing
        # underneath has been tied off in the same resin as the seam.
        with k.placed(at=(.031, .69, .296), turn=(14, -38, -9)):
            k.drum(.375, .852, .106, .142, n=14, at=(0, 0, .394),
                   finish='cold', wear=.76)
            boss(k, 'iron', 0, 0, .831, .291, .081, 10)
            boss(k, 'steel', 0, 0, .889, .116, .11, 6)
        tube(k, 'resin', .088, [(.591, 1.185, .129), (.57, .64, .468),
                                (.43, .28, .603), (-.421, .28, .582),
                                (-.706, .32, .377), (-.786, .58, .12)], .174)
