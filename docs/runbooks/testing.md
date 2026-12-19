# Testregeln

Dieses Runbook führt die projektweite Auswahl und Ausführung von Prüfungen.
Paketregeln ergänzen die fachlichen Nachweise. Die Fachverträge unten werden
nur für das betroffene Prüfthema gelesen; unveränderten Kontext wiederverwenden.

## Prüftiefe wählen

- Während Diagnose und iterativer Entwicklung wird nur der kleinste Test
  ausgeführt, der den konkret geänderten Pfad belastbar abdeckt.
- Kleine lokale Änderungen benötigen standardmäßig einen fokussierten
  Regressionstest oder eine eng begrenzte thematische Prüfung.
- Paket-Typechecks und Strukturgates werden ausgeführt, wenn Typoberflächen,
  Paketgrenzen, gemeinsame Verträge oder die betreffende Struktur geändert
  wurden, nicht automatisch nach jedem lokalen Verhaltensfix.
- Thematische Testsuiten folgen nach zusammenhängenden Änderungen innerhalb
  eines Subsystems. Mehrere kleine Änderungen dürfen gesammelt werden, bevor
  ein vollständiger Lauf erfolgt.
- Vollständige AI-Shards, Workspace-Tests, Builds oder E2E-Läufe erfolgen an
  einem bewussten Integrations-, Phasen-, Release- oder
  `Endfinale`-Checkpoint, bei breiter Wirkung oder auf ausdrücklichen
  Nutzerwunsch.
- Ein fehlgeschlagener breiter Test wird ursachenbezogen analysiert. Die
  fachliche Intention einer korrekten Änderung wird weder durch einen Fallback
  noch durch vorschnelles Zurücknehmen oder Abschwächen kaschiert. Bereits
  bekannte, unabhängige Baseline-Fehler werden getrennt ausgewiesen und nicht
  nebenbei in den aktuellen Scope gezogen.

## Kartentests vor der Integration

Im Worktree vor der Übernahme von Karten-, Set-, Bild- oder Sprachänderungen
`corepack pnpm test:impact` ausführen. Der Befehl vergleicht den aktuellen
Arbeitsstand einschließlich neuer Dateien mit dem gemeinsamen Vorfahren von
`HEAD` und dem lokalen `main`. Für einen anderen Ausgangsstand
`--base=<Commit>` angeben. Bei bereits integrierten Änderungen den Stand
vor der Übernahme als Basis verwenden.

- `corepack pnpm test:impact --list` zeigt Auswahl und Gründe vorab.
  Eine Vorschau führt keine Tests aus.
- `corepack pnpm test:impact` prüft die ausgewählten Web-, Engine-, Karten-
  und Root-Tests sowie die betroffenen Tests in `packages/runtime-data`.
  Bei Änderungen an `cards.images.json` folgt die Auswahl den generierten
  Importen bis zu den Tests für die Bilddaten und ihre Browseransicht.
  Auch unveränderte Verbraucher von Testhilfen, Kartennummern, Titeln,
  Fähigkeiten und gemeinsam genutzten Effekten können betroffen sein.
  Die Auswahl ist eine Suchhilfe.
  Dynamische Bindungen, allgemeine Effekte und Sonderfälle fachlich abgleichen
  und fehlende Prüfungen ergänzen. Für KI, Server und E2E gelten weiterhin
  die zum Änderungsumfang passenden Prüfungen.
- Bei mehreren geänderten CardSpecs, Setdefinitionen, zentralen Sprach- oder
  Bilddaten und bei fehlender Webzuordnung einer Karte läuft die gesamte
  Websuite. Bei weiteren Änderungen mit breiter Setwirkung, etwa einer
  gemeinsamen Auswahlmechanik, `corepack pnpm test:impact --full-web` wählen.
  Ein gleichwertiger vollständiger Lauf auf demselben Stand genügt.

Werte in Tests nach dem [stabilen Testvertrag](../architecture/test-tiers-and-package-boundaries-2026-07-10.md#stabiler-testvertrag-statt-historischer-momentaufnahme)
prüfen. Bei veränderten Karten zuerst die fachliche Absicht, die reale
legale Aktion und den tatsächlich ausgeführten Effekt abgleichen. Eine rote
Anzeigeprüfung kann zugleich eine veraltete Erwartung und einen falschen
Menütext enthalten. Für die Abnahme verbleibende und neue Fehler getrennt
ausweisen. Die GitHub-Zusammenfassung **CI regression comparison** enthält
die Vergleichsbasis und die geänderten Fehlerlisten. Auch bereits rote
Tests im betroffenen Bereich auf eine geänderte Ursache prüfen.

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
- Der vollständige lokale AI-Gate-Lauf an einem solchen Checkpoint ist
  `corepack pnpm test:ai:shards`. Er startet drei feste Shards parallel und
  begrenzt jeden Shard auf einen Vitest-Worker.
- `corepack pnpm --filter @netgrid/ai test` ist der serielle paketnahe
  Diagnosepfad. `corepack pnpm test:ai:shards:serial` wird nur bei
  nachgewiesenem Speicherdruck oder Instabilität verwendet.
- Mehr als drei parallele AI-Shards oder mehr als ein Worker je Shard werden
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
