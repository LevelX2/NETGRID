# Corporation: abgeschlossene unabhängige Prüfung V2

Alle **40 ursprünglichen Prüfstarts und 120 Einzelversuche** ausgeführt:
**117** Partien mit regulärem Ende und nativem Replay, **39 gültige
gemeinsame Dreier**. A und B waren vor C abgeschlossen. Nur
`known-008` wurde bei allen drei Bewertungen am unveränderten
600-Aktionen-Limit gesperrt. Kein Worker-Timeout, keine Ersatzdaten
und keine Quittungssperre unter der neuen Beweisprüfung. Der frühere
Zeitlimit-Fall `heldout-005` lief in allen drei Einzelprozessen
regulär: A 201 s, B 143 s, C 145 s. Modelle, Einfluss, Decks und
Seeds blieben eingefroren; kein neues Training.

| Kohorte | Gültige Dreier | Corp-Siege A/B/C | B Gewinn/Verlust zu A | C Gewinn/Verlust zu A | Corp-Agendapunkte A/B/C | Wertungsfenster A/B/C |
| --- | ---: | --- | --- | --- | --- | --- |
| Gesamt | 39 | 12 / 14 / 10 | 2 / 0 | 0 / 2 | 133 / 144 / 122 | 54 / 60 / 52 |
| Bekannte Decks | 19 | 7 / 8 / 6 | 1 / 0 | 0 / 1 | 65 / 73 / 63 | 28 / 31 / 27 |
| Neue Decks | 20 | 5 / 6 / 4 | 1 / 0 | 0 / 1 | 68 / 71 / 59 | 26 / 29 / 25 |

Auf den gültigen Nennern gab es 37 unveränderte Sieger je Modell
(18 bekannt, 19 neu). Hier stimmen die Nenner der gültigen Paarvergleiche
und der gemeinsamen Dreier überein. Das [Ergebnis-JSON](corp-paired-evaluation-v2-results.json)
enthält beide Tabellen getrennt, Runner-Punkte, CPU/RSS und die vollständigen
vier Siegerwechsel als kompakten Beleg.

| Neue Corp-Deckliste | B/ A gültig | C/ A gültig | Dreier | B Gewinn/Verlust | C Gewinn/Verlust |
| --- | ---: | ---: | ---: | --- | --- |
| Tycho Ice Stack | 10 | 10 | 10 | 0 / 0 | 0 / 1 |
| Proteus Variable Ice Gauntlet | 10 | 10 | 10 | 1 / 0 | 0 / 0 |

Linear gegenüber A: +5,1 Prozentpunkte, 95%-Bootstrap-Intervall über Starts
0 bis +12,8 pp, über gleich gewichtete Corp-Deckgruppen 0 bis +16,0 pp.
Neuronal: −5,1 pp, über Starts −12,8 bis 0 pp, über Deckgruppen −11,0 bis 0 pp.
Auf den zwei neuen Listen: linear +5 pp (Starts 0 bis +15, Decks 0 bis +10),
neuronal −5 pp (Starts −15 bis 0, Decks −10 bis 0). Das sind deskriptive
Intervalle, keine Freigabeschwelle. Die beiden neuen Listen liefern nur
zwei unabhängige Corp-Deckgruppen; die Runner-Decks waren dieselben vier
wie im Training. Keine Verallgemeinerung auf unbekannte Runner-Archetypen.

## Was änderte sich konkret?

Die Werte unten sind jeweils in derselben Angebotsreihenfolge angegeben:
erst die Referenzwahl, dann die Modellwahl. Spielstände sind Corp:Runner.

- **Bekannt 013, linear:** Im 17. Zug nahm B bei neun freien Credits
  einen Credit, statt eine Agenda-Option im neuen Server zu installieren.
  Werte A −2/−3, B −2,449/−2,388. A verlor 0:7 ohne weitere Wertung;
  B wertete nach 136 Aktionen erstmals und gewann 7:6.
- **Neu 006, linear, Variable Ice Gauntlet:** Im 7. Zug nahm B bei zwei
  freien Credits einen Credit statt der Serverinstallation; Runner bei
  einem Punkt. Werte A −272/−272, B −271,569/−271,457. Die Corp wertete
  nach 162 statt 268 Aktionen und gewann 8:6 statt 2:7.
- **Bekannt 011, neuronal:** C wählte bei 28 freien Credits im 17. Zug
  eine andere Hand-bezogene Installation. Derselbe Aktionstyp war nicht
  derselbe konkrete Befehl. Werte A −276/−276, C −276,223/−276,050.
  C wertete zwar nach 42 statt 53 Aktionen, verlor aber 6:7 statt 9:0
  zu gewinnen. Eine frühere Wertung allein war hier kein Stärkeindikator.
- **Neu 015, neuronal, Tycho:** Bei vier freien Credits und vier
  Runner-Punkten entschied C im 11. Zug zwischen zwei Installationen für
  eine andere Remote-Linie. Werte A 2/2, C 1,989/2,006. A gewann 7:6
  mit zwei Wertungen. C erzielte keine Wertung und verlor 0:6.

Linear änderte in 23 gültigen Paaren erstmals den konkreten Befehl,
neuronal in 19. Linear wechselte siebenmal zuerst von Wertung zu
Wirtschaft, einmal von Wertung zu Verteidigung und dreimal von
Verteidigung zu Remote. Neuronal wechselte neunmal innerhalb der
Wirtschaft, zweimal von Verteidigung zu Remote, einmal von Wertung zu
Verteidigung und einmal von Wirtschaft zu Wertung. Bei erstem Wechsel
und höchstens zwei freien Credits gab es bei B einen Siegergewinn unter
drei Fällen und bei C keinen Wechsel unter zwei. Bei mindestens fünf
Runner-Punkten gab es je Modell zwei erste Befehlswechsel und keinen
Siegerwechsel. Aus diesen kleinen Untergruppen folgt kein allgemeiner
Schutz-, Wirtschaft- oder Wertungsbonus. Fehlende Folgeangebote:
je ein Ereignis auf demselben Vergleichsnenner für A, B und C.

Die Entscheidung war jeweils die **erste** beobachtete Abzweigung.
Danach spielten die Bewertungen frei weiter. Die Unterschiede traten
in genau diesen gepaarten Verläufen auf; die einzelne Credit-Aktion,
Installation oder ein bestimmtes Decksignal ist nicht als alleinige
Ursache isoliert. Decksignale waren als eingefrorene Modellmerkmale
vorhanden; aus zwei neuen Listen lässt sich nicht ableiten, welche
Signale strategisch generalisieren. Das nächste Design sollte mehr
unabhängige Corp-Archetypen, neue Runner-Gruppen und gezielte kritische
Stellungen vorab festschreiben.

## Ressourcen, Prüfung und Empfehlung

Für die 117 regulären Spiele summierten sich die Worker-Walltimes auf
97,8 Minuten (A 33,8 / B 32,9 / C 31,0), CPU-Zeit auf 134,4 Minuten
(46,3 / 45,3 / 42,7; CPU umfasst mehrere Threads). Maximale RSS
639.948 / 660.120 / 698.096 KiB. Hinzu kommen drei gesperrte Versuche,
Belegprüfung, Sicherung und historischer Audit. Alle 120 Siegel wurden aus
privatem Archiv bytegenau zurückgelesen; der aus dem Restore neu erzeugte
Bericht war mit dem Driver-Bericht identisch. Keine Rohdaten,
Datenbanken oder vollständigen Spielprotokolle im PR.

Der exakte Replay-/Checkpoint-Quellstand ist
[`63b43ef`](https://github.com/LevelX2/NETGRID/commit/63b43ef058c968df70f745fceb70b1a6044b8246)
(Quell-Digest `066f6b47b115e6a41956ab0c3a03c083805c830b1048732d3e8bcd217882a69c`).
Zur bytegenauen Wiederaufnahme dieses bereits abgeschlossenen Checkpoints
diesen Commit und Node v24.24.0 verwenden. Nachfolgende reine Typkorrekturen
wurden erst nach dem Abschluss eingebracht; die von esbuild ohne Typen
erzeugten Laufzeitbytes stimmen überein. Ein frischer V2-Lauf kann weiterhin
aus den veröffentlichten Parametern beginnen.

**Empfehlung:** Deterministische Bewertung aktiv lassen. Linear ist der
Kandidat für eine größere, vorab festgelegte Untersuchung. Neuronal zeigt
in diesem Versuch keinen Grund zur Aktivierung. Zwei zusätzliche Siege
auf 39 gemeinsamen Starts und zwei neue Corp-Listen reichen nicht aus,
um einen robusten Vorteil in der regulären KI zu behaupten.

Alle sechs gezielten Regressionen bestanden. Der strikte Typecheck
erreichte die vollständige Diagnostik und meldete nach den Typkorrekturen
keinen Treffer in den neuen V2-Dateien, aber weiterhin Fehler in
unveränderten, transitiv importierten Projektdateien. Ein global grüner
Typecheck ist damit nicht bestätigt; Produktionsdateien wurden deshalb
nicht außerhalb des Auftrags verändert.
