# NETGRID-Decklabor

Das Decklabor führt lokale KI-Messreihen über eine Kommandozeile aus.
[Bedienung, Fehlerprüfung und Wiederanlauf](../../runbooks/deck-lab.md)
stehen im Runbook. Für die Interpretation der Ergebnisse gilt
[Deckleistung messen und beurteilen](deck-performance.md).

## Was während eines Laufs gleich bleibt

Der [Planer](../../../scripts/deck-lab/plan.mjs) löst beim Start die Revision,
die beiden KI-Profile und die Decklisten auf. Das Labor prüft den Fingerabdruck
aus Plan und gebündeltem Simulator gegen die Vorschau. Die lokale Auftragsablage
enthält den aufgelösten Plan, den ausführbaren Simulator und eine eigene
SQLite-Datei. Damit kann sich der Hauptcheckout während eines Laufs ändern.
Die Übernahme einer neueren KI oder Engine erfordert einen neuen Auftrag.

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
  Blöcke von allen gültigen Beobachtungen. Die zentrale Registry und damit
  die Anzeige im Spiel erhalten Messungen erst nach einer ausdrücklich
  beauftragten Übernahme vollständiger Blöcke.
