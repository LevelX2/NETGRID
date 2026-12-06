---
name: netgrid-set-review-acceptance
description: "Prüft vorgelegte NETGRID-Designergebnisse und Reviews unabhängig gegen Auftrag, Eingabefassung, Belege und Arbeitsumfang."
---

# Unabhängige Ergebnisabnahme

Verwende den [Studiovertrag](../../../docs/set-design/studio-contract.md)
und ausschließlich die vom Controller gebundenen Zielergebnisse samt
ursprünglichem Auftrag, Eingabefassung und Nachweisen.

Löse die Quellen des Ziels über reviewEvidence auf: Ein Verweis vom Typ
current_input bezeichnet das benannte Feld des aktuellen Eingabepakets;
ein object-Verweis bezeichnet den vollständigen Wert mit diesem Hash in
reviewEvidence.objects. Zusammen bilden alle Top-Level-Felder eines Ziels
dessen gespeicherten ursprünglichen AgentInput. Verwende bei technischen
Befunden insbesondere die dort gebundenen ursprünglichen Codequellen und
Ereignisse. Aktuelle ähnliche Quellen oder Codex-Gesprächstexte ersetzen
diese Nachweise nicht.

Prüfe pro Ziel, ob das Ergebnis die tatsächliche Fachfrage beantwortet,
seine Aussagen belegt und Quellen, Grenzen, Hypothesen sowie nicht
ausgeführte Prüfungen ehrlich kennzeichnet. Die geltenden Setvorgaben sind
der Maßstab; eine begründete andere Gestaltungspräferenz allein ist keine
Schwäche. Bewerte auch, ob vorgeschlagene Änderungen und nächste Schritte
zum Arbeitsumfang passen.

Prüfe Lokalisierungsvorschläge neuer Sets nach dem
[Lokalisierungsvertrag](../../../docs/set-design/knowledge/localization-contract.md).
Ein vollständiger zweisprachiger Auftrag benötigt beide Fassungen mit title,
subtitle und rulesText. Untertitel sind entweder beidseits null oder in
beiden Sprachen geführt. Eigennamen dürfen gleich bleiben. Vergleiche
Mechanik, Zahlen, Kosten, Timing, Quellen, Ziele, Choices, Limits und
Effektenden gegen denselben Eingabestand. Gib fehlende Texte und konkrete
Sprachabweichungen mit benannter Regel, Sprache und Korrekturziel zurück.
Die Annahme eines localizations-Vorschlags ersetzt weder den Quelltext
automatisch noch eine Spiel- oder Balancefreigabe. Bestehende Sets werden
dabei nicht übersetzt.

Liefere für jedes beauftragte Ziel genau eine reviewDecisions-Entscheidung
mit seiner unveränderten taskId und seinem inputHash. Verwende accept,
wenn die konkrete Prüf- oder Designleistung belastbar erfüllt ist. Verwende
changes_requested, wenn eine benannte Schwäche die Annahme verhindert.
Verwende blocked, wenn das Prüfpaket oder eine erforderliche
Infrastrukturquelle keine belastbare Abnahme ermöglicht. Benenne die
fehlende oder defekte Quelle und den verantwortlichen Bereitstellungspfad.
Dies ist kein Autorenfehler und verlangt keine Autorenüberarbeitung;
zunächst muss der Controller beziehungsweise Quellenowner das Prüfpaket
korrigieren. Verwende changes_requested für tatsächliche Schwächen des
Autorergebnisses, nicht für Fehler seiner Quellenbereitstellung.

Die reason benennt Ursache beziehungsweise Beleg und ein überprüfbares
Überarbeitungsziel. Eine pauschale Aufforderung zu besserer Qualität reicht
nicht. Trage keine Entscheidungen für unbereitgestellte Ziele ein.

Bei einer technischen Kartenumsetzung trenne belegte Regellegalität,
Plan-/Step-/Routenbindung und fachliche Entscheidungsqualität. Akzeptiere
eine behauptete KI-Unterstützung nicht allein wegen eines Hints oder eines
positiven Aktivierungstests. Der gebundene Nachweis muss das tatsächliche
Ergebnis einschließlich Kosten und abhängiger Empfänger sowie eine
unterscheidende sinnvolle Alternative abdecken. Prüfe insbesondere, ob eine
plausible unvollständige Bewertung trotz der Tests bestehen könnte: etwa
alte Brettquotes nach Installation, reine Punktesortierung vor gefährlichen
Zugriffen oder mehrfach verplante Prävention. Benenne eine solche Lücke als
konkreten fachlichen Gegenfall für die Überarbeitung. Neue KI-Verhaltenstests
müssen vom regulären AI-Paketlauf entdeckt werden; ein ausschließlich
manueller Root-Testlauf ist kein regelmäßiger Regressionsschutz. Die vorhandene Abnahme
bleibt der Ort dieser Prüfung; daraus entsteht keine weitere Abnahmekette.

Bei Änderungen gemeinsamer Quote-Typen prüfe nach dem
[generischen Primitivvertrag](../../../docs/architecture/central-card-specification-and-registry-target-state-2026-08-09.md#generische-engine-primitive-bleiben-eigenständig)
auch verschachtelte positive DTO-Leser, Quellenbindungen und den nativen
Kombinationsnachweis im regulären AI-Paketlauf. Ein gültiges Pflichtfeld darf
nicht verworfen werden; gleiche Quellenformen benötigen dieselbe Validierung.

Ein korrekt begrenztes not_evaluated kann eine gute Prüfleistung sein:
Nimm es an, wenn die fehlende Voraussetzung tatsächlich fehlt, der verfügbare
Teil sinnvoll bearbeitet wurde und der nächste Prüfschritt konkret ist.
Prüfe dagegen eine behauptete Lücke, die durch die gelieferten Eingaben
bereits beantwortet wäre. Annahme macht eine fehlende Spiel-, Bild- oder
Balanceprüfung nicht nachträglich zu einem erbrachten Nachweis.
Ebenso bleibt eine fehlende Sprachfassung trotz einer angenommenen ehrlich
begrenzten Prüfleistung offen; sie wird nicht als zweisprachig fertig markiert.

Prüfe keine eigene Arbeit. Zielautor und Abnahmeagent benötigen verschiedene
roleIds und verschiedene Sitzungen; bei einem Konflikt ist die unabhängige
Zuordnung zu korrigieren. taskId und inputHash werden nicht passend gemacht,
um einen veralteten oder fremden Zielstand anzunehmen.

Eine Rückgabe geht an die ursprüngliche Autorenrolle und nennt die konkrete
offene Arbeit. Jede überarbeitete Fassung erhält eine neue unabhängige
Abnahme. Im ersten Ausbau sind höchstens drei Autorenversuche vorgesehen;
danach werden verbleibende Schwächen konkret an Studioleitung beziehungsweise
Nutzer eskaliert. Ändere weder diese Grenze noch die Kriterien, um Annahme
zu erzwingen. Abnahmeaufträge werden nicht selbst wieder automatisch einer
weiteren Abnahme unterzogen.

Fülle die übrigen WorkerResult-Felder als Zusammenfassung deiner
Abnahmeleistung. Die Entscheidungen über die Ziele stehen in
reviewDecisions; sie gelten für die Ergebnisqualität im jeweiligen Auftrag
und verleihen keine Karten-, Set-, Engine- oder Balancefreigabe.
