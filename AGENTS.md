# AGENTS.md

## Projekt und führende Quellen

Private NETGRID-Webapplikation für regelgeführtes NETGRID-Spiel.

Bei unbekanntem Stand und Statusfragen `docs/entwicklungsstatus.md` nutzen.
Bei Änderungen betroffene Paketregeln und aktuelle Architektur-, Entscheidungs-
und Runbook-Verträge lesen. Lokale Vorgaben aus `AGENTS.local.md` beachten.
In Worktrees dafür auch die Datei im Hauptcheckout lesen, sofern vorhanden.
Den Hauptcheckout nennt der erste Eintrag von `git worktree list --porcelain`.
Geprüften unveränderten Kontext wiederverwenden.
Bei Konflikten führen aktuelle Verträge, Code und ausführbare Gates.

## Arbeitsmodus und Sprache

- Beantworte Projektfragen zuerst aus Current-State-Dokumentation, Status und aktiven Planungsartefakten.
- Ziehe Rohquellen, Workspace-Dateien oder Webquellen nur hinzu, wenn diese Quellen Lücken haben, veraltet sind oder verifiziert werden müssen.
- Führe neue belastbare, wiederverwendbare oder entscheidungsrelevante Erkenntnisse in aktuelle Architektur-, Entscheidungs- oder Runbook-Artefakte zurück.
- Dokumentiere relevante Prozess-, Architektur-, Gate- und Abschlussentscheidungen nur dort, wo sie eine aktuelle Funktion besitzen; Git bleibt der historische Nachweis.
- Unter Windows feststehende zusammengehörige Leseoperationen und Suchen
  bündeln. Abhängige Entscheidungen und Änderungen getrennt prüfen.
- Sichtbare UI-Texte und normale deutsche Wissensseiten verwenden echtes Deutsch mit Umlauten und `ß`.
- Für Kartenaktionsmenüs die gemeinsame LegalActions-Präsentation ohne
  eigene Kartenlabels oder Wiederholung des eigenen Kartennamens nutzen.
  Modus, Ziele und Varianten unterscheidbar halten. Für installiertes ICE
  in Handmenü, Spielbrett und Aktionsliste dieselbe Zielanzeige mit Fort,
  ICE-Position, für die Spielerseite bekanntem Namen und gebundenen Varianten verwenden.
  Menüregression gemäß [UI-Vertrag](docs/architecture/ui/ui-structure-guide.md#kartenaktionsmenüs) prüfen.
- Bei neuen oder geänderten Karten die [Spielchronik](docs/architecture/localization/engine-presentation-boundaries.md)
  von der nativen Aktion über das öffentliche Ereignis bis zum sichtbaren
  Eintrag in DE/EN/FR aus beiden Spielersichten prüfen. Zustandsaktionen,
  Auswahlbeginn, alle Varianten und Ergebnisse mit Quelle, Ziel und
  tatsächlicher Folge abdecken.
- Technische Dateinamen, Pfade, Code-Symbole, IDs, Markdown-Links und originale Quellzitate bleiben in ihrer technischen oder originalen Schreibweise.
- Karten-, Regel-, Illustrations- und Kartenlayoutaufträge verwenden unabhängig
  vom Chat- oder Studiozugang den gemeinsamen Quellenkatalog
  `docs/architecture/card-rules/card-authoring-sources.json`. Die zur Phase
  passenden Originalquellen lesen; Regeln und Werte führen die aktuellen
  CardSpecs, Rahmen und Satz die dort benannten gemeinsamen Renderquellen.
- Für Bildverwaltung und Paketgrenzen die [Übersicht der Kartenbilder](docs/architecture/card-images/README.md) verwenden.
- Neue Bildfamilien in `scripts/card-image-manifests.json` deklarieren und
  gemäß [Bildvertrag](docs/architecture/card-asset-retention-2026-07-10.md)
  mit `corepack pnpm assets:render <Bildfamilie>` erzeugen, prüfen und einbinden.
  Nach separater Produktion `corepack pnpm assets:activate` verwenden.
  Keine manuellen Bildmanifest-Importe ergänzen.

### Projektdokumentation und Wissenspflege

Für NETGRID gelten die Richtlinien zur [Dokumentationsstruktur](docs/decisions/documentation-structure.md)
und zur [Aufbewahrung und Bereinigung](docs/decisions/documentation-retention.md).

- Für jedes Vorhaben mit eigenem Schwerpunkt von Anfang an genau ein
  [führendes Projektdokument](docs/decisions/documentation-retention.md#ein-führendes-dokument-je-projekt)
  festlegen. Eine passende Seite weiterführen und bei jeder Fortsetzung
  zuerst lesen. Bereichsübersicht und Projektstatus aktuell halten.
- Projekte nach ihrem fachlichen Zweck einordnen. Mehrere unmittelbar
  zusammengehörende Unterlagen in einem Projektordner bündeln. Dauerhafte
  Dokumente unabhängig von Bearbeitungsphasen und Paketnummern benennen.
- Gemeinsame Fachverträge im zuständigen Bereich und wiederholbare Prüf-
  und Betriebsabläufe in Runbooks pflegen. Verlinken und Widersprüche an
  der zuständigen Quelle klären.
- Ziele, Vorgaben, Entscheidungen, Pläne und offene Fragen aktuell halten.
  Nach jeder Etappe belastbare Erkenntnisse, Prüfergebnisse und geprüfte
  Dot-Rückgaben in die zuständige Dokumentation übernehmen.
- Bei einem nutzbaren oder vorläufigen Abschluss eines Projekts, Moduls
  oder größeren Bereichs die führende Seite zur [fachlichen Beschreibung](docs/decisions/documentation-retention.md#fachliche-abschlussdokumentation)
  fortschreiben. Zweck, Funktionsweise, Grenzen und Hinweise für Betrieb
  und Weiterentwicklung ohne Kenntnis der Vorgeschichte erklären.
- Zum Abschluss den Bestand prüfen und entbehrliche Unterlagen benennen.
  Zusatzdokumente nur mit fortbestehendem Zweck behalten. Vor Verschiebungen
  und Löschungen Verweise und technische Abhängigkeiten prüfen. Löschungen
  erfordern die ausdrückliche Freigabe für den konkreten Umfang. Git hält
  die Historie versionierter Dateien.
- Allgemeine Erklärungen für Spielende und Betreiber in der englischen
  Wiki-Quelle unter `docs/wiki/` pflegen und mit der technischen Dokumentation
  verknüpfen. Die Veröffentlichung im GitHub-Wiki benötigt einen ausdrücklichen
  Auftrag.

### NETGRID-Releases

Für Releaseinfos, Tags, Entwürfe und Veröffentlichungen das
[Release-Runbook](docs/runbooks/github-releases.md) verwenden. Nur Beta und
Stable erhalten eine englische Releaseinfo auf GitHub und einen Eintrag in
der [Release History](docs/wiki/Release-History.md). Entwicklungsstände
bleiben über Git nachvollziehbar. Ein Entwurfsauftrag erlaubt keine
Veröffentlichung. Die Freigaben für Wiki und VPS gelten getrennt.

## Direkt ausführen oder über den Netgrid-Space an Dot übergeben

- Um Abo-Kontingent zu schonen, schätze vor größeren Aufträgen kurz ab,
  ob Dot die Aufgabe oder einen klar abgrenzbaren Teil selbstständig in der
  Cloud erledigen und prüfen kann. Als Richtwert gelten etwa 15 Minuten
  aktive KI-Arbeit, mehrere gleichartige Aufgaben oder eine aufwendige
  Änderung über mehrere Pakete hinweg. Reine Wartezeit auf Tests zählt nicht.
- Kleine Aufgaben direkt erledigen. Hat der Nutzer den Ausführungsweg
  bereits gewählt, folge dieser Wahl ohne erneute Rückfrage.
- Biete Dot an, wenn die nötigen Quellen in der Cloud verfügbar sind,
  das Ergebnis überprüfbar ist und die Übergabe einschließlich lokaler
  Nachprüfung voraussichtlich Aufwand spart. Andernfalls direkt arbeiten.
  Bei Kartenpaketen kann Dot etwa Umsetzung, Illustrationen und Tests
  übernehmen. Codex prüft lokal die direkt betroffenen Karten und deren
  Darstellung.
- Wenn Dot sinnvoll und der Weg noch offen ist, empfehle kurz eine Aufteilung
  und frage einmal „Direkt ausführen oder über den Netgrid-Space an Dot
  übergeben?“ Warte die Entscheidung ab. Bewerte zusammengehörige Arbeiten
  als Paket.

### Prioritäten für Dot-Aufträge

- P1 bedeutet **Dringend**, P2 **Normal**, P3 **Hintergrund**. Neue, klar
  aufschiebbare Arbeiten ohne aktuellen Termin oder blockierende Abhängigkeit
  als P3 einordnen, etwa langfristige Testpflege und allgemeine Aufräumarbeiten.
  P1 setzt einen konkreten dringenden Bedarf voraus. Ergibt sich aus dem
  Auftrag keine andere Priorität, gilt P2. Bestehende Aufträge ohne Angabe
  bleiben zunächst P2. Eine ausdrückliche Nutzerzuweisung führt.
- P3-Aufträge und längere P2-Aufträge in kleine, fachlich zusammengehörige
  und einzeln abnehmbare Einheiten gliedern. Jede Einheit hat ein konkretes
  Ergebnis, passende Quellen und eine gezielte Prüfung. Notwendige
  Abhängigkeiten zusammenhalten und künstliche Trennungen vermeiden.
- Bei der Testüberarbeitung ein Paket etwa nach Funktion, Schnittstelle oder
  Fehlerklasse schneiden. Eine feste Anzahl wie zehn Tests ist kein Ziel.
  Größere Vorhaben als Folge solcher Pakete einplanen, damit höher priorisierte
  Aufträge zwischen den Paketen bearbeitet werden können.
- Vor jedem neuen Auftrag und nach einer abgeschlossenen Etappe die aktuelle
  Auftragsliste und die betroffenen Auftragsseiten prüfen. Unter den
  freigegebenen, ausführbaren Aufträgen zuerst P1, danach P2 und zuletzt P3
  wählen. Innerhalb derselben Priorität gilt die Reihenfolge der Freigabe.
- Ein höher priorisierter neuer Auftrag unterbricht keine laufende Arbeit
  unvermittelt. Den laufenden Auftrag sauber abschließen. Bei langen Aufträgen
  kann eine bereits abgegrenzte, abgeschlossene Etappe als Wechselpunkt dienen.
  Den verwertbaren Arbeitsstand auf der Auftragsseite sichern und die Liste
  erneut prüfen. Neue P1 gehen vor verbleibenden P2 und P3. P3 wird nur bei
  freier Kapazität bearbeitet und steigt durch Wartezeit nicht automatisch auf.
- Codex vermerkt die Priorität auf Auftragsseite und Listeneintrag und hält
  beide bei Änderungen gleich. Die letzte ausdrückliche Prioritätszuweisung
  des Nutzers führt. Bestehende Aufträge nicht allein nach Thema umstufen.
- Priorität, Bearbeitungsstatus und lokale Abnahme bleiben getrennt. Die
  Priorität erteilt keine zusätzlichen Ausführungs- oder Veröffentlichungsrechte.
  Dieselbe Regel als Agentenanweisung in **NETGRID · Aufträge für Dot** pflegen.

### Übergabe im Space

„Dot“, „Ok Dot“ oder „an Dot delegieren“ für einen konkreten Auftrag
bedeutet, dass Codex ihn direkt im ChatGPT-Space **Netgrid** einreiht.
Der Nutzer muss keinen Prompt kopieren. Keine erneute Rückfrage zum Weg.

1. Öffne **NETGRID · Aufträge für Dot** im Space **Netgrid**. Der Direktlink
   steht lokal in `AGENTS.local.md`. Prüfe Liste und Auftragsseiten auf
   Überschneidungen. Nutze bei Fortsetzung dieselbe Seite und vermeide
   doppelte Einträge.
2. Lege für einen neuen Auftrag eine eigene Seite im selben Space an.
   Verlinke die Auftragsliste. Halte den für Dot erreichbaren Ausgangsstand,
   Ziel, Umfang, Grenzen, Prüfschritte, Abnahmekriterien und Rückgabe fest.
   Gliedere große Aufträge in prüfbare Etappen. Dot muss ohne Zugriff auf
   den Ursprungschat oder lokale Skills arbeiten können.
3. Kennzeichne den vollständigen Auftrag mit **BEREIT** und seiner Priorität.
   Füge am Ende der Auftragsliste vor dem Schlusshinweis einen verlinkten,
   offenen Eintrag mit **BEREIT**, Priorität und Kurztitel ein.
   Erhalte Reihenfolge und fremde
   Einträge. Die Auswahl erfolgt nach den Prioritäten, nicht allein nach der
   Position des Eintrags.
   Prüfe beide Seiten nach dem Speichern und melde Link und Status im Chat.
4. Zwischenstände, Rückgabe und Nacharbeit gehören auf die Auftragsseite.
   Ihr letzter bestätigter Stand gilt. **BEREIT** bestätigt die Einreihung.
   Den Haken erst nach abgeschlossener lokaler Prüfung setzen.

Bei fehlendem Space-Zugriff den Auftrag vorbereiten und die blockierte
Übergabe benennen. Nicht eigenmächtig auf GitHub ausweichen. Die Wahl von
Dot erlaubt weder einen separaten Start oder Zeitplan noch eine öffentliche
Veröffentlichung, einen Push, PR oder Merge.

### Ausdrücklich gewählte andere Wege

- Nur bei ausdrücklichem Wunsch nach einem Prompt oder Entwurf den
  kopierfertigen Text im Chat liefern, ohne den Auftrag einzureihen.
- Nur bei ausdrücklich beauftragter GitHub-Übergabe den persönlichen Skill
  `$dot-delegieren` verwenden. Dann enthält der nummerierte Draft-PR Auftrag
  und Rückgabe. Die Freigaben für öffentliche GitHub-Aktionen beachten.

### Dot-Aufträge für das Corp-Training

Die öffentliche Sicherung der Trainingsdaten ist von der Übergabe des
Auftrags im Space getrennt. Sie gilt nur im ausdrücklich freigegebenen Umfang.

- Für Pilot und Training die [Vorgaben zur öffentlichen Sicherung](docs/runbooks/corp-g2-dot-sicherung.md)
  in den Dot-Auftrag übernehmen. Der Auftrag benennt die Serie und erlaubt
  ausdrücklich den normalen Push auf ihren Sicherungsbranch sowie das
  Anlegen und Aktualisieren eines öffentlichen Draft-PR in `LevelX2/NETGRID`.
  Dot sichert vor dem Weiterrechnen den Ausgangsstand, dann spätestens
  nach jeweils fünf abgeschlossenen Starts und vor jeder Übergabe.
- Nur geprüfte Daten aus synthetischen Pilot- und Trainingspartien sind
  dafür freigegeben. Unabhängige Teststellungen und alles, was ihre
  Rekonstruktion ermöglicht, bleiben bis zu gesonderter Freigabe privat.
  Das gilt auch für Anhänge, Logs, frühere Commits und verschlüsselte Pakete.
- Der Sicherungs-PR bleibt getrennt vom Code-PR. Kein automatischer Merge,
  keine Modellaktivierung. Lokale Arbeitsverzeichnisse und vollständige
  private Archive bleiben unversioniert.

## Rollen

[Rollenübersicht](agents/README.md) für
Planung, Umsetzung, kleine Anpassungen, Karten, Activities, Architektur und
Tests nutzen. Nur beauftragte oder fachlich erforderliche Rollen laden und
die verwendete Agentendatei kurz nennen. Rollenwahl löst keine Delegation aus.

## Verbindliche NETGRID-Prinzipien

- Engine-Korrektheit zuerst.
- Die Rules Engine ist die einzige Regelautorität.
- UI, Server, menschliche Spieler und KI dürfen nur `PlayerActions` einreichen, die aus `LegalActions` abgeleitet wurden.
- `applyAction` validiert Seite, actionId, stateVersion, Timingpunkt, Kosten, Ziele und Choices erneut.
- Keine verdeckten Kartendaten dürfen in PlayerViews, PublicEvents, KI-Inputs, WebSocket-Payloads, Reconnect-Payloads, Undo-Previews, öffentlichen Replays, normalen Betriebslogs oder Client-Fehlern leaken.
- Die private, privilegierte Bug-/KI-Debuganzeige des lokalen Projektbetreibers
  ist ausdrücklich keine side-sichere Spieler- oder öffentliche
  Observability-Fläche: Sie darf und soll zur Playtest-Kontrolle die
  vollständige Hand der jeweils aktiven KI und ihre Zugplanung anzeigen, nicht
  jedoch die Hand des menschlichen Spielers. Diese Ausnahme darf
  nicht auf PlayerViews, PublicEvents, öffentliche Replays, normale
  WebSocket-/Reconnect-Payloads, normale Betriebslogs oder Client-Fehler ausgeweitet werden.
- Deterministisches Replay und StateHash sind Pflicht.
- Zufall läuft über Seed, RandomCounter und RandomDrawRecords.
- Kartenpool, Mechaniken und Produktfunktionen werden nur über den aktuell gültigen Release- und Gate-Stand erweitert.
- Keine offiziellen Artworks, Card Frames, Logos, Card Backs oder externen Kartendatenbank-Abhängigkeiten ohne eigenes Asset-/Rechts-Gate.
- Agentendateien dürfen diese globalen NETGRID-Prinzipien konkretisieren, aber nicht abschwächen.

### Vollständige Spielprotokolle für technische Analysen

Bei technischen Auswertungen, Fehleranalysen und KI-Untersuchungen gibt es
im Spielprotokoll keine Geheimnisse zwischen den Spielseiten. Codex und
beauftragte Analysten einschließlich Dot im Netgrid-Space dürfen den
vollständigen Verlauf beider Seiten einsehen und auswerten. Dazu gehören
beide Hände, verdeckte Karten, Decklisten und Kartenreihenfolge, Seeds,
Zufallsziehungen, Enginezustände, legale Aktionen sowie die aufgezeichneten
KI-Eingaben, Pläne, Alternativen und Bewertungen. Bei einem entsprechenden
Analyseauftrag diese Spieldaten ohne Sichtfilter und ohne gesonderte
Freigabe für verdeckte Spielinformationen bereitstellen.

Für die Beurteilung einer Entscheidung kenntlich machen, was die handelnde
Seite damals wusste. Die vollständige Analysesicht ändert weder die
Informationen der Spielenden und der KI während der Partie noch die
öffentlichen Ausgaben. Zugangsdaten und personenbezogene Kontodaten gehören
nicht zum Spielprotokoll. Die Regeln für Veröffentlichungen gelten weiter.

### Programmierfehler in der Entwicklung verhindern

- Eigene Programmierfehler vorrangig durch klare Zuständigkeiten,
  Schnittstellen und Typen verhindern. Verbleibende Risiken mit gezielten,
  reproduzierbaren Tests und regelmäßigen fachlichen Audits prüfen.
- Keine routinemäßigen Laufzeitkontrollen einbauen, die lediglich die
  korrekte Arbeit des eigenen Codes nachprüfen. Eine Ausnahme braucht
  eine konkrete Begründung. Benenne das verbleibende Risiko, die sinnvolle
  Reaktion im laufenden Betrieb und den Aufwand pro Ausführung. Beachte
  dabei besonders häufige Aufrufe in Spielaktionen und KI-Simulationen.
- Die zuständige Funktion prüft die Voraussetzungen einer Zustandsänderung
  vor dem Schreiben und hält die betroffenen Daten konsistent. Die Engine
  führt nach Aktionen, auch in Simulation und Replay, keine pauschale
  Gesamtprüfung des Spielzustands durch. `validateGameState` bleibt für
  gezielte Tests, Diagnosen und die Prüfung importierter Zustände verfügbar.
- Eingaben, Berechtigungen und Spielregeln weiterhin zur Laufzeit prüfen.
  Die Engine erzeugt für jeden Empfänger ausschließlich die zulässige Sicht.
  Verbindliche Sicherheits- und Konsistenzprüfungen bleiben bestehen.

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
- Für alte Gmail-Berichte gilt der [Sicherungs- und Löschumfang](docs/runbooks/ai-selfplay-evidence-registry.md#berichtsablage-ohne-regelmäßigen-mailversand).
- `docs/Berichte/` bleibt gemäß `.gitignore` ein lokaler Berichtsordner.
- Für die zentrale KI-Messdatenbank projektweit nur die
  [rollierende Sicherung](docs/runbooks/ai-selfplay-evidence-registry.md#bericht-und-sicherung)
  mit `corepack pnpm selfplay:evidence -- backup` verwenden. Das gilt auch
  für Worktrees, Skills und Automationen. Zusätzliche Kopien oder Archive
  erfordern einen ausdrücklichen Nutzerauftrag für den konkreten Einzelfall.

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
- Neue NETGRID-Worktrees aus dem Hauptcheckout mit
  `./scripts/new-netgrid-worktree.ps1 -Name <Arbeitsname> -Profile Standard`
  anlegen. Das Skript erstellt `codex/<Arbeitsname>` ab lokalem `main`
  (abweichende Basis mit `-Base`), verwendet den Codex-Standardpfad
  `C:\Users\Lui\.codex\worktrees\<Arbeitsname>\NETGRID` und registriert den
  Ursprungschat über `CODEX_THREAD_ID`. Dafür ist keine zusätzliche
  Pfadfreigabe erforderlich. Den Checkout mit dem zugehörigen Chat verbinden.
- Das kleinste passende [Worktree-Profil](docs/runbooks/netgrid-cleanup.md#worktree-profile)
  wählen. `Standard` für allgemeine Arbeiten, `AI` für KI- und Engine-Tests
  mit Checkpoints, `Web` für die Kartenanzeige, `Full` für Kartenproduktion,
  Bildquellen, Studio-Worker und Studio-Produktion. Vor Prüfungen fehlende
  Daten im eigenen sauberen Worktree mit
  `./scripts/new-netgrid-worktree.ps1 -Expand -Profile AI` (bzw. `Web` oder
  `Full`) ergänzen. Keine Tests wegen ausgelassener Dateien abschwächen.
  Hauptcheckout und bisherige Worktrees an beiden Orten unverändert lassen.
- Andere Threads dürfen bereits eigene Commit-Stände haben; wir richten den Fokus auf Konflikte gezielt im Integrationspunkt (`main`) aus.

- Push, Pull Request und Remote-Integration benötigen einen ausdrücklichen Auftrag.
  Ein direkter Auftrag wie „Git push“ oder „GitHub push“ ist bereits
  die vollständige Freigabe für den normalen Push auf den konfigurierten
  Upstream. Keine erneute Bestätigung einholen.
  Force-Push und abweichende Remote-Ziele benötigen eine eigene Freigabe.
- Lokale Laufzeitdaten, SQLite-Dateien, temporäre Daten, Builds, Caches und Secrets bleiben unversioniert.

### Bereinigung

Löschungen erfordern eine ausdrückliche Bestätigung für den betroffenen Umfang.
Vor Bereinigungen das [Cleanup-Runbook](docs/runbooks/netgrid-cleanup.md#abschluss-und-integrierte-worktrees)
anwenden. Aktive Worktrees, fremde Änderungen, Laufzeitdaten, Secrets,
die zentrale KI-Evidence-Registry, ihre Backups und benötigte Nachweise
schützen. Blockierte Reste vor Abschluss gemäß Runbook übergeben.

Eigene temporäre Screenshots, Bildschirmaufnahmen, Playwright-Traces und
vergleichbare Testausgaben nur über den Abschluss hinaus aufbewahren, wenn
ein konkreter fachlicher Grund vorliegt und der Nutzer die Aufbewahrung
der betreffenden Dateien ausdrücklich freigegeben hat. Nur bei begründetem
Bedarf um Freigabe bitten. Das gilt auch für Kopien und im Chat verlinkte Dateien.

## Testbetrieb

Vor Testauswahl, Erstellung oder Änderung von Prüfungen, Testausführung
und Bewertung von Testergebnissen die [Testregeln](docs/runbooks/testing.md)
lesen und anwenden. Sie gelten unabhängig von Paket und gewählter Rolle.
Bereits gelesenen unveränderten Kontext wiederverwenden. Weitere Fachverträge
nur für das betroffene Prüfthema lesen. Reine Dokumentations- und Textarbeiten
ohne Testbezug lösen diesen Lesepfad nicht aus.

Browserprüfungen und Testpartien möglichst immer ohne hörbaren Ton
ausführen, auch in Zusatzfenstern und bei mehreren Testbrowsern. Dafür den
Testbrowser oder das isolierte Testprofil stummschalten. Systemlautstärke,
persönliche Browserprofile und Spieloptionen unverändert lassen. Hörbaren
Ton nur für eine ausdrücklich beauftragte Hörprüfung einschalten.

Lokal nur die direkt betroffenen Funktionen, Schnittstellen und Fehlerfälle
prüfen. Bei `Übertragen` und `Ende` vorhandene gültige Ergebnisse übernehmen
und nur fehlende oder durch die Zusammenführung betroffene Tests ausführen.
Nach Konflikten gezielt die geänderten Pfade nachprüfen.

Für alle Chats, Agenten und automatischen Aufträge in allen Worktrees gelten
die [Regeln für TypeScript-Prüfungen](docs/runbooks/testing.md#typescript-prüfungen).
Lokal bei konkretem Bedarf nur betroffene Dateien und ihre Abhängigkeiten
prüfen. Vollständige Paket- und Workspace-Typechecks auf GitHub bündeln.
Ein Chatabschluss, Job oder Merge löst keinen lokalen Typecheck aus.
Vollständige lokale Typechecks nur auf ausdrücklichen Nutzerauftrag und
rechnerweit immer einzeln unter der gemeinsamen Sperre ausführen. Das gilt
auch für implizite Typechecks in anderen Befehlen und im Hintergrund.

Breite Testläufe und Gesamtläufe lokal ausschließlich auf ausdrücklichen
Nutzerauftrag starten. Das gilt auch für vollständige Paket-, Web-, KI- und
E2E-Läufe sowie für Hintergrundläufe. Der Umfang einer Änderung, eine
Integration oder ein Release lösen keinen Gesamtlauf aus.
Bei Karten, Sets, Bildern und Sprachkatalogen dient
[`corepack pnpm test:impact --list`](docs/runbooks/testing.md#kartentests-vor-der-integration)
bei Bedarf als Vorschau. Die direkt betroffenen Tests einzeln auswählen.

## NETGRID auf dem VPS

- NETGRID auf dem VPS wird regulär durch Übernahme eines neuen Releases
  aktualisiert. Direkte Änderungen an der dortigen NETGRID-Installation
  nur auf ausdrücklichen Nutzerauftrag und im beauftragten Umfang ausführen.
  Ein Fehlerbehebungsauftrag, eine lokale Übernahme nach `main` oder ein
  Git-Push erteilen dafür keine Freigabe.
- Für Servereinstellungen und andere Anwendungen auf dem VPS gilt der
  jeweilige Auftrag. Eine Performanceprüfung umfasst die Analyse. Eine
  ausdrücklich beauftragte Servereinstellung darf angepasst werden, ohne
  dafür ein NETGRID-Release abzuwarten.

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

Nur bei ausdrücklichem Abschlussauftrag den Skill `abschlusskommandos` anwenden.
Fragen, Zitate und die Wahl eines Kommandonamens lösen keinen Abschluss aus.

- `Übertragen` prüft und committet die abgeschlossenen Arbeiten des Auftrags
  einschließlich manueller Änderungen im Hauptcheckout und integriert sie
  lokal nach `main`. Der Worktree bleibt für weitere Arbeiten erhalten.
- `Ende` umfasst `Übertragen` und schließt den Chat lokal ab.
  Frage nur bei neuem, dauerhaft relevantem Chatwissen nach
  der Übernahme in die Dokumentation. Der ausdrückliche Aufruf bestätigt
  die lokale Integration der zugehörigen Arbeiten nach `main` und die
  anschließende Bereinigung eigener temporärer Dateien und vollständig
  integrierter Arbeits-Worktrees gemäß Skill und Cleanup-Runbook.

Beide Kommandos bleiben lokal. Kein automatischer Push und keine automatische
Chatarchivierung. Für beide gilt die [direkte Testauswahl](#testbetrieb).
Eine ausdrücklich angeforderte Erweiterung gilt nur für den genannten Umfang.
