# Live-Match-Systeme

Die [Deckmodi](../deck-modes/README.md) bestimmen, wie die Decks für
eine Begegnung entstehen. Hier sind Deckbindung, Spielzeit, Verbindung,
Speicherung und Wiederaufnahme sowie die Darstellung während der Partie
beschrieben.

## Enthaltene Artefakte

- [Spielerverwaltung](spielerverwaltung.md) führt durch Anmeldung, Platzvergabe, Unterbrechung, Speicherung und Rückkehr.
- [Serverübersicht](server-overview.md) beschreibt Präsenz, öffentliche Listen und Zuschauerzugang.
- [Gemeinsame Speicherung von Constructed und Sealed](encounter-storage.md) erklärt Speicherplätze, Fristen und die Wiederaufnahme von Partien und Serien.
- `audio-cue-sound-matrix-2026-05-17.md`
- `player-clock-grace-period-contract-2026-05-19.md`
- `timer-server-sync-contract-2026-05-17.md`
- `visible-match-timer-system-concept-2026-05-17.md`

## Spielbuchexport

`MultiplayerService.exportGamebook` prüft den Abschluss der Partie und den
Zugriff auf private Matches. Anschließend übergibt der Service Spielzustand,
Snapshots, öffentliche Spielernamen und Ergebnis an `gamebook-export.ts`.
Dieses Modul rendert das vollständige Spielbuch in der gewählten Sprache.

## Zufall und Deckbindung bei zwei menschlichen Spielern

Für jede neue Partie erzeugt der Server über `node:crypto.randomBytes(32)`
einen eigenen Seed. Das gilt auch bei privaten Lobbys, Testaufstellungen,
Revanchen und jedem Folgespiel beider Serienformate. Erneute Anfragen für ein
bereits angelegtes Folgespiel und Wiederaufnahmen behalten dessen Zustand.
Nur beim Erstellen einer Partie mit KI darf der Client einen Seed angeben.
Bei unzulässigen Seed-Feldern antworten HTTP und Spiel-WebSocket mit
`bad_request` und der Diagnose `match_seed_forbidden`.

Die Zufallsauswahl eines Standarddecks erfolgt auf dem Server mit
`randomInt` unter den für Seite, Kartenpool und Regelformat zulässigen Decks.
Die Auswahl ist unabhängig vom Seed und von der Seitenauslosung. Die normale
Lobby bindet je ein Deckpaar beim Erstellen und beim Beitritt. Bei zufälligen
Seiten bleiben die Sitzungen bis zum Countdown-Ende vorläufig. Der Server lost
nach der Bereitschaft beider Teilnehmer einmal mit `randomInt(2)` aus, ordnet
Sitzungen, Tokens, Decks und Serienplätze zu und lässt die Engine austeilen.
Beim Tausch erhalten die bisherigen Verbindungen nur `random_side_assigned`
und authentifizieren sich für die endgültige Seite neu. Eine unterbrochene
Sitzung kann mit ihrer bisherigen Seitenangabe und den zugehörigen Tokens
wieder aufgenommen werden. Bei festen Seiten und bereits gebundenen Decks
darf die Engine vor dem Beitritt initialisieren. Der Ersteller erhält bis
zum Beitritt ausschließlich die Lobbyansicht.

Seed, Verfahrenskennung und vollständige Zufallsnachweise bleiben im privaten
Spielstand. Auch nach Spielende enthalten die Spieler- und Replayansichten
keinen Seed. Für die Reproduktion gilt der
[Engine-Vertrag](../engine/README.md#zufallsnachweise).

## Spielupdates und Aktionsbindung

Die Spieloberfläche erhält bei jedem Update den vollständigen, für ihre
Seite gefilterten `ApiSidePayload`. Spielbrett, LegalActions, angebotene
Choice, Spieleruhr, Undo und Ergebnis kommen jeweils aus dem aktuellen
Serverzustand. Die PlayerView enthält die letzten bis zu 80 sichtbaren
Chronikereignisse. Verbindungsstatus kann auch eigenständig übermittelt werden.

Beim Beitritt, bei Wiederverbindung und bei Undo sendet der WebSocket-Server
die vollständige Sicht als `state_update`. Für einen unmittelbar folgenden
menschlichen Zug oder KI-Einzelschritt kann er `state_update_delta` senden.
Das neue Ereignis stammt aus der bereits für diese Seite gefilterten
PlayerView. Zu jeder Verbindung merkt sich der Server Partie und Seite,
MatchVersion, StateVersion, Länge des Ausschnitts sowie ID und Zustandshash
des letzten Ereignisses. Die kompakte Nachricht setzt eine fortlaufende
MatchVersion, StateVersion und Ereignis-ID sowie einen passenden Vorgänger
voraus. Bei einem Sprung, etwa durch mehrere KI-Aktionen, sendet der Server
wieder die vollständige Sicht.

Der Webclient prüft die Bindung an seine Sitzung und seine letzte
Spielersicht, hängt das neue Ereignis an und begrenzt die Chronik auf
80 Einträge. Fehlt die passende Basis, fordert er über dieselbe authentifizierte
Verbindung mit `request_state_update` eine vollständige Sicht an. Bis diese
mindestens die zuletzt beobachtete MatchVersion erreicht, bleiben neue
Eingaben gesperrt. Verspätete Updates können einen neueren Stand nicht
überschreiben. Der [Lastvergleich mit zehn Partien](../maintenance/action-persistence-contract.md#inkrementelle-chronik-im-lastvergleich)
führt die gemessene Datenmenge und Antwortzeit.

Im Browser führt `features/match-session/match-session-state.ts` die aktuelle
Sitzung und ihre sichtbare Lobby- oder Spielersicht gemeinsam. Bootstrap,
Wiederherstellung, Lifecycle-Antworten und WebSocket-Updates verwenden
dieselbe Annahme für Sitzung, Spielseite und fortlaufende MatchVersion.
Eine alte HTTP-Antwort kann daher keinen neueren Live-Stand zurücksetzen.
Umgekehrt aktualisiert eine akzeptierte HTTP-Sicht auch die Versions- und
Chronikbasis des aktiven Transports. Sitzungsrevisionen binden Anfragen und
Verbindungscallbacks an den Kontext ihres Starts, auch wenn zwischenzeitlich
dieselbe Partie mit erneuerten Zugangsdaten geöffnet wurde.

Aktionsanfragen tragen StateVersion und MatchVersion aus demselben
Update. Undo-Anfragen binden die Ziel-Ereignis-ID an die MatchVersion.
Der Server prüft diese Versionen unter dem Match-Lock. Nach einer
Zurücknahme kann die StateVersion erneut vorkommen. Die fortlaufende
MatchVersion bindet neue Anfragen an den aktuellen Verlauf.

Die Anzeige kann Brett, Karten und Chronik aus einer Sicht ohne
Aktionsangebot darstellen. Für menschliche Eingaben vergleicht
[`bindHumanAction`](../../../apps/web/features/match-session/human-action.ts)
die bei der Anzeige gebundene Sitzung und Spielersicht mit dem aktuellen
Stand. Auch ein später bestätigter Dialog muss noch zu dieser Sitzung,
MatchVersion und Aktion gehören. Ein reines Verbindungsupdate des Gegners
ersetzt das Spielangebot nicht. Auch lokale Entwürfe für Abwurf, Feldwahl,
Zahlung und ICE-Reparatur sind an Sitzung und Spielverlauf gebunden.
Die sichtbare Frage allein schaltet keine Markierungen frei. Dafür muss
die passende Antwortaktion vorliegen.

Der Transport erhält nur die nummerierte
Auswahl und die beiden Versionen mit Partie, Seite und Idempotenzkennung.
Der Matchdienst prüft die Sitzung. Die Engine bindet die Nummern an die
aktuellen Aktionen der Seite und entscheidet über die Legalität.

Pro Spieler-WebSocket kann höchstens eine Aktions- oder Auswahlanfrage offen sein.
Bis zu ihrer passenden Erfolgsquittung und dem dazugehörigen oder einem
neueren Spielupdate sind die Eingaben gesperrt. Eine passende Ablehnung
oder ein Verbindungswechsel gibt die Sperre frei. Ein eigenständiger
WebSocket-Fehler zur Aktion trägt den Idempotenzschlüssel der Anfrage und
geht an deren Verbindung.

Die UI erzeugt je Auftrag einen frischen Idempotenzschlüssel. Dessen erste
Annahme setzt unter dem Match-Lock die Übereinstimmung der eingereichten
MatchVersion voraus und erhöht diese anschließend. Nach einer passenden
positiven Quittung genügt deshalb eine angenommene Spielersicht mit höherer
MatchVersion als im Auftrag für die Freigabe. Eine zusätzliche Untergrenze
für die Engine-StateVersion wäre falsch: Ein zwischenzeitliches Undo kann
sie wieder senken. Auch eine über HTTP erhaltene aktuelle Sicht erfüllt
diesen Nachweis. Bestätigungscallbacks bleiben an die absendende Verbindung
und deren Sitzungsrevision gebunden.

Standardmäßig bleibt WebSocket-Kompression aus. Betreiber können sie für
das Profil `private_internet` mit `NETGRID_WS_VIEW_COMPRESSION=1` erproben;
der Serverprozess muss dafür neu gestartet werden. Ein Client ohne
`permessage-deflate` erhält weiterhin unkomprimierte Daten. Nur bereits
seitengefilterte Spielansichten und deren Deltas ab 1 KiB werden ausgehend
komprimiert. Lobby, Chat und Quittungen bleiben unkomprimiert. Das
Kompressionswörterbuch wird nicht zwischen Nachrichten weiterverwendet.
Die Bibliothek kann bei aktivierter Erweiterung auch eingehende komprimierte
Frames annehmen. Die bestehenden Prüfungen für Nachrichten und Aktionen
gelten unabhängig davon. Bei Problemen die Variable entfernen und neu
starten. Kein automatischer Rollout.

## Verbindung in Lobby und Partie

Bei jedem `lobby_update` ermittelt der Server den Verbindungsstatus beider
Plätze aus den aktuell offenen WebSockets. Die SQLite-Sitzungsdaten bilden
diese kurzlebige Information nicht zuverlässig ab. Das gilt auch für Updates
nach Chatnachrichten und Änderungen der Bereitschaft. Die Zuordnung läuft
über die interne Seitenzuweisung, auch vor der öffentlichen Seitenauslosung.

Verliert der Gastgeber einer Mensch-gegen-Mensch-Lobby vor dem Start seine
WebSocket-Verbindung, speichert der Server die Rückkehrfrist von fünf Minuten
als `hostReturnDeadline`. Er setzt die Bereitschaft des Gastgebers zurück und
stoppt einen laufenden Countdown. Bis zur erneuten Verbindung fehlen offene
Lobbys in beiden Spielelisten. Beitritte einschließlich PIN und privater
Einladungen pausieren. Die Kontobindung unter „Meine Spiele“ bleibt erhalten.
Erst die erfolgreiche WebSocket-Anmeldung des Gastgebers hebt die Pause auf.
Ein ersetztes Fenster, der Mitspieler und Chatnachrichten ändern die Frist nicht.

Bei Fristablauf prüft der Server den Lobbyzustand unter der Match-Sperre,
beendet die Lobby mit `cancelled` und Grund `host_timeout`, widerruft ihre
Zugänge und benachrichtigt den wartenden Spieler. Ein Neustart übernimmt
bereits gespeicherte Fristen. Die Lobbyfrist gilt nur bis zum Spielstart.

Nach einem Transportabbruch öffnet der nächste Klick im sichtbaren Fenster
oder die Rückkehr des Netzwerks den WebSocket der aktuellen Sitzung neu.
Der Client wartet auf die Bestätigung und die aktuelle Sicht. Er wiederholt
keine Spielaktion. Bei einer Übernahme durch ein anderes Fenster
(`reconnected_elsewhere` oder Schließcode 4000), einer abgewiesenen Anmeldung
oder einem absichtlichen Schließen entfällt dieser automatische Versuch.
„Wieder verbinden“ verwendet in der Lobby und im Spiel die manuelle
Sitzungswiederherstellung.

Im Lobby- und Partiechat bestimmt der Server beim Senden den Anzeigenamen
und die Identitätsart des Absenders. Die Oberfläche kennzeichnet Gäste
in der gewählten Sprache mit „(Gast)“ und unterscheidet eigene und fremde
Namen farblich. Eine spätere Platzbelegung ändert ältere Nachrichten nicht.

## Zuschauen bei öffentlichen Partien

`GET /api/public/matches/<matchId>/spectator` liefert die laufende öffentliche
Partie als `ApiSpectatorResponse`. Im Internetprofil brauchen Zuschauer wie für
die Spieleliste ein Konto mit belegtem Spielerplatz.

Spielt mindestens ein Mensch mit, zeigt die Sicht nur, was beide Spieler sehen.
`buildSpectatorPlayerViews` bildet dafür die Schnittmenge beider PlayerViews.
Ein Feld, das nur eine Seite erhält oder das sich unterscheidet, entfällt.
Neue private Felder bleiben dadurch ohne weitere Anpassung geheim. Verdeckte
Karten tragen nur ihre Position, nie ihre tatsächliche Karten-ID.
`spectatorEvent` wendet die Schwärzung beider Seiten an und entfernt nicht
öffentliche Teilwirkungen sowie die KI-Entscheidungsdaten. Eine Verzögerung ist
nicht nötig, weil die Sicht keinem Spieler etwas Neues verrät. Bei KI gegen KI
zeigt die Sicht je Seite deren offene Hand, wie im Replay.

Der Webclient fragt alle 1,5 Sekunden mit der zuletzt erhaltenen `version` nach
und erhält ohne Änderung nur `unchanged`. Mit `after` nennt er die Revision
der Chronik sowie ID und eigene Revision seines letzten Ereignisses
(`spectatorEventCursor`). Bei Übereinstimmung erhält er nur die folgenden
Ereignisse (`onlyNewEvents`), sonst den ganzen Ausschnitt. Jede bestätigte
Rücknahme erhöht die gespeicherte `historyRevision`, weil eine andere Folge
von Aktionen dieselbe Ereignisnummer und denselben Spielstand erreichen kann.
In einem verborgenen Tab ruht die
Abfrage. Der Server baut die Antwort je Revision einer Partie einmal für alle
Zuschauer und lädt dafür keine früheren Spielstände. Nach dem Ende liefert er
`ended`; die Ansicht behält die letzte Stellung und verweist auf das Replay.

## Spielunterbrechung und Wiederaufnahme

Die [Spielerverwaltung](spielerverwaltung.md) beschreibt die sichtbaren
Abläufe und Fristen. Die Engine bleibt während der Unterbrechung im Zustand
`active`. Der Server speichert [Grund und Termine](../../../apps/server/src/match-interruption.ts)
in `matchInterruption` als absolute UTC-Werte und liefert `serverTime` mit.

- `offline` beginnt beim Verlust der letzten gültigen Spielverbindung
  einer erforderlichen Seite. Nur ein authentifizierter Spiel-WebSocket
  zählt. Ein Socketwechsel mit weiter bestehender Verbindung löst keine
  Frist aus. Ping/Pong erkennt stumme Abbrüche. Bei Mensch gegen KI
  enthält die private Sicht auch `humanAiInterruption` mit `offlineSince`
  und `resumeDeadline`.
- `inactivity` setzt eine ausstehende Entscheidung voraus. Nur die durch
  die aktuellen LegalActions bestimmte Seite erhält `matchInactivityWarning`.
- `agreed_pause` erfordert bei zwei Menschen die Annahme der aktuellen
  `matchPauseRequest` durch die Gegenseite mit Anfrage-ID und Matchversion.
  Gegen den Computer genügt die Bestätigung der menschlichen Seite.
  Erst dann setzt der Server `clockFrozen`.

Beim Ausblenden prüft der Server die [Speicherbelegung](encounter-storage.md).
Die persönliche Liste liefert Belegung und Grenzen versioniert. Solange
kein Platz frei ist, bleibt `active_hold` wirksam. Bei erfolgreicher
Reservierung wechselt der Stand zu `saved`. Der ursprüngliche Beginn
bleibt für die Frist maßgeblich. Fällige Übergänge invalidieren die
[öffentliche Sicht](server-overview.md#unterbrochene-partien) auch ohne
Client. Cache-Abfragen warten auf den fälligen Übergang. Der Neustart
übernimmt vorhandene Termine aus SQLite. Fehlt der Ausfallzeitpunkt,
beginnt die erste belegbare Frist bei der Wiederherstellung. Das Alter
der Partie allein löst keinen Abbruch aus.

### Abbruch und Fristablauf

`POST /api/matches/:id/abort` prüft Sitzung, Seite, `knownMatchVersion`
und Abbruchrecht unter der Match-Sperre. Maßgeblich sind die tatsächlich
angenommenen Aktionen beider Seiten und bei fehlendem Gegenüber dessen
eigener Ausfallzeitpunkt. Mit dem Abbruchrecht entfällt auch in der
kompakten Ansicht `canAbortWithoutRating`. Ein bereits eingetretenes
Zeitende oder eine abgelaufene Frist hat Vorrang vor späteren Anfragen.

Ein wertungsfreies Ende setzt `cancelled` mit `match_aborted` oder
`match_offline_timeout`. Es erscheint als `entryType: unrated` in der
persönlichen Historie. Es gibt keine zusätzliche Engine-Aktion, keinen
Ergebnis-Snapshot und keinen Beitrag zur Konto- oder Deckwertung.
Die bisherige Historie und ihr StateHash bleiben unverändert.

### Gemeinsame Wiederaufnahme

`POST /api/account/matches/:id/resume` bindet Matchversion und `readyId`
des gewählten Konto-WebSockets an dieselbe HTTP-Sitzung. Der Server prüft
bei zwei Menschen beide Konten, eine eindeutige aktuelle Verbindung je
Konto, Ping/Pong und die bestätigte Anwendungs-Nonce. Bei einer vereinbarten
Pause signalisiert HTTP 202 mit `awaitingPeer` die noch fehlende Zustimmung.
[confirmEncounter](../../../apps/server/src/http-server.ts) öffnet mit der
ersten Zustimmung ein Fenster von 60 Sekunden. Beide Bestätigungen gelten
nur für die aktuelle Version und die bestätigten Verbindungen. Nach einem
gemeinsamen Versuch müssen beide einer erneuten Anfrage wieder zustimmen.

Unter der Match-Sperre speichert der Server die befristete Übergabe
`matchResumePending` und erneuert beide Spielsitzungen zusammen. Erst beide
gültigen Spiel-WebSockets schließen die Übergabe ab. Alte Links, doppelte
Anfragen oder der Ablauf der Übergabe dürfen weder eine einzelne Seite
aktivieren noch die ursprüngliche Rückkehrfrist verlängern. Bis zum Erfolg
bleiben die bisherige Unterbrechung und ihre Uhrregel wirksam.

## Privater Chat während einer Partie

Bei einer aktiven Partie mit zwei menschlichen Spielern setzt der Server
`matchChatAvailable` an der Spielersicht. Lobby, KI, Zuschauer und Replay
erhalten keinen Ingame-Chat. Die Chattexte gehören ausschließlich zum
Nachrichtentyp `match_chat` des bestehenden Spieler-WebSockets.

Nach bestätigtem Beitritt oder Wiederverbindung fragt der Client mit
`sync_match_chat` den Verlauf und den eigenen Lesestand ab.
`send_match_chat` trägt die Partie-ID, eine vom Client erzeugte Nachrichten-ID
und bis zu 500 Zeichen Text. `read_match_chat` bestätigt die zuletzt gelesene
Nummer für die empfangende Spielseite. Der Server prüft die Partie-ID gegen
die Verbindung und die Sitzung gegen die aktuelle Partie. Er bestimmt
Absender, Anzeigenamen, laufende Nummer und Uhrzeit. Vor der Weitergabe
prüft er auch die Sitzung der Gegenseite und die noch aktuelle Verbindung.
Antworten sind an Partie und Empfängerseite gebunden. Ein Fehler im Chat
ändert keine ausstehende Spielaktion. Die Begrenzung auf 40 Chatanfragen
je Verbindung und zehn Sekunden gilt nur für den Chat.

Im Verlauf kennzeichnet `kind` Spielertexte als `player` und serverseitige
Meldungen als `system`. Der Server gibt für Systemmeldungen nur den Ereignistyp
und gegebenenfalls den öffentlichen Anzeigenamen mit. Anfragen zur
Zurücknahme sowie Zustimmung und Ablehnung erreichen beide Seiten.
Scheitert die Zurücknahme, bekommt allein die handelnde Seite die Meldung.
Grund, Ziel und Spielinformationen stehen in keiner Chatmeldung des Systems.

Für den Verbindungsstatus am Namen zählt der aktuelle Spieler-WebSocket.
Ein Abbruch erscheint nach fünf Sekunden im Chat. Kehrt die Seite früher
zurück, entfallen beide Meldungen. „Partie verlassen“ schließt die Verbindung
mit `MATCH_LEAVE_CLOSE_CODE` und erscheint sofort im Chat. Die Partie bleibt
aktiv. Erst der nächste bestätigte Beitritt meldet die Rückkehr.

`apps/server/src/match-chat.ts` hält je Partie und Empfängerseite die letzten
100 Einträge und den Lesestand im Speicher der Serverinstanz. Jede Seite
hat eine eigene lückenlose Nummerierung, damit private Meldungen auch über
die Nummern verborgen bleiben. Ein erneuter Versand mit
derselben Kennung, Seite und demselben Text bestätigt im vorhandenen Verlauf
die ursprüngliche Nachricht. Ein Endstand verwirft den Raum. Nach 24 Stunden
ohne Chataktivität verfällt der Verlauf beim nächsten Zugriff. Ein Neustart
des Servers leert alle Räume. Spielstand, MatchVersion, Chronik, Undo,
Replay, Spielbuch und StateHash bleiben unabhängig vom Chat.

## Anordnung von Hand und Runner-Rig

`set_card_order` ist eine Darstellungsnachricht der beigetretenen Verbindung.
Der Server prüft unter der Sperre der Partie die aktuelle Sitzung, den
menschlichen Besitzer, die Revision der Reihe und die vollständige Menge
der Karteninstanzen. Für die eigene Hand ist jede Seite zuständig, für
Programme, Hardware und Ressourcen ausschließlich der Runner. Ein Host
belegt mit seinen angehängten Karten einen Platz. Der aktive Zug und
offene Entscheidungen haben keinen Einfluss auf das Sortieren.

Nur der Besitzer erhält `card_order_update` für seine Hand. Eine Änderung
am Rig erhalten beide Seiten. Auch beim Beitritt und bei der Wiederaufnahme
enthält `ApiSidePayload.cardOrders` nur die für diese Seite bestimmten
Reihen. Jede Reihe hat eine eigene Revision und überträgt ausschließlich
Positionen in der jeweiligen ungeänderten Reihe der Spielersicht. Dadurch
bleiben auch verdeckte Ressourcen an ihre sichtbaren Plätze gebunden,
ohne ihre Instanz-IDs zu verraten. Der Client prüft Partie, Seite und
MatchVersion. Bei gleicher MatchVersion gilt die jüngere Reihenrevision.

Sortieren erzeugt keine PlayerAction und ändert weder Uhr noch MatchVersion,
StateVersion, StateHash, KI-Eingaben oder Replay. Nach jedem Spielschritt,
auch innerhalb eines KI-Ablaufs und beim Undo, behalten verbliebene Karten
ihre relative Anordnung. Neue und zurückgekehrte Karten kommen ans rechte
Ende. Die [Persistenz](../maintenance/action-persistence-contract.md)
verwaltet diese Angaben pro Partie außerhalb der Engine-Snapshots.

## Wiederaufnahme zwischen Serienspiel und Folgespiel

Ein Spiel ist eine einzelne Partie. Eine Matchserie umfasst zwei bis sechs
Spiele mit gemeinsamer Wertung, auch bei Seitenwechsel. Ein Sieg bringt
zehn Matchpunkte. Der Verlierer erhält seine Agendapunkte. Bei einem
Unentschieden erhalten beide ihre jeweiligen Agendapunkte.

Im aktiven Spiel bezeichnet `seriesGame` die laufende Nummer und die geplante
Spielzahl. Bei `POST /api/matches/:id/forfeit` gibt `scope: "game"` nur das
laufende Spiel auf. Bei `scope: "series"` beendet der Server zusätzlich die
Serie und speichert den aufgebenden Spielerplatz als `forfeitedBy`. Der andere
Platz gewinnt unabhängig vom Punktestand. Ergebnisfenster, letzte Ergebnisse
und Kontostatistik verwenden dieselbe Entscheidung. Nur tatsächlich gespielte
Partien zählen. Die Spielaufgabe verändert den letzten Enginezustand nicht.

### Spielende nach einem KI-Fehler

Kann die KI an einem Spielstand nicht ziehen, meldet der Server das der
menschlichen Seite mit `ai_failure`. Die Nachricht nennt Match, Seite,
`stateVersion` und den Ticketstatus: `sending`, danach `published` oder
`duplicate` mit Nummer beziehungsweise `failed`. Ohne eingerichteten
Meldekanal lautet der Status `unavailable`. Das Fenster gehört genau zu
diesem Stand und verschwindet, sobald ein erneuter Versuch gelingt.

`POST /api/matches/:id/ai-void` beendet das Spiel ohne Wertung. Der Server
erlaubt das nur, solange für den aktuellen Stand ein KI-Fehler vorliegt
(`ai_failure_not_current`). Das Match endet als `cancelled` mit dem Grund
`ai_failure`, ohne Sieger, Ergebnis und Eintrag in der Kontostatistik. Die
Aufzeichnung des gescheiterten Versuchs bleibt für die Analyse erhalten.

In einer Matchserie lässt `continueSeries: true` die Serie offen und die
Sitzung gültig. `series-next` wiederholt dann dasselbe Serienspiel mit
gleicher Nummer, gleichen Seiten und neuer Zufallsfolge. Sonst endet die
Serie ohne Gesamtsieger (`abandoned`); bereits beendete Spiele behalten ihre
Wertung.

### Fortsetzung einer Matchserie

Der Server speichert das abgeschlossene Serienspiel und dessen Ergebnis.
Stehen nach einer Spielaufgabe oder einem regulären Spielende noch Spiele aus,
bleibt die Serie im Zustand `between_games`.
Bei zwei Menschen bleibt die Fortsetzung auch nach dem Anlegen des Folgespiels
durch die andere Seite verfügbar. Beide rufen `series-next` mit der eigenen
Sitzung des abgeschlossenen Spiels auf. Unter den Sperren beider Spiele prüft
der Server die Serienverknüpfung und ordnet die Folgeseite nach Spielerplatz zu.
Ein freier Platz im Folgespiel ist für das bisherige Gegenüber reserviert
und wird nicht in der offenen Spieleliste angeboten.

Für [vereinbart vertagte Serien](encounter-storage.md#folgespiel-und-neustart)
gilt die zugesagte Speicherfrist. Die folgenden Fristen regeln die gewöhnliche
Abwesenheit ohne Vertagung.

Wenn nach einem Spiel noch kein Folgespiel angelegt ist, dürfen beide
Menschen das Ergebnis ohne Zeitlimit ansehen. Sobald beide WebSockets
getrennt sind, speichert der Server an der Serie die gemeinsame Frist
`offlineDeadline`. Eine erneute WebSocket-Anmeldung vor Ablauf der fünf
Minuten hebt die Frist auf. Gehen beide später wieder offline, beginnen
neue fünf Minuten. Ein Abruf des Ergebnisses verlängert die Frist nicht.

Bei einem Serverneustart bleibt ein gespeicherter Termin verbindlich.
War die Serie vor dem Neustart noch verbunden, beginnen die fünf Minuten
beim Neustart. Nach Fristablauf endet die Serie ohne Gesamtsieger
(`abandoned`, `no_winner`, `both_offline`). Alle Einzelspiele behalten
ihre Wertung. Die Kontostatistik zählt weder eine gewonnene, verlorene
noch eine unentschiedene Serie. Ein späterer Beitritt oder eine Aufgabe
kann das Ergebnis nicht mehr ändern.

Beim Öffnen des Folgespiels beginnt eine Beitrittsfrist von fünf Minuten.
Der Server speichert sie als `seriesJoinDeadline` am wartenden Folgespiel
und zeigt sie am vorherigen Ergebnis als `waitingUntil`. Nur wer im
Folgespiel verbunden wartet, kann durch Nichterscheinen gewinnen (`no_show`).
Ein erneuter Abruf oder eine doppelte Anmeldung verlängert die Frist nicht.

Verliert der Wartende die Verbindung, entfällt der bisherige Termin.
Bleibt das vorherige Ergebnis geöffnet und wartet niemand mehr im
reservierten Folgespiel, beginnen fünf Minuten ab Verbindungsverlust.
Der Server speichert `seriesInactivityDeadline` am Folgespiel und zeigt den
Termin als `inactivityUntil` im Ergebnis an. Ein erneuter Abruf oder eine
weitere Verbindung zum Ergebnis verschiebt den Termin nicht. Fordert der
verbliebene Spieler das Folgespiel rechtzeitig an oder kehrt der Wartende
zurück, beginnt eine neue Beitrittsfrist. Andernfalls endet die Serie ohne
Gesamtsieger (`abandoned`, `no_winner`, `inactivity`). Nur gespielte Partien
zählen. Vor der ersten Anforderung eines Folgespiels gilt diese Frist nicht.

Endet auch die letzte Verbindung zum Ergebnis, beginnt die gemeinsame
Offline-Frist von fünf Minuten. Sie ersetzt die Inaktivitätsfrist. Der Server
speichert `offlineDeadline` dann am Folgespiel. Beim Neustart bleibt diese
Frist erhalten. Ohne gespeicherte Offline-Frist beginnt sie beim Neustart.
Nach Ablauf endet die Serie ohne Gesamtsieger. Das reservierte Spiel wird
ohne Wertung abgebrochen (`series_abandoned`).

Wer sich vor Ablauf in der Wartelobby verbindet, erhält wieder volle fünf
Minuten. Das gilt auch, wenn der andere Spieler inzwischen die Warteposition
übernimmt. Sobald beide das Folgespiel erreicht haben, endet die Wartephase.

Mit `scope: "between_games"` am Endpunkt `forfeit` kann ein Spieler im
Ergebnis oder beim Warten die Matchserie aufgeben. Der Server sperrt zuerst
das abgeschlossene und dann das eventuell bereits angelegte Folgespiel.
Nach dem Start des Folgespiels sind Aufgabe und Fristablauf über das alte
Ergebnis ausgeschlossen. Bei einer Entscheidung zwischen Spielen erhält
das letzte gespielte Spiel die abschließende Serienwertung. Sein eigenes
Ergebnis bleibt bestehen. Das wartende Folgespiel wird ohne Spielwertung
abgebrochen. Beide Seiten erhalten die Entscheidung über ihre jeweilige
Verbindung.

Der Client erhält die lokale Matchsitzung, solange das Ergebnis ein weiteres
Serienspiel anbietet. Ein Reload öffnet denselben Ergebnisstand. Über
„Startbildschirm“ und „Fortsetzen“ lässt sich die Sitzung auch innerhalb
des Browsers wieder öffnen. Sobald der Client das Folgespiel übernimmt, ersetzt
dessen Sitzung die vorherige. Nach einem abgeschlossenen Einzelmatch oder
dem letzten Serienspiel entfernt der Client die gespeicherten Zugangsdaten
für dieses Match. Die Rückkehr zum Startbildschirm öffnet „Spiel“ mit dem
ausgewählten Reiter „Match erstellen“.

Dieser Weg verwendet die vorhandenen Match-Zugangsdaten im Browser.
Für angemeldete Spieler liefert `GET /api/account/active-matches` öffentliche
und private Lobbys, laufende und unterbrochene Partien mit eigener
Kontobindung. Für gespeicherte Begegnungen gilt der Ablauf zur
[Wiederaufnahme](#spielunterbrechung-und-wiederaufnahme).
`ACCOUNT_MATCH_STATUSES` führt die erlaubten Wartezustände, die Startbereitschaft,
den Countdown und das laufende Spiel. Neben den Angaben zur Partie liefert
die Liste dem Gastgeber `waitingForJoiner: true`, wenn seine Mensch-gegen-Mensch-Lobby
im Status `pending` einen freien Platz hat. Bei einer Serienfortsetzung ist
der Platz bereits reserviert. Diese Kennzeichnung fehlt dann.
Beim direkten Wiederbeitritt zu einer Lobby oder laufenden Partie über
`POST /api/account/matches/:id/rejoin` prüft der Server
die Kontobindung und den belegten Spielerplatz unter der Match-Sperre.
Er erneuert nur dessen Sitzung und liefert den aktuellen Lobby- oder
Spielstand. Hat die Partie inzwischen begonnen, öffnet sich das Spielfeld.
Private Partien bleiben aus der öffentlichen Liste und dem
Zuschauerzugang ausgeschlossen.

Beim Beitritt prüft der Server die Einladung und die Decks und bindet das
Konto vor dem Speichern an den freien Platz. Verlässt der Mitspieler die
Lobby vor Spielbeginn, entfernt der Server unter derselben Match-Sperre
die Zuordnung von `player_b` für diese Partie. Der Gastgeber behält seinen
Platz. Über dieselbe Einladung kann ein anderes Konto beitreten. Ein
Verbindungsabbruch allein gibt den Platz nicht frei. Nach dem Spielstart
bleiben die Kontobindungen bestehen.

Ein privater Einladungslink bleibt beim Wiedereinstieg gültig. Fehlt er
im Browser, kann der Gastgeber einer wartenden privaten Lobby mit freiem
Platz über `POST /api/matches/:id/renew-invitation` einen neuen anfordern.
Der Server prüft die Gastgebersitzung unter der Match-Sperre. Er widerruft
die bisherige Einladung und speichert den Prüfwert der neuen Einladung
im selben Schreibvorgang. Nur die Antwort an den Gastgeber enthält den
neuen Link (`Cache-Control: no-store`). Die Sitzung des Gastgebers bleibt
unverändert.

## Fehler beim lokalen Speichern der Wiederaufnahme

Eine erfolgreiche Serverantwort wird zuerst als aktuelle Sitzung und Sicht
angenommen. Die lokale Speicherung ist ein eigener Vorgang mit sichtbarem
Ergebnis. Verweigerte Storage-Getter, Schreibzugriffe oder Löschungen dürfen
weder den Zugang zur bereits erzeugten Partie noch den Socket-Neuaufbau,
terminale Verbindungsübergänge oder das Verlassen unterbrechen.

`app/session-recovery.ts` führt reine Lesezugriffe und explizite
Mutationsergebnisse für Tab-Sitzung, Wiederaufnahmedaten und Recent-Liste.
`features/match-session/match-session-storage.ts` hält die offenen Absichten
und tokenfreie Diagnosen. Unabhängige Speicherziele liefern auch bei einem
Teilfehler ihren eigenen Status. Eine Fehlermeldung bleibt neben normalen
Spielmeldungen sichtbar und kann ausdrücklich erneut versucht werden.

Die Wiederholung verwendet die aktuelle Sitzungsabsicht und führt keine
Match-Erstellung oder keinen Beitritt erneut aus. Ein Seiten-/Partiewechsel,
erneuerte Zugangsdaten sowie Beenden oder Verlassen verhindern, dass alte
Zugangsdaten wieder gespeichert werden. Löschungen bleiben an Match und
Spielseite gebunden; ihre Wiederholung prüft die je Speicherziel zuvor
tatsächlich gelesenen oder erfolgreich gespeicherten Einträge und schützt
auch deren Erneuerung in einem anderen Browser-Tab. Das gilt auch, wenn nach
einer teilweise fehlgeschlagenen Speicherung noch unterschiedliche
Zugangsdaten in den Speicherzielen liegen. Ohne eine solche vorherige
Beobachtung bleibt eine noch passende Bereinigung sichtbar fehlgeschlagen;
der Retry löscht keinen inzwischen aufgetauchten Eintrag auf Verdacht.
Serien mit einem verfügbaren Folgespiel behalten ihren Wiederaufnahmevertrag.
Während ein Speicherfehler offen ist, darf die UI eine Wiederaufnahme nach
dem Schließen nicht als gesichert darstellen.

## Speicherfehler bei der Wiederherstellung

Die Startwiederherstellung behandelt jede Partie als eigene Einheit.
Ein `StorageError` bleibt für diese Partie als
`recoveryError: stored_match_unavailable` in der öffentlichen beziehungsweise
kontogebundenen Liste sichtbar. Die Liste enthält weiterhin die übrigen
Partien. Bei der betroffenen Partie bietet die UI weder Öffnen noch
Wiederaufnahme an. Speicherprüfung und Datenbestand bleiben unverändert;
der Server protokolliert Match-ID, Fehlercode und Phase als
`match_presence_restore_failed`. Andere Fehler sowie ein Scheitern der
initialen Matchinventur brechen weiterhin den gemeinsamen Startpfad ab.
Ein Serverneustart nach einer ausdrücklichen Datenreparatur prüft die Partie
erneut. Es gibt keine automatische Reparatur beim Lesen.

Fehler der kontogebundenen Startwiederaufnahme führen zur Ansicht „Meine
Spiele“. Dort gehören Ladefehler und erneutes Aktualisieren zur jeweiligen
Liste. Eine öffentliche fehlgeschlagene Abfrage zeigt weder den Leerzustand
noch eine erfolgreiche Aktualisierungszeit. Zeitstempel werden nur nach
erfolgreichen Antworten fortgeschrieben. Meldungen für laufende/gespeicherte
Partien und abgeschlossene Ergebnisse sind getrennt.
