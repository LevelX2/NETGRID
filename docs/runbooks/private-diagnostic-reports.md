# Private NETGRID-Diagnosen: Sender, Abnahme und Offline-Replay

Dieser Weg ist vom öffentlichen Issue-Reporter, dessen GitHub-Berechtigungen
und vom Wartungszugang unabhängig. Er ist standardmäßig aus. Nur isoliert mit
synthetischen Spielständen prüfen. Für einen echten Anschluss muss der
Betreiber den Empfänger und die Aufbewahrung gesondert freigeben. Ein
Fremdserver braucht weder Zugang zur NETGRID-GitHub-App noch Zugriff auf einen
NETGRID-VPS oder dessen Spiel-Datenbank. Es gibt keinen Browser-Abruf von
Diagnosedaten oder verdeckten Spielinhalten.

## Sender einrichten

1. Privates, absolutes Verzeichnis am Spielserver vorsehen. Es gehört dem
   Spielserverdienst und hat Modus 0700; kein Symlink, keine statische
   Dateifreigabe, nicht in Release oder Git. Auch lokale Wiederholungsdateien
   sind vertraulich und sollen auf einem verschlüsselten Laufwerk liegen.
2. Optionalen Empfang separat nach
   [Privater Diagnoseempfang](private-diagnostic-receiver.md) konfigurieren.
   Keine gemeinsame Origin mit dem Spiel. Die Empfängerkennung muss zu
   genau einer Betreiberorganisation und genau einem vorgesehenen Diagnoseweg
   gehören. Voraussetzung: gültiges HTTPS-Zertifikat und passende
   getrennte Rollenwerte.
3. Am Sender explizit setzen: `NETGRID_PRIVATE_DIAGNOSTICS=enabled`,
   `NETGRID_DIAGNOSTIC_RECIPIENT_ID` (vereinbarte slug-Kennung),
   `NETGRID_DIAGNOSTIC_RECIPIENT_LABEL` (Verständnisname),
   `NETGRID_DIAGNOSTIC_OUTBOX` (das private Verzeichnis) und optional
   `NETGRID_DIAGNOSTIC_RETENTION_DAYS` (1–30, Standard 7, zum Empfänger
   passend). Kein Schlüssel im Webclient. Für Versand zusätzlich
   `NETGRID_DIAGNOSTIC_ENDPOINT=https://<empfaenger>/v1/diagnostics` und
   `NETGRID_DIAGNOSTIC_WRITER_FILE` (nur für den Dienst lesbare,
   nicht mit Git versionierte Datei). Sind beide weggelassen, ist der
   Modus manueller Operator-Export. Keine Weiterleitungen, kein TLS-Bypass.
4. Eine authentifizierte Spielperson öffnet den Dialog. Technische Diagnose,
   vollständiges Spielprotokoll und öffentlicher Text sind getrennte,
   standardmäßig nicht erteilte Freigaben. Ohne private Freigabe bleibt
   der alte öffentliche Ablauf möglich. Ohne GitHub-Konfiguration ist
   der private Dialog weiterhin nutzbar. Anonyme Gäste und Spielsitze
   ohne belastbare Konto/Sitz-Zuordnung können keine vollen Daten freigeben.
   Mensch gegen KI benötigt den menschlichen Sitz, Mensch gegen Mensch
   beide Konten derselben stabilen Sitzzuordnung, derselben Partie und
   desselben Zustands sowie Empfängers. Der jeweils zweite Spieler öffnet
   seinen eigenen Dialog für denselben eingefrorenen Vorfall; die Referenz
   allein ersetzt keine Anmeldung, keinen Sitz und keine Freigabe.

## Was übertragen wird

- Technisch: positive Feldliste mit UTC-Zeit, Oberfläche, Sprache,
  Gerätegruppe, Verbindung, gegebenenfalls geprüften Zustandsversionen
  und sicherer Fehlerklasse. Kein Standort, keine IP, kein Rohfehler oder
  Log, kein personenbezogener Kontodatensatz.
- Vollständig: unter anderem Deckkarten, Hände und verdeckte Zonen,
  Engine-Zustand, Seed und Zufallsverlauf sowie die gebundene Folge
  bestätigter Befehle/Ereignisse. Falls vorhanden enthält der Umschlag die
  getrennt gespeicherte gescheiterte AI-Auswahl mit Phase, Diagnoseklasse,
  legalen Angeboten, Planbindungen und gespeicherten Bewertungen. Nicht
  aufgezeichnete oder aus Replay rekonstruierte Teile sind ausdrücklich
  markiert. Fehlgeschlagene Versuche erscheinen nicht als ausgeführte Züge
  in der Chronik. Der Bericht hält weder die Partie an noch setzt er ihre
  Uhr zurück. Die Aufzeichnung bleibt intern; Browser erhalten nur
  Umfang, Empfänger, Referenz und Status.
- Der öffentliche Issue-Entwurf enthält den separat bestätigten Text und
  eng begrenzte geprüfte Fakten. Die zufällige Vorgangsreferenz ist kein
  Dublettenhash, kein Matchschlüssel und kein Leseschlüssel. Automatische
  und manuelle Meldung können sie teilen. Vorhandene Raten- und
  Dublettenregeln bleiben aktiv; unterdrückte alte Tickets werden nicht
  nachträglich umgeschrieben. Ein privater Status ist die belegte
  Momentaufnahme beim jeweiligen öffentlichen Ticket. Keine Rohdaten,
  Abruflinks oder privaten Anhänge im Tracker.

## Wiederholung, Export und Löschung

Die Vorschau bindet den aktuellen Spielverlauf und die Versionen für 15 Minuten
(bis zu 48 offene Vorgänge im Einwilligungspuffer). Matchwechsel,
geänderte Version oder Empfängerbindung erfordern eine neue Freigabe; ein
Reconnect zum selben unveränderten Zugverlauf kann nach erneuter Sitzprüfung
akzeptiert werden. Undo macht alte Freigaben für den geänderten Verlauf
unbrauchbar. Bei ausstehender Zustimmung zieht **Widerrufen** die noch nicht
ausgelieferte eigene Freigabe zurück. Beim erneuten Öffnen ist eine eigene
noch ausstehende Vollfreigabe erkennbar, unabhängig vom Status der Partie und
ohne die Auswahlfelder erneut anzukreuzen. Beim Senden ausschließlich
technischer Daten wird eine eigene ausstehende Vollfreigabe zuerst aufgehoben.
Ein Vollbericht benötigt danach eine neue ausdrückliche Zustimmung. Für
bereits begonnene oder erfolgte Übergaben bestätigt der Dialog keinen
Widerruf: Der Spielbrowser kann Daten nicht vom Empfänger oder vom
autorisierten Betreiber zurückholen. Bei gemischtem Umfang weist der Dialog
pro Berichtsteil den tatsächlichen Stand aus.

Der Sender speichert die einmal gewählten Bytes/Zustellkennung lokal geschützt
(`relay-*.json`) und benutzt sie bei einer unbestätigten Antwort erneut.
Ein Restart sendet nichts von selbst; neue passende Freigaben sind erforderlich.
Der manuelle Modus schreibt zusätzlich ein freigegebenes `<Zustell-UUID>.json`
in die geschützte Ablage. Nur dieses Dossier nach privater Berechtigungsprüfung
kopieren, nie `relay-*.json` oder die ganze Ablage verteilen. Es gibt keinen
Spieler-Download. Der Sender bereinigt nur eigene abgelaufene reguläre
Berichtsdateien; den nachgelagerten Empfang und etwaige Kopien getrennt nach
[Empfangs-Betriebsanleitung](private-diagnostic-receiver.md) bereinigen.
Aktive/noch nicht freigegebene Berichte werden nicht automatisch versendet.
Die Quelle ist auf 4 MiB je Umschlag und 64 nicht abgelaufene Ablagedateien
begrenzt; größere/ältere oder nicht beweisbare Bestandteile werden
ausgewiesen, nicht stillschweigend ersetzt.

## Offline-Import und lokale Abnahme

1. Eine **synthetische** Partie auf der Quellinstallation spielen und einen
   kontrollierten KI-Abbruch auslösen. Im Server die Vorgangsreferenz ohne
   Spielinhalte vergleichen. Später denselben Vorfall mit der eigenen
   Anmeldung melden. Für Mensch gegen Mensch beide Seiten und einen
   Widerruf vor Empfang nachstellen. Fremde Sitzbindung, geänderten Stand
   und bestehende private Sperren gezielt prüfen.
2. Als autorisierte Analyseperson nur die Vorgangsreferenz aus dem Ticket
   verwenden: Am getrennten Linux-HTTPS-Empfang
   `GET /v1/diagnostics/by-reference/<vorgangsreferenz>` mit dem
   Analystenzugang abfragen. Die Antwort enthält gebundene Zustellkennungen
   und Umfänge, keine Spielinhalte. Danach jede benötigte Zustellung einzeln
   abrufen und deren SHA-256 beim lokalen Speichern vergleichen. Senderablage
   und Writer-Zugang sind für die Analyse nicht erforderlich. Der öffentliche
   Issue ist unabhängig davon; ein Quittungs- oder Netzwerkfehler führt
   nicht zu vermeintlichem Erfolg oder einem neuen automatisch erzeugten Ticket.
3. Auf exakt passendem Code-/Regelstand im Git-Checkout ausführen:

   ```sh
   node --import tsx apps/server/src/private-diagnostic-local-cli.ts <privater-bericht.json> <empfaenger-id>
   ```

   Exit 0: Wiedergabe verifiziert oder technischer Umfang ohne Spielinhalt.
   Exit 1: ungültig. Exit 2: unvollständig oder kein kompatibler lokaler Build.
   Die CLI zeigt Status, Belegarten und Replaygrenze, nicht die Spielgeheimnisse.
   Der fehlgeschlagene Schritt ist eine getrennte Beobachtung, wird nicht
   in den bestätigten Pfad eingefügt und nicht automatisch erneut gespielt.
   Für Detailanalyse die geschützte Datei lokal öffnen. Keine Ausgabe,
   keine Screenshots und keine Exportdatei im öffentlichen Tracker ablegen.
4. Reconnect, Undo, Matchwechsel, Netzwerkabbruch, Retry mit gleicher
   Zustellkennung, falschen Empfänger, Fristablauf und unberechtigten Abruf
   isoliert abprüfen; Player- und Public-Antworten auf zulässige Felder
   kontrollieren. Danach übernehmen, nicht durch einen Test automatisch
   Produktivzugriff aktivieren.

Der native Vollreplay-Nachweis setzt den tatsächlich aufgezeichneten
initialen Zustand und lückenlosen bestätigten Verlauf voraus. Bei
älteren oder reduzierten Aufzeichnungen kann ein Zustand prüfbar sein,
ohne dass die ganze Wiedergabe autoritativ belegt ist. Die Aufzeichnung
ist pro Vorfall auf 1,5 MB, im Speicher auf 12 MB/64 Einträge und auf
höchstens 4000 bestätigte Ereignisse begrenzt. Private Debugdetails zum
Versuch werden nur aus vorhandenen strukturierten Daten übernommen.


Die isolierten HTTP- und Empfangstests benötigen für die geschützte Ablage
POSIX-Dateirechte und `getuid`; die HTTPS-Fälle verwenden kurzlebige
synthetische OpenSSL-Zertifikate. Nicht unterstützte Plattformen überspringen
die betreffenden Fälle, statt sie als bestanden zu werten. Der Linux-Test
erzwingt einen echten Belegungsfehler beim Start und einen Teilfehler nach
Listener- und Vertrauensaufbau. In beiden Fällen bleiben weder Testdateien
noch ein eigener offener Listener oder geänderte vertrauenswürdige
Zertifikate zurück.
