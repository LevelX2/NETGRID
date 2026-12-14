# AGENTS.md

## Projekt und führende Quellen

Private NETGRID-Webapplikation für regelgeführtes NETGRID-Spiel.

Bei unbekanntem Stand und Statusfragen `docs/codex/CODEX_STATUS.md` nutzen.
Bei Änderungen betroffene Paketregeln und aktuelle Architektur-, Entscheidungs-
und Runbook-Verträge lesen. Lokale Vorgaben stehen, soweit vorhanden, in
`AGENTS.local.md`. Geprüften unveränderten Kontext wiederverwenden.
Bei Konflikten führen aktuelle Verträge, Code und ausführbare Gates.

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

## Rollen

Klare Aufgaben direkt bearbeiten. [Rollenübersicht](agents/README.md) für
Planung, Umsetzung, kleine Anpassungen, Karten, Activities, Architektur und
Tests nutzen. Nur beauftragte oder fachlich erforderliche Rollen laden und
die verwendete Agentendatei kurz nennen. Rollenwahl löst keine Delegation aus.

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

## Private Version 0

Lui ist der einzige, vertrauenswürdige Nutzer. Keine Produktions-, Mandanten-
oder Migrationszusagen. Karten, Sets und Funktionen direkt in die Anwendung
integrieren. Zusätzliche Prozess- oder Schutzschritte brauchen einen konkreten
Nutzen oder einen ausdrücklichen Auftrag. Tests und Reviews auf Korrektheit,
Spielbarkeit und betroffene Fehlerpfade ausrichten.

Nur bei aktuellem Bedarf oder ausdrücklichem Auftrag historische Stände,
Migrationen, Kompatibilitätsadapter, Übergangsformate, alte Feldnamen oder
Replay-Reparaturen pflegen. Lokale Daten und Fixtures bei Bedarf im bestätigten
Umfang auf den aktuellen Stand bringen. Erforderliche Nachweise erhalten.

## Paarungsberichte und Ablage

- Paarungs-, Metaserien-, Selbstspiel- und zugehörige Korrekturberichte werden
  seit dem Nutzerauftrag vom 08.10.2026 lokal unter `docs/Berichte/` abgelegt,
  unabhängig von der Spielzahl. Die kanonischen Berichts- und Prüfverträge
  bleiben maßgeblich.
- Diese Berichte werden künftig nicht mehr routinemäßig per E-Mail versendet.
  Frühere regelmäßige Versandvereinbarungen begründen keine weitere
  Versandpflicht. Ein Versand erfordert einen neuen ausdrücklichen Auftrag.
- Vorhandene Gmail-Berichte dürfen bei bestätigter Löschung nach vollständiger Sicherung aller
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

- Push, Pull Request und Remote-Integration brauchen eine ausdrückliche Freigabe.
- Lokale Laufzeitdaten, SQLite-Dateien, temporäre Daten, Builds, Caches und Secrets bleiben unversioniert.

### Bereinigung

Für Löschungen die ausdrückliche Bestätigung für den betroffenen Umfang prüfen.
Das [Cleanup-Runbook](docs/runbooks/netgrid-cleanup.md) regelt Bestandsprüfung,
Windows-Löschverfahren, Worktrees, pnpm-Reste und die zentrale Übergabeliste.

- Aktive Dateien, dynamische Consumer, Gates, lokale Daten und benötigte Nachweise schützen. Erledigte Aufgaben nach Wissensrückführung und Referenzprüfung bereinigen. Git hält die Historie.
- Eigene temporäre Ausgaben, Screenshots und Zwischenstände nach Abschluss berücksichtigen. Unversionierte oder fremde Arbeit bei Unsicherheit erhalten. Laufende Server, ihre Builds, private Kartenquellen, Werkzeuge und Secrets schützen.
- Nach Integration sowie bei täglicher Bereinigung beide Worktree-Orte prüfen. Nur eigene oder eindeutig abgeschlossene, saubere und integrierte Worktrees nach Prüfung auf Chats, Sperren, Prozesse, Daten und Links über Git entfernen. Danach Abmeldung, Restpfad und pnpm-Links prüfen. Nur entbehrliche integrierte Branches mit `git branch -d` entfernen.
- Direkte Windows-Löschungen nach Pfadprüfung einzeln mit `Remove-Item -LiteralPath` ohne `-Force` ausführen. Rekursiv nur bei vollständig geprüftem Baum. Ergebnis und Löschliste abgleichen.
- Blockierte Reste vor Abschluss in `C:/Projekte/NETGRID/data/local/workspace-cleanup/pending-deletions.txt` gemäß Runbook übergeben. Die tägliche Bereinigung prüft Einträge erneut. Schutzgrenzen und abgelehnte Freigaben bleiben wirksam.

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

## Testbetrieb

Unter Windows feststehende zusammengehörige Leseoperationen und Suchen
bündeln. Abhängige Entscheidungen und Änderungen getrennt prüfen.

- Kartenbestandsprüfungen dürfen durch zusätzliche Karten oder neue Sets
  allein nicht scheitern. Feste Regressionserwartungen binden sich an
  ausdrücklich abgeschlossene Setbestände und deren konkrete Karten-IDs,
  nicht an eine historische Gesamtzahl des wachsenden Kartenpools.
- Beim Abschluss eines weiteren Sets die betroffenen Bestandsprüfungen
  ausdrücklich um dessen eigene Teilprüfung ergänzen. Neue Karten dürfen
  fehlende Bestandskarten nicht verdecken; allgemeine Regel-, Semantik- und
  Legalitätsprüfungen gelten weiterhin für alle aktiven Karten. Den Vertrag
  und den Icebreaker-Prüfumfang führt
  [Teststufen und Paketgrenzen](docs/architecture/test-tiers-and-package-boundaries-2026-07-10.md#kartenbestand-abgeschlossener-sets).

- Ist unter Windows der lokale Starter
  `%LOCALAPPDATA%\NETGRID\tools\run-tests.ps1` vorhanden, neue pnpm-Testläufe
  darüber starten: `-Repository` erhält den absoluten Pfad des eigenen
  Checkouts/Worktrees, `-PnpmArguments` die konkret benötigten pnpm-Argumente.
  Die Standardargumente des Starters ersetzen nicht die fachlich erforderliche
  Testauswahl. Der Starter begrenzt TEMP/TMP/TMPDIR auf seine Kindprozesse;
  globale Umgebungsvariablen und Defender-Ausnahmen nicht eigenständig ändern.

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
