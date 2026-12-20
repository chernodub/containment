"""Recessed impulse shutter, deployed only when the room calls for the Warden."""

from kit.shapes import rect


def build(k):
    k.finishes['beam'] = ('glow', 0xFF853D)
    k.finishes['arc'] = ('glow', 0xFFE7AF)
    # 18 by 140 deck units. The renderer centres all three states on the live frame.
    for name in ('cassette', 'field', 'spent'):
        k.pivot(name, (0,0,0))

    def foot(mat, x, y, w, d, base, top, group='cassette'):
        k.plate(rect(w,d,min(.04,w*.15,d*.15)), top-base, edge=min(.012,(top-base)*.21),
                at=(x,y,base), finish=mat, group=group)

    foot('iron',0,0,.5625,4.375,-.08,.04)
    foot('pad',0,0,.42,4.26,-.04,.063)
    for sign in (-1,1):
        foot('hull',0,sign*2.016,.53,.32,-.05,.23)
        foot('steel',0,sign*2.06,.49,.16,.17,.265)
        foot('brass',0,sign*1.935,.29,.12,.19,.25)
        foot('dark',sign*.194,0,.086,3.84,.03,.096)
    for i in range(-4,5):
        y = i*.409
        foot('iron',0,y,.32,.32,.018,.088)
        foot('dark',0,y,.225,.25,.061,.109)
        foot('beam',0,y,.155,.20,.09,.13,'field')
        # Projected segments meet a narrow, continuous upper edge. They
        # intercept fire but leave the aisle legible behind a crossing body.
        k.pipe([(0,y-.105,.116),(0,y+.105,.655)], .036, n=8,
               ends=(None,None), finish='beam', group='field')
        foot('rubber',.038 if i%2 else -.038,y,.118,.24,.084,.126,'spent')
    foot('arc',0,0,.049,3.93,.638,.681,'field')
    foot('beam',0,0,.054,3.93,.424,.467,'field')
    for sign in (-1,1):
        foot('beam',0,sign*1.945,.08,.08,.232,.687,'field')
        foot('ember',0,sign*1.898,.15,.058,.17,.24,'spent')

        # Sliding trunnions carry the ends of the projector. When the beam
        # collapses, the folded piston is still seated in its bronze slide.
        foot('iron',0,sign*2.035,.43,.28,.21,.38)
        foot('pad',0,sign*2.035,.28,.21,.35,.401)
        foot('steel',0,sign*2.035,.16,.13,.36,.656,'field')
        foot('brass',0,sign*2.018,.28,.22,.585,.693,'field')
        foot('steel',0,sign*2.035,.18,.16,.368,.437,'spent')
        for y in (-1.24,0,1.24):
            foot('iron',sign*.229,y,.091,.335,.06,.147)
            foot('brass',sign*.226,y,.083,.167,.13,.17)
