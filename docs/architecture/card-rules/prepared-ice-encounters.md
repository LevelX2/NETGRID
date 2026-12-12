# Vorbereitete ICE-Begegnungen

Der CardSpec-Effekt `prepare_ice_encounter_strength` bindet eine Messung
an eine installierte Runnerquelle und ein installiertes ICE. Der signierte
ganzzahlige Betrag ungleich null und `exposeUnrezzed` sind unabhängige
Parameter. Unterstützt wird eine einzelne aktivierte Fähigkeit in
`runner_main` mit normalen Aktions- und Creditkosten. Andere Aufrufarten,
zusätzliche Effekte oder Quellenkosten werden im CardSpec-Vertrag abgelehnt,
bis ihre vollständigen Folgen am gemeinsamen Owner unterstützt sind.

Die Aktivierung ersetzt nur die Messung derselben Quelle. Ziele werden
vor der Zahlung über Fort und ICE-Index im aktuellen LegalAction-Angebot
gebunden und erneut validiert. Eine verdeckte ICE-Instanz-ID gehört nicht
in dieses Angebot. Das optionale Aufdecken nutzt den bestehenden
Aufdeckowner einschließlich Verhinderung und Betrachtungsfortsetzung;
weder Verhinderung noch Bestätigung bezahlen die Messung nochmals.

## Lebensdauer und gemeinsame Wirkung

- Die Messung überlebt Seitenzüge, Derezzung und Bewegung innerhalb der
  Installation. Sie ist kein Virus- oder Verschleißmarker.
- Der nächste tatsächlich begonnene Run bindet alle offenen Messungen,
  unabhängig von Fort und Runquelle.
- Erst der wirkliche Encounter-Eintritt nach Eintrittskosten und
  Vorbereitungsfenstern verbraucht eine passende Messung. Bypass und
  bloßes Anfliegen lösen sie nicht aus. Mehrere Quellen addieren sich.
- Der Betrag wird über `addEncounterIceStrengthBonus` in den vorhandenen
  Begegnungszustand übernommen. Dessen Ablauf-, Schutz- und
  Stärkeableitungsregeln bleiben führend. Nach Verbrauch ist der Bonus
  unabhängig vom späteren Quellenverlust; eine erneute Begegnung erhält
  ihn nicht nochmals.
- Ein Runende ohne passende Begegnung löscht die Messung. Tatsächlicher
  Installationsverlust von Quelle oder Ziel löscht sie sofort.
  Wiederinstallation derselben Instanz übernimmt keine Messung.

Die normale Engine-Stärkeableitung ist signiert. Eine allgemeine
Nulluntergrenze wird hier nicht eingeführt: Die besondere Untergrenze
für Verschleiß und bestehende Schutzwirkungen gelten am gemeinsamen
Ableitungsowner. Eine pauschale Nulluntergrenze aus einem theoretischen
Fachbericht ersetzt diese aktuelle Regel nicht.

## Bedingte Fakten und KI

`installedCardEncounterProjection` verwendet denselben
Messungsverbrauch wie die Ausführung und anschließend die vorhandene
Stärke- und Subroutinenableitung. Die Projektion bindet die Annahme
`same_installations_at_first_target_encounter`, StateVersion, Run-ID
sowie jede Quelle, ihren Betrag und ihre Erzeugungsversion.
Unbekannte ICE erhalten keinen erfundenen Nachherwert.
Die Projektion ändert den echten Zustand nicht. Der AI-DTO erhält und
validiert diese Bindungen einschließlich der sichtbaren installierten Quellen.

`runner.expose_information` besitzt Installation, aktuelle Aktivierung
und Betrachtungsfortsetzung des Informationswerkzeugs. Der Compiler
erhält Betrag, Begegnungszeitpunkt und unabhängiges Aufdeckmerkmal bis
zum gemeinsamen Semantikprofil. Die Aktivierung bindet die kanonische
Fähigkeit, ihre aktuellen Kosten und die öffentliche Zielposition.
Die Bewertung bleibt beim vorhandenen Informationsowner; bekannte
Information allein rechtfertigt keine erneute Zahlung.
Nach einer Informationsgrenze nutzt die Runplanung neue Engine-Fakten.
Es gibt keine KI-Stärkeformel und keine Garantie, dass der nächste
Run das Ziel tatsächlich erreicht.

## Umsetzungs- und Prüfvertrag

| Pfad                                                   | Gemeinsamer Owner und Nachweis                                                                                                                                                                  |
| ------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| CardSpec → Angebot → Validierung → bezahlte Ausführung | `card-spec-validation`, aktivierte Ability-Runtime und `prepared-ice-encounters`; signierte Beträge, unabhängiges Aufdecken, kostenlose und bezahlte Varianten, ungültige Aufrufarten           |
| Runbeginn → Eintritt → Runende                         | `run-core-execution`, `encounter-entry`, `run-end-cleanup`; tatsächliche Bindung, einmaliger Verbrauch, fremdes Fort und Runabbruch                                                             |
| Installationsverlust                                   | `zone-mutation.removeFromAllZones`; Quelle und Ziel, Bewegung ohne Verlust, Wiederinstallation                                                                                                  |
| Stärke und Projektion                                  | `encounter-ice-strength`, `installed-card-encounter-projection`, `visible-run-quote`; gleiche Mutation und Ableitung, mehrere Kopien, negative Werte und Versionsbindung                        |
| KI                                                     | Compiler → Semantikprofil → Informationsowner → Zugplanung → native Action/Choice; Installation, Zahlung und Betrachtung mit Konkurrenzaktionen, begründeter Verzicht bei bekannter Information |
| Darstellung                                            | gemeinsame ICE-Zielpräsentation und `public-ice-measurement-context`; native/nummerierte Angebote, DE/EN/FR-Chronik aus beiden Spielersichten                                                   |

Die fokussierten Regressionen liegen in
`packages/engine/src/index-tests/mechanics/prepared-ice-encounters.test.ts`,
`packages/ai/src/runner/expose-information/prepared-ice.native.test.ts`,
`packages/cards/src/card-spec-validation.test.ts` und
`apps/web/app/prepared-ice-presentation.test.tsx`.
Engine- und KI-Szenarien prüfen native Übergänge einschließlich Replay und
StateHash; gezielte Zustandsfixtures kennzeichnen die Installationsgrenzen.
Diese Nachweise sind keine Balancepartien.

Öffentliche Messungsereignisse enthalten Quelle, öffentliche Zielposition,
Status und Betrag. Ein verdeckter Zielname wird daraus nicht abgeleitet.
Aufdecken und das Ende der Betrachtung verwenden den vorhandenen
Aufdeck-Ereignispfad. Die Chronik zeigt Setzen, Ersetzen, Verbrauch und
Ablauf neben der tatsächlichen ursprünglichen Aktion.
