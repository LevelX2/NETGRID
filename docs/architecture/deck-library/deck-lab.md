# NETGRID-Decklabor

**Führende Projektseite · Stand 01.01.2027 · im laufenden Betrieb**

Das Decklabor spielt lokale KI-Partien mit festgelegten Decks und Startwerten.
Es soll technische Fehler vor dem Einsatz im Spiel finden, auffällige
KI-Entscheidungen erklären und vergleichbare Messungen für die Deckanalyse
liefern. Dafür braucht es je nach Frage unterschiedliche Gegner und Nachweise.

| Frage | Geeignete Grundlage | Grenze der Aussage |
| --- | --- | --- |
| Wo brechen Spiele ab? | Wechselnde Standarddecks, seltene Paarungen und verschiedene Mechaniken im laufenden Vorrat | Ein Fehler ist keine Niederlage. Die Zahl der gespielten Partien pro Tag hängt von der Laufzeit ab. |
| Wie spielt sich eine Liste gegen bestimmte Gegner? | Gleich besetzte Paarungen und vollständige Blöcke mit ausgewiesener Revision, KI und Regelformat | Die allgemeine Wertung bündelt mehrere Builds. Ein veränderter Gegnermix kann den Durchschnitt verschieben. |
| Warum gerät eine Seite ins Stocken? | Zugmessungen, konkrete Angebote und die Entscheidung aus der damaligen Spielersicht | Eine Pause ist ein Anhaltspunkt. Auch Abwarten kann zum Sieg führen. |
| Hält die Engine zufälligen Aktionsfolgen stand? | Separater Tagesblock mit 1.000 gemischten Zufallsfällen | Diese Tests liefern keine KI-Partien und keine Deckwertung. |

Für die Fortsetzung zuerst den [Entwicklungsstatus](../../entwicklungsstatus.md#deck-lab-and-evidence)
und den [aktuellen Laborbestand](../../runbooks/deck-lab.md#bestand-prüfen)
abgleichen. Die [Deckleistung](deck-performance.md) erklärt die fünf
Kennzahlen und ihre Aussagekraft. Der [Leitfaden zum Deckbau](deckbuilding.md)
verbindet die Messwerte mit dem Spielplan einer Liste. Wer die Anzeige im
Spiel nutzt, findet eine [englische Lesehilfe](../../wiki/Deck-building.md#read-deck-performance).

## Ausführung und Nachweis

1. **Plan festlegen.** Die [CLI](../../../scripts/deck-lab/cli.mjs) nimmt
   den Versuchsplan entgegen. Die Vorschau zeigt Umfang, Revision und
   Fingerabdruck. Der Start prüft diesen gegen den aufgelösten Plan und
   den gebündelten Simulator. Ein Block enthält jede vorgesehene Paarung
   einmal. Etappenziele zählen die Blöcke seit Serienbeginn.
2. **Serie starten oder fortsetzen.** Ein frischer Prozess prüft den
   lokalen Stand von `main` und die [Spieleingaben](#main-prüfung-vor-dem-serienstart).
   Das gilt auch für weitere Etappen und gezielte Fehlernachspiele.
3. **Partie spielen.** Der [Dispatcher](../../../scripts/deck-lab/dispatch.mjs)
   vergibt unter einer SQLite-Sperre jeweils eine Partie an einen eigenen
   Worker. Die KI wählt aus den legalen Angeboten der Rules Engine.
   Browser, Spielserver und externe Modellaufrufe sind dafür entbehrlich.
4. **Ergebnis prüfen.** Die [Auftragsspeicherung](../../../scripts/deck-lab/store.mjs)
   prüft die Zuordnung zu Fall und Decks, Spielende, Punkte, Sieger,
   Endhash und den erforderlichen Replaystatus. Sie bestätigt Messung und
   Fallstatus gemeinsam. Spielfehler bleiben einzeln sichtbar. Bei einer
   falschen Zuordnung oder einem Speicherfehler hält die betroffene Serie an.
5. **Auswerten.** Der [Bericht](../../../scripts/deck-lab/report.mjs)
   unterscheidet vollständige Blöcke und alle gültigen Einzelbeobachtungen.
   Nach einer abgearbeiteten Etappe übernimmt der
   [Abgleich](../../../scripts/deck-lab/sync.mjs) auch gültige Spiele aus
   unvollständigen Blöcken. Die [Messdatenbank](../../runbooks/ai-selfplay-evidence-registry.md#automatische-deckmessung)
   hält Ergebnisse und die daraus berechneten Deckwertungen dauerhaft vor.
   [Auswahl und Editor](README.md#deckleistung-in-auswahl-und-editor)
   lesen die vorberechneten Werte.

**Was bedeutet `verified`?** Die Messung erfüllt die Anforderungen ihres
Zwecks. Bei `selfplay` kann die [Replaystichprobe](../ai/simulation-test-matrix.md#automatische-replayprüfung)
ein reguläres Ergebnis ohne ausgeführtes Replay zulassen. Bei `reference`
und `diagnostic` ist die Replaybestätigung erforderlich. Diagnosen bleiben
außerhalb der Wertung. Für den [privaten Linux-Export](../../runbooks/deck-lab.md#automatischer-abgleich)
kommen nur dafür ausgewählte, replaybestätigte Standarddeckpartien infrage.
Eine lokale Wertung ist noch keine Auslieferung.

## Was bleibt nach einer Serie erhalten?

Für die Deckleistung zählen die bestätigten Ergebnisse und die berechneten
Werte beider Seiten. Dauerhaft bleiben die Fallzuordnung mit Seed und
Match-ID, der Plan mit beiden Decklisten und ihren Hashes, die Regeln,
KI-Profile, Revision und Build, Zeitangaben, Spielausgang, Punkte, Endhash,
Replaystatus und Messkennzahlen. Die Prüfsumme bindet die ursprüngliche
Messung. Die Zuordnung schützt vor einer zweiten Wertung desselben Starts.

Reguläre Aufträge im Hauptcheckout verwenden den Simulator nur im
Arbeitsspeicher. Bis zur Übernahme bleiben die Zugmessungen im Auftrag
verlustfrei komprimiert. Die [zentrale Datenbank](../../runbooks/ai-selfplay-evidence-registry.md#verlustfreie-speicherung-und-sicherung)
behält die Zugzähler neuer Messungen ebenfalls verlustfrei komprimiert.
Selbstspiele ohne Replay bleiben vom Referenzexport ausgeschlossen. Diese Zähler sind kein vollständiger Aktionsverlauf.

Die [automatische Archivierung](../../runbooks/deck-lab.md#serien-archivieren)
verdichtet die bestätigten Partien schon nach dem Abgleich einer Etappe.
Offene Fehler behalten ihre Nachweise. Auch in einer gemischten Serie
bleiben die bereits gewerteten Spiele einzeln prüfbar. Der spätere
Abgleich übernimmt nur hinzukommende Messungen und prüft vorhandene
Zuordnungen. Eine beschädigte Zuordnung stoppt die Übernahme.

Nach dem vollständigen Abschluss entfallen die ausführlichen Fehlerdetails.
Die Kennzahlen und zusammengefassten Pausen bleiben erhalten. `report`
und `collect` erzeugen bei Bedarf einen aktuellen Bericht. Der Betrieb
benötigt weder eine Folge von Zwischenberichten noch eine dauerhafte Kopie
des Simulators. Die [Aufbewahrungsregeln](../../runbooks/deck-lab.md#arbeitsdateien-bereinigen)
gelten auch für die tägliche Laborbetreuung.

## Betrieb und Fehlerbehebung

Die [tägliche Betreuung](../../runbooks/deck-lab.md#tägliche-laborbetreuung)
prüft Rückgaben, schließt offene Fehlstarts und gleicht die Wertung ab.
Sie plant rund **48 Stunden ausführbaren Vorrat** und betreut zusätzlich
die [gemischten Engine-Tests](../../runbooks/deck-lab.md#täglich-1000-engine-zufallspartien-mit-gemischten-decks).
Der Dispatcher arbeitet die freigegebenen Serien ab. Er erzeugt keinen Nachschub.

Ein Fall ist für die Betreuung erledigt, wenn der Fix fachlich geprüft
und integriert ist, das noch offene Original mit denselben Eingaben
regulär endet, das Replay stimmt und die fehlende Messung genau einmal
zugeordnet ist. `retry` schließt den Fall direkt in der ursprünglichen
Serie. Ein früherer separater Nachlauf kann einen alten Fall bereits
abdecken, obwohl dessen Auftrag weiterhin `review` meldet. Deshalb vor
jeder Wiederholung über alle Builds und Nachläufe nach der ursprünglichen
Match-ID suchen. **Erfolgreiche Partien bleiben erhalten.** Fehlen nur
Zugdaten, zuerst vorhandene Belege suchen. Für gesperrte Altfälle gelten
die [Grenzen der Einzelnachspiele](../../runbooks/deck-lab.md#fehlerkorrektur-durch-dot-und-gezielte-nachspiele).

Für den Betrieb liegen aktuelle Berichte und Nachweise lokal unter
`docs/Berichte/Decklabor/`. Tagesberichte belegen einen bestimmten
Messzeitpunkt. Für die nächste Entscheidung zählen der aktuelle Auftrag,
seine Versuche, die zentrale Wertung und die letzte bestätigte Rückgabe.
Die [Laborprüfungen](../../../scripts/deck-lab/lab.test.mjs) decken unter
anderem feste Starts, Wiederanlauf, Fehlertrennung, Replay und die
einmalige Übernahme ab.

## Was während eines Laufs gleich bleibt

Der [Planer](../../../scripts/deck-lab/plan.mjs) löst beim Einreihen die Revision,
die beiden KI-Profile und die Decklisten auf. Das Labor prüft den Fingerabdruck
aus Plan und gebündeltem Simulator gegen die Vorschau. Die lokale Auftragsablage
enthält den aufgelösten Plan und eine eigene SQLite-Datei. Ein laufender
Serienprozess gibt jedem Spiel seinen einmal gebündelten Programmstand.
Er endet mit Abschluss, Pause oder Unterbrechung. Die nächste Vergabe
verwendet wieder den aktuellen lokalen Stand. Pro Versuch speichert
`lab_attempt_builds` Commit, Buildnummer und Simulatorprüfsumme. Ältere
Versuche vor der Umstellung gehören zum damals fest gebundenen Plan.
Bericht und Messabgleich lesen die tatsächliche Spielrevision je Fall.

## Main-Prüfung vor dem Serienstart

Vor jeder Vergabe einer Serie im Hauptcheckout startet der Dispatcher einen
[frischen Serienprozess](../../../scripts/deck-lab/series.mjs). Dieser liest
den lokalen `main`-Commit vor dem Laden von Planer, Kartenkatalog und Regeln.
Dadurch verwenden auch spätere Serien eines langlebigen Dispatchers frische
Module. Ein Remote-Abgleich oder Pull gehört nicht zu dieser Prüfung.

Die [Startprüfung](../../../scripts/deck-lab/start-current.mjs) aktualisiert
bei vollständig unbegonnenen regulären Serien auch den Plan. Bei begonnener
Serie bleibt der Plan einschließlich aller Fallkennungen erhalten. Für
weitere offene Starts wird der Simulator auf dem aktuellen sauberen
`main` gebaut. Die Prüfung umfasst in beiden Fällen dieselben Eingaben.
Decksnapshots und ihre Reihenfolge, Profile, Regeln, Format, Seeds,
Etappen und Limits müssen vollständig übereinstimmen. Änderungen dieser
Eingaben sperren den Start. Reine Diagnosen und Ausführung in einem
isolierten Worktree behalten ihre ausdrücklich gebundene Fassung.

Bei einer Aktualisierung entsteht zunächst eine vollständige neue
Auftragsablage. Erst danach wird der Index unter derselben ID und an
derselben Warteschlangenposition atomar umgebunden. `refresh.json` hält
alten Pfad, Revision und Fingerprints sowie den neuen Stand fest.
Die alte Ablage bleibt erhalten. Zeitgleiche Pause- oder Stop-Befehle
werden vor der Veröffentlichung erneut geprüft. Ein Steuerbefehl auf
einen inzwischen ersetzten Indexstand scheitert mit `lab_job_changed`.

Schmutzige Laufzeitquellen, ein Main-Wechsel während der Vorbereitung,
abweichende Eingaben oder eine fehlgeschlagene Veröffentlichung erlauben
keinen Start mit dem alten Paket. Der betroffene Auftrag wird mit einer
Diagnose gesperrt. Andere ausführbare Aufträge bleiben unabhängig.
Bereits gespeicherte Erfolge bleiben erhalten. Eine laufende Partie
wechselt ihren Build niemals. Bei einem korrigierten Fehler prüft das
Labor ein Replay und übernimmt das Ergebnis einmalig in den Originalfall.

Die [Tests der Startprüfung](../../../scripts/deck-lab/start-current.test.mjs)
decken auch gleichzeitige Steuerbefehle, geänderte Decks und einen
Commitwechsel während der Vorbereitung ab.

## Referenzfeld 01

| Platz | Runner | Korp |
| --- | --- | --- |
| 1 | R&D Express 1.1.0 | Neon Escrow 1.1.0 |
| 2 | Classic Runner – Cybernetics Risk Rig 1.1.0 | Zoll oder Zunder 1.2.0 |
| 3 | Umweg übers Archiv 1.2.0 | Schichtwechsel 1.0.0 |
| 4 | Krashkurs: Clown-Kreditmaschine 1.0.0 | TRQ 10 – ASD / Corp War – Jens Kreutzer 1.0.0 |
| 5 | TRQ 21 – HQ Attack / Bit Denial – Frisco Del Rosario 1.0.0 | Salazar Toll Road 1.3.0 |
| 6 | TRQ 23 – Ice Destruction – Christopher Fitzgerald 1.0.0 | Shadoe Tag & Bag 1.1.0 |

Das [Referenzfeld](../../../scripts/deck-lab/referenz-01.json) bindet jede
Liste an ID, Version und Listenhash. Der [Beispielplan](../../../scripts/deck-lab/reference.json)
veranschaulicht die Etappen. Die geplante Gesamtzahl und die vorhandene
Messreihe sind leicht zu verwechseln.

| Bestand | Zusammensetzung | Verwendung |
| --- | --- | --- |
| Beispielplan für Feld 01 | 6 × 6 Paarungen, kumulativ 10, 20 oder 40 Blöcke mit 360, 720 oder 1.440 Spielen | Planungsbeispiel. Die letzte Zahl beschreibt die mögliche Endstufe dieses einen Felds. |
| [Erste Teilanalyse](deck-performance.md#was-referenzfeld-01-über-die-fünf-kennzahlen-zeigt) | 355 gültige Partien in den ersten 360 Versuchen, davon 216 in sechs vollständigen Blöcken | Historischer Vergleich mit gleicher Besetzung. Die 216 Spiele sind in der Gesamtmatrix enthalten. |
| [Vollständige Referenzmatrix](deck-performance.md#auswertung-der-vollständigen-referenzmatrix) | 12 × 12 Paarungen aus vier Teilfeldern mit je zehn Spielen pro Paarung | 1.440 eindeutige reguläre Partien einschließlich elf erfolgreicher Nachspiele. Vollständig erhalten und nicht erneut spielen. |

Die Matrix gilt für Revised Constructed und mehrere Builds. Sie zeigt,
wie stark einzelne Gegner die Kennzahlen beeinflussen können. Die Auswahl
von vier Kerngegnern und zwei zusätzlichen Belastungsgegnern je Seite ist
ein Vorschlag. Die bestehenden Pläne bleiben bis zur Entscheidung gültig.

## Stillstände und Diagnose

[Die Erkennung](../../../scripts/deck-lab/stalls.mjs) nutzt die gemessenen
Zuggrenzen beider Seiten. Bewertungen von Erfolg und Ursache gehören in die
spätere Prüfung. Die priorisierte Liste entsteht aus allen geprüften
Messungen und dem je Auftrag gespeicherten Stand der Untersuchungen.
Die [Bedienung](../../runbooks/deck-lab.md#stillstände-und-diagnose-nachspiele)
beschreibt die Schwellen und die begrenzte automatische Auswahl.

Für gesondert gebundene Diagnosen mit eigenem Simulatorpaket setzt der
[Diagnose-Worker](../../../scripts/deck-lab/capture-worker.mjs) den Beobachter
`diagnosticAppliedActionCapture`. Reguläre Serien mit flüchtigem Simulator
bieten ausschließlich die Auswertung der Messungen über `scan` an. Die
Konfiguration für die Spielentscheidungen bleibt gleich. Erfasst werden
die tatsächlich angewandten Aktionen mit beiden vollständigen Zuständen
und der jeweiligen Entscheidungssicht. Verworfenes ist nur insoweit
belegt, wie es der damalige Planer in der Diagnose ausgewiesen hat.

Die [Prüfung](../../../scripts/deck-lab/trace.mjs) verlangt den gebundenen
Simulator, ein bestätigtes Replay mit übereinstimmendem Endhash und
identischer Spielmessung einschließlich aller Zugzeilen. Zusätzlich
werden Reihenfolge, Versionskette und die Entscheidungsdiagnose jeder
Aktion geprüft. Für direkte Entscheidungen müssen Aktions-ID und Befehl
zusammenpassen. Bei einer delegierten Zufallsauswahl werden der Auftrag
der KI und die von der Engine bestätigte Aktion geprüft. Die ursprüngliche Laborserie speichert
keine vollständige historische Aktionsfolge. Der Vergleich mit ihr belegt
daher die Übereinstimmung der gespeicherten Messdaten und des Endzustands.

[Diagnose und Befund](../../../scripts/deck-lab/diagnostics.mjs) laufen
außerhalb der Spielwertung. Die getrennte Ablage erhält die Fallbindung,
den Aktionsindex und das Ergebnis der fachlichen Prüfung auch nach einer
freigegebenen Bereinigung der umfangreichen Rohdaten. Ein lokaler Entwurf
für Dot gehört zum Fallbericht. Er startet keine Übertragung.

## Geprüfter Fall aus Serie 43

Die Partie `b9-r5-c4` zwischen Restwert-Express und TRQ 18 – B-Veil, Inc.
erreichte bei 5 zu 2 für den Runner das Limit von 2.000 Aktionen.
Die Auswertung der damaligen Angebote ergab drei unterschiedliche
Planungsprobleme. Die Korrekturen sind seit Build 13834 (`2bc4dafeaf`)
lokal integriert. Der Planungsvertrag regelt den [Wert der Markierung](../ai/planning-architecture.md#163-marginaler-nutzen),
die [Zentralangriffe](../ai/planning-architecture.md#21-runner-owner) und
die [Bewertung der Werkstattwahl](../ai/planning-architecture.md#22-corp-owner).

| Problem | Geprüfte Änderung und Grenze |
| --- | --- |
| Der Runner verwarf nach Kavitation eine sinnvolle Fortsetzung, weil der Plan denselben Zugriff doppelt bewertete. | [Nach dem Markieren neu entscheiden](../../../packages/ai/src/runner/run-window/post-pass-counter-continuation.native.test.ts). Im Nachspiel lief der Runner nach allen zehn Einsätzen weiter. Bei tödlicher Gefahr blieb der Abbruch in der Gegenprobe möglich. |
| Eine offene Werkstattwahl verhinderte bei der Korp die Bewertung geschützter Agenda-Einbauten. | [Beide öffentlichen Antworten prüfen](../../../packages/ai/src/corp/score/agenda-workshop-window.native.test.ts). Oldboy und Maestro H dürfen übereinstimmende Schutzfolgen nutzen. Bei Abweichungen bleibt der Schutz ungeklärt. Die Wahl trat nur in den gezielten Prüfstellungen auf, nicht im Nachspiel. |
| Trotz ausreichender Mittel fielen HQ und F&E früh aus dem Vergleich. | [Finanzierbare erste Zentralangriffe prüfen](../../../packages/ai/src/runner/central-pressure/paid-known-central.native.test.ts). Im gespeicherten Zustand V1000 mit 47 Credits, fünf Agendapunkten und einem Klick wählte der Runner jetzt HQ statt eines Credits. Diese isolierte Entscheidung wurde nicht ausgeführt. |

Alle 28 ausgewählten Tests bestanden. Der offene Originalfall endete
im Nachspiel nach 856 Aktionen mit 7 zu 5 für den Runner. Replay und
Endzustand stimmten überein. Die Wertung enthält die Match-ID genau einmal.
Das belegt den Abschluss dieses Falls. Die Wirkung auf andere Deckpaare
oder die allgemeine Spielstärke bleibt offen. Der lokale Nachweis liegt
unter `docs/Berichte/Decklabor/Betreuung/2026-12-29/Lokal-1041/Bericht.md`.

## Pausierte Serien und Nachspielsperren

Am 29.12.2026 fehlten in der zentralen Registry beim Abgleich nach Match-ID
**230 bestätigte Partien aus Serie 26 und 131 aus Serie 44**. Beide Serien
bleiben pausiert. Erfolgreiche Partien erhalten und nicht erneut spielen.
Weder `sync` noch `adopt` übernimmt pausierte Serien. Vor einer gesondert
freigegebenen [manuellen Teilübernahme](../../runbooks/deck-lab.md#manuelle-teilübernahme)
die Registry sichern und die Zuordnung der Messungen zu den Originalfällen
erneut prüfen.

Vor jedem Nachspiel den letzten Versuch und die Wertung in der
[Registry](../../runbooks/ai-selfplay-evidence-registry.md) vergleichen.
Wie bei [Serie 43](#geprüfter-fall-aus-serie-43) kann ein alter Auftrag
noch auf `review` stehen, obwohl die Partie bereits gewertet ist.
Die [Sperren für Originalfälle und Altbestände](../../runbooks/deck-lab.md#fehlerkorrektur-durch-dot-und-gezielte-nachspiele)
sowie die [Reservierungen und Sperren für gemischte Zufallsfälle](../../runbooks/deck-lab.md#täglich-1000-engine-zufallspartien-mit-gemischten-decks)
gelten weiterhin.

## Nächste Schritte

- Im laufenden Betrieb zuerst bestätigte, noch fehlende Messungen von
  echten Fehlstarts unterscheiden. Dabei die [pausierten Serien und Nachspielsperren](#pausierte-serien-und-nachspielsperren)
  beachten.
- Für den Deckvergleich die [Gegnerauswahl und Messlücken](deck-performance.md#offene-arbeit-nach-priorität)
  klären. Insbesondere fehlen in der Matrix 56 Zuordnungen von
  Runner-Einnahmen. Vorhandene Messbelege dafür getrennt auswerten.
- Für die KI-Qualität [stockende Verläufe](deck-performance.md#spielpausen-im-labor-untersuchen)
  mit ähnlichen, unauffälligen Partien vergleichen. Bei abweichenden
  Entscheidungen zuerst prüfen, ob sich bereits die legalen Angebote
  geändert haben. Die Wirkung auf ganze Partien gesondert beurteilen.
