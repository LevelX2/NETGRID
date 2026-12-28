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
- Bei Änderungen an Choices, Zahlungen, Einkommen, Schaden oder Runs die einschlägigen [Regeln zu Kosten und Wirkung](decision-contracts.md#choices-kosten-und-wirkung) anwenden.
- Kartenregressionen liegen in den regulär entdeckten Paketpfaden; bloße
  manuelle Root-Testaufrufe sichern keine Workspace-Regression. Tests prüfen
  fachliche Owner, Wirkung und Zeitpunkt statt zufälliger exakter Aktionsfolgen.
  Eine eingeschränkte Startaktion oder manuell ausgelöste Wirkung ist als
  kontrollierte Fortsetzung zu kennzeichnen und belegt keine freie Planwahl.

## Daten- und Engine-Grenzen

- Ein entdeckter Plan oder `ai_supported`-Hint belegt keine ausführbare Linie. Neue Zusatzpreise müssen den tatsächlichen Plan-Kopf durch Kostenprüfung und Zugrestsuche bis zur nativen Ausführung tragen. Quellenabschaltung und daraus folgende Kapazitätsverluste werden dabei aus aktuellen Engine-Fakten übernommen. Bedingte Engine-Stärken werden weder lokal addiert noch begrenzt. Optionale Ressourcenentscheidungen einschließlich Verzicht sind bewertete Steps des Fachowners; Ausführungsbinder reichen deren unveränderte Auswahl und tatsächliche Kosten weiter.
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
- Änderungen gemeinsamer Quote-Typen bis in verschachtelte DTO-Leser,
  aktuelle relationale Bindung und native Ownerausführung verfolgen.
  Dieselbe Quellenform verwendet einen gemeinsamen positiven Validator mit
  typvollständiger Feldliste. Pflichtfelder bleiben erhalten; Verfügbarkeit,
  Zone, Leerungsfolge und automatische Zahlung sind unabhängige Bindungen.
  Eine native Kombination der betroffenen Mechaniken gehört in den regulären
  AI-Paketlauf; Einzeltests des direkten Zahlwegs ersetzen sie nicht.
- Bei Brettänderungen alle betroffenen Empfänger nach vollständigen Kosten
  neu quotieren: Ein lokales Zielprofil beweist keine Invarianz relativer ICE,
  dynamischer Subroutinen oder passiver Rigbeiträge. Die Mechanikerkennung
  umfasst die ganze Kostenunion; Wiederverwendung und Reparierbarkeit werden
  getrennt bewertet. Aktuelle Aktion und bedingte Vorbereitung teilen den
  Engine-Übergang, behalten aber getrennte Zeit- und Angebotsbindungen.
- Timeout- oder ungültige Entscheidungen müssen sicher und sichtbar
  fail-closed behandelt werden; ein generischer Verhaltensfallback darf keine
  fehlende Plan- oder Domainlogik kaschieren.
- Bei Projektionen, Kosten, Quellen, Brettänderungen und Ressourcen die betroffenen [Projektionsverträge](decision-contracts.md#projektionen-und-ressourcen) lesen.
## Pflichtnachweis für KI-Fixes

- Dieselben fachlichen Nachweise gelten bereits bei der Erstumsetzung einer
  Karte. Legalität, ein Hint, ein gewählter Plankopf oder eine formale
  Choice-Bindung allein belegen keine richtige Bewertung. Verfolge den
  nativen Kopf über Kosten, abhängige Empfänger und notwendige Folgeaktionen
  bis zum behaupteten Ergebnis. Ergänze einen unterscheidenden Gegenfall:
  Die konkurrierende Aktion bleibt legal und grundsätzlich bezahlbar,
  ihre tatsächlichen Folgen ändern aber die sinnvolle Ownerentscheidung.
  Der Test muss eine plausible unvollständige Bewertung erkennen können.
  Bei Brettänderungen variiert ein abhängiger Empfänger; bei bekannten
  Zugriffen variieren Gefahr, Prävention, Preise und gemeinsam verbrauchte
  Mittel. Reine Ausführungstests und mehr Metadaten ersetzen dies nicht.
  Neue KI-Verhaltensregressionen liegen im regulär entdeckten AI-Paketpfad,
  damit Pakettests und AI-Shards sie ausführen. Eine nur manuell gestartete
  Root-Testdatei belegt die regelmäßige Absicherung nicht.
- Für betroffene Planfolgen, Choices, Ziehen, Installation, Runs und Ressourcen gelten zusätzlich die [Nachweise für Entscheidungsfolgen](decision-contracts.md#nachweise-für-entscheidungsfolgen).
- Test mit realistischem `PlayerView` und echten beziehungsweise exakt
  nachgebildeten `LegalActions`.
- Nachweis des zuständigen Plans, Steps und der Route.
- Bei Choices: unveränderte `actionId`, Planinstanz und Executor sowie exakte
  StateVersion-/Optionsbindung.
- Neue Engine-Fakten auch in betroffenen gespeicherten Testinputs nachführen.
  Aktuelle Testmodelle deklarieren ihre Annahmen und Zustandsrecords; fehlende
  Quotes rechtfertigen weder produktive Altformatleser noch lokale Regelkopien.
- Keine zweite Entscheidungsautorität, keine illegalen Actions und kein
  Hidden-Info-Leak.
- Prüftiefe und Ausführung folgen den
  [projektweiten Testregeln](../../docs/runbooks/testing.md). Der fokussierte
  Test belegt den realen Fehlpfad und die unveränderte Ownership.
- Bei Änderungen an Typoberflächen, Paketgrenzen oder gemeinsamen Verträgen
  lokal die betroffenen Typen und Aufrufer gezielt prüfen. Den vollständigen
  KI-Typecheck gemäß den [TypeScript-Regeln](../../docs/runbooks/testing.md#typescript-prüfungen)
  auf GitHub bündeln. Auch `lint` und `build` im KI-Paket führen ihn aus.
  Betroffene Struktur- und Hint-Gates bleiben erforderlich. Lokale
  KI-Gesamtläufe nur auf ausdrücklichen Nutzerauftrag starten.
