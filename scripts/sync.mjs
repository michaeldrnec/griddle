// Refreshes src/data/catalog.json and public/screenshots.
//   Games and screenshots: https://github.com/aukspot/dles (GPL-3.0)
//   Popularity: Chrome UX Report top sites, https://github.com/zakird/crux-top-lists
import { execFileSync } from 'node:child_process';
import { cpSync, existsSync, mkdtempSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { gunzipSync } from 'node:zlib';

const root = join(import.meta.dirname, '..');
const catalogFile = join(root, 'src/data/catalog.json');
const shotsDir = join(root, 'public/screenshots');
if (process.argv.includes('--if-missing') && existsSync(catalogFile) && existsSync(shotsDir)) process.exit(0);

// Chrome ranks whole sites. These sites are popular for reasons other than their
// daily game, so their rank says nothing about the game and is ignored.
const GENERAL_SITES = `merriam-webster.com chess.com lichess.org linkedin.com nytimes.com netflix.com
theguardian.com washingtonpost.com britannica.com sporcle.com theatlantic.com latimes.com thewordfinder.com
tryhardguides.com bostonglobe.com vulture.com azgames.io newyorker.com slate.com ted.com edhrec.com
sports-reference.com usatoday.com brainbashers.com jigsawexplorer.com`.split(/\s+/);
// Well-known games that live on those sites, placed by hand.
const WELL_KNOWN = {
  'NYT Wordle': 1000, 'NYT Connections': 1000, 'NYT Strands': 5000, 'LinkedIn - Queens': 10000,
  Quordle: 10000, Octordle: 10000, 'Immaculate Grid: Baseball': 50000,
};

async function get(url) {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`${res.status} from ${url}`);
  return Buffer.from(await res.arrayBuffer());
}

const tmp = mkdtempSync(join(tmpdir(), 'griddle-'));
try {
  console.log('Downloading games and screenshots (about 30 MB)...');
  writeFileSync(join(tmp, 'dles.tar.gz'), await get('https://codeload.github.com/aukspot/dles/tar.gz/HEAD'));
  execFileSync('tar', ['xzf', join(tmp, 'dles.tar.gz'), '-C', tmp, '--strip-components=1']);

  console.log('Downloading popularity ranks...');
  const csv = gunzipSync(await get('https://raw.githubusercontent.com/zakird/crux-top-lists/main/data/global/current.csv.gz'));
  const ranks = new Map();
  for (const line of csv.toString().split('\n')) {
    const cut = line.lastIndexOf(',');
    ranks.set(line.slice(0, cut), Number(line.slice(cut + 1)));
  }
  const popularity = (game) => {
    if (WELL_KNOWN[game.name]) return WELL_KNOWN[game.name];
    const { origin, hostname } = new URL(game.url);
    if (GENERAL_SITES.some((s) => hostname === s || hostname.endsWith('.' + s))) return undefined;
    return ranks.get(origin) || undefined;
  };

  const games = JSON.parse(readFileSync(join(tmp, 'src/lib/data/dles.json'), 'utf8'))
    .filter((g) => /^https?:\/\//.test(g.url))
    .map((g) => ({
      id: String(g.id),
      name: g.name.replace(/^(NYT |LinkedIn - )/, ''),
      url: g.url,
      desc: g.description,
      category: g.category,
      img: g.screenshot.replace(/^\//, ''),
      popularity: popularity(g),
    }));
  if (games.length < 100) throw new Error(`Only ${games.length} games found; keeping the current catalog`);

  mkdirSync(join(root, 'src/data'), { recursive: true });
  rmSync(shotsDir, { recursive: true, force: true });
  cpSync(join(tmp, 'static/screenshots'), shotsDir, { recursive: true });
  writeFileSync(catalogFile, '[\n' + games.map((g) => JSON.stringify(g)).join(',\n') + '\n]\n');
  console.log(`${games.length} games, ${games.filter((g) => g.popularity).length} with a popularity rank.`);
} finally {
  rmSync(tmp, { recursive: true, force: true });
}
