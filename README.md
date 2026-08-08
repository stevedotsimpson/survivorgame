
## Version 2.3 changes

- Double eliminations now announce any already-settled elimination before the revote.
- Only unresolved elimination spot(s) proceed to the revote.
- If a revote deadlocks, the app does **not** randomly draw rocks.
- The app lists exactly which players must draw physical rocks.
- The host conducts the rock draw in person, then selects the player(s) actually eliminated.
- Players already locked for elimination and immune players are excluded from the rock pool.


# Tribal Vote — First Working Version

This is a small Progressive Web App (PWA) for a home Survivor-style party.

## What a PWA means

It is a website that can be installed to your Android home screen and launched like an app.
After it has loaded once, this version caches itself for offline use.

## What is already implemented

- Any 1–4 starting tribes
- Player entry during setup
- 4-digit host PIN
- Pre-merge Tribal Councils by tribe
- Automatic voter order
- "Vote recorded — pass to [next player]" handoff
- No self-voting
- Tribal-Council-specific immunity
- Immune players remain selectable, but votes against them do not count
- Anonymous vote storage as aggregate totals (no voter-to-ballot mapping)
- Host-locked results
- One-at-a-time dramatic vote reveal
- Reveal ordering designed to delay mathematical certainty
- Elimination tracking
- Merge button and merged tribe name
- Automatic Final Three
- Every eliminated player becomes a juror
- Final Tribal Council jury voting
- Final reveal
- Jury tie rule:
  1. Fewest prior Tribal Councils at which the finalist received at least one effective vote
  2. If still tied, fewest effective votes received on the original ballots at those Tribal Councils
  3. Manual host tiebreak if still tied
- Revote ballots remain visible in Tribal Council history but are excluded from these historical tiebreak statistics
- Game history
- JSON backup and restore
- Local-only storage

## Easiest way to test it on a computer

You can extract this ZIP and double-click `index.html`.

Most of the app will work this way, but the "install as app" and offline service-worker features require it to be served from a website (HTTPS or localhost).

## Easiest way to put it on an Android device

For a beginner, GitHub Pages is a good free option.

1. Create a free account at GitHub.com if you do not already have one.
2. Create a new repository, for example `tribal-vote`.
3. Upload all of the files from this folder into the repository.
4. In the repository, open **Settings → Pages**.
5. Under **Build and deployment**, choose:
   - Source: **Deploy from a branch**
   - Branch: **main**
   - Folder: **/(root)**
6. Save.
7. GitHub will give you a web address for the app.
8. Open that address in Chrome on the Android device.
9. In Chrome's menu, choose **Install app** or **Add to Home screen**.
10. Launch it once while online. It should then continue working offline.

## Important practical note

The game is saved in that browser/app's local storage on that device.
Use **Backup Game** before the party if you want a safety copy.

## Privacy model

The app tracks who has taken a turn, because it must know who receives the device next.

It does NOT store "Voter A voted for Player B."

Instead, it stores anonymous totals such as:

- Alex: 3
- Sarah: 2
- Michael: 1

This prevents the host interface from reconstructing individual ballots.

## First-version limitation

This is party-game privacy, not security against a technically sophisticated person with physical access to the device and developer tools.

## Suggested next round

After you try the flow, the next version can focus on:
- More polished Survivor-like animations
- Sounds
- A better host-only navigation lock
- Custom tribe colors
- A more theatrical torch-snuff elimination screen
- Optional idols / lost votes / extra votes if you ever want them

## Added in Version 2

- Host-only **Manual Elimination** from the dashboard. This immediately eliminates one active player, adds them to the jury, and records no vote against them.
- Tribal Council can be configured as a **single elimination** or **double elimination**.
- In a double elimination, **each voter selects two different names**. The app will not allow the same name to be selected twice, and self-voting remains prohibited.
- Immunity still works normally: an immune player can be selected, but that selection contributes zero effective votes.
- If a tie affects an elimination spot, the app starts a **private revote** using the same pass-the-device flow.
- Players tied for the unresolved elimination spot do not vote in the revote. In a double elimination, anyone already definitively locked for elimination also does not vote in that revote.
- The revote only includes the tied candidates and only fills the unresolved elimination spot(s).
- If the revote is still deadlocked, the app goes to **rocks**. Tied players, immune players, and anyone already locked for elimination are safe from the rock draw.
- The app randomly draws the required number of losing rocks from the remaining eligible players and then records the resulting elimination(s).
- Revote votes are retained as anonymous aggregate totals in Tribal Council history, but they do **not** count toward Final Tribal Council historical tiebreak statistics. A player is counted as targeted at a Tribal Council only if they received at least one effective vote on that council's original ballot.


## Historical Tiebreak Clarification (v2.1)

The Final Tribal Council historical tiebreak now measures the persistence of opposition:

1. First compare how many separate Tribal Councils each tied finalist received at least one effective vote on the **original ballot**. Fewest wins.
2. If still tied, compare the total number of effective **original-ballot** votes received across those Tribal Councils. Fewest wins.
3. Revote ballots are shown in history but are excluded from both calculations.
4. If still tied, the host uses the manual tiebreak.

## v2.4 ballot-order change

Candidate names are randomized independently for every voter's ballot.

- The order is shuffled when that voter opens the ballot.
- The order stays fixed while that voter is making selections.
- The next voter gets a different random order.
- This applies to normal Tribal Council votes, double-elimination ballots, revotes, and Final Tribal Council jury ballots.
- Rock-draw result entry is not randomized because that screen is a host record-entry step, not a secret ballot.


## v2.5 test-build changes

### Final pre-vote confirmation
Before voting becomes committed, the host now sees a final summary of:
- tribe
- number of voters
- single vs double elimination
- immunity holder(s)
- voting order

The host can go back, cancel the pending Tribal Council, or begin voting. Once Begin Voting is confirmed, normal cancellation is no longer offered.

### Manage Players
The Main Screen now has a host-PIN-protected Manage Players area.

The host can:
- correct a player's name
- move an active player between tribes before the merge
- add a forgotten player before the Final Three
- remove an active player only if that player has no completed Tribal Council history

Renaming preserves history because all records use internal player IDs. Removing someone who already participated is intentionally blocked; use the normal or manual elimination flow instead.

### Build label
The Main Screen and initial setup screen show `v2.5` at the bottom so the exact test build is easy to identify.


## v2.6 manual-elimination clarity

The Manual Elimination screen now shows each active player's current tribe directly beneath their name. Before the merge, this is their starting/current tribe. After the merge, all active players are labeled with the merged tribe. The confirmation dialog also repeats the tribe name before the host commits the manual elimination.


## v2.7 dashboard change

The Main Screen now shows the remaining cast as:

`Players Left: X of Y`

`X` is the number of active/finalist players still in the game.
`Y` is the total current roster size, including eliminated players.
Roster corrections made through Manage Players update the total automatically.


## v2.8 immunity-idol step

After the original Tribal Council voting is complete and the device is returned to the host:

1. The host enters the PIN.
2. Before any vote is revealed, the app asks whether any immunity idols are being played.
3. The host may select one or more players to receive idol protection. Idols may be played on another player.
4. Existing pre-vote immunity remains in effect.
5. The app recalculates the effective result and dramatic reveal order before showing any ballot.
6. A vote against an idol-protected player is revealed normally, then marked `DOES NOT COUNT — IDOL`.
7. Idol protection is saved only for that Tribal Council.
8. Revotes and Final Tribal Council jury voting do not offer a second idol-play step.

The app blocks an idol selection if it would leave fewer non-immune players than the number of elimination spots.


## v2.9 idol eligibility rule

Immunity idols are not valid when 3 or fewer players are attending Tribal Council.

- Pre-merge: this means a tribe with 3 or fewer remaining members cannot use idols.
- Post-merge: this means idols cannot be used once the merged tribe is down to 3 players.
- When the rule applies, the app skips the idol-play question entirely and proceeds directly to reading the votes.
- With 4 or more players attending, the normal post-vote idol-play step remains available.
- The existing safeguard against protecting too many people for the required elimination still applies.


## v3.0 Guided Party Game Flow

The app now includes the user's planned 14-player party sequence:

1. The Chosen
2. The Puzzle Challenge
3. Every Drop Counts
4. Merge
5. Trust Box Challenge
6. Ping Pong Pedestal + Tribal Council
7. House of Cards
8. Final Tribal Council / Jury

Each stage contains a host-readable introduction and host notes.

The flow remains intentionally lightweight: the physical challenges happen outside the app, while the app records the result and applies the consequence.

Highlights:
- The Chosen records the two youngest selections, accept/refuse decisions, Puzzle penalties, replacement traveler if needed, and final Unlucky Idol holders.
- Journey travelers are listed as the players who earned physical immunity idols. Those idols are still played through the app's normal post-vote idol screen.
- Puzzle automatically identifies the losing tribe and preloads any relevant “I” puzzle-piece immunity into Tribal Council.
- Every Drop Counts automatically sends the losing tribe to Tribal Council.
- Merge is built into the guided sequence.
- Trust Box repeatedly records manual eliminations until five players remain.
- Ping Pong Pedestal records the immunity winner and automatically preloads that immunity for the five-player Tribal Council.
- House of Cards records the two players selected by the Ping Pong winner, recommends a five-minute round, and eliminates the loser to create the Final Three.
- Jury launches the existing confidential Final Tribal Council voting system.

The normal manual controls remain available from the Main Screen as a fallback.


## v3.2 variable cast size + pre-merge pacing

The guided flow now automatically targets 10 players at the merge.

For the intended cast sizes, after The Chosen removes two players:

- 14-player start -> 12 remain -> Puzzle single elimination -> 11 -> Every Drop Counts single elimination -> 10
- 15-player start -> 13 remain -> Puzzle double elimination -> 11 -> Every Drop Counts single elimination -> 10
- 16-player start -> 14 remain -> Puzzle double elimination -> 12 -> Every Drop Counts double elimination -> 10

The calculation uses the number of active players at each stage rather than relying only on the original roster count.

### Puzzle flow cleanup
The host now records:
1. Which tribe lost.
2. Which player on that losing tribe found and presented the `I` immunity piece first, or `No one / no valid immunity piece`.

The immunity dropdown contains only active players from the losing tribe. Each tribe may physically have one `I` piece, but only the losing tribe's piece matters to the app because the winning tribe is already safe.

The app displays whether the upcoming Tribal Council is a single or double elimination.

### Every Drop Counts cleanup
The host now records which tribe lost, and the app automatically sets a single or double Tribal Council as required to reach 10 players for the merge.


## v3.3 support for 14–18 player starts

The guided flow now supports up to 18 starting players while still targeting exactly 10 players at the merge.

Assuming The Chosen removes two players, the planned pre-merge pacing is:

- 14 start -> 12 remain -> Puzzle 1 -> Every Drop Counts 1 -> merge at 10
- 15 start -> 13 remain -> Puzzle 2 -> Every Drop Counts 1 -> merge at 10
- 16 start -> 14 remain -> Puzzle 2 -> Every Drop Counts 2 -> merge at 10
- 17 start -> 15 remain -> Puzzle 3 -> Every Drop Counts 2 -> merge at 10
- 18 start -> 16 remain -> Puzzle 3 -> Every Drop Counts 3 -> merge at 10

The calculation is based on the live active-player count, so it can adjust if the roster changes unexpectedly.

### Triple-elimination Tribal Council

The core Tribal Council system now supports 1, 2, or 3 eliminations.

For a triple elimination:
- every voter selects three different names
- self-voting remains prohibited
- candidate order is randomized per voter
- immunity and idols work normally
- already-certain elimination spots are locked in
- only unresolved spots go to a revote
- a deadlocked revote proceeds to the existing physical-rock process
- the host records rock-draw elimination results

The manual Tribal Council setup screen also supports selecting 3 eliminations when enough players remain.
