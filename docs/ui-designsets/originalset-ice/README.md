# Deutsche ICE-Karten

Stand: 12.12.2026

Der Bestand enthält alle 106 Korp-ICE in Katalogreihenfolge: 60 aus dem
Originalset (221–280), 35 aus Proteus (P011–P045) und 11 aus Classic
(C005–C015). Jede Karte bindet eine eigene Illustration und ein vollständiges
deutsches Kartenbild mit 756 × 1056 px.

[Alle Vollkarten und Originalwerte](../../../data/card-assets/localized/de/README.md#ice)
führen die einzelnen Bilder. Die lokale
[Gesamtgalerie](../../../data/card-assets/localized/de/rendered/review/ice-complete/index.html)
bietet Set- und Typfilter, Namenssuche und eine vergrößerte Einzelansicht.

Deutsche Titel und vollständige Regeln führen die jeweiligen
`text.localizations.de` der CardSpecs. Die Tooltipkataloge enthalten dieselben
Texte. Rezkosten, feste oder variable Stärke und Mechanik stammen aus den
aktuellen CardSpecs. Eigennamen und Regelreferenzen folgen dem gemeinsamen
Glossar; die Lokalisierung erweitert keine Engine-Fähigkeiten.

## Motive und gemeinsamer Satz

Die eigenen Illustrationen zeigen erkennbare, scharf gezeichnete Figuren und
Gegenstände in einer industriellen Cyberpunkwelt. Sentrys verwenden das breite
Bildfenster, Walls und Code Gates den jeweiligen geteilten Hochkantaufbau.
Bei Mauern und Code Gates folgt der Bildausschnitt den drei abgerundeten Einbuchtungen
der Textfläche. Dieselbe Kontur führt den schmalen Rand und den weichen
Schatten. Der Renderer erweitert den Bildbeschnitt beidseitig um 16 Pixel,
damit das Motiv zentriert bleibt und jede Einbuchtung ausfüllt. Das gilt
für die deutschen und englischen Karten aller Sets. Bei Code Gates führen
Leiterbahnen vom Stärkefeld zu einem sechseckigen Schloss mit Kontaktring.
Die Binärspalten bleiben dahinter sichtbar. Das gemeinsame Stärkefeld
liegt vor den Leiterbahnen und behält seine Größe und Position.
Alle Illustrationen wurden mit dem eingebauten Imagegen-Werkzeug erzeugt.
Die vollständigen Prompts, Herkunftsangaben und SHA-256-Werte stehen je Karte
im [Bildmanifest](../../../data/card-assets/localized/de/cards.de.json).

Die Illustrationen erhalten schon bei der Erzeugung mehr Umgebungsraum um
das Hauptmotiv. Köpfe, Helme, Ohren und wichtige Bauteile liegen mit Abstand
zu den Bildrändern. Bei den breiten Sentry-Bildern bleibt insbesondere das
obere Viertel für Umgebung frei; dort überlagert später die Titelzeile das
Bild. Hochkantmotive halten wesentliche Details in der mittleren Bildbreite.
Die gemeinsamen Rahmen bleiben bildfüllend bei `xMidYMid slice`. Die fertige
Karte wird auf erkennbare Motive und vollständig mit Illustration gefüllte
Bildecken geprüft. Marionette und Essensschlacht verwenden entsprechend
nachgebesserte Kompositionen mit mehr Platz um die Figuren.

Die Produktion verwendet die gemeinsamen Rahmen, schwarze Credit-Münzen,
gebogene Subroutinenpfeile und das gedrehte Stärkefeld aus dem
[Quellenkatalog](../../architecture/card-rules/card-authoring-sources.json).
Vollständige Regeltexte passen mit 28 bis 36 px. Zitierte Subroutinen bleiben
Referenzen im Satz; bezahlte Fähigkeiten stehen getrennt von tatsächlichen
Subroutinen. Digiconda und Homing Missile behalten ihre variable Stärke X.

Die fokussierten Prüfungen binden alle 106 Texte an die CardSpecs und
Tooltipkataloge, prüfen Originalwerte, Bildhashes, sichtbare Zahlen und den
vollständigen Satz innerhalb der Rahmen. Die Kontaktbögen wurden über alle
drei Sets visuell geprüft. Review-HTML und Kontaktbögen sind lokale Derivate;
die versionierten Laufzeitbilder liegen ausschließlich in `rendered/full/`.

## Englische Vollkarten

Alle 106 ICE besitzen zusätzlich vollständige englische Kartenbilder mit
denselben Illustrationen und Rahmen. Den englischen Satz, die gemeinsame
Einbindung und die Vergleichsgalerie führt die
[englische ICE-Bildübersicht](../corporation-ice/README.md).
