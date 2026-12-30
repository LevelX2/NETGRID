# Linux-Paket für den NETGRID-Spielserver

Das Archiv enthält den Next.js-Webclient, den Spielserver mit KI-Worker,
die Konten- und SQLite-Werkzeuge und native Bildbibliotheken für Linux x64
mit glibc. Es benötigt Node 24. Zum Betrieb sind weder pnpm noch Git oder
ein Checkout erforderlich. Der Windows-Start über `scripts/start-netgrid.ps1`
und der Windows-Release verwenden weiter ihre eigenen Befehle.

## Aus einem Commit bauen

Der Export bezieht den Programmstand aus dem aktuellen Commit und
benötigt die vollständige lokale Git-Historie für die Buildnummer.
Änderungen vor dem Export prüfen und im Arbeitszweig committen. Unter
PowerShell ab 7.4 die Binärausgabe direkt in eine neue Datei umleiten.
Git muss `--attr-source` unterstützen. Der Export bindet die Attributregeln
an denselben Commit und vermeidet den vollständigen Attribute-Index von
`git archive`, der in Partial Clones auch ausgeschlossene Bildblobs laden
kann. Die Promisor-/Filterkonfiguration bleibt unverändert. Nur ausgewählte
Quellen werden benötigt; ein vollständiger Bildcheckout ist nicht nötig.
Der Export setzt `core.autocrlf=false` und `core.eol=lf` nur für seinen
Git-Unterprozess, damit lokale Windows-Zeilenendeneinstellungen die
Quellbytes nicht ändern. Die persönliche Git-Konfiguration bleibt erhalten.

```powershell
node --test scripts/linux/runtime.test.mjs
corepack pnpm check:release-boundary
corepack pnpm check:release-card-index
corepack pnpm check:windows-release-output:selftest
New-Item -ItemType Directory -Force -Path output | Out-Null
node scripts/linux/export.mjs > output/netgrid-source.tar.gz
```

Für den VPS das Quellarchiv aus dem Hauptcheckout mit der lokalen
Laborwarteschlange erzeugen. Der Export synchronisiert automatisch
[geprüfte Laborserien](deck-lab.md#automatischer-abgleich) und meldet auf
stderr mit `LINUX_LAB_REFERENCES` die Zahl der enthaltenen Partien. Diese
Zahl beim Update prüfen. Ohne lokalen Laborindex enthält das Archiv nur
die versionierten Referenzen. Bei einem Fehler im Abgleich das Archiv
nicht verwenden und nach der Korrektur neu erzeugen.

Das private Quellarchiv enthält zusätzlich zu den Programmeingaben bei
vorhandenen Laborreferenzen genau eine Datei `<SHA-256>.json.gz`. Die
Prüfsumme steht im vierten Feld von `linux-source.txt` (sonst `-`). Der
Linux-Build prüft die Datei und importiert beide Referenzbestände zur
Kontrolle gemeinsam in eine leere Datenbank. Bei der Initialisierung
ergänzt der Spielserver die bestehende Messdatei transaktional. Bereits
bekannte Partien zählen auch nach mehreren Updates nur einmal.
Aus der gemeinsamen Produktliste übernimmt der Linux-Export die JSON-Dateien.
Optionale WebP-Kartenbilder bleiben im separat verwalteten Bildbestand.
Der Export enthält zusätzlich die versionierte Asset-Auswahl, die zur
Prüfung benötigten Textmanifeste und die konkreten Bezugswerkzeuge; keine
Bildarchive oder Produktionsbilder. Im entpackten Quellbaum wird der
freigegebene öffentliche **Textindex** aus dem unveränderlichen Release
bezogen (oder von einer ausdrücklich angegebenen lokalen, bereits geprüften
Indexdatei kopiert), gegen den aktuellen Katalog geprüft und erst dann
gebaut. Das Softwarearchiv enthält denselben Textindex unter
`game-assets/<indexName>` und bindet seinen SHA, seine Bytezahl, Bildbasis,
Releasekennung und Bindungszahl in `build.json.gameAssets`. Protokoll 3
verhindert eine Aktivierung dieser Software ohne die neue Bildprüfung.
Das deutsche `data/card-assets/localized/de/cards.de.json` ist ein
ausdrücklicher Quell-Build-Input, obwohl die Produktklassifikation es nur
über ein Muster erfasst. Der Export übernimmt diese einzelne JSON-Datei,
keine benachbarten Bilder oder Illustrationsquellen.
Git-Historie, Datenbanken, Spielprotokolle, persönliche Bilder und
Zugangsdaten bleiben auf dem Entwicklungsrechner. Der Export lässt die lokale Tutorialseite aus.
Der Release-Kartenindex und die Release-Deckdaten ersetzen die
Entwicklungsbestände. Die KI-Simulation wertet für ihre Statistik nur die
Holdout-Liste aus. Der Serverbuild prüft die tatsächlichen Eingabedateien.

Auf Linux als unprivilegierter Benutzer in einem neuen privaten Verzeichnis
mit Node 24, Corepack, GNU tar und dem Quellarchiv arbeiten. Corepack liest
die pnpm-Version aus `package.json`. Nur für den Build werden die Pakete aus
dem Lockfile benötigt.

```bash
set -euo pipefail
umask 077
mkdir src probe
tar -xzf netgrid-source.tar.gz -C src
cd src
corepack pnpm install --frozen-lockfile
node scripts/linux/prepare-game-index.mjs --root "$PWD" --out "$PWD/output/game-index"
export NETGRID_BUILD_GAME_INDEX="$(find "$PWD/output/game-index" -maxdepth 1 -type f -name '*.index.json' -print)"
test -f "$NETGRID_BUILD_GAME_INDEX"
NEXT_TELEMETRY_DISABLED=1 NODE_OPTIONS=--max-old-space-size=6200 corepack pnpm build:linux-release-output
(cd output && sha256sum netgrid-*.tar.gz > SHA256SUMS && sha256sum -c SHA256SUMS)
tar -xzf output/netgrid-*.tar.gz -C ../probe
node ../probe/netgrid-*/runtime.mjs check
node ../probe/netgrid-*/runtime.mjs prepare-images "$PWD/../game-assets-probe-cache"
corepack pnpm smoke:linux-release-output ../probe/netgrid-*
```

Den Testordner außerhalb des Quellbaums halten, damit Node fehlende
Bibliotheken nicht aus dem Buildverzeichnis laden kann. Der Test verwendet
freie Loopback-Ports, eine neue temporäre Datenbank und eine synthetische
Konfiguration. Er prüft unter anderem Buildkennung, Katalog, die Bildvorschau
mit tatsächlich gebundenen Spielbildern aus der separat vorbereiteten
Auswahl, Worker-Start, die ersten Züge einer
Partie KI gegen KI, HTTP- und WebSocket-Origin, Adminzugriff auf die Wartung und das
Rücksichern einer SQLite-Sicherung in ein separates Verzeichnis.
Der Index kann offline mit `--index /absoluter/pfad/assets-game-v1.index.json` vorbereitet werden; Indexdateiname, SHA und Bytezahl müssen der versionierten Auswahl exakt entsprechen. Bei fehlendem oder falschem Index endet der Build vor der Kompilierung. Kein Produktionsbezug.

Der Pakettest vergleicht HTML, JavaScript, CSS und die erzeugte
nginx-Konfiguration im entpackten Release mit den Eingaben des Builds.
Der Kontotest verwendet einen Testadministrator und fünf Einmalcodes.
Er prüft die zweite Einlösung, eine falsche Anmeldung, parallele Verbindungen,
die getrennte Abmeldung zweier Geräte und den Fortbestand fremder Sitzungen.
Die Partie KI gegen KI verwendet ein angemeldetes Spielerkonto mit Beta-Platz.
Die Diagnosesimulation `/api/simulations/ai-vs-ai` gibt es im Internetprofil
nicht; der Test erwartet dort den Status 404.
Der Test prüft auch die Ablehnung einer fremden Origin und einer fehlenden Sitzung.
Er beendet seine Dienste und entfernt seine Testdaten. Nach erfolgreicher
Prüfung das Archiv und die Prüfsumme getrennt vom Buildordner aufbewahren.

## Laufzeit

Das Archiv als unprivilegierter Nutzer mit intakten relativen Linux-Links
entpacken. Im entpackten Verzeichnis zuerst `node runtime.mjs check` ausführen.
Die Startbefehle lesen ihre Konfiguration aus der Prozessumgebung.

| Aufruf                                                          | Benötigte Eingaben                                                |
| --------------------------------------------------------------- | ----------------------------------------------------------------- |
| `node runtime.mjs web`                                          | `PORT` für Next.js                                                |
| `node runtime.mjs server`                                       | `NETGRID_SERVER_PORT` und `NETGRID_TOKEN_SALT`                    |
| `node runtime.mjs storage-admin inspect`                        | wie Spielserver                                                   |
| `node runtime.mjs account-auth bootstrap <Login> <Anzeigename>` | wie Spielserver und einmalig `NETGRID_ACCOUNT_BOOTSTRAP_PASSWORD` |

Alle vier Aufrufe benötigen die gemeinsame, kanonische HTTPS-Origin in
`NETGRID_WEB_BASE_URL` ohne Pfad oder abschließenden Schrägstrich und ein
existierendes, absolutes `NETGRID_DATA_ROOT` außerhalb des Programms.
Web und Spielserver erhalten unterschiedliche Ports über 1023 und binden an
`127.0.0.1`. Beide laufen mit `release` und `private_internet`. Das Linux-Paket aktiviert
die Wartung auf der Spiel-Origin über HTTPS mit dem vertrauenswürdigen
Proxy `127.0.0.1`. Einen eigenen zufälligen, dauerhaften Token-Salt mit mindestens
32 Zeichen nur für die benötigten Prozesse bereitstellen. Geheimnisse
gehören weder in Befehlsargumente noch ins Archiv oder Git.

Der Spielserver meldet beim Start im JSON-Ereignis `ai_worker_pool` die
Obergrenze `workers` und den Grund `reason`. Automatisch gelten für 1–2, 3–5
und ab 6 verfügbare CPUs höchstens 1, 2 und 4 KI-Worker. Zusätzlich zu
`os.availableParallelism()` berücksichtigt der Server die CPU-Quoten der
sichtbaren cgroups unter `/sys/fs/cgroup` einschließlich übergeordneter
Gruppen. Er rundet Bruchteile ab und rechnet mit mindestens einer CPU.
Vom verfügbaren RAM veranschlagt er 512 MiB für Server und ersten Worker
zusammen, danach 350 MiB je weiterem Worker. Ein Worker startet immer,
weitere erst bei Bedarf. Das Log enthält im Automatikbetrieb auch `cpus`
und `availableMiB`.

Optional legt etwa `NETGRID_AI_WORKERS=2` in der Umgebung des Spielservers
die Obergrenze direkt fest. Eine positive ganze Zahl ersetzt beide
automatischen Grenzen, auch oberhalb von vier. Ungültige Werte verhindern
den Start. Für die Automatik die Variable entfernen. Änderungen gelten
ab dem nächsten Serverstart.

Die gemeinsame SQLite-Datei für Konten und Spiele liegt unter
`runtime/multiplayer/netgrid.sqlite` im Datenverzeichnis. Für ein Backup
`node runtime.mjs storage-admin backup` verwenden. Eine Wiederherstellung
mit `node runtime.mjs storage-admin restore <Backupverzeichnis>` nur offline
in ein geprüftes Ziel durchführen. Weitere Inhalte des Datenverzeichnisses
separat sichern. Bilddateien sind ein eigener Bestand. Die Paketprüfung
setzt keine persönlichen Kartenbilder voraus. Freigegebene Bilder liegen
unter `card-images/` und lokalisierte deutsche Bilder unter
`card-assets/localized/de/` im Datenverzeichnis.

Der Spielserver hält die pseudonymisierten Deckmessungen unter
`runtime/multiplayer/deck-performance.sqlite` im Datenverzeichnis.
Diese Datei ist separat zu sichern und bleibt auch nach der Bereinigung
gespielter Partien erhalten. Der Export `deck-export.mjs` im Programmverzeichnis
öffnet sie ausschließlich lesend. Er exportiert ausschließlich auf diesem
Server erfasste Messungen. Die [mitgelieferten Referenzpartien](ai-selfplay-evidence-registry.md#installierte-versionen-und-referenzpartien)
fließen vor Ort in die Anzeige ein. Der lokale Abruf über SSH ist im
[Runbook zur Deckmessung](ai-selfplay-evidence-registry.md#austausch-mit-dot-und-vps)
beschrieben. Auf dem Server läuft dafür kein zusätzlicher Netzwerkdienst.

## Dauerbetrieb auf dem Ubuntu-VPS

Die gemeinsame Adresse für Administrator und Spieler lautet
[https://netgrid-game.de/](https://netgrid-game.de/).
Für die Hauptadresse und `www.netgrid-game.de` gilt das gemeinsame
Zertifikat `netgrid-game.de`. Das eigene Zertifikat für
`vmd216724.contaboserver.net` weiter erneuern. Beide Nebenadressen
leiten HTTPS-Aufrufe per GET und HEAD mit 302 auf die Hauptadresse
weiter. Pfad und Abfrage bleiben erhalten. Für alte Einladungen die
Weiterleitung ohne eigenes Fragment belassen, damit der Browser
`#invite=…` übernimmt. Nach dem Wechsel ist eine neue Anmeldung nötig.
Beide NETGRID-Dienste verwenden ausschließlich die Hauptadresse als Origin.
Bei einer Neuinstallation vor dem Aktivieren der vollständigen Vorlage
beide Zertifikate über den HTTP-Webroot bereitstellen.

Anmeldung, Codeeinlösung und Passwortwechsel laufen direkt im Browser.
Der frühere Windows-Starter und der lokale Vertrauenseintrag für
`127.0.0.1` wurden entfernt. Die Spielersicherung verwendet den SSH-Agent
unabhängig vom Browser.
Der lokale Windows-Entwicklungsbetrieb bleibt getrennt.

| Dienst         | Bindung auf dem VPS                | Aufgabe                                                             |
| -------------- | ---------------------------------- | ------------------------------------------------------------------- |
| nginx          | TCP 80 und 443, IPv4 und IPv6      | ACME-Prüfung, Weiterleitung auf HTTPS, Anmeldung, WebSocket-Upgrade |
| nginx          | 127.0.0.1:18443                    | VPS-interner Healthcheck und Weiterleitung                          |
| netgrid-web    | 127.0.0.1:19124                    | Next.js, Kartenkatalog, Kartenbilder und Deckeditor                 |
| netgrid-server | 127.0.0.1:19125                    | Spiel, Konten, Standarddecks, Replays und `/ws`                     |
| Postfix        | 127.0.0.1:25 und 95.111.247.158:25 | Lokaler Systemmailversand und begrenzter öffentlicher Mailempfang   |
| Postfix        | 95.111.247.158:587                 | Authentifizierter Kontaktmailversand mit STARTTLS                   |

Die Dienste starten über systemd. Das Drop-in `30-origin.conf` setzt
für beide NETGRID-Dienste `NETGRID_WEB_BASE_URL=https://netgrid-game.de`.
Der Spielserver vertraut den von nginx gesetzten Clientadressen zur
Begrenzung von Anfragen. Beide internen Ports bleiben auf Loopback.
Die Firewall erlaubt SSH, HTTP und HTTPS sowie SMTP auf der öffentlichen
IPv4-Adresse für den begrenzten Mailempfang. Port 587 ist auf `eth0` für den
authentifizierten Kontaktmailversand freigegeben.

Für den [Ticketversand](../architecture/live-match/github-bug-reporting-plan.md)
gilt auf dem VPS zusätzlich die Netzsperre von `netgrid-server.service`.
`IPAddressDeny=any` und die Freigabe für Loopback bleiben bestehen.
`/etc/systemd/system/netgrid-server.service.d/90-github-api.conf` erlaubt
zusätzlich die Netze aus dem Feld `api` der [GitHub-Metadaten](https://api.github.com/meta).
Vor jedem Dienststart lädt `ExecStartPre` die Regeln aus
`/etc/netgrid/github-api.nft` für die aktuelle Cgroup des Spielservers.
Die beiden nftables-Tabellen `netgrid_server_github` für IPv4 und IPv6
beschränken ausgehenden Verkehr außerhalb von Loopback auf TCP-Port 443.
Beide Dateien bei einer Neueinrichtung gemeinsam übernehmen.

Die Netzliste ist ein Stand vom 21.12.2026. Bei der Wartung und bei
`github_issue_unconfirmed` die [veränderlichen GitHub-Netze](https://docs.github.com/en/authentication/keeping-your-account-and-data-secure/about-githubs-ip-addresses)
mit `systemctl show netgrid-server -p IPAddressAllow -p IPAddressDeny`
abgleichen. Die aktuelle DNS-Antwort allein deckt wechselnde Ziele nicht ab.
Mit `sudo nft list table ip netgrid_server_github` und derselben Abfrage für
`ip6` die Portbegrenzung prüfen. Nach Änderungen der Netzliste
`sudo systemd-analyze verify netgrid-server.service` und
`sudo systemctl daemon-reload` ausführen. Die Verbindung unter den
Netzwerkregeln der Dienst-Cgroup prüfen. Ein Abruf als Dienstbenutzer
in einer SSH-Sitzung allein erfasst diese Regeln nicht.

Beim Stoppen von `netgrid-web` leitet `runtime.mjs web` das `SIGTERM` von
systemd an Next.js weiter. Next.js beendet sich danach mit Code 143.
Nur nach erfolgreicher Weiterleitung meldet der Starter dafür Code 0 an
systemd. Ein unerwarteter Abbruch mit Code 143 bleibt als Fehler sichtbar.

Für die Spiel-Datenbank einen einzigen Spielserver betreiben. Der
[Multiplayer-Dienst](../../apps/server/src/multiplayer.ts) verarbeitet mit
`withMatchLock` die Aktionen einer Partie nacheinander. Diese Sperre gilt
nur im laufenden Prozess. Auch beim Versionswechsel dürfen alte und neue
Instanz daher keine Aktionen für dieselbe Partie gleichzeitig annehmen.
Die [Aktionspersistenz](../architecture/maintenance/action-persistence-contract.md)
beschreibt die atomare Speicherung von Zustand und Historie.

Für den öffentlichen Zugang die **erzeugte** Datei `release/contabo.conf`
aus dem geprüften Linux-Paket als `/etc/netgrid/nginx.conf` installieren.
Der Build ergänzt die [Vorlage](../../scripts/linux/private-access/contabo.conf)
um die Kennung `X-Netgrid-Proxy`. Die Datei `nginx.conf` im Quellverzeichnis
beschreibt den früheren Tunnelbetrieb. nginx liest HTML, CSS und JS aus
`/opt/netgrid/current/private-access/`. Öffentlich sind die Startseite, `/account-access`,
die Zugangsrichtlinie sowie die Anmelde-, Einlöse- und Mailanforderungen. Die Spieloberfläche braucht eine Anmeldung.

Die Zugangsseite bietet Deutsch, Englisch und Französisch. Eine vorhandene
Auswahl im Browser hat Vorrang; beim Erstbesuch wird die erste unterstützte
Browsersprache verwendet (zum Beispiel `fr-CA` → Französisch), andernfalls
Deutsch. Das Sprachmenü zeigt die drei Fahnen als eingebettete SVGs und
schaltet sofort um, ohne Formulareingaben oder einen Einladungscode zu
verwerfen. Es verwendet das gemeinsame
`netgrid.locale`-Cookie der Spieloberfläche. Sprache und Kontodaten anderer
Browser bleiben unberührt. HTML, CSS und JS wechseln zusammen mit `current`.

Vor der Anmeldung liefert nginx den [Schriftzug](../../apps/web/lib/shell-images.json)
und die drei in [`_netgrid_login.html`](../../scripts/linux/private-access/_netgrid_login.html)
aufgeführten Anmeldemotive als WebP mit einem Jahr Cache-Laufzeit aus.
Bei einem Bildwechsel die versionierten Pfade in der HTML-Datei und die
exakten `location =`-Pfade in [contabo.conf](../../scripts/linux/private-access/contabo.conf),
[nginx.conf](../../scripts/linux/private-access/nginx.conf) und der
[Debian-Vorlage](../../scripts/linux/deb/proxy-template.conf) gemeinsam
ändern. Beim Wechsel die passende Proxyfassung aktivieren und die
Kennung `X-Netgrid-Proxy` prüfen. Die Anmeldeseite selbst behält `no-store`.
Next.js erlaubt für die versionierten Bilder ein Jahr privaten Browsercache.

In einem frischen Firefox-Profil mit aktivem Cache prüfen, dass vor der
Anmeldung genau ein Hintergrund und der Schriftzug geladen werden.
Produktversion, Buildnummer und gegebenenfalls Release-Kanal unter dem
Schriftzug mit dem laufenden Server vergleichen. Das Startmotiv und
die Spielfeldbilder bleiben bis zur Anmeldung gesperrt. Danach müssen
Startmotiv und gewähltes Spielfeld vollständig erscheinen.

Bei Änderungen an der [nginx-Konfiguration](../../scripts/linux/private-access/contabo.conf)
die Zuordnung in `map $uri $target` prüfen. Selbst unter `/api/decks/`
bedienen beide Dienste unterschiedliche Pfade. `/api/decks/validate` geht
an Next.js, `/api/decks/standards` an den Spielserver. Für `/ws` muss nginx
das WebSocket-Upgrade an den Spielserver weiterreichen.

Auf Port 443 bietet `contabo.conf` HTTP/2 an. Der Browser baut die
Spielverbindung `/ws` weiterhin über HTTP/1.1 auf. Die Schreibweise
`listen 443 ssl http2` gilt auch für ältere nginx-Versionen; ab 1.25.1 meldet
`nginx -t` dazu einen Hinweis, aber keinen Fehler. Die Paketvorlage lässt
HTTP/2 aus, weil sie sich Port 443 mit fremden Virtualhosts teilen kann.
Die Contabo-Vorlage begrenzt Kompression auf statische Anmeldedateien und
ausgewählte Next.js-Builddateien. Dynamische Antworten bleiben dort unkomprimiert.

Für die Zugriffslimits setzt nginx `X-Forwarded-For` und `X-Real-IP` auf
`$remote_addr` und entfernt den eingehenden `Forwarded`-Header. Das
Zugriffsprotokoll ist deaktiviert. Auch bei der Fehlersuche keine vollständigen
Anfrage-URLs, Cookies, `Referer`- oder `Authorization`-Header protokollieren.
Einmalcodes können im Pfad stehen, das
[Reconnect-Token](../../apps/web/lib/session-url.ts) in der Abfragezeichenfolge.

Certbot nutzt den Webroot `/var/www/netgrid-acme` und `certbot.timer`.
Der ausführbare Hook `/etc/letsencrypt/renewal-hooks/deploy/50-netgrid-nginx`
aus `renew-nginx.sh` (LF) prüft die Konfiguration und lädt nginx nach
einer Erneuerung neu. Für die Funktionsprüfung
`sudo certbot renew --dry-run --run-deploy-hooks` verwenden.

Unter `/opt/netgrid` zeigen `current` und `node` auf versionierte
Programmverzeichnisse. Ab Protokoll 3 liegt die vollständige Spielbildauswahl unveränderlich in `/opt/netgrid/game-assets/game/<indexSha256>`. Der Webstart ermittelt sie aus dem signierten Paket und prüft sämtliche Bindungen. Historische Protokoll-2-WebP-Dateien liegen weiterhin schreibgeschützt in `images-11717`, für Maintenance Window in `images-11793`,
für Repeat Intrusion Patterns in `images-12011` und für Chrysalid Matrix in
`images-12071`. Die Laufzeitdaten unter
`/var/lib/netgrid` gehören dem Dienstkonto `netgrid`. Der Spielserver
erhält den beständigen Token-Salt aus der nur für root lesbaren Datei
`/etc/netgrid/server.env`. Ein Update muss die Laufzeitdaten und
diesen Wert erhalten. Das Programmarchiv enthält keine Spielstände.
Die automatische externe Sicherung umfasst ausschließlich Spielerdaten.

### Geplante Updates mit laufenden Partien

Der NETGRID-Webserver kann ein vorbereitetes Linux-Paket zum gewählten
Zeitpunkt aktivieren. Lokal/LAN und der Windows-Launcher behalten ihre
bisherigen Regeln. Der erste Wechsel zur versionierten Anmeldung erfolgt nach
dem [manuellen Verfahren](#manueller-versionswechsel).

#### Freigaberegel für künftige Protokollwechsel

Betreiber müssen von jeder unterstützten Ausgangsversion über
**Administration → Serverupdate** ohne manuellen Eingriff auf dem Server
aktualisieren können. Vor der Freigabe eines neuen Linux-Paketprotokolls
den vollständigen Wechsel mit dem tatsächlich ausgelieferten bisherigen
Updater prüfen. Ein Test allein mit dem neuen Updater reicht dafür nicht.

Kann der bisherige Updater das Zielpaket nicht verarbeiten, muss der
normale Updateweg zuerst eine signierte, für ihn verständliche
Aktualisierung der Steuerung anbieten und nach Freigabe installieren.
Bei Bedarf diese Fähigkeit in einem kompatiblen Zwischenrelease ausliefern,
bevor das neue Protokoll vorausgesetzt wird. Die Steuerung muss nach dem
Neustart das laufende Release als Rückkehrversion erkennen und den
gewählten Zielbuild weiter vorbereiten können. Erst der vom Betreiber
bestätigte Termin erlaubt den Wechsel der Spielversion.

Für die Abnahme den erfolgreichen Wechsel und einen abgebrochenen
Updater-Wechsel nachweisen. Bei einem Fehler müssen die bisherige
Steuerung und das laufende Spiel funktionsfähig bleiben oder automatisch
wiederhergestellt werden. Signatur- und Paketprüfungen bleiben verbindlich.

#### Einmalige Einrichtung auf dem VPS

Neue Linux-Pakete benötigen `updateProtocol: 3` in `build.json`. Die neue Steuerung erkennt den bisherigen Protokoll-2-Stand als Rückkehrversion, akzeptiert ihn aber nicht als neues Zielpaket. Ältere Steuerungen dürfen Protokoll 3 nicht aktivieren.
Das plattformübergreifende signierte Manifest behält sein eigenes Protokoll 1.
Für bestehende Installationen mit Protokoll 2 vor der ersten Vorbereitung
eines Protokoll-3-Pakets den [Updater separat aktualisieren](#updater-von-protokoll-2-auf-3-umstellen).
Die folgenden Befehle zur Ersteinrichtung würden aus `current` nochmals
den alten Updater installieren.

Vor dem ersten Betrieb den Pakettest oben ausführen. Die Freigabe bleibt
eine Betreiberentscheidung. Beide entpackten Releases unter `/opt/netgrid`
einschließlich der Dateien müssen root gehören und für den Dienst lesbar,
aber nicht schreibbar sein. Prüfen, dass der Node-24-Pfad der Unit,
`/opt/netgrid/current`, Spielserver-Port 19125, Web-Port 19124, Datenwurzel
`/var/lib/netgrid` und die öffentliche Origin zum Zielsystem passen.
Die Anmeldedateien dürfen sich unterscheiden. Beide Versionen müssen
dieselbe installierte nginx-Konfiguration und Laufzeit verwenden können. Die jeweilige Bildauswahl ist getrennt und bleibt bei der Rückkehr erhalten. Änderungen der nginx-Vorlage erfordern einen manuellen
Wechsel. Der Planer installiert keine Konfiguration aus einem Kandidaten.

Aus dem geprüften, bereits installierten Paket die Steuerung einmalig
außerhalb von `current` einrichten. Die Unit benötigt keinen Zugriff auf
`server.env`. Nur der Spielserver erhält zusätzlich über ein systemd-Drop-in
im Abschnitt `[Service]` die Zeile `Environment=NETGRID_WEB_UPDATES=enabled`.
Die erzeugte Konfiguration enthält die nginx-Location `/_netgrid_update/`.
Den Betrieb vor Freigabe der Administration prüfen.

```bash
set -euo pipefail
cd /opt/netgrid/current
sudo install -d -o root -g root -m 755 /opt/netgrid/updater /opt/netgrid/release
sudo install -o root -g root -m 644 updater/update-*.mjs /opt/netgrid/updater/
sudo install -o root -g root -m 644 updater/update-archive.py /opt/netgrid/updater/
sudo install -o root -g root -m 644 release/update-trust.mjs /opt/netgrid/release/
sudo install -d -o root -g root -m 755 /var/lib/netgrid-updater
sudo install -d -o netgrid -g netgrid -m 700 /var/lib/netgrid-updater/incoming
sudo install -o root -g root -m 644 updater/netgrid-updater.service /etc/systemd/system/
sudo systemd-analyze verify /etc/systemd/system/netgrid-updater.service
sudo nginx -t -c /etc/netgrid/nginx.conf
sudo systemctl daemon-reload
sudo systemctl reload nginx
sudo /opt/netgrid/node/bin/node /opt/netgrid/updater/update-access.mjs
sudo systemctl enable --now netgrid-updater.service
```

Bei einer bereits laufenden Steuerung zuerst den Auftragsstatus prüfen.
Nur im Leerlauf ohne ausstehenden Termin die geprüften Dateien ersetzen und
den Dienst mit `sudo systemctl restart netgrid-updater.service` neu starten.
`enable --now` allein lädt bei laufendem Dienst die neuen Module nicht.

Den Spielserver beim manuellen Erstwechsel mit der neuen Konfiguration
starten. Unter `/health` muss dann `updateHeld: false` stehen. Der Planer
verwaltet nur die beiden fest benannten systemd-Dienste und den atomaren
Wechsel von `current`. Der Spielserver erreicht ihn über den lokalen
Unix-Socket `/run/netgrid-updater/control.sock` mit Gruppe `netgrid`.
Er erhält keine sudo-Rechte. Die Speicherbefehle laufen als Benutzer
`netgrid` mit separater Umgebung.

#### Updater von Protokoll 2 auf 3 umstellen

Für diesen einmaligen Eingriff ist ein ausdrücklicher Auftrag erforderlich.
Die Steuerung unter `/opt/netgrid/updater` läuft unabhängig vom Spiel.
Zuerst die dort installierten Module prüfen. Die Protokollnummer in
`current/build.json` allein gibt keine Auskunft über den aktiven Updater.

1. Über `/run/netgrid-updater/control.sock` als Benutzer `netgrid` den
   Status abfragen. Nur ohne laufenden Download, Vorbereitung, Auftrag,
   Termin oder Sperre fortfahren. Ein abgeschlossener Auftrag mit Phase
   `done` darf im Verlauf stehen. Build, Ziele von `current` und `candidate`,
   Planerrevision und Prozess-IDs von Spielserver und Webclient festhalten.
2. Die Module aus dem **geprüften Linux-Zielpaket** beziehen. Die Signatur
   des Manifests mit dem installierten Vertrauensanker prüfen, anschließend
   Paketgröße und SHA-256 mit dem Manifest sowie Commit, Build und
   `updateProtocol: 3` in `build.json` mit dem Ziel abgleichen.
3. Die installierten Dateien mit dem Paket vergleichen. Beim Wechsel von
   Build 12913 auf 13079 ändern sich `update-service.mjs`, `update-plan.mjs`
   und `update-stage.mjs`. Neu ist `update-game-assets.mjs`. Die bisherigen
   Module in einem nur für root zugänglichen Verzeichnis sichern. Die neuen
   Dateien vorab auf Prüfsummen und mit `node --check` auf Syntax prüfen.
4. Den Leerlauf erneut bestätigen. Nur `netgrid-updater.service` stoppen,
   den unveränderten Auftragsstand prüfen, die geprüften Module als
   `root:root` mit Modus `0644` installieren und den Dienst starten.
   Bei einem Fehler den gesicherten Modulsatz wiederherstellen und die
   bisherige Steuerung starten. Beide Release-Links unverändert lassen.
5. Dienststatus, installierte Prüfsummen und die Antwort des Planers prüfen.
   Das bisherige Release muss als Rückkehrversion erkannt werden.
   Planerrevision, Build und beide Spielprozesse müssen unverändert sein.
   Unter `/health` Speicherbereitschaft und `updateHeld: false` bestätigen.
   `sudo /opt/netgrid/node/bin/node /opt/netgrid/updater/update-access.mjs`
   muss `NETGRID_ACCESS_OK` melden.

Damit ist der Wechsel der Steuerung abgeschlossen. Der Betreiber kann das
Spielupdate anschließend über **Administration → Serverupdate** vorbereiten
und terminieren.

#### Vorbereitung und Termin

**Beim Wechsel von Build 12913 auf 13079 alle Partien vorher beenden.**
Unter **Administration → Wartungsmodus → Partien auslaufen lassen** neue
Starts sperren. Erst bei leerer Liste offener Partien den Wechsel ausführen.
Der Countdown beendet keine Partie. Nach erfolgreicher Prüfung des neuen
Builds den vorherigen Wartungsmodus wiederherstellen.

Der [Wechsel des Ereignisformats zum Schutz verdeckter Karten](../architecture/engine/hidden-information-architecture.md#serverwechsel-auf-das-neue-ereignisformat)
verändert Ereignisse und Zustandshashes beim vollständigen Replay.
Die [Vorprüfung](../../apps/server/src/update-snapshot.ts#L96) vergleicht den
gespeicherten Zustand mit seinem Hash und seiner Version und erzeugt die
Spieleransichten. Sie spielt die Partie nicht erneut durch. Auch bei null
gemeldeten Konflikten ist die Fortsetzung alter Partien daher nicht gesichert.

1. Genau das freigegebene, geprüfte Release mit seinen relativen Links
   bereitstellen. Vor der Ankündigung und vor dem Anhalten prüft der
   Dienst den freien Platz für die Sicherung und eine Prüfkopie anhand
   von Datenbank- und WAL-Größe. Er prüft für beide Pakete die Anmeldedateien
   und vergleicht `release/contabo.conf` bytegenau mit `/etc/netgrid/nginx.conf`.
   Vor der Ankündigung prüft er zusätzlich die laufende öffentliche Anmeldung.
   Beim manuellen Weg `/opt/netgrid/candidate` auf dessen unveränderliches
   Verzeichnis zeigen lassen. Der Webclient kann weder Pfade vorgeben noch
   Pakete herunterladen. Bei einem neuen Ziel den bisherigen Termin absagen.
2. Unter **Administration → Serverupdate** Build und Termin prüfen.
   Ein gespeicherter Standard von zunächst 15 Minuten, 15/30/60 Minuten,
   ein lokales Datum mit Uhrzeit oder sofort sind möglich. Eine Änderung
   des Standards lässt einen laufenden Termin unverändert. Die Vorlaufzeit
   beginnt nach erfolgreicher Vorprüfung. Ein während der Prüfung
   verstrichener fester Termin verfällt. Bis zum Stichtag lassen sich
   Update und Zeitpunkt ändern oder absagen.
3. Der Spielserver verlangt das mit Passwort angemeldete Administratorkonto
   und für Änderungen CSRF-Schutz. Angemeldete Spieler sehen Termin und
   Countdown mit Hinweisen bei fünf und einer Minute. Das gilt auch beim
   späteren Beitritt. Für „Sofort“ gibt es keinen garantierten Vorlauf.
   Während des Dienstwechsels liefert nginx für die Auftrags-ID nur
   die jeweilige Phase aus einer separaten JSON-Datei. Partien, Konten
   und Versionsdetails bleiben aus dieser Antwort ausgeschlossen.

#### Sicherung, Prüfung und Wiederanlauf

Der unabhängige Dienst speichert den Auftrag und die letzten 30 Ergebnisse
in `/var/lib/netgrid-updater/schedule.sqlite`. Der laufende Server sperrt
bei vorhandener Datei `pause` neue Aktionen und lässt begonnene Aktionen
abschließen. Er bestätigt die Sperre mit `updateHeld`. WebSockets schließen
mit 1012. Nach dem Dienststopp erstellt die alte Version die vollständige
SQLite-Sicherung `backup-update`. Erst danach prüfen beide Versionen den
ruhenden Bestand erneut auf getrennten Kopien. Die Prüfung umfasst die
unterstützten Speicheranpassungen, Konten, Decks, Einstellungen, Einladungen,
Sitzungen, Partieverknüpfungen, offene Entscheidungen, beide Spielersichten
und den StateHash jeder laufenden Partie.

Bei einer Abweichung im StateHash bleibt die alte Version zuständig.
Die Administration kann erneut planen oder ausdrücklich den Abbruch
der markierten Partien beim Wechsel bestätigen. Die Zustimmung gilt nur
für exakt die geprüften Stände. Bei geänderten Konflikten wird erneut
angehalten. Abbrüche werden nach der Sicherung in einer Transaktion ohne
Sieger verbucht und bleiben auch bei einer anschließenden Rückkehr bestehen.
Unbekannte Schemata und fehlerhafte Daten erfordern eine eigene geprüfte
Migration. Ein neuer StateHash allein ersetzt keinen Kompatibilitätsnachweis.

Nach Start der Zielversion bleiben Aktionen bis zur Prüfung von Webbuild,
Serverbuild, SQLite, Anmeldung, nginx und der erneuten Spielstandsprüfung
gesperrt. Die Unterbrechung wird bei Spieleruhren und Lobbycountdown
einmalig ausgeglichen. Der Browser lädt bei geänderter Servergeneration
automatisch neu und verwendet die normale Sitzungswiederaufnahme.
Bei Fehlern wird die vorherige Version nur nach erneuter Verträglichkeitsprüfung
mit dem aktuellen Bestand gestartet. Auch die Rückkehr und die manuelle
Bestätigung erfordern eine erfolgreiche [Anmeldeprüfung](#anmeldung-und-einladungen).
Kann die Rückkehr nicht bestätigt werden, bleibt die Sperre bestehen.
Keine automatische Rücksicherung.

Scheitert die Prüfung vor dem Dienststopp, prüft der Planer die Sperre
des bisherigen Spielservers erneut über `/health`. Bei bestätigter Sperre
gleicht `update-resume-live` die Spieluhren und den Lobbycountdown einmalig
aus. Die Sitzungen bleiben verbunden. Ein während der Sperre fälliger
Lobbytimer startet nach der verbleibenden Restzeit. Erst nach erfolgreichem
Ausgleich hebt der Planer die Sperre auf. Fehlt die Bestätigung oder
scheitert der Ausgleich, bleibt die Sperre bestehen und der Planer wechselt
zu `manual`.

Bei `manual` die Dienste, `current`, Sicherung, Spielstände und
`journalctl -u netgrid-updater -u netgrid-server -u netgrid-web` prüfen.
Den Planer stoppen. Erst nach fachlicher Klärung die verträgliche Version
mit bestehender Sperre starten und beide Builds sowie den Datenbestand
prüfen. Der lokale Betreiber kann dann mit
`sudo /opt/netgrid/node/bin/node /opt/netgrid/updater/update-service.mjs --acknowledge-recovery`
die Wiederherstellung bestätigen. Bei bestehender Sperre prüft das Kommando
den laufenden Build und die Spielstände erneut und gibt die Uhren frei.
Erst anschließend den Planer wieder starten. Den Marker nie von Hand entfernen.

#### Abbruch vor dem Umschalten von Build 12913 auf 13079

Bei `web_update_step_failed backup` und `switch_failed` zuerst prüfen, ob
Sicherung und Manifest vorliegen. Die Phase `backup` umfasst auch den
[Vergleich beider Versionen](../../scripts/linux/update-plan.mjs#L388).
Zur Diagnose beide `storage-admin.mjs update-probe` als Dienstnutzer mit
`NETGRID_SQLITE_STORAGE_PATH` auf dieselbe abgeschlossene Sicherungsdatei
richten. Beide Programme prüfen jeweils eine eigene Kopie. Nur Anzahlen
und die Gleichheit von `players`, `matches` und `bindings` ausgeben.

Beim Wechsel 12913 → 13079 stimmten `players` und alle zwölf Einträge in
`matches` überein. Beide Versionen meldeten null Konflikte. Build 13079
nimmt jedoch [sieben zusätzliche Felder](../../apps/server/src/update-snapshot.ts#L74)
für Unterbrechungen und Abwesenheit in `bindings` auf. Auch unbelegte Felder
erscheinen im JSON-Array als `null`. Schon eine offene Partie führt so zu
verschiedenen Prüfwerten. Der Planer vergleicht sie erst nach dem Dienststopp.
Den Vergleich beibehalten und vor dem nächsten Versuch
[alle Partien auslaufen lassen](#vorbereitung-und-termin).

### Manueller Versionswechsel

**Erster Wechsel auf Protokoll 2 und spätere nginx-Änderungen**

1. Vor dem Wechsel freie Dienste und den Leerlauf des Planers bestätigen.
   Einen vorhandenen Planer stoppen. Bisheriges Release, nginx-Konfiguration,
   lokale Includes, bisherige Anmeldung und die externe Steuerung für die
   Rückkehr erhalten. Kein alter `candidate` mit Protokoll 1 darf beim Start
   der neuen Steuerung aktiv sein. Den Link bei Bedarf vorab auf den
   bereits geprüften Protokoll-2-Stand umstellen.
2. Im entpackten Zielpaket `node runtime.mjs check` ausführen. Bei Protokoll 3 danach die vollständigen Bilder vor dem Umschalten vorbereiten, aus dem root-geschützten Zielverzeichnis (dessen Signatur und Paketdigest zuvor geprüft wurden):

   ```sh
   sudo /opt/netgrid/node/bin/node --input-type=module -e 'import {prepareAndSealLinuxGameAssets} from "./update-game-assets.mjs"; await prepareAndSealLinuxGameAssets({releaseDir:process.cwd(),cache:"/var/lib/netgrid-updater/incoming/game-asset-cache",uid:Number(process.argv[1]),gid:Number(process.argv[2])})' "$(id -u netgrid)" "$(id -g netgrid)"
   ```

   Der Dienstnutzer lädt ausschließlich fehlende öffentliche Spielarchiv-Hashes in den getrennten Cache. Der root-Prozess misst jede Datei unabhängig, übernimmt sie in ein eigenes geprüftes Verzeichnis und schaltet den Bildpfad erst vollständig um. Bestehende Indizes und der laufende Stand bleiben unberührt. Abbruch, fehlende oder beschädigte Bilder verhindern Aktivierung; keine automatische Reparatur eines beschädigten vorhandenen Auswahlverzeichnisses, kein Git-Fallback, keine Datenbankwiederherstellung. Bei automatischer Vorbereitung geschieht derselbe Schritt im Supervisor vor dem `candidate`-Link; vor `current` wird erneut geprüft. Bei Rückkehr zu Protokoll 3 wird die alte Auswahl aus dem alten Paket abgeleitet; historische Protokoll-2-Stände behalten ihre alten Bildpfade. Der neue Supervisor muss zuvor manuell installiert und geprüft sein. nginx benötigt
   Leserechte an den drei Dateien in `private-access/` und Suchrechte an
   den übergeordneten Verzeichnissen. Beide Dienste brauchen weiter Zugriff
   auf das root-geschützte Release. Die bisherige nginx-Konfiguration mit
   `release/contabo.conf` vergleichen. Beide lokalen Include-Verzeichnisse
   auch ohne lokale Includes anlegen und zusammen mit ihren Dateien
   root-geschützt halten. Vollständige virtuelle Hosts
   gehören in `/etc/netgrid/nginx-http.d/*.conf` im `http`-Block.
   Zusätzliche `location`-Blöcke für `https://netgrid-game.de` gehören in
   `/etc/netgrid/nginx-server.d/*.conf` im HTTPS-Serverblock.

   Für den bereits installierten Beta-Maildienst das vorhandene Fragment
   `/opt/netgrid/beta-mail/beta.nginx` unverändert lassen. Es enthält einen
   `location`-Block für `/_netgrid_beta/v1/`. Ein direktes Einbinden unter
   `nginx-http.d` führt zu einem Konfigurationsfehler. Vor dem ersten
   Wechsel die Einbindung als eigene Datei anlegen. Vorhandene lokale Regeln
   zuerst abgleichen und Doppelungen vermeiden.

   ```bash
   sudo install -d -o root -g root -m 755 /etc/netgrid/nginx-{http,server}.d
   sudo test -f /opt/netgrid/beta-mail/beta.nginx
   sudo sh -ec 'set -C; umask 022; echo "include /opt/netgrid/beta-mail/beta.nginx;" > /etc/netgrid/nginx-server.d/beta-mail.conf'
   ```

   Die Paketvorlage behält den ACME-Pfad für `mail.netgrid-game.de` auf Port
   80 bei. Nach dem Wechsel für `/_netgrid_beta/v1/requests` ohne Anmeldung
   HTTP 401 mit dem JSON-Fehler `unauthorized` des Maildienstes prüfen.
   Die installierte `nginx.conf` muss [bytegenau zum Paket passen](#anmeldung-und-einladungen).
   Weitere lokale Abweichungen vor dem Wechsel klären.

3. Die geprüfte `release/contabo.conf` als reguläre, root-geschützte
   `/etc/netgrid/nginx.conf` installieren und `sudo nginx -t -c /etc/netgrid/nginx.conf`
   ausführen. Im Wartungsfenster `current` atomar auf das neue Release
   umstellen, beide Dienste neu starten und nginx neu laden. Die
   [externe Steuerung](#einmalige-einrichtung-auf-dem-vps) einschließlich
   `update-access.mjs` beim ersten Wechsel vollständig aktualisieren.
4. [Betrieb prüfen](#betrieb-prüfen). Bei einem Fehler Datenverträglichkeit
   prüfen und beim ersten Rückwechsel auch die vorherige nginx-Konfiguration,
   die dazugehörige Anmeldung und den bisherigen Planer wiederherstellen.
   Zwischen kompatiblen Protokoll-2-Releases wechselt die Anmeldung in
   beide Richtungen allein mit `current`.

**Datenvergleich bei offenen Partien**

Solange der Server Anfragen annimmt, kann sich `account_sessions.last_seen_at`
auch ohne Spielzug ändern. Bei der Vorprüfung Spielstand und
Partieverknüpfungen beider Versionen auf Kopien vergleichen. Ändert sich
der Spielstand, die Verträglichkeit erneut prüfen. Für den vollständigen
Vergleich einschließlich aller Sitzungsdaten die Bestätigung der
Updatesperre (`updateHeld`) abwarten. Nach dem Dienststopp die Sicherung
und den [Vergleich auf getrennten Kopien](#sicherung-prüfung-und-wiederanlauf)
wiederholen. Auch nach dem Neustart den Bestand vor dem Ausgleich der
Spieluhren und der Freigabe prüfen.

**Status nach manuellem Wechsel**

Ein alter Planer kann ein heruntergeladenes Paket beim Protokollwechsel
mit `invalid_release_identity` ablehnen. Die Ablehnung allein belegt
keinen Protokollwechsel. Vor der manuellen Installation Signatur, Commit,
Build, Prüfsumme und Protokoll des Pakets prüfen.

Nach erfolgreicher Installation kann die Serversteuerung noch den letzten
Vorbereitungsfehler anzeigen. Den laufenden Build, `current`, `candidate`,
den Planerstatus und die Datei
`/var/lib/netgrid-updater/incoming/download-status.json` mit dem betroffenen
Paket abgleichen. Nur wenn die Betriebsprüfung bestanden ist, der Zustand
`failed` eindeutig zum alten Versuch gehört und weder Auftrag noch Sperre bestehen,
den Planer anhalten, seinen Stand sichern und die alte Downloadmeldung
archivieren. Den Leerlauf über `UpdatePlan.save` mit unverändertem Verlauf
speichern. Nach dem Start `idle`, die richtige Buildnummer und das Fehlen
eines aktuellen Fehlers prüfen. Für den Zustand `manual` gilt das
[Wiederherstellungsverfahren](#sicherung-prüfung-und-wiederanlauf).

**Frühere Rückkehrstände**

Für Build `12071` aus `b6176b3ea` ist das vorherige Paket `12011`
aus `fb59cf313` als Rückkehrversion dokumentiert. Beide
Pakete verwenden SQLite-Schema 13 und dieselbe Zugangsschicht.
Bei einer Rückkehr zusammen mit `current` auch den Link
`/var/lib/netgrid/card-images/generated-chrysalid-matrix` auf
`/opt/netgrid/images-12011/generated-chrysalid-matrix` zurückstellen.
Nach einem Wechsel beide Sprachen über die Kartenbild-API gegen die
SHA-256-Werte im zum Build gehörenden Bildmanifest prüfen.

Im Katalog im Hochformat bis 600 CSS-Pixel einen Treffer antippen, die
Vorschau am Griff aufziehen, durch die gefilterten Karten wischen und zur
Liste zurückkehren. Die Bedienung auf einem echten iPhone ist noch offen.

Im isolierten Test als Gastgeber unter „Spiel“ die Lobby einklappen.
Die kompakte Zeile enthält „Gegen KI spielen“. Die Angabe zur Seitenwahl
erscheint nur in der aufgeklappten Lobby. Im KI-Tab „Lobby öffnen“ und
„Lobby abbrechen“ beim Spielstart und während einer KI-Partie prüfen.
Nach dem Abbruch einer wartenden Lobby oder einer Lobby in der
Bereitschaftsabfrage muss die private KI-Partie weiter spielbar sein.

Bei Updates neben der Anmeldeprüfung die drei Beitrittswege mit zwei
Testkonten prüfen. Während eine PIN-Lobby offen ist, mit demselben Konto
eine private KI-Partie starten. Die Lobby bleibt gelistet, die KI-Partie
bleibt unsichtbar. Eine falsche PIN lässt den Platz frei. Mit der richtigen
PIN gelangen beide Spieler zur Bereitschaftsabfrage. Bei einer privaten
Lobby nur den Link akzeptieren, bei einer öffentlichen den Listenbeitritt.

Nach erfolgreichem Wechsel den eigens für dieses Update angelegten
temporären Build- und Testordner auf dem VPS nach Pfad-, Inhalts- und
Prozessprüfung entfernen. Die dauerhafte Freigabe vom 16.12.2026 gilt
ausschließlich für diesen jeweiligen Ordner. Installierte Versionen,
Paketarchive, Sicherungen und Laufzeitdaten bleiben erhalten.

Zur Rückkehr zum Tunnelbetrieb mit
Build `11721` beide Dienst-Origins auf `https://127.0.0.1:18443` setzen,
`systemctl daemon-reload` ausführen und die Zugangsschicht
`private-access-11721` mit `with-acme.conf` aktivieren. Dann ist die
Anmeldung für externe Spieler nicht erreichbar. Für Browserzugriffe im
Tunnelbetrieb müssten die lokale Weiterleitung und das Vertrauen in das
geprüfte Loopback-Zertifikat erneut eingerichtet werden.
Die zugehörigen Archive mit SHA-256-Prüfsummen liegen unter
`/home/ubuntu/netgrid-packages/`.

Vor einem manuellen Wechsel den Abschluss aller offenen Partien und das Ende
aktiver Spielverbindungen abwarten. Bei gleicher nginx-Konfiguration
`current` atomar umstellen, beide NETGRID-Dienste neu starten und die
Buildkennung beider Dienste, die öffentliche Anmeldung und die Zugriffssperren
prüfen. Bei einem Fehler vor der Rückkehr die Datenverträglichkeit der
älteren Version prüfen.
Die Datenbank und die Konfiguration der Dienstkonten bleiben erhalten.

### Spielerdaten beim Versionswechsel

- Vorab SQLite-Schema und Änderungen an Tabellen, Datenformaten sowie
  Spielerexport und Wiederherstellung abgleichen. Auch bei unveränderter
  Schemanummer auf neue Spalten und Constraints achten. Der Wechsel von
  11726 auf 11793 ändert keine Tabellen.
- Im isolierten Testverzeichnis mit dem alten Paket ein Testkonto anlegen,
  ein Standarddeck kopieren, Anzeigeeinstellungen speichern und eine
  Einladung erzeugen. Das neue Paket auf derselben Testdatenbank starten.
  Anmeldung und Daten vergleichen, `integrity_check` und `foreign_key_check`
  prüfen. Gespeicherte Betriebsregeln müssen den Neustart überstehen.
- Vor einer Schemaänderung den integrierten SQLite-Sicherungspfad und die
  Wiederherstellung in ein separates Ziel prüfen. Den Migrationslauf zuerst
  auf einer isolierten Datenbank testen. Eine neue Spalte im Spielerbestand
  auch im selektiven OneDrive-Export und im Restore prüfen. Dieser Export
  enthält weder Einladungen noch die vollständige Spiel-Datenbank.
- Vor der Umschaltung den Stand der Spielersicherung prüfen. Im ruhenden
  Betrieb serverintern Konten, Decks, Einstellungen und Einladungen mit
  dem Zustand nach dem Start vergleichen. Bei Abweichungen die Ursache
  klären und keine älteren Daten über den aktuellen Bestand schreiben.

### Betrieb prüfen

```bash
systemctl is-enabled nginx netgrid-web netgrid-server
systemctl is-active nginx netgrid-web netgrid-server
sudo nginx -t -c /etc/netgrid/nginx.conf
sudo curl -fsS --cacert /etc/netgrid/loopback.crt https://127.0.0.1:18443/health
sudo /opt/netgrid/node/bin/node /opt/netgrid/updater/update-access.mjs
sudo certbot certificates
ss -ltn
```

Der Healthcheck muss `private_internet`, die erwartete Buildkennung
und einen betriebsbereiten SQLite-Speicher melden. Nach einem Update
die öffentliche Anmeldung und Sperre der Spiel-API ohne Sitzung prüfen.
Im isolierten Testbetrieb zusätzlich Kontotrennung, Deckformate und
WebSocket-Verbindungen testen. Läuft ein separater nginx-Testprozess als
anderer Benutzer, braucht er für große Deckanfragen einen eigenen
beschreibbaren `client_body_temp_path`.

Nach Änderungen an Proxy, Anmeldung oder Spielserver im isolierten
Testbetrieb den Weg über die gemeinsame HTTPS-Adresse prüfen.

1. Zwei Testkonten in getrennten Firefox-Profilen anmelden. Ein Standarddeck
   laden und im Deckeditor prüfen. Persönliche Decks dürfen nur für das
   jeweilige Konto sichtbar sein. Für die gemeinsame Gastbibliothek
   (`/api/decks/library`) und `ai-decision-debug` muss nginx auch mit
   gültiger Spielersitzung HTTP 403 liefern.
2. Eine Partie zwischen den Konten und eine gegen die KI spielen. Nach
   einer bestätigten Aktion die Verbindung trennen und wiederherstellen.
   Beide Seiten müssen denselben Spielstand erreichen. Verdeckte Karten
   der Gegenseite bleiben verborgen. Die bestätigte Aktion darf nur einmal
   in der Chronik stehen.
3. Den Testserver nach dem Speichern neu starten. Die Partie erneut laden
   und den StateHash des wiederhergestellten Stands mit dem Replay bis
   zur selben Aktion vergleichen.

### Auslastung und gleichzeitige Partien

Der eigenständige Dienst `netgrid-metrics.service` auf dem VPS misst alle
30 Sekunden, auch ohne angemeldeten Spieler. Er öffnet keinen Netzwerkport.
Der Betrieb von Webclient, Spielserver und Windows-Entwicklung hängt nicht
von diesem Dienst ab. Er bleibt bei einem Wechsel von `/opt/netgrid/current`
erhalten. Code und Unit liegen in [scripts/server-metrics](../../scripts/server-metrics/).

Über SSH aus einem für das Dienstkonto zugänglichen Verzeichnis ausführen.

```bash
cd /
systemctl is-enabled netgrid-metrics
systemctl is-active netgrid-metrics
sudo -u netgrid /opt/netgrid/metrics/metrics.py --hours 24
sudo -u netgrid /opt/netgrid/metrics/metrics.py --hours 2 --until 2026-12-16T22:00:00+01:00 --csv
sudo journalctl -u netgrid-metrics --no-pager -n 10
```

Der Bericht zeigt Maxima, CPU-Mittelwerte nach Zahl verbundener Spielplätze
sowie die Belegung zum Zeitpunkt der höchsten CPU-Last. `--until` akzeptiert
ISO 8601, ohne Offset gilt die Serverzeit. Mit `--csv` kommen die einzelnen
Messreihen auf die Standardausgabe. Jede Zeitangabe markiert den Beginn
des jeweiligen 30-Sekunden-Zeitfensters.

- CPU, I/O-Wartezeit, Steal, Netzwerk und Plattenverkehr zeigen Mittelwerte
  zwischen zwei Messungen. Die CPU-Anteile von Spielserver, Webdienst
  und nginx beziehen sich auf alle vCPUs zusammen. Der erste Wert nach
  einem Start enthält noch keine Änderungsraten. Leere Felder sind
  fehlende Messungen. Kurze Spitzen können im Mittel untergehen.
- RAM, Plattenbelegung und Größe der Datenbank einschließlich WAL und SHM
  sind Momentaufnahmen. Die Dienstwerte stammen aus den jeweiligen cgroups.
- `active` zählt aktive Partien, `ai_games` davon die mit KI und `pvp_games`
  die zwischen Menschen. `lobbies` zählt wartende Partien vor dem Spielstart.
  `connected_seats` zählt die bei aktiven Partien als verbunden gemeldeten
  menschlichen Spielplätze. `participating_accounts` zählt unterschiedliche
  gebundene Konten in aktiven Partien, einschließlich vorübergehend
  getrennter Teilnehmer. Beide Zahlen können voneinander abweichen.
  Weder offene Browser noch angemeldete Konten allein zählen als Partie.
- Die Spiel-Datenbank wird ausschließlich lesend für Summen abgefragt.
  Namen, IDs, Adressen, Spielzüge und Tokens werden nicht gespeichert.
  Bei einer fehlgeschlagenen Abfrage bleiben die Spielwerte leer. Nach einer
  Schemaänderung den Status `metrics:ok` und die Anzahl der Messpunkte mit
  Spielstatus prüfen.

In `/var/lib/netgrid-metrics/history.sqlite` bleiben 60 Tage, maximal
172.800 Messpunkte bei normalem Zeitverlauf. SQLite verwendet freigewordene
Seiten wieder. Die Datenbank ist auf 64 MiB begrenzt, die separate
Journaldatei wird nach jeder Transaktion auf null gekürzt. Diese Historie
gehört weder zur Spielbereinigung noch zur Spielersicherung.

Für eine separate Installation auf demselben VPS-Aufbau zuerst
`python3 -B scripts/server-metrics/test_metrics.py` ausführen. Die Messung
verwendet Python 3.12, cgroup v2, das Netzwerkgerät `eth0` und die
Dienstnamen dieses Ubuntu-Servers. Bei anderen Hosts Pfade und Gerätenamen
prüfen. Die folgenden Befehle setzen die Freigabe zur Installation voraus.

```bash
sudo install -D -m 755 scripts/server-metrics/metrics.py /opt/netgrid/metrics/metrics.py
sudo install -m 644 scripts/server-metrics/netgrid-metrics.service /etc/systemd/system/
sudo systemd-analyze verify /etc/systemd/system/netgrid-metrics.service
sudo systemctl daemon-reload
sudo systemctl enable --now netgrid-metrics
```

### Langsame Anfragen

Der Spielserver meldet HTTP-Anfragen und Spielnachrichten ab 200 ms ohne
weitere Einrichtung im Dienstprotokoll.

```bash
sudo journalctl -u netgrid-server --since "24 hours ago" --no-pager | grep slow_request
```

- `durationMs` ist die Dauer im Spielserver, ohne nginx, Netzwerk und Browser.
- `busyMs` ist die Zeit, in der der Serverthread dabei gerechnet hat, auch für
  andere Anfragen. Liegt der Wert nahe an `durationMs`, war der Server
  blockiert. Ein niedriger Wert bedeutet Warten, etwa auf die KI oder den
  Mailversand.
- Je Route erscheint höchstens eine Zeile pro Minute. `skipped` und
  `skippedMaxMs` nennen in der nächsten Zeile Anzahl und Höchstdauer der
  ausgelassenen Meldungen.

Die Meldung enthält keine Namen, Tokens, Partiekennungen oder Inhalte.
HTTP-Routen werden ausschließlich über die festen Vorlagen in
`apps/server/src/slow-request-log.ts` benannt. Variable Positionen erscheinen
unabhängig von ihrer Schreibweise als `:id`; Queryparameter und Fragmente
entfallen. Unbekannte Pfade erscheinen als `other`, nicht zugelassene
HTTP-Methoden als `OTHER`. Neue Endpunkte benötigen dort eine Vorlage, wenn
sie eine eigene Diagnosezeile erhalten sollen. Dieser Katalog vergibt keine
Zugriffsrechte und beeinflusst die Verarbeitung der Anfrage nicht.
WebSocket-Meldungen enthalten nur einen bekannten Nachrichtentyp oder `other`.
Der Webdienst `netgrid-web` ist nicht erfasst.

### Lasttest mit KI-Partien

[`load-test.mjs`](../../scripts/linux/load-test.mjs) startet den Spielserver
eines entpackten Linux-Pakets ein zweites Mal, mit freiem Loopback-Port,
eigenem Token-Salt und leerer Datenbank in einem temporären Verzeichnis.
Der laufende Spielserver und `/var/lib/netgrid` werden nicht geöffnet. Beide
teilen sich aber CPU und RAM. Den Test deshalb nur ohne laufende Partien und
nicht während eines Updates starten. `build.json` nennt den geprüften Build.

Simulierte Konten spielen über `/ws` gegen die KI auf Stufe „schwer“, mit
zufälligen Standarddecks aller Sets, abwechselnd als Runner und Corporation.
Die KI-Züge folgen im Takt des Webclients, Menschen denken 1,5 bis 6 Sekunden
nach. Das ist schneller als im echten Spiel und damit eher zu streng. Nicht
enthalten sind Internetstrecke, nginx, TLS und Webdienst.

Die Datei auf den VPS kopieren und dort ohne Root-Rechte ausführen. Für
längere Läufe `tmux` verwenden, damit ein Verbindungsabbruch sie nicht beendet.

```bash
/opt/netgrid/node/bin/node load-test.mjs
/opt/netgrid/node/bin/node load-test.mjs --endurance 10 --hours 3
```

Ohne Pfadangabe gilt `/opt/netgrid/current`, sonst das genannte Verzeichnis.
Fehlt das Leserecht, mit `sudo -u netgrid` aus einem lesbaren Verzeichnis
starten. Strg+C beendet den Testserver und entfernt seine Daten.

| Option        | Vorgabe             | Bedeutung                                         |
| ------------- | ------------------- | ------------------------------------------------- |
| `--stages`    | `1,5,10,15,20,30`   | Gleichzeitige KI-Partien, aufsteigend             |
| `--minutes`   | `5`                 | Messdauer je Stufe                                |
| `--warmup`    | `45`                | Sekunden zwischen Start neuer Partien und Messung |
| `--think`     | `1.5,6`             | Denkzeit in Sekunden, von und bis                 |
| `--workers`   | automatisch         | wie `NETGRID_AI_WORKERS`                          |
| `--card-pool` | alle Sets           | Kartensets der zufälligen Decks                   |
| `--out`       | im Temp-Verzeichnis | JSON-Bericht                                      |

Eine Stufe ist bestanden, wenn 95 % der Spieleraktionen nach 300 ms und
95 % der KI-Züge nach 2 s beantwortet sind, keine Fehler auftreten und
mindestens 2 GiB RAM verfügbar bleiben. Nach der ersten verfehlten Stufe endet
der Test, unter 1 GiB RAM sofort. Der Vorschlag für die Begrenzung der
KI-Partien sind zwei Drittel der höchsten bestandenen Stufe. Der Hauptthread
trägt alle Partien, 100 % sind ein voller Kern. Die KI-Worker stecken in
„übrige Threads“.

Späte Spielstände kosten mehr als Eröffnungen, und die zuletzt gestarteten
Partien sind in ihrer Stufe noch jung. Den Vorschlag deshalb mit einem
Dauertest bei dieser Partienzahl bestätigen. Er nennt verfehlte Grenzwerte
ebenfalls.

Der Dauertest hält eine Last und prüft auf ein **Speicherleck**. An 24
Punkten erzwingt er im Hauptthread eine vollständige Speicherbereinigung
(über Nodes Inspector auf Loopback, nur im Testserver) und notiert, was
belegt bleibt. Er vergleicht das letzte Drittel mit dem mittleren. Ein
Anstieg über 10 % und 20 MiB gilt als Verdacht. „Prozess gesamt“ enthält auch
die KI-Worker und schwankt stark. Dort liegt die Schwelle bei 10 % und
100 MiB. Bei einem Verdacht den Lauf mit längerer Dauer wiederholen: Ein Leck
wächst weiter, ein gefüllter Zwischenspeicher nicht.

Der Bericht enthält Summen und Zeiten, aber keine Namen, Karten, Spielzüge
oder Zugangsdaten. Auswertung prüfen: `node --test scripts/linux/load-test.test.mjs`.

### Anmeldung und Einladungen

Für die [Selbstregistrierung](closed-beta-player-access.md#konten-plätze-und-partien)
Backend, Webclient, Zugangsseite und nginx-Vorlage gemeinsam aktualisieren.
Bei manueller Installation die öffentliche POST-Route `/api/account/register`
wie `/api/account/login` freigeben. Standortabhängige Includes, etwa für
den Beta-Maildienst, erhalten. nginx-Konfiguration vor dem Neuladen mit
`nginx -t` prüfen. Der Proxy muss die Clientadresse selbst setzen.
Nach dem Öffnen in der Serversteuerung in einem abgemeldeten Browser
**Registrieren** prüfen. Die Anmeldung und bereits verteilte
Einladungscodes bleiben unabhängig vom neuen Schalter benutzbar.

Fehlt **Registrieren** trotz Freigabe, zuerst die öffentliche Antwort von
`/api/account/access-policy` prüfen. Bei `selfRegistrationOpen: true` und
jedem gültigen `accountEmailMode` muss der Link auf `/` und
`/account-access` unter **Anmelden** stehen. Bei `"required"` öffnet er die
Abfrage der E-Mail-Adresse, sonst das Formular für Namen und Passwort. nginx liefert die Spielanmeldung aus dem aktiven Release.
Die Wartungsanmeldung ist Teil des Webclients und hat eine eigene Sprachwahl.

Nach jedem manuellen Wechsel und jeder Rückkehr auf dem VPS den gleichen
Test wie in der Update-Steuerung ausführen. Nur Exitcode 0 mit
`NETGRID_ACCESS_OK` bestätigt den Wechsel.

```bash
sudo /opt/netgrid/node/bin/node /opt/netgrid/updater/update-access.mjs
```

Bei `update_proxy_mismatch` die erzeugte Konfiguration mit der installierten
Datei vergleichen, `nginx -t` mit dem NETGRID-Pfad ausführen und die geladene
Fassung prüfen. Beide HTML-Antworten müssen die beim Paketbau erzeugte
Kennung `X-Netgrid-Proxy` tragen. Lokale Includes prüft der Betreiber separat.
Bei `update_access_mismatch` den genannten Pfad und die Leserechte prüfen.
Die Prüfung ruft ohne Sitzung und ohne Weiterleitung `/`, `/account-access`,
`/access.js` und `/access.css` ab. HTTP 200, Medientyp und alle Bytes müssen
zum aktiven Paket passen.

Ohne Sitzung zeigt die Startseite die Anmeldung und erlaubt das Einlösen
eines Einladungs- oder Rücksetzcodes. Der reduzierte Healthcheck bleibt
auf dem VPS lokal erreichbar. nginx prüft die Sitzung über
`/api/account/session` vor der Spieloberfläche, den Spieldaten und dem
WebSocket-Upgrade. Die Anwendung prüft weiterhin Rollen, CSRF und
Matchberechtigungen. Die gemeinsame Gastbibliothek und
`ai-decision-debug` bleiben am Proxy gesperrt. nginx verlangt für
`/maintenance` und `/health` einen positiven Admin-Nachweis. Die
Wartungs-API prüft jede Anfrage erneut. Bei Änderungen sind Origin und
CSRF erforderlich. Für sensible Vorgänge das Passwort des angemeldeten
Admin-Kontos bestätigen. Die Bestätigung gilt einmalig für maximal 60 Sekunden.

Unter **Profil → Administration → Backend öffnen → Status → Cleanup**
die Aufbewahrung einstellen. Auf diesem VPS setzt
`/etc/systemd/system/netgrid-server.service.d/40-cleanup.conf` bei fehlender
Richtlinie `NETGRID_INITIAL_CLEANUP_RETENTION_DAYS=5` und
`NETGRID_INITIAL_CLEANUP_VACUUM=true`. Der gespeicherte Wert hat Vorrang,
auch bei deaktivierter Automatik. Die [Bereinigung](netgrid-cleanup.md)
läuft unabhängig von der Anmeldung. Die Anmeldung lädt das
NETGRID-Logo und die vorhandene Startgrafik über eigene Bildpfade.

In Beta 1 erlaubt das Profil `private_internet` mehrere angemeldete Geräte
pro Konto. Sie teilen sich einen Spielplatz. Die Abmeldung auf einem Gerät
beendet dessen Sitzung und die zugehörigen WebSockets. Die übrigen Geräte
bleiben angemeldet. Eine falsche Eingabe lässt bestehende Sitzungen unverändert. Tabs im selben
Browserprofil teilen sich das Cookie. Die Abmeldung im Profil führt zur
Anmeldeseite und benachrichtigt andere Tabs. Offene Seiten prüfen die
Sitzung auch bei Fokus und alle 15 Sekunden. Hintergrundtabs können
durch den Browser verzögert werden.

Der Spielserver bindet WebSockets beim Aufbau an eine Kontositzung.
Er prüft diese vor eingehenden Nachrichten, bei einem Widerruf und alle
15 Sekunden. Ein Widerruf schließt betroffene Verbindungen mit Code 4001.
Die Anmeldung allein setzt eine Partie am neuen Gerät nicht fort. Der lokale
Windows-Start behält seinen bisherigen Kontomodus.

Unter **Profil → Administration** bei Bedarf eine private Notiz mit bis zu
160 Zeichen eintragen und **Einladung erstellen** wählen. Es gibt
kein festes Kontingent. Link oder Code mit **Link kopieren** oder **Code kopieren** vor dem
Verlassen der Ansicht sichern und nur der vorgesehenen Person übermitteln.
Die Übersicht enthält keine kopierbaren Zugangsdaten. Wer den Link oder Code hat,
kann bis zur ersten erfolgreichen Registrierung Anmeldenamen, Anzeigenamen
und Passwort wählen. Die Vorbelegung des Anzeigenamens lässt sich ändern.
Ein belegter Name verbraucht den Link nicht.

Ab Build `11726` haben diese Links kein Ablaufdatum. Beim Wechsel behalten
noch gültige, offene Einladungen ihren bisherigen Code und verlieren die
Zeitgrenze. Abgelaufene, widerrufene und verbrauchte Codes bleiben ungültig.

**Einladungen** zeigt die eigenen Einladungen mit Notiz, Status und
Erstellungszeit. Nach Einlösung stehen dort auch Zeitpunkt und Anmeldename.
Die Ansicht aktualisiert sich bei Fensterfokus, alle 20 Sekunden und auf
Anforderung. Die Zuordnung zum Konto wird ab Build `11726` gespeichert.

- Eine offene Einladung lässt sich sperren, wieder freigeben oder nach
  Bestätigung endgültig löschen. Löschen macht den Link ungültig.
- Nach Einlösung betrifft eine Sperre das Spielerkonto. Sie beendet
  Sitzungen und Spielverbindungen. Freigeben erlaubt die erneute Anmeldung
  und lässt den Einladungslink verbraucht.
- **Konto löschen** entfernt nach Bestätigung auch die Einladung,
  persönliche Decks, Einstellungen und Kontostatistiken. Bereits erstellte
  Sicherungen bleiben erhalten.

### Postfix für Einladungen

Für den NETGRID-VPS die folgenden Einstellungen nur dem Dienst
`netgrid-server` über ein systemd-Drop-in außerhalb des Releaseverzeichnisses
mitgeben. Die Aktivierung erfolgt beim nächsten freigegebenen Deployment.

```ini
[Service]
Environment=NETGRID_SMTP_HOST=127.0.0.1
Environment=NETGRID_SMTP_PORT=25
Environment=NETGRID_SMTP_FROM=einladung@netgrid-game.de
Environment=NETGRID_SMTP_BOUNCE=bounces@netgrid-game.de
Environment=NETGRID_ACCOUNT_EMAIL=optional
```

Für [E-Mail-Bestätigung und Passwort-Wiederherstellung](account-alpha-operations.md#e-mail-bestätigung-und-passwort-vergessen)
gibt der NETGRID-VPS mit `optional` den Spielern die Wahl. `required` verlangt
bei der Registrierung eine bestätigte Adresse. `off` oder eine fehlende
Variable lässt bei eingerichtetem SMTP nur den Einladungsversand aktiv.
Beim Wechsel zuerst den Servercode, die Anmeldedateien, die nginx-Vorlage
und das externe Werkzeug `spielerbackup.py` gemeinsam einplanen. Vor dem
Neuladen die nginx-Konfiguration mit `nginx -t -c /etc/netgrid/nginx.conf`
prüfen. Die Kontomails erst einschalten, wenn alle Komponenten bereit sind.
Anschließend mit einem Testkonto die Registrierung, die erneute Anforderung,
den Passwortwechsel und die Ablehnung eines verbrauchten Links prüfen.

Nach Übernahme des Drop-ins systemd neu laden und den Spielserver beim
Versionswechsel neu starten. Ohne diese Einstellungen bleibt der Versand
ausgeschaltet. Die [Bedienung und SMTP-Optionen](account-alpha-operations.md#einladungen-per-e-mail)
gelten auch für andere Betreiber.

Der SMTP-Zugang für Systemmails nimmt auf diesem VPS nur lokal über IPv4 an.
Er übergibt die Mail an OpenDKIM (Selektor `ng202612`) und stellt extern über TLS zu.
Für die Betriebsprüfung `systemctl is-active postfix@- opendkim`,
`postfix check`, `opendkim-testkey -d netgrid-game.de -s ng202612 -vvv`
und `postqueue -p` verwenden. Bei Problemen die lokalen Mailprotokolle
prüfen. Postfix ordnet lokal erzeugte Rückläufer dem Dienstkonto
`netgrid` zu. Der öffentliche Empfang ist ein separat eingeschränkter
SMTP-Dienst; er erlaubt keinen externen Versand von Einladungen oder
anderen Nachrichten an beliebige Empfänger.

### Öffentlicher Empfang und Kontaktweiterleitung

`info@netgrid-game.de` ist als reine Weiterleitung an das private Gmail-Konto
des Betreibers eingerichtet. Das konkrete Ziel steht ausschließlich auf dem
VPS in `/etc/postfix/contact-aliases`; keine private Zieladresse in das
Repository übernehmen. Nach Änderungen
`postmap hash:/etc/postfix/contact-aliases`, `postfix check` und
`postfix reload` ausführen. `virtual_alias_maps` bindet diese Tabelle ein. Ein
eigenes IMAP-Postfach ist nicht eingerichtet. Der SMTP-Versand als
`info@netgrid-game.de` ist über den unten beschriebenen Submission-Zugang
eingerichtet.
Weitergeleitete Nachrichten erscheinen im Gmail-Konto und sind damit für
die bestehende persönliche Mail-Abfrage erreichbar. Antworten aus Gmail
verwenden ohne gesondert eingerichtete Absenderidentität die private Adresse.

Der DNS-MX zeigt auf `mail.netgrid-game.de`. Der öffentliche IPv4-Listener
steht in `master.cf` unter `95.111.247.158:smtp`, verwendet das zugehörige
Let's-Encrypt-Zertifikat und prüft eingehende Nachrichten mit Rspamd.
`/etc/postfix/beta-recipients` erlaubt die Kontaktadresse, die bestehende
Adresse `betatest@netgrid-game.de` und gültige SRS-Rückläufer. Die Beta-Adresse
bleibt auf ausdrücklichen Nutzerwunsch erhalten; ihre bisherige Maildir-
Zustellung über `beta-mailboxes` und `beta-transport` bleibt bestehen.
`reject_unauth_destination` verhindert ein offenes Relay.
`reject_unlisted_recipient` vor der Empfängerfreigabe weist unbekannte
Empfänger und ungültige SRS-Adressen schon bei `RCPT TO` ab. Seit dem
ausdrücklichen Folgeauftrag gilt für Empfang und Submission ein Limit von
**10.000.000 Bytes pro Nachricht** einschließlich Headern und kodierten
Anhängen. Dazu sind `message_size_limit` in `main.cf` und die Overrides
beider öffentlichen Dienste in `master.cf` gleich gesetzt. Die maximale
Größe eines unkodierten Anhangs liegt durch die MIME-/Base64-Kodierung
darunter. Die sonstigen bisherigen Grenzen bleiben erhalten.

PostSRSd übernimmt die Umschreibung des SMTP-Absenders bei extern eingehenden
Nachrichten und die Auflösung gültiger Rückläufer. Die Standardkomponente
lauscht ausschließlich auf `127.0.0.1:10001` und `127.0.0.1:10002`.
`beta-cleanup` bindet die Sender- und Empfänger-Canonical-Maps nur für den
externen Empfang ein, mit den Klassen `envelope_sender` und
`envelope_recipient`. Sichtbare Absender, Empfänger und bestehende
DKIM-Signaturen bleiben dadurch erhalten; der lokale Systemmailpfad
verwendet diese Umschreibung nicht. `local_recipient_maps` ergänzt die
SRS-Rückwärtsprüfung. Dienstkonfiguration und automatisch erzeugtes Secret
verbleiben unter `/etc/default/postsrsd` und `/etc/postsrsd.secret` auf dem VPS.

Gezielte Betriebsprüfung:

- `postfix check`, `postqueue -p` und
  `systemctl is-active postfix@- postsrsd rspamd opendkim` prüfen.
- Von außerhalb STARTTLS mit gültigem Hostnamen-Zertifikat und die Annahme
  der beiden freigegebenen Adressen prüfen. Unbekannte Empfänger, ungültige
  SRS-Rückläufer und fremde Relay-Ziele müssen abgewiesen werden.
- SRS-Vorwärts- und Rückwärtsabbildung mit synthetischen Adressen über
  `postmap -q` prüfen. Keine echten fremden Rückläufer erzeugen.
- Eine technische Testmail an `info@netgrid-game.de` senden und sowohl
  `status=sent` im Postfix-Journal als auch den Eingang im Ziel-Gmail-Konto
  bestätigen. Spamordner mitprüfen. Die Einrichtung wurde am 24.12.2026
  über den öffentlichen SMTP-Zugang bis zum Gmail-Posteingang nachgewiesen;
  anschließend war die Mailwarteschlange leer.

Vor der Einrichtung wurden die betroffenen Postfix-Dateien und die
PostSRSd-Voreinstellungen unter `/etc/postfix/before-contact.20261224-005200`
gesichert. Kontaktweiterleitung und öffentlicher Empfang liegen außerhalb
der Releaseverzeichnisse und benötigen kein NETGRID-Deployment.

### Kontaktmail aus Gmail versenden

Der Submission-Dienst `95.111.247.158:submission` auf Port 587 verlangt
STARTTLS mit gültigem Zertifikat für `mail.netgrid-game.de` und danach
SMTP-Authentifizierung. Vor TLS wird AUTH nicht angeboten. Ohne Anmeldung
wird kein Empfänger zugelassen. `/etc/postfix/contact-sender-logins` bindet
den SASL-Benutzer `info@netgrid-game.de` an genau diese Envelope-Absenderadresse;
`reject_authenticated_sender_login_mismatch` weist andere Absender zurück.
Der lokale Einladungsversand und der öffentliche Empfang auf Port 25
verwenden weiterhin ihre eigenen Zugriffsregeln.

Cyrus SASL prüft PLAIN/LOGIN innerhalb der TLS-Verbindung über die
Konfiguration `/etc/postfix/sasl/smtpd.conf` und die Datenbank
`/etc/postfix/sasl/sasldb2` (`root:postfix`, Modus `0640`). Ein zusätzlicher
`saslauthd`-Dienst ist dafür nicht erforderlich. Der Submission-Dienst läuft
ohne chroot und erreicht den vorhandenen OpenDKIM-Socket über seinen
absoluten Pfad. Die SASL-Makros werden an OpenDKIM übergeben, sodass der
authentifizierte Kontaktversand mit dem vorhandenen Selektor `ng202612`
signiert wird. Die SMTP-Zugangsdaten liegen auf dem VPS in
`/etc/postfix/sasl/contact-gmail.json` (`root:root`, Modus `0600`). Zusätzlich
ist auf ausdrückliche Nutzerfreigabe eine lokale Einrichtungsdatei mit
Passwort und Gmail-Anleitung angelegt. Ihre Zugriffsrechte sind auf das
Windows-Konto des Betreibers und SYSTEM begrenzt; die Vererbung ist
deaktiviert und die Rechte wurden geprüft. Diese Datei bleibt außerhalb
des Repositorys. Keine Passwörter in Repository, normale Protokolle oder
öffentliche Ausgaben übernehmen.

**Gmail-Anbindung noch offen:** Der SMTP-Zugang ist eingerichtet und geprüft.
Der Gmail-Connector kann Absenderidentitäten nur auflisten; die verfügbare
Browsersteuerung blockiert Firefox wegen fehlender URL-Policy-Unterstützung.
Die Identität ist daher im Gmail-Konto noch nicht hinzugefügt oder bestätigt.
Für die manuelle Einrichtung unter **Einstellungen → Konten und Import →
Senden als → Weitere E-Mail-Adresse hinzufügen** die folgenden Angaben nutzen:

| Einstellung                       | Wert                                                          |
| --------------------------------- | ------------------------------------------------------------- |
| Name                              | NETGRID                                                       |
| E-Mail-Adresse und Antwortadresse | `info@netgrid-game.de`                                        |
| SMTP-Server                       | `mail.netgrid-game.de`                                        |
| Port und Verbindung               | `587`, TLS/STARTTLS                                           |
| Benutzername                      | `info@netgrid-game.de`                                        |
| Passwort                          | Geschützte Zugangsdaten auf dem VPS; nicht hier dokumentieren |

Die Bestätigungsmail an `info@netgrid-game.de` erreicht das eingerichtete
Gmail-Ziel. Nach Bestätigung **Von derselben Adresse antworten, an die die
Nachricht gesendet wurde** auswählen und die Antwortadresse der neuen
Identität prüfen. Die private Gmail-Adresse bleibt Standard für neue private
Nachrichten; für neue Kontaktmails die NETGRID-Adresse im Von-Feld wählen.
Die Verifikation abschließend mit der Gmail-Absenderliste und einer
Testantwort aus Gmail prüfen.

Am 24.12.2026 wurden von außerhalb TLS-Pflicht, verweigerte Anmeldung mit
falschem Passwort, verweigerter Versand ohne Anmeldung und die Absenderbindung
geprüft. Eine authentifiziert eingereichte Testmail kam im Gmail-Posteingang
mit `spf=pass`, `dkim=pass` und `dmarc=pass` an. Beide öffentlichen Dienste
melden das neue Größenlimit; die SMTP-Größenangabe von genau 10.000.000 Bytes
wird angenommen, 10.000.001 Bytes werden mit 552 abgewiesen. Dabei wurde
keine Nachricht mit voller Grenzgröße übertragen. Die vorherigen
Postfix-Konfigurationen liegen unter
`/etc/postfix/before-gmail-submission.20261224-010447`.

### Aufbewahrung technischer Mailprotokolle auf dem VPS

Die technischen Protokolle mit Maildaten haben im laufenden Betrieb eine
Aufbewahrung von weniger als 30 Tagen. Das systemweite Journal wird auf
28 Tage begrenzt und spätestens nach einem Tag rotiert. Die Datei
`/etc/systemd/journald.conf.d/90-mail-retention.conf` enthält:

```ini
[Journal]
MaxRetentionSec=28day
MaxFileSec=1day
```

Beide Werte gehören zusammen: journald entfernt ganze archivierte Dateien;
auch die aktive Datei muss deshalb regelmäßig abgeschlossen werden. Diese
Einstellung betrifft das gesamte Systemjournal, einschließlich Postfix,
OpenDKIM und der NETGRID-Maildienste. Nach einer freigegebenen Änderung
`systemd-journald` neu starten und die wirksame Konfiguration prüfen.

`/etc/logrotate.d/netgrid-mail` übernimmt die vier folgenden Dateien.
`auth.log` ist eingeschlossen, weil frühere sudo-Kommandos Mailadressen
enthalten. Keine dieser Dateien darf zusätzlich in der bisherigen
rsyslog-Regel oder einer anderen Rotationsregel stehen.

```text
/var/log/mail.log
/var/log/mail.err
/var/log/syslog
/var/log/auth.log
{
    su root adm
    daily
    rotate 28
    maxage 28
    ifempty
    missingok
    create
    compress
    delaycompress
    sharedscripts
    postrotate
        /usr/lib/rsyslog/rsyslog-rotate
    endscript
}
```

Die verbleibende Regel `/etc/logrotate.d/rsyslog` behält ihre bisherigen
Einstellungen für `kern.log`, `user.log` und `cron.log`. Der vorhandene
Wiederöffnungshook bleibt auch in der neuen Mailregel erhalten.

Rspamd schreibt ebenfalls Mailmetadaten, unter anderem Absender und
Empfänger. `/etc/logrotate.d/rspamd` behält dafür `daily`, `rotate 4`,
Komprimierung und seinen bisherigen Wiederöffnungshook bei. Zusätzlich
gelten `maxage 28` und `ifempty`; `notifempty` ist entfernt. Die kürzere
Aufbewahrung von vier Archiven wird nicht auf 28 Archive verlängert.

`logrotate.timer` läuft täglich. `ifempty` sorgt dafür, dass die Altersprüfung
auch bei ausbleibenden neuen Mailmeldungen stattfindet. `maxage` begrenzt
das Dateialter, nicht das Alter einzelner Zeilen: Zusammen mit Tagesarchiven
und der täglichen Rotation bleibt die Aufbewahrung im normalen Betrieb
unter 30 Tagen. Beim Umstellen vorhandene mehrtägige Archive deshalb
einmalig in Tagesarchive aufteilen. Dabei müssen die Logdienste ihre alten
Dateideskriptoren geschlossen haben. Zeitstempel vollständig auswerten,
Einträge anhand der freigegebenen 28-Tage-Grenze auswählen und die erhaltenen
Zeilen einschließlich Duplikaten vor und nach der Aufteilung vergleichen.
Besitzer und Dateirechte erhalten; bei unbekannten Zeitstempeln abbrechen.
Auch die aktive `mail.err` in die Prüfung einbeziehen.

Eine Journalbereinigung benötigt eine ausdrückliche Löschfreigabe. Danach
schließt `sudo journalctl --rotate --vacuum-time=28d` aktive Journaldateien
ab und bereinigt alte Archive. Konfigurationssicherungen unter
`/var/backups/netgrid-mail-retention-*` enthalten keine Logkopien. Temporäre
Originalarchive der Aufteilung nach erfolgreichem Inhaltsvergleich entfernen,
damit keine unverwalteten Kopien die Frist umgehen.

Nach Änderungen mindestens diese Prüfungen ausführen:

```bash
sudo systemd-analyze cat-config systemd/journald.conf
sudo logrotate -d /etc/logrotate.conf
sudo journalctl --list-boots --no-pager
systemctl is-active systemd-journald rsyslog rspamd logrotate.timer
```

Zusätzlich alle fünf aktiven Logdateien und ihre komprimierten Archive
anhand der Eintragszeitstempel prüfen. `--list-boots` zeigt den ältesten
Journalbestand, aber nicht speziell den ältesten Maildiensteintrag. Für
diesen Nachweis die Journalzeitstempel und die Herkunft der Maildienste
auswerten, ohne Nachrichten oder Adressen in den Prüfbericht zu übernehmen.
Eindeutige Rotationszuordnung, unveränderte Wiederöffnungshooks und laufende
NETGRID-Dienste gehören zur Abnahme.

Die Frist gilt für technische Protokolle. Postfächer unter
`/var/lib/netgrid-inbox/Maildir` und `/var/mail`, Verarbeitungsdaten,
Versandtickets und Kontendaten haben davon unabhängige Aufbewahrungsregeln.
Der Empfängerwert im Versandledger ist ein Hash zur Vermeidung doppelter
Einladungen; ihn nicht als gewöhnliches Log löschen. Die geprüften lokalen
SQLite-Sicherungen enthalten keine Kopien der genannten Logdateien, wohl
aber bei neueren Ständen Konten-E-Mail-Adressen. Auch der externe
Spielerdatenexport sichert diese Adressen. Externe VPS-Snapshots müssen
gesondert beim Betreiber geprüft werden; ihre Abwesenheit lässt sich aus
dem Gastbetriebssystem nicht belegen.

### Spielerdaten sichern und zurückspielen

Die Windows-Aufgabe **NETGRID - Spielerdaten in privates OneDrive** läuft um
20 Uhr und zwei Minuten nach der Benutzeranmeldung. Sie benötigt das
angemeldete Windows-Konto mit SSH-Agent, eine Verbindung zum VPS und den
privaten OneDrive-Client. Der Browser und der Spieltunnel müssen nicht
laufen. Nach einem Fehler versucht die Aufgabe es bis zu fünfmal im
Abstand von 20 Minuten erneut. Beim ersten erfolgreichen Lauf eines Tages
entsteht eine Datei. Weitere Läufe prüfen die jüngste Sicherung des Tages.
Mit `Spielersicherung.ps1 -Jetzt` entsteht eine zusätzliche Sicherung mit
Uhrzeit im Dateinamen. Es gibt keine automatische Löschung. Eine versäumte Sicherung kann nur
den Stand zum nächsten erfolgreichen Abruf enthalten.

- Ziel ist `%OneDriveConsumer%\Backups\NETGRID\VPS-Spieler\Spieler-JJJJ-MM-TT.ngbak`.
- Die Windows-Dateien liegen unter `%LOCALAPPDATA%\NETGRID\VPS`.
  `Spielersicherung.ps1` ruft `spielerbackup.py` mit Python 3.11 und
  `cryptography` auf. `Spielersicherung.status` und die Aufgabenplanung
  zeigen das letzte lokale Ergebnis. Den OneDrive-Synchronisierungsstatus
  getrennt prüfen.
- Der Export liest das SQLite-Schema 13 in einer Transaktion und baut im
  Arbeitsspeicher eine neue Datenbank aus sechs Tabellen auf. Bisherige
  Archive aus fünf Tabellen bleiben ohne E-Mail-Zuordnung lesbar.
  Die aktuelle Sicherung enthält bestehende Passwortkonten samt Rollen,
  Passwortprüfwerten, bestätigten E-Mail-Adressen, persönlichen
  Decks, Start- und Oberflächeneinstellungen. Ausstehende Einladungen,
  gelöschte Datensätze, Sitzungen, Reset-Codes, Gastdecks, Spielergebnisse,
  Partien, Replays und Debugdaten sind ausgeschlossen.
- Die Dateien verwenden AES-256-GCM. Der zufällige Schlüssel liegt lokal in
  `Spielerbackup.dpapi`, geschützt für das Windows-Benutzerkonto. Für einen
  neuen PC den separat im Passwortmanager gesicherten Schlüssel verwenden.
  Weder der Schlüssel noch eine entschlüsselte Datenbank gehören in OneDrive.

Das Werkzeug [spielerbackup.py](../../scripts/linux/player-backup/spielerbackup.py)
liest den Wiederherstellungsschlüssel bei `verify` und `restore` verdeckt
vom Terminal. Zum Prüfen genügt die Sicherungsdatei. `verify` prüft auch
die referenzielle Integrität und vergleicht eine Rücksicherung im Speicher
mit allen gesicherten Zeilen.

```powershell
python -I -B .\spielerbackup.py verify "D:\Sicherung\Spieler-JJJJ-MM-TT.ngbak"
python -I -B .\spielerbackup.py restore "D:\Sicherung\Spieler-JJJJ-MM-TT.ngbak" --target "D:\Offline\netgrid.sqlite"
```

Eine echte Rücksicherung ausschließlich offline in eine frisch durch den
passenden NETGRID-Build initialisierte leere Datenbank vornehmen. Das
Werkzeug verweigert ein belegtes Ziel. Vor Inbetriebnahme Kontoanmeldung,
Decks und Einstellungen prüfen. Eine neue Anmeldung ist erforderlich.
Der Spielerdatenexport ersetzt keine Systemsicherung des VPS.

## Debian-Paket für eine Neuinstallation

Das Paket ist für amd64 auf Debian 12/13 und Ubuntu 22.04/24.04 mit
systemd vorgesehen (glibc mindestens 2.35, libstdc++ aus GCC 12). Eine
bestehende manuelle NETGRID-Installation wird nicht übernommen. Windows
und der bisherige manuelle Linux-Updatepfad bleiben unverändert.

### Aus einem geprüften Release bauen

Das normale Linux-Archiv zuerst bauen und mit dem oben beschriebenen
Release-Smoke prüfen. Die SHA-256-Prüfsumme muss aus diesem geprüften
Build stammen. Danach das offizielle `node-v24.*-linux-x64.tar.xz` und
die zugehörigen Node.js-Prüfsummen beschaffen. Den Eintrag gegen das vom
Projekt signierte `SHASUMS256.txt` und vertrauenswürdig bezogene
Node.js-Release-Schlüssel prüfen. Das Paket enthält aus der Node-
Distribution nur das Programm und seine Lizenz, nicht npm oder
Corepack. Bei Sicherheitsupdates mit einem geprüften Node-24-Patchstand
neu bauen.

```bash
python3 scripts/linux/build-deb.py \
  --release ./netgrid-linux-x64-12468-0105d48ad.tar.gz \
  --release-sha256 '<geprüfter SHA-256 des Release-Archivs>' \
  --node ./node-v24.24.0-linux-x64.tar.xz \
  --node-sha256 '<geprüfter SHA-256 aus den Node.js-Prüfsummen>' \
  --output ./deb-output
```

Für den Bau unter Linux-amd64 werden Python ab 3.11 mit
`tarfile.data_filter`, `readelf` (binutils) und `dpkg-deb` benötigt.
Das Werkzeug prüft beide Archive, Dateigrenzen,
Buildvertrag, ELF-Architektur und Laufzeitbibliotheken. Es verwendet den
Quellzeitpunkt aus `build.json`, feste Paketbesitzer und feste
Kompression. Identische Eingaben und dieselbe dpkg/xz-Version ergeben
dasselbe Paket. Die Debian-Paketversion bindet Linux-Build, Commit,
Node-Version und Debian-Revision. Die Revision `-1` unterscheidet das
dreisprachige Paket vom ersten deutschsprachigen Paket bei gleichem
Spielstand. Herkunft, Prüfsummen und Lizenzen liegen unter
`/usr/share/doc/netgrid-server/`.

### Installieren und einrichten

- Der öffentliche DNS-Name muss auf den Server zeigen (A/AAAA mit
  passender IP; TCP 80/443 freigeben). Das Paket ändert weder DNS noch
  Firewall.
- nginx mit HTTP-`auth_request` muss laufen und
  `/etc/nginx/conf.d/*.conf` einbinden. Der Name darf noch nicht von
  einem anderen Virtualhost beansprucht sein. Das Paket startet nginx
  nicht automatisch.
- Für den Namen ein gültiges Zertifikat samt Schlüssel in
  `/etc/letsencrypt/live/<Domain>/` bereitstellen, etwa über das eigene
  ACME-Verfahren oder Certbot DNS-01. Der Assistent bestellt kein
  Zertifikat. Falls für die Erneuerung ein Webroot genutzt wird:
  `/var/www/netgrid-package-acme` anlegen und für den bestehenden
  ACME-Client und nginx-Erneuerungs-Hook einrichten.

```bash
sudo apt install ./netgrid-server_<Version>_amd64.deb
sudo netgrid setup
```

Das Paket installiert zwei noch inaktive Dienste. Der Assistent fragt
HTTPS-Domain, getrennte Loopback-Ports (Vorgabe 19124/19125), und beim
leeren Kontenbestand Anmeldenamen, Anzeigenamen und zweimal verdeckt
das Passwort ab. Bei gestopptem Spielserver und fehlender `mail.env` fragt
er außerdem den Mailserver mit Port, Absender und optionaler Anmeldung ab.
Eine leere Antwort verzichtet auf E-Mails. Die Angaben stehen root-privat in
`/etc/netgrid-server/mail.env` und setzen `NETGRID_ACCOUNT_EMAIL=optional`.
Der Assistent prüft nur ihre Form, nicht die Zustellung. Vorhandene Angaben
bleiben unverändert. Nach einer Bearbeitung den Spielserver neu starten.
Das Kontopasswort geht nur über eine lokale Pipe in das
vorhandene `account-auth bootstrap`; es steht nicht in Argumenten,
Dateien, Prozessumgebung, Protokollen oder Ausgaben. Die vorhandenen
Kontoregeln behalten Vorrang. Ein Abbruch vor dem Bootstrap legt kein
Konto an. Bei einer Wiederholung bleiben gespeicherte Einstellungen,
Salt und Konten erhalten. Ein unvollständig angelegtes Konto ohne
Passwortnachweis oder eine fehlende bereits eingerichtete Datenbank
führt zu einem sicheren Stopp; zuerst die Datensicherung prüfen.

Der Assistent prüft nginx und legt höchstens
`/etc/nginx/conf.d/netgrid-package.conf` an. Fremde Virtualhosts
werden nicht überschrieben. Die Vorlage übernimmt den vorhandenen
Private-Access-Vertrag: öffentliche Anmeldung, Sitzungsprüfung vor
Spiel und WebSocket, zusätzliche Admin-Prüfung bei Wartung und Health;
Debug- und Gastbibliothek-Pfade bleiben gesperrt. Der Assistent prüft
beide Loopback-Dienste und anschließend die lokale HTTPS-Anmeldung mit
SNI und normaler Zertifikatsprüfung. Externe Erreichbarkeit anschließend
vom Spielernetz aus testen. Wartung: **Profil → Administration →
Backend öffnen**. Einladungen legt der Administrator wie gewohnt an.

### Daten und Paketwechsel

| Pfad                                     | Inhalt                                             |
| ---------------------------------------- | -------------------------------------------------- |
| `/usr/lib/netgrid-server/`               | Programm, eingebettetes Node und Assistent         |
| `/etc/netgrid-server/`                   | Root-private Konfiguration und unveränderter Salt  |
| `/var/lib/netgrid-server/`               | SQLite und Bildbestände; Dienstkonto `netgrid-deb` |
| `/etc/nginx/conf.d/netgrid-package.conf` | Anwendungsspezifischer Virtualhost                 |

Die Einheitennamen sind `netgrid-package-server.service` und
`netgrid-package-web.service`. Der Paketserver hält eine exklusive
Sperre in seiner Datenwurzel. Keine manuelle zweite Instanz mit
dieser Datenbank starten. Das Paket nutzt nicht den Versionslink und
nicht den automatischen Updater der manuellen Installation.
Ein apt-Upgrade bei laufenden Paketdiensten wird zurückgewiesen. Vor
einem Wechsel Daten sichern, Partien geordnet beenden, beide Dienste
bewusst stoppen und nach dem Paketwechsel `sudo netgrid setup` für
Prüfung und Neustart ausführen. Nach einem unterbrochenen Paketwechsel
bleibt der Start bis zu erfolgreichem `sudo dpkg --configure -a`
gesperrt.

Konten, Salt, Konfiguration, Spiele und Bilder werden bei Entfernen und
Purge nicht gelöscht. Beim dauerhaften Abschalten den eigenen
nginx-Virtualhost nach Sicherung manuell deaktivieren. Die
Paket-Entfernung lädt den gemeinsamen Proxy nicht eigenmächtig neu.

### Isoliert und unprivilegiert prüfen

Beide Prüfungen unter Linux mit Node 24 ausführen. Die Dateitests nutzen
POSIX-Rechte und synchronisieren Verzeichnisse. Die Paketdateien in
`scripts/linux/deb/` benötigen auch bei einem Windows-Checkout LF.

```bash
node --test scripts/linux/deb/setup.test.mjs
node scripts/linux/deb/smoke.mjs ./deb-output/netgrid-server_<Version>_amd64.deb /pfad/zum/isolierten/nginx
```

Der Smoke entpackt das wirkliche `.deb` und verwendet das darin enthaltene
Node. Vor Kontoanlage und Dienststart bereitet er die gebundene Bildauswahl
mit `runtime.mjs prepare-images` in einem neuen temporären Speicher vor.
Dafür benötigt er anonymen Zugriff auf das Spielbildarchiv und Platz für
Archiv, Speicher, Verbraucherauswahl und geprüfte Laufzeitkopie. Der
Webtest vergleicht eine deutsche Vollkarte per HTTP mit dem gebundenen
SHA-256 und der Bytezahl. Er startet eigene Prozesse mit Testdaten auf
freien Loopback-Ports. Mit separatem nginx prüft er zusätzlich TLS,
Zugriffsschutz und WebSocket; sonst meldet er die fehlende Proxyprüfung.
Er installiert keine Hostpakete, verändert keine Hostdienste und
verwendet keinen echten Zertifikatsschlüssel. `apt install`,
unveränderte systemd-Units, Dienst-UID, Start nach Reboot und
Paketverwaltung zusätzlich in einer isolierten VM mit systemd prüfen,
je einmal für die unterstützten Zielsysteme.

### Sprache im Debian-Paket prüfen

`sudo netgrid setup` bietet die drei Sprachen bei jedem Aufruf an.
Enter übernimmt die erkannte Terminalsprache (`LC_ALL`, `LC_MESSAGES`,
`LANG`; zusätzlich die Liste `LANGUAGE` für übersetzbare Meldungen).
`C`, `POSIX` und unbekannte Sprachen starten mit Deutsch; die Auswahl ist
in allen Fällen dreisprachig sichtbar. Die Wahl ist nur für diesen Aufruf
gültig und verändert weder Konten noch Salt, vorhandene Konfiguration oder
bereits gesetzte Browserpräferenzen. Systemmeldungen von Linux-Werkzeugen
werden weiterhin von deren eigener Locale gesteuert.

Der Debian-Pakettest mit Test-nginx prüft den sprachneutralen Seitenmarker
`data-netgrid-page="account-access"` und vergleicht beide HTML-Antworten,
JavaScript und CSS mit den Anmeldedateien aus dem Linux-Archiv. Die
Zertifikats-, Weiterleitungs- und Zugriffskontrollen bleiben unverändert.
Die Übersetzungen der Anmeldeseite liegen im bereits erlaubten
`access.js`; der Terminalkatalog liegt zusammen mit `setup.mjs` im Paket.
Vorinstallation und Paketwechsel benötigen keine bereits installierten
NETGRID-Dateien: Der Paketbau bettet ihren gemeinsamen Katalog ein.

Gezielte Prüfungen (Firefox und Chromium stumm, ohne Parameter die installierte
Playwright-Version nutzen):

```bash
node --test scripts/linux/deb/setup.test.mjs
python3 scripts/linux/deb/package-locale.test.py
node --test scripts/linux/private-access/access.browser.test.mjs
# Für ein vorhandenes lokales Chromium optional NETGRID_ACCESS_CHROMIUM setzen.
```

Der Browsertest lädt die echte Zugangsseite mit der Produktions-CSP und
verwendet synthetische Kontoantworten. Eine frische Paketinstallation je
Sprache ergänzt ihn um systemd, nginx/TLS, echte Kontoflüsse und den
Spielstart. Keine Produktionskonten für diese Prüfungen verwenden.

## GitHub-Pakete in Administration → Serverupdate

Stabil ist voreingestellt und berücksichtigt veröffentlichte reguläre Releases
mit gültigem Manifest. Beta berücksichtigt zusätzlich veröffentlichte Beta-Releases.
Entwicklung liest erfolgreiche manuelle Läufe von `ci.yml` auf dem geschützten
Hauptzweig. Vorhandene signierte Push-Läufe bleiben auswählbar.
Die signierten CI-Artefakte sind 14 Tage verfügbar. Alle drei Kanäle
sind an `LevelX2/NETGRID`, Commit, Build, Plattform und Paket gebunden.
Die serverseitige Prüfung läuft für ausgewählte Kanäle spätestens alle sechs
Stunden oder mit **Jetzt prüfen**. Ein Abruffehler ist kein aktueller Stand.

**Nur vorbereiten** lädt das gewählte Paket sofort und prüft es. Nach der
Bestätigung erscheint die Zeitwahl für die vorbereitete Version. Erst
**Prüfen und planen** beauftragt den Wechsel. Bei einem bestätigten Termin
öffnet **Termin ändern** die Zeitwahl erneut. Der Standardvorlauf unter
**Voreinstellung: Standardvorlauf** ändert den bestätigten Termin nicht.
Alternativ verbindet **Herunterladen und planen** beide Schritte. Der
gewählte Termin bezeichnet den Beginn des Wechsels. Eine relative Wartezeit
beginnt nach erfolgreicher Vorprüfung. Ein fester Termin muss dann noch in
der Zukunft liegen. Die Versionsanzeige nennt die Buildnummer nur einmal.

### Bereitstellung fehlgeschlagen, aber Zielbuild vorbereitet

Bei `update_prepare_timeout` oder einer früheren Meldung
`update_prepare_rejected` zuerst den Planerstatus prüfen. Die
[Statusabfrage des Spielservers](../../apps/server/src/web-update.ts) wartet
acht Sekunden. Während der Updater neue [Spielbilder kopiert und prüft](../../scripts/linux/update-game-assets.mjs),
kann er länger beschäftigt sein. Ältere Spielserver melden dann bereits
nach einer einzelnen Zeitüberschreitung einen Fehler. Die aktuelle
[Statusabfrage](../../apps/server/src/web-update-preparation.ts) erkennt
auch nachträglich, wenn der Updater genau dieses Paket bestätigt.

```bash
sudo -u netgrid curl -fsS --unix-socket /run/netgrid-updater/control.sock \
  -d '{"action":"status"}' http://localhost/
sudo cat /var/lib/netgrid-updater/incoming/download-status.json
readlink -f /opt/netgrid/current /opt/netgrid/candidate
```

Bei `preparing` den Abschluss abwarten. Bei `prepared` ohne Fehler und ohne
Termin müssen `target` und `candidate` zum gewünschten Build gehören.
Commit und SHA-256 aus `targetPin` mit der `packageId` des fehlgeschlagenen
Downloads vergleichen. Nur bei Übereinstimmung gilt die Fehlermeldung
für die inzwischen abgeschlossene Vorbereitung. Dann unter **Vorbereitetes
Paket und Updatezeitpunkt** das Ziel kontrollieren und bei gewünschtem
Wechsel **Prüfen und planen** verwenden. Ein erneuter Download ist unnötig.
Bei abweichendem Ziel oder fehlgeschlagener Vorbereitung zuerst den
Planerverlauf und den Fehler des betroffenen Builds prüfen.

### Prüfungen und Updatepakete manuell starten

Ein Push nach `main` überträgt den Code und startet keinen CI- oder Paketlauf.
In GitHub unter **Actions → NETGRID CI → Run workflow** den Branch **main**
wählen. Das Feld `package_mode` steuert den Umfang. Auf der Kommandozeile
etwa `gh workflow run ci.yml --ref main -f package_mode=linux` verwenden.

| Auswahl | Ergebnis auf geschütztem `main` |
| --- | --- |
| `checks` | Alle Prüfungen, kein Updatepaket |
| `linux` (Standard) | Signiertes Entwicklungsmanifest mit genau einem Linux-Archiv |
| `full` | Signiertes Entwicklungsmanifest mit Linux-Archiv, Windows-Setup und MSI sowie separate Launcher-Metadaten |

Der Lauf bindet Checkout, Prüfungen, Pakete und Signatur an seinen Startcommit.
Spätere Pushes verändern oder unterbrechen diesen Lauf nicht. Der Linux-Bau
einschließlich Startprüfung läuft parallel zur Testmatrix und den statischen
Prüfungen. Das vorläufige Archiv allein erlaubt kein Update. Erst nach Erfolg
aller Prüfgruppen, des Regressionsvergleichs und des Linux-Baus folgt bei
`full` der Windows-Bau. Die Signierung verlangt den Erfolg aller gewählten
Paketbauten. Ein fehlgeschlagener oder abgebrochener Lauf liefert kein
auswählbares Update.

Server mit dem bisherigen Prüfer erwarten immer drei Pakete. Für die
erstmalige Umstellung über die Serververwaltung einmal einen erfolgreichen
`full`-Stand mit dem neuen Prüfer installieren. Danach genügt `linux` für
den Kanal **Entwicklung**. Beta und Stable erfordern weiterhin einen
vollständigen Paketsatz desselben Laufs. Ein späterer Windows-Bau aus
einem anderen Lauf kann ein Linux-Paket nicht zum Releasekandidaten ergänzen.

Nächtliche Prüfungen laufen weiterhin um 01:37 UTC. Sie erstellen keine
signierten Updatepakete. Pull Requests nach `main` behalten ihre automatischen
Prüfungen. Ein manueller Lauf auf einem anderen Branch prüft den Branch und
erstellt keine signierten Updatepakete.

Nach erfolgreichem Lauf im Serverbackend den Kanal **Entwicklung** neu prüfen.
Veröffentlichte Beta- oder stabile Releases verwenden weiterhin den separat
freizugebenden Release-Entwurf mit genau diesem geprüften Commit und Paket.
Ändert sich das Linux-Paketprotokoll, vor der Veröffentlichung die
[Freigaberegel für künftige Protokollwechsel](#freigaberegel-für-künftige-protokollwechsel)
anwenden.

Bei einem erstmals installierten Serverstand, der nur Push-Läufe abfragt,
ist der neue Entwicklungskatalog noch nicht vorhanden. Den ersten manuellen
Build dann über ein ausdrücklich veröffentlichtes Beta-Release oder den
manuellen Betreiberpfad installieren. Danach findet der Server auch manuelle
Entwicklungsbuilds. Ein reiner GitHub-Push aktualisiert den VPS nicht.

### Einmalig vom Betreiber

1. In GitHub Hauptzweig und Release-Tags schützen. Die Umgebung
   `netgrid-release` mit erforderlichen Reviewern, Verbot der Eigenfreigabe
   und ausschließlich dem vorgesehenen Branch einrichten. Updates benötigen
   den genehmigten Signierschlüssel als GitHub-Secret
   `NETGRID_UPDATE_SIGNING_KEY_PEM` und den passenden öffentlichen Schlüssel
   als Variable `NETGRID_UPDATE_PUBLIC_KEY_PEM`. Die
   Einrichtung und eine Schlüsselrotation sind ausdrücklich Betreiberaufgaben.
   Der Workflow für Releases erstellt nur einen Entwurf. Nach eigenem Review
   veröffentlicht der Betreiber den Entwurf. Der Tag `v1.0.<Build>` muss für
   Stabil und Beta bereits auf den gewählten Commit zeigen. Für Beta setzt
   der Workflow die Vorabversionsmarkierung. Entwürfe erscheinen in keinem Kanal.
2. Den unabhängig bestätigten **öffentlichen** Ed25519-Vertrauensanker
   in `/etc/netgrid/update-public-key.pem` root-geschützt, für updater und
   NETGRID lesbar, hinterlegen. Keine privaten Signierschlüssel auf dem VPS.
   Optional der Serverumgebung `NETGRID_UPDATE_GITHUB_TOKEN` mit ausschließlich
   lesenden Repository-Rechten geben: Contents read für Releases und Actions
   read für Entwicklungsartefakte. Keine Schreibrechte. Den Token nicht in
   Webeinstellungen oder Logs ablegen. Ein Zugriff ohne Token ist nur nutzbar,
   soweit GitHub die betreffenden Daten öffentlich bereitstellt.
   Die bestehende Freigabe der API-Netze für den Ticketversand allein belegt
   keine Erreichbarkeit der Paketdateien. Vor der Aktivierung aus der
   Dienstumgebung von `netgrid-server.service` je benötigtem Kanal einen
   Abruf bis zum endgültigen Downloadziel prüfen. Die Zielprüfung in
   `apps/server/src/web-update-github.ts` begrenzt Weiterleitungen unter
   anderem auf Release-Assets und den Artefaktspeicher. Wenn systemd oder
   nftables diese Verbindungen sperren, die Freigabe für die benötigten
   Ziele auf TCP 443 gesondert abstimmen. Die Netzsperre bleibt bestehen.
3. Den ersten VPS-Wechsel [manuell durchführen](#manueller-versionswechsel).
   Alle Updater-Module einschließlich `updater/update-access.mjs` und
   `updater/update-archive.py` in
   `/opt/netgrid/updater` und `release/update-trust.mjs` im root-geschützten
   Geschwisterordner `/opt/netgrid/release` installieren. `/usr/bin/python3`
   mit Standardbibliothek und Linux-procfs sind für automatisches Staging
   erforderlich. Der Spielserver benötigt weder sudo noch Schreibrechte an
   current, candidate oder dem Trust-Anchor. Der Betreiber legt die
   Download-Ablage `/var/lib/netgrid-updater/incoming` mit Eigentümer des
   NETGRID-Dienstkontos und Modus 0700 an; der privilegierte lokale Dienst
   überprüft Paket und Besitz nochmals separat. Begrenztes GitHub-CDN,
   freier Platz für Download, Prüfung und Entpacken sowie der bestehende
   lokale Unix-Socket müssen verfügbar sein. Keine manuelle Umgehung durch
   eine frei vorgegebene Download-URL.
4. Mit Passwort-Adminsitzung das genaue Paket wählen. **Nur vorbereiten**
   installiert nichts. **Herunterladen und planen** prüft dasselbe Paket,
   danach beginnt ein relativer Vorlauf; ein verstrichener fester Termin
   verfällt. Im Spiel bleibt der vorhandene öffentliche Countdown maßgeblich.
   Unvereinbare Partien werden nicht automatisch abgebrochen. Bei gesperrtem
   oder manuellem Wiederanlauf die hier beschriebenen Prüf- und
   Rückkehrschritte verwenden, nicht blind aus einer Sicherung zurückspielen.

Pakettyp: Linux x64 mit glibc und Node 24. Das signierte Manifest verwendet
Protokoll 1, das Linux-Zielpaket in `build.json` Protokoll 3. Windows-Installer
sind keine Linux-Kandidaten. Prüfgrenzen bestehen auch auf der Staging-Seite:
4 GiB komprimiert, 12 GiB Entpackdaten, 2 GiB pro Datei, 200 000 Einträge.
Der Dienst begrenzt das Entpacken einschließlich Prüfsummenkopie auf vier
Minuten. Der manuelle Betreiberpfad bleibt unabhängig benutzbar.

Der Spielserver fragt den Fortschritt der bestätigten Vorbereitung
sekündlich ab. Für das Entpacken, den Bildbezug und die abschließende
Prüfung sind zusammen höchstens 129 Minuten vorgesehen. Nach sechs
Zeitüberschreitungen in Folge endet die Abfrage mit `update_prepare_timeout`.
Die Vorbereitung kann im Updater weiterlaufen. Sobald der Planer genau
das angeforderte Paket als vorbereitet bestätigt, zeigt die Administration
es als bereit an. Der Spielserver wiederholt weder die Vorbereitung noch
einen Terminauftrag. Nach einem Abbruch den Termin separat prüfen.

Der Abruf nutzt die offiziellen GitHub-REST-Schnittstellen für
[Releases](https://docs.github.com/en/rest/releases/releases),
[Workflow-Läufe](https://docs.github.com/en/rest/actions/workflow-runs)
und [Actions-Artefakte](https://docs.github.com/en/rest/actions/artifacts).
Nur die fest gebundenen GitHub-Endpunkte und Paket-CDNs werden akzeptiert;
ein API-Token wird nicht an den Download-Host weitergereicht. Ein
unterbrochener Download wird nach Neustart sichtbar, aber nicht eigenmächtig
erneut heruntergeladen oder terminiert. Ein bereits privilegiert übernommener
Auftrag folgt dessen eigenem Wiederanlaufvertrag.

Für Actions-Archive fordert der Server die Weiterleitung beim GitHub-API-Endpunkt
mit `Accept: application/vnd.github+json` an. Nur direkte Release-Assets
verwenden `Accept: application/octet-stream`. Den Abruf mit der Serverimplementierung
unter den Netzregeln der laufenden Unit prüfen. Ein erfolgreicher Download über
`gh` allein deckt weder die HTTP-Header noch den Weg zum Dateispeicher ab.

Auf einem VPS mit gesperrtem Internetzugriff kann der Betreiber die
Weiterleitung unter `scripts/linux/update-cdn/` separat installieren.
`NETGRID_UPDATE_CDN_PROXY=enabled` setzt bei aktiven Webupdates für den
Spielserver die HTTPS-Weiterleitung auf `127.0.0.1:19289`. GitHub-API und
Loopback bleiben direkt erreichbar. Die Weiterleitung benötigt keinen
GitHub-Schlüssel. Sie prüft Zielname und Port und transportiert den
verschlüsselten Datenstrom. Der Server prüft weiterhin TLS und Signatur.
Die Liste der Ziele mit `web-update-github.ts` synchron halten.
Die Python-Datei gehört root-geschützt nach `/opt/netgrid/updater/`,
die nft-Datei nach `/etc/netgrid/` und die Unit nach `/etc/systemd/system/`.
Die Unit über `systemctl enable --now netgrid-update-cdn.service` an den
Server binden. Bei jedem Serverstart die cgroup-Regel neu laden lassen.
Zugriff aus fremden Diensten und Verbindungen zu anderen Zielen oder
Ports müssen scheitern. Die GitHub-Zugangsdaten ausschließlich in einer
root-lesbaren EnvironmentFile der Spielserver-Unit hinterlegen.
