# Where we are

Last updated: 22 December 2026

Halvsies is a browser game: cut things exactly in half with one swipe. It is playable from start to finish. It is online at https://danboy909.github.io/halvsies/, without the optional server. Pushing to `main` updates it.

How to run it, what each file does and where the map data comes from are in [README.md](README.md).

## Done

- **Daily maps**, the main game: five maps a day, split by land, people, airports, coal power and so on. 112 maps, 35 countries plus the world.
- **More games**: daily snacks, daily countries, endless, rush, half time, half song.
- **Sharing**: challenge links.
- **Progress**: streaks, stats, snack packs that unlock.
- **Optional server**: class rooms, "better than X% of players", and everyone's cuts laid over yours.

## Decisions so far

- Look: minimal and blocky. Black page, one big card, flat solid colours, huge numbers.
- Maps are the main daily. Snacks moved under More games.
- Only open data we can name and credit. Wind and hydro power were dropped because the data undercounted China.
- No build step. The game also works by opening `index.html`.
- New concepts get pitched before they get built.

## Tested

- Full play-throughs in Chrome at laptop (1280x860) and phone (375x667) sizes.
- Challenge links, rooms and the crowd view against a local server with made-up players.
- Sideways phone sizes in Chrome (660x280 to 930x370), with simulated touch.
- Upright play on a real iPhone: fit and readability are fine.
- Six server tests pass (`node --test`).

## Not tested

- Safari, Firefox and Android phones.
- On a real iPhone, still to confirm: sound with silent mode on, swipes from the screen edge, the sideways layout.
- Real players, so the scoring and difficulty are a best guess.

## Known limits

- Population figures are estimates. Power station data is from 2021.
- The money map spreads each country's GDP by where its people live.
- Alaska, Hawaii, Antarctica and far-off islands are left out.
- iPhone browsers don't let web pages vibrate. Android ones do.
- Scores are worked out in the browser, so a determined cheater could send a fake one.
- Changing `splits.js`, or rebuilding `maps.js`, can change the daily puzzles, including today's.

## Next

1. Try it on a real phone and in Safari, with the sound on.
2. Send it to a few friends, then adjust scoring and questions from what they say.
3. If people want to compete, add the server for rooms and percentages. It needs a host that runs Node 24 and has a disk that persists.
