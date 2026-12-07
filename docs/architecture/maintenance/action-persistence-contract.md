# Aktionspersistenz in SQLite

Stand: 2026-12-07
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
zu 80 Ereignissen samt jeweils neuestem KI-Trace. Der Verbindungsload lädt keine
Engine-Ereignisse, Receipts, Undo-Historie oder Spielstandssnapshots. Reconnect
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

Die öffentliche Partienliste liest Match-Metadaten und die Zustandsversion
sowie die Gewinnerseite als schmale SQLite-Projektion. Sie dekodiert keinen
Spielzustand für die Listenanzeige. Fehlt bei einer abgeschlossenen Partie
der Ergebnissnapshot, lädt und ergänzt der Service ihn unter der Match-Sperre.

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
- Öffentliche Replay-Zufallsnachweise enthalten Domäne, Zähler, numerischen
  Zweckcode und den Hash des Zufallswerts. Die Argumente bleiben im
  autoritativen Zustand und in den privilegierten Maintenance-Diagnosen.
- Öffentliche Tails bleiben side-sicher. Delta-Metadaten, Logs und Fehler
  dürfen keine zusätzlichen verdeckten Kartendaten enthalten.
- Reopen bewahrt Replay, StateHash und Idempotenz. Tests verwenden isolierte
  Datenbanken, niemals die aktive Runtime-Datenbank.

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

Für den Vergleich mit `bec267774` am 7. Dezember 2026 wurden fünf
gespeicherte Brettstellungen mit zwei menschlichen Testsitzungen in eigenen
SQLite-Dateien eingerichtet. Die Messung beginnt bei `submit_action` und
endet nach der Serialisierung der Aktionsquittung und beider
`state_update`-Nachrichten. Sie umfasst Authentifizierung, Angebotsbindung,
Engine, Spieleruhr, Snapshot und SQLite-Commit. Pro Stellung wurden nach
einem Aufwärmdurchlauf sieben Wiederholungen mit fester Serverzeit gemessen.

| Aktion | Stellung | Median vorher | Median nachher |
|---|---:|---:|---:|
| Corp nimmt einen Credit | SV 348 | 35,7 ms | 22,8 ms |
| Corp nimmt einen Credit | SV 100 | 31,0 ms | 20,6 ms |
| Runner nimmt einen Credit | SV 281 | 14,7 ms | 12,4 ms |
| Corp rezzt ICE während eines Runs | SV 323 | 13,0 ms | 12,6 ms |
| Runner greift auf eine Karte zu | SV 344 | 11,8 ms | 10,8 ms |

Beim Corp-Klick an SV 348 sank der Zeitanteil der Spieleruhr von 15,8 auf
6,6 ms und der Aufbau beider Spielersichten von 7,2 auf 4,7 ms. SQLite
brauchte im neuen Stand 2,5 ms zum Laden und 2,9 ms zum Speichern. Beim
Rezzen und Zugriff lagen bereits die Ausgangswerte für die Spieleruhr unter
1 ms. Die serialisierten Nachrichten und der vollständig wieder geladene
Datensatz einschließlich Quittung, Snapshot und Ereignisverlauf waren für
alle fünf Aktionen vor und nach der Änderung identisch.
