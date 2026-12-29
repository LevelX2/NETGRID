# Projekt Enemy – Den gegnerischen Spielplan erkennen

Erster Projektplan · Fassung 1 · 27.12.2026 · Ausgangsstand `dbcfdc13bdc`

**Entwurf zur Besprechung.** Beide Spielseiten gehören zum Projekt.
Vorgeschlagen ist ein erster Versuch mit vorhandenen Partieverläufen.
Die spielende KI bleibt unverändert. Umsetzung, neue Spielserien und
Aktivierung sind offen.

## Die Frage am Spieltisch

Die Korp kann jetzt eine Agenda hinter einem günstigen ICE installieren
oder erst ein zweites ICE finanzieren. Der Runner hat N.E.T.O. ausgelegt,
keinen sichtbaren Eisbrecher und schon eine vergleichbare Wertung zugelassen.
Wie viel Zeit bleibt der Korp? Wie wahrscheinlich ist ein Angriff auf
dieses Fort, wenn sie den knappen Schutz wiederholt?

Der Runner hat bei einem Zugriff Scorched Earth gesehen. Die Korp erhält
Geld und baut ein Außenfort aus. Muss er mit einem Tag und anschließendem
Schaden rechnen, droht eine schnelle Wertung oder verfolgt die Korp beide
Wege? Was davon hat er tatsächlich gesehen und was gilt noch?

**Ziel.** Enemy soll aus Sicht der jeweils handelnden Seite frühzeitig
erkennen, welche Siegwege die Gegenseite verfolgt, wie weit sie damit
gekommen sein könnte und welche Reaktion im nächsten relevanten
Zeitfenster plausibel ist. Der Nutzen zeigt sich daran, ob diese
Einschätzung vor einer noch offenen Entscheidung mehr erklärt als die
bereits sichtbare Stellung. Ein Deckname ist dafür entbehrlich.

## Zuständigkeiten

| Frage | Zuständig | Übergabe und Grenze |
| --- | --- | --- |
| Was kann eine Karte leisten, welche Partner gehören zu einem Siegweg? | Kartenregeln, vorhandene Kartenrollen und [First Blood](../deck-library/projekt-first-blood-phase-2.md) | Gemeinsame Begriffe und belegte Zusammenhänge wiederverwenden. First Blood analysiert die **eigene** vollständige Liste. Dessen Deckanalyse, Listenbindung und KI-Hinweise bleiben dort. Aus beobachteten Karten keine gegnerische Liste ergänzen. |
| Was hat diese Seite wann erfahren und was weiß sie noch? | [KI-Eingabe](controller-contract.md#ai-input), [Ereignisverlauf](../../../packages/ai/src/decision-event-history.ts) und [bestehendes Wissensmodell](../../../packages/ai/src/belief-state.ts) | Sichtbarkeit, Erinnerung, bekannte Positionen und deren Verfall bleiben bei den bisherigen Modulen. Enemy verwendet ihre Ergebnisse. |
| Wie gut erklären mögliche gegnerische Pläne diese Beobachtungen? | **Enemy** | Liefert konkurrierende Vermutungen, Hinweise dafür und dagegen, Unsicherheit, beobachteten Fortschritt und begrenzte Vorhersagen. Keine Kartenidentifikation aus Decknamen, keine Aktionsgewichte. |
| Ist ein Zugriff, eine Verteidigung oder Wertung möglich und bezahlbar? | Engine und [zuständige Planmodule](planning-architecture.md) | Legale Aktionen, Kosten, erreichbare Ziele, konkrete Durchbrüche und gesicherte Abschlüsse bleiben dort. Die [Agenda-Risikoprojektion](corp-agenda-risk-projection.md) bestimmt keine gegnerische Zielwahl. |
| Lohnt sich das Risiko für die Korp? | [Korp-Planung](corp-plan-contracts.md) und [Meister](projekt-meister.md#ziel-und-grenzen) | Angebot, Vergleich, Finanzierung, Prognose des Stellungsvorteils und Wahl zwischen Schutz und Wertung verbleiben dort. Oldboy und Maestro getrennt prüfen. |
| Soll der Runner angreifen, sich schützen oder weiter aufbauen? | [Runner-Planung](runner-plan-contracts.md) | Sie entscheidet über Runziel, Tagabbau, Reserve und Tempo. Meister ist ein Korp-Projekt. |

**Abgrenzung im Fehlerfall.** Fehlt im eigenen Deckprofil eine Kartenrolle,
geht der Befund an First Blood. Fehlt trotz sichtbaren Ereignisses die
Information in der zulässigen Eingabe, zuerst die Projektion klären.
Ist die Information vorhanden, aber die Vermutung falsch, prüft Enemy
die Ableitung. Erkennt die KI den Zeitdruck und fehlt trotzdem ein
finanzierbares Angebot oder dessen Vergleich, untersuchen die jeweiligen
Planmodule den Fall. Die bestehenden Aufträge von Meister und First Blood bleiben unverändert.

## Was bereits vorhanden ist

- **Korp.** Das Wissensmodell zählt Run- und Zugriffsereignisse, unterscheidet
  Zentralen und Außenforts und erfasst installierte Eisbrecher. Der bisherige
  Anteil der Außenfort-Ereignisse an allen Run- und Zugriffsereignissen
  beantwortet eine andere Frage als die Angriffshäufigkeit bei tatsächlich
  angebotenen Wertungsgelegenheiten. Ohne beobachtete Runs gibt es dafür
  noch keine belastbare Schätzung.
- **Korp-Planung.** [Frühes Werten](corp-plan-contracts.md#frühe-wertung-und-wechsel-zum-wettlauf),
  [begrenztes Eröffnungsrisiko](../../../packages/ai/src/runtime/corp-opening-rush.ts)
  und [unbehelligte Köder](corp-plan-contracts.md#deckstrategie-für-finanzierte-wertungsforts-und-markentransfer)
  sind eigene Mechanismen. Ein ignorierter ungeschützter Köder und eine
  später gewertete, knapp geschützte Agenda sind verschiedene Beobachtungen.
- **Runner.** Es gibt Schätzungen zu Wertung, Wirtschaft und Schutz der Korp,
  Erinnerungen an HQ und F&E, Hypothesen über verdeckte Installationen
  und konkrete Schadensprüfungen. Enemy soll untersuchen, ob der zeitliche
  Zusammenhang zwischen solchen Beobachtungen einen zusätzlichen Hinweis
  auf die gegnerische Absicht gibt.
- Der [Kampagnenplaner](turn-campaign-planner.md#45-gegnerische-reaktion)
  sieht mehrere mögliche gegnerische Reaktionen vor. Dort liegt ein
  möglicher späterer Übergabepunkt. Zuerst klären, welche vorhandenen
  Schätzungen die einzelnen Planmodule tatsächlich verwenden. Dass ein
  Feld existiert, belegt noch keine Wirkung auf eine Entscheidung.

## Welche Hinweise zählen?

### Signalkarten und Gegenbeispiele

Arbeitsgrundlage sind die aktiven [Standardlisten](../../../data/decks/standard-deck-catalog-1.0.0.json)
und ihre [abgeleiteten Siegwege](../../../apps/web/features/decks/standard-deck-plans.generated.ts)
am Ausgangsstand. Für die folgenden Zählungen jede Liste einmal je Seite
berücksichtigen, unabhängig von Kopienzahl und Spielhäufigkeit. Eine Karte
zählt ab einem Exemplar. Ein Weg zählt auch unter gleichrangigen Alternativen.

| Beobachtete Karte | Befund im Katalog | Was offen bleibt |
| --- | --- | --- |
| N.E.T.O. (381) | 5 von 65 Runner-Listen. Vier haben direkte Publicity, eine nutzt Connections. Keine der fünf enthält einen Eisbrecher. Insgesamt haben 10 Listen einen führenden Publicity-Weg. | Vier nahe verwandte TRQ-14-Varianten liefern keine vier unabhängigen Bestätigungen. Eine eigene Liste kann N.E.T.O. mit Eisbrechern spielen. Auch ohne N.E.T.O. gibt es Publicity-Pläne. |
| Scorched Earth (514) | 9 von 74 Korp-Listen. Alle neun führen den Weg über Tags und Schaden. Insgesamt führen 12 Listen diesen Weg. | Die beobachtete Karte kann bereits verbraucht sein. Andere Karten können denselben Zweck erfüllen. Ein Tag allein belegt keine tödliche Folge. |

Diese Zählungen beschreiben Listen. Ob eine Karte in einer Partie früh
sichtbar wird, hängt auch von Zahl der Kopien, Suchmöglichkeiten und
Spielweise ab. Die Klassifikation von First Blood verwendet zum Teil
dieselben Karten. Übereinstimmung mit ihr ist daher kein unabhängiger
Wirksamkeitsnachweis. Aus fünf Treffern folgt keine Sicherheit für die
laufende Partie. Für unbekannte Decks und Mischformen muss Platz bleiben.

### Aus einer Beobachtung wird eine überprüfbare Vermutung

1. **Sichtbares Ereignis festhalten.** Karte, Aktion, Ziel, Zeitpunkt und
   Herkunft zuordnen. Eine über N.E.T.O. gezeigte und danach ausgespielte
   Karte belegt ohne weiteren Nachweis keine zweite Kopie. Wiederholte
   Aktivierungen zeigen Aktivität, aber keine unabhängigen Deckfamilien.
2. **Alternativen offenhalten.** Suchwerkzeuge, Geld und zusätzliche
   Aktionen können zu mehreren Plänen passen. Prüfen, ob ein Hinweis
   zwischen diesen Wegen unterscheidet. Eine Korp kann mit Agenden punkten
   und zugleich Tags verwerten. Ein Runner kann parallel Agenden stehlen.
3. **Gelegenheit und Verhalten trennen.** Ein mögliches Angriffsziel aus
   der damaligen Sicht des Gegners beschreiben. Bei einem verdeckten
   Einbau kennt der Runner die Agenda gewöhnlich nicht. Ein sichtbarer
   Fortschrittsmarker erhöht die Auffälligkeit, beweist den Inhalt aber
   nicht. Unbekannte Handkarten und verdeckte ICE-Werte bleiben unbekannt.
4. **Fortschritt und Frist getrennt schätzen.** Öffentliche Punkte, Mittel,
   installierte Karten und beobachtete Folgen zählen. Ein schneller
   Abschluss kann plausibel sein, auch wenn bisher kein Punkt gefallen
   ist. Nur sichtbare Voraussetzungen dürfen als erfüllt gelten.
5. **Nach jeder relevanten Änderung neu einschätzen.** Ein passender
   Eisbrecher, ein erfolgreicher Durchbruch oder ein anderer Angriffsweg
   kann die frühere Risikoeinschätzung sofort entkräften. Der Publicity-Plan
   kann trotzdem weiter bestehen. Verbrauchte Karten, verlorene Quellen
   und überholte Beobachtungen dürfen keine aktuelle Verfügbarkeit vortäuschen.

## Zwei erste Versuche

### Korp beobachtet den Runner

**Entscheidung vor dem ersten Treffer.** In der [Fixer-Partie](../deck-library/first-blood-phasendirektiven.md#was-die-fixer-partie-gezeigt-hat)
folgten auf sechs Aufbauzüge drei Faked Hits im siebten und vier im achten
Runner-Zug. Der Runner gewann ohne Run. Vor dem ersten Angriff nahm er
über N.E.T.O. 16 Karten auf, darunter keinen Treffer. Dieser bekannte
Verlauf ist ein Entwicklungsbeispiel. Er begründet keine allgemeine
Acht-Züge-Frist.

- Vor dem ersten Treffer untersuchen, wann N.E.T.O., gezeigte Karten,
  Finanzierung und Zusatzaktionen erstmals auf einen Wettlauf hindeuten.
  Die [aufgenommenen Karten](../../../packages/engine/src/game/hidden-zone/topn-move-intents.ts)
  von den nur angesehenen oder zurückgemischten trennen. Den Weg vom
  öffentlichen Ereignis bis zur Korp-Eingabe nachweisen.
- Pro Fort und abgeschlossenem Runner-Zug höchstens eine vergleichbare
  Gelegenheit zählen. Erforderlich sind ein erkennbares Ziel, Zeit zum
  Reagieren und ein aus sichtbaren Umständen plausibler Run. Beginn eines
  Runs, Abbruch, Stopp, Zugriff, Diebstahl und spätere Wertung getrennt
  erfassen. Ein abgebrochener Run ist ein Angriffsversuch. Ohne Gelegenheit
  oder bei lückenhafter Historie bleibt die Aussage offen.
- **Erster Versuch, Wiederholung, Korrektur.** Vor dem ersten Angebot
  nur sichtbare Fähigkeiten und Hinweise ansetzen. Nach einer unbehelligten
  Wertung eine einzelne Beobachtung vermerken. Nach einer weiteren
  vergleichbaren Gelegenheit prüfen, ob eine geringere Angriffsneigung
  den nächsten Versuch besser vorhersagt. Auch wiederholter Verzicht
  beweist keine eisbrecherfreie Liste. Fehlendes Geld, ein lohnenderes
  Ziel oder die Sorge vor einem Köder können dasselbe Verhalten erklären.
  Einen später installierten passenden Eisbrecher oder eine Umgehung als
  Gegenprobe einspielen.
- **Messfragen.** Beginnt der Runner im nächsten vollständigen Zug einen
  Run auf genau dieses Fort? Erzielt er im Verlauf der nächsten zwei
  eigenen Züge Punkte Schlechte Publicity? Gewinnt er in diesem Zeitraum
  über diesen Weg?
  Diese Ergebnisse getrennt auswerten. Ein günstiges ICE, das den Run
  tatsächlich stoppen kann und bezahlbar ist, bildet die Referenz.
  Ein wirkungsloses oder unbezahlbares ICE bildet die Gegenprobe.
  Für die Angriffsvorhersage zählt nur der tatsächlich angebotene Schutz.
  Blieb ein Fort hinter zwei ICE unbehelligt, ist der Verlauf hinter
  einem einzigen ICE unbekannt. Diesen Vergleich kann später nur ein
  eigener Spielversuch beantworten.

### Runner beobachtet die Korp

**Entscheidung vor dem nächsten Run.** Der Runner sieht bei einem
Zugriff eine Schadensoperation. Später wird er markiert, während die
Korp zugleich eine verdeckte Karte entwickelt. Welche Gefahr ist jetzt
dringlich? Als Entwicklungsfälle dienen [Express Shutdown und Classic
Tag ’n’ Bag](../deck-library/projekt-first-blood.md#beispiel-korp--welche-lage-soll-entstehen).

- Gesehene Schadensquelle, öffentlich gewordene Tagquelle, Geld und
  tatsächliche Verwendung verbinden. Eine früher in HQ gesehene Karte
  verliert nach unbekannten Abgängen gegebenenfalls ihren sicheren Ort.
  Eine abgeworfene oder gespielte Kopie bleibt ein Hinweis auf den
  Siegweg. Sie belegt keine weitere Kopie in HQ.
- Eine schnelle Wertung als konkurrierenden Weg prüfen. Beobachtete
  kurze Folgen aus Installation, Fortschritt und Wertung sowie öffentlich
  eingesetzte Zusatzaktionen sind Hinweise. Ein entwickeltes, verdecktes
  Ziel kann auch ein Köder sein. Wiederholt ausgebliebenen Schaden nach
  einem Tag nur bei nachvollziehbarer Gelegenheit berücksichtigen.
- **Gegenproben.** Tag ohne Schadensquelle, Schaden ohne Tag, fehlendes
  Geld, andere Verwendung des Tags, kurze Wertung trotz Schadensplan,
  Mischdeck und bewusst verzögerte Wertung. Ein sichtbarer zwingender
  Schadensfall behält Vorrang vor jeder Häufigkeitsschätzung.
- **Messfragen.** Nutzt die Korp im nächsten eigenen Zug einen Tag für
  Schaden? Wertet sie bis zum Ende ihres nächsten eigenen Zuges eine
  Agenda? Beide Ereignisse können eintreten. Später kann die Runner-Planung
  prüfen, ob Tagabbau, Reserve oder der Angriff auf das Außenfort dadurch
  besser gewählt werden.

## Informationsgrenzen und Übergabe

Enemy erhält ausschließlich die für den jeweiligen Entscheidungszeitpunkt
zulässige Sicht. Dazu zählen die eigenen Beobachtungen, etwa ein für den
Runner sichtbarer HQ-Zugriff. Was nur der Runner gesehen hat, gelangt
dadurch nicht zur Korp. Die vollständige gegnerische Liste, Deckwahl,
Listenkennung, verborgene Karten, gegnerische Pläne, private Choices,
Seed und zukünftige Ereignisse sind als Eingaben ausgeschlossen.
Auch eine vermeintlich eindeutige Kombination gestattet keinen Abruf
einer passenden Gegnerliste. Erkenntnisse bleiben an Partie und Seite
gebunden. Keine Spielerprofile über Partien hinweg.

Für den privaten Versuch sind folgende Angaben je Entscheidung vorgesehen.

| Bestandteil | Inhalt |
| --- | --- |
| Bezug | Seite, Zeitpunkt, Zustand, gegebenenfalls Fort und Beobachtungszeitraum |
| Hypothesen | Mögliche Siegwege, Alternativen, stützende und widersprechende Ereignisse, Wissenslücken |
| Fortschritt | Sichtbar erfüllte Voraussetzungen, offene Voraussetzungen, frühestes plausibles Zeitfenster unter benannten Annahmen |
| Vorhersage | Konkret bezeichnetes Ereignis mit Frist, Vergleich zur bisherigen Schätzung und Unsicherheit. Zahlen erst nach Prüfung ihrer Verlässlichkeit. |
| Neubewertung | Was die Einschätzung verändert hat und wann sie nicht mehr gilt |

Ein Planer darf denselben Befund aus Stellung und Enemy nur einmal
berücksichtigen. Insbesondere die Chance eines **Versuchs** von der
Chance eines **erfolgreichen Zugriffs bei diesem Versuch** unterscheiden.
Keine pauschale Multiplikation getrennter Schätzungen. Ein ausbleibender
Run sagt wenig darüber aus, ob ein möglicher Durchbruch funktioniert
hätte. Offene Einschätzungen liefern keinen Abschlag auf den Schutzbedarf.

## Arbeitspakete und Entscheidungspunkte

| Paket | Ergebnis | Abnahme und Abhängigkeit |
| --- | --- | --- |
| EN-01 · Bestand und Sicht | Für beide Seiten je einen Zeitverlauf bis zu den relevanten Entscheidungen rekonstruieren. Vorhandene Felder, tatsächliche Nutzer, fehlende Beobachtungen und Zuständigkeit festhalten. | Einstieg ohne Verhaltensänderung. Dieselbe zulässige Sicht muss bei ausgetauschten Geheimnissen dieselben Befunde liefern. Für jede neue Frage einen vorhandenen Vergleichswert oder dessen Fehlen angeben. |
| EN-02 · Vergleichsfälle | Entwicklungsfälle, Gegenproben und unabhängige Schlussfälle für beide Seiten trennen. Ziele, Fristen, Mindestbelegung, Auswertungsverfahren und Abbruchregeln vorab festlegen. | Nach EN-01. Verwandte Listen, Kopien und Ausschnitte derselben Partie bleiben in einer Gruppe. Bei zu wenig unabhängigen Fällen die offene Frage benennen. |
| EN-03 · Signalkarten | Pro Siegweg erklären, welche sichtbaren Rollen, Kombinationen und Gegenbelege unterscheiden. Unbekannte Listen und mehrere gleichzeitige Wege zulassen. | Nach EN-02. Gegen einfache Häufigkeiten, häufige Mehrzweckkarten und Varianten ohne die auffälligste Karte prüfen. Keine Sonderregel für N.E.T.O. oder Scorched Earth. |
| EN-04 · Gelegenheiten und Tempo | Für beide Seiten Folgen aus Vorbereitung, möglicher Reaktion, tatsächlicher Reaktion und Fortschritt bilden. | Nach EN-02 parallel zu EN-03 möglich. Vergleichbare Wiederholung, fehlende Gelegenheit, verspätete Antwort und Strategiewechsel unterscheiden. |
| EN-05 · Vorhersage ohne Spieleingriff | Bisheriges Wissen, zusätzlich nur Karten, nur Verlauf und beides zusammen an denselben Zeitpunkten vergleichen. | Nach EN-03 und EN-04. Unabhängige Schlussprüfung je Seite und Frage. Nur bei belastbarem Zusatznutzen eine Übergabe vorschlagen. |
| EN-06 · Nutzen für die Planung | Getrennte Entscheidungsvorlagen für Meister und Runner-Planung. Je Fall zeigen, welche realen Alternativen vorlagen, welche Information fehlte und welche Fehlentscheidung droht. | Nach EN-05. Freie Vergleichspartien mit veränderter Wahl brauchen einen eigenen Auftrag beim zuständigen Planer. Keine automatische Aktivierung. |

### Wie der Nachweis gelingen kann

- Für jede Vorhersage den Verlauf unmittelbar **vor** der Entscheidung
  abschneiden. Erst danach die tatsächliche Folge für die Auswertung
  öffnen. Vollständige Protokolle dienen ausschließlich der getrennten
  technischen Kontrolle. Wenn ein Zeitfenster wegen Partieende oder
  fehlender Daten entfällt, den Grund gesondert ausweisen.
- Als Referenz eine einfache Häufigkeit aus vergleichbaren Gelegenheiten
  und, soweit sie dieselbe Frage beantwortet, die heutige Schätzung
  verwenden. Bei Wahrscheinlichkeiten den
  mittleren quadratischen Vorhersagefehler (Brier-Score), die beobachtete
  Häufigkeit je Vorhersagebereich und die Zahl offener Fälle berichten.
  Unsicherheit nach Partien und Deckfamilien ausweisen. Seltene Abschlüsse
  und Fehlalarme gesondert zeigen. Die [Stellungsprognose von Meister](projekt-meister.md#phase-e--lernen)
  liefert Erfahrungen zur Datentrennung. Ihre Frage nach dem Spielausgang
  bleibt separat.
- Auf bisher ungesehenen Familien und eigenen Listen prüfen. Pro Seite
  vorab festlegen, welcher Fehler besonders teuer ist, etwa eine
  verlorene spielentscheidende Agenda oder ein unnötig ausgelassener
  Gewinnrun. Bei unklarer Verbesserung, zu vielen solchen Fehlern oder
  unzureichender Abdeckung keine Empfehlung für die Spielwahl.
- Im Versuch mit und ohne Beobachter dieselben Befehle, Zufallsziehungen,
  Replays und StateHashes verlangen. Bei gleicher Sicht verdeckte
  gegnerische Karten, Hand und Stapel tauschen und die Enemy-Ausgabe vergleichen. Nach Wiederaufnahme und bei
  doppelten Ereignissen die gleiche Aussage erwarten. Aufwand je
  Entscheidung und Speicherbedarf erfassen. Keine zusätzlichen Daten
  in normalen Protokollen, Spieleransichten oder öffentlichen Replays.
- Eine bessere Prognose belegt noch keine bessere Spielweise. Bei einer
  späteren Erprobung frühere Wertungen, gestohlene Punkte, vermeidbare
  Schadensfälle und verpasste eigene Chancen zusätzlich zum Sieg messen.
  Für die Korp Oldboy und Maestro jeweils mit sich selbst vergleichen.
  Ein vermuteter günstiger Verlauf darf keine Pflicht oder Regelprüfung
  außer Kraft setzen.

## Empfohlener Einstieg

Zunächst **EN-01 für beide Seiten**. Für die Korp die Fixer-Partie vor
dem ersten Treffer und eine knapp geschützte Agenda mit echter
Angriffsgelegenheit getrennt untersuchen. Für den Runner einen sichtbaren
Schadenshinweis und eine konkurrierende kurze Wertung verfolgen. Je Fall
festhalten, was bereits bekannt war, wann ein zusätzlicher Hinweis erstmals
verfügbar gewesen wäre und welche Entscheidung er hätte beeinflussen
können. Fehlende reale Fälle als Lücke ausweisen. Danach über EN-02 und
den Umfang der unabhängigen Vergleiche entscheiden.
