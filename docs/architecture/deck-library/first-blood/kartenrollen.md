# First Blood · Kartenrollen nach Spielphase

[First Blood](first-blood.md) beschreibt, wie die Analyse aus Kartenfakten
Siegwege ableitet. Die folgenden Beispiele erklären die Bedingungen und
Grenzen einzelner Empfehlungen. Sie dienen der Diagnose.

Eine Direktive verbindet **eine Verwendung einer Karte** mit einem erkannten
Spielweg. Dieselbe Karte kann in einer Phase beim Installieren helfen und
beim Aktivieren schaden. Entscheidend ist der Bedarf der Liste. Ein fester
Spielzug, eine bestimmte Deck-ID oder ein Kartenname entscheidet darüber
nicht.

## Was die drei Phasen bedeuten

| Phase | Frage | Beispiel |
| --- | --- | --- |
| Aufbau | Was erweitert dauerhaft die eigenen Möglichkeiten? | Auswahl aus dem Stack installieren, Handlimit erhöhen, zusätzliche Aktionen für später bereitstellen. |
| Vorbereitung | Was fehlt für einen belastbaren Versuch? | Kosten der Folge reservieren, fehlende Partner suchen, den vorigen Runner-Zug als Auslöser prüfen. |
| Abschluss | Welche Mittel können das Ziel im verbleibenden Zeitfenster erreichen? | Nachschub zwischen Treffern beschaffen, bereitgehaltene Aktionen einsetzen oder einen vorhandenen Tag verwerten. |

`prioritize` bezeichnet einen vorrangigen Beitrag, sofern die Bedingungen
zutreffen. `conditional` verlangt einen konkreten Anlass. `hold` empfiehlt
Zurückhalten. Jede Priorität lässt Raum für andere Spielwege. Auch eine
vorrangige Verwendung kann unfinanzierbar oder gefährlich sein.

[Die Auswertung](../../../../packages/ai/src/first-blood.ts) liefert alle drei
Phasen nebeneinander. Sie kennt weder die aktuelle Hand noch einen Gegner.
Sie bestimmt keine aktive Phase, vergibt keine Punkte für Spielaktionen und
verändert keine LegalActions. Erst eine spätere KI-Anbindung könnte prüfen,
welcher Bedarf in der aktuellen Spielsituation tatsächlich besteht.

## Was die Fixer-Partie gezeigt hat

Der menschliche Runner gewann mit TRQ 14 gegen „Fast Advance, Baby“ ohne
einen Run. Auf sechs eigene Aufbauzüge folgten drei Faked Hits im siebten
und vier im achten Zug. Der letzte Treffer ließ eine Handkarte übrig.
Die Partie belegt diesen Ablauf. Sie belegt weder eine optimale Aufteilung
noch einen Sieg bei gleichzeitiger Flatline. Zur Gutschrift gilt die
[Reihenfolge der Prävention vor dem Hirnschaden](../../card-rules/runner-bad-publicity.md).

**Karten auswählen.** Vor dem ersten Angriff nahm der Runner über acht
N.E.T.O.-Aktivierungen 16 Karten auf, darunter keinen Faked Hit. Dadurch
blieben die Treffer im Stack konzentriert. Welche Karten der Runner
jeweils abgelehnt hat und ob er das absichtlich tat, ist unbekannt.
Bei neun bis zehn verbleibenden Treffern stieg die rechnerische Chance
auf mindestens einen unter vier Karten von 66,68–71,12 % bei 39 Karten
auf 88,70–91,93 % bei 23 Karten. Die Spanne berücksichtigt die unbekannte
Zusammensetzung der ersten Hand und des einzelnen Nachziehens. Die
Rechnung setzt eine zufällige Reihenfolge und Ziehen ohne Zurücklegen
innerhalb jeder Auswahl voraus. Sie beschreibt keine Siegchance.

**Die letzten vier Treffer finanzieren.** Der Abschluss begann mit einer
Handkarte, 27 Credits nach den laufenden Verlusten und vier Aktionen.

| Mittel | Beobachtete Rechnung | Bedeutung |
| --- | --- | --- |
| Aktionen | Vier Treffer, vier Auswahlen und eine Kreditinstallation verbrauchten neun Aktionen. Fünf installierte Preying Mantis lieferten die fünf zusätzlichen Aktionen. | Den Bedarf an Aktionen einschließlich des Nachschubs ermitteln. Die Zusatzaktionen erst bei Bedarf auslösen. |
| Credits | 27 + 12 aus Loan from Chiba − 13 für ausgewählte Karten − 20 für Treffer = 6. | Auch die Beschaffung der Karten kostet Geld. Eine weitere Finanzierung kann sich im Abschluss noch lohnen. |
| Handkarten | 1 + 13 aufgenommene Karten − 1 installierte Karte − 4 Ereignisse − 8 Karten durch Schaden = 1. | Die benötigten Karten können über mehrere Aktionen eintreffen. Nach dem fünften und sechsten Treffer war die Hand leer. |

Die vier Auswahlen brachten nacheinander vier, zwei, drei und vier Karten
auf die Hand. Auch ein zweites Exemplar einer bereits installierten Karte
konnte Schaden aufnehmen. Der Schaden trifft zufällig und kann ebenso
den nächsten benötigten Treffer entfernen. Eine leere Hand kann bei einer
nutzbaren installierten Nachschubquelle noch eine Fortsetzung erlauben.
Ein negatives Handlimit bei der Abwurfprüfung bleibt gefährlich.

## Zweite Partie mit Neato-chism from Chiba

Die Referenzliste R8e gewann ebenfalls im achten Runner-Zug gegen
„Fast Advance, Baby“ ohne Run. Der Runner verteilte die Treffer diesmal
auf fünf Züge. Er finanzierte sie aus wiederkehrenden Einnahmen und
benötigte im Schlusszug keine Zusatzaktion.

| Eigener Zug | Treffer in diesem Zug | Publicity danach | Handlimit danach | Einnahmen aus Conferences zu Zugbeginn |
| --- | ---: | ---: | ---: | ---: |
| 1–3 | 0 | 0 | 8 | 0, 4 und 8 Credits |
| 4 | 1 | 1 | 6 | 10 Credits |
| 5 | 2 | 3 | 2 | 12 Credits |
| 6 | 1 | 4 | 2 | 12 Credits |
| 7 | 1 | 5 | 0 | 12 Credits |
| 8 | 2 | 7 | −4 | 12 Credits |

Der Militech MRAM Chip lag ab Zug drei, der zweite Chip ab Zug sechs.
Mantis, Fixer-at-Large wurde in Zug zwei gespielt. Welches Ziel der Runner
damit gesucht hat, bleibt im Protokoll offen.

### Was kostet ein Run?

Elf [Top Runners’ Conferences](../../../../packages/cards/src/specs/originalset-v1/onr_v1_184_top-runners-conference.card-spec.ts)
stehen in der Liste. Sechs waren installiert. Insgesamt lieferten sie
70 Credits. Bereits der Beginn eines Runs trasht die installierten Exemplare.
Ob der Run erfolgreich ist, spielt dafür keine Rolle.

Die Auswertung erfasst den Verlust je Zahlungstermin. Bei sechs aktiven
Exemplaren kosten zwei noch benötigte Zuganfänge rechnerisch 24 Credits,
sofern die Karten sonst im Spiel blieben. Vor der ersten Installation
oder bei einem sofortigen Abschluss ohne weiteren Zuganfang entfällt
dieser Verlust. Bereits erhaltene Credits bleiben verfügbar. Der Befund
begründet eine Abwägung und kein allgemeines Run-Verbot.

### Welche Punkte kann die Gegenseite ermöglichen?

Zwölf Faked Hits liefern je einen direkten Versuch. Die vier Exemplare von
[Back Door to Netwatch](../../../../packages/cards/src/specs/proteus/onr_proteus_129_back-door-to-netwatch.card-spec.ts)
liefern **keinen unabhängig verfügbaren Punkt**. Ein eigener Run ist für
die Reaktion nicht erforderlich. Der Runner muss die Ressource vorab
verdeckt installieren, dann bei einem erfolgreichen Trace drei Credits
zahlen und die Ressource verbrauchen.

| Situation | Nutzen der Reaktion |
| --- | --- |
| Kein erfolgreicher Trace | Kein Aktivierungsfenster und kein Punkt. |
| Die Folge besteht nur aus Tags | Der Runner kann die Wirkung aufheben. Das bringt keinen Punkt. |
| Die Folge enthält mindestens einen anderen Effekt | Das Aufheben löst einen Versuch aus, der Korp einen Publicity-Punkt zu geben. Das gilt auch bei zusätzlichen Tags. |

Zum Beispiel kann [Underworld Mole](../../../../packages/cards/src/specs/proteus/onr_proteus_053_underworld-mole.card-spec.ts)
nach einer Ressourceninstallation einen passenden Trace ohne Run auslösen.
Der konkrete Gegner hatte keine Trace-Quelle. Das ist eine nachträgliche
Feststellung aus dem gespeicherten Deck. First Blood liest keine
gegnerische Liste. Die Hintertür bleibt als situative Abwehr erkennbar,
ohne automatisch ein Suchziel des direkten Plans zu werden. Als zulässige
Ressource kann sie über N.E.T.O. zum Schadenspuffer beitragen.

### Wann müssen die letzten Treffer fallen?

Mit beiden Chips betrug das Handlimit vor Schaden zehn. Nach dem fünften
Treffer war es null. Der Runner warf vier Karten ab. Ein weiteres reguläres
Zugende nach Treffer sechs hätte bei unverändertem Limit zum Verlust
geführt. Für den Abschluss mussten daher mindestens zwei Treffer im
letzten Zug liegen. Mit nur dem Militech-Chip wären es unter denselben
Annahmen drei gewesen, ohne beide Chips fünf.

Der Schlusszug begann mit leerer Hand und neun Credits vor der Auszahlung.
Sechs Conferences erhöhten den Vorrat auf 21. Zwei N.E.T.O.-Aktivierungen
lieferten acht Karten für acht Credits. Die zwei Faked Hits kosteten zehn
weitere Credits. Am Ende blieben zwei Handkarten und drei Credits.

**Zwei verschiedene Reserven.** Sechs beliebige Handkarten einschließlich
der beiden Treffer reichen mengenmäßig zum Überleben des Schadens.
Damit nach dem ersten Ausspielen selbst bei Verlust zweier weiterer
Treffer noch ein Exemplar übrig bleibt, müssen vorab vier der Karten
Faked Hits sein. Genau diese vier lagen unter den acht aufgenommenen
Karten. Die Rechnung deckt zufälligen Kartenverlust ab. Sie garantiert
weder die nötigen Ziehungen noch die Gutschrift der Punkte.

## Wie die Auswertung den Befund überträgt

[Die Kartenfakten](../../../../packages/ai/src/first-blood-support.ts)
beschreiben Wirkungen, erlaubte Kartentypen, Kosten und Fristen.
[Die Spielwege](../../../../packages/ai/src/first-blood-paths.ts) bestimmen,
welche Aufgaben dafür infrage kommen. Die
[Direktiven](../../../../packages/ai/src/first-blood-directives.ts) nennen
Karten-ID, Weg, Verwendung, Zweck, Priorität je Phase und Bedingungen.
Kosten und Auslöser bleiben mit der zugehörigen Karte verknüpft.

### Runner

Bei einem erkannten Kandidaten für direkte Publicity gelten folgende
Zuordnungen. Ein einzelner Beitrag in einer anderen Liste löst diese
Gruppe von Direktiven nicht aus.

| Verwendung | Aufbau | Vorbereitung | Abschluss | Bedingung oder Risiko |
| --- | --- | --- | --- | --- |
| Treffer spielen | Zurückhalten | Bedingt | Vorrang | Finanzierung, weitere Treffer und Überleben bis zur Gutschrift prüfen. Sechs direkte Punkte lassen von null eine Lücke. |
| Wiederholbare Auswahl installieren | Vorrang | Vorrang | Bedingt | Mindestens ein sinnvolles Ziel muss zur Auswahl passen. Die Aktivierung benötigt eigene Mittel. |
| Fehlende Komponenten auswählen | Vorrang | Vorrang | Vorrang | Nur angebotene, passende Karten berücksichtigen. N.E.T.O. kann den Chip nicht direkt nehmen, aber die Suchkarte erreichen. |
| Treffer im Stack konzentrieren | Bedingt | Bedingt | Zurückhalten | Nur bei freier Handkapazität und ausreichenden Credits andere Karten entnehmen. Die Kosten der weiteren Folge berücksichtigen. |
| Hand als Schadenspuffer auffüllen | Zurückhalten | Bedingt | Vorrang | Auch überzählige Exemplare können helfen. Die Auswahl erhöht das Handlimit nicht. |
| Folgetreffer gegen zufälligen Verlust absichern | Zurückhalten | Bedingt | Vorrang | Bei mehreren noch nötigen Treffern zusätzliche Exemplare und bezahlbaren Nachschub berücksichtigen. |
| Laufendes Einkommen aufbauen | Vorrang | Bedingt | Zurückhalten | Erst der nächste eigene Zuganfang liefert Geld. Bis dahin muss die Quelle erhalten bleiben. |
| Laufendes Einkommen schützen | Vorrang | Vorrang | Bedingt | Bei einem Run alle betroffenen Installationen und noch benötigten Zahlungen einrechnen. |
| Zusatzaktionen installieren | Vorrang | Vorrang | Bedingt | Die Installation selbst verbraucht eine Aktion. |
| Zusatzaktionen auslösen | Zurückhalten | Zurückhalten | Vorrang | Nur bei einer Aktionslücke. Bei Fortsetzung bleibt der verzögerte Schaden am Zugende fällig. |
| Handlimit erhöhen | Vorrang | Vorrang | Bedingt | Relevant bei Hirnschaden. Die Erhöhung verschiebt die Frist und verhindert keinen Schaden. |
| Kredit aufnehmen | Vorrang | Bedingt | Bedingt | Finanzierungslücke, laufende Verluste je Exemplar und Zahlungspflicht beim Verlassen des Spiels abwägen. |
| Fehlende Komponente suchen | Bedingt | Bedingt | Bedingt | Zulässiges Ziel muss noch im Stack sein. Suchkosten und späteren Einsatz einplanen. |

Unabhängig von der direkten Reichweite sind Installation und Einsatz der
Trace-Abwehr in jeder Phase bedingt. Eine unbekannte ICE-Karte allein ist
kein Beleg für eine verwertbare Gelegenheit. Bei sechs direkten Punkten
bleibt die Lücke von einem Punkt auch mit vier Hintertüren bestehen.

Für dieselbe direkte Quelle weist die Auswertung je Zahl verbleibender
Einsätze den gedruckten Preis, den kumulierten Kartenbedarf und den
Handlimitverlust ohne Prävention aus. Vier Faked Hits benötigen insgesamt
zwölf Karten einschließlich der vier Ereignisse, wenn der Runner alle
Treffer überlebt. Zehn können rechnerisch genügen, **falls** die letzte
Gutschrift den Sieg trotz Flatline auslöst. Das ist eine bedingte Untergrenze.
Eine konkrete Reihenfolge, die Verfügbarkeit passender Karten oder der
Erfolg gegen eine Antwort der Korp sind damit nicht nachgewiesen.

### Korp

Bei Tag-Verwertung richtet sich die Vorbereitung nach dem passenden
Auslöser und der Finanzierung des Folgeangriffs. Ein bereits vorhandener
Tag kann die eigene Vorbereitung überflüssig machen. Fehlt die Verwertung
in der Liste, entsteht aus einer Tag-Quelle allein keine Direktive für
diese Schadensfolge. Bei TRAP! kann ein einziger bezahlter Zugriff sowohl
Schaden verursachen als auch ein späteres Tag-Fenster eröffnen. Die
Direktive bindet beide Wirkungen an dieselbe Zahlung und dieselben
Zugriffsbedingungen.

## Gegenproben und Grenzen

Die [Prüfungen](../../../../packages/ai/src/first-blood.test.ts) verwenden
aggregierte Größen aus der Partie. Sie prüfen außerdem einen anderen
Handlimitbonus, eine Auswahl ohne passende Ziele, den Wegfall der
direkten Treffer und die beiden Hälften der Korp-Kombination. Die Analyse
braucht weder Protokoll noch gespeicherte Kartenreihenfolge.

Beim damaligen Abgleich der 139 Standardlisten ergaben sich mit `fb03-paths-v4`
52 Direktiven für sieben Runner-Listen und 78 für 27 Korp-Listen.
Acht Listen enthalten Einkommen, das bei Run-Beginn entfällt. In zwei
davon stützt es den untersuchten direkten Publicity-Plan. Zwei Listen
enthalten die bedingte Trace-Reaktion.
Die übrigen Listen sind durch diese Verwendungsmuster noch nicht
beschrieben. Fehlende Direktiven erlauben keine Aussage über die
Spielstärke oder die Eignung einer KI.
