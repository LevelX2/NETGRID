# Fester Rezaufschlag während eines Runs

`make_run.corpRezCostSurcharge` unterstützt neben dem bestehenden mengenabhängigen
Profil `{ kind: "fixed", amount }`. `amount` ist ein nichtnegativer ganzzahliger
Creditpreis; null ist ein gültiger Parameter. Data Fort Technical Readouts
(1199) spielt für 5 Credits einen Run mit festem Aufschlag 1.

Der gebundene Run hält Preis und öffentliche Quelldefinition. Der Aufschlag
gilt für jedes während dieses Runs gerezzte ICE, unabhängig vom angegriffenen
Fort. Er ändert weder Nodes noch Upgrades und endet mit dem Run. Ein späterer
gewöhnlicher Run erbt ihn nicht. Gedruckter Rezpreis null allein befreit nicht
vom Aufschlag.

Der gemeinsame Korp-Rezkostenowner kombiniert Grundpreis, normale Rabatte,
variable Zusatzpreise und den Aufschlag. Halbierung beziehungsweise Senkung des
Grundpreises wirken vor dem Aufschlag. Eine ausdrücklich durch den bestehenden
Vertrag vollständig kostenfreie Rezart (`waiveBaseCreditCost`) behält ihre
bestehende Befreiung auch vom Run-Aufschlag. Angebote und Ausführung verwenden
dieselbe frische Ableitung und die tatsächlich verfügbaren Zahlungsquellen.

Der positive CardSpec-/Planning-Reader erhält die Parameter bis in Runangebote,
Runzustand und KI-DTO. Der Runner-Runplan bewertet den angebotenen Weg; der
Korp-Defense-Owner entscheidet mit dem aktuellen bezahlbaren Rezangebot. Die
Chronik nennt beim Runbeginn Quelle, Höhe und Dauer sowie beim tatsächlichen
Rez den gezahlten Preis. Ein Aufschlag null erzeugt keine positive Preisbehauptung.

Native Nachweise umfassen 0/1/3 Credits, anderes Fort, Rezpreis null,
Rabatte und variable Kosten, fehlende Zahlungsfähigkeit, Runende und Replay.
KI-Alternativen unterscheiden öffentlich gerezzte und ungerezzte ICE; keine
verdeckte Identität wird zur Planung veröffentlicht.
