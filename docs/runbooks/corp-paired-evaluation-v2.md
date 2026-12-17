# Corporation: unabhängige Prüfung, Version 2

Separate Offline-Auswertung desselben eingefrorenen Versuchs. Die historischen
Unterlagen und Ergebnisse der ersten Prüfung bleiben unverändert. Keine
Aktivierung im Spiel und keine Änderung an Decks, Seeds, 33 Merkmalen,
Gewichten, Modellwirkung, Engine oder regulärer KI. Es wird nicht nachtrainiert.

## Ablauf

Die [Prüfung ist abgeschlossen](corp-paired-evaluation-v2-results.md).
Vor einer Wiederholung den [gebundenen Quellstand](corp-paired-training.md#reproduktion)
auswählen. Die Versionsprüfung sperrt abweichende Pakete und Daten.

Node v24.24.0 und pnpm 10.33.2. Vor dem ersten Ergebnis festgelegt:
600 Aktionen pro Partie, 420 Sekunden Worker-Walltime **je Einzelpartie**
(vorher für alle drei zusammen), 400 MiB V8 Old Space, 4 MiB V8 Semi-Space
und je Treiber ein Worker. A ist die deterministische Referenz, B linear,
C neuronal. A/B vollständig versuchen, bevor C gestartet wird. Gescheiterte
Partien werden mit Diagnose separat versiegelt und nicht durch einen
Sieger oder durch einen anderen Seed ersetzt. 40 Starts, 120 geplante Partien.

```sh
corepack pnpm install --frozen-lockfile
node --import tsx --test scripts/corp-paired-evaluation-v2.test.mts
export RUN_DIR="$(mktemp -d)"
(
  flock -n 8 || exit 1
  node --max-old-space-size=440 --import tsx scripts/corp-paired-evaluation-v2.mts run "$RUN_DIR" AB &&
  node --max-old-space-size=440 --import tsx scripts/corp-paired-evaluation-v2.mts run "$RUN_DIR" C
) 8>"$RUN_DIR/driver.lock"
node --max-old-space-size=440 --import tsx scripts/corp-paired-evaluation-v2.mts report "$RUN_DIR"
```

Der CLI-Einstieg rekonstruiert den historischen Manifest-Hash und prüft
das Siegel und den Hash der veröffentlichten Modelle, bevor er Partien
startet. Historische private Checkpoints werden für diesen Lauf nicht
benötigt. Zum Fortsetzen dasselbe Verzeichnis und dieselbe
Codeversion benutzen. Versiegelte Zeilen werden verifiziert und nie
überschrieben; bei einem Abbruch des Treibers kann die zuletzt unversiegelte
Partie erneut starten. Für eine private Sicherung nur das Experiment-Siegel
und die atomar fertiggestellten Einzelpartie-Siegel sichern, nicht
Diagnoselog, temporäre Worker, Datenbanken oder Spielprotokolle.
Der Arbeitsbericht (Einzelstarts und konkrete Entscheidungen) ist privat.
Für Git nur geprüfte Aggregate und geeignete Beispiele freigeben.

## Prüfmethodik

Für Varianten getrennt: native Legalität, Seitensicherheit, reguläres
Spielende und Replay. Danach gemeinsamer Präfix auf sichtbare Eingabe,
Zustand, Befehl, RNG, Ereignisse sowie geordnete Angebote, vollständige
neutrale Bindungen, Ablehnungen und Präsenz der Quittungen. Bewertungsvektoren
werden je Partie unabhängig gegen derselben deterministischen Bewertung
plus den eingefrorenen Modellbeitrag geprüft. Sie müssen endlich,
vollständig und exakt erwartungsgemäß sein, jedoch nicht zwischen
den Modellen gleich. Unterschiedliche Variantenabsicht bei identischem
Befehl wird separat gezählt und nur akzeptiert, wenn beide gewählten
Angebote auf ihren tatsächlich gespielten Befehl gebunden sind.
Ein fehlender oder in der Struktur abweichender Beleg bleibt ein Ausschluss.

## Nächste Trainingsgeneration (nur Vorschlag)

Die offenen Entscheidungen stehen im [Versuchsplan](corp-paired-training.md#nächste-trainingsgeneration).

Die beobachteten 23 Siegerwechsel in 172 gültigen Paaren sind zu wenig
für viele neue Freiheitsgrade; sie sind auch keine Zufallsstichprobe aller
potenziell wichtigen Spielsituationen. Zuerst mehr unabhängige Corp- und
Runner-Deckgruppen, mehr Seeds pro Gruppe und bewusst vorab geschichtete
Zustände: Runner kurz vor Sieg, knappe Credits, sicher bzw. knapp erreichbare
Wertungsfenster und Wirtschaft gegen Verteidigung. Neben der Referenz
zwei bis drei vollständig spielbare Alternativen je geeignetem Zustand
untersuchen, Abhängigkeit innerhalb des Starts bei Aufteilung und
Unsicherheit berücksichtigen. Keine Start-ID, versteckte oder künftige
Information als Eingabe. Zusätzlich zum binären Sieg Punkte- und
Wertungschancen als getrennte Ziele prüfen, nicht stillschweigend mischen.

Die lineare Bewertung bleibt zunächst Kandidat; eine größere Architektur
sollte erst nach besserer gepaarter Abdeckung und einem klaren Gewinn
gegen Null- und deterministische Bewertung geprüft werden. Einen neuen
Budgetplan vorab anhand der gemessenen CPU-/RSS-Verteilung festlegen,
mit privatem Sicherungsintervall und eigener unabhängiger Prüfkohorte.
Erfolgskriterien vor dem Lauf festlegen: technische Abdeckung inklusive
gleichberechtigter Vergleichsnenner, praktisch relevanter und robuster
Spielstärkegewinn auf neuen Decks, Deck-Cluster-Unsicherheit und keine
Verschlechterung bei kritischen Spielsituationen. Diese Planung aktiviert
oder trainiert kein neues Modell.

Der aus dem verifizierten privaten Bericht erzeugte maschinenlesbare
Zwischen- oder Abschlussstand kann ohne einzelne Verlaufsbelege erzeugt
werden:

```sh
set -o pipefail
node --max-old-space-size=440 --import tsx scripts/corp-paired-evaluation-v2.mts report "$RUN_DIR" |
  python3 scripts/corp-paired-evaluation-v2-aggregate.py
```

Die historischen Angebots-Ausschlüsse lassen sich separat prüfen (mit
privater historischer, exakt wiederhergestellter Sicherung; Ausgabe lokal):

```sh
NODE_OPTIONS=--max-semi-space-size=4 node --max-old-space-size=475 --import tsx \
  scripts/corp-paired-evaluation-v2-audit.mts "$HISTORICAL_PRIVATE_DIR"
```

Die beiden veröffentlichten, im Training nicht gesehenen Corp-Decklisten
sind Tycho Ice Stack und Proteus Variable Ice Gauntlet (je zehn Starts).
Die Runner-Listen sind dieselben vier wie im Training. Zehn Seeds pro
Liste machen nicht zehn unabhängige Corp-Strategien. Ein Deck-Bootstrap
mit nur zwei Corp-Deckarten liefert rein beschreibende Unsicherheit;
aus dieser Prüfung folgt nichts über unbekannte Runner-Archetypen.

## Ergebnis der historischen Einzelfalldiagnose

Alle [15 beanstandeten Modellvergleiche](corp-paired-evaluation-v2-audit.json)
wurden nativ erneut gespielt. Für jeden Fall stimmten Referenz-Endbeleg und
beide historischen Präfix-Quittungshashes mit der damaligen versiegelten
Diagnose überein. In **jedem** dieser Fälle war nur der Zahlenvektor
`values` unterschiedlich. Die Prüfung umfasst Angebote, Angebotssortierung,
gewählten Index, Bindungen, Strategiequellen und Ablehnungen. Die zugleich
ausgeführte Präfixprüfung bestätigte die identischen vorangegangenen Befehle,
sichtbaren Eingaben, Zustandsübergänge, Zufallsbelege und Ereignisse.

| Historische Kohorte | Linear | Neuronal |
| --- | --- | --- |
| Bekannt | 004, 007, 009, 010, 015, 017, 019 | 004, 009, 010, 011, 013 |
| Neu | 001, 002 | 001 |

Das erklärt die 15 **historischen** Ablehnungen, nicht jeden denkbaren
Fehler der neuen Evaluation. Die damaligen Ergebnisse bleiben unverändert.
