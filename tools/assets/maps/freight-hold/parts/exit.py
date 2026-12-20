"""West freight lock. Local X points into the room, Y north along the track."""

from kit.shapes import box_tube, rect, round_bar


def build(k):
    with k.placed(at=(1, -476/32, 0)):
        # Square edge at the deck joint. The buried backing laps under the room.
        k.plate(rect(9, 8), .24, at=(-4.5, 0, -.24), finish='dock')
        for s in (-1,1):
            _beam(k,'iron',-4.9,s*1.221,.009,7.99,.216,.095)
            _beam(k,'copper',-4.93,s*1.221,.052,7.78,.086,.057)
            for x in (-1.63,-3.38,-5.13,-6.88):
                _beam(k,'rubber',x,s*.658,-.01,1.411,.523,.11)
                for t in (-1,0,1):
                    _bar(k,'iron',(x+t*.426,s*.4,-.052),(x+t*.426,s*.93,-.052),.163)
        k.plate(rect(.32, 6.96), .14, at=(-.04, 0, -.32), finish='hull')
        for s, group in ((1, 'door-left'), (-1, 'door-right')):
            _dock(k, s)
            _pocket(k, s)
            _drive(k, s)
            k.pivot(group, (-.54, s*.8, 0))
            _leaf(k, s, group)

        k.pivot('door-lamp', (.085, 1.94, 2.14))
        k.plate(rect(.12, .48, .035), .18, at=(.085, 1.94, 2.05),
                finish='signal', edge=.023, group='door-lamp')


def _dock(k, s):
    # Low loading banks recede into the adjoining hold.
    k.plate(rect(8.12, 1.48, .12), .69, at=(-4.92, s*3.13, -.09),
            finish='pad', edge=.045)
    for x in (-1.83, -4.49, -7.15):
        k.plate(rect(2.42, 1.29, .16), .73, at=(x, s*3.16, .51),
                finish='dock', edge=.06)
        k.plate(rect(.85, .27, .05), .32, at=(x, s*2.41, .44),
                finish='iron', edge=.035)
        k.plate(rect(.57, .13, .03), .12, at=(x, s*2.28, .68),
                finish='garnet', edge=.018)
        _beam(k,'iron',x,s*3.167,1.228,2.13,.683,.123)
        for t in (-1,1):
            _beam(k,'red',x+t*.855,s*3.14,1.237,.172,1.206,.199)
            _beam(k,'garnet',x+t*.855,s*2.612,1.331,.132,.231,.093)
            _bar(k,'copper',(x+t*.3,s*2.88,1.298),(x+t*.3,s*3.72,1.298),.113)
        _beam(k,'rubber',x,s*2.52,1.052,1.209,.161,.191)
        _beam(k,'garnet',x,s*2.428,1.052,.948,.082,.086)


def _pocket(k, s):
    # Cheeks stop at +/-1.56. The end plug starts at 3.32, past the
    # fully parked leaf (1.62 + 1.65). Only the roof spans the track.
    def shell(mat, x, start, end, bottom, top, depth, bevel=.025):
        k.plate(rect(depth, end-start, bevel*1.5), top-bottom,
                at=(x, s*(start+end)/2, bottom), finish=mat, edge=bevel)

    shell('hull', -.095, 1.56, 3.57, -.085, 2.34, .25)
    shell('dark', -.98, 1.56, 3.56, -.07, 2.36, .26)
    shell('rubber', -.54, 3.32, 3.55, -.1, 2.33, .77)
    shell('slate', -.55, 1.57, 3.54, 2.27, 2.48, 1.08, .045)
    shell('cold', -.535, 1.61, 2.26, 2.43, 2.57, 1.13, .032)
    shell('steel', .014, 1.59, 1.73, -.04, 2.46, .14)
    shell('slate', .012, 1.78, 2.48, .12, 1.89, .115)
    shell('iron', -.55, 2.42, 3.25, 2.41, 2.53, .68)
    if s > 0:
        shell('pad', .035, 1.63, 2.25, 1.96, 2.29, .16)
        # White task light on the inner lip of the north housing.
        shell('dark', -.21, 1.565, 2.22, 2.51, 2.65, .43)
        shell('sodium', -.014, 1.62, 2.16, 2.56, 2.68, .15, .018)


def _leaf(k, s, group):
    def slab(mat, x, start, end, bottom, top, depth, bevel=.022):
        k.plate(rect(depth, end-start, bevel*1.5), top-bottom,
                at=(x, s*(start+end)/2, bottom), finish=mat,
                edge=bevel, group=group)

    slab('hull', -.59, .014, 1.62, -.055, 2.07, .42)
    slab('rubber', -.368, .018, .15, -.03, 2.04, .1, .014)
    slab('cold', -.377, .18, 1.54, .16, 1.96, .18, .04)
    slab('slate', -.293, .36, 1.39, .39, 1.73, .1)
    slab('steel', -.32, .19, 1.52, 1.87, 2.09, .12)
    slab('cold', -.546, .21, 1.57, 2.01, 2.17, .57, .035)
    slab('dark', -.54, .315, 1.443, 2.13, 2.195, .37, .014)
    for y in (.38,.956,1.298):
        slab('copper',-.54,y,y+.11,2.17,2.23,.312,.013)
    slab('blue',-.269,.475,1.316,.537,1.571,.109)
    for z in (.591,1.366):
        slab('iron',-.221,.39,1.354,z,z+.104,.084,.013)

    # Offset shoes hook over the centre seam on alternate levels. Their
    # noses run in front of the opposite gasket or above the opposite skin.
    for z in ((.22, 1.12) if s > 0 else (.67, 1.57)):
        slab('iron', -.246, -.062, .33, z, z+.32, .122)
    slab('steel', -.665 if s > 0 else -.409, -.064, .35,
         2.105, 2.225, .21)


def _beam(k,mat,x,y,z,w,d,h):
    k.sweep(box_tube(d,h,0),[(x-w/2,y,z),(x+w/2,y,z)],chamfer=0,finish=mat)


def _bar(k,mat,a,b,radius):
    k.sweep(round_bar(radius,n=10),[a,b],chamfer=0,finish=mat)


def _drive(k,s):
    # The pressure dogs and screw jack live above the parked leaf. The
    # cheek returns feed two hydraulic lines into the outboard buffer.
    def b(mat,x,y,z,w,d,h):
        _beam(k,mat,x,y*s,z,w,d,h)
    def ram(mat,x,y,z,r,d):
        _bar(k,mat,(x,(y-d/2)*s,z),(x,(y+d/2)*s,z),r)
    b('blue',-.58,2.63,2.544,1.08,1.83,.232)
    ram('steel',-.556,2.54,2.759,.124,1.82)
    ram('copper',-.556,2.96,2.759,.244,.771)
    for y in (1.838,2.486,3.349):
        b('dark',-.556,y,2.738,.687,.173,.446)
        b('iron',-.556,y,2.974,.713,.152,.093)
    for x in (-.96,-.171):
        ram('iron',x,2.587,2.698,.074,1.717)
    b('rubber',-.043,2.859,1.248,.327,.87,2.379)
    b('blue',.079,2.868,1.497,.213,.729,1.843)
    ram('iron',.138,2.916,2.271,.212,.733)
    b('copper',.209,2.911,1.319,.148,.212,1.608)
    for z in (.52,1.66,2.031):
        b('steel',.256,2.889,z,.186,.713,.133)
    for x in (-.763,-.363):
        k.sweep(round_bar(.069,n=7),[(x,3.227*s,2.702),(x,3.71*s,2.71),
                (x,4.099*s,2.223),(x,4.099*s,.411),(.432,4.099*s,.15)],
                chamfer=0,finish='copper' if x<-.5 else 'rubber')
    # Mark the moving edge from the overhead camera as well as from inside.
    if s>0:
        b('dark',-.212,1.842,2.784,.391,.572,.35)
        b('steel',-.212,1.842,2.925,.461,.652,.098)
        k.plate(rect(.216,.4,0),.104,at=(-.212,1.842,2.949),
                finish='signal',edge=.017,group='door-lamp')
