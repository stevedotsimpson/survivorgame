# Tribal Vote v5.4 — adaptive attendance schedule
## 14–23-player Survivor-style game night

### Recommended for your existing Beelink / Proxmox LAN setup

Use the same Debian container and the same port (8765). No new services, packages, network or TV changes are needed.

1. On the tablet, **Backup Game** first. Keep the previous version ZIP and backup. Start the actual event as a fresh v5.4 game so all award tracking is available from the opening challenge.
2. Extract the ZIP on your PC. Upload its files at the root of the existing GitHub repository. Only app.js, service-worker.js, README.md and tests/test-v5.js changed from v5.3; lan_server.py and spectator assets are identical. You may upload the entire extracted folder or just the changed files.
3. If v5.2 is running, leave that server running. Open a separate shell in the same container, then:

       cd /opt/tribal-vote
       git pull --ff-only

   Do not start another Python server. If Git reports local modifications or a conflict, stop rather than force-resetting. If you are updating from a build older than v5.2 or changed the Python relay separately, stop and restart the Python process to load the required v5.2 relay. A restart generates a new host key.
4. Refresh the tablet and Samsung Frame browser. If keeping the original v5.2 process running, the existing host access key and TV address stay unchanged. Verify the tablet footer says Build v5.4. Close any other host tabs to avoid competing public updates.
5. Start a fresh game and run a dummy-name rehearsal before the party. The LAN browser state stays under the same origin. Existing v5.2 and v5.3 saves retain their previous challenge schedule, so an in-progress game will not unexpectedly change elimination counts; start a new game to use the revised schedule. Do not clear browser storage before backing it up.

### What's new in v5.4

- **14 players:** start 5–5–4. Battlefront, Tower and Eagle Eye are advantage-only; Recall, Hidden Match and Tribal Shuffle each eliminate one. Consolidate into two tribes of six after Hidden Match. Think Different and Mind Meld are automatically omitted. Confirm Eagle Eye scores, optionally reveal the answer key, then Continue to Tribal Shuffle without a council.
- **15 players:** start 5–5–5. Same shortened tribal schedule, except Eagle Eye eliminates one player. Consolidate at 13 after Hidden Match, then balance to 6–6 before Tribal Shuffle. Battlefront and Tower are advantage-only.
- **Eagle Eye advantage (14 only):** the winning tribe shoots second each round in Tribal Shuffle (the final shot in both). Both tribes still take exactly six shots per round. If Eagle Eye is skipped, normal alternating starting order applies.
- The 14/15 runs have ten challenges plus the Final Tribal Council. Both merge at 11 and follow the existing individual phase. All 16–23-player runs retain the v5.3 format.
- The actual relay is unchanged. A running v5.2/v5.3 relay keeps its host token during the update. All ten possible start counts were simulated to the final jury vote. The new Eagle Eye review, reveal, correction, resume, skips and two-round last-shot order were tested.

### Included v5.3 improvements

- **16 players:** Battlefront, Tower of Power, and Mind Meld are advantage-only. Tribal Recall, Hidden Match, Think Different, Eagle Eye and Tribal Shuffle each eliminate one player. Consolidate from three tribes into two at 13 players, after Think Different and before Mind Meld.
- **17 players:** Battlefront and Tower of Power are advantage-only. Tribal Recall now eliminates one. Consolidate at 14, after Think Different.
- **18–23 players:** unchanged v5.2 schedule.
- A Mind Meld advantage winner receives a 10-second head start in Eagle Eye. The timer is 1:40; the winning tribe starts first, the other begins at 1:30, and both stop at 0:00. If Mind Meld is skipped, Eagle Eye is the usual 90 seconds. The host and spectator include the start instructions.
- A Tower advantage winner privately learns one card/position at the beginning of Hidden Match and can use that knowledge on any turn before another tribe matches the card. Normal placement rules still apply.
- Host PIN can skip any advantage-only stage (including Mind Meld on a 16-player start), but never a scheduled elimination. All existing scoring, voting, jury, answer-key reveal, and spectator logic are retained.
- The relay file is byte-for-byte identical to v5.2; a running v5.2 relay can serve the updated files immediately without a restart. All eight start counts and the live Mind Meld advantage, skip, tie, consolidated sizes, timer, and prior save compatibility have automated tests.

### What's new in v5.2

- **Eagle Eye answer reveal:** load your separate annotated PNG/JPEG privately during the opening tribe lobby or at Eagle Eye (up to 1.2 MB). Do not upload the actual puzzle key to the GitHub repository. It is saved locally for this game and remains private during play and calculation. Collect both physical sheets, enter correct/incorrect scores, resolve any tie, and tap Confirm Result. Then tap **Reveal Answer Key on TV**; the spectator display fills the screen with the marked image. Tap Hide, Begin Next Tribal Council or Continue to Tribal Shuffle to remove the image. No answer image is sent before an explicit post-confirmation reveal. If you forget to load one beforehand, you can still upload it from the confirmed-results screen or use your printed copy.
- **Optional advantage-game skips:** the host may PIN-confirm Skip Advantage Challenge only when a stage has zero scheduled eliminations (in fresh v5.4 games, Battlefront for all groups, Tower for 14–17, Mind Meld for 16, and Eagle Eye for 14). No winner or advantage is awarded, and the normal challenge order and elimination counts are preserved. Skips appear in the recap. Elimination challenges cannot be skipped.
- Updated TV relay accepts the explicitly revealed answer image only, publishes a small versioned image URL instead of embedding the image in each viewer poll, and discards the bytes when the reveal ends. The image route is uncached. The separate host and spectator pages, automatic public updates, and all existing council/game logic remain unchanged.

### Included v5.1 rehearsal improvements

- Opening tribe membership splash on TV and host, then host advances to Battlefront; Battlefront visibly identifies itself as advantage-only.
- Hidden Match starts a shared 15-minute clock when setup completes. The current confirmed points stand at expiry or host-confirmed early end. Incomplete placements score zero. Each submitted two-card attempt adds one guess to that tribe (not the identification step). TV shows a fixed 4×4 board, confirmed ranks/suits, tribe-coloured ownership, guess counts and live score; unconfirmed placements and hidden keys stay private until the end. Manual scoring fallback still requires physical scoring.
- Think Different includes private searchable answer pools, exact sources, and synonyms. Europe follows UN M49 independent states with a game-specific UK alias group (United Kingdom, UK, Great Britain, Britain, England, Scotland, Wales, Northern Ireland); Holy See/Vatican City/Vatican are equivalent. Vehicle makes use the May 21, 2025 Natural Resources Canada guide, including electric makes. Household appliances are a closed host game list derived from Statistics Canada NAPCS examples with explicit practical aliases, not a claim that every real appliance is listed. Months and provinces/territories use Government of Canada references. The TV identifies the authority but never receives the answers. Host still manually scores the exclusive answers.
- Eagle Eye: shared 90-second timer, hands raised and sheets collected on completion, others continue. Record correct and incorrect marks manually; ties use observed finish order or physical card draw. No finish-time inputs. Upload the separately prepared answer key for private scoring and optional post-confirmation TV reveal, or use a printed copy.
- Against the Clock: choose and lock all five pairs, then check physical stopwatches matchup by matchup. Select the winner, confirm immediate elimination of the loser, and automatically advance after all five. Exact ties replay the pair. No electronic time entry, grand reveal or council. Pairing correction is available before any result.
- Ping Pong Pedestal is individual immunity; winner votes but is excluded from ballots and rocks. Final five is the last opportunity to play an idol; no idol protection at final four. Host remains responsible for physical idol ownership, transfer and expiration.
- PIN-protected Skip Voter/Restore Voter on each elimination ballot, revote and final jury vote. Skipped voters are omitted from that ballot's denominator and still eligible targets if not immune. Restore before revealing. If no ballot has been cast, keep at least one voter available instead of revealing an empty vote. No tracked grace periods or fixed breaks. Minority Rules also has PIN-protected skips; skipped players receive zero that round and can return in later rounds.
- Correct submitted/eligible vote counter on TV including revotes. Correct deadlocked rock draw pool: exclude second-tied players, those protected by immunity/idols, previously locked eliminations and anyone outside council. Only one eligible player is automatically selected for elimination (host confirms). If there are insufficient eligible rock drawers, use physical lowest-card fallback among tied players for remaining places.
- Post-game host-led TV slideshow: winner and jury totals, game awards (no Bridesmaid), challenge/tribe milestones, final standings, optional individual profiles. Tied awards are shared and conditional awards appear only when their criteria occur. Vote-side awards count at most one successful vote per council (votes for a player ultimately voted out; exclude rock/card elimination). Successful voting streaks count consecutive attended councils. Challenge wins include direct duel wins; top tied tribal scores share credit if both tribes are winners and neither loses the tiebreak. Idol Magician credits the player protected by an idol, as physical idol owners are not tracked by software.
- Current council temporarily retains voter-to-selection mappings locally only for computing award counters after resolution. Completed council history retains anonymous totals and cumulative per-player award stats, not individual ballot mappings. Jury choices never require a persistent identity-to-choice mapping. Keep backups private (especially if created mid-vote). Only explicit public fields and the current review slide go to the LAN relay.

### Alternative: GitHub Pages (standalone)
1. On the existing tablet, use **Backup Game** and save the JSON. Keep a copy of the v4.0 build.
2. Extract this ZIP. Replace the contents of the existing GitHub Pages website with the extracted app files (index.html, app.js, styles.css, manifest.json, service-worker.js, both icons, spectator.html/css/js). README, tests and lan_server.py are optional for the GitHub upload; they are not needed for the standalone game. Do not put the main files inside an extra nested folder.
3. Keep the same GitHub Pages URL. Open it while online, close/reopen the installed PWA, and verify **Build v5.4** at the bottom. If the older service worker persists, close all tabs/app windows, reopen online and verify again; do not clear storage before backing up.
4. Start a fresh game with three tribes, 14–23 uniquely named contestants and the host PIN. Choose Start Guided Show Run.
5. The host tablet is the authority; normal play is local/offline after installation. No internet or server is required. Use the private stationary voting station. Back up regularly.

An in-progress pre-v5 guided game is deliberately not silently converted because the stages and merge have changed. Back it up, finish it using the previous build, or begin a new game. A pristine stage-zero v4 game can migrate; existing completed histories remain available. A backup from a different browser or origin can be restored using the app's Restore Game button.

### Show run — counts after each round
| Challenge | 14 | 15 | 16 | 17 | 18 | 19 | 20 | 21 | 22 | 23 |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| Battlefront |14|15|16|17|18|19|20|21|22|23|
| Tribal Recall |13|14|15|16|17|18|19|20|20|21|
| Tower of Power |13|14|15|16|16|17|18|18|18|19|
| Hidden Match |12|13|14|15|15|15|16|16|16|17|
| Think Different |—|—|13|14|14|14|14|14|14|15|
| Mind Meld |—|—|13|13|13|13|13|13|13|13|
| Eagle Eye |12|12|12|12|12|12|12|12|12|12|
| Tribal Shuffle |11|11|11|11|11|11|11|11|11|11|
| Merge |11|11|11|11|11|11|11|11|11|11|
| Minority Rules |10|10|10|10|10|10|10|10|10|10|
| Against the Clock |5|5|5|5|5|5|5|5|5|5|
| Ping Pong Pedestal |4|4|4|4|4|4|4|4|4|4|
| Final Stand |3|3|3|3|3|3|3|3|3|3|
| Final Tribal Council |1|1|1|1|1|1|1|1|1|1|

— = omitted for the smaller group. The 14-player Eagle Eye is advantage-only.

Battlefront never eliminates. For 14–17 starts, Tower is advantage-only; winner sees one exact Hidden Match card/position privately, not a free point. For 16 starters, Mind Meld is advantage-only and its winner starts Eagle Eye ten seconds earlier. All other cuts are as shown. Double tribal elimination = separate councils, one person from each losing tribe. No transition between separate councils. Imbalance of three triggers random reassignment; scheduled consolidation (12 for 14; 13 for 15, 16 and 23; 14 for 17–22) takes priority. Eagle Eye always occurs with two tribes and uses collaborative net score. After it the system forces 6–6 if needed; retain existing tribes if already equal. Merge at 11. All out players become jury.

### Updated controls
- Battlefront: private inputs, validation, locked allocation, host-led sequential territory/cup reveal and graphical scores. The reveal uses a search across territory orders to delay mathematical certainty. Tied top tribes replay with ten chips over three territories. Manual scoring fallback available.
- Recall: independent private layouts, ten-second debrief timer, finish ranks, Memory Advantage. No duplicate layouts.
- Tower: two sets per tribe, fixed rotation/base lock, five minutes; on a legacy v5.2 save only, 5:15 clock when Recall advantage active (other tribes join at 5:00).
- Hidden Match: private 4×4 key, card/square placement, validate 0/1/2 correct, choose correct card, auto points and turns, final card credited. Twenty-second host-controlled attempt countdown inside the 15-minute overall ceiling. If a physical placement was made before the deadline but data entry is late, host decides validity; **End turn / timeout** explicitly passes the turn. Undo last attempt requires PIN and physical correction.
- Think Different: five categories with private authority-based answer keys, up to five answers; enter manual points per round, 45s countdown, car brands.
- Mind Meld: one common spoken chain, 2 or 3 tribes, randomized starting pair bank, 3 rounds max, 2 min/round and 5s attempt clock, sudden death. If sudden death times out, use a card draw. Words after the starter are spoken, not typed.
- Eagle Eye: 90s (1:40 if Mind Meld head start earned), team correct/incorrect score; observe raised hands for tiebreak; no finish-time entry. Optional private key image upload (PNG/JPEG up to 1.2 MB), or printed key. Confirm scores and then optionally reveal on TV. The printable picture pair and annotated key are separate files; do not upload them to GitHub.
- Shuffle: exactly six shots per tribe per round, alternate tribes, reverse opener unless Eagle Eye last-shot advantage earned, manual totals, poker chips.
- Minority Rules: private self-entry by player, one confirmed selection each, randomized order, locked counts only until host PIN reveal. 20-second discussion between rounds, five rounds, score automatically.
- Stopwatch: choose partners; lock disjoint pairs before first play. Check physical times and select winner; eliminate each loser immediately. Rematch exact ties, eliminate five total.
- Pedestal: mark out of challenge, simple endurance, last wins immunity; winner retains selection privilege after council.
- Final Stand: select two duelists, remaining two safe, shared single tower, one loser directly eliminated.
- Final Tribal Council: randomized pitch order and 60-second timers; anonymous jury ballots and existing historical tiebreak retained.

Timers are advisory host controls: no timer expiration by itself eliminates a player, confirms a score, or advances a round. Host can intervene before committing the results. Physical idols are managed by host: first expires at merge, second after final-five council; use existing post-vote idol screen, not valid at councils with <=3 participants.

### Optional separate TV spectator mode (LAN proof of concept)
The GitHub version is the simplest standalone mode. **Do not mirror the host tablet** because it displays private keys and player choices. The optional spectator is a separate public view.

For TV testing, copy the same extracted folder to a small Linux machine/container on your home LAN (e.g. Beelink Proxmox container). With Python 3 installed, run:

    python3 lan_server.py --port 8765

The terminal prints two URLs containing SERVER-IP. Substitute the container's LAN IP (e.g. 192.168.x.x), not the Proxmox management address unless actually hosting there. Keep server on your trusted home Wi-Fi/network; do not forward port 8765 to the internet. If the container has a firewall, allow only LAN clients. Keep the host token private. The token is generated each server restart, so re-open its newly printed host URL after restart.

On the **host tablet**, open the printed URL ending in /?host=...; open /spectator.html directly in the Samsung Frame browser if it works on your network (as tested in your v5.0 rehearsal). The Galaxy S10 plus Smart View is an optional fallback, not required. Both clients must use the same local server address. The LAN session uses a different browser origin from GitHub Pages; create a fresh game in LAN mode or restore a JSON backup if transferring an existing game. Avoid administering two copies simultaneously.

The relay receives only explicit public snapshots (no unrevealed answer keys, secret allocations before reveal, private selections, PIN or raw council ballots). During a deliberate Eagle Eye answer reveal it holds the announced image in memory, and removes it on the next non-reveal snapshot. It holds only the latest public snapshot in memory. Host game state remains in the tablet's browser. Viewer polls and reconnects; heartbeat flags stale host data. If display/server drops, keep playing on tablet and announce results. On a local HTTP origin, Android may not support PWA installation/offline caching; use the browser while local service is running. Once host page is loaded, it can continue locally if TV/relay connection drops, but don't reload the local page while the hosting service is unreachable. The GitHub PWA is the fully offline fallback.

No changes to Proxmox or TV have been made from here. Local relay is tested via HTTP, but Samsung Smart View, actual Android and TV sizing/latency must be tested before game night. If needed, use GitHub standalone; the relay is entirely optional.

### Tests / limitations
Tests in tests/ are reproducible using Node and Python 3:
    node tests/test-v5.js
    python3 tests/test-lan-v5.py
    node tests/test-spectator-v52.js

Simulated full runs for all ten starting counts checked final roster, jury counts, advantage rounds, separate councils, transitions and immediate matchup elimination. Focused regression tests checked the opening splash, PIN-authorized skip and restore, revote submitted counter, rock eligibility and fallback, final-five idol rule, Hidden Match deadline/guess counter/grid privacy, Think Different reference aliases, Minority Rules skips, jury skips, aggregate award stats, and persisted review profiles. HTTP relay tests checked authorization, public layout/schema filtering, image size and type checks, and answer-image retrieval only during reveal. The v5.2 tests also verify private image preload, manual reveal/hide, no-image fallback, correction, reload, council clearance, and PIN-protected optional skips with all ten starting counts. A DOM-stub test verifies the spectator image is hidden, shown and cleared as snapshots change. The environment has a Chromium launcher without its browser binary; real Android/Samsung rendering and installation are not visually verified in this release. Before the party run a short dummy-name rehearsal; test every device, score entry and TV reconnect. Print the Battlefront boards and allocation slips; use your separate Eagle Eye print pack and private answer key. Default Ping Pong is simple endurance; Mind Meld uses a card draw if sudden death times out. Those two details were not expressly finalized.
