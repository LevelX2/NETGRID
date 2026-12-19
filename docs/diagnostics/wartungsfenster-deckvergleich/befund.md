# Befund und Empfehlungen

## Was der Deckvergleich zeigt

**Alle 420 vorgesehenen Starts sind bearbeitet.** 416 Partien endeten
regulär mit geprüftem Replay, vier brachen technisch ab. Kein Timeout
und kein Ersatzseed. Auswertbar sind 99/100 B/C-Paare, 38/40 vollständige
B/C/X/Y-Viererblöcke und 30/30 frische HB/HC-Paare. Der historische
technische Kontrollfall ist nicht in diesen Nennern enthalten. Die
Wiederholungen mit Reparaturen in [PR #49](https://github.com/LevelX2/NETGRID/pull/49)
sind Nachweise auf einem anderen Produktstand und ersetzen keine Zeile.

**Zoll oder Zunder:** Die neue Liste zeigt ein konkretes Signal gegen
festes Big Dig: +4/−1 Siegerwechsel unter zehn historischen Startwerten
und +11,0 Prozentpunkte Spielfluss; in zehn frischen Paaren +2/−0, aber
−3,9 Prozentpunkte Spielfluss. Über alle 30 frischen Paare sind es
17→18 Korp-Siege (+3/−2), und das Median-Tempo geht von Zug 8,5 auf 6,5.
Der Spielfluss sinkt gleichzeitig von 76,9 % auf 74,5 %. Bei Restwert-Express
als Gegner wechseln auf frischen Startwerten zwei Siege zulasten der
Korp. Zwischen den internen Gegnern unterscheiden sich sogar die
Richtungen der Wechselwirkung. Damit ist der beobachtete Vorteil
situations- und gegnerabhängig, nicht pauschal.

Die Einzelreplays zeigen, warum Geldklicks allein keine Fehlerdiagnose
sind: Gegen Big Dig fällt beim Start 7-7 die Zahl der Geldklicks mit
abgelehntem legalem ICE und Schutzsignal von 69 auf 18; die Korp wertet
nun und gewinnt. Bei 7-1 steigt derselbe Zähler von 3 auf 21 und die
neue Liste wertet deutlich später, gewinnt aber ebenfalls. Legales
ICE bedeutet nicht automatisch bezahlbaren oder ausreichenden Schutz.

**Umweg übers Archiv und Restwert-Express:** Beim festen Gegner Panzer
Division steigen für Umweg übers Archiv die messbaren Credits pro
Wirtschaftsklick, trotzdem gehen drei von zehn ursprünglichen Siegen
verloren und der Spielfluss sinkt im Mittel um 9,5 Prozentpunkte.
Restwert-Express erzielt in den 40 gepaarten B/C-Partien +0,19 Credits
pro Klick und +3,9 Prozentpunkte Spielfluss, aber +3/−6 Siegerwechsel.
Solche Befunde sind Anlass, reale Zugfolgen zu prüfen, kein Grund, das
Deck nach dem Mittelwert zu ändern. Noch eine Tür hat B/C +5/−5
Siegerwechsel in 29 gültigen Paaren.

**Die zwei zusätzlichen Decks:** Im direkten Duell Gestohlenes Feuer
gegen Schichtwechsel steht es 5:5. Die Gesamtsiege im Sechserfeld
(30/50 bzw. 26/38) stammen aus unterschiedlichen Gegnerfeldern; beide
technischen Schichtwechsel-Abbrüche traten gegen Big Dig auf. Daher
keine Rangfolge aus diesen Gesamtquoten. Die separaten Kartenreplays
belegen die Linie-Neun-Kombination mit 3/2-Agenden und teurem gereztem
ICE sowie gemeinsame Verschleißmarker auf Prometheus und dem ICE.
Sie geben keine verlässliche Häufigkeit für die ganze Serie; der
Serienbeobachter erfasst den Pump-Befehl nicht, weshalb diese Spalte
leer bleibt.

## Drei priorisierte nächste Schritte

1. **Fortwahl erst messen, dann ändern.** Für Zoll oder Zunder
   getrennt prüfen, ob eine passende Schutzlinie fehlt, nicht
   finanzierbar ist oder trotz nachgewiesener Finanzierung verworfen
   wird. Big Dig, Restwert-Express und Umweg übers Archiv getrennt halten;
   kein pauschales „ICE statt Geld nehmen“.
2. **Umweg übers Archiv gegen Panzer Division als Deck-/KI-Gegenprobe.**
   Prüfen, ob mehr liquide Credits in Zugriff, Rig oder nur in
   Vorbereitung münden; tatsächliche Archivzugriffe und die Erträge
   aus Geisterstadt/Dreibrücken getrennt betrachten. Keine Deckänderung
   allein wegen eines Wirtschaftswerts.
3. **Zuerst die Messlücken schließen.** Nicht zuordenbare positive
   Creditbewegungen weiterhin aus der Wirtschaftsquote ausschließen,
   native Prometheus-Stärkeerhöhungen und eindeutig gebundene
   Begegnungsprofile in einer separaten Messversion erfassen, dann
   gezielt und ohne Übernahme alter Ergebniszeilen wiederholen.

Gleiche Seeds allein garantieren nach Listenwechsel keine gleiche
Ziehfolge. A→B erfasst sämtliche Unterschiede zwischen zwei
Softwareständen; B→C bei festen Gegnern isoliert die Listenänderung
besser. Kleine Gegnerzellen und explorative gepaarte Tests sind
keine allgemeine Aussage über die Spielstärke.

## Lesefassung mit den vier Nachspielen

Die [Lesefassung mit 420 regulären Ergebnissen](ergebnisse/partien-mit-nachpruefung.csv)
verbindet die 416 regulären ursprünglichen Ergebnisse mit den vier
[Resultaten aus PR #49](https://github.com/LevelX2/NETGRID/blob/d2d9bc1b1f116c390fab41ad352c1e48f17f70e5/docs/diagnostics/ai-abort-validation/after-fix-reruns.json).
Die vier Zeilen sind mit „nach Fix nachgespielt“, dem tatsächlich
verwendeten Commit und ihrem Ursprungsstatus markiert. Alle vier haben
einen gültigen Replay-Nachweis. Nicht neu erfasste Laufzeiten,
Speicherwerte und Spielverlaufsmetriken bleiben unverändert in der
Originalauswertung oder leer in den neuen Zeilen.

Die Korp-Siege steigen von 205 auf 209; die Runner-Siege bleiben bei
211. Schichtwechsel hätte in der Lesefassung 28 statt 26 Siege im
Sechserfeld, weil die zwei ausgefallenen Partien gegen Big Dig hinzukommen.
Beim B/C-Vergleich kommt für Noch eine Tür ein zusätzlicher günstiger
Siegerwechsel gegen Umweg übers Archiv hinzu. Ein Korp-Sieg kommt im
Kreuzspiel Y hinzu. Die direkten B/C- und frischen HB/HC-Vergleiche
für Zoll oder Zunder und das direkte 5:5 von Gestohlenes Feuer gegen
Schichtwechsel ändern sich nicht. Die Empfehlungen bleiben bestehen.

Reproduzieren: GitHub-Datei aus PR #49 wie oben gebunden beziehen und
`python nachpruefung.py ergebnisse/partien.csv after-fix-reruns.json ergebnisse/partien-mit-nachpruefung.csv`
im Auftragsordner ausführen. Die reguläre Datei `partien.csv` und die
fünf Kennzahlen der fixierten Serie ändern sich dabei nicht.
