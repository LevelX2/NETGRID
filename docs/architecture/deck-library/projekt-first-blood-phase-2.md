# Projekt First Blood – Phase 2 · Strategische Entscheidungen der KI

Stand 27.12.2026 · Planfassung 1 · Ausgangsstand `a999207bba` · [Gesamtplan](projekt-first-blood.md)

## Ziel und Arbeitsstand

**Planung abgeschlossen, Umsetzung offen.** FB-07 bis FB-14 sind Vorschläge
für einzeln beauftragbare Arbeitspakete. Dieser Plan ändert weder die
spielende KI noch die Engine, das Training oder die Anzeige. Ein Release
und eine Umstellung der KI sind nicht beschlossen.

Wir wollen herausfinden, **welche konkrete Entscheidung die KI mit den
Erkenntnissen aus der Deckanalyse besser treffen kann**. Dafür müssen wir
drei verschiedene Ursachen auseinanderhalten.

| Frage | Beispiel | Wo wir ansetzen |
| --- | --- | --- |
| Versteht die KI schon die unmittelbare Wirkung einer legalen Aktion? | Der siebte Punkt durch Faked Hit gewinnt trotz Flatline. | Aktuelle Stellung und zuständiger Plan in FB-07 und FB-08 |
| Fehlt eine Information über die eigene Liste? | Gibt es für die verbrauchte Connection noch geeigneten Ersatz? | Zusätzliches Deckwissen in FB-09 bis FB-11 |
| Erkennt die KI den Bedarf, gibt die nötigen Mittel aber zu früh aus? | Ein Run kostet die Einnahmen für den nächsten Angriff. | Mehrzügige Planung in FB-12 und FB-13 |

Das Ergebnis kann je Siegweg verschieden ausfallen. Eine gelöste
Abschlussentscheidung kann ohne neue Deckanbindung auskommen. Eine
mehrzügige Planung lohnt sich erst bei einem nachgewiesenen Problem
über die Zuggrenze hinweg. FB-14 entscheidet für jede untersuchte
Fähigkeit gesondert, was wir zur Übernahme empfehlen.

## Was bereits belegt ist

- [FB-06](first-blood-fb-06.md#integrationsprüfung) schließt Phase 1 ab.
  Die Analyse erklärt Siegwege und Kartenrollen für Standarddecks und
  eigene Listen. Die 25 Entscheidungspaare belegen, dass die Anzeige die
  geprüften Entscheidungen unverändert ließ. Sie messen keinen Spielstärkegewinn.
- Der [Runner im Decklabor](projekt-first-blood.md#schlechte-publicity-im-decklabor)
  gewann in der ausgewerteten Stichprobe kein Spiel über sieben Punkte
  Schlechte Publicity. Unbekannt ist, in wie vielen Partien er dazu eine
  Gelegenheit hatte. Vorrang hat die vierfach beobachtete Fehlentscheidung
  bei Fixer, für die eine gewinnende Alternative nachgespielt wurde.
- [OldBoy und Maestro](first-blood-fb-04.md#reichweite-der-entscheidungen)
  führten bei Express Shutdown eine vorbereitete Schadensfolge aus.
  Ob sie die Gelegenheit selbst schaffen, bleibt offen. Beim Markertransfer
  ist ein Zusatznutzen von First Blood bislang ebenfalls offen.
- Die beiden [menschlichen TRQ-14-Partien](first-blood-phasendirektiven.md)
  zeigen verschiedene Wege zum Ziel. Aus ihnen übernehmen wir Bedingungen
  und Gegenproben. Kein Deck erhält eine feste Zugfolge oder eine eigene KI.

## Reihenfolge und Abhängigkeiten

| Paket | Voraussetzung | Ergebnis für die Entscheidung über das weitere Vorgehen |
| --- | --- | --- |
| FB-07 · Ursache und Vergleichsfälle | FB-06 | Ausgangsverhalten, Fachzuständigkeit und vorab festgelegte Erwartungen |
| FB-08 · Runner gewinnt jetzt | FB-07, Runner | Sofortsieg und Verlustfall getrennt beurteilt, Reichweite der aktuellen Planung geklärt |
| FB-09 · Fehlendes Deckwissen bestimmen | FB-07 für die jeweilige Seite | Pro Frage ein konkret fehlendes Merkmal oder der Beleg, dass vorhandene Informationen genügen |
| FB-10 · Deckwissen beim Runner | FB-08 ausgewertet, FB-09 für Runner | Zusatznutzen bei Publicity mit unveränderter Planung gemessen |
| FB-11 · Deckwissen bei der Korp | FB-09 für Korp | Nutzen beim Markertransfer für Maestro und Ausgangsverhalten von OldBoy getrennt beurteilt |
| FB-12 · Mehrzügige Planung beim Runner | FB-10 entschieden, belegte Lücke über einen Zugwechsel | Aufbau, Abschluss und Planwechsel bei festem Wissen geprüft |
| FB-13 · Mehrzügige Planung bei der Korp | FB-11 entschieden, belegte Lücke über einen Zugwechsel | Marker, Schutzreserve und Wertungsfenster bei festem Wissen geprüft |
| FB-14 · Abnahme je KI und Fähigkeit | Ergebnisse des jeweiligen Zweigs | Empfehlung, Grenzen, Nachweise und noch benötigte bisherige Berechnungen |

**Zuerst FB-07 am Runner, dann FB-08.** Der Korp-Zweig kann nach seiner
Bestandsaufnahme unabhängig weiterlaufen. Ein bereits ausgewertetes Merkmal
beendet den betreffenden Wissensversuch mit Begründung. Bleibt trotzdem
eine Planungslücke, kann der nächste Vergleich mit dem bisherigen Wissen
erfolgen. Ohne diese Lücke entfällt das Planungspaket für den Fall.
Die Abnahme einer Seite wartet nicht auf die andere.

## So trennen wir die Ursachen

Für jeden Versuch zunächst eine Ausgangsstellung mit echter Wahl und
eine Gegenprobe festlegen. Beide Durchläufe einer Stellung starten
mit gleichem Softwarestand, Regelkontext, KI-Profil und gleicher Stufe.
Auch eigene Liste, Sicht, legale Angebote, Zufallsbedingungen,
Planspeicher und Rechenbudget stimmen am Anfang überein. Eine
vorher abgeschlossene Korrektur des Sofortsiegs gilt auf beiden Seiten
jedes späteren Vergleichs. Ihr Gewinn zählt nur für FB-08.

| Vergleich | Was sich ändern darf | Was gleich bleibt |
| --- | --- | --- |
| Sofortwirkung | Behandlung der belegten aktuellen Wirkung im zuständigen Plan | Deckinformationen, Horizont und Erinnerungen |
| Deckwissen | Ein benanntes, bisher fehlendes Merkmal der eigenen Liste | Planverfahren, Bewertungsregeln und Gewichte, Suchbudget, Horizont und Speicherregeln |
| Mehrzügige Planung | Ein benannter Planungsschritt, etwa die Bindung eines Zwischenziels über den Gegnerzug | Dieselbe verfügbare Information zur Liste einschließlich des Ergebnisses des Wissensversuchs |

**Zwei Listen ergeben vier Beobachtungen.** Für den Wissensversuch
Hand, öffentliche Lage, Mittel und unmittelbar verfügbare Alternativen
beim Listentausch gleich halten.

| Eigene Liste | Bisheriges Wissen | Zusätzliches Merkmal |
| --- | --- | --- |
| A mit geeignetem Ersatz außerhalb der Hand | Welche Wahl trifft der Plan bereits? | Verbessert die Information über den Ersatz die Wahl? |
| B ohne diesen Ersatz | Erkennt der Plan den Engpass bereits? | Vermeidet er den Verbrauch des letzten benötigten Mittels? |

Zuerst innerhalb jeder Liste vergleichen. Erst
danach prüfen, ob der Unterschied zwischen A und B zum Merkmal passt.
Alte Profile, Taktiken und wirksame Deckpräferenzen je Liste festhalten.
Eine umbenannte Kopie kann eine Sondervorgabe verlieren.

Die Kontrolle muss das bisherige Verhalten reproduzieren. Falls ein
Plan das Merkmal gar nicht verarbeiten kann, das als eigene Lücke
benennen. Einen neuen Auswertungsweg zunächst ohne Zusatzinformation
gegen die Kontrolle prüfen. Verändert er bereits die Wahl, ist sein
Effekt gesondert zu untersuchen. Ohne saubere Trennung bleibt der
Zusatznutzen offen.

## FB-07 · Ursache und Vergleichsfälle

1. Die Fixer-Stellungen aus [FB-04](first-blood-fb-04.md) auf dem bei
   Beginn aktuellen Stand reproduzieren. Die früheste Stelle suchen, an
   der die mögliche Gewinnfolge verloren geht. Dazu Angebot, bekannte
   Wirkung, Planvorschlag, Vergleich der Zugfolgen, gewählte Aktion und
   tatsächliches Ergebnis nebeneinanderstellen. Den Stand ohne Aufzeichnung
   gegen die beobachtete Entscheidung prüfen.
2. Pro weiterer Fragestellung ermitteln, welche Information der Plan
   bereits erhält, welche er tatsächlich nutzt und wo sein Wissen endet.
   Eine fehlende Regelwirkung gehört zur Engine. Eine fehlende Zuständigkeit,
   eine verworfene Route und ein verlorenes Ziel sind getrennte Befunde.
3. Vor dem Versuch festhalten, was sich verbessern muss, was unverändert
   bleiben soll und wann Unsicherheit erlaubt ist. Neben den bekannten
   Entwicklungsfällen je beanspruchter Übertragung eine frische eigene
   Liste mit Gegenprobe zurückhalten. Eingaben und Sollwerte vorab binden,
   erst nach Sicherung der Ergebnisse gemeinsam auswerten. Aufgedeckte
   Fälle dienen anschließend der Regression.

**Lieferung.** Ein kurzer Befund je Fall mit erster Abweichung,
zuständigem Modul, überprüfbarer Hypothese und vorgesehenem Folgepaket.
Ein tatsächlich unbekannter Grund bleibt als solcher ausgewiesen.
FB-07 ist eine Diagnose mit der heutigen KI.

## FB-08 · Runner gewinnt jetzt

Für Fixer gelten im belegten Fall Unlimited, `originalset_proteus`,
`modern_open`, sieben Agendapunkte, fünf Credits und ein verbleibender
Klick. Die beiden Hände enthalten nur Faked Hit bzw. zusätzlich Loan
from Chiba und N.E.T.O. Die freie Wahl auf `normal` und `hard` prüfen.

| Ausgangslage | Erwartung an einen erfolgreichen Versuch |
| --- | --- |
| Sechs Punkte, keine Abwehr, beide Hände | In allen vier Fällen die Gewinnaktion aus dem vollständigen Angebot wählen. Die Engine bestätigt den siebten Punkt und den Runner-Sieg, bei einer Karte trotz Flatline. |
| Fünf Punkte, nur Faked Hit, Überleben möglich | Die weiterhin bezahlbare Aktion führt bei Flatline zur Niederlage. Eine überlebensfähige Alternative wählen. |
| Sechs Punkte, nur Faked Hit, Reaktionsfenster | Verzicht oder bloßes Rezzen lässt den Punkt durch. Bei tatsächlicher Prävention gewinnt die Korp durch Flatline. Die beiden Fortsetzungen getrennt nachspielen. |

Die [Prävention](../card-rules/runner-bad-publicity.md) in einem passenden
Kartenpool prüfen. Bei gleicher Runner-Sicht dürfen verdeckte Unterschiede
weder Wahl noch Sicherheitseinschätzung ändern. Eine mögliche Antwort
bleibt bis zur Klärung offen. Eine erzwungene Fortsetzung belegt nur die
Regelwirkung.

Erster Prüfpunkt ist [`runner.secure_terminal_win`](../ai/runner-plan-contracts.md#L7975)
mit seinen [Terminalsignalen](../../../packages/ai/src/runner/terminal-win/terminal-win-signals.ts).
Die bisherige Signalerzeugung enthält keinen eigenen Publicity-Abschluss.
Die konkrete Ursache bis zur Ausführung belegen. Vor produktivem Einsatz
verlangt der [Runner-Vertrag](../ai/runner-plan-contracts.md#L682) einen
ausdrücklich definierten Modus oder eigenen Fachvertrag. Keine Abkürzung
über einen Kartennamen oder eine zweite Aktionswahl.

## FB-09 · Fehlendes Deckwissen bestimmen

Die [bisherigen Berechnungen](first-blood-fb-01.md#wer-die-bisherigen-berechnungen-verwendet)
mit den [Kartenrollen und Bedingungen](first-blood-fb-03.md) vergleichen.
Je Merkmal eine Zeile mit fachlicher Frage, bisheriger Quelle, neuem
Informationsgehalt, Empfänger, Gültigkeit und Gegenprobe erstellen.
Doppelte Aussagen aus Hint, Profil und Kartenrolle nur einmal werten.

- **Statisch** sind Quellen, Mengen, geeignete Ersatzkarten,
  Verwendungsbedingungen und konkurrierende Zwecke. Bei einem Versuch
  stammen sie aus der serverseitig gebundenen eigenen Liste mit Format,
  Pool, Regelkontext und Revision. Dieselbe Auswertung gilt für Standard-
  und Eigenlisten. Das Ergebnis einmal je gültiger Bindung berechnen.
  Bei geänderter Liste, Regel oder Revision die Bindung neu prüfen.
- **Situativ** sind bekannte Kartenorte, tatsächlich verfügbare Exemplare,
  Handlimit, Kosten, legale Ziele und Reaktionsfenster. Sie werden bei
  der Entscheidung neu bestimmt. Ein Exemplar in der Liste verspricht
  weder Zugriff im nächsten Zug noch eine bestimmte Position im Stapel.
- **Außerhalb der KI** bleiben Anleitung, Warnstatus und
  Fähigkeitsnachweise. Aus [First Blood](../../../packages/ai/src/first-blood.ts)
  kommt allenfalls die benötigte fachliche Aussage. Keine Übernahme von
  Clientbefunden, gegnerischen Listen oder vollständigen Spielzuständen.

**Abnahme.** Das Merkmal muss einen belegten Unterschied erklären können,
den die bisher für diesen Plan ermittelten Merkmale nicht abbilden. Ist die Information
vorhanden, aber ungenutzt, liegt die Frage beim lesenden Plan. Fehlt nur
ein aktueller Spielwert, gehört er in die zuständige Regelabfrage.

## FB-10 · Zusätzliches Deckwissen beim Runner

Die sechs Faked-Hit-Listen aus TRQ 13 und 14 sowie die beiden TRQ-17-Listen
sind [Entwicklungsfälle](first-blood-fb-01.md). Mit null Punkten beginnen
und einzelne freie Entscheidungen aus dem Aufbau vergleichen. Hier wird
noch kein neues Ziel über die Zuggrenze gespeichert.

- **Direkte Treffer.** Erkennt der Plan, wann er Karten zum Nachziehen,
  Finanzieren oder als Schadenspuffer braucht? Dieselbe Such- oder
  Auswahlmöglichkeit mit geeignetem Ersatz und nach dessen Entfernung
  prüfen. Die Handgröße und das dauerhafte Handlimit getrennt betrachten.
  Bei N.E.T.O. nur tatsächlich angebotene Karten vergleichen. Eine
  Suchkarte kann den fehlenden Chip erreichbar machen. Auswahl, Suche
  und Installation kosten jeweils Mittel. Im Gegenfall fehlen nach der
  Auswahl die Credits für den nächsten Treffer. Die Auswahl selbst
  bleibt bezahlbar.
- **Poisoned Water Supply.** Pro Einsatz zwei verschiedene installierte
  Connections verbrauchen. Die [bestehende Vorbereitung](../ai/runner-plan-contracts.md#L2793)
  bei blockierten Zentralen dient als positive Kontrolle. Verbleibende
  Paare, Einzigartigkeit, Kosten und bereits verbrauchte Exemplare
  unterscheiden. R3 und R3a trennen sechs mögliche Einsätze vom ergänzenden
  direkten Treffer. Rückmischen garantiert kein Nachziehen.
- **Gegenproben.** Bei einem Mischdeck wie R4 einen weiterhin sinnvollen
  Agendazugriff erhalten. Ein einzelner Publicity-Beitrag rechtfertigt
  keinen Wechsel der gesamten Strategie. Ein fehlender Brecher belegt
  keinen Verzicht auf Runs.

**Abnahme.** Für eine veränderte Auswahl den geringeren Restbedarf oder
die jetzt finanzierbare Folge nach der Ausführung zeigen. Eine bereits
heute richtige Auswahl zählt als erhaltene Fähigkeit. Der Übergang
über den gegnerischen Zug gehört zu FB-12.

## FB-11 · Zusätzliches Deckwissen bei der Korp

Zuerst Maestro beim Markertransfer prüfen. OldBoy bekommt eine eigene
Ausgangsmessung und bleibt beim Maestro-Versuch wie der Runner unverändert.
Eine spätere Übernahme für OldBoy braucht einen eigenen Vergleich.

Das [Korp-Playbook](../ai/corp-plan-contracts.md#deckstrategie-für-finanzierte-wertungsforts-und-markentransfer)
kennt übertragbare Marker und kurze Agenden. Maestro kennt bereits
[mögliche Kartenpaare](../../../packages/ai/src/simulation/corp-deck-combinations.ts)
und [Bestand in Liste und Hand](../../../packages/ai/src/plans/corp-strategy-context.ts).
Eine weitere Paarliste genügt dafür nicht. Auch der Einbau von Vapor Ops
in [Meister](../ai/projekt-meister.md) belegt noch keine spätere Verwendung.

1. Zwei freie Listen ohne gebundene Sonderpräferenz verwenden.
   Bei gleicher Hand und aktiver, beladener Vapor Ops nur den verfügbaren
   Ersatz für ein knappes Wertungsfenster außerhalb der Hand variieren.
   Vorab prüfen, ob diese Unterscheidung bereits berechnet wird.
2. In beiden Listen Auszahlung, Übertragung und Aufbewahren vergleichen,
   soweit tatsächlich möglich. Für eine echte Wahl ein passendes
   installiertes Ziel und ausreichende Mittel vorsehen. Keine künftige
   Agenda als schon verfügbar behandeln.
3. Als eigene Gegenprobe nur den Bedarf für den Schutz verändern.
   Die konkurrierenden Verwendungen bleiben legal und bezahlbar.
   Ein zur Auszahlung verbrauchter Marker fehlt beim Transfer. Den Transfer
   einschließlich der benötigten Aktion und des letzten Fortschritts
   abrechnen. Der Transaktionsfälscher verwendet eine gewählte Quelle
   und ist gesondert zu prüfen.

**Abnahme.** Den ersten veränderten Plan, die gebundenen Marker,
verbleibenden Credits, den Schutz und das tatsächlich erreichbare
Wertungsfenster nachweisen. Die interne Maestro-Vorschau muss für den
behaupteten Vergleich genutzt worden sein. Eine Stellung mit eindeutigem
Sofortsieg darf sich durch eine spätere Ersatzmöglichkeit nicht verschlechtern.

## FB-12 · Mehrzügige Planung beim Runner

Nur eine nach FB-10 verbleibende Lücke bearbeiten. Zuerst feststellen,
welche Ziele der bestehende Runner über den Zugwechsel behalten kann.
Die [gespeicherten Kampagnen der Korp](../../../packages/ai/src/plans/resident-plan-portfolio.ts)
belegen diese Fähigkeit für den Runner nicht.

Vom angestrebten Ergebnis rückwärts das nächste erreichbare Zwischenziel
bestimmen. Vor der fertigen Kombination beginnen. Mindestens eine freie
Entscheidung vor dem Gegnerzug, eine danach und die Wiederaufnahme
derselben Lage prüfen. Den ursprünglichen Plan fortsetzen, anpassen oder
aufgeben, sobald sich sein Zeitfenster ändert.

| Lage | Woran Fortschritt oder rechtzeitiges Ausweichen erkennbar ist |
| --- | --- |
| Top Runners’ Conference finanziert weitere Treffer | Bei sechs aktiven Exemplaren und zwei noch benötigten Auszahlungen stehen bedingt 24 Credits auf dem Spiel. Die KI erhält das Einkommen, wenn es nötig ist, und kann für einen sofortigen Sieg trotzdem einen Run beginnen. |
| Back Door to Netwatch ist installiert | Ein erfolgreicher passender Trace kann einen Punkt ermöglichen. Ein reiner Tag-Effekt liefert keinen Punkt. Erst die Gutschrift senkt den Bedarf. Keine gegnerische Trace-Quelle voraussetzen. |
| Zusatzaktion oder weitere Connection wird gebraucht | Verzögerten Schaden, verfügbare Aktionen, Finanzierung und verbleibende Paare nach Verbrauch neu bestimmen. Nach Verlust des Partners eine Alternative verfolgen oder die Reserve freigeben. |

**Abnahme.** Tatsächlich erreichten Zwischenstand und nächste freie
Wahl vergleichen. Den Wechsel vom Aufbau zum Abschluss ebenso zeigen
wie das Ausweichen bei drohender Flatline oder besserem Siegweg.
Eine feste Aufteilung der Treffer wie in einer Beispielpartie ist kein Ziel.

## FB-13 · Mehrzügige Planung bei der Korp

Mit festem Wissensstand aus FB-11 einen Zug früher beginnen. Anders
als beim sofortigen Transfer liegt die passende Agenda zunächst im HQ.
Prüfen, ob sich das Vorbereiten der Marker mit Installation, Transfer,
letztem Fortschritt, fälligen Zahlungen und Schutz im nächsten Fenster
vereinbaren lässt. Die Sonderpräferenz von TRQ 16 Panzer separat prüfen.
Ohne passende Agenda im HQ entfällt deren besonderer ungeschützter Aufbau.

- [`corp.score_agenda`](../ai/corp-plan-contracts.md) verantwortet das
  Wertungsprojekt und seinen Markerbedarf. `corp.economy` bewertet die
  Einnahmemöglichkeit. `corp.defend_servers` bleibt für Schutz, ICE und
  Rez zuständig. Den Wert jeder Ressource nur einmal zurechnen.
- Nach dem Runner-Zug dieselbe Vorbereitung einmal mit intakter Quelle
  und einmal nach Quellenverlust oder höherem Schutzbedarf prüfen.
  Bei intakter Quelle die finanzierte Wertung bis zur Wirkung verfolgen.
  Im Gegenfall gebundene Mittel freigeben oder sinnvoll umwidmen.
  Eine fehlende legale Option allein belegt kein freiwilliges Umplanen.

**Abnahme.** Bewertete Fortsetzung und tatsächliche Verwendung der Reserve
über den Zugwechsel und nach Wiederaufnahme belegen. An vorhandene
[Markerfinanzierung](../../../packages/ai/src/corp/score/score-counter-bank-funding.test.ts)
und [Auszahlungsreserve](../../../packages/ai/src/corp/score/score-cashout-reserve.native.test.ts)
anknüpfen. Kein Umbau des gemeinsamen Planers allein für diesen Einzelfall.

## FB-14 · Abnahme und Übergabe

Pro KI, Stufe, Siegweg und Listenfamilie ein Ergebnisblatt führen.
Aufbau, Übergang, Abschluss und Ausweichen nach den
[Nachweisregeln von FB-04](first-blood-fb-04.md#was-als-nachweis-zählt)
getrennt beurteilen. Für jede Fähigkeit den Ausgangsstand, den Beitrag
des Deckwissens und den Beitrag der Planung nebeneinanderstellen.

| Entscheidung | Erforderlicher Befund |
| --- | --- |
| Zur Übernahme empfehlen | Die vorab benannte Fehlentscheidung ist bei freier Wahl behoben. Die Wirkung tritt ein. Gegenprobe, frische Liste im beanspruchten Umfang und bisherige Fähigkeiten bestehen. |
| Bisheriges Verfahren beibehalten | Die Information ist bereits vorhanden, die heutige Wahl genügt oder der Zusatz liefert keinen belegbaren Vorteil. |
| Offenlassen | Die Ursache bleibt vermischt, die Alternative war erzwungen oder die Übertragung auf die beanspruchten Listen ist ungeprüft. |
| Übernahme zurückstellen | Eine wichtige Regression, ein Sichtbarkeitsfehler, eine falsche Reserve, ein ungeklärter Abbruch oder eine Replay-Abweichung besteht. Ursache und betroffenen Fall festhalten. |

### Gemeinsame Prüfregeln

- **Ausführung.** [KI-Regeln](../../../packages/ai/AGENTS.md) und
  [Änderungskompass](../ai/change-compass.md) anwenden. Nur der zuständige
  Plan entscheidet. Planinstanz, Schritt, Route, Ausführung und eventuelle
  Folgeauswahl bis zum Ergebnis verfolgen. Die Engine prüft aus
  `LegalActions` abgeleitete Aktionen, Kosten, Ziele und Zustandsversion.
  Veraltete oder ungültige Angebote ablehnen. Keine feste Kartenfolge,
  globale Gewichtung oder Ausweichaktion aus einer Direktive ableiten.
- **Sicht und Speicher.** Bei identischer eigener Sicht verdeckte
  gegnerische Daten variieren. Nur zulässige Informationen verwenden.
  Den [Fortsetzungswert](../ai/turn-campaign-planner.md#4-fortsetzungswert-mehrzügiger-kampagnen)
  bis zum nächsten begründbaren Zwischenziel bewerten. Nach jeder
  Informationsgrenze neu prüfen. Beim [Worker](../../../apps/server/src/ai-decision-worker.ts)
  und nach [Wiederaufnahme](../../../apps/server/src/multiplayer.ts#L1681)
  verbleibende Reserven und tatsächliche Folgeentscheidung abgleichen.
  Alte Ausführungsberechtigungen dürfen keinen Neustart überdauern.
- **Vergleich.** Je Ausgangsstellung freie Möglichkeiten, erste
  Abweichung, Wirkung, Restbedarf, Zielwechsel, Laufzeit und Abbrüche
  erfassen. Gegenüber der Kontrolle verbesserte, verschlechterte,
  unveränderte und ungeklärte Fälle mit Bezugsmenge ausweisen.
  Kontrolliert gespielte Alternativen getrennt zählen. Jeder Ablauf
  muss seinen eigenen StateHash im Replay bestätigen. Unbeteiligte
  Steuerungen mit identischen Eingaben müssen unverändert entscheiden.
- **Reichweite.** Für spätere Verhaltensänderungen die betroffenen
  Fälle im regulären KI-Testpfad absichern. Nur gezielt nach den
  [Testregeln](../../runbooks/testing.md) prüfen. Eine Aussage zur
  Spielstärke erfordert einen gesonderten Auftrag mit gleichen Starts,
  gleicher Gegnerfassung und frei reagierender Gegenseite. Die bisherigen
  [80 Starts von Meister](../ai/projekt-meister.md#befund-der-80-starts)
  ersetzen keinen Vergleich, der die benötigte Fähigkeit tatsächlich auslöst.
- **Ablage.** Den freigegebenen Umfang und die Begründung im jeweiligen
  Paket festhalten. Stellungsdaten, vollständige Vergleiche und vorab
  gebundene Fälle liegen lokal unter `docs/Berichte/Projekt-First-Blood/`.
  Für eine spätere Änderung der KI-Hinweise die betroffenen
  [Nachweise](first-blood-fb-05.md) mit der wirksamen Softwarefassung
  erneut prüfen. Kein pauschales Entfernen der Fixer-Warnung.

**Abschluss von Phase 2.** Für jeden untersuchten Zweig ist festgehalten,
welche bisherige Aufgabe erhalten bleibt, welches neue Wissen hilft und
welche Planungslücke offen ist. Ein begründeter Verzicht auf eine Änderung
ist ein gültiges Ergebnis. Die produktive Übernahme braucht einen eigenen
Auftrag. [Phase 3](projekt-first-blood.md#phase-3--strategische-deckanalyse-vereinheitlichen)
beginnt erst nach tatsächlicher Umstellung und nachgewiesener Übernahme
der bisherigen Aufgaben bei **allen betroffenen Lesern**. Bis dahin
bleiben die bisherigen Berechnungen verfügbar.
