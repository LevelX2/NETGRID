# Corporation: Ausführung des gepaarten Lernversuchs

Nur Offline-Experiment. Keine Aktivierung im Spiel und keine Änderung an
Engine, regulärer KI, Runner oder Karten. Der [Versuchsplan](corp-paired-training.md)
bleibt fachlich führend. Ausgangspunkt:
`c714760124e047348065303012d52dae640e7eab`.

## Start und Fortsetzung

Dieser Ablauf beschreibt das historische Training und die erste Prüfung.
Die [Prüfung V2](corp-paired-evaluation-v2.md) ist abgeschlossen.
Für eine Wiederholung den [passenden Quellstand](corp-paired-training.md#reproduktion)
auschecken. Der Checkpoint-Test prüft auch die Bindung an die damaligen
Pakete und Daten.

Für die ursprüngliche Umgebung gelten Node v24.24.0 und pnpm 10.33.2.

```sh
corepack pnpm install --frozen-lockfile
node --import tsx --test scripts/corp-paired-training.test.mts
export RUN_DIR="$(mktemp -d)"
node --import tsx scripts/corp-paired-training.mts freeze "$RUN_DIR"
# Einen Start versiegeln und den Lauf anschließend mit demselben Verzeichnis fortsetzen.
node --import tsx scripts/corp-paired-training.mts pilot "$RUN_DIR" 1
node --import tsx scripts/corp-paired-training.mts pilot "$RUN_DIR"
node --import tsx scripts/corp-paired-training.mts repeat "$RUN_DIR"
for block in 1 2 3 4 5 6 7 8 9 10; do
  node --import tsx scripts/corp-paired-training.mts training "$RUN_DIR" "$block" || break
done
node --import tsx scripts/corp-paired-training.mts fit "$RUN_DIR"
node --import tsx scripts/corp-paired-training.mts evaluate "$RUN_DIR"
node --import tsx scripts/corp-paired-training.mts report "$RUN_DIR"
```

Publizierte Ergebnisse ersetzen keine privaten Checkpoints. Bei einer
Fortsetzung den bestehenden absoluten Verzeichnispfad und dieselbe
Node-Patchversion verwenden. Auf einem neuen Rechner das Experiment aus dem
Checkout neu rechnen; es braucht keine vorhandenen Spielprotokolle.
Die veröffentlichten Aggregatprüfsummen vergleichen; Zeit und RAM schwanken.
Keine einzelnen Laufdateien, Rohdaten oder privaten Verzeichnisse einchecken.

Pro Versuch wird ein Prozess geöffnet. Bei 600 Aktionen ohne reguläres
Spielende bleibt die Partie aus der Wertung. Nach 420 Sekunden wird der
Worker abgebrochen; ein nicht abgeschlossener Start wird nicht versiegelt.
Versiegelte Startdateien werden nur erneut gelesen, nie überschrieben. Bei
einem Abbruch können nur die Daten des gerade unterbrochenen Starts fehlen.
Ein inkompatibler Code-, Node-, Design- oder Modellstand und eine fehlerhafte
Prüfsumme sperren die Fortsetzung sichtbar. Modelltraining benötigt alle zehn
versiegelten Trainingsblöcke; vorhandene Modelle werden nicht auf Prüfdaten
angepasst. Sind alle gültigen Zielwerte null, werden keine Modelle gefittet.

## Festgelegter Versuchsaufbau

Das Manifest von `freeze` bindet die vollständigen öffentlichen
Katalog-Decklisten, technische neutrale Seitenidentitäten, Inhalts- und
Snapshot-Hashes, Versionen, Seeds, Startkennungen und Blöcke.
Die Trainingspaarungen rotieren zwischen acht Corp-Decks und vier
Runner-Stilen. Im Test bleiben sämtliche Varianten eines Starts zusammen;
20 neue Seeds verwenden bekannte Corp-Deckinhalte und 20 weitere Seeds
verwenden zwei andere, strikt per Inhalt abgegrenzte Corp-Decks.
Das Studienkorpus ist keine Zufallsstichprobe aller Karten oder Spielstile.

Die Referenz nutzt die verbindliche Portfolio-Konfiguration mit vollständiger
Planprüfung. Bei einem regulär ausgeführten freien Corp-Vergleich wird die
ausgeführte Action-ID statt des ursprünglichen Planvorschlags verwendet.
Nur unterschiedliche direkte Befehle mit nativ messbaren Zugenden kommen in
die Auswahl. Gewichtet werden zuerst wirksame Schutzangebote bei sechs
Runner-Punkten, dann Schutz-, Wertungs- und Finanzierungswechsel; Gleichstände
entscheidet ein deterministischer, startgebundener Hash. Bewertungen bleiben
bis zur ausgewählten Stelle unverändert. Dort wird nur im Bewertungsaufruf
das vorab gebundene Angebot bevorzugt. Geschützte bzw. plan-gebundene
Entscheidungen und nicht nachgewiesene Divergenzen zählen nicht als Paar.

Beide Verläufe gehen durch dieselbe Engine mit denselben Seeds. Über
Eingabe-, Angebots-, Befehls-, Zufalls-, Ereignis- und Zustandshashes wird der
gemeinsame Präfix nachgewiesen. Der Simulator wiederholt die Engineschritte
einschließlich randomisierter Befehle mit seinem nativen Replay. Beide Wege
müssen bis zu einem regulären Sieger spielen. Ein technischer Fehler,
Ersatzentscheidungen oder Abweichungen werden nicht als Label verwendet.

Die beiden Modelle haben pro Angebot genau einen skalaren Wert. Die Differenz
ist damit umkehrbar und Angebote bleiben vergleichbar. Die Merkmale sind
eine explizite Liste numerischer Vorentscheidungssignale: Angebotsrolle,
Kosten, sichtbare Runner-Mittel, Schutzquote, erreichbare Wertung,
Finanzierungsfrist und automatisch erkannte Deckziele. Konkrete Deck-,
Karten- und Aktions-IDs sind ausgeschlossen. Trainiert wird auf der
Siegdifferenz B minus A einschließlich gleicher Sieger. Hyperparameter
sind fest; die interne Modellfehlerkontrolle hält Corp-Deckgruppen je
Faltung geschlossen. Bei der Prüfung ergänzen beide Modelle die Referenz
identisch um höchstens 12 Bewertungspunkte pro Angebot, ausschließlich in
freien Vergleichen mit vollständig bewerteten Zugenden. Der Native Planner
behält seine eigene Planbindung und Pflichtprioritäten.

Der Bericht zählt tatsächlich abgeschlossene und replay-geprüfte Partien,
fehlende/geblockte Paare, Siegerwechsel und erste geänderte Befehle,
erreichte Score-Aktionen und fehlende Folgeangebote. Die beiden
Prüfstrata werden separat ausgewiesen. Start- und Deckcluster-Bootstrap
sind beschreibend; insbesondere bei nur zwei neuen Decks keine belastbare
Aussage für die gesamte Deckpopulation. Ein Modellfehler belegt für sich
keine höhere Spielstärke.

## Cloud-Fortsetzung bei einem abgebrochenen Worker

Die Cloud beendete den Worker vor dem Abschluss von Trainingsstart 003
zweimal mit `SIGKILL`. Es entstand dabei kein Ergebnis für diesen Start.
Die Fortsetzung nutzte ausschließlich eine kleinere V8-Young-Generation
(`NODE_OPTIONS=--max-semi-space-size=4`). Seeds, Ablauf, Evidenz, Zulassung,
420-Sekunden-Grenze und versiegelte Checkpoints blieben unverändert.
Mit dieser Einstellung wurde dasselbe Paar 003 regulär abgeschlossen:
zwei replay-geprüfte Partien mit 486 beziehungsweise 487 Aktionen,
243 s Workerzeit und rund 500 MiB Spitzen-RSS. Pilot-007 wurde separat
mit der kleineren Speicherreserve vollständig wiederholt und lieferte
dieselbe Ergebnisprüfsumme; diese Diagnose ist kein Trainingsbeispiel.

Falls der Treiber tatsächlich beendet ist, denselben Block und privaten
Laufpfad wiederverwenden, zum Beispiel für Block 1:

```sh
NODE_OPTIONS=--max-semi-space-size=4 node --import tsx \
  scripts/corp-paired-training.mts training "$RUN_DIR" 1
```

Der Runner liest bestätigte Starts erneut ein und spielt nur offene Starts.
Keinen zweiten Treiber parallel auf dasselbe Laufverzeichnis starten.
