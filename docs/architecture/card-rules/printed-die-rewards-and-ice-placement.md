# W6-Erträge und frei gewählte ICE-Installationspositionen

Diese Fähigkeiten sind unabhängige generische CardSpec-Primitive.
Werte und Sprachfassungen führen die jeweiligen aktiven CardSpecs.

## Normale Installation aus HQ

`choose_position_on_normal_hq_install` erlaubt bei einer normalen
Installationsaktion aus dem eigenen HQ jede der `n + 1` Positionen vor dem
gewählten Fort. Der nullbasierte `iceInstallIndex` gehört zur angebotenen
LegalAction und ihrer ID; die Oberfläche zeigt ihn einsbasiert.
`0` bezeichnet die innerste Einfügelücke, die bisherige ICE-Anzahl die
äußerste. Dieselbe Bedeutung gilt in `ChoiceOption.metadata.iceInstallIndex`
für Wertungs- und Reserveinstallationen; eine reine Außeninstallation bindet
dort die bisherige ICE-Anzahl. Die eigenständige `CorpIceInstallChoiceQuote`
bindet die Position zusätzlich an Quelle, Option, Aktion und Version.
Die vorhandenen ICE behalten ihre relative Reihenfolge. Die üblichen
Installationskosten beziehen sich auf alle bereits installierten ICE,
unabhängig von der gewählten Einfügeposition. Die Fähigkeit erfordert kein
Rezzen und veröffentlicht die verdeckte Kartenidentität nicht.

Ohne diese Fähigkeit bleibt die normale Installation ausschließlich außen.
Effektinstallationen bestimmen ihre Position weiterhin über ihren eigenen
Vertrag; beispielsweise installiert Jenny Jett innen. Verschiebungen sind
keine normalen Installationen aus HQ.

`game/install/corp-ice-placement.ts` führt Zulassung und Topologiemutation.
`corp-main-actions.ts` bietet die Positionen an;
`install-card.ts` validiert sie vor Zahlung erneut und verwendet dieselbe
Einfügung wie `visible-post-rez-run-quote.ts`.
Die bedingte Nachherprojektion bindet Quelle, Aktion, Variante und Version,
zieht die gesamten Installationskosten ab und leitet das ganze Fort neu ab.
Boreas' äußere Position und Minotaurs dynamische Subroutinen sind Empfänger
dieser Ableitung. Fehlende Sicht oder nicht unterstützte Lifecycle-Reaktionen
bleiben ausdrücklich unbekannt.
Der neutrale Defense-Leser `post-install-fort-run-quote.ts` prüft die
gebundene Einfügeposition auch für die nachfolgenden Rezvarianten; er erzeugt
keine eigene Positionsregel.

## Positionswahl nach einer Wertung

`score_install_hq_ice_on_distinct_forts` installiert optional bis zu
`maxCards > 0` ICE aus HQ zu normalen Installationskosten ohne Zusatzaktion,
je eines pro Fort. Der unabhängige optionale Parameter
`anyPositionIfPreviouslyScoredSubtype` erlaubt alle Einfügepositionen,
wenn unmittelbar vor der Wertung eine eigene gewertete Agenda mit diesem
Subtyp vorhanden war. Ohne erfüllte Bedingung bleibt dieser Effekt außen.

`scored-agenda-flow.ts` erfasst die Subtypen vor Zonenbewegung und
On-Score-Effekten. Die gerade gewertete Agenda zählt nicht; eine vorherige
Kopie zählt. `distinct-fort-ice-install-sequence.ts` bewahrt das Ergebnis
im sequenzgebundenen Receipt über alle Choices und Zahlungen. Spätere
Änderungen des Punktebereichs berechnen diese Bedingung nicht neu.
Menge und Subtypbedingung bleiben unabhängig. Die allgemeine
Entwicklungsschwelle bleibt beim vorhandenen Owner `effectiveAgendaDifficulty`:
Er wendet alle Modifikatoren an und begrenzt das Ergebnis auf null; diese
Wertungsfähigkeit verändert weder Untergrenze noch Wertungsfenster.

Die normale Installationskostenquote gilt in jeder Position unverändert.
Der bestehende Installationsowner bezahlt und platziert verdeckt, ohne Rez.
`CorpIceInstallChoiceQuote` bindet die nullbasierte Position an aktuelle
Action, Choice, Option, Quelle und Version; nummerierte Angebote zeigen nur
die einsbasierte Position. Der gemeinsame Fort-/Rez-Produzent
leitet alle betroffenen Empfänger nach vollständigen Kosten neu ab.
Defense liest dieselbe Position auch in verschachtelten Rezvarianten.
Auswahlbeginn, Nichtverfügbarkeit, Verzicht und tatsächliche Installation
verwenden die gemeinsame öffentliche Ergebnisprojektion mit Agenda,
Fort, Position und Preis; die ICE-Identität bleibt verborgen.

## Creditgewinn mit gebundenem Bypass des inneren ICE

`gain_credits_and_bypass_inner_ice` führt einen ganzzahligen
`amount >= 0` als unabhängigen Parameter. Die tatsächliche Ausführung
bestimmt das unmittelbar innere installierte ICE am physischen Fort der
Quelle. Gerezztes und ungerezztes ICE zählen gleich. Ohne Nachbarn gibt es
weder Credits noch eine Bindung; eine explizite temporäre Begegnung ohne
installierte Position hat keinen inneren Nachbarn.

`game/run/next-approach-bypass.ts` bindet das gefundene Ziel an seine
durchgehende Installation und das damalige Fort im aktuellen Run.
Der gewöhnliche Creditgewinn-Owner bearbeitet den vollständigen Ertrag,
einschließlich Pfändung und Ersatzwahl. Die Subroutine ist vor einer
Unterbrechung als ausgeführt markiert; ihre Fortsetzung zahlt und bindet
nicht erneut. Auch null Credits können bei vorhandenem Ziel den Bypass
auslösen. Eine gebrochene oder gar nicht ausgeführte Subroutine tut beides nicht.

Bei der nächsten tatsächlichen Annäherung an diese Installation werden
ihre Bindungen gemeinsam verbraucht. Nur wenn das Ziel dann noch dasselbe
angegriffene Fort schützt, umgeht der Runner es unabhängig vom Rezstatus.
Der normale Runbewegungsowner führt die Passage aus; eine Begegnung, ein
Rezfenster oder eine ausgeführte Zielsubroutine entsteht dadurch nicht.
Es wird kein neuer Nachbar gewählt. Eine kontinuierliche Verschiebung
innerhalb des Forts erhält die Bindung; nach einem zwischenzeitlichen
Fortwechsel zählt der Zustand bei der nächsten Annäherung. Verlassen der
Installation löscht die Zielbindung über `zone-mutation.ts`, auch wenn
dieselbe Karteninstanz wieder installiert wird. Entfernen der Quelle
löscht den bereits ausgelösten Effekt nicht. Runende entfernt alle
Bindungen, bereits ausgezahlte Credits bleiben erhalten.

Die PlayerView veröffentlicht ausschließlich aktuell gültige Zielpositionen
als sichtbare beziehungsweise opake ICE-Referenzen in
`nextApproachBypassIceIds`. Diese Liste ist ein tatsächliches Engine-Ergebnis,
keine Vorhersage ungebrochener künftiger Subroutinen. Der gemeinsame
KI-Runpfadleser entfernt diese Ziele aus Begegnungs-, Brech-, Support- und
Reserveprüfungen. Eine spätere erneute Annäherung wird nach Verbrauch wieder
normal bewertet. Quellenposition, Minotaurs dynamische Subroutinen und
andere relative Ableitungen bleiben beim gemeinsamen Engine-Owner.

Eine Credit-Ersatzwahl aus dieser Subroutine verwendet den vorhandenen
`corp.economy`-Pfad für automatisch ausgelöstes Einkommen. Öffentlicher
Ausführungsbeleg, aktuelles Begegnungs-ICE, Subroutinenindex, Quelle,
Choice und Version müssen zusammenpassen. Economy bewertet den Split
über die gemeinsame Schuldentilgung; die Zugprojektion verwendet die
gebundene Option. Eine offene oder bloß erwartete Subroutine ist kein
garantierter Ertrag.

Die öffentliche Chronik nennt Quelle, tatsächlichen Poolgewinn beziehungsweise
offene Ersetzung, Fort und einsbasierte Zielposition. Der Zielname erscheint
nur bei öffentlicher Identität. Der spätere tatsächliche Bypass erhält einen
eigenen Eintrag; ohne Nachbarn wird das wirkungslose Ergebnis ausdrücklich
benannt. Gemeinsame Formatter führen DE/EN/FR.

## Gedruckter zufälliger Credit- oder Ziehertrag

`roll_die_credit_or_optional_draw` verwendet einen W6 und eine nichtleere
echte Teilmenge seiner Ergebnisse für den Credit-Zweig.
`creditOnResults`, `creditAmount >= 0` und `drawAmount > 0` sind
unabhängige ganzzahlige Parameter. Der gemeinsame Validator
`packages/cards/src/engine/printed-die-reward.ts` führt ihre Form für beide
CardSpec-Projektionen. Null Credits lösen kein Ersatzangebot aus.
Die übrigen Würfelergebnisse erlauben genau die angegebene Ziehzahl oder
einen ausdrücklichen Verzicht; keine Teilmengen.

Erst die tatsächliche Ausführung würfelt einmal über RandomPurpose 63 mit
Run, ICE und aktuellem Subroutinenindex. Angebote, Nachherquotes, gebrochene
Subroutinen und übersprungene Begegnungen würfeln nicht.
`game/run/printed-die-reward.ts` markiert die Subroutine vor einer
Unterbrechung als ausgeführt. Der bestehende Creditgewinn-Owner bearbeitet
den Ertrag einschließlich Ersetzung; der bestehende Zieh- und
`corp-draw-public-result.ts`-Owner bearbeitet die freiwillige Ziehung
einschließlich Ersatzwahl und tatsächlicher Ergebnismenge.
Der Trigger hat keine eigene Credit- oder Ziehmutation.

Die öffentliche Ziehwahl bindet Quelle, Run, aktuelle Subroutine, Optionen
und StateVersion. Ihr interner Receipt hält die ursprüngliche aktive Seite
und die vollständige effektive Subroutine. Die Fortsetzung prüft diese
Bindung und den aktiven gerezzten Quellenzustand erneut, stellt die aktive
Seite wieder her und führt nach Abschluss die verbleibenden Subroutinen
normal fort. Wurf und Ertrag werden nicht wiederholt. Ein leerer R&D-Stapel
verbietet das freiwillige Ziehen nicht: Ein tatsächlich nicht erfüllter
Ziehversuch verwendet die normale Niederlageregel. Verzicht zieht nichts.

## Planung und Veröffentlichung

Die effektive sichtbare Subroutine führt ihre vollständigen Ertragsparameter.
Gedruckte Parameter gelangen außerdem über generierte `printedDieRewards`
in das gemeinsame `ActionCardSemanticProfile`. Der bestehende Hand-Owner
bewertet die aktuelle Ziehwahl anhand der Engine-Quotes für Handkapazität,
Bruttoziehbedarf, Nettostapelverbrauch und den vollständigen nächsten
Pflichtzug. Wiederholte Subroutinen binden ihre tatsächliche Begegnungs-ID;
dynamische Kopien verwenden ihre aktuellen Engine-Fakten statt die gedruckten
Fähigkeiten des Empfängers oder Kopierers zu behaupten.

`currentPrintedDrawBinding` und `validateCorpDrawChoiceQuote` liefern nur
Fakten. `corp/hand-management/printed-draw-choice.ts` erzeugt und bewertet
den genauen Hand-Plan; der Resolver übernimmt nur dessen gebundene Auswahl.
Vorbereitung und Rezzen gehören weiterhin zu `corp.defend_servers`.
Private Ziehquotes bleiben aus gegnerischen PlayerViews, öffentlichen
Ereignissen und nummerierten Matchangeboten ausgeschlossen.

Die Chronik zeigt den tatsächlichen Wurf, den Beginn der Ziehwahl,
den vom Credit-Owner bestätigten Poolgewinn (einschließlich null und
Einbehaltung) beziehungsweise tatsächliche Ziehzahl oder Verzicht sowie
nachfolgende Subroutinen getrennt. Ersatzfenster veröffentlichen nur Quelle
und Zählfortschritt, keine gezogenen Karten. Gemeinsame Aktions- und
Chronikformatter führen DE/EN/FR; neue Karten benötigen keine eigenen Labels.

## Ausführbare Nachweise

Der [Integrationsprüfplan](../../../tests/maintenance-window/README.md)
führt die fokussierten Engine-, KI- und Darstellungsszenarien.
`spot-check/engine.test.ts` prüft alle sechs Ergebnisse, beide getrennt
brechbaren Subroutinen, Ersatzfortsetzungen, leeres R&D, Replay,
Quellen-/Versionsdrift, Positionen samt relativen Empfängern und Jenny Jetts
unabhängigen Effektpfad. Dynamische kontrollierte Subroutinensnapshots prüfen
andere Creditmengen einschließlich null, andere Ergebnismengen und zwei
gezogene Karten am normalen Ausführungs- und Fortsetzungsowner.
`spot-check/ai.native.test.ts` prüft echte Installations-, Rez- und
Ziehentscheidungen mit anschließender Engine-Anwendung, Verzicht bei
ausreichender Liquidität, Pflichtziehreserve, Ersatzwirkungen und wiederholte
Subroutinen. Der Darstellungstest prüft native und nummerierte Angebote sowie
die tatsächlich gerenderte Chronik aus beiden Spielersichten in DE/EN/FR.
