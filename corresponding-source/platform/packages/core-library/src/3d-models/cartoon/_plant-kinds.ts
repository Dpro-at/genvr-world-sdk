interface Choices { kind: string; color: string; height: number; spread?: number; density?: number; seed: number }
/** Slug, name and choices of the ground plants, in library order. */
export const PLANT_ITEMS: ReadonlyArray<readonly [string, string, Choices]> = [
  ['cartoon-grass', 'Cartoon Grass', { kind: 'grass', color: 'green', height: 0.42, spread: 1, seed: 1 }],
  ['cartoon-tall-grass', 'Cartoon Tall Grass', { kind: 'tall-grass', color: 'green', height: 1.05, spread: 0.8, seed: 2 }],
  ['cartoon-dry-grass', 'Cartoon Dry Grass', { kind: 'tall-grass', color: 'gold', height: 0.8, spread: 0.8, seed: 5 }],
  ['cartoon-frost-grass', 'Cartoon Frost Grass', { kind: 'grass', color: 'white', height: 0.4, spread: 1, seed: 6 }],
  ['cartoon-lawn', 'Cartoon Lawn', { kind: 'lawn', color: 'green', height: 0.13, spread: 3, seed: 3 }],
  ['cartoon-clover', 'Cartoon Clover', { kind: 'clover', color: 'green', height: 0.13, spread: 1.5, seed: 4 }],
  ['cartoon-wheat', 'Cartoon Wheat Field', { kind: 'wheat', color: 'gold', height: 1, spread: 2, seed: 3 }],
  ['cartoon-corn', 'Cartoon Corn Field', { kind: 'corn', color: 'gold', height: 2.3, spread: 2, seed: 7 }],
  ['cartoon-reeds', 'Cartoon Reeds', { kind: 'reeds', color: 'green', height: 1.6, spread: 1.2, seed: 8 }],
  ['cartoon-fern', 'Cartoon Fern', { kind: 'fern', color: 'green', height: 0.6, seed: 3 }],
  ['cartoon-daisies', 'Cartoon Daisies', { kind: 'daisy', color: 'white', height: 0.36, spread: 1.4, seed: 9 }],
  ['cartoon-poppies', 'Cartoon Poppies', { kind: 'poppy', color: 'red', height: 0.55, spread: 1.4, seed: 10 }],
  ['cartoon-tulips', 'Cartoon Tulips', { kind: 'tulip', color: 'pink', height: 0.55, spread: 1.4, seed: 11 }],
  ['cartoon-sunflowers', 'Cartoon Sunflowers', { kind: 'sunflower', color: 'gold', height: 1.75, spread: 1.6, seed: 12 }],
  ['cartoon-lavender', 'Cartoon Lavender', { kind: 'lavender', color: 'purple', height: 0.55, spread: 1.4, seed: 13 }],
  ['cartoon-bamboo', 'Cartoon Bamboo', { kind: 'bamboo', color: 'green', height: 4.4, spread: 1.4, seed: 14 }],
  ['cartoon-cactus', 'Cartoon Cactus', { kind: 'cactus', color: 'pink', height: 2.15, seed: 15 }],
  ['cartoon-mushrooms', 'Cartoon Mushrooms', { kind: 'mushroom', color: 'red', height: 0.38, seed: 16 }],
  ['cartoon-pumpkin', 'Cartoon Pumpkin', { kind: 'pumpkin', color: 'orange', height: 0.6, seed: 17 }],
  ['cartoon-lily-pads', 'Cartoon Lily Pads', { kind: 'lily-pad', color: 'pink', height: 0.2, spread: 2, seed: 18 }],
];
