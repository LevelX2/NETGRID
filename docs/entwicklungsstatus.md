# NETGRID – Entwicklungsstatus

NETGRID is a private web application for rules-driven play against people
or bots. Start with the project page for the current decisions, evidence
and next steps. The [documentation index](README.md) covers the other
parts of the application.

## Active projects

### Picasso

[Picasso](architecture/card-images/projekt-picasso.md) replaces illustrations
that are hard to recognize during play. Round 10 is published in both v12 packages.
The next review covers 745 original illustrations. Each round ends with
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
covers all ten Corp plan modules. Two have passed individual review.
[Hand and agenda management](architecture/ai/projekt-meister.md#einzelabnahme-von-hand-und-agenden)
assesses the hand impact of other plans’ actions and keeps cards needed
for a funded scoring route. [Economy](architecture/ai/projekt-meister.md#einzelabnahme-der-wirtschaft)
distinguishes spendable credits from temporary install and rez funds for
both bots. Maestro can now follow income from different sources through
several clicks to a newly affordable operation. The comparison can still
rate different cash balances equally. Scoring is next. All ten modules need
[joint verification](architecture/ai/projekt-meister.md#gemeinsame-abnahme-aller-zehn-module)
before further optimization.
The [earlier comparison](architecture/ai/projekt-meister.md#unterbrechungen-der-schlussprüfung)
remains paused with 51 of 1,280 pairs complete.

### Proper Engine

The [Proper Engine review](architecture/engine/proper-engine.md#gesamtbilanz-nach-u54)
covers the original 1,637 files and the follow-up work through U54.
Local `main` includes the Edgerunner timing and AI changes and the credit
check fix at `97fcfb8f83`. All 36 initial high-severity findings are
resolved. Of the 1,745 files at U54, 383 had changed and 108 were new
since the initial review. Groups of matching production function bodies
fell from 26 to four using the same formatting rules.

[All five follow-up assignments](architecture/engine/proper-engine.md#verbleibende-optimierungspotenziale)
passed local review. Local `main` includes U55 and U56 at `568dfcbd66`.
P32 found no consistent benefit for full AI decisions.
Local `main` includes [U57 through U60](architecture/engine/proper-engine.md#lokale-abnahme-von-u57-bis-u60)
at `aeb50c0558`. [U61 and U62](architecture/engine/proper-engine.md#lokale-abnahme-von-u61-und-u62)
passed local review for Corp planning after Edgerunner Temps and the
funding preview for multiple repairs. The
[temporary installation comparison](architecture/engine/proper-engine.md#gemeinsame-auswertung-von-p34-und-p35)
confirmed duplicate lookups. P34 and P35 are complete. The current
implementation stays in place because runtime gains varied across cases.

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
Dot bearbeitet jeweils eine P2-Einheit; Codex prüft die Rückgaben unabhängig
und integriert abgenommene Änderungen im vereinbarten 30-Minuten-Zyklus.
Mehrere Such-, Installations- und Rücknahmefamilien sind umgestellt;
als Nächstes folgt eine weitere kleine produktive Einheit am gemeinsamen
Modell, während weitere Familien und Gesamtabnahme offen bleiben.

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
