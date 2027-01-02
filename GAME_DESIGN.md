# Long Train Home: Game Design Document

Version 1.0, December 31, 2026. This is the source of truth for **what** to build. `CLAUDE.md` covers **how** to build it.

**How to read the numbers.** Values marked 🔒 are decisions: change them only if Connor asks. All other numbers are tested starting points: tune them when evidence supports it, and record the change in `docs/DECISIONS.md`.

---

## 1. The game in brief

You run a cozy train that never stops growing. It starts as an engine and one tea car. Over time it becomes a rolling town of greenhouses, libraries, and aquariums crossing an endless dream landscape.

| Decision 🔒 | Choice |
| --- | --- |
| Platform | Desktop web browser, mouse first. Also playable in a phone browser (Connor, January 1, 2027) |
| View | 2D side view, clean interface |
| Art | Simple shapes and good lighting, all made in code |
| Sound | Music and effects, all generated in code |
| Session | 10–20 minutes |
| Structure | One endless save, no prestige resets |
| Failure | Setbacks only. Never lose a car, a level, coins already earned, or a find |
| Combat | Fully automated |
| Multiplayer | None in version one |
| Tone | Cozy, warm, a little whimsical |
| Audience | Connor and his friends |
| Money | No purchases, ads, or accounts |

### Pillars

1. **The train is the star.** It is the most beautiful thing on screen, and its length is your progress.
2. **Three ways to play, one loop.** Optimizing, decorating, and hunting feed each other. You can favor one and still gain from all three.
3. **Always moving, never nagging.** The train keeps rolling. Nothing expires, scolds, or demands a return.
4. **Easy to read, satisfying to master.** A new player makes a good move within a minute. A better layout is always out there.

### What this game is not

- A realistic railway simulator
- A game about waiting on timers
- A wall of menus with a small train attached
- A game with daily streaks, limited-time pressure, or guilt

---

## 2. Core loop

### Slow Line and trips

The train is always in one of two states:

- **Slow Line 🔒:** the default between trips. The train rolls along a safe, scenic route and earns normal coins. There are no stops, cargo, encounters, or finds. The player can stay here as long as they like.
- **Trip:** starts when the player picks a route card. It lasts 3 minutes (the first two last 1 and 2 minutes) and ends at a stop with rewards. The train then returns to the Slow Line without pausing.

A small "Choose a route" button glows softly when a trip is available. It never blocks the screen.

### One trip

1. **Pick** one of three route cards. Each shows danger, cargo payout, and rare-find odds.
2. **Travel.** Build, upgrade, decorate, and rearrange freely the whole time.
3. **Waves.** Twice a trip, from stop 2 on, a passenger waves from a window. Click for a few words and a tip worth 5 seconds of earnings. They wait for the whole trip, and a tip nobody collects arrives with the cargo.
4. **Requests**, from stop 5 on. Two of the three cards carry different requests from the town ahead, such as "two Lively cars at the front". Each pays 40–75 seconds of earnings (×1.25 on Scenic, ×1.5 on Wild), multiplied by the share of the trip it was kept up. That is low enough that a request that fits the train badly can cost more than it pays. Ignoring one costs nothing. It is always something the player's cars can do and aren't already doing. The trip panel says how close the train is. Until the next trip, one button puts the train back as it was at departure.
5. **Encounter**, if the route has one, about halfway through. It resolves automatically.
6. **Arrive.** Receive cargo coins and one find. The stop count goes up by 1.

Changing the train during a trip is always allowed. An encounter uses the train as it stands when the encounter begins.

### Route types

| Route | Danger | Cargo payout | Rare and legendary odds |
| --- | --- | --- | --- |
| Gentle | None | 60 seconds of train earnings | ×1 |
| Scenic | Normal | 60 seconds | ×1.5 |
| Wild | 1.6× normal | 90 seconds | ×2 |

- Normally, one card of each type is offered. Before the third stop, all three are Gentle, with different scenery.
- Cargo payout uses the train's coins per second at arrival.
- The player can reroll the three cards for free once per trip, which changes scenery and encounter type only.

### How the three styles connect

| Style | What you do | What you gain | How it helps the others |
| --- | --- | --- | --- |
| Optimize | Arrange and upgrade cars | Coins | Buys guards, slots, and basic decorations |
| Decorate | Dress up cars | Charm | Raises rare-find odds |
| Hunt | Take riskier routes | Trinkets, passengers, cosmetics | Changes layouts and unlocks decorations |

---

## 3. First ten minutes

There is no tutorial screen. Each step appears when it becomes relevant, as one short line near the thing it describes.

| Time | What happens |
| --- | --- |
| 0:00 | The train is already rolling. The player has 30 coins and one glowing slot. They buy a Tea Car. |
| 0:30 | Coins tick up. The first upgrade is affordable. |
| 1:00–2:00 | The Sleeper is affordable. The player sees that Food and Quiet have no effect on each other. |
| About 1:30 | The first route cards appear. All are Gentle. |
| About 2:30 | First arrival. The first find is always Window Boxes, which leads into decorating. The Greenhouse unlocks. |
| About 3:00 | Greenhouse beside Tea Car gives the first neighbor bonus, with a visible glowing link. |
| About 4:30 | Second arrival. The Bakery unlocks, so there is now a real layout choice. |

**Target:** a new player places a car within 30 seconds and earns a neighbor bonus within 7 minutes, without outside help.

---

## 4. Economy

### Currencies

- **Coins:** the only currency you grind.
- **Charm:** a rating from decorations. It is never spent.
- **Stardust:** comes from duplicate finds and buys missing ones.

### Formulas

```text
carEarnings   = base × level × 2^floor(level / 25) × (1 + neighborBonus + trinketBonus + specialtyBonus + gifts)
varietyBonus  = 1 + 0.08 × (different earning car types on the train − 1)
trainEarnings = sum(carEarnings) × varietyBonus            (coins per second)

levelCost     = 0.5 × carPrice × 1.15^currentLevel
guardCost     = 0.5 × 5000 × 1.35^currentLevel
copyPrice     = carPrice × 4^(copies already owned)
slotCost      = 50 × 2.2^(slots owned − 3)
```

- Guard Cars do not count toward the variety bonus.
- `carPrice` in level costs is the listed price, not the higher price of a later copy.
- Stored cars count as owned copies.
- Reaching levels 25, 50, 75, and so on doubles a car's earnings. Celebrate it.

### Rules

| Rule | Value |
| --- | --- |
| Starting coins | 30 |
| Starting slots | 3, not counting the engine |
| Maximum slots in region 1 | 20 |
| Moving, storing, or restoring a car | Free, always 🔒 |
| Storage | Unlimited. Stored cars keep level, trinket, and decorations |
| Selling cars | Not possible, so there is nothing to regret |
| Earnings while away | 50% of normal, for up to 8 hours 🔒 |
| Hidden browser tab | Counts as away. Trips pause and resume |

The welcome-back panel shows time away, coins earned, and one suggested next step. It closes with one click.

Compute away time from saved timestamps. If the clock has gone backward, award zero and continue without an error.

### Pace targets

A simulated player using these rules finished region 1 after about **100 minutes of active play**:

| Session length | Sessions to finish region 1 |
| --- | --- |
| 10 minutes | about 10 |
| 15 minutes | about 7 |
| 20 minutes | about 5–6 |

The simulation covered neighbor bonuses, variety, guards, and earnings while away. It assumed Gentle cargo and left out trinkets and encounter losses, so rebuild it inside the repo with the full rules.

**Problems the simulation found. Do not reintroduce them:**

- **Cars must unlock by stops, not coins alone.** Otherwise one night away buys the last several cars at once.
- **The variety bonus is needed.** Without it, the early cars all vanish from the best trains by the end of the region.
- **Most car types must earn a real share.** With steeper base earnings, the two newest cars made 95% of the income and the rest of the layout didn't matter. At least six types should each earn 3% or more in the strongest train.
- **Layout must matter without being mandatory.** The best layouts earned about 1.6× the coins of the same train with no neighbor bonuses, but finished the region only slightly sooner. That is intended for a cozy game.

### Large numbers

Show full numbers below 10,000, then 12.3K, 4.56M, 7.89B, 1.23T. After trillions, use aa, ab, ac, and so on. Ordinary JavaScript numbers are enough for region 1. Before adding later regions, check that values stay well below their limit.

---

## 5. Cars and layout

### Region 1 cars

| Car | Type | Unlocks at stop | Price | Base coins per second |
| --- | --- | --- | --- | --- |
| Tea Car | Food | 0 | 30 | 1 |
| Sleeper | Quiet | 0 | 150 | 4 |
| Greenhouse | Nature | 1 | 600 | 15 |
| Bakery | Food | 2 | 4,000 | 45 |
| Guard Car | Neutral | 3 | 5,000 | 0 |
| Library | Quiet | 4 | 20,000 | 135 |
| Music Car | Lively | 7 | 100,000 | 220 |
| Workshop | Lively | 11 | 500,000 | 480 |
| Aquarium | Nature | 16 | 2,500,000 | 1,050 |
| Observatory | Quiet | 22 | 12,000,000 | 2,300 |

The engine is always at the front. It has no type and does not use a slot.

### Neighbor rules

A rule applies to **both** cars in a touching pair. Bonuses from the left and right neighbors add together.

| Pair | Effect | Flavor |
| --- | --- | --- |
| Food + Nature | +25% | Fresh ingredients |
| Food + Lively | +25% | Dinner and a show |
| Quiet + Quiet | +25% | A peaceful stretch |
| Lively + Quiet | −25% | Noise complaints |
| Any other pair | 0 | |
| Two of the same car | 0 | Prevents one-car trains |

### Secret pairs

A secret pair gives **+50%** to both cars and replaces the normal rule for that pair. Each car can be part of only one active secret pair. If it could join two, use the one that gives the higher total earnings.

| Name | Cars |
| --- | --- |
| Reading Nook | Tea Car + Library |
| Sleeping with the Fishes | Sleeper + Aquarium |
| Starlight Concert | Music Car + Observatory |

If a Music Car and Observatory touch but the secret pair is already used elsewhere, their effect is 0, not −25%.

Undiscovered pairs appear in the notebook as "???" with a one-line hint. Discovering one plays a short, special moment.

### Specialties

At level 25, every earning car can take one of two specialties. The first choice can be made at any time. Switching is free, but only between trips, so each trip is a small commitment. A star over the car says a choice is waiting; it never expires. The car panel shows what each would add right here, and how much it could add in its best spot, without saying where that is. Later it mentions when the other specialty would do better where the car stands. No specialty is a plain bonus: each depends on the rest of the train.

| Car | One way | The other way |
| --- | --- | --- |
| Tea Car | Bedtime Cocoa: gives Quiet cars within 2 slots 20% | Tea Trolley: gives both neighbors 15% |
| Sleeper | Bunkhouse: +30% per other kind of Quiet car in its row | Soundproof Walls: +20%, and no noise complaints |
| Greenhouse | Front Garden: +120% as the first car | Fresh Crates: gives Food cars within 2 slots 15% |
| Bakery | Breakfast in Bed: +30% per Quiet car within 2 slots | Farm to Table: +6% per Nature car aboard, up to 5 |
| Library | Reading Room: +20% per other kind of Quiet car in its row | Town Archive: +3% per other kind of car aboard |
| Music Car | Headliner: +35% with no other Lively car within 2 slots | Dinner Jazz: gives cars within 2 slots 8%, and no noise complaints |
| Workshop | Assembly Line: +9% per other Lively car aboard, up to 4 | Tune-ups: gives both neighbors 20% |
| Aquarium | Deep Tank: +30% with no Lively car within 2 slots | Lagoon: +20% per Quiet car within 2 slots |
| Observatory | Clear Skies: +70% as the last car | Star Party: +13% per Lively car within 2 slots |

Gifts never reach the same kind of car. Every specialty must be chosen at least sometimes by the simulator's strong players. `npm run sim` fails the target otherwise.

### Making the puzzle readable

This is the most important interface in the game:

- While a car is dragged, each slot shows the change in **total** coins per second, colored and signed, such as `+1.2K/s`.
- Neighbor links are visible: a warm glow for bonuses, a jagged dim line for penalties.
- Hovering over a car shows its full earnings breakdown in plain words.
- Undo reverses the last 20 moves.
- Dragging works by insertion: other cars slide aside to make room.
- Never auto-arrange the train for the player.

---

## 6. Encounters

Encounters are about 20 seconds long and play out along the train without stopping the game. If the targets are out of view, the view pulls back to the whole train and returns afterward. The route card shows the type and danger beforehand, so the decision comes first.

```text
danger      = 8 × 1.21^(stops completed) × route danger multiplier
guardPower  = 10 × 1.2^(level − 1)
```

A Guard Car gives full power to cars within two slots of it and half power beyond that. For each targeted car, add the power it receives from every guard. **Train defense** is the average across the targeted cars.

| Encounter | Targets | Good answer | Reward for winning |
| --- | --- | --- | --- |
| Sky Bandits | The first and last cars | Guards near both ends | +50% cargo |
| Storm Spirit | The longest run of cars with no guard within two slots; the whole train if there is no such run | Guards spread evenly | This trip's find is at least uncommon |
| Lantern Moths | The most charming car, or the one nearest the engine if tied | A guard beside your showpiece | A bonus common or uncommon cosmetic |

**Outcome:** if defense meets danger, you win. Otherwise you lose part of that trip's cargo:

```text
cargoLost = 50% × (1 − defense / danger)
```

Visitors linger for 12 seconds before it is decided, so guards moved or upgraded in that time still count.

The find is never lost. The result is known in advance from these rules, with no hidden dice. Before a trip, the route card shows "Safe," "Risky," or "Likely loss" for the current train.

Keep it gentle: bandits are cheeky, storms are grumpy, and nobody is hurt.

---

## 7. Finds and decoration

### Odds

Every trip gives one find. The very first is always the Window Boxes, so decorating starts right away. Base odds are common 70%, uncommon 22%, rare 7%, legendary 1%.

```text
charmBoost        = 1 + charm / (charm + 100)              (never reaches 2)
rare odds         = 7% × route multiplier × charmBoost
legendary odds    = 1% × route multiplier × charmBoost
uncommon odds     = 22%
common odds       = whatever remains
```

After 59 trips in a row without a legendary, the next trip guarantees one. Within a rarity, a find that would only turn into stardust is a third as likely as the others. The moths' gift is always something missing, while anything is. Show the current odds on the route card.

### Region 1 finds

| Find | Rarity | Kind | Effect |
| --- | --- | --- | --- |
| Brass Teapot | Common | Trinket | +10% on a Food car |
| Pressed Fern | Common | Trinket | +10% on a Nature car |
| Wool Slippers | Common | Trinket | +10% on a Quiet car |
| Tin Whistle | Common | Trinket | +10% on a Lively car |
| Window Boxes | Common | Trim | +2 charm |
| Paper Lanterns | Common | Roof | +2 charm |
| Retired Conductor | Uncommon | Passenger | +10% cargo payout |
| Sleepy Fox | Uncommon | Passenger | +1 hour of earnings while away |
| Copper Trim | Uncommon | Trim | +5 charm |
| Snow Globe Roof | Uncommon | Roof | +5 charm |
| Traveling Chef | Rare | Passenger | Food cars also get neighbor bonuses from cars two slots away |
| Clockwork Owl | Rare | Trinket | On a Guard Car: full protection reaches four slots, not two |
| Aurora Paint | Rare | Paint | +15 charm, animated |
| The Quiet Drummer | Legendary | Passenger | Removes all Lively + Quiet penalties |
| Moonlight Engine | Legendary | Engine skin | +40 charm, glowing trail |

### Rules for finds

- **Trinkets** go on one car each, one per car. A duplicate raises the trinket one rank, up to rank 5. Each rank adds another +10%. The Clockwork Owl has no ranks.
- **Passengers** ride along when equipped. The train has one passenger seat per five cars owned and in use.
- **Cosmetics** are permanent unlocks that can be used on any number of cars, for free.
- **Other duplicates** become stardust: 1 common, 3 uncommon, 10 rare, 40 legendary.
- **Stardust** buys any missing find: 10 common, 30 uncommon, 100 rare, 400 legendary.
- The strongest finds change the rules of the layout. Do not add bigger flat percentages instead.

In a simplified test, a full collection took a median of about 75–120 trips, depending on charm and route choice. The test did not count stardust purchases before the last item.

### Decorating

Each car has three cosmetic slots: **paint, roof, and trim**. The engine has one skin slot.

- Twelve basic paints are available from the start. The first repaint on each car costs 25% of the car's price and adds +1 charm. Changing it later is free. Aurora Paint's 15 charm replaces that 1. A painted car keeps a thin line in its type's color.
- Total charm is the sum across all cars on the train, plus the engine skin, plus 5 for every different paint after the first. A colorful train should not lose badly to one look copied everywhere.
- Offer a color picker for main and accent colors, within ranges that always look good together.
- "Copy look to all" applies one car's style to the whole train. Undo brings every look back.
- Cars can be named. The train can be named.

---

## 8. Sharing and personal records

Friends leaderboards are **not in version one 🔒**. These give players something to show off without a database:

- **Postcard:** exports the whole train as a wide image with its name, length, charm, and distance. It works by download and copy to clipboard.
- **Notebook pages:** Notes, Journey (the road to the gate, records, and postcards), and Stamps.
- **Records:** longest train, stops traveled, distance, highest charm, finds collected, and best coins per second.
- **Milestone stamps:** about 20 friendly goals, such as "Ten cars long" or "Every secret pair found." They give a cosmetic stamp, never power, and are never taken back. The list is in `src/content/stamps.ts`.

Keep records in the save in a simple format so a leaderboard can be added later.

---

## 9. Screen and controls

- **Center:** the train and landscape fill the whole window. Interface panels float above them.
- **Top bar:** coins, coins per second, charm, and trip progress
- **Bottom tray:** Build, Storage, Decorate, Finds, and Notebook (keys 1–5)
- **Right panel:** the selected car; hidden when nothing is selected
- **Route cards:** slide up over the landscape and can be dismissed
- **Settings:** volume for music and effects, reduced motion, graphics (automatic, full, or light), export save, import save, and reset with confirmation

| Input | Action |
| --- | --- |
| Drag a car | Move it |
| Click a car | Select it |
| Drag the background, or scroll | Pan along the train |
| Ctrl/Cmd + scroll, or the zoom control | Zoom, out to the whole train |
| Space | Open route cards |
| 1–4 | Open the bottom tabs |
| Ctrl/Cmd + Z | Undo a move |
| Esc | Close the current panel |

- Upgrade buttons offer ×1, ×10, and Max, and always show the cost and gain.
- The layout must work from 1280×720 to 2560×1440. Desktop comes first.
- **Phones:** the same game and the same save format, rearranged to fit, down to about 360 pixels wide, upright or sideways. Panels open below the train, which moves up to stay in view. Tap to select. Swipe to look along the train. Hold a car to lift it. Pull a card up from Build to place it. Pinch to zoom.
- Do not rely on color alone. Keep text contrast at 4.5:1 or better. All menus must work by keyboard.

---

## 10. Art direction

**Simple shapes, good lighting 🔒.** Build everything from clean, smooth geometry. Depth and mood come from light.

**Sleek, calm, and modern.** Connor's direction, December 31, 2026: less cartoonish, more like a sleek modern interface, with a touch of glassmorphism. Our own look, not a copy of anyone's.

- **Shape language:** smooth streamlined shells, tinted glass, and fine lines. Nothing literal or jokey: no faces, no cars shaped like objects. Each car needs a roofline that is recognizable at small size with color removed.
- **Surface:** painterly, like an illustrated print: soft texture, light grain, and looser edges in the landscape. Car shells stay smooth, with only a faint wash of paint (Connor, December 31, 2026).
- **Soft depth:** still a flat side view, with rounded shading, shadows under the train, and its reflection in the water.
- **Car color:** soft but bright, and shared by type: clay for Food, slate blue for Quiet, sage for Nature, rose for Lively, graphite for Neutral.
- **Lighting:** a slow day-to-night cycle, about 12 minutes long, with dawn, gold afternoon, dusk, and moonlit night. Windows glow warmer as it darkens and spill light onto the ground.
- **Depth:** at least five scenery layers moving at different speeds, with mist between the far ones. Still water in front.
- **Motion:** slow and small. Cars sway gently and slightly out of step. Plants lean. Fish drift. Water shimmers, mist drifts, lamps flicker gently, and now and then a few birds cross. A few quiet figures sit behind the glass.
- **Mood:** upbeat and warm, never gray. Violet and orange sunsets are the reference for region 1, but only as a hint: mostly pale and calm, warmest at the horizon (Connor, December 31, 2026).
- **Color:** one limited palette per region and time of day. The scenery stays paler than the train so the train always stands out.
- **Interface:** frosted glass panels with fine light edges, one quiet slate-violet accent, and one typeface. Glass must stay opaque enough for 4.5:1 text contrast, and turns solid for people who prefer reduced transparency. Bundle fonts with open licenses.
- **Celebrations:** short and proportional. Small for an upgrade, medium for a level milestone, special for a legendary.
- **Reduced motion:** turns off sway, camera movement, and particles.

**The test:** a paused screenshot at any moment should look like something you would set as a wallpaper.

---

## 11. Sound direction

All sound is generated in the browser 🔒.

- **Base:** a soft, steady rail rhythm that follows the train's speed
- **Music:** calm, warm, slow-changing chords with sparse melody. It varies over time, with no obvious short loop.
- **The train is the band:** car types add quiet layers. Food adds soft plucks, Nature adds airy pads, Quiet adds low warm tones, and Lively adds light percussion.
- **Time of day:** brighter by day, sparser at night
- **Effects:** soft wood, bell, and paper sounds for interface actions
- Start sound only after the first click, as browsers require. Fade everything. Nothing should ever be sharp or sudden.

---

## 12. Progression beyond region 1

Reaching a new region takes a stop count and a coin toll. For region 2, that is **30 stops and 100 million coins**. The toll is spent.

In version one, reaching that point shows the region 2 arrival gate and a "the line continues soon" message. Region 1 stays playable. The toll is shown but not taken until region 2 exists, because paying for nothing would sting.

| Region | Look | One new rule |
| --- | --- | --- |
| 1. Meadow Line | Rolling hills, golden light | Neighbor bonuses |
| 2. Lantern Coast | Night sea, glowing towns | Tides: Nature cars alternate between strong and weak trips |
| 3. Snowglass Pass | Mountains and aurora | Warmth: cars need a heat source within three slots |
| 4. Cloud Orchard | Floating islands | Double-deckers: cars can also have neighbors above and below |
| 5. Clockwork City | Brass and gears | To be decided. Its first idea, optional goals with bonus rewards, is now the requests in region 1 |
| 6 and beyond | Mixed landscapes | Two earlier rules combined, with new cosmetics |

**Every new region needs:**

- Exactly one new rule, explained in one sentence
- 4–6 new cars and at least one secret pair
- 8–12 new finds, including at least one that changes the new rule
- Five more slots
- Its own palette, scenery, and music mood
- A simulated length of 8–10 fifteen-minute sessions

**Old cars stay useful 🔒.** Refitting a car raises it to the new region's earnings and keeps its name, look, trinket, and history. Nobody should have to retire a favorite Tea Car.

The rules in regions 2–5 are ideas, not tested designs. Prototype each rule with plain shapes before making its art. If the prototype is weak, replace the rule and record why.

---

## 13. Milestones

### Milestone 1: Is the layout fun?

The puzzle on its own, with simple blocks that already look pleasant.

- All 10 cars, with buying, levels, slots, and storage
- Drag and drop, neighbor bonuses, secret pairs, variety bonus, live previews, and undo
- Saving and earnings while away
- A development-only panel that grants coins and stops
- Economy simulator running from the command line

**Connor answers:** Did you keep rearranging without being asked? Were you ever confused about why a number changed?

### Milestone 2: Is the loop fun?

- Slow Line, trips, route cards, and cargo
- All three encounters and Guard Cars
- All 15 finds, charm, decorating, stardust, and passengers
- The first ten minutes from section 3
- First pass of lighting, scenery, and sound

**Connor answers:** Did you want one more trip? Which play style did you drift toward? What did you ignore?

### Milestone 3: Version one

- Everything in sections 1–11, finished and polished
- Region 2 gate and message
- Postcards, records, and stamps
- Performance, accessibility, and save safety verified

**Connor answers:** Would you send this to a friend today? If not, what stops you?

### After version one

Build one region at a time in the order above. Each region is its own milestone with one playtest.

---

## 14. Quality targets

| Area | Target |
| --- | --- |
| Smoothness | 60 frames per second with 20 cars on an ordinary laptop, still usable at 60 cars |
| Loading | Playable within 3 seconds on a normal home connection |
| Download | Under 3 MB compressed |
| Browsers | Current Chrome, Edge, Firefox, and Safari |
| Saves | Automatic every 10 seconds and when the page is hidden or closed. An update never loses progress. A backup is kept at each stop, and the original is kept before an update changes a save |
| Stability | No errors in the console during a 30-minute session |
| Balance | Region 1 takes 5–8 simulated 15-minute sessions |
| Layout value | A strong layout earns 1.5–2× the coins of the same train with no neighbor bonuses or placed specialties |
| Real choices | Strong simulated players use both specialties of every car |
| Shared weight | At least 6 car types each earn 3% or more in the strongest train |
| Variety | Every earning car type appears in the strongest late-region trains |

---

## 15. If something isn't fun

Try these before inventing new systems, in this order:

| Problem | First things to try |
| --- | --- |
| Layout feels obvious | Give three or four cars one unique quirk each; add a fourth secret pair |
| Layout feels confusing | Improve previews and links before changing rules |
| Nothing to do mid-trip | Shorten trips to 2 minutes; add clickable passengers who give a small tip |
| Progress feels slow | Reduce slot costs, then level costs |
| Progress feels automatic | Reduce earnings while away before raising prices |
| Wild routes are always best | Raise their danger, not their reward |
| Charm feels pointless | Make its effect on odds more visible before making it stronger |
| Too many menus | Move the action onto the train itself |

---

## 16. Out of scope for version one

Accounts, databases, leaderboards, visiting, trading, phone apps, translations, purchases, analytics, region 2 content, and any art or audio files made by other people, except fonts with open licenses.
