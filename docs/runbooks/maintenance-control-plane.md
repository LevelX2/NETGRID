# Maintenance-Control-Plane betreiben

Stand: 2026-12-16  
Status: verbindlicher ARC-001-Betriebspfad

## Zweck

Dieses Runbook beschreibt Bootstrap, Anmeldung, Passwortänderung, Reset und HTTPS-Bereitstellung der NETGRID-Maintenance-Control-Plane. Match-, Join- und Reconnect-Tokens erteilen keine Adminrechte.

Für den [Linux-Spielserver](linux-release-output.md#anmeldung-und-einladungen)
mit gemeinsamer HTTPS-Origin gilt die passwortgeschützte NETGRID-Adminsitzung.
Anmeldung und Abmeldung gehören zum Spielerkonto. Ein separates
Wartungspasswort ist dort deaktiviert. Der Bereich Spielerzugänge zeigt
Konten und Einladungen. Lokale Profilwechsel, Kartenbildverwaltung und
private Replay-Nachweise sind an die lokale Umgebung gebunden.

Lokal kann eine passwortgeschützte Admin-Sitzung am zulässigen
Wartungszugang ebenfalls verwendet werden. Die Auswahl eines einfachen
Profils genügt nicht. Die folgenden Schritte für ein separates Passwort
betreffen den eigenständigen Wartungszugang einschließlich Installationen
mit eigener Admin-Origin.

## Sichere Defaults

- `scripts/start-netgrid.ps1` startet den normalen lokalen Spielbetrieb unverändert.
- In den Produktprofilen `local` und `private_lan` ist Maintenance standardmäßig aktiviert, aber unverschlüsselt ausschließlich über Loopback (`http://127.0.0.1:3100/maintenance`) erreichbar.
- Eine private LAN-Adresse allein gewährt keinen Zugriff.
- „Backend öffnen“ im Profil und im Warteraum führt zu `/maintenance/status`.
  Bei HTTP verwendet der Link `127.0.0.1` mit dem Webport der Partie. Das
  funktioniert auf dem Rechner, auf dem NETGRID läuft. Bei HTTPS bleibt
  der Link auf der Spieladresse und nutzt dort die bestehende Admin-Sitzung.
- Im Profil `private_internet` ist Maintenance standardmäßig deaktiviert.
- Remote-/Tablet-Zugriff verlangt eine explizite HTTPS-Origin und einen exakt benannten Reverse Proxy.
- Das Adminpasswort und die Adminsitzung gehören nie in URL, Bookmark, `localStorage` oder `sessionStorage`.

## Erstes Passwort setzen

Im Projektordner:

```powershell
powershell -ExecutionPolicy Bypass -File scripts/set-maintenance-password.ps1
```

Das Script fragt das Passwort verdeckt zweimal ab. Es übergibt es nur über Standardeingabe an die lokale CLI. Ein Passwort als Kommandozeilenargument ist nicht vorgesehen.

Im normalen Entwicklungsbetrieb liegt der Credentialstore kanonisch unter
`data/runtime/maintenance/auth.json` relativ zur Projektwurzel. Der Pfad ist
unabhängig davon, ob Server oder CLI aus der Projektwurzel oder aus
`apps/server` gestartet werden. Ein abweichender Altpfad wird nicht als
Fallback gelesen.

Das separate Wartungspasswort und die Spielerkonten verwenden dieselbe
scrypt-Ableitung mit `N = 131072`, `r = 8`, `p = 1` und 32 zufälligen Bytes
als Salt. Der Server speichert ein bisher mit `N = 65536` abgeleitetes
Wartungspasswort bei der nächsten erfolgreichen Anmeldung mit neuem Salt
und den aktuellen Parametern. Das Passwort selbst und die Gültigkeit
bestehender Sitzungen bleiben dabei erhalten. Der Server braucht dafür
Schreibzugriff auf das Verzeichnis der Passwortdatei.

Danach NETGRID normal starten:

```powershell
powershell -ExecutionPolicy Bypass -File scripts/start-netgrid.ps1
```

Anmeldung lokal: `http://127.0.0.1:3100/maintenance`.

## Bereichsauswahl und Statusabruf

`/maintenance` prüft zunächst die Maintenance-Sitzung, die verfügbaren
Serverfunktionen und die kompakte Buildkennung über `/health`. Fachliche
Wartungsdaten werden erst beim Öffnen des jeweiligen Bereichs abgerufen.

Die Bereiche sind einzeln erreichbar: Status, Serverauslastung,
Serversteuerung, Servermeldung, Rechtliches (Impressum und Datenschutz),
Spielerkonten, Einladungen und Updates.
Kartenbilder bleiben ein rein lokaler Bereich. Die Navigation zeigt nur die
für das gewählte Profil und die bestätigte Sitzung verfügbaren Bereiche.
Die Server-Endpunkte behalten ihre eigenen Zugriffs- und CSRF-Prüfungen.

Alle Routen verwenden dasselbe Next-Layout mit Navigation, Sprachauswahl und
Sicherheitskontrollen. Tabwechsel laden das Dokument neu, damit der Browser
beim Wechsel, Neuladen und Zurückgehen vor ungespeicherten Eingaben warnen
kann. Die Sitzung wird dabei erneut geprüft; Browser-Formularentwürfe und
Geheimnisse werden nicht gespeichert. Laufende serverseitige Aktionen werden
nicht abgebrochen, ihr aktueller Zustand erscheint beim erneuten Öffnen des
Bereichs. HTTP 401, Abmeldung und Passwortänderung entfernen geschützte Inhalte
weiterhin unmittelbar.
Während der anfänglichen Sessionprüfung erscheint nur ein neutraler
Prüfstatus, kein Anmeldeformular.

Die leere Auswahl liegt unter `/maintenance`, die Statusansicht unter
`/maintenance/status`. Der Statusreiter bleibt auch in der vertieften
KI-Trace-Ansicht aktiv. Die Farben aller Bereiche und Passwortfenster
verwenden dieselben CSS-Tokens wie die Spieleroberfläche und übernehmen
deren Browserpräferenz `netgrid-color-scheme` (`black`/`white`).

Die Backend-Masken nutzen einen gemeinsamen, bis 1600 Pixel breiten
Inhaltsbereich. Spielerkonten zeigen die wichtigsten Werte in sechs
Spalten; Kontodetails und Aktionen werden pro Konto aufgeklappt. Auf
schmalen Ansichten werden Tabellenzeilen als beschriftete Karten angeordnet.
Suche und Darstellung dürfen ungespeicherte Kontonotizen nicht verwerfen.

Serversteuerung und Servermeldung trennen bestätigte Serverwerte vom
Formularentwurf. Die Auslastungsansicht unterscheidet belegte, verbundene,
reservierte und angebotene Plätze sowie wartende Konten. Fehlende oder
veraltete Messwerte werden ausdrücklich gekennzeichnet.

Serverupdates gliedern sich in installierten Stand, Paketauswahl,
Vorbereitung, bestätigten Installationstermin und Verlauf. Der Fortschritt
beginnt bereits während der laufenden Anfrage und nennt beim Download in
allen Kanälen Prozent und Datenmenge. Ein vorbereitetes Paket ist
noch nicht terminiert; eine Terminänderung öffnet zunächst den Editor und
wird erst nach der Serverbestätigung als neuer Termin angezeigt.
Standardvorlauf und technische Paketdetails bleiben separat aufklappbar.

Die Paketliste zeigt das Prüfergebnis des gewählten Kanals. Fehlt ein
verifiziertes Paket, bleibt die Vorbereitung gesperrt. Beim erneuten Prüfen
verschwindet die alte Meldung. Die Kanalwahl bleibt beim Planen und während
des Serverwechsels auf derselben Seite erhalten. Ab der Prüfung der
Spielstände bis zum Abschluss des Wechsels zeigt die Seite den Fortschritt
des Auftrags und lädt keine neue Paketliste. Ein bestätigter Termin kann
weiterhin geändert werden. Fehler des Wechsels bleiben im Verlauf sichtbar.

Alle Maintenance-Passwortfelder bieten ein Augensymbol zum einzelnen Ein-
und Ausblenden: Anmeldung, Bestätigung, aktuelles und neues Maintenance-
Passwort sowie die Spielerpasswörter beim Moduswechsel und Zurücksetzen.
Das Umschalten verändert weder den Eingabewert noch löst es das Formular aus.

Die Buildleiste zeigt Frontend und Backend getrennt mit Produktversion,
Buildnummer, Commit und lokalen Änderungen; beim Backend zusätzlich die
Prozessstartzeit. Der Health-Abruf wird beim Einstieg und bei erneutem
Fensterfokus aktualisiert. Fehlende oder ungültige Metadaten erscheinen
ausdrücklich als nicht verfügbar. Der Backendstand ist der beim Prozessstart
erfasste Quellstand, nicht das Ergebnis einer späteren Git-Abfrage.

„Status“ lädt Matchliste, KI-Trace-Matchliste, Cleanup-Policy und
Backend-/Datenbankstatus. „Aktualisieren“ gehört zu diesem Bereich;
Matchfilter laden ausschließlich die Matchliste erneut. Einzelne
KI-Trace-Inhalte werden erst bei Auswahl eines Matches geladen.
Die Matchliste ist beim Öffnen aufgeklappt und lässt sich über ihre
Überschrift zu- und aufklappen. Geladen wird sie in beiden Zuständen.
Match- und Trace-IDs werden in allen Maintenance-Listen, Details und
Rückmeldungen vollständig angezeigt; lange Kennungen dürfen umbrechen.
Die frühere Kürzung in der Mitte war ausschließlich eine Darstellungsregel,
keine Zugriffs- oder Redaktionsgrenze.

Die Größenabfragen für Matchliste und Datenbankstatus verwenden SQLite
`OCTET_LENGTH` auf den Payload-Spalten: Bytezahlen aus Datensatzmetadaten,
ohne die vollständigen Snapshot-, Event- und Trace-Texte zum Zeichenzählen
einzulesen. Es werden keine zusätzlichen Größencaches oder Migrationen
benötigt. Der Status verwendet die bereits berechneten Matchgrößen auch
für seine Tabellensummen, statt dieselben Payloads zweimal auszuwerten.
Die Summen bleiben ungefähre Payloadgrößen, keine physische
Speicherzuordnung einschließlich Indizes und freier Seiten.

Der Backendstatus hat ein clientseitiges Zeitlimit von zehn Sekunden.
Ein Fehler wird beim betroffenen Ladeschritt mit Ursache angezeigt;
die Abschlussanzeige lautet dann „Unvollständig“. Der Fortschrittsbalken
zählt abgeschlossene Versuche einschließlich Fehlern, nicht nur Erfolge.
Ein früherer Stillstand bei 75 Prozent konnte entstehen, wenn die ersten
drei Abrufe erfolgreich waren und der letzte Statusabruf sein Zeitlimit
erreichte. Ein Clientabbruch beendet keine bereits laufende synchrone
SQLite-Abfrage auf dem Server.

Der normale Startpfad startet das Backend ohne Datei-Watcher. Änderungen an
Serverabfragen werden deshalb erst nach einem Backend-Neustart über
`scripts/start-netgrid.ps1 -RestartServer` wirksam; ein Browser-Reload
aktualisiert ausschließlich die Weboberfläche. Der Laufzeitmodus ist über
`/health` unter `runtime.mode` prüfbar. Neustarts einer bereits laufenden
Hauptinstanz erfolgen nur im ausdrücklich abgestimmten Betriebsfenster.

## Passwort ändern und Sitzungen widerrufen

In der angemeldeten Maintenance-Oberfläche unter „Passwort ändern“:

1. aktuelles Passwort eingeben,
2. neues Passwort mit mindestens 12 Zeichen eingeben,
3. Änderung bestätigen.

Eine erfolgreiche Änderung widerruft alle Maintenance-Sitzungen, auch die aktuelle. Alle Browser und Tablets müssen sich neu anmelden.

## Lokaler Reset

Wenn das aktuelle Passwort nicht mehr verfügbar ist, erfolgt der Reset ausschließlich auf dem Serverhost:

Unter Windows kann der lokale Betreiber auch den Startmenüpunkt „NETGRID
Ersteinrichtung“ öffnen und „Maintenance-Passwort zurücksetzen“ auswählen.
Der Dialog verlangt zweimal das neue Passwort und eine ausdrückliche
Bestätigung. Der bisherige Zugang bleibt bei Abbruch unverändert; nach
bestätigtem Reset sind bestehende Maintenance-Sitzungen ungültig. Die
Nutzerdaten werden nicht gelöscht. Der Assistent verwendet dieselbe lokale
Auth-CLI und die bestehenden Installationssperren.

```powershell
powershell -ExecutionPolicy Bypass -File scripts/set-maintenance-password.ps1 -Reset
```

Auch ein Reset widerruft sämtliche Sitzungen. Es gibt keinen HTTP-Recovery-Endpunkt und keinen Reset-Link.

## Tablet-/Remote-Zugriff über HTTPS

### Zieltopologie

```text
Tablet oder Admin-Browser
  -> https://admin.netgrid.example
       -> kontrollierter Reverse Proxy
            -> http://127.0.0.1:3100/maintenance   (Web)
            -> http://127.0.0.1:8787/api/storage/maintenance/*   (API)
```

Die Spiel-Origin bleibt separat, zum Beispiel `https://play.netgrid.example`. Die Admin-Origin wird nicht automatisch als CORS-Origin der Game Plane zugelassen.

### Pflichtvariablen

```powershell
$env:NETGRID_MAINTENANCE_ENABLED = "true"
$env:NETGRID_MAINTENANCE_BASE_URL = "https://admin.netgrid.example"
$env:NETGRID_MAINTENANCE_ALLOWED_ORIGINS = "https://admin.netgrid.example"
$env:NETGRID_MAINTENANCE_TRUSTED_PROXY_ADDRESSES = "127.0.0.1,::1"
```

Für `private_internet` gelten zusätzlich weiterhin die bestehenden Pflichtwerte für `NETGRID_WEB_BASE_URL`, `NETGRID_SERVER_BASE_URL`, `NETGRID_ALLOWED_ORIGINS` und `NETGRID_TOKEN_SALT`.

Der Start scheitert fail-closed, wenn Remote Maintenance aktiviert ist und eine dieser Bedingungen fehlt:

- explizite `https://`-Maintenance-Base-URL,
- explizite einzelne HTTPS-Origin ohne Wildcard,
- mindestens eine exakte Proxy-Adresse.

### Reverse-Proxy-Vertrag

Der Reverse Proxy muss:

- TLS terminieren und ein gültiges Zertifikat für die Admin-Origin liefern,
- `/maintenance` und die benötigten Next.js-Assets an den Webprozess weiterleiten,
- `/api/storage/maintenance/` an den NETGRID-Server weiterleiten,
- `X-Forwarded-Proto: https` selbst setzen und vom Client gelieferte Forwarded-Header überschreiben,
- als Quelladresse exakt einem Wert aus `NETGRID_MAINTENANCE_TRUSTED_PROXY_ADDRESSES` entsprechen,
- Request-URLs, Cookies und Bodies nicht mit Klartext-Credentials protokollieren,
- den Backend-Port `8787` nicht direkt für das LAN oder Internet freigeben.

Beispielhafter Caddy-Zuschnitt:

```caddyfile
admin.netgrid.example {
  encode zstd gzip

  handle /api/storage/maintenance/* {
    reverse_proxy 127.0.0.1:8787
  }

  handle {
    reverse_proxy 127.0.0.1:3100
  }
}
```

Caddy setzt den HTTPS-Forwarding-Kontext selbst. Bei anderen Proxies muss `X-Forwarded-Proto` kontrolliert überschrieben werden.

## Lokale SQLite-Optimierung

Die lokale Datenbank kann kontrolliert kompaktiert werden. Vor dem Lauf die NETGRID-App beenden, damit der Wartungsvorgang exklusiven Zugriff auf SQLite erhält. Danach im Projektwurzelverzeichnis ausführen:

```powershell
corepack pnpm storage:optimize
```

Der Befehl erstellt zuerst ein geprüftes, bereits kompaktes Backup mit dem Grund `pre_optimization`. Anschließend entfernt er historische, doppelt gespeicherte `aiDecisionDebug`-Payloads aus öffentlichen Eventzeilen, führt `VACUUM` und `PRAGMA optimize` aus und beendet den Lauf nur bei erfolgreichem `integrity_check`. Die JSON-Ausgabe nennt Backup-ID, normalisierte Zeilen, Dateigrößen und freigegebene Seiten. Bestehende Backups werden nicht automatisch gelöscht.

Nach dem Lauf die App wieder ausschließlich über `scripts/start-netgrid.ps1` starten.

## Matchlöschung während laufender KI-Aktionen

Die manuelle Cleanup-Ausführung serialisiert Löschungen über die Match-Locks
auch gegenüber kooperativ laufenden KI-Batches. Sie wartet deren laufenden
Übergang ab und prüft die ursprünglich bestätigte Vorschau erneut.
`maintenance_preview_mismatch` bedeutet, dass sich der Bestand währenddessen
geändert hat: die Vorschau erneut laden und den aktuellen Zuschnitt prüfen.
Die vorhandene Vorschau wird nicht still an die neue Lage angepasst.

Bei aktivierter Deckmessung versucht der Server vor der bestätigten manuellen
Löschung eines begonnenen aktiven Spiels, dessen bisherigen Verlauf als
`interrupted` mit Grund `maintenance_cleanup` zu sichern. Der Spielzustand und das
Ergebnis werden dafür nicht umgeschrieben. Diese Beobachtung zählt nicht
zur Deckwertung. Journal, Endhash, Deckbindung und gespeicherter Code-Stand
werden für die Messung geprüft. Wie bei der
[automatischen Bereinigung](netgrid-cleanup.md#automatische-spielbereinigung-im-backend)
protokolliert der Server Messfehler und löscht die bestätigte Auswahl
einschließlich der betroffenen Partie. Außerhalb dieses Löschpfads werden aktive
Spiele weiterhin nicht als abgeschlossene Messung gespeichert.

## Betriebsprüfung

1. Ohne Passwortdatei liefert Maintenance nur `maintenance_auth_uninitialized`.
2. Ohne Anmeldung liefern fachliche Maintenance-Endpunkte `maintenance_auth_required`.
3. Login setzt ein `HttpOnly`, `SameSite=Strict`-Cookie; remote zusätzlich `Secure`.
4. Fremde Origins und fehlender CSRF-Nachweis werden abgelehnt.
5. Cleanup-Apply, Cleanup-Policy, Policy-Lauf, Snapshot-Kompaktion und Recovery-Zugang verlangen eine frische Passwortbestätigung.
6. Der manuelle Cleanup kann auch `active` auswählen. Dabei gelten weiterhin Altersgrenze, Vorschau, ausdrückliche Löschbestätigung und frische Passwortbestätigung; die Vorschau warnt ausdrücklich vor möglichen laufenden Partien.
7. Der automatische Cleanup akzeptiert weiterhin ausschließlich terminale Matchzustände. Andere nicht-terminale Zustände bleiben generell ausgeschlossen.
8. Passwortänderung oder lokaler Reset meldet alle Geräte ab.
9. Direkter LAN-Aufruf von Port `8787` bleibt für Maintenance geschlossen.

## Lokale Spielerzugänge

`/maintenance/accounts` verwaltet die lokale Spieler-Zugangsrichtlinie. Die
Seite und ihre API bleiben in `local` und `private_lan` zwingend auf eine
direkte Loopback-Verbindung beschränkt; `private_internet` benötigt weiterhin
den expliziten sicheren Remote-Vertrag. Lesen benötigt eine gültige
Maintenance-Sitzung; Moduswechsel und Spielerpasswort-Reset verlangen
zusätzlich eine frische Passwortbestätigung.

Der Wechsel nach `protected` nimmt genau ein neues Passwort für jedes aktive
Profil an und schreibt Credentials, Policy und Sitzungswiderruf atomar. Der
Wechsel nach `simple` entfernt die Spielercredentials und beendet ebenfalls
alle Spielersitzungen. Der Passwort-Reset erhält Account, Decks und Historie,
erhöht aber die Credential-Version und widerruft alle Sitzungen des Accounts.
Fehlende Profile, unvollständige Passwortmengen und ungültige Policywerte
werden ohne Teiländerung abgewiesen.

## Lokale Kartenbildverwaltung

Die Kartenbildverwaltung ist unter `/maintenance/card-images` aus der
Maintenance-Seite erreichbar. Anders als die übrige optional über HTTPS
freigeschaltete Control Plane bleibt dieser Bereich in `local` und
`private_lan` immer auf eine direkte Loopback-Verbindung beschränkt. Ein
Remote- oder LAN-Aufruf wird auch mit gültiger Maintenance-Sitzung abgelehnt.

Vor der Bedienung werden Zuordnungstabellen, Quellbilder oder übertragene
IMG07-Paketverzeichnisse beziehungsweise ZIP-Pakete unter
`data/local-assets/card-image-import/inbox/` abgelegt. Die Oberfläche zeigt
nur sichere relative Inbox-Einträge; lokal ausgewählte Dateien und
Paketordner werden zuerst dorthin kopiert, ZIP-Dateien gestreamt und atomar
bereitgestellt. Import und Paketbuild verwenden die
bereits authentifizierte Maintenance-Sitzung mit CSRF-/Origin-Prüfung und
verlangen keine zweite Passworteingabe. Prüfläufe und Vorlagendownloads
verändern keine Bindungen.

Im Bereich „Bildpaket prüfen und importieren“ kann entweder „Paketordner
auswählen …“ oder „ZIP-Paket auswählen …“ verwendet werden. Die Paketliste
kennzeichnet beide Formen. „Vollständig prüfen“ entpackt ein ZIP nur in ein
temporäres, nach dem Job entferntes Staging und ändert keine Bildbindung;
„Paket importieren“ prüft denselben Inhalt erneut und aktiviert ihn atomar.
Beim lokalen Paketbau wählt „Ausgabeformat“ zwischen Verzeichnis und ZIP-Datei.
Der Bau importiert oder aktiviert das Paket nicht automatisch.

Der HTTPS-Modus ist ein ausdrücklich bestätigter Vorbereitungsvorgang. Nach
dem erfolgreichen Import verwendet die Spielruntime ausschließlich die lokal
persistierten normalisierten Bilder. Details zu Formaten, Limits und
Paketprofilen stehen in
`docs/architecture/card-images/personal-card-image-import.md`.

## Laufende Matchanalyse

Wenn der Auftrag die selbständige Auswahl jüngster öffentlicher Spiele
umfasst, liefert `GET /api/public/matches` ihre vollständigen Match-IDs ohne
Spieler- oder Maintenance-Anmeldung. Für die zeitliche Auswahl ausdrücklich
nach `createdAt` sortieren: die API gruppiert aktive Spiele vor abgeschlossenen.
`GET /api/matches/recent-results?limit=3` liefert ausschließlich jüngste
abgeschlossene Ergebnisse und ersetzt keine Auswahl einschließlich laufender
Partien. Die persönliche Route `/api/account/match-history` benötigt dagegen
die Spielersitzung. Anschließend die ausgewählten IDs über die bestehenden
lokalen read-only Analyseendpunkte laden; Browserzugriff ist dafür unnötig.

Die Matchanalyse erfasst gespeicherte Events, KI-Entscheidungen und die im
KI-Ausführungspfad erfassten fehlgeschlagenen Input-, Choose- und Apply-Versuche.
Ein erfolgreich gespeichertes Rez-Event beweist nur die Ausführung dieser
Aktion. Eine Ausnahme in nachfolgenden Schritten, etwa beim Erzeugen beider
Spieleransichten oder beim Synchronisieren der Spieleruhr, kann vor der
Persistenz der nächsten Entscheidung auftreten. `server_operation_failed`
allein erlaubt daher keine Zuordnung zum Karten- oder KI-Pfad.

`GET /api/storage/maintenance/analysis/matches/:matchId/current-ai-input`
liefert für die aktive KI einen neu aufgebauten, actor-sicheren Input aus dem
aktuell gespeicherten Zustand, gebunden an StateVersion, StateHash und
MatchVersion (`netgrid-current-ai-input-v1`, `current_persisted_state`). Der
eigene Decksnapshot wird validiert; die private Hand des menschlichen Gegners
wird nicht exportiert. `runtime` beschreibt den aktuellen Prozessspeicher,
`persistedPortfolio` den gespeicherten Planstand. Beides ist keine historische
Fehleraufnahme. Der Zugriff wählt und spielt keine Aktion und verändert das
Match nicht. Ohne aktive KI antwortet er mit `unavailable`; beim Inputaufbau
mit einem strukturierten Fehler. Die bestehenden lokalen Read-only-Regeln
gelten auch für diese Route.

Bei Fehlern nach einer KI-Aktion muss eine Reproduktion neben der Actor-Seite
auch die gegnerischen LegalActions und Spieleransichten des Folgezustands
prüfen. Eine erfolgreiche KI-Auswahl oder Engine-Anwendung allein genügt
nicht. Rohe Exceptions und private Kartendaten gehören weiterhin nicht in die
Fehlermeldung der Spieleroberfläche.

Für normale Analyse laufender NETGRID-Matches sollen Codex und andere
Diagnosewerkzeuge nicht direkt `data/runtime/multiplayer/netgrid.sqlite`
öffnen. Sie verwenden die authentifizierte lokale Maintenance-API
`GET /api/storage/maintenance/analysis/matches/:matchId/bundle`; der
Endpunkt materialisiert seinen read-only SQLite-Read kurz und liefert danach
ein versioniertes JSON-Bundle. Direkter SQLite-Zugriff bleibt ein bewusstes
Wartungs-/Sonderwerkzeug.

Für die historische Analyse einer einzelnen KI-Entscheidung dient
`GET /api/storage/maintenance/analysis/matches/:matchId/decisions/:decisionIndex`.
Neue KI-Traces persistieren dafür am damaligen Entscheidungspunkt den Vertrag
`ai-decision-historical-audit-v1`: actor-sichere LegalAction-Semantik,
Engine-Bindungs- und Validierungs-Evidence, einen StateHash-gebundenen
Actor-Snapshot sowie – nur während eines Runs – die damals sichtbare
Run-/Encounter-Projektion. Der Detailendpunkt liefert diesen Auditvertrag
vollständig, jedoch nie rohe Zustände, Datenbankzeilen, Logzeilen oder
gegnerische private Zonen.

Für Runner-Entscheidungen übernimmt der private Actor-Snapshot die
gebundene KI-Sicht einschließlich der beim Zugriff beobachteten
Installationen und der Bewertung möglicher Agenda-Folgen. Bei einer
Verschiebung im Fort bleibt der private Zugriffsbeleg an dieselbe
Karteninstanz gebunden. Eine verdeckte Ersatzkarte erbt ihn nicht.
Bei älteren Snapshots kann die gewöhnliche Spieleransicht diese Angaben
auslassen. Allein daraus lässt sich kein Wissensverlust in der damaligen
KI ableiten. Die gespeicherten Befunde werden nicht nachträglich ergänzt.

Das Bundle verwendet `netgrid-match-analysis-bundle-v2`. Es enthält die
Schema-Versionen und im kompakten Decision-Index pro Abschnitt den Status
`persisted`, `reconstructed` oder `unavailable`. Der Detailendpunkt verwendet
`netgrid-decision-analysis-context-v4` und liefert für eine Entscheidung die
vollständige Audit-Evidence. Aktuelle Engine-Rekonstruktion ist ausdrücklich
kein Ersatz: ältere Traces ohne gespeicherten Auditvertrag melden für jeden
betroffenen Abschnitt strukturiert `unavailable` mit
`historical_audit_not_persisted`; der Server erstellt keinen
Rückwärtskompatibilitätsadapter.

### Begrenzte historische Engine-Gegenprobe

Neue Decision-Captures speichern den opaken
`stateHashRulesContextFingerprint` des tatsächlichen Engine-Zustands.
Die Rekonstruktion bindet diesen Kontext ausdrücklich; abweichende aktuelle
Kartenregeln melden `historical_checkpoint_rules_context_mismatch`.
Eine Hashabweichung des hydratisierten Zustands meldet getrennt
`historical_checkpoint_state_hash_mismatch`. Actor-, Versions- und
Capture-Hashfehler führen konkrete `bindingFailures`. Dieselbe Ursache wird
auch an eine angeforderte Engine-Gegenprobe weitergereicht.
Bei älteren Aufnahmen ohne den aufgezeichneten Kontext kann eine fehlgeschlagene
Hashprüfung keine damaligen Kartenregeln beweisen; die Diagnose nennt zusätzlich
`historical_state_hash_rules_context_not_persisted`. Die API ersetzt weder
die historische Bindung noch den Hash durch einen aktuellen Ersatzwert.

Ein fehlender vollständiger GameState im KI-Export bedeutet nicht, dass kein
Engine-Snapshot gespeichert wurde. `maintenanceDecisionAnalysisSource` lädt
intern den exakten historischen Snapshot und hydratisiert ihn mit seinem
vollständigen Engine-Ereignispräfix. Der normale Detailexport bleibt actor-sicher.

Der Decision-Audit nennt dafür `analysisSnapshot.snapshotId`. Mehrere Snapshots
derselben StateVersion sind etwa am Matchstart zulässig; die Version ist kein
eindeutiger Lookup-Schlüssel. Die Analyse lädt ausschließlich die referenzierte
ID und validiert Version, MatchVersion und Hash. Ohne gespeicherte ID meldet sie
`snapshot_reference_missing`, ohne Ziel `snapshot_missing`, bei abweichender
Bindung `snapshot_binding_mismatch`. Ein Versionslookup oder die Auswahl des
ersten Treffers ersetzt diese Bindung nicht. Neue Aufzeichnungen tragen die
Referenz; ältere Laufzeitdaten werden nicht repariert.

Der Detailendpunkt akzeptiert optional `probeActions` als URL-kodierte
JSON-Liste aus einer bis acht expliziten Invocations mit `actionId` sowie bei
Bedarf `selectedTargets` und `selectedChoices`. Beispiel:

`GET /api/storage/maintenance/analysis/matches/:matchId/decisions/:index?probeActions=%5B%7B%22actionId%22%3A%22runner.gain_credit%22%7D%5D`

Für einen vom Planner erzeugten zufälligen ICE-Installationscommand kann eine
Invocation stattdessen ausschließlich `randomizedIceInstallSelection` mit der
vollständigen `EngineRandomizedIceInstallSelectionRequest` enthalten. Der
ursprüngliche Actor muss Corp sein. Die Engine prüft Match, StateVersion,
Timingpunkt, Planstep und alle konkreten Kandidaten auf dem historischen Clone,
erstellt ihre aktuelle Quote und führt ihre normale Zufallsauswahl aus. Der
Schritt nennt die tatsächlich gewählte Action und unter
`randomizedIceInstallSelection` die Quote, den gewählten Kandidaten sowie
Zähler und Zweck des verbrauchten Zufallsdraws. Seed, Zufallswert, vollständige
Drawfolge und GameState werden nicht exportiert. Eine Wiederentscheidung muss
ihren tatsächlichen Plannerrequest exakt an diese Quote binden; die historische
Action darf nicht als Ersatz für die Engine-Auswahl eingesetzt werden. Die
Grenzen von acht Invocations und einem festen ursprünglichen Actor gelten auch
für gemischte Folgen aus Enginecommands und gewöhnlichen PlayerActions.

`engineProbe` (`netgrid-historical-engine-probe-v1`) führt diese Alternativfolge
auf einer Kopie des vollständig gebundenen Engine-Zustands aus. StateHash,
StateVersion und RNG-Zähler des Ausgangspunkts werden ausgewiesen. Jede Aktion
muss für den ursprünglichen Actor aktuell legal sein und wird durch
`applyAction` einschließlich ihrer Choice-Werte revalidiert. Fehlende Bindung,
illegale Aktion oder unvollständige Choice scheitern strukturiert; eine
Ersatzaktion wird nicht gewählt. Ein gegnerisches Antwortfenster darf nicht
durch eine eigene Aktionsfolge übersprungen werden.

Die Antwort enthält eigene Ressourcenmengen, öffentliche Punkte,
Timingpunkt, StateVersion, StateHash und RNG-Zähler je Schritt. Nach einer
vollständig ausgeführten Folge liefert `nextLegalActions` die tatsächlichen
aktuellen Engine-Angebote ausschließlich des ursprünglichen Actors. Damit
lassen sich insbesondere Folge-Choices samt aktuellen Optionswerten prüfen,
ohne Action- oder Choice-IDs zu erfinden. Die Liste gehört zum letzten
ausgewiesenen Branchzustand; ein gegnerisches Fenster liefert keine
gegnerischen Angebote. Eine verlängerte Probe wird wieder vom gebundenen
Ausgangspunkt ausgeführt und bleibt auf acht Invocations begrenzt. Rohe
GameStates, gegnerische Privatkarten und Zufallsreihenfolgen bleiben intern.
Matchdaten, Events und KI-Runtime-Memory werden nicht verändert. Die bisherigen
Authentifizierungs-/Loopback-Regeln dieses read-only Endpunkts gelten weiter.
Eine identische KI-Neuentscheidung ist kein ausgeführter alternativer
Enginezweig; beide Prüfungen werden im Bericht getrennt gezählt.

Für neue Runner-TurnPlanner-Entscheidungen enthält der Detailendpunkt außerdem
`turnPlanningAudit` (`netgrid-turn-planning-audit-v1`). Persistiert werden die
damaligen Kandidaten mit Plan-/Executor-Zuordnung, Bewertung, Abhängigkeiten
und Zulassungsstatus sowie die geprüften Zuglinien mit allen Action-IDs,
projizierten Endressourcen und Prune-Gründen. Diese Daten stammen ausschließlich
aus der actor-sicheren Entscheidungsdiagnose und werden zusammen mit dem
Decision-Trace gespeichert. Ältere Traces oder Planer ohne diesen
Erzeugungsvertrag melden `provenance: unavailable` und
`historical_turn_planning_audit_not_persisted`; sie werden nicht aus aktuellem
Code nachkonstruiert.

Zusätzlich normalisiert `deckConsumerAudit`
(`netgrid-deck-consumer-audit-v1`) die drei am Entscheidungspunkt bereits im
Checkpoint gespeicherten Deck-Consumer: `deckCapabilities`,
`deckStrategyProfile` und `deckDoctrineDiagnostic`. Der Abschnitt prüft die
Actor-, StateVersion-, Side- und Schema-Bindung und trägt bei vollständiger
Evidenz `provenance: persisted_at_decision`. Fehlt ein Consumer oder passt
seine Bindung nicht, bleibt der gesamte Abschnitt fail-closed mit
`provenance: unavailable`, einer strukturierten Ursache sowie den fehlenden
beziehungsweise ungültigen Consumern. Eine aktuelle Deckdatei oder eine
Neuberechnung mit aktuellem KI-Code wird ausdrücklich nicht als Ersatz
verwendet.

Mit `side=runner|corp&includeOwnDeckSnapshot=true` liefert das Bundle außerdem
den beim Matchstart serverprivat persistierten eigenen Decksnapshot als
reihenfolgenneutrale Definition-Counts. Der Vertrag
`netgrid-maintenance-own-deck-snapshot-v1` enthält Identity, Gesamtzahl,
Kartenpool-/Formatbindung, Deck-Hash und eine eindeutige Signatur, aber keine
Instanz-IDs, Shuffle-Daten oder Positionen. Der Decision-Detailendpunkt bindet
denselben Snapshot automatisch an die Seite der historischen Entscheidung und
ergänzt aus dem exakt zugehörigen State-Snapshot eine actor-sichere Zonenbilanz
mit bekannten Karten außerhalb von Stack beziehungsweise R&D und den dort
noch möglichen Definition-Counts. Fehlen Deckzuordnung, historischer Snapshot
oder Hash-/Versionsbindung, bleibt der Abschnitt mit Provenance `unavailable`
und `diagnostics.unavailableSections: ["ownDeckSnapshot"]` fail-closed. Eine
aktuelle Deckdatei oder gegnerische Deckzusammensetzung wird nie als Ersatz
gelesen.

Im lokalen Profil dürfen dieselben read-only Analysis-Routen ohne
Maintenance-Login über `127.0.0.1` oder `::1` aufgerufen werden. Das gilt
ausschließlich für `GET /api/storage/maintenance/analysis/*` und prüft die
tatsächliche Socket-Adresse; Host- oder Forwarded-Header genügen nicht.
Alle übrigen Maintenance-Routen, insbesondere Cleanup, Backup, Restore,
Compaction, Trace-Änderungen und Credentials, bleiben authentifiziert.

### KI-Entscheidung als Testfixture exportieren

Ein capture-fähiger historischer KI-Entscheidungspunkt kann ohne direkten
SQLite-Zugriff aus dem Decision-Detailendpunkt als exakte Replay-Fixture
exportiert werden:

```powershell
corepack pnpm ai:checkpoint:export -- `
  --match-id match_0123456789abcdef `
  --decision-index 42 `
  --out data/scenarios/ai-decision-checkpoints/cp-example-d42.json
```

Der Befehl ruft genau einmal den lokalen read-only Detailendpunkt auf. Er
akzeptiert ausschließlich
`provenance: reconstructed_from_persisted_decision_sources` und schreibt nur,
wenn StateHash-, Actor-, StateVersion-, LegalAction-, Eventpräfix-,
Deck-Consumer- und Side-Safety-Bindungen vollständig bestätigt sind. Der
Server wird nicht gestartet oder neu gestartet. Als Base-URL dient
`NETGRID_SERVER_BASE_URL` oder standardmäßig `http://127.0.0.1:8787`; eine
nicht lokale Base-URL wird abgewiesen.

Die Zieldatei wird nicht überschrieben und enthält unverändert das Objekt
`netgrid-ai-decision-checkpoint-replay-v1`. Es enthält bewusst keine
Testerwartung. Die beim Match beobachtete Action wird nur in der
Befehlszusammenfassung ausgegeben; die fachlich korrekte erwartete Action,
Planinstanz, Route und Ownership werden anschließend im Regressionstest
bewusst festgelegt. So konserviert der Exporter ein mögliches Fehlverhalten
nicht automatisch als Sollzustand.

Die Fixture bleibt lokale private Analysedatenklasse `D6_ai_debug_data`. Vor
dem Commit ist deshalb zusätzlich zu prüfen, dass sie nur die Hand und
Planung der aktiven KI, niemals die private Hand eines menschlichen Gegners,
enthält. Der Exporter verlangt dafür die serverseitige Validierung
`humanPrivateHandExcluded: true`.

## Öffentliche Selbsthoster-Perspektive

ARC-001 ist die Sicherheitsgrundlage, aber keine vollständige öffentliche Distribution. Vor einer allgemeinen Veröffentlichung bleiben eigene Gates für Installation/Updates, Secret-Erzeugung, Zertifikatsautomatisierung, Backup/Restore, Benutzerkonten, Missbrauchsschutz, Datenschutz, Moderation und Support erforderlich. Die Game Plane darf öffentlich erreichbar sein; die Control Plane bleibt betreibergebunden und separat abgesichert.

### Private Diagnoseberichte

Der [freiwillige Diagnoseweg](private-diagnostic-reports.md) ist nicht der
Wartungszugang und wird nicht über dessen öffentlich erreichbare Endpunkte
eingehängt. Ein Fremdserver erhält weder Wartungs- noch GitHub-Rechte.
Für Analysen wird nur der ausdrücklich freigegebene, versionierte
Diagnoseumschlag lokal importiert. Spieleransichten, Replay-Datenbanken und
privilegierte Wartungsausgaben werden durch den Diagnose-API-Pfad nicht
zum Download angeboten.
