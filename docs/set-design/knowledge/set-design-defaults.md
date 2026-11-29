# Globale Vorgaben für das Setdesign

Stand: 2026-11-28

Diese Grundlage gilt für neue NETGRID-Sets, soweit ihr Setbrief keine
spezifische Festlegung trifft. Sie beschreibt die gemeinsame Designrichtung.
Der [Studiovertrag](../studio-contract.md) führt Zusammenarbeit und Abnahme,
der [Lokalisierungsvertrag](localization-contract.md) die Sprachfassungen.

## Geltung und Abweichungen

Für einen Auftrag gelten die Projekt- und Regelverträge, der ausdrückliche
Nutzerauftrag, der konkrete Setbrief und diese allgemeinen Designvorgaben.
Eine spezifische Setfestlegung ersetzt nur die von ihr betroffene Vorgabe.
Alle übrigen Vorgaben gelten weiter. Offene Fragen und Vorschläge sind noch
keine beschlossenen Abweichungen.

Der Setbrief nennt bei einer Abweichung knapp die betroffene Vorgabe, den
gewählten Ersatz und den gestalterischen Grund. Das Team entscheidet solche
Gestaltungsfragen innerhalb des beauftragten Spielraums und lässt sie
unabhängig prüfen. Explizite Nutzergrenzen werden dadurch nicht geändert.
Engine-Korrektheit, Schutz verdeckter Information, deterministischer Replay
und die bestehenden Freigabeverträge bleiben verbindlich.

## Rolle des Sets und Kartenpool

Vor dem Kartenentwurf benennt der Setbrief Umfang, Zielgruppe, zulässigen
Kartenpool und die Rolle des Sets: Erweiterung, eigenständig spielbarer
Grundpool oder Bestandteil einer bestimmten Spielumgebung. Das Team kann
fehlende gestalterische Festlegungen aus diesen Defaults konkretisieren.

Eine Erweiterung ergänzt vorhandene Karten und darf ihre Grundfunktionen
nutzen. Ein eigenständig spielbarer Grundpool braucht selbst ausreichend
Economy, Agenden, Verteidigung, Breaker, Antworten und legale Deckmöglichkeiten
auf beiden Seiten. Ein späterer Ausbau oder neuer Pool erhält einen
entsprechenden Auftrag und eigene Balanceprüfungen. Eine Erweiterung wird
nicht an einem unausgesprochenen Autarkieziel gemessen.

## Gemeinsames Motiv und Kartenfunktionen

Ein Set besitzt eine erkennbare Linie aus Spielerlebnis, Motiven und Gestaltung.
Die Linie entsteht im Gesamtbild. Einzelne Karten dürfen andere Gegenstände
zeigen und ohne neue Schlüsselwortmechanik auskommen.

Kernkarten tragen das Motiv, Brücken verbinden es mit anderen Strategien,
und thematisch neutrale Funktionskarten stellen notwendige Werkzeuge bereit.
Diese Gruppen sind keine Fraktionen und erhalten ohne spezifische
Setfestlegung keine Themenquoten. Jede Karte braucht eine begründete Funktion
im Set oder im beauftragten Kartenpool.

## Prägende Karten und neue Deckideen

Jedes Set soll einen bewusst gewählten Anteil besonderer Karten besitzen,
die neue Spielweisen oder Deckideen ermöglichen. Bei einer Erweiterung mit
ungefähr 60 Karten sind **drei bis vier prägende Karten** der Ausgangspunkt.
Bei deutlich anderem Umfang bestimmt der Setbrief einen passenden Zuschnitt.

Diese Karten dürfen spürbar stark sein. Ihr besonderer Spielansatz muss
Voraussetzungen, Entscheidungen und Gegenmöglichkeiten bieten. Das Team
benennt Unterstützung und erprobt konkrete Deckideen im gesamten beauftragten
Pool. Neue Strategien dürfen vorhandene Karten sinnvoll zusammenbringen.
Für Korp und Runner werden eigene interessante Möglichkeiten gesucht;
eine starre symmetrische Verteilung ist nicht vorgeschrieben.

Auch die übrigen Karten brauchen einen lohnenden Einsatzgrund. Einfache
Economy, grundlegende Breaker und gewöhnliche Antworten dürfen diesen Nutzen
durch klare Funktionen und passende Kosten bereitstellen.

## Raritätsprofile

Rarität gehört auch ohne zufällige Kartenverteilung zum Setgerüst. Sie
beschreibt die redaktionelle Rolle einer Karte und ersetzt keine Balanceprüfung.

| Rarität | Allgemeines Gestaltungsprofil |
| --- | --- |
| Common | Zugängliche, verständliche Funktionen mit eigener Aufgabe im normalen Spiel. |
| Uncommon | Gezieltere Synergien, Verbindungen zwischen Karten und einzelne anspruchsvollere Wechselwirkungen. |
| Rare | Besondere, spezialisierte oder ungewöhnliche Spielansätze; dazu können prägende Deckideen ebenso wie situative Werkzeuge und schmale Antworten gehören. |

Eine Rare muss nicht stärker als eine Common sein. Besonderheit verlangt
weder langen Text noch hohe Regelkomplexität. Die Zahl der prägenden Karten
ist nicht mit der Gesamtzahl der Rares gleichzusetzen.

## Orientierung für die Raritätsmischung

Für eine vergleichbare Erweiterung ist das Verhältnis **3:2:2 für Common,
Uncommon und Rare** der erste Ausgangspunkt. Bei 60 Karten ergibt das ungefähr
**26 Common, 17 Uncommon und 17 Rare**. Andere Setrollen und begründete
Anforderungen dürfen eine andere Mischung erhalten.

Als Referenz dienen die Raritätsangaben der aktuellen NETGRID-CardSpecs:

| Set | Unterschiedliche Karten | Common | Uncommon | Rare | Vital | Ohne Angabe |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Originalset V1 | 374 | 88 | 132 | 110 | 44 | 0 |
| Proteus | 154 | 66 | 44 | 44 | 0 | 0 |
| Classic | 54 | 26 | 0 | 26 | 0 | 2 |

Referenzstand 28.11.2026: `printings[].rarity` unter
`packages/cards/src/specs/originalset-v1/`, `proteus/` und `classic/` im
konfigurierten Quellcheckout; System- und Testset sind ausgeschlossen.
Protected Resources und Phone Freak haben dort keine Raritätsangabe.
Diese beiden Werte werden nicht ergänzt oder geschätzt.

Proteus liefert den Vergleich für 3:2:2. Das Originalset besitzt eine eigene
Vital-Gruppe und Classic eine andere Mischung. Für neue Setrollen wird der
passende Vergleich gewählt; die Bestände werden nicht zu einer vermeintlich
allgemeinen Quote vermischt. Die Referenzzahlen sind Bestandsdaten und keine
weiteren Designvorgaben.

## Verständlichkeit und Stärke

Strategische Tiefe soll vor allem aus verständlichen Entscheidungen entstehen.
Wenige zusammengehörige Regeln und sichtbare Zustände halten die Merklast
überschaubar. Anspruchsvollere Wechselwirkungen bekommen bewusst gewählte
Plätze. Neue Mechaniken brauchen einen spielerischen Mehrwert für ihren Aufwand.

Karten sollen konkurrenzfähige Alternativen und neue Deckideen ermöglichen.
Kosten, Nachteile und Gegenmittel werden mit mehreren gesunden Vergleichskarten
geprüft. Eine außergewöhnlich starke Altkarte definiert keinen allgemeinen
Zielwert. Universelle Pflichtkarten und Vorteile ohne wirksame Gegenmöglichkeiten
werden besonders kritisch geprüft.

Theoretische Einschätzung, Regeltests, nachgewiesene KI-Nutzung, ausgeführte
Partien und menschliche Rückmeldung bleiben getrennte Nachweise. Eine
Rarität oder ein positives Einzelreview ersetzt keine Gesamtprüfung.

## Namen und Gestaltung

Namen sollen verständlich, unterscheidbar und für Kartentyp und Motiv passend
sein. Sie müssen den Effekt nicht nacherzählen. Neue Fiktion darf erfunden
werden; Aussagen über bestehende Geschichte brauchen eine Quelle.

Neue Sets werden deutsch und englisch geführt. Eigennamen können identisch
bleiben. Beide Regeltexte drücken dieselbe Mechanik aus; die Sprachwahl
verändert die Regelautorität nicht.

Der Setbrief und die Art Direction wählen eine zusammenhängende Bildsprache.
Verwandte Darstellung, Lesbarkeit und Gestaltung schaffen Zusammenhang,
ohne denselben Gegenstand auf jeder Karte zu verlangen.

## Kartentyp, Bildformat und fertiges Layout

Die vorhandene NETGRID-Designsprache wird mit passenden Layoutprofilen für
die jeweiligen Kartentypen fortgeführt. Das gemeinsame äußere Kartenformat
legt weder die Bildfläche noch die Anordnung aller Wertefelder fest.

| Kartentyp | Im passenden Layout zu berücksichtigen |
| --- | --- |
| Agenda/Projekt | Entwicklungsvoraussetzung, Agendapunkte und Regeltext |
| ICE | Rez-Kosten, Stärke, getrennte Subroutinen und ihre Lesereihenfolge |
| Node und Upgrade | Rez- und Trashkosten sowie typgerechte Kennzeichnung |
| Programm | Installationskosten, MU und gegebenenfalls Stärke |
| Hardware und Ressource | Installationskosten, Typ und dauerhafte Fähigkeiten |
| Operation und Event/Prep | Spielkosten, Spielbedingungen und Effekttext |

Vor einem endgültigen Bildzuschnitt wird das Bildfenster des jeweiligen
Layouts bestimmt. Art Briefs benennen Kartentyp, Bildfenster und freizuhaltende
Randbereiche. Ein einheitliches Seitenverhältnis der Rohillustrationen
belegt noch keine Eignung für alle Kartentypen. Wichtige Figuren, Hände und
technische Verbindungen müssen im tatsächlichen Ausschnitt erhalten bleiben.

Rohillustration, Rahmen, Werte und Text bleiben getrennte Bestandteile.
Vor der Fertigstellung wird für jeden verwendeten Kartentyp eine vollständige
Probekarte deutsch und englisch geprüft, einschließlich langer Titel und
umfangreicher Regeltexte. Dabei zählen Motivlesbarkeit, unverdeckte
Wertefelder, korrekte Symbole und lesbarer Text in der tatsächlichen
Spielanzeige. Ein Layoutproblem wird durch passenden Satz, Zuschnitt oder
eine überarbeitete Illustration gelöst.

## Unabhängige Gesamtprüfung

Die Setabnahme betrachtet den wirksamen Gesamtauftrag aus Defaults und
Setfestlegungen. Sie prüft Motiv, Funktionsabdeckung, prägende Deckideen,
Raritätsstruktur, Komplexität, Unterstützung und Gegenmöglichkeiten zusammen.
Begründete Setabweichungen werden an ihrem Zweck geprüft. Erkannte Schwächen
gehen mit konkretem Überarbeitungsziel an den zuständigen Bearbeiter zurück.
