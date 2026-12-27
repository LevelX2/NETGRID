# Sealed – gemeinsame Begegnungen und Aufbewahrung (S4)

S4 erweitert die [Solo-Partie aus S3](sealed-solo-s3.md) um zwei dauerhaft
angemeldete Accounts und gemeinsame Aufbewahrung vorhandener Constructed-
und Sealed-Begegnungen. Keine Änderung der Engine oder Bot-Entscheidungen.

## Zwei Accounts, ein Poolvorgang

In der vorhandenen Sealed-Startmaske eine PvP-Vorbereitung vorschlagen
und den privaten Einladungscode selbst an den zweiten Menschen weitergeben.
Der Vorschlag enthält nur die Rezeptur und gewählte Anfangsseite, noch
keine Booster, keine Besitzmengen und keine Platzreservierung. Der zweite
angemeldete Account öffnet die konkrete Rezeptur und bestätigt sie
ausdrücklich. Die kurzlebige Einladung (5 Minuten) ist nicht die dauerhafte
Speicherfrist. Anderslautende Rezeptur, Eigenannahme und fremder Account
nach Annahme sind unzulässig.

Die zweite Annahme reserviert beide Kontoplätze und produziert beide
individuellen Pools in **derselben SQLite-Transaktion**. Abbruch bedeutet
weder einen einzelnen reservierten Platz noch eine halbe Zuteilung. Die
Anfangsseite wird bei Los erst jetzt einmalig bestimmt. Anschließend sehen
beide unter „Meine Spiele“ dieselbe Vorbereitung, jeweils nur ihren
eigenen Bestand, Varianten und Registrierungen; vom Gegenüber allein
generischer Fertigstatus. Beide können unabhängig speichern und
registrieren, ohne Online-Präsenz des anderen. Eine alte Einladung
nach beendeter oder übernommener Begegnung eröffnet keinen weiteren Pool.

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
beiden Accounts je einen Platz. Sealed reserviert vor Zuteilung und behält
den Platz während der aktiven Begegnung. Normaler Constructed-Spielstart
benötigt keinen freien Speicherplatz; erst Speicherung prüft erneut den
gemeinsamen Platz und das vorhandene Unterlimit für gespeicherte
Solo-Partien. Technische Altverträge und Gast-Sonderfälle werden nicht
als neue langfristige Account-Zusage ausgegeben.

`consciousStorageDays` ist ein geschützt administrierter ganzzahliger
Tageswert, Standard 100, gültig 1–3650. Die bestehenden technischen
Fristen bleiben getrennt. Dauerhafte Vorbereitung: ab produktionstragender
Zuteilung. Bewusste Pause: ab tatsächlicher Zustimmung (Solo nur Mensch,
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

## Offene Etappe

S5 erweitert diesen stabilen Begegnungs-/Pool-Vertrag um tatsächliche
Sealed-Serien, Seitenwechsel, synchrone Deckbauzeiten, kontrollierte
Folgestarts, Deckwechsel und vereinbarte Vertagung zwischen Spielen.
S4 bereitet diese Identität und gemeinsame Aufbewahrung vor, behauptet
keine Ausführung der S5-Funktionen. Technische Browser-/Benutzertests
und tatsächliche Menschenpartien sind separat von synthetischen
HTTP-/SQLite-/Socket- und UI-Komponentenprüfungen zu bezeichnen.
