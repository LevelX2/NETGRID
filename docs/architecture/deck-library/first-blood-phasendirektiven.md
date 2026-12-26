# First Blood · Kartendirektiven für Aufbau, Vorbereitung und Abschluss

[FB-03 im Projektplan](projekt-first-blood.md#erste-muster-in-fb-03)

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

[Die Auswertung](../../../packages/ai/src/first-blood.ts) liefert alle drei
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
[offene Regelfrage](projekt-first-blood.md#beispiel-runner--trq-14--fixer).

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

## Wie die Auswertung den Befund überträgt

[Die Kartenfakten](../../../packages/ai/src/first-blood-support.ts)
beschreiben Wirkungen, erlaubte Kartentypen, Kosten und Fristen.
[Die Spielwege](../../../packages/ai/src/first-blood-paths.ts) bestimmen,
welche Aufgaben dafür infrage kommen. Die
[Direktiven](../../../packages/ai/src/first-blood-directives.ts) nennen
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
| Zusatzaktionen installieren | Vorrang | Vorrang | Bedingt | Die Installation selbst verbraucht eine Aktion. |
| Zusatzaktionen auslösen | Zurückhalten | Zurückhalten | Vorrang | Nur bei einer Aktionslücke. Bei Fortsetzung bleibt der verzögerte Schaden am Zugende fällig. |
| Handlimit erhöhen | Vorrang | Vorrang | Bedingt | Relevant bei Hirnschaden. Die Erhöhung verschiebt die Frist und verhindert keinen Schaden. |
| Kredit aufnehmen | Vorrang | Bedingt | Bedingt | Finanzierungslücke, laufende Verluste je Exemplar und Zahlungspflicht beim Verlassen des Spiels abwägen. |
| Fehlende Komponente suchen | Bedingt | Bedingt | Bedingt | Zulässiges Ziel muss noch im Stack sein. Suchkosten und späteren Einsatz einplanen. In dieser Partie wurde Mantis, Fixer-at-Large nicht gespielt. |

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

Die [Prüfungen](../../../packages/ai/src/first-blood.test.ts) verwenden
aggregierte Größen aus der Partie. Sie prüfen außerdem einen anderen
Handlimitbonus, eine Auswahl ohne passende Ziele, den Wegfall der
direkten Treffer und die beiden Hälften der Korp-Kombination. Die Analyse
braucht weder Protokoll noch gespeicherte Kartenreihenfolge.

Beim Abgleich der 139 Standardlisten ergaben sich mit `fb03-paths-v2`
40 Direktiven für sechs Runner-Listen und 67 für 27 Korp-Listen.
Die übrigen Listen sind durch diese Verwendungsmuster noch nicht
beschrieben. Fehlende Direktiven erlauben keine Aussage über die
Spielstärke oder die Eignung einer KI. Rückholung, weitere Spielwege und
die Abwägung konkurrierender Ziele bleiben in FB-03 offen.
