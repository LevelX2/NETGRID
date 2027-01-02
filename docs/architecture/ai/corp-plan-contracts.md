# Corp-Planowner: Aufgaben und Grenzen

Status: **aktuelle fachliche Verträge mit ausdrücklich offenen Fähigkeiten**  
Stand: 2026-12-07

Die [Ownerkarte](README.md#planowner-und-implementierungen) verbindet jede
registrierte Modul-ID mit ihrer Implementierung. Diese Seite definiert die
fachlichen Eingaben, Ziele, Bedarfe und Grenzen; der
[gemeinsame Planvertrag](planning-architecture.md) definiert Lifecycle und
Ausführungsbindung. Listen möglicher Phasen erläutern die Fachaufgabe, sie
sind weder zusätzliche TypeScript-Methoden noch eine Vollabnahme jeder Route.

**Ist und offene Reichweite:** `corp.opening_and_board_foundation` ist eine nicht registrierte
Modulidee. Die übrigen unten als produktiv gekennzeichneten Owner existieren;
ihre Route muss im aktuellen Zustand durch LegalActions und Quotes belegbar
sein. Registrierung allein zertifiziert keine vollständige Spielstärke.
Offene Domainfähigkeiten und ihre Abnahmegrenzen stehen in der
[Capability-Review](hidden-node-capability-review.md) und im
[aktuellen Arbeitsboard](../../activities/README.md).

## 1. `corp.opening_and_board_foundation`

**Klasse:** `bounded_sequence`
**Rolle:** Opening-/Setup-Vordergrund
**Status:** offene Modulidee; nicht als eigener Owner registriert.

Verantwortung:

- erste Zentralserver-Schutzbedarfe als typisierte Needs an
  `corp.defend_servers`;
- deckstrategisch erforderliches Remote oder Economy-Fundament;
- Rezreserve als Funding-Support für den exakten Defense-Need;
- Übergabe in Score-, Economy-, Punish- oder Glacier-Kampagne.

Der Plan darf nicht pauschal jedes Central mit einem ICE versehen. Er folgt
Deckstrategie, Hand, Agendaexposition und erwarteter früher Run-Gefahr.

## Aufgabenwahl der Corporation

Der Simulator prüft in `corpStrategyExperiment` mit `scope: "tasks"` die
Wahl zwischen Aufgaben. Im regulären Spiel gibt es keinen Modellaufruf.
Die bisherige Linie bleibt der Vertreter ihrer Aufgabe. Für die übrigen
Aufgaben nimmt der Zugplaner die jeweils erste zulässige Linie aus der
geordneten Suchfront, danach aus den geordneten zusätzlichen Anfängen.
Erst dann sortiert er die anonymen Angebote für die Bewertung. Ein
Bewertungswechsel wählt eine ganze Linie mit ausführender Planinstanz,
Step, Ziel, Kosten und aktueller LegalAction. Der Bewerter kann keine
andere Ausführung derselben Aufgabe einsetzen. Gleiche Werte erhalten
die bisherige Wahl.

Der Vergleich verlangt gleichen Vorrang in P4 bis P6, gleiche geforderte,
erfüllte und zurückgestellte Verpflichtungen und keine Verletzung.
Gebundene Ausführung, Wertungsbudgets und die Prioritäten P1 bis P3
bleiben geschützt. Im privaten Nachweis bezeichnet `same_task` die
zusätzlichen Ausführungen. Die Rohbindung bleibt außerhalb der
Modelleingabe.

### Freie Aufgaben im laufenden Spiel

Im Simulator erweitert `corpStrategyExperiment` mit `scope: "midgame"`
die Aufgabenwahl nach der Eröffnung. Der [bestehende Vergleich](../../../packages/ai/src/plans/corp-strategy-choice.ts)
öffnet nur dann, wenn die bisherige Aufgabe selbst Verteidigung,
Wertung oder Wirtschaft ist. Der Auftrag des Stammplans entscheidet.
Eine Geldaktion für eine konkrete Wertung bleibt ein Wertungsauftrag.
Die vorbereitende Errichtung eines Forts hat einen eigenen Owner und
wird nicht als Wertung umgedeutet.

Die drei Aufgaben dürfen im Versuch innerhalb P4 bis P6 auch über
Klassen hinweg konkurrieren. Die Regeln für Verpflichtungen, laufende
Pläne, gebundene Wertung und P1 bis P3 gelten weiter. Ein anderer
Auftrag mit identischem erstem Befehl wie die Referenz ist kein
Gegenversuch. Pro Aufgabe bleibt die führende zulässige Ausführung
beim Zugplaner. Nach der Wahl gilt dieselbe Bindung an Plan, Step,
Angebot, Ziel und Befehl wie bisher. Die Suche kann sich im nächsten
freien Fenster erneut entscheiden. Der Bewerter wird weder in einem
Run noch beim Bezahlen oder in einer Choice aufgerufen.

Der [Ausblick nach dem letzten Klick](../../../packages/ai/src/plans/corp-midgame-window.ts)
verwendet für Agendaeinbauten die eigene Projektion der Engine. Bei
anderen Aktionen mit bekannter Agenda in HQ oder im Fort gilt die
Aktionsprojektion. Fehlende Pflichtprojektionen brechen den Vergleich
ab. Ohne auswertbaren Übergang, bei offenen Klicks oder ohne aktuelle
Agenda kennzeichnet ein Grund die Grenze der Bewertung. Bei bekanntem
Ausblick gilt die gemeinsame Schutzrechnung. Eine unbekannte
Zugriffslage erhält keine Zusicherung über den Schutz.

Bei konkurrierendem Schutz bindet `planCorpProtection` die Wertungsroute
und die tatsächlich angebotenen anderen Schutzschritte gemeinsam vor
der Festlegung der verteidigenden Instanz. `tasks` hält die konkreten
Bindungen. `offers` enthält nur den Aktionstyp, aktuelle Klick- und
Kreditkosten sowie die gegebenenfalls vorliegende Installations-,
Rez- und Reserveprojektion. Fehlende Projektionen bleiben unbekannt.
Der Vergleich berücksichtigt nur verschiedene Befehle. Eine
Unterstützung ohne aktuell ausführbare Gegenaktion bleibt beim
bestehenden Vorrang. Die feste Wertungspräferenz bei P4 gegen P5 oder
P6 gilt ausschließlich im regulären Schutzvergleich. Wiederholter
Zugriff, HQ-Gefährdung und die bewiesene Eröffnungsfrist gehen vor.
Eine vorab durchgerechnete Platzierung zählt erst mit eigener
zugelassener Linie als freies Angebot des Zugplaners. Die
[Versuchsergebnisse](learned-evaluation.md#aufgabenwahl-auf-neuen-deckfamilien)
weisen diese Stufen getrennt aus.

Für eine isolierte Gegenprobe markiert der Simulator mit
`mode: "protection"`, `scope: "tasks"` und `actionIndex` genau eine
Entscheidung vor der Bindung. Nur der reguläre Vergleich P4 gegen P5
oder P6 ohne akute oder abschließende Gefahr an den Zentralen kann
`evaluateProtection` aufrufen. Der Aufruf liefert zwei endliche Werte
für Wertung und allgemeine Verteidigung. Bei Gleichstand bleibt die
Wertung vorn. Die Verteidigung bestimmt den konkreten Schritt.
Die frühe Prüfung und die spätere Planbildung müssen dieselben
Angebote, Projekt- und Bedarfsbindungen verwenden. Sie teilen sich ein
einmalig berechnetes Ergebnis.

Eine aktive Bindung im aktuellen Zug sperrt den Versuch. Bei Zugwechsel
darf die abgelaufene Bindung mit zugehöriger Ausführungsberechtigung
die neue Wahl freigeben. Maßgeblich ist derselbe Zugschlüssel wie bei
der regulären Planfortsetzung. Der Simulator verlangt anschließend
die gewählte Aktion in der tatsächlich ausgeführten Verteidigungslinie.
Ein unerreichbares Angebot oder eine andere ausführende Instanz beendet
die Probe mit einer Diagnose. Die Probe ändert weder die Prioritäten im
normalen Spiel noch die gespeicherten Trainingspaare.

### Kartenfähigkeiten in der Aufgabenwahl

Vor der Partie erstellt die [Deckvorbereitung](../../../packages/ai/src/simulation/corp-deck-preparation.ts)
aus dem Inventar [mögliche Kombinationen](../../../packages/ai/src/simulation/corp-deck-combinations.ts).
Dazu gehören passende Agendarabatte, zusätzliche Klicks, Markerquellen,
Ratenverträge für ICE, Effekte bei der Wertung mit passenden Partnern
und ein vorgeschaltetes ICE, das das Brechen des nächsten ICE verbietet.
Ein Partner derselben Definition braucht eine zweite Kopie. Für die Kombination
genügen Fähigkeiten und Kartenliste. Ein Standarddeck kann zusätzlich
eine geprüfte Präferenz besitzen. In Panzer Division ist das die Übertragung
vorbereiteter Marker. Eine Kopie unter eigener Kennung behält alle automatisch
ermittelten Kombinationen. Die Präferenz ist an Quelle und Listenfingerabdruck
gebunden.

[Die Prüfung im Zug](../../../packages/ai/src/plans/corp-ability-evidence.ts)
erfolgt im bestehenden Vergleich freier Aufgaben im Simulator. Die
Kartenbindungen bleiben vor der Übergabe an den Bewerter auf der
Planerseite. Sie unterscheiden drei Stufen.

- `held` bezeichnet einen vorhandenen Partner in HQ. Aus dieser Information
  allein folgen weder eine Aktion noch zusätzliche Mittel.
- `prepared` beschreibt passende Voraussetzungen am beabsichtigten Fort
  oder auf dem Brett. Für ein zusätzliches Aktionsangebot werden die
  aktuellen Kosten mit dem prognostizierten Rest nach Reserve verglichen.
  Ein möglicher späterer Effekt bleibt bis zur erneuten Prüfung offen.
- `live` bindet eine aktuelle Fähigkeit an den gewählten Befehl oder einen
  aktuell wirksamen Rabatt an eine installierte Agenda. Bei einer
  Ratenoperation muss das konkrete ungerezzte ICE im Angebot stehen.
  Die Planmodule und die Engine behalten die vollständige Ausführung.

Eine Fähigkeit kann auch allein wichtig sein. Der Bewerter sieht etwa
die konkurrierende Verwendung von Fortschrittsmarkern, den Auszahlungszeitpunkt,
eine bei Installation oder Rezzen verlorene Einnahme und bedingte Stopps.
Die Funktion `explainCorpStrategy` weist den zusätzlichen deterministischen
Beitrag als `components.abilities` aus. Sie begrenzt den Partnerbeitrag
einmal pro Angebot und berücksichtigt Finanzierung und erkennbare Gefahr.
Bei Archiven enthält `root` die abgelegten Karten. Als dort installierte
Partner gelten ausschließlich Karten in `archivesInstalledRoot`.
Die Merkmale verändern keine Kosten, Aktionen, Zugprognosen oder Verpflichtungen.
Das trainierte Modell verarbeitet dieselben Beobachtungen, ohne die vom
Regelverfahren gewählten Gewichte zu übernehmen. Die normale Partie
benutzt weiterhin den regulären Zugplaner.

### Frühes Wertungsfort und freie Geldklicks

Maestro H kann zum Schutz einer einzelnen Agenda den Einbau von ICE vor HQ
mit einem neuen Fort und der anschließenden Auslagerung vergleichen. Für
den Wechsel müssen die gebundene Agenda, der finanzierbare Schutz und
das Risiko des gesamten nächsten Runnerfensters geprüft sein. Erst der
geprüfte Transfer kann die bisherige HQ-Schutzpflicht erfüllen. Kommen für denselben
Suchplatz mehrere gleichrangige Einnahmen infrage, prüft die Suche vor
der Begrenzung zuerst die höhere belegte Nettoeinnahme. Nach jedem Schritt
braucht die Fortsetzung wieder ein gültiges Angebot für die aktuelle Lage.

Auch nach der Eröffnung kann Maestro H ein neues Fort für eine konkrete
Agenda planen. Muss ein freies Fort erst verstärkt werden, kann die
Verteidigung für dieselbe Agenda beide Standorte anbieten. Dafür prüft
sie den neuen Standort in einer eigenen Variante mit unveränderter Hand
und denselben Kosten und Fristen. Die Zugplanung bindet das installierte
ICE an das tatsächlich entstandene Fort. Eine Einnahme darf zwischen
Einbau und Agenda liegen. Alle Alternativen teilen sich das
[Suchbudget des Vergleichs](#freie-pläne-gemeinsam-bewerten).

Bei akuter Verlustgefahr an einer Zentrale sperrt P2 die freie Auswahl.
Die private Prüfung `protectedFortReview` zeigt erreichbare Fortstellungen.
H misst mit `protectedFortPrices` die Preise der bereits erreichten
Zugenden in der begrenzten Suche. `currentRdBreach` zählt Kombinationen
für einen erfolgreichen F&E-Run auf den jetzigen Bestand. Für die
Wahl zählt der Restbestand am **prognostizierten Zugende**.

H darf nur eine alleinige generische P2-Pflicht für F&E gegen den
P4-Einbau desselben ICE für das einzige Wertungsprojekt abwägen. Benannte
Pflichten, konkurrierende dringende Aufgaben und feste Fortsetzungen
bleiben bindend. Der Schutz von F&E muss die unmittelbare Niederlage
abwenden, ohne denselben Wertungstermin zu halten. Das Fort muss einen
geschützten Sieg im nächsten eigenen Zug auch nach den gemeinsamen
Rez-Kosten ohne neue Einnahme ermöglichen.

Die [Zugriffsrechnung](../../../packages/ai/src/corp/defense/agenda-access-budget.ts)
prüft alle erreichten Vorbereitungsbudgets. Nur ein einzelner direkter
F&E-Zugriff mit mehreren Karten kommt infrage. Reicht eine Karte allein,
sind weitere Angriffe auf Punkte möglich oder fehlt der Nachweis, entfällt
die Ausnahme. H gewichtet den Verlustabzug vor der Wahl des besten
Zugendes mit dem Anteil ausreichender Kartenauswahlen. Die
[Rangfolge](../../../packages/ai/src/simulation/corp-plan-ranking.ts)
verlangt einen strikt besseren Gesamtwert, höchstens gleiche mittlere
Punktexposition und mehr Zeitgewinn als Risikoabzug.

`block: priority` und ein leerer freier Wertevektor bleiben erhalten.
Nur bei belegtem Wechsel enthält `competition` den eingeschränkten
Vergleich mit `rdRace`. Beim folgenden Klick kann H eine P2-Suche
nach unbekanntem ICE zurückstellen, wenn die aktive Planung genau
dieselbe Agenda im eben geschützten Fort vorsieht und Einbau plus
Entwicklung die Siegfrist erneut belegen. `protectedFortPrices.followUp`
dokumentiert die neue Prüfung. Die unbekannte Ziehaktion erhält keinen
Vergleichspreis. [Kontrollstellungen und Grenzen](projekt-meister.md#verhältnismäßigkeit-des-fe-schutzes)
stehen im Meister-Dokument.

Bei gewöhnlichem HQ-Druck kann die nachgewiesene sichere Auslagerung der
einzigen Agenda die Schutzpflicht erfüllen.

Sind genau zwei solche Auslagerungen besser als der HQ-Schutz und liegen
sie gleichauf, kann bei identischem ICE der niedrigere Einbaupreis
entscheiden. Dafür müssen die gemessenen Zugenden in Schutz, Zugriffsrisiko
und Wertungsfrist übereinstimmen und der Preisunterschied muss vollständig
als freie Liquidität verbleiben. Der Beleg `fort_install_cost` erhält beide
ursprünglichen Spitzenwerte. Die Risikoprüfung gegenüber der bisherigen
Wahl gilt weiterhin.

Sofort verfügbare allgemeine Einnahmen zählen im betroffenen Finanzierungsweg
einmal mit ihrem Nettozuwachs. Der technische Rang eines allgemeinen
Upgrade-Einbaus liefert keinen zusätzlichen Ertrag. Fehlt im Vergleich
ein belegter Aktivierungseffekt, bleibt dessen Wert offen. Der private
Entscheidungsbeleg `privateMaestroReceipt` ordnet die Wahl im ausführlichen
Diagnosemodus der tatsächlich ausgeführten Aktion zu.

Entsteht durch eine Aktivierung eine konkrete Anlagemöglichkeit für genau
den bereits als frei eingeplanten Geldklick, vergleichen Oldboy und Maestro
beide Verwendungen nochmals. Bereits zugesagte Zahlungen bleiben gebunden.
Das freiwillige Liquiditätsziel der Klasse P6 hängt unter anderem von den
aktuellen Kosten weiterer ICE-Schichten ab. Der Planer bindet diese Quote
und den Einbau von zentralem ICE daher nicht in derselben Zugfolge. Nach
dem Einbau ermittelt er den Bedarf aus den neuen legalen Aktionen.

### Stellungsvergleich nach dem ersten Schritt

Für die Zahl installierter Agenden, ihre Fortschrittsmarker und beide
Wertungsfristen gilt derselbe [Blick auf installierte Karten](../../../packages/ai/src/runtime/visible-server-cards.ts)
wie für die Diagnose und das aufgezeichnete Merkmal `installedAgendas`.
Eine abgeworfene Agenda kann dem Runner weiter Punkte im Archiv liefern.
Sie verschafft der Corp keine Wertungsfrist. Der Einbau einer anderen
Kopie kann daher das erste Wertungsfenster eröffnen. Frühere Versuchsstände
mit der gesamten Ablage in der Projektzahl sind für diesen Vergleich
getrennt zu halten.

Der private Simulator kann den Vergleich mit `mode: "evaluate"`,
`scope: "portfolio"` und `positionPlanning: true` erweitern.
Angebotsbildung, geschützte Prioritäten, laufende Aufträge und
Befehlsbindung bleiben gleich. Die Vorschau beginnt erst bei mindestens
zwei unterscheidbaren, frei wählbaren Einstiegen. Der normale
Spielbetrieb und die Runner-Planung verwenden diesen Versuch nicht.

1. Die [Engine](../../../packages/engine/src/game/view/corp-turn-forecast.ts)
   bindet die Vorschau an die aktuelle Version. Sie berechnet auch das
   sofortige Zugende aus derselben Stellung. Eine vorab befüllte
   Risikoprojektion am Ausführungsbefehl ist dafür nicht erforderlich.
   Fehlt ein legaler Abschluss, bleibt sein Risiko offen.
2. Die [Suche](../../../packages/ai/src/plans/corp-position-search.ts)
   prüft die Einstiege reihum. Jeder neue Zweig erhält die aktuell
   legalen Fortsetzungen aus der Engine nach der vorherigen Aktion.
   Der normale Versuch prüft höchstens 24 Schritte je Vergleich und
   vier Schritte pro Weg. Für die [unabhängige Wahl](#freie-pläne-gemeinsam-bewerten)
   wächst das gemeinsame Budget mit der Zahl der Anfänge. Berechnungen des Zugendes und
   der Runner-Zugriffe zählen separat. Die Grenzen gelten für die
   Vorschau zusätzlich zur bestehenden Angebotssuche.
3. Pro Stellung kommen höchstens drei Fortsetzungen verschiedener
   Priorität weiter. Die Reihenfolge ist Wertung, vorbereitete neu
   bezahlbare Operation, Entwicklung einer Agenda, bereits angebotene
   oder durch einen Finanzierungsauftrag belegte Aktion und Geldklick.
   Bei gleicher Priorität führt die erste passende Engine-Option.
   Diese Auswahl kann eine bessere Fortsetzung übersehen.
4. Eine Ziehaktion, neue Karteninformation oder offene Auflösung
   begrenzt die Aussage. Das Ergebnis unterscheidet fehlende Projektion,
   ungeklärtes Zugende, vollständigen Weg und Suchgrenze. Ein messbares
   Zugende hat bei der Wahl der Fortsetzung Vorrang vor offenen Wegen.
   Jeder zusätzlich bezahlbare Schritt bleibt als Kostennachweis
   erhalten, auch wenn ein anderer Weg im Vergleich gewinnt.
5. Die Bewertung erhält aggregierte Vorher- und Nachherwerte,
   Aktionsarten, Kosten und Restmittel. Der Engine-Zustand, vorläufige
   Befehle und zukünftige Kennungen bleiben außerhalb der Bewertung.
   Nur der erste aktuelle Schritt ist gebunden. Im nächsten echten
   Entscheidungsfenster prüft der Planer die Aufträge neu.
   Eine Abweichung von der Vorschau ist daher möglich.

### Folgeauftrag nach der tatsächlichen Wahl

Im Simulator ergänzt `continuation: "observe"` oder `"bind"` die
Stellungsvorschau für die gesamte Partie. Die Option setzt einen freien
Vergleich mit `positionPlanning: true`, `mode: "evaluate"` und
`scope: "portfolio"` voraus. `purposeCredits: true` kann unabhängig
davon die Creditbewertung im selben Stellungsvergleich verändern.
Einzelne vorgegebene Aktionsindizes sind mit diesen Versuchen unvereinbar.

Der [Folgeauftrag](../../../packages/ai/src/plans/corp-position-plan.ts)
gehört zur Metaentscheidung der Corp. Die Engine liefert für jede
projizierte Folgeaktion eine Prüffunktion. Sie erkennt an einer aktuell
gebundenen LegalAction, ob Version, Aktionskennung, Seite, Zeitpunkt,
Karte, Ziel, Platzierung und Zahlungsbedarf passen. Die künftige
Aktionskennung wird nicht übertragen. Der Spielzustand und die Prüffunktion
bleiben außerhalb der Bewertungsdaten. Quelle und Ziel erscheinen erst im
privaten Nachweis der Planprüfung.

- Die Metaebene merkt sich eine Folge nur nach einem vollständigen
  Vergleich mit einer mehrschrittigen, bis zum Runner-Fenster bewertbaren
  Auswahl. Sie berechnet Mindestguthaben und Klickbedarf vom Ende her
  einschließlich des gemeinsamen Rez-Bedarfs. Erst die bestätigte direkte
  Ausführung mit der erwarteten Bilanz eröffnet den Folgeauftrag.
- Im nächsten Fenster werden die echte Stellung, das verfügbare Budget
  und die aktuelle Angebotsliste geprüft. Eine gültige Fortsetzung kann
  in der gebundenen Variante bei höchstens drei Punkten Vorsprung einer
  anderen Alternative bestehen bleiben. Das entspricht dem bisherigen
  Gegenwert eines freien Klicks und ist eine Versuchseinstellung.
  Bei größerem Vorsprung oder unvollständigem Vergleich zählt der neue
  Entscheid. Eine legale, aber nicht angebotene Aktion kann die
  Metaebene nicht selbst an den Planmodulen vorbei ausführen.
- Der [Zugplaner](../../../packages/ai/src/plans/corp-turn-planner-shadow.ts)
  öffnet eine bisher fortgeführte, frei verfügbare Einnahme erneut,
  wenn der Folgeauftrag ein anderes zulässiges Angebot verlangt.
  Das gilt für eigenständigen Geldaufbau, gewöhnlichen Zufluss oder
  Restklicks ohne übergeordneten Auftrag und ohne harte Bindung.
  Die vollständige Auswahl muss die bisherige Einnahme als Referenz
  und den angeforderten Schritt als Alternative enthalten. Eine
  vorrangige Aufgabe oder geschützte Wertung bleibt geschützt.
- Nach jedem Schritt bestätigt der Simulator den aktuellen Befehl und
  die tatsächlichen Restmittel. Bei passender Fortsetzung bleibt die
  ursprüngliche Folge erhalten. Bei Abweichung kann der neue Vergleich
  einen eigenen Auftrag begründen. Ein Auftrag überquert weder eine
  Runner-Aktion noch den Zugwechsel. `positionReviews` protokolliert
  Grund und tatsächliche Übereinstimmung getrennt. Auch ein geschützter
  Plan kann unabhängig zum selben Befehl führen.

### Angeforderte Installation erneut prüfen

Mit `followUpOffers: true` und `continuation: "bind"` merkt sich die
Vorschau zu jedem Installationsschritt das zuständige Modul. Bei einem
Wirtschaftsauftrag kann der nächste Schritt beispielsweise zur Wertung
gehören. Die Zuordnung stammt aus dem konkreten Angebot oder dem
gebundenen Finanzierungsziel. Sie bleibt im privaten Folgeauftrag.
Eine weitere ICE-Installation vor `new_remote` würde nach der ersten
Gründung ein zweites Fort eröffnen. Die Vorschau verfolgt dieses zweite
Bauvorhaben im selben Weg nicht weiter. Sie ersetzt das Ziel auch nicht
eigenmächtig durch das soeben gegründete Fort.

Die [Prüfung der Installation](../../../packages/ai/src/plans/corp-installation-review.ts)
beginnt erst bei passender Version, legaler Aktion, passenden Restmitteln
und bestätigter Folge. Die aktuellen Signale für Wertung, Wirtschaft,
Hand und Verteidigung führen. Die Wirtschaft kann den Ertrag der
angeforderten Kampagne gezielt erneut berechnen. Bei der Wertung
bleiben die konkrete Agenda und das Fort maßgeblich. Eine andere
Karte mit gleichen Bewertungsmerkmalen verdrängt den angeforderten
Befehl bei der Zusammenfassung der Angebote nicht mehr.

Die [Verteidigung](../../../packages/ai/src/corp/defense/ice-layer-review.ts)
kann genau eine angeforderte weitere ICE-Schicht auf einem bestehenden
Fort zur Prüfung stellen. Sie braucht ein passendes Schutzprojekt am
Außenfort oder eine bekannte, frei verfügbare Zuteilung für HQ oder F&E.
Bei akuter Sieggefahr bleibt die reguläre Priorisierung maßgeblich.
Installation und Rez müssen zusammen aus allgemeinen Credits finanzierbar
sein und den nächsten Finanzierungsbedarf der Wertung wahren. Auch
dieser Vorschlag durchläuft den Planer mit eigener Bindung. Er belegt
weder ein erzwungenes Rez noch einen sicheren Stopp des Runners.

`positionReviews[].installation` trennt das zuständige Modul, die
tatsächliche Aktion, die Stufe und den Grund. Die Stufen unterscheiden
Bedarf, Planweg, Suche, Angebotsvergleich, vorhandenes Angebot und
geschützte Entscheidung. Ein vorhandenes Angebot kann im Vergleich
verlieren. `matched` prüft davon unabhängig die tatsächliche Ausführung
mit den erwarteten Restmitteln. Diese Daten bleiben lokal und gelangen
nicht in den Merkmalsvektor. Die [Regel für gleiche Werte](corp-plan-decisions.md#gleiche-stellungswerte-im-versuch)
ist separat zuschaltbar.

### Aktivierte Einnahmen im Zugvergleich

Die Versuchsoption `incomeActions: true` verlangt im Simulator die
gebundene Planung mit `purposeCredits`, `followUpOffers` und
`resolveTies`. Der reguläre Betrieb aktiviert diese Erweiterung nicht.
Die [Engine-Vorschau](../../../packages/engine/src/game/view/corp-turn-forecast.ts)
führt jede Variante aus der aktuellen LegalAction in einem eigenen
Zweig aus. Die [Suche](../../../packages/ai/src/plans/corp-position-search.ts)
teilt das [Suchbudget](#freie-pläne-gemeinsam-bewerten) auf alle Angebote
auf und verfolgt höchstens vier Schritte je Weg. Ein Rez ohne Klickkosten
verbraucht dabei einen Schritt.

- Zugelassen sind im Corp-Hauptfenster aktuelle Fähigkeiten einer
  bekannten, gerezzten eigenen Karte in der Serverwurzel mit genau
  einem positiven Aktionskostenposten. Die Effekte können Credits an
  den Controller auszahlen, gehostete Credits entnehmen oder ein
  bestimmtes gerezztes ICE für Credits abgeben. Bei Entnahme darf
  das automatische Entfernen der leeren Quelle folgen. Die Engine
  prüft auch den letzten Restbetrag. Offene Choices, Zufall und neue
  verdeckte Information bleiben Wissensgrenzen.
- Ein angebotenes Wirtschaftsprojekt mit endlichem Guthaben,
  wiederholter Aktionsauszahlung oder Verkaufsvorbereitung kann nach
  der Installation das Rez derselben Quelle untersuchen. Für eine
  andere Auszahlung braucht die Suche einen eigenen angebotenen
  Einstieg. Die Suche zieht eine unmittelbar folgende Auszahlung
  derselben Quelle nach der Vorbereitung innerhalb ihres eigenen
  Suchanteils vor, wenn keine priorisierte Fortsetzung vor ihr liegt.
  Bei einer reinen Verkaufsvorbereitung wird die zusätzliche Rez-Variante
  erst mit gedecktem Zweck untersucht. Die Auswahl der Folgeaktion
  bleibt an Fähigkeit, Quelle, Fassung, Betrag, Kosten und gegebenenfalls
  das genaue ICE gebunden.
  Vor der echten Ausführung sind Planangebot und Freigabe des
  zuständigen Moduls erneut erforderlich.
- Für einen Verkauf nach der Vorbereitung prüft die
  [Verteidigung](../../../packages/ai/src/corp/defense/corp-ice-liquidation.ts)
  jede konkrete Schicht anhand der von der Engine berechneten Stellung nach dem Verkauf.
  Das letzte ICE, unbestätigter Restschutz und fehlende Finanzierung
  schließen diese Fortsetzung aus. Es muss einen rechtzeitig gedeckten
  Bedarf aus Wertung, Verteidigung oder vorbereiteter Operation geben.
  Ein Umweg macht die Prognose für diesen Verkauf ungültig.
  Ein gewöhnlicher Geldklick bleibt eine Alternative. Bei freiem Platz
  kann ein zweites geschütztes Ziel in die Suche kommen.
- `outlook.receipts` zählt besuchte Auszahlungs- und Verkaufsschritte,
  geschützte Verkaufsziele und die Deckung eines Bedarfs. Die
  `steps` beschreiben die beste berechnete Folge je Einstieg.
  Erst das private Ausführungsprotokoll zeigt tatsächlich gespielte
  Schritte. Die Bewertungsdaten enthalten keine Instanz- oder Aktions-IDs.

Die zusätzliche Variante `earlyDefense: true` setzt diese Vorschau voraus.
Für die ersten drei Corp-Züge prüft die
[Verteidigung](../../../packages/ai/src/corp/defense/ice-layer-review.ts)
bei bekanntem Zentralschutzbedarf je einen zusätzlichen finanzierbaren
Stopp vor HQ und F&E. Anlass sind erwarteter Agendaverlust, Mehrfachzugriff
oder ein jüngerer erfolgreicher Zugriff. Unter geeigneten Kandidaten
bevorzugt sie die geringeren Installations- und Rez-Kosten. Der Planer
prüft die konkrete Investition samt Wertungsetat erneut. In Zug 0 ist
der zusätzliche Vergleich an ein Verteidigungsangebot zur Installation
vor einer Zentrale gebunden. Harte Verpflichtungen, akute Gefahren,
geschützte Wertungen und die Engine-Auswahl bei nahezu gleichen
ICE-Installationen behalten ihren Vorrang.

### Folgeangebote vor der Wahl prüfen

Der Simulator schaltet `planReview` nur mit `earlyDefense` und der
gebundenen Folgeprüfung frei. Erst nach einem von der Engine als bekannt
bestätigten Präfix erstellt `simulation/corp-projected-plan-check.ts`
für eine Installation, Entwicklung oder Operation den Corp-Input neu. Die
Simulation prüft Version, Geld, Klicks und Seitenwissen. Die Projektion
muss den Befehl einschließlich Quelle, Ziel und Kosten genau einmal
wiederfinden. Die Zustandskopie bleibt im Simulator.

`corpContext` berechnet die Bedarfe der Planmodule aus dieser Stellung
und dem bisherigen Portfoliostand. Die Vorschau wählt keinen Befehl und
schreibt keine neue Planbindung. Die gemeinsame Installationsprüfung
berücksichtigt etwa Schutzkosten, Handdruck und Kampagnenertrag. Für
ICE gelten weiterhin die Prüfung durch Defense, die freigegebenen
frühen Zentralen und die vom Modul zugelassenen alternativen
Wertungsforts. Bei einer Agendaentwicklung muss das Wertungsprojekt
genau diese Aktion tragen. Der interne Verweis des ursprünglichen
Wertungsprojekts bindet finanzierende und schützende Schritte an die
Agenda und bei der Installation an ihr Fort. Eine konkurrierende Agenda
braucht ein eigenes Angebot. Für den Ausbau eines Außenforts übernimmt
die Vorschau das offene Aktionsbudget des gemeinsamen Projekts. Jeder
gebundene Unterstützungsschritt verbraucht einen Platz. Ein Wechsel des
Forts eröffnet kein weiteres Budget. Bei Operationen muss das Modul die
konkrete Variante einschließlich Ziel in der neuen Stellung tragen.
Gleiche Quelle, Kosten und Fort reichen dafür nicht aus.

Ein abgelehnter Schritt verbraucht keinen der drei Folgeplätze. Die
Suche prüft weitere Kandidaten derselben Priorität. Es gelten das gemeinsame
[Suchbudget und die dort beschriebene Pfadtiefe](#freie-pläne-gemeinsam-bewerten). Die erneute
Ausführung bekannter Präfixe für die Prüfung kostet zusätzliche Zeit.
Die Diagnose zählt geprüfte und abgelehnte Zweige einschließlich
Mehrfachprüfungen. Der Bewertungsfunktion stehen weder Befehle noch
die internen Agenda- und Fortbindungen zur Verfügung. Am echten
Folgepunkt gelten erneut alle aktuellen Prioritäten und Bindungen.
Die Prognose kann insbesondere eine künftig neu gebildete
Planbindung oder einen Vorrang noch verfehlen.

### Mehrere Wege zum selben Ziel

Im Simulator erweitert `corpStrategyExperiment` mit `scope: "portfolio"`
den [Vergleich](../../../packages/ai/src/plans/corp-strategy-choice.ts)
im laufenden Spiel. Die fachlich zulässigen Anfänge stammen aus der
Zugsuche samt den zusätzlich bewahrten Anfängen je Kandidat. Die
bisherige Reihenfolge und der bisherige Sieger stehen intern für
Gleichstand und Kontrolllauf fest. Die [zehn Planmodule](corp-plan-decisions.md)
melden getrennt, wer den Schritt ausführen soll und welchem Ziel er dient.
Acht Ziele sind vergleichbar. Die Bestrafungskampagne bietet ihre freien
Einstiege an. Die konkrete Ausführung nach der Wahl und der Zugabschluss
bleiben gebunden. Auch die Bindung an einen laufenden Plan, P1 bis P3,
sofortiger Wertungsabschluss und bereits zugeteilter Wertungsetat bleiben
geschützt. Die Wahl verlangt gleiche Verpflichtungen und Rückstellungen.

- Für eine andere erste Handlung genügt kein neuer Planname. Ein
  identischer erster Befehl erzeugt in diesem Versuch kein zweites
  Trainingsbeispiel. Bei unterschiedlichen Befehlen prüft der Planer
  die anonymen Folgen einschließlich öffentlich belegtem Runner-Fenster,
  Kartenfähigkeiten, Anlagekosten, Ertrag und Zeithorizont. Er bündelt
  nur für den Bewerter ununterscheidbare Beschreibungen. So können auch
  zwei Verteidigungsvorschläge oder zwei Geldanlagen konkurrieren.
- Das gewählte Angebot bindet den ausführenden Plan, den Schritt, Karte,
  Ziel und aktuelle LegalAction. Das Fachmodul darf nach dieser Wahl
  kein anderes Fort oder einen anderen Geldgeber einsetzen. Ein geänderter
  Zustand verlangt erneut passende Aufträge und Kosten. Der Bewerter
  sieht keine IDs, Befehle, Ranglisten oder gegnerischen Geheimnisse.
- Welche Möglichkeiten die Fachmodule bereits bei der Ermittlung des
  Bedarfs verwerfen, liegt vor diesem Vergleich. Die Messung unterscheidet
  Instanzen, Bereitschaft, Routen, konkrete Schritte, Ausführer und Ziel.
  Eine fehlende eigene Route des Wertungsforts ist erwartbar. Es fordert
  die tatsächliche Ausführung bei anderen Modulen an.

#### Freie Pläne gemeinsam bewerten

Die beiden [Suchvarianten von Meister](turn-campaign-planner.md#suchvergleich-von-maestro)
sind ausdrücklich wählbare Simulatorversuche. Der Spielbetrieb und
`reference` behalten das bisherige H. Für `uniform` und `guided`
gelten dieselben Fachverträge. Ein Modul muss Ziel, Empfänger,
Kostenfolge und Ausführungsrecht im aktuellen Angebot belegen. Das gilt
auch für Grundgeld nach dem Bau eines leeren Forts. Eine freie Geldaktion
kann einen früheren Wertungstermin ermöglichen. Eine für ein konkretes ICE
bestimmte Zahlung lässt sich weder auf ein anderes ICE noch auf ein
anderes Fort umleiten. Gleicher Rang ersetzt keine neue Fachprüfung.

Mehrere legitime Bindungen zu einem Befehl bleiben in der Diagnose
unterscheidbar. Das beste vergleichbare Ende vertritt ihn bei der
[Wahl](../../../packages/ai/src/simulation/corp-plan-ranking.ts) einmal.
Die gewählte Bindung bestimmt den ausführenden Plan und seinen Schritt.
Die Verteilung der Suchbesuche verändert weder die Punkte noch den
Vorrang von Pflicht und gesichertem Abschluss. Eine vorgeschlagene
Fortsetzung ist weiterhin beim nächsten Klick neu zu prüfen.

Im Simulator aktiviert `corpOrderTrial: { mode: "plan_competition" }` mit
`corpStrategyCapture` die [gemeinsame Auswahl](../../../packages/ai/src/simulation/corp-plan-competition.ts).
Ohne `actionIndex` gilt sie ab der Eröffnung bei jeder neuen freien
Entscheidung. Mit Index prüft sie allein diesen Klick. Im Spiel verwendet
[Maestro](controller-contract.md#corporation-ki) diesen Vergleich mit den
festen Einstellungen der Variante H. OldBoy bleibt die Vorauswahl. Für den [zweiten Siegweg](#bedingter-sieg-durch-schaden-im-freien-vergleich) gilt eine eigene Nachweisgrenze.

1. Der [Zugplaner](../../../packages/ai/src/plans/corp-turn-planner-shadow.ts)
   prüft die Fortsetzung einer laufenden Bindung. Im unabhängigen Vergleich
   von Maestro H dient die reguläre Suche als Empfehlung. Der Planer
   prüft pro Befehl auch einen direkt ausführbaren ersten Schritt, wenn
   lediglich die Priorität eines anderen Plans ihn zum Folgeschritt machte.
   Konkrete Pflichten, verbindliche Fortsetzungen und terminale Gefahr bleiben
   geschützt. Die [direkte Ausführung](../../../packages/ai/src/plans/maestro-action-module.ts)
   ergänzt fehlende Empfehlungen nur in einer eigenen Vergleichsvariante.
   Ihr Vertrag umfasst eine aktuelle Aktion ohne Folgezusage. Für jeden
   weiteren Schritt gelten die Kosten und Nachweise der neuen Stellung.
   Oldboy und Vergleiche ohne unabhängige Aktionswahl behalten ihre
   bisherigen Vorrang- und Bindungsregeln.
2. Der [Portfoliovergleich](../../../packages/ai/src/plans/corp-strategy-choice.ts)
   behält Zweck, Ausführer und die konkrete Bindung je Anfang. Für Wertung,
   Fortbau, Verteidigung und Wirtschaft wertet er alle in der begrenzten Suche
   erreichten, vom jeweiligen Modul geprüften Zugenden mit
   [derselben Formel](../../../packages/ai/src/simulation/corp-linear-comparison.ts).
   Im freien Vergleich von Maestro vertritt das beste **zulässige** Ende
   die Bindung, wenn es die messbare Referenz strikt verbessert. Die
   [Auswahl](../../../packages/ai/src/simulation/corp-plan-competition.ts)
   hält die bisherige Wahl und die gemeinsam betrachteten Gefahren fest.
   Sie prüft einen solchen Wechsel bereits vor der Reduktion der Enden.
   Die [Rangfolge](../../../packages/ai/src/simulation/corp-plan-ranking.ts)
   prüft die verbliebenen Bindungen vor der Zusammenfassung gleicher
   Befehle. Eine gesperrte Spitze darf einen eigenständig besseren sicheren
   Weg weder im selben Befehl noch bei einem anderen verdrängen. Bleibt
   kein belegter besserer Weg, bleibt die Ablehnung der Spitze erklärbar.
   Eine von mehreren Wegen geteilte Gefahr bleibt wirksam. Für die
   Haltealternative derselben Agenda zählt weiterhin die ursprünglich
   gemessene Spitze, auch wenn sie selbst nicht gewählt werden darf.
   Die Referenz, ein offener Nachweis, ein Gleichstand und der gebundene
   Sondervergleich zum Schutz von F&E behalten jeweils ihre eigenen Regeln.
   Mehrere Enden verschaffen einem Anfang keine zusätzlichen Stimmen.
   Die unabhängige Suche betrachtet gewöhnlich vier
   Schritte je Weg. Nur wenn eine Operation die verbleibenden Klicks in
   der Engine tatsächlich erhöht, darf sie einen fünften Schritt und
   anschließend eine kostenlose Wertung prüfen. Nach einem ICE-Einbau
   vor einem freien Fort darf das Wertungsmodul dafür eine sofortige,
   unbeschränkt nutzbare Aktionserhöhung in der neu erreichten Stellung
   bestätigen. Die Einbau- und Entwicklungsschritte benötigen eigene
   aktuelle Angebote. Die Suche behält das gemeinsame Budget von
   `max(24, 4 × Vergleichsplätze)` Projektionen. Für den
   [Handvergleich](#handplatz-und-frühes-ziehen) kann der Faktor auf fünf
   steigen. H besucht die Anfänge in vollständigen Runden. Erst nach
   einem ersten messbaren Ende oder einer Grenze für jeden Anfang vertieft
   sie bevorzugt die empfohlenen Wege. Andere Suchmodi behalten ihre Grenze
   von 24 Projektionen. Nach einer eigenständigen Geldaktion mit positivem
   Ertrag und einem verbleibenden Klick prüft die [Vorschau](../../../packages/ai/src/plans/corp-position-search.ts)
   bisher fehlende Agendaeinbauten am neuen Stand. Nur ein dort vom
   Wertungsmodul bestätigter Einbau gelangt in das verbleibende Suchbudget.
   Ein zweckgebundener Geldzug kann auf diesem Weg keinen anderen
   Empfänger wählen.
   Bei einem [manuell nutzbaren Vorrat](../../../packages/ai/src/runtime/corp-canonical-credit-facts.ts)
   kann auch ein Einbau über die Handplanung oder die direkte Wahl
   den Rez und die erste Entnahme im selben Zug eröffnen. Die Suche
   prüft die am Einbauort tatsächlich verfügbaren Folgeschritte
   derselben Karte, sofern noch ein Klick für die Entnahme bleibt.
   Ein Gleichstand mit Grundgeld in der Wirtschaftsempfehlung sperrt
   diesen Weg nicht. Erst die Engine bestätigt den Zufluss.
   Im unabhängigen Vergleich prüft die Suche nach jedem bekannten
   Zwischenschritt, welche Zentrale bei einem Zugende jetzt offen wäre.
   Bei gleichem Rang kommt der passende, finanzierbare Schutz zuerst.
   Konkurrieren mehrere eigenständige Geldoperationen mit einem solchen
   Einbau, bleiben Auszahlung und Einbau getrennte Fortsetzungen. Am
   letzten Klick kann das Schließen einer möglichen Verlustlinie vor der
   weiteren Auszahlung geprüft werden. Jeder Schritt benötigt die frische
   Engine-Projektion und die Zustimmung des Fachmoduls. Für den Endpreis
   zählen nur die erreichten Zugenden mit ihrem jeweiligen Schutz.
   Die private Diagnose ordnet den Preis über `endings[].visit` der
   konkreten Projektion zu. `valueScope: best_measured` kennzeichnet bei
   offenen oder aus Rang- und Platzgründen ausgelassenen Zweigen den
   besten erreichten Wert. Er ist keine Obergrenze für den ersten Klick.
   Siehe [Eröffnungsprobe](projekt-meister.md#erst-geld-oder-erst-ice).
3. Ein unmittelbar verdeckter Kartenzug behält seinen Platz ohne gemessenen
   Endwert. Eine bedingte Schätzung wird gesondert ausgewiesen.
   Eine Teilwahl setzt eine messbare bisherige Wahl und mindestens eine
   messbare Alternative voraus. Eine offene Suchschlange, andere ungeklärte
   Folgen oder eine fehlende gemeinsame Bewertungsgrundlage verhindern den
   Wechsel ohne vergleichbare gemessene Endpfade. Die Punktwerte der Teilwahl
   stehen bei ihren Originalnummern. Bei gleichen, vollständig gemessenen
   ersten Endpfaden oberhalb der Referenz kann eine eindeutig belegte freie
   Liquiditätsaktion einen wirtschaftlichen Aufbau ohne nachgewiesenen
   Auszahlungsweg vorziehen. Bei Gleichstand mit einem freien Geldklick
   und einem direkten Einbau kann der eindeutig sicherere Spitzenweg
   gewinnen. Er muss gegenüber jedem anderen Spitzenweg das Maximum oder
   die erwartete Punktexposition senken, ohne den anderen Wert zu erhöhen.
   Die Risikoprüfung gegenüber der bisherigen Wahl bleibt bestehen.
   Unbekannte Folgen bleiben separat sichtbar.
   Bei einer verdeckten Einrichtung oder einem Ausbau kann der
   [erste native Schritt](../../../packages/ai/src/plans/corp-position-search.ts)
   die inaktive Karte am Ziel belegen. H vergleicht dann die messbaren
   Folgen des Einbaus auch bei offener späterer Aktivierung. Derselbe
   Befehl zählt bei der Wahl nur einmal. Die Ausführungsrechte seiner
   verschiedenen Bindungen bleiben getrennt. Ein Austausch
   mit unbekanntem Verlust bleibt ohne Preis. Eine spätere Ermäßigung
   oder Schutzwirkung braucht einen eigenen Nachweis.
4. Beim [Einbau am letzten Klick](#einbau-am-letzten-klick) tragen Einbau,
   Geld und ICE für dieselbe Agenda dieselbe Entwicklungsreserve. Für
   mehrere Projekte prüft H Kosten, Frist und Schutz je Karte und Ort.
   Für einen ungeschützten Einbau gelten die zusätzlichen Bedingungen von
   `contestedInstall`. Eine ungeklärte Zuordnung bleibt offen.
5. Ein Wechsel braucht einen belegten Vorsprung oder einen begründeten
   Gleichstand und eine eindeutige Bindung. Beim
   [Zentralenschutz](#verteidigung-der-zentralen-und-früher-fortbau)
   können mehrere ICE denselben Zielvorsprung belegen. Die maximale
   und die erwartete Punktexposition dürfen dabei nicht steigen. Ein neu
   möglicher Sieg des Runners durch Zugriff sperrt den Wechsel ebenfalls.
   Der Planer übernimmt die ausführbare Linie. Nach dem Engine-Befehl prüft
   der Simulator jeden weiteren Schritt gegen ein frisches eindeutiges
   Angebot derselben Partie und desselben Zuges. Eine folgende Planwahl
   kann die Prognose bestätigen oder von ihr abweichen.

   Bei Maestro H darf eine neu bestätigte Fortsetzung einen Gleichstand
   entscheiden. Die [freie Prognose](../../../packages/ai/src/plans/corp-free-forecast.ts)
   merkt sich den Zweck, die belegte Wirkung am Zugende, Alternativen
   und Prüfsummen von Kopf, sichtbarer Folgestellung und vorgeschlagenem
   Geldklick, Einbau oder Entwicklungsmarker. Bei einer vollständig
   gemessenen [Auszahlungsfolge](projekt-meister.md#bbs-flüsterkampagne-nach-den-drei-korrekturen)
   kann der nächste Schritt auch der Rez vor einer Entnahme oder die
   Entnahme nach dem Rez oder einer vorigen Auszahlung sein. Jeder
   dieser Schritte muss dieselbe konkrete Quelle nutzen.
   Die [freie Auswahl](../../../packages/ai/src/plans/corp-strategy-choice.ts)
   prüft den Vorschlag auch dann, wenn die bisherige Planprüfung einen
   anderen Kandidaten empfiehlt. Bei unterschiedlichen gleich bewerteten
   Vorschlägen hat keiner allein wegen seiner Herkunft Vorrang.
   Ein beobachteter Befehl, genau eine Version Fortschritt, die bestätigte
   Stellung und ein eindeutiges frisches Angebot sind erforderlich.
   Die KI-Sicht übernimmt auch den öffentlichen Aktionszähler
   `turnActionsSpent` aus der Engine. So enthält die geprüfte Folgestellung
   denselben Zähler wie die Vorschau, auch nach zusätzlichen Aktionen. Die
   aktuelle Bewertung liefert alle Preise und Risiken erneut. Eine
   ausgeführte Aktion mit Zufallsauswahl oder ein unbekannter Kartenzug
   unterbricht diese Vorschau. Die Empfehlung erzeugt keine Ausführungsrechte.
   Gegen einen verdeckten Nachzug muss jeder Nachzug geschätzt sein.
   Der bestätigte Weg muss vorne liegen oder gleichauf sein und die
   Risikoprüfung bestehen. Bei einfachem HQ-Zugriff kann die Schätzung
   am letzten Klick die Zahl der von Defense nachgewiesenen bezahlbaren
   HQ-Runs verwenden, sofern Aktivierungskosten und Exposition übereinstimmen.

Der [private Bericht](corp-decision-diagnostics.md#konkurrierende-pläne-im-simulator)
trennt die Rangfolge, die tatsächlichen Befehle und die erneute Bindung.

Der Simulator kann hier mit `developmentDiscount` zwischen 0 und 1 den
gewöhnlichen Entwicklungsbonus abstufen. Die [Stellungsrechnung](../../../packages/ai/src/plans/corp-position-value.ts)
verknüpft Fortschritt und Zugriff je Agenda im selben Runner-Fenster.
Im freien Vergleich von Maestro H kommen die [Wertungsauskünfte](../../../packages/ai/src/corp/score/score-alternatives.ts)
für die Ausgangsstellung und die erreichten Zugenden hinzu. Auch wenn
eine andere Aktion die Stellung erzeugt hat, zählen dieselben Kosten.
Beim direkten letzten Einbau bleibt die volle gemeinsame Wertungsreserve
aus Punkt 4 maßgeblich.

`scoreObjective` beschreibt den Auftrag der konkreten Planinstanz.
Bei Verwahrung stehen die aktuell gedeckten Schutzkosten und die
gegebenenfalls bekannte spätere Wertungsreserve getrennt. Bei Entwicklung
und Wertung bleiben fällige Marker, Kosten einer belegten Folge, erzeugte
Klicks, der Kontostand vor der Auszahlung und die gebundenen Reserven
der Folgezüge unterscheidbar. Aus einem unbekannten Betrag folgt keine
freie Wertung. Bei einem Unterstützer bleibt die Agenda des Auftraggebers
maßgeblich.

`scoreAlternatives` bindet die Berechnung intern an die sichtbare
Kopie und ihren tatsächlichen Ort. In `horizon.scoring` stehen die
Messwerte ohne Instanzkennungen. `access` beschreibt den Zugriff auf
das Ziel. Die Chance, aus HQ genau diese Karte zu stehlen, ermittelt
erst der Haltevergleich. Eine gehaltene Agenda benötigt ein belegtes
gewöhnliches Einbauangebot. Fehlt es oder ist die Sperre im Einbauzug
unbekannt, bleibt diese Auskunft offen. Der Termin allein verspricht
weder einen künftigen Einbauplatz noch Schutz bis zur Wertung.

Die [lineare Bewertung](../../../packages/ai/src/simulation/corp-linear-comparison.ts)
kürzt Zeit- und Punktebeitrag proportional zum bedingten Zugriff auf
dieses Fort. Ausgangsstellung und alle Zugenden erhalten denselben
Maßstab. Von mehreren erreichbaren Agenden zählt die beste einzeln
bewertete Aussicht. Fehlt der Zielbezug, bleibt die Rechnung offen.
Die allgemeine Punktexposition und
die Sperren für einen Planwechsel bleiben unverändert. Der
[Versuch zum Entwicklungsbonus](corp-decision-diagnostics.md#entwicklungsbonus-und-schutz-der-agenda)
ist nur im privaten Planvergleich wählbar.

Mit `hqHold: true` und explizitem `developmentDiscount` berücksichtigt
der [HQ-Vergleich](corp-decision-diagnostics.md#agenda-in-hq-halten)
dieselbe Agenda aus der Anfangshand auch auf Wegen, die sie behalten.
Ein regulärer Einbau für einen Klick ohne Creditkosten muss in einem
zugelassenen Weg tatsächlich vorkommen. Bei mehreren Agenden vergleicht H
[Einbau und Halten je Kopie](#entwickeln-vor-dem-nächsten-runnerzug).
Die Rechnung bleibt bei fehlender Zuordnung offen. Die Kartenbindung
und die projizierten Runner-Fenster bleiben lokal in der
Vorschau. Zum Bewerter gelangen nur Messwerte. Für den zeitlichen Vergleich
kostet die gehaltene Agenda noch einen Einbauklick. Der bedingte Zugriff
auf genau diese Karte mindert nur ihren Entwicklungswert. Die bisherige
Gesamtexposition, die Wertungsreserve am letzten Klick und die Bedingungen
für einen Wechsel bleiben bestehen.

Bei H bleibt ein Termin im zweiten Folgezug eine reine Zeitangabe,
wenn der [HQ-Vergleich](../../../packages/ai/src/simulation/corp-agenda-hq.ts)
kein freies, mit ICE verteidigtes Fort nachweisen kann. Die aktuelle
Einbauquote muss den Zieltyp decken. Defense prüft den unmittelbaren
Angriff und den Angriff nach dem Sparen. Zusätzliche Rez-Kosten gehen
einmal in den Geldbedarf ein. Einbau und Wertung im selben Folgezug
brauchen kein dazwischenliegendes Abwehrfenster.

Für eine installierte Agenda ohne Zugriff bis zum Termin und ohne
akute Niederlage zählt H den Einbau und jeden vorhandenen Marker
mit dem Wert eines Klicks. Wartet im HQ eine weitere Agenda, gilt als
Alternative der normale Risikopreis je Agendapunkt abzüglich der noch
fehlenden Arbeits- und Geldklicks. H nimmt den höheren Fortschrittswert.
Eine mögliche Gewinnwertung erhält mindestens ihren üblichen Zeitwert.
Ohne laufendes Projekt und ohne angerechnete Aussicht in HQ vergleicht H
die freien Credits im freien Zugvergleich mit dem kleinsten belegten
Entwicklungsbedarf einschließlich Restreserve. Oberhalb des normalen
Zwei-Credit-Puffers kostet eine Lücke höchstens einen Geldklick.
Für genau ein installiertes Projekt außerhalb der Frist zählt stattdessen
der belegte Betrag, mit dem sich die Frist noch erreichen ließe.
Fehlende Entwicklungsklicks lassen sich so nicht kaufen. Bei mehreren
installierten Projekten oder einem bereits erreichbaren Termin entfällt
dieser Zusatzpreis. Mehr Geld als benötigt bringt keinen Zusatzwert.

Die [Fristberechnung von Score](../../../packages/ai/src/corp/score/score-funding-windows.ts)
liefert für die einzelne Agenda in HQ und im Fort denselben Maßstab.
Score trennt den Arbeitsaufwand für Einbau und Marker von der Zahl der
Geldklicks nach Einbehalt. Ein Einbau mit Wertungssperre braucht mindestens
einen freien Klick im ersten und einen erreichbaren zweiten Zug.
Die Abwehr und die bedingte Restreserve sind vor der Berechnung des
verfügbaren Betrags zu berücksichtigen.

Für eine gehaltene Agenda prüft Maestro H zusätzlich, ob eine
[verbliebene Operation](../../../packages/ai/src/corp/score/score-placement.ts)
die Wertung in den nächsten Corp-Zug vorzieht. Die Handplanung vor einer
Siegwertung und die gewöhnliche Wertung verwenden dieselben Angaben
über Kosten und Marker. Die Operation muss einen festen Preis haben und
ihre Marker ohne weitere Bedingungen auf ein einziges Ziel legen können.
Mehrere Quellen zählen als Alternativen. Eine Operation, die zwingend
ein zweites Ziel erfordert, scheidet aus.

Der Einbau und die Operation kosten je einen Klick. Die Verteilung
erfordert eine gebundene Auswahl. Nur die danach fehlenden Marker
kosten noch einzelne Entwicklungen. Die Operation ersetzt die Kosten
der von ihr gelieferten Marker. Pfändung, Einbausperre, Pflichtziehung,
Abwehr und Restreserve gelten wie für die Grundaktionen. Bei gleichem
Termin bleibt die gewöhnliche Folge maßgeblich. Wenn beide Wege die
Frist verfehlen, zählt die kleinste schließbare Geldlücke. Die
[Prüfstellung mit sechs und fünf Credits](projekt-meister.md#beschleunigung-beim-behalten-der-agenda)
trennt die Frist von der tatsächlichen späteren Ausführung.

Die allgemeine Aussicht und der [einzelne Zeitplan](../../../packages/ai/src/simulation/corp-score-windows.ts)
nutzen dasselbe Budget aus dem erreichten Runner-Fenster. Maßgeblich
sind die möglichen Pflichtziehungen nach Bruttomenge, die freien Klicks
beider Folgezüge, die gemeinsame Abwehrrechnung und der verbleibende
Einbehalt. Einbehalt trifft nur neu verdientes Geld. Auch bei laufender
Pfändung bleibt der volle Entwicklungsbedarf in HQ sichtbar. Die Schwelle
für eine bedingte Auszahlung gehört zur Reserve, solange die Wertung
das Spiel nicht bereits beendet. Die Auszahlung selbst hilft nie, diese
Schwelle zu erreichen.

Bei installierten Agenden gibt `shortfall` die fehlenden Klicks an.
`creditShortfall` nennt den kleinsten zusätzlich benötigten Bestand an
freien Credits für eine Wertung innerhalb der verfügbaren Frist. Null
bedeutet finanzierbar, `null` bedeutet, dass auch beliebig viel Geld
nicht ausreicht. Die Rechnung zieht nur das nach Einbehalt nutzbare
Grundgeld der nach Einbau und Entwicklung freien Klicks ab. Der
[gemeinsame Vergleich](../../../packages/ai/src/simulation/corp-linear-comparison.ts)
verwendet bei genau einem unerreichbaren installierten Projekt nur
einen positiven Fehlbetrag in Credits für den Liquiditätspreis. Dies
gilt auch bei nur einer verbleibenden Pflichtziehung. Für HQ bleibt
der Schutz eines benötigten Forts eine eigene Voraussetzung.

#### Aktivierung durch die nächste Wertung

Bei genau einer Agenda in HQ oder im Spiel ergänzt H die
[Wertungsvorschau](../../../packages/ai/src/simulation/corp-score-windows.ts)
für erreichbare Termine um `opportunity`. Die Angaben gelten nach
gemeinsamer Rez-Reserve und den erforderlichen Entwicklungen. Die
Verteidigung liefert getrennt die Angriffswege für den Höchstverlust
und die mittlere Punktexposition. Die beiden Grenzen können auf
verschiedenen Runs beruhen. Der private Vergleich `offense` stellt
Zeitgewinn, Risikokosten und Folgeabwehr dem ursprünglichen Vorschlag
gegenüber. `withoutThreat` ist die Differenz ohne den Term für drohende
Niederlage. Kein Diagnosewert berechtigt zu einem Wechsel.

Nur im freien Vergleich kann [H den Gleichstand auflösen](../../../packages/ai/src/simulation/corp-plan-ranking.ts)
(`prepare_score_rez`). Der bisher führende Geldklick lässt für die
geschützte, bereits eingebaute Agenda im nächsten eigenen Zug keinen
Klick vor der Wertung und kein verdecktes ICE als Ziel übrig. Alle
gleichauf liegenden Wege müssen dieselbe Wertung ohne Geldklick
finanzieren, die Agenda sichern und in Punktexposition, Höchstverlust,
Zentralzugriff und Rez-Reserve übereinstimmen. Eine mögliche Niederlage,
konkurrierende Wirtschaftsvorteile oder eine ungeklärte Zielwahl schließen
den Wechsel aus.

Genau ein gleichwertiger Einbau muss die
[spätere kostenlose Aktivierung](../../../packages/ai/src/corp/defense/score-rez-outlook.ts)
eines sonst zu teuren ICE ermöglichen. Dieses ICE muss nach den sichtbaren
Möglichkeiten des Runners selbst einen offenen F&E-Zugriff stoppen können.
Schon reservierter Schutz zählt nicht erneut. Das laufende Risiko bleibt
voll erhalten. Die Wertung gibt vorab weder Geld noch einen Folgeauftrag.
Die Verteidigung entscheidet am wirklichen Wahlfenster mit den dann
gültigen Zielen und Kosten erneut. Oldboy und P2 bleiben unverändert.

#### Abwehr bis zur Wertung

Für ein einzelnes Vorhaben mit Wertung im zweiten Folgezug zeigt die
[Wertungsvorschau](../../../packages/ai/src/simulation/corp-score-windows.ts)
unter `opportunity.rdAfterSaving` den Zugriff auf F&E nach einem Sparzug.
Höchstverlust, mittlere Punktexposition und möglicher Runner-Sieg gelten
für das ganze Brett. Die Verteidigung verwendet das sichtbare Brett und
dieselben finanzierten ICE. Künftige Ziehkarten und Einbauten bleiben
offen. Ein heute geschlossener F&E-Zugang zählt im privaten Vergleich
nur als `covered`, wenn er auch dann geschlossen bleibt.

**Ein zweites ICE für F&E behalten.** Bei einem abgeschlossenen Zugende
mit genau einem ICE in HQ und einer eingebauten Agenda kann die private
[Engine-Vorschau](../../../packages/engine/src/game/view/corp-turn-forecast.ts)
den Einbaupreis und das Brett mit diesem ICE vor F&E liefern. Diese
bedingte Rechnung enthält keinen Befehl für den nächsten Zug. Die
[Verteidigung](../../../packages/ai/src/corp/defense/corp-agenda-window-risk.ts)
verlangt ein eindeutiges aktuelles Angebot derselben Kopie zum selben
Preis. Sie prüft Fort und F&E gegen den Runner nach dem Sparzug neu.
Die bisherige gemeinsame Aktivierungsreserve bleibt gebunden. Nur die
zusätzlich bezahlte Kopie darf den Schutz ergänzen.

Für die einzige aus HQ verlagerte Agenda weist `opportunity.rdFollowUp`
Einbau, Aktivierung und Restbetrag nach allen Entwicklungen und
Wertungsauflagen aus. Ein Klick für den Einbau vor dem zweiten
Runner-Zug muss sich freimachen lassen. Die Rechnung setzt kein weiteres
Einkommen voraus. Ein negativer Rest ergibt `short`, sonst `funded`.
Bei fehlendem Beleg bleibt das Feld aus. Der heutige Zugriff und die
Folgen eines Sparzugs ohne Einbau bleiben getrennt sichtbar.

Beim Transfer aus HQ können nach demselben ICE-Einbau die zweite
Schutzschicht und eine Auszahlung gleichauf liegen. Dann bleibt die
Fortsetzung mit nachgewiesenem F&E-Stopp erhalten, wenn sie bei gleichem
Zugriff, gleicher Wertungsfrist und gleichem Risiko mehr freie Credits
übrig lässt. Der Vergleich verschiedener Einstiege erhält so den
finanzierten Weg mit seiner eigenen Abwehrrechnung.

Im freien [Vergleich von H](../../../packages/ai/src/simulation/corp-plan-ranking.ts)
darf `funded_rd_followup` einen Gleichstand an der Spitze auflösen.
Die Wege müssen dieselbe geschützte Wertung im zweiten Folgezug und
gleiches unmittelbares Risiko aufweisen. Erst nach dem Sparzug droht
eine Niederlage über F&E. Vorrang hat ein nachweislich finanzierter
Stopp. Unter mehreren solchen Wegen zählt die geringere gemeinsame
Aktivierungsreserve im ersten Runner-Zug. Bleibt die Wahl mehrdeutig,
entscheidet dieses Kriterium nicht. Es gibt keine zusätzlichen Punkte.
Die allgemeine Risikoprüfung, P2 und die erneute Wahl an jedem
Entscheidungsfenster gelten weiter. Die [Kontrollstellung](projekt-meister.md#zwei-ice-schon-beim-ersten-klick)
prüft Einbau, beide Aktivierungen und Wertung bis zum tatsächlichen Ergebnis.

Passen die fehlenden Marker schon in den nächsten Zug, kann die volle
Aktivierungsrechnung die Wertung um einen Zug verschieben. Liefert die
Engine für dieselbe Agenda, dasselbe Fort und dieselbe Zustandsversion
eine noch bezahlbare Wertungsreserve, prüft die Verteidigung das Fenster
mit dieser Reserve erneut. `opportunity.scoreFirst` zeigt den Fehlbetrag,
die verbleibenden Aktivierungen und das Risiko. Öffnet sich dadurch F&E,
meldet der Vergleich `score_conflict`. Bei ungeklärten Zusatzkosten oder
fehlendem Nachweis bleibt diese Rechnung offen. Die ursprüngliche Zeile
mit bezahlter Abwehr und späterem Termin bleibt erhalten. Die [Gegenproben](projekt-meister.md#folgeabwehr-vor-dem-zweiten-runner-zug)
prüfen beide Wege gegen die wirkliche Rez-Wahl. Die Diagnose verändert
weder die Gewichtung noch die P2-Ausnahme.

#### Vergleich der Punktexposition

Für wiederholte Zugriffe addieren Bewertung und Diagnose die einzelnen
Punktbeiträge mit kompensierter Summation nach Neumaier. So bleibt der
Vergleich zwischen HQ und einem ungeschützten Fort bei gleicher Exposition
stabil. Im [Aktentresor-Fall](../../../packages/ai/src/corp/hand-management/records-vault-repair.native.test.ts)
ergeben zwei Punkte und drei F&E-Zugriffe zu je 0,1 Punkten in beiden
Reihenfolgen 2,3 Punkte. Die ICE-Suche erbt daraus keinen Vorrang vor
der sofort verfügbaren Reparatur. Eine tatsächliche Senkung der
Punktexposition bleibt entscheidungswirksam.

#### Einbau am letzten Klick

Nur mit dem zusätzlichen Schalter `contestedInstall: true` darf der
[letzte freie Klick](corp-decision-diagnostics.md#offener-einbau-am-letzten-klick)
ein ungeschütztes Fort dem Halten vorziehen. Der Wertungsplan prüft
eine wegen erhöhter Exposition zurückgestellte Aktion getrennt mit
aktuellem Projekt, Ort und Zustandsversion. Der Scheduler behält die
Vorgabe, bis eine zusätzliche Linie den Vergleich gewinnt. Die Meta-Ebene
nutzt die Schutzvorgabe des jeweiligen Angebots. Die fehlende Deckung
bleibt als `protected: false` sichtbar. Die Wertungsreserve, Sperren
gegen unmittelbaren Spielverlust und die Obergrenze erreichbarer Punkte
bleiben bindend. Eine höhere bedingte Punktexposition muss durch den
bereits berechneten Mehrwert der früheren Wertung gedeckt sein.
Pflichten und laufende Bindungen bleiben vorrangig.

Hat die Verteidigung für das Wertungsprojekt bereits ein Fort
vorbereitet, kann Maestro H den Einbau auch beim letzten Klick für den
zweiten Folgezug prüfen. Die bestehende Bindung gilt dabei für dieselbe
Agenda im selben konkreten Fort. Der Wertungsplan prüft die verbleibenden
Marker und die Verteidigungskosten neu. Die gemeinsame Aktivierungssumme
der Stellung vor Abzug der Marker muss weiter finanzierbar sein. Ein
günstigerer Teil der Abwehr darf den fehlenden Betrag nicht verdecken.

Das vorbereitete Projekt behält seine Zuordnung. Eine andere Agenda im
HQ kann beim tatsächlichen letzten Klick einen eigenen Vergleich für
dasselbe konkrete Fort erhalten. Dafür müssen beide Karten noch im HQ
liegen. Das andere Projekt hat eine eigene Identität, einen eigenen
Einbaubefehl und einen vollständigen Nachweis für Kosten, Zugriffe und
Entwicklung. Es erbt weder den Schutzbeleg noch den Vorrang des
vorbereiteten Projekts. Ein bereits ausführbarer vorrangiger Auftrag
behält seine Sperrwirkung.

Ist der bisherige Vorschlag eine verdeckte Kartensuche der Verteidigung
für den Agendaeinbau, bleibt ihr Wert offen. Ein tatsächlich zugelassener
Einbau und weitere messbare Alternativen können dennoch eigene Preise
erhalten. `conditional_reference` benennt den Vergleich unter den bekannten
Wegen. Die Suche erhält keinen Schätzwert für die verdeckte Karte. Der
beste bekannte Weg ersetzt die bisherige Wahl in diesem Fall nicht.

Am letzten Klick prüft die [Vorschau](../../../packages/ai/src/simulation/corp-projected-plan-check.ts)
den gleichen Einbau nach einem eigenständigen Geldzug mit positivem
Ertrag. Bei Maestro H gilt das auch nach mehreren freien Einnahmen.
Jeder Schritt muss den frei nutzbaren Bestand erhöhen. Die Finanzierung
einer bestimmten Operation oder eines gebundenen Empfängers bleibt bei
ihrem Auftrag. Der Wertungsplan muss Projekt, Ort und Befehl für den
erreichten Zustand erneut bestätigen. Eine vorrangige Verteidigung
sperrt die zusätzliche Variante. Die Suche prüft zuerst die regulären
Wege. Im verbleibenden Budget vergleicht sie den Einbau mit dem bereits
besuchten Geldklick und anderen erreichten Haltewegen nach genau derselben
Folge. Dazu kann auch eine belegte Entnahme gehören. Ohne belegten
Vorteil erhält der Geldzug keinen Fortschritt aus dem offenen Einbau.
Nur die nächste tatsächliche Wahl kann die Agenda einbauen.

Bei Maestro H umfasst diese Prüfung auch den belegten zweiten Folgezug
und eine schon vor den Einnahmen vorgeschlagene, gesondert zugelassene
Installation. Der Wertungsplan prüft die neue Finanzierung und den
Schutz am tatsächlich erreichten Ort erneut. In der privaten Vorschau
hält `incomeComparison` bei einem Vergleich derselben Karte den Wert
des Einbaus, den besten erreichten Haltewert und gegebenenfalls den
Zeitplan und den Grund eines Risikoeinwands fest. Ein abgelehnter
Einbau liefert dem Geldzug keinen Fortschritt. Bei mehreren Agenden
ist dieser Vergleich je Karte auf die jeweilige Kopie beschränkt. Der
spätere gemeinsame Vergleich kann auch eine andere Karte anrechnen.

Auch nach einem für die Wertung angebotenen ICE kann eine noch
zugängliche Agenda beim letzten Klick sinnvoll sein. Die private
Vorschau ordnet dieses ICE im erreichten Zustand seinem konkreten Fort
zu, einschließlich eines neu entstandenen Außenforts. Sie prüft nur
die dafür vorgesehene Agenda und verwendet die bereits erreichten
Haltewege nach genau diesem ersten Klick. Der Vermerk `fortComparison`
gehört zu dieser Vorschau. Gleichstand oder ein günstigerer Halteweg
bringen dem Ausbau keinen Fortschritt für den Einbau. Der spätere
Vergleich am Brett hat einen eigenen Ausgangspunkt. Die Werte sind
jeweils innerhalb des zugehörigen Vergleichs zu lesen.

Haben zwei bereits angebotene Einbauten nach dem Geldeingang denselben
Suchrang, prüft die Vorschau bei der zweiten Karte oder dem anderen
Ort die aktuelle Freigabe. Zusätzliche Wege nutzen nur die verbleibenden
Übergänge nach den regulären Wegen. Jeder Geldzug behält einen einzigen
Vergleichsplatz mit seinem besten erreichten Ende.

Wenn am letzten freien Klick mehrere verschiedene Agenden einbaubar
sind, reicht eine gemeinsame Wertungsreserve für eine einzelne Karte
nicht aus. Maestro H prüft für jeden vorgeschlagenen Einbau das aktuelle
Projekt, den Ort und den Schutzauftrag. Bei einem regulären Einbau für
einen Klick ohne zusätzliche Credits kann der
[Zugendvergleich](../../../packages/ai/src/simulation/corp-plan-competition.ts)
dann für jede Kopie die gemeinsame ICE-Rechnung, ihren eigenen Bedarf
an Markern, den verfügbaren Zeitraum und den möglichen Zugriff ausweisen.
Die Projektion muss jede Karte auf ihrem Ziel und alle zuvor liegenden
Agenden unverändert an ihren bisherigen Orten bestätigen. Liegt schon
eine Agenda aus, verwendet der letzte Klick auch bei nur einer angebotenen
neuen Karte den gemeinsamen Vergleich. Eine für die bestehende Agenda
angebotene Entwicklung darf dabei neben dem Einbau antreten. Andere
ungeklärte Effekte halten den Vergleich weiterhin offen.

Eine im HQ verbleibende Agenda kann die bessere Wertungschance bieten.
In diesem Fall bleibt der Zeitplan der installierten Karte sichtbar.
Für den Fortschritt zählt nur die bessere der beiden Chancen. Eine
andere Karte im HQ kann keine riskante Beschleunigung der eingebauten
Karte rechtfertigen. Die fehlende Finanzierung einer einzelnen Agenda
lässt die Vergleichswerte der anderen Agenden bestehen. Unbekannter
Schutz und eine unklare Zuordnung bleiben offene Befunde.

#### Entwicklung zweier installierter Agenden

Sind beide Wertungen erst im nächsten Corp-Zug möglich, kann der
[Wertungsplan](../../../packages/ai/src/plans/corp-score-support-comparison.ts)
zwei eigene Entwicklungen zur selben Frist anbieten. Bei Maestro H darf
eine geschützte Agenda mit P4 erneut antreten, wenn eine gefährdete
Agenda allein wegen des offenen Zugriffs P3 erhält. Die Entwicklung der
gefährdeten Agenda muss der einzige dringende Vorschlag sein. Der
zusätzliche Vorschlag darf ausschließlich von ihm abhängen. Er behält
seine Priorität, Planinstanz, Karte, Aktionsbindung und Schutzrechnung.
Die Vorentscheidung von Oldboy bleibt erhalten.

Beide Wege brauchen eine vollständige Reserve für die Wertung und
genügend reguläre Klicks bis zur nächsten Wertung. Eine laufende Bindung,
eine eigene Frist, weitere dringende Aufträge oder eine entscheidende
Agenda schließen diese Gegenüberstellung aus. Für jeden erreichten
Zugabschluss ermittelt die Vorschau den Zeitplan der tatsächlich
entwickelten Karte. In der privaten Diagnose zeigt `advanceProject`,
ob genau diese Karte den Fortschrittswert liefert. Nur dann und mit
geschützter Wertung im nächsten Zug darf der zweite Vorschlag bei
eindeutigem Vorsprung gewinnen. Die gemeinsame Punktexposition darf
dabei nicht steigen. Ein möglicher sofortiger Sieg des Runners sperrt
den Wechsel. Der nächste Klick braucht eine neue Entscheidung.

#### Entwickeln vor dem nächsten Runnerzug

Bei freien Entscheidungen von Maestro H kann der Wertungsplan eine
weitere Einbauvariante zum Vergleich stellen. Sie betrifft Agenden, die
unmittelbar nach dem Einbau noch zu viele Marker für den nächsten
Corp-Zug benötigen. Dafür muss die Engine genau diesen Zeitmangel
bestätigen. Der Vergleich für `score` bleibt in diesem Fall offen.

Die [gesonderte Entwicklung](../../../packages/ai/src/corp/score/score-agenda-window-comparison.ts)
verlangt eine vollständige Folge für die konkrete Karteninstanz, Aktion,
Zustandsversion und das tatsächlich entstehende Fort. Installationsfrist
und Entwicklungsfolge müssen zusammenpassen. Der Wertungsplan prüft die
Finanzierung aller Marker und den Zugriff für `funded_development`.
Für eine erhöhte Exposition gelten weiter die Grenzen des offenen
Einbaus. Eine bereits mögliche Niederlage durch Zugriff sperrt diese
Zusatzvariante auch dann, wenn der Einbau sie nicht weiter verschärft.

Reichen selbst alle aktuellen Entwicklungen und der nächste Corp-Zug
nicht aus, ist eine Wertung im zweiten Folgezug gesondert prüfbar.
Das betrifft die unabhängige Einbauwahl einschließlich des letzten
Klicks. Die Engine muss den konkreten Zeitmangel bestätigen. Das Ende
des Entwicklungsausschnitts mit `unproved_next_turn` belegt für sich
keine spätere Wertung. Für `second_turn_install` braucht die Corp die
gebundene Einbauprojektion, reguläre Entwicklungskosten, zwei finanzierbare
Pflichtziehungen und genügend freie Klicks in den beiden Folgezügen
auch ohne weitere Entwicklung im aktuellen Zug.

Der Wertungsplan reserviert alle Marker und die bedingten Folgekosten.
Die Verteidigung prüft im selben Fenster die gemeinsam nötigen
Aktivierungen. Das Vorhaben scheidet bei offenem Zugriffsnachweis,
unzureichendem gemeinsamem Budget oder einer möglichen Niederlage
vor oder nach dem Einbau aus. Das tatsächlich erreichte Zugende
bestimmt die Frist und die Gefährdung auch nach einem möglichen
Sparzug des Runners. Ein offener Einbau mit dieser längeren Frist
begründet keinen Wechsel für eine Wertung im nächsten Zug. Die
Folgeaktionen brauchen weiter eine eigene Freigabe.

Ein bestätigtes Entwicklungsprojekt darf auch bei gleichbleibender oder
sinkender Punktexposition antreten. Es behält seinen tatsächlichen
Schutzbefund. Hat die Corp mehrere geeignete Agenden, merkt sich der
[Vergleich mit dem Halten](../../../packages/ai/src/simulation/corp-agenda-hq.ts)
die Wertungsfrist je Kopie und Zugende. `holdingWindows` ordnet einer
Einbauvariante nur die Vergleichsplätze zu, an denen genau ihre Karte
im HQ bleibt. Eine im HQ verbleibende andere Agenda macht den Einbau
sonst zu seiner eigenen Alternative. Die beste bewertete Karte des
Zugendes zählt weiterhin nur einmal.

**Ein Marker am letzten Klick.** Hat die Corp eine gefährdete Agenda
bereits eingebaut, kann auch ein einzelner Marker als P4-Vorschlag in
den Vergleich von Maestro H gelangen. Der erste Wertungsplan muss diese
Entwicklung allein wegen des fehlenden Schutzes abgewiesen haben. Die
Engine bestätigt für dieselbe Agenda im selben Fort vor der Aktion,
danach und im Runner-Fenster, dass der nächste Corp-Zug noch nicht
ausreicht. Der letzte Klick muss genau einen Credit kosten und einen
Marker setzen. Alle übrigen Marker müssen in die nächsten beiden
Klickbudgets passen. Die Corp reserviert die restlichen Kosten zusätzlich
zu den gemeinsamen Aktivierungskosten. Ein möglicher sofortiger Verlust
durch Zugriff schließt den Vorschlag aus.

Die [Vorschau](../../../packages/ai/src/simulation/corp-projected-plan-check.ts)
prüft den Schritt nach dem Einbau erneut. Eine vorrangige Verteidigung
behält ihren Klick. Beim tatsächlichen Vergleich der Entwicklungen führt
`advanceProject` die Frist der gewählten Karte und kennzeichnet, ob sie den
Fortschrittswert liefert. Der Zeitplan einer anderen Agenda kann keinen
Wechsel zu dieser zusätzlichen Entwicklung begründen.

Liegen genau dieser Marker und der freie Geldklick gleichauf vor der
bisherigen Wahl, kann die [Rangfolge](../../../packages/ai/src/simulation/corp-plan-ranking.ts)
den Geldklick erhalten. Dafür muss die einzige installierte Agenda in beiden
Fällen unmittelbar zugänglich sein und denselben Wertungstermin im zweiten
Folgezug haben. Bei gleicher Obergrenze und gleicher Punktexposition müssen
beide Wege die Exposition gegenüber der bisherigen Wahl senken. Der Geldklick
muss nach Abzug der Marker und gemeinsamen Aktivierungen mehr Geld übrig
lassen. Die Diagnose nennt `safer_leader_keeps_liquidity_at_same_score_window`.
Ein Vorsprung durch einen früheren Wertungstermin bleibt davon unberührt.

Eine bereits vorliegende Engine-Auskunft `information_boundary` für
den Basiszug einer verdeckten Karte spart die erneute Vorschau derselben
Aktion. Das Angebot und die Einschätzung des Handmoduls bleiben sichtbar.
Für diese Grenze wird weder ein Kartenwert eingesetzt noch ein Übergang
verbraucht. Damit kann der Vergleich bei acht weiteren Einstiegen jeweils
drei Schritte bis zum Zugende erreichen. Das gemeinsame Limit von 24
Übergängen bleibt unverändert. Bei einem Entwicklungsangebot untersucht
die Suche die für die Frist nötigen Marker vor freiwilligem Einkommen.
Jeder Schritt braucht weiterhin eine aktuelle Freigabe des Wertungsplans.

Kann der Runner auf Agenden im HQ zugreifen und liegt noch keine Agenda
aus, untersucht die Suche neben einem bestätigten Entwicklungsangebot
auch den Erhalt der Handgröße. Beim freien Geldklick folgt sie zuerst
den weiteren Geldklicks. Gibt es unter den unmittelbar spielbaren
Einkommensoperationen genau eine mit dem höchsten Nettoertrag, prüft sie
auch nach dieser zuerst den Verzicht auf weitere Handkarten. Die übrigen
Einstiege behalten ihre Reihenfolge. Das gilt nur für bereits zugelassene
Fortsetzungen aus freien Geldklicks und gewöhnlichem Einkommen. Eine
gebundene Finanzierung oder ein anderer Plan hat weiterhin Vorrang.
Die Reihenfolge verändert weder die Punkte noch die Zahl der Übergänge.

Bei allgemeinen Verteidigungsvorschlägen und beim Abbau einer zu
großen Hand können auch Nodes und Upgrades zum Einbau anstehen.
Die Suche prüft die konkrete Karte im Zielfort in der Engine-Projektion
dieser Aktion. Ist sie dort bereits aktiv, fließen die bezahlten Kosten,
die neue Handgröße und die sichtbaren Folgen am Zugende in den Vergleich
ein. Das gilt auch für eine sofort aktivierte Region aus der Handplanung.
Ein bloß möglicher späterer Rez genügt dafür nicht.

Fehlt dieser Nachweis, bleibt der Einbau an seinem Ort als eigene Option
ohne Preis sichtbar. Die Diagnose nennt für diese Karte und dieses Ziel
`root_activation_not_in_native_forecast`. Dieselbe unbelegte Wirkung
darf auch auf einem späteren Schritt keinen Preis begründen. Belegte
Alternativen behalten ihren Vergleich, etwa zwei Agenden für dasselbe
Fort. Ist der bisher bevorzugte Weg selbst offen, beweist dieser
Teilvergleich keinen Vorsprung gegenüber ihm.

Bei ausgeschöpftem Budget kann ein Einstieg mehrere vollständig gemessene
Zugenden besitzen. Maestro H vergleicht sie im selben Platz und übernimmt
den besten belegten Weg samt Folgeaktionen. Bei gleichem Wert gilt die
[freie Wahl](#freie-wahl-bei-gleichen-zugwerten), sonst bleibt bei
Gleichstand der erste Weg erhalten. Die Diagnose unterscheidet
`first_measured_paths` für je einen Weg,
`measured_paths` für mehrere erreichte Wege und `completed_search` für
den Abschluss aller Suchzweige innerhalb der Suchregeln. Die beiden
ersten Fälle bleiben Teilvergleiche. Besuchszahlen und offene Zweige
stehen in `searchCoverage`. Unfertige Folgen erhalten keinen Endpreis.
Ein zusätzlicher Weg hat keine eigene Stimme und verlängert die Suche
nicht.

Liegt schon eine Agenda aus, darf der unabhängige Vergleich pro
Einbau genau eine weitere am vorgesehenen Ort prüfen. Alle
bisherigen Agenden müssen in ihren jeweiligen Forts liegen bleiben.
Die [Wertungsprognose](../../../packages/ai/src/simulation/corp-score-windows.ts)
ordnet der neuen Karte den Zeitplan aus derselben Runner-Projektion zu.
Im Beleg `additionalProject` steht ihre eigene Zugriffs- und Finanzierungsrechnung.
`counted` zeigt, ob genau dieser Zeitplan den Fortschrittswert der
Endstellung geliefert hat. Die Preisberechnung zählt weiterhin nur
eine Chance. Eine andere, besser geschützte Agenda kann weder die
Deckung des neuen Forts noch einen früheren Wertungstermin für die
zusätzliche Karte belegen. Ohne eindeutige Bindung bleibt der Vergleich
offen. Der getrennte Versuch D1a verlangt unverändert die Einzelkarte.

Erst nach einem wirklich gewählten Einbau bindet der Wertungsplan den
Mindestbedarf an Klicks für diesen Zug erneut. Bei fünf nötigen Markern
und drei garantierten Klicks im Folgezug sind das zwei Klicks, bei vier
Markern einer. Diese Klicks stehen der Suche nach ICE und dessen
anschließendem Einbau nicht gleichzeitig zur Verfügung. Beim letzten
Entwickeln muss der neue Zustand den Übergang in ein finanziertes
Wertungsfenster belegen. Die Prüfung umfasst die verbleibenden Credits
und den erreichbaren Punktgewinn des Runners. Eine solche Linie bleibt
angreifbar. In den [nativen Gegenproben](../../../packages/ai/src/simulation/meister-install-window.native.test.ts)
kann der Runner dieselbe Agenda vor der Wertung mit einem einzigen Run
stehlen. Oldboys Planangebot bleibt unverändert.

#### Freie Wahl bei gleichen Zugwerten

Maestro H betrachtet im freien Vergleich die Mittel nach gemeinsamer
Abwehr. Der Beleg nennt für jedes gemessene Zugende die freien Credits
(`endings[].free`). Bei gleichem Gesamtwert kann ein anderer Weg desselben
Einstiegs mehr davon erhalten. Dafür müssen beide Wege bis zum Zugende
reichen und in Zugriff auf die Zentralen und das gefährdetste Fort,
Verlustrisiko, Punktausbeute, Wertungsfenstern und Handüberfüllung
übereinstimmen. Das Geld erhält keinen zweiten linearen Bonus.

Im privaten Beleg beschreibt [`runEconomy`](../../../packages/ai/src/simulation/corp-run-economy-review.ts)
bei vollständig gemessenen Zugenden den Angriff aus Corp-Sicht. Die
Messung gehört zum selben Abwehrbudget wie die Punktgrenze. Ein Pfad
für maximale Punkte und einer für die Exposition können sich unterscheiden.
Die Schritte nennen die für diesen Fall gewählten ICE. Dieselbe Aktivierung
wird bei einem zweiten Run nicht erneut bezahlt. Der Vergleich mit
Geldnehmen und die Rechnung bei späterer Aktivierung dienen der Diagnose.
Sie ändern weder Rangfolge noch Abwehrbefehle. Die
[Kontrollstellungen](projekt-meister.md#was-ein-erfolgreicher-run-den-runner-kostet)
beschreiben die Annahmen für die Folgekosten.

Zwischen Einstiegen gehen die fachlichen Vergleiche etwa zur Wertung,
Wirtschaft und bereits geprüften Fortsetzung vor. Bleiben mehrere
Spitzenwege über der Empfehlung, vergleicht
[`fundedTurnTie`](../../../packages/ai/src/simulation/corp-plan-ranking.ts)
die finanzierten Zugenden grundsätzlich ohne erhöhtes Risiko. Es gelten zuerst die
Kriterien von `compareTurnEnds`, dann die freien Credits. Bei weiterem
Gleichstand kommt eine Kartenaktion vor einem einfachen Geldklick.
Zuletzt entscheidet die gebundene Aktionskennung stabil. Der Beleg
`funded_turn` nennt die ursprüngliche Spitze und je Alternative das
entscheidende Merkmal.

**Mehrere gleich gute Agendaeinbauten über der Empfehlung.** Sind alle
führenden Befehle Einbauten des Wertungsplans mit `protected: false`,
kann der Zugplaner zwischen ihnen wählen. Dafür muss jeder die
[Wechselprüfung](../../../packages/ai/src/simulation/corp-plan-ranking.ts)
gegen die bepreiste Empfehlung und alle besten Haltewege der betreffenden
Kopie bestanden haben. Der Vorsprung muss strikt sein. Der Zug muss
vollständig gemessen und die Wertung im nächsten Zug finanziert sein.
Eine höhere Exposition ist nur zulässig, wenn der bereits berechnete
Fortschritt durch frühere Wertung ihre Kosten übersteigt. Neue unmittelbare
Niederlage, siegbringender Diebstahl und höherer erreichbarer Höchstverlust
bleiben gesperrt. Der allgemeine Vergleich darf diese Freigabe weder
erneut wegen fehlender Deckung verwerfen noch aus der bloß angezeigten
Spitze abgelehnter Angebote folgern. Gleiche Befehle zählen einmal.
Die [Gegenproben](../../../packages/ai/src/simulation/meister-contested-tie.native.test.ts)
umfassen zwei Kopien, die Haltewege, einen sofortigen Angriff und einen
Pass. Der historische Vergleich `pre_stage_2` behält seine frühere Wahl.

Liegt die Empfehlung selbst an der Spitze, darf dieser Vergleich nur
einen Geldklick, eine unmittelbare Einnahme oder eine bezahlte zusätzliche
ICE-Schicht zugunsten eines vergleichbaren Zugendes mit mehr freien
Credits verdrängen. Die Schutzpriorität, der besondere Vergleich bei
einer einzigen F&E-Pflicht und der Transfer aus HQ bleiben eigenständig.
Ohne bewertete Referenz gibt es hier keinen Wechsel. Ein unbekannter
Nachzug ist kein gemessenes Zugende.

#### Verteidigung der Zentralen und früher Fortbau

Zwei getrennte Schalter gelten nur in `plan_competition`.

- `centralDefense: true` vergleicht finanzierte ICE-Einbauten innerhalb
  der Verteidigungsaufgabe P3. HQ und F&E müssen beide die belegte
  Gefahrenstufe `material` haben. Die [Verteidigung](../../../packages/ai/src/corp/defense/defense-plan-module.ts)
  darf sie in einer eigenen Variante auch für die weitere Schicht
  verwenden. Beide Wege müssen bei vollständiger Kostenermittlung den
  Zugriff am jeweiligen Ziel verhindern und Reserven erhalten. Ein
  aktiver HQ-Halteauftrag, eine Engine-Auslosung oder abweichende
  Verpflichtungen schließen den Wechsel aus.
- `earlyFort: true` öffnet im Eröffnungszeitraum bis einschließlich
  `turnSerial` 4 eine getrennte Standortprüfung für Decks mit
  `buildTiming: prebuild`. Zweck, Investitionsbudget, Belegung und
  Schutzbedarf bleiben beim Fortmodul. Das [zusätzliche Angebot](../../../packages/ai/src/simulation/corp-early-fort.ts)
  erfordert eine ausführbare Verteidigungsroute sowie einen festen
  aktuellen Aktivierungspreis ohne Agendapunktkosten. Das verfügbare
  Geld muss nach Abzug der Zentralenreserve für Einbau und Aktivierung
  reichen. Es gibt keinen pauschalen Bonus für ein leeres Fort.

Nur beim Wechsel zwischen zwei verschiedenen, im jeweiligen Runner-Fenster
geschützten Zentralen darf eine höhere theoretische Obergrenze bestehen
bleiben, wenn beide Grenzen bereits zum Sieg reichen und die bedingte
Punktexposition strikt sinkt. Die [Rangfolge](../../../packages/ai/src/simulation/corp-plan-ranking.ts)
weist diesen Fall unter `beyondVictory` aus. Die ursprünglichen
Obergrenzen, die Abzüge für mögliche Niederlagen und der erforderliche
lineare Vorsprung gegenüber der bisherigen Wahl bleiben erhalten. Die Ausnahme gilt für
keinen Agendaeinbau und keinen Fortbau.

**Fortsetzung nach einem Zentraleneinbau.** Die [Vorschau](../../../packages/ai/src/plans/corp-position-search.ts)
nutzt das Runner-Fenster nach dem ersten Schritt. Bei gleichem Suchrang
prüft sie den angebotenen Schutz einer noch zugänglichen Zentrale vor
einer weiteren Lage an der bereits geschützten Zentrale. Maßgeblich ist
die gemessene Zugriffschance. Eine vorhandene ICE-Schicht allein belegt
keinen Schutz. Erst ein vom Verteidigungsmodul im projizierten Zustand
zugelassener Einbau belegt den Platz. Eine Ablehnung lässt ihn frei.
Am Zugende zählen erneut der wirksame Schutz und die gemeinsamen
Aktivierungskosten. Es gilt das [gemeinsame Suchbudget](#freie-pläne-gemeinsam-bewerten).

**Schutz nach einer Einnahme.** Erreichen die verfügbaren Credits die
für eine konkrete ICE-Kopie und Zentrale geforderte Summe, prüft H dieses
Ziel vor einem anderen Einbau gleichen Suchrangs. Das gilt auch, wenn die
Einnahme erst im Verlauf des Zuges erreichbar wird. Nach der ersten Runde
über alle Anfänge prüft H im verbleibenden Budget auch den finanzierten
Einbau als letzten Klick. So kann er eine weitere Auszahlung mit dem
Schutz der Zentrale vergleichen. Der Verteidigungsplan prüft die
Fortsetzung in der projizierten Stellung. Das Ergebnis bestimmt weder
die Wahl des ersten Klicks noch die nächste tatsächliche Entscheidung.

**Gleichstand beim Schutz einer Zentrale.** Gehört die bisherige Wahl
zur Spitze, bleibt sie erhalten. Liegen alle Spitzenwege strikt darüber
und schützen sie dieselbe andere Zentrale, vergleicht die Meta-Ebene
ihre vollständigen Zugenden mit
[`compareTurnEnds`](../../../packages/ai/src/plans/corp-position-tie.ts).
Entscheidend sind Punktabstand, ein möglicher Verlust durch Zugriff,
maximale und erwartete Punktausbeute, Wertbarkeit im nächsten Zug,
Reservelücke und Handüberfüllung. Bei weiterhin gleichem Ergebnis zählt
der niedrigere Preis des wirksamen Schutzes an dieser Zentrale.

Gewinnt ein ICE diesen Vergleich, erhält es den Vorrang. Bleiben mehrere
gleichauf, darf der Maestro Bot das Ziel wechseln und dabei das von der
Verteidigung bevorzugte ICE behalten. Dafür muss genau eine der verbliebenen
aktuellen Aktionen dieselbe eigene Karteninstanz binden. Alle verbliebenen
Wege müssen finanziert sein und bei gemeinsamen Aktivierungskosten,
Zugriff auf HQ, F&E und das gefährdetste Fort sowie Wertungsaussicht
im übernächsten Zug übereinstimmen. Fehlen Bindungen oder bleibt
die Zuordnung mehrdeutig, bleibt die bisherige Wahl erhalten. Weder
Kennungen noch die Reihenfolge der Angebote geben den Ausschlag.
Jede so bestimmte Variante durchläuft die Risikoprüfung gegen die
bisherige Wahl. Der [private Bericht](corp-decision-diagnostics.md#gleichstand-und-wiederverwendung)
weist Ziel, ursprüngliche Spitzengruppe und Auswahlgrund aus.

**Die einzige Agenda aus HQ verlagern.** Mit `earlyFort` darf die
[Meta-Ebene](../../../packages/ai/src/plans/corp-strategy-choice.ts)
die allgemeine P3-Verteidigung von HQ mit zwei Wegen vergleichen.

- Das Wertungsmodul hat einen ausführbaren direkten Einbau in ein
  leeres Außenfort mit ICE. Auch der letzte Klick kann genügen.
  Wenn allein die allgemeine HQ-Abwehr den Einbau auf eine Folgeaktion
  beschränkt, prüft die Suche denselben Kopf separat als ersten Schritt
  (`reopenedForReuse`). Die Pflichten bleiben am Angebot erhalten.
- Bei mindestens zwei Klicks kann das Wertungsprojekt eine finanzierte
  P4-Schutzschicht delegieren. Maestro H kann auch im Mittelspiel den
  Neubau mit der Verstärkung eines freien Forts vergleichen.
  Der aktuelle Einbaupreis und alle Aktivierungen gehen in die
  Vorschau ein. Die folgende Agenda benötigt eine frische Auswahl.

Nur die allgemeine Pflicht `priority-band:P3` darf so erfüllt werden.
Ein gebundener Halteauftrag, eine Auslosung, harte Planbindungen und
konkrete Pflichten bleiben maßgeblich. Eine weiche HQ-Fortsetzung wird
nur bei passendem Gegenangebot zum selben Ausgangsbefehl erneut geprüft.
Beim Wechsel zum Wertungsfort muss die Spitzengruppe vor der bisherigen
Wahl liegen. Für die spätere Finanzierung gilt zusätzlich der
[freie Gleichstandsvergleich](#abwehr-bis-zur-wertung).
Der Fortwechsel verlangt einen eindeutig bestimmten Sieger und den
[Nachweis](../../../packages/ai/src/simulation/corp-fort-opportunity.ts)
für genau diese Agenda am gewählten Ort hinter dem zugehörigen ICE.
Ein bereits genutztes Fort muss vorher frei sein und alle bisherigen
ICE-Instanzen behalten. Im projizierten Runner-Fenster müssen alle
erforderlichen Aktivierungen finanzierbar und HQ frei von Agenden sein.
Mit Wertungsvorschau prüft Maestro den Schutz der betroffenen Agenda.
Verbleibende Risiken anderer Ziele gehen in den Vergleich mit der
bisherigen Wahl ein. Ohne diesen Einzelnachweis darf die mehrstufige
Vorschau den Transfer nur bei maximal null erreichbaren Punkten als
gesichert ausweisen. Der Bericht kennzeichnet den Vergleich mit
`hqTransfer`, den Nachweis mit `secured` oder `unproved` und die
Wiederverwendung mit `price.reuse` einschließlich vorhandener und schon
aktiver Schichten. Für die Wiederverwendung gibt es keine Zusatzpunkte.

Nach ICE vor F&E kann die Vorschau den Bau und den anschließenden Einbau
im selben Fort prüfen. Ein konkretes Angebot für ein Wertungsfort erhält
einen eigenen Suchplatz neben dem Schutz von HQ. Reichen die Credits für
beide ICE, den Einbau und die Wertungsreserve, darf dieser Weg zuerst
bis zum Zugende untersucht werden. Bei zwei direkt verfügbaren Einbauten vor HQ und
dem neuen Fort entfällt der mittlere Geldklick in dieser Vorschau
(`opening_installations`). Der letzte Geldklick bleibt vergleichbar.
Das [gemeinsame Budget](#freie-pläne-gemeinsam-bewerten) und die erneute Wahl nach jeder
Aktion gelten weiter.

Bei freier Wahl von H ohne Agenda in HQ oder im Spiel prüft die
[Fortrechnung](../../../packages/ai/src/simulation/corp-fort-opportunity.ts)
eine Gelegenheit zu Beginn des Vergleichs und an jedem erreichten Ende.
Nach der Eröffnung gilt das für Decks mit `buildTiming: prebuild`.
Die [Standortprüfung](#3-corpestablish_scoring_remote) unterscheidet
einen freien Platz vom möglichen Austausch. Für jeden geschützten
Ort bleiben Zeitgewinn und gemeinsame Abwehrkosten erhalten. Für einen
abgewiesenen Ort bleibt der Grund samt belegten Kosten erhalten.
Die [Einbauprüfung](../../../packages/ai/src/plans/corp-installation-review.ts)
und der native Verlauf liefern Karte und Ziel. Bei `new_remote` muss
die Karte am tatsächlich entstandenen Fort liegen. Bei einem vorhandenen
Fort zählen die dort nachgewiesenen ICE-Instanzen. Der ursprüngliche
Plan und die bloße Übereinstimmung der Fortnummer genügen dafür nicht.

Die [Schutzprüfung](../../../packages/ai/src/simulation/corp-fort-window.ts)
fragt Defense nach einer gemeinsamen Rechnung für die beanspruchten
Zentralen und das jeweilige Fort. Auch vor einem leeren HQ kostet
beanspruchter Schutz Credits. Ein Rabatt setzt die Aktivierung voraus.
Ein belegter Platz steht für die nächste Agenda erst nach nachgewiesener
Freigabe zur Verfügung. Beim Austausch sind die Kosten, Stärken und
Zugriffsmöglichkeiten im aktuellen Zustand maßgeblich.

Die [gemeinsame Rechnung](corp-decision-diagnostics.md#früher-fortbau-und-ice-nachschub)
verwendet höchstens eine frühere Nutzung. Ein bereits bewertetes Projekt
bleibt außen vor. Mehrere freie Forts liefern Alternativen für denselben
Klick. Knappheit durch verbautes ICE entsteht beim Bau. Ist ausschließlich
der Bedarf einer zweiten Agenda zu bewerten und kein ICE in HQ verblieben,
besteht das relevante Ereignis aus zwei Agendaziehungen ohne Zurücklegen.
Die [gemeinsame Knappheitsrechnung](../../../packages/ai/src/simulation/corp-fort-value.ts)
benötigt dann keine Schätzung der Ersatz-ICE im Restbestand. Deren unbekannte
Wirkung bleibt unbekannt; bei anderen Bedarfen oder gehaltenem ICE bleibt die
vollständige Prüfung erforderlich. Eine vorhandene
Gelegenheit kann erhalten bleiben, früher erreichbar werden oder entfallen.
Die [Gegenproben](projekt-meister.md#fortbau-und-freie-fortsetzung-in-etappe-2)
trennen diese Fälle vom fehlenden Nachweis.

#### Wertung und Schutz im selben Zug

Bei einer durch die Engine belegten sofortigen Wertung trennt Maestro
die Ausgaben bis zum Abschluss vom verfügbaren Geld danach. Beträge
aus einer nachfolgenden Auswahl dürfen keinen früheren Schritt decken.
Die [Wertung](../../../packages/ai/src/corp/score/score-reserve-restoration.ts)
fordert für eine mögliche Rückgabe von Agenden die
[gemeinsame Rechnung](../../../packages/ai/src/corp/defense/score-shuffle-protection.ts)
der Verteidigung an. Diese vergleicht den Verzicht und die erreichbaren
Punktekombinationen anhand der bekannten Bestände in HQ und F&E.
Bei gleichem Punktbestand vertritt eine Gruppe die gleich teuren
Möglichkeiten. Die Reihenfolge nach dem Mischen bleibt unbekannt.
Der Anspruch auf Abwehr und der verbliebene Betrag werden gemeinsam
ausgewiesen. Eine bezahlbare Erschwernis garantiert keinen Stopp.

Die [Auswahl nach der Wertung](../../../packages/ai/src/corp/score/score-choice-continuation.ts)
prüft im aktuellen Angebot die zulässigen Kopien, die Bindungen der
Handplanung und den tatsächlichen Kassenstand erneut. Eine gedeckte
Wertung mit weniger Orten für einen siegbringenden Zugriff geht einer
gleich hohen Wertung mit bloßem Verzicht auf eine Erschwernis vor.

Für einen sonst gesperrten Abschluss kann Maestro den
[Verzicht auf eine Verteuerung](../../../packages/ai/src/corp/defense/score-open-tax.ts)
gegen Nachzug abwägen. Dazu müssen die sofortige Wertung vollständig
bezahlt und die harte Reserve null sein. Alle betroffenen Ansprüche
dürfen den Run nur verteuern. Auch bei voller Abwehr am jeweiligen
Ort muss der Runner zweimal den höchsten belegten Preis bezahlen
können. Zwei Run-Klicks und die öffentliche Vorbereitung teilen sich
ein Budget. Temporäre Guthaben tragen diesen Nachweis nicht. Offene
Schutzwirkung, ein möglicher Stopp oder ein verbrauchter Brecher
schließen diese Ausnahme aus. Der Nachweis erteilt keine Zusage für
das Überleben bis zum nächsten Zug.

#### Bezahlbare Schutzvarianten

H nutzt in der freien Zugplanung und für den freiwilligen Rez am
Zugende denselben [Vergleich](../../../packages/ai/src/simulation/corp-funded-window.ts).
Defense prüft bei bis zu sieben inaktiven ICE jede erlaubte Teilmenge
einschließlich des Verzichts. Das gilt bei einer gemeinsamen Deckungslücke
und auch dann, wenn der uneingeschränkte Schutz eine oder mehrere
bezahlbare Aktivierungen vorsieht. Ein kostenloser Rez zählt mit.
Bei der privaten Vorschau mit konkret bestimmtem Abwurf und ohne
installierte Agenda beschränkt sich die Auswahl auf die physischen
Zugangswege zu den verbleibenden Agenden. Dazu gehören auch Wege über
andere Server. Ein leeres Fort ohne solchen Zugang verbraucht hierfür
keinen Platz. Ändert sich die Belegung, wird die Auswahl neu bestimmt.
Die Erlaubnis gibt keinen Rez vor. Jede Variante weist gemeinsam aus,
welche ICE an welchen Orten wie viel kosten, wo Zugriff möglich bleibt,
ob ein Spielverlust droht und welchen Wertungstermin das Restgeld trägt.
Gleich bezahlte Kombinationen mit identischen Risikodaten zählen einmal.
Für dieselbe Rechnung bleibt die weitergehende Erlaubnis erhalten, damit
die spätere Prüfung eines freien Forts dessen ICE weiterhin nutzen kann.

Bei gemeinsamer Deckungslücke treten die bezahlbaren Varianten an.
Bei voller Deckung reicht der Geldvorteil allein für einen Verzicht nicht.
Auch ein überwindbares ICE kann den Run verteuern. Eine günstigere
Variante darf dann mit der vollen Abwehr konkurrieren, wenn sie den
sonst verfehlten Termin der besten Wertung im nächsten Zug finanziert.
Die [Wertung](../../../packages/ai/src/simulation/corp-score-windows.ts)
bestätigt die nötigen Credits anhand der aktuellen Fortsetzung für
dieselbe Kopie, denselben Ort, dieselbe Zustandsversion und denselben
Restfortschritt. Eine Zeitsperre oder zusätzliche Kosten nach der Wertung
schließen diese Freigabe aus. Am Wertungsort muss der Zugriff verhindert
sein. Es darf kein unmittelbarer Spielverlust drohen. Weder die Obergrenze
noch der bedingte Punktverlust noch eine einzelne Zugriffswahrscheinlichkeit
dürfen steigen. Die übrigen Rechnungen bleiben mit `competing: false`
sichtbar. Eine ausgewiesene `scoreReserve` allein belegt keinen Schutz.

Die Suche übernimmt eine Variante je Stellung. Der spätere Vergleich des
Wertungstermins und eines freien Forts für eine Agenda in HQ verwendet
dieselben zulässigen Quellen. Nach einer Aktion mit zusätzlichen Klicks
zählt der abgeschlossene Verlauf. Unterschiedliche Schutzbudgets gehen
auch am letzten Klick in den gemeinsamen Vergleich der Zugenden ein.

Innerhalb [einer Aufzählung](../../../packages/ai/src/corp/defense/corp-agenda-window-alternatives.ts)
stehen Brett, Wertungsreserve, Mittel der Corp und die sichtbaren
Vorbereitungsmöglichkeiten des Runners fest. Für die
[lokale Schutzrechnung](../../../packages/ai/src/corp/defense/corp-agenda-window-risk.ts)
zählen nur die erlaubten ICE des angegriffenen Forts. Bei gleichem Fort,
Vorbereitungsaufwand, verfügbarem Geld, Restaktionen und Bedarf an
Zugriffswegen darf Defense das Ergebnis einschließlich Belegen und
Zahlungswegen wiederverwenden. Offene Ergebnisse bleiben offen.
Für jede Teilmenge stellt Defense die gemeinsamen Kosten und Zugriffe
erneut zusammen. Eine neue Aufzählung beginnt für diese Rechnungen
mit leerem Speicher, auch wenn die Zustandsversion gleich ist.

Innerhalb eines Strategievergleichs darf Defense die darunterliegende
[Berechnung eines einzelnen Runs](../../../packages/ai/src/runtime/corp-score-protection-assessment.ts)
für vollständig gleiche Eingaben wiederverwenden. Dazu gehören die gesamte
geordnete ICE-Folge mit ihren Engine-Auskünften, der Inhalt des Forts,
das sichtbare Rig, Vorbereitungen, Zahlungsquellen, Restaktionen und
die geforderte Wahrscheinlichkeit. Wer mögliche weitere Runs bewertet,
erhält auch die Zahlungswege oder die ausgewiesene Unsicherheit in seinem
eigenen Nachweis. Die Berechnung kennt keine Freigabe für einen Rez.
Jede Teilmenge braucht weiterhin eine eigene Finanzierungsprüfung.
Eine verschachtelte Entscheidung hat ihren eigenen Geltungsbereich.

Die [Eingabe für einen Agendaeinbau](../../../packages/ai/src/runtime/corp-agenda-risk-quote-input.ts)
fragt die legalen Einbauorte [gemeinsam bei der Engine](../engine/README.md#aufwand-je-aktion)
ab. Jede Auskunft bleibt an das konkrete Angebot gebunden. Bis zur
[Sichtprüfung](../../../packages/ai/src/input-dto/legal-action-payload.ts)
bleiben die Daten typisiert. Für native und gespeicherte Auskünfte gelten
dieselben Prüfungen von Aktion, Zustandsversion, Agenda, Ziel und
Runner-Fenster. Zwei konkurrierende Quellen am selben Angebot sind
unzulässig. Ausschließlich die gefilterte Auskunft gelangt als JSON
an den Planer. Feldreihenfolge und Planungsfingerabdruck bleiben erhalten.

Wenn Score für einen alternativen Standort oder eine umstrittene
Wertung erneut Projekte ermittelt, gilt derselbe [Schutz nach dem Einbau](../../../packages/ai/src/corp/defense/agenda-install-risk-projection.ts)
nur für dieselbe Eingabe, denselben geprüften Einbau, dieselbe Reserve,
Finanzierungsfrist und Risikogrenze. Der [Vergleich mit HQ](../../../packages/ai/src/corp/score/score-agenda-window-comparison.ts)
darf die Zugriffsbewertung für genau das erreichte Runnerfenster und
die dafür gebundenen Credits erneut lesen. Eine angeforderte Aufzeichnung
erhebt ihre Zugriffswege zu diesem Einbau weiterhin selbst. Die Wahl der
Pläne, ihrer Zuständigkeiten und der nächsten Handlung bleibt offen.

Bleiben nach einer Einnahme mindestens zwei Klicks, sind zwei ICE
bekannt und droht bei offenem F&E ein Verlust, darf die Suche die
Verteidigung zu bisher nicht angebotenen Schichten vor F&E neu befragen.
Jeder Schritt braucht die Freigabe am projizierten Brett. Bereits
angebotene Einbauten behalten ihre Reihenfolge und der Vergleich bleibt
an das gemeinsame Suchbudget gebunden.

Bei ungeklärtem Schutz oder Preis, zweckgebundenen Rez-Mitteln,
ausstehender Zahlung zum Zugende oder mehr als sieben Quellen gibt es
keine solche Neuverteilung. Eine belegte Gesamtrechnung bleibt nutzbar.
Fehlende Deckung oder fehlendes Wissen bleiben ausgewiesen. Im Run
entscheiden beide Bots an der aktuellen Engine-Aktion neu. Oldboys
Planauswahl und die Engine-Freigaben bleiben unverändert.

#### Freier Nachzug gegen Grundgeld

[Hand und Agenden](../../../packages/ai/src/corp/hand-management/independent-draw.ts)
liefert für Maestro einen aktuell ausführbaren Grundnachzug mit verbleibenden
Klicks, Handlimit, Pflichtziehreserve, bekanntem Restbestand, bezahlbaren
Einnahmen und HQ-Risiko. Die Schätzung beschreibt zwei Klicks. Jede
bezahlbare, unbedingt wirkende Soforteinnahme zählt netto. Für die
übrigen Karten ist ein normaler Geldklick die bedingte Annahme. Der
Plan liefert weder eine Präferenz noch einen Vorsprung gegenüber einem
anderen Plan. Neben dem unabhängigen Angebot erhält Maestro dieselbe
[Handauskunft](#handauskunft-für-freie-entscheidungen) auch bei einem
Grundnachzug der Verteidigung oder der gezielten Suche. Entscheidend für
den Vergleich mit Geld sind die freien Klicks und Pflichten. Oldboys
Vorrangregeln bleiben unverändert.

Der [gemeinsame Vergleich](../../../packages/ai/src/simulation/corp-hand-outlook.ts)
prüft diesen wirtschaftlichen Vorteil nur bei freien Angeboten mit
gleichen Pflichten und einer vollständig gemessenen Folge aus mindestens
zwei ungebundenen Geldklicks als Referenz. Auch wenn nur dieser Geldweg
messbar ist, kann der geschätzte Nachzug mit ihm konkurrieren. Die
zwei ersten tatsächlichen Geldeingänge bestimmen die Vergleichsgröße.
Bei einem Fehltreffer müssen die finanzierte Abwehr und ein gemessener
Bedarf gedeckt bleiben. Offenes HQ-Risiko, ein zusätzlicher Abwurf,
eine bessere gemessene Stellung oder ein gleich bewerteter Weg mit
geringerem Punkteverlust schließen diesen Geldvergleich aus.

Maestro verlangt einen strikten Vorsprung vor Grundgeld zuzüglich des
höchsten belegten bedingten Mehrertrags unter den gleich bewerteten
Wegen. Bei Gleichstand bleibt die reguläre Wahl. Das ist eine
wirtschaftliche Abwägung zwischen bedingten Erträgen mit unterschiedlichen
Fristen. Eine Kampagne kann vorher verloren gehen. Die Rechnung schreibt
weder eine Auszahlung noch eine künftige Kartenaktion fest. Nach dem
Ziehen bindet die Planung die nächste Aktion aus der neuen Sicht.

#### Handplatz und frühes Ziehen

Bei mindestens drei Klicks, voller oder übervoller Hand ohne Agenda,
mindestens zwei bekannten ICE und legalem Ziehen und Geldnehmen gilt
für die unabhängige Konkurrenz `max(24, 5 × Vergleichsplätze)`. Nach der
ersten Runde und dem Abschluss finanzierter Abwehrwege zieht die Suche
die Geldfolgen freier zentraler ICE-Einbauten vor, sofern die ganze
Gruppe in das Restbudget passt. Jeder Schritt verbraucht eine Projektion.
Ein anderer Anbieter desselben Befehls erzeugt keinen weiteren Anfang.

Der [Handvergleich](../../../packages/ai/src/simulation/corp-hand-outlook.ts)
verwendet im freien Vergleich den
[abgeglichenen Restbestand](../../../packages/ai/src/corp/hand-management/stock-draw-terms.ts)
ohne Kartenreihenfolge. Der spezielle Vergleich der Ziehreihenfolge bei
einem ICE bleibt vorrangig. Für eine bedingte Alternative ersetzt ein
früher Basisnachzug oder eine verlässlich berechnete Ziehoperation einen
Geldklick eines belegten Zugendes. Die Rechnung zieht die Kosten ab und
berücksichtigt eine feste gleichzeitige Gutschrift einmal. Weitere
Kartenwirkungen, ein Ziehersatz oder eine Rückführung bleiben außerhalb
dieser Rechnung. Die übrigen Schritte bestehen aus Grundgeld, kostenlosen
Einbauten und gegebenenfalls einer belegten Soforteinnahme. Das gemessene
HQ muss zur Rechnung passen. Pflichtziehung, Abwehr und eine im Zugende
finanzierte Wertung mit einer gehaltenen Operation müssen gedeckt bleiben.
Gleiche Hand-, Geld- und Wertparameter brauchen nur eine Rechnung.

Der Abwurf zählt nach den verbliebenen Einbauten. Höchstens ein weiterer
Geldklick kann einer gezogenen, bezahlbaren Soforteinnahme weichen.
Die Schätzung verwendet Ziehen ohne Zurücklegen und berücksichtigt
gemeinsam gezogene Agenden. Bei einfachem HQ-Zugriff gilt die Zahl der
Runner-Klicks als Obergrenze. Nur ein belegter Stopp durch bereits aktives
ICE kann den Zugriff auf null senken. Ein bedingter Wechsel verlangt
einen eindeutigen Vorsprung vor allen gemessenen Enden, einen positiven
Nutzungseffekt und keinen nötigen Abwurf. Eine mögliche Gewinnsumme im
gezogenen Paket sperrt den Wechsel, außer der Geldweg deckt HQ auch nach
dem Tausch und ein offensiver Fortnutzen ist belegt. Ist die Empfehlung
selbst ein Nachzug, muss der geschützte Wechsel zusätzlich jede andere
bewertete Ziehalternative schlagen. Bei einer offenen Ziehbewertung
bleibt die Empfehlung außerhalb des unten beschriebenen freien
Vergleichs der generischen Abwehrsuche bestehen. Nach dem Aufdecken wird neu entschieden.

Bei bereits gehaltener Agenda gelten engere Nachweise für den Vergleich.
Er verlangt gedecktes F&E und einen belegten einfachen oder geschlossenen
HQ-Zugriff. Die gehaltenen Punkte senken die noch gefährliche Paketsumme.
Die Exposition des gemessenen Ausgangswegs wird ersetzt. Eine feste
kostenlose Soforteinnahme am Anfang darf zum belegten Weg gehören.
Die Alternative muss den gewählten Schutz weiter finanzieren können.
Ein zusätzliches, nach gedrucktem Preis bezahlbares ICE mit Stoppwirkung
gegen das sichtbare Rig kann einen Abwurf vermeiden. Nur ein weiterer
freier Geldklick darf dafür entfallen. Ein Paket mit bereits genutzter
Einnahme erhält diesen Vorteil kein zweites Mal. Der Einbau bleibt eine
Schätzung ohne zugesicherten Schutz. Wenn die ursprüngliche Empfehlung
selbst ein solcher Nachzug ist, darf ein eindeutiger gemessener Sieger
sie ablösen. Er muss alle betrachteten Nachzüge mit Preis übertreffen,
F&E schützen und darf das geprüfte Risiko nicht erhöhen. Bei fehlender
Schätzung gilt für die allgemeine Abwehrsuche der folgende Vergleich.

**Suche nach zentralem ICE.** Bei Maestro H darf eine alleinige freie
P2-Suche für HQ oder F&E auch ohne gemischten Agendastau gegen gemessene
Zugenden antreten. Konkurriert genau eine legale P2-Entwicklung des
Wertungsmoduls mit dieser Suche, bleibt der Vergleich auch mit aktivem,
frei überprüfbarem Plan offen. Gegen einen unbepreisten Nachzug braucht
der Marker ein eigenes geschütztes Fenster im nächsten Zug. Dafür darf
die Folge bei nur einer installierten Agenda ausschließlich Entwicklung
und Grundgeld enthalten. Höchstverlust und Exposition dürfen gegenüber
keiner gemessenen Alternative steigen. Bindende Fortsetzungen, konkrete
Pflichten und weitere dringende Aufträge behalten ihren Vorrang.
Grundziehen und Ziehoperationen desselben Abwehrauftrags zählen dabei
als ein Bedarf. Erreichen ausschließlich der direkte Entwicklungsweg
und seine Varianten mit freiwilligem Rez denselben geschützten Termin,
kann der direkte Weg bei mindestens gleichem Restgeld übernehmen.
Der Nachweis gilt nur bei einer einzigen installierten Agenda und ohne
eigenen Preis für die Suche.

**Schutzsuche für eine Agenda.** Im freien Vergleich von Maestro H kann
eine geschützte Wertung einen solchen unbepreisten Nachzug ablösen.
Dafür muss die Suche an der Informationsgrenze enden. Der vollständige
Konkurrenzweg braucht ein eigenes Projekt, einen finanzierten Termin
und keinen belegten Zugriff auf diese Agenda, im zweiten Folgezug
auch nach Ansparen des Runners. Höchstverlust und Exposition dürfen
gegenüber der Ausgangslage nicht steigen. Bei Gleichstand kann der
eindeutige direkte Agendaeinbau vorziehen, wenn alle führenden Wege
denselben Termin, Punktwert und dieselbe Abwehrreserve erreichen
und kein gleichauf liegender Weg das Risiko senkt. Die Prüfung
verwendet keine hypothetisch gezogene Karte.

**Zusätzliche Schicht am Wertungsfort.** Bei zwei gemessenen Zugenden
mit derselben einzelnen Agenda am selben Ort vergleicht H den
früheren Termin mit einem um eine ICE-Schicht verstärkten späteren
Termin. Die Zugriffsgrenze, der Preis der Gesamtgefahr und die Änderung
der gemeinsamen Rezreserve bleiben getrennt. Ist die frühere Wertung
ebenso geschützt und die Gesamtgefahr höchstens gleich, darf die
Prämie für den späteren Abbau eines Agendastaus den üblichen Abstand
der beiden Termine nicht verkleinern. Nur der fehlende Anteil mindert
diese Prämie. Der vorhandene Risiko- und Terminpreis bleibt erhalten.

Beim gleichen geschützten Termin im nächsten Zug kann ein bezahlter
Zusatzklick einen Marker vorziehen. H vergleicht die Restmittel nach
den ausstehenden Markern bei gleicher Agenda, gleichem Ort, denselben
ICE und gleicher gemeinsamer Reserve. Der zusätzliche Abzug ist durch
den tatsächlichen Preis der Operation begrenzt. Bereits eingepreiste
Liquiditätsverluste werden abgezogen. Diese Rechnung gilt nur, wenn
der Weg ohne diese Ausgabe ebenfalls finanziert ist und das gemessene
Risiko nicht erhöht. Die [Kontrollstellung](projekt-meister.md#kontrollstellungen)
trennt diesen Fall vom früheren Wertungstermin durch die Zusatzaktion.

**Allgemeine Suche ohne eigenen Preis.**
Ohne eigenen Preis kann die Empfehlung einem eindeutigen belegten
Sieger weichen. Neue unmittelbare Niederlage, unbelegter HQ-Transfer
und unfinanzierter Agendaeinbau bleiben gesperrt. Ein ungeschützter
Versuch braucht zusätzlich ein finanziertes nächstes Wertungsfenster,
einen für sich nicht siegreichen Diebstahl und keinen Risikoanstieg.
Ein Gleichstand löst allein keinen Wechsel aus. Würde der Nachzug
allerdings einen nötigen Geldklick verbrauchen, kann der gleichauf
liegende finanzierte Vergleichsweg ohne zusätzliche Gefahr übernehmen.

Bei unmittelbarer zentraler Gefahr schätzt
[die ICE-Suche](../../../packages/ai/src/simulation/corp-ice-search.ts)
den Tausch eines von zwei abschließenden Geldklicks gegen eine Basiskarte.
Davor ist höchstens ein kostenloser Einbau an anderer Stelle zulässig.
Ein passender Treffer kann den zweiten Geldklick für den Einbau verwenden.
Die Rechnung trennt alle ICE, allein gegen das sichtbare Rig wirksame
Exemplare und nach Einbauuntergrenze, gedrucktem Rez und gemeinsamer
Abwehrreserve bezahlbare Exemplare. Sie berücksichtigt Handüberlauf,
weitere Agendapunkte im HQ und eine mögliche Finanzierungslücke. Kein
Zugriff auf die Kartenreihenfolge. Der Vorteil umfasst höchstens den
angesetzten Zugriff und einen vermiedenen Abwurf. Die Suchschätzung
entfernt keine Sieggefahr. Ohne geeigneten Vergleichsweg bleibt sie offen.
Die ICE-Suche kann einen bereits bewerteten Plan nur überholen, wenn
sie auf dem eindeutig besten Vergleichsweg aufbaut und mehr Wert hat. Dafür müssen
alle gemessenen Wege die unmittelbare Gefahr behalten. Es darf kein
nächstes Wertungsfenster, kein notwendiger Abwurf und keine zusätzliche
zugängliche Agenda aus dem Nachzug vorliegen. Andere bepreiste Nachzüge
haben ihren eigenen Vergleich.

Bei einer unbepreisten allgemeinen ICE-Suche kann `completed_score`
einen Gleichstand auflösen. Alle führenden Wege müssen noch vor dem
Runner mit einer tatsächlichen Wertung enden, dieselben Punkte und
Geldreserven erreichen und dasselbe nicht spielentscheidende Risiko
tragen. Keine gemessene Alternative darf Maximum oder Exposition senken.
Genau ein Einstieg mit Grundgeld hält dann den Einbauort offen.
Die [Prüfung der Entscheidung](../../../packages/ai/src/simulation/corp-plan-comparison-explanation.ts)
berechnet den Vergleich aus den vollständigen Folgen erneut.

Im freien H-Vergleich mit Wertungshorizont wird bei akuter Sieggefahr
der Punktpreis auf die noch zum Sieg fehlenden Punkte begrenzt. Das
ergibt eine Obergrenze für den mittleren wirksamen Verlust. Maximum,
ungekürzte Exposition und der eigene Preis für die unmittelbare
Sieggefahr bleiben getrennt. Das Modell kennt keine Wahrscheinlichkeit,
mit der ein Mensch diesen Angriff wählen würde.

Bei drei Geldklicks als Vergleichsweg kann H einen Nachzug mit zwei
Einbauten schätzen. Derzeit gilt das für eine einzelne Agenda, kein
gehaltenes ICE, eine bekannte F&E-Schicht, keine weiteren Fortprojekte
und keine sichtbaren Programme. Maßgeblich sind der gedruckte ICE-Preis,
der sichtbare Stopp, die gemeinsame Reserve und die Frist nach beiden
Aktivierungen. Das Modell zählt je Paket das günstigste passende ICE
und trennt Handplatz, Exposition und Wertungstempo. Erst nach dem Ziehen
prüfen die Fachmodule die wirklichen Angebote. Beim letzten Klick darf
ein voll geschützter Agendaeinbau gegen die sicherste bezahlbare
Verteidigung beim Warten antreten. Ungeklärte Alternativen sperren
diesen Vergleich.

Die Vorbereitung von HQ kann einen mit der Trefferchance gewichteten Klick
beitragen, wenn das erste ICE dort nach einem Rez den sichtbaren Angriff
stoppt, F&E gedeckt bleibt und die eingesparte Handkarte im Folgezug
genau einen Abwurf vermeidet. Dazu müssen Pflichtzug, gehaltene
Ziehoperation, freie Klicks, weitere Einbaumöglichkeiten und passende
Einnahmen zusammenpassen. Die Schätzung setzt verfügbare Barmittel ohne
vorherigen Rez voraus. Die Finanzierungslücke nach der Abwehr bleibt
getrennt sichtbar. Zwei gleichwertige Spitzenwege mit demselben ICE und
einem Geldklick dürfen gemeinsam die schlechtere Referenz verdrängen.
H beginnt dann mit dem Einbau.

#### Offene Forts und späte Aktivierung

Bei freier Wahl von H prüft [die Standortbewertung](../../../packages/ai/src/corp/defense/root-placement-value.ts)
den verdeckten Einbau als eigenen Zugabschluss. Die Vorschau bindet einen
möglichen Rez an dieselbe Karte im entstandenen Fort. Für die spätere
Aktivierung werden heute weder Credits ausgegeben noch Einnahmen gebucht.
Für die zusätzliche Vorschau muss nach der vollständigen Suche genug
Budget für alle betroffenen Einbauten bleiben. Jeder erhält höchstens eine
weitere Projektion. Bei einem Teilvergleich unterbleibt diese Prüfung.
Der Aufwand für einen Trash berücksichtigt finanzierbaren Schutz, allgemeine
Runner-Credits und nötige Geldklicks. Gebundene Brechermittel sind kein
Geld für den Trash.

Bei gleicher Spitzenbewertung und gleichen Zugriffsgrenzen darf genau
eine besser geschützte oder aufwendiger zu entfernende Alternative die
leicht entsorgbare Empfehlung ersetzen. Sie muss bei höchstens gleichen
Kosten dieselbe Karte besser platzieren oder eine belegte rentable
Auszahlung ermöglichen. Ein für die Wertung reservierter Platz scheidet
für diesen Wechsel aus. Ein möglicher Rückgang der Agendagefahr durch
passiven Schutz hat Vorrang. Ungeklärte Schutzwirkung reicht für den
Wechsel nicht aus. Bei derselben passiven Karte zählt der kleinere
belegte Brecheraufwand vor und nach ihrer Aktivierung. Wenn er vorher null
ist, zählt der Aufwand nach der Aktivierung als bedingter Vorteil, sofern
die Karte das ICE am Ziel tatsächlich verändert, dessen Rez aus der
Restkasse nach der Agendaabwehr bezahlbar ist und der Brecheraufwand
mindestens diesen Rez kostet. Der Einbau darf den Schutz der Agenden
nach Aktivierung nicht verschlechtern. Bei gleichen
Brecherkosten entscheidet der geringere erforderliche Rez-Aufwand.

[Defense](../../../packages/ai/src/corp/defense/optional-root-rez.ts)
vergleicht nach dem letzten Klick freiwillige Aktivierungen mit dem
legalen Zugende. Aufschub betrifft nur reine passive ICE-Modifikatoren,
die der Runner sofort günstig entfernen kann. Der Vergleich verlangt
vollständige Preise und eine ungebundene Abwehrempfehlung. Bereits
aktiviertes ICE kostet keinen weiteren Rez. Für jede durch den Rabatt
bezahlbare verdeckte Schicht muss auch der volle Einzelpreis samt
Aktivierung finanzierbar sein. Eine selbst mit Rabatt unbezahlbare
Schicht begründet keinen vorzeitigen Kauf. Bei verbessertem Schutz
durch eine spätere Aktivierung muss die gemeinsame Reserve reichen,
der Runner darf dadurch keine neue unmittelbare Gewinnmöglichkeit
erhalten und der Rabatt muss mindestens die Aktivierung decken.
Bei bereits kostenlosen verdeckten Schichten muss derselbe erfolgreiche
Durchgang zum selben Preis belegt sein. Maestro H und Oldboy H prüfen
den Aufschub in ihrem jeweiligen Planverfahren. Pflichten bleiben bestehen.
Beim Anlaufen des ICE kann eine eindeutig passende Vorbereitung vor
dem bereits geprüften ICE-Rez erfolgen, auch wenn der Rabatt das ICE
kostenlos macht und beide Zahlungen zusammen den alten Preis ergeben.
Danach führt wieder das aktuelle Engine-Angebot. Am Server selbst ist die
passive Verstärkung für bereits passierte Schichten zu spät.

#### Vorbereitetes Wertungsfort nach der Eröffnung

Bei freier Wahl von Maestro H kann ein heute eingebautes ICE genau den
Klick sparen, den eine bekannte Agenda aus HQ später zur Wertung braucht.
[Die Stellungsprüfung](../../../packages/ai/src/simulation/corp-fort-opportunity.ts)
ordnet das ICE dem tatsächlich entstandenen Fort mit freiem Platz zu. Sie setzt ein
einziges Agendaprojekt, einen abgeschlossenen Zugentwurf und eine belegte
Schutzwirkung voraus. Ein bereits ausreichend geschütztes freies Fort,
offene Schutzfragen oder eine eigene Wertungsvorschau schließen die
zusätzliche Entscheidung über den Termin aus.

Der Vergleich für den letzten Klick und die allgemeine Zugbewertung
verwenden dieselben [bedingten Termine](corp-decision-diagnostics.md#termin-eines-vorbereiteten-wertungsforts).
Der Einbau heute muss gegenüber einem späteren Bau selbst bei Angriff auf
das belegte Fort Zeit gewinnen. Bei Gleichstand mit der bisherigen Wahl
ohne akute Punktgefahr muss genau ein Standort unter allen betrachteten
Antworten mindestens so früh und bei mehreren geeigneten Standorten
mindestens einmal früher werten als jeder andere. HQ vor dem Transfer und
F&E müssen gedeckt sein. Ein Geldüberschuss allein entscheidet nichts.
Der Vergleich verändert weder Punkte noch Schutzprioritäten. Die Corp
entscheidet nach jedem Schritt anhand der dann gültigen Lage neu.

#### Auswahl von ICE und Wertungsfort

Die [Verteidigung](../../../packages/ai/src/corp/defense/defense-plan-module.ts)
stellt für den Versuch weitere einzeln ausführbare Installationen aus
ihren geprüften Signalen zusammen. Ein Auftrag zum Aufbau eines Forts
darf auch eine von der Engine bepreiste erste Schicht anbieten. Deren
Wert als Aufbau und ein bereits finanzierter Schutz sind getrennte
Eigenschaften. Das [Wertungsfort](../../../packages/ai/src/corp/scoring-remote/scoring-remote-signals.ts)
kann einen ungebundenen Standort mit einem freien, als nutzbar bestätigten
Fort oder einem Neubau vergleichen. Voraussetzung ist ein offenes
Investitionsfenster. Ein Ortswechsel ist ausgeschlossen, wenn das Fort
für eine Agenda reserviert oder nach dem Neubau gerade erst zugeordnet
worden ist. Auch eine ungeklärte Belegbarkeit sperrt den Wechsel.

Der [Planer](../../../packages/ai/src/plans/corp-turn-planner-shadow.ts)
prüft jede zusätzliche Variante mit eigener Zuordnung zu Ziel und Bedarf,
Priorität, Finanzierung, aktueller Aktionsabdeckung und Zugsuche. Der
ursprüngliche Vorschlag behält sein Suchbudget. Erst wenn die Fortsetzung
des bisherigen Plans ausscheidet, darf der Bewerter eine andere Variante
auswählen. Deren Portfolio, Aktionsbindung und Entscheidungsprotokoll
müssen zusammen übernommen werden. Die Felder `additionalDefense` und
`alternativeSite` liegen nur im internen Nachweis. Sie kennzeichnen die
Herkunft eines Angebots und sind keine Merkmale des Bewerters.

#### Vertrag für zusätzliche Planvarianten

Für weitere Module gilt in der gemeinsamen Versuchsauswahl dieselbe
Schnittstelle. Das Fachmodul liefert über `discover`, `assess` und
`materialize` ausführbare Wege. Der Planer bildet daraus mit
[`describeStrategyLine`](../../../packages/ai/src/plans/corp-strategic-offers.ts)
die bewertbare `option` vom Typ `CorpStrategicOffer` und separat die
interne `binding` für die Ausführung.

| Teil | Inhalt |
| --- | --- |
| Ziel und Ausführung | `role`, `provider`, `site` und `investment` unterscheiden Hauptaufgabe, ausführendes Modul, Ort und ersten Schritt. |
| Kosten und Folge | `immediate`, bei ICE `installation` und `forecast` beschreiben Kosten, bekannte Folgeschritte, verbleibende Mittel, Reserven und die Grenze der Vorschau. |
| Interne Bindung | `binding` hält Kandidat, Linie, Auftrag, ausführende Instanz, Bedarf, Aktion, Ort und projizierte Schritte für den Vollzug fest. Diese IDs bleiben außerhalb der Bewertung. |

Ein zusätzlicher Weg durchläuft dieselbe Prioritäts-, Verpflichtungs-
und Zugrestprüfung. Die bestehende Referenz bleibt separat ausführbar.
Bei gleichem Erstbefehl bündelt der aktuelle Portfoliovergleich die Wege
weiterhin. Verschiedene spätere Absichten sind damit nur eingeschränkt
vergleichbar.

**Verteidigung als erstes Beispiel.** Im Simulator aktiviert
`defenseVariants: true` bei `mode: "evaluate"`, `scope: "portfolio"` und
der vollständigen `earlyDefense`-Konfiguration die erweiterte Auswahl.
Die Referenz prüft in den ersten drei Corp-Zügen den günstigsten
zusätzlichen Stopp je gefährdeter Zentrale. Die Erweiterung behält
alle einzeln qualifizierten Stopps für HQ und F&E auch in späteren
Zügen. Sie verlangt eine bekannte Zuteilung und Hinweise auf Druck
(erwarteter Agendaverlust, Mehrfachzugriff oder kürzlicher Zugriff).
Terminale Gefahr bleibt der dringlichen Verteidigung vorbehalten.
Die [Schichtprüfung](../../../packages/ai/src/corp/defense/ice-layer-review.ts)
prüft Einbau, Rez-Preis, Wertungsbudget und Eignung der Position.
Die Beträge gelten je Alternative. Sie belegen weder einen garantierten
Stopp noch die gleichzeitige Finanzierbarkeit aller Varianten.
Die Prüfung geplanter Folgeschritte verwendet dieselbe Auswahl.

**Reichweite auf den Stellungen aus [PR #38](https://github.com/LevelX2/NETGRID/pull/38).**
Auf der Spielbasis `5ef49173bd` mit der Erweiterung aus `aebf3434cf`
erreichten 14 der 337 ursprünglich fehlenden ICE-Einstiege die
Planwahl, sechs vor HQ und acht vor F&E. Die 111 geprüften Einstiege
an diesen beiden Zentralen sind der engere Vergleichsmaßstab. Die
übrigen 226 betrafen Archiv und Remote-Forts. Bei identischem Verlauf
bis zur einzeln umgeschalteten Entscheidung blieben in allen 73
betroffenen Fenstern die bisherigen Erstbefehle erhalten. In zehn
Fenstern kam mindestens ein Angebot hinzu. Nur B/040 bei Index 53
wechselte von Wertung zu F&E-Schutz. Einfluss auf Spielausgänge und
tatsächliche Rez-Wirkung bleiben offen. Für die nächste Prüfung sind
insbesondere 20 wegen terminaler Gefahr aus dem freien Zusatzvergleich
ausgeschlossene Zentralen-Einstiege sowie 23 Fälle mit unbestätigter
Positionswirkung oder Rez-Kombination an bestehenden Remote-Forts relevant.

#### Nutzen eines Geldschritts

Die [Finanzierungsprüfung](../../../packages/ai/src/plans/corp-credit-use.ts)
unterscheidet die garantierte Einnahme, die Lücke vor und nach dem
Schritt, den verbleibenden Klicketat und den Begünstigten. Sie rechnet
einen bezahlten Folgeschritt nur an, wenn dessen Preis vor dem
Geldschritt unerreichbar war und anschließend Geld und Klicks reichen.
Ein gebundener Auftrag zur Finanzierung einer Agenda, einer Verteidigung
oder einer Operation kann außerdem eine konkrete Schwelle belegen.
Eine Schwelle mit zu wenig verbleibenden Klicks erhält keinen Bonus für
die sofortige Umsetzung. Der Beitrag zu einer offenen Reserve bleibt
getrennt. Eine freie Einnahme ohne Ziel, Reservelücke oder anschließenden
Einsatz außerhalb der Wirtschaft erhält einen Abschlag.

#### Bedingter ICE-Verkauf

Die [Deckanalyse](../../../packages/ai/src/simulation/corp-deck-combinations.ts)
verknüpft die Fähigkeit `economy.own_rezzed_ice_liquidation` mit
ICE aus dem eigenen Deck. Die [Wirtschaft](../../../packages/ai/src/corp/economy/ice-sale-preparation.ts)
darf im Versuchsmodus die nächste Vorbereitung in P6 anbieten, sobald an
einem Fort ein gerezztes ICE und eine weitere ICE-Schicht liegen. Sie
verwendet die tatsächlich definierte Verkaufsaktion, die bekannte eigene
Quelle und die aktuelle Engine-Aktion. Für eine Installation braucht sie
ein neues oder leeres, nicht reserviertes Fort sowie die
[Kostenprojektion](../../../packages/engine/src/game/view/visible-root-rez-preparation-quote.ts)
der Engine. Bei schon installierter Quelle kommt nur das Rezzen in
Betracht. Eine gerezzte Quelle braucht keine weitere Vorbereitung.

Die [Suche](../../../packages/ai/src/plans/corp-turn-planner-shadow.ts)
prüft diese Vorbereitung separat bis zum ersten ausgeführten Schritt.
Sie beansprucht keinen Suchplatz der Referenz und erscheint auch nicht
als angenommene Fortsetzung einer anderen Linie. Installation, verbleibende
Rez-Kosten, späterer Klick, bedingter Erlös, mögliche Rückholung und
Restschutz sind getrennt. Der garantierte Zufluss bleibt null.
Die [Engine](../../../packages/engine/src/game/view/visible-corp-ice-sale-quote.ts)
projiziert die aktuelle Installation, bei Bedarf das Rezzen und für jedes
zulässige Ziel einen einzelnen Verkauf. Sie verwendet für jeden Schritt
die tatsächliche Aktion und berechnet danach den Fortzustand einschließlich
veränderlicher ICE-Wirkungen neu. Die Corp-spezifische Projektion bleibt
außerhalb des nummerierten Spielerangebots. Ausstehende Entscheidungen,
fehlende Aktionen oder ungesicherte Sicht lassen die Folge offen.

Die [Verteidigung](../../../packages/ai/src/corp/defense/corp-ice-liquidation.ts)
prüft die verbleibenden Schichten gegen die sichtbaren Möglichkeiten des
Runners. Der Bewerter kennt die Zahl möglicher und geschützter Wege sowie
Geld und Klicks nach einer geschützten Verwertung. Ein Aufbau erhält nur
dann einen positiven Vorbereitungswert, wenn ein konkreter, noch offener
Finanzierungsauftrag im Vergleich erreichbar ist und keine vorrangige
Gefahr entgegensteht. Der tatsächliche Verkauf verlangt auch im regulären
Spiel eine frisch gebundene legale Aktion, einen konkreten Finanzierungsbedarf
und aktualisierten Restschutz. Ein unbekannter oder unzureichender Schutz
sperrt den Verkauf. Die letzte Schicht wird nie für dieses Angebot verkauft.

### Dasselbe ICE in der finanzierten Eröffnung

Die Einstufung P3 für einen produktiven Einbau bei materiellem
Zentralenrisiko kommt aus `corpGenericDefensePriorityClass`. Sie regelt
die Dringlichkeit des Verteidigungsauftrags. Ob die Zentrale damit auch
das erste ICE erhalten muss, entscheidet der Vergleich der Schutzaufträge
in `planCorpProtection`. Schon die reguläre Eröffnungsregel erlaubt hier
eine finanzierte Wertungsroute mit P4 vor P3. Diese eng begrenzte
Präferenz lässt sich im Simulator mit `mode: "opening"`, `scope: "tasks"`
und `actionIndex` der gemeinsamen Bewertung übergeben. Im normalen Spiel
bleibt das Wertungsfort bei dieser Ausnahme vorn.

- Die Verteidigung bestätigt beide unterschiedlichen aktuellen
  Installationsaktionen derselben ICE-Kopie. Die Zentrale muss die
  ausgewählte unbeschützte Zentrale mit materiellem Risiko sein.
  Akute und terminale Gefahr, Mehrfachzugriff, jüngster Druck, eine
  gebundene HQ-Zurückhaltung und eine Engine-Zufallsauswahl sperren
  den Vergleich. Für ein bereits belegtes Fort oder eine abschließende
  Wertung gilt die Ausnahme ebenfalls nicht.
- Beide Projektionen müssen mit eigenständigem Rez aus freien Credits
  den ersten Zugriff stoppen. Bewertung und Einbau referenzieren
  dasselbe Projekt und denselben Bedarf. Installation der Agenda,
  Fortschritte bis einschließlich des nächsten eigenen Zugs und
  Reserven müssen gedeckt sein. Eine fällige Zahlung am Zugende,
  unvollständige Preise oder eine laufende Zugbindung eröffnen keine Wahl.
- `bindProtectionPairs` bindet die vor der Auswahl beobachteten Angebote.
  `compareOpening` übergibt der strategischen Funktion `evaluateOpening`
  einmalig die beiden Kosten- und Wirkungsprofile, die sichtbare Stellung
  und die eigenen Deckwerkzeuge gemäß `CorpAllocationInput`. Der Bewerter
  sieht keine Aktions-, Karten-, Deck- oder Plankennungen. Die Antwort
  enthält je einen endlichen Wert für Zentrale und Wertung. Gleichstand
  behält den bisherigen Plan. Bei der zweiten Prüfung desselben Angebots
  muss die Bindung unverändert sein.
- `corp.defend_servers` bleibt für den konkreten Einbau zuständig.
  Die Zugplanung kann einen anderen Auftrag vorziehen. Der Versuch
  verlangt daher die Bestätigung durch die tatsächlich gewählte Linie.
  Bei einer dritten Aufgabe, geänderter Bindung oder fehlender Alternative
  gibt es kein Lernpaar. Eine spätere Rez-Aktion gehört weiterhin zu
  ihrem eigenen Entscheidungsfenster.

Die [Auswertung der Eröffnungen](learned-evaluation.md#schutzwahl-in-der-eröffnung)
trennt die technischen Gegenproben von den neuen Partien.

### ICE-Ziel bei zwei verbleibenden Klicks

`corpOrderTrial: { mode: "ice_destination" }` setzt `corpStrategyCapture`
voraus. Optional beschränkt `actionIndex` den Versuch auf eine Entscheidung.
Der Simulatorversuch läuft getrennt von anderen Wahlversuchen. Bei Maestro H
liefert die Wahl des ICE-Ziels die Empfehlung für den gemeinsamen Vergleich.
Eine reguläre Vorschau
ohne Fortschreiben des Planspeichers muss die Zentrale direkt auswählen.
Eine noch ausführbare Bindung, ein harter laufender Auftrag oder ein
Losentscheid geben keinen Wechsel frei. Steht der alte Auftrag noch im
Speicher, darf nur der reguläre Planer ihn bei der Neuplanung freigeben.

- [Die Verteidigung](../../../packages/ai/src/plans/corp-protection-allocation.ts)
  bindet die P3-Zentrale und das neue P4-Fort an dieselbe ICE-Kopie.
  Beide Installationen müssen einzeln finanzierbar sein und den Zugriff
  stoppen. Akute oder terminale Zentralgefahr, jüngster Druck auf die
  gewählte Zentrale, Mehrfachzugriff und ein gebundener HQ-Vorrang
  schließen die Ausnahme aus.
- [Die Meta-Ebene](../../../packages/ai/src/simulation/corp-ice-destination.ts)
  vergleicht die Stellung vor dem Runner-Zug. Nach dem ersten ICE an der
  Zentrale bewertet sie den Geldklick, reine Geldoperationen aus HQ und
  legale ICE-Einbauten an der anderen Zentrale. Am neuen Fort prüft sie
  den Einbau der zugeordneten Agenda.
  Alle Wege verwenden dieselbe lineare Formel, die Entwicklungsreserve
  und das gemeinsame Rez-Budget. Die Agenda muss rechtzeitig geschützt
  und die Siegpunktzahl erreichbar sein. Nur ein strikt höherer Wert darf
  den Fortaufbau vorziehen. Bei Gleichstand oder ungeklärter Finanzierung
  bleibt die Priorität bestehen.
- `corp.defend_servers` führt den ersten Einbau aus, beim Fort als
  Unterstützung für `corp.score_agenda`. Der [Zugplaner](../../../packages/ai/src/plans/corp-score-support-comparison.ts)
  erhält die gewählte Verwendung des ICE gegenüber anderen freien Plänen
  in P4, sofern die konkrete Linie dieselben Pflichten und Rückstellungen deckt.
  Die Reihenfolge zwischen passenden Linien bestimmt die reguläre Suche.
- Nach dem tatsächlichen Einbau prüft der [Vergleich am letzten Klick](../../../packages/ai/src/simulation/corp-ice-follow-up.ts)
  die frische legale Aktion für diese Agenda und genau dieses Fort. Wählt
  der Planer zunächst Geld oder eine einträgliche Operation, bewertet die
  Meta-Ebene beide Endstellungen neu. Nur bei erneut bestätigtem Schutz,
  höherem Wert und höchstens gleich hoher Gefährdung darf die gleichrangige
  Einbaulinie vorgehen. Die neue Prüfung setzt ein bestehendes Angebot des
  Wertungsmoduls voraus. Eine fehlende Linie kann sie nicht hinzufügen.
- Die [private Aufzeichnung](../../../packages/ai/src/simulation/corp-ice-destination-trace.ts)
  bestätigt die Folge erst nach beiden nativen Befehlen (`confirmed`).
  Sie unterscheidet eine offene Bewertung (`abstained`), einen anderen
  ersten Befehl (`other_plan`), ein vorzeitiges Ende (`first_only`) und
  eine andere Fortsetzung (`replanned`). Eine Vorschau erteilt keine
  Ausführungsberechtigung.

### Vollständiger Eröffnungszug im Simulator

`corpTurnTrial` verwendet dieselbe Ausnahme und denselben Entscheider
für das erste ICE. Vor dem Vergleich spielt der Simulator in zwei
voneinander getrennten Entscheidungsumgebungen denselben Anfang bis zum
Ende des ersten Corp-Zugs durch. Genau der erste Einbau unterscheidet
die Aufgaben. Für die beiden Folgeklicks wählen die bestehenden Module
an den jeweils aktuellen legalen Aktionen neu. Die
[Zugrestsuche](turn-campaign-planner.md) bleibt für jeden Durchlauf
zuständig. Der Vergleich umfasst die beiden so erreichbaren Folgen.
Andere Reihenfolgen mit gleichem erstem Einbau werden dabei nicht
systematisch aufgezählt.

- [Projektion](../../../packages/ai/src/simulation/corp-opening-projection.ts)
  akzeptiert drei direkte Ein-Klick-Aktionen und den kostenlosen
  Zugabschluss. Zugelassen sind ICE und Agenden aus der bekannten Hand,
  Fortschritte auf ausliegenden Agenden und der einfache Credit. Vor
  Nachzug, Operation, Zufallswahl oder anderer ungesicherter Fortsetzung
  endet die Probe mit einem benannten Ausschlussgrund.
- Die Verteidigungsprojektion bindet die ICE-Kosten vor der Ausführung.
  Nach den Klicks zählt jede installierte ICE-Kopie mit aktuellem festem
  Rez-Preis einmal. Der gesamte Rez-Bedarf ist eine Bedingung für die
  Belastungsrechnung. Die Credits werden weiterhin erst beim Rez bezahlt.
  Ein Fort mit ICE ist kein Beweis, dass es einen Run stoppt.
- Nach Agenda-Einbau gelten der Installationshorizont und die aktuelle
  Wertungsfortsetzung der Engine. Die Rechnung prüft nach allen Ausgaben
  die garantierten Klicks und den vor dem nächsten Corp-Zug benötigten
  Betrag einschließlich belegter freier Geldklicks. Die Kasse nach vollem
  Rez kann negativ werden. Die Finanzierungslücke zählt diesen Fehlbetrag
  einmal. Ein nicht erreichbarer Horizont scheidet mit `missed_deadline`
  aus. Ohne installierte Agenda gibt es keine Wertungszusage.
- [Vergleich](../../../packages/ai/src/simulation/corp-opening-turn.ts)
  übergibt der Bewertungsfunktion vor dem echten ersten Klick die
  bisherige Stellung und zwei `CorpTurnRoute`-Profile. Der Gleichstand
  verbleibt beim Fort. Der Prüfnachweis erscheint erst nach dem Replay
  und verlangt dieselben vier Aktionen, Zustandsschritte, Planauflösungen
  und Kosten wie in der gewählten Vorschau. Die Laufzeitumgebung der
  Vorschauen gibt keine Diagnoseaufrufe an die Partie weiter.

Die [Trainingsserie](learned-evaluation.md#vollständige-eröffnungszüge)
vergleicht auch die Passung zum eigenen Deckprofil. Für das normale
Spiel ändert sich keine Präferenz.

### Gemeinsamer Schutzbedarf im Simulator

`corpDefenseTrial` verwendet dieselben zwei Vorschauen und denselben
Entscheidungspunkt. Die [Bedarfsrechnung](../../../packages/ai/src/corp/defense/corp-opening-defense.ts)
liest vor dem Zugabschluss aus der Corp-Sicht die von der Engine
belegte Stellung zu Beginn des nächsten Runner-Zugs. Ein fehlender
Ausblick, unbekannte Kosten oder eine nicht auswertbare Angriffslinie
schließen den Vergleich mit benanntem Grund aus. Die Grenze liegt bei
einem Fort mit Agenda und drei noch inaktiven ICE mit aktuellen festen
Preisen ohne zusätzliche Agendakosten.

Die Berechnung prüft jede bezahlbare Kombination konkreter ICE-Kopien.
Die Einschränkung trifft nur den Rez, installierte Schichten und
bereits aktives ICE bleiben erhalten. Die bestehende Bewertung des
Runner-Zugs berücksichtigt die sichtbaren Mittel und erreichbaren
Zugriffe. Der Vergleich minimiert zuerst die Möglichkeit eines
entscheidenden Zugriffs, danach die bedingte Punktexposition, den
Zugriff auf das Agendafort, die maximal erreichbaren Punkte und
zuletzt die gemeinsame Rez-Reserve. Es gibt getrennte Ergebnisse ohne
weiteren Rez, bei Vorrang der Verteidigung und bei zurückgelegtem
Wertungsgeld. Reicht das Geld schon für die Wertung allein nicht,
fehlt die letzte Variante ausdrücklich.

Der [Bewertungsvertrag](../../../packages/ai/src/plans/corp-defense-turn-evaluation.ts)
lässt die Regel oder das trainierte Modell dieselben zwei Angebote
bewerten. Der Preis für alle ICE bleibt als Belastungsgrenze im
Zugprofil erhalten. Keine Auswahl erzwingt später einen Rez, ein Gebot
oder eine Wertung. [Versuch und Grenzen](learned-evaluation.md#schutzbedarf-im-runner-zug)
halten die spätere Gegenprobe getrennt von den Entscheidungsdaten.

### Planfortsetzung nach einem HQ-Pass

Der private Simulatorversuch `corpScoreTrial` hat zwei Betriebsarten.
`observe` protokolliert die mögliche Wahl im privaten Empfänger.
`compare` darf die Reihenfolge unter den folgenden Bedingungen ändern.
Ohne Versuch wird kein Zustand dafür angelegt. Die produktive
ICE-Entscheidung von `corp.defend_servers` bleibt unverändert.

1. Der [Vergleich des ICE-Angebots](../../../packages/ai/src/simulation/corp-rez-comparison.ts)
   liest aus der Corp-Sicht den genauen Preis, den Zugriff und die
   veröffentlichten Wertungsreserven. Erst ein tatsächlich angewendetes
   Ablehnen vor HQ eröffnet die [Vormerkung](../../../packages/ai/src/simulation/corp-score-continuation.ts).
   Das Angebot muss eindeutig sein. Das ICE würde einen punkteträchtigen
   Zugriff stoppen und den nächsten Wertungstermin kosten. Ein möglicher
   sofortiger Runner-Sieg, weitere Runner-Klicks und offene Folgeruns
   schließen den Versuch aus.
2. Die Vormerkung bindet eine oder zwei installierte Agenden an Partie,
   Karteninstanz, Fort und nächsten Corp-Zug. Nach dem Pflichtziehen und
   vor jedem weiteren Hauptphasenentscheid prüft sie die aktuelle
   Engine-Auskunft zu Kosten, Marken, Klicks und Credits. Fehlende Ziele,
   andere Zahlungsverpflichtungen oder ein Planwechsel beenden die Folge.
   Erst nach der ausgeführten ersten Wertung wird die Folgeagenda für den
   nächsten Corp-Zug vorgemerkt.
3. Der [Zugplaner](../../../packages/ai/src/plans/corp-score-continuation.ts)
   vergleicht nur bereits ausführbare Entwicklungen von `corp.score_agenda`
   derselben Priorität mit gleicher Pflichtabdeckung. Beide müssen noch
   genau die verbleibenden Klicks des laufenden Zugs benötigen. Eine
   gebundene Fortsetzung, ein vorrangiger Schutz und ein sofortiger Sieg
   behalten Vorrang.
4. Eine neue Reihenfolge braucht eine vollständige Siegfolge mit
   ausreichendem Pflichtziehen. Die erste Agenda muss aus dem aktuellen
   Guthaben finanzierbar sein. Der Wertungsertrag der Engine ist bereits
   netto. Selbst unter günstiger Annahme für weitere Geldklicks muss die
   andere Reihenfolge den Termin verfehlen. Die Schutzprüfung für das
   wartende Fort verlangt im aktuellen projizierten Runner-Fenster
   vollständigen Zugriffsschutz ohne weitere Zahlung. Sie ist eine
   notwendige Bedingung für den Versuch. Die tatsächlich folgenden
   Schritte wählen beide Seiten im normalen Planer.

[Ergebnisse und Aussagegrenzen](corp-decision-diagnostics.md#den-zeitvorteil-nach-dem-hq-pass-nutzen)

### Forschung und Entwicklung oder Wertung

Mit `corpScoreTrial.scope = "rd"` arbeitet der [Vergleich](../../../packages/ai/src/plans/corp-rd-score-comparison.ts)
in der freien Corp-Hauptphase. Er braucht keinen vorherigen HQ-Pass.
`observe` gibt die Rechnung privat zurück. `compare` darf vor der Bindung
eine andere geprüfte Linie wählen. Ohne `scope` gilt die bisherige
Planfortsetzung nach einem HQ-Pass.

- Gegenstand sind genau ein dringender ICE-Einbau vor offenem F&E und
  eine oder zwei direkt angebotene Entwicklungen für die Wertung noch
  im laufenden Zug. Der Planer prüft die ersten Schritte erneut mit
  ihren Zahlungsbedingungen. Nur für diese Wahl ersetzt er die generelle
  P2-Reihenfolge und den Vorrang der P2-Wertung durch den gemeinsamen
  Vergleich. Ein sofortiger Sieg, andere dringende Aufgaben, gebundene
  Schritte und zusätzliche Abhängigkeiten schließen den Wechsel aus.
- Die [Schutzprüfung](../../../packages/ai/src/corp/defense/rd-point-window.ts)
  nutzt die beiden Runner-Fenster der Engine bei sofortigem Zugende
  und nach dem Einbau. Für die Aktivierung bleibt das Guthaben nach
  Einbau und den noch möglichen Entwicklungen. Der Zugriff muss von
  sicher möglich auf vollständig verhindert sinken. Alle wartenden
  Agenden müssen in dieser Projektion ohne weitere Zahlung geschützt
  sein. Die letzte Entwicklung muss im Folgezug noch bezahlbar sein.
- Die erste Wertung benötigt sämtliche übrigen Klicks. Eine zweite
  Agenda zählt als Sieg im Folgezug, wenn sie den Rest zum Sieg liefert,
  geschützt ist und dann sämtliche verfügbaren Klicks braucht. Das
  Guthaben nach der ersten Wertung muss bereits ausreichen. Passt der
  ICE-Einbau in denselben Zeitplan, ist dieser Zeitvorteil unbelegt.
  Sind beide Reihenfolgen jetzt angeboten, muss genau eine den Termin
  finanzieren. Bei jedem Klick wird der Termin anhand der installierten
  Karten neu geprüft. Das gilt auch, wenn die Folgeagenda inzwischen
  erst im nächsten Zug fertig werden kann.
- Die [Rechnung und ihre Grenzen](corp-decision-diagnostics.md#forschung-und-entwicklung-gegen-einen-sieg-im-folgezug)
  gelten für ein Zugriffsfenster. Der private Prüfbeleg enthält
  Zähler, Nenner, Ausgaben, Schutzbedingungen, Siegtermin und
  Bewertungsdifferenz. Der Ausführer bleibt an den aktuell gewählten
  Plan und dessen legale Aktion gebunden.

## Wertungsorte für dieselbe Agenda

Das Fortmodul meldet im laufenden Plan die zulässigen bestehenden
Plätze pro Agenda und Projekt vor der Wahl seines eigenen Ausbauorts.
Die Meldung enthält Fort, Version und Stand der Unterstützung. Sie
verleiht keine Installationsaktion. Der Ausbauort kann aus der
vorigen Wertung fortbestehen. Eine Bindung der aktuellen Agenda an
ein bestimmtes Fort hat eine andere Wirkung und bleibt geschützt.

Bei Installation aus HQ bezieht die Wertung den Entwicklungsbedarf
aus der an die Aktion gebundenen Engine-Projektion, sofern sie eine
bedingte Wertung im nächsten Corp-Zug mit exakt bepreisten gewöhnlichen
Entwicklungen nachweist. Die bisherige Kreditreserve für den Einbau
bleibt separat. Ein möglicher Erlös der Wertung finanziert keine frühere
Entwicklung. Die [gemeinsame Suche](turn-campaign-planner.md#22-planungs-heads-vor-der-executor-auswahl)
vergleicht die Restwege. Im nächsten Zug gelten die neuen Angebote und
die inzwischen beobachteten Kosten. Die
[Gegenproben](corp-strategy-analysis.md#vergleich-zweier-wertungsforts)
prüfen beide Anordnungen des Stadtnetzes, den HQ-Verlust, die
Pflichtwertung und eine reine Ablage.

### Gleichwertige Orte und Verdrängung

**Künftiger Platzbedarf in Maestro H.** Bei einem bis drei freien Klicks
bindet die [Ortsprüfung](../../../packages/ai/src/corp/defense/root-placement-value.ts)
den Einbaupreis an die erste Aktion, Aktivierung und Run an das wirklich
erreichte Zugende. Die bedingte Aktivierung wird nur bei abgeschlossener
Suche und ausreichendem Projektionsbudget für alle geprüften Orte simuliert.
Es entsteht kein zusätzlicher Klick im Spiel.

Bei gleichem Preis und Risiko kann H das einzige freie Fort mit ICE für
eine konkrete HQ-Agenda freihalten. Dafür muss dieselbe Agenda dort
bereits zum Vergleich stehen und nach dem Aufschub mit Einbau und
Entwicklung finanzierbar bleiben. Die gemeinsame Aktivierungsreserve
des Agendawegs wird mit der bereits eingeplanten Abwehr verrechnet.
Nur der Mehrbedarf senkt den Spielraum. Ein angreifbarer Versuch darf durch
den Diebstahl dieser Agenda allein keine Niederlage ermöglichen.
Die Alternative muss dieselbe verdeckte Kampagne oder Investition
mit gleicher Restkasse und gegebenenfalls denselben Geldklicks
unterbringen. Der Runner muss die Karte an beiden Orten sofort zum
gleichen Nettopreis aus dem Geldvorrat entfernen können. Ein wirksamer
zusätzlicher Geldaufwand hinter ICE, unbekannte Preise oder niedrige
Trash-Kosten schließen diesen Ortswechsel aus. Wiederkehrende Mittel
und spätere Auszahlungen sind keine sicheren Erträge der Corp.
Der Vergleich schützt den möglichen Fortnutzen nur bei Gleichstand.
Er vergibt weder Punkte pro leerem Fort noch einen sicheren Wertungstermin.

**Wirkung von Markern.** Im [Preis des geschützten Projekts](../../../packages/ai/src/simulation/corp-linear-comparison.ts)
zählt der Wertungstermin. Die reine Markerzahl bringt keinen Zuschlag.
Ein zusätzlicher Klick zählt einmal, wenn er die bereits finanzierbare
F&E-Folge gerade ermöglicht. Bei weiterer Agenda in HQ bleibt die
gesonderte Bewertung der Restarbeit erhalten. Beide Preise konkurrieren.
Am letzten Klick kann bei gleicher Frist und Abwehr eine sichere
Einnahme den Marker übertreffen. Bei derselben einzigen geschützten
Agenda vergleicht H dafür Restgeld nach Wertung plus je einen
Grundcredit pro freiem Klick. Hypothetisches späteres Geld finanziert
keine heutige Aktivierung.

Der [Ortsvergleich](../../../packages/ai/src/plans/corp-score-site-costs.ts)
bevorzugt bei sonst gleichem bedingtem P4-Wertungsweg einen freien Platz,
wenn der andere Einbau ein eigenes Asset verdrängen würde. Die
[Engine](../../../packages/engine/src/game/view/corp-score-development-quote.ts)
kann den Austausch eines einzelnen inaktiven Assets über den normalen
Einbau projizieren. Bei einem aktiven Asset dürfen ausschließlich
belegte Modifikatoren für Aktivierungskosten oder ICE-Stärke vorliegen.
Ein ausgelöster Effekt, Ziehen beim Abgang, eine zusätzliche Auswahl
oder mehrere betroffene Assets schließen diese Fristauskunft aus.
Die legale Einbauaktion steht unabhängig davon zur Verfügung.

Für einen zusätzlichen Einbau im freien Vergleich von Maestro prüft
[Wertungsfort](../../../packages/ai/src/corp/scoring-remote/scoring-remote-sites.ts)
die Übereinstimmung von Aktion, Agenda, Ort und Zustandsversion mit der
Entwicklungsvorschau. Beim Austausch muss die Agenda unmittelbar danach
und im Runner-Fenster am Ziel liegen und das verdrängte Asset weg sein.
Die [Wertung](../../../packages/ai/src/corp/score/score-project-signals.ts)
verlangt weiter einen eigenen finanzierbaren Termin samt Abwehr.
Der wegfallende Rabatt darf weder die Abwehr noch die Wertung finanzieren.
In der [Gegenprobe](projekt-meister.md#einzelabnahme-des-wertungsforts)
bleiben nach vier Credits für die Abwehr bei neun Credits fünf für
die Entwicklung, bei acht nur vier.

Für die Präferenz müssen heutige Restmittel und Zähler, der verbleibende
Klick- und Entwicklungsbedarf, die Pflichtziehung und das Mindestguthaben im
Folgezug übereinstimmen. Beide Installationen benötigen eine vollständige,
aktuelle Schutzbewertung für genau diese Aktion und dasselbe Zugriffsrisiko.
Der freie Ort darf weder mehr Credits oder Agendapunkte für den Schutz
beanspruchen noch weniger Klicks nach der Verteidigung übrig lassen. Die
schnellere Wertung hat Vorrang. Laufende Agendabindungen, die Eröffnung und
Pflichtwertungen behalten ihre eigenen Regeln. Die [Gegenproben](../../../packages/ai/src/simulation/corp-defense-alternatives.native.test.ts)
decken auch den Fall ab, dass nur der belegte Ort ausreichend geschützt ist.

### Blockierter Standort und verdeckte Runner-Ressourcen

Die [Standortauswahl](../../../packages/ai/src/corp/score/score-discovery.ts)
prüft den ausführbaren Schritt oder die sofortige Finanzierung je konkretem
Vorschlag. Eine fortgeführte Projekt-ID kann mehrere Standorte bezeichnen.
Eine einzelne wirksame Subroutine am vorhandenen Fort genügt nicht zum
Ausschluss eines ausführbaren Neubaus. Als Vorbereitung für dieselbe Agenda
zählt sie bereits, wenn das Fort leer und weiterhin nutzbar ist. Dann kommt
ein neuer Standort nur infrage, wenn die Corp dort die Agenda installieren
oder den Schutz nachweislich verbessern kann. Die Bindung der laufenden
Agenda und der Vorrang eines ausführbaren vorbereiteten Standorts bleiben
erhalten. Ist die ausgewählte Zentrale unmittelbar spielentscheidend
bedroht und steht bereits ein leeres Außenfort mit ICE bereit, entfällt
die spekulative Vorbereitung eines weiteren Forts. Defense prüft die
Finanzierung des zentralen Schutzes weiterhin selbst.

**Freie Wahl von Maestro.** Die [Standortauswahl](../../../packages/ai/src/corp/score/score-discovery.ts)
behält für den wegen eines vorbereiteten Forts zurückgestellten Neubau
die Auskunft derselben Karte und Aktion in `deferredInstallSites`.
Nur der [Vergleich eines offenen Einbaus](../../../packages/ai/src/corp/score/score-install-at-risk.ts)
darf sie lesen. Daraus entstehen weder ein weiterer Wertungsplan noch
ein Auftrag an Verteidigung oder Wirtschaft. Eine bestehende Bindung
der konkreten Agenda an ihren Verteidigungsauftrag bleibt erhalten.
Oldboys Auswahl verwendet weiterhin die regulären Projekte.

Haben zwei Orte für dieselbe physische Agenda denselben Preis, Termin,
Entwicklungsbedarf, Zugriff, Abwehrbedarf, freien Betrag und dasselbe
Risiko, führt das eindeutig zugehörige Wertungsprojekt den Vergleich.
Beide Preise bleiben einzeln sichtbar. Eine abgelehnte Finanzierung
lässt sich so über den gleichwertigen Neubau nicht umgehen. Der Einbau
an einem anderen Ort gilt auch beim Haltevergleich nicht als Verbleib
dieser Kopie in HQ. Andere Agenden behalten ihre eigenen Zeitfenster.

Ist der Schutz des Einbaus wegen eines ausstehenden Abwurfs noch offen,
darf Maestro die [private Zugvorschau](corp-agenda-risk-projection.md)
nutzen. Dazu müssen die Schutzanfrage und die Einbauaktion zusammenpassen,
die Engine muss den Einbau bestätigt haben und die verbleibende Hand
muss über dem Limit liegen. Der Grund `pending_resolution` bindet
keine Abwurfkarte. Erst der tatsächlich erreichte Abschluss kann das
Zugriffsrisiko belegen. Eine weitere Handkarte kann vorher noch gespielt
werden. Offene Folgeentscheidungen, eine fehlende Finanzierung oder
ein ungeklärter Quellenverlust erhalten dadurch keinen Preis.
Die [Gegenproben](../../../packages/ai/src/simulation/meister-scoring-remote.native.test.ts)
trennen Vorzugsort, Neubau und Austausch bei vertauschter Angebotsfolge
und unterschiedlichem Restbudget.

Bei einer korrekt gebundenen, wegen `hidden_background_source` unvollständigen
Fortprognose darf [Defense](../../../packages/ai/src/corp/defense/corp-score-protection-routes.ts)
eine erste Schicht an einem neuen Standort vorbereiten. Dafür müssen ein
konkreter Wertungsbedarf, ein übervolles HQ bei offenem Archiv oder ein
knappes Entwicklungsfenster sowie heutige Deckung von Einbau, festem
Rez-Preis und Wertungsreserve vorliegen. Das sichtbare eigene ICE muss
eine Möglichkeit zum Run-Stopp mitbringen. Diese Eigenschaft wird nur
für die Vorbereitung verwendet. Ein leeres, bereits mit ICE
vorbereitetes Fort sperrt die Wiederholung. Es entsteht kein Schutznachweis.
Einbau und Agenda müssen nach aktuellen Klickpreisen zusammen passen.
Die tatsächliche Fortbindung, Schutzwirkung und Rez-Entscheidung werden
am jeweiligen neuen Angebot geprüft.

Die [Wertung](../../../packages/ai/src/corp/score/score-hq-capacity-conversion.ts)
kann bei verdeckter Ressource einen exponierten Versuch in einem leeren
Fort mit ICE anbieten, wenn bei offenem Archiv nach dem Aufräumen höchstens
ein Platz neben den Agenden bleibt. Er erfordert ein übervolles HQ, ein
belegtes Zeitfenster bis zum nächsten Corp-Zug, die vollständige
Kreditreserve und einen kostenlosen Einbau für einen Klick. Eine Agenda im
Archiv oder einem anderen Fort sowie ein unmittelbar spielentscheidender
Diebstahl dieser Agenda schließen diesen zusätzlichen Weg aus. Das ist
keine Aussage über die Sicherheit weiterer Runner-Aktionen.

Bei vollständig sichtbarer Ausrüstung prüft Maestro H einen weiteren
Weg, wenn die Agenden allein das Handlimit erreichen. Das vorbereitete
leere Fort braucht wirksames aktives oder zum aktuellen Preis bezahlbares
ICE. Einbau, Entwicklungsbedarf, Restreserve und ein oder zwei kommende
Corp-Züge müssen belegt sein. Reicht das Geld nach der Entwicklungsreserve
nur für einen Teil der Abwehr, zählt das Risiko mit dieser finanzierbaren
Auswahl. Ist das Zugriffsrisiko unbekannt oder kann der Runner bereits
im nächsten Zug durch Zugriff gewinnen, entfällt dieser Versuch. Bei zwei verbleibenden Klicks und genau einem fehlenden
Credit für die gemeinsame Reserve hat die Suche nach unbekanntem ICE
für den Einbau keinen Vorrang vor dem verfügbaren Geldklick. Erst die
Folgestellung belegt die tatsächliche Zulassung zum Einbau.
Einen bereits belegten Fortschritt zur Wertung im nächsten
Zug darf die Suche nach unbekanntem ICE bei anhaltendem Stau nicht als
Pflicht verdrängen. Nach jedem Klick gelten die neuen Angebote.

Bei einem übervollen gemischten HQ mit mindestens zwei Agenden kann
Maestro H den belegten Einbau als eigene Alternative vergleichen. Der
Diebstahl dieser Agenda darf das Spiel nicht entscheiden. Der Vergleich
darf eine Gefahr an anderer Stelle enthalten. Er erhält weder den
Vorrang des vollständigen Agendastaus noch eine Schutzgarantie. Eine
alleinige P2-Suche nach unbekanntem ICE für HQ lässt diese Prüfung bei
einem ausführbaren Angebot zu. Gebundene Pflichten haben Vorrang.
Nur bei einer solchen konkret gebundenen Vergleichsoption dürfen
verdeckte Einbauten und freiwillige Aktivierungen am letzten Klick
den Vergleich mit getrennten Reserven eröffnen. Bei einem bereits
finanzierten Stauversuch bleibt die gemeinsame Reserve verbindlich. Ein
letzter Marker zur Wertung im nächsten Zug darf bei verbleibender Agenda
im HQ eine bereits bestehende Gewinngefahr nur bei belegtem, höchstens
gleichem Maximalverlust und höchstens gleicher Exposition fortbestehen
lassen. Der Vergleich verwendet das tatsächliche Abwarten.

[Reservierungen](../../../packages/ai/src/runtime/corp-scoreline/score-hand-support.ts)
behalten ausführbare Projekte und aktuelle Abschlüsse. Oldboy hält
vorbereitete Standorte für geplante Agenda-Einbauten frei. Globale
ICE-Unterstützung darf einen blockierten Platz ohne gebundene Fortsetzung
oder Finanzierungsziel nutzen, wenn das vorhandene ICE nach Einbau und
Rez der Unterstützung einen direkten Run ohne Vorbereitung sicher stoppt.
Ein vorbereiteter Run kann die Agenda dort weiterhin gefährden. Maestro H
vergleicht auch andere Einbauten an ungebundenen Standorten ohne diese
Bedingung. Ein Finanzierungsziel allein bindet
bei ihm den Platz nur bei einer offenen Lücke mit kurzfristiger Frist.
Eine gebundene Fortsetzung, ein konkreter Aufbau oder aktuell belegter
Schutz können ihn ebenfalls sichern.
Die Anforderung an die Abwehr bleibt separat bestehen. Ohne feste Bindung
reserviert H von den verbleibenden Standorten höchstens einen. Er vergleicht
Ausführbarkeit, finanzierten Schutz, bezahlbares ICE, verbleibende
Runner-Credits und Rez-Aufwand. Zur Vorbereitung derselben Agenda
empfiehlt die Abwehr bei sicherem Durchkommen des Runners kein weiteres
leeres Fort, wenn ein vorhandenes Fort ihn stoppt oder der zusätzliche
Brecheraufwand höchstens die Mehrkosten der Corp deckt. Die Engine bietet
alle legalen Orte weiterhin an.

Bei der regulären [Abwurfwahl](../../../packages/ai/src/runtime/corp-discard-choice-selection.ts)
unter verdeckter Rig-Information minimiert die Corp im übervollen HQ die
zusätzlich frei zugänglichen Agendapunkte im offenen Archiv innerhalb
gleich geschützter Abwurfgruppen. Pflichtbindungen und die Vermeidung
eines unmittelbar verlorenen Spiels bleiben vorrangig. Die Wirtschaft
behält ihren bisherigen Auftrag für Restklicks. Ein freier Klick ist
kein Beleg für einen Finanzierungsbedarf.

Für Maestro prüft die [Handplanung](../../../packages/ai/src/corp/defense/discard-agenda-exposure.ts)
zusätzlich die Reihenfolgen HQ vor Archiv und Archiv vor HQ. Der
zweite Run erhält nur die verbleibenden Klicks und Mittel. Ungeklärte
Nebeneffekte und ein nicht belegbarer zweiter Zugang ergeben keinen
kombinierten Wert. Die Einzelschätzungen bleiben getrennt verfügbar.
Eine Installation, die den Abwurf einer weiteren Karte erspart, muss
mit der tatsächlich verbleibenden Hand verglichen werden.

[Native Gegenproben](../../../packages/ai/src/corp/score/remote-pressure.native.test.ts)
prüfen Standortwechsel, Fortsetzung, Sichtgrenze, Finanzierung und Zeit.
Für Vergleiche zählen auch ganze Geldzüge mit legalem Agendaangebot,
in denen das vorbereitete Fort und der abgelehnte ICE-Einbau unterschiedliche
Ziele haben.

## Deckstrategie für finanzierte Wertungsforts und Markentransfer

**Vorbereitung für den Folgezug.** Maestro prüft über `scorePreparation`
den Transfer vorhandener Marken und aktivierbare Effekte, die für einen
Klick mehrere Marken auf ein Ziel legen. Bei unbekanntem Pflichtzug zählt
der Anteil erreichbarer Agenden am nachvollziehbaren Restbestand in F&E.
Bei einem bekannten Ziel genügt dessen Bedarf. Der freie Vergleich bewertet
den belegten Fortschritt bis höchstens zum Wert eines Klicks. Entfernungskosten,
verbleibende Klicks, Finanzierung und andere Schutzreserven begrenzen ihn.
Eine weiter nutzbare Reserve wird beim bloßen Vergleich eines Ersatzeinbaus
nicht vorzeitig ausgezahlt. Für den Abschluss braucht Score erneut einen
ausführbaren Engine-Pfad. Siehe [Neon Escrow](projekt-meister.md#fort-und-beschleunigung-bei-neon-escrow).

`buildCorpDeckPlaybook` verbindet die primären und sekundären Strategien des
Deckprofils mit den Fähigkeiten und Stückzahlen der eigenen Karten. Bei
`corp.remote_scoring` prüft die KI die Kombination aus ICE, Mietkauf und
kurzer Agenda. Bei `corp.fast_advance` erkennt sie übertragbare Marken.
Für geprüfte Listen ergänzt `corp-deck-playbook.ts` Prioritäten. Die Bindung
prüft die Quell-ID und den mit der hinterlegten Version berechneten
Standarddeck-Hash aus Name, Seite, Identität und normalisierter Kartenliste.
Eine geänderte Liste oder eine private Kopie mit eigener ID behält die
automatische Analyse. Die Webvorschau löst dafür ihr Präfix
`standard-preview:` auf. Die Texte im Deckleitfaden dienen der Erklärung.

Auch die Simulation übernimmt die Quell-ID des eingefrorenen Decks über
`buildEngineDeck`. Aus Namen oder Simulations-IDs wird keine Zuordnung
abgeleitet. Die automatische Profilanalyse bleibt für jede Liste erhalten.

- Bei „Geplanter Verschleiß“ bevorzugt Score in vergleichbaren, nicht
  spielentscheidenden Linien vier Fortschritte. Sofortige Einnahmen samt
  Überlastungsertrag und danach zweckgebundene ICE-Rez-Credits entscheiden
  zwischen diesen Agenden. Für das belegte kurze Wertungsfenster mit
  Entwicklung in diesem Zug reserviert der Vergleich alle Fortschritte
  und den Restbedarf nach dem Werten. Einen laufenden Vertrag, aktive
  Verschleiß-Subroutinen und reale Zahlungen bewerten die vorhandenen
  Owner weiterhin aus den Engine-Fakten.
- Für einen Bluff beobachtet Score verdeckte, unbewachte Nicht-Agenden
  über mindestens zwei abgeschlossene Runner-Züge ohne Run oder Zugriff
  auf ihr Fort. Die geprüfte Liste verlangt einen solchen Köder, die
  allgemeine Strategie zwei. Panzer Division kommt im unten beschriebenen
  Wettlauf ebenfalls mit einem Köder aus. Ein sichtbarer Eisbrecher, ein bekannter
  Zugriffsvergleich ohne mögliche Entscheidung der Partie und die
  finanzierte Entwicklung bis zum nächsten Korp-Zug sind erforderlich.
  Höchstens zwei Punkte dürfen auf dem Spiel stehen. Ein besserer
  ausführbarer Wertungsweg geht vor. Die Zugriffswahrscheinlichkeit
  bleibt unverändert. Sind für dieselbe Agenda ein neues und ein
  bestehendes Fort praktisch gleichwertig, prüft der Zugplan beide
  P4-Routen auf gleiche Kosten, Reserven und Exposition. Innerhalb von
  20 Wertungseinheiten erhält das bestehende Fort Gewicht zwei und das
  neue Gewicht eins. Die Engine zieht im TurnPlan-Zufallsstrom, die
  folgende Beobachtung erfordert eine neue Planung.

Für Wartungsfenster prüft `deck-tactics.ts` dieselbe Listenbindung und
zählt die passenden Fähigkeiten im Planungskatalog. Bei „Noch eine Tür“
erhält eine Reserveagenda mit ICE in den Archiven einen kleinen Vorteil
bei der Auswahl. Die Verteidigung bevorzugt das Wertungsfort nur bei
positivem, bezahlbarem Schutzgewinn. Ein Würfelbonus für die Korp zählt
für sich genommen nicht als Zugriffsstopp. Die Reservevorschau berücksichtigt
automatisch verwendete ICE-Credits und endet vor offenen Zahlungswahlen.
Bei der Vorbereitung begrenzt die Verteidigung den gemessenen Schutzgewinn
vor der Gewichtung des Wertungsforts. Bei bloßem Handüberlauf verteilt das
Handmanagement gleichwertige Reservekarten zuerst auf zulässige Forts mit
weniger Exemplaren. Reservierte Wertungsforts bleiben gesperrt. Eine leere
Servicebucht zählt dabei weder als Vorrat noch als Schutz.

Die Verteidigung bindet jede angebotene Installation einer Fortunterstützung
an Quelle und Zielfort. Eine produktive ICE-Reserve für eine installierte
Agenda und eine Abgabe vor dem Zugriff auf eine installierte Agenda oder
finanzierte Falle dürfen mit gewöhnlichem Zentralschutz in P5 konkurrieren.
Dafür muss `installedAccessReceiver` an ein bestehendes Außenfort und eine
einzelne Aktion gebunden sein. Dringender Zentralschutz und delegierte
Wertungsaufträge behalten ihren Vorrang. Bei einer Abgabe nach einem
erfolgreichen Run vergleicht die Verteidigung zunächst nur finanzierte
Installationsorte desselben Exemplars. Bei bekannter Zentralbewertung hat
ein möglicher spielentscheidender Agendaverlust Vorrang. Danach folgt
eine akut gefährdete Zentrale mit kürzlich erfolgreichem Zugriff und
weiterhin erreichbaren Agendapunkten. Innerhalb derselben Stufe bleiben
Zentralzuordnung und Fortwert maßgeblich. Die Abgabe garantiert weder
einen Zugriffsstopp noch eine Markierung.

Bei „Zoll oder Zunder“ muss nach
Installation und Rezzen der Abgabe auch die bekannte Zugriffszahlung
finanziert sein. In umgekehrter Reihenfolge darf eine bezahlbare Falle zu
einer aktiven Abgabe gelegt werden, sofern nur Upgrades im Fort liegen und
der Platz nicht für eine Wertung reserviert ist. Die Einschätzung der
Erreichbarkeit bleibt maßgeblich.

Bei „Zoll oder Zunder“ kann ein öffentlicher Run im vorigen Runnerzug eine
finanzierte Falle mit sichtbarem Ziel aufwerten. Für eine noch unbekannte
wirksame Falle stuft die Ökonomie das freiwillige Rezzen zur Auszahlung
zurück, sofern keine Wertungsfinanzierung fehlt und der zentrale Schutz
bezahlbar bleibt. Die KI prüft Ziel, Wissen und Budget im nächsten Fenster
erneut. Die Auszahlung bleibt verfügbar.

- `corp.defend_servers` darf ein einzelnes ICE für eine konkrete
  Agenda vorbereiten, wenn das ICE laut Engine-Projektion den sichtbaren
  Runner-Aufbau stoppt. Die KI prüft die Operation nach der Installation
  erneut am tatsächlichen Ziel. Alle laufenden Raten, die nächste Rate des
  neuen Vertrags, nötige Reserven und die nächste Entwicklung müssen
  finanzierbar sein. Die Engine liefert die Zahlung über
  `quoteCorpTermPayment`. Unterbleibt eine Zahlung, verlängert sich die Laufzeit.
  Die KI berücksichtigt bei einem zweiten Vertrag zur Zentralverteidigung auch
  das aus den nächsten freien Klicks erzielbare Einkommen. Spielentscheidende
  Zugriffe haben Vorrang.
- Bei TRQ 16 – Panzer Division prüft die Starthandbewertung vor dem
  Pflichtziehen, ob vorhandenes ICE bezahlbar ist oder sich per Vertrag
  mit drei verbleibenden Credits nach der ersten Rate finanzieren lässt.
  Alternativ genügt das Material für zwei Marken und den letzten
  Fortschritt auf einer passenden Agenda. Fehlen beide Möglichkeiten,
  greift die Abwertung für eine nicht ausführbare Eröffnung. Die übrigen
  Grenzen für Agendaüberhang und Handqualität gelten weiter.
  Bei einer Eröffnung mit geschützter Wertung trennt die Bewertung das
  vorhandene ICE vom verfügbaren Schutz. Kann die Hand kein ICE bezahlen
  oder finanzieren, erhält sie auch bei möglichem Markentransfer keinen
  ICE-Beitrag. Die Prüfung verwendet weder Pflichtziehung noch Ersatzhand.
  Eine erst im Punktebereich nutzbare Aktion und die Rückzahlung einer
  noch leeren Markenquelle zählen nicht als liquide Starthilfe. Die
  Strategieeignung des Transfers bleibt erhalten. Die Regression in
  `simulation/panzer-opening.native.test.ts` trennt diese Voraussetzungen.
- Bei TRQ 16 – Panzer Division darf ein einzelnes Wertungsziel auch nach
  einem frühen Zugriff Vorrang bekommen. Fehlt der Stopp, entfällt diese
  Eröffnung. Bei vergleichbaren Wertungswegen bevorzugt die KI laufendes
  Einkommen oder bei mehreren Agenden im HQ eine Rückführung mit Auszahlung.
  Erwartete Gewinne finanzieren keine aktuellen Aktionen.
- `corp.score_agenda` darf bei dieser Liste höchstens zwei ungeschützte
  Marken für eine passende kurze Agenda vorbereiten. Ein sicheres Fort
  hat Vorrang. Fehlt es, darf die Korp eine kostenlos installierbare und
  kostenlos rezzbare Quelle in einem neuen Fort einbauen und im selben
  Zug beide Marken darauflegen. Die Engine-Projektion muss die Quelle
  im neuen Fort bestätigen. Die Korp reserviert die nächste Mietzahlung,
  den zentralen Schutz und den letzten Fortschritt. Für den Folgezug
  müssen Installation, Transfer und letzter Fortschritt in die verfügbaren
  Aktionen passen. Ohne passende Agenda im HQ entfällt dieser Aufbau.
  Der Plan wird nach jeder Aktion neu geprüft.
- Auch bei drohendem Spielverlust durch einen Diebstahl darf die Korp
  die Marken vorbereiten. Die Agenda bleibt dabei im HQ, dessen
  Zugriffsrisiko fortbesteht. Erst ein vollständig ausführbarer Abschluss
  im selben Zug erlaubt die Übergabe aus der ungeschützten Quelle.
  Bei kurzen Agenden im erkannten Schnellwertungsplan
  darf der Transfer in ein anderes Fort eine reguläre Entwicklung einbeziehen,
  falls Klicks, Kosten und Zeitpunkt reichen. Wurde die Quelle inzwischen
  zerstört, muss die KI die Wertung neu planen.
- Droht auf dem letzten Klick ein erzwungener Agenda-Abwurf in die offenen
  Archive, darf diese Liste eine Agenda verdeckt hinter vorhandenem ICE
  installieren, auch wenn ihre spätere Entwicklung noch Geld benötigt.
  Der Versuch scheidet aus, wenn der Diebstahl die Partie entscheiden würde.
  Das Ziel gilt dadurch weder als finanziert noch als sicher.

### Frühe Wertung und Wechsel zum Wettlauf

Bei konkurrierenden Plänen stellt Defense die reine Finanzierung einer
späteren ICE-Installation vor HQ oder F&E zurück, wenn eine jetzt
ausführbare Agendainstallation die Zugriffslage verbessert. Die aktuelle
Projektion muss am Ziel eine Zugriffswahrscheinlichkeit von null zeigen.
Bei akutem Druck darf am betroffenen zentralen Fort kein erreichbarer
Agendapunkt verbleiben. Spielentscheidender Druck und sofort wirksame
Verteidigung behalten ihren Vorrang.

Bei einer einzelnen ICE-Schicht prüft Defense, ob ein sichtbarer,
einsatzfähiger Eisbrecher mit seiner Mindeststärke sämtliche Subroutinen
kostenlos und ohne Folgekosten brechen kann. Die Engine liefert
Begegnungsstärke, Optionen, Ziele und Folgen. Bereits eine nicht abgedeckte
Subroutine schließt den Nachweis aus. Unabhängige Effekte beim Rezzen,
bei der Begegnung oder beim Passieren prüft die KI gesondert. Ein sicher
kostenloser Durchgang allein rechtfertigt keinen Mietkauf und zählt
auch beim direkten Rezzen nicht als wirtschaftlicher Druck.

Die geprüfte Panzer-Liste kombiniert Eröffnung, Markentransfer und
Wettlauf. Für den Wechsel müssen mindestens ein aktives ICE und ein
vollständig bekannter Runner-Aufbau vorliegen. Sämtliche installierten
ICE müssen nachweislich kostenlos passierbar sein. Dabei zählen auch
die gebundenen Projektionen nach dem Rezzen inaktiver ICE. Bei mehreren
Schichten eines Forts greift diese Vereinfachung nicht. Die KI prüft die
Bedingungen nach jeder Aktion neu. Im Wettlauf entfällt die spekulative
Suche nach einer weiteren Kopie des einzigen ICE-Typs dieser Liste.
Konkrete Verteidigungsaktionen und der Markentransfer bleiben verfügbar.

`panzer-bozo-strategy.test.ts` prüft neun gespeicherte Entscheidungen
und kontrollierte Folgezüge. Die Gegenproben variieren Mindeststärke,
verfügbare Aktionen, Listenbindung, Zugriffsrisiko und öffentliche
Vorgeschichte des Köders. Der Vergleich der beiden gleichwertigen
Bluffziele verwendet den vorhandenen Zufallsstrom der Engine.

Die Regression `panzer-strategy.test.ts` vergleicht sieben gespeicherte
Entscheidungen mit und ohne Listenvorgabe. Die kontrollierten Folgezüge
verwenden eigene Teststapel und einen Runner, der seinen Zug sofort beendet.
Die Tests prüfen die ausgeführten Aktionen und den StateHash des Replays.

## 2. `corp.score_agenda`

**Punkte beim Werten.** Ob eine Wertung das Spiel gewinnt, entscheidet
[`agendaScoreWinsMatch`](../../../packages/ai/src/runtime/visible-agenda-facts.ts)
über die [Punkteauskunft der Engine](../../../packages/engine/src/ability-engine/agenda-definition-score-quote.ts).
Sie enthält feste Zusatzpunkte (World Domination, Beneficial Merger) und den
Bonus für Überentwicklung. Beim Stehlen zählen nur die aufgedruckten Punkte
(`requireVisibleAgendaPoints`).

**Ablaufende Einbaufrist.** Neben dem letzten Klick berücksichtigt die
[Projektabstimmung](../../../packages/ai/src/corp/score/score-discovery.ts)
ein exakt ausgeschöpftes Fenster bis zum Ende des nächsten Corp-Zugs.
Der Einbau und alle noch nötigen Entwicklungen müssen die verfügbaren
Klicks vollständig belegen. Die Finanzierung nach der Abwehr, Zugriff
null und die konkrete installierbare Agenda müssen belegt sein. Dann
kann die Vorbereitung eines noch ungeschützten zweiten Standorts für
dieselbe Karte keine Zeit gewinnen. Der Nachweis wird nach einem Run
aus der neuen Sicht gebildet.

Ein aktuelles, an Quelle und StateVersion gebundenes Engine-Angebot kann
trotz erreichter Agendapunkte am Bad-Publicity-Checkpoint verlieren. Der
Score-Owner führt diese Route weder als unmittelbare Wertung noch als
`score_ready`-Konversion. Die Action bleibt im Regelangebot und erhält eine
explizite Score-Disposition; andere tatsächlich spielbare Linien bleiben
erhalten. Die native Gegenprobe in `rip-admission-of-guilt.native.test.ts`
führt beide kostenlosen Angebote aus demselben Brettzustand aus und vergleicht
Punktesieg, Bad-Publicity-Niederlage und Replay.

Für kurze Agendawege vergleicht Score die native Installation mit HQ-Verbleib
und konkreter ICE-/Creditvorbereitung über das nächste Runnerfenster.
Wirksamer finanzierter Schutz hängt nicht von einer ICE-Mindestzahl ab.
Ein vollständig finanzierter Versuch mit Nichtnull Zugriff bleibt vergleichbar,
wenn seine bekannte Gesamtexposition gegenüber HQ nicht steigt. Ein sicherer
HQ-Verbleib wird dabei ebenso berücksichtigt wie weitere gehaltene Agenden,
gemeinsame Runnerbudgets und die nach dem Zugende verbleibenden Corp-Mittel.
Zugriffsexposition ist keine Diebstahls- oder Siegwahrscheinlichkeit.

Engine-Fakten, Defense-Bewertung, Score-Zulassung und der bestehende TurnPlanner
teilen sich diesen Weg gemäß dem [Risikoprojektionsvertrag](corp-agenda-risk-projection.md).
Es gibt keinen zusätzlichen übergeordneten Planowner. Gebundene optionale
Schutzverbesserungen dürfen neben einer bereits ausführbaren Scorelinie
konkurrieren. Kampagnenidentität und konkrete Fortbindung bleiben über
Defense-Aufbau und Runnerantworten erhalten; jede Fortsetzung wird neu quotiert.

Als eigener aktueller Zweck kann `safekeeping` eine noch nicht vollständig
finanzierte Agenda in ein nachweislich sichereres vorhandenes Remote auslagern.
Für den letzten Klick vor einer mehrzügigen Entwicklung gilt die enge
[Ausnahme bei gleicher Sicherheit](corp-agenda-risk-projection.md#agenda-vorsorglich-sichern-wertung-später-finanzieren).
Aktuelle Schutzmittel bleiben gebunden; spätere Advances erzeugen dafür keinen
Einbaublocker. `hold_safekept_agenda` hält dieselbe Agenda-/Fortkampagne,
veranlasst gegebenenfalls weiches mehrzügiges Funding und gibt den gewöhnlichen
Scoreweg erst nach neuer Finanzierungs- und Schutzprüfung frei. Der
[Sicherungsvertrag](corp-agenda-risk-projection.md#agenda-vorsorglich-sichern-wertung-später-finanzieren)
führt Zulassung, Priorität, aktuelle Liquiditätsreserve und native Nachweise.

Normale Entwicklungen mit örtlichen Zusatzmarkern verwenden die aktuelle
`corpAdvancePlanQuote` des Zielservers. Die Engine bestätigt die verbleibenden
Grundaktionskosten, den noch unverbrauchten Fortanlass und aktive Quellen
beziehungsweise exakte aktuelle Rez-Vorbereitungen. Score vergleicht vollständige
Abschlüsse einschließlich unabhängiger Kopienzahlungen und vorheriger Rezkosten;
der günstigere finanzierte Abschluss bleibt vor einer bloß kürzeren Linie.
Die Engine liefert in `corp-basic-advance-plan-v2` für jede Quelle
`creditsByActiveCopies` mit dem Preis bei einer bis zur maximalen Anzahl
aktiver Kopien derselben Definition. Score bestimmt die Zahl aus den
bereits aktiven Kopien und den für diesen Weg geplanten Rezzes. Auch eine
Kopie, deren Angebot abgelehnt wird, zählt für die anderen Zahlungen mit.
Score, Ambush und Economy verwenden im Zahlungsfenster das aktuelle Angebot.
Während der Entscheidung liefert die Quote nur noch die Preise der nächsten
Grundaktionen. Kann Score die Agenda damit im selben Zug günstiger werten,
verzichtet er auf den teureren Zusatzmarker. Fehlen dafür Aktionen, bleibt
die Beschleunigung verfügbar.
Quellenändernde Präfixe dürfen die Quote nicht weiterverwenden. Fehlende oder
veraltete Quotes für vorhandene Markerquellen scheitern sichtbar. Installieren,
Rezzen und Entwickeln werden an jedem echten Zustand mit aktuellen LegalActions
neu gebunden; die tatsächliche Bonus-Choice bleibt beim bestehenden Scoreowner.
Die Quote erscheint ausschließlich in der Korpansicht und wird im KI-DTO strikt
projiziert. Native Regressionen in
`corp/score/normal-advance-score-planning.native.test.ts` prüfen Wertungen aus HQ,
Vorbereitung, Mehrfachkopien, Preisvergleich, verbrauchten Anlass, Budget und
Sichtbarkeit. Eine Handinstallation als spätere Beschleunigung bleibt an den
bestehenden zurückgestellten Scoreparent und dessen konkreten Fort gebunden.

Bei der [Verteilung auf genau zwei Ziele](../card-rules/advancement-counter-placement.md)
bindet die Konversionssuche beide Zielinstanzen und ihre Mengen aus aktuellen
Engine-Entwicklungsangeboten. Sie zählt höchstens Gesamtmenge minus eins auf
dem Scoreziel. Ohne Nebenziel entsteht keine Route; eine spätere Installation
darf das gebundene Nebenziel nicht ersetzen. Die Choice übernimmt die
vollständige Verteilung desselben Score-Executors, ohne neue Zielbewertung.
`tests/maintenance-window/parallel-sign-off/ai.native.test.ts` prüft native
Actionwahl, Fortsetzung, Anwendung, Replay und die fehlende Zweitzielroute.

Statische Markerfakten unterscheiden die Erzeugung eines Vorrats von dessen
tatsächlichem Verbraucher. `add_counters_on_score` allein begründet weder
Run-Ende-Schutz noch zusätzliche Aktionen. Eine Run-Ende-Bank verlangt eine
aktivierte Run-Fähigkeit, die denselben eigenen Markertyp für ein erfolgloses
Run-Ende verbraucht. Eigene Zusatzaktionen benötigen ihren tatsächlichen
Verbraucher mit positivem Netto-Aktionsgewinn; Archives-Installation bleibt
eine eigenständige Wiederaufbauwirkung. Die generischen Agenda- und Markerfakten
bleiben erhalten. Die Engine bietet und bezahlt jede konkrete Aktivierung neu.

Eine aktuelle Score-LegalAction zertifiziert deterministische unmittelbare
Creditwirkungen über `corp-score-credit-outcome-quote-v1`, gebunden an Quelle
und StateVersion. Der signierte liquide Saldo umfasst auch den Verlust des
gesamten Guthabens unter einer Scoreschwelle. Strikter KI-DTO und
Ressourcenprojektion erhalten diesen Engine-Beleg bis in die Restzugsuche;
ein kostenloser Score ist deshalb nicht automatisch creditneutral. Gehostete
Pools und noch offene Choices sind keine zertifizierte liquide Auszahlung.
Eine widersprüchliche aktuelle Quote scheitert sichtbar am Faktenconsumer.

Die aktuelle Variantenwertung eines Fort-Stärkebonus konsumiert ausschließlich
`score.fort_ice_strength_modifier` und den bereits in der Score-LegalAction
gebundenen `selectedServerId`. Ein einzelner nach dem Score ausgewählter
ICE-Marker trägt dagegen `score.selected_ice_strength_modifier`; seine Auswahl
bleibt beim bestehenden Defense-Dienst und der gebundenen Score-Choice.
Ein solcher Einzel-ICE-Effekt verlangt keinen erfundenen Fortparameter.
Fehlende tatsächliche Fortbindungen scheitern weiterhin sichtbar.

Das Deckstrategieprofil `deck-strategy-profile-v5` zählt bei der Corp
die Kopien pro Unterstützungsmerkmal. Mehrere passende Signale einer Karte
erklären den Beitrag, erhöhen aber die Kopienzahl innerhalb desselben
Merkmals nicht. Verschiedene Verwendungen derselben Karte bleiben sichtbar.

- Die Wertungsbeschleunigung, der Wertungsplan und das Fortschrittsfenster
  verwenden gemeinsame Kriterien für Marker, zusätzliche Aktionen und
  passende Ermäßigungen. Eine aktivierbare Agenda allein belegt keine
  Beschleunigung. Ein Rabatt ohne Ziel trägt weder die schnelle Wertung
  noch das Wertungsfort als Strategie. Das Inventar hält Zielkarten,
  erforderliche Wertung oder Rezzen und Fortbindung fest.
- Die Vorbereitung unterscheidet sofortige Aktionen, spätere Aktionen aus
  einem Vorrat, Erstattungen und Wertungen mit Installationsfrist. Wer
  einen Marker als Einkommen nutzt, kann ihn nicht mehr übertragen.
- Die Wirtschaftsmerkmale unterscheiden Betriebseinnahmen, Erträge beim
  Rezzen und Auszahlungen mit oder ohne Klick. Ein Speicher eigener Credits
  oder ein reines Trace-Budget deckt keine allgemeine Finanzierung.
  `economy.rd_liquidation` trägt zu Einkommen und Rez-Reserve bei.
  Die Auszahlung kostet Karten aus F&E. Das Profil beschreibt das Potenzial,
  die konkrete Nutzung und das Risiko der Deckerschöpfung bewertet der Plan.
- Die ICE-Dichte verwendet nur ICE. Das Profil erfasst auch bedingte
  Run-Enden und spätere Programmverluste als Potenzial. Eine Sperre oder
  Verzögerung durch ein Upgrade kann das Fort schützen. Ein Effekt auf
  der gestohlenen Agenda selbst schützt keine zweite Agenda. Ein Effekt,
  der einen Tag voraussetzt, liefert keinen ersten Tag.

Die statische Kapazität ist keine aktuelle Aktionszulassung. Die konkrete
Planung prüft verfügbare Quelle, Kosten, konkurrierende Verwendungen,
Gegenspiel und Frist anhand der zulässigen Sicht und der Engine-Angebote.

Die Schutzbewertung für den nächsten Runnerzug berücksichtigt neben liquiden
Credits die öffentlich gespeicherten, dann auszahlbaren Credits. Die Engine
ermittelt aus kanonischen Fähigkeiten den maximalen garantierten Ertrag in
den vor dem Run verfügbaren Aktionen: Eine Auszahlung ersetzt einen
Basiseinkommensklick, jede Quelle wird höchstens einmal genutzt. Verdeckte
Handkarten, zukünftige Ladungen und während eines laufenden Runs nicht
ausführbare Auszahlungen gehören nicht zu diesem Budget. Schutzquote,
finanzierte Installationsroute, Zentralreserve und Reifezertifikat verwenden
denselben Zukunftshorizont; ein laufender Run behält sein aktuelles Budget.

HQ-Agendaexposition macht die Installation dringlich, reserviert jedoch nicht
alle späteren Advances als harte Aktionen dieses Zuges. Nur die tatsächliche
Abschlussfrist `last_draw_window` oder `current_turn_only` bindet diese gesamte
Aktionsfolge sofort. Der konkrete Schutzparent darf deshalb erst wirksame ICE
installieren, während Credits für den mehrzügigen Score weiter reserviert
bleiben. Echte Abschlussfristen werden dadurch nicht verschoben.

Füllen bekannte Agenden bereits die gesamte HQ-Handkapazität, schafft das
Ablegen einer Nichtagenda keinen Agendaplatz. Der Score-Owner darf dann einen
ausdrücklich risikobehafteten, Engine-gequoteten Abschluss spätestens im
nächsten Corp-Zug beginnen. Dafür benötigt er einen vorhandenen leeren Remote
mit gequoteter ICE-Interaktion, vollständige Score- und Aktionsreserven und
eine vollständige Defense-Quote für das Runnerfenster nach genau dieser
Installation. Die Quote muss zur Action und StateVersion gehören. Ihr
Schutzziel darf auch durch weitere Credits oder Aktionen nicht erreichbar
sein. Die Bewertung des aktuellen Bretts dient der Vorbereitung und kann
eine offene Runnerentscheidung nach dem Einbau nicht auflösen. Bleibt
etwa ein Ersatzteilhandel am Zugbeginn offen oder ist die Rez-Suche
unvollständig, entfällt diese freiwillige Ausnahme. Die eigenständigen
Fristen bei knappem R&D und erzwungenem Agendaabwurf bleiben bestehen.
Gehaltene installierbare ICE, unbekannte Quotes, unmittelbare oder
kombinierte Diebstahlsiege und die
bestehende Remote-Reifeprüfung sperren diesen Versuch. Die Quote bleibt als
ungeschützt ausgewiesen; sie wird nicht nachträglich zu sicherem Schutz erklärt.
Bereits geschützte Geschwisterrouten erhalten unter demselben HQ-Druck ebenfalls
Dringlichkeit und behalten ihren Risikovorteil. Nach Installation werden
Fortschritt und Gegnerreaktion am bestehenden Score-Parent neu gebunden.

Die mehrzügige Agenda-Flood-Entwicklung bei knappem R&D darf riskante
Scoreversuche zulassen. Erreicht ein Diebstahl dieser Agenda jedoch unmittelbar
die Runner-Siegschwelle, ersetzt diese Dringlichkeit keinen Schutzbeleg:
Dieselbe Route benötigt den erfüllten, aktuellen `protectionNeed` des
Scoreparents. Nichtterminale Exposition, der eigenständig geprüfte
Same-Turn-Abschluss und die gesonderte erzwungene Discard-Entlastung behalten
ihre bestehenden Zulassungsverträge.

Die Agenda-Flood-Ausnahme prüft auch mehrere erreichbare offene Remotes im
selben Runnerzug. Eine neu installierte Agenda ohne ICE, weitere Rootkarten
oder eigene Zugriffskosten kann zusammen mit anderen eindeutig offenen Agenden
die Siegschwelle erreichen. Der Score-Owner berücksichtigt das aktuelle
Runner-Aktionsbudget und verlangt dann denselben gebundenen Schutzbeleg.
Andere Zugriffsrisiken behalten ihre regulären Quotes. In Paarung 730, G6 D414
reicht die zweite offene Zwei-Punkte-Agenda bei vier Runnerpunkten zum Sieg
im nächsten Zug. Der Gegenfall mit nur einer solchen Agenda bleibt zulässig.

Ein weiterer Zugriff kann über einen bestehenden Remote mit ICE führen.
Für diesen eng begrenzten Fall reserviert die Quote zwei Runner-Run-Klicks.
Eine öffentliche Auszahlung aus einem geladenen Credit-Speicher ersetzt eine
der übrigen Vorbereitungsaktionen. Aus der gemeinsamen liquiden Bank
reserviert die Quote zuerst die bekannten Steal-Kosten der neuen Agenda.
Die beste finanzierbare Rezvariante des vorhandenen Pfads wird mit der
Restbank und dem rungebundenen Bad-Publicity-Budget geprüft. Der bestehende
ICE-Pfad muss ohne weitere Schäden durchführbar sein. Ein direkter
Zugriffsschaden auf der neuen Agenda ist nur quotierbar, wenn der aktuelle
Runner-Handumfang ihn deckt. Kann die Corp nach dem Einbau noch den Schutz
oder die Wertung der vorhandenen Agenda herstellen, liefert dieser Vergleich
keinen terminalen Beleg. In Paarung 735, G20 D300 reichen Broker, aktuelle
Handkarten und zwei Run-Klicks selbst gegen Fire Wall, den teureren
Sphinx-Sentry-Rez und zwei Steal-Credits für Fetal AI aus.

Der Score-Owner veröffentlicht die aktuelle Install-/Advance-Zulassung als
typisiertes `routeAssessment`. Schutzreife, unbekannte Schutzbewertung und
zurückgestellte letzte Installationsklicks werden daraus gelesen; Evidence
erklärt denselben Zustand. Funding-, Rush- und Parent-Dominanzübergänge
aktualisieren den fachlichen Zustand ausdrücklich. Ein exakter Same-Turn-
Konversionspfad trägt zusätzlich `sameTurnConversionProof: engine_quoted_path`
aus dem bestehenden Engine-gequoteten Pfad. Projektvergleich und
Zusammenführung lesen diesen Nachweis und die gebundenen Routenfakten,
niemals Evidence-Präfixe oder die Gleichheit von Erklärungstexten.

Ein aktueller `convert_agenda`-Kopf mit diesem Nachweis und gebundenem
Credit-Horizont erhält ebenfalls eine `score_continuation`-Zuglinie des
Score-Owners. Die exakte Operation darf dabei eine andere Quellinstanz als
die Agenda besitzen; Action-ID, semantischer Routentyp und StateVersion
bleiben an denselben Konversionspfad gebunden. Dadurch werden solche
Operationsköpfe und direkte Advances mit derselben fachlichen Zugbewertung
verglichen, statt einen Konversionskopf über die generische Einzelaktion
anders zu gewichten.

Eine bereits als `sameTurnCloseout` belegte Konversion erhält keinen
zusätzlichen generischen Advancement-Suffix. Ihre zertifizierte Vollroute
enthält den benötigten Fortschritt bereits; eine weitere Projektion würde
eine andere Klick-/Creditfolge erfinden und den Fortschritt doppelt bewerten.
Auch andere Installationslinien erhalten keinen ungequoteten Advance-Suffix.
Native ICE-/Credit-plus-Agenda-Präfixe tragen ihre wirklichen Kosten und
Nachherfakten; nach dem aktuellen Kopf folgen Beobachtung und erneute
Materialisierung. Eine alte Nachherquote wird nicht hinter anderen Suchköpfen
weiterverwendet oder als zweiter Fortschrittsgewinn gebucht.

Bei vollständig gequoteten festen Same-Turn-Pfaden vergleichen Score-Assessment
und autoritative Agenda-Zuglinie die gesamten verbleibenden Aktionen und Credits
aus `sameTurnConversionResourceCost` desselben aktuellen Engine-Pfads. Ein
projizierter Advance nach einer Neuinstallation erzeugt für denselben fertigen
Score keinen zusätzlichen Fortschrittsbonus. Mehr nichtterminale Punkte bleiben
ein eigener Nutzen; überschüssige Punkte nach einem Sieg bleiben wertneutral.
Veraltete oder ungültige veröffentlichte Kosten scheitern strukturiert.
Aktionsgenerierende Pfade ohne Einkommenspräfix veröffentlichen getrennt
`sameTurnConversionGeneratedActionCost` mit vollständigen Creditkosten,
verbrauchten und erzeugten Aktionen desselben Pfads. Nur die Bewertung zieht
daraus den verbleibenden Verbrauch ursprünglicher Aktionen; die feste
Budget-/Reservierungsquote wird dadurch nicht erweitert. Ein Einkommenspräfix
behält seine gesonderte bestehende Konversionsbewertung. Paarung
587, Runde 1, G33 D162 belegt zwei Punkte für 3 statt 6 Credits bei jeweils drei
Aktionen; der native Regressionstest bindet den bestehenden Venice-Parent.
Auch ein exakt an den Scoreparent gebundener Konversionskopf liefert seine
Agenda-Zugquote auf derselben Bewertungsskala wie Installation und Advance.
Die Operation erhält keinen separaten hohen Assessment-Payoff als Ersatz für
die fehlende Domainquote. Ihr Meilenstein bezeichnet einen angewandten
Konversionsschritt und behauptet keinen noch nicht ausgeführten Advance.
Runde2/G3/D235 sichert zusätzlich Layoffs auf der vorhandenen Zurich vor
Overtime und einer zusätzlichen offenen Marine-Installation.

Die Konversionssuche darf eine reine, unbedingte Advancement-Aktivierung mit
positiven Aktionskosten und ausschließlich festen Aktions-/Creditkosten
mehrfach verwenden, wenn die Engine ihre Wiederholbarkeit ausdrücklich
projiziert. Eine notwendige Rez-Vorbereitung wird einmal bezahlt; jede
Aktivierung verbraucht erneut ihre vollständigen Kosten. Bei unrezztem
installiertem Support gilt dieselbe enge mechanische Prüfung aus der
kanonischen Engine-Projektion; Fähigkeiten mit Limits sind ausgeschlossen.
Operationen und nicht ausdrücklich wiederholbare Fähigkeiten bleiben
einmalige Ressourcen. Der Pool bereits verfügbarer Quellen erfasst auch die
Quellinstanz der nativen LegalAction. Dieselbe Handoperation darf nicht
zusätzlich als prospektive Operation erzeugt werden, wenn ihr natives
Capability kein separates `sourceCardId` trägt. Echte weitere Kartenkopien
behalten ihre eigenen Quellen; ausdrücklich wiederholbare installierte
Aktivierungen behalten ihre Wiederholbarkeit. Paarung 544, Runde 4, G11 D60
belegt die doppelt geplante Systematic-Layoffs-Kopie und die dadurch unmögliche
Retreat-Konversion; native und echte Engine-Gegenfälle sichern Quellenzahl,
knappe Finanzierung und den bereits installierten Scoreverbraucher.
Ziel, Root, Executor, StateVersion und jede folgende
Choice werden vor jedem nativen Schritt erneut gebunden. Der Nachweis aus
Paarung 492, Diagnose-Runde 2, G26 D299 umfasst zwei Aktivierungen auf derselben
Agenda; ein Root-Austausch darf die dafür nötige Supportkarte nicht zerstören.

Wenn dieselbe aktuelle Beschleunigungsaktion mehrere gequotete Agenden
bedienen kann, veröffentlicht die Score-Discovery alle an diese Aktion
gebundenen Agenda-/Server-Parents. Sie wählt nicht vor der fachlichen
Zusammenführung nur einen Zielparent und verliert dadurch die übrigen
Konversionsanfänge. Die bestehende Zusammenführung und Ressourcenprüfung
vergleichen anschließend die vollständigen Parents; jede Ausführung bindet
weiter genau eine aktuelle LegalAction und ihre Choices. Aktionsklassifikation
und Materialisierung erhalten damit dieselben gequoteten Konversionsfakten.

Nach der Asseterhaltungsprüfung verdrängt eine vollständig gequotete,
ausführbare Konversion einer HQ-Agenda in einem vorbereiteten Remote auch
die entsprechende Konversionsvariante in einem neu zu eröffnenden Remote.
Diese bereits für direkte Installationen geltende Zielbindung wird damit
auch vor einem gemeinsamen Beschleunigungsschritt erhalten. Andere
Zielagenden bleiben verfügbar; ein zur Asseterhaltung benötigter neuer
Remote wird nicht verdrängt.

Bei einer vollständig finanzierten Installation mit Wertung im selben Zug
darf der vorbereitete Remote den neuen nur verdrängen, wenn dieselbe Agenda
dort ebenfalls in diesem Zug für mindestens gleich viele Punkte gewertet
werden kann. Würde die Installation den benötigten Markenspender trashen,
erhält die Planwahl die belegte Wertungsroute im neuen Remote. Der
Score-Owner prüft anschließend die Reserven für die gesamte Route (SP-883).

Vor dem Erhalt einer vorbereiteten Agenda-/Remotebindung vergleicht der
Score-Owner bereits zugelassene terminale HQ-Agendas für denselben Remote.
Eine bereits zugelassene siegbringende HQ-Agenda verdrängt auch die
nichtterminale Vorbereitung im selben Remote, wenn die aktuelle Enginequote
den Abschluss spätestens im nächsten Corp-Zug bestätigt. Dafür sind ein
vollständiger, aktueller und finanzierter Schutzbeleg mit Zugriffswahrscheinlichkeit
null, die erhaltene Score-/Aktionsreserve sowie genügend Punkte nach allen
Verteidigungskosten erforderlich. Eine bereits installierte oder selbst
siegbringende Vorbereitung, ein anderes Ziel, fehlender Pflichtdraw oder
unvollständige Quotes erhalten diese Verdrängung nicht. Der zurückgestellte
Parent veröffentlicht `corp_winning_score_sibling_dominates` und fordert keine
weitere Finanzierung an. Paarung 591, G40 D274, belegt Theorem Proof zum Sieg
statt Superserum auf sechs Punkte; der Gegenverlauf umfasst den folgenden
Runnerzug und den vollständigen Score.

Eine mit aktueller Engine-Horizontquote früher abschließbare Agenda verdrängt
die langsamere Vorbereitung nur bei höchstens gleichen Installations- und
Scorekosten, ohne zusätzliche Steal-Punkte oder höheres Zugriffsrisiko und
mit vollständiger Score-/Defense-Finanzierung. Defense-Punktkosten dürfen
den terminalen Score nicht aufheben. Bei unquantifiziertem Schutz gilt der
Vergleich ausschließlich für dieselbe vollständig gerezzte Topologie,
nichtterminale gegnerische Steals und bereits zugelassene, bezahlbare Routen;
er zertifiziert den Schutz nicht nachträglich. Unterschiedliche Remotes,
blockierte Routen, nichtterminale Ziele und installierte Agendas erhalten
dadurch keine neue Zulassung. Die verdrängte Vorbereitung veröffentlicht
`corp_shorter_terminal_score_route_dominates` und beansprucht keine weitere
Score-Finanzierung. Plan-, Step-, Route- und Zugbindungsprüfung bleiben beim
bestehenden Score-Owner und Scheduler.

Die gleichzügige Scorekonversion verwendet für sichtbare Bonuspunktagendas
unter dem bestehenden `corp.score_agenda`-Parent eine reine Enginequote des
Punktwerts nach den geplanten Advances. Engineeffekt und Quote teilen die
Bonusberechnung; effektive sichtbare Schwierigkeit und Counterziel bleiben
explizit gebunden. Der kleinste siegbringende Counterstand darf auch mehrere
Bonusschwellen umfassen. Quote und Pfad sind keine neue Legalitätsautorität:
Klicks, Credits, Quelle und aktueller erster Advance müssen vollständig
finanziert und an die echte LegalAction gebunden sein.

Eine solche belegte terminale Folge darf beim Zusammenführen desselben
Agendaprojekts nicht durch dessen nichtterminalen Basisscore verdrängt werden.
Der Score-Owner klassifiziert den verdrängten Sofortscore ausdrücklich.
Ein bereits siegbringender Sofortscore behält den kürzeren Abschluss; ein
nichtterminaler Zusatzpunkt rechtfertigt im selben Projekt keine zusätzlichen
Kosten vor dem direkten Score. Unterschiedliche Agendas behalten außerhalb
terminaler Siege ihren Punktvergleich. Fehlende Definitionen oder ungültige
Enginequotes brechen mit strukturierter Ursache ab. Paarung 556 R1 G31 D430
belegt bei fünf Punkten Babylon mit drei Countern und zwei verfügbaren
Klicks/Credits: zwei Advances und Score ergeben sieben Punkte; der frühere
Sofortscore ergab nur sechs.

Innerhalb bereits zugelassener terminaler Scoreprojekte bewertet der
Score-Owner den Sieg mit einheitlichem Punktnutzen. Überzählige Agendapunkte
und Strategieunterstützung für Züge nach dem Spielende erhöhen diesen Wert
nicht. Verbleibende Advance-Aktionen, Credits, gebundener Fortschritt und die
aktuelle Expositionsbewertung bleiben wirksam. Die Regel ändert weder
Zulassung, Prioritätsklasse noch Schutz- oder Finanzierungsnachweise. Vor
dem Matchpoint behalten Agendapunkte und spätere Strategieunterstützung
ihren Wert. Der native Nachweis aus Paarung 553, Diagnose-Runde 3, G22 D424
vergleicht bei sechs Punkten dieselbe Remote mit einer Drei- und einer
Fünf-Advance-Siegesagenda; die langsamere Route darf keinen Zusatznutzen aus
ihren überzähligen Punkten ziehen. Derselbe Score-Owner veröffentlicht diesen
Punktnutzen und die verbleibende Aktions-/Creditbelastung auch in seiner
Agenda-Zuglinie; die autoritative Restzugsuche darf die Kosten nicht wieder
verlieren. Eine gespeicherte bereits gewählte Parentbindung wird dadurch
nicht nachträglich als sicher dominiert behauptet.

Bei einem unmittelbaren nichtterminalen Score unterscheidet der Score-Owner
Zielvarianten auch nach dem kanonischen Stärkezuwachs auf bereits vorhandener
eigener ICE im konkret gewählten Fort. Quelle, aktuelle LegalAction,
StateVersion, Zielserver und endlicher Effektbetrag bleiben gebunden;
fehlende Bindungen scheitern strukturiert. Das ist keine Schutzquote oder
neue ICE-Allokation. Leere Forts bleiben legale Angebote, und ein Score ohne
aktuell verstärkte ICE bleibt ausführbar. Nach einem sofortigen Sieg erhält
der spätere Stärkezuwachs keinen Zusatzwert. Paarung 657 D55 sichert die
native Wahl eines wirkenden Ziels statt der ungeschützten Archives ab.

Ein vollständig geschützter Matchpoint-Score im direkt folgenden Corp-Zug darf
einen fehlenden Advance-Credit erst dort verdienen. Die gebundene Enginequote
muss Kapazität für die verbleibenden Advances und einen zusätzlichen
Basiscredit-Klick belegen. Vor dem Runner-Zug kann die Folge einen Advance
vorsehen. Dieser Advance, der Rez und unabhängige Reserven werden aus dem
vorhandenen Guthaben gedeckt.
Bekannte Credit-Schuld oder ein durch die Defense verlorener Matchpoint
verhindern diese Zulassung. Score vergleicht die Schutzbewertung des
konkreten Einbaus und prüft den aktuellen Advance im nativ projizierten
Runner-Fenster erneut. Im folgenden Corp-Zug bindet Economy die aktuelle
Credit-Aktion unter demselben Score-Parent.

Im [nativen Matchpoint-Test](../../../packages/ai/src/evaluation/decision-checkpoints/terminal-score-horizon.native.test.ts)
installiert die KI bei vier Corp-Credits Unlisted Research Lab und legt vor
dem Runner-Zug einen Advance. Puzzle stoppt den vorbereiteten Run für zwei
Credits. Der Score im folgenden Corp-Zug verwendet zwei Advances und einen
Basiscredit. Zwei verfügbare Klicks reichen für diese Fortsetzung nicht.
Die kontrollierte Theorem-Proof-Route benötigte zwei zusätzliche
Runner-Züge. Im zweiten Fixture bei fünf Credits erreicht der Runner nach
Ziehen und Installation von Krash beide Agendas und gewinnt in beiden
Varianten im selben Runner-Zug. Die
[Matchpoint-Fixtures](../../../packages/ai/src/evaluation/decision-checkpoints/terminal-score-horizon.native.test-support.ts)
binden diese Ausgangsstellungen.

Ein bereits zugelassenes, aktuell ausführbares terminales Scoreprojekt erhält
P3 auch dann, wenn die Wertung einen weiteren eigenen Zug benötigt. Es darf
nicht allein wegen fehlender unmittelbarer Wertung auf P4 hinter den Aufbau
eines neuen Notfallprojekts fallen. Die vorhandene Zulassung, Schutzquote,
Finanzierung und vollständige Ressourcenbewertung bleiben Voraussetzung.
Ein aktueller Sieg bleibt P1, tatsächliche Überlebensarbeit P2; gewöhnlicher
nichtterminaler Fortschritt erhält dadurch keinen Dringlichkeitsbonus.

Eine Agenda darf auch auf dem letzten Klick installiert werden,
wenn die aktuelle, exakt an Agenda und Zielserver gebundene Engine-Quote den
Abschluss im nächsten Corp-Zug bestätigt und der Defense-Owner bereits
finanzierten Schutz und den bis zum Score fälligen Creditbedarf mit der
verfügbaren Aktionskapazität zertifiziert. Bei einer Matchpointagenda muss der gequotete Agendapunktestand
nach der Defense zusammen mit dem Score weiterhin zum Sieg reichen.
Fehlende oder veraltete Quotes,
unzureichende nächste Action Capacity, fehlende Finanzierung und ein durch
Rez-Punktkosten verlorener Matchpoint öffnen diese Zulassung nicht. Das ist
eine reguläre Fortentwicklung desselben Score-Parents; der nächste Zustand
wird nach Installation und Gegnerzug erneut validiert. Regression:
Paarung 475, Kontrollrunde 2, G20 D355.

Kann dieselbe Agenda auf dem letzten Klick bereits in ein geschütztes Fort
mit zertifiziertem Abschluss im nächsten Corp-Zug einziehen, verdrängt ein
noch ungeschütztes Alternativziel diesen Weg nicht durch weitere Aufbau-
oder Finanzierungsbedarfe. Der Score-Owner kennzeichnet den blockierten
Geschwisterpfad vor der Support-Erzeugung als zurückgestellt. Economy und
Defense dürfen dafür keinen neuen Support veröffentlichen; ein alter
residenter Bedarf wird mit dem aktuellen Signal abgelöst. Diese eng begrenzte
Zielkonkurrenz setzt eine aktuelle Quote mit null öffentlicher
Zugriffserfolgswahrscheinlichkeit, vollständiger Finanzierung und ohne
Agendapunktverlust voraus. Andere Agenden, ausführbare Alternativen und
echte terminale Linien behalten ihre eigene Bewertung. Die native Regression
`protected-fort-score-handoff.native.test.ts` prüft Fortaufbau, Einbau ohne
Matchpoint, Rez durch den Defense-Owner und Wertung im folgenden Zug samt
Replay und StateHash. Ein ungeschütztes Fort wird dadurch nicht zugelassen.

Innerhalb derselben Prioritätsklasse bewertet der Score-Owner einen aktuell
ausführbaren Abschluss höher als bloßes Advancement unter Expositionsdruck.

Die Bedrohung einer zweiten Agenda rechtfertigt keine Verteilung der letzten
Klicks, durch die beide Abschlüsse ausfallen. Terminale Verlustvermeidung und
terminaler eigener Score behalten ihre gesonderten Prioritätsklassen; die
aktuelle Ressourcen- und Routenzulassung wird weiterhin vor jeder Aktion
revalidiert.

Eine gleichzügige Scorefolge schützt die bestehende finanzierte Zentralreserve
mit dem liquiden Guthaben nach der tatsächlichen Scorewirkung. Eine kanonische
Schwellenwirkung kann dieses Guthaben auch vollständig löschen. Die Quote darf
dann den Wert vor der Auszahlung nicht als verbleibende Rezreserve behandeln.
Auch vorgeschaltete Finanzierungsklicks werden durch dieselbe Schwellenfunktion
gerechnet: Ein zusätzlicher Credit unterhalb der Schwelle bleibt nach dem Score
nicht erhalten. Der bestehende Score-Owner verlangt nur dann diese Vorbereitung,
wenn alle Finanzierungsschritte und die vollständige Konversion noch in den Zug
passen. Ein unmittelbar terminaler Score behält seine vorhandene Ausnahme.

Eine kostenlose ICE-Aktivierung beim Werten kann die aktuelle Reserve für
genau diese ICE-Instanz erfüllen. Der Wertungsplan muss eine installierte
Agenda mit vollständig finanzierter Folge gewöhnlicher Entwicklungen im
laufenden Zug abschließen können. Der Engine-Nachweis für die Entwicklung
endet vor der Auswahl. Die Verteidigung bestimmt ihr aktuelles Ziel wie bei
der späteren Wertung. Nur ein fester Aktivierungsmodus ohne Zusatzkosten
kann einen einzelnen vollständigen Schutzanspruch für dieselbe Zentrale
decken. Weitere Ansprüche, Teilabsicherung, bezahlte Begegnungseffekte und
bloße Verteuerung des Zugriffs bleiben außerhalb dieses Nachweises.

Sinkt das Guthaben nach einem Entwicklungsschritt unter den Preis des ICE,
kann die Verteidigung erneut Mittel anfordern. Bei einem einzigen
zugelassenen Wertungsprojekt prüft sie dann den konkreten Bedarf mit
Instanz, Server und Preis gegen das erneut ermittelte Ziel. Eine andere
Karte am selben Server erfüllt ihn auch bei höheren Kosten nicht. Die
Wirkung liefert keine liquiden Credits. Die tatsächliche Wertung bindet
die Auswahl an den aktuellen Plan und die aktuelle Aktion. Erst ihre
Ausführung aktiviert das ICE. Dieselbe Fachprüfung gilt für Oldboy und
Maestro.

Ein Score-Finanzierungsbedarf erlaubt einzelne garantierte Teilbeträge nur
bei der ausdrücklichen Frist `multi_turn`. Für `current_turn` und
`next_corp_turn` muss die gesamte Finanzierung vor dieser Frist erreichbar
sein. Eine unerreichbare harte Frist erzeugt keinen ausführbaren Teilkopf;
die Fundingquote weist sie mit
`corp_score_funding_hard_deadline_unreachable` aus. Die bestehende mehrzügige
Finanzierung und vollständig gedeckte zeitkritische Routen bleiben erhalten.
Paarung 571 belegt den Fehler mit Corporate War: 15 Credits vor Installation,
neun vor dem Score und null danach ließen eine bestehende terminale
HQ-Rezreserve verschwinden. Die frühere unbedingte Auszahlungskontrolle und
ausreichend finanzierte beziehungsweise terminale Gegenfälle bleiben erhalten.

Auch bei einer beschleunigten Konversion stammen die verbleibenden
Advancement-Klicks und Score-Credits aus den Engine-gequoteten Folgeschritten.
Ein bereits nachgewiesener Abschluss macht diese Folgekosten nicht null.
Die Bewertung verwendet denselben Horizont nach der ersten Aktion wie bei
einem normalen Advance; ein vorgeschalteter Economy-Schritt behält seinen
vollständigen danach zu finanzierenden Scorebedarf.

Bei einer Agenda aus HQ stammt die benötigte Advancement-Zahl aus der
aktuellen Engine-Installationsquote für genau diese Agenda und diesen
Zielserver. Der sichtbare HQ-Wert enthält keinen lokalen Regionsrabatt.
Konversionssuche und direkte Scoreline-Prüfung lesen dieselbe Quote; fehlt
ihre Karten-, Server- oder StateVersion-Bindung, scheitert der Pfad mit einer
strukturierten Diagnose. Ein unvollständiger Folgeturn-Horizont entwertet
nicht die separat gequotete Schwierigkeit.

Das Fehlen einer Agenda in HQ erzeugt keinen generischen Score-Parent und
keinen Auftrag, nach unbekanntem Agendamaterial zu ziehen. Der Score-Owner
beginnt mit einer konkret verfügbaren Agenda oder einer aktuell gequoteten
Punktkonversion. Bis dahin dürfen vorhandenes Handpotenzial, Economy und
Defense aufgebaut werden; der normale Mandatory Draw liefert neue Karten.
Ein optionaler Draw benötigt einen unabhängig begründeten Bedarf, etwa die
Suche nach fehlender wirksamer ICE. Eine bekannte bedrohte Agenda in R&D wäre
ein konkreter Informations-/Defense-Fall und darf nur aus dafür tatsächlich
verfügbaren side-sicheren Fakten begründet werden. Weder allgemeine
Agendadichte noch eine leere Agenda-Hand ersetzen diesen Nachweis.

Bei einer konkret zugelassenen Defense-Suche zählt die Netto-Handänderung
einschließlich des Verbrauchs einer ausgespielten Operation. Ein voller HQ
darf eine Operation mit netto einer zusätzlichen Handkarte ebenso wie einen
einfachen Draw für einen begrenzten Suchschritt zulassen. Die exakte
Folgekapazität, ein gebundener Installations-/Cleanup-Schritt und die
verbleibende Pflichtziehreserve werden weiterhin vom Draw-Bedarf und der
gemeinsamen Zulassung geprüft. Ein früher pauschaler Kapazitätsfilter darf
diese Prüfung weder ersetzen noch für Operationen verschärfen.

Eine bereits gefüllte Counterbank darf einen vollständig finanzierten Score
im aktuellen Corp-Zug auch dann bedienen, wenn ihr Remote im nächsten
Runner-Zug erreichbar wäre. Für den Aufbau prüft die Korp den Schutz der Bank.
Die [begrenzte Vorbereitung von Panzer Division](#deckstrategie-für-finanzierte-wertungsforts-und-markentransfer)
ist die einzige Ausnahme. Der Schutz der Bank ist für den unmittelbar
ausführbaren Verbrauch unerheblich. Eine installierte, mit derselben Bank abschließbare Agenda hat
Vorrang vor einer weiteren Installation, die dieselben Counter beansprucht.
Ausgenommen ist ein neuer sofortiger Spielsieg, wenn die vorhandenen Ziele
nicht terminal sind. Alle passenden installierten Ziele werden mit ihrer
konkreten Karten- und Serverbindung dem Score-Owner angeboten; seine normale
Priorisierung wählt den Abschluss. Vollständig avancierte Agenden beanspruchen
keine Bankcounter (Regressionen: Paarung 461, Runde 5, G10 D139 und G40 D203).

Vor einer bereits zugelassenen Agenda-Installation, die eine gefüllte
Counterbank ersetzt, erhält derselbe Score-Parent deren kostenlose Liquidität.
Er bindet zuerst die aktuelle kostenfreie Rez- beziehungsweise Counterauszahlung
an die genaue zu ersetzende Instanz, den Server und die Installationsaction.
Nach jedem Schritt werden Installation, Schutz, Finanzierung und Counterzahl
neu geprüft. Priorität, Agendaziel und Expositionskosten bleiben erhalten.
Bezahlte Vorbereitungen, nicht zugelassene Installationen, fremde
Countertransfer-Ansprüche und ein bereits ausführbarer Spielsieg öffnen
diese Vorbereitung nicht. Die vorhandene sichere Bank wird dadurch nicht zu
einem freien Economy-Auftrag. Paarung 567, Runde 2, G40 D123 sowie Runde 3,
G17 D122 belegen den sonst vollständigen Verlust von zwei beziehungsweise
drei kostenlos auszahlbaren Countern beim Ersetzen durch Tycho Extension.

Ein installierter Counterbank-Scoreverbraucher steht im Root eines anderen
Remote-Servers. Sichtbare Agenden in Zentralzonen, insbesondere in Archives,
sind keine installierten Transfer- oder Scoreziele. Die Root-Darstellung einer
Zentralzone ersetzt diesen Nachweis nicht (Paarung 482, Runde 1, G20 D378).

Der Aufbau einer Counterbank bewahrt bereits finanzierte zentrale
Verteidigungsreserven. Der Score-Owner vergleicht dafür die exakten aktuellen
Advance-Kosten mit den vorhandenen Defense-Facts für Schutz und terminale
Tax-/Schadenswirkung. Ein zukünftiges Investment darf einen gerade durch
Counterauszahlung erreichten Rezbedarf nicht sofort wieder öffnen. Der
Defense-Owner darf die aktuelle Auszahlung weiterhin anfordern; vollständige
aktuelle Agenda-Konversionen behalten ihre eigene Zulassung und Priorität.
Damit entsteht weder eine feste Counterzahl noch ein eigener Chooser
(Regression: Paarung 547, Runde 1, G5 D315–320; positive Aufbau- und
Konversionsköpfe G1 D265/D275).

Jede gewählte Advancement-Verteilung trägt vor der Operation ihre vollständige
Ziel-/Mengenbindung aus dem gewählten Scorepfad. Das gilt auch für zwei Counter
auf nur eine Agenda. Die folgende Choice gleicht ausschließlich diese Verteilung
mit den aktuellen Optionen ab; sie darf keinen Counter auf eine andere fast
fertige Agenda umleiten. Fehlt die Verteilung im Parent oder in seiner
Continuation, scheitert der Pfad mit `window_origin_missing` (Paarung 547,
Runde 1, G12 D175/D176).

Bei einer aktuellen aktivierten Markerplatzierung mit Überlastung verwendet
derselbe Scoreowner ausschließlich die von der Engine angebotenen
`advancementCounterEligibleTargetIds`. Eine gerade installierte Agenda wird
dadurch nicht zum Ziel einer auf seit Zugbeginn installierte Karten begrenzten
Wirkung. Der aktuelle Kostennachweis bestätigt Quelle, Wartungszustand,
Aktionsversion, Credits und Abschaltung. Die Turnprojektion endet am
`engine_continuation`-Fenster; sie erfindet weder eine wiederholte Aktivierung
der abgeschalteten Quelle noch zukünftige Rabatte. Die native Auswahl läuft
mit der bereits gebundenen Ziel-/Mengenverteilung im bestehenden
`corp.score_agenda`-Executor weiter.

Für den bezahlten Bonus nach einer Grundentwicklung liefern die gemeinsamen
Choice-Helfer ausschließlich aktuelle Fakten und Bindungen. Score, Ambush und
Economy bewerten ihre jeweiligen Ziele in ihren `*-normal-advance-choice.ts`-
Modulen. Sie erhalten konkrete Defense-, Score- und Verpflichtungsbudgets,
prüfen marginalen Fortschritt beziehungsweise Zugriff-/Konversionsnutzen und
bewerten jede Quellenkopie neu. Ein Verzicht trotz Guthaben ist ein reguläres
bewertetes Ergebnis. Der Engine-Ursprung bindet einen vorhandenen Executor über
die aktuelle Lease beziehungsweise die vorausgegangene Kopie; der Resolver
ändert diese Entscheidung nicht. Der gemeinsame Mechanikvertrag ist
[Entwicklungsmarker platzieren](../card-rules/advancement-counter-placement.md).

Für eine installierte Agenda unterscheidet der Scoreowner die vollständigen
Kosten der aktuellen Konversion von der bis zum nächsten Corp-Zug nötigen
Reserve. Eine Engine-Quote mit `creditsRequiredBeforeNextCorpTurn: 0` bedeutet
nicht, dass der nächste Advance ohne Finanzierung ausführbar wäre. Passen die
gequoteten Advances, der Score und die fehlenden Basiscredit-Aktionen gemeinsam
in den aktuellen Zug, veröffentlicht derselbe Parent den aktuellen Geldbedarf
und `sameTurnCloseout`. `corp.economy` führt den gebundenen Funding-Schritt aus;
ein terminaler Abschluss erhält P1. Ohne aktuelle Quote, ausreichende Klicks
oder exakte Basiscredit-Route entsteht dieser Nachweis nicht. Die Reserve für
den nächsten Zug bleibt ein eigener, unveränderter Horizont.

Die Klassifizierung eines normalen Advances prüft Konversionspfade mit
denselben aktuellen Funding-Kandidaten wie die Score-Discovery. Ersetzt eine
vollständig gequotete Konversion mit Economy-Präfix diesen Advance, bleibt
er unter dem Score-Owner ausdrücklich bis zum gebundenen ersten Schritt
zurückgestellt. Eine Prüfung ohne Funding-Eingaben darf die bereits
nachgewiesene Linie nicht verlieren und dadurch eine ownerlose LegalAction
erzeugen (Regression: Paarung 425, D196).

Auch eine Next-Turn-Fortsetzung ohne bisherige `actionIds` bindet bei der
terminalen Agenda-Schutzprüfung die aktuell validierte Advance-Action.
Verbraucht dieser Advance die letzte erforderliche Rezreserve, bleibt er
unter `corp.score_agenda` ausdrücklich zurückgestellt. Ein bereits vollständig
finanzierter Schutz mit Funding-Gap null macht den Advance nicht ownerlos;
nur der verfügbare Überschuss darf Fortschritt finanzieren. Paarung 458 D304
belegt den gebundenen Advance bei leerem Stack als Gegenprobe. Im nativen
Zustand kann die öffentliche Programmsuche die Rez-Pfade offenlassen. Dann
belegt die Quote keine finanzierte Verteidigung.

Eine vollständig gequotete leere Kostenliste zertifiziert null Klicks und
Credits. Ein nur mit Klickkosten ausgewiesener Advance kostet null Credits;
beide Fälle bleiben reguläre Scorefortentwicklung. Ein Engine-Payload-Feld,
das denselben bereits normalisierten Creditbetrag wiederholt, ist keine
zusätzliche Zahlung; abweichende Beträge oder andere Kostenarten bleiben
sichtbar und prüfpflichtig.

**Klasse:** `bounded_sequence` oder `strategic_campaign`
**Rolle:** Vordergrund, Closeout P1
**Status:** registrierter produktiver Owner; Fähigkeitsgrenzen siehe Einstieg.

Interne Modi:

```text
fast_advance
rush
remote_score
overadvance
counter_transfer
same_turn_closeout
```

Mögliche Phasen:

```text
select_agenda
select_score_path
fund_score_path
prepare_or_select_remote
install_agenda
generate_action_capacity
place_advancement
protect_window
score_agenda
closeout_or_repeat
```

Der Plan berechnet die vollständige Konversionsroute und reserviert:

- Agendaquelle;
- Zielserver;
- Credits;
- Klicks oder Action Capacity;
- Advancement-Counter;
- benötigte Schutz-/Rezreserve.

Bei gleichwertigen, bereits im aktuellen Zug vollständig ausführbaren
Scorepfaden vergleicht der Konversionsdienst die vollständigen Creditkosten
vor der Schrittzahl. Ein kürzerer Beschleunigungspfad darf keinen günstigeren
finanzierten Abschluss allein wegen seiner geringeren Schrittzahl verdrängen.
Bei gleichen Creditkosten bleibt die kürzere Folge vorrangig; unnötige
Action-Capacity-Quellen werden dadurch nicht verbraucht. Passt der normale
Pfad nicht in den aktuellen Klickhorizont, bleibt eine legal finanzierte
Beschleunigung regulär möglich. Paarung 489, Spiel 10, D129 belegt zwei
gequotete normale Advances statt einer zehn Credits teuren Beschleunigung
unter demselben Agenda-Parent.

Auch eine aktuell legale, regelbasierte Ressourcenumwandlung, die unmittelbar
Agendapunkte erzeugt, gehört als `convert_agenda`-Step diesem Owner. Ihr
Vertrag stammt vollständig aus derselben LegalAction: Quellregel, positive
Punktwirkung, aktive Verpflichtung, Credits, Klicks und StateVersion müssen
exakt gebunden sein. Der Plan darf weder Kartentext noch historische Kosten
rekonstruieren; ein unvollständiger Quote blockiert den Step fail-closed.
Auch diese Konversion veröffentlicht `sameTurnConversionProof`, den exakten
Credit-/Klickaufwand und den verbleibenden Credithorizont aus derselben
LegalAction. Dadurch durchläuft eine nichtterminale Verpflichtungsrückzahlung
die vorhandene gemeinsame Score-/Defense-Admission. Fehlt ein Credit zur
Schutzreserve, finanziert ein noch verfügbarer Basiscredit unter demselben
Score-Parent zuerst diese Lücke. Eine terminale Konversion bleibt P1.
Paarung 522 belegt die zuvor fehlende Quotebindung; native Kontrollen sichern
Ablehnung unterhalb, Admission genau an der Reservegrenze, die gebundene
Fundingfolge und den terminalen Punktgewinn ab.

Installieren, Advancen und Scoren sind Phasen derselben exakten
`corp.score_agenda`-Instanz. Eine aktuell legale Advance-Action ist deshalb
kein unbekannter Score-Schutz und kein unabhängiger Entwicklungskandidat,
sondern die Fortentwicklung des gebundenen Agenda-Parents. Sie behält dessen
exakte Planinstanz, Agenda-Instanz, Ziel, aktuell revalidierte
Prioritätsklasse P1 bis P4 und Evidence. Ein von ihr angeforderter Defense-
oder Economy-Support bindet seinerseits exakt diese Score-Planinstanz als
`parentInstanceId`.

Die exklusive Restzug-Obligation `urgent-exact-score-owner` setzt zusätzlich
einen aktuell pflichtzahlungssicheren Score-Head voraus. Derselbe vorab
geprüfte Headbestand bestimmt sowohl das dringende Prioritätsband als auch
den exklusiven Owner-Anspruch. Ein Advance, der die verpflichtende
Endzahlungsreserve verbrauchen würde, darf nicht den noch ausführbaren
Economy-Support seines Score-Parents verdrängen. Finanzierte exakte
Score-Heads behalten ihren Vorrang. Paarung 536, Originalseed-Nachspiel
G27/D424, belegt diese Gegenbedingung zu SP-003.

Die Zugplanung materialisiert bei installierten Agenden den aktuell legalen,
exakt gebundenen Advance- oder Score-Step als `score_continuation`. Eine
unbekannte Folgeaktion wird dabei nicht vorweggenommen. Ein veröffentlichter
Finanzierungsbedarf sperrt den direkten Agenda-Head bereits beim Produzenten;
derselbe Head darf nicht als generische Route erneut zugelassen werden.
Der Produzent liefert dazu `currentHeadPrerequisiteDisposition` als `ready`,
`awaits_published_funding` oder `no_exact_head`. Die Materialisierung
konsumiert dieses typisierte Feld; diagnostische Evidence-Texte sind keine
Zulassungsbedingung.
Der gebundene Economy-Support bleibt ausführbar. Der ausdrücklich gequotete
Scope `exact_install_only` bleibt eine eigenständige Installationszulassung.

Die bekannte Score-Schutzprojektion durchläuft auch gerezzte ICE ohne eigene
ETR-Subroutine. Eine erzeugte Break-Sperre gilt für den nächsten tatsächlichen
gerezzten Encounter; ungerezzte ICE verbraucht sie nicht. Die Alternative,
die Quellsubroutine zu brechen, bezahlt deren vollständige Strength- und
Breakkosten zusammen mit vorhandenen ETR-Breaks. Ein hoher Creditstand allein
zertifiziert keinen Zugriff durch eine ungebrochene Sperre.

Eine sichtbar aktive Installation aus dem Stack während eines Runs kann die
Breaker-Abdeckung im selben Run ändern. Bei einer darauf beruhenden
Zugriffssperre liefern der Schutz-Quote und die Rush-Risikobewertung eine
strukturierte Unsicherheit. Der öffentliche Stack-Zähler grenzt das Fenster
ab, die Programmauswahl bleibt verborgen. Ein bereits vollständig belegter
Zugriff und ein aktueller abschließbarer Score behalten ihren Auftrag.

Die Kosten des aktuellen Advance-Steps stammen aus der konkreten
Engine-LegalAction beziehungsweise einem exakt an StateVersion,
Agenda-Instanz und Action gebundenen Engine-Quote. Die vollständigen
Restkosten bis zum Scoren stammen aus einer Engine-zertifizierten
Advancement-/Score-Projektion. Gedruckte Standardkosten,
Kartendefinitions-Fallbacks oder aus dem Kartentext rekonstruierte Summen sind
nicht autoritativ.

Fehlt ausnahmsweise der Quote für den aktuellen LegalAction-Step, ist dies
eine sichtbare Engine-/Projektionslücke und blockiert genau diesen Step
fail-closed; der Score-Parent bleibt resident. Fehlt nur eine belastbare Quote
für spätere, noch nicht materialisierte Steps, darf der Plan weder
Same-Turn-Ausführbarkeit noch ein geschütztes vollständiges Commitment
behaupten. Ein aktuell vollständig gequoteter Advance-Step bleibt aber eine
reguläre Fortentwicklung des Score-Plans, sofern sein eigener Planfortschritt
und Ressourcenvertrag positiv sind. Die unvollständige Zukunftsprojektion
darf ihn nicht als „unbekannten, nicht ausführbaren Score-Schutz“
umklassifizieren.

Ist ein Advance-Step bereits fälschlich `executable_now`, aber nicht exakt
materialisierbar, gilt der harte Vertragsfehler aus dem [Ausführungsvertrag](planning-architecture.md#261-fail-closed-statt-ersatz-replanning). Ist der
Parent dagegen schon in Discovery oder Assessment sauber als blockiert
klassifiziert, darf ein anderer regulär ausführbarer Plan entscheiden. Das
ist normale Planwahl und kein Action-Fallback.

Ein nach sichtbarem Zustand erzwungener Same-Turn-Score ist ein Commitment.
Einzelne Economy- oder
ICE-Aktionen dürfen ihn nicht aufbrechen.

Der Score-Owner darf eine aktuelle Archives→HQ-Aktion als
`recover_score_support` voranstellen, wenn die Engine für genau diese Action
und StateVersion eine eigene bekannte Archives-Operation mit unbedingter
Advancement-Verteilung und vollständigen Klick-/Creditkosten quotiert.
Die gesamte Rückholung→Installation→Beschleunigung→Score-Folge muss mit den
vorhandenen Ressourcen im selben Zug das Spiel gewinnen. Ein fehlendes oder
veraltetes Quote eröffnet diese Route nicht; der DTO-Eingang weist beschädigte
Bindings sichtbar zurück. Nichtterminale Rückholprojekte sowie kombinierte
Kapazitäts- und Finanzierungsvorbereitungen sind damit nicht nachgewiesen.

Der Score-Parent bindet vor dem Ausspielen die konkrete Archives-Karte. Der
bestehende Choice-Pfad vervollständigt ausschließlich dieses Ziel bei identischem
Root, Executor, Quellaktion und unmittelbar folgender Engine-StateVersion mit
exakt demselben Optionssatz. Er darf weder die Karte neu bewerten noch auf eine
andere Rückholung ausweichen. Die Regression aus Paarung 422, Runde 12, Spiel 16,
D327 belegt diese terminale Vorbereitung; das getrennte Handmanagement-Verbot
einer nutzlosen Rückholschleife zum angeblichen HQ-Abbau bleibt erhalten.

Eine vollständig Engine-gequotete Same-Turn-Konversion der einzigen
HQ-Agenda darf am gegnerischen Matchpoint auch in einer neuen Remote den
Terminal-Steal-Verhinderungsnachweis tragen, wenn keine weitere Agenda
installiert ist. Dann entfernt der vollständige Score die Exposition vor
dem Runnerfenster. Bei einer installierten Geschwisteragenda bleibt die
neue Remote von diesem Claim ausgeschlossen, damit sie deren gebundene
Fortsetzung nicht unterbricht. Ein bloßer Installationsschritt ohne
vollständigen Scorepfad begründet diesen Nachweis nicht.

Die Notfallinstallation zusätzlicher HQ-Agenden bei nahendem Deckout setzt
voraus, dass keine bereits installierte Gewinnagenda eine aktuell von der
Engine bestätigte Fortsetzung bis zum nächsten Corp-Zug besitzt, deren
Creditreserve jetzt vorhanden oder mit den verbleibenden legalen
Basis-Creditaktionen erreichbar ist. In diesem Fall konkurriert die bestehende
Score-Fortsetzung mit ihrer eigenen Economy-Unterstützung. Neue Installationen
erhalten keine pauschale Notfallfreigabe für unfinanzierte weitere Scorepfade.
Eine veraltete, unvollständige oder nicht finanzierbare Fortsetzung sperrt
die Notfallentwicklung nicht; ein überlebender Remote wird dadurch nicht
als garantiert behauptet.

Diese Zulassungsgrenze gilt ebenfalls für die Last-Draw-Installation einer
neuen Gewinnagenda. Deren P2-Notfallclaim darf eine vorhandene finanzierbare
terminale Fortsetzung nicht verdrängen. Paarung 493, Durchlauf 3, G37 D374
belegt die fehlende Bindung: Die vollständig aktuelle Fortsetzungsquote der
installierten Agenda benötigt einen erreichbaren Vorhaltecredit; die neue
ungeschützte Remote darf daraus keinen vorrangigen Überlebenspfad erhalten.
Die normale Schutzprüfung anderer Installationen und die Revalidierung jedes
Funding-/Advance-Schritts bleiben bestehen.
Der Installationsquote selbst bestätigt nur den Klickhorizont. Der Score-Owner
prüft vor dem Last-Draw-Überlebensclaim zusätzlich den vollständigen
Advancement-Creditbedarf einschließlich jeder erforderlichen Basiscreditaktion
gegen aktuelle Restaktionen und die Engine-bestätigten garantierten Aktionen
des nächsten Corp-Zugs. Eine aktuell exakt legale Basiscreditaktion ist dafür
erforderlich, sobald Liquidität fehlt. Zusätzliche Finanzierung darf nicht
dieselben Klicks nochmals verwenden, die schon für Advances reserviert sind.
Paarung 493, Durchlauf 4, G11 D370 belegt den Gegenfall: Mit einem Credit und
zusammen sechs Aktionen sind Installation, fünf Advances und vier nötige
Creditaktionen unerreichbar. Die vorhandene dreifache Advancement-Linie kann
mit zwei Finanzierungsklicks in demselben Horizont erreichbar sein. Der Claim
bescheinigt keine Unangreifbarkeit; jede echte Folgeaktion bleibt neu gebunden.
Der vollständig zertifizierte installierte Pfad veröffentlicht im letzten
Drawfenster denselben typisierten Überlebensclaim auch vor einem nötigen
Basis-Creditpräfix. Er verlangt eine terminale Agenda und eine jetzt
erreichbare Vorhaltefinanzierung. So behält der bestehende Parent seine
Dringlichkeit bereits vor dem ersten bezahlbaren Advance. Außerhalb dieser
Frist entsteht daraus kein P2-Claim.

Dieselbe Grenze gilt für eine bereits installierte Agenda, deren vollständige
Konversion einschließlich nötiger Basis-Creditaktionen noch im aktuellen Zug
Engine-gequotet möglich ist. Dafür ist kein unmittelbarer Spielsieg nötig:
Der vorhandene Score-Parent und sein gebundener Funding-Step bleiben vor
pauschalen Notfallinstallationen erhalten. Bei höchstens sechs R&D-Karten und
mindestens zwei HQ-Agenden erhält auch eine bereits installierte Agenda mit
kanonischer HQ-Agenda-Rückführung Vorrang vor weiteren nichtterminalen
Notfallinstallationen, wenn ihre aktuelle vollständige Next-Turn-Quote jetzt
finanziert oder mit den verbleibenden Basiscreditaktionen finanzierbar ist.
`score-discovery.ts` verwirft diese konkurrierenden Geschwisterprojekte bereits
bei der Reconciliation. Eine neue terminale Scorelinie und eine unabhängig
qualifizierte Entlastung bei erzwungenem Agendaabwurf behalten ihre Zulassung.
Veraltete, unvollständige oder nicht finanzierbare Quotes erzeugen keinen
Vorrang; der bloße Next-Turn-Pfad einer anderen nichtterminalen Agenda genügt
weiterhin nicht. Die bestehende Agenda bleibt über den Runnerzug angreifbar.

Für den letzten Klick nach der verdeckten Installation einer einzelnen
Agenda im Remote vergleicht der Score-Owner den ersten Advance mit einer
Basiscredit-Aktion. Der Geldklick erhält den Score-Parent und wird als
dessen Funding-Step gebunden, wenn beide voll finanzierten Basislinien
denselben frühesten Wertungszug innerhalb der nächsten zwei Corp-Züge
erreichen. Der zusätzliche Credit muss ein weiteres bereits installiertes
ICE mit aktuellem festem Rez-Preis und gequoteter Run-Interaktion
finanzierbar machen. Die Rücklagen für weitere Advances, Zentralserver und
den Score selbst bleiben dabei verfügbar. Die Quote belegt die zusätzliche
Rez-Option. Den Schutz vor einem Zugriff bewertet weiterhin der
zuständige Score-/Defense-Pfad. Ein früherer Wertungszug, ein terminaler
Score oder eine unmittelbar siegbringende Runner-Steal-Linie behalten
ihre bestehende Bewertung. Der Vergleich gilt für die unmittelbar
vorangegangene Installation und wird nach dem Geldklick neu geprüft.

Rollt der Aufschub über zwei eigene Züge, hält die Score-Kampagne nach Wahl
ihres Economy-Steps den spätesten Wertungszug und das zu finanzierende ICE
fest. Der Folgezugsbedarf entsteht erst mit dem passenden Engine-Ereignis
für den ausgeführten Geldklick. Score bindet die im jetzigen Zug fälligen
Advances an die sichtbare Klickkapazität des Wertungszugs und hält die
Deckung für noch nötige Advances und den gewählten Rez bereit. Nach jedem
Schritt wird neu gequotet. Sobald die fälligen Advances erledigt sind,
endet ihre zusätzliche Dringlichkeit und die normale Score-Fortsetzung
übernimmt die Wertung. Ein erreichbarer terminaler Zentralzugriff sperrt
bereits den Aufschub und setzt einen späteren Folgezugsbedarf aus.
Geänderte Agendakosten, eine kompromittierte Remote oder fehlendes Geld
machen die frühere Zusage hinfällig. Defense bleibt für Schutzangebot und
Rez zuständig. Der TurnPlanner nutzt die vorhandenen Prioritätsklassen
und den Score-Finanzierungsmeilenstein.

Nach der exakten Installation bleibt derselbe Nachweis erhalten, wenn die
Agenda nun im gebundenen Zielserver liegt und weder eine weitere HQ-Agenda
noch eine installierte Geschwisteragenda exponiert ist. Der Wechsel aus HQ
in die Remote ist kein Verlust der Scoring-Dringlichkeit. Jeder weitere
Advance-/Consultants-/Score-Schritt benötigt weiterhin den aktuellen
vollständigen Engine-Pfad; eine leere HQ allein genügt nicht.

Vor einem nichtterminalen Same-Turn-Score berücksichtigt der Score-Owner
verpflichtende Folgedraws. Für den aktuellen Score einer solchen Agenda
konsumiert `score-mandatory-draw-horizon.ts` die genaue Engine-Quote aus
derselben StateVersion. Fehlende, veraltete oder widersprüchliche Pflichtfacts
scheitern mit `missing_action_semantics`. Übersteigt die gequotete Untergrenze
das eigene R&D, bleibt der Score im bestehenden Parent mit
`corp_score_mandatory_draw_exceeds_deck` blockiert. Direkte Scoreprojekte,
Same-Turn-Konversion und Next-Turn-Fortsetzung beachten dieselbe Grenze.
Ein tatsächlicher sofortiger Sieg oder eine exakt vorhandene kostenlose
Scorefolge zum Sieg bleibt zulässig. Zusätzliche Draws und gegnerische
Folgeaktionen sind damit nicht als harmlos bewiesen.

Für die allgemeine Score-Machbarkeit liefert die aktuelle Corp-PlayerView
die Pflichtzieh-Untergrenze aus gewerteten Agendas und wirksamen Viruscountern.
Optionale Draws aus früheren Zügen fließen in diese Quote nicht ein. Der
Runner-Virus-Purge bewertet verbleibende Corp-Züge nach Wegfall der gequoteten
Virus-Draws. So verwenden Score-Owner und Purge-Bewertung denselben Engine-Stand.

**Finanzierung vor einer kostenlosen Wertung.** Bei einer bereits legalen,
nicht spielentscheidenden Wertung ermittelt
[das Wertungsmodul](../../../packages/ai/src/corp/score/score-conditional-credit-funding.ts)
die fehlenden Credits bis zur Auszahlungsschwelle aus dem strukturierten
Agendaprofil. [Die Wirtschaft](../../../packages/ai/src/corp/economy/economy-routes.ts)
prüft Grundgeld, Operationen und aktivierbare Fähigkeiten. Es zählen nur
eindeutig ausführbare, sofortige und frei verfügbare Einnahmen. Die Rechnung
berücksichtigt Kosten, Pfändung, verbleibende Klicks und Nutzungslimits.
Die private Engine-Auskunft muss die kostenlose Wertung derselben Agenda
nach dem jeweiligen Einstieg erneut anbieten und den Kontostand belegen.
Eine offene Auswahl, unbekannte Folgekosten oder ein erforderlicher
ICE-Verkauf liefern hier keine gesicherte Einnahme.

Für eine feste, klickfreie Auszahlung aus Entwicklungsmarkern der Quelle
gibt die [Engine](../../../packages/engine/src/ability-engine/card-implementation-runtime-activated-targets.ts)
im regulären Aktionsfenster der Corp die verbleibende Zahl identischer
Nutzungen einschließlich der angebotenen Aktion an
(`cardImplementationAdvancementCashOutMaxUses`). Die einzige Zahlung sind
Marker der Quelle. Vor jeder Entnahme müssen sowohl die Kosten als auch
der Mindestbestand gedeckt sein. Eine einmalige Fähigkeit erlaubt eine
Nutzung. Andere Bedingungen, zusätzliche Kosten oder Wirkungen und
abweichende Zeitfenster erhalten daraus keine Wiederholungszusage.

Die [Einkommensprojektion](../../../packages/ai/src/actions/action-economy-projection.ts)
reicht die Grenze als `maxCurrentTurnUses` an die vorhandene
[Finanzierungssuche](../../../packages/ai/src/plans/funding-route.ts) weiter.
Diese verrechnet Pfändungen je Zahlung. Übertragene Marker stehen der
Geldquelle anschließend nicht mehr zur Verfügung. Jeder Einsatz braucht
das neue Angebot derselben Quelle und die aktuelle freie Wertung am Ziel.
Die Zahl der Nutzungen ist weder ein vorab ausgezahlter Betrag noch eine
Bindung für den nächsten Schritt. Die [native Gegenprobe](../../../packages/ai/src/simulation/meister-counter-funding.native.test.ts)
prüft Restbestand, fehlende Deckung, Pfändung und sofortigen Spielsieg.

Nur wenn mindestens ein Weg die Schwelle im aktuellen Zug sicher erreicht,
erhält `corp.economy` den Finanzierungsauftrag des Wertungsprojekts.
Bei mehreren Schritten prüft die bestehende Finanzierungssuche die Deckung.
Die tatsächlich ausführbare Folge wird nach jedem Schritt neu bestimmt.
Verschiedene Geldquellen bleiben bis zum Vergleich demselben Bedarf
zugeordnet. Eine Operation kann eine Handkarte verbrauchen, ein
Auszahlungseffekt einen Vorrat. Sofortiger Sieg, bereits erreichte und
unerreichbare Schwellen lösen keinen solchen Aufschub aus. Für zwei
freie Wertungen gilt der [Vergleich der Reihenfolgen](turn-campaign-planner.md#reihenfolge-zweier-kostenloser-wertungen).

Innerhalb einer Entscheidung teilen sich Entdeckung, Beurteilung und
Ausführung in [`scoreModule`](../../../packages/ai/src/corp/score/score-plan-module.ts)
die passenden Aktionen, die benötigte Fähigkeit und den Ressourcenbedarf
nur bei identischem Projektsignal, identischer Kandidatenmenge und
identischem Planungskontext. Bei neuer Sicht, neuem Auftrag oder anderer
Bindung wird neu ermittelt. Projekt- und Zugbewertung bestimmen ihre
jeweils relevanten Kosten selbst. Die [gemeinsame Umrechnung](../../../packages/ai/src/corp/score/score-quoted-resource-cost.ts)
zieht acht Einheiten je Klick und zwei je Credit ab.

Bei genau einem verbleibenden Klick darf ein Basiscredit keine Defense-Reserve
vortäuschen, wenn der einzige aktuelle kostenlose Same-Turn-Score diesen
Credit anschließend vollständig löscht und die Bonusschwelle auch nach dem
Credit unerreicht bleibt. Der Score-Owner liefert diesen Variantenvergleich
an die bestehende Defense-Finanzierung; deren sonstige Routen und Priorität
bleiben erhalten. Ein aktuelles kostenloses Einkommen oder ein weiterer
kostenloser Score verhindern diesen engen Dominanznachweis. Nach dem Score
wird die Reserve aus dem neuen Zustand regulär aufgebaut.

Der Nachweis umfasst auch genau zwei verbleibende Klicks, wenn selbst beide
Basiscredits die Schwelle nicht erreichen und nach dem ersten Credit nur noch
ein Klick ohne andere mögliche Konversion bleibt. Dafür müssen Handkarten
kanonisch als passive ICE oder nicht in einem Klick scorebare Agenden belegt
sein. Weitere installierte Agenden, aktive Score-Area-Fähigkeiten, latentes
Rez-/Aktivierungseinkommen und unbekannte mechanische Formen sperren diesen
erweiterten Nachweis. Bereits erfolgte einfache Score-Auszahlungen und reine
ICE-Installationsrabatte erzeugen keine neue Liquidität. Drei oder mehr Klicks
werden daraus nicht extrapoliert. Die Regression aus Paarung 422, Runde 11,
D157 hält beide Creditklicks nach dem Score; der Engine-Variantenvergleich
belegt zwei statt einen Credit bei gleicher Agenda und gleichem Klickverbrauch.
Reine Archives→HQ-Rückholung und reine Advancement-Verteilung auf dem letzten
Klick eröffnen unter denselben Grenzen keine liquide Finanzierung: weitere
installierte Agenden und Advancement-Trigger sind bereits ausgeschlossen.
Die wiederholte Situation in Runde 11, D340, belegt diese beiden Handangebote.

Für eine noch auszuführende gewöhnliche Install-/Advancement-/Score-Folge
publiziert Score die vollständigen aktuellen Klick- und Creditkosten aus
seinem Engine-gequoteten Pfad. Bleibt genau ein freier Creditklick übrig und
würde dessen Ertrag auch nach Finanzierung der ganzen Konversion unter die
Bonusschwelle fallen, erfolgt dieser Klick nach dem Score. Der Nachweis gilt
nur ohne Fundingpräfix, zusätzliche Klickerzeugung, Off-Target-Advancement,
weitere installierte Agenden oder aktive Einkommenseffekte auf dem Board.
Eine zusätzliche freie Aktion, unzureichende Finanzierung, eine erreichbare
Bonusschwelle oder veraltete Kosten verhindern diesen Variantenvergleich.

Ein bereits gerezzter reiner Advancement-Support bleibt im prospektiven
Scorepfad verfügbar, wenn die neue HQ-Agenda noch kein installiertes legales
Aktivierungsziel bietet. Dieselbe enge kanonische Prüfung auf unbedingte feste
Kosten und Wiederholbarkeit gilt für beide Rez-Zustände. Ein ungerezzter
Support benötigt seine exakte aktuelle Engine-Rezaction; ein gerezzter bezahlt
keinen zweiten Rez. Sobald die Agenda installiert ist, wird jede echte
Aktivierung ausschließlich aus den aktuellen LegalActions materialisiert.
Ein bereits vorhandenes natives Capability wird nicht doppelt projiziert.
Die native Gegenprobe schließt zwei Scorefolgen über eine echte Zuggrenze ab.
Die virtuelle `Archives.root`-Projektion enthält entsorgte Karten und zählt
niemals als installierte Support- oder Counterquelle, auch wenn deren sichtbare
Rezmarkierung erhalten ist. Tatsächlich installiertes Archives-ICE bleibt eine
installierte Quelle. Der native Root-Austausch und G1 D171 aus Diagnose-Runde 4
der Paarung 492 sichern diese Zonengrenze und den weiterhin legalen Babylon-
Advance ab.

Vor der Admission prüft Score nach der Zusammenführung seiner Projekte den
vollständigen Engine-gequoteten Same-Turn-Credithorizont gegen die bereits
finanzierten Zentral-Schutzclaims von `corp.defend_servers`. Ein exaktes
Fundingpräfix zählt mit seinem einmaligen Bruttozufluss und seinen Kosten;
ein späterer Score-Ertrag bezahlt keine vorherigen Schritte. Eine
nichtterminale Folge, die die Schutzreserve nach ihrem sicheren unbedingten
Score-Zufluss unterschreitet, bleibt mit typisierter Begründung blockiert und
fordert keinen scheinbar ausführbaren Economy-Support an. Ein direktes
Geschwisterprojekt darf diese Ablehnung nicht ersetzen. Terminaler eigener
Score bleibt P1; die vergleichende Schutzpriorität bleibt beim Defenseowner.
Paarung 492 R3 G2 D102–106 belegt den bezahlbaren Acht-Credit-Pfad, der eine
finanzierte Fünf-Credit-Reserve verbraucht und deshalb nach der ersten
Aktivierung korrekt durch P2-Finanzierung unterbrochen wird. Der Score-Owner
weist ihn bereits vor der Installation zurück. Eine native Kontrolle mit
dreizehn Credits beendet beide gebundenen Aktivierungen und hält fünf Credits.

Bei einer sofortigen Wertung übergibt `corp.score_agenda` der Verteidigung
die Agenda, ihre Punkte und den vollständigen liquiden Endbetrag nach der
gesicherten Auszahlung. Auch zusätzliche Kosten für den Runner, Schaden und
Störungen können eine bereits finanzierte Abwehr einer spielentscheidenden
Entwendung rechtfertigen. Künftige Finanzierungsklicks zählen dabei nicht.
Die Priorität einer siegbringenden eigenen Wertung und die Abwägung einer
unmittelbar verhinderten siegbringenden Entwendung bleiben erhalten.

Für eine bereits installierte Agenda mit positiven Punkten vergleicht
`corp.defend_servers` den besten finanzierbaren HQ-Schutz vor und nach der
Wertung. Das gilt nur für die zusätzliche Reserve bei einem einzelnen
spielentscheidenden HQ-Anspruch und einer vollständig belegten Wertungsfolge
im laufenden Zug. Der reguläre Schutzbedarf bleibt bestehen. Der unmittelbare
Zugriff muss in beiden Fällen auf dem sichtbaren Weg ohne Geldaktion sicher
möglich sein. Nur ICE mit festen Rez-Kosten und reinen Run-Stopp-Routinen
kommen für die Freigabe infrage. Schaden, Störungen, zusätzliche Kosten für
die Entwendung aus HQ und unvollständige Nachweise erhalten die Reserve.

Für einen möglichen Folgeangriff bleiben zwei Run-Klicks gebunden. Die
Kostendifferenz muss sich mit dem verbleibenden sichtbaren Einkommen decken
lassen. Für HQ und jedes weitere Fort mit möglicher Agendabeute nach der
Wertung prüft die Verteidigung zwei Grenzen. Entweder bleibt der zweite
Zugriff schon bei voller Abwehr ohne erneute Nutzung begrenzter Credit- und
Stärkevorräte möglich, oder er bleibt auch bei reduzierter Abwehr und den
für den Runner günstigsten Vorräten gesperrt. Andernfalls bleibt das Veto
bestehen. Bezahlte HQ-Schichten bleiben aktiv. Nur die übrigen Korp-Credits
stehen für weitere Aktivierungen zur Verfügung. Die Prüfung umfasst den ersten
HQ-Angriff und einen Folgeangriff. Sie prognostiziert weder die Zielwahl
noch den tatsächlichen Diebstahl.

Die nativen Tests in `score-cashout-reserve.native.test.ts` variieren den
sofortigen HQ-Zugriff, den zweiten HQ-Run und einen Folgeangriff auf F&E.
Bei Paarung 493 R5 G32 D190 verbrauchen zwei Overtime-Zahlungen und drei
Entwicklungen elf Credits. Bei zwölf oder sechzehn Credits reicht der Rest
nicht für die finanzierte F&E-Abwehr von sechs Credits. Mit siebzehn Credits
bleibt dieselbe Beschleunigung zulässig.

Besitzt eine vollständig aktuell bezahlbare Scorefolge mit festen Kosten noch
freie aktuelle Aktionen, kann derselbe Score-Owner die fehlende gemeinsame
Finanzierung von Score und bereits finanziertem Defense-Claim anfordern.
Ein aktueller, exakt gebundener nativer Basiscredit liefert je eine Aktion
und einen Credit; alle nötigen Fundingaktionen müssen zusammen mit der
vollständigen Scorefolge in den aktuellen Zug passen. Economy führt diesen
Support unter demselben Score-Parent aus. Der vollständige Credit- und
Aktionshorizont wird vor der Admission neu gebunden; nach jedem Schritt
revalidiert Score mit den aktuellen LegalActions. Fehlende oder veraltete
Basisactions und unzureichende freie Aktionen lassen die Folge blockiert.
Bereits finanzierte Folgen und terminaler eigener Score behalten ihr Verhalten.
Paarung 493 R6 G8 D86 belegt sechs Credits, drei Aktionen, zwei verbleibende
Coup-Advances und fünf Credits Schutzreserve: Gain→Advance→Advance→Score passt
vollständig und erhält fünf Credits. Ein weiterer Remote-Ausbau würde dieses
vorhandene Abschlussfenster dagegen verlieren.

Eine vollständig aktuell finanzierte Scorefolge mit festen Kosten kann die liquide
Rezreserve vor dem nächsten Runner-Fenster wiederherstellen. Der Score-Owner
weist dies in `score-reserve-restoration.ts` mit seiner aktuellen vollständigen
Engine-Kostenquote und einer kanonischen unbedingten Score-Auszahlung nach.
Defense stellt dann nur die zusätzliche Finanzierung des aktuellen
Rezreservebedarfs zurück. Die Auszahlung zählt nicht als Geld für die noch
offenen Scorekosten. Jeder reale Schritt revalidiert Kosten, LegalAction und
Reserve; fehlende Klicks, Fundingbedarf, abgelaufene Quotes, bedingte Erträge,
spätere Aktivierungserträge und aktuelle Runfenster tragen diesen Nachweis
nicht. Auch notwendige Support-Rezs und wiederholte feste Zahlungen zählen
vollständig; zusätzliche Klickerzeugung und Fundingpräfixe erzeugen hier
keinen Ersatz für die feste Kostenquote. Der historische Fall Paarung 455 G3 D414/D459 benötigt zwei Credits
und drei Klicks und stellt mit dem Score fünf Credits für eine Reserve von
vier wieder her. Er ändert weder Planprioritäten noch Rez-Ownership.
Nach Installation publiziert derselbe Score-Owner die vollständigen Kosten
aller verbleibenden Advances plus Score aus der an Agenda, Server und Zustand
gebundenen `scoreContinuationQuote`. Deren geringerer Vorhaltebedarf für den
nächsten Corp-Zug ist keine aktuelle Konversionsquote. Der Nachweis bleibt
damit auch in der Advance- und Score-Phase verfügbar.

`freeCreditClicksAfterAdvancement` zählt freie Aktionen. Nur der nach
`settleCorpCreditGainDebt` verbleibende Ertrag zählt als
`certifiedCreditGainFromFreeClicks`. Die KI-Eingabe bindet ihn an die
aktuelle eigene Einbehaltung und prüft den daraus folgenden Vorhaltebedarf.
Im Run darf Score für ein solches Projekt zusätzlich
`requiredCreditsForSecondCorpTurn` veröffentlichen. Beide Beträge gelten
vor demselben Zugbeginn. Der zweite setzt übereinstimmende freie Aktionen,
genügend F&E für beide Pflichtziehungen und unveränderte Kosten voraus.
Die Einbehaltung fällt über beide Züge insgesamt nur einmal an.
Bei verfallendem Geld oder offener Zahlung zum Zugende fehlt dieser Bedarf.

Der Wertungshorizont verwendet die Corp-private `corpScoreCreditGainQuotes`.
`directScoreCreditGain` teilt die Ableitung fester und punktabhängiger Erträge
mit der echten Wertung, einschließlich Bonus- und verbrauchter Punkte. Die
zu wertende Agenda wird genau einmal mitgezählt. Der gemeinsame
Creditgewinn-Owner berücksichtigt tatsächliche Gutschrift und Abfangschulden;
zusammengesetzte Effekte, Ersatzwahl oder eine offene Engine-Fortsetzung
bleiben explizit unvollständig. Quelle, Definition, Annahme und StateVersion
werden im strikten DTO und `currentCorpScoreCreditGain` geprüft.

`score-reserve-restoration.ts` konsumiert diese Fakten im bestehenden
Score-/Defense-Horizont. Alle verbleibenden Advances und der Score müssen
zuerst aus aktuellen Mitteln bezahlbar sein. Erst danach kann der aktuelle
Ertrag die Rezreserve wiederherstellen. Der Hintcompiler führt variable
Punkteerträge als `score.credit_gain_per_scored_agenda_point` ohne erfundenen
Festbetrag. Aktuelle Scoreaction und Zugprojektion verwenden dieselbe
Ertragsableitung; unvollständige Quotes enden an einer Engine-Fortsetzung.
Native Regressionen prüfen die fertige und die noch vorzubereitende Agenda,
fehlende Vorfinanzierung, Punktparameter, Abfangschulden, Seitenbindung und
Replay. Für Großauftrag 688 kann damit ein fertiger erster Score bei einem
Credit und null Klicks die gequotete Drei-Credit-Reserve wiederherstellen.

Dasselbe aktuelle Reihenfolgenurteil gilt für einen einzigen kostenlosen
Score, dessen kanonischer Effekt ausschließlich einen eigenen Creditpool
erzeugt und eine sonst kostenfreie Auszahlung pro Klick von mehr als einem
Credit eröffnet. Ein Basiscredit vor diesem Score verliert eine bessere
Finanzierung desselben Klicks. Der Score-Owner stellt deshalb nur diese
dominierte Basiscredit-Vorbereitung zurück. Pool und spätere Auszahlung sind
keine aktuelle Liquidität; nach dem Score muss der Economy-Owner die echte
neue LegalAction erneut quotieren. Bedingte Scoreeffekte, mehrere freie Scores,
andere Auszahlungskosten und ein laufender Run tragen diesen Nachweis nicht.

Beim Variantenvergleich zweier vollständig finanzierter, nichtterminaler
Same-Turn-Scores derselben Agenda prüft der Score-Owner auch den Verlust eines
installierten Wirtschaftsmittels. Stimmen Klicks, Credits, Fortschritt,
Quellenverbrauch und Counterbindungen exakt überein, dominiert die Variante
ohne Ersetzung eines Assets mit aktuell Engine-belegter positiver Poolauszahlung.
Sie bleibt auch gegenüber der sonst bevorzugten vorbereiteten Remotevariante
zugelassen. Der Economy-Owner liefert nur seine bestehenden Auszahlungsfakten;
`score-asset-preservation.ts` entscheidet den Variantenvergleich. Daraus folgt
keine Lockerung regulärer Schutzanforderungen über ein Runnerfenster und keine
vermutete Auszahlung ungeresster oder nicht ausführbarer Assets.

Bei einer übervollen reinen Agendahand umfasst die bestehende riskante
Entlastungsroute auch eine aktuelle legale Asset-zu-Agenda-Ersetzung in einem
vorhandenen Fort, wenn die einzige dortige Assetquelle eine Engine-gequotete
Counterbank mit exakt null Countern ist. Die normale Scorehorizont- und
Finanzierungsprüfung bleibt erhalten; der Defense-Owner liefert weiterhin die
aktuelle Zugriffsquote für den Variantenvergleich. Eine gefüllte Bank, eine
fehlende oder veraltete Quellen-/Serverquote und eine gewöhnliche Hand öffnen
diese Ausnahme nicht. Andere Assets erhalten keine pauschale Ersetzungsfreigabe.
Die nativen Zustände aus Paarung 554, Runde 1, G10 D301, G11 D230 und G15 D180
belegen, dass derselbe Agenda-Score sonst im nackten neuen Remote zugelassen,
im vorhandenen Fort jedoch vor dem Risiko-/Kostenvergleich ausgeschlossen wurde.
Die Ausnahme verspricht keinen sicheren Score über den Runnerzug.

### Bindung von Schutz und Wertungsziel

Die Vorschau nach einem ICE-Einbau sucht eine Einbaufolge für eine
HQ-Agenda nur im tatsächlich geschützten Fort. Bei
`hold_safekept_agenda` und `advance_agenda` liegt die Empfängerin bereits
dort. Die identische Kopie muss vor und nach dem ICE-Einbau im
installierten Root desselben Forts nachweisbar sein. Ein erneuter
Einbauauftrag wäre widersprüchlich. Ein früheres `new_remote` in der
Bedarfskennung ist keine Ortsangabe für den Folgeschritt.

Bei freier Wahl kann ein ICE ein Fort für eine Agenda vorbereiten,
auch wenn zuvor kein Geldauftrag für die Agenda vorlag.
[Die Suche](../../../packages/ai/src/plans/corp-agenda-after-ice.ts)
ordnet das eingebaute ICE über seine Instanz dem tatsächlich erreichten
Fort zu. Bei `new_remote` muss dieses Fort neu entstanden sein. Die
Wertung erhält die konkrete HQ-Kopie nur dann zur Prüfung, wenn der
Platz nachweislich frei ist, ein Klick bleibt und die Engine den
Einbau in der aktuellen Stellung anbietet. Die Wertung prüft
die Stellung nach dem Einbau des ICE einschließlich zwischenzeitlicher
Einnahmen. Die Verteidigung bleibt für den Schutz zuständig.
Ein gebundener Auftrag behält seine Kopie und seinen Ort.

Bei einer Wertung mit Fortwahl bezeichnet `selectedServerId` das Ziel
des Effekts. Es kann vom Wertungsort abweichen. Zielprojektion und
kanonischer Aufruf binden dieses Feld der aktuellen LegalAction, damit
Zielvarianten der gleichen Agenda getrennte Angebote bleiben. Eine
Wertung ohne Ziel erhält keinen erfundenen Empfänger.

### Vertikale Implementierung der Agendaentscheidung

`packages/ai/src/corp/score/` bündelt den Owner:

- `score-discovery.ts`: direkte Scorevorhaben, Variantenvergleich und
  Wiederaufnahme einer konkreten residenten Agenda-/Serverbindung;
- `score-project-signals.ts`: Install-/Advance-/Konversionspfade, Scorehorizont,
  Deckout-Konversion, Finanzierungsvorbereitung und explizite Dispositionen;
- `score-protection-needs.ts`: gewünschter Schutz, verbleibende Scorekosten,
  eigene Reserven und Prüfung des gequoteten Schutzstatus;
- `score-project-reduction.ts` führt die Routen einer Kampagne zusammen.
  Die aktuelle Zulassung geht vor dem Phasenrang. Bei gleichwertigen,
  gequoteten Abschlüssen im selben Zug vergleicht der Owner die gesamten
  Credit- und Klickkosten. Bei bereits angebotener Wertung erhält ein
  weiterer Advance über eine gequotete Konversion seinen nachgewiesenen
  Wertungszweck. Die direkte Agendaerkennung leitet daraus keinen zweiten
  Advance ab, wenn die Wertung an der Pflichtziehreserve scheitert.
- `score-plan-module.ts`: Discovery, Assessment, Steps und aktuelle Routen;
- `corp-score-funding.ts`, `corp-score-priority.ts` und
  `corp-score-defense-continuity.ts`: Funding-Meilensteine, Priorität und
  konkrete Agenda-/Remote-Kontinuität;
- `corp-counter-bank-score-plan.ts`: Engine-gequotete Counterbank-Scorefolgen;
- `corp-agenda-turn-planning.ts`: Agenda-Zuglinien und Kampagnenquotes für den
  gemeinsamen TurnPlanner, einschließlich gebundener Support-Provider;
- `score-milestone-boundary.ts`: Revalidierung noch offener Advance-/Scorearbeit
  nach einem aktuell materialisierten Install- oder Advance-Head;
- `score-choice-continuation.ts` und `score-choice-binding.ts`: Bindung und
  Vervollständigung der ausgewählten Advancement-/Agenda-/Folge-Choices.

Bei Advancement bindet `score-choice-binding.ts` die vorausgehende
Ausführungsabsicht an die aktuelle Engine-Choice und die LegalAction
derselben StateVersion. Der gebundene Move oder die vollständige Menge
gebundener Placements muss zu genau einer angebotenen Option passen.
Bei Placements darf nur die Reihenfolge der kanonischen Zielsegmente
abweichen. Der aktuelle Engine-Receipt bindet Modus, Quellinstanz,
Ursprungsaktion und Version. Bei bezahlter Platzierung führt die kanonisch
gebundene Fähigkeit zur fachlichen Score-Choice. Fehlende, mehrdeutige oder
abweichende Optionen scheitern strukturiert.

Direkte und konvertierte Routen übernehmen dieselbe residente Agenda- und
Fortidentität. Eine bestehende Kampagne veröffentlicht auch beim letzten
Entwicklungsschritt und bei der Wertung eine aktuelle Zulassung. Ein
isolierter Sofortscore erzeugt dabei keine zusätzliche Kampagne.
`score-campaign-identity.replay.test.ts` prüft Advance, Score und Replay
bei einem im neuen Fort weitergeführten Vorhaben.

Die Konversionssuche wird innerhalb einer Entscheidung pro unverändertem
Finanzierungskontext wiederverwendet. Score ordnet die Pfade anhand ihres
ersten gebundenen Angebots zu. Die validierte Installationsprojektion wird
pro aktueller Aktion geteilt, der Vergleich mit dem unveränderten
Wartefenster pro Eingabefassung. Angebote und Projektionen unterschiedlicher
Zustandsrahmen behalten getrennte Fakten. Der gemeinsame Schutzdienst
darf bei einem bewiesenen Optimum ohne Rez die Suche beenden. Ist eine
vollständige Prüfung erforderlich oder lässt sich bei erschöpftem Budget
kein Optimum beweisen, bleibt die offene Quote ausdrücklich unbekannt.

Die Runtime entdeckt zuerst direkte Scorevorhaben, gibt deren Reserven an
Ambush und reicht die entdeckten Ambush-Fakten zur Score-Reconciliation zurück.
Anschließend komponiert sie die verbleibenden Defense-, Economy- und Handbedarfe.
Es entsteht kein zweiter Planvergleich außerhalb des Schedulers/TurnPlanners.

Für eine gebundene Agenda-Installation oder einen Standard-Advance führt die
Engine einen begrenzten deterministischen Abschnitt über aktuelle native
Aktionen aus. Der Score-Owner bindet das Ergebnis an dieselbe Agenda und
denselben Fortplan. Die Restzugsuche übernimmt daraus Zonenwechsel,
Fortbindung, Advancement, Klicks, liquide Credits und gegebenenfalls bereits
projizierte Wertungspunkte. Die aktuelle Ausführungsbindung bleibt am ersten
Schritt. Priorität, Schutz und Funding folgen dem bestehenden Score-Vertrag.

Über den Runner-Zug hinaus gilt die Route bedingt. Das Zitat benennt den
fehlenden Advancement, das flexible Klickbudget des nächsten Corp-Zugs,
den Finanzierungsbedarf und die Brutto-Pflichtziehung. Die KI prüft Agenda,
Fort, Kosten und Ausführbarkeit in den tatsächlichen Folgezuständen erneut.
Eine Wahl, verdeckte Zustandsänderung oder unbelegte Anschlussroute beendet
die Projektion am letzten belegten Zustand.

`corp/defense/corp-score-protection-routes.ts` und
`corp/defense/corp-defense-layer-certification.ts` bleiben Schutzdienste außerhalb
des Score-Owners. Sie bewerten konkrete Defense-Routen; Score liefert seine
Agenda, Deadline und Schutzziele. Die vorhandene Scoreline-Vorprojektion bleibt
ein ausdrücklich konsumierter Dienst. Gemeinsame sichtbare Agenda- und exakte
Kostenfakten liegen in `runtime/visible-agenda-facts.ts` beziehungsweise
`runtime/exact-action-cost-facts.ts`. Kein Score-Modul importiert eine Registry,
die Live-Runtime oder den allgemeinen Choice-Dispatcher zurück.

Ein bereits begonnener Score-Remote erhält bei einer bekannten, ausschließlich
finanzierungsblockierten Schutzroute keine zusätzliche reine Abschreckungsschicht
zulasten dieser Finanzierung. Die erste begrenzte Vorbereitung und ein konkret
wirksamer zusätzlicher Stopper bleiben zulässig (Regression: Match 41df, D13).
Die aktuelle Effektklassifikation bewahrt auch ein Trace-bedingtes Runende in
einem zusammengesetzten Erfolgseffekt mit Hardware-Trash und Meat-Schaden.
Dieses Stopper-Potenzial ist kein garantierter Schutz; die finanzierte
Zugriffsquote behält ihre eigenständigen Bedingungen und Unbekanntheiten.
Die aktuelle sowie die Engine-zertifizierte Post-Rez-Pfadquote binden
dafür das Trace-Regelprofil der Engine-Spielersicht. Finanzierte
Rez-Alternativen geben ausschließlich die nach ihren bekannten Kosten
und gebundenen Reserven übrigen Corp-Credits an die Trace-Quote weiter.
Strukturelles ICE-Staging vergleicht seine Varianten vor der Zuteilung
eines Gebotbudgets.

Installiertes festpreisiges ICE übernimmt für die finanzierte Schutzrechnung
das vollständige `effectivePostRezRunQuote`-Paket einschließlich bedingter
Breaker-Stärke. Quelle, Definition, Fort und aktuelle StateVersion müssen
zusammenpassen. Fehlende oder veraltete Pakete bleiben ausdrücklich unbekannt.
Bei der mehrschichtigen Zugriffspfadbewertung bleibt das ursprünglich
beobachtete Runner-Rig die Bindungsreferenz der Engine-Stärkequote. Der
projizierte Zweig enthält dagegen nur nach tatsächlich modelliertem
Verbrauch, Rückkehr zur Hand oder Wartung noch nutzbare Quellen und
Empfänger. Ein entfernter Receiver wird gegen die ursprüngliche Bindung
validiert, erhält im Zweig weder Stärke noch einen weiteren Break. Ein
wirklich fehlender Receiver in der beobachteten Bindung bleibt ein Fehler.
Die Ziehdichte für noch nicht gezogene hypothetische ICE besitzt keine solche
zielgebundene Quote; bei bedingter Breaker-Stärke meldet sie
`hypothetical_conditional_strength_quote_unavailable` statt einen Nullbonus
zu erfinden. `maintenance-score-followup.native.test.ts` prüft den realen
Folgepfad und die fehlende beziehungsweise veraltete Bindung.

Auch die Prüfung, ob eine finanzierbare installierte Zentralschicht einen
weiteren Verteidigungs-Draw entbehrlich macht, verwendet diesen gemeinsamen
Funded-Protection-Dienst. Ein bloß auf `rezzed: true` umgeschriebenes ICE ist
keine Post-Rez-Projektion. Allgemeines Funding und gebundene zweckgebundene
Vorbereitung behalten dieselbe vollständige Engine-Quote; letztere darf nur
ihren tatsächlich finanzierten ICE-Verbraucher zertifizieren. Fehlende oder
veraltete Pakete behaupten keinen Schutz und unterdrücken den Draw nicht.
`corp-economy/conditional-defense-draw.native.test.ts` prüft den nativen
Dr.-Keen-Fall, einen finanzierbaren Runner-Bruch und beide Bindungsfehler.
Eine verbleibende allgemeine Creditlücke der gebundenen Vorbereitung wird
gegen die nach deren Kosten verbleibenden Klicks und die tatsächlich angebotene
Basis-Geldaktion geprüft. Dieser endliche Fundingpräfix erhält dieselbe
vollständige Post-Rez-Quote und verdrängt einen spekulativen Verteidigungsdraw.

Die Reserve für ein inneres ICE im laufenden Run konsumiert ebenfalls das
vollständige Post-Rez-Paket. Die Engine darf eine feste, lifecycle- und
modifierfreie innere Schicht ausdrücklich unter
`unrezzedOuterContinuation` quotieren, solange die bezeichneten äußeren ICE
ungerezzt bleiben. Run-ID, physische Zwischenpositionen und StateVersion
werden beim Reserveverbrauch erneut gebunden. Diese marginale Fortsetzung
ist keine gemeinsame Rez-Zusage; der Funded-Protection-Dienst für gleichzeitige
Rez-Teilmengen übernimmt sie nicht. Die native Fortsetzungsregression prüft
Ablehnen des äußeren Rez, Bewegung, tatsächlichen inneren Rez und Begegnung
gegen die vorausgehende Quote sowie Run- und Outer-Drift durch das KI-DTO.

Der gemeinsame Defense-Vergleich unterscheidet bei einem kostenpflichtigen
Rez die belegte kostenlose Passage von einem unbekannten Ressourcentausch.
Der Ablehnungsgrund `corp_ice_rez_known_paid_free_pass` setzt die aktuelle
gebundene vollständige Rez- und Brecherquote, einen zustandserhaltenden
kostenlosen Weg für sämtliche Routinen und keine unabhängige Schutz- oder
Rez-Folge voraus. Dadurch wird kein zusätzlicher Plankopf zugelassen.

Die [Zentralenallokation](../../../packages/ai/src/corp/defense/corp-central-defense-allocation.ts)
verwendet bei Maestro zusätzlich die kleinste Punktesumme jedes möglichen
Pakets aus der gewöhnlichen, aktuell quotierten Zahl unterschiedlicher
Zugriffe auf einen bekannten Bestand. Eine garantiert terminale Stichprobe
bei sicherem sichtbaren Zugriff hat Vorrang vor einem nur möglichen Treffer;
ein tatsächlich gestoppter Zugriff erhält diesen Vorrang nicht. Optionale
weitere Zugriffspfade vergrößern nicht die untere Grenze. Ist eine zusätzliche
Root-Wirkung nicht Teil der ICE-Schutzrechnung, wird die neue Garantie nicht
behauptet. Dies ist ein Nachweis für die zugängliche Punktemenge unter den quotierten Bedingungen,
kein versprochener Steal oder Sieg. Nach jeder Hand- oder Brettänderung
werden Bestand, Zugriff und Schutz neu bewertet. Oldboys bisherige
Allokation bleibt unverändert.

Bei terminalem aktuellem Zugriff vergleicht der Defense-Owner auch partielle
Schutzwirkungen der heutigen Rez-Alternativen: zuerst die exakte
Zugriffswahrscheinlichkeit, bei Gleichstand die verbleibenden Runner-Credits.
Eine stärkere finanzierbare innere Schicht kann deshalb die nötigen Credits
vor einer schwächeren äußeren Steuer reservieren. Deren aktuelle
Aktivierungskosten bleiben zusätzlich gebunden. Fehlende, veraltete oder zu
einem anderen Run beziehungsweise Outer-Zustand gehörende Quotes begründen
keine Reserve. Die Keeper-Regression in
`meta-474-terminal-partial-defense-reserve.test.ts` prüft tatsächliche
ICE-Mitgliedschaft, Ablehnen, Bewegung, vier Credits Rez und die verbleibende
Corp-Kasse sowie die Gegenfälle an der Finanzierungsgrenze.

Bei einem optionalen aktuellen Rez einer dauerhaften Root-ICE-Unterstützung
kann die bisherige finanzierte Terminalreserve durch den wirklichen Effekt
entbehrlich werden. Die Ressourcenprüfung des Defense-Heads darf dann ihren
alten zentralen Fehlbetrag nur neu bepreisen, wenn die gebundenen nativen
Warte- und Rez-Projektionen desselben nächsten Runner-Fensters beide den
vollständigen gleichen Zugriffsumfang, null Punktzugriff und die tatsächlich
finanzierte gemeinsame Rez-Reserve belegen. Die aktuelle Score- und sonstige
Pflichtreserve bleibt unabhängig erhalten. Fehlende, unvollständige oder
schlechtere Projektionen und nicht gebundene Quellen behalten die alte
Reserveprüfung; ein leeres Claim-Array allein beweist keine Entlastung.
`structured-support-terminal-reserve.native.test.ts` belegt den tatsächlich
gewählten Rez, den veränderten Wall-Schutz, die native Zahlung und den
Gegenfall mit ausreichendem sichtbarem Runner-Budget.

Bei null verbleibenden Klicks und ohne laufende oder verpflichtende Zahlung
prüft der Defense-Owner bereits die Zulassung eines optionalen festen
Root-Rez-Kandidaten gegen dieselbe aktuelle terminale Creditreserve. Nur
wenn die exakte vorhandene Repricing-Probe die Reserve nachweisbar erhält,
darf ein sie sonst verbrauchender Support als produktiver Routenkopf gelten.
Ein nicht finanzierbarer Support darf die reguläre Zugabschluss-Route nicht
verdrängen; die eigentliche Verpflichtungsprüfung im TurnPlanner bleibt
unverändert. Kein Abschluss als Ersatzaktion außerhalb eines Plans.
Auch ein bedingter Quellen-Rez zur Fort-Vorbereitung unterliegt bereits bei
der Kandidatenzulassung derselben terminalen Reserveprüfung. Ein erst künftig
gebundener Rabatt-Empfänger oder eine noch ausstehende Sortenwahl ist kein
aktuell bezahlter ICE-Schutz; nur der bestehende exakte Repricing-Nachweis
darf die Reserveprüfung entlasten.

Ein zusätzlich enger Repricing-Fall betrifft die weiterhin nicht vollständig
finanzierte gemeinsame Rezmenge: Der tatsächliche native Rez darf eine schon
finanzierte einzelne terminale Vollstopp-Reserve günstiger machen, wenn der
vollständige relevante optionale ICE-Raum genau zwei direkte Zentralforts
mit je einem physisch gebundenen Festpreis-ICE umfasst. Die echte gemeinsame
Finanzierungslücke muss nach der Aktion kleiner bleiben, und jedes der drei
tatsächlich finanzierbaren Rez-Portfolios (kein ICE, jeweils ein ICE) muss
nach demselben vorhandenen Whole-window-Dienst bekannt, vollständig und in
seiner Zugriffswirkung nicht schlechter sein. Der ursprüngliche vollständige
Stopp muss auf demselben Fort/ICE erhalten und bezahlt bleiben. Der nicht
finanzierbare gemeinsame Gesamtfall bleibt ausdrücklich unbekannt; es wird
nur die konkrete fortbestehende Reserve neu bepreist, nicht globaler Schutz
behauptet. Weitere optionale ICE, andere oder unbekannte Bindungen, schlechtere
Zugriffswirkung und unabhängige Reserven verhindern die Ausnahme.
`structured-support-joint-budget.native.test.ts` belegt den tatsächlich
vergünstigten nativen Rez, den weiterhin unfundierten Gesamtfall und die
Grenzen der Einzelfort-Reserve.

Die Einschränkung auf den aktuellen Runabschnitt gilt für dessen angegriffenes
Fort. Installierte ICE auf anderen Forts behalten dieselbe native, bedingte
Post-Rez-Projektion des aktuellen sichtbaren Bretts wie außerhalb eines Runs.
Diese Fakten erlauben den gemeinsamen Reservevergleich; sie bieten keine
zukünftige Aktion an und behaupten keine Änderung unbekannter Spielzustände.

Die Schutzprojektion berücksichtigt öffentliche Shell-Vorbereitungen einschließlich
Engine-geprüfter freier Host-Kapazität und Stärkeänderung. Für die kommende
Runner-Phase liefert die Engine `runnerNextTurnCreditClicks`: Basisklicks abzüglich
bestehender Aktionsschuld und eines reservierten Run-Klicks. Optionale Einkommen,
zusätzliche Aktionen und unbekannte Handkarten sind nicht Teil dieses Basishorizonts.
Scorebedarf und seine Installationsprojektion verwenden denselben Horizont; laufende
Runs behalten ihr aktuelles Budget. Die Reifeprüfung mehrerer ICE berücksichtigt
dieselben vorbereiteten Breaker. Kombinierte ETR-Subroutinen müssen vollständig an
die Breaker-Kostenrechnung weitergereicht werden. Fehlende Host-Fakten bleiben
explizit unbekannt (Regressionen: Match 41df D89, Afreet/Cyfermaster/Puzzle).

Der vorhandene Score- und Terminalschutz übernimmt die öffentliche
Runstart-Gutschrift aus `runnerNextRunBadPublicityCredits` in denselben
Pfadbudgetvertrag wie die übrigen Run-Credits. Vorbereitung, Rückholung,
Installation und die freie Liquidität nach dem Pfad verwenden weiterhin
den allgemeinen Pool. Der laufende Schutzpfad nutzt bei passendem Fort den
tatsächlich verbliebenen aktuellen Run-Pool. Eine Quote bewertet einen
einzelnen Lauf. Ein weiterer Run erhält sein eigenes Startguthaben und
braucht einen gemeinsamen Nachweis der verbleibenden Aktionen und liquiden
Credits. Der native Grenztest hält einen vollständig rezzten Zwei-ICE-Pfad
bei sieben liquiden Credits und drei Vorlaufaktionen ohne Publicity
geschlossen und bestätigt den Zugriff mit dem elften Credit aus dem Run.

Die öffentliche Vorbereitung umfasst außerdem einen bekannten Breaker im Heap,
wenn eine bereits aktive, unbegrenzte Top-Heap-Rückholung seine Rückholung und
die normale Installation vor dem reservierten Run ermöglicht. Jede darüberliegende
Heap-Karte verbraucht die tatsächlichen Rückholkosten und Klicks. Installation
und Rückholung bezahlen ausschließlich allgemeine Credits; nur übrig bleibende
Vorbereitungsklicks erzeugen Einkommen. Freier Speicher oder eine Engine-geprüfte
Host-Variante muss vorliegen. Die kanonische Host-Projektion grenzt öffentlich
erkennbare Nicht-Host-Kartentypen vor der Identitätsprüfung ab; eine verdeckte
Ressource macht das übrige öffentliche Rig nicht unbekannt. Unbekannte mögliche
Programm-/Hardware-Hosts bleiben unbekannt (SP-655). Der neu installierte Breaker erhält keinen aus dem
Heap übernommenen oder am verpassten Zugbeginn aufgefüllten Kreditpool.

`runtime/corp-public-heap-breaker-preparation.ts` liefert diese öffentlichen Fakten
für die bestehende Defense-Reifeprüfung, Scoreline-Schutzprojektion und die
gemeinsame finanzierte Schutzbewertung einschließlich Installationsprojektionen.
Jede unabhängige Recovery-Route übergibt ihre absoluten Restcredits; das
Basiseinkommen wird dafür nicht erneut addiert. Der ausdrücklich typisierte
Horizont `next_runner_turn` füllt passende vorhandene Pools einmal bis zur
Kapazität auf. Live- und Folgeruns derselben Runner-Phase behalten `current`.
Corp-Entscheidungsautorität in einem Rez-Fenster ändert diesen Horizont nicht:
Die Phase `run` schließt künftige Heap-Rückholung und Poolauffüllung aus.
Die KI-Input-Normalisierung bewahrt dazu die von der Engine veröffentlichten
Runner-Heap-Karten ausschließlich im Corp-Input; gegnerische Corp-Ablagen
werden dadurch nicht in den Runner-Input aufgenommen. Der Dienst erzeugt
keine zukünftigen LegalActions und entscheidet keinen Runner-Zug. Verdeckte
Handkarten und spätere Ziehergebnisse bleiben unbekannt. Unvollständige
öffentliche Heap-, Speicher- oder Klickfakten scheitern sichtbar. Frühere Zugriffe
sperren weiterhin keine nachweislich aktuell geschützte Reprotection; korrigiert
wird die aktuelle Schutzrechnung (SP-654, Paarung 555/R4 G4 D595 und G17 D455).

Notfall-Installationen behalten ihre ausdrückliche Fristzulassung, erhalten dadurch
aber keinen Schutzbonus. Der Score-Owner vergleicht die an Parent, Server und
StateVersion gebundene finanzierte Zugriffschance und die danach verbleibenden
Runner-Credits. Reine ICE-Anzahl und Rez-Anzahl liefern keinen Konversionsbonus.
Eine exakt qualifizierte Notfallinstallation gegen erzwungenen Agendaabwurf
aus einer ausschließlich mit Agenden überfüllten HQ bleibt auch im leeren
bestehenden Remote nach einem vorherigen Zugriff zugelassen. Die erneute
Zugriffserinnerung darf diesen riskanten Versuch nicht gegenüber der bereits
zulässigen nackten Neuinstallation sperren. Beide Ziele behalten ihre aktuelle
Expositionsquote; die gewöhnliche Reprotektionspflicht außerhalb dieses engen
Abwurffalls sowie Scorekosten, Verteidigungsreserven und Sofortsiege bleiben
unverändert. Zwei native Folgeinputs aus Paarung 544 belegen die notwendige
Kontinuität über den gegnerischen Zug; ein Einzelrestore verbraucht diese Grenze.
Ein legal gebundener Ersatz eines bekannten Assets zählt bei drohendem
Sofortverlust durch Agendaabwurf ins offene Archives ebenfalls zum
Notfallfenster. Die aktuelle Schutzprojektion für den Root nach dem Ersatz
muss die Wertungsreserve halten und die Zugriffschance oder den frei
verfügbaren Creditrest des Runners gegenüber dem offenen Zugriff senken.
Paarung 926, Spiel 8, D339 belegt den Ersatz hinter zwei bereits gerezzten
Schichten bei einem Credit weniger auf dem besten Zugriffspfad.
Bei genau einer überschüssigen Agenda vergleicht derselbe Score-Owner zwei
Notfallinstallationen im selben leeren und ungeschützten Fort. Belegen beide
aktuellen gebundenen Schutzquoten freien Zugriff und denselben Creditrest des
Runners, erhält bei gleicher Wertungsfrist und Finanzierung die Agenda mit
der geringeren abgebbaren Punktzahl Vorrang. Direkte Wertungen, Siegagenden
und anders geschützte Forts behalten ihren eigenen Vergleich.

Beim Überhang von genau einer Agenda verlangt der Score-Owner für die
Auslage einer frei stehlbaren Siegagenda den regulären Schutz, wenn ein niedrigerer
Pflichtabwurf unter Matchpoint bleibt und die vorhandene Defense-Quote beide
Zentralforts gegen die sichtbare Runner-Vorbereitung absichert. Beide
Rez-Pläne teilen dieselben Corp-Credits und Agendapunkte. Bereits exponierte
Remote-Agenden und nicht nachweisbare Zentralpfade lassen die Notfallabwägung
offen. Der Hand-Owner bindet die tatsächliche Abwurfoption weiterhin erst am
Engine-Choice. Paarung 734, G34 D327 sichert den Vergleich gegen den sofortigen
Steal und den nichtterminalen Archives-Zweig.
Ein möglicher terminaler Steal erhöht das Gewicht der Exposition. Unbekannte oder
veraltete Quotes bleiben unbekannt und tragen eine konservative Risikogrenze;
sie werden weder als sicher noch pauschal als 50-Prozent-Chance behandelt.
Die Zuglinien übernehmen dieselbe Exposition einschließlich des höheren Gewichts
einer terminalen Zugriffsmöglichkeit. Funding-/Defense-Setup trägt die während
seiner tatsächlichen Folge verbleibende HQ- und Remote-Exposition; eine verzögerte
Installation erhält kein pauschal kostenloses Wartefenster. Gleiche Zugriffschancen dürfen beim Vergleich
gehaltener Agenden nicht die unmittelbare Verlustfolge unterschlagen (Regression:
Pairing 432, D464; Coup und Security Net bei sechs Corp-/vier Runnerpunkten).

Der vorsorgliche Agenda-Flood-Pfad bei höchstens sechs R&D-Karten ersetzt keine
Schutzzulassung, solange die aktuelle zentrale Defense-Quote für HQ keinen
erwarteten Agendaverlust ausweist. Gehaltene Agenden wechseln dann nur über die
regulären Schutz- und Fundingbedingungen in einen Remote. Ein tatsächliches
Last-Draw-Fenster, ein sofort schließender Score und die Fortsetzung bereits
installierter Agenden behalten ihre eigenen Fristverträge. Regression:
Paarung 473, Kontrollrunde 2, G3 D355, fünf HQ-Agenden bei null Credits.

Bei einer installierten Agenda, deren Steal den Runner gewinnen lässt, stellt
`corp.score_agenda` gewöhnlichen Advance-Fortschritt hinter einen konkret
finanzierbaren Schutzweg zurück. Ein im aktuellen Zug schließender Score bleibt
vorrangig. Der typisierte `terminalDefense`-Bedarf trägt P2, Agenda-/Serverbindung,
StateVersion und den bestehenden `score-protection`-Need. Eine Next-Turn-
Fortsetzungsquote hebt diesen Bedarf nicht auf. P2 gilt für eine konkrete
Schutzinstallation oder eine gequotete Rezreserve. Wenn die vorhandenen aktiven
Schichten bereits ohne weitere Rezcredits schützen, bleibt gewöhnlicher
Scorefortschritt in seiner normalen Prioritätsklasse. Die bloße Existenz von
`terminalDefense` hebt einen solchen Remote nicht über einen anderen terminalen
Schutzbedarf. Regression: Paarung 473, G13 D531,
geschützte Superior Net Barriers gegenüber einem fehlenden HQ-Rezcredit.

Eine Schutzquote hebt keine harte Scorefrist auf. Hat der Score-Owner die
Fortsetzung bereits als `corp_current_turn_scoreline_unreachable` verworfen,
darf `terminalDefense` gewöhnliches Advancement nicht erneut als ausführbar
markieren. Ein leerer R&D-Stapel und zu wenige verbleibende Aktionen werden
durch einen bezahlbaren Schutzweg nicht zu einem erreichbaren Score.
Der Null-R&D-Gegenfall in `meta-403-flood-continuation.test.ts` prüft diese
Grenze zusammen mit den weiterhin zulässigen terminalen Schutzfortsetzungen.

`corp.defend_servers` vergleicht mit dem bestehenden exakten ICE-Subset-Solver
vorhandene Schichten, eine aktuell legale ICE-Installation und eine aktuell
legale, sofort aktive Post-Pass-Schutzinstallation. Mechanische Wahrscheinlichkeit
und sofortige Aktivierung kommen aus der Engine, Kosten aus LegalActions und
Rez-Quotes. Die Suchgrenze ist ausdrücklich eine Installation plus finanzierbare
Basiscredit-Vorbereitung innerhalb der verbleibenden Klicks; nach jeder Aktion
wird neu bewertet. Unbekannte Ziehkarten, mehrere hypothetische Installationen,
Regionersatz und nicht gequotete Mechaniken sind keine zertifizierten Routen.
Öffentliches, unbedingtes und unbegrenzt wiederholbares Runner-Krediteinkommen
wird bei der Vorbereitung berücksichtigt; verdeckte Events bleiben unbekannt.
Die reife Remote-Zertifizierung und das Scorefenster verwenden für den nächsten
Runnerzug denselben typisierten Pfadledger. Nur die explizite Engine-Quote
`start_of_runner_turn/refill_to_capacity_if_used` hebt einen installierten
öffentlichen Pool auf seine Kapazität an; voller Pool und Auffüllung werden
nicht addiert. Zweckbindung, Stealth-Quelle und Breaker-Hosting bleiben erhalten.
Im aktuellen Runnerfenster gilt ausschließlich der aktuelle Betrag.
Beschränkte Breaker-Credits finanzieren weder die vorbereitete Installation
noch allgemeine Zahlungen. Fehlende oder ungültige Auffüllquoten scheitern
sichtbar. Paarung 555 R2 G5 D276/D282 belegt den entscheidenden Credit.

Ziel ist die kleinste belegte Zugriffswahrscheinlichkeit pro Run; bei Gleichstand
entscheiden Agenda-Punktkosten, gesamte Creditkosten und Installationsklicks.
Auch Teilabsicherung ist produktiv. `corp.economy` finanziert den vom Scoreparent
veröffentlichten Credit-Meilenstein. Advances dürfen nur Überschuss verbrauchen;
wenn ein zusätzlicher Basiscredit Advance und Rezreserve gemeinsam ermöglicht,
steht diese Finanzierung zuerst. Die Zugplanung übernimmt denselben Parent/Need
und validiert nach Installation neu. Während eines terminalen Runs erhält die
gewählte finanzierte ICE-Kombination Vorrang vor Score-Credits und redundanten
Rezzes. Das gilt auch, wenn beide bekannten Linien Zugriff zulassen und die
gewählte Kombination dem Runner weniger Restcredits lässt: Ein schwächerer
äußerer Rez darf deren innere Rez-Kosten nicht verbrauchen. Dieser Vergleich
belegt Teilabsicherung, keine sichere Run-Sperre; unbekannte Folgeeffekte
werden nicht als zusätzliche Zugriffshinderung gewertet.
Der Restcredit-Vergleich bezieht sich auf den bekannten Zustand vor dem Rez,
damit auch die gerade angebotene ICE der gewählten Teilabsicherung ihre
Priorität erhält. Eine aktuell enginegequotete günstigere Rez-Variante derselben
ICE erhält diese Bindung, solange sie weder mehr Credits noch mehr Agendapunkte
als die gewählte Subset-Quote kostet und die weiteren ausgewählten Rezzes
finanzierbar bleiben. Die Gleichheit der einzelnen Creditkosten ist dafür
keine Voraussetzung. Paarung 474, G1 D140 aus Kontrolllauf 5 belegt beide
aktuellen Varianten und die exakte Eincredit-Action mit unverändertem
Defense-Owner, Executor, Step und StateVersion.
Finanzierbare Teilabsicherung terminaler Server bleibt außerdem beim
Vergleich mit Rezzes auf anderen Servern reservierbar.
Der gemeinsame Subset-Solver übernimmt im aktuellen Approach zusätzlich den
expliziten Run-, Fort- und Positionskontext. Eine native innere Quote mit
`unrezzedOuterContinuation` gilt ausschließlich, wenn Run-ID, Version und die
vollständige geordnete Liste der unaktivierten äußeren ICE übereinstimmen.
Teilmengen, die eine dieser äußeren ICE zugleich aktivieren, sind damit nicht
zertifiziert, auch bei ausreichendem Guthaben. Ein ausdrücklich mit
`active_run_context` nicht quotierbarer innerer Kandidat bleibt als benannte
unverfügbare Alternative sichtbar; er löscht keine unabhängig zertifizierte
Teilmenge. Fehlende, veraltete oder widersprüchliche Pflichtquotes bleiben
Unknown. `requireCompleteRezAssessment` verlangt weiterhin alle Alternativen.
Die nativen Kontrollen für Paarung 474 und 568 prüfen aktuelle Engine-Quotes,
Ausführung und Replay sowie falschen Run, veränderte äußere Schichten, fehlende
Kosten und veraltete Projektionen.
Gegenfälle prüfen aktuellen Lauf, die nativen `skippedIceIds`, tatsächliche
Teilmengenmitgliedschaft und verbleibendes Geld getrennt. Ausreichendes
Restguthaben ersetzt keine Quotekompatibilität mit der inneren Verteidigung.
Ressourcenvarianten werden vor dem Erzeugen von Quotes und Routen aufgebaut.
Auch ein vorgeschalteter Vergleich mit einer besseren inneren Einzelroute
trägt deren `skippedIceIds` weiter: Genügend Restgeld allein autorisiert keinen
bezahlten Kopf, der diese Quelle inzwischen rezzt. Ein aktuell gequoteter
Kopf ohne Credit-, Aktivierungs- oder Agendapunktverbrauch darf seine eigene
Wirkung ausführen und das Geldziel behalten. Das zertifiziert keine gemeinsame
bedingte ICE-Komposition; die nächste Engine-Phase wird frisch quotiert.

Die gemeinsame Schutzbewertung benötigt keine noch unbekannte Zufallsstärke
für einen öffentlichen Breaker, dessen Engine-Abdeckungsquote auf jedem
aktuell bekannten aktiven ICE keine anwendbare Breakfähigkeit ausweist.
Für mehrere gewöhnliche Breaker an mehreren Stopproutinen genügt außerdem ein
exakter Dominanznachweis: Jede gemischte Belegung benötigt mindestens zwei
Quellen. Die Summe ihrer günstigsten ersten Einsätze begrenzt ihre Kosten
nach unten. Nur bei ausschließlich allgemeinen Credits, begegnungslokaler
Stärke und ohne zusätzliche Zustands- oder Zufallseffekte darf ein bereits
gequoteter vollständiger Einzelbreak diese Grenze dominieren. Reicht selbst
die Untergrenze nicht ins aktuelle Budget, erzeugt die Kombination keinen
bezahlbaren Pfad. Alle vollständigen Einzelpfade und deren Restcredits bleiben
erhalten. Ein erst am Run-Ende zu entsorgender Breaker bleibt für weitere
Begegnungen verfügbar. Sein erster Einsatz zählt zur Kostenuntergrenze.
Ein vollständiger Einzelbreak belegt die Dominanz nur, wenn er keinen
zusätzlichen Kartenverlust am Run-Ende auslöst. Die Schutzbewertung zählt
den Verlust pro Instanz einmal und bevorzugt bei sonst gleichem Ergebnis
den Weg ohne Verlust. Persistente Stärke, Spezialpools und ungeklärte Kombinationen bleiben
unbekannt. Paarung 569 G19 D155 sichert den vorherigen Abbruch vor Priority
Requisition einschließlich exakt gebundener kostenloser Rez-Choice und Replay.

Die vollständige Rig bleibt im Creditledger; nur der irrelevante Breaker
entfällt in der Break-/Stärkefolge. Andere Run-Effekte, passende Sentries,
unbekannte ICE und ungebundene effektive Quotes behalten ihre Unknown-Grenze.
Derselbe Nachweis gilt für einzelne Subroutinen und öffentlich vorbereitete
Breaker. Die Defense-Zielwahl für freie Rez vor Score sowie deren exakte
Score-/Choice-Executorbindung bleiben unverändert. Paarung 558, R3 G8 D122
und G9 D391, belegt den vorherigen Abbruch; native Direct-/DTO-Kontrollen
führen Score und kostenlose Rez durch echte Engine-Aktionen aus.

Die historische Gegenprobe `match_52de6345f1e39802` hat bei D34 sechs Credits und
drei Klicks, eine 0/4 avancierte Main-Office Relocation und den Runner bei vier
Agendapunkten. Rio de Janeiro City Grid kostet einschließlich sofortigem Rez
einen Credit und einen Klick. Rio, ein Basiscredit und ein Advance lassen fünf
Credits für Data Wall 2.0 und Wall of Static; die Agenda endet bei 1/4. Beide ICE
allein sind durch den sichtbaren Dwarf für insgesamt zwei Credits brechbar.
Rio ergänzt je passiertem gerezzten ICE eine Runstopp-Chance von 1/6: zwei
Schichten geben 11/36 Abbruchchance pro vollständigem Runversuch. Bei D35 genügt
Rio plus Basiscredit; bei D36 finanziert Rio nur noch eine Schicht, wobei die
billigere gleich wirksame Data Wall erhalten wird. Dies verbessert die belegte
Abwehrchance, beweist aber weder das Überleben wiederholter Runs noch einen Sieg.
Die genaue Entscheidung ist durch den actor-sicheren D34-Checkpoint und
`match-52de-terminal-defense.test.ts` prüfbar; Engine-Runstopp und Replay bleiben
in `agenda-global-random.test.ts` abgesichert.

Ein bereits im eigenen Zug
vollständig schließender Score hat kein dazwischenliegendes Runner-Fenster.
Nicht bevorzugte, aber zugelassene Agenda-Zuglinien behalten ihre eigene Quote
im Restzugvergleich. Nur eine autorisierte Opening-Randomisierung bindet die
Familie vorab; eine andere Setup-Präferenz darf dieselbe Install-Action nicht
mit einem generischen Einzelwert wieder einführen.

Die Zugriffsrechnung behandelt auch reinen Trace-Net-Schaden konservativ wie
direkten Schaden: Er garantiert keinen verhinderten Zugriff. Das ist kein
Flatline-Nachweis und behauptet keine vollständige Simulation aller Run-Folgen.
In den historischen D176/D210-Zuständen sind beide Score-Remotes erreichbar;
Remote 2 bleibt wegen der höheren Durchbruchkosten der bessere Notfallversuch.
D210 lässt dem Runner dort 23 statt 25 Credits. Diese Regression verlangt
keinen willkürlichen Serverwechsel und behauptet keinen alternativen Matchsieg.

## 3. `corp.establish_scoring_remote`

**Klasse:** `development_project`
**Rolle:** Background, zeitweise Vordergrund
**Status:** registrierter produktiver Owner; Fähigkeitsgrenzen siehe Einstieg.

Der Plan folgt `RemoteDoctrineProfile` und besitzt:

```text
harden_to_protection_target
fund_rez_path
payload_ready
leased_to_score_project
competing_score_projects
assessment_unknown
```

Der deduplizierte Parent `strategic-score-remote` wird nach dem Opening bei
zugelassener Scoreline- oder Mixed-Purpose-Doctrine in jeder relevanten
StateVersion erneut signalisiert. `dependency: none`, `protectionTarget:
none`, Cadence 0 und reine Fast-Advance-, Asset- oder Ambush-Profile erzeugen
kein residentes Vorbauprojekt. `buildTiming` unterscheidet `prebuild`,
`payload_first` und `on_demand`; eine On-Demand-Scoreline von
`corp.score_agenda` bleibt unabhängig davon möglich.

Das Projekt besitzt stabile Zielbindung und `targetBindingRevision`, aber
keine Karten-, ICE-, Rez-, Agenda- oder Assetaktion. Es veröffentlicht
höchstens einen zustandsgebundenen Bedarf, entweder
`improve_remote_protection_path` für `corp.defend_servers` oder den exakt
ermittelten Credit-Gap für `corp.economy`. Jede freiwillige P6-Hauptaktion,
die diesem Parent zugerechnet wird, verbraucht dieselbe Doctrine-Cadence;
gegnerzugseitige Rez-Responses und höherpriorisierte Score-Schritte zählen
nicht dazu. Ob ein solcher P6-Schritt den Zug erhält, entscheidet allein der
TurnPlanner aus vollständigen Restzuglinien und Prioritäten. Der Remote-Parent
veröffentlicht eigene Schutz- und Finanzierungsbedarfe nur bei offener Cadence.
Nach Ausschöpfen des Kontingents behält er sein Fort und seinen Reifezustand.
Defense kann andere Forts wieder regulär berücksichtigen. Konkrete
Score-Parents behalten ihre eigenen gebundenen Schutzbedarfe. Im nächsten
Corp-Zug kann derselbe Remote-Parent erneut Support anfordern.

Die sofortige Ausführbarkeit einer solchen Defense-Installation erzeugt
keine auslaufende P3-Gelegenheit. `immediateInstallSupport` hält den aktuellen
Routenkopf ausführbar, erhöht aber bei einem gewöhnlichen Remote-Parent
nicht dessen P6-Klasse. Konkreter Score-Support und materielle, akute oder
terminale Central-Abwehr behalten ihre eigenen Prioritätsverträge.

Die Rückbindung eines neu angelegten Remotes und der Cadence-Verbrauch
nutzen denselben Ausführungsbeleg. Er verknüpft die ausgeführte `turnPlanExecutionLease`, den zugehörigen
Commitment-Knoten, den Remote-Parent und das unmittelbar erfolgreiche
side-sichere Engine-Event. Bei einer ICE-Installation müssen der tatsächliche
Event-Server und die dort sichtbare eigene ICE-Instanz zur gebundenen
Supportaktion passen. `selectedActionOrigin` ist ein Choice-Vertrag und
belegt gewöhnliche Corp-Installationsaktionen nicht.

Bei einer Neuwahl vergleicht das [Fortmodul](../../../packages/ai/src/corp/scoring-remote/scoring-remote-signals.ts)
die unterstützbaren Wertungsvorhaben am weiter gültigen Ort oder bei freier
Wahl an allen zulässigen Orten. Eine noch passende vollständige Bindung
bleibt erhalten. Sonst haben ausführbare Vorhaben Vorrang. Zwischen Orten
entscheiden danach finanzierter Schutz, Ausbau und Finanzierungslücke,
bei gleichem Schutz die Verdrängung eines Assets. Ein konkurrierender
Fallenplan schließt den Ort für die Reservierung aus.

Bleiben mehrere gleichrangige Vorhaben, führt `competing_score_projects`
alle Alternativen weiter. Die private Diagnose kennzeichnet die führenden
Kandidaten als `waiting`. Das Fortmodul vergibt für sie keinen exklusiven
Schutzauftrag. Ist nur der Empfänger offen, bleibt der gemeinsame Ort
gebunden. Sind auch die Orte gleichrangig, dient die erste Kennung nur der
Anzeige. Der nächste Vergleich erhält daraus keine Ortsbindung. Die Suche
der Wertung behält ihre eigene Wahl zwischen den aktuellen Einbauwegen.

Ein an `corp.score_agenda` verleastes Remote verliert seinen eigenen
Lifecycle-Need nicht. `feasible` bezeichnet ausschließlich einen aktuell
ausführbaren eigenen Remote-Step; es ist keine Zulassungsbedingung für den
Support, der einen blockierten Score-Consumer erst ausführbar macht. Ein
Score-Consumer mit exakt gebundener Agenda-Instanz, Zielserver und
Schutzanforderung darf daher einen `remote-hardening`-Need aktivieren, obwohl
sein eigener Agenda-Step noch nicht ausführbar ist. Lease und Need werden aus
Agenda-Instanz, Zielserver, `targetBindingRevision` und Schutzanforderung
gebildet. Zugschlüssel, aktuelle Credits und verbleibende Klicks sind keine
fachliche Identität und dürfen allein weder Rebinding noch einen neuen Need
auslösen.

Für `corp.score_agenda` und `corp.establish_scoring_remote` gilt an der
TurnPlanner-Coverage-Grenze ein kleiner Liveness-Vertrag. Ein aktiver,
blockierter Root benötigt genau einen aktuellen Fortschrittsbeleg: eigenen
ausführbaren Head, exakt gebundenen Support-Head, typisierte externe Waiting
Condition mit Deadline, Replan/Retarget oder Abandon. Ein P6-Economy-Head
deckt einen fehlenden P4-/P5-Provider nicht ab. `continue` ohne Linie oder
Waiting Condition und ein Provider ohne ausführbaren aktuellen Head sind
strukturelle Coverage-Fehler; die fachliche Runtime löst solche Zustände über
Replan, Retarget, Warten oder Abandon und nicht über einen allgemeinen Crash-
oder Credit-Fallback.

Die Machbarkeit eines Scoreprojekts zertifiziert noch keinen ausführbaren
Provider seiner ausgewählten Linie. Lehnt die globale Defense-Allokation
diesen konkreten Support ab, markiert der Progress-Root-Produzent die Linie
mit `selected_line_without_executable_provider` und einem expliziten
Replan-Beleg. Ein anderer Need desselben Agenda-Parents ersetzt die fehlende
Bindung nicht. Aktuelle eigene und exakt gebundene Support-Heads bleiben
unverändert ausführbar; die Coverage-Prüfung wird nicht abgeschwächt.

Die Agenda-Linienbildung trennt Rush und Blockerauflösung. `pure_rush` und
`combined_rush` benötigen einen exakten Agenda-Head. `safe_setup` darf gerade
ohne Agenda-Head entstehen, bindet dann aber Score-Parent, Need,
`corp.defend_servers`-Provider, aktuelle LegalAction und einen
Engine-/Assessment-gequoteten monotonen Schutzfortschritt. Die
ICE-/Serverauswahl bleibt vollständig bei `corp.defend_servers`; Remote und
Score wählen keine konkrete ICE-Karte.

Eine reine Agenda-Linie liefert keinen inkrementellen Schutzwert und keinen
Value-Claim von `corp.defend_servers`. Vorhandener Schutz geht bereits in
die Engine-gequotete Zugriffsexposition ein. Zusätzliche Schutzbeiträge sind
nur bei einer tatsächlich gebundenen Defense-Provider-Linie zulässig; ein
Agenda-Head oder bloße Agenda-Präsenz ersetzt diesen Nachweis nicht.

Eine `combined_rush`-Linie darf Schutz nur aus aktuell gebundenen,
finanzierten Defense-Projektionen übernehmen. Gestagte Installation allein
belegt keinen finanzierten Schutz. Der zentrale Teil benötigt ebenfalls
eine konkrete Allokation von `corp.defend_servers`. Die gemeinsame Linie
verbraucht jede Handkarte höchstens einmal und muss Installation, gequotete
Rez-Kosten und verbleibende Score-Reserve zusammen finanzieren können.
Ohne diesen Beleg wird die kombinierte Linie mit einer Diagnose verworfen;
die eigenständigen Score- und gebundenen Vorbereitungsrouten bleiben separat
bewertet.

Das Scoring-Remote-Projekt prüft Doctrine und Eröffnungsgrenze vor der
Schutzbewertung. Bestehende Bindungen haben Vorrang. Bei freier
Wahl vergleicht der Plan die aktuell legalen Forts nach bekanntem,
finanziertem Schutz, anschließend nach belegtem Ausbau und dessen
Finanzierungslücke. Bei der Wiederverwendung unbeanspruchter Orte folgt
auf diesen Vergleich die mögliche Verdrängung und erst dann die ICE-Anzahl.
Innerhalb einer Entscheidung teilen sich Planvarianten für dieselbe Eingabe
die Bewertung pro Ort, Zielband und verfügbarem Rez-Budget. Eine andere
Eingabe, etwa eine Projektion mit gleicher StateVersion, wird neu bewertet.
Ein Schutzbedarf muss zu Projekt, Fort und aktueller StateVersion passen.
Die Bewertung verwendet den Engine-zertifizierten geordneten
Runpfad mit dem veröffentlichten Trace-Profil und trennt aktuell
finanzierbare von nur gestagten Rez-Teilmengen. Allgemeine,
Breaker-, Stealth-, Hosted- und weitere eingeschränkte Runner-Credits bleiben
getrennte Größen. Blockierung, unvermeidbarer Schaden, Tags, Program-Trash,
Action-Tax und Break-Verhinderung erfüllen ausschließlich ihre versionierten
Schutzbandverträge; sie werden nicht still in Credits umgerechnet. Effekte
auf die nächste Begegnung zählen nur, wenn im geordneten Pfad tatsächlich ein
weiteres ICE folgt. Unvollständige Einzelpfade löschen keine unabhängig
bekannten Teilmengen; ohne mindestens einen bekannten Pfad lautet der Status
`assessment_unknown`.

Die Remote-Contest-Quote hält das allgemeine Guthaben und die sichtbaren
Breaker-Pools auch bei der Vorfinanzierung getrennt. Für Trashkosten nach
dem Zugriff zählt das verbleibende allgemeine Guthaben des gequoteten Pfads.

Bei `new_remote` darf nur eine exakt an Parent und Need gebundene
Defense-Route genau eine aktuelle ICE-Install-`LegalAction` verwenden. Die
Engine liefert dafür neben Installations- und Post-Install-Rez-Quote auch die
vollständige effektive Post-Install-Runquote. Nach Ausführung bindet das
Projekt die tatsächlich entstandene Remote-ID und erhöht die Binding
Revision. Generische Defense darf weiterhin kein ungebundenes neues Remote
erfinden. Die Neuwahl eines bestehenden Remotes für eine sichtbare Agenda
stützt sich auf eine aktuelle legale Engine-Zieloption. Eine bestehende
Zielbindung verwendet zusätzlich die private Engine-Projektion
`corpAgendaRootPlacement` für das Fort und die aktuelle StateVersion.
Die [Platzprüfung der Engine](../../../packages/engine/src/game/install/corp-root-placement.ts)
berücksichtigt die wirkliche Kapazität einschließlich zusätzlicher Plätze.
`canReceiveAgenda` schließt den legalen Austausch ein. `replacesAssets`
kennzeichnet, ob dafür installierte Assets weichen müssen. Beide Angaben
gelten unabhängig von den verbleibenden Klicks und dem aktiven Spieler.

Ohne Agenda in HQ kommt für die erste Reservierung ein freier Platz
mit finanziertem Schutz im Zielband infrage. Ein Upgrade kann diesen
Platz frei lassen. Erfordert die Belegung einen Austausch, endet auch
eine bisherige Vorbaureservierung. Ein vorbereiteter, derzeit unbezahlbarer
Schutz lässt die Neuanlage weiterhin zu. Mit Agenda in HQ kann die
Wertung den konkreten Austausch prüfen.
Jede tatsächliche Installation bindet eine aktuelle `LegalAction`.

Ein finanzierter Pfad im Zielband schließt weiteren Ausbau. Für einen
gestagten Pfad im Zielband übernimmt `corp.economy` die Finanzierung, sobald
der fehlende Rez-Betrag vollständig belegt ist. Die allgemeine qualitative
Grenze liegt bei drei Credits. Der exakt gebundene Remote-Parent darf einen
größeren Gap in seinem Doctrine-`targetRecoveryTurns`-Horizont
verfolgen. Installation und Finanzierung erhalten eine bekannte zentrale
Rez-Reserve.

Eine unbekannte globale Central-Allokation löscht keine unabhängig bekannten
lokalen Reserven. Defense prüft eigene Agenda-Bedrohung und aktuelle,
vollständig gebundene installierte Rez-Quotes beider Zentralen weiterhin.
Zusätzliche ICE und Upgrade-Platzierungen dürfen weder bereits finanzierte
noch durch die verbleibenden exakten Basiscredits erreichbare Reserven
verbrauchen. Der Defense-Owner dispositioniert eine solche Upgrade-Route
auch vor einer sonst möglichen HQ-Overflow-Konversion. Unbekannte, veraltete
oder mit unbelegten Zusatzkosten belastete Quotes begründen keine Reserve.

Bei einer konkreten Scoreline beendet der Remote-Parent seinen eigenen Need,
wechselt nach `leased_to_score_project` und veröffentlicht keinen zweiten
Schutzauftrag. `corp.score_agenda` erzeugt seinen eigenen Need und prüft das
Remote erneut gegen Agenda-Wert, Scoredeadline und sein exaktes Schutzziel.
Nach Abschluss bleibt dieselbe Projektidentität zur Wiederverwendung oder
erneuten Härtung resident.

Fortschritt wird über effektiven Schutz und Nutzbarkeit gemessen, nicht über
ICE-Anzahl allein.

Ein für die Wertung vorgesehenes Fort kann bis zum tragfähigen Agendaeinbau
eine auszahlbare Wirtschaftskarte schützen. Die begrenzte Nutzung eines
endlichen Pools ist beim [Economy-Owner](#6-corpeconomy) beschrieben. Kurze
finanzierte Scorefenster werden bereits mit HQ-Verbleib und konkreter
ICE-/Creditvorbereitung verglichen. Daneben kann dasselbe Scoreprojekt eine
Agenda ohne vollständige Scorefinanzierung vorsorglich in ein nachweislich
sichereres vorhandenes Fort auslagern. Aktueller Schutz bleibt finanziert;
`hold_safekept_agenda` und weiches mehrzügiges Funding führen später zur frisch
zugelassenen Wertung unter derselben Kampagne. Den vollständigen Vertrag führt
[Agenda vorsorglich sichern](corp-agenda-risk-projection.md#agenda-vorsorglich-sichern-wertung-später-finanzieren).
Die gegnerische Angriffswahl aufgrund sichtbarer Entwicklungsmarker wird durch
die bisherige Zugriffsexpositionsbewertung weiterhin nicht vorhergesagt.

Das Scoring-Remote-Projekt prüft nach Economy-, Draw-, Punish- und
Central-Responses erneut, ob das vorhandene Fort für den Scoreplan geeignet
ist. Ein vorbereitetes Zielfort behält seine `targetBindingRevision` über den
letzten Klick, den Runner-Zug und den Beginn des nächsten Corp-Zugs. Ein
fehlender Platzierungsnachweis ohne aktuelle Agenda-Installationsoption hält
die Zielbindung im Status `assessment_unknown` ohne weiteren Support-Need.
Verschwindet das Fort, ist der Root für eine Agenda ungeeignet oder übernimmt
ein anderes Projekt das Ziel, gibt der Plan die Bindung frei. Ein eigener
Score-Consumer kann das bestehende Fort regulär übernehmen. Der
[Engine-Regressionstest](../../../packages/ai/src/plans/corp-remote-project-signals.test.ts)
prüft Zugwechsel, Root-Belegung und Reservierung.

Remote-Optionswert, Defense-Wert, Fundingwert und Scorewert werden getrennt
zugerechnet. Den aktuellen Vergleich von Zugriffslage, Fortquote und
finanzierten Rez-Pfaden führt der
[Defense-Planvertrag](#gebundener-installations--und-rezvergleich).

### Vertikale Implementierung des Scoring-Remotes

Unter `packages/ai/src/corp/scoring-remote/` liegen:

- `scoring-remote-sites.ts` prüft die private Platzangabe und den
  Nachweis des Austauschs für einen konkreten Agendaeinbau.
- `scoring-remote-discovery.ts`: Zusammenstellung von Belegung, Doctrine und
  aktueller Reifequote aus sichtbaren Serverfakten;
- `scoring-remote-signals.ts`: Zielbindung, Cadence, Wiederverwendung, Score-Lease
  und exakt gebundener Ausbau- oder Finanzierungsbedarf;
- `scoring-remote-types.ts`: Projekt-, Belegungs- und Consumer-Verträge;
- `scoring-remote-plan-module.ts`: Discovery, Assessment und Support-Step.

Das verfügbare Rez-Budget kommt aus
`corp/defense/corp-defense-remote-rez-budget.ts`; globale Central-Allokation bleibt
außerhalb dieses Owners. Die bestehende Reifebewertung unter
`runtime/corp-remote-maturity-assessment.ts` bleibt ein gemeinsamer gequoteter
Projektionsdienst. Das Remote-Modul besitzt weiterhin keine eigene ICE-,
Agenda- oder Assetaktion. Sein Step fordert den gebundenen Provider an.

## 4. `corp.defend_servers`

**Wertung und Nachzug.** Eine spekulative Suche nach ICE beansprucht
bei Maestro keinen unverzichtbaren Klick eines finanzierten, von der
Engine bestätigten Abschlusses. Das gilt auch beim Einbau aus HQ und
beim anschließenden Beschleunigen, wenn die Zentralenreserve gedeckt ist.
Konkrete Verteidigungsaktionen bleiben im Vergleich.

**Zusätzliche zentrale Schicht.** Vor einem weiteren dringenden Einbau
auf F&E oder HQ vergleicht die [Verteidigung](../../../packages/ai/src/corp/defense/corp-terminal-agenda-defense.ts)
die erreichbaren Zugriffschancen. Sie berücksichtigt verfügbare Geldklicks
nach Einbau und die sichtbaren Auszahlungen vor dem Run. Ein bereits
finanzierter Stopp oder eine nachweislich wirkungslose zusätzliche
Schicht begründet für sich keine weitere Pflicht. Unbekannte Preise,
unvollständige Suche und terminale Umwege zum Server erlauben diese
Freigabe nicht. Die legale Aktion bleibt im Angebot.

**Zwei Aktivierungen im Run.** Bei festem Preis und gleicher sicherer
Abwehr kann die Corp den teureren äußeren Stopp auslassen. Der innere
Stopp muss im tatsächlichen Ablehnungszweig finanziert und wirksam sein.
Der Engine-Nachweis `corpApproachRezComposition` bleibt in der Corp-Sicht.
Er belegt, welche festen Schichten bis zum aktuellen ICE unabhängig
voneinander aktivierbar sind. Die KI bindet ihn an Version, Run, Fort,
Reihenfolge und Einzelpreise. Bereits aktive Schichten tragen keinen
erneuten Preis. Der Nachweis erlischt mit dem nächsten Schritt. Defense
prüft beim nächsten ICE den Restweg mit den verbliebenen Mitteln.
Gemeinsam bezahlte sichere Abwehr geht einer nur teilweise wirksamen
inneren Alternative vor. Die isolierte
`unrezzedOuterContinuation` bleibt an das Auslassen der genannten ICE
gebunden. Die Engine bietet jeden tatsächlichen Rez separat an. Siehe
[Kontrollstellungen](projekt-meister.md#zweite-p2-schutzschicht-vor-fe).

Wenn auch die innere Schicht den Zugriff sicher zulässt, kann Maestro
die aktuelle Schicht einer Zentrale für sich bewerten. Der feste Rez muss
dem Runner auf dem Zugriffsweg mindestens denselben Betrag an normalen
Credits kosten. Der innere Preis bleibt reserviert. Diese Rechnung
belegt keine gemeinsame Wirkung. Die nächste Begegnung wird neu geprüft.

Bei `end_the_run_unless_runner_pays` prüft die
[gemeinsame Schutzrechnung](../../../packages/ai/src/runtime/corp-score-protection-assessment.ts)
für die konkrete Begegnung sowohl das Brechen als auch die Zahlung.
Gemeinsam gebrochene Routinen gehen in dieselbe Brecherrechnung ein.
Nur ungebrochene Gebühren belasten danach das verfügbare Runbudget.
Die Auswahl bevorzugt die Zugriffschance. Für weitere Runs bleiben
der konkrete Zahlungsweg und verbrauchte Quellen aneinander gebunden,
auch nach vorbereitenden Geldklicks. Über sechs unabhängig brechbare
Gebühren an einem ICE würden mehr als 64 Kombinationen erfordern.
Die Schutzwirkung bleibt in diesem Fall ausdrücklich unbekannt.

Beim ICE-Einbau genügt eine reine, direkt zahlbare Gebühr für sich allein
nicht als Schutzfortschritt, wenn der Runner sicher zugreift und Geld übrig
behält. Der berechnete Restbetrag bleibt für weitere ICE und Runs erhalten.
Erschöpft die Gebühr das Guthaben, zählt der Ressourcenverlust als
Fortschritt. Ein Stopp setzt einen entsprechend belegten Zugriffspfad voraus.

Bei [schlechter Publicity durch den Runner](../card-rules/runner-bad-publicity.md)
bindet [Defense](../../../packages/ai/src/corp/defense/runner-bad-publicity-response.ts)
auch einen allein angebotenen Verzicht an die aktuelle Wahl. Dieser
Schritt hat weder Zielkarte noch Zielfort. Ein unvollständig beschriebenes
Zahlungsangebot gilt nicht als reiner Verzicht.

### Explizit unbekannte Wirkung einer Rez-Sortenwahl

Eine aktuell gebundene, ausdrücklich unvollständige Post-Rez-Quote für
eine alternative ICE-Sorte ist kein gerezztes ICE mit gedruckten
Ersatzfakten. Bei einem Rig mit bedingter Brecherstärke bleibt dieser
Nachhervergleich unbekannt. Exakt an die aktuelle Rez-Aktion gebundene
Zugriffs- und Ressourcennachweise bleiben unabhängig nutzbar; eine andere
Sorte darf den allgemeinen Basisnachweis nicht übernehmen. Fehlende,
fremde oder veraltete Bindungen bleiben strenge Fehler. Die nativen
Rez-Varianten und ihre Known-/Unknown-Gegenfälle liegen in
`runtime/corp-exact-ice-rez-route.test.ts`.

### Schutzvarianten und Wechsel des Wertungsprojekts

Für den gewählten Schutzauftrag liefert die Verteidigung alle ausführbaren
wirksamen Einbauten an diesem Ort. Fehlt ein solcher Einbau, bleiben die
zulässigen Vorbereitungen vergleichbar. Die Summe aus Einbau und eigener
Aktivierung ordnet diese Vorbereitungen. Sie sagt noch nichts darüber aus,
welche weiteren Schichten der Runner durchbrechen kann. Die Zugplanung
bindet jede Alternative an Elternplan, Bedarf, Karte und tatsächliches Fort.
Derselbe Ort steht in den Konfliktschlüsseln und im Entscheidungsnachweis.
Die Strategie darf gleiche Befehle und gleichwertige Kopien zusammenfassen.
Verschiedene ICE mit demselben Preis können sich in ihrer Wirkung unterscheiden.

Nach einer Vorbereitung prüft die Corp den Auftrag erneut. Beim Vergleich
gleichrangiger P4-Wege berücksichtigt die
[gemeinsame Planung](../../../packages/ai/src/plans/corp-score-support-comparison.ts)
den direkten, geschützten Einbau einer anderen Agenda, wenn die Vorbereitung
deren bedingte Wertungsreserve unterschreiten würde und bis zur nächsten
Wertung kein freier Klick bleibt. Maßgeblich sind die aktuellen Kosten,
der Schutz und das Zeitfenster der jeweils betrachteten Agenda.
Ein später dringender Schutz vor Diebstahl behält seinen Vorrang.

H vergleicht bei vollständiger Zugvorschau die in den Varianten tatsächlich
erreichten Agenda-Einbauten. Von den im jeweiligen Endzustand noch in HQ
gehaltenen Agenda-Kopien zählt nur die beste einzelne Wertungschance.
Unvollständige Runner-Fenster bleiben offen. Die
[nativen Gegenproben](../../../packages/ai/src/simulation/corp-defense-alternatives.native.test.ts)
prüfen den Weg bis in die Strategieangebote von Oldboy und H.

### Schutzreserve bei einem Planwechsel

Defense vergleicht vor dem nächsten Runner-Zug die sichtbaren Wege über
HQ und F&E. Für eine einzeln bezahlte zusätzliche Stopp-Subroutine auf
einem sonst leeren ICE-Paket liefert die Engine den Effekt und seinen Preis.
Die Reserve addiert die Begegnungszahlung nur dann zur nötigen Aktivierung,
wenn der so finanzierte Weg den Zugriff auch gegen die bekannten Breaker
und ihre Vorbereitung verhindert. Bei aktivem ICE bleibt nur die
Begegnungszahlung. Ein schon wirksamer günstigerer Stopp geht vor.
Die Rezquote bleibt unverändert. Mehrfachzahlungen und Kombinationen
mehrerer bezahlter Zusätze sind nicht belegt.

Bei drohendem Spielgewinn des Runners entfällt ein zusätzlicher dringlicher
Sparauftrag für dasselbe Ziel, wenn der aktive oder bereits bezahlbare
Schutz den Zugriff verhindert. Eine reine Verteuerung genügt dafür nicht.

Für die [Abwägung zwischen Rez und Wertung](../../../packages/ai/src/corp/defense/corp-defense-score-reserve.ts)
bestätigt `corpServerProtectionClaims` mit `stoppedWithoutRez`, an
welchen Orten der vorhandene Schutz allein genügt. Nur ein belegter
Stopp ohne weitere Aktivierung hebt die zusätzliche Reserve für eine
inaktive Schicht dort auf. Eine kostenlose Aktivierung, eine offene
Schutzfrage oder ein überwindbares aktives ICE genügen nicht.
Die [Angriffe in beiden Reihenfolgen](../../../packages/ai/src/simulation/meister-defense-choices.native.test.ts)
prüfen den Bedarf an Credits für Oldboy und Maestro nach dem ersten Stopp.

Die gemeinsame Zugplanung prüft freiwillige Ausgaben ab P4 am konkreten
ersten Schritt über `corpCentralRezShortfall`. Das gilt auch bei
delegierter Ausführung. Maßgeblich sind finanzierte zentrale Ansprüche
bei möglichem Spielende, die verbleibenden allgemeinen Credits und ein
gegebenenfalls schon bezahltes ICE. Wird ein bisher leeres Fort vorbereitet,
darf auch der Verlust einer nachgewiesenen Verteuerung des Zugriffs den
Einbau zurückstellen. Das ist keine Preisuntergrenze für jede Aktion.
Die bisherigen dringlichen Prioritäten, Pflichtzahlungen und der
gesonderte Nachweis für eine Wertung behalten ihre Zuständigkeit.

Nur freie reguläre Klicks im laufenden Hauptfenster zählen für eine
mögliche Wiederauffüllung über ein exakt angebotenes Grundgeld nach
Abzügen. Gebundene Einbau- und Wertungsfolgen behalten ihren eigenen
Budgetnachweis. Nach jeder Aktion gilt die neue Stellung. Die
Wiederauffüllung ist eine erreichbare Option und keine Vorhersage des
nächsten Zuges. Die [Entwicklungsfälle](projekt-meister.md#finanzierung-nach-der-korrektur)
trennen die Einzelentscheidung vom vollständigen Spiel.

### Gemeinsames Budget für zwei Zentralen

Beim Einbau vor einer leeren Zentrale kann
[Defense](../../../packages/ai/src/corp/defense/corp-defense-domain-signals.ts)
einen aktuellen Anspruch der anderen, materiell gefährdeten Zentrale
mitführen. Das gilt bei freier P3-Deckung ohne eigenen Druck und bei
materiellem Druck auf beide Zentralen, auch wenn der bevorzugte Ort wechselt.
Das erfordert eine konkrete unrezzte Kopie mit festem, voll
belegtem Preis und einen einzeln finanzierbaren, wirksamen Einbau. Der
zusätzliche Bedarf ergibt sich aus Einbau, Rez, geschützter Reserve und
dem bereits gebundenen Preis der ersten Zentrale. Die individuellen
Engine-Projektionen verwenden den tatsächlichen Kontostand. Die gemeinsame
Rechnung weist den Bedarf beider Orte und die verbleibende Lücke aus.
Bei einer Lücke bleibt der Anspruch für die erste Zentrale erkennbar.
Jede Aktivierung wird in ihrem eigenen Zeitfenster erneut geprüft.

Nur ein garantierter, frei nutzbarer Ertrag ohne Ziehen, der nach Schulden
den Fehlbetrag schließt und die Einbauzeit lässt, kann diesen gemeinsamen
Folgeauftrag tragen. Bei gleicher Dringlichkeit bleibt eine bereits
finanzierte Alternative vorrangig. Bei zu wenig Zeit oder Guthaben ist ein
weiterhin möglicher einzelner Einbau kein Nachweis für zwei Stopps.
Die bestehenden Regeln für akuten Druck, Engine-Zufallsauswahl, HQ-Halt,
spezielle Zahlungswege und delegierten Wertungsschutz bleiben maßgeblich.

### Gebundener Installations- und Rezvergleich

Die globale Installationsbewertung liest das vollständige Ausgangsfort mit
Root und den aktuellen Begegnungsquotes seiner installierten ICE. Die
qualitative Entwicklung vergleicht zuerst die Zugriffslage. Bei gleicher
Zugriffslage zählen Credit-Tax, gebundene Mittel und Gefährdungen. Damit kann
eine neue äußere Schicht den Schutz verschlechtern, wenn sie einen
Positionsbonus entfernt und erst dadurch Zugriff ermöglicht.

Bei einem gewöhnlichen Run auf ein leeres externes Fort kann
[die Verteidigung](../../../packages/ai/src/corp/defense/corp-defense-score-reserve.ts)
eine bezahlte Aktivierung mit `defer_empty_fort` aufschieben. Das gilt
für ein einzelnes ICE mit reiner Run-Ende-Wirkung und festem Preis.
Der öffentliche Runbeginn, das Ziel und das sichtbare Rig müssen die
Beurteilung erlauben. Bei Umleitung, besonderer Finanzierung oder einem
erkennbaren Vorteil aus einem erfolgreichen Run bleibt die reguläre
Abwehrprüfung zuständig. Beim nächsten Run wird neu geprüft, insbesondere
nach dem Einbau einer Agenda. Diese Entscheidung gehört zur gemeinsamen
reaktiven Verteidigung beider Bots.

Für die Reife installierter Remotes liefert die Engine im privaten
Entscheidungsinput `corpRemoteRezPlanning`. Eine Unabhängigkeitsbescheinigung
erlaubt die Zusammensetzung fester Rez-Zweige. Bei Wechselwirkungen quotiert
die Engine geordnete Rez-Präfixe und leitet innere Begegnungen auf dem
bezahlten Nachherbrett neu ab. Vergangene Begegnungen behalten ihre Fakten.
Der Beleg bindet Fort, ICE-Reihenfolge und StateVersion. Er beschreibt eine
bedingte Finanzierung und enthält keine zukünftige Aktions-ID.

Die Teilmengensuche bewertet kurze Rez-Wege zuerst. Sobald ein finanzierter
und ein bislang günstigster schutzwirksamer Kandidat feststehen, können rein nach
Kosten und Länge unterlegene Zweige entfallen. Ausstehende Vergleiche bleiben
bei erreichtem Arbeitsbudget sichtbar. Ein vollständig quotierter finanzierter
Stopp bleibt nutzbar, auch wenn ein günstigerer Weg noch nicht ausgeschlossen
werden kann. Der explizite Vollständigkeitsmodus verlangt die gesamte
relevante Prüfung. Ohne finanzierten Schutzbeleg lässt eine offene Suche die
Remote-Reife ausdrücklich offen. Ein unbewiesener Mindestpreis löst keinen
Funding- oder Ausbauauftrag aus.

Discovery, Assessment, Materialisierung, Zugplanung und Disposition lesen
dieselbe Defense-Bewertung für einen gebundenen Entscheidungsstand. Die
Wiederverwendung bindet auch die aktuelle Aktionsmenge und den fachlichen
Kontext. Eine neu projizierte Position oder geänderte Supportbindung erhält
ihre eigene Bewertung. Zugplanung und Diagnose übernehmen die vom Owner
zugelassenen Routen sowie belegte offene Finanzierungsbedarfe.

### Finanzierter Einzelzweig bei unbekannter gemeinsamer Rezfolge

Eine private Post-Install-Quote darf den expliziten Teilzweig
`sourceOnlyScope: preserve_unrezzed_siblings` ausweisen: Nur das neu eingebaute
ICE wird gerezzt; alle anderen ICE behalten ihren tatsächlichen Rez-Zustand.
Die Engine bezahlt den Quell-Rez auf einer Kopie und leitet das ganze betroffene
Brett neu ab. Die KI prüft Quellkarte, Position, StateVersion, Preise und jeden
unverändert ungerezzten Empfänger. Eine unbekannte gemeinsame Rezkomposition
wird dadurch nicht zertifiziert. Mit noch ungerezzten Geschwistern bleibt die
globale Suche offen; globale Mindestpreise werden nicht behauptet. Ein genau
belegter finanzierter Teilzweig bleibt als eigener Schutzbeleg nutzbar.

Bei mehreren ungerezzten ICE prüft die KI zuerst die gemeinsame Rezfolge.
Die Einzelzahlung kann einen offenen zusätzlichen Rezpreis
(`additional_rez_cost_dependency`) für genau die Quellkarte belegen.
Bei ungeklärten Kartenwirkungen, Spielzuständen oder Abhängigkeiten zwischen
ICE bleibt die Bewertung der Installation offen. Die KI darf daraus weder
ein gesichertes Wertungsfenster noch einen neuen Finanzierungsbedarf ableiten.

Ein vorhandenes ICE allein macht zusätzliche Verteidigung nicht redundant.
Die Zurückstellung zugunsten einer Wertung oder letzter-Klick-Liquidität
verlangt einen bereits aktiven, Engine-quotierten Schutzbeitrag oder einen
aktuell finanzierten Schutznachweis der betroffenen Zentrale. Ein aktiver
Schutzbeitrag wahrt die bestehende Abwägung gegen bloßen Kapazitätsausbau;
er behauptet keinen sicheren Runstopp. Ein bereits gebundener Score-Fortschritt
bleibt damit gegen ungebundenen Zusatzausbau geschützt.

Defense veröffentlicht einen endlichen Finanzierungsbedarf einschließlich
Einbauklick und Reserven. Mehrere Basis-Credits dürfen denselben Parent
bedienen, wenn der ganze Präfix passt; ein bestehender Creditverzicht zählt
vor dem Poolzufluss. Nach jedem realen Schritt werden Bedarf und Angebote
neu gebunden. `corp/defense/held-ice-defense.native.test.ts` prüft Finanzierung,
Einbau, bezahlten Rez und Umleitung sowie Schutz-, Schuld- und Bindungsgegenfälle
(SP-552). Die Umleitung eines Angriffs behauptet keinen späteren Gesamtsieg.

#### Kontrollmessung

Am 09.12.2026 verglich Node.js 24.22.3 unter Windows denselben Engine-Aufbau
mit dem Ausgangsstand `4c52e3c87`. Die beiden Hauptphasen-Stellungen boten
acht LegalActions. Jeder `chooseAiAction`-Aufruf begann mit einem leeren
residenten Portfolio und wählte in beiden Ständen dieselbe Aktion. Die
Werte sind Mediane nach dem Aufwärmen. Der separate Solver-Aufbau verwendete
feste Ein-Credit-Stopps und ein leeres sichtbares Runner-Rig.

| Messung                                             | Ausgangsstand | Überarbeitet |
| --------------------------------------------------- | ------------: | -----------: |
| Entscheidung mit zwei HQ-ICE                        |      12,79 ms |     13,75 ms |
| Entscheidung mit acht HQ-ICE                        |      41,44 ms |     11,77 ms |
| Auswahl der Defense-Routengruppe bei acht HQ-ICE    |            12 |            5 |
| Prüfung der Defense-Signalliste bei acht HQ-ICE     |            20 |            5 |
| Aufrufe des geteilten Schutzsolvers bei acht HQ-ICE |            38 |           42 |
| Schutzsolver mit zwölf festen ICE                   |     137,49 ms |      0,32 ms |
| Reifevergleich mit zwölf ICE                        |      30,30 ms |      0,44 ms |
| Corp-Sicht für das Remote mit zwölf ICE             |       2,88 ms |      3,65 ms |

Die getrennte Liquiditäts- und Vorbereitungssicht nutzt zusätzliche
Solveraufrufe. Die kürzere Teilmengensuche senkt ihren Aufwand im tiefen
Kontrollaufbau. Mit 13 ICE fand sie weiterhin einen finanzierten Ein-Credit-
Stopp. Die native Reifequote kostete im selben Aufbau zusätzlichen Aufwand
in der Corp-Sicht. Die nativen Gegenproben prüfen zusätzlich die Bindung der
Fortquote, deren Abwesenheit auf Runner-Seite und den identischen Replay-Hash.

Statischer Trashschutz für gespeicherte und installierte Karten wird durch
`fort-trash-protection.ts` im bestehenden Defense-Owner bewertet.
CardSpec → generierte Hints → gemeinsames Semantikprofil führen
`trashProtection` mit Kartentyp, Zielbereich, Selbstschutz und Laufzeit.
Die semantische Deduplizierung erhält die getrennten Node-/Upgrade-Empfänger.
Eine private Enginequote bindet den aktuellen Installations-/Rez-Kopf an
Quelle, Fort, Run, StateVersion, Kosten und bekannte Empfänger. Sie führt auf
einem Klon die normalen Mutationsowner aus; erst danach entstehen neue Preise.
R&D-Inhalte bleiben unbekannt und erhalten keinen erfundenen Nutzwert.

Defense berücksichtigt bekannte andere Empfänger, die vollständigen Kosten
von Installation plus Rez sowie Score- und Zentralreserven. Selbstschutz
allein begründet keine Ausgabe. Im laufenden Run zählt nur das betroffene
Zugriffsfort aus `corpCurrentRunAccessServerId`, einschließlich öffentlicher
Umleitungen; vorbereitende Installation behauptet keine bereits bezahlte Reaktion.
Unvollständige Fakten ergeben keinen Schutzwert, ungültige Bindungen scheitern
strukturiert. Native Installationsköpfe in HQ/R&D, bezahlte Rezzes und
begründeter Verzicht trotz Guthaben sind in
`fort-trash-protection.native.test.ts` geprüft. Es entstehen weder ein neuer
Chooser noch eine neue Schutzgarantie für den restlichen Runpfad.

Bei bekannter terminaler Zentralbedrohung darf eine exakte Aufbauroute an
einem anderen, nicht terminal bedrohten Fort eine finanzierte qualitative
ICE-Vorbereitung nicht global unterdrücken. Ein Schutzauftrag für ein
Wertungsprojekt behält seinen Vorrang, wenn die bedrohte Zentrale bereits
einen aktiven Run-Stopp oder eine aktuell bezahlbare Schutzreserve hat.
Nach dem Ziehen einer Agenda prüft `defense-discovery.ts` die Gefahr am HQ
mit dem neuen Handbestand. Auf dem letzten Klick muss nach dem Einbau noch
genug Geld zum Rezzen der zusätzlichen Schicht bleiben. Der bestehende
Staging-Owner prüft Installationspreis, Rezreserve und tatsächlichen Druck. Eine bedingte innere
Sperre bleibt bis zur ausgeführten Vorpassage unbekannt und wird nicht zum
garantierten Runstopp. Die normale LegalAction bewahrt ihren `iceInstallIndex`
durch den positiven KI-DTO. `auditor.native.test.ts` belegt den bezahlten
inneren Installationskopf bis zum späteren Rez und Runende sowie Finanzierung
des fehlenden Rezcredits im Gegenfall.
Der [Passagenvertrag](../card-rules/ice-passage-history.md) führt Regel und
Enginefakten.

Die örtliche Rücknahme vor dem ersten Zugriff gehört diesem Owner
(`root-to-hq.ts`). Er bewertet ausschließlich die aktuelle private
Engine-Auswahl: Agendapunkte haben Vorrang, danach werden gewöhnliche Nodes
gerettet; Nodes mit Zugriffseffekten bleiben als begrenzte Ambush-Abwägung
installiert. Das behauptet weder sichere spätere HQ-Zugriffe noch optimalen
Wiederaufbau. Der Defense-Step bindet Quellkarte, Fort, Run, Choice,
StateVersion, Action und Zieloption. Der Payloadresolver übernimmt nur diese
Bindung. Die automatische Ein-Aktions-Route darf diese fachliche Auswahl
nicht umgehen. Native Entscheidungen samt erfolgreicher Engine-Anwendung
und Replay liegen in `tests/maintenance-window/back-exit/ai.native.cases.ts`.

Die Runbeginn-Überlastung zur Verstärkung aller anderen örtlichen ICE verwendet
denselben Owner wie die Runbeginn-Verschiebung
(`start-run-redirect-choice.ts`). Der aktuelle Enginevorschlag bindet Quelle, vollständige Zielmenge, Fort und
Betrag. Eine private aktuelle Optionsquote führt dieselben Abschalt-/Bonusowner
auf einer isolierten Kopie aus und leitet das gesamte bekannte Brett neu ab.
Defense vergleicht Pass und Zahlung mit dem sichtbaren Runner-Rig über den
vollen betroffenen Pfad. Der Verlust der eigenen Sperre zählt genauso wie
verstärkte Empfänger; ein unverändertes fremdes Fort erzeugt keinen Verlust.
Nicht vollständig bekannte veränderte Pfade bleiben ausdrücklich unbekannt.
Plan, Step, Route, Action-ID, Run, Choice, StateVersion und Wirkungsfelder
bleiben gebunden; der Payloadresolver trifft keine zweite Fachentscheidung.
Den gemeinsamen Anschluss und die nativen Gegenfälle führt
[Runbeginn-Stärkeübertragung](#schutzvergleich-bei-runbeginn-stärkeübertragung).

Der optionale Verschleiß bei Begegnungsbeginn für eine zusätzliche erste Subroutine
gehört diesem Owner (`encounter-augmentation.ts`). Die Engine projiziert Ablehnen
und Nutzen über denselben tatsächlichen Begegnungsowner. Der sofortige
Counterpreis und sein Stärkeverlust bleiben vom verzögerten Verschleiß nach
anderen Stärkefähigkeiten getrennt. Der gemeinsame positive Validator und
KI-DTO erhalten die aktuelle Choice-, Quellen-, Run- und Versionsbindung.
`assessEncounterSubroutineAugmentation` bewertet die Bedrohung eines öffentlich
offenen Programms zusammen mit dem bestehenden ETR-Brechaustausch. Ein Ziel
allein rechtfertigt keinen Stärkeverlust, der einen bisher nicht bezahlbaren
oder nicht möglichen sichtbaren ETR-Bruch erlaubt. Unvollständige Sicht- oder
Brechquotes bleiben ausdrücklich unbekannt und begründen keinen sicheren Nutzen.
Das ist eine begrenzte aktuelle Bewertung, keine Prognose eines garantierten
Programmtrashs oder des optimalen dauerhaften Verschleißbestands. Die sofortige
Counterzahlung kann zugleich bedingte Subroutinen gewerteter Agenden aktivieren.
Vorher und nachher werden jeweils mit ihrem eigenen vollständigen Engine-Paket
und ihrer eigenen ETR-Anzahl bepreist; eine unveränderte Anzahl ist keine
Projektionsvoraussetzung. Der positive Validator prüft beide Mengen getrennt.
Quelle, Run, Choice, StateVersion und Option bleiben im ausgewählten
Defense-Step gebunden; der Payloadresolver überträgt nur diese Entscheidung.
Die spätere Programmzielwahl verwendet den vorhandenen Programmtrash-Owner.
Die regulären nativen Regressionen unter `packages/ai/src/runtime/mule.native.test.ts`
und `packages/ai/src/corp/defense/encounter-counter-subroutine.native.test.ts`
prüfen beide Entscheidungen, einen zuvor zu schwachen regulären Breaker,
verdeckte Rigfolgen, temporäre Begegnungen, tatsächliche Kosten und Replay.

Die zwingende öffentliche ICE-Sortenwahl bei jedem tatsächlichen Rez gehört
dem vorhandenen Defense-Owner (`rez-subtype.ts`). Er bindet die aktuelle
Quellinstanz, ihr physisches Fort, die vollständigen Engineoptionen und genau
die aktuelle Resolve-Action. Derselbe Defense-Consumer bewertet die Vorbereitung
und die tatsächliche Wahl anhand privater bedingter Enginepreise je Sorte.
Ein finanzierbarer Rabatt am aktuell angegriffenen ICE geht vor anderen
finanzierbaren örtlichen Rabatten; örtlicher Bestand, eigene bekannte HQ-ICE
und Sortenname brechen verbleibende Gleichstände deterministisch. Bereits
gerezztes ICE zählt nicht als neuer Rabattempfänger. Der ausgewählte
Defense-Plan hält Option, Choice-ID und StateVersion; der Payloadresolver
überträgt ausschließlich diese Bindung. Eine fehlende oder veränderte
Executor-/Optionsbindung scheitert sichtbar. Der native Nachweis liegt unter
`tests/maintenance-window/calibration-station/ai-native.test.ts`.

Runbeginn-Verschiebungen von gerezztem ICE zwischen eigenen Forts gehören
dem vorhandenen Runbeginn-Choice-Owner. Der gemeinsame `CorpRunStartOptionQuote`
führt sowohl Stärkeübertragung als auch Verschiebung und Tausch. Der
Engine-Produzent verwendet die jeweiligen tatsächlichen Auflösungs- und
Zahlungsowner auf einem isolierten Zustand und leitet danach das gesamte
Brett einschließlich Rig, Positionsstärken und abhängiger ICE neu ab.
Die konkrete Bewegungsbindung und der tatsächlich verbleibende Corp-Creditpool
reichen unverändert durch den positiven Validator und KI-DTO. Feldreihenfolge
in JSON ist kein Bindungskriterium. Private Gegenrechnungen bleiben aus
gegnerischen Sichten und nummerierten Angeboten entfernt.

`assessCorpBoardProtectionDelta` ist der gemeinsame Schutzvergleich innerhalb
von Defense. Er vergleicht dieselben finanzierten sichtbaren Runpfade vor und
nach der Wirkung sowie alle betroffenen werttragenden Spenderforts. Ein
bereits aktives ICE beweist weder ausreichenden Schutz noch Gleichwertigkeit;
eine zusätzliche äußere Schicht kann einen vorherigen Positionsbonus entfernen.
Eine nachgewiesene Schutzverschlechterung wird nicht mit bloßer Empfängerzahl
oder einem zusätzlichen ICE verrechnet. Unveränderte unbeteiligte Forts dürfen
weiter unbekannt bleiben; unbekannte geänderte Pfade erhalten keinen
behaupteten Nutzen. Die Entscheidung erhält den bestehenden Reserve- und
Kostenvergleich sowie Plan, Step, Action, Run, Version und konkrete Option.
Die Payloadauflösung wählt keine Ziele erneut. Native Gegenfälle unter
`packages/ai/src/corp/defense/run-start-movement.native.test.ts` prüfen aktive
Schutzgewinne, bedrohte Spender, verlorene Positionsstärke bis zum tatsächlichen
Zugriff, echte Zahlungen, DTO, öffentliche Grenzen und Replay. Die bestehenden
Stärkeübertragungsfälle verwenden denselben Vergleich.

Für einen Tausch darf am Zielfort ein inaktives ICE an derselben Position
verdeckt bleiben, wenn die Engine es vor und nach dem Tausch identisch
ausweist. Die KI vergleicht dann nur die aktiven Schichten. Ihre Stärke
berücksichtigt weiterhin die vollständige Reihenfolge. Der Spender unterliegt
weiter dem vollständigen Schutzvergleich. Eine reine Verschiebung kann die
Positionen verändern und erhält diese Ausnahme nicht.

Derselbe Vergleich beginnt auch vor der Quelle in HQ. Der bestehende
`CorpRootRezPreparationQuote` trägt für Verschiebung und Tausch den tatsächlichen
Installationspreis, verbleibenden Rez, Aktivierung und bedingte Nachherbretter.
Installation und Rez verwenden die normalen Ausführungsports; die physische
ICE-Verlagerung teilt `relocateRezzedCorpIce` mit dem echten Runfenster.
Die Vorbereitung erzeugt weder einen Run noch zukünftige LegalActions.
Bis zu 32 aktuelle Paarungen werden vollständig projiziert; Sichtlücken,
Reaktionen, fehlendes Geld oder überschrittene Grenzen bleiben ausdrücklich
unbekannt. Der positive Validator wird bei normaler Vorbereitung und bei einer
eingebetteten HQ-Installationsoption verwendet. Beide Aufrufarten teilen
`assessCorpFortSupportPreparation` und dieselbe Brettbewertung. Der tatsächliche
Run erhält danach frische Angebote; die Vorbereitung bindet keine spätere Action-ID.

Bekannte Schutzgewinne und Verluste nicht wertender Inhalte verwenden dieselben
Expositionsgewichte. Agendaspender bleiben geschützt, solange das aktuelle
angegriffene Ziel keinen unmittelbar siegentscheidenden Zugriff erlaubt.
Die Abwehr einer tatsächlichen aktuellen Niederlage hat Vorrang vor einer
möglichen späteren Niederlage am Spender. Native Gegenfälle variieren dafür
denselben Ein-Punkt-Zugriff bei fünf und sechs bereits gestohlenen Punkten.
`run-start-movement-preparation.native.test.ts` beginnt vor dem frei gewählten
HQ-Installationskopf, prüft Rez und spätere Nutzung sowie bezahlbare Konkurrenz
bei fehlendem Nutzen oder Budget. `hq-upgrade-install.native.test.ts` sichert
denselben Aufruf aus der laufenden HQ-Auswahl. Diese Same-Board-Bewertung
verspricht weder einen künftigen Run noch unbekannte spätere Runnerentwicklung.

Optionale HQ-ICE-Installationen nach einer Wertung verwenden den vorhandenen
Defense-Service für aktuelle Agendaexposition. Der aktuelle Choice-Plan bindet
Quellagenda, HQ-ICE, Fort, Enginepreis, Option und StateVersion; die Zugprojektion
berücksichtigt denselben tatsächlich gewählten Preis. Der Payloadresolver
überträgt nur diese Auswahl. Ein leeres neues Fort ohne aktuellen Bedarf wird
ausdrücklich abgelehnt. Die erste begrenzte Bewertung verspricht weder die
optimale ICE-/Fortkombination noch eine spätere Rezfinanzierung.

Die gemeinsame sichtbare Zugriffspfadbewertung modelliert reine optionale
Selbsttrash-Quellen für eine feste ICE-Stärkereduktion als endlichen Vorrat.
Jede Quelle kann in genau einer Begegnung verbraucht oder für ein inneres ICE
gehalten werden; der verbleibende Vorrat gehört zum Dominanzschlüssel der
Pfadzustände. Die Reduktion endet an der Begegnungsgrenze. Aktuelle passive
Stärkemodifikatoren bleiben in der Engine-Quote und werden nicht erneut addiert.
Die Einzelsubroutinen-Unbezahlbarkeitsprüfung zählt denselben verfügbaren
Vorrat als optimistische Runner-Ressource. Andere Kosten, Nebenfunktionen oder
unmodellierte Zugriffseffekte bleiben unbekannt. Die native Regression
`scored-install-faultline.native.test.ts` erzeugt den aktuellen Zustand aus
den vollständigen Testdecks, führt die Wertung und beide ICE-Installationen
aus und restauriert dabei das echte Live-Commitment. Quellen-/Choicebindung,
Executor, unveränderte Eingaben, tatsächliche Anwendung und Replay sind
geprüft. Historische StateHash-Fixtures ersetzen diesen aktuellen Nachweis
nicht.

Ein ausdrücklich mit null gehosteten ICE quotierter Programm-Trash-Unterpunkt
ist für den Zugriffspfad ohne Wirkung: Die Engine bietet keine Zahlung an.
Die KI behält den Unterpunkt an seiner ursprünglichen Position im
Begegnungspaket und bewertet die übrigen Subroutinen unverändert. Positiver
oder fehlender Vorrat ist kein Nachweis für Wirkungslosigkeit und bleibt ohne
entsprechendes Modell unbekannt. Die native Regression
`from-prototype-to-production.native.test.ts` prüft die Defense-Fortsetzung
mit einem solchen Schrottfresser in HQ bis zur Installation zum gequoteten
Preis und zum Replay.

Experimenteller Wartungsschutz wird als konditionale Vorbereitung im vorhandenen
Defense-Portfolio bewertet. `maintenance-preparation.ts` bindet den aktuellen
Zugriffsschutz aus `maintenance.accessProtection`. Ein reiner Reparaturvertrag
wird im jeweiligen Funktionsowner bewertet und verlangt keine konditionale
Zugriffsschutzquote. Der Zugriffsschutzreader bindet den aktuellen
Installations-, Rez- oder Reparaturkopf an die private Enginequote, Quellkarte,
physisches Fort, Root-/ICE-Reihenfolge, Version und tatsächliche Kosten. Der
begrenzte erste Zuschnitt betrachtet vorhandenes gehostetes Node-Einkommen auf
einem ICE-freien Fort bei unverändertem sichtbarem Runnerbudget. Er behauptet
weder einen künftigen Run noch dessen Erfolg oder eine zukünftige Action-ID.
Unmodellierte Eintritts-, Zahlungs- oder Hintergrundfakten bleiben ausdrücklich
offen. Score- und zentrale Rezreserven behalten Vorrang. Jeder bezahlte Schritt
endet an einer Engine-Beobachtungsgrenze; die nächste Aktion wird frisch gelesen.

Eine unvollständige konditionale Wartungsschutzquote sagt nichts gegen die
bereits belegte aktuelle Installationssemantik aus. Die neutrale Projektion
erhält deshalb deren Kosten-, Ziel- und Projektionsstatus einschließlich
vorhandener Lücken. Der Hand-Owner darf eine exakt belegte Installation für
HQ-Abbau nutzen; Defense behält denselben späteren Schutzwert ausdrücklich als
unbekannt ohne produktives Signal. Fehlende Pflichtquotes und ungültige aktuelle
Kosten oder Zielbindungen bleiben Fehler, keine Ersatzwerte.

Der private Wartungsvorbereitungsvertrag v5 trennt zusätzlich die exakt
gebundenen aktuellen Empfänger und aktuellen Aktionskosten von der
konditionalen Preisberechnung. `currentReceiverIds: []` belegt ausschließlich,
dass aktuell kein anderer Node beziehungsweise kein anderes Upgrade am Quellfort
geschützt werden kann. `null` bedeutet fehlenden Nachweis. Der Defense-Owner
prüft die vollständige Liste gegen die aktuelle eigene Root und darf eine
Vorbereitung ohne aktuellen Empfänger ausdrücklich aufschieben. Die spätere
Schutzbewertung bleibt bei unmodelliertem Eintritt oder Zahlungsweg unbekannt;
es entsteht kein Schutzwert und keine neue Plan- oder Kernelautorität. Das gilt
für Installation, Rez und Reparatur. Die konkrete HQ-Konversion bleibt beim
vorhandenen Hand-Owner. Ein unmodellierter Zukunftspfad allein ist weiterhin
keine belegte Ablehnung. Die neutrale
Hidden-Vorprüfung läuft vor dem Empfängernachweis; fehlende Sicht oder ein
unbekannter aktueller Quell-/Kosten-/Fenstervertrag liefern keine leere Liste.

`complete:true` zertifiziert die vollständigen bedingten Zugriffspreise aller
aktuellen Empfänger bei unverändertem vorbereitetem Board und unverändertem
normalem Runner-Creditbudget. `projectionScope` ist
`conditional_access_prices_and_static_entry_facts`, `entryStatus` auf dem
Enginepaket weiterhin `not_evaluated`: Fakten sind noch keine Bewertung einer
tatsächlichen zukünftigen Runneraktion. Die Engine bindet die bekannten Rig-Identitäten,
prüft die beteiligten Laufzeitformen geschlossen und verwendet den bestehenden
Owner für Trashpreise und verfügbare Trashzahlung. Breaker-Zweckcredits und
Access-Count-Modifikatoren beweisen keinen Fort-Eintritt; unbekannte Formen oder
zusätzliche verschachtelte Felder verhindern die Preisquote. Es wird kein Run
simuliert und keine verdeckte HQ-Wahl einer Fortfähigkeit eingesehen.

Der Entry-Reader erhält die optionale getaggte `iceGeometry` unverändert und
validiert sie im bestehenden Runquote-Sanitizer. Installierte Geometrie bindet
der Actor-Owner zusätzlich mit `outerIceCount` an die tatsächliche
Fortreihenfolge einschließlich ungerezzter äußerer ICE. Temporäre Begegnungen
haben ausdrücklich keine installierte Position. Fehlende Geometrie wird nicht
durch eine Anzahl null ersetzt. Die Begegnungsstärke
eines Breakers stammt aus dem öffentlichen Engineprojektor
`visibleBreakerEncounterQuote`, mit unveränderter sichtbarer Rig-Stärke und
der exakt gebundenen ICE-Zeile. Rig-Stärke und positionsabhängige
Begegnungsstärke sind keine allgemeine Gleichheitsinvariante. Quellen-,
Options-, Subtyp-, RNG- und die getrennten Zahlungsdomänen bleiben geschlossen.

Der getrennte `entryFacts`-Teil kann trotz vollständiger Preise unavailable
sein. Er stammt vom bezahlten vorbereiteten Klon und bindet Fort-/Root-/ICE-
Reihenfolge, öffentliche Identitäten und Counter, Rig, Pools und kanonische
Encounteroptionen an denselben aktuellen Kopf und die StateVersion. Seine
geschlossene V5-Domäne umfasst gerezzte statische ICE mit festem ETR,
Net-/Core-Schaden, festem Paystop oder einer Sperre der nächsten tatsächlichen
Begegnung sowie zustandslose Gruppenbreaks und begegnungsgebundene feste Pumps.
Höchstens eine eigene ungerezzte ICE am Ziel gehört dazu, wenn ihre aktuelle
feste, agenda- und lifecyclefreie Rezquote und ihre vollständigen Post-Rez-Fakten
exakt gebunden sind. Das getrennte `current`-Profil lässt diese Schicht ungerezzt
passieren; das konditionale `fixed_rez`-Profil bezahlt genau ihre gequoteten
Rezcredits. Beide Profile halten getrennte Runner-Restbudgets und jeweils eigene
aktuelle und Refill-Rahmen; ein Maximum über verschiedene eigene Rezentscheidungen ist
kein verfügbares Budget. Mehrere ungerezzte Zielschichten, variable, agenda-
oder lifecycleabhängige Rezpreise, andere laufzeitabhängige Mechanik, Trace,
RNG, Meat-Reaktionen, unbekannte Felder und Runstart-Sperren oder -Counter
bleiben unavailable. Die Runstart-Zulassung verwendet die
normativen Lock- und Counter-Owner; es wird kein Run und keine spätere
Action-ID erzeugt.

Defense prüft Vorbereitungskosten und zusätzliche eigene Rezcredits gegen
dieselben aktuellen Mittel und bestehenden Score-/Zentralreserven. Nur die im
konkreten `fixed_rez`-Profil bereits bezahlte ICE-Instanz wird nicht doppelt
reserviert. Finanzierbare Rezansprüche anderer Zentralquellen einschließlich
der aktuellen exakten Basiscredit-Route bleiben erhalten. Der getrennte
terminale Score-Scope behält seine bisherige engere Reservierungsregel.

Die gemeinsame sichtbare Run-/Credit-Ledger-Schicht bewertet diese Fakten im
ausdrücklichen `current`- und getrennten `next_runner_turn`-Poolmodell. Letzteres
verwendet nur die bereits öffentlich gequotete Refillkapazität; es behauptet
keine tatsächliche künftige Einnahme, Handkarte, Aktion oder Runwahl. Alle
zulässigen Teil-/Gruppenbreaks, Breaker-/Pumpkombinationen und Zahlungsverteilungen
der unterstützten Domäne bleiben erhalten. Allgemeine, Run-only-, Stealth-
und andere Zweckcredits werden getrennt fortgeführt, niemals zu Trashgeld
zusammengezählt. Ein einzelner nach Gesamtkosten bevorzugter Pfad ist kein
Beweis maximal verbleibender allgemeiner Credits. Die Sperre der nächsten Begegnung
wird im selben vollständigen Frontierzustand geführt. Ein übersprungenes
ungerezzt gebliebenes ICE verbraucht sie nicht; beim nächsten tatsächlichen
Encounter verhindert sie alle Breaks und endet mit genau dieser Begegnung.
Eine am letzten ICE neu gesetzte Sperre erzeugt kein weiteres hypothetisches ICE. Nichtlethaler fester Schaden
verbraucht nur den öffentlichen Handzähler; eine mögliche private Reaktion auf
lethalen Schaden aus einer nichtleeren Grip bleibt unknown. Die Engine liest
dafür keine gegnerischen Handidentitäten. Endliche Domänen-/Frontiergrenzen
liefern ausdrückliche unvollständige Abdeckung, keine abgeschnittenen Ergebnisse.

Der passende Zielzugriff wird als erster gewählter Rootzugriff ohne weitere
zwischenzeitliche Zugriffe oder Aktionen betrachtet. Andere Zugriffswerte,
Zugriffsreihenfolgen und daraus entstehende Einnahmen werden nicht als null
unterstellt. Der native positive Kontrollpfad bestätigt diesen konkreten
Übergang mit echten Breach-/Accessangeboten bis zur Wartungs-/Trashentscheidung.

Defense vergleicht beide Trashpreise mit dem maximalen normalen Restbudget
der vollständigen unterstützten Rahmen. Ein so belegter fehlender zusätzlicher
Ausschluss kann diesen aktuellen Vorbereitungskopf aufschieben; er ist kein
allgemeiner zukünftiger Schutzwert null. Anfangsguthaben allein genügt bei ICE
auch dann nicht, wenn beide Preise zunächst bezahlbar sind: Nach dem Eintritt
kann erst ein neuer Ausschluss entstehen. Eine unbekannte Eintrittsbewertung
wird deshalb nicht durch diesen alten Vergleich ersetzt. Eine positive bedingte
Denialbewertung verlangt weiterhin eine bekannte Einkommensexposition,
ausreichende Reserven und den zusätzlichen bedingten Zahlungs-Ausschluss. Andere Empfängerwerte,
weitere Einnahmen, Handkarten und tatsächlich gewählte Runs bleiben offen.
Die bestehende engere ICE-freie Bewertung bleibt erhalten. Reparatursemantik und aktuelle
Kosten stammen unabhängig von der Preisvollständigkeit aus dem gebundenen
aktuellen Engine-Receipt. Sie ersetzen nur die konkrete unbelegte primitive
Reparatursemantik; fremde Projektionslücken oder blockierte Aktionen bleiben
erhalten. Die Turnprojektion endet auch dabei an der Engine-Beobachtungsgrenze.

Defense trennt den typisierten `currentHead` von `futureAssessment`. Ein exakt
bezahlbarer aktueller Schutzschritt mit endlichem, an eigene Empfängerkarte,
Fort und StateVersion gebundenem Zweck darf regulär konkurrieren, auch wenn
späterer Eintritt oder Denial unbekannt bleibt. Bloße Root-Präsenz und ein
deklariertes Fähigkeitsfeld liefern diesen Zweck nicht. Die private Enginequote
v6 belegt dafür getrennt die aktuelle Funktionsfamilie, ihre tatsächlichen
Voraussetzungen und die vollständigen aktuellen Vorbereitungskosten. Ein
unbekannter aktueller Übergang liefert keinen solchen Funktionsnachweis.
Unbekannte spätere Runner-Zahlung oder die unveränderte V5-Entry-Unverfügbarkeit
entwerten einen unabhängig belegten aktuellen Zweck dagegen nicht.

Belegte aktive Einkommensfunktion mit vorhandenen gehosteten Credits oder eine
geschlossene Fort-ICE-Tauschfunktion mit tatsächlich vorhandener unrezzter
Fort-ICE und eigener HQ-ICE sind begrenzte aktuelle Zwecke. Die Voraussetzungen
der Tauschfunktion kommen aus demselben Engineowner wie Angebot und Resolver.
Eine inaktive, sonst aktuell nutzbare Empfängerfunktion benötigt eine bereits
gebundene aktuelle Defense-/Economy-Supportaktion. Der begrenzte Supportpfad
erfasst nur nullklickige Rez-/Reparaturschritte mit exakten Creditkosten;
klickende Reparatur oder weiterer Setup ohne eigene typisierte Ressourcenroute
bleiben `unknown`. Normal erzeugte Supportsignale werden vor der
Maintenance-Discovery gelesen; ein Schutzsignal bezeugt sich nicht selbst.

Für die geschlossene Kombination aus eigenem Fort-ICE-Installationsrabatt und
Postpass-ICE-Bewegung bindet die Engine die tatsächlichen aktuellen Angebote.
Installationsziele besitzen eine positive marginale Ersparnis nach dem normalen
Kostenowner, einschließlich Nullfloor; Schuld-, Unique-, Platzierungs- und
Aktionsbeschränkungen bleiben beim normalen LegalAction-Generator. Eine aktive
Rabattquelle braucht zusätzlich eine bereits zugelassene echte Installation
des Defense-Owners am selben Fort. Vorbereitungskosten dürfen weder deren
letzten Credit noch deren letzte Aktion verbrauchen. Postpass-Ziele stammen
aus demselben aktuellen Fenster-/Zielowner wie das normale Bewegungsangebot;
ihren Nutzen beurteilt weiterhin `post-pass-ice-move-defense.ts`. Inaktive
Quellen und künftige Fenster erzeugen keine aktuellen Ziele. Eine bereits
bezahlte Bewegung bleibt trotz anschließender Wartung ihrer Quelle bestehen.
Diese aktuellen Fakten kommen vom ursprünglichen Board und den tatsächlichen
Angeboten; der getrennte bezahlte Zugriffsschutzklon erweitert sie nicht um
hypothetische Aktionen. Zusätzliche unmodellierte Mechanik bleibt `unknown`.

Reine aktuelle Encounter-Stärkereaktionen verwenden dieselbe geschlossene
Definitionsprüfung wie die vorhandene Defense-Quote. Nur echte angebotene
Aktivierungen und ihre gebundene Defense-Route liefern einen aktuellen Zweck.
Außerhalb des Fensters darf der aktuelle Schutzkopf aufgeschoben werden;
künftige Begegnungen und Stärkesenkungen bleiben unbekannt. Bereits bezahlte
Wirkungen behalten ihre normale Encounterbindung nach dem Selbsttrash.

Fehlt bei einer ausschließlich geschlossenen Tauschfunktion eine aktuelle
nutzbare Voraussetzung und existiert kein gebundener Setup-Support am Fort,
darf genau der gegenwärtige Kopf `deferred`/`explicitly_nonproductive` sein.
Andere oder unmodellierte Familien bleiben `unknown`. `parentPotential` ist
ausdrücklich unbekannt; auch eine bekannte begrenzte bedingte Refusal behauptet
keinen zukünftigen Parentwert null. Aktuelle Zwecke erhalten den bestehenden
Defense-Entwicklungsfortschritt, keinen pauschalen Denialbonus. Die bisherige
bekannte positive bedingte Bewertung behält ihre eigene Skala. Vorbereitung
und Support müssen dieselben Score- und Zentralreserven erhalten und Quelle,
Fort, Root-/ICE-Reihenfolge, Kosten und StateVersion exakt binden. Der bestehende
Completionowner schließt erst nach den tatsächlichen aktuellen Dispositionen.

Bei der Security-Purge-Zielwahl gehört eine bereits aufgedeckte, demnächst
offen in Archives liegende Gewinnagenda zur Verteidigungsentscheidung. Die
Engine prüft vollständige aktuell angebotene feste Platzierungspakete auf
getrennten Zuständen. Nur der Corp-Entscheidungsinput erhält die daraus
entstehenden Archives-ICE und Ressourcen, gebunden an Choice und StateVersion.
Der vorhandene Defense-Owner ändert eine Aufteilung zwischen R&D und Archives,
wenn die gemeinsame Archives-Platzierung den sichtbaren Direktzugriff
vollständig stoppt und die Corp-Ressourcen mindestens erhält. Das Budget
berücksichtigt den nächsten Runner-Zug einschließlich öffentlicher
Vorbereitung und erneuerbarer Run-Credits. In Paarung 738, G14 D300 reicht ein
Puzzle für die offen werdende Project Zurich nicht aus. Zwei legal gerezzte
Puzzle beenden denselben Angriff vor dem Zugriff.

Aktuelle Rez-Vergleiche konsumieren den öffentlichen Restzustand des
Erstbegegnungs-Bypasses. Vorher-/Nachherpfade laufen außen nach innen und
entfernen jeweils die erste tatsächlich gerezzte Begegnung. Ungerezztes
Passieren verbraucht den Bypass nicht. Ein übersprungenes ICE erhält keinen
Breakpreis, Trace-Stop oder qualitativen Begegnungsnutzen.
Eine Engine-gebundene feste innere Rez-Fortsetzung kann den echten marginalen
Fortpreis begründen; ihr zusätzlicher Preis bleibt als
`continuationRezCredits` in der Defense-Reserve. Die gegenwärtige Begrenzung
auf eine feste innere Schicht ersetzt keinen allgemeinen Mehrschichtplan.

Native Defense-Zuglinien verwenden dieselbe aktuelle zentrale
Allokationszulassung wie Discovery und Materialisierung. Eine zusätzliche
Variantenbildung darf ein vom Owner ausgeschlossenes Zentralziel nicht wieder
als gleichwertigen Head aufnehmen. Echte Nahgleichstände und nicht aktuell
ausführbare Zielbindungen behalten ihre bestehenden Gegenfälle.

Für gewöhnlichen P3-Schutz vor HQ und F&E erfasst
[`fundedCentralInstallRoutes`](../../../packages/ai/src/corp/defense/defense-plan-module.ts)
die finanzierbaren Einbauten vor der Vorauswahl des Zentralenziels.
Liegt auf beiden Seiten mindestens ein wirksames Angebot vor und
gewinnt der normale Schutzauftrag die Auswahl im Verteidigungsportfolio,
darf die gemeinsame Zugplanung unter diesen Angeboten wählen.
Die Verteidigung prüft jede Kombination aus ICE und Zentrale selbst.
Sie liefert die bisherige Zielpräferenz und die beste ICE-Kopie je
Ziel als Entscheidungshilfe bei gleichem Wert der Zugfolgen.

Der Vergleich umfasst eigenständige Installationen mit `material`
im Schutzauftrag. Der Einbau stellt den finanzierten Schutz neu her,
senkt die projizierte Zugriffschance auf null und erhält die Reserven.
Die aktuelle Rez-Auswahl muss das angebotene ICE enthalten. Es gelten
vollständige, aus frei verfügbaren Mitteln nachvollziehbare Kosten
ohne Agendapunktzahlung. Akute oder terminale Bedrohung, HQ-Aufschub,
Engine-Nahgleichstände, vorbereitende Finanzierung und delegierter
Wertungsschutz behalten ihre eigenen Entscheidungswege. Die spätere
Rez-Entscheidung bleibt bei der Verteidigung.

Eine begrenzte Archives→HQ-Route gehört ebenfalls zu diesem Owner:
`archives-agenda-relocation.ts` bindet eine einzelne eigene Agenda, deren
Diebstahl den Runner gewinnen ließe, aus offenen Archives an eine aktuell
legale kostenlose Ein-Karten-Rückholung. Die vollständige eigene Zonenprojektion
berücksichtigt die verbrauchte Operation, die zurückgeholte Agenda und die
exakten Aktionskosten. Der bestehende Defense-Factadapter muss danach eine
geringere gemeinsame HQ-/R&D-/Archives-Agendaexposition belegen. Eine übervolle
HQ, mehrere Archives-Agenden, vorhandenes Archives-ICE, ein Runverbot oder ein
unbekannter Vergleich öffnen diese begrenzte Route nicht.

Die Rückholung darf kein aktuell schließbares Scorefenster und keine bereits
ausführbare dringende Defense-Installation oder deren genaue Reservefinanzierung
verdrängen. Sie erzeugt keinen allgemeinen Recovery-/Installationsbonus.
`defense-recovery-choice-owner.ts` liefert ausschließlich die zuvor im
Defense-Signal gebundene Quelle und Zielkarte. Die vorhandenen Choice-Binder
und Payload-Verbraucher prüfen Action, Root, Executor, StateVersion und
vollständige Optionsmenge erneut; sie bewerten kein Ersatz- oder neues Ziel.
Die Bewertung reduziert modellierte direkte Exposition und verspricht keinen
späteren Sieg gegen weitere Runneraktionen.

Der aktuelle Run-Response darf mobile ICE aus einem leeren Remote-Fort zum
angegriffenen Fort bewegen, wenn dort eine bekannte Agenda den Runner gewinnen
ließe. Für HQ zählen dabei ausschließlich die eigenen bekannten Handkarten.
Eine ungerezzte Quelle benötigt eine vollständige bezahlbare Engine-Projektion
von Bewegung und anschließendem festen Rez einschließlich Agenda-Punkt-Kosten.
`mobile-ice-run-defense.ts` konsumiert die aktuelle
Engine-Quote `corpMobileIceMoveQuoteJson`: Action, Quelle, beide Forts,
StateVersion, Zahlung und vollständige öffentliche ICE-Pfade bleiben gebunden.
Der bisherige Pfad muss erreichbar sein; der neue Pfad muss anhand des
sichtbaren Runner-Rigs und seiner tatsächlich verfügbaren Run-Zahlungsmittel
an einer unbezahlbaren ETR scheitern. Der Pfadprüfer darf dabei am belegten
Stop enden, ohne inneres ICE nochmals zu durchlaufen. Ein noch offener
automatischer Erstbegegnungs-Bypass wird in beiden Bewegungszweigen auf das
jeweils äußere gerezzte ICE gebunden. Die Bewegung schützt nur, wenn der
danach tatsächlich zu begegnende Pfad den Zugriff sperrt. P902 R4 G19 D552
prüft den bereits mit zwei Credits bezahlbaren inneren Pfad.
Root, Executor, Step und Route gehören weiterhin `corp.defend_servers`,
ebenso der später separat
revalidierte Rez-Schritt. Unbekannte oder weitere ungerezzte Zielschichten,
unvollständige Quotes, nichtterminale Allokation und ein belegter
weiterhin bezahlbarer Zugriff eröffnen diese enge Route nicht. Eine Rootkarte
im Herkunftsfort sperrt sie ebenfalls; allgemeine Umverteilung mit Aufgabe
anderer Schutzbedarfe bleibt offen. Regressionen: Paarung 475/R13/G2/D375 und
Originalseed-Kontrolle G26/D446 auf `2254ba250`.

### Exklusive Subroutinenmodi

Defense und Runner lesen die geschlossenen Familien aus
`visible-modal-subroutine.ts`: zwei Paystop-Modi beziehungsweise wiederholbarer
Kreditverlust und Trace mit Tag plus unabhängigem begrenztem Kreditverlust
sowie begrenzter Aktions- oder Creditverlust mit alternativem Überlastungsstopp.
Die gemeinsame Quelle liefert Fakten; die Owner behalten ihre Bewertung.
Bei Sanduhr / Hourglass kostet die erste ungebrochene Routine den Runner
eine verbliebene Aktion. Erst die zweite bietet die Wahl zwischen dem
Verlust von bis zu zwei Credits und dem Runende durch Überlastung. Defense
vergleicht diese Alternativen am tatsächlichen Entscheidungszeitpunkt.
Die Engine berechnet die Fortsetzung für eine abschließende Moduswahl
auch nach früheren Routinen. Eine noch ausstehende Routine derselben
Begegnung lässt die Zukunftsquote offen. Für die eigene Modusfamilie
mit Aktionsverlust bleibt `runnerActionsLost` der maßgebliche Wert.
Eine gedruckte Subroutine behält eine Brechidentität. Modi werden weder als
mehrere Subroutinen noch als gleichzeitig eintretende Effekte addiert.

Die vollständige Engine-Quote bleibt vor Installation und Rez maßgeblich.
Die qualitative Defense erkennt auch innere Moduswirkungen und direkten
Kreditverlust. Der konservative Zugriffspfad erhält Brechen und Auflösen als
Alternativen und führt allgemeine und zweckgebundene Credits getrennt fort.
Ein unbezahlbarer stärkerer Paystop kann die aktuelle Passage verhindern;
sonst reserviert das Modell nur die wiederholbare Grundgebühr. Zusätzliche
Überlastungs- oder Tracewirkung wird nicht als sicherer dauerhafter Steuerwert
verkauft. Unmodellierte gemischte Subroutinen bleiben unbekannt.

Die Engine-Choice quotiert Moduskosten und automatische Wartungseinnahmen
über dieselben Zahlungs- und Credit-Gain-Owner wie die Ausführung. Mehrere
gewertete Quellen, ihre Grenze je Seitenzug und Credit-Replacements bleiben
regelgeführt; offene Ersatzauswahlen liefern ausdrücklich unbekannte Fakten.
Einnahmen verändern sowohl Finanzierbarkeit als auch den verbleibenden
Ressourcenwert. Sie werden im gemeinsamen Ledger der vollständigen Alternativen
gezählt: Erhält auch die Grundmoduslinie später dieselbe zulässige Einnahme,
ist sie kein zusätzlicher Vorteil allein der frühen Überlastung.

Nur die Corp-Spielersicht ergänzt `outcomeQuote.corpFollowupQuote`. Diese
actorprivate Engine-Quote bindet aktuelle Choice, Version, Run, Quelle, Fort
und ICE-Reihenfolge an bedingte feste Anschluss-Rezzes und exklusive folgende
Paystop-Modi. Das öffentliche Roh-Choice enthält diese eigenen verdeckten
Kartendaten nicht. Allgemeines Geld, konkrete endliche Quellen, Zahlungen und
Restbestände bleiben auf jeder Route getrennt. Auf Abruf 656 bezahlt
obligatorisch in Wertungsreihenfolge. Altes Serverrack 657 behält seine
freiwillige Aufteilung und Leerungsfolge. Dieselben Marker dürfen weder für
zwei Rezzes noch gleichzeitig für einen konkurrierenden Schutzbedarf verwendet
werden. Ein bereits bezahlter Anschluss wird nicht nochmals als Geldreserve
abgezogen. Die Quote erzeugt keine zukünftige LegalAction und verspricht
weder Fortsetzung des Runs noch ungebrochene folgende Subroutinen.

Die öffentliche Trace-Antwortquote prüft Nullgebot und einen gegebenenfalls
Engine-gequoteten minimalen Garantiebid unter dem tatsächlichen Regelprofil.
Sie erhält Erfolgsannahme, minimale bezahlte Linkabwehr, zulässige allgemeine
und zweckgebundene Zahlungsaufteilungen, Phantomsender-Verbrauch und modellierte
Tagprävention als getrennte physische Antworten. Ein verhinderter Tag löscht
keinen unabhängigen begrenzten Kreditverlust. Finite Quellverluste sind kein
ausgegebener Cashbetrag. Verdeckte Unterstützung, unmodellierte Reaktionen
oder nicht geschlossene Ersatzeffekte liefern eine strukturierte unbekannte
Antwortmenge statt erfundener Zahlen.

`subroutine-mode-assessment.ts` bewertet für jede dieser Antworten die beste
zulässige Corp-Fortsetzung und anschließend die ungünstigste Antwort je Bid.
Zugriffsschutz bleibt vorrangig; bei gleichem Schutz folgen verbleibende
Ressourcen, tatsächlicher Runner-Aufwand, bedingter Zweck und Quellenverlust.
Eine bezahlte Abwehr oder verbrauchte öffentliche Quelle kann damit einen
Trace ohne Erfolgsgarantie sinnvoll machen. Das wird nicht als garantierter
Tag oder Zugriffsstopp ausgegeben. Ein künftiger Überlastungsnutzen wird nur
angesetzt, wenn die betreffende ungebrochene Routine gegen die aktuell
öffentlichen Brechmöglichkeiten ausreichend belegt ist. Vor der Wahl bleiben
Score-, laufende Verpflichtungs- und konkurrierende Schutzreserven gebunden.

Ein erster Tag kann auch ohne Schadensoperation einen neuen allgemeinen
Ressourcen-Trash-Zweck eröffnen. Die Bewertung verwendet die echten
Engine-Kosten für Tagabbau und Ressourcen-Trash sowie den nach der Route
finanzierbaren Zweck. Bereits bestehende Tagberechtigung wird nicht erneut
angerechnet; gehaltene feste Schadensoperationen müssen ihren tatsächlichen
Tag- und Geldschwellenübergang erreichen. Bekannter öffentlicher Materialwert
kommt aus der kanonischen mechanischen Definition, nicht aus einem bei
installierten Karten fehlenden Handkarten-Kostenfeld. Das bleibt begrenzter
bedingter Druck: Weder Tagabbau, Trash noch Schaden wird als schon bezahlt
oder als sichere folgende Aktion verbucht.

Der Quellenvergleich berücksichtigt neu überlastete Quellen beider Linien,
ihren tatsächlich gequoteten normalen Wartungspreis, die beste aktuell
belegte Corp-Aktionseinnahme als Aktionsopportunität und weitere mögliche
Runfenster desselben Runnerzugs. Er erhält dadurch auch eine nützliche
wiederholbare normale Steuer. Wiederherstellung ist Vergleichsaufwand,
keine bereits erfolgte oder verpflichtend geplante Reparatur. Bei gleichem
Nutzen bleibt die operative Quelle erhalten. Unbekannte oder außerhalb der
geschlossenen Quote liegende Anschlusskosten und Wirkungen bleiben sichtbar
unbekannt; daraus entsteht kein sicherer Schutz und kein Ersatzbudget.

Ein für die gewählte Überlastung kalkuliertes Gebot bleibt im Defense-Executor.
`subroutine-mode-trace-binding.ts` überträgt es an die tatsächlich entstehende
Trace-Choice mit unverändertem Root, Executor, Run, Quelle, Subroutine,
Regelprofil und aktuellen Options-/Versionsbindungen. Auch ein Nullgebot ohne
Erfolgsgarantie muss Mitglied der exakt gebundenen vollständigen Engine-
Antwortquote sein; eine Trace-Moduswahl ohne kalkulierten Bid scheitert
geschlossen. Der Resolver bewertet kein Ersatzgebot. Diese Bindung gehört
nur zur anfänglichen Gebotswahl
`trace:<id>`; die nachfolgende Wahl spezieller Zahlungsquellen behält ihren
vorhandenen Zahlungsowner und verändert den gebundenen Gebotsbetrag nicht.
Das Regelprofil stammt auch bei fehlendem optionalem Zustandsfeld aus dem
zentralen Engine-Regelvertrag. Native Kontrollen unter
`tests/maintenance-window/modal-ice/` prüfen insbesondere die tatsächliche
AI-Folge Argus-Überlastung mit Bid 0, Iris-Rez aus der endlichen Reserve und
Iris-Grundmodus gegen die vollständige Grundmodus-/Iris-Überlastungslinie.
Einzel- und Gesamtreplay binden Kosten, Quellenzustände und einmalige
Poolzahlungen. Weitere Kontrollen erhalten bezahlte öffentliche Antworten,
den Unterschied zwischen letztem Klick und weiteren Steuerfenstern sowie
Nightjars tatsächlich legalen stärkefreien Bruch ohne erfundenen Pumpbedarf.
Diese geschlossenen bedingten Routen sind keine vollständige Suche des
Gegnerbaums, keine optimale gemischte Gebotsstrategie und keine Vorhersage
des restlichen Spiels.

Die normale Wartung überlasteten ICE gehört ebenfalls zu Defense.
`ice-maintenance-repair.ts` bindet die tatsächlich angebotene `repair_card`
an die typisierte Engine-Quote: Quelle, Fortreihenfolge, aktuelle Kosten und
Budget sowie aktives ICE vor und nach der realen Reparaturprojektion.
Die Engine verwendet denselben Reparatur- und Zahlungsowner wie die Ausführung.
Die KI vergleicht den sichtbaren Pfad einschließlich öffentlicher nächster
Runner-Finanzierung und vorhandener Reserven. Sie kauft belegten Zugriffsschutz
oder ausreichenden zusätzlichen Pfadpreis; eine unwirtschaftliche oder noch
unbekannte Reparatur erhält einen ausdrücklichen Defense-Aufschub. Fehlende
Pflichtfacts sind Vertragsfehler. Verdeckte installierte Unterstützung wird vor
der Projektion abgegrenzt, ohne ihre Definition zu lesen. Ungerezztes ICE
erhält keine erfundene kostenlose Anschluss-Rez. Nach einer bezahlten Reparatur
endet die Projektion an einer Engine-Beobachtungsgrenze. Native Kontrollen
prüfen den ganzen Modus-/Run-/Zugwechsel einschließlich Auswahl, Aufschub,
normaler Zahlung, Sichtbarkeitsgrenze und Journal-Replay.

Bei einer abschließenden Moduswahl bleiben davor gedruckte, unabhängige
Aktionsverluste getrennt. Nur der ungebrochene gewählte Modus wirkt.
Ein möglicher Überlastungsstopp gilt für diese Begegnung. Nach Rückkehr
zur Hand, sofortigem Selbsttrash oder Überlastung steht derselbe Brecher
im weiteren Pfad nicht mehr bereit. Trash zum Run-Ende zählt einmal und
gestattet den weiteren Einsatz bis dahin. Unklare Kombinationen mehrerer
Brecher begründen keinen sicheren Stopp.

Bei gleicher positiver Zugriffschance vergleicht Defense den zusätzlichen
Aufwand mit den Wartungskosten. Als Näherung zählt je eine Einheit für
einen ausgegebenen allgemeinen Credit, eine tatsächlich entziehbare Aktion
und eine verbrauchte oder zur Hand zurückgekehrte Quelle. Letztere steht
für die Gelegenheit zum Wiederaufbau. Spätere Einbaukosten und Erträge
werden nicht als sichere Zahlungen verbucht. Reicht der finanzierte Pfad
allein nicht aus, kann auch der Mehraufwand beim sofortigen Run die
Reparatur rechtfertigen. Nur dort zählen die verbleibenden Aktionen,
ohne zusätzliches vorbereitendes Einkommen. Die beiden Werte werden
nicht addiert. Bei gleicher Prioritätsklasse am selben Fort kann eine
höher bewertete Wartung einen regulären Einbau verdrängen, der den
Zugriff sicher offen lässt. Akute Abwehr, gebundene Einbaufolgen und
bestehende Zentralengleichstände behalten ihren Vorrang.

Eine angebotene Operation mit einem kanonischen
`repair_maintained_cards`-Effekt und optional anschließendem eigenem
`draw_cards`-Effekt erreicht denselben Defense-Owner. Die gebundene Auswahl
darf ein oder zwei Ziele enthalten. Die Quote bewertet den ersten ICE-Zielfort
mit allen durch diese Auswahl dort wiederhergestellten ICE; sie behauptet
keinen zusätzlichen strategischen Wert für andere Forts. Gesamtkosten und alle
Ziele bleiben in den aktuellen Effektfakten gebunden. Der folgende Draw endet
die Zugprojektion an `private_observation`; die Enginequote veröffentlicht weder
gezogene Identitäten noch private Choice-Optionen. Die bestehenden Economy-
und Hand-Owner behalten ihre jeweiligen Wiederherstellungsfunktionen.
Native Tests in `tests/maintenance-window/while-were-at-it/` wählen echte
Einzel- und Paarangebote über `chooseAiAction`, wenden sie an und lösen auch
die anschließende private Ziehersetzung über den Hand-Owner auf. Die
Enginequote v2 bindet die verbrauchte Operationsquelle getrennt vom
reparierten ICE und projiziert Zahlung, Effekt und Archivablage über den
echten Ausführungsowner auf einem isolierten Zustand. Sie benötigt keine
bezahlbare normale Reparatur als Schwesterangebot. Jede Quellenroute behält
ihre eigene Signalidentität; gleiche Ziele verschmelzen ihre unterschiedlichen
Aktions- und Kartenbindungen nicht. Die Signalidentität
enthält zusätzlich die genaue aktuelle Action-ID: Einzel- und Paarangebote
derselben Operationsquelle mit demselben ersten ICE dürfen ihre verschiedenen
Zielmengen und Preise nicht zu einem Mehrkopf-Signal verschmelzen. Native
Vollangebotskontrollen unter `tests/maintenance-window/while-were-at-it/`
prüfen diese gleichzeitigen Varianten ohne Filterung der LegalActions.
Paarung 1008 R3 G16 D136 belegt die zuvor verdeckte Kollision.

Aufschub, Reserven und sichtbarer
Schutzgewinn werden anschließend unverändert geprüft. Paarung 1006 G6 D22
belegt die zuvor fehlende Zulassung; native Kontrollen sichern null Credits,
ungerezzt bleibendes ICE, Quellenverbrauch und Replay. Daraus folgt keine
pauschale Pflicht, eine Reparaturkarte für jede billigere Zahlung zu verbrauchen.

### Vorratsbindung in Modus-Folgequotes

Direkte Rez-Zahlungsquotes und verschachtelte
`CorpPrintedModeFollowupRoute.remainingRestrictedSources` verwenden denselben
positiven Quellenvalidator
[`corp-ice-rez-payment-source-facts.ts`](../../../packages/ai/src/actions/corp-ice-rez-payment-source-facts.ts).
Seine geschlossene Feldliste ist gegen `keyof CorpIceRezPaymentSource`
vollständig. `availability` bleibt als Pflichtfeld mit `corp_scored` oder
`corp_rezzed_root` durch die produktive DTO-Grenze erhalten. Leere Quellen
werden von der Engine nicht als verfügbare Mittel angeboten; eine automatische
Zahlung von null bleibt in einer aktuellen Zahlungsquote ausdrücklich gültig,
wenn frühere Quellen den Preis bereits decken.

Die relationale Modusbindung vergleicht Identität, Definition, Verfügbarkeit,
Leerungsfolge, automatische Zahlung und verbleibenden Betrag mit den aktuellen
sichtbaren Quellen und ihrem CardSpec-Profil. Gewertete Quellen müssen in der
eigenen Punktezone liegen; installierte Quellen müssen tatsächlich in einer
Fortwurzel liegen, gerezzt und aktiv sein. Die Erschöpfungsfolge begründet
keine Verfügbarkeit. Fehlende Pflichtfelder, gültige aber zur Quelle falsche
Verfügbarkeitswerte sowie veraltete oder verschobene Quellen scheitern geschlossen.
Defense behält seine bestehende Modusbewertung sowie Plan-, Step-, Routen-,
Trace- und Executorbindung.

Die regulär entdeckte Regression
[`modal-rez-reserve.native.test.ts`](../../../packages/ai/src/corp/defense/modal-rez-reserve.native.test.ts)
prüft Argus 658 und Sanduhr 705 mit der gewerteten Agenda „Auf Abruf“ (656)
und dem installierten Datenknoten „Altes Serverrack“ (657). Der Test umfasst
native Installation, Wertung beziehungsweise
Rez, Pflicht- oder freiwillige Vorratszahlung, verbleibende und tatsächlich
erschöpfte Quellen, DTO-Erhalt, native Auswahl, Replay/StateHash und Runner-
Sichtbarkeit. Die Argus–Trace–Iris-Linie reicht bis zum vorratsfinanzierten
Folge-Rez und dem tatsächlichen Runende. Quellenmutationen prüfen Definition,
Verfügbarkeit, Zone, Zustand, Leerungs-/Zahlungspolitik, Betrag und Version.
[`corp-ice-rez-payment-source-facts.test.ts`](../../../packages/ai/src/actions/corp-ice-rez-payment-source-facts.test.ts)
prüft beide Leser mit unabhängigen Parameterkombinationen, automatischem
Nullbeitrag und fehlenden oder ungültigen Feldern. Die bestehenden nativen
Modus-/Folgequote- und Rez-Zahlungsprüfungen bleiben ergänzende Consumer-Nachweise.

### ICE aus dem Archiv als Option nach einer Wertung

Bei `score_prepare` vergleicht Defense für jedes Ersatzteil die erreichbaren
Forts. Bei einer kostenlosen Einlagerung zählt der finanzierbare Schutzgewinn
im Verhältnis zu den bedingten späteren Kosten. Im Fenster `turn_install`
bewertet Defense den aktuellen Einbau und den separaten Rez erneut. In beiden
Fenstern darf die Analyse identische inaktive ICE-Schichten auf beiden Seiten
des Vergleichs inaktiv lassen, wenn genau eine aktive äußere Schicht hinzukommt.
Alle aktiven Empfänger verwenden die neu berechneten Engine-Werte. Bei
unbekannter Wirkung entsteht kein Schutzgewinn. Bezahlte Vorbereitung und
Intervention im laufenden Run behalten ihre eigenen Kosten- und Pfadprüfungen.

Bei der Vorbereitung einer Servicebucht außerhalb eines Runs kommt das
Ersatzteil innen hinzu. Defense vergleicht die bisherige Schicht an Position
i mit der Schicht an Position i + 1. Nur bei gleicher Instanz und gleichem
Rez-Status darf ein unverändertes inaktives ICE auf beiden Pfaden inaktiv
bleiben. Die Engine liefert die neuen Werte aller aktiven Schichten. Diese
Annahme gilt weder für die Entscheidung im laufenden Run noch für andere
Umbauten. Der native Test in `ice-reserve.native.test.ts` verfolgt die
Vorbereitung bis zum tatsächlichen Einbau und separaten Rez.

### Schutzbewertung wertungsbedingter ICE-Nachinstallation

Die Familien `score_install_hq_ice_on_distinct_forts` und
`score_draw_or_install_hq_non_agenda` verwenden dieselbe Defense-Allokation
für ICE. Bedingte Positionswahl nach einer Wertung verwendet denselben Pfad;
`iceInstallIndex` bleibt von der aktuellen Option über DTO, Ganzfort- und
Rez-Domainleser bis zur nativen Einfügung gebunden. Die Forschungsbedingung
berechnet ausschließlich die Engine vor der Wertung. Jede aktuelle private
Option trägt eine `CorpIceInstallChoiceQuote`,
gebunden an die echte Resolve-Action, Choice, Option, Wertungsquelle, HQ-Karte,
Fort, vollständigen Installationspreis und StateVersion. Der Engine-View-Owner
verwendet die normalen Nachinstallations-, Ganzfort- und Rez-Zweigproduzenten;
es entstehen keine hypothetischen LegalActions. Nach jedem Einbau werden
Optionen, Preise und sämtliche Empfänger auf dem neuen Brett neu quotiert.
Nummerierte Angebote und gegnerische Sichten erhalten diese privaten
Gegenfakten nicht.

`selectScoredHqIceInstall` nutzt `projectCorpFundedIceInstallRoute` mit seinen
gemeinsamen Quellen-, Preis-, Ganzfort- und Rez-Domainlesern. Die vorhandene
Schutzbewertung berücksichtigt öffentliche Breaker und Vorbereitung, aktuelle
Mittel, zusätzliche Rezkosten und die neu abgeleiteten ICE-Schichten.
Finanzierbarer Fortschritt, aktueller Agenda-Verlustbedarf und wirksamer Schutz
gehen technischen Preis-/ID-Gleichständen voraus. Bei der optionalen Installation
wird der exakte Agenda-Verlustbedarf nur für tatsächlich vergleichbare, mit
Schutzfortschritt oder gebundener Mindestfinanzierung belegte Routen verlangt.
Eine offene Installationswirkung, etwa bei einer möglichen verdeckten
Breaker-Suche mitten im Run, bleibt offen und ist kein Vergleichswert von null.
Ohne solche Route darf Defense die genau dafür angebotene Null-Auswahl
binden. Bei einer an die aktuelle Agenda gebundenen optionalen HQ-ICE-
Installationswahl darf Defense eine sonst vergleichbare Route mit
unquotiertem öffentlichem Stack-Installationspfad ausschließen, wenn ihr
exakt gebundener bedingter Agenda-Verlust selbst bei sicherem Zugriff
strikt unter dem bekannten positiven Verlust eines gleich- oder höher-
rangigen Fortschrittskandidaten liegt. Die Obergrenze ist kein tatsächlicher
Verlustwert; Gleichstand, größere Obergrenze und fehlende Bestands- oder
Aktionsbindung bleiben unbekannt. Der Pflichtnachweis für eine gebundene
Gratis-Rez bleibt unverändert. Ein explizit quotierter
Mindestfinanzierungsbedarf darf Aufbau begründen, behauptet aber keinen bereits
finanzierten Schutz. Fehlende Bindungen scheitern sichtbar; eine unvollständige
Projektion wird nicht durch billigstes ICE ersetzt. Die eigenständige
R&D-Erhaltung bei einer ansonsten verlierenden Pflichtwahl bleibt ein ausdrücklich
anderer, begrenzter Zweck.

An allen Fronten 667 behält seine Defense-Route; bei Bauplan nach Maß 697 bleibt
Hand der Owner der Zieh-/Installationswahl und konsumiert dieselbe
Defense-Bewertung für ICE. Die reguläre Regression
`packages/ai/src/corp/defense/scored-ice-install-profile.native.test.ts`
prüft vertauschte Instanz-IDs, unterschiedliche Breakerantworten, knappe
Rezmittel, expliziten Aufbau, private DTO-Fakten, unbekannte Projektionen,
ungültige Bindungen, bezahlte Mehrschicht-Installation, den zweiten Optionsstand
und die tatsächlichen Rez-/Run-Ergebnisse gegen Codecracker. Die bisherigen nativen
Sequenztests sichern die tatsächlichen Installationen auf verschiedenen Forts
und Replay.

### Rücknahme aus dem Fort vor dem ersten Zugriff

Die deklarative Familie `corp_root_to_hq` gehört vollständig zu
`corp.defend_servers`. Der gemeinsame Hintcompiler leitet `protect_remote`
und eine typisierte `remote_protection`-Wirkung mit Capability, Empfänger,
Aktivierungspreis und Quellenwartung aus der CardSpec ab. Die erzeugte
Runtime-Projektion und das gemeinsame Karten-Semantikprofil tragen diese
Wirkung bis zum Defense-Owner; Karten-IDs und Textauswertung steuern sie nicht.

`game/run/corp-root-to-hq.ts` besitzt Zielprüfung und aktuelle Rücknahme.
`visible-corp-root-to-hq-quote.ts` liefert eine Corp-private, an Aktion,
Capability, Quelle, Fort, Root-/ICE-Reihenfolge, Run, Choice und Version
gebundene Quote. Die Zugriffseinschätzung verwendet die bestehenden Steal-
und Trash-Kostenowner einschließlich wiederkehrender Credits, bezahlbarer
Zusatzfähigkeiten und kostenloser Trash-Alternativen. Sie beschreibt das
aktuelle Brett und Runnerbudget vor Zugriffseffekten. Unaufgelöste
Zugriffseffekte und verdeckte installierte Runner-Quellen bleiben ausdrücklich
unbekannt; daraus entsteht keine behauptete Ungefährdetheit oder HQ-Sicherheit.

`root-to-hq-preparation.ts` bewertet Installation, Rezzen und Reparatur als
aktuelle Vorbereitungsköpfe. Ein passendes aktuelles Ziel, die vollständigen
Vorbereitungskosten, der anschließende Rezpreis, die Aktivierung und geschützte
Score-/Central-Reserven bestimmen die Zulassung. Ein neuer leerer Fort und
fremde Forts erhalten dadurch keinen Schutzwert. Die Engine projiziert nur
das tatsächlich angebotene Vorbereitungsereignis über dessen Ausführungsowner;
der bestehende Installations-/Rez-Zahlungsowner bestimmt auch den bedingten
Restpreis. Zweckgebundene Credits dürfen dabei keine später notwendige freie
Aktivierungszahlung vortäuschen. Die Quote garantiert keinen späteren Run oder
Fortzutritt. Während eines Runs gilt die Vorbereitung nur im passenden Fort
vor dem ersten Zugriff; danach wird diese Reaktion nicht nachträglich bewertet.

Auch der Verzicht auf eine angebotene normale Reparatur gehört zu Defense.
Eine vollständige native Rettungsquote ohne aktuell finanzierten Erhaltungsbedarf
erhält dieselbe Fachbewertung und eine ausdrückliche Nichtbedarfszuordnung.
Unvollständige Quotes werden dadurch nicht zu einer sicheren Ablehnung.
Der native Gegenfall lässt Hinterausgang überlastet, wenn sein Fort keinen
Rettungsempfänger mehr enthält; die bestehende positive Reparatur bleibt erhalten.

`root-to-hq.ts` bewertet die aktuelle optionale Rettung. Eine gefährdete Agenda
oder gewöhnliche Node kann gerettet werden; sichere, unbekannte oder als
Zugriffsfalle wirksame Ziele erhalten keinen pauschalen Rettungsbonus. Die
begrenzte Erhaltungswertung berücksichtigt Creditpreis, verlorene Entwicklung,
installierte Counter, Rez-Investition und die vorübergehend abgeschaltete
Quelle. Eine spielentscheidende Agenda hat Vorrang. Die aktuelle Auswahl samt
tatsächlich bezahltem Preis bleibt an den Defense-Step gebunden; der Resolver
übernimmt sie unverändert. Die Zugprojektion verwendet bei Verzicht null und
bei Rücknahme den Aktivierungspreis und endet an der Engine-Fortsetzung.
Zahlung, Wartungseintritt und `uninstallCorpInstalledCardToHq` bleiben die
Ausführungsowner; mehrere physische Quellen entscheiden getrennt.

Die nativen Regressionen unter `tests/maintenance-window/back-exit/` verfolgen
Vorbereitung und Rettung über Plan, Step, Route, Engine-Ausführung und Replay.
Sie prüfen zusätzlich sichere Nodes, unbezahlbaren Gesamtausbau, zweckgebundene
Credits, Zugriffsfalle, wiederkehrende Credits, kostenlose Trash-Alternativen,
Verzicht trotz bezahlbarer Preisvariante sowie Quellen-, Preis-, Fort-,
Capability- und Versionsdrift. Der Hinttest
`card-spec-ai-hint-root-to-hq.test.ts` bindet die Parameter 0/1/30 an Compiler,
Generat und Semantikprofil.

### Reihenfolge der Marker am Run-Beginn

Bei mehreren unterscheidbaren Korp-Markern besitzt [Defense](../../../packages/ai/src/corp/defense/marker-order.ts)
die Entscheidung über das nächste Paket. Die Engine bietet pro noch
vorhandener Art eine Option mit öffentlicher Definition, Schaden pro
Marker und Restzahl an. Vor der ersten möglichen Erstschadenreaktion
bevorzugt Defense ein Paket, das die sichtbare Handgröße übersteigt,
dann Hirnschaden und danach den höheren Betrag. Diese Priorität gilt
bei jeder neuen Wahl. Schutz, Ersatz oder Folgeziehungen können das
Ergebnis ändern. Die Bewertung behauptet keinen sicheren Sieg.

Die Route bindet das Angebot, den Run, das Fort, die Version und die
gewählte Option. Der Executor reicht diese Auswahl unverändert ein.
[Native Gegenproben](../../../packages/ai/src/corp/defense/marker-order.native.test.ts)
ändern bei gleichen Optionen die öffentliche Handgröße. Die bestehende
Zuständigkeit für den laufenden Run und der Planvertrag gelten weiter.

### Aardvark im bezahlten Worm-Fenster

Der aktuelle Root-Rez-Preis stammt aus der Engine, nicht aus den bereits
bezahlten Runner-Kosten. Die nur für die Korp sichtbare Quote bindet die
native Choice an Aktion, StateVersion, Fort, Run, Root, Worm und Encounter-ICE.
Sie vergleicht die beiden nativen Fortsetzungen nur bis zum nächsten
Informations-, Zufalls- oder Antwortfenster. Eine unveränderte End-the-Run-
Subroutine, die ohne Rez unmittelbar gebrochen wird oder gebrochen werden
kann, liefert einen belegten Anlass zum Eingreifen. Ein aktuell verfügbarer
anderer Break oder unaufgelöster Nutzen ist kein garantierter Runstopp.
Defense wählt anhand des belegten Vorteils, der Zugriffsgefahr und des
bezahlbaren Preises; der Choice-Resolver überträgt nur die gebundene Auswahl.
Der Gegenfall mit einem zweiten sofort einsetzbaren Breaker hält das
bezahlte Worm-Angebot und die Rez-Option legal, lehnt die Reaktion aber ab.
Normale nummerierte Angebote und die Runner-Sicht enthalten keine private
Reaktionsquote.

### Vertikale Implementierung

Bei gleich dringlichen generischen Installationsrouten ordnet Defense den
gequoteten Schutzfortschritt strikt: erfüllter Schutz vor Teilfortschritt vor
reiner Kapazitätsfreigabe ohne Schutzgewinn. Der Vergleich liefert in beiden
Richtungen dieselbe Rangfolge. Danach gelten Zugriffsrisiko, tatsächlicher
Runnerpreis und eigene Kosten. Eine schwächere Kapazitätsroute bleibt bei
fehlender besserer Route zulässig. Der Zugplaner behält die planinterne Wahl
des bestehenden Defense-Owners. Paarung 572 G38 D84 sichert die native
Quandary-Alternative gegen eine von Worm kostenlos gebrochene Wall
einschließlich Angebotsreihenfolge, LegalAction-Bindung und Replay ab.

[`defenseModule`](../../../packages/ai/src/corp/defense/defense-plan-module.ts)
ist der Einstieg in `corp/defense/`. Der Owner bündelt globale Central-Allokation,
Schutzrouten, Planphasen, Assessment, Dispositionen und exakte Validierung.
`defense-discovery.ts` bildet residente Defense-Fakten, Schutzunterstützung für
Score und die aktuellen Defense-Needs in derselben Reihenfolge wie die bisherige
Runtime. `defense-memory.ts` bindet Draw-Versuche und HQ-Halteentscheidungen.
`defense-run-response.ts` besitzt aktuelle Rez- und Encounterbewertungen;
Choice-Signale, Fortsetzungen und Payload-Bindungen liegen ebenfalls hier.
`defense-current-route-quotes.ts` bindet die Installations- und Rez-Routen an
die aktuelle LegalAction, den relevanten Server, den ICE-Typ, den Punktestand
und die exakte Quotenvariante. `defense-plan-module.ts` vergleicht die
fachlichen Routen und trifft die Allokationsentscheidung.
Die Defense-Zuglinie übernimmt nur das aktuelle Installationsangebot mit
dem ausgewählten Fort der Route. Einnahmen für vollständiges oder
teilweises Funding benötigen dieselbe garantierte aktuelle Liquiditätsquote.
`defense-validation.ts` verlangt je Rez-Routenart ihren zugehörigen
Nachweis und für die Programm-Trash-Phase eine konkrete Choice-Bindung.
Die Gleichheit ausgewählter Rez-Kosten umfasst die konkrete Variante
für Stärke, Subroutinen oder Subtypen.

Die aktuelle Installationsroute bindet neben Credits auch obligatorische
Rez-Punktkosten an die vollständige Engine-Quote, die ausgewählten ICE und
den bekannten eigenen Punktestand. Ein positiver Punktpreis ist zulässig,
wenn die ganze gewählte Route ihn bezahlt und der projizierte Restpunktestand
exakt stimmt. Fehlende, veraltete oder widersprüchliche Quotes und
unfinanzierte Punktkosten sperren die Route. Ein leerer ausgewählter Rezsatz
bei bloßer Vorbereitung wird nicht als bereits bezahlter Rez ausgegeben.
Paarung 525 G2 D268 belegt den zuvor verworfenen finanzierten Glacier-RD-Pfad
mit zwei Punkten; die reale spätere Rez verbraucht genau einen Punkt.

Bei Single-Source-Rez-Branches bezahlt die Engine obligatorische
Agenda-Punkt-Kosten auf einer unabhängigen Branch-Kopie mit dem gemeinsamen
Zahlungsowner und projiziert alle Run-Fakten danach neu. Die Punkte müssen
bereits im aktuellen Zustand vorhanden sein; eine künftige Credit-Finanzierung
erzeugt keine Punkte. Mehrere ungerezzte Punktkosten-ICE gelten weiterhin nicht
als unabhängige Joint-Rez-Komposition. Der AI-Reader bindet die Kostenart und
jeden Punkt im Receipt exakt an den aktuellen Installationsvertrag. Native
Kontrollen prüfen die echte Owner-Auswahl, Zahlung und Journal-Fortsetzung.

Eine nach der Wertung offene Runner-Antwort darf den gebundenen
Score-Folgeeffekt um genau eine öffentliche Aktion versetzen. Für
Subtyp-Aufdeckangebote müssen das Wertungsereignis mit Agenda und Fort,
die unmittelbar folgende Runner-Antwort an demselben Fort mit
`scored_subtype_reveal` und die aktuelle Corp-eigene Engine-Choice mit
genau dieser Agenda und vollständiger Optionsmenge übereinstimmen.
Versionsabstand allein, ein fremdes Angebot oder eine andere Agenda
reicht nicht; verdeckte ICE werden im Runner-Ereignis nicht identifiziert.

Für den an einen Agenda-Score gebundenen kostenlosen ICE-Rez bestimmt
`scored-agenda-free-rez-defense-target.ts` nach einem nichtterminalen
Score-Ausblick das installierte Ziel vor dem Score. Einen exakt ausgewählten,
spielentscheidenden Score führt der Score-Executor ohne Gratis-Rez-Zielbindung
aus. Die Engine beendet das Spiel mit der Wertung. Ist die maximale
Agenda-Exposition eines Zentrums exakt null, ist auch sein erwarteter
Agenda-Verlust null, unabhängig von einem nicht quotierten Zugriffspfad.
Bei positiver oder unbekannter Exposition bleibt der Zugriffsnachweis Pflicht.
Bei mehreren Zielservern steht ihre aktuelle erwartete
Agendapunkt-Exposition vor der ersparten normalen Rez-Zahlung. HQ/R&D
nutzen für jeden tatsächlich angebotenen Zielserver die bestehende
Verlustberechnung der zentralen Verteidigung. Ein unbekannter Runpfad
auf einem anderen Server ohne aktivierbares ICE schließt die Zielfindung
nicht aus. Für jeden Zielserver bleibt die vollständige Projektion Pflicht.
Bei genau einer rezzten Schicht und genau einer öffentlich sichtbaren,
noch nicht ausgewürfelten Runstart-Stärke prüft dieser Vergleich jeden
Engine-gequoteten Startwert gegen den vollständigen sichtbaren Pfad. Nur
identische, vollständig bekannte Zugriffschancen ergeben einen exakten Wert.
Es wird weder ein tatsächlicher Wurf angenommen noch ein Restbudget aus
einem der Zweige übernommen. Abweichende oder unvollständige Zweige bleiben
unbekannt; die exakte Zielbindung und das Fail-closed-Verhalten bleiben bestehen.
Beim Gratis-Rez erhält die Schutzbewertung für zentrale und andere
Zielserver die öffentliche Zahl der Karten im Runner-Stapel. Bei null
Karten kann auch ein sichtbarer Self-Modifying Code im Run kein Programm
aus dem Stapel holen. Alle übrigen Zugriffswege werden weiter geprüft.
Bei unbekanntem oder positivem Bestand bleibt ein unquotierter
Installationsweg offen.

Eine eng begrenzte Gratis-Rez-Ausnahme beweist ausschließlich die unveränderte
Rangfolge, nicht die unbekannte Zugriffswahrscheinlichkeit: Bei genau einem
Zentrum mit aktuell gebundener positiver Agendaexposition und ausdrücklich
unquotierter öffentlicher Stack-Installation im Run darf sein fester,
kostenunveränderter Rez-Kandidat gewählt werden, wenn jeder andere vollständig
erfasste Zielserver exakt null erwarteten Agenda-Verlust hat und alle anderen
Zielserver strikt weniger echte Credits ersparen. Auch bei einem unbekannten
wahren Verlust von null gewinnt so derselbe Kandidat im zweiten Vergleich.
Keine Wahrscheinlichkeit oder Sicherheit wird angenommen; fehlende Quote,
Bestands- oder Zielbindung, unbekannte weitere oder positive Rivalen, gleiche
oder höhere Rival-Ersparnis, Rez-Sperren und Zusatzkosten bleiben fail-closed.
Daneben entscheidet ausschließlich der Gratis-Rez-Eigentümer in zwei
eng begrenzten, separat bezeichneten Nutzenvergleichen bei weiterhin
unbekanntem zentralem Zugriff: Eine zusätzliche äußerste, native
Breaker-Sperrschicht vor einem bereits rezzten ETR kann gegenüber nominalen
Rival-Ersparnissen an Servern mit exakt null Verlust vorgezogen werden.
Sind dagegen die zentralen Schichten regulär für null Credits und ohne
Zusatzkosten rezzbar, geben sie bei Rez belegte Einnahmen und stoppt der
sichtbare direkte Pfad bereits bedingt ohne den unquotierten Installationsweg,
kann der eindeutige feste positive Rival-Ersparnis-Kandidat gewählt werden.
Dafür muss eine gebundene kostenlose Zugende-Transition bei null Klicks
und ausreichender Liquidität für alle quotierten ICE vorliegen; keine
noch offene Root-Rez-Ausgabe darf diese Annahme unterlaufen. In beiden
Fällen bleiben unbekannte weitere oder positive Rival-Exposition,
unvollständige Bindung, Sperren und nicht belegte Kosten strukturiert offen.
Die bedingte Bewertung ersetzt nie die unbekannte tatsächliche
Zugriffswahrscheinlichkeit; zusätzliche Agendapunktkosten bleiben eigene
Kosten und werden nicht als Gratis-Credits verrechnet.
Andere Nutzer der strikten Defense-Bedarfsbewertung bleiben unverändert.
Eigene übrige
Agenden und der öffentliche Runnerpfad liefern den Remote-/Archivesbedarf.
Die gerade gescorete Agenda zählt nicht mehr als zu schützende Rootkarte.
Ein vollständig abgeglichenes leeres HQ oder R&D hat null erreichbare Karten
und null erwarteten Kartenverlust. Frühere Zugriffe erzeugen für diesen
aktuellen Bestand keine Agendaexposition.
Fehlende erforderliche Expositions- oder Pfadfakten scheitern strukturiert.
Bei einer durch den Runner gewählten Zerstörung von Programm oder Hardware
und bei einem einmaligen Rücksprung zum äußersten ICE verwendet Defense
für die unmittelbare Zugriffschance eine Obergrenze. Das Modell belässt
dem Runner sein Rig und berechnet keine zweite Passagegebühr. Das
eigenständige Runende von Tribunal und Möbius bleibt brechbar und wird
weiterhin berücksichtigt. Für den Rücksprung muss die aktuelle
Begegnungsbedingung der Engine vorliegen.
Eine bekannte Umlenkungsroutine bleibt innerhalb der konservativen
Direktzugriffsgrenze bewertbar. Sie begründet dabei keinen zugesicherten
Runstopp und keine optimale Folgefortwahl. Das verhindert einen technischen
Abbruch der kostenlosen Rez-Zielwahl allein wegen dieser bekannten Wirkung;
der native Nachweis reicht vom Score bis zur gebundenen Rez-Choice und Replay.
Bei Zielen auf demselben Server bleibt der normale Rezpreis das Auswahlkriterium.
Diese Zielbindung ist keine Zusage eines optimalen zukünftigen Runstopps:
weitere Runner-Vorbereitung und der Grenznutzen verschiedener ICE desselben
Forts werden dadurch nicht als bewiesen ausgegeben. Score behält seine
ausgewählte Action, Planinstanz und seinen Executor; die folgende Choice
löst ausschließlich die exakt gebundene Source-, Ziel-, Varianten- und
StateVersion-Option auf. Paarung 521 G9 D343/D344 belegt R&D-Triggerman
statt der teureren HQ-Wall; G14 D137/D138 kontrolliert die einzige verfügbare
Remote-Wall und die bestehenden Tests variable Rezoptionen.

Score, Remote und Ambush liefern weiterhin ihre typisierten Projekte und Bedarfe.
Die Live-Runtime komponiert diese Schritte; sie importiert den Owner, der keine
Runtime-Dispatcher oder Planregistries zurückimportiert. Geteilte Defense- und
Funding-Vertragstypen bleiben unter `plans/`, reine Engine-Quote-/Pfadprojektionen
bleiben wiederverwendbare Dienste. Die 25 registrierten Module folgen dem
gemeinsamen Prioritätsvertrag.

Im selben P3-Band erhält die Verbesserung einer wiederholt erfolgreich
angegriffenen Zentrale Vorrang vor einem weiteren Schutzschritt am leeren
Scoring-Remote. Die Engine-gebundene Installation muss die reale
Zugriffsroute verbessern, sichtbare Agendaexposition adressieren und ihre
Rez-Zahlung samt bestehenden Reserven decken. Das delegierte
Scoring-Projekt bleibt bei bereits hinreichendem Schutz oder aktiver Agenda
eigenständig. D30 und D33 aus `match_d09dda4456c9eefc` binden den Wechsel
zu HQ. Eine einzelne frühere HQ-Sichtung und unmittelbar wirksamer
Remote-Schutz prüfen die Grenzen der Priorisierung.

Bei mehreren öffentlich belegten Eingängen zum selben spielentscheidenden
Zentralzugriff vergleicht Defense die vollständige Menge der bekannten
Zugangswege. Die höchste Zugriffschance entscheidet zuerst. Bei gleicher
Chance zählt das auf dem Zugriffsweg verbleibende Runner-Guthaben. Bleibt
der schwächste Eingang gleich, entscheidet der nächstschwächste. Ein
Alternativausbau benötigt die aktuelle LegalAction und den finanzierten
Schutzgewinn am eigenen Eingang. Die gequoteten Reserven für alle anderen
Eingänge werden gemeinsam in Credits und Agendapunkten erhalten. Auch
verbindliche Score-Reserven und die Restmittel der Vergleichsroute fließen in
die Zulassung ein. Fehlende Pfadbelege lassen die gemeinsame Bewertung offen.

P742 G11/D277 prüft die über Archives umgeleitete HQ-Route mit und ohne
sichtbare Umleitung am produktiven Plan. Der
[Vergleich mit drei Eingängen](../../../packages/ai/src/corp/defense/terminal-entry-protection.test.ts)
prüft mit gebundenen Modellwerten die Rangfolge und das geteilte Budget.

Vor einer ausgewählten ICE-Installation kann Defense eine kostenlose Root-Rez
als exakt gebundene Kostenvorbereitung ausführen. Die Engine veröffentlicht
dafür `CorpRootRezIceInstallCostQuote` nur für reine, öffentliche
Installationskostenmodifikatoren ohne weitere Lifecycle-Funktion. Die Quote
vergleicht aktuelle und nach Rez geltende Kosten jeder HQ-ICE-Karte an den
regelkonformen bestehenden Installationszielen. Ihr Vertrag v2 trennt den
Root-Fort der Quelle (`sourceServerId`) vom tatsächlichen Installationsfort
jedes Kosteneintrags (`targetServerId`). Die Engine-Kostenauswertung entscheidet,
ob ein Modifikator nur im eigenen Fort oder global wirkt. Die Quote bleibt
Corp-privat und bindet Quelle, Rez-Action und StateVersion.
Die Positivliste in `input-dto/action-fields.ts` übernimmt
`rootRezIceInstallCostQuoteJson` in beide actor-sicheren LegalAction-Listen.
Der Nachweis umfasst die Engine-Aktion durch diesen DTO-Pfad und die
anschließende Planwahl; ein direkt ergänzter Testinput allein genügt nicht.
`corp-ice-install-cost-support.ts` ergänzt nur den bereits ausgewählten
Installationspfad. Serverallokation, Plan, Schritt und Prioritätsklasse bleiben
führend; ein Rabatt für eine andere Installation begründet keinen Wechsel.
Nach der Rez werden Installation und Kosten regulär neu ermittelt. Fehlende,
veraltete oder widersprüchliche Quotes erlauben keine Kostenvorbereitung.

Aktuelle Passgebühren gehören als Rez-Response diesem Owner. Die Engine
bindet den Root-Rez an Action, StateVersion, Run und Server und liefert die
verbleibenden ICE-Passagen sowie tatsächlich verfügbare Runner-Run-Credits.
Defense darf damit einen bezahlbaren Durchlauf, einen erzwungenen Abbruch
oder einen wirtschaftlich sinnvollen Gebührentausch bewerten. Die spätere
Access-Rez-Heuristik gilt nicht für vor dem ICE-Pass fällige Gebühren.

Bei einer Agenda-Stehlkosten-Rootkarte bindet die letzte relevante Rez-Phase
an den tatsächlichen öffentlichen Zugriffsserver: aufgelöste Breach, sonst
`accessServerOverride`, sonst physischer Eintritt. Ein Shredder-Run über
Archives darf deshalb eine aktuell legale HQ-Stehlsteuer nicht als fremden
Run verwerfen. Der bestehende Defense-Owner prüft weiterhin zugängliche
Agenden, das konkrete Fenster und Reserven. Reine Encounter-, Pass- oder
sonstige Fortwirkungen bleiben an ihren physischen Runserver gebunden.
Paarung 662/D257 belegt den alten Fehlpfad und die gebundene HQ-Rez; dies
erzeugt weder neue LegalActions noch einen zweiten Timing-Owner.

Beim aktuellen HQ-Approach prüft Defense die Konkurrenz zweier fester,
einander ausschließender Rez-Kosten. Die Stehlsteuer darf früher greifen,
wenn sie trotz eines möglichen Root-Trashs weiterwirkt, den bei sichtbarer
optimaler Breakerwahl verbleibenden Creditbetrag überschreitet und die
angebotene ICE-Rez einen terminalen Steal weiterhin zulässt. Dazu gehören
eine aktuelle HQ-Zugriffsquote, bekannte eigene Agenda-Effekte und die an
StateVersion und ICE gebundenen Rez- und Encounter-Quotes. Die Stehlsteuer
ist nur durch die exakte bekannte ungerezzte Korp-Quelle in der HQ-Root und
deren aktuelle, auf diese Instanz und HQ gebundene Root-Rez-Aktion
zertifiziert. Eine gleichzeitig angebotene R&D- oder Remote-Quelle kann den
HQ-Steal nicht verhindern, auch bei identischem Kartenprofil. Bezahlbare
Kombinationen bewahren die letzte relevante Rez-Phase. Paarung 930 G25
D273 belegt den Tausch von Wall of Static gegen Red Herrings im laufenden Run.

Bei einer verzögerten Agendawertung markiert die Engine die aktuelle
Root-Rez-Aktion nur im letzten bezahlten Fenster vor dem tatsächlichen
Remote-Zugriff. Ihre Zugriffsreihenfolge muss eine Agenda hinter der
noch ungerezzten Quelle enthalten, deren Zugriff keine bereits rezzte Quelle
verschiebt. Die Markierung bleibt im Corp-internen Angebot. Der CardSpec-Hint
benennt den auf den Zugang bezogenen Effekt. Der Defense-Owner bindet dieses
Faktum an Quelle, Aktion, StateVersion und Timingpunkt und prüft die bestehende
Wertungsreserve. Im Originalzustand der Paarung 894 G12 D241 verzögert die
kostenlose Rez im letzten Fenster den Diebstahl von Tycho Extension. Der bereits
ausgelöste Effekt bleibt auch nach dem Trashing der Quelle für den Run erhalten.

Eine kostenlose reine Root-Rez kann im aktuellen Approach eine zuvor
unbezahlbare ICE-Rez finanzieren. Die Engine bindet
`CorpRootRezDiscountedIceQuote` an Root-Action, Quelle, ICE, Fort, Run und
StateVersion und verwendet die normale Discount-Kostenquote auf einem
unveränderten Zustandsklon. Der bestehende Defense-Owner lässt diese
Vorbereitung für einen aktuell Engine-gequoteten harten Stop ohne sichtbare
Breakerantwort zu. Er erfindet weder eine spätere LegalAction noch einen
permanenten Rezz: Die befristete ICE-Rez wird nach der tatsächlichen
Root-Zustandsänderung einschließlich Reserven neu bewertet. Andere Forts,
verbrauchte Quellen, Zusatzkosten, variable ICE und unprojizierte
Root-Lifecycle-Effekte begründen diese Vorbereitung nicht.

Für feste und variable Trace-ICE validiert Defense die vollständige aktuelle
Rez-Aktion; bei X zusätzlich Cap, Zusatzkosten, Stärke und Trace-Wert. Eine eigene
`trace_access_block`-Route verwendet ausschließlich die Engine-Quote für
einen bei Corp-Gebot 0 garantierten Run-Abbruch und die sichtbare Breaker-
Antwort. Sie bezeichnet den Trace nicht als bedingungslose ETR-Subroutine.
Die bestehende Score-Reserve bleibt bindend; unter gleich wirksamen Routen
entscheidet der geringere Rez-Aufwand. Die aktuelle Quote zertifiziert nur
`modern_open` mit vollständig bekanntem installiertem Runner-Support, einer
einzelnen Trace-Subroutine mit Run-Ende und Runsperre (auch mit Programmtrash)
oder Run-Ende mit Hardwaretrash und Schaden sowie ohne unbekannte
Encounter-, Post-Bid- oder Cancel-Pfade. Andere Fälle erhalten keine Garantie.
Feste Rez-Quotes tragen keinen erfundenen X-Wert. Die Engine berechnet den
Trace mit dem effektiv projizierten Kartentext und der gesamten öffentlich
belegten Runner-Antwortkapazität. Die Corp-seitige Quote bleibt aus der
Runner-View ausgeschlossen; Gleichstand ist keine Corp-Erfolgsgarantie.
Für einen tatsächlich begonnenen Trace mit fester Wirkung kann die Engine
auch das wirkungsgleiche Mindestgebot 0 zertifizieren. Die Choice-Auflösung
verwendet dann die vorhandene, exakt gebundene Nulloption; sie bewertet keine
neue Strategie und gibt keine zusätzlichen Credits ohne Wirkung aus.

Die freiwillige Überlastung einer Unterstützung bei Tracebeginn gehört zu
`corp.defend_servers`, Phase `resolve_trace_boost`, auch außerhalb eines Runs.
Die aktuelle Enginequote bindet Quelle, Betrag, Trace, Action, Choice und
StateVersion. Defense bezahlt für eine bekannte materielle Wirkung, wenn der
Bonus den aktuellen öffentlichen Gegenwert sicher überwindet und die
Basisstärke vorher nicht genügte. Bei bereits ausreichender Stärke,
automatischem Erfolg oder nicht zertifizierter Gegenstärke bleibt die Quelle
aktiv; ein unbekannter Wert wird nicht als null behandelt. Der Payloadresolver
übernimmt ausschließlich die Option des gewählten Defense-Steps. Mehrere
Quellen werden nacheinander neu bewertet. Die aktuelle Enginequote enthält
zusätzlich die erfasste Restfolge: Basis nach allen noch verfügbaren Quellen
und nach derselben Folge ohne die aktuelle Quelle. Beide Zweige zahlen auf
isolierten Zuständen durch denselben `payTraceStartBoost`-Owner wie die reale
Choice. Defense darf eine einzeln unzureichende Verstärkung nutzen, wenn erst
die gemeinsame Folge den bekannten Gegenwert überwindet und die aktuelle
Quelle dafür nötig ist. Entbehrliche Quellen, nicht gewinnbare Folgen und
bereits gewonnene Traces rechtfertigen keine zusätzliche Überlastung. Nach
jeder echten Choice wird der neue Frame erneut geprüft; zukünftige Actions
oder noch nicht erfasste Quellen werden nicht gebunden. Eine aus den
Zustandskosten entstehende Belohnungsreaktion endet die Projektion mit
`source_cost_response_required`, ohne behauptete Folgemengen. Gemeinsamer
positiver Validator und DTO erhalten diese Unterscheidung; nummerierte
Angebote enthalten weder diese private Folge noch andere Traceplanungsquotes.
Der bezahlte Bonus fließt anschließend
in die normalen Corp- und Runner-Gebotsbewertungen aller drei Profile ein,
ohne das Gebotslimit zu erhöhen. Native Entscheidungen bis zum Trace-Ergebnis
und Replay: `packages/ai/src/runtime/direction-finding-hub.native.test.ts`.
Die Gegenfälle sichern einen nur gemeinsam möglichen Sieg ohne Corp-Guthaben,
eine entbehrliche dritte Quelle, unzureichende Gesamtstärke, bereits
ausreichende Basis, defekte Quellen-/Versions-/Mengenbindungen und den
tatsächlichen Abschluss der Gebote. Die Engine-Parität und die
Reaktionsgrenze führt
`packages/engine/src/index-tests/mechanics/trace-boost-sequence-quote.test.ts`.

Beim Mindestgebot eines bereits begonnenen Traces stammen Basisstärke und
Gleichstandsregel aus dem aktiven Engine-Profil. `modern_open` rechnet die
öffentlich gebundene gedruckte Trace-Stärke bereits ein; Blind-Profile haben
keine gedruckte Basisstärke. Fehlende offene Basisdaten ergeben
`unknown_trace_context` und keine erfundene Erfolgsgarantie. Gebotsgrenze,
Folgekostenreserve und die aktuelle Choice-/Executor-Bindung bleiben erhalten.
Der native Zustand Paarung 474 G40 D250 belegt Trace 3 gegen höchstens
Runner-Stärke 4: Corp-Gebot 2 garantiert den nativen Run-Abbruch. Gebot 0
garantiert ihn nicht. Ein besserer vollständiger Matchausgang ist damit
nicht nachgewiesen.

Für den offenen Trace einer laufenden ICE-Begegnung kann die Engine der Corp das kleinste
angebotene Gebot für einen garantierten Run-Abbruch mit anschließender
Runsperre quotieren. Die Engine bindet Run, StateVersion, LegalAction und
Choice-Option an das sichtbare maximale Runner-Link-Budget einschließlich
Run-Bonus. Verdeckte oder unvollständig quotierte Runner-Antworten, darunter
Post-Bid-Link und Cancel, schließen die Garantie aus. Die Runner-View
erhält die Corp-Quote nicht. Der Bid-Owner verwendet sie bei einem aktuellen
HQ-Zugriff mit einer für den Sieg ausreichenden Agenda im eigenen HQ, wenn
die letzte ICE-Schicht und das verbleibende Runner-Klickbudget den
unmittelbaren Schutz belegen. Eine weitere ICE- oder Root-Verteidigung und
eine eigenständige weitere Runfolge bleiben an ihren bisherigen Schutzpfaden.

Rez ist grundsätzlich eine einmalige Investition in wiederkehrenden Druck.
Die erzwungene Rez-/Trash-Choice gehört ebenfalls zu `corp.defend_servers`.
Der Owner bindet die aktuelle Engine-Option an ICE, Action und StateVersion.
Ein bereits zertifizierter Stop ohne dieses ICE darf eine veröffentlichte
Score-Fortsetzungsreserve vor einer redundanten bezahlten Rez schützen.
Unbekannte Protektion zertifiziert keine Redundanz. Der Resolver übernimmt
nur die Option des aktuellen Defense-Executors; fehlende Bindungen scheitern
geschlossen. Paarung 475, Kontrolllauf 11, G37 D224 belegt den Reserveverlust
durch Puzzle trotz bereits gerezzter Imperial Guard vor dem terminalen Lab-Score.

Endliche gehostete ICE-Rezcredits bleiben Zweckmittel. Die aktuelle
`corpIceRezPaymentQuote` bindet Normalpreis, Ziel, Fort, StateVersion sowie jede
aktive Quelle mit ihrem tatsächlichen Restbestand. Defense ordnet diesem
konkreten Rez höchstens dessen Creditpreis zu. Die Engine bindet automatische
Pflichtbeiträge über `automaticAmount` vor sämtlichen freiwilligen Quellen;
bei gewerteten Quellen bestimmt sie Wertungsreihenfolge und Instanz-ID.
Defense übernimmt diese Beträge unverändert und wählt nur für den Rest
optionale Vorräte, darunter installierte angreifbare Quellen zuerst.
Der verbleibende Rest kommt aus dem normalen Creditpool. Es gibt weder eine Auszahlung noch
eine Erhöhung allgemeiner Liquidität. Agendapunkte, Installationen,
Entwicklungen, Operationspreise, Traces und Encounter-Aktivierungen behalten
ihre eigenen Kosten. Score- und Centralreserven werden gegen den tatsächlich
verbleibenden normalen Pool geprüft; dieselben Zweckcredits werden nicht
nochmals für eine weitere ICE reserviert.

Jede Quelle trägt ihre kanonische `availability` in der Engine-Zahlungsquote.
`corp/defense/ice-rez-payment-current.ts` bindet diese unabhängig von `onEmpty`
an den tatsächlichen Punktebereich beziehungsweise die gerezzte Root-Installation
und den Corp-Controller. Auch der Vorrang angreifbarer optionaler Root-Vorräte
folgt der `availability`. `onEmpty` beschreibt die Leerstandsfolge.
Eine fehlende oder ungültige Verfügbarkeit wird nicht aus der Leerstandsfolge
rekonstruiert. Die vier Kombinationen aus Root/Punktebereich und Behalten/Trash
werden in `tests/maintenance-window/rez-credit-source-variants.native.test.ts`
über Engine-Quote, Defense-Entscheidung, tatsächlichen Verbrauch und Replay
geprüft, einschließlich der Root-Quelle mit `retain` und ihres Vorrangs vor
einem optionalen Punktebereichsvorrat mit `trash_source`.

Die Engine hält den gewählten Rez vor Zahlung und Offenlegung nur bei
verbleibenden Kosten und freiwilligen Quellen für eine Quellen-/Mengen-Choice
an. Pflichtquellen sind keine Optionen und werden vor Abschluss nicht
verbraucht. Menschen dürfen für freiwillige Quellen auch null beziehungsweise
beliebige zulässige Teilbeträge wählen. Ohne freiwillige Restwahl erfolgt der
vollständig finanzierte Rez samt Pflichtverbrauch in derselben Aktion.
Die KI bindet die optionale Aufteilung im bestehenden
Defense-Plan; der Choice-Resolver übernimmt ausschließlich dessen aktuellen
Step, Route und Executor. Die erste Aktion zahlt noch keinen Rezpreis; bei
einer Operation bleiben ihr bereits bezahlter Klick und Spielpreis bestehen.
Erst die erneut validierte Fortsetzung bezahlt den normalen Rest, verbraucht
die gewählten Vorräte, führt gegebenenfalls deren Leertrashing aus und rezzt
die ICE. An dieser Engine-Grenze endet die Restzugprojektion. Eine unbekannte
spätere Runprojektion entfernt keine aktuellen Zahlungsfakten und begründet
keinen garantierten künftigen Schutz.

Der Rez einer endlichen Vorratsquelle benötigt einen konkret gebundenen
aktuellen Finanzierungszweck an einer bereits installierten ICE mit aktuellem
Preis und nachweisbarer Funktion. Die normalen Score-Reserven bleiben bindend.
Fehlt bei vollständig bekannten Fakten ein solcher Bedarf, ist nur dieser
gegenwärtige Vorbereitungskopf zurückgestellt; der spätere Vorrats- und
Schutzwert bleibt unbekannt. Fehlende Preis-/Funktionsfakten sind kein
Nachweis eines nutzlosen Empfängers.

Der Aufbau einer solchen Quelle aus HQ verwendet denselben bestehenden
Defense-Bedarf mit exakter ICE-, Preis- und StateVersion-Bindung. Die Engine
quotiert den aktuellen Installationspreis und den anschließenden normalen
Quellen-Rez getrennt; eine geschlossene Lifecycle-Familie verhindert dabei
unmodellierte Installationsfolgen. Ein nicht bezahlbarer Aufbau besitzt
ausdrücklich keinen verfügbaren Nachher-Pool (`null`). Nach jedem wirklichen
Schritt werden Bedarf, Quellenort und Preise aus dem neuen Zustand geprüft.
Die Vorbereitung zahlt keine ICE-Aktivierungen und verspricht keinen späteren
Denial; dafür gelten weiterhin der normale Pool und die bekannten
Funktionsgrenzen.

Ein positiver, exakt belegter Breakpreis darf auch unter dem Rezpreis liegen;
der erste Run muss den Rez nicht allein amortisieren. Nur temporäre
Rez-Aktionen behalten den bisherigen Vergleich für einen einzelnen Run.
Bei mehreren bereits zugelassenen Rez-Routen für dieselbe ICE im selben
Server vergleicht der Defense-Owner nach gleicher Schutzwirkung und gleicher
Zugriffswahrscheinlichkeit auch die bezahlte Wirkungsdauer. Eine ausdrücklich
nach dem Run derezzende Route wird für den aktuellen Run plus die öffentlich
verbleibenden Runneraktionen bewertet; ein dauerhafter Rez bleibt eine
einmalige Zahlung. Dieser begrenzte Investitionshorizont behauptet keine
zukünftigen Runs. Die erste Zahlungsfähigkeit und alle Score-Reserven bleiben
Zulassungsvoraussetzungen. Ein kostenloser temporärer Rez sowie ein bezahlter
temporärer Rez im letzten aktuellen Run behalten ihren Kostenvorteil.
Native Gegenfälle und echte wiederholte Engine-Runs aus Paarung 512 liegen in
`meta-512-pairing-causes.test.ts`.
Öffentlich belegter Schaden, Tags, Tax, Disruption oder eine bedingte
Stop-Wirkung können unabhängig von einer vollständigen Zugriffswahrscheinlichkeit
eine `qualitative_encounter_defense`-Route begründen. Die Engine-Quote muss
an das aktuell angegriffene ICE, den Server und die StateVersion gebunden
sein. Zukunftseffekte ohne verbleibendes Ziel und unbezahlbare Aktivierungen
begründen keinen aktuellen Nutzen.

Ein sofortiger, Engine-zertifizierter positiver Creditgewinn kann außerdem
eine `costless_immediate_credit_gain`-Route begründen, wenn die angebotene
Rez-Action weder Credits, Klicks noch Agendapunkte kostet. Die vollständige
Post-Rez-Quote bindet Quelle, Definition, aktuellen Approach-Server,
StateVersion und Ausgangsbank; ihre Endbank muss dem exakten Gewinn
entsprechen. Debt-Interception ist bereits enthalten. Fehlende, veraltete
oder widersprüchliche Werte und kostenpflichtige Aktionen liefern diese
Route nicht. Die Route bleibt beim alleinigen Rez-Owner
`corp.defend_servers`, beansprucht nur Fortschritt und behauptet keinen ETR.
Score-Reserven berücksichtigen den genau belegten Gewinn; die erneute
Prüfung residenter Routen bindet auch dessen Höhe. Paarung 526, G11 D63 und
G24 D20 belegen drei tatsächlich ausgezahlte Credits ohne Rez-Zahlung.
G15 D87 bleibt als Minotaur ohne äußeres aktives Gate ein Decline-Gegenfall.

Die Route wird erst nach `assessCorpExactIceRezAgainstScoreReserves`
zugelassen: veröffentlichte Score-Fortsetzungen, andere bedrohte Agenden und
notwendige weitere ICE im laufenden Run behalten ihre konkreten Reserven.
Für die aktuelle zentrale Agendaexposition bindet die Engine die bereits
verpflichtete Zahl der HQ- oder R&D-Karten an Run-ID, Zugriffsziel und
StateVersion. Der Defense-Owner verwendet diese Quote für den laufenden
Zugriff und die normalen Server-Quotes für spätere Runs. Ein bereits
ausgelöstes Mehrfachzugriffsereignis kann damit den laufenden Zugriff in den
terminalen Bereich heben. Bedingte, noch ausstehende Zusatzeffekte erhöhen
die gebundene Kartenzahl erst nach Anwendung durch die Engine. Bei einer
Umleitung gilt das tatsächliche Zugriffsziel. Paarung 920, G9 D9, prüft drei
R&D-Karten und maximal sieben erreichbare Agendapunkte gegen einen
bezahlbaren Deadeye-Rez und den konkurrierenden HQ-Schutz.
Auch vor einem terminalen Zugriff darf eine solche exakt kostenlose
Einkommensroute diese Reserven erhalten, obwohl ihre Quelle nicht zum zuvor
berechneten bezahlten Verteidigungspaket gehört. Die belegte Endbank muss
weiterhin sämtliche übrigen Rez-Kosten decken; bezahlte Aktivierungen oder
Agendakosten erhalten keine Ausnahme. Paarung 568 G40 D317 belegt Chihuahua
für null Credits mit zwei sofortigen Credits und weiterhin fünf Credits für
Dog Pile. Der native Gegenzweig endet nach dem Rez mit einem Runner-Abbruch;
ein vollständiger alternativer Matchsieg ist dadurch nicht nachgewiesen.
Für eine bereits ausgelöste, exakt gebundene bezahlte Umleitungs-Choice
bewertet ebenfalls `corp.defend_servers` den aktuellen Zugriff. Eine spätere
Score-Creditreserve darf einen vollständig bezahlbaren Ausweg vor aktuellem
Matchpoint-Zugriff nicht verhindern, wenn der Zielfort nach eigenen aktuellen
Agendafakten sicher keine Agenda enthält und keine weitere ICE-Fortsetzung
besitzt. Ohne diesen begrenzten Nachweis bleibt die Reserve bindend; die
Choice-Auflösung übernimmt nur das gewählte, stategebundene Ziel. Paarung 475,
Kontrolllauf 7, G39 D318 belegt zwei vorhandene Credits für zwei Credits
Umleitung von Theorem bei vier Runnerpunkten auf den agendafreien Remote.

Für fortweiten Zugriffsschutz bewertet `corp.defend_servers` Installation
und Rez. Der Hint `storedAccessLimit` führt Capability-ID, Obergrenze und
`upgradeAccess: "source_only"` durch Compiler und Semantikprofil. Die private
Engine-Quote bindet Quelle, Aktion, Fort, Run und StateVersion. Sie projiziert
Installation und Rez mit vollständigem Preis. Die Zahlen gelten bei gleichem
Brett vor dem Zugriff ohne neue Reaktionen.

`corp/defense/stored-access-limit.ts` berücksichtigt die Verringerung der
Zugriffszahl und die Zahl der geschützten Upgrades. Bei Upgrades mit eigenen
Zugriffseffekten zählt der ausbleibende Auslöser als Nachteil. Ein leerer
Schutz, eine unvollständige Quote oder eine verletzte Wertungs- oder
Rezreserve begründet keine Ausgabe. Die Engine setzt die Grenze automatisch
bis zum Runende durch. Native Vergleiche bei gleichem Rezpreis stehen in
`runtime/one-at-a-time.native.test.ts`. Die Regelwirkung führt der
[Access-Vertrag](../engine/access-runtime-architecture.md#zugriffsschutz-im-datenfort).

Eine Umleitung kann Defense schon im Corp-Zug vorbereiten. Der Plan bindet
die legale Root-Installation einer sofort gerezzten Quelle an einen leeren
Remote. Die zentrale Allokation muss einen erreichbaren Agendaverlust in HQ
oder R&D ausweisen. Der Plan prüft den Installationspreis einschließlich des
Pflicht-Rez, die Kosten einer ersten Umleitung und die bestehenden Wertungs-
und ICE-Reserven. Ein für eine Wertung reservierter Remote und eine bereits
aktive Umleitungsquelle begrenzen weitere Installationen. Das tatsächliche
Run-Ziel und die Entscheidung über die Zahlung bleiben bis zum Runbeginn offen.

Der gleichzeitige Tausch zweier gerezzter ICE bei Runbeginn gehört ebenfalls
diesem Defense-Owner. `actions/run-start-ice-move-facts.ts` liest die vollständige
aktuelle Paar-, Positions-, Quellen- und Kostenbindung aus dem Engineangebot.
`start-run-redirect-choice.ts` bewertet und bindet die Route vor der
Payloadauflösung; `defense-validation.ts` prüft den geschlossenen Vertrag.
Der vorhandene `start_run_ice_move`-Step behält Action, Choice, StateVersion,
Planinstanz und Executor. Die Payloadauflösung bewertet keine Ziele erneut.

Der gemeinsame Brettvergleich erkennt sowohl den Austausch einer überlasteten
Schicht als auch den tatsächlichen Unterschied zwischen aktiver Taxwirkung und
aktivem Runstopp. Die Nachherquotes stammen aus dem Engine-Übergang; allein
angeordnete sichtbare Karten werden nicht als neue Brechpreise verwendet.
Die regulären Szenarien in `packages/ai/src/runtime/cross-coupling.native.test.ts`
prüfen bezahlten Tausch, exakte Paarbindung, Ownership, Drift und Replay.
Gleichwertiger vorhandener Schutz und bedrohte Spender gehören zu den
Gegenfällen des gemeinsamen Bewegungsvertrags.

Für die Umleitung zu Beginn eines Runs bewertet Defense die von der Engine
angebotenen Quellen und ihre Kosten. Der offene Run, die gerezzte Quellkarte
und deren Server binden das Ziel. Defense vergleicht die gefährdeten
Karten mit denen am Ziel und lässt die Umleitung aus, wenn sie die
Wertungsreserve aufbrauchen würde oder HQ keine Agenda enthält. Bei der
Ausführung müssen Run, Fenster, Options-ID, Ziel und Preis weiter passen.
Umleitungsziele werden am tatsächlich betretenen äußersten bereits gerezzten
ICE bewertet; ungerezzt darüberliegende ICE sind keine Encounter-Protektion.
Ein exakt belegter unmittelbarer Stop darf die statische Agendaexposition des
Zielforts verdrängen. Eine bezahlte Umleitung wird ausgeschlossen, wenn eine
einzige bekannte kostenlose, aktuell nicht brechbare Zielsubroutine zwingend
zum Ausgangsfort zurückführt. Die Ressourcenprüfung verwendet Engine-Breaker-
Quotes und eine optimistische obere Creditgrenze; unbekannte Rig-Effekte,
bezahlte Rückumleitungen, mehrere Rückziele oder andere Encounter-Effekte
liefern keinen solchen Nachweis. Die Entscheidung bleibt bei
`corp.defend_servers`; der Choice-Resolver übernimmt nur ihre gebundene Option.
Paarung 475, Kontrolllauf 8, G6 D147 und G10 D359 belegen die wiederholte
kostenpflichtige Rückkehr ohne Abwehrgewinn. Ein Gesamtmatchsieg folgt aus der
lokalen Vermeidung dieser Zahlungen nicht.
Quotierte Encounter-Aktivierungskosten werden zusätzlich zum Rez reserviert;
eine bereits im Bluffbedarf enthaltene Aktivierung wird nicht doppelt gezählt.
Eine unbekannte Zugriffsprojektion ist weder eine erfundene Stop-Garantie noch
allein ein Grund, bekannt wirksames ICE ungerezzt zu lassen. Tags werden
nicht als garantierter Creditverlust ausgewiesen.

Die Schutzprojektion nutzt `encounterStrength` aus der Engine-Runquote für
öffentliche installierte ICE-Stärkemodifikatoren wie Clown. Die normale
`effectiveStrength` bleibt der aktuelle Wert außerhalb beziehungsweise
innerhalb der tatsächlichen Begegnung. Postinstall- und Quellen-Rez-Reader
erhalten `strength`, `effectiveStrength` und `encounterStrength` als
vorzeichenbehaftete sichere Ganzzahlen. Kosten, Indizes und
Finanzierungsbeträge bleiben nichtnegativ. Ohne passende Begegnungsquote bleibt
die exakte Schutzbewertung unbekannt. Der Rezvergleich übernimmt die exakt
gebundene Post-Rez-Quote; X-Stärke erhält je LegalAction eine eigene
`effectivePostRezActionRunQuotes`-Projektion. Andere nicht modellierte
Run-Effekte werden dadurch nicht pauschal als bekannt behandelt.

Regressionen decken die 25 im Clown-Playtest aufgefallenen ICE ab: Bolter
Swarm, Brain Drain, Deadeye, Brain Wash, Bug Zapper, Death Yo-Yo, Digiconda,
Dog Pile, Marionette, Mastermind, Roadblock, Scaffolding, Banpei, Bolter
Cluster, D'Arc Knight, Data Darts, Data Raven, Hunter, Ice Pick Willie,
Jack Attack, Neural Blade, Pocket Virtual Reality, Vacuum Link, Viral 15 und
Virizz. Sie prüfen aktuelle Defense-Routen gegen Krash und zwei Clowns,
keine pauschale Behauptung einer garantierten Run-Verhinderung. Die
Originalentscheidungen von `match_cefc05480ed5b497` bei State 96, 110 und 173
wählen mit dem korrigierten Owner Pocket Virtual Reality statt `decline_rez`.

**Klasse:** `development_project` mit internem Urgent-Response-Modus
**Rolle:** Background/Vordergrund/Urgent Response
**Status:** registrierter produktiver Owner; Fähigkeitsgrenzen siehe Einstieg.

`corp.defend_servers` ist genau ein globaler Verteidigungsplan im
Corp-Portfolio. HQ, R&D, Archives und Remotes erzeugen keine konkurrierenden
Root-Pläne. Sie liefern eine interne, nach jeder Aktion neu berechnete
Bedarfsliste. Der Plan entscheidet aus dieser Liste gemeinsam:

- welcher Server als Nächstes Schutz benötigt;
- welches verfügbare ICE für welchen Server den höchsten Grenznutzen hat;
- ob Installation, Finanzierung, Ziehen nach Schutz oder Rezzen der nächste
  Step ist;
- welche Schutzlücke bewusst vorerst offenbleibt;
- wie ICE, Credits und Klicks über mehrere Server verteilt werden.

Damit wird nicht zuerst ein Serverplan ausgewählt und danach das beste ICE
gesucht. Der fachliche Auswahlgegenstand ist das Paar aus
`Schutzressource × Zielserver` innerhalb desselben Plans. Nach jeder
Installation oder Zustandsänderung wird das gesamte Serverportfolio neu
bewertet.

Das frühere ICE-Platzierungsmodul ist im Zielzustand ausschließlich ein
Sensor-/Facts-Modul. Es ist keine Entscheidungsinstanz und besitzt keine
Installations-Ownership. Es darf nur fachliche Facts für konkrete Paare
`ICE × Server` liefern, etwa Regelzulässigkeit, Subtypen, Rig-Eignung,
serverspezifische Synergien und positionsabhängige Fit-Beiträge. Kosten sind
nur dann Facts, wenn sie als Engine-zertifizierte, an StateVersion,
Karteninstanz, Zielserver und konkrete LegalAction gebundene Quotes
vorliegen. Das Modul liefert keine `recommendation`, kein `veto`, kein
`hold`, keine eigene Platzierungs-`policy` und keinen numerischen
Entscheidungsbonus. Die globale Auswahl, das bewusste Zurückhalten und die
Opportunitätskostenentscheidung liegen ausschließlich bei
`corp.defend_servers`.

Tote oder nur aus einer bestimmten Position abgeleitete ICE-Werte sind
weiche Fit-Werte. Sie dürfen ein Paar weder allein empfehlen noch
ausschließen und keine Allokationsentscheidung vorwegnehmen. Harte
Ausschlüsse stammen ausschließlich aus Engine-Legalität oder vollständig
belegten Planverträgen. Fehlende Fachfacts bleiben sichtbar; sie werden nicht
durch pauschale Empfehlungen oder Vetos ersetzt.

Die Bewertung darf dabei nicht bei einem isoliert besten Sofortpaar stehen
bleiben. Der Plan betrachtet eine Zielallokation über den gesamten sichtbaren
ICE-Bestand: bereits installiertes ICE, ICE auf HQ, bezahlbare Rez-Kosten,
Installationskosten und die Option, ein ICE bewusst zurückzuhalten. Dadurch
wird auch die Opportunitätskostenfrage sichtbar: Ein universell gutes ICE
darf nicht auf einem wenig wichtigen Server verbraucht werden, wenn nur dieses
ICE eine kritische Lücke an einem anderen Server schließen kann. Aus der
besten erreichbaren Zielallokation wird anschließend genau der nächste
ausführbare Delta-Step materialisiert; danach erfolgt eine Neubewertung.
Auch der Plan selbst wird mit dem Wert dieser globalen Zielallokation
bewertet, nicht mit dem höchsten isolierten Serverbedarf. Sonst könnte die
korrekt berechnete Verteilung im Scheduler gegen einen schwächeren Draw- oder
Economy-Plan verlieren, obwohl ihr gemeinsamer Schutzgewinn höher ist.

Die Zielallokation vergleicht dabei nicht nur absolute Exposition, sondern
auch den Grenznutzen der nächsten Schicht. Solange keine Zentrale terminal
bedroht ist, erhält eine HQ- oder R&D-Zentrale mit positiver Agendaexposition
und noch keinem installierten ICE ihre erste wirksame Schicht, bevor die
andere agendaexponierte Zentrale eine weitere Schicht erhält. Terminale Gefahr
behält Vorrang; eine agenda-freie Zentrale erzeugt aus dieser Regel keinen
künstlichen Bedarf. Die Regel ist vollständig symmetrisch und begründet weder
eine feste HQ-Priorität noch ein dauerhaftes „Core Remote“.

Die zentrale Risikoeinstufung priorisiert vergleichbare Routen. Ein
finanzierter terminaler Stopp auf der anderen Zentrale bleibt gegenüber
einem Teilfortschritt am vorbewerteten Fort im Vergleich. Zugelassene
Archives- und Remote-Routen bleiben auch bei einem HQ-/R&D-Nahgleichstand
im Schutzvergleich. Eine Engine-Zufallsauswahl setzt zusätzlich vergleichbare
Zugriffsfolgen sowie gleiche quotierte Ressourcen der konkreten Köpfe voraus.

Die Materialisierung bindet dabei genau eine ICE-Instanz an genau einen
Zielserver. Alle anderen aktuell legalen ICE-Server-Kombinationen, die nicht
Teil eines eigenen weiterhin echten Defense-Steps sind, werden vom globalen
`corp.defend_servers`-Modul mit ihrem konkreten Allokationsgrund
dispositioniert. Weder „ICE-Installation“ als Actionfamilie noch eine
allgemeine Defense-Rolle deckt diese Geschwistervarianten ab.
Handentlastung allein rechtfertigt keine weitere Central-Schicht, wenn die
finanzierte aktuelle Route Zugriff bereits verhindert. Bei mindestens zwei
noch ungerezzten Alternativen darf reine Agenda-Handentlastung ohne aktuelle
Run-/Multiaccess-Evidence oder akute/terminale Gefahr keine weiteren
Staging-Kosten erzeugen. Produktiver Score-Support und belegter Central-Schutz
bleiben eigene Defense-Routen.
Die bestehende Vorrangregel für einen aktuell ausführbaren Score gilt ebenso
für zusätzliche ICE zur Kapazitätsfreigabe vor der Suche nach neuem
Scorematerial. Diese Vorbereitung darf einen bereits gebundenen Score
nicht erneut offen liegen lassen (SP-676). Echte Zugriffsschutzrouten
behalten ihren eigenen Bedarf.

Das Handmanagement darf ein Asset im selben Fort nicht allein wegen
des HQ-Überlaufs durch ein anderes Asset ersetzen. Das gilt auch
für unterschiedliche Karten. Sonst kann der Plan die beiden Quellen
abwechselnd überschreiben, ohne sie zu nutzen. Einen konkreten Nutzen
des Austauschs muss der dafür zuständige Plan belegen. Freie Plätze
und die eigenen Ersetzungsregeln für Agenden bleiben getrennt bewertbar.

Auch ein HQ-Overflow macht Handmanagement nicht zum ICE-Owner:
`corp.hand_and_agenda_management` darf ICE weder als Discard-Konversion
installieren noch die Serverwahl treffen. Es meldet nur den Overflow-Bedarf;
jede ICE-Installation bleibt eine Route von `corp.defend_servers`.

Auch ein bekannter Zielserverkonflikt eines Upgrades bleibt unter Handdruck
verbindlich. Agenda-Schwierigkeitsrabatte erhalten auf Zentralen bereits im
gemeinsamen Platzierungsvertrag `defer`; eine negative Bewertung allein
genügt nicht. Der bestehende Defense-Consumer dispositioniert diese exakte
Installation, bevor Handmanagement sie als Overflow-Konversion beanspruchen
kann. Vorbereitete oder aktive Score-Remotes bleiben nach ihren bisherigen
Wert- und Ressourcenverträgen bewertbar.

Örtliche Zusatzmarker nach der Grundaktion Entwickeln werden aus
`normalAdvanceReward` der kanonischen CardSpec erkannt. Der gemeinsame
Platzierungsvertrag verlangt einen bekannten eigenen Verbraucher am selben
Fort: entweder eine aktuell Engine-angebotene Entwicklung im Root oder eine
HQ-Agenda mit exakt an diesen Fort gebundener aktueller Installations- und
Schwierigkeitsquote. ICE allein und ungeeignete Rootkarten belegen keinen
Nutzen. Bei gewöhnlichen Agenden muss nach dem Marker der Grundaktion noch
Fortschritt fehlen; echte Überentwicklungsverbraucher bleiben gesondert
erkennbar. Fehlende erforderliche Quotes scheitern sichtbar.

Ohne Verbraucher und ohne unabhängig belegte andere Upgrade-Funktion erhält
die exakte Installation `defer`. Der bestehende Defense-Consumer
dispositioniert sie vor der Handentwicklung, damit HQ-Overflow sie nicht erneut
zulässt. Ein bekannter Fast-Advance-Verbraucher benötigt für diese örtliche
Voraussetzung kein ICE; Schutz, Finanzierung, konkrete Aufbau- und
Zahlungsentscheidungen bleiben bei ihren bisherigen Planownern. Die Prüfung
erzeugt weder eine Route noch zukünftige Bonusmarker. Weitere Upgrades mit
derselben Fähigkeit werden unabhängig von ID, Titel, Preis und Markermenge
erkannt; bereits modellierte unabhängige Wirkungen behalten ihren eigenen
Nutzen. Regressionen führen `corp-upgrade-placement-signal-contract.test.ts`
und `corp-local-advancement-upgrade.native.test.ts` unter `packages/ai/src/runtime/`.

Dasselbe Ownership-Prinzip schützt eine bereits für einen exakten
`corp.score_agenda`-Parent vorbereitete Remote: Ist die Agenda-Installation
nur wegen des letzten Klicks auf den nächsten Corpzug verschoben, darf
HQ-Overflow dort kein fremdes Asset oder Upgrade als Handkonversion
installieren. Die betroffene LegalAction wird durch
`corp.hand_and_agenda_management` ausdrücklich dispositioniert; andere
aktuelle Overflow-Konversionen bleiben wählbar. Handdruck darf einen
gebundenen Score-Server nicht stillschweigend umwidmen oder dessen Rootslot
belegen.

Ziehen nach ICE ist damit kein allgemeiner Handkarten-Fallback. Der Plan
unterscheidet mindestens drei Zustände: eine ausführbare produktive
ICE-Route, eine echte Effektlücke und eine reine Finanzierungslücke. Nur die
belegte Effektlücke darf den zielgerichteten Step `draw_for_ice`
materialisieren. Liegt bereits ein ICE oder eine Installation vor, die den
geforderten Schutzeffekt nach Rezzen erreichen würde, aber den exakten
Funding-/Reservevertrag verfehlt, ist das `funding_only`: Der Parent fordert
Economy-Support an; weiterer gezielter Draw ist unzulässig. Unbekannte oder
unvollständige Quotes werden nicht als Effektlücke umgedeutet.

Diese Unterscheidung gilt für den jeweils gebundenen Schutzeffekt und Server.
Der gemeinsame Abwehrvergleich prüft für den zentralen Suchbedarf
auch Kombinationen der installierten ICE mit dem verfügbaren Geld
einschließlich möglicher Basiseinnahmen nach Schuld und Pflichtzahlung.
Nur ein belegter vollständiger Stopp ohne Punktzahlung unterdrückt so die
Suche. Zweckgebundene Zahlungen dürfen nur ihr jeweiliges Ziel finanzieren.
Der Stopp erfüllt keinen unabhängigen Score-Schutzbedarf auf einem anderen
Server und sperrt dessen delegierte ICE-Suche nicht. Gleichlautende
Ziehaktionen werden über Parent, Need und Zielserver auseinandergehalten.

Auch ein zentraler `draw_for_ice` ohne Score-Parent veröffentlicht seine
eigene Defense-Zuglinie. Sie bindet die aktuelle Ziehaktion mit bekannten
Kosten und erhält ihre Priorität aus dem bestehenden Defense-Bedarf.
Ihr Wert beschreibt eine begrenzte Suchmöglichkeit (`option_preservation`),
keinen bereits gezogenen Blocker oder garantierten Schutzeffekt. Die Linie
endet an der privaten Beobachtungsgrenze; erst danach wird neu geplant.
Ein generischer Ziehbedarf erhält dabei keine erfundene Score-Bindung.

Bei einem Basiszug über das Handlimit prüft Defense für das bedrohte
Zentralfort auch die verbleibende Kaufkraft. Sind nur Basisgeld, Ziehen,
Einbau und Zugende angeboten, reserviert der Plan nach dem Ziehen noch
einen Klick für die normale ICE-Installation. Die übrigen Klicks liefern
höchstens das Geld aus dem aktuellen Basisangebot. Die Engine liefert mit
`minimumCorpIceInstallCredits` eine Untergrenze am gewählten Fort. Sie teilt
den Grundpreis mit der Ausführung, lässt Zuschläge weg und rechnet mögliche
Rabatte zugunsten der Suche an. Selbst wenn das neue ICE kostenlos zu rezzen
wäre, scheidet eine so unbezahlbare Platzierung als Zweck der Suche aus.
Andere Finanzierungsangebote, unbekannte Preise und mehrstufige Einbauten
erlauben diesen Ausschluss nicht. Eine erreichbare Untergrenze belegt weder
die gezogene Karte noch deren Wirkung. Der native Grenzfall in
`maintenance-fort-placement.native.test.ts` variiert einen Startcredit und
prüft beide kontrollierten Fortsetzungen bis zur bezahlten Installation.

Liegt für eine bereits installierte Agenda eine konkrete ICE-Suche vor,
vergleicht Defense sie mit der aktuell angebotenen Vorbereitung einer
inneren ICE-Reserve. Projekt, Schutzbedarf, Fort, Agenda und Zustandsversion
müssen übereinstimmen. Die Vorbereitung erhält nur dann Vorrang vor der
Suche, wenn ihre vollständige Engine-Quote einschließlich Bereitstellung,
späterer Installation und Rezzen neben den reservierten Klicks und Credits
finanzierbar ist. Für das Zugriffsrisiko des nächsten Runnerzugs verwenden
Wertungsplan und Defense dieselben sichtbaren Vorbereitungsoptionen.
Ungerezzte äußere Schichten zählen dabei nicht als bezahlter Schutz.
Reine Mehrkosten für den Runner oder ein unklarer Ausgang reichen nicht.
Dringendere Verteidigung und ein erforderlicher Ersatz für den Handabbau
bleiben unberührt. Jeder weitere Schritt wird am neuen Angebot geprüft.
Die spätere Installation bleibt bis zum tatsächlichen Run bedingt.

Bei einer installierten Agenda vergleicht Defense die nach der Ziehaktion
verbleibenden Klicks mit den festen Gesamtkosten der Wertung im selben Zug.
Ist die Wertung finanzierbar und durch einen aktuellen legalen Entwicklungsschritt
sowie die vollständige Engine-Quote belegt, darf die generische ICE-Suche
keinen dafür nötigen Klick verbrauchen. Die Kosten umfassen auch den ersten
Entwicklungsschritt. Mit einem freien Klick bleibt die Suche möglich.
Dabei zählt jede aktuell vollständig gequotete Wertungsoption, nicht nur
die ausgewählte Agenda. Der Meta455-Grenzfall erhält deshalb bei zwei und
drei Klicks den Score-Vorrang; erst die kontrollierte Vier-Klick-Position
lässt nach der HQ-Suche sowohl die Zwei- als auch die Drei-Klick-Wertung offen.
Konkrete Installationen, Rezzen und deren Finanzierung bleiben unabhängig.

Für denselben zugelassenen Draw-Bedarf vergleicht Defense die aktuellen
Ziehrouten nach Karten pro Aktion, Ziehzahl, Kosten und Netto-Handzuwachs.
Eine zusätzlich Credits liefernde Operation bleibt dabei dem exakt gebundenen
Defense-Plan zugeordnet; ein fehlender Economy-Bedarf darf diese Route nicht
sperren. Die Handplatzprüfung verwendet die gemeinsame Action-Projektion
einschließlich der verbrauchten ausgespielten Karte. Brutto-Ziehzahl und
Deckout-Horizont bleiben getrennte Grenzen. Weder diese Zuordnung noch der
Routenvergleich erzeugen einen zusätzlichen Ziehbedarf oder überstimmen einen
terminalen Score.

Auch zusammengesetzte Ziehoperationen liefern diese Fakten aus ihrer
vollständigen, aktuellen Engine-Zonentransitionsquote: Brutto-Ziehzahl,
Verbrauch der ausgespielten Karte und anschließende Rücklage bleiben getrennt.
Fehlende alte `drawCardsAmount`-Felder dürfen eine vorhandene Quote nicht zu
null gezogenen Karten machen. Der Defense-Zugadapter bindet dieselben
zugelassenen Ziehoperationen wie das Planmodul und endet vor der neuen
Karteninformation. Die anschließende Pflichtauswahl verwendet die bestehende
exakte Hand-Choice-Bindung. Eine Virusentfernung mit beiläufigem Kartenziehen
bleibt beim Virusowner und begründet keine Defense-Ziehroute. Reproduktion:
`tests/maintenance-window/system-housekeeping/defense.native.test.ts`, nativer
Paarungszustand 1013/G6/D37; kein karten-ID-spezifischer Auswahlbonus.

Terminale Rez-Reservebedarfe werden aus den aktuellen typisierten
Bedrohungsfakten beider Zentralen entdeckt. Weder ein Abstand von mehr als
einem Agendapunkt zum Runner-Sieg noch die nominelle Auswahl der anderen
Zentrale darf einen exakt gequoteten Bedarf unsichtbar machen. Ein bereits
installierter Schutzpfad bleibt über den bestehenden Defense-Parent und dessen
Economy-Kind finanzierbar. Eine als Kapazitätskonversion zugelassene
ICE-Installation mit belegtem `no_progress` unterdrückt diesen Support nicht;
eine tatsächlich produktive Installation derselben oder einer höheren
Prioritätsklasse behält ihren Vorrang. Kosten, Zustandsversion und Ziel-ICE
werden an der bestehenden Funding-Grenze erneut gebunden und geprüft.

Ein solcher Funding-Need braucht einen aktuell legalen Finanzierungskopf
oder eine exakt gebundene Restricted-Credit-Vorbereitung. Verbleibende Klicks
allein reichen nicht: Eine verpflichtende Choice kann alle Credit-Aktionen
auch innerhalb von `corp_action.main` aussetzen. Der Defense-Factproducer
erzeugt dann keinen leeren Economy-Need; die normale Choice-Ownership bleibt
erhalten und der Economy-Validator behält seine strenge Bindungsprüfung.

Auch eine zugelassene vorbereitende ICE-Installation kann noch eine konkrete
Rezfinanzierungslücke tragen. Schließt ein aktuell legaler, sofortiger und
allgemein verwendbarer Zufluss diese ganze Lücke, und passen Finanzierung plus
Installation in die verbleibenden Klicks, bindet Defense diesen Kopf vor der
Installation an denselben Need. Economy führt den gebundenen Schritt unter dem
Defense-Parent aus; anschließend werden Installation und Rezreserve neu
quotiert. Das verhindert, dass die Installation die Zahlungsschwelle ihrer
eigenen verfügbaren Finanzierung unterschreitet. Bereits finanzierte Routen
bleiben sofort ausführbar. Ohne vollständig belegten aktuellen Präfix bleibt
die bisherige Staging-Bewertung bestehen; andere wirksame Routen derselben oder
einer höheren Priorität behalten ihren Vorrang. Die Zugplanung verwendet
dieselbe Parentbindung und darf keinen nicht mehr bezahlbaren Zufluss hinter
der Installation als Konversion verbuchen.

Eine zusätzliche zentrale ICE-Schicht bei terminaler Agendagefahr erhält
keine qualitative Sofortschutzroute, wenn ihre Installation den letzten Klick
verbraucht und ihre native Rezquote danach nicht finanziert ist. Die Gefahr
selbst ersetzt keinen erreichbaren Schutz. Bereits finanzierte Schichten und
frühere Staging-Schritte behalten ihre eigenen Zulassungen; die bestehende
Economy entscheidet über verfügbare Finanzierung. Die native Gegenprobe prüft
den ganzen nächsten Runnerzug und Replay, ohne einen späteren Sieg oder eine
sichere Tracewirkung zu behaupten.

Ein typisierter Schutzbedarf eines Score- oder Remoteplans erzeugt eine
explizite Parent-Kind-Delegation. Nur die konkret gebundene
Defense-Supportroute erbt `parentInstanceId` und Prioritätsklasse des
Parents. Der allgemeine Defense-Plan und seine übrigen Serverbedarfe werden
nicht pauschal hochgestuft. Die vererbte Klasse gilt nur, wenn mindestens
eine aktuell sichtbare ICE-Server-Kombination den Bedarf nach dem
Effekt-/Funding-Vertrag tatsächlich erfüllt oder messbar in Richtung des
Schutzziels fortschreibt. Ein unbrauchbares ICE für ein leeres Zielremote
darf nicht unter dem Etikett „Score-Support“ eine sachfremde HQ-Installation
priorisieren. Nicht erfüllbarer Support bleibt als Blocker des Parents
sichtbar; andere Serverbedarfe behalten ihre eigene Dringlichkeit. Auswahl,
Evidence und Assessment müssen aus derselben ausgewählten Prioritätsklasse
und Parentbindung stammen; ein planfremder Action-Score darf diese Delegation
nicht nachträglich verändern.

Die Defense-Zuglinie transportiert die Bindung ihres aktuell ausführbaren
Providerknotens ausdrücklich als `supportBinding`: Parent-Planinstanz und
Need müssen beim Zulassen einer aktuellen Route sowie bei ihrer späteren
Spezialisierung exakt mit dieser Route übereinstimmen. Ein servergebundener
Step verlangt außerdem dieselbe aktuelle Zielserver-ID. Die gemeinsam
verwendete globale Defense-Portfolio-ID erlaubt keine Übernahme einer
sachfremden Linie unter einem anderen Score-Parent. Ein vorgeschalteter
Economy-Provider trägt seine eigene exakte Defense-/Funding-Bindung; eine
unabhängige globale Defense-Linie bleibt unabhängig. Nicht passende Linien
werden nicht in diese Route aufgenommen und behalten nur ihre tatsächlich
zulässige eigene Autorität.

Eine eigenständige dringliche Defense-Route behält dabei auch ihre eigene
Prioritätsklasse. Die identische Draw-Action darf beispielsweise nicht die
niedrigere Klasse eines fremden Remote-Score-Supports erben und deshalb
hinter einen Wirtschaftsaufbau verschoben werden. Andere aktuelle
Wirtschaftsheads bleiben mit ihrem eigenen Quell-Owner zugelassen; ihre
Admission ist von der Auswahl gegenüber der dringlichen Route zu trennen.

Auch begrenztes Score-Protection-Staging erhält die bereits bekannte
Central-Rezreserve. Die Defense-Zulassung und die Prüfung eines ausführbaren
vorbereiteten Score-Parents konsumieren dieselbe aktuelle Zentralallokation
und den bestehenden Reservevertrag. Installationskosten und verbleibende
Click-Finanzierung dürfen ein bereits erreichbares Rezbudget nicht verlieren.
Die native Gegenprobe Paarung 493/R1/G24/D96 verwirft so den Remote-Sleeper
bei sechs Credits vor dem gequoteten Sieben-Credit-HQ-Rez. Bei ausreichender
Bank oder bereits gerezztem HQ-ICE bleibt derselbe delegierte Score-Step
zugelassen; der Score-Owner trifft keine eigene ICE-Auswahl.

Die Zuglinie bezeichnet gestuftes ICE nur dann als rezbereit, wenn neben den
Credits auch alle obligatorischen Agendapunkte der aktuellen vollständigen,
quellen- und zielgebundenen Engine-Quote vorhanden sind. Fehlt der Punkt
für den Schutz einer Agenda, bietet Defense diese Schicht dafür nicht an.
Die geschützte Agenda kann ihren eigenen Schutz vor der Wertung nicht
bezahlen. Eine getrennt vorgegebene Vorbereitung erhält in der Zugplanung
dann nur den Meilenstein „für späteres Rez vorbereitet“.
Fehlende oder widersprüchliche Kostendaten scheitern mit strukturierter Diagnose.

Jede generische native Defense-Zuglinie trägt die Prioritätsklasse ihres
exakten Signals. Ein Remote-Supportbedarf darf weder eine terminale
Central-Linie auf P6 absenken noch gewöhnlichen Remote-Aufbau durch eine
fremde P2-Linie hochstufen. Ein dringlicher Rez-Bedarf ohne aktuellen
ausführbaren Kopf verdrängt keine ausführbare Installation derselben
Schutzklasse. Gibt es für die bevorzugte Zentrale keine ausführbare exakte
Route, darf Defense eine unabhängig Engine-zertifizierte, vollständig
finanzierte terminale Schließung der anderen Zentrale ausführen, sofern sie
die Ressourcenreserven erhält. Diese Route bleibt autonom gebunden. Ist
die allokierte Route ausführbar, behält sie ihren Vorrang; Teilfortschritt,
unbekannte Bewertung oder fehlende Finanzierung ersetzen den Nachweis nicht.

Bei der erstmaligen Anlage eines Remotes ist die konkrete aktuelle
`LegalAction` die Autorität für die Bindung an das Ziel `new_remote`; ihr
Post-Install-Quote bindet zusätzlich die von der Engine projizierte spätere
Remote-ID. Der normalisierte semantische Zielkontext darf diese beiden
unterschiedlichen Lebenszyklus-Identitäten nicht als zweite Autorität
nochmals gleichsetzen. Eine vollständig gebundene ICE-Installation vor einem
neuen Remote bleibt daher Support des exakten Score-Parents, auch wenn der
semantische Kontext bereits die projizierte Remote-ID trägt. Nach Anwendung
der Aktion wird ausschließlich gegen die entstandene echte Remote-ID
revalidiert.

Ein solcher ausführbarer erster Score-Schutz-Step darf nicht dauerhaft durch
immer weitere Schichten auf einer nichtterminal bedrohten Zentrale verdrängt
werden. Bei materieller Gefahr genügt dafür bereits vorhandene
Central-Abdeckung; bei akutem Druck bleibt die Central-Härtung bis zu drei
installierten Schichten vorrangig. Ab der vierten möglichen Schicht erhält
der exakt gebundene Score-Support den nächsten Delta-Step. Terminale
Zentralgefahr bleibt davon unberührt. Diese Ordnung begrenzt weder die spätere
Gesamttiefe eines Centrals noch weist sie einem Remote dauerhaft eine Rolle
zu; sie verhindert nur, dass ein bereits mehrfach geschützter Central die
erste Ausführung eines konkreten Win-Condition-Parents unbegrenzt aushungert.

Kann eine bereits installierte Agenda mit den aktuell sichtbaren Credits und
Klicks in demselben Corpzug vollständig weiteradvancet und gescort werden und
würde ihr Diebstahl dem Runner den Matchpunkt geben, veröffentlicht
`corp.score_agenda` den vorhandenen `preventsTerminalSteal`-Claim. Damit bleibt
Advance/Score beim bestehenden Score-Owner und konkurriert als belegter P2-Pfad
gegen terminale Defense. Ein spekulativer Defense-Draw darf diese exakte
Same-Turn-Fortsetzung nicht durch den Verbrauch eines zwingenden Klicks
zerstören. Für eine vollständig Engine-gequotete Beschleunigungsfolge gilt
derselbe Claim auch bei weiteren Agenden im HQ: Entscheidend sind die
bereits installierte exakte Zielagenda und ihre tatsächlichen Steal-Punkte.
Das bescheinigt keinen vollständigen HQ-Schutz und öffnet keine konkurrierende
Neuinstallation; eine weitere installierte Agenda behält die bestehende
Konfliktsperre. Paarung 590, Diagnose-Runde 5, G40 D223 bindet Layoffs,
Counterwahl, Advance und Score auf Marine Arcology. Das ist weder eine
Kartenregel noch ein Resolver-Override: Agenda,
Server, aktuelle `LegalAction` und Folgephase werden weiterhin ausschließlich
vom residenten Scoreplan materialisiert.

Die terminale HQ-Verteidigung erhält den Pflichtdraw-Horizont, wenn der
Basisdraw keine wirksame ICE-Antwort finden kann. Bei vollständig
abgeglichener eigener R&D-Population und leerer HQ-Root prüft der bestehende
Defense-Owner feste ETR-Kandidaten an jeder möglichen Position. Der Vergleich
unterstellt einen kostenlosen Rez des Kandidaten und lässt alle vollständig
quotierten installierten Rezvarianten zu. Der Vergleich reserviert für den
Runner den höchsten kanonischen Stehlpreis einer eigenen Agenda. Sind alle
durchgerechneten Zugriffspfade weiterhin vollständig erreichbar, entfällt
der HQ-Draw-Bedarf. Ein möglicher Stopp, eine nicht vollständig modellierte
Variante oder eine mögliche Root-Steuer lässt diese Sperre offen.

Die Zielallokation ist keine reine Eins-zu-eins-Zuordnung von ICE zu Servern.
Ein wichtiger Server darf mehrere ICE erhalten. Produktivität entsteht aber
nicht durch die Anzahl von ICE, „Schutzschichten“ oder einen pauschalen
Contestability- beziehungsweise Scorebonus. Der Parent formuliert einen
prüfbaren Schutzeffekt, etwa eine maximal zulässige exakte
Zugriffswahrscheinlichkeit unter dem sichtbaren Runner-Rig. Jede mögliche
Installation wird gegen Vorher/Nachher dieses Effekts und gegen den
vollständigen Funding-/Reservevertrag projiziert. Eine Route ist nur
produktiv, wenn sie das Schutzziel erfüllt oder nachweisbar in dessen Richtung
fortschreibt; ein zweites ICE ohne zusätzlichen Effekt ist kein Fortschritt.
Die konservative Corp-Zugriffsprojektion behandelt einen vollständig geprüften
Pfad mit ausschließlich ungebrochenem direktem Schaden weiterhin als
erreichbar. Ein vom Runner-Pfaddienst verlangter Schadens-Break ist kein
Nachweis einer tatsächlichen Zugriffssperre. Das gilt für die finanzierte
Remote-Reife ebenso wie für den begrenzten Score-Rush; dessen Staging-Pfad
darf die abgelehnte Schutzbescheinigung nicht erneut zulassen. Unabhängige
ETR-, Zahlungs- und Folgesperren bleiben wirksam. Ein eigener belegter
sofortiger Score bleibt bei seinem bisherigen Owner (SP-651, Paarung 555).

Der Schutzeffekt ist dabei nicht auf eine binäre oder unveränderte unmittelbare
Zugriffs-Erfolgswahrscheinlichkeit verengt. Ein zusätzliches ICE schreibt den
Schutz auch dann nachweisbar fort, wenn seine Engine-zertifizierte Begegnung
zusätzliche Breaker-Credits bindet oder seine bekannte Funktion Stop,
Tax-/Damage-Druck beziehungsweise Encounter-Störung erzeugt. Das gilt
unabhängig davon, ob bereits dasselbe ICE oder derselbe Rollenbegriff am Server
liegt. Bereits installierte unrezzte ICE sind alternative Rez- und
Encounter-Routen; ihre gesamten Rez-Kosten werden einer neuen Installation
nur dann als gemeinsame Finanzierungspflicht zugerechnet, wenn der konkrete
Schutzvertrag tatsächlich das gemeinsame Rezzen verlangt.

Auch die eng begrenzte Reifezertifizierung einer bereits zweischichtigen
Remote ist kein Layerbonus. Neben vollständigen Engine-Post-Rez- und
Kostenquotes muss `corp.score_agenda` den vollständigen sichtbaren Runnerpfad
durch genau die finanzierbaren Schichten projizieren. Erreicht der Runner den
Zugriff und behält dabei den überwiegenden Teil seiner allgemeinen Liquidität,
zertifizieren zwei billig brechbare Stop-Subroutinen keine reife Score-Remote.
Zulässig bleibt das Zertifikat bei einem blockierten Pfad, einer materiellen
Liquiditätsbindung oder unvermeidbarem Damage-, Tag- oder Aktionsdruck. Damit
bleibt die Schutzentscheidung beim Score-Parent und wird weder durch reine
ICE-Anzahl noch durch gedruckte Kartenwerte ersetzt.

Die Expositionsrechnung für einen Score verwendet das Runner-Aktionsbudget
für allgemeine Credits. Wiederholbare Auszahlungen und die tatsächlich
sichtbaren Bit-Bestände installierter Quellen gehen gemeinsam ein. Eine
endliche Auszahlung ersetzt nur so viele Basiscredit-Aktionen, wie dafür
Aktionen und Guthaben verfügbar sind.

Ein jüngster öffentlicher Zugriff sperrt die erneute Agendaallokation nur,
solange keine aktuelle Schutz-Neuquote denselben Score-Parent und Server
zertifiziert. Für ein reifes Projekt über mehrere Züge müssen sowohl dessen
stategebundene bekannte Schutzbasis mit null Zugriffswahrscheinlichkeit als
auch das aktuelle Engine-Zweischichtzertifikat vorliegen. Zwei unterschiedliche
bekannte ICE, reale Rez-/Agendapunktkosten und die vollständige Creditreserve
bleiben bindend. Die normale Same-Turn-Klickreserve wird dadurch nicht
abgeschwächt. Projekterkennung und Schwesterprojektverdrängung konsumieren
diesen selben Nachweis; veraltete, falsch gebundene, ungeschützte oder
unfinanzierte Projekte bleiben gesperrt. Paarung 512 G23 D400–401 verwendet
nach dem tatsächlichen Pflichtziehen die neu erzeugte Engine-Sicht und das
residente Portfolio. Die öffentliche Programmsuche hält die Reichweite im
nativen Zustand offen. Die Gegenprobe ohne verfügbare Suche belegt die erneute
Allokation am selben Fort und prüft veraltete sowie falsch gebundene Quotes.

Die Vorfinanzierungsregel bleibt symmetrisch und begrenzt: Wenn die erste
Schutzschicht eines langfristigen Scoreprojekts unter den makrostrategischen
Sicherungen bereits vor vollständiger Rez-/Score-Finanzierung gelegt werden
darf, darf eine vorhandene Ein-Schicht-Remote unter denselben Sicherungen auch
mit genau der zweiten, für dieses längerfristige Zertifikat fehlenden Schicht fortgeführt
werden. Sie darf deshalb nicht zugunsten einer neuen leeren Schwester-Remote
verworfen werden. Diese Regel rechtfertigt keine dritte oder weitere Schicht
ohne neuen exakten Bedarf und weist keinem Remote dauerhaft eine feste Rolle
zu; nach Ende oder Änderung des Projekts kann jedes legal geeignete Remote
erneut für Agenda, Asset oder einen anderen Root-Inhalt bewertet werden.

Die Allokationswertung berücksichtigt mindestens:

- strategischen Serverwert sowie sichtbare, erwartete und jüngst beobachtete
  Angriffshäufigkeit;
- für HQ die der Corp bekannte Anzahl und Punktesumme der Agendas, die
  gesamte HQ-Größe sowie wichtige trashbare Nicht-Agenda-Karten, deren
  Verlust den aktuellen Corp-Plan materiell schwächen würde;
- für HQ und R&D getrennt die aktuell sichtbare Multiaccess-Tiefe sowie
  Karten-, Counter-, Virus-, Run-Event- und andere Sondereffekte, die Zugriff,
  Zugriffsqualität oder Folgewirkung gerade für diesen Server verändern;
- Agendaexposition, Matchpoint und das exakt gebundene Scoring-Remote;
- den exakten Vorher-/Nachher-Effekt auf den geforderten Schutzvertrag;
- ICE-Eignung gegen das sichtbare Runner-Rig und serverspezifische Synergien;
- Engine-zertifizierte Installations-, aktuelle Rez- und Post-Install-Rez-
  Quotes einschließlich vollständiger gemeinsamer Reserve;
- Knappheit und alternative Einsatzorte desselben ICE;
- den Wert des bewussten Zurückhaltens statt einer sofortigen Installation.

Diese Facts wirken serverspezifisch und lexikografisch innerhalb der
Planverträge; sie werden nicht zu einem pauschalen numerischen
„HQ-gegen-R&D-Bonus“ geglättet. Eine hohe Agenda- oder Verlustexposition in HQ
ist starke HQ-Evidence, aber kein absolutes Gebot, ungeachtet der aktuellen
Runnerlinie sofort HQ-ICE zu installieren.

Erfolgreiche HQ-Zugriffe bleiben in der Angriffshistorie. Sie begründen
akuten HQ-Schutzbedarf bei aktuell gefährdeten Agendas, wichtigen
trashbaren Karten, Karten im Fort oder einem öffentlich erkennbaren
Ertrag aus erfolgreichen Runs. Bleibt die Beute aus, kann die Corp das
passende ICE für den finanzierten Schutz der Agenda im Scoring-Remote
einsetzen. Bei der Zusammenführung zweier Projektionen derselben Agenda
ergänzt die Kapazitätsquote des nächsten Zuges den aktuellen,
aktionsgebundenen Schutzbedarf des Score-Projekts. Der Defense-Plan
prüft die zugehörige Installationsroute und ihre Rez-Reserve.

Ein vollständig finanzierter erster Schutz kann im Eröffnungsfenster vor
gewöhnlicher Zentralverteidigung liegen. Die aktuelle ICE-Route muss den
Zugriff im sichtbaren Modell sperren, die Rez- und Wertungsreserve erhalten
und noch die Agenda-Installation im laufenden Zug sowie die vollständige
Entwicklung bis zum nächsten Zug zulassen. Akute oder terminale
Zentralgefahr behält ihre eigene Priorität.

Bei konkurrierenden Installationen desselben ICE mit dem letzten Klick
vergleicht der Defense-Owner eine bezahlbare erste HQ-Sperre mit dem
gebundenen Schutz einer nicht terminalen Remote-Agenda. Er berücksichtigt
die HQ-Stichprobe nach Entnahme des ICE und schützt HQ bei höherem
erwartetem Agendaverlust unter Mehrfachzugriff. Die Stichprobenprognose
verwendet auch sichtbare aktive Laufquellen auf dem Runner-Brett. Der
bereits laufende Zugriff behält seine gebundene Engine-Zugriffstiefe.

Das residuale Corp-Deckinventar folgt dem sichtbaren Kartenbesitzer, nicht
dem Controller einer Zone: Runner-eigene Bonuspunktkarten im Runner-Scorebereich
werden nicht vom Corp-Snapshot abgezogen. Corp-eigene Karten im öffentlichen
Runner-Rig oder Runner-Scorebereich werden dagegen genau einmal berücksichtigt.
In sichtbaren Sonderzonen wie Set Aside und Removed from Game werden nur
bekannte Karten mit Corp als Besitzer vom Corp-Inventar abgezogen.
Unbekannte Karten, doppelte Instanzen und eine nicht aufgehende R&D-Restmenge
bleiben Gründe für eine unbekannte Inventarbewertung.

Zeigt die side-sichere Runhistorie eine belastbare Konzentration auf R&D und
liegen keine terminale HQ-Gefahr, kein höherklassiger Score-Parent und keine
andere harte HQ-Evidence vor, darf `corp.defend_servers` HQ bewusst ohne
zusätzliches ICE lassen. Das gilt bei bereits vorhandener erster HQ-Schicht
auch mit nicht leerer HQ-Agendaexposition, wenn die Alternativen fachlich nahe
beieinanderliegen. Eine vollständig offene agendaexponierte Zentrale darf der
Hold-Fall dagegen nicht zugunsten einer weiteren nichtterminalen Schicht auf
der anderen Zentrale übergehen.
Dieser Bluff-/Hold-Fall installiert weder ein nach exakter Projektion
wirkungsloses ICE auf R&D noch erfindet er eine No-op-Action. Der
Defense-Plan dispositioniert seine aktuell unterlegenen
Installationsvarianten, bleibt resident und bietet für diese Entscheidung
keinen ausführbaren Defense-Step an. Dadurch konkurriert eine andere reguläre
Planaktion und das ICE bleibt in HQ.

Ein wirkungsloses R&D-ICE wird also nicht installiert, um
R&D-Aufmerksamkeit vorzutäuschen. Umgekehrt darf der Hold-Fall niemals einen
nach P1 bis P4 lexikografisch höherrangigen exakten Score-Schutzbedarf, eine
terminale HQ-Zugriffsgefahr, ein laufendes Commitment oder eine klar bessere
Schutzprojektion überstimmen. Nur wenn mehrere verbleibende
`ICE × Server`-Alternativen nach allen harten Verträgen und der fachlichen
Allokationswertung nahezu gleichwertig sind, darf die im [Routenvertrag](planning-architecture.md#262-stabile-tie-breaks-und-kontrollierte-variation)
definierte Engine-Randomisierung ihre Reihenfolge variieren.

Gedruckte `rezCost`-Werte, Layerzählung oder feste numerische Scoreboni dürfen
Engine-Quotes und Effektprojektion nicht ersetzen. Fehlen für ein sichtbares
ICE belastbare Eigenschaften oder ist ein erforderlicher Quote unbekannt,
unvollständig, veraltet oder nicht exakt an Karteninstanz, Server,
StateVersion und Action gebunden, bleibt der betroffene Defense-Step
diagnostisch blockiert und schlägt fail-closed fehl. Die Lücke wird in Engine,
Planmodul oder Kartenwissen geschlossen, nicht durch einen Ersatzwert,
Targeted Draw, Basic Credit oder Action-Fallback kaschiert.

Liefert die Engine für dieselbe ICE-Instanz mehrere aktuelle LegalActions,
etwa reguläres Rezzen und eine Olivia-artige Discount-Variante, bleiben diese
Actions getrennte Route Heads. Jedes Receipt bindet mindestens Quelle,
Server, StateVersion, Basiskosten, tatsächlich bezahlten Betrag,
Reduktions-/Aufschlagsquellen und gegebenenfalls das temporäre Derez. Eine
gemeinsame Karteninstanz ist kein Grund, Action-Identitäten oder Quotes
zusammenzuführen. Ein unvollständiges Receipt bleibt
`assessment_unknown`.

Verantwortung:

- dynamische HQ- und R&D-Schutzböden;
- Schutz des Zielremotes;
- ICE-Installations- und Rezreserve;
- Rez-Entscheidungen im aktuellen Run;
- Glacier-/Tax-Fortschritt;
- Reaktion auf sichtbare Runner-Rig- und Economy-Änderungen.

Interne Bedarfe und Steps:

- `rez_current_ice`;
- `raise_hq_floor`;
- `raise_rd_floor`;
- `harden_target_remote`;
- `restore_rez_reserve`.

Aktivierte Runcredits dürfen eine aktuelle Rezlücke finanzieren, auch wenn
die unbezahlbare Rezaktion noch nicht in `LegalActions` enthalten ist.
`corp.defend_servers` verwendet dafür ausschließlich den vollständigen,
aktuellen Engine-Quote der gerade angegriffenen, ungerezzten installierten
ICE. Instanz, Server und StateVersion müssen übereinstimmen; variable oder
zusätzliche Agendapunktkosten begründen keinen behaupteten Finanzierungsweg.
Nach der tatsächlichen Finanzierungsaktion wird die Rezaktion aus den neuen
`LegalActions` gewählt. HQ-Verlust und ungenutzte, am Runende verfallende
Credits bleiben Kosten dieses Weges.

`restore_rez_reserve` ist kein eigener Plan und keine dauerhafte pauschale
„Zentralreserve“. Es ist ausschließlich ein interner, endlicher
Ressourcenbedarf von `corp.defend_servers`. Score- und Remote-Parents können
ihn mit exaktem `parentInstanceId` und geerbter Prioritätsklasse anfordern,
delegieren damit aber die Verteidigungsreserve an `corp.defend_servers` und
besitzen keine parallele Reserve-Ownership. Die Höhe entsteht ausschließlich
aus den vollständigen Engine-Quotes der konkret betrachteten
Install-/Rez-Fortsetzung. `corp.economy` kann diesen typisierten
Defense-Parent-Need finanzieren, besitzt aber weder die Defense-Priorität noch
die ICE-/Serverauswahl. Ein Reserve-Service darf Facts und Konflikte
projizieren, aber keinen Executor wählen und keine Credit-, Draw-, ICE- oder
EndTurn-Action besitzen.

Ein Legacy-Helfer wie `corpCentralRezReserveNeeds`, der Reserve aus
`source.rezCost`, Kartendefinitionen oder allgemeinen Central-Floors ableitet,
hat im Zielzustand keine eigene Architekturrolle. Er wird entweder in den
quotierten Need des globalen Defense-Plans überführt oder entfernt. Ein
unvollständiger Quote erzeugt keinen geschätzten Reservewert; der betroffene
Need bleibt sichtbar blockiert.

`corp-server-protection-reserve.ts` verbindet konkrete Schutzwege mit dem
Agendarisiko ihres Servers. HQ verwendet die eigene bekannte Hand und die
aktuelle Accessquote; R&D verwendet die eigene Deckzusammensetzung abzüglich
bekannter Karten außerhalb von R&D, niemals die verdeckte Reihenfolge.
Ein Reserveanspruch benötigt eine vollständig quotierte ICE-Teilmenge, die
den sichtbaren Runner-Zugriff stoppt. Bereits gerezzter Schutz benötigt keine
erneute Zahlung; brechbares, unbekanntes oder veraltet quotiertes ICE begründet
keine behauptete Schutzgarantie. Sichtbare Basiscredit-Vorbereitung des Runners
wird im jeweiligen Zeithorizont berücksichtigt.

Die Ausgabenzulassung schützt gemeinsam finanzierbare Ansprüche. Für ein eher
teures ICE desselben Forts entsteht keine zusätzliche Reserve, wenn eine
günstigere vollständig quotierte Alternative den Zugriff bereits stoppt.
Ein belegter relevanter Tax-Pfad bleibt bei offenem Zugriff als eigener
Schutzeffekt erkennbar. Gebundene bereits eingerechnete Rez-Kosten reduzieren
nur den Anspruch mit der betreffenden physischen ICE-Instanz. Eine im
aktuellen Angebot nachgewiesene Basiscredit-Aktion zählt nur innerhalb der
verbleibenden Vorbereitungsklicks. Bereits finanzierte Ansprüche werden
zuerst mit dem Guthaben vor und nach der Ausgabe verglichen. Weitere
erreichbare Ansprüche verwenden separat den Vorbereitungshorizont. Die
terminale Scorezulassung vergleicht die tatsächlich verfügbare Liquidität
ihres gewerteten Präfixes.

Vor der Zulassung einer produktiven aktuellen ICE-Rezroute vergleicht derselbe
Defense-Owner deren vermiedenen bedingten Agendapunktverlust mit finanzierbaren
Schutzwegen anderer Server. Ein aktuell möglicher spielentscheidender Zugriff
hat bei belegtem Runstopp Vorrang. Für sonstige Konflikte zählen terminale
Folgebedrohungen zuerst, danach der erwartete Agendapunktverlust bei Zugriff.
Es wird keine Wahrscheinlichkeit für die Wahl des nächsten Runnerziels erfunden.
Ein verbleibender Run teilt dieselben Credits zwischen alternativen Zielen;
mehrere mögliche Runs reservieren die teuersten unterschiedlichen Wege bis
zur Zahl der verbleibenden Runmöglichkeiten. Unfinanzierbare Portfolios erzeugen
keinen unerreichbaren Mindestpuffer. Scorefortsetzung, andere Agendaremotes und
innere ICE des aktuellen Runs bleiben in derselben Ressourcenprüfung;
derselbe Server wird dabei nicht doppelt reserviert.

Ein exakter aktueller `accessBlock` oder `traceAccessBlock` setzt die
Zugriffswahrscheinlichkeit nach der Rezroute im Verlustvergleich auf null.
Eine abstrakte Serverquote darf diesen konkreten Runstopp nicht überschreiben.
Die Vorherquote bleibt maßgeblich: War der Zugriff bereits blockiert,
entsteht kein zusätzlicher vermiedener Verlust. Ohne exakten Stopp bleiben
die quotierten Vorher-/Nachherwahrscheinlichkeiten und die konkurrierenden
zertifizierten Schutzansprüche erhalten.

Auch ein inneres ICE im bereits laufenden Run begründet nur dann eine
Stopping-Rezreserve, wenn seine exakte Zahlung beim Verzicht auf den aktuellen
Rez bereits finanzierbar wäre. Ein zehn Credits teures inneres ICE bei vier
oder sieben verfügbaren Credits blockiert keine unabhängig produktive aktuelle
Abwehr. Sobald diese innere Fortsetzung finanzierbar ist, bleibt ihre volle
Quote im selben Reservevergleich erhalten.

Nach dem letzten Runnerklick entfällt die Reserve für spätere normale Runs.
`run.followupRunOpportunity` erhält öffentlich bekannte Zusatzruns; einen
erfolgsabhängigen Zusatzrun verhindert ein belegter Stopp des aktuellen Runs.
Öffentliche Ereignissequenzen bleiben über `pendingSequenceRunCount` auch nach
einem erfolglosen Run im Horizont.
Eine fehlende Vergleichsgrundlage blockiert die konkurrierende Allokation
sichtbar. Sie entwertet keine unabhängige exakte aktuelle Abwehr, wenn kein
zertifizierter konkurrierender Anspruch existiert oder alle solchen Ansprüche
nach Zahlung finanziert bleiben. `rezReserveAssessment` hält Entscheidung,
Beträge, betroffene Server und unbekannte Vergleichsgrundlagen fest.

Scorevorbereitung, Remote-Rezbudget und verzögerte Economy-Entwicklung
konsumieren die zentralen Schutzansprüche desselben Owners. Eine aus HQ
installierte Agenda wird aus dessen künftiger Exposition entfernt. Bei der
Scorevorbereitung konkurriert die konkret zu schützende Agenda mit dem
Zentralrisiko; eine geringere Zentralbedrohung verdrängt ihren Schutz nicht. Sofortiges
Scoring und bereits vorher zugelassene positive Sofortkonversionen behalten
ihre eigenen Verträge. Die Reserve wird aus jedem neuen Zustand berechnet;
sie ist kein persistierter pauschaler Creditboden. `own.installRezOnlyCredits`
weist den bereits im Creditbestand enthaltenen, zum Zugende verfallenden
Installations-/Rez-Anteil aus. Er finanziert keine Reserve für den nächsten
Runnerzug; eine aktuelle gebundene Zahlung darf ihn weiterhin verbrauchen.
Der actor-sichere D7-
Checkpoint `match-52de-defense-reserve.test.ts` prüft HQ-Erhalt, letzten Klick,
Zusatzruns, ausreichendes Budget, Matchpoint, unbekannte Quotes und Determinismus.

Bei einem konkurrierenden Wertungsprojekt vergleicht Defense im Run
den frühesten finanzierbaren Zug beim Pass und nach Zahlung. Der Pass
verwendet den verfügbaren Bestand als Obergrenze. Nach Aktivierung bleiben
weitere gebundene Abwehrkosten abgezogen. Nur wenn schon der Pass erst
den zweiten Folgezug erreicht, kann dessen Mindestbetrag die höhere Reserve
ersetzen. Dafür muss ein belegter Stopp einen vorher möglichen Zugriff
mit positiver Punkterwartung verhindern, der zweite Termin erreichbar
bleiben und die übrigen Wertungsreserven müssen gedeckt sein. Sonderzahlungen,
unmittelbare Einnahmen, fehlende Vergleichsdaten und zwei unerreichbare
Termine erlauben keine solche Freigabe. Der direkte Schutz der angegriffenen
Agenda und die unmittelbar spielentscheidende Abwehr haben weiter Vorrang.

Bei einem spielentscheidenden Zugriff prüft Defense den Wert eines bezahlten
Rez für den laufenden Run. Bleibt der Zugriff sicher und reichen die
verbleibenden allgemeinen Runner-Credits für alle bekannten Steal-Kosten,
verwirft der Owner einen reinen Ressourcentausch. Ein solcher Rez kann Teil
einer finanzierten Schutzfolge bleiben, wenn diese den Zugriff reduziert oder
das Steal-Budget unter die quotierte Kostengrenze drückt. Die Engine liefert
die Kostengrenze für die bekannten Agenda-Ziele in einem Remote oder in
Archives im privaten, an Run und StateVersion gebundenen Corp-Input. Der
Verzicht gilt auch beim letzten Runnerklick. Der
[native Gegenfall zu 52de/D38](../../../packages/ai/src/corp/defense/defense-protection-review.native.test.ts)
prüft den Verzicht auf die Zahlung von drei Credits gegen einen Credit
Breakkosten, den bei knappen Runner-Credits wirksamen Rez und die Behandlung
des gleichen Ressourcentauschs bei gewöhnlichem Zugriff.

Eine Rez-Entscheidung ist ein fenstergebundener Urgent-Response-Modus
desselben Verteidigungsplans. Solange dieses Fenster offen ist, beschränkt es
die ausführbaren Defense-Steps auf passende Rez-Aktionen. Es erzeugt keinen
zweiten, gegen HQ-, R&D- oder Remote-Schutz konkurrierenden Verteidigungsplan.
Der Verteidigungsplan darf einen Scoring- oder Remoteplan präemptieren, aber
deren Zustand nicht vergessen.

Auch eine erzwungene ICE-Rez-oder-Trash-Choice gehört ausschließlich
`corp.defend_servers`. Bei variablen Rezoptionen projiziert die Engine jede
bereits kanonische bezahlbare Variante durch ihren echten Rezpfad auf einem
privaten Zustandsklon. `forcedIceRezQuote` bindet Choice, Option, ICE, Server
und StateVersion an sämtliche Zahlungen und die tatsächlichen Subtypen,
Stärke und Subroutinen. Diese Fakten erscheinen ausschließlich in der
Corp-Choice und werden durch die positive DTO-Allowlist übernommen.
Eine fehlende oder veraltete Variantenquote scheitert fail-closed.

Bei genau einem festen, aus freien Credits allein nicht bezahlbaren Rez
weist `forcedIceRezPayment` dem Corp-Owner die kanonische Zahlung aus
der Engine nach. Die Bindung umfasst Choice, Option, Karte, Fort und
StateVersion. Defense validiert die sichtbaren Quellen mit der bestehenden
Zahlungsallokation und belastet die Score-Reserve nur mit dem freien Anteil.
Die Engine bestimmt weiter Zulassung, Zahlung und ein etwaiges Folgefenster;
der Runner und das öffentliche Aktionsangebot erhalten den Quote nicht.

Defense vergleicht die vollständig quotierten Varianten. Zusätzliche Zahlung
benötigt bekannten marginalen Zugriffsschutz oder zusätzliche bekannte
Zugriffskosten und erhält veröffentlichte Score-Reserven. Bei unbekanntem
Schutzgewinn begründet die vollständig bekannte Mindestzahlung nur den Erhalt
der ICE; sie bescheinigt keinen Run-Stopp. Ein schon bekannter redundanter
Stopp kann weiterhin Trash zugunsten der Score-Fortsetzung begründen. Der
Choice-Resolver übernimmt ausschließlich die genaue Optionsbindung des
aktuellen Defense-Executors und bewertet keine Variante neu.

Dasselbe `corp.defend_servers` besitzt die Aktivierung und den Pass im
bezahlten Encounter-Fenster. Die Engine bestimmt die Entscheidungsseite durch
ihre exklusiven LegalActions; die KI ergänzt keinen eigenen Prioritätswechsel.
Die aktuelle ETR-Ergänzung wird über `currentEncounterDefenseQuotes` an
Action-ID, Quell-ICE, Server, StateVersion und Kosten gebunden. Eine schon
offene harte ETR verhindert redundantes Bezahlen. Der Owner berücksichtigt
eine nicht bezahlbare sichtbare Breakroute oder einen mindestens gleichwertigen
sichtbaren Ressourcenverlust; einen billigeren Break lässt er passieren.
Unvollständige Austauschquoten begründen keine erfundene Stop- oder Taxwirkung.
Ein fehlender beziehungsweise falsch gebundener Quote scheitert strukturiert.
Der Pass ist eine ausdrückliche Engine-Action desselben Plans, kein Fallback.

Der endliche einzelne ICE-Stärkepuls gehört ebenfalls diesem Defenseowner.
Die private aktuelle Enginequote bindet Vorbereitung beziehungsweise
Aktivierung an Quelle, Ziel, Action-ID, StateVersion, Zahlungen, Quellentrash
und Zugende. Der Owner vergleicht die tatsächliche sichtbare Breakroute vor
und nach dem Puls gegen bekannte aktuelle Agendaexposition. Im angegriffenen
Remote enthält die Quote auch eine terminale Agenda, die der Runner beim
Zugriff als Programm installieren und noch im selben Zug werten kann. Dafür
prüft die Engine die erreichbaren MU und die nach noch offenen Aktionsschulden
verfügbaren Klicks. Allgemeine
Strengthhints oder eine billige Rootrez allein geben die Route nicht frei.
Der vollständige Consumer ist auf das gerade angegriffene innerste ICE
begrenzt; zusätzliche verbleibende ICE, unbekannte Austauschkosten oder
Wirkungen erzeugen eine ausdrückliche unvollständige Quote. Fehlende oder
veraltete Bindungen scheitern strukturiert. Reale Enginekontrollen belegen
zwei verhinderte unmittelbare terminale Zugriffslinien, keinen garantierten
alternativen Gesamtsieger und keine vollständige Folgerunprojektion.

Für Stärkepuls und mobile ICE verwendet die Verteidigung aus der privaten
[Enginevorschau](../engine/README.md#sichtbare-zweckgebundene-corp-credits)
`corpGeneralCreditsAfterDefense` für die weitere Bewertung des ICE-Pfads.
Vor der Bewegung gilt `corpGeneralCreditsBeforeMove`. Unmittelbar vor dem
Puls sind dessen Kosten noch verfügbar. Der gesamte Restbetrag
`corpCreditsAfterDefense` umfasst auch zweckgebundene Credits und dient
dem Zahlungsabgleich. Eine offene Zahlungswahl belegt keine finanzierte
Verteidigung.

`decline_rez` wird nur dann als unproduktiv zurückgewiesen, wenn derselbe
Defense-Modus eine exakte, aktuell produktive Rez-Action als Route
materialisiert. Gibt es keine solche Rez-Route, ist Decline die regelkonforme
fenstergebundene Entscheidung und darf nicht durch eine bloße
Rez-Kartenfamilie oder einen allgemeinen Defensebedarf verdrängt werden.

Für eine vollständige aktuelle Post-Rez-Enginequote stammen die qualitativen
Begegnungswirkungen ausschließlich aus ihren Subroutinen. Gedruckte Mechaniken,
Kartentext und allgemeine Hints dürfen fehlende aktuelle Wirkungen nicht
ergänzen. Eine leere Subroutinenliste zertifiziert insbesondere null aktuelle
Subroutinen; das positionsabhängige Trace-Potenzial allein rechtfertigt kein
Rez. Separat quotierte konditionale Encounter-Abwehr bleibt bewertbar.

Typisierte Umlenk-Subroutinen zählen nur bei vorhandenem öffentlichen Ziel
und ausreichenden Aktivierungscredits nach dem Rez als aktuelle Wirkung.
Der Rez-Consumer verwendet dafür dieselben sichtbaren Deflektor-Fakten wie
die Runanalyse. Ohne Remote begründet eine reine Subsidiary-Umlenkung keinen
Rez-Nutzen; unabhängige zusätzliche Wirkungen bleiben bewertbar.

Eine vollständige Enginequote mit ausschließlich zukünftigen
Encounter-Effekten begründet am innersten ICE keinen aktuellen Rez-Nutzen.
Der qualitative Rez-Consumer prüft diesen fehlenden Folgezustand, bevor
allgemeine Tax-/Disruption-Signale die Route freigeben. Zusätzliche sofortige
Wirkungen und quotierte bezahlte Encounter-Abwehr bleiben eigenständig
bewertbar; eine noch vorhandene innere ICE-Schicht bleibt ein mögliches Ziel.

Auch die qualitative ICE-Installation, die Handentlastung durch Schutzaufbau
und das delegierte Score-Protection-Staging konsumieren diese Positionsgrenze.
Die aktuelle vollständige Post-Install-Enginequote bindet Quelle, Ziel und
StateVersion; ohne nachfolgende ICE begründen reine Folgeeffekte keinen
Schutzfortschritt. Fehlende oder widersprüchliche Quotes bleiben unbekannt
und geben keine qualitative Route frei. Äußere Folge-ICE, sofortiger Schaden
und gesondert quotierte bezahlte ETR-Wirkung bleiben bewertbar. Die gemeinsame
Effektklassifikation liegt beim vorhandenen Defense-Fact-Service; Installation,
Rez und Choice-Continuation erzeugen dafür keine eigene Klassifikation.

Bei `alternate_subtype` bindet die Post-Install-Enginevorschau die ausdrücklich
quotierte Basisvariante ohne Aufpreis: deren kanonische Subtypen, Stärke und
Subroutinen werden gemeinsam projiziert. Die bezahlte alternative Variante
wird dadurch weder gewählt noch als zusätzliche Abdeckung behauptet. Eine
bereits installierte ICE braucht für variable Rezentscheidungen weiterhin ihre
aktuelle gebundene Action. Bei X-Stärke ohne variablen Trace projiziert die
Engine außerdem die exakt quotierte Mindest-X-Variante nach Installation.
Defense übernimmt ihren vollständigen Wirkungsstand, Mindestpreis und
Variantenwert gemeinsam in die vorhandene Schutz-/Installationsprüfung.
Bei bezahlten Stopproutinen erhält dieselbe Prüfung die Engine-Wirkungsquote
des bereits quotierten ersten Stopps gemeinsam mit dessen vollständigem
Preis. Die reine Basiskostenvariante mit null Routinen ist kein Schutz.
Eine unfinanzierte Installation bleibt ausdrücklich Staging mit Rezlücke;
höheres X, variable Traces und ungebundene bezahlte Subroutinen erhalten
dadurch keinen erfundenen Schutzwert. Die aktuelle Rezentscheidung wird bei
Erreichen des ICE erneut gebunden. Die realen Regressionen vergleichen Vorschau, Defense-Planroute und
den tatsächlich angewandten Basisrez sowie die unveränderte Eingabestruktur.

Die Klassifikation schließt `set_run_break_subroutine_cost_modifier` ein:
Der Effekt verändert erst nach seiner Ausführung spätere Breakzahlungen.
Ein reiner solcher Effekt ohne verbleibendes inneres ICE begründet keinen
Rez; ein äußerer Einsatz und gemischte unmittelbare Wirkungen bleiben erhalten.

Beim aktuellen Run trennt `corp.defend_servers` den physischen ICE-Eintritt
vom öffentlichen Zugriffsziel. Die Engine projiziert `accessServerOverride`
in beide PlayerViews; der AI-DTO validiert und erhält den existierenden
Server. Nach Breach gilt deren `serverId`, vorher der Override; dessen
fachliche Abwesenheit bedeutet Zugriff auf den angegriffenen Server.
Aktuelle Agendagefahr, marginaler Rez-Nutzen und konkurrierende Rezreserven
verwenden diesen Zugriff, während ICE-Kosten, Topologie und spätere
Protectionclaims am physischen Fort bleiben. Der native Archives→HQ-Fall
belegt die aktuelle Keeper-Abwehr, keinen alternativen ganzen Sieger.

Für mögliche spätere andere Eintrittspfade liefert der kanonische Factsproducer
nur öffentlich installierte, wiederverwendbare unbedingte Runner-Main-Fähigkeiten
mit genau einem Aktionspreis und einem festen öffentlichen `make_run`-Effekt.
Abweichender HQ-/R&D-Zugriff benötigt aktuelle Accessquotes und vollständig
gebundenes eigenes Inventar; fehlende Fakten bleiben unknown. Der Fact
beschreibt eine Möglichkeit, keine Zielwahrscheinlichkeit. Der bestehende
globale Defenseowner lässt sie zur exakten Install-/Fundingprüfung zu.

Die historische Fehlwahl in Paarung 739, G4 D174 betraf den Zugang zu HQ
über freies Archives. Die Data-Wall-Installationen auf HQ, Archives und
Remote 1 erhielten jeweils den Wert 18. Die KI wählte HQ. Der Runner
erreichte HQ anschließend über das öffentlich installierte Shredder Uplink
Protocol. Der gemeinsame Zugangsvergleich berücksichtigt diese Ausweichroute,
sobald Zugriffsziel, aktuelle Pfade und die Finanzierung vollständig belegt
sind.

Für einen offenen, legalen Eintritt zu einer unmittelbar siegbringenden
Zentralagenda kann eine einzelne feste Trace-ICE-Schicht den direkten
Zugriffsschutz verbessern. Dazu muss die gebundene Engine-Quote einen
Run-Stopp bei erfolgreicher Trace belegen. Im unterstützten Modern-Open-Fall
liegt die Trace-Stärke bereits ohne Corp-Gebot über der maximalen sichtbaren
Runner-Stärke nach Vorbereitung. Der Runner kann die Subroutine mit seinem
sichtbaren Rig und Budget auch nicht brechen. Der Defense-Owner berücksichtigt
den vollständigen Rezpreis sowie die bekannten Reserven an den Zentralen.
P751 G19 D134 sichert die legale Installationsroute und den ausgewählten
Defense-Step. Die Projektion reicht bis zum nächsten sichtbaren Zugriffspfad.
Spätere Informationen und neu vorbereitete Antworten öffnen eine neue Quote.

Qualitative ICE-Installationsfreigaben für zentrale Deckung, HQ-Kapazität,
projektgebundenes Staging und Score-Schutz verwenden denselben aktuellen,
instanz-, fort- und versionsgebundenen Engine-Subroutinenstand. Gedrucktes
Potenzial darf keine fehlende aktuelle Wirkung ergänzen. Explizit projizierte
bezahlte End-the-run-Potenziale bleiben für die vorhandene Fundingprüfung
erhalten. Auch die erste zentrale Schicht benötigt einen gegenwärtigen
Schutzeffekt; ein leerer Platz allein erzeugt diesen nicht. Daraus entsteht
kein Verbot einer konkret modellierten späteren Kombination: Eine weitere
äußere Installation benötigt ihren eigenen belegten Projekt- und Wirkungsvertrag.

Aktionsbasierter ICE-Rez-Support darf eine nach vollständiger aktueller,
an ICE-Instanz, Definition, Fort und StateVersion gebundener Engine-Projektion
wirkungslose Zielschicht nicht als direkte Verteidigung aktivieren. Leere
Subroutinen ohne konditionale Begegnungswirkung, bezahlte Begegnungsabwehr
oder positives Rezz-Einkommen rechtfertigen weder temporäre Entsorgung noch
Ratenschuld. Gedrucktes künftiges Potenzial und bloße Stärke ersetzen den
aktuellen Effekt nicht. Unvollständige beziehungsweise Choice-abhängige
Projektionen sind kein Beleg für Wirkungslosigkeit. Ein spekulativer Nutzen
an anderen ICE-Schichten wird damit nicht als bewiesener Schutzeffekt gewertet.
Der globale Defense-Owner dispositioniert dieselbe exakt gebundene Operation
auch ohne aktuelle eigene Route. Sein bestehender Dispositionsvertrag gilt
vor der Handentwicklung; HQ-Overflow darf die abgelehnte wirkungslose Zielwahl
nicht als Handkonversion erneut öffnen. Nützliche Rezz-Effekte behalten ihre
eigenständigen aktuellen Zweckprüfungen.

Kostenlose Rez-Operationen mit Term- oder Kludge-Countern besitzen zusätzlich
eine an die konkrete aktuelle Operation gebundene Enginequote. Sie projiziert
deren echte Counter, vorherige Zahlung und öffentliche Rez-Lifecycle-Wirkung;
eine normale kostenpflichtige variable Rez-Variante wird dabei nicht gekauft.
Insbesondere erzeugt Gatekeeper ohne zusätzliche Zahlung keine Stopproutine.
Der KI-DTO erhält die Quote einschließlich Zieldefinition und Rez-Kostenbindung.
Defense verwendet denselben aktuellen Wirkungsbeweis für seine Route und seine
globale Disposition. Widersprüchliche oder beschädigte Operationsquoten scheitern
mit strukturierter Diagnose; die normale variable Rezentscheidung bleibt separat.

Konditionale Rez-Supportkarten benötigen einen kartenspezifischen
Folgevertrag. Chester Mix darf nur gerezzt werden, wenn bereits vor dem Rezzen
genau eine produktive ICE-Installation am selben Fort feststeht, der Discount
tatsächlich Kosten spart und die globale Placement-/Rezreserve-Bewertung
positiv bleibt. Rez und Installation bilden eine `locked_sequence`. Nach dem
State-Wechsel wird die neue LegalAction über gebundene ICE-Instanz und Fort
erneut exakt materialisiert; verschwindet diese Fortsetzung, entsteht
`commitment_invalidated` statt einer anderen ICE- oder Serverroute.

Reine persistente ICE-Unterstützung benötigt nach ihrer eigenen Zahlung
weiterhin finanzierte passende ICE. Bereits gerezzte Ziele verursachen keinen
zusätzlichen Rezbedarf; ungerezzte Ziele benötigen vollständige aktuelle,
an Instanz und Server gebundene Engine-Kostenquotes. Die vom Zielprofil
geforderte Mindestzahl muss gemeinsam finanzierbar bleiben. Fehlende oder
veraltete Quotes und zusätzliche ungequotete Kosten begründen keinen
produktiven Support. Das gilt für den allgemeinen persistenten Pfad ebenso
wie für strukturierte ICE-Zielprofile und Fort-Stärke-Unterstützung.
Eigenständige Upgrade-Wirkungen behalten ihre getrennten Owner-Assessments.

Bei einem HQ-Überhang mit Agenden mindestens in Höhe des Handlimits
unterscheidet Defense für positionsgebundene ICE-Unterstützung den
verdeckten Einbau vom optionalen Rez. Ist der gemeinsame Preis mit
dem Scorebudget und dem passenden ICE vereinbar, würde aber die
Rezreserve der Zentralen aufbrauchen, darf zunächst der Einbau an
der ausgewählten bedrohten Zentrale erfolgen. Die Engine muss die
Handentlastung um eine Karte und die weiterhin ungerezzte Quelle am
genauen Ziel bestätigen. Der Einbau allein muss die aktuelle und die
mit verbleibenden Aktionen erreichbare Zentralreserve erhalten. Es gibt
keinen zusätzlichen Punktebonus und keine Zusage eines aktiven Effekts.
In der Korp-Aktionsphase prüft Defense den tatsächlichen Rez erneut
gegen die Zentralreserve. Für die Antwort im Run gilt weiter das aktuelle
Begegnungsfenster. Die Gegenproben in
`maintenance-fort-placement.native.test.ts` variieren Überhang und Budget.

Ein passives globales ICE-Support-Asset kann denselben strukturierten
Defensebedarf bereits für seine Installation in einem neuen oder vorhandenen
Remote mit freiem Asset-/Agenda-Slot nutzen.
Die Engine liefert dafür die an Quelle, Ziel und aktuellen Zustand gebundene
Post-Install-Rez-Kostenquote. Zulassung verlangt passende vorhandene ICE,
gemeinsame Finanzierung von Installation, Support-Rez und erforderlichen
Ziel-Rezs sowie den Erhalt des Scorebudgets. Die globale Wirkung gilt auch
für ICE in anderen Forts. Hat das Zielfort ICE, muss nach Installation und
Support-Rez mindestens eines davon finanzierbar bleiben. Bei höchstens
gleichen Credit- und Klickkosten für dieselbe Karte bevorzugt Defense
einen solchen Platz vor einem offenen Fort. Unter offenen Forts hat ein
freier Platz im bestehenden Fort Vorrang vor einem neuen Fort, wenn die
Wiederverwendung weder mehr Credits noch mehr Klicks kostet.
Die Prüfung vergleicht aktuelle Engine-Quotes; sie vergibt keinen Kartenbonus
und behauptet keinen garantierten Run-Schutz. Die Defense-ID bindet das
konkrete Installationsziel, damit die Signalzusammenführung keine Serverrouten
vermischt. Belegte Asset-/Agenda-Slots werden nicht projiziert oder ersetzt.
Auch ein noch leerer, aktuell für eine Agenda gebundener Score-Slot bleibt frei:
Globale Assets müssen ihre Vorbereitung überleben und dürfen nicht unmittelbar
von derselben Agenda überschrieben werden. Die vorhandene Score-Slotreservierung
gilt deshalb auch für die Defense-Platzierung. Ohne ICE hält eine bloß
aufgeschobene Installation am letzten Klick den Platz nicht frei. Ein
ausführbares Wertungsvorhaben, eine Wertung im selben Zug oder Fristdruck
erhalten die Reservierung. In einem mit ICE vorbereiteten Fort kann auch
eine aufgeschobene Installation den Platz für die Agenda reservieren.
Fehlende, veraltete oder unfinanzierte Quotes
und fehlende Ziel-ICE erzeugen keine Installationsroute. Im Folgezustand
materialisiert derselbe Defense-Owner die tatsächliche neue Rez-LegalAction
erneut; die Vorbereitung behauptet weder ein ausgeführtes Rez noch sicheren
Run-Schutz. `corp-structured-ice-support.ts` liefert beiden Phasen dieselben
Ziel- und Fundingfakten ohne Rückimport in die Discovery.

Ein terminaler Zentral-Rez-Fundingbedarf verlangt weiterhin einen wirksamen
Verbraucher. Vollständig und aktuell gequotetes reines ETR-ICE, das ein öffentlich
installierter Breaker bereits ohne Pumpen, Zahlung oder Nebenfolge vollständig
bricht, erzeugt keine harte Finanzierungsreserve. Zusatzsteuer, weitere Effekte,
unzureichende Stärke oder unbekannte Quotes erfüllen diesen Ausschlussnachweis
nicht. Ein unabhängiger dringlicher Bedarf nach besserem Schutz bleibt bestehen.

Am letzten Rez-Fenster eines regulären Zentralzugriffs prüft
`corp.defend_servers` den bedingungslosen Zugriffseffekt einer installierten
Root-Karte. Ein Rez zur Verringerung der gespeicherten Zugriffskarten benötigt
einen aktuell bedrohten Agenda-Bestand und mindestens einen ungeschützten
Platz in der HQ- oder R&D-Zugriffsquote. Bereits aktive Reduktionen zählen
zur Deckung. Die bestehende Score-Reserve gilt auch für diesen Rez.
Der öffentliche Runursprung muss einen regulären Zugriff belegen.
Zugriffsersatz und unbekannte Kartenwirkungen begründen keine Ausgabe.
Die Gegenproben stehen in `central-access-reduction-rez.test.ts`.

Gemeinsame Hint-Begriffe rechtfertigen keine gemeinsame Rez-Heuristik.
Dr. Dreff wird nur im letzten relevanten Begegnungsfenster desselben Forts
produktiv, wenn sichtbares HQ-ICE unter seinem eigenen Halb-Rez-Kostenvertrag
bezahlbar ist. Jenny Jett besitzt einen getrennten Vertrag: aktueller Run am
eigenen Fort sowie Finanzierung ihrer Rez-Kosten und der aktuellen
fortabhängigen ICE-Installationskosten. Dr.-Dreff-Kostenregeln dürfen nicht
auf Jenny übertragen werden; weitere Karten derselben groben Effektfamilie
benötigen ebenfalls ein eigenes Modell.

Die nachfolgende temporäre HQ-ICE-Choice bleibt an
`corp.defend_servers` gebunden. Der gemeinsame Engine-Choice-Vertrag
identifiziert die Fähigkeit über ihren mechanischen Typ. Bekanntheit,
passende Kartendefinition und gerezzte Quellinstanz werden am aktuellen Fort
geprüft. Die Defense-Instanz wird aus der kanonischen Portfolioidentität
abgeleitet.
Defense und Payload-Erzeugung prüfen denselben Choice-Vertrag. Aktueller
Timingpunkt, StateVersion, Quellinstanz und auswählbare Options-IDs müssen
mit dem LegalAction-Angebot übereinstimmen. Die private Engine-Choice benennt
den Server, auf dem der Run als erfolgreich zählt. Dort muss ihre gerezzte
Quelle liegen. Die Herkunft des Runs und die Breakquote der temporären
Begegnung sind an den physischen Run gebunden. Bei Private LDL Access kann
die Begegnung auf HQ stattfinden, während Dr. Dreff in R&D auslöst.
Der native Nachweis steht in `corp-dreff-visible-budget.test.ts`.
Der Plan übernimmt die ICE-Option oder das auswählbare Decline erst nach dieser Prüfung.
Bei einer exponierten eigenen Agenda am tatsächlichen Zugriffsziel und
mehreren vollständig quotierten produktiven Optionen vergleicht derselbe
Owner die aktuelle sichtbare Runner-Breakantwort. Die
Engine liefert dafür eine Corp-private Quote mit Karteninstanz, Fort, Run
und StateVersion; sie berücksichtigt das installierte sichtbare Rig und
aktuell verwendbare Run-Credits. Eine Option außerhalb dieser finanzierten
Breakantwort steht vor einer bereits bezahlbar brechbaren Option. Innerhalb
derselben Wirkungsklasse bleibt die bestehende Reihenfolge nach Halb-Rezkosten
erhalten. Fehlt eine erforderliche Quote oder passt ihre Bindung nicht, scheitert
dieser Vergleich sichtbar.

Neben reinen Run-Ende-Subroutinen umfasst der Vergleich einzelne feste
Run-Ende- oder Tag-Traces ohne zusätzliche Encountermechaniken. Die Engine
trennt deren Wirkung ausdrücklich. Nur im offenen Traceprofil kann sie einen
Run-Ende-Trace bei Corp-Gebot null gegen das vollständige sichtbare
Runner-Link-/Zahlungsmaximum und die tatsächliche Breakantwort als sicheren
Stopp ausweisen. Ein Tag-Trace ist kein Run-Ende; eine brechbare Tag-Option
ersetzt diesen aktuellen Agenda-Schutz nicht. Blind-Profile, unbekannte
öffentliche Supportantworten, andere Schäden und zusätzliche Mechaniken
erhalten keine solche Garantie und behalten die qualitative Auswahl.
Die Quote behauptet
keine Abwehr aller möglichen Sonderfähigkeiten des Runners. Zusätzliche
Kosten vor dem Encounter und nicht vollständig quotierte Folgen tragen
keinen Break-Dominanznachweis. `corp-dreff-visible-budget.test.ts` prüft die
Engine-Choice durch den KI-DTO, Budgetgrenzen, Run-Credits, Bindungsfehler,
Sichtbarkeit und Replay. Die Kontrollfälle halten außerdem die bestehende
risikobegrenzte BBS-Bewertung und Score-Konversion vor zusätzlichem Einkommen
fest; ein pauschaler neuer Economy- oder Score-Bonus folgt daraus nicht.

Positionsabhängige Stärke und Subroutinen gehören bereits zur vollständigen
aktuellen Engine-Projektion. Der `relativeIce`-Deskriptor ist deshalb keine
zusätzliche, außerhalb dieser Quote wirksame Encountermechanik. Eine leere
temporäre Begegnung ohne sonstige Wirkung erhält keine produktive Zulassung.
Die nativen Kontrollzustände und ihre Budget-, Profil-, Bindungs- und
Decline-Gegenproben liegen in `meta498-temporary-encounter-defense.test.ts`.
Eine vollständig gequotete kostenlose Vollbreakantwort liefert weder
Zugriffsschutz noch aktuelle Runnerkosten. Solche Optionen werden vor dem
Kostenvergleich ausgeschlossen, auch bei nur einem ICE-Angebot oder einem
Fort ohne Agenda. Bleibt keine Option mit aktuellem Nutzen, bindet derselbe
Owner ausdrücklich die vorhandene Decline-Option. Fehlende oder veraltete
Quotes bleiben ein Bindungsfehler; unmodellierte zusätzliche Wirkungen werden
nicht als kostenlos brechbar behandelt.

Programmzerstörungs-Choices aus ICE-Subroutinen gehören ebenfalls zu
`corp.defend_servers`. `program-trash-signal.ts` bindet das Ziel vor der
TurnPlanner-Routenwahl an Action, Choice, Fort, Encounter beziehungsweise Trace
und StateVersion. Der Ursprung unterscheidet explizit Encounter-Run-ID von
Trace-ID. Bei `trace_success_program_trash` hat die Engine den Run bereits
beendet; die aktuelle öffentliche Trace-Fortsetzung samt Quelle und exakter
Subroutine ist die Bindungsautorität. Sie benötigt keinen künstlich erhaltenen
Run. Fehlende oder abweichende Trace-, Quellen-, Options- oder Statebindungen
scheitern weiterhin fail-closed. Frisch erzeugte Engine-Fenster beider
Trace-Profile und ihre Replays in `baseline-trace-program-trash.test.ts`
sichern diesen Pfad. Der Payload-Resolver liest nur diese Bindung; die einzelne
Resolve-Action macht
die fachliche Zielwahl nicht zu einer automatischen Engine-Fensterentscheidung.

`program-trash-coverage.ts` vergleicht pro bereits gerezztem, bekanntem ICE
die vorhandene sichtbare Runner-Antwort vor und nach Entfernung jedes legalen
Programmziels. Es verwendet den bestehenden Run-Pfaddienst mit Engine-Quotes,
dem aktuellen Runner-Creditbestand, sichtbaren Breaker-Creditpools, dem
veröffentlichten Trace-Profil und den Root-Modifikatoren des jeweiligen Forts. Neu unbezahlbare Antworten stehen
vor bloß verteuerten Antworten; bei gleicher Wirkung entscheiden wie bisher
Breaker-Rolle, Counter, Installationskosten und Speicherbedarf, zuletzt die
Options-ID. Die Breaker-Rolle stammt exakt aus dem kompilierten Hint
`icebreaker`; `icebreaker_support` bezeichnet Unterstützung und erhält diesen
Vorrang nicht. Anders benannte Rollenfragmente ersetzen diesen aktuellen
Quellvertrag nicht. Redundante und universelle Breaker bleiben im Vergleich
enthalten.

Programmtrash-Choices fordern über `runnerProgramTrashProjection` eine
optionengebundene Engine-Projektion an. `runnerProgramTrashQuote` in der
Actor-View bindet Choice, Quelle, Options-ID, Ziel und StateVersion. Ihre
Annahme ist ausdrücklich `after_program_removal_before_followup`: erfolgreicher
Trash eines einzelnen Ziels einschließlich gehosteter Programme, ohne eine
Verhinderung oder spätere Wirkung vorwegzunehmen. Projektion und Ausführung
verwenden denselben `state/runner-program-trash.ts`-Mutationsowner. Danach
werden verbleibendes Rig, Fort-Roots und die Runquotes der bereits gerezzten
ICE neu abgeleitet. Die KI übernimmt keine rigabhängige Stärkeformel und
verwendet keine Quote des vorherigen Zustands als Nachherbeweis.

Bei gleicher bezahlbarer ICE-Abdeckung und gleichen Zusatzkosten bewertet
Defense den Materialverlust aller Programme, die im vollständig projizierten
Rig fehlen. So zählt ein Host einschließlich seiner tatsächlich verlorenen
Gäste. Ein leerer Host erhält keinen Bonus. Bei unbekannter Projektion
vergleicht Defense nur die sichtbaren direkten Ziele.

DTO und Coverage-Vergleich prüfen die aktuelle Bindung und Boardidentitäten.
Nicht vollständig offene installierte Runnerzustände erhalten ausdrücklich
`unknown`; dieser Status enthält keine numerisch behaupteten Verluste. Dann
bleibt die Zielbewertung im selben Fachplan bei den nachweisbaren öffentlichen
Kartenwerten und kennzeichnet die unbekannte Abdeckungswirkung. Fehlende,
veraltete oder widersprüchliche Projektionen scheitern geschlossen. Ambush
verwendet denselben Vergleich für seine Programmtrash-Ziele, ohne die
Defense-Ownership für ICE-Entscheidungen zu übernehmen.

`tests/maintenance-window/fort-strength-relay/program-trash-projection.native.test.ts`
prüft den nativen Tausendfüßler-Gegenfall: Codeslinger-Trash senkt die Stärke
von 3 auf 2, Fencer kann mit vier Credits weiter beide Subroutinen brechen.
Eine zweite Schwellen-/Betragskombination, rekursiver Host-Trash, verborgener
installierter Zustand, manipulierte Bindungen, unveränderter Ausgangszustand,
Defense-Step und tatsächliche Ausführung samt Replay sichern die generische
Projektion ab. Einzelzielprojektionen behaupten keinen kombinierten Beweis
für mehrere gleichzeitig gewählte Ziele.

Bereits vorher blockierte ICE erzeugen keinen zusätzlichen Abdeckungsverlust.
Unbekannte oder ungerezzte ICE und ausdrücklich bedingte Sonderpfade tragen
keinen solchen Nachweis. Fehlende oder widersprüchliche Quotes für bekannte,
gerezzte ICE scheitern strukturiert. Dies ist ein Vergleich einzelner aktueller
ICE-Antworten, keine Garantie für den gesamten Run oder künftige Runnerzüge;
verdeckte Runnerkarten werden nicht einbezogen. Die Engine-Fälle in
`corp-program-trash-coverage.test.ts` prüfen Zielwirkung, Ersatzbreaker,
Grenzen, Defense-Ownership, Choice-Bindung und deterministisches Replay.

Gezielte permanente Breaker-Stärkemarker gehören mit der Phase
`resolve_breaker_counter` ebenfalls zu `corp.defend_servers`. Der Fachowner
bindet Betrag aus dem kompilierten Semantikprofil, aktuelle Engine-Subroutine,
Run, Quelle, Choice, Zieloption und StateVersion vor der Zugrestsuche. Die
begrenzte Bewertung öffentlicher aktueller Kartenwerte behauptet keinen
hypothetischen Abdeckungsverlust; Stärke und Pumpkosten kommen weiterhin aus
der Engine. Native Installation, Rezzen, unterschiedliche Zielbewertungen und
Ausführung führt der [gemeinsame Marker-Vertrag](../card-rules/icebreaker-strength-counters.md).

Hardwarezerstörung nach einem erfolgreichen ICE-Trace bleibt auch nach dem
Run-Ende bei `corp.defend_servers`. `trace-hardware-trash-choice-facts.ts`
prüft den nativen Trace-Ursprung, den expliziten aktuellen Rezstatus, das
öffentliche Runner-Bid-Event und den vollständigen legalen Hardware-Zielsatz.
Die Korp-KI übernimmt aus `traceHardware` im Schritt `choose` nur die
öffentlichen Angaben zu Trace, Run, Fort, ICE-Definition, Subroutine und
Schadensbetrag. Defense gleicht sie mit dem Auswahlfenster, dem eigenen
ICE und der aktuellen Engine-Quote ab. Bei gleichzeitiger Gutschrift durch
Tokyo-Chiba Infighting kann die allgemeine `sourceDefinitionId` zum
Geldgewinn gehören. Für die Hardware-Auswahl ist der eigene Trace-Beleg
erforderlich.
Weiterhin gerezztes Quell-ICE benötigt seine aktuelle `effectiveRunQuote`;
bereits durch Olivia derezztes Quell-ICE benötigt die vollständige aktuelle,
an Quelle, Fort und StateVersion gebundene Post-Rez-Engine-Quote. Eine
hypothetische Post-Rez-Projektion ersetzt keine fehlende aktuelle Runquote.
Fehlender Rezstatus, falsche Quelle oder unvollständige Effektdaten scheitern
strukturiert. Die drei realen Quellforts und tatsächlichen Engine-Folgen in
`meta-510-agenda-and-trace.test.ts` ergänzen den Derez-Gegenfall.
`trace-hardware-trash-signal.ts` bewertet nur bekannte installierte Hardware
nach öffentlichen Countern und Installationskosten; die Options-ID entscheidet
Gleichstände. Der gewählte Defense-Step bindet Action, Choice, Ziel, Trace und
StateVersion. Der Payload-Resolver übernimmt ausschließlich dieses Ziel und
scheitert bei veralteten oder beschädigten Bindungen. Auch ein einziges
verbleibendes Ziel behält diese Domain-Ownership. Der unveränderte native
Checkpoint und die Gegenproben in `meta-474-trace-hardware-trash.test.ts`
prüfen diesen Pfad einschließlich Run-Ende, Derezzing und Zielbindung.

Auch das anschließende ICE-Lifecycle-Fenster gehört diesem Owner. Die Engine
liefert in jeder Post-Pass-LegalAction das exakte boolesche Fact
`postPassIceTrashedUnlessReturned`. Temporäres Encounter-ICE würde bei
Bezahlen oder Liegenlassen durch das Encounter-Cleanup getrasht; die kostenlose
HQ-Rückkehr erhält dagegen die Karte. Die Bewertung in
`corp/defense/post-pass-ice-lifecycle.ts` unterscheidet diesen Fall von
dauerhaft installiertem Schutz. Fehlt das Fact, scheitert die Bewertung
strukturiert statt normalen Installationsschutz anzunehmen. Die bestehende
StateVersion-, Quell- und Serverbindung des Defense-Plans bleibt erforderlich.

Die Engine liefert zu jedem angebotenen HQ-ICE die effektiven
Subroutinentypen seines temporären Encounters und kennzeichnet zusätzliche
mechanische Effektfamilien. Die AI-DTO erhält diese privaten Choice-Facts.
Installations- und Rez-Lifecycle-Hooks zählen bei dieser weder installierten
noch gerezzten ICE nicht als zusätzliche Begegnungswirkung. Insbesondere
macht Coyotes Rez-Einkommen seine reine Folgestärke-Subroutine hier nicht
produktiv; der Defense-Owner erhält dafür keinen künstlichen Nutzen.
Der Defense-Owner verwirft ausschließlich Optionen ohne aktuelle Wirkung:
Leere oder reine Zukunfts-Subroutinen ohne zusätzliche Mechanik können nach
dem letzten ICE nichts mehr bewirken. Sind alle Optionen so eingeordnet,
bindet der Owner die legale `decline`-Option. Gemischter sofortiger Schaden,
ETR und zusätzliche Mechaniken bleiben bewertbar. Fehlende Facts scheitern
strukturiert; der Payload-Resolver vervollständigt nur die gewählte Option.

Öffentlich aufgelöste Breaksperren werden getrennt als
`nextEncounterNoBreakSubroutines` und `noBreakSubroutinesActive` von der Engine
in die PlayerView und AI-DTO projiziert. Die gemeinsame sichtbare
Schadensbewertung darf beim exakt betroffenen nächsten beziehungsweise
aktuellen ICE keinen verbotenen Break als Schadensvermeidung anrechnen.
Der bestehende `runner.convert_run_window`-Owner bindet bei tödlichem Schaden
die vorhandene Jack-out-Action. Eine noch nicht verbrauchte nächste Sperre
wird weder auf das aktuelle ICE noch auf ein Engine-zertifiziertes Auto-Pass
übertragen; echte Schadensprävention bleibt unabhängig wirksam.

#### Ownership zwischen Score, Remote und Defense

| Verantwortung                                                                                             | fachlicher Owner                              |
| --------------------------------------------------------------------------------------------------------- | --------------------------------------------- |
| Agendaquelle, Install/Advance/Score und Scoredeadline                                                     | `corp.score_agenda`                           |
| langfristige Nutzbarkeit und Wiederverwendung eines Remotes                                               | `corp.establish_scoring_remote`               |
| globale ICE-Allokation, ICE-Installation, Schutzbewertung, Rez-Entscheidung und allgemeine Central-Floors | `corp.defend_servers`                         |
| konkrete Härtung für einen Score- oder Remote-Parent                                                      | typisierter Defense-Supportbedarf des Parents |
| einmalige Opening-Basis ohne bestehendes Zielprojekt                                                      | `corp.opening_and_board_foundation`           |

Eine ICE-Installation kann mehreren Plänen nutzen, besitzt aber immer
`corp.defend_servers` als ausführenden fachlichen Owner. Score-, Remote- und
Opening-Pläne veröffentlichen dafür typisierte Schutzbedarfe; sie
installieren ICE nicht selbst. Mehrplannutzen bleibt ein weicher
Allokationsbeitrag innerhalb des globalen Verteidigungsplans und kein
separates Ownership- oder Override-Recht.

Ein spekulativer Basisdraw für die terminale Zentralverteidigung weicht
einer gebundenen Auszahlung aus einer bereits installierten, aktuell
kostenlos rezzbaren Creditbank. Das gilt, wenn die vollständige
Auszahlungsfolge sämtliche verbleibenden Aktionen benötigt und genau
der gequotete Rez einer vorhandenen ICE-Instanz den sichtbaren Zugriff
vor dem nächsten Runner-Zug schließen kann. Defense bindet den zentralen
Bedarf, Economy behält seine Ausführungsroute und Hand verwendet den
Beleg in der Draw-Zulassung. Der kostenlose Rez öffnet den Pool. Die
Draw-Zulassung konsumiert auch die anschließend neu belegte
Auszahlungsroute, sofern sie dieselbe Reserve innerhalb des Zuges
erreicht und keine R&D-Karte verbraucht. Jede Auszahlung benötigt
ihre eigene neu erzeugte LegalAction.
Paarung 942/R2/G11 belegt die bezahlte Vier-Credit-Reserve und den dadurch
erhaltenen Pflichtdraw vor der entscheidenden Wertung.

## 5. `corp.respond_to_virus_pressure`

Der vertikale Owner liegt in `packages/ai/src/corp/virus-pressure/`:
`virus-pressure-signals.ts` bildet den sichtbaren Druck,
`corp-purge-impact.ts` bewertet aktive Counter, wiederkehrenden Aktionsverlust
und Purge-Kosten, `virus-pressure-plan-module.ts` verantwortet Entdeckung,
Bewertung und Materialisierung. Die Live-Runtime ruft die Signalbildung auf;
die Registry registriert die Factory. Gemeinsame taktische Planstandards liegen
in `plans/corp-tactical-module-support.ts`. Sichtbare zentrale Druck- und
Pflichtzieh-Fakten bleiben gemeinsam nutzbare Eingaben der Purge-Bewertung.
Der Owner erfasst die sichtbaren Marker für die benötigten Bereiche
einmal pro Entscheidung. Gemeinsame Virus-Pools lassen sich ohne Scan der
installierten Karten auswerten. Die übrigen Angebote greifen auf die
Fakten für den Basis-Purge, die Korp, ein Fort oder ein einzelnes ICE zu.
Entdeckung, Bewertung und Materialisierung teilen die Zuordnung der
Purge-Kandidaten nach Action-ID. Der ICE-Bonus
verwendet wirksame Engine-Subroutinen aus der aktuellen oder gebundenen
Post-Rez-Quote. Überlastetes ICE mit leerer Quote erhält keinen Bonus.

Counter unter ihrer aktiven Wirkungsschwelle erhöhen weder den sichtbaren
Druck noch den materiellen Purge-Wert. Crumble benötigt wie Garbage,
Highlighter und Cascade mindestens zwei Counter; ein einzelner Vienna-Counter
ist bereits aktiv. Insbesondere darf Crumble mit einem Counter neben Vienna
mit einem Counter keine positive Purge-Zulassung erzeugen. Pox und Fait
Accompli bilden pro Fort und Markerart getrennte vollständige Paare. Die
Purge-Bewertung verwendet dieselbe Paarzählung wie die Installationskosten
und die Agenda-Schwierigkeit der Engine. Insbesondere erzeugen je ein
Pox- und ein Fait-Marker gemeinsam keine aktive Wirkung.

Signalbildung und materieller Purge-Wert verwenden für gemeinsame
Corp-Counterpools denselben statischen Engine-Fact
`runnerVirusCounterEffectThreshold`. Dessen Minimum stammt aus der aktuellen
CardSpec-Mechanik: explizite Schwelle, Countergruppe oder positive
Per-Counter-Formel. Insbesondere wirkt Thought erst ab drei Countern.
Fehlende oder mehrdeutige Mechaniken erhalten keinen pauschalen Wert eins.
Die Schwelle belegt eine mögliche Wirkung, noch keinen künftigen Trigger
oder sicheren Ertrag. Der Trash des ursprünglichen Virusprogramms löscht
gemeinsame Counter nicht; maßgeblich bleibt der tatsächliche globale
Engine-Dispatcher.

Für verbrauchbare zentrale Counter aus einer aktivierten Konversion liefert
`quoteConvertibleCentralCounterAmount` die aus allen Zentralpools bezahlbare Menge
pro Countertyp. Socket-Counter werden wirksam, sobald das öffentlich installierte
Quellprogramm und die vollständige Finanzierung aus allen erforderlichen
Zentralpools sichtbar vorliegen. Einzelne Socket-Counter und unvollständige
Gruppen zählen für den aktuellen Purge-Wert als Vorbereitung. Bereits erzeugte
Pipe-Counter bleiben ein eigener Effekt des gemeinsamen Corp-Pools.

**Klasse:** `urgent_response` oder `bounded_sequence`
**Rolle:** Vordergrund/Urgent Response
**Status:** registrierter produktiver Owner; Fähigkeitsgrenzen siehe Einstieg.

Verantwortung:

- sichtbare Virusbedrohung und erwartete nächste Konversion bewerten;
- Regelkosten und Opportunity Cost eines Purges bestimmen;
- eingeschränkte oder aufgegebene Action Capacity korrekt reservieren;
- Purge gegen Score, Remote-Härtung, Economy und Terminalpfade vergleichen;
- nach Wirkung zum vorherigen Root-Foreground zurückkehren.

Die alternative Operation mit lokalem Purge und Draw bindet ihren Modus
und genau einen Ort bereits in der LegalAction. Der Virus-Owner bewertet nur
die dort tatsächlich betroffenen sichtbaren Marker; fremde Orte und der
alternative HQ-Nachschub erzeugen keinen Purge-Wert. Ein ausführbarer
Virusplan zählt auch bei einem anschließenden Draw als dessen exakter Owner.
Auch eine Ablehnung wegen der Pflichtziehreserve bleibt diesem Owner
zugeordnet; sie darf keine widersprüchliche Hand-Owner-Disposition erzeugen.
Die Engine-Quote erhält Operationsverbrauch, Draw und verbleibenden Deckbestand.

Der Purge folgt der aktuellen Engine-LegalAction samt Action-Debt-Quote.
Der Basis-Purge und der Runner-Virus-Purge erhalten pro aktueller
LegalAction einen eigenen Beleg mit StateVersion, Kosten, Counterbereich
und Nutzen. Der Basis-Purge entfernt und bewertet die sichtbaren betroffenen
Karten- und Servercounter sowie die gemeinsamen Corp- und Serverpools der
Runner-Viren. Der Runner-Virus-Purge beschränkt sich auf diese gemeinsamen
Pools. Beide globalen Purges verwenden für dieselben Poolverluste dieselben
aktiven Schwellen, wiederkehrenden Aktionsverluste und betroffenen Zugriffe;
auch die verbleibende Pflichtziehrate berücksichtigt die tatsächlich
entfernten Virus-Draws. Kosten und Aktionsschuld bleiben pro LegalAction
getrennt. Owner-Erkennung, Disposition
und Materialisierung verwenden nur die Aktion des jeweiligen Signals.
Das Modul erzeugt keine eigene Purge-Legalität. Die Nutzenbewertung trennt
Counter-Zahl von Effekt: Ein einzelner Pipe-Counter verursacht bereits
wiederkehrenden Aktionsverlust. Dessen Beseitigung wird gegen die Purge-Kosten
über einen begrenzten Horizont von höchstens vier verbleibenden Corp-Zügen
bewertet; die bekannte Pflichtziehrate begrenzt den Horizont zusätzlich.
Ein positiver dauerhafter Aktionsverlust wird dem bestehenden Virus-Owner als
kritischer Druck gemeldet. Sofortige Score-Konversion und eine zu kurze
Restlaufzeit bleiben Gegenargumente, ohne den Counter als wirkungslos zu
klassifizieren. Das Signal trägt den aus diesen Folgen berechneten
Wirkungswert bis zur Planbewertung in der bestehenden Defense-Dimension.
Der Planvergleich verwendet den Wirkungswert in der Nutzenskala des
Zugplaners. Dadurch entscheidet bei gleich teuren Ortsvarianten der
nachgewiesene Nutzen der jeweiligen Entfernung.

Stehen beide Seiten einen Punkt vor dem Sieg und bleiben höchstens zwei
Pflichtdraws, prüft der Owner einen reinen Highlighter-Purge vor dem
Übertrag der Aktionsschuld. Ist das bekannte R&D vollständig gerezzt
und nach verfügbaren öffentlichen Breakern und Vorbereitungscredits
geschlossen, entfällt der positive Wert dieses Purges im aktuellen
Fenster. Damit können die Aktionen des nächsten Wertungszuges erhalten
bleiben. Offene oder unvollständig gequotete Pfade behalten die bisherige
Bewertung. Paarung 933/R1/G4 belegt die drei abgegebenen Aktionen,
den verhinderten Score und den Siegerwechsel im Originalseed.

Bei reinem Thought-Druck schützt der Owner einen kurzen Wertungshorizont
auch an erreichbarem R&D. Der Purge nimmt dem Runner die Information über
die oberste Karte. Laufweg und Pflichtziehhorizont hängen weiter vom
Spielstand ab. Vor höchstens zwei Pflichtdraws verliert dieser Purge
seinen positiven Wert, wenn der Runner am Matchpoint steht, die Kosten
in den nächsten Corp-Zug reichen und eine aktuell angebotene
Remote-Installation eine siegfähige Agenda aus HQ binden kann. Die
LegalAction belegt den Einstieg. Schutz und tatsächliche Wertung bleiben
beim Score-Owner. Paarung 934/R2/G17 belegt das verlorene Wertungsfenster
und zwei ausgeführte Alternativen (SP-936).

Der Rettungsnachweis vergleicht den R&D-Bestand vor und nach der Aktion
jeweils mit dem Bruttobedarf der nächsten Pflichtziehung vor einer
Rückführung. Ein globaler Purge entfernt nur die gequotete Virus-Ziehpflicht,
die unter allen aktuellen Erhaltungsoptionen entfällt. Der Engine-Fact
`quoteCorpGlobalPurgeMandatoryGrossDraw` verwendet dazu dieselben
Erhaltungsquellen und dieselbe Kapazität wie die Runner-Choice. Er berücksichtigt
den größten tatsächlich erhaltbaren Virus-Ziehbedarf und den unveränderten
Ziehersatz. Weitere Veränderungen im folgenden Runner-Zug liegen außerhalb
der Quote.

Beim Bereinigen der gemeinsamen Zähler wirkt die Entfernung sofort.
Für den Einstieg führt `actionCapacityMinimumAvailableActions`. Die gesamte
Aktionsschuld bleibt als Preis erhalten. Ein Rest kann nach der nächsten
Pflichtziehung fällig sein. Passt der gequotete Bruttobedarf in R&D, schützt
der Zugplaner spätestens am letzten möglichen Einstieg die Rettung als P2.
Eine validierte P1-Linie kann das Spiel vor der Ziehfrist beenden.

Ist noch ein Klick übrig, kann `corp.score_agenda` den letzten Fortschritt
vorziehen. Die private Engine-Projektion muss nach dem Bezahlen den gemeinsamen
Purge und die kostenlose Wertung genau dieser Agenda anbieten. Der belegte
Bruttobedarf nach der Bereinigung muss auch dann gedeckt sein. Der Zugplaner
bewertet die Lage nach jeder Aktion neu. Eine legale kostenlose Wertung
bleibt auch bei null Klicks erreichbar.

### Virusdruck im freien Vergleich

Die [Fachauskunft](../../../packages/ai/src/corp/virus-pressure/virus-outlook.ts)
verwendet dieselben sichtbaren Zähler und Engine-Quoten wie Oldboy.
`purgeUseful`, `critical` und der lokale Nutzen steuern dessen Empfehlung.
Maestro erhält für jede ausführbare Alternative den Ausgangsbestand,
die aktuell wirksamen Marker, wiederkehrende Klickverluste, den Bruttobedarf
vor der nächsten Pflichtziehung und die erreichbaren Wertungsfenster.
Ein anderer Einstieg lässt die Bereinigung zunächst aus. Die Auskunft
umfasst dabei auch Wege ohne eigene Empfehlung des Moduls.

Der Basisweg, die Entfernung gemeinsamer Zähler, die lokale Operation,
die Einzelentfernung und deren Finanzierung haben getrennte Kosten und
Ziele. Für beide globalen Wege bezeichnet der Ziehbedarf nach der Aktion
die Obergrenze bei bestmöglicher Erhaltung durch den Runner. Für einen
bezahlten Weg trennt die Auskunft den ersten Schritt vom Gesamtpreis,
prüft die fällige Zahlung und weist die Deckung nach der belegten Folge
aus. Die sichtbare Verringerung um eine Karte allein belegt keine Rettung.
`hasVirusDrawRescue` liefert den gemeinsamen Nachweis für die Dringlichkeit,
die Erklärung der Priorität und den [Zugvergleich](turn-campaign-planner.md#fachgrößen-im-freien-vergleich-von-maestro).

Bei *Medienbereinigung auf die Schnelle* gibt die
[Engine](../../../packages/engine/src/game/play/corp-selective-virus-removal.ts)
in beiden Zeitfenstern an, um wie viele Karten die Korp den Bruttobedarf
mit ihrer eigenen Auswahl höchstens senken kann. Deckt die reguläre
Operation einen aktuellen Fehlbetrag vollständig, liegt der Auftrag
beim Virusmodul. Das letzte Eingriffsfenster ist geschützt. Der Effekt
tritt erst durch die folgende Auswahl ein. Der Ausführer bevorzugt dort
die größte tatsächliche Entlastung vor dem Pflichtziehen. Die
[Verteidigung](../../../packages/ai/src/corp/defense/selective-virus-removal.ts)
behält die übrigen regulären Einsätze. Die eigenständige Entscheidung
über den Aufpreis am Zugbeginn bleibt dem Regelfenster zugeordnet.

### Gezielte Entfernung, Finanzierung und Wertung

[`quoteCorpVirusRemovals`](../../../packages/engine/src/game/view/corp-virus-removal-quote.ts)
prüft auf einer isolierten Folge legaler Aktionen den Bruttobedarf nach
bezahlten Einzelentfernungen. Jede Wiederholung benötigt dieselbe aktive
Quelle, Fähigkeit, Zielgruppe und denselben Preis bei passendem neuen
Zählerstand. Die Folge bricht bei unaufgelösten Wahlen, neuer privater
Information oder fehlendem Anschluss ab. Reicht das Geld noch nicht,
prüft die Engine im selben Zug verfügbare Grundaktionen mit genau einem
frei nutzbaren Credit pro Klick. Andere Einnahmen und hypothetische
Installationen sind durch diesen Nachweis nicht gedeckt.

Die private Corporation-Eingabe übernimmt mit `CorpVirusRemovalQuote`
nur den aktuellen Einstieg, seine Bindungen, den Preis, die Anzahl
nötiger Aktivierungen und die belegte Wirkung. Bei einem Fehlbetrag
liefert das Virusmodul den P2-Bedarf. `corp.economy` bietet die konkrete
Grundaktion mit Verweis auf denselben Hauptplan an. Nach jedem Schritt
gilt die aktuelle Eingabe. `drawRoute` bezeichnet den vollständigen
Rettungsweg. `removesMandatoryDrawShortfall` gilt erst für die Aktion,
die das Defizit unmittelbar beseitigt.

Vor der Freigabe einer bezahlten Einzelentfernung prüft das Virusmodul die
frei verfügbaren Credits gegen die fällige Pflichtzahlung. Verschärft der
Preis die Unterdeckung, bleibt die Entfernung mit dem Grund
`virus_removal_spends_mandatory_payment` ausgeschlossen. Sie darf den
regulären Zugabschluss nicht verdrängen. Eine Ausnahme gilt für den
belegten sofortigen Sieg vor Fälligkeit. Die Zugplanung bindet den Nachweis
an denselben Plan, dieselbe Aktion und dieselbe Zustandsversion. Der
Prioritätsrang allein genügt dafür nicht.

Für einen Fort-Zähler muss die Entfernung genau eine neue Wertung
in diesem Fort eröffnen. Die Engine prüft deren tatsächlichen Ausgang.
[Die Wertungsplanung](../../../packages/ai/src/corp/score/score-after-removal.ts)
prüft zusätzlich die projizierte Agenda und ihre Wertungsfrist.
Der Einstieg erhält bei sofortigem Sieg P1, bei einer gedeckten
nicht spielentscheidenden Wertung P3. Die Wertung selbst liegt weiter
bei `corp.score_agenda`. Keine projizierte Folgeaktion wird ausgeführt.
[Die gezielten Tests](../../../packages/ai/src/corp/virus-pressure/virus-rescue.native.test.ts)
prüfen beide Bots, die Zuggrenze und das Replay.

### Nachherhorizont bei lokalem Purge mit Draw

`CorpZoneTransitionProjection` führt neben Verbrauch und Rückführung die
verbindlichen Zählfakten `mandatoryBaseDrawCountAfter`,
`mandatoryGrossDrawCountAfter` und `mandatoryVirusDrawCountAfter`. Sie stammen aus der kanonischen
Pflichtdraw-Ableitung nach den vorausgehenden deterministischen Effekten.
Die Engine ermittelt die Fort- und ICE-Positionen beim Erfassen der
Purge-Orte. Fort- und ICE-Purges teilen dieselbe count-only Ziehquote. Für den
Purge auf der Korp entfernt derselbe Counter-Owner die Marker auf einer
isolierten Kopie des gemeinsamen Virus-Pools und leitet daraus die
Pflichtziehung neu ab. Die Berechnung verwendet die gemeinsamen Engine-Fakten
für gescorte Agenden und Ziehersatz. Für jedes Angebot bindet die Engine die
Zahlen an Quelle, Modus, Action-ID und StateVersion. Der positive
AI-DTO-/Faktenpfad übernimmt diese Felder.

Virusbewertung und gemeinsame Draw-Ablehnung konsumieren dieselbe aktuelle
Zonenquote. Ein lokaler Purge erhält `removesMandatoryDrawShortfall`, wenn
sein bezahlbarer Effekt die aktuelle Pflichtziehfrist tatsächlich beseitigt
und der Bestand nach dem Draw den vollständigen Bruttobedarf deckt. Dieser
belegte Survival-Bedarf darf den optionalen Dreikartenpuffer überstimmen.
Unmittelbarer Deckverlust und unzureichende oder unbekannte Nachherfakten
bleiben geschlossen. Die lokale Operation löst keine Erhaltungswahl für
ausgesetzte Aktionen aus.
Fremde Orte beseitigen keine unberührten Korp-Marker. Die Erholungshorizonte
berücksichtigen ebenfalls Nachherbestand und Nachherziehrate.

Die Zugrestplanung bindet die Fristpriorität an den Rettungsbedarf. Gibt es
für eine alle Restaktionen benötigende Reinigung eine günstigere aktuelle
Rettungsroute, erhält diese dieselbe Priorität. Ein teurer globaler Purge wird
dadurch nicht allein aufgrund seines höheren Aktionsbedarfs bevorzugt.

Die reguläre Regression
`packages/ai/src/corp/virus-pressure/local-purge-draw-horizon.native.test.ts`
sichert Einmal durchwischen 684 mit einer und drei Restaktionen, drei und vier
Karten, Korp-/Fort-/ICE-Orten, unzureichendem Vorrat, fehlenden Pflichtfeldern,
Kosten, Plan-/Step-/Route und Replay. Native Gegenfälle prüfen die
Bruttoziehung mit Strategic Planning Group, einen globalen Rettungsweg
gegenüber einem tödlichen lokalen Draw sowie sichere und unsichere
Erhaltungszweige mit Code Viral Cache bis zur tatsächlichen Pflichtziehung.
`packages/ai/src/corp/virus-pressure/purge-impact.native.test.ts` prüft
konkurrierende Ortsvarianten bis zur nächsten Aktionsschuld und den getrennten
Fortmarker-Effekt an den nativen Kosten. Die bestehende Operationssuite prüft
weiterhin den normalen Draw-/Bottom-Modus und den verschachtelten Ziehersatz;
ihre Defense-Fixture erzeugt den aktuellen Zustand nativ statt ein historisches
Replay mit veralteten StateHashes nachzuladen.

## 6. `corp.economy`

Die Implementierung liegt unter `packages/ai/src/corp/economy/`.

Für eine [verdeckt eingebaute Kampagne](../../../packages/ai/src/corp/economy/deferred-start-campaign.ts)
liefert Economy den Preis des späteren Rez, die erforderliche Reserve,
die anfängliche Finanzierungslücke und die sichtbaren Kosten für Zugriff
und Entsorgung. Die Rechnung unterscheidet den Verlust vor dem Rez, den
Verlust nach dem Rez vor der ersten Auszahlung und den ersten bedingt
positiven Rückfluss. Der Runner bezahlt nur bei tatsächlicher Entsorgung.
Bei einer Investition durch umgeleitete Credits meldet Economy außerdem,
welchen Schutz eine spätere Einzahlung braucht. Die reguläre Vorauswahl
und die bezahlten Reaktionen prüfen ihre Zulassung getrennt von dieser
Auskunft. Der freie Vergleich erhält keine Empfehlung des Moduls.

Bei wirtschaftlichem Gleichstand ohne schlechteres Risiko darf
[Maestros Vergleich](../../../packages/ai/src/simulation/corp-plan-competition.ts)
auch einen in weniger als einem Runner-Zug bezahlbaren Trash als aufwendig
einordnen. Der Einbau muss ohne Creditausgabe möglich sein. Der sichtbare
Weg für Zugriff und Trash muss mehr Klicks und Credits als der Einbau
verlangen. Für diesen Klickvorteil gilt Folgendes.

- Der gewählte Weg endet vollständig gemessen, mit verdecktem Einbau
  und ohne Rez. Eine anfängliche Lücke darf nur eine Folge nachgewiesener
  Grundgeldaktionen im selben Zug schließen. Jede kostet einen Klick,
  keine Credits und erhöht den Bestand um genau einen Credit.
- Am Zugende müssen die allgemeinen Credits den Rez und die Reserve
  decken. Auch nach der projizierten Abwehr muss der Rez bezahlbar sein.
  Beide Prüfungen können dasselbe ICE betreffen. Die Beträge werden
  deshalb getrennt geprüft.
- Der Mehrertrag bleibt bedingt. Künftige Auszahlungen und Zahlschritte
  anderer Wege finanzieren den Rez nicht. Das tatsächliche bezahlte
  Fenster entscheidet erneut über die Freigabe. Die allgemeinen Gewichte
  und die Kriterien für geschützte Kampagnen bleiben unverändert.

Die [Geldaufträge](../../../packages/ai/src/plans/corp-funding-orders.ts)
führen beim gemeinsamen Vergleich den garantierten Nettoertrag und
gegebenenfalls Zielbetrag und Restbedarf. Zur Wertung gehören das
Projekt, die Agenda, der Ort, der Finanzierungsgrund und die Frist.
Zur Verteidigung gehören der konkrete Bedarf, ICE-Kopie und Fort.
Eigenes Einkommen, eine vorbereitete Operation, allgemeiner Geldaufbau
und ein Restklick bleiben unterscheidbar. Die allgemeine Schwelle
verspricht keinen bestimmten Einbau. Bei einer mehrzügigen Wertung
gilt die aktuelle Bindung des Projekts. Aus dem Geldklick allein folgt
keine dauerhafte Sperre für andere Ausgaben.

Bei einer endlichen Kampagne mit automatischer Auszahlung zu Zugbeginn
prüft Economy vor dem tatsächlichen Rez den aktuellen Fortschutz erneut.
`campaignIceProtection` in Defense verwendet die aktuellen ICE-Kosten,
das sichtbare Rig, die erkennbaren Vorbereitungsmöglichkeiten des Runners
und die Schutzreserven der anderen Forts. Nach Abzug des Kampagnenpreises
muss ein finanzierbarer Weg den Zugriff im betrachteten Modell sicher
blockieren, ohne Agendapunkte einzusetzen. Erst dann beschreibt `funded_ice`
einen möglichen späteren ICE-Rez. Die Kampagne bezahlt nur ihren eigenen
Preis. Künftige Auszahlungen finanzieren diesen Schutz nicht vorab.
Beim Zugabschluss ohne Restklicks prüft Economy die Zulassung eines exakt
gebundenen, bezahlten Root-Rez für aufgeschobenes Zugbeginn-Einkommen auch
gegen dieselbe aktuelle Agenda-Safekeeping-Reserve des Score/Defense-Owners.
Eine vorhandene oder teilweise finanzierte Schutzpflicht darf durch den
aktuellen Preis nicht verschlechtert werden. Der abgelehnte Aufbau erhält
keinen produktiven Routenkopf; der reguläre Abschluss bleibt über seine
bestehende Zertifizierung möglich. Der Scheduler prüft dieselbe Pflicht
weiterhin unverändert. Die native Gegenprobe in `agenda-safekeeping.native.test.ts`
unterscheidet den gleichen legalen Preis mit und ohne verbleibende Reserve.

Bei bekannter Finanzierungslücke oder überwindbarem ICE prüft Economy
für einen vollständig inaktiven ICE-Pfad gesondert die ungeschützte
Investition. Dafür muss die übrige Reserve erhalten bleiben. Der sichtbare
Aufwand für Zugriff und Trash kann diese Investition rechtfertigen.
Unbekannte Schutzkosten und Wartung begründen keinen solchen Schluss.
Der [Controller](turn-campaign-planner.md) kann die Entscheidung bis zum
letzten bezahlten Runner-Fenster aufschieben. Der tatsächliche ICE-Rez
bleibt eine eigene Entscheidung im jeweiligen Run.

[Örtliches Einkommen nach erfolglosen Runs](../card-rules/unsuccessful-run-income.md)
verwendet denselben Aufbauowner mit vollständigen Installations-/Rezkosten und
begrenzter bedingter Amortisation. Economy prüft den vollständigen Aufbau
einschließlich Installationsaktion und Rez gegen die aktuelle und die
mit verbleibenden Aktionen erreichbare Zentralreserve von Defense.
Ein möglicher späterer Ertrag finanziert diese Reserve nicht.
Automatische Auszahlungen binden ihre
Investment-Firm-Auswahl an den tatsächlichen öffentlichen Ereignisursprung;
Economy bewertet Liquidität und Pfändung vor der Payloadbindung.
Derselbe ereignisgebundene Bewertungspfad übernimmt den bereits ausgelösten
ICE-Abwurfbonus aus `corp_draw_then_discard`: Der tatsächliche Abwurf,
Quellinstanz, kanonischer Bonus, Choice und Version müssen zusammenpassen.
Der Handplan hat vor diesem Ergebnis keine liquide Finanzierung zugesagt.
Auch hier bewertet Economy den angebotenen Split über die gemeinsame
Schuldentilgung; der Resolver übernimmt ausschließlich seine gebundene Wahl.
`mika-noll.native.test.ts` prüft unbekannte Gewinne durch den DTO-Pfad,
die native Übergabe vom Handplan und die tatsächliche Zuweisung.
Derselbe Owner übernimmt den bereits ausgeführten Creditgewinn mit
gebundenem inneren ICE-Bypass. Der öffentliche Subroutinenbeleg muss zur
aktuellen Begegnung, Quelle, effektiven Subroutine, Choice und Version
passen. Der DTO erhält die dafür nötigen öffentlichen Ausführungsfelder.
Eine bloß erwartete Subroutine begründet keine Liquiditätszusage.
`runtime/emergency-footbridge.native.test.ts` prüft die echte Zuweisung
mit und ohne Pfändung, den gebundenen Projektionsbetrag und fremde Quellen.

Die Engine veröffentlicht die ausstehende Pfändung künftiger Creditgewinne
nur in der eigenen Corp-Sicht. Funding und Zugprojektion verwenden dieselbe
Tilgungsrechnung wie die Engine. Bruttogewinn, Tilgung und im Pool verfügbare
Credits bleiben getrennt. Die Restschuld wird über die bewerteten Schritte
fortgeschrieben. Ein Pfändungsschritt kann Teil einer bezahlbaren Folge sein,
ohne bereits liquide Finanzierung zu leisten.

Die aktuelle Fundingroute bindet Zielbetrag und projizierten Pool getrennt.
`covered_guaranteed` bescheinigt die vollständige Deckung, `partial_guaranteed`
einen gebundenen Fortschritt bei offenem Restbedarf. `search_incomplete`
kennzeichnet ein erschöpftes Suchbudget ohne vollständigen Beleg. Die Suche
verwendet reguläre Restaktionen und aktuell quotierte Nutzungsgrenzen. Sichere
Ertragsobergrenzen schließen unmögliche Zweige früh aus. Lediglich der
aktuell gebundene Kopf ist ausführbar.

Der Aufbau eines wirtschaftlichen Nodes verwendet die private Engine-Quote
für dessen tatsächliche Installation mit folgendem Rez. Sie bindet Quelle,
Ziel, aktuelles Angebot und StateVersion. Der Engine-Pfad prüft den Aufbau auf
einer isolierten Projektion einschließlich regulärer Zahlungsquellen. Economy
vergleicht den vollständigen Quellpreis mit der Score-Reserve und den nach
Setup verbleibenden allgemeinen Pool mit der Defense-Reserve. Offene Responses
und nicht unterstützte Zusatzkosten haben keinen behaupteten Folgepreis.

Der Löser für Creditgewinn-Zuweisungen wird über `corp_credit_gain_allocation`
an die bereits ausgewählte Economy-Route gebunden. Die kartenspezifische
Darstellung bleibt Teil der Engine-Presentation. Der Scheduler validiert und
bindet Economy-Kandidaten für seinen aktuellen Entscheidungskontext einmal.
Nach der nächsten Engine-Aktion werden Fakten und Kandidaten neu abgeleitet.

Die bestehende `corp-start-of-turn-order-choice.ts` löst die aktuelle
Engine-Reihenfolge vollständig angebotener reiner Zugbeginn-Gutschriften
unter `rules.window_resolution` auf. Der kanonische Profilnachweis verlangt
aktive bekannte Quellen mit ausschließlich öffentlichen positiven Creditgewinnen
(einschließlich unbedingter Lifecycle-Gewinne aus der eigenen ScoreArea)
oder geschlossene, kostenlose Kartenreserve-Entnahmen. Ein fester nativer
Startzug-Cashout mit anschließendem eigenen Leer-Trash ist ebenfalls bindbar,
wenn der aktuelle rezzte Vorrat positiv ist und keine weitere Wirkung vorliegt.
Eine Bedingung über den letzten Runnerzug bleibt unter den reinen Gewinnen
unverändert. Auch die feste Auszahlung einer zuvor gefüllten
*Investmentgesellschaft* ist so gebunden. Die bekannte, aktive eigene
Quelle braucht einen positiven ganzzahligen Vorrat `recurring_credit`.
Ihr öffentliches Kartenprofil schließt die erneute Umleitung von Gewinnen
zu Zugbeginn und weitere gleichzeitige Wirkungen dieser Quelle aus.
Der [native Test](../../../packages/ai/src/runtime/corp-start-income-order.native.test.ts)
prüft beide Reihenfolgen mit *Braindance-Kampagne*, die getrennten
Restbestände, den Pflichtnachzug und eine leere Quelle.
Der Helfer ordnet nur die Quellen. Die Engine führt die tatsächliche
Zahlung und einen etwaigen Quellentrash aus. Eine spätere optionale
Mengenentscheidung bleibt im Wirtschaftsowner. Choice-ID, StateVersion, Aktion, Optionen und Quellen müssen
exakt passen. Sind verschiedene Wirkungen zugleich fällig, gilt eine feste
Rangfolge: ICE-Reparatur, Credits, Aktionen, ICE-Konvoi, Ziehen, Agenden
zeigen, ICE aus der Reserve, Entwicklung gegen Überladung. Ist diese
Entwicklung fällig, kommt die ICE-Reserve vor dem Ziehen. Die Rangfolge
trifft keine strategische Wahl und prognostiziert keinen Ertrag: Ziehen,
Zeigen und Installieren entscheidet der jeweilige Owner im eigenen Fenster.
Eine unbekannte Quelle bleibt ungebunden und beendet die Entscheidung mit
`window_origin_missing`. Jede Karte mit Wirkung am Zugbeginn braucht deshalb
auf beiden Seiten eine Einordnung. `turn-start-order-coverage.native.test.ts`
prüft das für Runner und Korp.
Native Ausführung und Bindungsgrenzen stehen unter
`tests/maintenance-window/cycles-for-lease/ai.native.test.ts` sowie die native
Kombination bewertete Agenda und endlicher Kampagnenvorrat in
`packages/ai/src/runtime/corp-start-income-order.native.test.ts`.
Den davon getrennten funktionalen Aufbauanschluss führt
[bedingtes Zugbeginn-Einkommen](#aufbaupfad-für-bedingtes-zugbeginn-einkommen).

Poolabhängige Kartenreserven führt `hosted-credit-reserve.ts` im bestehenden
Economy-Owner. Der gemeinsame [Reservevertrag](../card-rules/hosted-credit-reserves.md)
benennt Engineowner, Aufrufpfade und Prüfplan. Typisierte
`creditPoolGroups` und `withdrawalMaximum` laufen vom CardSpec-Compiler
durch das Generat und das gemeinsame Semantikprofil in diesen Owner.
Die KI berechnet keinen eigenen Regelbetrag aus dem Creditpool.

Installation und Rez verwenden aktuelle, vollständig gebundene Enginequotes.
Eine Investition betrachtet höchstens drei künftige Startzugentnahmen,
begrenzt durch Auszahlungsmaximum und vorhandenen Vorrat. Setupcredits,
Installationsaktion und nötige Ladeaktionen zählen zum Aufwand. Künftige
Runnerverluste zählen nicht als Ertrag. Ladung und Vorbereitung sind
bedingte, später neu zu prüfende Kampagnen, keine aktuelle Fundingquelle;
eine volle Reserve oder fehlender Nettovorteil begründet den Verzicht.
Kostenprüfung, bestehende fremde Reserven und Zugrestsuche bleiben verbindlich.

Im aktuellen kostenlosen Entnahmefenster dominiert die maximale Entnahme
für das geschlossene Profil die Speicherung: keine Gebühr, kein
Reservebonus und keine unabhängige Funktion, die durch die Entnahme verloren
geht. Das geschlossene Profil umfasst auch ausschließlich beim Rez geladene
endliche Nodes: Nach vollständiger Auszahlung hat die leere Quelle keinen
Restnutzen; ihr verpflichtender Selbsttrash verhindert keinen weiteren Ertrag.
Andere Nebenwirkungen bleiben ausgeschlossen. `hostedWithdrawalProfile`
liefert diese Fakten für Mengenwahl und kommutative Quellenreihenfolge;
Aufbau und Rez bleiben beim bestehenden endlichen Economy-Pfad.
Der Owner bindet Option, Quelle, Aktion und Version an seine Route.
Der Choice-Helfer liefert nur
Fakten und übernimmt diese gebundene Wahl. Dieser Schluss gilt nicht für
Quellen mit zusätzlichen oder unbekannten Wirkungen.
`hosted-credit-reserve.native.test.ts` prüft Vorbereitung, Ladung,
wirtschaftlich begründeten Verzicht, tatsächliche Entnahmen und mehrere
Quellen über echte native Entscheidungen und erfolgreiche Anwendung.

Bei Nordkai Leasing (MW-C61) bewertet `corp.economy` Installation und Rez
über `corpHostedCreditBankProfile` als endliche automatische Einnahme.
Die Engine zahlt zu Zugbeginn ohne Mengenwahl aus. In einer gemischten
Engine-Reihenfolge bindet `automaticFiniteHostedWithdrawalProfile` den
aktiven, endlichen Vorrat als obligatorische Einnahmequelle, getrennt vom
optionalen Mengenfenster. Ein nachfolgender ICE-Konvoi verwendet die frisch
angebotenen Ziele der Engine nach Auszahlung und möglichem Selbsttrash.
Die KI berechnet weder Auszahlung noch verbleibende Ziele aus der vorherigen
Reihenfolge. `mw-jormungand.native.test.ts` prüft die Kombination samt
fehlender aktueller Reserve und Replay.
`north-quay-leasing.native.test.ts` prüft die Finanzierung, drei Auszahlungen,
Restmengen, mehrere Kopien und den Übergang zur Pflichtziehung.

`liquid-gain-continuation.ts` erhält die Investment-Firm-Auswahl eines
bereits gewählten unmittelbaren Liquiditätsschritts. Der Economy-Owner
bindet vor der Ausführung Quelle, quotierten Bruttogewinn, bezahlte
Kosten, Planinstanz, Step und Route an die aktuelle Execution Lease.
Die lückenlose öffentliche Enginefolge muss jedes Einnahmenfenster derselben
Quelle und die bisherigen tatsächlichen Auszahlungen bestätigen.
Schuldentilgung zählt zum aufgelösten Gewinn, aber nicht zum liquiden Pool;
auch danach bleibt das folgende Einnahmenfenster an dieselbe Route gebunden.
Die Wahl hält den nach Schuldentilgung verfügbaren Ertrag im Creditpool
dieser Route beziehungsweise ihres Parents; sie eröffnet keine nachträgliche Anlageentscheidung
mit verzögerten Bankauszahlungen. Der Payloadresolver übernimmt ausschließlich
die vorher gebundene aktuelle Option. Fehlender Ursprung, fremde Quelle,
Ereignislücken oder abweichende Optionen scheitern sichtbar.
Mehrere unmittelbar aufeinanderfolgende Gewinne behalten denselben Root
und Executor. `maintenance-window-security-pays.native.test.ts` prüft
Ausspielen, beide Choices, ihre native Anwendung, Bindungsfehler und Replay.
Eine neue Strategie für langfristige Investment-Firm-Anlagen folgt daraus
nicht.

Engine-Quotes für Hosted-Bank- und Free-Rez-Pfade eines Parent-Fundings
liegen im gemeinsamen `fundingRouteAssessment`. Discovery, Routenbindung
und Revalidierung beziehen sich auf diesen Beleg.
`economy-discovery.ts` komponiert die aktuellen endlichen Needs und bindet
ihre Funding-Routen; `economy-signals.ts` besitzt Investitionen, Auszahlungen,
Operationen und die Übernahme konkreter Parent-Bedarfe.
`economy-plan-module.ts` steuert die Ermittlung, Bewertung und Ausführung.
`funding-validation.ts` prüft die Bindung an den jeweiligen Bedarf.
`economy-routes.ts` bindet aktuelle Aktionen, Kosten und Auszahlungen.
Der [Aktionsindex](../../../packages/ai/src/actions/current-legal-action.ts)
gilt für eine Entscheidung. Die [Wirtschaftsbewertung](../../../packages/ai/src/corp/economy/economy-evaluation.ts)
liefert Prioritäten und Werte auch für die Handplanung.
Die [Bestrafungskampagne](../../../packages/ai/src/corp/punish/punish-priority.ts)
bestimmt ihre Priorität für den eigenen Plan und seine Finanzierung.
Die gemeinsamen Typen stehen in `economy-types.ts`.
Die Zulassung verlangt das aktuelle Corp-Angebot mit passendem Timingpunkt
und passender StateVersion. Eine ICE-Liquidation verwendet den Schutzbeleg
von Defense einmal pro Funding-Kandidat und verlangt nach der Ausführung
eine neue Boardbewertung.

Eine vollständig Engine-gequotete unmittelbare Auszahlung mit bekannten
Agenda-Punktkosten behält ihren vorhandenen Economy-Owner. Die nachfolgende
Restzugsuche projiziert diesen Preis gegen den eigenen aktuellen und bereits
verbrauchten Punktestand, statt ihn als unbekannte Zusatzkosten zu verwerfen
oder zu übergehen. Pflichtzahlungen behalten ihren Credit-Schutz. Andere
ungeklärte Zusatzkosten erhalten dadurch keine Freigabe; die nächste reale
LegalAction wird nach dem Schritt weiterhin neu angefordert.

Score-Reserve und Defense-Funding bleiben fremde Fachverträge in
`corp/score/corp-score-funding.ts`, `plans/corp-defense-funding-contract.ts`
und `corp/defense/corp-defense-funding-facts.ts`. Economy erhält aktuelle
Parent-/Need-/Provider-Bindungen und bestimmt daraus seine Finanzierungsroute;
es bewertet weder eigene Agenda-Ziele noch globale ICE-Allokation.

Mehrere aktuelle Bedarfe können dieselbe Auszahlung nutzen. Die Zugplanung
erhält jeden Zweck mit seiner tatsächlichen Priorität und dem gebundenen
Empfänger. Bei gleichem Zugwert und gleicher Priorität entscheidet für
dieselbe Zahlung der noch offene, erneut bestätigte Bedarf des bisherigen
Plans. Ein erledigter oder ungültiger Bedarf verliert diesen Vorrang.
Bei der BBS-Flüsterkampagne bleiben die Installation, der kostenlose Rez und
beide Auszahlungen an denselben jeweils neu geprüften Bedarf gebunden.

Die Wirtschaftlichkeitsprüfung einer Kampagne mit endlichem Pool bilanziert
die tatsächlichen Restklicks und den privaten Engine-Ausblick für die zwei
folgenden Korp-Züge. Bereits gebundene Advances einer residenten
Score-Fortsetzung mindern die freie Kapazität. Sichtbar angreifbare und
ungeklärte Forts erhalten nur das aktuelle Auszahlungsfenster. Der Restpool,
der früheste Leerungszug und dessen verbleibende Klicks bleiben vom
liquiden Ertrag getrennt. Spätere Auszahlungen bleiben ein Ausblick, der am
realen Folgezustand neu bewertet wird.

Eine ausführbare Scorefolge oder Frist schützt den Platz für ihre Agenda.
Economy kann eine vorübergehend freie Root eines gegenwärtig
unterfinanzierten Scoreprojekts für eine automatisch selbst abräumende
Kampagne verwenden, wenn sie den konkreten Fehlbetrag deckt und nach der
Leerung noch ein Installationsklick verbleibt. Ein aktuell legaler
Score, eine bindende Frist oder ein bereits belegter Platz schließt diese
Zulassung aus. Die Engine revalidiert Installation, Rez und jeden Abruf.

Ein kostenlos installierbarer, kostenlos rezzbarer endlicher Pool kann auch
vor seiner vollständigen Leerung Platz für die Agenda machen. Für diese
Zwischennutzung muss der finanzierte Pfad des Fortprojekts im aktuellen
Zustand mindestens leichten Schutz bieten. Alle Agenda-Projekte am selben
Ort müssen nach dem erreichbaren Ertrag dieses Zuges weiterhin an einer
bekannten Finanzierungs- oder Schutzlücke scheitern. Ein fehlender Schutz-
oder Finanzierungsbeleg, eine nahe Frist oder eine ausführbare Folge hält
den Platz frei. Economy rechnet die verbleibenden Abrufe dieses Zuges gegen
die investierten Klicks. Den Restpool darf die Corp bei einer später legalen
Agenda-Installation aufgeben. Bei gleichem Auszahlungsertrag bevorzugt die
gebundene Finanzierungsroute das zugelassene geschützte Fort gegenüber dem
Neubau. Der konkrete Rez und jeder Abruf werden erneut gegen die übrigen
Vorhaben abgewogen.

Ein bereits rezzter endlicher Pool kann vor einer sicher geschützten
Agenda-Installation im selben Zug geleert werden. Score stellt die
Installation bis zum Abruf zurück, wenn diese Folge denselben
gequoteten Scoretermin erhält. Economy materialisiert den aktuellen
Abruf. Ein letzter Abruf mit einem Credit erhält dadurch ebenfalls einen
konkreten Zweck. Nach dem Engine-Ereignis für den Trash prüft Score den
freien Platz und die nächste LegalAction. Der letzte Klick kann dann
eine zertifizierte, geschützte Agenda-Installation tragen. Ein bereits
ausführbarer Sofortsieg hat Vorrang vor dem Abruf.

Direkt nach der bestätigten Leerung schützt eine ausführbare oder
fristgebundene Scorefolge das Fort weiterhin. Eine bloß wartende
Scoreoption darf den freien Platz in diesem Fenster für aktuelle
Economy-, ICE-Support- und Ambush-Angebote freigeben. Jeder dieser Pläne
prüft sein eigenes Ziel und seine LegalActions. Der native Rockerboy-Test
belegt die Installation im letzten Klick, 3+2 Auszahlungen, die folgende
Agenda im selben Fort und einen identischen StateHash bei Wiederholung.

Ein bereits zugelassener Defense-Finanzierungsparent darf seinen aktuellen
Basic-Credit-Schritt durch die kostenlose Vorbereitung einer besseren
Auszahlung ersetzen. Dafür muss eine aktuell legale Rez-Action ohne Credit-,
Klick- oder weitere Kosten exakt an eine installierte ungeresste Quelle und
einen zugelassenen `finite_pool`-Campaign gebunden sein. Der kanonische
On-Rez-Pool erlaubt danach im selben Zug eine sonst kostenlose Auszahlung
pro Klick von mehr als einem Credit. Der erste Betrag darf die Quelle nicht
leeren. Verzögertes Startzugeinkommen, bezahlter Rez, fehlender Restklick,
bereits finanzierter Bedarf und andere Funding-Parents tragen diesen engen
Nachweis nicht.

Die Vorbereitung bleibt beim bestehenden Defense-Parent und dessen Need;
sie wird ausdrücklich nicht als schon erhaltenes liquides Einkommen
ausgegeben. Nach dem echten Engine-Rez wird der nun aktuelle Auszahlungskopf
neu quotiert. Eine wichtigere sofortige Installation behält ihren Vorrang.
Paarung 552 R4/G26/D26 rekonstruiert den exakten Originalzustand über 25
Engine-Aktionen: Rez plus Auszahlung liefert bei demselben Restklick sieben
statt sechs Credits. Der vollständige korrigierte Chooser-Prefix installiert
zuerst die Neural Blade und führt danach kostenlosen Rez und Auszahlung unter
dem unveränderten Defense-Finanzierungsparent aus; Replayhash und Endbank
stimmen.

Ein exakt gebundener mehrzügiger P4-Score-Finanzierungsbedarf darf eine bereits
zugelassene kostenlose `finite_pool`-Kampagne als aktuellen Support übernehmen.
Der gesamte fehlende Betrag muss mindestens den normalen Restaktionen
entsprechen. Eine Installation ist nur im neuen Remote mit aktuell gequoteten
Null-Credit-Kosten, einer kostenlosen Rezvorbereitung und strikt höherer
Auszahlung noch im aktuellen Zug zulässig. Vorhandene aktuelle Erträge und
bereits bekannte in diesem Zug erreichbare Burst-Einkommen sperren diesen
begrenzten Nachweis. Zwei Restaktionen rechtfertigen BBS mit nur einer
Auszahlung daher nicht. Sofortige Konversionen und andere P1–P3-Fristen
erhalten diesen zusätzlichen Aufbaupfad nicht.

Die Vorbereitung bindet den vorhandenen Score-Parent und seinen offenen Need.
Nach jeder Engine-Transition werden Quelle, Setup, Restklicks und der aktuelle
Auszahlungskopf neu gebunden; unabhängige Kopien desselben Auszahlungskopfs
verwerfen eine laufende Funding-Bindung nicht. Erträge gelten erst nach der
realen Auszahlung als liquide. Paarung 569 G9 D201 belegt Installation,
kostenlosen Rez und zwei Auszahlungen: vier statt drei Credits bei drei
normalen Aktionen, durchgehend mit demselben Parent und Engine-Replay.
G12 D211 erhält zwei Basiskredite und spielt Accounts Receivable. Die
Operation zahlt neun Credits aus und erhöht den Pool nach fünf Credits
Spielkosten um vier. Die ganze Folge bringt sechs Credits netto und endet
bei neun Credits im Pool.

Bei mindestens vier HQ-Karten konkurriert eine freiwillige Basis-Ziehaktion
für zusätzlichen Fortschutz mit der konkreten Finanzierung desselben
mehrzügigen P4-Scoreprojekts. Economy bindet einen bereits installierten
endlichen Pool im Zielfort. Es zählt der aktuell legale Abruf oder der
kostenlose Rez mit bestätigter Auszahlungskapazität. Die Ziehzulassung stellt
die Suche zurück, wenn ihr Klick eine unmittelbar erreichbare Rez- oder
Wertungsschwelle verfehlt oder die Auszahlung im quotierten Ein-Zug-Horizont
verkleinert. Jeder Abruf wird neu gebunden. Dringende Schutz- und
Wertungsentscheidungen behalten ihre Priorität. Im rekonstruierten Seed 8
der Paarung 846 ergeben zwei Abrufe bei fünf HQ-Karten acht Credits. Damit
ist der Rez von Haunting Inquisition für den folgenden Angriff bezahlbar.

Ein bereits zugelassener P2-Rezreservebedarf für vorhandenes, ungeresstes ICE
darf denselben kostenlosen aktuellen Aufbau nutzen, wenn sein absolutes Ziel
zur beobachteten Bank und Lücke passt. Die gesamte Auszahlung im Restzug muss
mehr liefern als die Basiscredits. Außerdem dürfen Installation und bis zur
Schutzreserve nötige Auszahlungen zusammen nicht mehr Aktionen beanspruchen
als deren Basisfinanzierung. Eine Ein-Credit-Lücke, eine fehlende ICE-Bindung,
eine andere Prioritätsfrist oder ein konkurrierender erreichbarer Burst tragen
diesen Nachweis nicht. Die Reserve bleibt vor dem nächsten Runnerzug verfügbar;
eine wichtige gegenwärtige Installation wird dadurch nicht neu nachrangig.

Economy erkennt diesen Support an `parentPlanModuleId: corp.defend_servers`
und übernimmt die übergebene Parentinstanz und den offenen Need unverändert.
Der opake Wert einer Planinstanz ist kein Nachweis ihrer fachlichen
Zuständigkeit. Ein fremder Owner oder eine fehlende Parentbindung öffnet
keinen kostenlosen Defense-Aufbaupfad.

Defense prüft die Ausführbarkeit seines zertifizierten Fundingkopfs über den
bestehenden Economy-Routenvertrag. Ein kostenloser Rez-Vorbereitungskopf ist
noch kein liquides Einkommen, aber eine ausführbare gebundene Vorbereitung;
sein Fehlen in einem reinen Sofortertragsfilter darf den weiterhin offenen
Defense-Need nicht durch einen Score-Suchbedarf ersetzen. Paarung570 R6/G3/D102
belegt die vollständige normale Folge: Installation, kostenloser Rez, Auszahlung
bis zur HQ-Reserve6 nach denselben zwei Aktionen wie zwei Basiscredits, danach
freie zweite Auszahlung. Endbank8 statt7, Restpool12 und deterministisches
Engine-Replay; kein behaupteter anderer Gesamtsieger.

Eine bereits installierte, aktionsweise geladene Creditbank besitzt einen
getrennten aktuellen Restzugvertrag. Die Engine bindet Rez beziehungsweise
Laden, Quellinstanz, kanonische Fähigkeiten, StateVersion, Kosten und die
vollständige Lade-/Auszahlungsfolge an eine aktuelle Quote. Nur zwei oder drei
normale Restklicks und ein strikt höherer liquider Endbestand als bei direkter
Auszahlung plus Basic-Credits beziehungsweise ausschließlich Basic-Credits
begründen diesen Pfad. Es entstehen keine zukünftigen LegalAction-IDs.
Economy materialisiert stets nur den aktuellen Head und revalidiert nach jeder
Transition. Ein Mehrzug-Scorebedarf oder die exakte Rezreserve bereits
installierter ICE kann die Folge als Support übernehmen; eine noch nötige
ICE-Installation darf dadurch nicht ihren letzten Klick verlieren. Andere
aktuelle Einkommensquellen und ein bereits direkt finanzierbarer Score
behalten ihre Finanzierung. Eine aktuelle vollständige Auszahlung aus
sichtbaren Bits braucht kein endliches On-rez-Poolprofil. Laden ohne quotierte
aktuelle Liquiditätskonversion bleibt außerhalb des nachfolgend begrenzten
Investitionsvertrags als unbekannte spätere Entwicklung sichtbar.
Engine- und Chooser-Regressionen liegen in
`hosted-credit-bank-cycle-quote.test.ts` und
`meta-472-hosted-bank-cycle.test.ts` (SP-456, G30/D242).
Die direkte Entnahme bewahrt den nativen Auszahlungsmodus `all_available`
durch Signal und Materialisierung, sofern der exakt quotierte Gesamtbetrag
mit den aktuell sichtbaren Bits übereinstimmt. Sie benötigt keinen fremden
Funding-Parent und bleibt ein eigenes P4-Auszahlungsprojekt. Die Regression
R6 G1/D200 prüft die vollständige Plan-, Step- und Routenwahl für 15 Credits
beim letzten Klick sowie die Ablehnung eines widersprüchlichen Bankbestands.
Feste Teilentnahmen behalten ihren Modus `fixed`.

Bereits gerezzte, kanonisch einfache Lade-/Gesamtauszahlungsbanken besitzen
zusätzlich einen bedarfsgebundenen Investitionspfad in
`corp/economy/hosted-credit-bank-investment.ts`. Der bestehende Economy-Owner
leitet das endliche Ziel aus aktuellen Kosten, vollständigen Engine-Quotes
für Installation mit späterem Rez, eigener Schutzreserve und veröffentlichten
Funding-Bedarfen ab. Die weitere Ladezahl ergibt sich daraus neu nach jeder
Aktion; Guthaben anderer eigener Banken zählt einmal zum Aufbauziel, niemals
als aktuelle Liquidität. Die Rechnung vergleicht den verbleibenden Aufbau
einschließlich Auszahlung mit aktuell angebotenen Einkommensalternativen.
Gedruckte Kartenpreise ersetzen keine fehlenden zukünftigen Kostenquotes.

Ein letzter Ladeklick darf nur über die Zuggrenze wirken, wenn der bestehende
side-sichere Schutzdienst den Bankserver als aktuell nicht erreichbar bewertet
und der eigene Pflichtdrawhorizont die Fortsetzung zulässt. Ungeschützte oder
unbekannte Quellen benötigen eine Auszahlung noch im aktuellen Zug. Ein
Investitionsziel jenseits dieser Zuggrenze darf dann keine zusätzlichen
Ladungen oder Erträge vortäuschen: Die verbleibende Ladezahl wird durch die
aktuelle vollständige Engine-Restzugquote einschließlich Auszahlungsaktion
begrenzt. Ohne passende Quote entsteht kein solcher Investitionspfad;
widersprüchliche Quotes scheitern weiterhin strukturiert. Der native Zustand
aus Paarung 565 mit zwei Restaktionen vergleicht deshalb eine Ladung plus
Auszahlung gegen die bereits verfügbare Drei-Credit-Operation; eine zweite
Ladung gehört nicht in diese Bewertung. Die Regression liegt in
`meta-565-hosted-bank-horizon.native.test.ts`. Ein
konkreter aktueller Finanzierungsbedarf, eine unterschrittene Schutzreserve,
erreichtes Auszahlungsbudget oder Deckende beenden weiteren Aufbau. Die
laufenden Score-/Defense-Finanzierungsrouten und ihre Parent-/Need-Bindungen
bleiben maßgeblich. Der Owner materialisiert allein die aktuelle native
Ladeaktion, gebunden an Quelle, Fähigkeit, sichtbaren Bestand und StateVersion;
der spätere Gegnerzug ist keine garantierte Ressourcenkonversion. Die
Regressionsdatei `hosted-credit-bank-investment.test.ts` prüft Halten, Aufbau
über den Zugwechsel, rechtzeitige Auszahlung, fehlende Quotes und die
vollständige Plan-/Step-/Routenwahl.

Eine vollständig gebundene Ladeaktion ohne aktuell zugelassenen Investitions-
oder Fundingpfad erhält eine ausdrückliche Ablehnung von `corp.economy`, auch
wenn die Engine eine mögliche Restzugfolge quotiert. Die Quote belegt deren
Regelausführbarkeit, nicht den wirtschaftlichen Bedarf. Unbekannte oder
widersprüchliche Bindungen bleiben unbekannt und scheitern am Coverage-Gate.
Die vier nativen Abbruchzustände der Diagnosepaarung 541 sind in
`meta-541-bank-budget.test.ts` gegen erneute fehlende Ownership geschützt.

Ein erreichtes kurzfristiges Budget schließt eine profitablere, vollständig
Engine-gequotete Restzugfolge nicht aus (SP-611). Bei einer bereits aktiven
Bank und sonst ungebundener Kapazität darf Economy neben direkter Auszahlung
oder Basic-Credits die aktuelle Lade-/Auszahlungsquote als eigenes gebundenes Projekt
anbieten. Der bestehende Scheduler und TurnPlanner vergleichen beide Routen;
ausgeführt wird weiterhin nur der aktuelle native Head. Der Zustand aus
Paarung 541, G4/D441, bindet so die weitere Ladung: zwei Aktionen liefern
sechs statt drei Credits Auszahlung und einem Basic-Credit.
Auch eine leere aktive Bank darf diese Alternative anbieten: Paarung 542,
Diagnoserunde G2/D421, liefert mit zwei Restaktionen drei statt zwei Credits.
Eine bestehende bedarfsgebundene Investition bleibt als Alternative erhalten;
die Restzugfolge muss ihr aktuelles Liquiditätsziel vollständig erreichen.
Die Auszahlung des begonnenen Restzugzyklus bleibt beim nächsten nativen
Head zugelassen, auch wenn die Liquidität das kurzfristige Ziel bereits
erreicht hatte. Dafür müssen vorheriger Economy-Executor, unmittelbar
folgende StateVersion, unveränderte Liquidität, letzte Restaktion,
derselbe Bankvorrat und die aktuelle garantierte Auszahlung exakt zur
vorherigen Ladequote passen. Das ist ein zusätzliches Economy-Angebot;
aktuelle höherrangige Score- und Defense-Pläne behalten ihre Priorität.

Offene Parent-Finanzierung, aktuelle Score-/Defense-Fortsetzungen,
andere aktuelle Einkommen, ein Operationsschwellenschritt und Deckende
schließen diese zusätzliche Restzugroute aus. Defense prüft außerdem, ob
eine frühe Auszahlung eine Installation im aktuellen Zug ermöglicht. Seine
bestehenden Installations- und Stagingdienste erhalten dafür ausschließlich
das exakt quotierte Zahlungsbudget nach der Auszahlung beziehungsweise dem
aktuellen Basic-Credit einer leeren Bank; PlayerView,
Geometrie, LegalActions und Kostenquotes bleiben unverändert an den
beobachteten Zustand gebunden. Fehlende Quotes bleiben ausdrücklich unknown
und geben keine freie Restzugkapazität frei. Die nativen Gegenproben in
`meta-542-department-restturn.test.ts` bewahren Crystal-Wall- und
Shock.r-Installation, Corporate-Coup-Vorbereitung und den finanzierten
terminalen Tycho-Score. Eine mögliche zusätzliche Rezroute für mehrzügigen
Bankschutz bleibt davon getrennt mit ihrem eigenen Creditbedarf zu bewerten.

Dasselbe nachgewiesene Auszahlungsfenster begrenzt den bedarfsgebundenen
Investitionspfad: Eine erneute Ladung darf die aktuelle garantierte Auszahlung
nicht unterdrücken, wenn diese noch eine produktive Defense-Installation im
selben Zug ermöglicht. Economy prüft dafür Quelle, Fähigkeit, aktuelle
LegalAction, exakte Auszahlung und Kosten; die anschließende Installation
bewertet weiterhin der bestehende Defense-Dienst mit dem gebundenen
Planungskontext. Es werden weder eine spätere Ziehkarte noch neue LegalActions
oder ein anderer Serverzustand angenommen.

Ein abstrakter `improve_remote_protection_path`-Need sperrt die Restzugbank
nicht allein (SP-612). Der Defense-Owner prüft vorhandene Installationsköpfe
mit ihrem exakten Remote-/Score-Parent und dem quotierten frühen Geldgewinn.
Fehlende ICE in HQ oder bekannte wirkungslose beziehungsweise reservewidrige
Installationen sind kein aktuelles Schutzfenster. Ein echter gebundener
Staging-Head bleibt geschützt. Für einen angebotenen, exakt gebundenen
`new_remote`-Head verwendet Defense denselben geordneten Pfadvergleich wie
seine Installationsbewertung. Nur ein aktuell vollständig Engine-gequoteter,
bezahlbarer und nachweislich wirkungsloser erster Layer gibt das Fenster frei.
Ein nützlicher oder unvollständig bewerteter Pfad bleibt ausdrücklich unknown
und reserviert die Klicks. Paarung 576 G25/D280 belegt zwei wirkungslose
Angebote für ein neues Remote. Im vollständigen Zustand bleiben zugleich
Installationspfade in HQ und einem bestehenden Remote unbewertet. Economy
zahlt in diesem Fall den vorhandenen Vorrat aus. Die Gegenprobe mit den
exakt gebundenen neuen Remote-Angeboten gibt den Restzugzyklus frei.
Fehlende Runquotes, Credit-Needs und andere benötigte Finanzierung behalten
ihr Veto. Die fünf nativen Zustände aus Paarung 542 werden in
`meta-543-department-remote-window.test.ts` samt positiven Remote-Gegenfällen
geprüft; sie liefern keine zusätzliche Ausführungsautorität außerhalb von
Scheduler und TurnPlanner.

Ein reiner langfristiger Fundingbedarf ist kein bereits ausführbares
Installationsfenster. Der aktuelle Defense-Dienst trennt eine vollständig
finanzierte produktive Installation von einer bekannten `funding_only`-Route,
deren Schutzwirkung im aktuellen Budget noch `no_progress` bleibt.
Bei einem neuen Remote ohne derzeitiges Agenda-Material benötigt das
aktuelle finanzierte Fenster außerdem die vollständigen Engine-gequoteten
Installations- und Rezcredits. Ein später möglicherweise nützlicher Layer
behält seinen Staging-/Fundingparent, beansprucht dadurch aber keine heute
bereits finanzierte Schutzwirkung. Fehlende Quotes behalten ihr Veto.

Ein exakt gebundener Defense-Fundingchild darf diese noch mehrzügige Lücke
mit einem profitableren vollständigen Bankzyklus verkleinern. Er behauptet
keine vollständige Finanzierung des langfristigen Ziels. Diese zusätzliche
Route verlangt eine aktuelle legale Installationsquelle mit vollständiger
Engine-Quote, erhält denselben Parent, Need und Prioritätsanspruch und prüft
jeden früheren Basic-/Auszahlungspräfix auf tatsächlich finanzierte oder
unbekannte Installationsfenster. Vorhandene Agenden in HQ oder Remotes,
ausführbare Score-/Advanceköpfe, Ambush-/Punishfenster und anderes sofortiges
Einkommen schließen sie aus. Die Meilensteinquote und der exklusive
Bankpool-Claim gelten auch unter diesem Fundingparent.
Discovery und die erneute Prüfung im Economy-Modul verwenden für die
geplante ICE-Installation denselben aktuellen Defense-Kontext. Das gilt
auch dann, wenn die Auszahlung den gesamten Installations- und Rezbedarf
deckt. In P863 G10/D130 decken zwei Ladungen und eine Auszahlung die
sechs fehlenden Credits für Liche am HQ. Der Scheduler kann weiterhin
eine andere zugelassene Kampagne wählen.

Für die Finanzierung einer Wertung gilt derselbe Pflichtzieh-Horizont
wie für die Aktionsklassifikation. Eine Operation mit Kartenziehen darf
die geschützte R&D-Reserve nur für eine ausführbare siegbringende Wertung
im laufenden Zug verbrauchen. Die Wertung im nächsten Corp-Zug liegt
hinter dessen Pflichtziehung. P860 G24/D450 prüft diese Grenze für eine
bereits installierte Agenda.

Paarung 576 R3/G13/D238 bestätigt nach der bereits ausgeführten wichtigen
Installation Laden plus Auszahlung: zehn statt neun Endcredits bei gleicher
Hand und gleichem Brett. Die 32-Credit-Schutzlinie bleibt ein Fundingziel;
der tatsächlich finanzierte 32-Credit-Gegenfall reserviert weiterhin seine
Installation. Fehlende aktuelle Rezquotes bleiben unknown.

Die Economy-Zugplanung bindet eine zugelassene vollständige Bankfolge an
ihre aktuelle Engine-Meilensteinquote. Deren zukünftige Auszahlung und
Aktionskosten sind bereits enthalten; eine unabhängige Auszahlung desselben
Vorrats darf diesen Ertrag nicht erneut beanspruchen. Exklusive, quellen- und
StateVersion-gebundene Claims verhindern diese Doppelzählung. Nach dem
aktuellen nativen Kopf endet die unterstützte Projektion: Geänderte
Bankcounter benötigen eine neue Engine-Quote und aktuelle LegalActions.
Die Liquidität des späteren Meilensteins wird nicht als bereits vorhandenes
Geld ausgegeben. Der native Gegenfall zu 576 G25/D280 wählt mit den isolierten neuen Remote-Angeboten
Laden und anschließend sechs Credits Auszahlung. Bei offenen Pfaden in den
bestehenden Servern bleiben Laden und sofortige Auszahlung verschiedene
aktuelle Angebote. Score-, Defense- und sonstige Prioritäten bleiben beim
bestehenden Scheduler.

Ein verbrauchter optionaler Defense-Suchversuch reserviert keine weitere
Restaktion für sich (SP-613). Sein aktueller, exakt zuggebundener Receipt mit
null verbleibenden Versuchen, null Wert, ohne Actionkopf und früherer
Ausführungs-StateVersion bleibt im Defense-Portfolio als Cadence-Gedächtnis
erhalten. Economy konsumiert ihn nicht als offenes Schutzfenster. Ein noch
ausführbarer Versuch und jeder andere oder unvollständig gebundene
Defense-Bedarf behalten das Veto. Die native Folge Paarung 543 R1 G34/D275–276
prüft den echten Draw und die anschließende Freigabe der Bankkapazität.

Das Veto gegen eine zusätzliche Restzug-Bankroute wird nach der aktuellen
Hand-/Draw-Zulassung erneut geprüft. Lehnt dieser Owner sämtliche ursprünglichen optionalen
Defense-Drawköpfe ausdrücklich wegen Agenda-Abwurfrisikos ab, beanspruchen
sie kein ausführbares Schutzfenster. Fehlende oder unvollständige Nachweise,
Unknown, zugelassene Draws und dringliche Defense behalten ihr Veto. Andere
Installations-, Score-, Funding- und Einkommensfenster bleiben unverändert
geschützt. Paarung 563 G27/D177 belegt zwei Ladungen und Auszahlung für
sechs statt drei Basiscredits bei identischer übriger Restzugwirkung;
der Fix ändert weder die Handzulassung noch die Defense-Bewertung (SP-685).

Die Verwertung eines eigenen rezzten ICE für Credits benötigt zusätzlich die
Freigabe `corp/defense/corp-ice-liquidation.ts`. Der begrenzte Nachweis erlaubt
eine einzelne statische Schicht, wenn der verbleibende bekannte Pfad den
Runner einschließlich öffentlich vorbereiteter Breaker und Engine-gequotetem
Einkommen des nächsten Zuges weiter vollständig blockiert. Letzte Schichten,
fehlende Quotes und dynamische oder Lifecycle-ICE erhalten keine Freigabe;
für diese Fälle ist eine vollständige Engine-Projektion nach Entfernung nötig.
Economy nutzt den Verkauf ausschließlich für einen gebundenen Parent-Need,
nicht als freie Auszahlung. Eine Fundingroute darf höchstens einen solchen
Verkauf enthalten; danach wird der reale neue Zustand erneut bewertet.
`ice-liquidation-real-engine.test.ts` belegt vier Credits aus einer redundanten
Schicht, erhaltenen Restschutz und das Verbot, beide Schichten in derselben
Fundingroute zu verbrauchen. Dieser Slice behauptet keine allgemeine optimale
ICE-Liquidation oder ein Nachspielen der menschlichen Corp-Entscheidungen.
Die öffentliche Engine-Quote `runnerNextTurnCreditClicks` bleibt im KI-DTO
mit ihrem exakten Wert erhalten; ungültige Werte scheitern sichtbar.
Die Liquidation einer Engine-gequoteten Counter-Bank respektiert den aktuell
revalidierten Score-Decoy-Claim auf genau derselben verdeckten Instanz und
demselben Server. Ein aufgestellter Bluff wird nicht allein wegen fehlender
Remote-Sicherheit sofort aufgedeckt und ausgezahlt. Bereits aufgedeckte Banken
und echte Agenda-Handoffs behalten ihre jeweiligen Score-Routen. Die Ambush-
Signale werden einmal erzeugt und den betroffenen Ownern gemeinsam übergeben.

Die Score-Finanzierung übernimmt die Counter-Freigabe aus
`corp/score/score-counter-bank-funding.ts`. Ein sicherer Bankvorrat bleibt auch
zwischen zwei Advance-Actions eine Score-Investition; ein konkurrierender
gewöhnlicher Liquiditätsbedarf darf ihn nicht auszahlen und danach erneut
aufbauen. Eine höher priorisierte aktuelle Konversion darf eine fremde
Investition freigeben, aber dieselben Counter niemals zugleich als Transfer-
und Creditquelle beanspruchen. Unsichere, nicht anderweitig gebundene Banken
behalten ihre Liquidationsroute. Eine ausdrückliche Counter-Kostenangabe
muss eine nichtnegative sichere Ganzzahl sein und zur Quellenkarte,
Timingphase und StateVersion der aktuellen Corp-LegalAction gehören.
Widersprüche scheitern mit einer strukturierten Regeldiagnose.

Eine im laufenden Zug vollständig finanzierte Agenda kann eine verteilte
Advancement-Operation mit identischem Klick- und Creditpreis nutzen. Bei
überfülltem HQ bindet der Score-Owner einen Marker an die Agenda und den zweiten
an eine eindeutig verfügbare, Engine-gequotete Counter-Bank im offenen Remote.
Der kostenlose Rez und die Auszahlung müssen vor dem letzten Fortschrittsklick
Platz haben. Bereits bestehende Handoff-, Schutz- und Decoy-Claims gelten weiter.
Jeder Folgeschritt übernimmt seine aktuelle LegalAction. Die Credit-Vorschau
enthält die Auszahlung. Erst wenn die Variante die Verteidigungsreserve
wahrt, erhält der verdrängte Basisschritt im selben Zustand die begründete
Score-Disposition. Bei einer Ablehnung prüft der Wertungsplan die direkte
Entwicklung mit ihren eigenen Kosten und ohne Auszahlung. Er behält genau
ein Projekt für die Agenda. Der abgelehnte Weg liefert darin ausschließlich
den an Aktion und StateVersion gebundenen Ablehnungsgrund. Andere ausführbare
Pläne für dieselbe Aktion bleiben erhalten.

Der residente Ambush-Owner beendet neue Advancement- und Support-Investitionen,
wenn die Karte dem Runner exakt bekannt ist und die kanonische Access-Projektion
`not_applicable` meldet. Bereits investierte Counter begründen keinen neuen
Bluffwert. Echte Access-Effekte, aktuelle Trigger und Recycling bleiben nach
ihren eigenen Quotes verfügbar; der bloße Rez-Zustand verwirft keine Schadensfalle.

**Klasse:** `bounded_sequence`, `recurring_cycle` oder
`development_project`
**Rolle:** Support/Vordergrund/Background
**Status:** registrierter produktiver Owner; Fähigkeitsgrenzen siehe Einstieg.

Interne Modi:

```text
fund_parent_need
fund_rez_reserve
fund_score_route
fund_punish_route
develop_finite_economy
drain_finite_economy
activate_persistent_economy
build_bank
cash_out_bank
```

`fund_rez_reserve` ist ausschließlich Economy-Support für einen exakten,
Engine-gequoteten Defense-/Score-/Remote-Parent-Need. Der Modus erzeugt weder
eine allgemeine Central-Reserve noch eigene Defense-Ownership.

Die Suche nach fehlender zentraler ICE prüft auch die exakt erreichbare
Basic-Credit-Finanzierung bereits installierter ICE. Eine aktuelle vollständige
Rez-Quote und bekannte wirksame Schutzprojektion unterscheiden fehlende
Liquidität von fehlender ICE. Reichen die verbleibenden legalen Credit-Aktionen
für den Schutz, erzeugt Defense keinen spekulativen ICE-Suchbedarf; abgelaufene
Quotes oder unzureichende Mittel unterdrücken die Suche nicht.

Das Modul kennt:

- verbleibende Nutzungen und Amortisation;
- Installations- und Rez-Kosten;
- Zugcadence;
- Credits bis zur konkreten Score-, Rez- oder Punish-Konversion;
- alternative sinnvolle Boardentwicklung;
- Risiko eines wertlosen Economy-Remotes.

Eine begrenzte Economy-Quelle darf als eigenes
`develop_finite_economy`-Projekt beginnen, wenn der vollständige, begrenzte
Payback nach Installations-, Rez- und Aktionskosten strikt positiv ist. Ein
kleiner sicherer Nettovorteil wird nicht durch eine zusätzliche pauschale
Mindestmarge verworfen; Score-Reserve, Remote-Belegung und höher priorisierte
Parent-Needs bleiben dennoch bindende Gegenargumente. BBS Whispering Campaign
ist dafür ein Referenzfall und bleibt vollständig im Owner `corp.economy`.

Eine Economy-Installation darf ihren späteren Rez nicht mit den erst danach
verfügbaren Auszahlungen finanzieren. Die aktuelle Liquidität muss den
bekannten Aufbau einschließlich Rez decken. Die Schutzbewertung bleibt beim
Defense-Owner: Ein aktuell nicht angreifbarer Remote erlaubt den begrenzten
Mehrzugshorizont, andernfalls zählt bei klickpflichtigen Guthaben nur die
aktuelle Auszahlungskapazität. Ein letzter Teilbetrag zählt als eigene
Auszahlung; die Summe darf den verbleibenden Pool nie überschreiten.

Bei einer aktuell legalen, kostenlosen Entnahme aus einem sichtbaren
Credit-Pool liefert der Economy-Owner zusätzlich den risikobegrenzten
Restkampagnenwert nach Aktionskosten. Plan-Assessment und Step vergleichen
diesen Wert statt nur den nächsten Bruttobetrag. Jede ausgeführte Entnahme
bleibt an die aktuelle Engine-Action gebunden und wird danach neu bewertet.
Die Projektion reserviert keine künftigen Klicks und erzwingt kein vollständiges
Leeren; andere Ziele dürfen die Folge unterbrechen. Eine rentable Installation
ist damit zugelassen, gewinnt aber nicht automatisch gegen einen konkreten
Defense-Suchbedarf, Scoring oder andere Defense-Maßnahmen.

Wiederholte Nutzung ist zulässig, solange sie das Fundingziel real
voranbringt. Nach erreichter Zielreserve muss das Modul dem finanzierten
strategischen Plan die Ausführung überlassen.

Unbedingtes installiertes Aktionseinkommen besitzt die eigene Cadence
`repeatable_action_income`. Die mechanische Quelle verlangt genau eine
Aktionszahlung und einen festen öffentlichen allgemeinen Creditgewinn ohne
weitere Kosten oder Bedingungen. Economy bewertet den aktuellen Rez über
höchstens drei Züge tatsächlich gequoteter flexibler Aktionen einschließlich
Aktionskosten und Schutzrisiko. Bei einem für Score reservierten Fort zählt
nur die aktuelle Auszahlungskapazität. Die Quelle hat keinen endlichen Pool
und keine erfundene Erschöpfung. Ihr aktuell legaler Einkommensabruf wird
separat als garantierte Konversion an dieselbe Capability gebunden; künftige
Abrufe sind keine sofort verfügbare Liquidität. Helix R-4 ist der native
Referenzfall für tatsächlichen Rez und anschließende Nutzung.

Bei einer bereits installierten, ungeschützten Quelle darf die KI auch
einen Rez mit ausgeglichener Bilanz als P5 einplanen. Die freien Klicks
im aktuellen Zug müssen nach Abzug ihrer Kosten den gesamten Rez decken.
Die Quelle muss danach weitere Erträge ermöglichen und das Fort darf
nicht für eine Agenda reserviert sein. So kann der Runner beim nächsten
Zug zwischen einem Run mit Trashkosten und weiterem Einkommen für die
Corp abwägen. Bei fehlender Deckung bleibt der Rez zurückgestellt.

Unbedingter Creditgewinn zu Corp-Zugbeginn wird aus dem Lifecycle als
automatisches Einkommen projiziert. Seine vorhandene Amortisationsgrenze
bleibt bindend: Bei Börse am Südring amortisieren drei Erträge von je einem
Credit den Rezpreis vier nicht. Die korrekte Einkommenssemantik allein
verlangt daher keinen Rez. Für spezielle Nodes und Upgrades ersetzt eine
Installation oder ein Funktionshint keinen eigenen gequoteten
Vorbereitungszweck beim zuständigen Economy-, Defense- oder Hand-Owner.

Ein persistenter Fundingbedarf dedupliziert nach Parent-Planinstanz,
Parent-Need, absolutem `targetCredits` und fachlicher Demand-Revision. Seine
Zielhöhe stammt aus der gebundenen Score-, Remote-, Defense-, Operation- oder
Reserveanforderung und bleibt bei unverändertem Consumer und Boardzustand
zugübergreifend stabil. Insbesondere ist `currentCredits + remainingClicks`
keine strategische Zielbasis; ein erreichtes Ziel wird nicht allein wegen
gestiegener Credits wieder eröffnet.

Eine bereits gewertete Agenda mit wiederholbarer Auszahlung kann freie
Aktionen im P6-Plan nutzen. Die gebundene Fähigkeit muss ohne weitere
Kosten und Bedingungen mehr frei verfügbare Credits bringen, als ihre
Aktionen einzeln einbringen würden. Die Zahl der Aktionen und der Ertrag
müssen mit der aktuellen LegalAction übereinstimmen. Eine Auszahlung für
einen konkreten Finanzierungsbedarf behält dessen Priorität. Nach der
Auszahlung bewertet die KI den verbleibenden Zug neu.

Bei einem zertifizierten Agendaziel für den nächsten Korpzug ermittelt
`corp.score_agenda` aus den aktuellen Kosten, wie viele Zähler mit
Einzelcredits noch in diesem Zug bezahlbar sind. Für das verbleibende
Zeitfenster darf `corp.economy` beim selben Ziel den Einzelcredit verwerfen,
wenn eine garantierte, kostenfreie Auszahlung aus dem Punktebereich dieses
Fenster genau ausfüllt, den Bedarf deckt und mehr Geld bringt. Das Fenster
gilt nur für die aktuelle Zustandsversion. Bei einer Wertung im selben
Zug kommt der Vergleich nur infrage, wenn nach allen Wertungskosten und
Einzelcredits noch Raten offen blieben. Die KI reserviert dafür sämtliche
Wertungsaktionen. Ein sofortiger Sieg, bereits festgelegte Finanzierung,
zweckgebundene Installationscredits und offene Abschöpfung sind ausgenommen.

Basic Credit darf als Parentfortschritt nur gelten, wenn der exakt gebundene
Need danach kleiner ist. Eine fachlich ungebundene Restkapazitätsverwertung
bleibt als eigener, niedrigster, zugbegrenzter P6-Modus zulässig. Sie erzeugt
keinen mehrzügigen Economy-Parent, setzt kein erreichtes Ziel zurück,
behauptet keinen Fortschritt für Score, Remote oder Defense und darf keinen
blockierten Vordergrundplan oder fehlenden Provider verdecken.
Bei `residualCapacityOnly` behält die Restzugsuche die Bewertung von
`corp.economy` bei. Der Credit erhöht das projizierte Guthaben. Ohne
Finanzierungsziel erhält die Zugfolge dafür keinen zusätzlichen Geldwert.
So verdrängt ein vorangestellter freier Geldklick weder eine ausführbare
Installation noch die anschließende Aktivierung.

### Wahl der Geldquelle und des Finanzierungszwecks

Die [Wirtschaftsauskunft](../../../packages/ai/src/corp/economy/economy-alternatives.ts)
gilt für alle freien Einstiege von Maestro, auch für einen direkt
ausgeführten Befehl und für Wege anderer Pläne. Bei gesichertem Zufluss
weist sie Vorleistung, Bruttoertrag, Pfändung, Nettoänderung in Credits,
Klicks und Kartenverbrauch aus. Bei endlicher Quelle zählen zusätzlich
Vorrat und Entnahme. Ein Auftrag behält Empfänger, Bedarf, Frist und
Bindung. Die Auskunft allein erteilt keinen Auftrag. Beide Bots verwenden
dieselbe Rechnung für den verfügbaren Betrag. Oldboys Prioritäten bleiben
erhalten.

Eine Einzahlung oder Umleitung erhöht den Vorrat. Bei einer offenen
Zuteilung sind die Auszahlung ins Guthaben und die Anlage verschiedene
Verwendungen desselben Befehls. Die Engine bestätigt die Wirkung erst
nach der gebundenen Auswahl. Eine Reparatur kann eine spätere Entnahme
ermöglichen. Eine zusätzliche Aktion hat die Einsatzgrenzen des Angebots.
Für beide zählt der aktuelle Beleg, künftige Einnahmen bleiben bedingt.

Für die Empfehlung zur Vorbereitung einer geprüften, bedingungslosen
Geldoperation zählt, ob nach **einer** aktuellen Einkommensaktion der
Preis und der nötige Klick verfügbar sind. Der Kontostand enthält auch
Credits, die nur für Einbau und Rez gelten. Die Wirtschaft zieht sie beim
Ermitteln und beim erneuten Prüfen der Operationszahlung ab.
Der Grundcredit und zugelassene Auszahlungen sichtbarer Karten können
dieselbe Operation vorbereiten. Jede Alternative bindet ihre eigene Aktion,
die konkrete Operationskarte und den verfügbaren Kontostand nach Pfändung.
Der Betrag darf den Preis übersteigen. Nach der Auszahlung muss die Engine
die Operation neu anbieten. Ein vollständig gepfändeter Grundcredit ist
keine Vorbereitung. Für den Teilfortschritt einer Reserve zählt ebenfalls
der tatsächlich verfügbare Zuwachs. Bei offener Schuld kann eine Folge
mehrerer Schritte diesen Zuwachs belegen.

Maestros [freie Vorschau](turn-campaign-planner.md#fachgrößen-im-freien-vergleich-von-maestro)
kann den Preis auch nach mehreren Schritten erreichen. Dafür genügt
zunächst die belegte feste Zahlung für eine sichtbare eigene Kopie.
Erst das aktuelle Engine-Angebot und die erneute Prüfung durch den
zuständigen Plan erlauben den nächsten Schritt. Ein zugewiesener Auftrag
behält seine konkrete Kopie und seinen Zweck. Nach einem freien Geldeingang kann
die [Wertung](turn-campaign-planner.md#fachgrößen-im-freien-vergleich-von-maestro)
einen bislang fehlenden Agendaeinbau in der erreichten Stellung
bestätigen. Ein Geldauftrag für das Fort oder eine akute Gefahr für
HQ sind dafür keine Voraussetzung.

Bei wiederholbarem Einkommen für einen Klick ohne zusätzliche Kosten
oder Verbrauch der Quelle erhöht der Überschuss den Wert der Vorbereitung
in der Empfehlung.
Entnahmen aus einem endlichen Vorrat, der Verbrauch einer Karte und
ICE-Verkäufe haben eigene Folgen. Die [Finanzierungssuche](../../../packages/ai/src/plans/funding-route.ts)
behält für die Corp je möglicher erster Aktion den besten belegten Weg im
Suchbudget. Bei gleicher Klickzahl können mehrere garantierte Wege zum
selben Bedarf in die Zugplanung gelangen. Spezielle Aufbau- und
Auszahlungsfolgen behalten ihre eigenen Bindungen.

Jeder einzeln von Defense freigegebene ICE-Verkauf hat eine eigene
Zielbindung. Der freie Strategievergleich erhält Position, Erlös und
die verbleibenden Schichten mit sichtbarer Stärke und Zahl der
Subroutinen. Kartenkennungen bleiben in der internen Bindung.
Nach einem Verkauf braucht die Planung einen neuen Schutzbeleg.
Die [Prioritätsregeln](corp-linear-evaluation.md#wann-darf-ein-weg-entfallen)
gelten weiter. Bei einer akuten P2-Pflicht vergleicht die Zugplanung die
zulässigen Wege. Maestro darf diese Pflicht nicht für einen freiwilligen
Zug aufheben.

Die [Tests mit der Rules Engine](../../../packages/ai/src/corp/economy/funding-alternatives.native.test.ts)
prüfen die Angebote bis zur Auswahl und den ausgeführten Zug per Replay.
Mit vier Credits, zwei Klicks, aktiver Helix R-4 und Forderungseinzug
sieht Maestro beide Folgen 4 → 5 → 9 und 4 → 7 → 11.
Im linearen Vergleich erhalten beide Folgen denselben Wert. Die
Vorauswahl entscheidet zugunsten von Helix. Oldboy und Maestro nehmen
diesen Weg. Bei einem Credit Pfändung bleibt 4 → 6 → 10.

Beide ICE-Verkäufe erhalten bei der Finanzierung einer Agenda oder
einer Falle jeweils einen eigenen Wert für das gemessene Zugende.
Der Verkauf verändert Guthaben und Schutz. Eine spätere Zahlung bei
Zugriff bleibt bedingt. Weitere Fälle prüfen *Nachtschicht* für eine
Teilreserve sowie Verteidigung und Falle beim selben Grundcredit.

## 7. `corp.punish_campaign`

Eine optionale Root-Rez-Vorbereitung bei null Klicks ist ausdrücklich nicht
produktiv, wenn ihre aktuelle native Zahlung die bereits belegte
Agenda-Schutzreserve verbraucht. Der Punish-Owner liefert denselben
quellen-, fort- und versionsgebundenen Ablehnungsbeleg für Materialisierung
und Action-Disposition. Schutzfort, Agenda und Schutzkosten müssen in der
nativen Nachherquote erhalten sein; unbekannte oder veränderte Folgen
belegen keine sichere Ablehnung. Andere produktive Owner behalten die
Action. Die native Agenda-Safekeeping-Regression variiert das Budget am
weiterhin legalen Rez und prüft tatsächliche Zahlung beziehungsweise
Zugabschluss ohne vorzeitiges Verfallen normaler Klicks.

Dasselbe gilt für eine gewöhnliche, unabhängig bezahlte Root-Rez-
Vorbereitung in einem Remote bei null Klicks und ohne unmittelbare
Rez-Wirkung, wenn die gemeinsame zentrale Schutzrechnung eine bereits
finanzierte terminale Schutzposition durch den exakten nativen Creditpreis
unterfinanziert. Die Disposition verwendet den tatsächlichen zentralen
Schutzbefund statt einer erfundenen Agenda-Reserve. Keine Umdeutung eines
kostenlosen Rez, einer besonderen Rez-Wirkung, gebundenen Finanzierung
oder eines unabhängig weiterhin produktiven Owners. Der reguläre
Turn-Completion-Owner prüft anschließend unverändert den Zugabschluss.

Ein angebotener Encounter-Tausch von ICE aus R&D darf keinen für dieselbe
Action-ID, dasselbe Fort und dasselbe Rez-Fenster ausdrücklich
nichtproduktiven Defense-Befund erneut als Punish-Route anbieten. Das gilt
auch bei einer unbekannten Ressourcenwirkung, nicht nur bei einer verletzten
Creditreserve. Ein fehlender Befund gilt nicht als Ablehnung. Ist die
öffentliche Runstart-Stärke eines Breakers bereits ausgewürfelt und der
Pfad dadurch exakt bewertbar, bleibt ein produktiver Rez zulässig.
Die nativen Arena-Gegenfälle trennen bereits vor dem Run installierte
Breaker von einer echten Installation nach dem Runstart; keine Teststellung
darf eine von der Engine bereits aufgelöste Stärke als unbekannt behandeln.

Die Implementierung liegt unter `packages/ai/src/corp/punish/`:
`punish-signals.ts` bewertet aktuelle Engine-Quotes und beobachtete
Gelegenheiten; `punish-preparation.ts` bündelt die vorhandene Vorbereitung.
`punish-campaign-plan-module.ts` besitzt Discovery, Assessment und
Materialisierung des Roots. Typen und Routenkriterien werden innerhalb der
Familie mit dem Ausführungs-Owner geteilt. Gemeinsame side-sichere Karten-,
Ziel- und Kostenfakten liegen in `runtime/visible-action-facts.ts`.

Der entscheidungslokale Quote-Adapter fragt Routen im Corp-Hauptfenster an.
Fachlich unvollständige Engine-Quotes bleiben auswertbar und können neben
zertifizierten Routen stehen. Ein technischer Aufruffehler, eine abgelehnte
Anfrage oder eine ungültige Antwortbindung beendet die betroffene Entscheidung
mit `engine_quote_contract_failed`. Die strukturierte Diagnose nennt die
gebundene Anfrage und den technischen Grund ohne den Rohfehler des Anbieters.

**Klasse:** `strategic_campaign` oder `development_project`
**Rolle:** dormant/Background/Vordergrund
**Status:** registrierter produktiver Owner; Fähigkeitsgrenzen siehe Einstieg.

Verantwortung:

- aus Deckstrategie ableiten, welche Tag-, Trace-, Credit-Denial- und
  Damage-Linien belastbar getragen werden;
- benötigte Komponenten und Reihenfolge verwalten;
- gegnerische Triggerbedingungen beobachten;
- Credits und Handkartenquellen reservieren;
- zwischen bloßem Druck, wirtschaftlicher Bestrafung und Lethal unterscheiden;
- auf ein ausführbares Punish-Fenster warten.

Beispielzustand:

```text
strategy: tag_and_bag
tag_source: Chance Observation
damage_sources: Urban Renewal + Scorched Earth
required_credits: 11
required_clicks: 3
trigger: runner_attempted_run_last_turn
runner_grip: 5
projected_damage: 9
viability: dormant
```

Der Plan darf über mehrere Züge bestehen, während Scoring oder Economy den
Vordergrund übernimmt.

Die persistente Asset-Vorbereitung konsumiert die bestehenden Score-Remote-
Reservierungen aus `corpReservedScoreServerIds`. Installation und Rez dürfen
keinen Asset-Root vorbereiten, dessen Slot bereits für die Agenda-Installation
reserviert ist. Andere Remotes, kompatible Upgrades und aktuell quotierte
Punish-Konversionen bleiben davon unberührt. Die Sperre entsteht im
Punish-Signal-Owner; die Action-Disposition nennt den Reservierungskonflikt.
Installation und Rez für Punish benötigen eine eigenständige kanonische
Fähigkeit der installierten Quelle, etwa Tagdruck bei Ziehen oder Zugbeginn,
tagabhängigen Schaden oder gebundene Trace-Unterstützung. Eine Tag- oder
Schadensrolle aus einer Zugriffsreaktion allein liefert diese Vorbereitung
nicht. Reine Zugriffsfallen bleiben bis zu ihrem Zugriffspfad beim Ambush-Owner.

Der Normalzustand dieser Kampagne ist ein lauerndes `watch_window`.
Bei einer vollständigen Route zieht die Kampagne zuerst alle nötigen
Routenklicks von den noch verfügbaren Klicks ab. Die Wirtschaft ermittelt
für jedes aktuelle Angebot den gesicherten freien Ertrag in der verbleibenden
Zeit. Eine wiederholbare Grundgeldaktion darf die Lücke in mehreren Schritten
schließen. Die Berechnung berücksichtigt den noch offenen Einbehalt auf
Einnahmen über die gesamte Folge. Für Karten zählt in dieser Prüfung nur
der erste belegte Ertrag. Der Geldbedarf bleibt an Kampagne, Route und
wirksame Priorität gebunden. Nach jeder Aktion werden Restlücke und Frist
mit der aktuellen Spielersicht erneut geprüft.

Ein einzelner fehlender Tag- oder Schadensbaustein darf im selben Root als
`assemble_components` genau einen P5-Draw-Bedarf öffnen. Voraussetzung sind
bekannte HQ-Komponenten und genügend passende Karten im abgeglichenen R&D
(mindestens 10 %). Jeder Treffer muss mit dem sichtbaren Geld, den sichtbaren
Reaktionen und höchstens drei regulären Corp-Aktionen in einer bedingten Linie
mehr Schaden als den aktuellen Grip und das aktuelle Handlimit erlauben.
Erfüllte künftige Auslöser, verdeckte Karten und garantierte Flatlines werden
daraus nicht abgeleitet. Eine bereits vollständige Hand oder eine aktuelle
ausführbare bzw. finanzierbare Punish-Route erzeugt keinen Suchbedarf.
Die private Diagnose nennt für jede passende Kartendefinition die Credits
und Klicks derselben bedingten Folge. Der aktuelle Suchklick kommt gesondert
hinzu. Der günstigste und der kürzeste Weg können verschiedene Karten
voraussetzen.

Der bestehende Hand-Owner bindet den Bedarf an genau einen aktuellen
Basisdraw. Die Draw-Arbitration sperrt ihn bei einer konkreten ausführbaren
Score-Linie, akuter ausführbarer Verteidigung oder fehlendem Hand- bzw.
Deckhorizont. Der eigene Cleanup bleibt ohne Zusatzabwurf. Nach dem nächsten
Pflichtdraw ist höchstens eine überzählige Karte zulässig, wenn eine bekannte
Nichtagenda außerhalb des Pakets und der aktuellen Planbindungen als
Abwurfoption übrig bleibt. Der Engine-Horizont nutzt die derzeit sichtbaren
Pflichtquellen (einschließlich gescorter Agenda und Viruszählern); ein neuer
Runnerzug kann ihn verändern. Die Spezialroute für Draw-Ersetzung bleibt
getrennt. Nach dem Ziehen wird mit der beobachteten Karte neu geplant, auch
bei einem Fehlschlag gibt es keinen zweiten Versuch im selben Corp-Zug.

Trace-Tag-Routen nutzen Operationen in HQ, gewertete Agenden und bereits
aktive Assets oder Upgrades mit passender Aktivierung im Corp-Hauptfenster.
Die gemeinsame Erkennung prüft die Tagwirkung bei Erfolg. Die Engine
bestätigt Kontrolle, Zone, Aufdeckung, Fähigkeit, aktuelle Aktion und Kosten.
Für installierte Quellen unterstützt die Vorschau unbedingte Aktivierungen
ohne Nutzungslimit mit Aktions- und Creditkosten. Die Gebotsgrenze folgt
aus dem aktuellen Trace-Profil und den sichtbaren Antworten. Eine Agenda
in HQ oder ein inaktives Asset liefert keine aktuelle Aktivierung.
Verdeckte Runnerreaktionen bleiben unbekannt.

Die Engine-Schadensquote erhält die öffentlichen Zustände nach dem
Tagfenster eines einzelnen direkten Tag- oder Trace-Heads. In jedem Zweig
kann eine sichtbare, durch Trash bezahlte Vollprävention einen passenden
Schadenstreffer abfangen. Eine im Tagfenster geopferte Instanz entfällt,
eine erhaltene darf bewusst für einen späteren, größeren Treffer warten.
Bei sichtbarer, mit Credits bezahlter Prävention von Fleischschaden prüft
die Engine in der Trefferfolge die tatsächlich bezahlbaren Antworten samt
Verzicht und verbleibendem Guthaben. Ein ausgegebener Credit steht für
den nächsten Treffer nicht mehr zur Verfügung. Die Vorschau verwendet
die Präventionskandidaten und Zahlungen der Engine und veröffentlicht
nur aggregierte Grenzen. Der bestehende Punish-Owner
bewertet dieselbe Quote und bindet nach der tatsächlichen Antwort erneut.
Kombinationen mit zusätzlichen Tagquellen, gekoppelten Präventions- oder
Ersatzwirkungen behalten ihre ausdrückliche Quote-Grenze.

Wenn die Engine bereits die Korp-Auswahl zum Durchlassen verhinderten
Fleischschadens geöffnet hat, bleibt der einzelne aktuelle Resolve-Head im
gebundenen `rules.window_resolution`-Fenster. Der spezialisierte
[Schadensresolver](../../../packages/ai/src/corp/punish/meat-damage-buythrough.ts)
verwendet ausschließlich die aktuelle typisierte `allow_meat_damage`-Menge
und deren Engine-Preis, nicht Kartenname, private Hand oder neue Planwahl.
Er wählt die kleinste angebotene Menge oberhalb der öffentlichen Handgröße;
weitere Prävention oder Ersatz bleibt möglich, kein garantierter Flatline.
Ohne solches Angebot und ohne gebundenen anderen Payoff ist die gültige
Nullzahlung die bewusst konservative Entscheidung. Fehlende oder manipulierte
Bindungen scheitern geschlossen. Die [native Regression](../../../packages/ai/src/corp/punish/meat-damage-buythrough.native.test.ts)
prüft bezahlte und nicht bezahlte Originalmechanik, aktuelle Auswahl, Replay
und ungültige Angebotsbindungen.

Auch getaggtenabhängiger Meat-Schaden aus einer gescorten Agenda gehört in
diese Quote-Anfragen. Die kanonische aktivierte Corp-Main-Fähigkeit liefert
die Capability-Identität; die Engine prüft Score-Zone, Tagbedingung, Kosten,
Schaden und aktuellen LegalAction-Head. Der Payoff darf einzeln oder neben
einer Schadensoperation laufen. Nach einer Aktivierung wird die wiederverwendbare
Quelle im neuen Zustand erneut gequotet; dieselbe Quelle wird nicht doppelt
in einer vorausberechneten Route gebucht. Ein Profil- oder Legalitätsnachweis
allein ersetzt diesen produktiven Übergang zur Punish-Route nicht.

Das gilt auch für die deklarierte Scored-Agenda-Domäne mit getaggtenabhängigem
Meat-Schaden und Handgrößenfolge. Ihr Engine-Produzent veröffentlicht die
kanonische Capability, Schadenstyp und exakt null Creditgewinn. Discovery und
Quote konsumieren diesen vorhandenen Mechanikvertrag; die Quote zertifiziert
Score-Zone, Tagbedingung, Kosten und den aktuellen Head. Die Schadensquelle
verwendet die aktivierte Action-Familie mit passender Capability-Bindung.
Der explizite Schadenempfänger bleibt im AI-DTO erhalten: Schaden am Gegner
ist keine ungeklärte eigene Zusatzkost. Fehlender Empfänger und Eigenschaden
behalten ihre strikten Kostenprüfungen. Paarung 706/D172 belegt eine legal sofort tödliche Ein-Aktions-Route,
die sonst hinter Ressourcen-Trash verborgen blieb.

Dieselbe Schadensroute entdeckt gerezzte Assets und Upgrades in tatsächlich
installierten Roots. Virtuelle Archives-Roots sind keine installierten Quellen.
Die Engine zertifiziert Root-Zone und Servermitgliedschaft, Rez-Zustand,
kanonische Corp-Main-Capability, Tagbedingung und aktuelle LegalAction. Dieser
Slice unterstützt feste Klick-/Creditkosten und nicht limitierte Aktivierungen;
verbrauchende oder anderweitig limitierte Fähigkeiten bleiben fail-closed.
Auch hier wird eine wiederverwendbare Quelle nach jeder Aktion neu gequotet.

Spezielle Schadensaktivierungen, deren Engine-Aktionsfamilie `gain_credit`
lautet, veröffentlichen am erzeugenden Engine-Pfad ausdrücklich
`gainCreditsAmount: 0` und den tatsächlichen Schadenstyp. Ein noch nicht
aufgelöster Würfel-Tag-Schaden trägt nur `potentialDamageAmount` und
`randomTagThresholdDamage`, keinen garantierten `damageAmount`. Die vorhandene
Semantik für exakt null Creditgewinn trennt diese Actions von liquider
Wirtschaft. Würfel, Schaden, Kosten und Replay bleiben Engine-Autorität.

Beim Aufbau einer Tag-Quelle prüft `corp.punish_campaign` jedes angebotene
Zielfort einzeln. Ersetzt eine Installation im einzigen Hauptplatz ein
eigenes Asset derselben Definition, gewinnt die Kampagne keine weitere
Quelle. Diese Variante trägt keinen Aufbauplan. Eine zusätzliche Quelle
in einem anderen Fort bleibt zulässig. Die Engine bietet den Austausch
weiterhin an. Die [native Prüfung](../../../packages/ai/src/corp/punish/asset-replacement.native.test.ts)
deckt eine offene und eine verdeckte eigene Quelle ab.

Für den aktuellen Wurf gegen die Tagzahl veröffentlicht die Engine im
Angebot die Zahl der Würfelseiten und der Trefferseiten. Die Auflösung
verwendet dieselbe Schwelle. Beide KI-Eingaben übernehmen den möglichen
Schaden getrennt von garantiertem Schaden. `corp.punish_campaign` bindet
die einzelne Aktivierung an das gerezzte Exemplar, das aktuelle Angebot
und den Klickpreis. Null Trefferseiten liefern keine Schadensoption.
Der Wert berücksichtigt den Trefferanteil und die sichtbare Handgröße.
Ab einer Trefferchance von mindestens der Hälfte ohne sichtbaren
Fleischschadenschutz gilt P4, sonst P5. Auch bei sechs Trefferseiten
bleibt eine Präventionsantwort möglich. Der Plan beansprucht keinen
sicheren Sieg und endet am öffentlichen Zufallsergebnis. Solange die
Aktivierung verfügbar ist, erhöht die Vorbereitung eines weiteren
Exemplars derselben Karte die aktuelle Trefferchance nicht. Der Planer
bewertet eine solche Vorbereitung nach der Auflösung erneut.
Die [native Regression](../../../packages/ai/src/corp/punish/tag-threshold-damage.native.test.ts)
prüft den Wettbewerb mit Austausch, Einkommen und einer sofortigen Wertung.

Die Vorbereitung erkennt Trace-Support an den tatsächlich erzeugten typisierten
`trace_credit`-Effekten. `scope: trace` unterstützt sichtbare eigene Trace-Quellen
unabhängig vom Installationsserver; `scope: fort` benötigt eine Trace-Quelle
im gebundenen Fort. Ohne sichtbare Quelle bleibt die Vorbereitung unproduktiv.
Eine globale Counter-Pool-Karte erreicht damit den bestehenden vorbereitenden
Punish-Root und seinen materialisierten Step, aber weder liquide Credits noch eine
garantierte spätere Trace- oder Lethal-Quote. Score-Slot-Reservierungen und
Finanzierungsgrenzen bleiben Teil derselben Zulassungsprüfung.

Eine aktuell ausführbare, Engine-gequotete materielle Handzerstörung gegen
einen bereits getaggten Runner beansprucht bei garantierter oder nur von der
Runnerantwort abhängiger Wirkung P3 als auslaufende Konversion.
Dieser Anspruch bleibt am Punish-Root und wird an dessen exakten
Ausführungsschritt delegiert. Vor der Tag-Erzeugung bleibt eine nichttödliche
Schadensvorbereitung P4; geringer Chip-Schaden bleibt P5. Terminale Routen
behalten ihren strengeren Nachweis. Gewöhnlicher Score-Support darf das
aktuelle Konversionsfenster nicht allein durch eine alte Prioritätsbindung
verdrängen.

Auch ein auslaufender direkter Tag benötigt für P3 eine garantierte oder
öffentlich begrenzt von der Runnerantwort abhängige Engine-Quote. Meldet die
Engine wegen verdeckter installierter Runnerreaktionen `not_guaranteed`, darf
der Opportunity-Produzent keinen starken Prioritätsclaim daraus ableiten.
Ohne einen anderen zertifizierten positiven Payoff bleibt die Route beobachtend;
eine spätere aktuelle Quote bewertet sie erneut. Die Prioritätsvalidierung und
die Unkenntnis der verdeckten Karten bleiben unverändert erhalten.

Die ausgewählte Route ist variabel. Sie verwendet nur so viele aktuell
vorhandene Komponenten, wie nach Runner-Handzahl und sichtbarer Prävention
notwendig sind. Vier sicher wirksame Damage sind bei drei Runner-Handkarten
lethal; bei vier Handkarten sind exakt vier Damage noch keine Flatline. Ein
zusätzlicher Damage-Step darf daher weder pauschal verlangt noch unnötig
ausgeführt werden.

**Empfehlung und freier Vergleich.** Markierungen, Traces, Creditverlust,
Hardware und Schaden gehören zur selben Kampagne. Oldboys Empfehlung
folgt der [Priorität der Kampagne](../../../packages/ai/src/corp/punish/punish-priority.ts)
und der Reihenfolge der zulässigen Folgen. Für Maestro liefert die
[Kampagne](../../../packages/ai/src/corp/punish/punish-outlook.ts) je
aktuellem Befehl die vollständigen Auskünfte der begrenzten Anfrage.
Sie unterscheidet den Befehl selbst, seine Finanzierung, einen möglichen
Treffer beim Nachzug und eine Vorbereitung. Der Vergleich erhält die
Messgrößen ohne interne Kennungen, Rang oder Punkte der Kampagne.

**Zeit und Zahlung.** Die [Engine](../../../packages/engine/src/game/view/corp-punish-route-quotes.ts)
prüft jede Quelle und die Reihenfolge der Zahlungen. Für Operationen
und Gebote zählen frei verfügbare Credits. Einbau- und Rez-Guthaben
bleibt auch in einer Probe mit zusätzlichem Geld zweckgebunden.
Ein sicherer Zufluss vor dem Gebot kann den nötigen Anfangsbestand
senken. Dieselbe Kopie darf in der Zwischenzeit keine andere Zahlung
finanzieren. Die [sichtbare Verteuerung](../../../packages/engine/src/game/payment/corp-operation-surcharge.ts)
gilt je Operation in HQ, auch bei der Vorauswahl und in den bedingten
Kosten eines Nachzugtreffers. Aktivierungen behalten ihren eigenen Preis.
Bei X bestimmt der aufgedruckte variable Anteil die Zielzahl. Die Engine
bindet den Gesamtpreis einschließlich Aufschlag. Beide Angaben müssen
zur aktuellen Aktion passen.

**Folgen und Wissen.** Maestro erhält den Auslöser, die Markierungen,
die aktuellen freien Credits, den Zeit- und Geldbedarf und die Grenzen
der möglichen Zahlungen und Schäden. Die Angabe, ob der Schaden die
Handgröße übersteigt, gilt für die sichtbaren Antworten und zusammen
mit der ausgewiesenen Gewissheit. Ein möglicher Wurf, eine noch freie
Runner-Antwort und eine unbekannte Reaktion bleiben unterscheidbar.
Ein Einbau nennt die vorbereitete Wirkung und gegebenenfalls den
Austausch derselben Quelle. Bei einer Ressourcenaktion bleiben Rückgabe,
Entsorgung und spätere Zielwahl getrennt. Würde die Entfernung einer
Punktesperre dem Runner unmittelbar den Sieg geben, gilt der Ausschluss
auch bei Maestros direktem Einstieg.

**Nach einem fremden Schritt** prüft die Vorschau die verbleibenden
Karten und die aktuelle Engine-Auskunft der erreichten Stellung.
Ein fehlender Auslöser oder eine verbrauchte Quelle, fehlende Zeit
und eine unbekannte Folge sind kein neuer Ausführungsauftrag.
Bei fehlender oder veralteter Auskunft erlöschen die bisherige
Schrittfolge und die Befehls- und Gebotsbindung. Die [Einzelabnahme](projekt-meister.md#einzelabnahme-der-bestrafungsplanung)
dokumentiert die Fälle und die verbleibenden Bewertungsgrenzen.

### Bedingter Sieg durch Schaden im freien Vergleich

**Heutige Grenze.** Der [Vergleich von H](../../../packages/ai/src/simulation/corp-plan-competition.ts)
kennt keinen gemeinsamen Endpreis für Schaden, Tags, verlorene Runner-Credits
oder Hardware. Betrifft das eine Bestrafungsroute, bleiben andere messbare
Einstiege vergleichbar. `unpriced_punish_effect` kann die Grenze bei weniger
als zwei messbaren Angeboten benennen. Eine offene Referenz erlaubt bei
mehreren messbaren Alternativen deren Vergleich ohne Wechsel
(`conditional_reference`). Die [Prioritätsprüfung](../../../packages/ai/src/corp/punish/punish-priority.ts)
für eine aktuell belegte Schadensfolge bleibt davon unberührt.

**Ziel für den ersten Versuch in [Meister](projekt-meister.md#umsetzungsplan-für-maestro).**
Der zusätzliche Siegweg darf eine freie Wahl nur durch einen belegten
Vorteil gegenüber der bisherigen Wahl von H ändern. Für beide Einstiege
dieselbe Ausgangssicht und Frist verwenden. Der [Maßstab für Fachgrößen](turn-campaign-planner.md#fachgrößen-im-freien-vergleich-von-maestro)
schließt einen pauschalen Bonus für möglichen Schaden aus.

1. **Entscheidungen zeitlich binden.** Für beide Wege die jeweils möglichen
   Runner-Antworten prüfen. Dieselbe bis dahin erkennbare Lage verlangt
   dieselbe eigene Reaktion. Defense wägt Aktivierung und Verzicht vor einem
   Zugriff ab. Erst neue Beobachtungen dürfen spätere Reaktionen verändern.
   Eine Aktivierung kann den Zugriff selbst verhindern. Keinem Weg einen
   auf dem anderen Weg beobachteten Diebstahl unterstellen.
2. **Den Ausgang belegen.** Bestrafung prüft Auslöser, weiter bestehende
   Tags, rechtzeitige Klicks und Credits sowie Schaden je Paket nach
   Prävention und Ersetzung. Für die Hand zählt die dann öffentlich bekannte
   Zahl, im Voraus nur ein belegter Bereich einschließlich möglicher Änderungen.
   Jede Abwehrquelle nur im verfügbaren Umfang verbrauchen. Gleich viel
   wirksamer Schaden wie Handkarten leert die Hand. Erst mehr Schaden kann
   bei ausbleibender Rettung die Partie beenden. Ungeklärte Abwehr bleibt
   offen. Ein vorheriger Runner-Sieg schließt die Gegenaktion aus.
3. **Antworten vergleichen.** Je zulässigem Szenario gilt ein gesicherter
   Corp-Sieg vor einer laufenden Partie und diese vor einem gesicherten
   Runner-Sieg. Zwei laufende Partien nach denselben belegbaren Folgen
   vergleichen, insbesondere Wertungsfrist, Zugriffsrisiko und verfügbare
   Mittel. Für einen Vorteil durch den zweiten Siegweg darf keine relevante
   Folge schlechter sein. Unbewerteter, überlebbarer Schaden allein begründet
   keinen Vorteil. Schutz und Gegenangriff dürfen dieselben Mittel nur in
   einander ausschließenden Verläufen beanspruchen.
4. **Wechsel begrenzen.** Nur wechseln, wenn der neue Weg unter jeder
   zulässigen Antwort mindestens gleich gut und in mindestens einem
   nachweislich möglichen Fall besser ist. Verändert ein Einstieg die
   Antwortmenge, die unterschiedlichen Möglichkeiten vollständig einbeziehen.
   Die bisherigen und neuen Antworten müssen sich aus derselben zulässigen
   Sicht begründen lassen. Eine nur auf einem Weg mögliche Niederlage darf
   beim Zuordnen der Fälle nicht verschwinden. Ohne vollständige Abdeckung,
   bei gegenläufigen Vorteilen oder entscheidenden Lücken die bisherige
   zulässige Wahl behalten und die offene Bedingung ausweisen. Weder
   Gleichverteilung noch die Häufigkeit eines historischen Verlaufs annehmen.

Diese Regel begrenzt nur Wechsel aufgrund des zusätzlichen Siegwegs.
Sie ist kein allgemeines Veto gegen den Vergleich messbarer Alternativen.
Sie erteilt keine Handlungsbefugnis hinter einer [Beobachtungsgrenze](turn-campaign-planner.md#72-grenzaktion-statt-scheinfortsetzung).
Nach der Beobachtung binden die zuständigen Pläne die aktuellen Angebote neu.

## 8. `corp.execute_punish_sequence`

`corp/punish/punish-sequence-plan-module.ts` besitzt den ausführenden
Kindplan. `punish-plan-support.ts` bindet aktuelle Head-Kandidaten und
beobachtungsabhängige Fortsetzungen; `punish-route-quote-input.ts` erzeugt
begrenzte Quote-Anfragen und `punish-trace-binding.ts` bindet das bereits
gequotete Gebot an die aktuelle private Engine-Choice. Angebot und Choice
müssen in Seite, Timing, StateVersion und Optionsmenge übereinstimmen.
Das bereits gequotete Gebot muss genau einer auswählbaren Option entsprechen.
Der Hauptplan bleibt `corp.punish_campaign`. Eine bereits gebundene
Antwort mit ausschließlich `resolve_choice` erzeugt keine neuen
Routenanfragen. Das geprüfte Gebot läuft mit dem Scheduler-Ergebnis
bis zur Entscheidung. Die Engine validiert beim Vollzug erneut.

Jede angebotene Ausführungsfolge gehört zu einem konkreten Bedarf
der Kampagne. Bei gleicher Priorität können mehrere ausführbare
Befehle denselben Bedarf bedienen. Mehrere Folgen mit identischem
Einstieg ergeben nur einen aktuellen Befehl. Die Kampagne hält die
bevorzugte vollständige Folge für dessen Ausführung bereit.
Eine im Vorrang zurückgestellte Aktion bleibt als solche erkennbar.
Im freien Vergleich kann Maestro sie mit eigener Priorität und
eigenem Bedarf prüfen, sofern die Engine sie aktuell bestätigt.
Ein belegter P1-Abschluss bleibt gebunden. Spätere Schritte, bloße
Beobachtungen und Geldaufträge verleihen keine Ausführungsbefugnis.

[Die gemeinsame Routenauskunft](../../../packages/ai/src/corp/punish/punish-route-facts.ts)
verknüpft den aktuellen Befehl mit Kosten, Markierungen, Schaden,
Creditverlust und öffentlicher Hardwarewirkung. Der
[Kandidatenindex](../../../packages/ai/src/actions/semantic-candidate-index.ts)
behält alle Deutungen einer Aktion für genau diese Eingabe und Liste.
Die Suche unterscheidet die Zwischenziele der Routen. Nach der
[Planwahl](turn-campaign-planner.md#gemeinsame-planwahl-der-corporation-im-simulator)
tragen Elternplan und Kind nur die gewählte Folge. Der private Auftrag
bewahrt Quellen in Reihenfolge, Kosten und gegebenenfalls das Gebot.
Für die unmittelbar folgende Auswahl prüft
[`immediatePunishOrder`](../../../packages/ai/src/corp/punish/punish-selected-route.ts)
den aktiven Ausführer, den offenen Bedarf seiner Kampagne, die gespielte
Aktion und die Version. Bei einem Trace muss das Gebot mit dem Auftrag
und der Quelle im aktuellen Trace übereinstimmen.

Nach einer beobachteten Runner-Antwort ermittelt die Kampagne die
verbleibenden Schritte aus der aktuellen Sicht und der neuen Auskunft
der Engine. Der Ausführer kann weder die alte Aktion wiederverwenden
noch selbst ein Ersatzziel wählen. Wird ein Schritt am weiter vorhandenen
Spielerziel nicht erneuert, erhält er `proposal_not_renewed`. Ein neuer
Ausführer belegt allein keine Verdrängung durch eine höhere Klasse.

Die Risikovorschau prüft öffentliche Auslöser einer möglichen privaten
Antwort. Bei Schaden und nicht leerer Runner-Hand bleibt sie vor der
Aktion an `information_boundary` stehen. Ein anderer Modus derselben
Karte wird anhand der angebotenen Fähigkeit separat geprüft. Der reale
Schadensverlauf und ein mögliches Antwortfenster folgen aus der Engine.

Bei Operationen mit mehreren Spielweisen bindet der aktuelle Einstieg
die kanonische Fähigkeit zusätzlich zur Karteninstanz. Schon die
[Vorauswahl](../../../packages/ai/src/corp/punish/punish-route-quote-input.ts)
vergleicht die Fähigkeit aus `abilityRef` und dem Aktionsangebot mit
der gesuchten Fähigkeit. Ohne Markierung kann *Außendienstbudget* Geld
liefern. Der Schadensmodus ist dann nur als späterer Schritt nach einer
Markierung zulässig. Jede Variante trägt ausschließlich die Wirkung
ihrer Fähigkeit. Ausgehender Schaden nennt den Runner als Empfänger.
Wirtschaft und Bestrafung verwenden die jeweils passenden Angebote.
Prävention und Credit-Ersatz bleiben bei den zuständigen Modulen.
Die native Regression
`packages/ai/src/runtime/field-operations-budget.native.test.ts` prüft
Economy, Einzel- und Zweikopien-Flatline sowie beide Fortsetzungsfenster.

Bei einem Trace-Head enthält die vollständige Engine-Quote das Gebot für
genau diesen Step. Das Budget der Route verwendet den Betrag an regulären
Corp-Credits aus der Zahlungsauflösung. In Classic Blind wird der Betrag
erst beim Aufdecken gebucht. Die simulierten Runner-Antworten müssen
denselben Zahlungsbetrag belegen. Zusätzliche Zahlungs- und Linkfenster
liegen außerhalb dieser Quote.

Die Routensuche hält pro Länge eine begrenzte Auswahl sichtbarer
Schadenskombinationen. Sie berücksichtigt aktuelle Einstiege, bekannte
Operationskosten samt Aufschlag, freie Credits, verbleibende Klicks und
die Handgröße des Runners. Sie fragt höchstens acht Folgen mit bis zu
sechs Schritten an. Austauschbare Kopien einer Operation belegen für dieselbe
Reihenfolge einen Platz. Mehrere Schritte dürfen verschiedene Instanzen
dieser Operation verwenden. Die
Auswahl behält Vertreter für Tag-Druck, Credit-Denial, Hardware-Trash und
Schaden gegen Agendapunkte. Ausführbarkeit und Priorität folgen erst aus
der aktuellen Engine-Quote.

Bei variablem Hardware-Trash bindet jede Anfrage eine konkrete positive
LegalAction. Auch unter dem gemeinsamen Routencap bleiben die günstige
Variante und ein Vertreter mit größter angebotener Zielmenge erhalten.
Fehlt jede positive aktuelle Variante, kann die Engine den finanziellen
Mindestbedarf quotieren. Der Punish-Owner vergleicht den gequoteten
Mindestverlust an Runner-Credits und die zertifizierte Trash-Menge mit den
gesamten Korp-Kosten. Die Wertung sättigt mit wachsender Wirkung und setzt
ein Hardware-Ziel für den Vergleich mit vier Runner-Credits an.
Die [Hardwarebewertung](../../../packages/ai/src/corp/punish/punish-hardware.ts)
ordnet nur aktuell zulässige öffentliche Ziele nach dem sichtbaren
Verlust. Sie berücksichtigt Installationskosten und zählt zwingende
Folgeverluste einmal. Der Vergleich erhält die Verlustmenge und deren
Installationskosten. Der private Auftrag zum aktuellen Einstieg hält
die zulässigen öffentlichen Positionen, X und die gewählten Positionen
in Reihenfolge fest. Die Kennung entscheidet bei Gleichstand.

Die [Zielwahl](../../../packages/ai/src/runtime/corp-hardware-trash-choice.ts)
ordnet diesen Positionen die aktuell angebotenen Optionen zu. Ihre
Anzeigereihenfolge darf sich ändern. Fehlende Bindung, abweichende
Quelle, geänderte Auswahlzahl, gesperrte oder ausgetauschte Ziele
stoppen die Entscheidung mit `window_origin_missing`. Eine Vorschau
ohne gespeicherten Auftrag berechtigt zu keiner späteren Auswahl.
Die Engine prüft den Befehl beim Ausführen erneut.

Die [Gegenprobe](../../../packages/ai/src/runtime/corp-punish-route-power-grid-real-engine.test.ts)
bietet *Stromnetzüberlastung* und *Kontosperrung* am selben Brett an.
Bei einem Runner-Credit entfernt die Corp zwei Hardwarekarten für zwei
Credits, bei achtzehn Runner-Credits spielt sie *Kontosperrung*.

**Klasse:** `bounded_sequence`
**Rolle:** Kind von `corp.punish_campaign`
**Status:** registrierter produktiver Owner; Fähigkeitsgrenzen siehe Einstieg.

Mögliche Phasen:

```text
validate_trigger
apply_tag_or_trace
win_or_price_trace
apply_credit_denial
apply_damage
confirm_lethal_or_complete
```

Vor Beginn wird die ganze Route geprüft:

- Kosten und Klicks;
- Trace-Garantie oder erwartete Gebote;
- Tagbedingung;
- Runner-Handpuffer;
- Damage-Summe und Prävention;
- legale Reihenfolge.

Für die Trace-Komponente prüft die Engine-Quote sämtliche aktuell legalen
Corp-Gebote aufsteigend. Die gedruckte Trace-Stärke begrenzt im offenen
Profil die Zahlung nicht; ein teureres, aber gegen die sichtbare maximale
Runner-Antwort garantiert erfolgreiches Gebot erhält seine exakten Kosten.
Ohne eine solche finanzierbare Garantie bleibt die reaktive Route getrennt
ausgewiesen. Profilgrenzen stammen ausschließlich aus den Engine-Optionen.

Die Finanzierung muss innerhalb der übrigen Klicks nachweislich
ausreichen. Die Wirtschaft berücksichtigt Zahlungsabzüge und die
Wiederholbarkeit der Grundaktion. Der Auftrag reserviert alle
Quellinstanzen der Folge. Eine zusätzliche Kopie kann weiterhin Geld
liefern. Nach jeder tatsächlichen Einnahme prüft die KI Bedarf und
Abschluss neu. Die
[nativen Gegenproben](../../../packages/ai/src/simulation/corp-punish-alternatives.native.test.ts)
prüfen beide Bots, den konkreten Vollzug und das Replay.

Bleibt der Sieg in drei Aktionen nachweisbar, behalten die dafür
nötigen Schritte Vorrang vor *Kontosperrung*.

Eine installierte Fleischschadensquelle mit Agendapunktkosten kann als
einzelner, bereits legaler Abschluss eintreten. Der Anfrageadapter bindet
die sichtbare CardSpec-Capability an die aktuelle Action-ID. Die Engine
bestätigt Klick, Agendapunktpreis, Schadensempfänger, Taggrenze und
Präventionsgrenze. Die Quote beschreibt die nachgewiesene Einzelaktion.
Der Punish-Owner gibt die Punkte nur aus, wenn der bestätigte
Mindestschaden den aktuellen Handpuffer übersteigt. Verdeckte installierte
Runner-Ressourcen halten den Antwortausgang offen.

### Schaden beim ersten tatsächlichen Tag-Erhalt

Der Compiler projiziert `first_runner_tag_each_turn_damage` als typisierten
`tag_punish_payoff` mit Capability, unabhängigem Schadenswert und Schadensart.
Der bestehende Punish-Owner erkennt die Reaktion nur im tatsächlichen eigenen
Punktebereich. Sie ist weder eine ausführbare Damage-Action noch ein Beleg,
dass bereits vorhandene Tags den Auslöser verbraucht haben.

Bei bereits getaggtem Runner hält die begrenzte Routenvorauswahl einen
zusätzlichen Tag-Präfix mit Folge-Damage offen, wenn öffentlich sichtbare
gewertete Empfangsquellen einen terminalen Beitrag ermöglichen könnten.
Gedruckte Beträge dienen nur der Vorauswahl. Ein verbrauchter Erstempfang,
Prävention, tatsächliche Kosten und der Mindestschaden folgen aus der
gebundenen Engine-Quote. Der native Test zeigt die P1-Route Datenpool® von
Zetatech und Urban Renewal mit noch nicht ausgelöster Notfallvollmacht, zwei
zertifizierte aktuelle Schritte unter demselben Root und ein Flatline-Replay.
Bei bereits ausgelöstem Empfang bleibt dieselbe Kombination unter P1.

Die Engine-Punishquote verwendet den echten Tag-/Trace-Präfix nach dessen
Quellkosten. Sie hält die normal gebundene Schadensfolge vor Zufallsabwürfen
an und quotiert die einzelnen Pakete mit demselben Präventionsverbrauch wie
die Ausführung. Ein verbrauchter Erstempfang, vollständige Tagvermeidung,
mehrere gewertete Quellen und Damage-Prävention bleiben getrennte Fakten.
Späterer Schaden derselben Route kann eine zuvor verbrauchte Schutzquelle
nicht erneut nutzen. Neue Information, nicht modellierte Antworten und
erschöpfte Projektionsbudgets bleiben ausdrücklich unvollständig.

`runtime/first-tag-receipt-damage.native.test.ts` beginnt vor der tatsächlich
gewählten Tagoperation mit allen legalen Konkurrenten und dem produktiven
`quoteCorpPunishRoute`-Provider. Eine beziehungsweise zwei gewertete Quellen
führen über `corp.execute_punish_sequence` zum nativen Flatline-Ergebnis mit
Replay/StateHash. Ohne Quelle oder nach verbrauchtem Erstempfang entsteht
kein terminaler Damage-Beleg. Zusätzliche Tags dürfen unabhängig davon einen
anderen belegten Punishnutzen haben; ein Aufruf ohne den produktiven
Quote-Provider ist kein Nachweis für dessen reguläre Entscheidungsstrecke.

Die Engine-Regression `game/view/first-tag-receipt-quotes.test.ts` schützt
Trace-Gegenwehr, einmaligen Präventionsverbrauch, unveränderten Ausgangsstate
sowie Unabhängigkeit von verdeckten Gripidentitäten und dem Abwurfseed.
Runner-Selbsttag und die kombinierte Runfolge führen der
[Runner-Vertrag](runner-plan-contracts.md#örtliche-tagzahlung-und-erster-tag-erhalt).

### Freiwilliger Tag-Wurf bei Corp-Zugbeginn

Die Engine publiziert einen eigenen Receipt für Quelle, Ursprungsaktion,
Version, Zahl der vorausgegangenen Runs, Würfel und Trefferseite. Das
Wurfangebot bindet `corp.punish_campaign` an die aktuelle Wahl. Der Plan
bewertet die kostenlose Aussicht auf Tags oder Verbrauch von Runner-Mitteln
und berücksichtigt sichtbare, beliebig wiederholbare kostenlose
Tag-Vermeidung. Der Resolver überträgt die gebundene Auswahl. Die Engine
verbraucht Zufall erst bei ihrer Ausführung. Nummerierte Spielangebote enthalten
weiterhin nur die Anzeige- und Auswahlfakten. `start-tag-roll.native.test.ts`
prüft DTO, Owner, Anwendung und deterministisches Replay.

### Freiwilliger Netzwerkschaden nach einem Fort-Trash

`corp.punish_campaign` besitzt `corp.fort_trash_damage`. Die Entscheidung
bindet aktuelle Run-Stellung, öffentliche gerezzte Quelle, Action-ID,
Choice-ID, StateVersion und exakt angebotene Optionen. Bei knapper
Liquidität verzichtet der Plan, außer der sichtbare Handstand bedroht den
Runner unmittelbar. Das ist keine Flatline-Garantie: Die normale
Schadensverhinderung bleibt ausdrücklich offen. Der Resolver führt nur den
gebundenen Plan-Step aus.

### Freiwilliger Tag-Trace nach einer Auszahlung

Das Enginefenster `card_effect.optional_trace` gehört zum bestehenden
`corp.punish_campaign`. Dessen Signal bindet die aktuelle Quellinstanz,
Action-ID, Choice-ID, StateVersion und vollständige Optionsmenge an einen
residenten Step; die Serialisierung übernimmt nur dessen gebundene Auswahl.
Ein fehlender oder veralteter Plan scheitert sichtbar. Es gibt keinen
zusätzlichen Chooser und keinen ersatzweisen Pass.

Die Entscheidung berücksichtigt ausschließlich die sichtbare Runner-Link-
und Zahlungskapazität sowie das aktive Traceprofil. Kostenloser sicherer
Tracedruck oder ein nach bestehender Gebotsbewertung bezahlbarer sichtbarer
Nutzen rechtfertigt das Annehmen; andernfalls bleibt die bereits erhaltene
Liquidität erhalten. Diese P5-Entscheidung behauptet keine lethal Route.
Sie bindet noch kein Gebot: Nach dem echten Tracestart bewertet der normale
Traceowner die dann angebotenen Zahlungen erneut. Die Runbedingung auf dem
Traceeffekt wird nicht als Spielbedingung der vorherigen Geldquelle gelesen.

`packages/ai/src/runtime/incident-log.native.test.ts` führt Annehmen und
Ablehnen mit echten `chooseAiAction`-Entscheidungen, residentem Punish-Step,
erfolgreichem `applyAction` und deterministischem Replay aus.

Bereits vor diesem Fenster umfasst die gemeinsame Punish-Routenquote den
nativ bezahlten Credit-Präfix und die tatsächlich verfügbare optionale
Trace-Fortsetzung. Die Runbedingung wird am echten Übergang geprüft; eine
fehlende Berechtigung oder vorherige Ertragsersatz-Choice erzeugt keine
behauptete Tag-/Siegroute. Der Response-Owner bleibt für das wirkliche Gebot
zuständig.

`creditFlow` trennt erhaltene Credits und erforderliches Anfangsgeld von den
unveränderten Bruttoausgaben der Route. Der Funding-Owner verwendet das
Anfangsgeld; Quellpreis und spätere Gebote bleiben an ihren richtigen
Zeitpunkten zahlbar. Der positive DTO-Leser erhält und validiert diese
Bindung. Native Regressionen für Einsatzprotokoll führen mit allen normalen
Konkurrenzaktionen über die tatsächliche optionale Choice und alle drei
Traceprofile bis zum Schaden aus. Eine zusätzliche Gegenprobe beginnt ohne
Geld: Erst der echte Finanzierungskopf ermöglicht die Quelle, danach gewinnt
dieselbe Route. Die Schadenskarte wird dabei nicht vorzeitig als Einkommen
verbraucht.

## 9. `corp.ambush_and_bluff`

Kostenlose Zugriffseffekte, die ausschließlich weitere Runs auf das
zugegriffene Fort bis Zugende sperren, haben keinen zusätzlichen
Schadens-/Stopwert im aktuellen Run. Das geschlossene Mechanikprofil in
`access-run-prohibition-preparation.ts` verlangt genau einen unbedingten,
nicht optionalen Effekt ohne Kosten, der aus HQ sowie installiert unabhängig
vom Rez-Zustand wirkt. Gemischte oder bedingte Profile werden davon nicht
vereinnahmt. Der Hintcompiler erkennt die Wirkung im vorhandenen
Access-/Ambush-Profil; die fachliche Bewertung bleibt beim Ambush-Owner.

Die Vorbereitung vergleicht eine Installation mit dem kostenlosen Verbleib
in HQ. Mindestens zwei öffentlich belegte Runs auf dasselbe noch vorhandene
Fort im unmittelbar vergangenen Runnerzug erlauben eine begrenzte
Installationsbewertung. Sie behauptet keine zukünftige Runnerentscheidung.
Ohne diesen Nachweis oder bei einer bereits gleichartigen Quelle im Fort
wird keine zusätzliche Installation daraus abgeleitet. HQ, R&D und vorhandene
Remotes folgen den nativen Installationsangeboten. Aktueller Intent,
Quelleninstanz, Ziel, StateVersion und Action-ID bleiben durch den bestehenden
Parent, Setup-Step, Kostenprüfung und Zugrestsuche gebunden.

Die aktuelle Root-Rez-Bewertung verwendet weiterhin
`known-corp-card-access-effect-projection.ts`: Der reine Effekt trägt keinen
zusätzlichen aktuellen Zugriffsnutzen durch Rez. Auch bei ausreichenden
Credits wird deshalb kein wirkungsloser Rez vorbereitet. Nach Auslösung
konsumiert die Runner-KI ausschließlich die von der Engine gesperrten
Runangebote; Vorbereitung und aktuelle Reaktion behalten getrennte Horizonte.
`tests/chrysalid-matrix/remote-retinal-scan/ai.native.test.ts` weist Installation
mit gültigem Plan-Kopf und Zugrestsuche, begründeten HQ-Verbleib, Rez-Verzicht
sowie die Runner-Folgeentscheidung durch echte `chooseAiAction`-Entscheidungen,
erfolgreiche native Ausführung und Replay nach.

Die Programmzielwahl eines installierten Zugriffseffekts vergleicht vor
Installationspreis und Zählern den Verlust aktuell bezahlbarer Antworten auf
bekanntes gerezztes ICE. Sie konsumiert dieselbe reine Coverage-Projektion
wie Defense-Programmtrash und bindet das Ergebnis im Ambush-Step an die
aktuelle Quelle, Choice, Zielmenge und StateVersion. Ein teurer Breaker ohne
aktuellen Beitrag verdrängt dadurch keinen einzelnen passenden Breaker.
Erhaltene Ersatzabdeckung und bereits unbezahlbare Pfade belegen keinen
Coverage-Verlust. Zukünftige Wartung, unbekanntes ICE und ein garantiertes
ganzes Runergebnis werden nicht unterstellt. Hardwareziele behalten ihre
eigene bisherige Bewertung. Native Engine-Ausführung, Replay und die
Gegenfälle führt `corp-access-installed-trash-choice.native.test.ts`.

Die aktuelle Wartungsentscheidung beim Zugriff gehört diesem Owner.
`corp-maintenance-access.ts` nutzt ausschließlich die real angebotene Enter-/
Decline-Paarung mit vollständiger privater Enginequote. Neu verweigertes, vorher
bezahlbares Trashing rechtfertigt die Wartung; bereits unbezahlbare oder auch
danach bezahlbare Zugriffe verbrauchen die Quelle nicht. Quellzustandskosten,
Ziel, Fort, Run, Breach, Zugriff und Version bleiben gebunden. Die neutrale
DTO-Prüfung ersetzt keine Regeln. Unbekannte Runner-Sichtbarkeit beziehungsweise
fehlende oder widersprüchliche Fakten erzeugen keine skalare Ersatzbewertung.

Im letzten Root-Rez-Fenster vergleicht der residente Ambush-Owner die
strukturierten installierten Zugriffseffekte vor und nach einem kostenlosen
Rez. Ein vollständig bekannter höherer Zugriffsnutzen bindet die aktuelle
Rez-Aktion an denselben Trigger-Step. Advancement-Counter sind keine
pauschale Voraussetzung: Setup! benötigt keine; Virus Test Site benötigt
einen tatsächlichen Mehrwert gegenüber seinem ungerezzten Effekt. Unbekannte
Projektionen, andere angegriffene Server und unveränderter Nutzen öffnen
diese Route nicht. Auch die Root-Rez-Bewertung liest die Aktivierungsbedingung
aus CardSpec statt sie aus einem allgemeinen Damage-Hint abzuleiten.

**Klasse:** `development_project` oder `bounded_sequence`
**Rolle:** Background/Vordergrund
**Status:** registrierter produktiver Owner; Fähigkeitsgrenzen siehe Einstieg.

Verantwortung:

- deckstrategisch getragene Ambush-/Bluff-Remotes;
- Contestability statt pauschaler Überhärtung;
- Kosten-/Damage-/Trash-Payoff;
- Wiederverwendung oder Aufgabe nach Expose/Access;
- Abgrenzung zu echtem Scoring-Remote.

Ein unbekanntes Remote allein erzeugt keinen Bluffplan. Das eigene Deck und
die konkrete Hand müssen die Linie tragen.

Auch eine Ambush-Rolle, ein Hint oder eine legale Installation allein erzeugt
keine Planinstanz. Discovery verlangt einen expliziten aktuellen CorpIntent,
der `corp.ambush_bluff` trägt, sowie die konkrete Vorausplanung von
Karteninstanz, Zielserver und Sequenz. Ist eine Ambush-Installationsaktion
sichtbar, aber der erforderliche Intent-/Signalvertrag fehlt, schlägt die
Runtime als fehlende Planmodulabdeckung fail-closed fehl; sie erfindet weder
einen Rollenplan noch eine generische Entwicklung.

Die Versiegelte Lieferung bezieht die Zuordnung zur Fallenstrategie aus den
Planungsannotationen der CardSpec. Der Zugriffseffekt und seine Zahlung
stammen aus der Mechanik. `sealed-shipment.native.test.ts` prüft die freie
Installationsentscheidung im Deck Zoll oder Zunder mit und ohne verfügbare
Zahlung sowie die Folgeentscheidung beim kontrolliert ausgelösten Zugriff.
Bei kostenpflichtigem Zugriff hält Ambush die von Defense bestätigten
Rez-Kosten der Zentralen zusätzlich zur Wertungsreserve frei. Die Prüfung
berücksichtigt den Abgang der Falle aus HQ. Zweckgebundene Installations-
und Rez-Credits decken nur diesen Teil des Aufbaus. Bei vier reservierten
Credits und zwei Credits Zugriffskosten bleibt die Installation mit fünf
Credits legal, der Plan benötigt aber erst Finanzierung. Mit sechs Credits
ist die gesamte Linie bezahlbar.

Für eine gewöhnliche Installation aus HQ, einen Wertungsköder oder eine
F&E-Rückmischung bleibt jedes geeignete Fort als eigener Weg erhalten.
Der Rang eines Forts beeinflusst die Bewertung. Auch ein niedrigerer Rang
erreicht die Zugrestsuche, wenn Finanzierung und aktuelle Priorität es
zulassen. Bei gleichem Ort und gleicher Wirkung können Kopien in Maestro H
eine Vergleichsoption teilen. Die Aktionsbindung bleibt instanzgenau.

Ambush hält einen Agenda-/Asset-Platz für eine finanzierbare Wertung,
einen Abschluss im laufenden Zug oder eine konkrete Frist frei. Legale
Upgrades belegen diesen Platz nicht. Angebote aus HQ schließen kein Fort
für andere Pläne. Erst die installierte Quelle belegt ihren tatsächlichen
Ort. Bei jeder erneuten Planung gilt derselbe Abgleich auf bereits
installierte Kopien in Remotes. Zentralen bleiben davon ausgenommen.

Die sichtbare Zugriffsroute berücksichtigt aktives ICE und das bekannte
Runner-Rig. Eine erreichbare Strecke kann als Köder dienen. Der Wert einer
sichtbaren Sperre oder einer unbekannten Strecke liegt unter dem eines
offenen neuen Forts. Die Schutzbewertung eines Orts wird nur innerhalb
derselben Entscheidung und für dieselbe Eingabe geteilt.

Zu jeder vorbereiteten Zugriffswirkung gehören die Kosten für Rez und
Zahlung, der mögliche Schaden relativ zur Handgröße, Markierungen,
sichtbare Ziele und die Wirkung, die der Abgang aus HQ aufgibt. Die
Wertung gewichtet die entfallende HQ-Wirkung mit dem Kehrwert der
Handgröße. Sie ist eine Heuristik. Sichtbare Schadensverhinderung oder
eine unvollständige Projektion verhindern einen sicheren Schadensschluss.
Ein Runner kann ganz auf den Run verzichten oder ihn abbrechen.

**Auskunft für Maestro H.** Der Auftrag bindet Kopie, Ziel und
Aktion. Die Auskunft trennt Kosten für Einbau und Rez, Zahlung bei
Zugriff, Wertungsreserve, nötige Abwehr der Zentralen und fehlende
Mittel. Ein Ausschluss gilt für den Vorschlag dieses Moduls. Auch ohne
diesen Vorschlag erhält der freie Vergleich für einen legalen direkten
Einbau die belegbaren Zugriffsbedingungen. Eine fehlende Quote bleibt
offen. Oldboys Rang und Drohwert gehören zur Auswahl im Modul.

`prepareAmbushReview` verfolgt eigene bekannte Quellen aus HQ und den
installierten Karten durch die Vorschau. Die Zuordnung bleibt intern
instanzgenau. Der Vergleich sieht je Quelle Ortswechsel, Belegung,
Fortschritt, Aktivierung, die sichtbare Route und die Folgen mit und
ohne Zugriff. Eine Aufdeckung oder ein früherer Zugriff belegt Wissen
nur bei passender Karte am selben Ort. Der öffentliche Rez ist direkt
sichtbar. Fehlende Belege erlauben keine Aussage über die Vermutung
des Runners. Ohne Zugriff bleiben die bereits ausgegebenen Klicks und
Credits verbraucht. Im erreichten Runner-Fenster entfallen abgelaufene
Mittel. Die Zugriffszahlung ist dort noch nicht geleistet.

Für [Maestros Vergleich](turn-campaign-planner.md#fachgrößen-im-freien-vergleich-von-maestro)
bleiben bedingte Wege ohne sicheren Endpreis. Alle anderen behalten
ihre ursprünglichen Indizes. Bleiben wegen des bedingten Zugriffs weniger
als zwei bewertbare Wege, meldet H `conditional_access`. Ist die Referenz
selbst bedingt, zeigt `conditional_reference` bei mindestens zwei anderen
bewertbaren Wegen deren Werte ohne Wechsel. Unbekannte Ziehfolgen und
begrenzte Vorschauen behalten ihre eigenen Vergleichsgrenzen.

Für eine Installation wegen ihres Zugriffseffekts enthält der
Finanzierungsbedarf die gebundenen Installationskosten, einen gegebenenfalls
nötigen Rez und die kanonische Zugriffszahlung. Der Rez-Preis stammt aus der
auf dem Installationsangebot gebundenen Engine-Quote für das projizierte Fort.
Verdeckte Varianten ohne Rez haben keinen Rez-Preis. Wenn die Route Credits
verbraucht, bleiben die gebundenen Score-Reserven verfügbar. Solange Mittel
fehlen, kann der Ambush-Parent über Economy finanzieren, aber weder Root noch
Setup-Step materialisieren die Installation. Nach Finanzierung wird aus dem
aktuellen Angebot neu gebunden. Ein Köder mit konkret gebundener Folgeagenda
hat einen eigenen Setup-Vertrag.

Jede ausführbare Ambush-Instanz bindet die konkrete sichtbare
Karteninstanz und die aktuellen `actionIds`. Owner und Materializer prüfen
bei vorhandenen IDs ausschließlich diese Route; eine zweite Kopie derselben
Definition am selben Server ist ein eigener Plan und keine austauschbare
Geschwisteraktion. Install-, Advance- und Trigger-Phasen behalten dieselbe
Instanzidentität. Nach jedem State-Wechsel werden nur die dann legalen
Action-IDs neu entdeckt; eine fehlende kartenspezifische Phasensemantik darf
nicht durch Definition-, Server- oder Rollenfallbacks ersetzt werden.

Am letzten ICE eines angegriffenen Remotes vergleicht Defense die
aktivierbare Abwehr mit dem Verzicht auf Rez. Das kommt infrage, wenn
die einzige Karte im Fort eine aktuell wirksame, bezahlbare Falle ist,
ihr Schaden die sichtbare Hand übersteigt und keine sichtbare oder
unbekannte Verhinderung entgegensteht. Der Rez müsste den Zugriff
blockieren oder die spätere Zahlung gefährden. Dafür zählt die aktuelle
Karte im Fort auch nach einem Neustart der Planung. Eine weitere zu
schützende Karte, ein überlebbarer Zugriff oder eine noch ausstehende
Aktivierung begründen diesen Vorrang nicht.

Eine Zugriffszahlung bindet nur das aktuelle Auswahlfenster. Bleibt
die Quelle an ihrem Ort liegen, prüft die nächste freie Planung ihre
Wirkung, das Wissen des Runners, die verfügbare Finanzierung und mögliche
Folgen erneut. Eine alte Zahlungswahl und die abgeschlossene Installation
verfallen. Zerstörung, Ersatz oder Ortswechsel beenden diesen Anspruch.
Ein neuer Zugriff braucht wieder eine aktuelle Engine-Auswahl.
`simulation/corp-ambush-alternatives.native.test.ts` prüft die Übergaben
für Oldboy und Maestro H mit Engine-Aktionen und Replay.

Ein vorbereiteter installierter Access-Effekt kann den Rez seiner Quelle
benötigen. Am exakt erreichten Quellserver bindet der residente Ambush-Owner
die aktuelle Root-Rezaktion auch bei positiven Creditkosten als Trigger.
Diese aktuelle Trigger-Discovery verlangt keine frühere Ambush-Planinstanz:
Auch eine von einem anderen Owner installierte Quelle wird über ihre eigene
Instanz, den tatsächlich erreichten Server und den aktuellen LegalAction-Satz
gebunden. Die vorhandene Vorher-/Nachher-Projektion muss einen bekannten
zusätzlichen Zugriffseffekt belegen. Das eröffnet keine neue Installation
ohne den dafür erforderlichen Strategie- und Intentvertrag.
Er prüft den bekannten zusätzlichen Effekt nach Rez mit dem verbleibenden
Creditbudget; spätere Access-Zahlungen und gebundene Score-Reserven müssen
gemeinsam finanzierbar bleiben. Vorherige ICE-Fenster, fremde Zielserver,
fehlende Wirkung und unbekannte Kosten begründen diese Route nicht.
Installation und Advancement allein belegen daher noch keine wirksame
Verwendung einer rezpflichtigen Falle wie Experimental AI.

Die access-zonenbezogene Vorbereitung ergänzt den bestehenden Ambush-Owner:
Eine eigene Asset-Quelle mit kostenlosem Self-Shuffle beim Rez und
R&D-Zugriffseffekt darf als exakt gebundene Install-/Rez-Folge auftreten.
Installation kostet weiterhin einen Klick. Die Planung behauptet keinen
Schaden am Remote. Ein verdeckter Köder darf für bestehendes ICE oder neben
einer finanzierbaren Drei-Advance-Agenda bis zu zwei Gegnerzügen liegen
bleiben; der gespeicherte Ablaufzeitpunkt wird bei erneuter Discovery nicht
verlängert. Bei knappem Deckrest wird früher zurückgemischt, bei einem Run
auf das Remote erst nach dem ICE-Abschnitt. Exponierte Identitäten tragen
keinen unbekannten Bluff. Score reserviert seine Server weiterhin selbst;
die Ambush-Vorbereitung darf sie nicht belegen. Zwei parallele Köder sind
nur mit der konkreten Agenda zulässig, ansonsten höchstens einer.

Das ist eine begrenzte Vorbereitung, keine nachgewiesene gegnerische
Lernreaktion und keine automatische Agenda-Installationsstrategie. Priorität
und Fortsetzung bleiben beim vorhandenen Scheduler und Planportfolio.

Bei bereits leerem R&D trägt eine aktuell legale kostenlose Install-/Rez-
Rückmischung einen zustandsgebundenen `irreversible_threat`-Nachweis (P2).
Der vorhandene Ambush-Parent und sein Setup-Schritt behandeln die drohende
Pflichtzieh-Niederlage damit vor gewöhnlicher Score-Finanzierung. Der Nachweis
bindet aktuelle StateVersion, Quellinstanz und LegalAction und entfällt nach
dem Auffüllen. Das ist kein allgemeiner Kartenbonus oder garantierter Sieg:
Zusätzliche spätere Zieheffekte und neue Runnerzugriffe bleiben gesonderte
Risiken. Der Setup-Bedarf hat hier die Frist `current_turn`.

Die Remote-Auswahl konsumiert einen typisierten, von `corp.defend_servers`
bewerteten Bluff-Defense-Bedarf statt der bloßen ICE-Anzahl. Eine einzelne
optionale ICE-Schicht besitzt einen aktuellen Kosten-/Effektnachweis,
unterscheidet bezahlbaren Zugriff von sichtbarem Stop und berücksichtigt eine
separat gequotete bezahlte Encounter-Fähigkeit. Ein vorhandener Score-Reserve-
Bedarf bleibt erhalten. Eine noch fehlende Finanzierung ist auf höchstens
drei Credits begrenzt; Economy bindet diesen Bedarf an den Ambush-Parent und
seine aktuelle Phase. Die Installation beginnt nicht vor Erfüllung dieses
Budgets. Im Run revalidiert allein Defense ICE-Rez und Encounter-Ausgaben;
ein Stop zählt nicht als tatsächlich gezahlte Breakkosten.

Runs auf andere Server lösen einen noch verdeckt zu haltenden Köder nicht
auf. Ein bereits angefangener Agenda-Fortschritt darf den verbleibenden
Drei-Advance-Horizont tragen. Am Ende des ICE-Pfads bleibt das kostenlose
Zurückmischen eine eigene aktuelle Ambush-Aktion. `decline_rez` schließt ein
Engine-Fenster und ist eine `engine_continuation`-Grenze der Zugprojektion:
Der Planer darf danach keine weitere Aktion desselben alten Rez-Fensters
einplanen. Die tatsächliche Folgesituation wird neu beobachtet.

Eine bezahlbare Ambush-Installation unterdrückt einen Score-Finanzierungsbedarf
nur bei konkurrierender Bindung derselben Agenda-Instanz. Ein unabhängiger
Köder darf den Funding-Provider einer anderen Agenda nicht vor dem
Prioritätsvergleich aus der Discovery entfernen. Nach erfülltem exaktem
Finanzierungsziel darf die unabhängige Vorbereitung gegenüber bloßer
Restklick-Wirtschaft gewinnen.

Bezahlte Zugriffseffekte gehören ebenfalls diesem Owner. Die Engine kann für
eine ausschließlich auf installierte Runner-Icebreaker wirkende Counterfolge
bescheinigen, dass aktuell kein Ziel existiert. Diese negative Bescheinigung
steht nur in der Corp-Choice. Dieselbe Choice bindet ihre bereits im privaten
Prompt benannte Quelle über die vorhandenen Felder `sourceCardInstanceId`
und `sourceCardDefinitionId`. Der Plan konsumiert diese Bindung für jede
Zugriffszone. Die allgemeine R&D-Run-Ansicht bleibt unverändert verdeckt.
`false` behauptet weder Nutzen noch Optimalität.
Ambush lehnt eine so belegte wirkungslose Zahlung ab und bindet die Auswahl
an Quelle, Choice, StateVersion, Kosten, Bescheinigung und LegalAction.
Zusätzlich prüft `access-target-expiry.ts` einen begrenzten Zielhorizont:
Bei der letzten Zugriffskarte eines erfolgreichen Runs kann eine ausschließlich
auf installierte Icebreaker wirkende Stärkesenkung keinen späteren Encounter
erreichen, wenn alle öffentlich bekannten Ziele bereits für den Runend-Trash
gebunden sind. CardSpec-Wirkung, Zugriffszonen, tatsächliche Zahlungskosten,
Run-ID und vollständige Zielinstanzmenge gehören zur typisierten Bindung.
Der Resolver revalidiert diese Fakten; Änderungen scheitern fail-closed.
Die nativen G3/D108- und G4/D180-Präfixe aus Paarung530 belegen identisches
Runner-/Breaker-Cleanup mit drei erhaltenen Corpcredits. G1/D296 mit weiterem
Access, G26/D95 mit überlebendem Breaker und G31/D405 mit persistentem
Runnercounter erhalten die Zahlung. Die Bewertung des längerfristigen
Nutzens von Countern und gemischten Effekten bleibt eine offene Aufgabe.

Bei einem einzelnen bezahlten festen Schadenspaket quotiert die Engine die
tatsächlich angebotenen Optionen. Für die Zahlung verwendet sie den echten
Übergang bis zum gebundenen Schadensereignis. Vor Zufallsabwürfen bewertet sie
die sichtbaren Präventionsantworten mit dem gemeinsamen Damage-Packet-Owner.
Die private Quote bindet Quelle, Run, Choice, Action und StateVersion und
enthält ausschließlich Mengen. Unaufgelöste Antworten bleiben ausdrücklich
unbekannt. Nummerierte Angebote enthalten diese Quote nicht.

Ambush vergleicht den dauerhaften Creditverbrauch mit dem geringsten
belegten Nutzen unter den gequoteten Antworten. Ein sichtbar tödlicher Ausgang
rechtfertigt Zahlung im jeweiligen Zweig. Sonst zählen je zwei für eine
verlorene Handkarte oder installierte Karte sowie die verbrauchten
Runner-Credits. Gleichstand und unbekannter Nutzen führen zum Verzicht.
Die native Regression für Versiegelte Lieferung belegt Zahlung ohne
Prävention und Verzicht mit bezahlbarem Angebot trotz eines verbleibenden
Schadenspunkts nach Force Shield. Der Payload-Resolver prüft die gebundene
Quote erneut und überträgt die ausgewählte Option.
Der Window-Resolver besitzt keine eigene Zahlungsstrategie und darf nur die
exakte Auswahl des aktuellen Ambush-Executors vervollständigen. Fehlende oder
veraltete Bindungen scheitern fail-closed. Die menschliche Zahlung bleibt
regellegal; Engine-Ausführung und Zielprüfung bleiben unverändert maßgeblich.

### Vertikale Implementierung von Ambush und Bluff

Für die Rücknahme einer installierten Karte ins HQ führt die konkrete
Semantik `corp_board.return_installed_card_to_hq`. Das Fallenmodul kann
ein bestimmtes Ziel für seinen Plan anfordern. Andere Ziele derselben
Fähigkeit verwirft es dann ausdrücklich. Ohne solchen Auftrag verwirft
das Handmodul die ungebundene Rücknahme. Das gilt auch bei
*Cowboy-Sysop*, dessen Fähigkeit technisch als `gain_credit` angeboten
wird. Sie ist kein Einkommen. Die [Abdeckungsprüfung](../../../packages/ai/src/plans/corp-turn-planning-coverage.ts)
erkennt genau diese beiden Zuständigkeiten für die Rücknahme an.
[Die Tests](../../../packages/ai/src/plans/corp-turn-planning-coverage.test.ts)
prüfen den zulässigen Plan, beide Ablehnungen und die falsche Zuordnung
zur Wirtschaft.

Öffentliche Programm- und Hardware-Trash-Choices eines installierten
Zugriffseffekts gehören ebenfalls dem Ambush-Owner. Er prüft Quellkarte,
tatsächlich angegriffenen Server, aktive CardSpec-Wirkung, den konkreten
Zieltyp, sichtbare Zielkarten und die vollständige LegalAction-Choice.
Er priorisiert sichtbare Icebreaker, Counter und Installations-/Speicherwert
und bindet Zieltyp sowie vorgeschriebene Anzahl geordnet an den aktuellen
Executor. Die Choice-Auflösung übernimmt ausschließlich diese Auswahl;
falsche Quelle, fremder Zieltyp, fehlende Ziele oder veraltete Bindung
scheitern fail-closed. Hardware-Trash-Operations bleiben beim bisherigen Owner.

Der Owner liegt unter `packages/ai/src/corp/ambush/`:

- `ambush-plan-module.ts` bindet Parent, Vorbereitung, Priorität, Bedarf und aktuelle Route.
- `ambush-install-facts.ts` gruppiert Kandidaten nach Quelle und liefert Ortsbindung, Finanzierungsschlüssel und sichtbare Zugriffswege.
- `ambush-access-facts.ts` liefert Aktivierungspreise und Wirkungen für Planung und Defense. `runtime/corp-access-effects.ts` ordnet die CardSpec-Effekte den Zonen und Aktivierungszuständen zu.
- [`ambush-outlook.ts`](../../../packages/ai/src/corp/ambush/ambush-outlook.ts) liefert die Auskunft für direkte Einbauten und vergleicht den Bestand vor und nach den Schritten der Zugvorschau.
- `corp-ambush-plan-signals.ts`: Intent- und Quellenbindung, Köder, Fortsetzung und Disposition;
- `corp-access-zone-preparation.ts`: begrenzte Install-/Halte-/Rückmischfolge und Zugriffszonenwert;
- `corp-access-payment-choice.ts` prüft und bindet den indexierten Engine-Zugriffseffekt samt Zone, Quelle, Kosten und Version. Diese Bindung wird bei der Payload-Auflösung erneut geprüft.
- `corp-access-installed-trash-choice.ts`: Bewertung und typisierte Bindung öffentlicher Programm-/Hardware-Trash-Ziele beim Zugriff;
- `ambush-choice-binding.ts`: exakte Vervollständigung der gewählten Payment-/Bounce-/Trash-Choice.

Defense liefert weiterhin den typisierten Bluff-Schutzbedarf; Economy erfüllt
seine Finanzierung. Die Runtime komponiert diese Fakten und delegiert Choices
an den ausgewählten Ambush-Executor. Gemeinsame Choice-Typen und strukturierte
Bindungsfehler liegen in `runtime/plan-bound-choice-contract.ts`. Der Owner
importiert weder die Tactical-Registry noch den allgemeinen Choice-Dispatcher.

## 10. `corp.hand_and_agenda_management`

### Handauskunft für freie Entscheidungen

Das Modul [Hand und Agenden](../../../packages/ai/src/corp/hand-management/hand-outcomes.ts)
beurteilt eine konkrete Aktion unabhängig davon, ob Oldboy sie für die
Suche empfiehlt. Vor der Aktion zählen die bekannten
Karten, freie Plätze, Agendapunkte, der aus der eigenen Liste und Sicht
abgeglichene Restbestand, die Zugriffsannahme für HQ sowie die Ansprüche
an die verwendete Karte. Der [Zugplaner](turn-campaign-planner.md#74-handinventar-und-cleanup-projektion)
bindet die Antwort an dieselbe Variante wie die übrigen Pläne.

Bei einem [Nachzug](../../../packages/ai/src/runtime/corp-draw-action-facts.ts)
gelten Klickkosten, Zahlung, garantierter Zufluss, Nettoänderung in HQ und
F&E, verbleibende Pflichtziehung und Abwurfbedarf. Bei unbekannter Wirkung
bleibt die Schätzung offen. Treffer setzen einen bekannten Restbestand
und einen Nachzug ohne Ersatz oder Rückführung voraus. Die [Wertung](../../../packages/ai/src/corp/score/score-start-draw-need.ts)
prüft für ein geschütztes leeres Fort den Einbau noch in diesem Zug und
die bis zum nächsten eigenen Zug finanzierbaren Fortschritte. Abwehr,
Aktivierung und fällige Zahlungen mindern das Budget. Die Anzahl passender
Kopien und die Teilmenge möglicher Siege hängen weder vom obersten
Kartenplatz noch von der Empfehlung ab. Die gesonderte Erlaubnis, für
einen möglichen Sieg die freiwillige Suchreserve zu nutzen, lässt die
volle Pflichtziehung unberührt. Jeder Treffer braucht eine neue Prüfung
nach dem tatsächlichen Ziehen.

Für [Platz und Halten](../../../packages/ai/src/corp/hand-management/hand-reserve.ts)
zählt jede bekannte frei verfügbare Karte ohne Agenda höchstens einmal.
Konkret benötigte Karten für Wertung und dringende Abwehr sowie eine
verbrauchte Operation entfallen. Genügt eine von mehreren austauschbaren
Operationen für die einzige finanzierte Siegroute, bleibt eine Kopie
reserviert. Eine bereits gebundene passende Karte deckt denselben Bedarf.
Den Abwurf bestimmt erst die aktuelle Auswahl einschließlich der
Archivgefahr. Ein vorbereitender Einbau für die Wertung behält seinen
Auftrag, auch wenn er zugleich eine übervolle Hand entlastet. Nur für
diesen Zweck freigegebene Umwandlungen kommen für den begrenzten Abbau
des Überhangs in Betracht.

### Gebundene Handentscheidungen

Sinkt die Fortkapazität, bindet Handmanagement die aktuelle Pflichtauswahl
an das betroffene Fort und den auslösenden öffentlichen Vorgang. Beim Trash
durch den Runner müssen alle Kandidaten in der gegebenen Reihenfolge vorliegen.
Nach einem bezahlten lokalen Opfer dürfen die Engine-Optionen auf die Karten
beschränkt sein, deren Entfernung die bezahlte Wirkung noch zulässt. Die KI
prüft Quelle, Opfer, Fort und StateVersion. Sie wählt ausschließlich unter
diesen Optionen. Die anschließende Platzierung des Fortschrittsmarkers bleibt
bei `corp.score_agenda`. Beide Pfade prüft `fort-capacity-cleanup.native.test.ts`.

Generische HQ-Überlaufkonversion darf keine funktionale Platzierungsentscheidung
von Defense oder Economy ersetzen. Installationskandidaten mit typisiertem
`rootToHqRescue` oder `conditional_start_of_turn_economy` erhalten ausschließlich
über den zuständigen Fachowner einen Aufbauzweck. Eine dort abgelehnte
Installation wird nicht wegen des frei werdenden HQ-Platzes erneut zugelassen.
Der bisherige Ausschluss fachlich gebundener Aktions-IDs bleibt zusätzlich
wirksam; unabhängig nützliche zulässige Handkonversionen behalten ihren Weg.

`conditional-placement.native.test.ts` erhält den nativen Modellcup-Präfix
für Hinterausgang ohne Rettungsempfänger. Der Rechenzeit-Fall nutzt eine
ausdrücklich kontrollierte aktuelle Position: sechs HQ-Karten, ein ungeschützter
Remote und ein vollständig bezahlbares Installations-/Rezangebot ohne
zugelassenen Einkommensaufbau. Sein archivierter Präfix scheitert bereits an
einem historischen Crowbar-Installationspreis und bleibt als Quelle unverändert.
Beide Positionen prüfen einen kalten Neuplan und verhindern, dass die abgelehnte
Platzierung als Handbereinigung erneut zugelassen wird. Die tatsächlich gewählte
Konkurrenzaktion läuft durch die Engine, Zustandsvalidierung und Replay/StateHash.
Die regulär entdeckte
`root-to-hq-preparation.native.test.ts` sichert auch den sinnvollen Aufbau,
Rez/Reparatur und Rettung; `conditional-start-income.native.test.ts` erhält den
bezahlten Einkommensaufbau bis zur tatsächlichen Zugbeginn-Gutschrift.

Die gebündelte HQ-Upgradeinstallation mit anschließendem Ziehen gehört für
ihren begrenzten Handentwicklungsauftrag ebenfalls diesem Owner.
`hq-upgrade-install.ts` erkennt die kanonische Fähigkeit und bindet die
aktuelle Engine-Aktion. Aktivierung und private Installationsfenster teilen
dieselbe quellengebundene Planidentität. Vor der Routenwahl bindet der Owner
Choice, StateVersion, Optionsfingerprint und konkrete Auswahl; der
Payloadresolver übernimmt ausschließlich diese Bindung. Der KI-DTO erhält
diese eigenen Karten-, Fort-, Kosten- und Regionsersetzungsfakten ausdrücklich.

Die Auswahl verwendet die gemeinsame Defense-Bewertung aktueller
Installationsoptionen und ihrer bedingten Fortfunktion. Regionsverdrängung,
Preis und technische Gleichstände folgen erst danach. Ohne Zusatznutzen darf
die optionale weitere Installation abgelehnt werden. Der folgende Draw endet
an neuer privater Information. Die nativen Szenarien unter
`tests/maintenance-window/assembly-yard-seven/` prüfen Aktivierung, beide
Auswahlfenster, Ziehersatz, Executor-/Optionsbindung und Replay.

Die verpflichtende Wertungswahl `score_draw_or_install_hq_non_agenda`
gehört dem vorhandenen Hand-Owner (`score-draw-or-install.ts`). Er bindet
Quellagenda, aktuelle Engineoptionen, Kosten, StateVersion und genau die
Resolve-Action vor der Routenwahl. Freie Handkapazität und eine verbleibende
Pflichtziehreserve sprechen für Nachschub; sonst bewertet der bestehende
Defense-Service angebotene ICE-Platzierungen. Ohne entsprechenden ICE-Bedarf
kann der Hand-Owner eine bezahlbare Root-Installation ohne Verdrängung nutzen.
Bei drohendem Deckout dient die Installation unmittelbar dem Erhalt von R&D;
sie behauptet weder zukünftigen Schutz noch eine gesicherte Rezfinanzierung.
Fehlen Installationsangebote, bleibt der tatsächlich verpflichtende Draw.
Der Payloadresolver übernimmt ausschließlich die ausgewählte Bindung.
Die Ziehoption trägt `corpDrawChoiceQuote`, gebunden an laufende Choice,
Option, Quellagenda, Definition und StateVersion. Der eindeutige
`scoredAgenda`-Hook liefert die gedruckte Menge. `corpDrawCountFacts` teilt
mit installierten Drawfunktionen dieselbe Engine-Ableitung: Bruttobedarf vor
Rückführung, Nettoverbrauch, nächste normale Pflichtziehung samt deren
Ziehersatz und daraus die volle R&D-Reserve. Nominelle Ziehzahl plus eine
pauschal zurückgehaltene Karte ersetzen diese Fakten nicht. Handkapazität
verwendet den tatsächlichen Nettozuwachs. Der Owner gleicht die Pflichtbasis
mit dem aktuellen Engine-Frame ab; Validator und DTO erhalten dieselben
Felder. Nummerierte Angebote und die gegnerische Sicht enthalten die private
Gegenrechnung nicht.

`packages/ai/src/corp/hand-management/score-draw-choice-horizon.native.test.ts`
beginnt vor der tatsächlich gewählten Wertung und prüft die gewählte Belohnung
bis zur nächsten nativen Pflichtziehung. Zusätzliche Pflichtziehungen,
Ziehersatz, sichere und unsichere Schwellen sowie defekte Quellen-/Options-/
Versionsbindungen sind getrennte Gegenfälle. Die vorhandenen Kartenfälle
unter `tests/maintenance-window/made-to-measure-blueprint/` sichern weitere
Root-/ICE- und Executorvarianten. Die Ownerkarte und gemeinsame Zugplanung
bleiben unverändert.

Auch `optional_draw_on_score` verwendet diese gemeinsamen Count-Fakten,
einschließlich der echten Nulloption. Der bestehende Score-Owner bindet die
Menge vor dem Score über `corpScoreDrawQuote`: Die Engine projiziert die
aktuelle Wertungsaktion durch ihren normalen Übergang und Checkpoint bis vor
die Ziehwahl. Alle angebotenen Mengen erhalten Bruttobedarf, Rückführung,
Nettoverbrauch und vollständige folgende Pflichtziehung aus
`corpDrawCountFacts`; Handlimit und Vorräte stammen aus diesem Nachherzustand.
Beim genauen Runner-Fenster für die soeben gewertete Agenda darf die Engine
ausschließlich den regulären Pass als Bedingung für die Ziehquote projizieren.
Die Quote behauptet weder, dass der Runner passt, noch ob er überhaupt
eine bezahlte Bonusverhinderung besitzt. Der Score-Executor bindet dafür
die spätere Choice-Version einschließlich der einen Runner-Aktion; nur
die tatsächlich wieder geöffnete Ziehwahl derselben Agenda darf den
vorgeplanten Wert materialisieren. Wird der Bonus verhindert, entsteht
keine Ziehwahl. Andere Reaktionen oder Informationsgrenzen bleiben
ausdrücklich unbekannt.
Der Score-Owner wählt die größte in diese Grenzen passende positive Menge,
andernfalls den expliziten Verzicht. Null behauptet keine sichere spätere
Pflichtziehung bei einem bereits zu kleinen Deck und löst keinen Ziehersatz
aus. Die echte Choice trägt `corpDrawChoiceQuote` je Option und revalidiert
Menge, Quelle, ursprünglichen Score-Executor und dieselben gebundenen Fakten.
Der Payloadresolver trifft keine neue Mengenentscheidung. Beide Quotes
bleiben aus nummerierten Angeboten und der gegnerischen Sicht ausgeschlossen.
`packages/ai/src/corp/score/optional-score-draw-horizon.native.test.ts` beginnt
vor dem frei gewählten Score und prüft Null, positive Mengen, Handkapazität,
Ziehersatz, zusätzliche Pflichtziehung, DTO, beschädigte Bindungen und den
nativen Seitenwechsel bis zur nächsten Pflichtziehung samt Replay.

Die normale Mengenpräsentation verwendet strukturierte Zahlwerte und den
gemeinsamen Kartenzähler auch im nummerierten Angebot. Die Veröffentlichung
nutzt denselben `resolvedDrawCardsEffect`-Record wie gewöhnliche Zieheffekte.
`drawCorpCardsForAction` beobachtet tatsächliche Bewegung; bei offenem
Ziehersatz erhält die laufende Transaktion ihren Ergebnisursprung. Ihre
beobachtete Menge und Transaktions-ID werden nach der Auswahl durch
`CorpDrawCompletionReceipt` bestätigt, bevor genau ein Ergebnis erscheint.
Während der offenen Auswahl veröffentlicht der gemeinsame Eventproducer
Quelle und beobachteten Fortschritt ohne Kartenidentitäten. Formatierung
und Sichtbarkeit teilen denselben strukturierten Leser. Null, direkte und
verzögerte Ergebnisse werden in
`apps/web/app/optional-score-draw-presentation.test.tsx` in DE/EN/FR aus
beiden Sichten und im einfachen sowie vollständigen Modus geprüft.

Die Archivinstallation von Aus den Resten 646 nutzt weiterhin die gemeinsame
Root-Installation, Zahlung und Eindeutigkeitsauflösung. Auch eine zweite
unrezzte einzigartige Kopie darf bezahlt installiert werden. Der neue
regelmäßig entdeckte Engine-Vertrag
`packages/engine/src/index-tests/mechanics/archives-root-install-boundaries.test.ts`
prüft beide behaltenen Kopien: Quelle und Wiederaufbaumarker werden bezahlt;
nur die überlebende neue Installation erhält anschließend ihre normale
Rezfortsetzung. Die native Defense-Regression liegt unter
`packages/ai/src/corp/defense/archives-root-recovery.native.test.ts`.

Der gemeinsame kanonische Tagquellenadapter berücksichtigt neben
`add_tags` auch deklarative `corpUtility.kind: encounter_tag`-Quellen.
Damit erhält eine bedingte Tagquelle denselben bestehenden Enabler-Haltewert
wie andere mechanisch bestätigte Quellen. Die Erkennung behauptet keine
aktuell erfüllte Spielbedingung; Legalität und konkrete Punish-Routen bleiben
bei Engine beziehungsweise Punish-Owner.

Der bestehende Advancement-Haltebonus unterscheidet kanonisch das Erzeugen
neuer Counter von deren Verschieben. Reine Verschiebung erhält diesen Bonus
nur mit einem bekannten eigenen installierten Spender mit positiven
Fortschrittscountern und einer davon verschiedenen eigenen Agenda im HQ oder
im Spiel. Leere Assets, Archives und eine alleinige Agenda als ihr eigener
Spender begründen ihn nicht. Dies bewertet das Halten einer Karte; konkrete
Installations-, Fortschritts- und Scorefolgen bleiben beim Score-Owner.

Die Retentionsfinanzierung zieht fest garantierte Counter einer reinen, unbedingten On-Play-Operation von den noch regulär zu bezahlenden Advances ab. Die Menge stammt aus der kanonischen CardSpec; eine Verteilung auf unterschiedliche Ziele liefert derselben Agenda höchstens einen Counter. Generierte Aktionen und bloße Counterverschiebung erzeugen dadurch keine freien Counter. Paarung 590, Diagnose-Runde 6, G26 D256 belegt Layoffs plus einen regulären Advance bei genau sechs Credits; fünf Credits reichen weiterhin nicht.

Die native Retentionsregression bindet diese Finanzierungsgrenze an eine
sichtbare HQ-Bedrohung: Codecracker und HQ Interface werden nativ installiert,
sodass Quandary zwei HQ-Zugriffe zulässt. Data Wall am Scorefort und Fire Wall
an R&D bleiben durch aktuelle Defense-Prognosen geschützt. Der Abwurf einer
doppelten Agenda erzeugt in dieser Position keinen höheren ersten
Zugriffswert als das Behalten aller Agenden. Der Test erhält die tatsächliche
Archives-/HQ-Prognose einschließlich des möglichen Folgeangriffs, die
5-/6-Credit-Grenze, Wiederherstellung und die native Scorefolge samt Replay.
Ein Gegenfall mit blockiertem HQ und offenem Archives behält den höheren
Schutzwert der Agenden: Auch sechs Credits erzwingen dort nicht das Halten
von Layoffs. Der begrenzte Retentionsbonus überstimmt die gemeinsame
Expositionsbewertung nicht.

Der bestehende Haltewert für kanonische Scorebeschleuniger erhält einen begrenzten Zusatzwert, wenn eine bekannte eigene Agenda den Matchpoint erreicht und liquide Credits sowohl die Operation als auch ihre verbleibenden regulären Advances decken. Das schützt die finanzierte Kombination gegenüber einer redundanten, nur nichtterminal in Archives exponierten Agenda. Es ist eine Retentionabwägung, kein Nachweis zukünftiger Klicks, einer garantierten Scorefolge oder eines sicheren Gegnerzuges. Sofort terminale Archives-Exposition bleibt im gebundenen Discard-Batch strikt vorrangig. Defense kann den direkten Zugriff auch hinter einer einzelnen festen, aktuell finanzierbaren ICE-Schicht ohne Run-Verbot bestätigen. Dafür müssen aktuelle Engine-Quotes und der sichtbare bezahlbare Runner-Pfad übereinstimmen. Die Handentscheidung verwendet diesen Nachweis für terminale Punktesummen. Der Choice-Resolver übernimmt ausschließlich die aktuelle Handplanbindung.

Der Hand-Owner nutzt den gewählten Draw-/HQ-Unterlegemodus für dünnes HQ
nur mit vollständiger aktueller Engine-Zonenquote, passender Handkapazität
und verbleibender Pflichtziehreserve. Nach dem normalen Draw bewertet er
die tatsächlich angebotene gesamte Hand. Die verpflichtende Einzelauswahl
nimmt den kleinsten aktuellen Haltewert; Quelle in Archives, Optionsmenge,
Action, Choice und StateVersion müssen exakt stimmen. Der Resolver übernimmt
nur diese Bindung des gewählten Executors. Das ist kein optimaler
mehrzügiger Deckplan und keine zweite Entscheidung im Payload-Resolver.

Eine freie R&D-Spitzensortierung bleibt auch bei `minSelections` gleich
Optionenzahl eine echte Reihenfolgeentscheidung. Die Engine kennzeichnet
`selectionOrdering: ordered` und bindet die eigene Quelle. Der Hand-Owner
bindet die vollständige sichtbare Permutation und die aktuelle vollständige
R&D-Zugriffsquote. Ohne bereits gebundenen eigenen Draw stellt er Nichtagenden
vor Agenden, dann kleinere vor größere Punktwerte; bei gleicher Exposition
ordnet der vorhandene Handhaltewert. Das verbessert den nächsten Zugriffspräfix
und behauptet keinen optimalen mehrzügigen Deckplan. Der Resolver übernimmt
nur die vorher gebundene Permutation; ein generischer Mengenresolver darf
mehrere geordnete Optionen nicht als erzwungen übernehmen (SP-513).

Der Owner liegt unter `packages/ai/src/corp/hand-management/`.
`hand-development-signals.ts` komponiert Kartenentwicklung und den endlichen
Overflow-Parent; `hand-overflow.ts` revalidiert dessen konkrete Konversionen.
Eine gewöhnliche Operationskonversion verlangt die garantierte unmittelbare
Handreduktion um genau eine Karte aus dem aktuellen Angebot. Der Auswahlbeleg
erwartet dieselbe Reduktion.
Der endliche Konversionsrest zählt ausschließlich ausgewählte Schritte
dieses Owners. Handverkleinerung oder Klickverbrauch durch Score/Economy
begrenzen das aktuelle Angebot, verbrauchen aber keinen Overflow-Schritt.
Der letzte eigene Auswahlbeleg bleibt über Nebenaktionen erhalten, bis eine
neue eigene Auswahl ihn ersetzt. So bleibt auch ein zwischenzeitlich nur im
Hintergrund gehaltener Overflow-Plan konsistent.
`hand-draw-arbitration.ts` vergleicht Handentlastung und Draw, während
`hand-choice-bindings.ts` Discard, Draw-Filter, Shuffle und Archives-Recovery
an ihre exakte Engine-Choice bindet. Inventarfakten und Zielgebietsdisposition
liegen ebenfalls hier; `hand-management-plan-module.ts` führt die Planroute.

Ein bloßer Kartenverbrauch legitimiert keine ICE-Rez-Operation als
Handentlastung. Bereits von Defense gebundene Rez-Support-Actions bleiben
ausschließlich dort. Eine sonstige gebündelte Rez-Operation benötigt für den
endlichen Handkonversionspfad eine vollständige aktuelle Engine-Quote mit
positivem Nettobargeld nach Operationskosten. Quelle, Action, Ziel-ICE,
Counter, Fort, Rezstatus und StateVersion müssen exakt passen. Fehlende oder
beschädigte Quote scheitert strukturiert; explizit unvollständige Projektionen
belegen keinen aktuellen Payout. Künftigen Schutz oder längere Lebensdauer
bewertet Handmanagement nicht ersatzweise. Die nativen Gegenfälle in
`meta584-rez-purpose.native.test.ts` erhalten aktuelle Einnahmen und dringliche
Defense-Konversionen. Die übrige zeitliche Rez-/Lebensdauerabwägung aus SP-309
bleibt davon getrennt.

Score liefert seine Serverreservierung und Setup-Bindung über
`runtime/corp-scoreline/score-hand-support.ts`. Die Runtime reicht außerdem
einen eng typisierten Defense-Prüfdienst ein, damit Handentwicklung keine
bereits von Defense bewertete Upgrade-Platzierung übernimmt. Hand besitzt
dadurch weder eine zweite ICE-/Serverbewertung noch den Scorehorizont.

**Klasse:** `bounded_sequence` oder `development_project`
**Rolle:** Vordergrund/Support
**Status:** registrierter produktiver Owner; Fähigkeitsgrenzen siehe Einstieg.

Verantwortung:

- Agenda-Flood und HQ-Exposition;
- sinnvollen Draw, Refresh, Recovery und Discard;
- Agenda in eine Scoreline überführen;
- überzählige Karten im Cleanup zweckgebunden priorisieren;
- Deckout-Risiko und notwendige R&D-Erholung.

Eine eigene Matchpoint-Agenda erhält keinen unbedingten Halteschutz über
einen bereits ausgeschöpften Klickhorizont. Bei einer optionalen Rückmischung
nach dem Score vergleicht Defense die native nächste Zugriffswahrscheinlichkeit
auf genau diese für den Runner terminale HQ-Agenda mit ihrer Exposition nach
dem Shuffle. Die Bewertung berücksichtigt Runner-Vorbereitungseinkommen,
finanzierbaren Schutz, vollständiges eigenes Inventar und aktuelle
Engine-Accessquotes; sie behauptet keine unbekannte R&D-Reihenfolge.
Nur bei belegter geringerer Zielexposition darf Handmanagement den
Matchpoint-Haltebonus entfernen. Aktuelle Planbindungen bleiben geschützt;
fehlende oder veraltete Quotes begründen keine solche Freigabe. Der Score-Owner
erhält den exakten terminalen Expositionsvergleich als typisierten
Handdispositionsbeleg. Bei ausgeschöpftem Klickhorizont lässt er die belegte
risikoärmere Rückmischung auch dann zu, wenn die allgemeine Bewertung nach
ICE-Anzahl und Scoreeffizienz positiv bleibt; aktuelle Planbindungen
behalten ihren Schutz. Ein solcher lokaler Risikovergleich beweist keinen
späteren Gesamtsieg. Der Score-Owner
bindet die daraus gewählte Kartenmenge vor dem Score an seine Continuation.
Der Choice-Resolver übernimmt weiterhin ausschließlich diese exakte Bindung.
Ist R&D bei einem nullklickigen Score bereits leer und ist der eigene Sieg
noch nicht erreicht, erhält die gebundene optionale HQ-Agenda-Rückmischung
mindestens eine Karte. Der Score-Owner verwendet die bestehende
Zielabwägung für die am wenigsten nachteilige Karte, wenn sonst keine
Rückmischung produktiv wäre. Damit vermeidet er den sicheren nächsten
Pflichtzieh-Verlust; eine sichere Verteidigung oder ein späterer Sieg ist
damit nicht behauptet. Bei vorhandener R&D-Karte bleibt die gewöhnliche
Score-/Hand-/Defense-Abwägung bestehen. Die Auswahl wird vor dem Score
gebunden, die Choice trifft keine neue Entscheidung.

`hand-draw-horizon.ts` bindet eine unmittelbar verfügbare, garantierte
Engine-Zonenänderung als `preserve_draw_horizon`. Der Übergang erhält P2,
wenn er eine aktuelle Pflichtziehlücke mit dem vollständigen Bruttobedarf
des Nachherzustands schließt. Ein zusätzlicher Puffer auf drei Karten hat
P3 und erhält ebenfalls den folgenden Pflichtbedarf. Quelle, Action und
StateVersion bleiben gebunden. Die Handkapazität richtet sich nach der
tatsächlichen Nettoänderung. Ein Refresh kann trotz Ziehen die Hand
verkleinern. Auch die
allgemeine Draw-Zulassung erhält beide Nettoänderungen mit ihrem Vorzeichen.
Ein vollständig und aktuell quotierter Refresh kann beim Ziehen HQ verkleinern
und R&D auffüllen. Zentralverteidigung kann den aktuellen Draw zur Antwortsuche
nutzen, wenn seine Klickkosten und die übrigen Bedarfs- und Kapazitätsgrenzen
passen. Zurückgemischte HQ-Karten zählen danach nicht als bekannte Abwurfreserve.

**Wer über die Agendasuche entscheidet**

Bei einem freien Corp-Klick arbeiten drei Module zusammen. Im
[Panzer-Fall](../../../packages/ai/src/simulation/panzer-search.native.test.ts)
mit `searchPrefix` bei Version 300 sucht die Handplanung, die Verteidigung
aktiviert nach dem Treffer ICE per Vertrag und die Wertung baut die Agenda
in r1 ein. Der [native Vollzug](../../../packages/ai/src/simulation/panzer-position.test-support.ts)
prüft die Planbindung und vergleicht den Folgehash mit dem Replay.
Mit sechs Credits bleibt Ziehen legal, die Corp nimmt einen
Credit. Bei vertauschten obersten Karten beginnt dieselbe Suche und endet
nach dem Fehlschlag ohne Vertrag. Vor dem Ziehen ist der Treffer unbekannt.

| Stufe | Zuständigkeit und Aussage |
| --- | --- |
| Bedarf | [Wertung](../../../packages/ai/src/corp/score/score-start-draw-need.ts) prüft bekannte Agenden in HQ und den Wurzeln der Nebenforts. Eine installierte Agenda oder ein rechtzeitig wertbarer Einbau sperrt die reguläre Suche. Für zu langsame HQ-Agenden gelten die unten beschriebenen Fristen. |
| Schutz und Finanzierung | [Verteidigung](../../../packages/ai/src/corp/defense/corp-server-protection-reserve.ts) prüft die finanzierbare Reserve und den Stopp im leeren Fort. Eine [vorbereitete Vertragsroute](../../../packages/ai/src/corp/defense/financed-score-ice.ts) prüft Zentralenschutz, Raten und Folgeaktionen. Ein offenes HQ verlangt zusätzliche Nachweise. Bei zwei aktiven Stopps kann im ersten Wertungswettlauf die Reserve für die zweite Rate entfallen. |
| Angebot | [Handplanung](../../../packages/ai/src/corp/hand-management/agenda-search.ts) prüft Suchanlass, Ziehhistorie, Kosten und verfügbare Aktionen. Für den Einbau muss nach den tatsächlichen Ziehkosten noch ein Klick bleiben. Die [Aktionsfakten](../../../packages/ai/src/runtime/corp-draw-action-facts.ts) binden den Grundzug oder eine unbedingt wirkende Ziehoperation mit höchstens zusätzlichem, sicherem Geldeingang. Quelle, Kartenmenge und Projektion müssen zusammenpassen. Die Operation ist vor dem Geldeingang zu bezahlen. |
| Wechselwirkung | Schon vor der [Ziehzulassung](../../../packages/ai/src/corp/hand-management/hand-draw-arbitration.ts) kann ein finanziertes Suchangebot in der [Verteidigung](../../../packages/ai/src/corp/defense/defense-discovery.ts) längerfristige Finanzierung einer Zentrale verdrängen (`funded_search_first`). Das belegt weder die spätere Zulassung noch die Wahl. Eine unmittelbare Sieggefahr ist von dieser Sperre ausgenommen. |
| Auswahl | Erst die zugelassenen Pläne konkurrieren im Zugplaner. Maestro kann nur die dort verbliebenen Alternativen abwägen. Nach dem Ziehen entscheidet der Planer mit dem neuen Wissen erneut. |

Die [Gegenprobe beider Bots](../../../packages/ai/src/simulation/corp-hand-search.native.test.ts)
verfolgt Grundziehen, *Annual Reviews*, *Day Shift*, *Wir brauchen Verstärkung*
und eine Geldoperation bis zum jeweiligen Suchkopf und zur gebundenen Alternative.
Bei bedingten Zieheffekten zählt die von der Engine für diese Aktion und
Stellung bestätigte Menge. Mit *Wir brauchen Verstärkung* zieht die Corp
zwei Karten. Ist mindestens eine ihrer installierten Karten überlastet,
zieht sie insgesamt vier. Die
[Probe am finanzierten Fort](../../../packages/ai/src/evaluation/decision-checkpoints/fortdruck-search.native.test.ts)
prüft auch die Reserve. Liegen in dieser Stellung nur noch vier Karten
in F&E, wählt die Corp die einfache Ziehaktion. So bleiben drei Karten in F&E.

Die [Strategieauswahl](../../../packages/ai/src/plans/corp-strategy-choice.ts)
unterscheidet Ziehmenge, Änderung der Handgröße, Verbrauch in F&E, sicheren
Nettoertrag und die Frist bis zur möglichen Wertung. Eigenständiges Einkommen
und Agendasuche können bei gleichen Verpflichtungen innerhalb der Klassen
P4 bis P6 auch über Klassengrenzen konkurrieren. Gebundene Zuarbeit,
dringende Aufträge und festgelegte Schritte bleiben geschützt.
Für H endet die Vorschau bei der unbekannten Ziehung auch dann, wenn
die Operation zusätzlich Geld bringt. Die offenen Möglichkeiten bleiben
erkennbar. Aus einem unbekannten Treffer lässt sich kein sicherer Preis ableiten.

**Vorrang vor der Finanzierung einer Zentrale.** Im Regelfall prüft die
Handplanung zuerst, ob nach dem Ziehen noch zwei Pflichtziehungen gedeckt sind.
Für den Vorrang gegenüber mehrzügigem Ansparen gilt zusätzlich die
[gemeinsame Grenze für freiwilliges Ziehen](../../../packages/ai/src/runtime/corp-draw-admission.ts).
Die Handplanung verwendet dafür die aktuelle Ziehprojektion. Bleiben
nach dem Ziehen nur zwei Karten bei einer Pflichtkarte pro Zug, bleibt
das Suchangebot in der Diagnose sichtbar. Es verdrängt keine Finanzierung.
Die reguläre Zulassung weist es als `blocked_deckout_horizon` zurück.
Die gesonderte Prüfung von zwei Pflichtziehungen bleibt nötig, etwa
wenn bei zwei Pflichtkarten pro Zug nur drei Karten übrig blieben.

Eine Ausnahme gilt für die reguläre Suche am finanzierten freien Fort.
Kann eine im ungeordneten Restbestand mögliche Agenda nach dem Ziehen
noch eingebaut und bis zum nächsten Corp-Zug zum Sieg gewertet werden,
darf die Suche den zusätzlichen Sicherheitsabstand aufbrauchen. Die
nächste vollständige Pflichtziehung bleibt gedeckt. Dafür müssen Grund-
und Bruttoziehung bekannt sein. Zur Finanzierung zählen freie Credits
nach Reserven, sicheren Kosten, Nettoertrag und fälliger Zahlung.
`possibleMatchpointAfterMandatoryDraw` begleitet dieses Angebot durch
Zulassung und Aktionsprüfung. Es gewährt keinen Vorrang vor zentraler
Finanzierung. Ein Fehlschlag ist möglich. Der gesonderte akute Bedarf
vor der Pflichtziehung und die Grenzen anderer Suchzwecke bleiben gleich.

Die [Vertragsprobe](../../../packages/ai/src/simulation/corp-agenda-search-observation.native.test.ts)
unterscheidet auch eine finanzierte, zulässige Suche von der tatsächlichen
Wahl. Bei drei Klicks und vier fehlenden Credits weicht die langfristige
HQ-Finanzierung der Suche, wenn nach dem Ziehen noch drei Karten verbleiben.
Bei einer Lücke von drei Credits bleibt die Finanzierung im Vergleich
und gewinnt in dieser Stellung. Der Geldklick muss dem konkreten
HQ-Auftrag zugeordnet sein.

Die erste freie Wahl der Panzer-Eröffnung 24 liefert einen weiteren
Gegenfall. Der Vorrang der zugelassenen Suche verdrängt die Finanzierung
von drei ICE an jeweils zwei Zentralen. Dann baut die Handplanung eine
Karte ab. Ohne diesen Vorrang wird bei unverändert zugelassener Suche
ein Credit für F&E genommen. Für die Wirkung eines Suchangebots daher
auch die entfallenen Aufträge und den Empfänger der gewählten Aktion
betrachten. Die Zahl der ausgeführten Suchzüge allein reicht nicht.

**Gemeinsamer Bestand.** Bei der [Abstimmung der Wertungsprojekte](../../../packages/ai/src/corp/score/score-discovery.ts)
ermittelt die Wertung aus der sichtbaren Hand die Kopien für den Abgleich
vorbereiteter Einbauten. Dieselbe Liste liefert die Anzahl für die
Rückführung in F&E und die reguläre Suche. Einzelne Umwandlungswege
und die Handinventur vor der Ziehzulassung prüfen weiterhin ihre eigenen
Voraussetzungen. Die
[Schnittstelle zur Suche](../../../packages/ai/src/runtime/plan-first/corp.ts)
übergibt die Anzahl und die aktuellen Wertungsprojekte. Ein Suchangebot
trägt immer den tatsächlichen Bestand. Beim optionalen Ziehen vor der
Hauptphase gilt die zu diesem Zeitpunkt sichtbare Hand.

Die [Gegenprobe mit einer zu langsamen Agenda](../../../packages/ai/src/simulation/corp-agenda-search-counterfactual.native.test.ts)
prüft den regulären Bedarf und getrennt den Diagnoseweg ohne HQ-Veto.
Am finanzierten freien Fort prüft die Wertung die
[gebundenen Einbauangaben](../../../packages/ai/src/actions/corp-agenda-install-score-horizon.ts)
aller HQ-Agenden. Verfehlen alle die Frist bis zum nächsten Corp-Zug,
kann eine nach dem Ziehen rechtzeitig bezahlbare Agenda aus dem bekannten
Restbestand die Suche begründen. Ein ausführbarer Abschluss oder eine
gebundene Fortsetzung, ein rechtzeitiger HQ-Einbau oder unvollständige
Angaben verhindern diese Ausnahme. Bei sechs nötigen und höchstens
vier möglichen Fortschritten kann die Suche so neben dem Geldklick
stehen. Bei vier nötigen Fortschritten bleibt im Gegenfall der Einbau
gewählt. Den Zweck am Auftrag prüfen. Derselbe Ziehbefehl kann auch der
Verteidigung dienen. Die Reihenfolge von F&E bleibt unbekannt.

**Grenzen der Zusammenführung.** Der
[Gesamtbestand stehlbarer Punkte](../../../packages/ai/src/runtime/corp-known-agenda-inventory.ts)
unterscheidet HQ und Nebenforte nicht. Für die Bedarfsprüfung ist der Ort
entscheidend. Die gesonderte Prüfung eines offenen HQ beim Vertragsweg bleibt
auch bei einer Gegenrechnung zur allgemeinen HQ-Sperre bestehen.

Die [Handbewertung](../../../packages/ai/src/corp/hand-management/hand-disposition-score.ts)
zählt bei der Abgabe einer Agenda in Richtung F&E aktiviertes ICE doppelt.
Bei gleicher Anzahl und Aktivierung bleibt dieser Beitrag gleich, selbst
wenn nur ein Fort einen finanzierbaren Stopp gegen den sichtbaren Brecher
hat. Für eine mögliche Siegagenda beim Mischen ohne verbleibenden Klick
fragt die Hand bereits die Verteidigung nach der Gefahr eines gegnerischen
Sieges im nächsten Zug. Das ist eine eigene Prüfung. Ein Ersatz der
ICE-Zählung durch die Schutzwirkung braucht einen eigenen Vergleich.
Die Verteidigung entscheidet über das ICE.

Bei einer freien Nebenfestung mit finanzierbarem Run-Ende und ohne
eigene Agenda in HQ oder einer Nebenfestung kann die Corp einmal pro Zug
nach einer Agenda suchen. Die KI prüft das sichtbare Rig sowie bekannte
Breaker in der Ablage mit nutzbarer Rückholung und beiseitegelegte
Breaker. Eine verdeckte Installation im Rig schließt diese Gelegenheit
aus. Die Hand des Runners bleibt unbekannt.

Defense bewertet jedes freie Fort mit dem sichtbaren Aufbau und der
öffentlich möglichen Vorbereitung für den nächsten Runner-Zug. Ein
vorhandener Eisbrecher sperrt den einzelnen Ziehklick nur, wenn der
finanzierte Stopp entfällt oder unbekannt bleibt. Bei sichtbarer
Breaker-Vorbereitung oder genau einer Karte Überhang ist nur ein
einzelner normaler Ziehklick zulässig. Größerer bestehender Überhang
schließt die Suche aus. Für „Geplanter Verschleiß“ hat der frühe Zugriff
auf eine neue Karte zusätzlichen Wert, wenn nach dem Ziehen noch
Installation und Entwicklung möglich sind und nach den Reserven
mindestens drei dauerhafte Credits verbleiben.

Solange beide Seiten bei null Punkten stehen, kann Panzer Division
schon vor dem ersten Vertrag eine Agenda suchen, wenn ein finanzierbarer
Stopp möglich ist. Dazu müssen HQ und Nebenforts frei von Agenden sein
und F&E noch Agendapunkte enthalten. Das Rig des Runners muss bekannt
sein. Ein sichtbarer oder öffentlich vorbereiteter Eisbrecher schließt
diese Suche aus. Bei mindestens drei freien Aktionen darf die Korp einmal
pro Zug eine Aktion ausgeben, um ohne Creditkosten eine Karte zu ziehen.
Defense prüft dazu das einbaubare ICE oder das konkrete Vertragsziel im
leeren Fort gegen den sichtbaren Runner. Nach der ersten Rate und den
Zentralreserven müssen drei Credits und im Folgezug drei Aktionen bleiben.

Mit zwei verbleibenden Aktionen nach dem Ziehen vergleicht Defense den
Schutz durch dasselbe ICE an der priorisierten Zentrale und am leeren Fort.
Fehlt noch die Agenda, bleibt ein ICE im HQ verfügbar. Gab es zuletzt einen
erfolgreichen Zugriff auf die ungeschützte Zentrale und droht dort ein
positiver erwarteter Agendaverlust, hat ein finanzierter Stopp dort Vorrang.
Die Zentrale muss frei von ICE und Wurzelkarten sein. Die Installation
braucht eine eigene, zielgebundene Engine-Projektion. Danach prüft Defense
die tatsächlich angebotene Operation am installierten ICE erneut. Vor dem
leeren Nebenfort wartet der Vertrag weiter auf ein Wertungsziel.

Die konkrete Suche hat Vorrang vor mehrzügigem Ansparen
für den vollen Rez-Preis eines ICE vor einer Zentrale. Auf dem letzten
Klick schafft die Installation einer finanzierten Agenda hinter
nachweislich stoppendem ICE selbst Platz im HQ. Die Korp kann dann
auf ein unbezahlbares Zentral-ICE zum Abbau des Überhangs und auf
das Ansparen dafür verzichten. Spielentscheidender Zentraldruck
bleibt vorrangig.

Nach der ersten eigenen Wertung nutzt die geprüfte Panzer-Liste ein
leeres Nebenfort mit aktivem Mietkauf erneut. Ein dort ausführbarer
geschützter Agendaeinbau hat Vorrang vor einer neuen Markenquelle am
selben Ort. Fehlt im HQ eine Agenda und ist die nächste Rate gedeckt,
bleibt der Platz frei. Bereits angelegte Marken behalten ihre eigenen
Auszahlungs- und Transferwege. Ein Einbau allein zum Abbau des
Handüberhangs darf die gedeckte Rate des leeren Forts nicht verbrauchen.

Bei der geprüften Panzer-Liste vergleicht Defense das erste ICE vor
einer akut angegriffenen Zentrale mit dem Mietkauf vor der anderen.
Ein zugängliches Agendaziel hat Vorrang vor einem früheren Zugriff
ohne aktuellen Punktverlust, sofern keine andere Zentrale unmittelbar
spielentscheidend ist. Bei unbekannter Passage darf die Planung die
Verteilung identischer ICE mit derselben Rate vergleichen. Sie behauptet
dabei keinen sicheren Stopp. Ein bereits aktiver, nachweislicher Stopp
braucht keine weitere langfristige Finanzierung für die gleiche Gefahr.

Die Verteidigung vergleicht bei einem weiteren Mietkauf die laufenden
Zahlungen mit den nächsten beiden verfügbaren Aktionsbudgets. Nur bereits
gewertete wiederholbare Einnahmen zählen zusätzlich zum Basiseinkommen.
Eine ablaufende Rate entfällt nach tatsächlicher Deckung im Modell.
Erreichbare spielentscheidende Zugriffe haben Vorrang. Liegt vor der
Zentrale bereits ein aktiver Stopp einschließlich sichtbarer Vorbereitung,
rechtfertigen die dort liegenden Siegpunkte allein keinen ungedeckten
Vertrag oder eine zusätzliche dringende Rezreserve.

Die Sparrechnung benötigt auch die dafür verfügbaren Aktionen.
`corp/defense/central-counter-exposure.ts` prüft bei akutem, wiederholtem
Zugriff auf eine Zentrale mit möglichem Punktverlust, ob eine sichtbare
Virusquelle die benötigten Aktionen binden kann. Die Engine liefert mit
`quoteCentralCounterRunRequirements` die noch nötigen erfolgreichen Runs
je Zentrale und den drohenden Aktionsverlust einer Umwandlung. Die Quote
sagt keinen Erfolg voraus. Die fehlenden Runs müssen in die öffentlichen
Runner-Aktionen passen. Alle zusätzlich benötigten Ziele müssen ohne ICE
zugänglich sein. Eine bereits gedeckte Komponente begründet keinen Schutz
an diesem Ort.

Nur wenn der Verlust in beiden betrachteten Zügen den Überschuss über
die bisherige Rate aufzehrt, kann Defense auch einen zweiten Vertrag
mit aufgeschobener Zahlung als Abwehr zulassen. Das erste ICE muss den
sichtbaren Durchgang unter Berücksichtigung der Vorbereitung verhindern.
Ein rechtzeitig bezahlbarer Direktrez oder zwei noch aus dem Zugrest
bezahlbare Raten schließen diese Ausnahme aus. Die ausgefallene Zahlung
verlängert den betroffenen Vertrag. Installation und tatsächlicher
Mietkauf prüfen den Bedarf und die jeweilige Wirkung getrennt.
`simulation/central-counter-defense.native.test.ts` prüft die legal
konkurrierenden Aktionen vor und nach dem Einbau.

Bei der geprüften Panzer-Liste gibt Defense die langfristige Finanzierung
eines nicht spielentscheidenden direkten Rezzes zurück, wenn selbst der
Einsatz aller freien Aktionen für die bekannten Einnahmen die Lücke in
diesem Zug nicht schließt und die Raten zwei weitere Züge lang jeden
Zuwachs binden. Konkrete Entwicklung und Einnahmen bleiben eigenständige
Aktionen ihrer bisherigen Pläne.

Bei bereits ungedeckten Raten prüft die Korp auch, ob das Guthaben nach
Teilzahlungen zwischen zwei Beträgen pendelt. Dazu müssen mindestens zwei
Verträge über beide Zahlungen hinaus bestehen. Maßgeblich sind die
einzeln zahlbaren Raten und der Restbetrag nach jeder Zahlung. Eine
erreichbare Finanzierung und akute Verlustabwehr bleiben erhalten.

Ist ein geschützter Vorrat an übertragbaren Zählern bereits für jede
Agenda der Liste ausreichend, kann die Korp einmal gezielt nachziehen.
Das gilt nur ohne Agenda und ohne gebundene Zentralreserve, wenn der
Suchklick gegenüber Einzelcredits keine weitere Rate kostet. Für Einbau
und Übertragung müssen noch genug Aktionen bleiben. Nach dem Ziehen
prüfen die Pläne die tatsächlich gezogene Karte und die verfügbaren
Aktionen erneut. Ein Suchzug mit anschließendem Sparen darf sich nicht
direkt wiederholen.

Ein früherer Zugriff allein rechtfertigt keinen weiteren Mietkauf, wenn
die Zentrale aktuell weder bedroht ist noch einen erwarteten
Agendaverlust aufweist. Würden die Raten sämtliche dauerhaften Credits
aufbrauchen, behält die Korp in diesem Fall das Geld für eine jetzt
mögliche Entwicklung im bereits finanzierten Nebenfort.

Mit drei freien Aktionen und Agendapunkten in F&E kann die Korp
einmal pro Zug für eine Aktion ohne Creditkosten eine Karte ziehen, wenn sie
keine Agenda in HQ oder Nebenforts hat. Für den Vorrang vor mehrzügigem
Ansparen braucht sie einen bestätigten Stopp im leeren Vertragsfort
sowie die nächste Rate und die Zentralreserve. Hat die Korp im
vorherigen Zug nach dem Ziehen einzelne Credits genommen und bleibt
nach den Reserven noch immer kein Geld für Entwicklung, behält das
Ansparen für die Zentrale seinen üblichen Stellenwert.

Bei Panzer Division kann auch ein noch inaktives ICE im leeren
Wertungsfort einen Suchzug begründen. Die Verteidigung prüft, ob ein
aktuell angebotener Mietkauf genau dieses ICE aktiviert und den
sichtbaren Runner samt bekannter Vorbereitung stoppt. Beide Zentralen
müssen ohne erwarteten Punktverlust sein. Bei drei freien Aktionen darf
das Handmanagement einen Klick für eine Karte ohne Creditkosten ausgeben.
Die Reihenfolge in F&E ist unbekannt.

Vor der ersten Wertung darf das HQ offen sein, wenn keine Agenda in
der Hand oder in einem Nebenfort liegt, F&E trotz spielentscheidender
Punkte nachweislich geschützt ist und jede Agenda der geprüften Liste
im nächsten Zug entwickelt werden kann. Die zwei übrigen Aktionen
sind für Vertrag und Einbau vorgesehen. Beide Ratenzahlungen und die
Entwicklung müssen gedeckt sein. Liegt die Agenda bereits vor und kann
der nächste Zugriff das Spiel nicht entscheiden, bleibt die Finanzierung
bis zur konkreten Wertung möglich. Ohne Treffer rechtfertigt das bereits
vorbereitete Fort weder einen vorsorglichen Vertrag noch den Aufbau
eines zweiten leeren Forts für denselben Zweck.

Beim Abwerfen bewertet die Handplanung, ob ein kostenlos spielbarer
Vertrag für das vorbereitete Fort erhalten bleibt. Überzählige Kopien
vervielfachen diesen Wert nicht. Eine ergänzende Markenquelle kann
zusammen mit einem Reserve-ICE wertvoller sein als ein weiteres ICE.
Die Auswahl bleibt an die aktuelle Abwurfgruppe gebunden. Ein
spielentscheidender Verlust durch das Archiv hat weiterhin Vorrang.

Für diesen Vergleich zählen alle fälligen Raten, die Zentralreserve und
die Entwicklung der kurzen Agenda. Normalerweise bleibt auch die zweite
Zahlung gedeckt. Vor der ersten Wertung darf Panzer bei einem drohenden
Diebstahlsieg und zwei bereits geschützten Zentralen bis zur Wertung im
nächsten Korpzug planen. Dafür müssen die erste Zahlung und alle drei
Entwicklungen ohne angenommenen Ertrag der Agenda finanzierbar sein.
Die spätere Rate kann dann ausfallen und die Vertragsdauer verlängern.

Nach dem Ziehen prüft Defense das konkrete Angebot mit dem aktuellen
Wertungsziel erneut. Liegt genau eine Agenda im
HQ, berücksichtigt die Verteidigung die Hand nach deren Einbau. Wenn
F&E unabhängig geschützt ist und das HQ dadurch keine Punkte mehr
verlieren kann, vergleicht sie die beiden Ziele desselben Vertrags.
Der Einbau muss für diese Agenda im selben Fort mit den verbleibenden
Aktionen und Credits möglich sein. Nach der Aktivierung prüft sie
erneut, ob das konkrete Wertungsprojekt geschützt und finanziert ist.
Dann benötigt die Korp für die abgehende Agenda weder eine zweite
Finanzierung noch einen Sparzug für den HQ-Schutz. Bleibt ein weiteres
Wertungsziel im HQ, gilt diese Entlastung nicht.

Wenn die Korp den ganzen Rez-Preis samt Wertungsreserve
bezahlen kann, entfällt dieser Mietkauf. Der reine Rez-Preis genügt für
diese Entscheidung nicht. Nach einem Vertrag prüft Score das tatsächlich
aktive ICE. Eine geschützte und finanzierte Direktinstallation hat im
selben freien Vertragsfort schon vor der ersten Wertung Vorrang vor dem
Einbau einer neuen Markenquelle. Bereits vorbereitete Übertragungen
bleiben verfügbar. Die Gegenproben in `panzer-search.native.test.ts`
variieren Kreditstand, gezogene Karte und Zentralschutz.

Nach einer Wertung zählt ein Vertragsfort mit ausschließlich bekannten
Upgrades weiterhin als freier Agendaplatz. Die Schutzbewertung bezieht
die Upgrades ein. Bei ungedeckter Rate darf die Korp den Platz für eine
Markenquelle verwenden. Droht mit der nächsten Agenda
ein Diebstahlsieg, hält sie den Platz bei offenem HQ frei, sofern kein
weiterer Vertrag das HQ nach aktuellem Angebot gegen das sichtbare Rig
schützen kann. Der Vertrag ist eine Option und wird bei tatsächlichem
Bedarf erneut geprüft. `panzer-evacuation.native.test.ts` verfolgt
den Abwurf, beide Vertragsziele und die Folge bis nach der Wertung.

Fehlt ein solcher Stopp, kann eine finanzierte Markenquelle im HQ
die Suche nach einer kurzen Agenda begründen. Die Quelle muss nach
aktuellem Engine-Angebot für eine Aktion ohne Creditkosten in ein
neues Fort passen und ohne Credits rezzbar sein. Es darf keine weitere
Markenquelle installiert sein. Nach Abzug der nächsten Zahlung und der
Zentralreserve muss das Geld für zwei Marken und die letzte Entwicklung
reichen.
Die Korp prüft die freien Aktionen der beiden Folgezüge. Das begründet
allein den Ziehversuch. Für den Einbau, das Anlegen der Marken und den
Transfer braucht sie jeweils ein neues verbindliches Angebot und eine
konkrete Zielagenda. Der Nachweis eines kostenlosen Durchgangs für den
Wettlauf bleibt davon unabhängig.

`panzer-opening.native.test.ts` prüft die Entscheidungen von der
Starthand bis zur Folgewertung mit beiden Standarddecks. Dazu gehören
die Alternative am HQ ohne Agenden, zwei unterschiedlich hohe
Entwicklungsreserven und der spätere Transfer nach einer Direktwertung.

Im Wettlauf von Panzer Division darf Handmanagement auch ohne Stopp
einmal pro Zug eine Karte für die Schnellwertung suchen. Dafür braucht
es mindestens drei freie Aktionen, einen kostenlosen Ziehklick,
nachweislich verbliebene Agendapunkte in F&E und keine eigene Agenda
in HQ oder einer Nebenfestung. Die bisherigen Grenzen für Überhang,
sicheren Abwurf und Pflichtziehen gelten weiter. Die beiden übrigen
Aktionen können etwa die Auszahlung von Marine Arcology finanzieren.

Die Handplanung bindet dafür einen einfachen Ziehklick oder eine reine
Ziehoperation. Bei mehreren Zieheffekten zählt die Engine nur die aktuell
erfüllten Bedingungen. Für jeden ausgeführten Ziehvorgang berücksichtigt
sie zusätzliche Karten und Rückgaben durch Strategic Planning Group. Eine
Rückgabe vor dem nächsten Ziehen steht dafür wieder in F&E zur Verfügung.
Das Pflichtziehen hat seine eigene Berechnung. Die Agendasuche verlangt
weiterhin eine sichere Prognose ohne Rückgaben.
Mindestens ein Klick muss verbleiben, bei mehreren Karten
zwei. Reserven für zentrale Forts und den ICE-Rez bleiben erhalten.
Der gemeinsame Kapazitätsvergleich schützt die Pflichtzüge und verlangt
genügend bereits bekannte Nicht-Agenden für den gesamten möglichen
Überhang. Die Suche darf höchstens eine Karte mehr Überhang erzeugen,
als Klicks verbleiben. Der Plan endet am Ziehen.

Für eine Installation auf dem letzten Klick darf dem finanzierten
Score-Plan genau ein Fortschritt über den nächsten Corp-Zug hinaus fehlen.
Das gilt bei freiem Fort ohne sichtbare Breaker-Vorbereitung, solange
die einzelne Agenda den Runner nicht zum Sieg bringt. Die KI reserviert
alle Fortschritte und die nach der Wertung benötigten Credits. Die
Engine-Projektion muss im ersten Runner-Zug über alle Forts zusammen
null zugängliche Punkte ausweisen. Der zweite Runner-Zug bleibt offen.
Ein später auftauchender Breaker verlangt eine neue Bewertung.

`hand-start-draw.ts` entscheidet optionale Scored-Agenda-Startdraws vor der
Payload-Auflösung als exakte Handplan-Choice. `corpStartDrawQuote` stammt aus
derselben Engine-Zusammenfassung wie der folgende Pflichtdraw: Pflichtkarte,
verpflichtende Agenden, Skivviss und bereits zugesagte optionale Karten zählen
gemeinsam. Source und StateVersion bleiben durch die Actor-DTO erhalten;
fehlende oder ungültige Daten erlauben keine Ersatzschätzung.
Ein Zusatzdraw benötigt freien Handplatz nach allen bereits feststehenden
Draws und lässt mindestens zweimal die aktuell quotierte Pflichtdrawrate
in R&D. Das ist eine konservative Reserve bei unverändertem Pflichtdrawdruck,
keine Zusage gegen künftige Mill-Effekte. Bedarf besteht bei höchstens zwei
Handkarten nach den feststehenden Draws oder bei einem vom Score-Owner
benannten leeren, bereits finanzierten Remote mit Engine-quotierter
Run-Reibung und fehlender Agenda in HQ/aktiven Remotes. Agenda-Karten in
Archives verhindern diese Suche nicht. Die konkrete Installation und
Risikoprüfung erfolgt erst nach Beobachtung der gezogenen Karte.

Defense kann vor dem Pflichtzug zusätzlich die Suche nach Zentralschutz
anmelden. Dafür muss die aktuelle Zentralallokation eine terminale
Zugriffsgefahr ausweisen. HQ enthält kein ICE, im Deck verbleibt nachweislich
ICE, und die vollständige sichtbare Breakquote bleibt selbst mit allen
installierten ICE als gerezzt durchlässig. Der Handplan behält Kapazität,
Pflichtziehhorizont und die Choice. Nach einem tatsächlich gezogenen
Agenda-Zusatzdraw zählt die gewöhnliche einmalige Zentralsuche für diesen
Zug als erfolgt. Konkrete Score-Schutzbedarfe bleiben im Score-/Defense-Vertrag.
P902 G8 D143 nutzt dadurch dieselben Karten wie Pflichtzug plus bezahlter
Defense-Draw und erhält einen zusätzlichen Klick.

Regionsvergleiche verwenden die Funktionssignale sowohl der neuen als auch
der installierten Karte. So kann Handüberlauf keinen vermeintlichen
Mehrwert aus einer unvollständigen Beschreibung der alten Region ableiten.
Der bestehende Placement-Vertrag bleibt zuständig; nachweislich produktive
Regionswechsel sind weiterhin zulässig (SP-383).

Ein auf eine Agendenkategorie beschränkter Same-Fort-Rabatt benötigt eine
bekannte passende Agenda im Zielfort. Ein vorbereiteter, ICE-geschützter
Remote darf stattdessen eine passende bekannte HQ-Agenda binden, wenn ihre
exakte aktuelle native Root-Installation in genau diesen Fort angeboten
wird. Source, Karte, Fort und StateVersion müssen übereinstimmen. ICE allein,
eine unbekannte Karte oder eine unpassende Kategorie liefert diesen Nutzen
nicht. Gemeinsamer Placement-Vertrag, Installation und Regionsvergleich
verwenden dieselbe Zulässigkeit; unbeschränkte Rabatte behalten ihren
bisherigen Prepared-Remote-Vertrag (SP-595).

Der bestehende Zielgebietsvergleich bewertet einen eigenen kostenlosen
Archives-Zugriffseffekt als Nutzen des Abwerfens. Diese Anpassung gilt nur
für das Ziel Archives; eine R&D-Rückführung bleibt separat bewertet. Cleanup
verwendet dieselbe Disposition, behält konkrete Parent-Bindungen und den
Schutz vor entscheidender Agenda-Exposition aber bei. Weder Installation noch
garantierter Zugriffsschaden werden aus einer Ambush-Rolle abgeleitet.

Bei erreichbaren Archives bewertet der bestehende Discard-Plan die
bekannten Agendapunkte aus eigenen Archives zusammen mit Runnerpunkten und
dem gesamten neuen Discard-Batch. Defense prüft den direkten Archivlauf
auch bei mehreren ICE-Schichten. Die Engine liefert die regulären
Grundklicks nach Aktionsschuld. Ein verbliebener Klick trägt den direkten
Run. Weitere Klicks stehen für die sichtbare Creditvorbereitung zur
Verfügung. Bei erschöpftem Grundbudget bleibt die Prognose hinter ICE offen.
Für mehrere Schichten
mit ungerezzed ICE bindet die Engine die Reihenfolge und bestätigt, dass die
festen Rezvarianten unabhängig sind. Bei einem belegbar begrenzten
Rez-Budget liefert sie zusätzlich dessen Obergrenze für den direkten Lauf
nach dem Cleanup. Die Obergrenze umfasst verfügbares Geld beim Runnerstart
und die vorhandenen ICE-Rez-Credits auf gewerteten Agenden. Die Suche zieht
jeden Rez vom gemeinsamen Budget ab und lässt unbezahlbare Kombinationen
aus. Bei möglicher neuer Finanzierung prüft sie weiterhin alle festen
Varianten. Bereits gerezzte Schichten bleiben in jeder Variante erhalten.
Ein Zugriff gilt als erreichbar, wenn der Runner jeden verbleibenden Pfad
bezahlen kann. Fehlende Nachweise, bedingte Pfade und mehr als sechs
ungerezzte Schichten bleiben unbestimmt. Eine dadurch sofort siegentscheidende
Exposition hat Vorrang vor einer Nichtagenda-Retention; der Schutz konkreter
Planbindungen bleibt für nichtterminale Abwürfe erhalten. Unbekannte
Agendapunkte in diesem erreichbaren Zielgebiet scheitern fail-closed. Die
bereits ausgewählte Handplaninstanz bindet weiter genau dieselbe
Engine-Choice, Action und StateVersion; der Payload-Resolver bewertet nicht
erneut und öffentliche Archives-Spiegel ersetzen die eigene Zonenprojektion
nicht. Native Gegenläufe prüfen denselben Abwurf bis zum tatsächlichen
Archivzugriff. Dazu gehören zwei Data Walls mit einem Corp-Credit und
drei durch Vorbereitung verdienten Runner-Credits sowie der Gegenfall mit
genügend Credits für beide Rezzes.

Der Hand-Owner vergleicht die vollständigen legalen Abwurfgruppen anhand
des verbleibenden HQ. Bis zu 128 Kombinationen werden vollständig verglichen.
Bei größerem Überhang bleiben je Abwurfzahl und erreichbarer Archives-
Punktklasse die besten acht Teilgruppen nach Planschutz und Haltekosten.
Für jede finanzierte Kombination aus Siegagenda und benötigtem Werkzeug
bleibt zusätzlich ihre beste noch passende Teilgruppe erhalten, falls
die ersten acht sie sämtlich verwerfen. Dieselbe Gruppe kann mehrere
Kombinationen sichern. Das [Grenzbeispiel](../../../packages/ai/src/runtime/corp-discard-choice-selection.test.ts)
vergleicht sieben Abwürfe aus zwölf Karten bei fünf und sechs Credits.
Die Trennung der Punktklassen garantiert, dass eine vorhandene
nichtterminale Gruppe durch die Begrenzung nicht verloren geht. Choice,
LegalAction, StateVersion und auswählbare Optionen müssen übereinstimmen.

Im regulären Abwurf prüft die [Wertung](../../../packages/ai/src/corp/score/score-matchpoint-support.ts)
einmal für alle Gruppen, ob eine Siegagenda mit einer passenden Operation
im nächsten Corp-Zug finanzierbar ist. Dafür zählen die gesamte Pflichtziehung,
freie Klicks, Einbau, Wertungsfrist, feste Kosten, garantierte Fortschritte
auf einem Ziel und die verbleibenden Fortschritte. Die unbekannte Pflichtkarte
liefert keinen Beitrag. Die [Auswahl](../../../packages/ai/src/runtime/corp-discard-choice-selection.ts)
schützt zuerst vor unmittelbarem Verlust und achtet die Planbindungen.
Danach vergleicht sie die verbleibenden Kombinationen vor den Einzelwerten
und Rabatten. Eine andere erhaltene Siegroute kann die Operation entbehrlich
machen. Das ist eine Abschätzung für unveränderte Bedingungen nach dem
Runner-Zug. Den tatsächlichen Ablauf mit fünf und sechs Credits prüft
der [Abwurftest](../../../packages/ai/src/corp/hand-management/meta-590-placement-retention.native.test.ts).

Bei doppelten Agenden im regulären Abwurf vergleicht der Hand-Owner
Gruppen mit gleichem Planschutz. Defense prognostiziert dazu je einen
ersten Angriff auf HQ oder die Archive mit öffentlich sichtbarer
Runner-Vorbereitung und den je Ziel finanzierbaren Rezzes. In HQ zählt
der erwartete Anteil der verbleibenden Punkte gemäß Zugriffsquote und
sichtbarem Mehrfachzugriff, in den Archiven zählen alle dort liegenden
Punkte einschließlich der Abwurfgruppe. Übersteigt der Erwartungswert
des Archivangriffs beide Angriffswerte einer anderen zulässigen Gruppe,
entfällt für diese Abwurfgruppe der tatsächlich angerechnete Rabatt auf
doppelte Agenden. Bei der begrenzten Suche bleiben dafür auch hinter ICE
getrennte Punktklassen erhalten. Fehlende Prognosen erlauben keinen
solchen Vergleich. Die Prognose belegt keinen sicheren Zugriff und
verändert den vorrangigen Schutz vor einem unmittelbaren Sieg nicht.

Bei gleichem höchstem Erwartungswert des ersten Angriffs prüft Defense
zusätzlich die Folge Archive und HQ. Das gilt bei offenen Archiven ohne
installierte Karten, Sonderstatus, erkennbare Archiv-Zugriffseffekte oder
eigene Diebstahlkosten der Agenden. Für HQ bleibt ein Vorbereitungsklick
weniger. Sowohl die Einnahmen als auch die öffentlich erkennbare
Breaker-Rückholung verwenden diesen kürzeren Horizont. Für bereits gerezztes
HQ-ICE mit optionalem Stärkezuwachs und anschließendem Verschleiß liefert
die Engine nur der Korp im Abwurffenster `corpDiscardHqStrength`. Die Quote
bindet ICE, HQ, Zustandsversion und die Annahme der Aktivierung auf
unverändertem Brett. Der tatsächliche Einsatz bleibt eine spätere Wahl.

Nur bei vollständig erreichbaren Zugriffen in der Prognose zählt die Summe
aus Archivpunkten und dem erwarteten HQ-Anteil. Erreicht der Archivangriff
allein bereits den Gleichstand und lässt diese Folge mehr Punkte zu als
bei einer gleich geschützten Alternative mit demselben ersten Risiko,
entfällt der Rabatt für die doppelte Agenda. Der Vergleich ändert keine
Gewichte und verdrängt keinen Schutz vor einem unmittelbaren Sieg.
Die Prognose bewertet eine mögliche Folge ohne Kenntnis der künftigen
Runnerwahl. Sie trifft keine Aussage über zwei kostenpflichtige Forts,
wiederholte HQ-Angriffe oder den sicheren Gewinn einer bestimmten Agenda.
Der native Test in `maintenance-fort-placement.native.test.ts` prüft die
Klickgrenze, vier und fünf Credits, die private Projektion und beide
Fortsetzungen einschließlich der verstärkten Begegnung bis zum Replay.

Nach dem Archives-Schutz und konkreten Score-/Defense-Bindungen zählt der
begrenzte Wert der Handoptionen. Der Punish-Owner bewertet dafür feste
Tag- und Meat-Damage-Operationen gemeinsam: unterschiedliche Auslöser,
sichtbare Reaktionen, verfügbares Geld und die drei regulären Corp-Aktionen.
Sichtbare Tag-Vermeidung verbraucht ein gemeinsames Runner-Creditbudget.
Wegwerfreaktionen stehen je installierter Karte einmal zur Verfügung.
Der Haltewert verwendet die verbleibenden Tags für den Schaden.
Gleich viel Schaden wie Handkarten leert die Grip nur. Mehr Schaden erhält
einen höheren Retentionswert, aber keine Zusage eines künftigen Flatlines.
Ein einzelner passender Draw zählt schwächer und nur bei abgeglichener
eigener R&D-Population; weder abgeworfene Kopien noch die unbekannte
Ziehreihenfolge liefern dafür Evidenz. Derselbe Schaden- oder
Beschleunigerwert wird nicht zusätzlich pro Karte addiert.

Der Score-Owner schützt bezahlbare Kombinationen aus Agenda und festen
Aktionsbeschleunigern stärker als die bloße Entwicklungsoption. Eine
zweite Kopie zählt, wenn sie den bezahlbaren Score ermöglicht. Defense
bewertet eine verfügbare finanzierbare ICE, die im sichtbaren Szenario
einen offenen, akut bedrohten Zentralserver schließt. Eine ICE ohne
wirksamen Stopp erhält diesen Zusatzwert nicht. Die Bewertung ist auf
Cleanup beschränkt; sie erzeugt weder Draw-Bedarf noch neue Spielzüge
oder eine Engine-Quote für ein späteres Fenster.

Das Modul darf Hidden-Info nur aus der eigenen HQ/R&D und öffentlichen
Ereignissen verwenden.

Die Scoreline misst den Deckrest nicht nur in Karten, sondern in vollständig
verbleibenden Corp-Drawfenstern. Maßgeblich ist die von der Engine öffentlich
bereitgestellte Zahl verpflichtender Karten pro Fenster. Im letzten noch
erreichbaren Matchpointfenster darf der gebundene Scoreplan die konkrete
Agenda-Install-/Advance-Linie gegenüber seiner gewöhnlichen vollständigen
Schutzreserve priorisieren; Agenda, Zielserver und Action bleiben an derselben
Planinstanz gebunden. Hat dieses belegte letzte Draw-Zeitfenster die
Installation zugelassen, bleibt dieselbe Frist bei jeder anschließenden
Advance-/Score-Phase des residenten Projekts erhalten, solange die gebundene
Linie noch vor dem fehlgeschlagenen Pflicht-Draw schließen kann. Eine
gewöhnliche erneute Schutzbedarfsprüfung darf das bereits zugelassene Projekt
nicht nach dem ersten Schritt in garantiertes Deckout-Abwarten überführen.
Auch der spätere Defense-Discovery-Scan erhält den zertifizierten
`lastDrawScoreSurvival`-Nachweis: Er darf dem aktuell machbaren, terminalen
Scoreprojekt keine gewöhnliche Schutzfinanzierung nachträglich hinzufügen.
Nicht terminale oder unvollständig gequotete Fenster behalten die reguläre
Schutzprüfung.

Verbraucht die zertifizierte letzte Install-/Advance-Linie nach Abzug der
Engine-gequoteten nächsten flexiblen Corp-Klicks alle aktuellen Aktionen,
erzeugt eine konkurrierende zentrale Rez-Reserve keinen normalen
Geldaufnahmeklick. Die Kapazitätsprüfung bindet den eindeutigen aktuellen
Kopf, Agenda, Fort und Schutzbedarf. Ohne aktuellen Zukunftsausblick oder
bei einem freien zusätzlichen Klick entsteht diese Reservierung nicht.
Ausführbare Finanzierung ohne Klickverbrauch bleibt zulässig.
`meta-434-score-deadline.test.ts` verfolgt den gewählten Kopf über echten
Zugwechsel und Pflichtziehung bis zum Sieg und prüft das Replay.

Ein bereits zertifiziertes Deckout-Scorefenster behält seine eigenständige
Zulassung auch nahe dem gegnerischen Matchpoint.
Dies gilt für das letzte Matchpointfenster, die gebundene Agenda-Rückführung
und den bestehenden Agenda-Flood-Deckoutpfad. Andere Wege verwenden aktuellen
wirksamen Schutz beziehungsweise den gebundenen Vergleich mit HQ; eine allgemeine
Zwei-ICE-Sperre besteht nicht. Die Prioritätswahl erfolgt weiter im vorhandenen
TurnPlanner aus den zugelassenen Planrouten.

Der aktuelle Agenda-Flood-Deckoutdruck gilt gleichermaßen für Installation
und Fortschritt bereits installierter Agenden. Ausreichender Remote-Schutz
hebt diese Frist nicht auf: Sonst verdrängt jedes neue Installationsprojekt
mit P3 die geschützte Advance-Fortsetzung mit P4, obwohl letztere den
früheren Abschluss ermöglicht. Die vorhandenen Feasibility- und
Prioritätsverträge bleiben die Entscheidungsautorität.

Für die Agenda-Installation im letzten Drawfenster veröffentlicht der
Score-Owner einen P2-Überlebensnachweis, wenn die konkrete Agenda den Sieg
erreicht und die aktuelle, an Karte, Server und StateVersion gebundene
Engine-Horizontquote den Abschluss spätestens im nächsten Corp-Zug bestätigt.
Eine allgemeine Frist oder bloß genügend verbleibende Agendapunkte reicht
dafür nicht. So verbraucht eine konkurrierende Rez-Finanzierung nicht die
für diese letzte Linie zwingend benötigten Klicks. Die folgenden Advance-
Phasen behalten ihren bestehenden Fristvertrag und werden aus dem neuen
Zustand erneut bewertet; der Installationsnachweis wird nicht blind vererbt.
Bestätigt diese Neubewertung erneut ein machbares letztes Matchpointfenster,
veröffentlicht auch die Advance-Phase `lastDrawScoreSurvival`. Nur den
Fristtext zu erhalten, würde die erforderliche P2-Priorität gegenüber
gewöhnlicher Rez-Finanzierung verlieren.

Ungewöhnliche Midgame-Utility-, Action-Engine- oder Boardtransformationskarten
werden zuerst bestehenden Domainplänen als Route oder Admission-geprüfte
kartenbezogene Instanz zugeordnet. Ein breiter
`corp.safe_generic_development`-Plan ist kein akzeptierter Dauerauffang. Falls
diese Zuordnung wiederholt scheitert, wird daraus anhand konkreter
Spielevidence ein enger Corp-Entwicklungsdomainvertrag geschnitten.

### Installationsrouten, Pflichtziehreserve und HQ-Erhalt

Die Vorbereitung einer Handfunktion erhält je Quellinstanz einen Plan.
Mehrere zulässige Forts und Aktionsvarianten bleiben als einzelne Routen
mit aktueller Action-ID und individuellem Wert erhalten. Dieselbe
Quellfunktion mithilfe eines normalen oder eines quellgebundenen Klicks
zu benutzen erzeugt ebenfalls mehrere Routen desselben Ziels. Die
Engine-Vorbereitungsquote projiziert Installation und Rez über die üblichen
Übergänge. Für den Rez-Präfix fragt sie nur das relevante Root-Angebot unter
denselben Fenster-, Schuld- und Aktionsbeschränkungen ab. Der Rez setzt
die bereits isolierte Installationsprojektion fort. Jede Fortvariante
beginnt am unveränderten Ausgangszustand.
[Hand-Vorbereitung](../../../packages/ai/src/corp/hand-management/hand-archive-preparation.ts)
· [Engine-Vorbereitungsquote](../../../packages/engine/src/game/view/corp-hand-preparation-quote.ts)

Die aktuelle Corp-Sicht enthält den Bruttobedarf der nächsten normalen
Pflichtziehung unter unverändertem Brett. Die Engine verwendet dieselbe
Ziehersatzableitung für normale Aktionen, beobachtete Pflichtziehungen
und vorbereitete Effekte. Die Basiszahl bleibt eine eigene Größe.
Der Ziehmodus von Einmal durchwischen konsumiert die vollständige aktuelle
Zonenquote wie die gemeinsame Draw-Disposition. Beim Recycling bestimmt
der Bruttobedarf die Zahl nötiger Rückführungen. P2 setzt einen realen
Fehlbetrag und ausreichend Klicks und Ziele für seine vollständige Behebung
voraus. Der optionale Puffer bleibt P3. Native Gegenfälle prüfen drei, zwei
und eine Karte in F&E bei einem Bruttobedarf von drei sowie vier und fünf
Karten vor der Ziehoperation bis zur tatsächlichen Pflichtziehung.
[Hand-Funktionspfad](../../../packages/ai/src/corp/hand-management/hand-archive-owner.ts)
· [Native Ziehgrenzen](../../../packages/ai/src/corp/hand-management/hand-mandatory-gross.native.test.ts)

Beim Koordinierten HQ-Angriff bewertet der Hand-Owner bezahlbare Mengen
und Karten vor der Payload-Auflösung. Die Engine bindet die Quelloperation
und den kanonischen Preis je aktueller Option. Defense beurteilt den
direkten Archivzugriff im laufenden Runnerzug mit dem Guthaben nach der
geplanten Zahlung. ICE mit aktuell gebundener fester Rezquote oberhalb
dieses Budgets geht ungerezzed in den betrachteten Pfad ein. Unsichere
Rezreihenfolgen und unvollständige Quotes führen zum Status `unknown`.

Ein sicherer Erhalt bei der gewöhnlichen Zahlung hat Vorrang. Bleibt ein
belegter sofortiger Agenda-Sieg, prüft der Hand-Owner zunächst, ob eine
geringere Zahlung bei einem verbleibenden Runnerklick einen belegten
ICE-Stopp finanziert. Anschließend prüft er, ob zusätzliche bezahlbare
Agendaerhaltung den Sieg abwendet. Der Current Step verwendet den Preis
der tatsächlich gebundenen Auswahl. Der Payloadresolver prüft und
überträgt die Auswahl. Native Regressionen decken offene und bezahlte
ICE-Pfade, den Wegfall der Rez-Finanzierung durch die HQ-Zahlung sowie die
gewöhnliche Reserve bis zum tatsächlichen Zugriff und Replay ab.
[HQ-Erhalt](../../../packages/ai/src/corp/hand-management/hq-retain-payment-choice.ts)
· [Native HQ-Zahlung](../../../packages/ai/src/corp/hand-management/hq-retain-payment.native.test.ts)

### Ziehhorizont und Fortnutzen gebündelter HQ-Upgradeinstallationen

`corp-install-draw-projection.ts` quotiert vor dem aktuellen Fähigkeitsschritt
die endlichen Installationszweige der kanonischen Folge. Angebote und Mutation
stammen aus denselben HQ- und Root-Ownern wie die Ausführung. Die Fähigkeit
wird auf einer isolierten Kopie bis zur ersten Choice bezahlt; danach werden
Installationen ohne Ziehen projiziert. `corpDrawCounts` teilt Ziehersatz und
Pflichtziehableitung mit den normalen Zonenübergangsquotes.
Nullziehungen lösen wie in der Ausführung keinen Ziehersatz aus. Die Quote
für die folgende tatsächliche Pflichtziehung wird unabhängig davon berechnet.

`corp-draw-horizon-v1` bindet Quelle, Aktion, Timing und StateVersion. Er
liefert Obergrenzen für den vollständigen Draw vor einer Rückführung,
Nettoverbrauch, Handzuwachs und folgende Pflichtdraws einschließlich Viren.
Die Bruttozahl der nächsten Pflichtziehung enthält ihren eigenen Ziehersatz:
Eine erst danach zurückgelegte Karte deckt keinen vorherigen Ziehbedarf.
Handzulassung, gemeinsame Drawklassifikation und Disposition übernehmen die
Fakten vor dem TurnPlanner-Kopf. Unterbrechungen, eine geänderte Ziehzone oder
mehr als 256 Projektionszweige liefern ausdrücklich unvollständige Fakten mit
Ursache und ohne behauptete Zahlenwerte. Künftige Ziehkarten und LegalActions
werden nicht veröffentlicht.

Die normale Root-Vorbereitungsquote umfasst direkte und choicegebundene
Installationen. Ein automatischer Region-Rez gilt danach als bezahlt.
`corpRootInstallOptionQuotes` bindet die echte aktuelle Option und ihren
Preis; unerschwingliche, veraltete Angebote erhalten eine explizite
Unverfügbarkeitsursache. Nummerierte Angebote entfernen diese privaten Quotes.
`upgrade-install-choice-assessment.ts` verwendet die bestehende Fort- und
Regionsbewertung von Defense. Hand entscheidet über das Bündel und bindet
anschließend die bewertete Option. Kosten und IDs entscheiden fachliche
Gleichstände; gleichwertiger Regionsersatz ist kein zusätzlicher Nutzen.

`hand-management/hq-upgrade-install.native.test.ts` im regulären AI-Paketlauf
prüft vollständige Konkurrenzangebote, Ziehersatz, die Reservegrenze und die
tatsächliche nächste Pflichtziehung. Die Fortwahl wird in beiden Richtungen
bis zur nativen Stellwerk-Bewegung geprüft. Eine gleichwertige zweite Region
wird trotz Bezahlbarkeit abgelehnt. Die getrennten Ausführungstests unter
`tests/maintenance-window/assembly-yard-seven/` besitzen für zwei gewählte
Installationen einen realen gemeinsamen Empfänger statt pauschalen Aufbau.

## 11. Kein Corp-Fallbackplan

Wie beim Runner wird weder ein freier globaler Actionsieger noch ein
generischer Ersatzplan verwendet. `corp.economy` handelt nur für eine endliche
Reserve, einen konkreten Parent-Fundingbedarf oder eine vollständig
entwickelte Economy-Engine. `corp.hand_and_agenda_management` handelt nur für
einen belegten Draw-, Refresh-, Agenda- oder Overflow-Zweck.

`raise_visible_floor` benötigt Defense-Evidence; allgemeine Boardentwicklung
benötigt ein Domainmodul. Fehlt die Planabdeckung, wird dies nicht durch
Credit, Draw oder Boardentwicklung verdeckt.

Ein aktueller Same-Turn-Score darf den exakt legalen Rez einer eigenen
installierten Advancement-Quelle als ersten Schritt binden. Die eng begrenzte
Projektion in `corp-installed-advancement-preparation.ts` akzeptiert nur eine
kanonische, bedingungslose Corp-Main-Fähigkeit mit genau einem festen Klick-,
einem festen Creditpreis und einer einzelnen Counterplatzierung auf ein
installiertes Ziel. Rezpreis und aktuelle Source-/Server-/StateVersion-Bindung
stammen aus der LegalAction; die vollständige Folge muss gemeinsam finanziert
sein. Nach Rez wird die wirkliche Aktivierungsaction neu von der Engine
angefordert und im bestehenden Score-Parent bewertet. Eine zukünftige Action-ID
wird nicht erfunden. Der Regressionstest aus 461 R9 G5 D207 belegt den zuvor
fehlenden Rezschritt vor dem sofortigen Gewinn.

Ein zukünftiger Score-Kostenboden erzeugt keinen aktuellen Geldauftrag, wenn
der Score-Owner den Installationspfad wegen bekannten fehlenden Schutzes
ablehnt und die vollständige aktuelle Schutzquote keine durch zusätzliche
Credits befriedigbare Variante ausweist. Der gebundene Score-Parent bleibt
bestehen; wirksamen weiteren Schutz bewertet weiterhin Defense. Unbekannte
Quoten, konkrete finanzierbare Schutzlücken, unmittelbare Scorefenster und
terminale Verteidigung behalten ihre bestehenden Finanzierungsverträge.

Kartenweite Platzierungspräferenzen einer Corp-Assetquelle mit ausschließlich
aktivierten Corp-Main-Traces auf Runner-Tags werden als `install_target` auf
einen Server übersetzt. Die feste Trace-Gegenseite ist keine auswählbare
Aktivierungsentscheidung. Ohne den mechanischen Trace-/Tag-Owner erzeugt die
Annotation keine solche Platzierungsbefugnis.

Ein vorbereiteter Remote bleibt nicht allein wegen seiner ICE für eine
unzulässige Score-Fortsetzung reserviert: Ist die vollständige Scorelinie
nachweislich unerreichbar oder nur noch der aktuelle Zug verfügbar, gibt der
Score-Reservierungsowner den Root frei, sofern der konkrete Score-Parent
weder ausführbar ist noch einen aktuellen Same-Turn-Abschluss besitzt.
Erreichbare, lediglich noch zu finanzierende oder zu schützende Linien und
aktuelle Abschlüsse behalten ihren bestehenden Anspruch. Der Punish-Owner
kann dadurch seine tatsächlich veröffentlichte Installationspräferenz nutzen.

## Ressourcenentfernung ohne Tagbedingung

Eine kanonische `corpTrashInstalledRunnerSource`-Fähigkeit gehört ebenfalls
zum bestehenden `corp.punish_campaign`. Der gemeinsame Faktenleser bindet die
aktuelle Corp-Action an ihre Capability, die öffentlich bekannte installierte
Runnerressource, Zeitpunkt und tatsächliche Preise. Nur dieses ausdrückliche
Quellenangebot benötigt keinen Tag; die normale taggebundene Trashaktion
behält ihre Zulassung. Erlaubt die Quelle Verhinderung, bewertet Punish die
Folge als `robust_but_reactive` und behauptet weder erzwungenen Trash noch
bekannte verdeckte Schutzkarten. Die native Regression
`corp/punish/rip-derek-source-trash.native.test.ts` prüft verschiedene legale
Preise, die konkurrierende Wertungsroute, Zahlung, Schutz und Replay. Den
Enginevertrag führt [Runner-Rabatte auf Trashkosten](../card-rules/runner-trash-cost-reductions.md).

Eine aktuell legale bezahlte Operation mit dem kanonischen Vertrag
`trash_runner_resources` gehört zum vorhandenen `corp.punish_campaign`.
Die Engine zertifiziert die erforderlichen begonnenen Runs im letzten
Runnerzug, ein tatsächlich verfügbares Ressourcenziel und die Spielkosten;
der Owner bindet die aktuelle HQ-Quellinstanz, ohne Tags zu erfinden.
`corp/punish/resource-trash-choice.ts` bewertet vor dem Ausspielen die
side-sicheren Ressourcenziele und bindet den gewählten Zielslot an Quelle,
Action und StateVersion. Bekannte Ziele werden nach sichtbaren Countern
geordnet. Verdeckte Ressourcen erhalten keinen erfundenen Kartenwert;
sind ausschließlich verdeckte Ziele verfügbar, erfolgt eine deterministische
Blindwahl anhand ihrer öffentlichen Slots.
Die unmittelbar folgende Engine-Choice erhält denselben Punish-Root und
Executor. Ihr Resolver kopiert ausschließlich den zuvor gewählten, erneut
exakt geprüften Optionswert. Fehlende, veraltete oder fremde Bindungen
scheitern sichtbar. Verdeckte Identitäten bleiben bis zum tatsächlichen Trash
geschützt. Bestehende Tag-Payoffs behalten ihre eigenen Bedingungen.

Die numerischen `min`-/`max`-Parameter erreichen Hintcompiler,
`corpResourceTrashOperationProfile`, Punish-Bewertung und Choice-Bindung.
`corpResourceTrashTargetSlots` bewertet die ganze zulässige Zielmenge vor der
Operation und bindet `targetSlotIds`. Der Resolver kopiert anschließend nur
die aktuellen Engine-Options-IDs dieser Slots. Er prüft Menge, Eindeutigkeit,
deklarierte Mindestzahl, tatsächlich begrenzte Höchstzahl, Quelle, Root,
Executor und StateVersion. Er wählt keine Ersatzmenge. Parameterregressionen
prüfen optionale leere Mengen, mehrere Ziele und ungültige Grenzen; native
Tests von Wir kennen deine Freunde 663 sichern weiterhin den unveränderten
Punish-Owner, öffentliche und verdeckte Slots, Zahlung und Replay.

Bei 498 bestimmt die Korp die Ablagereihenfolge. Der Resolver übernimmt
die vorab gebundenen Slots in dieser Reihenfolge und prüft die Ordnung
gegen den Kartenvertrag. Die Schadensfolgen ordnet die Engine getrennt
von den Zielen. Die ungeordnete Auswahl von 663 bleibt unverändert.

## Installierte HQ-/Archivfunktionen und ihre Reparatur

Die `root`-Liste des Archives-Forts projiziert den Abwurf und ist kein Nachweis
installierter Funktionen. Die Setup-Konkurrenz für eine echte HQ-Ziehquelle
berücksichtigt nur installierte Root-Quellen der übrigen Fortprojektionen.
Eine offene Archivkarte bleibt auch mit gesetztem `rezzed`-Sichtbarkeitsmerkmal
eine Abwurfkarte; für sie wird keine installierte Ziehquote angefordert.
Fehlende Quotes tatsächlicher installierter Quellen scheitern weiterhin sichtbar.

`corp.hand_and_agenda_management` besitzt die aktuellen privaten
Hand-/Archiv-Choices sowie konkrete Funktionen für dünnes HQ und den fehlenden
nächsten normalen Ziehhorizont. `hand-archive-owner.ts` verwendet dafür nur
aktuelle eigene bekannte Karten; offenliegende Archivziele werden über das
echte `VisibleCard.faceup` unterschieden. Die normale Reparatur und die echte
Operation `repair_maintained_cards` sind alternative bezahlte Routen zum selben
benötigten installierten Effekt. Ein Reparaturklick und der folgende
Funktionsklick müssen finanzierbar sein. Ein unabhängiger Reparaturplan oder
eine synthetische Zustandsaktion entsteht nicht.

Die echte Archives-Root-Rückgewinnung bleibt physisch bei
`corp.defend_servers`, einschließlich ihrer gebundenen optionalen Rez-Choice.
Als Vorbereitung des bestehenden P3-Ziehhorizonts darf sie eine geschlossene,
unbedingte Recyclingfunktion mit einem Aktionsklick und ohne Creditkosten
zulassen. Dafür müssen Rückgewinnung, aktueller tatsächlicher Rez und alle
benötigten Funktionsklicks gemeinsam finanziert sein. Die verbleibenden offenen
Nichtagenda-Archivziele müssen für jede benötigte Rückführung ausreichen; die
zurückgewonnene Quelle selbst zählt nicht mehr dazu. Der Pflichtbedarf stammt
aus dem aktuellen Bruttobedarf einschließlich Viren und Ziehersatz.
In der echten Rez-Choice werden Bedarf, Ziele und Budget aus dem neuen
Engine-Frame erneut geprüft. Fehlende Pflichtziehfakten scheitern sichtbar;
unbekannte Zusatzkosten oder Funktionen erhalten keine Zulassung. Erst nach
dem tatsächlichen Rez übernimmt der Hand-Owner die aktuellen Aktivierungen und
privaten Kartenwahlen. Die Vorbereitung erzeugt weder zukünftige Action-IDs
noch eine vorgezogene F&E-Karte und garantiert keinen sicheren Gegnerzug.

Auch nach gedecktem unmittelbarem Bedarf bleiben die exakt erkannten aktiven
Funktionen bei diesem Hand-Owner. Ihre aktuelle Semantik ist ein bekannter
Fähigkeitseinsatz; ohne dünnes HQ beziehungsweise fehlenden normalen
Ziehhorizont erhalten sie eine begründete Nichtbedarfszuordnung. Eine weiterhin
legale Aktivierung muss deshalb weder erzwungen werden noch ohne Owner
abbrechen. Fehlende Quellen-/Kostenfakten oder ein benötigter, aber nicht
materialisierter Funktionspfad werden dadurch nicht verdeckt.

Die geordnete HQ-Reaktion schützt aktuell sichtbare eigene Agendas bei
vorhandenem Ersatz-Ziehvorrat. Die Zugriffsrücknahme bewertet vollständige Quellenfolgen, Pflichtziehbudget
und Zielwert; Discard verwendet die vorhandene sichere Handbewertung. Das sind
begrenzte aktuelle Policies, keine optimale Bewertung zukünftiger Deckreihenfolge
oder sämtlicher Archivkombinationen. Der Hand-Executor bindet die konkreten
Options-IDs; der Payloadresolver überträgt diese nur. CurrentStep quotiert die
gebundene Rücknahme oder ihren Verzicht mit dem jeweiligen Enginepreis und
fordert danach einen frischen Engine-Frame.

Die optionale ICE-Abwurfgutschrift derselben Draw-/Discard-Familie bleibt
beim Hand-Owner. Die Engine liefert pro aktueller privater Option den
tatsächlichen Creditgewinn beziehungsweise eine offene Ersetzung ohne Zahl.
Der Owner bewertet den maximalen einmaligen Bonus des gesamten Abwurfsatzes
auf derselben Credit-/Handwertskala wie die bezahlte Rücknahme. Er wird nicht
pro ICE addiert und verdrängt weder terminale Archivsicherheit noch geschützte
Planbindungen. Ein wertvolles ICE kann deshalb trotz verfügbarer Gutschrift
in HQ bleiben. Vor dem Draw wird kein unbekanntes Ziehergebnis als Einkommen
verbucht. Native Kopf-/Choice-Gegenproben liegen in `mika-noll.native.test.ts`.

Die eigene Nullkarten-Option der HQ-Reaktion ist eine quellgebundene
Überlastungszahlung, kein HQ-Kartenziel. DTO und Hand-Facts prüfen ihre aktuelle
Quelle und StateVersion; die Kartenbewertung erhält nur tatsächliche HQ-Karten.
Die bisherige Schutzpolicy passt weiter, wenn sie keine Agenda unterlegen will.
Ihre leere Auswahl bezahlt keine Überlastung und wird nicht in eine Nullnutzung
umgedeutet. Der unveränderte Hand-Executor bindet die gewählten Options-IDs.

Der generische Effekt `corp_rd_top_reorder_then_draw` bleibt beim selben
Hand-Owner. Bei dünnem HQ und vorhandenem Ziehhorizont kann er die aktuell
legale Aktivierung nutzen. Die Engine bietet unmittelbar den gesamten
vorhandenen Deckpräfix bis zur gedruckten Höchstzahl als private geordnete
Choice an; der Owner prüft die vollständige Optionszahl gegen den aktuellen
F&E-Bestand. Eine gesonderte Sichttiefenwahl entfällt. In dieser Choice setzt er die
Karte mit dem höchsten aktuellen Handhaltewert für den unmittelbar folgenden
Draw nach vorn und erhält die relative Reihenfolge des Rests. Er verwendet
ausschließlich die eigenen sichtbaren Choice-Karten; eine optimale spätere
Deck- oder Zugriffsfolge wird damit nicht behauptet. Der bestehende Executor
bindet die exakten Options-IDs an Choice, Quelle und StateVersion; der
Payloadresolver trifft keine weitere Auswahl.

### Pflichtziehreserve bei freiwilligem HQ-Nachschub

Die Corp-private `corpInstalledDrawQuotes` bindet Quelle, Definition,
Capability und StateVersion unter der ausdrücklichen Annahme
`source_operational`. `visibleCorpInstalledDrawQuotes` liest dafür die
CardSpec-Ziehzahl und verwendet dieselbe Quellen-/Mengenableitung des
Ziehersatzes wie die tatsächliche Ausführung. Die Quote liest keine
Deckidentitäten und erzeugt weder eine Aktion noch eine neue Deckreihenfolge.

Sie unterscheidet den erforderlichen Brutto-Vorrat vor einer Rückführung vom
Nettoverbrauch nach dem Draw. Die nächste Pflichtziehung kommt aus
`corpMandatoryBaseDrawQuote`, einschließlich Virus und gewerteter Agendas,
und berücksichtigt ebenfalls den bekannten Ziehersatz. `requiredRdCount`
ist das Maximum aus dem aktuellen Bruttobedarf und Nettoverbrauch plus
nächstem Pflicht-Bruttobedarf. Das ist eine Quote unter den genannten
Annahmen, keine Garantie über unbekannte Folgen des Gegnerzugs.

`corpHandArchiveCurrentNeed` verwendet diese Quote gemeinsam für
`corp_draw_then_discard` und `corp_rd_top_reorder_then_draw`. Aktivierung,
Reparatur und Rez derselben installierten Funktion konsumieren denselben
Bedarf. Ein dünnes HQ darf die Pflichtreserve nicht aufbrauchen; die
weiterhin legale Aktivierung erhält dafür eine explizite Nichtproduktivitäts-
Diagnose. Fehlende, veraltete oder widersprüchlich gebundene Quotes scheitern
sichtbar. Die tatsächliche private Choice bleibt beim Hand-Executor.

`tests/maintenance-window/shift-planner/ai-horizon.native.test.ts` prüft
Pflichtzahlen eins und zwei, Virus und Agenda, Ziehersatz, Rez und Reparatur,
unabhängige Sicht-/Ziehzahlen, die zweite Draw-/Discard-Funktion und fehlerhafte
Bindungen durch den echten DTO- und Planpfad bis zur nächsten nativen
Pflichtziehung samt Replay. Die funktionale Installation aus HQ verwendet
denselben Bruttobedarf unter der quotierten Installations- und Rezfolge.

### Gemeinsamer Ziehhorizont normaler Nachschuboperationen

Gedruckte Operationen mit einem einzelnen `draw_cards`-Effekt verwenden
`quoteCorpDrawOperationZoneTransition` und denselben
`quoteCorpOperationDrawZoneTransition` wie die übrigen gebundenen
Corp-Zonenübergänge. Die aktuelle Quellenzahlung wird auf einem isolierten
Zustand bezahlt; `corpDrawCounts` liefert die Ziehersatzableitung der echten
Ausführung. Die Quelle verbraucht eine HQ-Karte. Bruttoziehung, verpflichtende
Rückführung und Nettoänderungen erreichen das gemeinsame Semantikprofil und
die Economy-Projektion ohne Rückgriff auf eine nominale garantierte Ziehzahl.

`mandatoryBaseDrawCountAfter` bleibt der Basiswert. Das eigenständige
`mandatoryGrossDrawCountAfter` bindet den nächsten Pflicht-Bruttobedarf vor
seiner Rückführung, einschließlich bekannter gewerteter Agendas, Viren und
Ziehersatzquellen. DTO, gemeinsame Drawzulassung, Hand-Arbitration,
Disposition und die bestehenden lokalen Purgeconsumer erhalten dieselben
Fakten. Fehlende oder widersprüchliche normale Operationsquotes sind
unvollständig; sie erhalten keine garantierte nominale Ersatzprojektion.
Die Quote liest keine zukünftigen Deckidentitäten und behauptet keinen
unveränderten Gegnerzug. Andere Effektfolgen benötigen ihren passenden
gebundenen Übergangsproduzenten.

`packages/ai/src/runtime/corp-operation-draw-horizon.native.test.ts` prüft
„Wir brauchen Verstärkung“ (628) mit und ohne Ziehersatz durch SPG
und mit zwei gewerteten Laboren. Die Fälle leiten die erforderliche
Deckgröße aus der aktuellen Ziehmenge und der Pflichtziehreserve ab.
Die Zulassung unterscheidet den unsicheren Pflichtdraw von den sicheren
Kontrollen; die native Ausführung erreicht die nächste wirkliche
Pflichtziehung samt Replay/StateHash. Ein anderer deklarativer Aufrufer mit
drei Ziehkarten teilt den Anschluss. Fehlende Pflicht-Bruttofakten verlieren
ihre garantierte Projektion. Die gemeinsamen primitiven Zahlentests prüfen
auch null, zwei und sechs Ziehkarten. Die Native-Tests belegen die aktuelle
Plan-/Step-/Routenbindung; sie behaupten keine vom Chooser gewählte verlierende
Operation im ursprünglichen Gegenfall.

### Gebundene Zugriffsrücknahme und Pflichtziehfrist

Der Rücknahmepreis ist ein validierter nichtnegativer ganzer CardSpec-Parameter;
null ist zulässig. Die bestehende Sequenz verwendet denselben Quellenpreis für
Angebot, erneute Zahlungsprüfung, tatsächliche Zahlung und Ergebnis. Die
Corp-private `corpAccessRecoveryQuote` bindet Action, Choice, Run, Quelle,
Capability, Ziel und StateVersion. Die Engine verwendet
`recoverCorpAccessTrash` sowohl nativ als auch auf dem isolierten Quotezustand.
Die normale Runzahlung verbraucht auslaufende Run-Credits korrekt; reine
Installations-/Rezcredits bezahlen diese Rücknahme nicht.

Die Vorher-/Nachherfakten enthalten den aktuellen Bruttobedarf und den
Nettoverbrauch der vorherigen Pflichtziehung, F&E und offene Archivziele,
bleibende Credits, Handgröße und Handkapazität,
bekannte Creditpflichten sowie bereits gerezzte unbedingte Recyclingfunktionen
mit tatsächlicher normaler Wartung und Aktivierungskosten. Die nächste freie
Aktionskapazität kommt aus `game/turn/corp-future-action-budget.ts`, denselben
Fakten wie Score und Installation. Basis-Einkommen wird über den vorhandenen
Creditowner quotiert. Erforderliche Einkommens-, Wartungs- und sämtliche
Recyclingaktionen müssen gemeinsam in dieses Budget passen. Temporäre
Run-Credits sind kein künftiges Reparaturguthaben. Offene Zahlungs-/
Einkommensfortsetzungen bleiben ausdrücklich unvollständig. Diese bedingte
Current-Board-Quote zertifiziert weder andere Einkommens-/Reparaturkarten,
unbekannte gezogene Identitäten noch einen ungestörten Gegnerzug oder alle
zusätzlichen Draw-Replacements.

`hand-access-recovery.ts` bewertet beim bestehenden Hand-Owner die Rücknahme
gegen Verzicht. Eine sonst noch finanzierbare Recyclinglinie darf durch die
Quellenzahlung nicht verloren gehen; Handkapazität und der vorhandene
Handhaltewert des konkreten Ziels bleiben maßgeblich. Die Policy bindet die
exakten Options-IDs vor der Ausführung. Die Current-Step-Preisableitung liest
nur diese in der kanonischen Invocation gebundene Wahl und den Enginepreis;
sie entscheidet nicht erneut. Der Payloadresolver überträgt unverändert die
Bindung desselben Hand-Executors. Nach Zahlung oder Verzicht endet die
Projektion an der frischen Engine-Fortsetzung.

Für aktuelle Wiederverwertung, Rezvorbereitung und Reparatur unterscheidet der
Hand-Owner einen fehlenden nächsten Pflichtdraw von einem optionalen Puffer.
Der echte Fehlbetrag beantragt P2 mit bestehendem Threat-Witness; P3 bleibt
für den Puffer. Mehrere erforderliche Rückführungen zählen einzeln zum Budget.
Die native Ausführung belegt dadurch die rechtzeitige Rettung gegen eine
konkurrierende Defense-Geldroute. Ein bloßes Bedarfssignal oder ein hoher
lokaler Aktionswert reicht als Nachweis nicht.

`tests/maintenance-window/cold-storage/` prüft Rückholung und Verzicht trotz
Bezahlbarkeit, Reparatur und Recycling bis zum nächsten wirklichen Pflichtdraw,
mehrere Quellen, zwei Pflichtziehungen, auslaufende Credits, Handkapazität,
Creditpflichten, veraltete/fehlende Bindungen sowie Replay und Sichtbarkeit.
CardSpec-Varianten mit null, einem und drei Credits werden durch die regulären
Engine-/Planning-Projektionen geführt. Die gerenderte Chronik und native sowie
nummerierte Auswahl in DE/EN/FR sind durch
`apps/web/app/cold-storage-chronicle.test.tsx` abgesichert.

### Aktuelle Rez-Zahlung mit zusätzlichen Zustandskosten

Die Vorbereitung normaler Root-Rezzes liegt beim jeweiligen bestehenden Owner.
Handmanagement darf eine installierte unbedingte Hand-/Archivfunktion für
dünnes HQ oder den fehlenden nächsten Ziehhorizont rezzen, wenn Quelle und
anschließender Funktionsklick finanziert sind. Erst der nächste reale
Engine-Frame bietet die Aktivierung und ihre privaten Choices an. Die
Coverage-Registry erlaubt dafür dem Hand-Owner die exakte `corp_window.rez`-
Route. Rez selbst zieht keine Karte und verschiebt keine Archivkarte.

Für unbedingte Zieh-/Filterfunktionen beginnt der bestehende Hand-Owner
bereits beim aktuellen Root-Installationsangebot aus HQ.
`corpHandPreparationQuote` projiziert die tatsächliche Installation und den
normalen Rez über die nativen Übergangsowner. Sie bindet aktuellen Kopf,
Quelle und Version, getrennte Installations-/Rezpreise, verbleibende Klicks,
liquide und allgemein verfügbare Credits, HQ-Kapazität sowie den vollständigen
ersatzabhängigen Engine-Ziehhorizont. Antworten, neue private Informationen
oder nicht belegte Fortsetzungen bleiben explizit unbekannt.

Maßgeblich ist der dünne HQ-Bestand nach der Installation. Der positive
Handgewinn muss in die wirkliche Kapazität passen, ein Funktionsklick und die
volle Pflichtziehreserve müssen erhalten bleiben. Eine bereits aktive
vergleichbare Funktion verdrängt unnötigen Aufbau auch dann, wenn erst das
Verlassen des HQ den dünnen Bestand erzeugt. Score-Funding und zentrale
Rezreserven werden nach dem vollständigen Installations-/Rezpreis geprüft;
allgemeine Creditpflichten verwenden das nach der Vorbereitung tatsächlich
verfügbare allgemeine Guthaben. Ein Rabatt oder ein günstiger Installationskopf
allein rechtfertigt keinen später unbezahlbaren Funktionsweg.

Der aktuelle Plankopf bleibt die native Installation; Rez, Aktivierung und
private Folgechoices werden nach jedem echten Übergang neu entdeckt und an
die vorhandene Hand-Route gebunden. `corp-hand-preparation-quote.ts` validiert
dieselben positiven Fakten auch im DTO-Pfad; nummerierte Spielerangebote
enthalten diese private Gegenrechnung nicht.
`hand-management/hand-archive-preparation.native.test.ts` sichert den wirklich
gewählten Installations-/Rez-/Ziehweg für Aktentresor 674 und Tessa Ried 683,
Budget und Kapazität, vorhandene Funktionen, defekte Bindungen sowie Replay.
Der installierte Archivrecyclingweg bleibt beim selben Hand-Owner mit seiner
eigenen Pflichtziehbewertung. Diese Vorbereitung sagt keine künftige
HQ-Zugriffsreaktion vor ihrem tatsächlichen Timing zu.

Defense konsumiert `corpRootRezPreparationQuoteJson` als privaten bedingten
Enginebeleg für lokale ICE-Rezrabatte, zusätzliche Root-Trashpreise und
Runstart-ICE-Bewegung. Quelle, aktuelle Action, Version sowie Root- und
ICE-Reihenfolge bleiben exakt gebunden. Enginequotierte Vorher-/Nachherpreise
ersetzen keine künftigen LegalActions. Die Rabattquote enthält alle tatsächlichen
Sortenoptionen mit eigenen Empfängern. Vor dem Quellen-Rez und in der echten
zwingenden Sortenwahl bindet `stage` jeweils die aktuelle Aktion und Version.
Die bedingte Preisprojektion der gewählten Sorte endet nach Auflösung genau
dieser Choice; eine noch offene Choice würde ihren Rabatt bewusst deaktivieren.
Diese Fakten bleiben auch bei der Choice aus normalen Spielerangeboten und
öffentlichen Ereignissen entfernt. Rabattvorbereitung reserviert mindestens
einen tatsächlich finanzierbaren passenden Empfänger; während eines Runs muss
dies das gerade angegangene ICE sein. Bewegungsbereitschaft erhält nur Wert,
wenn die bestehende globale Schutzbewertung einen sinnvollen Spender belegt und
der Aktivierungspreis finanzierbar bleibt. Ein statischer Trashaufschlag kann
eine bereits aktive unbedingte Aktions-Einkommensfunktion oder eine aktuell
benötigte Hand-/Archivfunktion schützen. Ein späterer Zugriff, ein verhinderter
Trash oder späteres Einkommen werden dadurch nicht garantiert.

Die normale Spielerangebotsprojektion entfernt diesen privaten Quote. Fehlende
oder widersprüchliche Quotes unterstützter Quellen scheitern am Faktenvertrag.
Score- und Zentralreserven bleiben bei jeder Vorbereitung wirksam.

Der bestehende ICE-Zahlungsreceipt bindet optional `derezDiscount` an den
aktuellen Run, die aktive Rootquelle mit Capability/Fort und genau ein legales
Spender-ICE mit Definition, Fort und positivem gedrucktem Rezpreis. Die Engine
quotiert den vollständigen aktuellen Preis einschließlich normaler Modifikatoren,
Runaufschlag, variabler Mehrkosten und gegebenenfalls Operationsrabatt vor jeder
Zahlung. Derez und Quellenwartung werden erst mit der vollständigen Zahlung
vollzogen; eine Vorratschoice hält beide Zustandskosten bis zur tatsächlichen
Bestätigung offen. Ein dadurch veränderter Runaufschlag ändert den bereits
gebundenen Preis dieses Rez nicht nachträglich.

`corp.defend_servers` konsumiert diese aktuelle Zahlungsbindung über den normalen
Rez-, Reserve- und Current-Step-Pfad. Eine bereits zugelassene normale Geldroute
für dasselbe ICE erhält bei gleichwertigem Schutz die aktive Quelle und den
Spender. Ein kleinerer Creditbetrag erklärt diese Zustandskosten nicht für frei.
Die spätere Nutzung des derezzten ICE und ein späterer erfolgreicher Run bleiben
unbekannt; der Current Step endet an einer frischen Engine-Fortsetzungsgrenze.

#### Funktionale Installation für sortengebundene Rezrabatte

`corpRootRezPreparationQuoteJson` bindet auch `prepare_source_install` an die
tatsächlich angebotene HQ-Installation auf einen vorhandenen Fort. Die Engine
führt diesen Kopf auf einem isolierten Zustand durch den normalen
Installationsowner aus. `sourceInstallCost` trennt seine realen Klick-/Creditpreise
vom bedingten `sourceRezCredits`. Danach erzeugt derselbe Rabattproducer die
aktuellen Sortenoptionen und Preise noch nicht gerezzter örtlicher ICE.
Unterbrochene Installationen und nicht unterstützte Kosten bleiben
`unavailable` mit Ursache und ohne behaupteten künftigen Rezpreis.

`corpFortSupportRezPreparationSignals` besitzt im bestehenden Defense-Owner
Installation und späteren Quellen-Rez. Die Bewertung reserviert die vollständige
Vorbereitung und mindestens einen finanzierbaren Empfänger. Die Zugprojektion
zertifiziert ausschließlich den aktuellen Kopf und endet an frischen
Engine-Fakten. Ein neuer leerer Fort ohne vorhandene ICE ist kein behaupteter
Rabattbedarf. Eine Handmanagement-Installation kann einen anderen aktuellen
Zweck haben; sie beweist keinen funktionalen Rabattaufbau.

Die Installationsgrenze und die spätere optionale Wartung der Kalibrierstation
lassen den Nachweis des aktuellen ICE-Rabatts erforderlich. Bei der
Sicherheitszone gilt der passive Trash-Aufschlag unabhängig davon, ob die
Korp nach dem Trashen für Schaden bezahlt. Die Vorbereitungsdaten weisen
den Aufschlag aus, die spätere Entscheidung hat ihr eigenes Fenster.

Die nativen Regressionen in `fort-support-rez-preparation.native.test.ts`
beginnen mit Kalibrierstation 672 in HQ, vergleichen Parameter und Verzicht,
verfolgen Plan/Step/Route über Installation, Rez und Sortenwahl bis zur echten
ICE-Zahlung und prüfen Replay sowie falsche Quellen-, Preis- und Versionsbindungen.
Eine bereits durch die reguläre Region-Installation gerezzte Quelle wie 652
benötigt keinen zweiten Rez. Ihr Test verfolgt den automatischen öffentlichen
Rez und die spätere echte Defense-Bewegung.

#### Schutzverlust optionaler Rez-Zustandskosten

`corpRezStateCostQuote` ergänzt den bestehenden aktuellen Zahlungsreceipt,
beispielsweise für Helix R-4 671. Die Engine verwendet die vorhandene
Ziel-Rezprojektion samt Derez- und Wartungsowner und quotiert alle Forts und
das öffentliche Runner-Rig neu. Die erklärte Grenze liegt nach Zustandskosten
und Ziel-Rez, vor Creditbezahlung und weiteren Antworten. Die separate
Zahlungsquote bleibt die finanzielle Autorität; gequotete spätere Einnahmen
finanzieren keinen früheren Preis. Verdeckte Runnerquellen, offene automatische
Gewinnantworten und unvollständige Zielprojektionen bleiben ausdrücklich
unbekannt. Nummerierte Angebote und öffentliche Ereignisse erhalten dieses
private Gegenmodell nicht.

Defense bewertet im selben bestehenden Schutzservice die aktuelle Änderung
der Zugriffswahrscheinlichkeit auf den übrigen Forts, gewichtet mit seiner
vorhandenen Expositionsbewertung. `compareExactIceRezRoutes` berücksichtigt
so den verlorenen Schutz vor Preis- und technischen Gleichständen. Die bereits
zugelassene gewöhnliche Geldroute erhält weiterhin die aktive Quelle und den
Spender. Ein späterer Runner-Run wird nicht als sicher behauptet.

`tests/maintenance-window/fort-strength-relay/donor-opportunity.native.test.ts`
prüft zwei gleich teure Spender mit und ohne Agenda-Schutz, vertauschte IDs,
Quellenabschaltung, vollständige Zahlung, Unknown, Bindungsdrift, Sichtbarkeit
und Replay durch den tatsächlichen Defense-Kopf. Die separate öffentliche
Ergebnisprojektion veröffentlicht Quelle, Spenderfort/-position, Derez,
Abschaltung, Rabatt und tatsächlichen Preis erst nach vollständiger Zahlung.
Die Zahlungsfortsetzung entfernt ihren veralteten Öffnungsmarker am Producer.
`apps/web/app/rez-state-cost-chronicle.test.tsx` verfolgt direkte und verzögerte
Zahlung in DE/EN/FR aus beiden Sichten bis zum sichtbaren Chronikeintrag.

### Vorbereitung normaler Wartung und Aufspürung

`corp.defend_servers` bewertet in `prepare_maintenance` die Entwicklung
oder den Rez einer Wartungsrücklage für überlastetes zentrales ICE mit
Creditverlust und Aufspürmodus. Der Vergleich mit direkter Wartung umfasst
Entwicklung, Rez, Wartung, verbleibende Aktionen, geschützte Credits und
einen optionalen Kartenzug, nach dem noch eine Karte in F&E bleiben muss.
Eine vorhandene nutzbare Rücklage geht einer zusätzlichen Entwicklung vor.
Bei einer Agenda im HQ kann dessen Wiederherstellung mit Kartenzug Vorrang
vor einer bloßen Suche nach ICE erhalten. Der tatsächliche Verteidigungsgewinn
wird am neuen Wartungsangebot erneut geprüft.

Die Aktionsdaten der KI erhalten Quelle, Definition und Fort der eingesetzten
Rücklage. Nur das gebundene Angebot darf den Kartenzug berücksichtigen.
Die Einkommensreparatur der Peilzentrale bleibt bei `corp.economy`.
Eine kostenlose Wartung mit sicherer Ziehmöglichkeit erhält dort nur bei
verbesserter Einkommensfunktion und verbleibender Aktion höhere Priorität.

Die Vorbereitung der Peilzentrale erfordert im offenen Aufspürprofil ein
aktives zentrales ICE mit passendem Modus und eine sichtbare Gegenstärke,
bei der der Bonus den Ausgang ändern kann. Das Budget berücksichtigt die
Vorbereitung des Runners. Der Konzern muss den Rez finanzieren können.
Spätere Einnahmen sind noch nicht verfügbar. Ob Argus überlastet und
die Peilzentrale ihren Bonus einsetzt, entscheiden weiterhin die jeweiligen
Angebote bei Begegnung und Aufspürbeginn.
`runtime/maintenance-strategy.native.test.ts` verfolgt die Vorbereitung
bis zur Zahlung und zur optionalen Ziehentscheidung.

`maintenanceIncomeRepairQuote` v2 ist ein seitengenerischer aktueller Enginebeleg
für Preis und wiederhergestellte unbedingte Aktions-Einkommensfunktion. Er trennt
die tatsächliche Aktionsquelle vom installierten Reparaturziel. Neben normaler
Wartung kann die Engine eine aktuelle einzelne `repair_maintained_cards`-
Handoperation mit ihrer echten Zahlung, Zielwirkung und Quellenentsorgung
quotieren. Beide Routen bleiben je Ziel und tatsächlicher Quelle gebunden;
auch ohne bezahlbare normale Wartung darf die echte Operation zugelassen sein. Der
bestehende Economy-Owner darf deren konkrete Verbesserung als normale
P5-Entwicklung aufnehmen. Er respektiert aktuelle Score-Reserven und vorhandene
Aktionskapazität. Reparatur erzeugt keine sofortigen Credits; weitere
Aktivierungen benötigen stets neue Engineangebote. Fehlende aktuelle Verbesserung,
Reserve oder nutzbare Aktionskapazität begründen nur die aktuelle Zurückstellung,
keinen behaupteten Nullwert für alle Zukunft.

Die Archives-Root-Rückgewinnung konsumiert weiterhin nur ihre ausdrücklich
modellierten Folgefunktionen: sofortigen garantierten positiven Geldertrag,
finanzierte endliche Stärkevorbereitung und den geschlossenen Pflichtzieh-
Recyclingbedarf. Automatisches oder wiederholbares Einkommen und gewöhnliches
HQ-Nachfüllen erzeugen dort noch keinen Vorbereitungswert. Die nach einer
manuellen Installation vorhandene Economy-/Handfunktion beweist deren
Anschluss an die Rückgewinnung nicht.

### Quellengebundener Encounter-Stärkeschutz

Wiederverwendbare Stärkeschübe mit anschließendem ICE-Verschleißmarker
verwenden denselben Defense-Owner und dieselben aktuellen Break-Quotes.
Die Engine bindet die erhaltene Quelle, die Nutzung je Run und den exakt
vorgemerkten Marker am Ziel-ICE; vollständige Quotes enthalten die
deklarierte `encounterEndCounter`-Folge statt eines erfundenen Selbsttrashs.
Bonusende und Verschleiß gehören zum selben Encounterabschluss; weitere
Begegnungen desselben ICE im Run sehen dessen bereits durch Verschleiß verringerte Stärke.
Installations-/Rezvorbereitung bleibt bedingt auf unverändertem sichtbarem
Board und Runnerbudget. Die Installation bleibt auf einen belegbaren lokalen
Ein-ICE-Pfad begrenzt. Ein tatsächlicher aktueller Approach kann dagegen das
exakt angegangene ICE eines mehrschichtigen oder zentralen Servers binden;
der aktuelle Engine-Austausch ersetzt dabei keine Prognose anderer Begegnungen.
Der aktuelle Schub wird für einen neu verhinderten
bezahlbaren Break eingesetzt, nicht pauschal wegen seines Creditpreises null.

Die lokale Vorbereitung erlaubt auch gemischte feste ICE-Pakete mit
gewöhnlichen zusätzlichen Subroutinen. Der Break-Stopp vergleicht nur die
wirklichen harten End-the-Run-Routinen; andere Routinen werden nicht zu
Pflichtbreaks erklärt. Unveränderte feste eigene ICE-Geometrie ist zulässig.
Andere optionale eigene Encounter-Erweiterungen bleiben im bedingten
Vorbereitungszweig abgelehnt und werden in ihrem echten späteren Fenster neu
bewertet. Maultiers optionale Zusatzroutine wird dadurch nicht vorweggenommen.
Zufallsstärke, zusätzliche unaufgelöste Pflichtwirkungen und bedingte Trace-
oder Encounter-Pakete behalten eine explizit unvollständige Quote.
`encounter-strength-preparation.native.test.ts` prüft Der Zöllner und Maultier
mit tatsächlich passendem Breaker und beidseits der Finanzierungsgrenze:
freie Installations-, Rez- und Aktivierungswahl, kontrollierte gegnerische
Fortsetzung, echte Runbeendigung, späteren Verschleiß und Replay.

Die optionale eigene Begegnungsstärke mit verzögertem Verschleiß verwendet
denselben Vergleich in `assessEncounterStrengthExchange`.
`encounter-augmentation.ts` bindet die öffentliche Entscheidung an
`resolve_encounter_augmentation` des bestehenden Defense-Plans. Die Engine
projiziert beide echten Choice-Optionen in privaten Zustandsklonen; Quelle,
Capability, Fort, ICE, Run, StateVersion und Verschleißfolge bleiben gebunden.
`beforeChoice` bindet das aktuelle Board. `before` und `after` vergleichen
Ablehnung und Annahme nach den jeweiligen Pflichtfolgen: bedingte letzte
Agenda-Subroutinen zählen in beiden Optionen, nicht nur nach Annahme. Der
Defense-Owner verwendet diese Engine-Zahlungsfakten ohne eigene Regelrechnung.
Die native Annahme beziehungsweise Ablehnung mit gewerteten Agenden ist in
`tests/maintenance-window/running-on-borrowed-time/ai.native.test.ts` belegt.
Die Zahlungsfakten für Dr. Dreffs temporäres ICE tragen ausdrücklich
`temporary_encounter` und den Run statt einer fingierten Installation.
Der Resolver überträgt ausschließlich die bereits ausgewählte Option.
Native Annahme, Ablehnung bei bereits unmöglichem beziehungsweise weiter
bezahlbarem Break, temporäre Begegnung, Ownership und Replay stehen in
`tests/maintenance-window/sheet-pile/ai.native.test.ts`.

`ice-counter-repair.ts` bewertet innerhalb desselben Owners die tatsächliche
Markerentfernung: örtlich durch ein gerezztes Upgrade oder fortübergreifend
durch eine Agenda im eigenen Punktebereich beziehungsweise eine aktive gerezzte
Node. `visible-ice-counter-repair-quote.ts` projiziert die ganze Auswahl einmal
mit dem Engine-Effektresolver und bindet je Ziel Quelle, Fähigkeit, Fort,
Markerzahl, gemeinsame Kosten und StateVersion. Ein deklariertes Zielpaar
behält beide Zielinstanzen in seiner Routenidentität und bezahlt nur einmal.
Beide Quotes passieren den AI-DTO-Vertrag; fehlende oder abweichende zweite
Bindungen scheitern geschlossen. Die Bewertung summiert bedingte Schutzchancen,
nicht einen garantierten Creditpreis eines zukünftigen Runs. Unbewertbare oder
nutzlose Zusatzziele werden nicht als kostenlose Verbesserung ergänzt;
Einzelzielrouten bleiben verfügbar. Der native Nachweis für die gebundene
Doppelreparatur steht in `tests/maintenance-window/mara-voss/ai.native.test.ts`. Der Step `repair_ice_counters`
revalidiert diese Fakten und die aktuellen Score-/Zentralreserven vor der
Routenwahl. Reparatur erhält P2 nur bei bedingtem Break-Stopp zum Schutz
einer sichtbaren gegnerischen Gewinnagenda, sonst P5. Kleine Zugewinne,
bereits verweigerte Breaks, fehlende ETRs, leere Remotes und unbewertbare
inaktive Ziele werden ausdrücklich aufgeschoben. Diese Entscheidung
behauptet keinen Wert null für spätere Runs. Native Nachweise stehen in
`current-encounter-strength.native.test.ts` und
`encounter-strength-preparation.native.test.ts`. Die Vorher-/Nachhervergleiche
verwenden jeweils ihre eigene tatsächliche ETR-Anzahl: Entfernter Verschleiß
kann zugleich Stärke zurückgeben und den nächsten bedingten Agenda-Beitrag
entfernen. Die Quote darf diesen Verlust nicht als zusätzlichen Schutz zählen.
`tests/maintenance-window/running-on-borrowed-time/ai.native.test.ts` belegt
die native Reparaturroute und die unveränderte Maultier-Choice mit anschließendem
Agenda-Beitrag, jeweils mit Plan-, Step-, StateVersion- und Replay-Bindung.

Der normale Defense-Encounter-Owner konsumiert auch
`ice_strength_protection` im vorhandenen vollständigen Vorher-/Nachherreceipt.
Die aktuelle Bewertung verwendet dieselben sichtbaren Breaker-Austausch- und
Denialdienste wie ein bezahlter Stärkeschritt. Aktivierungsfähigkeit wird am
wirklichen Encounterbeginn an Quelle, Definition, Fort und Ziel gebunden und
nach Corp-Pass beziehungsweise der ersten Runner-Encounteraktion geschlossen.
Der Effekt entfernt keine gespeicherten Senkungen, sondern maskiert ausschließlich
negative Beiträge mit tatsächlicher Runnerquelle bis Encounterende. Positive
Beiträge, Corpbeiträge und nicht als Runner verursacht belegte Werte bleiben
bestehen. Spätere gegnerische Reduktionsentscheidungen sind kein garantierter
Denial und keine erfundene Zusatzwertquelle.

### Offener Vorbereitungspfad für globale ICE-Zählerreparatur

Die aktive `remove_all_counters_from_own_ice`-Reparatur ist im Defense-Owner
angebunden. Ihr aktueller Leser `assessIceCounterRepair` beginnt jedoch erst
bei `activated_card_ability`. Für eine zu installierende oder erst zu rezzende
Quelle entsteht daraus noch kein gebundener Vorbereitungskopf.
Die bestehende globale Asset-Vorbereitung erwartet einen passiven
`rez_support_visible_installed_ice`-Zweck; sie deckt die aktive
Zählerreparatur nicht ab. Das generierte Reparatur-Effektprofil allein
schließt diesen Plananschluss nicht.

Der native Gegenfall mit zwei normalen 45-Karten-Decks hält Mara Voss 708 in
HQ. Ein bekanntes gerezztes ICE 491 mit drei Verschleißmarkern und zusätzlicher
Stärke liegt auf HQ; der Runner hat einen sichtbaren Breaker 248 und drei Credits.
Die aktive Reparatur verhindert dessen bisher bezahlbaren Break. Bei 20
Korpcredits und drei Aktionen sind Installation, Rez und einmalige Reparatur
finanziert. Dennoch erhalten die Installationsangebote
`corp_card_action_has_no_exact_parent_need`; nach einer regulären nativen
Installation erhält das Rezangebot
`corp_root_rez_has_no_exact_engine_certified_economy_or_defense_route`.
Erst nach dem regulären nativen Rez wählt `corp.defend_servers` die
Reparatur und führt sie erfolgreich aus. Die gesamte manuell vorbereitete
Linie ist mit Replay/StateHash geprüft. Die vorhandenen Kartentests unter
`tests/maintenance-window/mara-voss/` beginnen für die KI-Reparatur mit
bereits aktiver Quelle.

Der Ursachen-Fix erweitert die vorhandene Defense-Vorbereitung um bedingte
ICE-Zählerreparatur: aktuelle Installations-/Rez-Zahlung und einmalige spätere
Aktivierung vollständig quotieren, bekannte relevante Empfänger mit demselben
Counter-/Effektowner neu ableiten und die vorhandene Reparaturbewertung samt
Score-/Zentralreserven weiterverwenden. Zielpaare, Fortgeltung, Quelle,
Capability, Angebotsversion und Zeithorizont bleiben gebunden. Die aktuelle
Freischaltung wird nicht durch fingierte spätere LegalActions ersetzt.
Native Nachweise müssen bereits in HQ und mit installierter ungerezzter Quelle
beginnen; ein fertiges Reparaturangebot ist dafür allein kein Nachweis.

### Schutzvergleich bei Runbeginn-Stärkeübertragung

`game/view/corp-run-start-option-quote.ts` führt den tatsächlichen
`resolveRunStartIceStrength`-Übergang auf einem Klon aus. Die aktuelle Quote
bindet Action, Choice, Option, Run, StateVersion, Quelle, vollständige Ziele
und Betrag. Der gemeinsame `corpBoardRunProjection`-Produzent rechnet alle
sichtbaren ICE und das Rig vor und nach den Kosten neu; auch Rez-Zustandskosten
verwenden ihn. Beide Anschlüsse teilen denselben positiven DTO-Validator.
Unbewiesene Runner-Sichtbarkeit und unterbrochene automatische Gewinne
beenden die Quote mit einem ausdrücklichen unbekannten Ergebnis.

`corp.defend_servers` vergleicht die gebundenen Brettfakten durch die gemeinsame
Schutzbewertung. Ein bekannt verschlechterter Stopp wird nicht für einen
bloßen Stärkebonus aufgegeben. Bei gleicher Zugriffschance zählt der wirkliche
Preisunterschied des gesamten Pfads. Unveränderte unbeteiligte Forts erzeugen
keinen Zustandskostenverlust. Eine ungelöste künftige Rezverzweigung oder
andere unvollständige veränderte Fakten werden nicht als null Kosten oder
sicherer Stopp behandelt. Pass bleibt die echte bewertete Engineoption.
Eine überlastete Quelle mit gültigem leerem Engine-Subroutinenpaket erhält
keine gedruckte Runende-Subroutine aus der Katalogrolle zurück.

`run-start-state-cost.native.test.ts` sichert den verlorenen unbrechbaren Wall
bei drei Code Gates, einen wirklich nützlichen finanzierten Wall-Schub, eine
schädliche Einziele-Übertragung und einen anderen deklarierten Bonus ab.
Die Gegenzweige reichen bis zum Runstopp beziehungsweise erfolgreichen Zugriff
und bestehen Replay/StateHash. Drift, Unknown, ein unbeteiligtes unbekanntes
Fort, DTO und die Trennung von privaten Quotes, nummerierten Angeboten und
öffentlichen Ereignissen sind ebenfalls geprüft. Die ursprünglichen Fälle
ohne sichtbaren Breakpreisnutzen erwarten nun den fachlich korrekten Pass.

### Aufbaupfad für bedingtes Zugbeginn-Einkommen

Der gemeinsame `corpStartCreditProfile` liest feste öffentliche
Lifecycle-Creditgewinne aus neutralen mechanischen Feldern. Unbedingte und
örtlich bedingte Summanden behalten ihre eigenen Beträge; unbekannte oder
gemischte nicht geschlossene Wirkungen erhalten kein Teilprofil.
`card-spec-ai-hint-compiler.ts` erzeugt für die örtliche historische Bedingung
`conditional_start_of_turn_economy` mit Betrag und `incomeCondition`.
Das normale generierte Hintartefakt und die gemeinsamen Aktionssemantikprofile
tragen diese Fakten bis zum vorhandenen Economy-Owner.

`game/view/corp-start-income-quote.ts` verwendet denselben Profilproduzenten
und den tatsächlichen Runhistorienowner. Die Corp-private Quote bindet Quelle,
Fort und StateVersion und nennt ausschließlich den historisch fälligen
Basisbetrag vor Gewinnmodifikatoren. Runner-Views und nummerierte Angebote
erhalten sie nicht. Fehlende oder veränderte Bindungen scheitern sichtbar.
Sie prognostiziert keinen neuen Runnerzug und ist kein liquider Creditbestand.

Economy bewertet Installation und Rez als reguläre Aufbaukampagne über die
vorhandene Fortschutz-/Payback-Bewertung. Die normale Dreizughorizont-Grenze,
Setupkosten, Aktionsaufwand und fremde Finanzierungsreserven bleiben wirksam.
Eine tatsächlich aktuelle Startposition kann ihren Engine-gebundenen ersten
Basisbetrag getrennt von den späteren bedingten Zahlungen einsetzen; Mengen
und Ertragswerte bleiben konsistent, auch wenn dieser erste Betrag null ist.
Künftige Einnahmen bezahlen keine heutigen Setupkosten. Die Medium-Evidence
in der CardSpec beschreibt diesen bedingten Aufbau, keine unbedingte Garantie.

`conditional-start-income.native.test.ts` beginnt bereits in HQ, prüft die
wirkliche Installation, den Economy-Rez und die spätere native Gutschrift.
Weitere Fälle unterscheiden die Zeit vor dem ersten Runnerzug, keinen Erfolg,
örtlichen Erfolg und Erfolg anderswo. Historische Eligibility bleibt dabei
von der nach neuem ICE-Aufbau bewerteten künftigen Investition getrennt.
Unfinanzierter und ungeschützter Aufbau, andere Beträge im Compiler,
Semantik, DTO, ungültige Quotes und Hidden-Info-Grenzen sind abgesichert.
`corp-start-credit-profile.test.ts` prüft unabhängige und gemischte Summanden;
`economy-asset-payback.test.ts` trennt aktuelle null/positive Starts vom
begrenzten folgenden Ertrag. Der tatsächliche Zugbeginn wird weiterhin vom
vorhandenen kostenlosen Reihenfolge-Resolver abgewickelt.

Die Trash-Fixture von `cycles-for-lease/engine.test.ts` entfernt ihre Quelle
über `removeFromAllZones` und erhält damit keinen verwaisten
Installationsreceipt. Der echte nächste Zugabschluss zahlt der entfernten
Quelle nichts aus und bleibt mit Replay/StateHash gültig.

### Aufrufzuordnung gemischter Zugriffs- und Ziehfähigkeiten

Dispositionen aktivierter Fähigkeiten verwenden die auf den aktuellen
kanonischen Aufruf gebundenen Effekte. Zugriffsschaden derselben Karte ist
Kartenzusammenhang und macht eine unabhängige Ziehaktivierung nicht zu einer
Punish-Route. Installations- und Rezvorbereitung dürfen weiterhin das gesamte
Funktionsprofil berücksichtigen; eine aktivierte Damage-/Tag-/Trace-Fähigkeit
behält ihren Punish-Auftrag und ihre Quoteanforderungen.

Reine aktivierte Korp-Ziehaufrufe mit Aktions-, Credit-, Quellenverbrauchs-
oder Wartungskosten verwenden den bestehenden aktivierten Kostenowner auf
einer isolierten Kopie. Ein injizierter Engine-Port verbindet das Ergebnis
mit dem gemeinsamen Zieh-/Zonenproduzenten. Die `corpActivatedDrawQuote`
bindet aktuelle Fähigkeit, Action, Version, tatsächliche Zahlung,
Quellenverbrauch und Handgrenze nach Kosten. Die gemeinsame Zonenquote
unterscheidet eine aus HQ verbrauchte Operation von einer installierten
Quelle; sie enthält Ziehersatz, Bruttobedarf, Nettoverbrauch und den
unabhängigen Bruttobedarf des nächsten Pflichtziehens einschließlich Viren.
Eine offene Kostenreaktion ist ausdrücklich unbekannt und darf auch in der
gemeinsamen Zulassung nicht durch nominelle Draw-Zahlen ersetzt werden.

`corp.hand_and_agenda_management` verwendet diese Fakten im vorhandenen
Hand-/Archives-Bewertungsweg. Aktuelles dünnes HQ, positiver passender
Handzuwachs, vollständige Kosten und Pflichtziehreserve entscheiden über den
aktuellen Kopf. Quellenverbrauch benötigt einen Mehrertrag gegenüber der
normalen Ziehaktion und behält einen Erhaltungsverlust im Vergleich. Bereits
für eine bezahlbare Ambush-Linie gebundene Quellen werden nicht für freiwilligen
Nachschub verbraucht. Neue private Informationen und Ersatzwahlen bleiben
Beobachtungsgrenzen; der bestehende Handowner übernimmt ihre tatsächliche Wahl.

`runtime/sealed-shipment.native.test.ts` sichert Zugriff und unabhängige
Ziehaktivierung derselben Karte. Sie prüft außerdem bestehende reine
Ziehaufrufer mit zwei Karten und null/einem Credit, Erhalt oder Trash der
Quelle, ausreichenden und zu kleinen Stapel, Handkapazität, Ambush-Bindung,
Ziehersatz und Pflichtbruttoreserve. Der nativ ausgewählte Handkopf reicht
über die echte Ersatzwahl bis zum Ergebnis und Replay/StateHash. Private
Quotes werden positiv durch den DTO-Leser übernommen und aus nummerierten
Matchangeboten entfernt. Der allgemeine Dispositionstest hält eine echte
Tag-Fähigkeit weiterhin im Punish-Owner.

### Gebundener Grip-Tausch nach erfolgreichem Run

Defense beurteilt das optionale native Fenster für den Grip-Tausch vor dem
Zugriff. Die Wirkung ändert weder die Zahl der Handkarten noch verhindert sie
den Zugriff. Entscheidend für einen Einsatz ist eine unmittelbar belegte
eigene Sichtung einer vorbereiteten Hand, nicht verdeckte Runner-Information
oder eine vermutete bessere Ziehung. Ohne aktuellen Beleg einer Störung wird
die ausdrückliche Verzichtsoption gewählt. Das ist keine Auffangaktion bei
fehlenden Regeln: Fenster, Quelle, Run, Variante, Action und StateVersion
müssen vollständig und aktuell gebunden sein. Nach einer zwischenzeitlichen
Änderung oder einem bereits ausgeführten Tausch wird kein alter Handbeleg
wiederverwendet.

Die beste bezahlte ETR-Variante einer variabel rezzbaren installierten
ICE-Schicht verwendet bei bedingter Brecherstärke die native Projektion dieser
einen bezahlten Variante. Ohne den passenden Frische-, ICE- und Rig-Nachweis
bleibt ihre Wirkung unbekannt. Die Projektion behauptet keine beliebige
andere Rez-Variante oder eine bereits finanzierte Zahlung.

### Zugabschluss und auslaufende Einbauaktionen

Die [gemeinsame Auskunft](../../../packages/ai/src/plans/corp-turn-completion.ts)
zählt Angebote ohne Klickkosten getrennt nach Wertung, Aktivierung,
Kartenwirkung mit Zugende und weiteren Aktionen. Mehrere Zielvarianten
derselben Agenda zählen einzeln. Für das reguläre Ende gilt ausschließlich
`end_turn` aus `game_rule`. Das gilt auch beim Vergleich mit Warten in
Verteidigung, Wertung und Handplanung, unabhängig von der Angebotsreihenfolge.

Oldboy und Maestro benötigen die ausdrückliche Ablehnung der übrigen
Angebote durch die Fachmodule. Das [Abschlussmodul](../../../packages/ai/src/plans/turn-completion-plan-module.ts)
behält die Priorität P6. Reguläres Ende, Übergabe der Einbaupriorität und
Aufgabe gebundener Einbauaktionen sind [getrennte Entscheidungen](planning-architecture.md#17-endturn-vertrag).
Maestros allgemeiner Ausführer darf keine davon übernehmen. Für einen
Verzicht zählt der Verlust aller verbleibenden gebundenen Klicks,
auch wenn der Listenpreis null ist.

Nennt die Verteidigung einen ICE-Einbau nur als Finanzierungsziel, prüft
die [Zuordnung](../../../packages/ai/src/plans/corp-action-disposition-contributors.ts)
den tatsächlich verfügbaren Schritt. Ein zulässiger vorbereitender Einbau,
ein begründeter Bluff oder eine andere ausführbare Nutzung bleiben erhalten.
Sonst erreicht die ausdrückliche Ablehnung wegen fehlender Finanzierung
das Abschlussmodul. Eine offene Beurteilung erlaubt keinen Verzicht.

[Nachweis mit beiden Bots](../../../packages/ai/src/simulation/meister-turn-completion.native.test.ts)
· [Vorschau und Bestätigung](turn-campaign-planner.md#75-zugabschluss)

### Wertungsgebundener Fortstärkekauf am Zugende

Ein Engine-Angebot für den Fortstärkekauf aus einer gewerteten Agenda
ist eine exakte Defense-Kartenaktion und kein Standard-Zugabschluss,
auch wenn beide nativ `end_turn` heißen. Der aktuelle Angebotsbeleg
bindet gewertete Quelle, gewähltes Fort, tatsächlichen Preis, Bonus
und nächsten Runnerzug. Bei einem aktuell leeren Fort und einem
Preis von null beweist `corp.defend_servers` fehlenden unmittelbaren
Schutzgewinn. Damit kann der normale, separat zertifizierte Zugabschluss
ohne Kauf offenbleiben. Bezahlte oder nicht belegte Varianten erhalten
diese Disposition nicht.

Bei einem nichtleeren Fort wird der Kauf bis zur ausgeschöpften normalen
Klickkapazität zurückgestellt. Defense vergleicht dann den nativen, sofortigen
Beginn des nächsten Runnerzugs nach normalem Zugabschluss und nach Kauf.
Die Zugplanung prüft zuerst die Finanzierbarkeit des Kaufs. Als Endguthaben
übernimmt sie anschließend den vollständigen Engine-Wert des konkreten
Kaufwegs einschließlich fälliger Zahlungen. Dieser Nachweis gilt nur für den
aktuellen Einstieg und trägt kein Zertifikat des regulären Zugendes.
Die gebundene ICE-Reihenfolge, der Schutzgegenstand, die aktuelle Runner-
Ausrüstung, das bezahlte Budget und freie bzw. eingeschränkte Credits bleiben
Teil der Prüfung. Höchstens eine zusätzlich zu rezzende ICE-Schicht wird
berücksichtigt: Beide Versionen brauchen dieselbe gebundene, feste und
bezahlbare Engine-Rez-Quote und den jeweiligen exakten Nach-Rez-Pfad. Bei
fehlender Pfaddeckung, nichtfinanzierbarem Rez, höher priorisierten Reserven
oder keinem belegbaren zusätzlichen Zugangshindernis gibt der Fachplan
bewusst kein Geld aus. Eine bezahlte Variante wird ausschließlich als
Defense-Plan ausgeführt; die normale Engine-Variante bleibt unangetastet.
