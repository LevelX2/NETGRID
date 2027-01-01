# Aktionspersistenz in SQLite

Stand: 2026-12-27
Status: aktueller Implementierungsvertrag

## Zuständigkeit und Ladepfad

`apps/server/src/multiplayer.ts` definiert `loadForAction`, `saveActionDelta`
und `actionPersistenceBaseline`. `apps/server/src/storage-sqlite.ts`
implementiert den begrenzten Aktionsload und den atomaren Delta-Save.
Normale Aktionen benötigen keine vollständige Hydration aller öffentlichen
Events, KI-Traces, Receipts, Undo-Historie und Snapshots. Der aktuelle
Kernzustand ist vollständig. Öffentliche Aktionsloads lesen höchstens 80
Ereignisse direkt in SQL und je Ereignis höchstens den neuesten KI-Trace.
In reinen Human-Partien gilt dieselbe Grenze für Engine-Ereignisse.
Für aktive KI-Partien hält der SQLite-Adapter die bereits dekodierten
Engine-Ereignisse der zuletzt geladenen 32 Partien im Speicher. Bei gleicher
Journalgeneration liest er ab dem nächsten Ereignisindex und prüft die
vollständige, lückenlose Fortsetzung. Kopf und Ereignisse stammen aus
derselben Lesetransaktion. Die Engine erhält die vollständige Ereignisfolge.
Die KI-Projektion ergänzt daraus je Seite die vollständige seitensichere
Sicht für Beobachtungen und Belief-State. Der erste Aktionsload nach
Serverstart, Verdrängung oder Journalwechsel liest die gespeicherte
Engine-Historie einmal vollständig ein.

Reconnect, WebSocket-Bootstrap und WebSocket-Präsenz laden den Kernzustand,
Sessions, Tokens, Lobby, ausstehendes Undo und die öffentliche Chronik mit bis
zu 80 Ereignissen samt jeweils neuestem KI-Trace. Das Engine-Journal,
Aktionsquittungen, Undo-Historie und Spielstandssnapshots bleiben ungeladen.
Bei einer [erzwungenen Handkartenoffenlegung](../engine/hidden-information-architecture.md#rechtmäßig-erworbenes-wissen)
oder [Schaden mit Kartenverlust](../engine/damage-runtime-architecture.md)
liest SQLite in derselben Transaktion über Partie- und Ereignisnummer
gezielt die Handkartenbelege aus `engine_events`. Die Verlustliste gelangt
nur in die Runner-Sicht der Partie. Typ, Versionen und
interner Zustandshash müssen zum öffentlichen Eintrag passen. Die
temporäre Zuordnung berücksichtigt die Chronikrevision und wird weder in
`matches.record_json` noch im öffentlichen Verlauf gespeichert. Reconnect
speichert Session und Spieluhr gezielt. Ein unterbrochener Lobby-Countdown
schreibt die geänderte Lobby, ein Zeitablauf nutzt den atomaren Delta-Save für
Ergebnis, Ereignis und Tokenwiderruf.
[Verbindungsload und gezieltes Speichern](../../../apps/server/src/storage-sqlite.ts)

Der aktuelle Spielzustand steht in `game_states`. Die JSON-Metadaten in
`matches.record_json` enthalten keinen Spielzustand. Zustände und Snapshots
speichern Zufallsaufzeichnungen als Tripel aus Zähler, Zwecktuple und
Zufallswert. Das Zwecktuple enthält den festen numerischen Code und die
typisierten Argumente aus `packages/shared/src/random-purpose.ts`.
Engine- und KI-Planungszufall haben getrennte Zähler. Der Codec prüft
Zweckdomäne, Argumentform, fortlaufende Datensätze und den zugehörigen
Zähler beim Schreiben und Lesen. Der Leseweg stellt die Engine-Datensätze
wieder her und bezieht die Historie aus `engine_events`.

Die Darstellungsreihenfolge steht in `matches.record_json` unter
`cardOrders`. Die Schlüssel `corp` und `runner` trennen die privaten Hände,
`program`, `hardware` und `resource` halten die gemeinsamen Rig-Reihen.
Eine Reihe speichert ihre Revision und die Instanz-IDs. Ohne gespeicherte
Reihe gilt die Reihenfolge der Engine. Für eine reine Sortierung lädt
`loadForConnection` die Basis. `saveCardOrders` aktualisiert ausschließlich
das JSON-Feld und prüft MatchVersion, StateVersion und das unveränderte
Ausgangs-JSON im selben SQL-Befehl. Spielaktionen und Undo schreiben die
angepassten Reihen zusammen mit dem neuen Zustand. Für die Sichtbarkeit gilt
der [Vertrag zur Anordnung](../live-match/README.md#anordnung-von-hand-und-runner-rig).

Ein Match adressiert seinen Initialsnapshot mit 1. Gerade IDs binden
Vor-Aktionssnapshots an die Nummer des Übergangs, ungerade IDs oberhalb
von 1 binden Diagnose-Snapshots an die Nummer des KI-Versuchs. Ein
blockiertes Undo speichert keinen Snapshot-Verweis. Ein erfolgreiches
Undo entfernt den Vor-Aktionssnapshot des verworfenen Übergangs, damit
das nächste Aktionsangebot an diesem Zustand einen Snapshot mit der
aktuellen MatchVersion erhält.

Karteninstanzen werden in Zuständen und Snapshots als kompakte Zeilen
gespeichert. Jede Zeile trägt Instanzreferenz, Definition, Zonenposition,
Flags und Grundwerte. Besitzer, Controller, Aufdeckung und Rez-Zustand
belegen jeweils ein Bit. Die Kartenzeilen verweisen auf eine gemeinsame
Zonenliste des Zustands. Optionale kartenspezifische Felder werden bei
Bedarf angehängt.
Identitäten, Hand, Deck, Ablage, Punktebereiche, Server und Rig verwenden
beim Speichern die Position der zugehörigen Kartenzeile. Beim Laden
stellt der Codec daraus die Instanzreferenzen der Engine wieder her.

KI-Traces verwenden die Entscheidungsnummer als Schlüssel im Match. Die
Detailabfrage liest genau die durch Match und Nummer adressierte Zeile.
Fehlgeschlagene KI-Versuche führen ihren Diagnosecode im Fehlerdatensatz.
Ereignisblobs beziehen ihre ID aus der Tabellenzeile. Öffentliche
Ereignisblobs beziehen daraus auch StateVersions und StateHash.

Das Match-Schema 13 speichert die Engine-Journalgeneration, die typisierten
RNG-Tuples und numerische Run-IDs und erfordert einen passenden Matchdatenpfad. Ein konfigurierter
separater Accountpfad kann die Konto-Tabellen einer Datenbank mit Schema 3
weiterverwenden.

Der Service verwendet den Aktionspfad, wenn der Adapter beide Fähigkeiten
anbietet und eine verifizierte Baseline liefert. Adapter ohne diese Fähigkeit
und vollständige Lifecycle-, Undo- und Replaypfade verwenden den vollständigen
Load-/Save-Vertrag. Das beschreibt die bestehende explizite Adaptergrenze;
ein Delta-Konflikt wird dadurch nicht abgefangen oder still wiederholt.

Jede öffentliche Ereigniszeile speichert ihren Chronikkontext und die kleine
Präfixzusammenfassung vor diesem Ereignis. Sie umfasst den fortsetzbaren
Zugcursor einschließlich noch offener End-of-Turn-Ablage sowie kumulierte
Aktions-, erfolgreiche Run-, Steal- und Scorezähler. Ein begrenzter Load beginnt
mit genau diesem Präfix. Neue Ereignisse führen es fort; Ergebnisstatistik und
KI-Traceturns müssen frühere Ereignisblobs nicht erneut laden. Gesamte und
bereits geladene History-Zähler sind getrennt an die Delta-Baseline gebunden.
Für erfolgreiche Runs zählt ausschließlich das öffentliche Engine-Ereignis
mit `runBecameSuccessful: true`. Das gilt auch bei automatischen
Archivzugriffen und bei einem Zugriff auf mehrere Karten.
Undo, Replay und explizite vollständige Loads behalten den vollständigen Verlauf.
Ein Full Save eines begrenzten Records wird abgelehnt. Die Speicherübersicht
zählt den Chronikkontext in `history_json` zur Nutzlast der Ereignistabelle.

Die PlayerView-Projektion kann ihre öffentliche Historie an der Quelle auslassen.
Der Live-Server verwendet diese Projektion und setzt nur sein seitensicheres
Chroniktail ein; die vollständige aktuelle Board-/Choice-Projektion bleibt erhalten.
KI-Belief-, Central-Defense- und Random-Break-Risk-Consumer teilen eine pro
Entscheidung deduplizierte Chronologie. Ältere erlaubte Beobachtungen bleiben
enthalten; eine neue Entscheidung baut die Chronologie erneut auf.

## Transaktion und Sicherheit

Die private Fensterhalteinstellung verwendet `StoredMatch.windowHoldModes`.
`saveWindowHoldModes` schreibt ausschließlich dieses Metadatenfeld aus einer
gebundenen Connection-Baseline; Spielversion, Zeit, Snapshots und Journal bleiben
unverändert. Bei einer Lobby mit ausstehender Deckwahl fehlt die Zustandsversion.
Der SQLite-Versionsvergleich verwendet deshalb auch für diesen Metadatensave
NULL-sichere Gleichheit. MatchVersion und vollständiger gespeicherter Record
bleiben Teil der Schreibbindung; eine veraltete Baseline wird weiter abgelehnt.
Vor der nächsten Spielaktion bindet der Service die für beide Controller
geltende Ausführungsregel. Nur das private Engine-Journal speichert
deren Replay-Bindung. Undo übernimmt keine frühere persönliche Einstellung.
Der [Fenstervertrag](../engine/hidden-information-architecture.md#persönlicher-fensterhalt)
führt die Sichtbarkeits- und Wiederaufnahmegrenzen.

Die öffentliche Partienliste liest Match-Metadaten und die Zustandsversion
sowie die Gewinnerseite als schmale SQLite-Projektion. Sie dekodiert keinen
Spielzustand für die Listenanzeige. Fehlt bei einer abgeschlossenen Partie
der Ergebnissnapshot, lädt und ergänzt der Service ihn unter der Match-Sperre.

Eine öffentliche Lobby im Status `pending` kann bis zur Deckwahl des zweiten
Gastes eine Zeile in `game_states` mit `game_state_json IS NULL` und ohne
Zustandsversion haben. Die Liste prüft die Belegung der JSON-Spalte. Sobald
das Spiel läuft oder abgeschlossen ist, muss der Zustand vorliegen. Weicht
`matches.state_version` von der `stateVersion` im JSON ab, bricht der
Leseweg mit `stored_match_invalid` ab.

- `withMatchLock` serialisiert die Verarbeitung pro Match. Die Rules Engine
  validiert weiterhin Seite, StateVersion, Timing, Kosten, Ziele und Choices.
- Der Delta-Save prüft erwartete Match-/StateVersion und die gespeicherten
  Event-, Receipt- und Trace-Zähler innerhalb derselben SQLite-Transaktion.
  Beide lesen diese Größen aus `match_journal_counts`. SQLite-Trigger führen
  sie beim Einfügen und Entfernen von Journalzeilen in derselben Transaktion
  fort. Das gilt auch für Undo und kaskadierende Löschungen.
  Engine-Ereignisse werden am Journalende eingefügt. Jede Änderung oder
  Löschung vorhandener Engine-Zeilen erhöht die Journalgeneration. Der
  Delta-Save prüft auch diese Generation aus der Lade-Baseline.
  Fehlende Baseline und Versions- oder Präfixdrift erzeugen einen strukturierten
  Storagefehler; vorhandene Historie wird nicht still überschrieben.
- Persistiert werden aktueller Kernzustand und neue History-Segmente. Der
  Delta-Save bereitet den serialisierten Zustand und neue Snapshots vor der
  Schreibtransaktion vor. Snapshot-Einfügungen binden den Primärschlüssel.
  Undo kürzt das Journal in einer gesonderten Transaktion. Der nächste
  Aktionsload baut den Rohverlauf für die neue Journalgeneration auf.
- Erfolg und Persistence Observer folgen erst nach erfolgreichem Commit.
  Ein Persistenzfehler erzeugt keinen erfolgreichen Aktionsresponse.
- Geteilte Replays enthalten keine Zufallsnachweise. Die Nachweise für
  Beteiligte und Diagnose enthalten Domäne, Zähler, numerischen
  Zweckcode und den Hash des Zufallswerts. Die Argumente bleiben im
  autoritativen Zustand und in den privilegierten Maintenance-Diagnosen.
- Öffentliche Tails bleiben side-sicher. Delta-Metadaten, Logs und Fehler
  dürfen keine zusätzlichen verdeckten Kartendaten enthalten.
- Reopen bewahrt Replay, StateHash und Idempotenz. Tests verwenden isolierte
  Datenbanken, niemals die aktive Runtime-Datenbank.

## Unterbrochene Aktionen

Der private [Ausführungsstapel](../engine/execution-stack.md) gehört zum
Kernzustand und zu jeder betroffenen Momentaufnahme vor einer Aktion.
Bei einer Wiederverbindung erhalten beide Seiten ihre aktuellen Angebote.
Reihenfolge, Tiefe und Inhalt des Stapels bleiben intern. Ein zulässiges
Undo stellt den damaligen Stand einschließlich der offenen Frage und der
bereits ausgeführten Zufallsziehungen wieder her. Die Sperre nach verdeckter
Information gilt unverändert. Eine andere Antwort nach Undo kann dadurch
die weitere Auflösung ändern, ohne frühere Ziehungen zu wiederholen.

Jede tatsächlich neu gezogene Karte einer Erstschadenziehung sperrt
Undo für diesen Schritt. Der spätere Abschluss kann die bisherige Zahl
gezogener Karten nochmals melden. Bleibt diese Zahl unverändert, entsteht
daraus keine weitere Sperre. So lässt sich eine öffentliche Korp-Verteilung
vor der zweiten Apotheke zurücknehmen. Marker, Ziehkind und Würfelergebnis
bleiben dabei erhalten.

Bei einer unterbrochenen Erstschadenziehung speichert die Engine mit
`returnTo`, ob die Ziehung eigenständig ist oder zu welchem Aufrufer sie
zurückkehrt. Fehlt bei der [Bindungsprüfung](../engine/execution-stack.md#ablauf-im-spiel)
dieser Aufrufer, ist der importierte Zustand ungültig. Eine Antwort kann
die beschädigte Ziehung nicht abschließen. StateHash und Journal bleiben
für die Prüfung des vollständigen Spielverlaufs erforderlich.

Bei Verkaufsprävention, offenem Abgang, Erstschaden, PDCA-Ersatz oder Run-End-Ertrag
vergleicht SQLite den dekodierten Stand mit Version und Hash des
letzten Journaleintrags. Die Verbindung nutzt den Hash der gespeicherten
öffentlichen Ereigniszeile intern. Beim vollständigen Laden gilt die
Prüfung auch für die entsprechenden Undo-Stände mit ihrem damaligen
Journal und Snapshot-Hash. Aktions- und Verbindungszugriffe lesen diese
Snapshots nicht. Eine Abweichung führt zu `stored_match_invalid`.

Für die erste Antwort und den Import enthält das private Engine-Ereignis
bei unterbrochenen Abgängen zusätzlich `departureProgress`. Es hält
Instanzen, Definitionen und nächste Paketindizes in Ausführungsreihenfolge
sowie Verkaufsquelle und tatsächlich getrashte Ziele getrennt von den
veränderlichen Listen fest. Während der Verkaufsprävention bindet es auch
Ereignis, Wahl, Ziele, Quelle und Satz pro Karte. Bei gemischten Abgängen
bindet es die ausstehenden Zahlungen und die angebotene Reihenfolge.
Das letzte offene Schadensfenster löst die SQLite-Prüfung auch aus,
wenn die Zahlungsliste in der gespeicherten Kopie fehlt.
Die Prüfung kostet nur einen Vergleich mit
dem letzten Eintrag und bei offenen Abgängen Arbeit für die betroffenen
Karten. Kein Spieler erhält die Referenz. Die Nachweise setzen ein
unverändertes Journal voraus. Ein gemeinsam umgeschriebener vollständiger
Verlauf ist durch diesen Vergleich allein nicht nachweisbar.

Der [SQLite-Vergleich](../../../tests/project-lion/stack-persistence.test.ts)
öffnet laufende Partien nach Unterbrechungen erneut. Er vergleicht die
Zustandshashes, Zufallsbelege, Ereignisse und Sichten beider Seiten
innerhalb desselben Engine-Stands. Es gibt keine Konvertierung für ältere
Fortsetzungsfelder.

Bei ausstehender Prävention schlechter Publicity sichert `publicityProgress`
im privaten Engine-Ereignis die geordneten Aufträge mit Ausgangsmenge,
Restbetrag, öffentlicher Quelle und gebundener Antwort. Wartet eine
bezahlte Vorbereitung auf die Gutschrift, umfasst der Beleg auch
`pendingRunnerOnPlay` mit Quelle, Ausgangsaktion und nächstem Effekt. Nach jeder
Teilprävention gilt der tatsächlich verminderte Rest. SQLite erkennt den
Halt am Auftrag oder an der offenen Präventionswahl. Ein gleicher Endhash
belegt die Quelle eines abgeschlossenen Effekts nicht. Bei der Abnahme
werden Quelle und Betrag daher auch mit dem Replay verglichen.

## Nachweis

Die Storage-/Service-Regressionen in `apps/server/src/multiplayer.test.ts`
prüfen die tatsächlich aus SQLite gelesenen Engine-Indizes, eine abweichende
Fortsetzung nach Undo, Delta-Konflikte und den Replay-StateHash nach Wiederöffnung.
Der frühere DAP-Paketprozess ist keine zusätzliche aktuelle Steuerungsquelle.

## Laufzeit einer menschlichen Aktion

Die Spieleruhr benötigt Entscheidungsseite und Aktions-IDs für denselben
Zeitabschnitt. Der Server leitet beides aus den einmal ermittelten Angeboten
beider Seiten ab. Das gilt auch für die Zeitmessung ohne Zeitlimit. Nach
einem Zustandswechsel ermittelt er die Angebote der neuen Stellung.

`current-side-offers.ts` hält diese Angebote je `GameState`-Objekt. Spieleruhr,
KI-Anzeige und KI-Schritt lesen dieselbe Ermittlung. Das setzt voraus, dass
der Server einen angenommenen Zustand ersetzt und nie an Ort und Stelle
ändert. Leser verändern die Angebote nicht und kopieren sie vor der
Weitergabe. `applyAction`, die KI-Eingabe und die Spielersichten ermitteln
ihre Angebote weiterhin selbst.

Für den Vergleich mit `bec267774` am 7. Dezember 2026 wurden fünf
gespeicherte Brettstellungen mit zwei menschlichen Testsitzungen in eigenen
SQLite-Dateien eingerichtet. Die Messung beginnt bei `submit_action` und
endet nach der Serialisierung der Aktionsquittung und beider
`state_update`-Nachrichten. Sie umfasst Authentifizierung, Angebotsbindung,
Engine, Spieleruhr, Snapshot und SQLite-Commit. Pro Stellung wurden nach
einem Aufwärmdurchlauf sieben Wiederholungen mit fester Serverzeit gemessen.

| Aktion                            | Stellung | Median vorher | Median nachher |
| --------------------------------- | -------: | ------------: | -------------: |
| Corp nimmt einen Credit           |   SV 348 |       35,7 ms |        22,8 ms |
| Corp nimmt einen Credit           |   SV 100 |       31,0 ms |        20,6 ms |
| Runner nimmt einen Credit         |   SV 281 |       14,7 ms |        12,4 ms |
| Corp rezzt ICE während eines Runs |   SV 323 |       13,0 ms |        12,6 ms |
| Runner greift auf eine Karte zu   |   SV 344 |       11,8 ms |        10,8 ms |

Beim Corp-Klick an SV 348 sank der Zeitanteil der Spieleruhr von 15,8 auf
6,6 ms und der Aufbau beider Spielersichten von 7,2 auf 4,7 ms. SQLite
brauchte im neuen Stand 2,5 ms zum Laden und 2,9 ms zum Speichern. Beim
Rezzen und Zugriff lagen bereits die Ausgangswerte für die Spieleruhr unter
1 ms. Die serialisierten Nachrichten und der vollständig wieder geladene
Datensatz einschließlich Quittung, Snapshot und Ereignisverlauf waren für
alle fünf Aktionen vor und nach der Änderung identisch.

## Zehn parallele Partien Mensch gegen Mensch

Messung vom 7. Dezember 2026 auf Windows mit einem Intel Core i5-14500,
Node 24.22.3 und Stand `d197031d3`. Ein separater Clientprozess hielt 20
WebSockets zu einer lokalen Serverinstanz mit einer gemeinsamen SQLite-Datei
offen. Je zwei Clients spielten eine Partie ohne Zeitlimit. Gemessen wurde
vom Absenden einer angebotenen Aktion bis zum Empfang und Einlesen der
Quittung und der neuen Spielersicht auf beiden Seiten. Internetlaufzeit und
Browser-Rendering liegen außerhalb dieser Messstrecke.

Für den direkten Vergleich wurden dieselben zehn Stellungen verwendet. Neun
stammten aus gespeicherten Spielen (Zustandsversion 87 bis 350), eine aus
einer frisch erzeugten Eröffnung. Enthalten waren Credit, Installation,
ICE-Rezzen, Kartenzugriff, Pflichtziehen, Entwicklung, Runstart und Zugende.
Nach einem Aufwärmdurchlauf folgten pro Muster acht Gruppen mit wechselnder
Sendereihenfolge. Die 95-%-Werte beziehen sich jeweils auf 80 Aktionen.

| Eintreffen der zehn Aktionen         |  Median | 95 % innerhalb von | Langsamste Aktion |
| ------------------------------------ | ------: | -----------------: | ----------------: |
| Nächste Aktion nach beiden Antworten | 13,1 ms |            23,8 ms |           26,6 ms |
| Eine Aktion alle 500 ms              | 14,4 ms |            26,2 ms |           36,4 ms |
| Eine Aktion alle 50 ms               | 13,2 ms |            27,0 ms |           35,5 ms |
| Alle zehn gleichzeitig               | 82,0 ms |           149,6 ms |          161,9 ms |

In einem zweiten Lauf spielten die zehn Partien jeweils 20 Aktionen ohne
Zurücksetzen weiter. Alle 250 ms war reihum eine Partie am Zug. Insgesamt
liefen 200 Aktionen aus 19 Aktionstypen, darunter 17 Auswahlauflösungen.
Der Median lag bei 18,1 ms, 95 % waren innerhalb von 39,6 ms bestätigt,
die langsamste Aktion nach 53,1 ms. Beim Absenden war die vorherige Aktion
jedes Mal bereits auf beiden Clients angekommen. In den beiden Läufen
stimmten alle 520 gemessenen Quittungen mit dem unabhängig über die Engine
ermittelten Zustandshash überein. Die Quittungen und die jeweiligen
Endstände wurden auch in SQLite geprüft.

Die letzte Antwort einer gleichzeitigen Zehnergruppe kam im Median nach
149,9 ms, spätestens nach 162,2 ms. `withMatchLock` sperrt pro Partie.
Engine, Spieleruhren, beide Projektionen, WebSocket-Serialisierung und der
synchrone SQLite-Pfad der Partien teilen sich jedoch einen Node-Hauptthread.
Ein HTTP-Aufruf von `/health`, fünf Millisekunden nach Beginn einer
Zehnergruppe angesetzt, brauchte im Median 138,4 ms. Bei verbundenen,
ruhenden Partien waren es 1,1 ms. Das zeigt, wie ein Aktionsstoß auch andere
Anfragen verzögert.

Beim gleichzeitigen Eintreffen entfielen je Aktion im Mittel 2,5 ms auf
das Laden samt Hydration, 2,8 ms auf den Delta-Speicherpfad samt Transaktion,
2,4 ms auf die Spieleruhr, 2,7 ms auf den Aufbau beider Spielersichten und
1,0 ms auf deren Angebotsumwandlung, Serialisierung und Übergabe an die
Sockets. Die verbleibende Zeit umfasst unter anderem die Engine-Aktion.

In einem separaten A/B-Versuch wechselte eine Testinstanz zwischen dem
bestehenden SQLite-Pfad und der Wiederverwendung vorbereiteter
SQL-Anweisungen auf der Match-Verbindung. Nach zwei Aufwärmpaaren wurden
16 Paare aus je zwei gleichzeitigen Zehnergruppen mit wechselnder
Variantenreihenfolge gemessen.
Die Variante verwendete 21 Anweisungen wieder. Für die letzte Antwort sank
der Median von 135,9 auf 131,1 ms. Im direkten Paarvergleich betrug der
mediane Vorteil 3,2 ms pro Zehnergruppe, in 12 von 16 Paaren war die
Variante schneller. Alle 320 Testaktionen lieferten die erwarteten
Quittungen und gespeicherten Zustände. Für diesen Lastfall hat eine solche
Änderung entsprechend geringe Priorität.

Die Quittung und beide Aktualisierungen umfassten im Mittel zusammen
149 kB JSON pro Aktion. In den 20 Spielersichten eines Vergleichsdurchlaufs
waren 1.424 von 1.444 Chronikereignissen bytegleich mit einem Ereignis der
jeweiligen vorherigen Spielersicht. Diese Wiederholungen belegten
1.024.617 von 1.490.607 Bytes, also 68,7 % der Zustandsnachrichten.

## Inkrementelle Chronik im Lastvergleich

Am 7. Dezember 2026 wurden der Server- und Clienttransport aus `2cf17611b`
und die [inkrementelle Übertragung](../live-match/README.md#spielupdates-und-aktionsbindung)
paarweise auf demselben Rechner verglichen. Jede Variante lief mit eigener
SQLite-Datei und 20 WebSockets. Die zehn Stellungen und ihre Aktionen waren
in beiden Varianten identisch. Nach zwei Aufwärmpaaren folgten je Lastmuster
zehn Zehnergruppen pro Variante, mit wechselnder Reihenfolge. Die Messung
endete nach der Quittung und nach der Verarbeitung beider Spielersichten im
regulären Clienttransport auf dem lokalen Rechner.

| Last über zehn Partien     | Kennzahl                                                     |   Volle Chronik | Inkrementelle Chronik |
| -------------------------- | ------------------------------------------------------------ | --------------: | --------------------: |
| Beide Lastmuster           | Mittlere JSON-Nutzlast pro Aktion, beide Seiten und Quittung |        149,3 kB |               46,9 kB |
| Eine Aktion alle 250 ms    | Median / 95 % der Aktionen                                   |  20,1 / 35,1 ms |        20,2 / 34,4 ms |
| Zehn Aktionen gleichzeitig | Median / 95 % der Aktionen                                   | 79,1 / 143,3 ms |       77,5 / 139,9 ms |
| Zehn Aktionen gleichzeitig | Letzte Antwort, langsamste der zehn Gruppen                  |        166,5 ms |              149,0 ms |

Die Übertragung sparte im Mittel **68,6 %** der Nutzlast. Bei versetzten
Zügen lag die typische lokale Antwortzeit weiterhin bei rund 20 ms.
Für jede der 200 Aktionspaarungen wurden die vollständigen rekonstruierten
Sichten von Runner und Corp sowie die Quittungen mit der Vollübertragung
verglichen. Sie waren inhaltsgleich. Die 400 gespeicherten Quittungen und
Zustände entsprachen dem erwarteten Engine-Hash. Netzlaufzeit außerhalb des
Rechners und Browser-Rendering sind separate Anteile.
