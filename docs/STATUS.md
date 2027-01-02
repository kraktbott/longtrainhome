# Status

**The strategy update** (specialties and requests) is ready for Connor's playtest. Milestones 1 and 2, and the phone version, are approved. Version one (milestone 3) is live and hasn't been answered yet.

## Works
- Everything in version one, on computers and phones
- Specialties: two per earning car from level 25, with live previews, switchable at stops
- Requests: nine kinds, on two of the three cards from stop 5, with live status, pay by share of the trip, and a button to put the train back
- 26 stamps, hints for both features, Notebook notes
- Save version 4. Samples from versions 1–4 load
- The simulator picks specialties and serves requests, and flags any specialty that is never worth taking
- The browser tests run in Chromium, Firefox, and WebKit (Safari's engine) before every merge

## Next
1. Connor's playtest. See `docs/PLAYTEST.md`
2. Region 2, the Lantern Coast. Prototype its rule with plain shapes and the simulator before any art
3. If layout still feels obvious: car quirks (section 15)

## Known problems
- Specialties arrive at level 25, so the first 15 minutes or so are still mostly buying and upgrading.
- The simulator's strong players rarely choose Front Garden, Breakfast in Bed, Dinner Jazz, or Tune-ups. They may feel like the weaker pick.
- Serving a request on a phone takes several drags, because only about four cars are in view.
- Sound has been measured but never heard by a person.
- From stop 4 on, every trip lasts 3 minutes, and new cars are far apart (stops 7, 11, 16, 22).
- The simulated optimizer wins every encounter it prepares for, so guards may be too strong.
- Real frame rate hasn't been measured on a normal computer. Script time is about 4 ms per frame with 20 or 60 cars.
- Phones are tested only in emulation. Firefox's touch controls and Safari's raw touch gestures can't be automated here.
- Postcards of trains over about 40 cars show the train as a thin ribbon.

## Needs Connor
- The playtest, on his own computer, with sound on
