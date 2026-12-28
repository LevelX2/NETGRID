# Finanzierte Vorhaben und Einbauzeitpunkt

## Ergebnis der Prüfung

Eine erfüllte Geldanforderung ist noch kein ausführbares Vorhaben.
Entscheidend ist, welche Handlung beim nächsten relevanten Zeitpunkt
mit den verbleibenden Klicks und dem gemeinsam verfügbaren Geld möglich
bleibt. Der Bot darf die Mittel umwidmen. Eine Auszahlung, ein sofortiger
Sieg oder wirksamerer Schutz kann das rechtfertigen.

Im [Vergleich nach der Modulprüfung](projekt-meister.md#b21-nach-der-modulprüfung)
gab es unter 4439 Hauptentscheidungen des Maestro Bots H 480 unmittelbar
auf eine gebundene Einnahme folgende Entscheidungen im selben Zug.
20 wechselten den übergeordneten Plan bei verbleibenden Klicks und
mehreren angebotenen Wegen ohne gemeldete Sperre. Das ist eine
Suchbedingung. Sie erfasst weder alle Planwechsel noch 20 Fehler.

| Vorangegangener Geldweg | Wechsel | Davon laut Vorschau Ziel erreicht |
| --- | ---: | ---: |
| Agenda | 5 | 3 |
| Verteidigung | 13 | 11 |
| Ohne entsprechenden Finanzierungswert | 2 | unbekannt |

Die drei erreichten Agendaziele sind 014/106, 031/279 und 042/136.
Der entsprechende Einbau war jeweils weiterhin als nicht ausführbar
ausgewiesen. In 014 folgte auf das Ziehen ein Schutzschritt für dieselbe
Agenda an einem anderen Ort. In 031 flossen drei Credits in ein ICE vor
F&E. In 042 stieg das Guthaben nach Erreichen der vier Credits auf sechs.
Aus diesen Übergängen lässt sich kein verpasster sicherer Einbau ableiten.

### Wenn Geld für eine Zentrale wieder ausgegeben wird

Bei drei der elf erreichten Verteidigungsziele sank das Guthaben direkt
danach. Beide Bots spielten in diesen drei Starts jeweils die ganze Partie
befehlsgleich. Die Nachprüfung auf `a5c17788789` wiederholte jeden
ursprünglichen Befehl bis zum Zugende und bestätigte das Replay.
Die Engine nannte für dieselbe noch inaktive ICE-Kopie im selben Fort
jeweils den unveränderten Preis. Gespeicherte zweckgebundene Credits
betrugen null. Die angebotene Geldalternative wurde im identischen
Ausgangszustand mit der Engine als einzelner Schritt samt Replay geprüft.

| Wahl | Ziel und Preis | Gespielter Weg | Grundgeld sofort | Ergebnis des freien Originals |
| --- | --- | --- | ---: | --- |
| 013/99 | F&E, 4 | Marker, 4 auf 3, letzter Klick zurück auf 4 | 5, noch ein Klick | 7 zu 0 |
| 051/308 | HQ, 13 | Schutz in r2, 13 auf 11, kein Klick | 14 | 7 zu 4 |
| 072/185 | F&E, 8 | Ressource entsorgt, 8 auf 6, kein Klick | 9 | 0 zu 7 |

In 013 wäre eine starre Untergrenze unnötig. In 051 und 072 fehlten vor
dem Zugende je zwei reguläre Credits für die zuvor finanzierte Aktivierung.
Die Geldalternative hielt den Betrag verfügbar. Das belegt einen
Zahlungsunterschied. Es bleibt offen, ob die bisherige Gefahr fortbestand,
welche anderen Abwehrmittel wirksam waren und wie der Runner reagiert
hätte. Insbesondere gewann die Corp in 051 mit dem tatsächlich gewählten
anderen Schutz. Für die Geldalternativen gibt es keine simulierten
Endergebnisse.

### Gegenfall mit zwei Agenden

Die frühere [Probe 3/213](projekt-meister.md#finanzierung-und-planwechsel-in-3213)
ist getrennt zu behandeln. Die sechs protokollierten Enden auf
`6ac8369ffde` wurden erneut verglichen. Die Handlung begann mit 15
Credits und zwei Klicks. Beim Direkteinbau der finanzierten Agenda
blieben nach der gemeinsam berechneten Aktivierung 13 oder 15 Credits.
Beim Grundgeld blieben je nach anschließend eingebauter Agenda 15
oder 2. Beim vorgeschalteten ICE waren es 14 oder 0. Nur der Direkteinbau
bewahrte den betreffenden Einbau in beiden Enden. Es handelt sich
um historische Vorschauwerte. Der neue Versuch gilt nur am letzten
Klick und lässt diesen Mehrfachvergleich bewusst offen.

## Vorschlag für die gemeinsame Planung

1. Score oder Defense bezeichnet den aktuellen Empfänger, das Fort, den
   Zweck und die Frist. Die Planinstanz allein genügt beim Ortswechsel
   nicht. Einen überholten Bedarf nach neuer Information neu ermitteln.
2. Für jede erreichbare Fortsetzung dieselbe aktuelle Engine-Auskunft
   verwenden. Zahlung, belegte Einnahme, verbleibende Klicks und
   konkurrierende Zwecke einmal gemeinsam ansetzen. Gebundene Mittel
   nur beim passenden Empfänger anrechnen. Bei mehreren HQ-Agenden
   getrennt rechnen und ausschließende Möglichkeiten niemals addieren.
3. Je Vorhaben zwischen erledigt, weiter erreichbar, bis zur Frist
   wieder finanzierbar, verdrängt und ungeklärt unterscheiden. Die
   Spanne aller geprüften Enden erhalten. Ein teurer Zwischenschritt
   kann bei sicherer Wiederauffüllung sinnvoll sein.
4. Bei einer offenen Zahlung oder Gegnerreaktion keine sichere
   Fortsetzung unterstellen. Unmittelbarer Sieg und verpflichtende
   Verlustabwehr behalten Vorrang. Vergangene Ausgaben geben keinen
   Bonus. Erst bei gleichem Ergebnis und Risiko die belastbarere
   Fortsetzung im freien Vergleich erproben.

Die nächste Prüfung sollte 051/308 und 072/185 mit 013/99 als Gegenfall
verwenden. Vor einer Änderung an der gemeinsamen Wahl muss der Wert des
anderen Schutzes oder der entsorgten Ressource in derselben Rechnung
enthalten sein. Die alten P2-Ziele dienen dabei als Prüfanlass und
begründen keine bleibende Sperre.

## Privater Versuch mit Maestro Bot H

Bei 045/38 beschafft der Bot Geld für eine Agenda, die zehn Credits
anfordert. Acht sind vorhanden. Selbst ein weiterer Geldzug bei 39
erreicht erst neun. Die andere Agenda kann sofort in r1 eingebaut
werden. Beide verglichenen Wege bewerten dieselbe Vier-Punkte-Agenda
im zweiten Wertungsfenster. Der Geldweg verfolgt sie dabei im HQ.
Der Unterschied von 12 zu 9 beruht ausschließlich auf dem Abzug für
einen späteren Einbau. Es wäre falsch, der ursprünglich angeforderten
Drei-Punkte-Agenda diesen Vergleichswert zuzuschreiben.

Der [Versuch](../../../scripts/meister-b21/fenster.mts) prüft nur diese
zeitliche Bewertung. Bei gleicher Sicherheit und gleichem Wertungsfenster
entfällt unter den [vorab festgelegten Bedingungen](../../../scripts/meister-b21/README.md#versuch-zum-einbauzeitpunkt)
der allein ausschlaggebende Abzug. Die vorhandene Rangfolge erhält bei
9 zu 9 die Vorauswahl. Ein früheres Zeitfenster, Gefahr, Finanzierungslücke,
fehlender Schutz, unbekannter Zeitplan oder eine weitere abweichende
Wertkomponente verhinderten in sechs Gegenproben den Eingriff.

Auf dem bekannten Entwicklungsstart änderte sich nur die Wahl bei 39.
Beide Seiten planten anschließend wieder frei. H wertete die Agenda
bei 62. Der Versuch schützte zuerst das Fort und wertete dieselbe Agenda
bei 74. Eine andere Agenda entschied später die Partie. Die beiden
Verläufe mit 371 und 399 Befehlen entsprachen vollständig den unabhängig
geprüften Gegenwegen. Der Fall war Anlass des Entwurfs und zählt nicht
als Bestätigung.

## Frische Entwicklungsprobe

Der Versuchsstand `01abd578b55` verwendete 32 vorab gebundene neue
Starts ohne Seed-Überschneidung mit B2.1, einen je Paarung. Alle 96
Partien endeten regulär und bestätigten ihr Replay. Die Zeiten sind
aufsummierte Laufzeiten der Simulationen unter wechselnder Parallelbelastung.

| Verfahren | Corp-Siege | Corp-Punkte | Runner-Punkte | Sekunden |
| --- | ---: | ---: | ---: | ---: |
| Oldboy Bot | 9 | 101 | 212 | 726 |
| Maestro Bot H | 8 | 92 | 221 | 886 |
| Versuch | 8 | 92 | 221 | 880 |

**Kein Eingriff auf den 32 neuen Starts.** H und der Versuch lieferten
durchgehend identische Entscheidungsprotokolle und Endhashes. Die
Voraussetzungen aus 045 traten zusammen kein weiteres Mal auf. Damit
bleibt der Nutzen offen. Die Regel bleibt deaktiviert. Die Probe wird
wie vorgesehen ohne zusätzliche Starts beendet.

Oldboy und H waren in 22 Befehlsfolgen identisch. Nur in Start 15
wechselte der Sieger. Mit Remote Lab Deflection gegen Prep Economy
Pressure gewann Oldboy 7 zu 5, H verlor 0 zu 9. Beim ersten Unterschied
an Index 159 waren Eingabe und bisheriger Verlauf gleich. Oldboy legte
einen Marker auf `c19`, H nahm Grundgeld. Der Beitrag dieser einen Wahl
zum Endergebnis ist offen.

**Nächste sinnvolle Gegenprobe.** An 15/159 genau diese Wahl tauschen
und danach frei weiterspielen. Remote Lab Deflection und Hidden Node
Control blieben auf den ersten zehn Starts je Liste mit beiden Bots
sieglos. Hidden Node Control verlor auch alle vier neuen Paare.
Vor weiteren Anpassungen sollten gemeinsame Engpässe und Deckpassung
untersucht werden. Die Deckstichproben sind klein und verwenden einen
festen Runner.

Die privaten Protokolle stehen unter
`docs/Berichte/Projekt-Meister/B2.1/` im Messworktree. Die lokale
Sicherung im Hauptcheckout befindet sich unter
`docs/Berichte/Projekt-Meister/B2.1-68e9fc74c6e/`. Das Archiv enthält
die ursprünglichen relativen Berichtspfade.
