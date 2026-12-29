# Gemeinsame Speicherung von Constructed und Sealed

Dieser Vertrag beschreibt die kontogebundene Aufbewahrung und das
Zusammenspiel von Konto- und Matchdatenbank in beiden Spielmodi. Für
Einladung, Zeitpunkt der Poolzuteilung, Freigabe und Serienablauf gilt
[SEALD 1](../deck-modes/sealed/sealed.md#start-und-einladung).

## Welche Identität belegt den Platz?

Die [Platzverwaltung](../../../apps/server/src/encounter-storage.ts) führt
die Belegung in der Account-SQLite-Datenbank. Sie identifiziert die
Begegnung anhand der Sealed-Session-ID, der Constructed-Serien-ID oder
der einzelnen Constructed-Match-ID. Die aktuelle Match-ID kann innerhalb
einer Serie wechseln. Die Reservierung bleibt dieselbe.

Die [Unterbrechungsrichtlinie](../../../apps/server/src/match-interruption-policy.ts)
trennt die Grenzen für aktive und gespeicherte Begegnungen.

| Einstellung | Vorgabe | Reichweite |
| --- | ---: | --- |
| `maxActiveMatchesPerAccount` | 1 | Aktive Partien je Konto |
| `maxStoredHumanMatchesPerHost` | 5 | Gemeinsame Speicherplätze je Konto, bei zwei Konten je ein Platz |
| `maxStoredAiMatchesPerAccount` | 1 | Zusätzliches Limit innerhalb der gemeinsamen Plätze für gespeicherte Solopartien |
| `consciousStorageDays` | 100 | Administrativ einstellbare Dauer in ganzen Tagen von 1 bis 3650 |

Eine aktive Constructed-Partie belegt zunächst keinen Speicherplatz.
Ein Platz wird beim bewussten Speichern oder für eine gespeicherte technische
Unterbrechung benötigt. Den Ablauf [bei vollem Speicher](spielerverwaltung.md#wenn-alle-fünf-speicherplätze-belegt-sind)
beschreibt die Spielerverwaltung.
Sealed behält die Reservierung während der aktiven Begegnung. Der
Speicherdialog gegen den Computer prüft das Solo-Limit und die gemeinsame
Belegung. Bei voller Belegung erkennt er anhand der Match-ID, ob ein
eigener Sealed-Platz bereits dazugehört. Bis zur erfolgreichen Prüfung
bleibt die Bestätigung gesperrt. Die Abfrage reserviert nichts und hält
die Uhr nicht an. Beim Speichern prüft der Server die Grenzen erneut.

## Wann gilt eine Zusage?

Für Sealed beginnt die Aufbewahrung bei Solo-Zuteilung oder Annahme der
privaten Einladung. Eine bewusste Pause wird mit der letzten erforderlichen
Zustimmung wirksam. Erst dann hält die Spieluhr an und der aktive Platz
wird frei. Dieselbe Anfrage darf keine neue Zusage erzeugen. Das setzt eine
tatsächliche Fortsetzung und ein späteres erneutes Speichern voraus.
Bereits zugesagte Fristen gelten auch bei geänderten Einstellungen.
Bestehende überzählige Speicherstände werden nicht verdrängt.

Technische Verbindungsabbrüche, Inaktivität und die kurze Rückkehrfrist
bei vollem Speicher folgen ihren eigenen Einstellungen. Für Gäste entsteht
keine dauerhafte Kontozusage.

## Ablauf und Wiederanlauf

Die [Matchanbindung](../../../apps/server/src/encounter-match-integration.ts)
koordiniert Platzverwaltung, Kontobindungen und gespeicherten Spielzustand.

1. Bei Start, stündlich, beim Zugriff und vor einer Reservierung die absolute
   UTC-Frist auswerten. Bei `now >= expiresAt` ist sie abgelaufen. Der
   Wartungslauf ist unabhängig von der optionalen Löschung beendeter Spiele.
2. Ablauf, Wiederaufnahme und Spielende unter den zugehörigen Konto- und
   Matchsperren entscheiden. Scheitert die Speicherung des Matchstands, kann
   die vorher reservierte Änderung der Belegung zurückgenommen werden.
   Ein bereits gespeicherter Erfolg bleibt wirksam.
3. Bei Wiederaufnahme nach bewusster Pause die Zustimmung aller beteiligten
   Menschen und frische bestätigte Kontoverbindungen verlangen. Die
   Sitzungen werden erneuert. Erst bei tatsächlicher Wiederherstellung
   wieder aktiv setzen. Für eine rechtzeitig gespeicherte Wiederaufnahme
   zählt der private Wert `lastStorageResumeAt`. Ein späterer Spielzug
   belegt keine rechtzeitige Wiederaufnahme.
4. Bei Fristablauf die Begegnung ohne neue Wertung abschließen. Bisherige
   Resultate, Replays, Deck- und Pooldaten sowie persönliche Kopien bleiben
   von dieser Freigabe des Platzes unberührt.

## Folgespiel und Neustart

Die [native Serie](../../../apps/server/src/sealed-series-native.test.ts)
bestimmt Vorgänger, Ergebnis und nächste Seite. Ein gemeinsamer Speicherplatz
darf nur vom tatsächlichen Vorgänger auf den gespeicherten Nachfolger wechseln.
Die [Wiederanlaufprüfungen](../../../apps/server/src/sealed-series-storage.test.ts)
decken die Verknüpfung ab. Das Nachführen fehlender Kontobindungen setzt
die Übereinstimmung von Vorgänger, reservierter Match-ID und gebundenen
Deckständen voraus. Es darf keine Ersatzpartie erzeugen.

Bei einer vereinbarten Vertagung bleibt die gespeicherte Frist über
Neustarts hinweg wirksam. Eine bereits eingeplante Prüfung für gewöhnliche
Abwesenheit darf eine vertagte Serie nicht beenden. Für die Fristprüfung
nach Neustart zuerst die tatsächlich gespeicherten Übergänge auswerten.
Die [Prüfungen zur bewussten Speicherung](../../../apps/server/src/sealed-conscious-lifecycle.test.ts)
decken Ablauf und Wiederaufnahme ab.
