# Status

**Milestone 1: Is the layout fun?** Ready for Connor's playtest. See `docs/PLAYTEST.md`.

## Works
- All rules for milestone 1 in `src/core`, with versioned saves
- Painted landscape, soft shading and shadows, the train's reflection, and slow ambient motion
- Train scene, building, drag and drop with live previews, undo, storage, secret pairs, notebook
- Plain Gentle trips with one button, so cars can unlock (no route cards, encounters, or finds yet)
- Earnings while away, export and import, protection against two open windows
- Test tools at `?dev=1`, with a separate save
- Every merge to `main` deploys, then runs the browser tests on the live site

## Next
1. Connor's feedback from this playtest
2. Milestone 2: route cards, encounters, finds, charm and decorating, lighting, scenery, sound

## Known problems
- Before the Greenhouse, only two cars exist and their order doesn't matter (about the first 3 minutes).
- After the Observatory at stop 22, no new car arrives for the last 8 stops. The simulator's longest stretch without 1% growth is about 10 minutes, late in the region. Finds should fill this in milestone 2.
- Previews show the exact result for every slot, so rearranging may feel like picking the best number. Watch for this in feedback.
- Guard Cars do nothing until encounters exist. The shop says "Not needed yet."
- Playing in one sitting with random layouts and few slots takes about 170 minutes to finish the region.
- No sound yet.
- Real frame rate, and the cost of glass blur and the reflection, haven't been measured on a normal computer. Script time is about 2.6 ms per frame with 20 cars. `?quality=low` turns blur and the reflection off.
- Tested only in Chrome. Firefox and Safari are untested.

## Needs Connor
- The playtest, on his own computer
