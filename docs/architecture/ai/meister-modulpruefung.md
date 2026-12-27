# Projekt Meister · Prüfauftrag für ein Corp-Planmodul

**Auftrag für einen Durchgang.** Prüfe das angegebene Modul fachlich und
technisch so gründlich wie das Wirtschaftsmodul. Zeige an spielbaren Stellungen,
welche Möglichkeiten die Corporation hat, was beide Bots davon erfahren und
was sie tatsächlich tun. Liefere einen Prüfbericht und reproduzierbare
Gegenproben. Änderungen zur Fehlerbehebung sind ein eigener Auftrag.

## Starttext zum Kopieren

```text
Prüfe ausschließlich corp.score_agenda nach dem vollständigen Auftrag in
C:/Users/Lui/.codex/worktrees/meister-c3-prognose/NETGRID/docs/architecture/ai/meister-modulpruefung.md
auf Basis des aktuellen lokalen main in einem eigenen Prüf-Worktree.
Liefere den lokalen Bericht und die reproduzierbaren Gegenproben. Setze keine Korrekturen um.
```

Für den nächsten Durchgang die Modul-ID austauschen. Der Pfad im Starttext
bezeichnet die Vorlage. Der Code für die Prüfung kommt vom angegebenen
Git-Stand. Bei einem bereits zugewiesenen Prüf-Worktree diesen verwenden.

## Empfohlene Reihenfolge

| Nr. | Modul und Einstieg | Leitfrage |
| --- | --- | --- |
| 1 | [`corp.score_agenda`](../../../packages/ai/src/corp/score/score-plan-module.ts) | Wann fällt eine erreichbare Wertung aus dem Angebot? |
| 2 | [`corp.defend_servers`](../../../packages/ai/src/corp/defense/defense-plan-module.ts) | Welcher Einbau schützt welchen Ort rechtzeitig und was kostet er die Wertung? |
| 3 | [`corp.establish_scoring_remote`](../../../packages/ai/src/corp/scoring-remote/scoring-remote-plan-module.ts) | Bleibt das richtige Fort von der Planung bis zur Nutzung erhalten? |
| 4 | [`corp.hand_and_agenda_management`](../../../packages/ai/src/corp/hand-management/hand-management-plan-module.ts) | Welche Agenda oder Unterstützung erreicht die Wertung rechtzeitig? |
| 5 | [`corp.ambush_and_bluff`](../../../packages/ai/src/corp/ambush/ambush-plan-module.ts) | Wann lohnt sich die Belegung eines Forts durch eine Falle? |
| 6 | [`corp.punish_campaign`](../../../packages/ai/src/corp/punish/punish-campaign-plan-module.ts) | Welche vollständige Bestrafungsfolge lässt sich begründen? |
| 7 | [`corp.execute_punish_sequence`](../../../packages/ai/src/corp/punish/punish-sequence-plan-module.ts) | Wird die gewählte Folge korrekt ausgeführt und bei Änderungen neu geprüft? |
| 8 | [`corp.respond_to_virus_pressure`](../../../packages/ai/src/corp/virus-pressure/virus-pressure-plan-module.ts) | Welchen Schaden verhindert eine Bereinigung jetzt? |
| 9 | [`corp.complete_turn`](../../../packages/ai/src/plans/turn-completion-plan-module.ts) | Wann darf und wann sollte die Corporation ihren Zug beenden? |

Die Reihenfolge folgt den Abhängigkeiten. In [B2](projekt-meister.md#b2--oldboy-und-maestro-h-vergleichen)
war der Agendaeinbau bei 409 von 443 P3-Konflikten des Oldboy Bots und
437 von 473 des Maestro Bots bereits vor der Auswahl ausgeschieden.
Das schließt begründete Ausschlüsse ein. Deshalb zuerst das Angebot der
Wertung bis zum ersten Ausschluss verfolgen und dann den Beitrag der
Verteidigung in derselben Stellung isolieren. Fort, Hand und Falle teilen
sich anschließend Orte, Karten und Zeit. Bei der Bestrafung zuerst den
Auftrag klären, dann dessen Vollzug. Virusdruck hat eine engere eigene
Fragestellung. Den Zugabschluss in jedem Durchgang mitbeobachten und
zuletzt anhand der gesammelten Fälle gesondert prüfen.

Die [Registrierung](../../../packages/ai/src/runtime/plan-first-live-runtime.ts)
und die [Zuständigkeiten](../../../packages/ai/src/plans/corp-turn-planning-coverage.ts)
bestimmen den Umfang. `corp.economy` wird separat bearbeitet. Berücksichtige
seine Ein- und Ausgaben, soweit das untersuchte Modul davon abhängt.

## Vorbereitung und Grenzen

1. Halte den gewählten Commit, Branch und Arbeitsstand vor der Prüfung fest.
   Falls noch kein Prüf-Worktree zugewiesen ist, erstelle ihn vom
   Hauptcheckout aus mit `./scripts/new-netgrid-worktree.ps1 -Name <Arbeitsname> -Profile AI`.
   Vermerke, ob relevante parallel entwickelte Korrekturen, insbesondere
   der Wirtschaft, enthalten sind. Wechsle während der Prüfung die Basis
   nicht. Bei geänderter Basis zwischen zwei Modulen den gemeinsamen Fall
   auf beiden Ständen einordnen, bevor du Unterschiede zuschreibst.
2. Lies die geltenden Projekt- und Paketregeln einschließlich lokaler Vorgaben,
   [Testregeln](../../runbooks/testing.md) und [Paketregeln für die Bots](../../../packages/ai/AGENTS.md).
   Kläre die Rolle des Moduls mit [Planvertrag](corp-plan-contracts.md),
   [Vorauswahl](corp-plan-decisions.md), [Zugplanung](turn-campaign-planner.md)
   und [Meister-Prüffragen](projekt-meister.md#modulprüfung-und-reviewauftrag).
   Prüfe Aussagen am tatsächlich ausgeführten Code des Prüfstands.
   Nutze die [Architekturprüfung](../../../agents/architecture-review-agent.md)
   und die [Prüfung der Testqualität](../../../agents/test-quality-agent.md)
   als Leitfäden.
3. Arbeite unabhängig. Formuliere für jede Probe zuerst die erwartete Folge
   aus Regeln und sichtbaren Fakten und suche aktiv einen Gegenfall zur
   eigenen Erklärung. Verfolge Nachbarmodule nur so weit, wie es für die
   Ursache oder den Nachweis der Übergabe nötig ist.
4. Verwende gezielte Bestandstests und eigene lokale Prüfprogramme für die
   betroffenen Pfade. Keine breiten Testläufe oder Spielserien. Lass
   Produktivcode, dauerhafte Tests, Gewichte, andere Arbeitsstände und
   `main` unverändert. Keine Veröffentlichung oder Integration.

## A · Entscheidungen am Spielverlauf prüfen

**Vom Ziel bis zum Ergebnis.** Ermittle zunächst unabhängig vom Modul
die relevanten legalen Möglichkeiten und ihre Voraussetzungen. Verfolge
für jede unterscheidbare Alternative den Weg durch die folgenden Fragen.

| Stelle | Erforderlicher Nachweis |
| --- | --- |
| Bedarf | Wer benötigt was, für welche Karte, welchen Ort und bis wann? Welche Priorität, Reserve oder Bindung gilt? |
| Erzeugung | Welche Kandidaten erkennt das Modul? Was verwirft es schon vor dem Angebot und mit welchem Grund? |
| Übergabe | Bleiben Empfänger, Ziel, Umfang und wirksame Priorität bei Delegation, Zusammenfassung und Teilfortschritt erhalten? |
| Auswahl | Was erreicht den jeweiligen Bot? Wo begrenzen Reihenfolge, Suchbudget, Bewertung, Gleichstand oder eine Pflicht die Wahl? |
| Ausführung | Welche konkrete Aktion mit welchen Zielen, Kosten und Anschlussentscheidungen bestätigt die Engine? |
| Neuplanung | Was bleibt nach dem Schritt tatsächlich erreichbar? Bleibt ein früheres Ziel finanzierbar? Wird es begründet aufgegeben, doppelt gezählt oder irrtümlich als erfüllt gemeldet? |

Benenne bei Abweichungen die **erste Stelle**, an der zwei Wege verschieden
behandelt werden. Verfolge auch abgelehnte Aktionen, die unter einem anderen
Plan erneut erscheinen. Dieselbe Aktion kann zwei Zielen dienen. Ein reiner
Auftraggeber kann ohne eigene Aktion korrekt arbeiten. Ein gebundener
Ausführer braucht keine zweite freie Strategiewahl.

**Gemeinsame Gegenproben für alle neun Module**

- Spiele einen normalen Fall und den für das gewählte Modul beschriebenen
  Konflikt. Stelle ihm eine Variante gegenüber, in der sich genau eine
  maßgebliche Voraussetzung ändert. Prüfe, ob die erwartete Grenze wirklich
  greift. Bei einer Bindung belege gültige Ausführung und Wegfall der
  Voraussetzung. Entwickle zusätzlich eine eigene Gegenprobe aus dem Code.
- Vertausche bei vergleichbaren Alternativen die fachlich bedeutungslose
  Reihenfolge der Kandidaten. Vergleiche die Menge vor und nach jedem Filter
  sowie die Wahl. Halte Spielzustand, regelrelevante Reihenfolgen und Zufall
  konstant. Kennzeichne künstliche Eingriffe in die Angebotsliste gesondert.
- Prüfe konkurrierende Zwecke für dasselbe Mittel, etwa ein ICE, ein Fort,
  den letzten Klick oder gebundene Credits. Unterscheide unzulässige,
  vorerst unbezahlbare, später finanzierbare und durch Suchgrenzen
  abgeschnittene Wege. Weise ungeklärte Ausschlüsse gesondert aus.
  Prüfe, ob ein angeblich überlegener Weg eine relevante Möglichkeit verliert.
- Führe für den **Oldboy Bot** und den **Maestro Bot (H)** die reguläre
  Entscheidung aus derselben Ausgangsstellung getrennt aus. Nutze die
  [private Diagnose](corp-decision-diagnostics.md#oldboy-und-maestro-getrennt-beobachten)
  passend zum Bot. Kontrolliere, dass die Beobachtung die Wahl nicht ändert.
  Halte fest, wenn beide denselben gebundenen Pfad nutzen oder der freie
  Vergleich ausbleibt.
- Spiele beim entscheidenden Vergleich auch den legalen Gegenweg über
  die Rules Engine. Bei zwingenden Entscheidungen verwende dafür eine
  Kontrollstellung, in der die Pflicht entfällt. Belege, welche Schritte du vorgibst
  und ab wann die Bots wieder frei handeln. Vergleiche bis zum gleichen
  fachlichen Ereignis, etwa dem Wertungsfenster oder dem nächsten Pflichtziehen.
  Trenne Vorschau, tatsächlichen Vollzug und hypothetische Fortsetzung.

**Maßstab.** Ein Weg dominiert einen anderen nur dann, wenn er in allen
relevanten Folgen mindestens gleich gut und in wenigstens einer besser ist.
Im Wirtschaftsbeispiel hatten beide Bots vier Credits und zwei Klicks.
Grundgeld und Forderungseinzug ergaben neun Credits, Helix R-4 und
Forderungseinzug elf. Hand, Brett und weitere Nutzbarkeit von Helix blieben
gleich. Prüfe auch Fristen, Informationsgewinn, Folgekosten, nutzbare
Reserven, Reaktionsfenster des Runners und verbleibende Optionen. Bei
unterschiedlichen Vorteilen beschreibe die Abwägung. Ein verlorenes Spiel
allein belegt keinen Entscheidungsfehler.

**Belege.** Sichere Startstellung oder Erzeugungsskript, Konfiguration,
Seed und Zufallsverlauf. Verwende aktuelle `LegalActions`, `stateVersion`
und `applyAction` einschließlich Zahlungen und Folgeauswahlen. Prüfe
Zustand und deterministisches Replay samt StateHash für die ausgespielten
Wege. Nutze vollständige private Daten zur Aufklärung. Bewerte die Wahl nur
mit dem damaligen Wissen der Corporation. Wenn verdeckte Daten eine Rolle
spielen, variiere sie bei gleicher Bot-Sicht. Kennzeichne isolierte
Funktionsproben und nicht ausführbare Fälle samt fehlendem Nachweis.

## Konkrete Gegenproben je Modul

Bearbeite hier nur den Abschnitt zum beauftragten Modul. Die Meister-Fälle
sind Ausgangspunkte. Fehlt ein lokaler Verlauf, baue die entscheidende
Konstellation nach und kennzeichne sie als neue Stellung.

### 1 · Wertung

- Vergleiche zwei Agenden oder zwei legale Einbauorte für dieselbe Agenda.
  Verfolge den regulären Einbau und eine vorsorgliche Sicherung getrennt,
  einschließlich Risikovergleich und erneutem Angebot über einen anderen Plan.
- Lass eine finanzierte Wertung mit dem Schutz eines anderen Ziels konkurrieren.
  Variiere einen Credit oder Klick an der entscheidenden Grenze. Prüfe sofortige
  Wertung, Aufschub und Spielende. Nutze [3/213](meister-planwechsel.md#gegenrechnung-in-3213)
  als Beispiel und kontrolliere das Verhalten auch ohne besondere Auszahlung.
  Sichere die gemeinsame Stellung für Nr. 2.

### 2 · Verteidigung

- Prüfe in der Stellung aus Nr. 1 die Gegenrichtung. Welches konkrete Risiko
  rechtfertigt den Schutz? Vergleiche dasselbe ICE an zwei Orten, darunter
  HQ oder F&E und ein Wertungsfort. Die [Ortsprobe 3/138](meister-gegenwege.md#ortsprobe-3138)
  liefert einen weiteren Vergleich.
- Variiere die verfügbaren Rez-Credits oder einen sichtbaren Eisbrecher.
  Vergleiche günstigen ausreichenden Schutz und stärkeren Schutz samt
  Restbudget. Verfolge abgelehnten und später vorbereitenden Einbau.
  Kann die Planung dasselbe ICE oder Geld mehreren Orten gleichzeitig zusagen?

### 3 · Wertungsfort

- Stelle Wiederverwendung und Neubau gegenüber. Prüfe zwei bestehende
  Orte mit unterschiedlichem Schutz und danach eine Belegung durch eine
  Falle. Hat die Reihenfolge der Ortskennungen sachfremden Einfluss?
- Verfolge den Bedarf über Verteidigung und Finanzierung bis zum tatsächlichen
  Agendaeinbau. Entziehe dem vorgesehenen Ort die Eignung und prüfe, ob
  Reservierung und Folgeaufträge angepasst werden.

### 4 · Hand und Agenden

- Vergleiche eine rechtzeitig wertbare, eine zu langsame und eine fehlende
  Agenda in HQ. Prüfe Suche, Ziehen und Verzicht mit dem letzten Klick,
  knappem F&E und drohendem Handüberlauf. Setze beim Ziehen keine Kenntnis der
  nächsten verdeckten Karte voraus.
- Verfolge die Auswahl bis zum tatsächlichen Abwurf. Bleibt das einzige
  rechtzeitig verfügbare Werkzeug für ein finanziertes Vorhaben erhalten?
  Vergleiche die Einschätzung des HQ-Schutzes mit Nr. 2.

### 5 · Fallen und Bluff

- Lass Falle und Agenda um den letzten geeigneten Ort konkurrieren.
  Variiere separat die Bezahlbarkeit der Reaktion und das belegte Wissen
  des Runners über die Karte.
- Verfolge einen Zugriff mit Reaktion und einen Verlauf ohne Zugriff.
  Prüfe, wie lange Ort und Credits gebunden bleiben und wann das Fort
  wieder für Nr. 3 verfügbar wird. Prüfe, ob die Planung einen freiwilligen
  Zugriff als sicher behandelt.

### 6 · Bestrafung planen

- Vergleiche zwei Wege mit gleichem Einstieg, aber unterschiedlichen
  Gesamtkosten oder Erfolgsaussichten. Rechne Klicks, Markierung,
  Trace, sichtbare Schadensvermeidung und nötige Folgeaktionen ein.
  Trenne belegtes Spielende und von einer Runner-Reaktion abhängigen Erfolg.
- Lasse genau ein Mittel fehlen und prüfe den Auftrag zum Ziehen oder
  Finanzieren gegen ein konkurrierendes Vorhaben. Sichere gewählte Folge,
  Ziele, Priorität und Ausgangsstellung für Nr. 7.

### 7 · Bestrafung ausführen

- Spiele die in Nr. 6 gewählte Folge einschließlich Zahlungsquellen,
  Zielbindungen, Reaktionsfenstern und Auswahlentscheidungen vollständig
  aus. Vergleiche versprochene und tatsächlich eingetretene Wirkung.
- Lasse durch eine legale Reaktion ein Ziel, eine Voraussetzung oder den
  nächsten Schritt entfallen. Prüfe, wer die Bindung aufhebt und neu plant.
  Wechselt der Ausführer unbemerkt das Ziel oder nutzt er veraltete Aktionen?

### 8 · Virusdruck

- Vergleiche gleich viele Zähler mit unterschiedlicher tatsächlicher
  Wirkung auf die Corporation. Prüfe vollständige Bereinigung, gezielte
  Entfernung soweit legal und Verzicht samt entgangenem Wertungsfenster.
- Variiere die Gefahr vor dem nächsten Pflichtziehen. Belege, wann die
  Dringlichkeit von P5 auf P2 wechselt und ob die konkrete Aktion die
  Gefahr rechtzeitig beseitigt.

### 9 · Zugabschluss

- Prüfe reguläres Ende bei null Klicks mit und ohne noch mögliche kostenlose
  Wertung, vorzeitiges Ende bei Restklicks sowie einen Fall mit offener
  Zahlung, Wahl oder Abwurfpflicht. Trenne Pflicht und freiwillige Gelegenheit.
- Vergleiche Kartenwirkung und regulären Zugabschluss. Prüfe die
  [Abschlussbestätigung](turn-campaign-planner.md#75-zugabschluss)
  am realen Zustand getrennt vom prognostizierten Ende. Verfolge ein
  fortbestehendes Vorhaben bis zur Wiederaufnahme nach dem Runner-Zug.

## B · Codequalität und Aufwand prüfen

- Ordne die wesentlichen Routinen nach Aufgabe. Wer stellt Fakten bereit,
  wer berechnet Bedarf und Alternativen, wer entscheidet, wer führt aus?
  Suche auch außerhalb der Moduldatei nach doppelten Formeln, Prioritäten,
  Kartensonderfällen und mehrfacher Prüfung derselben Voraussetzung.
- Benenne für jede mögliche Auslagerung die genaue Funktion, ihre Eingaben,
  Nutzer und zuständige Schicht. Stimmen Sicht, Zeitpunkt, Kosten und
  Zeithorizont wirklich überein? Zeige, welcher Zweig entfiele oder warum
  die Trennung sinnvoll bleibt. Die Dateilänge allein begründet keinen Umbau.
- Prüfe [First Blood](projekt-meister.md#prüfaufträge-zu-first-blood)
  für Deckbestand und Rollen. Aktuelle Verfügbarkeit, Fristen und Einsatz
  folgen aus der Spielsituation. Die Engine liefert Regeln und legale
  Möglichkeiten. Gemeinsame Auskünfte sollen keine strategische Wahl
  verstecken. Prüfe Kartensonderfälle mit gleicher Fähigkeit und mit einer
  relevanten Abweichung, soweit im Kartenpool möglich.
- Suche mehrfach aufgebaute Indizes, vollständige Durchläufe, teure
  Vorschauen und wiederholte Validierungen. Zähle für eine repräsentative
  Entscheidung die tatsächlichen Aufrufe des auffälligsten Pfads. Trenne
  Wiederholung im selben Zustand von nötiger Neuberechnung nach Aktion,
  Sichtwechsel oder Projektion. Benenne auch funktionierende Wiederverwendung
  und Grenzen einer Zwischenspeicherung. Quantifiziere Laufzeitgewinne nur
  mit einer vergleichbaren Messung.

## Rückgabe und Abnahme

Lege den Bericht mit den nötigen lokalen Reproduktionsdateien im
Prüf-Worktree unter
`docs/Berichte/Projekt-Meister/Modulpruefungen/<Modul-ID>/<Kurzcommit>/Pruefbericht.md`
ab. Erhalte vorhandene Berichte. Verlinke im Chat Bericht, Gegenproben und
gegebenenfalls die gemeinsame Stellung für das Folgemodul.

Verwende für alle Module denselben Aufbau.

1. **Urteil und wichtigste Befunde.** Nach Auswirkung hoch, mittel, niedrig
   ordnen. Begründe die Einstufung mit den Folgen im geprüften Fall.
   Trenne belegten Sachfehler, strategische Abwägung, reine
   Diagnoseabweichung, Vereinfachung und fehlenden Nachweis. Nenne betroffene
   Bots und ordne gemeinsame Fehler nur einmal der verursachenden Stelle zu.
2. **Prüfstand und Zuständigkeit.** Commit, Konfiguration, Quellen,
   beteiligte Funktionen, Auftraggeber, Ausführer und Grenzen der Prüfung.
3. **Fallvergleich.** Je Bot und Weg eine Zeile der folgenden Tabelle.
   Belege auch die unauffälligen Kontrollen und abweichenden Folgeentscheidungen.
4. **Einzelbefunde.** Jeweils Fundstelle mit Datei, Zeile und Funktion,
   erwarteter und tatsächlicher Verlauf, erste Abweichung, Gegenfall,
   Ursache, Auswirkung, kleinste Korrektur an der Quelle und passende
   Regressionsprobe. Weise Änderungen am gemeinsamen Modul, die auch
   den Oldboy Bot betreffen können, gesondert aus. Trenne die Korrektur
   eines gemeinsamen Sachfehlers von einer Änderung seiner Entscheidungslogik.
5. **Codequalität und Aufwand.** Nachweis der untersuchten Routinen,
   Messwerte, sinnvolle gemeinsame Auskünfte und begründete lokale Logik.
6. **Nachprüfbarkeit und Empfehlung.** Exakte Befehle, gezielt ausgewählte
   Tests und Ergebnisse, Status von Zustandsprüfung und Replay je Weg,
   offene Fragen und empfohlene Reihenfolge der Korrekturen. Benenne
   Schnittstellen, die nach parallelen Änderungen erneut zu prüfen sind.
   Gib für Nr. 1 und 6 einen kopierbaren Pfad zur gemeinsamen Probe für den
   jeweils nächsten Prüfauftrag an.

| Fall und Bot | Freie Wahl oder Vorgabe | Angebot oder erster Ausschluss | Ausgeführte Folge | Klicks und Credits vorher → nachher | Hand, Brett, Risiko und Frist | Replay und Beleg |
| --- | --- | --- | --- | --- | --- | --- |
| … | … | … | … | … | … | … |

Ein Durchgang ist nachvollziehbar, wenn beide Prüfteile behandelt sind,
sich die entscheidenden Vergleiche wiederholen lassen und jede offene
Probe als solche ausgewiesen ist. Eine konkrete Prüflücke begrenzt das
Urteil. Es gibt keine Sollzahl an Tests oder Fehlern. Aus gezielt
konstruierten Fällen lassen sich weder Häufigkeit noch Spielstärke ableiten.
