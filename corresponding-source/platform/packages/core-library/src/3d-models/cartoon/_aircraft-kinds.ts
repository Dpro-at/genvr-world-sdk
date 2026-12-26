/** Slug, name and kind of the Simple style aircraft (`runtime/src/cartoon/aircraft.ts`). A kind joins this list once it matches its drawing. */
export interface AircraftItem { slug: string; name: string; kind: string }

export const AIRCRAFT_ITEMS: readonly AircraftItem[] = [
  { slug: 'simple-biplane', name: 'Biplane', kind: 'biplane' },
  { slug: 'simple-drone', name: 'Drone', kind: 'drone' },
  { slug: 'simple-glider', name: 'Glider', kind: 'glider' },
  { slug: 'simple-airship', name: 'Airship', kind: 'airship' },
  { slug: 'simple-rocket', name: 'Rocket', kind: 'rocket' },
];
