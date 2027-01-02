# UI Structure Guide

## Wichtige Orte

- `apps/web/app/page.tsx`: Koordination von Partie, Sitzung, Daten und gemeinsamen Bedienelementen.
- `apps/web/features/app-shell/`: Branding, Verbindungsbadge und aktive Workspace-Navigation.
- `apps/web/features/game-board/`: Spielbrett, Kartenauswahl, Skalierung, Ressourcen und Spieleruhr.
- `apps/web/features/actions/`: Action-Control-Bausteine, Action-Overlay-Positionierung und UI-Helfer für vorhandene `LegalActions`.
- `apps/web/features/cards/`: Karten-Textdarstellung, generierte Kartenbild-Overlays und Card-Rendering-Helfer.
- `apps/web/features/recent/`: Letzte-Spiele-Anzeige.
- `apps/web/lib/`: Browser-nahe Utilities wie Storage-Keys, Legacy-LocalStorage und Overlay-Positionierung.
- `apps/web/app/styles/`: globale CSS-Tokens, Basisregeln und geordnete fachliche Abschnitte; `globals.css` ist die führende Importliste.

## Hauptseite und gemeinsame Bedienung

Die Hauptseite wählt zwischen Start und laufender Partie. Beide Ansichten
verwenden dieselben Einstellungen für Kartenbilder, Größe und Tooltips.
Die Spieleruhr erhält nur bei einer aktiven Spieleransicht ihre Partiedaten.

Die Kopfzeile zeigt die Kontoanmeldung unabhängig von lokal gespeicherten
Partien. Erst eine bestätigte Lobby- oder Spieleransicht trägt einen
Spielverbindungsstatus. Eine unterbrochene Partie wird ausdrücklich als
solche und gelb-orange angezeigt; die vorhandene Wiederverbindung bleibt
erreichbar. Die Buildnummer erscheint einmal. Auf dem Internetserver
steht daneben „Stabil“, „Beta“ oder „Entwicklungsstand“. Maßgeblich ist das
veröffentlichte GitHub-Release zum laufenden Build. Administratoren können die
Anzeige für diesen Build übersteuern. Solange der Stand nicht ermittelt ist,
entfällt die Kennzeichnung.

„Was ist neu?“ öffnet die englische
[Update History](https://github.com/LevelX2/NETGRID/wiki/Update-History)
in einem neuen Tab. Anmeldung und Warteraum zeigen den Link in der Fußzeile
beim GitHub-Projekt. Startseite, Lobby und Partie verwenden dafür die
gemeinsame Versionsanzeige. Pro Ansicht erscheint der Link einmal.

Beim Kontowechsel wird die Spieloberfläche für das neue Konto aufgebaut.
Eine gespeicherte Partie wird bei angemeldeten Konten erst gegen die
serverseitige Liste eigener Partien geprüft und anschließend über den
kontogebundenen Wiederbeitritt geöffnet. Anzeigename und Sitzungsdaten stammen
aus diesem aktuellen Kontext. Fremde gespeicherte Partien werden nicht geöffnet
oder gelöscht. Verspätete Antworten eines vorherigen Kontos werden verworfen.
Für Gäste gibt es einen tokengebundenen Wiederverbindungsweg. „Fortsetzen“
verwendet die passende Sitzung des Tabs. Fehlt sie, bleibt die Spielauswahl
erhalten. Ein persönlicher Wiederverbindungslink wird direkt im Browser
geöffnet. Das Beitrittsformular ist für den Einstieg in eine Lobby bestimmt. Die
[kontogebundene Wiederaufnahme](../live-match/spielerverwaltung.md#wiederaufnahme-und-zuständigkeiten)
nach der Ausblendung setzt Konten voraus.

- `features/app-shell/StartScreen.tsx` zeigt Kopfzeile, Navigation und den gewählten Arbeitsbereich. Eine wartende Lobby sperrt nur die Einrichtung einer weiteren Partie im selben Tab. Die anderen Tabs bleiben erreichbar. Beim Wechsel dorthin klappt die Lobby zur Statuszeile zusammen. Sie zeigt Wartezeit und Format, nach dem Beitritt den Namen des Gegenübers. Der Wechsel zurück zu „Neues Spiel“ öffnet die Lobby. Die Bereitschaft beider Seiten bleibt erforderlich. Countdown und Endzustand werden immer aufgeklappt angezeigt.
- Bei Mensch gegen Mensch wählt der Host vor dem Erstellen den Zugang. Öffentliche Partien und Partien mit vierstelliger PIN stehen in der Spieleliste. Die PIN schützt den Beitritt auch bei direkter Anfrage. Der Host entscheidet über Live-Zuschauer. Für das Replay gilt die gemeinsame Freigabe. Private Partien erscheinen in keiner öffentlichen Liste und setzen einen gültigen Einladungslink voraus. Die Kontoanforderung des Betriebsprofils bleibt bestehen.
- Solange der zweite Platz einer privaten Lobby frei ist, kann der Gastgeber den Einladungslink kopieren. Fehlt der Link etwa nach der Rückkehr über „Meine Spiele“, erscheint „Neuen Einladungslink erstellen“ mit einem Hinweis auf die Ungültigkeit des bisherigen Links. Erst der Klick ersetzt die Einladung. Der neue Link bleibt beim Wechsel zwischen den Reitern in der offenen Lobby verfügbar.
- Die Spieleliste zeigt für offene Partien das Regelformat, den Kartenpool, die Spielerzeit mit Kulanz, das Trace-Profil, die Siegbedingung und gegebenenfalls den Countdown sowie vorgegebene Decks. Die offene Partie zeigt in einer möglichst einzeiligen responsiven Zusammenfassung Host, freie Seite, Constructed, Regelformat, Spielformat, Zugang, Spielmerkmale, Spielerzeit und Kartenpool. Weitere Einstellungen und die vollständige Match-ID stehen im einzeln aufklappbaren Detailbereich. Sealed-Vorbereitungen bleiben privat in „Meine Spiele“; die Einladungsansicht zeigt die vereinbarte Booster-Rezeptur und synchrone/asynchrone Bauzeit.
- Die Spielauswahl oder ein Einladungslink öffnet den Beitritt. Unter „Neues Spiel“ öffnet der Textlink „Mit Einladungslink beitreten“ unter der Spielvorbereitung das fokussierte Linkfeld. Ein unvollständiger Link zeigt einen Fehler direkt am Feld. Bei PIN-Partien prüft der Server die PIN zunächst über `POST /api/matches/:matchId/join-pin` ohne Platzreservierung. Erst nach Erfolg öffnet sich die Deckwahl. Der Beitritt prüft die PIN erneut. Beide Anfragen teilen sich das Limit von fünf Fehlversuchen pro Partie und Minute. Die PIN bleibt im Arbeitsspeicher der Seite und im jeweiligen POST-Inhalt. Gespeichert wird nur der gesalzene Prüfwert. Pro Gruppe ist ein Spielmerkmal möglich, insgesamt bis zu drei. Die Auswahl wird beim Neuerstellen und in der Serie übernommen.
- Die Deckwahl wartet auf Format und Kartenpool der Partie und zeigt die Anzahl spielbarer Standarddecks je Seite. Beim Öffnen per Maus oder Touch beginnt die Liste an der ersten Gruppe. Über die Tastatur erhält das gewählte Deck den Fokus. Hat der Host beide Deckpaare vorgegeben, entfällt die Deckwahl für den Gast.
- Solange ein Platz offen ist, kann der Host im vollständigen und im eingeklappten Panel eine private Partie gegen die KI in einem zweiten Tab starten. Die kompakte Zeile enthält direkt „Gegen KI spielen“. Die Seitenwahl steht in der geöffneten Lobby. Beim Erstellen, Beitreten und Neuerstellen einer Lobby sowie beim Start der privaten KI-Partie entfällt die zusätzliche Erfolgsmeldung. Fehler und Hinweise zur aktivierten KI-Diagnose bleiben sichtbar.
- Ist der Gastgeber vor Spielbeginn offline, sieht der Mitspieler die Uhrzeit, bis zu der er zurückkehren kann, auch in der eingeklappten Lobby. Nach fünf Minuten ohne Rückkehr führt die Oberfläche mit einem Hinweis auf den Fristablauf zur Spielerstellung zurück.
- Bricht der Gastgeber vor dem Spielstart ab, führt die bestätigte Aktion direkt zur Spielerstellung zurück. Einstellungen und Deckauswahl bleiben im Formular erhalten. Die PIN wird nach dem Erstellen geleert. Der Gast sieht dort den Hinweis, dass der Gastgeber die Lobby abgebrochen hat. Ein fehlgeschlagener Abbruch lässt die Lobby offen.
- „Lobby öffnen“ zeigt in der KI-Auswahl und während der KI-Partie die Lobbydetails direkt in der Kopfzeile. Der ursprüngliche Tab „NETGRID · Lobby“ bleibt für Bereitschaft, Chat und die Serververbindung zuständig. `WaitingPractice.tsx` übermittelt dem zugehörigen KI-Tab bei gleicher Herkunft nur die Lobby-ID, Status, öffentlichen Namen des Gegenübers, Zeit, Zugangsart, Merkmale, Seitenwahl und die abbrechbare Version. Sitzungsdaten, PIN und Link bleiben im Lobby-Tab. Bei „Lobby abbrechen“ prüft er Absender, Lobby-ID, Version, Hostrolle und Status vor dem normalen Abbruch. Countdown und laufende Partien sind ausgeschlossen. Ein Beitritt oder Lobbyabbruch beendet die KI-Partie nicht. Die normalen Spieluhren laufen weiter. „KI-Modus verlassen“ schließt den KI-Tab nur außerhalb einer laufenden Partie.
- Der KI-Tab liest die Startvorgaben, speichert seine Änderungen daran aber nicht zurück. `session-recovery.ts` trennt seine Wiederaufnahmedaten über die Lobby-ID im Sitzungsspeicher des Tabs. Ein Neuladen dieses Tabs erhält die KI-Partie. Nach dem Schließen des Tabs ist die Wiederaufnahme über diesen lokalen Speicher nicht zugesagt.
- `features/match-start/MatchSetup.tsx` wählt Erstellen, Beitreten oder Fortsetzen. Entfällt die letzte wiederherstellbare Sitzung, wird der vorherige Einrichtungsmodus wieder sichtbar.
- In der geöffneten Lobby zeigt jede Spielerkarte Name, Porträt oder Gastsymbol, bekannte Seite und Deckstatus. Nach dem Beitritt zeigt ein eigenes Feld mit Symbol und Text die Bereitschaft. Eine unterbrochene Verbindung des Gegenübers steht getrennt davon. Der Lobbychat zeigt Name, Uhrzeit und Nachricht in einer Zeile mit Umbruch und behält die Grenze von 300 Zeichen bei. Beide Chats kennzeichnen Gäste mit „(Gast)“ und verwenden für die eigenen und die gegnerischen Namen unterschiedliche Farben.
- `features/match-start/LobbyScreen.tsx` bindet die Aktionen des `StartLobbyPanel` an den bestehenden Transport. Der Chatentwurf bleibt beim Tabwechsel erhalten. Ein Partiewechsel oder das Schließen der Lobby beendet den Entwurf. Beim Senden wird er erst geleert, wenn der Transport die Nachricht angenommen hat.
- `features/game-board/GameScreen.tsx` ordnet Spielbrett, Seitenleisten und mobile Bedienelemente an. `BoardField.tsx` zeigt Forts, Rig und Zonen anhand der aktuellen Spielersicht. Die Bedienung der Karten bleibt an die angebotenen Aktionen gebunden.

`page.tsx` stellt die gemeinsamen Eigenschaften für Deckeditor, Optionen,
öffentliche Spiele und letzte Ergebnisse jeweils einmal zusammen. Startseite
und laufende Partie unterscheiden sich bei der Übernahme eines Decks und
beim Beitritt zu offenen Spielen. Die Sitzungsaktionen der Optionen stehen
nur im laufenden Spiel zur Verfügung.

- `features/match-session/usePlayerSession.ts` bindet Sitzung und sichtbare Partie an den gemeinsamen Zustandsowner `match-session-state.ts`. Geänderte Verbindungsdaten aus einem anderen Tab werden nur für dieselbe Partie und Spielseite übernommen. Den Transport führt `useMatchTransport`.
- `features/games/useMatchLists.ts` verwaltet die sichtbaren Spiellisten und die regelmäßige Aktualisierung öffentlicher Spiele.
- `features/decks/useStandardDeckCatalog.ts` lädt Standarddecks und Snapshots gemeinsam. Der zuletzt gestartete Abruf hat Vorrang.
- `features/game-board/useBoardChoices.ts` gleicht die lokale Auswahl mit dem aktuellen Angebot ab. Bei einem Wechsel der Auswahl bleiben keine vorherigen Markierungen erhalten. `useBoardCardStyles.ts` berechnet die Größen für Hand, Rig, Zonen und Forts.
- In `features/settings/` verwalten `useAudioPreferences`, `useCardPreferences`, `useActionCuePreferences` und `useGameplayPreferences` die jeweiligen Einstellungen einschließlich lokaler Speicherung.
- `useMenuMusic` spielt nach der ersten Eingabe außerhalb des sichtbaren Spielbretts (auch bei gespeicherter Sitzung und in den Arbeitsbereichen) den Loop `beyond-the-firewall.ogg`. Die Gruppe `menuMusic` regelt ihn separat von Beitritt, Spielbeginn, Zugwechsel und Ergebnis. Die [Audiosteuerung](options-defaults.md#audio) wendet Gesamtlautstärke und Stummschaltung auf alle vier Gruppen an. Das Audio-Labor bleibt frei von Hintergrundmusik.

## Fachliche Zuständigkeiten und Ladegrenzen

`page.tsx` verbindet die Feature-Owner mit den Ansichten. Zustand, der beim
Tabwechsel erhalten bleiben muss, liegt oberhalb der nachgeladenen Panels.

- `features/decks/usePersonalDeckLibrary.ts` besitzt geladene Decks, lokale
  Entwürfe, Auswahl, gespeicherte Fingerprints und Schreibaufträge. Die
  Account-Schreibwarteschlange bleibt in `account-deck-writes.ts` an Konto und
  Sitzung gebunden. Speichern aktualisiert nur das betroffene Deck und seinen
  gespeicherten Stand. Anlegen, Kopieren und Importieren wählen das Deck nur
  im Editor aus. Die Decks der Spieleinrichtung ändern sich erst über die
  Deckfelder oder „Für nächsten Start vormerken“.
- `features/match-start/useMatchSetup.ts` besitzt Formularwerte und Deckslots.
  Gastwerte werden aus definierten Ausgangswerten und dem gespeicherten
  Datensatz aufgebaut; sie erben keine Felder des zuvor angemeldeten Kontos.
  `useMatchSetupPreferences.ts` führt Laden und Speichern der Gast- und
  Account-Einstellungen. Unbekannte oder ungültige notwendige Einstellungen
  halten die Einrichtung gesperrt und erhalten einen sichtbaren Wiederholenweg.
  Ob ein gewähltes Deck fehlt oder nicht spielbar ist, leitet das jeweilige
  Deckfeld aus der aktuellen Auswahl ab. Laden und Speichern der Vorbelegungen
  erzeugen dafür keine eigene Meldung; der Matchstart prüft weiterhin am Server.
- `features/match-session/useMatchNotice.ts` besitzt den tab- und
  anmeldegebundenen Meldungsverlauf. `notice-history.ts` erfasst je Ursache
  Quelle, Gültigkeitsbereich, Art, Zeit, Wiederholungen und gegebenenfalls
  Match-, Seiten- und Versionsbindung. Gelesen, eingeklappt, geschlossen
  und fachlich behoben bleiben getrennt. Nur passende fachliche Bestätigung
  löst ein offenes Problem. Bestätigungen werden nach vier Sekunden ausgeblendet,
  einmalige Startinformationen stehen nur im Verlauf. Die laufende Anmeldung
  wird anhand der öffentlichen Konto-/Sitzungskennung gebunden; keine
  Authentifizierungs-, Seat- oder CSRF-Tokens, keine Rohfehler oder Debugdaten.
  Die Historie wird in sessionStorage je Tab gesichert, bei neuem Login
  verworfen; ein neuer Tab übernimmt auch bei einem kopierten Opener-Speicher
  keine Historie. Unzugänglicher Speicher bleibt ein verständlicher Hinweis;
  die im Speicher gehaltenen Meldungen bleiben nutzbar.
- `features/match-session/useMatchPresentation.ts` besitzt Zugriffs- und
  Schadensanzeigen, Ergebnisbestätigungen und deren Reihenfolge. Derselbe
  Zustand liefert die Sperren für automatische Spielaktionen. Er arbeitet
  ausschließlich mit der aktuellen Spielersicht und öffentlichen Ereignissen.
- `features/chronicle/chronicle.ts` ist der Chronikmodelleinstieg. Die fachlichen
  Ereignisfamilien und die Reihenfolge ihrer Ergänzungen stehen in
  `features/chronicle/model/`; den Änderungspfad erklärt `features/chronicle/README.md`.
  Gebundene Ergebnislisten (`ChronicleItem.resultLines`) erscheinen über
  `ChronicleEntry` als semantische Liste, auch in simple: Quelle im Kopf
  und eine Aktionsmarke, tatsächliche Ergebnisse darunter, offene Punkte
  mit eigenem Status. Kartenbezüge verwenden weiterhin `ChronicleCardTrigger`;
  die Liste ist kein separater Filter. Ein technischer Expose-Ansichtsschluss
  erzeugt bei kontinuierlich gebundenem Verlauf keine neue Zeile.
  Andere Quellen, echte unabhängige Reaktionen und spätere Verbrauchsfolgen
  behalten ihre Einträge.

Katalog, Deckeditor, Optionen, Audio-Labor und KI-Diagnose werden über
`features/app-shell/deferred-workspaces.tsx` erst beim Anzeigen geladen.
`DeferredWorkspace.tsx` begrenzt Lade- und Darstellungsfehler auf diesen
Bereich. Ein erneuter Aufbau ersetzt nur die Ansicht. Entwürfe, Bibliothek
und Sitzung bleiben beim übergeordneten Owner. Die Produktionslaufzeit
speichert fehlgeschlagene Chunk-Ladevorgänge; ein solcher Fehler verlangt
explizites Neuladen der Seite. Das ist bei ungespeicherten Deckentwürfen
gesperrt, bis diese gespeichert wurden. Ein fehlgeschlagenes Laden löst
niemals selbst ein Neuladen aus.

## Einstellungen, Dialoge und erneutes Laden

Im Hauptmenü steht „Abmelden“ rechts neben „Profil“, wenn ein Konto
angemeldet und keine Lobby, Übung oder Partie geöffnet ist. Auf kleinen
Bildschirmen bleibt das Symbol mit zugänglicher Beschriftung. Die Aktion
beendet die aktuelle Sitzung. Während der Anfrage bleibt der Knopf
gesperrt. Die Abmeldung aller Geräte bleibt im Profil.

Angemeldete Spieler öffnen ihr Profil während einer Partie über ihr Porträt
neben „Optionen“. Der Reiter verwendet dasselbe `AccountPanel` wie die
Startseite. „Aktives Spiel“ führt zur bestehenden Partie zurück. Gäste
behalten die Spielnavigation ohne Profil. Bei laufender Partie verlangen
Abmeldung, Abmeldung aller Geräte und Passwortänderung eine Bestätigung,
weil sie die Kontositzung und damit die Spielverbindung beenden.

Nach jeder Anmeldung sind alle verfügbaren Profilbereiche eingeklappt.
`useProfileSections` merkt sich im Browser, welche Bereiche der Spieler
geöffnet hat. Beim Wechsel der Ansicht und nach dem Neuladen gilt die Auswahl
nur für dieselbe Kontositzung. Rolle und Zugangsmodus bestimmen weiterhin,
welche Bereiche das Profil anzeigt.

`features/settings/usePersistentPreference.ts` bindet eine Einstellung an
ihren Speicherschlüssel. Für die [profilgebundenen Spieloptionen](options-defaults.md)
stellt `ProfilePreferences` in Spiel und Replay die zur Sitzung gehörenden
Werte bereit. Gäste verwenden den lokalen Speicher. Beim Profilwechsel
bleiben ausstehende Antworten an die frühere Sitzung gebunden.
Ein Schreibfehler ändert den wirksamen Wert nicht;
Fehler bei Lesen oder Parsing bleiben sichtbar und sperren diesen Pfad.
Automatische Aktionen warten auf erfolgreich geladene Gameplay- und
KI-Tempo-Einstellungen. Ungültige gespeicherte Werte können ausschließlich
über den ausdrücklichen Rücksetzknopf durch Standardwerte ersetzt werden.
Eine gescheiterte Speicherung zeigt weiterhin einen Wiederholenknopf.
Die Spieleinrichtung bleibt ein sichtbarer Formularentwurf; ein fehlgeschlagenes
Speichern dieser Vorauswahl wird ausdrücklich als Speicherfehler gemeldet.
`PreferenceStorageNotice` zeigt Speicherfehler in der gemeinsamen Oberfläche.
Erstellen und Beitreten prüfen zusätzlich im Entry-Owner, ob die
Spielvorbelegungen geladen und fehlerfrei sind. Die Wiederaufnahme eines
bereits bestehenden Accountspiels benötigt diese Vorbelegungen nicht.
Der Anzeigename wird über denselben Preference-Owner gespeichert; ein dort
gemeldeter Schreibfehler verwirft keine erfolgreiche Serverantwort.

Die Sitzungs- und Wiederaufnahme-Persistenz in `app/session-recovery.ts`
liefert für Schreiben und Löschen explizite Ergebnisse je Speicherziel.
Lesen verändert keine gespeicherten Werte. `match-session-storage.ts` besitzt
die Fehleranzeige und die noch offenen Speicherabsichten; der Live-Zustand
bleibt beim vorhandenen Sitzungs-Owner. Eine angenommene Serverantwort,
der Socket-Neuaufbau und das Verlassen einer Partie hängen daher nicht von
einem erfolgreichen Browser-Schreibzugriff ab.
`SessionStorageNotice` meldet Fehler und Wiederholen im aktiven Fokusbereich.
Wiederholen sendet keinen neuen Erstellen-/Beitreten-Auftrag. Neue Sitzungen,
erneuerte Zugangsdaten, terminale Zustände und das Verlassen ersetzen
überholte Speicherabsichten. Die Wiederaufnahme-Schaltfläche verwendet eine
geprüfte, im Speicher gehaltene Sitzungsidentität statt Browserzugriffen
während des Renderns; bei offenen Speicherfehlern bleibt sie gesperrt.

Bestätigung, Deckleitfaden, Deckleistung, Partieergebnis, Zugriff, Kartenansicht
und erneute Wartungsanmeldung verwenden `useModalFocus` für Anfangsfokus,
Tab-Begrenzung, Escape und Rückkehr zum Auslöser. Die Tab-Reihenfolge
überspringt den Inhalt eingeklappter Bereiche. Neue Callback-Identitäten
bewegen den Fokus nicht. Schließbare Kopfzeilen verwenden `DialogCloseButton`.
Ein Klick auf den Hintergrund bietet in Deckleitfaden und Deckleistung
denselben Rückweg, ohne einen zweiten Knopf für Screenreader zu erzeugen.

Escape schließt nur das oberste schließbare Fenster. Im Partieergebnis
entspricht es „Spielfeld ansehen“. Bei Zugriff und Kartenansicht gilt es
für Fenster mit Schließknopf. Ausdrückliche Schadensbestätigungen,
verbindliche Auswahlen und laufende Anfragen zur erneuten Anmeldung
bleiben bestehen. Für die Optionsseite gilt der
[Bedienvertrag der Optionen](options-defaults.md#aufbau-und-bedienung).

`features/catalog/catalog-list-resource.ts` besitzt Anfrageidentität und
Abbruch. Ein expliziter Retry lädt Präsentationsindex, Katalog oder Deckliste
neu; alte oder abgebrochene Antworten können die aktuelle Anfrage nicht
ersetzen. Fehler und Wiederholenknöpfe stehen direkt an den betroffenen Daten.

## KI-Entscheidungen im Spiel

Nur angemeldete Admins sehen **Optionen → System → KI-Diagnose auf diesem Gerät**.
Beide Schalter sind gerätebezogen. Für Gäste und normale Konten bleiben
gespeicherte Einstellungen wirkungslos, auch direkt nach einem Kontowechsel.
**KI-Analyse von Karten und Decks** zeigt zusätzliche Informationen im
Katalog und im Deckeditor.

Der Schalter **KI-Entscheidungen im Spiel** öffnet ein verschiebbares Fenster in der
Partie. Es zeigt den Plan zu Zugbeginn, die nächste vorbereitete Aktion
und verfügbare Alternativen der aktiven KI. Ihre Hand ist nur in dieser
privaten Diagnose sichtbar. Die Hand des menschlichen Spielers bleibt
ausgespart.

`POST /api/matches/:id/ai-decision-debug` bereitet die Entscheidung der
aktiven KI für den nächsten Spielschritt vor. Die Anzeige ist an Partie,
Matchversion und Zustandsversion gebunden. Die Schaltfläche mit der
Zwischenablage kopiert den strukturierten Entscheidungsbericht als JSON.

## Rechte Seitenleiste im laufenden Spiel

Auf dem Desktop stehen Navigation und Spielaktionen rechts in der Kopfzeile.
Auf Verbindungsstatus und Fehlerbericht folgen das Layoutmenü und ganz
rechts der Knopf für die Breite der Seitenleiste.

`features/match-rail/MatchPanels.tsx` rendert die drei Bereiche als
React-Portale. Der Zielknoten liegt in `GameScreen`, auf dem Telefon in
`PhoneBoardBar` oder in einem eigenen Browserfenster. Jeder Bereich hat
genau einen Zielknoten. Die Kartenvorschau erhält dieselbe Auswahl aus der
aktuellen Spielersicht, die Chronik dieselben gefilterten Ereignisse.
Kartendetails und Anzeigeoptionen kommen aus dem Hauptfenster.
Tooltips verwenden das Dokument und die Maße ihres jeweiligen Auslösers.

`useMatchWindows` bindet die Fenster an Partie und Seite. Es übernimmt
Stylesheets, Sprache und Farbschema und schließt die Fenster beim Wechsel
der Bindung sowie beim Verlassen der Seite. Das Schließen eines einzelnen
Fensters führt den Bereich zurück. Position und Größe unterliegen den
Beschränkungen des Browsers. Alle Bereiche sind über das Hauptfenster
erreichbar. Die [lokale Aufteilung](options-defaults.md#chronik-und-visuelle-zustandsmarkierungen)
enthält weder Spielinhalte noch Chatnachrichten.

`ReadingPosition` hält den ersten sichtbaren Eintrag und den Abstand zum
oberen Rand fest. Die Chronik folgt neuen Einträgen oben, der Chat unten.
Der [Chat](../live-match/README.md#privater-chat-während-einer-partie)
meldet neue Nachrichten auch in der Hauptansicht. Erst wenn das Ende der
letzten Nachricht im aktiven Fenster sichtbar ist, bestätigt der Client den
Lesestand. Der Client hält den Entwurf für dieselbe Partie und Seite, bis
der Server die Nachricht bestätigt. Eine Wiederverbindung gleicht ausstehende
Nachrichten mit dem bestätigten Verlauf ab.

Systemmeldungen im privaten Partiechat erscheinen mit Uhrzeit in kleiner,
kursiver Schrift. Sie bleiben stumm und zählen bei ungelesenen Nachrichten
nicht mit. Sobald die eigene Verbindung steht, zeigt der Spielbereich
eine Unterbrechung direkt beim Namen des Gegenübers an. „Partie verlassen“
in den Partiedetails führt zur Übersicht und lässt die Partie weiterlaufen.
„Pause anfragen“ unter „Partie“ fordert die Zustimmung des Gegenübers an.
Bei Verbindungsverlust zeigt die Oberfläche die verbleibende Zeit bis zum
freiwilligen Abbruch und den Rückkehrtermin. „Aufgeben“ bleibt eine eigene
Aktion. Die [Spielerverwaltung](../live-match/spielerverwaltung.md#was-geschieht-mit-der-partie)
beschreibt die unterschiedlichen Folgen.

## CSS-Kaskade

`app/globals.css` importiert die benannten Abschnitte unter `app/styles/` in
bewusst festgelegter Reihenfolge. Tokens und Basisregeln stehen weiterhin
vorn; spätere Anpassungen und Media-Regeln behalten ihre Position. Ein
Bereich darf mehrere zeitlich geordnete Abschnitte besitzen. Imports nicht
alphabetisch sortieren und nicht nur anhand gleicher Selektoren zusammenziehen.
Die Quellprüfungen lesen über `test-utils/read-stylesheet.ts` die gesamte Importfolge.

## Änderungsleitplanken

- Action UI zeigt und sendet nur `LegalActions`, die aus der Engine kommen.
- UI-Komponenten dürfen keine Legalität erzeugen oder Actions fachlich umdeuten.
- Die Kartenanzeige am Spieltisch und im Replay verwendet den kompakten
  Präsentationsindex. Die Katalogansicht und der Deckeditor laden ihre
  jeweiligen Listen beim Öffnen. Die Katalogliste erhält kompakte Zeilen
  einschließlich lokalisierter Titel. Die Volltextsuche ergänzt deren IDs
  aus dem kanonischen Suchindex und berücksichtigt weiterhin lokalisierten
  Regeltext aus dem Präsentationsindex. Die erste Liste kann bereits
  angezeigt werden, während dieser Index noch lädt. Beide Ansichten laufen
  über dieselbe Route, damit die erste Listenanfrage im lokalen
  Entwicklungsmodus keine zweite Routenkompilierung auslöst. Das
  diagnostische KI-Deckprofil lädt beim Aufklappen. Wird es vor der
  Antwort geschlossen oder verlassen, endet die laufende Anfrage.
- Hidden-Info bleibt an PlayerView-, PublicEvent-, Reconnect-, Debug- und Tooltip-Grenzen side-safe.
- Normale Player-UI darf keinen FullState bekommen.
- `page.tsx` soll nicht wieder neue Sammelbereiche für Card-, Action-, Recent-, Storage- oder Overlay-Helfer aufnehmen.

## Badges auf Karten

`CardView` sammelt Überlastung, Erschöpfung, Ablagezustand, Ziele, Modifikatoren,
Stärke und Counter in `CardBadgeLayout`. Die gemeinsame Flexfläche verteilt
die Badges ohne gegenseitige Überlagerung auf Zeilen. Einzelne Badges erhalten
keine eigenen absoluten Positionswerte; Modifikator- und Agendagruppen geben
ihre Badges an dieselbe Fläche weiter.

Bei Kartenbildern reicht diese Fläche von 22 bis 57 Prozent der Kartenhöhe
über der Illustration. Ein `ResizeObserver` misst die unskalierte Inhaltshöhe
und passt die Gruppe bei Größen- und Zustandswechseln an. Gedruckter Titel und
Regeltext bleiben frei. Text- und Kompaktkarten zeigen die Badges nach dem
Titel im Inhaltsfluss. Tooltip-Auslöser bleiben bedienbar. Setangaben,
Instanz-/Lebenszyklusmarkierungen, ICE-Position und Run-/Ansichtsmarker behalten
ihre eigenen semantischen Plätze.

„Set-Symbole anzeigen“ schaltet die Symbole für alle Kartenansichten gemeinsam
ein oder aus. Die gespeicherte Sichtbarkeit gilt auch im Replay. Die Form
kennzeichnet das Set, die Farbe die Rarität. Die Legende zeigt jedes Set
in allen vier Raritätsfarben. Das Symbol steht ohne Hintergrund auf dem
Kartenmotiv. Eine schmale Kontrastlinie
folgt seiner Form. Häufig ist Schwarz mit hellem Rand, Ungewöhnlich Silber,
Selten Gold, Vital Violett. Eine fehlende
Rarität bleibt neutral. Maßgeblich ist die konkrete Katalogausgabe, nicht die
Herkunft aus einem Booster- oder Vital-Paket. Die bekannte Vorderseite erhält
auch eine zugängliche Raritätsbezeichnung; unbekannte Karten und angezeigte
Rückseiten geben weder Set- noch Raritätshinweise preis.

Auf Kartenbildern sitzt das Zeichen rechts unten in der Illustration. Bei
Mauern und Code-Toren bestimmt der gedruckte Untertyp das hohe Bildfenster.
Beim Doppelgänger-Antikörper gilt der gemeinsame Bildbereich der drei
Sprachfassungen. Die Breite beträgt 12 % der Karte, höchstens 40 px. Die
Mindestgröße von 10 px sinkt auf kleinen Karten auf 18 % der Kartenbreite.
Die feineren Konturen und Innenformen lassen die Positionen, gedruckten
Kosten und Spielmarker unverändert. Text- und Kompaktkarten zeigen das Zeichen
unter dem Titel; die Bibliotheks-Textvorschau integriert es in die Titelzeile.

Credits auf Karten erscheinen zentral als kantige Credit-Chips mit
Graphitkern, Cyanrand und weißem Creditsymbol. Bis neun Credits sind einzeln
sichtbar; ab zehn zeigt ein Chip den genauen Betrag als helle Zahl daneben.
Wiederkehrende Credits und zweckgebundene Vorräte mit `creditPool.refresh`
tragen zusätzlich das Nachfüllsymbol `↻` auf einem dunklen Badge. Die
Zuordnung stammt aus den `counterDisplays` der Spieleransicht. Die gemeinsame
Darstellung gilt auch für gewertete Agenden und Replays und skaliert mit der
Kartengröße.

Die Engine liefert positive Kartenmarker über `counterDisplays` der bekannten
Karteninstanz. Dazu gehören Term- und Kludge-Marker auf ICE, Drip-Counter auf
Hardware sowie Bonus-, PDCA- und Wiederaufbaumarker auf gewerteten Agenden.
Die Hacker-Ortungszentrale zeigt ihren Trace-Vorrat als zweckgebundene Credits.
Die Tooltips dieser sieben Anzeigen nennen die Quelle, wie der Vorrat entsteht
und was sich beim Verbrauch oder Zugwechsel ändert. Die eigene Anzeige-ID
`trace_bit_counter_pool_asset` grenzt den nach jedem Trace wachsenden Vorrat
von anderen Trace-Credits ab.
Bei null entfällt das Badge. Die UI berechnet keine Raten oder Zugwechsel.
`features/cards/card-counter-display.test.tsx` prüft beide Spielersichten,
die drei Sprachen, das Zusammenspiel mit Verschleiß und die Zugfolge des
Mietkaufvertrags bis zur letzten Rate einschließlich Replay.

Eine gewählte ICE-Sorte aus `VisibleCard.selectedSubtypeLabel` erscheint als
eigenes Badge in derselben Fläche, etwa bei der Kalibrierstation. Das Badge
zeigt die aktuelle Einstellung direkt und erklärt sie über den lokalisierten
Wahl-Tooltip. Verdeckte Karten, erzwungene Kartenrückseiten und Vorschauen
zeigen dieses Zustandsbadge nicht. Die UI liest ausschließlich die aktuelle
Spieleransicht; neue Karten benötigen dafür keine eigene Sonderbehandlung.

Verschleißmarker (`strain`) kommen aus den gemeinsamen `counterDisplays`
der Engine und erscheinen als einzelne orange Marker neben den Stärkebadges.
Bis fünf Marker sind einzeln sichtbar; größere Mengen zeigen die genaue Zahl
mit einem Markersymbol. Der lokalisierte Tooltip erklärt −1 Stärke je Marker,
die Stärkeuntergrenze und Reparatur gemäß Kartentext. Markerzahl und effektiver
Stärkeabzug bleiben getrennt, da die Stärke bei null begrenzt ist. Der
Verschleiß-Tooltip erklärt für ICE und ICE-Brecher, dass alle Marker bei
späteren Stärkeerhöhungen weiterhin zählen, auch über die Untergrenze hinaus.
Das bestehende relative Stärke-Badge hat einen bedienbaren Tooltip mit
aktueller Stärke, Änderung gegenüber dem gedruckten Wert und, soweit
vorhanden, gedruckter Stärke, dem von der Engine ausgewiesenen überschüssigen
Verschleiß und der Stärke nach der Begegnung. Negative Gesamtstärken durch
andere Abzüge bleiben unverändert sichtbar. Dafür entstehen keine neuen
Badges; der Tooltip unterdrückt während seiner Anzeige den Karten-Tooltip.
Reparatur aktualisiert die Anzeige über die normale Spieleransicht. Die Regression
`features/cards/ice-strain-display.test.tsx` prüft die native Spundwand-Folge,
Reparatur, verdeckte Karten und DE/EN/FR aus beiden Spielersichten.
`features/cards/strength-modifier-tooltip.test.tsx` prüft die tatsächlichen
Pumpfolgen bei überschüssigem Prometheus-Verschleiß, relative ICE-Abzüge und
echte negative Brecherstärke in denselben Sprachen und Ansichten.

Der getrennte Wert `VisibleCard.encounterStrengthModifier` projiziert den
aktuellen, vom Engineowner gebundenen ICE-Begegnungsbonus. `CardView` zeigt
ihn mit ausdrücklicher Dauer, etwa „+4 diese Begegnung“, zusammen mit der
aktuellen Gesamtstärke. Währenddessen ersetzt diese Kombination das sonstige
Netto-Stärkemodifikatorbadge, damit der Bonus nicht als weiterer Summand
erscheint. Vorhandene Verschleißmarker bleiben sichtbar. Am Begegnungsende
entfällt der temporäre Wert; anschließend erscheinen die vergebenen Marker
und der aktuelle Nettoabzug. Die gleiche Regression prüft Lastregler,
Spundwand und ihre Kombination einschließlich des Stärkeschubendes.

## Spielmatte und Fortwahl

Die Spielmatte ist die einzige Darstellung des Spielfelds, auch im Replay und
beim Zuschauen. `BoardLayout` erkennt das Hochformat bis einschließlich 600
CSS-Pixel. Der Wechsel der Fenstergröße schreibt keine Einstellungen zurück.
Ältere Profile enthalten noch `fortColumns`, `handInfo` und
`resourceStripMode`. `profile-options.ts` nimmt sie an, das nächste Speichern
entfernt sie.
`ActiveServerGrid` verwendet in beiden Sichten die
Reihenfolge Archiv, F&E, HQ, numerisch sortierte Remotes. Die eigene Seite
liegt unten. Das ICE liegt vor dem Fort auf der Seite des Runners.
ICE 1 liegt am nächsten am Fort. Die Bildfläche dreht sich
90° nach links, Positionsnummern, Menüs und Textkarten bleiben aufrecht.
Die ICE-Nummer sitzt in beiden Sichten rechts oben mit gleichem Überstand
nach oben und rechts. Das Augensymbol für betrachtetes ICE steht darunter.
So bleibt die Rez-Kostenangabe der gedrehten Karte links oben sichtbar.
Die Fortreihe steht mittig, solange sie vollständig ins Fenster passt.
Archiv, F&E und HQ tragen je eine eigene Form, Farbe und ein eigenes Muster
sowie das gemeinsame `ZoneIdentityIcon`. Remotes zeigen ihre Nummer groß in
einem gestrichelten Rahmen. Die Farben stehen als `--fort-*` in `tokens.css`
und `theme.css`. Gelb bleibt dem laufenden Run und Violett dem Runner
vorbehalten.
Ein Fort besteht aus Überschrift, Root und einer Mauer mit Tor zum ICE.
Bei den zentralen Forts liegt hinter dem Tor der Stapel, also HQ-Karten
und F&E als Rückseiten (`FortPile`) oder die Vorschau der Ablage. Der Root
liegt dahinter und erscheint dort nur mit installierten Karten.
Die Mauern aller Forts stehen auf einer Linie. Forts mit mehr Inhalt wachsen
vom ICE weg. Aus Korp-Sicht stehen Fortname, Kartenanzahl und Einklappknopf
unter dem Fortinhalt, aus Runner-Sicht darüber. Aus Korp-Sicht verdeckt
inneres ICE die äußere Karte, damit Rez-Kosten und Nummer sichtbar bleiben.
Bei Überbreite bleibt der Anfang der Reihe erreichbar. Nur wenn die Reihe
horizontal scrollbar ist, erscheint darüber eine flache Scrollleiste.
Die Grifflänge entspricht dem sichtbaren Anteil der Fortreihe. Ziehen,
Wischen in der Fortreihe und Tastatur halten die Position synchron.
Der Fortname im
Run-Fenster führt per Klick oder Tastatur zurück zum aktuellen ICE oder
zum Root des angegriffenen Forts. Die übrige Kopfzeile des schwebenden
Fensters bleibt zum Verschieben nutzbar.
Bei verändertem Ziel oder ICE-Index rückt die aktuelle Position ins Bild.

Die Fortüberschrift wählt das Fort aus. Nur der eigene Run-Knopf in
`FortHeader` kann direkt einen Run starten. Er erscheint bei einem
verfügbaren Angebot und zeigt das Aktionssymbol nur bei einem Klickpreis.
Bei einem einzelnen Angebot startet der Knopf den Run einschließlich
eines möglichen Bonus-Runs. Auf Geräten mit grobem Zeiger bestätigt ein
zweiter Tipp auf denselben Knopf den Start. Bei mehreren Angeboten öffnet
der Knopf die Fortauswahl im Aktionsbereich. Die Fortzuordnung folgt
`serverTargetIdForAction`. Die Fortsetzung einer unterbrochenen Zahlung
bleibt im Aktionsbereich. Korp, Replay und KI-Beobachtung zeigen kein
Run-Symbol an den Forts.

Bis zu zwei installierte Karten stehen direkt im Fort. Ab drei Karten
öffnet die gezählte Vorschau einen Dialog mit allen Karten in der für die
Spielerseite sichtbaren Reihenfolge. Eine Pflichtwahl, deren Ziele im
Fortbereich eindeutig in einem Stapel liegen, öffnet diesen Stapel.
Die Vorschau zeigt eine bekannte Agenda vollständig im Vordergrund.
Ist keine Agenda bekannt, steht eine Karte mit sichtbaren Entwicklungsmarkern
vorn. Die Vorschau zeigt deren Anzahl als Zahl am Markersymbol. Verdeckte
Karten behalten ihre Rückseite. Die Reihenfolge im Dialog bleibt unverändert.
Die Vorschau selbst ist aus der Fokusreihenfolge ausgenommen.
Im Archiv steht die Anzahl der abgelegten Karten in der Überschrift.
Das Vergrößern-Symbol am Stapel und die Vorschaukarten öffnen die Ablage.
Der Dialog gruppiert alle offenen und verdeckten Karten getrennt mit
jeweiliger Anzahl. Die Korp kann in der Überschrift der verdeckten Gruppe
zwischen Details und Rückseiten wechseln. Der Runner sieht dort ausschließlich
anonyme Rückseiten.
Im Archiv enthält `server.root` weiterhin die sichtbare Ablage. Die Engine
projiziert installierte Archivkarten separat in `archivesInstalledRoot`
mit derselben Sichtfilterung wie in anderen Forts. Das nummerierte Angebot
entfernt auch dort private Aktionsbezüge. Die Anzeige trennt die beiden
Bereiche ohne Rückschlüsse aus dem Kartentyp.

Das Spielfeld gibt es in zwei Anordnungen, `boardView: tall | wide`. „Hoch“
ist die Vorgabe und stellt die Bezeichnungen über die Karten. „Breit“ stellt
sie daneben und braucht dadurch weniger Höhe. Formen, Farben, Reihenfolge und
Bedienung sind gleich. `BoardViewToggle` rechts in der oberen Spielerleiste
wechselt mit einem Klick, dieselbe Wahl steht in den Optionen. Im Hochformat
auf dem Handy gilt immer „Hoch“, und der Knopf entfällt (`useWideBoard`).
Replay und Zuschauer übernehmen die gespeicherte Wahl.

`FortColumns` und `CyberDeck` tragen in der breiten Ansicht `data-wide`. Alle
Abweichungen stehen in `wide-board.css`: Der Fortname steht links, der
Root eines zentralen Forts neben dem Stapel, „RIG“ und die Namen der Schächte
an der Seite. Die erste Zeile im Fortkopf behält auch ohne Run-Knopf
ihre Größe. Beim Phasenwechsel bleiben Symbole, Nummern und Beschriftungen
an derselben Stelle. ICE bleibt vor dem Fort. Bei automatischer ICE-Überdeckung
liegt es ab der zweiten Karte zu 66 % übereinander; ein fester Prozentwert
gilt unverändert. Das Rig darf höchstens 34 % der Fensterhöhe einnehmen und
verkleinert volle Karten lieber, als eine zweite Zeile zu beginnen.

Beide Ansichten zentrieren die Runner-Zonen und Forts je Zeile, auch nach
einem Umbruch. Aus Korp-Sicht stehen **Stack → Hand → Ablage** in dieser
Reihenfolge, auch auf dem Handy und im Replay. Der Stack zeigt die Anzahl. Die Hand zeigt Anzahl und Handlimit.
Beim Aufklappen erscheinen darunter bis zu 18 anonyme Kartenrückseiten
und gegebenenfalls die Anzahl weiterer Karten. Die drei Bereiche behalten
ihren Platz. Die Ablage öffnet die für die Korp sichtbaren Karten in
einem eigenen Dialog.

Die Runner-Zonen liegen in einem gemeinsamen Cyberdeck
(`CyberDeck.tsx`, `cyberdeck.css`). Seine erhöhte Kante mit der Rig-Überschrift
zeigt zum ICE, aus Runner-Sicht also nach oben und aus Korp-Sicht nach unten.
Programme, Hardware und Ressourcen haben je einen Schacht mit eigener Farbe,
die Programme zusätzlich eine MU-Anzeige. Ab 980 Pixel Zeilenbreite stehen
Stack, Ablage und aus Korp-Sicht die Hand als Stapel neben dem Rig, darunter
als kompakte Leiste. Die eigene Ablage öffnet sich wie die gegnerische in einem
Dialog. Beide Ablagedialoge verwenden `useDiscardLayout`. Die Kartenbreite
richtet sich nach der verfügbaren Breite und Höhe sowie der Kartenanzahl
je Gruppe. Alle Karten stehen ohne Überlappung im selben Maßstab bis zu
340 Pixel Breite. Wenn die Karten bei 144 Pixel Breite nicht mehr in die
Höhe passen, scrollt der Dialog vertikal. Die Überschrift kennzeichnet
die Ablage für alle Karten gemeinsam.
Bietet eine Karte darin eine Aktion an, ist der Stapel markiert.
Das Rig lässt sich nicht einklappen, weil es selbst Platz spart.

Vom ICE zum Runner folgen Programme, Hardware und Ressourcen. Deshalb
bricht das Rig aus Korp-Sicht nach oben und aus Runner-Sicht nach unten um.
Passen alle Schächte nebeneinander, stehen die Programme in der Mitte.

`rig-fit.ts` spart Platz in Stufen und nimmt die erste, die in Breite und
Höhe passt: volle Karten, gestaffelte Karten, Kartenköpfe mit Namen,
Namensschilder. Vor der nächsten Stufe verkleinert es die Karten bis auf 65 %
der Ausgangsgröße. Das eigene Rig
darf 40 % der Fensterhöhe belegen, das gegnerische 30 %, auf dem Handy sind es
80 %, weil dort ohnehin gescrollt wird. Eine einzelne Kartenreihe ist immer
erlaubt. Eine Karte mit Aktion bleibt so breit wie die übrigen und verschiebt
nichts. Sie leuchtet und trägt einen Aktionsknopf auf ihrem sichtbaren Teil.
Mauszeiger, Tastaturfokus, Auswahl oder ein geöffnetes Aktionsmenü holen jede
Karte vollständig nach vorn.

Ein Host bildet mit seinen gehosteten Karten und Ersatzteilen ein Modul, das
beim Umbruch und Verschieben zusammenbleibt. Gehostete Karten hängen an einer
durchgezogenen, Ersatzteile an einer gestrichelten Verbindung. Als
Namensschild zeigt das Modul nur deren Anzahl und öffnet sich bei Mauszeiger,
Fokus oder Auswahl. Hat eine enthaltene Karte eine Aktion oder ist sie
auswählbar, bleibt es offen. Zähler auf der Karte zeigt ein Namensschild erst,
wenn die Karte nach vorn kommt. `tests/e2e/netgrid-cyberdeck.spec.ts` prüft
Stufen, Erreichbarkeit, Module und Ablage in beiden Sichten.

Bei angedockten Aktionen zeigt die Spielmatte die Run-Steuerung im
Aktionsbereich.
Eine anstehende Auswahl verwendet die vorhandenen Auswahlkomponenten.
Die Firefox-Szenarien in `netgrid-fort-columns.spec.ts` und
`netgrid-desktop-hand.spec.ts` prüfen Fortfolge, Dialoge und Wechsel der
Fenstergröße.

## Eigene Hand am unteren Fensterrand

Die optionale Desktop-Hand zeigt im aktiven Spiel die Karten aus HQ oder
von der Runner-Hand am unteren Fensterrand. Im Spielfeld bleiben die gegnerische
Handanzeige und das HQ mit Kartenzahl, Root und ICE an ihren gewohnten Stellen.
Die eigene Hand verwendet in beiden Ansichten dieselben Menüs und Auswahlen.
Die am Brettende reservierte Höhe folgt der tatsächlichen Höhe der festen
Hand, damit die untersten Karten vollständig darüber gescrollt und angeklickt
werden können. Die Desktop-Hand zeigt einen flachen Fächer mit bis zu
sechs Grad Neigung. Seine Mitte folgt der gemessenen Mitte von `.boardPanel`.
Das gilt auch beim An- und Abdocken der Aktionen, beim Einblenden von
Sonderzonen und beim Ändern der Chronikbreite. Die Handkartenzahl bleibt
mittig in der durchgehenden Spielerleiste und übernimmt die Hervorhebung
der Hand bei einem Spielhinweis. Die Karten behalten ihre Stapelreihenfolge,
sodass jede sichtbare Kartenkante mit der Maus erreichbar bleibt. Der Aktionsknopf sitzt
mittig über der oberen Kante seiner Karte und folgt deren Neigung.
Das Menü öffnet direkt darüber.
Die Auswahlknöpfe bleiben im sichtbaren Kartenstreifen. Bei vielen Karten
bleibt der horizontale Abstand mindestens 38 Pixel. Überlange Hände lassen
sich horizontal scrollen.

## Karten mit Maus oder Finger anordnen

Im laufenden Spiel teilen sich Hand, Handfächer und die drei Rig-Reihen
des Runners die Bedienung über `useBoardCardRows`. Mit der Maus beginnt das Ziehen nach
sieben Pixeln horizontaler Bewegung, bei mehreren Zeilen auch vertikal.
Die übrigen Karten weichen aus und die markierte Lücke zeigt die Einfügestelle.
Erst das Loslassen innerhalb des Bereichs bestätigt die neue Anordnung.
Escape, Loslassen außerhalb und Fokusverlust brechen den Vorgang ab.
Kartenknöpfe für Aktionen und Auswahlen bleiben eigenständig bedienbar.

Auf Touchscreens lassen sich die eigene Hand (HQ oder Grip) und das eigene
Runner-Rig mit einem Finger sortieren. Das gilt unabhängig von der Fensterbreite
für die Hand im Spielfeld, den Handfächer und die Telefonansicht.
Wer die Karte 400 Millisekunden ruhig hält, sieht, wie sie sich anhebt
und einen Rahmen erhält. Die Karte folgt dem Finger
innerhalb ihrer Gruppe, im Rig auch über Zeilenumbrüche hinweg. Programme,
Hardware und Ressourcen bleiben getrennt. Angehängte Karten wandern mit
ihrem Host. Passt die Hand in der Telefonansicht oder im Fächer nicht
ganz ins Bild, scrollt sie am Rand weiter. Sofortiges Wischen scrollt
wie gewohnt.
Ein zweiter Finger oder eine vom Gerät abgebrochene Geste verwirft die
Vorschau. Die Browserprüfung steht in `netgrid-card-order.spec.ts`.

Die Darstellung folgt den [Reihen der Partie](../live-match/README.md#anordnung-von-hand-und-runner-rig).
Positionsangaben in Menüs folgen den sichtbaren Plätzen. Exemplarnummern
gleicher Karten beruhen auf der ursprünglichen Reihenfolge der aktuellen
Karten und wandern beim Verschieben mit. Ziele, Marker und gehostete Karten
bleiben an ihre Instanz gebunden.

## Kartengrößen im Spielfeld

Zwei Regler legen fest, wie groß Karten höchstens werden: „Spielfeld“ für
Forts, Archiv, Rig, Stack/Ablage und Spezialzonen, „Handkarten“ für die
Hand. Bei Platzmangel werden Karten von selbst kleiner, höchstens bis zur
lesbaren Mindestgröße von 65 % im Spielfeld und 60 % auf der Hand. Die
Spielmatte verkleinert auch die Fortspalten und ordnet bei Bedarf die Run-
und Einklappknöpfe unter dem Fortnamen an. Die Größe der Vorschau ist davon
unabhängig.
Die Einstellungen werden lokal gespeichert und gelten auch bei der
Wiedergabe für die dort verwendeten Spielfeldkomponenten.

`card-row-fit.ts` bestimmt bei der kleinsten erlaubten Größe die nötige
Reihenzahl und sucht in Schritten von fünf Prozentpunkten die größte
Größe mit derselben Reihenzahl. Nach jedem nötigen Umbruch darf die
Darstellung wieder wachsen. Für Gruppen zählen die tatsächlichen
Kartenplätze einschließlich gehosteter Gruppen. Überstehende Marker
belegen keinen eigenen Platz.

Bei unverändertem Layout behalten Forts, Rig und Ablagen ihre Position,
auch am unteren und seitlichen Scrollrand. Änderungen innerhalb eines
einzelnen Kartenplatzes wie Entwicklungsmarker, Auswahlknöpfe und
Kartenmenüs lösen keine neue Messung aus. Bei Änderungen an der Reihe
oder der verfügbaren Breite reserviert `card-row-fit.ts` die bisherige
Höhe während der Messung. Erst die endgültige Kartengröße bestimmt wieder
die Höhe. So verkürzt die kleinste Probegröße den Scrollbereich nicht.

Auf Handys im Hochformat zeigt die Spielmatte zwei Forts nebeneinander und
scrollt zu den übrigen. Die Karten füllen dort die halbe Breite. Sie
schrumpfen nicht, um alle Forts gleichzeitig unterzubringen.

Für die Größe der Fortspalten und die Scrollleiste zählt die
rechte Kante des letzten Forts. Hilfetexte von Markern im letzten Fort
öffnen sich nach links. Die Firefox-Prüfung in
`tests/e2e/netgrid-fort-columns.spec.ts` vergleicht die Positionen auch
beim Wechsel eines Fortstatus und prüft das Einfügen eines weiteren Forts.

Die Fortspalten auf der Spielmatte, der Handfächer und die Handyhand
bleiben einreihig. Reicht der Platz am Minimum nicht aus, bleiben
Überlagerung bzw. horizontales Scrollen verfügbar.

`CardView` hält Kartenbild und Setsymbol in derselben Bildfläche.
In den Fortspalten dreht sich diese Fläche für beide Spielseiten um
−90 Grad. Die Abstände und die Größe des Symbols beziehen sich auf das
hochkant gedruckte Bild. Spielzustand und Positionsmarken bleiben lesbar
zum Bildschirm ausgerichtet.

## Spielerleisten

Die sichtbare Spielerart folgt der konkreten Sitz-/Steuerungszuordnung,
nicht dem Anzeigenamen. Menschliche Konten werden niemals wegen ihres
Namens als Bot bezeichnet. Die eigene Perspektive behält „Du“. Bei einer
programmgesteuerten Seite wird der bekannte konkrete Bot bzw. die Rolle
verwendet, ohne fest eingebauten Runner für eine Korp-Seite. Artikel und
Possessivformen folgen Sprache und Rolle statt Namensendungen. Der
[Sprachvertrag](../localization/translatable-ui.md#computer-player-terminology)
führt die DE/EN/FR-Namen. Computer A/B bleiben bei Serien identisch, wenn
die Teilnehmer die Seiten tauschen. Ein sichtbarer Strategiehinweis bewertet
keine Spielstärke und bleibt von Startfreigabe und Diagnose getrennt
([Bot-Hinweise in der Deckauswahl](../deck-library/first-blood/deckauswahl.md)).

Das Decksymbol neben dem Porträt zeigt bei Maus- oder Tastaturfokus den
zugewiesenen Namen aus `PlayerView.deckMetadata.own.deckName`. Das gilt
auch nach einer Zufallsauswahl. Bei menschlichen Gegnern und bei
[ausgeblendetem gegnerischem Deck](options-defaults.md#ki-bei-spielstart) zeigt
`OpponentPanel` das allgemeine Seitensymbol. Decksymbol und Namenshinweis
entfallen. Die Startmeldung enthält keine Decknamen. Die Partiedetails nennen nur
das eigene Deck und, falls ausdrücklich sichtbar, das KI-Gegnerdeck. Die [Deckprojektion](../deck-library/local-file-deck-library-2026-05-07.md#decksymbole)
steuert die Sichtbarkeit bereits in der Serverantwort.

Jede Ansicht zeigt die gegnerische Leiste unter der Kopfzeile und die
eigene am unteren Fensterrand, auch bei KI gegen KI. Eine fixierte Hand liegt direkt darüber. Die Handkartenzahl
steht einmal in der Mitte der eigenen Leiste. Die Leisten können unabhängig von
der Handposition umbrechen. Sie übernehmen den Status beider Seiten,
Credits, Agendapunkte und den Zugriff auf gewertete oder gestohlene Agenden.
In beiden Leisten haben Credits einen goldgelben Hintergrund und
Agendapunkte einen blauen. Neben der aktuellen Punktzahl steht für jeden
zum Sieg benötigten Punkt ein Kästchen, im Standardspiel also sieben.
Erzielte Punkte füllen die Kästchen von links nach rechts grün. Über dem
Siegziel bleibt die tatsächliche Punktzahl sichtbar. Die Agendafarbe bleibt
beim Öffnen erhalten.
Ab einem Tag erhält die Tag-Anzeige des Runners oben wie unten einen roten
Hintergrund mit weißem Symbol und weißer Zahl. Bei null Tags gilt wieder
die normale Hintergrundfarbe.
Die Zugnummer steht direkt beim Namen der Seite am Zug, die übrigen
Aktionen bei den Aktionssymbolen. Spielerleisten und Aktionsbereich
verwenden `PlayerView.turnSerial + 1`. Jeder Seitenwechsel beginnt einen
neuen Zug. Die begrenzte Ereignisliste eignet sich nicht zum Nachzählen.
Die Leiste der Seite am Zug hat
einen hellgrünen Hintergrund und eine kräftige grüne Kante zum Spielfeld.
Bei einer Reaktion der Gegenseite bleibt die Farbe
bis zum tatsächlichen Zugwechsel auf derselben Seite. Am Desktop
sitzt der Schalter zum Schwebenlassen und Andocken rechts neben der
[Fensterhalttaste](#persönliche-fensterhalttaste) im Kopf des Aktionsfensters.
Beide folgen der Zuganzeige auch im Run. Symbol und Tooltip zeigen den
nächsten Modus. Auf dem Telefon entfällt der Moduswechsel.

Die kompakte Zug- und Entscheidungsanzeige steht im aktuellen Aktionsfenster,
beim geführten Run in dessen Überschrift und auf dem Telefon stets in der
festen `PhoneBoardBar` (auch bei geschlossener Hand und Auswahl). `turnDecisionHost` wählt genau einen sichtbaren Träger;
zusätzlich sichtbare Aktions- oder Runfenster wiederholen den Statuskopf nicht.
Der zweizeilige Kopf bleibt beim Scrollen im eigenen Bereich sichtbar. Die
erste Zeile trennt Zugseite und entscheidende Seite, die zweite Phase und
belegten Schritt. Farben ergänzen den Text. Im Run nutzt die Anzeige die
Breite des bestehenden Kopfes ohne eigenen Rahmen. Fortsymbol und Sprung
bleiben im Runfenster. `turnDecisionStatus` nutzt bestätigte Phase, Runposition,
eigene Auswahl und LegalActions statt Buttontext oder Halteeinstellung.
Der tatsächliche Entscheider kommt aus dem bestehenden `decisionOwnerSide`
des `MatchClockProvider`, auch im Uhrmodus `none`. Nur für dieselbe Match-ID,
betrachtete Seite und Matchversion akzeptierte Stream-Beobachtungen dürfen
den aktuellen Payload ersetzen. Eigene gleichzeitige optionale Angebote
bleiben als Reaktion erkennbar. Beim Run ohne ICE ist die Fortposition in der
Annäherungsphase der Runbeginn. Fort-only-Pass und Runner-Entscheidung vor
dem Zugriff teilen denselben Bewegungs-Timingpunkt; die bestätigte
Entscheidungsseite trennt sie. Das nachfolgende Movement-Rezfenster ist eine
Fortreaktion. Ein privates Access-Start-Angebot wird nur vom jeweiligen
eigenen Angebot näher bezeichnet; sonst bleibt die öffentliche Prüfung
neutral. Ohne bestätigten Clock-Owner keine ausschließliche gegnerische
Entscheidung aus fremden Optionen ableiten. Die alte generische
Serverpositionsbeschreibung ersetzt den neuen Fortschrittstext nicht.
Bei 821–1180 CSS-Pixel bleibt das angedockte Aktionsfenster mit direktem
Statuskopf im Seiten-Scrollcontainer (`overflow: visible`), zugleich bleiben
die eigene Scrollfläche ab 1181 und die schmalere Darstellung unverändert.
Wenn die Seite selbst scrollt, hält `GameScreen` die per Tastatur fokussierte
Aktion samt Fokusrahmen zwischen dem Statuskopf und der eigenen Spielerleiste
sichtbar. Bei Tab und Umschalt+Tab verschiebt sich der Ausschnitt nur so weit,
wie es die aktuellen Positionen der beiden Leisten erfordern.

In der Aktionsphase sehen beide Seiten „Aktionsphase › Aktion 1“ und
danach die jeweils nächste Aktionsnummer. Die Engine zählt verbrauchte
Aktionen je Zug in `turnActionsSpent`. Vor dem ersten Verbrauch fehlt das
Feld. Zusatzaktionen erhöhen den Vorrat und lassen die Zählung weiterlaufen.
Mehrere bezahlte Aktionen belegen entsprechend viele Nummern.

In der Aktionsphase zeigen beide Sichten bei null verbleibenden Aktionen
der Zugseite „Aktionsphase › Vor dem Zugende“. Maßgeblich ist der öffentliche
Aktionszähler der Zugseite, auch wenn die Gegenseite gerade entscheidet.
Eine zusätzliche Aktion führt wieder zu „Aktionen“. Ein laufender Run,
eine eigene Auswahl oder ein konkret belegter Zugende-Schritt haben Vorrang.
Die Gegenseite erfährt aus der Anzeige keine privaten Zugende-Angebote.

„Vor dem Zugende“ bezeichnet einen Schritt der Anzeige. Das
[Originalregelbuch](https://www.arasaka.de/content/introduction/playingrules/playingrules.html)
beschreibt die Aktionen beider Seiten und unter „End of Turn“ das Abwerfen.
Die [Errata, Gaining Actions](../../source/Netrunner%20Errata%201.70.md)
erlauben noch nach der letzten Aktion einen Aktionsgewinn. Siehe auch
[Rez nach der letzten Korp-Aktion](../engine/README.md#asset-upgrade-rez-nach-der-letzten-corp-aktion).

Gleichzeitig verfügbare eigene Reaktionen werden nicht als Ausschluss der
anderen Seite interpretiert. Setup und Spielende zeigen keine künstliche
Zugnummer. Die Anzeige besitzt keinen Ausblendschalter und keine neue Aktion.
Beobachtende Ansichten verwenden keine persönliche Anrede.

Bei Mensch gegen Bot steht die verfügbare Schaltfläche „Bot fortsetzen“
direkt unter derselben Zuganzeige. „Normal“ und „Verstärkt“ unterbinden
die automatische Fortsetzung und zeigen die Taste ohne die Wartezeit
des Automatikbetriebs, sobald kein Aktionshinweis mehr offen ist.
Jede Anforderung über diese Taste, einen Aktionshinweis oder einen
erneuten Versuch nach einem Fehler verwendet dann `single_step`.
Nur „Schnell“ bei ausgeschaltetem Fensterhalt erlaubt `until_human`.
Die [Tempoauswahl](options-defaults.md) bleibt beim Umschalten erhalten.
Im Run liegt sie außerhalb des verschiebbaren Kopfes, am Telefon in der
festen Leiste auch bei geschlossenem Aktionsmenü. Die Leermeldung entfällt,
eigene Reaktionen bleiben zugänglich. Die Schaltfläche nutzt die bestehende
Bot-Steuerung und ist keine LegalAction. Nur Bot gegen Bot behält die
separate Simulationssteuerung mit Tempowahl.

„Bot ist dran“ benennt die entscheidende Seite. Nach erfolgreichem Versand
von `advance_ai` ersetzt „Bot überlegt …“ mit einem blauen Lauflicht die
Schaltfläche. Bei manueller Auslösung geschieht das sofort, im Automatikbetrieb
erst nach 300 ms. Die Pause vor dem Versand zählt nicht mit. Die Anzeige
markiert die ausstehende Serverantwort und gibt keinen Rechenfortschritt an.
Bei reduzierter Bewegung bleibt der Balken statisch. Bis zur Antwort sind
weitere Bot-Schritte auch über den Aktionshinweis gesperrt. Ein neuer
Spielstand, ein Serverfehler, ein Sitzungswechsel oder der Verlust der
Verbindung beendet die Anzeige. Ein Layoutwechsel lässt sie bestehen.

Das schwebende Aktionsfenster ist wie die angedockte Desktop-Spalte
300 CSS-Pixel breit. Unter 316 CSS-Pixeln Fensterbreite bleiben auf beiden
Seiten je 8 CSS-Pixel frei.

Im aktiven Spiel erscheint der Run im selben schwebenden Aktionsfenster.
Weitere Aktionen stehen bei Bedarf darunter. Die Titelleiste verschiebt
das gesamte Fenster. Breite und linke untere Ecke bleiben beim Wechsel
in den Run und zurück sowie bei einer Änderung der Aktionszahl erhalten.
Beim ersten Anzeigen bestimmt die bisherige Platzierung diese Ecke. Nur Verschieben speichert die prozentualen
Abstände zum linken und unteren Rand. Das Fenster wächst zunächst nach oben.
Erreicht es den oberen Randabstand von 8 CSS-Pixeln, weicht die Unterkante
nur um die fehlende Höhe nach unten aus. Beim Schrumpfen kehrt sie an die
gewählte Position zurück. Erst wenn die gesamte Fensterhöhe bis auf je
8 CSS-Pixel Rand belegt ist, scrollt der Inhalt intern.
Die [Spielanleitung](../../wiki/Your-first-game.md#phones-tablets-and-desktops)
beschreibt die Bedienung.

Ab 1181 Pixeln Breite nutzt das Spielfeld auch die linke Spalte samt
Zwischenraum, sobald Aktionsdock und Seitenleiste leer sind. Bei schwebendem
Aktionsfenster ist das der Regelfall. KI-Steuerung, Agenda-Aktionen oder
Sonderzonen behalten bei Bedarf ihren Platz links. Die belegte Spalte ist am Fenster fixiert.
Beim Scrollen bleiben die angedockten Aktionen und das Run-Fenster
10 Pixel über der eigenen Spielerleiste. Ragt der Handfächer in die Spalte,
gilt der Abstand zu seiner Oberkante. Ohne beide bleibt der Abstand zum
unteren Fensterrand. Die Oberkante der Spalte folgt der sichtbaren Kopfzeile
und dem Beginn des Spielfelds unter Hinweisen oder Matchdetails.
Die Aktionen wachsen nach oben. Lange Inhalte scrollen im Aktionsfenster.
Aktionshinweise öffnen sich wie im Kartenmenü als Popover über den
Scrollbereichen. Ihre Position richtet sich nach der gemessenen Größe und
dem sichtbaren Fenster. Beim Scrollen im Aktionsbereich schließen sie sich.
Die eigene Leiste zeigt am Desktop auch die aktuelle
Auswahl oder Run-Position. Die Hilfetexte liegen über dem Handfächer.

`MatchClockProvider` versorgt beide Spieleruhren und die gemeinsame
Anzeige für Match- und Entscheidungszeit mit derselben Zeitbasis.
Die Angaben zur Gegenseite stehen auf breiten
Bildschirmen mittig. Die Uhren sitzen rechts, oben für die Gegenseite
und unten für die eigene Seite. Mauszeiger, Tastaturfokus oder Antippen
öffnen die Zeitdetails mit Partiedauer, laufender Entscheidung und
Spielerzeit. Bei Zeitlimit kommen Zeitkonto, Verbrauch und Restzeit
hinzu. Eine laufende Kulanz zählt nur für die entscheidende Seite zur
Zeit bis zum Ablauf. Ohne Spieleruhr zeigt `MatchClockCluster` Partie- und
Entscheidungszeit in der oberen Leiste.

Auf dem Handy im Hochformat ersetzt `PhoneBoardBar` die eigene Hand im
Brett und das Aktionsfenster. Sie reserviert ihre gemessene Höhe am
Brettende. Die Hand startet geschlossen. Bei einer erforderlichen Handwahl
öffnet sie sich vorübergehend. Der Knopf für die Entscheidung führt zur
Bestätigung. Der Rig-Knopf springt zu den installierten Runnerkarten.
Die Chronik enthält die Kartenvorschau. Replay und KI gegen KI verwenden
keine `PhoneBoardBar`.

Beim Zuschauen und im Replay gilt der eigene Spieltisch. Beide Ansichten
nutzen `SpectatorTable` mit `GameScreen`, `BoardField` und `MatchPanels`.
Handposition, Kartengrößen, Vorschau,
Chronikbreite und abgetrennte Fenster folgen den persönlichen Einstellungen.
Beim Zuschauen schreibt die Chronik für `observer` in der dritten Person.
Das Replay behält Zeitleiste, Perspektivwahl und Zustandsprüfung. Seine
Chronik folgt der gewählten Seite und dem aktuellen Wiedergabeschritt.
Verdeckte Hände erscheinen nur als Anzahl.

„Live-Zuschauen erlauben“ in den erweiterten Optionen gilt für öffentliche Partien
aller Spielarten und ist zunächst aktiv. Der Host legt es beim Erstellen fest.
Neuerstellung und Serie übernehmen die Wahl. Der Server speichert nur das
Verbot (`match.spectatorsAllowed: false`) und verweigert dann die
Zuschaueransicht. Die Partie bleibt mit dem Hinweis „Ohne Zuschauer“ in der
Spieleliste, die Lobby zeigt ihn auch dem Gast. Private Partien haben nie
Zuschauer.

## Replay-Freigabe

Der Spielzugang, die Erlaubnis zum Live-Zuschauen und die Replay-Freigabe
sind unabhängig. Ohne gespeicherte Wahl ist die Partie öffentlich und
andere dürfen live zuschauen sowie nach dem Ende das Replay ansehen und
herunterladen. Das sind Voreinstellungen für neue Partien. Sie starten keine
Wiedergabe und ändern keine bestehenden Partien.

Die Spielstarteinstellungen speichern die eigene Wahl im Konto oder bei
Gästen im Browser. `visibility` enthält den Zugang für Partien zwischen
Menschen, die Sichtbarkeit von KI-Partien, die Zuschauererlaubnis und die
eigene Replay-Freigabe. Die PIN wird nicht gespeichert. Für Erstellen und
Beitreten gilt dieselbe persönliche Replay-Wahl. Die wirksame Freigabe
einer Partie überschreibt diese Wahl nicht. Die Lobby zeigt den Zugang
als Kennzeichnung und die Replay-Berechtigung in einem eigenen Satz.
Der Host wählt beim Erstellen, der Gast beim Beitritt. Bei zwei Menschen
bestimmt `sharedReplayAccess` die restriktivere Stufe für die gesamte Serie.
`private` erlaubt nur Beteiligten Zugriff, `view` erlaubt anderen die Ansicht,
`download` zusätzlich Replay-Export und Spielprotokoll. Fehlt die Freigabe in der
Serveranfrage oder in der gespeicherten Partie, gilt `private`. Private Einladungen bleiben
privat. Bei Spielen mit KI entscheidet der Host. Der Gast sieht die
wirksame Stufe vor dem Beitritt, beide sehen sie in der Lobby. Verlässt der
Gast die Lobby, verfällt seine Zustimmung.

Der Server prüft jeden Abruf. Beteiligte weisen sich über die Kontobindung
zur Partie oder über Spielseite und Sitzung aus. Die Ergebnisansicht
übergibt die Sitzung nur im Speicher an die Replay-Seite, der Abruf nutzt
den Authorization-Header. Öffentliche Ansichten und Downloads verwenden
die Zuschauerprojektion ohne verdeckte Karten, private Ereignisse oder
Zufallsprotokoll. Ein Perspektivwechsel erweitert den Zugriff nicht.
Die Sperre für Downloads gilt für die Export-Endpunkte. Bereits zur
Anzeige übertragene Daten können im Browser gespeichert werden.

## Neue Installationen

Unter Optionen → Darstellung → Kartenvorschau und Markierungen lässt sich
„Neue Installationen hervorheben“ ein- und ausschalten. Der Regler legt die Dauer von 1 bis 30
Sekunden fest. Die Voreinstellung ist aktiv und beträgt 10 Sekunden.
Der goldene Rahmen verblasst an jeder neu installierten Karte im Root, in
der ICE-Reihe und im Rig unabhängig von den übrigen Karten. Bei reduzierter
Bewegung bleibt der Rahmen für diese Zeit statisch.

`BoardField` vergleicht aufeinanderfolgende Spielersichten. Der erste Stand
nach dem Beitritt bildet die Ausgangslage. Verdeckte Karten werden nur über
die sichtbaren Plätze zugeordnet. Das Archiv unterscheidet den installierten
Root vom Ablagestapel. Die Markierung beeinflusst weder Bedienung noch
Bot-Tempo. Sie ist unabhängig von der Hervorhebung aufgedeckter Karten und
den Aktionshinweisen. Die [Spielanleitung](../../wiki/Your-first-game.md#adjust-the-display-during-a-game)
beschreibt die Einstellung.

## Spielbare Handkarten

Unter Optionen → Darstellung steuert „Spielbare Handkarten hervorheben“ einen
kräftigen, 4 Pixel breiten grünen Rahmen ohne Transparenz an eigenen
Karten aus HQ oder von der Runner-Hand. Die Option ist zunächst aktiv und
liegt mit den übrigen lokalen Anzeigeoptionen in
`netgrid.gameplaySettings.v1`. Sie verändert keinen Match-State.

Die Markierung verwendet dieselben angebotenen Kartenaktionen wie das
Handkartenmenü: Mindestens eine `install_card`-, `play_event`- oder
`play_operation`-Aktion muss die Karte als Quelle binden. Kosten, Timing und
Ziele werden ausschließlich von der Engine bestimmt. Zielreferenzen fremder
Aktionen oder reine Reparatur-/Abwurfentscheidungen markieren eine Karte
nicht als spielbar. Bei gesperrten Eingaben entfällt der Rahmen. Kartenbilder,
Textkarten und Kompaktkarten verwenden dieselbe Darstellung; Auswahlrahmen
behalten Vorrang. Der zugängliche Kartenname ergänzt den lokalisierten Hinweis
„Jetzt spielbar“. Ablagezonen, installierte Karten und gegnerische Karten
erhalten diese Handkartenmarkierung nicht.

## Reihenfolge im Aktionsbereich

Die unterste Schaltfläche ist für häufige Folgeaktionen vorgesehen.
`orderedActionGroups` in `app/action-board/run-actions.ts` sortiert die
bereits gruppierten Angebote für die Aktionsliste und das Runfenster.
Maßgeblich sind Aktionstyp, sichtbare Kosten, Stärke und die von der Engine
angebotenen Folgen. Die Reihenfolge ist eine Bedienhilfe. Sie löst keine
Aktion aus. Die ursprünglichen LegalActions, Zahlenreihen, Auswahloptionen
und Kartenmenüs bleiben erhalten.

- Bei Korp und Runner steht ein vorzeitiges Zugende oben. Unten folgen
  Karte ziehen und als letzte Aktion einen Credit nehmen. Bei aufgebrauchten
  Aktionen rückt das angebotene Zugende nach unten.
- Im Run stehen Abbruch und das Auslösen offener Subroutinen oben, danach
  Warnungen wie das Stärken eines unpassenden oder bereits starken Brechers.
  Ein passendes Stärken steht unter den übrigen Alternativen. Einzelne
  Brechaktionen stehen absteigend nach Subroutinennummer darunter. Dadurch
  bleibt die kleinste angebotene Nummer unten. Nach dem letzten Brechen
  folgt das angebotene Passieren. Bei gleichem Rang und Ziel bleibt die
  Angebotsreihenfolge erhalten.
- Der ICE-Text und die Hinweise stehen über den Aktionen. Ab 1181 Pixel
  Breite zeigt die angedockte Leiste bei einem neuen Angebot die untere
  Folgeaktion auch in einer langen Liste. Die grüne Kante kennzeichnet den
  Knopf. Bleiben nur Gefahren oder Warnungen, bleibt an der gewohnten
  Klickposition Platz frei. Manuelles Scrollen und Tastaturfokus bleiben
  während desselben Angebots erhalten.

Die Tests in `encounter-choice-presentation.test.tsx` prüfen die gerenderte
Reihenfolge mit nativen und nummerierten Angeboten. Für die Mausprüfung in
Firefox dieselbe Position im angedockten Fenster bei normaler Höhe und mit
scrollender Aktionsliste verwenden. Nach Stärken, Brechen von Subroutine 1
und 2 sowie Passieren muss der Klick jeweils die passende Aktion treffen.
Ohne bezahlbare Alternative darf dort kein Knopf zum Auslösen liegen.

## Kartenaktionsmenüs

Das Kartenmenü erhält seine berechnete Breite vor `showPopover()` und vor
der ersten Höhenmessung. Sonst kann WebKit am rechten Bildschirmrand die
Grid-Zeilenhöhe einer vorläufig sehr schmalen Darstellung behalten, obwohl
der Text nach der Positionierung wieder in eine Zeile passt. Die
Touch-Mindesthöhe bleibt erhalten; längere Texte bestimmen ihre Höhe selbst.

Wenn „Scoren“ verfügbar ist, steht es direkt am Aktionsknopf. Öffnet sich
das Menü nach unten, steht „Scoren“ ganz oben, bei Öffnung nach oben ganz
unten. `CardActionsPopover` richtet die Reihenfolge auch bei einem Wechsel
der Öffnungsrichtung nach der gemessenen Position aus. Die übrigen Aktionen
behalten ihre Reihenfolge.

Bei einer Mengenwahl stehen Quelle, Effekt und gemeinsame Kosten einmal
über den Zahlen. Jede Zahl löst die zugehörige unveränderte Aktion aus.
Die Auswahl übernimmt nur angebotene Werte, auch bei Lücken und bei einem
Minimum über null. Variable Preise stehen an der jeweiligen Zahl. Bei
„Einmal einschalten, bitte“ zählt der tatsächlich angebotene reduzierte
Rez-Preis. Das Kartenmenü zeigt den Namen als Überschrift. In der
Aktionsliste kann die ausgewählte Karte schon in der Überschrift stehen.

`action-board/amount-actions.ts` gruppiert nach Quelle, Timing, Version,
Fähigkeit, Ziel, Kosten und übrigen Bindungen. Für einen neuen Effekt
benennt die Präsentation den Mengenparameter und die davon abhängigen
Ergebnisfelder. Bei mehrdeutigen Werten bleiben Einzelangebote erhalten.
Das Menü, die Liste und das Runfenster verwenden `AmountActions`.
Die Zielanzeige kommt aus `boardCardActionLabel` mit `amountTarget`.

| Mengenwahl                                               | Kartenbeispiele                                                             |
| -------------------------------------------------------- | --------------------------------------------------------------------------- |
| Karten oder Hirnschaden gegen Credits                    | Technologieausverkauf, Her mit dem ’Drine                                   |
| Tags entfernen                                           | Spurenverwischung, Körper-Upgrade, Danshis Zweitidentität                   |
| Credits einlagern oder entnehmen                         | Geschützte Reserven, Belegschaftskasse                                      |
| Marker auf einem bestimmten Ziel                         | Isolierte Partitionen, Notverschaltung, Generalüberholung                   |
| Hardware oder zusätzliche Züge                           | Stromnetzüberlastung, Corporate Guard®-Zeitarbeiter                         |
| Stärke, Trace-Limit, Marker oder Subroutinen beim Rezzen | Digiconda, Lenkrakete, Deus ex Machina, Torhüter, Essensschlacht, Sandsturm |
| Stärke gegen Credits und künftige Aktionen               | Steter Tropfen                                                              |

Reine numerische Folgefragen wie bei Videorechte und lady@butterfield.bm
verwenden die vorhandene Frage und die ursprünglichen Options-IDs. Bei
Priorität: Totalschaden, Microtech-KI-Schnittstelle und Verschleierte Festung
liefert die Engine der entscheidenden Seite auch die sichtbare Quelle.
Moduswechsel, Ersatzzahlungen, verschiedene Ziele und die Verteilung auf
mehrere Quellen behalten ihre eigenen Entscheidungen. Die Regressionen
stehen in `features/actions/amount-actions.test.tsx`,
`features/game-board/hand-card-action-targets.test.tsx` und
`features/game-board/run-card-language.test.tsx`.

Das Papierkorbsymbol an einer Karte folgt den Angeboten der aktuellen
Spielersicht. `action-board/trash-targets.ts` ordnet einer gewählten Quelle
und dem Zielexemplar genau eine Aktion zu, etwa bei „Hat noch Restwert“.
Die Korp kann eine eindeutig angebotene Ressourcenaktion direkt am Rig
auslösen. Gibt es mehrere Zahlungs- oder Zielvarianten, bleibt die Auswahl
im Menü. Das Symbol gehört zur Aktionsfläche, damit das Menü bis zum Klick
geöffnet bleibt.

Bei einer Kartenauswahl markiert der Papierkorb die zu trashenden Karten.
Ein Haken hebt die Markierung auf. Anzahl, Reihenfolge und Bestätigung
verwenden die gemeinsame Feldauswahl, auch für Handkarten des Runners.
Bei verdecktem ICE zählen nur das öffentlich angebotene Fort und die Position.
Smiths Pfandhaus bietet eine einzelne Entscheidung an. Ein Klick auf das
Ziel bestätigt sie direkt, die Ablehnung bleibt im Aktionsbereich.
Schützen, Behalten und Zurückholen verwenden eigene Auswahlzeichen.

`apps/web/app/action-board-ui.ts` bündelt die öffentlichen Exporte. Die
Implementierung liegt in `apps/web/app/action-board/`. Die Module dort
importieren einander direkt. Für das Kartenmenü und die Aktionsliste
verwenden `card-menu.ts` und `run-label.ts` dieselben Zieltexte aus
`targets.ts` und `installed-actions.ts`. Wartungen zeigen alle gewählten Ziele.
Beim Programmtausch unterscheidet die sichtbare Position gleichnamige
Exemplare innerhalb derselben Zone.

`choice-prompt.ts` formuliert die Frage. `choice-option.ts` ordnet die
Antworten anhand des Auswahltyps den Fachmodulen `option-*.ts` zu.
Installationen aus dem Reservehandel und nach dem Ziehen verwenden
dieselbe Darstellung für Ziel und Kosten. Dafür übergeben sowohl
`LegalActionsPanel` bei der Optionswahl als auch `CardChoicePanel` bei der
Kartenwahl die aktuelle `PlayerView` an `choiceOptionPresentationLabel`.

Bei „Wir bauen das Netz neu“ zeigt das Spielbrett beiden Seiten nach jeder
Platzierung die neue ICE-Reihenfolge. Ausgewählte ICE warten bis zu ihrer
Platzierung in einer eigenen Reihe. Die Frage nennt das aktuelle ICE in
der Kartensprache. Position 1 liegt ganz innen. Ein erneutes Einfügen an
derselben Position verschiebt das bisherige ICE und alle weiter außen
liegenden ICE um eine Stelle nach außen.

Für die Forts und die Warteschlange nutzt `ActiveServerGrid` die
Anordnung aus `PlayerView.iceRedistribution`. Sie verweist ausschließlich
auf Karten der jeweiligen Spielersicht. Verdecktes ICE behält dort seine
anonyme Referenz. Die Engine verwendet dieselbe Berechnung für Darstellung,
Zielangebote und endgültige Verteilung. Erst nach der letzten Platzierung
entfernt sie Verschleiß und bietet gegebenenfalls den vergünstigten Rez an.

Bei einer optionalen ICE-Installation nach einer Agendawertung zeigt
`LegalActionsPanel` für `corp_scored_ice_install` mit `minSelections = 0`
„Kein ICE installieren“ vor den Zielen. Die leere Auswahl beendet die
Installation und lässt die Agendawertung bestehen.

Offene Runner-Ersatzteile erscheinen auf beiden Seiten neben ihrer sichtbaren
Quelle im Rig. Die Verbindung folgt `programReserve.sourceCardId`. Der
Spezialzonenstreifen zieht nur tatsächlich zugeordnete Teile ab. Offene ICE-Ersatzteile
stehen unter der bekannten Quelle im Fort oder im Punktebereich. Fehlende
oder verdeckte Quellen führen zu keiner sichtbaren Zuordnung. Alle Teile bleiben
inaktiv in `setAside`, zählen weder im Rig noch für MU und behalten ihre
angebotenen Aktionen und Kartenvorschau. `CardView` kennzeichnet bekannte
Karten mit `programReserve` oder `iceReserve` durch eine feine Schraffur
und ein Zahnrad im gemeinsamen `CardBadgeLayout`. Erzwungene Rückseiten
und Vorschauen bleiben frei. Die Kennzeichnung endet mit der Bindung.
Beim Bereitstellen zeigt die
Menüzeile direkt das Ziel samt Kopienposition und gegebenenfalls Material.
Tooltip und zugängliche Beschriftung enthalten die ganze Aktion.
`reserve-trade-presentation.test.tsx`, `program-reserve-presentation.test.tsx`
und `spare-part-memory-presentation.test.tsx` prüfen diese Darstellung.

Die Virenpipeline bietet „Pipe-Counter erzeugen“ in der Runner-Aktionsphase
auch bei den Grundaktionen an. Beide Zugänge verwenden dasselbe Angebot
`convert_socket_set_to_pipe_counter` der Engine. Im Run bleibt die
Umwandlung an die dort erlaubten Zeitfenster gebunden.

Für die erste passende Grundentwicklung mit aktiven örtlichen Bonusquellen
zeigt das Zielkartenmenü unmittelbar die normale Entwicklung und die
bezahlbaren Engine-Varianten mit Quellenname, Markermenge und Gesamtkosten.
„Entwickeln +1“ und „Entwickeln +2“ nennen die Gesamtzahl der neuen Marker.
Die zweite Zeile nennt die verwendete Quelle. Bei mehreren Kopien stehen
die Rootpositionen hinter dem gemeinsamen Namen. Der Tooltip beschreibt
die vollständige Wirkung und nennt jede gewählte Kopie einzeln. Aktionsliste
und Menü verwenden dieselbe Präsentation. Das äquivalente ungebundene
Entwicklungsangebot wird auf diesen Oberflächen ausgeblendet, solange
vorgebundene Varianten vorhanden sind; jede sichtbare Auswahl sendet ihre
unveränderte LegalAction. `features/game-board/normal-advance-menu.test.tsx`
prüft das gerenderte Menü, die Liste, exakte native und nummerierte Ausführung
sowie die Chronik in DE/EN/FR aus beiden Sichten. Den Regelablauf führt
[Entwicklungsmarker platzieren](../card-rules/advancement-counter-placement.md#erster-grundaktionsschritt-im-fort).

`features/cards/CardActionsPopover.tsx` zeigt die angebotenen Aktionen und
sendet beim Ausführen dieselbe `LegalAction`. Kurze
Beschriftungen nennen die Aktion und wiederholen den Namen der Karte, auf
der das Menü geöffnet wurde, nicht. Diese Regel gilt zentral für alle Sets
und auch für neue Karten. Modus, Menge, fremde Ziele und Kostenvarianten
bleiben unterscheidbar; der Tooltip erklärt den
vollständigen Effekt. Einmal durchwischen verwendet „Ziehe 3 Karten“ beziehungsweise
„Bereinigen: Korp“, einen Fortnamen oder Fort und ICE-Position. Die
Darstellungsangaben stammen aus der eigenen Engine-Aktionsprojektion;
verdeckte ICE-Namen bleiben auf die Korp-Ansicht begrenzt.

Bei der ICE-Installation aus HQ zeigt das Kartenmenü jedes Fort einmal mit
den angebotenen Kosten. Gibt es wie bei „Stichprobe“ mehrere Positionen für
dasselbe Fort, öffnet der Pfeil die Positionswahl. Position 1 liegt ganz innen.
Die Nummern folgen `payload.iceInstallIndex` plus eins. Die Auswahl sendet
die ursprüngliche Aktion, „Zurück“ kehrt zur Fortwahl zurück. Ein einzelnes
Angebot ist sofort ausführbar, auch für ein neues Remote. Die Aktionsliste
und die zugänglichen Namen der Positionsknöpfe nennen Fort und Position.
`app/spot-check-presentation.test.tsx` prüft die Fortwahl mit nativen und
nummerierten Angeboten in DE/EN/FR.

Bei mehreren Zahlungen für dieselbe Programminstallation wählt der Runner
zuerst Installationsart und Ziel, dann die Zahlung. Eine einzige angebotene
Zahlung bleibt direkt ausführbar. Bei gleichen Karten nennt die Überschrift
den gemeinsamen Namen. Die Zeilen zeigen pro verwendeter Kopie die Markierung
aus dem Rig und den Betrag, etwa „#1: 1 Bit + #2: 1 Bit“. Der Tooltip nennt
die vollständigen Kartennamen. Die Zuordnung folgt den Instanzen in
`runnerInstallPaymentSourceIds` und den zugehörigen Beträgen in
`runnerInstallPaymentSourceAmounts`. Die Reihenfolge der Zahlungsquellen
bestimmt keine Kartennummer. Erst die Wahl einer Zahlung sendet die
unveränderte Aktion.

Gleichnamige Hosts tragen dieselben Nummern wie im Rig. Beide Spielersichten
zeigen auch die Gäste eines gehosteten Daemons unter ihrem direkten Host.
Beim Programmtrash bietet das Handmenü die allgemeine Installation und
den Austausch in einem bestimmten Daemon an. Die Überschrift nennt die
Aktion mit dem Namen der Handkarte, etwa „Sukkubus installieren“.
Bei der allgemeinen Auswahl mit fehlenden Rig-MU bestimmt die Markierung
direkter Gäste eines einzelnen angebotenen Daemons das Austauschziel.
„Auswahl leeren“ hebt diese Zuordnung wieder auf. Die Feldauswahl und der
Kartendialog zeigen das Ziel und lesen aus `programInstallMemory` den Bedarf
und den Beitrag der Karten an diesem Ziel. Eine unzureichende Auswahl zeigt
die noch fehlenden MU und sperrt die Bestätigung. Bei Pflichtbedarf und
erlaubter leerer Auswahl bricht „Nicht installieren“ die Installation ab.
`features/cards/card-action-install-menu.test.tsx` prüft native und nummerierte
Angebote, die Abbuchung, verschachtelte Hosts und die Chronik in DE/EN/FR.

Öffnet die Engine nach der Installation `unique_cleanup`, wählt der Spieler
die **verbleibende** Kopie. Das Feld nennt Karte und Regelformat. Es zeigt
für Runner-Kopien die Nummern aus dem Rig und bei gehosteten Karten auch
den direkten Host mit seiner Rig-Nummer. Die Auswahl im Feld und auf dem
Brett ist dieselbe. Erst die Bestätigung übermittelt sie. So bleibt die
[Unique-Regel](../deck-library/format-validation.md#unique-während-des-spiels)
auch nach einem abgebrochenen Programmtausch erkennbar.
`features/actions/unique-hosted-program.test.tsx` prüft die Virenpipeline
in Afrit #3 und #5 in Revised Constructed und Unlimited.

Überlastungsfähigkeiten mit Creditgewinn und anschließendem Run, etwa
Vorschuss, bündeln ihre angebotenen Fortvarianten in zwei Menüstufen. Die
erste Stufe bietet die normale Creditaktion und den reinen Navigationseintrag
„Run starten“. Erst die Zielstufe zeigt Wirkung, Aktions- und Überlastungskosten
sowie Fortsymbole; die deutschen Zielzeilen nennen HQ, F&E, Archiv oder die
nummerierten Remotes. Die Bündelung liest strukturierte Aktionsdaten und
kanonische Fähigkeitsbindungen, keine Kartennamen oder Autorenlabels.
Jede Zielzeile behält ihre konkrete LegalAction. Öffnen und Zurücknavigieren
zahlen nichts und erzeugen keine Engine-Choice. Enter/Klick und Pfeil rechts
öffnen die Zielstufe; Zurück, Escape und Pfeil links kehren mit Fokus zum
Navigationseintrag zurück. Ein neues Angebot mit anderer StateVersion verwirft
die alte Zielstufe. `features/cards/card-action-run-menu.test.tsx` und
`tests/e2e/prepaid-run-menu.spec.ts` prüfen native und nummerierte Angebote,
DE/EN/FR, unveränderte Ausführung, Replay, beide Chroniksichten, Tastatur,
gesperrte Ziele und schmale Bildschirme.

Run-Preps mit vorgebundenem Fort zeigen im Kartenmenü das konkrete Ziel,
etwa „Run auf HQ“ oder „Run auf R&D“. Die vollständige Wirkung bleibt im
Tooltip; Aktions- und Creditkosten behalten ihre eigenen Badges.
`features/game-board/hand-card-action-targets.test.tsx` prüft dafür die beiden
nativen und nummerierten Angebote von Nur noch eine Datei in DE/EN/FR.

Installationen vor einer ICE-Begegnung beziehen Quellen-, Programm- und
Hostnamen aus bekannten Karten der aktuellen PlayerView in der
gewählten Kartensprache. Aktionsliste und Runfenster verwenden denselben Formatter;
Installations- und Programmtrashvarianten sowie Kosten bleiben erhalten.
`app/pre-encounter-install-presentation.test.tsx` prüft Wechselschacht und
Störenfried in DE/EN/FR mit nativen und nummerierten Angeboten bei englischer
Kartensprache sowie fehlende Quellenbindungen.

Aktionsverben folgen der Oberflächensprache, eingebundene Kartennamen der
Kartensprache. Kartenspezifische Zuordnungen
verwenden die kanonische Capability-ID in der gemeinsamen Aktionspräsentation.
`app/card-context-action-labels.test.tsx` prüft dafür die beiden Makler-Aktionen
mit echten nativen und nummerierten Angeboten im gerenderten Kartenmenü und
in der Aktionsdarstellung in DE/EN/FR bei englischer Kartensprache.
Die deutsche Capability-Zuordnung enthält alle veröffentlichten
`capabilityText.actionLabel`-Einträge. Die katalogweite Regression in
`i18n/card-capability-action-translations.test.ts` bindet jeden Eintrag an
seinen deutschen CardSpec-Text; strukturierte Mengen und Ziele behalten
ihre vorrangige gemeinsame Darstellung.

Alle aktiven Zonen einschließlich HQ, Hand, Ablage und Archiv binden ihre
Kartenmenüs über `useBoardCardActionLabel(view)` an `boardCardActionLabel`.
`runAwareActionButtonLabel` verwendet für die Aktionsliste denselben
ICE-Zielformatter. Er löst `payload.targetCardId` und beim Subroutinenbruch
`payload.iceId` ausschließlich in den `view.servers[].ice` auf.
Öffentlich gebundene Ziele mit `targetServerId` und dem 0-basierten
`targetIceIndex` verwenden dieselbe Präsentation. Dies gilt auch für
Messungen unbekannter ICE; die Darstellung ermittelt keinen verdeckten
Instanznamen. `app/prepared-ice-presentation.test.tsx` prüft diese nativen
und nummerierten Angebote einschließlich parametrierter Wirkung und Preis.
Installationsbindungen mit `payload.selectedCardId` führen zusätzlich den
öffentlichen `selectedTargetServerId` und die 1-basierte
`selectedTargetIcePosition`; der Formatter verwendet diese gebundene Position
auch bei verdecktem ICE mit anonymisierter View-ID. Die Zielfelder stammen
aus den gewöhnlichen Engine-Installationsangeboten. Die Darstellung ergänzt
Fort, 1-basierte ICE-Position und den bekannten Zielnamen in der Kartensprache.
Ein bereits im Aktionstext enthaltener Zielname wird nicht wiederholt.
Unbekanntes ICE erhält nur seine öffentliche Position, ohne Titelauflösung.
Bekanntem ICE muss ein sichtbarer Name zugeordnet sein; eine fehlende Bindung
scheitert ausdrücklich. Strukturierte Rezvarianten bleiben auch bei identischem
Ziel unterscheidbar. Autorenlabels werden dafür nicht als Datenquelle geparst.
Operationen mit `traceSuccessTargetCardId` verwenden in Handkartenmenüs und
Aktionslisten denselben Ressourcenziel-Formatter. Bekannte Ziele zeigen ihren
lokalisierten Namen und bei gleichen Kopien den vorhandenen Instanzmarker.
Verdeckte Ressourcen zeigen nur ihre nummerierte öffentliche Slotposition.
Fehlende Ziele oder Slotbindungen scheitern ausdrücklich. Die Menüregression
prüft beide nativen Angebote und das nummerierte Matchangebot in DE/EN/FR;
private Ressourcenidentitäten werden dafür nicht aufgelöst.
Operationen mit der strukturierten Effektkennung
`rez_installed_ice_with_credit_reduction` benennen unmittelbar den ausgeführten
Rez, beispielsweise „Rezzen: HQ ICE 1 · Bastion“. Die Aktionsliste verwendet
dieselbe Form. Der gemeinsame Rez-Formatter erhält X-, Untertypen- und
Rabattvarianten; das Ziel folgt ohne Klammern. Eine fehlende installierte
Zielbindung scheitert ausdrücklich.

Dies gilt unabhängig von Karte und Set, auch für neue Operationen mit
On-play-Zielen. Kartenautoren liefern die Zielbindung über die Engine;
kartenspezifische UI-Sondertexte sind dafür nicht erforderlich. Der reine
`contextualCardActionLabel` besitzt keine Spieleransicht und darf den
gemeinsamen Formatter in solchen Menüs nicht ersetzen.
`features/game-board/hand-card-action-targets.test.tsx` rendert die echten
Handkartenmenüs mit nativen und nummerierten Einmal einschalten, bitte-Angeboten in
DE/EN/FR und prüft Zielnamen, Positionen, Rezvarianten, unbekannte Ziele und
unveränderte Aktionsdaten. Neue zielgebundene Karten erhalten eine entsprechende
Regression am tatsächlich genutzten Menü; ein isolierter Labeltest genügt nicht.

Installierte Icebreaker verwenden für Stärkeschübe und Brüche ebenfalls diesen
Zielformatter, gebunden an `payload.iceId`. Einzel- und Gruppenbrüche nennen
die strukturierten Subroutinennummern; ein eigener Überlastungspreis ergänzt
den Aktionsmodus. Kartenmenü und Aktionsliste zeigen denselben Text ohne den
eigenen Kartennamen. `app/crowbar-chronicle.test.tsx` prüft das gerenderte Menü
in DE/EN/FR mit nativen und nummerierten Angeboten.

Die gemeinsame Liste begrenzt ihre Höhe auf acht tatsächlich gemessene
Aktionszeilen und den sichtbaren Bildausschnitt. Weitere Aktionen bleiben
scrollbar erreichbar. Tooltips erscheinen bei Zeigerkontakt oder Tastaturfokus
im nativen Popover-Top-Layer innerhalb des sichtbaren Bildausschnitts und
werden beim Scrollen geschlossen. Diese Mechanik gilt für alle Karten.

Überlastungskosten erscheinen in Runfenster, Aktionsliste und Kartenmenü als
kompaktes bernsteinfarbenes Badge mit demselben Schraubenschlüssel wie der
Kartenzustand. Nur bei mehreren Quellen kommt die Anzahl hinzu. Der
lokalisierte Volltext „Quelle überlasten“ bleibt im Aktions-Tooltip bei
Zeigerkontakt und Tastaturfokus sowie als zugängliche Beschreibung erhalten;
Credit- und Aktionskosten bleiben separat sichtbar. Die Darstellung liest
ausschließlich die angebotenen Kosten und verändert die LegalAction nicht.

Fortübergreifende ICE-Reparatur (`remove_all_counters_from_own_ice`) bündelt
die Zielkombinationen je Quelleninstanz, kanonischer Fähigkeit und Kosten in
einem Eintrag „ICE reparieren“. Dieser öffnet eine lokale Brettauswahl:
zulässige ICE erhalten das vorhandene Plus-/Häkchen-Symbol. Die angebotenen
LegalActions bestimmen sowohl die Ziele als auch die Auswahlgrenze; an
dieser Grenze bleiben die gewählten ICE abwählbar. Bei nur einem
verfügbaren Ziel ist genau dieses auswählbar. Die Bestätigung nennt die
vollständigen Ziele über den gemeinsamen ICE-Zielformatter und sendet die
unveränderte konkrete LegalAction. Markieren, Leeren und Abbrechen bezahlen
nichts und erzeugen keine Engine-Choice. Eine andere Partie, StateVersion
oder eine Engine-Choice macht die lokale Auswahl ungültig. Die Implementierung
liegt in `features/actions/IceCounterRepairSelection.tsx`; die Regression
`features/actions/ice-counter-repair-selection.test.tsx` prüft das echte
Kartenmenü, die Aktionsliste, Plus/Häkchen, Auswahlgrenzen und bestätigte
native/nummerierte Ausführung einschließlich Replay in DE/EN/FR.

Endliche installierte Runner-Breakercreditquellen erhalten im selben Menü
„Vorrat aufbewahren“ als `menuitemcheckbox`. Häkchen und Schloss an der
Creditanzeige stammen aus der aktuellen Engine-Projektion, nicht aus lokalem
Checkboxzustand. Die Zeile sendet die angebotene
`set_hosted_credit_reservation`-Aktion; erneut anklicken gibt die Credits frei.
Es gibt keine Rückfrage bei einzelnen Zahlungen. Die Aktionsliste benennt
Aufbewahren beziehungsweise Freigeben mit Quelle; das Kartenmenü wiederholt
den eigenen Kartennamen nicht. Die Anweisung ist kostenlos und steht nur in
den von der Engine angebotenen eigenen Fenstern zur Verfügung.
`features/cards/hosted-credit-reservation.test.tsx` prüft das gerenderte Menü,
Häkchen, Schloss, Einreichung und öffentliche Chronik in DE/EN/FR mit nativen
und nummerierten Angeboten.

Die Aktionsleiste gewerteter Agenden bündelt Archivinstallationen nach
Quelleninstanz und kanonischer Fähigkeit. Ein kurzer Eintrag öffnet die
Auswahl der Archivkarte und des Installationsorts; verschiedene Agendakopien
bleiben getrennt. Archivinstallationen nennen in Kartenmenüs und Aktionslisten
dieselbe bekannte Zielkarte und den Installationsort. Gleiche Kartenkopien
erhalten zusätzlich ihre Archivposition. Kurze Aktionsnamen erhalten die
vollständige Erklärung im Tooltip; die Auswahl sendet unverändert die konkrete
LegalAction. Die gemeinsamen Zieltexte für native und nummerierte Angebote werden in
`features/game-board/scored-agenda-actions.test.tsx` in DE/EN/FR geprüft.

Im Runfenster steht die Erklärung einer Auswahl als ruhiger, rahmenloser
Text über den Optionen. Sie übernimmt weder die grüne Buttonfläche noch
deren Rahmen. Die freiwillige zusätzliche Begegnungssubroutine
(`encounter_counter_subroutine`) benennt im kurzen Button den Markerpreis;
der Tooltip und der zugängliche Buttonname erklären Dauer, erste Position,
Programmziel und sofortigen Stärkeverlust vollständig. Das Runfenster und
der Aktionsbereich verwenden dafür dieselbe Optionspräsentation.
Für den Runner erscheint der Eisbrecher-Hinweis nur, wenn die angebotene
Fortsetzung der Begegnung noch Subroutinen auslöst (`unbrokenSubroutineCount`
größer null) und das Runfenster weder eine Stärke- noch eine Brechaktion
anbietet. Beim Passieren des ICE bleibt der Hinweis aus.
In der Corp-Sicht löst der Hinweis bekannte Eisbrecher über Definitions-ID und
Präsentationskatalog in der Kartensprache auf. Unbekannte Karten werden nicht
aufgelöst. `features/game-board/encounter-choice-presentation.test.tsx`
prüft diese Darstellung in DE/EN/FR mit nativen und nummerierten Angeboten.

ICE-Moduswahlen nennen die aktuelle Subroutinennummer und zeigen kurze,
gleichwertige Optionen „Grundmodus“ und „Überlastungsmodus“. Ein dezenter
bernsteinfarbener Rahmen markiert die Wahl; der Überlastungsmodus erhält
zusätzlich einen solchen Buttonrahmen. Beide Options-Tooltips erklären die
jeweilige Wirkung, beim Überlastungsmodus auch Marker und Abschaltung.
Sie erscheinen bei Zeigerkontakt und Tastaturfokus; dieselben Informationen
stehen im zugänglichen Buttonnamen.
`features/actions/printed-subroutine-mode-presentation.ts` verwendet dafür
ausschließlich `subroutineModePresentation` aus der ChoiceView. Diese enthält
Subroutinenindex, Kosten und Effekt, bleibt im nummerierten Matchangebot
erhalten und enthält keine Ausführungsbindungen. Fehlende Angaben oder noch
nicht unterstützte Effekttypen scheitern mit einer konkreten Diagnose.
`features/game-board/subroutine-mode-choice.test.tsx` prüft Argus und Iris
im Runfenster und Aktionsbereich, native und nummerierte Angebote sowie
DE/EN/FR. Neue Moduseffekte ergänzen den gemeinsamen Formatter.

Die Auswahl `corp_hand_archive_hq` verwendet die bereits sichtbaren eigenen
HQ-Karten. Ihr R&D-Symbol reicht bei genau einer verpflichtenden Karte zum
Absenden der angebotenen Choice-Option. Bei mehreren oder freiwilligen Karten
bleibt die Bestätigung erhalten; geordnete Auswahlen zeigen ihre Position als
Nummer auf der Karte. 1 bezeichnet die erste Karte unter dem bisherigen
R&D-Stapel. Der Pass-Hinweis erscheint nur bei `minSelections = 0`.
Aktentresors eigene Zusatzoption „Ohne Karten überlasten“ bezahlt auch ohne
Kartenbewegung die Überlastung. Sie ist kein Kartenziel und bleibt bei leerem
HQ verfügbar. Eine leere Kartenauswahl mit „Passen“ bezahlt dagegen nichts.

Das Abwerfen eigener Handkarten mit `corp_hand_archive_discard`
verwendet denselben Auswahlpfad wie `discard_phase`:
die Kartenliste im Aktionsbereich und das Trash-Symbol an den Handkarten.
`isHandDiscardChoice` bindet beide Oberflächen und die vorhandene Einstellung
für automatisches Abwerfen an dieselbe Auswahl. Ohne automatisches Abwerfen
bleibt die gemeinsame Bestätigung erhalten. Geordnete Auswahlen und Auswahlen
aus anderen Zonen behalten ihre jeweils passende Präsentation.
`features/actions/hand-discard-choice.test.tsx` prüft die Liste und die
Handkartensymbole mit echten Engine-Choices sowie nummerierten Matchangeboten.

## Bestätigter WebSocket-Matchbeitritt

Ein geöffneter WebSocket bleibt zunächst `connecting`. Erst
`match_joined { matchId, side }` bestätigt den Beitritt zur exakt angefragten
Bindung. Der Server sendet diese Quittung nach erfolgreicher Sessionprüfung
und Bootstrap. Vorher sind Matchactions gesperrt und eine manuelle
Wiederverbindung wird noch nicht als erfolgreich gemeldet.

Der Controller in `features/match-session/match-transport-connection.ts`
verwirft fremde Bindungen und Ereignisse bereits entsorgter Socketgenerationen.
Eine Beitrittsablehnung oder eine nach zehn Sekunden weiterhin fehlende
Quittung schließt den eigenen Socket, meldet den Fehler und hält Actions
gesperrt. Normale Aktionsablehnungen nach bestätigtem Beitritt beenden die
Verbindung nicht. Der React-Hook hält nur die aktuelle Verbindung und
verweist auf diese testbare Transportlogik.

Der gemeinsame Zugang in der Kopfzeile verbindet Status und Informationssymbol.
In der Partie öffnet sich ein überlagernder Dialog mit Partie und Meldungen,
außerhalb des Spielfelds zuerst der Verlauf. Gäste und eine eingeklappte
Kopfzeile behalten den Zugang. Der Partiereiter zeigt nur aktuelle öffentliche
und side-sichere Angaben: Status, Modus, Format, Teilnehmer, erlaubte Decknamen
und vollständige kopierbare Match-ID. Technische Versionen sind eingeklappt.
Die bisher erlaubte Verlassen-Funktion bleibt mit Hinweis und Sperren erhalten.
`InformationDialog` verwendet `useModalFocus` und `DialogCloseButton`.
Im Spiel erscheint der aktuell wichtigste Hinweis vor der Kopfzeile.
Ohne Meldung entfällt die Fläche. Auch ein zweizeiliger Hinweis ändert
die Position von Brett und Aktionsfenster nicht. „Meldungen“ und die
Schalter zum Ein- und Ausklappen bleiben bei unterbrochener Verbindung
bedienbar. Sie starten keine Wiederverbindung. Die Aktion „Wieder verbinden“
gehört zum offenen Ausfall der aktuellen Spielseite. Sobald der Server die
Rückkehr bestätigt, zeigt der Verlauf den Abschluss und die Dauer.

Firefox kann beim Neuladen den WebSocket vor dem Ereignis `pagehide`
schließen. Nur ein sauberer Abschied mit Code 1001 während eines
angekündigten, nicht abgebrochenen Seitenwechsels bleibt ohne Fehlereintrag.
Derselbe Code während der Partie meldet weiterhin den Ausfall.
Spielentscheidungen, Undo, KI-Fehlerdialoge, Serverankündigungen mit
Fristen, Chat und Chronik behalten ihre eigenen Anzeigen.

Der Deck-Editor führt Lade-/Schreib- und Sealed-Serverprobleme anhand der
jeweiligen Operation und des betroffenen Decks bzw. der Vorbereitung; erfolgreiche
Antworten lösen allein ihren Vorgang auf. Feldvalidierungen bleiben dort, wo sie
korrigiert werden. Speicher-/Kataloghinweise behalten ihre geprüften Wiederholungswege.
Die Historie übernimmt deren sichere Texte und bestätigte Behebungen, nicht
Anmeldegeheimnisse, private Links, Fehlerspeicherobjekte oder KI-Diagnosen.

## Helle Endstandanzeige und Cyberspace-Hintergrund

Der Ergebnisdialog zeigt die Matchpunkte als zentrale, paarige Wertung mit
den Teilnehmernamen unter den Zahlen. Bei Serien steht der Zwischen- oder
Endstand der Serie über der kompakteren Wertung des gerade beendeten Spiels.
Unter jedem Namen in der Einzelspielwertung steht die verbrauchte Spielerzeit
dieser Partie in Minuten und Sekunden, sofern das Ergebnis sie enthält.
Auf schmalen Displays erscheinen die Wertungen vor der Illustration.

Die helle Variante (`data-theme="white"`) verwendet für den Endstand eine
helle, deckende Panel- und Footerfläche mit dunkler Schrift. Die dunkle
Gewinnerillustration bleibt als abgegrenztes Motiv erhalten. Auf schmalen
Displays bleibt das Panel scrollbar und der Aktionsfooter hell.

Bei einem Einzelspiel bestätigt „Aufgeben“ die Aufgabe dieses Spiels. In
einer Matchserie zeigt der Dialog die Spielnummer und bietet „Aktuelles Spiel
aufgeben“ sowie „Gesamte Matchserie aufgeben“ an. Die Serienaufgabe erfordert
eine weitere Bestätigung. Beim letzten Spiel weist der Dialog auf die
Punktewertung bei alleiniger Spielaufgabe hin. Eine laufende Serie zeigt
den Zwischenstand, eine durch Aufgabe beendete Serie den Grund und den Sieger.

„Matchserie aufgeben“ öffnet bei verfügbarem Folgespiel den gemeinsamen
Bestätigungsdialog über dem Ergebnisfenster. Die Ergebnisaktionen sind während
der Abfrage gesperrt. Beim Abbrechen kehrt der Fokus zur Schaltfläche zurück.
Die Bestätigung gibt dem Gegenüber den Seriensieg. Sobald ein Mensch das
Folgespiel öffnet, zeigen die Wartelobby und das Ergebnis des Gegenübers
die Uhrzeit für den Beitritt an. Beide können die Serie weiterhin aufgeben.
Bei Ablauf der fünf Minuten sieht der wartende Spieler den Grund für seinen
Seriensieg. Die andere Seite sieht den Sieger im Ergebnisfenster.

Verliert der Wartende die Verbindung, zeigt das offene Ergebnisfenster die
Uhrzeit an, zu der die Serie ohne Gesamtsieger endet. Kehrt der Wartende
zurück oder fordert der andere Spieler das Folgespiel an, beginnen erneut
fünf Minuten für den Beitritt. Bleibt die Wartelobby fünf Minuten leer,
melden das Ergebnisfenster und „Letzte Spiele“ die Inaktivität als Grund.

Waren zwischen zwei Spielen beide Spieler fünf Minuten durchgehend
offline, zeigen das Ergebnisfenster und „Letzte Spiele“ die beendete Serie
ohne Gesamtsieger an. Der Punktestand und die einzelnen Ergebnisse bleiben
sichtbar. Ein Unentschieden ist eine eigene Wertung.

[useShellBackgrounds](../../../apps/web/features/app-shell/useShellBackgrounds.ts)
lädt das Startmotiv und nach dem Einlesen der Einstellungen das gewählte
Spielfeld. Bei ausgeschaltetem Cyberspace-Hintergrund entfällt der
Spielfeldabruf. Das Replay lädt nur das eingestellte Spielfeld. Erst nach
erfolgreichem `decode()` erhält die passende CSS-Variable die Bildadresse.
Eine verspätete Antwort für ein abgewähltes Thema darf das aktuelle Bild
nicht ersetzen. Anmeldung und Startseite teilen sich den Schriftzug.

Die [Anmeldeseite](../../../scripts/linux/private-access/_netgrid_login.html)
führt drei eigene Motive als `netgrid-login-image`. Beim Öffnen wählt
[access.js](../../../scripts/linux/private-access/access.js) eines zufällig
aus und lädt nur dieses Bild. Es bleibt beim Sprachwechsel, beim Einlösen
einer Einladung und beim Drehen des Geräts erhalten. Im Querformat
rahmen die Motive das Formular ein. Auf schmalen und hohen Bildschirmen
stehen Schriftzug und Versionsangabe zwischen den beiden Bildhälften
über dem Formular.

Die Internet-Anmeldung erhält vom laufenden Server über
`GET /api/account/access-policy` in `serverVersion` ausschließlich
`productVersion` und `buildNumber`. Ist die Buildnummer unbekannt,
steht dort nur die Produktversion. Die Kennzeichnung für `releaseChannel`
folgt in der gewählten Sprache, sobald der Kanal beim Abruf feststeht.
Für die Herkunft gilt dieselbe Regel wie in der Kopfzeile nach der Anmeldung.

Die Anmeldemotive und die [Bildadressen der App](../../../apps/web/lib/shell-images.json) verweisen auf
WebP-Dateien mit den ersten zwölf Hexstellen des SHA-256 der ausgelieferten
Bytes im Namen. PNG-Quellen und Auflösung bleiben erhalten. Für die
Hintergründe verwendet Sharp `webp({ quality: 95, smartSubsample: true, effort: 6 })`,
für den Schriftzug `webp({ lossless: true, effort: 6 })`. Bei einem Bildwechsel
auch die [Zugangsschicht](../../runbooks/linux-release-output.md#dauerbetrieb-auf-dem-ubuntu-vps)
prüfen. Die Webtests kontrollieren Hash, Auflösung und die gemeinsamen
Adressen. Der Firefox-Test `workspace-theme.spec.ts` prüft die Freigabe
nach dem Dekodieren und die Auswahl des Hintergrunds.

Das helle Original wurde mit dem eingebauten
`image_gen`-Werkzeug und folgendem Prompt erzeugt:

> Use case: stylized-concept. Create a new wide 16:9 raster background asset for the LIGHT THEME of a cyberpunk card game board. An airy luminous cyberspace data architecture: pearlescent white and very pale ice-blue space, delicate translucent glasslike server towers and fine cyan circuit traces toward the side edges, subtle restrained warm silver/gold data accents. Perspective grid fading into an open bright misty center. High-key diffuse daylight, sophisticated calm futuristic atmosphere. Very low contrast overall so dark text and cards above remain clear; mostly near-white/light gray, avoid large dark patches or harsh saturated neon. Background only, no characters, no cards, no panels, no text, no logos, no watermark. Wide quiet central negative space and fine detail concentrated near perimeter. Crisp polished digital environment illustration, not a UI mockup. Generate and save the image.

## Credit- und Kostensymbole

Kreditbestände und Kreditkosten werden als Zahl innerhalb einer Münze
dargestellt. Die Zahl steht mittig; das gilt auch für `0`, mehrstellige
Beträge und angebotene variable Kosten wie `X`. Maßgeblich ist die gemeinsame
[Credit-Layoutvorgabe](../card-rules/card-rule-text-formatting-spec.md#credit-symbol)
für UI, Kartenbilder, Textkarten, Tooltips und Kostenbuttons.

Für das sichtbare Guthaben verwenden Spielerleisten und Guthabenänderungen das achteckige C der Kartenzähler
(`cardCreditCounterIcon`) mit dem Betrag rechts daneben.
Der Auffrischungspfeil bleibt wiederkehrenden Guthaben auf Karten vorbehalten.

Chronik und Aktionsknöpfe verwenden gemeinsam
`features/credits/CreditAmount.tsx`: eine schwarze Münze mit hellem gezacktem
Rand und dem vollständigen Betrag als weißer Zahl. In der Chronik gilt dies
für Titel, Beschreibung, Chips und eingeblendeten Kartentext; erhalten,
bezahlt und verloren bleiben ausdrücklich sichtbar. Die Einheit erscheint
im Tooltip und im zugänglichen Namen der Münze. Die lokalisierten
Ausgangstexte bleiben vollständig erhalten. Öffentlich gebundene Kartennamen
werden vor der Betragsdarstellung abgetrennt und unverändert angezeigt.
Kostenknöpfe setzen den Betrag in die Münze, ohne goldene Münze oder weitere
Betragszahl daneben; Aktions- und Wartungskosten behalten ihre eigenen Symbole.

Gerenderte Regressionen prüfen die Münzbeträge, ihre zugänglichen Namen und
den sichtbaren Text getrennt. Semantische Satzvergleiche verwenden
`test-utils/credit-markup.ts`, um Münzen als ihre zugänglichen Namen zu lesen.
`features/credits/CreditAmount.test.tsx` sichert DE/EN/FR, alle Chronikstufen,
unveränderte Kartennamen und gemeinsame Kostenknöpfe ab.

[Subroutinen](../card-rules/card-rule-text-formatting-spec.md#ice-subroutines)
beginnen links mit einer eigenen Symbolspalte. Der Text ist linksbündig;
umgebrochene Folgezeilen stehen unter dem Text der ersten Zeile.
Die ICE-Infobox im Runfenster übernimmt die Zeilen der gewählten Kartensprache
und setzt jeden führenden `[Subroutine]`-Marker als gemeinsames Subroutinensymbol.
Regelabsätze ohne Marker bleiben Textabsätze; sie erhalten kein erfundenes Symbol.

Tooltips für „Subroutine brechen“ konsumieren die gebundenen Subroutinen der
`effectiveRunQuote`. Deren optionale `textSource` enthält nur die öffentliche
Kartendefinition und den gedruckten Index; die Engine löst dafür Wiederholungen,
Begegnungskopien und Run-Kopien auf. Interne Quelleninstanzen und die vollständige
Provenienz werden nicht übertragen. Einfache Effekte wie Runende, Zahlung,
Kreditgewinn und -verlust sowie Tags werden aus den öffentlichen mechanischen
Fakten lokalisiert. Das gilt auch bei dynamisch gewährten Subroutinen und den
unmarkierten internen Testkarten. Komplexe gedruckte Effekte verwenden den
Text ihrer ursprünglichen Karte in der gewählten Tooltip-Sprache.

Die Marker `→`, `->`, `[Subroutine]` und `*` eröffnen Textblöcke. Zitierte
Marker bleiben Text; auch deutsche und französische Anführungszeichen werden
berücksichtigt. Auswahlpunkte und eingerückte Folgezeilen gehören zur
Subroutine. Eigenständige unmarkierte Regelzeilen und Absätze gehören nicht
dazu. Der nicht verhinderbare Schaden eines zusammengesetzten Trace-Effekts
wird aus seinen mechanischen Fakten einschließlich des Verhinderungsausschlusses
formuliert. Fehlende Textquellen, Beträge oder gedruckte Indizes scheitern mit
`subroutine_tooltip_*`-Diagnosen; allgemeine Kartentexte sind kein Ersatz.
ICE-ID, aktuelle Subroutinen-ID und gewählte Indizes bleiben an das Angebot
gebunden. Kartentexte und Kartenbilder werden dafür nicht umgeschrieben.

`app/ice-subroutine-tooltips.test.tsx` prüft den vollständigen aktiven
ICE-Bestand, die Textgrenzen sowie native und nummerierte Angebote in
DE/EN/FR. Dynamische Zahlungs-, relative, gewährte, wiederholte und kopierte
Subroutinen werden mit tatsächlichen Engine-Aktionen und Replay geprüft.
Die Parser- und Sanduhr-/Argus-/Iris-Regressionen bleiben zusätzlich gebunden.

## Run-Stufen und Aktionssymbole

Das Run-Fenster übernimmt nur gebundene Einzelentscheidungen mit genau
einer Pflichtauswahl ohne eigenes Zahlungsformular oder Kartensuche.
Betragseingaben wie die ICE-Rezzahlung sowie optionale und mehrfache
Auswahlen bleiben in allen Darstellungen im Aktionsbereich verfügbar.

Im Run-Fenster beginnen die Phasennamen links auf derselben Textachse;
die Phasensymbole stehen rechts. Aktionsbuttons reservieren feste Spalten
für Aktions- und Serversymbol, auch wenn das Serversymbol fehlt. Ihre
Beschriftungen sind linksbündig, Kosten bleiben rechts. Überschrift und
Auto-pass bleiben zentriert.
Der Kopf bleibt auf zwei einzeilige Textreihen begrenzt: Server und aktuelle
Stufe, darunter ICE-Position und bekannter Name über die volle Breite.
Vor dem Servernamen steht zusätzlich zum Run-Symbol das vorhandene
Fort-Symbol für HQ, R&D, Archives oder einen Remote. Es folgt dem aktuellen
`attackedServerId` aus dem PlayerView und bleibt bei langen Namen sichtbar.
Bei Movement bezeichnet ein vorangestellter Pfeil das nächste Ziel; erst
Approach ist die Annäherung mit ICE-Rezfenster. Lange Servernamen werden vor
der stets sichtbaren Phase gekürzt.
Die Identität stammt ausschließlich aus dem PlayerView; unbekanntes ICE
bleibt verdeckt. Lange Namen werden einzeilig mit Ellipse dargestellt und
stehen vollständig im Tooltip. Der Positions-Tooltip erhält zusätzlich
den bisherigen Fortschritt innerhalb des ICE-Stapels.

Data Fort Remappings öffentlicher Remap-Counter wird über
`specialCounterDisplays` in beide Spieleransichten projiziert und als Badge
auf der gescorten Agenda dargestellt. Nach Verbrauch entfällt der Badge.
Tooltip und Aktionstext erklären das Beenden des Runs in Deutsch, Englisch
und Französisch; der Aktionstext ist an die Capability
`onr_classic_001_data-fort-remapping:spend_remap_counter_end_run` gebunden.

Bei _Ice Transmutation_ zeigt das gewählte ICE in der Badgefläche ein Subroutinensymbol
mit dem Multiplikator aus seinem sichtbaren `ice_mark_modifier`. Ein Marker
ergibt ×2, zwei Marker ergeben ×3. Der Tooltip erklärt die Wiederholung der
eigenen Subroutinen und nennt die Gesamtzahl aus `effectiveRunQuote`, wenn
sie vorliegt. Unter der gewerteten Korp-Agenda steht der Effekt der Wertung.

Zusätzlich gewährte Run-Ende-Subroutinen erscheinen mit Subroutinensymbol und
additiver Anzahl („+1“, „+2“) in derselben Badgefläche. Quelle, aktuelle
Subroutinenpositionen und Wirkung im lokalisierten Tooltip stammen aus den
attribuierten Subroutinen der `effectiveRunQuote`; die UI leitet keine
Kartenbedingungen nach. Gleichartige Beiträge derselben Quellenkarte werden
gezählt. So zeigt Betrieb auf Verschleiß je gewerteter Kopie einen Beitrag,
unabhängig von der Verschleißmenge. Reparatur, Derezzen und Überlastung
aktualisieren die Anzeige mit der Spieleransicht. Bereits über Serverbadges
angezeigte Quellen binden ihre `sourceDefinitionId` und erscheinen nicht
doppelt. Multiplikatoren wie Ice Transmutation bleiben getrennt. Verdeckte
Karten, Vorschauen und Ablagezonen zeigen keinen solchen Zustandsbonus.
`features/cards/AdditionalIceEndRunBadges.test.tsx` prüft die native
Agenda- und Reparaturfolge, Stapelung, Kombinationen und DE/EN/FR aus beiden
Spielersichten. Die gemeinsamen Tooltip-Auslöser unterstützen Zeigerkontakt,
Tastaturfokus und Anheften.

Während eines Runs verwendet die Kartenanzeige für bekanntes, gerezztes ICE
an der aktuellen oder einer noch kommenden Position die `encounterStrength`
aus seiner Engine-Quote `effectiveRunQuote`. Dadurch erscheinen auch
kumulierte laufbezogene Stärkeboni wie die von Coyote im normalen
Stärke-Badge. Begegnungsstärken sind vorzeichenbehaftete sichere Ganzzahlen.
Nur die Engine wendet die für den jeweiligen Effekt geltende Untergrenze an.
Bereits passierte ICE und andere Server behalten ihre aktuelle
Stärke. Bei Bezahlung zum Aufheben eines Bonus sowie bei Runende aktualisiert
sich die Anzeige aus dem neuen PlayerView. Spieltisch, Run-Fenster, Tooltip
und Replay verwenden dieselbe Darstellung; der autoritative PlayerView bleibt
unverändert. Verdecktes oder ungerezztes ICE erhält keine Begegnungsvorschau.
Fehlende oder ungültig gebundene Begegnungsquotes für ein bekanntes gerezztes
ICE im verbleibenden Run scheitern mit `ice_display_encounter_strength_quote_invalid`.

Die Engine veröffentlicht für installierte aktive Icebreaker in der
sichtbaren Begegnung `VisibleCard.currentBreakerEncounter` mit ICE-Instanz
und effektiver Stärke. Die Anzeige liest diesen gebundenen Wert. Die
Berechnung verwendet dieselbe Stärkefunktion wie die Begegnungsquote und
berücksichtigt die für die Spielseite sichtbare Geometrie. Dadurch wird der positionsabhängige Bonus von Tiefenbohrer
zusammen mit bezahlten Stärkeschüben im Stärke-Badge sichtbar. Gegen andere
ICE-Sorten und nach Begegnungsende entfällt der jeweilige Beitrag. Die
Darstellung liest die ursprüngliche Rigkarte aus dem PlayerView, damit eine
erneute Anreicherung denselben Bonus nicht doppelt zählt. Die gegnerische
Rigansicht erhält denselben Run-Kontext; Vorschauen zeigen keine aktiven
Badges. Fehlende gebundene Begegnungsquotes scheitern mit einer konkreten
Diagnose. `features/cards/breaker-encounter-strength-display.test.tsx` prüft
äußere und innere Positionen, Pump und Ablauf, Code Gate, beide Sichten,
DE/EN/FR und die tatsächlich gerenderte Rigansicht.

Im Run-Fenster erhalten angebotene Stärke-Erhöhungen dieselbe braune
Warnfarbe, wenn die Stärke bereits ausreicht oder der Breaker eindeutig
nicht zum angetroffenen ICE passt. Nur die Runner-Sicht erhält dafür
`VisibleRun.mismatchedPumpBreakerIds`. Die Engine prüft die sichtbaren
ICE-Typen mit demselben Vergleich wie beim Erzeugen der Brech-Aktionen.
Eine fehlende Brech-Aktion allein löst keine Typwarnung aus. Bei unklarer
Zuordnung bleibt die bisherige Darstellung erhalten. Die Warnung ändert
weder die Kosten noch die Bedienung per Maus oder Tastatur.
`tests/e2e/runbar-pump-mismatch.spec.ts` prüft beide Farbschemata und
die Übergabe der nummerierten Angebote.

Vollständige Rig-Vorschauen der Engine verwenden dieselbe Projektion für den
erwarteten Folgezustand. Beim Löschen eines Programms prüft der native Test
die Vorschau gegen das tatsächlich verbleibende Rig, jeweils für PlayerView
und KI-Eingabe. Die KI verwendet für ihren Zielvergleich Grundstärke und
Begegnungsquote. Der zusätzliche Anzeigewert gehört zur PlayerView.

Über jedem Server zeigt das Spielbrett die Summe seiner sichtbaren Kostenmodifikatoren
je Kostenart und Richtung. Zwei aktive Chester Mix ergeben ein Badge „ICE-Install −4“.
Im Tooltip stehen die beteiligten Karten, gleichnamige Quellen mit ihrer Anzahl.

ICE-Karten innerhalb einer Serverreihe haben unabhängig vom Rez-Status
denselben horizontalen Versatz. Der Versatz skaliert mit der Kartengröße;
gemischte Reihen behalten gleichmäßige Abstände zwischen den ICE-Positionen.
Die lokal gespeicherte ICE-Überdeckung gilt für Partien und Replays.
„Fest“ erlaubt 0 bis 60 % der Kartenhöhe. „Automatisch“ ist voreingestellt und lässt bis zu zwei ICE
getrennt. Ab drei ICE verteilt die Ansicht die Karten auf 2,6 Kartenlängen.
Dabei bleiben mindestens 40 % jeder Karte sichtbar. Der längste Stapel
bestimmt den gemeinsamen Platz.

Archives zeigt aufgedeckte und danach verdeckte Karten in einer gemeinsamen
überlappenden Kartenfolge. Der Zeilenumbruch richtet sich nach der verfügbaren
Breite; die verdeckten Karten nutzen auch den Rest einer bereits begonnenen
Zeile. Der Korp-Schalter für Details oder Rückseiten sitzt auf der ersten
verdeckten Karte und belegt keinen eigenen Platz in der Kartenfolge.
Die Runner-Ansicht zeigt dafür ausschließlich anonyme Kartenrückseiten.

Archivauswahlen verwenden dieselben `fieldChoiceCardProps` wie andere
Brettkarten: Auswahlknopf, Markierung und Kartenklick erreichen die gemeinsame
Auswahl mit anschließender Bestätigung. Solange Archivkarten auswählbar sind,
zeigt die Kartenfolge alle sichtbaren Archivkarten statt der begrenzten
Vorschau. Die Engine bestimmt die zulässigen Ziele; Kaltarchiv bietet dabei
nur offene Nichtagenden an. Anonyme Rückseiten der Runner-Ansicht erhalten
keine Auswahlbindung.

Im Root eines Remotes stehen öffentliche Agenden und Knoten links, verdeckte
Karten in der Mitte und öffentliche Upgrades rechts. Innerhalb jeder Gruppe
steht die neueste Installation links. Beide Spielbretter verwenden dafür
den Rez-Status sowie `publiclyExposedInRoot` für offen liegende oder durch
Spy-Counter dauerhaft aufgedeckte Karten. Eine nur kurz angesehene Karte
behält ihren Platz. Die Engine greift im Remote in Installationsreihenfolge
zu. Innerhalb jeder Gruppe verläuft der Zugriff daher von rechts nach links.

Unter dem eigenen Corp-Statusblock erscheinen verfügbare Fähigkeiten aus
der eigenen Agenda-Auslage als Standard-Aktionsbuttons mit Agenda-Symbol.
Quelle und Vorrat stammen aus dem PlayerView, Effektmenge und Kosten aus
der aktuellen LegalAction. Der Einstieg verwendet denselben Submit-Pfad
wie das Agenda-Fenster.

Karten-Hover-Tooltips in der Chronik, auf dem Brett und im Deckeditor bleiben
bei Layoutverschiebungen unter einem stehenden Zeiger offen. Zum Schließen
zählt die tatsächliche Zeigerbewegung aus Auslöser und Tooltip heraus.
Die Kartenlinks der Chronik zeigen den Tooltip im Dokument des Links über
den Spielflächen an. Passt er unter dem Link nicht vollständig ins Fenster,
öffnet er sich darüber oder seitlich. Die Chronik misst nach dem Laden des
Bildes und bei Größenänderungen erneut. Zu hohe Kartenbilder verkleinert
sie proportional, lange Textinhalte lassen sich im Tooltip scrollen.
Die isolierte Firefox-Regression `tests/e2e/chronicle-tooltip-interactions.spec.ts`
prüft die echten Chronik- und Replay-Komponenten mit Hover, Wechsel in den
Tooltip, Tastaturfokus und Blur, Lade-/Fehlerzuständen sowie einem separaten
Auslöserdokument. Redigierte Identitäten öffnen auch mit vorhandenen
Katalogdetails keine Vorschau. Die Bildgrößen- und Randfälle prüft ergänzend
`tests/e2e/card-tooltip-scale.spec.ts`.

Der Deckeditor rendert Karten-Tooltips über ein Portal auf `document.body`,
damit Stapel und scrollende Listen sie nicht verdecken. Er nutzt dieselbe
Platzierung wie die Chronik. Für die Höhe zählen auch die Rarität und die
Angaben zum Sealed-Pool. Passt die Vorschau weder unter noch über die Karte,
weicht sie bei genügend Platz nach links oder rechts aus. Doppelklick oder
doppeltes Antippen heftet die Ansicht an; erneutes Auslösen, ein Klick auf die
Ansicht oder außerhalb sowie Escape schließen sie. Das gilt auch für die
Tisch-Bibliothek; Karten werden dort per Drag-and-drop hinzugefügt.
Chronikgruppen behalten beim Voranstellen neuer Einträge den ältesten
Eintrag als Teil ihres React-Schlüssels. Der gemeinsame Klappzustand
eines Zugs ist an Zugseite und Zugnummer gebunden. In einem unnummerierten
Ausschnitt trennt jeder veröffentlichte Wechsel die Abschnitte. Die
markierten Folgen eines Wechsels teilen den Zugschalter mit dem
anschließenden Zug. Nach einer Lücke in den Ereignisnummern oder
Zustandsversionen belegt die Reihenfolge der Ausschnitte diese
Zugehörigkeit nicht mehr. Fehlt
die Zugseite, ordnet ein sichtbarer Runbeginn durch den Runner die
Navigation im lückenlosen Abschnitt seinem Zug zu. Auch bei einer
Korp-Reaktion oder einer Umleitung bleibt es bei diesem einen Zugschalter.
Eine isolierte Umleitung belegt das neue Ziel und erhält ihren Run-Schalter.
Ohne Hinweis auf den Zugbesitzer entfällt darüber der Zugschalter. Die
Akteursangaben in der Meldung und der gespeicherte Zugkontext bleiben
unverändert. Der Run-Schalter gehört zur öffentlichen Identität des Start- bzw.
Umleitungsereignisses mit Revision und Ereignisnummer. Hat der neueste
Abschnitt eines Zugs nur Run-Einträge, steht der Zugschalter darüber.
Der Zugschalter erscheint einmal, auch wenn weitere Aktionen desselben
Zugs unterhalb eines Runs stehen. Sprache und nachgeladene Kartendetails
ändern die Zuordnung nicht. `chronicle-navigation.test.tsx` prüft die
Schalter und sichtbaren Einträge bei eingeklapptem Zug oder Run.
Run-Gruppen zeigen vor dem Text dasselbe Fort-Symbol wie das Spielbrett für
HQ, F&E, Archiv oder Zusatz-Fort. Die Identität stammt aus der öffentlichen
`serverId` beziehungsweise bei Umleitung aus `selectedServerId` und bleibt
für alle Einträge der Gruppe gebunden; Beschriftungen werden dafür nicht
geparst. Ein- und Ausklappen bleibt über die gesamte Überschrift möglich.

Die aktuelle Stufe hebt ihren Namen mit fetter Schrift und ihre Symbole
mit höherer Deckkraft und Strichstärke hervor. Die zusätzliche Umrandung
kennzeichnet weiterhin die aktuell verfügbaren Aktionen.

Match-Updates übernehmen `PlayerView` und dessen `legalActions` atomar.
Die zusätzliche WebSocket-Nachricht `legal_actions` darf die Aktionsliste
nur bei derselben expliziten `stateVersion` aktualisieren. Dadurch kombiniert
die Oberfläche keine neuen Klickzahlen mit Aktionen eines früheren Zustands;
ein autoritativer Undo-PlayerView darf weiterhin eine frühere Version liefern.
Aktionsfehlermeldungen bleiben als offene Vorgänge bis zur nächsten erfolgreichen
`action_receipt` derselben Match-/Spielerseite mit ausreichender Version erhalten. Schließen ändert nur die Darstellung. Neuere allgemeine
Hinweise sowie Verbindungs- und KI-Fehler werden dadurch nicht gelöscht.
Ein Stale-State-Hinweis mit mitgelieferter aktueller Spieleransicht bindet
seine Auflösung unabhängig von einer Aktionsquittung an Match, Spielerseite
und StateVersion. Das nächste bestätigte State-Update oder erfolgreiche
Receipt derselben Bindung ab dieser Version markiert ihn im Verlauf als behoben. Ältere Ansichten,
fremde Bindungen und neuere unabhängige Fehler werden dadurch nicht gelöscht.

Rez-Schaltflächen verwenden einen gemeinsamen Formatter für die Standardaktion
`rez_card` beziehungsweise `rez_ice`. Im Kartenmenü heißt sie in DE/EN/FR
„Rezzen“ / „Rez“ / „Activer“, ohne den eigenen Kartennamen. X, zusätzliche
ETR-Subroutinen und gewählte Subtypen werden aus den strukturierten
Aktionsdaten ergänzt; andere Rabattquellen und zum Derezz gewähltes ICE
bleiben im Brettmenü benannt. Fehlerhafte Varianten scheitern sichtbar.
Außerhalb des Kartenmenüs nennen Run-Fenster und Aktionspanel zusätzlich das
Rez-Ziel. Dessen Titel stammt über die `cardId` aus der bekannten Karte im
PlayerView und dem Präsentationsindex der gewählten Kartensprache. Das
Aktionsverb folgt der Oberflächensprache.
`card-context-action-labels.test.tsx` prüft den vollständigen öffentlichen
ICE-/Asset-/Upgrade-Bestand, echte Engine-Angebote und die gerenderten Menüs.

Auswahlen zum Einschieben von ICE aus HQ vor dem erfolgreichen Run binden
ihre Fähigkeitsquelle über `sourceCardInstanceId` und
`sourceCardDefinitionId`. Die lokalisierte Frage nennt die Quelle aus dem
öffentlichen Präsentationskatalog, etwa „Dr. Dreff: ICE aus HQ einsetzen?“.
Die Korp-Auswahl und ihre Optionen behalten ihre bisherigen IDs und Kosten.

### Kartenauswahl und Reihenfolgen

`cardSearchZone` ordnet die Suche in Stack, F&E oder Ablage dem
scrollbaren `CardChoicePanel` zu. Das gilt auch während eines Runs mit
genau einer Pflichtauswahl. Bei Materialprobe bleibt die Frage, ob gesucht
werden soll, im Run-Fenster. Erst die Zustimmung öffnet die Kartenansicht.
Bei Wartung am kritischen Pfad steht jede angebotene F&E-Karte einzeln
zur Wahl. Selektiver Rückruf zeigt eine Karte je angebotener Definition
mit der Anzahl im Stack und der bekannten installierten Exemplare.
Bei Wundertüte bestätigt die Korp die Ansicht der gezeigten Stack-Karten.
Danach wählt der Runner ein installierbares Programm, sofern eines dabei ist.
Die Bestätigung verwendet jeweils die ursprüngliche Options-ID.

Bei der freiwilligen Installation nach einer Suche oder einem Zieheffekt
(`runner_draw_install`) zeigt `CardChoicePanel` für jedes Angebot Ziel,
Variante, Kosten und „Jetzt installieren“. Ein Klick übermittelt genau die
angebotene Options-ID. Die Karte selbst dient der Vorschau. „Auf der Hand
behalten“ übermittelt die leere Auswahl. Bei mehreren Zielkarten heißt
diese Taste „Nichts installieren“. Die vorherige Auswahl im Stack bleibt
eine eigene Entscheidung. Die Tests `spare-parts-catalogue.test.tsx` und
`look-what-turned-up.test.tsx` prüfen die Anzeige und die Übergabe an die
Engine. Die [Regeln für den Suchtreffer](../card-rules/search-found-grip-install.md)
bestimmen, wann die Installation angeboten wird.

Zugbeginn-Reihenfolgen mit `presentationKey: turn_start_order` verwenden
`TurnStartOrderChoicePanel`: Die Frage nennt das Timing und den nächsten
Effekt; jede fällige Karte zeigt ihren lokalisierten Namen, ihren verfügbaren
Regeltext und „Effekt auslösen“. Die Auswahl ist zusätzlich zu den
Spielfeldmarkierungen direkt in der Aktionsfläche bedienbar.

„Vorher“, „Egal“, „Jedes Mal fragen“ und „Nachher“ sind dort und im
Kartenmenü bekannt gebundener eigener Quellen verfügbar. Die Engine liefert
dafür `VisibleCard.turnStartOrderSide`; auch eine Quelle ohne aktuelle Aktion
oder heute erfüllte Bedingung behält ihr Präferenzmenü. Die Einstellung wird
pro Partie, Spielerseite und Karteninstanz lokal im Browser gespeichert;
sie gilt nicht für alle gleichnamigen Kopien oder andere Geräte.

Die Präferenz ordnet Vorher → Egal → Jedes Mal fragen → Nachher. Die drei
automatischen Gruppen wählen bei mehreren Quellen die kleinste gebundene
Karteninstanz-ID in fester Zeichenreihenfolge. „Egal“ ist eine ausdrückliche
Erlaubnis zur automatischen Reihenfolge; eine fehlende Einstellung bedeutet
„Jedes Mal fragen“. Auch eine einzelne solche Quelle bleibt bei einer
angebotenen Reihenfolgefrage manuell. Die Auswahl verwendet ausschließlich
die unveränderte aktuelle LegalAction und ihre gebundenen Choice-/Options-IDs.
Ziel-, Zahlungs- und Verzichtsauswahlen werden nie mitbeantwortet. Ein
laufender oder bereits übermittelter Auftrag wird nicht doppelt gesendet.
Lade-/Speicherfehler halten die automatische Wahl an und zeigen einen
sichtbaren Hinweis samt ausdrücklichem Zurücksetzen. Die Regression liegt
in `features/actions/turn-start-order.test.tsx`.

Die Chronik bündelt benachbarte öffentliche Zugbeginn-Auszahlungen
verschiedener Kopien derselben Quelle in einer Summenzeile. Die Anzahl,
der tatsächliche Gesamtbetrag und bekannte Fortbeträge stehen bereits im
einfachen Modus; native `details`/`summary` öffnen die einzelnen Ereignisse
in ihrer Auflösungsreihenfolge. Eine Zahlung, andere Quelle, Zuggrenze,
Ereignislücke oder private Wirkung unterbricht die Zusammenfassung.
`features/chronicle/turn-start-income.test.tsx` prüft tatsächliche Auszahlungen,
eine ausgefallene Kopie und die geschlossene Detailansicht in DE/EN/FR aus
beiden Sichten. Offene Reihenfolgefragen verschwinden nach ihrer gebundenen
Auflösung aus der normalen Ergebnisanzeige.

Auch einfache Entscheidungen im `LegalActionsPanel` zeigen vor der Frage
die auslösende Karte als kompakten Kartenlink aus der Chronik, ohne zusätzliches
„Ausgelöst durch“. Frage, Quelle und Antworten stehen mit getrennten Abständen.
Hover und Tastaturfokus zeigen den gemeinsamen Chronik-Tooltip mit dessen
Sprach-, Darstellungs- und Größeneinstellungen; ein Klick öffnet die
Kartenvorschau. Dock und schwebendes Aktionspanel lesen dafür denselben
Kartendetail-Cache und Abruf wie die Chronik. Für alle Kartenlinks über
der Frage rendert `ChoiceSourceCard` den Tooltip über ein Portal im
Dokument des Links. So kann er über den Rand des verschiebbaren Fensters
hinausragen und bleibt beim Scrollen am Link ausgerichtet.
Der Titel kommt ausschließlich
aus `pendingChoice.sourceCardDefinitionId` und dem Präsentationsindex der
Kartensprache. Ohne Kartenbindung entfällt die Zeile; fehlt für eine
gebundene Quelle die Präsentation, scheitert die Anzeige ausdrücklich.
`features/actions/decision-source.test.tsx` prüft die nativen Entscheidungen
von Fremdwartung und Spundwand sowie die nummerierten Matchangebote in
DE/EN/FR unabhängig von der Kartensprache. Wieder am Netz bietet den
Bonus-Run über die Aktionsliste an. `IceRezPaymentChoice.test.tsx` prüft
den Vorrat des Alten Serverracks mit dem tatsächlichen Zahlungsangebot
für Tribunal und den Titeln aus dem öffentlichen Kartenkatalog. Die Firefox-Prüfung
`tests/e2e/decision-source-card.spec.ts` prüft mit Spundwand Abstände,
drei Tooltip-Arten, stabilen zugänglichen Linknamen, Vorschau-Klick sowie
Lade- und Fehlerzustände. Bei Wu prüft sie zusätzlich, dass die ganze Karte
im verschobenen Aktionspanel sichtbar und mit der Maus erreichbar ist.

Gebotsauswahlen (`bid_amount`) ordnen ihre unveränderten angebotenen Optionen
in drei Spalten an. Beträge bleiben mit vollständiger zugänglicher
Beschriftung und mindestens 40 Pixel hohen Tasten bedienbar. Es entstehen
keine eigenen Zahlenbereiche oder Ersatzoptionen in der UI.

Ein gebundener Trace zeigt zusätzlich sein Regelprofil und die
Gleichstandsregel. Modern zeigt die gedruckte Grundstärke, Classic das aktuelle
Trace-Gebotslimit; zusätzliche Stärkeboni stehen getrennt daneben. Bereits
sichtbare Korp-Stärke und Runner-Link werden nur aus der aktuellen
`PlayerView.trace` übernommen. Verdeckte Gebote werden nicht ergänzt oder
aus Credits abgeleitet. Quelle und Modell stammen vom aktuellen Trace, nie
von lokalen Startpräferenzen oder einer Suche in der Chronik.

Auswahlaufforderungen und Antwortoptionen verwenden die Oberflächensprache
für den Dialogtext. Eingesetzte Kartennamen folgen der Kartensprache.
Feste Dialogtexte folgen dem Produktglossar. Bekannte Kartenziele in einfachen Entscheidungen
und beim Trashen für Credits verwenden die gemeinsame Titelauflösung;
gebundene Quellenvarianten bleiben erhalten, unbekannte Identitäten werden
nicht aufgelöst. `i18n/choice-dialog-german.test.tsx` prüft die festen Texte
sowie echte Pfandleih- und Pattel-Auswahlen sowie die Entscheidungen von Erdferkel, Stadtüberwachung
und Priorisierte Anforderung mit nativen und nummerierten Angeboten bei
getrennter Oberflächen- und Kartensprache.

`CardChoicePanel` zeigt die auslösende bekannte Karte prominent im gemeinsamen
Kopf; eine Auswahl ohne Kartenquelle nennt die Spielregel. Darunter stehen
der konkrete Auftrag und seine Wirkung in einem Infobereich vor den Karten.
Der Name der auslösenden Karte folgt der Kartensprache.
Das Ereignissymbol steht links neben dem Text. Bei wenig Höhe oder auf
schmalen Handys scrollt die Anleitung mit den Karten. Die Bestätigung
bleibt am unteren Rand erreichbar.

`CardChoicePanel` und `SecurityPurgeChoicePanel` lassen sich über
`useChoiceInspection` einklappen. Das Fenster bleibt für dieselbe Auswahl
montiert. Filter, markierte Karten und Reihenfolge bleiben erhalten. Beim
Betrachten sind Scrollen, Kartenvorschau und auf dem Smartphone Hand und Rig
verfügbar. Die Leiste „Auswahl fortsetzen“ oder Escape öffnet das Fenster
wieder. Das Umschalten sendet keine Spielaktion. Eine neue Auswahl startet
aufgeklappt. Der Firefox-Test in `tests/e2e/decision-source-card.spec.ts`
prüft die Stack-Suche auf schmalen und breiten Bildschirmen.

Bei einer vollständigen Stack-Suche liefert die Engine dem Runner eine private
`select_cards`-Auswahl mit `cardSearchPresentation`. Das Fenster zeigt alle
Karten ohne Ziehreihenfolge. „Auswählbar“ blendet Karten mit `selectable: false`
aus. Bei Materialprobe bleibt die Entscheidung für die Suche öffentlich und
getrennt. Erst danach zeigt das Fenster die Karten. Für `install_hardware`
steht „Ohne Einbau mischen“ in der Fußzeile, auch wenn keine Karte passt.

`selectionOrdering` ist für die Sortierbedienung maßgeblich. Eine neue
geordnete Auswahl benötigt keinen Eintrag in einer Quellnamenliste.
Nummerierte Karten, der Bestätigungstext und das Zurücksetzen verwenden
dieselbe lokale Auswahlreihenfolge; ausschließlich diese Options-IDs gehen
an die angebotene LegalAction zurück.

Die Engine beschreibt Deckspitzensortierungen über
`deckTopOrderPresentation` mit Deck und anschließendem Ziehumfang. Position 1
ist die neue oberste Karte, die letzte Position die unterste der angesehenen
Karten. Bei anschließendem Ziehen beginnt der normale Ziehpfad an Position 1.
Diese Information wird nur an die auswählende Seite projiziert. Tessa Ried, Disposition
und die Neuordnung vor F&E-Zugriffen nutzen denselben Präsentationsvertrag.
`CardChoicePanel.test.tsx` prüft für Tessa Ried, Disposition bei zwei bis vier
Karten in F&E die Auswahl der obersten höchstens drei Karten sowie eine
geordnete Grundregelauswahl ohne Kartenquelle.

Bei einem Runner-Sieg durch Agendapunkte erhält die letzte öffentliche
`steal_agenda`-Nachricht Vorrang vor älteren Access-Präsentationen und dem
Ergebnisfenster. Ihre eigene Event-ID bindet die lokale Bestätigung; eine
vorher bestätigte Zugriffsvorschau bestätigt den Diebstahl nicht mit.
Kartenidentität und Herkunft stammen aus dem öffentlichen Stehl-Ereignis,
auch wenn der vorherige R&D-Zugriff für die Korp redigiert war. Das
Ergebnisfenster erscheint erst nach dieser Bestätigung. Die Spielformat-ID
`rules_match` heißt dort Standardspiel / Standard game / Partie standard.

Beim Aufdecken und Ansehen von Karten steht das Ereignissymbol links neben
dem Titel. `ReviewCards` zeigt die Karten in ihrer ursprünglichen Reihenfolge.
Die Dialogbreite richtet sich nach der Kartenanzahl und dem verfügbaren
Platz. Auf schmalen Bildschirmen bricht die Kartenreihe um. Die Aktionen
bleiben beim Scrollen am unteren Rand erreichbar. Im Archiv beschreibt
die Überschrift das Aufdecken für die gesamte Gruppe. Fortnamen und
individuelle Folgen stehen jeweils bei der Karte.

Bei Zugriffsschaden stehen Karte und Schadensanzeige ab 721 Pixel Fensterbreite
nebeneinander. In schmaleren Fenstern folgen sie untereinander. „Weiter“
bleibt beim Scrollen am unteren Dialogrand sichtbar und erhält beim Öffnen
des Schadensdialogs den Tastaturfokus.

Endet die Partie während des abschließenden öffentlichen Diebstahls
durch eine Flatline, gilt dieselbe Bestätigung für dieses Ereignis.
Im Zugriffsfenster werden zuerst die einzelnen Treffer und anschließend
die erbeutete Agenda bestätigt. Auch bei KI gegen KI bleibt das Fenster
bis dahin offen. Eine spätere Flatline bei einer anderen Aktion öffnet
keinen früheren Diebstahl erneut.

Mit der Einstellung „Im Spielfeld“ steht die eigene Hand unter dem Cyberdeck.
Eine geöffnete Hand mit mehreren Karten füllt den freien Platz ihrer Zeile.
Die Handbreite ist auf vollständig sichtbare Karten samt normalen Abständen,
Zonenbeschriftung und Rahmen begrenzt. `SideZoneFrame` misst dafür nur die
Breite außerhalb seines Inhalts; der Kartenabstand selbst bleibt CSS-gesteuert.
`HandCardsRow` reduziert dort die Überlagerung per CSS direkt aus der
verfügbaren Breite bis zum normalen Kartenabstand, ohne eine nachgelagerte
ResizeObserver-Messung. Die explizite kompakte Wunschbreite bleibt unabhängig
vom berechneten Kartenabstand, damit
Resize, Kartenzahl und Skalierung keinen rückgekoppelten Umbruch erzeugen.

Der Movement-Root-Rez-Pass
heißt „Weiter zur Annäherung“ beziehungsweise vor dem Server „Weiter zum
Zugriff“. Er ist kein Verzicht auf das anschließende ICE-Rezfenster.

Entscheidungen nach dem Passieren eines ICE behalten ihren konkreten Effekt
in Aktionsliste und Run-Fenster. Bei der Fähigkeit `return_passed_ice_to_hq`
im Feld `corpPostPassIceAbility` bestimmen `decision`, `sourceDefinitionId`
und die gebundenen `paymentAmount`-/`gainCredits`-Werte die Beschriftung in DE/EN/FR.
Liegenlassen, Zahlung und HQ-Rücknahme bleiben unterscheidbar; ein Creditgewinn
wird bei der Rücknahme ausdrücklich genannt. Die nächste Run-Position darf
diese Entscheidungen nicht mit einer allgemeinen Fortsetzung überschreiben.
Das gilt auch für die Runner-Wahl zwischen Fort-Pass-Zahlung und Run-Ende
sowie zwischen Zahlung und Zulassen eines künftigen ICE-Stärkebonus.
Fort-Pass-Kosten zeigen die gebundene Gesamtsumme auch bei mehreren Quellen.

`RunTimelineOverlay` zeigt in jeder Stufe dauerhaft blasse Orientierungssymbole.
Sie erklären typische Möglichkeiten und sind keine Legalitätsanzeige. Nur
Symbole für aktuell angebotene `LegalActions` in der aktiven Stufe werden
kräftig mit einem Leuchtrand dargestellt. Besondere angebotene Aktionen
ergänzen die Orientierungssymbole dynamisch. Tooltips unterscheiden beide
Zustände. ICE-Rezzen (Schild) und das Rezzen anderer Karten (Power-Symbol)
bleiben getrennt; insbesondere kündigt das Power-Symbol in „Bewegung“ kein
ICE-Rezfenster an. Die eigentlichen Aktionen bleiben in den Aktionsbuttons.

Im ICE-Stapel kennzeichnen Fadenkreuz und gelber Rahmen dieselbe Karteninstanz
an der aktuellen Run-Position. Der Rahmen liegt über den Kartenflächen und
unter allen ICE-Nummern. Nummern und Rahmen lassen Zeiger- und Touch-Eingaben
durch. Hover, sichtbarer Tastaturfokus und ein geöffnetes Aktionsmenü heben die
jeweilige Kartenfläche an.

Bei wenig Platz rücken die Handkarten im HQ zusammen. Reicht die Breite für
Hand, Root und ICE nebeneinander nicht aus, brechen die Bereiche innerhalb
des Serverrahmens um. Serverrahmen und ICE-Bereich richten ihre Wunschbreite
nach dem Inhalt und bleiben auf die verfügbare Brettbreite begrenzt. Auch
ab sieben ICE gibt es keine zusätzliche feste Breitenbegrenzung. Nach einem
Umbruch steht dem ICE-Bereich die Breite der neuen Zeile zur Verfügung.
Erst wenn der ICE-Stapel selbst dort zu breit ist, lässt er sich innerhalb
seines Bereichs horizontal scrollen.

Die lokalisierte Chronik übernimmt den öffentlichen
Inside-Job-Bypass samt ICE-Identität auch aus dem zugehörigen Rez-Pass-Event.
Fortsetzungsereignisse tragen mit `runDestination` und bei ICE zusätzlich
`runDestinationIcePosition` das öffentliche Ziel aus dem Engine-Folgezustand.
Die Chronik zeigt damit „zu ICE n“ oder „zum Root“, ohne die Position aus dem
aktuellen Spielbrett oder der zuvor passierten ICE-Nummer zu erraten.

Bei Kartenfähigkeiten beschreibt die lokalisierte Chronik das Auflegen und
Entnehmen gespeicherter Credits aus `hostedCreditsAdded` beziehungsweise
`hostedCreditsTaken`. Nur wenn `hostedCreditsAfter` ausdrücklich null Credits
ausweist, nennt sie die Entnahme „alle Credits“ samt Menge. Der aktuelle
Kartenstand ist dafür keine Quelle.

Runstartende Events erhalten in der lokalisierten Chronik ihre Run-Farbe
aus dem öffentlichen Kennzeichen `runnerEventRun: true` bei `play_event`.
Kartenname, Regeltext und ein Serverziel allein bestimmen diese Zuordnung nicht.
Der Karteneintrag fasst Ausspielen und gleichzeitigen Runstart zusammen. Der
öffentliche `start_run`-Folgeeffekt zum selben Server erscheint darin einmal.
Runstarts durch installierte Karten eröffnen ihre Gruppe anhand des tatsächlich
öffentlichen `start_run`-Ergebnisses. Bereits im Haupttext beschriebene bezahlte
Überlastungs-Runs zeigen diesen Folgeeffekt einmal; Quelle, Überlastung,
Aktionsnummer und weitere Ergebnisse bleiben erhalten. Ein noch offenes
Run-Zahlungsfenster gilt nicht als gestarteter Run. Die native Regression
`features/chronicle/chronicle-card-run-start.test.tsx` prüft Panorama 2.0
mit HQ/F&E, nachfolgenden Run-Schritten, beiden Sichten und DE/EN/FR in
beiden Chronikmodi.
Der Verzicht auf einen optionalen Bonus-Run bleibt als Entscheidung in der
Gruppe des gerade abgeschlossenen Runs.

Chronikeinträge trennen Aktions- und Gruppenfarben: Symbol und linke Markierung
zeigen die Aktionskategorie, Fläche und Rahmen die Gruppe (Corp blau,
Runner/Run violett). Diese Trennung gilt auch im hellen Farbschema; dort
mischt der Hintergrund 12 % Gruppenfarbe in die Panel-Farbe.
Kartenaktionen verwenden Orange für Symbol und linke Markierung, damit sie
sich in beiden Farbschemata deutlich von grünen Credit-Aktionen unterscheiden.

Die Chronik und schwebende Aktionshinweise verwenden dasselbe abgerundete
Badge für die Aktionsnummer im Zug. Runner-Aktionen erhalten ein grünes,
Korp-Aktionen ein oranges Badge. Es verwendet dieselbe öffentliche
Aktionsnummerierung und zeigt bei mehreren verbrauchten Aktionen den Bereich.
Automatische Folgeeffekte erhalten im schwebenden Hinweis keine Aktionsnummer.

Bei einer Änderung des Credit-Kontos zeigt der Aktionshinweis Münzsymbol,
vorherigen Stand, neuen Stand und Differenz. Im schwebenden Modus gilt das
auch für eigene Aktionen. Für beide Seiten liefert `publicPayload.creditChanges`
die tatsächlich geänderten öffentlichen Kontostände vor und nach der Aktion.
Bei gemischten Zahlungen zeigt die Zeile den Betrag, der tatsächlich vom
Konto abging. Bei zusammengefassten KI-Pumps reicht die Anzeige vom ersten
bis zum letzten Stand der Gruppe.

### Ereignisse, Schaden und automatische Fortsetzung

Die Hooks unter `apps/web/features/actions/` arbeiten mit der öffentlichen
Ereignisliste der aktuellen Spielseite. `useAccessEvents` verarbeitet Zugriffe
und Markierungen aufgedeckter Karten gemeinsam. `useActionCueEvents` wartet
für Hinweise und Schaden auf den Kartenkatalog. Beim Einstieg bildet die
vorhandene Chronik den Ausgangspunkt. War sie leer, zählt bereits das erste
nachfolgende Ereignis.

Die erste unbestätigte Schadensmeldung bleibt sichtbar, auch bei Spielende.
Gehört sie zum sichtbaren Zugriff, zeigt sie das Zugriffsfenster. Andernfalls
erscheint sie im eigenen Schadensfenster. Eine Bestätigung entfernt nur die
passende erste Meldung. Weitere Meldungen folgen in Ereignisreihenfolge.

`useAccessContinuation` und `usePaymentSupport` prüfen nach einem Update
die aktuell angebotenen Aktionen. `useAiPacing` plant einen KI-Schritt nur
für die verbundene Partie und Seite. Offene Undo-Anfragen sperren alle drei
Fortsetzungen. Ein abgelehnter Versand lässt den Hinweis stehen. Bei einem
erfolgreichen KI-Schritt bleiben offene Zugriffs- und Trace-Hinweise bis zum
zugehörigen Ergebnis erhalten.

Schwebende Aktionshinweise starten aus neuen bestätigten Ereignissen im
Spielupdate. Die Anzeige arbeitet die Ereignisse eigenständig und in ihrer
Reihenfolge ab. Wartet bereits ein weiterer Hinweis, verkürzt sich die
Gesamtdauer des laufenden Flyovers auf höchstens 550 ms. Animation und
Ablauf verwenden dieselbe Dauer und jede Meldung hat ihre eigene Identität.
Ein einzelner Flyover nutzt die eingestellte Dauer. Bestätigungspflichtige
Fenster behalten ihre eigenen Ablaufregeln.

Programm-Trash-Subroutinen bleiben einschließlich Zielauswahl und Auflösung
in der aktiven Run-Gruppe. Die Engine kennzeichnet ihre Zielauswahl mit
`trash_installed_program`; die lokalisierte Aufforderung nennt ausdrücklich
ein installiertes Runner-Programm zum Trashen statt einer allgemeinen
Kartenauswahl. Die lokalisierte Chronik nennt ICE, Subroutine und
das tatsächlich getrashte Programm aus den öffentlichen `resolvedEffects`
(`cardsTrashed`, `cardDefinitionId`, `cardTitle`). Eine offene Zielauswahl,
eine Zahlung gegen das Trashing und ein Ergebnis ohne Trash werden getrennt
benannt; fehlende Zielidentität bei bestätigtem Trash wird sichtbar diagnostiziert.

Bei einer zusammengefassten einzelnen Runner-Ziehsequenz verwendet die
lokalisierte Chronik die öffentliche Bruttozahl `drawCardsAmount` aus der
Engine-Quote. Unterbrechungen durch City Surveillance begrenzen den Eintrag
dadurch nicht auf den ersten Teilschritt. Ein kurzer Stack und eine
verpflichtende Zusatzziehung bleiben über dieselbe Quote berücksichtigt.

Die lokalisierte Chronik zeigt eine Subroutine vom Typ
`set_runner_run_lock_actions` mit Quelle, Subroutinennummer und der Dauer aus
`resolvedEffects.amount`. Haunting Inquisitions Sperre für die nächsten sechs
Runner-Aktionen bleibt dadurch ein eigener Run-Eintrag vor dem Run-Ende durch
Subroutine 2. Die Darstellung erfindet bei fehlender Dauer keinen Wert,
sondern nennt die fehlende Ereignisinformation. Ein Engine-basierter
Chroniktest prüft beide Einträge in allen drei Sprachen.

## Zugriffspräsentation und Aktionskapazität

Die Oberfläche bündelt öffentliche Karte, Zugriffseffekt, Damage sowie Trash-
oder Steal-Ergebnis in einer kontrollierten Access-Präsentation. Maximal eine
blockierende Ereignispräsentation ist gleichzeitig sichtbar; ein Agenda-
Zugriff erhält kein zweites konkurrierendes Fenster für sein Stehl-Ergebnis.
Bestätigungspflichtige Stufen halten lokales KI-Pacing an. Bereits eintreffende
Serverereignisse werden geordnet gepuffert; der Serverzustand bleibt autoritativ.

Wenn eine Seite der anderen Karten vorzeigt, öffnet `nextOpponentReveal`
für die Gegenseite ein gemeinsames Fenster pro Ergebnis. „Ansehen beenden“
bestätigt alle Karten darin, einschließlich mehrfacher Exemplare. Weitere
offene Ergebnisse folgen in Ereignisreihenfolge. Der nächste automatische
Bot-Schritt wartet auf die Bestätigung. Sie gilt lokal pro Partie, Seite und
Ereignisrevision und bleibt auch nach langen Zugriffsfolgen erhalten.

Bei *Personalabbau* und *Konzernverhandlungszentrum* öffnet erst das
[bestätigte Ergebnis der HQ-Auswahl](../engine/public-event-payload-architecture.md#auswahlbeginn-und-effektergebnis)
die Ansicht „HQ-Agenden vorgezeigt“. Bei *Personalabbau* sind die Wertung,
die Credits und das Mischen in F&E zu diesem Zeitpunkt bereits erfolgt.

Für Archiv-Rücknahmen, hinterlegte Operationen, Stack-Suchen, die Auswahl
aus den obersten Stack-Karten und vorgezeigte Hardware aus der Hand liest
`opponentCardReveal` ausschließlich die freigegebenen Ergebnisse der
Spielersicht. Bei *Pakt mit Viacox* liefert der für die Korp sichtbare
Würfeleffekt die vorgezeigte Handkarte. Bei *Ersatz laut Stückliste* gehört
das Fenster zum Vorzeigen des gewählten Upgrades. Ein späterer Abschluss
der Installation öffnet es kein zweites Mal. Private Suchen, leere Auswahlen
und abgelehnte Angebote öffnen kein Fenster. Eigene Sichtungsentscheidungen
wie bei *Wundertüte* behalten ihren vorhandenen Dialog.

Auf schmalen Bildschirmen bleibt der Schließen-Knopf neben der Überschrift.
Kartenbreite, Ereignissymbol und Abstände sind kompakter; die Kartenbreite
berücksichtigt die dynamische Viewporthöhe. Der Dialog wahrt die Safe Areas,
Texte und Aktionen bleiben vollständig, Touch-Schaltflächen mindestens 44px hoch.
Bei umfangreichen Inhalten bleibt der Dialog scrollbar.

Im eigenständigen Schadensfenster stehen Schadenshöhe und -art in der
Überschrift, die Quelle darunter und das Motiv rechts im Kopfbereich. Die
Änderung der Handkartenzahl steht direkt über den verlorenen und verbliebenen
Karten. Nur eine vom Ereignis bestätigte Flatline erhält eine
Markierung in der Leiste und die Überschrift „Flatline“.

Im Schadensfenster und beim Zugriff zeigt `DamageLostCards` dem Runner die
[verlorenen Handkarten](../engine/damage-runtime-architecture.md) des aktuellen
Treffers mit Motiv und Kartennamen. Gleiche Exemplare erscheinen einzeln.
Ein Klick öffnet das vollständige Kartenbild in der gewählten Kartensprache.
Schließen und Escape kehren zur Karte zurück. Erst „Weiter“ bestätigt den
Treffer. Bei vollständiger Abwehr und Flatline entfällt die Kartenliste.

Multiaccess verwendet Ereignisidentitäten im jeweiligen Matchkontext,
einschließlich Fortschritt `Zugriff n von m`. Zwei Kopien derselben Karte
bleiben getrennte Zugriffe. Unbestätigte Zugriffe überleben nachfolgende
Installations- oder Zugendeereignisse. Bestätigte Ereignisidentitäten gehören
zum jeweiligen Match und zur Spielerseite; redigierte Zugriffe offenbaren keine Karten.
`access-presentation.test.ts` und `access-presentation-queue.test.ts` prüfen
diese Präsentationsgrenzen.
Chronik und Zugriffsfenster lesen die öffentliche Zahlungsentscheidung
gemeinsam aus `access-payment.ts`. Die Antwort gehört zum Zugriff
mit passender Ereignisnummer und Revision vor der nächsten Karte.
Die Korp-Wahl zeigt bei `accessAdvancementCost` die Zahl der zu entfernenden
Entwicklungsmarker. Nach der Entscheidung stehen Verzicht oder tatsächliche
Entfernung und Kreditverlust auch während der folgenden Trashwahl im Fenster.

Bestätigte Zugriffs-, Anzeige-/Expose- und Run-Ergebnisfenster werden über
`useMatchPresentationDismissals` im lokalen Browserspeicher pro Match und
Spielerseite gehalten. Die Wiederaufnahme liest diese Bestätigungen vor der
Ableitung der Fenster; ein erneuter Beitritt oder ein Neuladen setzt sie nicht
zurück. Gespeichert werden ausschließlich Präsentationsidentitäten und bei
öffentlichen Ereignissen deren `historyRevision`, keine Karten oder Credentials.
Die Revision unterscheidet neue Ereignisse mit wiederverwendeter Nummer nach Undo.
Bei einem Mehrfachzugriff bindet die Anzeige die Ereignisnummer und
`historyRevision` bereits an die sichtbare Karte. Die automatische Fortsetzung
bestätigt diese Identität erst, wenn die nächste Karte erscheint. So darf das
erste Ereignis inzwischen aus der übertragenen Chronik herausfallen. Eine
nach Undo neu belegte Nummer oder ein anderer Breach beendet die alte
Fortsetzung ohne Bestätigung.
Unbestätigte und neue Ereignisse bleiben anzeigbar; offene Engine-Choices und
LegalActions bleiben autoritativ. Speicherfehler werden mit Owner und Operation
diagnostiziert, ohne eine Bestätigung nur im Arbeitsspeicher vorzutäuschen.
`match-presentation-dismissals.test.ts` prüft Wiederaufnahme, Match-/Seitenwechsel,
neue Ereignisse, Undo und die Persistenzgrenzen.

Das Access-Start-Runfenster enthält passende angebotene HQ-/R&D-Mole-Aktionen
und die Fortsetzung `Access beginnen`. Zugehörige Choices bleiben an die
aktuelle LegalAction gebunden. Die Aktionsleiste zählt eine bezahlte Aktion
über unterbrechende Zahlungsfenster anhand desselben Aktionsordinals nur
einmal; echte zusätzliche Aktionen bleiben sichtbar.

Die Spielerleisten zeigen die
verbleibenden Aktionen der Zugseite aus der Spielphase. Während eines Runs
bleibt der Runner sichtbar, auch wenn die Korp über das Rezzen von ICE
entscheidet. Die Kapazität der Aktionsleiste gehört zum jeweiligen Zug.
„Zug beenden“ ist rot hinterlegt, solange die Zugseite noch Aktionen hat.
Nach der letzten Aktion wechselt die Schaltfläche zur Standardfarbe.
Die Automatik darf nur das reguläre Zugende (`end_turn` mit Quelle
`game_rule`) absenden, wenn es die einzige eigene Aktion ist.
Auch Karten wie Kredit aus Chiba und Aubrey verwenden `end_turn`.
Solange eine solche Wahl offen ist, entscheidet die spielende Person.
„Zum Zugende gehen“ leitet das [Runner-Zugende](../engine/README.md#freiwillige-aktionen-am-runner-zugende)
ein. Diese Aktion wird nie automatisch abgesendet. Bei verstärktem
Fensterhalt bestätigt der Runner auch „Zug beenden“ immer selbst.
Die Chronik zeigt den Verzicht auf Restaktionen getrennt vom Abschluss.
Beim freiwilligen Trashen von Kredit aus Chiba nennt die Aktionsliste
den Kartentitel in der gewählten Kartensprache und bei mehreren Exemplaren
dieselbe Nummer wie im Rig. Der Button zeigt den fälligen Betrag und warnt
bei fehlender Deckung vor dem Spielverlust. Beides folgt dem aktuellen
Zahlungsangebot der Engine. `end-turn-trash.test.tsx` prüft die Anzeige
vor und nach dem Trashen eines Exemplars in DE/EN/FR.
Die Chronik unterscheidet den Gewinn der Valu-Pak-Aktionen, die einzelnen
Installationen und den Verzicht auf verbleibende Aktionen.
`valu-pak-install.test.tsx` prüft die Hostwahl und die sichtbaren Ergebnisse
in beiden Spieleransichten.

Bewegung, Zugriff, Damage, Trace, Pumpen und Trash erhalten ihre Ambience aus
dem fachlichen Präsentationszustand, nicht aus dem Kartentyp. Ein Zugriff auf
ICE bleibt daher eine Zugriffspräsentation. Serien zeigen abgeschlossene
Wertungen als `Endergebnis`, laufende als `Zwischenstand`; Detailwerte sind
sekundär.

Deckmodus und Spielart sind getrennte Angaben. In der geschlossenen
Ergebniszeile kennzeichnet ein kleines Paket (Sealed) oder ein Kartenstapel
(Constructed) die belegte Deckherkunft; bei fehlender oder widersprüchlicher
Herkunft steht Unbekannt. Der zugängliche Symbolname und die ausgeschriebene
Detailangabe sind lokalisiert. Datum und eigene Aufklappaktion bleiben in
schmalen Ergebniszeilen erreichbar. Die Serverprojektion enthält nur den
optionalen Deckmodus aus der gebundenen Sealed-Herkunft bzw. den aufgelösten
Teilnehmerdeck-Bindungen, keine private Pool-/Decklistenkennung. Für Serien
gilt der gemeinsame Modus nur bei übereinstimmend belegten einzelnen
Ergebnissen. Private Sealed-Spiele bleiben aus öffentlichen Listen ausgeschlossen
und erscheinen ausschließlich im zugelassenen persönlichen Ergebnisabruf.
Kartensets, Decknamen, Gegnerart und Punkte sind keine Herkunftsmerkmale.

Unter „Alle“ gruppiert die öffentliche Spieleliste offene, laufende und abgeschlossene Partien in dieser Reihenfolge. Leere Gruppen entfallen. Ein einzelner Statusfilter zeigt die Treffer direkt und bewahrt die Klappstellung für „Alle“. Gibt es nach erfolgreichem Laden keine offene Partie, führt „Eigenes Spiel erstellen“ bei „Alle“ und „Offen“ aus der Startseite zur Spielvorbereitung. Die Statusgruppen lassen sich unabhängig ein- und ausklappen; abgeschlossene Gruppen sind standardmäßig eingeklappt. Zähler beziehen sich auf den Teilnehmerfilter. Einzelne Details öffnen sich innerhalb des Eintrags; abgeschlossene Partien belegen geschlossen eine Zeile mit Gewinner, Ergebnis und Datum. Bei laufenden eigenen Partien erscheint Fortsetzen statt Zuschauen. `useMatchLists` hält Teilnehmerfilter,
Statusfilter und eingeklappte Gruppen für die Startseite und die laufende Partie gemeinsam
im `sessionStorage` des Browserreiters, getrennt nach Anmeldesitzung und
Gastzugang. Reiterwechsel, Seitenrückkehr und Listenaktualisierungen behalten
die Auswahl. Die PIN-Eingabe bleibt lokal im jeweiligen Listenfenster.

Öffnet ein Trace ein Tag-Verhinderungsfenster, zeigt das Trace-Ergebnis zunächst
die offene Entscheidung. Folgeereignisse mit derselben öffentlichen
`imminentEventId` aktualisieren dieselbe Meldung mit den verhinderten und den
tatsächlich erhaltenen Tags. Öffentlich identifizierte Verhinderungsquellen
erscheinen mit Kartennamen. Das bestätigte Ergebnis bleibt bis „Weiter“ stehen
und hält bis dahin die automatische KI-Fortsetzung an.

## Wo Ändern?

- Spielbrett-/Ressourcenanzeige: `features/game-board/`.
- Action-Buttons, Kostenchips, Floating-/Dock-Controls: `features/actions/`.
- Kartenbild-Overlays und Regelntext-Segmente: `features/cards/`.
- „Meine Spiele“ zeigt öffentliche und private Lobbys und laufende Kontopartien vor den Ergebnissen, zuletzt aktualisierte zuerst. Vor Spielbeginn zeigen die Einträge den Lobby-Status und „Zur Lobby“. Nach dem Start lautet die Aktion „Partie fortsetzen“. Private Partien tragen eine eigene Kennzeichnung. Nur die öffentliche Übersicht filtert standardmäßig auf Mensch gegen Mensch.
- Unter „Meine Spiele“ gelten Zeitraum, eigene Seite, Gegnerart, Modus und Ergebnis gemeinsam für die aufklappbare Spielstatistik und die abgeschlossenen Partien. Der Browser merkt sich den Öffnungszustand je Konto. Das Profil enthält keine eigene Statistik oder Ergebnisliste.
- Der Server aggregiert alle Treffer und lädt über den Verlaufscursor die nächsten 20 Partien mit ihren verfügbaren Ergebnisdetails. Serienpartien erscheinen einzeln. Ein Filterwechsel beginnt auf der ersten Seite. Schnelle Filteränderungen werden 150 ms lang gebündelt. Beim Blättern bleibt die Filterstatistik bis zum Aktualisieren oder zum nächsten Filterwechsel erhalten. SQLite liest für die Ergebnisliste nur die Metadaten der Trefferseite. Erst ein fehlendes Ergebnis einer abgeschlossenen Partie erfordert das Nachladen des Spielstands. Bei Seiten-, Modus- oder Ergebnisfilter entfällt die Serienwertung. Partie-ID, Hash und zulässiger Protokolldownload stehen in den Details. Replays sind direkt erreichbar, solange sie verfügbar sind.
- Unter „Neues Spiel“ zeigt `features/games/ContinueGames.tsx` nur für die zuletzt aktualisierte eigene Lobby mit freiem Platz (`waitingForJoiner`) einen kompakten Hinweis mit „Zur Lobby“. Ist keine solche Lobby erreichbar, bleibt die Fläche frei. Die verbundene Lobby behält ihre eigene Ansicht.
- Storage-Key oder LocalStorage-Legacy-Pfad: `lib/storage-keys.ts` oder `lib/local-storage.ts`.
- Globale Farben, Z-Index und Theme-Tokens: `app/styles/tokens.css`.

## Zentrierung der Ansichten

Die Startnavigation führt zuerst „Spiele finden“, „Neues Spiel“ und „Meine Spiele“,
dann „Katalog“, „Decks“, „Optionen“ und „Profil“ (für Gäste „Konto“).
In der Partie stehen dieselben Werkzeuge in derselben Reihenfolge. „Neues
Spiel“ entfällt dort. Außerhalb des Spielfelds steht „Aktives Spiel“ an
erster Stelle. Die deutschen Menünamen verwenden „Spiel“, Meldungen über
eine konkrete Begegnung „Partie“. Bei Serien bleibt „Spiel“ die Bezeichnung
für ein einzelnes Spiel der Serie. Matchpunkte und Matchserie sind Fachbegriffe.
Nach der Anmeldung und
beim Öffnen mit bestehendem Konto erscheint die Spieleliste mit offenen
Partien zuerst. Gäste starten bei „Neues Spiel“. Direkte Beitritte, die
Wiederaufnahme einer Partie und das KI-Training aus der Lobby haben Vorrang.
Mit Porträt nutzt die Leiste auf dem Desktop bis zu 1100 Pixel Breite.
Bis 940 Pixel bleiben Porträt und Profilbeschriftung sichtbar, der Name
bleibt als Tooltip und für Screenreader verfügbar.

Startnavigation, Hinweise und die äußeren Panels der Startseite bleiben
horizontal zentriert. Die zusätzlichen Workspaces einer laufenden Partie
zentrieren ihre Panels innerhalb der verfügbaren Breite. Spielbrett und Replay
verwenden ihre volle Arbeitsfläche.

Auf schmalen Displays dürfen Kopfzeilen und Lobby-Aktionen umbrechen.
„Meine Spiele“ lässt dafür die Aktualisieren-Schaltfläche in eine neue Zeile
wechseln. Die Inhaltsraster öffentlicher Spiele sowie von Lobby und Lobby-Chat
begrenzen ihre Spalte mit `minmax(0, 1fr)`, damit Teilnehmernamen und Eingaben
die Panels nicht verbreitern oder über deren Rand schieben.
Die [Optionen](options-defaults.md#aufbau-und-bedienung) nutzen die Breite
ihres Containers. Bis 820 Pixel stehen die Gruppen untereinander, bis
560 Pixel verteilen sich die fünf Tabs auf zwei Zeilen. Die Pfeiltasten
wechseln den Tab, Pos1 und Ende springen zum ersten und letzten Tab.
Die Steuerelemente bleiben in der Lesereihenfolge per Tabulator erreichbar.

## Gemeinsame Gestaltung der Startseiten und Match-Ansichten

Startseite und laufende Partie verwenden für Katalog, Deck-Editor, Spiele, Meine Spiele und Optionen dieselben Panels. Beide Container tragen die Klasse `workspaceSurface` und teilen sich in `apps/web/app/styles/entry.css` die Farben für Day und Night, das Raster, die Leiterbahnen, die Navigationsleisten und die Schalter. Die Akzentfarbe markiert aktive Elemente. Violett kennzeichnet Runner, Blau die Korp. Die Seitenüberschriften verwenden das jeweilige Navigationssymbol im Sechseck. Im Deck-Editor kennzeichnen dunkle Kopfzeilen die einzelnen Bereiche. Kartenbilder und Eingabefelder liegen auf ruhigen Flächen. Die Match-Navigation behält den Rückweg zur Partie. Spielbrett, kompakte Spielnavigation und Dialoge stehen außerhalb der gemeinsamen Fläche.

## Spielstart

Vor „Lobby erstellen“, „Spiel starten“ oder „Simulation starten“ zeigt die
Constructed-Spielvorbereitung Zugang, Zuschauer und Replay-Freigabe an.
Bei zwei Menschen ist die eigene Freigabe die Obergrenze. „Ändern“ öffnet
die erweiterten Optionen oder führt bei einer privaten Lobby zur Zugangswahl.
Die Strategiehinweise nennen Deck, Bot und Unterstützungsstand. Erläuterungen
sind aufklappbar, Einschränkungen und Warnungen bleiben sichtbar.

Die Steuerung der Partie liegt unter `apps/web/features/match-session/`.
Der Spielbeginn erscheint einmal je Partie im Meldungsverlauf. Beim
erneuten Öffnen der Partiedetails oder beim Neuladen desselben Tabs
bleibt es bei diesem Eintrag. Der Informationsdialog
zeigt den aktuellen Stand.

Die Hauptseite bindet die Eingaben, die aktuelle Sitzung und die sichtbaren
Meldungen an die folgenden Module.

- `match-entry.ts` bereitet Deckauswahl, Erstellen, Beitritt und Rückkehr über das Konto vor. `match-entry-request.ts` bindet genau einen laufenden Einstieg an Sitzung und Accountkontext; `useMatchEntryRequests.ts` verbindet diese Sperre mit der sichtbaren Ladeanzeige.
- `match-transitions.ts` eröffnet neue Sitzungen und führt eingehende Sichten durch `match-session-state.ts`. Eine ausstehende Deckübergabe führt in die Lobby. Erst mit der Spieleransicht öffnet sich das Brett. Das gilt auch bei Neuerstellung und beim nächsten Spiel einer Serie.
- Der Startbereich zeigt die Kontoanmeldung unabhängig von der Spielverbindung. Nur ein fehlgeschlagener Serverkontakt meldet Unerreichbarkeit. Bei einer unterbrochenen Spielverbindung bleibt die Wiederherstellung verfügbar. Lehnt der Server die aktuelle lokale Sitzung mit `invalid_token` oder `not_found` ab, löst der Client nur diese Sitzung mit ihren bisherigen Verbindungsdaten. Das Fortsetzen über das Konto bleibt unabhängig davon möglich.
- `match-recovery.ts` verarbeitet Wiederverbindungslinks vor Einladungen. Eine Einladung zur bereits gespeicherten Partie öffnet deren Sitzung. Eine andere Einladung befüllt das Beitrittsformular. Nach einem Sitzungswechsel dürfen verspätete Antworten der vorherigen Wiederherstellung keine Ansicht mehr öffnen. Dafür aktualisiert `usePlayerSession` die Sitzungsreferenz bereits beim Setzen der Sitzung.
- `match-lifecycle.ts` steuert Abbruch, Verlassen, Aufgabe, Aufbewahrung, Neuerstellung und Serienfortsetzung. Die lokale Anzeige verarbeitet beim Abschluss nur die Antwort für die handelnde Seite. Bei der Rückkehr zur Einrichtung bleibt eine fortsetzbare Serie verfügbar.

`match-flow.test.ts` prüft die Übergänge mit simulierten Serverantworten und einer von der Engine erzeugten Spielersicht.

### Gemeinsame Zustandsübernahme

HTTP-Antworten und WebSocket-Updates verwenden denselben synchronen Owner.
Sein Snapshot enthält die aktuelle Sitzung und genau eine sichtbare Sicht:
Lobby, Spielersicht oder keine Sicht während der Wiederherstellung. Dadurch
können Lobby und Brett nicht aus verschiedenen Übernahmen stammen.

Jede Anfrage und jede Verbindung ist an die Sitzungsrevision gebunden.
Die Annahme prüft zusätzlich Partie, Spielseite und die zuletzt akzeptierte
`matchVersion`. Abgewiesene Sichten ersetzen den aktuellen Stand nicht und
lösen keine auf diesen alten Daten beruhenden Folgeeffekte aus. Ein Wechsel
zu einer anderen Partie oder Spielseite beginnt
einen neuen Versionsbereich. Erneuerte Zugangsdaten derselben Partie und Seite
erhalten den bereits bestätigten Spielstand, beenden aber die Bindung alter
Anfragen. Undo darf bei höherer `matchVersion` eine niedrigere Engine-
`stateVersion` liefern.

Eine akzeptierte HTTP-Sicht aktualisiert auch die Aktions- und Chronikbasis
des Transports. Der bestehende Schutz gegen Aktionen mit veralteten Versionen
bleibt wirksam. Die Regressionen in `match-session-state.test.ts`,
`match-flow.test.ts` und `match-transport-connection.test.ts` prüfen beide
HTTP-/WebSocket-Reihenfolgen, alte Lobbyantworten, Sitzungswechsel und die
weitere Aktionsübermittlung.

Die erfolgreiche Bestätigung eines Lifecycle-Auftrags bleibt von der
Übernahme seines mitgelieferten Snapshots getrennt. Ein aktueller Auftrag
darf seinen Bedienablauf abschließen, auch wenn bereits eine neuere Sicht
vorliegt. Recovery- und Abschlussfolgen verwenden dabei den tatsächlich
angenommenen aktuellen Zustand.

### Ein laufender Einstieg

Erstellen, Beitreten und Account-Wiederaufnahme teilen eine Auftragssperre,
die vor dem ersten asynchronen Vorbereitungsschritt gesetzt wird. Beide
Einstiegsschaltflächen sind währenddessen gesperrt; der laufende Vorgang
zeigt seinen lokalisierten Ladestatus. Nach jedem Vorbereitungsschritt und
jeder Antwort wird geprüft, ob der Auftrag noch zur aktuellen Sitzung und
zum Accountkontext gehört. Überholte Antworten öffnen keine Sitzung und
überschreiben keine neuen Meldungen. Ein Fehler gibt die Sperre für einen
ausdrücklichen neuen Versuch frei. Das Ende eines alten Auftrags darf die
Sperre eines neueren Auftrags nicht lösen. `match-entry.test.ts` prüft diese
Abläufe mit kontrollierter Antwortreihenfolge.

Die Gestaltung in `apps/web/app/styles/match-start.css` verwendet die Seitenfarben des Spielbretts für Runner und Korp. Die Startnavigation bleibt auf kleinen Bildschirmen zweizeilig. Die Kontoauswahl lädt mit `aria-busy` am Formular. Gespeicherte Einstellungen werden weiterhin automatisch angewendet und aktualisiert. Am Spielstart entfällt die dauerhafte Speicher- und Rücksetzzeile.

Unter **Erweiterte Optionen** stehen die Schalter zusammen. Zeit pro Seite und Kulanz erscheinen bei aktiver Spielerzeit. Beim Ausschalten der Uhr bleiben die Werte erhalten. Die Trace-Auswahl zeigt den Modus, der Begleittext erläutert Gebote und Gleichstand.

Der Profilkopf der Matcherstellung bietet Constructed und Sealed zur direkten
Auswahl an. Im Trainingsmodus entfällt die Wahl. In Sealed stehen Spielart
und Format in denselben Auswahlleisten wie in Constructed. Die sechs
Booster-Sets zeigen Hülle, Karten je Booster und die Menge. Die Summe pro
Person aktualisiert sich beim Ändern der Mengen oder des Vital-Pakets.
Die verbindliche Zuteilung bzw. Einladung setzt „Boostermischung prüfen“
für die aktuelle Auswahl voraus. Die Nebenaktion bleibt dezent. Bei
gesicherten Agendapunkten lassen sich die Grenzen und der Hinweis zur
Spielbarkeit aufklappen. Risiken und Sperren bleiben direkt sichtbar.
Die Startmaske trennt „Neues Spiel“, „Einladung annehmen“ und
„Vorbereitung fortsetzen“. Nur der gewählte Bereich ist sichtbar.
„Vorbereitung fortsetzen“ zählt Vorbereitungen und offene Einladungen zusammen.
Unter „Meine Spiele“ bleibt „Sealed“ zunächst eingeklappt und zeigt
die beiden Anzahlen getrennt. Die Codeeingabe steht ausschließlich unter
„Neues Spiel → Sealed → Einladung annehmen“.
„Liste aktualisieren“ lädt beide Listen neu. Ein Einladungscode zeigt erst
die vereinbarten Einstellungen an. Die Annahme erfolgt separat.
Nach dem Erstellen öffnet sich die Liste mit Code, Ablaufdatum und Widerruf.
Eine offene asynchrone Einladung zählt einmal und bietet dem einladenden
Konto sofort „Deckbau öffnen“ an. Der Spielstart bleibt bis zur Annahme
ausgeblendet. Für Fristen, Poolbindung und Spieloptionen gilt
[SEALD 1](../deck-modes/sealed/sealed.md#start-und-einladung).
Die Startmaske nutzt das zweispaltige Raster
von `.matchStartSection` nur für Zeilen mit eigener Beschriftung.
Bei der Sichtprüfung den Weg von „Neues Spiel“ bis zur Zuteilung einschließlich
Serienoptionen und Einladungsfeld auf Desktop und Mobilgeräten prüfen.

Spielart und Matchformat bleiben als direkt sichtbare Auswahlleisten verfügbar.
Die aktive Taste trägt eine leuchtende Unterkante. Ein Lichtreflex läuft beim
Auswählen einmal über die Taste und entfällt bei reduzierter Bewegung.
Die Spielanzahl bleibt sichtbar. „Feste Seiten“ startet bei einem Spiel ein
Einzelspiel (`rules_match`), bei 2–6 Spielen eine feste Paarung (`fixed_pairing_repeat`).
„Seitenwechsel“ (`two_game_side_swap`) umfasst 2–6 einzelne Spiele mit gemeinsamer
Wertung. Beim Wechsel vom Einzelspiel sind es zwei. Eine gewählte Serienlänge
bleibt beim Wechsel der Seitenoption erhalten. Der Hinweis erklärt die aktuelle
Auswahl. Die Tooltips für Spielart und Format öffnen sich bei Mauszeigerkontakt,
Tastaturfokus oder erneutem Antippen der aktiven Taste.
In den erweiterten Einstellungen erklären Tooltips bei Mauszeigerkontakt
und Tastaturfokus die Testkonstellation, den Countdown und die Kulanz je
Entscheidung. Das Regelformat steht ab dem Erstellen fest und erscheint
in der Lobby neben den übrigen Partieangaben.

Kompakte Beschriftungen benennen die Startseite der jeweiligen KI.
Bleibt der Mauszeiger kurz auf einer Set-Hülle, erscheint beim Spielstart,
in den Filtern, den Deckinfos und im Katalog eine vergrößerte Vorschau
mit lokalisiertem Aufdruck. Set-Schaltflächen und Auswahlfelder zeigen
sie auch bei Tastaturfokus. Escape, Scrollen oder Verlassen schließen die
Vorschau. Die Vorschau fängt keine Klicks ab und öffnet sich nicht per Touch.

Die eingeklappte Kartenpool-Auswahl zeigt die Hüllen der gewählten Sets
in Katalogreihenfolge und die Anzahl gewählter Sets von allen verfügbaren
Sets. Die Miniaturen sind 24 Pixel breit und verkleinern sich bei Platzmangel.
Die geöffnete Auswahl zeigt bis zu 90 Pixel breite Hüllen mit Set-Namen und
erklärt, dass mindestens ein Set ausgewählt bleibt. Auch das Originalset
lässt sich abwählen, sobald ein anderes Set ausgewählt ist.

Angemeldete Accounts erscheinen beim Erstellen und Beitreten in einer kompakten
Zeile mit Anzeigenamen und Account-Kennzeichnung. Gäste geben ihren Namen
im Eingabefeld ein.

Beim Erstellen und Beitreten nutzt `matchStartDecks` die gesamte Formularbreite.
Das Runner-Deck steht über dem Korp-Deck. Decknamen dürfen umbrechen. Deckmenüs liegen
über dem Formular und passen ihre Höhe an den sichtbaren Bereich an. Die
Runner-Auswahl öffnet bevorzugt über ihrem Feld, die Korp-Auswahl darunter.
Bei Platzmangel wechselt das Menü die Richtung und bleibt direkt am eigenen
Feld. Der Filter bleibt sichtbar, während die Deckliste separat scrollt.
Ein Fokusverlust ohne neues Fokusziel darf die Auswahl per Touch nicht
unterbrechen. Das Menü schließt bei Auswahl, Escape, Antippen außerhalb
oder Fokuswechsel nach außen. Der mobile Gastfall steht in
`tests/e2e/match-start-deck-groups.spec.ts`.
Vorschau und Deckanleitung stehen als beschriftete Symbolschaltflächen am Deck. Auf
schmalen Ansichten rückt die Deckauswahl unter ihre Beschriftung. Die Hinweise
unter den Decks nennen zusätzliche Angaben zur KI-Deckwahl oder zum Testaufbau.
Serien gegen die KI verwenden standardmäßig die eigenen beiden Decks.
Wer in den erweiterten Optionen separate KI-Decks wählt, sieht und bearbeitet
beide KI-Felder direkt unter den eigenen Decks vor „Match erstellen“.
Die [Deckbindung](../deck-library/local-file-deck-library-2026-05-07.md)
gilt auch nach dem erneuten Laden des Kontos oder Gastprofils.

## Deckeditorlayout

Katalog und Deckeditor zeigen in ihren Filtern 36 Pixel breite Hüllen mit
Set-Namen, Trefferzahl und Auswahlmarkierung. In den Deckdetails und im
Deckmenü des Decktischs zeigt `DeckSetSummary` die tatsächlich enthaltenen Sets
einmalig in Katalogreihenfolge, auch in der Standarddeck-Vorschau. Maßgeblich
sind positive Mengen im Entwurf und der vollständige Deckkatalog vor der
Filterung. Interne Sets bleiben ausgeblendet. Bei fehlender Kartenzuordnung
erscheint ein Hinweis. Ein leeres Deck hat keine Hüllenreihe.

Der Deckeditor nutzt auf der Startseite und während einer laufenden Partie
bis zu 1640 Pixel Breite. In beiden Ansichten bleibt das gesamte Panel
horizontal zentriert; das gilt für Listen- und Tischansicht gleichermaßen.

Ohne ausgewähltes Deck bleibt das jeweilige Spaltenraster erhalten.
Die Listenansicht zeigt die Deckverwaltung links, Deckdetails und Deckliste
in der Mitte sowie die Kartenbibliothek rechts. Ruhige, als Dekoration
ausgezeichnete Platzhalter halten die Vorschau- und Listenflächen sichtbar;
Hinweise erklären die fehlende Auswahl. Deckfelder, Suche und Kartenaktionen
bleiben inaktiv. Die Tischansicht behält ihre zwei Spalten. Die Deckverwaltung
bleibt zur Auswahl, Erstellung und zum Import erreichbar.

Im Tischmodus bündelt `DeckTableHeader` alle Werkzeuge in einer 44 Pixel
hohen Zeile. Der Deckname öffnet die Setübersicht, die Deckleistung und
bei aktivierter KI-Detailanzeige das Deckprofil. In der Standarddeck-Vorschau
liegt dort auch das Kopieren. Das Decksymbol öffnet bei eigenen Decks die
Symbolwahl. Formatprüfung und Ansicht öffnen sich über den Stapeln.
Die Formatangabe zeigt den Status des bevorzugten Formats aus den gemeinsamen
Prüfberichten. Mit „Markieren“ lassen sich mehrere Karten zusammen verschieben.
Bei ungespeicherten Änderungen ersetzt die Speichern-Schaltfläche das Häkchen.
Die Leiste passt sich der Breite der Tischspalte an. Der vollständige Deckname
und die Mengen bleiben im Deckmenü lesbar.

Über 1180 CSS-Pixel Fensterbreite trennt im persönlichen und im Sealed-Tisch
ein [verschiebbarer Balken](../../../apps/web/features/decks/DeckTableDivider.tsx)
den Tisch von der Bibliothek. Ziehen nach links vergrößert die Bibliothek.
Die Pfeiltasten ändern die Breite um 10 Pixel, mit Umschalt um 40.
Pos1 wählt 760 Pixel, Ende 160 Pixel. Escape verwirft den laufenden
Ziehvorgang. Die gespeicherte Breite gilt beim erneuten Öffnen, anfangs
sind es 250 Pixel. Bis einschließlich 1180 Pixel stehen die Bereiche
untereinander und der Balken entfällt.

Der gemeinsame Decktisch zeigt neben den Stapelbedienelementen die Menge
aller Karteninstanzen des jeweiligen Stapels, auch bei leeren und benannten
Stapeln. Sichtbare Zahl und zugängliche Stapelbeschriftung nutzen dieselbe
Mengensumme; die Stapelnummer bleibt davon optisch getrennt. Nur bei Platzmangel
können Bedienelemente in der Auswahlansicht umbrechen.

Die Kartensuche des Deckeditors vergleicht Titel, Regeltext, Typ und Subtyp
sowohl mit den angezeigten Begriffen als auch mit den englischen Kartendaten.
Verbergen Filter weitere Treffer, nennt die Bibliothek deren Anzahl und bietet
das Zurücksetzen der Filter an. `page.tsx` hält Ansicht, Suche und Filter
(`deck-library-filters.ts`), damit sie einen Reiterwechsel überstehen.

In Liste und Tisch steht die Suche im Kopf der Kartenbibliothek neben
„Ansicht“ und „Filter“. Bei wenig Platz rückt sie in eine eigene Zeile
darunter. In beiden Ansichten enthält „Filter“
die Kartenauswahl und bei Sealed auch „Nur verfügbare Karten“. „Ansicht“ enthält die
Sortierung und am Tisch zusätzlich Kartengröße und Überlappung. Anfangs
sind beide Bereiche geschlossen. Beim Öffnen schließt sich der andere
Bereich. Suche, Filter und Sortierung gelten auch bei geschlossenen Bereichen.

Die Bibliothek sortiert standardmäßig nach Typ und Name. Alternativ lassen
sich die Grundkosten auf- oder absteigend sortieren.
Kosten sind die gedruckten Katalogwerte: Rez bei ICE, Node und Upgrade,
Install bei Programm, Hardware und Ressource, Spielkosten bei Prep und
Operation sowie der Entwicklungsbedarf einer Agenda. Null Credits sind
numerische Kosten; fehlende oder variable Kosten stehen in beiden Richtungen
zuletzt. Bei Kosten-Gleichstand zählt der lokal angezeigte Name. Die
Bibliothekswahl bleibt beim Suchen, Filtern und Bereichswechsel erhalten;
die Stapelsortierung und Deckzusammensetzung sind davon unabhängig.

Kartenbibliothek und Deckliste verwenden dieselbe Tastaturnavigation wie
die Katalogliste: Pfeil hoch/runter wechseln den fokussierten Karteneintrag,
Pos1/Ende wählen den ersten/letzten Eintrag der aktuellen Reihenfolge.
Die Vorschau und Auswahlmarkierung folgen; bei Bedarf scrollt die Liste mit.
Gruppenüberschriften werden übersprungen. Suche und Mengenknöpfe behalten
ihre eigene Tastaturbedienung. Die Kartenbibliothek unterstützt dies auch
in der Tischansicht. Die gemeinsame Umsetzung liegt in
`features/cards/card-list-keyboard.ts`; `tests/e2e/deck-keyboard.spec.ts`
prüft beide Listen, Filter, Mengenerhalt und die Tischbibliothek im Firefox.

### Persönliche und Sealed-Editorbereiche

Der gemeinsame Editor hat in der Startansicht einen direkten Bereichswechsel
zwischen persönlichen Decks und vorhandenen Sealed-Vorbereitungen. Direkte
Standarddeck-Vorschauen und persönliche Deckziele öffnen die angeforderte
Constructed-Liste, nie einen zuvor geöffneten Sealed-Pool. Die Sealed-Auswahl
verwendet ausschließlich die authentifizierte eigene Sitzungsübersicht; das
Öffnen lädt den vorhandenen Pool und erzeugt keine Zuteilung, Kopie oder Partie.

Die persönliche Auswahl und Filter bleiben in der Seite erhalten; für jede
Sealed-Begegnung speichert die Seite getrennt Auswahl, Liste/Tisch und Filter
innerhalb derselben Kontositzung. Ein Kontositzungswechsel verwirft den Cache.
Vor einem Kontextwechsel mit ungespeicherten Eingaben muss der betroffene
Entwurf gespeichert, ausdrücklich verworfen oder weiter bearbeitet werden.
Ein fehlgeschlagener Speicherversuch lässt Entwurf und Ansicht unverändert.
Die Bereitschaft eines Sealed-Spiels hängt nicht von einem persönlichen
Entwurf ab, sondern von dessen eigener Vorbereitung und den unveränderten
Zugangs-, Speicher- und Bereitschaftsbedingungen.

Im Sealed-Editor bilden Bereichswechsel, Registrierung, Vorbereitung,
privater Pool und Spielstart einen gemeinsamen Rahmen. Beim Deckbau ist
er zunächst eingeklappt. Die schmale Leiste bleibt unter der Navigation
erreichbar und zeigt Seite, Kartenanzahl, bei Corp die Agendapunkte und
gegebenenfalls die serverseitige Bauzeit. Fehler bleiben sichtbar.
Im Desktop-Decktisch liegen beide eigenständig scrollenden Spalten unter
dieser gemessenen Leistenunterkante. Reicht die verbleibende Fensterhöhe
nicht für die bisherige Mindesthöhe des inneren Tisches plus Reserve,
scrollen Tisch und Bibliothek im Dokument statt in zu kleinen Scrollports.
Die schmale Ansicht behält ihren Dokumentfluss, persönliche Decks bleiben
von der Sealed-Höhenmessung unberührt.
Aufklappen zeigt auch Poolbindung, Serienphase und Decknamen. Einklappen
erhält Auswahlen, Entwurf und Editoransicht. Vor Baubeginn und nach
abgeschlossener Registrierung sind die nächsten Aktionen unmittelbar
sichtbar. Asynchron läuft keine Bauuhr. Im Zwischenbau ohne autoritative Rundennummer steht „Folgepartie“
mit der Serienlänge, nicht eine aus der Seite abgeleitete Rundennummer.
Aufbewahrung und Spieluhr sind davon unabhängig. Die Aktionszeile enthält
genau eine Registrierung und den unmittelbar zugehörigen Status/Fehler.
Mengen stehen kompakt bei den Reglern; Herkunft aus Booster/Vital ist in
Kartendetails und im zugänglichen Kartentooltip sichtbar. Beim Wechsel in
Liste/Tisch bleibt die Poolbeschränkung bestehen. Registrierte, eingefrorene
und feste Zwischenstände bearbeiten keine laufenden Matchsnapshots.

In der Sealed-Kartenbibliothek ist „Nur verfügbare Karten“ standardmäßig
aktiv. Der Restbestand eines eigenen Titels ist die Besitzmenge abzüglich
aller Exemplare im aktuellen Entwurf, unabhängig von dessen Stapelverteilung.
Andere Deckentwürfe verbrauchen keine Exemplare. Listen- und Tischbibliothek
zeigen die Restmenge im Verhältnis zum Gesamtbestand; die Deckliste und
Detailvorschau behalten die verwendete Menge. Ein ausgeschöpfter Titel
verschwindet aus der Bibliothek, erscheint bei deaktiviertem Filter als
schraffierter Titel mit sichtbarer Null und bleibt für Details bzw. Entfernen
zugänglich. Bibliotheksdrops und Kopien im Tisch dürfen den Bestand nicht
überschreiten; Verschieben vorhandener Exemplare verbraucht nichts. Die
Tischbibliothek zeigt den Restbestand kompakt als „1/2“ auf einer halbtransparenten
Fläche in der Kartenmitte. Längere Angaben rücken bei Bedarf vom Setsymbol ab.
Der zugängliche Text bleibt ausgeschrieben. Die Anzeige fängt keine Zeigereignisse
ab. Der Überlappungsregler ist im Sealed-Bereich bei 34 Prozent
begrenzt, um die Mitte bei kleiner Kartendarstellung lesbar zu halten.
Diese Einstellung wird im Sealed-Bereich getrennt vom persönlichen
Bibliothekswert gehalten.
Der Bibliothekszähler verwendet die tatsächlich sichtbaren Titel.

Die [Prüfanleitung für den Deck-Editor](../../runbooks/deck-editor-local-check.md#sealed)
beschreibt die Kontrolle von Überlappungen, Tastaturfokus und Touch im Browser.

## Kataloglayout

Der Katalog nutzt ab 1081 Pixel Fensterbreite bis zu 1640 Pixel Breite und
die verbleibende Fensterhöhe unter Kopfzeile und Navigation. Das gilt auf
der Startseite und als Workspace einer laufenden Partie. Navigation, Hinweise
und Katalog bleiben auf der Startseite horizontal zentriert, auch beim
Wechsel des Layouts auf eine Flexbox-Spalte. Suche und geöffnete
Filter behalten ihren Platz; Trefferliste und Kartendetails scrollen
unabhängig. Die Kartenvorschau wächst mit der Fensterhöhe bis auf 360 Pixel
Breite. Die Höhe der ausgewählten Karte bestimmt nicht mehr die Listenhöhe.
Unterhalb von 640 Pixel Fensterhöhe darf die Desktopseite insgesamt scrollen.
Auf schmaleren Displays stehen Liste und Details untereinander. Im Hochformat
bis einschließlich 600 CSS-Pixel nutzt der Katalog dieselbe Geräteabfrage wie
das Spielbrett. Zunächst ist nur die Liste mit Suche und Filtern sichtbar.
Ein Tipp öffnet die Vorschau am unteren Rand auf 45 Prozent der sichtbaren
Höhe. Weitere Treffer bleiben auswählbar. Das Bild oder der Griff öffnet die
Vollansicht. Dort wechseln horizontale Wischgesten die Karte innerhalb der
gefilterten Treffer. Die Pfeile funktionieren in beiden Ansichten.
Herunterziehen am Griff führt stufenweise zurück, das Schließsymbol direkt
zur Liste. Nur die Vollansicht sperrt die Seite im Hintergrund.

Die Detailfläche ordnet ab 720 Pixel eigener Inhaltsbreite die Kartenvorschau
links und Überschrift, Regeltext sowie Kennzahlen rechts an. Auf schmaleren
Flächen stehen Überschrift, Karte und Informationen untereinander. Die
Vorschau reserviert ihre vollständige Höhe; die scrollbare Detailfläche
komprimiert ihre Inhaltszeilen nicht. Mengenfelder und lange Namen dürfen
umbrechen. Die Firefox-Geometrieprüfung führt `tests/e2e/catalog-layout.spec.ts`.

Beim Blättern aktualisieren sich Auswahl und Überschrift sofort.
`CatalogCardPreview` hält die letzte sichtbare Karte ohne Interaktion im
Katalog, bis Firefox das neue Bild dekodiert hat. Nur die aktuelle Auswahl
darf die Vorschau ersetzen. Bei einem Bildfehler erscheint die Textkarte der
aktuellen Auswahl. Auf dem Spielbrett zeigt die Ladefläche ausschließlich
den Namen der gerade sichtbaren Karte. Verdeckte Karten behalten ihre Rückseite.

Im lokalen Entwicklungsbetrieb lädt der Webclient beim Start die Bildroute
per `OPTIONS`. So kann Next.js die Route vor dem ersten Bildabruf kompilieren,
ohne dafür auf eine konkrete Karte zuzugreifen. Der Entwicklungsserver hält
seine Einträge nach dem letzten Zugriff 15 Minuten vor.

Die Katalogvorschau verwendet dieselbe `CardView` wie das Spiel. Ihr Tooltip
übernimmt die gemeinsamen Einstellungen für Sprache, Bild/Text/Kompakt,
Größe und Verzögerung sowie Fokusbedienung und Anheften per Doppelklick.
Die gemeinsame Kartenansicht misst den geöffneten Tooltip nach Bild-, Größen-
und Fensteränderungen neu und hält ihn innerhalb des sichtbaren Fensters.
Überhohe Inhalte scrollen innerhalb des Tooltips.

Im Kopf der Katalogdetails zeigt die Schaltfläche neben dem Kartentitel
die kleine Hülle des Sets. Anklicken oder Antippen wechselt zwischen Hülle
und lokalisiertem Set-Namen. Die Sammlernummer bleibt sichtbar. Die Wahl
gilt im geöffneten Katalog auch beim Kartenwechsel und beim Blättern in der
mobilen Vorschau. Die Setkennzeichen auf den Karten selbst bleiben unabhängig.

„Decks mit dieser Karte“ öffnet einen modalen Dialog mit Deckname,
Bibliothek und tatsächlicher Kartenanzahl. Er liest die bereits geladenen
Standarddecks und eigenen Decks des aktuellen Kontos beziehungsweise die
lokale Gastbibliothek. Lade- und Fehlerzustände bleiben vom vollständigen
Ergebnis und von einer leeren Trefferliste unterscheidbar. Escape und
Schließen führen den Fokus zum auslösenden Knopf zurück. Dies gilt auch
für den Katalog während einer Partie. Daten- und Sprachprüfungen stehen in
`features/catalog/catalog-card-decks.test.tsx`; die reale Dialogbedienung
prüft `tests/e2e/catalog-keyboard.spec.ts` im Firefox.

Die Detailüberschrift zeigt den Kartennamen in der gewählten Kartensprache.
Bei deutscher oder französischer Kartensprache folgt ein abweichender
englischer Name in Klammern.

Hat ein Eintrag der Trefferliste den Tastaturfokus, wechseln Pfeil hoch und
Pfeil runter zur vorherigen beziehungsweise nächsten sichtbaren Karte.
Pos1 und Ende wählen den ersten beziehungsweise letzten Treffer. Fokus und
Kartendetails folgen der Auswahl; der Eintrag scrollt bei Bedarf ins Sichtfeld.
An den Listenenden bleibt die Auswahl stehen. Die Navigation gilt nur für
die aktuell gefilterte Liste und fängt keine Tasten in Suche oder Filtern ab.
`tests/e2e/catalog-keyboard.spec.ts` prüft Auswahl, Fokus, Scrollen und
Suchfeldbedienung im Firefox.

## Kartenabrufe und Spieluhr

- Startseite und Replay laden den Präsentationsindex über
  `/api/cards/catalog/presentation`. Er enthält Karten-ID, Titel, Typ und Set.
  Die Startseite verwendet das Set auch zur Auswahl verfügbarer Decks.
  Deckfehlermeldungen zeigen bei bekannten Karten den Titel in der gewählten
  Kartensprache und das Set aus demselben Präsentationsindex.
- Der Deckeditor lädt `/api/cards/catalog/decks` gesammelt. Die Antwort enthält
  die Daten für Formatfilter, Listen und Tooltips, Regeltextsuche und
  numerische Sortierung. Die Ansicht verwendet denselben Datensatz für diese
  Funktionen. Beim Verlassen bricht der Client einen laufenden Listenabruf ab.
- Die erweiterte Trefferliste und ihre KI-Inspektionsdaten werden beim Öffnen
  des Katalogs geladen. Abgeschlossene Listen bleiben im Client verfügbar.
  Überholte Suchabrufe werden abgebrochen. Die API sucht im vorbereiteten
  Katalogindex.
- Der Detail-Loader lädt bis zu zwei aktuell benötigte Karten gleichzeitig.
  Bekannte Karten und veröffentlichte Ereignisse bestimmen den Bedarf am
  Spieltisch und im Replay. Im Katalog kommt die ausgewählte Karte hinzu.
  Entfällt ein Bedarf, werden vorgemerkte Abrufe entfernt und laufende
  abgebrochen. Weiterhin benötigte Karten behalten ihren Abruf.
- Die Zeitanker für Partie und Entscheidung gehören zur Matchansicht. Der
  Sekundentakt läuft in `MatchClockCluster`, solange die Uhren angezeigt werden.
- Im Spiel gegen die KI meldet der Matchtransport die Sichtbarkeit des Tabs.
  Die Uhrenanzeige empfängt Zeitupdates für die aktuelle Matchversion direkt.
  Die menschliche Entscheidungszeit folgt der serverseitigen Pause. Die
  Matchlaufzeit zeigt die Dauer seit Öffnen der laufenden Partie.
- Die Chronik speichert aufbereitete Einträge für unveränderte Ereignis- und
  Kontextdaten. Ihre Anzeigereihenfolge und Gruppen berechnet sie beim Öffnen.

## Bewusst Noch Groß

- `features/match-start/useMatchSetup.ts` hält die sichtbaren Deckslots und die Formularauswahl. Erstellen und Beitreten verwenden gemeinsam `features/match-start/resolve-match-deck-pair.ts`. Es bindet Standarddecks an die gewählte Snapshot-ID, lokale Decks an ihren Speicherstand und validierten Snapshot und Zufallsdecks an Teilnehmer, Spielseite und Seed.
- `apps/web/app/page.tsx` verbindet die Sitzungssteuerung mit Spielbrett, Katalog, Deckeditor, Chronik, Einstellungen und Debugansichten.
- `features/match-session/match-transport-connection.ts` behält die zuletzt bestätigte Partieversion auch beim Wechsel in die Lobby. Nur eine vollständige Spielansicht kann als Grundlage für Chronik-Deltas dienen. `match-messages.ts` und HTTP-Transitions verwenden die gemeinsame Annahme in `match-session-state.ts`, bevor sie Brett, Lobby, Hinweise oder Wiederherstellungsdaten ändern.
- `features/actions/useAutomaticActions.ts` bündelt automatisches Passen im gewählten Run, Pflichtziehen, Zugende und Abwerfen. Es verwendet ausschließlich angebotene Aktionen der verbundenen Seite, wartet bei offenen Undo-Anfragen und merkt sich nur erfolgreich übermittelte Aktionen. Die Hauptseite liefert die sichtbaren Dialoge und Effekte, die ein automatisches Zugende blockieren. Eine Zahlungsvorauswahl wird vor dem Absenden gegen Partie, Zug, Run und verfügbare Fähigkeit geprüft.
- `apps/web/app/globals.css` führt die geordnete Importfolge der fachlichen Stylesheets; die Kaskade bleibt über diese Reihenfolge verbindlich.

## Persönliche Fensterhalttaste

Die Fensterhalttaste sitzt mittig neben den beiden Textzeilen im Zugkopf.
Sie bleibt auch im Run und in der geschlossenen Telefonleiste
erreichbar. Sie löst beim Drücken kein Verschieben des Runfensters aus.
Das Pausensymbol steht für „Aus“, Ⅰ für „Normal“ und Ⅱ für „Verstärkt“.
Die Farbe der Taste gehört zur eigenen Seite. Lange Texte dürfen umbrechen.
`WindowHoldControls` bindet die Taste an `windowHoldMode`. Tastatur und Zeiger verwenden
dieselbe Folge. Eine ausstehende Bestätigung sperrt weiteres Umschalten und
Spielaktionen. Die Spielverbindung wartet beim ersten Beitritt auf die
geladenen Einstellungen. Beim Speichern im Profil bleibt sie offen und
übermittelt die gespeicherte Stufe mit `set_window_hold` über denselben
WebSocket. Erst `window_hold_updated` bestätigt den Wechsel für die Partie.
Der Run-Autopass liest denselben Kontext und bleibt in
`reinforced` gesperrt. Die automatisierte Ausführung prüft dieselbe Einstellung.
Der [Engine-Vertrag](../engine/hidden-information-architecture.md#persönlicher-fensterhalt)
führt die geschützten Fenster und privaten Datenwege; die
[Spielerklärung](../../wiki/Your-first-game.md#window-hold-and-hidden-responses)
steht in der Wiki-Quelle.
