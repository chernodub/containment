"""Sacrificial shoes and hydraulic arrestors on the two charge walls."""

from kit.shapes import rect, round_bar


def _block(k, finish, x, y, z, w, d, h):
    k.plate(rect(w, d, 0), h, at=(x, y, z), edge=.018, finish=finish, wear=.75)


def _bays(length, index):
    count = 6 if index == 7 else 8
    pitch = (length - 1.56) / count
    for i in range(count):
        # The shoe next to the crushed one has taken part of the same blow.
        damage = ({2: .381, 3: .104} if index == 7 else {4: .06, 5: .18}).get(i, 0)
        yield (i + .5 - count / 2) * pitch, pitch, damage


def striker(k, length, index):
    _block(k, 'gunmetal', 0, .468, -.22, length, .862, .94)
    _block(k, 'pad', 0, .586, .604, length-.65, 1.04, .142)
    for x, pitch, dent in _bays(length, index):
        with k.placed(at=(x, 0, 0)):
            w = pitch/2 - .026
            # Rolled lip follows the dent. The rubber extrudes towards the
            # return channel as the steel spreads into a shallower crease.
            def lip(y):
                return [(-w, y), (-.36*w, y+dent*.27),
                        (.13*w, y+dent), (.58*w, y+dent*.44), (w, y)]

            k.plate(lip(.021) + [(w, .48), (w-.15, .63+dent),
                                 (.15-w, .63+dent), (-w, .48)],
                    .31-dent*.29, at=(0, 0, .548), r=0, edge=.032,
                    finish='burnish' if dent>.27 else 'slate', wear=.8)
            k.plate(lip(0) + lip(.132+dent*.3)[::-1], .178-dent*.18,
                    at=(0, 0, .721), r=0, edge=.015,
                    finish='armour' if dent else 'steel', wear=.94)
            _block(k, 'rubber', 0, .672+dent*.65, .71, pitch-.49, .405, .112-dent*.136)
            for s in (-1, 1):
                _block(k, 'dark', s*(w-.094), .779, .685, .156, .664, .146)
            if dent > .14:
                _block(k, 'ochre', -.24, .971, .702, .36, .18, .091)
                # The bright folded edge is trapped on top of the second plate.
                k.sweep(round_bar(.054,n=8),
                        [(-w+.18,.115,.833),(-.28,.116+dent*.38,.87),
                         (.075,dent+.105,.942),(.327,dent+.06,.915),
                         (w-.073,.112,.83)],bend=0,finish='pearl')
                _block(k, 'rubber', .207,.878,.73,.318,.402,.163)
            else:
                _block(k,'dark',-.243,.373,.828,.482,.149,.061)
                _block(k,'steel',-.236,.367,.857,.238,.101,.056)
    # Continuous return manifold sitting in an outboard load-bearing channel.
    _block(k,'hull',0,2.683,-2.16,length,1.22,1.85)
    _block(k,'dark',0,3.126,-.47,length,.367,.767)
    for y,material in ((2.434,'slate'),(2.812,'dark')):
        k.drum(.171,length-.13,n=10,at=(0,y,-.248),turn=(0,90,0),finish=material)
    for x,pitch,dent in _bays(length,index):
        _block(k,'gunmetal',x,2.716,-.417,.432,1.104,.794)
        _block(k,'slate',x,2.771,.338,.319,.73,.116)
        if dent>.14:
            _block(k,'dark',x,2.474,.246,.619,.311,.175)
            _block(k,'warm',x,2.375,.362,.396,.118,.074)
    for s in (-1, 1):
        x = s*(length/2-.377)
        _block(k, 'gunmetal', x, .62, -.29, .75, 1.21, 1.184)
        _block(k, 'pearl', x, .508, .724, .434, 1.01, .221)
        for y in (.212, .748):
            k.drum(.123, .071, n=10, at=(x, y, .946), finish='rubber')
            k.drum(.079, .093, n=6, at=(x, y, .981), finish='steel')


def _arrestors(k, length, index):
    for x, pitch, dent in _bays(length, index):
        with k.placed(at=(x, 0, 0)):
            # Bridge the service pipes and sink the thrust bearing in the deck.
            _block(k, 'hull', 0, 2.094, -2.13, pitch-.26, .536, 1.99)
            _block(k, 'gunmetal', 0, 2.058, -.243, pitch-.45, .482, .512)
            _block(k, 'slate', 0, 2.123, .19, pitch-.61, .266, .184)
            for s in (-1, 1):
                u = s*.311
                # A seized ram has kicked sideways in its guide.
                with k.placed(at=(u, 1.03, .207), turn=dent*44 if s == 1 else 0):
                    k.drum(.113, .99, n=8, at=(0, .46, 0),
                           turn=(90, 0, 0), finish='steel')
                    k.drum(.188, .566, n=8, at=(0, .812, 0),
                           turn=(90, 0, 0), finish='dark')
                    k.drum(.213, .113, n=8, at=(0, .555, 0),
                           turn=(90, 0, 0), finish='ochre' if dent else 'slate')
            _block(k, 'slate', -pitch/2+.088, 1.39, -.543, .208, .784, 1.083)
            _block(k, 'dark', -pitch/2+.088, 1.814, -.464, .244, .382, .723)


def _pads(k):
    def pad(mat,x,y,z,w,d,h,r=.025):
        k.plate(rect(w,d,r),h,at=(x,y,z),edge=min(.025,h*.23),finish=mat,wear=.57)
    return pad


def service(k,length,d,index):
    """A pair of jacketed pipes socketed in saddles below the outer casing."""
    b = _pads(k)
    b('hull',0,d+.24,-2.09,length,.69,1.246,.065)
    for y,r in ((d+.27,.153),(d+.613,.102)):
        k.sweep(round_bar(r,n=8),[(-length/2+.065,y,-.762),
                (length/2-.065,y,-.762)],finish='dark' if index%2 else 'gunmetal')
    for s in (-1,1):
        b('hull',s*(length/2-.144),d+.302,-2.11,.34,.977,1.601,.038)
        b('slate',s*(length/2-.144),d+.346,-.604,.29,.813,.161)
    if index in (7,11):
        _arrestors(k, length, index)
    # Buttresses over the lower service deck interrupt the outboard silhouette.
    if index in (0,2,3,6,7,8,11,14,15):
        for s in (-1,1):
            x=s*(length/2-.57)
            b('gunmetal',x,d+1.01,-2.14,.62,2.21,.66,.132)
            b('slate',x,d+1.58,-1.59,.32,.96,.238,.066)
            b('dark',x,d+1.79,-1.48,.46,.184,.22)
