# Status

**Milestone 3: Version one.** Ready for Connor's playtest. Milestones 1 and 2, and the phone version, are approved.

## Works
- Everything from milestones 1 and 2, on computers and phones
- The Lantern Coast gate at stop 30 with 100M coins. The toll isn't charged until region 2 exists
- Notebook pages: Notes, Journey (road to the gate, records, postcards), and 24 stamps
- Postcards to download, copy, or share
- Passengers who wave twice a trip and tip
- Save version 3, a backup at every stop, and recovery when the main save is damaged
- Graphics that step down by themselves on slow devices, or by choice in Settings
- Keyboard-only play and automated accessibility checks
- The browser tests run in Chromium, Firefox, and WebKit (Safari's engine) before every merge

## Next
1. Connor's playtest. See `docs/PLAYTEST.md`
2. Region 2, the Lantern Coast. Prototype its rule with plain shapes and the simulator before any art

## Known problems
- Sound has been measured but never heard by a person.
- From stop 4 on, every trip lasts 3 minutes, and new cars are far apart (stops 7, 11, 16, 22). Waving passengers help, but the middle may still feel repetitive.
- Cargo is small next to ordinary income over the same trip, so risky routes are mostly about better finds.
- The simulated optimizer wins every encounter it prepares for, so guards may be too strong.
- Real frame rate hasn't been measured on a normal computer. Script time is about 4 ms per frame with 20 or 60 cars.
- Phones are tested only in emulation. Firefox's touch controls and Safari's raw touch gestures can't be automated here.
- Postcards of trains over about 40 cars show the train as a thin ribbon.

## Needs Connor
- The playtest, on his own computer, with sound on
