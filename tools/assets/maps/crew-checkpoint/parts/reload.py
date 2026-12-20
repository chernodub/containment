"""A dropped inspection flood and the reload it caught in its beam."""

from kit.shapes import along, box_tube, rect, round_bar


def build(kit):
    def pad(x, y, z, w, d, h, finish, bevel=.009, turn=0):
        kit.plate(rect(w, d), h, edge=bevel, at=(x, y, z), turn=turn,
                  finish=finish, wear=.55)

    def rod(a, b, radius, finish):
        kit.sweep(round_bar(radius, n=10), [a, b], finish=finish)

    with kit.placed(at=(788/32, -533/32, 0)):
        for x, y in ((.075, .49), (.043, .02), (.094, -.52)):
            foot = (x, y, .031)
            rod(foot, (.54, 0, .145), .033, 'slate')
            rod(foot, (x+.055, y*.87, .044), .046, 'rubber')
            rod((x+.05, y*.89, .042), (x+.09, y*.79, .054), .041, 'ochre')
        rod((.46, 0, .14), (.79, 0, .195), .062, 'gunmetal')
        rod((.71, 0, .181), (1.04, 0, .26), .038, 'steel')
        rod((.72, 0, .183), (.80, 0, .202), .075, 'ochre')
        kit.drum(.103, .19, at=(.52, 0, .14), finish='ochre')
        kit.drum(.056, .05, at=(.52, 0, .245), finish='dark', n=6)

        kit.sweep(round_bar(.032), [(1.26, -.305, .26), (1, -.305, .26),
                                    (1, .305, .26), (1.26, .305, .26)],
                  bend=.07, finish='ochre')
        rod((1.24, -.36, .26), (1.24, .36, .26), .058, 'dark')
        for side in (-1, 1):
            rod((1.24, side*.33, .26), (1.24, side*.38, .26), .036, 'steel')

        # Local Z is the optical axis. The wide lip rests on its lower edge.
        with kit.placed(matrix=along((1.24, 0, .245), (2.24, 0, .135))):
            pad(0, 0, -.155, .52, .35, .22, 'gunmetal', .04)
            for x in (-.15, -.05, .05, .15):
                pad(x, 0, -.184, .045, .38, .16, 'dark')
            pad(0, 0, .018, .57, .41, .105, 'ochre', .023)
            kit.plate(rect(.63, .49, .055), .072, holes=[rect(.51, .36, .035)],
                      edge=.009, at=(0, 0, .056), finish='hull', wear=.8)
            kit.plate(rect(.58, .465, .045), .122, edge=.013, at=(0, 0, .087),
                      finish='halogen', group='fallen-lens')

    # Butt and handguard down. Keep the muzzle clear above the tin in
    # plan, with light between the withdrawn magazine and the empty well.
    with kit.placed(at=(862/32, -521/32, 0), turn=14):
        # Skeleton stock, butt pad and receiver.
        kit.plate([(-.69, -.17), (-.58, -.17), (-.32, .012), (-.21, .012),
                   (-.21, .104), (-.69, .104)], .115,
                  holes=[[(-.62, -.08), (-.41, .045), (-.62, .045)]],
                  edge=.012, at=(0, 0, .002), finish='slate', wear=.7)
        pad(-.69, -.035, -.012, .075, .32, .143, 'rubber')
        pad(-.06, .018, -.012, .49, .222, .166, 'hull', .024)
        pad(-.064, .058, .123, .415, .113, .056, 'pearl')
        pad(.02, .055, .16, .158, .049, .039, 'dark')
        pad(-.233, -.183, .012, .105, .28, .106, 'rubber', turn=-23)
        kit.sweep(round_bar(.016), [(-.195, -.065, .065), (-.155, -.182, .065),
                                    (-.034, -.182, .065), (.002, -.065, .065)],
                  bend=.028, finish='steel')
        pad(-.103, -.108, .036, .032, .086, .058, 'dark', turn=-17)
        pad(.078, -.11, .006, .185, .115, .139, 'gunmetal')
        pad(.078, -.159, .023, .133, .052, .123, 'rubber')
        rod((.12, .04, .072), (.735, .04, .072), .039, 'steel')
        rod((.63, .04, .072), (.785, .04, .072), .062, 'hull')
        pad(.324, .038, -.012, .34, .163, .15, 'gunmetal', .021)
        for x in (.234, .301, .368, .435):
            pad(x, .054, .121, .033, .084, .037, 'rubber')
        pad(.46, .04, .001, .045, .215, .118, 'dark')
        pad(-.046, .146, .027, .18, .076, .096, 'steel')
        rod((-.185, .203, .08), (.103, .203, .08), .052, 'rubber')
        rod((.025, .203, .08), (.118, .203, .08), .076, 'dark')

    with kit.placed(at=(855/32, -543/32, 0), turn=65):
        pad(0, -.048, -.012, .162, .363, .118, 'slate')
        for x in (-.039, .039):
            pad(x, -.065, .072, .023, .202, .059, 'dark', .004)
        pad(0, -.22, -.006, .184, .067, .144, 'ochre')
        pad(0, .138, .002, .137, .055, .125, 'gunmetal')
        rod((-.084,.156,.085),(.074,.156,.085),.027,'brass')

    with kit.placed(at=(895/32, -532/32, 0), turn=-77):
        kit.plate(rect(.653, .464, .035), .21, edge=.012,
                  recesses=[(rect(.586, .396), .167, .008)],
                  at=(0, 0, -.014), finish='canvas', wear=.93)
        for i in range(9):
            x = -.241 + i*.061
            rod((x, -.181, .155), (x, .087, .155), .028, 'brass')
            rod((x, .064, .155), (x, .158, .155), .019, 'steel')
            pad(x, 0, .019, .049, .32, .114, 'dark')
        rod((-.29, .226, .171), (.29, .226, .171), .036, 'steel')
        with kit.placed(at=(0, .207, .171), turn=(-36, 0, 0)):
            pad(0, .143, -.02, .626, .37, .055, 'canvas')
            pad(0, .159, .018, .527, .267, .036, 'dark')
            for x in (-.148, .148):
                pad(x, .157, .04, .053, .235, .031, 'steel')
        pad(.167, -.233, .071, .108, .056, .127, 'steel')

    # Loose strip from the tin. The carbine still needs a magazine.
    chain = [(889,533,.199,108),(887,534,.123,125),(885.4,535.5,.049,132),
             (883.5,536.9,.038,147),(881.4,537.7,.039,169),(879.1,538,.039,181),
             (876.8,537.8,.04,188),(874.6,537.3,.04,198),(872.5,536.4,.039,208)]
    for x,y,z,a in chain:
        with kit.placed(at=(x/32,-y/32,z),turn=-a):
            rod((0,-.116,0), (0,.056,0), .032, 'brass')
            rod((0,.039,0), (0,.115,0), .019, 'steel')
            pad(0,-.021,-.025,.086,.055,.061,'dark',.004)

    # Radio with a coiled ear protector thrown off the belt. The broad
    # webbing is crushed under the lamp's far foot.
    with kit.placed(at=(801/32,-518/32,0),turn=-24):
        pad(0,0,-.01,.421,.337,.139,'canvas',.036)
        pad(0,.044,.091,.433,.213,.066,'canvas',.023)
        for x in (-.126,.126):
            pad(x,0,.108,.073,.341,.061,'rubber')
            pad(x,-.063,.15,.091,.087,.036,'brass')
        pad(.055,.242,-.008,.239,.179,.146,'gunmetal')
        rod((.154,.274,.087),(.365,.484,.048),.018,'rubber')
        kit.sweep(box_tube(.083,.041),[(-.186,.066,.059),(-.32,.08,.019),
                 (-.412,-.035,.024),(-.35,-.181,.021),(-.06,-.278,.013),
                 (.27,-.238,.022),(.33,-.177,.066),(.16,-.098,.088)],
                 bend=.042,finish='canvas')
    with kit.placed(at=(899/32,-548/32,0),turn=39):
        kit.sweep(box_tube(.067,.058), [(-.139,-.04,.061),(-.198,.135,.064),
                  (-.132,.22,.038),(.096,.23,.033),(.195,.143,.05),(.166,-.044,.096)],
                  bend=.074, finish='gunmetal')
        for side in (-1,1):
            pad(side*.145,-.061,-.008,.14,.209,.118,'rubber',.032)
            pad(side*.145,-.063,.084,.144,.184,.073,'ochre',.02)
            pad(side*.145,-.064,.132,.066,.131,.044,'dark')
        rod((.135,-.087,.076),(-.026,-.211,.035),.02,'dark')

    for x, y, angle in ((837, 530, 32), (838, 541, -46), (842, 518, 73),
                        (843, 546, 12), (850, 514, -24), (880, 546, 51)):
        with kit.placed(at=(x/32, -y/32, .012), turn=angle):
            rod((-.055, 0, 0), (.054, 0, 0), .023, 'brass')
            rod((-.065, 0, 0), (-.041, 0, 0), .029, 'brass')
