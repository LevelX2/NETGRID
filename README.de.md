[English](README.md) | [Deutsch](README.de.md) | [Français](README.fr.md)

# NETGRID

Als Runner greifst du Datenforts an. Als Korp entscheidest du, welche davon du mit ICE schützt und wo du deine Agenden versteckst. NETGRID bringt das klassische Netrunner-Kartenspiel in den Browser. Spiele gegen einen Menschen oder übernimm eine Seite gegen die lokale KI.

**V1.0 · Private Vorabversion** · Bis zum Release sind nur noch Fehlerkorrekturen geplant.

[Welche Version passt zu mir?](#welche-version-passt-zu-mir) · [Spieler- und Serverhandbuch (Englisch)](https://github.com/LevelX2/NETGRID/wiki) · [Lokaler Start aus dem Quellcode](#lokaler-start)

![Run auf F&E in Zug 12. Der Runner setzt den Eisbrecher „Wurm“ gegen das ICE „Verstärkter Wall“ ein. Rechts stehen die Kartenvorschau und die Spielchronik.](docs/screenshots/de-runner.jpg)

Probiere die Beta im Browser aus, spiele lokal als Gast oder betreibe deinen eigenen Server. Speicher- und Replayformate können sich zwischen Versionen ändern.

## Welche Version passt zu mir?

Alle Varianten verwenden dieselben Spielregeln und laufen im Browser. Wenn dich jemand zu einer Partie eingeladen hat, öffne einfach den Link. Nur der Gastgeber muss NETGRID installieren.

| Ich möchte … | Passende Variante | So funktioniert es |
| --- | --- | --- |
| NETGRID ohne Installation ausprobieren | [Online-Beta](https://netgrid-game.de/) | Wenn die Registrierung geöffnet ist, klicke auf **Registrieren**. Du brauchst keinen Einladungscode. |
| auf meinem PC spielen, etwa gegen die KI | [Windows 11 x64 · Lokal](docs/runbooks/windows-release-output.md#geführtes-setup) | Das Setup bringt die Laufzeitumgebung mit. Standardmäßig ist das Spiel nur auf diesem PC erreichbar. |
| mit anderen im Heimnetz spielen | [Windows 11 x64 · LAN](docs/runbooks/windows-release-output.md#geführtes-setup) | Aktiviere im selben Setup den LAN-Zugriff. Die anderen öffnen die Adresse deines PCs im Browser, solange NETGRID dort läuft. |
| eine Spielrunde über mehrere Netzwerke hinweg organisieren | [Privater Linux-Webserver](docs/runbooks/linux-release-output.md) | Du kannst die Registrierung öffnen oder einzelne Spieler einladen. Alle spielen über die HTTPS-Adresse deines Servers. |

Für neue Linux-Installationen gibt es ein [Serverpaket für Debian und Ubuntu](docs/runbooks/linux-release-output.md#debian-paket-für-eine-neuinstallation). Für bestehende manuelle Installationen gilt ein [eigener Updateablauf](https://github.com/LevelX2/NETGRID/wiki/Server-administration#choose-the-update-procedure).

Für die Entwicklung kannst du [NETGRID aus dem Quellcode starten](#lokaler-start). Jede Installation verwaltet ihre eigenen Konten, Decks und Spielverläufe.

## Highlights

- Regelgeführte Partien mit serverseitig autoritativen legalen Aktionen.
- Mensch gegen Mensch, Mensch gegen KI und KI gegen KI.
- KI-Spiel sowohl als Runner als auch als Korp.
- Sechs frei kombinierbare Kartensets mit NETGRID-Illustrationen.
- Benutzeroberfläche auf Deutsch, Englisch und Französisch.
- Privater Mehrspielermodus per Einladungslink über Loopback, LAN oder eine kontrollierte private Bereitstellung.
- Deckbibliothek, Deckeditor, Kartenkatalog, Standarddecks und Deckanleitungen.
- Match-Lobbys, Bereitschaftsprüfung, Countdown, Chat, Wiederverbindung und Undo-Anfragen.
- Einzelpartien und Serien von 2 bis 6 Spielen mit festen oder wechselnden Seiten.
- Optionale Spieleruhren und einstellbares KI-Tempo.
- Live-Zuschauer, Spielhistorie, Statistiken, Chronik und deterministische Replays.
- Spiele mit den NETGRID-Illustrationen oder mit vertrauten Motiven aus deiner eigenen Kartensammlung.
- Kein externes Sprachmodell und kein Cloud-KI-Dienst erforderlich.

## Spielbetrieb

Als Korp siehst du, was hinter deinem ICE liegt. In dieser Partie schützt du neben HQ und F&E zwei weitere Forts. In Remote 2 hast du gerade den Datenmaurer installiert.

![Korp in Zug 9 mit vier durch ICE geschützten Forts, vier Handkarten und dem Datenmaurer in der Vorschau](docs/screenshots/de-corp.jpg)

### Regelgeführte Partien

Die NETGRID-Regel-Engine ist die einzige Autorität für Spielregeln und Ausführung.

Browser, Mehrspielerserver, menschliche Spieler und KI dürfen nur Aktionen einreichen, die zuvor von der Engine als `LegalActions` angeboten wurden. Vor der Ausführung prüft die Engine Seite, Timing, `actionId`, `stateVersion`, Kosten, Ziele und Auswahlwerte erneut.

Damit bleiben Spielregeln von Benutzeroberfläche und KI-Entscheidungslogik getrennt.

### Spielmodi

Bei der Spielvorbereitung wählst du die Seiten, die Kartensets und die Decks. Hier trittst du als Runner gegen die Korp-KI an.

![Spielvorbereitung gegen die KI mit Seitenwahl, allen sechs Kartensets und je einem Deck für Runner und Korp](docs/screenshots/de-setup.jpg)

- **Mensch gegen Mensch** über einen privaten Beitrittslink.
- **Mensch gegen KI**, wobei der Mensch Runner oder Korp spielt.
- **Zufällige Seitenverteilung** für Mensch gegen Mensch und Mensch gegen KI.
- **KI gegen KI** zur Beobachtung, Simulation und Regressionsanalyse.

Mensch-gegen-Mensch-Partien besitzen eine gemeinsame Startlobby mit Deckbereitschaft, Bereitschaftsprüfung, konfigurierbarem Countdown, Lobby-Chat und Verbindungsstatus.

### Matchformate und Steuerung

Eine reguläre Partie geht bis 7 Agendapunkte. In einer Serie von 2 bis 6 Spielen könnt ihr nach jeder Partie die Seiten wechseln oder mit denselben Seiten und Decks weiterspielen.

Je nach gewähltem Modus unterstützt NETGRID außerdem:

- optionale Spieleruhren mit Startzeit und Kulanzphase;
- schnelle, getaktete oder manuell weitergeschaltete KI-Züge;
- Wiederverbindung nach Browser- oder Netzwerkunterbrechung;
- Undo-Anfragen mit Zustimmung oder Ablehnung;
- Aufgabe, Verlassen und Zeitablauf als geregelte Spielausgänge;
- Ergebnisübersichten für Einzelspiele und Serien.

### Trace-Regelprofile

Beim Erstellen eines Matches kann ein Trace-Regelprofil gewählt werden:

- **Modern Open** — offene, aufeinanderfolgende Zahlungen; der Runner gewinnt Gleichstände.
- **Classic Blind** — verdeckte Gebote; der Runner gewinnt Gleichstände.
- **Classic Blind — Korp gewinnt Gleichstände** — verdeckte Gebote; die Korp gewinnt Gleichstände.

Verdeckte Gebote werden gemeinsam aufgedeckt. Trace-Zahlungen verwenden die normalen legalen Zahlungsquellen und bleiben Bestandteil des deterministischen Replays.

## Integrierte KI

Die KI läuft lokal und braucht weder ein Cloudkonto noch eine Internetverbindung. Im Modus **KI gegen KI** kannst du die Partie pausieren und einzelne Aktionen verfolgen. In Zug 20 hat der Runner zwei Programme, einen Speicherchip und fünf Ressourcen installiert.

![Pausierte KI-Partie mit fünf Forts, ausgebautem Rig und dem Eisbrecher Schneeball in der Vorschau](docs/screenshots/de-ai.jpg)

Die KI arbeitet Plan-first:

1. Sie erhält dieselbe side-sichere Spielersicht und dieselben legalen Aktionen, die ihrer Seite zur Verfügung stehen.
2. Sie interpretiert Kartenfähigkeiten, Kosten, Ziele, Timing und sichtbaren Boardkontext.
3. Sie analysiert die Zusammensetzung ihres eigenen Decks und die unterstützten strategischen Linien.
4. Sie führt Pläne und länger laufende Kampagnen, etwa Rig-Aufbau, Druck auf Zentralserver, Remote-Contest, Scoringprojekte, Economy-Aufbau, Verteidigung und Punish-Linien.
5. Sie vergleicht zusammenhängende Restzugfolgen, statt jede Aktion isoliert auszuwählen.
6. Sie führt nur den aktuellen Schritt des gewählten Plans aus.
7. Die Engine prüft die ausgewählte legale Aktion erneut und führt sie aus.

Getrennte Runner- und Korp-Scheduler verwenden denselben technischen Planungsrahmen, behalten aber seitenspezifische Prioritäten und Planmodule.

Die KI erzeugt keine eigenen legalen Aktionen und erhält keine verdeckten Informationen des Gegners. Zulässige Variation zwischen annähernd gleichwertigen Entscheidungen verwendet den Seed-basierten Engine-Zufall und bleibt replayfähig.

### Auswahl der KI-Decks

KI-Decks können:

- ausdrücklich ausgewählt werden;
- aus freigegebenen Standarddecks stammen;
- anhand des Match-Seeds deterministisch aus einem freigegebenen Pool gewählt werden;
- in dafür vorgesehenen Modi von einem Teilnehmerdeck übernommen werden.

Eigene KI-Decks werden gegen das ausgewählte Format validiert und dürfen nur KI-unterstützte Karten enthalten.

### Beispiele für Kartenpools mit KI-Unterstützung

| Auswählbarer Kartenpool         | Menschliches Spiel | KI-Spiel |
| ------------------------------- | -----------------: | -------: |
| Originalset                     |                 Ja |       Ja |
| Originalset + Classic           |                 Ja |       Ja |
| Originalset + Proteus           |                 Ja |       Ja |
| Originalset + Classic + Proteus |                 Ja |       Ja |

Proteus hat die aktuellen KI-Readiness-Prüfungen für kontrollierte Karten-Hints, ausgewählte Playtest-Decks, deterministische Simulationen, Replayintegrität und Hidden-Info-Schutz bestanden.

## Karten und Decks

### Unterstützte Inhalte

Du kannst eines oder mehrere Sets wählen. Der Katalog umfasst das Originalset, Proteus, Classic, Wartungsfenster, Chrysalid Matrix und Repeat Intrusion Patterns. Die Deckauswahl berücksichtigt die gewählten Sets und das Spielformat.

![Der Katalog zeigt den Arenameister mit seinen drei Subroutinen, seiner Stärke und seinen Rezkosten](docs/screenshots/de-cards.jpg)

Kartenspezifische Implementierungsdaten werden über die zentrale `CardSpec`-Architektur gepflegt. Sie ist die Projektquelle für Kartenmetadaten, strukturierte Effekte, Engine-Projektionen und KI-Hints. Für Legalität und Ausführung bleibt die Regel-Engine verantwortlich.

Für Entwicklung und Diagnose existiert ein internes Testkartenset, das im Normalbetrieb deaktiviert ist. Es wird nur sichtbar, wenn `NETGRID_ENABLE_TEST_CARDS=true` ausdrücklich gesetzt wird.

### Kartenkatalog und Deckbibliothek

Der Kartenkatalog im Browser bietet eine durchsuchbare Ansicht des verfügbaren Kartenpools und seiner Kartendaten.

Im Deckeditor kannst du die Karten eines Standarddecks nach Kosten stapeln. So siehst du auf einen Blick, wie viele teure Karten du einplanen musst. Die Deckliste bleibt dabei unverändert.

![Die 52 Karten der Elfenbeinbastion auf zehn Stapeln, darüber die Formatprüfung und rechts die Kartenbibliothek](docs/screenshots/de-decks.jpg)

NETGRID enthält außerdem:

- kuratierte Standarddecks;
- optionale Strategie- und Nutzungshinweise für unterstützte Standarddecks;
- persönliche Runner- und Korp-Deckbibliotheken;
- Erstellen, Bearbeiten, Duplizieren und Importieren von Decks;
- Kopieren eines Standarddecks in die persönliche Bibliothek;
- serverseitige Deck- und Formatvalidierung;
- unveränderliche Deck-Snapshots für den Matchstart;
- Filterung nach Seite, Kartenpool und Matchkompatibilität.

Ungültige persönliche Entwürfe dürfen gespeichert und weiterbearbeitet werden. Für den Matchstart kann jedoch nur ein erfolgreich validierter, unveränderlicher Snapshot verwendet werden.

Gastdecks verbleiben in der lokalen Gastumgebung. Accountdecks werden in der Accountdatenbank gespeichert.

Die Screenshots zeigen die mitgelieferten NETGRID-Illustrationen. Wenn du lieber mit den vertrauten Motiven deiner gedruckten Karten spielst, kannst du [eigene Scans lokal verwenden](#lokale-kartenbilder). Offizielle Kartenillustrationen sind nicht enthalten.

## Mehrspieler, Accounts und Historie

### Privater Mehrspielermodus

Der normale Betriebsmodus ist lokal oder im privaten LAN.

Menschliche Partien können über einen privaten Beitrittslink erstellt werden. Der Server speichert Matchsitzungen, Wiederverbindungsberechtigungen, Deckauswahl, Matchzustand und Ereignisverlauf in einer lokalen SQLite-Datenbank.

Innerhalb einer privaten NETGRID-Installation können Matches anderen Benutzern dieser Installation als offen, aktiv oder beendet angezeigt werden. Dies ist eine installationslokale Funktion und kein globaler öffentlicher Matchmaking-Dienst.

Live-Zuschauer können unterstützte laufende Matches über side-sichere Zuschaueransichten verfolgen. Verdeckte Informationen bleiben geschützt.

### Accounts und Gäste

Auf dem Betaserver legst du deinen Anmeldenamen, deinen Anzeigenamen und dein Passwort fest. Danach bist du automatisch angemeldet. Unter **Sicherheit** kannst du später eine E-Mail-Adresse bestätigen, um dein Passwort selbst zurückzusetzen.

Der Betaserver begrenzt die Zahl der gleichzeitig aktiven Spieler. Auch wenn alle Plätze belegt sind, kannst du dich registrieren. Im Warteraum siehst du deine Position auf der Warteliste. Sobald dir ein Platz angeboten wird, klicke vor Ablauf der angezeigten Zeit auf **Platz annehmen**.

NETGRID kann ohne Account im lokalen Gastmodus verwendet werden.

Dein Spielername und eines von 72 Porträts bilden dein Profil. Das Porträt bleibt gleich, wenn du zwischen Runner und Korp wechselst.

Mit einem Konto stehen dir weitere Funktionen zur Verfügung.

- persönliche Deckspeicherung;
- private Matchhistorie;
- Statistiken zu Siegen, Niederlagen, Unentschieden, Agendapunkten und Serien;
- Auswertungen nach Seite, Gegnertyp, Matchmodus und Matchformat;
- persönliche letzte Ergebnisse;
- an den Account gebundene Anzeigenamen;
- Passwortänderung und vom Administrator erzeugte Resetlinks;
- Accountexport und Accountlöschung.

Accounts sind bewusst von Matchberechtigungen getrennt. Ein Account-Cookie berechtigt weder zu Spielaktionen noch zum Beitritt oder zur Wiederverbindung mit einem Match.

Wer einen Server betreibt, kann die [direkte Registrierung freischalten](docs/runbooks/closed-beta-player-access.md#konten-plätze-und-partien) oder die Kontoerstellung auf eingeladene Spieler beschränken. Jeder Einladungslink oder Code gilt für eine Registrierung.

Der NETGRID-Webserver unterstützt außerdem den [Einladungsversand per E-Mail](docs/runbooks/account-alpha-operations.md#einladungen-per-e-mail). Die [E-Mail-Bestätigung und Passwort-Wiederherstellung](docs/runbooks/account-alpha-operations.md#e-mail-bestätigung-und-passwort-vergessen) sind konfigurierbar.

### Replays und Analyse

NETGRID zeichnet deterministische Matchereignisse, State-Hashes und Seed-basierte Zufallsziehungen auf.

Verfügbare Auswertungsflächen sind unter anderem:

- eine chronologische Matchdarstellung;
- Replay abgeschlossener Partien;
- Ergebnisübersichten;
- letzte öffentliche Ergebnisse innerhalb der privaten Installation;
- persönliche Accounthistorie;
- Zusammenfassungen mehrteiliger Serien;
- Prüfung von Endzustand und Replay;
- Lern- und Analyseansichten für beendete Spiele;
- schreibgeschützte Maintenance-Analyse gespeicherter Matches.

Replay und Chronik werden aus strukturierten Spielereignissen erzeugt. Sie werden nicht als fest formulierter, sprachgebundener Text gespeichert.

## Mehrsprachige Oberfläche

Die normale Spieleroberfläche und die browserbasierte Maintenance-Oberfläche stehen zur Verfügung auf:

- **Deutsch** — Standardsprache;
- **Englisch**;
- **Französisch**.

Die ausgewählte Sprache wird pro Browser gespeichert und kann zur Laufzeit ohne Änderung der Match-URL gewechselt werden.

Verschiedene Clients können dasselbe Match in unterschiedlichen Sprachen anzeigen. Die Locale beeinflusst nur Darstellung und Formatierung. Sie verändert weder Spielzustand noch Regeln, Legalität, Aktionsidentität, State-Hashes, Zufallsergebnisse, Replays oder KI-Entscheidungen.

Der Übersetzungsumfang umfasst App-Rahmen, Accounts, Matchstart, Lobbys, Deck- und Kartenflächen, Spielbrett, Aktionen, Auswahlfenster, Ergebnisanzeigen, Chronik, Replays, nutzerseitige Fehler und Maintenance-Navigation.

Für die NETGRID-Karten stehen deutsche, englische und französische Fassungen zur Auswahl. Die Kartensprache lässt sich unabhängig von der Sprache der Oberfläche einstellen.

## Lokale Kartenbilder

Für das Originalset, Proteus, Classic und Chrysalid Matrix kannst du je ein vollständiges privates [Bilderpaket im Format IMG07](docs/architecture/card-images/personal-card-image-import.md) verwenden. Importiere nur Bilder, die du verwenden darfst.

1. Öffne **Optionen → Karten → Bilderpakete in diesem Browser**. Wähle die ZIP-Datei oder den Paketordner und bestätige den Import.
2. Wähle unter **Bevorzugte Bildquelle** die Einstellung **Eigene Importe und Originale**.

Die Bilder bleiben in deinem Browser. Andere Spieler sehen weiterhin ihre eigene Auswahl. Für Sets ohne importiertes Paket zeigt das Spiel die NETGRID-Illustrationen.

### Bildpakete vorbereiten und verwalten

Persönliche Kartenbilder werden lokal vorbereitet und gespeichert. Die Spielruntime verwendet nur normalisierte lokale Varianten und lädt keine Illustrationen von externen Diensten nach.

Unterstützte Vorbereitungsquellen sind:

- PNG-, JPEG- und WebP-Dateien;
- ausdrücklich aktivierte und gehärtete HTTPS-Importe;
- validierte lokale Verzeichnispakete;
- validierte lokale ZIP-Transportpakete.

Bildpakete und Einzelquellen werden vor dem Import geprüft. Die lokale Maintenance-Oberfläche kann den Bildbestand anzeigen, Vorlagen erzeugen, Importe validieren, private Pakete bauen und vorbereitete Pakete importieren.

Private Quellbilder, erzeugte Pakete, Caches und Laufzeitassets sind weder Bestandteil des Repositorys noch des CI-Builds.

## Maintenance und Architektur

### Maintenance-Bereich

Der geschützte Maintenance-Bereich ist erreichbar unter:

```text
/maintenance
```

Er bietet administrative Zugriffe unter anderem auf:

- SQLite-Speicherstatus;
- Backup, Wiederherstellung und Optimierung;
- Matchanalyse;
- KI-Entscheidungstraces;
- Kartenbildbestand und Importjobs;
- lokale Maintenance-Diagnosen.

Die Maintenance-Anmeldung ist von Spieleraccounts und Match-Reconnect-Berechtigungen getrennt.

Standardmäßig ist Maintenance auf Loopback beschränkt. Zugriff von einem anderen Gerät erfordert eine kontrollierte HTTPS-Origin und eine Reverse-Proxy-Konfiguration.

### Architekturprinzipien

NETGRID folgt wenigen, klaren Systemgrenzen:

- **Engine-Autorität:** Nur die Engine definiert und vollzieht legale Spielaktionen.
- **Hidden-Info-Schutz:** Verdeckte gegnerische Zonen bleiben aus normalen PlayerViews, KI-Eingaben, öffentlichen Ereignissen, Netzwerkpayloads, Replays, Logs und Clientfehlern ausgeschlossen.
- **Determinismus und Replay:** State-Hashes, Action Receipts, Seed-basierter Zufall und Random-Draw-Aufzeichnungen machen Matches reproduzierbar und prüfbar.
- **Zentrale Kartenspezifikation:** Kartenmetadaten, strukturierte Mechaniken, Laufzeitprojektionen und KI-Hints werden in einer zentralen CardSpec-Schicht statt in parallelen manuellen Registries gepflegt.
- **Locale-neutrale Spielsemantik:** Engine und Backend tauschen stabile Codes und strukturierte Präsentationsdaten aus; erst der Browser formuliert daraus deutsche, englische oder französische Texte.
- **Local-first-Speicherung:** Matches, Accounts, persönliche Decks, Kartenbilder, Caches und Betriebsdaten verbleiben in vom Betreiber kontrolliertem Speicher.

## Technik

NETGRID ist ein TypeScript-Monorepo mit:

- Node.js 24 LTS;
- pnpm Workspaces über Corepack;
- TypeScript;
- Next.js und React;
- einem lokalen Node.js-Mehrspielerserver;
- SQLite;
- Vitest;
- Playwright.

Die wichtigsten Projektbereiche sind:

- `apps/web` — Browseranwendung;
- `apps/server` — Mehrspieler-, Account-, Maintenance- und Persistenzserver;
- `packages/engine` — deterministische Regel-Engine;
- `packages/cards` — zentrale Kartenspezifikationen und Projektionen;
- `packages/ai` — lokale Plan-first-KI und Simulation;
- `packages/decks` — Deckmodelle und Validierung;
- `packages/catalog` — Projektionen für den Kartenkatalog;
- `packages/shared` — gemeinsame Verträge.

## Lokaler Start

### Voraussetzungen

- Node.js 24;
- Corepack;
- PowerShell für den normalen lokalen Startpfad.

### Abhängigkeiten installieren

```powershell
corepack pnpm install
```

### NETGRID starten

```powershell
powershell -ExecutionPolicy Bypass -File .\scripts\start-netgrid.ps1
```

Das Startscript startet Server und Webanwendung, ermittelt die lokale LAN-Adresse und setzt die zusammengehörigen URLs, Origins und Umgebungsvariablen.

Standardmäßige lokale Endpunkte:

- Webanwendung: `http://127.0.0.1:3100`
- Server-Health-Endpunkt: `http://127.0.0.1:8787/health`
- Maintenance: `http://127.0.0.1:3100/maintenance`

Das Script kann statt der Loopback-Adresse die entsprechende LAN-URL öffnen.

Direkte Paket-Dev-Starts dienen Diagnose und isolierter Entwicklung. Für den normalen lokalen Betrieb gilt das Projekt-Startscript, damit Web-URL, Server-URL, LAN-Adresse und Origin-Allowlist zusammenpassen.

### Maintenance erstmals einrichten

Vor der ersten Nutzung des Maintenance-Bereichs wird lokal ein Maintenance-Passwort gesetzt:

```powershell
powershell -ExecutionPolicy Bypass -File .\scripts\set-maintenance-password.ps1
```

Der vollständige Betriebsvertrag steht im [Maintenance-Control-Plane-Runbook](docs/runbooks/maintenance-control-plane.md).

Das [Handbuch zur Kontoverwaltung](docs/runbooks/account-alpha-operations.md) beschreibt lokale Profile, Registrierung und Einladungen.

## Konfiguration und lokale Daten

`.env.example` dokumentiert die wichtigsten lokalen Konfigurationsvariablen.

Das Standard-Startscript setzt die für den normalen lokalen Betrieb erforderlichen Werte, darunter öffentlicher Host, Web-URL, Server-URL und erlaubte Origins. Lokale Overrides und Secrets dürfen nicht committed werden.

Laufzeitdaten liegen lokal, normalerweise unter:

```text
data/runtime/
```

Die standardmäßige SQLite-Datenbank für Multiplayer ist:

```text
data/runtime/multiplayer/netgrid.sqlite
```

Lokale Speicherkommandos:

```powershell
corepack pnpm storage:inspect
corepack pnpm storage:backup
corepack pnpm storage:restore -- <backup-directory>
corepack pnpm storage:optimize
```

Lokale Installationen können zusätzlich über den dokumentierten Local-Transfer-Workflow exportiert und importiert werden.

## Entwicklungsprüfungen

Übliche repositoryweite Prüfungen:

```powershell
corepack pnpm lint
corepack pnpm typecheck
corepack pnpm test
corepack pnpm build
corepack pnpm e2e
```

Wichtige architekturspezifische Prüfungen:

```powershell
corepack pnpm check:engine-source-structure
corepack pnpm check:cards-source-structure
corepack pnpm check:ai
corepack pnpm check:i18n
```

Für engere Änderungen können paketbezogene Prüfungen verwendet werden:

```powershell
corepack pnpm --filter @netgrid/engine test
corepack pnpm --filter @netgrid/ai test
corepack pnpm --filter @netgrid/server typecheck
corepack pnpm --filter @netgrid/web test
```

## Dokumentation

Aktuelle Architektur- und Betriebsreferenzen:

- [Aktueller Codex-Status](docs/codex/CODEX_STATUS.md)
- [Architekturindex](docs/architecture/README.md)
- [Engine-Architektur](docs/architecture/engine/README.md)
- [KI-Architektur](docs/architecture/ai/README.md)
- [Lokalisierungsarchitektur](docs/architecture/localization/translatable-ui.md)
- [Maintenance Control Plane](docs/runbooks/maintenance-control-plane.md)
- [Accountbetrieb](docs/runbooks/account-alpha-operations.md)
- [Lokaler Transfer](docs/runbooks/netgrid-local-transfer.md)
- [Import persönlicher Kartenbilder](docs/architecture/card-images/personal-card-image-import.md)

Der Arbeitsbaum beschreibt den aktuellen Stand. Historische Implementierungspläne, Reviews, Benchmarks und Migrationsevidence werden über die Git-Historie erhalten und nicht als zweite aktuelle Spezifikation geführt.

## Aktuelle Grenzen

NETGRID bietet derzeit nicht:

- eine global gehostete öffentliche Plattform;
- öffentliches Matchmaking über verschiedene Installationen hinweg;
- Rankings oder Bestenlisten;
- Turnierverwaltung;
- öffentliche Moderationswerkzeuge;
- Passkeys oder Zwei-Faktor-Authentifizierung
- mitgelieferte offizielle Kartenillustrationen;
- eine Kompatibilitätsgarantie für Laufzeitdaten der Vorabversion.

Private SQLite-Datenbanken, persönliche Decks, lokale Kartenbilder, Caches, Logs, Secrets und Laufzeitexporte bleiben lokal und werden nicht versioniert.

## Lizenz und rechtlicher Hinweis

Der NETGRID-Quellcode steht unter der [MIT-Lizenz](LICENSE).

NETGRID ist ein inoffizielles privates Projekt. Kartennamen, Kartentexte, Spielnamen, Illustrationen, Logos und zugehörige Marken verbleiben bei den jeweiligen Rechteinhabern. Dieses Repository verteilt keine offiziellen Kartenillustrationen.
