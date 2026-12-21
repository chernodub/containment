"""The torn feeder chase on the east face of the shaft. Original MIT art."""

from importlib import import_module

from kit.shapes import rect, round_bar

# The kit loads individual files without a parent package, with maps on sys.path.
tendon = import_module('swarm-junction.parts.tissue').tendon


def build(k):
    def plate(x, y, bottom, width, length, height, finish):
        k.plate(rect(width, length, .018), height, at=(x, y, bottom),
                finish=finish, edge=.009, group='lining')

    # Two channel sections with unequal torn crowns. The feed bows out of
    # its upper shoe before the lower clamp pulls it back into the chase.
    for y, top in ((-12.65, -.49), (-13.96, -.86)):
        plate(33.27, y, -5.8, .25, .115, 5.8+top, 'dark')
        plate(33.14, y, -5.75, .079, .31, 5.75+top-.04, 'iron')
        plate(33.24, y, top-.29, .33, .36, .144, 'steel')
    for z in (-.91, -3.58):
        plate(33.31, -13.27, z, .167, 1.49, .212, 'slate')
        plate(33.12, -13.32, z-.034, .301, .39, .262, 'ochre')
    k.sweep(round_bar(.104, n=10), [
        (33.14,-13.32,-.78), (33.14,-13.32,-1.19),
        (32.76,-13.09,-1.95), (32.79,-13.16,-2.61),
        (33.14,-13.32,-3.39), (33.14,-13.32,-4.18),
        (33.29,-13.62,-6.76)], bend=.17, finish='rubber', group='lining')

    def cord(finish, *nodes):
        glow = finish == 'sap'
        tendon(k, nodes, finish, group='outer-vein' if glow else 'lining',
               sides=7 if glow else 10)

    # A sag beneath the sheared joists fattens at the first steel shoe.
    cord('berry', (30.4,-12.43,-1.88,.105), (30.84,-12.16,-2.14,.20),
         (31.46,-11.65,-1.89,.28), (32.13,-11.47,-1.54,.21),
         (32.65,-11.97,-1.23,.29), (32.94,-12.52,-.96,.32),
         (32.88,-12.89,-1.42,.235), (32.56,-12.83,-2.26,.17),
         (32.74,-12.48,-3.36,.13), (33.17,-12.61,-5.24,.047))
    cord('cast', (31.42,-11.74,-1.84,.086), (31.94,-11.91,-1.48,.126),
         (32.49,-12.28,-1.21,.084), (32.88,-12.53,-.94,.04))
    cord('resin', (32.11,-11.53,-1.48,.106), (32.45,-11.74,-1.16,.145),
         (32.71,-12.08,-1.02,.079), (32.91,-12.45,-1.04,.048))
    cord('berry', (32.94,-12.55,-.91,.146), (32.72,-13.03,-1.13,.19),
         (32.74,-13.57,-1.37,.132), (33.02,-13.97,-1.21,.214),
         (33.14,-14.21,-1.87,.15), (32.69,-14.76,-3.15,.049))
    cord('resin', (32.58,-12.83,-2.24,.12), (32.53,-13.24,-1.84,.095),
         (32.69,-13.59,-1.36,.058))
    cord('cast', (32.98,-13.91,-1.24,.108), (32.8,-14.06,-1.68,.083),
         (32.94,-14.44,-2.44,.036))
    # Short exposed windows narrow as the strand turns away into darkness.
    cord('sap', (32.56,-12.08,-1.26,.025), (32.54,-12.36,-1.01,.058),
         (32.62,-12.63,-.96,.066), (32.72,-12.92,-1.31,.031))
    cord('sap', (32.61,-12.86,-2.08,.031), (32.43,-12.82,-2.4,.046),
         (32.52,-12.68,-2.89,.028), (32.71,-12.53,-3.21,.012))

    # The lower web is tucked under the curb, with a split duct hanging
    # inside it. The steel and tendons are visual lining, never a bridge.
    for i, x in enumerate((30.53,31.17,31.88,32.4)):
        z=-1.24-.49*i
        cord('berry',(x-.15,-10.51,-.14,.073),(x,-10.93,-.33,.16),
             (x+.14,-11.39,-.93,.19),(x+.07,-11.87,z,.14),
             (x-.18,-11.94,z-1.11,.064),(x-.29,-11.75,z-2.37,.026))
        if i!=1:
            cord('sap',(x-.01,-10.96,-.24,.018),(x+.18,-11.21,-.51,.053),
                 (x+.27,-11.5,-.88,.059),(x+.14,-11.96,z,.045),
                 (x-.085,-12.04,z-.88,.019))
        cord('resin',(x-.12,-10.76,-.28,.031),(x-.16,-11.16,-.54,.065),
             (x+.21,-11.5,-.82,.095),(x+.46,-11.43,-1.16,.037))
    cord('pith',(30.05,-13.68,-.38,.22),(30.61,-12.59,-1.35,.27),
         (31.22,-12.1,-1.59,.195),(31.85,-11.74,-1.86,.159),
         (32.35,-11.73,-1.43,.17),(32.94,-12.28,-.85,.09))
    cord('sap',(30.27,-13.73,-.44,.024),(30.54,-13.23,-.81,.061),
         (30.82,-12.69,-1.31,.048),(31.49,-12.15,-1.68,.016))
    for z, w, finish in ((-.23,.16,'slate'),(-.11,.058,'iron')):
        plate(31.03, -10.835, z, 1.86, .186, w, finish)
    for x in (30.53,31.24,31.83):
        plate(x,-10.97,-.44,.13,.166,.36,'steel')
        k.drum(.067,.119,n=6,at=(x,-11.069,-.186),turn=(90,0,0),finish='brass',group='lining')
    k.sweep(rect(.32,.23,0),[(30.22,-10.46,-.68),(30.69,-11.15,-.72),
            (30.59,-11.62,-1.06),(30.54,-11.84,-1.56)],finish='teal',group='lining')
    for s in (-1,1):
        cord('cast',(30.53+s*.09,-11.74,-1.34,.056),(30.47+s*.16,-11.84,-1.6,.062),
             (30.46+s*.14,-11.83,-2.16,.036),(30.37+s*.24,-11.46,-2.57,.013))
