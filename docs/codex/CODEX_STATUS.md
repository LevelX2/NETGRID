# CODEX_STATUS

Current state · 27 December 2026

NETGRID is a private web application for rules-driven play. It supports
human and computer players, local and private network matches, a card catalogue,
a deck library, SQLite storage, replay, undo and private game analysis.
The visible product version is **V1.0**. A build uses `1.0.<count>` where
`git rev-list --count HEAD` supplies the count. The
[version policy](../decisions/product-version-and-build-identification-2026-07-17.md)
explains the distinction between the displayed version and a specific build.

## Where to start

| Question | Current source |
| --- | --- |
| What is being worked on? | [Active projects](#active-projects), [deck lab](#deck-lab-and-evidence), [open activities](../activities/inbox/) and [claimed work](../activities/in-progress/) |
| Who owns a change? | [Architecture](../architecture/README.md), [engine](../architecture/engine/README.md), [AI](../architecture/ai/README.md) and the affected package rules |
| What may a player see or choose? | [Player isolation](../architecture/engine/player-contract.md) |
| What happens after an interruption? | [Execution stack](../architecture/engine/execution-stack.md) |
| How do I verify a change? | [Test selection](../runbooks/testing.md), the relevant contract and the executable checks |
| How is NETGRID operated? | [Runbooks](../runbooks/README.md) and [release policy](../runbooks/github-releases.md) |

Use the [repository rules](../../AGENTS.md) and any applicable local
instructions. A status entry records a decision or a dated observation.
Check the current contract and code before acting on a snapshot.

## Active projects

### Enemy

[Enemy](../architecture/ai/projekt-enemy.md) is a first proposal for both
sides. It asks which opposing strategies, threats and responses a player
can infer from observed cards and actions, including opportunities the
opponent passed up. First Blood covers the player's own deck. Meister
and the Corp planners own Corp decisions. Runner decisions stay with
the Runner planners. EN-01 would check what each side already knows
before a decision. No gameplay changes or new trials have started.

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

[Meister](../architecture/ai/projekt-meister.md#arbeitsstand) examines Corp
decisions. **Oldboy is the default. Maestro H is experimental.** The
[decision report](../architecture/ai/corp-decision-diagnostics.md) traces
offers, exclusions, plan selection and the executed command.

B2 produced 79 complete pairs from 80 starts. Corp wins were 22 with
Oldboy and 21 with Maestro H. The winner changed five times. Start 63
hit the 600-command limit with Oldboy. Both sides of that comparison
remain excluded. The sample does not establish a strength difference.

The [income comparison](../architecture/ai/meister-geldzuege.md) produced
one additional win and one additional loss. The variant stays off.
In the [200-start forecast](../architecture/ai/meister-stellungsprognose.md)
the simple baseline had the lowest Brier error on unseen families.
The [agenda experiment](../architecture/ai/meister-agendaangebote.md)
added two priced offers without changing any of the 1,881 commands.
The [action comparison](../architecture/ai/meister-gegenwege.md) yielded
ten valid pairs from four origins. Keeping the original selection instead
of H's choice gained one win and lost one. An altered Runner observation
invalidated one ordering. The following pair was never started.
[Step 10](../architecture/ai/projekt-meister.md#10--gemeinsame-entscheidung)
keeps the existing choice. Training and a strength trial remain deferred.
The ICE placement and Corporate War probes are complete. All ten shared
Corp modules have since been reviewed and updated through `41aa364aa10`.
[Meister B2.1](../architecture/ai/projekt-meister.md#b21-nach-der-modulprüfung)
used 80 new development starts. Of 78 pairs on the original build,
Oldboy won 21 and H won 24. After fixing the installed agenda preview
and the identity of score effect targets, both bots completed the
remaining two pairs, adding one Oldboy win and no H win. The two
builds retain separate reports. The private [install timing experiment](../architecture/ai/meister-einbauzeitpunkt.md)
changed no command in 32 new triples. All 96 replays passed. Oldboy
won nine, H and the candidate eight each. The candidate stays off.
The next comparison is start 15, decision 159.

### Chronik-Rework

The [history redesign](../architecture/localization/chronik-rework/Projektblatt.md)
is in planning. The pilot covers Angel Gibson's private HQ inspection and
the spare parts catalogue search with optional installation. The existing
[event presentation contract](../architecture/localization/engine-presentation-boundaries.md)
continues to govern live play and replay.

[CHR-01](../architecture/localization/chronik-rework/Umsetzungsplan.md)
records the baseline and pilot independently. During reconciliation check
the public event types as well as file conflicts. A consistent history
with all public results is the goal. Runtime and transfer savings have
not been demonstrated.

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

| Set | Cards | Reference |
| --- | ---: | --- |
| Original | 374 | [Original set](../spoiler/originalset-v1.md) |
| Proteus | 154 | [Proteus](../spoiler/proteus.md) |
| Classic | 54 | [Classic](../spoiler/classic.md) |
| Maintenance Window / Wartungsfenster | 166 | [Set brief and mechanics](../set-design/sets/maintenance-window/brief.md) |
| Chrysalid Matrix | 74 | [Expansion integration](../runbooks/imported-expansion-cards.md) |
| Repeat Intrusion Patterns | 154 | [Expansion integration](../runbooks/imported-expansion-cards.md) |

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

Curated guides require an exact snapshot. The [guide contract](../architecture/deck-library/standard-deck-guide-validation.md)
covers victory paths and the pre-match display. Preserve the visibility
of a random deck choice. Display language does not alter deck identity.

## Deck lab and evidence

[Deck performance](../architecture/deck-library/deck-performance.md#grundplan)
combines economy, throughput, tempo, flow and effectiveness. Select a
comparable field and inspect actual decisions for the cause of an
unexpected value. Separate human and AI results and keep software and
deck revisions explicit.

The [reference matrix](../architecture/deck-library/deck-performance.md#auswertung-der-vollständigen-referenzmatrix)
contains 144 pairings of ten games. Its 1,440 records and the existing
opponent plans remain intact. A core of four opponents per side plus two
stress opponents is a proposal. Choosing the comparison field and
resolving 56 Runner economy attributions remain open.

### Operations and open cases

The [daily lab procedure](../runbooks/deck-lab.md#tägliche-laborbetreuung)
runs at 04:00 Europe/Berlin and targets about 48 hours of work. Check the
live queue, version bindings, registry and current assignments before
continuing. The procedure defines which original cases may be replayed.
A fix in the source tree alone cannot establish a successful measurement.

The following snapshot is from the local report
`docs/Berichte/Decklabor/Betreuung/2026-12-27/Bericht.md` at 04:15 CET.
It describes build 13356. Recheck the report directory for later results.

- The 22 previous cases and two additional access failures from series 19
  have confirmed results with one rating per match. In the new backlog,
  five cases belong to blocked P2 jobs. Seven cases from series 20, 21
  and 24 were prepared locally as four P2 packages. Check the authorized
  remote revision and [private attachments](../runbooks/deck-lab.md#private-textanlagen-für-dot)
  before any handoff. Preparation alone does not put a job in the queue.
- Series 01 remains paused. Series 14 is blocked. Exclude series 27, 36
  and 38 from available capacity because Schlagzeilenjäger changed from
  1.0.0 to 1.1.0. Preserve the original inputs, seeds and prior successes.
- The 55 historical successes without complete turn measurements remain
  unrated. Keep the legacy hold and the stopped case
  `zufall-08-normal-b12472/b8-r1-c5`. Check the source record before
  retrying any individual failure.
- The separate mixed-deck block 203000–203999 completed with 1,000 passes.
  The next number recorded was 204000. The holds on **200341, 200589 and
  200875** remain in force. Respect the reservation journal. Mixed random
  tests do not contribute deck ratings.

For self-play use the [evidence registry](../runbooks/ai-selfplay-evidence-registry.md)
and its backups. Local reports live under `docs/Berichte/` outside Git.
Keep required original evidence, incomplete measurements and baselines.
The database and the current job records determine what is still open.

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
- **SP-968** remains a scoring question. In pairing 1009 with *Mobile
  Werkstatt* and *Geplanter Verschleiß* 0.2.0, the Corp failed to score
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

| Change | Evidence to inspect |
| --- | --- |
| Rules or state transitions | Legal offer and rejection, actual outcome, hidden information, replay, state hash and random draws |
| Engine structure | `check:engine-source-structure` and its self-test when changing the guard |
| AI behavior | Decision ownership, native action, relevant structure, hint and package boundary checks |
| Cards and translations | Live CardSpec, selected renderer and language checks, visible consequences from both sides |
| Product output | Release boundary, relevant packaging and isolated smoke checks for the target platform |
| Documentation | Live incoming links, machine-read sources and `git diff --check` |

Keep this page focused on current decisions, unresolved issues and where
to continue. Put reusable technical detail in the responsible contract
or runbook. Git retains past implementation steps. Apply the
[documentation policy](../decisions/docs-retention-current-state-policy-2026-07-08.md)
when a plan or review stops serving an active purpose.
