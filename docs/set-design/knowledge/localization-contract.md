# Zweisprachige neue Sets

Stand: 2026-12-02

Dieser Vertrag konkretisiert den [Studiovertrag](../studio-contract.md)
für neue NETGRID-Sets. Das Grunddesign darf Arbeitsnamen und vorläufige
Effekte in einer Sprache führen. Nach menschlicher Freigabe werden die
ausgearbeiteten neuen Karten deutsch und englisch geführt.
Bestehende Sets werden dadurch nicht übersetzt oder umbenannt;
produktive Game-UI und bestehende Kartendaten bleiben außerhalb dieses
Studioauftrags.

## Umfang und Zuständigkeit

Settitel und spielbare Kartentexte benötigen eine deutsche und eine
englische Fassung. Wird ein Untertitel fachlich geführt, braucht auch er
beide Fassungen; andernfalls bleibt er in beiden Sprachen null.
Eigennamen dürfen in beiden Sprachfassungen identisch sein. Die bisher
englischen Entwurfsnamen werden nicht allein wegen der Zweisprachigkeit
pauschal übersetzt.

`rulesText` ist der knappe druckbare Kartentext. Allgemeine Regelerläuterungen,
Rechenbeispiele und ausführliche Grenzfälle gehören in die Designnotizen; die
notwendigen kartenspezifischen Wirkungen müssen vollständig erhalten bleiben.
Bei normalen Operationen und Preps sowie Fähigkeiten mit Aktionskosten wird
das gewöhnliche Hauptaktionsfenster nicht zusätzlich ausgeschrieben. „Nur im
eigenen Hauptzug außerhalb eines Runs“ wiederholt dort bereits die Grundregel.
Aktionskosten, besondere Timingbedingungen und ausdrückliche Ausnahmen bleiben
in beiden Sprachen erhalten.
Neue gemeinsame Mechaniken erhalten einen
[zentralen Mechanikvertrag](../../architecture/card-rules/README.md#gemeinsame-kartenmechaniken).
Ihre Keywords verweisen auf diese gemeinsame Regel; spätere Ergänzungen werden
dort und in den betroffenen Karten konsistent nachgeführt.
Eine Kürzung nach der Grunddesignfreigabe erhält eine eigene Textrevision und
eine tatsächliche unabhängige Sprach- und Regelprüfung. Sie ändert keine
menschliche Grunddesignentscheidung und setzt die Produktion danach fort.

Die Regelredaktion formuliert und prüft die vollständigen DE-/EN-Regeltexte.
Die Namensredaktion verantwortet Titel, Eigennamen und geführte Untertitel.
Art Direction setzt diese gebundenen Texte getrennt von der Illustration.
Der Setbrief führt die Settexte; Kartentexte gehören zur jeweiligen
gebundenen Kartenfassung.

Die spätere Auswahl der angezeigten Fassung folgt der UI-Sprache. Eine
fehlende Sprachfassung bleibt als offen sichtbar und wird nicht still durch
Text der anderen Sprache ersetzt oder automatisch freigegeben.

## Eine Mechanik, zwei Ausdrucksformen

Beide Fassungen beschreiben dieselbe Mechanik. Prüfe insbesondere Zahlen,
Kosten, Timing, Seite, Quellenbindung, Ziele, Choices, Limits, Effektende
und Wiederholungen. Natürliches Deutsch und idiomatisches Englisch dürfen
anders formulieren, aber keine abweichenden Bedingungen oder zusätzlichen
Wirkungen enthalten.

Regelbegriffe folgen dem [Produktglossar](../../architecture/card-rules/card-rule-translation-glossary.md).
Der Runner-Ablagestapel heißt auf Deutsch „Ablage“, bei ausdrücklich genannter
Spielerseite „Runner-Ablage“, und auf Englisch `heap`. Die deutschen Korp-Zonen
heißen „Archiv“ und „F&E“. Die Hand des Runners heißt „Hand“ oder bei
ausdrücklich genannter Seite „Runner-Hand“. Die Handlung heißt `trashen`
beziehungsweise `trash`. Trashkosten, Abwerfen und Entfernen aus dem Spiel
behalten ihre eigenen Begriffe. Diese Wortwahl
gilt auch für Fähigkeitslabels und den aus dem Regeltext gesetzten Bildsatz.

Es gibt keine eigene Regelautorität je Sprache. CardSpec und Engine
behalten ihre Zuständigkeit; eine Übersetzung ändert keine LegalAction und
ist kein zusätzlicher Regelausführungspfad. Unklare Quellenregeln werden vor
einer widerspruchsfreien Übersetzung geklärt oder ausdrücklich als offen
ausgewiesen.

## Datenstand und Vorschläge

Der Controller übergibt Card.texts mit de und en; jede Fassung ist ein
LocaleText mit title, subtitle und rulesText oder null, wenn sie fehlt.
Die importierten 24 Entwürfe besitzen zunächst den deutschen
Quellregeltext; ihre englische Fassung ist zunächst fehlend. Ein englischer
Kartenname allein belegt keine englische Sprachfassung des Kartentexts.

WorkerResult.localizations ist null, wenn der Auftrag keinen
Lokalisierungsvorschlag liefert, oder enthält de und en mit jeweils title,
subtitle und rulesText. Ein solcher Vorschlag umfasst beide Fassungen und
bleibt bis zur unabhängigen Annahme ein Vorschlag. Er wird weder zum
Quelltext noch zur Produktfreigabe, nur weil er das Ausgabeschema erfüllt.

## Unabhängige Annahme

Ein Auftrag über eine vollständige zweisprachige Fassung wird erst mit
beiden vollständigen, semantisch gleichen Texten erfüllt. Der Abnahmeagent
prüft die Sprachgleichheit gegen denselben Eingabestand und gibt konkrete
Abweichungen, fehlende Texte oder irreführende Untertitel zur Überarbeitung
zurück. Er benennt die betreffende Regel, Sprache und nötige Korrektur.

Ein ehrlich eingegrenztes not_evaluated kann als Prüfleistung angenommen
werden. Die fehlende Übersetzung oder ungeklärte Regel bleibt dadurch
weiterhin offen; die Karte wird nicht als zweisprachig fertig markiert.
Bestehende Regeln für unabhängige Autoren, begrenzte Überarbeitungen und
Eskalation gelten auch für diese Vorschläge.
