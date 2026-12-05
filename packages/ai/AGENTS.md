# AI-Regeln

## Pflichtquellen vor Änderungen

Vor dem ersten Patch an produktivem KI-Verhalten den Änderungskompass vollständig und die übrigen Quellen nach betroffenem Owner lesen. Bereits gelesene unveränderte Inhalte wiederverwenden; reine Format- oder Dokumentationskorrekturen benötigen keinen vollständigen Preflight:

1. `docs/architecture/ai/change-compass.md`
2. `docs/architecture/ai/README.md`
3. die einschlägigen Abschnitte in
   `docs/architecture/ai/planning-architecture.md`
4. den betroffenen [Runner-Owner](../../docs/architecture/ai/runner-plan-contracts.md)
   beziehungsweise [Corp-Owner](../../docs/architecture/ai/corp-plan-contracts.md),
   mit Codezuordnung in der AI-README;
5. bei Plan-first-, Choice- oder Ownership-Arbeit zusätzlich
   `docs/architecture/ai/turn-campaign-planner.md`

Der Änderungskompass verdichtet das allgemeine KI-Zielbild und das
Planebenen-Konzept zu Haltung, Autoritätskette, Schichtzuordnung und
Pflichtnachweisen. Bei Unklarheit oder Änderungen am gemeinsamen Rahmen sind
die dort verlinkten Gesamtdokumente selbst zu lesen. Die führenden
Architekturverträge gehen lokalen Reparaturideen, der ersten auffindbaren
Hilfsfunktion und einem kurzfristig grünen Einzeltest vor.

## Entscheidungsautorität und Ownership

- Die produktive KI ist Plan-first. Eine Action besitzt außerhalb der
  gewählten Planinstanz, ihres Steps und ihrer Route keine eigene
  Handlungsautorität.
- Vor jeder Verhaltensänderung den fachlichen Owner benennen und im Codepfad
  nachweisen. Bestehende Owner werden erweitert; daneben entsteht kein zweiter
  Chooser, Override, Fallback, Sensor mit Empfehlung oder paralleler Plan.
- `corp.defend_servers` ist alleiniger Owner für globale ICE-Allokation,
  ICE-Installation, Schutzbewertung und Rez-Entscheidung. Score-, Remote-,
  Economy-, Handmanagement- und Kartenresolver dürfen nur typisierte Bedarfe
  oder Engine-Facts liefern.
- Choice-Payload-Auflösung erfolgt erst nach Plan-, Step-, Routen- und
  Actionwahl. Ein Resolver darf nur die exakt gebundenen Optionswerte dieser
  Action vervollständigen; er darf weder die Planwahl neu öffnen noch eigene
  Domainlogik anstelle des zuständigen Plans einführen.
- Benötigt eine Engine-Choice eine neue Ziel-, Karten-, Server-, Ressourcen-
  oder Strategiebewertung, wird diese im zuständigen Planmodul modelliert und
  über Continuation beziehungsweise `PlanExecutionOrigin` an die Choice
  gebunden. Ohne diese Bindung gilt fail-closed.
- Die Zuordnung einer Choice zu einem Planowner ersetzt dessen fachliche
  Bewertung nicht. Ein gemeinsam genutzter Choice-Faktenerzeuger legt keine
  Ressourcen- oder Strategiewahl vor der Bewertung im zuständigen Fachplan
  fest. Fachliche Bewertungshelfer gehören zum nachgewiesenen Bewertungsweg
  dieses Owners; der Dateipfad allein entscheidet darüber nicht. Für fachlich
  abwägbare optionale Zahlungen umfasst der Nachweis einen relevanten
  Bezahlfall und einen Verzicht trotz grundsätzlich ausreichenden Guthabens.

## Daten- und Engine-Grenzen

- Die KI konsumiert nur side-sichere `PlayerView`, side-gefilterte
  `PublicEvents`, vorhandene `LegalActions` und ausdrücklich erlaubte
  Metadaten.
- Die KI erhält niemals den vollständigen `GameState` und leitet nichts aus
  verdeckter gegnerischer Hand oder verdecktem gegnerischem Stack ab.
- Die Engine bleibt alleinige Regelautorität. Die KI erzeugt keine
  `LegalActions`, verändert keine Legalität und führt keine Ersatzaction
  außerhalb der gewählten Action-ID aus.
- Hypothetische Zustandsänderungen benötigen neu abgeleitete Engine-Fakten;
  Quotes des Ausgangszustands werden nicht als Nachherbeweis wiederverwendet.
  Annahme, Quelle, Option und StateVersion bleiben gebunden, `unknown` bleibt
  ohne behauptete Zahlenwerte. Unabhängige CardSpec-Parameter werden weder
  auseinander abgeleitet noch auf bisher vorkommende Kombinationen begrenzt.
  Dafür gilt der [gemeinsame Erweiterungsvertrag](../../docs/architecture/central-card-specification-and-registry-target-state-2026-08-09.md#generische-engine-primitive-bleiben-eigenständig).
- Timeout- oder ungültige Entscheidungen müssen sicher und sichtbar
  fail-closed behandelt werden; ein generischer Verhaltensfallback darf keine
  fehlende Plan- oder Domainlogik kaschieren.

## Pflichtnachweis für KI-Fixes

- Test mit realistischem `PlayerView` und echten beziehungsweise exakt
  nachgebildeten `LegalActions`.
- Nachweis des zuständigen Plans, Steps und der Route.
- Bei Choices: unveränderte `actionId`, Planinstanz und Executor sowie exakte
  StateVersion-/Optionsbindung.
- Keine zweite Entscheidungsautorität, keine illegalen Actions und kein
  Hidden-Info-Leak.
- Während Diagnose und iterativer Umsetzung läuft zunächst nur der kleinste
  fokussierte Test, der den realen Fehlpfad und die unveränderte Ownership
  belegt.
- AI-Typecheck sowie aktive Struktur-/Hint-Gates laufen, wenn die Änderung
  Typoberflächen, Paketgrenzen, gemeinsame Verträge, Hints oder die geprüfte
  Struktur berührt, ansonsten gesammelt am nächsten bewussten
  Integrationscheckpoint.
- Die vollständigen AI-Shards laufen bei breiter Wirkung, am vereinbarten
  Phasen-/Release-/`Endfinale`-Checkpoint oder auf ausdrücklichen Nutzerwunsch,
  nicht automatisch nach jedem lokalen KI-Fix.
