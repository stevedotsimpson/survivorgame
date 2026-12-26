# Tribal Vote v5.0
## 16–23-player Survivor-style game night

### Recommended installation: GitHub Pages (standalone)
1. On the existing tablet, use **Backup Game** and save the JSON. Keep a copy of the v4.0 build.
2. Extract this ZIP. Replace the contents of the existing GitHub Pages website with the extracted app files (index.html, app.js, styles.css, manifest.json, service-worker.js, both icons, spectator.html/css/js). README, tests and lan_server.py are optional for the GitHub upload; they are not needed for the standalone game. Do not put the main files inside an extra nested folder.
3. Keep the same GitHub Pages URL. Open it while online, close/reopen the installed PWA, and verify **Build v5.0** at the bottom. If the older service worker persists, close all tabs/app windows, reopen online and verify again; do not clear storage before backing up.
4. Start a fresh game with three tribes, 16–23 uniquely named contestants and the host PIN. Choose Start Guided Show Run.
5. The host tablet is the authority; normal play is local/offline after installation. No internet or server is required. Use the private stationary voting station. Back up regularly.

An in-progress pre-v5 guided game is deliberately not silently converted because the stages and merge have changed. Back it up, finish it using the previous build, or begin a new game. A pristine stage-zero v4 game can migrate; existing completed histories remain available. A backup from a different browser or origin can be restored using the app's Restore Game button.

### Show run — counts after each round
| Challenge | 16 | 17 | 18 | 19 | 20 | 21 | 22 | 23 |
|---|---:|---:|---:|---:|---:|---:|---:|---:|
| Battlefront |16|17|18|19|20|21|22|23|
| Tribal Recall |16|17|17|18|19|20|20|21|
| Tower of Power |16|16|16|17|18|18|18|19|
| Hidden Match |15|15|15|15|16|16|16|17|
| Think Different |14|14|14|14|14|14|14|15|
| Mind Meld |13|13|13|13|13|13|13|13|
| Eagle Eye |12|12|12|12|12|12|12|12|
| Tribal Shuffle |11|11|11|11|11|11|11|11|
| Merge |11|11|11|11|11|11|11|11|
| Minority Rules |10|10|10|10|10|10|10|10|
| Against the Clock |5|5|5|5|5|5|5|5|
| Ping Pong Pedestal |4|4|4|4|4|4|4|4|
| Final Stand |3|3|3|3|3|3|3|3|
| Final Tribal Council |1|1|1|1|1|1|1|1|

Battlefront never eliminates. For 16–17 starts, Recall is also advantage-only; winner gets 15 seconds' head start in Tower. For 16 starters, Tower winner sees one exact Hidden Match card/position privately, not a free point. All other cuts are as shown. Double tribal elimination = separate councils, one person from each losing tribe. No transition between separate councils. Imbalance of three triggers random reassignment; scheduled consolidation (14 for 16–22; 13 for 23) takes priority. Eagle Eye always occurs with two tribes and uses collaborative net score. After it the system forces 6–6 if needed; retain existing tribes if already equal. Merge at 11. All out players become jury.

### Updated controls
- Battlefront: private inputs, validation, locked allocation, host-led sequential territory/cup reveal and graphical scores. The reveal uses a search across territory orders to delay mathematical certainty. Tied top tribes replay with ten chips over three territories. Manual scoring fallback available.
- Recall: independent private layouts, ten-second debrief timer, finish ranks, Memory Advantage. No duplicate layouts.
- Tower: two sets per tribe, fixed rotation/base lock, five minutes; 5:15 clock when Recall advantage active (other tribes join at 5:00).
- Hidden Match: private 4×4 key, card/square placement, validate 0/1/2 correct, choose correct card, auto points and turns, final card credited. Twenty-second host-controlled attempt countdown. If a physical placement was made before the deadline but data entry is late, host decides validity; **End turn / timeout** explicitly passes the turn. Undo last attempt requires PIN and physical correction.
- Think Different: five categories, up to five answers; enter manual points per round, 45s countdown, car brands.
- Mind Meld: one common spoken chain, 2 or 3 tribes, randomized starting pair bank, 3 rounds max, 2 min/round and 5s attempt clock, sudden death. If sudden death times out, use a card draw. Words after the starter are spoken, not typed.
- Eagle Eye: 90s, team correct/incorrect score; if both perfect, record finish times. Optional host-only key image upload (PNG/JPEG <1.2 MB), or printed key. The original printable picture pair/key must be prepared separately.
- Shuffle: exactly six shots per tribe per round, alternate tribes, reverse opener, manual totals, poker chips.
- Minority Rules: private self-entry by player, one confirmed selection each, randomized order, locked counts only until host PIN reveal. 20-second discussion between rounds, five rounds, score automatically.
- Stopwatch: choose partners; enter disjoint pairs, lock ten times privately, reveal twist only after locking. Rematch exact tied pair, reveal results one pair at a time, eliminate five.
- Pedestal: mark out of challenge, simple endurance, last wins immunity; winner retains selection privilege after council.
- Final Stand: select two duelists, remaining two safe, shared single tower, one loser directly eliminated.
- Final Tribal Council: randomized pitch order and 60-second timers; anonymous jury ballots and existing historical tiebreak retained.

Timers are advisory host controls: no timer expiration by itself eliminates a player, confirms a score, or advances a round. Host can intervene before committing the results. Physical idols are managed by host: first expires at merge, second after final-five council; use existing post-vote idol screen, not valid at councils with <=3 participants.

### Optional separate TV spectator mode (LAN proof of concept)
The GitHub version is the simplest standalone mode. **Do not mirror the host tablet** because it displays private keys and player choices. The optional spectator is a separate public view.

For TV testing, copy the same extracted folder to a small Linux machine/container on your home LAN (e.g. Beelink Proxmox container). With Python 3 installed, run:

    python3 lan_server.py --port 8765

The terminal prints two URLs containing SERVER-IP. Substitute the container's LAN IP (e.g. 192.168.x.x), not the Proxmox management address unless actually hosting there. Keep server on your trusted home Wi-Fi/network; do not forward port 8765 to the internet. If the container has a firewall, allow only LAN clients. Keep the host token private. The token is generated each server restart, so re-open its newly printed host URL after restart.

On the **host tablet**, open the printed URL ending in /?host=...; on the **Galaxy S10**, open /spectator.html, rotate landscape, then mirror the S10 via Smart View to the Frame. Both clients must use the same local server address. The LAN session uses a different browser origin from GitHub Pages; create a fresh game in LAN mode or restore a JSON backup if transferring an existing game. Avoid administering two copies simultaneously.

The relay receives only explicit public snapshots (no answer key, secret allocations before reveal, private selections, unannounced times, PIN or raw council ballots). It holds only the latest public snapshot in memory. Host game state remains in the tablet's browser. Viewer polls and reconnects; heartbeat flags stale host data. If display/server drops, keep playing on tablet and announce results. On a local HTTP origin, Android may not support PWA installation/offline caching; use the browser while local service is running. Once host page is loaded, it can continue locally if TV/relay connection drops, but don't reload the local page while the hosting service is unreachable. The GitHub PWA is the fully offline fallback.

No changes to Proxmox or TV have been made from here. Local relay is tested via HTTP, but Samsung Smart View, actual Android and TV sizing/latency must be tested before game night. If needed, use GitHub standalone; the relay is entirely optional.

### Tests / limitations
Tests in tests/ are reproducible using Node and Python 3:
    node tests/test-v5.js
    python3 tests/test-lan-v5.py

Simulated full runs for all eight starting counts checked final roster, jury counts, advantage rounds, separate councils and transitions. Tests also exercised actual anonymous vote submission/reveal, reload, 7–5 forced rebalancing, Battlefront ties, Hidden Match one-correct handling and final point, private Minority Rules, stopwatch ties and peer reveal, live Shuffle and Mind Meld. HTTP relay tests checked authorization and public schema filtering. Chromium was attempted, but this environment has a launcher without the browser binary; tablet/TV rendering and install have not been visually verified. Before the party run a short dummy-name rehearsal; test every device, score entry and TV reconnect. Print the Battlefront boards and allocation slips and prepare exact ten-difference Eagle Eye assets separately. Default Ping Pong is simple endurance; Mind Meld uses a card draw if sudden death times out. Those two details were not expressly finalized.
