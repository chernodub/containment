"""Four independent folding mantlets. Local +Y is the watch's side."""
from kit import surface
from kit.shapes import box_tube, rect, round_bar


def build(kit):
    wear = kit.random("shield pins")
    for i, y in enumerate((595, 591, 593, 595)):
        with kit.placed(at=((802 + 30*i)/32, -y/32, 0), turn=(4, 0, 0, -4)[i]):
            stand(kit)
            # Plate coordinates run across, up the slope and out toward the attacker.
            with kit.placed(at=(0, 0, .105), turn=(68, 0, 0)):
                screen(kit, i in (0, 3), wear)


def stand(kit):
    for sign in (-1, 1):
        x = sign*.295
        for y in (-.135, 1.214):
            # Load spreaders with a locking toe, stamped down at the
            # front, ending just inside the original cover footprint.
            kit.plate(rect(.245, .272, .044), .086, edge=.012, at=(x, y, -.022), finish="rubber")
            kit.plate(rect(.186, .214, .03), .067, edge=.011, at=(x, y, .039), finish="steel")
            kit.plate(rect(.148, .076, .012), .066, edge=0, at=(x, y-.048, .09), finish="ochre")
        kit.plate(rect(.136, .416, .024), .073, edge=.012,
                  at=(x,.264,.092), finish="gunmetal")
        kit.sweep(box_tube(.116,.13), [(x,.45,.116),(x,.272,.531)], finish="pearl")
        kit.sweep(box_tube(.116, .077), [(x, -.21, .075), (x, 1.302, .075)], finish="slate")
        kit.sweep(box_tube(.085, .09), [(x, 0, .065), (x, .352, .945)], finish="dark")
        kit.sweep(box_tube(.065, .07), [(x, 1.204, .085), (x, .272, .705)], finish="gunmetal")
        for y, z in ((1.181, .108), (.27, .694)):
            kit.sweep(round_bar(.068, n=10), [(x-.078, y, z), (x+.078, y, z)], finish="dark")
            kit.sweep(round_bar(.034, n=8), [(x-.095, y, z), (x+.095, y, z)], finish="steel")
        kit.sweep(box_tube(.05, .047), [(x, 1.15, .12 + sign*.014), (-x, .56, .518 + sign*.014)], finish="dark")


def screen(kit, port, wear):
    rim = [(-.36, 0), (.36, 0), (.441, .104), (.441, .925), (.36, 1.035),
           (.198, 1.035), (.112, .966), (-.112, .966), (-.198, 1.035),
           (-.36, 1.035), (-.441, .925), (-.441, .104)]
    aperture = [rect(.475, .302, .05, y=.702)] if port else []
    kit.plate(rim, .098, holes=aperture, r=0, finish="gunmetal")
    face = [(x*.953, .5+(h-.5)*.95) for x, h in rim]
    enamel = kit.plate(face, .087, holes=[rect(.502, .326, .048, y=.702)] if port else [], at=(0, 0, .074), edge=.024, r=0, finish="armour")
    surface.grime(enamel, from_floor=.58, under=0, amount=.72)
    # Thick top gripping rail and deployment catches stand out against
    # the scuffed front. The opening and the aiming notch stay clear.
    for sign in (-1,1):
        kit.plate(rect(.181,.068,.018),.146,edge=.01,at=(sign*.277,.979,.061),finish="slate")
        kit.plate(rect(.079,.111,.016),.096,edge=.01,at=(sign*.289,.949,.132),finish="ochre")
    if port:
        kit.plate(rect(.548, .369, .057, y=.702), .239,
                  holes=[rect(.415, .241, .045, y=.702)], at=(0, 0, -.044), finish="dark")
        kit.plate(rect(.452, .277, .054, y=.702), .05, edge=.007,
                  holes=[rect(.386, .213, .036, y=.702)], at=(0, 0, .165), finish="steel")
        # A projecting sill protects the gunner's support hand.
        kit.plate(rect(.52, .073, .015, y=.523), .126, at=(0, 0, .171), finish="slate")
    else:
        # Stamped knee guards stiffen the taller, solid centre plates.
        kit.plate([(-.235,.19), (.235,.19), (.187,.435), (0,.545), (-.187,.435)],
                  .061, at=(0, 0, .145), edge=.019, finish="pearl")
    for sign in (-1, 1):
        # Folded side deflectors flare away from the gun's traverse.
        with kit.placed(at=(sign*.286, 0, .116), turn=(0, -sign*38, 0)):
            kit.plate([(0, .176), (sign*.123, .318), (sign*.123, .865),
                       (sign*.055, .986), (0, .96)], .081, r=0, finish="pearl")
            kit.fasteners([(sign*.062, h, .081) for h in (.386, .88)],
                          size=.048, finish=wear.choice(("dark", "steel")), wear=wear.uniform(.3, .95))
        kit.fasteners([(sign*.236, .106, .161)], size=.056, finish="dark", wear=wear.random())
