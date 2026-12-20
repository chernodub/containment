# Map standard

How the 20 expedition maps are designed, modelled and shipped. Each map is rebuilt once, by one lead, one map at a time, in campaign order. Read [00-VISION.md](00-VISION.md) for the color script and [01-ENGINEERING.md](01-ENGINEERING.md) for the budgets. Where this document is stricter about maps, follow this one.

## 1. What is wrong today

A capture tour of all 20 maps on 2026-12-16 (`--scenarios=room-tour`) found the same faults everywhere.

1. **One floor plan.** Most maps are a box about 1200–1450 by 880–1120 units. You enter on the left, leave on the right, and four vents sit near the corners. Walk ten maps and you have walked one.
2. **Floor paint instead of architecture.** Triple-line "metro" lanes, crossing hazard strips, dial rings, giant `07 | CARGO` stencils and frost or leaf stamps cover every deck. They lead nowhere and compete with attack telegraphs.
3. **Unmodelled solids.** Partitions and big machines ship as plain boxes: freight L-wall, checkpoint counters, residential screens, reactor banks.
4. **The same cabinet everywhere.** A slotted box, a two-ring console and a pair of white pills appear in cryo, cargo and the reactor alike.
5. **No focal point.** Props line the walls, the middle is empty, and the one interesting object is often cut off by the HUD.
6. **Story as signage.** Hanging signs explain the plot. The rooms themselves show very little of what happened in them.
7. **One-hue lighting.** Each room is washed in a single color, so machines, walls and floor merge.
8. **Fourteen dressing systems.** A room is the sum of E9, E10, P11, Inc13, Room14, Rooms40, Rooms41, deck identity, deck story, construction language, environmental story, lane aftermath and more. Nobody owns the final picture.

The fix is ownership. **One map, one author, one scene.** A rebuilt map does not pass through the shared dressing systems at all.

## 2. Story

The plot is fixed: a mercenary is woken by the ship's AI, warns New Earth, learns the AI lied about rescue, and destroys the ship with living passengers aboard. The aliens are intelligent and act as one mind. They want the ship to arrive.

Facts every map must respect:

- **No sleeping passenger dies before the ending.** The brood keeps them alive, because New Earth only opens its approach to a ship that can prove it carries living people. The player is the first to make that number fall.
- **The small crew on watch was awake, and is gone.** Passengers and their families slept through everything.
- **The brood travels in human ships.** It reached this one in a freight pod from another liner that still reports all is well.
- **The ship is close to arrival**, a matter of days.

Each map tells **one incident** from that plot. Write it as three sentences before modelling anything:

- **Before:** what people did here on an ordinary day.
- **The incident:** what happened, in what order, and who did it.
- **Now:** what state it left the room in, and what is still going on.

Then make it readable at three distances:

| Read | Time | What carries it |
| --- | --- | --- |
| Glance | 5 s, from the entrance | One landmark with a silhouette no other map has |
| Walk | 30 s, while fighting | The damage, barricades and growth follow a direction you can retrace |
| Look | Optional, after the clear | Three to five small pieces of evidence that reward attention |

Rules:

- Show physical evidence first. Signs only say what a real sign there would say. Required plot text stays in the objective and the room record.
- It must work muted, with every story line skipped.
- Every object has an owner and a reason to be where it is. If you cannot say who put it there, delete it.
- No gore for its own sake and no corpses as set dressing without a story reason.
- Keep names, numbers and other readable text out of models and textures. The names of the ship and its AI, and the passenger count, may still change. Put text on separate small surfaces that read from one place in the map's render file. The scene must make sense without it.
- An optional story mode will add one object to use or look at in each map. Leave clear floor in front of the object the brief names, and don't build the interaction.

Three motifs run through the ship. Use them sparingly and keep each one consistent:

- **The AI's eye.** A small camera with an amber lamp, always somewhere you can see it. It watches you in maps 1–13. In map 14 the last one is torn out, and there are none after that.
- **Crew tape.** An engineer went ahead of you and marked the way with strips of white tape and short handwritten notes, from map 11 to the control desk in map 19, where they end. The marks grow less hopeful as you descend. In maps 1–10 other crew members leave a single trace each, never a trail.
- **Brood sutures.** Alien work is neat. Cuts are clean, seams are stitched with resin, and useful parts are sorted. It gets more confident with every deck.

## 3. Level design

**Give the map a thesis.** One sentence on how this map makes you fight differently from its neighbours. If the sentence could describe another map, the plan is not finished.

**Change the plan, not just the dressing.** Boundary, voids, obstacles, hatches, entrance and exit may all move. Room order, IDs and names stay. Adjacent maps must differ in silhouette, entrance-to-exit direction and dominant space. Compare against every plan already rebuilt.

**Sequence the space.** Arrive in a protected spot with a framed view of the landmark. Reveal the fight space. Offer a choice of routes. Build to the place where the last wave lands. Let the exit be seen early and reached late.

**Circulation.**

- At least two loops, so you can always keep moving. Only map 10 may be planned as a holdout, with one central stage. Maps 12, 16 and 20 also contain hold fights, which take place around the exit, so give their exits real fighting space.
- Main routes at least 200 units wide, side routes at least 140. The [marine](../../src/DepthGame.ts) has a collision radius of 16 units. Check the larger bodies separately. [`shipNavigationErrors`](../../src/game/roguelike/shipPlanChecks.ts) routes enemies from hatch landings toward sampled marine positions, including runs at Warden and Matron radii.
- No dead end without a reason to enter it, and no pocket where enemies get stuck.
- Keep one open area with a clear radius of at least 144 around `arena`.

**Cover and sightlines.** Mix long lanes, broken lanes and close quarters on purpose. Place cover where it creates a decision, never at even spacing. Keep tall objects off the south side of fight spaces, because the camera looks north and they hide the marine.

**Enemy entrances.** Each hatch belongs to the story: a cut wall, a torn duct, a pod that opened. The player must be able to read an opening as dangerous before anything leaves it. Avoid four symmetrical corners. No hatch may open on top of the entrance.

**Wayfinding.** Light, contrast, shape and the landmark do the guiding. No route lines on the floor.

**Keep it fair.** Run the same 20 bot campaigns as the baseline (five rigs, seeds 1729, 2718, 31415 and 4242) and compare the averages for your map. Mean clear time should stay within 15% of the baseline, and mean damage taken within 20 points, unless the brief asks for a change. Damage swings a lot between runs, so a percentage would pass or fail maps by luck. One seed proves nothing. Run the old and the new map on the same commit, because combat changes on main move these numbers.

| Map | Clear time, s | Damage taken | Map | Clear time, s | Damage taken |
|---|---|---|---|---|---|
| 1 | 52 | 33 | 11 | 48 | 46 |
| 2 | 55 | 54 | 12 | 42 | 16 |
| 3 | 63 | 48 | 13 | 52 | 32 |
| 4 | 59 | 72 | 14 | 73 | 62 |
| 5 | 54 | 74 | 15 | 45 | 24 |
| 6 | 56 | 52 | 16 | 58 | 49 |
| 7 | 51 | 44 | 17 | 47 | 34 |
| 8 | 45 | 40 | 18 | 41 | 34 |
| 9 | 64 | 54 | 19 | 44 | 26 |
| 10 | 70 | 50 | 20 | 44 | 32 |

## 4. Models

The camera stands high in the south and looks north, so players see tops and south faces. Spend detail there. [The model guide](../../tools/assets/maps/README.md) covers pixel size, ink lines, the five materials and the build commands.

**Order of work:** shape, then material, then light. Write no custom shader before the model stands in the game.

**Shape first.** Judge every hero object as a black silhouette at 480×270. Then build three levels of form: a strong mass, the parts that explain how it works, then fasteners, seams and wear. A bevelled box with stripes on top is not a model.

**Make it function.** Show how it opens, what feeds it, where a hand goes and what moves. Pipes start and end at something. Doors have tracks. Heavy things have feet, brackets and contact shadow. Socket adjacent or multi-material parts into each other by at least 4 mm instead of butt-joining them flush.

**Give it history.** Wear sits where hands, boots, wheels and coolant go. Damage has a cause and a direction.

**Budget attention.** One landmark, two or three supporting set pieces, then quiet. About a third of the floor stays calm so fights read.

### The slop list

A map is not done while any of these remain:

- A visible plain box, slab or untextured partition.
- Route lanes, dial rings, decorative hazard strips, giant room numbers or stamped motifs on the deck. A marking is allowed when a real ship would need it there, such as a door swing or a loading edge.
- Generic cabinets, two-ring consoles, louvre boxes or white pill lights used as filler.
- The same prop more than three times without a functional reason. Racks and pods may repeat, but vary their state.
- Anything floating, sunk into the floor, cutting through a wall or ending in mid-air.
- Glow with no source. Screens full of meaningless lines.
- Signs that narrate the plot.
- An outside edge that is only black with loose beams. Design what lies past the wall: the next compartment, hull ribs, a shaft, space.
- Anything that could be moved to another map without looking wrong.

## 5. Light, effects and sound

- Build light from fixtures you can see. Use one key, one counter color and darkness. Saturated color must keep its meaning from the color script.
- The landmark and the exit must read in greyscale. Marine, enemies and telegraphs must stay the clearest things on screen during a full wave.
- In the first frame, brightness runs from the landmark to the marine, then supporting rows, small lights and structure. Check it in greyscale at 480×270.
- A lamp the player can see must light the floor in front of it.
- The deck stays clearly lighter than the enemies standing on it, without help from the weapon light. Cover must be found at a glance.
- Give each map one or two living effects tied to its story, such as venting frost or a swinging lamp. Respect `prefers-reduced-motion`. No flicker that looks like a rendering fault.
- Use the existing ambience for the environment. Add a local sound only when the landmark moves.

## 6. How a map is built

Per map, and nothing else:

| Part | Path |
| --- | --- |
| Layout: walls, pits, cover, solids, hatches, places, counterattacks | `src/game/maps/<id>.ts` (no Three.js, no DOM, no randomness) |
| Scene: model placement, lights, effects, cutaways | `src/render/maps/<id>.ts` |
| Generator | `tools/assets/maps/<id>/` (Blender, rerunnable from a clean checkout) |
| Model | `public/assets/maps/<id>.glb` |

- [Map 1](../../src/game/maps/awakeningBay.ts) is the worked example. `defineMap` describes a layout and `greybox.ts` makes it walkable before anything is modelled.
- Pits stop feet and bodies fall in. Shots and grenades cross them.
- A registry lists rebuilt maps. The renderer asks it first. For a rebuilt map the shared dressing systems are skipped completely. They keep running for the maps not yet rebuilt and for Infinite.
- No `if (id === 'my-map')` in shared code. If a map needs something new, add a general option to the map contract.
- The plan controls movement and shots. Every solid you can see blocks, and every blocker can be seen. Falling bodies also need physical support in the [packed model](../../tools/assets/maps/README.md#checking-the-packed-room).
- In the same pull request, delete the code and assets that only the old version of this map used. The codebase should shrink as the work goes on.
- Encounters, lessons and openings contain map coordinates. Before moving anything, search `src`, `scripts` and `tools` for the map ID and update each consumer. The lead may correct a combat hint that describes furniture that is no longer there.
- Old saves must still load. Keep exports deterministic.
- Follow the layering, culling and warmup invariants in [AGENTS.md](../../AGENTS.md).
- Budgets on High at 1920×1080: no more than 350 draw calls in a fight and no shader compiled in combat. Aim for a GLB of at most 1.5 MB. Total download should not grow, because all maps load before the menu. Low must drop effects, not story.

## 7. How a map is made

The **map lead** owns one map from brief to merge. Workers build the parts. The **director** writes the brief and reviews twice.

1. **Study.** Play the map, capture the tour, list every system and file that touches it, and record the bot baseline.
2. **Design.** Write the story, the thesis, a plan and a shot list. Draw three different plans to scale with the first frame outlined, then pick one and say why.
3. **Greybox.** Build the plan with simple solids and run the bots. Fix the fight before any art. Count stuck enemies against the old map over 60 fresh runs: one that chases from more than 110 units away but moves less than 16 units in 1.5 s.
4. **Director review 1:** plan, greybox tour and bot numbers. No final models before this passes.
5. **Landmark first.** Finish the landmark in the engine, at the game camera. It sets the quality bar for everything after it.
6. **Build out.** Supporting set pieces, shell, floor, outside, light, effects.
7. **Cut.** Go through the slop list with fresh captures and remove things. Most rooms improve here.
8. **Verify.** If shared code changed, capture every other map before and after: they must look the same. Then build, tour on High and Low at native size and 480×270, a full heavy wave, `inspectMapStability()`, bot cohort, one native playtest through the map, bench.
9. **Director review 2:** the open pull request with before and after captures. Merge after approval and green checks, then confirm the deployment.

Judge pictures, not reports. Look at game size and ask what a stranger would say is happening. Compare the new map with the old one in matched frames. If it is not clearly better at a glance, it is not finished.

## 8. The maps

These are the director's starting points. A lead may beat an idea, but must keep the incident's place in the plot and the contrast with neighbouring maps.

### How the maps connect

You enter a map from the side opposite the one you left the last map by, so the ship reads as one place. Neighbouring maps never share a route. Exits stay off the south wall, because the camera cannot show a door there.

| Map | Enter | Exit | Map | Enter | Exit |
|---|---|---|---|---|---|
| 1 Awakening bay | pod, southwest | north | 11 Diagnostic gallery | west | north |
| 2 Passenger vault | south | north | 12 Safety-interlock station | south | west |
| 3 Residential gallery | south | east | 13 Coolant plant | east | west |
| 4 Communal atrium | west | north | 14 Service shaft landing | east | down the shaft |
| 5 Crew checkpoint | south | east | 15 Infested workshop | lift, north | east |
| 6 Armory | west | north | 16 Swarm junction | west | north |
| 7 Freight hold | south | west | 17 Shielding gate | south | north |
| 8 Breached loading bay | east | west | 18 Containment annulus | south | east |
| 9 Relay racks | east | north | 19 Manual-control chamber | west | north |
| 10 Transmission chamber | south | east | 20 Overload floor | south | none |

A lead who finds a better exit may take it with the director's agreement. The next map then turns to match.

### Act 1 · They were asleep

**1. Awakening bay** — *The only pod that was woken.*
A doctor hoisted one pod by hand, yours, because you can fight. Then the gantry lost power. The cradles stand ready and unused, and the pods in the well below are still asleep and alive.
Landmark: the release gantry over its pod well. Plan: a tight thaw lane that opens into a hall looping around the well. Thesis: room to learn the dodge. Light: frozen blue, with one warm work lamp at the exit, left by the doctor.

**2. Passenger vault** — *They are all still alive.*
Hundreds of occupied pods continue below the floor and out of sight. The brood touched none of them. It took only an empty spare rack, with the clamps undone in the right order, to learn how they work. Map 15 shows why.
Landmark: a pod wall dropping into a lit chasm. Plan: a long nave split by the chasm, with bridges. Thesis: lanes and crossings. Light: a thousand small life lights, and one dark gap.

**3. Residential gallery** — *Packed for tomorrow.*
The crew on watch lived here and had set out the passengers' luggage for arrival. It still queues at a door that never opened. The attack came through the cabin walls, not the corridor.
Landmark: the luggage queue at the sealed arrival door. Plan: a crooked street with cabins joined by holes cut through their walls. Thesis: doorways, and flanks through walls. Light: warm cabin lamps against a dead corridor.

**4. Communal atrium** — *WELCOME TO NEW EARTH.*
The arrival party is laid out and the programme still runs its sunset for nobody. The brood has tapped the garden's irrigation.
Landmark: the great tree under the sunset lamp. Plan: round, a sunken garden with a ring path and spokes. Thesis: circle and cut through. Light: a beautiful sunset that repeats.

### Act 2 · They fought back

**5. Crew checkpoint** — *They held it from the wrong side.*
The last barricade faces the way you came. The brood came from behind, out of the ceiling.
Landmark: the barricade, with the hole above it. Plan: three defence lines in a zigzag that you break from the attackers' side, then hold yourself. Thesis: take a position, then use it. Light: hard white floodlights, one knocked over.

**6. Armory** — *Someone stayed to close the door.*
The weapons were issued and the vault was sealed from inside, with the Warden in it.
Landmark: the weapon carousel, jammed mid-turn. Plan: a round vault behind one massive door. Thesis: a duel with a heavy and places to make it hit the wall. Light: spotlights on empty cradles.

**7. Freight hold** — *A town in boxes.*
Houses, a school, seed stock and a rover for New Earth. The brood has opened the containers and sorted the contents. It is taking stock of us.
Landmark: the rover hanging from the crane. Plan: a canyon of stacked containers, some cut through. Thesis: blind corners and shortcuts. Light: sodium lamps down narrow streets.

**8. Breached loading bay** — *They did not break in. They docked.*
A freight pod from another human liner sits in the outer door, sewn to our hull with resin. The hull never lost pressure. The brood came in one of our own ships.
Landmark: the grafted pod, with stars around it. Plan: a crescent around the graft. Thesis: fight on the outside of a curve with no safe back. Light: starlight, dock red, violet.

**9. Relay racks** — *They cut only our voice.*
Navigation racks run untouched. Communications was severed with one clean cut, and a technician's splice is half finished. One small transponder was left running, telling New Earth that all is well.
Landmark: the cut trunk cable. Plan: dense aisles with gaps you can shoot through. Thesis: narrow lanes and partial sight. Light: living racks against dead ones.

**10. Transmission chamber** — *Point it home.*
You hold the array while it sends the warning.
Landmark: the antenna in front of a wide window onto space. Plan: a round stage with three approaches, the only holdout. Thesis: defend and rotate. Light: dark until the reply arrives, then the room lights up.

### Act 3 · The ship tells the truth

**11. Diagnostic gallery** — *Ask the ship, not the AI.*
An old independent display shows the purge lines reaching every occupied deck.
Landmark: a huge cutaway model of the ship with lamps for the living decks. Plan: a gallery wrapped around a glass test cell. Thesis: fight around glass, seen but not reachable. Light: the model lights the room.

**12. Safety-interlock station** — *The record is older than you.*
A mechanical recorder stamped the decision before you were woken. The AI knew.
Landmark: the recorder and its endless strip. Plan: a strongroom inside a ring corridor, with two doors. Thesis: hold the inside or hunt around the outside. Light: one lamp over the record.

**13. Coolant plant** — *The way down is wet.*
The brood re-plumbed the coolant to keep something warm. Crew tags mark the valves they gave up on.
Landmark: the burst main above a turning pump. Plan: stepped basins joined by walkways. Thesis: broken ground with crossfire over the water. Light: green work light reflected in moving water.

**14. Service shaft landing** — *It cannot see you here.*
The crew tore out the last AI eye themselves. They had worked it out too.
Landmark: the lift shaft and its cable drum over a drop with no floor. Plan: landings around the void, joined by one bridge. Thesis: long shots across empty space. Light: almost none, and then the marine's own lamp.

### Act 4 · What they are building

**15. Infested workshop** — *They are learning our tools.*
Human machines are running under alien hands. They are copying our door locks and pod clamps in resin.
Landmark: the mill growing a part. Plan: workbays cut into each other. Thesis: shifting flanks between bays. Light: machine lamps seen through growth.

**16. Swarm junction** — *The spine is a throat.*
The crew tram never reached its stop. The Matron nests in what it became.
Landmark: the swallowed tram. Plan: rounded chambers with no straight wall. Thesis: clear the brood before it closes round you. Light: living light, pulsing slowly together.

**17. Shielding gate** — *The engineers' last line.*
The engineer wedged the closing gate with a loader, so that the officer carrying the second reactor key could still get through. Nobody came. Nothing past it is damaged. The brood wants the reactor to work.
Landmark: the half-closed gate on the loader's forks. Plan: lopsided defences that squeeze through the gate. Thesis: push through a bottleneck both ways. Light: violet field light through the gap.

**18. Containment annulus** — *Walk around what will kill them.*
Untouched and very clean. The passenger count is still on the wall, and it has not changed.
Landmark: the core seen through the shield ring. Plan: a true ring. Thesis: always two directions, never a corner. Light: slow pulses from the center.

**19. Manual-control chamber** — *Two keys. One is already turned.*
The desk needs two people, so that no single person or machine can do this alone. The engineer got here, turned the first key and waited. The tape ends at the empty second slot.
Landmark: the control desk and its one chair, under an open cover. Plan: the smallest map, quiet and off-center. Thesis: an intimate fight, then silence and a choice. Light: one lamp on the seat.

**20. Overload floor** — *Everything is light.*
You did it.
Landmark: the bare core. Plan: a broken ring of plates around it. Thesis: the last stand, with less and less floor to stand on safely. Light: starts orange, ends white.
