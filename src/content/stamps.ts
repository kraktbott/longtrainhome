/** Friendly goals. A stamp is only ever a picture in the notebook. */
export type StampId =
  | 'company' | 'talents' | 'five' | 'ten' | 'twenty' | 'everything' | 'peace' | 'secret' | 'secrets' | 'level25' | 'level75'
  | 'paint' | 'named' | 'charm100' | 'charm300' | 'colors'
  | 'finds' | 'collector' | 'legend' | 'cabin' | 'guarded' | 'wild'
  | 'served' | 'stop10' | 'gate' | 'postcard';

export type StampTheme = 'build' | 'dress' | 'hunt' | 'travel';

export interface StampSpec {
  readonly id: StampId;
  readonly theme: StampTheme;
  readonly name: string;
  readonly goal: string;
}

export const STAMP_NUMBERS = {
  peaceCars: 10, charm: [100, 300], colors: 8, finds: 8, cabin: 3, guarded: 10, wild: 10, stops: 10, served: 5, talents: 5, levels: [25, 75],
} as const;

export const STAMPS: readonly StampSpec[] = [
  { id: 'company', theme: 'build', name: 'Good Company', goal: 'Put two cars together that help each other' },
  { id: 'five', theme: 'build', name: 'Five Cars Long', goal: 'Have five cars on the train' },
  { id: 'ten', theme: 'build', name: 'Ten Cars Long', goal: 'Have ten cars on the train' },
  { id: 'twenty', theme: 'build', name: 'All the Way Back', goal: 'Have twenty cars on the train' },
  { id: 'everything', theme: 'build', name: 'One of Everything', goal: 'Have all nine kinds of earning car on one train' },
  { id: 'peace', theme: 'build', name: 'No Complaints', goal: 'Have ten cars and not one bad neighbor' },
  { id: 'secret', theme: 'build', name: 'Between Us', goal: 'Find a secret pair' },
  { id: 'secrets', theme: 'build', name: 'No More Secrets', goal: 'Find every secret pair' },
  { id: 'level25', theme: 'build', name: 'Well Loved', goal: 'Raise a car to level 25' },
  { id: 'level75', theme: 'build', name: 'Family Heirloom', goal: 'Raise a car to level 75' },
  { id: 'talents', theme: 'build', name: 'A Trade Each', goal: 'Have five cars with specialties' },
  { id: 'paint', theme: 'dress', name: 'First Coat', goal: 'Paint a car' },
  { id: 'named', theme: 'dress', name: 'Properly Introduced', goal: 'Name your train' },
  { id: 'charm100', theme: 'dress', name: 'Head Turner', goal: 'Reach 100 charm' },
  { id: 'charm300', theme: 'dress', name: 'Showstopper', goal: 'Reach 300 charm' },
  { id: 'colors', theme: 'dress', name: 'Full Palette', goal: 'Wear eight different paints at once' },
  { id: 'finds', theme: 'hunt', name: 'Full Pockets', goal: 'Collect eight different finds' },
  { id: 'collector', theme: 'hunt', name: 'Nothing Missing', goal: 'Collect every find' },
  { id: 'legend', theme: 'hunt', name: 'Once in a Blue Moon', goal: 'Find something legendary' },
  { id: 'cabin', theme: 'hunt', name: 'Full Cabin', goal: 'Have three passengers aboard' },
  { id: 'guarded', theme: 'hunt', name: 'Not Today', goal: 'Come through ten encounters unharmed' },
  { id: 'wild', theme: 'hunt', name: 'The Long Way Round', goal: 'Finish ten Wild trips' },
  { id: 'served', theme: 'travel', name: 'At Your Service', goal: 'Serve five requests' },
  { id: 'stop10', theme: 'travel', name: 'Regular Service', goal: 'Reach stop 10' },
  { id: 'gate', theme: 'travel', name: 'End of the Meadow', goal: 'Reach the Lantern Coast gate' },
  { id: 'postcard', theme: 'travel', name: 'Wish You Were Here', goal: 'Make a postcard' },
];
