"""The watch left the inspection mirror in its clip on the safe side."""

from kit.shapes import circle, rect, round_bar


def build(k):
    def p(x,y,z):
        return x/32,-y/32,z/32

    def shaft(mat,a,b,r):
        k.sweep(round_bar(r/32,n=12), [p(*a),p(*b)], finish=mat)

    # Insulated grip inside two steel clips, a folding rod and a ball joint.
    k.plate(rect(.38,.34,.05),1.18,at=p(822,302,17),finish='dark',edge=.037)
    shaft('saffron',(819,309,20),(819,309,53),3.6)
    for z in (25,42):
        k.plate(rect(.32,.33,.06),.128,at=p(819,308,z),finish='steel',edge=.018)
    shaft('steel',(819,309,49),(819,309,61),1.85)
    shaft('iron',(819,305,60),(819,313,60),3.6)
    shaft('steel',(819,309,60),(804,311,74),1.42)
    shaft('brass',(806,307,72),(806,314,72),2.9)
    # A silvered face tilted towards the port side of the coupling.
    with k.placed(at=p(800,311,78),turn=(37,31,-12)):
        for r,z,t,mat in ((10,-3,5,'steel'),(8.7,0,3,'rubber'),(7.7,1,3,'glassblue')):
            k.plate(circle(r/32,n=24),t/32,edge=.46/32,at=p(0,0,z),finish=mat)
        with k.placed(at=p(1,1,2),turn=-34):
            k.plate(rect(.31,.072,.018),.082,edge=.012,finish='pearl')

    # The monitor is bolted to the eastern strut. Its housing turns
    # independently of the clevis and looks back at the transfer bed.
    k.plate(rect(.64,.76,.1),.29,at=p(1126,277,80),finish='slate',edge=.04)
    shaft('steel',(1127,277,75),(1127,277,102),4.6)
    shaft('slate',(1127,277,98),(1138,293,98),4.1)
    shaft('iron',(1138,293,91),(1138,293,103),5)
    k.pivot('eye',p(1138,293,101))
    with k.placed(at=p(1138,293,101),turn=(12,0,-59)):
        def head(mat,y,b,w,d,h):
            k.plate(rect(w,d,.055),h,at=(0,y,b),finish=mat,group='eye',edge=.036)
        head('cold',0,-.068,.48,.74,.438)
        head('slate',.225,.17,.51,.22,.24)
        head('pad',-.36,.015,.42,.18,.33)
        # Sink the amber lens inside a bored sun hood. Its lip stays
        # proud of the glass throughout the sweep.
        k.drum(.158,.21,n=16,at=(0,-.441,.178),turn=(90,0,0),finish='iron',group='eye')
        k.plate(circle(.151,n=16),.172,holes=[circle(.109,n=16)],edge=.013,
                at=(0,-.487,.178),turn=(90,0,0),finish='brass',group='eye')
        k.drum(.115,.108,n=16,at=(0,-.56,.178),turn=(90,0,0),finish='sodium',group='eye')
