# Überlastung und Wartung

Stand: 02.12.2026

Dieser Vertrag definiert die gemeinsame Kartenmechanik für Runner und Korp.
Er ist die führende Quelle für ihre Bedeutung und kurze Schreibweise; einzelne
Karten bestimmen ihre Wirkung, ihr Nutzungsfenster und zusätzliche Kosten.
Er wird mit neuen Entscheidungen und tatsächlich benötigten Sonderfällen
angepasst. Die technische Zustandsbezeichnung bleibt `maintenance`.

## Begriffe und Kartentext

| Begriff                     | Bedeutung                                                                                       |
| --------------------------- | ----------------------------------------------------------------------------------------------- |
| **Überlastung / Overload**  | Die stärkere Fähigkeit legt als Kosten einen Überlastungsmarker auf ihre eigene Quelle.         |
| **überlastet / overloaded** | Die Karte bleibt installiert, ist mit diesem Marker aber abgeschaltet.                          |
| **Wartung / Maintenance**   | Die gedruckte Zustandsaktion bezahlt die Wiederherstellung und entfernt den Überlastungsmarker. |

Französisch verwendet wie Argus **Surcharge** und **Maintenance**. Alle regulären
Wartungsfenster-Karten verwenden in Deutsch und Englisch diese Begriffe.
„Reparatur / Repair“ bezeichnet dort ausschließlich die ausdrücklich
beschriebene Entfernung von Verschleißmarkern.

Der verbindliche kurze Aufbau folgt Argus:

```text
Überlastung: [Nutzungsfenster und zusätzliche Kosten:] [Wirkung].
Wartung: [Aktions- und Creditkosten].

(Überlastung: 1 Überlastungsmarker auf diese Karte; keine aktiven Fähigkeiten.)
```

Englisch verwendet `Overload:`, `Maintenance:` und `Remove the overload counter.`
Bei ICE heißt die Abschaltung im Hinweis „keine aktiven Subroutinen“ / „no active
subroutines“. Die Überschriften stehen fett; der vollständige Klammerhinweis
steht getrennt, kleiner und kursiv unter den Regeln. Der Hinweis erläutert
den Marker, wiederholt aber nicht den ganzen Mechanikvertrag auf jeder Karte.

Die Wartungskurzform nennt nur die Kosten: `Wartung: 1 Aktion + 2 Credits.` /
`Maintenance: 1 action + 2 credits.` Sie bezeichnet dieselbe Zustandsaktion und
entfernt den eigenen Überlastungsmarker. Die ausgeschriebene Entfernung ist
weiterhin zulässig, aber keine zusätzliche Wirkung. Der kurze separate Hinweis
kann `(Überlastungsmarker: keine aktiven Fähigkeiten.)` /
`(Overload counter: no active abilities.)` lauten; gleichbedeutend sind
`Fähigkeiten inaktiv` / `abilities inactive`. Das Keyword Überlastung bezahlt
weiterhin genau einen Marker auf der eigenen Quelle. Kosten, Aktivitätsprüfung
und Wiederherstellung ändern sich durch die Kurzformen nicht.
Die Eigennennung wie bei Argus und „diese Karte“ sind gleichbedeutend.

## Aktivierung, Kosten und Abschaltung

Überlastung ist eine freiwillige Nutzung der bezeichneten Fähigkeit im
angegebenen Fenster beziehungsweise des bezeichneten Subroutinenmodus.
Das Keyword verlangt die Abschaltung als eigene Kosten; sie muss nicht
zusätzlich im Wirkungssatz ausgeschrieben werden. Andere aufgedruckte
Kosten gelten zusätzlich. Die Engine bindet gültige Ziele und Choices und
prüft Quelle, Timing und alle Kosten vor der Zahlung. Ohne legale bezahlbare
Route wird die Fähigkeit nicht angeboten; keine Teilzahlung und keine Wirkung.

Die Quelle muss eine eigene installierte aktive Karte mit diesem
Mechanikvertrag sein. Eine bereits überlastete Karte kann die Abschaltung
nicht erneut bezahlen. Der Überlastungsmarker ist ein einzelner sichtbarer
Zustandsmarker, kein stapelbarer Vorrat. [Verschleiß und Reparatur](ice-strain.md)
beim Lastregler bilden eine eigene Mechanik mit Stärkeverlust statt Abschaltung.
Eine Überlastung einer Runnerkarte erzeugt keinen Überlastungszustand auf
einer Korpkarte und umgekehrt. Andere Karten reagieren nur innerhalb ihres
ausdrücklich beschriebenen Geltungsbereichs; „eine deiner Karten“ meint nur
Karten ihrer eigenen Seite. Ein seitenübergreifender Trigger müsste dies
ausdrücklich festlegen und technisch umgesetzt sein.

Die Abschaltung wird vor der gebundenen Wirkung bezahlt. Diese Wirkung wird
noch abgewickelt; ihr späteres Ende richtet sich nach ihrem eigenen Vertrag.
Bereits mit der Kostenbezahlung sind aktivierte Fähigkeiten, neue Auslösungen
und passive Modifikatoren der Quelle inaktiv; ICE hat keine aktiven Subroutinen.
Wartung bleibt als Zustandsaktion möglich. Einzigartigkeit, Installation und normale MU-/Hostregeln
gelten weiter; Überlastung ist kein Trashen, Derezzen oder Deinstallieren.

Ein Icebreaker kann `enter_maintenance` auch als Zusatzpreis eines gebundenen
Mehrfachbruchs bezahlen. Ziel-ICE, vollständige verbleibende Subroutinenmenge
und nötige Stärke werden vor der Zahlung geprüft. Creditpreis und Abschaltung
werden einmal bezahlt; die schon gebundene Gesamtwirkung läuft danach trotz
inaktiver Quelle vollständig durch. Ohne ausdrückliches `strengthRequirement: "ignore"` gilt der normale
Stärkenvergleich. Brechstange / Crowbar (710,
MW-R40) nutzt diesen gemeinsamen Pfad für alle noch ungebrochenen Subroutinen
des aktuellen Walls. `tests/maintenance-window/crowbar/engine.test.ts` prüft
Teilbruch, zusätzliche Subroutinen, getrennte Kopien, Wartung und Replay.

„Bei Runbeginn / At run start“ der Lichtbogenlampe meint unmittelbar nach
Runbeginn und vor der ersten ICE-Annäherung. Die ein oder zwei ungerezzten
ICE müssen auf dem angegriffenen Fort liegen und werden vor der einmaligen
Zahlung gebunden. Die Aufdeckungen verwenden die normale Expose-Auflösung
einschließlich Verhinderung. Weder der laufende Run noch das Aufdecken sind
eine zweite Aktivierung der inzwischen abgeschalteten Quelle.

## Bezahlte Basisstärke eines begonnenen Traces

`increase_trace_base_strength` verwendet `trace_start_window` und die
eigene Überlastung als Kosten. Der gemeinsame Trace-Startowner bindet beim
tatsächlichen Beginn alle eigenen installierten, gerezzten, aktiven Quellen.
Jede gebundene Kopie erhält genau einmal eine freiwillige Auswahl vor beiden
Zahlungen, unabhängig von Seitenzug und Trace-Ursprung (ICE, Operation oder
aktivierte Fähigkeit). Es entsteht kein Rezfenster; später aktive Quellen
werden nicht nachgeladen.

Die Beiträge addieren sich in `TraceState.baseStrengthBonus`. Sie gehören nach
der Zahlung zum aktuellen Trace: Abschaltung, Derezzen oder Verlust der Quelle
löschen sie nicht. Der nächste Trace beginnt ohne diese Beiträge. Die
profilabhängige Basisstärke erhält den Bonus auch in Blind-Profilen; gedruckter
Trace-Wert, Gebotslimit und Zahlungsvermögen bleiben davon getrennt.

Nach allen Korp-Auswahlen folgt die bestehende Runner-Reaktion vor Zahlungen.
Ein endgültiges Scheitern durch `finish_trace_unsuccessfully` behält seinen
Vorrang, auch vor automatischem Erfolg. Überlastungseinnahmen verwenden den
normalen Credit-Gain-Owner; eine Investment-Firm-Auswahl suspendiert und
restauriert die nächste gebundene Trace-Auswahl, ohne Kosten oder Bonus zu
wiederholen. Währenddessen wird keine noch suspendierte Reaktionsquote angeboten.

Die Enginequote für die Korp bindet Action, Choice, StateVersion, Trace, Quelle
und Betrag sowie bekannte öffentliche Gegenstärke. Unbekannte verdeckte
Antworten bleiben unbekannt. Die native KI-Auflösung liegt beim bestehenden
`corp.defend_servers`-Owner. Die Szenarien unter
`tests/maintenance-window/direction-finding-hub/` prüfen die drei Profile,
mehrere Quellen, Kosten, Lebensdauer, Unterbrechungen, native Entscheidungen
beider Seiten und Replay. Die Darstellungsregression
`apps/web/app/direction-finding-hub-presentation.test.tsx` prüft die tatsächlichen
DE/EN/FR-Chronikeinträge beider Sichten.

## Bezahlte Verstärkung anderer ICE bei Runbeginn

`boost_other_fort_ice_at_run_start` bindet eine schon bei Runbeginn aktive
eigene ICE-Quelle an das bestehende Korp-Runbeginnfenster. Es entsteht kein
zusätzliches Rezfenster. Vor der Abschaltung werden alle anderen aktuell
schützenden ICE dieses Forts als vollständige Zielmenge gebunden; mindestens
ein Ziel ist erforderlich. Auch ungerezzte oder überlastete Ziele zählen.
Die aktuelle Choice und ihr gesamter Zielumfang werden vor Zahlung erneut geprüft.

Die Quelle bezahlt `enter_maintenance`; die einzelnen positiven Beiträge in
`RunState.runIceStrengthBonuses` gehören anschließend zum Run und nicht zur
Aktivität der Quelle. Mehrere Kopien addieren sich. Die gemeinsame Stärkeberechnung
verrechnet sie zusammen mit bestehenden Beiträgen und Verschleiß. Installierte
Verschiebung und Derezzen erhalten die Zielbindung; Verlassen der Installation
entfernt sie. Neue oder neu installierte ICE erben keinen Beitrag. Jedes Runende
entfernt die Boni mit dem Runzustand, nicht den Überlastungsmarker.

**Atlas (699, MW-C39)** verwendet +3 Stärke und Wartung für 1 Aktion + 3 Credits.
Die Tests unter `tests/maintenance-window/atlas/` prüfen native Aktivierung,
Grenzen, verdeckte Empfänger und späteren Rez, mehrere Kopien, Quellenverlust,
neue Ziele, Runende, Wartung, Investment-Firm-Fortsetzung und Replay.
Die native KI-Auswahl liegt beim vorhandenen Defense-Runbeginnowner.
`apps/web/app/atlas-chronicle.test.tsx` prüft Angebot, Nutzung, Verzicht und
Wartung im gerenderten ChroniclePanel in DE/EN/FR aus beiden Sichten. Öffentliche
Ergebnisse nennen Quelle, Fort, Positionen, Betrag und Abschaltung; geheime
Empfängeridentitäten bleiben privat.

## Überlastung als Schadensprävention

`damagePreventionSources` kann `enter_maintenance` als Zusatzpreis eines
einzelnen bevorstehenden Schadenspakets verwenden. Ein Creditpreis von null
verlangt keine zusätzlichen Credits; ohne `activeOnlyDuring` gilt das
Verhinderungsfenster auch außerhalb eines Runs und im gegnerischen Zug.
`amountMode: up_to` bindet die gewählte positive Menge an das aktuelle
Paket. Verzicht bezahlt nichts; ungenutzte Prävention wird nicht gespeichert.
Weitere aktive Kopien dürfen das verbleibende Paket unabhängig verhindern.

Die Abschaltung entfernt passive Handgrößenboni sofort, verursacht jedoch
keinen sofortigen Handabwurf. Die schon bezahlte Prävention wird trotz
inaktiver Quelle vollständig aufgelöst. Schadensarten und Unverhinderbarkeit
bleiben beim Schadensowner; Wartung, Zonenwechsel und normale
Handgrößenprüfung verwenden ihre bisherigen Owner.

Öffentliche Ereignisse unterscheiden Auswahlbeginn, Verzicht, tatsächlich
verhinderten Betrag, Restschaden und bezahlte Abschaltung. Solange weitere
Prävention offen ist, wird der Rest nicht als bereits erlittener Schaden
dargestellt. Listen verfügbarer Quellen nennen ausschließlich offen liegende
Karten; verdeckte Hand- und Quellenidentitäten bleiben privat.
Native Szenarien und Replay liegen unter
`tests/maintenance-window/fragment-catcher/`; die gerenderte DE-/EN-/FR-Chronik
aus beiden Sichten prüft
`apps/web/app/fragment-catcher-presentation.test.tsx`.

## Wiederherstellung und Zustandsdauer

Die normale Wartung ist nur bei installierter überlasteter Karte im eigenen
Hauptaktionsfenster außerhalb eines Runs möglich. Sie bezahlt die gedruckten
Aktions- und Creditkosten nach den ausdrücklich passenden Modifikatoren und
entfernt den Marker. Sie ist keine Fähigkeit der abgeschalteten Karte.
Abweichende Reparatureffekte müssen ihre Ziele und Zahlungen selbst bestimmen.

Es gibt keine automatische Erholung zum Zug- oder Runende. Installierte
Orts-/Hostwechsel und Derezzen/erneutes Rezzen entfernen den Marker nicht.
Beim Verlassen der Installation endet der Zustand; eine spätere normale
Installation beginnt ohne alten Überlastungsmarker. Wartung installiert oder
rezzt die Karte nicht. Sichtbarkeit und verdeckte Informationen folgen weiter
den normalen PlayerView-/Ereignisgrenzen.

## Enginezustand und Ausführung

`CardInstance.maintenance` bezeichnet eine weiterhin installierte, abgeschaltete
Karte. Reguläre Überlastungskarten deklarieren `engine.maintenance.repair` mit
`actions`, `credits` und `timing: owner_main_outside_run`. Zugriffsschutz ist ein
optionaler eigener Corp-Root-Vertrag und keine Voraussetzung für Wartung.

Der neutrale Engineowner `mechanics/maintenance-state.ts` führt die gemeinsame
Prüfung; `game/state/maintenance-state.ts` reicht sie an seine Game-Consumer weiter.
Abilityausführung importiert die neutrale Mechanik ohne Rückkante in die Gameschicht.
`payMaintenanceEntryCost` prüft die tatsächliche eigene Corp-Root-, Corp-ICE-
oder Runner-Rig-Installation. Gehostete Programme gehören weiterhin zum Rig.
Der Zustand wird vor der bereits gebundenen Wirkung bezahlt; weitere Kosten
und die Wirkung bleiben Sache ihres ausführenden Owners. Überlastung darf nicht
noch einmal bezahlt werden. Bereits bezahlte Fortsetzungen laufen weiter.

Die erste tatsächliche Abschaltung je Controller wird über
`maintenanceEntryThisTurn` an die aktuelle `turnSerial` gebunden. Neue Spiele
initialisieren diese Seriennummer mit null; jeder Seitenzug erhöht sie.
Reparatur oder Zonenwechsel setzen das erste Ereignis eines Zuges nicht zurück.
Eine erst später gewertete Agenda erhält dadurch keinen rückwirkenden Trigger.
`maintenanceEntryCreditReward`-Quellen im Korp-Punktebereich erzeugen beim
ersten eigenen Ereignis je eine gebundene automatische Gutschrift.
`game/economy/maintenance-entry-credit-rewards.ts` löst sie vor der nächsten
Action über den normalen Credit-Gain-Pfad auf. Investment Firm kann dabei
eine bestehende Choice unterbrechen; Quelle, Restgewinne, aktive Seite und
ursprüngliche Choice bleiben im deterministischen Zustand gebunden. Die
Fortsetzung erhält aktuelle Optionsquotes beim zuständigen Choiceowner.

Aktivierte Fähigkeiten verwenden denselben Zustandsowner über den generischen
Preis `{ kind: enter_maintenance, amount: 1 }`. Das aktuelle Angebot bindet
`maintenanceSourceCardId` an genau diese Quelle. Der Kostenowner prüft über
`canPayMaintenanceEntryCost` sowohl die aktive Installation als auch die gesamten
Aktions-/Creditkosten vor der ersten Zahlung. Danach wird der Zustand vor
Einnahmen und weiteren Wirkungen bezahlt. Kein reparierbarer Zustand, fremde
Quelle oder wiederholte Abschaltung erhält einen Ersatzpreis. Timing, konkrete
Ziele und vollständige zusammengesetzte Wirkungen bleiben beim Ability-/Runowner.

Der aktivierbare Verbund aus Abschaltung, optionalem festem öffentlichem
Creditgewinn und normalem Run bestätigt seine ganze aktuelle Route vor der
ersten Zahlung.
`game/card-implementation/prepaid-run-route.ts` verwendet dazu die tatsächlichen
Kosten-, Gewinn-, Runstart- und Zahlungsowner auf einem privaten Zustandsklon.
Kein legaler/bezahlbarer Zielserver bedeutet kein Angebot und keinen Teilgewinn.
Nach Gewinn und Abschaltung kann das normale Bank-Zahlungsfenster den bereits
bezahlten Rest halten. Dann sind ausschließlich normaler Zahlungs-Support und die
exakt gebundene Runfortsetzung erlaubt. Diese Fortsetzung aktiviert die nun
inaktive Quelle nicht neu und verbraucht weder eine zweite Aktion noch einen
zweiten Gewinn. Quelle, Fähigkeit, Ziel, Gebühren, Phase und aktueller Zustand
werden erneut geprüft. Ein Runstartpreis kann den gerade erhaltenen Gewinn nutzen.
Auch ein Verbund ohne Creditgewinn verwendet diesen Owner. Er erhält die
deklarierten Zielserver, das Zugriffslimit und die Bindung an das ursprünglich
gewählte Fort über das Zahlungsfenster hinweg.

**Panorama 2.0 / Panorama 2.0 (701, MW-R39)** nutzt diesen Vertrag für
einen Run auf HQ oder F&E mit zwei zusätzlichen gespeicherten Zugriffen bei
Erfolg auf dem gewählten Fort. Die Abschaltung liegt vor dem Run und zählt
nicht als Überlastungsereignis innerhalb dieses Runs. Der bezahlte Run behält
seine Wirkung bei Quellenverlust; eine andere Kopie gewährt keinen passiven
Bonus. Wartung kostet regulär eine Aktion und zwei Credits.
`all-at-once.test.ts` prüft beide Ziele, Kosten, MU, Zugriffslimits und
-modifikatoren, Umleitung und Rückkehr, Quellenverlust, Abbruch, Wartung mit
Rabatt sowie Bankfortsetzung und Replay. `all-at-once.native.test.ts` prüft
echte KI-Entscheidungen für den Run und seine Bankfortsetzung im selben
Runplan; daraus folgt keine Aussage über strategische Bevorzugung oder Balance.

Bezahlte Entwicklungsmarker-Verteilungen verwenden ebenfalls den bestehenden
Choiceowner nach Abschaltung. Zugweite Grundaktionsrabatte und die Einschränkung
auf seit Zugbeginn durchgehend installierte Ziele führt der
[Turn-Vertrag](../engine/turn-runtime-architecture.md#grundentwicklung-und-durchgehende-installation);
Quellenwartung setzt dessen Zugnachweise nicht zurück.

Aktivierte Fähigkeiten, neue Lifecycle-Auslösungen und passive Modifikatoren
im überlasteten Zustand sind inaktiv. Einzigartigkeit und Installation bleiben
Eigenschaften der Karte. Wartung ist deshalb eine Zustandsaktion, keine Kartenfähigkeit.
`repair_card` wird im eigenen normalen Hauptaktionsfenster außerhalb eines Runs
angeboten und prüft beide Ressourcen vor ihrer Zahlung. Eine derezzte Quelle
wird durch Wartung nicht gerezzt.

Installierte Orts-/Hostwechsel erhalten Überlastung. Der zentrale
Nach-Aktions-Abschluss entfernt den Zustand beim Verlassen der Installation;
eine spätere Installation trägt keine alte Überlastung weiter. PlayerViews zeigen
nur den bereits sichtbaren Zustand, öffentliche und private Ereignisse folgen
den bestehenden Sichtbarkeitsregeln. Replay verwendet dieselben Aktionen.

## Überlastung innerhalb eines gebundenen Runs

`payMaintenanceEntryCost` erfasst jedes tatsächliche eigene Runnerereignis
im aktuellen `RunState.runnerMaintenanceEntryThisRun`, unabhängig vom ersten
Ereignis desselben Zuges. Bereits vorhandene Marker, Verschleiß, Korpquellen
und Kosten vor dem Runstart erzeugen diesen Nachweis nicht. Verlust oder
Wartung der Quelle löschen ein eingetretenes Ereignis nicht.

Der Runowner friert für `runner_overloaded_before_success` den Nachweis in
`runnerMaintenanceEntryAtSuccess` ein: nach möglichen verzögerten
ICE-Interventionen, aber vor Reaktionen nach Runerfolg. Auch während einer
solchen unterbrechenden Choice kann eine spätere Überlastung die Bedingung
nicht nachträglich erfüllen. Der generische bedingte Zugriffspfad wendet den
deklarierten Bonus genau einmal an; Zielbindung, andere Zugriffsmodifikatoren,
Root-Zugriffe und verfügbare Karten bleiben beim bestehenden Run-/Breachowner.

**Bis es raucht / Until It Smokes (692, MW-R35)** nutzt diesen Vertrag für
einen Run auf HQ oder F&E und zwei zusätzliche gespeicherte Zugriffe bei Erfolg
auf dem gewählten Fort. Die Karte gewährt selbst keine Überlastungsfähigkeit.
`until-it-smokes.test.ts` prüft Kosten, echte Runbeginn-Überlastung, Zeit- und
Quellgrenzen, Abbruch, Umleitung und Rückumleitung, Mehrfachereignisse,
Quellenverlust, Zugriffsgrenzen, Sichtbarkeit und Replay.
`until-it-smokes.native.test.ts` prüft die echte KI-Auswahl mit dem
vorher gewählten Runursprung und anschließender Engine-Ausführung; der
Runstart ist als einzelne echte Route isoliert, eine strategische Bevorzugung
dieses Preps wird damit nicht behauptet. Die bestehende KI-Aufklärungswahl
verwendet unverändert den Runwindow-Owner.

## Endliche Finanzierung normaler Wartung

**Koffer für alle Fälle / Just-in-Case Kit (715, MW-R45)** kostet
1 Installationscredit und erhält bei Installation 3 Bankcredits. Die
CardSpec bindet die freigegebene Studiofassung. Der generische Zweck
`normal_maintenance` finanziert ausschließlich den Creditanteil einer
normalen `repair_card`-Aktion eigener installierter überlasteter Karten.
Wartungsrabatte werden zuerst angewandt; Aktionen bleiben zu bezahlen.
Überlastungskosten, Verschleißreparatur und fremde Wiederherstellungsfähigkeiten
einschließlich Boxenteams Sammelmodus sind keine zulässigen Zahlungszwecke.
Boxenteams eigene normale Wartung ist zulässig.

Der bestehende Enumerator für gehostete Zahlungsquellen wird von
Programminstallation und Wartung gemeinsam verwendet. Jede vollständig
bezahlbare Aufteilung, einschließlich freiwilligem Nichtverbrauch und
mehreren Kopien, erhält eine eigene LegalAction. Quellen, Beträge, Ziel,
Kosten und StateVersion werden vor jeder Mutation revalidiert. Es gibt
kein unterbrechendes Zahlungsfenster. Quellen mit `onEmpty: trash_source`
verlassen über den normalen Trashowner die Installation; die bezahlte Wartung
und ihr erster normaler Abschluss laufen weiter. Die Leerprüfung folgt dem
vollständigen Installationsvorgang, sodass die Bankgutschrift zuerst erfolgt.
Zugwechsel füllen den endlichen Vorrat nicht auf.

Die öffentliche Zahlungsquittung nennt jede sichtbare Quelle, tatsächlichen
Verbrauch, Restbestand und Selbsttrash. Die normale Chronik sowie native und
nummerierte Aktionsmenüs zeigen die Aufteilung in DE/EN/FR.
`tests/maintenance-window/for-the-next-breakdown/` prüft Wirkung, Grenzen,
Snapshot/Replay und native KI-Zahlung einschließlich anschließender Ziehwahl;
`apps/web/app/for-the-next-breakdown-presentation.test.tsx` prüft die
gerenderte Darstellung aus beiden Sichten.

Wenn die Zahlung den letzten Credit eines Koffers verbraucht, bleibt sein
optionaler Zug einer Karte bis nach der bezahlten Wartung vorgemerkt. Diese
Wahl gilt auch bei späteren normalen Wartungen desselben Zuges. Mehrere
geleerte Koffer lösen einzeln aus. Der Selbsttrash beendet die Vormerkung nicht.

## Normale Korpwartung

Jede bezahlbare Kombination aus Wartungsziel und höchstens einer aktiven
Wartungsrücklage bildet eine eigene Aktion. Die Engine prüft den reduzierten
Preis vor dem Bezahlen. Der Marker senkt den Creditanteil um 2 bis auf 0.
Die Aktion bleibt erforderlich. Nach Abschluss kommt zuerst die optionale
Ziehwahl der bezahlenden Rücklage. Beim ersten normalen Abschluss des Zuges
folgen aktive Exemplare von Notbetrieb in stabiler Instanzreihenfolge.
Jede Wahl prüft die verbliebenen Verschleißmarker am jeweiligen Fort erneut.
Der öffentliche Eintrag nennt bei verdecktem ICE nur Fort und Position.

## Wartung vor dem Passieren

Fremdwartung nutzt den Nachweis der soeben vollständig gebrochenen Begegnung.
Erst die Ausführung vermerkt die Definition in
`normalMaintenanceThisTurn.postPassUsedDefinitionIds`. Verzicht lässt die
Möglichkeit offen. Kavitation behält ihre eigene Begrenzung pro Run und Quelle.

## Erster normaler Wartungsabschluss

`normalMaintenanceThisTurn` erfasst den erfolgreichen normalen
`repair_card`-Abschluss je Controller und `turnSerial`, auch ohne aktive
Belohnungsquelle. Erst nach vollständiger Zahlung und Markerentfernung
erfasst `game/turn/normal-maintenance-rewards.ts` die dabei aktiven installierten
Quellen mit `normalMaintenanceReward`. Jede Kopie entscheidet unabhängig;
Ablehnen, spätere Installation oder Reaktivierung eröffnen keinen zweiten Anlass.
Der nächste eigene Zug besitzt eine neue Seriennummer. Fehlgeschlagene Aktionen,
Überlastungseintritt, Verschleißreparatur und Wiederherstellung durch andere
Karten zählen nicht und verbrauchen den ersten normalen Abschluss nicht.

**Wieder am Netz / Back Online (694, MW-R37)** verwendet diesen Vertrag:
Installation 2, nicht einzigartig, optional zwei Karten je aktiver Kopie.
Boxenteams passiver Rabatt bleibt anwendbar; sein Sammelmodus löst nicht aus,
seine eigene normale Wartung dagegen schon. Die CardSpec bindet die freigegebene
Studiofassung unverändert.

`pendingNormalMaintenanceRewards` hält Wartungsziel, verbleibende Quellen
und die laufende Ziehfolge im deterministischen Zustand. Die normale
Runner-Ziehfunktion führt kleine Stapel, Ziehsteuer und Ziehersatz aus.
Erst nach deren Abschluss folgt die nächste Kopie. Die Choice projiziert
nur Zählwerte und eigene bekannte Quellen; gezogene Identitäten bleiben privat.
Die Chronik nennt Wartungsziel, Quelle, Auswahlbeginn, tatsächliches Ziehen
oder Verzicht in DE/EN/FR. Engine-Szenarien prüfen Stapelbarkeit, Zuggrenze,
Kosten, ungültige Aktionen, Boxenteam, Unterbrechung, Reconnect und Replay;
native KI-Szenarien prüfen Auswahl und Anwendung im bestehenden
Handentwicklungsowner.

## Wartung durch andere Karten und normale Ermäßigung

`mechanics/maintenance-repair.ts` quotiert für `repair_maintained_cards` ein
oder zwei unterschiedliche eigene installierte überlastete Ziele vollständig vor
der Zahlung. Grundlage sind ihre gedruckten Wartungscredits; die deklarierte
Reduktion und der Mindestpreis gelten pro Ziel, Modifikatoren bleiben außen
vor. Der vorhandene Aktivierungs- beziehungsweise Operationsowner bezahlt
zusätzlich seine normalen Aktions-, Credit- und Quellüberlastungskosten. Erst die
gebundene, erneut geprüfte Auswahl entfernt die Überlastungsmarker aller Ziele. Wartung
installiert und rezzt keine Karte.

Der passive Modifikator `maintenance_repair_cost` verändert ausschließlich
die normale Zustandsaktion für andere eigene installierte Karten. Eine
inaktive Quelle liefert keinen Rabatt; ihre eigene Wartung und explizit
modifierfreie Wartungseffekte bleiben unverändert. Boxenteams Sammelaktion
kostet eine Aktion und insgesamt zwei Credits für genau zwei andere eigene
überlastete Karten. Das Boxenteam überlastet sich dabei selbst. Die normale
Wartung bleibt getrennt. Nur eine in diesem Zug abgeschlossene normale
Wartung des Runners erhöht den einmaligen Ertrag von MW-R48 vor dem
Kartenzug von einem auf drei Credits.

Generalüberholung (MW-C29) bietet zwei getrennte Modi. Die bisherige
Wartung entfernt Überlastung mit zwei Credits Rabatt. Alternativ entfernt
die Operation einen oder zwei vorhandene Verschleißmarker von genau einem
eigenen installierten ICE. Ziel und Anzahl gehören zur Aktions-ID. Dieser
Modus setzt keine Überlastung voraus und löst keine normale Wartung aus.

Die technischen Namen `maintenance`, `repair_card`, `repair_maintained_cards`
und `maintenance_repair_cost` bleiben bestehen. Aktions- und Wahltexte nennen
den Eintritt Überlastung und die Wiederherstellung Wartung. Das sichtbare
Zustandslabel lautet „Überlastet / Overloaded / En surcharge“; Abschaltungskosten
heißen „Quelle überlasten / Overload source / Surcharger la source“.
