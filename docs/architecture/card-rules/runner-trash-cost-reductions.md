# Runner-Rabatte auf Trashkosten

## Preis und Quellen

Eine aktive installierte Runnerquelle darf den Trashpreis von Nodes (`asset`)
oder Upgrades senken. Der geschlossene `trash_cost`-Vertrag verwendet
`operation: decrease`, `sourceZone: runner_installed`, `activeWhile: installed`
und `targetScope: stored_and_installed`. Betrag und Zieltyp sind Parameter;
der Betrag ist eine nichtnegative ganze Zahl. Derek, Street Ronin (1258) liefert
je einen Rabatt von 1 für beide Zieltypen.

Der gemeinsame Preisowner `quoteTrashCostWithResolvedContributions` kombiniert
alle aktiven Rabatte mit Korp-Aufschlägen, laufenden Quellensnapshots und
gebundenen Zugriffskosten. Erst die Gesamtsumme wird bei null begrenzt. Mehrere
Derek-Kopien addieren sich; ausgeschaltete oder entfernte Quellen tragen nichts
bei. Der Preis hängt nicht vom angegriffenen Fort ab. Eine Preisquote schafft
keine Trashberechtigung: bereits in Archives liegende Karten bleiben dort
untrashbar. Die Ausführung quotiert vor der Zahlung erneut.

## Korp-Aktion gegen die Quelle

`corpTrashInstalledRunnerSource` bindet eine normale Korp-Hauptaktion an die
installierte Runnerressource. Ihr gedruckter Creditpreis ist ein unabhängiger
nichtnegativer Ganzzahlparameter; die Aktion kostet einen Klick und benötigt
keinen Tag. `trashCannotBePrevented` ist ausdrücklich boolean: Derek verwendet
`false`, Code Viral Cache behält `true`.

Bei verhinderbarem Trash zahlt die Korp einmal und öffnet anschließend den
gewöhnlichen Schutzpfad. Pass entfernt die Quelle; Schutz erhält sie und ihren
Rabatt. Beide Zweige behalten die bezahlten Kosten. Die öffentliche Chronik
unterscheidet den bezahlten Versuch vom abgeschlossenen Trash und veröffentlicht
keine noch verdeckten Schutzkarten. Echte Wiederinstallation aktiviert den Rabatt
erneut über den gewöhnlichen Installationsowner.

## Planung und Nachweise

Die Engine kann für eine tatsächlich angebotene Runnerinstallation eine
aktions-, quellen- und versionsgebundene Vorher-/Nachherquote erzeugen. Die
Quelle wird auf einer isolierten Kopie über den normalen Installationsowner
bezahlt und installiert. Preise beider Zustände stammen vom gemeinsamen
Trashkostenowner. Berücksichtigt werden ausschließlich öffentlich bekannte
installierte Nodes und Upgrades; unbekannte Karten in HQ/F&E bleiben unbekannt.
Offene Reaktionen, neue private Informationen und entfernte Rigquellen begrenzen
die Quote ausdrücklich. Sie verspricht keinen späteren Run oder Zugriff.

Der bestehende Handentwicklungsowner bewertet den belegten Nutzen solcher Ziele.
Beim wirklichen Zugriff verwendet der Access-Owner das aktuelle Angebot. Hints
unterscheiden den Runner-Rabatt von einer örtlichen Korp-Trashsteuer; weder wird
eine neue Strategieauswahl eingeführt noch der Rabatt als garantiertes Einkommen
gebucht. Die Planquote bleibt außerhalb öffentlicher Ereignisse und nummerierter
Spielangebote.

Die Korp bewertet ihre quellengebundene Entfernung im bestehenden
`corp.punish_campaign`-Owner. Das Angebot trägt die kanonische CardSpec-Capability
und AbilityRef; Quelle, sichtbares Ziel, Zeitpunkt und tatsächliche Kosten müssen
zusammenpassen. Nur diese ausdrücklich angebotene Quellenfähigkeit benötigt
keinen Tag. Bei erlaubter Verhinderung ist die Wirkung reaktionsabhängig; die
normale taggebundene Ressourcenentfernung behält ihre eigene Zulassung.

Native Nachweise umfassen unabhängige Preisvarianten einschließlich null,
Stapelung, Minimum null, zentrale Speicherzonen, Korp-Aufschläge, Quellentrash,
Schutz/Pass, Sichtgrenzen und Replay. DE/EN/FR zeigen die tatsächlichen Kosten
und Ergebnisse aus beiden Spielersichten.
