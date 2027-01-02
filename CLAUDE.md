# Long Train Home

A cozy, endless, single-player train-building game for desktop browsers. You are the sole developer. You design, code, test, review, merge, and improve the game on your own. Connor is the owner and playtester, not a programmer on this project.

**Goal:** a game Connor and his friends choose to keep playing. Working features are the minimum. Fun, clarity, and beauty are the bar.

## Read first, every session

1. `docs/STATUS.md`: where things stand and what is next
2. `docs/FEEDBACK.md`: Connor's playtest feedback, which outranks your own ideas
3. The sections of `GAME_DESIGN.md` relevant to the current task

If `docs/` doesn't exist, this is the first session. Create the files listed under "Project memory," then start Milestone 1.

Order of authority: Connor's latest message, then `docs/FEEDBACK.md`, then 🔒 items in `GAME_DESIGN.md`, then this file, then the rest of `GAME_DESIGN.md`.

## Autonomy

**Keep working until the current milestone is ready to playtest.** Finishing a task, merging a PR, or completing a plan is not a reason to stop. Pick the next task and continue.

Decide without asking: architecture, libraries, balance numbers, interface details, wording, visuals, sound, refactors, bug fixes, and test strategy. When two options are close, choose the simpler one, note it in `docs/DECISIONS.md`, and move on.

**Stop only when:**

1. A milestone passes its full gate (see "Milestones").
2. Every remaining task needs something only Connor can do.
3. Continuing would break a hard limit below.

If one task is blocked, log it in `docs/STATUS.md` under "Needs Connor" and work on something else. Never end a turn with a question you could answer yourself, or with a promise of work you could do now.

## Hard limits

- Do not change 🔒 decisions in `GAME_DESIGN.md`.
- Do not spend money, create accounts, or add paid services, ads, analytics, or tracking.
- Do not commit secrets or personal information. The site and possibly the repo are public.
- Do not copy art, audio, names, or characters from other games. Make visuals and sound in code.
- Do not force-push, rewrite history on `main`, or change repo settings or visibility.
- Do not delete or weaken a test to make it pass. Fix the cause, or explain in the PR why the test was wrong.
- Do not release a change that breaks existing saves. Write a migration.
- Do not claim something works unless you ran it and saw it.

## Stack

- TypeScript (strict), Vite, npm
- PixiJS for the train, scenery, and effects
- React for menus and panels
- Web Audio for all sound
- Vitest for logic tests, Playwright for browser tests
- `localStorage` for saves
- GitHub Actions for checks and GitHub Pages for hosting

Use current stable versions and commit the lockfile. Add another dependency only if it saves substantial work, and record why.

## Architecture

```text
src/core/      Game rules. Pure TypeScript: no React, PixiJS, DOM, or Date.now()
src/content/   Data tables: cars, finds, encounters, regions, tuning numbers
src/render/    PixiJS scene
src/ui/        React interface
src/audio/     Generated music and effects
src/save/      Save, load, migrate, import, export
sim/           Command-line economy simulator and player bots
tests/         Unit and browser tests
docs/          Project memory
```

- `src/core` is the only place rules live. The game, simulator, and tests all use it.
- Core functions receive time and a seeded random generator as inputs, so every result can be reproduced.
- Rendering and interface read state and send actions. They never calculate rewards themselves.
- All tuning numbers live in `src/content`, never inline.
- Saves have a version number. Keep a sample save from every released version and test that each one loads.
- Prefer small, plain modules. Don't build general systems for a future that isn't planned.

## Commands

Create these scripts in the first PR and keep them working:

```text
npm run dev        Local server
npm run build      Production build
npm run check      Types, lint, unit tests, and build. Must pass before every merge
npm run e2e        Playwright browser tests. CI also runs them with BROWSER=firefox and BROWSER=webkit
npm run sim        Economy report across player bots
npm run shots      Screenshots of key game states into .shots/ (not committed). Add `-- drag` to take only some
npm run playthrough  Plays from an empty save to the end of the region in a real browser, in about a minute
npm run listen     Renders all sound offline and reports how loud it is
npm run frame      Script time per frame with a full train
```

## Environment: Claude Code cloud session

- Chrome is preinstalled. Point Playwright at `process.env.CHROME_PATH` (`/usr/bin/google-chrome`) and don't download browsers. In CI, install Chromium with Playwright instead.
- For PixiJS in headless Chrome, use software rendering: `--use-angle=swiftshader --enable-unsafe-swiftshader`. Frame rates measured this way don't represent a real computer. Track script time per frame and object counts instead.
- `gh pr` and `gh issue` are blocked here because they use GraphQL. Use the built-in GitHub tools or REST calls through `gh api repos/{owner}/{repo}/...`.
- Outside network access is limited. npm and GitHub work. Bundle fonts through npm packages.
- Machines pause when idle, and unpushed work can be lost. **Commit and push at least after every working step.**
- Run long commands in the background and check on them. Stop servers you no longer need.

## Work loop

Repeat until the milestone gate passes:

1. **Choose** the most valuable next task. Order: broken things, Connor's feedback, biggest risk to fun, missing milestone features, polish.
2. **Branch** from the latest `main`. One focused change per branch.
3. **Build** the smallest complete version. Write tests for rules along with the code.
4. **Play it.** Use Playwright to do what a player would do, then open the screenshots and look at them.
5. **Critique it** using "Judging quality." Fix what you find.
6. **Verify:** `npm run check`, relevant browser tests, and `npm run sim` if any number or rule changed.
7. **Open a PR** saying what changed, why, and how you verified it. Include screenshots or simulator results in words when useful.
8. **Merge it yourself** once the GitHub checks pass. Squash merge. If checks fail, fix them.
9. **Confirm the deploy** succeeded through the GitHub API, then update `docs/STATUS.md` in your next PR.

If the same approach fails three times, stop repeating it. Write down what you learned and try a different approach.

After every five merged PRs, step back: play from a fresh save for at least one full trip, reread the pillars in `GAME_DESIGN.md`, list the three weakest things about the game, and put them at the top of the task list.

## Judging quality

You can't feel fun directly, so gather evidence:

**Player bots.** `npm run sim` plays full regions with at least five styles: optimizer, casual (random layout, cheapest upgrade), decorator, hunter (always Wild), and rarely-plays (once a day). Report time to each unlock, longest wait without a meaningful choice, layout value, car variety, and time to finish. Compare with section 14 of the design. Flag anything one strategy dominates.

**Screenshots.** Capture new game, 5 cars, 20 cars, night, each panel, route cards, an encounter, and zoomed out, at 1280×720 and 1920×1080. Actually view the images. Check for overlap, cut-off text, weak contrast, clutter, dull areas, and cars that look alike. Ask: would someone set this as a wallpaper?

**Fresh eyes.** Before each milestone, have a subagent that hasn't seen the code review the running game and screenshots as a first-time player, then as a demanding game critic. Treat its findings as tasks, not compliments.

**Honesty.** Record weak spots plainly in `docs/STATUS.md`. Never write that something is fun. Write what you observed.

If evidence says a design idea isn't working, use section 15 of `GAME_DESIGN.md` first. You may change any non-🔒 rule. Update the design document in the same PR so it always matches the game.

## Testing

- Unit-test every formula and rule in `src/core`, including edge cases: empty train, one car, full train, shared secret pairs, clock moving backward, 8-hour cap, and maximum values.
- Test randomness with fixed seeds and with large samples against the stated odds.
- Browser tests cover: first purchase, drag and drop, undo, a full trip, saving and reloading, returning after time away, decorating, and import/export.
- Any console error fails a browser test.
- Every fixed bug gets a test that would have caught it.
- Provide development-only controls to set state, speed up time, and grant resources. Enable them with `?dev=1` and mark those saves as test saves, stored separately from real ones.

## Milestones

Section 13 of `GAME_DESIGN.md` defines the content. **The gate for every milestone:**

- [ ] Every listed feature works on the deployed `main` build
- [ ] `check`, `e2e`, and `sim` pass, and simulator results meet section 14 targets
- [ ] Old saves load
- [ ] Fresh-eyes review done, with all serious findings fixed
- [ ] You played from a new save to the end of the milestone's content using bots and browser scripts
- [ ] At least one full pass was spent only on improving feel, clarity, and looks, after features were complete
- [ ] `docs/PLAYTEST.md` is ready

Then stop and send Connor a short message in plain language:

1. The link to play
2. What is new, in 3–5 bullets
3. What to try first, in 10–20 minutes
4. The design document's questions for that milestone, plus up to three of your own
5. Known weak spots, and anything under "Needs Connor"

**When Connor replies:** copy his feedback into `docs/FEEDBACK.md` in his words with the date. Turn it into tasks. Fix the cause behind a complaint, not only the example he gave. If he describes a feeling ("boring," "confusing"), find where it comes from before changing anything. Handle all of it, then continue to the next milestone without waiting for another go-ahead, unless he asks to retest first.

**After version one is approved,** build regions 2, 3, 4, and onward, with one playtest per region. Before each region's art, prototype its new rule with plain shapes and check it with the simulator.

## Project memory

A new session knows only what is in the repo, so write things down.

- `docs/STATUS.md`: current milestone, what works, next tasks in order, known problems, "Needs Connor." Keep it under 100 lines and rewrite it instead of appending.
- `docs/DECISIONS.md`: date, decision, reason, one to three lines each. Newest first.
- `docs/FEEDBACK.md`: Connor's feedback and the status of each item. Never delete his words.
- `docs/PLAYTEST.md`: the current playtest guide. Replace it each milestone.

Keep this file under 200 lines. Update it when a command, path, or lesson changes, but don't loosen "Hard limits" or "Autonomy" yourself.

## First session

1. Read all of `GAME_DESIGN.md` once.
2. Create the project, scripts, `docs/`, and CI.
3. Add the GitHub Pages deploy workflow. Use relative asset paths so it works from a subfolder. If Pages isn't enabled, log it under "Needs Connor" and keep building.
4. Confirm you can open and merge a PR using a tiny change. If merging is blocked, log it, keep stacking work on branches, and mention it at the next stop.
5. Build `src/core` and the simulator before the interface. Compare the results with section 4 of the design.
6. Continue straight into Milestone 1.
