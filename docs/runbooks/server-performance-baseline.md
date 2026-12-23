# NETGRID: Leistungsbaseline für Aktionsdaten und KI-Entscheidungen

Stand der ersten Messung: `1388509d4012a06ba2a34696e9ed547c1700b4f0` (22.12.2026). Diese Seite ist ein Ausgangspunkt für reproduzierbare Vorher/Nachher-Prüfungen, keine Kapazitätsgarantie und kein bereits umgesetzter Produktivfix.

## Gemessene Befunde

### Nachrichten über WebSocket
Zwei isolierte Server-Testpartien mit je 81 akzeptierten nativen Aktionen, ohne KI, mit InMemory-Speicher und ohne WebSocket-Kompression. Jeweils drei frühe und drei späte Corp-Aktionen „Credit nehmen“. Beide Empfängersichten wurden aus den tatsächlich empfangenen Nachrichten rekonstruiert. Gemessen wurden UTF-8-Anwendungsbytes der Zustandsnachrichten für beide Spieler zusammen, ohne Transport-Overhead oder Quittung (die zusätzliche Action-Receipt war 218–221 Byte).

| Updateformat | Früh, drei Messpunkte | Spät, drei Messpunkte |
|---|---:|---:|
| Chronik-Delta | 11.713–22.388 B | 15.808–26.974 B |
| View-Delta V1 (normaler Webclient) | 5.882–17.584 B | 7.930–18.835 B |
| Vollständige Vergleichsnachricht bei V1 | 17.744–28.228 B | 111.151–123.544 B |

Die vollständigen Vergleichsnachrichten sind die serialisierte, rekonstruierte Zustandsform, keine zusätzliche Übertragung bei jeder Aktion. Die Chronik bleibt bei 80 Ereignissen begrenzt; das bestehende Delta ist wirksam. Kein Grund, die Chronik für jede Aktion wieder vollständig zu senden. Zwei späte aktive Corp-Angebote enthielten jeweils 11.123 B allein in der Aktionsliste. Die Datenmenge schwankt mit den verfügbaren Aktionen.

### Struktur der Angebote
In einem nativen Hard-Selbstspielabschnitt wurden die für den Menschen angebotenen Aktionen über `buildMatchPlayerOffer(getPlayerView(...))` erzeugt und nach Feldgrößen untersucht. 23 Corp-Angebote: 14.793 B. Auf die wiederholten `postInstallRezQuote*`-Felder (prognostizierte Rez-Kosten und Bindungen nach Installation) entfielen ca. 5.648 B bzw. 38 %. Weitere Beispiele: 21 Angebote/12.244 B, davon 4.248 B; 19 Angebote/11.730 B, davon 4.236 B. Die Feldmessung zählt serialisierte Schlüssel und Werte unabhängig; Trennzeichen sind nicht vollständig diesen Feldern zugeordnet. Die kurzen Karteninstanz-IDs und numerischen Definitions-IDs sind nicht der vorrangige Verdacht.

### CPU-Zeit
Zwei synthetische Hard-vs-Hard-Prüfabschnitte à 32 native Aktionen mit Standarddecks Ivory Bastion und R&D Express, Seeds `dot-native-cpu-profile-v1` und `dot-native-cpu-profile-v2`. Build der seitensicheren KI-Eingaben, Entscheidung, native Aktion, Aufbau beider Seitenausgaben und JSON-/Delta-Kodierung getrennt mit Node-Thread-CPU-Zeit gemessen. Beide Abschnitte liefen replay-identisch; kein vollständiger Spielausgang. Gerundete Anteile der instrumentierten Phasen:

- KI-Auswahl 45–49 %;
- KI-Eingabe 23 %;
- Engine-Aktionsausführung 12–13 %;
- Aufbau der Spielerangebote, Seitenausgaben und Kodierung 12–14 %;
- Auswahl der handlungsberechtigten Seite 3–4 %.

Das Profil umfasst auch Engine-Arbeit innerhalb der Planprüfung. Nicht umfasst: produktive SQLite-I/O, Netzwerk, Browser, Nebenprozesse oder Parallel-Last. Die Messung belegt keinen Speicherverlust und keine konkrete maximale Spielerzahl.

Ein separater Zählversuch für dieselben 32 Aktionen (erster Seed; Endhash `fnv1a:0ee0ebc2` bestätigt) zählte 192 tatsächliche Aufrufe der LegalActions-Erzeugung auf dem jeweiligen aktuellen Zustand oder seiner journalisolierten Entsprechung: 64 zur Auswahl der aktiven Seite (je beide Seiten), 32 zur KI-Eingabe, 32 zur nativen Ausführungsvalidierung, 64 zur Erzeugung beider Spielersichten nach der Aktion. Drei zusätzliche Abfragen innerhalb des KI-Eingabepfads wurden bereits über den vorhandenen Fact-Frame wiederverwendet. Hypothetische andere Zustände sind nicht als Duplikate gezählt. Nicht alle 192 Aufrufe sind entbehrlich: insbesondere native Validierung bleibt autoritativ; geänderte Zustände und verschiedene Sichten sind getrennt zu behandeln. Die Anzahl ist keine Einsparprognose.

### Angebote um einen KI-Zug (23.12.2026)

Der Zählversuch oben umfasst Spieleruhr und KI-Anzeige des Servers nicht.
Über `advanceAi` im Einzelschritt waren es 15 Ermittlungen je KI-Zug außerhalb
der KI. Seit die Angebote [je Zustand geteilt](../architecture/maintenance/action-persistence-contract.md#laufzeit-einer-menschlichen-aktion)
werden, sind es 7: je zwei für den geladenen und den neuen Zustand, zwei für
die Spielersichten und eine für die Validierung durch die Engine.

Drei KI-gegen-KI-Partien mit SQLite, bis zu 160 Züge, ohne die ersten zehn.
Gemessen wurde die Laufzeit je Zug ohne KI-Eingabe und KI-Auswahl, in einer
Cloud-Umgebung mit zwei Kernen und Node 22. Sie gilt nur für den Vergleich.

| Seed | Mittel vorher / nachher | 95 % vorher / nachher |
|---|---:|---:|
| `b1` | 22,7 / 18,8 ms | 55,7 / 37,6 ms |
| `b2` | 21,1 / 17,0 ms | 45,9 / 28,4 ms |
| `c3` | 22,9 / 18,6 ms | 52,2 / 34,4 ms |

Mit festen Match-IDs waren die Ergebnisse von `advanceAi` beider Stände
einschließlich Spielersichten und Zustandshashes bytegleich.

## Nächste getrennt prüfbare Arbeitspakete

1. **Aktionsdaten der Spielersicht reduzieren.** Von `packages/engine/src/game/player-offer.ts` über `packages/shared/src/match-offer-contracts.ts` bis zu tatsächlichen Webclient-Verbrauchern die Rez-Prognosefelder und weiteren Zusatzfelder klassifizieren: notwendig für UI/Choice/Preisinformation, KI-intern, nur redundant. Nicht vorschnell abschneiden. Nur nachgewiesen nicht benötigte Felder an der richtigen Grenze weglassen bzw. ein versioniertes kompaktes Angebot entwickeln. Die KI-Bewertung bleibt unverändert. Native Action-ID-Bindung, legal angebotene Auswahl, Versionsprüfung, Sprache, Wiederverbindung und Replay erhalten. Vorher/Nachher: dieselben Seeds und Aktionsfenster, Bytezahl pro Seite sowie CPU-Zeit zur Erzeugung/Kodierung; normale Browser-Schnittstellen gezielt prüfen.
2. **Native Berechnungen wiederverwenden.** `packages/engine/src/game/legal-actions.ts`, `packages/engine/src/game/engine-fact-frame.ts` und `packages/ai/src/runtime/ai-decision-input.ts` untersuchen. Bestehende synchron begrenzte Fact-Frames nutzen; echte identische Zustands- und Seitenbindungen nachweisen. Zähler für tatsächliche Neuberechnung und Treffer je Aufrufgruppe, Messung pro Phase mit identischer Eingabe, warmem und kaltem Zustand. Keine globale Wiederverwendung über Partiegrenzen, Empfängersichten oder veränderte Zustände; native Verifikation, Side-Sicherheit und Replay unverändert. Erst nach nachgewiesenen Duplikaten und messbarem Gewinn implementieren.
3. **Server-Last separat messen.** Wiederholbare Tests mit echter lokaler HTTP-/WebSocket-Schnittstelle, temporärer SQLite-Umgebung, normalen Zugabständen und stufenweise mehr Partien. Menschen-gegen-Menschen und KI-Spiele getrennt, Datenvolumen, CPU, RSS, DB, Latenzverteilung und Fehlerquote erfassen. Absolute Kapazität hängt von der Zielhardware ab. Für KI-Partien auf dem VPS dient der [Lasttest](linux-release-output.md#lasttest-mit-ki-partien).

## Abnahme
Die vorstehenden Messzahlen sind isolierte explorative Gegenproben, keine endgültige Benchmark-Suite. Die Probeaufbauten wurden im isolierten Checkout als Tests ausgeführt; die formalisierte, versionierte Messsuite ist Teil der nächsten Arbeitspakete. Keine privaten Daten, vollständigen Spielsitzungsprotokolle oder Zugangsdaten veröffentlichen. Keine Aktivierung, kein Deployment und kein Merge im Rahmen dieses Entwurfs.
