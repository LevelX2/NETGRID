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

The [Proper Engine review](architecture/engine/proper-engine.md#gesamtbilanz-nach-u54)
covers the original 1,637 files and the follow-up work through U54.
Local `main` includes the Edgerunner timing and AI changes and the credit
check fix at `97fcfb8f83`. All 36 initial high-severity findings are
resolved. Dot has three new reviews (P30–P32) and two implementation
assignments (U55 and U56) in the queue. Local acceptance is pending.

Of the 1,745 current files, 383 have changed and 108 are new since the
initial review. The number of groups of matching production function
bodies fell from 26 to four using the same formatting rules. The
[follow-up assignments](architecture/engine/proper-engine.md#verbleibende-optimierungspotenziale)
start with checking existing evidence for 25 production files changed
outside the U46–U54 work since the P29 baseline.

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
