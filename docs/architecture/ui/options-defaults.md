# Standardwerte der Spieloptionen

Die Webanwendung verwendet dieselben Optionsvorgaben im Entwicklungsbetrieb
und im Windows-Release. Neue Installer-Builds übernehmen diese Vorgaben aus
dem Webcode. Bereits installierte Builds ändern sich dadurch nicht.

Angemeldete Spieler speichern Spielablauf und Automatik, Spielfeld und Hand,
Kartenansicht und -größen, Tooltips, Kartensprache und Bildquelle, Farbschema,
Hinweise, Ton und Mischung, Bot-Tempo sowie Chronik im Spielerprofil.
Spiel und Replay laden die zugehörigen Darstellungswerte. Gäste speichern
weiterhin im Browser pro Origin. Ein Login übernimmt keine Browserwerte,
da sich mehrere Spieler ein Gerät teilen können. Fensterpositionen, private
Diagnoseoptionen, die Stummschaltung im Hintergrund und die Position der
Aktionshinweise bleiben lokal. Die Sprache der Oberfläche folgt der
Sprachwahl des Webclients.

## Aufbau und Bedienung

Startseite und laufende Partie teilen sich `OptionsPanel`. Die Oberflächensprache
und das [GitHub-Wiki](https://github.com/LevelX2/NETGRID/wiki) sind im Kopf
erreichbar. Das Wiki öffnet sich in einem neuen Tab. Der Kopf zeigt außerdem,
wo Änderungen automatisch gespeichert werden.
Schließen und Tabwechsel erfordern keine Übernahme und verwerfen keine Änderungen.
In der Partie führt Escape aus den Optionen zurück zum Spielfeld und legt
den Fokus auf „Optionen öffnen“. Ein geöffnetes Unterfenster hat Vorrang.
Die Meldung eines Fehlers ist über das Käfersymbol in der Kopfzeile erreichbar,
wenn die Funktion für die Sitzung verfügbar ist.
Lokale Änderungen gelten direkt, Profiländerungen nach Bestätigung durch den Server.
Die gezielten Rücksetzungen betreffen nur die Hinweisposition oder die Lautstärken.
Ein gemeinsamer Reset könnte ungewollt automatische Spielaktionen aktivieren.

| Bereich | Einstellungen und Abhängigkeiten |
| --- | --- |
| Spielablauf | Pflichtkarte ziehen und Zug beenden greifen nur bei eindeutiger Aktion. Abwurf bestätigen greift nach der eigenen vollständigen Auswahl. Bot-Tempo, Detailgrad der Spielchronik und Aktionshinweise stehen daneben. „Hinweisposition“ zeigt die aktuelle Auswahl. Aufklappen öffnet die Positionswahl, das Zurücksetzen und die verschiebbare Vorschau. Ohne Hinweise bleiben die zugehörigen Werte erhalten und die Regler gesperrt. |
| Darstellung | Farbschema und Hintergrund stehen zusammen. Kartenvorschau und Markierungen bilden eine eigene Gruppe. Zum Spielfeld gehören die Handposition und die ICE-Überdeckung. Kopfzeile, Spielstandsstreifen und Aktionsfenster stehen unter „Leisten und Aktionsfenster“. Der Prozentregler erscheint nur für feste ICE-Überdeckung. |
| Karten | Karten im Spiel und Kartenvorschau haben getrennte Modi und Sprachen. Unter der Bildquelle lässt sich die [lokale Paketverwaltung](../card-images/personal-card-image-import.md) aufklappen. Die Bildwahl folgt dem Profil, die Pakete bleiben im Browser. Set-Symbole, Vorschauverzögerung und Größen stehen hier zusammen. |
| Audio | Gesamtlautstärke, Stummschaltung, Hintergrundverhalten, Menümusik und drei Gruppen von Spielsignalen. |
| System | Produktversion und Build sind direkt sichtbar. „Technische Details“ zeigt Commit, Quellstand und lokale Änderungen beim Start. Nur Admins sehen die beiden Schalter für die [lokale KI-Diagnose](ui-structure-guide.md#ki-entscheidungen-im-spiel). In der Partie wird zusätzlich die festgelegte Trace-Regel angezeigt. |

### Aktive Karte in der Vorschau zeigen

Der Schalter unter „Darstellung“ ist standardmäßig aus. Bei eingeschalteter
Option folgt die Kartenvorschau den neuen, für die Spielseite sichtbaren
Kartenaktionen beider Seiten. Sie zeigt die gespielte, offen installierte
oder aktivierte Karte. Bei Fähigkeiten zählt die Quelle. Ziele, abgeworfene
Karten und reine Auswahlantworten wechseln die Vorschau nicht. Das gilt
auch bei ausgeschalteten Aktionshinweisen.

Eine Mausbewegung über einer Karte, Tastaturfokus oder die Auswahl eines
Kartenlinks übernehmen die Vorschau bis zur nächsten Kartenaktion. Beim
Einstieg und Einschalten bleiben frühere Ereignisse unberücksichtigt.
Die Einstellung wird als eigene Profiloption `actionCardPreview` gespeichert,
bei Gästen im Browser.

### Audio

`useAudioPreferences` steuert über `lib/audio-mix.ts` die vier gemeinsamen
Web-Audio-Ausgänge. Der Gesamtpegel multipliziert jede Gruppe einmal,
auch bei laufenden und bereits geplanten Klängen. Die Pegelbegrenzung der
einzelnen Quellen bleibt bestehen. 0 % schaltet die jeweilige Gruppe stumm.
„Alles stummschalten“ bewahrt die Pegel. „Lautstärken zurücksetzen“ bewahrt
beide Stummschalter. Die Testknöpfe verwenden vorhandene Klänge für Credits,
Tags und den Runner-Zug. Menümusik ist außerhalb des Spielfelds direkt hörbar.

„Im Hintergrund stummschalten“ setzt die Ausgänge bei verborgenem Dokument
oder fehlendem Fensterfokus auf null. Bei Rückkehr gelten die aktuellen Pegel.
Menümusik bleibt in ausgeblendeten Tabs unabhängig von dieser Wahl stumm.
Beim Wechsel vom Warten zur Startbereitschaft hört der Gastgeber einmal
zwei aufsteigende Tonpaare. Der zweite Ruf endet höher und länger. Das
Signal nutzt den Regler „Beitritt, Spielbeginn, Züge und Ergebnis“ und
respektiert die Stummschalter. Ein Tabwechsel oder eine Wiederverbindung
in derselben Phase bleibt stumm.

Während des hörbaren Rufs senkt sich die Menümusik kurz um 9 dB.
Der eingestellte Wert bleibt erhalten.
Beim Wechsel ins Spiel blendet die Musik innerhalb von 200 ms aus.
Die [Gesamtmischung](../live-match/audio-cue-sound-matrix-2026-05-17.md#gesamtmischung)
beschreibt die Abstimmung der Klänge vor den vier Gruppenreglern.

<a id="ki-bei-spielstart"></a>

### Computer bei Spielstart

Bei „Mensch gegen Computer“ ist „Name und Symbol des gegnerischen Decks ausblenden“ unter
„Erweiterte Optionen“ standardmäßig aus. Eingeschaltet hält die Option
das gegnerische Deck in der Startmeldung, den Spielerleisten und den
Partiedetails verborgen. Das gilt auch für zufällige Decks. Die manuelle
Deckauswahl und die Ergebnisliste nach Spielende bleiben unverändert.
Der Server speichert `hideAiDeck` an der Partie und übernimmt es bei
Serienfortsetzung und Revanche. Ein neu geladenes Startformular beginnt
mit der Vorgabe.

Wenn ein Computer die Korp spielen kann, erscheint beim Spielstart unter
„Erweiterte Optionen“ neben „Computer-Decks“ die Auswahl „Korp-Bot“. Die
Versionswerte stammen aus der bestehenden Profilquelle.
Zur Wahl stehen **Oldboy 0.9** (Vorauswahl) und **Maestro 0.1** (experimentell).
Das gilt auch bei Seitenlosung, Seitenwechsel und Computer gegen Computer. Die Wahl bleibt für die Serie
und bei einer Revanche erhalten. Ein neu geladenes Startformular beginnt
mit Oldboy. [Die Planer](../ai/controller-contract.md#corporation-ki) ändern
den Runner-Bot nicht.

Für neue Partien über die Weboberfläche setzt `WEB_AI_LEVELS` die KI
für Runner und Korp auf `hard`, auch bei älteren gespeicherten Startwerten.
Die Stufen beeinflussen die Starthand und bei `easy` einzelne Gebote und
geheime Entscheidungen. Eine durchgehend abgestufte Planung ist daraus
nicht ableitbar. Die technischen Stufen für Tests, Training und Analyse
bleiben verfügbar. „Bot-Tempo“ steuert den Ablauf unabhängig von der
Spielstärke. Für Mensch gegen Bot stehen „Mit Pausen“ und „Schnell“ zur
Wahl. Der [Fensterhalt](ui-structure-guide.md#persönliche-fensterhalttaste)
hat bei beiden Geschwindigkeiten Vorrang. Beim Ausschalten gilt das gewählte
Tempo wieder. „Einzelschritt“ bleibt der Simulation vorbehalten. Ein dafür
gespeichertes `manual` entspricht bei Mensch gegen Bot der Vorgabe „Mit
Pausen“. Der Wechsel der Spielart allein überschreibt die Einstellung nicht.

## Spielerporträt

Im Profil wählt ein Spieler ein gemeinsames Porträt für alle Decks und
beide Seiten. Die Vorschau zeigt den Anzeigenamen unter dem Motiv.
„Übernehmen“ speichert nach Serverbestätigung genau eine ID in
`options.portrait`. Die Gruppen `runner`, `corp` und `neutral` enthalten
je 24 Motive. Für neue und bestehende Konten ohne eigene Wahl liefert
der Profildienst die ID `netgrid` mit einer abstrakten Silhouette.
Das Symbol ist als SVG direkt in der Anzeige enthalten.
Das Standardporträt lässt sich in der Vorschau erneut wählen und mit
„Übernehmen“ speichern. Gäste behalten ihre eigene Namensanzeige.
Die drei eigens erzeugten WebP-Bögen in `apps/web/public/portraits/`
enthalten je sechs Spalten und vier Zeilen. Die Nummern laufen ab 1
zeilenweise und bleiben an das Motiv gebunden.

Der Server übernimmt beim Erstellen und Beitreten die ID aus dem
angemeldeten Profil. Sie bleibt im Match an den Teilnehmer gebunden.
Ein Seitenwechsel ändert die Zuordnung nicht. Ein neues Porträt gilt
für neue Partien. Bestehende Partien und ihre Ergebnisse behalten den
damaligen Stand. Lobby und Spielleisten zeigen den Namen mit dem
zugehörigen Motiv und die gespielte Seite separat. Die Projektion
überträgt keine übrigen Profiloptionen oder Konto-IDs. Porträts gehören
außerhalb der Engine zur Darstellung und verändern den StateHash nicht.

KI-gesteuerte Seiten zeigen in der Spielerleiste die fest zugeordnete
Robotermaske `AiPortrait`. Der Modus der laufenden Partie steuert die
Anzeige, auch beim Zuschauen einer KI-Partie. Die Maske belegt keinen
Profilplatz. Das [Decksymbol](../deck-library/local-file-deck-library-2026-05-07.md#decksymbole)
steht nur bei sichtbarem Deck daneben.

## Profilspeicherung

`GET /api/account/ui-preferences` liefert die Chronikbreite und die vorhandenen
Optionsgruppen. Ein PUT überträgt die geänderte Gruppe oder die Chronikbreite.
Der Server prüft die erlaubten Felder und Werte und führt Gruppen atomar in
SQLite zusammen. Innerhalb einer Gruppe gilt der letzte gespeicherte Stand.
Schnelle Änderungen einer Gruppe werden der Reihe nach bestätigt.
Laden schreibt keine Vorgaben zurück. Bei einem Fehler bleiben automatische
Aktionen des betroffenen Bereichs gesperrt, bis der erneute Versuch gelingt.

## Vorgaben für Kartengrößen und Aktionsfenster

Die Werte für neue Spieler stehen in
[`apps/web/lib/player-defaults.ts`](../../../apps/web/lib/player-defaults.ts).
In `DEFAULT_SCALE_SETTINGS` enthält `minimums` die Untergrenzen. Die
gleichnamigen Felder außerhalb von `minimums` legen die Obergrenzen fest.
Die Vorschau hat einen festen Wert. `DEFAULT_ACTION_PANEL_MODE` legt fest,
ob das Aktionsfenster schwebt (`floating`) oder angedockt ist (`docked`).

| Bereich | Feld | Vorgabe |
| --- | --- | ---: |
| Vorschau | `tooltipPercent` | 170 % |
| Handkarten | `handPercent` | 40–170 % |
| Archiv | `archivePercent` | 25–50 % |
| Stack/Ablage | `zonePercent` | 25–70 % |
| Forts außer Archiv | `boardPercent` | 40–80 % |
| Rig | `rigPercent` | 25–70 % |
| Spezialzonen | `specialZonePercent` | 25–100 % |

Die Vorgaben gelten auch für Gäste und bestehende Profile, solange die
jeweilige Einstellung fehlt. Gespeicherte Bereiche und feste Einzelwerte
bleiben erhalten. Die Tabelle `account_ui_preferences` speichert die
individuelle Auswahl. Eine Änderung der Vorgaben wird mit dem aktualisierten
Webclient wirksam und erfordert keine Änderung der Datenbank.

## Weitere Spieloptionen

- Ton an, Gesamtlautstärke 45 %, Menümusik 40 %, Spielaktionen, Warnungen
  und Spielsignale je 100 %. Beide Stummschalter sind aus.
- Aktions- und automatische Effekthinweise an, schwebend, Dauer 2,5 Sekunden.
  Hinweisposition: benutzerdefiniert bei 37,56 % horizontal und 55,45 % vertikal.
- Automatische Corp-Pflichtziehung, Abwurf und Zugende an.
- Kartenvorschau als Bild auf Englisch, Verzögerung 1 Sekunde.
  Archiv, Stack/Ablage, Forts, Rig und Spezialzonen lassen sich jeweils
  von 25 bis 170 % einstellen, Handkarten von 40 bis 170 %.
  Für die Vorschau gelten 50 bis 170 %. Alle Regler haben eine Schrittweite
  von 5 Prozentpunkten.
  Ein bisher gespeicherter Einzelwert gilt für beide Grenzen.
- Kartendarstellung `placeholder`, Kartensprache Englisch, bevorzugte Bildquelle
  NETGRID (`cardImageSourcePreference: netgrid`), Setkennzeichen an,
  Spielchronik „Kurz“. Die gewählte Sprache hat bei der Bildauswahl Vorrang;
  fehlende Fassungen verwenden die andere Quelle beziehungsweise Englisch.
- Dunkles Farbschema, fixierte Kopfleiste und Cyberspace-Hintergrund an.
- Spielstandsstreifen und ICE-Überdeckung automatisch, Aktionsfenster schwebend,
  Hervorhebung spielbarer Handkarten und aufgedeckter Karten an.
- Die voreingestellte „Spielmatte“ zeigt die Forts
  nebeneinander und dreht ICE-Bilder um 90° nach links. Die Einstellung
  gilt auch im Replay. „Spielerleisten oben und unten“ ist am Desktop
  zunächst eingeschaltet und unabhängig von Fortansicht und Handposition.
  Die bisherige Auswahl für Kurzinfos neben der Hand bleibt dafür erhalten.
- Eigene Handkarten schweben in aktiven Partien aus Spielerperspektive
  am unteren Fensterrand. Die Option wirkt ab 1181 Pixel Fensterbreite und 640 Pixel
  Fensterhöhe. In kleineren Fenstern erscheint die Hand im Spielfeld,
  mit einer Ausnahme im Hochformat.
- Bis einschließlich 600 CSS-Pixel Breite im Hochformat erscheint automatisch
  die Spielmatte. Im aktiven Spiel aus Spielerperspektive scrollt der Kopf
  weg. Bei „Auto“ oder „Ein“ erscheinen die Spielerleisten automatisch.
  Die Navigation darunter öffnet Hand, Rig, Chronik und die aktuelle Entscheidung. Beim
  Wechsel ins Querformat gelten wieder die gespeicherten Einstellungen.
- Bot-Tempo `paced`, private KI-Debuganzeige und KI-Detailinformationen aus.

Die Einstellungshooks und `apps/web/features/settings/settings-model.ts`
legen die weiteren Vorgaben fest. Spiel, Replay und Zuschaueransicht verwenden
dieselben Kartengrößen. Die Browserwerte werden pro Origin gespeichert.

Die Kartengröße „Archiv“ steuert den gesamten Archivbereich einschließlich
abgelegter Karten, ICE-Karten und leerer Root-/ICE-Platzhalter. Das gilt für
beide Spielerseiten im aktiven Spiel und im Replay. Die übrigen Serverbereiche
verwenden für Root und ICE weiterhin „Forts außer Archiv“.

Die Kartengröße „Rig“ steuert installierte Runnerkarten einschließlich ihrer
gehosteten Karten in beiden Spielersichten und im Replay. „Stack/Heap“
verändert diese Karten nicht; die Größenregler bleiben voneinander unabhängig.

Die Größe „Vorschau“ gilt für Karten am Spielbrett, in der Chronik und in den
Deckansichten. Bild-Tooltips skalieren bis 170 Prozent. Die verfügbare
Bildschirmbreite begrenzt ihre Größe, ohne eine zusätzliche feste Pixelgrenze.

„Kopfzeile fixieren“ steuert die Kopfzeile. Ein sichtbarer Spielstandsstreifen
bleibt beim Scrollen direkt darunter oder übernimmt den oberen Rand, sobald
die unfixierte Kopfzeile wegscrollt. Das gilt für das aktive Spiel und Replays.
Auf Mobilgeräten ist die Oberkante des gerade sichtbaren Bildausschnitts
maßgeblich, auch beim Zoomen und Verschieben. Bei wegscrollender Kopfzeile
bestimmt ihre gemessene Höhe, wann der Streifen die Oberkante erreicht.
Bei aktiven Spielerleisten steht der gegnerische Status oben und der eigene
unten. Sie ersetzen den gemeinsamen Spielstandsstreifen und die beiden
Statusfelder im Aktionsbereich. Im Hochformat bis 600 CSS-Pixel lässt
„Spielstandsstreifen → Aus“ die Statusfelder im Aktionsbereich.

Ohne Spielerleisten zeigt „Spielstandsstreifen → Ein“ die Ressourcenzähler dauerhaft im Streifen.
„Auto“ blendet den Streifen im aktiven Spiel ein, sobald die Ressourcenzähler
der Statusfelder nach oben aus dem sichtbaren Bereich scrollen. Beim
Zurückscrollen übernehmen die Statusfelder die Anzeige wieder.
„Aus“ blendet den Streifen aus. Die beiden Einstellungen werden unabhängig
gespeichert.

## Chronik und visuelle Zustandsmarkierungen

Ab 1181 Pixel Breite halten Aktionsbereich und rechte Seitenleiste beim
Scrollen unter der sichtbaren Kopfzeile einschließlich Spielerleiste.
Die rechte Seitenleiste nutzt den Platz bis zur Fußleiste. Kartenvorschau
und Spielchronik starten geöffnet, der Chat zwischen zwei menschlichen
Spielern eingeklappt. Offene Bereiche teilen den verfügbaren Platz.
Chronik und Chat scrollen unabhängig vom Spielfeld.

Der Leistenknopf im aktiven Spiel schaltet zyklisch zwischen Aus, Breit,
Mittel und Schmal. Ohne gültige gespeicherte Auswahl ist der Anfangszustand
Breit. Bei angemeldeten Spielern wird die zuletzt gewählte Breite einschließlich
Aus im Spielerprofil gespeichert und über `GET`/`PUT /api/account/ui-preferences`
geladen beziehungsweise geändert. Sie gilt damit auch auf anderen Geräten.
Ohne Anmeldung bleibt die Auswahl unter `netgrid.chronicleWidth.v1` pro
Browser-Origin gespeichert. Anmeldung, Profilwechsel und Abmeldung laden die
jeweils zugehörige Auswahl; Gastwerte werden nicht in ein Profil übertragen.
Das Laden schreibt keine Vorgabe zurück. Während des Ladens und Speicherns ist
der Breitenknopf gesperrt; ein Ladefehler bleibt sichtbar und verlangt ein
Neuladen, ein Speicherfehler erhält die zuletzt bestätigte Breite. Verspätete
Antworten einer vorherigen Profilbindung verändern die aktuelle Anzeige nicht.
Die Profilpräferenz liegt in `account_ui_preferences` der Kontodatenbank,
gehört zum Kontoexport und wird beim Löschen des Kontos entfernt.
Auf Desktopbreiten über 1180 Pixel sind die Chronikspalten
360, 300 beziehungsweise 240 Pixel breit. Darunter bleibt der bestehende
vertikale Aufbau erhalten. Der Tooltip benennt aktuellen und nächsten Zustand.

Eine mit der Maus oder den Pfeiltasten eingestellte Breite überschreibt
die aktive Breitenstufe auf diesem Gerät. Sie bleibt zwischen 240 Pixeln
und 43 Prozent der Fensterbreite. Die nächste manuelle Wahl einer Stufe
beendet diese Anpassung. Der Browser speichert Breite, Höhenanteile,
eingeklappte Bereiche, Fenstermaße, Positionen und zuletzt ausgelagerte Bereiche unter
`netgrid.matchRail.v1`. Das Menü „Fensteraufteilung“ bietet die einzelnen
Fenster und den Wechsel zur Standardaufteilung an. Der Browser öffnet
Fenster erst auf ausdrücklichen Klick. Bei ausgeblendeter Leiste und drei
ausgelagerten Bereichen holt der Leistenknopf alle zurück. In einer
KI-Partie gilt das bereits nach dem Auslagern beider Bereiche.

Ablagekarten bleiben leicht entsättigt und abgedunkelt; der dunkle Verlauf
liegt bei 8–20 % Deckkraft. Ungerezzte Karten behalten ebenfalls eine leichte
Abdunklung. Der helle Modus verwendet zurückhaltendere Zonenfarben, neutralere
Kartenrahmen und weichere Schatten; Aktions- und Auswahlmarkierungen bleiben
erhalten.
