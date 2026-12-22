[English](README.md) | [Deutsch](README.de.md) | [Français](README.fr.md)

# NETGRID

**[Online spielen](https://netgrid-game.de/) · V1.0 Öffentliche Beta** · [Downloads für Windows und Linux](https://github.com/LevelX2/NETGRID/releases) · [Spielhandbuch auf Englisch](https://github.com/LevelX2/NETGRID/wiki)

Die Korp hat gerade eine verdeckte Karte weiterentwickelt. Nur ein ICE schützt das Fort. Liegt dort eine Agenda, die du stehlen kannst, oder läufst du in eine Falle? Du hast noch eine Aktion.

NETGRID bringt das klassische Kartenspiel **Netrunner** in deinen Browser. Spiele als Runner oder Korp gegen einen Freund oder die integrierte KI. NETGRID achtet auf die Spielregeln und zeigt dir, welche Aktionen du gerade ausführen kannst.

**Lust auf die Beta?** Du brauchst weder eine Installation noch einen Einladungscode. Klicke auf **Registrieren** und wähle deinen Anmeldenamen, deinen Anzeigenamen und dein Passwort. Danach bist du automatisch angemeldet. Unter **Sicherheit** kannst du später eine E-Mail-Adresse bestätigen, um dein Passwort selbst zurückzusetzen.

Auch wenn alle Spielerplätze belegt sind, kannst du dich registrieren. Im Warteraum siehst du deine Position auf der Warteliste. Sobald du an der Reihe bist, klicke vor Ablauf der angezeigten Zeit auf **Platz annehmen**.

![Run auf F&E in Zug 12. Der Runner setzt den Eisbrecher „Wurm“ gegen das ICE „Verstärkter Wall“ ein. Rechts stehen die Kartenvorschau und die Spielchronik.](docs/screenshots/de-runner.jpg)

## Deine erste Partie

1. Wähle **Mensch gegen KI** und spiele den **Runner**. Die Korp beginnt. Achte darauf, welche Forts sie mit ICE schützt.
2. Wähle das **Originalset** und das Format **Unlimited**. Übernimm die vorgeschlagenen Decks.
3. Halte Ausschau nach einem ungeschützten Fort. Bei einem erfolgreichen Run auf das HQ kannst du eine zufällige Handkarte der Korp sehen. Bei F&E ist es die oberste Karte ihres Decks.

Im Standardspiel gewinnt, wer zuerst sieben Agendapunkte erreicht. Wechsle in der nächsten Partie die Seite und versuche, den Runner in eine Falle zu locken.

[Ein Run Schritt für Schritt](https://github.com/LevelX2/NETGRID/wiki/Your-first-game) · [Zwei KIs zuschauen oder eine Partie noch einmal ansehen](https://github.com/LevelX2/NETGRID/wiki/AI-and-replays)

![Spielvorbereitung gegen die KI mit Seitenwahl, allen sechs Kartensets und je einem Deck für Runner und Korp](docs/screenshots/de-setup.jpg)

## Allein oder mit Freunden spielen

- **Zu zweit spielen.** Wähle **Mensch gegen Mensch**, erstelle eine Partie und teile den Beitrittslink über **Link kopieren**. In einer Serie könnt ihr nach jeder Partie die Seiten wechseln.
- **Offline unter Windows 11 x64 spielen.** Das Installationsprogramm findest du unter [GitHub Releases](https://github.com/LevelX2/NETGRID/releases). Spiele auf deinem PC gegen die KI oder aktiviere den LAN-Zugriff. Dann können andere in deinem Heimnetz direkt im Browser mitspielen.
- **Einen eigenen Server betreiben.** Die [Installationsanleitung](https://github.com/LevelX2/NETGRID/wiki/Installation) erklärt die Einrichtung unter Debian oder Ubuntu. In der [Serververwaltung](https://github.com/LevelX2/NETGRID/wiki/Server-administration) kannst du die Registrierung öffnen oder nur eingeladene Spieler zulassen.

Jede Installation verwaltet ihre eigenen Konten, Decks und Spielverläufe. Die Speicherformate für Partien und Replays können sich während der Beta ändern.

## Karten und Decks

Entdecke **976 Karten aus sechs Sets**. Fang mit dem Originalset an, kombiniere es mit Proteus und Classic oder probiere Wartungsfenster, Chrysalid Matrix und Repeat Intrusion Patterns aus. Kopiere ein Standarddeck, tausche ein paar Karten und teste deine Idee gegen die KI.

Auf dem Smartphone, Tablet oder Computer kannst du selbst spielen oder live zuschauen. Für die Oberfläche und die Karten kannst du unabhängig voneinander Deutsch, Englisch oder Französisch wählen. Neben den NETGRID-Illustrationen kannst du auch [eigene Kartenscans](https://github.com/LevelX2/NETGRID/wiki/Personal-card-images) verwenden.

[Sets und Spielformate](https://github.com/LevelX2/NETGRID/wiki/Card-sets-and-formats) · [Ein eigenes Deck bauen](https://github.com/LevelX2/NETGRID/wiki/Deck-building)

<details>
<summary>Spielfeld der Korp, KI-Partie, Kartenkatalog und Deckeditor ansehen</summary>

![Korp in Zug 9 mit vier durch ICE geschützten Forts, vier Handkarten und dem Datenmaurer in der Vorschau](docs/screenshots/de-corp.jpg)

![Pausierte KI-Partie mit fünf Forts, ausgebautem Rig und dem Eisbrecher Schneeball in der Vorschau](docs/screenshots/de-ai.jpg)

![Der Katalog zeigt den Arenameister mit seinen drei Subroutinen, seiner Stärke und seinen Rezkosten](docs/screenshots/de-cards.jpg)

![Die 52 Karten der Elfenbeinbastion auf zehn Stapeln, darüber die Formatprüfung und rechts die Kartenbibliothek](docs/screenshots/de-decks.jpg)

</details>

## Wie war deine Partie?

Wenn du das Käfersymbol in der Kopfzeile siehst, klicke auf **Fehler melden oder Feedback geben**. Beschreibe kurz, was passiert ist und was du erwartet hast, oder teile deine Idee mit uns. Nach deiner Bestätigung erscheint die Meldung **öffentlich auf GitHub**. Lass persönliche Angaben bitte weg.

[Häufige Fragen und Hilfe bei Problemen](https://github.com/LevelX2/NETGRID/wiki/FAQ-and-troubleshooting)

<details>
<summary>Für Entwickler · Technik und Start aus dem Quellcode</summary>

## Technik

NETGRID verwendet TypeScript, React, Next.js, Node.js und SQLite. Mehr dazu im [technischen Überblick](https://github.com/LevelX2/NETGRID/wiki/Technical-overview) und in der [Architekturdokumentation](docs/architecture/README.md).

## Lokaler Start

Installiere Node.js 24, Corepack und PowerShell. Führe dann im Stammverzeichnis des Repositorys diese Befehle aus.

~~~powershell
corepack pnpm install
powershell -ExecutionPolicy Bypass -File .\scripts\start-netgrid.ps1
~~~

[Wartung](docs/runbooks/maintenance-control-plane.md) · [Kontoverwaltung](docs/runbooks/account-alpha-operations.md) · [Beta-Registrierung und Spielerplätze](docs/runbooks/closed-beta-player-access.md#konten-plätze-und-partien)

</details>

## Lizenz und rechtlicher Hinweis

Der NETGRID-Quellcode steht unter der [MIT-Lizenz](LICENSE).

NETGRID ist ein inoffizielles privates Projekt. Kartennamen, Kartentexte, Spielnamen, Illustrationen, Logos und zugehörige Marken verbleiben bei den jeweiligen Rechteinhabern. Dieses Repository verteilt keine offiziellen Kartenillustrationen.
