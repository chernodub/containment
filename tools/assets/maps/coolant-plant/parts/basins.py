"""Equipment below the three weir lips. All lining stays out of fall collision."""

from kit import surface
from kit.shapes import lathe, plate, rect, round_bar, sweep


def build(k):
    def p(x,y,z):
        return x/32,-y/32,z

    def panel(mat,x,y,z,w,d,h):
        return k.add(plate(rect(w,d,.022),h,edge=.012),mat,at=p(x,y,z),
                     group='lining',wear=.42)

    def collar(mat,x,y,z,r,length,turn=(90,0,0),bore=0):
        section = [(bore,0),(r-.034,0),(r,.03),(r,length-.028),(r-.022,length),(bore,length)]
        k.add(lathe(section,sides=16,r=0),mat,at=p(x,y,z),turn=turn,group='lining')

    # Silt marks the previous level. Rust fans out from the seams underneath
    # the light housings, the pressure taps and the mouths of the drains.
    for a,b,y,low in [(822,1098,256,-1.25),(752,944,742,-1.8),(394,558,452,-2.4)]:
        w=(b-a)/32
        sheet=panel('deep',(a+b)/2,y+.5,low-.18,w-.16,.19,-low-.03)
        surface.subdivide(sheet,.21)
        surface.tint(sheet,0x263336,lambda v,low=low: (low+.89-v[:,2])/.86,.93)
        surface.tint(sheet,0xB8AE77,lambda v,low=low:
                     1-abs(v[:,2]-low-.28-.11*surface.noise(v,4,43))/.17,.58)
        surface.streaks(sheet,[p(a+(b-a)*t,y+3.5,-.35) for t in (.11,.23,.26,.45,.74,.78,.92)],
                        length=-low*.92,width=.108,color=0x9D6036,amount=.89)
        for t in (.29,.7):
            panel('iron',a+(b-a)*t,y+3,low-.13,.094,.115,-low-.15)

    # West outfall: the outer baskets have open bell mouths. The centre
    # cassette is blanked off, its bail folded in while the isolator is shut.
    for x in (426,526):
        panel('hull',x,455,-1.81,1.33,.26,1.53)
        collar('iron',x,457,-1.15,.577,.21,bore=.37)
        collar('sea',x,460,-1.15,.456,.42,bore=.36)
        collar('brass',x,470,-1.15,.495,.102,bore=.39)
        for side in (-1,1):
            panel('slate',x+side*14,456,-2.61,.14,.19,1.62)
        # Rolled inner lip and black bore leave the thickness of the throat visible.
        collar('rubber',x,463,-1.15,.386,.267,bore=.339)
        collar('night',x,466,-1.15,.364,.105)
        shoe = panel('deep',x,457,-2.61,.91,.232,.973)
        surface.subdivide(shoe,.109)
        surface.tint(shoe,0xAC9A63,lambda v: 1-abs(v[:,2]+2.11)/.122,.87)
        surface.streaks(shoe,[p(x+dx,460.7,-1.676) for dx in (-7,-3,8)],
                        length=.73,width=.083,color=0x8B522C,amount=.93)
    panel('pad',476,455,-1.97,1.34,.23,1.69)
    gate=panel('sea',476,459,-1.79,1.16,.19,1.40)
    surface.subdivide(gate,.137)
    surface.tint(gate,0x573B2B,lambda v: surface.noise(v,4.3,19)**2,.94)
    collar('dark',476,461,-1.06,.31,.16)
    collar('iron',476,465,-1.06,.244,.09)
    collar('brass',476,467,-1.06,.14,.12)
    panel('jacket',476,471,-1.10,.53,.105,.109)
    for z in (-1.62,-.69):
        panel('iron',476,462,z,1.28,.17,.13)
    for x in (460,492):
        panel('brass',x,463,-1.80,.112,.148,1.42)
    panel('deep',476,460,-1.97,1.4,.4,.24)

    # Lower tank: pressure-equalised level glass between two elbows.
    panel('pad',837,745,-1.96,1.07,.23,1.66)
    panel('iron',836,749,-1.89,.52,.163,1.52)
    panel('night',836,752,-1.81,.32,.13,1.42)
    panel('cold',836,754,-1.91,.158,.104,1.28)
    panel('live',836,755,-1.89,.089,.092,.66)
    for i in range(6):
        panel('ivory',847,749,-.68-.164*i,.26 if i%2==0 else .155,.09,.052)
    path=[p(856,742,-.49),p(856,753,-.49),p(836,753,-.49),
          p(836,753,-1.92),p(836,739,-1.92)]
    k.add(sweep(round_bar(.081,n=8),path,bend=.134), 'brass',group='lining')
    collar('steel',856,744,-.49,.163,.16)
    for z in (-.74,-1.64):
        collar('brass',836,754,z,.147,.165,turn=(0,0,0))
    for x in (782,914):
        collar('iron',x,744,-.86,.241,.15,bore=.148)
        collar('night',x,743,-.86,.155,.09)

    # Inlet weir. A broad comb keeps debris away from the paired risers.
    panel('pad',997,259,-1.5,3.8,.22,1.22)
    for i in range(13):
        panel('slate',949+i*8,264,-1.4,.126,.19,1.02)
    panel('sea',997,264,-.54,3.86,.27,.198)
    for x in (967,994):
        collar('deep',x,387,-1.44,.37,.45,turn=(0,0,0))
        collar('brass',x,387,-1.08,.41,.122,turn=(0,0,0))
