# KI-Selbstspiel-Evidenzregistrierung

Stand: 2026-12-07

Der CLI-Export iteriert alle Tabellen zeilenweise innerhalb einer gemeinsamen
Lesetransaktion, die bis zum Ende der Ausgabe offen bleibt. Er hält jeweils
nur eine Zeile mit ihren dekodierten Metadaten und schreibt JSON in begrenzten
UTF-8-Blöcken. Dadurch benötigen vollständige Registry-Snapshots weder einen
gemeinsamen JavaScript-String noch alle Spielmetadaten gleichzeitig im Heap.
Das JSON-Schema bleibt unverändert; Datei- und Standardausgabe verwenden
denselben Writer. Die materialisierte Exportfunktion bleibt für begrenzte
Consumer verfügbar. Die gezielte Prüfung ist
`node --test scripts/write-json-document.test.mjs scripts/ai-selfplay-evidence-registry.test.mjs`.

## Typisierter Zugriff aus TypeScript

Das native Modul `scripts/lib/ai-selfplay-evidence-registry.mjs` hat seine
öffentliche TypeScript-Schnittstelle in der gleichnamigen `.d.mts`. Die
Deklaration bildet alle Wert-Exports ab und bindet SQLite-Verbindungen an
`DatabaseSync`, Auftrags- und Paarungsdaten an konkrete Eingaben und den
Performance-Audit an seine Zähler und benannten Probleme. Unstrukturierte
JSON-Inhalte müssen Verbraucher als `unknown` selbst eingrenzen.

Bei Änderungen an öffentlichen Exporten oder deren Datenformen die Deklaration
im selben Patch anpassen. Importe bleiben auf `.mjs` gerichtet; die Deklaration
erzeugt keinen Laufzeitadapter. SQLite-Einzelabfragen können keine Zeile liefern:
In einem Test mit zugesagtem Datensatz vor dem Feldzugriff dessen Existenz
ausdrücklich prüfen. Keine pauschale Moduldeklaration und kein Abschalten von
`noImplicitAny` oder anderen strikten Optionen als Ersatz verwenden.

## Analyse und Nachweise

Die kanonische 40er-Erfassung erlaubt für nachweislich fortschreitende lange
Partien ein explizites `--max-batches N` (1–200, Standard 20). Das Limit wird
im Manifest gespeichert und beim Resume unverändert verlangt. Ein Erreichen
der Grenze ist ein diagnostischer Erfassungsabbruch, kein Spielausgang.
Erst der vollständige erneute Lauf mit dokumentierter größerer Grenze darf
in den finalen Nenner eingehen; Regeln und KI werden dafür nicht abgeschwächt.

Bei der Schadensauswertung verbindet der kanonische Metaserien-Analyzer
Prävention und Auflösung über dieselbe exakte `imminentEventId`. Eine
ausdrücklich als Schaden aufgelöste Fortsetzung muss
`imminentEventType: damage` nicht erneut liefern. Oberflächenfelder und
`resolvedEffects` desselben Ereignisses werden nur einmal gezählt. Nicht
zuordenbare Prävention bleibt ein sichtbarer Analysefehler; ähnliche Mengen
oder benachbarte Ereignisse sind kein Ersatz für die Identitätsbindung.
Die Skill-Fixture mit Teilprävention und anschließender Auflösung ohne
wiederholten Ereignistyp sichert diesen Vertrag.

Bei strategischen Wissensbehauptungen führt die historische Actor-View der
betreffenden Seite. Ein Kartenname aus dem privaten Corp-Discard oder aus einem
späteren Archives-Zugriff belegt kein vorheriges Runner-Wissen. Die Runner-View
führt in der Archives-Root nur sichtbare Karten; verdeckte Abwürfe können
vollständig fehlen. Deshalb zusätzlich `opponent.discardCount` mit der
projizierten Root vergleichen. Corp-Abwurfqualität und Runner-Entscheidung zum
Discovery-Run werden getrennt bewertet; nachträglich erkannte Agendapunkte
machen einen vorherigen Zugriff nicht zu einem damals bekannten sicheren Steal.

Ob eine Aktion angeboten war, entscheidet die vollständige historische
`LegalActions`-Menge. Fehlende Ablehnungsdiagnostik ist kein fehlendes Angebot:
Die gewählte Aktion hat insbesondere keinen Ablehnungsgrund. Begrenzte
`whyNot`- oder Alternativenauszüge ersetzen diesen Angebotsnenner nicht.

Bei Kartennutzungsprüfungen direkte Handaktionen, native Installationswechsel,
Rezs, `activated_card_ability`, `trigger_ability`, Break-/Pump-Aktionen und
Choice-Fortsetzungen getrennt zählen. Passive Effekte haben keinen eigenen
Aktivierungszähler. Ein Nullwert in einer dieser Spalten belegt deshalb keine
ungenutzte Karte. Für behauptete Fehlentscheidungen den originalen
Befehlspräfix mit Zwischenzustandshashes rekonstruieren und die damalige
Actor-View, konkrete LegalAction-Variante und gespeicherte Planerentscheidung
binden. Ein frischer Chooser ohne residentes Portfolio ersetzt diese nicht.
Unterschiedliche native Varianten dürfen nicht allein aufgrund gleicher
Quelle, Fähigkeit und semantischem Aktionstyp als dieselbe Wirkung gelten;
auch Invocation-/Kandidatenidentität und deren Diagnose-Lookups prüfen.
Häufigkeiten gleicher Ablehnungen über Frames oder Varianten sind keine
unabhängigen verpassten Gelegenheiten. Vorschaugrenzen, fehlende
Funktionsabdeckung und konkret schlechtere Entscheidungen getrennt belegen.

Kompakte Replaynachweise erhalten für jedes angewandte Ereignis die originale
private Engine-Aktion aus dem Journal. `trace.appliedDecision` bezeichnet die
ausgewählte KI-Aktion und genügt dafür nicht: Bei einer zufällig ausgewählten
ICE-Installation kann das Journal stattdessen
`engine_randomized_ice_install_selection` einschließlich Auswahlquote und
Idempotenzschlüssel enthalten. Das Ersetzen durch die ausgewählte normale
Installation verliert den tatsächlichen Zufallsschritt. Fehlende originale
Replayaktionen sind ein sichtbarer Sicherungsfehler.

Der authentifizierte lokale GET-Endpunkt
`/api/storage/maintenance/matches/:id/private-replay-proof` exportiert dafür
bei KI-gegen-KI-Partien die vollständige Erzeugungskonfiguration, zugeordneten
Decksnapshots, das unveränderte private Engine-Journal und beide getrennten
Zufallsprotokolle. Er gehört nicht zur anonymen Analyse-Whitelist und ist im
Internetprofil gesperrt. Fehlende Initialdaten, widersprüchliche Deckbindung,
abweichende Initialhashes oder lückenhafte Originalaktionen ergeben einen
sichtbaren `unavailable`-Nachweis. Sessions und Tokens werden nicht exportiert.
Der Export allein ersetzt die nachfolgende datenbankfreie Replayprüfung nicht.

Vor dem Löschen der Laufzeitdaten muss der kompakte Nachweis ohne Datenbank
gegen den exakten Quellstand nachgespielt werden. Seed, vollständige Decklisten,
Erzeugungskonfiguration, Originalaktionen und Zufallsprotokoll müssen denselben
Initialzustand, alle Ereignishashes und den finalen Hash ergeben. Die Prüfung
umfasst jede gesicherte Partie; erfolgreiche Kompression oder ein vorheriger
Replaylauf an der noch vollständigen Datenbank belegt diese Verlustfreiheit
nicht. Private Journaldaten bleiben in der privilegierten lokalen Evidence
und gehören nicht in öffentliche Replays oder PlayerViews.

Bei einer direkten Sicherung aus SQLite sind `game_state_json` und
`event_json` Speicherformate. Kompakte Karten-, Zonen- und Zufallszeilen werden
mit den reinen `decodeStoredGameState`-/`decodeStoredEngineEvent`-Codecs des
damaligen Serverquellstands dekodiert; das rohe JSON ist kein nativer
Enginezustand. Die Initialisierung wird unabhängig aus Seed, Decksnapshots und
Konfiguration wiederholt. Auch abgebrochene Diagnosepartien bleiben als
geprüfte Journalpräfixe erhalten und zählen dadurch nicht als abgeschlossene
Spiele. Der Sicherungsindex bindet jede Datei und ihren Prüfbericht per Hash
an Partie und Quellstand.

## Berichtsablage ohne regelmäßigen Mailversand

Seit dem Nutzerauftrag vom 08.10.2026 werden Paarungs- und Selbstspielberichte
unabhängig von der Spielzahl unter `docs/Berichte/` abgelegt. Regelmäßiger
E-Mail-Versand entfällt; frühere Versandserien sind keine fortdauernde
Versandfreigabe. Die nachfolgenden Versandverträge gelten nur nach einem neuen
ausdrücklichen Versandauftrag. Lokale Berichtserstellung, kanonische Prüfung
und Evidenzregistrierung bleiben erforderlich. Bestehende Gmail-Berichte
dürfen nur bei ausdrücklich bestätigter Löschung in den Papierkorb verschoben
werden. Zuvor alle Mailtexte und Anhänge vollständig sichern und die abgelegten
Dateien prüfen. Korrekturen als eigene Fassungen erhalten. Reine
Projektstatusmails sind von dieser Löschregel ausgenommen. Der lokale
Importindex liegt unter `docs/Berichte/Gmail-Import-2026-10-08/Index.md`.

## Zweck

Die zentrale Evidenzregistrierung ist der alleinige operative
Selbstspiel-Datenspeicher. Fortlaufende Paarungsreviews,
Markdown-Matrixänderungen und Reporting-State-Commits sind abgeschlossen und
werden nicht wieder aufgenommen. Große Match-, Trace- und Debugdaten liegen
je Worktree in einer isolierten Blockdatenbank. Temporäre Blockdatenbanken
werden nach dem erfolgreichen Berichtscheckpoint gelöscht. Für die
wiederverwendbare Matchdatenbank gilt der unten beschriebene Rundenwechsel.
Die kompakte Evidenzdatenbank bleibt lokal erhalten und wird nicht versioniert.

Standardpfad im primären Checkout:

`data/local/ai-selfplay-evidence.sqlite`

Alle Worktrees ermitteln über das gemeinsame Git-Verzeichnis denselben
Standardpfad. `NETGRID_SELFPLAY_EVIDENCE_DB` oder `--db` darf ihn für Tests
überschreiben. Die Datei liegt unter dem bestehenden `data/local/`-Ignore.

## Verlustfreie Speicherung und Sicherung

Die gemeinsame SQLite-Datei hält Ergebnis, Seed, Deckzuordnung, Build,
Kennzahlen und Suchschlüssel direkt abfragbar. Die Registry schreibt
Reproduktionsdaten in `pairings.reproduction_json` und HTML in
`reports.html_body` als versionierten Zstandard-Text mit SHA-256 über die
UTF-8-Originalbytes. Für lesbare Ausgaben die Registry-Funktionen
`exportEvidenceSnapshot`, `writeEvidenceSnapshot` und `getStoredReport`
verwenden. Der direkte SQL-Zugriff auf diese Spalten liefert die
Speicherform. Ältere Klartextzeilen bleiben lesbar.

Die Zugzähler in `deck_performance_games.turns` werden bei neuen zentralen
Messungen verlustfrei als `lab-gzip-1` gespeichert. Der gemeinsame Leser
`readPerformanceTurns` unterstützt auch vorhandene unkomprimierte Arrays.
Bei einem Labor-Selbstspiel ohne Replay bleiben die Zugzähler lokal und
die Freigabe für den Referenzexport entfällt. Alte reine Prüfnachweise
(`lab-summary-1`) bleiben Prüfnachweise. Aus ihnen lassen sich keine
Zugzähler gewinnen. Die Serienarchive im Labor bleiben davon getrennt.

Die [rollierende Sicherung](deck-lab.md#automatischer-abgleich) übernimmt
die komprimierten Felder direkt. Sie bleibt eine eigenständige SQLite-Datei.
Ein zusätzliches Archiv und ein Entpacken beim Wiederherstellen entfallen.

### Vorhandene Klartextbestände umstellen

Nur bei einer beauftragten Bestandsumstellung im Hauptcheckout
`node --max-old-space-size=4096 scripts/deck-lab/compact-registry.mjs --apply`
verwenden. Vorher Speicherplatz, laufende Schreiber und bestehende Sicherung
prüfen. Ein ruhiges Zeitfenster zwischen Messimporten wählen. Der Aufruf
benötigt vorübergehend Platz für SQLite-Journal und Neuaufbau. Er ist
kein täglicher Wartungsschritt.

Die Umstellung prüft vor der Schreibsperre jede Umwandlung bytegenau.
Bei konkurrierenden Änderungen vor dem Schreiben bricht sie ab. Sie
vergleicht den vollständigen logischen Tabelleninhalt einschließlich
Zeilen-IDs vor dem Commit, nach der SQLite-Verdichtung und vor dem
Austausch der Sicherung. Ein Fehler innerhalb der Schreibtransaktion
rollt diese zurück. Scheitert später die Sicherungsprüfung, bleibt die
bisherige Sicherung bestehen. Ursache prüfen und auf dem bestätigten
Stand erneut ausführen. Bereits gepackte Daten werden nicht doppelt
komprimiert. Bei unvollständigem WAL-Checkpoint die Leser auslaufen
lassen und den Platzbedarf einschließlich WAL erneut prüfen.

## Automatische Deckmessung

Stand der Deckmessung 20.12.2026. Für Messziel, Vergleichsplanung,
Interpretation und offene Fragen siehe
[Deckleistung messen und beurteilen](../architecture/deck-library/deck-performance.md).

Lokale Serverpartien und `simulateAiGame` im NETGRID-Checkout verwenden
denselben [Beobachter](../../packages/ai/src/deck-performance.ts).
Eine Simulation übergibt ihm jede bestätigte Aktion und die Zustände davor und
danach. Der lokale Standardserver liest nach dem Speichern der beendeten
Partie den erhaltenen Zweig aus Engine-Journal und Vor-Aktionssnapshots.
Ein Undo entfernt verworfene Schritte bereits dort. Die Messung benötigt
weder KI-Debugdaten noch die öffentliche Chronik. Der Server vergleicht die
Zustandshashes. Ein vollständiger Replay-Nachweis steht bei Simulationen in
`replayOk`, bei normalen Partien bleibt das Feld offen.

Die zentrale Datenbank erhält je Partie einen kompakten Eintrag in
`deck_performance_games`. Darin stehen unter anderem Ziel, Regelprofil, Seed,
Abschlussgrund, Decknamen, Versionsangaben, KI-Profile und Zähler je Zug.
Jede Seite behält ihre Quell-ID. Der SHA-256-Hash der sortierten Startliste
enthält Seite, Identität und jede Kartenkopie. Dieselbe Liste hat auch bei
unterschiedlichen Snapshot-IDs denselben Hash. Die Katalogversion eines
Standarddecks gilt nur bei passender ID, Seite und Liste. Der Server hält
den Versionsstand beider Listen beim ersten Speichern des Anfangssnapshots
für spätere Nachmessungen fest. Die Runner-KI kann bis dahin bereits über
ihre Starthand entschieden haben. Maßgeblich bleibt der Zustand vor dieser
Entscheidung. Für Listen ohne eigene Version dient der Listenhash als Kennung. Kartenlisten,
Hände, Nutzerkennungen, Aktionsprotokolle und Traces bleiben außerhalb dieser
Tabelle. Der Code-Stand gilt pro Prozess ab der ersten Messung. Lokale
TypeScript-Änderungen in den erfassten Quellordnern ergänzen den Commit um
einen Fingerabdruck. Für verbindliche Vergleiche einen frischen Prozess auf
einem festen Stand verwenden.

Die Messung ergänzt die Paarungsregistrierung unabhängig von deren IDs.
`deck_performance_sides` zeigt alle Beobachtungen. Die Vergleichssicht
`deck_performance_samples` berücksichtigt reguläre Partien mit eigenen Zügen.
Bei gleichen Decklisten, Profilen, Regeln, Ziel, Messfassung, Code-Stand und
Seed zählt eine KI-Wiederholung je Seite einmal. Eine gezielte Referenz hat
Vorrang. Bei menschlicher Beteiligung unterscheidet zusätzlich die Match-ID.
Abbrüche, Aufgaben, Zeitablauf, fehlerhafte Replays, Diagnose und Training
bleiben außerhalb der Vergleichssicht. Ein Fehler vor der Spielerstellung
liefert keine Partie. Fehler der Messung erscheinen unter `deck-performance`
im lokalen Fehlerkanal. Vor einer Auswertung Sollzahl und gespeicherte Fälle
abgleichen. Die Messung selbst stellt keine Netzwerkverbindung her.

### Installierte Versionen und Referenzpartien

Im Entwicklungscheckout verwendet der Spielserver die gemeinsame Registry.
Windows im Profil `local` oder `private_lan` und der private Linux-Server
verwenden je Installation `deck-performance.sqlite` neben der Spiel-Datenbank.
Der Standardpfad im dauerhaften Datenverzeichnis lautet
`runtime/multiplayer/deck-performance.sqlite`. Bei einem Update dasselbe
Datenverzeichnis verwenden. Die Messdatei separat sichern. Es gibt keinen
automatischen Upload von Windows. Das private Linux-Paket nimmt zusätzlich
die geprüften Laborreferenzen aus dem Hauptcheckout mit. Die lokale
Registry selbst bleibt auf dem Entwicklungsrechner.

Die beiden Paketbauer prüfen vor dem Einbetten die
[ausgewählten Referenzpakete](../../data/decks/deck-references-1.json)
über `scripts/deck-release.mts` in einer leeren Datenbank. Die Datei enthält
ausschließlich einzeln geprüfte und zur Auslieferung freigegebene Dot-Exporte.
Die ersten zehn stammen aus DOT-003, Build 12264, in Messfassung 3.
Der Paketbau liest keine lokale Messdatenbank. Vor dem Linux-Paketbau
erzeugt der [Laborabgleich](deck-lab.md#automatischer-abgleich) einen
gesonderten komprimierten Zusatz. In ihn gelangen ausschließlich die über
`deck_performance_lab` belegten, replaybestätigten KI-Partien aktueller
Standarddecklisten mit Zügen beider Seiten. Laufende Etappen, Diagnosen,
Training, Serverpartien und freie Exporte aus der Registry sind ausgeschlossen.
Veraltete Deckstände und Partien ohne Züge beider Seiten meldet der Export
gesondert. Lokal bleibt der ursprüngliche Zweck erhalten. Für die Auslieferung
erhalten die Messungen den Zweck `reference` im bestehenden Dot-Format.
Die Herkunft der Messung bleibt über Revision und Build unterscheidbar.

- Für weitere Referenzen einen separaten, sauberen Stand mit vollständiger
  Git-Historie verwenden. Den [Dot-Export](#austausch-mit-dot-und-vps)
  prüfen und das freigegebene vollständige JSON-Objekt im Array ergänzen.
  Pro Paket gelten höchstens 1 000 synthetische KI-Partien, Zweck `reference`,
  reguläres Ende, bestätigtes Replay, aktuelle Messfassung, vollständige
  Revision und Buildnummer. Beide Seiten müssen mit ID, Kartenliste und
  Version zum öffentlichen Katalog passen. Bei Katalogwechseln veraltete
  Paarungen vor dem nächsten Paketbau aus der Auswahl nehmen. Alte
  Messungen bleiben auf den Installationen an ihre Deckfassung gebunden.
- Der Start importiert neue Pakete mit ihrer ursprünglichen Revision.
  Die Prüfsumme in `deck_performance_references`, Einzelmessungen und
  aktualisierte Wertungen werden gemeinsam bestätigt. Bereits importierte
  Pakete werden übersprungen. Die Stichprobenregel gilt auch für eine lokal
  bereits bekannte Referenz. Die mitgelieferten Daten werden über keinen
  der beiden Exportwege erneut ausgegeben.
- Für eine lokale Prüfung ohne Paketbau `corepack pnpm test:deck-transfer`
  ausführen. Die Freigabe zur Auslieferung und die fachliche Prüfung der
  Serie bleiben eigene Entscheidungen.

### Auswertung nach Build

`revision` bezeichnet den Code-Stand beim Spielstart. Ein späterer Import
oder eine Nachmessung ändert ihn nicht. Die Messfassung bezeichnet das
Zählverfahren, die Deckversion die Kartenliste. Neue Aufzeichnungen ordnen
der Revision in `deck_performance_builds` zusätzlich die Buildnummer zu.
Bei alten Daten und flachen Git-Klonen kann sie fehlen. Auf unterschiedlichen Branches kann dieselbe
Nummer zu verschiedenen Revisionen gehören. Deshalb immer die vollständige
Revision einschließlich eines vorhandenen `+local-…` verwenden.

`corepack pnpm deck:performance` listet in `builds` die vorhandenen Stände,
Rohfallzahlen und den Ausschlussstatus auf. Die folgenden Befehle gelten
nur für die gewählte Messdatenbank. Ohne `--db` ist es die zentrale Registry.

```text
corepack pnpm deck:transfer exclude-build --revision <vollständige-Revision> --db <Messdatei>
corepack pnpm deck:transfer include-build --revision <vollständige-Revision> --db <Messdatei>
```

Der Ausschluss gilt für beide Seiten aller Partien dieser Revision,
einschließlich späterer Importe. Er aktualisiert die betroffenen Wertungen
und die Auswahl der CLI-Profile. Die Rohdaten, die Fallzahlen in `counts`
und der Export bleiben vollständig. Ein erneutes Einschließen baut die
Wertungen aus denselben Messungen wieder auf.

### Vorberechnete Deckwertungen

Die Spielanzeige liest pro Deckschlüssel eine Zeile aus
`deck_performance_summaries`. Sie enthält die fünf Werte und die Fallzahlen
je Steuerung. Standarddecks sind an Seite, ID, Listenhash und Version gebunden.
Bei eigenen Decks führen die lokale Kennung und ihre pseudonyme Übertragung
zur selben Liste. Die CLI berechnet ihre detaillierten Vergleichsgruppen
weiterhin aus den einzelnen Messungen.

- Das Einfügen einer Messung markiert die betroffene Stichprobe in
  `deck_performance_pending`. Eine Nachmessung der Fassung 3 markiert auch
  die zugehörige ältere Stichprobe. `deck_performance_members` enthält pro
  Stichprobe und Seite den ausgewählten Beitrag. Bei einem Wechsel des
  Vorrangs werden die bisherige und die neue Zuordnung berücksichtigt.
- Einzelne Messungen und Dot-Pakete aktualisieren die betroffenen Wertungen
  in derselben Transaktion. Der VPS-Abruf bestätigt seine Seiten mit dem
  jeweiligen Cursor und bündelt die Berechnung bis zur letzten Seite.
  Bei Verbindungsabbruch werden die bereits bestätigten Seiten verarbeitet.
  Nach Prozessabbruch bleiben offene Stichproben in der Datenbank.
- Beim ersten Öffnen des Spielspeichers mit aktivem Messziel oder beim ersten
  Schreiben werden vorhandene Messungen einmalig aufbereitet. Später werden
  nur offene Stichproben verarbeitet. Zur manuellen Aktualisierung der lokalen
  Registry dient `corepack pnpm deck:transfer refresh-summaries`. Für eine
  andere vorhandene Messdatei `--db <Pfad>` angeben. Der Aufruf meldet die
  Zahl der aktualisierten Deckstände. Eine Wiederholung ohne neue Messungen
  ergibt null. Die ursprünglichen Partiedaten bleiben erhalten.

### Abschluss eines lokalen Jobs

Eine eigene Spiel-Datenbank ist vom Ziel der Deckmessung unabhängig. Im
Worktree bleibt die Spiel-Datenbank isoliert. Die Messungen gehen standardmäßig
direkt in die gemeinsame Registry. Bei einem Job mit eigener Spiel-Datenbank
deren absoluten Pfad schon beim Anmelden mitgeben. Pro Job eine eigene Datei
verwenden. Vor dem Abschluss die Partien beenden und den Schreiber stoppen.

```text
corepack pnpm selfplay:evidence -- register-job --job-id <ID> --match-db <Spiel-DB>
corepack pnpm selfplay:evidence -- check-performance --job-id <ID>
corepack pnpm selfplay:evidence -- complete-job --job-id <ID>
```

Beide Prüfungen lesen die gebundene Spiel-Datenbank schreibgeschützt und
holen fehlende Messungen aus Journal, Snapshots und dem gespeicherten
Code-Stand nach. Ohne Bindung kann der Pfad bei der Prüfung oder beim Abschluss
mit `--match-db` angegeben werden. Ohne Spiel-Datenbank prüft der Abschluss
die in der Registry eingetragenen Partien. Er vergleicht Match-ID, Seed,
Endhash, Ergebnis und beide Decks samt vorhandenen Snapshot-Hashes.
Für jede registrierte Partie muss der Nachweis vorliegen. Eine fehlende
Messung, ein widersprüchlicher Datensatz oder eine unvollständige Quelle
blockiert den regulären Abschluss. `abandoned` dokumentiert einen Abbruch
und berechtigt nicht zur Bereinigung. Der Abgleich löscht keine Dateien.

Für ungebundene Spiel-Datenbanken gibt es auch
`corepack pnpm deck:transfer recover --source <Spiel-DB>`. Bei älteren
Partien ohne gespeicherten Code-Stand zusätzlich `--revision <vollständiger-Commit>`
nur bei belegter Herkunft angeben. Ein abweichender gespeicherter Stand
stoppt die Übernahme. Für getrennte Testziele gilt `--db <Ziel-DB>`.

### Austausch mit Dot und VPS

Dieser Abschnitt beschreibt die Übertragung von Deckmessungen. Für eine
beauftragte technische Analyse durch Dot gilt die [Projektregel für
vollständige Spielprotokolle](../../AGENTS.md#vollständige-spielprotokolle-für-technische-analysen).
Dabei dürfen die Spiel- und Debugdaten beider Seiten einschließlich
verdeckter Karten vollständig im Netgrid-Space bereitgestellt werden.
Das kompakte Messformat legt den Umfang einer solchen Analyse nicht fest.

Beide Wege verwenden `netgrid-deck-transfer-1`. Die Daten enthalten
Zugzähler, Ergebnisse, Spielrevision und bei belegter Zuordnung die
Buildnummer. Die Übertragung ersetzt Match-ID und Seed durch
stabile Hashes. Auch private Deck-IDs und Snapshot-Kennungen werden gehasht.
Namen, Kartenlisten und Spielerkennungen gehören nicht ins Paket. Diese
pseudonymisierten Daten bleiben privat. Eine Ausnahme bilden ausdrücklich
für die jeweilige Veröffentlichung freigegebene synthetische KI-Serien
mit öffentlichen Standarddecks. Die Prüfsumme schützt vor
Übertragungsfehlern. Sie belegt keine Herkunft. Beim Import werden Inhalt und
Anzahl geprüft und die Kennzahlen aus den Zählern berechnet. Ein Widerspruch
verwirft das gesamte Paket. Eine identische Wiederholung ist zulässig.

Für Dot je Auftrag eine leere, eigene Messdatei über den absoluten Pfad
`NETGRID_SELFPLAY_EVIDENCE_DB` wählen. Für eine Referenzserie
`NETGRID_DECK_PERFORMANCE=reference` setzen. Der Export erfasst
KI-Simulationen und KI-gegen-KI-Serverpartien. Training und menschliche
Partien bleiben ausgeschlossen. Pro Datei höchstens 1 000 Partien einplanen.
Für den Export einen neuen Dateinamen wählen und die Sollzahl an beiden
Enden angeben. Die Rückgabe erfolgt über einen freigegebenen privaten Weg.
Lokal die zentrale Registry als Ziel verwenden.

```text
corepack pnpm deck:transfer export-dot --source <Messdatei> --out <Paket.json> --expected <Anzahl>
corepack pnpm deck:transfer import-dot --input <Paket.json> --expected <Anzahl>
```

Der [Linux-Server](linux-release-output.md) hält die Messungen im
Datenverzeichnis getrennt von der Spiel-Datenbank vor. Nach Installation
des passenden Pakets kann der lokale Rechner den Export über einen
eingerichteten SSH-Alias mit bekanntem Hostschlüssel abrufen.

```text
corepack pnpm deck:transfer pull-vps --host <SSH-Alias> --program /absoluter/programmpfad/deck-export.mjs --source /absoluter/datenpfad/runtime/multiplayer/deck-performance.sqlite
```

Der Aufruf läuft einmal. Mit `--daily` bleibt der lokale Prozess aktiv
und ruft nach jedem Versuch 24 Stunden später erneut ab. Er installiert
keinen Systemdienst. Der Import speichert den Lesestand je Alias und
Quellpfad zusammen mit jeweils bis zu 100 Partien. Nach einer Unterbrechung
setzt er beim letzten bestätigten Paket fort. Ein fehlender Anker stoppt
den Abruf. Bei Austausch der Quelldatei den Datenbestand vorab prüfen.

### Auswerten

- `corepack pnpm deck:performance` liefert Fallzahlen und die fünf Kennzahlen
  als JSON. `--opponents` trennt zusätzlich nach gegnerischer Liste.
  `--db <Pfad>` liest eine ausdrücklich gewählte SQLite-Datei.
- `NETGRID_SELFPLAY_EVIDENCE_DB` bestimmt bei der Erfassung den alternativen
  Zielpfad. Für Versuche einen absoluten, isolierten Pfad wählen.
- Für normale Simulationen gilt `selfplay`, für lokale Serverpartien `play`.
  Vor einer gezielten Serie `NETGRID_DECK_PERFORMANCE` auf `reference`,
  `diagnostic` oder `training` setzen. Kontrollbots, Checkpoints und
  experimentelle KI-Optionen bleiben diagnostisch. Interne Suchzweige und
  private Korp-Studien werden automatisch ausgelassen.
- Im Entwicklungscheckout schaltet `NETGRID_DECK_PERFORMANCE=off` die automatische Erfassung aus.
  Automatische Tests bleiben ausgenommen. CI erfordert ausdrücklich
  `reference` und einen gesetzten Zielpfad. Der private Linux-Server nutzt
  ausschließlich seine separate Messdatei. Ein expliziter
  `deckPerformance`-Callback einer Simulation ersetzt die automatische
  Ablage, `false` überspringt die Messung dieser Partie.

### Kennzahlen in Messfassung 3

Die Zugnummer folgt dem tatsächlichen Wechsel von `turnSerial`.
Reaktionsfenster ändern den Entscheider auch innerhalb eines Zuges.
Die Auswertung per CLI trennt Seite, Steuerung und Schwierigkeit beider Spieler,
Deckstand, Spielregeln und Code-Stand. Die [Deckleistung im Spiel](../architecture/deck-library/README.md#deckleistung-in-auswahl-und-editor)
fasst für die gewählte Liste alle auswertbaren Partien je Steuerung zusammen.
Sie berechnet die Kennzahlen aus den einzelnen Messungen. Unterschiedliche
Gegnerverteilungen und Spielbedingungen können die Gesamtwerte verschieben.

| Kennzahl           | Berechnung                                                                                                                                                                                                    |
| ------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Wirtschaftlichkeit | Nettocredits aus Geldaktionen und Geldquellen je Wirtschaftsklick. Kosten beim Aufbau und Einnahmen im gegnerischen Zug zählen mit. Bei ungeklärtem Zufluss oder ohne Wirtschaftsklick bleibt der Wert offen. |
| Durchsatz          | Direkt gespielte Ereignisse, Operationen und Installationsaktionen je angefangenem eigenen Zug.                                                                                                               |
| Tempo              | Erster eigener Zug mit Agendaerfolg oder mit insgesamt zwei Installationen und einem ausdrücklichen Zugriff bzw. einer normalen Agendaentwicklung.                                                            |
| Spielfluss         | Anteil der abgeschlossenen eigenen Züge mit Installation, Zugriff, Agendaentwicklung oder Fortschritt im Punktebereich in Prozent.                                                                            |
| Wirksamkeit        | Zehnmal die Summe der Zielpunkte geteilt durch die Summe der angefangenen eigenen Züge. Siege zählen das eingestellte Punkteziel einschließlich alternativer Siege, sonst zählen die erreichten Agendapunkte. |

Wirtschaft, Durchsatz und Spielfluss mitteln die bestimmbaren Einzelwerte.
Das Tempo verwendet den Median, ausgebliebene Starts rangieren am Ende.
`missingEconomy`, `missingFlow` und `neverStarted` zeigen die Fallzahlen.
Bei Decks mit alternativen Siegbedingungen das Tempo zusammen mit dem
Abschlussgrund beurteilen.

Die frühere Auswertung beruhte auf einer festen Kartenliste. Messfassung 2
erkennt Geldquellen anhand ihrer Mechanik und berücksichtigt die Kartenseite.
So zählt der Nettoertrag von Forderungseinzug. Die Korp erhält für das
Zerstören einer gegnerischen Belegschaftskasse keinen Wirtschaftsklick.
Bei Mehrzweckkarten bleibt die wirtschaftliche Zuordnung quellenbezogen.
Die Kennzahl allein beschreibt daher weder die gewählte Kartenvariante noch
die Qualität der Entscheidung.

Messfassung 3 ordnet automatische Einnahmen ihrem Empfänger und beim
Zugwechsel bereits dem beginnenden Zug zu. Der Kontowechsel und die letzte
Aktion des vorherigen Zuges können dasselbe Ereignis teilen. Die Messung
prüft die tatsächlich aufgelösten Effekte, zählt gleichzeitig ausgezahlte
Quellen genau einmal und belastet den Empfänger mit keinem zusätzlichen
Klick. Bei einer Auswahl zählt der belegte Ausgang der gebundenen
Fähigkeit. Der Verkauf eines Ersatzteils zählt als Geldzufluss, die
alternative Installation bleibt eine Installation.

Eine direkte oder durch eine Folgeauswahl belegte Prämie für das Werten
einer Agenda steht pro Zug und Seite in `agendaCredits`. Sie fließt weder
in die Nettocredits noch in die Klickzahl der Wirtschaftlichkeit ein.
Der Zähler dient zur Prüfung der Zuordnung. Die fünf Kennzahlen bleiben
unverändert. Ungeklärte Differenzen lassen den Wirtschaftswert offen.

### Nachmessung

Der Transfer liest die Messfassungen 2 und 3 mit jeweils eigenem,
geschlossenem Zählerformat. Fassung 2 enthält keinen Agendazähler.
Die Spielrevision bezeichnet weiterhin die tatsächlich spielende Version.
Unterschiedliche Messfassungen bei Vergleichen getrennt filtern.

Für alte Partien mit vollständigem Journal `recover` mit eigener leerer
Zieldatenbank verwenden. Bei einer Simulation den ursprünglichen
Spielstand des Codes, dieselben Decklisten, Einstellungen und Seeds
verwenden und den neuen Beobachter auf die bestätigten Übergänge anwenden.
Bei Dot müssen die ursprünglichen Vorgaben vorliegen. Die Fingerabdrücke
des Pakets lassen sich allein nicht als Seeds verwenden. Endzustand,
Ergebnis, Deckbindungen und alle übrigen Zugzähler mit dem Original
vergleichen. Nur bei Übereinstimmung eine neue Messung übernehmen.
Die bisherigen Summen allein belegen keine Quelle. Keine pauschale
Umbuchung von `unassigned` und keine weitere Partie für eine Nachmessung
zählen.

## Parallelvertrag

### Neue isolierte Selbstspielserver

Bei konfiguriertem [Arbeitsordner](netgrid-cleanup.md#lokale-arbeitsverzeichnisse-für-entwicklungsjobs)
startet `corepack pnpm selfplay:server` im zugeordneten Worktree einen
eigenen Server ohne Webclient. Der Starter prüft einen freien Loopback-Port.
Er gibt den Jobordner, die Adresse, den Datenbankpfad und die Prozess-ID
aus. Erst nach der Bereitschaftsmeldung mit der ausgegebenen Adresse spielen.
Die Pfade gehören zum jeweiligen Berichtsblock und werden zusammen mit dem
Job festgehalten. Für parallele Blöcke jeweils einen eigenen Server starten.

Jeder Aufruf erzeugt unter `Selfplay` ein neues Verzeichnis. Partien und
Testkonten verwenden dort dieselbe `matches.sqlite`. Arbeitsdateien,
lokale Sicherungen des Testservers, Wartungszugang und Verbindungsprotokoll
bleiben im selben Jobordner. Die KI-Profile bleiben erhalten. Mailversand
und GitHub-Anbindung der Hauptinstanz werden nicht übernommen.

Für Paarungen und Wiederholungen im selben Block den gestarteten Server
weiterverwenden. Ein erneuter Start legt einen neuen Block an. Bereits
laufende Serien mit vereinbarter Datenbank behalten ihren bisherigen Startweg.
Nur den eigenen Server mit Strg+C beenden. Seine Daten bleiben bis zur
geprüften Sicherung der Ergebnisse und zur ausdrücklich freigegebenen
Bereinigung erhalten. Registrierung, Berichte, Replay-Nachweise und
bereits angelegte Sicherungen behalten ihre bisherigen Ziele.

- Jeder Selbstspiel-Job behält eine eigene große Laufzeitdatenbank, eigene
  Ports, einen eigenen Worktree und einen eigenen Branch.
- Die zentrale Evidenzdatenbank enthält nur kompakte abgeschlossene Ergebnisse
  und kurze Reservierungen. Sie verwendet WAL, einen Busy-Timeout und kurze
  `BEGIN IMMEDIATE`-Transaktionen.
- Vor der Deckauswahl registriert sich ein Job und reserviert Paarungs- und bei
  Bedarf Fall-IDs atomar. Nicht verwendete IDs dürfen Lücken hinterlassen.
- Nach einer abgeschlossenen Paarung schreibt der Job genau ein idempotentes
  JSON-Bundle. Eine Paarung ohne Fix erzeugt keinen Git-Commit.
- Ein Fix wird mit Regressionstest und gegebenenfalls veränderter
  KI-Vertragsdokumentation im eigenen Worktree committed. Die lokale
  `main`-Integration bleibt serialisiert und erfolgt nicht über SQLite.

Für einen Lastvergleich können mehrere Clients desselben Jobs über den
normalen KI-Endpunkt gleichzeitig auf **einer** isolierten Serverinstanz
spielen. Serielle und parallele Kontrollspiele verwenden dieselben Seeds,
Deck-Snapshots, Regeln und denselben Quellstand. Sie werden getrennt von den
Wertungsspielen gezählt. Um Reihenfolgeeffekte zu erkennen, kann sich die
Reihenfolge der beiden Betriebsarten zwischen den Kontrollgruppen umkehren.
Zeitgleiche offene Match-IDs und tatsächlich überlappende KI-Anfragen messen
verschiedene Arten von Last. Für den Vergleich zählen sowohl der Durchsatz
aller Spiele als auch die Laufzeit jedes einzelnen Seeds.

Für den Vergleich mit dem normalen Spielbetrieb verwendet der Client
`aiTraceMode: "off"` und liest das Ergebnis aus der terminalen
`ai-advance`-Antwort. Eine externe Stichprobe von Prozesszeit,
Arbeitsspeicher und Dateigrößen braucht keine zusätzlichen Serveranfragen.
Die KI erzeugt im normalen Entscheidungspfad weiterhin die Planansicht
`decisionDebug`. Der Modus `off` überspringt den Aufbau historischer
Entscheidungstraces.
Nach Ende der Zeitmessung lassen sich die Trace-Zeilenzahl und die
regulären Engine-Ereignisse an der geschlossenen Testdatenbank prüfen.
Wird zugleich der Maintenance-Export weggelassen, misst der Zeitvergleich
den gemeinsamen Einfluss der Änderungen. Die Einzelkosten
des Tracings erfordern einen getrennten Versuch. Wiederholungen derselben
Seeds zählen als Messwiederholungen für den Lastvergleich.

Für weitere tracefreie Zehnerrunden mit neuen Seeds liegen die 400 Spiele
der zuletzt abgeschlossenen Runde in
`data/local/selfplay-runtime/lean-series/matches.sqlite`. Die zentrale
Registry führt sie als Ergebnisserien mit je 40 Finalspielen. Paarungsbericht
und Replayprüfung sind im Eintrag jeder Paarung verknüpft.

Für diesen Aufbau bei der Spielerstellung `aiPacingMode: "paced"` angeben.
Der HTTP-Endpunkt akzeptiert `fast`, `paced` und `manual`. Bei einem
KI-gegen-KI-Match steuert `mode: "batch"` im Aufruf von `ai-advance` die
Abarbeitung von bis zu 40 Entscheidungen je Anfrage.

Soll diese Matchdatenbank für eine neue Runde geleert werden, benennt
`database-owner.json` den letzten Abschluss und seine Match-IDs. Bei
beendetem Testserver den Abschlussnachweis und seine Prüfsumme abgleichen.
Die Cleanup-Vorschau des `SqliteMatchStorage` muss genau diese fertigen
Match-IDs enthalten. Anschließend die Vorschau über `maintenanceCleanupApply`
anwenden und die leeren Match-, Ereignis-, Snapshot- und Tracetabellen
prüfen. Dieselbe SQLite-Datei dient dann dem nächsten Lauf. Registry,
Registry-Backup und die Datenbank der Hauptinstanz haben eigene Pfade.

## Kommandos

```powershell
corepack pnpm selfplay:evidence -- init
corepack pnpm selfplay:evidence -- status --json
corepack pnpm selfplay:evidence -- register-job --job-id <job-id> --worktree <pfad> --branch <branch>
corepack pnpm selfplay:evidence -- register-series --series-id <series-id> --recipient me --interval 1
corepack pnpm selfplay:evidence -- complete-job --job-id <job-id> --status completed
corepack pnpm selfplay:evidence -- complete-job --job-id <job-id> --status abandoned
corepack pnpm selfplay:evidence -- allocate --kind pairing --job-id <job-id>
corepack pnpm selfplay:evidence -- allocate --kind case --job-id <job-id>
corepack pnpm selfplay:evidence -- upsert --input <pairing-bundle.json>
corepack pnpm selfplay:evidence -- correct-case-pairing --job-id <job-id> --case-id <SP-ID> --pairing-id <ID> --expected-case-fingerprint <sha256> --reason <Begründung>
corepack pnpm selfplay:evidence -- export --pairings 031,032 --output <report-input.json>
corepack pnpm selfplay:evidence -- record-report --input <report-state.json>
corepack pnpm selfplay:evidence -- register-reporting-series --input <series.json>
corepack pnpm selfplay:evidence -- get-reporting-series --series-id <series-id> --output <series-state.json>
corepack pnpm selfplay:evidence -- export-report --report-id latest --output <bericht.html>
corepack pnpm selfplay:evidence -- backup
corepack pnpm selfplay:evidence -- check --json
```

Jeder registrierte Job wird nach seinem tatsächlichen Ende ausdrücklich als
`completed` oder bei verworfenem beziehungsweise ersetztem Lauf als
`abandoned` geschlossen. `check` scheitert bei aktiven Jobs, offenen
Reporting-Series, ausstehenden Reports, Fremdschlüsselfehlern oder einem
fehlgeschlagenen SQLite-Integritätscheck.

## Paarungs-Bundle V1

`upsert` erwartet ein JSON-Objekt mit `schemaVersion: 1`, `pairing`, `games`
und optional `clusters`, `cases`, `fixes` und `reportingSeriesId`. Pflichtfelder sind
`pairing.id` und `pairing.title`. Das Pairing enthält insbesondere Job,
Auswahlseed, Source-Commit, Regel-/KI-Profil und beide Decknamen,
Snapshot-IDs/-Hashes. Jedes Spiel erhält einen stabilen `key` sowie Seed,
Match-ID, StateHash, Gewinner, Match-/Agendapunkte, Terminalgrund,
Entscheidungszahl, `flagsCount` und die menschenverständliche Gewinner- und
Verlierereinordnung entweder spielbezogen in `metadata` oder aggregiert im
Pairing.

Leere technische Flags ersetzen keine Vollständigkeitsprüfung der Detailspur.
Eine autoritative Planentscheidung muss ihren strukturierten
`planFirstDecision`-Block nach der gemeinsamen Debug-Sanitisierung behalten.
Fehlt er, scheitert das Capture-Audit mit Entscheidungsindex und Seite; ein
Rootname in den Text-Evidencecodes ersetzt diesen Vertrag nicht. Neue
Executorpfade prüfen den Sanitisierungs- und Speicherverbraucher zusätzlich
zum Ergebnis des Choosers. Nicht endliche Bewertungen werden am erzeugenden
Plan-Owner korrigiert, ohne den Sanitizer abzuschwächen oder historische
Spuren aus Textfeldern zu reparieren.

Bei ausdrücklich beauftragtem Mailversand wird die Reporting-Series vor der
ersten Paarung mit `register-series` angelegt. Derselbe Aufruf erhält beim
Resume bestehende Zähler und Versanddaten; eine abweichende Empfänger- oder
Intervallbindung scheitert sichtbar. Ein Paarungs-Bundle kann die vorher
registrierte Serie über `reportingSeriesId` binden. Der erste Übergang nach
`closed` ergänzt die Paarungs-ID genau einmal im selben Commit der
Registry-Transaktion. Aktive Paarungen zählen nicht; ein wiederholter Import
einer bereits abgeschlossenen Paarung erzeugt nach dem Versand keine neue
Mailpflicht. Eine unbekannte Serie oder ein fehlerhaftes Bundle rollt auch
die Zähleränderung zurück. Ohne diese Bindung schließt sich eine Paarung
keiner Reporting-Series an.

Ein Fall enthält stabile Fall-/Cluster-IDs, Evidenzgrad, Seite,
menschenverständliches Symptom, zuständigen Pfad, Match-/Entscheidungskontext
und alle bekannten Paarungsreferenzen. Die Fall-ID `SP-nnn` ist zugleich die
dauerhafte, menschenlesbare Verdachtsnummer. Sie wird beim ersten Speichern
atomar vergeben und bleibt erhalten, wenn der Verdacht später bestätigt,
behoben oder widerlegt wird. Weitere Beobachtungen derselben Ursache ergänzen
dieselbe Nummer, statt einen Doppel-Fall anzulegen. Ein Fix enthält
Fallreferenz, Titel, Beschreibung, Commit, Owner, Tests und gegebenenfalls
Vorher-/Nachherdaten.

Eine bestehende Fall-ID darf weder still einem anderen Cluster noch einer
anderen Spielseite zugewiesen werden. Neue Paarungsbezüge ergänzen die
historischen Verknüpfungen; sie ersetzen sie nicht. Eine tatsächlich andere
Ursache erhält eine neu reservierte Fall-ID.

Eine nachweislich falsche Fall-/Paarungszuordnung wird nach der inhaltlichen
Korrektur ausdrücklich mit `correct-case-pairing` entfernt. Der Aufruf verlangt
den aktiven Eigentümerjob der Paarung, die beiden exakten IDs, eine Begründung
und `--expected-case-fingerprint`. Den Fingerprint berechnet die reine Funktion
`casePairingCorrectionFingerprint` aus dem vollständigen Fallobjekt eines
aktuellen CLI-Exports einschließlich aller `pairing_ids`; sie greift auf keine
Datenbank zu. Jede Änderung seit diesem Export macht den Aufruf ungültig.
Die kurze Schreibtransaktion entfernt genau diese eine Verknüpfung. Andere
Bezüge, Spiele, Berichte, Ursachen und Fixes bleiben erhalten. Ein fehlender
Bezug, fremder oder beendeter Job sowie weiterhin zugeordnete originale
Match- oder Fixnachweise scheitern mit strukturierter Diagnose. Zuerst wird
also der falsche Inhalt am erzeugenden Bericht/Fall korrigiert; das Kommando
ersetzt keine fachliche Neubewertung. Danach stabile Sicherung und betroffene
Inhalte in Registry und Sicherung prüfen.

## Bericht und Sicherung

Die zentrale KI-Messdatenbank hat projektweit genau eine rollierende
Vollsicherung im [lokalen Arbeitsordner](netgrid-cleanup.md#lokale-arbeitsverzeichnisse-für-entwicklungsjobs)
unter `Backups/AI-Evidence/deck-lab-rolling.sqlite`. Für Selbstspiel,
Berichtsabschluss, Set-Spielversuch, Decklabor, Einzelübernahme und Wartung
denselben Aufruf verwenden, auch aus anderen Worktrees.

```powershell
corepack pnpm selfplay:evidence -- backup
```

Der Befehl liefert den absoluten `outputPath`. Skripte verwenden
`backupEvidenceRegistry(db)` aus `scripts/lib/evidence-backup.mjs`.
Die tatsächliche Quelldatei bestimmt das Ziel, auch bei `--db` und
`NETGRID_SELFPLAY_EVIDENCE_DB`. Fehlt der konfigurierte Arbeitsordner
oder die Quelle, den Fehler beheben. Keine Ersatzkopie anlegen. Eine
isolierte Testdatenbank erhält ihre eigene überschreibbare Datei
`<Datenbank>.isolated-backup.sqlite` bei den Testdaten.

Alle Schreiber teilen sich eine Sperre. SQLite erstellt den neuen Stand
vorübergehend im Zielverzeichnis. Erst nach `quick_check`, Fremdschlüssel-,
Schema- und Bestandsprüfung ersetzt die geschlossene Datei atomar den
vorigen Stand. Bei Fehlern bleibt der vorige Stand bestehen. Die CLI öffnet
die Quelle zur Sicherung und zur Kontrolle nur lesend. Der Set-Spielversuch
prüft die eigenen Paarungen und den Jobabschluss vor dem Austausch und
dokumentiert den Hash dieses Stands. Spätere Aktualisierungen ändern den
Dateiinhalt. Der Pfad allein belegt keinen historischen Stand.

**Zusatzsicherung nur auf ausdrücklichen Nutzerauftrag für den Einzelfall.**
Erst dann `corepack pnpm selfplay:evidence -- backup --additional --output <neue-Datei.sqlite>`
verwenden. Ziel und Schalter sind gemeinsam erforderlich. Das Ziel muss neu
sein und darf keine reservierte Datei sein. Die rollierende Sicherung bleibt
unverändert. Kein Dauerauftrag, Skill, älterer Arbeitsstand oder Skript gibt
eine Zusatzkopie frei. Keine datierten Verzeichnisse, eigenen Datenbankkopien
oder zusätzlichen Archive der Registry anlegen.

Metaserienberichte werden nach jeder abgeschlossenen Paarung als geprüfte
eigenständige HTML-Dateien unter `docs/Berichte/` im primären Checkout abgelegt.
Der Ordner ist per `.gitignore` vollständig von Git/GitHub ausgenommen.
Dateinamen verwenden `YYYY-MM-DD_NETGRID-Paarung-<ID>.html`. Die neun Abschnitte
und Untergruppen starten geschlossen; Abschnitt 7 enthält alle Paarungsfixes.
Der Metaserien-Skill speichert den exakt geprüften Inhalt über
`scripts/save-meta-local-report.mjs` und prüft den SHA-256 nach dem Schreiben.
In der Registry erhält dieser Bericht `status=generated`, den absoluten
`outputPath` und den exakten `htmlBody`; eine Mail-Reporting-Series wird dafür
nicht angelegt. Fortschritt nennt abgeschlossene und lokal abgelegte Berichte.
Mailversand findet nur bei einem neuen ausdrücklichen Mailauftrag statt.

### Ausdrücklich begrenzte Metaserien

Wählt der Nutzer einen begrenzten Abschluss, werden Quellstand und ursprüngliche
Seedliste vor der Erfassung festgehalten. Jeder geplante Seed wird einmal
versucht; weitere Findings kommen mit Ursache und Nachweisgrenze in den Bericht.
Sie starten keine neue vollständige Spielrunde. Belegte generische Ursachen
werden im beauftragten Fixumfang nach der Erfassung behoben und gezielt geprüft;
offene Reviews benennen den noch fehlenden Nachweis. Ein begrenzter Abschluss
beendet die Wiederholung von 40er-Runden, nicht die beauftragte Fehlerbehebung.
Nur ein ausdrücklicher Auftrag zur reinen Berichterstattung beendet die Umsetzung.
Gezielte Kontrollläufe benötigen eine konkrete Prüffrage und werden getrennt
von der ursprünglichen Population ausgewiesen; die ursprünglichen Ergebnisse
bleiben ihrem ursprünglichen Quellstand zugeordnet.

Ein technischer Abbruch hält die ganze Runde diagnostisch: `finalBaseGames`
bleibt null. Terminale Beobachtungen und fehlgeschlagene Versuche erhalten
getrennte Nenner; der begrenzte Bericht darf die angeforderte Berichtsgrenze
abschließen, zählt aber nicht als saubere finale Metaserie.

Jede sichtbare Fortschrittsausgabe nennt `Paarung X/N`, die Zahl abgeschlossener
und lokal abgelegter beziehungsweise ausdrücklich versendeter Berichte und die
aktuelle Phase. Erfassung des ersten Durchlaufs,
ausdrücklich beauftragte Kontrolle, Abschlussprüfung, Berichtprüfung und Versand
bleiben unterscheidbar. Bei Mailauftrag zählt ein Bericht erst nach bestätigtem
Versand als abgeschlossen. Versuche, Endstände, Abbrüche und vollständig gelesene
Spiele werden getrennt angezeigt.

### Regulärer Berichtscheckpoint

Abschnitt 7 des kanonischen Metaserienberichts führt die tatsächlich aus der
aktuellen Paarung entstandenen Fixes getrennt von weiteren Befunden auf. Jeder
Fix bindet Paarungs-ID, Fall-ID, Ursache, Änderung und Wirkung, konkrete
Spiel-/Entscheidungsbelege, erfolgreiche Prüfungen, Nachweisgrenze, Owner und
vollständigen Commit. Renderer, HTML-Verifier und Registry-Bundle verwenden
dieselbe verpflichtende `narrative.fixes`-Liste; der Verifier erhält deshalb
auch `--narrative`. Ohne neue Fixes wird dies ausdrücklich angezeigt. Eine
diagnostische Population darf umgesetzte Fixes ausweisen, ohne ihre Spiele in
den finalen Nenner zu übernehmen. Vor Versand wird die Liste mit den eigenen
Fixcommits der Paarung abgeglichen; alte Fälle allein zählen nicht als neue
Reparaturen.

Bei einem ausdrücklichen Mailauftrag wird vor dem ersten reportfähigen Lauf
die Serie mit `id`, `recipient` und
positivem ganzzahligem `interval` registriert. Wiederholtes Registrieren
derselben Konfiguration erhält Zähler, Versandstand und ausstehenden Bericht;
eine abweichende Konfiguration scheitert sichtbar. `get-reporting-series`
liest den maßgeblichen Zähler aus der gemeinsamen Registry.

Ein Paarungs-Bundle kann `reportingSeriesId` angeben. Der Import nimmt nur eine
geschlossene Paarung mit flagfreien finalen Spielen in diese bereits
registrierte Serie auf. Paarungsabschluss und Zählerergänzung erfolgen in
derselben SQLite-Transaktion. Ein unbekannter Serienbezug oder ungültiger
Abschluss rollt den gesamten Import zurück. Wiederholter Import zählt weder
einen ausstehenden noch einen bereits versendeten Paarungsbericht erneut;
vorhandene ausstehende Berichte bleiben erhalten. Die vollständige fachliche
Abnahme und der Entscheidungsnenner werden vorher durch die jeweiligen
Selfplay-Gates geprüft.
Eine aktive Paarung darf derselben bekannten Serie bereits zugeordnet werden;
sie erhöht den Versandzähler erst bei ihrem geprüften Abschluss.

Bei ausdrücklich begrenzter Durchführung darf eine vollständig versuchte
diagnostische Paarung ebenfalls ihren Bericht abschließen. Ihr
`reproduction.integrity` bindet `population=diagnostic`, `finalBaseGames=0`,
die Zahl der Endstände und mindestens einen gesonderten Fehlversuch an die
vollständige ursprüngliche Spielzahl. Alle gespeicherten Endstände behalten
`phase=diagnostic`; eine widersprüchliche oder unvollständige Population
scheitert. Dieser Versandcheckpoint erzeugt keine finale Siegquote.

Der Bericht wird aus `export` und der festen HTML-Vorlage erzeugt. Jeder offene
Eintrag der Verdachtsmatrix zeigt seine `SP-nnn`-Verdachtsnummer sichtbar an.
Vor dem Versand wird er mit `record-report` als `pending`, nach eindeutigem
Gmail-Send als `sent` gespeichert. `htmlBody` enthält exakt die versendete
Fassung; ein optionaler lokaler Exportpfad ist nur eine Ansicht und kann aus
der Datenbank mit `export-report` rekonstruiert werden. Für die manuell nutzbare
HTML-Fassung ist `docs/Berichte/` der Standardpfad; temporäre Auswertungsexporte
liegen weiterhin unter `data/local/`. Beide Verzeichnisse werden nicht versioniert.

Nach einem abgeschlossenen Berichtsblock wird die rollierende Sicherung der
kompakten Registry aktualisiert. Erst danach werden ausschließlich die großen
blockeigenen Matchdatenbanken samt WAL-/SHM-Dateien gelöscht. Die Registry und
ihre Sicherung gehören nie zu diesem Cleanup.

## Exakte Engine-Gegenproben

Der historische Engine-Snapshot kann intern vollständig gespeichert sein,
obwohl `checkpointReplay` ausschließlich actor-sicheren KI-Input exportiert.
Vor der Aussage „Engine-Zustand fehlt“ werden Persistenz, Hydration, Bindung,
API-Projektion und Werkzeugfähigkeit getrennt geprüft. Der gebundene
`probeActions`-Pfad des Decision-Detailendpunkts führt begrenzte Alternativen
serverintern auf einer Zustandskopie aus; Vertrag und Grenzen stehen in
`maintenance-control-plane.md`. Wiederholte KI-Neuentscheidungen zählen nicht
als solche Engine-Gegenproben.

Ein aus Traces rekonstruierter Präfix muss auch die aufgezeichneten atomaren
Engine-Zufallsauswahlen ausführen. Nur die ausgewählte `PlayerAction` erneut
anzuwenden lässt deren RNG-Verbrauch aus und kann erst bei späterem Schaden
oder Zugriff sichtbar abweichen. Bei ICE-Near-Ties enthalten der aufgezeichnete
Selection-Purpose und sein längencodierter Kandidaten-Fingerprint die exakte
Anfrage. Diese wird über `quoteRandomizedIceInstallSelection` erneut quotiert
und mit `applyRandomizedIceInstallSelection` angewendet; die ausgewählte Action
muss dem Trace entsprechen. Kein Zufallszähler wird von Hand angepasst.

Bei einem vom Server ausgewürfelten verdeckten Gebot, etwa für _Social
Engineering_, liefern `traceBidDecision`, der gewählte Planschritt und die
legalen Optionen des offenen Choice-Fensters die Eingabe für
`quoteRandomizedTraceBidSelection`. Die Anwendung mit
`applyRandomizedTraceBidSelection` schreibt die Ziehung in
`aiTurnPlanRandomDrawRecords`. Gebot, Gewicht, Zähler und Zufallszweck
werden mit dem gespeicherten Entscheidungsbeleg abgeglichen, das Gebot
zusätzlich mit dem zugehörigen Engine-Ereignis.

Der vollständige StateHash schließt die Match-ID ein. Für einen
Vergleich zweier Läufe desselben Seeds wird daher jeder Hash im eigenen Match
geprüft. Zwischen den Matches lassen sich Entscheidungen, Ziele,
Kartenauswahlen, Zufallsziehungen und Ergebnis vergleichen.

Vor einer alternativen Folge müssen StateVersion und vollständiger StateHash
exakt zum gespeicherten Checkpoint passen. Eine abweichende Rekonstruktion ist
keine Gegenprobe des ursprünglichen Zustands.

## Strategische Karten- und Gegenlinienprüfung

Aktionszählungen und Kartennutzen sind getrennt zu prüfen. Automatisch bei
Installation gerezzte Regionen benötigen keine separate Rez-Aktion. Bei
Wirtschaftskarten müssen Bankzufluss, eigene Kosten und Auflege-/Auszahlungsklicks
aus dem aktuellen Engine-Vertrag stammen; Handkontakt allein ist kein
ausführbares Angebot. Alle eindeutigen Angebotszustände auffälliger Karten
werden abgeglichen, bevor Nichtnutzung als Bewertungsfehler gilt.

Eine exakte legale Score-Gegenlinie beweist zunächst nur ihre Punkte und
Kosten. Ein nichtterminaler Score ist kein bewiesener Gesamtsieg: konkurrierende
Zentralverlustrisiken, Reserven und die nächste gegnerische Zugfolge bleiben
zu vergleichen. Verpflichtende Endzahlungen und freiwillige Kreditrückzahlung
werden als getrennte Ursachen und Zeithorizonte geführt.

## Datensatz-Cleanup für Tiefenselbstspiele

Bei sequenziellen Tiefenselbstspielen werden nach vollständiger Analyse,
geprüftem Bericht-/Registry-Roundtrip und aktuellem Registry-Backup die
cycle-eigenen Matchdatensätze über den authentifizierten
Maintenance-Cleanup-Vorschau-/Apply-Pfad entfernt. Die genaue Match-ID-Menge
muss dem abgeschlossenen Basis-/Replay-Manifest entsprechen. Der Storage löscht
abhängige Detaildatensätze transaktional, der Service gibt die KI-Runtime frei.
Eine fehlerfreie Integritätsprüfung und das leere erwartete Matchinventar
schließen den Reset ab; erst dann beginnt der nächste Zyklus.

Die isolierte SQLite-Datei darf danach wiederverwendet werden. Ihre physische
Größe ist kein Datensatznachweis: freie Seiten können für die nächste Partie
erhalten bleiben. Registry, Sicherung und endgültige Berichte werden dabei
nicht gelöscht. Überholte Roh-JSON-/Tracekopien im eigenen temporären Bereich
werden nach gesichertem Abschluss ebenfalls entfernt. Eine Dateilöschung der
Laufzeitdatenbank ist für diesen Ablauf nicht erforderlich.

## Abgeschlossene Legacy-Migration

Die Migration der Cycle-Reviews 002–036, Evidence-Matrix, Reporting-State- und
HTML-Berichte wurde am 2026-08-30 nach einem erneuten idempotenten Import
abgeschlossen. Quellenparität, SQLite-Integrität, Fremdschlüssel, Jobstatus
und offene Reporting-Series wurden geprüft; anschließend entstand eine neue
lokale Registry-Sicherung. Die historischen Git-Dateien wurden nach der
Current-State-Retention entfernt.

Die importierten Paarungen, Spiele, Fälle, Fixe und exakten HTML-Fassungen
bleiben in der lokalen Registry und ihren Sicherungen erhalten. Neue Jobs
schreiben ausschließlich Registry-Bundles und lokale, daraus reproduzierbare
Berichte.

## Vollständige Ereignisse eines aktiven Diagnosepräfixes

Bei einer aktiven Partie begrenzt die Maintenance-API die Ereignisse auf den ausdrücklich abgefragten Entscheidungsbereich. Eine ungescopte Abfrage kann deshalb trotz `hasMoreEvents=false` vor dem neuesten aktiven Zustand enden. Für die Diagnose aller erfassten Entscheidungen werden explizite, lückenlose Entscheidungsfenster abgefragt. Überlappende Ereignisse müssen identisch sein; Ereignisindizes, letzter StateHash und StateVersion müssen zum aktiven Endzustand passen. Ein so geprüftes Präfix bleibt nichtterminal und erhält weder Gewinner noch einen Platz im finalen Spielnenner. Ein größeres Aktionsbudget wird für einen neuen vollständigen Kontrolllauf vorab gebunden; eine ausgeschöpfte ursprüngliche Runde wird nicht nachträglich verlängert.
