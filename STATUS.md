# Where we are

Last updated: 22 December 2026

Splitude is a browser game: cut things exactly in half with one swipe. It is playable from start to finish. It is online at https://danboy909.github.io/halvsies/, without the optional server. Pushing to `main` updates it.

How to run it, what each file does and where the map data comes from are in [README.md](README.md).

## Done

- **Daily maps**, the main game: five maps a day, split by land, people, airports, coal power and so on. 186 maps, 74 countries plus the world. 37 countries join from daily 3 (23 December 2026), India and China from daily 4.
- **More games**: daily snacks, daily countries, endless, rush, half time, half song.
- **Sharing**: challenge links.
- **Progress**: streaks, stats, snack packs that unlock.
- **Languages**: English, Spanish, Portuguese, French.
- **Link preview, home-screen app, offline play**.
- **Optional server**: country table, checked map scores, class rooms, "better than X% of players", and everyone's cuts laid over yours.

## Decisions so far

- Look: minimal and blocky. Black page, one big card, flat solid colours, huge numbers.
- Maps are the main daily. Snacks moved under More games.
- Only open data we can name and credit. Wind and hydro power were dropped because the data undercounted China.
- Renamed from Halvsies to Splitude on 22 December 2026, because an iPhone game called "Halvsies: Slice Puzzle" has nearly the same idea. The web address, the repo and the hidden storage keys keep the old name until the move to the new domain; changing the keys would wipe everyone's streaks.
- No build step. The game also works by opening `index.html`.
- New concepts get pitched before they get built.

## Tested

- Full play-throughs in Chrome at laptop (1280x860) and phone (375x667) sizes.
- Challenge links, rooms and the crowd view against a local server with made-up players.
- Sideways phone sizes in Chrome (660x280 to 930x370), with simulated touch.
- Upright play on a real iPhone: fit and readability are fine.
- Every screen in Spanish, Portuguese and French, for leftover English.
- The server and the browser agree on map scores (40 cuts over 8 days).
- Offline play in Chrome.
- Seven server tests pass (`node --test`).

## Not tested

- Safari, Firefox and Android phones.
- On a real iPhone, still to confirm: sound with silent mode on, swipes from the screen edge, the sideways layout.
- The translations have not been read by native speakers.
- The Dockerfile has not been built, and the link preview has not been seen in a real chat app.
- Real players, so the scoring and difficulty are a best guess.

## Known limits

- Population figures are estimates. Power station data is from 2021.
- The money map spreads each country's GDP by where its people live.
- Alaska, Hawaii, Antarctica and far-off islands are left out.
- iPhone browsers don't let web pages vibrate. Android ones do.
- Borders show who controls an area today. India has legal rules about how its map is shown, and this outline doesn't follow them.
- Other countries with disputed borders (Pakistan, Ukraine, Russia, Morocco, Israel, Palestine) have no map yet. How to draw them is still to be decided.
- Scores are worked out in the browser. The server checks map scores, not the other games.
- Changing `splits.js`, or rebuilding `maps.js`, can change the daily puzzles, including today's.

## Next

1. Try it on a real phone and in Safari, with the sound on.
2. Send it to a few friends, then adjust scoring and questions from what they say.
3. Buy a domain, before sharing widely: streaks are saved per address.
4. Add cookie-free visitor counts. The code is ready: it needs a GoatCounter account name in `online.js`.
5. If people want to compete, add the server for the country table, rooms and percentages. It needs a host that runs Node 24 and has a disk that persists.
