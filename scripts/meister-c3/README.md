# Meister · Geldzug und Schutz von HQ

[Projekt Meister](../../docs/architecture/ai/projekt-meister.md#alternativen-und-spätere-arbeiten) ·
[Vergleichsregeln der Corp](../../docs/architecture/ai/corp-plan-contracts.md#freie-pläne-gemeinsam-bewerten)

## 1. Entwicklungsfälle finden

Die früheren B2-Gegenproben 50, 66 und 76 sowie der Agenda-Gegenfall 59
bleiben historische Befunde. Der ursprüngliche Versuchsplan mit beiden
Seeds, die Starts und Einzelbelege fehlen im früheren Worktree und an
den geprüften lokalen Sicherungsorten. Die öffentliche Entwicklungswahl
aus `corp-paired-decks.mts` liefert die acht Corp- und vier Runnerlisten.
Sie liefert keine B2-Seeds. Nummern im Folgenden gehören zu **neuen**
Partien auf `644be6a61c`. Der technische Vorlauf zählt nicht mit.

Ein frischer Start je Paarung, dann bei weniger als neun betroffenen
Starts ein zweiter Block von 32 und gegebenenfalls ein letzter Block
von 16. Bei 80 endet die Suche. Alle Treffer des letzten Blocks zählen.
Zu Beginn stehen die 80 Startkennungen, beide Zufallsquellen und die
nativen Prüfsummen fest. Beide Seiten spielen frei auf Hard, Unlimited,
sieben Agendapunkte. Die Corp verwendet Maestro H. Eine Partie am Limit
von 600 Aktionen bleibt separat. Keine Ersatzstarts. Ein technischer
Fehler unterbricht den betroffenen Prozess. Nach Ursachenklärung nur
die fehlenden Kennungen nachholen und den Fehler ausweisen.

Die erste passende Entscheidung einer abgeschlossenen Partie zählt.
Maestro wählt den Basiscredit anstelle einer bereits angebotenen
Geldoperation mit mehr freien Credits in der Vorschau. Einziger Unterschied
der Wertbeiträge ist der geringere bedingte Punktverlust. Obergrenze,
möglicher Zugriffssieg und gemeinsamer Rez-Bedarf müssen gleich sein.
Die ursprünglichen Indizes binden auch Teilbewertungen. Alle Wechsel
werden separat gespeichert. Für den Gegenfall mit Agendaeinbau die erste
passende Wertungsinstallation mit Wechsel zu Grundgeld gesondert untersuchen.
Spielausgang und spätere Neuplanung sind keine Auswahlmerkmale.

Im Worktree unter `docs/Berichte/Projekt-Meister/C3/` bleiben Manifest,
Einzelbelege und Gegenproben lokal. Die folgenden Aufrufe erfolgen vom
Repository-Stamm mit Node 24, installierten Workspace-Abhängigkeiten
und einem unbenutzten Ausgabeort. Bereits vorhandene Belege werden
nicht überschrieben. Das Manifest entsteht vor dem ersten Start.

```powershell
node --import tsx scripts/meister-c3/screen.mts init
node --import tsx scripts/meister-c3/block.mts 1 32 3
node --import tsx scripts/meister-c3/count.mts 32
```

Bei Bedarf `block.mts 33 64 2` und `count.mts 64`, danach gegebenenfalls
`block.mts 65 80 2` und `count.mts 80` anwenden. Für einzelne ausstehende
Kennungen akzeptiert `screen.mts run` die Startnummern als Argumente.
Jede Partie prüft Sicht und tatsächliche Aktion, Eingabe- und
Ausführungsbindung, Replay und Endhash. Der Serienbericht zählt nur
regelgerecht beendete Partien und weist die Ausfälle mit Kennung aus.

## 2. Den Verlauf ab einem einzigen Klick prüfen

`node --import tsx scripts/meister-c3/pair.mts 5/38` untersucht beispielsweise
den neuen Start 5 bei Befehl 38 (ab null). Im ersten Lauf muss die
unveränderte Kontrolle die archivierten Befehle und Bindungen bis zum
Endhash bestätigen. Im zweiten setzt der Simulator nur für diesen Klick
den H-Vergleich aus. Der reguläre Planer muss seine zuvor gebundene
Vorauswahl tatsächlich ausführen. Bis dahin müssen Eingaben, Befehle
und Planbindungen übereinstimmen. Ab dem nächsten Befehl reagieren
beide Seiten frei. Eine abweichende Vorauswahl macht die Probe ungültig.

Am tatsächlichen ersten Hauptfenster des Runners erstellt die Simulation
eine neue Corp-Sicht. Die Verteidigung beurteilt das Zugriffsrisiko mit
`assessCorpAgendaWindowRisk` (A6/A7). Vom allgemeinen Guthaben nach
Pflichtzahlungen und Verfall zweckgebundener Credits wird das gemeinsame
Rez-Budget einmal abgezogen. Es ist eine kalkulierte Reserve. Tatsächliche
Zahlungen, Veränderungen der Hand und Agendaeintritte erscheinen in den
Befehlsbelegen (A9). Ein offener oder fehlender Vergleich bleibt offen.

Eine bessere Finanzierung bei gleichem Schutz verlangt mindestens einen
zusätzlichen freien Credit ohne höhere Exposition, höheres Maximum oder
neu mögliche Niederlage durch Zugriff, bei erhaltener Wertung und Abwehr
bis zum Ende des nächsten Corp-Zugs. Die Wertung der ursprünglichen
Agenda bis zum zweiten folgenden Corp-Zug und der Sieger werden gesondert
betrachtet. Nur die damalige Corp-Sicht darf später die Wahl beeinflussen.

`node --import tsx scripts/meister-c3/compare.mts 80 --check-swaps`
prüft die Paare für die erste passende Wahl je vollständigem Start
sowie die erste Agenda-Gegenprobe. Bei unterschiedlichen Geldständen
muss der Tausch der beiden Runner-Messungen in beide Richtungen
scheitern. Die Ereignisse zeigen jede Installation getrennt von einer
Aktivierung. Das Zahlungsjournal und der Stand vor und nach dem Befehl
sind getrennte Angaben. Öffnet die Aktivierung eine Auswahl, gehört
erst die bestätigte Zahlung zur ursprünglichen Aktion. Die Messung
endet für Abwehr und Zahlung nach dem folgenden Corp-Zug. Die getrennte
Liste der Zugänge zur Punktezone umfasst einen weiteren Corp-Zug.
Sie enthält die Karteninstanz und vermerkt, ob sie beim ersten Vergleich
im HQ der Corp lag.

## 3. Ein einzelner Versuch in Maestro H

Vorab festgelegt anhand der Einzelproben. Beide freien Geldpläne
sehen nach dem ersten Schritt eine Ziehaktion vor. Der Vergleich
bewertet für beide stattdessen einen Zugabschluss ausschließlich
mit weiteren Basiscredits. Der Wechsel zum Basiscredit gewinnt
allein durch den geringeren geschätzten Punktverlust. An dieser
Stelle kann der geplante Nachzug die Annahme eines dauerhaft
volleren HQ entkräften. Ein Nachzug ist weder sicher noch kostenlos.
Er verändert auch F&E.

Nur im Versuch unterbleibt dieser Wechsel. Voraussetzung sind
allgemeines, sofortiges und höheres Einkommen durch die Operation,
ein ungebundener Basiscredit für Restkapazität, eine eigene Agenda
im angreifbaren HQ sowie gleiches Maximum und gleicher Rez-Bedarf.
Ein Zugriffssieg muss in beiden Fällen möglich oder in beiden
ausgeschlossen sein. Weitere
Wertbeiträge müssen übereinstimmen. Fortsetzungen, gebundene
Finanzierung, der letzte Klick, Einbau und tatsächliche Ziehkarten
sind keine Grundlage für einen Eingriff. Es entsteht keine
zusätzliche Vorschau. Die bisherige Vorauswahl bleibt bestehen.

## 4. Reichweite vor einem Spielstärkevergleich

Die erste Abweichung kann nur an einem dokumentierten Wechsel von H
liegen. Alle Wechsel der Ausgangspartien durchsuchen, auch nach der
ersten Gelegenheit. Auf den betroffenen Starts den Schalter für die
ganze Partie einschalten und die Übereinstimmung bis zur ersten
Abweichung prüfen. Zusätzlich mindestens den letzten Klick, den
Agendaeinbau und die Folgelinie mit Installation gegenprüfen.

Für die Übertragung auf weitere Listen acht separate Entwicklungsstarts
mit zwei neuen Corp- und zwei neuen Runnerlisten des öffentlichen
Entwicklungspiloten. Zwei neue Seedpaare je Kombination von
Superserum Control Grid und Chrome Rush Bureau mit Blink Pressure Rig
und Deep Market Engine. H und Versuch jeweils vollständig spielen.
Keine Wiederverwendung einer Stellung oder eines Spielausgangs aus
der Stellungsprognose. Keine Erweiterung nach Sichtung der Ergebnisse.

Nur wiederholbarer Nutzen auf mindestens zwei Corp-Listen bei erhaltenen
Gegenfällen und ausreichender Häufigkeit rechtfertigt eine weitere
Prüfung. Bei einem negativen oder offenen Ergebnis bleibt der Schalter
aus. Weder Siege der Einzelproben noch die acht zusätzlichen Paare
liefern eine Schätzung des künftigen Spielstärkegewinns.

Die privaten Variantenläufe verwenden dieselbe Umgebung wie Schritt 1.
Vor dem ersten Start das feste Programm mit `reach.mts init` schreiben.
Für diesen Serienstand gehören die Nummern 1 und 2 zu den möglichen
Eingriffen, 3 bis 5 zu den Gegenfällen und 6 bis 13 zu den neuen Paaren.
Die beiden Gruppen von Startnummern können getrennt laufen.

```powershell
corepack pnpm --filter @netgrid/ai exec vitest run src/simulation/corp-planned-hq-draw.native.test.ts
node --import tsx scripts/meister-c3/reach.mts init
node --import tsx scripts/meister-c3/reach.mts run 1 3 5 7 9 11 13
node --import tsx scripts/meister-c3/reach.mts run 2 4 6 8 10 12
node --import tsx scripts/meister-c3/reach.mts report
```

Der Bericht gleicht die geprüften H-Verläufe mit den vollständigen
Varianten ab. Bei unveränderter Wahl müssen auch Eingaben, Bindungen,
Befehle und Endhash übereinstimmen. Bei einer Abweichung müssen
Vorgeschichte, Angebot und beide bewerteten Zeilen bis zur betreffenden
Wahl passen. Nur bei gleichem gesamten Befehlsverlauf wie in der
Einzelprobe übernehmen wir deren Messung des ersten Runner-Fensters.
