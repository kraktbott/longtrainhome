import type { CarKind } from './cars';

export const WAVE_TUNING = {
  /** When someone waves, as a share of the trip. Clear of the encounter in the middle. */
  at: [0.18, 0.74] as readonly number[],
  /** A tip is worth this many seconds of the train's earnings. */
  tipSeconds: 5,
  /** The first trips already have enough going on. */
  fromStop: 2,
} as const;

/** What people say as they hand over a tip. */
export const WAVE_LINES: Readonly<Record<CarKind, readonly string[]>> = {
  tea: ['“I only came in for one cup. That was Tuesday.”', '“The kettle hums along if you let it.”', '“Two sugars, and keep the view coming.”'],
  sleeper: ['“Best nap of my life. Here, for the rocking.”', '“I dreamed we were a train. Then I woke up.”', '“Shh. But thank you.”'],
  greenhouse: ['“The tomatoes lean into the corners now.”', '“A bee has been riding since stop one.”', '“I’ve named the fern. It was overdue.”'],
  bakery: ['“The bread rises every time we go uphill.”', '“Crumbs are included in the fare, I hope?”', '“Take one for the driver.”'],
  guard: ['“All quiet. Suspiciously pleasant, in fact.”', '“I polished the lantern. Twice.”', '“Nothing to report but the sunset.”'],
  library: ['“I missed my stop. Good chapter, though.”', '“This one’s overdue. Please don’t turn around.”', '“The rails keep perfect time for poetry.”'],
  music: ['“We’re taking requests. Mostly for this.”', '“The drummer says you’re rushing. I disagree.”', '“That last bridge was in B flat.”'],
  workshop: ['“I fixed the squeak. Then I missed it.”', '“It’s a clock. Or a toaster. We’ll see.”', '“One screw left over. Probably fine.”'],
  aquarium: ['“The fish think we’re the ones in the tank.”', '“The big one winked at me.”', '“They all turn to watch the lake go by.”'],
  observatory: ['“I counted them all. You’re welcome.”', '“There’s a star that follows us home.”', '“Could you drive a little closer to the moon?”'],
};
