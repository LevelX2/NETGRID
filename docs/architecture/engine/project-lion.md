# Project Lion – Kapselung und Ausführungsstapel der NETGRID Engine

Stand 24.12.2026 · Aktiver Projektplan · Auch unter **Engine Lion** und **Projekt Lion** zu finden

**Als Nächstes folgt LION-01.** Die technische Abnahme der Kapselung ist offen.
Der Umbau der Engine beginnt erst nach LION-05. Die [Tabelle](#arbeitsstand)
führt den Fortschritt beider Teile.

## Ziel und Reihenfolge

1. **Kapselung.** Ein Mensch am Webclient und eine interne KI können dieselbe
   Seite spielen. Beide wählen aus den Möglichkeiten, die ihnen die Engine
   anbietet. Ein Wechsel des Spielers erfordert keine Änderung der Regeln.
2. **Ausführungsstapel.** Die Engine verwaltet verschachtelte Unterbrechungen
   und Fortsetzungen gemeinsam. Solange die Spielregeln gleich bleiben, muss
   kein Spieler wissen, wie die Engine diese Abläufe intern speichert.

Die beiden Ziele lassen sich getrennt prüfen. Zuerst zeigen wir, dass ein
anderer Spieler über die bestehende Schnittstelle handeln kann. Danach
tauschen wir einen internen Ablauf aus und prüfen mit denselben Spielern
erneut, ob sie dieselben Entscheidungen treffen können.

Eine externe Modellanbindung, neue KI-Strategien, eine Neugestaltung der
Oberfläche und eine grafische Stapeldiagnose liegen außerhalb von Lion.

## Architekturgrundsatz für Laufzeitprüfungen

Programmierfehler sollen möglichst durch klare Schnittstellen, Typen und
gezielte Entwicklungstests verhindert oder erkannt werden. Eine zusätzliche
Prüfung bei jeder Ausführung braucht eine konkrete Begründung. Sie muss
ein benanntes Risiko abdecken, das diese Maßnahmen offenlassen, und eine
sinnvolle Reaktion im laufenden Spiel ermöglichen.

Die Engine prüft weiterhin jede eingereichte Aktion und erzeugt für jeden
Empfänger nur die zulässige Sicht. Ob die Erzeuger dabei geheime Informationen
preisgeben, prüfen wir in regelmäßigen Audits anhand der Datenwege und
reproduzierbarer Stellungen. Dafür ist kein zusätzlicher Scan jedes Ereignisses
in Partien oder KI-Simulationen vorgesehen.

### Kennungen gegnerischer Karten

Die physische `CardInstanceId` einer gegnerischen Karte bleibt in der Engine.
Das gilt auch für offene und früher bekannte Karten, für KI und Zuschauer
sowie für indirekte Verweise in Aktionen, Auswahloptionen und Ereignissen.
Der Empfänger erhält nur die für Anzeige oder Antwort nötige Referenz.
Sie bezeichnet eine öffentliche Installation, eine sichtbare Position oder
die aktuelle Auswahl. Sie wird unabhängig von der physischen Kopie vergeben.

Eine Installation darf erkennbar bleiben, solange ihr Verlauf öffentlich
nachvollziehbar ist. Nach Rückkehr auf die Hand, verdeckter Neuordnung oder
erneuter Installation darf eine alte Referenz die Kopie nicht wiedererkennen
lassen. Die Engine ordnet Antworten dem gültigen Angebot zu. Eigene Karten
werden gesondert behandelt.

## Arbeitsstand

| Schritt | Aufgabe | Voraussetzung | Status | Ergebnis oder nächster Nachweis |
| --- | --- | --- | --- | --- |
| LION-00 | Ziel, Ausgangsstand und Reihenfolge festhalten | Projektauftrag | Erledigt | 24.12.2026 · Projektplan und [Ausgangsstand](#ausgangsstand) auf `42765fbe4a` |
| LION-01 | Wege von der Spieleransicht bis zur bestätigten Aktion aufnehmen | 00 | Offen | Vergleich von Mensch und KI für beide Seiten |
| LION-02 | Gemeinsamen Spielervertrag festlegen | 01 | Offen | Zulässige Daten, Abfragen und Eingaben mit Zuständigkeiten |
| LION-03 | Spielerzugriffe und Regelabfragen kapseln | 02 | Offen | Befund je Zugriff und Nachweis der nötigen Korrekturen |
| LION-04 | Anzeige, menschliche Bedienung und Transport trennen | 02 | Offen | Anzeige ohne Eingaberecht und geprüfter Rückweg der Auswahl |
| LION-05 | Austauschbarkeit belegen und Teil 1 abnehmen | 03, 04 | Offen | Vergleichsszenarien und Entscheidung zum Beginn von Teil 2 |
| LION-06 | Offene Abläufe nach ihrer Aufgabe ordnen | 05 | Offen | Bestandsliste mit Zuordnung und Migrationsreihenfolge |
| LION-07 | Stapelmodell und Übergänge festlegen | 06 | Offen | Typen, Lebensdauer, Reihenfolge und Abbruchregeln |
| LION-08 | Ersten Ablauf auf den Stapel umstellen | 07 | Offen | Vorher-Nachher-Vergleich für den Pilotfall |
| LION-09 | Zweite Mechanik integrieren und Wechselwirkungen prüfen | 08 | Offen | Gemeinsamer Mechanismus an zwei unterschiedlichen Abläufen |
| LION-10 | Weitere geeignete Abläufe einzeln umstellen | 09 | Offen | Je Mechanik ein abgegrenzter Eintrag mit eigenem Nachweis |
| LION-11 | Teil 2 und Gesamtprojekt abnehmen | 10 | Offen | Erneuter Nachweis von LION-05 und geprüfte Ablaufverträge |

### Fortsetzung in einem neuen Chat

Bei „Project Lion“ zuerst diese Tabelle lesen. Für eine Statusfrage den
erreichten Stand, offene Punkte und den nächsten Schritt nennen. Bei einem
Fortsetzungsauftrag die Belege mit dem aktuellen Code abgleichen und am ersten
offenen Schritt mit erfüllten Voraussetzungen weiterarbeiten, sofern der
Auftrag keinen bestimmten Schritt nennt. LION-03 und LION-04 können unabhängig
voneinander bearbeitet werden.

Beim Beginn den Status auf **In Arbeit** setzen. Bei einer **Blockade** die
Ursache und die nächste mögliche Handlung eintragen. **Erledigt** setzt das
unten beschriebene Ergebnis voraus. In der letzten Spalte Datum, konkreten
Beleg und geprüften Stand vermerken. Bei Codeänderungen gehören dazu die
gezielten Prüfergebnisse und die Angabe, ob die Änderung nur im Arbeitszweig
oder bereits auf `main` vorliegt. Eine offene Integration bleibt sichtbar.
Den nächsten Schritt oben nachführen. Teilaufgaben bei Bedarf mit eigener
Kennung wie `LION-10a` in die Tabelle aufnehmen. Bei Rückschritten den
betroffenen Schritt wieder öffnen und die Folgeabhängigkeiten prüfen.

## Ausgangsstand

Der [Vertrag für verdeckte Spielinformationen](hidden-information-architecture.md)
gilt bereits. Die Änderungen in `c4a16c214f`, `92ddd18ec2` und `42765fbe4a`
gehören zur Vorarbeit. Dazu zählen öffentliche Installationsreferenzen,
verdeckte Zielpositionen und getrennte Spielersichten. Die dort beschriebenen
Grenzen bleiben für den Vergleich relevant. So kann bereits eine Pause im
Spielablauf dem Gegner eine Handlungsmöglichkeit verraten.

Die [Zwillingstests der Engine](../../../packages/engine/src/index-tests/mechanics/hidden-information-boundary.test.ts)
und der [KI-Eingaben](../../../packages/ai/src/runtime/ai-decision-input-hidden-state.native.test.ts)
sind vorhandene Nachweise für einzelne Pfade. Die vollständige Trennung von
Regelausführung, Darstellung und Entscheidung bleibt für Lion zu prüfen.

### Eigene verdeckte Karten – Befunde für LION-01

Beide Befunde sind seit `386df491a4` auf `main` behoben. Bei umgekehrtem Stack blieben
Browserangebot und KI-Eingabe für beide folgenden Fälle gleich. Mystery Box
veröffentlichte die fünf Karten und die Programmzahl erst bei Aktivierung.
Die Suche behielt die eigenen Instanz-IDs und ließ den Stapel bis zur
Auswahl unverändert. Der [Sichtvertrag](hidden-information-architecture.md#rechtmäßig-erworbenes-wissen)
beschreibt die unterschiedlichen Regeln für Suche und Einsicht.

Auf `57114d2ab1` lieferte [Mystery Box](../../../packages/engine/src/game/run/encounter-actions.ts#L1224)
im Browserangebot für `trigger_ability` schon vor der Aktivierung
`revealedCardDefinitionIds` in Stapelreihenfolge und `revealedProgramCount`.
Bei sonst gleicher Stellung mit umgekehrtem Stack änderten sich beide Felder.
Die KI-Eingabe blieb gleich. Vor der Aktivierung muss auch das Browserangebot
bei diesem Vergleich gleich bleiben. Die Aufdeckung gehört zur Ausführung.

Bei [Temple Microcode Outlet](../../../packages/engine/src/game/hidden-zone/search-choice-activations.ts#L220)
enthielten Browserangebot und KI-Eingabe während der erlaubten Suche die
Optionen in Stack-Reihenfolge einschließlich nicht wählbarer Karten.
Das anschließende Mischen wurde beobachtet. Für die Suche ist die vorherige
Reihenfolge entbehrlich. Bei ausdrücklicher Einsicht in die obersten Karten
oder einer Neuordnung ist die Reihenfolge Teil der Spielinformation.

## Teil 1 – Kapselung

### Wer sieht, entscheidet und handelt?

| Bereich | Verantwortung |
| --- | --- |
| Rules Engine | Hält den Spielzustand, löst Regeln auf, bestimmt Sicht und legale Angebote und prüft jede eingereichte Aktion erneut. |
| Server | Bindet Sitzung, Match, Seite und Version. Er transportiert die zulässige Sicht, koordiniert Anfragen und speichert bestätigte Änderungen. |
| Anzeige | Stellt Brett, Karten und Chronik aus der jeweils erlaubten Sicht dar. Sie kann auch bei einem Zuschauer oder während des gegnerischen Zuges laufen. Allein durch die Anzeige entsteht kein Eingaberecht. |
| Menschlicher Spieler | Nutzt die Bedienung im Webclient, um aus angebotenen Aktionen, Zielen, Varianten und Auswahlwerten zu wählen. |
| KI-Spieler | Wählt anhand des Wissens seiner Seite, der aktuellen Angebote und seines eigenen Gedächtnisses. Die gewählte Aktion durchläuft dieselbe Regelprüfung. |

Während die Corp eine private
Auswahl trifft, kann der Runner das Brett weiter betrachten. Seine Anzeige
braucht weder die Optionen der Corp noch eine eigene Berechnung, wann die
Auswahl endet. Erst ein neues Angebot der Engine ermöglicht die nächste Eingabe.

### LION-01 – Istzustand aufnehmen

Je einen normalen Zug und eine unterbrochene Aktion mit Auswahl für Corp
und Runner verfolgen. Für jeden Weg Erzeuger, Empfänger, übergebene Felder,
Rückfragen, Versionsprüfung und Rückgabe festhalten. Auch die jeweils
wartende Seite betrachten.

- **Mensch.** Von der [Spielersicht](../../../packages/engine/src/game/player-view.ts)
  über [Serverausgabe](../../../apps/server/src/multiplayer-payload.ts),
  [Aktionsangebot](../../../packages/engine/src/game/player-offer.ts) und
  [Webtransport](../../../apps/web/features/match-session/match-transport-connection.ts)
  bis zur [Anwendung der Aktion](../../../packages/engine/src/game/apply-action.ts).
- **KI.** Den [Eingabeauftrag des Servers](../../../packages/ai/src/runtime/ai-decision-input-job.ts),
  die [Aufbereitung](../../../packages/ai/src/runtime/ai-decision-input.ts),
  die [gefilterte Eingabe](../../../packages/ai/src/input-dto.ts) und die
  [Planung im Worker](../../../apps/server/src/ai-decision-worker.ts) mit dem
  direkten Pfad im [Matchdienst](../../../apps/server/src/multiplayer.ts) vergleichen.

Der Server verwendet für die Aufbereitung den vollständigen Zustand. Dieser
Schritt liegt heute teilweise im KI-Paket. Deshalb getrennt belegen, was
der Server liest, was den Planer erreicht und welche Antworten er später
abfragen kann. Das Ergebnis ist eine Tabelle mit erlaubten, ungeklärten und
zu korrigierenden Abhängigkeiten samt Fundstellen.

### LION-02 – Vertrag festlegen

Den [Controllervertrag](../ai/controller-contract.md) und die
[Paketgrenzen](../test-tiers-and-package-boundaries-2026-07-10.md#abhängigkeitsrichtung)
mit LION-01 abgleichen. Je Eingabe und Rückfrage festlegen, welche Seite
sie wann erhalten darf. Für dieselbe Seite müssen Wissen und regelkonforme
Wahlmöglichkeiten beim Wechsel des Spielers erhalten bleiben. Texte,
technische Angebotsnummern und lokal berechnete Bewertungen dürfen abweichen.

Den Rückweg von `LegalActions` über Ziele und Choices zur `PlayerAction`
festhalten. Für die bestehenden von der Engine geprüften Zufallsauswahlen
die Bindung an erlaubte Alternativen und Replay gesondert nachweisen.
Jede Abweichung erhält einen Verantwortlichen und einen prüfbaren Sollzustand.

### LION-03 – Grenze zur KI durchsetzen

Für jeden Befund aus LION-01 die Aufbereitung auf der zuständigen Seite
kapseln. Der Planer darf weder den echten `GameState` noch private Ereignisse,
Seed, Zustandshashes oder interne Fortsetzungen lesen. Dasselbe gilt für
Regelabfragen und Simulationen. An zwei für den Spieler ununterscheidbaren
Stellungen prüfen, ob auch nach Rückfragen dasselbe zulässige Wissen vorliegt.
Privilegierte lokale Analyse und Diagnose getrennt halten. Für bereits
korrekt getrennte Pfade genügt der belegte Befund.

### LION-04 – Anzeige und Eingabe im Webclient trennen

Die [gemeinsame Aktionsdarstellung](../ui/ui-structure-guide.md#kartenaktionsmenüs)
und das [Spielangebot](../../../packages/shared/src/match-offer-contracts.ts)
abgleichen. Die Anzeige muss ohne aktiven menschlichen Spieler funktionieren.
Die Bedienung bindet eine Auswahl an das aktuelle Angebot. Nur die Engine
bestimmt die Legalität. Nach Wiederverbindung und Undo müssen Brett, Chronik
und Eingaberecht wieder zusammenpassen. Veraltete Angebote und Eingaben der
falschen Seite müssen ohne Zustandsänderung scheitern.

### LION-05 – Kapselung abnehmen

Identische Ausgangsstellungen auf beiden Seiten über die menschliche
Bedienung, die interne KI-Schnittstelle und einen einfachen Testspieler ohne
Engine-Interna durchlaufen. Vorgegebene gleiche Entscheidungen müssen nach
der Regelprüfung dieselben Kosten, Ziele, öffentlichen Folgen und nächsten
Angebote ergeben. Die freie Strategie der KI wird dabei nicht bewertet.
Auch die wartende Seite, eine private Choice, eine unzulässige Eingabe und
eine Wiederverbindung prüfen. Die Fälle als Vergleich für Teil 2 erhalten.

Teil 1 ist abgeschlossen, wenn die Spieler austauschbar sind, alle relevanten
Zugriffe erklärt oder korrigiert wurden und weder Anzeige noch Spieler die
interne Fortsetzung steuern. Offene Verletzungen mit Bezug zum Umbau bleiben
in der Tabelle sichtbar und verhindern den Start von Teil 2.

## Teil 2 – Ausführungsstapel innerhalb der Engine

### LION-06 – Abläufe einordnen

Am Ausgangsstand enthält [GameState](../../../packages/shared/src/game-state.ts)
50 optionale `pending…`-Felder auf oberster Ebene. Elf tragen den Namenszusatz
`Continuation`. Die Zahl ist eine Suchhilfe. Für die Migration entscheidet,
wie ein Vorgang unterbrochen und fortgesetzt wird.

Auch [RunState](../../../packages/shared/src/run-state.ts), Auswahlfenster,
Zahlungen, Reaktionen und verzögerte Effekte erfassen. Je Fall Erzeuger,
Auflöser, Reihenfolge, erlaubte Verschachtelung, Abbruch und Restaufgabe
festhalten. Das Ergebnis begründet für jeden Vorgang eine der Zuordnungen.

| Verhalten | Ziel |
| --- | --- |
| Ein innerer Vorgang muss enden, bevor sein unterbrochener Aufrufer weiterläuft | Typisierter Stapel |
| Mehrere Karten werden in vorgegebener Reihenfolge abgearbeitet | Geordnete Liste, etwa die [Zugriffsfolge](access-runtime-architecture.md) |
| Ein Run oder Zug wechselt regelgebunden zwischen Phasen | [Run](run-runtime-architecture.md) oder [Zug](turn-runtime-architecture.md) als Zustandsautomat |
| Ein Effekt gilt bis zu einem späteren Zeitpunkt oder dauerhaft | Fachlicher Spielzustand mit eigener Gültigkeitsdauer |

### LION-07 – Gemeinsame Stapeloperationen festlegen

Ein Eintrag beschreibt typisiert den Vorgang, den nächsten Schritt und
seine benötigten Bindungen. Die Engine speichert nur serialisierbare Daten.
Die Fachmodule führen die Regeln aus. Der Stapel bestimmt, welcher Vorgang
als Nächstes fortgesetzt werden kann.

Festlegen, wie ein Kindvorgang beginnt, wann eine offene
[Auswahl](pending-choice-registry.md) den Ablauf anhält und wie der
Elternvorgang genau einmal weiterläuft. Nur ein belegter Regeleffekt darf
Reihenfolge, Ersatz oder Abbruch bestimmen. Für entfernte Quellen, ungültige
Ziele, bereits bezahlte Kosten, Run-Abbruch und Spielende die Wirkung auf
abhängige und unabhängige Einträge festlegen. Jede Operation braucht ein
prüfbares Ergebnis und eine eindeutige Diagnose bei ungültiger Bindung.

### LION-08 – Pilot mit verschachteltem Ziehen

Als Pilot ist die [Tag-Vermeidung mit Ziehen](../../../packages/engine/src/game/damage/tag-avoidance-followup.ts)
vorgesehen. Dort hält bereits ein lokaler Stapel die unterbrochene Folge fest.
Vor dem Umbau den [vorhandenen Spielfall](../../../packages/engine/src/index-tests/maintenance-window/not-my-address.test.ts)
und einen Fall mit weiterer Unterbrechung als Vergleich sichern.
Nach dem Umbau müssen die innere Auswahl, die einmalige Zahlung, die
Fortsetzung des richtigen Vorgangs und der vollständige Abschluss stimmen.
An einer offenen Auswahl Speichern, Laden und Replay prüfen.

### LION-09 – Zweite Mechanik und Wechselwirkungen

Als zweiten Fall [Schaden während eines Zugriffs](../../../packages/engine/src/game/access/access-effect-execution.ts)
mit einer [Schadensreaktion](damage-runtime-architecture.md) untersuchen.
Die gemeinsame Stapellogik muss nach der Reaktion am richtigen Effektschritt
weiterlaufen. Die Reihenfolge weiterer Zugriffe bleibt erhalten. Bei einem
regelbedingten Abbruch darf kein erledigter oder entfallener Schritt erneut
starten. Beide Pilotfälle vor der weiteren Migration gemeinsam bewerten.

### LION-10 – Schrittweise umstellen

Die Liste aus LION-06 nach Abhängigkeiten abarbeiten. Pro Teilaufgabe den
betroffenen Ablauf, die abzulösenden Felder und die gezielten Vergleichsfälle
in der Tabelle festhalten. Jeder umgestellte Ablauf hat genau eine zuständige
Fortsetzung. Für verbleibende Spezialabläufe die fachliche Begründung festhalten.

### LION-11 – Gesamtprojekt abnehmen

Die Vergleichsfälle aus LION-05 mit unverändertem Spielervertrag erneut
prüfen. Interne Einträge, Tiefe und Reihenfolge bleiben den Spielern verborgen.
Zusätzlich [Persistenz](../maintenance/action-persistence-contract.md), Undo,
Wiederaufnahme, Zufallsfolge und Replay an unterbrochenen Abläufen belegen.
Innerhalb desselben Stands muss das Replay denselben StateHash liefern.
Über unterschiedliche Zustandsmodelle hinweg zählen die fachlichen Ergebnisse.

Die [Testregeln](../../runbooks/testing.md) gelten für alle Schritte.
Gezielt die betroffenen Pfade prüfen und das Ergebnis beim jeweiligen Schritt
vermerken. Beim Abschluss die gültigen Regeln in den führenden Verträgen
festhalten und den Verweis auf Project Lion zum abschließenden Stand führen.
