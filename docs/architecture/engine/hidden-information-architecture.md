# Verdeckte Spielinformationen

Stand: 2026-12-27

NETGRID ist ein Spiel mit verdeckten Informationen. Dieses Dokument legt fest,
welche Angaben die Engine veröffentlicht, wie öffentliche Bezeichner entstehen
und verfallen und welche Schicht dafür verantwortlich ist.

## Leitsatz

Zwei Stellungen, die ein Spieler nach den Regeln nicht unterscheiden kann,
erzeugen für ihn dieselbe Ausgabe. Das gilt für jede Angabe: Ansicht, Angebote,
Kennungen, Beschriftungen, Prüfsummen, Fehlermeldungen und Ereignisse.

Es genügt nicht, Titel und Definition einer verdeckten Karte auszulassen. Auch
ein Wert, der aus der Karte berechnet ist, verrät sie. Kartenkennungen und
Deckinhalte haben einen kleinen, bekannten Wertebereich. Ein Hash darüber lässt
sich durch Ausprobieren umkehren und ist deshalb keine Verschleierung.

Ein Reaktionsfenster nach bezahltem Icebreaker-Einsatz ist sichtbar. Solange
die Korp die reagierende Karte nicht aufdeckt, bleiben auch die technischen
Felder `hiddenZoneAction` und `abilityId` bei Öffnung und Verzicht neutral.
Die konkrete Entscheidung mit Quelle und Rez-Option gehört ausschließlich
in das Angebot der Korp. Erst das tatsächliche Rez benennt die Karte öffentlich.

Die Diagnose `aiDecisionDebug` im gespeicherten Serverereignis gehört nur
in die berechtigte Analyse. In der Chronik von Spielenden, beim Wiedereinstieg
und im öffentlichen Ereignis von `ai-advance` fehlt sie. Der Einzelschritt
verwendet dasselbe projizierte Ereignis wie die anfragende Seite. Die
öffentliche KI-Erklärung und der Grundcode bleiben erhalten.

## Fünf Arten von Wissen

| Wissen                      | Beispiel                                                           | Träger                                          |
| --------------------------- | ------------------------------------------------------------------ | ----------------------------------------------- |
| Vollständiger Zustand       | Reihenfolge von R&D, Definition jeder Karte, Seed, StateHash       | `GameState`, privates Journal, Speicher, Replay |
| Wissen eines Spielers       | eigene Hand, vom Runner angesehene Karte                           | `PlayerView` und `privatePayload` dieser Seite  |
| Öffentliches Wissen         | offene Karte, Creditstand, „eine Karte liegt verdeckt in Remote 1“ | `publicPayload`, beide Ansichten                |
| Öffentliche Wiedererkennung | „dieselbe verdeckte Karte wie vorhin“                              | `PublicInstallationRef`                         |
| Eigene Schlussfolgerung     | „vermutlich eine Agenda“                                           | Mensch, `BeliefState` der KI                    |

## Was intern bleibt

- Die physische `CardInstanceId` jeder gegnerischen Karte, auch nach einer Aufdeckung.
- `stateHashAfter` und jeder andere Wert über den vollständigen Zustand. Er
  umfasst Seed und verdeckte Karten. Engine, Speicher, Replay und die
  serverseitige Chronik verwenden ihn weiter. Der `finalStateHash` erscheint
  erst nach Partieende.
- Kennung und Hash des gegnerischen Decks. Ein Hash über eine bekannte
  Deckliste bestimmt das Deck. Den Namen zeigt der Server nur bei KI-Gegnern.
- Der Seed. Die KI erhält nur `aiVariationKey(seed)`.

## Persistierte Quellen privater Karteneinsichten

Die Engine bindet Runner-Einsichten beim Öffnen über
`ChoiceRequest.runnerPrivateLookOrigin` an die tatsächlich autorisierte Quelle.
Der diskriminierte Vertrag unterscheidet die fortbestehende Installation,
die bereits vom Kostenowner bezahlte Selbstentsorgung und definitionsgebundene
gemeinsame Viruswirkungen. Run-Fortsetzungen sind zusätzlich an ihre Run-ID gebunden.
`game/hidden-zone/private-look-source.ts` prüft diese Bindung beim Abschluss
erneut. Eine entfernte oder erneut installierte Quelle ersetzt keine alte
Installation. Eine Karte im Heap genügt ohne den beim Öffnen bestätigten
Selbstentsorgungsbeleg nicht als Quelle.

Der Beleg bleibt ausschließlich im Engine-Zustand. Spieleransichten und
nummerierte Angebote erhalten ihn nicht. Replay und Wiederaufnahme aus einer
offenen Choice verwenden denselben persistierten Vertrag; sie suchen keine
früheren Ereignisse nach einem vermeintlichen Zahlungsbeleg ab. Fehlende oder
veraltete Bindungen lassen die Aktion ohne Zustandsänderung scheitern.
Die getrennte Corp-Einsicht in den Runner-Grip behält ihren Operationsbeleg.

Öffentliche Einzelkartenreferenzen in normalisierten Ereignissen werden sowohl
auf oberster Ebene als auch in `targets` von `game/events/public-card-bindings.ts`
gebunden. Beide Ebenen verwenden dieselbe Feldliste und denselben Beleg des
Übergangs. Nur die Eigentümerprojektion stellt die eigene physische Kennung
wieder her; sonstige Metadaten bleiben erhalten.

## Öffentliche Referenz einer Installation

Jeder Spieler sieht am Tisch, dass eine bestimmte verdeckte Karte noch dieselbe
ist. Dafür vergibt die Engine eine `PublicInstallationRef` im Format
`installed-position-v2:<Nummer>`. Einziger Besitzer ist
[`game/state/public-installation.ts`](../../../packages/engine/src/game/state/public-installation.ts).

| Vorgang                                         | Wirkung auf die Referenz                                                                                                                                             |
| ----------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Karte wird installiert                          | Am Ende des Übergangs erhält sie die nächste freie Nummer. Mehrere neue Karten folgen der sichtbaren Brettreihenfolge.                                               |
| Rez, Derez, Marker, Expose, Zugriff ohne Folgen | bleibt                                                                                                                                                               |
| Offen ausgeführte Umordnung                     | bleibt, weil beide Spieler zusehen                                                                                                                                   |
| Karte verlässt die Installation                 | endet in `removeFromAllZones`; eine neue Installation erhält eine neue Nummer                                                                                        |
| Umordnung, bei der der Runner wegsieht          | endet für alle beteiligten verdeckten Karten (`concealInstallationOrder`). Eine einzelne verdeckte Karte bleibt durch Ausschluss erkennbar und behält ihre Referenz. |

Die Nummer sagt nur, wann eine Installation öffentlich entstand. Sie wird nie
aus Karte, Definition, früherer Zone oder Zufall berechnet und nicht neu
vergeben. Der Zähler gehört zum `GameState`. Undo und Replay erzeugen daher
dieselben Nummern.

Verdeckte Karten in Ansichten und Angeboten tragen weiterhin ihren aktuellen
Slot, zum Beispiel `hr1.r0`. Der Slot adressiert ein Ziel. Die
Installationsreferenz erkennt eine Karte wieder.

Bei der Wahl der Zugbeginnreihenfolge bleibt eine verzögert gewertete
Agenda im Fort. Der Runner kennt sie durch den Zugriff. Options-ID und
Wert verwenden denselben Slot, etwa `source_hr1.r1` und `hr1.r1`. Die
Engine löst den Slot nur unter den in diesem Fenster fälligen Agenden auf.

## Referenzen auf gegnerische Karten

Bei verschachtelten Speicherentscheidungen für eine zu installierende
Agenda verwenden die äußere Zielbindung und die kodierte Zugriffsroute
dieselbe sichtbare Referenz. Die Projektion unterscheidet vollständige
physische Kennungen einschließlich Kopiensuffixen. Eine kürzere fremde
Kennung darf keine eigene Karte umbenennen.

Öffnet eine Korp-Reaktion ein Zahlungsfenster des Runners, erhält allein
der Runner die Kennung seiner unterbrochenen Aktion. Die Engine schreibt
sie direkt in dessen privaten Ereignisteil. Die Projektion prüft Fenster
und Zustandsübergang und übernimmt keine Kennung aus dem Korp-Anteil.

Beim Zugriff auf HQ, F&E oder eine verdeckte Archivkarte bezeichnet `current-access` die
gerade bearbeitete Karte. Der Webclient ordnet die Anzeige der Ereignisnummer
oder der aktuellen Zustandsversion zu. Bei einer Einsicht bezeichnen
`inspection-1`, `inspection-2` usw. die Reihenfolge im Angebot. Eine reine
Aufdeckungsliste in der Auswahlquelle verwendet `revealed-1` usw. Diese Werte
sind bei jeder neuen Auswahl wiederverwendbar. Sie identifizieren keine Kopie.

Für eine angesehene, weiterhin verdeckt installierte Karte gilt die
Installationsnummer. Sie verbindet auch die Beobachtung eines ICE mit dem
späteren Rez-Ereignis. Auch offene Installationen beider Seiten tragen für den
Gegner diese Nummer. Eine Neuinstallation erhält eine neue Nummer. Identitäten,
offene Ablagen und Punktezonen verwenden Rollen und sichtbare Positionen.
Die Eigentümerseite behält ihre Kennungen, auch bei gestohlenen Agenden.
Zuschauer erhalten für beide Seiten öffentliche Referenzen. Ereignisse binden
die Referenzen beim Erzeugen, damit spätere Zonenwechsel die Chronik nicht ändern.

Die Projektion umfasst Quellen, Aktions- und Optionskennungen, Werte und
eingebettete Karten und Berechnungen. Der Browser antwortet mit den Nummern
des aktuellen Angebots. Die Engine ordnet Antworten der KI anhand der
projizierten Optionen derselben Zustandsversion zu und prüft die Auswahl
vor der Ausführung. Interne Zustände und Replay behalten die Kartenbindung.

Die öffentliche Wahlkennung zum ersten erlittenen Schaden bezeichnet
Zug, laufende Antwort und Zustandsversion. Die konkrete Apothekenkopie
ist separat im internen Auftrag und im eigenen Angebot des Runners gebunden.
Ihre Instanzkennung darf auch im öffentlichen Ergebnis einer bestätigten
oder abgelehnten Ziehung nicht erscheinen.

## Rechtmäßig erworbenes Wissen

Ein Spieler verliert nichts, was er regelgerecht erfahren hat. Zugriff und
Expose nennen die Karte in einem Ereignis an den berechtigten Spieler. Es
bindet die Beobachtung an die öffentliche Position. `BeliefState` und
Chronik lesen das Wissen von dort. Endet die Referenz, gehört das Wissen zu
keiner bestimmten verdeckten Karte mehr. Ein Ersatz erbt es nicht.

Bei einer erzwungenen Zufallswahl aus dem Grip am Zugbeginn bindet die
Engine die gewählte Definition an den öffentlichen Würfeleffekt. Beide
Spielenden erhalten diesen privaten Beleg im selben Ereignis. Die Korp
erfährt keine physische Kartenkennung und sieht keine weitere Handkarte.
Auch eine unbezahlbare oder unspielbare Karte wird gezeigt. Bei einer
unterbrochenen Installation bleibt der ursprüngliche Beleg erhalten.
Die Installation einer verdeckten Ressource bleibt verdeckt.

Tischansicht, gespeicherte öffentliche Ereignisse und öffentliche Replays
einschließlich Download enthalten nur den neutralen Effekt. Die Wahl der
Replay-Perspektive erteilt keine Teilnehmerrechte. Bei der
[Wiederverbindung](../maintenance/action-persistence-contract.md) liest
der Server nur die zum aktuellen Chronikfenster gehörenden privaten
Belege. Er bindet sie an das Ereignis und dessen Revision. Weder der
heutige Grip noch eine spätere Installation dienen zur Rekonstruktion.
Die [Serverproben](../../../apps/server/src/viacox-reveal.test.ts)
prüfen beide Seiten und die öffentlichen Ausgaben.

Bei einer vollständigen Suche in Stack oder F&E ist die Reihenfolge der
Optionen unabhängig von der Stapelreihenfolge. Das gilt auch für gesperrte
Optionen und gleiche Exemplare. Die Engine sortiert nur das Suchangebot.
Die tatsächliche Reihenfolge bleibt bis zur regelgerechten Veränderung erhalten.

Bei Effekten wie Mystery Box darf erst die Ausführung die obersten Karten
und die Zahl der Treffer offenlegen. Wenn ein Effekt die Einsicht oder
Neuordnung der obersten Karten erlaubt, bleibt ihre Reihenfolge sichtbar.

## Kartenkennungen je Partie

In Partien Mensch gegen Mensch ist der Seed geheim. Dort vergibt
[`card-instance-id.ts`](../../../packages/engine/src/game/state/card-instance-id.ts)
Rangnummern in einer mit dem Seed verschlüsselten Reihenfolge. Die Kennung einer
aufgedeckten Karte verrät weder Definition noch Zahl der Kopien. Die Vergabe
verbraucht keinen Spielzufall.

Partien gegen die KI, Simulationen und Szenarien verwenden einen angegebenen
Seed. Sie behalten den lesbaren Schlüssel aus Seite, Definition und Kopie. Auch
dort veröffentlicht die Engine keine Kennung einer verdeckten Karte.

## Verantwortung der Schichten

| Schicht | Aufgabe |
| --- | --- |
| Rules Engine | entscheidet als einzige, wer was weiß. Sie erzeugt Referenzen, Ansichten, Angebote und getrennte öffentliche und private Ereignisdaten. |
| `public-card-references.ts` und `concealed-references.ts` | ordnen gegnerischen Karten und allen Verweisen in der Sicht die jeweils erlaubte Referenz zu |
| `public-card-bindings.ts` | bindet Kartenverweise im Ereignis an die damals sichtbare Position oder eine ereignislokale Rolle |
| Server | liefert nur Projektionen der Engine. Ereignisse erkennt er an Nummer und `historyRevision`, nicht am StateHash. |
| Webclient | zeigt an, was er erhält, und leitet nichts aus Kennungen ab |
| KI | erhält dieselben Daten wie ein Mensch auf ihrer Seite. `BeliefState` zieht daraus Schlüsse. |
| Lokale Analyse | `testOnlyGameState`, Checkpoints und Debugansichten dürfen den ganzen Zustand lesen, liefern ihn aber nie an einen Spieler. |

Die Erzeuger verantworten den Inhalt der Ereignisse. Der zusätzliche Scan
nach verdeckten Kartenkennungen gehört ausschließlich zu den Tests.

## Ereignisse nach einem Undo

Eine bestätigte Rücknahme gibt Ereignisnummern wieder frei. Der Server erhöht
dabei `historyRevision` und vermerkt sie an jedem neuen Ereignis. Ereignisnummer
und Revision bestimmen ein Ereignis eindeutig. Chronik-Delta, Zuschauer und
bestätigte Anzeigen im Browser verwenden dieses Paar.

## Regeln für neue Karten und Mechaniken

1. Nenne im `publicPayload` eine verdeckte Karte nur über Server, Bereich,
   Position oder `installedPositionKey`. Private Ziele gehören in den
   `privatePayload` der berechtigten Seite.
2. Veröffentliche keinen aus einer verdeckten Karte berechneten Wert. Das gilt
   auch für Hash, Aktionskennung, Anzahl passender Ziele und Beschriftung.
3. Biete Ziele mit neutralem Text an. „Nicht trashen“ darf nicht nur dann anders
   heißen, wenn die Karte trashbar ist.
4. Verlässt eine Karte ihre Installation, benutze `removeFromAllZones`.
5. Ordnet eine Karte verdeckte Karten um, entscheide am Kartentext, ob der
   Gegner zusieht. Nur bei verdeckter Umordnung folgt `concealInstallationOrder`.
6. Ergänze einen Zwillingstest, wenn die Mechanik verdeckte Karten berührt.

## Interne Projektionen

Wenn eine interne Berechnung nur den Folgezustand braucht, genügt bei
`applyAction` die Option `publicEventsMode: "latest"`. Für Spielersichten
ohne Chronikbedarf gilt `publicEventLimit: 0`. So werden frühere Ereignisse
nicht bei jedem simulierten Schritt erneut projiziert und geprüft.
Das vollständige Ereignisprotokoll im Zustand bleibt für Replay und
Folgeentscheidungen erhalten.

Beim [direkten Agendaeinbau](../ai/corp-agenda-risk-projection.md#direkter-einbaunachweis-für-maestro)
prüft die Engine die bekannten Karten nach dem Einbau auch ohne vollständige
erste Brettansicht. [installationKnowledge](../../../packages/engine/src/game/view/corp-agenda-install-review.ts)
erfasst für die Corp beide Identitäten und Punktebereiche, HQ, Archiv,
die sichtbaren Installationen, die Runner-Ablage und die nach Sicht gefilterten
Sonderzonen. Die Archivwurzel bildet in dieser Kartenmenge den Ablagestapel
ab. Eine verdeckte Runner-Ressource bleibt unbekannt. Für gegnerische Karten
gelten dieselben öffentlichen Referenzen wie in der Spielersicht. Neu
bekannte Instanzen oder abweichende Kartendefinitionen beenden die Auskunft
an der Informationsgrenze. Das Kartenwissen bleibt innerhalb der Engine.
Bei Änderungen der Sichtregeln müssen die
[Vergleiche mit der vollständigen Sicht](../../../packages/engine/src/game/view/corp-agenda-install-review.test.ts)
für dieselben Zonen und verdeckte Zwillinge übereinstimmen.

## Korp-Vorschau vor einer verdeckten Reaktion

Die [Risikoprojektion](../../../packages/engine/src/game/view/corp-action-risk-projection.ts)
bestimmt schon vor der Simulation, ob eine verdeckte Runner-Ressource
bei einem Tag, einem Schadensauftrag oder einer Aufdeckung relevant
werden kann. Ausschlaggebend sind der öffentliche Anlass und der gewählte
Modus. Auch der Grund einer unvollständigen Vorschau darf die verdeckte
Reaktion weder bestätigen noch ausschließen. Das gilt für die direkte
Aktion, den späteren Zugwechsel und die Anfragen von Maestro. Ein
Einkommensmodus bleibt unabhängig vom Schadensmodus derselben Karte.
Der persönliche Fensterhalt bestimmt nur die tatsächliche Durchführung.

Die [Engine-Proben](../../../packages/engine/src/game/view/corp-forecast-twins.test.ts)
vergleichen diese Auskünfte und die reale Runner-Wahl. Der
[KI-Vergleich](../../../packages/ai/src/runtime/ai-decision-input-hidden-state.native.test.ts)
umfasst die vollständige Eingabe einschließlich Planungsfingerabdruck.

## Audit der Spielersichten

Bei regelmäßigen Audits die Erzeuger und die tatsächlich übertragenen Daten
für beide Seiten, KI und Zuschauer vergleichen, auch nach Reconnect und Undo.
Neben Kartenkennungen auch abgeleitete Werte, Angebote und beobachtbare
Spielpausen berücksichtigen. Gefundene Fehler am Erzeuger korrigieren.

Die Erzeuger wählen die öffentlichen Felder aus. Die Projektion kopiert die
öffentlichen Daten und ergänzt nur die für den Empfänger vorgesehenen Angaben.
Die rekursive Prüfung auf verdächtige Feldnamen erfolgt in Tests.
Auch die Web-APIs für Katalog, Decks und Strategieprofile geben die dafür
vorgesehenen Daten direkt aus. Sie serialisieren die fertigen Antworten
nicht zusätzlich für eine Suche nach gesperrten Begriffen.

Das Replay prüft die Aktionsfolge und die resultierenden Zustandshashes.
Ein erfolgreiches Replay belegt deshalb keine vertrauliche Behandlung
der Ereignisdaten. Fehler am Erzeuger können bis zum nächsten Test oder
Audit unentdeckt bleiben.

Die bestehenden Zwillingstests prüfen beim Vergleich beider Stellungen
auch das jeweils letzte Ereignis mit `assertNoConcealedCardReference`.
Diese Heuristik ergänzt den Vergleich der Spielersichten. Sie braucht
weder Zufallspartien noch einen Schalter in der Engine.

```powershell
corepack pnpm --filter @netgrid/engine exec vitest run src/index-tests/mechanics/hidden-information-boundary.test.ts src/game/events/concealed-reference-guard.test.ts
```

## Zwillingstest

Der Vergleich einer verdeckten Installation setzt vor der Aktion dieselbe
vollständige Runner-Ausgabe voraus. Nachher müssen beide Installationen
nach den nativen Wissensregeln verborgen sein. Ein Spy-Counter kann eine
verdeckte Installation rechtmäßig offenlegen. Die Gegenprobe ohne Counter
muss selbst eine zusätzliche öffentliche Angabe im Ereignis erkennen.

`hiddenTwin` tauscht zwei Karten vollständig, einschließlich Kennung und
Vorgeschichte. Danach folgt in beiden Stellungen dieselbe öffentliche Handlung.
`playerOutput` liefert alles, was ein Spieler erhält. Beide Ausgaben müssen
gleich sein. Zwei Dinge sind dabei wichtig:

- Karten vertauschen, nicht nur Definitionen. Sonst bleiben abgeleitete Werte
  gleich und der Test ist blind.
- Die Handlung erst nach dem Tausch ausführen. Ein früher berechneter Wert
  stünde sonst unverändert im Verlauf.

| Test                                                                                           | Umfang                                                                                   |
| ---------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------- |
| `hidden-information-boundary.test.ts`                                                          | Paare, Kopien, Lebenszyklus, Expose, Zugriff, Umordnung, Runner-Ressourcen, Wiederholung |
| `public-installation.test.ts`, `card-instance-id.test.ts`, `concealed-reference-guard.test.ts` | einzelne Verträge                                                                        |
| `ai-decision-input-hidden-state.native.test.ts`                                                | KI-Eingaben und Entscheidungen                                                           |
| `multiplayer.test.ts` („whichever card the Corp installs“)                                     | Spielerdaten, Reconnect und Undo im Server                                               |
| `random-play.test.ts`                                                                          | jede verdeckte Installation in Zufallspartien                                            |

## Serverwechsel auf das neue Ereignisformat

Vor dem Einspielen alle laufenden Partien beenden lassen. Gespeicherte
Ereignisse des alten Formats enthalten noch die früheren Angaben. Die
neue Engine erzeugt beim vollständigen Replay andere Ereignisse und
Zustandshashes. Ein laufendes Spiel lässt sich daher nicht über diesen
Versionswechsel hinweg zuverlässig fortsetzen.

## Persönlicher Fensterhalt

Die Bedienung verwendet einen einzelnen Knopf mit den Stufen `off`, `normal`
und `reinforced`. Die [Spielerklärung](../../wiki/Your-first-game.md#window-hold-and-hidden-responses)
beschreibt die Wirkung. `off` ist der Standard; `normal` erhält den bisherigen
Browserhalt der KI. Erst `reinforced` verlangt auch ohne weitere legale Aktion
ein ausdrückliches Passen in den geschützten Fenstern. Pflichtziehen, Zugende
und Abwurf behalten ihre getrennten Einstellungen. Es gibt keine zusätzliche
Auswahl für dieselbe Stufe in den Optionen.

### Öffentlicher Anlass und Zuständigkeit

| Fenster                                                                  | Öffentlicher Anlass und Owner                                                                                                                                                                                                                   |
| ------------------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Frühe Runbeginn-Reaktionen einschließlich verdeckter Obfuscated Fortress | Runbeginn; `flow-runtime-bootstrap.ts` öffnet auch eine reine Passauswahl. Der direkte Spend-Cap-Shortcut wird in dieser Stufe nicht verwendet.                                                                                                 |
| Runbeginn ohne ICE, Glacier und Annäherung an bereits gerezztes ICE      | Runbeginn beziehungsweise Annäherung; `run-core-execution.ts` und `run-rez-window.ts` erhalten das Corp-Angebot.                                                                                                                                |
| Fort-Passage, Bewegung und Rez vor Zugriff                               | Öffentlicher Run-Ortswechsel; `run-rez-window.ts` trennt Fensterexistenz von der Erzeugung bezahlbarer Aktionen. Auch nach dem letzten Rez bleibt Passen möglich.                                                                               |
| Dr. Dreff und verwandte Erfolgsinterventionen                            | Erreichen des öffentlich bekannten Triggers einer gerezzten Quelle; `run-access-transition.ts` bietet Verzicht auch ohne geeignetes oder bezahlbares HQ-ICE an. Quellen ohne öffentlich bekannte Identität erzeugen kein eigenes Zusatzfenster. |
| Runner vor einer Begegnung und Corp-Begegnungsreaktionen                 | Annäherung an gerezztes ICE beziehungsweise laufende Begegnung; die bestehenden Owner bieten auch ohne nutzbare Quelle nur die reguläre Fortsetzung an.                                                                                         |
| Optionale Runner-Reaktionen vor dem Zugriff                              | Erfolgs-/Vorzugriffsgrenze; das vorhandene `access_start`-Fenster entsteht unabhängig von verdeckten Runner-Ressourcen.                                                                                                                         |
| HQ, F&E, Nebenforts und Archiv                                           | Tatsächlicher Zugriff; `access-breach-lifecycle.ts` überspringt keine entscheidungslosen Kartentypen und keine Archivkarten. Der Runner bestätigt deren Abschluss.                                                                              |
| Schaden, Tagaufnahme und Trash installierter Runner-Karten               | Öffentlich anstehendes Ereignis; `prevention-window.ts` erhält bei fehlenden Präventionsmöglichkeiten ein reines Passangebot. Pflichtwirkungen werden dadurch nicht freiwillig.                                                                 |
| Schlechte Publicity durch den Runner | Die Korp erhält für den [drohenden Punkt](../card-rules/runner-bad-publicity.md) auch ohne passende Installation oder bezahlbare Abwehr eine Wahl mit Verzicht. Bis zum tatsächlichen Einsatz einer Karte bleiben Optionen und Ziele privat. |
| Runner-Zugende | Der Runner bestätigt den [Übergang zum Zugende](README.md#freiwillige-aktionen-am-runner-zugende) und den Abschluss auch ohne verfügbare Kartenfähigkeit. Die Korp behält ihren gewohnten Ablauf. |

Bei verhinderbarem Schaden kann der Runner bereits vor der Prävention
eine Handkarte zum Ersatz einsetzen. Der verstärkte Halt bietet bei
nicht leerer Hand deshalb auch ohne passende Karte einen Verzicht an,
wenn das Paket die Handgröße übersteigt oder im Zug der Korp
Fleischschaden ansteht. Maßgeblich sind Schadensart und Zugphase.
Ignorierter oder aufgeschobener Schaden erhält dadurch kein Ersatzfenster.
Nach dem Verzicht gelten die üblichen Präventionsregeln. In `off` und
`normal` bleibt ein Halt bei einer vorhandenen Antwort beobachtbar.

Für Schaden und Tags können mehrere Reaktionsstufen anstehen. Liegt eine
verdeckte Runner-Ressource, richtet sich auch die Reihenfolge der geschützten
Haltepunkte nach dem [öffentlichen Anlass](damage-runtime-architecture.md#nicht-offensichtliche-verträge).
Die Frage nach einer Zahlung für Full Body Conversion erreicht die Korp
daher auch bei fehlendem Unterschlupf erst nach der frühen Runner-Stufe.
Dasselbe gilt für eine spätere offene Tag-Vermeidung. Die Korp erhält aus
der Zahl der Halte und dem Wechsel des Entscheidungsrechts in diesen
Verläufen keinen Hinweis auf eine ungenutzte verdeckte Fähigkeit.

Nach überlebtem Fleischschaden mit Kartenverlust und mindestens einer
verdeckt installierten Ressource hält der Runner bei verstärktem Halt
auch vor der [Nachreaktion](../../../packages/engine/src/game/engine-runtime-internal/card-runtime-resolvers.ts).
Ohne nutzbare Fähigkeit erhält er nur die Möglichkeit zu passen. Bis zum
gemeinsamen Verzicht bleiben beim Schlaghund somit auch Standort der Quelle
und Handlungsrecht der Korp gleich. Bei vollständiger Prävention, Flatline
oder ohne verdeckte Ressource entsteht kein zusätzlicher Halt. Die
[Vergleichsstellungen](../../../tests/project-lion/hidden-damage-options.test.ts)
prüfen Brett, Angebote, KI-Eingaben und Spieler-Replay. In `off` und
`normal` bleibt eine tatsächlich mögliche Reaktion am Halt erkennbar.

Kartenspezifische Aktionen bleiben an ihre bestehenden Legalitäts-, Kosten-,
Ziel- und Choice-Owner gebunden. Eine Auswahl nach dem bewussten Nutzen und
Aufdecken einer Fähigkeit darf deren tatsächliche Folgen zeigen. Die Stufe
erfindet weder Fähigkeiten noch zahlbare Alternativen. Sie führt keine
Wartezeit ein. Der Gegner erhält die normale neutrale Warteansicht, keine
Quellen, Optionsanzahlen oder Begründungen für ein leeres Angebot.

### Private Einstellung, Wiederaufnahme und Replay

`windowHoldMode` wird in den persönlichen Gameplay-Einstellungen gespeichert:
im Konto beziehungsweise für Gäste im lokalen Browserspeicher. Der bisherige
gespeicherte boolesche Fensterhalt wird beim Lesen als `normal` oder `off`
übernommen und beim nächsten normalen Speichern durch die neue Form ersetzt.

Der Server hält die bestätigten Stufen zusätzlich unter `StoredMatch.windowHoldModes`
je Seite. Join und `set_window_hold` authentifizieren die eigene Seite und
bestätigen ausschließlich dieser Verbindung die Einstellung. Das Speichern
ändert weder Spielversion, Uhr, Journal noch Snapshot. Der Browser wartet vor
Spielaktionen auf die Bestätigung; währenddessen ist weiteres Umschalten
gesperrt. Offene Fenster verschwinden durch einen Moduswechsel nicht ohne
eine ausdrückliche Spielaktion. Die Änderung wirkt bei folgenden Übergängen.
Für den Fort-Pass und den Root-Rez-Pass bindet die Engine das Angebot am
bisherigen Spielzustand. Beim Ausführen prüft sie Fort, Zeitpunkt, Passart
und den bereits erfolgten Pass an derselben Runposition. Würde sie das
Fenster mit der neuen Einstellung erneut auf seine Verfügbarkeit prüfen,
könnte die Corp ein offenes leeres Fenster nach dem Ausschalten des
verstärkten Halts nicht mehr schließen.

Vor jeder wirklichen Aktion bindet der Server die Ausführungsregel über
`ApplyActionOptions.reinforcedWindowHold`. Die Engine speichert sie privat
im Zustand und am Journalereignis, einschließlich des Übergangs zurück zur
Automatik. Für vollständig automatische Seiten entfällt das Zustandsfeld;
der Standard erhält seinen bisherigen StateHash. `toPublicEvent` und die
positiven PlayerView-/Zuschauerprojektionen veröffentlichen das Feld nicht.
Das Replay verwendet den damaligen Journaleintrag, niemals das heutige Profil.
Undo stellt den Spielzustand wieder her; die aktuelle persönliche Einstellung
im Match bleibt bestehen und bindet die nächste Aktion neu.

KI-Seiten bleiben serverseitig automatisch. Die KI-Aufbereitung entfernt die
menschliche Taktungsregel vor ihren Fakten und Gegenprojektionen; bereits
materialisierte Choices bleiben bestehen. Die strategischen Eingaben und
Bewertungen ändern sich dadurch nicht. Neue Simulationen starten mit der
Automatik. Direkte Engine-Gegenprojektionen verwenden ebenfalls keine
menschliche Taktung.

Am [Runner-Zugende](README.md#freiwillige-aktionen-am-runner-zugende)
vergleicht der [Spielertest](../../../tests/project-lion/marker-players.test.ts)
das KI-Angebot mit der Engine-Sicht ohne persönlichen Halt. Nur der zusätzliche
Bestätigungsschritt kann dadurch entfallen. Ist bei verbleibenden Aktionen
eine Zugende-Fähigkeit wie das Trashen von Kredit aus Chiba verfügbar,
erhalten alle Spielerwege zuerst den Übergang mit `runnerEndTurnActionsForgone`.
Die KI-Eingabe übernimmt diesen Wert und beim späteren Abschluss
`runnerEndTurnFinal` aus der jeweiligen legalen Aktion. Das persönliche
Profil bleibt privat.

Bei verstärktem Halt ist „Restlichen Run automatisch passen“ gesperrt.
Das Einschalten verwirft auch einen zuvor aktivierten Run-Autopass. Ein späteres
Zurückschalten aktiviert ihn nicht erneut.

### Nachweise und Grenzen

Die nativen Fälle in `game/window-hold.native.test.ts` vergleichen vollständige
gegnerische Engine-Ausgaben und nummerierte Angebote bei vertauschten Karten:
Agenda, mit einem Credit bezahlbare und unbezahlbare Root, Glacier,
Obfuscated Fortress und unterschiedliche F&E-Kartentypen. Sie prüfen außerdem
HQ, Archiv, leere Dr.-Dreff-Reaktion, beide Begegnungsseiten und Replay bei
aktiviertem und wieder deaktiviertem Halt. Bestehende Geheimhaltungs-Zwillinge
bleiben Teil der gezielten Prüfung. Serverfälle prüfen private Metadaten,
SQLite-Wiederöffnung, Reconnect und bestätigtes Undo. Webfälle prüfen
Run-Autopass-Sperre und Profilform; der Firefox-Fall prüft Umschalten,
Tooltip und Neuladen. Zusätzliche Geheimnisscans gibt es nicht.

Die [Schadensvergleiche](../../../tests/project-lion/hidden-damage-options.test.ts)
prüfen private Ersatzmöglichkeiten auf der Hand, verdeckte Prävention,
Tag-Vermeidung und vertauschte ICE-Kopien. Die öffentlichen Belege geben
keine verdeckten Optionszahlen und keine physischen ICE-Kennungen aus.
Der Vergleich endet dort, wo die Regeln Karten aufdecken oder eine andere
Seite tatsächlich eine Entscheidung treffen muss. So legt das Programm
234 bei Benutzung die Hand offen in die Ablage.

Der Schutz gilt jeweils für die Seite, die `reinforced` gewählt hat. Reale
Aktionen, Aufdeckungen und Folgen bleiben sichtbar. Die Einstellung selbst
wird nicht veröffentlicht; aus dem Verhalten und der menschlichen Antwortzeit
können weiterhin Vermutungen entstehen. Für neue optionale Spezialabläufe
müssen die jeweiligen Owner denselben öffentlichen Triggervertrag einhalten;
ein nachgelagerter allgemeiner Scan ersetzt dies nicht.

## Bekannte Grenzen

- **Ablauf ohne verstärkten Halt.** Die Engine öffnet manche Run-Fenster nur, wenn der
  Gegner darin handeln kann. Ein Halt verrät dann, dass eine passende verdeckte
  Karte liegt. Betroffen sind vor allem Rez vor dem Zugriff und Karten wie
  Dr. Dreff oder Glacier. Umgekehrt erkennt die Corp bei einem Zugriff auf R&D,
  ob der Runner eine Wahl hat. Die Stufen `off` und `normal` erhalten dieses
  Verhalten. Der verstärkte Halt schützt die oben benannten öffentlichen Anlässe.
