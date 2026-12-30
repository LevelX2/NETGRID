# Projekt First Blood – Phase 2 · Deckwissen für Runner und Korp

> Historische Unterlage. Für den aktuellen Stand und alle weiteren Arbeiten gilt die [Projektseite First Blood](first-blood/first-blood.md).

Arbeitsplan, Fassung 3 · 27.12.2026 · [Gesamtplan](first-blood/first-blood.md) · [Zusammenarbeit mit Meister](../ai/projekt-meister.md#zusammenarbeit-mit-first-blood)

## Ziel und Arbeitsstand

**First Blood beschreibt, wie die eigene Liste gewinnen kann.** Zum
Spielbeginn sollen Runner, Oldboy und Maestro dieselben belegten
Informationen über ihre jeweilige Liste nutzen können wie die Deckanalyse.
Die spielende KI entscheidet, welcher Weg in der aktuellen Stellung
sinnvoll ist. Eine erkannte Strategie verpflichtet sie zu keiner Aktion.

**[FB-14 schließt die untersuchten Fragen ab](first-blood-fb-14-deckwissen.md).**
Der Runner erkennt im privaten Versuch, ob nach dem Verlust eines
Chips noch ein zweiter erreichbar sein könnte. Ihm fehlt weiterhin
eine [gebundene Erwerbsfolge](first-blood-fb-10.md#übergabe-an-die-runner-planung).
Der Finanzierungsversuch für Faked Hit bleibt zurückgestellt.

Für Vapor Ops entfällt eine zusätzliche Berechnung in FB-11. Die
Korp kennt den Listenbestand. Maestro erhielt auch bei den eigenen
Vergleichslisten nur eine Option ohne Vergleichswert. Die Prüfung
der Alternativen liegt bei [Meister](../ai/projekt-meister.md#vapor-ops-als-referenzfall-für-die-vorschau).
Der Spielnutzen zusätzlichen Deckwissens bleibt auf beiden Seiten
offen. Die bisherige KI und ihre Auswertungen bleiben in Gebrauch.

[Phase 1](first-blood/nachweise.md#deckanalyse-und-gegenproben) hat die gemeinsame Auswertung für
Standarddecks und eigene Listen geschaffen. Die
[Deckanalyse](../../../packages/ai/src/first-blood.ts) und die
[heutige KI-Eingabe](../../../packages/ai/src/runtime/ai-decision-input.ts)
haben getrennte Einstiege. Die KI verwendet bereits Deckprofile,
Fähigkeiten und strategische Absichten. Die Auskunft aus FB-10 wird
nur bei ausdrücklich eingeschalteter Beobachtung gelesen.

## Reihenfolge und Abhängigkeiten

| Paket | Stand und Zuständigkeit | Ergebnis |
| --- | --- | --- |
| [FB-07](#fb-07--ursache-und-vergleichsfälle) und [FB-08](#fb-08--runner-gewinnt-jetzt) | Mit erster Einzelabnahme in FB-14 abgeschlossen und integriert | Diagnose beider Seiten und eng begrenzter Sofortsieg |
| [FB-09](#fb-09--fehlendes-deckwissen-bestimmen) | [Abgeschlossen](first-blood-fb-09.md) | Indirekte Suche beim Runner als Bedarf, vorhandene Quellen für Vapor Ops bestätigt |
| [FB-10](#fb-10--zusätzliches-deckwissen-beim-runner) | [Abgeschlossen mit Übergabe](first-blood-fb-10.md) | Zugriff im Aufbauplan belegt. Keine neue Erwerbsfolge und kein Nachweis eines Spielvorteils |
| [FB-11](#fb-11--zusätzliches-deckwissen-bei-der-korp) | Für Vapor Ops entfällt eine neue Berechnung | Weiteren Bedarf mit Meister abstimmen und für Oldboy und Maestro getrennt nachweisen. Der Vergleich bleibt zurückgestellt. |
| [Ehemals FB-12 und FB-13](#zuständigkeit-für-die-mehrzügige-planung) | Aus First Blood herausgelöst | Runner-Planung bzw. Korp-Planung und Meister entscheiden über eigene Vorhaben |
| [FB-14](#fb-14--abnahme-und-übergabe) | [Abnahme des Deckwissens abgeschlossen](first-blood-fb-14-deckwissen.md) | Auskunft und Leser geprüft. Die Wirkung einer anderen Bewertung auf die freie Wahl bleibt offen. |

FB-10 und FB-11 sind voneinander unabhängig. Fehlt auf einer Seite
kein Merkmal, kann FB-09 für diese Seite direkt in FB-14 münden.
Die Umstellung der spielenden KI und Versuche in Meister gehören in
eigene Aufträge.

## Welche Auskunft die Deckanalyse liefern soll

Ausgangspunkt sind die [vorhandenen Ergebnisse von FB-03](first-blood-fb-03.md#was-aus-der-liste-hervorgeht)
und die [Direktiven für Aufbau, Vorbereitung und Abschluss](first-blood/kartenrollen.md).
Für jede Seite gelten dieselben Fragen. Manche Wege bleiben offen
oder hängen von der Gegenseite ab.

| Auskunft aus der Liste | Beispiel aus [TRQ 14 Fixer](first-blood/kartenrollen.md#was-die-fixer-partie-gezeigt-hat) | Entscheidung der spielenden KI |
| --- | --- | --- |
| Hauptziel, mögliche Siegwege und Alternativen | Schlechte Publicity ist das Hauptziel. Ein regulärer Agendasieg bleibt regeltechnisch möglich. | Lohnt sich jetzt ein Zugriff oder die Vorbereitung eines Treffers? |
| Quellen, Mengen und Bedingungen | Zwölf Faked Hits. Von null aus braucht der direkte Weg sieben gutgeschriebene Punkte. | Welche Quellen sind noch erreichbar und kann die Korp reagieren? |
| Kartenrollen und Kombinationen | N.E.T.O. kann Mantis, Fixer-at-Large anbieten. Diese Suchkarte kann den einzigen Militech MRAM Chip erreichen. N.E.T.O. selbst kann keine Hardware nehmen. | Aktivieren, ziehen oder eine andere Aktion wählen und nach Aufdeckung die Auswahl neu bewerten. |
| Kosten und Risiken | Sieben Treffer kosten allein 35 Credits. Jeder verursacht zwei unverhinderbare Hirnschaden. Der Chip erhöht das Handlimit um drei. | Aktuelle Kosten, Hand, Überleben, Zeitpunkt und Finanzierung prüfen. |
| Ersatz und konkurrierende Aufgaben | Eine Suchkarte kann je nach Bedarf Chip, Einkommen oder Treffer beschaffen. Ein Einsatz deckt nur eine dieser Aufgaben. | Fehlenden Bestandteil bestimmen und den tatsächlichen Verbrauch einplanen. |

Für die Korp kann die Analyse etwa zeigen, welche Quellen Marker
bereitstellen, welche Partner sie nutzen und welche Verwendungen
denselben Vorrat beanspruchen. Der Wertungsplan prüft die Frist,
die Verteidigung den Schutzbedarf und die Wirtschaft die verfügbaren
Mittel. Maestro vergleicht zugelassene Angebote der Korp. Die
[Rules Engine](../../../packages/engine/src/index.ts) bleibt für
legale Aktionen und ihre tatsächliche Wirkung zuständig.

### Grenzen der Übergabe

- **Aus der Liste** kommen belegte Verwendungen, Mengen, Voraussetzungen,
  feste Kosten, bedingte Erträge, Ersatz und Zielkonflikte. Quellen und
  Grenzen der Zuordnung bleiben nachvollziehbar. Fehlende Zuordnung
  bedeutet unbekannt. Eine Rolle allein begründet weder Vorrang noch Bonus.
- **Aus der aktuellen Stellung** kommen bekannte Kartenorte, verbleibende
  Exemplare, laufende Preise, Ziele, Fristen, Reaktionen und Reserven.
  Das zuständige Planmodul ermittelt sie aus zulässiger Sicht neu. Die
  Deckanalyse speichert weder aktive Ziele noch laufende Zugbindungen.
- **Bindung beim Spielstart.** Nur die vollständige serverseitig gebundene
  eigene Liste verwenden. Identität, Mengen, Format, tatsächlichen
  Matchpool, Regelkontext sowie Karten-, Hint- und Analysestand beachten.
  Standardliste und inhaltlich gleiche eigene Liste erhalten denselben
  Kartenbefund. Gebundene Taktiken und Playbooks separat ausweisen.
- **Bei einer späteren Anbindung** statische Fakten höchstens einmal je
  Laufzeit und gültiger Bindung berechnen. Bei geänderter Bindung neu
  bestimmen. Aufrufe im [Eingabeauftrag](../../../packages/ai/src/runtime/ai-decision-input-job.ts)
  und bei betroffenen [Maestro-Folgestellungen](../../../packages/ai/src/runtime/maestro-forecast.ts)
  zählen. Kein globaler Speicher privater Listen. Fehlende Voraussetzungen
  ausdrücklich ausweisen.
- **Sicht und Autorität.** Keine fremde Liste, unbekannte Stapelreihenfolge,
  Clientauswertung, Anleitung, Warnung oder KI-Bewertung als Entscheidungsgrund.
  Die KI erhält nur die für ihre Frage erforderliche Auskunft. Ihre Wahl
  bleibt im bestehenden Plan. Karten-Hint, Profil und Rolle dürfen
  dieselbe Wirkung zusammen nur einmal beitragen.

## FB-09 · Fehlendes Deckwissen bestimmen

Das [Ergebnisblatt mit Gegenproben](first-blood-fb-09.md) beantwortet
die ersten Prüffragen. Das folgende Vorgehen gilt auch bei weiterem Bedarf.

**Arbeitsfrage.** Was müsste ein bestimmter Plan über die eigene Liste
wissen, das ihm heute fehlt? Zuerst den Weg eines Merkmals von der
Quelle bis zum tatsächlichen Zugriff des Plans verfolgen. Eine Lücke
in der Anzeige und eine fehlende freie Wahl sind dafür jeweils kein
ausreichender Nachweis.

1. Die [Quellen und bisherigen Nutzer aus FB-01](first-blood/referenzfaelle.md#wer-die-bisherigen-berechnungen-verwendet)
   mit Kartenfakten, Rollen, Bedingungen und Alternativen aus FB-03
   abgleichen. Je Frage dieselbe fachliche Auskunft nur einmal erfassen.
2. An einer konkreten Standardliste und einer passenden eigenen Liste
   prüfen, welche Information der Plan heute erhält und verwendet.
   Bei einer Kopie entfallende Sonderpräferenzen gesondert benennen.
3. Eine einzelne Eigenschaft variieren. Beispielsweise den einzigen
   passenden Partner ersetzen. Daneben bei unveränderter Liste nur die
   aktuelle Verfügbarkeit ändern. Nur im ersten Fall darf sich der
   statische Befund ändern.
4. Je Frage den Befund und die Konsequenz festhalten. Erst daraus ergibt
   sich, ob FB-10 oder FB-11 einen sinnvollen Beitrag leisten kann.

| Befund | Konsequenz |
| --- | --- |
| Der Plan nutzt die Information bereits. | Quelle erhalten, zusätzliche Berechnung entfällt. |
| Die Analyse kennt das Merkmal, der Plan erhält es nicht. | Übergabe an einen konkreten Nutzer in FB-10 oder FB-11 prüfen. |
| Die belegbare Eigenschaft der Liste fehlt auch in der Analyse. | Kleinste Ergänzung aus vorhandenen Kartenfakten mit positiver und negativer Gegenprobe beschreiben. |
| Der Plan erhält die Information, nutzt sie aber nicht oder lässt die Wahl nicht zu. | Zuständigen KI-Plan und erste Lücke benennen. Die Frage zur Verwendung dort übergeben. |
| Die Antwort hängt von aktuellem Angebot, Finanzierung, Vorschau oder Erinnerung ab. | Bei Engine oder KI einordnen. Kein zusätzliches Deckmerkmal ableiten. |
| Der Beleg reicht nicht aus. | Unbekannt lassen und die kleinste entscheidende Gegenprobe nennen. |

**Ergebnisblatt.** Je Frage eine Zeile mit Seite und Profil, Listen- und
Regelbindung, Merkmal, Quelle, bisheriger Berechnung, tatsächlichem
Leser und Fundstelle, erwarteter Verwendung, Gegenprobe, Ergebnis und
Zuständigkeit. Ein vorgeschlagener Nutzer ist als solcher zu kennzeichnen.
Die Übergabe benennt pro Information genau eine zuständige Quelle,
alle betroffenen Leser und die noch offene Entscheidung. Meister verweist bei
derselben Frage auf diesen Befund. Die Abnahme von FB-09
verlangt keine Änderung am Spielverhalten.

### Erste Prüffragen

- **Runner.** Erkennt der zuständige Plan den indirekten Zugang zum
  Chip und den konkurrierenden Verbrauch der Suchkarte? Den
  [möglichen Restbestand](../../../packages/ai/src/runner/hand-development/stack-supply.ts)
  von der Funktion als Ersatz unterscheiden. Dieselbe Karte in Hand,
  Spiel oder Ablage ändert ihre aktuelle Verfügbarkeit.
- **Korp.** Was liefern [Kartenkombinationen](../../../packages/ai/src/simulation/corp-deck-combinations.ts),
  [Playbook](../../../packages/ai/src/corp-deck-playbook.ts) und
  [Strategiekontext](../../../packages/ai/src/plans/corp-strategy-context.ts)
  bereits über Partner, Ersatz und gemeinsam verbrauchte Marker?
  Fehlenden Listenbestand und fehlende Bewertungsmöglichkeit trennen.
  Für die Bestandsaufnahme ist kein Ausbau der Vorschau erforderlich.

## FB-10 · Zusätzliches Deckwissen beim Runner

Der [Befund zur indirekten Suche](first-blood-fb-10.md) erfüllt den
folgenden Auftrag bis zur fehlenden Erwerbsfolge.

Nur eine in FB-09 begründete Auskunft für einen benannten Runner-Plan
bereitstellen. Als Entwicklungsfälle eignen sich die sechs TRQ-13/14-
und die beiden TRQ-17-Listen. Mit einer passenden eigenen Liste und
einer Gegenprobe die Übertragbarkeit prüfen.

- Bei N.E.T.O. mögliche Kartentypen, indirekte Suche, Kosten je
  genommener Karte und konkurrierende Aufgaben belegen. Die obersten
  vier Karten sind vor der Aktivierung unbekannt. Die
  [bestehende Gegenprobe](../../../packages/ai/src/runner/hand-development/filtered-stack-search.native.test.ts)
  zeigt einen Ausschluss ohne gebundene Erwerbsfolge. Eine erzwungene
  Aktivierung belegt keine freiwillige Beschaffung.
- Falls die Frage Poisoned Water Supply betrifft, die Voraussetzungen
  für zwei verschiedene Connections und ihren Verbrauch ausweisen.
  Die [Referenzfälle R3, R3a, R3b und R4](first-blood/referenzfaelle.md#runner--erwartungen)
  unterscheiden Ergänzung, Paarmangel und alternative Agendazugriffe.
  Ein Zurückmischen garantiert keinen Nachzug.

**Abnahme.** Am Eingang des benannten Plans die Auskunft für Listen
mit und ohne Partner vergleichen. Bei identischer Liste und verändertem
Kartenort muss der statische Anteil gleich bleiben. Der tatsächliche
Zugriff des Plans ist getrennt von der bloßen Bereitstellung zu belegen.
Die [Runner-Pläne](../ai/runner-plan-contracts.md) entscheiden, ob der
Runner einen Credit beschafft, eine Karte nimmt, hält oder ausspielt.
Fehlt dort eine Folge, endet die Prüfung an dieser Stelle mit einem
Übergabebefund. Eine neue Finanzierung, Suchroute oder Priorität gehört
in einen eigenen KI-Auftrag.

## FB-11 · Zusätzliches Deckwissen bei der Korp

Mit [Meister](../ai/projekt-meister.md#zusammenarbeit-mit-first-blood)
für jede Frage eine Quelle und die betroffenen Leser festlegen.
Oldboy und Maestro getrennt ausweisen. Benötigen beide dieselbe
Eigenschaft, verwenden sie dieselbe Auskunft. Der Einsatz in einer
Stellungsprognose und die Wirkung bei freier Wahl sind zwei verschiedene
Nachweise. Modellentwicklung und Training gehören zu Meister.

**Vapor Ops bleibt als Entscheidungsvergleich zurückgestellt.** Eine
Quelle mit zwei Markern hat zwei mögliche Verwendungen. Die Deckanalyse
darf den Vorrat nur einmal zählen. Die [Vorprüfung](first-blood-fb-07.md#korp)
belegt bei Maestro eine zugelassene Option, keine Vergleichswerte und
eine Grenze der Folgeabfrage. Die Risikoprojektion für die Auszahlung
liegt bereits vor. Der ausgeführte Transfer belegt keinen Wertvergleich.

**Abnahme.** Listen mit und ohne geeigneten Ersatz unterscheiden.
Aktuelle Zahlungsfähigkeit, Schutzbedarf und Frist dürfen den
Listenbefund nicht verändern. Für einen Nachweis der Wirkung auf die
Wahl muss [Maestro zwei Verwendungen derselben Marker tatsächlich bewerten](../ai/projekt-meister.md#vapor-ops-als-referenzfall-für-die-vorschau).
Diesen Nachweis aus Meister wiederverwenden. First Blood baut weder
die Vorschau aus noch verändert es die Zulassung oder den Vorrang.

## Zuständigkeit für die mehrzügige Planung

Die bisherigen Nummern FB-12 und FB-13 bleiben zur Zuordnung der
früheren Vorschläge erhalten. Beide entfallen als Arbeitspakete von
First Blood. Die [Zug- und Kampagnenplanung](../ai/turn-campaign-planner.md#4-fortsetzungswert-mehrzügiger-kampagnen)
ist die gemeinsame Grundlage. Die folgenden Fragen sind Übergaben,
keine gestarteten Vorhaben.

| Fachbereich | Auskunft von First Blood | Verantwortung der KI |
| --- | --- | --- |
| Runner, ehemals FB-12 | Ein Run kostet installierte Top Runners’ Conferences. Die Liste enthält weitere mögliche Einkommensquellen. | Die Runner-Planung bewertet Auszahlungen, Dringlichkeit eines Runs, Finanzierung, Reserve und Wechsel zum Abschluss. |
| Korp, ehemals FB-13 | Markerquellen, Wertungspartner und alternative Verwendungen des Vorrats. | Korp-Planmodule und Meister prüfen Wertungsfenster, Schutz, Fortsetzung oder freiwillige Umwidmung nach dem Runner-Zug. |

Maestro entscheidet derzeit nur für die Korp. Die Runner-Fragen bleiben
bei der Runner-KI. Ein späterer Speicherbedarf ist dort bzw. bei der
Korp durch freie Entscheidungen vor und nach dem Gegnerzug und den
Vergleich mit Neuberechnung in derselben Folgestellung zu begründen.
Die [Prüfaufträge in Meister](../ai/projekt-meister.md#prüfaufträge-zu-first-blood)
regeln die Abstimmung. First Blood führt keinen zweiten Planspeicher.

## FB-14 · Abnahme und Übergabe

Die [Einzelabnahme des Sofortsiegs](first-blood-fb-08-fb-14.md) und
die [Abnahme des Deckwissens](first-blood-fb-14-deckwissen.md) haben
unterschiedliche Reichweiten. Je Merkmal und betroffenem Leser drei
Fragen getrennt beantworten.

| Frage | Erforderlicher Nachweis | Zulässiges Urteil |
| --- | --- | --- |
| Stimmt die Information? | Kartenbeleg, Listenbindung, passender Gegenfall und unabhängige eigene Liste. Gleiche inhaltliche Listen ergeben dieselbe Auskunft. | Fachlich bestätigt, falsch oder offen |
| Kann die KI sie nutzen? | Tatsächlicher Zugriff des benannten Plans in passender Situation. Unbekannte oder veraltete Bindungen ergeben keine Zusage. | Verwendet, nur verfügbar, bereits abgedeckt oder nicht erreichbar |
| Was verbessert sie? | Dieselbe konkrete Frage mit und ohne die zusätzliche Auskunft vergleichen. Für eine behauptete Spielverbesserung die freie Wahl bis zur Wirkung nachweisen. | Zusatznutzen belegt, kein Zusatznutzen im geprüften Fall, nachteilig oder offen |

### Vergleich für zusätzliches Deckwissen

Zwei eigene Listen verwenden. Nur A enthält passenden Ersatz außerhalb
der Hand. Sichtbare Lage, Mittel, aktuelle Angebote und Zufallsbedingungen
bis auf die untersuchte Variation konstant halten. Geänderte Karten und
Folgen für Profile, Playbooks und Präferenzen ausweisen. Gleiche eigene
Sicht bei vertauschten gegnerischen Geheimnissen und verdeckten
Stapelreihenfolgen muss zu gleichen Auskünften führen.

Die zuständige KI untersucht die Wirkung auf die Wahl. FB-14 übernimmt
die Messung mit Stand, Profil und Gegenprobe. Liegt bereits ein passender
Nachweis aus Meister oder der Runner-Planung vor, genügt der Verweis.

Für einen gesondert beauftragten Vergleich in der spielenden KI je Liste
das heutige Verfahren und dasselbe Verfahren mit genau einem zusätzlichen
Merkmal gegenüberstellen. Braucht es einen neuen Leser, zusätzlich den
neuen Weg ohne das Merkmal messen. Das ergibt vier bzw. sechs
Beobachtungen. Zuerst innerhalb jeder Liste, dann zwischen A und B
vergleichen. Planverfahren, Gewichte, Suchbudget, Horizont und Speicher
bleiben gleich. Der abgenommene Sofortsieg gilt in allen Varianten.
Eine Änderung allein durch den neuen Leser gesondert ausweisen.

Bei freier Wahl Eingabe, erste Abweichung, Plan, Schritt, Route,
Ausführung und tatsächliche Wirkung verfolgen. Kontrollierte Folgen
und Wiederholungen getrennt zählen. Verbesserte, unveränderte,
verschlechterte und ungeklärte Entscheidungen mit Bezugsmenge nennen.
Für jeden Verlauf den eigenen StateHash im Replay bestätigen. Bei
Sichtfehlern, unklaren Abbrüchen oder Replay-Abweichungen die Übernahme
zurückstellen. Ein offengelegter Fall dient künftig der Regression.
Nach Korrekturen die unabhängige Übertragung an einem frischen Fall prüfen.

### Abschluss der Phase

Für jede untersuchte Frage festhalten, welche Auskunft übernommen
werden sollte, was bereits genügt, welche bisherige Berechnung noch
gebraucht wird und was offen oder an ein anderes Projekt übergeben ist.
Auch ein begründeter Verzicht schließt eine Frage ab. Ein fehlender
Wirkungsnachweis bleibt offen, selbst wenn die Information korrekt
bereitsteht. Ausgelassene Zweige ausdrücklich benennen.

Die [KI-Unterstützung](first-blood-fb-04.md#was-als-nachweis-zählt)
für Aufbau, Übergang, Abschluss und Ausweichen getrennt behandeln.
Vor Änderungen an [KI-Hinweisen](first-blood/deckauswahl.md) Belege an die
wirksame Softwarefassung binden. Eine produktive Umstellung benötigt
einen eigenen Auftrag. [Phase 3](first-blood/first-blood.md#nachweise-und-weiterentwicklung)
beginnt erst, wenn alle betroffenen Leser umgestellt sind und die
Übernahme ihrer bisherigen Aufgaben nachgewiesen ist.

## Abgeschlossener erster Abschnitt

Die [Reviewentscheidungen](first-blood-phase-2-review.md) und der
[ursprüngliche Auftrag](first-blood-phase-2-start.md) dokumentieren
den Einstieg nach Fassung 2. Die Versuchsergebnisse und ihre Grenzen
bleiben erhalten. Die damalige Planfassung ist im Git-Stand
`644be6a61c` unter demselben Dateipfad abrufbar.

### FB-07 · Ursache und Vergleichsfälle

[FB-07](first-blood-fb-07.md) lokalisierte das fehlende Abschlusssignal
beim Runner und die technische Grenze von Maestros Vergleich unabhängig
voneinander. Der vorab gebundene Fall `R07-U1` ist nach seiner
Auswertung ein Regressionsfall.

### FB-08 · Runner gewinnt jetzt

[FB-08 und die erste Einzelabnahme in FB-14](first-blood-fb-08-fb-14.md)
sind in `main` integriert. Der Runner gewann alle vier offenen
Gewinnfälle sowie beide Gewinnfälle der getrennten eigenen Liste.
Das sind drei Stellungen auf je zwei Stufen. Die Gegenproben belegen
das Überleben bis zum ersten Zugriff. Der Befund gilt für den bereits
bezahlbaren Abschluss. Aufbau, Finanzierung und allgemeine Spielstärke
bleiben offen. Die Grenzen bei unbekannten Installationen und negativem
projiziertem Handlimit sind im Abnahmebericht festgehalten.
