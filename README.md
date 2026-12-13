# Pusula Arena

[![Pusula Arena artwork with Atlas, Runa and Volta](docs/card.jpg)](https://cxkki.github.io/pusula-arena/)

**[Play now](https://cxkki.github.io/pusula-arena/)** · **[Online VS](https://cxkki.github.io/pusula-arena/#online)** · [Game stats](https://cxkki.github.io/pusula-arena/stats/) · [Two players, one keyboard](https://cxkki.github.io/pusula-arena/#duel) · [Watch 15 seconds of gameplay](https://github.com/cxkki/pusula-arena/releases/download/v1.4.0/Pusula-Arena.mp4) · [Download the game](https://github.com/cxkki/pusula-arena/releases/latest)

Can you keep the harbor standing through six waves? Pick one of 15 pirates. Try pulling a crowd into Runa’s whirlwind, trapping a rival in Piko’s vines or timing Volta’s shield to absorb a heavy hit. In a duel, the first player to win two rounds takes the match.

Pusula Arena is a free, open-source 3D fighting game built with Three.js. It runs in a WebGL 2 browser without a game account. English is the default, with 20 interface languages available. [How the game was made](MAKING-OF.md) covers the AI tools, 3D models, audio, credits and limitations.

![Volta landing Arc Beam on Runa during a practice match](specials.png)

## Play

* [Open the game](https://cxkki.github.io/pusula-arena/) or download **Pusula-Arena.html** from [Releases](https://github.com/cxkki/pusula-arena/releases/latest) and open it offline. A move or an attack starts the clock. Escape opens the difficulty and motion settings.
* Press **C** or select **Captains** to change captains. Select the **Captain** or **Opponent** panel above the portraits to assign either fighter. Changes take effect when you start a fresh match.
* Press **V** or select **Raid** to start a single-player raid. Pick a captain, choose a difficulty and press **Start raid**.
* For two players on one computer, select **Online VS → Shared keyboard** on the website or **Duel → Shared keyboard** offline. Select **Choose captains** to change the lineup.

## Online VS

[Open the online lobby](https://cxkki.github.io/pusula-arena/#online) on each device. Pick a captain or leave the selection on Auto. Each player uses the solo controls on their own keyboard or touchscreen.

* **Quick match** pairs you with another person looking for a duel. Keep the tab open while you wait. When no one else is searching, you can switch to a private room.
* **Create private room** gives you a six-character code and a **Copy room link** button. Send either to your friend. The link fills in the code so they can pick a captain before selecting **Join**. Anyone with the code can take the open slot.
* The match starts with a three-second countdown. Win two rounds to win the duel. Both players must agree to a rematch. Closing the tab or leaving the duel ends the room.

This is casual browser-to-browser play. The game contacts [PeerJS Cloud](https://peerjs.com/server/getting-started) for matchmaking only after you select an online action. WebRTC uses connection services to find a route and can expose your IP address to your opponent. There is no camera or microphone access. Connection speed, restrictive networks and service availability can affect play. If a connection fails, try another network or [share a keyboard](https://cxkki.github.io/pusula-arena/#duel).

## Game stats

The [stats page](https://cxkki.github.io/pusula-arena/stats/) shows cumulative totals for the public game since December 13, 2026. It refreshes every minute while visible. Opening the stats page alone leaves the totals unchanged.

* **Visitors** counts browsers that opened the game in a visible tab.
* **Players** counts visiting browsers where someone used a gameplay control during a match. Menus and automatic starts do not qualify. Two players sharing one keyboard count once.
* **Play rate** is the percentage of visiting browsers that played.

Two flags in local storage prevent repeat counts after a reload or a new match. These figures are estimates. One person can use several devices, clear storage or share a browser. Blocked requests and unavailable storage can leave visits out. Public counters can also receive extra requests. The figures cannot tell you how many people are online right now.

The game uses [Abacus](https://v2.jasoncameron.dev/abacus/) for two public totals. The service receives the IP address and standard request headers. Counter requests omit cookies and referrers and carry no player ID, scores or input history. [Play without incrementing the totals](https://cxkki.github.io/pusula-arena/?no-count) to read them only. Offline games, local servers and forks of the game make no counter requests.

## Optional local server

The website works without installing a server. For local matches with a separate authoritative Node.js server, build from source using the [development instructions](#development) first.

* For two browser sessions, run **Play Duel.cmd** on Windows with Node.js 20+ installed. The launcher checks or starts a loopback server and opens the lobby. Alternatively, run `node duel.cjs` and go to [the local game](http://127.0.0.1:4173/).
* Use **Quick match** in both sessions, or **Create private room** in one and open the room link in the other. Use **Choose captain** in each lobby before connecting for a custom lineup. A guest who opens a room link joins immediately with the default second captain. To pick a captain first, open the main lobby and enter the six-character room code there. A room closes when either player leaves. Rematches require both players to accept.

The default launcher binds only to 127.0.0.1. The invitation works on the same computer. No game, account, or repository is published by the launcher. The launcher service exits after one hour without a connected room or a new page request. The manual server runs until stopped.

## Language and personal bests

Use the globe at the lower right, or **Esc → Language**, to switch immediately. The 20 text languages are English, Turkish, Arabic, Brazilian Portuguese, Czech, Dutch, French, German, Indonesian, Italian, Japanese, Korean, Polish, Romanian, Russian, Simplified Chinese, Spanish, Swedish, Ukrainian and Vietnamese. The original captain names and short voice clips stay the same. The interface and dictionaries are embedded for offline use.

A star by each fighter's Gear controls shows their running score. **Esc** shows your personal best. Scores carry across rounds and raid waves, then reset on a fresh match. The round counter determines the duel winner.

| Action | Points |
| --- | ---: |
| Remove 1 health from a target | 10 |
| Continue a combo | +5 for the second hit, +10 for the third, and so on |
| Knock out an opponent | 100 |
| Win a round or clear a wave | 250 |

Damage beyond the target's remaining health awards no points. A first hit for 11 health earns 110 points. Only your own performance counts toward your local record, except on a shared keyboard where the higher score counts.

Practice, raids, shared-keyboard duels and network duels each have a separate best score. Your device stores the language and these records in the browser's local storage. Direct file play and loopback play use separate browser storage. When storage is unavailable, the current page keeps your records until closed or refreshed.

## Controls

| Move | Solo, network or first player | Second player on one keyboard |
| --- | --- | --- |
| Move | WASD | Arrow keys |
| Jump | Space | Enter |
| Primary attack | Q or left click | I |
| Multi-hit skill | E | O |
| Area skill | R | P |
| Dash | Left Shift or right click | Right Shift |
| Select Gear 1, 2, 3, 4 | 1, 2, 3, 4 | 7, 8, 9, 0 or numpad 1–4 |

In solo and network play the arrow keys also move your fighter. On touchscreens, use the joystick, jump button, and four ability icons. Auto-facing keeps attacks directed at the opponent. A dash avoids contact, a jump evades ground attacks, and idle time restores energy. In a network match, opening the menu does not stop the clock.

## The harbor raid

The six waves contain 1, 2, 2, 2, 3 and 1 opponents. Defeat all 11 to win. Each wave lasts up to 90 seconds. Between waves, you recover up to 30 health, full energy and all cooldowns. Knockout or timeout ends a run. The next wave always starts after a short countdown.

The nearest living enemy is automatically selected. A gold marker identifies that enemy in a group, and the top-right display tracks their health. R hits nearby enemies on the ground. Runa can sweep a group, Volta can hit enemies in a line, and Fırtına can chain lightning between targets. Enemies stagger their attacks. Fırtına has 210 health in the finale, moves to heavy attacks at 140 and favors rapid attacks at 70. Her normal selectable form uses the same standard health as the other captains.

![Mira facing Kızıl, Sis and Resif](raid.png)

## Captains

The selection screen shows the active trait and the three moves for the highlighted captain. The same rules apply to practice, raids and duels. If a duel runs out of time, the fighter with the higher percentage of remaining health wins.

| Captain | Q | E | R | How to play |
| --- | --- | --- | --- | --- |
| Atlas | Stretch Punch | Rapid Flurry | Shockwave | Reach across the dock with Q and close in for R. |
| Kor | Ember Kick | Fire Rush | Inferno | Leave enemies burning after E and R. |
| Mira | Star Flash | Prism Dance | Nova | Land hits to restore energy. Run 15% faster. |
| Bora | Wave Crest | Riptide | Tsunami | Push targets back and dash 18% farther. |
| Lale | Rose Petal | Blossom | Spring Heal | Recover health on E and R hits. Regenerate energy 20% faster. |
| Kaya | Boulder | Rock Split | Earthquake | Stagger targets with heavy hits. Start with 112 HP. |
| Yosun | Vine Pull | Kelp Coil | Undertow | Pull enemies close. Each E contact deals one extra damage. |
| Ayaz | Ice Shard | Blizzard | Deep Freeze | Slow opponents. Q takes 15% less time. |
| Kızıl | Flare | Siphon | Solar Drain | Drain energy. R deals 15% extra damage. |
| Sis | Mist Step | Mirage | Vanish | Evade hits with a brief veil. Jump impulse increases 10%. |
| Resif | Coral Spike | Reef Rush | Shell Guard | Gain a shield and take 25% less knockback. |
| Fırtına | Chain Bolt | Storm Surge | Sky Lift | Chain lightning and launch enemies. Q reaches 12% farther. |
| Runa | Crescent | Triple Arc | Whirlwind | Run 10% faster. Sweep groups and pull them into a four-hit vortex. |
| Piko | Star Seed | Seed Rain | Wild Vines | Lead distant targets with travelling seeds. Slow them with R. Regenerate energy 12% faster. |
| Volta | Arc Beam | Overdrive | Force Field | Line up enemies and fire six electric pulses with E. R absorbs up to 14 damage for three seconds. Start with 108 HP. |

![Captain selection](crew.png)

## Gear and voices

Select a form using the buttons under your health bar or the keys above. Both players can choose a form during the countdown. Gears 2 through 4 share one 12-second timer. Returning to Gear 1 starts a five-second recharge. Switching forms keeps the remaining time. An attack uses the form it started in. The following damage examples are for Atlas.

| Gear | Specialty | Punch damage | Slam damage |
| --- | --- | ---: | ---: |
| 1 · Balance | Standard movement | 11 | 28 |
| 2 · Speed | Faster movement and shorter recovery | 11 | 28 |
| 3 · Giant fist | Longer reach and heavy hits | 19 | 42 |
| 4 · Storm | Rapid flurry, increased reach and power | 15 | 36 |

The 15 captains share 25 recorded combat cries and creature sounds. Every captain has a selection of takes, pitch and effects. The sounds have no spoken dialogue. Repeated inputs are throttled to leave room for ability cues. Damage, Gear and attack timing shape the mix. Use **Esc → Character voices** to disable voices independently of other audio. Three contact sounds and two transformation effects supplement the character performances. All 30 recordings work offline. See [recording credits and original sources](assets/performances/CREDITS.md).

## Blender and lighting

Use **T**, the sky icon, or **Esc → Sky** to crossfade between daylight, sunset and moonlight. The sky, wave reflections, building windows, lanterns and rim lighting respond to the same setting. This preference is local to each player. The flying dragon is background scenery.

Three editable Blender scenes ship in `scenes/`. Their Python generators live in `blender/`. The dragon's UV coordinate follows its spine so a vertex shader can move its scales, fins and tail together. The dock includes brass inlays and two lanterns. The cloud texture comes from a 3072 × 768 Cycles render. Gameplay uses the exported GLBs and PNG embedded in the HTML. Blender is only needed to regenerate art.

To reproduce the exports with Blender 5.3, run these commands from the project root. They write working copies under `blender/` and replace the game exports. Save any manual edits separately first.

```sh
blender --background --factory-startup --threads 2 --python-exit-code 1 --python blender/dragon.py
blender --background --factory-startup --threads 2 --python-exit-code 1 --python blender/dock.py
blender --background --factory-startup --threads 2 --python-exit-code 1 --python blender/sky.py
npm run build
```

## Development

Use Node.js 20+ and npm. From the project root, run the following commands.

```sh
npm ci
npm run build
npm test
npm start
```

* `npm run build` bundles all game code, fonts, SVGs and licenses into the standalone HTML and builds the Node server in `duel.cjs`. The same HTML is written to `docs/index.html` for GitHub Pages. Restart the server after rebuilding.
* `npm test` covers gameplay, WebSocket duels, roster, wave progression, character poses and glTF validation. `npm run check` exercises the browser UI, two browsers, recorded voice playback and a complete raid, new captain controls and projectile timing with Playwright and an installed Chrome browser. Set the CHANNEL environment variable to msedge to use Edge. Tests run headlessly on loopback or from a local file. The language check exercises all dictionaries at four viewport sizes and verifies that the language and high scores survive a reload.
* `node qa/preview.mjs` captures the game at the first punch impact. `npm run format` formats the JS and CSS sources.
* `npm run card` renders the share image using the portrait SVGs and fonts. `npm run pages` tests static hosting in a headless browser. `npm run pages -- --live` compares the public game, stats page and card byte for byte with the local files, plays a test match and reads the totals.
* `npm run build` also generates `docs/stats/index.html`. Run `npm run audience` to test counting, touch controls, multiple tabs, opt-out and service failures using local fixtures. Automated checks never increment the public counters.
* `node qa/reel.mjs` records a 15-second, HUD-free showcase with scripted inputs and the game sound engine. It requires FFmpeg with libx264 and AAC support.
* `src/peer-duel.js` opens an ordered WebRTC data channel on GitHub Pages. The waiting browser hosts the clock. In `src/duel-sync.js` the host validates both players’ inputs and sends two frames per batch. Both browsers run `src/rules.js` at 60 Hz and render from local snapshots at 20 Hz. A host controls timing, so this mode is intended for casual matches.
* `npm run online` uses real signalling and two separate browser processes to check private invites, scoring, powers, touch controls, disconnects and an isolated quick-match queue. `npm run online -- --live` checks a private room on the published site without entering the public queue.
* The optional Node server holds rooms in memory, validates inputs, assigns slots and sends authoritative state via WebSocket at `/duel`. Its rooms are separate from the website. The game has no accounts, global leaderboard or server-side player profiles.

## License

The project's original code and artwork are released under the [MIT license](LICENSE). Three.js, PeerJS and ws are MIT-licensed. Lilita One and Nunito Sans are distributed under the SIL Open Font License. Their license texts and dependency notices are included in the applicable compiled files. The models, textures, animations, illustrations and synthesized Web Audio effects are authored locally. The [embedded audio recordings](assets/performances/CREDITS.md) are CC0.

