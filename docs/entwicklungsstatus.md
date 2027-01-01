# NETGRID – Entwicklungsstatus

NETGRID is a private web application for rules-driven play against people
or bots. Start with the project page for the current decisions, evidence
and next steps. The [documentation index](README.md) covers the other
parts of the application.

## Active projects

### Picasso

[Picasso](architecture/card-images/projekt-picasso.md) replaces illustrations
that are hard to recognize during play. The latest artwork is in use.
Review the remaining original images for clarity and fit with the cards.

### Enemy

[Enemy](architecture/ai/projekt-enemy.md) asks whether visible play can
predict an attack on a particular fort or the use of a tag to deal damage.
The work is still in planning. Start with the Corp and check whether existing
games show both the first signal and the last genuine choice in each case.

### Meister

[Meister](architecture/ai/projekt-meister.md) aims to improve Maestro’s play
while keeping response times practical. The [agreed design](architecture/ai/projekt-meister.md#verbindliches-zielbild-für-maestro)
gives plan modules responsibility for proposing moves and assessing what
remains possible, while the turn planner compares the Corp’s strategic options.
Oldboy remains the default. The [first-stage checks](architecture/ai/projekt-meister.md#vergleichsstand-und-messungen-für-maestro)
trace the opening and the damage counterplay, distinguish historical evidence
from controlled replay and measure the cost of the current search.
[Stage two](architecture/ai/projekt-meister.md#fortbau-und-freie-fortsetzung-in-etappe-2)
reassesses scoring opportunities after ICE installation. With nine starting
credits, Maestro funds the prepared fort on both remaining clicks in the
controlled opening. The ordinary first search still selects HQ.
Both [stage three search variants](architecture/ai/projekt-meister.md#suchverfahren-und-risikoprobe-in-etappe-3)
find the funded remote from the first click in the reconstructed opening.
Uniform search was compared with H. Guided
search made the same choices on the matched development positions.
The weighted opening was tested separately. In the [checks before stage four](architecture/ai/projekt-meister.md#auswahl-und-ausführung-im-zwischenschritt),
Maestro can keep a safer improvement when a higher-priced option fails
its own risk or funding check. The original recording failures are resolved.
The simulator can reproduce H's previous selection on the current engine.
In the controlled remote opening, uniform scores two points by the deadline
even after the attack. The [64 paired development starts](architecture/ai/projekt-meister.md#nachzählung-auf-frischen-entwicklungsstarts)
all completed with verified replays. In five starts, a tie among better
admissible actions left a lower-rated suggestion in place. The win-rate
effect remains open. The [comparison against H before stage two](architecture/ai/projekt-meister.md#zwischenvergleich-vor-der-ausweitung)
used 192 new paired starts. Development runs record decision times
without a time cutoff. Search budgets, the 600-action cap and technical
stops remain in force. The owner will set [response-time limits](architecture/ai/projekt-meister.md#entscheidungen-vor-dem-spielvergleich)
before the final evaluation.
Live play retains H's ordinary search.
The resumed comparison stopped at start 028 with
`corp_ice_destination:missing_result` in the ICE recording. The original
Defense recommendation now keeps its own bound receipt when strategic
selection chooses another route. All three procedures complete the original
start with matching journals with and without extra diagnostics and verified
replay. The 27 earlier pairs remain bound to their original source version.
The [fixed comparison](architecture/ai/projekt-meister.md#zwischenvergleich-vor-der-ausweitung)
has now completed all 192 pairs with verified replay and no technical
failure. Eight pairs reached the action cap and were excluded from win
scoring. Both procedures won 70 of 184 scored pairs. Twelve winner changes
favoured each procedure. The paired 95% score interval for the difference
is −5.51 to +5.51 percentage points. No agreed loss boundary triggered a
stop, and a strength gain remains unproven. Rent to Own War Engine lost
four wins without an offsetting gain. In [one of those games](architecture/ai/projekt-meister.md#vier-verlorene-siege-mit-rent-to-own-war-engine),
H already chose a different action when it reassessed the planned
continuation. In the other three, only uniform search changed the action.

The [selection correction before stage four](architecture/ai/projekt-meister.md#wahl-zwischen-besseren-agendaeinbauten)
lets the planner select among tied, higher-rated agenda installations
that passed the existing risk checks. Six recorded decisions changed
in isolation. All 20 vetoes held. In three older positions the runner
stole the newly installed agenda. In eight fresh pairs one selection
changed in 821 decisions. Maestro scored three points with the new
choice but still lost. All 16 games completed with verified replay.
Only start 005 required another paired run after a fix for ordering
two automatic payouts at the start of a Corp turn.
The selection correction would leave all four lost wins unchanged.
There is no established playing-strength gain.

The [stage four defense check](architecture/ai/projekt-meister.md#eingeplante-und-tatsächliche-abwehr-in-etappe-4)
matched the last priced Corp choice to the first relevant encounter
in the next Runner turn. Eight fresh H games across eight Corp decks
finished with verified replays. The Runner reached 17 of 54 ICE with
consistent activation forecasts. The Corp could activate all 17 and
paid the expected cost for 14. Three declines came from two attacks.
In a controlled branch, activating the ICE at 15/166 prevented access.
At 004/25 swapping two unseen cards left the Corp input and choice
unchanged. In [one losing run](architecture/ai/projekt-meister.md#warum-die-äußere-aktivierung-in-start-1-zählt)
the Corp could have combined three activations to prevent the winning
access. One additional Runner credit reversed the result. The six
controlled variants share one origin. There is no second independent
case of that error.

[Stage five](architecture/ai/projekt-meister.md#gegenproben-in-weiteren-deckfamilien-in-etappe-5)
corrected a funding error shared by both Corp bots. For a fixed, click-free
credit payout the Engine now reports how many uses the source's remaining
advancement counters can fund. The existing search checks the scoring
threshold and credit forfeits. Each payment needs a fresh legal action.
In 14 of 96 controlled sequences across two development decks the Corp
finished the score with 24 credits instead of zero at the same score.
The other 82 final states were identical. In two separate search probes
the second campaign payout helped in one position and displaced timely
R&D protection in the other. The regular search and module priorities
remain unchanged. A playing-strength gain remains unproven. Stage six
has not started.

### Proper Engine

[Proper Engine](architecture/engine/proper-engine.md) reviews the Rules
Engine for errors and repeated work. The initial static review is complete.
The shared installed-card lookup, fort counters and Proteus replay checks are integrated.
The Broker assertions and shared Corp test setup are integrated.
The Corp preview passes each bound choice directly to the projection.
U17 and U18 are integrated. Each unchanged response window or
funding step reuses its current offer. Each transition binds a fresh one.
The scored agenda credit fix is integrated. The Runner turn-start checks
found no rules error. [U19](architecture/engine/proper-engine.md#lokale-abnahme-der-ziehzahlung)
is integrated. A resumed draw payment uses one copy each of the state
and action. [U20](architecture/engine/proper-engine.md#lokale-abnahme-der-selbstschadensvorschau)
is integrated. Self-damage previews reuse the steps before a prevention
choice and isolate each response and random outcome.
[P05](architecture/engine/proper-engine.md#p05-und-die-umsetzungen-u21-bis-u25)
documents 15 groups approved for consolidation. [U21 and U22](architecture/engine/proper-engine.md#lokale-abnahme-von-u21-und-u22)
are integrated. [U23](architecture/engine/proper-engine.md#lokale-abnahme-von-u23)
is integrated. [U24 and U25](architecture/engine/proper-engine.md#gemeinsame-abnahme-von-u24-und-u25)
are integrated, completing all 15 approved groups.
Seven other groups need checks and four stay separate.
[Reviews P06 through P10 and P13](architecture/engine/proper-engine.md#auswertung-von-p06-bis-p10-und-p13)
led to [U26 through U28](architecture/engine/proper-engine.md#lokale-abnahme-von-u26-bis-u28).
All three are integrated. Encounter offers and rig views reuse strength
contributions. Incubator resolves its rule in one scan. Microtech shares
the host check while retaining its own memory-cost rules.
Private choice paths and several rule questions remain open.
[Reviews P11, P12 and P14](architecture/engine/proper-engine.md#lokale-auswertung-von-p11-p12-und-p14)
confirmed two redundant factory parameters, duplicate hardware lookups,
a shared strength decision and seven groups of test helpers.
[U29 through U32](architecture/engine/proper-engine.md#lokale-abnahme-von-u29-bis-u32)
are integrated on local `main` at `4a698ba1b0`. Break costs and receipts share one
hardware lookup. The two native AP cases each required 27 searches
instead of 54. Breaker removal and events share the phase decision.
Seven test helpers now replace 19 definitions. All 59 targeted cases passed.
[P14 and all 13 follow-up reviews](architecture/engine/proper-engine.md#lokale-auswertung-von-p14-a-bis-p14-m)
are accepted as analyses. All 383 TypeScript paths match the target,
including the 47 initially unavailable versions. The JSON fixture was
verified separately. The local comparison covers 20 subsequent changes
and 32 additional paths. All 32 targeted tests passed. The treatment of
multiple saved tag preventions in a single event remains an open rule question.
[U33 through U35](architecture/engine/proper-engine.md#p2-aufträge-aus-den-p14-folgeprüfungen)
are integrated on local `main` at `d88f803193`. Free rez choices compute variants
once per candidate. Each scored agenda contributes once to a payment.
Three search actions share a local target lookup. All 53 targeted cases
passed, along with a strict type check of the ten changed files and their
imports. The payment comparison matched in 90 cases with unique IDs.
[P15 through P21](architecture/engine/proper-engine.md#p3-gegenproben-aus-p14)
are P3 reviews. Their 21 stages cover payments, trace bids, tag prevention,
turn starts, ICE movement, run resolution and private choices.
They use the engine at `8a891e2211` and do not depend on the P2 patches.
[P15](architecture/engine/proper-engine.md#lokale-abnahme-von-p15) passed
local review on `d88f803193`. All 30 existing tests and seven independently
reconstructed cases passed. Local review of
[P16 through P20](architecture/engine/proper-engine.md#lokale-abnahme-von-p16-bis-p20)
confirmed three bugs. [U36 through U38](architecture/engine/proper-engine.md#lokale-abnahme-von-u36-bis-u38)
fixed all three on local `main` in `4aa65e7030`. Vortex now clears
Dr. Dreff’s temporary encounter on redirection. Moving Walking Wall
preserves Smarteye’s opportunity to expose the newly approached ICE.
Multiple Total Genetic Retrofits prevent simultaneous tags cumulatively.
All 63 selected engine tests and 36 web tests passed. The subsequent
[U39 review](architecture/engine/proper-engine.md#u39-importzyklus-im-zugriffsmodul)
passed on `e8c5a9e5e0` and is integrated on local `main` at `2f4c072f6e`.
Moving the shared zone mapping to an independent module removed the only relative import cycle. All 21 selected
access tests passed before and after the change.
[P21](architecture/engine/proper-engine.md#lokale-abnahme-von-p21)
completed the seven P3 reviews. All 11 existing tests, three probes from
Dot and four independent checks passed. No further fix was identified.
The [remaining work](architecture/engine/proper-engine.md#offene-arbeiten-nach-u39)
includes four groups of similar functions still under review and follow-up
checks on 26 files last changed outside U29 through U39.
All 25 older reports have passed local review within their documented scope.
The [next nine assignments](architecture/engine/proper-engine.md#dot-aufträge-nach-u39)
were assigned to Dot. [U40](architecture/engine/proper-engine.md#lokale-abnahme-von-u40)
was integrated into local `main` at `3547de92d2`. Each Cascade lookup
now uses the registry index after checking for a unique source. The seven
final state hashes and 14 player views matched across both versions.
[P22 through P24](architecture/engine/proper-engine.md#lokale-abnahme-von-p22-bis-p24)
passed 31 targeted checks. The Chiba payment flow records exactly one click
for installing Cascade.
[U41 and U42](architecture/engine/proper-engine.md#gemeinsame-lokale-abnahme-von-u41-und-u42)
passed 44 targeted checks and reached local `main` at `8554266795`.
U41 replaced 15 functions with two readers. All 203 observed transitions
matched before and after the change. U42 reduced the number of entries
inspected per virus access lookup from 971 to two.
[U43](architecture/engine/proper-engine.md#lokale-abnahme-von-u43)
passed all 58 comparisons and reached local `main` at `2635f638ee`. For three
markers across both views, counter label checks fell from 5,826 to 18
and hand size checks from 1,942 to two.
The measured reduction in entries inspected does not establish a general
speedup for complete actions.
[P25](architecture/engine/proper-engine.md#lokale-abnahme-von-p25)
confirmed all 13 paired decisions after Meister stage 3. Fact reuse
reduced computations from 146 to 64 in the two Corp main-phase cases.
[U44 and U45](architecture/engine/proper-engine.md#gemeinsame-lokale-abnahme-von-u44-und-u45)
passed local review. U44 retains the input frame because agenda, reserve
and run toll offers already reuse results. U45 shares side-specific
event history within each simulation run and reached local `main` at `2635f638ee`.
Projection and sanitization calls each fell from 21 to seven over six
actions. All 45 controlled comparisons matched, including ten full
decisions. End-to-end timing remains inconclusive.
[P26](architecture/engine/proper-engine.md#lokale-abnahme-von-p26)
confirmed four opportunities to share logic across ten functions.
All 21 synthetic comparisons, 13 targeted tests and six additional
checks passed. The local review also confirmed that ICE installation
can share the quote comparison with Trace and turn planning.
[U46](architecture/engine/proper-engine.md#lokale-abnahme-von-u46)
is on local `main` at `0c0f9ea837`. Two shared helpers
replace seven implementations. All 30 focused tests passed. Four
randomized selections and 38 replay steps matched the baseline,
including both player views for all six Spot Check rolls. The local
review corrected two incomplete test actions and shared the test helper
for key order.
[U47](architecture/engine/proper-engine.md#lokale-abnahme-von-u47)
is on local `main` at `474f761b72`. Setup and runtime
share identity modifier arithmetic. Card views and runtime share
subtype projection. All 18 comparison records matched across 55
transitions, including both player views and legal actions.
[P27](architecture/engine/proper-engine.md#lokale-abnahme-von-p27)
passed 29 targeted checks plus one local check. The draw replacements
need separate completion rules. All three search cards already share
selection and movement. Strategic Planning Group builds the same set
twice when resolving one choice. Reuse remains a small follow-up.
[P28](architecture/engine/proper-engine.md#lokale-abnahme-von-p28)
confirmed three defects, now fixed on local `main`. The
[five P28 decisions](architecture/engine/proper-engine.md#fachentscheidungen-zu-p28)
identify four further corrections. The plan selection and direct hand
growth contracts stand. No incorrect AI decision was reproduced in those
two cases. The decisions and [four P2 orders](architecture/engine/proper-engine.md#p2-aufträge-u51-bis-u54)
are on local `main` at `77510a938b`. U51 and U52 are integrated locally
at `8825aa4d00`. Only remaining temporary credits are returned, and
flatline stops further payments and pending rewards. U53 is integrated
locally at `b2cdd9329a`. Each AI Board Member offer resolves before the
mandatory draw. U54 passed local review in the worktree, including the
five AI cases for priority between Edgerunner installs. The credit-gain
check now skips fixture directories at every depth.
[P29](architecture/engine/proper-engine.md#lokale-abnahme-von-p29)
verified all 26 assigned paths and distinguished eight later changes.
All 65 focused tests and an additional numbered Mystery Box offer check
passed. Both reviews are on local `main` at `bb5cb44061`.
[U48 to U50](architecture/engine/proper-engine.md#gemeinsame-lokale-abnahme-von-u48-bis-u50)
passed 54 focused tests and reached local `main` at `325d8a99e7`.
U48 handles protected ICE
during Demolition Run. U49 clears Pox, Fait Accompli and Spy counters
when a remote collapses. U50 includes a local SQLite fix. Both players
see the Viacox selection live, after reconnecting and in participant
replays. Public replay views and downloads omit the private reveal.

### Better Tests

[Better Tests](architecture/better-tests/better-tests.md) aims to catch
regressions with fewer fragile checks. Reviews continue, with some results
still dependent on platform or asset checks. Match each remaining review
to the current files and verify that the tests still detect real faults.

### Deck lab and evidence

The [deck lab](architecture/deck-library/deck-lab.md) runs AI matches and
keeps random engine tests separate from deck ratings. **Series 26 and 44
must remain paused** with their successful games intact. Reconcile match
IDs with the registry before any separately authorized import and check
all retry restrictions before replaying a case.

### Chronik-Rework

Der [Chronik-Rework](architecture/localization/chronik-rework/Projektblatt.md)
führt Live-Spiel und Replay auf gemeinsame Ereignisfolgen zurück.
Dot setzt jeweils ein P2-Paket um; Codex prüft die Rückgaben unabhängig und
integriert abgenommene Änderungen im vereinbarten 30-Minuten-Zyklus.
Die direkte Stack→Rig-Programminstallation ist einschließlich N1-Nacharbeit abgenommen;
als Nächstes folgt der vorhandene temporäre Stack-/Heap-Installationsowner samt Zugendrückgabe,
während weitere Familien und Gesamtabnahme offen bleiben.

## Paused projects

### First Blood

[First Blood](architecture/deck-library/first-blood/first-blood.md) analyzes
deck strategies and shows which routes a bot can play. The display is in
use and does not change the bot's decisions. If work resumes, first decide
whether the Runner should identify a need before searching for a card.

## Open questions

- [Deck comparisons](architecture/deck-library/deck-performance.md#offene-arbeit-nach-priorität)
  still need a decision on core and stress opponents. Use existing records
  to resolve missing Runner income attributions.
- [Sealed](architecture/deck-modes/sealed/sealed.md) supports solo and
  two-player games. Check deckbuilding time, meaningful alternatives and
  bot playability in real matches.
- [Corp learning](architecture/ai/corp-learning-plan.md) fell short of the
  training threshold. Check which competing plans reach selection before
  another pilot and keep the independent evaluation set closed.

### Specific limits

- [Mara Voss](architecture/ai/corp-plan-contracts.md#offener-vorbereitungspfad-für-globale-ice-zählerreparatur)
  can repair ICE once active. The Corp may still miss the installation and rez.
- [Hidden Node](architecture/ai/hidden-node-capability-review.md) has proven
  funding routes. Keep the original list when testing initial investment
  and multi-turn setup from HQ.
- [SP-968 and Express Shutdown](architecture/ai/learned-evaluation.md#ausgangslage)
  raise questions about scoring and protection. Separate missing plans,
  evaluation and matchup effects before drawing conclusions.

## Rules and operations

- The [Rules Engine](architecture/engine/player-contract.md) alone decides
  legality. Submit only `PlayerActions` derived from `LegalActions`.
  Preserve deterministic replay, random draws and `StateHash`.
- Protect [hidden cards](architecture/engine/hidden-information-architecture.md)
  in player views, AI inputs, previews, WebSocket and reconnect payloads.
  Never disclose them in public events, public replays, client errors or ordinary
  logs. The private operator view may show the active AI's hand and plan,
  never the human player's hand. Privileged analysis may inspect both sides
  and must distinguish what the acting side knew at the time.
- Read the [AI rules](../packages/ai/AGENTS.md) before changing bot behavior.
  For cards, use the [shared sources](architecture/card-rules/card-authoring-sources.json)
  and check visible outcomes from both sides in German, English and French.
- Follow the [repository rules](../AGENTS.md) and [test guide](runbooks/testing.md).
  Reserve ports 3100 and 8787 for the main checkout. Isolate test ports,
  URLs, origins and databases. Keep local evidence and backups out of Git.
- [Studio](runbooks/set-design-studio.md) finishes started steps during a
  production pause and assigns no new work. Integration into `main` needs
  separate approval.
- Follow the [release guide](runbooks/github-releases.md). Local integration
  does not authorize publication, wiki updates or deployment to the VPS.
  Check the starting [Windows updater](runbooks/windows-updates.md) before
  relying on automatic rollback. On [Linux](runbooks/linux-release-output.md),
  verify data compatibility before reverting the application and images together.
- For host-specific records, follow the [private documentation policy](decisions/documentation-structure.md#private-dokumentation)
  in the main checkout. For page updates, follow the [documentation rules](decisions/documentation-structure.md#einstieg-und-zuständigkeit).
