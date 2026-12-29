# Architektur-Dokumentation

Stand 29.12.2026

`docs/architecture/` enthält releaseübergreifendes Architekturwissen, das den aktuellen Systemzustand, Zielzustand, Schichtgrenzen oder verbindliche technische Verträge beschreibt.

## Project Lion

Die [Spielerisolation](engine/player-contract.md) regelt die Schnittstelle
zwischen Engine, Mensch und KI. Die [Stapelverarbeitung](engine/execution-stack.md)
regelt die Reihenfolge innerhalb der Engine, wenn eine Entscheidung eine
laufende Aktion unterbricht.

## Fachliche Leitfäden

Die [fünf technischen Leitfäden](../README.md#technische-leitfäden) erklären
Sprachwahl, Deckbau, beide importierten Erweiterungen, Wartungsfenster und
die Verwaltung der Kartenbilder.

## Better Tests

[Better Tests](better-tests/better-tests.md) führt die laufende Prüfung und Überarbeitung
des Testbestands: fachliche Aussage, Stabilität bei erlaubtem Wachstum,
Laufzeit, Dot-Abnahme und Nachpflege neuer Tests. Gemeinsame Anforderungen
stehen im [Testvertrag](test-tiers-and-package-boundaries-2026-07-10.md),
die Ausführung im [Test-Runbook](../runbooks/testing.md).

## Spielchronik

Das [Chronik-Rework](localization/chronik-rework/Projektblatt.md) führt Ziel,
Funktionsweise, belegten Stand, offene Pakete und Abnahme der gemeinsamen
Spielchronik. [Ablaufvertrag](localization/chronik-rework/Ablaufvertrag.md),
[Migrationskarte](localization/chronik-rework/Migrationskarte.md) und
[Messbasis](localization/chronik-rework/Messung.md) erfüllen getrennte technische
Referenz- und Prüfaufgaben.

## Vom Kartenentwurf zur Spielaktion

| Aufgabe | Zuständigkeit |
| --- | --- |
| Eine Karte mit vorhandenen Mechaniken ergänzen | Die CardSpec in `packages/cards` beschreibt Kosten, Effekte und Reihenfolge. Der generierte Index nimmt die Spezifikation auf. Engine, Katalog und KI lesen jeweils die für sie bestimmte Projektion. [CardSpec und Registry](central-card-specification-and-registry-target-state-2026-08-09.md) |
| Eine Spielregel ausführen | Die Rules Engine erzeugt die legalen Angebote, prüft die gewählte Aktion am aktuellen Zustand und erzeugt das Ergebnis mit Ereignis und StateHash. [Engine-Architektur](engine/README.md) |
| Eine Aktion auswählen oder darstellen | Der Webclient zeigt die für die Spielseite sichtbaren Informationen und Angebote. Die KI bewertet die Angebote in ihren zuständigen Planmodulen. [Kartenaktionsmenüs](ui/ui-structure-guide.md#kartenaktionsmenüs) · [KI-Planmodule](ai/README.md#planowner-und-implementierungen) |
| Eine Aktion im Match übernehmen | Der Server bindet die Eingabe an Match und Sitzung, übergibt sie der Engine und speichert die bestätigte Änderung in SQLite. Aus dem neuen Zustand erhält jede Seite ihre eigene Sicht. [Aktionspersistenz](maintenance/action-persistence-contract.md) |

Bei einer neuen Auswahlmechanik gehören das Erzeugen des Angebots, die Sicht
je Spielseite und die Auflösung in der Engine zusammen. Sobald die KI eine
fachliche Wahl treffen soll, kommt das zuständige Planmodul hinzu. Beim
Aufdecken von ICE zu Runbeginn bezeichnet `source` die Auswahlfamilie.
Run, Quellkarte, Fort und Zustandsversion stehen als typisierte Felder in
`runnerRunStartExposure`. Engine und KI prüfen sie am aktuellen Run.
[Erzeugung und Auflösung](../../packages/engine/src/game/run/run-start-exposure.ts) ·
[Prüfung der KI-Eingabe](../../packages/ai/src/actions/runner-run-start-exposure-facts.ts)

Die zulässigen direkten Paketimporte und die Reichweite der regulären
Kartentests stehen im [Vertrag zu Teststufen und Paketgrenzen](test-tiers-and-package-boundaries-2026-07-10.md).

## Bereiche

Zu den aktuellen Fachbereichen gehören unter anderem:

- `ai/`: aktuelle KI-Zielarchitektur und Plan-/Controller-/Trace-Verträge;
- `engine/`: aktuelle Rules-Engine-, Runtime-, Kartenlogik- und Ausführungsverträge;
- `central-card-specification-and-registry-target-state-2026-08-09.md`: führende CardSpec- und Registry-Architektur für die kanonische kartenspezifische Autorenquelle;
- `card-rules/`: Kartenregel-, Timing- und Semantikverträge;
- `card-images/`: Kartenbild- und Anzeigegrenzen;
- [Deckbibliothek](deck-library/README.md) für persönliche und vorgegebene
  Decks, Deck-Editor, Validierung und Deckanalyse.
- [Deckmodi](deck-modes/README.md) für die Herkunft der Spieldecks.
  [Constructed](deck-modes/constructed/constructed.md) verwendet fertige Listen,
  [Sealed](deck-modes/sealed/sealed.md) einen persönlich zugelosten Kartenpool.
- [Spielerverwaltung](live-match/spielerverwaltung.md) für Kontozugang,
  Platzvergabe, Abmeldung und Rückkehr in eine Partie.
- [Live-Match](live-match/README.md) für den Ablauf der Partie, Uhren,
  Verbindungen und die gemeinsame Speicherung.
- `localization/`: Locale-, Übersetzungs- und Präsentationsverträge der
  normalen Spieleroberfläche;
- `maintenance/action-persistence-contract.md`: aktueller SQLite-Aktionsload,
  atomare Delta-Persistenz und Storagegrenzen;
- `windows/`: installerneutrale Windows-Releasegrenze sowie das beschlossene
  Installer-, Launcher- und Updatezielbild mit sequenziellem Paketprozess;
- weitere fachlich benannte Bereiche für aktuelle Architekturthemen.

## Laufzeitverträge

- [Linux-Paket und Betrieb auf dem Ubuntu-VPS](../runbooks/linux-release-output.md)
- [Kompakte technische Schlüssel in Karten, Spielzustand und Transport](compact-runtime-identifiers.md)

## Current-State-Regel

Ein Architekturartefakt bleibt, wenn es heute einen Architektur- oder Vertragszustand beschreibt, den Code, Agenten oder Folgeentscheidungen tatsächlich benötigen.

Nicht dauerhaft in `docs/architecture/` gehören:

- abgeschlossene Implementierungsprozesse und Worktree-Protokolle;
- Remediation-, Audit- und Migrationsausführungen;
- einzelne historische Karten-/Match-Fixprozesse;
- Zwischenstände, die durch einen aktuelleren Vertrag vollständig ersetzt sind.

Nach Übernahme der Erkenntnisse entbehrliche Dateien benennen. Vor dem
Entfernen Verweise und technische Abhängigkeiten prüfen und die ausdrückliche
Löschfreigabe für den konkreten Umfang beachten. Git hält frühere Fassungen.

Konkrete Releasefreigaben gehören nur dann hierher, wenn sie zugleich einen dauerhaft gültigen Architekturvertrag darstellen; sonst liegen aktuelle Gate-/Releaseartefakte unter `docs/releases/` oder `docs/reviews/`.

Die [Dokumentationsstruktur](../decisions/documentation-structure.md)
beschreibt die Wahl des Fachbereichs und des Projektordners.
Für die Pflege bis zum Abschluss gilt die
[Aufbewahrungsrichtlinie](../decisions/documentation-retention.md).
