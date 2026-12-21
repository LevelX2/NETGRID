# Privaten NETGRID-Diagnoseempfang betreiben

Der Empfang ist ein eigenständiger HTTPS-Prozess und nicht Teil des Spielservers,
des Wartungszugangs oder der GitHub-App. Nicht über die Spiel-Origin routen.
Er braucht weder GitHub-Schlüssel noch Zugriff auf Spielserver-Datenbanken.
Die Einrichtung aktiviert keinen Versand für bestehende Installationen.

Linux ist die geprüfte Plattform für Empfänger und Relay/Outbox des Senders.
Die Dateirechte und Eigentümerprüfung setzen einen POSIX-Dienstbenutzer und
ein Dateisystem mit echten Unix-Modi voraus (`0700` für Verzeichnisse,
`0600` für Diagnose-/Schlüsseldateien). Native Windows-Pfade sind dafür
nicht unterstützt; NTFS-ACLs ersetzen die Prüfungen nicht. Keine
Sicherheitsprüfung für einen lokalen Test abschalten. Falls auf Windows
entwickelt wird, den Test isoliert unter Linux/WSL mit Linux-Dateisystem
statt unter einem eingebundenen Windows-Laufwerk durchführen.

## Empfänger einrichten

- Einen eigenen Linux-Dienstbenutzer, eine dedizierte DNS-Adresse mit dazu
  passendem TLS-Zertifikat und ein nicht öffentliches Datenverzeichnis auf einem
  verschlüsselten Datenträger vorsehen. Der Datenpfad muss absolut sein, der
  Elternpfad vertrauenswürdig und das Verzeichnis dem Dienstbenutzer gehören
  (Modus `0700`). Keine gemeinsame Verwendung mit statischen Dateien,
  Spielserver, Git-Checkout oder einem zweiten Empfängerprozess. Die Ablage hält
  ausschließlich eigenständige Diagnose-Umschläge, keine Spiel-Datenbank.
- Zwei **unabhängige zufällige** Bearer-Werte (mindestens je 32 Zufallsbytes,
  Base64url-kodiert) mit einem etablierten lokalen Werkzeug erzeugen.
  In der Empfängerkonfiguration stehen nur deren SHA-256-Werte als 64
  Kleinbuchstaben/Hex-Zeichen. Die Senderinstallation erhält nur den
  Writer-Wert, die Analysten nur den Analyst-Wert. Werte niemals in URL,
  Kommandozeilenargumente, Shell-Historie, Logs oder Git schreiben.
- Die stabil vereinbarte Empfängerkennung (`[a-z0-9][a-z0-9._-]{0,63}`)
  identisch im Empfänger und beim Sender konfigurieren. Die Anzeige des
  Empfängers im Spiel ist eine getrennte, verständliche Bezeichnung. Ein
  Dienst für einen anderen Empfänger braucht eigene Zugangsdaten, eine eigene
  Empfängerkennung und ein separates Datenverzeichnis.
- Für den Empfänger mit Präfix `NETGRID_DIAG_RECEIVER_` setzen:
  `HOST`, `PORT`, `RECIPIENT`, `STORAGE_DIR`,
  `TLS_CERT_FILE`, `TLS_KEY_FILE`, `WRITER_TOKEN_SHA256`,
  `ANALYST_TOKEN_SHA256`. Das Zertifikat einschließlich Kette und den
  privaten Schlüssel als nur für den Dienst lesbare Dateien bereitstellen.
  Keine TLS-Zertifikatsprüfung deaktivieren. Die Dienstkonfiguration auf die
  minimal erforderliche Netzwerkfreigabe beschränken.
- Start aus dem Projektordner:
  `corepack pnpm --filter @netgrid/server exec tsx src/private-diagnostic-receiver-cli.ts`.
  Der Start erfolgt bewusst separat vom NETGRID-Startskript auf einem
  dedizierten Port. Für einen vorgeschalteten Proxy bei Bedarf ausschließlich
  diesen privaten Diagnosepfad separat routen, Backend-TLS und Hostidentität
  prüfen und Zugangsdaten, Bodies sowie Pfadparameter aus Access-Logs
  ausschließen. Keine CORS-Freigaben für Spielbrowser setzen.
- Optionale Limits: `MAX_BYTES` (8 MiB Standard, höchstens 16 MiB;
  der Sender darf ein niedrigeres Limit haben), `MAX_REPORTS` (128, höchstens
  1024), `REQUESTS_PER_MINUTE` (30, getrennt für Writer und Analyst),
  `RETENTION_MINUTES` (10080/7 Tage, 1 bis 43200/30 Tage).
  Empfangs- und Anzeige-/Aufbewahrungspolitik aufeinander abstimmen.
  Mehrere Sender mit demselben Writer teilen sich im Prozess dessen Limit.
  Die Netzwerkgrenzen beinhalten maximal 32 Verbindungen und 8 parallele
  Requests pro Prozess; ein vorgeschalteter Proxy kann zusätzlich pro
  zulässiger Quelle drosseln. Begrenztes Datenträgerbudget auch für mögliche
  temporäre Dateien einplanen.

## Bericht übertragen und abrufen

- `POST /v1/diagnostics` mit Writer-Authentifizierung,
  `Content-Type: application/json`, `Content-Length`, keiner HTTP-Kompression,
  `X-NETGRID-Recipient` (Empfängerkennung) und `X-NETGRID-SHA256` (SHA-256
  der **exakten** UTF-8-Bytes des Exportes, kleingeschrieben).
  V1 verlangt unverändertes kompaktes Export-JSON von NETGRID, u. a. um
  doppelte Felder zuverlässig abzulehnen.
  Der v1-Umschlag bindet Empfänger, Vorgangsreferenz, eigene Zustellkennung und
  Datenscopes. Nur eine passende Empfangsquittung mit `reference`,
  `deliveryId` und `duplicate` bestätigt die private Ablage.
- Ein manueller Operator-Export kann über denselben HTTPS-Weg eingereicht
  werden. Nicht neu formatieren und unverändert wiederholen, einschließlich
  Zustellkennung. Bei abgerissener Antwort keine neue ID erfinden: identische
  Wiederholung ergibt `200 duplicate=true`, andere Bytes unter derselben
  Zustellkennung einen Konflikt, jeweils solange der Eintrag aufbewahrt wird.
  Neue Meldungen werden nur innerhalb der konfigurierten Haltedauer seit
  der Exportzeit angenommen; höchstens fünf Minuten Vorlauf sind erlaubt.
  Die Uhren auf Sender und Empfänger synchron halten.
  Die tatsächliche private Zustellung ist unabhängig vom öffentlichen Ticket.
- Vom Ticket aus beginnt der berechtigte Analyst mit
  `GET /v1/diagnostics/by-reference/<reference>` und seinem getrennten
  Analyst-Bearer. Für genau diese Vorgangsreferenz enthält die Antwort
  `{reference, deliveries: [{deliveryId, scopes}]}` mit allen noch
  verfügbaren Zustellungen, etwa beiden technischen Berichten und dem
  freigegebenen Spielprotokoll. Kein Senderzugang, keine Senderdatei und
  keine Upload-Quittung nötig. Für eine unbekannte, ungültige oder
  abgelaufene Referenz folgt `404`. Es gibt keine Suche nach Präfix oder
  Auflistung anderer Vorgänge.
- Dann `GET /v1/diagnostics/<deliveryId>` für jede angegebene Zustellung
  mit demselben Analyst-Bearer. Writer können beide Wege nicht lesen.
  Weder eine öffentliche Vorgangsreferenz noch eine Zustellkennung allein
  erlaubt Abruf. Keine öffentlichen Links. Die autorisierte
  Rückgabe enthält die unveränderten Bytes und den bestätigten
  `X-NETGRID-SHA256`. Vor Import die heruntergeladene Datei dagegen
  verifizieren; fachliche Versions-/Replayprüfung erfolgt im lokalen
  Prüfwerkzeug.
- Der Dienst speichert Prüfsumme und genaue Exportbytes im Datenverzeichnis
  unter einer Datei je Zustellkennung. Erfolgreich gespeicherte Dateien haben
  Modus `0600`. Bearbeitungen oder Löschungen im laufenden Betrieb vermeiden.
  Der begrenzte Referenzindex bleibt nur im Speicher und wird bei Neustart
  aus den geprüften Ablagedateien wieder aufgebaut.
  Abgelaufene Dateien werden beim Abruf/Schreiben, bei Neustart und in
  regelmäßigen Intervallen aus der Ablage entfernt. Keine Backups außerhalb
  der gleichen Schutz-/Löschpolitik. Eine vorzeitige Einzelentfernung nimmt
  der Operator bei gestopptem Empfänger ausschließlich an der anhand der
  Quittung eindeutig identifizierten Datei vor; heruntergeladene Kopien und
  Backups gegebenenfalls ebenfalls nach der vereinbarten Frist entfernen.
  Dateilöschung ist keine Garantie für physische Überschreibung auf
  gesnapshotteten oder SSD-Dateisystemen.
- Bei Offboarding zuerst Writer-Zugänge und Routen deaktivieren. Empfänger
  stoppen, die beiden Rollenwerte rotieren beziehungsweise vernichten und
  die private Ablage samt Download-/Sicherungskopien nach der vereinbarten
  Frist entfernen. Analystenexporte niemals in öffentliche Tickets kopieren.

## Isolierte Prüfung

`corepack pnpm exec vitest run apps/server/src/private-diagnostic-receiver.test.ts`
erzeugt kurzlebige synthetische TLS-Testdateien mit OpenSSL und verwendet
ausschließlich dynamische Loopback-Ports und ein temporäres Verzeichnis.
Die Tests sind kein Nachweis für eine Live-Konfiguration oder eine Freigabe
zur Übermittlung echter Spieldaten.
