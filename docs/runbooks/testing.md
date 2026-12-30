# Testregeln

Dieses Runbook führt die projektweite Auswahl und Ausführung von Prüfungen.
Paketregeln ergänzen die fachlichen Nachweise. Die Fachverträge unten werden
nur für das betroffene Prüfthema gelesen; unveränderten Kontext wiederverwenden.

[Better Tests](../architecture/better-tests/better-tests.md) führt die laufende
Testüberarbeitung, bisherige Ergebnisse und offene Pakete. Die Regeln zum
[wirtschaftlichen Testaufbau](../architecture/test-tiers-and-package-boundaries-2026-07-10.md#wirtschaftlicher-testaufbau)
gelten auch für neue Tests.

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
- Bei geänderten Typoberflächen, Paketgrenzen oder gemeinsamen Verträgen
  die [TypeScript-Prüfungen](#typescript-prüfungen) gezielt auswählen.
  Die betroffenen Struktur- und Vertragsprüfungen weiter ausführen.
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

## TypeScript-Prüfungen

**Lokal gezielt prüfen.** Bei Verhaltensänderungen die betroffenen Tests
ausführen. Besteht eine konkrete Typfrage, nur die geänderten Dateien und
betroffenen Aufrufer als Einstiegspunkte mit ihren Importen prüfen. Dafür
die strikten Optionen der Paket-`tsconfig.json` beibehalten, etwa mit einer
lokalen abgeleiteten Konfiguration mit `files`, `include: []` und `noEmit`.
Auch `pnpm --filter <Paket> typecheck` prüft das gesamte gewählte Paket.
Prüfumfang und offene Nachweise im Ergebnis benennen.

**Vollständige Prüfungen auf GitHub bündeln.** Die [CI](../../.github/workflows/ci.yml)
prüft KI, übrige Pakete und E2E bei Pull Requests nach `main` und im
[regulären Nachtlauf](../../.github/workflows/nightly.yml). Bei ausdrücklich
beauftragtem manuellem Prüflauf `package_mode: checks` wählen. Ergebnisse
nur dem geprüften Commit zuordnen. Ein lokaler Commit oder direkter Push
auf `main` löst diese Prüfung nicht aus. Fehlende CI-Ergebnisse offen
ausweisen. Daraus folgt keine Freigabe für Push, PR oder Workflowstart.

**Lokal höchstens eine vollständige Typprüfung gleichzeitig.** Nur bei
ausdrücklichem Auftrag zur lokalen Vollprüfung. Das gilt für alle Chats,
Worktrees und Hintergrundjobs auf demselben Rechner, auch bei verschiedenen
Paketen. Vorher die aufgerufenen Skripte prüfen. Auch `lint`, `build`,
`tsc -p`, inkrementelle Paketprüfungen und der E2E-Starter können vollständige
Prüfungen enthalten. Vorgeschriebene Vorprüfungen nicht umgehen.

Unter Windows dieselbe Sperre wie [NETGRID Studio](../../studio/app/src/production-tools.ts)
über die gesamte Laufzeit halten. Vor dem Start auch nach laufenden
Prüfungen außerhalb der Sperre sehen. Bei Belegung warten und danach
prüfen, ob der Nachweis für denselben Stand schon vorliegt. Keine fremden
Prozesse beenden. Ist die Koordination nicht möglich, keinen weiteren
vollständigen Typecheck lokal starten.

Beispiel für ein ausdrücklich beauftragtes einzelnes Paket in PowerShell

```powershell
$gate = [System.Threading.Mutex]::new($false, 'Local\NETGRID-Studio-TypeScript')
$held = $false
try {
  try { $held = $gate.WaitOne(0) }
  catch [System.Threading.AbandonedMutexException] { $held = $true }
  if (-not $held) { throw 'Typprüfung belegt. Nach Abschluss erneut abgleichen.' }
  $running = Get-CimInstance Win32_Process -Filter "Name='node.exe'" -ErrorAction Stop |
    Where-Object { $_.CommandLine -match '[\\/]tsc(?:\.js)?(?:["\s]|$)' }
  if ($running) { throw 'TypeScript läuft bereits. Umfang und Ergebnis prüfen.' }
  corepack pnpm --filter @netgrid/ai --fail-if-no-match typecheck
  if ($LASTEXITCODE -ne 0) { throw 'KI-Typecheck fehlgeschlagen' }
} finally {
  if ($held) { $gate.ReleaseMutex() }
  $gate.Dispose()
}
```

Auch innerhalb eines Befehls Pakete seriell prüfen. Für einen ausdrücklich
beauftragten lokalen Workspace-Lauf im selben Sperrblock anstelle des
Paketbefehls `corepack pnpm -r --workspace-concurrency=1 --filter "!netgrid-app" --if-present typecheck`
und nach Erfolg `corepack pnpm typecheck:e2e` ausführen. Den Exitcode jedes
Schritts prüfen. Der gewöhnliche Root-Befehl kann Pakete parallel starten.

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
  erklären die automatische Aktualisierung nach erfolgreicher Paketmatrix auf
  `main`. Alle sechs Jobs müssen dieselbe Run-ID als Messbasis melden.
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
