# Wie die Corporation zu ihrem Zug kommt

Die Diagnose erklärt im privaten Simulator den [vorhandenen
Planvergleich](corp-plan-decisions.md#deterministische-bewertung-im-simulator).
Sie ist optional. Der Planer, der Bewertungsaufruf und die Engine behalten
ihre bisherigen Aufgaben. Die Gewichte bleiben gleich.

## Einen Vergleich lesen

Die Aktion ist der nullbasierte Index im gesamten Spiel. Die Nummer eines
Wegs gilt jeweils nur für diese Aktion. Ein Wirtschaftsschritt kann einer
Wertung dienen. Umgekehrt kann eine legale Aktion für ein Projekt entfallen
und für ein anderes verfügbar bleiben. Darum immer Ziel, Ort, Ausführer
und ersten Befehl zusammen lesen.

| Frage | Beleg in `Entscheidungen.json` |
| --- | --- |
| Was konnte die Corp tun? | `observation.legal` mit Aktions-ID, Typ, Ort und gegebenenfalls dem bekannten Titel aus HQ. Das sind einzelne Befehle. |
| Was haben die Fachmodule verworfen oder aufgeschoben? | `proposals` verbindet die fachlichen Angebote mit Bedarf, Agenda, Fort, Kosten, Bedingung, Risiko und Ausschlussgrund. `observation.ownerDecisions` ergänzt z. B. Ortswahl für Fallen, Kampagnen, Ziehen, Virusdruck und den Vergleich eines Einbaus mit Warten in HQ. `observation.admission.excluded` enthält die Ablehnungen der zuständigen Module. |
| Was hat die Suche erreicht? | `decision.origins` zählt für die zehn Rollen Pläne, verfügbare Pläne, Wege, erste Schritte, die Bündelung und die Abgabe als Ausführer oder Begünstigter. `observation.admission.plans` ordnet Blockaden, Elternbedarf und Aktions-IDs zu. Zusätzliche Verteidigungsvarianten erscheinen getrennt in `candidates` oder `observation.missedDefense`. |
| Was wurde zusammengelegt? | `candidates` zeigt den Auftrag samt Zweck, Ausführer und Ergebnis. `into` verweist auf den beibehaltenen Kandidaten. Ein gleicher erster Befehl kann zwei unterschiedliche Absichten bündeln. `equivalent_facts` bedeutet Gleichheit der verwendeten Vergleichsmerkmale. |
| Wer gab die erste Präferenz vor? | Die reguläre Restzugsuche liefert `decision.reference`. `observation.lines` enthält für den ersten berücksichtigten Weg je Kandidat Priorität, Pflichten, Präferenz, Beiträge und Suchwert. Dieser Suchwert und die spätere Stellungsbewertung haben unterschiedliche Skalen. |
| Wurde bewertet? | `decision.block` nennt z. B. einen Vorrang, einen laufenden Auftrag oder ein einziges verbleibendes Angebot. Nur `evaluated` belegt einen Aufruf. Ein reines Engine-Fenster kann ohne Planvergleich bleiben. |
| Wo endet die Vorschau? | `observation.previews` verknüpft Wegnummer, Folge, Quellen und Orte der Anschlüsse mit ihrem Prüfgrund. `value: null` bezeichnet einen ungeprüften oder nicht berechenbaren Übergang. `preferred` gilt zum Zeitpunkt des Besuchs. Die übernommene Folge steht in `decision.options[].projected`. |
| Wie kam der Wert zustande? | Je Weg zeigen `before`, `after`, `cost` und `income` die verfügbaren Merkmale. `contributions` zerlegt den deterministischen Wert. `adjustment` ist die Differenz zum tatsächlich verwendeten Wert eines ggf. anderen Bewerters. `behind` misst den Abstand zur Spitze. `changes` vergleicht die Beiträge der endgültigen Wahl mit der Vorauswahl. |
| Was wurde wirklich getan? | `reviews` verbindet die spätere Prüfung mit dem Ursprungsindex. `execution` enthält die bestätigte Auflösung, die Aktion und den Zustandshash danach. Bei einem bereits gebundenen Befehl kann die erneute Suche eine andere Vorauswahl liefern. |

Die Beobachtung erfasst angebotene und geprüfte Varianten an diesen
Übergängen. Sie kann weder unbesuchte Kombinationen bewerten noch interne
Überlegungen rekonstruieren, für die ein Modul kein Signal erzeugt hat.
Ausschlusszeilen sind keine Zahl einmaliger, spielbarer Alternativen.

## Drei Entscheidungen nach der Vorauswahl

1. **Stellungswert.** Im G2-Vergleich B prüft die Suche pro Einstieg die
   Fortsetzungen mit dem gemeinsamen Budget. Ein belegtes Zugende hat Vorrang
   vor einem offenen Zwischenstand. Die Rangaufschläge zur Auswahl einer
   Vorschau gehören nicht zum Spielwert. Bei vergleichbaren Folgen addiert
   die Bewertung die Beiträge für Fortschritt, Zeitfenster, Verteidigung,
   Zugriff, Finanzierung, Ressourcen, Deck, Zeitdruck und Fähigkeiten.
   Eine offene Vorschau genügt zur Enthaltung im ganzen Vergleich. Bei
   `evaluated` und nicht leerem `open` sind die gespeicherten Gleichwerte
   daher keine Nutzenmessung. Es gibt dann keine Beitragszerlegung.
2. **Gleichstand.** `byValue` behält die Vorauswahl in der Spitzengruppe,
   andernfalls den ersten höchsten Wert. Bei vollständig bekannten Zugenden
   kann `preferEqualTurn` gleich hohe Wege trennen. `ties` nennt pro
   Gegenüberstellung das erste unterscheidende Merkmal, etwa Punktabstand,
   Zugriff, Reserve oder Kosten für denselben Zentralschutz. Ein positives
   `delta` spricht für den Herausforderer. `afterTie` enthält das Ergebnis.
3. **Folgeauftrag.** Bei aktivierter Bindung darf eine bestätigte Fortsetzung
   mit höchstens drei Punkten Rückstand bleiben. Zug, Version, Budget,
   Legalität, aktuelles Angebot und Vergleichbarkeit müssen passen. Bei
   Gleichstand kann ein sichereres Zugende den Wechsel auslösen. `selected`
   ist die Planwahl nach dieser Prüfung. Die spätere Ausführung wird neu
   validiert. Eine geplante Folge ist für sich noch kein Ausführungsbeleg.

## Lokal erzeugen und prüfen

Im Projektverzeichnis mit einem lokalen synthetischen G2-Start als JSON
oder einem archivierten B-Lauf als gzip-Datei ausführen. Beispiel für den
ersten Kontrollfall mit einem lokalen Archiv im Hauptcheckout

```powershell
corepack pnpm exec tsx scripts/corp-decision-report.mts C:\Projekte\NETGRID\data\local\phase1-geld\archive\22.gz 86
```

Die optionale Zahl begrenzt die Aktionen beider Seiten zusammen. Der
[Berichtslauf](../../../scripts/corp-decision-report.mts) vergleicht denselben
aktuellen Start mit und ohne Erfassung. Er prüft Sichtgrenzen, legale
Befehle, vollständige Replays des gespielten Abschnitts, Bewertungsinputs,
Bindungen, Folgeprüfungen, Zustandsprüfsummen und die nachgerechneten
Werte von B. Eine Abweichung bricht den Lauf ab. Erst danach wird der
gemeinsame Anfang mit dem gegebenenfalls älteren Archiv ermittelt. Ein
früherer abweichender Zustand beendet die Vergleichbarkeit nach Index.

Das Skript schreibt `Bericht.md` und `Entscheidungen.json` unter einem
neuen lokalen Verzeichnis in `docs/Berichte/`. Die Daten enthalten
private Corp-Informationen. Sie bleiben außerhalb von Spieleransichten,
öffentlichen Replays, normalen Logs, Trainingsmerkmalen und Git.
Ein begrenzter Lauf belegt die Entscheidung bis zu seiner Grenze.
Er liefert keine Aussage über den späteren Sieger oder die Spielstärke.

Die [Erfassung](../../../packages/ai/src/simulation/corp-strategy-recorder.ts)
ist über `corpStrategyExperiment` mit `mode: "evaluate"` und
`explainDecisions: true` aktivierbar. Die
[Auswertung](../../../packages/ai/src/simulation/corp-decision-explanation.ts)
liest die bestätigte Aufzeichnung nach dem Spiel. Sie berechnet die
deterministischen Beiträge aus den festgehaltenen Daten vor der Wahl.
Der konfigurierte Bewerter erhält keine zusätzlichen Felder und wird
für die Erklärung kein zweites Mal aufgerufen. Die
[native Gegenprobe](../../../packages/ai/src/simulation/corp-strategy-choice.native.test.ts)
prüft auch fehlende oder veraltete Beobachtungen.
