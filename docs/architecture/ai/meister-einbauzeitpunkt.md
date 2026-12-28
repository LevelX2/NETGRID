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

### Gemeinsame Finanzierungsprüfung nach B2.1

Auf `02da4c9b933` haben beide Bots alle drei ursprünglichen Partien mit
identischer Befehlsfolge wiederholt. Bei einmaligem Grundgeld anstelle
der jeweiligen Ausgabe änderte sich bei freier Fortsetzung mit Maestro
Bot H kein Sieger. Alle neun Partien und zwölf unterschiedlichen
kontrollierten Angriffslinien bestätigten ihr Replay. Die folgenden
Unterschiede betreffen konkrete Entscheidungen und Angriffswege.

- **051/308.** Nach dem P2-Geldzug erkennt die [gemeinsame
  Reserveprüfung](../../../packages/ai/src/corp/defense/corp-defense-domain-signals.ts#L717)
  eine Lücke von zwei Credits für Wall of Ice vor HQ. Sie greift bei
  [zusätzlichem zentralem ICE](../../../packages/ai/src/corp/defense/corp-defense-domain-signals.ts#L1054).
  Beim [Schutzauftrag für r2](../../../packages/ai/src/corp/defense/defense-discovery.ts#L1446)
  bleibt die Ausgabe möglich. Zwei Corporate War liegen in HQ. Der
  Runner benötigt noch drei Punkte. Bei sieben Runner-Credits stoppt
  die finanzierte Verteidigung den vorgegebenen HQ-Run. Ein zusätzlicher
  Geldklick ermöglicht den Zugriff auch dann. Der Preis des Durchbruchs
  steigt von zwei auf acht Credits. Der Einbau vor r2 kann bei späterer
  Aktivierung den vorbereiteten Zugriff dort verhindern. Das Fort ist
  noch leer. Die Corp wertete die betreffende Agenda auf beiden Wegen
  in r1 und gewann 7 zu 4.
- **072/185.** Nach dem Entsorgen von Elena Laskova fehlen zwei Credits
  für Sumo 2008. Der [Vergleich für den nächsten Runner-Zug](../../../packages/ai/src/corp/defense/corp-server-protection-reserve.ts#L263)
  berücksichtigt die Vorbereitung des Runners. Er findet eine wirksame
  Reserve von acht Credits. Die [Bewertung der Teilmengen](../../../packages/ai/src/runtime/corp-funded-score-protection.ts#L712)
  meldet den Effekt von Riddler als unbekannt. Im Engine-Gegenlauf
  stoppt Riddler für zwei Credits plus zwei für seine Subroutine den
  Angriff auf F&E. Die isolierte Bot-Reaktion wählt beide Schritte.
  Der Runner entfernt sein Tag im nächsten Zug. Die Gelegenheit zur
  Entsorgung ist damit zeitkritisch. Beide freien Fortsetzungen enden
  0 zu 7.
- **013/99.** Die [Anforderung für eine zusätzliche Aktivierung](../../../packages/ai/src/corp/defense/defense-discovery-support.ts#L185)
  betrifft eine andere Kopie als die bereits aktive Crystal Wall.
  Die aktive Kopie allein stoppt den geprüften Run. Die gemeinsame
  Reserveprüfung meldet keine Lücke. Geld und Marker tauschen die
  Reihenfolge. Am Zugende sind vier Credits verfügbar. Die Partien
  enden mit demselben Zustandswert und 7 zu 0.

### Finanzierung nach der Korrektur

Oldboy Bot und Maestro Bot H nutzen denselben [Vergleich der Schutzreserven](corp-plan-contracts.md#schutzreserve-bei-einem-planwechsel).
Die strategischen Gewichte bleiben gleich. Die gemeinsame Berechnung
verändert, welche Aktionen beide Bots zur Wahl haben.

| Originalstellung | Freie Wahl beider Bots an genau dieser Stelle | Begründung |
| --- | --- | --- |
| 051/308 | Grundgeld, danach 14 Credits | Der Einbau vor dem leeren r2 würde die HQ-Verteidigung für 13 Credits um zwei Credits verfehlen. Auch wenn der Runner sich vorbereiten kann, bleibt der Zugriff teurer. |
| 072/185 | Elena Laskova entsorgen, danach 6 Credits | Riddler braucht zwei Credits für die Aktivierung und zwei für die zusätzliche Subroutine. Die acht Credits für Sumo 2008 sind damit entbehrlich. |
| 013/99 | Priority Requisition entwickeln, danach 3 Credits | Die aktive Crystal Wall reicht aus. Die zweite Kopie erfordert hier keine Reserve. |

Alle sechs Einzelschritte wurden aus dem gespeicherten Zustand mit den
damaligen Bot-Eingaben ausgeführt und per Replay bestätigt. Eine
zusätzliche native Stellung prüft die tatsächliche Lücke mit einem freien
Geldklick, einem gebundenen Klick und abgefangenem Einkommen.

**Freie Partien ab Spielbeginn.** Beide Bots spielten je Start dieselbe
Befehlsfolge gegen den festen Runner. Alle sechs Replays stimmen.

| Start | Erste Änderung gegenüber der Ausgangsfassung | Ergebnis Corp zu Runner vorher → nachher | Befehle je Bot |
| --- | --- | --- | ---: |
| 051 | 308, Grundgeld statt ICE vor r2 | 7 zu 4 → 7 zu 4 | 332 |
| 072 | 167, Einbau in r2 statt weiterem Sparen | 0 zu 7 → 2 zu 8 | 360 |
| 013 | 98, Entwicklung statt weiterem Sparen, Wertung bei 101 | 7 zu 0 → 7 zu 0 | 181 |

Nur 051 erreichte die ursprüngliche Entscheidung unverändert. Die
Ergebnisse von 072 und 013 lassen sich daher nicht der einzelnen Aktion
bei 185 oder 99 zuschreiben. Kein Sieger wechselte. Aus diesen drei
bekannten Starts folgt keine Aussage über die allgemeine Spielstärke.

**Grenze der Wiederauffüllung.** Eine erste Fassung stellte auch bereits
gebundene Klicks für Grundgeld zur Verfügung. Damit entfiel in 051
bereits bei 194 das Ziehen für die Verteidigung und der Runner gewann.
Der Gegenlauf mit getrennten Budgets reproduzierte bei beiden Bots die
Ausgangsfolge bis einschließlich 307 und den Sieg der Corp. Die
[Regressionstests](../../../packages/ai/src/corp/defense/defense-protection-review.native.test.ts)
prüfen diese Budgetgrenze unabhängig vom Partieausgang.

Die privaten Nachweise einschließlich `Fest.mts`, `Partien.mts` und
`Nachpruefung.md` liegen im Meister-Worktree unter
`docs/Berichte/Projekt-Meister/B2.1/Finanzierung-02da4c9b933/`.
Die Voruntersuchung liegt zusätzlich im Hauptcheckout unter
`docs/Berichte/Projekt-Meister/Finanzierung-02da4c9b933/`.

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
