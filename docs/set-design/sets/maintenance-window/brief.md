# Maintenance Window: gemeinsamer Setbrief

Stand: 2026-11-28

Arbeitsbrief für den bestehenden Kandidatenpool und den vollständigen
Setentwurf. Er konkretisiert den Nutzerauftrag vom 28.11.2026. Einzelne
Karten und Spielbalance bleiben ungeprüft. Nutzerentscheidungen und aktuelle
Regel- und Engineverträge führen bei Konflikten.

## Bestätigter Setauftrag

- Das Ziel sind ungefähr **60 unterschiedliche Karten insgesamt** für Korp
  und Runner, mit einem zulässigen Spielraum von **50 bis 70**. Die konkrete
  Verteilung bestimmt das Team anhand des Setgerüsts.
- Das Set wird gemeinsam mit **Originalset, Proteus und Classic** betrachtet
  und ausbalanciert. Die üblichen Deckregeln bleiben bestehen.
- Alle **24 bisherigen Kandidaten dürfen frei ausgewählt, überarbeitet,
  ersetzt oder gestrichen** werden. Ihr Beitrag zum vollständigen Set ist
  entscheidend; keine einzelne Kandidatenkarte besitzt Bestandsschutz.
- Die Zielgruppe sind **erfahrene NETGRID-Spieler**. Einige anspruchsvollere
  Wechselwirkungen sind erwünscht; verständliche Regeln und begrenzte
  Merklast bleiben Gestaltungsziele.
- Der Nutzer setzt zunächst **keine zusätzlichen Einschränkungen für die
  gewünschten Spielerlebnisse**. Das Team entwickelt innerhalb des
  bestätigten Setmotivs begründete spielerische Schwerpunkte und prüft sie
  unabhängig gegen die allgemeinen Qualitätskriterien.

Diese Vorgaben stammen aus der ersten Leitplankenrunde mit dem Nutzer.
Physische beziehungsweise digitale Ausrichtung, gestalterische
Grenzen, Priorität bei Zielkonflikten und Umfang der ersten vollständigen
Übergabe werden in der zweiten Runde geklärt. Bis zur Antwort gelten diese
Punkte ausdrücklich als offen; vorgeschlagene Antworten sind keine Zusage.

## Prägende Karten und Raritäten

Ergänzung aus dem Nutzerauftrag vom 28.11.2026: Das Set soll ungefähr
**drei bis vier prägende besondere Karten** enthalten, die spürbare Stärke
besitzen und neue, innovative Deckideen ermöglichen. Der eigene Spielansatz,
die nötigen Voraussetzungen, passende Unterstützung aus dem gesamten Pool
und konkrete Gegenmöglichkeiten müssen benannt und erprobt werden. Für diese
Karten werden im Setgerüst ausdrücklich Plätze vorgesehen.

Raritäten gehören auch ohne zufällige Kartenverteilung zur redaktionellen
Setstruktur. Die folgenden Profile beschreiben Gestaltungsziele, keine
automatischen Regeln für den Kartenwert:

- **Common** vermittelt zugängliche, verständliche Funktionen und trägt
  das normale Spiel. Auch eine einfache Karte braucht eine interessante
  Entscheidung oder einen klaren eigenen Einsatzgrund.
- **Uncommon** verbindet Karten und Strategien, bietet gezieltere Synergien
  und darf einzelne anspruchsvollere Wechselwirkungen tragen.
- **Rare** besitzt einen besonderen, spezialisierten oder ungewöhnlichen
  Spielansatz. Eine Rare kann eine starke Deckidee tragen, ebenso aber eine
  schmale Antwort oder einen eigenständigen situativen Effekt. Zusätzliche
  Stärke ist keine Pflicht und die Seltenheit bezahlt keine unausgewogene Regel.

Die drei bis vier prägenden Karten sind ein Ziel für das Spielerlebnis.
Sie bestimmen nicht die Gesamtzahl der Rares. Die übrigen Karten sollen
ebenfalls lohnend sein; ungewöhnliche Texte und hohe Komplexität sind dafür
keine Voraussetzung.

Als überprüfte Orientierung dienen die `printings[].rarity`-Angaben der
CardSpecs im konfigurierten Quellcheckout, Stand 28.11.2026:

| Set | Unterschiedliche Karten | Common | Uncommon | Rare | Vital | Ohne Angabe |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Originalset V1 | 374 | 88 | 132 | 110 | 44 | 0 |
| Proteus | 154 | 66 | 44 | 44 | 0 | 0 |
| Classic | 54 | 26 | 0 | 26 | 0 | 2 |

Die Angaben wurden aus den Autorenquellen unter
`packages/cards/src/specs/originalset-v1/`, `proteus/` und `classic/`
ermittelt; System- und Testset sind ausgeschlossen. Classic besitzt bei
Protected Resources und Phone Freak keine Raritätsangabe. Diese Lücken
werden nicht geschätzt. Die Zahlen beschreiben den aktuellen NETGRID-Bestand.

Für die neue Erweiterung dient **Proteus mit 3:2:2** als erster Vergleich.
Bei 60 Karten ergibt das als Arbeitsgerüst ungefähr **26 Common,
17 Uncommon und 17 Rare**. Das Team darf diese Orientierung begründet an
Kartenqualität und Setfunktion anpassen. Das Originalset mit seiner eigenen
Vital-Gruppe und Classic mit anderer Mischung liefern zusätzliche Vergleiche;
ihre Verteilungen werden nicht zu einer vermeintlich allgemeinen Quote gemittelt.

## Erweiterung und spätere Spielumgebungen

Der bestätigte Auftrag ist eine Erweiterung für den gemeinsamen Pool aus
Originalset, Proteus und Classic. Das Team prüft, welche Deckideen das Set
in dieser Umgebung ermöglicht und welche Funktionen vorhandene Karten
bereitstellen. Ein eigenes Pflichtziel für vollständige Spielbarkeit allein
aus den neuen Karten entsteht daraus nicht.

Ein Folgeauftrag kann das Set gezielt vergrößern oder eine andere Umgebung
festlegen, etwa einen selbstständig spielbaren Grundpool oder einen Grundpool
mit passenden Erweiterungen. Dafür werden nötige Grundfunktionen, Deckregeln
und Balance jeweils ausdrücklich neu betrachtet. Erkannte Lücken für solche
Umgebungen werden benannt; sie vergrößern den aktuellen Auftrag nicht stillschweigend.

## Erkennbare Linie

Das Set handelt von Infrastruktur an ihrer Belastungsgrenze: Vorbereitung,
kurzfristige Mehrleistung und dem passenden Moment für Wartung. Der
bestätigte Mechanikansatz verbindet Grundfunktion, freiwillige
Leistungsspitze, Ausfall und bezahlte Wiederherstellung. Im aktuellen
Funktionsentwurf heißen die Seitenbegriffe Redline und Override; diese
Begriffe und ihre einzelnen Karten sind noch Vorschläge.

Der Runner entscheidet, wann er ein Werkzeug für einen Angriff überlastet.
Die Korp setzt ihre Notfallreaktionen gegen einen laufenden Angriff ein.
Beide müssen mit dem anschließenden Ausfall umgehen. Der Gegner soll
erkennbare Zeitfenster nutzen können. Diese gemeinsame Entscheidung soll
im Set wiederkehren, ohne beiden Seiten dieselben Karten zu geben.

## Eine Mischung mit unterschiedlichen Aufgaben

Das Motiv muss im Gesamtbild erkennbar sein. Nicht jede Karte benötigt
einen Motivbezug oder die neue Mechanik. Zur Betrachtung dienen drei
lose Gruppen, ohne feste Quote und ohne Pflichtzuordnung jeder Karte:

- **Kernkarten** machen das Motiv oder die neue Entscheidung unmittelbar
  erlebbar, etwa über Leistungsspitze, Ausfall und Reparatur.
- **Begleit- und Brückenkarten** ergänzen dieses Spiel oder verbinden es mit
  vorhandenen Decks. Reserven, Positionen und zeitlich begrenzte Werkzeuge
  können dazu passen, ohne selbst einen Wartungszustand einzuführen.
- **Thematisch neutrale Funktionskarten** stellen notwendige Aufgaben wie
  Economy, Grundverteidigung, Breaker-Abdeckung oder Antworten bereit. Ihr
  eigenständiger Nutzen rechtfertigt ihren Platz. Fehlender Motivbezug allein
  ist kein Streichgrund.

Thematisch neutral beschreibt die redaktionelle Rolle. Es führt keine
Fraktion und keine neue Deckbauregel ein. Das vorhandene neutrale Format
bleibt maßgeblich. Die zwölf ersten Pilotkarten und die zwölf zusätzlichen
Funktionsentwürfe sind Kandidaten unterschiedlicher Art; daraus folgt weder
eine automatische Übernahme aller 24 noch eine vorgegebene Endverteilung.

## Namen und Bildsprache

Für neue Sets werden deutsche und englische Settitel beziehungsweise
Untertitel und Kartentexte von Anfang an geführt. Maintenance Window ist
der englische, Wartungsfenster der deutsche Arbeitstitel. Ein Untertitel
ist derzeit nicht festgelegt. Bestehende Eigennamen können in beiden
Sprachen gleich bleiben; eine pauschale Umbenennung findet nicht statt.
Namen sollen zum Kartentyp passen und gemeinsam eine glaubwürdige technische
und metaphorische Welt ergeben. Sie müssen weder gleich klingen noch die Mechanik erklären.
Motivfamilien können Orientierung geben; Variationen sind ausdrücklich erwünscht.

Die deutsche und englische Fassung drücken dieselbe Regel aus, einschließlich
Zahlen, Kosten, Timing, Zielen und Grenzen. Eine fehlende Fassung bleibt
sichtbar offen. Die spätere Spielanzeige soll der gewählten Oberflächensprache
folgen. Die Übersetzung alter Sets gehört nicht zu diesem Auftrag.

Die bestehende Bildstudie verbindet gemalten Cyberpunk, Konzern-Noir,
industrielle Technik und surreale Netzmetaphern. Ein gemeinsamer Art Brief
soll diese Richtung konsistent fortführen. Nicht jede Illustration muss
Wartungswerkzeug oder denselben Bildgegenstand zeigen. Kartenrahmen,
Lesbarkeit und eine verwandte Darstellungsweise schaffen zusätzlich Zusammenhang.
Dies ist eine Gestaltungsrichtung, keine zusätzliche Freigabe neuer Bilder.

## Maßvolle Gesamtprüfung

Die unabhängige Setprüfung betrachtet den vollständigen aktuellen Kandidatenpool:

- Ist das Motiv nach mehreren Karten erkennbar und spielerisch relevant?
- Ergänzen sich die Karten, oder wiederholen viele nur dieselbe Aufgabe?
- Gibt es sinnvolle Anschlüsse an den bisherigen Pool und gewöhnliche Antworten?
- Sind notwendige Grundfunktionen vorhanden, auch durch neutrale Karten?
- Passen Namen und visuelle Richtung zusammen, ohne Gleichförmigkeit zu erzwingen?
- Bleiben Regeln und gleichzeitig aktive Wirkungen gut überschaubar?

Es gibt keine Themenprozentzahl, keine starre Mischung und keine Pflicht,
jede gute Funktionskarte thematisch umzuschreiben. Eine Gesamtprüfung benennt
konkrete Lücken, Überlagerungen oder Brüche und begründet ebenso, was bereits
zusammenpasst. Sie unterscheidet theoretische Einschätzung, tatsächlich
erbrachte Nachweise und noch offene menschliche Spielrückmeldung.
