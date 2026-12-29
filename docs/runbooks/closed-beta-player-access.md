# Internet-Beta – Spielzugang und Serverübersicht

Im Profil `private_internet` signalisiert `/api/account/access-policy` über
`betaAdmissionEnabled` die Platzvergabe der Beta. Die Kopfzeile verwendet diese Angabe auch für Spieler ohne Zugriff
auf den administrativen Endpunkt `/health`. Im LAN gelten die lokalen
Zugangsregeln. Die [Serverübersicht](../architecture/live-match/server-overview.md)
ist in beiden Betriebsarten verfügbar.

## Konten, Plätze und Partien

Die Kontoanmeldung bleibt beim Verlust des Spielerplatzes erhalten.
In der **Serversteuerung** legt der Admin drei Einstellungen fest.

- **Registrierung zulassen** steuert die Kontoanlage insgesamt. Bei einer
  Sperre sind direkte Kontoanlage, Einlösen von Einladungen,
  Anfordern von Bestätigungslinks und Aktivierung per Link gesperrt.
- **Registrierung ohne Einladung erlauben** ist bei Neuinstallation und
  Übernahme eines älteren Serverstands aus. Zum Öffnen beide Schalter
  einschalten und speichern. Nur den zweiten Schalter ausschalten, um
  wieder ausschließlich Einladungen anzunehmen. Bestehende Konten und
  die Passwortwiederherstellung bleiben davon unabhängig.
- **Registrierung ohne E-Mail-Adresse erlauben** ist standardmäßig an.
  Ausgeschaltet brauchen neue Konten eine bestätigte Adresse, mit und ohne
  Einladung, wie bei `NETGRID_ACCOUNT_EMAIL=required`. Der Schalter
  wirkt sofort und ist nur bei `NETGRID_ACCOUNT_EMAIL=optional` bedienbar.
  Ohne Kontomails (`off`) lehnt der Server das Ausschalten ab, und
  `required` lässt sich in der Oberfläche nicht lockern.

Für eine offene Registrierung mit Pflichtadresse die ersten beiden Schalter
ein- und den dritten ausschalten. **Registrieren** fragt dann nur die
E-Mail-Adresse ab. Namen und Passwort legt der Spieler über den zugesandten
Link fest, der 30 Minuten gilt. Erst dabei entsteht das Konto. Jede Adresse
gehört zu höchstens einem Konto und dient der Passwortwiederherstellung.

Ist die Adresse freigestellt, öffnet **Registrieren** das Formular
für Anmeldename, Anzeigename und Passwort. Der Server legt ein gewöhnliches
Spielerkonto an und meldet es an. Bei optionaler E-Mail kann der Spieler
später unter **Sicherheit** eine Adresse für die Wiederherstellung bestätigen.
Siehe [Kontozugang](account-alpha-operations.md#sicherheitsverhalten).

Unter **Rechtliches** veröffentlicht der Admin ein Impressum sowie
Datenschutzerklärung und Nutzungsbedingungen auf Deutsch, Englisch und
Französisch als Klartext. Sind Nutzungsbedingungen hinterlegt, nennt und
verlinkt sie die Anmeldeseite überall dort, wo ein Konto entsteht. Der Server
speichert keine Zustimmung je Konto. Bestehende Konten müssen die Betreiber
selbst informieren.
Spieler sehen ihre Sprache, ersatzweise eine vorhandene andere Fassung.
Sie stehen ohne Anmeldung auf der Anmeldeseite, außerdem auf der Warteseite und
in den Optionen. Zeilen mit `## ` am Anfang werden Überschriften, HTML wird
als Text angezeigt. Ohne Text entfällt der Link. Der Server liefert
die Texte als `legalPages` in der öffentlichen Zugangsrichtlinie aus. Eine
Kopie außerhalb des Servers aufbewahren, denn die Spielersicherung enthält sie
nicht. Siehe [Vorlagen](datenschutz-vorlage.md). **Über NETGRID** steht in jeder
Betriebsart in den Optionen. Seine Texte liegen in den Sprachdateien und in
`access.js`. Ein Test hält beide gleich.

Die Liste der **Spielerkonten** zeigt Administratoren die bestätigte
E-Mail-Adresse und findet Konten auch darüber. Unbestätigte Adressen werden
nicht gespeichert.

Die Anzahl registrierter Konten ist unabhängig vom Platzlimit.
Ein eingeloggtes Konto kann einen Platz anfordern. Bei Vollbelegung wird
genau ein privater Warteeintrag je Konto erzeugt. Eine priorisierte
Gruppe hat Vorrang. Innerhalb jeder Gruppe zählt die Ankunftszeit.
Ausstehende Angebote werden als reservierte Kapazität gewertet. Ein
Angebot geht exklusiv an ein Konto und läuft standardmäßig nach 90
Sekunden ab. Priorität gibt keine Verwaltungsrechte.

Ein Konto verbindet mehrere Tabs und Geräte mit demselben Platz. Eine
ausdrückliche Abmeldung auf dem letzten verbundenen Gerät gibt den Platz
sofort frei. Bei einem Verbindungsabbruch bleiben der Platz oder die Position
in der Warteschlange standardmäßig fünf Minuten reserviert. Für ein bereits
erteiltes Angebot gilt weiter dessen eigene Frist. Die Platzreservierung ist
unabhängig vom Lobby- oder Serienwiederanschluss. Der dokumentierte spätere
Spieltermin darf den Platz bei bestehender Zuordnung halten. Ein
Platzverlust entfernt weder Partie noch Kontoanmeldung. Im Menü beträgt
die Warnschwelle 13 Minuten und die Freigabe 15 Minuten, in einer
KI-Partie 20 bzw. 25 Minuten. Hintergrundabrufe sind Verbindungsbelege
und zählen nicht als Bedienung. In einer laufenden Partie zwischen
Menschen gelten die bestehenden Spielfristen ohne Menü-Inaktivitätsgrenze.
Die Wartelobby zählt bis zum tatsächlichen Start als Menü. Währenddessen
kann der Spieler eine private KI-Partie öffnen. Beim Start der Partie
gegen einen Menschen wechselt der aktive Platz zu dieser Partie. Das
Übungsspiel bleibt später über „Meine Spiele“ erreichbar. Nach einem
Seitenwechsel in der Serie bestimmt die neue Spielart die Inaktivitätsfrist.

## Warteraum

Bei der ersten Anmeldung im Tab fordert ein Spielerkonto automatisch einen
Platz an, wenn der Zutritt offen ist. Admins starten den Spielzugang selbst.
Ohne Platz zeigt die App den Warteraum mit Profil, Abmeldung und gegebenenfalls
dem Backend-Link. Erst mit Platz startet die Spieloberfläche einschließlich
Partielisten und Wiederverbindung. Bei Platzverlust pausiert sie und behält
lokale Entwürfe im geöffneten Tab. Der Wiedereinstieg erfolgt per Knopfdruck.

Der Warteraum zeigt die eigene Position und die Zahl der vorher Wartenden.
Angebote müssen vor Ablauf der angezeigten Restzeit angenommen werden.
Eine automatische Abfrage startet frühestens 15 Sekunden nach der letzten
Antwort. Der Client sendet bei `presence` an `/api/account/beta` die Felder
`waitingRoom` und, wenn vorhanden, `knownRevision`. Ohne Änderung kommen nur
`unchanged` und `serverTime` zurück. Die Restzeit zählt lokal weiter.
Eine neue Servermeldung ändert ebenfalls die Revision. Das Lebenszeichen
im Warteraum gilt 45 Sekunden. Damit darf eine Abfrage ausfallen.
Bedienung, Rückkehr aus dem Seiten-Cache und Abmeldung wirken sofort.
Die getrennte Sitzungsprüfung und die Prüfung auf geplante Serverupdates
bleiben aktiv. Die normale Platzprüfung nach dem Einlass läuft alle vier Sekunden.

## Administration

Ein Passwort-Admin kann sich auch bei Vollbelegung anmelden und
verwalten. Wenn er spielt, braucht er einen Platz wie andere Konten.
Unter Administration werden registrierte und angemeldete Konten getrennt
gezählt. Belegte Plätze bestehen aus verbundenen Plätzen und für die Rückkehr
reservierten Plätzen. Offene Angebote binden zusätzlich Kapazität. Die
Warteschlange zählt nur Konten ohne Angebot. Die öffentliche Kopfzeile zählt
verbundene Spieler mit kurzer Toleranz bei Verbindungsabbrüchen. Die Anzeige
enthält weder Wartende noch die Anzahl angemeldeter Konten.
Kapazität, Annahmefrist,
Trennungsfrist und Inaktivitätsgrenzen sind änderbar. Eine Kapazitätssenkung
entzieht keinen vorhandenen Platz und kein gültiges Angebot. Registrierung,
Spielzutritt und Start neuer Partien sind getrennt steuerbar. Der Schalter
„KI gegen KI zulassen“ ist zunächst eingeschaltet. Ausgeschaltet verschwindet die
Spielart aus dem Startmenü, und der Server lehnt neue Partien, Neuauflagen und
weitere Serienspiele dieser Art ab. Bei gespeicherter Auswahl „KI gegen KI“
zeigt das Startmenü dann „Mensch gegen KI“ als ausgewählte Spielart.
Laufende Partien bleiben fortsetzbar.

„Gleichzeitige KI-Partien“ begrenzt neue Partien mit KI, Mensch gegen KI und
KI gegen KI zusammen. Ein leeres Feld bedeutet unbegrenzt und ist die
Voreinstellung, 0 lässt keine neuen zu. Änderungen gelten sofort. Bei erreichter
Grenze sperrt das Startmenü den Start mit einem Hinweis, und der Server lehnt neue
Partien und Neuauflagen ab. Partien zwischen Menschen sind nicht betroffen.
Diese Grenze sperrt weder weitere Spiele einer begonnenen Serie noch die
Rückkehr in eine laufende Partie. Dadurch oder nach dem Senken der Grenze können vorübergehend
mehr KI-Partien laufen. Angerechnet werden nur Partien von Konten mit Spielerplatz.
Verlassene Partien geben ihren Anteil deshalb mit dem Platz frei.
Die technische Rückkehrfrist einer unterbrochenen Mensch-gegen-KI-Partie reserviert keinen Platz und verlängert weder die
Inaktivitäts- noch die Sitzplatzfrist. Nach wertungsfreiem Spielende wird
die Partiebindung wie bei anderen terminalen Matches freigegeben. Der Server
reserviert den Anteil schon während des Erstellens, damit gleichzeitige Starts
die Grenze nicht überschreiten. Bei KI gegen KI bleibt die Zuordnung des
letzten beendeten Spiels zum beobachtenden Konto für Serienspiel und Neuauflage
erhalten. Dafür wird kein KI-Platz belegt.

„Auslaufen“ verhindert neue Partien. Bestehende Partien bleiben fortsetzbar.
„Geschlossen“ sperrt den Spielzugang. Die Verwaltung bleibt erreichbar.
Ankündigungen lösen von sich aus weder einen Neustart noch eine Wertung aus.

Unter „Kennzeichnung in der Kopfzeile“ steht der Veröffentlichungsstand des
laufenden Servers. Automatisch sucht der Server beim Start und danach alle sechs
Stunden das veröffentlichte GitHub-Release `v1.0.<Build>`. Zeigt dessen Tag auf
den vollständigen laufenden Commit, erscheint bei einer Vorabversion „Beta“
und bei einer regulären Veröffentlichung „Stabil“. Ohne passendes Release
erscheint „Entwicklungsstand“. Wird ein Build nachträglich zum stabilen Release,
übernimmt die nächste Prüfung das ohne Neustart. Ist GitHub nicht erreichbar,
bleibt das letzte Ergebnis stehen. Der Server versucht es alle zehn Minuten
erneut. Eine Auswahl von Hand gilt
sofort und ist an Buildnummer und Commit gebunden. Nach einem Update entscheidet
wieder GitHub. Offene Seiten zeigen eine Änderung nach dem Neuladen.

Kontonotizen und Priorität sind private Verwaltungsdaten. Platzfreigabe,
Sitzungswiderruf und Kontosperre sind getrennte Aktionen. Die vorhandenen
Einladungsnotizen werden nicht überschrieben. Die additiven Tabellen
`beta_account_administration` und `beta_runtime_state` liegen in der
bereits konfigurierten Account-SQLite und sind von deren üblichen
Sicherungsschritten umfasst. Der prozessweite Spielzugangsregler ist für
einen Spielserver pro dieser Zuständigkeit ausgelegt; mehrere Serverprozesse
gegen dieselbe Zustandsdatei sind kein unterstütztes Skalierungsmodell.

Die bestehende VPS-Messdatenbank wird nur lesend verwendet. Leere oder
nicht vorhandene Daten bleiben als Lücke sichtbar. Der Messzeitpunkt ist
nicht der Zeitpunkt der Anzeige. Die bestehende Update-Anzeige und ihre
Zeitquelle bleiben maßgeblich; manuelle Meldungen können unabhängig von
einem Update-Dienst erstellt oder zurückgenommen werden.

## Prüfgrenze

Synthetische Konten und isolierte Datenbanken/Ports prüfen die Vergabelogik,
nicht den VPS-Durchsatz. Private Testanmeldungen, Spielstände, lokale
Zugangsdaten und Messhistorie werden nicht mitgeliefert. Vor Installation
mit produktiven Daten den tatsächlich ausgelieferten Build und die
Betriebsprofile getrennt lokal prüfen. Weitere Hinweise:
[Serverübersicht](../architecture/live-match/server-overview.md).

Der GitHub-Updatekatalog und der Download sind ausschließlich für
Passwort-Administratoren bestimmt; Änderungen erfordern CSRF-Schutz.
Spielende erhalten weiterhin nur die gefilterte Ankündigung und den
bestehenden Countdown. Ein vorbereiteter Download ändert weder Platzvergabe
noch Warteschlange, Inaktivitätsregeln oder laufende Partien.

## Spielunterbrechungen und gespeicherte Partien

Unter „Spielunterbrechungen“ in der Administration die Werte für neue
Unterbrechungen und Speicherzusagen einstellen. Die [Spielerverwaltung](../architecture/live-match/spielerverwaltung.md#fristen-und-kapazitäten)
erklärt die Vorgaben. Bereits zugesagte Fristen bleiben bestehen.
Eine Senkung der Grenzen verdrängt keine gespeicherte Begegnung.

1. Technische Zeiten in Sekunden eingeben. Die API verwendet Millisekunden.
   Die Obergrenze beträgt sieben Tage. Für die bewusste Aufbewahrung
   gelten 1 bis 3650 ganze Tage, für die drei Kontogrenzen jeweils 1 bis 100.
2. Die Ausblendung muss vor dem Ende der KI-Vorbereitung, dem freiwilligen
   Abbruch und dem Ende der kurzen Rückkehrfrist liegen. Die KI-Frist vor
   der ersten regulären Aktion darf höchstens so lang sein wie danach.
   Bei zwei Menschen müssen Abbruchrecht und kurze Rückkehrfrist jeweils
   vor dem Ende der regulären Rückkehrfrist liegen.
3. Die Warnung vor Inaktivität muss vor der Unterbrechung liegen. Auch die
   [separaten Platzfristen](#konten-plätze-und-partien) prüfen. Wer gegen den
   Computer spielt, kann den Spielerplatz bereits vor der Warnung für eine
   ausstehende Entscheidung verlieren.
4. Nach dem Speichern die Verwaltung erneut öffnen und die Werte prüfen.
   Bei einer neuen Unterbrechung in „Meine Spiele“ den angezeigten Termin
   und die Belegung mit der Konfiguration vergleichen.

Der [Server](../../apps/server/src/match-interruption-policy.ts) prüft
Werte und Reihenfolge. Die persönliche Liste liefert die gemeinsame Belegung
über `capacity.storedEncounters`. Vor dem Start einer Constructed-Partie
fragt der Gastgeber die Belegung erneut ab. Bei vollem Speicher erscheint
ein Hinweis. Für Sealed gilt die [Reservierung bei Zuteilung oder Annahme](../architecture/live-match/encounter-storage.md#wann-gilt-eine-zusage).

Bei Updates blockieren aktive Partien und laufende Übergaben die normale
Launcher-Freigabe. Vollständig gespeicherte Begegnungen bleiben fortsetzbar,
ohne die Freigabe zu blockieren. Offline-Kopie und Wiederherstellungsinventar
müssen alle nicht beendeten Spielstände mit Kontobindungen, Uhr, Fristen,
Aktionen und Zustands-Hash enthalten.

## Bekannter alter Chronikzähler: gezielte Datenreparatur

Frühe gespeicherte Chroniken zählten erfolgreiche Runs beim ersten Zugriff
(`access_card` mit `accessIndex: 0`). Der aktuelle Vertrag zählt ausschließlich
`runBecameSuccessful: true`. Alte abgeleitete Präfixzähler können deshalb beim
vollständigen Load als inkonsistente Ereignisfortsetzung auffallen.

`scripts/repair-legacy-public-event-history.ts` repariert ausdrücklich
ausgewählte Partien nach diesem einen bekannten alten Zählvertrag. Zunächst
ohne Schreiboption den Plan prüfen:

```powershell
node --import tsx scripts/repair-legacy-public-event-history.ts --database <absolute-sqlite-path> --match <match-id>
```

Nur bei einem entsprechenden Reparaturauftrag anschließend dieselbe Auswahl
mit `--write --backup <neuer-absoluter-sicherungspfad>` ausführen. Die
vollständige SQLite-Sicherung wird vor der Transaktion erstellt. Eine
zwischenzeitliche Änderung der ausgewählten Partie bricht den Schreibvorgang
ab. Das Werkzeug schreibt ausschließlich deren abgeleitete `history_json`-
Felder neu aus den vorhandenen öffentlichen Ereignissen. Die Runzähler
folgen danach den tatsächlich gespeicherten Erfolgsmarkern; fehlende frühere
Marker werden nicht erfunden. Rohereignisse, Spielzustände, Hashes,
Kontobindungen, Ergebnisse und zugesagte Wiederaufnahmefristen bleiben
unverändert. Andersartige beschädigte Chroniken werden abgelehnt.

Danach vollständigen Load und unveränderte Spielzustände gegen die Sicherung
prüfen. Ein bereits gescheiterter alter Serverprozess benötigt einen
kontrollierten Neustart über den normalen Startpfad. Seine abgelehnte
Start-Promise kann durch eine Datenreparatur allein nicht wieder erfolgreich
werden. Keine Fristen verlängern, Gastpartien keinem Konto nachträglich
zuordnen und bestehende Spieleraktionen nicht für die Prüfung nachspielen.
