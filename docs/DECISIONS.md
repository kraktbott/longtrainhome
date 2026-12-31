# Decisions

Newest first.

- **2026-12-31. `npm run check` runs its four parts in parallel.** Same checks, less waiting.
- **2026-12-31. The deploy is followed by the browser tests running against the live site.** Proves the deployed build works, not only the local one.
- **2026-12-31. Fonts are Fraunces (display) and Figtree (text), both SIL Open Font License, from npm.** Figtree has even-width digits, so coin counts don't jiggle.
- **2026-12-31. A plain Gentle trip is already in milestone 1, started with one button.** Cars unlock by stops, so without trips nobody could reach the puzzle. No route cards, encounters, or finds yet.
- **2026-12-31. On a full train, dropping a stored or new car on another car swaps them.** The old car goes to storage. Otherwise trying a stored car takes two moves.
- **2026-12-31. Undo keeps later purchases.** Cars bought after the undone move stay on the train while there's room, then go to storage.
- **2026-12-31. The first trip is offered at two cars or two minutes,** whichever comes first.
- **2026-12-31. Simulator stand-ins until milestone 2.** The decorator pays 25% of each car's price for paint but gets no charm. The hunter only spends at stops, because Wild routes don't exist yet.
