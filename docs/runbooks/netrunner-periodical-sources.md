# Top Runners’ Quarterly als lokale Strategiequelle

Stand: 2026-12-07

Die [Arasaka-Übersicht](https://www.arasaka.de/content/articles/trq/trq.html)
erschließt 25 nummerierte Ausgaben von 1997 bis 2026 und zusätzlich die
AI-Advisor-Sonderausgabe. Der aktuelle Direktabruf enthält Ausgabe 25;
zwischengespeicherte Suchansichten können noch bei Ausgabe 24 enden.

## Lokaler Bestand

Die vollständigen Originale liegen unter
[`docs/source/PrivateScans/top-runners-quarterly/`](../source/PrivateScans/top-runners-quarterly/).
Der bestehende Git-Ignore für `docs/source/PrivateScans/` schließt diesen
Bestand aus. Die Ausgaben umfassen 160 Seiten, die zusätzliche
AI-Advisor-Sammlung 58 Seiten. Diese Sammlung enthält Nachdrucke bereits
erschienener Strategieartikel.

- [Archivindex mit PDFs, Suchtexten und 133 Onlineartikeln](../source/PrivateScans/top-runners-quarterly/index.html)
- [Quell-URLs, Größen, SHA-256 und Extraktionsdiagnosen](../source/PrivateScans/top-runners-quarterly/archive-manifest.json)
- [Bestands-, Prüfsummen- und Renderingnachweis](../source/PrivateScans/top-runners-quarterly/verification.json)
- [Lokale Erstanalyse und Index der 22 Strategiefolgen](../Berichte/Top-Runners-Quarterly-Erstanalyse-2026-12-06.html)
- [Vollständige Decksichtung und Übernahmevorschlag](../Berichte/TRQ-Decksichtung-2026-12-07.html):
  62 Listenpositionen, alle drei Formatprüfungen, konkrete Kartenlisten und
  Variantenvergleich; [strukturierter Nachweis](../Berichte/TRQ-Decksichtung-2026-12-07.json).
- [Originalbeiträge zur Unique-Auflösung und französischem 1/15](../source/PrivateScans/classic-format-rules/evidence.json):
  vier unveränderte Digests mit vollständig erschlossenen Einzelbeiträgen,
  Datums-/Autorenbindung und SHA-256.

Alle 218 Zeitschriftenseiten sind technisch gerendert und enthalten nativen
Text. Sieben ältere PDFs erzeugen Poppler-Schriftdiagnosen; Suchtexte können
deshalb besonders in Schmuckschriften fehlerhaft sein. Zahlen, Symbole und
fragliche Kartennamen am Original prüfen.

## Deckformate bei der Auswertung unterscheiden

[TRQ 9, Seite 1](../source/PrivateScans/top-runners-quarterly/originals/trq09.pdf#page=1)
beschreibt das klassische Unlimited ohne Kopienbegrenzung. Das dort erklärte
Revised Constructed verändert sechs Karten: Errata für Code Viral Cache und
Precision Bribery, Unique für Scaldan und Viral Pipeline sowie Verbote von
Tycho Extension und Enterprise, Inc., Shields. Es führt kein allgemeines
Dreierlimit ein. Unique begrenzt die gleichzeitig installierten Kopien,
nicht die Anzahl im Deck.

Die konkrete Unique-Auflösung ist durch den damaligen offiziellen
Netrunner-Netrep Skipper Pickle am
[14.04.1998](../source/PrivateScans/classic-format-rules/messages/unique-1998-04-14-pickle.txt)
geklärt: Eine zweite Kopie darf installiert werden; anschließend wird sofort
eine der beiden getrasht. Auch Bargain with Viacox installiert zunächst und
bereinigt danach. Der Spieler muss nicht automatisch die ältere Kopie
verlieren. Eine pauschale Installationssperre entspricht diesem Originalbeleg
nicht.

[TRQ 25, Seite 4](../source/PrivateScans/top-runners-quarterly/originals/trqv11n1.pdf#page=4)
beschreibt dagegen ausdrücklich das Format 1/15: eine Kopie pro 15 Karten,
also drei bei 45 Karten. Das Heft zeigt denselben Wall-Ansatz als offene
Liste und als 1/15-Anpassung. Highlander erlaubt nur eine Kopie je Karte
([TRQ 22, Seite 4](../source/PrivateScans/top-runners-quarterly/originals/trq22.pdf#page=4)).

Tycho Extension ist die 4/4-Agenda ohne Zusatzfähigkeit. Sie ist im
dokumentierten Revised Constructed verboten, in Unlimited erlaubt und in
1/15 nach dessen normaler Mengenregel verwendbar. Die französische
[Originaldiskussion vom 23.01.2000](../source/PrivateScans/classic-format-rules/messages/formats-2000-01-23-estournet.txt)
nennt ausdrücklich Tycho-/Employee-Decks in 1/15.

Agenda-Vorgaben werden je Format aus seinen Quellen gebunden. Die hier
ausgewerteten Revised- und 1/15-Beschreibungen führen keine andere
Agenda-Punktetabelle ein. Das Originalregelbuch verlangt mindestens
18 Punkte bei 45 Karten, 20 bei 46–50 und so weiter, ohne zusätzliche
Punkteobergrenze. Die Übereinstimmung dieser Fassungen ist ein Quellenbefund;
der gemeinsame Prüfer darf unterschiedliche Formatregeln nicht vereinheitlichen.

Das [FFG-Regelbuch von Android: Netrunner, Seite 24](../source/PrivateScans/top-runners-quarterly/rules/android-netrunner-2012-rulebook.pdf#page=24)
enthält die allgemeine Grenze von drei Karten gleichen Titels für dieses
neu gestaltete Spiel. Die historischen Unlimited-Listen verwenden diese
Grenze nicht.

NETGRID unterstützt Unlimited, Revised Constructed und 1/15 als getrennte
Produktformate. Der gemeinsame Deckvalidator prüft alle drei unabhängig; der
Spielstart bindet genau ein Format und seinen Kartenpool. Historische Mengen
bleiben erhalten, wenn sie das gewählte Format erfüllen. Die
[Deckformat-Architektur](../architecture/deck-library/format-validation.md)
führt Regeln, Unique-Auflösung, Prüfung, Oberflächen und Snapshotbindung.
Die Sammlung dient als Quelle für
Spielpläne und
Gegenspiel; aktuelle CardSpecs und Regelverträge führen weiterhin die
tatsächlichen Kartenwirkungen.

## Stand der vollständigen Decksichtung

Die 25 nummerierten Ausgaben enthalten 62 vollständige Listenpositionen:
60 feste Listen und zwei mit ausdrücklich offener Geldkartenwahl. Nach
Bindung dieser Wahl erfüllen 61 Unlimited, 51 zusätzlich Revised Constructed
und eine zusätzlich 1/15. Die veröffentlichten Mengen von Panzer Division
ergeben nur 44 Karten und 16 Agendapunkte; eine zusätzliche Corporate
Downsizing ergibt eine gültige 45-Karten-Fassung mit 18 Punkten. Diese
Anpassung ist ein gesonderter Vorschlag und kein Befund der Originalquelle.
Die AI-Advisor-Nachdrucke, einzelne Kartenkerne und Turnier-Häufigkeitstabellen
werden nicht zusätzlich als Decklisten gezählt.

Die freigegebene Übernahme umfasst alle 62 Listen: 32 Korp- und 30
Runnerdecks. Sie liegen im Standarddeck-Katalog mit DE-/EN-Anleitungen vor;
zusammen mit den bisherigen 60 Listen enthält die Bibliothek 122 Standarddecks.
Die bevorzugte Zuordnung der neuen Listen ist 48 Revised Constructed,
13 Unlimited und einmal 1/15. Jede Liste wird weiterhin unabhängig für alle
drei Formate geprüft; die bevorzugte Zuordnung schränkt ihre Verwendbarkeit
in anderen erfüllten Formaten nicht ein.

Die Mengen bleiben einschließlich hoher Kopienzahlen erhalten. Panzer Division
enthält die ausdrücklich genehmigte zusätzliche Corporate Downsizing;
Psycho Tycho bindet seine offene Geldwahl an vier Efficiency Experts,
Poison Pill Tokyo-Chiba an fünf Night Shift. `source.periodical` bindet bei
jeder Liste Heft, Seiten und PDF-SHA-256 sowie gegebenenfalls Anpassung oder
gewählte Alternative. Das Präfix `TRQ` und die Heftnummer unterscheiden die
historischen Namen und Varianten in der Bibliothek.

Die drei Mystery-Box-Listen sind eingeschlossen. Der gemeinsame
Revealed-Stack-Installationspfad öffnet für den Selbsttrash das vorhandene
Trash-Prevention-/Replacement-Fenster. Joan of Arc und Umbrella Policy können
die Box retten; Backup Drive kann ihr Trashziel ersetzen. Anschließend wird
genau das zuvor gewählte Programm kostenlos installiert. Eine erhaltene Box
verbraucht weiterhin MU und ist erst im nächsten Run erneut verwendbar.
Native Regressionen prüfen Schutz, Verzicht, Joan-Rückgabe, Backup,
Speicherbereinigung, Fortsetzung, Replay/StateHash und sichtbare Chronik in
DE/EN/FR aus beiden Sichten. Ein gesonderter kontrollierter KI-Test prüft die
Antwortfortsetzung, nicht die freie Wahl des historischen Kombinationsplans.

Precision Bribery/Time to Collect und HYHADIARS sind formal legale historische
Kandidaten, ihre Anleitungen müssen aber die heutigen allgemeinen Errata
beachten; die alten geschützten Locks gelten so nicht mehr. Die Prüfung
bestätigt Format, Kartenpool und Kartenstatus, enthält jedoch keine neue
Selbstspielserie oder vollständige Abnahme der Deck-KI und Spielstärke.
