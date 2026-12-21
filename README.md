<img src="assets/icon.svg" width="64" height="64" alt="">

# Halvsies

Cut it exactly in half with one swipe. Start with a map, and split it by something you can't see.

- **Daily**: five maps, the same for everyone, one cut each. "Split Japan by people", "Split the world by coal power". The first is by land, the last is the whole world. After the cut, dots show where everything really is.
- **Snacks**: five half-eaten snacks a day. The last one has a twist.
- **Countries**: the same idea with five countries a day, drawn equal-area, so half the shape is half the land.
- **Endless**: bad cuts drain the bar, cuts within 1.5% refill it. New tricks from the fourth snack, a boss every tenth.
- **Rush**: 30 seconds. Cuts within 5% count, worse ones cost 2 seconds, clean ones give 1 back.
- **Half time**, **Half song**: stop at exactly half of a stretch of time, or of a tune you just heard.
- Challenge links, stats, and packs: countries, animals, landmarks and letters are open, more food unlocks at daily streaks of 3, 7 and 14.
- In English, Spanish, Portuguese and French. It follows the browser's language; More games has a switch.
- Can be added to a phone's home screen, and works offline after the first visit.
- With the server: a table of countries, class rooms, "better than X% of players today", and everyone's cuts laid over each snack (needs five other players, and only after you finish).

On a keyboard: left/right turn the knife, up/down move it (hold Shift for fine steps), Enter cuts.

## Run it

**Just the game:** open `index.html`, or upload the folder to any static host. No build step, nothing to install.
Challenge links need a web address, so they are left out when you open the file directly. Rooms and percentages stay hidden without the server.

**With class rooms:** needs Node 24 or newer.

```
node server.js        # http://127.0.0.1:3000
node --test           # server tests
```

| Setting | Default | |
|---|---|---|
| `PORT` | `3000` | |
| `HOST` | `127.0.0.1` | Set to `0.0.0.0` on a real host |
| `DATA_DIR` | `./data` | Holds the database, so it needs a disk that persists |
| `TRUST_PROXY` | off | Set to `1` only behind a proxy that sets `X-Forwarded-For` |

## Visitor counts

Set `COUNTER` in `online.js` to a [GoatCounter](https://www.goatcounter.com) account name. It counts opens, people who came back on another day, and finished dailies, without cookies or ids. Empty means nothing is sent.

## What the server keeps

A hashed random id per browser, the country a player picks (only if they pick one), daily scores and where each cut went (deleted after 30 days), and each room member's three letters and snack (rooms are deleted after 90 unused days). No names, emails or accounts.

Scores are worked out in the browser. For the daily maps the server works the score out again from where the cuts went and refuses made-up ones, but someone who knows how could still have a program find a perfect cut. Snack and country scores can't be checked. The person who made a room can remove players.

## Files

- `splits.js`: the daily maps, how a day is picked, and the source list. Changing it, or the order in `maps.js`, changes the daily puzzles.
- `maps.js` and `countries.js` are generated, see below.
- `snacks.js`: drawings, colours, packs, bites, and the area maths. Changing the classic pack changes the daily snacks.
- `shapes.js`: countries, animals, landmarks, letters.
- `sense.js`: Half time and Half song. The tunes are old enough to be out of copyright and are synthesised.
- `game.js`: modes, scoring, input, animation. `store.js`: saved progress and stats. `screens.js`: stats, packs, room.
- `i18n.js`: the translations. New text needs a row here, or it stays in English.
- `sw.js`: offline play. A new file has to be added to its list, and to the one in `server.js`.
- `Dockerfile`: for hosts that run containers.
- `share.js`: challenge links and the results stripes. `sound.js`: synthesised sounds. `online.js` and `server.js`: rooms.

## Map data

186 maps: 74 countries by people and by what they have enough of (airports, earthquakes, volcanoes, World Heritage sites, power), plus the world. Every map is equal-area. Alaska, Hawaii, Antarctica and far-off islands are left out. Borders are Natural Earth's, which show who controls an area today: for example, Kashmir is split along the line of control, and Taiwan is not part of China's map. Pakistan, Ukraine, Russia, Morocco, Israel and Palestine have no map of their own yet, because of disputed borders.

| What | Source | Licence |
|---|---|---|
| People, by country | [WorldPop](https://www.worldpop.org) 2020 | CC BY 4.0 |
| People, worldwide | [Kontur Population](https://www.kontur.io) 2023 | CC BY 4.0 |
| GDP | [World Bank](https://data.worldbank.org) 2024, spread over each country by where its people live | CC BY 4.0 |
| Power stations | [WRI Global Power Plant Database](https://datasets.wri.org) 2021 | CC BY 4.0 |
| Earthquakes | [USGS](https://earthquake.usgs.gov) 1976 to 2025 | Public domain |
| Volcanoes, tornadoes | [NOAA](https://www.ngdc.noaa.gov/hazard/) | Public domain |
| Airports | [OurAirports](https://ourairports.com/data/) | Public domain |
| World Heritage sites | [Wikidata](https://www.wikidata.org) | CC0 |
| Outlines, cities | [Natural Earth](https://www.naturalearthdata.com) | Public domain |

The CC BY sources must stay credited. The game does that under More games, "Where the map numbers come from".

To rebuild: `tools/get-data.sh` downloads the sources (several hundred MB), then `tools/make-maps.mjs` writes both files. The notes at the top of each say what they need, and how to add countries without changing past or present dailies.

## Moving to another address

Change the two full addresses in `index.html` (the link preview needs them). Streaks and scores are saved per address, so players start again after a move.
