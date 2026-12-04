# Belastung und Reparatur

Stand: 04.12.2026

Dieser Vertrag definiert die gemeinsame Bedeutung von Belastungsmarkern auf
ICE. Die erste Anwendung ist
[Lastregler / Load Regulator](maintenance-window-pilot-contract.md#lastregler).
Einzelkarten bestimmen Schub, Nutzungsfenster, Markerzeitpunkt, Ziele und
Reparaturpreis. Neue Anwendungen ergänzen den Vertrag bei Bedarf; die Engine
bleibt die ausführbare Regelautorität.

## Gemeinsame Grundidee und Erweiterungen

Belastung ist eine stapelbare Beeinträchtigung einer weiterhin
funktionsfähigen Karte. Reparatur baut diese Belastung durch ausdrückliche
Markerentfernung ab. Das unterscheidet die Mechanik von der vollständigen
Abschaltung durch Überlastung und ihrer Wiederherstellung durch Wartung.

Der bisher umgesetzte Markertyp `strain` betrifft ICE und bedeutet je
Marker −1 Stärke. Andere Kartentypen oder Nachteile werden bei ihrer
Ausarbeitung ausdrücklich definiert und in Vertrag und Engine ergänzt;
der Begriff allein führt keine zusätzliche Wirkung ein.

Die jeweilige Reparatur legt Kosten, Ziele und entfernte Markerzahl fest.
Lastregler entfernt alle Belastungsmarker eines zulässigen ICE. Eine spätere
Karte darf ausdrücklich eine begrenzte Anzahl entfernen; das ist eine
mögliche Erweiterung, keine bereits vorhandene allgemeine Reparaturaktion.

## Begriffe und Wirkung

| Deutsch          | Englisch       | Bedeutung                                                                                                                 |
| ---------------- | -------------- | ------------------------------------------------------------------------------------------------------------------------- |
| Belastungsmarker | strain counter | Stapelbarer Marker auf installiertem ICE oder einem ausdrücklich gebundenen temporär begegneten ICE; je Marker −1 Stärke. |
| Reparatur        | Repair         | Der ausdrücklich beschriebene Effekt entfernt Belastungsmarker von seinem zulässigen Ziel.                                |

Die Gesamtstärke beträgt nach allen Beiträgen mindestens null. Die Markerzahl
ist nicht durch diese Untergrenze begrenzt: Weitere Belastung bleibt liegen
und wird bei einem späteren Stärkeschub vollständig berücksichtigt. Mehrere
Quellen erzeugen denselben Markertyp; jeder Marker wird genau einmal gezählt,
unabhängig von noch vorhandenen oder aktiven Erzeugerquellen.

Belastung schwächt ICE, schaltet es aber nicht ab. Ob seine Fähigkeiten und
Subroutinen aktiv sind, richtet sich weiter nach Rez und anderen Zuständen.
Sie gehört mit [Überlastung und Wartung](maintenance-state.md) zum Motiv der
Leistungsspitze mit Folgekosten. Die Mechaniken haben unterschiedliche Regeln:
Überlastung schaltet die eigene Quelle durch einen einzelnen Zustandsmarker
ab; Belastung kann sich auf einem anderen ICE ansammeln. Belastungsmarker
erzeugen keinen Überlastungszustand (`maintenance`) und lösen allein keine
Reaktion auf Überlastung aus.

## Markerzeitpunkt und Dauer

Bei einem Stärkeschub mit vorgemerkter Begegnungsend-Belastung bindet die
Aktivierung das tatsächlich verstärkte ICE. Am Ende genau dieser Begegnung
endet der Bonus und die vorgemerkte Belastung wird einmalig vergeben, auch bei vorzeitigem
Runende. Eine erneute Begegnung im selben Run berücksichtigt diese Marker
bereits. Der Verlust der Quelle hebt die bezahlte Wirkung und ihre Folge
nicht auf. Verlässt das Ziel zuvor die Installation, verfällt seine Bindung;
Ersatz und Neuinstallation erben sie nicht.

Vergebene Marker bleiben beim Derezzen und erneuten Rezzen liegen. Sie
verfallen weder bei Run- noch bei Zugende und bleiben bei Bewegung des
weiterhin installierten ICE erhalten. Beim Verlassen der Installation
entfernt der normale Zonenwechsel die Marker. Eine neue Installation beginnt
ohne alte Belastung.

## Sofortige Begegnungsbelastung

Maultier / Mule (691) verwendet `iceEncounter.optional_counter_for_subroutine`.
Bei jedem tatsächlichen Begegnungsbeginn öffnet die Engine vor dem Brechen
eine öffentliche Korp-Wahl. Annahme legt sofort einen Belastungsmarker und
bindet eine erste Programmtrash-Subroutine ausschließlich an diese Begegnung;
Ablehnung tut beides nicht. Die Stärke sinkt sofort, auch bei später vollständig
gebrochenen Subroutinen. Weitere Marker bleiben bei Stärke null zulässig.
Die Korp wählt erst bei Auflösung ein offen installiertes Runnerprogramm.
Fehlende Ziele und gewöhnliche Trashverhinderung erstatten die Belastung nicht.

`game/run/encounter-augmentation.ts` besitzt Eintritt und Auflösung,
`effective-ice-run-subroutines.ts` die Reihenfolge samt Herkunft. Der gemeinsame
Counterowner berücksichtigt sofortige und verzögerte Deklarationen je Markertyp
einmal. Die Zusatzsubroutine ist bei der nächsten Begegnung neu zu erwerben.
Auch die öffentliche temporäre HQ-Begegnung durch Dr. Dreff verwendet diese
Wahl und den sofortigen Stärkeverlust, ohne einen Rez oder eine Installation
vorzutäuschen. Die Marker enden beim anschließenden Zonenwechsel. Maultier
hat keine eigene Reparatur. Die Agenda-Anbindung von Betrieb auf Verschleiß
wird nach Annahme oder Ablehnung dieser Wahl ausgewertet.

Die nativen Szenarien in `tests/maintenance-window/mule/` prüfen Entscheidung,
Brechen, Zielwahl, Schutz, Stärkeuntergrenze, Wiederbegegnung, Replay und den
bestehenden Defense-Owner. `apps/web/app/mule-chronicle.test.ts` prüft die
öffentlichen Nachrichten in DE/EN/FR aus beiden Sichten.

## Freiwillige Begegnungsstärke mit verzögerter Belastung

Spundwand / Sheet Pile (703, MW-C42) verwendet
`iceEncounter.optional_strength_with_encounter_end_counter`. Der bestehende
Begegnungswahl-Owner führt den darin deklarierten
`add_current_encounter_ice_strength`-Effekt aus: Bei jedem tatsächlichen
Begegnungsbeginn darf die Korp +4 Stärke für diese Begegnung wählen; erst
an deren Ende folgt ein Belastungsmarker. Ablehnung erzeugt weder Bonus
noch Marker. Die Wahl ist keine Subroutine und öffnet vor dem Brechen.
Eine native Vortex-Wiederbegegnung im selben Run eröffnet sie erneut.

Spundwand hat Rez 3, Stärke 2, eine Runende-Subroutine und keine eigene
Reparatur. Ohne weitere Modifikatoren ergibt Annahme Stärke 6 und danach
Stärke 1. Mit Lastregler sind Stärke 10 und anschließend zwei Marker möglich.
Alle Beiträge werden vor der gemeinsamen Stärkeuntergrenze verrechnet.
Zielverlust verwirft Bonus und Vormerkung; ein Derez allein entfernt keine
bereits erhaltenen Marker.

Auch Dr. Dreffs öffentliche temporäre HQ-Begegnung verwendet dieselbe
Wahl, Stärkeauflösung und Begegnungsend-Belastung. Ihre Bindung ist ausdrücklich
temporär; die Engine simuliert weder Installation noch Rez. Der anschließende
Zonenwechsel entfernt ihre Marker. Öffentliche Counter-Effekte nennen Quelle,
Ziel, beendeten Bonus und tatsächliche Markerfolge.

`tests/maintenance-window/sheet-pile/` prüft native Entscheidungen, Brechen,
Runende, Wiederbegegnung, Stapelung, Stärkeuntergrenze, Lebensdauer und Replay.
Die Defense-KI verwendet die bestehenden Vorher-/Nachher-Break-Quotes und
bindet Annahme oder Ablehnung an ihren ausgewählten Step.
`apps/web/app/sheet-pile-chronicle.test.ts` prüft Auswahl und Folgen in
DE/EN/FR aus beiden Sichten einschließlich nummerierter Matchangebote.

## Reparatur und Lastregler

`Reparatur:` / `Repair:` ist eine beschreibende Fähigkeitsüberschrift. Der
folgende Kartentext legt Zahlung, Ziel und entfernte Marker ausdrücklich fest.
Sie bezeichnet keine allgemeine Zustandsaktion und verwendet keine normalen
Wartungsrabatte. Eine normale Wartung entfernt ihrerseits keine Belastung.

Lastregler gibt einmal je Exemplar und Run dem gerade auf seinem Fort
begegneten ICE +4 Stärke für diese Begegnung und bei deren Ende einen
Belastungsmarker. Seine Reparatur kostet eine Aktion und einen Credit im
eigenen Hauptaktionsfenster außerhalb eines Runs und entfernt alle
Belastungsmarker genau eines eigenen belasteten ICE auf demselben Fort.
Die Upgradequelle muss aktiv und gerezzt sein; das Ziel darf ungerezzt oder
überlastet sein. Die Reparatur rezzt das Ziel nicht und entfernt weder andere
Marker noch einen Überlastungszustand. Ein anderes aktives Lastregler-Exemplar
auf diesem Fort kann die angesammelten Marker ebenfalls entfernen.

## Betrieb auf Verschleiß / Running on Borrowed Time

Die Agenda 702 (MW-C41, Rare, 5 Entwicklung / 3 Punkte) wirkt ausschließlich
im Korp-Punktebereich. Bei tatsächlichem Begegnungsbeginn prüft die Engine
nach freiwilligen Begegnungsfähigkeiten das eigene installierte Ziel-ICE:
gerezzt, nicht überlastet und mindestens ein Belastungsmarker. Je gewertetem
Exemplar erhält es genau eine zusätzliche letzte „Beende den Run“-Subroutine
für diese Begegnung. Mehr Marker vervielfachen den Beitrag nicht. Spätere
Marker lösen keine erneute Prüfung aus; jede neue Begegnung prüft neu.
Die ungerezzte temporäre Dr.-Dreff-Begegnung erfüllt die Bedingung nicht.

Der deklarative Modifier `encounter_subroutine` bindet Quelle und Ziel beim
Eintritt als Snapshot in `encounterAdditionalSubroutines`. Die Position
`after_all_other` folgt gedruckten, ICE-eigenen und sonstigen zusätzlichen
Subroutinen. Ice Transmutation vervielfacht diesen fremden Agenda-Beitrag
nicht. Gewöhnliches Brechen, Bypass und Abschaltung gelten weiter; der
Begegnungsabschluss entfernt den Beitrag. Öffentliche Ereignisse nennen
Agenda, Ziel-ICE, Anzahl und bei Auflösung das tatsächliche Runende.

Die Reparatur kostet eine Aktion und einen Credit im eigenen Hauptaktionsfenster
außerhalb eines Runs. `remove_all_counters_from_own_ice` verwendet denselben
Counterowner wie Lastregler, erlaubt jedoch Ziele auf allen eigenen Forts
und verlangt die Quelle im Korp-Punktebereich. Ungerezzte und überlastete
ICE bleiben zulässig; nur Belastung wird entfernt. Wartungsrabatte gelten
nicht. Die Engine-Reparaturquote berechnet Stärke und Subroutinen vor und
nach der Entfernung getrennt: Mit dem letzten Marker entfällt der bedingte
Agenda-Beitrag für die nächste Begegnung. Die vorhandene Defense-KI
verwendet diese Fakten, ohne eigene Regeln oder einen weiteren Chooser.

`tests/maintenance-window/running-on-borrowed-time/` prüft Stapelung,
Maultier-Reihenfolge, Transmutation, Brechen und Auflösen, temporäres ICE,
gestohlene Quellen, verzögerte Belastung, Reparaturgrenzen, native
KI-Entscheidungen und Replay. `apps/web/app/borrowed-time-chronicle.test.tsx`
prüft die gerenderte Chronik in DE/EN/FR aus beiden Sichten und die gemeinsamen
ICE-Zielmenüs einschließlich nummerierter Matchangebote.

## Mara Voss, Außendienst / Field Service

Mara Voss 708 (MW-C47, Uncommon, Rez 2 / Trash 3) verwendet
`remove_all_counters_from_own_ice` mit `maxTargets: 2`. Die eigene
installierte, gerezzte und aktive Node repariert im eigenen Hauptaktionsfenster
außerhalb eines Runs genau ein oder zwei verschiedene eigene installierte ICE
mit Belastung. Beide Ziele dürfen dasselbe oder verschiedene Forts schützen,
unabhängig vom Standort der Quelle. Ungerezzte und überlastete Ziele bleiben
zulässig. Je Aktivierung werden einmal eine Aktion und zwei Credits bezahlt;
alle Belastungsmarker der gewählten Ziele werden entfernt. Andere Marker,
Rezstatus und Überlastung bleiben unverändert. Wartungsrabatte gelten nicht.

Der gemeinsame Counterowner erzeugt deterministisch Einzelziele und ungeordnete
Zielpaare. Jede LegalAction bindet die vollständige Auswahl einschließlich
Definition, Fort, Position und Markerstand vor der Zahlung und prüft sie erneut.
Die zweite Zielinstanz gehört zur Action-ID. Ungültige Bindungen scheitern
vollständig; es gibt keine Teilreparatur oder Ersatzwahl. Ein eigener
Choice-Dialog ist nicht erforderlich.

Die Engine projiziert die gesamte bezahlte Auswahl einmal und liefert je Ziel
eine private Vorher-/Nachherquote. Der bestehende Defense-Owner bewertet diese
gebundene Route einschließlich entfallender Agenda-Subroutinen und bestehender
Reserven. Zielmenüs und Aktionslisten teilen den lokalisierten Reparaturtext und
den gemeinsamen ICE-Zielformatter. Öffentliche Counter-Effekte nennen je Ziel die
tatsächliche Markerentfernung; unbekannte ICE bleiben auf Fort und Position begrenzt.

`tests/maintenance-window/mara-voss/` prüft Wirkung, Grenzen, Quellenbindung,
native KI-Auswahl mit erfolgreicher Engine-Ausführung und Replay.
`apps/web/app/mara-voss-chronicle.test.tsx` rendert native und nummerierte Menüs
sowie die Chronik in DE/EN/FR aus beiden Sichten.

## Kavitation / Cavitation

Kavitation 714 (MW-R44, Rare, Installation 3 / MU 1) verwendet
`runnerUtilityLongtail.add_counters_to_fully_broken_passed_ice`. Unmittelbar
nach dem Passieren eines gerezzten ICE mit mindestens einer Subroutine darf
jedes aktive Exemplar einmal pro Run zwei Credits zahlen und zwei
Belastungsmarker auf genau dieses ICE legen. Alle effektiven Subroutinen
müssen in dieser Begegnung tatsächlich gebrochen worden sein, einschließlich
hinzugefügter Subroutinen. Bypass, leere Subroutinenlisten und frühere
Begegnungen begründen kein Angebot. Ablehnung verbraucht die Nutzung nicht.

Der gemeinsame Post-Pass-Beleg hält das historische gerezzte, vollständig
gebrochene ICE fest. Ein anschließendes Derez durch Polymorph schließt das
Counterangebot nicht; beide Reihenfolgen sind zulässig. Die Quelle bleibt
aktiv, der Run wird fortgesetzt. Weitergehen, Runende oder Zielverlust
schließen das Fenster. Die normalen Belastungsregeln führen Lebensdauer,
Stärkeuntergrenze und Reparatur, ohne zusätzliche Markerart.

`game/run/fully-broken-pass-counters.ts` bindet Quelle, Capability, Ziel,
Zustandsversion, Preis und öffentliche Stärkequote. Zahlung und Countereffekt
werden bei Ausführung erneut geprüft. `runner.convert_run_window` bewertet
die aktuelle Quote unter Erhalt der Run- und Zugriffsreserve; spätere
Einsparungen werden nicht als garantiert angenommen.

`tests/maintenance-window/cavitation/` prüft tatsächliches Brechen und Zahlung,
Kopien und Rungrenze, Polymorph-Reihenfolge, zusätzliche Subroutinen,
Ablehnung, ungültige Bindungen, native KI-Ausführung und Replay.
`apps/web/app/cavitation-chronicle.test.tsx` rendert die gemeinsamen Zielmenüs
und die bezahlte Counterfolge in DE/EN/FR aus beiden Sichten, einschließlich
nummerierter Matchangebote.

## Dr. Keens Diagnose / Dr. Keen's Diagnosis

Das Runnerprogramm 713 (MW-R43, Uncommon, Installation 2 / MU 1) besitzt
keine Untertypen, eigene Stärke oder Einzigartigkeit. Jede aktive installierte
Kopie gibt allen eigenen aktiven installierten Icebreakern +2 Stärke, solange
das gerade begegnete ICE mindestens einen Belastungsmarker trägt. Gehostete
Programme zählen als installiert. Zusätzliche Marker vervielfachen den Beitrag
nicht; mehrere Diagnosen addieren ihre Beiträge. Die normale Stärkesenkung
des ICE bleibt unabhängig wirksam, auch bei Gesamtstärke null.

Der deklarative Modifier `icebreaker_strength` mit
`encountered_ice_counter_at_least` wird kontinuierlich aus dem aktuellen
Zustand abgeleitet. Er friert keine Begegnungsbedingungen ein. Letzter
entfernter Marker, Quellenverlust, Inaktivität eines Empfängers oder der Quelle
und Begegnungsende entfernen den jeweiligen Beitrag sofort. Maultiers
sofortige Belastung zählt bereits in derselben Begegnung; Spundwands oder
Lastreglers erst am Begegnungsende vergebene Belastung hilft erst später.
Eine ausdrückliche temporäre Begegnung zählt ohne Installations- oder
Rezvoraussetzung am ICE. Virusmarker und Überlastung erfüllen die Bedingung
nicht. Die Diagnose erzeugt oder entfernt selbst keine Marker.

`ability-engine/icebreaker-strength-modifiers.ts` führt die gemeinsame
Berechnung für Brechangebot, erneute Validierung, PlayerViews und die
gebundenen Vorher-/Nachher-Brechquotes. Typanforderungen, Stärkeausnahmen und
Zahlungen bleiben bei den bestehenden Breakerownern. Ein bezahlter
Überlastungsbruch wird nach Abschaltung des Empfängers regulär abgeschlossen.

Öffentliche `icebreaker_strength_change`-Effekte geben je Quelle und Empfänger
die tatsächliche Änderung ihres Beitrags an. Sie veröffentlichen keine
Identität des bedingenden ICE. Die Chronik zeigt Beginn und Ende in DE/EN/FR.
`tests/maintenance-window/dr-keens-diagnosis/` prüft native Wirkung,
Lebensdauer, Brechgrenzen, Reparatur, Hosting, temporäre Begegnungen, Replay
und eine echte Runner-KI-Entscheidung im bestehenden Runwindow-Owner.
`apps/web/app/dr-keens-diagnosis-chronicle.test.tsx` prüft den gerenderten
Chronikeintrag aus beiden Sichten. Diese Szenarien sind kein Balancenachweis.

## Engineowner und Nachweise

Die CardSpec deklariert die Folge als `encounterEndCounter` am Effekt
`add_current_encounter_ice_strength`. Der Begegnungsabschluss verbraucht
`RunState.encounterEndIceCounters` zusammen mit dem Bonusende. Die neutrale
Regelauflösung liegt in `ability-engine/installed-ice-counters.ts`; die
Game-Schicht bildet ihre typisierten Counteränderungen auf öffentliche
Ereignisse ab. Die Reparatur verwendet
`remove_all_counters_from_own_same_fort_ice` mit `counterType: strain`.

Die bestehenden `maintenance-window-pressure-valve.test.ts`-Dateien unter
Cards und Engine prüfen Deklaration, Begegnungsende und Wiederbegegnung,
Kopien, Quellenverlust, Zielersatz, Stärkeuntergrenze, Derez/erneutes Rezzen,
ungerezzte Reparaturziele, Kosten, Sichtbarkeit und deterministisches Replay.
Die Stärke- und Reparaturentscheidungen bleiben beim vorhandenen
`corp.defend_servers`-Owner; die Begriffsklärung führt keine neue KI-Auswahl ein.
