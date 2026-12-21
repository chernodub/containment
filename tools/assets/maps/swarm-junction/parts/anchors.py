"""Overturned seat pans and torn rail anchors at the two low grips."""

from importlib import import_module

from kit.shapes import rect, round_bar

web = import_module('swarm-junction.parts.tissue').web


def bench(k, width, count):
    # Knee-height commuter bench, no tall back to hide the north lane.
    k.plate(rect(width,.73,.079),.165,at=(0,0,.071),finish='deep')
    k.plate(rect(width-.06,.58,.033),.104,at=(0,0,.197),finish='iron')
    pitch=width/count
    for i in range(count):
        x=(i+.5)*pitch-width/2
        k.plate(rect(pitch-.052,.62,.094),.143,at=(x,0,.267),finish='sea')
        k.plate(rect(pitch-.13,.516,.097),.073,at=(x,-.013,.366),finish='teal')
        k.plate(rect(pitch-.156,.117,.034),.163,at=(x,.236,.34),turn=(-14,0,0),finish='jacket')
        for side in (-1,1):
            k.plate(rect(.08,.31,.023),.082,at=(x+.18*side,-.036,.376),finish='grip')
    # One missing place. The track is open to the fracture on the right.
    for y in (-.226,.226):
        k.sweep(round_bar(.054,n=8),[(width/2-.16,y,.189),(width/2+.299,y,.189),
                (width/2+.55,y-.091,.32)],finish='steel')
        k.drum(.093,.074,n=8,at=(width/2+.22,y,.255),finish='dark')


def holdfast(k):
    with k.placed(at=(410/32,-694/32,0)):
        with k.placed(at=(-.91,.73,0)):
            bench(k,2.77,4)
        for i in range(3):
            x=.23+i*.51
            web(k,[(x-.53,.98,.327,.055),(x-.29,.68,.481,.146),
                   (x,.21,.369,.217),(x+.23,-.51,.5,.21),(x+.61,-.95,.104,.049)],
                'berry',depth=.63)
            web(k,[(x-.63,.92,.38,.032),(x-.38,.69,.512,.083),(x-.11,.27,.54,.093),
                   (x+.23,-.48,.61,.094),(x+.4,-.79,.488,.052)],'resin',depth=.68)
            web(k,[(x-.09,.25,.521,.063),(x-.32,.13,.442,.07),
                   (x-.75,-.24,.458,.031)],'cast',depth=.74)
        web(k,[(1.17,1.08,-.059,.09),(.77,.77,.24,.211),(.19,.62,.47,.16),
               (-.36,.71,.521,.164),(-.78,.87,.41,.071),(-1.32,.56,.395,.034)],
            'pith',depth=.68)


def rent(k):
    with k.placed(at=(908/32,-400/32,0)):
        with k.placed(at=(-.61,1.275,0)):
            bench(k,2.11,3)
        # Exposed wall of the seat rail. Three fasteners have pulled the
        # channel out of square, including a tongue of the inner liner.
        for x,y,a in ((-1.474,-.24,-3),(-1.33,-1.147,26),(.784,1.16,-21)):
            with k.placed(at=(x,y,.42),turn=a):
                k.plate(rect(.409,.542,.055),.127,at=(0,0,-.071),finish='dark')
                k.plate(rect(.364,.483,.04),.084,at=(.034,0,.022),finish='iron')
                k.drum(.134,.071,n=12,at=(0,0,.114),finish='pad')
                k.drum(.087,.132,n=6,at=(.021,.027,.136),finish='brass')
        web(k,[(1.69,1.32,.043,.12),(1.39,1.12,.28,.37),(.82,.83,.31,.39),
               (.17,.97,.431,.28),(-.41,1.24,.465,.186),(-.96,1.39,.404,.051)],
            'berry',depth=.73)
        web(k,[(1.63,.98,-.026,.111),(1.48,.72,.24,.255),(.82,.52,.414,.324),
               (.03,.58,.52,.228),(-.49,.62,.446,.113),(-1.03,1.039,.398,.024)],
            'pith',depth=.66)
        for i,x in enumerate((-.57,-.19,.25,.78,1.19)):
            y=1.44-i*.055
            web(k,[(x-.4,y,.347,.037),(x-.28,y-.24,.522,.092),(x,y-.45,.621,.13),
                   (x+.176,.48,.60,.115),(x+.42,.16,.509,.043)],'resin',depth=.67)
            if i%2==0:
                web(k,[(x-.21,y-.25,.522,.057),(x-.046,y-.17,.541,.067),
                       (x+.24,y+.036,.347,.029)],'cast')
        web(k,[(-1.47,-.28,.558,.043),(-1.31,-.34,.527,.133),(-.73,-.44,.494,.224),
               (.02,-.58,.44,.302),(.79,-1.06,.361,.263),(.85,-1.48,.221,.214)],
            'berry',depth=.66)
        for i,(x,y) in enumerate(((-1.03,-.74),(-.62,-.80),(-.12,-.87),
                                 (.27,-1.06),(.56,-1.37))):
            web(k,[(x-.26,y-.41,.382,.044),(x-.12,y-.23,.56,.104),
                   (x+.05,y,.671-i*.024,.113),(x+.23,y+.31,.547,.093),
                   (x+.48,y+.53,.382,.038)],'resin',depth=.62)
            web(k,[(x-.25,y-.37,.385,.032),(x-.29,y-.164,.498,.051),
                   (x+.02,y,.65-i*.024,.06)],'cast',depth=.64)
        # Two fleshy sockets tied down through intact threaded studs.
        web(k,[(-1.51,-1.24,.524,.028),(-1.21,-1.31,.611,.094),
               (-.73,-1.36,.548,.181),(-.024,-1.49,.362,.207),
               (.51,-1.515,.212,.126)],'pith',depth=.63)
        web(k,[(-1.50,-.25,.573,.035),(-1.08,-.091,.617,.048),
               (-.29,.21,.61,.082),(.39,.293,.578,.066),(1.23,.09,.401,.036)],
            'cast',depth=.76)


def pulled_stock(k):
    # The torn skin exposes substrate, transverse channels and two
    # snapped-off tie bars. Membranes lie flat between the remaining screws.
    def shard(finish, top, *points):
        k.plate([(x/32,-y/32) for x,y in points], top+.052,
                at=(0,0,-.052),finish=finish,group='lining',edge=.003,r=0)
    def fibre(finish,*points):
        web(k,[(x/32,-y/32,-.002,r/32) for x,y,r in points],finish,'lining',depth=.11)
    shard('teal',-.007,(765,356),(809,346),(854,357),(850,403),(816,396),(779,375))
    for x,y,h in ((793,351,26),(808,348,43),(831,346,56),(851,351,61)):
        shard('iron',.008,(x,y),(x+4,y+1),(x+2,y+h),(x-2,y+h-1))
    shard('jacket',.015,(760,359),(793,367),(803,378),(780,372),(773,376))
    shard('slate',.015,(821,400),(804,407),(838,403),(849,395),(832,394))
    shard('steel',.008,(877,532),(868,539),(855,526),(838,521),(865,524))
    shard('iron',.006,(834,486),(844,507),(872,519),(863,507))
    shard('teal',-.006,(841,479),(873,483),(870,519),(858,527),(844,511))
    shard('steel',.015,(845,468),(876,472),(875,477),(843,475))
    shard('teal',.011,(835,485),(845,478),(855,483),(849,498),(849,491),(838,496))
    for x,y in ((796,358),(815,383),(843,395),(852,501),(867,531)):
        k.drum(.104,.045,n=10,at=(x/32,-y/32,-.014),finish='dark',group='lining')
        k.drum(.061,.047,n=6,at=(x/32,-y/32,-.004),finish='brass',group='lining')
    fibre('berry',(796,358,1),(818,362,3),(834,379,6),(855,382,5))
    fibre('resin',(815,383,1),(826,372,2),(837,372,3),(854,380,2))
    fibre('pith',(808,350,1),(830,358,2),(842,357,3),(857,351,1))
    fibre('berry',(842,482,1),(857,493,4),(862,511,3),(881,518,1))
    fibre('resin',(853,498,1),(853,514,2),(868,529,1))


def build(k):
    holdfast(k)
    rent(k)
    pulled_stock(k)
