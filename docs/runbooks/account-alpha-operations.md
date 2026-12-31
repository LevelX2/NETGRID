# Account-Alpha betreiben

Stand: 2026-11-29

## Voraussetzungen

- Der Multiplayer-Server wird regulär über `scripts/start-netgrid.ps1`
  gestartet.
- Account- und Matchdaten verwenden standardmäßig dieselbe SQLite-Datei aus
  `NETGRID_SQLITE_STORAGE_PATH`. Optional kann
  `NETGRID_ACCOUNT_SQLITE_PATH` eine eigene Account-Datenbank benennen.
  Relative Pfade beider Variablen sowie des Backupverzeichnisses werden
  einheitlich vom Repository-Root aus aufgelöst.
- Im Profil `private_internet` gelten die vorhandenen HTTPS-, Origin- und
  Token-Salt-Gates. Account-Cookies sind dort immer `Secure`.
- Web und Account-API müssen im Browser same-site erreichbar sein. Beim
  lokalen Start wird deshalb die vom Startskript ausgegebene gemeinsame
  LAN- oder Loopback-Hostvariante verwendet; im Internet übernimmt ein
  HTTPS-Reverse-Proxy die beiden Pfade unter der freigegebenen Origin.
- Das Startskript übergibt `NETGRID_SERVER_BASE_URL` auch dem Webprozess.
  Das Root-Layout projiziert diese Laufzeitadresse in
  `data-netgrid-server-origin`; die alte Variable
  `NEXT_PUBLIC_NETGRID_SERVER_URL` steuert diesen Pfad nicht. Zeigt die
  LAN-Spielseite hier auf `127.0.0.1`, können Anmeldung und anschließende
  Sitzungs-/Deckabfragen wegen der unterschiedlichen Sites auseinanderfallen.
  Nach Korrektur der Startkonfiguration muss der Webprozess über
  `scripts/start-netgrid.ps1 -RestartWeb` neu gestartet werden.

## Startprüfung bei langsamem Webaufbau

`startup_browser_connection_invalid` kann auch auftreten, wenn Server und
Webclient bereits erreichbar sind: Der Starter prüft zusätzlich die
Serverbindung im ausgelieferten HTML. `Get-NetgridWebStartupStatus` wartet
darauf höchstens vier Sekunden; dauert die laufende Next.js-Kompilierung
länger, liefert die Prüfung keinen Status. Das Launcherprotokoll zeigt dann
unter Umständen `serverReady=True`, `webReady=True` und
`browserReady=False`, obwohl die Netzwerkfreigabe korrekt ist.

Das [Protokollverzeichnis](netgrid-cleanup.md#builds-caches-und-diagnoseausgaben)
steht in der Ausgabe von `node scripts/netgrid-work.mjs dev` unter `diagnostics`.
Ohne konfigurierten Arbeitsordner gilt `%TEMP%\netgrid`.
Für die Diagnose zusätzlich `web.log` auf Kompilierungszeiten
und Fehler prüfen. Nach abgeschlossenem Webaufbau den regulären Starter
erneut ausführen und Origin-Freigabe, HTML-Serverbindung sowie identische
Web-/Server-/Checkout-Buildkennungen prüfen. Ein erfolgreicher Lauf meldet
`browserReady=True`, `buildsMatch=True` und `Launcher success`.

## Startabbruch durch veraltete lokale SQLite-Daten

Die Desktopverknüpfung für den Entwicklungsbetrieb (lokal
„NETGRID Entwicklung - Starten“) ruft
`scripts/start-netgrid.ps1` auf. Startdiagnosen stehen unter
`launcher.log` und `server.log` im selben Protokollverzeichnis.
Bei einem Serverstartfehler erklärt der Startdialog bekannte Schemafehler
mit einem passenden nächsten Schritt. Er wertet ausschließlich neue
Serverlogausgaben dieses Startversuchs aus und verändert keine Daten.
Bei `schema_missing` mit „Storage nutzt nicht das aktuelle Schema“ ist die
konfigurierte Datenbank älter als `SQLITE_STORAGE_SCHEMA_VERSION` in
`apps/server/src/storage-sqlite.ts`. Meldet beim Start zuerst der Kontospeicher
„Die Kontodatenbank nutzt kein unterstütztes Kontoschema“, prüfe den unter
`NETGRID_ACCOUNT_SQLITE_PATH` gesetzten Pfad. Bei gemeinsamer Datenbank ist
der Matchdatenpfad maßgeblich. Prüfe `storage_format` und `schema_version`
in `storage_meta`, bevor du den Bestand zurücksetzt.

Für den lokalen Version-0-Entwicklungsbetrieb werden solche Daten bei Bedarf
zurückgesetzt, nicht automatisch migriert. Zuerst die tatsächlich konfigurierten
Match-/Accountpfade und den Datenbestand prüfen. Bei gestopptem Server die
betroffene SQLite-Datei einschließlich vorhandener `-wal`-/`-shm`-Dateien in
ein eigenes lokales Sicherungsverzeichnis verschieben. Der nächste reguläre
Scriptstart legt das aktuelle Schema an. Alte Partien und gegebenenfalls
Konten/Kontodecks stehen danach nur in der Sicherung, nicht in der laufenden
App zur Verfügung. Die Versionsnummer der alten Datei niemals bloß hochsetzen.
Anschließend `/health` über die ausgegebene LAN-Adresse auf `ok: true`,
`storage.ok: true` und die aktuelle Schemaversion sowie die Spielseite auf
HTTP 200 prüfen. Dieser Reset ist kein Upgradeverfahren für installierte Releases.

Bei ausdrücklich beauftragter Kontoübernahme können kompatible Kontotabellen
nach einem Schemavergleich aus der Sicherung in eine leere Kontodatenbank mit
aktuellem Schema übernommen werden. Konten, Passwort-Hashes, Decks,
Einstellungen und gespeicherte Ergebnisstatistik gemeinsam übertragen und
die Fremdschlüssel vor dem Commit prüfen. Alte Sitzungen und Zuordnungen zu
nicht übernommenen Partien verbleiben in der Sicherung.

## Zugangsmodi

Die Accountdaten besitzen genau eine Autorität und eine persistente
Zugangsrichtlinie. `NETGRID_ACCOUNT_ACCESS_MODE` setzt nur den Ausgangswert,
solange noch keine persistierte Auswahl existiert:

- `invite_only` ist der unveränderte Standard des Entwicklungsbetriebs und
  erhält den bestehenden Admin-, Einladungs- und Resetablauf.
- `simple` ist der empfohlene lokale Produktmodus. Jeder erreichbare lokale
  Nutzer darf ein Profil mit Anzeigenamen anlegen oder auswählen; NETGRID
  merkt das aktive Profil über eine nicht erratbare HttpOnly-Sitzung je
  Browser. Ein Spielerpasswort existiert in diesem Modus nicht.
- `protected` erlaubt ebenfalls die direkte Profilanlage, verlangt aber
  Anmeldename und mindestens 15 Zeichen langes Passwort.

Die lokale Profilwahl und Kontoanlage stehen nur in `local` und `private_lan`
zur Verfügung. Im Profil `private_internet` entscheidet die
[Serversteuerung](closed-beta-player-access.md#konten-plätze-und-partien)
über die Selbstregistrierung mit Passwort. Ein Wechsel zwischen `simple` und
`protected` erfolgt nur über eine direkte Loopback-Verbindung unter
`/maintenance/accounts`, verlangt eine frische
Maintenance-Passwortbestätigung und beendet alle Spielersitzungen. Beim
Wechsel nach `protected` muss jedes aktive Profil ein Passwort erhalten.
Vergessene Spielerpasswörter werden dort zurückgesetzt; Profil, Decks und
Spielhistorie bleiben erhalten.

Der empfohlene Installerweg setzt `simple` als Ausgangswert; der
benutzerdefinierte Weg darf `protected` wählen. Das normale Startskript setzt
die Variable nicht und bleibt dadurch bei `invite_only`.

### Namen, Moduswechsel und Rückmeldung

`displayName` ist der im Spiel gezeigte Name; `loginName` ist der eindeutige
Anmeldename für die Passwortanmeldung. Beide bleiben beim Moduswechsel
unverändert und werden in der Maintenance nebeneinander angezeigt. Im
einfachen Modus angelegte Profile erhalten derzeit einen automatisch
erzeugten `local_…`-Anmeldenamen; beim späteren Wechsel zu `protected` ist
genau dieser in der Maintenance sichtbare Name zu verwenden.
Ein eigenständiges lokales Maintenance-Passwort bleibt vom Spielerpasswort
getrennt. Bei Wartung mit einer passwortgeschützten Admin-Sitzung gilt
das Kontopasswort für die Bestätigung sensibler Vorgänge.

Die Maintenance bietet aus `invite_only` beide lokalen Zielmodi an. Für
`protected` werden ausschließlich aktive Profile mit Passwörtern übermittelt;
offene Einladungen beziehungsweise deaktivierte Profile zählen nicht dazu.
Der Client prüft 15 bis 256 Unicode-Zeichen vor der Maintenance-Bestätigung.
Der Account-Service prüft alle Passwörter einschließlich Sperrliste vor der
Hashberechnung und dem atomaren Schreiben. Ein ungültiges Passwort darf
weder den Modus noch bestehende Passwörter oder Sitzungen verändern.
Die Oberfläche meldet den Wechsel erst nach dem erneuten Lesen des
gespeicherten Modus als erfolgreich und zeigt bei Ablehnung den konkreten
Fehler. Die Spielseite liest Richtlinie und Sitzung bei Fokus-/Sichtbarkeits-
Rückkehr sowie nach Accountoperationen erneut; widerrufene Sitzungen und
die Profilauswahl bleiben dadurch nicht auf einem alten Stand. Ladefehler
werden mit einer Wiederholungsmöglichkeit angezeigt.

Fokussierte Nachweise: `apps/server/src/account-local-access.test.ts`
(SQLite, normale Passwortberechnung, Namen, atomare Ablehnung, Persistenz
und Sitzungswiderruf) und `tests/e2e/maintenance-accounts.spec.ts`
(Firefox-Oberflächenabläufe mit isolierten API-Antworten).

## Ersten Admin lokal anlegen

Der Bootstrap funktioniert ausschließlich, solange noch kein Account
existiert. Das Passwort wird nicht als Kommandozeilenargument übergeben:

```powershell
$env:NETGRID_ACCOUNT_BOOTSTRAP_PASSWORD = '<lange einmalige Passphrase>'
corepack pnpm account:auth -- bootstrap admin "NETGRID Admin"
Remove-Item Env:NETGRID_ACCOUNT_BOOTSTRAP_PASSWORD
```

Die ausgegebene Session wird nicht benötigt; anschließend erfolgt die normale
Browseranmeldung. Ein erneuter Bootstrap wird serverseitig abgewiesen.

## Einladungen und Resets

Bei **NETGRID Lokal/LAN** und auf dem **NETGRID-Webserver** gilt im Modus
`invite_only` derselbe Ablauf. Unter **Profil → Administration** kann der
Administrator eine private Notiz mit bis zu 160 Zeichen eintragen und
**Einladung erstellen** wählen. **Link kopieren** und **Code kopieren**
geben zwei Wege zu derselben Registrierung. Vor dem Verlassen der Ansicht
einen davon sichern. Wer den Code erhält, kann ihn einmal einlösen.
Die Notiz bleibt in der Verwaltung des Ausstellers. Die Liste zeigt Status
und Erstellungszeit, nach der Einlösung auch Anmeldenamen und Zeitpunkt.

Der Link öffnet die Registrierung mit eingetragenem Code. Für die manuelle
Eingabe lokal unter **Account → Konto erstellen** den Code einfügen, auf
dem Webserver **Einladung einlösen** wählen. Der Spieler wählt seinen
Anmeldenamen und kann den damit vorbelegten Anzeigenamen ändern. Danach
gibt er das Passwort zweimal ein. Der Anmeldename muss innerhalb der
Installation nach Normalisierung und unabhängig von Groß- und Kleinschreibung
eindeutig sein. Bei einem Konflikt bleibt der Code gültig. Erst die
erfolgreiche Registrierung erstellt das Konto und verbraucht die Einladung
in derselben Transaktion.

Bei **NETGRID Lokal/LAN** bleibt die Passwortwiederherstellung beim
Administrator. Unter **Passwort-Reset** erzeugt er mit dem Anmeldenamen
einen einmaligen Link und den zugehörigen Code. Die lokalen Modi `simple`
und `protected` behalten ihren eigenen Zugang ohne Einladung.

Neue Einladungen in beiden Installationen erzeugen einen unbefristeten
Einmallink. In `account_registration_invites` bedeutet `expires_at IS NULL`
unbefristet. Die Umstellung bestehender Tabellen erfordert SQLite mit
`ALTER COLUMN expires_at DROP NOT NULL` (geprüft mit SQLite 3.54.1).
Nur noch gültige offene Einladungen verlieren ihre Frist. ID, HMAC und
Erstellungszeit bleiben erhalten. Die private Notiz steht in `admin_note`.
Die Einlösung setzt `used_at` nur bei noch gültigem Link und verknüpft
das neue Konto über `redeemed_by_account_id`.

`GET /api/account/admin/invites` liefert dem angemeldeten Administrator
nur eigene Einladungen ohne Rohwerte oder Hashes. Änderungen über
`POST /api/account/admin/invites/<inviteId>/{block,unblock,delete}`
prüfen Rolle, Origin, CSRF, Eigentümer und `expectedStatus`. Bei einem
zwischenzeitlichen Statuswechsel die Übersicht nach HTTP 409 neu laden.
Eine Löschung erfordert zusätzlich `confirmDelete: true`. So kann die
Löschung eines offenen Links kein inzwischen registriertes Konto entfernen.
Administratorkonten sind von diesen Aktionen ausgenommen.

Auf der Konsole bezeichnet `--by` den Anmeldenamen des aktiven Administrators,
der die Einladung in seiner Übersicht verwaltet. Die Notiz ist optional.
Der Resetbefehl nimmt den Anmeldenamen des betroffenen Spielers entgegen.

```powershell
corepack pnpm account:auth -- invite --by admin "Freitagsrunde"
corepack pnpm account:auth -- reset runner1
```

Der jeweilige Rohwert wird genau einmal auf der Konsole ausgegeben. In SQLite
liegt nur sein HMAC-Hash. Ein Reset gilt standardmäßig zwei Stunden.

## Sicherheitsverhalten

- Für `private_internet` mit dem Kontomodus `invite_only` gibt
  `GET /api/account/access-policy` in `selfRegistrationOpen` die wirksame
  Freigabe zurück. Sie erfordert beide Registrierungsschalter und eine
  aktive Anfragenbegrenzung. Verlangt `accountEmailMode`
  den Wert `required`, lehnt `/api/account/register` ab. Stattdessen fordert
  `POST /api/account/email/verify` ohne `token` einen Bestätigungslink an.
  Dafür gelten die Versuchsgrenze der Registrierung und höchstens 60 Mails
  pro Stunde und Serverprozess, danach folgt HTTP 429. Bekannte Adressen
  erhalten dieselbe Antwort, aber keine Mail.
- `POST /api/account/register` verlangt eine erlaubte Origin. Im
  Internetbetrieb sind fünf Versuche pro Clientadresse in zehn Minuten
  möglich. Bei HTTP 429 die Wartezeit in `Retry-After` beachten.
  Der Server prüft die Freigabe vor dem Speichern erneut und legt Konto
  und Passwortnachweis gemeinsam an. Weder Rolle noch bestätigte E-Mail
  werden aus dem Formular übernommen. Nach Erfolg folgt HTTP 201 mit
  Sitzung. Ein Spielerplatz wird gesondert angefordert.
- Browser erhalten den Session-Rohwert ausschließlich als `HttpOnly`-Cookie.
- Login-, Invite- und Resetmutationen verlangen eine erlaubte Origin;
  eingeloggte Mutationen zusätzlich `X-NETGRID-CSRF`.
- Der CSRF-Nachweis ist per HMAC an die jeweilige Account-Session gebunden.
  `GET /api/account/session` liefert für dieselbe gültige Session stabil
  denselben Nachweis; Reloads und mehrere Tabs dürfen sich deshalb nicht
  gegenseitig invalidieren. Eine neue Anmeldung beziehungsweise Session
  erzeugt weiterhin einen neuen Nachweis.
- Jede Sitzungsprüfung liest Widerruf, Ablauf und Kontostatus aktuell aus der
  Datenbank. `last_seen_at` wird höchstens einmal pro Minute geschrieben und
  dient nur der Anzeige. nginx prüft die Sitzung auch für Bilder und Skripte.
- Passwortwechsel und Reset erhöhen die Credential-Version und widerrufen alle
  Account-Sessions.
- Account-Cookies autorisieren keine Matchaktion. Match-Join-, Session- und
  Reconnect-Capabilities bleiben eigenständige Rohwerte.

## Backup und Wiederherstellung

Im Entwicklungsbetrieb verwenden der reguläre Serverstart, die lokalen
Befehle `storage:backup`, `storage:restore`, `storage:optimize` sowie der
lokale Transfer bei [eingerichtetem Arbeitsordner](netgrid-cleanup.md#lokale-arbeitsverzeichnisse-für-entwicklungsjobs)
ein eigenes Verzeichnis pro Checkout unter `Backups/Runtime`. Den Pfad
zeigt `node scripts/netgrid-work.mjs dev` unter `runtimeBackup`.
`NETGRID_STORAGE_BACKUP_DIR` hat Vorrang. Die aktive SQLite-Datei, vorhandene
Sicherungen und die Pfade installierter Versionen bleiben unverändert.
Zur Wiederherstellung den vollständigen Pfad zum Ordner mit `manifest.json`
angeben. Alte Sicherungsordner bleiben als explizite Quellen verwendbar.

Vor einer SQLite-Schemamigration erzeugt die autoritative Storage-Kette ein
Backup im konfigurierten Backupverzeichnis. Für manuelle Sicherung und Restore
gelten dieselben konsistenten SQLite-Regeln wie im Storage-Runbook; die Tabellen
`accounts`, `account_password_credentials`, `account_sessions`,
`account_invites`, `account_registration_invites`, `account_verified_emails`,
`account_reset_tokens`, `account_decks`,
`account_match_participants`, `account_game_results` und
`account_series_results` müssen gemeinsam gesichert werden.

```powershell
corepack pnpm storage:inspect
corepack pnpm storage:backup
corepack pnpm storage:restore -- <Backupverzeichnis>
corepack pnpm storage:inspect
```

Nach einem Restore müssen `integrity_check` und `foreign_key_check` grün sein.
Ein Restore einzelner Accounttabellen ist kein unterstützter Betriebspfad.

Restore ist ausschließlich bei gestopptem Server und geschlossenen SQLite-
Verbindungen zulässig. Das zu ersetzende Ziel muss dabei nicht mehr als SQLite
lesbar sein: Datenbank sowie vorhandene `-wal`, `-shm` und `-journal` werden
zuerst bytegetreu und per SHA-256 nach
`<Backupverzeichnis>/pre-restore-snapshots/<ID>/` gesichert. `snapshot.json`
kennzeichnet diese Dateien ausdrücklich als ungeprüften Altbestand, nicht als
validiertes Backup. Die CLI nennt den Pfad als `preRestoreSnapshotDir`.
Erst nach Prüfung des ausgewählten Backups und der vorbereiteten Zieldatei
werden die gesicherten alten Sidecars entfernt und die Datenbank ersetzt.
Wurde der Altbestand währenddessen verändert, bricht Restore sichtbar ab.
Diese Offline-Voraussetzung gilt auch für den Windows-Updater.

Die Statistikmigration hebt SQLite auf Schema 3 an und erzeugt davor ein
Pre-Migration-Backup. Der Restore-Probelauf muss zusätzlich bestätigen, dass
Bindungs- und Ergebnisledger auf dem Sicherungsstand wiederhergestellt werden.

## Private Matchstatistik

- Nur eine gültige Account-Session bindet einen Matchslot an einen Account.
  Account-ID und Anmeldename bleiben außerhalb von Matchrecord, Engine,
  PlayerView, Replay, StateHash und KI-Input.
- `GET /api/account/statistics` liefert ausschließlich die Aggregate des
  angemeldeten Accounts. `GET /api/account/match-history` liefert dessen
  cursorpaginierte, redigierte Historie. Beide Antworten sind `no-store` und
  besitzen einen eigenen Read-Rate-Limit-Bucket.
- Die Statistik beginnt am in der API ausgewiesenen `statisticsSince`.
  Historische Spiele werden nicht über Anzeigenamen nachträglich zugeordnet.
- Wertungsfreie Mensch-gegen-KI-Abbrüche und Offline-Fristenden sind
  `cancelled`, ohne Ergebnis-Ledger-Eintrag, Sieg, Niederlage oder
  zusätzliches Serieneinzelspiel. Bereits gewertete Serienspielergebnisse
  bleiben bestehen.
- Spiel- und Serienzeilen sind idempotent. Beim Serverstart gleicht ein
  Reconciliation-Lauf noch vorhandene terminale Matches mit dem Ledger ab.
- Self-Play desselben Accounts wird gespeichert und gekennzeichnet, aber nicht
  in Siege, Niederlagen oder Winrate eingerechnet. KI-gegen-KI zählt nicht.
- Match-Retention darf Rohmatches löschen, ohne die schmalen persönlichen
  Ergebnisledger zu entfernen.
- Account-Export-Schema 2 enthält eigene Bindungs-, Spiel- und Serienfakten
  sowie die private Zusammenfassung. Accountlöschung entfernt alle
  persönlichen Statistikzeilen; anonyme Ergebniszeilen anderer Accounts
  enthalten keine Gegner-Account-ID und bleiben unverändert.

Für die Betriebsprüfung müssen `storage:inspect` beziehungsweise die
Maintenance-Ansicht die drei Statistiktabellen nur als redigierte Zeilen- und
Größenwerte ausweisen. Vollständige Statistikantworten gehören nicht in Logs.

## Persönliche Decks

- Das Standardlimit beträgt 50 aktive persönliche Decks. Eine abweichende
  private Testquote kann über `NETGRID_ACCOUNT_DECK_LIMIT` gesetzt werden.
- Anlegen und Standardkopie zählen die Quote in einer `BEGIN IMMEDIATE`-
  Transaktion; das 51. Deck wird ohne Teilschreibvorgang abgewiesen.
- Persönliche Decks dürfen als ungültiger Entwurf gespeichert werden. Erst der
  Snapshot-Endpunkt validiert erneut und übergibt ausschließlich einen
  gültigen immutable Snapshot an den Matchstart.
- Account-Export enthält redigierte Account-/Sessiondaten und persönliche
  Deckentwürfe. Accountlöschung entfernt Credentials, Sitzungen, Invite-/Reset-
  Daten und persönliche Decks, verändert aber keine bereits in Matches
  eingebetteten Snapshots.

## Bedienvertrag im Deckeditor

- `Standard-Decks` werden vom Server geliefert, sind unveränderlich und
  können direkt am Matchstart verwendet werden.
- Ein konkret ausgewähltes Standard-Deck kann vom Matchstart direkt im
  Decktisch geöffnet werden. Die Vorschau schützt Deckzusammensetzung und
  Speicheraktion, erlaubt aber eine temporäre Kartenanordnung auf dem Tisch.
- `Als eigenes Deck kopieren` legt eine unabhängige persönliche Kopie an und
  verbraucht einen Quotenplatz. Aus der Decktisch-Vorschau wird die aktuelle
  Tischanordnung übernommen und anschließend die bearbeitbare Kopie geöffnet;
  Verlassen ohne Kopie verwirft die temporäre Anordnung.
- `Meine Decks` liegen ausschließlich im Accountstorage. Anlegen, Import,
  Duplizieren und Standardkopie werden bei ausgeschöpfter Quote abgewiesen.
- Speichern verwendet die geladene Deckversion. Nach einem Versionskonflikt
  wird nicht blind überschrieben; der aktuelle Serverstand muss neu geladen
  werden.
- Ein ungültiger Draft bleibt editierbar. `Prüfen` beziehungsweise die
  Matchauswahl erzeugt erst nach erneuter Servervalidierung einen immutable
  Snapshot.
- Ohne Anmeldung bleibt NETGRID im lokalen Gastmodus. Die eingefrorenen
  Projekt-, KI- und Testquelldecks sind dort unsichtbar; neu angelegte eigene
  Gastdecks bleiben lokale Datei-Decks und werden nicht automatisch in ein
  späteres Konto importiert.
- Im Profilkopf steht die normale Aktion `Abmelden`; `Alle Geräte abmelden`
  bleibt als getrennte stärkere Aktion im Profil. Scheitert der Serveraufruf,
  darf der Client nicht nur lokal in den Gastzustand wechseln, sondern zeigt
  den Fehler bei weiterhin angemeldeter Sitzung an.

## Anzeigename und Matchidentität

- Angemeldete Spieler verwenden beim Erstellen und Beitreten immer den im
  Account hinterlegten Anzeigenamen. Das Feld ist in der Startoberfläche
  schreibgeschützt; der Server ignoriert zusätzlich abweichende Namen in
  manipulierten Matchrequests.
- Gäste können weiterhin pro Browserprofil einen freien Gastnamen setzen.
- Matches speichern ausschließlich die öffentliche Kategorie `account` oder
  `guest` je Teilnehmer. Account-ID, Anmeldename, Credential- oder
  Sessiondaten werden weder in GameState und Replay noch in die öffentliche
  Ergebnisliste übernommen.
- „Letzte Spiele“ kennzeichnet Teilnehmer als `Account`, `Gast` oder `KI`.
  Serienfortsetzungen übernehmen die öffentliche Identitätskategorie je
  stabilem Teilnehmer-Slot auch bei Seitenwechsel. Diese Kategorie ist von
  der privaten Account-Statistikbindung unabhängig.
  Historische Matches ohne Identitätskategorie werden als Gast behandelt.

## Einladungen per E-Mail

Auf dem NETGRID-Webserver können Administratoren im Modus `invite_only` eine
Empfängeradresse angeben und **Einladung per E-Mail senden** wählen.
**Einladung erstellen** zeigt Link und Code ohne Versand an.
Ohne SMTP-Konfiguration bleibt der manuelle Ablauf verfügbar.
Die Mail enthält den Link und denselben Einmalcode als Text. Die Sprache
folgt der Oberfläche des einladenden Administrators (DE/EN/FR).
Die private Notiz bleibt in der Verwaltung. Der Link bleibt übertragbar.
Bei aktivierter Bestätigung wählt der Spieler die Adresse für sein Konto
selbst. Sie kann von der ursprünglichen Empfängeradresse abweichen.

Die Administration legt die Einladung wie beim Kopieren an. Danach
übergibt sie den Code, die Adresse und die Sprache im JSON-Body an
`POST /api/account/admin/invites/email`. Der Server prüft Sitzung,
Administratorrolle, Origin, CSRF, Anfragelimit, Aussteller und Gültigkeit.
Er bildet die URL aus `NETGRID_WEB_BASE_URL` und dem Code. Die Einladung
verwendet das Fragment `/#invite=…`. NETGRID Lokal/LAN bietet ausschließlich
die manuelle Weitergabe an. Für den Link muss die LAN-Adresse vom Gerät des
Empfängers erreichbar sein.

Eine Bestätigung bedeutet, dass der SMTP-Server die Nachricht angenommen
hat. Bei fehlender Bestätigung den Link kopieren oder in derselben Ansicht
erneut senden. Wenn die Bestätigung unterwegs verloren ging, kann der
Empfänger zwei Mails mit demselben Einmalcode erhalten. Der Code bleibt
nur bis zur ersten erfolgreichen Registrierung verwendbar. Nach Verlassen
der Ansicht steht der Rohwert wie bisher nicht mehr zur Verfügung.
Der Einladungsversand selbst speichert keine Empfängeradresse.
Die beteiligten Mailserver können sie in Warteschlangen und Logs führen.

Für den Spielserver sind `NETGRID_SMTP_HOST`, `NETGRID_SMTP_PORT` und
`NETGRID_SMTP_FROM` gemeinsam zu setzen. Optional bestimmt
`NETGRID_SMTP_BOUNCE` den Umschlagabsender, sonst gilt die Absenderadresse.
`NETGRID_SMTP_USER` und `NETGRID_SMTP_PASSWORD` nur gemeinsam in der
geschützten Laufzeitkonfiguration hinterlegen. Port 465 verwendet direkt
TLS. Auf anderen Ports verlangt der Client STARTTLS, außer bei der
lokalen Übergabe an `127.0.0.1` oder `::1`. Eine unvollständige Einrichtung
bricht den Serverstart mit `invalid_invitation_mail_config` ab.
Die [Beispieleinstellungen für den Mailversand](linux-release-output.md#postfix-für-einladungen)
verwenden den lokalen Postfix ohne SMTP-Passwort.

## E-Mail-Bestätigung und Passwort vergessen

Im Profil `private_internet` mit `invite_only` wählt der Betreiber mit
`NETGRID_ACCOUNT_EMAIL` einen der folgenden Modi.

| Wert | Registrierung | Passwort zurücksetzen |
| --- | --- | --- |
| `off` (Standard) | Nur Spielername und Passwort | Über die Administration |
| `optional` | Mit Einladung Adresse frei wählbar oder **Ohne E-Mail weiter**, ohne Einladung nur Spielername und Passwort. Per Serversteuerung verpflichtend | Mit bestätigter Adresse selbst, sonst über die Administration |
| `required` | Bestätigung vor dem Anlegen des Kontos erforderlich | Mit bestätigter Adresse selbst oder über die Administration |

Bei `optional` kann die [Serversteuerung](closed-beta-player-access.md#konten-plätze-und-partien)
die bestätigte Adresse im laufenden Betrieb zur Pflicht machen.
`accountEmailMode` in der Zugangsrichtlinie nennt den wirksamen Wert.
Ein Moduswechsel löscht keine Adressen. Bestehende Konten behalten Zugang.
In beiden aktiven Modi können sie nachträglich eine Adresse bestätigen.
Die Einladungsmail ist unabhängig von dieser Auswahl konfigurierbar.

Dazu die [Linux-Anmeldung und den Mailversand](linux-release-output.md#postfix-für-einladungen)
gemeinsam aktualisieren. Ein unbekannter Wert oder die Aktivierung ohne
SMTP bzw. außerhalb des Internetprofils bricht den Start ab. Lokal bleibt
die Passwortverwaltung bei der Administration.

- **Registrierung mit E-Mail** – Einladung öffnen, Adresse angeben und den Link in
  der E-Mail innerhalb von 30 Minuten öffnen. Anmeldename, Anzeigename und Passwort
  werden erst dort festgelegt. Die Einladung bleibt bis zur erfolgreichen
  Registrierung verfügbar. Eine neue Versandanforderung nach Ablauf der
  Wartefrist entwertet den vorherigen Bestätigungslink. Bei Versandfehlern
  die ursprüngliche Einladung erneut öffnen.
- **Bestehende Konten** – Die Anmeldung bleibt möglich. Unter **Sicherheit**
  die Adresse und das aktuelle Passwort eingeben und den achtstelligen
  Code innerhalb von 15 Minuten bestätigen. Nach fünf Fehlversuchen ist ein
  neuer Code erforderlich. Eine bestätigte Adresse gehört zu genau einem
  Konto. Die Oberfläche zeigt den Bestätigungsstatus. Ein Adresswechsel
  ist in diesem Ablauf nicht vorgesehen.
- **Passwort vergessen?** – Auf der Anmeldeseite die bestätigte Adresse
  eingeben. Die Antwort bleibt auch bei unbekannten oder gesperrten
  Konten gleich. Nur aktive Konten mit bestätigter Adresse erhalten einen
  einmaligen Link für eine Stunde. Nach dem Passwortwechsel verfallen
  sämtliche offenen Rücksetzlinks und Sitzungen. Die Bestätigungsmail
  enthält kein Passwort. Danach erneut anmelden. Bei fehlendem Zugriff
  auf das Postfach bleibt der Reset durch die Administration möglich.

Die Mail-Links nutzen `NETGRID_WEB_BASE_URL` und `/account-access` mit
einem URL-Fragment. Der Browser entfernt das Fragment und sendet den
Nachweis erst beim Absenden im POST-Body. Das Öffnen eines Links allein
ändert keine Kontodaten. Die deutschsprachige Anmeldeseite und die
Kontomails verwenden denselben SMTP-Dienst wie die Einladungen.

Die Adressen werden in Kleinschreibung mit Konto-ID und Zeitpunkt in
`account_verified_emails` gespeichert. Sie gehören zum eigenen Datenexport
und werden bei der Kontolöschung entfernt. Bestätigungsnachweise liegen
als HMAC zusammen mit der beantragten Adresse nur im Serverprozess.
Nach einem Neustart eine neue Bestätigung anfordern. Rücksetzlinks
verwenden die vorhandene Tabelle `account_reset_tokens`.

Pro Adresse und Zweck gelten mindestens 60 Sekunden Abstand und höchstens
vier Anfragen in einer Stunde, bei der Bestätigung zusätzlich pro Einladung
bzw. Konto. Die Versandgrenzen gelten pro Serverprozess. Das private
Ratenlimit erlaubt zehn POST-Anfragen unter `/api/account/email/` pro
Client und Minute. Eine angenommene Anforderung garantiert keine Zustellung.
Im Serverprotokoll nach `account_email_delivery_failed`,
`account_email_binding_failed` oder `account_password_notification_failed`
suchen. Weitere Zustellhinweise liefert das lokale Postfix-Protokoll.

Passkeys und Zwei-Faktor-Authentisierung sind weiterhin offen.
