# NETGRID – Änderungsprotokoll

## 1.0.13079 · 26. Dezember 2026

Entwicklungsstand für die öffentliche Beta · [CI #432](https://github.com/LevelX2/NETGRID/actions/runs/51875778536) · [Änderungen seit 1.0.12913](https://github.com/LevelX2/NETGRID/compare/v1.0.12913...24073d97e1a357f1148a6d01928abc4d3750f974)

### Partien unterbrechen und fortsetzen

- In einer Partie zu zweit kannst du eine Pause anfragen. Sobald dein Gegenüber zustimmt, speichert NETGRID die Partie und hält beide Spieluhren an. Die Anzeige nennt die Frist, bis zu der ihr weiterspielen könnt.
- Bei einem Verbindungsabbruch zeigt NETGRID an, ob die Uhren weiterlaufen und ab wann ein Abbruch ohne Wertung möglich ist.
- Wenn sich eine Partie nicht wiederherstellen lässt, bleibt sie mit einem Hinweis in der Spielliste sichtbar. Der Spielstand bleibt gespeichert. Schlägt das Laden einer Liste fehl, zeigt NETGRID den Fehler an, statt eine leere Liste zu melden.

### Reaktionsfenster und verdeckte Karten

- Der **Fensterhalt** hat drei Stufen. **Aus** lässt den gewohnten Ablauf weiterlaufen. **Normal** hält das automatische Weiterschalten gegen die KI an. Mit **Verstärkt** bestätigst du geschützte Reaktionsfenster auch dann mit „Passen“ oder „Weiter“, wenn du keine andere Aktion hast. So verrät das Überspringen eines Fensters keine verdeckte Handlungsmöglichkeit.
- Erst wenn du die **Wundertüte** aktivierst, sieht die Korp die obersten fünf Karten deines Stacks. Bei einer Decksuche verrät die Reihenfolge der angebotenen Karten nicht mehr, wie sie im Stapel liegen.
- Die Spielchronik zeigt, ob die **Sirene** einen Run umgeleitet hat oder die Umleitung abgelehnt wurde. Bei Markeränderungen bleibt auch für die Gegenseite erkennbar, welche von mehreren gleichnamigen installierten Karten betroffen ist.

### Deckbau und Bedienung

- Im Deckeditor findest du Typen und Untertypen sowohl auf Englisch als auch in der angezeigten Sprache. „Forschung“ und „Research“ finden beispielsweise dieselben Karten. Suche und Filter bleiben beim Reiterwechsel erhalten. Wenn Filter Treffer ausblenden, kannst du sie direkt zurücksetzen.
- Neu erstellte, kopierte oder importierte Decks ersetzen die für eine Partie ausgewählten Decks nicht mehr. Hinweise zu fehlenden oder unspielbaren Decks erscheinen am betroffenen Auswahlfeld.
- Im Hauptmenü kannst du dich direkt neben deinem Profil abmelden. Auf der Anmeldeseite und im Warteraum findest du einen Link zum Netrunner-Leitfaden.
- Englische und französische Beschriftungen für Kartenaktionen wurden ergänzt.

### KI

- Die Korp berücksichtigt bei der Verteidigung besser, welche ICE sie mit den verfügbaren Credits zusammen aktivieren kann. Der Runner bezieht wiederverwendbare Fähigkeiten zum Verschieben von Entwicklungsmarkern auch dann in seine Planung ein, wenn noch keine Marker liegen.

### Installation und Serverbetrieb

- Die 2.930 Spielbilder umfassen 976 Karten auf Deutsch, Englisch und Französisch sowie zwei Systembilder. Die Basisillustrationen für die Kartenproduktion liegen in einem eigenen Paketbestand und werden zum Spielen nicht benötigt.
- **Windows** liefert die Spielbilder im Installer mit. Bei einer bestehenden Installation kannst du im benutzerdefinierten Setup zwischen „Nur dieser Rechner“ und „Privates Netzwerk“ wechseln. Beim Beibehalten des Datenordners bleiben Profile, Partien, Passwörter und Ports erhalten.
- **Linux** bezieht die zum Build gehörenden Spielbilder separat aus [NETGRID-Assets](https://github.com/LevelX2/NETGRID-Assets/releases). Vor der Aktivierung prüft die Update-Steuerung die vollständige Bildauswahl. Fehlende oder beschädigte Bilder verhindern den Wechsel.
- **Vor dem ersten Linux-Update auf diese Version** muss die [Update-Steuerung für Protokoll 3](docs/runbooks/linux-release-output.md#einmalige-einrichtung-auf-dem-vps) eingerichtet sein. Eine ältere Steuerung kann dieses Paket nicht aktivieren.

## 1.0.12913 · 24. Dezember 2026

[Erste öffentliche Beta mit den ursprünglichen Versionshinweisen und Downloads für Windows und Linux](https://github.com/LevelX2/NETGRID/releases/tag/v1.0.12913)
