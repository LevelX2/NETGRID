# Maintenance Window: gemeinsamer Setbrief

Stand: 2026-12-02

Führender Brief für Wartungsfenster, seinen spielbaren Grundbestand und
beauftragte Ergänzungsvorschläge. Die 65 aktiven CardSpecs führen die heutigen
Kartenregeln; ältere Kandidaten sind Anregungen. Der
[Kartenvertrag](../../../architecture/card-rules/maintenance-window-pilot-contract.md)
und die gemeinsamen Mechanikregeln führen den aktuellen Umsetzungsstand.
Nutzerentscheidungen und aktuelle Regel- und Engineverträge führen bei Konflikten.

## Mittelfristiger Ausbau und spielbarer Grundbestand

Der Nutzer bestätigt Proteus am 02.12.2026 als mittelfristige Vergleichsgröße:
ungefähr 150 Karten, mit 154 als Planungsziel und 140 bis 170 als Arbeitsrahmen.
Das Set soll zunehmend selbst eine breite Abdeckung der üblichen Funktionen
bieten, besonders verlässliche Finanzierung auf beiden Seiten. Die aktuelle
Runde bleibt auf 32 zusätzliche Vorschläge begrenzt; daraus folgt keine
Freigabe aller Ideen oder eines vollständigen Ausbaus.

Die strukturierte Zielvorgabe gehört zu diesem Setbrief. Der Controller
bindet sie an dieselbe Briefrevision wie die fachlichen Erläuterungen;
einzelne Agentenaufträge und Browserbefehle überschreiben sie nicht.

```netgrid-set-assignment
{"target":{"preferred":154,"min":140,"max":170}}
```

- Der bisherige Grundausbau mit ungefähr **60 unterschiedlichen Karten**
  und Spielraum **50 bis 70** ist mit **65 implementierten Karten** erreicht:
  32 Korp- und 33 Runnerkarten. Die unten beauftragten 32 Vorschläge sind
  ein zusätzlicher Ideenpool. Selbst bei späterer Auswahl aller Vorschläge
  ergäben sich 97 Karten; weitere Ausbaurunden sind heute nicht beauftragt.
- Das Set wird gemeinsam mit **Originalset, Proteus und Classic** betrachtet
  und ausbalanciert. Die üblichen Deckregeln bleiben bestehen.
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

## Aktueller Auftrag: 32 Ergänzungsvorschläge

Nutzerauftrag vom 02.12.2026: **ausschließlich Vorschlagsdesign** für 32 neue
Karten unter derselben Setbindung. Vorhandene Karten und ihre Freigaben bleiben
erhalten. Arbeitsnamen DE/EN, Effektskizze, vorläufige Werte, Rarität,
Set-/Deckfunktion, Stärken, Grenzen und passende Bestandsvergleiche genügen.
Die drei Designperspektiven arbeiten unabhängig; die Studioleitung führt
einen zusammenhängenden Vorschlag zur menschlichen Sichtung zusammen.
Ausarbeitung, endgültige Regeltexte, weitere Fachreviewketten, Bilder,
Implementierung und Partien sind nicht beauftragt. Der Auftrag hält beim
fertigen Grundentwurf; eine spätere Auswahl bleibt ausdrücklich offen.

Folgendes Gerüst ist der begründet anpassbare Ausgangspunkt:

| Seite      | Kartentyp                           | Common | Uncommon |  Rare | Gesamt |
| ---------- | ----------------------------------- | -----: | -------: | ----: | -----: |
| Korp       | Agenda                              |      1 |        1 |     1 |      3 |
| Korp       | ICE                                 |      2 |        2 |     1 |      5 |
| Korp       | Node                                |      1 |        1 |     1 |      3 |
| Korp       | Upgrade                             |      1 |        0 |     1 |      2 |
| Korp       | Operation                           |      2 |        1 |     0 |      3 |
| Runner     | Programm, einschließlich Icebreaker |      2 |        2 |     2 |      6 |
| Runner     | Hardware                            |      1 |        1 |     1 |      3 |
| Runner     | Ressource                           |      1 |        1 |     1 |      3 |
| Runner     | Prep                                |      3 |        0 |     1 |      4 |
| **Gesamt** | **16 Korp, 16 Runner**              | **14** |    **9** | **9** | **32** |

Die sechs Programme berücksichtigen als Ausgangspunkt drei Icebreaker und
drei sonstige Programme. Zwei besondere neue Deckideen, möglichst auf beiden
Seiten, erhalten bewusste Plätze. Vorhandene Rollen nicht bloß mit anderen
Zahlen duplizieren; Anschlüsse und Unterschiede zu den 65 aktuellen Karten
und dem übrigen erlaubten Pool begründen.

Die präzisierten Mechaniken sollen eine erkennbare Dichte erhalten: Als
Arbeitsziel tragen ungefähr **10 bis 12 Vorschläge** Überlastung/Wartung oder
Belastung/Reparatur direkt, weitere **4 bis 6** unterstützen, verbinden oder
beantworten diese Spielweisen. Beide Familien erhalten mehrere sinnvoll
unterschiedliche Anwendungen; eine einzelne Vorzeigekarte genügt nicht.
Das ist eine Designorientierung für diesen Ideenpool, keine allgemeine
Themenquote. Gute neutrale Funktionskarten und die eigene Aufgabe jeder
Karte bleiben erwünscht. Das Team darf die Mischung mit einem konkreten
spielerischen Grund anpassen.

Überlastung schaltet die eigene Quelle ab; Wartung entfernt ihren
Überlastungsmarker. Belastungsmarker senken beim bisher unterstützten ICE
jeweils die Stärke um eins; Reparatur entfernt ausdrücklich diese Marker.
Keine automatische Erholung und keine Vermischung mit Virusmarkern.
Ein neuer Träger oder eine neue Belastungsfolge ist gegebenenfalls als
benötigte Regelerweiterung zu kennzeichnen, nicht als bereits unterstützt.
Eine Mechanik wird nicht allein zur Erfüllung einer Quote auf eine Karte gesetzt.

## Finanzierung und neue Transferidee

Die aktuelle Prüfung zählt jede der 65 aktiven CardSpecs einmal. Als
Finanzierung gelten frei verfügbare Einnahmen, ausdrücklich finanzierte
Creditvorräte und ausdrückliche Creditrabatte. Reiner Geldentzug,
Rezverteuerung, Karten-/Aktionsvorteile und günstigere Breakereigenschaften
zählen in dieser Übersicht nicht als eigene Finanzierungsquelle.

| Funktion                                 |   Korp | Runner | Gesamt |
| ---------------------------------------- | -----: | -----: | -----: |
| Frei verfügbare Credits erzeugen         |      5 |      4 |      9 |
| Zweckgebundene Creditvorräte             |      2 |      1 |      3 |
| Weitere ausdrückliche Creditrabatte      |      3 |      2 |      5 |
| **Unterschiedliche Finanzierungskarten** | **10** |  **7** | **17** |

- **Korp-Einnahmen:** Die Zentrale springt ein, Der Vorstand sagt Ja, Leitungsbörse,
  Vorrangrelais und Wir nennen das Effizienz. Vorrangrelais besitzt zusätzlich
  einen Rezrabatt und wird in der Summe einmal gezählt.
- **Runner-Einnahmen:** Für geleistete Dienste, Auszahlung, Ein paar gute Kunden und
  Vorschuss. Auszahlung verlangt einen erfolgreichen Run und den Verzicht
  auf dessen Zugriffe; Run- und Brechkosten verringern den Ertrag.
- **Vorräte:** Anlaufreserve und Reservestation finanzieren ICE-Rezzes;
  Pufferkern finanziert Icebreaker-Fähigkeiten während Runs.
- **Weitere Rabatte:** Arbeitsauftrag, Kalibrierstation und Generalüberholung
  auf Korpseite; Dr. Imanis Hinterhofwerkstatt und Boxenteam auf Runnerseite.

Es fehlen vor allem niedrigschwellige Anfangs- und mittlere Finanzierung.
Die Korp besitzt eine 0-Credit-Rettungsoperation und eine Operation mit
12 Startcredits; eine einfache Zwischenstufe fehlt. Beim Runner kostet
Für geleistete Dienste 7 Credits, Ein paar gute Kunden und Vorschuss kosten jeweils 4. Auszahlung benötigt zusätzlich einen erfolgreichen finanzierten Run.
Zwei langfristige passive Grundquellen pro Seite sind damit nicht belegt;
Leitungsbörse beziehungsweise Ein paar gute Kunden sind die je eine installierte
passive Gutschrift. Agendaerträge und zweckgebundene Vorräte ersetzen keine
allgemeine Anfangsfinanzierung.

Im 32er-Vorschlagspool werden **sechs bis acht zusätzliche
Finanzierungskarten** angestrebt. Mindestens vier sollen zugängliche
Grundbausteine sein: je Seite eine günstige einmalige Geldquelle und eine
brauchbare wiederholbare Quelle. Zwei weitere Plätze können die folgende
Transferidee als alternative Korp-/Runnerentwürfe untersuchen. Sie zählen
als taktische Einnahmen mit Geldentzug und ersetzen die vier Grundbausteine
nicht. Mechanikbrücken und Rabatte können die übrigen Plätze ergänzen.

Die vom Nutzer vorgeschlagene Grundwirkung lautet: **Zwei Credits der
Gegenpartei zu eigenen Credits machen.** Für einen echten festen Transfer
muss die Gegenpartei mindestens zwei Credits besitzen. Ein Entwurf, der
unabhängig vom gegnerischen Vorrat zwei Credits erzeugt und nur bis zu zwei
entzieht, wäre eine andere Regel und ist gesondert zu kennzeichnen.

- **Korp-Operation, Arbeitsidee Restwertverwertung:** Als Ausgangspunkt
  0 Spielcredits und eine Aktion. Bedingung: Der Runner begann in seinem
  letzten Zug mindestens einen Run und besitzt noch mindestens zwei Credits.
  Er verliert zwei Credits, die Korp erhält zwei. Motiv: zurückgelassene
  Runnerausrüstung oder abgefangene Zugriffsressourcen verwerten.
- **Runner-Prep, Arbeitsidee Materialumleitung:** Als Ausgangspunkt
  0 Spielcredits und eine Aktion. Bedingung: Die Korp installierte in ihrem
  letzten Zug mindestens ein ICE und besitzt noch mindestens zwei Credits.
  Sie verliert zwei Credits, der Runner erhält zwei. Motiv: Lieferungen,
  Ausbauzahlungen oder Materialbestände der Korp abzweigen.

Eine alternative Runnerbedingung kann an einen tatsächlichen ICE-Rez im
laufenden Runnerzug anknüpfen. Ein gewöhnlicher ICE-Rez während eines Runs
gehört nicht zum vorherigen Korpzug. Die Designperspektiven vergleichen die
Bedingungen, Wiederholbarkeit, Einsatzhäufigkeit und Kosten kurz und schlagen
vor, ob eine oder beide Varianten ihren Platz verdienen. Kosten und Titel
sind Skizzen, keine freigegebenen Regeln; keine zusätzliche Begrenzung allein
aufgrund einer abstrakten Vorsicht hinzufügen.

Für die aktuelle Slotbindung erhalten **Operation C1** die einfache
Korp-Geldquelle, **Operation C2** den Korp-Transfervorschlag und
**Operation U1** die Wartungsunterstützung. **Node C1** trägt die
wiederholbare Korp-Finanzierung. **Prep C1** wird die günstige Runner-Geldquelle,
**Prep C2** untersucht den Runnertransfer und **Ressource C1** die
wiederholbare Runner-Finanzierung. Diese neueren Direktiven ersetzen
widersprechende ursprüngliche Platzskizzen; Umfang, Seiten, Typen und
Raritätssummen bleiben unverändert. Alle Entwürfe bleiben im Grunddesign.

## Prägende Karten und Raritäten

Ergänzung aus dem Nutzerauftrag vom 28.11.2026: Das Set soll ungefähr
**drei bis vier prägende besondere Karten** enthalten, die spürbare Stärke
besitzen und neue, innovative Deckideen ermöglichen. Der eigene Spielansatz,
die nötigen Voraussetzungen, passende Unterstützung aus dem gesamten Pool
und konkrete Gegenmöglichkeiten müssen benannt und erprobt werden. Für diese
Karten werden im Setgerüst ausdrücklich Plätze vorgesehen.

Die [globalen Designvorgaben](../../knowledge/set-design-defaults.md) führen
die Raritätsprofile und Bestandsvergleiche. Für Maintenance Window gilt als
Arbeitsgerüst die Erweiterungsmischung **3:2:2**; bei 60 Karten ungefähr
**26 Common, 17 Uncommon und 17 Rare**; beim mittelfristigen Ziel von 154
Karten entspricht dies **66 Common, 44 Uncommon und 44 Rare**. Die drei bis vier prägenden Karten
bilden darin ein eigenes Gestaltungsziel. Eine begründete Anpassung an die
Setfunktion bleibt möglich.

## Anwendung und Abweichungen

Die globalen Designvorgaben gelten für dieses Set. Der Nutzer hat folgende
Punkte konkretisiert:

| Bereich            | Festlegung für Maintenance Window                                                                  |
| ------------------ | -------------------------------------------------------------------------------------------------- |
| Setrolle und Pool  | Erweiterung für Originalset, Proteus und Classic.                                                  |
| Umfang             | 65 implementierte Karten; zusätzlich 32 unfreigegebene Vorschläge im aktuellen Grunddesignauftrag. |
| Zielgruppe         | Erfahrene NETGRID-Spieler; einzelne anspruchsvollere Wechselwirkungen erwünscht.                   |
| Prägende Karten    | Drei bis vier Karten mit neuen, innovativen Deckideen und spürbarer Stärke.                        |
| Raritätsmischung   | Arbeitsgerüst 3:2:2; begründete Anpassung an die Setfunktion möglich.                              |
| Motiv und Mechanik | Infrastruktur an der Belastungsgrenze; Grundfunktion, Leistungsspitze, Ausfall und Reparatur.      |

Der aktuelle Ergänzungsauftrag konkretisiert Umfang und Mechanikdichte nur
für seinen Vorschlagspool. Weitere Abweichungen von den globalen Defaults
sind nicht festgelegt. Neue Abweichungen werden hier mit betroffener Vorgabe, Ersatz
und gestalterischem Grund ergänzt. Offene Punkte der zweiten Fragerunde
bleiben offen und überschreiben keine Defaults.

## Aktuelle Karten als Ausgangspunkt

Für vorhandene Karten gelten die aktiven CardSpecs, nicht frühere
Entwurfstexte. Insbesondere wurden die vier Upgrades bereits regulär
umgesetzt: Lastregler, Sicherheitszone, Stellwerk und Kalibrierstation.
Die frühere Bezeichnung Integritätsanker und ihre Stärkesenkungsabschirmung
beschreiben die heutige Kalibrierstation nicht.

- **Lastregler (624):** örtlicher Begegnungsschub, anschließende Belastung
  desselben ICE und gezielte Reparatur; führend ist der
  [Belastungsvertrag](../../../architecture/card-rules/ice-strain.md).
- **Kalibrierstation (672):** bei jedem tatsächlichen Rez erneute Wahl einer
  ICE-Sorte; zwei Credits örtlicher Rezrabatt je passender aktiver Kopie.
  Installation allein verlangt keine Wahl.
- **Stellwerk (652):** bei Runbeginn je aktivem Exemplar zwei Credits für
  eine dauerhafte Verschiebung eines eigenen gerezzten ICE von einem anderen
  Fort an die äußerste Position. Upgrade – Region mit sofortigem Pflicht-Rez
  bei Installation und dem normalen Ersetzen einer älteren örtlichen Region.
  Andere gewöhnliche Upgrades dürfen bleiben; Stellwerke auf verschiedenen
  Forts sind möglich. Nicht global einzigartig, ohne eigenen Wartungszustand
  oder gemeinsame Zugbegrenzung. Name, Rez 2 und Trash 3 bleiben erhalten.
- **Sicherheitszone (626):** stapelbares örtliches Upgrade ohne Region,
  Rez 3 und Trash 3. Den genauen Schutzumfang führt die CardSpec.
- **Anlaufreserve (656):** endlicher Wertungsvorrat mit automatischem
  Pflichtverbrauch für ICE-Rezkosten vor freiwilligen Quellen, ältere
  Wertung zuerst. Reservestation bleibt ein freiwilliger endlicher Vorrat.
- **Wir nennen das Effizienz (638):** Wertungscredits und zwei Credits beim ersten
  eigenen Überlastungsereignis je Seitenzug und gewerteter Kopie; Reparatur,
  Wiederholung oder fremde Karten setzen die Grenze nicht zurück.
- **Schichtplaner (683), Systempflege (684), Indexmanipulation (685),
  Polymorph (686) und Störenfried (687):** gehören bereits zum Grundbestand
  und zählen nicht als neue Ergänzungsvorschläge. Ihre aktuellen
  Neuordnungs-, Bereinigungs-, Überlastungs- beziehungsweise Virusregeln
  stammen aus den jeweiligen CardSpecs.

Die gemeinsamen Regeln für Überlastung/Wartung und Belastung/Reparatur
werden dem Studio vollständig und inhaltsgebunden übergeben. Neue Entwürfe
verwenden diese Begriffe. Ältere Redline-/Override-Kandidaten belegen keine
abweichende heutige Schlüsselwortregel. Bestehende Spielnachweise bleiben
an ihre tatsächlich geprüfte Kartenfassung gebunden.

## Wir kennen deine Freunde als Antwort auf viele Runs

Die bestätigte Überarbeitung ersetzt die bisherige Vier-Ressourcen-Schwelle:
Wir kennen deine Freunde kostet **2 Credits** und ist nach
**mindestens 3 begonnenen Runs im letzten Runnerzug** spielbar. Die Korp
trasht genau eine installierte Ressource ihrer Wahl; verdeckte Ressourcen
sind ausdrücklich zulässige Ziele. Auch erfolglose und abgebrochene Runs
zählen. Es gibt keine zusätzliche Tagbedingung und keine Begrenzung auf
ein Exemplar pro Zug.

Die Run-Schwelle soll dem Runner eine Entscheidung über weiteren Angriffsdruck
geben. Zwei Credits sind der gewählte Ausgangswert für die starke
Spielbedingung; eine bestätigte Balance oder Einsatzhäufigkeit folgt daraus
nicht. Die produktive CardSpec führt den DE-/EN-Regeltext und die Mechanik.

## Erweiterung und spätere Spielumgebungen

Der bestätigte Auftrag ist eine Erweiterung für den gemeinsamen Pool aus
Originalset, Proteus und Classic. Das Team prüft, welche Deckideen das Set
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
- [Belastung und Reparatur](../../../architecture/card-rules/ice-strain.md):
  ICE sammelt nach Mehrleistung Belastungsmarker, verliert je Marker Stärke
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

Der Nutzerauftrag vom 02.12.2026 ergänzt die Bildrichtung: Die bisher mehrfach
ähnlich gezeigte kurzhaarige Frau in violetter Arbeitskleidung wird nicht als
wiederkehrende Hauptfigur fortgeführt. Personenmotive variieren bewusst ihre
Figuren. Bei Lichtbogenlampe, Phantomsender, Pufferkern, Aktentresor,
Reservestation und Stellwerk bleibt der charakteristische Gegenstand klar
erkennbar; diese Überarbeitung kommt ohne Personen aus. Zusammenhalt
entsteht durch Bildsprache und Welt, nicht durch dieselbe Person auf vielen
Karten.

Die angenommene Kombination lässt unterschiedliche Motivgrößen und
Farbstimmungen nebeneinander zu. Phantomsender und Pufferkern zeigen ihre
vertrauten Geräte etwas kleiner mit wenigen passenden Randdetails;
Schieferblau und kühles Licht beziehungsweise Bordeaux und warmes
Werkbanklicht unterscheiden die Varianten. Die übrigen Geräteporträts
bleiben kräftige Nahaufnahmen. Wiedererkennbarkeit führt die Bildwahl;
ein gleicher Bildanteil oder dieselbe Farbpalette für alle Karten ist kein
Gestaltungsziel.

Die bisher erzeugten Bilder sind Rohillustrationen. Die abschließende
Gestaltung verwendet die zum jeweiligen Kartentyp passenden Bildfenster,
Rahmen und Wertefelder gemäß den globalen Designvorgaben. Der vorhandene
Projekt-/Agenda-Rahmen ist kein universeller Rahmen für sämtliche Karten.
Bildzuschnitt und vollständiger DE/EN-Satz werden parallel zur mechanischen
Entwicklung vorbereitet und vor dem fertigen Set für alle Typen geprüft.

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
