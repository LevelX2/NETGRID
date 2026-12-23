# NETGRID-Decklabor

Das Decklabor führt lokale KI-Messreihen über eine Kommandozeile aus.
[Bedienung, Fehlerprüfung und Wiederanlauf](../../runbooks/deck-lab.md)
stehen im Runbook. Für die Interpretation der Ergebnisse gilt
[Deckleistung messen und beurteilen](deck-performance.md).
Wie sich Kartenanteile, Spielplan und Messwerte für eine konkrete Liste
verbinden lassen, beschreibt [Deckbau und Decklabor](deckbuilding-plan.md).

## Was während eines Laufs gleich bleibt

Der [Planer](../../../scripts/deck-lab/plan.mjs) löst beim Einreihen die Revision,
die beiden KI-Profile und die Decklisten auf. Das Labor prüft den Fingerabdruck
aus Plan und gebündeltem Simulator gegen die Vorschau. Die lokale Auftragsablage
enthält den aufgelösten Plan, den ausführbaren Simulator und eine eigene
SQLite-Datei. Damit kann sich der Hauptcheckout während eines Laufs ändern.
Sobald ein erster Spielversuch vorliegt, bleibt dieser Stand auch bei Pause,
Wiederaufnahme, weiteren Etappen und gezielten Wiederholungen gebunden.
Die Übernahme einer neueren KI oder Engine in einen bereits begonnenen Lauf
erfordert einen getrennten Auftrag.

## Main-Prüfung vor dem Serienstart

Vor jeder Vergabe einer Serie im Hauptcheckout startet der Dispatcher einen
[frischen Serienprozess](../../../scripts/deck-lab/series.mjs). Dieser liest
den lokalen `main`-Commit vor dem Laden von Planer, Kartenkatalog und Regeln.
Dadurch verwenden auch spätere Serien eines langlebigen Dispatchers frische
Module. Ein Remote-Abgleich oder Pull gehört nicht zu dieser Prüfung.

Die [Startprüfung](../../../scripts/deck-lab/start-current.mjs) aktualisiert
ausschließlich reguläre Serien in `queued`, Etappe 0, ohne bisherigen
Versuch, gespeicherte Messung oder bereits bearbeiteten Fall. Sie bindet
Plan und neu gebündelten Simulator an den aktuellen sauberen `main`-Stand.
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
Diagnose gesperrt; andere ausführbare Aufträge bleiben unabhängig.
Laufende und bereits begonnene Serien sowie alle erfolgreichen Partien
werden durch die Startprüfung unverändert erhalten.

## Referenzfeld 01

| Platz | Runner | Korp |
| --- | --- | --- |
| 1 | R&D Express 1.1.0 | Neon Escrow 1.1.0 |
| 2 | Classic Runner – Cybernetics Risk Rig 1.1.0 | Zoll oder Zunder 1.2.0 |
| 3 | Umweg übers Archiv 1.2.0 | Schichtwechsel 1.0.0 |
| 4 | Krashkurs: Clown-Kreditmaschine 1.0.0 | TRQ 10 – ASD / Corp War – Jens Kreutzer 1.0.0 |
| 5 | TRQ 21 – HQ Attack / Bit Denial – Frisco Del Rosario 1.0.0 | Salazar Toll Road 1.3.0 |
| 6 | TRQ 23 – Ice Destruction – Christopher Fitzgerald 1.0.0 | Shadoe Tag & Bag 1.1.0 |

Das [Referenzfeld](../../../scripts/deck-lab/referenz-01.json) bindet jede Liste
an ID, Version und Listenhash. Jeder Runner spielt gegen jeden Konzern.
Die vierzig geplanten Blöcke sind in Etappen von zehn, weiteren zehn und
abschließend zwanzig Blöcken aufgeteilt. Die erste Etappe endet nach 360
Fällen. Jede Erweiterung wird gesondert gestartet. Die Eignung der Listen
als Referenzgegner ist anhand der tatsächlichen Spielverläufe zu prüfen.

## Ausführung und Nachweis

- Die [Warteschlange](../../../scripts/deck-lab/dispatch.mjs) verwendet eine
  eigene SQLite-Sperre für die Vergabe. Ein separater Worker spielt jeweils
  eine Partie. Die Rules Engine entscheidet über die Legalität der Aktionen.
- Der Simulator übergibt die Messung über seinen Callback. Die
  [Auftragsspeicherung](../../../scripts/deck-lab/store.mjs) prüft
  Deckbindung, Replay-Bestätigung, Punkte, Sieger und Endhash. Sie bestätigt
  Messung und Fallstatus gemeinsam. Nach einem Prozessabbruch bleibt der
  Versuch sichtbar. Ein unbestätigter Fall beginnt mit denselben Startwerten.
- Bei einzelnen Spielfehlern laufen die übrigen Fälle und Folgeaufträge weiter.
  Bei der Abholung überprüft das Labor noch offene Spielfehler am gebundenen
  Stand. Die Gegenprobe erhält keine Wertung. Bei Fehlern der Messintegrität
  oder Speicherung hält der betroffene Auftrag an.
- Der [Bericht](../../../scripts/deck-lab/report.mjs) trennt vollständige
  Blöcke von allen gültigen Beobachtungen. Nach Abschluss der Etappe nimmt
  der [Abgleich](../../../scripts/deck-lab/sync.mjs) alle geprüften Partien
  in die lokale Wertung auf, auch aus Blöcken mit einzelnen Fehlversuchen.
  Das nächste private Linux-Paket erhält die geprüften Standarddeckmessungen
  über den [Referenzexport](../../runbooks/deck-lab.md#automatischer-abgleich).
  Für einen ausgewogenen Quervergleich weiterhin ganze Blöcke auswählen.

## Stillstände und Diagnose

[Die Erkennung](../../../scripts/deck-lab/stalls.mjs) nutzt die gemessenen
Zuggrenzen beider Seiten. Bewertungen von Erfolg und Ursache gehören in die
spätere Prüfung. Die priorisierte Liste entsteht aus allen geprüften
Messungen und dem je Auftrag gespeicherten Stand der Untersuchungen.
Die [Bedienung](../../runbooks/deck-lab.md#stillstände-und-diagnose-nachspiele)
beschreibt die Schwellen und die begrenzte automatische Auswahl.

Der [Diagnose-Worker](../../../scripts/deck-lab/capture-worker.mjs) setzt
vor dem Laden des originalen Simulatorpakets den Beobachter
`diagnosticAppliedActionCapture`. Damit lassen sich auch frühere Serien
mit diesem Beobachter auf ihrem eingefrorenen Stand nachspielen. Die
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

### Einordnung der ersten Nachspiele

In Referenzfeld 01 enthielten 34 von 355 gültigen Partien mindestens
acht vollständige eigene Züge in Folge ohne erfassten Fortschritt. Neun
erreichten zwölf Züge. Das umfasst auch die gültigen Partien der
unvollständigen Blöcke und dient der Fehlersuche. Für den ausgewogenen
Gegnervergleich bleiben die sechs vollständigen Blöcke maßgeblich.

Bei TRQ 10 gegen TRQ 21 (`b10-r5-c4`) und gegen Risk Rig (`b5-r2-c4`)
dauerten die Pausen 17 und 16 eigene Züge. Bei allen 45 bzw. 41 Entscheidungen
für einen Credit bot die Engine auch eine Installation an. Beide Partien
gingen verloren. Der Befund begründet eine Prüfung der Planung bei
ausreichendem Guthaben. Ob eine bestimmte Installation sinnvoll war,
muss anhand der damaligen Hand, der Ziele und der Bewertung geklärt werden.

Als Gegenprobe gewann Krashkurs in `b5-r4-c2` nach einer zwölf Züge
langen Pause durch den leeren Konzernstapel. Bei der Beurteilung einer
Pause deshalb auch den möglichen alternativen Siegweg prüfen. Die
Fallberichte stehen lokal unter `docs/Berichte/Decklabor/referenz-01-normal/Diagnosen/`.
