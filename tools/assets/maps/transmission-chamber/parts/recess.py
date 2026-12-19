"""Outer deck of the cutaway, with a single hollow for the exterior mount."""

from kit.shapes import outline, rect


def build(k):
    k.finishes.update({
        'well': ('soft', 0x101D2B, 0x172835),
        'return_plate': ('paint', 0x233541, 0x3C5062),
    })

    def plan(points):
        return [(x/32, -y/32) for x, y in points]

    def web(points, base, top, finish):
        k.plate(plan(points), top-base, edge=.026, r=0, at=(0,0,base),
                finish=finish, wear=.12)

    # The neighbouring ship deck is below all the service runs. Leave the
    # hoist well and the external trunnion recess open to their full depth.
    k.plate(rect(62,60,0,18,-18), .53, at=(0,0,-3.05),
            holes=[outline(plan([(484,218),(785,218),(785,372),
                                  (737,497),(568,531),(500,347)]),0),
                   rect(6.32,3.54,0,994/32,-36.7)],
            finish='well', edge=.02)
    # The drive thrust block bolts into the side of the recess.
    web([(715,205),(743,208),(743,273),(781,316),(787,364),(769,364),
         (732,290)],-2.67,.43,'return_plate')
    web([(718,218),(726,210),(738,283),(766,330),(756,328),(728,289)],
        .31,.58,'hull')

    # The return of the window folds up to clear the beam. The sightline
    # past the ridge meets the service deck, even from the north hatch.
    with k.placed(matrix=((1,0,0,0),(0,1,0,0),(-.0738,.397,1,8.226),(0,0,0,1))):
        web([(495,344),(762,344),(785,356),(783,367),(510,371)],-.36,.019,'return_plate')
    # Constant section across the header. Local X runs north, Y is up.
    with k.placed(matrix=((0,0,1,505/32),(1,0,0,0),(0,1,-.0738,.15),(0,0,0,1))):
        k.plate([(-355/32,2.38),(-345/32,2.34),(-318/32,3.8),
                 (-318/32,4.14),(-325/32,4.14),(-351/32,2.78)],
                7.72, edge=.03, r=.055, finish='return_plate', wear=.19)
