# Maintenance Window: gemeinsamer Setbrief

Stand 19.12.2026

**Wartungsfenster hat 166 aktive Karten**, je 83 für Korp und Runner.
Die Drucknummern reichen von MW-C01 bis MW-C83 und MW-R01 bis MW-R83.
Der [CardSpec-Importindex](../../../../packages/cards/src/generated/card-spec-import-index.ts)
führt den Bestand. Die aktuellen CardSpecs bestimmen Regeln und Werte.
Der [Kartenvertrag](../../../architecture/card-rules/maintenance-window-pilot-contract.md)
und die gemeinsamen Mechanikregeln erläutern ihre Umsetzung.

Der [Kostenentwurf vom 18.12.2026](cost-curve-draft.md) beschreibt den Weg
vom damaligen 154er-Bestand zur Erweiterung. Seine Vorschläge und die
älteren Bestandszahlen sind historisch. MW-C36 ist heute der Datenknoten
**Nemesis-Abwehrzentrale**. Die frühere Operation „Danke für Ihren Besuch“
gehört nicht mehr zum Set. Die fünf übrigen Sets dienen als Vergleichspool.

## Ersatzteile verwerten

Wer ein Ersatzteil verwertet, nimmt es von der Karte, auf der es liegt.
Ein Ersatzteil der Korp kommt offen ins Archiv, ein Ersatzteil des Runners
in dessen Ablage. Das gilt unabhängig davon, wer es verwertet. Die Karte,
auf der das Teil lag, bleibt im Spiel. Verwerten zählt nicht als Trashen.
Eine Belohnung ergibt sich nur aus dem jeweiligen Kartentext.

„Wo ist die Lieferung?“ (MW-R74) erlaubt bei Runerfolg die Verwertung
eines offenen Ersatzteils beider Seiten, unabhängig vom angegriffenen Fort.
Auch die Reservehalle Delta im Punktebereich kommt infrage. Der Verkauf
am Graumarkt am Ring entfernt das Ersatzteil weiterhin aus dem Spiel.

## Umfang und Planungsrahmen

Als Vergleichsgröße dient Proteus mit 154 Karten. Der bestätigte Rahmen
von 140 bis 170 Karten ist mit 166 erreicht. Einen automatischen Auftrag
zum Auffüllen gibt es nicht. Der Bestand soll die üblichen Deckfunktionen
breit abdecken, insbesondere verlässliche Finanzierung für beide Seiten.

Die strukturierte Zielvorgabe gehört zu diesem Setbrief. Der Controller
bindet sie an dieselbe Briefrevision wie die fachlichen Erläuterungen;
einzelne Agentenaufträge und Browserbefehle überschreiben sie nicht.

```netgrid-set-assignment
{"target":{"preferred":154,"min":140,"max":170}}
```

- Die früheren Stufen mit 65, 100, 107 und 154 Karten bezeichnen
  abgeschlossene Ausbauschritte.
- Das Set wird zusammen mit Originalset, Proteus, Classic, Chrysalid Matrix
  und Repeat Intrusion Patterns betrachtet. Die üblichen Deckregeln bleiben bestehen.
- Die **24 importierten Vorentwürfe** bleiben Anregungsquellen. Ihre Texte
  ersetzen keine aktuelle CardSpec. Ein Ergänzungsauftrag verändert oder
  eröffnet vorhandene Karten nur bei ausdrücklicher Auswahl erneut.
- Die Zielgruppe sind **erfahrene NETGRID-Spieler**. Einige anspruchsvollere
  Wechselwirkungen sind erwünscht; verständliche Regeln und begrenzte
  Merklast bleiben Gestaltungsziele.
- Der Nutzer setzt zunächst **keine zusätzlichen Einschränkungen für die
  gewünschten Spielerlebnisse**. Das Team entwickelt innerhalb des
  bestätigten Setmotivs begründete spielerische Schwerpunkte und prüft sie
  unabhängig gegen die allgemeinen Qualitätskriterien.

Die normalen Deckregeln und globalen Designvorgaben gelten weiter.
Theoretische Einschätzungen, Regeltests und tatsächlich gespielte Partien
belegen jeweils ihren eigenen Gegenstand.

## Bestand, Freigaben und Erprobung

Der heutige Umfang schließt die Ergänzungsrunden und die Karten zur
beschleunigten Entwicklung ein. Die [Deckbibliothek](../../../architecture/deck-library/README.md)
dokumentiert die jeweiligen Deckversionen und Spielnachweise.

Die nächsten Feinabstimmungen sollen anhand tatsächlicher Spiele erfolgen.
Fokussierte Engine-, KI- und Darstellungsprüfungen belegen ihre jeweils
geprüften Abläufe; sie sind keine gespielten Balancepartien. Änderungen
werden an den aktiven CardSpecs und den gemeinsamen Mechanikownern geprüft.

Überlastung/Wartung und Verschleiß/Reparatur bleiben prägende Mechanikfamilien.
Träger, Unterstützung, Verbindungen und Antworten sollen auf beiden Seiten
sinnvoll unterschiedliche Aufgaben erfüllen. Gute neutrale Funktionskarten
bleiben erwünscht; eine Mechanik wird nicht allein für eine Quote ergänzt.
Die aktuellen Regeln und ihre Lebensdauer führen die gemeinsamen Fachverträge.

## Finanzierung und feste Transfers

Zugängliche Finanzierung für Anfang und Mitte des Spiels bleibt eine
Setaufgabe. Einmalige Geldquellen, wiederholbare Einnahmen und endliche
zweckgebundene Vorräte erfüllen unterschiedliche Rollen. Reiner Geldentzug,
Karten-/Aktionsvorteile und günstigere Breakereigenschaften ersetzen keine
allgemein verfügbare Finanzierung.

Zu den Geldquellen gehören „Sicherheit zahlt sich aus“, „Rechenzeit zu vermieten“,
„Nur eine Kleinigkeit“ und „Lena zahlt pünktlich“.
Koffer für alle Fälle finanziert ausschließlich normale Wartung.
Werte, Auslöser, Kosten und Einschränkungen führen die jeweiligen CardSpecs.

**Falsch zugestellt (MW-R36)** verlangt mindestens zwei Korpcredits und
mindestens ein installiertes ungerezztes ICE der Korp. Die Korp verliert
zwei Credits, der Runner erhält zwei. Ausschlaggebend ist der aktuelle
Zustand. Der Installationszeitpunkt spielt keine Rolle.

## Prägende Karten und Raritäten

Ergänzung aus dem Nutzerauftrag vom 28.11.2026: Das Set soll ungefähr
**drei bis vier prägende besondere Karten** enthalten, die spürbare Stärke
besitzen und neue, innovative Deckideen ermöglichen. Der eigene Spielansatz,
die nötigen Voraussetzungen, passende Unterstützung aus dem gesamten Pool
und konkrete Gegenmöglichkeiten müssen benannt und erprobt werden. Für diese
Karten werden im Setgerüst ausdrücklich Plätze vorgesehen.

Die [globalen Designvorgaben](../../knowledge/set-design-defaults.md) führen
die Raritätsprofile und Bestandsvergleiche. Die Erweiterungsmischung
**3:2:2** dient als Orientierung. Der aktuelle Bestand von 166 Karten
enthält **66 Common, 45 Uncommon und 55 Rare**. Bei einer Setprüfung
ist zu beurteilen, welche Aufgaben die seltenen Karten übernehmen und
ob die Verteilung diese Aufgaben unterstützt. Die drei bis vier prägenden
Karten bilden ein eigenes Gestaltungsziel.

## Anwendung und Abweichungen

Die globalen Designvorgaben gelten für dieses Set. Der Nutzer hat folgende
Punkte konkretisiert:

| Bereich            | Festlegung für Maintenance Window                                                             |
| ------------------ | --------------------------------------------------------------------------------------------- |
| Setrolle und Pool  | Erweiterung im gemeinsamen Pool aller sechs regulären Sets.                                   |
| Umfang             | 166 aktive Karten. Weitere Änderungen erfordern einen eigenen Auftrag.                        |
| Zielgruppe         | Erfahrene NETGRID-Spieler; einzelne anspruchsvollere Wechselwirkungen erwünscht.              |
| Prägende Karten    | Drei bis vier Karten mit neuen, innovativen Deckideen und spürbarer Stärke.                   |
| Raritätsmischung   | Arbeitsgerüst 3:2:2; begründete Anpassung an die Setfunktion möglich.                         |
| Motiv und Mechanik | Infrastruktur an der Belastungsgrenze; Grundfunktion, Leistungsspitze, Ausfall und Reparatur. |

Die frühere Runde mit 32 Ergänzungskarten ist abgeschlossen. Neue
Abweichungen werden hier mit betroffener Vorgabe, Ersatz und
gestalterischem Grund ergänzt.

## Aktuelle Karten als Ausgangspunkt

Für vorhandene Karten gelten die aktiven CardSpecs, nicht frühere
Entwurfstexte. Insbesondere wurden die vier Upgrades bereits regulär
umgesetzt: Lastregler, Sicherheitszone, Stellwerk und Kalibrierstation.
Die frühere Bezeichnung Integritätsanker und ihre Stärkesenkungsabschirmung
beschreiben die heutige Kalibrierstation nicht.

- **Lastregler (624):** örtlicher Begegnungsschub, anschließender Verschleiß
  desselben ICE und gezielte Reparatur gemäß dem
  [Verschleißvertrag](../../../architecture/card-rules/ice-strain.md).
- **Kalibrierstation (672)** ist auf ein Exemplar pro Fort begrenzt. Bei
  jedem tatsächlichen Rez wird die ICE-Sorte gewählt. Für diese Sorte gilt
  am Fort ein Rezrabatt von zwei Credits. Zu Zugbeginn ist die Entfernung
  eines Verschleißmarkers von einem solchen ICE möglich.
- **Stellwerk (652)** ist eine Region mit Pflicht-Rez bei der Installation.
  Bei Runbeginn kann die Korp für zwei Credits ein gerezztes ICE eines
  anderen Forts dauerhaft an die äußerste Position dieses Forts verschieben.
- **Sicherheitszone (626)** verteuert das Trashen anderer installierter
  Datenknoten und Upgrades am selben Fort um drei Credits. Beim ersten
  Trash einer anderen installierten Karte dort kann die Korp einmal pro Run
  über alle Exemplare einen Credit für einen Netzwerkschaden zahlen.
- **Auf Abruf (656)** bietet einen endlichen Vorrat mit automatischem
  Pflichtverbrauch für ICE-Rezkosten vor freiwilligen Quellen, ältere
  Wertung zuerst. Altes Serverrack ist ein freiwilliger endlicher Vorrat.
- **Wir nennen das Effizienz (638):** Wertungscredits und zwei Credits beim ersten
  eigenen Überlastungsereignis je Seitenzug und gewerteter Kopie; Reparatur,
  Wiederholung oder fremde Karten setzen die Grenze nicht zurück.
- **Tessa Ried, Disposition (683), Einmal durchwischen (684), In dieser Reihenfolge (685),
  Narkose (686) und Störenfried (687)** gehören zum Grundbestand.
  Ihre aktuellen Regeln stammen aus den jeweiligen CardSpecs.

Die gemeinsamen Regeln für Überlastung/Wartung und Verschleiß/Reparatur
werden dem Studio vollständig und inhaltsgebunden übergeben. Neue Entwürfe
verwenden diese Begriffe. Ältere Redline-/Override-Kandidaten belegen keine
abweichende heutige Schlüsselwortregel. Bestehende Spielnachweise bleiben
an ihre tatsächlich geprüfte Kartenfassung gebunden.

## Wir kennen deine Freunde (MW-C30)

Die Graue Operation kostet zwei Credits. Die Korp wählt zwischen dem
Trashen einer offen installierten Ressource mit dem Subtyp Kontakt oder
Cyberpunk und der Einsicht in die Runnerhand. Die Einsicht bleibt auch
ohne geeignetes Trashziel verfügbar. Es gibt keine Voraussetzung bezüglich
vorheriger Runs oder Tags. Verdeckte Ressourcen sind keine Ziele.

## Erweiterung und spätere Spielumgebungen

Die ursprüngliche Planung ging von Originalset, Proteus und Classic aus.
Heute prüft das Team im Pool aller sechs Sets, welche Deckideen das Set
in dieser Umgebung ermöglicht und welche Funktionen vorhandene Karten
bereitstellen. Ein eigenes Pflichtziel für vollständige Spielbarkeit allein
aus den neuen Karten entsteht daraus nicht.

Ein späterer Ausbau oder eine eigene Spielumgebung folgt dem entsprechenden
Abschnitt der globalen Designvorgaben und erhält einen eigenen Auftrag.

## Erkennbare Linie

Das Set handelt von Infrastruktur an ihrer Belastungsgrenze: Vorbereitung,
kurzfristige Mehrleistung und dem passenden Moment für Wartung. Der
bestätigte Mechanikansatz verbindet Grundfunktion, freiwillige
Leistungsspitze, Folgekosten und bezahlte Wiederherstellung. Er umfasst zwei
verwandte Mechaniken mit jeweils eigenem Regelvertrag:

- [Überlastung und Wartung](../../../architecture/card-rules/maintenance-state.md):
  Die eigene Karte schaltet für eine stärkere Wirkung vollständig ab und wird
  durch Wartung wiederhergestellt, etwa bei Argus und Lichtbogenlampe.
- [Verschleiß und Reparatur](../../../architecture/card-rules/ice-strain.md):
  ICE sammelt nach Mehrleistung Verschleißmarker, verliert je Marker Stärke
  und bleibt funktionsfähig. Reparatur entfernt die Marker, etwa beim Lastregler.

Der Runner entscheidet, wann er ein Werkzeug für einen Angriff überlastet.
Die Korp setzt ihre Notfallreaktionen gegen einen laufenden Angriff ein.
Beide müssen mit dem anschließenden Ausfall oder Stärkeverlust umgehen. Der Gegner soll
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

Die [verbindliche Namenssystematik](../../knowledge/naming-and-evidence.md#verbindliche-namenspalette-neuer-sets)
verbindet hier technische Motive mit eigenen Marken und Produktmodellen,
Softwarepaketen, konkreten Personen und Orten sowie kurzen Aussprüchen.
Namen entstehen aus der Funktion und einer Vorstellung der Karte in der
Spielwelt; ihre Formen ergänzen sich im gesamten Set. Gute bestehende
Metaphern wie Flechtwerk bleiben erhalten. Die aktuellen CardSpecs führen
die ausgewählten DE-/EN-Titel.

Die [deutsche Begriffswahl für Wartungsfenster](../../../architecture/card-rules/card-rule-translation-glossary.md#deutsche-begriffswahl-für-wartungsfenster)
gilt für die Regeltexte, Typzeilen und Kataloganzeige. Die deutsche und
englische Fassung drücken dieselbe Regel aus, einschließlich
Zahlen, Kosten, Timing, Zielen und Grenzen. Eine fehlende Fassung bleibt
sichtbar offen. Die spätere Spielanzeige soll der gewählten Oberflächensprache
folgen. Die Übersetzung alter Sets gehört nicht zu diesem Auftrag.

Die Motive der bestehenden Bildstudie verbinden Konzern-Noir, industrielle
Technik und surreale Netzmetaphern. Neue und überarbeitete Illustrationen
setzen diese Motive in der gemeinsamen
[klassischen Netrunner-Bildsprache](../../knowledge/set-design-defaults.md#bildsprache-des-klassischen-netrunner)
um. Der Art Brief setzt für jede Karte einen eigenen Schwerpunkt und nutzt
die Gestaltungsmerkmale des Sets, wenn sie zum Kartenthema passen.
Gemeinsame Typrahmen und gut lesbare Hauptmotive verbinden die Bilder.

Der Nutzerauftrag vom 02.12.2026 ergänzt die Bildrichtung: Die bisher mehrfach
ähnlich gezeigte kurzhaarige Frau in violetter Arbeitskleidung wird nicht als
wiederkehrende Hauptfigur fortgeführt. Personenmotive variieren bewusst ihre
Figuren. Bei Lichtbogenlampe, Phantomsender, Aster B-3, Aktentresor,
Altes Serverrack und Stellwerk bleibt der charakteristische Gegenstand klar
erkennbar; diese Überarbeitung kommt ohne Personen aus. Zusammenhalt
entsteht durch Bildsprache und Welt, nicht durch dieselbe Person auf vielen
Karten.

Die freigegebene Bildauswahl vom 11.12.2026 gibt die Spannweite für das
gesamte Set vor. Argus verdichtet Überwachung zu einem Bogen aus Augen.
Bei „Für eine bessere Zukunft“ gibt das abgezogene Stadtplakat den Blick
auf die Vertriebenen frei. Die Nachtapotheke erzählt mit Gesten und wenig
Licht, der Generalschlüssel mit frühen Computergrafiken. Solche Kontraste
sollen auch innerhalb einer Kartenfamilie sichtbar bleiben.

Die [Bildquellen](../../../ui-designsets/maintenance-window-studio/art/manifest.json)
binden jedes Motiv an seine Karte. Die [Typfenster](../../../ui-designsets/maintenance-window-studio/type-card-previews.md#typen-und-bildfenster)
bestimmen, welche Teile im fertigen Bild sichtbar bleiben müssen.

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
