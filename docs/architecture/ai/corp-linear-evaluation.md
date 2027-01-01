# Corporation – welche Entscheidungen in den gemeinsamen Vergleich gehören

Architekturprüfung vom 19.12.2026 auf `ef0efb0f0b` mit der Spiellogik
von `e4d6f6243f`. Ab [Zielbild](#zielbild) folgen der Entwurf und die
Versuche bis zum 20.12.2026 im privaten Simulator. Den späteren Stand
der zehn Module und die aktuelle Planung beschreibt [Projekt Meister](projekt-meister.md).

## Wichtigste Befunde

1. **Hoch · Der gemeinsame Vergleich setzt zu spät ein.** Wertung, Fortaufbau, Verteidigung und Finanzierung haben bereits Standorte, Empfänger und Zahlungswege ausgewählt. [Die Fachplanung](../../../packages/ai/src/runtime/plan-first/corp.ts#L453) reicht Ergebnisse zwischen den Modulen weiter. Ein späterer Bewerter kann einen verworfenen Plan nicht zurückholen. Bei den [80 Geldzügen](corp-learning-plan.md#1-die-verlorenen-wahlmöglichkeiten-lokalisieren) gab es am ersten Klick jeweils nur ein Angebot.
2. **Hoch · Mehr Angebote können die Auswahl verschlechtern.** Bei einer einzigen offenen Vorschau enthält sich die [Stellungsbewertung](../../../packages/ai/src/plans/corp-strategy-evaluation.ts#L357) für den ganzen Vergleich. Im Fortwahl-Piloten hatten 151 solcher Aufrufe trotzdem mindestens zwei vollständige Wege. Eine zusätzliche Ziehaktion kann zum Beispiel die Wahl zwischen Geld und Entwicklung beeinflussen, ohne selbst gewählt zu werden.
3. **Hoch · Derselbe erste Befehl kann verschiedene Pläne beginnen.** Die [Portfolioauswahl](../../../packages/ai/src/plans/corp-strategy-choice.ts#L249) bündelt nach Aktion, bevor sie die Zugenden berechnet. Ein Credit für HQ und ein Credit für eine Agenda können dieselbe Aktion sein. Welches Vorhaben danach die Credits beansprucht, ist eine strategische Entscheidung.
4. **Mittel · Ein Gleichstand ist oft plausibel.** Bei 228 von 283 Gleichständen im Piloten waren alle erfassten Endmerkmale der Führenden gleich. Darunter waren 210 mit derselben Zusammensetzung der Aktionstypen in anderer Reihenfolge. Die Zusammenfassung kann trotzdem Unterschiede bei Karten, Forts und Reaktionen verdecken. Eine Bevorzugung des Modulnamens würde solche Unterschiede nicht klären.

**Empfehlung.** Zuerst die Konkurrenz um denselben Klick, dasselbe ICE, denselben Platz und dieselben Credits im bestehenden Corp-Zugplaner abbilden. Die Fachmodule liefern jeweils vollständige, ausführbare Vorschläge oder beschreiben einen konkreten Unterstützungsbedarf. Die gemeinsame Corp-Bewertung vergleicht die Folgen der freien Vorschläge. Der Planer bindet die gewählte Variante.

Die Zahlen stammen aus den 79 vollständigen B-Partien von DOT-001 auf `3c8970b2f5`. Der lokale Bericht `docs/Berichte/DOT-001/Planvergleich.md` und die gleichnamige CSV enthalten Rechenweg und Einzelentscheidungen. Die Codeprüfung bezieht sich auf den oben genannten neueren Stand. Die Häufigkeiten sind keine Hochrechnung für heutige Partien.

## Die zehn Module auf main

Die [Registrierung](../../../packages/ai/src/runtime/plan-first-live-runtime.ts#L867) verbindet [vier Kernmodule](../../../packages/ai/src/plans/corp-core-plan-modules.ts), [fünf taktische Module](../../../packages/ai/src/plans/corp-tactical-plan-modules.ts) und den Zugabschluss. Acht können ein strategisches Ziel liefern. Ziel und Ausführer sind getrennt. Das Wertungsfort kann zum Beispiel als Plan gewinnen, obwohl die Verteidigung den ersten Befehl ausführt.

### 1. Wertung · `corp.score_agenda`

**Heute.** Die [Zulassung](../../../packages/ai/src/corp/score/score-project-signals.ts#L842) verbindet zeitliche Machbarkeit, Finanzierung, verfügbare Entwicklungsklicks und eine Auswahl akzeptierter Schutz- und Risikofenster. Ein umkämpfter Ort kann zugelassen werden, wenn der belegte Vergleich mit dem Verbleib in HQ die Gefahr nicht erhöht. Fehlende Gewissheit kann den Weg bereits hier beenden. Die [Standortwahl](../../../packages/ai/src/corp/score/score-discovery.ts#L386) kann den Neubau gegenüber einem vorbereiteten Fort zurückstellen. Auch eine geringere Zugriffsexposition kann [P3 auslösen](../../../packages/ai/src/corp/score/corp-score-priority.ts#L23). Die [lokale Bewertung](../../../packages/ai/src/corp/score/score-plan-module.ts#L136) gewichtet zusätzlich Punkte, Frist, Aufwand und Kontinuität.

**Trennung.** Das Modul belegt je Agenda und Ort Kosten, erforderliche Entwicklungen, Frist, aktuelle Ausführbarkeit und mögliche Anschlusswege. Für Schutz und Zugriff verwendet es die fachlichen Verteidigungsdaten. Im freien Vergleich stehen das Vorlegen unterschiedlicher Agenden, Schutz vor dem Einbau, Warten und die Folgen eines nötigen Abwurfs nebeneinander. Ein belegter Abschluss bleibt geschützt. Ein riskanter Einbau muss als solcher erkennbar sein und darf keine sichere spätere Wertung beanspruchen.

### 2. Wertungsfort · `corp.establish_scoring_remote`

**Heute.** [Deckausrichtung, Eröffnung und Bedarf](../../../packages/ai/src/corp/scoring-remote/scoring-remote-signals.ts#L43) entscheiden über das Projekt. Je Kontext entsteht höchstens ein Aufbauziel. Bei mehreren geeigneten beanspruchten Orten kann die erste sortierte Server-ID entscheiden. Der [Simulator](../../../packages/ai/src/runtime/plan-first-live-runtime.ts#L385) kann freie, wiederverwendbare oder neue Standorte als weitere Kontexte prüfen. Die [Ortsprüfung](../../../packages/ai/src/corp/scoring-remote/scoring-remote-signals.ts#L111) schützt unter anderem bestehende Zuteilungen. Der [P6-Auftrag](../../../packages/ai/src/corp/scoring-remote/scoring-remote-plan-module.ts#L21) delegiert die Ausführung.

**Trennung.** Lokal bleiben belegte Plätze, laufende Zusagen, Aufbauzustand und verfügbares Aktionsbudget. Das Modul beschreibt je freiem Ort den nötigen Ausbau. In die gemeinsame Wahl gehören Weiternutzung, zweites Fort, Neubau und Freihalten für eine andere Aufgabe. Ein Ausbau braucht einen ausführbaren ersten Schritt eines zuständigen Moduls.

### 3. Verteidigung · `corp.defend_servers`

**Heute.** Die [Zentralenzuteilung](../../../packages/ai/src/corp/defense/corp-central-defense-allocation.ts#L444) priorisiert HQ oder F&E. Die [Schutzsuche](../../../packages/ai/src/corp/defense/defense-discovery.ts#L1329) kann mehrere ICE für ein Wertungsprojekt behalten, endet aber beim ersten passenden regulären Auftrag für Einbau, Vorbereitung oder Ziehen. Der [Schutzvergleich](../../../packages/ai/src/plans/corp-protection-allocation.ts#L106) und die [Verteidigung](../../../packages/ai/src/corp/defense/defense-plan-module.ts#L1428) legen den Auftrag fest. [Zusätzliche ICE-Angebote](corp-plan-contracts.md#vertrag-für-zusätzliche-planvarianten) im Simulator öffnen einen Teil dieser Auswahl.

**Trennung.** Allein die Verteidigung erzeugt und prüft konkrete ICE-Zuteilungen, Positionen, Rez-Kombinationen und ihre Wirkung auf sämtliche betroffenen Ziele. Sie kann mehrere in sich stimmige Zuteilungen anbieten. Der Corp-Zugplaner vergleicht deren Folgen für die Gesamtstellung. Ein günstiger Stopp mit finanzierter Wertung kann wertvoller sein als ein stärkerer Stopp ohne Wertungsmöglichkeit. Er darf kein ICE selbst umhängen oder eine weitere Rez-Zusage erfinden.

### 4. Wirtschaft · `corp.economy`

**Heute.** Die [Finanzierungssuche](../../../packages/ai/src/corp/economy/economy-routes.ts) kann für denselben Bedarf mehrere garantierte Einstiege mit gleichem Klickbedarf anbieten. Beim [gleichen Geldschritt](corp-plan-contracts.md#wahl-der-geldquelle-und-des-finanzierungszwecks) behält jeder Empfänger seine eigene Bindung und die Priorität seines Auftrags. Bei gleichem Wert und gleicher Priorität hat der fortgeführte Bedarf Vorrang. Den Vergleich einer konkreten Auszahlung mit dem Ziehen für den Schutz übernimmt weiterhin die [Ermittlung der Angebote](../../../packages/ai/src/corp/economy/economy-discovery.ts).

**Trennung.** Lokal bleiben Zahlung, Nettoertrag, Verwendungsbeschränkung, Zeitpunkt, Verbrauch der Quelle und verbleibende Lücke. Die freie Wahl vergleicht Grundgeld, Operation, Auszahlung und Aufbau einschließlich des danach erreichbaren Zwecks. Ein Geldschritt ohne belegten Empfänger bleibt als Liquidität sichtbar. Ein Teilbeitrag darf keine vollständige Finanzierung versprechen.

### 5. Virusdruck · `corp.respond_to_virus_pressure`

**Heute.** [Einzelentfernung und Bereinigung](../../../packages/ai/src/corp/virus-pressure/virus-pressure-signals.ts#L7) erhalten lokale Nutzenwerte. Bei der Bereinigung genügen drei aktive Zähler oder wiederkehrender Aktionsverlust bereits für die gleiche Dringlichkeitsklasse wie die Rettung vor dem Pflichtziehen. Das [Modul](../../../packages/ai/src/corp/virus-pressure/virus-pressure-plan-module.ts#L66) verlangt positiven Nutzen und aktive Zähler, dann P2 oder P5. Alle 13 im Piloten frei vorgelegten Virusantworten lagen außerhalb der Vorschau.

**Trennung.** Lokal die tatsächlich entfallenden Zähler, Klickverluste, Wirkungen auf ICE und zusätzliche Pflichtzüge belegen. Eine nachgewiesene Überlebenspflicht schützen. Bei freiwilligen Antworten berechnet der gemeinsame Vergleich, ob die vermiedenen Verluste die aufgegebene Wertung oder Verteidigung rechtfertigen. Eine Änderung der P2-Schwelle braucht eine eigene fachliche Prüfung.

### 6. Bestrafung planen · `corp.punish_campaign`

**Heute.** Die [Kampagnenauswahl](../../../packages/ai/src/corp/punish/punish-signals.ts#L310) sortiert die geprüften Routen einer Kampagne nach Bereitschaft, Zeithorizont und fachlichem Wert und behält die erste. Der [Hauptplan](../../../packages/ai/src/corp/punish/punish-campaign-plan-module.ts#L82) bindet das belegte Spielende oder fordert Finanzierung, Karte oder Durchführung an.

**Trennung.** Das Modul belegt mögliche Reaktionen, Schadensgrenzen, Wahrscheinlichkeit soweit bekannt, Kosten und Reihenfolge je Route. Vor der Bindung konkurrieren teure sofortige Wirkung, günstigere Vorbereitung, verbleibende Verteidigung und Wertung. Eine bedingte Schadensfolge erhält keinen sicheren Siegwert.

### 7. Bestrafung ausführen · `corp.execute_punish_sequence`

**Heute und künftig.** Der [Ausführungsplan](../../../packages/ai/src/corp/punish/punish-sequence-plan-module.ts#L14) verlangt eine vollständige, jetzt ausführbare Route mit aktuellem Einstieg und gebundenem Auftrag aus Modul 6. Hier bleibt die Prüfung auf Route, Ziel, Zahlung und Aktion. Fällt eine Voraussetzung weg, muss der Planer die Bindung neu prüfen. Eine zweite strategische Abstimmung während der Auflösung würde den Auftrag entwerten.

### 8. Fallen und Bluff · `corp.ambush_and_bluff`

**Heute.** [Die strategische Ausrichtung](../../../packages/ai/src/corp/ambush/corp-ambush-plan-signals.ts#L83) begrenzt neue Fallen. Bei Täuschungen werden Folgeagenda und Route vorgewählt. Für eine Handkarte erhält der [erste sortierte Ort](../../../packages/ai/src/corp/ambush/corp-ambush-plan-signals.ts#L601) nach Ortswert, Kontinuität und Preis den Zuschlag. [Zugriff und Aufbau](../../../packages/ai/src/corp/ambush/ambush-plan-module.ts#L255) besitzen unterschiedliche Dringlichkeit.

**Trennung.** Die Fachplanung prüft, wie die Falle ausgelöst wird, welche Kosten entstehen und was der Runner bereits wissen kann. Die freie Wahl vergleicht die Folgen verschiedener Orte mit einem echten Agendaweg oder dem Freihalten. Ein möglicher Bluff erzeugt erst bei belegbaren Auswirkungen einen Vorteil. Laufende Zugriffe bleiben gebunden.

### 9. Hand und Agenden · `corp.hand_and_agenda_management`

**Heute.** Die [Agendasuche](../../../packages/ai/src/corp/hand-management/agenda-search.ts#L52) setzt unter anderem Restklicks, Handgröße und passende Verwendung voraus. Die [Entlastung von HQ](../../../packages/ai/src/corp/hand-management/hand-overflow.ts#L147) ordnet Verwendungen und begrenzt deren Anzahl. Die [Prüfung vor dem Ziehen](../../../packages/ai/src/corp/hand-management/hand-draw-arbitration.ts#L187) kann auch Ziehaufträge der Verteidigung entfernen.

**Trennung.** Das Modul ermittelt Handgrenze, Pflichtziehen, konkrete Verwendungen und zulässige Abwürfe. Im Vergleich zählt, welche Agenda oder welches Werkzeug wo gefährdet ist, welche Folge die frei werdende Kapazität ermöglicht und was ein weiterer Zug aus F&E kostet. Eine spätere Abwurfwahl bleibt an ihr echtes Fenster gebunden. Der Inhalt einer unbekannten Ziehkarte bleibt offen.

### 10. Zugabschluss · `corp.complete_turn`

**Heute und künftig.** Der [Abschluss](../../../packages/ai/src/plans/turn-completion-plan-module.ts#L78) verlangt null Klicks, eine aktuelle Ende-Aktion und geklärte freiwillige Aktionen. Der Zugplaner bestätigt die Ausführung im tatsächlich erreichten Zustand. Ein freier Kreditklick ist ein wirtschaftliches Angebot. Ein freiwilliges frühzeitiges Zugende ist hier keine Alternative.

## Wie die heutige Entscheidung zustande kommt

| Stufe | Tatsächliche Auswahl |
| --- | --- |
| Reguläres Spiel | Die [Vorbereitung](../../../packages/ai/src/plans/corp-turn-planner-shadow.ts#L381) bündelt Aufträge und bestimmt pro Aktion ein ausführendes Modul. Die [Restzugsuche](../../../packages/ai/src/plans/turn-remainder-search.ts#L1373) vergleicht verletzte und erfüllte Pflichten, Prioritätsklasse und bei gleichem Hauptauftrag dessen Präferenz. Erst dann summiert sie die vorbewerteten Beiträge mit ihrer jeweiligen Richtung. Die [Bindungsprüfung](../../../packages/ai/src/plans/corp-turn-planner-cutover.ts#L89) kann einen weiterhin passenden Schritt erhalten. |
| Versuchsreferenz B | Ein [zusätzlicher Vergleich vor der Bindung](../../../packages/ai/src/plans/corp-turn-planner-shadow.ts#L945) erhält die reguläre Präferenz, weitere Suchlinien, aufbewahrte Einstiege und zugelassene Zusatzvarianten. Im [Portfolio](../../../packages/ai/src/plans/corp-strategy-choice.ts#L201) dürfen freie Angebote aus P4 bis P6 über diese Klassen hinweg konkurrieren. Pflichten und erlaubte Aufschübe müssen übereinstimmen. P1 bis P3, geschützte Wertungsbudgets, laufende Bindungen und Auflösungen bleiben außerhalb. |
| Vorschau in B | Die [Zugsuche](../../../packages/ai/src/plans/corp-position-search.ts#L280) ordnet Fortsetzungen nach Aktionstyp und behält gewöhnlich höchstens drei Zweige, zunächst einen je Rang. Höchstens vier Schritte je Weg und 24 Übergänge insgesamt. Ein vollständiges Zugende hat Vorrang. Pro Einstieg bleibt ein Weg nach `positionDelta`. Ein wegen des Budgets unbesuchter Zweig hat keine Qualitätsaussage erhalten. |
| Endauswahl in B | [Mit Vorschau](../../../packages/ai/src/plans/corp-strategy-evaluation.ts#L357) gilt die Stellungsdifferenz zuzüglich eines gerundeten Drittels des Fähigkeitswerts. Der ältere Pfad `assess` ohne Vorschau ist eine getrennte Berechnung. Die Referenz bleibt bei Gleichstand zunächst vorn. [Zugende und Schutz](../../../packages/ai/src/plans/corp-position-tie.ts#L28) können entscheiden. Ein erneut zulässiger [Folgeauftrag](../../../packages/ai/src/plans/corp-position-plan.ts#L95) kann bei bis zu drei Punkten Rückstand bestehen bleiben. |
| Lernversuch C | Der [lineare G2-Zusatz](../../../scripts/corp-g2-fit.mts#L556) verändert je Angebot den B-Wert um höchstens 4, 8 oder 12 Punkte. Er erhält nur die bereits ausgewählte Vorschau. Fehlt bei einem Angebot das messbare Ende, setzt der Zusatz für alle aus. Im Fortwahl-Piloten spielten B und gezielte Gegenwege. Kein C-Modell wurde daraus trainiert. |

Die [Konfiguration von B](../../../scripts/corp-paired-native.mts#L20) gilt im [G2-Lauf mit zusätzlichen ICE-Varianten](../../../scripts/corp-g2-native.mts#L30). Der Begriff „linear“ bezeichnet hier zwei verschiedene Dinge. B ist eine von Hand geschriebene Summe mit Schwellen, Begrenzungen, Rundung und Sonderregeln. G2 lernt per Ridge-Regression aus den Differenzen von [33 Merkmalen](../../../scripts/corp-paired-model.mts#L24) oder [38 einschließlich Wechselwirkungen](../../../scripts/corp-g2-fit.mts#L17) und den Sieg-Unterschieden der gespielten Paare. Weder der reguläre Planer noch B übergibt die gesamte Entscheidung an G2.

### Was B heute belohnt

Die [Stellungsfunktion](../../../packages/ai/src/plans/corp-position-value.ts#L248) berechnet die Beiträge vor und nach der Folge unter demselben Ausgangskontext. Ausgewählte Größen auf der heutigen Skala sind

| Größe | Beitrag vor Bildung der Differenz |
| --- | --- |
| Bereits gewertete Punkte | +100 pro Corp-Punkt, −110 pro Runner-Punkt, zusätzlich ±10.000 beim Erreichen der Sieggrenze |
| Entwicklung | +5 je installierter Agenda und je Marke bis insgesamt sechs Marken, dazu +1 oder +3 je Einheit aus Deck und Werkzeugen |
| Reguläres Wertungsfenster | +14 oder +30 nahe dem eigenen Sieg, für den übernächsten Zug 40 % davon, gerundet. Die erreichbare Punktzahl zählt hier nur indirekt über die gesonderte Schlusswertung. |
| Verteidigung | +3 pro ICE und weitere +3 pro aktivem ICE. −3 oder −6 je Agenda in HQ. Zusätze für Deck und frühe Zentralsicherung. |
| Zugriff | −13 oder −22 je Einheit bedingter Punktexposition, zusätzlich gewichteter Zieldruck. Ein möglicher Siegzugriff kostet 90 und bei aktiver [Zeitbewertung](../../../packages/ai/src/plans/corp-position-value.ts#L303) im laufenden Spiel weitere 148. |
| Zeitdruck | Eine erreichbare Schlusswertung im nächsten oder übernächsten Zug zählt 52 oder 24, bei knapper Restzeit 94 oder 48. Bei möglichem gegnerischem Siegzugriff bleibt ein Viertel. |
| Ressourcen | +3 je freiem Klick, −5 je Karte über dem Limit. Gemeinsamen Rez-Bedarf einmal abziehen. Bei `purposeCredits` zählt ohne ausdrückliche Reserve der allgemeine Puffer nur bis zwei Credits. Eine [belegte spätere Zahlung](../../../packages/ai/src/plans/corp-position-value.ts#L150) kann einmal +3 bringen. |

Die Beiträge wirken zusammen. Ein zusätzlicher ICE kann über Bestand, Deck und gesunkene Gefahr punkten. Eine spätere Wertung kann über Entwicklung, Zeitfenster und Schlusswertung eingehen. Bei der Kalibrierung muss sichtbar sein, welchen zusätzlichen Nutzen jeder Beitrag abbildet. Insbesondere fehlen im G2-Vektor direkte Merkmale für die **gesamte** Exposition und den möglichen Siegzugriff nach dem Zug. Die Zugriffsquote einer einzelnen Schutzmaßnahme beschreibt etwas anderes.

## Zielbild

### Wann darf ein Weg entfallen?

| Grund | Behandlung im vorgeschlagenen Versuch |
| --- | --- |
| Aktion oder Bindung ungültig, zwingende Kosten ungedeckt, echte Pflicht verletzt, exklusives Mittel doppelt verplant | Kein ausführbarer Weg. Mit Grund beim zuständigen Modul ausweisen. Ein legitimer Finanzierungsschritt kann ein eigenständiges Angebot sein. |
| Erster Schritt belegbar, spätere Wirkung bedingt | Den Einstieg mit Bedingungen und Wissensgrenze erhalten. Er darf die ungesicherte Wirkung nicht als Erfolg buchen. |
| Freie Präferenz für ein Ziel, einen Standort, mehr Schutz oder eine Geldquelle | Die Alternativen vor der Festlegung des Empfängers durch den Corp-Zugplaner vergleichen. Eine weiche Präferenz darf nur einmal in die Entscheidung eingehen. |
| Gleicher erster Klick | Gemeinsame Berechnung des Anfangs ist möglich. Unterschiedliche Zwecke, Empfänger, Zahlungsfolgen und Reserven bleiben eigenständig bis zur Wahl des Wegs. Für einen Spielversuch mit verändertem Erstbefehl getrennt zählen. |
| Nachweislich gleiche oder dominierte Wege | Nur bei gleicher Pflichtlage, Wirkung, Information und Fortsetzbarkeit zusammenfassen. Für Dominanz muss ein Weg in jeder relevanten Hinsicht mindestens so gut sein und in einer besser. Bei unbekannter Wirkung ist dieser Nachweis offen. |
| Suchbudget erschöpft | Sichtbar als ungeprüft melden. Zuerst unterschiedliche Ziele, Begünstigte und Risikolagen berücksichtigen, dann weitere Varianten. Kosten für die Suche und verdrängte Angebote je Aufgabe erfassen. |

Das ist eine Erweiterung von [Fachangebot und interner Bindung](corp-plan-contracts.md#vertrag-für-zusätzliche-planvarianten). Die gemeinsame Infrastruktur bleibt [fachneutral](planning-architecture.md#41-gemeinsamer-plan-kernel). Pro Vorschlag stehen Hauptziel, ausführendes Modul, Begünstigter, Ort, Kostenfolge, Frist, betroffene Reserven, belegte Wirkung und offene Bedingungen fest. Der Bewerter erhält ausschließlich unveränderliche, aus Corp-Sicht erlaubte Merkmale. Die [Ausführungsbindung](../../../packages/ai/src/plans/corp-strategic-offers.ts#L89) mit Instanz, Bedarf, Schritt, Route, Aktion und Version bleibt im Planer. Die Engine prüft jede reale Aktion neu.

**Wichtige Grenze.** P1 bis P3 bleiben im ersten Versuch geschützt. Getrennt untersuchen, wann ein Fachmodul eine freiwillige Vorliebe bereits in eine Dringlichkeitsklasse übersetzt, etwa bei der Verbesserung einer Zugriffslage oder drei Virusmarken. Eine bloße Aufhebung der Klassen würde echte Fristen und laufende Aufträge gefährden.

### Wie offene Folgen vergleichbar werden

Für den ersten Versuch die vollständige Stellung und den kürzeren Vergleich getrennt ausweisen. Vergleichbar sind nur Wege mit derselben Pflichtlage und einer gemeinsamen fachlichen Grenze.

1. **Vollständige Wege.** Alle überprüften Zugenden derselben Entscheidung mit derselben Funktion bewerten. Die Rangfolge der bekannt vollständigen Wege auch dann zur Diagnose berechnen, wenn ein weiterer Weg offen ist.
2. **Gemischtes Fenster.** Für alle Einstiege die belegten unmittelbaren Veränderungen auf derselben Grundlage ermitteln, etwa gezahlte Klicks und Credits, bekannte Brettwirkung und verbleibende Zeit. Bei einer Ziehaktion bleiben Kartenidentität und Nutzung offen. Ist für alle ein gemeinsamer kürzerer Vergleich belegt, dessen Werte als eigenen Versuch ausweisen. Keine kurzen Teilwerte direkt gegen volle Zugendwerte stellen.
3. **Prüfen, ob die Unsicherheit entscheidend ist.** Gibt es belegbare Unter- und Obergrenzen auf derselben Skala, kann ein Weg sicher führen, wenn seine Untergrenze alle anderen Obergrenzen übertrifft. Sonst bleibt der Richtungsentscheid offen. Ohne tragfähige gemeinsame Grundlage enthält sich der Versuch ausdrücklich. Die bisherige Planerentscheidung und der Grund bleiben sichtbar. Fehlende Pflichtdaten sind ein Fehler am Erzeuger.

Die zusätzliche offene Option darf den dokumentierten Vergleich der bekannten Wege nicht löschen. Ebenso darf der beste vollständige Weg die offene Option nicht automatisch schlagen. Ein echtes Ziehen, ein Würfelwurf oder eine gegnerische Reaktion löst eine neue Prüfung mit dem dann bekannten Zustand aus.

Bei den 151 gemischten Archiventscheidungen mit mindestens zwei
messbaren Wegen erreicht die Suche 20-mal ihre Grenze. Weitere 39-mal
liegt mindestens eine der messbaren Aufgaben außerhalb des Entwurfs.
Die [lineare Teilrechnung](corp-decision-diagnostics.md#bekannte-kosten-und-offene-karten)
ist 92-mal möglich. 56-mal ist auch die bisherige Wahl berechenbar.
In vier davon steht sie außerhalb der Spitze. Die offene Alternative
bleibt in jedem Fall unbewertet. Das sind gezielte Prüffälle für die
Entscheidungsgrenze. Sie begründen keinen allgemeinen Nachrang von Ziehen.

### Einen Credit gegen eine unbekannte Karte abwägen

Die vollständige Rechnung endet an einer Informationsgrenze. In den
historischen B-Partien bleiben nach Ausschluss von sechs fehlerhaften
Archivzuordnungen 682 offene Aufrufe. Bei 307 ist kein Zugende messbar,
bei 224 eines und bei den oben untersuchten 151 mindestens zwei. In allen
682 bleibt B bei der Vorauswahl. Ein Nulleintrag bedeutet hier Enthaltung.

Die [Schutzsuche](corp-decision-diagnostics.md#schutzsuche-vor-dem-kartenziehen)
liefert einen gemeinsamen Kürzestvergleich. In zehn gezielt untersuchten
aktuellen Abschnitten gibt es 53 Suchaufträge, davon 44 im endgültigen
Angebot der Verteidigung, 39 mit eigenem Zweck im Vergleich und 32
gewählt. Sechsmal blieb der Ziehbefehl nach Wegfall eines solchen Auftrags
für einen anderen Zweck erhalten. Die Bindung gehört zum Nachweis.

In 23 freien Paaren kostet jede Alternative genau einen Klick. Gemessen
an der Wertungsreserve bringt der eine Credit 16-mal null, dreimal einen
und viermal sechs Punkte. Die getrennte Rechnung mit dem gemeinsamen
Rez-Preis beim Warten ergibt 15-mal null und fünfmal einen Punkt.
Dreimal ist dieser Preis offen. Die Differenz ist für die Gewichtung
wichtiger als der Kontostand allein. Bei 5/212 decken 15 Credits die
Wertungsreserve von vier mit reichlich Spielraum, die Verteidigung
beim Warten kostet aber 14.

Der [bedingte Ziehvergleich](corp-decision-diagnostics.md#bezahlbaren-schutz-vor-dem-ziehen-schätzen)
prüft den direkten Einbau einer gezogenen ICE-Kopie. Für einen
allgemeinen Kartenwert bleiben drei Fragen zu unterscheiden.

1. Bleibt nach dem Ziehen und nach allen Pflichtklicks noch Zeit für
   eine legale Verwendung? Ohne Restklick kann ein erst einzubauendes
   ICE vor dem nächsten Runner-Zug keinen solchen Schutz liefern.
2. Welche noch im eigenen Deck möglichen Kopien erfüllen den Bedarf
   unter der Annahme der Aktivierung? Welche Kosten und Wirkungen sind
   **vor** der Ziehung belegt? Ein niedrigerer bedingter Zugriff allein
   belegt weder Bezahlbarkeit noch ein gehaltenes Fort.
3. Welcher andere Nutzen ist am selben Horizont belegt, etwa sofortiges
   Einkommen? Erst nach einer echten Ziehung sind Karte und Verwendung
   prüfbar. Die beobachteten Folgen zum Prüfen der Schätzung aufheben.
   Sie dürfen nicht in die Eingabe vor dem Ziehen gelangen.

Bei 13 auf gleichem Spielanfang nachstellbaren Wechseln von geplantem
Grundgeld zu Schutzsuche blieben zehn Sieger gleich. Ein Wechsel sprach
für Ziehen, zwei für Geld. Die letzten beiden stammen aus demselben
Start. Nur zweimal wurde noch in diesem Zug ICE am gesuchten Ort eingebaut.
Das ist ein Gegenbeleg zu einer automatischen Wahl des Geldklicks oder
der Schutzsuche. Für einen allgemeinen Kartenpreis reichen diese Fälle
nicht aus. Lokaler Bericht unter `docs/Berichte/DOT-001/Ziehen/Bericht.md`.

## Entwurf der linearen Bewertung

**Bewertungseinheit ist ein ausführbarer Weg mit seinem Zweck und den Folgen bis zur vereinbarten Grenze.** Dieselbe Funktion bewertet die Fortsetzungen je Einstieg und dann die besten vergleichbaren Wege der verschiedenen Einstiege. Dadurch kann eine andere Gewichtung auch die bevorzugte Fortsetzung verändern. Über die Wahl, erneute Prüfung und Ausführung entscheidet weiterhin der bestehende Planer.

```text
Wert(Weg) = Summe über alle Merkmale i von Gewicht[i] × Veränderung[i]
Veränderung[i] = Merkmal(i, Folgestellung) − Merkmal(i, Ausgangsstellung)
Vorsprung(A, B) = Summe über i von Gewicht[i] × (VeränderungA[i] − VeränderungB[i])
```

Wegabhängige Kosten oder Wirkungen, die in keiner Stellung enthalten sind, werden einmal als eigener Beitrag verbucht. Zum Beispiel kann eine notwendige Zwischenzahlung eine andere Reihenfolge erzwingen. Sind Kosten bereits vom Endguthaben abgezogen, fällt dafür kein zweiter Preis an. Für konstante Ausgangsfakten wie die Runner-Credits ist die Differenz null. Nützlich sind ihre Auswirkungen auf die erreichbaren Ziele oder den Finanzbedarf eines konkreten Wegs.

### Erster Zahlenvorschlag

Zuerst die heutigen Beiträge von B unverändert ausgeben und ihre Summe bis zur tatsächlichen Auswahl nachrechnen. Danach folgenden **eigenständigen Vergleich für Wertung, Warten, Fortschutz und Finanzierung** auf vollständigen, laufenden Stellungen erproben. Die Zahlen sind Startannahmen auf der heutigen Skala. Sie sind weder gelernt noch ein Nachweis besserer Spielstärke. Die Beiträge ersetzen für diesen Vergleich die entsprechenden bisherigen Terme. Ein sicher feststehendes Spielende und zwingende Aufträge werden vor dem freien Vergleich behandelt.

| Merkmal in der jeweiligen Stellung | Anfangsgewicht | Was damit geprüft wird |
| --- | ---: | --- |
| Gewertete Corp- und Runner-Punkte | +100 / −110 je Punkt | Ergebnis bereits erzielt |
| Erreichbare reguläre Wertung | +14 im nächsten, sonst +6 im übernächsten eigenen Zug | Frühestes finanziertes Fenster mit ausreichend Klicks und verbleibenden Pflichtzügen. Nur ein gemeinsam finanzierbares Projekt ansetzen. |
| Mögliche Punkte dieses Projekts | +3 pro Punkt im nächsten, sonst +1 pro Punkt im übernächsten Zug | Wert der Agenda bis zur eigenen Siegdifferenz. Eine bedingte Chance bleibt deutlich unter tatsächlich erzielten Punkten. |
| Eigener Sieg in Reichweite | +52 / +24, bei höchstens zwei verbleibenden Karten +94 / +48 | Statt der beiden vorigen Fensterbeiträge für dasselbe Projekt. Bei möglichem sofortigen Runner-Sieg nur ein Viertel wie in B. |
| Bedingte Punktexposition | −13 je Einheit, zusätzlich −9 bei höchstens zwei fehlenden Runner-Punkten | Gesamte Lage nach der Linie mit gemeinsamem Runner-Budget. Die Gefahr in HQ und F&E gehört auch zum Warten. |
| Möglicher gegnerischer Siegzugriff | −238 einmal | Gemeinsamer Ausgangswert der beiden heutigen Abschläge. Separat auf Übergewicht prüfen. Ein möglicher Sieg ist kein feststehender Sieg. |
| Freie Mittel nach Rez und konkret begründeter zusätzlicher Reserve | −6 je fehlendem Credit, +1 je Credit Puffer bis zwei, danach 0 | Ein Credit kann eine Lücke schließen. Überschuss ohne Verwendung sammelt keine weiteren Punkte. Nur unabhängige Reserven zusätzlich abziehen. |
| Noch nutzbare Klicks und unvermeidbarer Überhang | +3 je Klick, −5 je überschüssiger Karte | Nur am gleichen Zeitpunkt vergleichen. Nach einer konkreten Ablage zählen deren Folgen anstelle des abgearbeiteten Überhangs. |

Die Merkmale dürfen Schwellen enthalten. Linear bleibt die Summe für feststehende Merkmale. Für die Schlusswertung und den Zeithorizont getrennte, sich ausschließende Merkmale verwenden. Für die Liquidität mit Restbetrag `f` lautet der Beitrag `−6 × max(0, −f) + min(2, max(0, f))`. Eine Aufstockung von −1 auf 0 zählt sechs Punkte, von 0 auf 1 einen Punkt und von 93 auf 94 keinen. Ein gesicherter Zahlungsweg, der durch den Credit erst möglich wird, verändert zusätzlich das erreichbare Ergebnis.

**Bewusst begrenzter erster Vergleich.** Kein pauschaler Bonus für den Modulnamen, den alten Sieger oder die bloße Zahl der ICE. Die Verringerung des Zugriffs und die nachweislich ermöglichten Wertungen zählen direkt. Damit kann der Entwurf längerfristigen Ausbau unterschätzen. Dafür gesondert untersuchen, wann ein wiederverwendbares Fort, eine verfügbare Einkommensquelle oder ein früher Entwicklungsschritt ein späteres Fenster eröffnet. Abwehr von Virusfolgen, Schaden, Bluff und Kartenverlust brauchen die in den Modulabschnitten beschriebenen eigenen Folgen. Fehlen diese Merkmale, bleibt der Vergleich für die betreffende Aufgabe offen. Der Entwurf ist kein Ersatz für die gesamte laufende KI.

### Lokaler Gewichtungsversuch mit Maestro

Die [TRQ-Prüfung mit vier Varianten](projekt-meister.md#vier-varianten-für-das-nächste-testspiel)
betrifft Maestro auf Schwer im freien Vergleich unabhängiger Aktionen.
A ist die Voreinstellung. Der lokale Server wählt die Variante beim Start.
Planmodule, Pflichtverteidigung, HQ-Transfer, der gesonderte Vergleich
für F&E und bereits feststehende Spielausgänge behalten ihre Regeln.
Der Vergleich berücksichtigt die Änderungen für jedes bewertbare
Zugende vor der Auswahl der besten Fortsetzung eines Einstiegs.

- **B und D** reduzieren den einmaligen Abzug von 238 auf 50, wenn das
  modellierte Maximum zum Runner-Sieg reicht, die erwartete Punkteabgabe
  aber unter den fehlenden Punkten liegt. Dann bleiben drei Viertel des
  eigenen möglichen Siegzeitwerts erhalten, etwa 39 von 52 statt 13.
  An der Schwelle und darüber bleiben Abzug und Viertelung erhalten.
  Der Erwartungswert unterscheidet diese Fälle näherungsweise. Er liefert
  keine Wahrscheinlichkeit dafür, dass der Runner den Angriff wählt.
- **C und D** geben einmal 24 für einen durch ICE neu geschützten freien
  Platz. Das entspricht dem regulären Zeitwert eines möglichen eigenen
  Siegs im übernächsten Zug. Die Corp muss eine bekannte Agenda oder
  Node in HQ behalten, für die ein passender Einbau angeboten wurde.
  Der projizierte Zustand muss einen freien Platz, einen späteren Klick
  und finanzierbaren gemeinsamen Schutz einschließlich der Einbaukosten
  zeigen. Ein schon geschützter freier Platz, ein bereits bezahlter
  Fortnutzen oder ein angerechnetes Projekt schließen den Zuschlag aus.
  ICE-Knappheit bleibt ein eigener Abzug. Der Beleg `readiness` nennt
  Fort, Kartenart, Rez-Reserve, Einbaukosten und Zuschlag. Er belegt
  weder den tatsächlichen späteren Einbau noch einen Ertrag oder eine
  rechtzeitige Wertung.

### Wie sich die Gewichte prüfen lassen

**Zuerst an festen Angeboten nachrechnen.** Bei B/74, Index 203, erhalten drei Wege je 29 Punkte. Die Vorschau zeigt drei, drei und vier mögliche Punkte im nächsten eigenen Zug. Allein der versuchsweise Zusatz von drei je möglichem Punkt ergibt 38, 38 und 41. Die bisherige Wahl traf bereits den dritten Weg. Bei B/1, Index 68, bringen die beiden Reihenfolgen von Geld und Entwicklung dieselben Aussichten. Dort soll dieses Merkmal den Gleichstand erhalten.

Über alle 501 vollständigen Aufrufe veränderte ein isolierter Zuschlag von drei je möglichem Punkt im nächsten Zug die Spitzengruppe sechsmal. In allen sechs blieb die B-Auswahl unter den Führenden. Ein pauschaler Zuschlag von drei für die Rolle Wertung änderte 98 Spitzengruppen. In 60 dieser Fälle zeigten alle Angebote dieselbe zusammengefasste Endstellung. Das ist eine Nachrechnung einzelner Terme auf gespeicherten B-Werten.

**Erster vollständiger Entwurf auf festen Wegen.** Die
[Nachrechnung](../../../packages/ai/src/simulation/corp-linear-comparison.ts)
`corp-linear-endings-v1` verwendet die Tabelle oben für Wertung, Wirtschaft,
Fort und Verteidigung. Sie ersetzt die Beiträge von B für diesen Vergleich
vollständig. Die gewählte Fortsetzung jedes Einstiegs bleibt zunächst fest.
Das früheste mögliche Siegfenster hat Vorrang, sonst zählt das früheste
gewöhnliche Fenster mit dem höchsten dort erreichbaren Punktwert. Ein
möglicher Siegzugriff kostet einmal 238 und viertelt den Bonus für einen
eigenen möglichen Sieg. Die Exposition bleibt ungerundet.

Von 479 vollständigen Aufrufen ohne offene Suchschlange liegen 404 im
betrachteten Aufgabenumfang. Eine fehlerhafte frühere Archivprojektion
entfällt. Bei 403 Aufrufen aus 72 Starts verbleiben 1.080 Wege. In 282
Aufrufen ist auch der Ausgangswert messbar. 121 erlauben nur die
Gegenüberstellung der Endwerte. Ohne zusätzliches Sparziel steht die
bisher ausgeführte Wahl 16-mal außerhalb der Spitzengruppe. Bei 15 davon
hatte sie in B zur Spitze gehört. Nur 16/235 und 78/65 liegen bei **jedem**
gemeinsamen ganzzahligen Sparziel außerhalb der Spitze. Die Zahl
eindeutiger Spitzen fällt ohne zusätzliches Sparziel von 188 auf 88.
In 105 Vergleichen entsteht aus einer eindeutigen Spitze ein Gleichstand.
Fünf wechseln umgekehrt zur eindeutigen Spitze. In allen 105 Fällen
sind die Teilwerte der neuen Spitzengruppe identisch. 94-mal unterscheiden
sich ihre freien Mittel oberhalb oder an der Sättigungsgrenze von zwei.
Vor einem Zuschlag für Geld ist zu prüfen, welcher konkret bezahlbare
Zweck dadurch erstmals erreichbar wird.

**Ausführung und innere Suche getrennt prüfen.** Bei acht gezielten
[Einzeleingriffen](corp-decision-diagnostics.md#genau-eine-zentrale-wertung-ersetzen)
änderte sich der tatsächliche Befehl fünfmal. Bei 16/23 genügte dafür
ein neuer Gleichstand. Die vier bis zum Ende gespielten Paare behielten
jeweils denselben Sieger. Diese Auswahl belegt keine höhere Spielstärke.
Bei 16/235 führte nach der Neubewertung allein des zentralen Angebots
der Geldklick. Der Einbau ins erste Fort kann aber ebenfalls mit zwei
Geldklicks enden. Diese besuchte Folge war vor dem Vergleich ausgeschieden.
Ihr linearer Wert liegt genau auf Höhe des Geldklicks mit anschließendem
Einbau und einem weiteren Geldklick. Daher für jeden Einstieg die
[besuchten Folgen](corp-decision-diagnostics.md#welche-fortsetzung-vor-dem-vergleich-verloren-geht)
und die tatsächliche Wahl getrennt ausweisen.

Die [Ausführungsprobe mit beiden Stufen](corp-decision-diagnostics.md#eine-entscheidung-mit-allen-besuchten-messbaren-fortsetzungen)
bestätigt bei 16/235 den Gleichstand. Die Vorwahl Einbau bleibt erhalten.
Der neue Auftrag plant zwei Geldklicks. Bei 236 erscheint zusätzlich
das Ziehen einer unbekannten Karte. Dadurch verlieren alle drei Angebote
ihren gemeinsamen Preis. Die Corp entwickelt und nimmt dann Geld.
Der geplante Weg ändert sich, alle 248 Befehle des Abschnitts bleiben
gegenüber B identisch. Für eine Bewertung der Zugfolge deshalb bis zur
nächsten Neuentscheidung und zum Vollzug messen.

**Dann die Ursache jedes strittigen Vergleichs bestimmen.**

| Beobachtung | Nächster Eingriff |
| --- | --- |
| Fachlich möglicher Weg erscheint nie | Vor der ersten Verwerfung bei Bedarf, Ort, Route oder Priorität ansetzen. |
| Weg ist vorhanden, aber die Folge fehlt oder die Suche endet vorzeitig | Projektion, Informationsgrenze und Suchbudget getrennt untersuchen. |
| Spielerisch verschiedene Wege haben dieselben Merkmale | Den fehlenden Unterschied belegen, etwa welche Agenda nach einem Diebstahl noch wertbar ist. Keine Gewichtung und kein Netz kann identische Eingaben auseinanderhalten. |
| Merkmale unterscheiden sich, die Rangfolge ist fachlich fragwürdig | Beitrag jedes Merkmals zur Differenz auflisten. Bei einem Vorsprung von 6 und einem Merkmalsnachteil von 2 Einheiten entsteht Gleichstand nach einer Gewichtserhöhung um 3. Gegenfälle mit umgekehrter Wahl im selben Durchlauf prüfen. |
| Bester Weg und ausgeführter Befehl weichen ab | Gleichstandsregel, Folgetoleranz, neue Information, Empfänger und Bindung bis zum Vollzug verfolgen. |
| Beide Wege sind fachlich plausibel | Gezielt ab derselben Stellung spielen. Einzelergebnisse liefern keine allgemeine Regel. Erst unabhängige freie Vergleiche messen Spielstärke. |

### Strategische Reserve und Rez-Kosten

Bei B steht `free` für die freien Mittel nach Berücksichtigung der
gemeinsamen Rez-Kosten des Runner-Fensters. Der
[Strategiekontext](../../../packages/ai/src/runtime/strategic-runtime-context.ts)
setzt darüber hinaus je nach aktiver Strategie ein Ziel. Dafür zählen
der Mindestbestand der Strategiefamilie und gegebenenfalls der Preis
einer passenden Aktion. Die [aktive Strategie](../../../packages/ai/src/strategic-intent-state.ts)
übernimmt die Reserve des konkreten Portfolios, wenn sie vorliegt.
Das Ziel ist keine zusätzliche Zahlung an die Engine.

Im [Positionswert](../../../packages/ai/src/plans/corp-position-value.ts)
mit zweckbezogener Einnahmenbewertung gilt für den Liquiditätsanteil

```text
Lücke = max(0, Ziel − frei)
Liquiditätsanteil = 3 × min(frei, Ziel) − 3 × Lücke
                  = 3 × Ziel − 6 × Lücke
```

Unter dem Ziel ist ein zusätzlicher Credit in diesem Term sechs Punkte
wert. Der Deckbeitrag und ein nachgewiesener Zahlungsschritt können
weitere Beiträge liefern. Ein hoher Grenzwert allein belegt keine
doppelte Zahlung. Ob das Strategieziel und die konkrete Rez-Quote
denselben Bedarf beschreiben, erfordert eine gemeinsame Bindung an
Zweck, Empfänger und Fälligkeit.

Bei [festen Wegen](corp-decision-diagnostics.md#wie-stark-die-strategie-das-ansparen-gewichtet)
lässt sich gezielt nur der Lückenabzug variieren. Im Fall B/33 bei
Aktion 97 liegen Grundgeld und die beiden Einbauten bei 3, −5 und 2.
Wird nur der Abzug von drei auf zwei gesenkt, ergeben sich 2, 0 und 7.
Die Strategie hält sechs Credits als Ziel. Beide Einbauten lassen nach
der gemeinsamen Rez-Quote von fünf keinen freien Credit. Beim Warten
mit Geldklick sind es sechs. Der zweite Einbau reduziert die bedingte
Punktexposition von vier auf zwei. Das zeigt, warum sich die Wahl
ändert. Es belegt keine allgemeine Verbesserung. Vor einer Änderung
an der Auswahl auch den Wert einer Reserve mit unmittelbar fälligem
Gegenzweck und die tatsächliche Wirkung der eingeplanten Rez-Kosten prüfen.

### Dasselbe Gewicht kann an zwei Stellen entscheiden

Der Positionswert wählt zunächst innerhalb eines Angebots eine Folge aus.
Der zentrale Bewerter vergleicht dann die vorgelegten Wege und bezieht
zusätzlich Fähigkeiten ein. Für einen Versuch mit anderen Gewichten sind
vier Rechnungen auf derselben Ausgangsstellung nötig. Die unveränderte
Referenz, eine Änderung nur in der Suche, eine Änderung nur im zentralen
Vergleich und eine gemeinsame Änderung haben unterschiedliche Aussagekraft.
Die [Diagnose der Folgen](corp-decision-diagnostics.md#welche-folge-schon-in-der-suche-ausscheidet)
rechnet den ersten und den zweiten Schritt getrennt auf den ursprünglich
vorhandenen Alternativen nach. Die gemeinsame Änderung muss die Auswahl
der Folge und deren erneute Vorlage tatsächlich durchlaufen.

Ein konkreter Fall entsteht beim erneuten Start von B/47 bei Index 110.
Hinter dem Geldklick liegen zwei Folgen mit einem Einbau und eine mit
drei Geldklicks. Die Suche sieht 8, 8 und 9. Der zentrale Vergleich
sieht für Geld und zwei sofortige Einbauten 9, 8 und 8. Bei einem Punkt
Abzug je fehlendem Credit nur im zentralen Vergleich gewinnt ein
sofortiger Einbau mit 4 gegen 3. Mit demselben Abzug auch in der Suche
vertritt die Folge Geld, Einbau, Geld das erste Angebot. Es entsteht
ein Gleichstand von 4, 4 und 4. Die erste Aktion bleibt Geld. Beim
nächsten Klick lässt ein offener Vergleich diese Folge wieder fallen.
Die Corp zieht eine Karte. Diese Stellung stammt aus dem neuen Verlauf,
der ab Index 10 vom Archiv abweicht.

Deshalb sind pro Variante die tatsächlich vorgelegte Folge, die
Spitzengruppe, der gewählte erste Befehl und die spätere Ausführung
getrennt zu protokollieren. Das gilt auch für ein späteres lernendes
Verfahren. Eine vorab entfernte Folge kann es bei der Auswahl der
verbleibenden Angebote nicht mehr bevorzugen.

### Was zusätzliche Folgen wirklich ändern

Für die erneute Berechnung der 79 B-Starts gilt jeweils das frühere
Aktionslimit. In 18.665 geprüften Schritten kommen 1.116 Aufrufe zustande.
410 davon lassen sich mit der linearen Formel vollständig vergleichen.
Die 1.105 Einstiege haben 1.633 schon besuchte, messbare Enden. Von den
528 zusätzlich vorgelegten Wegen sind acht strikt besser als die
bisherige Folge. Sie verbessern sechs Einstiege. Bei fünf Entscheidungen
ändert sich die Spitzengruppe. Drei dieser Entscheidungen liegen im
identischen Anfang der alten und der neuen Partie. Die
historische Nachrechnung mit 403 Aufrufen hat eine andere Grundlage.

Der Fall 70/69 trennt Befehlsfolge und Standort. Der lineare Vergleich
wählt Wall of Static am HQ. B nimmt zweimal Geld und gewinnt 8 zu 3.
Der HQ-Einbau verliert hier 4 zu 7, auch mit einem anschließenden
Geldklick. Bei vertauschter Reihenfolge von Geld und HQ-Einbau sind die
Zustände nach dem zweiten Klick gleich. Geld und Einbau derselben Kopie
vor Fort 1 kosten in Summe einen Credit mehr, führen aber zum Sieg mit
8 zu 3. Teile der Gegenprobe sind vorgegebene Befehle. Der Runner reagiert
frei. Ein reiner Zuschlag für ungenutzte Credits oder für das Vorhandensein
eines ICE trennt diese Wirkungen nicht zuverlässig.

Ein anderer Verlust tritt schon **vor** der Auswahl eines Zugendes auf.
Bei zehn gezielt geprüften Entscheidungen erhielt der Einbau der
[Agenda hinter dem eigenen ICE](corp-decision-diagnostics.md#agenda-nach-dem-eigenen-ice)
13-mal keinen Rang. Eine frische Prüfung lehnt vier Folgen fachlich ab.
Fünf der neun zulässigen Einbauten erreichen das Budgetlimit. Die vier
besuchten verbessern die jeweilige Vorschau und verändern drei zentrale
Werte. Alle ausgeführten Befehle bleiben in den geprüften Abschnitten
gleich. Daraus folgen drei getrennte Messgrößen.

- **Angebot.** Welche bisher fehlende Folge ist jetzt vom zuständigen
  Modul für die richtige Karte und den richtigen Ort bestätigt?
- **Abdeckung.** Welcher Einstieg erreicht ein messbares Ende und welche
  bereits erreichten Wege fallen unter demselben Budget weg?
- **Entscheidung.** Ändern sich die Spitzengruppe, der erste Befehl und
  der tatsächlich ausgeführte Folgeauftrag nach der Neuprüfung?

Eine andere Verteilung der 24 Übergänge zunächst nur im Simulator
vergleichen. Die Einstiege und ihre Nummern bei der Bewertung beibehalten.
Nur die Besuchsreihenfolge verändern. Die Entscheidung nach demselben
Zuganfang erneut spielen. Unterschiede nach einem Zustandswechsel sind
Folgen des ersten Eingriffs. Sie bilden kein weiteres unabhängiges Paar.

### Was ein lernender Bewerter unterscheiden kann

Für jeden weiteren Weg desselben Einstiegs ersetzt der
[gemeinsame Aufruf](../../../packages/ai/src/plans/corp-strategy-choice.ts)
nur die Vorschau. Die übrigen Angebotsdaten bleiben gleich. Von den
[38 G2-Merkmalen](../../../scripts/corp-g2-fit.mts) können dann nur die
in diesem Zug erzielten Punkte, die Aussicht im nächsten und übernächsten
Zug, die freien Mittel und ein von den erzielten Punkten abhängiger
Klickterm abweichen. Die [Merkmalsfunktion](../../../scripts/corp-paired-model.mts)
verwendet die Schutzquote am Einstieg. Ihr fehlt die bedingte
Punktexposition der gesamten Endstellung.

| Je weitere Folge gegen den bisherigen Weg des Einstiegs | Gleicher linearer Wert | Anderer linearer Wert |
| --- | ---: | ---: |
| Gleiche G2-Merkmale | 152 | 4 |
| Andere G2-Merkmale | 256 | 116 |

Alle vier Fälle mit gleichen Eingaben und unterschiedlichen linearen
Werten betreffen die Exposition. In 33/215 ändert sich die Gefährdung
bei gleicher Liquidität, in 77/142 sind die freien Mittel auf beiden Wegen
oberhalb der G2-Grenze von 18. Umgekehrt unterscheidet bei allen 256
Fällen mit gleichem Preis allein die Höhe der freien Mittel die Vektoren.
Beide Wege haben bereits mindestens zwei Credits Puffer. In sieben
ausgewählten nativen Vergleichen sind alle vier Unterschiede und alle
acht Verbesserungen mit vollständigen G2-Vektoren nachgeprüft.

Ein gelernter Zuschlag kann bei gleicher Eingabe einen vorhandenen
Unterschied in B erhalten, ihn aber nicht korrigieren. Ein allein
entscheidendes Netz mit derselben Eingabe müsste Gleichstand liefern.
Deshalb zuerst die vorhergesagte Exposition am Ende als gesondertes
Merkmal ohne Spieleingriff prüfen. Die beobachteten Diebstähle bleiben
der späteren Kontrolle vorbehalten. Für Credits den jeweils erreichbaren
Verwendungszweck prüfen. Suchzähler und Angebotsnummern bleiben Diagnose.

Bei festem Angebot verändert ein bloßer Wechsel der Suchzähler weder
die individuellen B-Werte noch die G2-Vektoren. Ein offener Weg liefert
keinen Vektor. Der G2-Zuschlag entfällt dann für den gesamten Aufruf.
Eine noch nicht geleerte Warteschlange allein verhindert diesen Zuschlag
bei vollständigen Enden nicht. Der hier untersuchte lineare Entwurf
schließt begrenzte Vergleiche zusätzlich aus. Die lokale Rechnung steht
in `docs/Berichte/DOT-001/BeideStufen/Merkmale.md`.

### Offene Verteidigungsrechnung und Vorrang auseinanderhalten

Bei B/39, Aktion 258, hängt sowohl das Warten als auch der Einbau an
der offenen Verteidigungsrechnung für F&E. Eine Diagnose muss
[beide Seiten](corp-decision-diagnostics.md#bei-einer-agenda-beide-schutzprüfungen-lesen)
zeigen. In isolierten Gegenproben lässt sich die Hürde lokalisieren.
Nur im Vergleich des Wertungsmoduls wurde je eine mögliche Folge des
sichtbaren Zufallseffekts angenommen. Die echte Engine-Ausführung
blieb unangetastet. Wird nur eine Seite geklärt, fehlt weiterhin die
Agenda. Mit beiden Seiten ist r2 unter allen sechs festen Annahmen
zulässig. Diese Kontrollrechnung ist keine gültige gemeinsame
Zufallsprognose für mehrere Angriffe.

Die [Vorrangregel](../../../packages/ai/src/corp/score/corp-score-priority.ts)
gibt einer Verbesserung der Zugriffslage bereits P3. Damit kann eine
Verbesserung des maximal erreichbaren Punktwerts den Vergleich mit
Geld ausschließen, selbst wenn der Runner in beiden Lagen noch gewinnen
könnte. Bei bloßer Vergleichbarkeit bleibt im Beispiel P4. Auch dann
bleibt die zentrale Bewertung ohne Präferenz, solange ihre eigene
Vorschau offen ist. Erst bei übereinstimmender Annahme auch in der
Vorschau erzielen die zugelassenen Einbauten 24 und der Geldweg −9.
Für die drei Fälle mit P3 liegt kein zentraler Messwert vor.

Vor einem Versuch mit geänderter Zulassung sind eine belegte Abwehr
des Spielendes, ein fälliger Schritt und eine Verbesserung des Risikos
getrennt zu protokollieren. Für die spätere Auswahl ist außerdem
entscheidend, ob die relevanten Angriffskosten über mehrere Runs
tragfähig sind. Ein fester Würfelwert darf die fehlende Quote im
Spielbetrieb nicht ersetzen.

### Eine bekannte Zugriffslage hat Voraussetzungen

Bei [einmaliger Teilwahl](corp-decision-diagnostics.md#einmalige-teilwahl-im-simulator)
kann ein messbarer Weg eine messbare Vorauswahl ablösen, obwohl ein dritter
Weg offen bleibt. Das belegt den Einfluss der Enthaltung auf den Befehl.
Die Qualität des offenen Wegs bleibt unbekannt.

Bei 51/36 liegt Corporate Downsizing in r1 zwölf Punkte vor Vapor Ops in
einem neuen Fort. Ein Wertungsfenster im nächsten Zug bringt 14 Punkte.
Die [Zugriffsrechnung](../../../packages/ai/src/corp/defense/corp-agenda-window-risk.ts)
sieht bei gemeinsam finanzierbarem Schutz keine erreichbaren Punkte.
Anschließend spielt der Runner Inside Job gegen die einzelne ICE.
Die Corp verzichtet auf das Rezzen. Der Runner stiehlt die Agenda.
Bei 10/20 wird der erste Run gestoppt. Erst nach
Ziehen und der Installation von Krash erreicht ein zweiter Run die Agenda.
Beide Verläufe überschreiten den vorausgesetzten sichtbaren Angriff.
Die Karten aus Hand oder künftigem Ziehen gehören niemals in das
Merkmalsangebot der früheren Wahl.

Deshalb beim Auswerten drei Fragen trennen. Wurden die vorhergesagten
Klicks und die Geldlage tatsächlich erreicht? Welche Zugriffe waren
unter den damals sichtbaren Voraussetzungen möglich? Was änderte sich
öffentlich bis zum Zugriff? Ein Wert von null bei `attack.maximum`
begründet keine garantierte Wertung im nächsten Zug. Auch die Zahl
erreichbarer Punkte ist keine Prognose der tatsächlich gestohlenen Punkte.
Für die Empfindlichkeit des Vergleichs nur zum Auswahlzeitpunkt verfügbare
Merkmale verwenden und dieselbe Zusatzannahme für alle Wege prüfen.

### Welche Entwicklung bis zum nächsten Zugriff zählt

Bei 2/208 und 43/98 zeigt der [Vergleich nach jedem Schritt](corp-decision-diagnostics.md#entwicklung-vor-dem-nächsten-runner-zug)
zwei getrennte Hürden. Unmittelbar nach dem Einbau fehlen vier
Entwicklungen bei drei garantierten Klicks. Eine Entwicklung heute
öffnet das Zeitfenster und verlangt drei Credits zu Beginn des nächsten
eigenen Zugs. Nach zwei Entwicklungen sinkt dieses Minimum auf einen
Credit. In beiden Stellungen übersteigt die gemeinsame Auswahl der ICE
weiterhin das verfügbare Guthaben. Eine finanzierbare Teilmenge kann
andere Forts preisgeben. Ihre Kosten und Zugriffsfolgen gehören zusammen.

In 57/72 ist die Lage anders. Ein liegendes Projekt wird trotz möglicher
Entwicklung zurückgehalten. Bei 12 und bei 13 Credits am Zugende greift
der Runner nach dem ersten Marker das Fort an. Ohne Marker nimmt er bei
gleichem Guthaben zunächst Geld. In beiden Konstellationen sieht die
Abwehr höchstens vier erreichbare Punkte. Die tatsächliche Reihenfolge
und Zahl der vorbereitenden Klicks unterscheiden sich. Das ist eine
Gegenprobe zum Einfluss des Guthabens und kein isolierter Nachweis für
den Marker allein. Ein allgemeiner Fortschrittsbonus benötigt mindestens
die Trennung von sofort erzielten Punkten, zeitlich möglicher Wertung
und einem öffentlich erkennbaren, noch angreifbaren Projekt.

### Was das sichtbare Rig schon vor dem Angriff ändern kann

Die aktuelle Klasse eines installierten Icebreakers kann veränderlich
sein. Bei der Nachrechnung von 77 vollständig bestätigten B-Verläufen
zeigten 94 einzeln belegte, verdeckte und direkt angreifbare Agenda-Forts
zunächst keinen Zugriff. In sechs Fällen öffnet ein sofort bezahlbarer
Typwechsel einen Weg in der erneuten Abwehrrechnung. Viermal gewann der
Runner dort Punkte, zweimal griff er gar nicht an. Geprüft wurde die
erste Hauptentscheidung des Runners ohne zusätzliche Wertungsreserve.

Bei 42/239 genügt diese Gegenrechnung vor dem ersten Angriff noch nicht.
Die Corp wählt für Credit Blocks zunächst einen Typ, gegen den das
aktuelle Morphing Tool nicht hilft. Erst nach diesem gestoppten Angriff
stellt der Runner sein Programm um. Im zweiten Angriff bleibt die Klasse
des aktivierten ICE gebunden. Die gesamte Folge kostet drei Klicks
und drei Runner-Credits. Alle neun Kombinationen aus anfänglichem Typ
und Aktivierungsentscheidung einschließlich Verzicht sind nativ geprüft.

Für weitere Versuche die Kosten je Vorbereitung, den verbleibenden
Angriff und die tatsächlich noch offenen ICE-Varianten belegen.
Einen erst später installierten Breaker aus der Hand oder ein gezogenes
Ereignis darf der Bewerter vorher nicht kennen. Die lokale Auswertung
liegt unter `docs/Berichte/DOT-001/Fortzugriff/Bericht.md`.

## Aussagegrenzen der damaligen Versuche

Die [Diagnose im Simulator](corp-decision-diagnostics.md) bestätigt für
B/22 bei Index 80 einen beibehaltenen Geldschritt mit drei Punkten
Rückstand. B/64 bei Index 206 ist nur historisch verwendbar. Die
Neuauflage weicht ab Aktion 7 ab. Für einen direkten Vergleich müssen
die Spielzüge mit und ohne Erfassung auf demselben Stand übereinstimmen.

Die [Leitfälle 39/258 und 58/382](corp-learning-plan.md#1-die-verlorenen-wahlmöglichkeiten-lokalisieren)
dienen als Kontrollen für Standort, Zeit und Agendawert. Geänderte
Bewertungen, andere Erstbefehle und tatsächlich ausgeführte Folgen
getrennt zählen. Spätere Sieger bleiben aus den Merkmalen ausgeschlossen.
