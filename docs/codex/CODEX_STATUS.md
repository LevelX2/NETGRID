# CODEX_STATUS

Current state · 29 December 2026

NETGRID is a private web application for rules-driven play. It supports
human and computer players, local and private network matches, a card catalogue,
a deck library, SQLite storage, replay, undo and private game analysis.
The visible product version is **V1.0**. A build uses `1.0.<count>` where
`git rev-list --count HEAD` supplies the count. The
[version policy](../decisions/product-version-and-build-identification-2026-07-17.md)
explains the distinction between the displayed version and a specific build.

## Where to start

| Question                            | Current source                                                                                                                                                  |
| ----------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| What is being worked on?            | [Active projects](#active-projects), [deck lab](#deck-lab-and-evidence), [open activities](../activities/inbox/) and [claimed work](../activities/in-progress/) |
| Who owns a change?                  | [Architecture](../architecture/README.md), [engine](../architecture/engine/README.md), [AI](../architecture/ai/README.md) and the affected package rules        |
| What may a player see or choose?    | [Player isolation](../architecture/engine/player-contract.md)                                                                                                   |
| How do players reconnect?           | [Player management](../architecture/live-match/spielerverwaltung.md)                                                                                            |
| How does a card effect resume?      | [Execution stack](../architecture/engine/execution-stack.md)                                                                                                    |
| How do I verify a change?           | [Test selection](../runbooks/testing.md), the relevant contract and the executable checks                                                                       |
| How is NETGRID operated?            | [Runbooks](../runbooks/README.md) and [release policy](../runbooks/github-releases.md)                                                                          |

For host-specific records, follow the [private documentation policy](../decisions/documentation-structure.md#private-dokumentation)
in the primary checkout. Use the [repository rules](../../AGENTS.md) and any applicable local
instructions. A status entry records a decision or a dated observation.
Check the current contract and code before acting on a snapshot.

## Active projects

### Picasso

[Picasso](../architecture/card-images/projekt-picasso.md) covers card artwork
reviews, selection, production and cleanup. Start there for the current round.

### Enemy

[Enemy](../architecture/ai/projekt-enemy.md) is in planning. The concept
review identified two questions for the bots. Will the Runner attack a
specific remote? Will the Corp use a tag for damage if the Runner keeps
it? [EN-01](../architecture/ai/projekt-enemy.md#drei-rekonstruktionen-für-en-01)
would reconstruct three decisions from existing games. The availability
of independent comparison cases and any improvement over current
predictions remain open. Bot decisions are unchanged.

### First Blood

[Phase 1](../architecture/deck-library/projekt-first-blood.md) is complete
through [FB-06](../architecture/deck-library/first-blood-fb-06.md).
The analysis covers 139 standard decks, 65 Runner and 74 Corp. The editor
uses the same card facts for account, guest and imported lists. It shows
victory paths, competing approaches and constraints in German, English
and French. [Match setup](../architecture/deck-library/first-blood-fb-05.md)
shows four levels of deck strategy support for each leading route of a
selected computer-controlled deck. A sole `immediateHit` profile observation
leaves the overall Faked Hit route unverified, including Alpha / 14 Mantis;
the prepared single-hit wins remain visible as evidence details. Publicity
through runs or Connections remains unverified absent further bound evidence.
The technical `aiPlayable` contract remains independent. The display does not
change bot decisions or block a legally playable start. The
[UI terminology contract](../architecture/localization/translatable-ui.md#computer-player-terminology)
separates humans, computer players and bots; the
[local Firefox/screenshot matrix](../architecture/ui/bot-terminologie-abnahme.md)
describes the checks for translated labels, strategy details and reference images.

The first section of [Phase 2](../architecture/deck-library/projekt-first-blood-phase-2.md)
is integrated locally. [FB-07](../architecture/deck-library/first-blood-fb-07.md)
identified the missing Runner signal and the limits of Maestro's Vapor Ops
comparison. In [FB-08 and the first FB-14 assessment](../architecture/deck-library/first-blood-fb-08-fb-14.md)
the Runner took the immediate victory in all six winning cases across
two difficulty levels. R07-U1 is now a regression case.

[FB-09](../architecture/deck-library/first-blood-fb-09.md) identified
the missing link between two Runner search tools. In the opt-in
[FB-10 study](../architecture/deck-library/first-blood-fb-10.md),
Development read the indirect path to the MRAM Chip and the competing
uses of one search. The Runner still lacks a bound acquisition route.
Live play is unchanged. The Corp already has the relevant deck facts for Vapor Ops.
No additional FB-11 calculation is warranted for this case. Meister owns
admission and forecasting. [FB-14](../architecture/deck-library/first-blood-fb-14-deckwissen.md)
closed the scoped assessment with two new pairs of custom lists. The
Runner distinguished a possible spare chip. Maestro received the correct
stock but only one unvalued option. The impact of additional deck facts
on play remains open. Phase 3 has not started.
Turn funding and campaign planning belong to the Runner and Corp planners.
FB-12 and FB-13 are outside First Blood. The funding trial and Maestro's
Vapor Ops comparison remain deferred.

The 39 reference lists in the analysis and the open cases in the
[deck-purpose inventory](../architecture/deck-library/deck-purpose-classification.md)
answer different questions.

### Meister

[Project Meister](../architecture/ai/projekt-meister.md) guides development of
the Corporation bots and records the evidence for their decisions.
Oldboy remains the default.
[Maestro H](../architecture/ai/projekt-meister.md#fortsetzung-mit-maestro) can
compare funded agenda and fort alternatives. Both bots now retain protected
installs when both public choices for _Workshop Under Track Four_ preserve
the same protection.
[Position checks](../architecture/ai/projekt-meister.md#strategisches-stellungswissen)
match paid and free breaks to the credits left for later runs. H can price
an inactive installation separately from its rez and compare conditional
campaign returns against a free credit. The
[decision 24 controls](../architecture/ai/projekt-meister.md#entscheidung-24-im-gesamtkatalog)
isolate mandatory R&D protection from the prices of competing forts.
H can [prioritize a funded win next turn](../architecture/ai/projekt-meister.md#verhältnismäßigkeit-des-fe-schutzes)
when the only immediate threat requires a combination of cards in one
R&D breach. Decision 24 still calls for protection. In a free tie H can
prepare a defensive activation earned by scoring next turn. Existing
series cannot establish a win-rate advantage for H.

### Proper Engine

[Proper Engine](../architecture/engine/proper-engine.md) tracks the Rules
Engine review, evidence and optimization plan. RGE-U01 and 29 confirmed
HIGH corrections through RGE-13 are on local `main`. The
[RGE-U02 pilot](../architecture/engine/proper-engine.md#pilot-rge-u02)
passed local acceptance in `760c797f4c`. Four copies now use the same
installed-card reader. The [card index](../architecture/engine/proper-engine.md#karten-und-funktionen-aus-rge-u02)
maps the affected callers. All five [RGE-13 HIGH groups](../architecture/engine/proper-engine.md#auswertung-rge-13)
were reproduced and fixed in `e26425b459`. Both changes were integrated in `189b505a2c`.
All [six P2 follow-ups](../architecture/engine/proper-engine.md#p2-aufträge-nach-dem-piloten)
passed local acceptance. U03 (Siren redirect preview), U04 (payment lookup)
and U06 (counters) were integrated in `e8c1746aaa`. U05 (card choices and bids),
U07 (trace costs and agenda points) and U08 (encounter damage) were
integrated in `4386aaf856`. All four [RGE-14 HIGH groups](../architecture/engine/proper-engine.md#auswertung-rge-14)
were fixed in `dbb062e70c` and integrated in `d2ef581854`. Both sites of the
[RGE-15 HIGH finding](../architecture/engine/proper-engine.md#auswertung-rge-15)
were fixed in `54ce0fa792` and integrated in `eeeca861e7`. Both
[RGE-16 HIGH findings](../architecture/engine/proper-engine.md#auswertung-rge-16)
were fixed in `17b7f0a788` and integrated in `6f65f6102b`. All 36 confirmed
HIGH groups are on local `main`. Both [RGE-17 forecasts](../architecture/engine/proper-engine.md#auswertung-rge-17)
were corrected in `e6cdcb287d` and integrated in `47f00288af` after 61 focused cases.
The [RGE-18 review](../architecture/engine/proper-engine.md#auswertung-rge-18)
matched 89 original paths and found no new HIGH or MEDIUM issue. All 24 focused
cases passed. The review was integrated in `04eae79b26`. The [RGE-19 review](../architecture/engine/proper-engine.md#auswertung-rge-19)
matched 77 original paths. All 14 focused tests passed. Additional checks
covered 420 live bindings, two independent game states and ten paired
lookup cases. No new HIGH or MEDIUM finding was confirmed. The plan covers
a redundant lookup, breaker strength and repeated virus rule searches.
The review was integrated in `9185750bc1`. The [RGE-20 review](../architecture/engine/proper-engine.md#auswertung-rge-20)
matched all 62 original paths and found no new HIGH or MEDIUM issue.
Vitest listed 604 test files. Eleven focused cases passed. The two
historical JSON files were checked by Git object ID only. The plan groups
nine repeated test helpers into three shared operations and identifies
repeated action searches. The review was integrated in `162fe16f5d`.
The [RGE-23 synthesis](../architecture/engine/proper-engine.md#auswertung-rge-23)
matches all 1,637 original paths across 22 assignments. At `b19d0b6857`,
216 had changed and 26 were new. Local acceptance of RGE-21 through RGE-23
covered 24 cross-card cases, 42 RIP cases and five checks of fort counters
and Corp quotes. All 71 passed. No new HIGH or MEDIUM issue was confirmed.
The review was integrated in `d3c797d7d5`. Local acceptance of
[U09 to U11](../architecture/engine/proper-engine.md#p2-aufträge-aus-rge-18-und-rge-20)
covered 69 passing cases and two focused strict type checks. U09 shares
fixture setup (`553d0315c5`). A separate test correction (`bf7e3862d1`)
binds both Swiss Bank payouts. U10 (`d9b930e4b4`) reduced offer reads in
the two-pump fixture from eight to three. U11 (`7e77ef9f90`) shares the
Runner install preview board check. These changes were integrated in
`1106eef80f`. Local acceptance of [U12 to U14](../architecture/engine/proper-engine.md#p2-aufträge-aus-rge-21-und-rge-23)
covered the installed-card lookup (`63a01013aa`), fort counters
(`de5fe26a36`) and Proteus replay checks (`f06be306aa`). All 15 focused
tests and a separate replay counterexample passed. The strict check of
20 entry points passed. These changes remain on the work branch.
[U15 and U16](../architecture/engine/proper-engine.md#weitere-gemeinsame-testhilfen)
were queued on `bc776aff0e` for Broker assertions and Corp test setup.
Check the two shared Proteus files against U14 when reviewing U16.

### Better Tests

[Better Tests](../architecture/better-tests/better-tests.md) is the single project reference
for focused, stable and economical tests. The original P3 Dot review remains
in progress. On 29 December, 38 original test packages remained open: 31 queued browser
and Windows packages, six blocked packages and one partial Linux HTTP check.
Seven recently accepted packages are archived; 72 reviewed test files from
that stage, including the F42 partial adoption, are in local main.

The five older partial returns TQ-27-F34/F35/F37/F38/F43 are now adopted in
988c9db953d7d4c4ee33f4d63d25da3154aaa416: 26 test files, 37 targeted tests
including subtests, ten effective red and ten harmless green counterprobes,
all restored. No new test declarations or production changes. Their complete
packets remain blocked on the documented platform, data and baseline proofs;
no archival acceptance is implied. The follow-up in 93be1c94fd resolves both
TS7016 imports through a typed native Registry declaration and an explicit
SQLite-row assertion in the existing transfer test. The same 13-root strict
scope is green with zero diagnostics; six negative type checks and three
existing native tests pass. Runtime code and compiler options are unchanged.

The 311 added JS/TS paths are reconciled with previous scopes and acceptances:
24 already accepted, ten covered by existing assignments and 277 initially
assigned to 170 small P3 packets. A final check against concurrent main removed
BT-141 from execution because its two test files were retired in e7ccf17ab01.
On 30 December, 34 of the 169 new packets covering 275 existing files were
locally accepted and archived. Their 50 test files passed 421 scoped variants.
Commit d852351f67 adopts 18 changed test files across 15 packets; 19 packets
remain unchanged. Local corrections remove three absolute state-version checks
and require 13 named decks instead of fixed global group counts. All 18 harmless
counterprobes pass, all 18 deliberately broken observations fail, and the 234
restored variants pass. The 18-root strict typecheck has no diagnostics.
Existing declarations and parameters are preserved; production code is unchanged.
The 30 December local review accepted 117 of the 121 assigned packets and
BT-149 separately from existing evidence. The 118 acceptances cover 215
distinct files and 2,316 passing variants. These include 2,273 local results,
one existing Linux result for BT-024 and 42 existing random-play results.
No random-play series was started for BT-149. Seed 206894 remains a separate
engine issue. The 25 changed test files through 390601c4c3 were integrated in b19d0b6857. The other 93 scopes were accepted unchanged.
The three remaining sections alongside BT-021 are now accepted.
All 156 accepted BT packets are integrated in main.
Together with 293 accepted older TQ packets, 449 test-quality orders are
accepted and 51 remain open. The 13 old checked queue entries were reconciled
with 94b12f6cbe and archived without repeating valid tests.
The four remaining packets passed 76 variants. BT-091 distinguishes a legal
command without a price from a recommended draw. BT-137 reuses seven Linux
checks on 63d04ca667. BT-143/144 cover 17 report cases, seven with controlled
native inputs. Six existing type diagnostics in the two report modules remain
unchanged. The final four acceptances were integrated in 754f91e7de. All 69
local cases passed again and the 21 Linux source files still match.
Local [Meister D acceptance](../architecture/ai/projekt-meister.md#was-sich-seit-der-modulprüfung-geändert-hat)
and a fresh comparison of 78 declarations on b880cb4b59 released BT-003,
BT-093 and BT-095 through BT-105. Only these 13 ready packets remain open across four files.
The project register binds all source hashes, old acceptances and task links;
seven newer paths and new cases in older files remain outside this fixed scope.
The original inventory records assignment evidence; runtime acceptance is
limited to the scoped packets above. No CI speedup has been measured.
F42 retains the MW-R22 asset-publication
prerequisite and two native French card-layout findings. Read the project
page for current decisions and the separate local evidence requirements.

### Chronik-Rework

The [history redesign](../architecture/localization/chronik-rework/Projektblatt.md)
is partly implemented. That page is the single project reference for its
behavior, decisions, roadmap, accepted state and remaining checks. The
[event presentation contract](../architecture/localization/engine-presentation-boundaries.md)
and [sequence contract](../architecture/localization/chronik-rework/Ablaufvertrag.md)
remain the technical authorities.

CHR-11c.2 uses the shared sequence projection for received roll continuity.
CHR-05b.1 / FINAL-v2 connects paid private HQ inspection to the same sequence
owner. Its current provenance is mandatory; missing or inconsistent data
rejects the continuation before changing state. Targeted native checks,
including 20 controlled rejection cases, and 24 explicit strict type roots
passed locally. Unchanged Shared and Web evidence remains bound separately.
CHR-05c.1 / FINAL-v2 connects publicly revealed Stack-to-Grip search and
optional installation to the same sequence and result-list owners. Current
provenance belongs to the native payment suspension; cropped-history replay
needs no older journal. Local targeted checks cover 18 variants and 27
controlled rejection cases. The same 36 explicit strict type roots retain
ten identical pre-existing locale diagnostics, with no new diagnostics.
The project page and packet evidence define acceptance and integration.
The overall goal remains paused; the separately authorized Dot delivery cycle
continues. Full family coverage, browser checks, mode removal and final
acceptance remain open. Runtime and transfer savings have not been demonstrated.

## Engine and players

Project Lion, also called Engine Lion, Lion 2 and Lion 3, is complete.
Two contracts explain the remaining design choices.

- [Player isolation](../architecture/engine/player-contract.md) separates
  rendering, decision making and the authority to change the game.
  A human controller, AI or test player chooses from the actions offered
  to its side. A board can be rendered without granting control.
- [Execution stack](../architecture/engine/execution-stack.md) describes
  how interrupted work resumes once. It includes the five-credit payout,
  damage and tag reactions. An outstanding choice, an ordered group of
  equal-priority effects and progress through a run have different jobs.
  Use a stack frame when an inner operation must return to its caller.

The Rules Engine is the sole authority. Clients, server and AI submit
`PlayerActions` derived from `LegalActions`. `applyAction` rechecks side,
action ID, state version, timing, costs, targets and choices. Validate
the prerequisites before writing state. Reserve `validateGameState` for
specific tests, diagnostics and imports.

Keep hidden card data out of player inputs, previews, public events,
WebSocket and reconnect payloads, public replay, client errors and
ordinary logs. The private operator view can display the active AI's hand
and plan. It must not expose the human player's hand. Privileged game
analysis can examine both sides. Record what the acting side knew at
decision time.

Replay must reproduce actions and `StateHash`. Randomness is bound to the
seed, `RandomCounter` and `RandomDrawRecords`. Check the same decision
before and after resumption, including a stale or wrong-side command
where relevant.

## Cards and presentation

The [six playable sets](../spoiler/README.md) contain **976 cards**, 488
per side. The internal `testset` and the unlisted `/tutorial` prototype
require `NETGRID_ENABLE_TEST_CARDS=true`. Technical identities belong to
a separate system set. Normal matches use real decks.

| Set                                  | Cards | Reference                                                                 |
| ------------------------------------ | ----: | ------------------------------------------------------------------------- |
| Original                             |   374 | [Original set](../spoiler/originalset-v1.md)                              |
| Proteus                              |   154 | [Proteus](../spoiler/proteus.md)                                          |
| Classic                              |    54 | [Classic](../spoiler/classic.md)                                          |
| Maintenance Window / Wartungsfenster |   166 | [Set brief and mechanics](../set-design/sets/maintenance-window/brief.md) |
| Chrysalid Matrix                     |    74 | [Expansion integration](../runbooks/imported-expansion-cards.md)          |
| Repeat Intrusion Patterns            |   154 | [Expansion integration](../runbooks/imported-expansion-cards.md)          |

### Card definitions

The [CardSpec registry](../architecture/central-card-specification-and-registry-target-state-2026-08-09.md)
is the source for card-specific data. `@netgrid/cards/engine` projects
mechanics and `@netgrid/cards/planning` projects immutable facts and AI
hints. Engine registration consumes this output. Coverage metadata
describes implementation and checks. It cannot confer legality.

Use the [authoring sources](../architecture/card-rules/card-authoring-sources.json)
for both ordinary work and Studio. Check [shared rules](../architecture/card-rules/README.md)
before adding new behavior. The [Maintenance Window contract](../architecture/card-rules/maintenance-window-pilot-contract.md)
contains the individual rulings. The [expansion guide](../runbooks/imported-expansion-cards.md)
explains source numbers, printing IDs, private originals and the public
illustrations for all 228 CM and RIP cards.

### What the player sees

The [language guide](../architecture/localization/translatable-ui.md)
separates interface, card and tooltip languages. All three support German,
English and French. Keep names and targets consistent across the board,
action list, card menu, history and replay.

Use the [shared action presentation](../architecture/ui/ui-structure-guide.md#kartenaktionsmenüs)
for card menus. Keep modes, variants and targets distinct. Installed ICE
uses the fort, position, known name and any bound variant visible to the
player. For a new rule follow the action to the public event and rendered
entry from both sides in all three languages.

## Decks and formats

[Deckbuilding](../architecture/deck-library/deckbuilding.md) connects a
deck's purpose to availability, affordability and observed decisions.
The [library](../architecture/deck-library/README.md) includes 62 historical
TRQ lists, six Maintenance Window decks in Revised Constructed and two
Model Cup winners. Preserve quantities, version and provenance. The
[periodical guide](../runbooks/netrunner-periodical-sources.md) documents
the original sources.

The [format validator](../architecture/deck-library/format-validation.md)
covers Unlimited, Revised Constructed and 1/15 in both editors, selection,
lobby and match setup. Invalid drafts remain editable. Check the requested
format and pool at match creation. Under the original uniqueness rule,
resolve the surviving copy after paying and installing.

[Deck modes](../architecture/deck-modes/README.md) describe how decks
are acquired, independently of opponent type and series format.
[Constructed](../architecture/deck-modes/constructed/constructed.md) uses
existing deck lists. Booster Draft is a concept only.

[SEALD 1 – Sealed](../architecture/deck-modes/sealed/sealed.md) is the
project reference for the integrated solo and two-player mode. It covers
pool ownership, invitations, deck registration, series and shared storage.
Use it for the scope of the Firefox and server checks and the remaining
questions about playability.

Curated guides require an exact snapshot. The [guide contract](../architecture/deck-library/standard-deck-guide-validation.md)
covers victory paths and the pre-match display. Preserve the visibility
of a random deck choice. Display language does not alter deck identity.

## Deck lab and evidence

Start with the [deck lab](../architecture/deck-library/deck-lab.md) and
[check the current jobs and ratings](../runbooks/deck-lab.md#bestand-prüfen).
The daily job targets 48 hours of playable AI matches. Its separate
1,000 mixed-deck engine tests never contribute to deck ratings.

The [reference matrix](../architecture/deck-library/deck-performance.md#auswertung-der-vollständigen-referenzmatrix)
contains 1,440 unique games across 144 pairings. Keep the existing fields
and results. The proposed four core and two stress opponents per side
still need a decision. Investigate the 56 unresolved Runner income
attributions from existing records.

### Operations and open cases

- On 29 December, paused series 26 and 44 had 230 and 131 verified games
  absent from the central registry by match ID. Recheck the bindings before
  a separately authorized [partial import](../runbooks/deck-lab.md#manuelle-teilübernahme).
  Neither `sync` nor `adopt` accepts paused jobs. Keep both series paused
  and preserve their successful games.
- The [series 43 regression](../architecture/deck-library/deck-lab.md#geprüfter-fall-aus-serie-43)
  is closed on build 13834. The original game finished and was rated once.
  A historical job in `review` can therefore overstate the backlog.
- Before any retry, check the [original case and legacy holds](../runbooks/deck-lab.md#fehlerkorrektur-durch-dot-und-gezielte-nachspiele)
  and the [mixed-test reservations and holds](../runbooks/deck-lab.md#täglich-1000-engine-zufallspartien-mit-gemischten-decks).
  The [evidence registry](../runbooks/ai-selfplay-evidence-registry.md)
  and the latest job records determine what is still open. Keep local
  evidence and backups outside Git.

## AI decisions and open questions

The playing AI is plan-first. Start with the [AI rules](../../packages/ai/AGENTS.md)
before changing production behavior. The [architecture](../architecture/ai/README.md)
maps decisions to modules. Use the [planning contract](../architecture/ai/planning-architecture.md),
[turn planner](../architecture/ai/turn-campaign-planner.md) and
[change guide](../architecture/ai/change-compass.md) to locate a change.

Trace a candidate from the engine's offer through the owning module,
selection, payment and actual command. Separate a missing opportunity
from filtering, a poor comparison or execution of the wrong action.
Keep the selected target and funding purpose across a support step.
Recheck prices and resources before execution. Stored counters can only
fund a plan through an available withdrawal.

### Specific limits

- [Global ICE repair](../architecture/ai/corp-plan-contracts.md#offener-vorbereitungspfad-für-globale-ice-zählerreparatur)
  has a known preparation gap. A useful repair target does not reliably
  lead to installation and rez of Mara Voss. Distinguish preparation
  from use of an already active card.
- [Hidden Node](../architecture/ai/hidden-node-capability-review.md)
  separates proven funding paths from initial investment, multi-turn
  setup from HQ and consumers without evidence. Retain the original
  list when investigating the AI.
- **SP-968** remains a scoring question. In pairing 1009 with _Mobile
  Werkstatt_ and _Geplanter Verschleiß_ 0.2.0, the Corp failed to score
  in 19 of 40 games. Ten agendas admitted for scoring were later stolen.
  The evidence is specific to those lists and that AI revision. Separate
  plan availability, evaluation and matchup before inferring a cause.
- The Express Shutdown observations in registry pairings 387, 395 and
  396 raise questions about protected scoring, Archives protection against
  visible HQ redirection and timely Runner preparation. A possible hidden
  tag defence does not settle the outcome.

### Learning experiments

The [Corp learning pilot](../architecture/ai/corp-learning-plan.md)
changed the winner in seven of 80 starts. The threshold for main
training was eight. The existing AI remains active. All 80 measured
income decisions had only one candidate at strategic selection.
The [evaluation analysis](../architecture/ai/corp-linear-evaluation.md)
locates earlier filtering across ten modules.

The private simulator can compare income, drawing and operations before
the first click. [Diagnostics](../architecture/ai/corp-decision-diagnostics.md)
separate affordable protection from the deadline to score. Experimental
forecasts and training results require their own evaluation before any
change in play.

## Studio and card production

The [Studio contract](../set-design/studio-contract.md) and
[operator guide](../runbooks/set-design-studio.md) cover the local
installation, data and controller under `studio/`. The card view reads
the active definitions from local `main`. The development view adds
production commits and drafts.

Three worker worktrees feed `studio-production`. Reviews bind the selected
cards, source revisions and common measures. Art and code can progress
independently. Layout needs both. A production pause lets started steps
finish and withholds new assignments. Inspect blocked items individually.
Integration into `main` requires a separate instruction.

[Card image management](../architecture/card-images/README.md) explains the
[package design](../architecture/card-images/netgrid-asset-management.md). The software
revision pins separate game and production indexes. Game packages contain
2,928 localized card images and two system identities. Production images
are needed for rendering and [offline galleries](../runbooks/card-asset-workspaces.md#statische-bildverweise-und-galerien).

Use an isolated Full draft for image changes. Register each family,
render it through `corepack pnpm assets:render <family>` and follow the
[image contract](../architecture/card-asset-retention-2026-07-10.md).
Keep [personal imports](../architecture/card-images/personal-card-image-import.md)
separate from public assets and game traffic.

## Platform and releases

- Start the normal local installation with `scripts/start-netgrid.ps1`
  from the main checkout. Ports 3100 and 8787 belong to that instance.
  For isolated tests use separate ports, URLs, origins and databases.
  The [local guide](../runbooks/netgrid-local-transfer.md) covers IP changes.
- [Player management](../architecture/live-match/spielerverwaltung.md)
  covers account access, player slots and saved games. Constructed and
  Sealed share storage per account. Agreed pauses require both players
  to confirm their return. The [beta guide](../runbooks/closed-beta-player-access.md)
  explains how to adjust limits and deadlines.
- [Account operations](../runbooks/account-alpha-operations.md) and
  [maintenance](../runbooks/maintenance-control-plane.md) govern local
  administration. [Bug reporting](../architecture/live-match/github-bug-reporting-plan.md)
  requires the enabled private internet profile, a permitted session and
  manual approval. A proposed ZIP export is separate.
- [Windows output](../runbooks/windows-release-output.md) includes the
  verified game assets for offline use. The [installer contract](../architecture/windows/windows-installer-product-contract.md)
  and [updater](../runbooks/windows-updates.md) govern data snapshots,
  health checks and recovery. Check the starting updater's capabilities
  before relying on automatic rollback.
- [Linux output](../runbooks/linux-release-output.md) uses local read-only
  images. Check data compatibility before switching application and images
  back together. The [platform evidence](../runbooks/netgrid-asset-migration.md#abnahme-der-paketumstellung)
  is specific to its tested builds.
- Follow the [release runbook](../runbooks/github-releases.md). Beta and
  stable releases receive English release notes and a
  [release history](../wiki/Release-History.md) entry. A local integration
  does not authorize publication, wiki updates or deployment to the VPS.

## Verification and maintenance

Read the [testing rules](../runbooks/testing.md) before choosing or
evaluating tests. Select checks for the affected behavior and package.
Local full suites and broad runs require an explicit request. Historical
test counts cannot establish the state of a later build.

| Change                     | Evidence to inspect                                                                                |
| -------------------------- | -------------------------------------------------------------------------------------------------- |
| Rules or state transitions | Legal offer and rejection, actual outcome, hidden information, replay, state hash and random draws |
| Engine structure           | `check:engine-source-structure` and its self-test when changing the guard                          |
| AI behavior                | Decision ownership, native action, relevant structure, hint and package boundary checks            |
| Cards and translations     | Live CardSpec, selected renderer and language checks, visible consequences from both sides         |
| Product output             | Release boundary, relevant packaging and isolated smoke checks for the target platform             |
| Documentation              | Live incoming links, machine-read sources and `git diff --check`                                   |

Keep this page focused on current decisions, unresolved issues and where
to continue. Put reusable technical detail in the responsible contract
or runbook. Follow the [documentation structure](../decisions/documentation-structure.md)
when placing project material. Use the [retention policy](../decisions/documentation-retention.md)
when consolidating results and reviewing the need for additional files.
