# Stellwerk / Switchyard

Die aktive normale Karte `maintenance-window` / 652 verwendet die freigegebene
Studioquelle
`studio:card:mw-c23:2c10a5e54e0bbc1b06554b99742daeaf626c6e2a0c73e13e4679cb3a14b0fb11`.
Printing `maintenance_window_mw-c23` bleibt erhalten. Das nicht einzigartige
Rare-Upgrade mit Untertyp `region` hat Rez 2 und Zugriffstrash 3.

## Region und Installation

Stellwerk wird bei Installation sofort für zwei Credits gerezzt; ohne
bezahlbaren Pflicht-Rez wird keine Installation angeboten. Die normale
Regionsregel ersetzt und trasht eine ältere Region auf demselben Datenfort,
auch ein älteres Stellwerk. Andere gewöhnliche Upgrades dürfen bleiben.
Stellwerke auf verschiedenen Forts sind erlaubt. Eine zusätzliche gemeinsame
Zugbegrenzung entsteht nicht. Der vollständige DE-/EN-Regionshinweis steht
als eigener Absatz im kanonischen Kartentext und wird auf den Kartenbildern
im gemeinsamen kleineren Regionssatz dargestellt. Die druckbare Fassung
verwendet schlicht „2 Credits“ beziehungsweise „2 credits“; die normalen
Zahlungsregeln bestimmen bereits die zulässigen Creditquellen. Die
redaktionelle Kürzung verändert weder Timing noch Ziele oder Kosten.

Die neue Illustration `mw-c23-switchyard-region-v3.png` zeigt einen festen
Schaltbezirk mit Schaltwarte, Datenbrücken und umgeleiteter Verteidigung.
Das frühere Geräteporträt wird ersetzt. Beide Sprachfassungen verwenden das
Standardbildfenster 676 × 528 und die feste Regelgrundlinie y=720. Der
Renderer vergrößert die Textbox nicht; unpassender Text geht in die Redaktion.

## Runbeginn und Bewegung

Die CardSpec deklariert
`move_rezzed_ice_from_other_fort_to_outermost_at_run_start`.
`run-start-other-fort-ice-move.ts` erfasst beim tatsächlichen Runbeginn
einmalig die zu diesem Zeitpunkt aktiven örtlichen Quellinstanzen samt
Capability. Diese offene Ereignisliste ist keine zusätzliche Nutzungsgrenze,
kein Kartenmarker und kein zugübergreifender Verbrauchszustand. Beim nächsten
Run entsteht eine neue Liste.

Die Korp kann im vorhandenen Startfenster eine beliebige noch offene Quelle
und ein eigenes gerezztes ICE auf einem anderen eigenen Fort wählen oder das
Fenster ohne Zahlung abschließen. Jede ausgeführte Verschiebung kostet zwei
Credits nach den normalen Zahlungsregeln. Reine Installations-/Rezreserven bezahlen sie
nicht. Engine-Choice, Run, Fort, Quelle, Capability, Version, Ziel und Preis
werden vor der ersten Mutation erneut geprüft. Danach ist nur diese
Quellauflösung verbraucht; weitere Quellen erhalten frisch berechnete Ziele.
Ein bereits herangezogenes ICE liegt am Ziel und ist dort kein Spender mehr.

Ein anfangs ICE-loser Fort ist zulässig. Die Zielposition ist jeweils der
aktuelle äußere Index, also das Ende der ICE-Liste. Bewegung und Zahlung
verwenden dieselbe Instanz, ohne Installation, Rez, Reparatur oder zusätzliche
Runfenster. Rezstatus, Wartung, Counter, Hosts und verzögerte Bindungen bleiben
erhalten. Positionswirkungen werden regulär aus dem neuen Board projiziert.
Auch gerezztes ICE in Wartung ist wählbar und bleibt in Wartung.

Das vorhandene Fort-Startfenster bietet Herman Revistas örtliche Neuordnung
vor oder nach der Verschiebung an. Nach der letzten Auflösung bestimmt
`enterRunStartApproach` den ersten Verteidiger aus der fertigen Reihenfolge.
Inside Job kann diesen ersten Verteidiger regulär passieren; normale
Bewegungs- und Ausstiegsmöglichkeiten bleiben beim Runowner. Bestehende
Runende-Derezbindungen bleiben am ICE. Stellwerk hat keinen
Installationsrabatt, keine eigene Wartung, keine Reparatur und keinen späten
Eingriff nach dem letzten ICE.

## Nachweise und Grenzen

Die regulären Enginefälle unter `packages/engine/src/index-tests/mechanics/switchyard*.test.ts`,
der CardSpec-Vertrag unter `tests/specs/maintenance-window-switchyard.contract.test.ts`
und die KI-Fälle unter `packages/ai/src/runtime/switchyard*.native.test.ts` prüfen
leere Ziele, Regionsinstallation und -ersatz, mehrere Forts und getrennte Zahlungen, erneute Runs mit
Rückverschiebung, Ablehnen, Kosten-/Zieldrift, Zustandsfortbestand,
Herman-Reihenfolgen, Inside Job, Runende-Derez, dynamische Stärke und
Subroutinen, Sichtbarkeit sowie StateHash und Replay. Kontrollierte
Vorbedingungen sind ausdrücklich keine gespielte Setup-Historie.

Die generierten KI-Hinweise projizieren mobile Fortverteidigung ohne den
früheren Installationsrabatt oder Wartungszyklus. Die aktuelle Runbeginn-
Auswahl gehört dem bestehenden `corp.defend_servers`: Der DTO erhält die
exakten Enginefelder zu Quelle, ICE, Herkunft, Zielposition und Preis. Der
Defense-Owner verwendet den gemeinsamen Vergleich Engine-quotierter
Runpfade vor und nach Bewegung, einschließlich Spenderfort und abhängiger
Positionswirkungen. Der native Nachweis prüft aktive Schutzgewinne, Verzicht
bei ausreichendem Schutz, bedrohte Spender, Kostenabweichungen, tatsächliche
Zahlung und Replay. Ein zusätzliches äußeres ICE kann den bestehenden
Positionsbonus entfernen; der Gegenfall reicht bis zum echten Zugriff.
Die aktuellen Grenzen führt der [Corp-Planvertrag](../ai/corp-plan-contracts.md).
Die frühere Post-Pass-Route bleibt
eine andere Fähigkeit. Ein zusätzlicher Chooser oder stiller Ersatz entsteht
nicht.
Balancepartien und Bilder gehören zu getrennten Nachweisen. Der im
Basisentwurf erwähnte Druckspeicher heißt aktuell Lastregler; dieser
Namensbezug erweitert keine Kartenwirkung.

Die Chronik benennt die angebotene Verschiebung, den kostenfreien Verzicht
und die tatsächliche Bewegung mit Quelle, bekanntem ICE, Herkunft, Ziel
und Zahlung in DE/EN/FR aus beiden Sichten. Der Regelowner bindet diese
öffentlichen Ergebnisfakten vor dem Entfernen eines leeren Spenderforts;
der öffentliche Ereignisprojektor übernimmt ausschließlich diese geprüften
Felder. Private Zieloptionen bleiben in der Korp-Auswahl.
