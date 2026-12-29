# Griddle

A personal home page for daily web games. Your most clicked games come first, and the more you play one, the bigger it gets.

```
npm install
npm run dev      # the first run downloads about 30 MB of screenshots
npm test
npm run build    # static site in dist/
npm run sync     # refresh the game list, screenshots and popularity
```

- **Your data** (games, clicks, pins, hidden games) lives in the browser's `localStorage`, separately for each browser and web address. Use "Hidden games and backup" to save or restore it.
- **Checkmarks** mean you opened the game today. Griddle can't see whether you finished it.
- **Popularity** is the Chrome traffic tier of the game's own site. Sites that are popular for other reasons are left out, and a few well-known games on them are placed by hand; both lists are in `scripts/sync.mjs`.
- **Games missing from the catalog** can be added in the app, or in `src/games.ts`.

## Sources

Game list and screenshots: [aukspot/dles](https://github.com/aukspot/dles) (GPL-3.0). Popularity: [crux-top-lists](https://github.com/zakird/crux-top-lists). Screenshots show other people's games, so check the licensing before making a public copy.
