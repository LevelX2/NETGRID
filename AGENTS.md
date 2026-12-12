# AGENTS.md

## Projekt und führende Quellen

Private NETGRID-Webapplikation für regelgeführtes NETGRID-Spiel.

Bei neuen Threads und Projektfragen zuerst `docs/codex/CODEX_STATUS.md`, die
einschlägigen aktuellen Architektur-, Entscheidungs- und Runbook-Artefakte
sowie paketlokale `AGENTS.md` lesen. Falls vorhanden, zusätzlich
`AGENTS.local.md` lesen. Bei Konflikten gelten aktuelle Verträge, Code und
ausführbare Gates als führend.

## Arbeitsmodus und Sprache

- Beantworte Projektfragen zuerst aus Current-State-Dokumentation, Status und aktiven Planungsartefakten.
- Ziehe Rohquellen, Workspace-Dateien oder Webquellen nur hinzu, wenn diese Quellen Lücken haben, veraltet sind oder verifiziert werden müssen.
- Führe neue belastbare, wiederverwendbare oder entscheidungsrelevante Erkenntnisse in aktuelle Architektur-, Entscheidungs- oder Runbook-Artefakte zurück.
- Dokumentiere relevante Prozess-, Architektur-, Gate- und Abschlussentscheidungen nur dort, wo sie eine aktuelle Funktion besitzen; Git bleibt der historische Nachweis.
- Sichtbare UI-Texte und normale deutsche Wissensseiten verwenden echtes Deutsch mit Umlauten und `ß`.
- Kartenaktionen mit installiertem ICE als Ziel verwenden in Handkartenmenüs,
  auf dem Spielbrett und in Aktionslisten dieselbe gemeinsame Zielpräsentation:
  Fort, ICE-Position, für die Spielerseite bekannter Name und gebundene Varianten.
  Neue Karten benötigen dafür keine eigenen UI-Labels. Den Vertrag und die
  erforderliche Menüregression führt
  `docs/architecture/ui/ui-structure-guide.md#kartenaktionsmenüs`.
- Kartenaktionsmenüs benennen die Aktion ohne Wiederholung des eigenen
  Kartennamens; Modus, fremde Ziele und Varianten bleiben unterscheidbar.
  Standardaktionen wie Rezzen beziehen ihre Texte zentral aus der gemeinsamen
  Aktionspräsentation anhand strukturierter LegalActions. Neue Karten benötigen
  dafür keine eigenen Aktionslabels.
- Bei neuen oder geänderten Karten die Spielchronik proaktiv mitprüfen:
  native Engine-Aktion, öffentliches Ereignis und tatsächlich sichtbarer
  Eintrag in DE/EN/FR sowie aus beiden Spielersichten. Zustandsaktionen,
  Auswahlbeginn, alle Varianten und ihre Ergebnisse gehören dazu.
  Meldungen nennen Quelle, Ziel und tatsächliche Folge; ein allgemeines
  „Aktion ausgeführt“ oder „Auswahl aufgelöst“ genügt nicht. Den Vertrag und
  die Regressionen führt
  `docs/architecture/localization/engine-presentation-boundaries.md`.
- Technische Dateinamen, Pfade, Code-Symbole, IDs, Markdown-Links und originale Quellzitate bleiben in ihrer technischen oder originalen Schreibweise.
- Karten-, Regel-, Illustrations- und Kartenlayoutaufträge verwenden unabhängig
  vom Chat- oder Studiozugang den gemeinsamen Quellenkatalog
  `docs/architecture/card-rules/card-authoring-sources.json`. Die zur Phase
  passenden Originalquellen lesen; Regeln und Werte führen die aktuellen
  CardSpecs, Rahmen und Satz die dort benannten gemeinsamen Renderquellen.
- Neue Bildfamilien über `scripts/card-image-manifests.json` deklarieren und
  mit `corepack pnpm assets:render <Bildfamilie>` vollständig erzeugen, prüfen
  und einbinden. Nach separater Produktion `corepack pnpm assets:activate`
  verwenden. `packages/runtime-data/src/display-assets.ts` wird dabei erst
  nach erfolgreicher Vollständigkeitsprüfung atomar erzeugt; keine manuellen
  Bildmanifest-Importe ergänzen. Den Ablauf führt
  `docs/architecture/card-asset-retention-2026-07-10.md`.

## Coordinator und Rollenrouting

Bei klarer Aufgabe direkt arbeiten. Die folgende Rollenübersicht dient als Navigation zu Spezialwissen; eine Rolle nur laden, wenn der Auftrag sie verlangt oder ihre zusätzlichen Regeln fachlich nötig sind. Dann die verwendete Agentendatei kurz nennen. Gemischte Aufgaben rechtfertigen keinen automatischen Stopp; nur eine entscheidungsrelevante Unklarheit gezielt klären. Keine automatische Agent-Kette oder Delegation allein durch Rollenwahl.

## Agentenrouting

- Release-Zuschnitt, Prioritäten, Abhängigkeiten, Gates: `release-planning-agent` (`agents/release-planning-agent.md`).
- Kartenfreischaltung, Mechanikfolgen, KI-Verhalten: `card-enablement-ai-knowledge-agent` (`agents/card-enablement-ai-knowledge-agent.md`).
- Nutzerfunde, Playtest-Beobachtungen, Review-Findings und Ideen in kleine `docs/activities/`-Pakete vorsortieren: `activity-triage-agent` (`agents/activity-triage-agent.md`).
- Geplante Umsetzung in Code und Artefakten: `release-implementation-agent` (`agents/release-implementation-agent.md`).
- Kleine UI-/Text-/Interaktions-Korrekturen ohne Redesign: `small-adjustments-agent` (`agents/small-adjustments-agent.md`).
- Strukturqualität, technische Schulden, Schichtgrenzen: `architecture-review-agent` (`agents/architecture-review-agent.md`).
- Testlücken, Regression-Schutz, Teststrategie: `test-quality-agent` (`agents/test-quality-agent.md`).

Eine kompakte Rollenübersicht liegt in `agents/README.md`.

## Verbindliche NETGRID-Prinzipien

- Engine-Korrektheit zuerst.
- Die Rules Engine ist die einzige Regelautorität.
- UI, Server, menschliche Spieler und KI dürfen nur `PlayerActions` einreichen, die aus `LegalActions` abgeleitet wurden.
- `applyAction` validiert Seite, actionId, stateVersion, Timingpunkt, Kosten, Ziele und Choices erneut.
- Keine verdeckten Kartendaten dürfen in PlayerViews, PublicEvents, KI-Inputs, WebSocket-Payloads, Reconnect-Payloads, Undo-Previews, öffentlichen Replays, Logs oder Client-Fehlern leaken.
- Die private, privilegierte Bug-/KI-Debuganzeige des lokalen Projektbetreibers
  ist ausdrücklich keine side-sichere Spieler- oder öffentliche
  Observability-Fläche: Sie darf und soll zur Playtest-Kontrolle die
  vollständige Hand der jeweils aktiven KI und ihre Zugplanung anzeigen, nicht
  jedoch die Hand des menschlichen Spielers. Diese Ausnahme darf
  nicht auf PlayerViews, PublicEvents, öffentliche Replays, normale
  WebSocket-/Reconnect-Payloads, Logs oder Client-Fehler ausgeweitet werden.
- Deterministisches Replay und StateHash sind Pflicht.
- Zufall läuft über Seed, RandomCounter und RandomDrawRecords.
- Kartenpool, Mechaniken und Produktfunktionen werden nur über den aktuell gültigen Release- und Gate-Stand erweitert.
- Keine offiziellen Artworks, Card Frames, Logos, Card Backs oder externen Kartendatenbank-Abhängigkeiten ohne eigenes Asset-/Rechts-Gate.
- Agentendateien dürfen diese globalen NETGRID-Prinzipien konkretisieren, aber nicht abschwächen.

### Ursachenorientierte Fehlerbehebung und Fallback-Verbot

- Fehler werden an der Schicht behoben, die die falsche oder fehlende
  Information, Regel, Projektion, Zustandsänderung oder Entscheidung erzeugt.
- Ein Fallback, Ersatzwert, Kompatibilitäts-Shortcut, stilles Ignorieren,
  `catch-and-continue` oder nachgelagerter Workaround ist keine zulässige
  abschließende Fehlerbehebung.
- Fehlen notwendige Daten, Quotes, Bindungen oder Zuständigkeiten, scheitert
  der betroffene Pfad sichtbar und fail-closed mit einer strukturierten
  Diagnose. Nutzerseitige Fehlermeldungen bleiben side-sicher; privilegierte
  lokale Diagnoseflächen sollen die konkrete Ursache und den verantwortlichen
  Pfad ausweisen.
- Temporäre Schutzmaßnahmen sind nur zur sicheren Begrenzung eines laufenden
  Fehlers zulässig. Sie werden ausdrücklich als temporär gekennzeichnet und
  erhalten einen konkreten Ursachen-Fix beziehungsweise eine Removal
  Condition.
- Ein Fallback ist nur zulässig, wenn er ausdrücklich Teil des fachlichen
  Produktverhaltens ist oder vom Nutzer für den konkreten Fall genehmigt wurde.

### KI-Architektur-Preflight

Für jede Änderung an produktivem KI-Verhalten, Entscheidungen, Choice-Auflösung, Planung oder Bewertung gelten die Quellen, Owner-Grenzen und Nachweise in `packages/ai/AGENTS.md`, unabhängig davon, in welcher Datei der Patch liegt. Diese Datei vor dem ersten Verhaltenspatch lesen; unveränderten Kontext wiederverwenden. Reine Dokumentations-, Format- oder Testtextkorrekturen lösen keinen vollständigen Architektur-Lesestapel aus.

## Version-0-Umgebung und Legacy-Stand

NETGRID ist bis auf Weiteres eine private Version-0-/Vor-Produktionsumgebung. Es gibt keinen Produktivbetrieb, keine externen Nutzer, keine stabilen Datenmigrationszusagen und keine Pflicht zur Rückwärtskompatibilität für Code, APIs, Datenformate, lokale Runtime-/SQLite-Daten, Replays, Testdaten, UI-Zustände oder Dokumentationsstände.

Lui ist der einzige Nutzer und arbeitet im Interesse der Anwendung. Die
Grundannahme ist ein vertrauenswürdiger privater Nutzer, kein feindlicher
Benutzer und kein kommerzieller Mehrnutzer- oder Mehrmandantenbetrieb.

Normale Funktionen, Karten und zusätzliche Sets werden direkt als reguläre
Bestandteile der Anwendung implementiert. Keine vorsorglichen Freigabe-,
Publikations-, Quarantäne- oder zusätzlichen Nachweisketten darum bauen.
Ein zusätzlicher Schutz- oder Prozessschritt braucht einen konkreten Nutzen
für diese private Anwendung oder einen ausdrücklichen Nutzerauftrag;
hypothetische Angreifer und bloße formale Absicherung reichen nicht.
Tests und fachliche Reviews konzentrieren sich auf Korrektheit, Spielbarkeit
und tatsächlich betroffene Fehlerpfade.

Wenn ein neuer Stand fachlich besser ist, darf der alte Stand ersetzt, gelöscht oder ignoriert werden. Historische Daten, Legacy-Artefakte, Migrationspfade oder Verweise auf historische Stände werden nicht aus Prinzip erhalten; sie bleiben nur dann relevant, wenn sie ausdrücklich als aktuelle Entscheidungs-, Regel-, Gate- oder Review-Evidence gebraucht werden. Default-Annahme ist: keine Legacy-Pflege, keine History-Konservierung und keine Rückwärtskompatibilitätsarbeit ohne ausdrücklichen aktuellen Nutzen.

Ohne ausdrücklichen Nutzerauftrag entstehen insbesondere keine
Datenmigrationen, Kompatibilitätsadapter, Dual-Read-/Dual-Write-Pfade,
veralteten Feldaliasse, historischen Replay-Reparaturen oder Übergangsformate.
Lokale Entwicklungsdaten, Datenbanken und Fixtures werden stattdessen bei
Bedarf zurückgesetzt oder auf den aktuellen Stand gebracht.

## Paarungsberichte und Ablage

- Paarungs-, Metaserien-, Selbstspiel- und zugehörige Korrekturberichte werden
  seit dem Nutzerauftrag vom 08.10.2026 lokal unter `docs/Berichte/` abgelegt,
  unabhängig von der Spielzahl. Die kanonischen Berichts- und Prüfverträge
  bleiben maßgeblich.
- Diese Berichte werden künftig nicht mehr routinemäßig per E-Mail versendet.
  Frühere regelmäßige Versandvereinbarungen begründen keine weitere
  Versandpflicht. Ein Versand erfordert einen neuen ausdrücklichen Auftrag.
- Vorhandene Gmail-Berichte dürfen nach vollständiger Sicherung aller
  Mailtexte und Anhänge sowie erfolgreicher Dateiprüfung in den Gmail-
  Papierkorb verschoben werden. Korrekturen bleiben als eigene Fassungen
  erhalten; reine Projektstatusmails fallen nicht unter diese Löschregel.
- `docs/Berichte/` bleibt gemäß `.gitignore` ein lokaler Berichtsordner.

## Git und lokale Artefakte

- `main` ist der lokale Integrationsbranch.
- Codeänderungen und zugehörige Regel-/Testanpassungen werden in einem eigenen
  Worktree umgesetzt. Eine abgeschlossene Korrektur wird erst nach
  ausdrücklicher Nutzerfreigabe nach `main` übertragen. Ein Umsetzungsauftrag
  allein erteilt keine Integrationsfreigabe.
- Bei einem Übernahmeauftrag für einen bereits geprüften Commit zuerst
  `git merge-base --is-ancestor <Commit> main` ausführen. Bei Exitcode 0
  genügt die Git-Prüfung. Die Übernahme ohne erneuten Testlauf bestätigen,
  auch wenn `main` inzwischen weitere Commits enthält.
- Neue oder ergänzte Activity-Pakete unter `docs/activities/` werden direkt im primären `main`-Checkout angelegt und committed. Dafür wird kein Worktree verwendet, außer der Nutzer verlangt für genau diese Activity-Arbeit ausdrücklich einen Worktree.
- Bei erwarteter Parallelität auf derselben Datei oder potenziellen Kollisionen arbeitet der Thread mit einem separaten Branch mit Präfix `codex/` (z. B. für mehrere aktive Änderungsstränge).
- Neue NETGRID-Worktrees einschließlich Worker- und Produktions-Worktrees
  verwenden den Codex-Standardpfad
  `C:\Users\Lui\.codex\worktrees\<Arbeitsname>\NETGRID`. Diesen Pfad bei
  `git worktree add` ausdrücklich setzen und den Checkout mit dem zugehörigen
  Chat verbinden. Dafür ist keine zusätzliche Pfadfreigabe durch den Nutzer
  erforderlich. Bereits benötigte Worktrees unter `C:\Projekte\NETGRID-worktrees`
  bleiben bis zum Abschluss ihres Auftrags an ihrem bisherigen Ort.
- Andere Threads dürfen bereits eigene Commit-Stände haben; wir richten den Fokus auf Konflikte gezielt im Integrationspunkt (`main`) aus.
- Remote `origin` ist konfiguriert; Pushes, Pull Requests und Remote-Integrationen erfolgen nur auf Nutzerwunsch oder über die dafür vorgesehenen Abschluss-/GitHub-Workflows.
- Lokale Laufzeitdaten, SQLite-Dateien, temporäre Daten, Build-Artefakte, Caches und Secrets werden nicht versioniert.

### Dateipflege und Aufräumen

- Jede dauerhaft verbleibende Datei benötigt eine aktuelle Funktion als
  Produktquelle, Testfixture, Werkzeug, Vertrag, Regelquelle, aktive Aufgabe
  oder benötigter Nachweis. Alter, Versionsnummer und fehlender Direktimport
  allein sind keine Löschkriterien; dynamische Consumer und Gates mitprüfen.
- Abgeschlossene Prozesspläne, Reviews, Diagnoseexports und Activities nach
  Rückführung der gültigen Erkenntnisse in ihre führende Quelle und Prüfung
  aller aktiven Referenzen löschen. Keine Archivkopien oder Redirect-Stubs
  für erledigte Arbeit anlegen; Git hält die Historie versionierter Dateien.
- Beim Aufgabenabschluss eigene temporäre Skripte, Screenshots, Testausgaben
  und nicht mehr benötigte Build-/Installer-Zwischenstände entfernen.
  Ausgaben unter `tmp/`, `.playwright-cli/`, `playwright-report/`,
  `test-results/` und `output/` sind kein dauerhafter Ablageort.
- Unversionierte Dateien sind nicht durch Git gesichert. Vor ihrer Löschung
  Inhalt und aktuelle Verwendung prüfen. Sicherungen uncommitteter Arbeit,
  unklare Einzelstücke und fremde laufende Arbeit bei Unsicherheit klären.
- Bei direkten Löschungen unter Windows nach der Bestandsprüfung den
  aufgelösten absoluten Zielpfad mit `Remove-Item -LiteralPath`
  standardmäßig ohne `-Force` löschen. Der
  Löschbefehl steht allein in einem eigenen PowerShell-Aufruf. `-Recurse`
  nur für einen vollständig geprüften, entbehrlichen Verzeichnisbaum verwenden.
  Anschließend das Fehlen des Ziels prüfen und die Löschliste abgleichen.
  Den Ablauf beschreibt das [Cleanup-Runbook](docs/runbooks/netgrid-cleanup.md#direktes-löschen-unter-windows).
- Laufende Server, ihre Buildverzeichnisse, Runtime-Daten, Secrets, private
  Kartenquellen und Werkzeuginstallationen bleiben bei allgemeinem Cleanup
  unangetastet. Worktrees nur nach geprüftem Eigentümer- und Integrationsstand
  entfernen, niemals allein wegen Name oder Alter.
- Nach der Integration und bei der täglichen Bereinigung beide Ablageorte
  prüfen. Abgeschlossene, saubere und vollständig in `main` enthaltene
  Worktrees nach Prüfung auf aktive Chats, Sperren, Prozesse, lokale Daten
  und Abhängigkeitslinks zeitnah über Git entfernen. Entbehrliche integrierte
  Arbeitszweige anschließend mit `git branch -d` entfernen. Fremde Projekte
  im gemeinsamen Codex-Ordner bleiben unangetastet.
- Nach jedem `git worktree remove` die Git-Abmeldung und den bisherigen
  Verzeichnispfad prüfen. Besteht der Rest ausschließlich aus Ordnern und
  pnpm-Verknüpfungen, deren Ziele alle innerhalb dieses entfernten Worktrees
  liegen, ihn im selben Arbeitsgang ohne `-Force` beseitigen. Verwaiste
  pnpm-Verknüpfungen zu anderen Worktrees ebenfalls ohne `-Force` entfernen,
  sobald deren Git-Abmeldung, die physische Entfernung des Worktree-Pfads und
  die Entbehrlichkeit des Links geprüft sind. Das Ergebnis prüfen und
  blockierte Reste nach der Löschlistenregel übergeben.
  Siehe [pnpm-Reste nach der Worktree-Entfernung](docs/runbooks/netgrid-cleanup.md#pnpm-reste-nach-der-worktree-entfernung).
- Die zentrale KI-Evidence-Registry und ihre Backups sind kein temporärer
  Analysebestand. Benötigte Baselines, offene Nachweise und finale Berichte
  erhalten; Paarungsberichte gehören nach `docs/Berichte/`. Duplikate erst
  nach Inhaltsprüfung entfernen.
- Nach abgeschlossenen, integrierten KI-Analysen die Übernahme der Ergebnisse
  in Registry und Backup sowie die lokale Berichtssicherung prüfen. Danach
  nicht mehr benötigte Spiel-/Trace-Exports, Registry-JSON-Snapshots und
  temporäre Baseline-Quellkopien oder -archive entfernen. Verschachtelte
  Worktrees zuerst von innen nach außen über Git entfernen; integrierte,
  saubere Arbeitszweige anschließend ebenfalls aufräumen.
- Entfernte Dateien und gewonnene Regeln im Abschluss knapp benennen;
  Referenzen und Diff prüfen. Tests nur ausführen, wenn ausführbare Quellen,
  Fixtures, Consumer oder deren Verträge betroffen sind.

### Nicht löschbare Reste übergeben

- Kann ein Job nachweislich nicht mehr benötigte eigene Dateien,
  Verknüpfungen oder Verzeichnisse nicht entfernen, trägt er sie vor seinem
  Abschluss in die zentrale UTF-8-Textdatei
  `C:\Projekte\NETGRID\data\local\workspace-cleanup\pending-deletions.txt`
  ein. Das gilt auch bei Dateisperren, fehlenden Rechten oder einer Ablehnung
  durch die automatische Freigabeprüfung. Alle Chats und Worktrees verwenden
  diese Datei im primären Checkout; fehlt sie, wird sie angelegt.
- Jeder Eintrag nennt Datum, absoluten Zielpfad, zugehörigen Chat oder Job,
  den Grund der Entbehrlichkeit, vorhandene Abschluss-/Integrationsnachweise,
  den genauen Löschblocker und die noch nötige Prüfung. Bestehende fremde
  Einträge bleiben erhalten; derselbe Zielpfad wird ergänzt statt dupliziert.
  Die lokale Übergabeliste wird nicht versioniert und selbst nicht als
  temporärer Löschkandidat behandelt.
- Der tägliche Bereinigungsjob liest diese Liste zusätzlich zur aktuellen
  Bestandsaufnahme. Er prüft Bedarf, Eigentümer, Integration, Prozesse,
  Schutzpfade und Abhängigkeitslinks erneut. Eindeutig nicht mehr benötigte,
  ungeschützte Reste löscht er nach dieser Prüfung selbstständig; eine erneute
  Nachfrage beim Nutzer ist dafür nicht nötig. Ein Listeneintrag ersetzt den
  aktuellen Nachweis nicht und hebt keine Schutzregel oder abgelehnte
  Werkzeugfreigabe auf. Erst nach geprüfter vollständiger Löschung oder
  nachgewiesenem vorherigem Fehlen wird ein Eintrag ausgetragen. Bei
  Teillöschungen, offenen Blockern oder geschützten Zielen bleibt der Rest
  mit aktuellem Prüfdatum und konkretem Grund in der Liste.

## Testbetrieb

### Shell-Aufrufe und lokaler Test-TEMP

- Auf Windows können Codex-Shellstarts wiederholte, teure Defender-Prüfungen
  der aufrufenden `codex.exe` auslösen. Bereits feststehende, zusammengehörige
  Leseoperationen und Suchen deshalb in einem Shell-Aufruf bündeln.
  Mehrere `exec_command`-Aufrufe innerhalb eines Tool-Aufrufs sparen keine
  Shellstarts. Abhängige Entscheidungen, Änderungen und Prüfungen bleiben
  getrennt und nachvollziehbar; keine notwendigen Prüfungen auslassen.
- Laufende Tests über die zurückgegebene Prozess-/Cell-ID weiterverfolgen.
  Keine neue Shell allein zum Warten oder wiederholten Lesen derselben
  Testausgabe starten, wenn das Ausführungswerkzeug den bestehenden Lauf
  fortsetzen kann.
- Ist unter Windows der lokale Starter
  `%LOCALAPPDATA%\NETGRID\tools\run-tests.ps1` vorhanden, neue pnpm-Testläufe
  darüber starten: `-Repository` erhält den absoluten Pfad des eigenen
  Checkouts/Worktrees, `-PnpmArguments` die konkret benötigten pnpm-Argumente.
  Die Standardargumente des Starters ersetzen nicht die fachlich erforderliche
  Testauswahl. Der Starter begrenzt TEMP/TMP/TMPDIR auf seine Kindprozesse;
  globale Umgebungsvariablen und Defender-Ausnahmen nicht eigenständig ändern.
- Bereits laufende Tests wegen dieser Optimierung fertiglaufen lassen.
  Abgeschlossene Prüfungen nicht allein wegen eines neuen TEMP-Pfads oder
  geänderter Arbeitsanweisungen wiederholen. Danach am nächsten offenen
  Prüfschritt fortsetzen; erforderliche Regressionstests nach neuen Änderungen
  bleiben verpflichtend.

### Auswahl und Ausführung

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

## Lokaler Start- und Serverbetrieb

- Lokale NETGRID-App, Webclient und Multiplayer-Backend werden standardmäßig über `scripts/start-netgrid.ps1` gestartet.
- Agenten starten Server oder Webclient nicht direkt über rohe `pnpm`, `tsx`, `next dev` oder eigene `Start-Process`-Kommandos, wenn das Ziel der normale lokale Betrieb ist.
- Das Startscript setzt die verbindlichen LAN-/Origin-/URL-Umgebungsvariablen, insbesondere `NETGRID_PUBLIC_HOST`, `NETGRID_WEB_BASE_URL`, `NETGRID_SERVER_BASE_URL`, `NETGRID_ALLOWED_ORIGINS` und `NEXT_PUBLIC_NETGRID_SERVER_URL`.
- Direkte Prozessstarts sind nur für isolierte Tests, gezielte Diagnose oder bewusst abweichende Experimente zulässig; dann müssen sie im Chat ausdrücklich als Abweichung benannt und danach wieder auf den Script-Startpfad zurückgeführt werden.

### Kritische Worktree-, Port- und Datenbank-Isolation

- Die Standardports `3100` (Webclient) und `8787` (Server) sind ausschließlich für den normalen lokalen Betrieb aus dem primären `main`-Checkout reserviert.
- `scripts/start-netgrid.ps1` und insbesondere seine Neustartoptionen dürfen nicht aus einem separaten Worktree ausgeführt werden. Ein Worktree darf die auf den Standardports laufende Hauptinstanz niemals stoppen, neu starten oder ersetzen.
- Muss ein Thread seinen Worktree im Browser oder gegen einen realen Server testen, verwendet er für Webclient und Server nachweislich freie, vom Standardbetrieb abweichende Ports. Alle zugehörigen URL-, Origin- und Public-Host-Variablen müssen konsistent auf diese Testports zeigen.
- Jeder Worktree-Server verwendet eine ausdrücklich gesetzte, isolierte SQLite-Datei über `NETGRID_SQLITE_STORAGE_PATH` und bei Bedarf `NETGRID_ACCOUNT_SQLITE_PATH`. Er darf weder implizit noch explizit die Datenbank des primären `main`-Checkouts verwenden.
- Vor dem Start prüft der Thread Portbelegung und Zielpfade. Er beendet ausschließlich Prozesse, die er im selben Thread selbst gestartet hat; fremde Listener und die Hauptinstanz bleiben unangetastet.
- Wenn der Testaufbau keine getrennten Ports und keine isolierte Datenbank sicherstellen kann, darf aus dem Worktree kein Server oder Webclient gestartet werden. Nach dem Test werden die eigenen Testprozesse wieder beendet.

## Abschlusskommandos

Wenn der Nutzer `Finito`, `Ende`, `Finale` oder `Endfinale` schreibt, gelten die globalen Abschlusskommandos aus dem Skill `abschlusskommandos`.

Lokaler Minimalkontrakt:

- `Finito` oder `Ende`: lokaler Abschluss ohne automatischen Merge und ohne automatischen Push; offene Änderungen prüfen, abgeschlossene Änderungen committen und offene Punkte kompakt benennen.
- `Finale`: zuerst lokaler Abschluss; wenn nichts Relevantes offen ist, lokal nach `main` integrieren.
- `Endfinale`: zuerst erweiterten Verify-Lauf ausführen; nur bei Erfolg `Finale` ausführen; danach Wissenspflege-, Status- und Restpunkteprüfung nachziehen.
