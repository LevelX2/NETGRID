# Testregeln

Dieses Runbook führt die projektweite Auswahl und Ausführung von Prüfungen.
Paketregeln ergänzen die fachlichen Nachweise. Die Fachverträge unten werden
nur für das betroffene Prüfthema gelesen; unveränderten Kontext wiederverwenden.

## Prüftiefe wählen

- Zusammengehörige Änderungen als fachlich vollständiges Paket prüfen.
  Während der Umsetzung frühe Prüfungen dort einsetzen, wo sie eine konkrete
  Ursache oder eine unsichere Schnittstelle klären. Nach erfolgreicher Prüfung
  nur bei weiteren Änderungen oder neuen Befunden erneut testen.
- Lokal nur die Tests auswählen, die das geänderte Verhalten, die betroffenen
  Schnittstellen und die zugehörigen Fehlerfälle direkt prüfen. Bei einer
  gemeinsamen Exportdatei zählt, welche Exporte sich tatsächlich ändern und
  welche Aufrufer sie verwenden. Eine Importkette allein reicht nicht aus.
- Bei `Übertragen` und `Ende` gültige Ergebnisse für unveränderte Pfade
  wiederverwenden. Nur fehlende Nachweise und die durch die Zusammenführung
  geänderten Abläufe gezielt nachprüfen. Sind alle direkt betroffenen Pfade
  bereits abgedeckt, entfällt ein weiterer Testlauf.
- Paket-Typechecks und Strukturgates werden ausgeführt, wenn Typoberflächen,
  Paketgrenzen, gemeinsame Verträge oder die betreffende Struktur geändert
  wurden, nicht automatisch nach jedem lokalen Verhaltensfix.
- Einen erforderlichen vollständigen Web-Typecheck
  (`corepack pnpm --filter @netgrid/web typecheck`) nach zusammengehörigen
  Änderungen bündeln. Während der Umsetzung die direkt betroffenen
  Funktionen, Schnittstellen und Fehlerfälle gezielt prüfen. Den vollständigen
  Web-Typecheck nicht nach jeder kleinen Teiländerung wiederholen; gültige
  Ergebnisse für unveränderte Pfade weiterverwenden.
- Den vorhandenen inkrementellen TypeScript- und Next.js-Cache im jeweiligen
  Checkout oder Worktree bei weiteren Prüfungen weiterverwenden. Vor einer
  Prüfung keinen routinemäßigen Cache-Neuaufbau oder Clean-Schritt einplanen.
  Die Werkzeuge berücksichtigen geänderte Quellen und Konfigurationen;
  Cachedateien und generierte Laufzeitdaten bleiben unversioniert.
- Breite Testläufe und Gesamtläufe lokal ausschließlich auf ausdrücklichen
  Nutzerauftrag im genannten Umfang ausführen. Dazu zählen vollständige
  Paket-, Web-, Root-, KI-, Workspace- und E2E-Läufe. Das gilt auch im
  Hintergrund. Weder die Anzahl der Änderungen noch Konflikte, ein
  Integrations- oder Release-Termin lösen solche Läufe aus.
- Ein Push auf `main` startet keinen CI- oder Paketlauf. Die
  [GitHub-CI](../../.github/workflows/ci.yml) wird gezielt über **Run workflow**
  gestartet. Auf dem geschützten `main` wählt
  [`package_mode`](linux-release-output.md#prüfungen-und-updatepakete-manuell-starten)
  zwischen Prüfungen allein, Linux (Standard) und beiden Plattformen.
  Der Linux-Bau darf parallel starten. Die Signierung setzt alle erfolgreichen
  Prüfungen und die gewählten Pakete voraus.
  Pull Requests nach `main` führen weiterhin die Prüfungen aus.
  Der [Nachtlauf](../../.github/workflows/nightly.yml) behält seinen Zeitplan,
  dieselben Paket- und Root-Tests sowie Build, E2E und Zusatzprüfungen. Auch
  ein manueller Nachtlauf erstellt keine signierten Updatepakete.
  Ergebnisse gelten für den jeweils geprüften GitHub-Stand.
  Ein lokaler Abschluss löst keinen Push aus.
- Ein fehlgeschlagener breiter Test wird ursachenbezogen analysiert. Die
  fachliche Intention einer korrekten Änderung wird weder durch einen Fallback
  noch durch vorschnelles Zurücknehmen oder Abschwächen kaschiert. Bereits
  bekannte, unabhängige Baseline-Fehler werden getrennt ausgewiesen und nicht
  nebenbei in den aktuellen Scope gezogen.

## Kartentests vor der Integration

Für Karten, Sets, Bilder und Sprachkataloge die geänderten Mechaniken,
Darstellungen und Sprachschlüssel ihren konkreten Tests zuordnen.
Dynamische Bindungen, gemeinsam genutzte Effekte und direkt betroffene
KI-, Server- oder Browserpfade berücksichtigen. Bei einer Textänderung
etwa die betroffene Ansicht und ihre Übersetzungen prüfen.

Bei Bedarf zeigt `corepack pnpm test:impact --list` ohne Testausführung
eine Vorauswahl mit Gründen. Der Vergleich umfasst neue Dateien und
Änderungen seit dem gemeinsamen Vorfahren von `HEAD` und lokalem `main`.
Mit `--base=<Commit>` lässt sich ein anderer Ausgangsstand wählen.

Die Vorauswahl kann ganze Pakete oder die gesamte Websuite enthalten,
etwa bei mehreren CardSpecs, Setdefinitionen, zentralen Sprach- oder
Bilddaten oder fehlender Testzuordnung. Aus der Liste nur die fachlich
direkt betroffenen Dateien oder Testfälle auswählen und gezielt starten.
Fehlende Treffer von Hand ergänzen. `test:impact` ohne `--list` und
`test:impact --full-web` nur bei ausdrücklichem Auftrag für den jeweiligen
Prüfumfang ausführen.

Werte in Tests nach dem [stabilen Testvertrag](../architecture/test-tiers-and-package-boundaries-2026-07-10.md#stabiler-testvertrag-statt-historischer-momentaufnahme)
prüfen. Bei veränderten Karten zuerst die fachliche Absicht, die reale
legale Aktion und den tatsächlich ausgeführten Effekt abgleichen. Eine rote
Anzeigeprüfung kann zugleich eine veraltete Erwartung und einen falschen
Menütext enthalten. Für die Abnahme verbleibende und neue Fehler getrennt
ausweisen. Die GitHub-Zusammenfassung **CI regression comparison** enthält
die Vergleichsbasis und die geänderten Fehlerlisten. Auch bereits rote
Tests im betroffenen Bereich auf eine geänderte Ursache prüfen.

## Zufallspartien der Engine

`tests/cards/random-play/random-play.test.ts` spielt reproduzierbare
Zufallspartien, jeweils mit den Standarddecks und mit gemischten Decks. Ein
gemischtes Deck tauscht etwa die Hälfte eines Standarddecks gegen andere
Karten aus, vor allem gegen solche, die kein Standarddeck enthält. Jede
angebotene Aktion muss ausführbar sein, eine Seite muss immer handeln können,
und das Replay muss denselben StateHash liefern. Die Meldung nennt
Partienummer, Decks und StateVersion; gemischte Decks enden auf `-mixed`.
Eine einzelne Partie wiederholt `NETGRID_RANDOM_PLAY_FIRST=<Nummer>` mit
`NETGRID_RANDOM_PLAY_GAMES=1`. Eine größere Zahl erweitert die Suche und ist
ein breiter Lauf im Sinne der [Prüftiefe](#prüftiefe-wählen).

## Fachverträge nach Prüfthema

- Vor neuen oder geänderten Assertions die einschlägigen Regeln im
  [stabilen Testvertrag](../architecture/test-tiers-and-package-boundaries-2026-07-10.md#stabiler-testvertrag-statt-historischer-momentaufnahme)
  lesen. Er führt die Erwartungen für wachsende Kataloge und semantische
  Verhaltensprüfungen.
- Bei Kartenbestandsprüfungen zusätzlich den Vertrag für
  [abgeschlossene Setbestände](../architecture/test-tiers-and-package-boundaries-2026-07-10.md#kartenbestand-abgeschlossener-sets)
  lesen. Er führt feste Karten-IDs, erlaubtes Wachstum und die allgemeinen
  Prüfungen aller aktiven Karten. Beim Setabschluss den
  [Abschlussablauf](set-introduction-and-expansion.md#setbestand-für-regressionen-abschließen)
  anwenden.
- Für KI-Verhalten gelten die [KI-Paketregeln](../../packages/ai/AGENTS.md)
  mit ihren fachlichen Nachweisen und dem bestehenden Architektur-Preflight.
- Bei Testinfrastruktur, Discovery oder Paketgrenzen die betroffenen Abschnitte
  in [Teststufen und Paketgrenzen](../architecture/test-tiers-and-package-boundaries-2026-07-10.md)
  lesen. Die [Test-Quality-Rolle](../../agents/test-quality-agent.md) beschreibt
  das Vorgehen bei beauftragten Analysen von Testlücken und Release-Risiken.

## Ton bei Browserprüfungen

Playwright startet den Firefox-Testbrowser und die separaten Browser für
Mehrspielerprüfungen standardmäßig stumm. Die Einstellung in
`tests/e2e/helpers/browser-audio.ts` gilt auch bei sichtbaren Testfenstern.
Nur für eine ausdrücklich beauftragte Hörprüfung kann der einzelne Lauf
mit `NETGRID_E2E_AUDIO=1` gestartet werden. Systemlautstärke und persönliche
Spieleinstellungen bleiben unverändert.

Der Audio-Optionstest beobachtet die an echte Ausgangsknoten übergebenen
Befehle zur Pegeleinstellung und führt sie unverändert aus. Er prüft dieselben
Regler und Stummschaltungen zusätzlich bei angehaltenem AudioContext.
Ein punktueller Wert von `AudioParam.value` hängt vom Fortschritt der
Audioverarbeitung ab und ist für diesen stummen CI-Nachweis ungeeignet.

## Temporäre SQLite- und Testpfade

Mit lokaler [Arbeitsverzeichnis-Konfiguration](netgrid-cleanup.md#lokale-arbeitsverzeichnisse-für-entwicklungsjobs)
verwenden die Vitest-Läufe von Server und KI sowie die einzelnen KI-Shards
eigene temporäre Ordner unter `Tests`. Die Tests der Selbstspiel-Registry
und der E2E-Starter legen dort getrennte SQLite-Arbeitsverzeichnisse an.
Der E2E-Lauf bindet auch Konten, Decks, Sicherungen und Wartungsdateien an
sein Verzeichnis. Die temporären Fragmente von `benchmark:ai-behavior`
liegen unter `Selfplay`. Explizite Ergebnisziele bleiben unverändert.

Der Shard-Starter legt das esbuild-Bündel, das Manifest und den
Node-Compile-Cache gemeinsam unter `Builds` ab. Beim Laufende entfernt er
wie bisher sein eigenes temporäres Bündel. Der E2E-Starter meldet
`NETGRID_PLAYWRIGHT_OUTPUT` mit dem Verzeichnis des Laufs unter `Playwright`.
Dort bleiben `report/index.html` und `results` nach dem Abbau der temporären
Spielinstanz getrennt erhalten. Explizites `--output` und die Playwright-
Variablen für einen eigenen HTML-Bericht haben jeweils Vorrang. Ein direkter
Aufruf von `playwright test` verwendet weiter die Playwright-Konfiguration.

Ohne lokalen Git-Eintrag verwenden diese bestehenden Befehle weiterhin
ihre regulären temporären Pfade. Bei fehlerhafter Konfiguration oder
fehlendem Laufwerk bricht der betroffene Start ab. TEMP, TMP und TMPDIR
gelten jeweils nur für die betroffenen Prozesse. Vitest meldet einen
nicht leeren Arbeitsordner beim Beenden als `NETGRID_TEST_ARTIFACTS_RETAINED`.
Die Freigaberegeln für eine spätere Bereinigung bleiben bestehen.

## Testläufe ausführen

- Ist unter Windows der lokale Starter
  `%LOCALAPPDATA%\NETGRID\tools\run-tests.ps1` vorhanden, neue pnpm-Testläufe
  darüber starten: `-Repository` erhält den absoluten Pfad des eigenen
  Checkouts/Worktrees, `-PnpmArguments` die konkret benötigten pnpm-Argumente.
  Die Standardargumente des Starters ersetzen nicht die fachlich erforderliche
  Testauswahl. Der Starter begrenzt TEMP/TMP/TMPDIR auf seine Kindprozesse;
  globale Umgebungsvariablen und Defender-Ausnahmen nicht eigenständig ändern.
- Der ausdrücklich beauftragte vollständige lokale KI-Testlauf ist
  `corepack pnpm test:ai:shards`. Er startet drei feste Shards parallel und
  begrenzt jeden Shard auf einen Vitest-Worker.
- Die sechs GitHub-KI-Shards werden nach gemessener Dateilaufzeit verteilt.
  Die [Messbasis und Auswahlprüfung](../architecture/test-tiers-and-package-boundaries-2026-07-10.md#laufzeitgewichtete-ci-shards)
  binden die Schätzung an einen vollständig erfassten grünen KI-Lauf.
  `node --test scripts/ai-shard-partition.test.mjs` prüft die Partitionen
  durch Discovery, ohne die KI-Testsuite auszuführen. Die lokale
  Dreierauswahl bleibt unverändert.
- `corepack pnpm --filter @netgrid/ai test` ist der serielle paketnahe
  Diagnosepfad. `corepack pnpm test:ai:shards:serial` wird nur bei
  nachgewiesenem Speicherdruck oder Instabilität verwendet.
- Lokal werden mehr als drei parallele AI-Shards oder mehr als ein Worker je Shard
  nicht ungeprüft aktiviert. Dafür sind zuerst Laufzeit, Spitzen-RAM,
  Determinismus und Stabilität zu messen und die neue Grenze zu dokumentieren.
- Das äußere Prozesszeitfenster eines Agenten- oder Shell-Aufrufs ist vom
  Vitest-`testTimeout` je Einzeltest zu unterscheiden. Für fokussierte
  AI-Testdateien und thematische AI-Teilmengen wird mindestens ein äußeres
  Zeitfenster von 180 Sekunden verwendet; für vollständige AI-Shards sowie
  breite Workspace-Test-, Typecheck- oder Build-Gates mindestens 600 Sekunden.
- Liefert das Ausführungswerkzeug für einen noch laufenden Test eine
  fortsetzbare Prozess- oder Cell-ID zurück, wird dieser Lauf über kurze
  Statusabfragen weiterverfolgt. Er wird nicht allein wegen des ersten kurzen
  Ausgabe- oder Yield-Zeitfensters abgebrochen oder neu gestartet.
