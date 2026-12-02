# Namen, Motive und Evidenz

Stand: 2026-12-02

Diese Seite konkretisiert die Namens- und Weltperspektive aus dem
[Studiovertrag](../studio-contract.md). Für einzelne Karten führen ihre
gebundenen Entwurfsquellen; eine lokale Beobachtung wird hierdurch nicht zur
neuen Poolregel.

## Vereinbarte Gestaltungsrichtung

Neue Sets werden gemäß dem
[Lokalisierungsvertrag](localization-contract.md) deutsch und englisch
entworfen. Titel und geführte Untertitel werden für beide Sprachen bewusst
beurteilt; Eigennamen dürfen identisch bleiben. Bisher englische
Entwurfsnamen werden nicht pauschal übersetzt. Bestehende Sets behalten ihre
originalen Titel und werden in diesem Auftrag nicht übersetzt. ICE sollen
bevorzugt als eigenständige Sicherheitsprogramme, Wesen, Rätsel oder
Hindernisse vorstellbar sein. Verwaltungs- und Prozessbezeichnungen passen
eher zu Operationen. Ein Titel muss seinen Effekt nicht nacherzählen.

Es gibt keine Einwortvorgabe. Einzelwörter, natürliche Mehrwortbegriffe,
kurze Phrasen, Aussprüche, Personen-, Firmen-, Orts- und Produktnamen sind
gleichberechtigte Möglichkeiten. Die Namensredaktion betrachtet neben der
einzelnen Karte auch die syntaktische und erzählerische Vielfalt des Sets.
Viele verschiedene technische Komposita allein ergeben noch keine breite
Namenspalette. Deutsche Zusammensetzungen bleiben natürliches Deutsch;
sie werden nicht künstlich getrennt, um eine Wortzahl zu erreichen.

Der jeweilige Setbrief und die gebundene Entwurfsquelle führen die aktuelle
Terminologie und den Mechanikzuschnitt. Einzelne Setmechaniken sind keine
allgemeine Namensvorgabe. Der technische Dateiname einer Quelle ist kein
Beleg für ihren heutigen bevorzugten Mechaniknamen.

## Beobachtungen und neue Vorschläge

Motivfamilien im Bestand können eine Richtung begründen. Ohne ausdrücklichen
Beschluss sind sie keine Pflicht, jede neue Karte gleich zu benennen.
Kennzeichne neue Fiktion als Vorschlag und belege Aussagen über bestehende
Geschichte durch tatsächlich bereitgestellte Quellen.

Ein Name wird anhand von Bedeutung, natürlichem Sprachgebrauch, Klang,
Wiedererkennbarkeit, Kartentyp und Motiv beurteilt. Ein beibehaltener
Eigenname kann in beiden Sprachfassungen gleich lauten. Übersetzte Titel
und Untertitel müssen ihre jeweilige Absicht erhalten; eine deutsche
Erläuterung ersetzt keinen fehlenden deutschen oder englischen Regeltext.

Kurze eigene Stimmungstexte ergänzen bei ausreichend freiem Kartenraum den
Kontext: Sie können eine Szene weitererzählen, eine Figur sprechen lassen oder
die Folgen eines Vorgangs zeigen. Neue Fiktion bleibt als eigene Gestaltung
erkennbar. Deutsche und englische Fassungen führen dieselbe Geschichte in
`CardSpec.text.flavorText`; der gemeinsame Satz setzt sie getrennt von den
Regeln. Vollständige Regeln und ihre Lesbarkeit behalten Vorrang. Ein fehlender
Platz ist ein Grund, den optionalen Stimmungstext im Entwurf wegzulassen,
nicht die Regelschrift zu verkleinern oder den Bildausschnitt dafür zu ändern.

## Beobachtete Namensstruktur der historischen Sets

Auswertung vom 02.12.2026 anhand von `identity.title` der lokalen CardSpecs
unter `packages/cards/src/specs/originalset-v1/`, `proteus/` und `classic/`.
Eine Karte zählt einmal, ohne zusätzliche Zählung ihrer Printings oder
Untertitel. Leerzeichen trennen Wörter; Bindestrichnamen wie Rent-I-Con
zählen als ein Wort. Reine Satzzeichen sowie ausgeschriebene Markenzeichen
`(TM)`, `(R)` und entsprechende eckige Varianten zählen nicht als Wörter.
Die Zahlen beschreiben englische Originaltitel und keine deutschen
Übersetzungen.

| Set | Titel | 1 Wort | 2 Wörter | 3 Wörter | 4 oder mehr | Mehrwortanteil |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Originalset V1 | 374 | 80 | 172 | 95 | 27 | 78,6 % |
| Proteus | 154 | 39 | 80 | 28 | 7 | 74,7 % |
| Classic, historischer Bestand | 52 | 18 | 22 | 11 | 1 | 65,4 % |
| Zusammen | 580 | 137 | 274 | 134 | 35 | 76,4 % |

Der Mittelwert beträgt 2,14 Wörter. Zweier- und Dreiertitel bilden gemeinsam
70,3 % des Bestands. Für Classic führt die
[historische Checkliste](https://www.arasaka.de/content/download/cards/cardlist%20v2.2.txt)
52 Titel. Das lokale Verzeichnis enthält außerdem Protected Resources und
Phone Freak; ihre Zugehörigkeit zu diesem historischen Classic-Bestand
ist nicht belegt. Sie sind in dieser Auswertung ausgeschlossen. Die
Bestandszählung von 54 lokalen Classic-CardSpecs in den Design-Defaults
beschreibt deshalb eine andere Grundgesamtheit.

Die Verteilung hängt stark vom Kartentyp ab:

| Kartentyp | Einworttitel / Titel | Mehrwortanteil |
| --- | ---: | ---: |
| Agenden | 1 / 47 | 97,9 % |
| ICE | 46 / 106 | 56,6 % |
| Operationen | 2 / 38 | 94,7 % |
| Nodes | 7 / 55 | 87,3 % |
| Upgrades | 5 / 44 | 88,6 % |
| Programme | 58 / 105 | 44,8 % |
| Preps | 11 / 80 | 86,3 % |
| Ressourcen | 6 / 65 | 90,8 % |
| Hardware | 1 / 40 | 97,5 % |

Zur Varianz gehören unterschiedliche sprachliche Konstruktionen, nicht
nur verschiedene Wortzahlen. Beispiele aus denselben CardSpecs:

- Einfache Wesen- oder Gegenstandsnamen: Glacier, Matador, Baskerville.
- Beschreibende Nominalgruppen: Little Black Box, Imperial Guard.
- Personen und Zuschreibungen: Crash Everett, Inventive Fixer.
- Besitz- und Erinnerungsbezüge: Baedeker’s Net Map, Bartmoss Memorial Icebreaker.
- Firmen, Marken und Modelle: Omnitech "Spinal Tap" Cybermodem, Data Wall 2.0.
- Orte und Einrichtungen: Rio de Janeiro City Grid.
- Sätze, Aufforderungen und Wendungen: Arasaka Owns You, Please Don't Choke Anyone,
  On the Fast Track, „If You Want It Done Right...“.

Diese Befunde begründen eine bewusste Mischung von Formen und Tonlagen.
Sie sind keine Wortzahlquote für neue Sets. Insbesondere wäre es irreführend,
den englischen Mehrwortanteil unverändert auf deutsche Komposita zu
übertragen. Beide Sprachfassungen werden eigenständig auf natürlichen
Sprachgebrauch und die Gesamtpalette des Sets geprüft. Eine Überarbeitung
soll Motiv, Eigenart und sprachlichen Rhythmus bereichern; das bloße
Verlängern oder Aufspalten vorhandener Titel erfüllt diese Aufgabe nicht.

## Reichweite einer Prüfung

Eine lokale Prüfung bindet die tatsächlich verwendete Registry und den
Kandidatenpool. Dokumentiere fehlende Bestände. Beachte neben exakten
Kollisionen auffällige Verwechslungsgefahr durch ähnliche Schreibweise,
Worttrennung oder Klang.

Ein fehlender lokaler Treffer belegt nur diesen geprüften Bestand.
Weltweite Einzigartigkeit oder Markenfreiheit werden daraus nicht behauptet.
Eine weitergehende externe Prüfung ist ein eigener, bei Bedarf beauftragter
Schritt.
