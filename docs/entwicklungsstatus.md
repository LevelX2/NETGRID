# NETGRID – Entwicklungsstatus

NETGRID is a private web application for rules-driven play against people
or bots. Start with the project page for the current decisions, evidence
and next steps. The [documentation index](README.md) covers the other
parts of the application.

## Active projects

### Picasso

[Picasso](architecture/card-images/projekt-picasso.md) replaces illustrations
that are hard to recognize during play. Round 11 is published in both v13 packages.
The next review covers 715 original illustrations. Each round ends with
a [storage and cleanup check](architecture/card-images/projekt-picasso.md#nach-jeder-runde-aufräumen).

### Enemy

[Enemy](architecture/ai/projekt-enemy.md) asks whether visible play can
predict an attack on a particular fort or the use of a tag to deal damage.
The work is still in planning. Start with the Corp and check whether existing
games show both the first signal and the last genuine choice in each case.

### Meister

[Meister](architecture/ai/projekt-meister.md) aims to improve Maestro’s play
at practical response times while preserving Oldboy’s selection rules.
The [inventory](architecture/ai/projekt-meister.md#bestandsaufnahme-der-zehn-module)
covers all ten Corp plan modules. All ten have passed individual and
[joint technical review](architecture/ai/projekt-meister.md#ergebnis-der-gemeinsamen-abnahme).
Maestro now checks whether a [scoring remote can withstand a bypass](architecture/ai/projekt-meister.md#schutz-bis-zur-wertung-in-trq-18)
and whether the Corp can still afford to score.
[Execution time](architecture/ai/projekt-meister.md#rechenzeit-der-planprüfung)
fell by 36% in the initial comparison of nine selected decisions.
A separate comparison of the same positions measured the effects of
sharing card and ICE calculations and avoiding an intermediate JSON
conversion. This saved 7.8% with the earlier evaluation. With the new
fort evaluation, times varied too much to establish a consistent gain.
For each evaluation the optimizations preserved choices, strategy
comparisons and replay results. In 16 reconstructed decisions, the
[direct agenda installation review](architecture/ai/projekt-meister.md#ergebnis-der-schlankeren-einbauvorschau)
avoided 4,387 full board projections. Maestro retained the same offers,
prices, decisions and replays, including the full information needed
for the next Runner turn. Total selection time fell by 5.8% in one order
and 9.6% in the other.
Server response times and playing strength remain to be tested.
Work on the vocabulary and quality criteria for card hints is on hold
while Maestro's fort construction and scoring decisions are reviewed.
[Hand and agenda management](architecture/ai/projekt-meister.md#einzelabnahme-von-hand-und-agenden)
assesses the hand impact of other plans’ actions and keeps cards needed
for a funded scoring route. [Economy](architecture/ai/projekt-meister.md#einzelabnahme-der-wirtschaft)
distinguishes spendable credits from temporary install and rez funds for
both bots. Maestro can now follow income from different sources through
several clicks to a newly affordable operation. The comparison can still
rate different cash balances equally.
[Scoring](architecture/ai/projekt-meister.md#einzelabnahme-der-wertung)
distinguishes safekeeping from a funded score. Maestro now checks the
deadline for each agenda after paying for defense, including forfeited
income and conditional payouts. It can reconsider installation on the
last click after several income actions.
[Defense](architecture/ai/projekt-meister.md#einzelabnahme-der-verteidigung)
compares the cost of protecting each server with the scoring deadline,
even when all activations are affordable. Both bots now release the
reserve for an extra layer when active ice already stops the Runner.
[Scoring remote](architecture/ai/projekt-meister.md#einzelabnahme-des-wertungsforts)
distinguishes a free slot from an installation that displaces an asset.
Maestro compares the cost of building or reusing a fort even after the
opening when the deck prepares for a future agenda. It checks the scoring
deadline using the costs that apply after replacement.
[Ambush and bluff planning](architecture/ai/projekt-meister.md#einzelabnahme-von-fallen-und-bluff)
tracks what the Runner has seen, the occupied slot and the credits
available for a response. Maestro can compare immediate income even
when it funds a trap. Damage and payment depend on an actual access.
[Punishment planning](architecture/ai/projekt-meister.md#einzelabnahme-der-bestrafungsplanung)
keeps distinct continuations of a single opening action visible to
Maestro. Both bots reserve the cost of a trace bid and each operation
from spendable credits. They account for public surcharges and separate
possible damage from damage the Runner cannot prevent. Maestro checks
which routes remain after another plan spends a click or consumes a card.
The relative value of conditional damage remains open.
[Punishment execution](architecture/ai/projekt-meister.md#einzelabnahme-der-bestrafungsausführung)
binds a trace bid or ordered hardware targets to the action the Corp
actually chose. Both bots distinguish different uses of the same card.
After the Runner prevents damage, the campaign checks whether the next
hit can still win.
[Virus pressure](architecture/ai/projekt-meister.md#einzelabnahme-des-virusdrucks)
compares removing counters with spending the click elsewhere. Both bots
recognize when a selective removal can save the next mandatory draw.
Maestro revisits the choice after each projected action, including a
credit gain that pays for a removal at zero clicks. In a separate
position, Maestro scores three points while Oldboy clears the counters.
[Turn completion](architecture/ai/projekt-meister.md#einzelabnahme-des-zugabschlusses)
keeps free actions, payments and mandatory discards visible at zero clicks.
Both bots check whether a restricted installation is executable before
giving up the remaining actions. The [four handoffs](architecture/ai/projekt-meister.md#nachprüfung-der-vier-übergaben)
have been corrected and retested against TRQ 12, 24 and 25. Maestro now
accounts for the post-score payout and remaining defense, considers both
orders of adding ICE and an agenda to a new remote, and identifies the
last funded start for a scoring attempt. Its private forecast measures
the surviving cards after the hand planner's actual discard selection.
Maestro can also evaluate a new remote alongside the preferred site and
use the hand planner's discard choice when the ordinary installation
forecast ends at an unresolved hand limit. In 25 Manhunt positions this
increased priced direct agenda installations from 144 to 242 out of 430.
Five choices changed. Some decisions took over 40 seconds under concurrent
test load. Playing strength and response times still need separate evaluation.
The simulation series remains paused.
After installing ICE, Maestro can now consider installing
[an agenda in that fort](architecture/ai/projekt-meister.md#gemeinsame-gegenprobe-zum-korridor)
even without a prior funding request. After taking a credit, Maestro
also checks whether it can [score an agenda before the next Runner action](architecture/ai/projekt-meister.md#sofortige-wertung-nach-freiem-einkommen).
In [Golden Loop decision 5](architecture/ai/projekt-meister.md#beschleunigung-beim-behalten-der-agenda),
Maestro now keeps the agenda in HQ. An operation already in hand makes
scoring on the next turn possible with six available credits. With five,
the same line falls one click short. In [decision 72](architecture/ai/projekt-meister.md#alle-credits-für-den-schutz-von-hq),
the Corp spent 17 credits on HQ. The Runner kept all three programs
and paid enough to put a two-card R&D access beyond the visible budget
on the following turn. Passing would have preserved more scoring options.
No change to the rez decision was justified in this position.
In the [BBS review](architecture/ai/projekt-meister.md#bbs-flüsterkampagne-nach-den-drei-korrekturen),
the turn planner now excludes withdrawals from displaced assets.
Maestro checks for a same-turn payout even when Economy would pass
on the installation. With plan memory intact, decision 19 now leads
to two withdrawals and four available credits. The opportunity cost
of displacing the asset remains open.
The [local four-way trial](architecture/ai/projekt-meister.md#vier-varianten-für-das-nächste-testspiel)
for hard Maestro changed one of 22 decisions across the five
[TRQ 12 positions](architecture/ai/projekt-meister.md#fünf-prüfstellungen-aus-trq-12). The wall moved from
R&D to HQ. Earlier scoring still needs work.
The [earlier comparison](architecture/ai/projekt-meister.md#unterbrechungen-der-schlussprüfung)
remains paused with 51 of 1,280 pairs complete.

### Proper Engine

The [Proper Engine review](architecture/engine/proper-engine.md#gesamtbilanz-nach-u62)
covered all 1,637 original files. All 36 initial high-severity findings
are resolved. Local `main` at `0d1c4fca06` includes [U61 and U62](architecture/engine/proper-engine.md#lokale-abnahme-von-u61-und-u62)
for Corp planning after Edgerunner Temps and the funding preview for
multiple repairs. Reviews through P35 are complete. Of 1,762 files,
399 have changed and 125 are new since the initial review.

Matching groups of named production functions fell from 26 to four.
A separate scan found 12 groups among arrow functions, function expressions
and methods. [Next steps](architecture/engine/proper-engine.md#verbleibende-optimierungspotenziale)
include reviewing 15 production files changed by other projects since U54
and checking repeated lookups in card options. Dot is working on U63,
the type import cycle between Maestro forecasting and review in the AI
package. The AI structure check still reports this cycle.

### Better Tests

[Better Tests](architecture/better-tests/better-tests.md) has 499 accepted
orders. BT-171 now uses controlled native ICE positions; both existing variants,
replay, counterchecks and the targeted typecheck pass. Two packages remain:
F07 is ready for Dot's bound R4 preflight and its two native Linux HTTP cases;
F44 still needs release checks 07/08 on the next suitable Windows release.

### Deck lab and evidence

The [deck lab](architecture/deck-library/deck-lab.md) runs AI matches and
keeps random engine tests separate from deck ratings. **Series 26 and 44
must remain paused** with their successful games intact. Reconcile match
IDs with the registry before any separately authorized import and check
all retry restrictions before replaying a case.

### Chronik-Rework

Der [Chronik-Rework](architecture/localization/chronik-rework/Projektblatt.md)
führt Live-Spiel und Replay auf gemeinsame Ereignisfolgen zurück.
Nach den ersten Such-, Installations- und Rücknahmefamilien haben gemeinsame
Ergebnisbausteine und der Rückbau wiederholter Ausgaben Vorrang.
Der Dot-Zyklus prüft das Kernziel je Paket und regelmäßig über mehrere
Pakete hinweg, die Gesamtabnahme steht noch aus.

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
