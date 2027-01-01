# Decisions

Newest first.

- **2027-01-01. Encounter danger grows 21% a stop, not 12%.** At 12%, the simulator won every encounter with one guard, so guards were a one-time purchase. Now they need upgrades or a second guard.
- **2027-01-01. Library base raised from 100 to 135.** With finds in play it had dropped under 3% of income.
- **2027-01-01. A tie for the Lantern Moths goes to the car nearest the engine,** not a random one. The card promises the result in advance, so there can be no hidden dice.
- **2027-01-01. The random seed lives in the save.** Every result can be reproduced, and reloading can't reroll a find.
- **2027-01-01. The first find is always the Window Boxes,** and a first passenger boards by itself if a seat is free. New players see what finds are for.
- **2027-01-01. Painted cars keep a thin line in their type's color.** Paint is free to clash, and the puzzle stays readable.
- **2027-01-01. The view rises while route cards are open.** Otherwise the cards covered the cars that encounters target.
- **2027-01-01. Two volume sliders: music, and train with effects.** `npm run listen` renders all sound offline and reports loudness, since it can't be heard here.
- **2026-12-31. Scenery is painted on the processor, not the graphics card** (`willReadFrequently` in `paint.ts`). Without a real graphics card, painting the strokes took 7 seconds instead of 1. GitHub's test machines caught it. `?quality=low` also paints fewer pixels and skips mist and grain.
- **2026-12-31. The landscape is painted in code, once, at load.** Hundreds of brush strokes per layer go onto off-screen pictures that then slide past. Rich texture, almost no cost per frame.
- **2026-12-31. The cars get soft washes of paint, not brush strokes.** Strokes on the shells looked like wood grain and lost the sleek look.
- **2026-12-31. The reflection is the real train drawn a second time, at a third of the size.** It always matches the train, and the stretching softens it. Off in `?quality=low`.
- **2026-12-31. Flattened car earnings (Observatory 45,000 to 2,300, and the others in step).** The review found one car earned 74% of the income, so arranging the rest didn't matter. Now 6–7 types each earn 3% or more, with layout worth 1.68×. The simulator checks this.
- **2026-12-31. Region toll cut from 1B to 100M** to match the new earnings.
- **2026-12-31. The first two trips last 1 and 2 minutes.** Until the Greenhouse arrives, order has no effect at all. The first neighbor bonus now comes at about 3 minutes instead of 5.
- **2026-12-31. The best drop slot is not highlighted.** Every slot shows its number, but picking is left to the player.
- **2026-12-31. A long train uses the right side of the window until the car panel opens.** Edge buttons say how many cars are out of view.
- **2026-12-31. Car color shows the car's type, and the roofline shows which car it is.** Came with Connor's sleeker art direction. It also makes neighbor rules readable at a glance. Milestone 2 paints must keep the type visible.
- **2026-12-31. One typeface, Figtree, for everything.** The storybook serif clashed with the sleek direction.
- **2026-12-31. The engine faces right and the train grows to the left.** The car panel opens over empty track ahead of the engine instead of covering cars.
- **2026-12-31. Each car on screen is a real, invisible button over the drawing.** Clicking, dragging, keyboard use, screen readers, and tests all share it.
- **2026-12-31. `?quality=low` draws fewer pixels.** For slow computers and for browser tests, where graphics are drawn in software.
- **2026-12-31. If the game is open in two windows, the older one pauses.** Otherwise each would overwrite the other's save.
- **2026-12-31. `npm run check` runs its four parts in parallel.** Same checks, less waiting.
- **2026-12-31. The deploy is followed by the browser tests running against the live site.** Proves the deployed build works, not only the local one.
- **2026-12-31. Figtree comes from npm under the SIL Open Font License.** Its digits have even widths, so coin counts don't jiggle.
- **2026-12-31. A plain Gentle trip is already in milestone 1, started with one button.** Cars unlock by stops, so without trips nobody could reach the puzzle. No route cards, encounters, or finds yet.
- **2026-12-31. On a full train, dropping a stored or new car on another car swaps them.** The old car goes to storage. Otherwise trying a stored car takes two moves.
- **2026-12-31. Undo keeps later purchases.** Cars bought after the undone move stay on the train while there's room, then go to storage.
- **2026-12-31. The first trip is offered at two cars or two minutes,** whichever comes first.
- **2026-12-31. Simulator stand-ins until milestone 2.** The decorator pays 25% of each car's price for paint but gets no charm. The hunter only spends at stops, because Wild routes don't exist yet.
