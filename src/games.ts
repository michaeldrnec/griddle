import catalogJson from './data/catalog.json';

export interface Game {
  id: string;
  name: string;
  url: string;
  desc: string;
  category: string;
  img: string;
  /** Chrome traffic tier of the game's site: 1000 = among the top 1,000 sites. Lower is more popular. */
  popularity?: number;
}

/** Games the public catalog doesn't have. */
const EXTRA: Game[] = [
  { id: 'three-letters', name: '3 Letters 5 Words', url: 'https://3letters5words.com', desc: 'Three letters, five words that contain them.', category: 'Words', img: 'own/three.png' },
  { id: 'four-word-grid', name: 'Four Word Grid', url: 'https://fourwordgrid.web.app', desc: 'Swap letters until rows and columns match.', category: 'Words', img: 'own/four.png' },
];

/** Wordle, 3 Letters 5 Words, Four Word Grid, Duotrigordle. */
export const STARTERS = ['263', 'three-letters', 'four-word-grid', '102'];

const games = [...EXTRA, ...(catalogJson as Game[])];
/** Starters lead, so they keep this order until there are clicks to sort by. */
export const CATALOG: Game[] = [
  ...STARTERS.flatMap((id) => games.filter((g) => g.id === id)),
  ...games.filter((g) => !STARTERS.includes(g.id)),
];
