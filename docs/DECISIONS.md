# Decisions

Newest first.

- **2026-12-31. `npm run check` runs its four parts in parallel.** Same checks, less waiting.
- **2026-12-31. The deploy is followed by the browser tests running against the live site.** Proves the deployed build works, not only the local one.
- **2026-12-31. Fonts are Fraunces (display) and Figtree (text), both SIL Open Font License, from npm.** Figtree has even-width digits, so coin counts don't jiggle.
