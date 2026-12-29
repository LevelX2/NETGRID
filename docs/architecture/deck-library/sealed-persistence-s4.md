# Sealed – gemeinsame Begegnungen und Aufbewahrung (S4)

S4 erweitert die [Solo-Partie aus S3](sealed-solo-s3.md) um zwei dauerhaft
angemeldete Accounts und gemeinsame Aufbewahrung vorhandener Constructed-
und Sealed-Begegnungen. Keine Änderung der Engine oder Bot-Entscheidungen.

## Zwei Accounts, ein Poolvorgang

Die private Einladung gilt ab Erstellung sieben Tage. Sie zeigt die
Boostermischung, die gewünschte Anfangsseite und die Bau- und Serienoptionen.
Nur das einladende Konto kann sie vor Annahme zurückziehen. Eigenannahme,
abweichende Einstellungen und die Übernahme eines belegten Platzes sind
ausgeschlossen. Ein abgelaufener oder zurückgezogener Code ist ungültig.

- **Asynchron** reserviert der Server bei Erstellung einen Platz des
  einladenden Kontos und erzeugt beide Pools in derselben SQLite-Transaktion.
  Die erste Person kann sofort mit ihrem Pool bauen, speichern und registrieren.
  Der zweite Pool bleibt privat und ungebunden. Erst bei Annahme belegt der
  Server den Platz des zweiten Kontos, bindet es an diesen Pool und setzt
  für beide die gemeinsame Speicherfrist. Bei fehlendem Platz bleibt die
  Einladung mit allen Entwürfen und Registrierungen bis zum Ablauf bestehen.
  Widerruf oder Ablauf gibt den ersten Platz frei und beendet die Vorbereitung.
- **Synchron** bleiben beide Plätze bis zur Annahme frei. Bei Annahme
  reserviert der Server beide Plätze und erzeugt beide Pools atomar.
  Karten und Bauuhr werden erst beim gemeinsamen Baubeginn freigegeben.

Eine zufällige Anfangsseite wird bei der Zuteilung genau einmal bestimmt.
Nach Annahme sehen beide unter „Meine Spiele“ dieselbe Vorbereitung. Sichtbar
sind der eigene Bestand, eigene Varianten und Registrierungen sowie der
Fertigstatus der Gegenseite. Ein Abbruch der gemeinsamen Bauphase erfordert
beide Zustimmungen.

Erst die zwei gültigen Frozen-Snapshots und **zwei frische ausdrücklich
bestätigte Startwünsche** berechtigen zur Live-Partie. HTTP-Account,
CSRF, Socket-Ready-ID, Anwendungsprobe und Ping/Pong sind an dieselben
Accounts gebunden. Der erste Klick wartet höchstens kurz auf den zweiten;
ein Ersatzsocket, andere Vorbereitung, andere Matchversion/Einstellungen
oder abgelaufene Zustimmung wird nicht als neue Zustimmung gewertet.
Beide freien Accountplätze sind unter gemeinsamer Sperre erneut zu prüfen.
Die tatsächliche Match-ID ist vorher stabil reserviert. Die normale
Matchengine erhält exakt zwei Decks und zwei berechtigte Sitzungen; nur
die eigenen Sitzungstokens werden an jeden Account ausgeliefert. Kein
öffentlicher Einladungslink, kein unbenutztes Standarddeck oder
Gast-Wiederaufnahme. In dieser festen S4-Einzelpartie startet das normale
Live-Spiel nach der gemeinsamen Bestätigung unmittelbar; eine zusätzliche
Countdown-/Serien-/Deckbauzeitphase bleibt außerhalb S4.

## Gemeinsamer Platz und zeitlicher Vertrag

`encounter-storage.ts` ist der gemeinsame Account-SQLite-Ledger. Die
stabile Identität ist Sealed-Session-ID, Constructed-Series-ID oder
Constructed-Match-ID; eine Serie verbraucht je Account nur einen Platz.
Die bestehende technische Einstellung `maxStoredHumanMatchesPerHost`
hat bei kontogebundenen Begegnungen nun die Bedeutung gemeinsamer
Gesamtplätze pro Konto (Standard **5**). Eine PvP-Speicherung belegt bei
beiden Accounts je einen Platz. Sealed behält die reservierten Plätze
während der aktiven Begegnung. Normaler Constructed-Spielstart
benötigt keinen freien Speicherplatz; erst Speicherung prüft erneut den
gemeinsamen Platz und das vorhandene Unterlimit für gespeicherte
Solo-Partien. Technische Altverträge und Gast-Sonderfälle werden nicht
als neue langfristige Account-Zusage ausgegeben.

`consciousStorageDays` ist ein geschützt administrierter ganzzahliger
Tageswert, Standard 100, gültig 1–3650. Die bestehenden technischen
Fristen bleiben getrennt. Die dauerhafte Speicherfrist beginnt im PvP mit der
Annahme und im Solospiel mit der Zuteilung. Bewusste Pause: ab tatsächlicher Zustimmung (Solo nur Mensch,
PvP Anfrage und Annahme) bis zum fest zugesagten Ablauf. Erst echte
Fortsetzung und spätere neue bewusste Pause erzeugen eine neue Zusage.
Öffnen, Bearbeiten, Login, fehlgeschlagene Wiederaufnahme und Neustart
verlängern nichts. Bei bereits zugesagten Fristen bleiben die alten
Werte wirksam, auch nach Grenzsenkung. Bestehende überzählige Speicherstände
werden nicht verdrängt.

Technische Verbindungsabbrüche und Inaktivität behalten die bisherigen
kurzen Rückkehrfristen und die separate kurze Frist bei vollem Speicher.
Ein Browserfenster schließen ist keine Zustimmung. Eine bewusste
Solo-Pause friert auch die Uhr ein; PvP erst nach Annahme. Der aktive
Platz wird frei. Bei voller gemeinsamer Belegung wird eine zusätzliche
bewusste Speicherung ohne Teilzustand abgelehnt. Neue Sealed-Produktion
ist gesperrt. Bereits reservierte Sealed-Begegnungen brauchen keinen
zweiten Gesamtplatz, das Solo-Unterlimit für **gespeicherte** Solo-Partien
gilt weiterhin. „Meine Spiele“ zeigt Gesamtbelegung, Status, Frist und
Ablaufdatum. Beide Accounts können ihre eigene Vorbereitung nach Logout,
Neustart und an einem anderen Tag öffnen.

Beim Öffnen von „Partie bewusst speichern“ gegen den Computer fragt der
Webclient die aktuelle Belegung des Kontos ab. Ist das Solo-Limit erreicht,
zeigt der Dialog die Zahl der gespeicherten Partien und das Limit. Sind nur
die gemeinsamen Plätze voll, prüft er anhand der Match-ID in den eigenen
Sealed-Begegnungen, ob die Partie bereits einen Platz belegt. Bis zur
erfolgreichen Prüfung bleibt die Bestätigung gesperrt. Die Abfrage reserviert
keinen Platz und hält die Uhr nicht an. Beim Speichern prüft der Server erneut.

## Ablauf, Wiederaufnahme und Fehlerfestigkeit

`encounter-match-integration.ts` verbindet Ledger, bestehende
Account-Statistikbindungen und Match-Lifecycle. Der bestehende Wartungs-
lauf (Start und stündlich) prüft Fristablauf unabhängig von der optionalen
Löschung abgeschlossener Spiele. Zusätzlich bei Zugriff und vor einer
Reservierung: absolute UTC-Frist, `now >= expiresAt` ist abgelaufen.
Kein 100-Tage-Timer. Gespeicherte Altpartien werden mit ihrer tatsächlich
versprochenen alten technischen/vereinbarten Frist übernommen.
Die Ledger-Reservierung ist idempotent; Player-/Match-Lock entscheidet
Ablauf gegen Resume und reguläres Spielende. Wertungsfreie Finalisierung
lässt bisherigen Record, Deck-/Pooldaten, Replays, etablierte Resultate
und persönliche Deckkopien bestehen. Es gibt keine automatische
Verdrängung, keinen neuen Wertungseintrag. Eine fehlgeschlagene autoritative
Matchpersistenz kann die vorher reservierte Ledger-Transition exakt
zurücknehmen; ein bereits gespeicherter Erfolg wird nicht zurückgenommen.
Für einen nachweislich vor ursprünglicher Frist gespeicherten
Resume-Commit ist der private `lastStorageResumeAt` entscheidend, nicht
ein späterer gewöhnlicher Spielzug. Die gemeinsame Serien-ID kann bei
normalen Constructed-Folgepartien nur aus dem tatsächlichen Vorgänger
auf den neuen Match-ID-Verweis weitergebunden werden.

Bewusste PvP-Wiederaufnahme verlangt zwei neue ausdrückliche Klicks und
frische bestätigte Accountsocks; Solo einen. Der bisherige kurze
technische Reconnect bleibt unverändert. Normaler accountgebundener
Resume rotiert Sitzungen, und erst die tatsächlich wiederhergestellte
Spielverbindung(en) beenden die Pause und markieren den Ledger aktiv.
Die Spiel-ID, beide privaten Frozen-Snapshots, verdeckte Reihenfolge,
Zufallszustand, Uhr und StateHash bleiben gebunden. Keine stille
Anwendung auf abgelaufene oder anderweitig aktive Partien.

## Serien und gemeinsame Bauzeiten

[Serien und Bauzeiten](sealed-series-s5.md) beschreibt den gemeinsamen
Beginn, die Freigabe der Pools, den Abbruch einer Vorbereitung und die
Vertagung zwischen zwei Spielen. Der Speicherplatz bleibt während der
gesamten Serie an dieselbe Begegnung gebunden.

## Verbindliche Spieleinstellungen (S14)

Neue Vorbereitungen speichern vor der Zuteilung `SealedBuildSettings.play`
im vorhandenen Settings-JSON. Die kanonische Serverprüfung akzeptiert nur
angebotene Trace-Profile, Spieluhren und Kulanz; im Solo die vorhandenen
Corp-Spielbots und optional die administrativ erlaubte detaillierte
Bot-Entscheidungsaufzeichnung. Bei fester menschlicher Corp-Seite entfällt
die Corp-Bot-Auswahl; bei Zufall oder Seitenwechsel bindet sie den Bot für
die Runner-Partien. Der Deckbau-Bot bleibt auf seinen eigenen Pool beschränkt.

Solo beginnt ohne Bau- und Spieluhr; die gewählte Bauuhr startet auf den
eigenen Klick. PvP verwendet standardmäßig die gemeinsame 30-minütige
Bauzeit, alternativ asynchron ohne Frist. Nur aktive Zeit-/Zwischenbau-
und Übernahmewerte werden in neuen Requests übertragen. Gespeicherte
Vorbereitungen behalten das kanonische Format; alte Einladungsfingerprints
bleiben unverändert. Bei PvP werden gemeinsame Spieloptionen vor Annahme
gezeigt, mit dem Rezept im Fingerprint bestätigt und bei der Match-Erzeugung
serverseitig durchgesetzt. Abweichende Eingaben werden abgelehnt. Alte PvP-
Vorbereitungen behalten den bisherigen sichtbaren Vertrag (modernes
Trace-Profil ohne Spieluhr), alte Solo-Vorbereitungen eine explizite
Bot-Auswahl, ohne Constructed-Präferenzen zu übernehmen. Folgepartien
übernehmen die gespeicherten Match-Einstellungen aus ihrem Vorgänger.

Der bisherige Sealed-Start erzeugt nach der beiderseitigen Bestätigung direkt
ein aktives Match ohne Constructed-Startlobby. Deren Countdown wäre hier
wirkungslos, daher gibt es in Sealed keinen Countdown-Regler. Ein Start-
Countdown benötigte einen eigenen beauftragten tatsächlichen Startablauf.
Öffentlichkeit, Zuschauer, freie Seeds, andere Deckquellen, Testaufbau und
Beobachter-/Bot-gegen-Bot-Modi sind keine Sealed-Einstellungen. Lokale
Darstellungspräferenzen bleiben getrennt von den vereinbarten Optionen.
