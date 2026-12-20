"""Ship-side transfer collar. Local x is measured from the cargo centreline."""

from kit import surface
from kit.shapes import circle, rect, outline, slot


def build(k):
    def casting(left, right, north, south, bottom, top, finish, bevel=1):
        k.plate(rect((right-left)/32, (south-north)/32, r=0),
                (top-bottom)/32, edge=bevel/32, finish=finish, wear=.58,
                at=((left+right)/64, -(north+south)/64, bottom/32))

    def pin(x, y, bottom, top, radius, finish, sides=12):
        k.plate(circle(radius/32, n=sides), (top-bottom)/32,
                edge=.45/32, at=(x/32, -y/32, bottom/32),
                finish=finish, wear=.78)

    with k.placed(at=(928/32, 0, 0)):
        # Continuous bearing surface for the seal and its lashings.
        casting(-81, 81, 308, 358, 65, 77, 'slate', 2)
        arch = [(-82,308),(82,308),(82,356),(62,360),(46,360),
                (34,354),(-34,354),(-46,360),(-62,360),(-82,356)]
        brow=k.plate(outline([(x/32,-y/32) for x,y in arch], r=3/32), 13/32,
                at=(0,0,68/32), finish='pearl', edge=1.6/32,
                holes=[slot(81/32, 6/32, y=-337/32)])
        surface.subdivide(brow,.128,above=2.46)
        surface.tint(brow,0x384554,lambda p:surface.noise(p,7,18)**2,.86)
        surface.tint(brow,0x271A33,lambda p:(328+p[:,1]*32)/18,.97)
        surface.frost(brow,mask=lambda p:(321+p[:,1]*32)/14,amount=.89)
        # The stainless retaining strip is compressed into its seat, worn
        # through at either end by the jaws of the tug.
        casting(-60,60,307,311,75,81.7,'iron',.55)
        casting(-54,54,306,309,76,80,'steel',.54)
        for side in (-1,1):
            for x,y,z in [(36,354,4),(51,359,9),(58,310,6),(72,354,5)]:
                with k.placed(at=(x*side/32,-y/32,79/32),turn=side*17):
                    casting(-z/2,z/2,-1,1,0,2.72,'iron',.46)
        # A channel behind the rolled beam exposes the cross-shaft.
        casting(-43,43,330,344,72,78,'dark')
        casting(-38,38,335,340,76,79,'steel',.6)
        for x in (-30, 30):
            casting(x-5,x+5,331,343,75,80,'iron',1)
        casting(-39,39,354,362,59,73,'iron',2)
        casting(-35,35,358,363,56,63,'pad',1)
        casting(-26,26,361,364,57,60,'halogen',.5)
        casting(-20,20,332,343,76,80,'dark',.5)
        for x in (-27,27):
            casting(x-6,x+6,326,350,79,84,'iron',1)
            casting(x-4,x+4,329,347,82,86,'seal',1)
            pin(x,336,84,87.5,2.4,'dark',8)
        casting(-28,28,359,364,63,70,'cold',1.3)
        for x in (-47,47):
            for y in (330,350):
                pin(x,y,78,82.5,2.4,'iron',6)
                pin(x,y,81.5,83.5,1.35,'steel',6)
        casting(-59, 59, 311, 358, 62, 69, 'dark')

        # The buffer sits well behind the folded leaves. Its lower shoe
        # catches the ends of the two recessed bed guides.
        casting(-58, 58, 308, 329, -4, 68, 'dark', 2)
        casting(-46, 46, 326, 333, 10, 58, 'rubber', 2)
        casting(-59, 59, 324, 378, -3, 6, 'tread')
        casting(-52, 52, 327, 339, 4, 16, 'hull', 1.5)
        casting(-54, 54, 375, 380, -2, 12, 'steel', .8)

        for side in (-1, 1):
            with k.mirrored() if side < 0 else k.placed():
                casting(55, 85, 303, 363, -6, 70, 'slate', 2)
                casting(56, 76, 357, 380, -5, 68, 'hull', 1.5)
                casting(54, 59, 330, 369, 3, 64, 'rubber')
                casting(26, 34, 331, 376, 2, 7, 'slate', .7)
                casting(28, 32, 335, 377, 5, 8, 'iron', .6)
                casting(34, 41, 327, 336, 13, 61, 'slate')

                # Lower and upper clevises capture the spindle. Leave the
                # outside of the cheek at x=65 clear for the thread.
                for bottom in (5, 59):
                    casting(45, 61, 366, 379, bottom, bottom+8, 'iron')
                pin(50, 373, 3, 69, 3, 'steel')
                pin(50, 373, 65, 70, 3.8, 'dark', 6)
                pin(50, 373, 11, 61, 5, 'iron')
                for z in (14,34,54):
                    pin(50,373,z,z+6,6.1,'brass')
                pin(50,373,67,72,5.1,'steel')
                pin(50,373,70,73,3,'dark',6)
                # Finned sill rollers under the opening. The last one is
                # stopped against the depressed lower rubber.
                casting(5,43,337,375,4,8,'dark')
                for y in (342,351,360,369):
                    k.drum(3.6/32,30/32,n=10,turn=(0,90,0),
                           at=(22/32,-y/32,7/32),finish='iron')
                casting(15,41,376,380,8,14,'seal',.6)
                casting(29,35,325,332,12,56,'steel')
                casting(6,23,330,335,15,58,'glassblue')
                casting(0,5,331,337,12,60,'hull')
                casting(57,73,368,381,9,16,'iron',1.3)
                casting(75,84,348,378,0,49,'iron',1)
                casting(70,80,345,370,60,74,'cold',2)

                # Face the broad enamel skin south and inwards. Local
                # negative south runs from the hinge to the free edge.
                with k.placed(at=(50/32, -373/32, 0), turn=45):
                    casting(-3, 4, -23, 1, 14, 58, 'cold', 1.3)
                    casting(-5, -1, -22, -2, 15, 57, 'pearl', .9)
                    casting(-4, 3, -25, -21, 16, 56, 'rubber', .7)
                    casting(-6,-4,-18,-6,20,52,'slate',.5)
                    casting(-7,-5,-16,-8,22,50,'marine',.6)
                    for z in (17,47):
                        casting(-8,-4,-20,-6,z,z+6,'seal',.8)
                    casting(-6,4,-25,-2,55,61,'steel',.8)
                    casting(-4,3,-23,-9,59,63,'marine',.7)
