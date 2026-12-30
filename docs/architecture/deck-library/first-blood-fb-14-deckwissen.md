# First Blood · FB-14 · Abnahme des Deckwissens

> Historische Unterlage. Für den aktuellen Stand und alle weiteren Arbeiten gilt die [Projektseite First Blood](first-blood/first-blood.md).

27.12.2026 · [Arbeitsplan, Fassung 3](projekt-first-blood-phase-2.md#fb-14--abnahme-und-übergabe) · [Erste Einzelabnahme des Sofortsiegs](first-blood-fb-08-fb-14.md) · [Meister](../ai/projekt-meister.md#vapor-ops-als-referenzfall-für-die-vorschau)

**Die Bestandsaufnahme und der lesende Versuch sind abgeschlossen.**
Für die indirekte Suche bleibt die Auskunft aus FB-10 im privaten Versuch
erhalten. Der Runner kann unterscheiden, ob trotz eines abgeworfenen
Chips noch ein zweiter im Stapel sein könnte. Ihm fehlt weiterhin eine
Erwerbsfolge. Bei der Korp reichen für Vapor Ops die vorhandenen
Listeninformationen. Keine der beiden Untersuchungen belegt eine bessere
freie Wahl durch zusätzliches Deckwissen.

## Abnahme je Frage

Die [Quellen und Aufrufpfade aus FB-09](first-blood-fb-09.md) und die
[Messung des Zugriffs aus FB-10](first-blood-fb-10.md) gelten zusammen
mit den neuen Gegenproben. „Verwendet“ bezeichnet hier den Zugriff für
die genannte Aufgabe. Eine Wirkung auf die Wahl braucht einen eigenen Beleg.

| Auskunft und Leser | Fachliche Qualität | Nutzung | Zusatznutzen und Entscheidung |
| --- | --- | --- | --- |
| Runner · möglicher Weg über N.E.T.O. und Mantis zum Handlimit, konkurrierende Ziele einer Suche | Bestätigt für den untersuchten direkten Publicity-Weg. Eine Suche holt eine Karte. | Im Versuch von der [Handentwicklung](../../../packages/ai/src/runner/hand-development/hand-limit-access.ts) verwendet. Die normale Wahl erhält diese Auskunft nicht. | Richtiges Zuordnen der Ziele belegt. Spielnutzen offen. Die [Ableitung aus FB-03](../../../packages/ai/src/first-blood-hand-limit.ts) für die Untersuchung erhalten. |
| Runner · möglicher Ersatz bei einem Chip im Heap | Bestätigt. Nur A hat ein zweites Exemplar. | Der Versuch verwendet die vorhandene [Bestandsberechnung](../../../packages/ai/src/runner/hand-development/stack-supply.ts). | Bereits abgedeckt. Keine zweite Zählung einführen. Der Ort allein beantwortet die Frage nach einer sinnvollen Beschaffung nicht. |
| Runner · Aktivierung und spätere Zielwahl | Die Aktivierung ist legal. Erst die Engine zeigt die auswählbaren Karten. | Die Information erreicht die Zulassung zu spät. In den 15 geöffneten Fenstern aus FB-10 war der Aufbauplan nicht erreichbar. | Offen. [Runner-Planung](first-blood-fb-10.md#übergabe-an-die-runner-planung) prüft Bedarf und Folge vor der Auswahl. |
| Oldboy · Transferquelle und kurze Agenda | Bestätigt für beide Listen. Die Reservekopie erhöht die Zahl der Quellen, der aktuelle Vorrat bleibt zwei. | [Playbook](../../../packages/ai/src/corp-deck-playbook.ts#L214) und [Wertungsplan](../../../packages/ai/src/corp/score/corp-counter-bank-score-plan.ts#L405) decken die Eignung bereits ab. Kein Nachweis einer Abwägung nach Zahl der Reservekopien. | Keine weitere Berechnung in FB-11. Der Nutzen der Reserve für die Wahl bleibt offen. |
| Maestro · Partner, Bestand und Handdeckung | Bestätigt. Die Paarung mit Corporate War und die Gruppen für Liste und HQ stimmen. | Gleiches Playbook wie Oldboy. Im [Strategiekontext](../../../packages/ai/src/plans/corp-strategy-context.ts#L45) sind die Paare und Mengen verfügbar. Die Bewertung konkurrierender Nutzungen blieb unerreichbar. | Keine weitere Berechnung in FB-11. [Meister](../ai/projekt-meister.md#vapor-ops-als-referenzfall-für-die-vorschau) verantwortet Zulassung, Vorschau und Vergleich. |
| Oldboy und Maestro · gemeinsam verbrauchte Marker | Bestätigt. Zwei übertragene Marker hinterlassen null an der Quelle. Eine Auszahlung würde einen davon verbrauchen. | Beide führten dieselbe gebundene Übertragung aus. Die [Reservierung je Instanz](../../../packages/ai/src/plans/tactical-plan-corp-score-conversion.ts#L1272) bleibt erforderlich. | Ausführung belegt. Ob Auszahlung oder Transfer günstiger ist, bleibt offen. Eine zweite Karte ist kein zusätzlicher Marker auf der ersten. |

## Eigene Listen und Gegenproben

Geprüft an `e93ab7ac1394742f8f28ba2e0333cd0d78217177`. Vier neue
eigene Listen mit je 45 Karten wurden serverseitig gebunden. Innerhalb
jedes Paars unterscheiden sie sich um genau eine Karte. Alle verwenden
Unlimited, sieben Agendapunkte und `modern_open`. Die Paare sind neue
Prüffälle außerhalb der Standardlisten und der FB-09-Kopien. Es gab
keinen verblindeten Fremdtest. Nach Offenlegung dienen sie der Regression.

| Paar | Liste A mit Ersatz | Liste B ohne Ersatz | Gemeinsame Ausgangslage |
| --- | --- | --- | --- |
| Runner gegen Express Shutdown · `originalset_proteus` | `870abb6a` · zwei Chips, zehn Loan from Chiba | `4d69df3a` · ein Chip, elf Loan from Chiba | Ein Chip im Heap, N.E.T.O. installiert, vier Mantis in der Liste, Faked Hit auf der Hand, drei Klicks und acht Credits |
| Korp gegen TRQ 14 Fixer · `originalset_classic_proteus` | `c50e39f5` · zwei Vapor Ops, drei Accounts Receivable | `02d0e905` · eine Vapor Ops, vier Accounts Receivable | Eine aktive Vapor Ops mit zwei Markern, Corporate War ohne Marker, leeres HQ, zwei Klicks und sechs Credits |

Die Sicht der handelnden Seite und die aktuellen Angebote einschließlich
der Risikoprojektionen stimmten innerhalb der Paare bis auf den eigenen
Deckhash überein. Die eigene Liste und ihre abgeleiteten Profile dürfen
sich unterscheiden. Die Zufallsbedingungen blieben gleich. Keine Liste
hat eine gebundene Sonderpräferenz. Bei der Korp blieb das automatische
Playbook bis auf die Zahl der Transferquellen gleich.

- **Runner.** Die aktive Absicht blieb `runner.neutral`. Der Wert für
  `runner.rig_first` lag bei 39 in A und 34 in B. Beide Listen erlauben
  den indirekten Weg im statischen Befund. Der Aufbauplan erkannte nur
  in A einen möglichen Chip im Stapel. Das aktuelle Angebot von N.E.T.O.
  blieb in beiden Fällen ohne gebundene Erwerbsfolge ausgeschlossen.
  `runner.pressure_central` eröffnete jeweils einen Run auf F&E.
- **Korp.** Fast Advance blieb die aktive Strategie. Der Wert für
  `corp.asset_economy` lag bei 21 in A und 17 in B. Beide Listen
  enthalten drei Corporate War. Das HQ enthält in beiden Fällen
  keine Transferquelle. Chicago Branch kann Marker platzieren,
  übernimmt aber keine Übertragung. Die Paarung, der Listenbestand und
  das Playbook blieben auch bei jeweils einzeln veränderten Bedingungen
  gleich. Geprüft wurden null statt sechs Credits, ein statt zwei Klicks
  und eine zusätzlich aktivierte Data Wall vor dem Agenda-Fort.
  Diese zwölf Kontextprüfungen liefen ohne Wahl. Die separat abgefragten
  Kontexte belegen keinen Maestro-Aufruf durch Oldboy.

## Freie Entscheidungen und Grenzen

| Profil | Grundfälle A und B | Tatsächliche Folge | Zustandshash A / B |
| --- | --- | --- | --- |
| `runner-ai-v0.9-hard` | 2 | Run auf F&E begonnen, zwei Klicks übrig | `04d7bce3` / `ce2cb486` |
| `corp-ai-v0.9-hard` | 2 | Transfer und gebundene Auswahl, danach 0 / 2 Marker auf Quelle / Agenda | `4cf10fc7` / `a96267cf` |
| `corp-maestro-v0.1-hard` | 2 | Gleiche Wirkung wie Oldboy. Jeweils nur eine Option, `priority`, `values = null` | `4cf10fc7` / `a96267cf` |

Bei beiden Runner-Grundfällen blieb die vollständige Entscheidung mit
eingeschalteter Beobachtung gleich. Damit sind für den Einfluss der
Beobachtung 0 verbessert, 2 unverändert, 0 verschlechtert und 0 ungeklärt.
Die Beobachtung greift nicht in die Bewertung ein. Für den **Spielnutzen
zusätzlichen Wissens** sind alle sechs Grundfälle ungeklärt. Es gab keine
Variante mit geänderter Bewertungslogik. Insbesondere zählt der gewählte
Transfer nicht als Vergleich mit der ebenfalls legalen Auszahlung.

Je Grundfall wurden die verdeckte eigene Stapelreihenfolge und getrennt
davon eine verdeckte gegnerische Handkarte gegen eine andere Karte des
gegnerischen Stapels getauscht. In allen zwölf Kontrollen blieben
KI-Eingaben, Beobachtungen und Entscheidungen identisch. Bei Maestro
stimmten auch die tatsächlich abgerufenen Kontexte und Vergleichsdaten
überein. Die Hashes werden jeweils gegen den eigenen Verlauf geprüft.

Vier weitere Abschlusskontrollen verwendeten nur Faked Hit auf der Hand,
fünf Credits und einen Klick. Auf beiden Listen gewann der Runner bei
sechs Punkten mit dem siebten Punkt. Bei fünf begann er einen Run auf
F&E. Die zehn Runner-Wiederholungen mit Beobachtung ergaben dieselben
Entscheidungen und Wirkungen. Alle **44 Replay-Prüfungen** bestanden.
Sie umfassen 22 Anfangsentscheidungen, zwölf gebundene Korp-Fortsetzungen
und zehn Wiederholungen. Keine der Kontrollen erhöht die Zahl der sechs
Grundfälle. Die Prüfung endet beim Runbeginn bzw. nach der Übertragung.

## Was offen bleibt

| Fähigkeit gemäß [FB-04](first-blood-fb-04.md#was-als-nachweis-zählt) | Runner | Korp |
| --- | --- | --- |
| Aufbau | Kein freiwilliger Erwerb über eine Zuggrenze belegt. | Die Bank war bereits installiert und gefüllt. Aufbau offen. |
| Übergang | Kein Wechsel von Beschaffung zum Abschluss belegt. | Die vorbereitete Übertragung gelang. Der Wechsel zur tatsächlichen Wertung bleibt offen. |
| Abschluss | Bezahlbarer Sofortsieg im Umfang der [ersten Abnahme](first-blood-fb-08-fb-14.md#einzelurteil-und-grenzen) bestätigt. | Keine Wertung und kein Sieg aus dieser Folge geprüft. |
| Ausweichen | Der Runner vermied in der Gegenprobe den tödlichen Treffer. Kein Wechsel des gesamten Siegwegs belegt. | Kein bewerteter Wechsel zwischen Transfer und Auszahlung belegt. |

Der frühere [Warnhinweis für Fixer](first-blood/deckauswahl.md) gehört zum
damaligen Softwarestand. Die [Versionsprüfung](../../../apps/web/lib/first-blood-build.ts)
lieferte für den geprüften Worktree keine freigegebene Revision. Die
neuen Fälle ändern weder die Anzeige noch die Nachweisdaten. Aus der
engen Abnahme folgt keine allgemeine Aussage über die Spielstärke.

Für diesen Umfang entfallen FB-11 als zusätzliche Listenberechnung und
die früheren FB-12/13 als First-Blood-Aufträge. Finanzierung, andere
Siegwege wie Poisoned Water Supply, längerfristige Reserven, Änderungen
an Maestros Vorschau und Training blieben außen vor. Die bisherigen
Profile, Absichten, Such- und Wertungsfunktionen bleiben in Gebrauch.
Die Voraussetzungen für [Phase 3](first-blood/first-blood.md#nachweise-und-weiterentwicklung)
sind damit noch nicht erfüllt.

Die lokalen Messdaten liegen unter
`docs/Berichte/Projekt-First-Blood/FB-14/e93ab7ac13/` im Hauptcheckout.
Die Anleitung und `final-verified.json` enthalten die Wiederholung,
Prüfsummen, Profilbindungen, Aktions- und Schritt-IDs sowie die
Zustandshashes. SHA-256 der Prüfliste ist
`e3c433c356687827559369a40f3f2adcea36d73729abf5df2fe3e58bca4d2ea0`.
