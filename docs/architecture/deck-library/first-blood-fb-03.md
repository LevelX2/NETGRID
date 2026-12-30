# First Blood · FB-03 · Strategie und Kartenrollen

> Historische Unterlage. Für den aktuellen Stand und alle weiteren Arbeiten gilt die [Projektseite First Blood](first-blood/first-blood.md).

Stand 27.12.2026 · Prüfstand FB-03 mit `fb02-facts-v4` und `fb03-paths-v4`

**Abgeschlossen für den Umfang von [FB-03](first-blood/first-blood.md#siegwege).**
Die Auswertung ermittelt für Runner und Korp die ersten sechs Bereiche
des Befunds. Der [Markertransfer](first-blood/nachweise.md#vapor-ops)
ist seit `fb03-paths-v5` korrigiert. [FB-04](first-blood-fb-04.md)
bewertet die vorhandenen KI-Nachweise. [FB-05](first-blood/deckauswahl.md)
zeigt die erkannten Siegwege und belegten KI-Einschränkungen an.
Die [Abnahme in FB-06](first-blood/nachweise.md#deckanalyse-und-gegenproben)
ergänzt Zugriffsersatz, Aktivierungen und bedingten ICE-Schutz in
`fb02-facts-v5` und `fb03-paths-v6`.

## Was aus der Liste hervorgeht

[Der eigene Einstieg](../../../packages/ai/src/first-blood.ts) nimmt die
gebundenen Kartenfakten aus FB-02. Für Standardlisten sind diese Fakten
vorberechnet. Für eigene Decks entstehen sie aus der normalisierten Liste
unter denselben Regeln. Die abgeleiteten Wege lassen sich separat berechnen.
Die Profilroute und die Eingaben der spielenden KI bleiben unverändert.

| Frage | Befund | Grenze |
| --- | --- | --- |
| Welches Ziel trägt die Liste? | `strategy.mainGoal`, `identification` und `competingGoals` trennen ein klares Ziel, konkurrierende Ziele, einen bedingten Kandidaten und offene Absicht. | Die Vollständigkeit bleibt ausdrücklich `partial`. Auch ein klares Muster kann weitere Wege übersehen. |
| Wie kann die Liste das Ziel erreichen? | `strategy.paths` nennt Kennung, Ziel, Zuordnung, Bedingungen, Quellen, Kopien und Chance auf mindestens eine Quelle unter fünf Karten. | Die Chance bezieht sich auf eine zufällige Auswahl ohne Zurücklegen, Suche oder Neuziehen. Sie sagt nichts über den Ausgang der Partie. |
| Wozu dient eine Karte? | `strategy.cards` trennt Verwendungen und Voraussetzungen je Kartendefinition. Auch die Rolle einer Karte ohne eigenen Siegbeitrag kann erkennbar sein. | Fehlt die Zuordnung, bleibt sie offen. Eventuelle Hinweise bleiben zur Prüfung erhalten und tragen allein keine Zuordnung. |
| Was gehört zusammen? | Die seitenspezifischen Befunde nennen Partner, Auslöser, Kosten, Ersatz, Reihenfolge und gemeinsam verbrauchte Mittel. | Direkte, bedingte und zufällige Erträge getrennt betrachten. Für zwei alternative Verwendungen denselben Vorrat nur einmal zählen. |
| Welche Stellung hilft? | `needs` und die [Direktiven](first-blood/kartenrollen.md) zeigen beispielsweise den Bedarf an Karten, einer Reserve oder einem erfolgreichen Run. | Nur für einzelne Verwendungen gibt es eine Priorität nach Spielphase. Die aktive Phase und der beste Zug bleiben offen. |
| Was kann den Weg verhindern? | Fehlende Paare, konkurrierende Ausgaben, Fremdauslöser, Kosten und Verlustrisiken bleiben sichtbar. | Weder ein Zahlenspiel noch eine beobachtete Partie belegt die sichere Ausführung. |

## Auswahl des Hauptziels

Die [gemeinsame Einordnung](../../../packages/ai/src/first-blood-strategy.ts)
unterscheidet starke Indizien für die Absicht, bedingte Wege und einzelne
Beiträge. Gibt es starke Indizien für genau ein Ziel, wird es Hauptziel.
Weitere bedingte Wege bleiben sichtbar. Bei mehreren gleichrangigen Zielen
bleibt der Vorrang offen. Ohne starke Indizien zeigen wir bedingte Kandidaten.
Einzelbeiträge, Kartenziehen und Einkommen begründen allein kein Ziel.

Die Kriterien sind überprüfbare Annahmen für diese Revision. Auch bei
klar erkennbarer Absicht bleiben Spielstärke und KI-Unterstützung offen.

- **[Runner](../../../packages/ai/src/first-blood-runner.ts).** Direkte
  Punkte gelten ab einem Fehlbetrag von höchstens einem Punkt als starkes
  Indiz. Für die Kombination zählen nur Einsätze mit genügend Connections
  für die erforderlichen Paare. Ein bereits starker direkter Vorrat wertet
  einen kleinen zusätzlichen Paarvorrat nicht automatisch auf. Ein
  eigener Run ist für diese beiden Beiträge entbehrlich. Ein gegnerischer
  Trace zählt nicht zum festen Vorrat. Zufallsertrag über HQ zusammen
  mit einer Belohnung für beide Zentralen stützt die Absicht auch bei
  offener Ausbeute. Für Erschöpfung müssen Abbau und erzwungenes Ziehen
  zusammenkommen, um als starkes Indiz zu gelten. Für Agendazugriff zählen
  mehrere Zugangsmittel mit Mehrfachzugriff, Punkteersatz oder ICE-Abbau.
- **[Korp](../../../packages/ai/src/first-blood-corp.ts).** Eigene
  Tag-Quelle und mehr als eine Verwertungskopie stützen die Flatline-Absicht.
  Eine vorhandene Markierung kann eine fehlende Quelle ersetzen.
  Zugriffsschaden bleibt vom Zugriff abhängig. Für ein starkes Indiz
  zugunsten der Wertung zählen neben Agenden direkte Marker oder Transfer.
  Alternativ zählt ICE mit Run-Ende zusammen mit Mietkauf oder kostenlosem
  Rez nach Wertung. Allein aus Pflichtagenden oder gewöhnlichem ICE lässt
  sich der Vorrang gegenüber einem anderen Siegweg nicht ablesen.

## Gegenproben und Ergebnis

Die [offenen Erwartungen aus FB-01](first-blood/referenzfaelle.md#offene-referenzfälle)
bleiben unverändert. Die [Referenzprüfung](../../../packages/ai/src/first-blood-references.test.ts)
rekonstruiert alle 39 Fassungen einschließlich der Mengenänderungen,
prüft die Listenprüfsummen und übergibt der Analyse die jeweilige Liste
mit ihrem Regelkontext. Die [weiteren Prüfungen](../../../packages/ai/src/first-blood.test.ts)
decken unter anderem Importe, geänderte Bindungen, beide Partien und die
Gleichheit der bisherigen Strategieprofile ab.

| Gruppe | Unterscheidendes Ergebnis |
| --- | --- |
| R1 bis R1c | Sechs Cascade und sechs Skivviss unterstützen Erschöpfung. Das Ziehen aus leerem F&E entscheidet. Mehrfachzugriff ersetzt keinen Ziehversuch. Acht Inside Job helfen trotz fehlender Brecher. Für Score! sind vorab fünf Credits nötig. Die WNS License sperrt den Agendasieg erst im Spiel. |
| R2 und Varianten, R8a bis R8e | Der Weg über Faked Hit bleibt bei sechs Exemplaren erkennbar, von null fehlt ein Punkt. Bei einem oder keinem Exemplar trägt das Unterstützungspaket den Plan allein nicht. Junkyard BBS erreicht nur die oberste Heapkarte für eine Aktion und einen Credit. Der erneute Treffer kostet weitere fünf. Die fünf Varianten haben 9, 10, 10, 12 und 12 Treffer und unterschiedliche Unterstützung. |
| R3, R3a, R3b, R6 | Sechs Poisoned Water Supply und ein Faked Hit ermöglichen rechnerisch sieben Versuche für 29 Credits allein für die Ereignisse. Ohne den direkten Treffer bleiben sechs. Mit zehn Connections bleiben höchstens fünf Paare und der direkte Treffer. R6 braucht 14 verbrauchte Installationen für sieben Ereignisse zu 28 Credits. Einzigartigkeit, Reihenfolge und Installationskosten kommen hinzu. Verzögerter Schaden bleibt fällig. Rückmischen garantiert kein erneutes Ziehen. |
| R4, R5, R7 | R4 und R7 haben konkurrierende Zugriffs- und Publicity-Ziele. Frame-Up braucht beide Zentralen im selben Zug, Scaldan zunächst HQ-Erfolg und später Würfelglück. R5 bietet einen Brecher, Umgehung und ICE-Abbau. R7 braucht sechs installierte Connections für drei Ereignisse. |
| K1 bis K1d | 18 gedruckte Punkte. Project Babylon ergibt bei drei Markern einen Punkt, bei fünf zwei. Speicherung, Transfer, Auszahlung und direkte Marker bleiben getrennt. Derselbe Marker kann nur einmal verbraucht werden. Anderes ICE mit Run-Ende kostet drei statt eines Credits. Unbezahlte Schulden und das Ausscheiden einer gerezzten Karte sind verschiedene Risiken. |
| K2 und Varianten | Eigene Tag-Quellen, vorhandener Tag und Verwertung sind getrennt. Der Wegfall einer Hälfte lässt Zugriffsschaden bestehen. Ein bezahlter Zugriff auf TRAP! kann beide Aufgaben mit einer Zahlung erfüllen. |
| K3 und Varianten | Bei 14, 13, einer oder keiner Mietkaufkarte beträgt die gemeinsame Chance mit Colonel Failure unter den ersten fünf Karten 72,69 %, 70,31 %, 8,87 % oder 0 %. Der Transfer bleibt bestehen. |
| K4 und K4a | Manhunt benötigt den Run-Versuch im vorigen Runner-Zug und einen erfolgreichen Trace. Die Differenz bestimmt den Ertrag. Urban Renewal und Punitive Counterstrike nutzen Tags. Political Overthrow reicht allein für sechs gedruckte Punkte. Bei Ziel sieben fehlt einer. |
| K5 | Direkte Marker, Transfer und Zusatzaktionen sind getrennte Mittel. Overtime Incentives kostet vier Credits und bringt nach der Spielaktion netto eine Aktion. |

## Katalogvergleich

`corepack pnpm check:first-blood --summary` prüft die gespeicherten
Fakten und zählt die [normalisierten Profile](../../../scripts/first-blood-catalog.ts)
im Editor-Kontext mit Ziel sieben, ohne gewählten Matchpool und ohne
festgelegte Trace-Regel. Alle 139 aktiven Standardlisten sind hier verschieden.

| Seite | Eindeutiges Hauptziel | Mehrere konkurrierende Ziele | Nur bedingte Zuordnung | Summe |
| --- | ---: | ---: | ---: | ---: |
| Runner | 36 Agendapunkte, 8 Schlechte Publicity | 3 | 18 | 65 |
| Korp | 36 Agendapunkte, 5 Flatline | 15 | 18 | 74 |

13 Muster können sich überschneiden. Zwei Standardlisten enthalten
Erschöpfungseffekte. Bei keiner wird Erschöpfung zum alleinigen Hauptziel.
Bei den Kartenrollen bleiben 617 von 1.215 Listeneinträgen des Runners
und 498 von 1.412 der Korp offen. Ein Eintrag zählt je Kartendefinition
einmal pro Liste. Die Zahlen messen die Reichweite der bisherigen Muster.
Für eine Trefferquote fehlt eine unabhängige fachliche Beurteilung aller
Listen.

## Nachweis und Grenzen

Für den Abschluss wurden die beiden First-Blood-Testdateien im KI-Paket
mit 39 bestandenen Prüfungen, der Katalogtest und die fünf Prüfungen
des Editorzugangs ausgeführt. Die Zahl der Tests im KI-Paket stimmt
zufällig mit der Anzahl der Referenzlisten überein. Mehrere Tests
vergleichen jeweils eine ganze Gruppe von Listen.

Der Abgleich mit `corepack pnpm check:standard-deck-guides` bestätigte
alle 139 bisherigen Standardprofile und Anleitungen. Der Typcheck des
KI-Pakets sowie die Prüfungen für Hints, Quellstruktur, Erreichbarkeit,
Karten-IDs und Paketgrenzen bestanden.
Seit FB-02 beschränken sich die Änderungen unter `packages/ai/src` auf
die separate First-Blood-Auswertung und ihre Tests. Es gibt keinen
Import aus der Auswertung in einen spielenden Plan oder in den Aufbau
der KI-Eingaben. In FB-03 wurden keine neuen Partien gespielt. Die
[spätere Verhaltensprüfung](first-blood/nachweise.md#neutralität-und-versionen)
einschließlich Planspeicher und Wiederaufnahme bleibt Teil von FB-06.

## Übergabe zur unabhängigen Prüfung

- **Review A – Spielregeln und Deckstrategie.** Die Mengen, Kosten und
  Zeitfenster gegen die Kartenwirkungen prüfen. Bei gemischten oder
  leicht veränderten Listen gezielt nach einer falschen Vorrangentscheidung
  und nach doppelt genutzten Mitteln suchen.
- **Review B – Architektur und Nachweise.** Die Bindung von Standard-
  und Eigenlisten, die Trennung von Kartenhinweis und gesicherter Rolle,
  die Reproduzierbarkeit der Gegenproben und die Abgrenzung zur
  [spielenden KI](first-blood/first-blood.md#zuständigkeiten)
  prüfen. Das vollständige FB-03 umfasst die Änderungen ab `0d97a5b4fc`
  einschließlich der beiden Partiebefunde.

Beide Prüfungen können mit den offenen Fällen arbeiten. Die unabhängigen
Fälle wurden in [FB-06](first-blood/nachweise.md#deckanalyse-und-gegenproben) ausgewertet. Für die Zuordnung der
KI-Unterstützung bleiben Aufbau, Übergang und Abschluss einzeln zu belegen.
Für die [Gutschrift beim siebten Treffer](../card-rules/runner-bad-publicity.md)
zählt, ob die Korp den Punkt tatsächlich verhindert hat.
