# Wie die Corporation zu ihrem Zug kommt

Die Diagnose erklärt im privaten Simulator den [vorhandenen
Planvergleich](corp-plan-decisions.md#deterministische-bewertung-im-simulator).
Sie ist optional. Der Planer, der Bewertungsaufruf und die Engine behalten
ihre bisherigen Aufgaben. Die Gewichte bleiben gleich.

## Einen Vergleich lesen

Die Aktion ist der nullbasierte Index im gesamten Spiel. Die Nummer eines
Wegs gilt jeweils nur für diese Aktion. Ein Wirtschaftsschritt kann einer
Wertung dienen. Umgekehrt kann eine legale Aktion für ein Projekt entfallen
und für ein anderes verfügbar bleiben. Darum immer Ziel, Ort, Ausführer
und ersten Befehl zusammen lesen.

| Frage | Beleg in `Entscheidungen.json` |
| --- | --- |
| Was konnte die Corp tun? | `observation.legal` mit Aktions-ID, Typ, Ort und gegebenenfalls dem bekannten Titel aus HQ. Das sind einzelne Befehle. |
| Was haben die Fachmodule verworfen oder aufgeschoben? | `proposals` verbindet die fachlichen Angebote mit Bedarf, Agenda, Fort, Kosten, Bedingung, Risiko und Ausschlussgrund. `observation.ownerDecisions` ergänzt z. B. Ortswahl für Fallen, Kampagnen, Ziehen, Virusdruck und den Vergleich eines Einbaus mit Warten in HQ. `observation.admission.excluded` enthält die Ablehnungen der zuständigen Module. |
| Was hat die Suche erreicht? | `decision.origins` zählt für die zehn Rollen Pläne, verfügbare Pläne, Wege, erste Schritte, die Bündelung und die Abgabe als Ausführer oder Begünstigter. `observation.admission.plans` ordnet Blockaden, Elternbedarf und Aktions-IDs zu. Zusätzliche Verteidigungsvarianten erscheinen getrennt in `candidates` oder `observation.missedDefense`. |
| Was wurde zusammengelegt? | `candidates` zeigt den Auftrag samt Zweck, Ausführer und Ergebnis. `into` verweist auf den beibehaltenen Kandidaten. Ein gleicher erster Befehl kann zwei unterschiedliche Absichten bündeln. `equivalent_facts` bedeutet Gleichheit der verwendeten Vergleichsmerkmale. |
| Warum hat der Weg P1, P2 oder P3? | `priorities` bindet den [Fachgrund](../../../packages/ai/src/simulation/corp-priority-explanation.ts) an Kandidat, Auftrag, Bedarf und Aktion. `executed` bestätigt die direkte Ausführung dieses Angebots. |
| Wer gab die erste Präferenz vor? | Die reguläre Restzugsuche liefert `decision.reference`. `observation.lines` enthält für den ersten berücksichtigten Weg je Kandidat Priorität, Pflichten, Präferenz, Beiträge und Suchwert. Dieser Suchwert und die spätere Stellungsbewertung haben unterschiedliche Skalen. |
| Wurde bewertet? | `decision.block` nennt z. B. einen Vorrang, einen laufenden Auftrag oder ein einziges verbleibendes Angebot. `evaluated` zeigt, ob tatsächlich Werte vorliegen. Beim Planvergleich kann ein Aufruf ohne Werte enden. Dann nennt `competition.reason` die Ursache. Ein reines Engine-Fenster kann ohne Planvergleich bleiben. |
| Wo endet die Vorschau? | `observation.previews` verknüpft Wegnummer, Folge, Quellen und Orte der Anschlüsse mit ihrem Prüfgrund. Bei `value: null` trennt `visit` unbekannte Ergebnisse von unbesuchten Wegen. [Suchbudget je Einstieg](#wie-die-24-schritte-verteilt-sind) in `decision.coverage`. `preferred` gilt zum Zeitpunkt des Besuchs. Die übernommene Folge steht in `decision.options[].projected`. |
| Wie kam der Wert zustande? | Je Weg zeigen `before`, `after`, `cost` und `income` die verfügbaren Merkmale. `contributions` zerlegt den deterministischen Wert. `adjustment` ist die Differenz zum tatsächlich verwendeten Wert eines ggf. anderen Bewerters. `behind` misst den Abstand zur Spitze. `changes` vergleicht die Beiträge der endgültigen Wahl mit der Vorauswahl. |
| Was wurde wirklich getan? | `reviews` verbindet die spätere Prüfung mit dem Ursprungsindex. `execution` enthält die bestätigte Auflösung, die Aktion und den Zustandshash danach. Bei einem bereits gebundenen Befehl kann die erneute Suche eine andere Vorauswahl liefern. |

Beim Planvergleich von Maestro liefert `decision.competition` die
ursprüngliche Abrechnung. `scope` unterscheidet vollständig bewertete
Angebote (`complete`), eine Teilbewertung (`partial`) und einen offenen
Vergleich ohne Preise (`open`). `rows[].index` bleibt der Platz im
ursprünglichen Angebot. Die Wertanteile stehen in `rows[].components`.
Für eine unbekannte Ziehung in `hidden` bleiben der Wert und der Abstand
zur Spitze leer. Die bekannten Pläne können trotzdem wechseln.

Für einen Wechsel ohne bepreiste Referenz prüft die
[Aufzeichnung](../../../packages/ai/src/simulation/corp-strategy-recorder.ts)
denselben [Nachweis](../../../packages/ai/src/simulation/corp-plan-comparison-explanation.ts)
wie die Erklärung. Dazu gehören die Schätzung des gehaltenen Nachzugs,
eine geschützte Wertung anstelle einer Suche (`scoreOverSearch`) oder
der geprüfte Schutznachzug für eine Zentrale (`measuredSearch`). Eine
vorhandene Schätzung allein erteilt keine Wechselerlaubnis. Das gilt
auch ohne zusätzliche Entscheidungsdetails.

`kind` beschreibt die Ausführung. Auch eine Ausführung als `priority`
oder `committed` kann aus einem freien Vergleich stammen. Maßgeblich sind
die tatsächliche Sperre, der Vergleich und die gewählte Bindung samt
ausführendem Modul, Empfänger, Bedarf, Aktion, Schritt und Aufruf. Bei
ICE müssen die konkrete Karte und das Fort passen. Die Belege für eine
eigenständige Alternative stammen aus deren eigenem Verteidigungsauftrag.
Ein weiterer Auftrag für denselben Befehl erhält dadurch keine eigene
Ausführung. `hqTransfer` kann eine andere Option im Feld kennzeichnen.
Nur ein tatsächlich gewählter Transfer braucht die zugehörige gesicherte
Übergabe. Ein bloßer P3-Rang entscheidet diese Frage nicht.

Am letzten Klick kann der Vergleich mit `basis: "agenda"` bereits
entscheiden. Er belegt die freien Angebote mit `actionReviews` und dem
konkreten Preis der Agenda. Das Merkmal `independentComparison` gehört
zur Aufzeichnung der mehrstufigen Suche. Es kann hier fehlen. Für einen
Wechsel müssen die tatsächliche Bindung, die Preise des bisherigen und
des gewählten Weges sowie die Wechselprüfung einschließlich ihres
Risikobelegs übereinstimmen. Das gilt auch bei direkter P3-Ausführung
und ohne gesonderte Entscheidungsdetails.

Bei einem [Vergleich gleich bewerteter Agendaeinbauten](corp-plan-contracts.md#freie-wahl-bei-gleichen-zugwerten)
über der bisherigen Empfehlung nennt `tieBreak.linearLeaders` die
zugelassenen Befehle. Bei `funded_turn` dokumentiert `tieBreak.installRisk`
die Prüfung des ausgewählten Einbaus gegen die Empfehlung. Der
abschließende Beleg `risk` berücksichtigt zusätzlich die besten Haltewege
derselben Kopie. Daher können sich die Vergleichsindizes und die Gründe
unterscheiden. Beide Belege gehören zur gleichen Auswahl. Die Kennzeichnung
`protected: false` bleibt erhalten.

`leaders` nennt die Spitze nach einer gegebenenfalls gesondert belegten
Entscheidung zwischen gleich bewerteten ICE an einer Zentrale.
`selected` nennt die tatsächlich
gewählte Alternative. Bei Gleichstand, einer gesperrten Änderung oder
offener Referenz bleibt die Vorauswahl bestehen. `competition.execution`
zeigt, wie viele Schritte der ausgewählten bewerteten Folge die Engine
bestätigt hat. `preview` verweist auf den Eintrag in
`observation.previews` mit demselben nullbasierten Index wie die
Agendenliste. `followUps` bewahrt die zugehörigen Quellen und
Orte. Endet die Aufzeichnung nach dem bestätigten Anfang, steht dort
`prefix`. Bei einem abweichenden nächsten Schritt steht dort `replanned`. Für einen Gleichstand gibt es
keinen solchen Folgeauftrag. Die ausgeführte Aktion steht immer unter
`execution` am Fenster. Die [nativen Beispiele](../../../packages/ai/src/simulation/corp-maestro-explanation.native.test.ts)
prüfen unter anderem den Wechsel von Platz 1 auf 3 bei offenem Platz 0.

Die Vorschau bei zwei Klicks kann eine ICE-Zielwahl vorbereiten, ohne
dass die Verteidigung den engeren Vergleich erreicht. Dann belegt
`observation.icePriority` die ursprünglichen Aktionen, das Projekt und
den Bedarf. `procedure` lautet `ice_priority`. Der reguläre Vorrang
bleibt bestehen. Sobald der Vergleich einen Preis oder ein offenes
Ergebnis liefert, verlangt die Diagnose den tatsächlichen Nachweis.
Geht er verloren, scheitert auch der Kontrolllauf.

Im freien strategischen Vergleich kann der gewählte Zweig einen anderen
Einbau derselben ICE-Kopie enthalten. Die ursprüngliche Defense-Empfehlung
bleibt als `observation.iceRecommendation` mit eigener Folge erhalten.
Der Aufzeichner prüft ihren Ergebnisbeleg gegen den ausstellenden Vergleich
und die aktuelle Aktions-, Projekt-, Bedarfs- und Versionsbindung.
Die strategische Wahl und ihre Ausführung behalten ihren eigenen Beleg.
Bei abweichendem Einbau lautet der Ausführungsstatus der Empfehlung
`other_plan`. Eine Empfehlung belegt keine tatsächlich gespielte Folge.
Fehlende oder fremde Ergebnisse bleiben Diagnosefehler.

Bei zwei Klicks kann die Verteidigung dasselbe ICE für die Zentrale
und für einen Wertungsplan am Außenfort prüfen. Dann beschreibt
`iceDestination` die Zielwahl, `decision` bleibt leer.
`result.target` bezeichnet die geprüfte Zentrale, `target` den gewählten
Ort und `appliedTarget` den Einbauort dieser ICE-Kopie. Ein offener
Vergleich gibt kein Ziel vor. `next` zeigt den unmittelbar anschließenden
Corp-Schritt im selben Zug, sofern die Folge so weit gespielt wurde.

| `iceDestination.execution` | Aussage |
| --- | --- |
| `abstained` | Der Zielvergleich blieb offen. |
| `other_plan` | Die Corp führte den vorgeschlagenen ersten Schritt nicht direkt aus. |
| `first_only` | Der Lauf endete mit dem ICE-Einbau. |
| `replanned` | Die Partie ging weiter und der anschließende Befehl bestätigte die vorgesehene Folge nicht. |
| `confirmed` | Beide Befehle wurden mit der richtigen Quelle am vorgesehenen Ort ausgeführt. |

Beim Vergleich einer Hilfskarte für die Wertung zeigt das Angebot das
Ziel der Agenda. Der Befehl nennt den tatsächlichen Einbauort der
Hilfskarte. Das können verschiedene Forts sein. Der Bericht ordnet
die Vorbereitung durch die Handplanung dem endgültigen Wertungsprojekt
zu. Bei einer Einnahmequelle belegt der zugelassene Finanzierungsauftrag,
welcher Plan und welcher Bedarf den Einbau veranlassen. Für beide Wege
prüft der Bericht Version, Quelle und Einbauort am erfassten Aktionsangebot.

Eine neue Regelentscheidung zwischen den Klicks unterbricht die Bestätigung.
Für die Prüfung zählt der nächste echte Befehl mit passender Version und
frischer legaler Aktion. Interne Schritte der Engine bleiben unsichtbar.
Ein zufallsabhängiger Einbau allein belegt keine Zielwahl.

Die Beobachtung erfasst angebotene und geprüfte Varianten an diesen
Übergängen. Sie kann weder unbesuchte Kombinationen bewerten noch interne
Überlegungen rekonstruieren, für die ein Modul kein Signal erzeugt hat.
Ausschlusszeilen sind keine Zahl einmaliger, spielbarer Alternativen.

**Wertungsfort** trennt die Ortswahl von der Auswahl unter mehreren
Wertungsprojekten am selben Ort. Der Projektname kann das ursprüngliche
Einbauziel enthalten. Der Ort in der ersten Spalte gilt für die aktuelle
Entscheidung. Die Auswahl des Forts belegt weder einen Einbau noch einen
erfolgreichen Schutz. Der Bericht ordnet ein Angebot nur über Fort,
Elternplan, Projekt und Bedarf zu. Bei einem ICE zeigt die Nummer des
Vorschlags auf denselben Auftrag unter **Schutz durch ICE**. Eine fehlende
Zuordnung allein lässt die Verfügbarkeit einer passenden Aktion offen.
Bei angefordertem Schutz zeigen die legalen ICE-Befehle, ob überhaupt
ein Einbau am Ziel angeboten war. Die Tabelle zum ICE-Schutz trennt
das allgemeine Urteil von der Bindung der Vorbereitung. Ein Geldangebot
kann diese Bindung verhindern. Die Vorbereitung für eine Wertung und
ein eigener Auftrag des Fortplans bleiben auch am selben Ort getrennt.
Ein Finanzierungsbedarf ist keine Aufforderung zum ICE-Einbau.

**Sofortige Einnahmen** verbindet eigenständige Geldangebote mit ihrem
Wirtschaftsplan. Das Netto des Angebots und der gebundene Geldeingang
können sich etwa durch Pfändung unterscheiden. Eine fehlende Prognose
erhält keinen errechneten Ersatz. Bei Grundgeld für verbleibende Klicks
gibt es keine Zusage, eine bestimmte Zielsumme zu erreichen. Ein unter
anderem Auftrag ausgeführter Befehl bleibt diesem Auftrag zugeordnet.
Die Ausführung, eine unterlegene Alternative im Vergleich und ein
Ausschluss wegen anderer Priorität werden separat gezeigt.

`incomeChecks` hält den ersten Ausschluss vor einem eigenständigen
Angebot für eine Geldoperation oder eine Entnahme fest. Ein solcher
Befehl kann weiterhin einem anderen Auftrag dienen. Der ausgewiesene
Ertrag ist an die ursprüngliche Auskunft gebunden. Bei bedingten
Einnahmen nennt der Bericht die früheste auslösende Gelegenheit.
Für eine Pflichtzahlung am Zugende zählt nur freies Guthaben.
Die daneben ausgewiesene freiwillige Schutzreserve ist kein fälliger
Betrag. Ohne belegte Pflicht bleibt `payment` leer.

Der Abschnitt **Investitionen in Geldquellen** beschreibt die im
Hauptaktionsfenster geprüften direkten Einbauten und Aktivierungen der
Wirtschaft. Jede Zeile in `investments` verbindet die Prüfung über Aktion,
Karte, Ziel, Kosten und Zustandsversion mit dem legalen Angebot. Der
Fehlbetrag bei unbezahlbarem Rez ist die Differenz zwischen Einbau samt
Aktivierung und dem aktuellen Kassenstand. Bei fehlender oder
unvollständiger Preisangabe bleibt die Lücke offen. Die zentrale Reserve
bezieht sich auf den frei verfügbaren Rest nach dem Aufbau.

Bei einer Kampagne mit späterer Aktivierung trennt `deferredStart` den
heutigen Einbau von den künftigen Rez-Kosten. Ein gegenwärtig unbezahlbarer
Rez kann mit einem zugelassenen Einbau zusammenfallen. Der Bericht prüft
den späteren Preis gegen das Einbauangebot und zieht ihn zusammen mit
dem heutigen Aufwand genau einmal vom bedingten Ertrag ab. Ein Vergleich
mit der Reserve für sofortige Aktivierung bleibt dem sofortigen Weg zugeordnet.

Der nominelle Betrag je Auszahlung ist eine Bedingung der Karte. Die
Ertragsprognose berücksichtigt den Stand des Schutzes und den betrachteten
Zeitraum. Der Nettoertrag enthält bereits den Aufbau und den Wert der
aufgewendeten Klicks. Die Wirtschaft kann ein Projekt zulassen, das nur
als Folgeschritt vorkommt. Die Ausführung eines eigenständigen Auftrags
verlangt denselben Plan, Kandidaten, Schritt und tatsächlich bestätigten
Befehl. Einbau und Aktivierung haben jeweils einen eigenen Beleg.
Auszahlungen zur Finanzierung eines späteren Befehls sowie Entscheidungen
in eigenen Auswahlfenstern gehören nicht zu dieser Liste.

Der Abschnitt **Schutz durch ICE** zeigt pro legalem Einbaubefehl eine
Zeile. Über `defense.routes[].command` gehören Karte, Ziel und Kosten
zum selben Stand. Die frühe Zentrumsprüfung (`initial`) und die allgemeine
Einbauprüfung (`assessment`) können getrennt stattfinden. Eine fehlende
Bestätigung mit konkreter Ursache bleibt als `quoteFailure` am jeweiligen
Prüfschritt erhalten. Im frühen Vorschlag bedeutet `uncertified`, dass
die Quelle den Grund geliefert hat. Ohne diesen Beleg bleibt der Befund
`unresolved`. Fehlt bei einer bekannten Zugriffschance von null die
zusätzliche Schutzwirkung, bleibt eine Vorbereitung möglich.
Prüft die Verteidigung eine weitere ICE-Schicht, übernimmt nur diese
Variante den neu geprüften Auftrag und dessen Kosten. Die Rangfolge,
der Einbauort und die zugehörigen Angebote beziehen sich auf dieselbe
Variante. Andere Varianten behalten ihre eigenen Aufträge.

Die allgemeine Prüfung und ein konkreter Wertungsschutz können auch
verschiedene Ziele für denselben Ort haben.

`defense.excluded` enthält den Einwand gegen den jeweiligen Weg. Bei
`no_install_projection` zeigt `staging`, ob die Verteidigung die Vorbereitung
übersprungen, abgelehnt oder angeboten hat. Der dort vermerkte
Rez-Preis ist ein Angebot für die betrachtete Lage. Die Lücke bezieht
sich auf die Mittel nach dem Einbau. Der Hinweis auf einen möglichen
Runner-Sieg bezeichnet den Anlass der Vorbereitung. Die Wahrscheinlichkeit
eines erfolgreichen Zugriffs ist eine eigene Größe.

`orders[].proposal` verweist auf den nullbasierten Vorschlag in dieser
Entscheidung. Dessen `defenseService` bezeichnet den Auftrag im privaten
Mitschnitt. Je Auftrag zeigen `eligible`, `retained` und `materialized`
die Zugehörigkeit zur engeren Wahl, die Übergabe an die Planung und den
bereitgestellten Einbaubefehl im regulären Angebot. Eine Finanzierung
kann ohne diesen Befehl erhalten bleiben. Ein spezialisierter Planer kann
demselben ausführenden Plan einen weiteren Befehl hinzufügen. Dann belegt
`specialized` den zusätzlichen Weg über die ursprüngliche Route, die
Ergänzung und den tatsächlich eingereichten Kandidaten. Die Merkmale
der regulären Auswahl bleiben dabei unverändert. Ein erhaltener
Schutzauftrag kann etwa zunächst nur das Ziehen bereitstellen. Ergänzt
derselbe Plan anschließend einen belegten ICE-Einbau, gelten für diesen
Weg `retained` und `specialized` zugleich. Zu einem Auftrag können
mehrere Kandidaten gehören.
`heads[].searched` verlangt eine verbliebene Suchfolge ab diesem Kandidaten.
`recommended` kennzeichnet die Auswahl vor einer möglichen Auslosung.

`defense.band.placement` hält die Reihenfolge der Verteidigung vor
zusätzlichen Angeboten und vor der Zugplanung fest. Bei vorbereitenden
Wegen entscheidet der Schrittwert, bei Gleichstand die Aktionskennung.
Die Reihenfolge der exakt geprüften Wege stammt aus dem Fachmodul.
Die Tabelle nennt die Vergleichskriterien in der dort verwendeten
Reihenfolge. Die Restmittel des Runners gelten für den untersuchten
Zugriffsweg. Ein Zentralenpaar kann beide Angebote erhalten. Eine
Reparatur oder der Schutz eines anderen Eingangs kann der ersten
Platzierung vorgehen.

`defense.installation` gibt es nur für einen bestätigten Einbaubefehl.
`recommendation` enthält den gebundenen Vorschlag für die direkte
Aktion oder die ICE-Auslosung. `draw` nennt die Auswahl der Engine.
`command.site` ist das angeforderte Ziel. `installed` gibt an, wo die
Karte nach Anwendung als ICE liegt. Bei einem neuen Fort muss dieser
Ort mit der bestätigten Fortgründung übereinstimmen. Fehlt ein Ort,
bleibt der Einbau am Brett unbestätigt. Den gezahlten Betrag belegt das
Journal. Ein späterer Rez und der Erfolg eines Angriffs brauchen eigene
Ereignisse. Die [nativen Gegenproben](../../../packages/ai/src/simulation/corp-ice-installation.native.test.ts)
prüfen unter anderem vertauschte Standorte, Aufträge und Kandidaten.

Bei der ersten Prüfung eines Wertungswegs verweist
`proposals[].scoreOrigin` auf den nullbasierten Eintrag in `score` derselben
Entscheidung. Projekt, Agenda, Fort und erster Befehl können für einen
normalen Ausbau und einen sofortigen Abschluss identisch sein. Der Bericht
prüft deshalb auch Phase, Machbarkeit, Abschluss, Punkte und Kosten gegen
den Ursprung. Die erste Einschätzung bezieht sich auf den jeweiligen Vorschlag.
`score[].selection.reconciled` verweist auf den Eintrag in
`scoreRoutes` nach dem Abgleich. Der Wert `null` bedeutet, dass es
für diese Agenda an diesem Ort keinen solchen Nachfolger gibt.
`selection.via` nennt die Ursprünge, die der Abgleich tatsächlich
übernommen hat. Beim Zusammenführen zweier gleichwertiger Aktionen
oder beim Ergänzen einer Reserve können mehrere Vorschläge beitragen.
`same_project` allein belegt das Fortbestehen des ersten Weges
nicht. Auch ein identischer Einbau kann über eine andere Fortsetzung
zustande kommen.

`candidates[].score` bindet einen Wertungsauftrag an den Plan und
den Bedarf des Ausführers. Für einen direkten Einbau müssen zudem
die Karte und das angebotene Fort passen. Die Vorbereitung
(`support`) kann einen anderen Befehl für dasselbe Projekt erfordern.
Bei einem Zusatzangebot (`additional`) bewahrt `beforeScoreTrial`
die vorherige Einschätzung auch dann, wenn der neue Weg gewinnt.
`origins` bezieht sich auf die Vorschlagsnummern dieser Entscheidung.
Erst `executed` verbindet den Kandidaten mit dem tatsächlichen Befehl
unter `execution` und mit dessen Plan, Schritt und Weg. Die
Vorschlagsnummern gelten nur innerhalb einer Entscheidung. Für das
Weiterverfolgen eines Projekts über mehrere Aktionen den gebundenen
Plan und die jeweils bestätigten Befehle verwenden.

Die erste Prüfung in der Tabelle zu den Wertungswegen zeigt die
ursprüngliche Machbarkeit. Eine Zusammenführung, ein anderer Standort
oder ein Vorrang kann den Weg danach noch aus dem Vergleich nehmen.
Erst im Abgleich entstandene Wege haben keinen solchen Ursprung.
Der Preis unter `sameTurn` gilt für den gesamten Abschlussweg. Ohne
diesen Beleg bezeichnet `advanceClicks` die verbleibenden einfachen
Entwicklungen. Null lässt einen Einbau und Operationen zu. Bei einer
vorgeschalteten Finanzierung gibt `fundingGap` den Fehlbetrag vor
dieser Finanzierung an. Daher kann das Modul einen Weg schon für
machbar halten, der zunächst eine Geldaktion voraussetzt.

### Welcher Grund den Vorrang erklärt

Die Übersicht zählt eingereichte und zusätzlich angebotene Wege der
Klassen P1 bis P3. Dubletten und Wege eines anderen Ausführers entfallen.
Zwei Finanzierungen mit demselben Geldbefehl und unterschiedlichen
Bedarfen sind zwei Angebote. Bei direkter Ausführung zählt nur der
bestätigte Kandidat. Zur Zahl betroffener Entscheidungen die Einträge
nach Partie und Aktionsindex zusammenfassen.

Jeder Weg hat einen Hauptgrund. Ein möglicher Sieg (`win`) und die Abwehr
einer drohenden Niederlage (`loss`) haben Vorrang bei der Einordnung.
Beispielsweise belegt eine fällige Zahlung mit zu wenig freiem Guthaben
auch bei P1 eine Verlustgefahr. Ein möglicher Sieg durch Schaden bleibt
an die aktuelle Route und deren Annahmen gebunden.

Eine belegte Frist (`deadline`) kann auch bei sofort möglicher Wertung
vorliegen. Beispiele sind das letzte Ziehfenster und die nachgewiesene
Unterbrechung einer laufenden Geldaktion für die zweite Zentrale.
Handdruck, Angriffe auf HQ oder die Möglichkeit einer Wertung in diesem
Zug allein zählen als sonstige Dringlichkeit (`urgency`). Fehlt ein
eindeutiger Beleg, bleibt der Grund offen (`unproven`). Die P-Klasse
ersetzt ihn nicht. Widersprüche bei Version oder Auftragsbindung stoppen
die betroffene private Auswertung.

### Warum eine Agendasuche beginnt oder ausbleibt

Für die [freie Agendasuche](corp-plan-contracts.md#10-corphand_and_agenda_management)
tragen die Einträge in `observation.ownerDecisions` den Zweck
`assessment.purpose = agenda_search`. Die Stufe `need` erfasst eine
Ablehnung durch die Wertung. `hq_agenda`, `remote_agenda` und
`hq_and_remote` unterscheiden die Orte. Auch eine derzeit nicht wertbare
Agenda kann die Suche sperren. Daraus allein folgt noch keine Aussage
darüber, ob eine Suche ohne diese Sperre möglich oder sinnvoll wäre.

Die Handplanung meldet Kapazität, Ziehhistorie, Reserve und den konkreten
Ziehweg getrennt. `assessment.knowledge` gilt für den gemeldeten Grund.
Der Inhalt der nächsten Karte bleibt bei einem Angebot offen
(`boundary = unknown_draw`). Ein finanzierter Suchweg kann die
Verteidigung schon vor der Zulassung beeinflussen. Bei `financedSearch`
deshalb auch `defense.excluded` auf `funded_search_first` prüfen.

Für einen angebotenen Weg verbinden `subject` und `action` die Stufen
`route` und `admission`. `retained` gilt nur an dieser Stelle. Ein
zulässiger Weg hat dort keine Ablehnungskategorie. Eine fehlende Prognose
ist unbekannt, ein freiwilliger Sicherheitspuffer eine Empfehlung.
Im freien Planvergleich von Oldboy und Maestro trägt eine unterlegene
Option `decision.options[].category = not_chosen`. Das gilt auch bei
unbekanntem Ausgang. Die gewählte Option hat dort `null`. Gebundene
Schritte und frühere Zulassungen erhalten dadurch keine neue Kategorie.
Über den tatsächlichen Vollzug geben Plan, Ausführer und
Ausführungsbeleg Auskunft.
Der [native Vergleich](../../../packages/ai/src/simulation/corp-agenda-search-observation.native.test.ts)
prüft auch vertauschte verdeckte Ziehkarten.

## Drei Entscheidungen nach der Vorauswahl

1. **Stellungswert.** Im G2-Vergleich B prüft die Suche pro Einstieg die
   Fortsetzungen mit dem gemeinsamen Budget. Ein belegtes Zugende hat Vorrang
   vor einem offenen Zwischenstand. Die Rangaufschläge zur Auswahl einer
   Vorschau gehören nicht zum Spielwert. Bei vergleichbaren Folgen addiert
   die Bewertung die Beiträge für Fortschritt, Zeitfenster, Verteidigung,
   Zugriff, Finanzierung, Ressourcen, Deck, Zeitdruck und Fähigkeiten.
   Eine offene Vorschau genügt zur Enthaltung im ganzen Vergleich. Bei
   `evaluated` und nicht leerem `open` sind die gespeicherten Gleichwerte
   daher keine Nutzenmessung. Die tatsächliche Wahl hat dann keine
   Beitragszerlegung. Die [Nachrechnung](#nachrechnung-vollständiger-zugenden)
   für eine Teilmenge bleibt gesondert.
2. **Gleichstand.** `byValue` behält die Vorauswahl in der Spitzengruppe,
   andernfalls den ersten höchsten Wert. Bei vollständig bekannten Zugenden
   kann `preferEqualTurn` gleich hohe Wege trennen. `ties` nennt pro
   Gegenüberstellung das erste unterscheidende Merkmal, etwa Punktabstand,
   Zugriff, Reserve oder Kosten für denselben Zentralschutz. Ein positives
   `delta` spricht für den Herausforderer. `afterTie` enthält das Ergebnis.
3. **Folgeauftrag.** Bei aktivierter Bindung darf eine bestätigte Fortsetzung
   mit höchstens drei Punkten Rückstand bleiben. Zug, Version, Budget,
   Legalität, aktuelles Angebot und Vergleichbarkeit müssen passen. Bei
   Gleichstand kann ein sichereres Zugende den Wechsel auslösen. `selected`
   ist die Planwahl nach dieser Prüfung und einer gegebenenfalls eigens
   eingeschalteten [Teilwahl](#einmalige-teilwahl-im-simulator). Die spätere Ausführung wird neu
   validiert. Eine geplante Folge ist für sich noch kein Ausführungsbeleg.

## Lokal erzeugen und prüfen

Im Projektverzeichnis mit einem lokalen synthetischen G2-Start als JSON
oder einem archivierten B-Lauf als gzip-Datei ausführen. Beispiel für den
ersten Kontrollfall mit einem lokalen Archiv im Hauptcheckout

```powershell
corepack pnpm exec tsx scripts/corp-decision-report.mts C:\Projekte\NETGRID\data\local\phase1-geld\archive\22.gz 86
```

Die optionale Zahl begrenzt die Aktionen beider Seiten zusammen. Der
[Berichtslauf](../../../scripts/corp-decision-report.mts) vergleicht denselben
aktuellen Start mit und ohne Erfassung. Er prüft Sichtgrenzen, legale
Befehle, vollständige Replays des gespielten Abschnitts, Bewertungsinputs,
Bindungen, Folgeprüfungen, Zustandsprüfsummen und die nachgerechneten
Werte von B. Eine Abweichung bricht den Lauf ab. Erst danach wird der
gemeinsame Anfang mit dem gegebenenfalls älteren Archiv ermittelt. Ein
früherer abweichender Zustand beendet die Vergleichbarkeit nach Index.

Die private Simulatoroption `corpDecisionDetails: true` zeichnet die
reguläre Wahl oder den für die ganze Partie gesetzten Planvergleich auf.
`maestroPlanCompetition` enthält dieselben Einstellungen wie im Spiel,
einschließlich `scoreHorizon`. Das gewählte Verfahren bleibt auch ohne
Aufzeichnung aktiv. Die ICE-Zielwahl bei zwei Klicks verwendet ihren
eigenen Nachweis. Sie erhält keinen weiteren Planvergleich. Ein
`corpStrategyCapture` ist für die Detailausgabe erforderlich. Einzelne
Versuchsindizes, Strategieversuche und Projektvarianten laufen getrennt.

### Suchvergleich mit der freien Aktionswahl

Die Simulatoroption `corpOrderTrial: { ...maestroPlanCompetition, searchMethod }`
aktiviert für Meister ausdrücklich die freie Aktionswahl des Spielbetriebs.
Dafür sind `corpStrategyCapture`, `corpDifficulty: "hard"` und
`corpProfileId: "corp-maestro-v0.1-hard"` erforderlich. Zulässig sind
`reference` für das aktuelle H sowie `uniform` und `guided` für den
[Suchvergleich](turn-campaign-planner.md#suchvergleich-von-maestro)
bei gleicher Bewertung. `pre_stage_2` steht ausschließlich im Simulator
für die frühere freie Wahl von H. Diese Referenz verwendet die heutige
Engine und die gemeinsamen Fachauskünfte. Sie entspricht keinem alten
Gesamtbuild. Die [Kontrollen](projekt-meister.md#zwischenschritt-vor-etappe-4)
halten Unterschiede zur historischen Fassung fest. Auch mit zwei Klicks ist die
ICE-Empfehlung eine Eingabe für den anschließenden Vergleich. Der
bisherige Versuch ohne `searchMethod`, auch über `--maestro`, bleibt
separat. Sein Planvergleich allein belegt keine unabhängige Aktionswahl.

Mit `corpDecisionDetails: true` enthalten `uniform` und `guided`
bei freier Wahl zusätzlich `observation.search`. Für H bleibt die
bisherige Vorschau maßgeblich.

- `method` und `commands` nennen Verfahren und Anzahl unterschiedlicher
  Befehle. In `groups` stehen Planungsgruppe, Vergleichsplatz, Aktion,
  gemeinsamer Befehlsindex und die Empfehlung des Moduls. `boundary`
  hält das erste Ende oder die erste Grenze fest. `visits` zählt alle
  Besuche der Bindung, `pending` die noch offenen Fortsetzungen.
- `coverageVisits` und `visits` der Suche trennen die erste Prüfung aller
  Gruppen vom Gesamtaufwand. `refinements` benennt für jeden weiteren
  Besuch den Platz, die Besuchsnummer, die Art der Zuteilung und
  gegebenenfalls die offene Wirkung. Eine Budgetgrenze lässt den Wert
  eines fehlenden Weges offen.
- Die [Auswertung](../../../packages/ai/src/simulation/corp-search-coverage.ts)
  prüft den Zusammenhang mit den tatsächlichen Besuchen. Sie zählt eine
  Folge mit mehreren Angeboten nicht als mehrere Stimmen. Die Rohdaten
  bleiben im privaten Mitschnitt. Der normale Simulatorbericht enthält
  keine neuen Suchdaten.

## Oldboy und Maestro getrennt beobachten

```powershell
corepack pnpm exec tsx scripts/corp-decision-report.mts dev01 24 --standard
corepack pnpm exec tsx scripts/corp-decision-report.mts dev01 24 --maestro
```

Diese kurzen Entwicklungsproben enden an der Aktionsgrenze. Für eine
vollständige Probe dient die Startdatei mit Deckprüfsummen und der
gewünschten Grenze. Die Kontrolle vergleicht **innerhalb** einer Variante.
Sie prüft die Wirkung der Beobachtung. Die Ergebnisse verschiedener
Varianten können sich ab der ersten anderen Entscheidung auseinanderentwickeln.

`--maestro` verwendet für beide Läufe die [H-Konfiguration der
Laufzeit](../../../packages/ai/src/runtime/maestro.ts) einschließlich
ICE-Vorprüfung und Wertungshorizont. Der Bericht weist Preise, Gründe,
Gleichstände und Vollzug aus der vorhandenen Abrechnung aus. Die früheren
Versuche `--plan-competition` und `--ice-destination` vergleichen jeweils
eine veränderte Variante mit der Referenz. Sie bleiben eigene Aufträge.

Mit `--standard` untersucht derselbe Bericht die reguläre Planwahl von Oldboy.
In beiden Läufen bleibt der strategische Bewerter aus.
Nur der zweite aktiviert `corpDecisionDetails`. Ein Bewertungsaufruf
in der Standardspur bricht die Prüfung ab.
Die Zahl der unter Beobachtung beschriebenen Angebote ist keine Zahl
tatsächlich bewerteter Alternativen. Die Optionen für zusätzliche
Geldaufträge oder Einbaufolgen gehören zur gesonderten Versuchsspur.

Die private Kontrolle bindet jeden ausgeführten Befehl an den Eintrag
im Engine-Journal. `audit.steps` enthält eine Prüfsumme pro Aktion,
einschließlich der KI-Eingabe, der tatsächlichen Auswahl, der Ziele und
des Folgezustands. `audit.windows` ordnet der Corp-Hauptentscheidung den
Ausführer, Plan, Schritt, Weg und unmittelbar folgenden Befehl zu.
Bei `executed.cost` unterscheidet der Bericht Angebot (`offered`),
Kosten des ausgeführten Befehls im Journal (`journal`), explizite
Aktivierungsbelege (`rez`) sowie Kasse und Klicks davor und danach.
Eine Operation kann fünf Credits kosten und gleichzeitig neun einbringen.
Ein zusätzlicher Rez kann im selben Befehl fällig sein. Eröffnet die
Engine eine Zahlungswahl, bleibt der Preis offen, bis die Auflösung
den regulären und den gespeicherten Anteil bestätigt. Eine Wahl kann
auch erstmals einen Preis festlegen, etwa beim Rückzug. `audit.payments`
hält diese Belege auch außerhalb von Corp-Hauptentscheidungen fest.
Die Kontrolle vergleicht den vollständigen privaten Ereignisinhalt
per Prüfsumme. Sie addiert die Einzelangaben nicht zu einem Pauschalpreis,
weil derselbe Rez auch im Aktionspreis enthalten sein kann. Sie prüft
zudem die getrennten Vollzugsbelege für bewertete Pläne und die ICE-Zielwahl.

`simulationMs` misst die beiden Simulatoraufrufe einschließlich
Journalerfassung und Replay. Die Zeiten gehen nicht in die Prüfwerte
ein. Die erste Ausführung kann durch die Initialisierung länger dauern.
Die [Kostenprobe](../../../scripts/lib/corp-operation-gross-draw.native.test.mts)
und die [Gegenproben](../../../scripts/lib/corp-decision-control.test.mts)
prüfen positive Kosten trotz wachsender Kasse sowie absichtlich veränderte
Befehle und Bindungen.

Für eine freie Kontrollprobe vorab Startkennung, Deckstände, Seeds,
Regeln, Schwierigkeitsstufen und Aktionsgrenze festhalten. Je Stellung
mit `--standard` und `--maestro` dieselbe Startdatei verwenden. Das Feld
`matchId` im privaten Bericht nennt die tatsächlich verwendete Kennung.
Der Simulator kann sie zum Schutz des Seeds von der Startkennung trennen.
`termination = game_result` und beide bestätigten Replays sind für eine
abgeschlossene Probe nötig. Endet ein Lauf an der Aktionsgrenze, ist nur
der aufgezeichnete Teil geprüft. `audit.steps` grenzt den gemeinsamen
Anfang verschiedener Varianten ein. Nach einem unterschiedlichen
Prüfwert zuerst die Befehle und Bindungen vergleichen.

Bei zwei freien Entwicklungsstarts erreichte die Handprüfung nie das
Angebot einer Agendasuche. Auch die eigenständige ICE-Zielwahl trat
dort nicht auf. Die [positiven Fälle der Agendasuche](../../../packages/ai/src/simulation/corp-agenda-search-observation.native.test.ts)
und der [ICE-Zielwahl](../../../scripts/lib/corp-decision-control.test.mts)
deshalb bei Änderungen der Berichtswege gezielt prüfen. Ein früher
Einwand wegen einer Agenda in HQ allein belegt noch keine verpasste
Suchgelegenheit.

Das Skript schreibt `Bericht.md` und `Entscheidungen.json` unter einem
neuen lokalen Verzeichnis in `docs/Berichte/`. Die Daten enthalten
private Corp-Informationen. Sie bleiben außerhalb von Spieleransichten,
öffentlichen Replays, normalen Logs, Trainingsmerkmalen und Git.

### Mehrere Partien auswerten

Für den Serienbericht B1 von [Meister](projekt-meister.md#was-bisher-erreicht-wurde)
die Verzeichnisse vollständiger Berichte aus `--standard` und `--maestro`
übergeben. Das Beispiel verwendet die Pfade zweier Paare.

```powershell
node --import tsx scripts/corp-decision-series.mts $oldboy1 $maestro1 $oldboy2 $maestro2
```

Der [Serienbericht](../../../scripts/corp-decision-series.mts) schreibt
`Bericht.md` und `Serie.json` in ein neues lokales Verzeichnis unter
`docs/Berichte/Projekt-Meister/Phase-2/`. Die [Eingangsprüfung](../../../scripts/lib/corp-decision-series.mts)
verlangt je Start ein vollständiges Paar mit gleicher Spielkennung,
Deckständen und Prüfsumme über Seeds und Decks. Beide Replays, dieselbe
Codefassung und die Bindung an das Aktionsjournal sind Voraussetzung.
Bei Maestro prüft der Serienleser für jede tatsächliche ICE-Zielwahl
auch den Preis, das gewählte Ziel, den ausgeführten Einbau und die
Folge anhand des Kontrolllaufs. Vorbereitungen ohne Vergleich verbrauchen
keinen Eintrag der Zielwahl.
Der Digest erkennt versehentliche Änderungen der lokalen Daten. Er
ist kein Herkunftsnachweis. Identische Aktionsnummern aus verschiedenen
Verläufen sind keine gemeinsamen Stellungen.

Die [Auswertung](../../../scripts/lib/corp-decision-questions.mts)
zählt pro Verfahren, Start, Aktionsindex und Frage einmal. Die
Punktespalten beziehen sich auf alle in dieser Stellung identifizierten
gefährdeten Exemplare. Maximaler Gewinn, bedingte Punkterwartung und
Siegmöglichkeit bleiben je Einbau und Warten separat. Ein bekannter Weg
und ein ungeklärter anderer Weg können in derselben Entscheidung liegen.

- Bei der Wertung bindet die [ursprüngliche Prüfung](../../../scripts/lib/corp-score-review.mts)
  den Risikovergleich an Zweck, Ursprung und Befehl. Ein späterer
  Sicherungsvergleich kann fehlende Angaben des ersten Weges nicht ersetzen.
- `observation.withoutHqVeto` enthält den getrennten Versuch vom
  unveränderten Eingang bis zur Ziehzulassung. Nur die Wertung sieht
  bei der Bedarfsfrage das HQ-Veto als aufgehoben. Anzahl und Identität
  der eigenen Agenden, Ziehhistorie, installierte Karten und Budgets
  bleiben am Eingang gleich. Abgeleitete Finanzierungsaufträge können
  sich im Versuch ändern. Es gibt keine zweite Zugwahl oder Kartenziehung.
- `reserveComparison` enthält bei einem frühen Stopp an der zentralen
  Reserve die gesonderte Ertragsauskunft. Beide Nettozahlen berücksichtigen
  die zum jeweiligen Zeitraum gehörenden Auszahlungsklicks. Ein aktueller
  Fehlbetrag bei der Pflichtzahlung bleibt separat.
- Die Fragen 2, 3 und 6 liefern Kandidaten für eine Ursachenprüfung.
  Ein gleichzeitiges Angebot, ein positiver Überschuss oder ein späterer
  Schutzbedarf allein beweisen keine Verdrängung. Den Einzelfall anhand
  derselben Bindungen nachprüfen und bis dahin als offen führen.

Bei [B2](projekt-meister.md#befund-der-80-starts)
bindet `mainDecisionMs` jede Zeit an den Aktionsindex des bestätigten
Corp-Hauptfensters. Gemessen wird im Kontrolllauf ab bereitgestellter
Eingabe bis zur Auswahl einschließlich Grundbeobachtung und Vorschau.
Engine-Ausführung, Journalerfassung und Replay liegen außerhalb. Die
Messwerte fließen weder in die Entscheidung noch in den Vergleich der
beiden Befehlsfolgen ein. Parallel laufende Prozesse können sie beeinflussen.

`result.stolenPoints` summiert den Engine-Punktwert neu in die
Runner-Wertung aufgenommener Agenden unmittelbar nach der Aktion.
Spätere Boni, Punkteausgaben und andersartige gewertete Karten können
den Runner-Endstand davon unterscheiden. Beide Läufe müssen dieselbe
Summe bestätigen.

### Was eine Handkarte in einem Schritt bewirkt

`--hand-at <Index>` ergänzt an einer ausgewählten Corp-Hauptentscheidung
die [Prüfung der Handalternativen](../../../scripts/lib/corp-hand-review.mts).
Die Prüfung läuft nach dem Abgleich beider Partieverläufe. Sie ist mit
der Standardspur und mit der jeweiligen Versuchsspur kombinierbar.

```powershell
corepack pnpm exec tsx scripts/corp-decision-report.mts C:\Projekte\NETGRID\data\local\phase1-geld\archive\58.gz 394 --standard --hand-at 378
```

Jede Zeile verwendet denselben bestätigten Ausgangszustand. Die Prüfung
umfasst die aktuellen legalen Befehle mit Quelle in HQ, Grundgeld,
Ziehen und Zugende. Befehle mit noch zu bindenden Zielen oder Auswahlen
bleiben offen. Alle anderen werden einzeln mit `applyAction` ausgeführt
und aus dem Spielanfang per Replay geprüft. Die Prüfung endet nach
einem Befehl, auch bei einer anschließenden Abwurfwahl. Die Engine
bestätigt die Handgröße und den neuen Überhang. Inhalte gezogener
Karten und gegnerische Handkarten erscheinen in diesem Vergleich nicht.

`observation.hand` enthält die bereits vor der Entscheidung verfügbaren
Handänderungen. Die Zahl `releases` zählt ausschließlich die im
[Handbestand](../../../packages/ai/src/corp/hand-management/hand-inventory-facts.ts)
belegten negativen Änderungen. Ein ICE-Einbau kann tatsächlich eine
Handkarte verbrauchen, obwohl dieser Nachweis im Handbestand fehlt.
Jede zugelassene Verwendung hat weiterhin einen Fachowner. Ob ein
konkreter Einbau entfällt, zeigen die Ausschlussgründe der Aktion.
Mehrere Einbauorte derselben Kopie bieten mehrere Wege, verbrauchen
aber dieselbe Karte. Eine Entlastung des Überhangs ist höchstens einmal
aus der Differenz vor und nach der Folge abzuleiten.

Der Vergleich prüft die unmittelbare Auswirkung. Er belegt weder
bezahlbaren Schutz noch den Wert im nächsten gegnerischen Zug.
Die Nachrechnung liefert keine Eingaben für die KI.
Ein begrenzter Lauf belegt die Entscheidung bis zu seiner Grenze.
Er liefert keine Aussage über den späteren Sieger oder die Spielstärke.

Die [Erfassung](../../../packages/ai/src/simulation/corp-strategy-recorder.ts)
ist über `corpStrategyExperiment` mit `mode: "evaluate"` oder
`mode: "observe"` und jeweils `explainDecisions: true` aktivierbar. Die
[Auswertung](../../../packages/ai/src/simulation/corp-decision-explanation.ts)
liest die bestätigte Aufzeichnung nach dem Spiel. Sie berechnet die
deterministischen Beiträge aus den festgehaltenen Daten vor der Wahl.
Der konfigurierte Bewerter erhält keine zusätzlichen Felder und wird
für die Erklärung kein zweites Mal aufgerufen. Die
[native Gegenprobe](../../../packages/ai/src/simulation/corp-strategy-choice-review.native.test.ts)
prüft auch fehlende oder veraltete Beobachtungen.

## Bei einer Agenda beide Schutzprüfungen lesen

Bei einer Agenda in HQ belegt die eigene Sicht die Karteninstanz.
`agendaGaps` nennt fehlende direkte Wertungsvorschläge. Bei einer
legalen Installation ohne Vorschlag bleibt die Ursache offen.
Wenn zum Zugende kein Klick und kein Einbaubefehl für die Karte
übrig ist, scheidet der gewöhnliche [Einbau aus HQ](../../../packages/engine/src/game/turn/corp-main-actions.ts)
jetzt aus. Bezahlte Fähigkeiten und Rez können weiterhin möglich sein.
Die Aussage gilt nur für die aktuelle Entscheidung.

`observation.windowChecks` ordnet den Beginn jeder Risikoprüfung
dem Vorschlag, Zweck, legalen Befehl, der Quelle, dem angebotenen
Ziel und der aktuellen Version zu. Die Engine liefert das konkrete
Fort für ein neues Ziel. Der ursprüngliche Vorschlag kann beim
Abgleich einem anderen Weg zum selben Projekt weichen. Ohne Prüfung
gibt es keine Aussage über das Risiko. Bei einem Abbruch vor der
Rechnung sind `stoppedAt` und `reason` gesetzt und `pair` ist leer.
Eine offene Wertungsfortsetzung ist kein Nachweis eines unmöglichen
Einbaus. Eine offene Wartebewertung kann mit einem Pflichtabwurf
zusammentreffen. Die Handplanung liefert die Zahl der nötigen
Abwürfe bei sofortigem Zugende. Die auszuwählende Karte bleibt offen.

Bei erreichter Rechnung verweist `pair` auf beide vorhandenen
Ergebnisse in `observation.windowPairs`. Der private Bericht prüft
die Zuordnung zu den direkten Urteilen der Wertungsplanung in beiden
Richtungen. Er verwirft widersprüchliche Belege. Jede Zeile bindet die
Ausgangsversion, den legalen Einbaubefehl, das Projekt und die dafür
vorgesehene Wertungsreserve. `wait` zeigt Warten mit der Agenda in HQ,
`install` den Zustand nach Einbau. Jedes Ergebnis trägt seine eigene
Version. Bei bekannter Lage nennt es die maximal erreichbaren Punkte,
die bedingte Punktexposition, den möglichen Runner-Sieg und die
gemeinsamen Rez-Kosten. Diese Größen beantworten verschiedene Fragen.
Die Zahlen sind keine Vorhersage des nachfolgenden Diebstahls.

Die [vorsorgliche Sicherung](../../../packages/ai/src/corp/score/agenda-safekeeping.ts)
kann für dasselbe Projekt später eine eigene Rechnung auslösen.
`observation.safekeeping` hält je Sicherungsprüfung das Risikourteil
und den erreichten Schritt fest. `risk` endet vor der Prüfung des
Schutzes am Ziel. Dabei unterscheidet der Bericht einen Abbruch
vor dem Vergleich (`pair` ist null), ein offenes Ergebnis für
Warten oder Einbau und einen vollständigen Risikovergleich.
`protection` endet bei der Schutzprüfung und
`offered` lässt den Einbau als Sicherung zu. Erst der ausgeführte
Befehl belegt den Vollzug. Jede Sicherungsprüfung gehört genau zu
dem beim Abgleich verbliebenen Projekt und seinen Ursprüngen.
Die offene reguläre Wertungsfortsetzung bleibt am ersten Vorschlag
sichtbar.

Die Sicherung reserviert für die spätere Wertung null Credits.
Das gemeinsame Rez-Budget im Risikovergleich gilt für die geprüften
Zugriffswege. Die eigene Schutzprüfung am Ziel nennt die kalkulierten
Rez-Kosten, den Bestand nach Rez und die darin einzuhaltende Reserve
für Zentralen. Der Einbau ist in der Projektion bereits bezahlt.
Eine offene Schutzprüfung behält den vorhandenen Grund. Eine
Zulassung garantiert weder einen Rez noch einen gestoppten Run.

Das private Feld `access` bindet bei bekanntem Ergebnis zwei Beispiele
aus der bereits ausgeführten [Zugriffsrechnung](../../../packages/ai/src/corp/defense/agenda-access-budget.ts).
`maximum` und `exposure` zeigen jeweils eine Folge, welche die zugehörige
Grenze erreicht. Bei Gleichstand bleibt die erste erhalten. Die Werte
können aus verschiedenen Folgen stammen. Eine Nullgrenze braucht keine
Folge. Ein fehlender Mitschnitt (`access = null`) ist gesondert kenntlich
zu machen. Das gilt, wenn die schon verwendete Wartebewertung zuerst
ohne Beobachtung entstanden ist. `preparationClicks` erfasst die
Vorbereitung, jeder Schritt den Eintritt, den erreichten Bestand
und die neu hinzukommenden Punkte.
`depth` bezeichnet die Zugriffstiefe einer Zentrale vor Begrenzung auf
die vorhandenen Karten. Das Beispiel zeigt einen Weg im Modell.
Nur ein gesondertes Replay belegt einen tatsächlich gespielten Angriff.

`agendas` umfasst die der Corp bekannten Agenden mit positivem Punktwert
in allen erreichbaren Beständen. Eine vollständig geschützte Agenda
kann darin fehlen. Ihren Standort belegt die Einbauprojektion.
Eine erreichbare Kopie in HQ ist unter den
möglichen Treffern. Ob der Runner sie zieht, bleibt offen. `rd` zeigt
einen erreichbaren Bestand mit Punkten in F&E ohne Kartenidentitäten
oder Reihenfolge. Eine ungeklärte Bewertung liefert keinen Beleg für
null erreichbare Punkte. Die großzügige Gegenrechnung nach einem
möglichen Stopp kann keinen beobachteten Weg erzeugen.

Die [Auswertung nach dem Spiel](../../../packages/ai/src/simulation/corp-agenda-exposure.ts)
fasst diese Paare unter `agendaExposure` zusammen. Ohne Vergleich bleibt
das Feld leer (`null`). Pro Entscheidung zählt `actions` jeden geprüften
Einbaubefehl einmal. `identifiedPoints` summiert bekannte Punktwerte pro
physischer Kopie genau einmal über alle Alternativen und Orte. Gleiche
Titel können verschiedene Kopien bezeichnen. Die Summe ist ein Inventar.
Die Höchstwerte der einzelnen Wege werden niemals addiert. `rd` meldet
zusätzlich einen erreichbaren Bestand in F&E ohne einzelne Kopien.
`open` kennzeichnet eine ungeklärte Bewertung, einen fehlenden
Mitschnitt oder fehlende Punkte. Ohne bezifferbare Kopie ist die
Summe in diesen Fällen und bei erreichbarer F&E offen.

`terminal` ist wahr, sobald der Runner in mindestens einer bekannten
Lage die Siegschwelle erreichen kann. Solange diese Möglichkeit nur
wegen einer ungeklärten Bewertung offen bleibt, ist der Wert `null`.
Der Bericht zählt Entscheidungen mit Vergleichen einmal. Die Angaben
zu Sieg, unvollständiger Auskunft und F&E können sich überschneiden.
Fehlende Vergleiche außerhalb dieser Auswahl, etwa eine bereits
abgebrochene Projektion, gehören weiter zur noch offenen Erfassung A2.

Die [Wertungsprüfung](../../../packages/ai/src/corp/score/score-agenda-window-comparison.ts)
bricht bei einer unbekannten Wartealternative mit ihrem Grund ab. Die
Diagnose erhält auch den bereits berechneten Befund zum Einbau. Bleibt
die [Verteidigung](../../../packages/ai/src/corp/defense/corp-agenda-window-risk.ts)
an einer Schutzquote hängen, zeigt der private Bericht das Fort, den
ersten betroffenen Vorbereitungsaufwand, die Hinweise aus der Prüfung
und die sichtbaren bedingten ICE-Effekte dieses Forts. Ein aufgeführter
Effekt allein ist noch kein Beleg für die Ursache. Nur ein gebundener
Vergleich kann das klären. Der Hinweis bleibt an das Ergebnis derselben
Prüfung gebunden, auch wenn mehrere Einbauten dasselbe Warten verwenden.

Bei ungeklärtem Schutz zeigt `obstacle.inRunInstallers` die sichtbaren
aktiven Karten, mit denen der Runner im Run ein Programm aus dem Stapel
installieren könnte. Dazu muss mindestens eine Teilprüfung des betroffenen
Forts genau wegen dieser Fähigkeit offen geblieben sein. Der allgemeinere
Grund `unsupported_runner_access_effect` genügt dafür nicht. Die Liste
enthält ausschließlich sichtbare Quellen und keine möglichen Ziele.
Ein leerer Stapel oder ein bereits sicherer Zugang lösen diesen Hinweis
nicht aus. Bei einer gültigen Gesamtquote bleiben verworfene Teilwege
ohne Einfluss auf die Quote.

Bei `joint_defense_and_score_budget_unfunded` beschreibt
`obstacle.kind = joint_budget` die tatsächlich zusammengezählte Auswahl.
Die Verteidigung berücksichtigt jeden physischen ICE einmal zum höchsten
für ihn ausgewählten Preis über alle betrachteten Vorbereitungen. Die
Summe `rez` plus Wertungsreserve `reserve` übersteigt den verfügbaren
Betrag `available` um `shortfall`. Die Liste `items` nennt Fort,
Karteninstanz und Betrag. Das belegt eine zu teure Kombination. Ob eine
andere Auswahl finanzierbar wäre und welchen Schutz sie böte, erfordert
eine neue Prüfung. Die [Gegenprobe mit zwei Forts](../../../packages/ai/src/corp/defense/corp-agenda-window-budget.native.test.ts)
trennt die beiden Fragen.

Offene Ergebnisse enthalten keine Zugriffsprognose. Wo schon die native
Projektion oder die Frist fehlt, gibt es kein Paar. Dort bleibt der
frühere Ablehnungsgrund in der Modulentscheidung maßgeblich. Eine
Vergleichszeile belegt weder eine Zulassung noch einen Aufruf des
zentralen Bewerters. Die Aufnahme löst keine weitere Vorschau aus.

### Entwicklung vor dem nächsten Runner-Zug

Mit `--development-at` prüft der [Bericht](../../../scripts/lib/corp-development-review.mts)
alle von der Engine belegten Entwicklungsfolgen einer einzelnen
Hauptentscheidung nach Abschluss der Simulation. Der Index zählt ab null.
Die Option lässt sich am selben Index mit `--hand-at` kombinieren.

```powershell
corepack pnpm exec tsx scripts/corp-decision-report.mts C:\Projekte\NETGRID\data\local\phase1-geld\archive\43.gz 102 --standard --development-at 98
```

`development.wait` ist der sofortige Zugabschluss. Unter
`development.rows` stehen die einzelnen Einbauten und Entwicklungen,
ihre Bindung an die konkrete Agenda und den Ort, Ausschlussgründe
und die tatsächliche Vorlage im Planvergleich. Die
[Entwicklungsfolge der Engine](../../../packages/engine/src/game/view/corp-score-development-quote.ts)
muss zum erfassten Angebot passen. Ein vollständiger Nachweis dieser
Folge kann mit einer erneuten Prüfung enden. Er verspricht keine spätere
Wertung. Nach jedem ausgeführten Schritt prüft ein eigener Zweig den
sofortigen Zugabschluss. Aktion, Empfänger, Kosten, Punkte, Replay und
Zustandsprüfsumme werden überprüft. Nach Wahlbedarf, Beobachtungsgrenzen
oder offenen Reaktionen wird kein weiterer Schritt angenommen.

Bei erreichtem Runner-Fenster stehen `exit.risk` für die Zugriffsrechnung
ohne Wertungsreserve und `exit.withReserve` für die Rechnung mit dem
[Mindestguthaben der installierten Agenda](../../../packages/engine/src/game/view/visible-corp-score-continuation-quote.ts).
Ein fehlender Zeitnachweis lässt die zweite Rechnung offen. Eine
nachgewiesene Reserve von null ist davon zu unterscheiden. Projektkosten
nach einer Wertung und andere Pflichten können weitere Mittel erfordern.
Die Rechnung verwendet die Corp-Sicht. Projektion und tatsächlicher
Zugabschluss müssen dieselbe Zugriffslage liefern. Die Entscheidung der
laufenden KI erhält keine Ergebnisse dieser Gegenprobe.

### Was bei einer zu teuren gemeinsamen Verteidigung übrig bleibt

Bei einer noch installierten Agenda verwendet die [Nachrechnung](../../../packages/ai/src/corp/defense/corp-agenda-window-alternatives.ts)
die geprüfte Corp-Sicht nach dem tatsächlichen Zugabschluss des Zweigs.
Übersteigt der gemeinsame Rez-Preis mit der belegten Mindestreserve die
Kasse, enthält `exit.alternatives` den getrennten Versuch. Ohne Zeitnachweis
gilt hier die Rechnung ohne Reserve. Die fehlende Frist bleibt offen.
Ein unbekannter Einzelpreis löst keine solche Suche aus.

Bis zu sieben inaktive ICE werden als physische Quellen einzeln zugelassen
oder ausgeschlossen. Die leere und die volle Menge zählen mit. Bei mehr
ICE meldet `limit` die Grenze, ohne einen Teil des Bretts zu unterschlagen.
Die Verteidigung berechnet für jede erlaubte Menge alle örtlichen Antworten
neu. Der volle Satz muss die ursprüngliche Rechnung reproduzieren.
Bereits aktive ICE bleiben aktiv. Bei einer Auswahl mit variablem Preis
werden die Preisvarianten derselben Quelle nicht einzeln erzwungen.

* `eligible` erlaubt eine Quelle. `selected` nennt die in der Rechnung
  tatsächlich verwendeten ICE mit dem höchsten je Instanz angesetzten
  Preis. Mehrere Teilmengen können dieselbe Rechnung ergeben.
* `quoted`, `unfunded` und `open` trennen bezahlbare Berechnungen, gemeinsame
  Fehlbeträge und sonstige Unsicherheit. Nur die erste Gruppe liefert
  Werte für die Gegenüberstellung. `minimumAccessMask` verweist auf eine
  Zeile mit dem kleinsten bedingten Zugriff am betrachteten Fort, bei
  Gleichstand mit dem niedrigsten Rez-Preis.
* `blocksTarget` zählt Zeilen ohne modellierten Zugriff auf das Fort.
  `blocksTerminal` zählt Zeilen unter der zum Sieg nötigen Punktegrenze
  über alle Ziele. `blocksBoth` erfordert beides in derselben Rechnung.
  Das Minimum der jeweils erreichbaren Punkte und der niedrigste örtliche
  Zugriff können zu unterschiedlichen Antworten gehören.

Die Zahlen gelten für den Angriffshorizont und die sichtbaren Mittel.
Die Corp erhält keinen bindenden Rez-Auftrag. Tatsächliche Zahlungen,
spätere Umrüstungen und wiederholte Begegnungskosten separat prüfen.
Der ursprüngliche Befund `joint_defense_and_score_budget_unfunded`
bleibt für die Entscheidung bestehen.

### Frist, erste Marker und Zugriffsweg am selben Fort

Die private Beobachtung hält für das sofortige Zugende in
`observation.waitWindow` und für jeden berechneten Übergang in
`observation.previews[].position.agendaWindow` fest, welche Agenda wo
liegt. Sie verwendet den [Blick der Corporation](../../../packages/ai/src/plans/corp-agenda-observation.ts)
am Beginn des Vergleichs und beim projizierten Übergang zum Runner.
Eine offene Fortsetzung ohne solchen Übergang hat keinen Eintrag.
Eine frühere tatsächliche Wertung steht in den erzielten Punkten.

- `prior` bezieht sich auf dieselbe Kopie vor dem ersten Schritt.
  `firstMarker` bedeutet, dass die Agenda jetzt Marker trägt und vorher
  noch keine trug oder noch nicht auslag. Auch zwei Entwicklungen im
  selben Weg erfüllen diese Bedingung. `publicFace` beschreibt die
  Sichtbarkeit auf dem Brett. Ein früherer Blick des Runners auf eine
  Karte lässt sich daraus nicht ablesen.
- `timing` enthält den Nachweis der Engine für den nächsten Corp-Zug
  mit verbleibenden Entwicklungen und Mindestguthaben oder den Grund,
  weshalb der Nachweis fehlt. Das ist eine Bedingung an das Überleben
  der Agenda und die spätere Kasse.
- `access` gehört genau zum genannten Fort im bereits berechneten
  Runner-Fenster. Bei unklarer Abwehr bleibt der Wert offen.
  Die normale Vorschau reserviert dabei keine weiteren Wertungskosten.
  Die gesonderte Entwicklungsprüfung zeigt daneben die Rechnung mit
  Mindestreserve für die gewählte Agenda. Der Bruch gibt den bedingten
  Zugriff im Modell an. Die Angriffswahl bleibt offen.

Die Beobachtung liegt außerhalb von Stellungswert, Trainingsmerkmalen
und Ausführungsbindung. Beim Lesen zuerst die Frist der gleichen Kopie
vergleichen, dann Marker, Zugriff und verfügbares Geld. In 2/208
ermöglicht der erste Marker die rechtzeitige Wertung trotz vier
Angriffen. In 43/98 stiehlt der Runner in beiden Varianten die Agenda.
In 57/72 führt nur der markierte Weg zum sofortigen Angriff. Die Fälle
rechtfertigen kein gemeinsames Vorzeichen für einen Marker.

## Nachrechnung vollständiger Zugenden

Bei einer Enthaltung zeigt `measuredComparison` für mindestens zwei
vollständige Wege eine getrennte Nachrechnung. Die ursprünglichen
Angebotsnummern, der Ausgangskontext und die zum Entscheidungszeitpunkt
abgeleiteten Merkmale bleiben erhalten. Nur die vollständigen Zugenden
gehen ein. Eine offene Vorauswahl hat keinen messbaren Rückstand.
Die Nachrechnung enthält weder einen neuen Folgevertrag noch eine
alternative Auswahl. Der normale Vergleich und seine Gleichstandsregel
bleiben unverändert.

Für den Vergleich müssen die vollständigen Wege am selben gemessenen
Runner-Fenster enden und die Reserve decken. Bei einem terminalen
Spielende oder einer ausgeschöpften Suche in der Gruppe bleibt die
Nachrechnung mit Begründung aus. Ein fehlender Ausblick in einer
ansonsten projizierten Gruppe oder ein Widerspruch im gemeinsamen
Ausgangskontext ist ein Datenfehler. Ein offener Weg kann weiterhin
besser als jeder bekannte Weg sein. Die Beträge gelten nur für die
aufgezeichneten Fortsetzungen.

### Bekannte Kosten und offene Karten

`decision.immediate` zeigt im offenen Portfolio für **jeden** Einstieg
den Klick-, Credit- und Punktpreis. Die vorhergesagten Bestände direkt
danach stammen nur aus dem ersten vollständig projizierten Schritt.
Beim freiwilligen Ziehen steht der Preis fest. Die Folge bleibt an der
Informationsgrenze offen. Eine mögliche Ersatzziehung oder spätere
Benutzung der gezogenen Karte erhält keinen erfundenen Ertrag.

`decision.linear.known` ordnet dieselben vollständigen Wege wie
`measuredComparison` zusätzlich mit dem linearen Entwurf ohne weiteres
Sparziel. Die Angebotsnummern bleiben erhalten. Bei einer nicht
abgedeckten Aufgabe gibt es keinen Teilpreis. Die ausgeschlossenen
Wege haben weder Wert noch Rang. Der gesamte Vergleich bleibt offen.
Ein leerer Teilvergleich ist keine Bewertung mit null Punkten.

Bei 16/236 steht die Entwicklung in der Teilrechnung von B mit 19 vor
dem Geldklick mit 6. Der lineare Entwurf gibt der früheren möglichen
Wertung zehn Punkte, zieht für die höhere Exposition aber rund 12,417 ab.
Damit liegt Geld bei −4 vor der Entwicklung mit rund −6,417. Das
zusätzliche Ziehen bleibt offen. Beide Teilrechnungen sind nachträglich.

### Schutzsuche vor dem Kartenziehen

Für einen erkannten Schutzbedarf zeigt `observation.draws` den damaligen
[Suchauftrag der Verteidigung](../../../packages/ai/src/runtime/corp-economy/corp-defensive-draw.ts).
`protectionDraws` im selben Fenster verbindet ihn mit dem Planvergleich.
Den Ort aus `fort` und der Bindung ablesen. Der Projektname kann nach
der Eröffnung eines neuen Forts noch auf den alten Wunsch verweisen.
Beispiel für die Gegenüberstellung mit einem Geldklick bei Aktion 99

```powershell
corepack pnpm exec tsx scripts/corp-decision-report.mts C:\Projekte\NETGRID\data\local\phase1-geld\archive\25.gz 163
```

- `present` bedeutet, dass der Auftrag die endgültige Unterstützungsliste
  erreicht. `option` gibt seinen Platz im Vergleich an, `selected` seine
  Wahl. Bei `sameCommand` kann derselbe Befehl für einen anderen Zweck
  übrig geblieben sein. Für den Vollzug weiterhin `execution` lesen.
- `handAfter` zählt den Bestand nach dem Ziehen. `clicksAvailable` zieht
  vom aktuellen Vorrat den Ziehpreis und die Pflichtklicks `hardClicks` ab.
  `sameTurn` prüft Zeit und Handgrenze für einen anschließenden Einbau.
  `cleanup` setzt dafür den Verbrauch einer Handkarte voraus.
- `suitable` von `remaining` zählt die verbleibenden Kopien, die bei
  [angenommener Aktivierung](../../../packages/ai/src/runtime/corp-economy/corp-score-defense-draw-density.ts)
  den bedingten Zugriff am Ziel senken. Der Abgleich `reconciled` zählt
  diese Kartentypen mit `knownCorpRdDefinitionCounts` erneut. `inventory`
  unterscheidet Übereinstimmung, Abweichung und fehlende Bestandsrechnung.
  Der Anteil allein sagt weder Bezahlbarkeit noch vollständigen Schutz voraus.

Die [Rechnung für einen Klick](../../../packages/ai/src/simulation/corp-protection-draw.ts)
steht in `oneClick`. Sie verlangt einen freien Planvergleich mit genau zwei
Angeboten. Beide kosten je einen Klick, keine Credits und keine Punkte.
Das eine zieht genau eine unbekannte Karte, das andere bringt nachweislich
einen Credit. Bei abweichenden Voraussetzungen bleibt die Rechnung leer.

`scoreReserve` betrachtet die bereits ausgewiesene Wertungsreserve.
`waitingRez` betrachtet den gemeinsamen Rez-Preis beim sofortigen Warten,
sofern die gemessene Ausgangslage Kasse, freie Mittel und Rez-Preis in
Einklang bringt. Die beiden Ziele können gemeinsame Kosten enthalten.
Sie werden einzeln gerechnet. Für jedes Ziel gilt mit dem Puffer
`f = Kasse − Ziel` dieselbe [Liquiditätsfunktion](../../../packages/ai/src/simulation/corp-linear-comparison.ts)
wie im linearen Entwurf.

- `gain = L(f + 1) − L(f)` mit `L(f) = min(2, max(0, f)) − 6 max(0, −f)`.
- `firstPositiveExtraCost = max(0, f − 1)` ist der kleinste weitere Bedarf,
  bei dem der Credit einen positiven Wert hat.
- `exactClosureExtraCost` ist der weitere Bedarf, bei dem der eine Credit
  genau die Lücke schließt. Er beträgt `f + 1`. Bei bereits größerer
  Unterdeckung ist das unmöglich und der Eintrag bleibt leer.

Der Beitrag beschreibt nur die Liquidität. Die unbekannte Karte, ihr
Einsatz und ihr Nutzen bleiben offen. Daraus entsteht keine Rangfolge.
Das tatsächliche Ziehergebnis gehört ausschließlich zur späteren Kontrolle.

Im Simulator stellt [`explainCreditVsProtectionDraw`](../../../packages/ai/src/simulation/corp-credit-vs-protection-draw.ts)
für dasselbe Projekt die Lücke vor und nach dem Credit den verbleibenden
Klicks und Handplätzen gegenüber. [`explainProtectionDrawCopyBound`](../../../packages/ai/src/simulation/corp-protection-draw-copy-bound.ts)
braucht zusätzlich die damalige Corp-Eingabe und den gebundenen Schutzbedarf.
Es zählt nur der gewöhnliche Einbau im selben Zug. Acht geeignete Kopien
ergeben im kontrollierten Fall auf dem letzten Klick null rechtzeitig
einbaubare Kopien. Mit einem freien Klick bleiben bis zu acht möglich.
Eine Kostengrenze darf Kopien erst ausschließen, wenn Rabatte, alternative
Zahlungen, weitere Geldklicks und getrennte Reserven berücksichtigt sind.
Bei unklarem Bestand bleibt die Obergrenze offen. Sie ist keine
Trefferwahrscheinlichkeit.

### Geld, Ziehen und Operationen vor dem Klick

Der private [Vergleich](../../../packages/ai/src/simulation/corp-first-click-comparison.ts)
verwendet für jedes Angebot die erste [Vorschau](../../../packages/ai/src/simulation/corp-first-click.ts)
der laufenden Suche. Er lässt alle Angebotsplätze erhalten und verbraucht
keine zusätzlichen Suchschritte. Für den synthetischen Entwicklungsstart
genügt der folgende Aufruf. Er prüft die Wiederholung mit und ohne
Entscheidungsdiagnose und gibt das Ergebnis als JSON auf der Konsole aus.

```powershell
node --import tsx scripts/corp-decision-report.mts dev01 89 --first-click
```

Anstelle von `dev01` kann ein lokaler G2-Start stehen. Im gewöhnlichen
Spiel und ohne `firstClick` bleibt die Zusatzrechnung ausgeschaltet.

* **Geld.** Der [Finanzierungstest](../../../packages/ai/src/simulation/corp-one-credit-threshold.native.test.ts)
  zeigt, wann vier Credits für eine Operation mit Preis fünf genügen.
  Es müssen noch zwei Klicks verfügbar sein. `newly_payable` verlangt
  nach dem Geldklick ein eindeutiges natives Angebot für denselben Empfänger
  zum gebundenen Preis. Eine schon vorher mögliche Zahlung, eine andere
  Kopie oder ein bloß erreichter Reservewert genügen dafür nicht.
* **Ziehen.** `utilityToTieCredit` gibt den fehlenden Nutzen in
  Bewertungspunkten für eine gewöhnliche Ziehung an. `ordinaryInstallUpperBound`
  zählt höchstens die geeigneten Kopien, die zeitlich noch einzubauen wären.
  Ihr gemeinsamer Preis für Einbau und Rez kann offen sein.
* **Operation.** Preis, Bruttoeffekt und projizierte Nettoänderung stehen
  getrennt. Bei Index 88 verlässt eine Operation die volle Hand und eine
  Karte käme hinzu. Zwei Credits sind brutto angeboten. Eine Gutschrift
  von einem Credit würde den Kassenstand des Geldklicks erreichen.
  Die Informationsgrenze lässt den tatsächlichen Nettoeffekt offen.
  Die [Gegenprobe mit Night Shift](../../../scripts/lib/corp-operation-gross-draw.native.test.mts)
  erklärt die Trennung. Bei aktiver Investment Firm entscheidet erst
  eine weitere Wahl, ob null, ein oder zwei Credits frei verfügbar werden.
  Auch beim einfachen Geldklick kann diese Wahl anstehen.
  Die Reihenfolge der verdeckten Karten verändert die Vorabaussage nicht.

Für jeden Zweck zählt die Änderung derselben drei Bestandteile wie
bei der [linearen Endbewertung](../../../packages/ai/src/simulation/corp-linear-comparison.ts).
Ein fehlender Credit kostet sechs Punkte. Die ersten beiden freien
Credits bringen je einen Punkt. Ein verbrauchter Klick kostet drei,
eine weitere Karte über dem Handlimit fünf. Die Rechnung prüft Rez,
aktuelles Sparziel und Wertungsreserve getrennt, da sie sich überschneiden
können. Bei Index 22 liegen acht Credits schon über beiden Zielen.
Sowohl ein als auch drei sichere zusätzliche Credits ergeben deshalb
mit Klickkosten jeweils −3.

Die [Gegenprobe am selben Fort](../../../packages/engine/src/game/payment/corp-rez-reserve-overlap.native.test.ts)
zeigt die Bedeutung der Zahlungsquelle. Der Rez kostet drei Credits.
Bei zwei freien und zwei automatisch gebundenen Credits fließt nur ein
freier Credit ab. Der verbliebene freie Credit ermöglicht zusammen mit
einem Geldklick zwei Entwicklungen. Bei drei freien Credits ohne
gebundene Quelle reicht derselbe Geldklick für eine Entwicklung.
Der passende Breaker ermöglicht trotz derselben Zahlung den Zugriff.
Solange die Vorschau den freien Anteil nicht belegt, bleibt die
Verfügbarkeit für eine zweite Zahlung offen.

Nur ein vollständiger Vergleich sicherer Einnahmen mit demselben
eindeutigen Sieger unter allen geprüften Zielen darf die Wahl übernehmen.
Sonst benennt `abstain` den Grund und die deterministische Referenz B
entscheidet über die ganze Gruppe. Der Wert einer unbekannten Karte
bleibt offen. Widersprüchliche Eingaben brechen den Versuch ab.

### Bezahlbaren Schutz vor dem Ziehen schätzen

Wie viel bringt ein freiwilliger Ziehklick, wenn die Corp das gezogene
ICE mit dem nächsten Klick am vorgesehenen Fort einbauen will?
Im privaten Simulator prüft `--draw-funding` genau diese Verwendung.

```powershell
node --import tsx scripts/corp-decision-report.mts dev01 51 --draw-funding
```

Der [Simulator](../../../packages/ai/src/simulation/corp-draw-samples.ts)
baut für jede noch mögliche ICE-Sorte einen getrennten F&E-Stapel aus
Deckliste und sichtbarem Bestand. Die Engine zieht auf dieser Kopie und
liefert aktuelle Einbauangebote. Die echte Reihenfolge und der tatsächliche
Fund gehen in keine Rechnung ein. Jede verbliebene Kopie zählt gleich viel.
Das ist eine Modellannahme. Andere Karten tragen zu diesem direkten
ICE-Einsatz null bei. Ihr Nutzen für andere Zwecke bleibt offen. Der
zusätzliche Rechenaufwand fällt nur bei diesem Schalter an.

* **Geld und Zeit.** Die [Schutzprüfung](../../../packages/ai/src/simulation/corp-draw-funding.ts)
  hält die Pflichtklicks und die ausgewiesenen Credits frei. `reserve`
  trennt Zentralschutz, Aktion, weitere Entwicklungen und den Betrag nach
  der Wertung. Zum Geldziel kommt nur der bereits ausgewählte Rez am
  Projekt hinzu. Andere Sparziele werden getrennt geprüft. `short` gilt
  für die jetzige Kasse ohne weiteren Geldklick. Bei ungeklärten
  Zahlungsquellen oder offenen Fällen bleibt die Entscheidung bei B.
* **Wirkung.** `metShare` zählt die Kopien mit erfülltem Schutzbedarf
  im Verhältnis zu allen verbliebenen Karten. Ungeklärte Fälle erweitern
  die obere Grenze. Auch ein kleinerer Rückgang des Zugriffsrisikos
  kann einen Beitrag leisten. Die [Bewertung](../../../packages/ai/src/simulation/corp-draw-value.ts)
  nimmt einen Angriff auf das vorgesehene Fort an. Sie multipliziert
  die Verringerung der Zugriffswahrscheinlichkeit mit den Agendapunkten
  und dem bisherigen Risikopreis von 13. Fehlen dem Runner höchstens
  zwei Punkte zum Sieg, gilt 22. Hinzu kommen die Änderungen bei
  freien Credits, Klicks und überzähligen Handkarten.
  Der Einbau bleibt freiwillig. Negative Beiträge zählen deshalb null.
* **Frist.** `optionValue` mittelt den bedingten Nutzen. `window` zeigt
  für wirksame Kopien, ob die Agenda schon dort liegt, im selben Fort
  erreichbar ist oder ein Klick bzw. Angebot fehlt. Nach einem neu
  projizierten Agendaeinbau bleibt `immediateValue` bis zur erneuten
  Prüfung der Verteidigung offen. Ohne verbleibenden Agenda-Klick
  entsteht vor dem nächsten Runner-Zug kein Schutz dieser Agenda im Fort.

Nur beim direkten Paar aus einem gewöhnlichen Credit und einer
Schutzsuche ohne konkurrierenden Zahlungsauftrag darf die Schätzung
die Wahl verändern. Der Geldpreis `hurdle` enthält auch den Unterschied
am Handlimit. Der sofortige und der bedingte Vergleich müssen unter
allen geprüften Geldzielen dieselbe eindeutige Richtung ergeben.
Bei einer abweichenden Frist steht in `abstain` der Grund `agenda_window`.

| Entwicklungsstart `dev01` | Ergebnis vor dem Ziehen | Ausgeführter Befehl |
| --- | --- | --- |
| Index 21, acht Credits, zwei Klicks | Sieben von 46 Karten erfüllen den Schutzbedarf. Die achte geeignete Kopie kostet fünf Credits beim Rez. Drei verbleibende Credits reichen für die vier Entwicklungen nicht aus. | B zieht. Nach Ziehen und ICE fehlt in allen sieben Fällen der Klick für die Agenda aus HQ. |
| Index 50, null Credits, drei Klicks | Keine der 43 Karten finanziert sofortigen Schutz mit vier Credits Reserve. Der Geldklick bringt sechs Bewertungspunkte. | Der Versuch nimmt einen Credit. Der Vergleich ohne Schätzung zieht. |

Bei Index 21 ergibt ein verhinderter Zugriff auf drei Agendapunkte
einen Wert von 3 × 13 = 39. Der Einbauklick kostet drei Punkte. Fünf
Kopien verbrauchen zusätzlich zwei Punkte Liquidität, zwei weitere
lassen den Puffer intakt. Der bedingte Mittelwert beträgt damit
(5 × 34 + 2 × 36) / 46 ≈ 5,26. Ohne rechtzeitigen Agendaeinbau entfällt
dieser Vorteil. Der zusätzliche Credit bringt bei acht Credits ebenfalls
null Punkte. Die ersten 50 Befehle und Zustandsprüfsummen sind in beiden
Läufen gleich. `reference.firstDifference`
vergleicht am ersten Wechsel noch die Angebotsbindungen. Spätere
Stellungen sind keine gepaarten Vergleiche mehr.

Die [native Gegenprobe](../../../packages/ai/src/simulation/corp-draw-install-funding.native.test.ts)
hat die Agenda bereits im Fort. Beide ICE stoppen den kontrollierten
Run. Bei vier Credits lässt ein Rez für zwei die beiden Entwicklungen
und die Wertung zu. Nach einem Rez für drei fehlt die zweite Entwicklung.
Ein zusätzlicher Geldklick vor dem Ziehen macht auch diesen Schutz
mit Reserve bezahlbar. Der [Vergleichstest](../../../scripts/lib/corp-draw-funding.test.mts)
prüft außerdem die verdeckte Reihenfolge, Enthaltungen und den
tatsächlich ausgeführten Befehl. Die Spielstärke bleibt offen.

**Was ein zusätzlicher Klick ändert.** Im kontrollierten Gegenfall zu
Index 21 erhält die Corp drei Klicks. Die Engine projiziert die Agenda
bei allen sieben finanzierbaren Kopien in das durch das ICE eröffnete
Fort. Die erneute Schutzprüfung am Anfang des Runner-Zugs bestätigt
fünfmal einen Rez für vier und zweimal einen Rez für zwei Credits.
Die vier Credits für Entwicklungen bleiben jeweils frei. Der
[unabhängige Test mit ausgeführtem Run](../../../packages/ai/src/simulation/corp-drawn-ice-agenda-window.native.test.ts)
zeigt die Frist bei gleicher Kasse und gleichem ICE. Mit zwei Klicks
stoppt das ICE den Run auf ein leeres Fort, mit drei Klicks schützt es
die eingebaute Agenda.

### Was bringt das zusätzliche ICE?

Für den Schutzgewinn zählt, wie sich das Zugriffsrisiko für dieselbe
Agenda am Beginn des Runner-Zugs ändert. Drei Gegenproben vergleichen
nach derselben Ziehung den Einbau mit dem Verbleib des ICE in HQ.
Der freie Klick ohne Einbau bleibt ungenutzt. Die Werte gelten jeweils
für einen Angriff auf das angegebene Ziel.

| Stellung | Ergebnis der Gegenprobe |
| --- | --- |
| [Neues Fort](../../../packages/ai/src/simulation/corp-draw-agenda-access-pair.native.test.ts) | Ohne ICE stiehlt der Runner die Agenda für zwei Punkte. Mit ICE stoppt der Run. Der Rez kostet drei der vier Credits. Die Probe prüft den Zugriff ohne Reserve für Entwicklungen. |
| [Bereits geschütztes Fort](../../../packages/ai/src/simulation/corp-draw-redundant-ice.native.test.ts) | Das aktive ICE stoppt beide Runs. Die zweite Schicht kostet einen Klick und einen Credit. Ihr Rez wäre bezahlbar, bleibt aber ungenutzt. Der Schutzgewinn ist null. |
| [Zweite Agenda in HQ](../../../packages/ai/src/simulation/corp-draw-hq-remote-tradeoff.native.test.ts) | Der Einbau schützt das Fort. In HQ bleibt die zweite Agenda allein zurück. Bei einem HQ-Zugriff steigt der Erwartungswert von einem auf zwei Agendapunkte. Ohne zweite Agenda bleibt er bei null. HQ und Fort sind alternative Angriffsziele. |

Die [Wahl zwischen Geld und Ziehen](../../../packages/ai/src/simulation/corp-credit-or-drawn-ice.native.test.ts)
beginnt bereits vor dem ersten Klick. Bei fünf Credits stoppt das
vorhandene ICE nach einem Geldklick den Run. Die übrigen drei Credits
reichen im nächsten Corp-Zug für die drei Entwicklungen und die Wertung.
Nach Ziehen und Einbau stoppt der Run ebenfalls. Je nach aktiviertem ICE
bleiben jedoch nur ein oder zwei Credits. Bei sechs Startcredits reicht
das Geld nach dem Einbau, wenn die Corp das günstigere neue ICE aktiviert.

Für die Bewertung vor dem Ziehen bleibt die Karte unbekannt. Die
Gegenproben liefern Vergleichsfälle für den Simulator. Sie zeigen weder
die Häufigkeit dieser Stellungen noch die Spielstärke der Auswahl.

### Drei Wege bis zum Runner-Zug vergleichen

`--draw-funding` liefert im privaten Bericht zusätzlich
[`drawComparisons`](../../../packages/ai/src/simulation/corp-draw-comparison.ts).
Der [Recorder](../../../packages/ai/src/simulation/corp-strategy-recorder.ts)
übernimmt die Daten bei eingeschalteter Erklärung nach erfolgreichem Replay.
Der Kontrolllauf ohne diese Erklärung prüft dieselben Bewertereingaben,
Befehle und Zustandsprüfsummen. Der bisherige Vergleich mit und ohne
Ziehschätzung steht weiterhin unter `reference`.

* `credit` nimmt vor der Ziehung einen Credit und nutzt den vorhandenen
  Schutz. `withIce` und `withoutIce` beginnen mit derselben hypothetischen
  Ziehung. Eine Agenda aus HQ wird, soweit möglich, am gebundenen Ort
  installiert. Bereits installierte Agenden bleiben dort. Freie Klicks
  bleiben ungenutzt. `definitionId` benennt die ICE-Sorte aus dem bekannten
  Deckbestand. `copies` gewichtet ihre Kopien. Die übrigen Karten
  (`otherCards`) fließen in die [lineare Bewertung](#geld-und-ziehen-linear-bewerten) ein.
* Die [Schutzprüfung](../../../packages/ai/src/simulation/corp-draw-runner-window.ts)
  liest den Beginn des Runner-Zugs für jeden Weg neu. `defense` darf die
  verfügbare Kasse einsetzen. `scoring` hält zusätzlich den Schutz der
  Zentralen, die verbleibenden Entwicklungen und den Betrag nach der Wertung
  frei. `balanceAfterDefense` zeigt den Überschuss oder Fehlbetrag nach dem
  Rez aus `defense`. Die Reserve belegt die Finanzierung, der tatsächliche
  Wertungszeitpunkt bleibt offen.
* In `vsKeep` und `vsCredit` bedeutet ein positiver Wert von
  `accessReduction` weniger Zugriff durch den Einbau. Für
  `reservedAccessReduction` gilt dasselbe mit Reserve. `hqExpectedIncrease`
  beschreibt zusätzlich gefährdete Punkte bei erfolgreichem HQ-Zugriff.
  Die beiden Angriffsziele werden getrennt ausgewiesen. Fehlt auf einem Weg
  die Agenda im Fort, entfällt die Differenz. Die Zählungen `counts` und
  `reservedCounts` beziehen sich auf `vsKeep` und trennen unerreichbare
  Folgen (`unreachable`) von fehlendem Wissen (`open`).

| [Kontrolle](../../../scripts/lib/corp-draw-funding.test.mts) | Ergebnis |
| --- | --- |
| `dev01` bei Index 21, zwei Klicks | Bei allen 18 ICE-Kopien fehlt nach dem Einbau der Klick für die Agenda. Sie bleibt unter drei Karten in HQ. Ein HQ-Zugriff gefährdet durchschnittlich einen Punkt, höchstens drei. |
| Dieselbe Stellung mit einem zusätzlichen Klick | Acht der 18 ICE-Kopien verhindern den Zugriff auf die Agenda. Sieben davon lassen die vier Credits für die Entwicklung frei. Zehn verändern die Zugriffschance nicht. Insgesamt liegen noch 46 Karten in F&E. |
| `dev01` bei Index 50, keine Credits | Die Agenda erreicht das Fort. Keine der 17 ICE-Kopien senkt die Zugriffschance. Auch der Geldklick allein schützt die Agenda noch nicht. |

### Geld und Ziehen linear bewerten

Im [privaten Bericht](#bezahlbaren-schutz-vor-dem-ziehen-schätzen) zeigt
`drawComparisons[].linear`, welcher erste Klick für die gebundene Agenda
günstiger wäre. Die [Rechnung](../../../packages/ai/src/simulation/corp-draw-linear.ts)
verwendet dieselben [Gewichte](corp-linear-evaluation.md#erster-zahlenvorschlag)
wie der Vergleich der Zugenden. Sie beeinflusst weder die angebotenen
Pläne noch den ausgeführten Befehl.

```text
Stellung  = gewertete Punkte + Zeitbonus + mögliche Punkte
          + Liquidität + Klickwert − Handüberhang − Zugriffsrisiko − Sieggefahr
Geld      = höchster Stellungswert nach einem Credit
Karte(k)  = höchster Stellungswert nach dem Ziehen der Sorte k
Ziehen    = Summe über k von Kopien(k) × Karte(k) / verbleibende Karten
Vorsprung = Ziehen − Geld
```

Die Corp kann eine Agenda in HQ behalten oder am vorgesehenen Fort
einbauen. Erst wenn die gezogene Karte bekannt wäre, kann sie zusätzlich
zwischen Behalten und legalem ICE-Einbau wählen. Der Mittelwert umfasst
auch alle anderen Karten. Sie bleiben für diese Kontrollrechnung in HQ
und verändern die Risiken in HQ und F&E. Die [Erweiterung um Geldoperationen](#gezogene-geldoperationen-bewerten)
prüft zusätzlich das sofortige Ausspielen. Die echte Reihenfolge in F&E
und das tatsächliche Ziehergebnis bleiben unbekannt.

Die [Verteidigung](../../../packages/ai/src/corp/defense/corp-agenda-window-risk.ts)
begrenzt die möglichen Zugriffe auf alle Ziele zusammen durch die Klicks
und Credits des Runners. Sie liefert eine Obergrenze für gefährdete Punkte.
Die Corp zahlt jeden Rez einmal und reserviert die fehlenden Entwicklungen
sowie den nötigen Restbetrag nach der Wertung. Reicht die Kasse nur für
einen Teil der gewünschten Verteidigung, bewertet der Simulator die
[gemeinsam bezahlbaren Varianten](../../../packages/ai/src/corp/defense/corp-agenda-window-alternatives.ts)
einzeln. Nur eine finanzierte Agenda im Fort erhält einen Zeitbonus,
wenn Klicks und Pflichtziehungen bis zur möglichen Wertung reichen.

* `creditOptions` und `cases[].options` zeigen die Wege und die Beiträge
  je Stellung. `leaders` enthält alle besten Wege. `margin` ist bei einem
  Vorteil für Ziehen positiv. `contributions` zerlegt den Vorsprung,
  sofern die besten Wege denselben Wert nicht auf verschiedene Weise erzielen.
* Für eine Empfehlung müssen alle Kopien und alle untersuchten legalen
  Fortsetzungen bewertet sein. Andernfalls nennt der Bericht unter
  `reason` den Grund für `open`. Fehlt ein legales Einbauangebot, bleibt
  Behalten möglich.
* `withoutThreat` ermittelt die besten Wege neu, wenn nur der Abschlag
  von 238 für einen möglichen Runner-Sieg entfällt. Das übrige Risiko zählt weiter.

| [Kontrolle](../../../scripts/lib/corp-draw-funding.test.mts) | Vorsprung Ziehen | Ohne Abschlag | Erklärung |
| --- | ---: | ---: | --- |
| `dev01`, Index 21 | −32,52 | −6,65 | Nach dem Geldklick bleibt ein Credit Puffer (9 − 4 Rez − 4 Entwicklungen). Beim Ziehen entfällt dieser eine Bewertungspunkt. Über 46 Kopien kommen 20 × 13 / 46 für gefährdete Punkte und 5 × 238 / 46 für einen möglichen Runner-Sieg hinzu. Der Versuch zieht hier weiterhin. |
| `dev01`, Index 50 | −6 | −6 | Bei beiden Wegen bleibt die Agenda am besten in HQ. Der Credit verringert den Fehlbetrag für die Entwicklung. Der Versuch nimmt Geld. |
| [Acht Karten, davon ein nützliches ICE](../../../packages/ai/src/simulation/corp-draw-visible-breaker.native.test.ts) | +2,625 | +2,625 | Der verhinderte Zugriff bringt 26 Punkte. Einbauklick und Puffer kosten fünf. Nur eine von acht Kopien erzielt diesen Vorteil. Mit sichtbarem Brecher bleibt das ICE besser in HQ und die ersten Klicks sind gleichauf. |

Bei der Gegenprobe mit drei Klicks und acht Credits lassen die sieben
lokal bezahlbaren ICE nach dem Schutz der Zentralen keinen Vorteil
gegenüber Behalten übrig. Bei zwölf Credits lohnt sich ihr Einbau in
allen sieben Fällen. Auch die [Anzahl der HQ-Zugriffe](../../../packages/ai/src/simulation/corp-draw-hq-multiaccess.native.test.ts)
zählt. Bei einer Agenda für zwei Punkte und einem ICE in HQ sinkt der
Erwartungswert eines Zugriffs auf einen Punkt. Bei zwei verschiedenen
Zugriffen bleiben beide Punkte gefährdet.

### Gezogene Geldoperationen bewerten

Der [Einkommensvergleich](../../../packages/ai/src/simulation/corp-draw-income.ts)
erweitert dieselbe Rechnung unter `drawComparisons[].income`. Mit
`linear` bleibt die gezogene Operation in HQ. `income.cashOnly` erlaubt
zusätzlich die sofortige Auszahlung ohne weitere Ziehung. `income`
umfasst auch Auszahlungen mit einer oder zwei weiteren Karten.
`change` misst den Unterschied zum bisherigen Vorsprung von Ziehen.
Alle drei Rechnungen verwenden dieselben Gewichte und dieselbe
Ausgangsstellung. Sie laufen nur im privaten Erklärungsbericht.

1. Nach dem Ziehen muss ein aktuelles Angebot genau diese Kopie betreffen.
   Ohne Angebot bleibt Behalten möglich. Der Ausspielpreis muss vor der
   Auszahlung finanzierbar sein. Bei *Accounts Receivable* reichen vier
   Credits nicht. Bei fünf zahlt die Corp fünf und erhält neun. Das ergibt
   vier zusätzliche Credits. Der Einbau der Agenda braucht einen eigenen
   Klick. Die Beiträge ergeben sich aus dem erreichten Zustand.
2. Zieht die Operation weitere Karten, spielt die Engine die
   [möglichen Folgen](../../../packages/ai/src/simulation/corp-draw-income-outcomes.ts)
   auf getrennten Kopien des rekonstruierten Decks durch. Jede Kartenfolge
   zählt mit ihrer Häufigkeit ohne Zurücklegen. Erst danach kann die Corp
   den Ort der Agenda wählen. Bei einer erforderlichen
   [Ablage](../../../packages/ai/src/simulation/corp-draw-income-discard.ts)
   prüft sie jeden legalen Abwurf, der das betrachtete Projekt erhält.
   Die Folge endet am Beginn des Runner-Zugs. Weitere gezogene Karten
   verändern die Stellung, werden in diesem Vergleich aber nicht gespielt.
3. Der **Mittelwert nach Ausspielen** tritt gegen Behalten an. Die Corp
   kennt die zusätzlichen Karten beim Ausspielen noch nicht. `cases[].gain`
   misst den Vorteil der zusätzlichen Option für diese Kartensorte.
   Erst für die Wahl des ersten Klicks zählt ihr Anteil am gesamten Deck.

```text
Karte(k) = max(Wert beim Behalten, Mittelwert nach Ausspielen)
Änderung = Summe über k von Kopien(k) × Vorteil(k) / verbleibende Karten
```

Offene Zahlungen, unklare Wirkungen, eine ungeklärte Pflichtziehreserve
oder eine ausstehende weitere Wahl lassen die betroffene Rechnung offen.
`reason` benennt die Grenze. Ein Bruttobetrag allein belegt kein Einkommen.
Der vollständige Vergleich kann wegen der zusätzlichen Ziehungen und
Ablagen erheblich mehr Rechenzeit als die bisherige Rechnung benötigen.

| [Entwicklungsstart](../../../scripts/lib/corp-draw-funding.test.mts) | Ohne Ausspielen | Mit Ausspielen | Grund |
| --- | ---: | ---: | --- |
| `dev01`, Index 21 | −32,52 | −32,52 | Nach dem Ziehen bleibt ein Klick. Für alle sieben Kopien ist der Einbau der Agenda wertvoller als das sofortige Einkommen. Ohne den Abschlag für einen möglichen Runner-Sieg bleibt der Geldklick um 6,65 Punkte vorn. |
| `dev01`, Index 50 | −6 | −5,16 | Bei leerer Kasse bringt die Nachtschicht zwölf Punkte Liquidität und kostet drei für den Klick. Bei der Tagschicht sind es sechs abzüglich drei. Je drei Kopien ergeben (3 × 9 + 3 × 3) / 43 ≈ 0,84 Punkte Zusatznutzen. |

In der [kontrollierten Gegenprobe](../../../packages/ai/src/simulation/corp-draw-income.native.test.ts)
hat die Corp einen Credit und drei Klicks. Eine sofortige Auszahlung von
drei Credits ermöglicht noch den Einbau und finanziert die vier fehlenden
Entwicklungen. Das bringt 18 Punkte für Liquidität, acht für das mögliche
Wertungsfenster und kostet gegenüber Behalten zwei Klicks zu je drei
Punkten. Bei zwei passenden Kopien unter acht liegt Geld um einen Punkt
vorn, bei drei Kopien Ziehen um 1,5. Der Vergleich prüft die Bewertung
dieser Möglichkeiten. Ob sie eine Partie verbessern, ist offen.

Die [Gegenprobe zu den Ausspielkosten](../../../packages/ai/src/simulation/corp-draw-income-cost.native.test.ts)
trennt die Bezahlbarkeit einer Operation vom Klick für den Agendaeinbau.
Die [Gegenprobe zu Nacht- und Tagschicht](../../../packages/ai/src/simulation/corp-draw-income-redraw.native.test.ts)
prüft das veränderte Zugriffsrisiko in HQ nach zusätzlichen Ziehungen.

### Einen freien Klick für Geld nutzen

Der [Vergleich der verbleibenden Klicks](../../../packages/ai/src/simulation/corp-draw-remaining-click.ts)
prüft für beide Einstiege dieselbe Frage. Lohnt es sich, am Ende des
betrachteten Wegs noch **einen** Klick für einen Credit auszugeben?
Die bisherige Stellung mit freien Klicks bleibt die Vergleichsbasis.
Das ist keine Anweisung, den Zug vorzeitig zu beenden.

Die [zentrale Formel](../../../packages/ai/src/simulation/corp-linear-comparison.ts)
bewertet einen fehlenden Credit mit −6 und einen freien Klick mit +3.
Die Fachmodule liefern etwa Finanzbedarf und Zugriffsrisiko. Wie stark
diese Folgen zählen, bestimmt die gemeinsame Formel für alle Angebote.
Bei einer Lücke bringt der Credit zunächst 6 − 3 = 3 Punkte. Sobald er
eine Wertung oder eine andere Verteidigung ermöglicht, zählt die neu
berechnete Stellung. Bei ausreichender Reserve kann der freie Klick
wertvoller bleiben. Die Gewichte bleiben für die Gegenprobe gleich.

- In der [Planervorschau](../../../packages/ai/src/plans/corp-strategic-offers.ts)
  bezeichnet `forecast.remainingClicks` die Spanne freier Klicks.
  Nur der private Bericht enthält unter `drawComparisons[].remainingClicks`
  die bewerteten Angebote mit und ohne Geldklick.
  `extraCredit` markiert seinen Einsatz. Nach weiteren
  Ziehungen zählt `extraCreditWeight` die gewichteten Fälle, in denen
  der Geldklick eindeutig bevorzugt wird oder gleichauf liegt.
- Die Engine muss den Geldklick genau dort anbieten und bestätigen.
  Auch der etwaige Pflichtabwurf wird nach dem Klick neu geprüft.
  Ungeklärte Folgen lassen den erweiterten Vergleich offen. Ein hier
  fehlender Klick kann keinen früheren Einbau finanzieren.
- `creditGain` und `drawGain` zeigen den Mehrwert je Einstieg gegenüber
  `income`. Ihre Differenz `drawGain − creditGain` ist `change`.
  Eine positive `margin` spricht weiterhin für Ziehen.

In der [Gegenprobe mit neun Karten](../../../packages/ai/src/simulation/corp-draw-income.native.test.ts)
hat die Corp einen Credit und drei Klicks. Drei der neun Karten bringen
beim Ausspielen drei Credits. Bei einem Treffer verbrauchen Ziehen,
Ausspielen und Agendaeinbau alle Klicks. Bei den übrigen sechs Karten
kann die Corp nach dem Ziehen noch Geld nehmen. Damit gewinnt der
Ziehweg im Mittel 6/9 × 3 = 2 Punkte, der sichere Geldweg gewinnt drei.
Aus 0,67 Punkten für Ziehen werden 0,33 Punkte für Geld. Mit drei
Treffern unter acht bleibt Ziehen um 0,375 Punkte vorn.

Die [Gegenprobe mit einem Angriff](../../../packages/ai/src/simulation/corp-draw-install-funding.native.test.ts)
beginnt mit vier Credits und einer eingebauten Agenda. Die Corp zieht
ICE und baut es ein. Seine Aktivierung kostet drei Credits. Ohne
Geldklick bleibt ein Credit für zwei nötige Entwicklungen. Mit dem
letzten Geldklick stoppt die Corp denselben Angriff und wertet die
Agenda im nächsten eigenen Zug. Das Zugriffsrisiko in F&E bleibt bestehen.

Bei `dev01` ändert sich an Index 21 keiner der beiden Bestwerte.
An Index 50 gewinnen beide drei Punkte. Geld bleibt um 32,52 bzw.
5,16 Punkte vorn. Die Gegenprobe isoliert den Wert **einer** weiteren
Aktion. Sie bewertet weder alle Restzüge noch die Spielstärke.

### Geld vor Einbau oder Ausspielen nehmen

Der [Vergleich vor der Zahlung](../../../packages/ai/src/simulation/corp-draw-before-payment.ts)
ergänzt `remainingClicks` im privaten Bericht um `beforePayment`. Nach
dem ersten Geldklick oder der ersten Ziehung prüft er den Einbau der
gebundenen Agenda. Nach dem Ziehen prüft er außerdem das gezogene ICE
am vorgesehenen Fort oder die gezogene Geldoperation.

- `probes` unterscheidet ein schon vorhandenes Angebot (`already_offered`)
  von einem neu erreichbaren (`opened`), fehlender Zeit (`no_time`),
  einem fehlenden Geldklick (`no_credit`) und einem weiterhin fehlenden
  Angebot (`not_offered`). Die Rechnung ergänzt nur bislang fehlende
  Aktionen. Sie untersucht keine Reihenfolgeeffekte von zwei bereits
  möglichen Aktionen. Eine offene Folge blockiert die betroffene Aussage.
- Die Engine muss die passende Kopie am richtigen Ziel nach dem
  Geldklick neu anbieten. Bei der gezogenen Karte müssen die Vorschau
  und das [frische Angebot](../../../packages/ai/src/simulation/corp-draw-samples.ts)
  übereinstimmen. Bei einer Operation zählt die Auszahlung erst nach
  Zahlung. Der Geldklick darf danach kein zweites Mal eingesetzt werden.
- `cases[].gain` misst den Vorteil je Kartensorte gegenüber ihrer
  bisherigen besten Fortsetzung. `change` misst die Änderung des
  Vorsprungs von Ziehen nach Gewichtung mit den Kopien. Die Gewichte
  der Stellungsbewertung bleiben gleich.

**Bei drei Startklicks ist `cashControl` die aussagekräftigere Gegenprobe.**
Beide Einstiege dürfen zusätzlich die beiden übrigen Klicks für Geld
verwenden. `withoutPayment` und `withPayment` vergleichen diesen erweiterten
Bestand vor und nach Zulassung der neu bezahlbaren Aktionen. Die kürzeren
Wege bleiben erhalten. Die Gegenprobe ist keine vollständige Restzugsuche.

In der [Operationsprobe](../../../packages/ai/src/simulation/corp-draw-credit-before-operation.native.test.ts)
hat die Corp vier Credits und drei Klicks. Nach Ziehen und Geldklick
kann sie Accounts Receivable für fünf Credits ausspielen. Die Auszahlung
von neun lässt neun Credits und keinen Klick für die Agenda in HQ.
Bei fünf Startcredits führen beide Reihenfolgen zu zehn Credits. Bei
drei reicht das Geld weiterhin nicht. In der [ICE-Probe](../../../packages/ai/src/simulation/corp-draw-credit-before-ice.native.test.ts)
bezahlt der einzige Credit die zweite Schicht. Die drei Credits zur
Aktivierung fehlen. Den Angriff stoppt die erste Schicht auch allein.

Die [kontrollierten Vergleiche](../../../packages/ai/src/simulation/corp-draw-income.native.test.ts)
beginnen mit einer bereits eingebauten Agenda, vier Credits und drei
Klicks. Vier Credits sind für die Entwicklung reserviert. Zwei von acht
Karten sind Accounts Receivable. Positive Werte sprechen für Ziehen,
negative für Geld. Die Differenz der beiden rechten Spalten zeigt den Nutzen der
Vorfinanzierung.

| ICE-Aktivierung | Ein zusätzlicher Geldklick, mit Vorfinanzierung | Alle Geldklicks, ohne Vorfinanzierung | Alle Geldklicks, mit Vorfinanzierung |
| ---: | ---: | ---: | ---: |
| 2 Credits | −17,5 | −3 | −2,5 |
| 3 Credits | +4,5 | −20 | −14,5 |
| 5 Credits | +4 | −1 | +4 |

Für drei Credits Aktivierung erreichen drei sichere Geldklicks genau
die nötigen sieben Credits. Ein kürzerer Vergleich bevorzugt hier
irrtümlich Ziehen. Bei fünf Credits Aktivierung sind neun Credits
nötig. Nur die gezogene Operation erreicht dieses Ziel unter den
betrachteten Wegen. Ihr Vorteil von 20 Punkten bei zwei Treffern unter
acht Karten ergibt im Mittel fünf Punkte. Damit dreht sich die Wahl.

Bei [`dev01`](../../../scripts/lib/corp-draw-funding.test.mts) waren alle
betrachteten Einbauten und Geldoperationen schon angeboten. Der
vorgezogene Klick ändert an Index 21 und 50 nichts. Die zusätzliche
Gegenprobe mit drei Geldklicks an Index 50 erhöht den Vorsprung von
Geld von 5,16 auf 5,58 Punkte. Das sind Modellwerte, keine Gewinnraten.

### Finanzierungswege für dieselbe Agenda vergleichen

**Welcher erste Zug lässt die beste Fortsetzung offen?** Der private
[Vergleich](../../../packages/ai/src/simulation/corp-funding-comparison.ts)
in `drawComparisons[].financing` hält Agenda und Zielfort fest. Er lässt
auch den sofortigen Einbau zu. Mit `--draw-funding` läuft er neben der
bisherigen Auswahl. Die Planmodule und die Gewichte bleiben unverändert.

Die [Suche](../../../packages/ai/src/simulation/corp-funding-paths.ts)
nimmt vor und nach einer hypothetischen Ziehung dieselben Arten von
Angeboten an. Dazu zählen Grundgeld, sichtbare reine Geldoperationen,
Auszahlungen aktiver Karten und der Einbau von Agenda oder ICE am Ziel.
Die Engine liefert nach jedem Schritt die neuen Angebote und den
tatsächlichen Kontostand. Bei einem neuen Fort bindet der erste Einbau
dessen konkrete Kennung. Jede Zwischenstellung konkurriert mit ihren
Fortsetzungen. Ein freier Klick ist nach der [gemeinsamen Formel](corp-linear-evaluation.md#entwurf-der-linearen-bewertung)
drei Punkte wert.

- `direct.starts` zeigt je erstem Zug den besten Wert, den Rückstand
  `behind` auf den besten direkten Einstieg und die Indizes der gleich
  guten Fortsetzungen in `direct.options`. `affordable` bedeutet, dass
  mindestens eine Folge die eingebaute Agenda nach Abzug der angesetzten
  Verteidigung im betrachteten Wertungsfenster finanzieren kann.
- `protectedInTime` prüft zusätzlich die [Schutzvorgabe mit Rücklagen](../../../packages/ai/src/simulation/corp-draw-runner-window.ts)
  für das konkrete Fort. Die lokale Prüfung `protection` kann andere
  Aktivierungen als die gemeinsame Angriffsbewertung vorsehen. Deshalb
  muss auch `price.targetAccess` bei derselben Mittelverteilung die
  Vorgabe erfüllen. Bei nur ungeklärten Aussichten bleibt der Wert offen.
- `cases` optimiert erst nach der Ziehung je sichtbarer Karte. Für den
  Erwartungswert `draw` zählt jede physische Kopie einmal, unabhängig
  von der Zahl der Wege oder Gleichstände. Bei einer gezogenen Operation
  mit weiteren Ziehungen gilt die [Bewertung vor dem Nachziehen](#gezogene-geldoperationen-bewerten).
  In diesem Fall steht `steps: null` für die bedingte Fortsetzung.
  Eine leere Folge bedeutet Behalten.
- `margin` ist der Ziehwert abzüglich des besten direkten Werts.
  `directGain`, `drawGain` und `change` messen die Änderung gegenüber
  `beforePayment`, bei drei Startklicks gegenüber `cashControl.withPayment`.
  Unvollständige Bestände, offene Übergänge oder eine erschöpfte Vorschau
  lassen die Wahl offen. Pro Ausgangsstellung oder sichtbarem Ziehergebnis
  gelten vier Vorschauaktionen je Folge und insgesamt 256 geprüfte
  Übergänge. Verkauf von ICE und beliebige weitere Ziehungen während
  einer Folge sind außerhalb dieses Vergleichs.

Zwei unabhängige Engine-Prüfungen sichern die Grenzen der Suche.
Bei der [Operationskette](../../../packages/ai/src/simulation/corp-draw-funding-chain.native.test.ts)
reichen zwei Startcredits und drei Klicks für beide Operationen und den
Agendaeinbau. Mit einem Startcredit benötigen Geldholen und beide
Operationen alle drei Klicks. Bei der [Kampagne](../../../packages/ai/src/simulation/corp-draw-funding-payout.native.test.ts)
mit drei Credits Vorrat zahlen die beiden Klicks zwei und einen Credit.
Bei nur einem Credit entfällt das zweite Angebot vollständig.

**Wann kippt die Wahl?** In der [Gegenprobe](../../../packages/ai/src/simulation/corp-funding-comparison.native.test.ts)
liegt die Agenda bereits hinter ICE. Die Corp benötigt vier Credits für
die Agenda und fünf für die Aktivierung. Efficiency Experts in HQ
erhöht den Bestand von zwei auf fünf. Erst jetzt ist Accounts Receivable
bezahlbar und lässt nach Zahlung und Auszahlung neun Credits übrig.

| Lage bei der Entscheidung | Beste direkte Folge | Vorsprung von Ziehen |
| --- | --- | ---: |
| Beide Operationen in HQ, drei Klicks | Beide ausspielen, einen Klick behalten | −3 |
| Zweite Operation zweimal unter acht Karten, drei Klicks | Efficiency Experts | +2,5 |
| Derselbe Bestand, zwei Klicks | Efficiency Experts | −3 |

Mit drei Klicks bringen zwei Treffer je 8 Punkte und die übrigen sechs
Karten je −14. Der Mittelwert von −8,5 schlägt den direkten Wert von −11.
Mit zwei Klicks verdrängt die Ziehung eine der benötigten Aktionen.

Bei [`dev01`](../../../scripts/lib/corp-draw-funding.test.mts) an Index 21
reichen acht Credits. Vier sind für die Entwicklung eingeplant und vier
für Aktivierungen. Sofortiger Einbau erzielt −247 gegenüber −249 für
Geld und Einbau. Der freie Klick bringt drei Punkte, der zusätzliche
Credit nur einen. Bei einem Angriff sind weiterhin drei Punkte gefährdet.
An Index 50 führen drei Geldklicks mit 5,58 Punkten vor Ziehen. Dennoch
bleibt die Agenda im HQ und es fehlt ein Credit.

**Warum fehlt der direkte Einbau in der bisherigen Auswahl?** In beiden
Stellungen bietet ihn die Engine an. Das [Wertungsmodul](../../../packages/ai/src/corp/score/score-project-signals.ts)
erkennt die Agenda und meldet `corp_score_protection_required:new_remote`.
Der Einbau gelangt deshalb nicht als erster Zug in die gemeinsame Suche.
An Index 21 ist er bezahlbar, doch die Schutzvorgabe bleibt unerfüllt.
Der höhere lineare Wert allein rechtfertigt keine Freigabe. Die
Versuchspartie zieht an Index 21 und nimmt an Index 50 Geld.

### Schutz mit dem letzten Klick

**In der ursprünglichen Stellung ist der Ausschluss begründet.** Bei
[`dev01`, Index 21](../../../scripts/lib/corp-draw-funding.test.mts) hat
die Corp nach dem Einbau noch einen Klick und acht Credits. Das einzige
ICE in HQ ist Virizz. Allein beendet es keinen Run. Nach dem Einbau
dieses ICE oder einem Geldklick kann der Runner weiterhin mit Sicherheit
auf die Agenda zugreifen.

Der private [Vergleich](../../../packages/ai/src/simulation/corp-agenda-last-click.ts)
unter `financing.direct.lastClick` gruppiert die Zeilen von `direct.options`
nach dem konkreten Einbau mit genau einem freien Klick. `installation`
und `followUps` verweisen auf die Lage danach und die angebotenen
Fortsetzungen. `canHold` prüft das Fort ohne Rücklage. `protectedAfter`
enthält die Fortsetzungen, bei denen die Wertung im betrachteten Zeitraum
finanzierbar ist und das Fort bei derselben Aufteilung der
Aktivierungskosten die Zugriffsvorgabe erfüllt. `withoutWinningAccess`
beschränkt die Auswahl auf Wege ohne möglichen Runner-Sieg durch Zugriff,
`withoutExposedPoints` auf Wege ohne erreichbare Agendapunkte im nächsten
Runner-Zug. Bei unvollständiger Prüfung bleibt der Befund offen.

**Kontrollstellungen mit vier Credits Entwicklungsreserve** verwenden
einen Runner ohne sichtbaren Brecher und verlangen Zugriff 0. Die
[beiden Einbaureihenfolgen](../../../packages/ai/src/simulation/corp-draw-protection-after-install.native.test.ts)
erreichen dasselbe Schutzziel, wenn beide Karten im selben Fort landen.
Ein zweites neues Fort oder nur ein Startklick genügt dafür nicht.
Die [Einnahmeprobe](../../../packages/ai/src/simulation/corp-draw-protection-last-income.native.test.ts)
spielt auch die Geldoperation vor dem Einbau und prüft beide Reihenfolgen
mit einem echten Run.

| Lage nach Agendaeinbau | Was der letzte Klick leistet |
| --- | --- |
| Neues Fort, Data Wall 2.0 in HQ | Einbau kostet hier nichts, Aktivierung zwei. Mit fünf Credits kann die Corp den Run stoppen, mit sechs bleiben auch vier für die Agenda. |
| Wall of Static liegt bereits am Fort | Drei Credits zur Aktivierung ergeben sieben mit Reserve. Bei sechs reicht Grundgeld. Bei vier oder fünf reicht Efficiency Experts mit drei zusätzlichen Credits. Bei drei bleibt auch damit eine Lücke von einem Credit. |
| Variante von `dev01` mit Quandary anstelle von Virizz | Bei acht oder neun Credits kann die Corp nach vier für die Agenda entweder das Fort für zwei oder F&E für vier schützen. Nur das Fort zu schützen lässt einen möglichen Runner-Sieg über F&E zu. Bei zehn reichen die Mittel für beide Ziele. |

**Wo fällt die Folge heraus?** In der
[Planerprobe](../../../packages/ai/src/simulation/corp-agenda-last-click.native.test.ts)
lässt das Wertungsmodul den Einbau hinter Wall of Static bereits zur
[Verwahrung](../../../packages/ai/src/corp/score/agenda-safekeeping.ts)
zu. Das kann auch dann gelten, wenn die Entwicklung noch nicht voll
finanziert ist. Beim leeren neuen Fort verwirft es den sofortigen
Agendaeinbau. Die Verteidigung erkennt Data Wall 2.0 aber als finanzierte
Vorbereitung für genau diese Agenda.

Die folgenden Kontrollen verwenden dasselbe Deck mit acht erreichbaren
Punkten, zwei Klicks und sechs Credits. Nur der Ort des bereits aktiven
ICE wechselt. Die Zahlen sind lineare Modellwerte am Ende beider Klicks.

| Ungeschütztes Ziel | Reguläre Wahl | Zentrale schützen, dann Geld | Fort mit ICE und Agenda |
| --- | --- | ---: | ---: |
| Keines | ICE ins neue Fort, dann die Agenda dorthin | entfällt | 8 |
| HQ | ICE an HQ, dann Geld | 1 | 8 |
| F&E | ICE an F&E, dann Geld | 1 | −31 |

Die [Formel](../../../packages/ai/src/simulation/corp-linear-comparison.ts)
gibt sechs Punkte für die mögliche Wertung im zweiten Folgezug und zwei
für den Wert der Agenda. Beim Schutz der Zentrale bleibt stattdessen
ein Credit Puffer mit einem Modellpunkt. Bei offenem F&E vermindert die
bedingte Gefährdung von drei Punkten den Wert des Aufbaus um 3 × 13
auf −31. Sechs Punkte wären dort im ungünstigsten Fall erreichbar.

- Ist eine Zentrale offen, stellt die [Priorisierung](../../../packages/ai/src/plans/corp-protection-allocation.ts)
  deren Schutz (P3) vor den Aufbau des Forts (P4). Damit fehlt auch der
  umgekehrte Weg in der Suche. Im HQ-Fall bringt die Corp die Agenda mit
  dem Einbau aus dem gefährdeten HQ. Beide Wege lassen dem Runner
  hier keine erreichbaren Agendapunkte.
- Wird das ICE zur Kontrolle trotzdem ans Fort gelegt, wählt die KI bei
  offenem HQ anschließend die Agenda. Bei offenem F&E nimmt sie Geld.
  Die [Prüfung für den erweiterten Wertungszeitraum](../../../packages/ai/src/corp/score/score-agenda-window-comparison.ts)
  verlangt hier null erreichbare Punkte auf allen Servern. Die sechs
  erreichbaren Punkte in F&E bestehen bereits. Sie bleiben beim Einbau
  und beim Geldklick gleich. Deshalb lohnt ein Vergleich der Veränderung
  am letzten Klick (Einbau −31, Geld −37), obwohl der Schutz von F&E
  am ersten Klick im Modell besser abschneidet.
- Die [erreichbare Siegpunktzahl](../../../packages/ai/src/runtime/corp-scoreline-feasibility.ts)
  ist eine eigene Bedingung. Die kleine Geldprobe mit insgesamt nur zwei
  Punkten reicht zum Prüfen der Kosten. Bei gesicherten Zentralen wählt die
  KI damit nach dem ICE Geld, selbst wenn der Einbau finanziert ist.

### ICE-Ziel im Simulator wählen

Im [Zweiklickversuch](corp-plan-contracts.md#ice-ziel-bei-zwei-verbleibenden-klicks)
trifft die Meta-Ebene die Wahl vor der Bindung des ersten Schritts. Die
[Prüfung mit dem regulären Planer](../../../packages/ai/src/simulation/corp-ice-destination.native.test.ts)
spielt die beiden offenen Stellungen aus der Tabelle aus. Bei offenem HQ
wechselt die Wahl vom Zentralschutz zum neuen Fort. Der Wertungsplan baut
die letzte HQ-Agenda dort ein. Bei offenem F&E bleiben Schutz und Geldklick
vorn. Das sind Entscheidungen mit denselben Gewichten. Ein fester Vorrang
eines Servertyps lässt sich daraus nicht ableiten.

Die [unabhängige Engine-Probe](../../../packages/ai/src/simulation/corp-draw-ice-choice-central.native.test.ts)
bestätigt die Punktexposition auch mit fünf Punkten auf Runner-Seite.
Die [Bindungsprobe](../../../packages/ai/src/simulation/corp-draw-ice-choice-binding.native.test.ts)
unterscheidet zwei Kopien derselben Agenda, ein vorhandenes Fort und das
gerade angelegte Fort. Eine Zustandsversion allein unterscheidet zwei
verschiedene Spielverläufe nicht.

Im synthetischen Start `ice-target-449-4` sind beide Zentralen offen.
Nach einer Geldoperation stellt der Planer an Index 4 neu auf. Nach dem
Schutz von HQ wären bei einem Geldklick noch bis zu acht Punkte erreichbar.
Ein zweites ICE an F&E senkt diesen Wert auf null. Beide Aktivierungen
kosten zusammen zwei Credits, vier bleiben für die Entwicklung reserviert.
Die Meta-Ebene bewertet daher auch diese Fortsetzung. Versuch und reguläre
KI spielen hier dieselbe Folge. Beim selben Deck mit `ice-target-449-1`
bleibt die Zufallsauswahl der Engine erhalten.

Mit sieben Drei-Punkte-Agenden, acht ICE und 30 Geldoperationen führt
`ice-target-449-1` zur anderen Entscheidung. Die reguläre KI schützt HQ
und spielt eine Operation. Im Versuch verschwindet die letzte Agenda
aus HQ durch den Einbau. F&E bleibt in beiden Fällen gefährdet.

| Entscheidung im Versuch | Geld oder Zentralschutz | Neues Fort | Vorsprung des Forts |
| --- | ---: | ---: | ---: |
| Ziel des ICE bei zwei Klicks | HQ und Geldklick oder Geldoperation −260 | ICE und Agenda −251 | 9 |
| Letzter Klick nach dem ICE am Fort | Operation mit drei Credits Gewinn −281 | Agenda einbauen −251 | 30 |

Beim Schutz von HQ liefern der Geldklick und die drei verfügbaren
Geldoperationen hier denselben Modellwert. Der Puffer über der Reserve
ist bereits groß genug für den Höchstwert von zwei Modellpunkten.
Beim zweiten Vergleich steht das ICE bereits am Fort. Die Geldoperation
ließe die Agenda im offenen HQ. Das Wertungsmodul bietet die sichere
Ablage an. Die Meta-Ebene kann sie gegenüber dem gleichrangigen
Wirtschaftsplan wählen. Die beiden Vorsprünge beziehen sich auf
unterschiedliche Ausgangslagen und lassen sich nicht addieren.

Die [nativen Kontrollen](../../../packages/ai/src/simulation/corp-ice-destination.native.test.ts)
enthalten beide Decks und die vollständigen Eröffnungen. Für einen
anderen Start dient der private Vergleichsbefehl.

```powershell
corepack pnpm exec tsx scripts/corp-decision-report.mts dev01 24 --ice-destination
```

Der [Befehl](../../../scripts/corp-decision-report.mts) akzeptiert auch
eine synthetische G2-Startdatei. Er prüft beide Replays und vergleicht
Befehle und Zustände bis zur ersten Abweichung. `comparisons` zeigt
die Einzelwerte und den Vollzug im Versuch. Eine leere Liste bedeutet,
dass kein passendes Paar bis zur Bewertung kam. Das gilt auch für die
ersten 24 Aktionen von `dev01`. Häufigkeit und Gewinnwirkung bleiben offen.

### Konkurrierende Pläne im Simulator

Der [Planvergleich](corp-plan-contracts.md#freie-pläne-gemeinsam-bewerten)
lässt sich auf einen synthetischen G2-Start oder auf `dev01` anwenden.

```powershell
corepack pnpm exec tsx scripts/corp-decision-report.mts dev01 24 --plan-competition
```

Der [Bericht](../../../scripts/corp-decision-report.mts) prüft beide Replays
und die Zustandsprüfsummen bis zur ersten Abweichung. In `plans` stehen
die bisherige und die gewählte Angebotsnummer, die Beiträge zur Bewertung,
die ausgeschlossenen Angebote und die ungepreisten Ziehaktionen.
`basis` unterscheidet Änderungen gegenüber der Ausgangslage (`delta`),
absolute Zugenden (`turn`) und die gemeinsame Agendareserve (`agenda`).
`execution` zählt die tatsächlich bestätigten Schritte. `prefix` zeigt
eine bis zum Messende unvollständige Prüfung, `replanned` eine abweichende
Fortsetzung. `nextBinding` beschreibt getrennt davon die Planbindung.
`played` zeigt die beiden tatsächlich gespielten Zugreste ab der ersten
Abweichung. Danach gehören gleiche Indizes zu unterschiedlichen Stellungen.

**Warum die erneute Wahl zählt.** In der
[Eröffnung mit Drei-Punkte-Agenden](../../../packages/ai/src/simulation/corp-ice-destination.native.test.ts)
aus `ice-target-449-1` stehen drei erste Befehle mit zusammen neun
untersuchten Zugenden zur Wahl. Beim ICE liefert eine weitere Fortsetzung
−237 statt −251. Für die anderen beiden Einstiege liegt das beste Ende
jeweils bei −267,2. Der Wertungsplan erhält den Zuschlag, die Verteidigung
führt den Einbau aus.

| Reichweite der Wahl | Erster Klick | Zweiter Klick | Dritter Klick | Bestätigte Schritte der ersten Vorschau |
| --- | --- | --- | --- | ---: |
| Nur Index 3 | ICE am neuen Fort | Geldoperation | Geldoperation | 1 von 3 |
| Bei jedem freien Klick | ICE am neuen Fort | Agenda ins Fort | Erster Marker | 3 von 3 |

Beim zweiten Klick bringt der Einbau mit anschließender Entwicklung 24,2
gegenüber 10,2 für beide Geldwege. Eine vierte Möglichkeit, das Ziehen,
bleibt offen. Die [Gegenprobe im Mittelspiel](../../../packages/ai/src/simulation/corp-draw-plan-market-rebind.native.test.ts)
zeigt, wie ein tatsächlicher Folgeschritt auch den ausführenden Plan
wechseln kann. Die [Finanzierungsprobe](../../../packages/ai/src/simulation/corp-draw-plan-market-funding.native.test.ts)
trennt sofortigen Schutz und Entwicklung. Bei vier reservierten Credits
und zwei für die Aktivierung reichen fünf für den sofortigen Stopp.
Erst sechs decken beides.

**Ein neues Angebot nach einer Geldoperation.** Bei `dev01` ist der
spätere Agendaeinbau an Index 4 bereits legal. Die Zugplanung bietet dort
Wirtschaft und Verteidigung an. Erst nach der Operation bietet das
Wertungsmodul den Einbau an. Deshalb fragt die Vorschau bei einem
freien Geldzug mit einem verbleibenden Klick das Modul in der
projizierten Stellung erneut. `price.endings` zeigt die bewerteten
Zugenden je Einstieg.

| Zwei Klicks ab Index 4 | Credits am Zugende | Wertänderung |
| --- | ---: | ---: |
| Geldoperation und Agenda | 8 | +0,6 |
| Geldoperation und Geldklick | 9 | −16,4 |
| Geldklick und Geldklick | 7 | −6 |
| Geldklick und Geldoperation | 9 | −16,4 |

Alle vier Wege kosten zwei Klicks (−6). Die Operation verkleinert HQ und
erhöht die geschätzte Punktexposition von 3,2 auf 4 (−10,4). Für sieben
bis neun Credits ist der Liquiditätsbeitrag gleich. Die Agenda bringt
14 Punkte für das nächste Wertungsfenster und 3 für das Punktepotenzial.
Ohne das neue Folgeangebot lägen die zwei Geldklicks vorn. Mit ihm bestätigt
die Meta-Ebene den ursprünglichen Wirtschaftsplan und anschließend den
Einbau. Alle 24 Aktionen und Zustandsprüfsummen stimmen mit der regulären
Corp überein.

#### Entwicklungsbonus und Schutz der Agenda

Im privaten Planvergleich lässt sich der maximale Abschlag in ganzen
Prozent von 0 bis 100 einstellen. Ohne Parameter gilt die bisherige Formel.

```powershell
corepack pnpm exec tsx scripts/corp-decision-report.mts dev01 24 --plan-competition --development-discount 50
```

Der [Versuch](../../../packages/ai/src/simulation/corp-linear-comparison.ts)
rechnet für jede erreichbare Agenda einzeln mit
`Bonus × (1 − Abschlag × Zugriff am Zielfort)`. Die [Verteidigung](../../../packages/ai/src/corp/defense/corp-agenda-window-risk.ts)
schätzt, wie gut der Runner bei gezieltem Angriff im nächsten Fenster
durchkommt. Ob er angreift, bleibt offen. `development` zeigt den
Grundwert, den bedingten Zugriff und die angerechneten Punkte. Bei einer
Differenzrechnung steht der Ausgangswert unter `originDevelopment`.

| Maximaler Abschlag | Bonus für die offene Agenda | Operation und Einbau ab Index 4 | Zwei Geldklicks | Gewählter Weg |
| ---: | ---: | ---: | ---: | --- |
| 0 % | 17 | +0,60 | −6 | Einbau |
| 38 % | 10,54 | −5,86 | −6 | Einbau |
| 39 % | 10,37 | −6,03 | −6 | Geld |
| 50 % | 8,5 | −7,90 | −6 | Geld |
| 100 % | 0 | −16,40 | −6 | Geld |

Der Vorsprung kippt bei `6,6 / 17 ≈ 38,8 %`. Bei exaktem Gleichstand
bleibt der bisherige Plan. Im ersten Runner-Zug von `dev01` fällt bei
0 % und 50 % jeweils ein Punkt aus F&E. Bei 0 % stiehlt der Runner auch die
Agenda im neuen Fort. Bei 50 % greift er stattdessen HQ an und geht dort
leer aus. Bei 100 % sind die ersten 24 Aktionen und Zustandsprüfsummen
dieselben wie bei 50 %.

**Ein Klick später ist die Lage anders.** Nach der bereits gespielten
Operation sind maximaler Verlust und bedingte Punktexposition beider Wege
gleich. Der [isolierte letzte Klick](../../../packages/ai/src/simulation/corp-ice-destination.native.test.ts)
ergibt bei vollem Abschlag sowohl für den Einbau als auch für den
Geldklick −288. Der Planer bevorzugt bereits den Einbau. Seine Wahl
bleibt bestehen, obwohl `protected: false` einen
Wechsel zum Einbau sperren würde.

**Warum 50 % als Versuchswert?** Damit kippt die Wahl in `dev01` und
eine offene Agenda behält die Hälfte ihres Bonus. Ein [gezielter Run](../../../packages/ai/src/simulation/corp-draw-agenda-bonus-run.native.test.ts)
holt dem Runner zwei Punkte. Verzichtet er in derselben offenen Stellung
auf den Run, kann die Corp diese zwei Punkte im Folgezug selbst werten.
Die [Probe mit zwei Forts](../../../packages/ai/src/simulation/corp-draw-agenda-bonus-target.native.test.ts)
ergibt dieselbe Gesamtexposition von zwei Punkten, ob die früher wertbare
Agenda offen oder geschützt liegt. Im [Vergleich mit Blink](../../../packages/ai/src/simulation/corp-agenda-development.native.test.ts)
behält eine Agenda hinter Data Wall 2.0 ohne Brecher 20 Punkte, mit
bedingtem Zugriff von ½ noch 15. Eine ganz offene Agenda mit gleichem
Grundwert behielte 10. Die Gegenproben begründen eine Abstufung. Sie
bestimmen weder ein optimales Gewicht noch eine Gewinnquote.

#### Agenda in HQ halten

Der Zusatz `--hq-hold` vergleicht den sofortigen Einbau mit dem Halten
**derselben Karte**. Er setzt einen ausdrücklich gewählten Abschlag voraus.

```powershell
corepack pnpm exec tsx scripts/corp-decision-report.mts dev01 90 --plan-competition --development-discount 50 --hq-hold
```

Der [Simulator](../../../packages/ai/src/simulation/corp-agenda-hq.ts)
prüft, ob mindestens ein zugelassener Weg diese Agenda aus der ursprünglichen
Hand für einen Klick und null Credits einbaut. Er wertet die bereits
ermittelten Stellungen vor dem ersten Runner-Klick aus. Die aktuelle
Handgröße kann sich unterwegs ändern, etwa durch eine Geldoperation.

- `hold.access` ist die Chance, bei **einem gezielten Run** genau diese
  Agenda zu sehen. Die Rechnung lautet
  `Chance auf Zugang zu HQ × min(Karten je Zugriff, Handgröße) / Handgröße`.
  Der Runner kann auch andere Ziele wählen. Wiederholte Runs stecken
  weiterhin in der separaten Schätzung des möglichen Punkteverlusts.
- Für `hold.window` zählen Einbau, fehlende Marker, verfügbare Klicks und
  die verbleibenden Pflichtziehungen aus F&E. In der Mehrschrittvorschau kostet jeder fehlende
  Credit einen weiteren Geldklick. Beim direkten letzten Klick muss die
  Wertungsreserve nach der Verteidigung schon gedeckt sein.
  `oneMoreCreditWindow` zeigt, ob ein Credit mehr bei gleichen
  Verteidigungskosten eine frühere Wertung erlaubt.
- Bei Maestro H nennt `hold.acceleration` die Marker einer vorhandenen
  Operation (`counters`), ihren Preis (`operationCredits`), die übrigen
  Entwicklungen (`remaining`) und den gesamten Creditbedarf der Folge
  ohne Restreserve (`credits`). `hold.advance` bleibt die Zahl der insgesamt
  fehlenden Marker. `hold.balance` zieht den gewählten Weg und die Reserve
  je einmal ab. Eine ausgewiesene Operation bei `window: "none"` erklärt
  eine schließbare Geldlücke. Sie erhält keinen Fortschrittswert.
  Siehe [Golden Loop 5](projekt-meister.md#beschleunigung-beim-behalten-der-agenda).
- Im nächsten Corp-Zug beträgt der gewöhnliche Grundwert
  `14 + 3 × Agendapunkte`, im übernächsten `6 + Agendapunkte`.
  Später gibt es keinen Bonus. Die [lineare Bewertung](../../../packages/ai/src/simulation/corp-linear-comparison.ts)
  rechnet für HQ mit `(Grundwert − 3 für den Einbauklick) × (1 − Abschlag × Zugriff)`.
  Die drei Punkte entsprechen dem bisherigen Klickwert. Der Ansatz ist
  eine Annahme. Der spätere Einbau ist weder zugesichert noch gebunden.
  `counted` zeigt, ob diese Aussicht die beste ist. Sie wird keiner
  anderen Agenda zugeschlagen und erhält keine Siegprämie.
  `originHold` zeigt ihren Ausgangswert bei einem Vergleich der Änderungen.

**Wann kippt die Wahl?** In der [Gegenprobe mit zwei Karten in HQ](../../../packages/ai/src/simulation/corp-agenda-hq.native.test.ts)
sind zunächst beide Ziele offen. Die Agenda braucht dank Executive Extraction
zwei Marker für einen Punkt.
Einbau und beide Marker passen noch in den nächsten Zug. Bei 50 % Abschlag
ergeben sich folgende Beiträge zur Bewertung.

| Sichtbarer Schutz und Zugriff | Agenda in HQ | Agenda im Fort | Wahl |
| --- | ---: | ---: | --- |
| Ein Zugriff auf zwei Karten | 10,5 | 8,5 | Halten |
| HQ Interface sieht beide Karten | 7 | 8,5 | Einbau beibehalten |
| HQ geschützt, HQ Interface installiert | 14 | 8,5 | Halten |
| Fort geschützt, ein Zugriff auf HQ | 10,5 | 17 | Einbauen |

Die [ausgespielten Gegenproben](../../../packages/ai/src/simulation/corp-draw-hq-hold-deadline.native.test.ts)
bestätigen den Unterschied zwischen zwei und drei Markern. Eine
Wertungssperre im Einbauzug verschiebt das Fenster auch bei nur zwei
Markern. Für Synthetic Intelligence meldet die Engine diese Sperre
am Einbauangebot. Der Bericht zeigt sie als `scoreBlockedOnInstallTurn`.
Bei fehlender oder widersprüchlicher Zeitprüfung der Einbauangebote
bleibt der Vergleich offen.

Die [HQ-Runs](../../../packages/ai/src/simulation/corp-draw-hq-hold-access.native.test.ts)
trennen die einzelne Karte vom Handrisiko. Bei zwei Zugriffen auf
drei Karten bleibt die Trefferchance für die erste Agenda bei ⅔.
Ersetzt eine weitere Agenda mit drei Punkten eine Füllkarte, steigt
der erwartete Punktwert der aufgedeckten Karten von 4/3 auf 10/3.

**Wann reicht das Geld nicht als Grund zum Warten?** In `dev01` braucht
die betrachtete Ein-Punkt-Agenda drei Marker. Nach der bereits gespielten
Operation bleiben bei Index 5 vier Handkarten. Der Geldklick ergibt
`(7 − 3) × (1 − 0,5 × ¼) = 3,5`. Der Einbau bringt 8,5, weil er die
Wertung schon im nächsten Zug ermöglicht. Bei 100 % Abschlag löst der
HQ-Wert dagegen den vorherigen Gleichstand zugunsten des Geldklicks auf
(−285 zu −288). Die [isolierte Gegenprobe](../../../packages/ai/src/simulation/corp-ice-destination.native.test.ts)
lässt den ersten Schritt dazu unverändert. Bei freier Wahl ab Index 4
gewinnen mit 50 % weiterhin die beiden Geldklicks. Die fünf Handkarten am
Anfang und Ende geben jeweils 3,6. Der Betrag hebt sich in der Differenz auf.

**Welche Rolle spielen Gegner und Deck?** `planningContext` zeigt die bisherigen
Runstarts, den Druck auf HQ, F&E und Forts, sichtbare Brecher und Credits
sowie die Ziele des eigenen Decks und die dafür verfügbaren Kartengruppen.
Die [Stellungsvorschau](../../../packages/ai/src/plans/corp-position-value.ts)
nutzt Druck und Deckziele. Im HQ-Wert verändern die sichtbaren Mittel des
Runners den Zugang und die Zahl der Zugriffe. Druckwerte sind keine
Angriffswahrscheinlichkeiten. Auch der Name einer Deckstrategie gibt
keinen pauschalen Zuschlag.

**Woran erkennt man wiederholtes Abwarten?** `hqTurns` erfasst für
reguläre Corp und Versuchsvariante getrennt die erste Hauptaktion jedes
beobachteten Zuges, auch ohne freie Planwahl. `repeated` zählt dieselben
Agenden in HQ wie am vorigen Messpunkt, `installableAgain` die an beiden
Zeitpunkten legal einbaubaren Exemplare. Ein Exemplar zählt unabhängig
von der Zahl seiner Einbauorte einmal. `moneyClicks` und `installed`
zählen die ausgeführten Geldklicks und Agendaeinbauten im Abschnitt.
Ein angeschnittener Zug ohne beobachtetes Zugende (`ended: false`)
belegt keinen vollständigen Geldzug. Nach einer Abweichung beschreiben
gleiche Aktionsnummern nicht mehr zuverlässig dieselbe Stellung.

Über die ersten 90 Aktionen von `dev01` mit 50 % Abschlag sind beide
anfänglichen Agenden zu Beginn aller sechs Corp-Züge legal einbaubar.
Die Versuchs-KI behält beide. An 18 Entscheidungszeitpunkten sind jeweils
zwei Agenden legal einbaubar (`planningContext.installableAgendas`).
Kein direktes Angebot in der Auswahl beginnt mit einem solchen Einbau
(`immediateAgendaOffers` ist leer). Auch ein Angebot mit Rolle `score`
kann mit Ziehen, Geld oder einem anderen Einbau beginnen. Bei Index 4
erreicht ein Agendaeinbau nach einer Geldoperation den Vergleich.
Das Zu- und Abschalten des HQ-Werts ergibt dieselben 90 Befehle und
Zustandsprüfsummen. In der regulären Vergleichspartie baut die Corp
eine der beiden Agenden
im ersten Zug ein und verliert sie an den Runner. Der Abschnitt
entscheidet keine der Partien.

Die [Gegenprobe mit vertauschter Vorgabe](../../../packages/ai/src/simulation/corp-agenda-hq.native.test.ts)
zeigt eine wichtige Grenze. Gegen HQ Interface liegt das offene Fort
bei gleichem Gesamtzugriff 1,5 Bewertungspunkte vor HQ. Gibt der Planer
den Geldklick vor, sperrt die Schutzvorgabe dennoch den Wechsel ins Fort
(`leaders: [1]`, `protected: false`, `reason: "unfunded"`). Der Grund
ist hier der fehlende Schutz, obwohl genug Credits vorhanden sind.

#### Offener Einbau am letzten Klick

Mit `--contested-install` darf die Meta-Ebene einen ungeschützten
Einbau gegen das Halten in HQ abwägen. Die Option setzt `--hq-hold`
und einen ausdrücklichen Abschlag voraus. Sie gilt ausschließlich im
[privaten Planvergleich](corp-plan-contracts.md#einbau-am-letzten-klick).

```powershell
corepack pnpm exec tsx scripts/corp-decision-report.mts dev01 90 --plan-competition --development-discount 50 --hq-hold --contested-install
```

Der [Wertungsplan](../../../packages/ai/src/corp/score/score-discovery.ts)
kann eine wegen erhöhten Zugriffs zurückgestellte Aktion getrennt vom
bestehenden Plan erneut prüfen. Nur wenn das Modul eine ausführbare
Variante liefert und die Suche sie zulässt, erscheint sie als
`additionalScore`. Der Schutzbefund bleibt sichtbar. Ein abgelehnter
Wechsel und ein fehlendes Angebot sind verschiedene Befunde.

Die [zentrale Wahl](../../../packages/ai/src/simulation/corp-plan-ranking.ts)
verlangt einen eindeutigen Vorsprung und eine finanzierte Wertung im
nächsten Zug, falls die Karte dort noch liegt. Ein höherer maximaler
Punkteverlust, eine neue Siegchance des Runners oder ein Sieg durch
Diebstahl dieser Agenda sperren den Wechsel. Die Rechnung prüft die
Vorgabe und den besten Weg zum Halten. Bei gestiegener bedingter
Punktexposition muss ein früheres Wertungsfenster den zusätzlichen
Abzug mehr als ausgleichen. `risk.against` nennt den Vergleichsplatz,
`extra` den Zuwachs an gefährdeten Agendapunkten, `gain` und `cost`
die beiden bereits eingerechneten Beiträge in Bewertungspunkten.

In `dev01` plant die Corp bei 50 % Abschlag an Index 4 einen Geldklick
und anschließend den Einbau. Nach dem Geldklick vergleicht sie an
Index 5 die drei neu gebundenen Wege.

| Letzter Klick | Bedingte Punktexposition | Entwicklungswert | Gesamtwert |
| --- | ---: | ---: | ---: |
| Geldoperation | 4,00 | 3,50 | −284,50 |
| Geldklick | 3,20 | 3,60 | −274,00 |
| Einbau ins offene Fort | 3,25 | 8,50 | −269,75 |

Gegen den Geldklick gewinnt der Einbau `8,50 − 3,60 − 13 × 0,05 = 4,25`.
Die Obergrenze von 16 Punkten und die theoretische Möglichkeit eines
Runner-Siegs bestehen schon vorher. Die einzelne Agenda ist einen Punkt
wert. Der Vorteil bei Abschlag `d` beträgt hier `12,35 − 16,2 × d`.
Bei 76 % liegt der Einbau um 0,038 vorn, bei 77 % das Halten um 0,124.
Diese Grenze beschreibt die Stellung und begründet kein allgemeines Gewicht.

**Beobachtete Folge.** Bei 50 % holt der Runner nach dem Einbau einen
Punkt aus F&E und mit seinem letzten Klick die Agenda im Fort.
Beim bisherigen HQ-Versuch trifft er mit dem letzten Klick in HQ keine
Agenda. Auch die reguläre Corp baut in dieser Stellung ein. Nach 90
Aktionen stehen die drei Partien bei 0 zu 2, 0 zu 1 und 0 zu 2 aus
Corp-Sicht. Keine ist entschieden. `agendaChanges` verfolgt nach der
Ausführung die zuvor in HQ beobachteten Karten. `installedAt` verbindet
den Einbau bei Index 5 mit dem Diebstahl bei Index 17. Daraus fließt
keine Information in die Entscheidung zurück.

**Was ein Run erreichen kann.** Bei den [Gegenproben zum Sofortsieg](../../../packages/ai/src/simulation/corp-draw-risk-terminal.native.test.ts)
reichen fünf Runner-Punkte und die einzelne Zwei-Punkte-Agenda sowohl
in offenem HQ als auch im offenen Fort zum Sieg. Ein geschütztes HQ
verhindert diesen Zugriff. Bei [zwei Agenden für einen und drei Punkte](../../../packages/ai/src/simulation/corp-draw-risk-concentration.native.test.ts)
kann der Runner alle vier Punkte im selben Zug holen, auch verteilt auf
zwei offene Ziele. Diese vorgegebenen Angriffe belegen Erreichbarkeit.
Wie häufig der Runner den jeweiligen Ort tatsächlich angreift, bleibt offen.

**Zwei weitere Eröffnungen.** Mit den Decks und Einstellungen von
`dev01`, maximal 60 Aktionen und je 50 % Abschlag liefern der
Planvergleich allein, mit HQ-Wert und zusätzlich mit offenem Einbau
je Start dieselben Befehle und Endzustände. Als Seed und Match-ID dienen
`corp-hq-opening-synthetic-001` und `corp-hq-opening-synthetic-002`,
als Simulationsseed jeweils die ID mit `-rng`.

- Bei `001` liegen am letzten Klick vier Agenden in HQ. Ohne den Vergleich
  der Zentralen gewinnt der vorrangige ICE-Einbau vor F&E. Der Runner stiehlt
  mit einem HQ-Run zweimal vier Punkte und gewinnt nach 18 Aktionen.
- Bei `002` brauchen die beiden anfänglichen Agenden je vier Marker.
  Eine geht in HQ verloren, die andere bleibt über vier beobachtete
  Corp-Zuganfänge in HQ. Der Einbau eröffnet hier keine Wertung im
  nächsten Zug. Die Versuche enden am Aktionslimit. Die reguläre Corp
  verliert nach 38 Aktionen mit einem anderen Eröffnungsweg.

Die [native Prüfung](../../../packages/ai/src/simulation/corp-ice-destination.native.test.ts)
vergleicht die Vorschau bei zwei übrigen Klicks mit den echten Befehlen.
Bei 50 % Abschlag bestätigt die Corp erst den Geldklick, dann den Einbau.
Bei 77 % sagt sie zwei Geldklicks voraus und führt beide aus. Dafür prüft
der Wertungsplan nach einem freien Geldklick oder einer ertragreichen
Operation den konkreten Einbau neu. Die Vorschau verwendet die bereits
erreichten Zugenden zum Vergleich mit Halten. Eine Ablehnung erscheint
unter `previewRefusals`. Ein Sieg der Vorschau bindet den zweiten Klick
noch nicht.

#### Die zweite Schicht an HQ

In der [Eröffnung 001](../../../packages/ai/src/simulation/corp-draw-risk-opening.native.test.ts)
lagen vor dem letzten Klick zehn Agendapunkte unter sechs Handkarten.
Neural Blade lag vor HQ, F&E hatte noch kein ICE. Die Corp kannte
ihre Hand, hatte sechs Credits und sah noch kein HQ Interface.
Der Runner installierte es erst nach Zugübergabe.

Der [Vergleich der Zentralen](../../../packages/ai/src/corp/defense/corp-central-defense-allocation.ts)
prüft nach unmittelbarer Sieggefahr zuerst, ob eine exponierte Zentrale
noch gar kein ICE hat. Erst danach vergleicht er den erwarteten
Agendaverlust. Bei gleicher Gefahrenstufe `material` setzt sich daher
F&E durch, obwohl die Schätzung vor dem Einbau 5/3 Punkte je Zugriff
auf HQ und 15/47 auf F&E beträgt. Die [Verteidigung](../../../packages/ai/src/corp/defense/defense-plan-module.ts)
kennt beide finanzierten Einbauten von Crystal Wall. Im regulären Plan
behält der erste Schutz von F&E den Druck `material` und wird P3. Die
zweite Schicht an HQ verliert die Kennzeichnung und wäre für sich P5.
Der gemeinsame Vergleich ist deshalb standardmäßig mit `priority` gesperrt.

| Ziel von Crystal Wall | Einbau und Aktivierung | Maximal erreichbare Punkte im Runner-Zug | Bedingte Punktexposition im Runner-Zug | Zugriffe im nachgespielten HQ-Run |
| --- | ---: | ---: | ---: | ---: |
| F&E | 0 + 4 | 10 | 8 | 2 |
| HQ | 1 + 4 | 12 | 60/47 ≈ 1,28 | 0 |

An HQ stoppt die aktivierte Crystal Wall den vorgegebenen Angriff.
Lässt die Corp dieselbe Wall passieren und aktiviert Neural Blade,
fallen wieder acht Punkte. Beide ICE zusammen kosten acht Credits,
nach dem Einbau bleiben fünf.

```powershell
corepack pnpm exec tsx scripts/corp-decision-report.mts hq-opening 18 --plan-competition --central-defense
```

Der [private Vergleich](corp-plan-contracts.md#verteidigung-der-zentralen-und-früher-fortbau)
stellt beide P3-Wege mit ihrer tatsächlichen Priorität und Finanzierung
nebeneinander. Der Wert für HQ ergibt sich aus
`−238 − 13 × 60/47 + 1 ≈ −253,60`. Für F&E sind es
`−238 − 13 × 8 + 2 = −340`. In beiden Fällen reicht die theoretische
Obergrenze zum Sieg. `beyondVictory.pointsNeeded` zeigt, weshalb eine
höhere Obergrenze hier den Wechsel zulässt. Die beiden Höchstwerte bleiben
sichtbar. Die bedingte Punktexposition ist keine Siegwahrscheinlichkeit.

**Freie Reaktion.** Mit `actionIndex: 5` entscheidet nur bei diesem Einbau
die neue Auswahl. Beide Läufe beginnen mit demselben Zustand
`fnv1a:7b3688d7`. Bei der bisherigen Wahl gewinnt der Runner nach 18
Aktionen mit acht Punkten aus HQ. Mit der Wall an HQ greift er zuerst F&E an
und zerstört dort eine Karte. Er greift später noch einmal F&E und dann
HQ an. Erst jetzt aktiviert die Corp Canis Minor und die Wall für zusammen
vier Credits. Beim Limit von 40 Aktionen steht es 0 zu 0. Das zeigt ein
Ausweichen des Runners und keine gesicherte Gewinnverbesserung.

#### Früher Fortbau und ICE-Nachschub

Der Bericht zeigt mit `--central-defense` oder `--early-fort` unter `ice`
die Karten in HQ, bereits verbautes ICE, das Bauprofil des Decks und die
Freigabe der normalen Fortplanung. `legalCopies` zählt unterschiedliche
Karten mit legalem Einbau am Ziel. `fundedDefenseCopies` zählt die
tatsächlich ausgewiesenen, finanzierten und reservetreuen Schutzwege.
Eine fehlende Route kann schon bei der Planung verloren gegangen sein.

Die [Vorratsrechnung](../../../packages/ai/src/simulation/corp-ice-supply.ts)
gleicht die eigene Deckliste mit den sichtbaren Karten außerhalb von F&E ab.
Die Reihenfolge bleibt unbekannt. Für `k` geeignete unter `n` Karten
beträgt die Chance bei einer Ziehung `k/n`, bei zwei Ziehungen ohne
Zurücklegen `1 − (n−k)(n−k−1)/(n(n−1))`. Eine fehlende oder widersprüchliche
Bilanz sowie eine zu kurze Restliste für den jeweiligen Horizont liefern
`null`. Ein vollständig erfasstes Deck ohne ICE liefert bei ausreichender
Kartenzahl null Prozent.

| Eröffnung 001, vor Aktion 5 | In F&E | Nächste Karte | Unter den nächsten zwei |
| --- | ---: | ---: | ---: |
| Beliebiges ICE | 18 von 47 | 38,3 % | 62,4 % |
| Senkt bei Aktivierung das Zugriffsrisiko am neuen Agendafort | 8 von 47 | 17,0 % | 31,5 % |

Die [Gegenprobe](../../../packages/ai/src/simulation/corp-draw-ice-stock.native.test.ts)
hält eine Crystal Wall in HQ und eine weitere vor HQ fest. Zwei Neural Blades
und zwei Walls in F&E ergeben zwei passende Kopien. Ein sichtbarer,
finanzierter Pile Driver reduziert diese Zahl auf null. Die Einschätzung
setzt die Aktivierung voraus. Sie verspricht weder deren Finanzierung
noch einen sicheren Stopp. Für den Ersatz eines verbauten ICE gilt
im folgenden Vergleich ein engerer Maßstab.

Die [Fortprobe](../../../packages/ai/src/simulation/corp-draw-fort-use.native.test.ts)
beginnt mit geschützten Zentralen und einem übrigen Klick. Die nächste
Agenda ist noch unbekannt. Bei vorgegebenem Passen des Runners spart die
früh installierte Wall nach der Pflichtziehung genau den Klick, der mit
dem bereits aktiven Forschungsrabatt die Wertung einen Corp-Zug vorzieht.
Alternativ bringt Nordkai Leasing nach drei Zahlungen netto sechs Credits.
Anschließend kann die Agenda dasselbe Fort nutzen. Ersetzt sie Leasing
vorzeitig, verfallen künftige Zahlungen. Ein früher Aufbau kostet hier die
Gelegenheit, einen Credit zu nehmen. Aus beiden möglichen Nutzungen darf
die Rechnung nur eine gleichzeitig ansetzen.

**Den freien Platz bewerten.** Im privaten Planvergleich mit `--early-fort`
prüft die [Meta-Ebene](../../../packages/ai/src/simulation/corp-fort-opportunity.ts)
für die Eröffnung bis einschließlich `turnSerial` 4, ob ein freier Platz
zusammen mit den Zentralen geschützt werden kann. Der Bericht weist unter
`price.fort` und je erreichtem Ende den Grund oder die einzelnen Beträge
aus. Der leere Platz enthält selbst keine stehlbaren Punkte.

Für ein Deck mit Wertungsfort oder gemischter Nutzung vergleicht die
[Zeitrechnung](../../../packages/ai/src/simulation/corp-fort-value.ts)
den Bau jetzt mit einem Credit jetzt und dem Einbau später. Sie betrachtet
die beiden nächsten Corp-Züge. Ein Klick zählt nur, wenn er die Wertung
oder bei passender Deckstrategie eine erste, bereits netto positive
Auszahlung vorzieht. Kosten, Wertungssperre und Geldreserve gehören dazu.
Ein schon bewertetes Projekt oder ein bereits ausreichend geschütztes
freies Fort bringt keinen weiteren Bonus.

Im [freien Vergleich von H](corp-plan-contracts.md#verteidigung-der-zentralen-und-früher-fortbau)
ohne Agenda wird die nutzbare Gelegenheit vor und nach der Folge berechnet.
Eine nur dafür nötige zusätzliche Reserve kann abgelehnt werden.
Die Kosten des Einbaus und die Knappheit des verbauten ICE bleiben bestehen.

`Gelegenheit = max(0, 3 × Anteil mit früherem Termin + Liquiditätsänderung durch die Reserve)`

`Fortbeitrag = Gelegenheit am Ende − Gelegenheit zu Beginn − 3 × neu entstandene Ersatzknappheit`

- `protected` nennt Ort, ICE, gemeinsame Aktivierungskosten und Restbetrag.
  `deadlines` vergleicht den Termin je Agenda mit und ohne Vorbau.
  `option` zeigt auch die abgelehnte Reserve. `previous` und `earlier`
  beziehen sich auf die genutzte Chance. Ein unverändert erreichbarer
  Termin bringt keinen erneuten Zeitgewinn.
- `unavailable` benennt ein belegtes Hindernis wie einen besetzten Platz,
  einen Durchbruch oder die Finanzierungslücke. Bei `open` fehlt der
  Nachweis. Es gibt dann keinen bezifferten Endwert. Ist zu Beginn ein
  positiver Vorteil belegt, zieht `optionLowerBound` diesen für die
  Untergrenze ab. Der tatsächliche Verlust bleibt ungeklärt.
  Bei mehreren Forts wird nur eine Gelegenheit bewertet. Bleibt ein
  relevanter Ort ungeklärt, bleibt auch der gemeinsame Vergleich der
  Fortgelegenheiten offen.
- `competition.continuation` ordnet die bestätigte Aktion der vorigen
  Prognose und gegebenenfalls den konkurrierenden Vorschlag den aktuellen
  Angebotsplätzen zu. `outcome` beschreibt die erneute Prüfung. `retained`
  kennzeichnet einen für Gleichstand geeigneten Hinweis. Die tatsächliche
  Wahl steht weiter in `selected`.

- Bei bekannter früherer Nutzung in HQ zählt höchstens eine Gelegenheit.
  Sonst zählt nur bei `prebuild` der Anteil der nächsten möglichen Karten
  mit Zeitgewinn. Für unbekannte Karten sind gedruckte Werte eine Schätzung.
- Ersatz ist ICE, das gegen das sichtbare Rig den Zugriff verhindern könnte
  und nach den Reserven zum gedruckten Preis bezahlbar wäre. Eine passende
  Kopie in HQ genügt. Sonst zählt der gemeinsame Fall von Bedarf und
  fehlendem Ersatz unter den nächsten beiden Karten ohne Zurücklegen.
  Bei offenem F&E oder mehreren gefährdeten Agenden ist der Bedarf schon
  da. Bei einer Agenda in offenem HQ entsteht er mit der nächsten,
  bei leerem HQ mit zwei neuen Agenden. Die erste kann das Fort nutzen.
- Der Liquiditätswert sinkt nur um die Wirkung der zusätzlichen Reserve.
  Die Gewichte entsprechen einem Klick je Vorteil oder Engpass und sind
  eine Arbeitshypothese. Fehlende Bestands- oder Schutzbelege begründen
  keinen künftigen Vorteil.

**Was schützt die Corp zuerst?** In der
[Eröffnung mit Ivory Bastion](../../../packages/ai/src/simulation/corp-early-fort.native.test.ts)
hat sie bei offenen Zentralen zwei verschiedene ICE und eine Agenda.
Mit `--central-defense --early-fort --development-discount 50 --hq-hold --contested-install`
vergleicht sie die Eröffnungen vor HQ und F&E bei zehn und 13 Credits.
Acht Credits decken beide Aktivierungen, fünf weitere die Entwicklung.
Der Test prüft die gewählte Aktion anhand der aktuellen Bewertungen.
Liegt die bisherige Wahl mit an der Spitze, bleibt sie erhalten.
Der Vergleich mit Maestro verwendet zusätzlich die Wertungsvorschau.
Eine eigene Probe nach dem Schutz von F&E prüft den Wechsel von HQ
zum Agenda-Fort bei Gleichstand, bei Vorsprung und bei fehlendem
Schutznachweis. Mit nur einem Klick oder
zwei Agenden bleibt in den entsprechenden Gegenproben der HQ-Schutz.
Jede Aktion wird neu gewählt. Ein geschätzter Zeitverlust des Runners
durch erfolglose HQ-Runs fließt nicht ein.

Sind alle Zentralen geschützt und liegt keine Agenda in HQ, ziehen vier
von 48 möglichen nächsten Karten die Wertung vor. Die Mauer erhält bei
zehn Credits zusätzlich `3 × 4/48 = 0,25` und schlägt den Geldklick
mit −2,75 zu −3. Bei drei Credits fehlt das Geld für die Aktivierung
(`early_fort_unfunded`). Ist nur HQ noch offen, gewinnt der Vorbau bei
zehn Credits und HQ bei vier.

| Kontrollierte Gegenprobe | Ergebnis |
| --- | --- |
| [Zwei HQ-Zugriffe](../../../packages/ai/src/simulation/corp-draw-hq-after-install.native.test.ts) | Nach dem Einbau der einzigen Agenda gehen null Punkte verloren. Mit einer weiteren Agenda sind es in derselben Linie vier. |
| [Zweite ICE-Schicht](../../../packages/ai/src/simulation/corp-draw-fort-breaker.native.test.ts) | Der sichtbare Brecher überwindet beide Mauern. Ein anderes, bezahlbares ICE stoppt den Run. Fehlt ein Credit, fällt der Schutz weg. |
| [Zeitgewinn](../../../packages/ai/src/simulation/corp-draw-fort-tempo.native.test.ts) | Zwei Entwicklungen bei sechs Credits bringen die Wertung einen Zug früher. Bei drei Entwicklungen oder nur drei Credits entfällt der Vorteil. |
| [Wirtschaft und Wiederverwendung](../../../packages/ai/src/simulation/corp-draw-fort-income.native.test.ts) | Die erste Leasingrate deckt nur die Aktivierung. Eine Agenda kann den Platz sofort übernehmen, dann entfallen sechs weitere Credits. |
| [Nachschub](../../../packages/ai/src/simulation/corp-draw-fort-restock.native.test.ts) | Von 19 Karten sind vier ICE. Zwei stoppen den sichtbaren Runner. Bei zwei Credits sind je nach ICE-Preis zwei oder keine dieser Kopien bezahlbar. |

#### Gleichstand und Wiederverwendung

**Ziel und ICE getrennt prüfen.** Die [Eröffnungsprobe](../../../packages/ai/src/simulation/corp-early-fort.native.test.ts)
vertauscht auch die beiden Fortsetzungen desselben ICE nach dem ersten
Einbau. Der Ausschlussgrund `exposed_central_first` zeigt, dass ein
zugelassener Schutz der noch zugänglichen Zentrale bei gleichem Suchrang
Vorrang bekam. Für die spätere Bewertung zählen die vollständigen Zugenden.

| Hand neben Corporate Coup | Credits | HQ zuerst | F&E zuerst | Auswahl des Maestro Bots H |
|---|---:|---:|---:|---|
| Crystal Wall und Endless Corridor | 10 | 256,14 | 256,14 | HQ bleibt mit vorn. Danach schützt die Corp F&E und zieht eine Karte. |
| Crystal Wall und Endless Corridor | 13 | 261,14 | 264,14 | Crystal Wall wechselt zu F&E. Endless Corridor schützt das neue Fort für Corporate Coup. |
| Data Wall und Crystal Wall | 13 | 261,14 | 264,14 | Data Wall kostet vor F&E einen statt vier Credits. Crystal Wall schützt das neue Fort. |

Die Zahlen sind gerundete Bewertungen im festen Testaufbau. Sie bezeichnen
keine Agendapunkte. Ein Geldklick in der Vorschau trifft keine Aussage
über die nächste verdeckte Karte. Jede tatsächliche Folgeaktion wird neu
gewählt. Die Auswertung einer Stellung muss beide Folgen auseinanderhalten.

Die [Rangfolge](../../../packages/ai/src/simulation/corp-plan-ranking.ts)
nennt in `tieBreak.linearLeaders` die ursprüngliche Spitze, in `target`
die gemeinsame Zentrale und in `comparisons` Kriterien und Abstände.
Bei `method: comparison` trennt der Zugendvergleich die Wege.
Bei `method: reference_ice` bleibt die bisher bevorzugte Karteninstanz
am besseren Ziel erhalten. `leaders` enthält anschließend die konkrete
Variante. Erst `reason: change` bestätigt den Wechsel nach der
Risikoprüfung. Beim Vergleich zweier Zentralschutzziele bleibt die
bisherige Wahl bei einer mitführenden Referenz, unvollständiger Evidenz
oder ungeklärter Kartenbindung bestehen.

Beim [freien Vergleich der Folgeabwehr](corp-plan-contracts.md#abwehr-bis-zur-wertung)
bezeichnet `target: rd` das spätere Schutzziel. Der aktuelle Klick kann
dem Fortbau oder dem Einkommen dienen. Bei `funded_rd_followup` zeigt
`funded_stop` mit dem Wert 1 den Unterschied zwischen belegter und
fehlender Finanzierung. `first_window_rez` gibt den Abstand in Credits
an, wenn beide Wege die spätere Abwehr bezahlen können. Die Zahlen
verändern den linearen Wert nicht. Die Nachrechnung prüft Auswahl und
Abstände gegen die ursprüngliche Spitzengruppe.

#### Gemeinsames Geld für die Abwehr

Bei nicht gemeinsam finanzierbaren Schichten weist `defenseBudget`
am bewerteten Brett oder in `closingRez` die verfügbaren und die
ursprünglich benötigten Credits aus. `eligible` nennt die zugelassenen
Quellen. Der erste Eintrag unter `alternatives` führt. `paid` enthält
die tatsächlich berechneten Kosten je Quelle. Die Werte der Alternativen
dienen der Auswahl innerhalb dieses Fensters. Sie werden nicht auf
den Preis des Zuges addiert. [Verfahren und Grenzen](corp-plan-contracts.md#bezahlbare-schutzvarianten).

#### Schätzung für den Nachzug und den Handplatz

`projectionLimit` begrenzt die Summe der Besuche in `searchCoverage`.
Die [Handrechnung](corp-plan-contracts.md#handplatz-und-frühes-ziehen)
zeigt unter `drawReview.draws` die Restmengen und Trefferchancen. Die
Chance auf eine Einnahmekarte und die Chance auf ihren sofortigen Einsatz
in `trials[].estimate` können voneinander abweichen. `anchor` bezeichnet
den gemessenen Anfang, `slot` dessen Platz in der erweiterten Endauswahl.
`best` nennt die beste Schätzung. Ohne geeigneten Geldweg fehlt dieser
Wert. `actionReviews.conditionalValue` ist ein Erwartungswert. Erst
`reason: conditional_draw` und die konkrete Auswahl belegen den Wechsel.

Für den [freien Nachzug gegen Grundgeld](corp-plan-contracts.md#freier-nachzug-gegen-grundgeld)
zeigt `stockIncome` den bedingten Ertrag als Bruch, den gemessenen Ertrag
der beiden Geldklicks und den konkurrierenden Mehrertrag in Credits.
`preferred` kennzeichnet den strikten Vorsprung. Die gemessenen
`leaders` können eine andere Aktion nennen. Die verdeckte Karte erhält
keinen gemessenen Endwert. Bei einem einzigen gemessenen Geldweg bleibt
`rows` leer (`null`).

Bei einer Agenda auf der Hand nennt `terms.held` die gehaltenen Punkte
und die bereits eingerechnete Exposition. `iceChance` gilt für jedes ICE,
`stopChance` nur für die im Szenario bezahlbaren Stopps. `installChance`
erfasst den Teil, der ohne konkurrierende Einnahme einen Abwurf spart.
Bei `change` kann die Referenz ein geschätzter Nachzug sein. Dann müssen
die gemessene Spitze und sämtliche Schätzungen den Wechsel belegen.

`handTempo` nennt Handgröße, Pflichtzug, weitere Kartenaktionen, Restbestand
und die Finanzierungslücken vor und nach Abwehr. Der Beitrag steht genau
einmal in `components.handTempo`. Bei `same_hq_preparation` führen Einbau
und Geld in beiden Reihenfolgen zum gleichen Ergebnis. Die Diagnose prüft
ICE, Kosten, Risikowerte und die übereinstimmenden Enden.

#### Aufwand für den Trash und Vergleich mit dem Zugende

Bei [offenen Forts](corp-plan-contracts.md#offene-forts-und-späte-aktivierung)
zeigt `placement` den Einbaupreis, eine mögliche Aktivierung, die
Platzreservierung und den bedingten Aufwand des Runners. Die zusätzlichen
Projektionen je Einbau stehen in `activationVisits`. Sie zählen zusammen
mit den Besuchen in `searchCoverage` gegen das Suchbudget. `impact` stellt
Rez-Preis, Stärke und sichtbare Brecherzahlung pro ICE gegenüber.
`blocked` gilt für diese Schicht mit den jetzt verfügbaren Mitteln.
`supportRisk` bewertet dagegen den ganzen folgenden Runner-Zug.
`trash_effort` löst einen Gleichstand auf. Die Differenz der Trash-Kosten
ist kein Zuschlag zum linearen Preis.

`closingRez.wait` bindet den Vergleich an das legale Zugende.
`reviews` enthält je Aktivierung die verbleibende Kasse, die benötigte
Rez-Reserve und das Zugriffsrisiko, soweit belegbar. `compared_wait`
markiert das bewertete Zugende. `wait_for_approach` erlaubt Defense,
eine freiwillige Empfehlung aufzuschieben. `compare_now` lässt die
bestehende Auswahl bestehen. Bei `open` fehlt ein vollständiger Vergleich.
Die ausgeführte Aktion ergibt sich weiter aus der tatsächlichen Auswahl.

#### Termin eines vorbereiteten Wertungsforts

Im [freien Vergleich nach der Eröffnung](corp-plan-contracts.md#vorbereitetes-wertungsfort-nach-der-eröffnung)
bindet `preparation` eine bekannte Agenda aus HQ an die Einbauvariante
der Zeile. `open` nennt den fehlenden Beleg. Bei `known` ist `cash` der
Bestand nach dem aktuellen Einbau. Die Termine 1 und 2 bezeichnen die
beiden folgenden eigenen Züge. `null` weist innerhalb dieses Zeitraums
keine Wertung nach. Die Antworten sind bedingte Rechnungen ohne Annahme
über die Wahrscheinlichkeit eines Angriffs.

| Feld | Angenommene Folge |
| --- | --- |
| `deferred` | Bau erst später, selbst bei ausreichendem Geld |
| `unopposed` | Keine weitere Aktivierung erforderlich |
| `siteOnly` | Nur das Wertungsfort verteidigen |
| `hqAndSite`, `rdAndSite` | Zuvor zusätzlich HQ bzw. F&E verteidigen |
| `defended` | Beide Zentralen und das Wertungsfort verteidigen |

Der Schutz von HQ zählt, solange die Agenda dort liegt. Nach einem
Diebstahl gibt es für diese Agenda keine Wertung mehr. Die Abwehr am
Fort berücksichtigt auch einen Runner, der vorher gespart hat.
`jointRez` erfasst jedes zu bezahlende ICE einmal. `margin` ist der Rest
nach diesen Aktivierungen, den Entwicklungen und den Kosten der Wertung,
vor weiteren Geldklicks. Die Diagnose berechnet die Termine und den Rest
aus den Einzelwerten nach. `prepared_fort_deadline` bezeichnet einen
dadurch entschiedenen Gleichstand. Die ursprünglichen Punkte bleiben
sichtbar.

#### Wiederverwendung des Wertungsforts

[Zwei Data Walls](../../../packages/ai/src/simulation/corp-draw-tie-copies.native.test.ts)
sind in der kontrollierten Probe austauschbar. Bei
[Data Wall und Quandary](../../../packages/ai/src/simulation/corp-draw-tie-sites.native.test.ts)
beträgt die gemeinsame Reserve in beiden Zuordnungen drei Credits. Der
sichtbare Dwarf überwindet nur die Mauer. Vor dem Agenda-Fort ermöglicht
ihm das in dieser Stellung den Diebstahl von drei Punkten.

**Die zweite Agenda.** In den untersuchten Stellungen mit offenem HQ
stufte die Suche den Einbau in das frei gewordene Fort teilweise als
`follow_up_only` ein. Die Corp sollte zuerst HQ schützen, obwohl die
einzige Agenda es mit dem Einbau verlassen würde. Mit `--early-fort`
kann die Suche den Einbau auch nach der Eröffnung sofort prüfen.
`reopenedForReuse` zeigt, dass sie ein bisher zurückgestelltes Angebot
erneut geprüft hat. `price.reuse` nennt die Zahl der vorherigen Schichten,
wie viele davon aktiv waren und ob eine weitere hinzukam. Der Vorteil
entsteht durch gesparte Klicks, erhaltenen Schutz und geringere Ausgaben.

| Stellung mit einer Agenda in HQ | Entscheidung der Corp im Simulator |
| --- | --- |
| Ein aktives ICE schützt das freie Fort, zwei Klicks, elf Credits | Wiederbelegung und Entwicklung erreichen 24,25 Bewertungspunkte, HQ-Schutz und Geld 21,25. Die Corp wählt beide Schritte einzeln und entwickelt tatsächlich. Auch bei nur einem Klick gelingt der Einbau. |
| Dasselbe ICE ist inaktiv | Vier Credits sind für die Aktivierung nötig. Bei vier Credits bleibt HQ im Gleichstand vorn, bei acht gewinnt das Fort. |
| Dwarf überwindet die innere Data Wall, F&E bleibt sicher | Mit zehn Credits wählt die Corp erst Endless Corridor und dann die zweite Agenda. Ein Credit bezahlt den Einbau, vier die Aktivierung, fünf bleiben für die Entwicklung. Mit neun Credits gewinnt HQ. |
| Auch F&E ist angreifbar | Selbst mit 14 Credits scheitert der Wechsel am fehlenden Gesamtschutz (`hq_transfer_unproved`). |

In diesen Proben ist die erste Wertung vorgegeben. Die Corp wählt danach
ihre eigenen Aktionen. Ein getrennter Run prüft die bezahlbare Abwehr.

Die [Gegenprobe zur zweiten Wertung](../../../packages/ai/src/simulation/corp-draw-reuse-score.native.test.ts)
spielt beide Wege mit vorgegebenen Aktionen durch. Nach Corporate War
bleibt ein Klick. Hostile Takeover lässt sich hinter derselben aktiven
Data Wall sofort einbauen und im nächsten Corp-Zug für drei Credits
entwickeln und werten. Beim Neubau kostet der zusätzliche ICE-Einbau den
letzten Klick und verschiebt die Wertung um einen ganzen Corp-Zug.
Der Runner passt in beiden Abläufen. Zwei getrennte Angriffe scheitern
an der jeweiligen Mauer. Nur die neue braucht einen Aktivierungscredit.

| Getrennt geprüfte Frage | Gemessene Folge |
| --- | --- |
| [Wird die Aktivierung erneut fällig?](../../../packages/ai/src/simulation/corp-draw-reuse-reserve.native.test.ts) | Nach dem ersten abgewehrten Run hält die aktive Data Wall auch bei null Credits. Unbezahlt braucht sie noch einen Credit. Fehlt er, stiehlt der Runner die zweite Agenda. |
| [Welches Ziel braucht die letzte Schicht?](../../../packages/ai/src/simulation/corp-draw-reuse-target.native.test.ts) | In HQ liegt genau eine Karte. Schützt Quandary das Fort vor Dwarf, kostet der Einbau einen Credit. Der getrennte HQ-Angriff holt je nach Handinhalt null oder zwei Punkte. Vor HQ kostet der Einbau nichts, dafür gewinnt der Angriff aufs Fort einen Punkt. Jeder Angriff startet mit eigenem Budget. |
| [Bleibt das Fort nach der Wertung erhalten?](../../../packages/ai/src/simulation/corp-draw-reuse-empty.native.test.ts) | Mit ICE bleibt `r1` erhalten. Ohne ICE verschwindet das leere Fort. Ein neues kann wieder `r1` heißen. Nur das frische Einbauangebot und die fortbestehenden ICE-Instanzen belegen die Wiederverwendung. |

#### Freie Runner bei identischem Start

[Entwicklungsvergleich dev07](../../../scripts/corp-linear-fort-dev07.mts)
spielt je Start die reguläre KI (A), die Plankonkurrenz mit Zentralenschutz,
HQ-Halten, umkämpftem Einbau und Entwicklungsfaktor 0,5 (M) und zusätzlich
die frühe Fortoption (F). Beide Seiten spielen frei. Alle drei Läufe
verwenden dieselben Decks, Seeds und Anfangszustände. Bis zur ersten
abweichenden Corp-Aktion müssen auch Entscheidungsgrundlagen und
bisheriger Verlauf übereinstimmen. `--spec` listet die zwölf Startkennungen.
`--summary` mit einer oder mehreren Kennungen vergleicht nur vollständige
Dreiergruppen. Für HQ zählt `matched` je Start nur die gemeinsam erreichten
Übergaben an den Runner.

Im Entwicklungsstand `8e294698e8` änderte F gegenüber M einen von zwölf
Verläufen. In `fort-free-dev-20261221-ivory-2` schützte die Corp F&E
anstelle von HQ und belegte das neue Fort sofort. Die erste Abwehr gelang.
Im nächsten eigenen Hauptfenster hatte die Corp null Credits. Der Runner
holte vier Punkte im Fort statt aus F&E. Beide Varianten gewannen 7 zu 4,
F wertete in Zug 13 und 17 statt 9 und 13. Sieben erfolgreiche HQ-Runs
ohne unmittelbare Punkte belegen für sich keinen Tempogewinn der Corp.

Elf Starts endeten dreimal regulär. A/M/F gewannen 4/5/5 davon. Der einzige
Siegerwechsel trat bereits zwischen A und M auf. Alle drei Varianten
werteten sieben Folgeagenden in vier Partien hinter fortbestehendem ICE.
Davon erfolgten drei Wertungen im Einbauzug und vier nach mindestens einem
Runner-Zug. Keine Entscheidung hing hier von der Gleichstandsregel ab. Bei je 130
vergleichbaren Übergaben blieben 41/42/41 Mal mindestens zwei Agenden in HQ.
In `lab-3` erreichte A die Grenze von 600 Aktionen. Der gesamte Start
bleibt außerhalb der Ergebnisbilanz. Die kleine Entwicklungsprobe trägt
weder eine Änderung der Gewichte noch eine Freigabe.

#### Finanzierung und Schutz bis zur Wertung

Nur in der privaten Simulation ergänzt H den Fortvergleich F um
`scoreHorizon: true` in `plan_competition` mit `hqHold` und dem bisherigen
Entwicklungsabschlag von 0,5. Die Produktiv-KI bleibt unverändert. Die
[allgemeine Stellungsbewertung](../../../packages/ai/src/plans/corp-position-value.ts)
berücksichtigt Geldklicks bereits. Beim direkten Vergleich mit Halten in HQ
hatte F dagegen die Entwicklungskosten vor der ICE-Aktivierung reserviert.
H trennt die sofortige Verpflichtung von später verdienbaren Credits.

1. Am vollständigen Übergang zum Runner gilt die gemeinsame Rechnung für
   alle bedrohten Ziele. Dieselbe ICE-Instanz kostet nur einmal. Noch zu
   verdienende Credits dürfen diesen Schutz nicht finanzieren.
2. Für jede installierte Agenda zählt der
   [Finanzierungsplan](../../../packages/ai/src/corp/score/score-funding-windows.ts)
   die noch nötigen Marken und die Geldklicks für den Fehlbetrag
   `max(0, Marken + Restreserve − freie Credits)`. Nur wenn dieser positiv
   ist, kommen die von der Engine ausgewiesenen einzubehaltenden Einnahmen
   hinzu. Bei zwei fehlenden Marken und einem freien Credit macht eine
   Einbehaltung von einem Credit aus drei nötigen Klicks vier. Bereits
   verfügbares Geld bleibt erhalten. Die Restreserve ist ein Bewertungsziel.
   Die Engine liefert zwei künftige Klickbudgets nach Abzügen. Vorausgesetzt
   wird pro Zug derselbe ausgewiesene Brutto-Pflichtzug aus F&E. Einmalige
   Ersatzeffekte, unbekannter Nachschub und Zusatzoperationen werden nicht
   fortgeschrieben. Geld vor Entwicklung ist eine mögliche Aufteilung.
   Reicht es nicht, entfällt der Bonus in diesem Horizont. Eine spätere
   Wertung bleibt möglich. In HQ kommt der Aufwand für den Einbau hinzu.
   [Fehlende Klicks und fehlende Credits](projekt-meister.md#wertungsfrist-und-fehlende-credits)
   können durch einbehaltene Einnahmen voneinander abweichen.
3. Vor einer Wertung im zweiten Folgezug prüft die
   [Schutzrechnung](../../../packages/ai/src/simulation/corp-score-windows.ts)
   zusätzlich einen Runner, der zunächst mit seinen Klicks sichtbares,
   wiederholbares Einkommen spart und im nächsten Zug angreift. Der größere
   der beiden Zugriffswerte bestimmt den Abschlag auf den Zeit- und
   Punktebonus, auch bei einer möglichen Siegwertung. Für die Einstufung
   als geschützt muss die Wertung erreichbar sein. Alle bis dahin nötigen
   Zugriffsprüfungen müssen null ergeben. Nur die beste Agenda trägt den
   Bonus. Unbekannte Kosten oder unvollständige Projektionen lassen den
   betroffenen Vergleich offen.

Das ist eine Empfindlichkeitsprüfung auf demselben sichtbaren Brett.
Die Angriffe sind Alternativen. Ihr Maximum ist keine Verlustwahrscheinlichkeit
über mehrere Runden. Nach echten Aktionen wird neu gerechnet. Verdeckte
Events und künftige Änderungen des Rigs werden nicht vorweggenommen.
Das zeigt die Gegenprobe mit Inside Job. Vor dem Einbau sind der vollständige
Corp-Eingang und die Bewertung gleich. Der gewöhnliche Run scheitert an der
aktiven Data Wall. Mit dem verdeckten Ereignis kann der Runner dieselbe
Agenda für einen Klick und zwei Credits stehlen. Die Einstufung „geschützt“
gilt ausschließlich für die sichtbaren Angriffsmöglichkeiten.

Die [Engine-Gegenproben](../../../packages/ai/src/simulation/corp-score-windows.native.test.ts)
ändern die Entscheidung in beide Richtungen. Zwei spätere Geldklicks
ermöglichen einen Einbau trotz knapper Kasse. In der Gegenrichtung stoppen
vier aktive Data Walls den ersten Angriff eines Runners mit sichtbarem Dwarf.
Spart er zunächst vier Credits, kann er beim nächsten Angriff stehlen. Der
Bonus sinkt im Einbauvergleich von acht auf vier. Die Agenda bleibt in HQ.

Die gemeinsame Reserve ist keine Abbuchung. Bei getrennten Data Walls vor
HQ und Fort kann die Corp mit einem Credit nur eine aktivieren. In einer
kontrollierten Folge aus HQ- und Fort-Run rettete der Verzicht auf den
HQ-Schutz die Agenda im Fort. Mit einer Dreipunkteagenda als einziger Karte
in HQ kostete dieselbe Wahl drei Runner-Punkte. Mit einer Operation in HQ
blieb der Zugriff punktlos. Deshalb muss die Bewertung das tatsächlich
gefährdete Ziel und die Folgen einer Zahlung unterscheiden.

Vier gepaarte Entwicklungsstarts mit freien Runnern ergaben bei F und H
jeweils dieselbe vollständige Zugfolge. Nur eine Alternative in elf
Vergleichen mit Finanzierungsplan erreichte erst den zweiten Folgezug.
In `ivory-2` braucht die erste Agenda
nach gemeinsamer ICE-Rechnung acht Klicks bei sechs verfügbaren. Der Bonus
sinkt von zehn auf null. Die Alternative in HQ bleibt schlechter bewertet.
Tatsächlich wurden ein Credit im Fort und vier vor F&E ausgegeben, später
wurde das ICE im Fort entfernt. Dieser Fall belegt die Finanzierungslücke,
keinen Spielstärkegewinn. Sofortige Wertungen wie in `fast-1` prüfen keinen
Schutz während eines Runner-Zugs.

```powershell
node --import tsx scripts/corp-linear-fort-dev07.mts --horizon fort-free-dev-20261221-ivory-2 fort-free-dev-20261221-speed-2 fort-free-dev-20261221-fast-1 fort-free-dev-20261221-lab-2
```

#### ICE aktivieren oder Zugriff zulassen

Das laufende Run-Fenster gehört zu `corp.defend_servers`. Die
[Defense-Discovery](../../../packages/ai/src/corp/defense/defense-rez-discovery.ts)
verknüpft die genaue Rez-Route mit der
[Wertungsreserve](../../../packages/ai/src/corp/defense/corp-defense-score-reserve.ts).
Bei einem produktiven Angebot wird
[der Pass ausgesondert](../../../packages/ai/src/plans/corp-action-disposition-contributors.ts).
Bei verletzter Reserve kann schon die Aktivierung ausscheiden. Der lineare
Vergleich der Corp-Hauptaktionen erhält diese beiden Alternativen nicht.

Der [Simulatorvergleich](../../../scripts/lib/corp-linear-rez.mts) beobachtet
die angebotenen Wege aus Corp-Sicht. Er bindet das aktuelle ICE, Ziel,
Preis und die Einschätzung des Zugriffs an dieselbe Stellung. Nur ein
gewöhnliches Angebot aus genau einer Aktivierung und einem Pass mit
einfacher Zahlung wird verglichen. Weitere Aktionen, Sonderzahlungen und
fehlende Bindungen bleiben offen. Die rekonstruierte Reserve erklärt den
bekannten Kostenpfad. Die tatsächlich gewählte Aktion wird separat erfasst.

Je Agenda werden die beiden **frühesten finanzierbaren Wertungen** nach der
sofortigen Zahlung beziehungsweise dem Pass verglichen. Bedingung sind der
Fortbestand des Projekts und unveränderte weitere Kosten. Bei `m` fehlenden
Marken, `k` freien Klicks und `d` einbehaltenen nächsten Einnahmen braucht
die Corp bei einfachen Aktionen für den nächsten Zug
`max(0, m − max(0, k − m − d))` verfügbare Credits, sofern `k ≥ m` und der
Pflichtzug möglich ist. Die Rechnung enthält keine freiwillige Restreserve.
Sie allein bescheinigt weder den Fortbestand der Agenda noch eine legale
Wertung. Das prüfen die [nativen Abzweigungen](../../../scripts/lib/corp-linear-rez.test.mts).

Die [Engine-Projektion](../../../packages/engine/src/game/view/visible-corp-score-continuation-quote.ts)
und die [Validierung der KI-Eingabe](../../../packages/ai/src/input-dto/corp-card-quotes.ts)
rechnen Geldklicks mit derselben Einbehaltung wie die tatsächliche
Gutschrift ab. Vorhandenes Geld bleibt verfügbar. Bei zwei fehlenden Marken,
drei Klicks und einer offenen Einbehaltung bringt der einzige freie
Geldklick null Credits. Für die Siegwertung braucht die Corp dann beide
Credits bereits vor Zugbeginn.

Für ein installiertes Projekt mit vollständiger Quote veröffentlicht
[Score](../../../packages/ai/src/corp/score/score-funding-windows.ts) im Run
zusätzlich das Mindestguthaben, mit dem die Wertung noch im zweiten Folgezug
finanzierbar ist. Defense vergleicht den frühesten Termin beim Pass mit dem
Termin nach Aktivierung und weiteren gebundenen Schutzkosten.
`admission.scoreTiming` zeigt `next`, `second` oder `outside` je Weg. Ein
fehlender Vergleich ist kein Gleichstand. Der Pass setzt für diese Prüfung
den günstigsten Fall ohne weitere Ausgabe an.

- Der Stopp eines sofortigen Runner-Siegs und der Schutz der angegriffenen
  Wertungsagenda selbst behalten Vorrang.
- Erreicht der Pass den nächsten Zug, bleibt die dafür nötige Summe geschützt.
  Erreicht er erst den zweiten, darf die Corp bei einem nachgewiesenen Stopp
  mit gefährdeten Punkten die niedrigere Reserve nutzen, wenn sie den
  zweiten Termin und weitere Schutzansprüche wahrt. Liegen beide Wege
  außerhalb des Horizonts, gibt der Vergleich kein Geld frei.
- In der HQ-Probe mit vier gefährdeten Punkten, drei fehlenden Marken und
  einem oder zwei Credits stoppt die Corp jetzt den Zugriff. Beide Wege
  erreichen die Wertung im zweiten Folgezug. Bei drei Credits ermöglicht
  der Pass die frühere Wertung. Bei vier bleibt sie auch nach Aktivierung
  erreichbar. Die [nativen Prüfungen](../../../packages/ai/src/corp/defense/score-rez-timing.native.test.ts)
  binden diese Entscheidungen an Plan, Schritt und die aktuelle Aktion.

#### Punkte für eine frühere Wertung abgeben

Im [Vergleich der Wertungsfolgen](../../../scripts/lib/corp-linear-score-race.test.mts)
ist bei drei Credits nach dem Pass die Wertung im nächsten Corp-Zug
finanzierbar. Der Stopp kostet einen Credit und verschiebt sie bei normalen
Geldklicks um einen Zug. Für die Beurteilung sind drei Fragen getrennt
zu beantworten.

1. **Wer kann zuerst gewinnen?** Ein sofortiger Runner-Sieg beendet die
   Folge vor der eigenen Wertung. Bleibt die Corp im Spiel, kann der Pass
   die eigene Siegwertung vor den nächsten Runner-Zug ziehen. Dabei zählen
   auch erfolgreiche Runs mit weiteren verfügbaren Aktionen.
2. **Welche Punkte ändern am selben Stichtag den Besitzer?** Verglichen
   werden beide Wege bis zur zweiten eigenen Wertungsmöglichkeit. Erhält
   die Corp auf beiden Wegen denselben Punkt, zählt der frühere Ertrag nur
   über seine Verwendung. Geht die Agenda beim Warten an den Runner, steigen
   durch die frühe Wertung die eigenen Punkte und die gegnerischen sinken.
   Ein später erneut erreichbares HQ mindert den Nutzen des ersten Stopps.
   Vorab zählen die sichtbare Exposition und die zusätzlichen
   Zugriffschancen. Das spätere Ziehergebnis dient nur der Prüfung.
3. **Führt die Corp den gewählten Weg aus?** Im Versuch mit vier Punkten
   in HQ verbrauchte die freie Corp den ersten Klick nach dem Pass für
   eine Data Wall vor F&E. Selbst bei vorgegebener erster Entwicklung
   folgte die Installation beim zweiten Klick. Die Ein-Punkt-Agenda wurde
   in beiden freien Zweigen erst im zweiten Corp-Zug gewertet.

Bei 0 zu 0 und einem überwindbaren ICE am Außenfort erreichte der freie Runner in vier
Vergleichen die verzögerte Agenda. Bringt sie `A` Punkte und kostet der
Pass sicher `H` HQ-Punkte, beträgt der Vorteil im Punktabstand dann
`2 × A − H`. Zwei eigene Punkte anstelle von zwei gestohlenen verändern
den Abstand um vier. Bleibt die Agenda hinter ICE sicher, entfällt dieser
Vorteil. Bei unsicherem Ausgang sind die erwarteten Punktestände beider
Wege am selben Termin maßgeblich. Eine mögliche Siegwertung hat Vorrang.

Eine frühere Auszahlung kann die Antwort ändern. Bei vier eigenen Punkten
und zwei vorbereiteten Agenden brachte Hostile Takeover fünf Credits.
Drei davon finanzierten Marine Arcology. So gewann die Corp im zweiten
Zug. Bei umgekehrter Reihenfolge blieb sie bei sechs Punkten.
Bei offener F&E installierte die freie Corp stattdessen zuerst ICE.
Bei geschützter F&E wertete sie die Zwei-Punkte-Agenda zuerst. Hier
reichte ein einziger vorgegebener Klick auf Hostile Takeover, um die
Gewinnfolge einzuleiten. Danach entschieden beide Seiten frei.

#### Den Zeitvorteil nach dem HQ-Pass nutzen

Mit drei Credits und drei Klicks kann die Corp genau eine der beiden
Agenden im ersten Zug werten. Bei vier eigenen Punkten entscheidet der
Ertrag der ersten Wertung, ob im zweiten Zug auch die andere gelingt.
Der [Versuch zur Planfortsetzung](corp-plan-contracts.md#planfortsetzung-nach-einem-hq-pass)
beginnt vor der ICE-Entscheidung. Beide Seiten wählen ab diesem Zeitpunkt
frei. In jeder der acht synthetischen Stellungen beginnen die reguläre
KI, die reine Beobachtung und der Vergleich am selben Spielstand.
Die Beobachtung reproduziert die Aktionen und den Endhash der Referenz.

| Was ändert sich? | Ergebnis bis zum Ende des zweiten Corp-Zugs oder Spielende |
| --- | --- |
| Vier eigene Punkte, geschütztes F&E und beide Außenforts geschützt | Die reguläre KI wertet Marine Arcology zuerst und bleibt bei 6 zu 4. Die frühere Wertung von Hostile Takeover bringt fünf Credits. Drei bezahlen die zweite Agenda. Die Corp gewinnt 7 zu 4 und hat zwei Credits übrig. |
| Zwei Credits werden einbehalten | Die Engine meldet drei verfügbare Credits. Die Corp gewinnt 7 zu 4 und hat keinen Credit übrig. |
| Drei Credits werden einbehalten | Zwei verfügbare Credits reichen bei drei notwendigen Entwicklungen und drei Klicks nicht aus. Die Reihenfolge bleibt unverändert. |
| Die wartende Agenda ist mit einem sichtbaren Icebreaker erreichbar | Der Schutz reicht für die neue Reihenfolge nicht aus. |
| F&E ist offen | Die Verteidigung hat Vorrang. Der erste Klick geht an ICE vor F&E. Die Wertungsangebote stehen in dieser Entscheidung nicht gleichrangig zur Wahl. |
| Fünf eigene Punkte | Marine Arcology gewinnt sofort. |
| Der Runner kann in HQ gewinnen | Die Corp aktiviert das ICE. Es entsteht keine Vormerkung. |
| Nur Hostile Takeover liegt bereit | Es fehlt eine zweite Verwendung für die Auszahlung. Die Wahl bleibt unverändert. |

Der Versuch klärt die Reihenfolge **nach** dem Pass. Ob sich das
Abgeben der vier Punkte in HQ bereits vor dem Pass rechtfertigen ließ,
bleibt offen. Die Prüfung des zweiten Forts verwendet das aktuelle
Runner-Fenster der Engine. Änderungen durch die erste Wertung, weitere
gezogene Karten und die tatsächliche Runner-Antwort zeigen sich erst im
gespielten Verlauf.

#### Wann der Schutz von Forschung und Entwicklung vorgeht

Die produktive KI vergleicht hier zwei mögliche Niederlagen mit verschiedenen
Maßstäben. Für die Zentrale zählt, ob schon ein erfolgreicher Zugriff die
fehlenden Punkte enthalten **kann**. Für eine installierte Agenda zählt, ob
ihre Wertung in diesem Zug einen für den Runner ausreichenden Diebstahl
verhindern würde. Bei dieser Einstufung genügt der Punktewert. Die
Überwindbarkeit des Außenforts ist keine Voraussetzung.

- Die [Zentralenbewertung](../../../packages/ai/src/corp/defense/corp-central-defense-facts-adapter.ts)
  bestimmt das Maximum aus dem bekannten Restbestand und der möglichen
  Zugriffszahl. Ein dringender ICE-Einbau kann damit
  [Priorität P2](../../../packages/ai/src/plans/corp-defense-funding-contract.ts)
  erhalten.
- [Score](../../../packages/ai/src/corp/score/score-project-signals.ts)
  meldet `preventsTerminalSteal` für die rechtzeitige Wertung einer
  installierten Agenda mit genügend Punkten für den Runner-Sieg.
  Damit steigt die [Wertung von P3 auf P2](../../../packages/ai/src/corp/score/corp-score-priority.ts).
  Ein sofortiger eigener Sieg hat P1.
- Der [Zugplaner](../../../packages/ai/src/plans/corp-turn-planner-shadow.ts)
  verlangt bei einem exakt ausführbaren dringenden Wertungsplan dessen
  Erfüllung über `urgent-exact-score-owner`. Ein gleich dringender reiner
  ICE-Einbau erfüllt diese Pflicht nicht. Eine Änderung der Gewichte am
  Ende der Suche würde die Auswahl deshalb nur teilweise erreichen.

**Das Ergebnis hängt vom tatsächlichen Schutz ab.** Hinter Quandary kann
Marine Arcology eine Runde warten, wenn der Runner diesen Schutz nicht
überwinden kann. Ein vergleichbarer Zugriff auf die Agenda hinter Data
Wall mit sichtbarem Dwarf gewinnt die Partie für den Runner. Auch vor F&E
stoppt die aktivierte Data Wall den vorbereiteten Dwarf nicht. Dass die
freie Runner-KI F&E nach dem Einbau meidet, ist für sich genommen kein
Beweis für einen Stopp.

Die [Bestandsrechnung](../../../packages/ai/src/corp/defense/rd-point-window.ts)
zählt, wie viele Auswahlen ohne Zurücklegen die fehlenden Punkte erreichen.
Sie nimmt gleich wahrscheinliche Reihenfolgen an und verwendet nur die
abgeglichene eigene Kartenmenge und den bekannten Zugriffsrahmen. Die
Quote gilt für einen erfolgreichen Zugriff. Sie enthält weder die
Zielwahl noch die Überwindung von ICE, zusätzliche Diebstahlkosten,
Sonderwirkungen oder weitere Runs.

| Punkte des Runners nach HQ | Karten pro Zugriff | Genügend Punkte im Bestand | Freier erster Klick bei geschützter Marine |
| --- | ---: | ---: | --- |
| 1 | 1 | 0 von 41 | Entwickeln |
| 1 | 2 | 30 von 820 | F&E schützen |
| 4 | 1 | 5 von 40 | F&E schützen |
| 5 | 1 | 10 von 40 | Entwickeln |
| 6 | 1 | 11 von 39 | Entwickeln |
| 6 | 2 | 363 von 741 | Entwickeln |

Bei vier Runnerpunkten lag der F&E-Einbau mit P2 vor der Wertung mit P3.
Bei fünf und sechs kamen beide Angebote mit P2 in der Zugplanung an.
Die sofortige Wertung hatte dann Vorrang. In den verschiedenen Stellungen
bleiben durch die bereits gewerteten Karten unterschiedlich
viele Karten in F&E. Die Tabelle belegt die Entscheidungsschwelle an einer
Zwei-Punkte-Agenda. Sie liefert keine allgemeine Schwelle für Risikobereitschaft.

**Gegenprobe mit zwei vorbereiteten Agenden.** Bei vier eigenen Punkten
und einem Runnerpunkt reichen 20 von 703 möglichen Kartenpaaren für den
Runner-Sieg. Die Corp baut in beiden verdeckten Reihenfolgen zuerst ICE.
Wertet sie stattdessen zuerst Hostile Takeover, finanziert sie die
Siegwertung von Marine Arcology im zweiten Zug. Sie erreicht diese nur,
wenn der Runner nicht vorher gewinnt. Im kontrollierten Fall mit zwei
erreichbaren Drei-Punkte-Agenden gewinnt der freie Runner, mit denselben
Agenden weiter unten die Corp. Die Wahl der Corp vor dem Zugriff muss
in beiden Fällen dieselbe bleiben.

### Forschung und Entwicklung gegen einen Sieg im Folgezug

Der [Simulatorvergleich](corp-plan-contracts.md#forschung-und-entwicklung-oder-wertung)
stellt zwei Fragen. Kann die Corp durch einen bezahlbaren Stopp einen
entscheidenden Zugriff verhindern und trotzdem bis zum nächsten Zug
werten? Verliert sie durch den Einbau den eigenen Sieg im nächsten Zug?

Für einen erfolgreichen Zugriff enthalten `H` von `N` gleich wahrscheinlichen
Kartenauswahlen genug gedruckte Punkte. Ein eigener Sieg bis zum zweiten
Corp-Zug zählt im Versuch +1, eine Niederlage −1, eine offene Partie 0.
Die Differenz zugunsten der sofortigen Wertung wird ohne Rundung berechnet.

```text
Vorsprung Wertung = Siegtermin × (N − H) − wirksamer Schutz × H
```

Beide Faktoren sind 0 oder 1. Der Siegtermin zählt nur, wenn der ICE-Klick
diesen Termin kostet. Der Schutz zählt nur für einen bezahlbaren Stopp
bei geschütztem Außenfort und rechtzeitig nachholbarer Wertung. Ein
positives Ergebnis spricht für die Wertung, ein negatives für den Einbau.
Bei null bleibt die bisherige Wahl. Bei zwei nachgewiesenen Vorteilen
liegt der Gleichstand bei der Hälfte der Auswahlen. Diese Gewichtung ist
eine Versuchshypothese. Sie schätzt weder die Häufigkeit eines Runs noch
die Gewinnchance einer offenen Stellung.

| Freie Entscheidung | Ergebnis bis zum zweiten Corp-Zug |
| --- | --- |
| Geschützte Marine, fünf oder sechs Runnerpunkte, kein passender Brecher | Der Vergleich zieht den Einbau vor. In drei Paaren verhindert er die drei frühen Niederlagen bei vorne liegender Agenda. Marine wird in allen sechs Stellungen gewertet. |
| Sichtbarer Dwarf gegen Data Wall | Der vorbereitete Runner kann das ICE passieren. Der Einbau erhält keinen sicheren Schutzwert. Die reguläre Wahl bleibt bestehen. |
| Hostile Takeover finanziert die Siegwertung | In vier Paaren wählt die Corp die frühe Auszahlung. Viermal gewinnt sie im zweiten Zug, viermal gewinnt der Runner vorher. Mit Einbau zuerst blieben alle acht Stellungen offen. |

Im Beispiel mit 20 von 703 Paaren beträgt der Vorsprung der Wertung
`683 − 20 = 663`. Die absichtlich gewählten vorderen und hinteren
Kartenlagen sind Gegenproben. Sie bilden diese Häufigkeit nicht ab.

Im [Versuch](../../../scripts/lib/corp-linear-score-race.test.mts) sind
HQ-Pass und Diebstahl vorgegeben. Nach demselben Pflichtziehen entscheiden
reguläre KI, Beobachtung und Vergleich frei. Zwei weitere Wege schreiben
nur den ersten Corp-Zug vor. Separate Gegenproben geben dem Runner
Vorbereitung und Angriffsziel vor und lassen Aktivierung und Begegnung
frei. In den 13 Paaren blieben erste Auswahl und Rechnung beim Tausch
der verdeckten Reihenfolge gleich. Die Beobachtung reproduzierte in allen
26 Stellungen den regulären Endhash. Der Horizont endet spätestens nach
der zweiten Corp-Hauptphase.

**Wiederholte Zugriffe.** Ohne Änderung der Kartenreihenfolge zeigte
der zweite Run in der Gegenprobe wieder dieselben Karten. Nach dem
Diebstahl der obersten Agenda erreichte der Runner mit R&D Interface
eine schon gesehene und eine neue Karte. Die neue Agenda brachte den
siebten Punkt. Die nächste Rechnung muss Entnahmen, verbleibende Klicks
und tatsächlich neue Karten berücksichtigen. Sie darf die Chance des
ersten Runs nicht einfach zweimal ansetzen.

```powershell
node --import tsx --test scripts/lib/corp-linear-rez.test.mts
node --import tsx --test scripts/lib/corp-linear-score-race.test.mts
node --import tsx scripts/corp-linear-fort-dev07.mts --rez fort-free-dev-20261221-ivory-2 fort-free-dev-20261221-speed-2 fort-free-dev-20261221-fast-1 fort-free-dev-20261221-lab-2
```

### Lineare Auswahl im Simulator prüfen

Die beiden Befehle zeigen die festgelegten Eingaben ohne Spielstart.

```powershell
node --import tsx scripts/corp-linear-full-dev01.mts --spec
node --import tsx scripts/corp-linear-command-probe-dev03.mts --spec
```

Beim [Partievergleich](corp-learning-plan.md#arbeitsstand-nach-den-ersten-versuchen)
unterscheiden wir andere Zahlenwerte, andere Spitzen, eine andere Planwahl
und den tatsächlich ausgeführten Befehl. Nur bis zur ersten Abweichung sind
Aktionsindizes bei identischer Vorgeschichte direkt vergleichbar.
Bei exaktem Gleichstand kann der bisherige Plan den Ausschlag geben.

Die Nachprüfungen verwenden die über SHA-256 gebundenen Originalaggregate
aus dem privaten Space. `dev02` liest `corp-linear-full-ergebnisse.json`,
`dev04` liest `corp-command-probe-results.json` und `dev06` liest das
Partieaggregat zusammen mit `corp-linear-gaps-ergebnisse.json`.
Startbelege und Einzeldaten bleiben lokal unter `docs/Berichte/`.
Bei einer Informationsgrenze prüft `dev06` erst nach der Partie den
ersten nativen Schritt an der gebundenen Ausgangslage. Der Vorabbefund
enthält nur die sichtbare Quote. Eine Änderung des Zufallszählers oder
die Abnahme der Anzahl Karten in F&E gehört zur getrennten Ursachenprüfung.

### Einmalige Teilwahl im Simulator

Für einen gezielten Gegenversuch auf der unveränderten G2-Referenz
aktiviert `--measured-at` genau eine Wahl am angegebenen Aktionsindex.
Ein Beispiel mit dem kurzen Anfang eines lokalen Entwicklungsstarts

```powershell
corepack pnpm exec tsx scripts/corp-decision-report.mts C:\Projekte\NETGRID\data\local\phase1-geld\archive\10.gz 23 --measured-at 20
```

Diese Option ist mit `--standard`, zusätzlichen Geldaufträgen oder
Einbaufolgen unvereinbar. Ohne erreichbare Bewertung am Ziel meldet der
Simulator `corp_measured:unavailable_choice`. Er verschiebt den Eingriff
nie auf einen späteren Klick. Die normale Enthaltung im ganzen Feld,
der Gleichstand und die Prüfung eines Folgeauftrags bleiben nachvollziehbar.

Die [Teilwahl](../../../packages/ai/src/plans/corp-measured-choice.ts)
setzt mindestens zwei vergleichbare Zugenden und mindestens einen
offenen Weg voraus. Die ursprüngliche Wahl muss selbst messbar sein.
Ein vorgemerkter Auftrag sperrt den Wechsel auch dann, wenn seine
Fortsetzung in dieser Gruppe offen bleibt. Nur ein eindeutiger Vorsprung
eines anderen ersten Befehls kann die Auswahl ändern. Laufender Index
und Originalnummern bleiben erhalten. Es gibt keinen Punktwert für den
offenen Weg und keinen neuen Folgeauftrag aus dem Teilvergleich.
`decision.measuredTrial` nennt die vorherige Auswahl, den neuen Index
oder `null` und den Grund. Die Erklärung überprüft das Ergebnis anhand
der erfassten Optionen erneut.

Der Bericht gleicht den Versuch mit und ohne Beobachtung ab. Zusätzlich
belegt eine dritte, unveränderte Referenz die gleiche Vorgeschichte und
dieselben Eingaben, Vorschauen, Bindungen und Werte des gesamten Felds am Ziel. Bei
einem Wechsel müssen beide tatsächlich ausgeführten Befehle und die
Zustandsprüfsummen direkt danach verschieden sein. Danach gibt es zwei
Verläufe. Bei Beibehaltung müssen alle Befehle, Zustandsprüfsummen und
Folgeprüfungen übereinstimmen. `measured` hält die Referenzausführung
und die beiden Endstände fest. Ein Abbruch an der Aktionsgrenze ist
kein Spielergebnis.

## Welche Fortsetzung zur Bewertung gelangt

Vor der gemeinsamen Auswahl bestimmt die [Vorschau](../../../packages/ai/src/plans/corp-position-search.ts)
je Angebot eine Fortsetzung. Bei berechneten Knoten enthält
`observation.previews[].position` die bereits verwendeten Beiträge und
die erreichte Stellung. Die Summe ist der lokale Positionswert. Eine
abgeschlossene, messbare Folge hat Vorrang vor einem offenen Zwischenstand.
Nur das letzte `preferred` je Angebot zeigt die übernommene Folge.

Für einen Geldauftrag mit Kartenkopie und Ort verfolgt
`decision.options[].installation` den Einbau genau dort. Die Gründe
gehören zum jeweiligen Schritt. Beispielsweise kann die Finanzierung
zuerst unzureichend sein und ein erneuter Versuch im letzten Klick
an der Frist scheitern. Ein fehlender Versuch belegt keinen Ausschluss
durch den Planer. Bei gemessenen Zugenden mit gedeckter Reserve und
ohne Suchabbruch weist `gap` den Rückstand zur übernommenen Folge
desselben Auftrags aus. Positive Beiträge sprechen für die übernommene
Folge. Die abschließende Bewertung vergleicht anschließend die Angebote
miteinander. Sie sieht die vorher ausgeschiedenen Fortsetzungen nicht.

## Vollständige Einbaufolgen im selben Bewertungsaufruf

Der private Versuch `fundedInstallations: true` setzt
`fundingPurposes: true` und damit die Prüfung der Folgeschritte voraus.
Ein lokaler Vergleich gegen die getrennten Geldaufträge funktioniert so

```powershell
corepack pnpm exec tsx scripts/corp-decision-report.mts C:\Projekte\NETGRID\data\local\phase1-geld\archive\73.gz 25 --funded-installations
```

Die Suche behält ihre 24 Schritte und alle ursprünglichen Angebote.
Für jede Finanzierung einer Agenda oder eines ICE sammelt sie zusätzlich
die bereits errechneten Folgen, die genau diese Karte am beauftragten
Ort einbauen. Dafür müssen die Prüfung des zuständigen Moduls und die
Projektion bis zum messbaren Runner-Fenster reichen. Das jeweilige
Zugende muss die Reserve decken. Bei einem offenen ursprünglichen Weg,
Spielende oder ausgeschöpftem Budget bleibt der Vergleich unverändert.

Der [gemeinsame Aufruf](../../../packages/ai/src/plans/corp-strategy-choice.ts)
bewertet die ursprünglichen Wege und die zusätzlichen Folgen zusammen.
Die Bindung an Auftrag, Kopie und Ort bleibt außerhalb des Bewerters.
Je Auftrag zählt der höchste Wert. Bei Gleichstand mit der bisherigen
Vorschau bleibt diese erhalten. Die bestehenden Regeln für Gleichstände
zwischen Aufträgen, Vorrang und Fortsetzung gelten weiter.
`decision.paths` zeigt alle tatsächlich bewerteten Folgen, den besten
Weg je Auftrag und den schließlich ausgewählten Plan. Ein individueller
Bewerter kann hier einen anderen Weg bevorzugen als die Vorschau.

Die [Prüfung im vorausberechneten Zustand](../../../packages/ai/src/simulation/corp-projected-plan-check.ts)
kann schon ein Bedarfssignal akzeptieren. Das ist keine Garantie für
eine ausführbare Route im nächsten echten Fenster. Erst dort prüft der
Planer die genaue Fortsetzung erneut. Im [nativen Test](../../../packages/ai/src/simulation/corp-strategy-choice-review.native.test.ts)
für zwei HQ-Empfänger sieht der Bewerter drei bisherige und vier
weitere Folgen. Bei gezielter Wahl zweier verschiedener Empfänger
führt derselbe Geldbefehl zum selben Zustand. Ein gewünschter Einbau
wird anschließend ausgeführt, der andere mangels aktueller Route
verworfen. Bei der ausgeführten Installation betragen die Einbaukosten
null. Ob das Geld einen späteren Rez ermöglicht, bleibt offen.

### Bedarf und Kostennachweis für ICE

Bei eingeschalteter Diagnose nennt `observation.projectedIce` je
geprüftem Einbau den Auftrag, die genaue Folge bis dahin und die
Kostendaten aus dem vorausberechneten Fenster. `requestedIce` hält die
erneute Prüfung eines angeforderten Einbaus im echten Fenster fest.
Das private [Prüfprotokoll](../../../packages/ai/src/plans/corp-installation-review.ts)
verwendet die aktuelle Kosten- und Bindungsprüfung des
Verteidigungsmoduls. Eine leere Liste `routes` bedeutet, dass dafür kein
allgemeines Einbausignal mit Projektion vorliegt. Andere Arten von
Verteidigungsaufträgen bleiben möglich.

* `install` und `installClicks` gelten für das Auslegen.
* `selected` enthält die jetzt für den Schutz ausgewählten Rez-Kosten.
  `minimum` beschreibt eine mögliche hinreichende Kombination.
  Bei unvollständiger Suche ist ihre Minimalität offen. `gap` ist die
  ausgewiesene Finanzierungslücke. Eine gemeinsame Lücke für zwei
  Zentralforts steht gesondert in `centralGap`.
* `current` gibt das Ergebnis der Kosten- und Bindungsprüfung wieder.
  `funded` beschreibt die Finanzierbarkeit der Projektion. Erst die
  spätere Planprüfung, die Ausführung und der bestätigte Zustand
  belegen die gewählte Handlung.

Beim Einbau mit Rez-Preis vier zeigt die native HQ-Gegenprobe bereits
in der Vorschau zwei fehlende Credits. Die aktuelle Kostenauswahl
ist leer, die mögliche Kombination enthält das ICE für vier. Der
Preis von zwei für das andere ICE ist dagegen bereits als ausgewählte
Kombination belegt. Bei beiden Karten stimmt der jeweilige Befund mit
der späteren Prüfung überein.

### Eingeplante Aktivierung und Reaktion im Run

Die private Maestro-Simulation mit `corpDecisionDetails` und expliziter
Suchmethode erfasst für die bewerteten Zugenden die bereits berechneten
`runEconomy.rezScenarios`. Für jeden physischen Zugang hält sie
Vorbereitungsklicks, Eintrittspreis, Runner-Credits, ausgewählte ICE
mit ihren Preisen und einen möglichen vollständigen Stopp fest.
Die Quelle ist die [konkrete Schutzrechnung](../../../packages/ai/src/corp/defense/corp-agenda-window-risk.ts)
vor der Auswahl erfolgreicher Zugriffswege. Dadurch bleiben auch vollständig
abgewehrte Angriffe sichtbar. Bei alternativen Finanzierungen gehört nur
die Rechnung der ausgewählten Variante zum jeweiligen Zugende.
Eine leere Auswahl ist von einer fehlenden Rechnung zu unterscheiden.
Die Daten gehen weder in die Rangfolge noch ins Plangedächtnis ein.

Für den [Abgleich in Meister](projekt-meister.md#eingeplante-und-tatsächliche-abwehr-in-etappe-4)
zeichnet [`observe`](../../../scripts/meister-abwehr/capture.mts) die
tatsächlichen Befehle und die Corp-Sicht auf. Die
[`compareDefense`-Auswertung](../../../scripts/meister-abwehr/compare.mts)
arbeitet auf dieser Aufzeichnung. Sie benötigt keine weitere Partie.

1. Maßgeblich ist die letzte tatsächlich ausgeführte, vollständig
   bewertete Einzelaktion unmittelbar vor dem Zugende. Kasse, ICE-Kopie
   und Fort müssen zum Übergang passen. Ältere Prognosen bleiben nachvollziehbar.
   Ein später geänderter Weg darf keine frühere Prognose wiederbeleben.
2. Dieselbe Kopie am selben Fort zählt einmal bis zum Ende des nächsten
   Runner-Zugs. Nur wenn alle berechneten Vorbereitungen für diesen Zugang
   dieselbe Kopie zum selben Preis nutzen, zählt sie im Hauptvergleich.
   Varianten mit abweichender Auswahl oder abweichendem Preis bleiben
   separat. Null Credits sind ein Preis. Eine allgemeine Geldreserve oder
   die bloße Erlaubnis zur Aktivierung reicht nicht aus.
3. Der erste Anteil zählt erreichte ICE unter den eindeutigen Erwartungen.
   Der zweite zählt bestätigte Aktivierungen unter den tatsächlich
   angebotenen Aktivierungen beim ersten passenden Angriff. Fehlende
   Legalität und eine Kasse unter dem erwarteten Preis werden getrennt
   ausgewiesen. Für die Ursache sind die angebotenen Zahlungsmittel zu
   prüfen. Eine spätere Wiederholung ersetzt den ersten Angriff nicht.
4. Bei einer Zahlungswahl zählt erst der gebundene Abschluss. Ohne
   gesonderte Zahlungswahl gelten die verbuchten Kosten und der aktivierte
   Zustand. Zugriff und Ausgaben sind eigene Befunde. Für mehrere ICE im
   selben Angriff zählt der Zugriff nur einmal. Nur eine kontrollierte
   Gegenprobe belegt, dass die Aktivierung einen Zugriff verhinderte.
5. Bei Verzicht geben Umgehung, sichtbare Ausrüstung, Punktestand und
   die konkrete Ablehnung der Alternative Hinweise auf die Ursache.
   Am ersten Unterschied die damalige Sicht auswerten. Ein unerklärter
   Verzicht bleibt offen. Ein erst später erfolgter Diebstahl begründet
   die vorherige Entscheidung nicht.

## Welche Folge schon in der Suche ausscheidet

Ein erster Befehl kann mehrere vollständige Zugwege eröffnen. Die
[Suche](../../../packages/ai/src/plans/corp-position-search.ts) bevorzugt
ein gemessenes Zugende gegenüber einem offenen Präfix. Unter gleich
abgeschlossenen Wegen gewinnt der höchste Positionswert. Bei Gleichstand
bleibt der zuerst besuchte Weg. Ein früheres `preferred` in den Rohdaten
zeigt nur, dass der Weg zu diesem Zeitpunkt führte.

Im Bericht steht unter `decision.options[].continuations`, welche
gemessenen Wege für dasselbe Angebot miteinander konkurriert haben.
Die Tabelle nennt Befehle, Ziele, Rez-Kosten, freie Credits und die
Positionswerte je Abzug in der Reihenfolge des Besuchs. `retained` ist
der Zeilenindex der ursprünglich bevorzugten Folge. Der erste Index in
`trials[].leaders` bezeichnet den jeweiligen rechnerischen Gewinner.
Die Diagnose prüft die ursprüngliche Reihenfolge und die Bindung der
bevorzugten Folge an die Vorschau. Die Nummern gelten innerhalb eines
Angebots. Zusätzlich eingereichte Einbauten erscheinen gesondert in
`decision.paths`.

Mindestens zwei vergleichbare reguläre Zugenden sind erforderlich.
Ein Rest in der Warteschlange dieses Angebots, ein erreichtes Spielende
oder negative freie Mittel eines gemessenen Wegs schließen die Rechnung
aus. Ein unbekannter Folgeweg bleibt ohne Wert. Auch wenn ein anderes
Angebot noch offen ist, kann die lokale Auswahl damit sichtbar werden.
Sie enthält weder den gesonderten Beitrag für Fähigkeiten noch die
zentrale Gleichstandsregel oder die Prüfung beim nächsten Klick.

## Den linearen Entwurf mit festen Zugenden vergleichen

`decision.linear` entsteht nach der Partie bei einem regulären
Strategievergleich im Simulator mit Angebotsportfolio. Zusätzliche
Einbaufolgen im selben Aufruf sind hier ausgenommen. Der
[Entwurf](corp-linear-evaluation.md#erster-zahlenvorschlag) sieht nur
Zielpunktzahl, Aufgabe, Ausführer und die schon festgelegten Stellungen.
Eine nicht abgedeckte Aufgabe, offene Enden, Suchgrenzen, Partieende oder
fehlende Zeitfenster lassen den gesamten Vergleich offen. Erst wenn
alle Enden messbar sind, werden Beiträge und Spitzengruppe ausgegeben.
Abstände bis 0,000000001 zählen beim Nachrechnen als Gleichstand.

* `basic` enthält den gemeinsamen Rez-Preis in den freien Credits. Die
  Geldbewertung sättigt sich bei zwei verbleibenden Credits.
* `separate` behandelt ein vorhandenes strategisches Sparziel probeweise
  als vollständig zusätzlichen Anspruch. Der Ursprung der Reserve muss vor
  einer Übernahme belegt sein. Beide Rechnungen verändern nur den Preis
  freier Mittel. Sie erzeugen keine zusätzliche Zahlung oder Wertungsfrist.
* Mit `origin` sind die Komponenten jeder Zeile Veränderungen gegenüber
  der gemeinsamen Ausgangslage. Fehlt nur diese Messung, gelten absolute
  Endwerte. Zum Vergleich zweier Wege derselben Entscheidung fällt der
  gemeinsame Ausgangswert weg. Einen absoluten Wert nie als Gewinn
  gegenüber der Ausgangslage lesen.

Die Nachrechnung verändert weder die gewählte Fortsetzung noch die
Entscheidung. Die lokale Auswertung steht in
`docs/Berichte/DOT-001/Linear/Bericht.md`.

### Welche Fortsetzung vor dem Vergleich verloren geht

`decision.linear.search` setzt bei den bereits besuchten Vorschauen an.
Der Bezug ist der nullbasierte Index in `observation.previews` derselben
Entscheidung. Die Zuordnung läuft über das konkrete Angebot. Gleiche
Erstbefehle oder gleiche Endwerte reichen zur Identifikation nicht aus.
Für jedes Angebot in `groups` gilt

* `retained` ist die bisher festgelegte Folge. Endstellung, Schritttypen
  und linearer Preis müssen mit dem zentral angebotenen Weg übereinstimmen.
* `entries` enthält die besuchten, messbaren Zugenden zum Preis von
  `basic`. `open` nennt abgeschlossene eigene Züge mit offener gegnerischer
  Antwort. Abgebrochene Vorschauen bleiben mit Stoppgrund in der Beobachtung.
* `highest`, `leaders` und `first` zeigen den höchsten Wert, alle dort
  gleich guten Folgen und die davon zuerst besuchte Folge. Nur ein
  positives `gain` oberhalb der Rechentoleranz belegt einen besseren Preis.
  Die äußeren `leaders` geben die führenden Einstiege unter dieser Annahme an.

Die Nachrechnung setzt einen vollständigen Vergleich der festgelegten Wege
voraus. Bei einem besuchten Partieende entfällt sie. Sie erweitert die
Suche um keinen Zug und legt weder den nächsten Befehl noch die
Entscheidung bei einem Gleichstand fest.

### Genau eine zentrale Wertung ersetzen

Für einen gezielten Versuch ersetzt `--linear-at` ausschließlich an diesem
Aktionsindex den zentralen Aufruf von B durch `basic`. Der reguläre
Planer, die Suche innerhalb jedes Einstiegs, die Regeln für Gleichstand
und laufende Aufträge sowie spätere Aufrufe bleiben unverändert. Die
Option ist mit Hand- oder Entwicklungsdiagnose kombinierbar. Der
Standardmodus, die Teilwahl und zusätzliche Finanzierungswege sind
gesonderte Versuche.

```powershell
corepack pnpm exec tsx scripts/corp-decision-report.mts C:\Projekte\NETGRID\data\local\phase1-geld\archive\78.gz 128 --linear-at 65 --hand-at 65
```

Der Bericht bestätigt zwei identische Versuchsläufe mit und ohne
Diagnose und einen dritten Kontrolllauf mit B. Vor dem Eingriff müssen
Befehle, Zustandsprüfsummen und Entscheidungsfenster übereinstimmen.
Am Eingriff müssen auch der vollständige Bewertungsinput, alle
Angebote, Bindungen und Vorschauen sowie die alte und neue Nachrechnung
stimmen. Ein fehlender, mehrfacher, begrenzter oder nicht vollständig
messbarer Aufruf bricht den Versuch ab. `linear.changedPlan` vergleicht
die gewählten Angebote, `linear.changed` den tatsächlich ausgeführten
Befehl. Nach einem Wechsel die beiden Folgen getrennt betrachten.
`linear.reference` und `linear.experiment` gelten bis zum Ende des
jeweiligen Abschnitts. Ein Aktionslimit ergibt keinen Sieger.

### Eine Entscheidung mit allen besuchten messbaren Fortsetzungen

`--linear-search-at` gibt dem Bewerter in **einem** Entscheidungsfenster
auch die anderen gemessenen Zugenden der ursprünglichen Angebote. Beispiel
für die private Gegenprobe mit einem weiteren Klick zur Prüfung des Auftrags

```powershell
corepack pnpm exec tsx scripts/corp-decision-report.mts C:\Projekte\NETGRID\data\local\phase1-geld\archive\16.gz 248 --linear-search-at 235
```

Dieselbe Suche mit demselben Budget von 24 Übergängen muss für jeden
Einstieg ein gemessenes Ende festgelegt haben. Alle besuchten messbaren
Alternativen werden demselben Aufruf hinzugefügt. Die bisherigen Wege
stehen vorn. Innerhalb eines Einstiegs gewinnt eine andere Folge nur
bei einem strikt höheren Preis. Ohne zusätzliche messbare Folge, bei
unvollständiger Ausgangsauswahl, erreichter Suchgrenze oder einem
besuchten Partieende ist der Versuch nicht verfügbar. Weitere offene
Fortsetzungen bleiben im Protokoll und erhalten keinen Preis. Die
Teilwahl und die Aufteilung nach Geldempfänger bleiben eigene Versuche.

Im Simulator setzt `endingsAt` das Fenster. `paths.measured` kennzeichnet
die erweiterte Quittung. Die Ausführung, die privaten Prüffunktionen
für Quelle und Ziel sowie die erneute Legalitätsprüfung bleiben beim
Planer. Die Auswertung bindet jeden Eintrag in `decision.paths` über
`preview` genau einmal an die besuchte Vorschau samt Weg, Folgequellen,
Zielen und Endstellung. `decision.linear.search` bezieht sich weiterhin auf
die ursprünglich bevorzugten Wege. `decision.linear.basic` zeigt
den Preis der nun tatsächlich an den Vergleich übergebenen besten Wege.

Der B-Kontrolllauf bestätigt die ursprünglichen Bewertungsdaten,
Vorschauen und Bindungen. `expandedInput` identifiziert den erweiterten
Aufruf. `changedContinuation` sagt, ob der gewählte Einstieg eine
zusätzliche Folge verwendet. `firstDifferentCommand` bezeichnet den ersten
unterschiedlichen Befehl, bei identischen Abschnitten bleibt es leer.
Ein gleicher Erstbefehl trägt keine Aussage über spätere Handlungen.

**Beispiel 16/235.** Nach der Erweiterung bleibt der Einbau in Fort 1
vorn, nun mit zwei geplanten Geldklicks. Beim nächsten Klick ist das
Ziehen einer Karte offen. Die Strategie enthält sich im gesamten Feld.
Die bisherige Fortsetzung wird als `incomplete` verworfen, die Corp
entwickelt. Eine vollständige Suche am ersten Klick löst die
Entscheidung an der nächsten Informationsgrenze noch nicht.

### Wie die 24 Schritte verteilt sind

`observation.previews[].visit` zählt die tatsächlichen Projektionen ab
eins über alle Einstiege. Auch ein Versuch mit unbekanntem Ergebnis
verbraucht einen Schritt. `excluded` steht für eine vor dem Besuch
verworfene Fortsetzung, `pending` für einen noch wartenden Weg. Beide
haben keinen Wert und verbrauchen keinen weiteren Schritt. Die Reihenfolge
der Diagnosezeilen enthält auch diese Hinweise und ist deshalb kein
Besuchszähler.

Die [Auswertung](../../../packages/ai/src/simulation/corp-search-coverage.ts)
in `decision.coverage` prüft die lückenlose Reihenfolge sowie den Verbrauch
und die verbliebene Warteschlange gegen die Suche. Ohne Stellungsprognose
bleibt das Feld leer. Bei einer Erweiterung um zusätzliche Enden zählen die
ursprünglichen Einstiege jeweils einmal.

| Feld | Bedeutung |
| --- | --- |
| `visits` von `limit` | Anzahl verbrauchter Projektionen im gesamten Aufruf. |
| `byDepth` | Versuche für den ersten, zweiten und jeden weiteren Schritt. Kostenlose Aktionen zählen als eigener Schritt. |
| `covered` | Einstiege mit mindestens einem Ende des Spiels oder einem Zugende mit gemessener Zugriffslage. |
| `byOption` | Je Einstieg die Versuche, davon unbekannte Ergebnisse, die Zahl messbarer Enden, vorher ausgeschlossene und am Limit verbleibende Wege. |

In 24/27 verteilen sich die 24 Versuche auf 7, 11 und 6 Schritte je Tiefe.
Sechs von sieben Einstiegen erreichen ein messbares Ende. Elf weitere
Zweige stehen noch aus. In 25/99 reichen drei Versuche, um an der
unbekannten Karte anzuhalten. Kein Zweig wartet mehr. Ein höheres Limit
würde dort keine weitere Information liefern. `limited` sagt nur etwas
über die verbleibende Warteschlange aus. Eine abgeschlossene Folge und
weitere wartende Geschwister können gleichzeitig vorliegen.

### Agenda nach dem eigenen ICE

`--agenda-after-ice-at` prüft an einer einzelnen Entscheidung, ob nach
einem ICE-Einbau für eine Agenda genau diese Agenda im geschützten Fort
eingebaut werden kann. Der Simulator verwendet dafür `agendaAfterIceAt`
in der G2-Versuchsspur. Diese Variante läuft getrennt von Standardspur,
Teilwahl, Geldaufteilung und linearen Eingriffen.

```powershell
corepack pnpm exec tsx scripts/corp-decision-report.mts C:\Projekte\NETGRID\data\local\phase1-geld\archive\61.gz 61 --agenda-after-ice-at 56
```

Die [Zielprüfung](../../../packages/ai/src/plans/corp-agenda-after-ice.ts)
bindet Bedarf, Agenda und ICE an die jeweiligen Kopien. Für `new_remote`
identifiziert die eingebaute ICE-Kopie in der Projektion genau ein neues
Fort. Bei einem vorhandenen Fort muss der Ort unverändert sein. Nur ein
von der Engine angebotener Einbau am gebundenen Ort kommt infrage.
Fehlende Bindungen oder mehrdeutige Einbauten brechen die Prüfung ab.

`decision.agendaAfterIce` beschreibt jeden geprüften Auftrag.
`agenda.projects` ergänzt dessen ursprüngliche Behandlung in B.

- `quoted` zeigt, ob die Ausgangsplanung bereits eine Rechnung
  `score.afterDefense` hatte. Die erneute fachliche Zulassung ist getrennt.
- `not_projected` bedeutet, dass der Einbau in der Projektion fehlt.
  `already_ranked` bezeichnet einen bereits berücksichtigten Anschluss.
  Bei `originalStop: no_continuation_rank` hatte die Suche für den
  Anschluss keinen Rang. Jetzt prüft das Wertungsmodul den Einbau
  an der Folgestellung erneut. Seine Ablehnung steht in `reason`.
- `extra` bezeichnet einen neu zugelassenen Weg. Erst wenn die bisherigen
  Warteschlangen leer sind, nutzt die [Suche](../../../packages/ai/src/plans/corp-position-search.ts)
  die restlichen der 24 Übergänge. `stop: budget` erklärt einen unbesuchten
  Einbau. `limited` kann auch wegen anderer offener Wege desselben
  Einstiegs gesetzt sein.
- `measured` zählt die erreichten Zugenden mit berechneter Zugriffslage.
  `retained` bedeutet, dass die bevorzugte Vorschau dieses Einstiegs den
  Einbau enthält. Die Wahl des Einstiegs, ein geänderter Befehl und die
  tatsächliche Fortsetzung sind drei weitere Prüfungen.

Der Bericht prüft gegen B die Eingaben, die ursprünglichen Angebote,
alle bisher bewerteten Schritte in ihrer Reihenfolge und die Befehle
bis zur ersten Abweichung. Bei 61/56 erkennt die Suche hinter Endless
Corridor jetzt den Einbau von Priority Requisition mit einer Entwicklung.
Der Wert steigt von −4 auf 11. Die Corp hatte die Folge bereits beim
nächsten Klick neu gefunden. Die ausgeführten Befehle bleiben gleich.

## Derselbe letzte Klick in drei Vergleichen

In 24/18 sind acht Credits und ein Klick übrig. Die Standardspur, B und
der einmalige lineare Eingriff haben bis dahin dieselben Befehle und
Zustände. Die legalen Aktionen, der ICE-Auftrag für Priority Requisition
und der Grundgeldklick stimmen am Ziel überein.

| Spur | Was gelangt zum Vergleich? | Entscheidung und Ausführung |
| --- | --- | --- |
| Standard | Der Schutzauftrag P4 hat Vorrang. Der Geldklick P6 scheidet mit `other_priority` aus. | Ein Zweck bleibt. Kein zusätzlicher Bewertungsaufruf. Wall of Static eröffnet ein Fort. |
| B | Beide Angebote. Wall of Static ist die Vorauswahl. | Geld gewinnt 3 zu 2 und wird genommen. |
| Linear nur bei 18 | Dieselben Angebote. Die Vorschau unterscheidet zwei und drei freie Credits nach gemeinsamem Rez-Bedarf. | Bei beiden ist der Puffer von zwei erreicht. Der Klick kostet je drei Punkte. Die Gleichstandsprüfung findet keinen Unterschied. Wall of Static bleibt vorne und wird eingebaut. |

In B macht die Verteidigung beim Einbau drei Punkte und die Deckstrategie
zwei. Der Geldklick bringt drei für die größere Reserve und drei für den
kleineren Fehlbetrag. Vom jeweiligen Betrag gehen drei für den Klick ab.
Nach kalkulierten sechs Credits für Rez bleiben zwei bzw. drei gegenüber
dem strategischen Ziel von fünf. Bei einem Abzug von zwei statt drei je
fehlendem Credit gäbe es Gleichstand. Der lineare Entwurf ohne weiteres
Sparziel setzt das strategische Ziel nicht als unabhängige Zahlung an.

Der Bericht verwendet für alle Spuren denselben archivierten Start und
34 Aktionen. Für die Standardwahl `--standard`, für B keinen Zusatz und
für die letzte Spur `--linear-at 18` verwenden. Die spätere Stellung
24/27 zur Verteilung der Suchschritte bezieht sich nur auf B. Dort
installiert die Corp erst jetzt Wall of Static. Die anderen beiden
Verläufe nutzen dieses Fort schon für die Agenda.

## Wie stark die Strategie das Ansparen gewichtet

Im privaten Bericht rechnet `decision.reserve` auf denselben bewerteten
Angeboten den [Abzug für die Reservelücke](../../../packages/ai/src/simulation/corp-reserve-comparison.ts)
nach. Bei zusätzlichen Einbaufolgen gelten die Plätze des gemeinsamen
Bewertungsaufrufs in `decision.paths`. Auch wenn ein anderer Bewerter
aktiv ist, bleibt der Bezugspunkt dieser Nachrechnung der deterministische
Wert. Alle Wege müssen ein messbares reguläres Zugende ohne Suchabbruch
und ohne negative freie Mittel erreichen. Die Tabelle erscheint nur,
wenn sich die Lücken am Ende unterscheiden.

Die freie Liquidität berücksichtigt bereits den gemeinsamen Rez-Bedarf
des Runner-Fensters. Von der strategischen Zielreserve wird abgezogen,
was dann frei bleibt. Eine negative Lücke zählt als null. Der Beitrag
zur Positionsänderung ist das Gewicht mal der Lücke vor dem Zugweg
abzüglich der Lücke danach. Die Tabelle variiert allein dieses Gewicht
von drei bis null. Selbst bei null bleiben der positive Wert des
Geldbestands und die Prüfung von Zahlungen und Pflichten erhalten.

Die [Erläuterung zur Reserve](corp-linear-evaluation.md#strategische-reserve-und-rez-kosten)
trennt die Wirkung der Gewichtung von der Herkunft des Bedarfs.

## Nachweis nach einem Geldklick

`creditUse` verbindet den tatsächlich ausgeführten Grundgeldklick mit
dem gebundenen Finanzierungsauftrag und dem unmittelbar folgenden
eigenen Hauptfenster. Nur ein unmittelbar anschließendes Fenster im
selben Zug bestätigt den neuen Kontostand. Bei einer dazwischenliegenden
Choice, einem anderen aktiven Spieler oder einem abgeschnittenen Abschnitt
bleibt er offen. Ein erneuter Geldklick ist kein Nachweis einer Zahlung.

Für den Zielschritt zählen Kartenkopie, Befehl und gegebenenfalls Ort.
Ein anderes Fort für dieselbe ICE-Kopie ist ein anderer Einsatz.
`targetReached` bezeichnet den Zielbetrag. `followUp` beschreibt die
ausgeführte Handlung. `affordability` trennt bereits gedeckte Grundkosten
von einer Schwelle, die erst der bestätigte Geldklick überschritten hat.
Fehlen eine eindeutige Kostenangabe oder frei vergleichbare Mittel, bleibt
die Zahlungswirkung offen. Ein Einbau belegt keine spätere Aktivierung.
Diese Felder entstehen nach der Ausführung und bleiben aus Bewertung
und Trainingsmerkmalen heraus.

## Ein Geldklick für mehrere Zwecke

Im privaten Simulator erweitert `fundingPurposes: true` den
[Portfoliovergleich](../../../packages/ai/src/plans/corp-strategy-choice.ts)
bei aktiver Prüfung der Folgeschritte (`planReview: true`). Der
Standardbetrieb und die bisherige G2-Referenz B setzen diese Option
nicht. Ein lokaler Vergleich mit einem synthetischen Start funktioniert so

```powershell
corepack pnpm exec tsx scripts/corp-decision-report.mts C:\Projekte\NETGRID\data\local\phase1-geld\archive\1.gz 77 --funding-purposes
```

Der Lauf prüft die erweiterte Auswahl mit und ohne Diagnose. Ein dritter
Lauf verwendet dieselbe aktuelle Codebasis und die bisherige Auswahl B.
`comparison` enthält den gemeinsamen Verlauf und den ersten Wechsel von
Auftrag beziehungsweise Befehl oder Zustand. Nach einem Auftragswechsel
kann die interne Planung bereits bei gleichem Brett abweichen. Verglichen
wird höchstens bis zur ersten abweichenden Aktion einschließlich. Die
gesonderte Angabe `archive` vergleicht mit dem historischen Verlauf.

Die [Finanzierungsaufträge](../../../packages/ai/src/plans/corp-funding-orders.ts)
stammen aus bereits ausführbaren Plänen. Nur die garantierte
Grundgeldaktion mit derselben Ausführungsbindung kommt infrage. Eigene
Liquidität, eine bestimmte Agenda an einem Ort und ein bestimmtes ICE
an einem Ort können getrennt antreten. Auch zwei Karten mit denselben
sichtbaren Werten können verschiedene Aufträge haben. Für die
Vorauswahl zählt diese Unterscheidung bereits vor der Freigabe zur
Bewertung. Die Prüfung von Prioritäten, Pflichten, laufenden
Aufträgen und sofortigen Wertungsfenstern bleibt bestehen.

Der Bewerter erhält die fachlichen Merkmale. Die private Bindung enthält
bei einem finanzierten Objekt zusätzlich die Kartenkopie und, soweit in
HQ bekannt, ihren Titel. Für das aktuelle Ziel gilt `binding.site`.
Ein älterer Ortsbestandteil einer Bedarfs-ID ist kein Ortsnachweis.
Die [Vorschau](../../../packages/ai/src/plans/corp-position-search.ts)
teilt weiter 24 Suchschritte auf alle Wege auf. Ein anderes ICE darf
den vorgesehenen Einbau des Verteidigungsauftrags nicht ersetzen.
Ein gleicher Punktwert belegt keine Gleichwertigkeit späterer Züge.

Genau eine Planinstanz führt den Geldklick aus. Bei einem weiteren
Geldklick prüft die [Fortsetzung](../../../packages/ai/src/plans/corp-position-plan.ts)
den erneut angebotenen Bedarf. Ohne eindeutige Entsprechung greift
die Toleranz von drei Punkten nicht. `matched` bestätigt den physischen
Schritt und den Ressourcenstand. Auch bei `matched: true` kann
`not_offered` bedeuten, dass der frühere Empfänger fehlt. Die
[native Gegenprobe](../../../packages/ai/src/simulation/corp-strategy-choice-review.native.test.ts)
wählt bei demselben Geldklick gezielt zwischen zwei ICE für HQ
und prüft Planbindung, Kontostand und Replay.
