import { expect, test } from 'vitest';
import { CATALOG, STARTERS, type Game } from './games';
import * as S from './store';

const game = (id: string, more: Partial<Game> = {}): Game => ({ id, name: id, url: `https://${id}.com`, desc: '', category: 'Words', img: '', ...more });
const all = ['a', 'b', 'c', 'd'].map((id) => game(id));
const ids = (g: Game[]) => g.map((x) => x.id).join('');

test('the starters exist in the catalog', () => {
  const lib = S.library(S.initial(STARTERS), CATALOG);
  expect(lib.map((g) => g.name)).toEqual(['Wordle', '3 Letters 5 Words', 'Four Word Grid', 'Duotrigordle']);
});
test('sorts by clicks, then most recent, with pins first', () => {
  let s = S.initial(['a', 'b', 'c']);
  s = S.play(S.play(S.play(s, 'b', 1), 'b', 2), 'c', 3);
  expect(ids(S.library(s, all))).toBe('bca');
  s = S.play(s, 'a', 9);
  expect(ids(S.library(s, all))).toBe('bac');
  expect(ids(S.library(S.patch(s, 'c', { pinned: true }), all))).toBe('cba');
});
test('hiding keeps the count; removing and re-adding does too', () => {
  let s = S.play(S.initial(['a', 'b']), 'a', 1);
  s = S.patch(s, 'a', { hidden: true });
  expect(ids(S.library(s, all))).toBe('b');
  expect(ids(S.hidden(s, all))).toBe('a');
  s = S.add(S.remove(s, 'a'), 'a');
  expect(S.entry(s, 'a').plays).toBe(1);
  expect(ids(S.library(s, all))).toBe('ab');
});
test('popular skips owned, dismissed, unranked and repeat sites', () => {
  const list = [game('a', { popularity: 1 }), game('b', { popularity: 5 }), game('c', { popularity: 2 }), game('d'), game('e', { popularity: 9, url: 'https://b.com/2' }), game('f', { popularity: 7 })];
  expect(ids(S.popular(S.dismiss(S.initial(['a']), 'c'), list, 9))).toBe('bf');
});
test('the daily pick lasts all day, survives being added, and avoids repeats', () => {
  const noon = new Date(2026, 11, 28, 12).getTime(), day = 864e5;
  let s = S.withPick(S.initial(['a']), all, noon, () => 0);
  expect(s.pick?.id).toBe('b');
  s = S.withPick(S.add(s, 'b'), all, noon + 36e5, () => 0.99);
  expect(s.pick?.id).toBe('b');
  s = S.withPick(s, all, noon + day, () => 0);
  expect(s.pick?.id).toBe('c');
  expect(S.withPick(S.dismiss(s, 'c'), all, noon + day, () => 0).pick?.id).toBe('d');
  expect(S.withPick(S.initial(['a', 'b', 'c', 'd']), all, noon).pick).toBeNull();
});
test('parse round-trips, and rejects foreign or unsafe data', () => {
  const s = S.addCustom(S.initial(['a']), game('x', { category: 'Yours' }));
  expect(S.parse(JSON.parse(JSON.stringify(s)))).toEqual(s);
  expect(S.parse({ hello: 1 })).toBeNull();
  expect(S.parse(null)).toBeNull();
  const bad = S.parse({ ...s, custom: [game('y', { url: 'javascript:alert(1)' })], entries: { a: { plays: '<b>' } } });
  expect(bad?.custom).toEqual([]);
  expect(bad?.entries.a?.plays).toBe(0);
});
test('search ranks name matches first', () => {
  expect(S.search(CATALOG, 'duotrig', 5)[0]?.name).toBe('Duotrigordle');
  expect(S.search(CATALOG, '  ', 5)).toEqual([]);
});
test('links compare without www, scheme or trailing slash', () => {
  expect(S.urlKey('http://www.waffle.net/daily/')).toBe(S.urlKey('https://waffle.net/daily'));
});
