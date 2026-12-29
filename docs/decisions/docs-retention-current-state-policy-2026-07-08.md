# docs-Retention nach Current-State-Prinzip

Status: `accepted_current`
Ursprüngliche Entscheidung: 2026-07-08
Fortgeschriebener Stand: 2026-12-29
Primärer Agent: `release-implementation-agent`

## Zweck

Diese Entscheidung legt fest, welche Dokumentation in der privaten NETGRID-Version-0-Phase dauerhaft im Arbeitsbaum bleibt. Sie konkretisiert die Strukturentscheidung vom 2026-05-18 und geht deren früheren konservativen Aufbewahrungsregeln vor.

## Grundentscheidung

Der Arbeitsbaum dokumentiert den aktuellen Projektzustand, nicht seine vollständige Entstehungsgeschichte.

1. Git-Historie ist der historische Nachweis.
2. Es gibt keinen Bedarf für einen zusätzlichen `docs/archive/`-Bestand.
3. Historische Prozess-, Implementierungs-, Benchmark-, Trace-, Replay-, Audit-, Remediation-, Cutover- und Zwischenstandsartefakte werden nicht vorsorglich behalten.
4. Erledigte Activities sind kein dauerhaftes Archiv. Nach Ergebnisübertragung und Referenzprüfung dürfen sie gelöscht werden.
5. Reviews bleiben nur solange versioniert, wie sie eine konkrete aktuelle Gate-, Contract-, Decision-, Removal-Condition- oder Statusfunktion besitzen.
6. Große generierte Rohreports bleiben nur im Repository, wenn Code, Tests, Gates oder Scripts sie tatsächlich konsumieren.

## Ein führendes Dokument je Projekt

Ein Projekt mit eigenem Schwerpunkt erhält von Beginn an eine führende
Seite im zuständigen Fachbereich. Bei laufenden Projekten die geeignete
bestehende Seite beim nächsten Arbeitsschritt festlegen. Bereichsübersicht
und Projektstatus verweisen darauf. Auch bei mehreren Chats, Worktrees
oder Aufträgen im Space gilt dieselbe Seite.

- **Zu Beginn** Ziel, Umfang, maßgebliche Vorgaben und Kriterien für
  den Abschluss festhalten. Übergreifende Fachverträge bleiben an ihrem
  Ort. Die Seite erklärt, was daraus für dieses Projekt folgt.
- **Während der Arbeit** belegte Ergebnisse mit Quelle und Geltungsstand
  von Annahmen und offenen Fragen unterscheiden. Entscheidungen mit Grund,
  den nächsten Schritten und den noch fehlenden Prüfungen verbinden.
  Nach jeder Etappe den Stand ersetzen, statt eine Chronik anzuhängen.
- **Bei Übergaben** die verwertbaren Erkenntnisse aus Notizen, Prüfungen
  und Rückgaben übernehmen. Ein Link auf einen Chat oder einen Anhang
  allein reicht dafür nicht. Laufende Aufträge behalten ihre Arbeitsseiten
  für Bearbeitung und Abnahme.
- **Zum Abschluss** die Seite zur fachlichen Abschlussbeschreibung
  fortschreiben. Überholte Detailpläne, Entwürfe und Prüfprotokolle nach
  der [Referenzprüfung](#löschverfahren) und ausdrücklicher Freigabe für
  den betroffenen Umfang entfernen. Im Regelfall bleibt eine Projektseite.

Zusätzliche Bestände brauchen eine eigene laufende Aufgabe. Beispiele
sind eine weiter befüllte Datenbank, ein von Tests gelesenes Datenpaket
oder ein benötigter Wiederherstellungsnachweis. Auf der Projektseite
Fundort und Zweck angeben. Bei befristetem Bedarf festhalten, wann er
endet. Die Bereinigung betrifft die projektspezifischen Arbeitsunterlagen.
Gemeinsam genutzte Verträge, Quellmaterial und Betriebsdaten behalten ihre
eigenen Aufbewahrungsregeln. Die Richtlinie erteilt keine Löschfreigabe.

## Fachliche Abschlussdokumentation

Beim Abschluss eines größeren Bereichs, eines Moduls oder einer Funktion
entsteht eine zusammenhängende Beschreibung des erreichten Zustands.
Bei einem vorläufigen Abschluss kenntlich machen, welche Grenzen noch gelten
und welche Entscheidungen offen sind. Bei der nächsten Änderung dieselbe
Seite fortschreiben. Eine geeignete bestehende Seite hat Vorrang vor einem
zusätzlichen Abschlussdokument. Die Beschreibung darf auf Englisch stehen.

Leserinnen und Leser sollen danach drei Fragen beantworten können.

- Welches Problem löst der Bereich und warum folgt er diesem Entwurf?
  Die tragenden Prinzipien und die wichtigsten Abwägungen erklären.
- Wie greifen die Teile zusammen? Einen typischen Anwendungsfall von der
  Eingabe bis zum Ergebnis verfolgen und Zuständigkeiten sowie Schnittstellen
  an den entscheidenden Stellen zeigen.
- Was muss bei Betrieb und Änderungen erhalten bleiben? Verlässliche
  Erkenntnisse, Fehlerverhalten und fachliche Grenzen festhalten. Für
  konkrete Befehle und verbindliche Einzelheiten auf die zuständigen
  Runbooks, Verträge und ausführbaren Prüfungen verweisen.

Die Beschreibung muss ohne alte Aufgabenlisten, Chatverläufe oder
Prüfprotokolle verständlich sein. Was aus einer Untersuchung dauerhaft
wichtig ist, als Erkenntnis einarbeiten. Zeitliche Abläufe und Zwischenstände
bleiben in Git. Benötigte Freigabe- und Wiederherstellungsnachweise bleiben
an ihrem vorgesehenen Ort. Die Regeln für ihre Aufbewahrung und die
Freigabe einer Löschung gelten weiterhin.

## `keep`

Im Arbeitsbaum bleiben insbesondere:

- aktuelle Current-State-, Architektur- und Indexseiten unter `docs/`;
- aktuelle Roadmaps und aktive Release-/Gate-Verträge;
- aktuelle Architektur-, Schnittstellen-, Safety- und Semantikverträge;
- aktive Runbooks und Entscheidungen;
- Rohquellen unter `docs/source/`;
- offene und laufende Activities;
- Review-/Report-Artefakte, die aktuell von Tests, Scripts, Gates, Statusseiten oder führenden Verträgen benötigt werden.

## `delete`

Nach Referenzprüfung werden entfernt:

- abgeschlossene Detailpläne, Preflights und Implementierungsprozesse;
- historische Final-/Implementation-Reviews ohne aktuellen Gate- oder Vertragswert;
- erledigte Activity-Einzelpakete ohne offene Removal Condition;
- alte Selfplay-, Seed-, Candidate-, Snapshot-, Replay-, Benchmark- und Trace-Serien;
- generierte JSON/CSV/Markdown-Reports ohne aktuellen Consumer;
- doppelte, ersetzte oder nur chronologische Zwischenstände;
- historische Designexplorationen und ersetzte Drafts.

Eine Kopie nach `archive/` ist keine Retention-Anforderung.

## Berichte

Die üblichen Paarungs- und Metaserienberichte über 40 Spiele werden weiterhin
aufbewahrt. Entwicklungs-, Umstellungs-, Implementierungs-, Übergabe- und
Einzelpartie-Korrekturberichte begründen nach Abschluss keine zusätzliche
Aufbewahrungspflicht. Lui hat diese Einordnung am 02.12.2026 anhand konkreter
Berichte bestätigt. Gültige Regeln gehören in die aktuelle Architektur-,
Entscheidungs- oder Betriebsdokumentation.
Noch offene Fragen werden vor dem Entfernen als konkrete aktuelle Aufgabe
oder in ihrer führenden Quelle gesichert; tatsächlich benötigte Nachweise
bleiben erhalten.
Unklarer weiterer Bedarf wird anhand des Berichtsinhalts mit Lui geklärt;
der bloße Status „Bericht“ oder ein alter offener Vermerk reicht nicht aus.

## `needs-review`

Vor der Löschung wird gesondert geprüft, wenn mindestens eines gilt:

- aktueller Verweis aus `AGENTS.md`, `docs/codex/CODEX_STATUS.md`, `package.json`, Scripts, Packages, Apps oder Data;
- die Datei ist die einzige bekannte aktuelle Decision-, Gate-, Contract- oder Removal-Condition-Evidence;
- ihre Funktion ist aus Name und Kontext nicht belastbar erkennbar.

`final`, `review`, `requirements`, `spec`, `contract` oder `gate` im Dateinamen begründen allein keine Aufbewahrung.

## Löschverfahren

Eine Cleanup-Welle erfolgt als geschlossener, nachvollziehbarer Schnitt:

1. Zielbestand bestimmen.
2. Aktive Verweise auf Zielpfade suchen.
3. Führende aktuelle Verweise im selben Commit anpassen.
4. Historische Artefakte entfernen statt verschieben.
5. Bereichs-READMEs und Current-State-Dokumentation auf die Regel synchronisieren.
6. Diff auf unbeabsichtigte Änderungen und neue Dead Links prüfen.

Historische Logs dürfen weiterhin beschreiben, dass ein inzwischen entfernter Pfad damals existierte. Sie sind Chronik, keine aktive Navigation.

## Verhältnis zur Strukturentscheidung

Die fachlichen Zielbereiche aus `docs-structure-target-decision-2026-05-18.md` bleiben grundsätzlich gültig. Überholt sind dagegen:

- ein permanenter `docs/archive/`-Zielbereich;
- die Pflicht, abgeschlossene Reviews oder Activities allein als Audit-Trail dauerhaft im Arbeitsbaum zu halten;
- Redirect-Stubs für historische Pfade ohne aktuellen Consumer;
- Rollup-Zwang als Voraussetzung für das Entfernen vollständig abgeschlossener Version-0-Artefakte.

## Aktueller Anwendungsstand

Abgeschlossene Kartenfix-, UI-, Testreparatur-, Deckvergleichs- und Activity-
Prozesse werden nach Rückführung ihrer gültigen Verträge entfernt. Frühere
Design-C-/Design-D-Mockups und ihr Realismusreview sind auf Nutzerwunsch keine
aktuellen Referenzen mehr; Branding bleibt erhalten. Die noch verwendete
Classic-Deckfixture unter `docs/derived/` bleibt bis zur Ablösung ihres
Testconsumers bestehen.

Für unversionierte Bestände gelten zusätzlich die Dateipflegeregeln in
`AGENTS.md`: Laufende Runtime- und Buildpfade, Registry, Backups, private
Quellen und benötigte Berichte sind kein pauschaler Löschbestand. Eine
Sicherung uncommitteter Arbeit wird erst nach geklärter Verwendung entfernt.
Die aktuelle Freigabe zum Entfernen alter Windows-Ausgaben und abgeschlossener
lokaler KI-Analysen ersetzt weder diese Inhaltsprüfung noch Werkzeugrechte.
