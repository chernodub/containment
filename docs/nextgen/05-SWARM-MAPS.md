# Fighting through the ship

The first choice in a swarm is where to turn. A useful corner lets the marine break a line of fire, but it can also hide the second group of runners. In a long lane, a clear view of one hatch should give the player time to decide whether to hold it or move before the other one opens.

## Reading a fight

Three ideas informed the layouts.

- The [Level Design Book on flow](https://book.leveldesignbook.com/process/layout/flow) describes how shape and sightlines influence a route. In Freight Hold the crane street offers a long shot. A crosswise load interrupts the return, with a way past its tow head and a second route through the open freight.
- Valve’s [Stylized Darkness](https://www.l4d.com/blog/post.php?id=2129) uses light to direct attention in a crowded scene. Here the low light comes from the working side of a machine. In the shaft, a strip of inspection lights reveals how far the lift travels below the walking surface.
- Riot’s [Clarity in League](https://www.leagueoflegends.com/en-us/news/dev/clarity-in-league/) discusses the visual priority of gameplay information. The floor keeps a quiet centre. A pressure plume marks the source of a wave, while the existing combat warning marks where the threat arrives.

A hatch has two locations. The opening is part of the model. The landing is where the encounter places arrivals, normally 56 game units in front of the opening. The warning reads pending arrivals from the simulation. Moving a light or turning down motion can never change a hit.

The circle below marks the same danger on both sides. A wall in Residential Gallery used to cut it in two, leaving a second arc outside the ship. The floor plan now tells the renderer exactly where the deck stops. In Service Shaft Landing, look down the well as the wave reaches the edge.

![Warning at a wall and a lift shaft, without the deck outline at left and with it at right](figures/expedition-warnings.webp)

*The gallery uses the positions and radii recorded during a Meridian run. The shaft uses a staged warning of the same size. Both views keep the same attack timing.*

Watch the shadows as the marine passes a machine. In the Atrium, light passes between branches and breaks across the path. In the hold, a high sodium lamp throws the shape of the tow head onto the turning lane. The models carry these shadows so the same cues survive on Low.

At an open lock, the next room colours the threshold. In Awakening Bay, cold blue from the passenger vault cuts into the amber recovery hall. At the last pressure door the light comes from two hot conductors beneath the inspection covers. The gap between the moving leaves sets the width of the light, including while the marine cranks the lift by hand.

![The doors in Awakening Bay and Manual Control, closed at left and open at right](figures/expedition-doors.webp)

*The doors are staged with the wave paused. Above, the blue light picks out the treads into the vault. Below, the two rails lead into the overload floor.*

## The twenty story rooms

The [map plan](../../src/game/maps/contract.ts) names pairs of hatches in wave order. The third value in each pair is how many crawlers enter before the group switches sides. The [director](../../src/game/waves/EncounterDirector.ts) resolves named entries against the open breaches. If one is closed, the original seeded split takes over for that wave. At Service Shaft Landing, the two side galleries take priority to avoid a long detour around the lift. The strip beneath each gallery vents pressure opposite the actual landing. If all three positions on the rail are blocked, the group can enter at its assigned hatch. The opening, scripted packs, counts, timing and encounter rewards keep their own rules. Awakening Bay retains its tutorial.

| Map | Decision | What to look for |
|---|---|---|
| Awakening Bay | Pass the litter on the hall side or cut back towards the recovery door. | An empty stretcher with an oxygen mask already coupled to its bottles. |
| Passenger Vault | Use the winch to break the view from the south landing or stay in the long aisle. | A clamp stripped from the passenger installation. |
| Residential Gallery | Pass the stopped lift on the baggage side or swing into the open concourse. | A toy glider resting on a child’s suitcase. |
| Communal Atrium | Keep a shot across the canal or duck behind the filter. | One basket is open. Follow its branch down to the graft in the water. |
| Crew Checkpoint | Get behind the barricade or meet the returning wave at the light stand. | A portable floodlight turned towards the blind side. |
| Armory | Draw the charge across the issue court and turn at the feed. | The cartridge belt has jammed at the indexing wheel. |
| Freight Hold | Thread the open load or pass the tow head at the end of the crane street. | A load stuck across the rails. |
| Breached Loading Bay | Circle the torn mooring or turn early behind the tender. | The broken hawser and its parted strands. |
| Relay Racks | Double back at the cable reel or fire across the well. | A loose figure of eight at the end of the rack. |
| Transmission Chamber | Change shoulders around the receiver when the keel approach fills. | A needle on the matching unit follows the dish into the green sector. |
| Diagnostic Gallery | Break the long view at the radiograph or watch the flank through the cell. | A folded imaging head with its shutters half closed beside the pressure cell. |
| Safety Interlock Station | Hold between doors or pass the latch on the west return. | A brass wheel advances one tooth per second spent holding the west post. |
| Coolant Plant | Pass the pump early or let the return valve cut off the shooter’s angle. | Ripples at the submerged intake. |
| Service Shaft Landing | Cross in front of the car or turn behind the brake. | A pair of counterweights, with different lengths of cable under the inspection lamps. |
| Infested Workshop | Lose the pack behind the cooling rack and return by the stock table. | A copy still in its mould and a failed casting between the teeth below. |
| Swarm Junction | Cut through the tram apron, then hold the gap between the door and the east rib. | Uprooted doors and a tendon using the seat rail as an anchor. |
| Shielding Gate | Take the open throat or fire back past the regulator. | The coil pair and its outboard isolator. |
| Containment Annulus | Trade fire over the well or slip behind the induction shoe. | A contact assembly over the grate. |
| Manual Control Chamber | Turn close around the desk or take the wide route behind the isolator. | Two tape reels at different speeds and a phone off its hook. |
| Overload Floor | Commit to the short crossing or use the feed arm on the longer return. | A hot busbar connecting the drive. |

![Freight Hold above Coolant Plant, with the original layouts at left and revised layouts at right](figures/expedition-cover.webp)

*The camera stays put across each row. Above, the tow head leaves a wider path on the right of the load and closes part of the gap on its left. Below, the return valve gives the marine cover from shots across the basin.*

At Swarm Junction the hold is centred 91 game units in front of the exit, halfway from the shutter to the broken rib. The marine can still reach the door while defending. A thin band of light follows the walkable perimeter. The inner arc fills along that visible stretch to show time held. The reflection nearest the marine fades as they approach the centre.

The [map workshop](../../tools/assets/maps/README.md) describes the coordinate system and how to rebuild a solid with its contact shadow. For a route change, inspect the entrance, both sides of the new corner and the return to the exit. Look again during a full wave. The [map standard](03-MAPS.md) covers circulation, sightlines and the matched bot comparison.
